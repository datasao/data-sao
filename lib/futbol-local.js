export const apertureTable = [
  ['talleres-sao', 16, 6, 5, 1, 0, 26, 4],
  ['las-grutas', 12, 6, 4, 0, 2, 12, 9],
  ['sportivo-ferrocarril', 10, 6, 3, 1, 2, 11, 6],
  ['independiente-sao', 9, 6, 3, 0, 3, 18, 12],
  ['sacachispas', 8, 6, 2, 2, 2, 7, 8],
  ['deportivo-sierra-grande', 4, 6, 1, 1, 4, 7, 14],
  ['defensores-sierra-grande', 1, 6, 0, 1, 5, 3, 31],
];

export const clubIds = {
  ferro: 'sportivo-ferrocarril',
  independiente: 'independiente-sao',
  grutas: 'las-grutas',
  talleres: 'talleres-sao',
  sacachispas: 'sacachispas',
  sierra: 'deportivo-sierra-grande',
  defensores: 'defensores-sierra-grande',
  barrilete: 'barrilete-cosmico',
};

export const clausuraTableSource = 'https://oncepatagonico.com.ar/tablas-lrf-atlantica/';
export const clausuraTable = [
  ['talleres-sao', 10, 5, 3, 1, 1, 17, 4],
  ['sportivo-ferrocarril', 9, 5, 3, 0, 2, 14, 4],
  ['independiente-sao', 8, 5, 2, 2, 1, 9, 6],
  ['deportivo-sierra-grande', 5, 5, 1, 2, 2, 6, 11],
  ['las-grutas', 5, 5, 1, 2, 2, 5, 8],
  ['sacachispas', 4, 5, 1, 1, 3, 9, 27],
];

const marea = 'https://www.mareadeportiva.com/';

export const clausuraResults = [
  {
    date: '2026-10-18', division: 'Primera', round: 'Fecha 3',
    home: 'las-grutas', away: 'talleres-sao', score: [0, 0], venue: 'Las Grutas',
    note: 'Marcador ratificado por el Tribunal de Disciplina',
    source: marea + '2026/11/18/se-conocio-la-resolucion-del-partido-suspendido-entre-las-grutas-y-talleres/',
  },
  {
    date: '2026-10-31', division: 'Primera', round: 'Fecha 4',
    home: 'sportivo-ferrocarril', away: 'independiente-sao', score: [1, 0], venue: 'Talleres',
    source: marea + '2026/10/31/ferro-vencio-a-independiente-en-el-inicio-de-la-cuarta-fecha/',
  },
  {
    date: '2026-11-15', division: 'Primera', round: 'Fecha 5',
    home: 'las-grutas', away: 'sportivo-ferrocarril', score: [2, 1], venue: 'Las Grutas',
    source: marea + '2026/11/15/las-grutas-dio-el-golpe-y-con-diez-jugadores-se-llevo-la-victoria-ante-ferro/',
  },
  {
    date: '2026-11-22', division: 'Primera', round: 'Fecha 5',
    home: 'independiente-sao', away: 'talleres-sao', score: [2, 1], venue: 'Independiente',
    source: marea + '2026/11/22/independiente-le-puso-fin-al-invicto-de-talleres-y-cerro-la-fase-regular-con-una-victoria/',
  },
];
