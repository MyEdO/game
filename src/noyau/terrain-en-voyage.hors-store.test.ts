/**
 * LE TERRAIN DESSINÉ COMPTE EN VOYAGE (MyEdO/game#5701) : les tronçons d'une route, le terrain où se tient une compagnie en
 * chemin, sa vitesse hors des routes, ce qu'il fait à ses Activités et sa table d'événements, sous la règle optionnelle
 * `voyage-en-pleine-nature`. DSLF 108 l.11-34 ; DSLF 113 ; DSLF 117 l.20-30
 *
 * La carte : la piste va de x = 0 à x = 100 ; une forêt en couvre 20..60, un marais 50..60 ; ailleurs, la lande nue.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import { cibleDuTest } from '../engine/tests';
import { ouEnChemin, terrainDuSite, tronconsDeLaRoute, vitesseDuTerrain } from './milieuxDeLaCarte';
import { rencontresDuJour } from './rencontresDeVoyage';
import { lireLePorteur } from './soldeDuJet';
import { carteEcrite, type WorldMap } from './worldMap';
import type { TravelPlan } from './devisDeTrajet';

const VIDE = catalogueDeTest({});
const milieu = (id: string) => idDeFixtureSousCatalogue('milieu', id, undefined, VIDE);
const table = (id: string) => idDeFixtureSousCatalogue('table', id, undefined, VIDE);
const [LANDE, FORET, FUTAIE, MARAIS, VERGER] = ['lande', 'foret', 'futaie', 'marais', 'verger'].map((id) => milieu(`${id}-de-fixture`));
const [T_FORET, T_AILLEURS] = [table('jour-de-foret'), table('jour-d-ailleurs')];
const PROFIL = idDeFixtureSousCatalogue('profilDeVoyage', 'profil-de-la-nature', undefined, VIDE);
const source = { book: 'deft-steps-light-fingers', page: 116 };
const maison = { maison: 'Banc du terrain en voyage.' };
const auGuet = (amount: number) => ({ op: 'testMod', amount, unite: 'dr', when: { kind: 'testDActivite', activite: { id: 'rester-aux-aguets' } } }) as const;

const CATALOGUE = (actif = true): Catalogue => catalogueAvec({
  'milieux.json': [
    { type: 'milieux', id: LANDE, label: 'Lande', source, vitesseHorsPiste: 1, passive: [auGuet(1)] },
    { type: 'milieux', id: FORET, label: 'Forêt', source, vitesseHorsPiste: 0.5, passive: [auGuet(-1)] },
    { type: 'milieux', id: FUTAIE, label: 'Futaie', source, parent: { id: FORET } },
    { type: 'milieux', id: MARAIS, label: 'Marais', source, vitesseHorsPiste: 0.25 },
    { type: 'milieux', id: VERGER, label: 'Verger', source },
  ],
  'profils-de-voyage.json': [{
    type: 'profils-de-voyage', id: PROFIL, label: 'Nature', source, saisons: ['printemps'], modificateurs: [],
    kmParEtape: { rule: 'voyage-etapes-km-par-etape' }, etapesMax: 4, agresseurs: { id: 'agresseurs-des-routes' }, milieuxDesRoutes: ['route'],
    enPleineNature: { cadence: { die: { n: 1, sides: 10 }, seuil: 8 }, tables: [T_FORET, T_AILLEURS] },
  }],
  'tables.json': ([[T_FORET, FORET], [T_AILLEURS, undefined]] as const).map(([id, lieu]) => ({
    type: 'tables' as const, kind: 'tiree' as const, id, label: id, source, die: { n: 1, sides: 10 }, nature: 'rencontre' as const,
    stake: { key: { dataset: 'voyage' as const, kind: 'rencontre-du-jour' } }, ...(lieu ? { lieu: { id: lieu } } : {}),
    entries: [{ id: `${id}-rangee`, label: id, min: 1, max: 10, ops: [] }],
  })),
} as never, { regles: { 'voyage-en-pleine-nature': actif } });
const CAT = CATALOGUE();

const zone = (id: string, m: string, x0: number, x1: number) => ({
  id, motif: 'vegetation/feuillu', graine: 1, contour: [{ x: x0, y: 0 }, { x: x1, y: 0 }, { x: x1, y: 40 }, { x: x0, y: 40 }],
  milieu: { id: m }, provenanceDuMilieu: maison,
});
/** La carte du banc, sa piste de 100 km hors des routes ou tracée. */
const carte = (champs: object = {}, zones = [zone('bois', FUTAIE, 20, 60), zone('tourbe', MARAIS, 50, 60)], nu: object = { milieu: { id: LANDE }, provenanceDuMilieu: maison }): WorldMap => carteEcrite({
  id: 'carte', label: 'Carte', regions: [{ id: 'pays', label: 'Pays', milieux: [FORET], provenanceDesMilieux: maison }, { id: 'sauvage', label: 'Sauvage', profilDeVoyage: { id: PROFIL }, provenanceDuProfilDeVoyage: maison }],
  places: ['depart', 'arrivee'].map((id, i) => ({ id, label: id, pos: { x: 100 * i, y: 20 }, scene: { id } })),
  routes: [{ id: 'piste', a: { id: 'depart' }, b: { id: 'arrivee' }, km: 100, modes: ['pied'], horsPiste: true, region: { id: 'sauvage' }, ...champs }],
  decor: { poses: [], traces: [], zones, ...nu },
} as never);

describe('les terrains que traverse une route (`tronconsDeLaRoute`)', () => {
  const troncons = (c: WorldMap) => tronconsDeLaRoute(c, 'piste', CAT).map(({ de, a, milieu: m }) => [Math.round(de * 100), Math.round(a * 100), m]);

  it('coupés aux contours des zones ; où deux se recouvrent, le plus lent ; d’une futaie, la forêt qui la contient ; ailleurs, le terrain nu', () => {
    expect(troncons(carte())).toEqual([[0, 20, LANDE], [20, 50, FORET], [50, 60, MARAIS], [60, 100, LANDE]]);
  });

  it('un seul, du milieu que déclare sa région ; aucun terrain où rien n’est dessiné, ni sous une zone au milieu sans vitesse', () => {
    expect(troncons(carte({ region: { id: 'pays' } }))).toEqual([[0, 100, FORET]]);
    expect(troncons(carte({}, [], {}))).toEqual([[0, 100, undefined]]);
    expect(troncons(carte({}, [zone('pommiers', VERGER, 20, 60)], {}))).toEqual([[0, 100, undefined]]);
  });
});

describe('le terrain d’un point (`terrainDuSite`)', () => {
  const en = (part: readonly [number, number], c = carte(), cat = CAT, extra: object = {}) => terrainDuSite(c, { route: 'piste', part, ...extra }, cat);

  it('celui de son tronçon ; d’une portion, celui de sa plus grande part', () => {
    expect([0.1, 0.3, 0.55, 0.9].map((x) => en([x, x]))).toEqual([LANDE, FORET, MARAIS, LANDE]);
    expect([en([0, 0.35]), en([0.1, 0.45])]).toEqual([LANDE, FORET]);
  });

  it('aucun sur une route tracée, à moins d’aller à travers champs ; aucun règle éteinte, ni à un lieu', () => {
    const tracee = carte({ horsPiste: undefined });
    expect([en([0.3, 0.3], tracee), en([0.3, 0.3], tracee, CAT, { horsPiste: true })]).toEqual([undefined, FORET]);
    expect([en([0.3, 0.3], carte(), CATALOGUE(false)), terrainDuSite(carte(), { lieu: lieuDeTest('depart') }, CAT)]).toEqual([undefined, undefined]);
  });
});

describe('la vitesse hors des routes (`vitesseDuTerrain`) — DSLF 108 l.11-22', () => {
  it('le temps de chaque tronçon s’ajoute : 60 km à pleine vitesse, 30 à moitié, 10 au quart', () => {
    expect(vitesseDuTerrain(carte(), 'piste', 0.75, CAT)).toBeCloseTo(100 / (60 + 60 + 40), 9);
  });

  it('le facteur de la carte où rien n’est dessiné, et partout règle éteinte', () => {
    expect(vitesseDuTerrain(carte({}, [zone('bois', FUTAIE, 0, 50)], {}), 'piste', 0.75, CAT)).toBeCloseTo(1 / (0.5 / 0.5 + 0.5 / 0.75), 9);
    expect(vitesseDuTerrain(carte(), 'piste', 0.75, CATALOGUE(false))).toBe(0.75);
  });
});

/** Le groupe en chemin, à `km` de son départ de `depuis`. */
function enChemin(km: number, { actif = true, depuis = 'depart', c = carte() }: { actif?: boolean; depuis?: string; c?: WorldMap } = {}): Banc {
  const plan = { routeId: 'piste', fromPlaceId: lieuDeTest(depuis), toPlaceId: lieuDeTest(depuis === 'depart' ? 'arrivee' : 'depart'), km: 100, kmDone: km, mode: 'pied' };
  return ouvrirLeBanc({ catalogue: CATALOGUE(actif), etat: { party: [combattantDeTest({ id: 'h', camp: 'groupe', label: 'Héros' })], worldMap: c, travelPlan: plan as TravelPlan } });
}

describe('où se tient le groupe en chemin (`ouEnChemin`)', () => {
  const terrain = (...a: Parameters<typeof enChemin>) => { const s = enChemin(...a).getState(); return terrainDuSite(s.worldMap, ouEnChemin(s), s.catalogue); };

  it('au point de sa route, compté du bout d’où il part', () => {
    expect([10, 30, 55].map((km) => terrain(km))).toEqual([LANDE, FORET, MARAIS]);
    expect([10, 45, 60].map((km) => terrain(km, { depuis: 'arrivee' }))).toEqual([LANDE, MARAIS, FORET]);
  });
});

describe('ce que le terrain fait aux Activités — DSLF 117 l.20-30', () => {
  const dr = (km: number, id = 'rester-aux-aguets', options: Parameters<typeof enChemin>[1] = {}) =>
    lireLePorteur(enChemin(km, options).getState(), { porteur: 'h', teste: { skill: { id: 'perception' } }, cadre: { activite: { id, milieux: [] } } } as never, cibleDuTest(50)).toute;

  it('le DR du terrain où l’on se tient, à la seule Activité qu’il nomme ; celui de son parent', () => {
    expect([dr(10), dr(30), dr(55)]).toEqual([1, -1, 0]);
    expect(dr(10, 'monter-camp')).toBe(0);
  });

  it('rien sur une route tracée, ni règle éteinte', () => {
    expect([dr(10, undefined, { c: carte({ horsPiste: undefined }) }), dr(10, undefined, { actif: false })]).toEqual([0, 0]);
  });
});

describe('le dé du jour en pleine nature — DSLF 113 l.5', () => {
  const duJour = (km: number, options: Parameters<typeof enChemin>[1] = {}) => {
    const banc = enChemin(km, options);
    const s = banc.getState();
    return rencontresDuJour(banc.getState, 'groupe', 0, s.worldMap!.routes[0], 'jour').map((e) => [e.table?.tableId, e.meta?.tablesDuTerrain]);
  };

  it('hors des routes, le seul dé du profil, qui nomme les tables de ses terrains', () => {
    expect(duJour(30)).toEqual([[`rencontre-en-pleine-nature-${PROFIL}`, [T_FORET, T_AILLEURS]]]);
  });

  it('sur une route tracée ou règle éteinte, le dé du modèle ; éteint par la route, aucun', () => {
    const autre = [duJour(30, { c: carte({ horsPiste: undefined, perilDie: 8 }) }), duJour(30, { actif: false, c: carte({ perilDie: 8 }) })];
    for (const etapes of autre) expect(etapes.map(([id]) => id)).not.toContain(`rencontre-en-pleine-nature-${PROFIL}`);
    expect(duJour(30, { c: carte({ perilDie: 0 }) })).toEqual([]);
  });
});
