import { describe, it, expect } from 'vitest';
import { prixDuCouchage } from './chambresDuRepos';
import { couchagesDuType, placeServices, type MapPlace, type MarcheDAuteur } from './worldMap';
import { refusAQuai } from './portFlow';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { NUIT_DU_BANC } from '../engine/reglesDuBanc.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE } from './monde/sceneCatalogue.testkit';
import { LIVRE_DES_SERVICES_DE_CARTE } from './worldMapCatalogue.testkit';
import { fromBrass, toBrass, priceToMoney } from '../engine/money';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { avecLaPosition } from './compagnies';
import { etatInitialDuJeu } from './etatInitial';
import { emptyScene } from './monde/sceneNeuve';

/**
 * SERVICES D'UN LIEU (#343) : composition des services d'un lieu, porte d'entrée au port, et convergence des prix
 * d'auberge sur le catalogue (`prixDuCouchage` lit trappings.json — source unique partagée avec `restCost`,
 * cf. rest-lodging-price-source.test).
 */

const CAT = catalogueDeTest({
  ...LIVRE_DES_SERVICES_DE_CARTE,
  'semences-de-scene.json': LIVRE_DE_SCENE['semences-de-scene.json'],
  'regles.json': [NUIT_DU_BANC],
  'trappings.json': ([
    ['chambre-privee-nuit', 47], ['chambre-commune-nuit', 19], ['repas-auberge', 11],
  ] as const).map(([id, brass]) => ({
    id, type: 'trappings', label: id, accord: 'masculin', categorie: 'trapping', subType: null, availability: 'commune',
    damage: null, qualities: [], price: fromBrass(brass), service: id !== 'repas-auberge',
    source: { book: 'registre-du-bourg', page: 15 },
  })),
});
const market: MarcheDAuteur = { produits: ['commerce-terre'] };

const place = (over: Partial<MapPlace> = {}): MapPlace => ({
  id: lieuDeTest('bourg-du-banc'), label: 'Bourg du Banc', pos: { x: 40, y: 30 }, scene: { id: 'sc-bogen' }, ...over,
});

const townPlace = (): MapPlace => place({
  port: { taille: 4, richesse: 3, production: ['commerce-mer'] } as MapPlace['port'],
  market,
  services: [{ id: etablissementDeTest('auberge'), kind: { id: 'auberge' }, rest: { qualiteDuRepos: 'grande' } }],
});

describe('placeServices — composition des services d’un lieu au hub (#343)', () => {
  it('liste port, marché puis auberge, chacun porteur de sa donnée référencée', () => {
    const list = placeServices(townPlace(), undefined, CAT);
    expect(list.map((s) => s.id)).toEqual(['port', 'marche', 'auberge']);
    expect(list.find((s) => s.id === 'port')!.category).toBe('port');
    expect(list.find((s) => s.id === 'marche')!.market, 'le marché d’auteur, référencé').toBe(market);
    const auberge = list.find((s) => s.id === 'auberge')!;
    expect(auberge.category).toBe('auberge');
    expect(auberge.rest).toEqual({ places: { auberge: true }, quality: 'grande', couchages: couchagesDuType('auberge', CAT) });
  });

  it('une place de marché sans profil commercial reste un repère : ni halle à ouvrir, ni hôte qui l’annonce', () => {
    const [repere] = placeServices(place({ services: [{ id: etablissementDeTest('foirail'), kind: { id: 'marche' }, label: 'Le Foirail' }] }), undefined, CAT);
    expect([repere.label, repere.offres, repere.hostLine]).toEqual(['Le Foirail', [], undefined]);
  });

  it('l’auberge dérivée de la scène porte ses couchages d’auberge (#5149)', () => {
    const scene = emptyScene('sc-bogen', 4, 4, CAT);
    scene.rest = { auberge: true, couchages: [{ id: 'repas', price: { brass: 0 }, source: { book: 'livre-de-base', page: 302 } }] };
    expect(placeServices(place(), scene, CAT).find((s) => s.id === 'auberge')?.rest?.couchages).toEqual(scene.rest.couchages);
  });

  it('l’auberge dérivée d’une zone de repos porte la qualité de la zone (#5149)', () => {
    const scene = emptyScene('sc-bogen', 4, 4, CAT);
    scene.restZones = [{ rect: { x: 0, y: 0, w: 2, h: 2 }, places: { auberge: true }, qualiteDuRepos: 'grande' }];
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
  const carte = { id: 'm', label: 'Mer', places: [{ id: 'S', label: 'Quai des Saules', pos: { x: 0, y: 0 } }, { id: 'D', label: 'Quai des Roseaux', pos: { x: 1, y: 0 } }], routes: [] } as never;
  const initial = etatInitialDuJeu(0);
  const enD = { ...initial, ...avecLaPosition(initial, { lieu: lieuDeTest('D') }), worldMap: carte };
  it('sans navire de campagne : refus nommé', () => {
    expect(refusAQuai({ ...enD, vessel: null })).toEqual({ motif: 'sansNavire' });
  });
  it('navire à quai au lieu du groupe : aucun refus', () => {
    expect(refusAQuai({ ...enD, vessel: { uid: 'navire-1', vehicleId: 'barge-du-banc', escale: 'D' } as never })).toBeNull();
  });
  it.each([['à quai ailleurs', 'S'], ['en mer', undefined]])('navire %s : refus nommé', (_cas, escale) => {
    expect(refusAQuai({ ...enD, vessel: { uid: 'navire-1', vehicleId: 'barge-du-banc', escale } as never })).toEqual({ motif: 'pasAQuai' });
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
