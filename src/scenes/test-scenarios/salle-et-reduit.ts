import { groupeDeScenario } from './_heros';
import { buildScene, type WallSpec } from '../../noyau/mapSpec';
import { toggleDoorIn } from '../../noyau/monde/gestesDePorte';
import { type Scene } from '../../noyau/monde/scene';
import type { TestScenario } from './_shared';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/**
 * « La salle et le réduit » (#5200) : ce que le groupe connaît d'une scène murée, au combat. Plan (8 × 5) :
 *
 * ```
 *        0 1 2 3 4 5 6 7
 *          ‾ ‾ ⌒ ‾ ‾
 *     0  . |t . . b . |r r
 *     1  . |. . . . . ]r c
 *     2  . |. . . . . |r r
 *     3  . |. . . . T |r r
 *          ‾ ‾ ‾ ‾ ‾   ‾ ‾
 *     4  . . . . . . . .
 * ```
 *
 * La salle (x 1..5, y 0..3) : murée à l'ouest, au sud et à l'est ; au nord, sur le bord de la carte, une porte ouverte
 * (`⌒`, arête N de (3,0)). Un tonneau (`t`) et une table (`T`), deux décors, et une bourse posée (`b`). À l'est, la porte
 * FERMÉE (`]`, arête E de (5,1)) donne sur le réduit (`r`, x 6..7), muré au sud, où attend un coffre (`c`). La colonne
 * x 0 et la rangée y 4 restent hors des murs. Deux héros contre deux gobelins, en combat direct.
 */
const SALLE = { x: 1, y: 0, w: 5, h: 4 };
const PORTE_OUVERTE = { x: 3, y: 0, side: 'N' as const };
const PORTE_FERMEE = { x: 5, y: 1, side: 'E' as const };
const COLONNES = Array.from({ length: SALLE.w }, (_, i) => SALLE.x + i);
const RANGEES = Array.from({ length: SALLE.h }, (_, i) => SALLE.y + i);

const MURS: WallSpec[] = [
  ...COLONNES.map((x): WallSpec => (x === PORTE_OUVERTE.x ? { ...PORTE_OUVERTE, door: true } : { x, y: SALLE.y, side: 'N' })),
  ...COLONNES.map((x): WallSpec => ({ x, y: SALLE.y + SALLE.h, side: 'N' })),
  ...RANGEES.map((y): WallSpec => ({ x: SALLE.x - 1, y, side: 'E' })),
  ...RANGEES.map((y): WallSpec => (y === PORTE_FERMEE.y ? { ...PORTE_FERMEE, door: true } : { x: SALLE.x + SALLE.w - 1, y, side: 'E' })),
  { x: 6, y: 4, side: 'N' },
  { x: 7, y: 4, side: 'N' },
];

const construireScene = (cat: Catalogue): Scene => toggleDoorIn(buildScene({
  id: 'test-salle-et-reduit',
  label: 'La salle et le réduit',
  desc: 'Une salle de pierre murée ; une porte fermée garde un réduit.',
  size: [8, 5],
  terrain: 'pierre',
  ambiance: 'interieur',
  ambientLight: 'jour',
  heroStart: [2, 1],
  walls: MURS,
  entities: [
    { id: 'tonneau-de-la-salle', kind: 'prop', pos: { x: 1, y: 0 }, decor: { id: 'tonneau' } },
    { id: 'table-de-la-salle', kind: 'prop', pos: { x: 5, y: 3 }, decor: { id: 'table' } },
    { id: 'bourse-posee', kind: 'prop', pos: { x: 4, y: 0 }, decor: { id: 'bourse' } },
    { id: 'coffre-du-reduit', kind: 'prop', pos: { x: 7, y: 1 }, decor: { id: 'coffre' } },
  ],
  encounters: [{
    id: 'enc-salle',
    enemies: [
      { creature: { id: 'gobelin' }, pos: { x: 4, y: 1 }, facing: 'O' },
      { creature: { id: 'gobelin' }, pos: { x: 4, y: 2 }, facing: 'O' },
    ],
  }],
}, cat), PORTE_FERMEE.x, PORTE_FERMEE.y, PORTE_FERMEE.side);

export const scenario: TestScenario = {
  id: 'salle-et-reduit',
  order: 57,
  category: 'rendu',
  icon: 'navigation/campagne',
  title: 'La salle et le réduit',
  tests:
    'Ce que le groupe connaît d’une scène au combat (#5200) : la salle murée, sa porte ouverte et sa porte fermée, ses ' +
    'décors et la bourse posée ; le réduit derrière la porte fermée, son coffre compris, reste inconnu.',
  partyNote: 'Soldat et Tueur, face à deux gobelins.',
  construire: (idNeuf, cat) => ({ party: groupeDeScenario(idNeuf, ['soldat', 'tueur'], cat), scene: construireScene(cat) }),
  autoCombat: 'enc-salle',
};
