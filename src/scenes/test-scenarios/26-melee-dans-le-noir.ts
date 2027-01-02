import { groupeDeScenario } from './_heros';
import { buildScene } from '../../noyau/mapSpec';
import type { Scene } from '../../noyau/monde/scene';
import type { TestScenario } from './_shared';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/**
 * « Mêlée dans le noir » (#4028) : deux héros sans Vision nocturne ni lampe, au contact de deux gobelins dans une scène
 * en ténèbres, sans aucune lumière. Les deux camps sont au noir : la Vision nocturne des gobelins demande au moins une
 * faible lumière (LDB 11 l.176 ; CRB 021 l.432), et ils ne voient rien. Le groupe ne voit que ses propres cases et vise
 * les gobelins par leur case ; un gobelin frappe l'adversaire avec qui il est Engagé. Chaque attaque porte la rangée du
 * noir (LDB 14 l.79 ; CRB 024 l.31). Prose de FIXTURE (test-scenario dev, pas du contenu de campagne livré).
 */
const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-melee-dans-le-noir',
  label: 'Mêlée dans le noir',
  desc: 'Arène de test.',
  size: [10, 8],
  terrain: 'pierre',
  ambientLight: 'tenebres',
  heroStart: [3, 3],
  startMessage: { texte: 'La dernière chandelle s’éteint. Tout près, dans le noir, quelque chose ricane.' },
  encounters: [
    {
      id: 'enc-noir',
      enemies: [
        { creature: { id: 'gobelin' }, pos: { x: 3, y: 3 }, label: 'Gobelin' },
        { creature: { id: 'gobelin' }, pos: { x: 3, y: 4 }, label: 'Gobelin' },
      ],
    },
  ],
}, cat);

export const scenario: TestScenario = {
  id: 'melee-dans-le-noir',
  order: 30,
  category: 'combat',
  icon: 'scenario/embuscade',
  title: 'Mêlée dans le noir',
  tests:
    'La vision du groupe en combat : dans les ténèbres, les gobelins au contact sont hors de vue (ni corps, ni nom, ni ' +
    'rang) mais restent des cibles cliquables par leur case, et leur attaque ouvre une Défense qui ne nomme pas l’attaquant.',
  partyNote: 'Prêtre · Répurgateur (sans Vision nocturne ni lampe)',
  construire: (idNeuf, cat) => ({ party: groupeDeScenario(idNeuf, ['pretre', 'repurgateur'], cat), scene: construireScene(cat) }),
  autoCombat: 'enc-noir',
};
