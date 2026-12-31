import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { currentMarket } from './landMarketFlow';
import { resolvePortRef, type MapPlace, type MarcheDAuteur } from './worldMap';
import { availabilityPct } from '../engine/landCargo';
import { mapPlaceSchema } from '../data/schemas/defs-scenes/worldmap';
import { navalPorts } from '../data';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';

/** La Taille d'un lieu a un porteur : son port, sinon le lieu ; le marché la lit. MSRC 40 l.43-49 */

const MARCHE: MarcheDAuteur = { produits: ['vivres'] };
const lieu = (over: Partial<MapPlace>): MapPlace => ({ id: lieuDeTest('l'), label: 'Lieu', pos: { x: 0, y: 0 }, scene: { id: 's' }, ...over });

/** Le marché que le jeu ouvre au lieu `place` où se tient le groupe (`currentMarket`). */
function marcheAuLieu(place: MapPlace) {
  const banc = ouvrirLeBanc();
  banc.setState({ worldMap: { id: 'w', label: 'W', places: [place], routes: [] }, ...avecLaPosition(banc.getState(), { lieu: place.id }) });
  return currentMarket(() => banc.getState())?.market;
}

/** Les chemins des refus que le schéma du lieu oppose à `place`. */
const refus = (place: unknown) => (parserSousCatalogue(mapPlaceSchema, place, catalogueDuProcessus()).error?.issues ?? []).map((i) => i.path.join('.'));

describe('Taille du lieu (MSRC 40 l.43-49)', () => {
  it('un lieu sans port à Taille 3 : son marché la reçoit (MSRC 40 l.23-25)', () => {
    const market = marcheAuLieu(lieu({ taille: 3, richesse: 2, market: MARCHE }));
    expect([market?.taille, market && availabilityPct(market)]).toEqual([3, 50]);
  });

  it('un lieu à port du catalogue : son marché lit la Taille du port', () => {
    const ref = navalPorts.find((p) => p.taille !== 3)!;
    const market = marcheAuLieu(lieu({ port: resolvePortRef({ navalPort: { id: ref.id } }), market: MARCHE }));
    expect([market?.taille, market && availabilityPct(market)]).toEqual([ref.taille, (ref.taille + ref.richesse) * 10]);
  });

  it('le schéma refuse la Taille posée avec un port, et un marché sans Taille', () => {
    const port = { navalPort: { id: navalPorts[0].id } };
    expect(refus(lieu({ taille: 3, port: port as MapPlace['port'] }))).toContain('taille');
    expect(refus(lieu({ market: MARCHE }))).toContain('market');
    expect(refus(lieu({ taille: 3, richesse: 2, market: MARCHE }))).toEqual([]);
    expect(refus(lieu({ port: port as MapPlace['port'], market: MARCHE }))).toEqual([]);
  });
});
