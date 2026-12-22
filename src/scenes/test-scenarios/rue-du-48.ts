import type { TestScenario } from './_shared';
import brut from '../villes/ubersreik.json';
import { lireVille, scenarioDeVille } from '../villes/ville';

export const scenario: TestScenario = {
  id: 'rue-du-48',
  order: 58,
  category: 'rendu',
  icon: 'scenario/village',
  title: 'Rue du n° 48',
  tests: 'Format « ville » (#7142) : les emprises bâties d’une rue d’Ubersreik, leur masse et leurs toits, à 15 h 24.',
  partyNote: 'Soldat seul, dans la rue.',
  heure: 924,
  construire: (idNeuf, cat) => scenarioDeVille(lireVille(brut, cat), 'rue-du-48').construire(idNeuf, cat),
};
