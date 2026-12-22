import type { TestScenario } from './_shared';
import brut from '../villes/ubersreik.json';
import { lireVille, PRESENTATION_DE_VILLE, scenarioDeVille } from '../villes/ville';

export const scenario: TestScenario = {
  id: brut.scene.id,
  order: 58,
  ...PRESENTATION_DE_VILLE,
  title: brut.scene.label,
  tests: 'Format « ville » (#7142) : les emprises bâties d’une rue d’Ubersreik, leur masse et leurs toits, à 15 h 24.',
  heure: 924,
  construire: (idNeuf, cat) => scenarioDeVille(lireVille(brut, cat), 'rue-du-48').construire(idNeuf, cat),
};
