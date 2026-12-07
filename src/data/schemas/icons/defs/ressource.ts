import type { IconFamily } from '../types';

/* Famille « ressources de personnage » (fiches, CreatorSummary : Destin/Chance/Résilience/
   Détermination/Blessures/Mouvement/Bourse — remplace les anciens emoji cœur/pied/tourbillon/
   trèfle/poing/bourse).
   Charte de dessin : voir defs/action.ts. */

const K = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="currentColor" stroke="none"';

export const icons: IconFamily = [
  {
    id: 'ressource/destin',
    label: 'Destin',
    trace: '<path d="M3.500 17.500c3.500 0 5-2.500 6.200-5.500S12.500 6.500 16 6.500a3 3 0 0 1 0 6c-3.500 0-5-2.200-8-2.200a2.400 2.400 0 0 1 0-4.800c3.500 0 4.800 3 6 6s2.700 5.500 6.500 5.500"/>',
  },
  {
    id: 'ressource/resilience',
    label: 'Résilience',
    trace: '<path d="M12 20s-7-4.500-7-10a4 4 0 0 1 7-2.500A4 4 0 0 1 19 10c0 5.500-7 10-7 10z"/>',
  },
  {
    id: 'ressource/chance',
    label: 'Chance',
    // Trèfle à trois feuilles, tige au vent.
    svg:
      `<circle ${F} cx="12" cy="7.1" r="3"/>` +
      `<circle ${F} cx="8" cy="11.4" r="3"/>` +
      `<circle ${F} cx="16" cy="11.4" r="3"/>` +
      `<path ${K} d="M12 11.9 C12 15 12.8 17.5 14.4 19.8"/>`,
  },
  {
    id: 'ressource/determination',
    label: 'Détermination',
    // Poing serré de face, phalanges détachées.
    svg:
      `<path ${F} d="M7 8.1 C7 7.3 7.5 6.8 8.2 6.8 C8.9 6.8 9.4 7.3 9.4 8.1 V10.7 H7 Z"/>` +
      `<path ${F} d="M9.9 7.5 C9.9 6.7 10.4 6.2 11.1 6.2 C11.8 6.2 12.3 6.7 12.3 7.5 V10.7 H9.9 Z"/>` +
      `<path ${F} d="M12.8 7.7 C12.8 6.9 13.3 6.4 14 6.4 C14.7 6.4 15.2 6.9 15.2 7.7 V10.7 H12.8 Z"/>` +
      `<path ${F} d="M15.7 8.3 C15.7 7.5 16.2 7.1 16.7 7.1 C17.3 7.1 17.7 7.5 17.7 8.3 V10.7 H15.7 Z"/>` +
      `<path ${F} d="M6.7 11.4 H17.5 C17.8 13.9 17.4 16.2 16.2 18.2 C13.7 19.5 10.7 19.5 8.2 18.2 C7 16.2 6.5 13.9 6.7 11.4 Z"/>` +
      `<path ${F} d="M6.3 12 C4.9 12.6 4.2 13.7 4.3 15.1 C4.4 16.2 5.1 17.1 6.2 17.5 C5.9 15.7 5.9 13.8 6.3 12 Z"/>`,
  },
  {
    id: 'ressource/blessures',
    label: 'Blessures',
    // Cœur fendu d'une entaille en éclair.
    svg:
      `<path ${F} d="M11.3 7.3 C10.5 6.2 9.4 5.6 8.1 5.6 C5.8 5.6 4.1 7.4 4.1 9.9 C4.1 13.2 6.8 16.5 11.4 19.8 L10.6 15.9 L12.3 13.5 L10.7 11 L12.1 8.5 Z"/>` +
      `<path ${F} d="M12.8 7.1 C13.6 6.2 14.7 5.6 15.9 5.6 C18.2 5.6 19.9 7.4 19.9 9.9 C19.9 13.2 17.3 16.4 12.9 19.6 L12.2 15.7 L13.9 13.3 L12.3 10.8 L13.7 8.3 Z"/>`,
  },
  {
    id: 'ressource/mouvement',
    label: 'Mouvement',
    trace: '<path d="M4 8h13M13.500 4.500L17 8l-3.500 3.500M20 16H7M10.500 12.500L7 16l3.500 3.500"/>',
  },
  {
    id: 'ressource/bourse',
    label: 'Bourse',
    trace: '<path d="M9 7h6l-1-3h-4zM9 7c-3 2.500-4.500 5.500-4.500 8.500 0 3 3 4.500 7.500 4.500s7.500-1.500 7.500-4.500c0-3-1.500-6-4.500-8.500"/>',
  },
  {
    id: 'ressource/survivre',
    label: 'Survivre',
    // Bouée de sauvetage : anneau à quatre bandes.
    svg:
      `<circle ${K} cx="12" cy="12" r="8.1"/>` +
      `<circle ${K} cx="12" cy="12" r="4"/>` +
      `<path ${F} d="M12 3.9 C13.4 3.9 14.7 4.2 15.9 4.8 L13.6 8.7 C13.1 8.5 12.6 8.4 12 8.4 Z"/>` +
      `<path ${F} d="M12 20.1 C10.6 20.1 9.3 19.8 8.1 19.2 L10.4 15.3 C10.9 15.5 11.4 15.6 12 15.6 Z"/>` +
      `<path ${F} d="M4.4 8.5 C5.1 7.3 6.1 6.3 7.3 5.6 L9.6 9.5 C9.1 9.9 8.6 10.4 8.3 10.9 Z"/>` +
      `<path ${F} d="M19.6 15.5 C18.9 16.7 17.9 17.7 16.7 18.4 L14.4 14.5 C14.9 14.1 15.4 13.6 15.7 13.1 Z"/>`,
  },
  {
    id: 'ressource/experience',
    label: 'Points d’Expérience',
    // Double chevron montant, étoile en tête (progression / gain de PX).
    svg:
      `<path ${K} d="M6 14.4 L12 8.4 L18 14.4"/>` +
      `<path ${K} d="M6 19.2 L12 13.2 L18 19.2"/>` +
      `<circle ${F} cx="12" cy="5.2" r="1.6"/>`,
  },
  {
    id: 'ressource/vivres',
    label: 'Vivres',
    trace: '<path d="M4 13c0-4 3.500-7 8-7s8 3 8 7v4H4zM8 10v3M12 9v4M16 10v3"/>',
  },
];
