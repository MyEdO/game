import type { IconFamily } from '../types';

/* Famille « feu » (ForcedRollPicker/ResilienceButton — intensité de la Résilience/Critique ;
   ShipBatteryModal — bordée ; ShipSheet — poudre). Charte de dessin : voir defs/action.ts. */

const K = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="currentColor" stroke="none"';

export const icons: IconFamily = [
  {
    id: 'feu/flamme',
    label: 'Flamme',
    trace: '<path d="M12 21c-4 0-6.500-2.500-6.500-6 0-3 2-4.500 3-7 1.500 1 2 2.500 2 4 1.500-2 2.500-5 1.500-8.500 4 2 6.500 6 6.500 11 0 4-2.500 6.500-6.500 6.500z"/>',
  },
  {
    id: 'feu/explosif',
    label: 'Poudre / explosif',
    // Bâton de poudre, mèche allumée.
    svg:
      `<path ${K} d="M9.1 9.4 H14.9 V20.4 H9.1 Z"/>` +
      `<path ${K} d="M9.1 12.9 H14.9 M9.1 16.4 H14.9"/>` +
      `<path ${K} d="M12 9.4 V5.6 C12 5.6 10.3 5.1 10.6 3.6 C11.7 4.3 12.7 3.7 12.6 2.6"/>` +
      `<circle ${F} cx="12.9" cy="4.4" r="1.1"/>`,
  },
];
