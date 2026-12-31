import { poserLInventaire } from '../../engine/items/pose';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { t } from '../../i18n';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { Scene } from '../../noyau/monde/scene';
import { garanti } from '../../lib/garanti';
import { itemFromTrappingById } from '../../engine/items/gabarit';
import { addTalents, boostSkill, lanceuse } from './_casters';
import type { TestScenario } from './_shared';

/** Les Rituels d'un lieu : une pierre gardienne sur une ligne de force artificielle, et une idole inanimée. VDM 12 l.56-68, l.187-240 ; LSS 55 l.29-41 */
const construireScene = (cat: Catalogue): Scene => ({
  ...buildScene({
    id: 'test-pierres-gardiennes',
    label: 'La pierre gardienne',
    desc: 'Arène de test.',
    size: [14, 9],
    heroStart: [3, 4],
    startMessage: { texte:
      `Fiche de Morwen, onglet « ${t('ecran.statbloc.sorts')} » : « Créer une propriété de pierre gardienne », « Graver une pierre d’ogham » ou « Corrompre une pierre gardienne ». ` +
      'Parlez ensuite à Albrecht pour attendre une semaine : la magie de la pierre corrompue croupit. L’idole de Gork, au nord-est, dort encore.' },
    entities: [
      { id: 'pierre', kind: 'prop', decor: { id: 'menhir' }, label: 'Pierre gardienne', pos: { x: 6, y: 4 } },
      { id: 'idole', kind: 'prop', decor: { id: 'idole-chaos' }, label: 'Idole de Gork', pos: { x: 11, y: 1 } },
      { id: 'albrecht', kind: 'personnage', creature: { id: 'humain' }, label: 'Albrecht', pos: { x: 4, y: 3 }, appearance: { species: 'humains-reiklander' }, dialogueId: { id: 'dlg-albrecht' } },
    ],
    dialogues: [{
      id: 'dlg-albrecht',
      start: { id: 'accueil' },
      nodes: [{
        id: 'accueil',
        desc: '« Je garde le camp. Vous restez ? »',
        choix: [
          { id: 'semaine', label: 'Attendre une semaine au camp.', flow: flowFromEffects([{ type: 'endDialogue' }, { type: 'rest', lodging: 'auberge', jours: 7 }]) },
          { id: 'partir', label: 'Plus tard.', flow: flowFromEffects([{ type: 'endDialogue' }]) },
        ],
      }],
    }],
  }, cat),
  magie: { phenomena: [{ id: 'ligne-de-force-artificielle' }, { id: 'pierre-gardienne-attraction' }, { id: 'idole-de-gork', case: { x: 11, y: 1 } }] } as Scene['magie'],
});

export const scenario: TestScenario = {
  id: 'pierres-gardiennes',
  order: 67,
  category: 'magie',
  icon: 'scenario/magie-hors-combat',
  title: 'La pierre gardienne',
  tests: 'Rituels d’un lieu : donner une propriété à la pierre gardienne d’une ligne de force artificielle, graver une pierre d’ogham, corrompre la pierre et voir le lieu changer après une semaine.',
  partyNote: 'Morwen (nécromancienne, connaît les trois Rituels)',
  money: { gold: 20, silver: 0, brass: 0 },
  construire: (idNeuf, cat) => {
    const morwen = lanceuse(idNeuf, 'morwen', 'Morwen (Nécromancie)', 'necromancie', ['creer-une-propriete-de-pierre-gardienne', 'graver-une-pierre-d-ogham', 'corrompre-une-pierre-gardienne'], cat);
    boostSkill(morwen, { id: 'resistance' }, 'endurance', 30, cat);
    boostSkill(morwen, { id: 'art', spec: 'gravure' }, 'dexterite', 60, cat);
    addTalents(morwen, [{ id: 'lire-ecrire' }], cat);
    poserLInventaire(morwen, [...morwen.items ?? [], garanti(itemFromTrappingById('bloc-de-granite', idNeuf, undefined, undefined, cat), 'bloc-de-granite', 'objet')]);
    return { party: [morwen], scene: construireScene(cat) };
  },
};
