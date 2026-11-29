(() => {
  const config = document.getElementById('data-sao-football');
  if (!config) return;
  const { competitions, local, clubs, apertureTable, clausuraTable, clausuraTableSource } = JSON.parse(config.textContent);
  const timeZone = 'America/Argentina/Buenos_Aires';
  const dayFormat = new Intl.DateTimeFormat('sv-SE', { timeZone });
  const kickoffFormat = new Intl.DateTimeFormat('es-AR', {
    timeZone, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const timeFormat = new Intl.DateTimeFormat('es-AR', {
    timeZone, hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
  });
  const dateOnlyFormat = new Intl.DateTimeFormat('es-AR', { timeZone: 'UTC', day: '2-digit', month: '2-digit' });
  const currentDay = () => dayFormat.format(new Date());
  const lookup = new Map(competitions.map(([key, slug, id, name]) => [id, { key, slug, name }]));
  const routes = new Map([...lookup.values()].map((league) => [league.key, league]));
  const states = { all: 'Todos', live: 'En vivo', scheduled: 'Próximos', finished: 'Finalizados' };
  const columns = ['#', 'Club', 'PTS', 'PJ', 'PG', 'PE', 'PP', 'GF', 'GC', 'DG'];
  const statNames = ['points', 'gamesPlayed', 'wins', 'ties', 'losses', 'pointsFor', 'pointsAgainst', 'pointDifferential'];

  function el(tag, className = '', content = '') {
    const node = document.createElement(tag);
    node.className = className;
    node.textContent = content;
    return node;
  }

  function link(url, label, className = '') {
    const node = el('a', className, label);
    node.href = url;
    return node;
  }

  function block(title, kicker = 'ZONA ATLÁNTICA') {
    const section = el('section', 'table-card data-match-center');
    const header = el('header', 'table-card-title');
    const text = el('div');
    text.append(el('span', 'section-kicker', kicker), el('h2', '', title));
    header.append(text);
    section.append(header);
    return section;
  }

  function teamLabel(team) {
    const node = team.href ? link(team.href, '', 'center-team') : el('span', 'center-team');
    const image = team.logo ? new URL(team.logo, location.origin) : null;
    if (image?.protocol === 'https:') {
      const crest = el('img');
      crest.alt = '';
      crest.loading = 'lazy';
      crest.src = image.href;
      node.append(crest);
    }
    node.append(el('span', '', team.name));
    return node;
  }

  function localTeam(id) {
    const [name, logo] = clubs[id];
    return { name, logo, href: id === 'barrilete-cosmico' ? null : `/clubes/${id}` };
  }

  const localMatches = () => local.map((match) => ({
    ...match,
    home: localTeam(match.home),
    away: localTeam(match.away),
    state: match.score ? 'finished' : Date.parse(match.date) > Date.now() ? 'scheduled' : 'pending',
    detail: [match.division, match.round, match.venue && `Cancha de ${match.venue}`, match.note].filter(Boolean).join(' · '),
  }));

  function normalize(event, league) {
    const competition = event.competitions?.[0];
    const state = competition?.status?.type ?? event.status?.type;
    const home = competition?.competitors?.find((entry) => entry.homeAway === 'home');
    const away = competition?.competitors?.find((entry) => entry.homeAway === 'away');
    const date = competition?.date ?? event.date;
    if (!home?.team || !away?.team || !Number.isFinite(Date.parse(date))) return null;
    const status = /POSTPONED|CANCELED|ABANDONED/.test(state?.name) ? 'pending'
      : state?.state === 'in' ? 'live'
        : state?.completed || state?.state === 'post' ? 'finished' : 'scheduled';
    const team = ({ team }) => ({
      name: team.displayName ?? team.shortDisplayName ?? team.name,
      logo: team.logo ?? team.logos?.[0]?.href,
      href: /^\d+$/.test(team.id) ? `/equipos/${league.key}/${team.id}` : null,
    });
    const scoreValue = (entry) => entry.score?.displayValue ?? entry.score?.value ?? entry.score;
    const scores = [scoreValue(home), scoreValue(away)];
    return {
      date, home: team(home), away: team(away), state: status,
      score: ['finished', 'live'].includes(status) && scores.every((value) => value != null) ? scores : null,
      detail: competition?.venue?.fullName ?? '',
      statusLabel: status === 'pending' ? 'Reprogramado o suspendido' : '',
      href: /^\d+$/.test(event.id) ? `/partidos/${league.key}/${event.id}` : null,
    };
  }

  function row(match, withDate) {
    const article = el('article', 'center-match');
    const kick = new Date(match.date);
    const clock = match.date.length === 10
      ? withDate ? dateOnlyFormat.format(kick) : ''
      : (withDate ? kickoffFormat : timeFormat).format(kick);
    const score = match.score ? match.score.join('–') : 'vs.';
    const status = match.state === 'finished' ? 'Final' : match.state === 'live' ? 'En vivo'
      : match.state === 'pending' ? match.statusLabel || 'Resultado pendiente de confirmar' : 'Programado';
    article.append(
      teamLabel(match.home),
      match.href ? link(match.href, score, 'center-score') : el('strong', 'center-score', score),
      teamLabel(match.away),
    );
    const meta = el('small', '', [clock, status, match.detail].filter(Boolean).join(' · '));
    if (match.source) meta.append(' · ', link(match.source, 'Marea Deportiva'));
    article.append(meta);
    return article;
  }

  function group(name, games, empty, withDate = false) {
    const section = el('section', 'center-group');
    section.append(el('h3', '', name));
    if (!games.length) section.append(el('p', 'center-message', empty));
    for (const match of games) section.append(row(match, withDate));
    return section;
  }

  async function get(path, signal) {
    const response = await fetch(`/api/marcadores/${path}`, { signal });
    if (!response.ok) throw new Error('Datos temporalmente no disponibles');
    return response.json();
  }

  function agenda() {
    const section = block('Agenda de partidos', 'FIXTURE Y RESULTADOS');
    const controls = el('div', 'center-controls');
    const date = el('input');
    date.type = 'date';
    date.setAttribute('aria-label', 'Fecha de los partidos');
    date.value = /^\d{4}-\d{2}-\d{2}$/.test(new URLSearchParams(location.search).get('fecha'))
      ? new URLSearchParams(location.search).get('fecha') : currentDay();
    let status = 'all';
    let games = new Map();
    let loading = true;
    let failed = false;
    let request;
    const body = el('div');
    const message = el('p', 'center-message');
    message.setAttribute('role', 'status');

    function paint() {
      const matches = (list) => list.filter((match) => status === 'all' || match.state === status);
      const own = localMatches().filter((match) => match.date.startsWith(date.value));
      body.replaceChildren(group('Zona Atlántica', matches(own), 'Sin encuentros locales para esta fecha y filtro.'));
      for (const [key, , , name] of competitions) {
        const entries = matches(games.get(key) ?? []);
        if (entries.length) body.append(group(name, entries));
      }
      message.textContent = loading ? 'Actualizando competiciones…'
        : failed ? 'Los partidos nacionales e internacionales están temporalmente indisponibles.'
          : ![...games.values()].some((entries) => matches(entries).length)
            ? 'Sin encuentros nacionales o internacionales para esta fecha y filtro.' : '';
      message.hidden = !message.textContent;
    }

    async function load(isRefresh = false) {
      if (!date.value) return;
      request?.abort();
      const controller = new AbortController();
      request = controller;
      const day = date.value;
      if (!isRefresh) {
        games = new Map();
        loading = true;
        failed = false;
        paint();
      }
      try {
        const data = await get(`all/scoreboard?dates=${day.replaceAll('-', '')}&limit=500`, controller.signal);
        if (controller.signal.aborted) return;
        const groups = new Map();
        for (const event of data.events ?? []) {
          const league = lookup.get(event.uid?.match(/~l:(\d+)/)?.[1]);
          const match = league && normalize(event, league);
          if (!match || dayFormat.format(new Date(match.date)) !== day) continue;
          if (!groups.has(league.key)) groups.set(league.key, []);
          groups.get(league.key).push(match);
        }
        games = groups;
        failed = false;
      } catch {
        if (!controller.signal.aborted) failed = true;
      } finally {
        if (!controller.signal.aborted) {
          loading = false;
          paint();
        }
      }
    }

    function dayButton(label, change) {
      const button = el('button', '', label);
      button.type = 'button';
      button.addEventListener('click', () => {
        const day = new Date(`${date.value || currentDay()}T12:00:00Z`);
        day.setUTCDate(day.getUTCDate() + change);
        date.value = change === 0 ? currentDay() : day.toISOString().slice(0, 10);
        load();
      });
      return button;
    }

    controls.append(dayButton('Anterior', -1), dayButton('Hoy', 0), date, dayButton('Siguiente', 1));
    for (const [key, label] of Object.entries(states)) {
      const button = el('button', 'center-status-filter', label);
      button.type = 'button';
      button.setAttribute('aria-pressed', String(key === status));
      button.addEventListener('click', () => {
        status = key;
        for (const filter of controls.querySelectorAll('.center-status-filter')) {
          filter.setAttribute('aria-pressed', String(filter === button));
        }
        paint();
      });
      controls.append(button);
    }
    date.addEventListener('change', () => load());
    section.append(controls, body, message);
    load();
    const timer = setInterval(() => {
      if (!section.isConnected) {
        request?.abort();
        clearInterval(timer);
      } else if (date.value === currentDay() && !document.hidden) load(true);
    }, 60000);
    return section;
  }

  function table(rows) {
    const wrapper = el('div', 'responsive-table');
    const table = el('table');
    const header = table.createTHead().insertRow();
    for (const title of columns) {
      const cell = el('th', '', title);
      cell.scope = 'col';
      header.append(cell);
    }
    const body = table.createTBody();
    for (const [rank, team, ...stats] of rows) {
      const row = body.insertRow();
      row.insertCell().textContent = rank;
      row.insertCell().append(teamLabel(team));
      for (const value of stats) row.insertCell().textContent = value ?? '–';
    }
    wrapper.append(table);
    return wrapper;
  }

  function localTable(club, records = clausuraTable) {
    return records.flatMap(([id, pts, played, wins, ties, losses, goalsFor, goalsAgainst], index) =>
      !club || club === id
        ? [[index + 1, localTeam(id), pts, played, wins, ties, losses, goalsFor, goalsAgainst, goalsFor - goalsAgainst]]
        : [],
    );
  }

  function standings(data, league, club) {
    return [data, ...(data.children ?? [])].flatMap((group) => {
      const entries = group.standings?.entries ?? [];
      const rows = entries.flatMap((entry, index) => {
        const team = entry.team;
        if (!team || (club && String(team.id) !== club)) return [];
        const stats = new Map((entry.stats ?? []).map((stat) => [stat.name, stat.displayValue || stat.value]));
        return [[
          stats.get('rank') || index + 1,
          { name: team.displayName, logo: team.logos?.[0]?.href, href: `/equipos/${league.key}/${team.id}` },
          ...statNames.map((name) => stats.get(name)),
        ]];
      });
      return rows.length ? [{ label: group.standings?.displayName || group.name || league.name, rows }] : [];
    });
  }

  function clausuraPositions(club) {
    const section = el('section', 'center-group');
    section.append(
      el('h3', '', 'Clausura 2026 · Tabla final de Primera'),
      table(localTable(club)),
    );
    const source = el('p', 'center-message', 'Fase regular al 22/11 · ');
    source.append(link(clausuraTableSource, 'Once Patagónico'));
    section.append(source);
    return section;
  }

  function localProfile(id) {
    const section = block('Clausura 2026');
    if (['talleres-sao', 'independiente-sao'].includes(id)) section.append(clausuraFinal());
    const matches = localMatches().filter((match) => match.home.href === `/clubes/${id}` || match.away.href === `/clubes/${id}`);
    section.append(
      group('Próximos partidos', matches.filter((match) => match.state === 'scheduled'), 'Sin próximos partidos confirmados en la agenda local.', true),
      group('Resultados registrados', matches.filter((match) => match.state === 'finished').reverse(), 'Sin resultados del Clausura cargados para este club.', true),
    );
    const pending = matches.filter((match) => match.state === 'pending');
    if (pending.length) section.append(group('Resultados por confirmar', pending, '', true));
    if (localTable(id).length) section.append(clausuraPositions(id));
    const historic = localTable(id, apertureTable);
    if (historic.length) {
      const history = el('details', 'center-group');
      history.append(el('summary', 'center-message', 'Archivo · Tabla final del Apertura 2026'), table(historic));
      section.append(history);
    }
    return section;
  }

  function clausuraFinal() {
    const section = el('section', 'center-group');
    section.append(
      el('h3', '', 'Gran final de Primera'),
      el('p', 'center-message', 'Talleres vs. Independiente · Fechas y horarios a confirmar'),
    );
    return section;
  }

  function localTournament() {
    const section = block('Clausura 2026');
    const matches = localMatches();
    section.append(
      clausuraFinal(),
      group('Semifinales de Primera', matches.filter((match) => match.division === 'Primera' && match.round === 'Semifinal'), '', true),
      group('Resultados de la fase regular', matches.filter((match) => match.source).reverse(), '', true),
      clausuraPositions(),
    );
    return section;
  }

  function externalProfile(league, id) {
    const section = block('Posición y partidos del club', league.name);
    const position = el('div', 'center-group');
    const fixtures = el('div');
    position.append(el('p', 'center-message', 'Cargando posición…'));
    fixtures.append(el('p', 'center-message', 'Cargando calendario…'));
    section.append(position, fixtures);
    get(`${league.slug}/standings`).then((data) => {
      const groups = standings(data, league, id);
      position.replaceChildren(el('h3', '', 'Posición en la tabla'));
      for (const current of groups) position.append(el('p', 'center-message', current.label), table(current.rows));
      if (!groups.length) position.append(el('p', 'center-message', 'La fuente no publica una posición para este club en esta competencia.'));
    }).catch(() => position.replaceChildren(el('p', 'center-message', 'Tabla temporalmente no disponible.')));
    const range = [new Date(Date.now() - 25 * 864e5), new Date(Date.now() + 70 * 864e5)]
      .map((day) => dayFormat.format(day).replaceAll('-', '')).join('-');
    Promise.allSettled([
      get(`${league.slug}/teams/${id}/schedule`),
      get(`${league.slug}/scoreboard?dates=${range}&limit=400`),
    ]).then(([schedule, board]) => {
      if (schedule.status === 'rejected' && board.status === 'rejected') throw new Error('Calendario no disponible');
      const events = new Map((schedule.value?.events ?? []).map((event) => [event.id, event]));
      for (const event of board.value?.events ?? []) {
        if (event.competitions?.[0]?.competitors?.some((entry) => String(entry.team?.id) === id)) {
          events.set(event.id, event);
        }
      }
      const games = [...events.values()].map((event) => normalize(event, league)).filter(Boolean)
        .sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
      fixtures.replaceChildren(
        group('Próximos partidos', games.filter((match) => ['scheduled', 'live'].includes(match.state)), 'Sin próximos partidos confirmados por la fuente.', true),
        group('Últimos resultados', games.filter((match) => match.state === 'finished').reverse().slice(0, 10), 'Sin resultados publicados para este club en la temporada.', true),
      );
    }).catch(() => fixtures.replaceChildren(el('p', 'center-message', 'Calendario del club temporalmente no disponible.')));
    return section;
  }

  function tableCenter() {
    const section = block('Zona Atlántica', 'TABLA DE POSICIONES');
    section.classList.add('data-standings-center');
    section.append(clausuraPositions());
    const other = block('Tablas nacionales e internacionales', 'COMPETICIONES');
    const controls = el('div', 'center-controls');
    const select = el('select');
    select.setAttribute('aria-label', 'Competencia');
    for (const [id, , , name] of competitions) {
      const option = el('option', '', name);
      option.value = id;
      select.append(option);
    }
    const content = el('div', 'center-group');
    async function update() {
      const league = routes.get(select.value);
      content.replaceChildren(el('p', 'center-message', 'Cargando tabla…'));
      try {
        const data = await get(`${league.slug}/standings`);
        if (select.value !== league.key) return;
        const groups = standings(data, league);
        content.replaceChildren();
        for (const current of groups) content.append(el('h3', '', current.label), table(current.rows));
        if (!groups.length) content.append(el('p', 'center-message', 'La fuente no publica una tabla para esta competencia.'));
      } catch {
        if (select.value === league.key) content.replaceChildren(el('p', 'center-message', 'Tabla temporalmente no disponible.'));
      }
    }
    select.addEventListener('change', update);
    controls.append(select);
    other.append(controls, content);
    section.append(other);
    update();
    return section;
  }

  let mounted;
  let mountedPath;
  function mount() {
    const path = location.pathname.replace(/\/$/, '') || '/';
    if (path === mountedPath && mounted?.isConnected) return;
    const club = path.match(/^\/clubes\/([\w-]+)$/)?.[1];
    const external = path.match(/^\/equipos\/([\w-]+)\/(\d+)$/);
    const localPage = Boolean(club && Object.hasOwn(clubs, club));
    const league = external && routes.get(external[1]);
    let anchor;
    let render;
    if (path === '/partidos') {
      anchor = document.querySelector('.inner-page .page-heading');
      render = agenda;
    } else if (path === '/zona-atlantica') {
      anchor = document.querySelector('.local-page .page-heading');
      render = localTournament;
      const heading = anchor?.querySelector('p');
      if (heading) heading.textContent = 'Liga Rionegrina de Fútbol · Subsede Atlántica.';
      const archived = document.querySelector('.local-page .standings-card h2');
      if (archived?.textContent === 'Tabla final') archived.textContent = 'Tabla final del Apertura 2026';
    } else if (path === '/posiciones') {
      anchor = document.querySelector('.inner-page .page-heading');
      render = tableCenter;
    } else if (localPage) {
      anchor = document.querySelector('.club-tournament-results')
        ?? document.querySelector('.club-hero + *');
      render = () => localProfile(club);
    } else if (league) {
      anchor = document.querySelector('.team-profile-page .team-profile-grid');
      render = () => externalProfile(league, external[2]);
    }
    if (!anchor || !render) {
      if (path !== mountedPath) mounted?.remove();
      return;
    }
    mounted?.remove();
    mounted = render();
    mountedPath = path;
    anchor.insertAdjacentElement(localPage ? 'beforebegin' : 'afterend', mounted);
  }

  function start() {
    requestAnimationFrame(() => {
      mount();
      new MutationObserver(mount).observe(document.body, { subtree: true, childList: true });
    });
  }
  if (document.readyState === 'complete') start();
  else window.addEventListener('load', start, { once: true });
})();
