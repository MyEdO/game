/**
 * « Les égouts de Middenheim » : les galeries sous la cave de Tavelli, une rencontre à 80 % par plage de dix minutes. PDTC 63 l.47-66 ; MyEdO/game#6595
 *
 * Valeurs d'adaptation : chaque passage franchi vaut dix minutes ; les berges du canal, deux cases de large, laissent se battre.
 */
import type { Catalogue, Scene } from '../../../src/noyau';
import { groupeDeScenario } from '../../../src/scenes/test-scenarios/_heros';
import type { TestScenario } from '../../../src/scenes/test-scenarios/_shared';
import { construireGaleries, tirage } from './_galeries';

const PLAN = [
  '##########################',
  '#........................#',
  '#........................#',
  '#~~~~~=~~~~~~=~~~~~~=~~~~#',
  '#........................#',
  '#........................#',
  '##########################',
];

const construireScene = (cat: Catalogue): Scene => construireGaleries({
  id: 'egouts-de-middenheim', label: 'Les égouts de Middenheim', size: [26, 7], heroStart: [2, 2],
  legend: { '#': 'mur', '~': 'eau-noire', '=': 'planches' }, plan: PLAN,
  startMessage: { texte: 'Le passage secret se referme derrière vous. Un canal noir coule entre deux corniches luisantes, et des voix résonnent dans les galeries.' },
  entities: [
    { id: 'torche-1', kind: 'prop', decor: { id: 'torche-plantee' }, pos: { x: 4, y: 1 } },
    { id: 'torche-2', kind: 'prop', decor: { id: 'torche-plantee' }, pos: { x: 12, y: 5 } },
    { id: 'torche-3', kind: 'prop', decor: { id: 'torche-plantee' }, pos: { x: 20, y: 1 } },
  ],
  passages: [6, 11, 16, 21],
  rencontre: tirage({ id: 'rencontres-des-egouts-de-middenheim' }, 80),
  bouts: { amont: [2, 4], aval: [23, 2] },
  bande: { deroute: { premierTest: 1, difficulty: 'accessible' } },
}, cat);

export const scenario: TestScenario = {
  id: 'egouts-de-middenheim',
  order: 46,
  category: 'scenarios',
  icon: 'scenario/piege',
  title: 'Les égouts de Middenheim',
  tests:
    'Quatre passages le long d’un canal, chacun une chance de 80 % de rencontrer quelqu’un : cultiste isolé à rattraper avant l’alarme, '
    + 'patrouille de cultistes, guerrier des clans qui détale, patrouille skaven ; la bande entre par le bout de galerie le plus proche.',
  partyNote: 'Soldat · Tueur nain · Chasseur · Prêtre',
  construire: (idNeuf, cat) => ({ party: groupeDeScenario(idNeuf, 'soldat', 'tueur', 'chasseur', 'pretre'), scene: construireScene(cat) }),
};
