/**
 * Le DR d'un jet de cascade, une seule fonction (`drDuJetDeCascade`), étape mono comme rangée de bande : `meta.modificateurDR`
 * et les DR du porteur (`drDuPorteur`), lus au dé, ceux d'une réussite seule sur le jet modifié s'il est réussi, puis la
 * ré-opposition au jet figé. #6639 ; #6808
 * LDB 10 l.19 ; LDB 10 l.1012-1016 ; LDB 12 l.160, l.206 ; LDB 17 l.24 ; CRB 024 l.58-63
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { ouvrirLeBanc, catalogueDuJeu5e, type Banc } from './banc.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { cibleDuTest, evaluateTest } from '../engine/tests';
import { setDesFixes } from '../engine/fixedDie';
import { fixtureText } from '../i18n/fixtureText';
import { issueEntiere, secondReadOf } from './jetDeLEtape';
import { startCascade } from './cascade';
import { spyApplier, TESTE_DE_TEST } from './cascade.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { catalogueAvec, depense, remplacerLesEntrees, reserve } from '../data/catalogueAvec.testkit';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { composer } from '../data/schemas/catalogue/catalogue';
import { runFlow } from './effets/effets';
import { EMPTY_FLOW } from '../engine/flowCore';
import { testFlow } from './monde/flow';
import { JEU_DE_TEST_5E } from './banc.testkit';
import type { GenreDEtape } from './tablesPosees';
import { avecLesTables, cleDeFixture } from './noyau.testkit';
import { tablesDuJeu } from './tablesDuJeu';
import { bandStep, type BandSpec } from './bandes';
import { monoStep } from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import type { BatchParticipant, CascadeRoll, CascadeSecondRead, CascadeStep } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import type { Combatant, LigneDeSource } from '../engine/types';
import type { TestDesigne } from '../engine/skills';
import { idDuTest, testOuvert } from './testDeScene.testkit';

const KIND = cleDeFixture('dr-du-jet-de-cascade');
let banc: Banc;
const g = () => banc.getState();

/** Un héros à Endurance 43 (Bonus d'Endurance 4), porteur de `over`. */
const heros = (id: string, over: Partial<Combatant> = {}): Combatant =>
  Object.assign(combattantDeTest({ id, label: id, camp: 'groupe', characteristics: { endurance: 43 } }), over);

/** Un effet qui ajoute 2 DR aux Tests réussis de la Caractéristique de fixture (`TESTE_DE_TEST`). */
const DEUX_DR: Partial<Combatant> = { activeEffects: [{ label: 'Œil vif', bonus: 0, duration: { scale: 'adventure' }, drBonus: [{ characteristic: 'capacite-de-combat', bonus: 2, surReussite: true }] }] as never };

/** Le jet figé d'un adversaire : dé `de` contre 50. */
const fige = (de: number, defenderMustWin = false): CascadeStepMeta =>
  ({ opposed: { aT: { ...evaluateTest(de, cibleDuTest(50), 50), base: 50 }, attackerName: fixtureText('Adversaire'), ...(defenderMustWin ? { defenderMustWin: true } : {}) } });

/** L'étape mono de `actor`, montée par la porte (`monoStep`) : valeur 50 à Intermédiaire. */
const mono = (actor: Combatant, meta: CascadeStepMeta): BuiltCascadeStep =>
  monoStep({ id: 'mono', kind: KIND, actor, label: fixtureText('Mono'), rollLabel: 'Calme', difficulty: 'intermediaire', stake: combatStakeRef('combat-fatigue', undefined, catalogueDuProcessus()), ligne: { valeur: 50, valeurEtrangere: true }, teste: TESTE_DE_TEST, meta })!;

const rangee = (id: string, over: Partial<BatchParticipant> = {}): BatchParticipant =>
  ({ id, teste: TESTE_DE_TEST, difficulty: 'intermediaire', interactive: true, base: 50, target: 50, result: null, ...over });

/** La bande de `rows`, montée par la porte (`bandStep`). */
const bande = (rows: BatchParticipant[], over: Partial<BandSpec> = {}): BuiltCascadeStep =>
  bandStep({ stake: { authored: 'Le Test.' }, id: 'bande', kind: KIND, label: fixtureText('Bande'), ...over }, rows)!;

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
    startCascade(g, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [mono(combattantDeTest({ id: 'pnj', label: 'pnj', camp: 'ennemis' }), fige(5, true))] });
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
    startCascade(g, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [bande([rangee('a', { meta: { modificateurDR: 2 } }), rangee('b')], { meta: fige(30) })] });
    lancerLesRangees('a', 'b');
    expect(jetDe('b').success, 'prémisse : DR +1 contre DR +2 figé, la rangée nue perd').toBe(false);
    expect(jetDe('a').sl).toBe(3);
    expect(jetDe('a').success, 'DR +3 contre DR +2 figé : la rangée modifiée l’emporte').toBe(true);
  });

  it('la Résistance (Menace) d’une rangée prend le DR de réussite de son porteur', () => {
    const talents = [{ id: 'resistance', spec: 'maladie', times: 1 }];
    const a = heros('a', { talents, ...DEUX_DR }); const b = heros('b', { talents });
    banc.setState({ party: [a, b] });
    startCascade(g, banc.setState, {
      title: fixtureText('T'), purpose: 'test',
      steps: [bande([rangee('a', { menace: 'maladie' }), rangee('b', { menace: 'maladie' })], { menace: 'maladie' })],
    });
    g().jetDeciderLIssue('cascadeEnBande', 'reussite', 'a');
    g().jetDeciderLIssue('cascadeEnBande', 'reussite', 'b');
    expect(jetDe('b').sl, 'prémisse : DR imposé = Bonus d’Endurance').toBe(4);
    expect(jetDe('a').sl).toBe(6);
  });
});

describe('cœur 5e : la réussite se juge après tous les DR (CRB 024 l.58-63)', () => {
  beforeEach(() => ouvrir(catalogueDuJeu5e()));

  it('le modificateur et le DR du porteur jugent ensemble le jet', () => {
    const a = heros('a', DEUX_DR); const b = heros('b');
    banc.setState({ party: [a, b] });
    imposerLesD100(55, 55);
    startCascade(g, banc.setState, {
      title: fixtureText('T'), purpose: 'test',
      steps: [bande([rangee('a', { meta: { modificateurDR: 1 } }), rangee('b', { meta: { modificateurDR: 1 } })])],
    });
    lancerLesRangees('a', 'b');
    expect(evaluateTest(55, cibleDuTest(50)).success, 'prémisse : le dé nu échoue').toBe(false);
    expect(jetDe('b').success, 'prémisse : le modificateur fait réussir le jet').toBe(true);
    expect(jetDe('a').success).toBe(true);
    expect([jetDe('a').drComptes, jetDe('a').drDeReussite, jetDe('b').drComptes], 'aucune part hors du verdict').toEqual([3, undefined, 1]);
  });

  it('le dé fixé égal au dé naturel rend la même issue : les modificateurs ne se recomptent pas', () => {
    banc.setState({ party: [heros('a', DEUX_DR)] });
    imposerLesD100(55);
    startCascade(g, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [bande([rangee('a', { meta: { modificateurDR: 1 } })])] });
    lancerLesRangees('a');
    const issue = (r: CascadeRoll) => ({ sl: r.sl, success: r.success, drComptes: r.drComptes ?? 0, drDeReussite: r.drDeReussite ?? 0 });
    const naturel = issue(jetDe('a'));
    expect([naturel.drComptes, naturel.drDeReussite], 'prémisse : le modificateur et le DR du porteur sont comptés').toEqual([3, 0]);
    setDesFixes(true);
    g().jetImposerLeResultat('cascadeEnBande', 55, 'a');
    expect(issue(jetDe('a'))).toEqual(naturel);
  });
});

const LIE = 'lie-de-la-fixture';
/** Le catalogue `4e` et un Talent lié au Calme et à l'Initiative seule. */
const CAT_DU_TALENT = catalogueAvec({ 'talents.json': [{
  id: LIE, type: 'talents', label: 'Lié', source: { book: 'livre-de-base', page: 1 }, max: 3, test: { matches: [{ skill: { id: 'calme' } }, { characteristic: 'initiative' }] },
}] });
const deuxFois = (id: string) => heros(id, { talents: [{ id: LIE, times: 2 }] });
/** L'étape de Calme de `actor`, montée par la porte sous le genre `kind`, valeur 50, que `over` étend. */
const calme = (actor: Combatant, kind: GenreDEtape, over: Pick<CascadeStep, 'meta'> & { teste?: TestDesigne; second?: CascadeSecondRead; sources?: LigneDeSource[] } = {}): BuiltCascadeStep => {
  const { teste = { skill: { id: 'calme' } }, sources, ...reste } = over;
  return monoStep({ id: 'mono', kind, actor, label: fixtureText('Mono'), difficulty: 'intermediaire', stake: combatStakeRef('combat-fatigue', undefined, catalogueDuProcessus()), ligne: { valeur: 50, valeurEtrangere: true, ...(sources ? { sources } : {}) }, teste, ...reste })!;
};
/** L'issue du d100 `de` de l'étape `st`. */
function jouer(st: BuiltCascadeStep, de: number): CascadeRoll {
  imposerLesD100(de);
  startCascade(g, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [st] });
  g().jetLancer('cascade', 'mono');
  return etape().result as CascadeRoll;
}

describe('le Talent lié à la Compétence de l’étape, quel que soit son genre (LDB 10 l.19)', () => {
  beforeEach(() => ouvrir(CAT_DU_TALENT));

  it.each(['frenesie', 'liberation', 'fouilleDuSite', 'testOppose', 'desarmer', 'testDeclenche'] as const)('%s : +2 DR à la réussite, rien à l’échec, rien au porteur sans Talent', (kind) => {
    const dr = (h: Combatant, de: number) => { banc.setState({ party: [h], pendingCascade: null }); return jouer(calme(h, kind), de).sl; };
    expect([dr(deuxFois('a'), 30), dr(heros('a'), 30), dr(deuxFois('a'), 70), dr(heros('a'), 70)]).toEqual([4, 2, -2, -2]);
  });

  it('un Talent perdu entre l’ouverture et le dé ne compte pas', () => {
    const a = deuxFois('a');
    banc.setState({ party: [a] });
    imposerLesD100(30);
    startCascade(g, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [calme(a, KIND)] });
    banc.setState({ party: [{ ...a, talents: [] }] });
    g().jetLancer('cascade', 'mono');
    expect((etape().result as CascadeRoll).sl).toBe(2);
  });

  it('un malus sur réussite est levé avec les malus du jet (`drCompte`, CRB 021 l.652)', () => {
    const a = heros('a', { activeEffects: [{ label: 'Las', bonus: 0, duration: { scale: 'adventure' }, drBonus: [{ skill: { id: 'calme' }, bonus: -1 }] }] as never });
    banc.setState({ party: [a] });
    const levee = { sources: [{ label: 'Sans malus', famille: 'jet' as const, sens: 'sansMalus' as const, cause: 'fixture' }] };
    expect(jouer(calme(a, KIND), 30).sl).toBe(1);
    banc.setState({ pendingCascade: null });
    expect(jouer(calme(a, KIND, levee), 30).sl).toBe(2);
  });

  it('jet propre réussi, opposition perdue : le DR de réussite compte au DR du jet', () => {
    const a = deuxFois('a');
    banc.setState({ party: [a] });
    const r = jouer(calme(a, KIND, { meta: { opposed: { aT: { ...evaluateTest(1, cibleDuTest(90), 90), base: 90 }, attackerName: fixtureText('Adversaire') } } }), 30);
    expect([r.sl, r.success]).toEqual([4, false]);
  });
});

describe('Test combiné : chaque lecture prend le DR de réussite de ce qu’elle teste (LDB 12 l.206)', () => {
  beforeEach(() => ouvrir(CAT_DU_TALENT));
  const second = { label: 'Initiative', teste: { characteristic: 'initiative' as const }, target: 40 };
  const combine = (h: Combatant, de: number) => {
    banc.setState({ party: [h], pendingCascade: null });
    jouer(calme(h, KIND, { teste: { skill: { id: 'esquive' } }, second }), de);
    return { lue: secondReadOf(second, etape().result as CascadeRoll)!, entiere: issueEntiere(etape()) as CascadeRoll };
  };

  it('le Talent de la seconde Compétence compte à la seconde lecture réussie, et à elle seule', () => {
    expect(combine(deuxFois('a'), 20)).toMatchObject({ lue: { sl: 4, success: true }, entiere: { sl: 3, success: true } });
    expect(combine(heros('a'), 20)).toMatchObject({ lue: { sl: 2 }, entiere: { sl: 2 } });
    expect(combine(deuxFois('a'), 45)).toMatchObject({ lue: { sl: 0, success: false }, entiere: { success: false } });
  });

  it('la seconde lecture garde son DR après la Chance « +1 DR » d’une étape opposée', () => {
    const a = Object.assign(deuxFois('a'), { fortune: 1 });
    banc.setState({ party: [a] });
    jouer(calme(a, KIND, { teste: { skill: { id: 'esquive' } }, second, meta: fige(45) }), 20);
    g().jetAjouterUnDR('cascade', 'mono');
    expect((etape().result as CascadeRoll).sl).toBe(4);
    expect(secondReadOf(second, etape().result as CascadeRoll)!.sl).toBe(4);
  });
});

describe('cœur 5e à la Chance « +1 DR » : le DR du porteur, déjà jugé, ne se recompte pas (CRB 024 l.58-63)', () => {
  const CHANCE = reserve('chance', [], [depense('ajouterUnDR', '5e')]);
  beforeEach(() => ouvrir(composer({ ...BIBLIOTHEQUE, ...remplacerLesEntrees(BIBLIOTHEQUE, 'characteristics', [CHANCE]) }, JEU_DE_TEST_5E.composition)));
  const chanceux = () => heros('a', { ...DEUX_DR, fortune: 1 });
  const issue = (r: Pick<CascadeRoll, 'sl' | 'success'>) => [r.sl, r.success];

  /** Le DR et l'issue du d100 `de` sur 50, avant puis après la Chance, à l'étape mono. */
  const enMono = (meta: CascadeStepMeta) => (de: number) => {
    const a = chanceux();
    banc.setState({ party: [a], pendingCascade: null });
    const avant = issue(jouer(mono(a, meta), de));
    g().jetAjouterUnDR('cascade', 'mono');
    return [avant, issue(etape().result as CascadeRoll)];
  };
  const enBande = (de: number) => {
    banc.setState({ party: [chanceux()], pendingCascade: null });
    imposerLesD100(de);
    startCascade(g, banc.setState, { title: fixtureText('T'), purpose: 'test', steps: [bande([rangee('a')])] });
    lancerLesRangees('a');
    const avant = issue(jetDe('a'));
    g().jetAjouterUnDR('cascadeEnBande', 'a');
    return [avant, issue(jetDe('a'))];
  };
  const enScene = (de: number) => {
    banc.setState({ party: [{ ...chanceux(), characteristics: { ...chanceux().characteristics, 'capacite-de-combat': 50 } }], pendingCascade: null });
    runFlow(g, banc.setState, testFlow({ characteristic: 'capacite-de-combat', difficulty: 'intermediaire', drRequis: 0 }, EMPTY_FLOW, EMPTY_FLOW));
    expect(testOuvert(g())?.target, 'prémisse : la cible du banc').toBe(50);
    imposerLesD100(de);
    g().jetLancer('cascade', idDuTest(g()));
    const avant = issue(testOuvert(g())!);
    g().jetAjouterUnDR('cascade', idDuTest(g()));
    return [avant, issue(testOuvert(g())!)];
  };

  it.each([['étape mono', enMono({})], ['rangée de bande', enBande], ['Test de scène', enScene]] as const)('%s : chaque issue ne prend que 1, un échec peut réussir', (_nom, jouerLe) => {
    expect(jouerLe(50)).toEqual([[2, true], [3, true]]);
    expect(jouerLe(51)).toEqual([[2, true], [3, true]]);
    expect(jouerLe(85)).toEqual([[-1, false], [0, false]]);
  });

  it('jet propre réussi, opposition perdue : la Chance n’ajoute que 1', () => {
    expect(enMono({ opposed: { aT: { ...evaluateTest(2, cibleDuTest(90), 90), base: 90 }, attackerName: fixtureText('Adversaire') } })(30)).toEqual([[4, false], [5, false]]);
  });
});
