/**
 * L'issue d'un Test décidée une fois par séance (op `issueDeSeance`), et l'effet que son usage déclenche à la clôture du Test
 * (`onIssueChoisie`), joués au banc sur des Talents de fixture. LDB 10 l.1016-1020 ; CRB 021 l.514 ; HEPG 17 l.21, l.38
 */
import { afterEach, describe, expect, it, vi } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { flowStakeRef } from '../data/index';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { EMPTY_FLOW } from '../engine/flowCore';
import { avecSequelles } from '../engine/trauma';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { Coeur } from '../engine/modeleDeProgression';
import type { Combatant, ContexteDeTest } from '../engine/types';
import { garanti } from '../lib/garanti';
import { gestesDeLaFenetre } from './combatAuto';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { cascadeDeTest } from './cascade.testkit';
import { applyEffects, runFlow } from './combatEffects';
import { libelleDuGeste } from './libelles';
import { cleDuGeste, MODAL_DEFS, type ModalDef } from './modalArbiter';
import type { Flow } from '../engine/flowCore';
import { testFlow } from './monde/flow';
import { cleDeFixture } from './noyau.testkit';
import type { CascadeStep } from './pendings';
import { FLOWS } from './rollFlowSpecs';
import { bandRowOfStep, monoStep } from './rollSeam';
import { fermeturesDuFlux } from './verbesOuverts';

type Talent = NonNullable<LivreDeTest['talents.json']>[number];
const COEURS = ['4e', '5e'] as const;
const DECIDEUR = 'decideur-de-fixture';
const VOISIN = 'voisin-de-fixture';
const MARIN = 'marin-de-fixture';
const SORT = 'sort-de-fixture';
const GARDIEN = 'gardien-de-fixture';
const etat = (id: string, on: 'caster' | 'target' = 'target') => ({ kind: 'effet', effet: { type: 'ops', on, ops: [{ op: 'condition', id: { id } }] } });
const SUR_LE_CALME = { op: 'issueDeSeance', issues: ['reussite', 'echec'], moment: 'toutMoment', contexte: 'psych' } as const;
const SUR_LA_MER = { op: 'issueDeSeance', issues: ['reussite'], moment: 'toutMoment', contexte: 'tempeteEnMer', dr: 3 };

const catalogue = (coeur: Coeur): Catalogue => catalogueAvec({ 'talents.json': [
  { id: DECIDEUR, passive: [SUR_LE_CALME], effects: [{ trigger: 'onIssueChoisie', on: 'soi', flow: etat('sonne') }] },
  { id: VOISIN, effects: [{ trigger: 'onIssueChoisie', on: 'soi', flow: etat('a-terre') }] },
  { id: MARIN, passive: [SUR_LA_MER] },
  { id: GARDIEN, specs: [{ id: 'corruption', label: 'corruption' }], passive: [{ op: 'issueDeSeance', issues: ['reussite'], moment: 'toutMoment', menaceDeLInstance: true }],
    effects: [{ trigger: 'onIssueChoisie', on: 'soi', flow: etat('sonne') }] },
].map((t) => ({ type: 'talents', label: t.id, source: sourceDuCoeur(coeur), max: 1, test: null, ...t }) as unknown as Talent),
  'spells.json': [{ id: SORT, label: SORT, type: 'spells', ecole: 'Magie des Arcanes', family: 'arcane', subType: null, cn: 0, desc: '', source: sourceDuCoeur(coeur),
    range: { kind: 'distance', value: 30, unit: 'm' }, target: { kind: 'count', n: 1 }, duration: { kind: 'instant' } }],
} as never, { regles: {}, coeur });

const banc = (coeur: Coeur = '4e', talents: Combatant['talents'] = [VOISIN, DECIDEUR, MARIN].map((talentId) => ({ talentId, times: 1 }))): Banc => {
  const cat = catalogue(coeur);
  const b = ouvrirLeBanc({ catalogue: cat });
  const h = combattantDeTest({ id: 'H', kind: 'heros', fortune: 2, fate: 2, resilience: 2, talents });
  h.characteristics.force = 40;
  b.setState({ party: [h], battle: null, mode: 'exploration', journal: [], pendingTest: null });
  return b;
};
const lui = (b: Banc): Combatant => b.getState().party[0];
const ouvrir = (b: Banc, contexte: ContexteDeTest | undefined, reussite: Flow = EMPTY_FLOW, echec: Flow = EMPTY_FLOW): void => {
  runFlow(b.getState, b.setState, testFlow({ characteristic: 'force', difficulty: 'intermediaire', noSupport: true, ...(contexte ? { contexte } : {}) }, reussite as never, echec as never));
};
const issue = (b: Banc) => { const { success, sl } = garanti(b.getState().pendingTest, 'test', 'Test ouvert'); return { success, sl }; };
const offertes = (b: Banc, flux: 'test' | 'cascade' = 'test', pid?: string) =>
  (['reussite', 'echec'] as const).map((i) => FLOWS[flux].fermetureDeLIssue(b.getState, i, pid));

const etape = (b: Banc): CascadeStep => garanti(monoStep({
    id: 'e', kind: 'fouilleDuSite', actor: lui(b), label: 'e', rollLabel: 'e', difficulty: 'intermediaire', stake: flowStakeRef('site-decouverte'),
    ligne: { test: { characteristic: 'force' } }, contexte: 'psych',
  } as never, b.getState().catalogue), 'e', 'étape');

afterEach(() => { vi.restoreAllMocks(); });

describe('l’issue décidée selon le contexte du Test', () => {
  it.each(COEURS)('au cœur %s : offerte au seul contexte de l’op, la réussite à 0 DR, l’échec à 0 DR d’échec, un usage pour les deux', (coeur) => {
    for (const [i, success] of [['reussite', true], ['echec', false]] as const) {
      const b = banc(coeur);
      ouvrir(b, 'course');
      expect(offertes(b), 'autre contexte').toEqual(['sansIssueOfferte', 'sansIssueOfferte']);
      b.getState().jetLancer('test');
      b.getState().jetValider('test');
      ouvrir(b, 'psych');
      expect(offertes(b)).toEqual([null, null]);
      b.getState().jetDeciderLIssue('test', i);
      expect(issue(b), i).toEqual({ success, sl: 0 });
      expect(lui(b).usagesDeSeance).toEqual({ [DECIDEUR]: 1 });
      b.getState().jetValider('test');
      ouvrir(b, 'psych');
      expect(offertes(b), 'l’usage pris').toEqual(['sansIssueOfferte', 'sansIssueOfferte']);
    }
  });

  it('le DR de l’op est celui de la réussite', () => {
    const b = banc();
    ouvrir(b, 'tempeteEnMer');
    expect(offertes(b)).toEqual([null, 'sansIssueOfferte']);
    b.getState().jetDeciderLIssue('test', 'reussite');
    expect(issue(b)).toEqual({ success: true, sl: 3 });
  });

  it('la réussite d’office aux Tests d’une Compétence se décide sans compte, à chaque Test et sans clore d’usage (ADE3 16 l.19)', () => {
    const b = banc();
    lui(b).activeEffects = [{ label: 'Promesse', bonus: 0, duration: { scale: 'adventure' }, passive: [{ op: 'reussiteDOffice', skills: ['ragot'] }] }] as never;
    const ouvrirAu = (id: string) => runFlow(b.getState, b.setState, testFlow({ skill: { id }, difficulty: 'intermediaire', noSupport: true }, EMPTY_FLOW as never, EMPTY_FLOW as never));
    for (const _ of [1, 2]) {
      ouvrirAu('ragot');
      expect(offertes(b)).toEqual([null, 'sansIssueOfferte']);
      b.getState().jetDeciderLIssue('test', 'reussite');
      expect(issue(b)).toEqual({ success: true, sl: 0 });
      b.getState().jetValider('test');
    }
    expect([lui(b).usagesDeSeance, lui(b).conditions]).toEqual([undefined, []]);
    ouvrirAu('charme');
    expect(offertes(b)).toEqual(['sansIssueOfferte', 'sansIssueOfferte']);
  });

  it.each([
    ['4e', { sl: 1, drDeSequelle: -1, drDeReussite: 2 }, { sl: -1, drDeSequelle: -1, drDeReussite: 2 }],
    // CRB 024 l.58-63
    ['5e', { sl: 1, drDeSequelle: 1, drDeReussite: undefined }, { sl: 0, drDeSequelle: 1, drDeReussite: undefined }],
  ] as const)('au cœur %s : l’issue décidée compte et range les parts de DR de son porteur, l’échec les seules parts de toute issue', (coeur, reussite, echec) => {
    const drBonus = [{ characteristic: 'force', bonus: -1 }, { characteristic: 'force', bonus: 2, surReussite: true }];
    const decidee = (i: 'reussite' | 'echec') => {
      const b = banc(coeur);
      lui(b).activeEffects = [{ label: 'Porte', bonus: 0, duration: { scale: 'adventure' }, drBonus }] as never;
      ouvrir(b, 'psych');
      b.getState().jetDeciderLIssue('test', i);
      const { success, sl, drDeSequelle, drDeReussite } = garanti(b.getState().pendingTest, 'test', 'Test ouvert');
      return { success, sl, drDeSequelle, drDeReussite };
    };
    expect(decidee('reussite')).toEqual({ success: true, ...reussite });
    expect(decidee('echec')).toEqual({ success: false, ...echec });
  });

  it('le dé tombé, une réussite se change en échec, et un échec ne s’échoue pas', () => {
    const b = banc();
    ouvrir(b, 'psych');
    imposerLesD100(3);
    b.getState().jetLancer('test');
    expect([issue(b).success, offertes(b)], 'prémisse : réussi').toEqual([true, ['jetReussi', null]]);
    b.getState().jetDeciderLIssue('test', 'echec');
    expect(issue(b)).toEqual({ success: false, sl: 0 });
    const autre = banc();
    ouvrir(autre, 'psych');
    imposerLesD100(97);
    autre.getState().jetLancer('test');
    expect(offertes(autre)).toEqual([null, 'jetRate']);
  });

  /** Un Test de Langue du héros de `coeur` à qui la langue manque : un échec automatique. CRB 038 l.302 */
  const sansLangue = (coeur: Coeur): Banc => {
    const b = banc(coeur);
    lui(b).skills = [{ id: 'langue', spec: 'reikspiel', characteristic: 'intelligence', advances: 10 }];
    lui(b).traumas = avecSequelles([], [{ traumaId: 'langue-amputee', location: 'tete', crb: true, atteinte: entreeDe('traumas', 'langue-amputee', b.getState().catalogue)?.effetCrb?.atteinte, label: 'Séquelle témoin' }]);
    runFlow(b.getState, b.setState, testFlow({ skill: { id: 'langue', spec: 'reikspiel' }, difficulty: 'intermediaire', noSupport: true, contexte: 'psych' }, EMPTY_FLOW as never, EMPTY_FLOW as never));
    return b;
  };

  it.each([3, 97])('l’échec imposé, au dé %i, ne survit pas à l’issue qui le remplace', (de) => {
    const b = sansLangue('5e');
    imposerLesD100(de);
    b.getState().jetLancer('test');
    expect(b.getState().pendingTest, 'prémisse : échec imposé').toMatchObject({ success: false, echecImpose: true });
    b.getState().jetDeciderLIssue('test', 'reussite');
    expect([issue(b).success, b.getState().pendingTest?.echecImpose]).toEqual([true, undefined]);
  });

  it.each(COEURS)('au cœur %s : l’échec imposé, même à un dé bas, se lit raté et ferme Chance, Pacte, inversion, Résilience et dé choisi', (coeur) => {
    const b = sansLangue(coeur);
    expect(fermeturesDuFlux(b.getState(), 'test').forcerLaReussite, 'avant le jet').toBe('jetImpose');
    b.getState().jetForcerLaReussite('test');
    expect([b.getState().pendingTest?.roll ?? null, lui(b).resilience]).toEqual([null, 2]);
    imposerLesD100(3);
    b.getState().jetLancer('test');
    expect(FLOWS.test.outcomeOf(b.getState, undefined)).toMatchObject({ won: false, echecImpose: true });
    const { relancer, ajouterUnDR, pactiser, forcerLaReussite, imposerLeResultat, inverser } = fermeturesDuFlux(b.getState(), 'test');
    expect([relancer, ajouterUnDR, pactiser, forcerLaReussite, imposerLeResultat, inverser])
      .toEqual(['jetImpose', 'jetImpose', 'jetImpose', 'jetImpose', 'jetImpose', coeur === '4e' ? 'jetImpose' : 'nonOffert']);
    const pose = b.getState().pendingTest;
    b.getState().jetRelancer('test');
    b.getState().jetAjouterUnDR('test');
    b.getState().jetPactiser('test');
    b.getState().jetForcerLaReussite('test');
    b.getState().jetImposerLeResultat('test', 1);
    expect(b.getState().pendingTest).toEqual(pose);
    expect([lui(b).fortune, lui(b).resilience]).toEqual([2, 2]);
  });

  it('elle ferme la relance, le DR de Chance, le Pacte, la Résilience et le dé choisi', () => {
    const b = banc();
    ouvrir(b, 'psych');
    imposerLesD100(97);
    b.getState().jetLancer('test');
    const avant = fermeturesDuFlux(b.getState(), 'test');
    expect([avant.relancer, avant.ajouterUnDR, avant.pactiser, avant.forcerLaReussite], 'prémisse : offerts').toEqual([null, null, null, null]);
    b.getState().jetDeciderLIssue('test', 'reussite');
    const { relancer, ajouterUnDR, pactiser, forcerLaReussite, imposerLeResultat, deciderLIssue } = fermeturesDuFlux(b.getState(), 'test');
    expect([relancer, ajouterUnDR, pactiser, deciderLIssue]).toEqual(['jetImpose', 'jetImpose', 'jetImpose', 'jetImpose']);
    expect([forcerLaReussite, imposerLeResultat]).not.toContain(null);
    const pose = b.getState().pendingTest;
    b.getState().jetRelancer('test');
    b.getState().jetAjouterUnDR('test');
    b.getState().jetPactiser('test');
    b.getState().jetForcerLaReussite('test');
    b.getState().jetImposerLeResultat('test', 1);
    expect(b.getState().pendingTest).toEqual(pose);
    expect([lui(b).fortune, lui(b).resilience]).toEqual([2, 2]);
  });

  it('l’usage pris se dit au journal, une fois, au nom de son entité ; refusé, il ne s’y dit pas', () => {
    const b = banc();
    const dits = () => b.getState().journal.filter((e) => e.sorte === 'usageDeSeance');
    ouvrir(b, 'course');
    b.getState().jetDeciderLIssue('test', 'reussite');
    expect(dits(), 'refusé').toEqual([]);
    b.getState().jetLancer('test');
    b.getState().jetValider('test');
    ouvrir(b, 'psych');
    b.getState().jetDeciderLIssue('test', 'echec');
    expect(dits()).toEqual([expect.objectContaining({ source: { category: 'talents', id: DECIDEUR } })]);
  });

  it('un geste par issue, la réussite d’un Test de Corruption nommée comme à sa maquette validée', () => {
    const gestes = gestesDeLaFenetre(garanti((MODAL_DEFS as readonly ModalDef[]).find((m) => m.key === 'corruption'), 'corruption', 'fenêtre')).filter((g) => g.verbe === 'jetDeciderLIssue');
    expect(gestes.map((g) => [cleDuGeste(g), libelleDuGeste(g, catalogueDuProcessus())])).toEqual([['jetDeciderLIssue@corruption#reussite', 'Résistance'], ['jetDeciderLIssue@corruption#echec', 'Échouer d’office']]);
  });

  it.each([
    ['mono', 'reussite', { success: true, sl: 4 }], ['mono', 'echec', { success: false, sl: 0 }],
    ['bande', 'reussite', { success: true, sl: 4 }], ['bande', 'echec', { success: false, sl: 0 }],
  ] as const)('à une rangée d’un Test étendu (%s, %s) : la réussite vaut ce qui lui manque, l’échec 0', (forme, i, attendu) => {
    const b = banc();
    const nu = etape(b);
    const e = forme === 'mono' ? { ...nu, extendedDrTarget: 6, extendedDrDone: 2 }
      : { id: 'e', kind: cleDeFixture('bande'), aggregate: 'none', participants: [{ ...bandRowOfStep(nu), extendedDrTarget: 6, extendedDrDone: 2 }] } as never;
    b.setState({ pendingCascade: cascadeDeTest([e]) });
    if (forme === 'mono') b.getState().jetDeciderLIssue('cascade', i, 'e'); else b.getState().jetDeciderLIssue('cascadeEnBande', i, 'H');
    const p = b.getState().pendingCascade!.participants[0];
    expect(forme === 'mono' ? p.result : p.participants![0].result).toMatchObject(attendu);
  });
});

describe('ce que l’usage déclenche à la clôture du Test (HEPG 17 l.21)', () => {
  const posees = (b: Banc) => ['sonne', 'a-terre'].map((id) => hasCondition(lui(b), id));

  it.each(['reussite', 'echec'] as const)('Test simple, %s : les seuls effets de l’entité dont vient l’usage, après les conséquences du Test', (i) => {
    const b = banc();
    const suite = { kind: 'effet', effet: { type: 'ops', on: 'groupe', ops: [{ op: 'condition', id: { id: 'aveugle' } }, { op: 'removeCondition', id: { id: 'sonne' }, all: true }] } } as unknown as Flow;
    ouvrir(b, 'psych', suite, suite);
    b.getState().jetDeciderLIssue('test', i);
    expect(posees(b), 'avant la clôture').toEqual([false, false]);
    b.getState().jetValider('test');
    expect(posees(b)).toEqual([true, false]);
    expect(hasCondition(lui(b), 'aveugle'), 'la suite du Test, qui lève Sonné, s’est jouée d’abord').toBe(true);
  });

  it('un Test jeté, issue non décidée, ne déclenche rien', () => {
    const b = banc();
    ouvrir(b, 'psych');
    b.getState().jetLancer('test');
    b.getState().jetValider('test');
    expect(posees(b)).toEqual([false, false]);
  });

  it.each(['mono', 'bande'] as const)('à la clôture de la cascade (%s)', (forme) => {
    const b = banc();
    const nu = etape(b);
    b.setState({ pendingCascade: cascadeDeTest([forme === 'mono' ? { ...nu, kind: cleDeFixture('mono') } : { id: 'e', kind: cleDeFixture('bande'), aggregate: 'none', participants: [bandRowOfStep(nu)] } as never]) });
    if (forme === 'mono') b.getState().jetDeciderLIssue('cascade', 'echec', 'e'); else b.getState().jetDeciderLIssue('cascadeEnBande', 'echec', 'H');
    expect(posees(b), `${forme} : avant la clôture`).toEqual([false, false]);
    b.getState().jetValider('cascade');
    expect(posees(b), forme).toEqual([true, false]);
  });

  it('Test de Corruption et opposition à un sort', () => {
    const corrompu = banc('4e', [{ talentId: VOISIN, times: 1 }, { talentId: GARDIEN, spec: 'corruption', times: 1 }]);
    applyEffects(corrompu.getState, corrompu.setState, [{ type: 'corruptionExposure', level: 'mineure', nature: 'physique', heroId: 'H' }]);
    corrompu.getState().jetDeciderLIssue('corruption', 'reussite');
    corrompu.getState().jetValider('corruption');
    expect(posees(corrompu), 'corruption').toEqual([true, false]);

    const b = banc();
    const jet = { roll: 90, target: 45, base: 45, sl: drFixe(-5) };
    b.setState({
      battle: { combatants: [lui(b), combattantDeTest({ id: 'B', kind: 'ennemi' })], order: ['H', 'B'], turn: 0, round: 1, log: [], over: null },
      pendingCast: { casterId: 'B', targetId: 'H', spellId: SORT, missile: false, result: { cast: true, ...jet, isCritical: false, isFumble: false, success: verdictFixe(true) } },
      pendingCastOpposition: { test: { characteristic: 'force-mentale' }, contexte: 'psych', participants: [{ id: 'H', interactive: true, result: null }] },
    } as never);
    b.getState().jetDeciderLIssue('opposition', 'reussite', 'H');
    expect(b.getState().pendingCastOpposition?.participants[0].decidee, 'prémisse : décidée').toMatchObject({ issue: 'reussite' });
    b.getState().jetValider('opposition');
    expect(hasCondition(b.getState().battle!.combatants[0], 'sonne'), 'opposition').toBe(true);
  });
});
