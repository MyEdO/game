import { describe, it, expect } from 'vitest';
import { prixDuCouchage } from './restFlow';
import { couchagesDuType, placeServices, type MapPlace, type MarcheDAuteur } from './worldMap';
import { refusAQuai } from './portFlow';
import { t } from '../i18n';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuBanc } from './banc.testkit';
import { toBrass, priceToMoney } from '../engine/money';
import { emptyScene } from './monde/scene';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { etatInitialDuJeu } from './etat';
import { avecLaPosition } from './compagnies';

/**
 * SERVICES D'UN LIEU (#343) : composition des services d'un lieu, porte d'entrée au port, et convergence des prix
 * d'auberge sur le catalogue (`prixDuCouchage` lit trappings.json — source unique partagée avec `restCost`,
 * cf. rest-lodging-price-source.test).
 */

const CAT = catalogueDeTest(livreDe(catalogueDuBanc()));
const market: MarcheDAuteur = { produits: ['commerce-terre'] };

const place = (over: Partial<MapPlace> = {}): MapPlace => ({
  id: lieuDeTest('bogenhafen'), label: 'Bögenhafen', pos: { x: 40, y: 30 }, scene: { id: 'sc-bogen' }, ...over,
});

const townPlace = (): MapPlace => place({
  port: { taille: 4, richesse: 3, production: ['commerce-mer'] } as MapPlace['port'],
  market,
  services: [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' }, rest: { quality: 'grande' } }],
});

describe('placeServices — composition des services d’un lieu au hub (#343)', () => {
  it('liste port, marché puis auberge, chacun porteur de sa donnée référencée', () => {
    const list = placeServices(townPlace(), undefined, CAT);
    expect(list.map((s) => s.id)).toEqual(['port', 'marche', 'auberge']);
    expect(list.find((s) => s.id === 'port')!.category).toBe('port');
    expect(list.find((s) => s.id === 'marche')!.market, 'le marché à la Taille et à la Richesse du port (MSRC 13 l.44-60)').toEqual({ ...market, taille: 4, richesse: 3 });
    const auberge = list.find((s) => s.id === 'auberge')!;
    expect(auberge.category).toBe('auberge');
    expect(auberge.rest).toEqual({ places: { auberge: true }, quality: 'grande', couchages: couchagesDuType('auberge', CAT) });
  });

  it('l’auberge dérivée de la scène porte ses couchages d’auberge (#5149)', () => {
    const scene = emptyScene('sc-bogen', 4, 4, CAT);
    scene.rest = { auberge: true, couchages: [{ id: 'repas', prix: { brass: 0 }, source: { book: 'livre-de-base', page: 302 } }] };
    expect(placeServices(place(), scene, CAT).find((s) => s.id === 'auberge')?.rest?.couchages).toEqual(scene.rest.couchages);
  });

  it('l’auberge dérivée d’une zone de repos porte la qualité de la zone (#5149)', () => {
    const scene = emptyScene('sc-bogen', 4, 4, CAT);
    scene.restZones = [{ rect: { x: 0, y: 0, w: 2, h: 2 }, places: { auberge: true }, quality: 'grande' }];
    expect(placeServices(place(), scene, CAT).find((s) => s.id === 'auberge')?.rest?.quality).toBe('grande');
  });

  it('l’établissement résolu porte sa scène, l’unique lien établissement → scène (MyEdO/game#5474)', () => {
    const lieu = place({ services: [
      { id: etablissementDeTest('auberge'), kind: { id: 'auberge' }, scene: { id: 'sc-auberge' } },
      { id: etablissementDeTest('annexe'), kind: { id: 'auberge' } },
    ] });
    expect(placeServices(lieu, undefined, CAT).map((s) => [s.id, s.scene])).toEqual([['auberge', { id: 'sc-auberge' }], ['annexe', undefined]]);
  });

  it('lieu sans service ni offre : liste vide (le hub n’a alors rien à ouvrir)', () => {
    expect(placeServices(place(), undefined, CAT)).toEqual([]);
  });
});

describe('refusAQuai — le navire de campagne à quai au lieu du groupe (#4214)', () => {
  const carte = { id: 'm', label: 'Mer', places: [{ id: 'S', label: 'Salzenmund', pos: { x: 0, y: 0 } }, { id: 'D', label: 'Dietershafen', pos: { x: 1, y: 0 } }], routes: [] } as never;
  const initial = etatInitialDuJeu();
  const enD = { ...initial, ...avecLaPosition(initial, { lieu: lieuDeTest('D') }), worldMap: carte };
  it('sans navire de campagne : refus nommé', () => {
    expect(refusAQuai({ ...enD, vessel: null })).toBe(t('port.sansNavire'));
  });
  it('navire à quai au lieu du groupe : aucun refus', () => {
    expect(refusAQuai({ ...enD, vessel: { vehicleId: 'barge-fluviale', escale: 'D' } as never })).toBeNull();
  });
  it.each([['à quai ailleurs', 'S'], ['en mer', undefined]])('navire %s : refus nommé', (_cas, escale) => {
    expect(refusAQuai({ ...enD, vessel: { vehicleId: 'barge-fluviale', escale } as never })).toBe(t('port.pasAQuai'));
  });
});

describe('prixDuCouchage — prix d’auberge lus au catalogue trappings (source unique, LDB 66 l.12-16)', () => {
  it('chambre privée == trapping "chambre-privee-nuit"', () => {
    expect(toBrass(prixDuCouchage({ id: 'chambre' }, 'normale', undefined, CAT))).toBe(toBrass(priceToMoney(entreeDe('trappings', 'chambre-privee-nuit', CAT)!.price)));
  });
  it('chambre commune == trapping "chambre-commune-nuit"', () => {
    expect(toBrass(prixDuCouchage({ id: 'commune' }, 'normale', undefined, CAT))).toBe(toBrass(priceToMoney(entreeDe('trappings', 'chambre-commune-nuit', CAT)!.price)));
  });
  it('repas == trapping "repas-auberge"', () => {
    expect(toBrass(prixDuCouchage({ id: 'repas' }, 'normale', undefined, CAT))).toBe(toBrass(priceToMoney(entreeDe('trappings', 'repas-auberge', CAT)!.price)));
  });
});
