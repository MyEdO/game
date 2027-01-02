import type { TestScenario } from './_shared';
import brut from '../villes/ubersreik.json';
import { lireVille, scenarioDeVille } from '../villes/ville';
import { avecRencontres } from '../../noyau/monde/encounterAuthoring';
import { groupeDeScenario } from './_heros';

/** Devant la porte du greffe, que le premier héros touche. */
const SEUIL = { x: 29.9, y: 39.9 };

export const scenario: TestScenario = {
  id: 'rue-du-48',
  order: 58,
  category: 'rendu',
  icon: 'scenario/village',
  title: 'Rue du n° 48',
  tests:
    'Combat sans cases (#7456) dans une rue d’Ubersreik (format « ville », #7142) : un gobelin dans la rue, un autre au ' +
    'rez du greffe et un brigand archer à la fenêtre du deuxième étage. La porte du greffe est fermée : l’ouvrir, ' +
    'monter, déloger l’archer.',
  partyNote: 'Soldat, Tueur et Chasseur, dans la rue.',
  heure: 924,
  construire: (idNeuf, cat) => {
    const { scene } = scenarioDeVille(lireVille(brut, cat), 'rue-du-48').construire(idNeuf, cat);
    const entities = scene.entities.map((e) => (e.kind === 'heroStart' ? { ...e, pos: SEUIL } : e));
    return {
      party: groupeDeScenario(idNeuf, ['soldat', 'tueur', 'chasseur'], cat),
      scene: avecRencontres({ ...scene, entities }, [{
        id: 'enc-greffe',
        enemies: [
          { creature: { id: 'gobelin' }, pos: { x: 35, y: 41 }, facing: 'O' },
          { creature: { id: 'gobelin' }, pos: { x: 31.5, y: 37 }, facing: 'S' },
          { creature: { id: 'brigand' }, pos: { x: 30, y: 38.5 }, z: 2, facing: 'S' },
        ],
      }]),
    };
  },
  autoCombat: 'enc-greffe',
};
