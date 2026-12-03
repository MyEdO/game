/**
 * LA DÉLÉGATION DU PLAN (MyEdO/game#5214 D2, #5601) : `suivreLePlanDuHeros` fait suivre au héros son plan par le canal du
 * noyau (`canalDuNoyau`), les verbes du joueur seuls : l'objet du plan à l'étal du lieu de sa compagnie, puis ses PX.
 * Le joueur qui délègue et le pilote IA jouent le même verbe ; un refus arrête le plan, l'étal ne reste jamais ouvert.
 *
 * Carte, scènes, échoppe, article et plan DÉCLARÉS par le banc du plan (`delegationDuPlan.testkit.ts`).
 */
import { describe, expect, it } from 'vitest';
import type { Banc } from './banc.testkit';
import { ETAL, REF_DE_L_ARTICLE, ouvrirLeBancDuPlan, type BancDuPlan } from './delegationDuPlan.testkit';
import { ecrireActeur } from './monde/combatants';
import { withBourseMoney } from '../engine/bourse';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { jouerPourLIA } from './cascade';
import { texteDe } from '../engine/journal.testkit';
import { canalDuNoyau } from './delegationDuPlan';
import { nomDe } from '../engine/nom';
import { t } from '../i18n';

let banc: Banc;
let lu: BancDuPlan;
const g = () => banc.getState();
const heros = (id: string) => lu.heros(id);
const bourse = (id: string) => lu.bourse(id);
const unites = (id: string) => lu.unites(id);
const enStock = () => lu.enStock();
const stockTire = () => lu.stockTire();

/** Le banc du plan (`ouvrirLeBancDuPlan`). */
function ouvrir(xp: number, groupeAilleurs: boolean): void {
  lu = ouvrirLeBancDuPlan(xp, groupeAilleurs);
  banc = lu.banc;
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
    const refus = canalDuNoyau(g(), g, 'a1').acheter({ genre: 'objet', ref: REF_DE_L_ARTICLE });
    expect(refus).toBe(t('plan.achatSansEffet', { name: nomDe(heros('a1')) }));
    expect([bourse('a1'), heros('a1').xp, unites('a1')]).toEqual([bourseAvant, xp, 0]);
    expect(g().merchant).toBeNull();
  });
});

describe('le pilote IA suit le plan d’un héros de compagnie hors du groupe (MyEdO/game#5214)', () => {
  it('l’unique fenêtre `merchant` s’ouvre et se referme dans l’appel, l’objet et les PX achetés', () => {
    ouvrir(1000, true);
    const stock = lu.stockTire(g().compagnies[g().compagnies.length - 1].id);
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
