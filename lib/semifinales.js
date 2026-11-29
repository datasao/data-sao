const teams = {
  ferro: ['Sportivo Ferrocarril', '/clubs/sportivo-ferrocarril.png'],
  independiente: ['Independiente (SAO)', '/clubs/independiente-sao.png'],
  grutas: ['Deportivo Las Grutas', '/clubs/las-grutas.png'],
  talleres: ['Talleres (SAO)', '/clubs/talleres-sao.png'],
  sacachispas: ['Sacachispas', '/clubs/sacachispas.png'],
  sierra: ['Deportivo Sierra Grande', '/clubs/deportivo-sierra-grande.png'],
  defensores: ['Defensores de Sierra Grande', '/clubs/defensores-sierra-grande.png'],
  barrilete: ['Barrilete Cósmico', '/imagenes/barrilete-cosmico.webp'],
};

const schedule = {
  'Sábado 28 de noviembre': [
    ['11:00', 'Octava', 'grutas', 'barrilete', 'Las Grutas'],
    ['12:00', 'Octava', 'ferro', 'sacachispas', 'Independiente'],
    ['13:00', 'Sexta', 'ferro', 'independiente', 'Independiente'],
    ['15:00', 'Quinta', 'ferro', 'sierra', 'Independiente'],
    ['16:30', 'Primera', 'ferro', 'independiente', 'Independiente'],
  ],
  'Domingo 29 de noviembre': [
    ['11:00', 'Cuarta', 'sierra', 'defensores', 'Sierra Grande'],
    ['12:00', 'Cuarta', 'independiente', 'grutas', 'Independiente'],
    ['12:30', 'Sexta', 'talleres', 'sacachispas', 'Talleres'],
    ['13:00', 'Tercera', 'sierra', 'talleres', 'Sierra Grande'],
    ['14:00', 'Quinta', 'talleres', 'barrilete', 'Talleres'],
    ['14:00', 'Primera femenina', 'independiente', 'defensores', 'Independiente'],
    ['16:00', 'Primera', 'talleres', 'sierra', 'Talleres'],
    ['16:00', 'Tercera', 'independiente', 'ferro', 'Independiente'],
  ],
};

export const articlePath = '/noticias/programacion-semifinales-zona-atlantica-2026';
const title = 'Semifinales del Clausura 2026 de la Zona Atlántica';
const summary = 'La Liga Rionegrina de Fútbol programó 12 semifinales para el sábado 28 y el domingo 29 de noviembre. El domingo también se juega Independiente vs. Defensores de Sierra Grande en Primera femenina.';
const styles = `<style>
.data-semifinales{box-sizing:border-box;width:min(1120px,calc(100% - 36px));margin:28px auto;padding:24px;background:#111722;color:#f5f7fa;border:1px solid #293242;border-radius:16px;font:16px/1.5 system-ui,sans-serif}
.data-semifinales h1,.data-semifinales h2,.data-semifinales h3{margin:0 0 12px;color:inherit}
.data-semifinales p{margin:0 0 14px}.data-semifinales a{color:#dafa45;text-decoration:underline}
.data-semifinales ul{list-style:none;padding:0;margin:0 0 22px}.data-semifinales li{padding:12px 0;border-top:1px solid #293242}
.data-semifinales small{display:block;font-size:14px;color:#bdc8d7;margin-top:4px}
.data-semifinales .teams,.data-semifinales .team{display:inline-flex;align-items:center;gap:6px;flex-wrap:wrap}
.data-semifinales .team img{width:24px;height:24px;object-fit:contain}
  .home-local-fixtures{display:none;padding:0 18px}
  .scoreboard-card:has(.scope-switch [role="tab"]:first-child[aria-selected="true"]) > .home-local-fixtures{display:block}
  .scoreboard-card:has(.home-local-fixtures):has(.scope-switch [role="tab"]:first-child[aria-selected="true"]) > .empty-scoreboard{display:none}
  .home-local-fixtures ul{list-style:none;margin:0;padding:0}
  .home-local-fixtures li{padding:12px 0;border-bottom:1px solid #d5dad4}
  .home-local-fixtures li:last-child{border-bottom:0}
  .home-local-fixtures small{display:block;margin-top:4px;font-size:.875rem}
  .home-local-fixtures .team{display:inline-flex;align-items:center;gap:6px}
  .home-local-fixtures .team img{width:24px;height:24px;object-fit:contain}
  .semifinales-news{margin-bottom:12px}
</style>`;

function crestAndName(id) {
  const [name, crest] = teams[id];
  return `<span class="team"><img src="${crest}" alt="" width="24" height="24" loading="lazy">${name}</span>`;
}

function matchList(matches) {
  const rows = matches.map(([time, division, home, away, venue]) => `<li>
    <strong>${time}</strong> · <span class="teams">${crestAndName(home)} <span>vs.</span> ${crestAndName(away)}</span>
    <small>${division} · Cancha de ${venue}</small>
  </li>`).join('');
  return `<ul>${rows}</ul>`;
}

export function article() {
  const days = Object.entries(schedule).map(([day, matches]) => `<h2>${day}</h2>${matchList(matches)}`).join('');
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title} | DATA SAO</title>${styles}</head>
  <body style="margin:0;background:#090e17"><main class="data-semifinales"><nav aria-label="DATA SAO"><a href="/">DATA SAO</a> · <a href="/noticias">Noticias</a> · <a href="/partidos">Partidos</a></nav>
  <h1>${title}</h1><p>${summary}</p>${days}<p>Fuente: programación oficial de la Liga Rionegrina de Fútbol.</p></main></body></html>`;
}

export function pageAddition() {
  const latest = `<section class="data-semifinales"><h2><a href="${articlePath}">${title}</a></h2><p>${summary}</p><a href="${articlePath}">Ver el programa completo</a></section>`;
  const matches = schedule['Domingo 29 de noviembre'];
  const homeNews = `<a href="${articlePath}" class="lead-story has-news semifinales-news"><div class="story-body"><span class="tag">ZONA ATLÁNTICA</span><h3>${title}</h3><p>${summary}</p><span class="story-meta">Data SAO · 29 de noviembre</span></div></a>`;
  const homeFixtures = `<div class="home-local-fixtures" aria-label="Partidos locales del domingo 29 de noviembre">${matchList(matches)}</div>`;
  const calendar = `<section class="data-semifinales"><h2>Programación del domingo 29 de noviembre</h2><p>Zona Atlántica · Clausura 2026</p>${matchList(matches)}<a href="${articlePath}">Ver el programa completo del fin de semana</a></section>`;

  return `${styles}<script>
  (() => {
    const news = ${JSON.stringify(latest)};
    const fixtures = ${JSON.stringify(calendar)};
    const homeNews = ${JSON.stringify(homeNews)};
    const homeFixtures = ${JSON.stringify(homeFixtures)};
    const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' });
    let current;
    let localMatches;

    function mount(element, anchor, html, position) {
      if (anchor?.nextElementSibling === element && element) return element;
      element?.remove();
      if (!anchor) return null;
      const template = document.createElement('template');
      template.innerHTML = html;
      const addition = template.content.firstElementChild;
      anchor.insertAdjacentElement(position, addition);
      return addition;
    }

    function update() {
      const path = location.pathname.replace(/\\/$/, '') || '/';
      const main = document.querySelector('main');
      if (path === '/') {
        const latestHeading = [...(main?.querySelectorAll('h2') || [])].find(h => h.textContent.trim() === 'Últimas noticias');
        current = mount(current, latestHeading?.closest('.section-title-row'), homeNews, 'afterend');

        const today = main?.querySelector('#today-title')?.closest('.section-bar');
        const showToday = localDate.format(new Date()) === '2026-11-29';
        localMatches = mount(localMatches, showToday ? today : null, homeFixtures, 'afterend');
        return;
      }

      localMatches = mount(localMatches, null);
      const content = path === '/partidos' ? fixtures : path === '/noticias' ? news : '';
      const heading = content ? main?.querySelector('h1') : null;
      current = mount(current, heading && (heading.closest('section') || heading), content, 'afterend');
    }
    window.addEventListener('load', () => {
      requestAnimationFrame(() => {
        update();
        new MutationObserver(update).observe(document.body, { childList: true, subtree: true });
      });
    }, { once: true });
  })();
  </script>`;
}
