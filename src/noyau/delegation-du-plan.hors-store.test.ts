/**
 * LA DÉLÉGATION DU PLAN (MyEdO/game#5214 D2, #5601) : `suivreLePlanDuHeros` fait suivre au héros son plan par le canal du
 * noyau (`canalDuNoyau`), les verbes du joueur seuls : l'objet du plan à l'étal du lieu de sa compagnie, puis ses PX.
 * Le joueur qui délègue et le pilote IA jouent le même verbe ; un refus arrête le plan, l'étal ne reste jamais ouvert.
 *
 * Carte, scènes, échoppe, article et plan DÉCLARÉS par la suite.
 */
import { describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { engage } from './creation/engagement.testkit';
import { etablissementDeTest, lieuDeTest } from '../engine/lieuDeTest.testkit';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { resetSceneRegistry } from './monde/registreDesScenes';
import { emptyScene, type Scene } from './monde/scene';
import { placeServiceMerchantId, type WorldMap } from './worldMap';
import { avecLaPosition, placeDuHeros } from './compagnies';
import { ecrireActeur } from './monde/combatants';
import { bourseOf, withBourseMoney } from '../engine/bourse';
import { toBrass } from '../engine/money';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { garanti } from '../lib/garanti';
import { jouerPourLIA } from './cascade';
import { texteDe } from '../engine/journal.testkit';
import { canalDuNoyau } from './delegationDuPlan';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';

const ARCHETYPE = 'marchand-de-test';
const SORTE = 'echoppe-de-test';
const ARTICLE = 'article-de-test';
const PLAN = 'plan-de-test';
const source = { book: 'livre-de-base', page: 291 };
const CATALOGUE = catalogueAvec({
  'trappings.json': [{
    type: 'trappings', id: ARTICLE, label: 'Article de test', categorie: 'trapping', subType: null, qualities: [],
    availability: 'commune', price: { gold: 0, silver: 1, brass: 0 }, source,
  }],
  'merchants.json': [{ id: ARCHETYPE, type: 'merchants', label: 'Marchand de test', category: { categories: ['trapping'] }, resaleRate: 0.5, curated: [ARTICLE] }],
  'lieux-services.json': [{ id: SORTE, type: 'lieux-services', label: 'Échoppe de test', merchantArchetype: { id: ARCHETYPE } }],
  'plans-de-carriere.json': [{
    id: PLAN, type: 'plans-de-carriere', label: 'Plan de test', carriere: { id: 'soldat' },
    talents: {}, competences: {}, caracteristiques: { 1: ['endurance'] }, equipement: { 1: [{ id: ARTICLE }] },
  }],
} as never); // ids de fixture hors de l'index des ids (`catalogueAvec`)
const X = lieuDeTest('bourg');
const Y = lieuDeTest('hameau');
const ECHOPPE = etablissementDeTest('echoppe');
const ETAL = placeServiceMerchantId({ lieu: X, etablissement: ECHOPPE });

const carte = (): WorldMap => ({
  id: 'carte', label: 'Carte', routes: [],
  places: [
    {
      id: X, label: 'Bourg', pos: { x: 0, y: 0 }, scene: { id: 'scene-bourg' }, taille: 3,
      services: [{ id: ECHOPPE, kind: { id: idDeFixtureSousCatalogue('serviceDeLieu', SORTE, undefined, CATALOGUE) }, label: 'L’échoppe' }],
    },
    { id: Y, label: 'Hameau', pos: { x: 10, y: 0 }, scene: { id: 'scene-hameau' } },
  ],
});

function scene(id: string): Scene {
  const s = emptyScene('scene-test', 6, 6);
  s.id = id;
  s.label = id;
  s.entities.push({ id: 'hs', kind: 'heroStart', pos: { x: 0, y: 0 } });
  return s;
}

let banc: Banc;
const g = () => banc.getState();
const heros = (id: string) => garanti(placeDuHeros(g(), id), id, 'héros placé').heros;
const bourse = (id: string) => toBrass(bourseOf(heros(id)));
const unites = (id: string) => (heros(id).items ?? []).filter((it) => it.trappingId === ARTICLE).length;
const enStock = () => g().merchantStocks[ETAL]?.stock.find((l) => l.id === ARTICLE)?.qty ?? 0;

/** Le groupe `a1` et la compagnie formée au Bourg avec `b1`, chacun soldat au plan de la suite, `xp` PX et 100 CO ; le
 *  groupe passe au Hameau si `groupeAilleurs`. */
function ouvrir(xp: number, groupeAilleurs: boolean): void {
  resetSceneRegistry();
  banc = ouvrirLeBanc({ catalogue: CATALOGUE, etat: { tientUneReserve: true } });
  g().chargerLeProjet({ scenes: [scene('scene-bourg'), scene('scene-hameau')], entryId: 'scene-bourg', worldMap: carte(), projet: null });
  g().recruterLeHeros(engage('a1'));
  g().creerLaCompagnie('Bande du bourg');
  g().recruterLeHeros(engage('b1'), g().compagnies[g().compagnies.length - 1].id);
  banc.setState((s) => ecrireActeur(s, ['a1', 'b1'], (h) => withBourseMoney(
    { ...h, career: 'soldat', careerLevel: 1, planDeCarriere: PLAN as never, xp }, { gold: 100, silver: 0, brass: 0 }, idsDeTest)));
  if (groupeAilleurs) banc.setState((s) => avecLaPosition(s, { lieu: Y }));
}

/** L'étal tiré, le stock de l'article pris en mesure. */
function stockTire(): number {
  g().ouvrirLaBoutique(ECHOPPE);
  g().fenetreFermer('marchand');
  return enStock();
}

describe('le joueur délègue le plan de son héros (MyEdO/game#5601)', () => {
  it('le héros achète l’objet manquant à l’étal de son lieu, puis dépense ses PX', () => {
    ouvrir(1000, false);
    const stock = stockTire();
    expect(stock, 'article en stock').toBeGreaterThan(0);
    const [bourseAvant, journalAvant] = [bourse('a1'), g().journal.length];
    g().suivreLePlanDuHeros('a1');
    expect(unites('a1'), 'l’objet du plan va au héros').toBe(1);
    expect(enStock(), 'le stock s’épuise de 1').toBe(stock - 1);
    expect(bourse('a1'), 'sa bourse paie').toBeLessThan(bourseAvant);
    expect(heros('a1').xp, 'ses PX se dépensent').toBeLessThan(1000);
    expect(g().merchant, 'l’étal est fermé').toBeNull();
    expect(g().journal.length).toBeGreaterThan(journalAvant);
  });

  it('sans PX ni objet à acheter, le refus qui arrête le plan se dit, sans effet ni étal ouvert', () => {
    ouvrir(0, false);
    banc.setState((s) => ecrireActeur(s, 'a1', (h) => withBourseMoney(h, { gold: 0, silver: 0, brass: 0 }, idsDeTest)));
    const avant = heros('a1');
    g().suivreLePlanDuHeros('a1');
    expect(heros('a1').xp).toBe(avant.xp);
    expect(unites('a1')).toBe(0);
    expect(g().merchant).toBeNull();
    expect(texteDe(g().journal.slice(-1)[0]), 'le refus se dit au joueur').toMatch(/PX|XP/i);
  });

  it('l’objet hors stock est sauté, les PX se dépensent, et la boucle se termine', () => {
    ouvrir(1000, false);
    stockTire();
    banc.setState((s) => ({ merchantStocks: { ...s.merchantStocks, [ETAL]: { ...s.merchantStocks[ETAL], stock: s.merchantStocks[ETAL].stock.map((l) => ({ ...l, qty: 0 })) } } }));
    g().suivreLePlanDuHeros('a1');
    expect(unites('a1')).toBe(0);
    expect(heros('a1').xp).toBeLessThan(1000);
    expect(g().merchant).toBeNull();
  });
});

describe('le canal du noyau (MyEdO/game#5214 D2)', () => {
  it('un objet que l’étal ne porte pas rend un refus, sans effet ni étal ouvert : jamais « accepté sans effet »', () => {
    ouvrir(1000, false);
    stockTire();
    banc.setState((s) => ({ merchantStocks: { ...s.merchantStocks, [ETAL]: { ...s.merchantStocks[ETAL], stock: s.merchantStocks[ETAL].stock.map((l) => ({ ...l, qty: 0 })) } } }));
    const [bourseAvant, xp] = [bourse('a1'), heros('a1').xp];
    const refus = canalDuNoyau(g(), g, 'a1').acheter({ genre: 'objet', ref: { id: idDeFixtureSousCatalogue('trapping', ARTICLE, undefined, CATALOGUE) } });
    expect(refus).toBe(t('plan.achatSansEffet', { name: nomDe(heros('a1')) }));
    expect([bourse('a1'), heros('a1').xp, unites('a1')]).toEqual([bourseAvant, xp, 0]);
    expect(g().merchant).toBeNull();
  });
});

describe('le pilote IA suit le plan d’un héros de compagnie hors du groupe (MyEdO/game#5214)', () => {
  it('l’unique fenêtre `merchant` s’ouvre et se referme dans l’appel, l’objet et les PX achetés', () => {
    ouvrir(1000, true);
    const stock = (() => {
      g().ouvrirLaBoutique(ECHOPPE, g().compagnies[g().compagnies.length - 1].id);
      g().fenetreFermer('marchand');
      return enStock();
    })();
    expect(stock).toBeGreaterThan(0);
    const ouvertures: boolean[] = [];
    const stop = banc.subscribe((s, p) => { if (!!s.merchant !== !!p.merchant) ouvertures.push(!!s.merchant); });
    const refus = jouerPourLIA(g, 'b1', (a) => a.suivreLePlanDuHeros('b1'));
    stop();
    expect(refus).toBeNull();
    expect(ouvertures, 'une ouverture, une fermeture').toEqual([true, false]);
    expect(g().merchant).toBeNull();
    expect(unites('b1')).toBe(1);
    expect(enStock()).toBe(stock - 1);
    expect(heros('b1').xp).toBeLessThan(1000);
  });

  it('le refus qui arrête le plan revient au pilote, rien d’acheté', () => {
    ouvrir(0, true);
    banc.setState((s) => ecrireActeur(s, 'b1', (h) => withBourseMoney(h, { gold: 0, silver: 0, brass: 0 }, idsDeTest)));
    const journal = g().journal.length;
    const refus = jouerPourLIA(g, 'b1', (a) => a.suivreLePlanDuHeros('b1'));
    expect(refus).toMatch(/PX|XP/i);
    expect(g().journal.length, 'le refus ne va pas au journal').toBe(journal);
    expect(g().merchant).toBeNull();
  });
});
