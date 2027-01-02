/**
 * Un Sort qui finit finit tout entier, à son échéance, dissipé ou levé par l'op `leverLEffetDurable` : effets, pions
 * d'État, contrecoups d'incantation, zones et créatures partent, sa fin se joue une fois sous son lanceur ; ce que ses
 * effets déclenchés posent sur un tiers finit avec lui. LDB 46 l.96, l.122, l.163 ; LDB 48 l.647 ; LDB 85 l.134
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { findSpellById, type SpellData } from '../data';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { stacks } from '../engine/pionsDEtat';
import { projeterLesEtats } from '../engine/conditions';
import { dispellableSpellsOn, dissipateSpell, sortsActifs } from '../engine/dispel';
import type { Flow } from '../engine/flowCore';
import { castBlockedBy } from '../engine/canauxDeMagie';
import { type CastResult } from '../engine/magic';
import { applyOps } from '../engine/ops';
import { opSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from '../engine/ops/contexte';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { garanti } from '../lib/garanti';
import { testScene } from '../scenes/scene.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';
import { avanceEtapeCascade } from './cascade.testkit';
import { jouerLesFinsDEffet } from './combat/testsSubis';
import { runCombatFlow } from './combat/triggeredTest';
import { donnerUnTourNeuf, heroFaceAUnEnnemi } from './combatDeTest.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { franchirLeTour } from './combat/passageDuTour';
import { fireTriggers } from './declenchement';
import { sourcesDEtats } from './triggeredEffects';
import { PASSE } from './laissezPasser.testkit';
import { COND } from '../engine/etatsNommes';

const S = 'sort-de-la-levee';
const effet = (on: 'target' | 'caster', ...ops: GameOp[]): Flow => ({ kind: 'effet', effet: { type: 'ops', on, ops } }) as Flow;
const EXTENUE: GameOp = { op: 'condition', id: { id: COND.extenue } };
const LEVER: GameOp = { op: 'leverLEffetDurable', spell: { id: S as never } };
const SORT = {
  ...findSpellById('alerte')!, id: S, label: 'Sort de la levée', duration: { kind: 'rounds', value: 5 },
  effects: effet('caster', { op: 'zone', shape: 'disc', radiusM: 2 }, { op: 'summon', creature: { id: 'loup' as never }, count: 1, camp: 'lanceur' } as GameOp),
} as unknown as SpellData;
const CAT = catalogueAvec({ 'spells.json': [SORT] }, catalogueDuBanc(SANS_DEROUTE).composition);

let banc: Banc;
let H: Combatant;
let E: Combatant;
beforeEach(() => {
  banc = ouvrirLeBanc({ catalogue: CAT });
  seedBattleRng(42);
  const duel = heroFaceAUnEnnemi(banc, testScene());
  const lu = (id: string) => garanti(banc.getState().battle!.combatants.find((c) => c.id === id), id, 'combattant');
  donnerUnTourNeuf(banc, duel.H.id);
  H = lu(duel.H.id);
  E = lu(duel.E.id);
  H.skills = [...H.skills, { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 40 }];
});

const ctxDuSort = (casterId: string, rounds: number): OpsCtx => ({
  idNeuf: banc.getState().forgerUnId, caster: H, auteurId: H.id, now: banc.getState().gameTime, label: 'Sort de la levée', catalogue: CAT,
  defaultDurationRounds: rounds, sourceSpellId: S, sourceSpell: { spellId: S, ni: 1, casterId, label: 'Sort de la levée' }, source: { kind: 'sort', id: S, lancer: { parId: casterId, dr: 0 } },
});
const poser = (c: Combatant, ops: GameOp[], rounds = 5, casterId = H.id) => applyOps(c, ops, ctxDuSort(casterId, rounds));

const franchirUnRound = () => {
  const { round } = banc.getState().battle!;
  for (let tours = 0; banc.getState().battle!.round === round && tours < 50; tours++) franchirLeTour(banc.getState, banc.setState);
  banc.setState({ pendingCascade: null, pendingRoundStart: null });
};
const dissiper = () => {
  banc.getState().dissiperLeSort(H.id, S, H.id);
  avanceEtapeCascade(banc.getState, (e) => garanti(e.target, e.id, 'cible') - 10);
};
const FINS: [string, number, () => void][] = [
  ['à son échéance', 1, franchirUnRound],
  ['dissipé', 5, dissiper],
  ['levé par l’op', 5, () => runCombatFlow({ get: banc.getState, set: banc.setState, target: E, caster: E, label: 'Levée' }, effet('target', LEVER))],
];

describe('un Sort finit tout entier, de quelque façon qu’il finisse (LDB 46 l.96, l.163)', () => {
  it.each(FINS)('%s : plus d’effet, de pion ni de contrecoup ; son lanceur seul reçoit la fin, une fois', (_cas, rounds, finir) => {
    poser(E, [
      { op: 'condition', id: { id: COND.aveugle }, durationRounds: rounds },
      { op: 'castPenalty', blocked: true, rounds },
      { op: 'atExpiry', flow: effet('caster', EXTENUE) },
    ], rounds);
    expect([stacks(E, COND.aveugle), castBlockedBy(E, 'langue', CAT)]).toEqual([1, 'Sort de la levée']);
    finir();
    expect(E.activeEffects?.filter((e) => e.sourceSpellId === S) ?? []).toEqual([]);
    expect(E.castPenalties ?? []).toEqual([]);
    expect([castBlockedBy(E, 'langue', CAT), stacks(E, COND.aveugle)]).toEqual([null, 0]);
    expect([stacks(H, COND.extenue), stacks(E, COND.extenue)]).toEqual([1, 0]);
  });

  it.each(FINS.map(([cas, rounds, finir]) => [cas, rounds, finir, cas === 'dissipé' ? 1 : 0] as const))('%s : la fin réservée à la Dissipation (LDB 48 l.647)', (_cas, rounds, finir, joue) => {
    poser(E, [{ op: 'atExpiry', flow: effet('target', EXTENUE), surDissipation: true }], rounds);
    finir();
    expect(stacks(E, COND.extenue)).toBe(joue);
  });

  it('À Terre est un fait accompli : ni la Dissipation ni la levée ne relève, et le Sort n’est pas actif pour autant (LDB 47 l.275)', () => {
    poser(E, [{ op: 'condition', id: { id: COND.aTerre } }, { op: 'condition', id: { id: COND.aveugle } }]);
    dissipateSpell([E], S, H.id, [], CAT);
    expect([stacks(E, COND.aTerre), stacks(E, COND.aveugle)]).toEqual([1, 0]);
    applyOps(E, [LEVER], { idNeuf: banc.getState().forgerUnId, auteurId: null, catalogue: CAT });
    expect(stacks(E, COND.aTerre)).toBe(1);
    const special = catalogueAvec({ 'spells.json': [{ ...SORT, duration: { kind: 'special', texte: 'Spéciale' } } as SpellData] }, CAT.composition);
    expect(sortsActifs([E], [], special)).toEqual([]);
  });

  it('À Terre que son Sort borne ou porte finit avec lui (LDB 46 l.163)', () => {
    for (const plus of [{ durationRounds: 3 }, { carried: true as const }]) {
      poser(E, [{ op: 'condition', id: { id: COND.aTerre }, ...plus }]);
      expect(stacks(E, COND.aTerre)).toBe(1);
      dissipateSpell([E], S, H.id, [], CAT);
      expect(stacks(E, COND.aTerre)).toBe(0);
    }
  });

  it('le pion sans durée survit à l’échéance de l’effet, pas à la levée ; celui d’une autre cause survit à tout', () => {
    poser(E, [{ op: 'condition', id: { id: COND.hemorragique } }, { op: 'testMod', amount: -10 }], 1);
    applyOps(E, [{ op: 'condition', id: { id: COND.hemorragique } }], { idNeuf: banc.getState().forgerUnId, auteurId: null, catalogue: CAT });
    franchirUnRound();
    expect(stacks(E, COND.hemorragique)).toBe(2);
    expect(opSansObjet(E, LEVER, { catalogue: CAT })).toBeNull();
    applyOps(E, [LEVER], { idNeuf: banc.getState().forgerUnId, auteurId: null, catalogue: CAT });
    expect(stacks(E, COND.hemorragique)).toBe(1);
    expect(opSansObjet(E, LEVER, { catalogue: CAT })).not.toBeNull();
  });
});

describe('deux lanceurs du même Sort sur une même cible (LDB 46 l.122)', () => {
  const deux = () => { for (const id of [H.id, 'autre']) poser(E, [{ op: 'condition', id: { id: COND.aveugle } }, { op: 'testMod', amount: -10 }], 5, id); };
  const restent = () => [E.activeEffects?.map((e) => e.spell?.casterId), stacks(E, COND.aveugle)];

  it('la Dissipation et l’op jouée par le Sort lèvent celui du leur', () => {
    deux();
    dissipateSpell([E], S, H.id, [], CAT);
    expect(restent()).toEqual([['autre'], 1]);
    poser(E, [{ op: 'condition', id: { id: COND.aveugle } }, { op: 'testMod', amount: -10 }]);
    poser(E, [LEVER]);
    expect(restent()).toEqual([['autre'], 1]);
  });

  it('l’op d’une autre source les lève tous', () => {
    deux();
    applyOps(E, [LEVER], { idNeuf: banc.getState().forgerUnId, auteurId: null, catalogue: CAT });
    expect(restent()).toEqual([[], 0]);
  });
});

describe('ce qu’un effet déclenché pose sur un tiers finit avec le Sort qui le porte (LDB 46 l.122, l.163)', () => {
  beforeEach(() => {
    poser(H, [{ op: 'effetsDeclenches', effects: [{ trigger: 'onAttacked', on: 'victime', flow: effet('target', { op: 'charMod', characteristic: 'sociabilite', mod: -10 } as GameOp) }] }], 3);
    fireTriggers(banc.getState, H, 'onAttacked', { victim: E, set: banc.setState });
  });
  const surLeTiers = () => E.activeEffects?.filter((e) => e.characteristic === 'sociabilite') ?? [];

  it('il en a la durée restante et l’identité, et échoit avec lui', () => {
    expect(surLeTiers()).toMatchObject([{ duration: { scale: 'rounds', left: 3 }, sourceSpellId: S, spell: { spellId: S, casterId: H.id } }]);
    franchirUnRound();
    fireTriggers(banc.getState, H, 'onAttacked', { victim: E, set: banc.setState });
    for (let r = 0; r < 2; r++) franchirUnRound();
    expect([surLeTiers(), H.activeEffects?.some((e) => e.effects)]).toEqual([[], false]);
  });

  it('il se dissipe avec lui', () => {
    dissiper();
    expect(surLeTiers()).toEqual([]);
  });
});

describe('les Dégâts d’un État posé par un Sort blessent l’Éthéré (LDB 85 l.134)', () => {
  const bruler = (...feux: boolean[]) => {
    E.traits = [{ id: 'ethere' }] as never;
    projeterLesEtats(E, []);
    for (const duSort of feux) {
      const ops: GameOp[] = [{ op: 'condition', id: { id: 'hemorragique' as never } }];
      if (duSort) poser(E, ops); else applyOps(E, ops, { idNeuf: banc.getState().forgerUnId, auteurId: null, catalogue: CAT });
    }
    const avant = E.wounds.current;
    fireTriggers(banc.getState, E, 'onRoundEnd', { set: banc.setState, deferInteractiveTest: true });
    return avant - E.wounds.current;
  };
  it('l’État ordinaire ne le blesse pas, celui du Sort si, et lui seul compte', () => {
    expect([bruler(false), bruler(true), bruler(false, true, false)]).toEqual([0, 1, 1]);
  });
  it('un Empoisonné ordinaire ne le blesse pas, et se combat quand même', () => {
    E.traits = [{ id: 'ethere' }] as never;
    applyOps(E, [{ op: 'condition', id: { id: 'empoisonne' as never } }], { idNeuf: banc.getState().forgerUnId, auteurId: null, catalogue: CAT });
    const source = sourcesDEtats(E, CAT).find((s) => s.key === 'cond:empoisonne');
    expect(source?.effects.some((e) => e.flow.kind === 'test')).toBe(true);
    expect(source?.effects.some((e) => e.flow.kind === 'effet')).toBe(false);
  });
});

describe('un Sort dissipé emporte sa zone et ses créatures (LDB 46 l.96, l.163)', () => {
  it('ils s’offrent à la Dissipation, et partent', () => {
    const res: CastResult = { cast: true, roll: 44, target: 60, sl: drFixe(0), isCritical: false, isFumble: false };
    const b = () => banc.getState().battle!;
    const avant = [...b().order];
    applyCast(banc.getState, banc.setState, PASSE, H, [H], SORT, res, false, undefined, {});
    const invoques = () => b().combatants.filter((c) => c.summon).map((c) => c.id);
    expect([b().zones?.length, invoques().length]).toEqual([1, 1]);
    expect(dispellableSpellsOn(b().combatants, b().zones ?? [], () => 1, CAT)).toMatchObject([{ spellId: S, casterId: H.id, carriers: [...invoques(), H.id] }]);
    donnerUnTourNeuf(banc, H.id);
    dissiper();
    expect([b().zones, invoques(), b().order]).toEqual([[], [], avant]);
  });
});

it('la fin d’un effet sans Sort se joue sous son porteur', () => {
  applyOps(E, [{ op: 'atExpiry', flow: effet('caster', EXTENUE) }], { idNeuf: banc.getState().forgerUnId, auteurId: null, catalogue: CAT, defaultDurationRounds: 1, label: 'Potion' });
  jouerLesFinsDEffet(banc.getState, banc.setState, E, E.activeEffects!);
  expect([stacks(H, COND.extenue), stacks(E, COND.extenue)]).toEqual([0, 1]);
});
