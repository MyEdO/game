import { groupeDeScenario } from './_heros';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { Scene } from '../../noyau/monde/scene';
import type { TestScenario } from './_shared';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/**
 * « Renforts » (MyEdO/game#5211) : deux gobelins barrent la route. Un pas du groupe à l'est de la corde d'alarme (x = 5) fait
 * entrer un troisième gobelin ; au Round 2, un garde de la route entre du côté du groupe. Prose de FIXTURE (test-scenario
 * dev, pas du contenu de campagne livré).
 */
const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-renforts',
  label: 'Renforts',
  desc: 'Arène de test.',
  size: [14, 8],
  terrain: 'route',
  heroStart: [2, 4],
  startMessage: { texte: 'Deux gobelins barrent la route. Devant eux, une corde est tendue au ras du sol.' },
  triggers: [
    {
      id: 'corde',
      rect: { x: 5, y: 0, w: 1, h: 8 },
      once: true,
      camp: 'groupe',
      flow: flowFromEffects([
        { type: 'journal', desc: 'La corde fait sonner une cloche : un gobelin accourt.' },
        { type: 'startCombat', encounter: { id: 'enc-alarme' } },
      ]),
    },
  ],
  encounters: [
    {
      id: 'enc-guet',
      enemies: [
        { creature: { id: 'gobelin' }, pos: { x: 8, y: 3 }, label: 'Gobelin du guet' },
        { creature: { id: 'gobelin' }, pos: { x: 8, y: 5 }, label: 'Gobelin du guet' },
      ],
      auRound: [{ round: 2, flow: flowFromEffects([{ type: 'startCombat', encounter: { id: 'enc-garde' } }]) }],
    },
    { id: 'enc-alarme', hidden: true, enemies: [{ creature: { id: 'gobelin' }, pos: { x: 12, y: 4 }, label: 'Gobelin de l’alarme' }] },
    { id: 'enc-garde', hidden: true, enemies: [{ creature: { id: 'humain' }, pos: { x: 0, y: 4 }, camp: 'groupe', ai: true, label: 'Berchtold Krudenwalder' }] },
  ],
}, cat);

export const scenario: TestScenario = {
  id: 'renforts',
  order: 76,
  category: 'combat',
  icon: 'scenario/embuscade',
  title: 'Renforts',
  tests:
    'Déclencheurs en combat : le pas d’un héros au-delà de la corde (zone au camp du groupe) fait entrer un gobelin, et le ' +
    'Round 2 un allié ; chacun prend son rang d’Initiative et agit au Round suivant ou dans le sien.',
  partyNote: 'Soldat · Répurgateur',
  construire: (idNeuf, cat) => ({ party: groupeDeScenario(idNeuf, 'soldat', 'repurgateur'), scene: construireScene(cat) }),
  autoCombat: 'enc-guet',
};
