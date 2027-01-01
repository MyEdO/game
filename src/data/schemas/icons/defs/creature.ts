import type { IconFamily } from '../types';

/* Attaques naturelles des créatures (hotbar de manœuvres — sens : src/noyau/combatManeuvers.ts), et la taille d'une menace, d'un crâne à l'autre.
   Charte : voir defs/action.ts (grille 24×24, trait 1.8 rond, silhouette pleine, une métaphore). */

/** Trait principal. */
const K = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
/** Trait fin (détail secondaire). */
const KF = 'fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"';
/** Silhouette pleine. */
const F = 'fill="currentColor" stroke="none"';

export const icons: IconFamily = [
  {
    id: 'creature/griffes',
    label: 'Griffes',
    svg:
      `<path ${F} d="M8.6 2.8 C9.2 9.2 7.4 15.4 3.2 20.6 C4.4 14.4 5.4 8.4 8.6 2.8 Z"/>` +
      `<path ${F} d="M14.4 2.4 C15.2 9.8 13.2 16.4 8.8 21.8 C10 15 11 8.8 14.4 2.4 Z"/>` +
      `<path ${F} d="M20.2 3.2 C20.8 9.8 18.8 15.8 14.6 20.8 C15.8 14.6 17 8.8 20.2 3.2 Z"/>`,
  },
  {
    id: 'creature/morsure',
    label: 'Morsure',
    svg:
      `<path ${F} d="M4.2 8.8 C5.2 4.9 18.8 4.9 19.8 8.8 L18 8.8 L16.5 11.9 L15 8.8 L13 8.8 L11.5 11.9 L10 8.8 L8 8.8 L6.5 11.9 L5 8.8 Z"/>` +
      `<path ${F} d="M4.8 15.4 C5.8 19.3 18.2 19.3 19.2 15.4 L17.2 15.4 L15.7 12.5 L14.2 15.4 L11.7 15.4 L10.2 12.5 L8.7 15.4 Z"/>`,
  },
  {
    id: 'creature/caudale',
    label: 'Caudale',
    svg:
      `<path ${F} d="M3.6 21 C4.6 15.8 7.4 11.6 12 8.7 C14.8 6.9 17 5.4 18.9 3.6 C18.2 6.6 16.2 8.9 12.9 11.1 C9.3 13.5 7 16.8 6.6 21.2 Z"/>` +
      `<path ${KF} d="M15.9 12.4 C17.9 11 19.6 9.3 21 7.2"/>` +
      `<path ${KF} d="M17.7 14.7 C19.4 13.4 20.9 11.9 22 10.2"/>`,
  },
  {
    id: 'creature/cornes',
    label: 'Cornes',
    svg:
      `<path ${F} d="M10.8 19.2 C6.8 17.6 4.6 13.6 4.9 8.6 C5 7 5.4 5.5 6.2 4.1 C6.3 6 6.9 7.6 8 9.1 C10 11.7 11 14.8 10.8 19.2 Z"/>` +
      `<path ${F} d="M13.2 19.2 C17.2 17.6 19.4 13.6 19.1 8.6 C19 7 18.6 5.5 17.8 4.1 C17.7 6 17.1 7.6 16 9.1 C14 11.7 13 14.8 13.2 19.2 Z"/>` +
      `<path ${KF} d="M10.6 20 C11.5 20.5 12.5 20.5 13.4 20"/>`,
  },
  {
    id: 'creature/souffle',
    label: 'Souffle',
    svg:
      // Gueule béante (deux mâchoires courbes) + éventail de trois jets divergents.
      `<path ${F} d="M2.6 5.6 C6 5.2 8.8 7 9.8 10.2 L2.9 8.9 Z"/>` +
      `<path ${F} d="M2.6 18.4 C6 18.8 8.8 17 9.8 13.8 L2.9 15.1 Z"/>` +
      `<path ${K} d="M10.4 10.4 C13.6 8.8 16.9 7.7 20.6 7.1"/>` +
      `<path ${K} d="M10.8 12 C14.2 12 17.6 12 21 12"/>` +
      `<path ${K} d="M10.4 13.6 C13.6 15.2 16.9 16.3 20.6 16.9"/>`,
  },
  {
    id: 'creature/vomi',
    label: 'Vomi',
    svg:
      `<path ${F} d="M3.4 4.8 L11.2 8.6 L4 9.6 Z"/>` +
      `<path ${F} d="M3.6 12.6 L9.2 10.4 L3.9 9.9 Z"/>` +
      `<path ${F} d="M9.8 8.9 C13 10.2 14.6 12.8 14.7 16.4 L14.7 20.6 L11.8 20.6 L11.8 16.6 C11.7 13.9 10.5 11.9 8.2 10.6 Z"/>` +
      `<circle ${F} cx="17.2" cy="15.4" r="0.9"/>` +
      `<circle ${F} cx="16.6" cy="19.2" r="0.7"/>`,
  },
  {
    id: 'creature/oeil-du-chaos',
    label: 'Corruption',
    svg:
      `<path ${K} d="M2.6 12.6 C5.4 8.4 8.6 6.6 12 6.6 C15.4 6.6 18.6 8.4 21.4 12.6 C18.6 16.4 15.4 18 12 18 C8.6 18 5.4 16.4 2.6 12.6 Z"/>` +
      `<path ${F} d="M12 7.6 C13.9 10.4 13.9 14.4 12 17 C10.1 14.4 10.1 10.4 12 7.6 Z"/>` +
      `<path ${K} d="M12 6.4 V2.8 M6.2 8 L4.2 4.8 M17.8 8 L19.8 4.8 M8.6 18.2 L7.6 21.2 M15.4 18.2 L16.4 21.2"/>`,
  },
  {
    id: 'creature/tentacules',
    label: 'Tentacules',
    svg:
      `<path ${F} d="M5 21 C4.4 15.6 5.8 10.8 9 7.4 C10.4 5.9 12 5.2 13.2 5.8 C12.4 6.3 11.5 7 10.7 7.9 C7.9 11.2 6.8 15.6 7.6 20.9 Z"/>` +
      `<path ${F} d="M14.4 21 C14 17 15 13.6 17.4 11 C18.5 9.8 19.8 9.3 20.8 9.8 C20.1 10.2 19.4 10.8 18.7 11.6 C16.7 14 15.9 17.2 16.6 20.9 Z"/>` +
      `<circle ${F} cx="8.7" cy="17" r="0.6"/>` +
      `<circle ${F} cx="9.4" cy="13.8" r="0.6"/>` +
      `<circle ${F} cx="10.8" cy="10.9" r="0.6"/>` +
      `<circle ${F} cx="17.1" cy="17.5" r="0.55"/>` +
      `<circle ${F} cx="17.9" cy="14.6" r="0.55"/>`,
  },
  {
    id: 'creature/etreinte',
    label: 'Étreinte',
    svg:
      `<ellipse ${K} cx="12" cy="7" rx="5.4" ry="2.2"/>` +
      `<ellipse ${K} cx="12" cy="12.1" rx="6" ry="2.3"/>` +
      `<ellipse ${K} cx="12" cy="17.1" rx="5.2" ry="2.2"/>` +
      `<circle ${F} cx="17.6" cy="5.6" r="1.3"/>`,
  },
  {
    id: 'creature/regard',
    label: 'Regard',
    svg:
      `<path ${K} d="M3.6 13.2 C6.2 9.2 9 7.3 12 7.3 C15 7.3 17.8 9.2 20.4 13.2 C17.8 17.2 15 19.1 12 19.1 C9 19.1 6.2 17.2 3.6 13.2 Z"/>` +
      `<circle ${F} cx="12" cy="13.2" r="2.4"/>` +
      `<path ${K} d="M12 4.9 V2.6 M6.6 6.4 L5.2 4.6 M17.4 6.4 L18.8 4.6"/>`,
  },
  {
    id: 'creature/langue',
    label: 'Langue',
    svg:
      `<path ${F} d="M3.4 7.8 L10.2 10.9 L4 11.7 Z"/>` +
      `<path ${F} d="M3.6 15.4 L8.8 12.6 L4 12.1 Z"/>` +
      `<path ${K} d="M8.6 11.9 C12.4 12.6 15.4 11.9 17.5 9.7 C18.9 8.2 19.7 6.3 19.9 4.2"/>` +
      `<circle ${F} cx="19.9" cy="4" r="1.15"/>`,
  },
  {
    id: 'creature/hurlement',
    label: 'Hurlement',
    svg:
      `<path ${F} d="M3.4 5.8 L11 10.8 L4 11.5 Z"/>` +
      `<path ${F} d="M3.4 18.2 L11 13.2 L4 12.5 Z"/>` +
      `<path ${K} d="M13.8 8.6 C15.3 10.7 15.3 13.3 13.8 15.4"/>` +
      `<path ${K} d="M16.6 6.6 C18.7 9.6 18.7 14.4 16.6 17.4"/>` +
      `<path ${KF} d="M19.3 4.8 C21.9 8.8 21.9 15.2 19.3 19.2"/>`,
  },
  {
    id: 'creature/crane',
    label: 'Crâne',
    svg:
      // Crâne nu : orbites, nez et dents percés.
      `<path ${F} fill-rule="evenodd" d="M12 4.2 C7.7 4.2 4.8 7 4.8 10.8 C4.8 13.1 5.8 14.8 7.5 15.9 V18.4 C7.5 19.3 8.1 19.9 9 19.9 H15 C15.9 19.9 16.5 19.3 16.5 18.4 V15.9 C18.2 14.8 19.2 13.1 19.2 10.8 C19.2 7 16.3 4.2 12 4.2 Z M9.1 9.3 a1.9 1.9 0 1 0 0.01 0 Z M14.9 9.3 a1.9 1.9 0 1 0 0.01 0 Z M12 13.4 L13 15.4 H11 Z M10.3 17.4 H11.1 V19.9 H10.3 Z M12.9 17.4 H13.7 V19.9 H12.9 Z"/>`,
  },
  {
    id: 'creature/crane-cornu',
    label: 'Crâne cornu',
    svg:
      // Le même crâne sous deux cornes dressées.
      `<path ${F} fill-rule="evenodd" d="M12 8.2 C8.5 8.2 6.2 10.5 6.2 13.5 C6.2 15.4 7 16.8 8.4 17.7 V19.9 C8.4 20.7 8.9 21.2 9.7 21.2 H14.3 C15.1 21.2 15.6 20.7 15.6 19.9 V17.7 C17 16.8 17.8 15.4 17.8 13.5 C17.8 10.5 15.5 8.2 12 8.2 Z M9.7 12.2 a1.6 1.6 0 1 0 0.01 0 Z M14.3 12.2 a1.6 1.6 0 1 0 0.01 0 Z M12 15.7 L12.8 17.3 H11.2 Z M10.6 19.1 H11.3 V21.2 H10.6 Z M12.7 19.1 H13.4 V21.2 H12.7 Z"/>` +
      `<path ${F} d="M6.6 11.6 C3.4 10.6 1.7 7.6 2.6 2.8 C3.9 5.7 5.8 7.4 8.9 8.4 Z M17.4 11.6 C20.6 10.6 22.3 7.6 21.4 2.8 C20.1 5.7 18.2 7.4 15.1 8.4 Z"/>`,
  },
  {
    id: 'creature/crane-couronne',
    label: 'Crâne couronné',
    svg:
      // Cornes et couronne : le maître des lieux.
      `<path ${F} fill-rule="evenodd" d="M12 8.2 C8.5 8.2 6.2 10.5 6.2 13.5 C6.2 15.4 7 16.8 8.4 17.7 V19.9 C8.4 20.7 8.9 21.2 9.7 21.2 H14.3 C15.1 21.2 15.6 20.7 15.6 19.9 V17.7 C17 16.8 17.8 15.4 17.8 13.5 C17.8 10.5 15.5 8.2 12 8.2 Z M9.7 12.2 a1.6 1.6 0 1 0 0.01 0 Z M14.3 12.2 a1.6 1.6 0 1 0 0.01 0 Z M12 15.7 L12.8 17.3 H11.2 Z M10.6 19.1 H11.3 V21.2 H10.6 Z M12.7 19.1 H13.4 V21.2 H12.7 Z"/>` +
      `<path ${F} d="M6.6 11.6 C3.4 10.6 1.7 7.6 2.6 2.8 C3.9 5.7 5.8 7.4 8.9 8.4 Z M17.4 11.6 C20.6 10.6 22.3 7.6 21.4 2.8 C20.1 5.7 18.2 7.4 15.1 8.4 Z"/>` +
      `<path ${F} d="M8.6 7.4 L7.7 2.9 L10.2 4.7 L12 1.4 L13.8 4.7 L16.3 2.9 L15.4 7.4 C13.3 6.6 10.7 6.6 8.6 7.4 Z"/>`,
  },
];
