import type { IconFamily } from '../types';

/* Famille « outils de l'éditeur de carte » (Palette/Inspector/StatusBar/EditorCanvas — rail
   d'outils : peindre, murs, hauteur, personnage/décor, départ, zone, gomme, porte, épingle).
   Charte de dessin : voir defs/action.ts. */

export const icons: IconFamily = [
  {
    id: 'outil-de-carte/peindre',
    label: 'Peindre le terrain',
    trace: '<path d="M12 4l9 5-9 5-9-5zM3 14l9 5 9-5"/>',
  },
  {
    id: 'outil-de-carte/mur',
    label: 'Mur — cloison / porte',
    trace: '<path d="M3 6h18v12H3zM3 10h18M3 14h18M9 6v4M15 10v4M9 14v4M15 6v0"/>',
  },
  {
    id: 'outil-de-carte/hauteur',
    label: 'Hauteur',
    trace: '<path d="M4 20h16M7 20V10M7 10l-3 3M7 10l3 3M15 20V5M15 5l-3 3M15 5l3 3"/>',
  },
  {
    id: 'outil-de-carte/personnage',
    label: 'Personnage',
    trace: '<circle cx="12" cy="7.500" r="3.500"/><path d="M5 20c0-4.500 3-7 7-7s7 2.500 7 7"/>',
  },
  {
    id: 'outil-de-carte/decor',
    label: 'Décor (arbre)',
    trace: '<path d="M7 4h10c2 5 2 11 0 16H7C5 15 5 9 7 4zM5.800 9h12.400M5.800 15h12.400"/>',
  },
  {
    id: 'outil-de-carte/depart',
    label: 'Départ des héros',
    trace: '<path d="M6 21V4M6 4h11l-3 4 3 4H6"/>',
  },
  {
    id: 'outil-de-carte/crenelage',
    label: 'Crénelage',
    trace: '<path d="M3 20V8h4v4h3V8h4v4h3V8h4v12z"/>',
  },
  {
    id: 'outil-de-carte/zone',
    label: 'Zone (trigger / repos)',
    trace: '<path d="M4 4h4M11 4h3M17 4h3v3M20 10v4M20 17v3h-3M14 20h-3M8 20H4v-3M4 14v-4M4 7V4"/>',
  },
  {
    id: 'outil-de-carte/gomme',
    label: 'Gomme',
    trace: '<path d="M4 16l9-10 7 6-7 8H8zM9.500 10.500l6.500 6M12 20h8"/>',
  },
  {
    id: 'outil-de-carte/porte',
    label: 'Porte',
    trace: '<path d="M6 21V8a6 6 0 0 1 12 0v13zM12 3v18M14.500 13h.01"/>',
  },
  {
    id: 'outil-de-carte/epingle',
    label: 'Point sur la carte',
    trace: '<path d="M12 21c-4-5-6-8-6-11a6 6 0 0 1 12 0c0 3-2 6-6 11z"/><circle cx="12" cy="10" r="2.200"/>',
  },
  {
    id: 'outil-de-carte/selection',
    label: 'Sélection',
    trace: '<path d="M6 3.500l12 9-5.500 1 3 6-2.500 1.200-3-6L6 18.500z"/>',
  },
  {
    id: 'outil-de-carte/volee',
    label: 'Volée d’escalier',
    trace: '<path d="M3 20h5v-4h5v-4h5V8h3"/>',
  },
  {
    id: 'outil-de-carte/chemin',
    label: 'Chemin',
    trace: '<circle cx="5.500" cy="18" r="2"/><circle cx="18.500" cy="6" r="2"/><path d="M7.500 18h6a3 3 0 0 0 0-6h-3a3 3 0 0 1 0-6h6"/>',
  },
  {
    id: 'outil-de-carte/couches',
    label: 'Couches',
    trace: '<path d="M12 4l9 4.500-9 4.500-9-4.500zM3 12.500l9 4.500 9-4.500M3 16.500l9 4.500 9-4.500"/>',
  },
];
