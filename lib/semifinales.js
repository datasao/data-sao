export const teams = {
  ferro: ['Sportivo Ferrocarril', '/clubs/sportivo-ferrocarril.png'],
  independiente: ['Independiente (SAO)', '/clubs/independiente-sao.png'],
  grutas: ['Deportivo Las Grutas', '/clubs/las-grutas.png'],
  talleres: ['Talleres (SAO)', '/clubs/talleres-sao.png'],
  sacachispas: ['Sacachispas', '/clubs/sacachispas.png'],
  sierra: ['Deportivo Sierra Grande', '/clubs/deportivo-sierra-grande.png'],
  defensores: ['Defensores de Sierra Grande', '/clubs/defensores-sierra-grande.png'],
  barrilete: ['Barrilete Cósmico', '/imagenes/barrilete-cosmico.webp'],
};

export const schedule = {
  'Sábado 28 de noviembre': [
    ['11:00', 'Octava', 'grutas', 'barrilete', 'Las Grutas'],
    ['12:00', 'Octava', 'ferro', 'sacachispas', 'Independiente'],
    ['13:00', 'Sexta', 'ferro', 'independiente', 'Independiente'],
    ['15:00', 'Quinta', 'ferro', 'sierra', 'Independiente'],
    ['16:30', 'Primera', 'ferro', 'independiente', 'Independiente', [0, 1]],
  ],
  'Domingo 29 de noviembre': [
    ['11:00', 'Cuarta', 'sierra', 'defensores', 'Sierra Grande'],
    ['12:00', 'Cuarta', 'independiente', 'grutas', 'Independiente'],
    ['12:30', 'Sexta', 'talleres', 'sacachispas', 'Talleres'],
    ['13:00', 'Tercera', 'sierra', 'talleres', 'Sierra Grande'],
    ['14:00', 'Quinta', 'talleres', 'barrilete', 'Talleres'],
    ['14:00', 'Primera femenina', 'independiente', 'defensores', 'Independiente'],
    ['16:00', 'Primera', 'talleres', 'sierra', 'Talleres', [4, 3]],
    ['16:00', 'Tercera', 'independiente', 'ferro', 'Independiente'],
  ],
};

export const articlePath = '/noticias/programacion-semifinales-zona-atlantica-2026';
const title = 'Semifinales del Clausura 2026 de la Zona Atlántica';
const summary = 'La Liga Rionegrina de Fútbol programó 12 semifinales para el sábado 28 y el domingo 29 de noviembre. El domingo también se juega Independiente vs. Defensores de Sierra Grande en Primera femenina.';
const styles = `<style>
.data-semifinales{box-sizing:border-box;width:min(1120px,calc(100% - 36px));margin:28px auto;padding:24px;background:#fff;color:#121817;border:1px solid #d5dad4;border-top:4px solid #121817;font:16px/1.5 system-ui,sans-serif}
.data-semifinales h1,.data-semifinales h2,.data-semifinales h3{margin:0 0 12px;color:inherit}
.data-semifinales p{margin:0 0 14px}.data-semifinales a{color:#006b65;text-decoration:underline}
.data-semifinales ul{list-style:none;padding:0;margin:0 0 22px}.data-semifinales li{padding:12px 0;border-top:1px solid #d5dad4}
.data-semifinales small{display:block;font-size:14px;color:#475853;margin-top:4px}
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
  .semifinales-news .lead-story{margin-bottom:12px}
  .semifinales-news .story-body{grid-column:1/-1}
  .local-priority-block[hidden],.scoreboard-card[aria-labelledby="sudamericana-live"]{display:none}
  .scoreboard-card:has(> .local-result-banner) > .coverage-status{display:none}
  .local-result-banner{color:#15201d;background:#eef4ee;border-block:1px solid #d5dad4}
  .local-result-banner [hidden]{display:none}
  .local-result-banner .local-slide{padding:18px 18px 14px;text-align:center}
  .local-result-banner .local-slide--final{background:linear-gradient(115deg,#edf3f8,#fff 51%,#fff0ed)}
  .local-result-banner .local-slide--next{background:linear-gradient(115deg,#fff2ce,#fff 51%,#f6f1db)}
  .local-result-banner .section-kicker{color:#28463e}
  .local-result-banner p,.local-result-banner h3{margin:0}
  .local-result-banner h3{font-size:clamp(1.15rem,3vw,1.7rem);line-height:1.16;margin-top:6px}
  .local-result-banner .local-result-score{display:grid;grid-template-columns:minmax(0,1fr) auto minmax(0,1fr);align-items:center;gap:10px;margin:14px auto 10px;max-width:580px}
  .local-result-banner .team{min-width:0;display:flex;flex-direction:column;align-items:center;gap:6px;font-weight:700;font-size:clamp(.79rem,2vw,.95rem);line-height:1.2}
  .local-result-banner .team img{width:clamp(42px,8vw,67px);height:clamp(42px,8vw,67px);object-fit:contain}
  .local-result-banner strong{font-size:clamp(1.35rem,4vw,2.25rem);white-space:nowrap}
  .local-result-banner small{font-size:.875rem}
  .local-result-banner .local-slide-controls{padding:8px 12px;display:flex;gap:8px;justify-content:center;border-top:1px solid #d5dad4}
  .local-result-banner button{background:#fff;color:#15201d;border:1px solid #aabbb1;border-radius:5px;min-height:34px;padding:4px 11px;font:inherit;font-size:.875rem;cursor:pointer}
  .local-result-banner button:hover{background:#e0ece5}
  .datafotos-menu-link{color:inherit;font-weight:800;white-space:nowrap}
  .datafotos-home-link{display:inline-flex;margin:8px 0 14px;padding:9px 14px;border-radius:6px;background:#163e35;color:#fff!important;font-weight:800;text-decoration:none}
  @media(min-width:1100px){.datafotos-home-link{display:none}}
</style>`;

function crestAndName(id) {
  const [name, crest] = teams[id];
  return `<span class="team"><img src="${crest}" alt="" width="24" height="24" loading="lazy">${name}</span>`;
}

function matchList(matches) {
  const rows = matches.map(([time, division, home, away, venue, score]) => `<li>
    <strong>${time}</strong> · <span class="teams">${crestAndName(home)} <span>${score?.join('–') ?? 'vs.'}</span> ${crestAndName(away)}</span>
    <small>${division} · ${score ? 'Final · ' : ''}Cancha de ${venue}</small>
  </li>`).join('');
  return `<ul>${rows}</ul>`;
}

function newsArticle(headline, content) {
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${headline} | DATA SAO</title>${styles}</head>
  <body style="margin:0;background:#eff2ed"><main class="data-semifinales"><nav aria-label="DATA SAO"><a href="/">DATA SAO</a> · <a href="/noticias">Noticias</a> · <a href="/partidos">Partidos</a></nav>
  <h1>${headline}</h1>${content}</main></body></html>`;
}

export function article() {
  const days = Object.entries(schedule).map(([day, matches]) => `<h2>${day}</h2>${matchList(matches)}`).join('');
  return newsArticle(title, `<p>${summary}</p>${days}<p>Fuente: programación oficial de la Liga Rionegrina de Fútbol.</p>`);
}

function newsCard(path, headline, description) {
  return `<a href="${path}" class="lead-story has-news"><div class="story-body"><span class="tag">ZONA ATLÁNTICA</span><h3>${headline}</h3><p>${description}</p><span class="story-meta">Data SAO</span></div></a>`;
}

export function pageAddition() {
  const matches = schedule['Domingo 29 de noviembre'];
  const news = `<div class="semifinales-news">${newsCard(articlePath, title, summary)}</div>`;
  const [, , home, away, , talleresScore] = matches.find((match) => match[1] === 'Primera');
  const ferroScore = schedule['Sábado 28 de noviembre'].find((match) => match[1] === 'Primera')[5];
  const result = `<section class="local-result-banner" aria-label="Final y resultados del Clausura">
    <div class="local-slide local-slide--next">
      <p class="section-kicker">Zona Atlántica · Primera</p>
      <h3>¡La gran final del Clausura!</h3>
      <p class="local-result-score">${crestAndName('talleres')} <strong>vs.</strong> ${crestAndName('independiente')}</p>
      <small>Fechas y horarios a confirmar</small>
    </div>
    <div class="local-slide local-slide--final" hidden>
      <p class="section-kicker">Zona Atlántica · Semifinal de Primera</p>
      <h3>¡Hay primer finalista!</h3>
      <p class="local-result-score">${crestAndName('ferro')} <strong>${ferroScore.join('–')}</strong> ${crestAndName('independiente')}</p>
      <small>Independiente avanzó a la final del Clausura</small>
    </div>
    <div class="local-slide local-slide--next" hidden>
      <p class="section-kicker">Zona Atlántica · Semifinal de Primera</p>
      <h3>¡Talleres es finalista!</h3>
      <p class="local-result-score">${crestAndName(home)} <strong>${talleresScore.join('–')}</strong> ${crestAndName(away)}</p>
      <small>Talleres avanzó a la final del Clausura</small>
    </div>
    <div class="local-slide-controls">
      <button type="button" data-slide-step="-1" aria-label="Banner anterior">‹</button>
      <button type="button" data-slide-pause>Pausar</button>
      <button type="button" data-slide-step="1" aria-label="Banner siguiente">›</button>
    </div>
  </section>`;
  const homeFixtures = `<div class="home-local-fixtures" aria-label="Partidos locales del domingo 29 de noviembre">${matchList(matches)}</div>`;

  return `${styles}<script>
  (() => {
    const news = ${JSON.stringify(news)};
    const result = ${JSON.stringify(result)};
    const homeFixtures = ${JSON.stringify(homeFixtures)};
    const localDate = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Argentina/Buenos_Aires' });
    let current;
    let localMatches;
    let localResult;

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

    function startBanner(banner) {
      const slides = [...banner.querySelectorAll('.local-slide')];
      const pause = banner.querySelector('[data-slide-pause]');
      let index = 0;
      let paused = matchMedia('(prefers-reduced-motion: reduce)').matches;
      pause.textContent = paused ? 'Reanudar' : 'Pausar';

      function advance(step) {
        slides[index].hidden = true;
        index = (index + step + slides.length) % slides.length;
        slides[index].hidden = false;
      }

      for (const button of banner.querySelectorAll('[data-slide-step]')) {
        button.addEventListener('click', () => advance(Number(button.dataset.slideStep)));
      }
      pause.addEventListener('click', () => {
        paused = !paused;
        pause.textContent = paused ? 'Reanudar' : 'Pausar';
      });

      const interval = setInterval(() => {
        if (!banner.isConnected) clearInterval(interval);
        else if (!paused && !document.hidden && !banner.matches(':hover, :focus-within')) advance(1);
      }, 6500);
    }

    function update() {
      const path = location.pathname.replace(/\\/$/, '') || '/';
      const main = document.querySelector('main');
      const nav = document.querySelector('.desktop-nav');
      if (nav && !nav.querySelector('.datafotos-menu-link')) {
        const link = document.createElement('a');
        link.className = 'datafotos-menu-link';
        link.href = '/datafotos';
        link.textContent = 'DATAFOTOS';
        nav.append(link);
      }
      const apertura = main?.querySelector('.local-priority-block');
      if (apertura?.querySelector('h2')?.textContent.trim() === 'El Apertura ya está en la final') {
        apertura.hidden = true;
      }
      if (path === '/') {
        const latestHeading = [...(main?.querySelectorAll('h2') || [])].find(h => h.textContent.trim() === 'Últimas noticias');
        current = mount(current, latestHeading?.closest('.section-title-row'), news, 'afterend');

        const resultsHeading = main?.querySelector('#argentina-results')?.closest('.section-bar');
        const resultsCard = resultsHeading?.closest('.scoreboard-card');
        if (resultsCard && !resultsCard.parentElement.querySelector('.datafotos-home-link')) {
          const link = document.createElement('a');
          link.className = 'datafotos-home-link';
          link.href = '/datafotos';
          link.textContent = 'DATAFOTOS';
          resultsCard.before(link);
        }
        const banner = mount(localResult, resultsHeading, result, 'afterend');
        if (banner && banner !== localResult) startBanner(banner);
        localResult = banner;

        const today = main?.querySelector('#today-title')?.closest('.section-bar');
        const showToday = localDate.format(new Date()) === '2026-11-29';
        localMatches = mount(localMatches, showToday ? today : null, homeFixtures, 'afterend');
        return;
      }

      localMatches = mount(localMatches, null);
      localResult = mount(localResult, null);
      const content = path === '/noticias' ? news : '';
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
