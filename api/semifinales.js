import { article, pageAddition, resultArticle } from '../lib/semifinales.js';

const origin = 'https://data-sao-futbol.fransilver.chatgpt.site';
const pages = { home: '/', news: '/noticias', matches: '/partidos' };

export default async function handler(req, res) {
  const { page, ...params } = req.query;
  res.setHeader('Content-Type', 'text/html; charset=utf-8');

  if (page === 'article') {
    return res.status(200).send(article());
  }

  if (page === 'result') return res.status(200).send(resultArticle());

  if (!Object.hasOwn(pages, page)) return res.status(404).end();
  const url = new URL(pages[page], origin);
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
    return res.status(200).send(html.replace('</body>', () => `${pageAddition()}</body>`));
  } catch {
    return res.redirect(302, url.toString());
  }
}
