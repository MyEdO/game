import type { IconFamily } from '../types';

/* Famille « voie » (signe d'une voie de lanceur : un Domaine, un dieu).
   Charte de dessin : voir defs/action.ts. */

export const icons: IconFamily = [
  {
    id: 'voie/lumiere',
    label: 'Lumière',
    trace: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v3.5M12 18v3.5M2.5 12H6M18 12h3.5M5.3 5.3l2.5 2.5M16.2 16.2l2.5 2.5M5.3 18.7l2.5-2.5M16.2 7.8l2.5-2.5"/>',
  },
  {
    id: 'voie/vie',
    label: 'Vie',
    trace: '<path d="M4.5 19.5C4.5 10 10 4.5 19.5 4.5c0 9.5-5.5 15-15 15z"/><path d="M4.5 19.5L14 10"/>',
  },
  {
    id: 'voie/bete',
    label: 'Bête',
    trace: '<path d="M6.5 3.5c1.5 5.5 1.2 11-1.5 17M12.5 3.5c1.5 5.5 1.2 11-1.5 17M18.5 3.5c1.5 5.5 1.2 11-1.5 17"/>',
  },
  {
    id: 'voie/metal',
    label: 'Métal',
    trace: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="1.8"/>',
  },
  {
    id: 'voie/sigmar',
    label: 'Sigmar',
    trace: '<circle cx="16.5" cy="7.5" r="3.6"/><path d="M13.4 9.2L3.5 14.5M14.8 10.6L9 20.5"/>',
  },
  {
    id: 'voie/ulric',
    label: 'Ulric',
    trace: '<path d="M4.5 3.5l4 4.5h7l4-4.5-.6 8.5L12 20.5 5.1 12z"/><path d="M9.3 12.2l1.4.8M14.7 12.2l-1.4.8"/>',
  },
  {
    id: 'voie/myrmidia',
    label: 'Myrmidia',
    trace: '<path d="M12 2v20M10 5l2-3 2 3"/><path d="M6.5 8Q12 6.5 17.5 8v5c0 3.6-5.5 6-5.5 6s-5.5-2.4-5.5-6z"/>',
  },
];
