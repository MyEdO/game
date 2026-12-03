import type { IconFamily } from '../types';

/* Fallbacks d'objets — charte : voir defs/action.ts. */

const K = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const KF = 'fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="currentColor" stroke="none"';
/** Silhouette pleine à trous (evenodd). */
const FE = 'fill="currentColor" fill-rule="evenodd" stroke="none"';

export const icons: IconFamily = [
  {
    id: 'objet/arme',
    label: 'Arme',
    svg:
      `<path ${F} d="M12 2.6 C13 5.4 13.4 9.6 13.1 13.9 L10.9 13.9 C10.6 9.6 11 5.4 12 2.6 Z"/>` +
      `<path ${K} d="M8.7 14.9 C10.9 14.4 13.1 14.4 15.3 14.9"/>` +
      `<path ${K} d="M12 15.6 V18.4"/>` +
      `<circle ${F} cx="12" cy="19.8" r="1.2"/>`,
  },
  {
    id: 'objet/armure',
    label: 'Armure',
    svg:
      `<path ${K} d="M6.5 4.6 C8.3 5.8 10.1 6.4 12 6.4 C13.9 6.4 15.7 5.8 17.5 4.6 C16.8 7.1 16.7 9.5 17.3 11.9 C15.6 15.9 13.9 18.3 12 19.5 C10.1 18.3 8.4 15.9 6.7 11.9 C7.3 9.5 7.2 7.1 6.5 4.6 Z"/>` +
      `<path ${KF} d="M12 8.6 C11.9 11.6 12 14.4 12 16.9"/>` +
      `<path ${KF} d="M8.7 9.9 C9.9 11 11 11.5 12 11.5 C13 11.5 14.1 11 15.3 9.9"/>`,
  },
  {
    id: 'objet/munition',
    label: 'Munition',
    svg:
      // UNE flèche/carreau en diagonale : tête triangulaire PLEINE + fût + empennage losange plein.
      `<path ${F} d="M20.3 3.7 C19.7 5.9 18.9 7.8 17.9 9.4 C16.8 8.4 15.7 7.3 14.7 6.1 C16.4 5 18.3 4.2 20.3 3.7 Z"/>` +
      `<path ${K} d="M8.9 15.1 C11.2 12.9 13.4 10.7 15.6 8.4"/>` +
      `<path ${F} d="M9.4 14.6 C9.3 15.8 9.1 16.8 8.8 17.7 C7.7 18 6.7 18.2 5.7 18.2 C5.9 17 6.1 16 6.4 15.1 C7.4 14.8 8.4 14.6 9.4 14.6 Z"/>` +
      `<path ${KF} d="M5.9 18.1 L4 20"/>`,
  },
  {
    id: 'objet/cape',
    label: 'Cape',
    svg:
      `<circle ${F} cx="12" cy="3.6" r="1.1"/>` +
      `<path ${K} d="M10.2 4.9 C7.9 7.2 6.5 11.8 6.1 19.4 C8 18.3 9.9 18.4 11.7 19.6 C13.5 18.4 15.4 18.3 17.9 19.4 C17.5 11.8 16.1 7.2 13.8 4.9"/>` +
      `<path ${KF} d="M10.6 7.6 C10 11.4 9.8 15.2 10.1 18.6 M13.6 7.8 C14.1 11.4 14.3 15 14.1 18.4"/>`,
  },
  {
    id: 'objet/consommable',
    label: 'Consommable',
    svg:
      `<path ${F} d="M10.5 2.8 C11.5 2.6 12.5 2.6 13.5 2.8 L13.6 4.7 L10.4 4.7 Z"/>` +
      `<path ${K} d="M10.9 5.1 V8.6 M13.1 5.1 V8.6"/>` +
      `<path ${K} d="M10.9 8.6 C8.2 10.6 6.7 13.2 6.9 15.9 C7.1 18.3 8.9 19.8 12 19.8 C15.1 19.8 16.9 18.3 17.1 15.9 C17.3 13.2 15.8 10.6 13.1 8.6"/>` +
      `<path ${KF} d="M7.6 14.3 C10.4 15.5 13.6 15.5 16.4 14.3"/>`,
  },
  {
    id: 'objet/divers',
    label: 'Objet divers',
    svg:
      // Besace de cuir à rabat (fente + boucle en trous evenodd) — pas de mallette moderne.
      `<path ${KF} d="M8.3 9.7 C8.6 6.4 15.4 6.4 15.7 9.7"/>` +
      `<path ${FE} d="M5.6 9.8 C5.1 13.2 5.4 16.4 6.4 19.1 C10.1 20.2 13.9 20.2 17.6 19.1 C18.6 16.4 18.9 13.2 18.4 9.8 Z M6.8 13.2 C10.2 12.1 13.8 12.1 17.2 13.2 L17.4 14.6 C13.8 13.5 10.2 13.5 6.6 14.6 Z M11 16.3 C11.6 15.8 12.4 15.8 13 16.3 C13.5 16.8 13.5 17.5 12.9 18 C12.4 18.4 11.6 18.4 11.1 18 C10.6 17.5 10.6 16.8 11 16.3 Z"/>`,
  },
  {
    id: 'objet/hache',
    label: 'Hache',
    // Manche en biais, fer plein à tranchant courbe.
    svg:
      `<path ${K} d="M5.2 20.6 C8.5 15.3 11.9 10 15.3 4.5"/>` +
      `<path ${F} d="M14.9 4.1 C17.1 3.8 19.2 4.3 20.9 5.6 C21.6 8.7 20.4 11.7 17.8 13.8 C16.3 11.8 14.5 10.2 12.4 8.9 Z"/>`,
  },
  {
    id: 'objet/lance',
    label: 'Lance',
    // Hampe en biais, fer plein en losange effilé.
    svg:
      `<path ${F} d="M21.2 2.8 C19 4 16.1 5.5 13.9 7.1 L12.9 9.8 L14.2 11.1 L16.9 10.1 C18.5 7.9 20 5 21.2 2.8 Z"/>` +
      `<path ${K} d="M3.5 20.5 C6.9 17.1 10.3 13.7 13.7 10.3"/>`,
  },
  {
    id: 'objet/arbalete',
    label: 'Arbalète',
    // Arbrier plein, arc plein, corde tendue.
    svg:
      `<path ${F} d="M2.9 10.7 C5.6 5.3 18.4 5.3 21.1 10.7 C21.4 11.4 20.5 11.9 20 11.3 C17.4 8.1 6.6 8.1 4 11.3 C3.5 11.9 2.6 11.4 2.9 10.7 Z"/>` +
      `<path ${F} d="M11.1 3.9 C11.7 3.4 12.3 3.4 12.9 3.9 C13.2 9.3 13.6 14.8 14 20.2 C12.7 20.9 11.3 20.9 10 20.2 C10.4 14.8 10.8 9.3 11.1 3.9 Z"/>` +
      `<path ${KF} d="M3.6 10.9 L12 15.2 L20.4 10.9"/>`,
  },
  {
    id: 'objet/dague',
    label: 'Dague',
    // Lame courte en feuille, pleine ; garde et fusée sans pommeau.
    svg:
      `<path ${F} d="M19.2 4.8 C18.7 8 16.6 11.4 13 14.6 L9.4 11 C12.6 7.4 16 5.3 19.2 4.8 Z"/>` +
      `<path ${K} d="M7.6 11.2 L12.8 16.4"/>` +
      `<path ${K} d="M9.9 14.1 L5.2 18.8"/>`,
  },
  {
    id: 'objet/baton',
    label: 'Bâton',
    // Bâton à crosse ouverte.
    svg:
      `<path ${K} d="M5.2 20.8 C8.2 16.7 11.2 12.6 14.1 8.5 C12.5 5.4 14.8 2.7 17.7 3.1 C20.2 3.5 21.3 6.1 19.9 8.3"/>`,
  },
  {
    id: 'objet/marteau',
    label: 'Marteau',
    // Marteau de guerre : manche en biais, tête pleine.
    svg:
      `<path ${K} d="M4.6 20.4 C7.6 17.2 10.6 14 13.6 10.8"/>` +
      `<path ${F} d="M10.7 6.3 C11.8 4.9 13 3.7 14.4 2.6 C16.9 4.8 19.2 7.1 21.4 9.6 C20.3 11 19.1 12.2 17.7 13.3 C15.2 11.1 12.9 8.8 10.7 6.3 Z"/>`,
  },
  {
    id: 'objet/fleau',
    label: 'Fléau',
    // Manche, chaîne en trois points, boule pleine pendante à quatre pointes.
    svg:
      `<path ${K} d="M4.6 20.5 C6.2 15.3 7.8 10.1 9.4 4.9"/>` +
      `<circle ${F} cx="11.7" cy="4.1" r="1"/>` +
      `<circle ${F} cx="13.9" cy="5.1" r="1"/>` +
      `<circle ${F} cx="15.5" cy="6.9" r="1"/>` +
      `<circle ${F} cx="16.6" cy="12.6" r="3.7"/>` +
      `<path ${K} d="M19.2 10 L20.2 9 M19.2 15.2 L20.2 16.2 M14 15.2 L13 16.2 M14 10 L13 9"/>`,
  },
  {
    id: 'objet/pot',
    label: 'Pot',
    // Pot de terre bouché : corps plein ceint d'une bande.
    svg:
      `<path ${F} d="M9.9 3.2 C11.3 3 12.7 3 14.1 3.2 L14.1 5.3 L16.3 5.3 L16.3 7.1 L15.4 7.1 C16.9 8 17.9 9.3 18.3 11 L5.7 11 C6.1 9.3 7.1 8 8.6 7.1 L7.7 7.1 L7.7 5.3 L9.9 5.3 Z"/>` +
      `<path ${F} d="M5.5 12.6 L18.5 12.6 C18.7 15.6 17.9 18.3 16.2 20.3 C13.4 20.7 10.6 20.7 7.8 20.3 C6.1 18.3 5.3 15.6 5.5 12.6 Z"/>`,
  },
  {
    id: 'objet/bouclier',
    label: 'Bouclier',
    svg: `<g ${K}><path d="M12 3l7.500 2.500v5.500c0 4.800-3.200 8-7.500 9.500-4.300-1.500-7.500-4.700-7.500-9.500V5.500z"/></g>`,
  },
  {
    id: 'objet/canon',
    label: 'Canon',
    svg: `<g ${K}><path d="M3 10h13l5 1.500v3L16 16H3zM3 10v6"/><circle cx="8" cy="18.500" r="2.500"/></g>`,
  },
  {
    id: 'objet/couronne',
    label: 'Couronne',
    svg: `<g ${K}><path d="M4 18h16M4 18L3 8l5 4 4-7 4 7 5-4-1 10"/></g>`,
  },
  {
    id: 'objet/tonneau',
    label: 'Tonneau',
    svg: `<g ${K}><path d="M7 3h10c2 4 2 14 0 18H7C5 17 5 7 7 3zM5.700 8h12.600M5.700 16h12.600"/></g>`,
  },
  {
    id: 'objet/masque',
    label: 'Masque',
    svg: `<g ${K}><path d="M4 7c5-2 11-2 16 0 0 6-3 11-8 11S4 13 4 7zM8 10.500h2.500M13.500 10.500H16M9.500 14.500c1.500 1 3.500 1 5 0"/></g>`,
  },
  {
    id: 'objet/main',
    label: 'En main',
    svg: `<g ${K}><path d="M8 13V6.500a1.500 1.500 0 0 1 3 0V11M11 11V5a1.500 1.500 0 0 1 3 0v6M14 11V6.500a1.500 1.500 0 0 1 3 0V14c0 4-2.500 6.500-6 6.500S6 18 5 15.500l-1.200-3c-.5-1.500 1.500-2.300 2.500-1l1.700 2"/></g>`,
  },
  {
    id: 'objet/sac',
    label: 'Sac',
    svg: `<g ${K}><path d="M8 8h8l3 11a1.500 1.500 0 0 1-1.500 2h-11A1.500 1.500 0 0 1 5 19zM9 8V6a3 3 0 0 1 6 0v2"/></g>`,
  },
];
