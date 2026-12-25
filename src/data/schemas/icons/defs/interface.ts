import type { IconFamily } from '../types';

/* Famille « interface » (tour par tour, alertes). Charte de dessin : voir defs/action.ts. */

const K = 'fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"';
const KF = 'fill="none" stroke="currentColor" stroke-width="1.2" stroke-linecap="round" stroke-linejoin="round"';
const F = 'fill="currentColor" stroke="none"';

export const icons: IconFamily = [
  {
    id: 'interface/attendre',
    label: 'Attendre',
    svg:
      `<path ${K} d="M7.1 3.5 H16.9 M7.1 20.5 H16.9"/>` +
      `<path ${K} d="M8.1 4 C8.1 8.6 10.7 10.4 11.5 12 C10.7 13.6 8.1 15.4 8.1 20"/>` +
      `<path ${K} d="M15.9 4 C15.9 8.6 13.3 10.4 12.5 12 C13.3 13.6 15.9 15.4 15.9 20"/>` +
      `<path ${F} d="M9.8 19 C11.1 17.4 12.9 17.4 14.2 19 Z"/>` +
      `<circle ${F} cx="12" cy="14.9" r="0.75"/>`,
  },
  {
    id: 'interface/fin-du-tour',
    label: 'Fin du tour',
    trace: '<path d="M7 3h10M7 21h10M8.500 3c0 5 7 6.500 7 9s-7 4-7 9M15.500 3c0 5-7 6.500-7 9s7 4 7 9M10.500 18.500h3"/>',
  },
  {
    id: 'interface/nouveau-round',
    label: 'Nouveau round',
    svg:
      `<path ${K} d="M13.9 4.7 C17.1 5.5 19.4 8.5 19.4 12 C19.4 16.1 16.1 19.4 12 19.4 C7.9 19.4 4.6 16.1 4.6 12 C4.6 9.1 6.2 6.6 8.6 5.4"/>` +
      `<path ${K} d="M13.9 4.7 L11.9 3.4 M13.9 4.7 L12.2 6.6"/>` +
      `<path ${F} d="M10.3 9.1 L15.5 12 L10.3 14.9 Z"/>`,
  },
  {
    id: 'interface/attention',
    label: 'Attention',
    svg:
      `<path ${K} d="M12 3.6 C12.4 3.6 12.7 3.8 12.9 4.2 L20.9 18.3 C21.3 19 20.8 19.9 20 19.9 H4 C3.2 19.9 2.7 19 3.1 18.3 L11.1 4.2 C11.3 3.8 11.6 3.6 12 3.6 Z"/>` +
      `<path ${K} d="M12 9.2 C12.1 10.8 12.1 12.3 12 13.8"/>` +
      `<circle ${F} cx="12" cy="16.6" r="1.15"/>`,
  },
  {
    id: 'interface/fait',
    label: 'Fait',
    trace: '<path d="M5 12.500l4.500 4.500L19 7"/>',
  },
  {
    id: 'interface/revenir',
    label: 'Annuler / revenir',
    trace: '<path d="M9 6.500L4.500 11 9 15.500M4.500 11h9.500a4.500 4.500 0 0 1 0 9H10"/>',
  },
  {
    id: 'interface/interruption',
    label: 'Interruption',
    svg: `<path ${F} d="M13.8 2.4 L5.8 13.4 L10.5 13.4 L8.9 21.6 L18.2 10.1 L13.4 10.1 Z"/>`,
  },
  {
    id: 'interface/reglages',
    label: 'Réglages',
    trace: '<circle cx="12" cy="12" r="3.200"/><path d="M12 3v3M12 18v3M3 12h3M18 12h3M5.600 5.600l2.100 2.100M16.300 16.300l2.100 2.100M5.600 18.400l2.100-2.100M16.300 7.700l2.100-2.100"/>',
  },
  {
    id: 'interface/rechercher',
    label: 'Rechercher',
    trace: '<circle cx="10.500" cy="10.500" r="6"/><path d="M15 15l5.500 5.500"/>',
  },
  {
    id: 'interface/verrou',
    label: 'Verrouillé',
    trace: '<rect x="5.500" y="11" width="13" height="9" rx="1.500"/><path d="M8.500 11V8a3.500 3.500 0 0 1 7 0v3"/>',
  },
  {
    id: 'interface/editer',
    label: 'Éditer',
    trace: '<path d="M20 4c-8 0-13 5-14 13l-2 3M6 17c5 0 9-2 11-6M9 13h6"/>',
  },
  {
    id: 'interface/ajouter',
    label: 'Ajouter',
    trace: '<path d="M12 6v12M6 12h12"/>',
  },
  {
    id: 'interface/supprimer',
    label: 'Supprimer',
    // Corbeille, couvercle et deux nervures.
    svg:
      `<path ${K} d="M5.6 7.4 H18.4 L17.4 20.1 C17.3 20.7 16.8 21.1 16.3 21.1 H7.7 C7.2 21.1 6.7 20.7 6.6 20.1 Z"/>` +
      `<path ${K} d="M3.9 7.4 H20.1"/>` +
      `<path ${K} d="M9.4 7.4 L9.9 4.1 H14.1 L14.6 7.4"/>` +
      `<path ${KF} d="M10.3 10.6 V17.9 M13.7 10.6 V17.9"/>`,
  },
  {
    id: 'interface/oeil',
    label: 'Vision',
    trace: '<path d="M2.500 12C5 7.500 8.300 5.500 12 5.500s7 2 9.500 6.500c-2.500 4.500-5.800 6.500-9.500 6.500S5 16.500 2.500 12z"/><circle cx="12" cy="12" r="3"/>',
  },
  {
    id: 'interface/interdit',
    label: 'Interdit',
    // Cercle barré.
    svg:
      `<circle ${K} cx="12" cy="12" r="8.1"/>` +
      `<path ${K} d="M6.3 6.3 L17.7 17.7"/>`,
  },
  {
    id: 'interface/cle',
    label: 'Clé',
    trace: '<circle cx="8" cy="8" r="4"/><path d="M11 11l9 9M16.500 16.500l2-2M14 14l2-2"/>',
  },
  {
    id: 'interface/balance',
    label: 'Balance / choix pesé',
    trace: '<path d="M12 4v16M7 20h10M4 8h16M4 8l-2 6a3.200 3.200 0 0 0 6 0L6 8M20 8l-2 6a3.200 3.200 0 0 0 6 0l-2-6" transform="translate(-.5 0) scale(.96)"/>',
  },
  {
    id: 'interface/partiel',
    label: 'Partiellement mécanisé',
    trace: '<path d="M5 19L19 5"/><circle cx="7.500" cy="7.500" r="2.500"/><circle cx="16.500" cy="16.500" r="2.500"/>',
  },
  {
    id: 'interface/branchement',
    label: 'Branchement conditionnel',
    // Chemin qui se scinde en deux issues.
    svg:
      `<circle ${F} cx="5.3" cy="12" r="1.7"/>` +
      `<path ${K} d="M6.6 12 H10"/>` +
      `<path ${K} d="M10 12 C12 12 12 6.4 15.1 6.4 M10 12 C12 12 12 17.6 15.1 17.6"/>` +
      `<circle ${F} cx="17.1" cy="6.4" r="1.7"/>` +
      `<circle ${F} cx="17.1" cy="17.6" r="1.7"/>`,
  },
  {
    id: 'interface/precedent',
    label: 'Précédent',
    trace: '<path d="M14.500 5.500L8 12l6.500 6.500"/>',
  },
  {
    id: 'interface/suivant',
    label: 'Suivant',
    trace: '<path d="M9.500 5.500L16 12l-6.500 6.500"/>',
  },
  {
    id: 'interface/losange',
    label: 'Losange',
    // Le curseur d'une glissière : un losange de laiton, éclairé en haut à gauche, cerné d'encre.
    svg:
      `<path fill="var(--laiton)" stroke="none" d="M12 2.5 L21.5 12 L12 21.5 L2.5 12 Z"/>` +
      `<path fill="var(--or-eclat)" stroke="none" d="M12 2.5 L16.75 7.25 L7.25 16.75 L2.5 12 Z"/>` +
      `<path fill="none" stroke="var(--ink)" stroke-width="1.6" stroke-linejoin="round" d="M12 2.5 L21.5 12 L12 21.5 L2.5 12 Z"/>`,
  },
  {
    id: 'interface/cire',
    label: 'Cire',
    // La goutte de cire d'un signet dont une règle est modifiée : un disque de cire, éclairé en haut à gauche.
    svg:
      `<circle fill="var(--cire)" stroke="none" cx="12" cy="12" r="9"/>` +
      `<circle fill="var(--cire-claire)" stroke="none" cx="9.5" cy="9" r="4"/>` +
      `<circle fill="none" stroke="var(--cire-sombre)" stroke-width="1.6" cx="12" cy="12" r="9"/>`,
  },
  {
    id: 'interface/fermer',
    label: 'Fermer',
    trace: '<path d="M6 6l12 12M18 6L6 18"/>',
  },
  {
    id: 'interface/reflexion',
    label: 'Réflexion',
    // Bulle de pensée, petits ronds en traîne.
    svg:
      `<circle ${K} cx="12" cy="10" r="6"/>` +
      `<circle ${F} cx="7.6" cy="17.4" r="1.3"/>` +
      `<circle ${F} cx="5.4" cy="20.2" r="0.8"/>`,
  },
  {
    id: 'interface/bilan',
    label: 'Bilan / comptage',
    // Bâtons de comptage : quatre traits verticaux barrés d'un cinquième diagonal.
    svg:
      `<path ${K} d="M5.4 5 V19 M9.1 5 V19 M12.8 5 V19 M16.5 5 V19"/>` +
      `<path ${K} d="M4 8.6 L18 15.4"/>`,
  },
  {
    id: 'interface/tourner-a-gauche',
    label: 'Tourner à gauche',
    // Flèche circulaire antihoraire, pointe nettement orientée vers la gauche.
    svg:
      `<path ${K} d="M18.9 8.1 C17.4 5.4 14.2 3.9 11.1 4.4 C7.4 5 4.7 8.2 4.7 12 C4.7 16 8 19.3 12 19.3 C15.2 19.3 17.9 17.3 18.9 14.5"/>` +
      `<path ${K} d="M4.8 7.2 L4.7 12 L9.4 11.3"/>`,
  },
  {
    id: 'interface/tourner-a-droite',
    label: 'Tourner à droite',
    // Miroir horaire : pointe nettement orientée vers la droite.
    svg:
      `<path ${K} d="M5.1 8.1 C6.6 5.4 9.8 3.9 12.9 4.4 C16.6 5 19.3 8.2 19.3 12 C19.3 16 16 19.3 12 19.3 C8.8 19.3 6.1 17.3 5.1 14.5"/>` +
      `<path ${K} d="M19.2 7.2 L19.3 12 L14.6 11.3"/>`,
  },
  {
    id: 'interface/vue-isometrique',
    label: 'Vue isométrique',
    // Plan losange subdivisé selon ses deux axes isométriques.
    svg:
      `<path ${K} d="M12 3.7 L20.4 8.2 L12 12.7 L3.6 8.2 Z"/>` +
      `<path ${K} d="M12 3.7 V12.7 M3.6 8.2 H20.4"/>` +
      `<path ${KF} d="M5.1 11.2 L12 15 L18.9 11.2 M5.1 14.7 L12 18.5 L18.9 14.7"/>`,
  },
  {
    id: 'interface/vue-du-dessus',
    label: 'Vue du dessus',
    // Plan carré quadrillé vu à plat.
    svg:
      `<rect ${K} x="4.2" y="4.2" width="15.6" height="15.6" rx="0.8"/>` +
      `<path ${K} d="M12 4.2 V19.8 M4.2 12 H19.8"/>`,
  },
  {
    id: 'interface/zoom-avant',
    label: 'Zoom avant',
    // Loupe et signe plus géométrique.
    svg:
      `<circle ${K} cx="10.2" cy="10.2" r="5.8"/>` +
      `<path ${K} d="M14.5 14.5 L20 20 M10.2 7.2 V13.2 M7.2 10.2 H13.2"/>`,
  },
  {
    id: 'interface/zoom-arriere',
    label: 'Zoom arrière',
    // Loupe et signe moins géométrique.
    svg:
      `<circle ${K} cx="10.2" cy="10.2" r="5.8"/>` +
      `<path ${K} d="M14.5 14.5 L20 20 M7.2 10.2 H13.2"/>`,
  },
  {
    id: 'interface/zoom-initial',
    label: 'Réinitialiser le zoom',
    // Loupe entourant une flèche de retour circulaire, sans chiffre ni glyphe.
    svg:
      `<circle ${K} cx="10.2" cy="10.2" r="6.2"/>` +
      `<path ${K} d="M14.7 14.7 L20 20"/>` +
      `<path ${KF} d="M12.9 8.1 C12 6.7 10.2 6.2 8.7 6.9 C7.2 7.5 6.4 9.1 6.7 10.7 C7 12.3 8.4 13.5 10 13.6 C11.2 13.7 12.3 13.1 13 12.2"/>` +
      `<path ${KF} d="M12.9 8.1 L10.4 7.9 M12.9 8.1 L12.6 5.7"/>`,
  },
  {
    id: 'interface/etoile',
    label: 'Étoile',
    trace: '<path d="M12 3l2.300 6.200 6.700.3-5.200 4.100 1.800 6.400L12 16.300 6.400 20l1.800-6.400L3 9.500l6.700-.3z"/>',
  },
  {
    id: 'interface/pause',
    label: 'Pause',
    trace: '<path d="M9 6v12M15 6v12"/>',
  },
  {
    id: 'interface/sortir',
    label: 'Sortir',
    trace: '<path d="M10 4H5v16h5M10 12h10M16 8l4 4-4 4"/>',
  },
  {
    id: 'interface/retirer',
    label: 'Retirer',
    trace: '<path d="M6 12h12"/>',
  },
  {
    id: 'interface/jouer',
    label: 'Jouer',
    trace: '<path d="M8 5l11 7-11 7z"/>',
  },
  {
    id: 'interface/refaire',
    label: 'Refaire',
    trace: '<path d="M15 6.500L19.500 11 15 15.500M19.500 11H10a4.500 4.500 0 0 0 0 9h4"/>',
  },
  {
    id: 'interface/chevron-droit',
    label: 'Chevron droit',
    trace: '<path d="M9 6l6 6-6 6"/>',
  },
  {
    id: 'interface/chevron-gauche',
    label: 'Chevron gauche',
    trace: '<path d="M15 6l-6 6 6 6"/>',
  },
  {
    id: 'interface/signaler',
    label: 'Signaler',
    trace: '<path d="M5 21V4m0 1c4-2.400 8 2.400 13 0v8c-5 2.400-9-2.400-13 0"/>',
  },
];
