import { groupeDeScenario } from './_heros';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { Scene } from '../../noyau/monde/scene';
import type { TestScenario } from './_shared';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/**
 * « Trois camps » (MyEdO/game#5210 ; MyEdO/game#5275) : le groupe et les hommes du péage tiennent la route contre des gobelins.
 * Au premier Round qui s'ouvre quand le péage a perdu la moitié des siens, il rompt l'alliance et se bat seul contre tous.
 * Prose de FIXTURE (test-scenario dev, pas du contenu de campagne livré).
 */
const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-trois-camps',
  label: 'Trois camps',
  desc: 'Arène de test.',
  size: [16, 10],
  terrain: 'route',
  heroStart: [2, 7],
  startMessage: { texte: 'Les hommes du péage vous ont rejoints contre les gobelins. Leur chef compte déjà ses pertes.' },
  encounters: [
    {
      id: 'enc-peage',
      enemies: [
        { creature: { id: 'gobelin' }, pos: { x: 12, y: 4 }, label: 'Gobelin' },
        { creature: { id: 'gobelin' }, pos: { x: 12, y: 5 }, label: 'Gobelin' },
        { creature: { id: 'gobelin' }, pos: { x: 12, y: 6 }, label: 'Gobelin' },
        { creature: { id: 'humain' }, pos: { x: 4, y: 2 }, camp: 'camp-3', label: 'Homme du péage' },
        { creature: { id: 'humain' }, pos: { x: 4, y: 3 }, camp: 'camp-3', label: 'Homme du péage' },
      ],
      camps: [{ camp: 'camp-3', label: 'le péage', avec: 'groupe' }],
      auRound: [{
        when: { kind: 'forceDuCamp', camp: 'camp-3', atOrBelowPercent: 50 },
        flow: flowFromEffects([
          { type: 'journal', desc: 'Le chef du péage crie à la trahison et se retourne contre tout le monde.' },
          { type: 'changerDeBloc', camp: 'camp-3' },
        ]),
      }],
    },
  ],
}, cat);

export const scenario: TestScenario = {
  id: 'trois-camps',
  order: 77,
  category: 'combat',
  icon: 'scenario/embuscade',
  title: 'Trois camps',
  tests:
    'Un combat à trois camps : les hommes du péage, alliés du groupe, ne se laissent pas viser ; au premier Round qui s’ouvre quand ils ' +
    'ont perdu la moitié des leurs, ils rompent l’alliance, le journal le dit, et chacun se bat contre les deux autres.',
  partyNote: 'Soldat · Répurgateur',
  construire: (idNeuf, cat) => ({ party: groupeDeScenario(idNeuf, ['soldat', 'repurgateur'], cat), scene: construireScene(cat) }),
  autoCombat: 'enc-peage',
};
