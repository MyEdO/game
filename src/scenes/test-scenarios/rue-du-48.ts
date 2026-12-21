import type { TestScenario } from './_shared';
import brut from '../villes/ubersreik.json';
import { lireVille, scenarioDeVille } from '../villes/ville';

const ville = lireVille(brut);

export const scenario: TestScenario = {
  ...scenarioDeVille(ville, 'rue-du-48'),
  order: 58,
  title: ville.scene.label,
  tests: 'Format « ville » (#7142) : les emprises bâties d’une rue d’Ubersreik, leur masse et leurs toits, à 15 h 24.',
  heure: 924,
};
