/**
 * Un voyage en tank à vapeur : quatre places tenues, un rythme à choisir, un incident possible à chaque Test de la machine, et une
 * embuscade où le tank arrive dans l'état où la route l'a mis. EW 16 l.17, l.35-41 ; EW 17
 * Les distances, le péril, les effectifs et l'Augmentation ajoutée sont des valeurs d'ADAPTATION du scénario.
 */
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { FabriqueDId } from '../../engine/fabriqueDId';
import type { Combatant } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { Scene } from '../../noyau/monde/scene';
import { carteEcrite, type CarteEcrite } from '../../noyau/worldMap';
import { groupeDeScenario, type RoleDeScenario } from './_heros';
import { renforcerCompetence, type TestScenario } from './_shared';

const TANK = 'tank-a-vapeur-au-triple-canon';
const EMBUSCADE = 'enc-route-du-tank';

/** Chaque héros et la Compétence de sa place. EW 16 l.21-27, l.35 */
const EQUIPAGE: readonly { role: RoleDeScenario; competence: [id: string, spec?: string] }[] = [
  { role: 'soldat', competence: ['conduite-d-attelage'] },
  { role: 'apothicaire', competence: ['metier', 'ingenieur'] },
  { role: 'repurgateur', competence: ['projectiles', 'ingenierie'] },
  { role: 'chasseur', competence: ['projectiles', 'ingenierie'] },
];

const equipage = (idNeuf: FabriqueDId, cat: Catalogue): Combatant[] =>
  groupeDeScenario(idNeuf, EQUIPAGE.map((e) => e.role), cat).map((h, i) => {
    const [id, spec] = EQUIPAGE[i].competence;
    renforcerCompetence(h, id, 30, spec, cat);
    return h;
  });

const arsenal = (cat: Catalogue): Scene => buildScene({
  id: 'test-tank-arsenal',
  label: 'Arsenal de Nuln',
  desc: 'Arène de test.',
  size: [14, 9],
  terrain: 'herbe',
  heroStart: [3, 4],
  startMessage: { texte: 'La maîtresse d’arsenal vous attend près de la grille. Parlez-lui pour recevoir le tank, puis ouvrez la carte et choisissez son rythme : plus il va vite, plus la chaudière demande de Tests.' },
  entities: [{ id: 'maitresse', kind: 'personnage', creature: { id: 'humain' }, label: 'Maîtresse d’arsenal', pos: { x: 6, y: 4 }, dialogueId: { id: 'dlg-arsenal' } }],
  dialogues: [{
    id: 'dlg-arsenal', start: { id: 'accueil' },
    nodes: [{
      id: 'accueil', desc: 'Il est sous pression. Menez-le au bourg, et ramenez-le entier si vous pouvez.',
      choix: [
        { id: 'recevoir', label: 'Prendre le tank.', flow: flowFromEffects([{ type: 'givePossession', nature: 'vehicule', possession: { id: TANK, type: 'vehicle' } }]) },
        { id: 'partir', label: 'Pas encore. (Partir)' },
      ],
    }],
  }],
}, cat);

const bourg = (cat: Catalogue): Scene => buildScene({
  id: 'test-tank-bourg', label: 'Bourg de Steinbruck', desc: 'Arène de test.', size: [12, 8], terrain: 'herbe', heroStart: [3, 4],
  startMessage: { texte: 'Steinbruck. Au-delà commencent les ruines, que le tank traverse hors de toute route sans ralentir. (Ouvrez la carte pour repartir.)' },
}, cat);

const ruines = (cat: Catalogue): Scene => buildScene({
  id: 'test-tank-ruines', label: 'Ruines du vieux faubourg', desc: 'Arène de test.', size: [12, 8], terrain: 'herbe', heroStart: [3, 4],
  startMessage: { texte: 'Le tank s’arrête au milieu des murs écroulés.' },
}, cat);

const embuscade = (cat: Catalogue): Scene => buildScene({
  id: 'test-tank-embuscade', label: 'Barrage sur la route', desc: 'Arène de test.', size: [28, 16], metresPerTile: 2, terrain: 'herbe', heroStart: [4, 8],
  startMessage: { texte: 'Des brigands barrent la route. Avancez pour les surprendre.' },
  triggers: [{ id: 'barrage', rect: { x: 6, y: 0, w: 1, h: 16 }, once: true, flow: flowFromEffects([{ type: 'startCombat', encounter: { id: EMBUSCADE } }]) }],
  encounters: [{ id: EMBUSCADE, enemies: [[18, 6], [18, 10], [21, 8]].map(([x, y]) => ({ creature: { id: 'brigand' }, pos: { x, y } })) }],
}, cat);

const carte = (): CarteEcrite => ({
  id: 'test-tank-carte',
  label: 'Route de Nuln (test)',
  regions: [{ id: 'faubourg', label: 'Vieux faubourg', milieux: ['ruines'], provenanceDesMilieux: { maison: 'fixture du scénario' } }],
  places: [
    { id: 'p-arsenal', label: 'Arsenal de Nuln', pos: { x: 20, y: 70 }, scene: { id: 'test-tank-arsenal' } },
    { id: 'p-bourg', label: 'Steinbruck', pos: { x: 60, y: 45 }, scene: { id: 'test-tank-bourg' } },
    { id: 'p-ruines', label: 'Vieux faubourg', pos: { x: 80, y: 25 }, scene: { id: 'test-tank-ruines' } },
  ],
  routes: [
    {
      id: 'r-route', a: { id: 'p-arsenal' }, b: { id: 'p-bourg' }, points: [{ x: 31, y: 66 }, { x: 40, y: 55 }, { x: 51, y: 50 }], km: 60, modes: ['pied'], perilDie: 0,
      provenances: { perilDie: { maison: 'seule l’embuscade écrite du scénario' } },
      perils: [{ label: 'Des brigands barrent la route.', chance: 100, effects: [{ type: 'transition', scene: { id: 'test-tank-embuscade' } }] }],
    },
    {
      id: 'r-ruines', a: { id: 'p-bourg' }, b: { id: 'p-ruines' }, km: 12, modes: ['pied'], horsPiste: true, region: { id: 'faubourg' }, perilDie: 0,
      provenances: { perilDie: { maison: 'traversée sans péripétie du scénario' } },
    },
  ],
});

export const scenario: TestScenario = {
  id: 'voyage-en-tank',
  order: 7,
  category: 'survie',
  icon: 'scenario/voyage',
  title: 'Voyage en tank',
  tests:
    'Tank à vapeur reçu à l’arsenal, rythmes de la carte et leur Test de Métier (Ingénieur), incidents de la chaudière gardés ' +
    'jusque dans l’embuscade, équipage à ses postes, ruines traversées hors route sans ralentir.',
  partyNote: 'Soldat (conduite) · Apothicaire (chaudière) · Répurgateur et Chasseur (pièces)',
  construire: (idNeuf, cat) => ({
    party: equipage(idNeuf, cat), scene: arsenal(cat), extraScenes: [bourg(cat), ruines(cat), embuscade(cat)], worldMap: carteEcrite(carte()),
  }),
};
