import { groupeVitrineDeScenario } from './_heros';
import type { AuthoredShipPoste, FireArc } from '../../engine/types';
import type { Scene, SceneEntity } from '../../noyau/monde/scene';
import { personnagesDeScene } from '../../noyau/monde/acteurDeScene';
import { buildScene } from '../../noyau/mapSpec';
import type { TestScenario } from './_shared';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

// Banc de RENDU de la caraque (#2987) : une coque `caraque` de vehicles.json, ses postes armés de canons moyens
// sur chaque bord, des Améliorations d'instance, ses sabords compris, et l'emblème de son apparence d'auteur, que
// l'hôte pose sur les surfaces `blason` de son élément 3D. La cogue adverse, et son équipage, ouvrent le combat.
// MDG 79 l.68 ; MDG 73 l.73. Valeur d'adaptation : deux pirates à bord de la cogue.

const CARAQUE = 'caraque-rendu';
const AMELIORATIONS = ['sabord', 'figure-de-proue', 'ancre', 'nid-de-pie', 'clinfoc', 'fourquines', 'embarcation-de-bord', 'safran'];
const POSTES: readonly [FireArc, number][] = [['tribord', 3], ['babord', 3], ['proue', 1], ['poupe', 1]];

/** Un canon moyen au bord `side`. */
const canon = (side: FireArc): AuthoredShipPoste => ({ engin: { id: 'canon-moyen' }, side });

const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-caraque',
  label: 'Caraque',
  desc: 'Une caraque armée et améliorée en mer ouverte (échelle MER 10 m/case).',
  size: [24, 12],
  terrain: 'eau',
  metresPerTile: 10, // MDG 65 l.11
  heroStart: [7, 5],
  entities: [
    { id: CARAQUE, kind: 'personnage', vehicule: { id: 'caraque' }, pos: { x: 6, y: 4 }, facing: 'E', label: 'La caraque',
      postes: POSTES.flatMap(([bord, n]) => Array.from({ length: n }, () => canon(bord))),
      upgrades: AMELIORATIONS.map((id) => ({ id })),
      appearance: { embleme: { id: 'taureau-rouge' } } } as SceneEntity,
    { id: 'cogue-rendu', kind: 'personnage', vehicule: { id: 'cogue' }, pos: { x: 20, y: 5 }, facing: 'O', label: 'La cogue pirate',
      equipage: personnagesDeScene('pirate-1', 'pirate-2') } as SceneEntity,
    { id: 'pirate-1', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 20, y: 4 }, label: 'Pirate' },
    { id: 'pirate-2', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 20, y: 6 }, label: 'Pirate' },
  ],
  encounters: [
    { id: 'caraque', members: [
      { entityId: { id: CARAQUE }, camp: 'groupe' },
      { entityId: { id: 'cogue-rendu' }, camp: 'ennemis' },
      { entityId: { id: 'pirate-1' }, camp: 'ennemis' },
      { entityId: { id: 'pirate-2' }, camp: 'ennemis' },
    ] },
  ],
}, cat);

export const scenario: TestScenario = {
  id: 'caraque',
  order: 64,
  category: 'naval',
  icon: 'scenario/naval',
  title: 'Caraque — coque, postes et Améliorations au rendu',
  tests:
    'Le corps d’une caraque (#2987) : l’hôte pose son élément 3D sur son empreinte, un canon à chaque poste de ses bords, '
    + 'ses sabords compris, la pièce de chaque Amélioration montée, et l’emblème « Tête de taureau rouge » sur ses voiles.',
  partyNote: 'Groupe d’arène embarqué (passagers de la caraque)',
  construire: (idNeuf, cat) => ({ party: groupeVitrineDeScenario(idNeuf, cat), scene: construireScene(cat) }),
  autoCombat: 'caraque',
};
