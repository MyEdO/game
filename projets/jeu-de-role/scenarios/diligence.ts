import { scenarioDuJeu } from '../../../src/hote/contenu';
import { batimentDeLaDiligence } from './_batiment';

export const scenario = scenarioDuJeu({
  id: 'diligence',
  order: 60,
  category: 'rendu',
  icon: 'scenario/village',
  title: 'La Diligence — exploration',
  tests: 'Exploration libre des deux niveaux : zones, portes/fenêtres, et les deux rampes qui montent à l’étage.',
  partyNote: 'Groupe vitrine (Soldat / Tueur / Sorcier / Chasseur) — exploration libre, aucun combat.',
  heros: ['soldat', 'tueur', 'sorcier', 'chasseur'],
  construire: () => ({ scene: batimentDeLaDiligence() }),
});
