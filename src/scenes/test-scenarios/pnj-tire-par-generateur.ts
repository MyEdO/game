import { groupeDeScenario } from './_heros';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/**
 * « PNJ tiré par un générateur » (MyEdO/game#7489) : le dialogue d'un voyageur sans carrière joue l'Effet `engendrer` sur
 * lui-même, puis l'écrit au journal, une fois sa dernière étape tirée ; un autre choix lui demande du travail, une affaire
 * tirée au sort.
 */
const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-pnj-tire-par-generateur',
  label: 'Relais du Hasard',
  desc: 'Arène de test.',
  size: [10, 7],
  terrain: 'herbe',
  heroStart: [3, 3],
  startMessage: { texte: 'Un voyageur emmitouflé attend au relais. Demandez-lui qui il est.' },
  entities: [
    { id: 'voyageur', kind: 'personnage', creature: { id: 'humain' }, pos: { x: 5, y: 3 }, facing: 'O', dialogueId: { id: 'dlg-voyageur' } },
  ],
  dialogues: [{
    id: 'dlg-voyageur',
    start: { id: 'accueil' },
    nodes: [{
      id: 'accueil',
      desc: 'Je suis qui le sort voudra.',
      choix: [
        { id: 'tirer', label: 'Qui êtes-vous ?', flow: flowFromEffects([
          { type: 'engendrer', generateur: { id: 'pnj-de-l-empire' }, entityId: { id: 'voyageur' } },
          { type: 'journal', desc: 'Le voyageur ôte sa capuche.' },
        ]) },
        { id: 'emploi', label: 'Auriez-vous du travail ?', flow: flowFromEffects([{ type: 'engendrer', generateur: { id: 'emploi' } }]) },
        { id: 'partir', label: 'Bonne route.' },
      ],
    }],
  }],
}, cat);

export const scenario: TestScenario = {
  id: 'pnj-tire-par-generateur',
  order: 66,
  category: 'scenarios',
  icon: 'navigation/des',
  title: 'PNJ tiré par un générateur',
  tests: 'Demander au voyageur qui il est joue l’Effet `engendrer` : espèce, carrière, Niveau, sexe et caractère se tirent un à un à la ' +
    'porte des jets, le voyageur devient le PNJ tiré, son trait et sa manie sur sa fiche, et la suite du dialogue ne se dit qu’après la dernière étape. ' +
    'Lui demander du travail tire un emploi, posé en objectif.',
  partyNote: 'Soldat · Chasseur',
  construire: (idNeuf, cat) => ({ party: groupeDeScenario(idNeuf, ['soldat', 'chasseur'], cat), scene: construireScene(cat) }),
};
