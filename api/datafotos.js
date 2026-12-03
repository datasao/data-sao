import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

const origin = 'https://data-sao.vercel.app';
const store = 'https://lpkcmoudvhjbwfukdtdf.supabase.co';
const publishableKey = 'sb_publishable_emLytH99mLLaKr1Dg-lEZw_ujkpLclo';
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const extensions = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' };
const price = 1000;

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

function signature(value) {
  return createHmac('sha256', process.env.DATAFOTOS_DELIVERY_KEY).update(value).digest('hex');
}

function receiptPhoto(req, order) {
  const prefix = 'df_' + order + '=';
  const cookie = (req.headers.cookie || '').split(';').map((value) => value.trim())
    .find((value) => value.startsWith(prefix));
  const [photo, proof] = (cookie?.slice(prefix.length) || '').split('.');
  if (!uuid.test(photo) || !/^[0-9a-f]{64}$/.test(proof || '')) return null;
  const expected = signature(order + '.' + photo);
  return timingSafeEqual(Buffer.from(proof, 'hex'), Buffer.from(expected, 'hex')) ? photo : null;
}

async function getPhoto(id) {
  const [photo] = await json(store + '/rest/v1/datafotos_photos?select=id,title,mime&id=eq.' + id, {
    headers: { apikey: publishableKey },
  });
  return photo;
}

function isPaid(payment, order) {
  return payment.external_reference === order && payment.status === 'approved'
    && payment.live_mode === true && payment.currency_id === 'ARS'
    && Number(payment.transaction_amount) === price
    && Number(payment.transaction_amount_refunded ?? 0) === 0
    && !payment.refunds?.length;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'private, no-store');
  const { action, order } = req.query;
  if (action === 'panel' && req.method === 'GET') return res.redirect(302, '/datafotos?panel=1');
  const active = Boolean(process.env.DATAFOTOS_MERCADOPAGO_TOKEN && process.env.DATAFOTOS_DELIVERY_KEY);
  if (action === 'config' && req.method === 'GET') return res.json({ active, price });
  if (!active) return res.status(503).json({ error: 'Las compras todavía no están habilitadas.' });

  try {
    if (action === 'buy' && req.method === 'POST') {
      if (req.headers.origin !== origin) return res.status(403).json({ error: 'Origen inválido.' });
      const id = req.body?.photo;
      if (typeof id !== 'string' || !uuid.test(id)) return res.status(400).json({ error: 'Foto inválida.' });
      const photo = await getPhoto(id);
      if (!photo) return res.status(404).json({ error: 'Foto no encontrada.' });
      const reference = randomUUID();
      const back = origin + '/datafotos?compra=' + reference;
      const preference = await mercado('/checkout/preferences', {
        items: [{ id, title: ('DATAFOTOS · ' + photo.title).slice(0, 200), quantity: 1, currency_id: 'ARS', unit_price: price }],
        external_reference: reference,
        back_urls: { success: back, failure: back, pending: back },
        auto_return: 'approved',
      });
      const url = new URL(preference.init_point);
      if (url.protocol !== 'https:' || url.hostname !== 'www.mercadopago.com.ar') throw new Error('Checkout inválido');
      res.setHeader('Set-Cookie', 'df_' + reference + '=' + id + '.' + signature(reference + '.' + id)
        + '; Path=/; Max-Age=2592000; HttpOnly; Secure; SameSite=Lax');
      return res.json({ url: url.href });
    }

    if (['status', 'download'].includes(action) && req.method === 'GET') {
      if (typeof order !== 'string' || !uuid.test(order)) return res.status(400).json({ error: 'Compra inválida.' });
      const id = receiptPhoto(req, order);
      if (!id) return res.status(403).json({ error: 'Abrí la compra desde el navegador en el que pagaste.' });
      const data = await mercado('/v1/payments/search?external_reference=' + order + '&sort=date_created&criteria=desc');
      const candidates = Array.isArray(data.results) ? data.results.filter((payment) =>
        payment.status === 'approved' && /^\d{1,24}$/.test(String(payment.id)),
      ) : [];
      let paid = false;
      for (const payment of candidates) {
        if (isPaid(await mercado('/v1/payments/' + payment.id), order)) {
          paid = true;
          break;
        }
      }
      if (action === 'status') return res.json({ paid });
      if (!paid) return res.status(403).json({ error: 'El pago todavía no está confirmado.' });

      const photo = await getPhoto(id);
      if (!photo || !extensions[photo.mime]) return res.status(404).json({ error: 'Original no encontrado.' });
      const filename = 'DATAFOTOS-' + id.slice(0, 8) + '.' + extensions[photo.mime];
      const signed = await json(store + '/storage/v1/object/sign/datafotos-originals/' + id, {
        method: 'POST',
        headers: {
          apikey: publishableKey,
          'Content-Type': 'application/json',
          'x-datafotos-key': process.env.DATAFOTOS_DELIVERY_KEY,
        },
        body: JSON.stringify({ expiresIn: 60 }),
      });
      const download = new URL('/storage/v1' + signed.signedURL, store);
      if (download.origin !== store || !download.pathname.startsWith('/storage/v1/object/sign/datafotos-originals/')) {
        throw new Error('Descarga inválida');
      }
      download.searchParams.set('download', filename);
      return res.redirect(302, download.href);
    }
    return res.status(405).json({ error: 'Operación no disponible.' });
  } catch {
    return res.status(502).json({ error: 'No se pudo completar la operación. Probá nuevamente.' });
  }
}
