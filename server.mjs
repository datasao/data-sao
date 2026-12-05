import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname } from 'node:path';
import { pipeline } from 'node:stream/promises';
import datafotos from './api/datafotos.js';
import raw from './api/datafotos-raw.js';
import diario from './api/semifinales.js';
import marcadores from './api/marcadores.js';
import { articlePath } from './lib/semifinales.js';

const upstream = 'https://data-sao-futbol.fransilver.chatgpt.site';
const siteUrl = new URL(process.env.SITE_URL || process.env.RENDER_EXTERNAL_URL || 'http://localhost:3000').origin;
const { routes } = JSON.parse(await readFile(new URL('./vercel.json', import.meta.url)));
const allowedRoutes = routes.filter(({ dest }) =>
  /^\/api\/(?:semifinales|marcadores|datafotos(?:-raw)?)(?:\?|$)/.test(dest)
  || /^\/(?:imagenes\/|datafotos\/|centro-partidos\.)/.test(dest),
).map(({ src, dest }) => [new RegExp('^' + src + '$'), dest]);

const handlers = { '/api/datafotos': datafotos, '/api/datafotos-raw': raw, '/api/semifinales': diario, '/api/marcadores': marcadores };
const mediaTypes = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.png': 'image/png', '.webp': 'image/webp', '.svg': 'image/svg+xml', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
};
const noTv = /(?:^|\/)(?:datasaotv[^/]*|data-?tv|tv|iptv|vod|peliculas|series|android(?:-catalog)?)(?:[/.]|$)/i;
const photosLink = '<a href="/datafotos">DATAFOTOS</a>';
const homeLink = '<a href="/">DATA SAO</a>';

function removeTvLinks(html) {
  const cleaned = html.replace(/<a\b[^>]*\bhref=(["'])(.*?)\1[^>]*>[\s\S]*?<\/a>/gi, (anchor, _, href) => {
    try { return noTv.test(new URL(href, upstream).pathname) ? '' : anchor; }
    catch { return anchor; }
  });
  return cleaned.replaceAll(upstream, siteUrl).replaceAll('https://data-sao.vercel.app', siteUrl)
    .replace('</head>', '<style>a[href*="/datasaotv" i],a[href$="/tv" i],a[href*="/android" i]{display:none!important}</style></head>');
}

function fallback(res) {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  return res.end(`<!doctype html><html lang="es-AR"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>DATA SAO · Diario y fotos</title><link rel="stylesheet" href="/datafotos/assets/site.css"><header><nav>${homeLink}${photosLink}</nav></header><main><h1>DATA SAO</h1><section class="panel"><h2>Fútbol local</h2><p><a href="${articlePath}">Semifinales del Clausura de la Zona Atlántica</a></p></section><section class="panel"><h2>DATAFOTOS</h2><p>Álbumes de fútbol local.</p>${photosLink}</section></main></html>`);
}

async function handle(req, res) {
  const url = new URL(req.url, siteUrl);
  const pathname = url.pathname;
  if (pathname === '/health') return res.end('ok');
  if (noTv.test(decodeURIComponent(pathname))) return res.writeHead(404).end();

  res.status = (status) => { res.statusCode = status; return res; };
  res.send = (body) => res.end(typeof body === 'string' && String(res.getHeader('Content-Type')).startsWith('text/html') ? removeTvLinks(body) : body);
  res.json = (body) => {
    res.setHeader('Content-Type', 'application/json; charset=utf-8');
    return res.end(JSON.stringify(body));
  };
  res.redirect = (status, location) => {
    if (location.startsWith(upstream + '/') && res.getHeader('Content-Type')?.startsWith('text/html')) return fallback(res);
    return res.writeHead(status, { Location: location }).end();
  };

  const route = allowedRoutes.find(([pattern]) => pattern.test(pathname));
  const target = route ? new URL(pathname.replace(...route), siteUrl) : url;
  const handler = handlers[target.pathname];
  if (handler) {
    req.query = Object.fromEntries([...url.searchParams, ...target.searchParams]);
    if (req.method === 'POST') {
      const chunks = [];
      let length = 0;
      for await (const chunk of req) {
        length += chunk.length;
        if (length > 16384) return res.status(413).end();
        chunks.push(chunk);
      }
      try { req.body = JSON.parse(Buffer.concat(chunks).toString() || '{}'); }
      catch { return res.status(400).json({ error: 'Datos inválidos.' }); }
    }
    return handler(req, res);
  }

  if (!['GET', 'HEAD'].includes(req.method)) return res.status(405).end();
  if (route) {
    const type = mediaTypes[extname(target.pathname)];
    if (!type || !/^\/(?:datafotos\/|imagenes\/|centro-partidos\.)/.test(target.pathname)) return res.status(404).end();
    const asset = await readFile(new URL('.' + target.pathname, import.meta.url)).catch(() => null);
    if (!asset) return res.status(404).end();
    res.setHeader('Content-Type', type);
    return res.end(req.method === 'HEAD' ? undefined : asset);
  }

  if (pathname.startsWith('/api/')) return res.status(404).end();
  const remote = await fetch(upstream + pathname + url.search, { redirect: 'manual', signal: AbortSignal.timeout(8000) });
  const type = remote.headers.get('content-type') || 'application/octet-stream';
  if (remote.status >= 300 && remote.status < 400) {
    const location = remote.headers.get('location');
    if (!location) return res.status(502).end();
    const next = new URL(location, upstream);
    if (next.origin !== upstream || noTv.test(next.pathname)) return res.status(404).end();
    return res.redirect(remote.status, next.pathname + next.search);
  }
  res.statusCode = remote.status;
  res.setHeader('Content-Type', type);
  if (req.method === 'HEAD' || !remote.body) return res.end();
  if (type.startsWith('text/html')) return res.send(await remote.text());
  await pipeline(remote.body, res);
}

createServer((req, res) => {
  handle(req, res).catch(() => {
    if (res.headersSent) return res.destroy();
    res.writeHead(502, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end('Servicio temporalmente no disponible.');
  });
}).listen(Number(process.env.PORT || 3000), '0.0.0.0');
