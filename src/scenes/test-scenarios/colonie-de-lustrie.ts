import { buildScene } from '../../noyau/mapSpec';
import { carteEcrite } from '../../noyau/worldMap';
import type { Scene } from '../../noyau/monde/scene';
import { groupeDeScenario } from './_heros';
import type { TestScenario } from './_shared';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/**
 * « Colonie de Lustrie » (MyEdO/game#5480) : une colonie d'auteur au Nouveau Monde, le groupe sur place, l'interlude
 * ouvert au lancement. Ses établissements bâtis ouvrent les Activités de la colonie : Déforestation et Construction
 * (croissance `colonie`), Communion avec les Anciens (Monument), Divertir les colons (Lieu de divertissement),
 * Construction navale (Port), Rationnement (Ferme), Financer une expédition (Capitole). Une Ferme par structure
 * nourrie, toutes en fonction. Lustria 86 l.24-30, l.64 ; Lustria 88 l.9, l.15-87
 */
const SCENE = 'test-colonie-de-lustrie';


const construireScene = (cat: Catalogue): Scene => buildScene({
  id: SCENE,
  label: 'Colonie de Lustrie — le comptoir',
  desc: 'Arène de test.',
  size: [12, 8],
  heroStart: [3, 4],
}, cat);

const ferme = (n: number) => ({ id: `ferme-${n}`, kind: { id: 'ferme' }, niveau: 1 } as const);

export const scenario: TestScenario = {
  id: 'colonie-de-lustrie',
  order: 64,
  category: 'marche',
  icon: 'scenario/port',
  title: 'Colonie de Lustrie',
  tests: 'Interlude ouvert dans une colonie du Nouveau Monde : Déforestation, Construction, Communion avec les Anciens, Divertir les colons, Construction navale, Rationnement, Financer une expédition.',
  partyNote: 'Soldat (Musicien) · Prêtre (Prière)',
  money: { gold: 30, silver: 0, brass: 0 },
  interludeWeeks: 1,
  construire: (idNeuf, cat) => ({
    party: groupeDeScenario(idNeuf, ['soldat', 'pretre'], cat),
    scene: construireScene(cat),
    worldMap: carteEcrite({
      id: 'test-colonie-carte',
      label: 'Carte de la colonie',
      regions: [{
        id: 'lustrie', label: 'Lustrie', nouveauMonde: true,
        // Lustria 79 l.111, l.126
        maladiesALArrivee: ['brouillard-des-pensees'], provenanceDesMaladiesALArrivee: { source: { book: 'lustria', page: 187 } },
      }],
      places: [{
        id: 'colonie-de-lustrie', label: 'Colonie', pos: { x: 50, y: 50 }, scene: { id: SCENE }, region: { id: 'lustrie' },
        croissance: { id: 'colonie' },
        services: [
          ferme(1), ferme(2), ferme(3), ferme(4),
          // La divinité du Monument, celle du prêtre du groupe : valeur d'adaptation (#6733).
          { id: 'monument', kind: { id: 'monument' }, niveau: 1, benediction: { id: 'benediction-de-protection' }, dieu: { id: 'sigmar' } },
          { id: 'lieu-de-divertissement', kind: { id: 'lieu-de-divertissement' }, niveau: 1 },
          { id: 'port', kind: { id: 'port-de-colonie' }, niveau: 1 },
          { id: 'capitole', kind: { id: 'capitole' }, niveau: 1 },
        ],
      }],
      routes: [],
    }),
  }),
};
