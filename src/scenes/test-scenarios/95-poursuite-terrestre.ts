import { tousLesHerosDeScenario } from './_heros';
import { buildScene } from '../../noyau/mapSpec';
import { flowFromEffects } from '../../noyau/monde/flow';
import type { TestScenario } from './_shared';
import type { Scene } from '../../noyau/monde/scene';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/**
 * POURSUITE TERRESTRE JOUABLE (#95, LDB 15 l.88-108) : le groupe fuit trois brigands sur un chemin
 * découvert. Le trigger d'entrée pose l'Effet `startPursuit` (noyau/pursuitFlow ouvre la boucle de
 * manches, cascade influençable `purpose:'pursuite'`) dès le premier pas. Rattrapé (Distance ≤ 0),
 * la fuite se dénoue en COMBAT (`enc-rattrapage`, mêmes brigands) ; semé, elle se dénoue au récit.
 */
const construireScene = (cat: Catalogue): Scene => buildScene({
  id: 'test-poursuite-terrestre',
  label: 'Chemin de crête — poursuite',
  desc: 'Chemin découvert entre deux talus, aucun couvert avant la lisière au loin.',
  size: [18, 10],
  terrain: 'herbe',
  heroStart: [2, 5],
  startMessage:
    { texte: 'Des cris dans votre dos — trois silhouettes armées surgissent du talus et se lancent à vos ' +
    'trousses. Fuyez !' },
  // Bande franchie au premier pas (comme la clairière d'Ulric) : ouvre la poursuite sans délai.
  triggers: [
    {
      id: 'depart-poursuite',
      rect: { x: 3, y: 0, w: 1, h: 10 },
      once: true,
      flow: flowFromEffects([
        {
          type: 'startPursuit',
          partyRole: 'fleeing',
          distance: 4,
          skill: { id: 'athletisme' },
          foes: [
            { id: 'humain' },
            { id: 'humain' },
            { id: 'humain' },
          ],
          encounter: { id: 'enc-rattrapage' },
        },
      ]),
    },
  ],
  // Secours si rattrapés (Distance ≤ 0, LDB 15 l.94) — mêmes brigands, cachés tant que la fuite tient.
  encounters: [
    {
      id: 'enc-rattrapage',
      hidden: true,
      enemies: [
        { creature: { id: 'humain' }, pos: { x: 1, y: 4 }, label: 'Brigand' },
        { creature: { id: 'humain' }, pos: { x: 1, y: 6 }, label: 'Brigand' },
        { creature: { id: 'humain' }, pos: { x: 0, y: 5 }, label: 'Brigand meneur' },
      ],
    },
  ],
}, cat);

export const scenario: TestScenario = {
  id: 'poursuite-terrestre',
  order: 3,
  category: 'combat',
  icon: 'scenario/voyage',
  title: 'Poursuite terrestre',
  tests:
    // LDB 15 l.88-108
    "L'Effet `startPursuit` (#95) ouvre la boucle de manches JOUABLE (cascade " +
    "influençable purpose:'pursuite', UNE bande par manche — une rangée par coureur) dès l'entrée ; rattrapage " +
    '(Distance ≤ 0) bascule en combat contre les mêmes brigands, évasion (Distance ≥ 10) se dénoue au récit.',
  partyNote: 'Groupe fixe (pré-tirés)',
  construire: (idNeuf, cat) => ({ party: tousLesHerosDeScenario(idNeuf, cat), scene: construireScene(cat) }),
};
