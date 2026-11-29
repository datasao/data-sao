import { competitions } from './competencias.js';
import { apertureTable, clausuraResults, clausuraTable, clausuraTableSource, clubIds } from './futbol-local.js';
import { schedule, teams } from './semifinales.js';

const dates = ['2026-11-28', '2026-11-29'];
const local = Object.values(schedule).flatMap((day, index) =>
  day.map(([time, division, home, away, venue, score = null]) => ({
    date: `${dates[index]}T${time}:00-03:00`,
    division,
    round: division === 'Primera femenina' ? '' : 'Semifinal',
    home: clubIds[home],
    away: clubIds[away],
    venue,
    score,
  })),
);

export const clubs = Object.fromEntries(Object.entries(teams).map(([key, info]) => [clubIds[key], info]));

export function centerAssets() {
  const data = JSON.stringify({ competitions, local: [...clausuraResults, ...local], clubs, apertureTable, clausuraTable, clausuraTableSource });
  return `<link rel="stylesheet" href="/centro-partidos.css?v=clausura-2026">
<script id="data-sao-football" type="application/json">${data}</script>
<script src="/centro-partidos.js?v=final-clausura-2026" defer></script>`;
}
