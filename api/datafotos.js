import { pipeline } from 'node:stream/promises';
import sharp from 'sharp';
import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

const origin = new URL(process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || 'https://data-sao.vercel.app').origin;
const store = 'https://lpkcmoudvhjbwfukdtdf.supabase.co';
const publishableKey = 'sb_publishable_emLytH99mLLaKr1Dg-lEZw_ujkpLclo';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const price = 1000;
const cartLimit = 60;

async function json(url, options = {}) {
  const response = await fetch(url, { ...options, signal: AbortSignal.timeout(10000) });
  if (!response.ok) throw new Error('Servicio externo no disponible');
  return response.json();
}

function mercado(path, body) {
  return json('https://api.mercadopago.com' + path, {
    headers: { Authorization: 'Bearer ' + process.env.DATAFOTOS_MERCADOPAGO_TOKEN, 'Content-Type': 'application/json' },
    ...(body ? { method: 'POST', body: JSON.stringify(body) } : {}),
  });
}

const transfer = {
  bank: 'Banco Nación',
  holder: 'AMARILLO PEDRO ARGENTINO',
  alias: 'DATA.SAO',
  cbu: '0110461930046104111533',
  whatsapp: '5492920307334',
};

function transferOrders(query, method = 'GET', body) {
  return json(store + '/rest/v1/datafotos_transfer_orders' + query, {
    method,
    headers: {
      apikey: publishableKey,
      'x-datafotos-key': process.env.DATAFOTOS_DELIVERY_KEY,
      'Content-Type': 'application/json',
      Prefer: 'return=representation',
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
}

function signature(value) {
  return createHmac('sha256', process.env.DATAFOTOS_DELIVERY_KEY).update(value).digest('hex');
}

function readCookie(req, name) {
  const prefix = name + '=';
  return (req.headers.cookie || '').split(';').map((value) => value.trim())
    .find((value) => value.startsWith(prefix))?.slice(prefix.length) || '';
}

function transferAccess(req, order) {
  const proof = readCookie(req, 'dft_' + order);
  if (!/^[0-9a-f]{64}$/.test(proof)) return false;
  return timingSafeEqual(Buffer.from(proof, 'hex'), Buffer.from(signature('transfer.' + order), 'hex'));
}

function receiptPhotos(req, order) {
  const [selection, proof] = readCookie(req, 'df_' + order).split('.');
  if (!/^[0-9a-f]{64}$/.test(proof || '')) return null;
  const ids = selection.split(',');
  if (!validSelection(ids)) return null;
  const expected = signature(order + '.' + selection);
  return timingSafeEqual(Buffer.from(proof, 'hex'), Buffer.from(expected, 'hex')) ? ids : null;
}

function validSelection(ids) {
  return Array.isArray(ids) && ids.length > 0 && ids.length <= cartLimit &&
    ids.every((id) => typeof id === 'string' && uuid.test(id)) && new Set(ids).size === ids.length;
}

async function getPhotos(ids) {
  const photos = await json(store + '/rest/v1/datafotos_photos?select=id,title,mime,album&id=in.(' + ids.join(',') + ')', {
    headers: { apikey: publishableKey },
  });
  const byId = new Map(photos.map((photo) => [photo.id, photo]));
  return ids.map((id) => byId.get(id)).filter(Boolean);
}

async function freeAlbums(photos) {
  const albums = [...new Set(photos.map((photo) => photo.album))];
  const quoted = albums.map((album) => '"' + album.replace(/[\\"]/g, '\\$&') + '"');
  const query = new URLSearchParams({ select: 'album', album: 'in.(' + quoted.join(',') + ')', is_free: 'eq.true' });
  const rows = await json(store + '/rest/v1/datafotos_album_modes?' + query, { headers: { apikey: publishableKey } });
  return new Set(rows.map((row) => row.album));
}

async function fetchOriginal(id) {
  const signed = await json(store + '/storage/v1/object/sign/datafotos-originals/' + id, {
    method: 'POST',
    headers: {
      apikey: publishableKey,
      'Content-Type': 'application/json',
      'x-datafotos-key': process.env.DATAFOTOS_DELIVERY_KEY,
    },
    body: JSON.stringify({ expiresIn: 60 }),
  });
  const source = new URL('/storage/v1' + signed.signedURL, store);
  if (source.origin !== store || source.pathname !== '/storage/v1/object/sign/datafotos-originals/' + id) {
    throw new Error('Original inválido');
  }

  const file = await fetch(source, { signal: AbortSignal.timeout(15000) });
  if (!file.ok || !file.body) throw new Error('Imagen no disponible');
  return file;
}

async function photoImage(file) {
  return sharp(Buffer.from(await file.arrayBuffer()), { limitInputPixels: 90000000 }).autoOrient();
}

const previewCache = new Map();
const activePreviews = new Map();
const previewLanes = [Promise.resolve(), Promise.resolve()];
let nextPreviewLane = 0;

async function previewBytes(id, size) {
  const key = id + ':' + size;
  if (previewCache.has(key)) return previewCache.get(key);
  if (activePreviews.has(key)) return activePreviews.get(key);

  // Bound concurrent conversions to keep large originals within the hosting memory limit.
  const lane = nextPreviewLane++ % previewLanes.length;
  const job = previewLanes[lane].then(async () => {
    const image = await photoImage(await fetchOriginal(id));
    const bytes = await image
      .resize({ width: size, height: size, fit: 'inside', withoutEnlargement: true })
      .webp({ quality: size === 480 ? 74 : 84, effort: 1 })
      .toBuffer();
    if (size === 480) {
      if (previewCache.size >= 128) previewCache.delete(previewCache.keys().next().value);
      previewCache.set(key, bytes);
    }
    return bytes;
  });
  activePreviews.set(key, job);
  previewLanes[lane] = job.catch(() => {});
  try {
    return await job;
  } finally {
    activePreviews.delete(key);
  }
}

async function deliverPhoto(photo, res, mode) {
  const { id, mime } = photo;
  const extension = extensions[mime];
  if (!extension) return res.status(404).json({ error: 'Foto no encontrada.' });

  if (mode === 'preview' || mode === 'thumbnail') {
    const bytes = await previewBytes(id, mode === 'thumbnail' ? 480 : 1440);
    res.setHeader('Content-Type', 'image/webp');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    return res.end(bytes);
  }
  const file = await fetchOriginal(id);
  const download = mode === 'free' ? await addCornerLogo(file, extension) : file.body;
  res.setHeader('Content-Type', mime);
  res.setHeader('Content-Disposition', 'attachment; filename="DATAFOTOS-' + id.slice(0, 8) + '.' + extension + '"');
  res.setHeader('X-Content-Type-Options', 'nosniff');
  await pipeline(download, res);
}

async function addCornerLogo(file, extension) {
  const [image, logo] = await Promise.all([
    photoImage(file),
    fetch(origin + '/imagenes/logodata.png', { signal: AbortSignal.timeout(8000) }),
  ]);
  if (!logo.ok) throw new Error('Logo no disponible');
  const { width, height, autoOrient } = await image.metadata();
  const oriented = autoOrient ?? { width, height };
  const shortSide = Math.min(oriented.width, oriented.height);
  const size = Math.max(1, Math.round(shortSide * 0.12));
  const margin = Math.max(0, Math.round(shortSide * 0.025));
  const mark = await sharp(Buffer.from(await logo.arrayBuffer())).trim().resize({
    width: size, height: Math.max(1, Math.round(shortSide * 0.08)), fit: 'inside',
  }).png().toBuffer({ resolveWithObject: true });

  const padding = Math.floor(margin / 3);
  const badgeWidth = mark.info.width + 2 * padding;
  const badgeHeight = mark.info.height + 2 * padding;
  const left = Math.max(0, oriented.width - badgeWidth - margin);
  const top = Math.max(0, oriented.height - badgeHeight - margin);
  const background = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${badgeWidth}" height="${badgeHeight}"><rect width="100%" height="100%" rx="${padding}" fill="#101715" opacity=".5"/></svg>`);
  image.composite([
    { input: background, left, top },
    { input: mark.data, left: left + padding, top: top + padding },
  ]);
  if (extension === 'jpg') image.jpeg({ quality: 96, chromaSubsampling: '4:4:4' });
  else if (extension === 'webp') image.webp({ quality: 96 });
  else image.png();

  return image;
}

function isPaid(payment, order, total) {
  return payment.external_reference === order && payment.status === 'approved'
    && payment.live_mode === true && payment.currency_id === 'ARS'
    && Number(payment.transaction_amount) === total
    && Number(payment.transaction_amount_refunded ?? 0) === 0
    && !payment.refunds?.length;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const { action, order } = req.query;
  if (action === 'panel' && req.method === 'GET') return res.redirect(302, '/datafotos?panel=1');
  const active = Boolean(process.env.DATAFOTOS_DELIVERY_KEY);
  const checkoutActive = active && Boolean(process.env.DATAFOTOS_MERCADOPAGO_TOKEN);
  if (action === 'config' && req.method === 'GET') return res.json({ active: checkoutActive, price, cartLimit });
  try {
    if (['free', 'preview', 'thumbnail'].includes(action) && req.method === 'GET') {
      const id = req.query.photo;
      if (typeof id !== 'string' || !uuid.test(id)) return res.status(400).json({ error: 'Foto inválida.' });
      const [photo] = await getPhotos([id]);
      if (!photo) return res.status(404).json({ error: 'Foto no encontrada.' });
      if (!(await freeAlbums([photo])).has(photo.album)) {
        return res.status(403).json({ error: 'Esta foto pertenece a un álbum pago.' });
      }
      return await deliverPhoto(photo, res, action);
    }
    if (!active) return res.status(503).json({ error: 'Las compras todavía no están habilitadas.' });
    if (action === 'buy' && req.method === 'POST') {
      if (!checkoutActive) return res.status(503).json({ error: 'Mercado Pago no está disponible.' });
      if (req.headers.origin !== origin) return res.status(403).json({ error: 'Origen inválido.' });
      const ids = req.body?.photos ?? [req.body?.photo];
      if (!validSelection(ids)) return res.status(400).json({ error: 'Revisá la selección de fotos.' });
      const photos = await getPhotos(ids);
      if (photos.length !== ids.length) return res.status(404).json({ error: 'Alguna de las fotos ya no está disponible.' });
      if ((await freeAlbums(photos)).size) {
        return res.status(409).json({ error: 'Hay fotos de un álbum gratuito en tu carrito. Quitalas y descargalas desde su álbum.' });
      }
      const reference = randomUUID();
      const selection = ids.join(',');
      const back = origin + '/datafotos?compra=' + reference;
      const preference = await mercado('/checkout/preferences', {
        items: photos.map((photo) => ({
          id: photo.id, title: ('DATAFOTOS · ' + photo.title).slice(0, 200), quantity: 1,
          currency_id: 'ARS', unit_price: price,
        })),
        external_reference: reference,
        back_urls: { success: back, failure: back, pending: back },
        auto_return: 'approved',
      });
      const url = new URL(preference.init_point);
      if (url.protocol !== 'https:' || url.hostname !== 'www.mercadopago.com.ar') throw new Error('Checkout inválido');
      res.setHeader('Set-Cookie', 'df_' + reference + '=' + selection + '.' + signature(reference + '.' + selection)
        + '; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax');
      return res.json({ url: url.href });
    }

    if (action === 'report' && req.method === 'POST') {
      if (req.headers.origin !== origin) return res.status(403).json({ error: 'Origen inválido.' });
      if (typeof order !== 'string' || !uuid.test(order) || !transferAccess(req, order)) {
        return res.status(403).json({ error: 'Abrí el pedido desde el navegador donde lo creaste.' });
      }
      const query = '?id=eq.' + order;
      const [updated] = await transferOrders(query + '&status=eq.draft', 'PATCH', {
        status: 'pending', reported_at: new Date().toISOString(),
      });
      const [current] = updated ? [updated] : await transferOrders(query);
      if (!current) return res.status(404).json({ error: 'Pedido no encontrado.' });
      return res.json({ status: current.status });
    }

    if (['status', 'download'].includes(action) && req.method === 'GET') {
      if (typeof order !== 'string' || !uuid.test(order)) return res.status(400).json({ error: 'Compra inválida.' });
      if (transferAccess(req, order)) {
        const [purchase] = await transferOrders('?id=eq.' + order);
        if (!purchase) return res.status(404).json({ error: 'Pedido no encontrado.' });
        if (action === 'status') {
          return res.json({
            method: 'transfer', status: purchase.status, paid: purchase.status === 'approved',
            photos: purchase.photos, total: purchase.total, transfer,
          });
        }
        if (purchase.status !== 'approved') {
          return res.status(403).json({ error: 'El pedido todavía no fue aprobado.' });
        }
        const id = req.query.photo ?? (purchase.photos.length === 1 ? purchase.photos[0].id : null);
        if (!purchase.photos.some((photo) => photo.id === id)) {
          return res.status(403).json({ error: 'La foto no pertenece a esta compra.' });
        }
        const [photo] = await getPhotos([id]);
        if (!photo) return res.status(404).json({ error: 'Foto no encontrada.' });
        return await deliverPhoto(photo, res, 'paid');
      }
      const ids = receiptPhotos(req, order);
      if (!ids) return res.status(403).json({ error: 'Abrí la compra desde el navegador en el que pagaste.' });
      const id = req.query.photo ?? (ids.length === 1 ? ids[0] : null);
      if (action === 'download' && !ids.includes(id)) return res.status(403).json({ error: 'La foto no pertenece a esta compra.' });
      if (!checkoutActive) return res.status(503).json({ error: 'Mercado Pago no está disponible.' });
      const data = await mercado('/v1/payments/search?external_reference=' + order + '&sort=date_created&criteria=desc');
      const candidates = Array.isArray(data.results) ? data.results.filter((payment) =>
        payment.status === 'approved' && /^\d{1,24}$/.test(String(payment.id)),
      ) : [];
      let paid = false;
      for (const payment of candidates) {
        if (isPaid(await mercado('/v1/payments/' + payment.id), order, ids.length * price)) {
          paid = true;
          break;
        }
      }
      if (action === 'status') {
        const photos = paid ? await getPhotos(ids) : [];
        return res.json({ paid, photos: photos.map(({ id, title }) => ({ id, title })) });
      }
      if (!paid) return res.status(403).json({ error: 'El pago todavía no está confirmado.' });

      const [photo] = await getPhotos([id]);
      if (!photo) return res.status(404).json({ error: 'Foto no encontrada.' });
      return await deliverPhoto(photo, res, 'paid');
    }
    return res.status(405).json({ error: 'Operación no disponible.' });
  } catch {
    if (res.headersSent || res.destroyed) return;
    return res.status(502).json({ error: 'No se pudo completar la operación. Probá nuevamente.' });
  }
}
