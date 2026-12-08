import type { FabriqueDId } from '../../engine/fabriqueDId';
import { createHero } from '../../engine/character';
import type { Combatant } from '../../engine/types';
import { buildScene } from '../../noyau/mapSpec';
import { carteEcrite } from '../../noyau/worldMap';
import type { Scene } from '../../noyau/monde/scene';
import { especeDApparence } from '../../engine/authoringAppearance';
import { renforcerCompetence, type TestScenario } from './_shared';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/**
 * « Colonie de Lustrie » (MyEdO/game#5480) : une colonie d'auteur au Nouveau Monde, le groupe sur place, l'interlude
 * ouvert au lancement. Ses établissements bâtis ouvrent les Activités de la colonie : Déforestation et Construction
 * (croissance `colonie`), Communion avec les Anciens (Monument), Divertir les colons (Lieu de divertissement),
 * Construction navale (Port), Rationnement (Ferme), Financer une expédition (Capitole). Une Ferme par structure
 * nourrie, toutes en fonction. Lustria 86 l.24-30, l.64 ; Lustria 88 l.9, l.15-87
 */
const SCENE = 'test-colonie-de-lustrie';

function groupe(idNeuf: FabriqueDId, cat: Catalogue): Combatant[] {
  const conteuse = createHero({ idNeuf, speciesId: 'humains-reiklander', careerId: 'saltimbanque', label: 'Liesel (conteuse)', motivation: 'Test', seed: 5480, id: 'liesel' });
  renforcerCompetence(conteuse, 'divertissement', 10, 'chant', cat);
  conteuse.appearance = { species: especeDApparence('humains-reiklander'), sex: 'F' };
  const pretre = createHero({ idNeuf, speciesId: 'humains-reiklander', careerId: 'pretre', label: 'Anselm (prêtre)', motivation: 'Test', seed: 5481, id: 'anselm' });
  pretre.appearance = { species: especeDApparence('humains-reiklander'), sex: 'M' };
  return [conteuse, pretre];
}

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
  partyNote: 'Liesel (conteuse, Divertissement) · Anselm (prêtre, Prière)',
  money: { gold: 30, silver: 0, brass: 0 },
  interludeWeeks: 1,
  construire: (idNeuf, cat) => ({
    party: groupe(idNeuf, cat),
    scene: construireScene(cat),
    worldMap: carteEcrite({
      id: 'test-colonie-carte',
      label: 'Carte de la colonie',
      regions: [{ id: 'lustrie', label: 'Lustrie', nouveauMonde: true }],
      places: [{
        id: 'colonie-de-lustrie', label: 'Colonie', pos: { x: 50, y: 50 }, scene: { id: SCENE }, region: { id: 'lustrie' },
        croissance: { id: 'colonie' },
        services: [
          ferme(1), ferme(2), ferme(3), ferme(4),
          { id: 'monument', kind: { id: 'monument' }, niveau: 1, benediction: { id: 'benediction-de-protection' } },
          { id: 'lieu-de-divertissement', kind: { id: 'lieu-de-divertissement' }, niveau: 1 },
          { id: 'port', kind: { id: 'port-de-colonie' }, niveau: 1 },
          { id: 'capitole', kind: { id: 'capitole' }, niveau: 1 },
        ],
      }],
      routes: [],
    }),
  }),
};
