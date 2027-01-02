import { groupeDeScenario } from './_heros';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import type { FlowDeScene } from '../../data/schemas/defs-scenes/effets';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

const dire = (desc: string): FlowDeScene => flowFromEffects([{ type: 'journal', desc }, { type: 'endDialogue' }]);

const construireRive = (cat: Catalogue): Scene => buildScene({
  id: 'test-naiade-capricieuse',
  label: 'La rive de la naïade',
  desc: 'Arène de test.',
  size: [9, 6],
  terrain: 'herbe',
  heroStart: [3, 3],
  startMessage: { texte: 'Une naïade garde le gué. Parlez-lui : avant chaque Test de Charme, un dé dit son humeur, et le DR du Test en change. ' +
    'Un seul la flatte, chacun la salue, ou l’un de vous la fait céder contre son Calme.' },
  entities: [
    { id: 'naiade', kind: 'personnage', creature: { id: 'naiade' }, label: 'La naïade', pos: { x: 4, y: 3 }, facing: 'O', dialogueId: { id: 'dlg-naiade' } },
  ],
  dialogues: [{
    id: 'dlg-naiade',
    start: { id: 'accueil' },
    nodes: [{
      id: 'accueil',
      desc: '« Ma rivière est douce ce matin. Ou peut-être pas. Que voulez-vous ? »',
      choix: [
        { id: 'flatter', label: 'Louer la beauté de sa rivière.', flow: {
          kind: 'test',
          test: { skill: { id: 'charme' }, difficulty: 'intermediaire', stake: { authored: 'Plaire à la naïade : sinon elle se détourne.' } },
          reussite: dire('La naïade rit, et l’eau rit avec elle.'),
          echec: dire('La naïade se détourne, et l’eau se trouble.'),
        } },
        { id: 'saluer', label: 'La saluer chacun à son tour.', flow: {
          kind: 'test',
          test: { skill: { id: 'charme' }, difficulty: 'intermediaire', chacun: 'tous', stake: { authored: 'Ne froisser la naïade par aucun salut : un seul manqué la vexe.' } },
          reussite: dire('La naïade rend son salut à chacun de vous.'),
          echec: dire('Un salut de travers, et la naïade siffle entre ses dents.'),
        } },
        { id: 'ceder', label: 'La presser d’ouvrir le gué.', flow: {
          kind: 'test',
          test: {
            skill: { id: 'charme' }, difficulty: 'intermediaire', stake: { authored: 'Faire céder la naïade : sinon le gué reste fermé.' },
            opposed: { attacker: 'force-mentale', attackerSkill: { id: 'calme' }, adversaire: { id: 'naiade' } },
          },
          reussite: dire('La naïade soupire, et l’eau baisse sur le gué.'),
          echec: dire('La naïade secoue la tête, et l’eau monte sur le gué.'),
        } },
        { id: 'partir', label: 'La laisser à sa rivière.' },
      ],
    }],
  }],
}, cat);

export const scenario: TestScenario = {
  id: 'naiade-capricieuse',
  order: 78,
  category: 'scenarios',
  icon: 'navigation/campagne',
  title: 'La naïade capricieuse',
  tests: 'L’humeur d’une créature capricieuse se tire au d10 avant chaque Test de Sociabilité mené avec elle, et change le DR du jet : ' +
    'un dé pour un Test simple, un dé par héros quand chacun fait le sien, un dé avant un Test opposé.',
  partyNote: 'Soldat · Voleur',
  construire: (idNeuf, cat) => ({
    party: groupeDeScenario(idNeuf, ['soldat', 'voleur'], cat),
    scene: construireRive(cat),
  }),
};
