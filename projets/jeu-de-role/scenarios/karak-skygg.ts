/**
 * « Karak Skygg » : la forteresse naine que tiennent les skavens, ses rencontres, le bluff, la fuite, et les renforts que chaque
 * Round de combat peut attirer. LRC 093 l.15-61 ; MyEdO/game#6595
 *
 * Valeurs d'adaptation : quatre salles en enfilade, une rencontre à chacune ; Griffe-Kassée attend le groupe à l'entrée.
 */
import { flowFromEffects, type Catalogue, type Scene } from '../../../src/noyau';
import { groupeDeScenario } from '../../../src/scenes/test-scenarios/_heros';
import type { TestScenario } from '../../../src/scenes/test-scenarios/_shared';
import { construireGaleries, tirage } from './_galeries';

const TABLE = { id: 'rencontres-dans-karak-skygg' } as const;
const PLAN = [
  '############################',
  '#......#......#......#.....#',
  '#......#......#......#.....#',
  '#..........................#',
  '#..........................#',
  '#......#......#......#.....#',
  '#......#......#......#.....#',
  '############################',
];

const construireScene = (cat: Catalogue): Scene => construireGaleries({
  id: 'karak-skygg', label: 'Karak Skygg', size: [28, 8], heroStart: [2, 3],
  legend: { '#': 'mur', '.': 'dalle' }, plan: PLAN,
  startMessage: { texte: 'Les halles des nains résonnent du bruit des marteaux et des couinements. Des milliers de skavens travaillent ici, et nul ne connaît tout le monde.' },
  entities: [
    { id: 'griffe-kassee', kind: 'personnage', creature: { id: 'griffe-kassee' }, label: 'Griffe-Kassée', pos: { x: 3, y: 1 }, facing: 'S', dialogueId: { id: 'dlg-griffe-kassee' } },
    { id: 'statue', kind: 'prop', decor: { id: 'statue-d-ancetre-nain' }, pos: { x: 9, y: 1 } },
    { id: 'enclume', kind: 'prop', decor: { id: 'enclume' }, pos: { x: 12, y: 6 } },
    { id: 'gravats', kind: 'prop', decor: { id: 'gravats' }, pos: { x: 16, y: 1 } },
    { id: 'cage', kind: 'prop', decor: { id: 'cage' }, pos: { x: 25, y: 6 } },
  ],
  passages: [7, 14, 21, 24],
  rencontre: tirage(TABLE),
  bouts: { ouest: [2, 5], est: [25, 3] },
  // LRC 093 l.55
  bande: { auRound: [{ round: 1, chaqueRound: true, flow: tirage(TABLE, 15) }] },
  dialogues: [{
    id: 'dlg-griffe-kassee', start: { id: 'accueil' },
    nodes: [{
      id: 'accueil', desc: 'Un skaven au poil huileux ajuste ses lunettes et baisse la voix. « Les sans-poils marchent-marchent où il ne faut pas. Moi, je sais des passages. Moi, je peux aider-aider. »',
      choix: [
        { id: 'conseil', label: '« Comment passer inaperçus ? »', next: { id: 'conseil' } },
        { id: 'partir', label: '« Pas maintenant. »', flow: flowFromEffects([{ type: 'endDialogue' }]) },
      ],
    }, {
      id: 'conseil', desc: '« Baisser la tête. Porter quelque chose. Si on demande, dire oui-oui, c’est pour le grand projet. Et ne pas se battre longtemps : le bruit attire. »',
      choix: [{ id: 'retour', label: '« Compris. »', next: { id: 'accueil' } }],
    }],
  }],
}, cat);

export const scenario: TestScenario = {
  id: 'karak-skygg',
  order: 47,
  category: 'scenarios',
  icon: 'scenario/embuscade',
  title: 'Karak Skygg',
  tests:
    'Quatre salles d’une forteresse aux mains des skavens, chacune un tirage de la table du livre : passer inaperçu, bluffer, se fondre '
    + 'dans la foule ou se battre ; en combat, 15 % par Round qu’une nouvelle bande tombe sur le groupe.',
  partyNote: 'Voleur · Tueur nain · Soldat · Prêtre',
  construire: (idNeuf, cat) => ({ party: groupeDeScenario(idNeuf, 'voleur', 'tueur', 'soldat', 'pretre'), scene: construireScene(cat) }),
};
