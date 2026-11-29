import { centerAssets } from '../lib/centro-partidos.js';
import { article, pageAddition } from '../lib/semifinales.js';

const origin = 'https://data-sao-futbol.fransilver.chatgpt.site';
const pages = { home: '/', news: '/noticias', matches: '/partidos', standings: '/posiciones', clubs: '/clubes', local: '/zona-atlantica' };

export default async function handler(req, res) {
  const { page, club, league, team, ...params } = req.query;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  if (page === 'article') {
    return res.status(200).send(article());
  }

  let path = Object.hasOwn(pages, page) ? pages[page] : null;
  if (page === 'club' && typeof club === 'string' && /^[a-z0-9-]+$/.test(club)) path = `/clubes/${club}`;
  if (page === 'team' && typeof league === 'string' && typeof team === 'string'
    && /^[a-z0-9-]+$/.test(league) && /^\d+$/.test(team)) path = `/equipos/${league}/${team}`;
  if (!path) return res.status(404).end();
  const url = new URL(path, origin);
  for (const [key, values] of Object.entries(params)) {
    for (const value of [values].flat()) url.searchParams.append(key, value);
  }

  try {
    const response = await fetch(url, { redirect: 'manual', signal: AbortSignal.timeout(7000) });
    if (!response.ok || !response.headers.get('content-type')?.includes('text/html')) {
      return res.redirect(302, url.toString());
    }
    const html = (await response.text()).replaceAll(
      'Final Apertura Zona Atlántica · Vuelta domingo 30/08 en cancha de Talleres',
      'No hay partidos en vivo en este momento',
    );
    return res.status(200).send(html.replace('</body>', () => `${pageAddition()}${centerAssets()}</body>`));
  } catch {
    return res.redirect(302, url.toString());
  }
}
