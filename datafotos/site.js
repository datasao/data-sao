const base = 'https://lpkcmoudvhjbwfukdtdf.supabase.co';
const apiKey = 'sb_publishable_emLytH99mLLaKr1Dg-lEZw_ujkpLclo';
const $ = (id) => document.getElementById(id);
const maxPhotoSize = 25 * 1024 * 1024;
const supported = new Set(['image/jpeg', 'image/png', 'image/webp']);
let accessToken = '';

async function supabase(path, { method = 'GET', body, mime = 'application/json', prefer } = {}) {
  const headers = { apikey: apiKey };
  if (accessToken) headers.Authorization = 'Bearer ' + accessToken;
  if (body) headers['Content-Type'] = mime;
  if (prefer) headers.Prefer = prefer;
  const response = await fetch(base + path, { method, headers, body });
  if (!response.ok) throw new Error('No se pudo completar la operación (' + response.status + ').');
  const text = await response.text();
  return text ? JSON.parse(text) : null;
}

async function api(action, options) {
  const response = await fetch('/api/datafotos?action=' + action, options);
  const result = await response.json();
  if (!response.ok) throw new Error(result.error || 'No se pudo completar la operación.');
  return result;
}

const cartKey = 'datafotos-cart';
const recentOrderKey = 'datafotos-recent-order';
const money = new Intl.NumberFormat('es-AR', {
  style: 'currency', currency: 'ARS', maximumFractionDigits: 0,
});

function savedCart() {
  try {
    const items = JSON.parse(localStorage.getItem(cartKey) || '[]');
    return new Map(items.filter(({ id, title }) =>
      typeof id === 'string' && /^[a-f0-9-]{36}$/.test(id) && typeof title === 'string',
    ).map((photo) => [photo.id, photo]));
  } catch {
    return new Map();
  }
}

function previewUrl(id, free, large = false) {
  if (free) return '/api/datafotos?action=' + (large ? 'preview' : 'thumbnail') + '&photo=' + encodeURIComponent(id);
  return base + '/storage/v1/object/public/datafotos-previews/' + id + '.webp';
}

function albumCard(album) {
  const card = document.createElement('a');
  card.className = 'card album-card';
  card.href = '/datafotos?' + new URLSearchParams({ album: album.album });
  const cover = new Image();
  cover.src = previewUrl(album.cover_id, album.is_free);
  cover.alt = '';
  cover.loading = 'lazy';
  const details = document.createElement('div');
  const name = document.createElement('h3');
  name.textContent = album.album;
  const count = document.createElement('p');
  count.textContent = album.photo_count + (Number(album.photo_count) === 1 ? ' foto' : ' fotos');
  if (album.is_free) count.append(' · Gratuito');
  details.append(name, count);
  card.append(cover, details);
  return card;
}

async function albumMode(album) {
  const params = new URLSearchParams({ select: 'is_free', album: 'eq.' + album });
  const rows = await supabase('/rest/v1/datafotos_album_modes?' + params);
  return rows[0]?.is_free;
}

function setAlbumMode(album, isFree, replace) {
  return supabase('/rest/v1/datafotos_album_modes?on_conflict=album', {
    method: 'POST', body: JSON.stringify({ album, is_free: isFree }),
    prefer: replace ? 'resolution=merge-duplicates' : 'resolution=ignore-duplicates',
  });
}

function freeDownload(id) {
  return '/api/datafotos?action=free&photo=' + encodeURIComponent(id);
}

async function showGallery() {
  $('gallery').hidden = false;
  const album = new URLSearchParams(location.search).get('album');
  if (album) {
    $('album-back').hidden = false;
    $('album-intro').hidden = false;
    $('gallery-heading').textContent = album;
    document.title = album + ' | DATAFOTOS';
  }
  $('more').textContent = album ? 'Ver más fotos' : 'Ver más álbumes';
  let free = false;
  if (album) {
    try {
      free = await albumMode(album) === true;
    } catch {
      $('gallery-status').textContent = 'No se pudo comprobar el tipo de álbum. Recargá para volver a intentar.';
      return;
    }
    $('album-intro').textContent = free
      ? 'Álbum gratuito. Descargá las fotos en tamaño completo con el logo de DATA SAO.'
      : 'Elegí tus fotos. La descarga viene sin marca de agua. $1.000 ARS por foto.';
  }
  let config = { active: false, price: 1000, cartLimit: 60 };
  const cart = savedCart();
  const selections = new Map();
  let viewing;
  let paying = false;

  function setSelectionLabel(button, photo) {
    const selected = cart.has(photo.id);
    button.textContent = selected ? 'Quitar del carrito' : 'Agregar al carrito';
    button.setAttribute('aria-pressed', String(selected));
    button.disabled = !config.active || paying;
  }

  function paintCart() {
    try { localStorage.setItem(cartKey, JSON.stringify([...cart.values()])); } catch {}
    $('cart-items').replaceChildren(...[...cart.values()].map((photo) => {
      const row = document.createElement('li');
      const name = document.createElement('span');
      name.textContent = photo.title;
      const remove = document.createElement('button');
      remove.type = 'button';
      remove.textContent = 'Quitar';
      remove.setAttribute('aria-label', 'Quitar ' + photo.title + ' del carrito');
      remove.disabled = paying;
      remove.onclick = () => toggle(photo);
      row.append(name, remove);
      return row;
    }));
    $('cart-total').textContent = cart.size
      ? cart.size + (cart.size === 1 ? ' foto' : ' fotos') + ' · Total ' + money.format(cart.size * config.price) + ' ARS'
      : 'Tu carrito está vacío.';
    $('cart').hidden = (!album || free) && !cart.size;
    $('checkout').disabled = !config.active || !cart.size || paying;
    for (const [id, button] of selections) setSelectionLabel(button, { id });
    if (viewing) setSelectionLabel($('viewer-select'), viewing);
  }

  function toggle(photo) {
    if (paying) return;
    $('cart-error').textContent = '';
    if (cart.has(photo.id)) cart.delete(photo.id);
    else if (cart.size < config.cartLimit) cart.set(photo.id, { id: photo.id, title: photo.title });
    else {
      $('cart-error').textContent = 'Podés comprar hasta ' + config.cartLimit + ' fotos por operación.';
      return;
    }
    paintCart();
  }

  function openPreview(photo) {
    viewing = photo;
    $('photo-title').textContent = photo.title;
    $('photo-large').src = previewUrl(photo.id, free, true);
    $('photo-large').alt = photo.title;
    $('viewer-select').hidden = free;
    $('viewer-download').hidden = !free;
    if (free) $('viewer-download').href = freeDownload(photo.id);
    else setSelectionLabel($('viewer-select'), photo);
    $('photo-view').showModal();
  }

  $('viewer-select').onclick = () => { if (viewing) toggle(viewing); };
  $('photo-view').addEventListener('close', () => { viewing = null; });
  $('checkout').onclick = async () => {
    paying = true;
    $('cart-error').textContent = '';
    paintCart();
    try {
      const result = await api('buy', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ photos: [...cart.keys()] }),
      });
      location.assign(result.url);
    } catch (error) {
      $('cart-error').textContent = error.message;
      paying = false;
      paintCart();
    }
  };
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      paying = false;
      paintCart();
    }
  });

  function photoCard(photo) {
    const card = document.createElement('article');
    card.className = 'card';
    const open = document.createElement('button');
    open.type = 'button';
    open.className = 'preview-button';
    open.setAttribute('aria-label', 'Ver en grande: ' + photo.title);
    open.onclick = () => openPreview(photo);
    const image = new Image();
    image.src = previewUrl(photo.id, free);
    image.alt = photo.title;
    image.loading = 'lazy';
    const label = document.createElement('span');
    label.textContent = 'Ver en grande';
    open.append(image, label);
    const details = document.createElement('div');
    const title = document.createElement('h2');
    title.textContent = photo.title;
    const album = document.createElement('p');
    album.textContent = photo.album;
    const button = document.createElement(free ? 'a' : 'button');
    if (free) {
      button.className = 'button';
      button.href = freeDownload(photo.id);
      button.textContent = 'Descargar foto';
    } else {
      button.type = 'button';
      setSelectionLabel(button, photo);
      button.onclick = () => toggle(photo);
      selections.set(photo.id, button);
    }
    details.append(title, album, button);
    card.append(open, details);
    return card;
  }

  paintCart();
  api('config').then((result) => {
    config = result;
    paintCart();
    if (!config.active) $('cart-error').textContent = 'Las compras no están disponibles en este momento.';
  }).catch(() => {
    $('cart-error').textContent = 'Las compras no están disponibles en este momento.';
  });
  let offset = 0;
  const pageSize = free ? 18 : 48;
  async function load() {
    $('more').disabled = true;
    try {
      const params = new URLSearchParams({ limit: String(pageSize), offset: String(offset) });
      let resource;
      if (album) {
        resource = 'datafotos_photos';
        params.set('select', 'id,title,album');
        params.set('album', 'eq.' + album);
        params.set('order', 'created_at.desc,id.desc');
      } else {
        resource = 'datafotos_albums';
        params.set('select', 'album,cover_id,photo_count,is_free');
        params.set('order', 'updated_at.desc,album.asc');
      }
      const rows = await supabase('/rest/v1/' + resource + '?' + params);
      $('photos').append(...rows.map(album ? photoCard : albumCard));
      $('gallery-status').textContent = offset || rows.length ? ''
        : album ? 'Este álbum no tiene fotos publicadas.' : 'Todavía no hay álbumes publicados.';
      offset += rows.length;
      $('more').hidden = rows.length < pageSize;
    } catch {
      $('gallery-status').textContent = 'No se pudo cargar la galería. Recargá para volver a intentar.';
    } finally {
      $('more').disabled = false;
    }
  }
  $('more').onclick = load;
  const order = new URLSearchParams(location.search).get('compra');
  if (!order) {
    try {
      const recent = localStorage.getItem(recentOrderKey);
      if (/^\/datafotos\?compra=[a-f0-9-]{36}$/.test(recent)) {
        $('recent-purchase').querySelector('a').href = recent;
        $('recent-purchase').hidden = false;
      }
    } catch {}
  }
  if (order) {
    $('receipt').hidden = false;
    let retryTimer;
    let retries = 0;
    let awaitingTransfer = false;
    let autoDownloadStarted = false;
    const refreshPending = () => {
      if (awaitingTransfer && !document.hidden) check();
    };
    const check = async () => {
      if ($('recheck').disabled) return;
      clearTimeout(retryTimer);
      $('recheck').disabled = true;
      if (!awaitingTransfer && !$('downloads').children.length) {
        $('receipt-status').textContent = 'Verificando el pago…';
      }
      try {
        const query = '&order=' + encodeURIComponent(order);
        const result = await api('status' + query);
        const { paid, photos = [] } = result;
        if (result.method === 'transfer') {
          awaitingTransfer = result.status === 'pending';
          renderTransferReceipt(order, result, check);
          if (!paid) return;
        }
        if (!paid) {
          if (retries < 4) {
            retries += 1;
            $('receipt-status').textContent = 'Esperando la confirmación de Mercado Pago…';
            retryTimer = setTimeout(check, 3500);
          } else {
            $('receipt-status').textContent = 'El pago todavía no está confirmado. Podés volver a verificarlo.';
          }
          return;
        }
        $('receipt-status').textContent = photos.length
          ? 'Pago confirmado. Tus fotos están listas para descargar.'
          : 'Pago confirmado. No encontramos las fotos de esta compra.';
        $('downloads').replaceChildren(...photos.map((photo) => {
          cart.delete(photo.id);
          const row = document.createElement('li');
          const link = document.createElement('a');
          link.className = 'button';
          link.textContent = 'Descargar ' + photo.title;
          link.href = '/api/datafotos?action=download' + query + '&photo=' + encodeURIComponent(photo.id);
          row.append(link);
          return row;
        }));
        paintCart();
        if (photos.length === 1 && !autoDownloadStarted) {
          autoDownloadStarted = true;
          const downloadKey = 'datafotos-auto-download:' + order;
          try {
            if (sessionStorage.getItem(downloadKey)) return;
            sessionStorage.setItem(downloadKey, '1');
          } catch {
            // Keep the manual link available when storage is unavailable.
          }
          const frame = document.createElement('iframe');
          frame.hidden = true;
          frame.title = 'Descarga de DATAFOTOS';
          frame.src = $('downloads').querySelector('a').href;
          $('receipt').append(frame);
          $('receipt-status').textContent = 'Pago confirmado. Si la descarga no empieza sola, tocá el botón de descarga.';
        }
      } catch (error) {
        $('receipt-status').textContent = error.message;
      } finally {
        $('recheck').disabled = false;
        if (awaitingTransfer && !document.hidden) retryTimer = setTimeout(refreshPending, 8000);
      }
    };
    document.addEventListener('visibilitychange', refreshPending);
    window.addEventListener('focus', refreshPending);
    window.addEventListener('pageshow', (event) => {
      if (event.persisted) refreshPending();
    });
    $('recheck').onclick = () => {
      retries = 0;
      check();
    };
    check();
  }
  await load();
}

const transferStates = {
  draft: 'Transferí el importe indicado y después tocá «Ya pagué».',
  pending: 'Aviso registrado. Volvé a esta pestaña después de enviar el mensaje. La descarga aparecerá acá cuando se apruebe el pedido.',
  approved: 'Transferencia aprobada.',
  rejected: 'El pedido fue rechazado. Contactanos por WhatsApp si ya hiciste la transferencia.',
};

function renderTransferReceipt(order, purchase, refresh) {
  const { status, total, photos, transfer } = purchase;
  const detail = $('transfer-details');
  const note = $('transfer-note');
  detail.hidden = false;
  $('receipt-status').textContent = transferStates[status];
  $('transfer-reference').textContent = 'Pedido ' + order.slice(0, 8).toUpperCase() + ' · Total ' + money.format(total) + ' ARS';
  $('transfer-photos').replaceChildren(...photos.map(({ title, album }) => {
    const row = document.createElement('li');
    row.textContent = title + ' · ' + album;
    return row;
  }));
  $('transfer-bank').hidden = status !== 'draft';
  $('transfer-account').textContent = [transfer.bank, transfer.holder, 'Alias ' + transfer.alias, 'CBU ' + transfer.cbu].join(' · ');
  $('copy-alias').onclick = async () => {
    try {
      await navigator.clipboard.writeText(transfer.alias);
      note.textContent = 'Alias copiado.';
    } catch {
      note.textContent = 'Copiá el alias ' + transfer.alias + ' desde los datos de la cuenta.';
    }
  };
  $('recheck').hidden = status !== 'pending';
  const message = ['Hola, hice una transferencia por mi pedido de DATAFOTOS.',
    'Pedido ' + order, 'Total ' + money.format(total) + ' ARS',
    ...photos.slice(0, 8).map(({ title }) => '• ' + title),
    ...(photos.length > 8 ? ['Y ' + (photos.length - 8) + ' fotos más en el pedido.'] : []),
  ].join('\n');
  const whatsapp = $('payment-whatsapp');
  whatsapp.href = 'https://wa.me/' + transfer.whatsapp + '?text=' + encodeURIComponent(message);
  whatsapp.hidden = status !== 'pending' && status !== 'rejected';

  $('report-payment').onclick = async () => {
    const button = $('report-payment');
    button.disabled = true;
    note.textContent = '';
    const chat = window.open('', '_blank');
    if (chat) chat.opener = null;
    try {
      const result = await api('report&order=' + encodeURIComponent(order), { method: 'POST' });
      if (result.status === 'pending') {
        note.textContent = 'En WhatsApp, tocá «Enviar» y después volvé a DATAFOTOS.';
        if (chat && !chat.closed) chat.location.replace(whatsapp.href);
        else note.textContent = 'Tocá «Enviar aviso por WhatsApp» para abrir el chat.';
      } else {
        chat?.close();
      }
      await refresh();
    } catch (error) {
      chat?.close();
      note.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
}

async function watermark(file, logo) {
  const bitmap = await createImageBitmap(file);
  try {
    const scale = Math.min(1, 1440 / Math.max(bitmap.width, bitmap.height));
    const width = Math.max(1, Math.round(bitmap.width * scale));
    const height = Math.max(1, Math.round(bitmap.height * scale));
    const canvas = document.createElement('canvas');
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#17201d';
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    const size = Math.max(40, Math.min(width, height) / 3.4);
    const logoHeight = size * logo.naturalHeight / logo.naturalWidth;
    const diagonal = Math.hypot(width, height);
    ctx.translate(width / 2, height / 2);
    ctx.rotate(-Math.PI / 8);
    ctx.globalAlpha = 0.62;
    ctx.shadowColor = '#000';
    ctx.shadowBlur = 3;
    let row = 0;
    for (let y = -diagonal / 2; y < diagonal / 2; y += size * 0.56, row++) {
      for (let x = -diagonal / 2; x < diagonal / 2; x += size * 1.13) {
        ctx.drawImage(logo, x + (row % 2) * size * 0.54, y, size, logoHeight);
      }
    }
    return await new Promise((resolve, reject) => canvas.toBlob(
      (blob) => blob && blob.type === 'image/webp' ? resolve(blob) : reject(new Error('No se pudo generar la vista previa.')),
      'image/webp', 0.84,
    ));
  } finally {
    bitmap.close();
  }
}

async function convertCr2(file) {
  if (!file.size || file.size > 64 * 1024 * 1024) {
    throw new Error('Usá un archivo CR2 de hasta 64 MB.');
  }

  const assets = location.origin + '/datafotos/raw/0.1.1/';
  const worker = new Worker(assets + 'worker.js');
  let sequence = 0;
  function run(type, payload = {}, transfer = []) {
    return new Promise((resolve, reject) => {
      const id = ++sequence;
      const timeout = setTimeout(() => reject(new Error('Tiempo de conversión agotado.')), 90000);
      worker.onmessage = ({ data }) => {
        if (data.id !== id) return;
        clearTimeout(timeout);
        if (data.type === 'error') reject(new Error(data.error));
        else resolve(data.result);
      };
      worker.onerror = () => {
        clearTimeout(timeout);
        reject(new Error('Error al iniciar el conversor.'));
      };
      worker.postMessage({ id, type, ...payload }, transfer);
    });
  }

  let pixels;
  try {
    await run('init', { coreUrl: assets + 'rawconvert-core.js', wasmUrl: assets + 'rawconvert-core.wasm' });
    const data = await file.arrayBuffer();
    pixels = await run('convert', { data, filename: file.name }, [data]);
  } catch {
    throw new Error('No se pudo procesar el CR2. Verificá el archivo o intentá de nuevo.');
  } finally {
    worker.terminate();
  }

  const { width, height, colors, bitsPerSample, data } = pixels;
  if (!width || !height || colors !== 3 || bitsPerSample !== 8 || data.length !== width * height * 3) {
    throw new Error('El CR2 devolvió una imagen incompatible.');
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  try {
    const context = canvas.getContext('2d');
    const image = context.createImageData(width, height);
    for (let rgb = 0, rgba = 0; rgb < data.length; rgb += 3, rgba += 4) {
      image.data[rgba] = data[rgb];
      image.data[rgba + 1] = data[rgb + 1];
      image.data[rgba + 2] = data[rgb + 2];
      image.data[rgba + 3] = 255;
    }
    context.putImageData(image, 0, 0);
    const jpeg = (quality) => new Promise((resolve, reject) => canvas.toBlob(
      (blob) => blob?.type === 'image/jpeg' ? resolve(blob) : reject(new Error('No se pudo generar el JPG.')),
      'image/jpeg', quality,
    ));
    let blob = await jpeg(0.96);
    if (blob.size > maxPhotoSize) blob = await jpeg(0.90);
    if (blob.size > maxPhotoSize) throw new Error('El JPG generado supera los 25 MB.');
    return new File([blob], file.name.replace(/\.cr2$/i, '.jpg'), { type: 'image/jpeg' });
  } finally {
    canvas.width = canvas.height = 0;
  }
}

async function publish(file, album, logo) {
  if (/\.cr2$/i.test(file.name)) file = await convertCr2(file);
  if (!supported.has(file.type) || !file.size || file.size > maxPhotoSize) {
    throw new Error('Usá un JPG, PNG o WebP de hasta 25 MB.');
  }
  const id = crypto.randomUUID();
  const preview = await watermark(file, logo);
  const title = file.name.replace(/\.[^.]+$/, '').trim().slice(0, 160) || 'Foto de ' + album;
  const originalPath = '/storage/v1/object/datafotos-originals/' + id;
  const previewPath = '/storage/v1/object/datafotos-previews/' + id + '.webp';
  try {
    await supabase(originalPath, { method: 'POST', body: file, mime: file.type });
    await supabase(previewPath, { method: 'POST', body: preview, mime: preview.type });
    await supabase('/rest/v1/datafotos_photos', {
      method: 'POST', body: JSON.stringify({ id, title, album, mime: file.type }),
    });
  } catch (error) {
    await Promise.allSettled([previewPath, originalPath].map((path) => supabase(path, { method: 'DELETE' })));
    throw error;
  }
}

function setupOrders() {
  const panel = $('orders-panel');
  const list = $('orders-list');
  const status = $('orders-status');
  const filter = $('orders-filter');
  const more = $('orders-more');
  const refresh = $('orders-refresh');
  const labels = { pending: 'Pendiente', approved: 'Aprobado', rejected: 'Rechazado' };
  const pageSize = 25;
  let offset = 0;
  let revision = 0;

  function orderCard(order) {
    const card = document.createElement('article');
    card.className = 'order-card';
    const title = document.createElement('h3');
    title.textContent = 'Pedido ' + order.id.slice(0, 8).toUpperCase() + ' · ' + labels[order.status];
    const summary = document.createElement('p');
    summary.textContent = money.format(order.total) + ' ARS · ' + order.photos.length + ' foto(s) · '
      + new Date(order.reported_at).toLocaleString('es-AR', { timeZone: 'America/Argentina/Buenos_Aires' });
    const photos = document.createElement('ul');
    photos.replaceChildren(...order.photos.map((photo) => {
      const row = document.createElement('li');
      row.textContent = photo.title + ' · ' + photo.album;
      return row;
    }));
    card.append(title, summary, photos);
    if (order.status === 'pending') {
      const actions = document.createElement('div');
      actions.className = 'order-actions';
      for (const [value, label] of [['approved', 'Aprobar'], ['rejected', 'Rechazar']]) {
        const button = document.createElement('button');
        button.type = 'button';
        button.textContent = label;
        button.onclick = async () => {
          if (!window.confirm(value === 'approved'
            ? '¿Confirmás que la transferencia de ' + money.format(order.total) + ' ingresó a Banco Nación?'
            : '¿Confirmás que querés rechazar este pedido?')) return;
          for (const action of actions.children) action.disabled = true;
          try {
            const rows = await supabase('/rest/v1/datafotos_transfer_orders?id=eq.' + order.id + '&status=eq.pending', {
              method: 'PATCH', body: JSON.stringify({ status: value, reviewed_at: new Date().toISOString() }),
              prefer: 'return=representation',
            });
            await loadOrders(true);
            if (!panel.hidden) status.textContent = rows.length ? 'Pedido ' + labels[value].toLowerCase() + '.' : 'El pedido ya fue revisado.';
          } catch (error) {
            status.textContent = error.message;
            for (const action of actions.children) action.disabled = false;
          }
        };
        actions.append(button);
      }
      card.append(actions);
    }
    return card;
  }

  async function loadOrders(reset) {
    const request = ++revision;
    if (reset) {
      offset = 0;
      list.replaceChildren();
    }
    refresh.disabled = more.disabled = true;
    status.textContent = 'Cargando pedidos…';
    try {
      const params = new URLSearchParams({
        select: 'id,photos,total,status,reported_at', order: 'reported_at.desc,id.desc',
        offset: String(offset), limit: String(pageSize),
      });
      if (filter.value !== 'all') params.set('status', 'eq.' + filter.value);
      const rows = await supabase('/rest/v1/datafotos_transfer_orders?' + params);
      if (request !== revision) return;
      list.append(...rows.map(orderCard));
      offset += rows.length;
      more.hidden = rows.length < pageSize;
      status.textContent = offset ? '' : 'No hay pedidos en este estado.';
    } catch (error) {
      if (request === revision) status.textContent = error.message;
    } finally {
      if (request === revision) refresh.disabled = more.disabled = false;
    }
  }

  refresh.onclick = filter.onchange = () => loadOrders(true);
  more.onclick = () => loadOrders(false);
  return {
    open() {
      panel.hidden = false;
      loadOrders(true);
    },
    close() {
      revision += 1;
      panel.hidden = true;
      list.replaceChildren();
    },
  };
}

function showAdmin() {
  document.title = 'Cargar fotos | DATAFOTOS';
  $('admin').hidden = false;
  const status = $('admin-status');
  const orders = setupOrders();
  const access = $('album-access');
  const modes = new Map();
  async function refreshAlbums() {
    const selected = access.elements.album.value;
    const rows = await supabase('/rest/v1/datafotos_albums?select=album,is_free&order=updated_at.desc');
    modes.clear();
    access.elements.album.replaceChildren(...rows.map((row) => {
      const option = document.createElement('option');
      option.value = option.textContent = row.album;
      modes.set(row.album, row.is_free);
      return option;
    }));
    if (modes.has(selected)) access.elements.album.value = selected;
    access.elements.album.onchange();
    access.hidden = !rows.length;
  }

  access.elements.album.onchange = () => {
    access.elements.access.value = modes.get(access.elements.album.value) ? 'free' : 'paid';
  };
  access.onsubmit = async (event) => {
    event.preventDefault();
    const album = access.elements.album.value;
    const isFree = access.elements.access.value === 'free';
    if (!album) return;
    const save = access.querySelector('button');
    save.disabled = true;
    try {
      await setAlbumMode(album, isFree, true);
      await refreshAlbums();
      status.textContent = 'Álbum actualizado: ' + (isFree ? 'gratuito.' : 'pago.');
    } catch (error) {
      status.textContent = error.message;
    } finally {
      save.disabled = false;
    }
  };
  $('upload').elements.album.addEventListener('change', (event) => {
    const known = modes.get(event.currentTarget.value.trim());
    if (known !== undefined) $('upload').elements.access.value = known ? 'free' : 'paid';
  });
  $('login').onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const button = form.querySelector('button');
    button.disabled = true;
    try {
      const result = await supabase('/auth/v1/token?grant_type=password', {
        method: 'POST', body: JSON.stringify(Object.fromEntries(new FormData(form))),
      });
      accessToken = result.access_token;
      const admins = await supabase('/rest/v1/android_admins?select=user_id');
      if (!admins.length) throw new Error('Esta cuenta no está habilitada para administrar DATAFOTOS.');
      form.reset();
      form.hidden = true;
      $('upload').hidden = false;
      status.textContent = 'Sesión iniciada.';
      orders.open();
      refreshAlbums().catch(() => { status.textContent = 'No se pudo cargar la lista de álbumes.'; });
    } catch (error) {
      accessToken = '';
      status.textContent = error.message;
    } finally {
      button.disabled = false;
    }
  };
  $('logout').onclick = () => {
    accessToken = '';
    $('upload').hidden = true;
    access.hidden = true;
    orders.close();
    $('login').hidden = false;
    status.textContent = 'Sesión cerrada.';
  };
  $('upload').onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const files = [...form.elements.files.files];
    const album = form.elements.album.value.trim();
    if (!album || !files.length) return;
    const isFree = form.elements.access.value === 'free';
    for (const element of form.elements) element.disabled = true;
    $('upload-results').replaceChildren();
    try {
      const existing = modes.get(album);
      if (existing !== undefined && existing !== isFree) {
        throw new Error('El álbum ya existe con otro tipo. Cambialo en «Cambiar acceso de un álbum existente» o usá el mismo tipo.');
      }
      await setAlbumMode(album, isFree, false);
      if ((await albumMode(album)) !== isFree) throw new Error('El tipo de álbum cambió. Revisalo antes de publicar.');
      const logo = new Image();
      logo.src = '/imagenes/logodata.png';
      await logo.decode();
      let published = 0;
      for (const [index, file] of files.entries()) {
        status.textContent = 'Procesando ' + (index + 1) + ' de ' + files.length + '…';
        const row = document.createElement('li');
        try {
          await publish(file, album, logo);
          row.textContent = file.name + ' · Publicada';
          published += 1;
        } catch (error) {
          row.textContent = file.name + ' · ' + error.message;
        }
        $('upload-results').append(row);
      }
      form.elements.files.value = '';
      status.textContent = published + ' de ' + files.length + ' fotos publicadas.';
      if (published) refreshAlbums().catch(() => {});
    } catch (error) {
      status.textContent = error.message || 'No se pudo preparar la carga.';
    } finally {
      for (const element of form.elements) element.disabled = false;
    }
  };
}

if (new URLSearchParams(location.search).get('panel') === '1') showAdmin();
else showGallery();
