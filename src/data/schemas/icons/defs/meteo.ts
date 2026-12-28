import type { IconFamily } from '../types';

/* Famille « meteo » : la météo du jour d'un trajet (`Weather`, `src/data/schemas/defs/voyage/weather.ts`), en pictogramme
   devant sa ligne dans l'objet du temps du voyage. Charte de dessin : voir defs/action.ts. */

const K = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const KF = 'fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"';

/** Le nuage commun aux temps couverts. */
const NUAGE = `<path ${K} d="M7 15.5a4 4 0 0 1 .7-7.9 5.2 5.2 0 0 1 10 1.4 3.3 3.3 0 0 1-.5 6.5z"/>`;

export const icons: IconFamily = [
  {
    id: 'meteo/sec',
    label: 'Temps sec',
    // Un soleil voilé derrière un nuage.
    svg: `<circle ${K} cx="8.5" cy="8" r="3"/><path ${KF} d="M8.5 2.6v1.2M3.1 8h1.2M4.7 4.2l.9.9M12.3 4.2l-.9.9"/>` +
      `<path ${K} d="M10 19a3.4 3.4 0 0 1 .6-6.7 4.4 4.4 0 0 1 8.4 1.2 2.8 2.8 0 0 1-.4 5.5z"/>`,
  },
  {
    id: 'meteo/beau',
    label: 'Beau temps',
    trace: '<circle cx="12" cy="12" r="4"/><path d="M12 2.500v3M12 18.500v3M2.500 12h3M18.500 12h3M5.300 5.300l2.100 2.100M16.600 16.600l2.100 2.100M5.300 18.700l2.100-2.100M16.600 7.400l2.100-2.100"/>',
  },
  {
    id: 'meteo/pluie',
    label: 'Pluie',
    trace: '<path d="M7 14a4 4 0 0 1 .6-8 5.500 5.500 0 0 1 10.600 1.500A3.300 3.300 0 0 1 17.500 14zM8 17l-1 3M12 17l-1 3M16 17l-1 3"/>',
  },
  {
    id: 'meteo/pluie-diluvienne',
    label: 'Pluie diluvienne',
    // Un nuage sous une pluie serrée.
    svg: `${NUAGE}<path ${K} d="M7.5 17.8l-1.2 3.4M10.5 17.8l-1.2 3.4M13.5 17.8l-1.2 3.4M16.5 17.8l-1.2 3.4"/>`,
  },
  {
    id: 'meteo/neige',
    label: 'Neige',
    trace: '<path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M12 6l-2-2M12 6l2-2M12 18l-2 2M12 18l2 2"/>',
  },
  {
    id: 'meteo/blizzard',
    label: 'Blizzard',
    // Des rafales chargées de flocons.
    svg: `<path ${K} d="M3 8h11a2.5 2.5 0 1 0-2.5-2.5M3 12h15a2.5 2.5 0 1 1-2.5 2.5M3 16h7"/>` +
      `<path ${KF} d="M14 18.6v2.4M12.8 19.8h2.4M19 17.2v2.4M17.8 18.4h2.4"/>`,
  },
  {
    id: 'meteo/couvert',
    label: 'Ciel couvert',
    trace: '<path d="M7 17a4 4 0 0 1 .5-8 5 5 0 0 1 9.500 1.500 3.300 3.300 0 0 1 0 6.500zM9 20.500h7"/>',
  },
  {
    id: 'meteo/brume',
    label: 'Brume',
    trace: '<path d="M4 8h13M7 12h13M4 16h11M9 20h9"/>',
  },
];
