import { groupeVitrineDeScenario } from '../../../src/scenes/test-scenarios/_heros';
import { batimentDeLaDiligence } from './_batiment';
import type { TestScenario } from '../../../src/scenes/test-scenarios/_shared';

export const scenario: TestScenario = {
  id: 'diligence',
  order: 60,
  category: 'rendu',
  icon: 'scenario/village',
  title: 'La Diligence — exploration',
  tests: 'Exploration libre des deux niveaux : zones, portes/fenêtres, et les deux rampes qui montent à l’étage.',
  partyNote: 'Groupe vitrine (Soldat / Tueur / Sorcier / Chasseur) — exploration libre, aucun combat.',
  construire: (idNeuf) => ({ party: groupeVitrineDeScenario(idNeuf), scene: batimentDeLaDiligence() }),
};
