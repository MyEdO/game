/**
 * Le DR d'un jet de cascade, une seule fonction (`drDuJetDeCascade`), étape mono comme rangée de bande : `meta.modificateurDR`
 * sur tout jet, `bonusSlOnSuccess` sur le jet modifié s'il est réussi, puis la ré-opposition au jet figé. #6639
 * LDB 10 l.19 ; LDB 10 l.1016-1020 ; LDB 12 l.160 ; CRB 024 l.58-63
 */
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, catalogueDuJeu5e, type Banc } from './banc.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { cibleDuTest, evaluateTest } from '../engine/tests';
import { setDesFixes } from '../engine/fixedDie';
import { fixtureText } from '../i18n/fixtureText';
import { startCascade } from './cascade';
import { spyApplier, TESTE_DE_TEST } from './cascade.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { bandStep, monoStep, type BandSpec } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import { combatStakeRef } from '../data';
import type { BatchParticipant, CascadeRoll, CascadeStep, CascadeStepMeta } from './pendings';
import type { Combatant } from '../engine/types';

const KIND = cleDeFixture('dr-du-jet-de-cascade');
let banc: Banc;
const g = () => banc.getState();

/** Un héros à Endurance 43 (Bonus d'Endurance 4), porteur de `over`. */
const heros = (id: string, over: Partial<Combatant> = {}): Combatant =>
  Object.assign(combattantDeTest({ id, label: id, kind: 'heros', characteristics: { endurance: 43 } }), over);

/** Le jet figé d'un adversaire : dé `de` contre 50. */
const fige = (de: number, defenderMustWin = false): CascadeStepMeta =>
  ({ opposed: { aT: { ...evaluateTest(de, cibleDuTest(50), 50), base: 50 }, attackerName: fixtureText('Adversaire'), ...(defenderMustWin ? { defenderMustWin: true } : {}) } });

/** L'étape mono de `actor`, montée par la porte (`monoStep`) : valeur 50 à Intermédiaire. */
const mono = (actor: Combatant, meta: CascadeStepMeta): BuiltCascadeStep =>
  monoStep({ id: 'mono', kind: KIND, actor, label: fixtureText('Mono'), rollLabel: 'Calme', difficulty: 'intermediaire', stake: combatStakeRef('combat-fatigue'), ligne: { valeur: 50, valeurEtrangere: true }, teste: TESTE_DE_TEST, meta })!;

const rangee = (id: string, over: Partial<BatchParticipant> = {}): BatchParticipant =>
  ({ id, teste: TESTE_DE_TEST, difficulty: 'intermediaire', interactive: true, base: 50, target: 50, result: null, ...over });

/** La bande de `rows`, montée par la porte (`bandStep`). */
const bande = (rows: BatchParticipant[], over: Partial<BandSpec> = {}): BuiltCascadeStep =>
  bandStep({ id: 'bande', kind: KIND, label: fixtureText('Bande'), ...over }, rows)!;

const etape = (): CascadeStep => g().pendingCascade!.participants[0];
const lancerLesRangees = (...ids: string[]) => { for (const id of ids) g().jetLancer('cascadeEnBande', id); };
const jetDe = (id: string): CascadeRoll => etape().participants!.find((r) => r.id === id)!.result as CascadeRoll;

function ouvrir(cat?: ReturnType<typeof catalogueDuJeu5e>) {
  banc = ouvrirLeBanc(cat ? { catalogue: cat } : {});
  banc.setState({ battle: null, pendingCascade: null, suspendedCascades: [], journal: [] });
  avecLesTables({ appliers: { ...tablesDuJeu().appliers, [KIND]: spyApplier([], () => null) } });
}

afterEach(() => { vi.restoreAllMocks(); });

describe('étape mono opposée roulée au curseur', () => {
  beforeEach(() => ouvrir());

  it('le dé du curseur se ré-oppose au jet figé, comme celui de la fenêtre', () => {
    banc.setState({ party: [] });
    imposerLesD100(30);
    startCascade(g, banc.setState, { title: 'T', purpose: 'test', steps: [mono(combattantDeTest({ id: 'pnj', label: 'pnj', kind: 'ennemi' }), fige(5, true))] });
    const jet = etape().result as CascadeRoll;
    expect(jet.roll, 'prémisse : le curseur a roulé le dé imposé').toBe(30);
    expect(jet.sl, 'prémisse : le DR propre du défenseur').toBe(2);
    expect(jet.success, 'DR +2 contre DR +5 figé : le défenseur perd').toBe(false);
  });
});

describe('rangée de bande', () => {
  beforeEach(() => ouvrir());

  it('une rangée opposée prend son `meta.modificateurDR` avant l’opposition', () => {
    const a = heros('a'); const b = heros('b');
    banc.setState({ party: [a, b] });
    imposerLesD100(40, 40);
    startCascade(g, banc.setState, { title: 'T', purpose: 'test', steps: [bande([rangee('a', { meta: { modificateurDR: 2 } }), rangee('b')], { meta: fige(30) })] });
    lancerLesRangees('a', 'b');
    expect(jetDe('b').success, 'prémisse : DR +1 contre DR +2 figé, la rangée nue perd').toBe(false);
    expect(jetDe('a').sl).toBe(3);
    expect(jetDe('a').success, 'DR +3 contre DR +2 figé : la rangée modifiée l’emporte').toBe(true);
  });

  it('la Résistance (Menace) d’une rangée prend son `bonusSlOnSuccess`', () => {
    const talents = [{ talentId: 'resistance', spec: 'maladie', times: 1 }];
    const a = heros('a', { talents }); const b = heros('b', { talents });
    banc.setState({ party: [a, b] });
    startCascade(g, banc.setState, {
      title: 'T', purpose: 'test',
      steps: [bande([rangee('a', { menace: 'maladie', bonusSlOnSuccess: 2 }), rangee('b', { menace: 'maladie' })], { menace: 'maladie' })],
    });
    g().jetDeciderLIssue('cascadeEnBande', 'reussite', 'a');
    g().jetDeciderLIssue('cascadeEnBande', 'reussite', 'b');
    expect(jetDe('b').sl, 'prémisse : DR imposé = Bonus d’Endurance').toBe(4);
    expect(jetDe('a').sl).toBe(6);
  });
});

describe('cœur 5e : la réussite se juge après `meta.modificateurDR`', () => {
  beforeEach(() => ouvrir(catalogueDuJeu5e()));

  it('un jet que le modificateur fait réussir prend `bonusSlOnSuccess`', () => {
    const a = heros('a'); const b = heros('b');
    banc.setState({ party: [a, b] });
    imposerLesD100(55, 55);
    startCascade(g, banc.setState, {
      title: 'T', purpose: 'test',
      steps: [bande([rangee('a', { meta: { modificateurDR: 1 }, bonusSlOnSuccess: 2 }), rangee('b', { meta: { modificateurDR: 1 } })])],
    });
    lancerLesRangees('a', 'b');
    expect(evaluateTest(55, cibleDuTest(50)).success, 'prémisse : le dé nu échoue').toBe(false);
    expect(jetDe('b').success, 'prémisse : le modificateur fait réussir le jet').toBe(true);
    expect(jetDe('a').success).toBe(true);
    expect((jetDe('a').drComptes ?? 0) - (jetDe('b').drComptes ?? 0), 'le bonus d’une réussite s’ajoute au jet modifié').toBe(2);
  });

  it('le dé fixé égal au dé naturel rend la même issue : les modificateurs ne se recomptent pas', () => {
    banc.setState({ party: [heros('a')] });
    imposerLesD100(55);
    startCascade(g, banc.setState, { title: 'T', purpose: 'test', steps: [bande([rangee('a', { meta: { modificateurDR: 1 }, bonusSlOnSuccess: 2 })])] });
    lancerLesRangees('a');
    const issue = (r: CascadeRoll) => ({ sl: r.sl, success: r.success, drComptes: r.drComptes ?? 0 });
    const naturel = issue(jetDe('a'));
    expect(naturel.drComptes, 'prémisse : le modificateur et le bonus d’une réussite sont comptés').toBe(3);
    setDesFixes(true);
    g().jetImposerLeResultat('cascadeEnBande', 55, 'a');
    expect(issue(jetDe('a'))).toEqual(naturel);
  });
});
