import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc } from './banc.testkit';
import { currentMarket } from './landMarketFlow';
import { type MapPlace, type MarcheDAuteur } from './worldMap';
import { richesseEcrite } from '../engine/croissances';
import { availabilityPct, rollCargoQuantity, sellOfferPct } from '../engine/landCargo';
import { offerPricePct, rollCargoAvailability, type PortProfile } from '../engine/seaVoyage';
import { mapPlaceSchema } from '../data/schemas/defs-scenes/worldmap';
import { auxDes, desEnSuite } from '../engine/dice.testkit';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';

/** La Richesse d'un lieu a un porteur : son port, sinon le lieu ; le marché la lit. MSRC 13 l.52-60 */

const MARCHE: MarcheDAuteur = { produits: ['vivres'] };
const PORT: PortProfile = { taille: 2, richesse: 5, production: ['commerce-mer'], surplus: { 'bois-mer': 1 }, demande: { 'bois-mer': 1 } };
const lieu = (over: Partial<MapPlace>): MapPlace => ({ id: lieuDeTest('l'), label: 'Lieu', pos: { x: 0, y: 0 }, scene: { id: 's' }, ...over });

/** Le marché que le jeu ouvre au lieu `place` où se tient le groupe (`currentMarket`). */
function marcheAuLieu(place: MapPlace) {
  const banc = ouvrirLeBanc();
  banc.setState({ worldMap: { id: 'w', label: 'W', places: [place], routes: [] }, ...avecLaPosition(banc.getState(), { lieu: place.id }) });
  return currentMarket(() => banc.getState())?.market;
}

/** Les chemins des refus que le schéma du lieu oppose à `place`. */
const refus = (place: unknown) => (parserSousCatalogue(mapPlaceSchema, place, catalogueDuProcessus()).error?.issues ?? []).map((i) => i.path.join('.'));

describe('Richesse du lieu (MSRC 13 l.52-60)', () => {
  it('Dorchen, Taille 2 et Richesse 2 sans port : son marché reçoit l’une et l’autre (MSRC 13 l.26, l.38)', () => {
    const market = marcheAuLieu(lieu({ taille: 2, richesse: 2, market: MARCHE }))!;
    expect([market.richesse, availabilityPct(market), rollCargoQuantity(market, auxDes(desEnSuite([36]))).enc]).toEqual([2, 40, 160]);
  });

  it('la Mise à prix suit la Richesse du lieu, une ligne par indice (MSRC 13 l.150-156)', () => {
    const offres = [1, 2, 3, 4, 5].map((richesse) => sellOfferPct(marcheAuLieu(lieu({ taille: 2, richesse, market: MARCHE }))!));
    expect(new Set(offres).size).toBe(5);
  });

  it('un lieu à port tient sa Richesse de son port, que lisent le marché et le commerce maritime (MDG 15 l.325, l.378)', () => {
    const place = lieu({ port: PORT, market: MARCHE });
    const market = marcheAuLieu(place)!;
    expect([richesseEcrite(place), market.richesse, availabilityPct(market)]).toEqual([5, 5, 70]);
    expect(rollCargoAvailability(place.port!, 'bois-mer', auxDes(desEnSuite([4]))).enc, '(Taille 2 + Richesse 5 + Surplus 1) × 4 × 10').toBe(320);
    const prixDOffre = (richesse: number) => offerPricePct(lieu({ port: { ...PORT, taille: 1, richesse, demande: {} } }).port!, 'bois-mer');
    expect([1, 2, 3].map(prixDOffre), 'Richesse + Taille 1 + Demande 0 : les bandes 2, 3 et 4').toEqual([...new Set([1, 2, 3].map(prixDOffre))]);
  });

  it('le schéma refuse la Richesse posée avec un port, et un marché sans Richesse ni port', () => {
    expect(refus(lieu({ richesse: 3, port: PORT }))).toEqual(['richesse']);
    expect(refus(lieu({ taille: 3, market: MARCHE }))).toEqual(['market']);
    expect(refus(lieu({ taille: 3, richesse: 3, market: MARCHE }))).toEqual([]);
    expect(refus(lieu({ port: PORT, market: MARCHE }))).toEqual([]);
  });
});
