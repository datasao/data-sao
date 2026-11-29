import { competitions as catalog } from '../lib/competencias.js';

const espnOrigin = 'https://site.api.espn.com';
const siteOrigin = 'https://data-sao-futbol.fransilver.chatgpt.site';
const competitions = new Set(['all', ...catalog.map(([, slug]) => slug)]);
const dateFormat = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' });
const assetName = /^(?:home-match-board|national-matches-feed|live-ribbon|team-profile-client|match-center-client)-[\w-]+\.js$/;

function asDate(value) {
  return new Date(`${value.slice(0, 4)}-${value.slice(4, 6)}-${value.slice(6, 8)}T00:00:00Z`);
}

function getMonths(start, end) {
  const first = asDate(start);
  const last = asDate(end);
  if (!Number.isFinite(+first) || !Number.isFinite(+last) || first > last || last - first > 160 * 864e5) {
    throw new RangeError('Período inválido');
  }

  const months = [];
  const month = new Date(Date.UTC(first.getUTCFullYear(), first.getUTCMonth(), 1));
  while (month <= last) {
    months.push(month.toISOString().slice(0, 7).replace('-', ''));
    month.setUTCMonth(month.getUTCMonth() + 1);
  }
  return months;
}

async function request(url) {
  const response = await fetch(url, { signal: AbortSignal.timeout(7500) });
  if (!response.ok) throw new Error(`Fuente de datos: HTTP ${response.status}`);
  return response;
}

async function scoreboard(url, dates) {
  if (!dates.includes('-')) return (await request(url)).json();
  const [start, end] = dates.split('-');
  const months = getMonths(start, end);
  const boards = await Promise.all(months.map(async (month) => {
    const monthly = new URL(url);
    monthly.searchParams.set('dates', month);
    monthly.searchParams.set('limit', '400');
    return (await request(monthly)).json();
  }));

  const events = new Map();
  for (const board of boards) {
    for (const event of board.events ?? []) {
      const kickoff = new Date(event.competitions?.[0]?.date ?? event.date);
      if (!event.id || !Number.isFinite(+kickoff)) continue;
      const day = dateFormat.format(kickoff).replaceAll('-', '');
      if (day >= start && day <= end) events.set(event.id, event);
    }
  }
  const leagues = boards.find((board) => board.leagues?.length)?.leagues ?? [];
  return { leagues, events: [...events.values()] };
}

const headerBrand = `
.site-header .header-inner > .brand::before {
  content: "";
  flex: none;
  width: 28px;
  height: 28px;
  margin-inline-end: 7px;
  background: url("/favicon.svg?v=ds") center / contain no-repeat;
}
@media (max-width: 640px) {
  .site-header .header-inner > .brand::before {
    width: 23px;
    height: 23px;
    margin-inline-end: 5px;
  }
}`;

async function brandedStylesheet(asset, res) {
  const url = `${siteOrigin}/assets/${asset}`;
  try {
    const css = await (await request(url)).text();
    res.setHeader('Content-Type', 'text/css; charset=utf-8');
    res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300');
    return res.status(200).send(`${css}\n${headerBrand}`);
  } catch {
    return res.redirect(302, url);
  }
}

export default async function handler(req, res) {
  const { brandAsset } = req.query;
  if (typeof brandAsset === 'string' && /^index-[\w-]+\.css$/.test(brandAsset)
    && ['GET', 'HEAD'].includes(req.method)) return brandedStylesheet(brandAsset, res);
  if (req.method !== 'GET') return res.status(405).json({ error: 'Método no permitido' });
  const { feedAsset, competition, endpoint, dates, limit, event, team } = req.query;

  try {
    if (typeof feedAsset === 'string' && assetName.test(feedAsset)) {
      const source = await (await request(`${siteOrigin}/assets/${feedAsset}`)).text();
      res.setHeader('Content-Type', 'text/javascript; charset=utf-8');
      res.setHeader('Cache-Control', 'public, max-age=0, s-maxage=300');
      return res.status(200).send(source
        .replaceAll(`${espnOrigin}/apis/site/v2/sports/soccer/`, '/api/marcadores/')
        .replace('new URL(`/api/marcadores/', 'new URL(location.origin+`/api/marcadores/')
        .replace('.slice(0,70)', '')
        .replace('set(`exchars`,`14000`)', 'set(`exchars`,`1200`)')
        .replace('cache:`force-cache`', 'cache:`force-cache`,signal:AbortSignal.timeout(5000)'));
    }

    if (!competitions.has(competition) || !['scoreboard', 'summary', 'standings', 'team', 'schedule'].includes(endpoint)) {
      return res.status(404).json({ error: 'Competición o consulta desconocida' });
    }

    const teamEndpoint = endpoint === 'team' || endpoint === 'schedule';
    if (teamEndpoint && (typeof team !== 'string' || !/^\d{1,10}$/.test(team))) {
      return res.status(400).json({ error: 'Club inválido' });
    }
    const path = endpoint === 'standings'
      ? `/apis/v2/sports/soccer/${competition}/standings`
      : `/apis/site/v2/sports/soccer/${competition}/${teamEndpoint
        ? `teams/${team}${endpoint === 'schedule' ? '/schedule' : ''}`
        : endpoint}`;
    const url = new URL(path, espnOrigin);
    if (endpoint === 'scoreboard') {
      if (typeof dates !== 'string' || !/^\d{8}(?:-\d{8})?$/.test(dates)) {
        return res.status(400).json({ error: 'Fecha inválida' });
      }
      url.searchParams.set('dates', dates);
      url.searchParams.set('limit', /^\d{1,3}$/.test(limit) ? limit : '200');
    } else if (endpoint === 'summary') {
      if (typeof event !== 'string' || !/^\d{1,12}$/.test(event)) return res.status(400).json({ error: 'Partido inválido' });
      url.searchParams.set('event', event);
    }

    const data = endpoint === 'scoreboard'
      ? await scoreboard(url, dates)
      : await (await request(url)).json();
    res.setHeader('Cache-Control', 'public, s-maxage=120, stale-while-revalidate=600');
    return res.status(200).json(data);
  } catch (error) {
    if (error instanceof RangeError) return res.status(400).json({ error: 'Período inválido' });
    return res.status(502).json({ error: 'La fuente de marcadores no está disponible temporalmente' });
  }
}
