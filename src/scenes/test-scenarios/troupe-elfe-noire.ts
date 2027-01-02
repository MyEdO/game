import { groupeVitrineDeScenario } from './_heros';
import { gabaritDeScenario, type TestScenario } from './_shared';
import { buildScene } from '../../noyau/mapSpec';
import type { Scene, SceneEntity } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/** La troupe : TOS 14, TOS 17 l.45-119 ; valeurs d'adaptation (#7494) : les effectifs et leurs cases. */
const TROUPE = [
  { id: 'guerrier-1', gabarit: 'guerrier-elfe-noir', creature: 'elfe-noir', x: 8, y: 2 },
  { id: 'guerrier-2', gabarit: 'guerrier-elfe-noir', creature: 'elfe-noir-des-cites', x: 8, y: 4 },
  { id: 'guerrier-3', gabarit: 'guerrier-elfe-noir', creature: 'elfe-noir-des-terres-sauvages', x: 8, y: 6 },
  { id: 'elite', gabarit: 'elite-elfe-noire', creature: 'elfe-noir', x: 10, y: 3 },
  { id: 'officier', gabarit: 'officier-elfe-noir', creature: 'elfe-noir-de-haute-naissance', x: 10, y: 5 },
] as const;

const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-troupe-elfe-noire',
  label: 'La troupe elfe noire',
  size: [14, 9],
  terrain: 'herbe',
  heroStart: [3, 4],
  startMessage: { texte: 'Une troupe elfe noire barre la lande, son officier derrière le mur de lances.' },
  entities: TROUPE.map((m): SceneEntity => ({
    id: m.id, kind: 'personnage', creature: { id: m.creature }, pos: { x: m.x, y: m.y }, facing: 'O',
    combat: { gabarits: [gabaritDeScenario(m.gabarit, m.creature, cat)] },
  })),
  encounters: [{ id: 'enc-troupe-elfe-noire', members: TROUPE.map((m) => ({ entityId: { id: m.id }, camp: 'ennemis' as const })) }],
}, cat);

export const scenario: TestScenario = {
  id: 'troupe-elfe-noire',
  order: 75,
  category: 'creatures',
  icon: 'scenario/bestiaire',
  title: 'La troupe elfe noire',
  tests: 'Trois guerriers, un guerrier d’élite et un officier elfes noirs, nés des quatre profils de Naggaroth et de trois gabarits, au combat contre le groupe.',
  partyNote: 'Groupe d’arène',
  construire: (idNeuf, cat) => ({ party: groupeVitrineDeScenario(idNeuf, cat), scene: construireScene(cat) }),
  autoCombat: 'enc-troupe-elfe-noire',
};
