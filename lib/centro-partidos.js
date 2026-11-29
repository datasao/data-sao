import { competitions } from './competencias.js';
import { apertureTable, clubIds } from './futbol-local.js';
import { schedule, teams } from './semifinales.js';

const dates = ['2026-11-28', '2026-11-29'];
const local = Object.values(schedule).flatMap((day, index) =>
  day.map(([time, division, home, away, venue]) => ({
    date: `${dates[index]}T${time}:00-03:00`,
    division,
    home: clubIds[home],
    away: clubIds[away],
    venue,
    score: division === 'Primera' && home === 'ferro' && away === 'independiente' ? [0, 1] : null,
  })),
);

export const clubs = Object.fromEntries(Object.entries(teams).map(([key, info]) => [clubIds[key], info]));

export function centerAssets() {
  const data = JSON.stringify({ competitions, local, clubs, apertureTable });
  return `<link rel="stylesheet" href="/centro-partidos.css">
<script id="data-sao-football" type="application/json">${data}</script>
<script src="/centro-partidos.js" defer></script>`;
}
