import { groupeDeScenario } from './_heros';
import { heroDeFiche, type FicheDeHeros } from '../../engine/heroDeFiche';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { FlowDeScene } from '../../data/schemas/defs-scenes/effets';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/** L'espion au Talent Discret, moins bon en Perception qu'en Discrétion. */
const ESPION = {
  speciesId: 'humains-reiklander',
  parcours: { carrieres: { espion: 1 } },
  id: 'espion-de-test',
  label: 'Espion',
  initiales: { 'capacite-de-combat': 31, 'capacite-de-tir': 29, force: 28, endurance: 30, initiative: 25, agilite: 38, dexterite: 32, intelligence: 33, 'force-mentale': 31, sociabilite: 35 },
  charAdvances: { agilite: 2, sociabilite: 2, 'force-mentale': 1 },
  skills: [{ id: 'discretion', spec: 'urbaine', advances: 10 }, { id: 'perception', advances: 5 }, { id: 'charme', advances: 5 }],
  talents: [{ id: 'discret', times: 1 }],
  trappings: [{ id: 'vetements', qte: 1 }, { id: 'bourse', qte: 1 }, { id: 'dague', qte: 1 }],
  spells: [],
  fate: 3,
  resilience: 2,
  motivation: 'connaissance',
  apparence: { sex: 'F' },
} satisfies FicheDeHeros;

const dire = (desc: string): FlowDeScene => flowFromEffects([{ type: 'journal', desc }, { type: 'endDialogue' }]);

/** La filature d'un homme : Perception et Discrétion au même dé, contre sa Discrétion s'il brouille ses pistes. LDB 09 l.190-192 */
const suivre = (stake: string, brouillees: boolean): FlowDeScene => ({
  kind: 'test',
  test: {
    skill: { id: 'perception' }, combined: { skill: { id: 'discretion', spec: 'urbaine' } }, contexte: 'filature', difficulty: 'intermediaire', stake: { authored: stake },
    ...(brouillees ? { opposed: { attacker: 'agilite', attackerSkill: { id: 'discretion', spec: 'urbaine' }, adversaire: { id: 'voleur' } } } : {}),
  },
  reussite: dire('Vous suivez l’homme jusqu’à sa porte, et il n’en sait rien.'),
  premiereSeule: dire('Vous ne lâchez pas l’homme, mais il s’est retourné : il sait qu’on le suit.'),
  secondeSeule: dire('L’homme ne vous a pas vus, mais la foule l’a avalé.'),
  echec: dire('L’homme vous a vus, et il a disparu.'),
});

const construireRue = (cat: Catalogue): Scene => buildScene({
  id: 'test-filature-dans-la-rue',
  label: 'La rue du marché',
  desc: 'Arène de test.',
  size: [9, 6],
  terrain: 'pave',
  heroStart: [3, 3],
  startMessage: { texte: 'Deux hommes quittent le marché. Parlez à la fleuriste, puis suivez l’un ou l’autre : un seul jet dit si vous gardez ' +
    'l’homme en vue et s’il vous remarque. L’espion jette sur sa meilleure Compétence.' },
  entities: [
    { id: 'fleuriste', kind: 'personnage', creature: { id: 'humain' }, label: 'La fleuriste', pos: { x: 4, y: 3 }, facing: 'O', dialogueId: { id: 'dlg-fleuriste' } },
  ],
  dialogues: [{
    id: 'dlg-fleuriste',
    start: { id: 'accueil' },
    nodes: [{
      id: 'accueil',
      desc: '« Ceux-là ? Le commis rentre chez lui. L’autre se retourne à chaque coin de rue. »',
      choix: [
        { id: 'commis', label: 'Suivre le commis qui rentre chez lui.', flow: suivre('Suivre le commis sans être vu : sinon il échappe, ou il vous remarque.', false) },
        { id: 'mefiant', label: 'Suivre l’homme qui brouille ses pistes.', flow: suivre('Suivre l’homme méfiant sans être vu : sinon il échappe, ou il vous remarque.', true) },
        { id: 'partir', label: 'Laisser les deux hommes partir.' },
      ],
    }],
  }],
}, cat);

export const scenario: TestScenario = {
  id: 'filature-dans-la-rue',
  order: 69,
  category: 'scenarios',
  icon: 'navigation/campagne',
  title: 'Filature dans la rue',
  tests: 'Un seul dé se lit sur la Perception et sur la Discrétion : suivre l’homme sans être vu, le suivre en étant repéré, ' +
    'le perdre sans être vu, ou tout manquer. Le second homme brouille ses pistes et s’oppose aux deux lectures. ' +
    'L’espion au Talent Discret jette un Test simple sur sa meilleure Compétence.',
  partyNote: 'Voleur · Espion',
  construire: (idNeuf, cat) => ({
    party: [...groupeDeScenario(idNeuf, ['voleur'], cat), heroDeFiche(ESPION, idNeuf, cat)],
    scene: construireRue(cat),
  }),
};
