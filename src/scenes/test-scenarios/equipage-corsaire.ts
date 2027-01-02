import { groupeVitrineDeScenario } from './_heros';
import { gabaritDeScenario, type TestScenario } from './_shared';
import { buildScene } from '../../noyau/mapSpec';
import type { Scene, SceneEntity } from '../../noyau/monde/scene';
import { personnagesDeScene } from '../../noyau/monde/acteurDeScene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/** Le pont principal et le château arrière du navire corbeau, au-dessus de sa cale. */
const PONT = 1;
const CHATEAU = 2;

/** L'équipage : son id, son gabarit, son profil et sa case. CCF 05-13 ; valeurs d'adaptation (#7494) : les effectifs, les
 *  postes à bord, des rameurs humains (« thralls or captives », CCF 10 l.5), le Dompteur au fouet. */
const EQUIPAGE = [
  { id: 'capitaine', gabarit: 'capitaine-corsaire', creature: 'elfe-noir', x: 22, y: 4, z: CHATEAU, options: ['cape'] },
  { id: 'second', gabarit: 'second-de-bord', creature: 'elfe-noir', x: 11, y: 4, z: PONT, options: ['maniement-de-deux-armes', 'pied-marin', 'cape'] },
  { id: 'corsaire-1', gabarit: 'corsaire', creature: 'elfe-noir', x: 9, y: 3, z: PONT, options: ['cape'] },
  { id: 'corsaire-2', gabarit: 'corsaire', creature: 'elfe-noir', x: 9, y: 5, z: PONT, options: ['cape'] },
  { id: 'matelot-1', gabarit: 'matelot-corsaire', creature: 'elfe-noir', x: 13, y: 3, z: PONT },
  { id: 'matelot-2', gabarit: 'matelot-corsaire', creature: 'elfe-noir', x: 13, y: 5, z: PONT },
  { id: 'rameur-1', gabarit: 'rameur', creature: 'humain', x: 15, y: 3, z: PONT },
  { id: 'rameur-2', gabarit: 'rameur', creature: 'humain', x: 15, y: 5, z: PONT },
  { id: 'vigie', gabarit: 'vigie-corsaire', creature: 'elfe-noir', x: 17, y: 3, z: PONT },
  { id: 'dompteur', gabarit: 'dompteur', creature: 'elfe-noir', x: 17, y: 5, z: PONT },
  { id: 'sorciere', gabarit: 'sorciere-elfe-noire', creature: 'elfe-noir', x: 22, y: 5, z: CHATEAU },
] as const;

const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-equipage-corsaire',
  label: 'L’équipage corsaire',
  size: [29, 9],
  terrain: 'eau',
  heroStart: { x: 5, y: 4, z: PONT },
  startMessage: { texte: 'Vous prenez pied à la proue du navire corbeau. L’équipage se retourne, lames tirées.' },
  entities: [
    { id: 'navire-corbeau', kind: 'personnage', vehicule: { id: 'navire-corbeau' }, pos: { x: 12, y: 2 }, facing: 'O', label: 'Navire corbeau', equipage: personnagesDeScene(...EQUIPAGE.map((m) => m.id)) },
    ...EQUIPAGE.map((m): SceneEntity => ({
      id: m.id, kind: 'personnage', creature: { id: m.creature }, pos: { x: m.x, y: m.y }, z: m.z, facing: 'O',
      combat: { gabarits: [gabaritDeScenario(m.gabarit, m.creature, cat, 'options' in m ? m.options : [])] },
    })),
  ],
  encounters: [{ id: 'enc-equipage-corsaire', members: EQUIPAGE.map((m) => ({ entityId: { id: m.id }, camp: 'ennemis' as const })) }],
}, cat);

export const scenario: TestScenario = {
  id: 'equipage-corsaire',
  order: 74,
  category: 'naval',
  icon: 'scenario/naval',
  title: 'L’équipage corsaire',
  tests:
    'Un équipage de corsaires elfes noirs entier sur les ponts d’un navire corbeau, chaque marin né d’un profil et d’un gabarit : capitaine, second, '
    + 'corsaires, matelots, rameurs, vigie, dompteur et sorcière, leurs options, leurs armes et leurs sorts, au combat contre le groupe.',
  partyNote: 'Groupe d’arène, à la proue du navire',
  construire: (idNeuf, cat) => ({ party: groupeVitrineDeScenario(idNeuf, cat), scene: construireScene(cat) }),
  autoCombat: 'enc-equipage-corsaire',
};
