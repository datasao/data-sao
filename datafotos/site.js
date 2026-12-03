const base = 'https://lpkcmoudvhjbwfukdtdf.supabase.co';
const apiKey = 'sb_publishable_emLytH99mLLaKr1Dg-lEZw_ujkpLclo';
const $ = (id) => document.getElementById(id);
const supported = new Set(['image/jpeg', 'image/png', 'image/webp']);
let accessToken = '';

async function supabase(path, { method = 'GET', body, mime = 'application/json' } = {}) {
  const headers = { apikey: apiKey };
  if (accessToken) headers.Authorization = 'Bearer ' + accessToken;
  if (body) headers['Content-Type'] = mime;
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

async function buy(id, button) {
  button.disabled = true;
  try {
    const result = await api('buy', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ photo: id }),
    });
    location.assign(result.url);
  } catch (error) {
    $('gallery-status').textContent = error.message;
    button.disabled = false;
  }
}

function photoCard(photo, active) {
  const card = document.createElement('article');
  card.className = 'card';
  const image = new Image();
  image.src = base + '/storage/v1/object/public/datafotos-previews/' + photo.id + '.webp';
  image.alt = photo.title;
  image.loading = 'lazy';
  const details = document.createElement('div');
  const title = document.createElement('h2');
  title.textContent = photo.title;
  const album = document.createElement('p');
  album.textContent = photo.album;
  const button = document.createElement('button');
  button.textContent = active ? 'Comprar · $1.000 ARS' : 'Compras próximamente';
  button.disabled = !active;
  button.onclick = () => buy(photo.id, button);
  details.append(title, album, button);
  card.append(image, details);
  return card;
}

async function showGallery() {
  $('gallery').hidden = false;
  const config = await api('config').catch(() => ({ active: false }));
  let offset = 0;
  async function load() {
    $('more').disabled = true;
    try {
      const rows = await supabase('/rest/v1/datafotos_photos?select=id,title,album&order=created_at.desc,id.desc&limit=48&offset=' + offset);
      $('photos').append(...rows.map((row) => photoCard(row, config.active)));
      $('gallery-status').textContent = offset || rows.length ? '' : 'Todavía no hay fotos publicadas.';
      offset += rows.length;
      $('more').hidden = rows.length < 48;
    } catch {
      $('gallery-status').textContent = 'No se pudo cargar la galería. Recargá para volver a intentar.';
    } finally {
      $('more').disabled = false;
    }
  }
  $('more').onclick = load;
  const order = new URLSearchParams(location.search).get('compra');
  if (order) {
    $('receipt').hidden = false;
    const check = async () => {
      $('recheck').disabled = true;
      $('receipt-status').textContent = 'Verificando el pago…';
      try {
        const query = '&order=' + encodeURIComponent(order);
        const { paid } = await api('status' + query);
        $('receipt-status').textContent = paid ? 'Pago confirmado.' : 'El pago todavía no está confirmado.';
        $('download').hidden = !paid;
        $('download').href = '/api/datafotos?action=download' + query;
      } catch (error) {
        $('receipt-status').textContent = error.message;
      } finally {
        $('recheck').disabled = false;
      }
    };
    $('recheck').onclick = check;
    check();
  }
  await load();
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

async function publish(file, album, logo) {
  if (!supported.has(file.type) || !file.size || file.size > 25 * 1024 * 1024) {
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

function showAdmin() {
  document.title = 'Cargar fotos | DATAFOTOS';
  $('admin').hidden = false;
  const status = $('admin-status');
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
    $('login').hidden = false;
    status.textContent = 'Sesión cerrada.';
  };
  $('upload').onsubmit = async (event) => {
    event.preventDefault();
    const form = event.currentTarget;
    const files = [...form.elements.files.files];
    const album = form.elements.album.value.trim();
    if (!album || !files.length) return;
    for (const element of form.elements) element.disabled = true;
    $('upload-results').replaceChildren();
    try {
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
    } catch {
      status.textContent = 'No se pudo preparar la marca de agua. Probá nuevamente.';
    } finally {
      for (const element of form.elements) element.disabled = false;
    }
  };
}

if (new URLSearchParams(location.search).get('panel') === '1') showAdmin();
else showGallery();
