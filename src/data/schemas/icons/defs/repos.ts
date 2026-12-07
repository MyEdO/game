import type { IconFamily } from '../types';

/* Famille « repos / gîte / météo » (RestModal, Inspector/Palette — lieux de repos et intempéries).
   Charte de dessin : voir defs/action.ts. */

const K = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const KF = 'fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="currentColor" stroke="none"';

export const icons: IconFamily = [
  {
    id: 'repos/lit',
    label: 'Auberge (lit)',
    trace: '<path d="M3 18V7M3 15h18v3M21 15v-3a2 2 0 0 0-2-2h-8v5M5 12.500a1.800 1.800 0 1 0 3.600 0a1.800 1.800 0 1 0-3.600 0"/>',
  },
  {
    id: 'repos/canape',
    label: 'Commune (canapé)',
    // Canapé bas à deux accoudoirs.
    svg:
      `<path ${K} d="M4.3 12.6 V19.6 M19.7 12.6 V19.6"/>` +
      `<path ${F} d="M3.6 12.9 C3.6 11.4 4.6 10.4 6 10.4 H18 C19.4 10.4 20.4 11.4 20.4 12.9 V16.3 H3.6 Z"/>` +
      `<path ${K} d="M4.3 16.3 V13.7 C4.3 13 4.9 12.6 5.6 12.6 H18.4 C19.1 12.6 19.7 13 19.7 13.7 V16.3"/>` +
      `<path ${K} d="M3.1 16.3 H20.9 V17.7 C20.9 18.7 20.1 19.6 19 19.6 H5 C3.9 19.6 3.1 18.7 3.1 17.7 Z"/>`,
  },
  {
    id: 'repos/chez-soi',
    label: 'Chez soi',
    // Petite maison, toit à deux pans.
    svg:
      `<path ${F} d="M12 3.6 L20.4 10.6 H17.9 V19.4 H6.1 V10.6 H3.6 Z"/>` +
      `<path ${KF} d="M9.7 19.4 V14.1 H14.3 V19.4"/>`,
  },
  {
    id: 'repos/campement',
    label: 'Campement (tente)',
    trace: '<path d="M12 4L3 20h18zM12 4v-1.500M12 11l-3.500 9M12 11l3.500 9"/>',
  },
  {
    id: 'repos/ragout',
    label: 'Repas (ragoût)',
    trace: '<path d="M3.500 11h17c0 5-3.500 8.500-8.500 8.500S3.500 16 3.500 11zM9 8c0-1.500 1.500-1.500 1.500-3M13.500 8c0-1.500 1.500-1.500 1.500-3"/>',
  },
  {
    id: 'repos/repas-fait-maison',
    label: 'Repas fait maison',
    // Assiette garnie vue de dessus, couverts croisés.
    svg:
      `<circle ${K} cx="12" cy="12.4" r="7.3"/>` +
      `<circle ${K} cx="12" cy="12.4" r="3.2"/>` +
      `<path ${K} d="M6.2 6.6 L9.4 9.8 M9.4 6.6 L6.2 9.8"/>`,
  },
  {
    id: 'repos/froid',
    label: 'Froid extrême',
    // Flocon à six branches.
    svg:
      `<path ${K} d="M12 3.4 V20.6 M4.6 7.7 L19.4 16.3 M19.4 7.7 L4.6 16.3"/>` +
      `<path ${KF} d="M12 5.9 L9.8 4.4 M12 5.9 L14.2 4.4 M12 18.1 L9.8 19.6 M12 18.1 L14.2 19.6"/>`,
  },
  {
    id: 'repos/tempete',
    label: 'Temps de chien',
    // Nuage lourd, éclair frappant.
    svg:
      `<path ${F} d="M6.6 13.4 C4.7 13.1 3.5 11.6 3.7 9.9 C3.9 8.3 5.4 7.2 7.1 7.4 C7.7 5.3 9.7 4 11.9 4.3 C14.2 4.6 15.8 6.6 15.7 8.8 C17.6 8.9 19 10.3 18.9 12.1 C18.8 13.7 17.3 14.9 15.6 14.7 Z"/>` +
      `<path ${K} d="M12.4 12.6 L9.6 17.3 H12.6 L10.4 21.6"/>`,
  },
  {
    id: 'repos/pluie',
    label: 'Mauvais temps',
    // Nuage, traits de pluie.
    svg:
      `<path ${F} d="M6.6 12.6 C4.7 12.3 3.5 10.8 3.7 9.1 C3.9 7.5 5.4 6.4 7.1 6.6 C7.7 4.5 9.7 3.2 11.9 3.5 C14.2 3.8 15.8 5.8 15.7 8 C17.6 8.1 19 9.5 18.9 11.3 C18.8 12.9 17.3 14.1 15.6 13.9 Z"/>` +
      `<path ${K} d="M8 15.9 L6.6 19.9 M12.4 15.9 L11 20.6 M16.4 15.9 L15 19.9"/>`,
  },
  {
    id: 'repos/chope',
    label: 'Chope',
    trace: '<path d="M6 7h10v11a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2zM16 10h2a2 2 0 0 1 2 2v2a2 2 0 0 1-2 2h-2M6 7c0-2 2-3 3.500-2C10.500 3.500 13 3.500 13.500 5c1.500-.5 2.500.5 2.500 2"/>',
  },
  {
    id: 'repos/marmite',
    label: 'Marmite',
    trace: '<path d="M4 10h16v5a6 6 0 0 1-6 6h-4a6 6 0 0 1-6-6zM2 10h20M9 6c0-2 2-2 2-4M14 6c0-2 2-2 2-4"/>',
  },
];
