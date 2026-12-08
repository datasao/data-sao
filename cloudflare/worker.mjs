import { createHmac, timingSafeEqual } from 'node:crypto';
import { Buffer } from "node:buffer";

const render = 'https://data-sao.onrender.com';
const storage = 'https://lpkcmoudvhjbwfukdtdf.supabase.co';
const apikey = 'sb_publishable_emLytH99mLLaKr1Dg-lEZw_ujkpLclo';
const mercadoPago = 'https://api.mercadopago.com';
const uuid = /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/;
const cartLimit = 60;
const price = 1000;
const privateHeaders = { 'Cache-Control': 'private, no-store' };

function json(data, status = 200, headers = {}) {
  return Response.json(data, { status, headers: { ...privateHeaders, ...headers } });
}

async function upstreamJson(url, options) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(12000) });
  if (!response.ok) throw new Error('Servicio externo no disponible');
  return response.json();
}

function catalog(table, query) {
  return upstreamJson(storage + '/rest/v1/' + table + '?' + new URLSearchParams(query), { headers: { apikey } });
}

async function getPhotos(ids) {
  const rows = await catalog('datafotos_photos', { select: 'id,title,album,mime', id: 'in.(' + ids.join(',') + ')' });
  const byId = new Map(rows.map((photo) => [photo.id, photo]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

function freeAlbums(photos) {
  const albums = [...new Set(photos.map(({ album }) => '"' + album.replace(/[\\"]/g, '\\$&') + '"'))];
  return catalog('datafotos_album_modes', { select: 'album', album: 'in.(' + albums.join(',') + ')', is_free: 'eq.true' });
}

function validIds(ids) {
  return Array.isArray(ids) && ids.length > 0 && ids.length <= cartLimit
    && ids.every((id) => typeof id === 'string' && uuid.test(id)) && new Set(ids).size === ids.length;
}

function proof(env, order, selection) {
  return createHmac('sha256', env.DATAFOTOS_DELIVERY_KEY).update(order + '.' + selection).digest('hex');
}

function receiptIds(request, env, order) {
  const prefix = 'df_' + order + '=';
  const cookie = (request.headers.get('Cookie') || '').split(';').map((part) => part.trim())
    .find((part) => part.startsWith(prefix));
  const [selection, signature, extra] = (cookie?.slice(prefix.length) || '').split('.');
  if (extra !== undefined || !/^[a-f0-9]{64}$/.test(signature || '')) return null;
  const ids = selection.split(',');
  if (!validIds(ids)) return null;
  return timingSafeEqual(Buffer.from(signature, 'hex'), Buffer.from(proof(env, order, selection), 'hex')) ? ids : null;
}

function mp(env, path, body) {
  return upstreamJson(mercadoPago + path, {
    headers: { Authorization: 'Bearer ' + env.DATAFOTOS_MERCADOPAGO_TOKEN, 'Content-Type': 'application/json' },
    ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  });
}

async function paymentApproved(env, order, total) {
  const matches = await mp(env, '/v1/payments/search?' + new URLSearchParams({ external_reference: order }));
  for (const item of matches.results || []) {
    if (item.status !== 'approved' || !/^\d{1,24}$/.test(String(item.id))) continue;
    const payment = await mp(env, '/v1/payments/' + item.id);
    if (payment.external_reference === order && payment.status === 'approved' && payment.live_mode === true
      && payment.currency_id === 'ARS' && Number(payment.transaction_amount) === total
      && Number(payment.transaction_amount_refunded ?? 0) === 0 && !payment.refunds?.length) return true;
  }
  return false;
}

async function paidDownload(env, id) {
  const [photo] = await getPhotos([id]);
  const extension = new Map([['image/jpeg', 'jpg'], ['image/png', 'png'], ['image/webp', 'webp']]).get(photo?.mime);
  if (!extension) return json({ error: 'Foto no encontrada.' }, 404);
  const path = '/storage/v1/object/sign/datafotos-originals/' + id;
  const { signedURL } = await upstreamJson(storage + path, {
    method: 'POST',
    headers: { apikey, 'x-datafotos-key': env.DATAFOTOS_DELIVERY_KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ expiresIn: 60 }),
  });
  const signed = new URL('/storage/v1' + signedURL, storage);
  if (signed.origin !== storage || signed.pathname !== path) throw new Error('Original inválido');
  const original = await fetch(signed, { signal: AbortSignal.timeout(20000), redirect: 'error' });
  if (!original.ok) throw new Error('Original no disponible');
  return new Response(original.body, { headers: {
    ...privateHeaders,
    'Content-Type': photo.mime,
    'Content-Disposition': 'attachment; filename="DATAFOTOS-' + id.slice(0, 8) + '.' + extension + '"',
    'X-Content-Type-Options': 'nosniff',
  } });
}

async function imageResponse(url, action, env, ctx) {
  const id = url.searchParams.get('photo') || '';
  if (!uuid.test(id)) return json({ error: 'Foto inválida.' }, 400);
  const source = new URL('/api/datafotos', render);
  source.search = new URLSearchParams({ action, photo: id });
  if (action === 'free') return Response.redirect(source, 302);

  const fallback = new URL(source);
  fallback.searchParams.set('action', 'preview');
  const key = new Request(url.origin + '/api/datafotos?' + source.searchParams);
  try {
    if (action === 'thumbnail') {
      const asset = await env.ASSETS.fetch(new Request(url.origin + '/_thumbnails/' + id + '.webp'));
      if (asset.ok && asset.headers.get('Content-Type')?.startsWith('image/webp')) {
        const [photo] = await getPhotos([id]);
        if (!photo) return json({ error: 'Foto no encontrada.' }, 404);
        if (!(await freeAlbums([photo])).length) return json({ error: 'La foto pertenece a un álbum pago.' }, 403);
        return new Response(asset.body, { headers: { ...privateHeaders, 'Content-Type': 'image/webp' } });
      }
    }
    const cached = await caches.default.match(key).catch(() => null);
    if (cached) {
      // A cached image may only be shown while the album is still free.
      const [photo] = await getPhotos([id]);
      if (!photo) return json({ error: 'Foto no encontrada.' }, 404);
      if (!(await freeAlbums([photo])).length) return json({ error: 'La foto pertenece a un álbum pago.' }, 403);
      return new Response(cached.body, { headers: { ...privateHeaders, 'Content-Type': 'image/webp' } });
    }

    // Render checks album access before serving the original-derived preview.
    let response = await fetch(source, { redirect: 'manual', signal: AbortSignal.timeout(8000) });
    if (action === 'thumbnail' && response.status === 405) {
      response = await fetch(fallback, { redirect: 'manual', signal: AbortSignal.timeout(8000) });
    }
    if (!response.ok || !response.headers.get('Content-Type')?.startsWith('image/webp')) {
      if ([403, 404].includes(response.status)) return response;
      return Response.redirect(fallback, 302);
    }
    ctx.waitUntil(caches.default.put(key, new Response(response.clone().body, {
      headers: { 'Cache-Control': 'public, max-age=604800', 'Content-Type': 'image/webp' },
    })).catch(() => {}));
    return new Response(response.body, { headers: { ...privateHeaders, 'Content-Type': 'image/webp' } });
  } catch {
    return Response.redirect(fallback, 302);
  }
}

async function photosApi(request, url, env, ctx) {
  const action = url.searchParams.get('action');
  const active = Boolean(env.DATAFOTOS_MERCADOPAGO_TOKEN && env.DATAFOTOS_DELIVERY_KEY);
  if (request.method === 'GET') {
    if (action === 'config') return json({ active, price, cartLimit });
    if (['free', 'preview', 'thumbnail'].includes(action)) return imageResponse(url, action, env, ctx);
  }
  if (!active) return json({ error: 'Las compras todavía no están habilitadas.' }, 503);

  if (action === 'buy' && request.method === 'POST') {
    if (request.headers.get('Origin') !== url.origin) return json({ error: 'Origen inválido.' }, 403);
    const body = await request.text();
    if (body.length > 8192) return json({ error: 'El carrito es demasiado grande.' }, 413);
    let ids;
    try { ids = JSON.parse(body)?.photos; }
    catch { return json({ error: 'Carrito inválido.' }, 400); }
    if (!validIds(ids)) return json({ error: 'Revisá la selección de fotos.' }, 400);
    const photos = await getPhotos(ids);
    if (photos.length !== ids.length) return json({ error: 'Hay fotos que ya no están disponibles.' }, 404);
    if ((await freeAlbums(photos)).length) return json({ error: 'Quitá las fotos gratuitas del carrito.' }, 409);
    const order = crypto.randomUUID();
    const back = url.origin + '/datafotos?compra=' + order;
    const preference = await mp(env, '/checkout/preferences', {
      items: photos.map(({ id, title }) => ({ id, title: ('DATAFOTOS · ' + title).slice(0, 200), quantity: 1, currency_id: 'ARS', unit_price: price })),
      external_reference: order, back_urls: { success: back, pending: back, failure: back }, auto_return: 'approved',
    });
    const checkout = new URL(preference.init_point);
    if (checkout.origin !== 'https://www.mercadopago.com.ar') throw new Error('Checkout inválido');
    const selection = ids.join(',');
    return json({ url: checkout.href }, 200, {
      'Set-Cookie': 'df_' + order + '=' + selection + '.' + proof(env, order, selection) + '; Path=/; Max-Age=2592000; Secure; HttpOnly; SameSite=Lax',
    });
  }

  if (['status', 'download'].includes(action) && request.method === 'GET') {
    const order = url.searchParams.get('order') || '';
    if (!uuid.test(order)) return json({ error: 'Compra inválida.' }, 400);
    const ids = receiptIds(request, env, order);
    if (!ids) return json({ error: 'Abrí la compra desde el navegador en el que pagaste.' }, 403);
    const id = url.searchParams.get('photo') || (ids.length === 1 ? ids[0] : null);
    if (action === 'download' && !ids.includes(id)) return json({ error: 'La foto no forma parte de este pedido.' }, 403);
    const paid = await paymentApproved(env, order, ids.length * price);
    if (action === 'status') return json({ paid, photos: paid ? (await getPhotos(ids)).map(({ id, title }) => ({ id, title })) : [] });
    if (!paid) return json({ error: 'El pago todavía no está confirmado.' }, 403);
    return paidDownload(env, id);
  }
  return json({ error: 'Operación no disponible.' }, 405);
}

const tvPath = /(?:^|\/)(?:datasaotv[^/]*|data-?tv|tv|iptv|vod|peliculas|series|android(?:-catalog)?)(?:[/.]|$)/i;

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url);
    try {
      const path = decodeURIComponent(url.pathname);
      if (path === '/_thumbnails' || path.startsWith('/_thumbnails/')) return new Response(null, { status: 404 });
      if (tvPath.test(path)) return new Response(null, { status: 404 });
      if (url.pathname === '/api/datafotos') return await photosApi(request, url, env, ctx);
      if (url.pathname === '/datafotos/admin' || url.pathname === '/datafotos/admin/') {
        return Response.redirect(new URL('/datafotos?panel=1', url), 302);
      }
      if (!['GET', 'HEAD'].includes(request.method)) return new Response(null, { status: 405 });
      if (url.pathname === '/datafotos' || url.pathname === '/datafotos/') {
        return env.ASSETS.fetch(new Request(new URL('/datafotos/index.html', url), { method: request.method }));
      }
      if (/^\/datafotos\/(?:assets|raw)\//.test(path) || path === '/favicon.svg' || path === '/imagenes/logodata.png') {
        return env.ASSETS.fetch(request);
      }
      const cacheable = request.method === 'GET' && !url.search
        && ['/', '/noticias', '/zona-atlantica', '/partidos', '/posiciones', '/clubes'].includes(url.pathname);
      const pageKey = cacheable ? new Request(url.href) : null;
      if (pageKey) {
        const cached = await caches.default.match(pageKey);
        if (cached) return cached;
      }
      const response = await fetch(render + url.pathname + url.search, { method: request.method, redirect: 'manual' });
      if (response.headers.get('Location')?.startsWith(render + '/')) {
        return Response.redirect(response.headers.get('Location').replace(render, url.origin), response.status);
      }
      if (request.method === 'GET' && response.ok && response.headers.get('Content-Type')?.includes('text/html')) {
        const headers = new Headers(response.headers);
        headers.delete('Content-Length');
        headers.delete('Content-Encoding');
        const html = (await response.text()).replaceAll(render, url.origin);
        if (pageKey && !headers.has('Set-Cookie')) {
          headers.set('Cache-Control', 'public, max-age=60');
          const page = new Response(html, { headers });
          ctx.waitUntil(caches.default.put(pageKey, page.clone()));
          return page;
        }
        return new Response(html, { status: response.status, headers });
      }
      return response;
    } catch {
      return json({ error: 'El servicio no respondió. Probá nuevamente.' }, 502);
    }
  },
};
