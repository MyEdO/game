/**
 * Compte d'invocations d'un Sort de Nécromancie au LANCEMENT (chaîne réelle `castCommitZone` →
 * `applyCast` → `applySummon`), là où `summon-flow.test.ts` couvre `applySummon` seule.
 *
 * Réanimation (LDB 50 l.94) : « Réanimez un nombre de corps égal à Bonus de Force Mentale + DR ».
 * Relever les morts (LDB 50 l.106) : « DR+1 Squelettes sortiront ainsi du sol ».
 * Le DR est celui du Test d'Incantation (LDB 46 l.24) ; NI 8 → un lancement NON focalisé n'aboutit
 * qu'à partir de DR 8 (LDB 46 l.135 : la Focalisation ramène le NI à 0, le DR du Test reste le sien).
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { spawnEnemy } from './monde/spawn';
import { castCommitZone } from './combat/lancement';
import { findSpellById } from '../data';
import { evaluateCasting } from '../engine/testDeMagie';
import { bonus, effectiveChar } from '../engine/characteristics';
import type { Combatant } from '../engine/types';
import type { TestResult } from '../engine/tests';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { incantationPosee } from './incantation.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** Jet d'Incantation FIGÉ (aucun dé) : seul le DR pilote le compte. */
const frozen = (sl: number): TestResult => ({ roll: 11, target: 60, success: verdictFixe(true), sl: drFixe(sl), isDouble: false });

/** Babrakkos, lanceur de Nécromancie du bestiaire (BFM 6, MCLB 60 l.87) + N adversaires DANS la zone posée, et 25 corps autour de son centre. */
function setup(foes: number): Combatant {
  const necro = spawnEnemy({ ref: 'babrakkos' }, 'necro', { x: 5, y: 5 }, sourceDeLaGraine);
  necro.camp = 'ennemis';
  const others = Array.from({ length: foes }, (_, i) =>
    Object.assign(spawnEnemy({ ref: 'humain' }, `foe${i}`, { x: 8 + i, y: 5 }, sourceDeLaGraine), { camp: 'groupe' as const }),
  );
  const corps = Array.from({ length: 25 }, (_, i) =>
    Object.assign(spawnEnemy({ ref: 'humain' }, `corps${i}`, { x: 7 + (i % 3), y: 4 + (Math.floor(i / 3) % 3) }, sourceDeLaGraine), { camp: 'groupe' as const, dead: true }),
  );
  const combatants = [necro, ...others, ...corps];
  const ids = combatants.map((c) => c.id);
  const battle = {
    combatants, order: ids, baseOrder: [...ids], turn: 0, round: 1, action: null, selectedSpellId: null,
    reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as never;
  const scene = {
    id: 's', name: 's', dimensions: { w: 30, h: 30 }, ambiance: 'exterieur',
    layers: [{ z: 0, tiles: new Array(30 * 30).fill('herbe') }],
    entities: [], dialogues: [], triggers: [], encounters: [],
  } as never;
  banc.setState({ battle, scene, party: [], journal: [], pendingCascade: null });
  return banc.getState().battle!.combatants.find((c) => c.id === 'necro')!;
}

/** Pose la zone du sort au DR donné et rend le nombre de créatures invoquées. */
function castAndCount(spellId: string, sl: number, opts: { foes?: number; focused?: boolean } = {}): number {
  const spell = findSpellById(spellId)!;
  const caster = setup(opts.foes ?? 1);
  if (opts.focused ?? true) caster.focus = { spell: spell.id, dr: spell.cn ?? 0 };
  const res = evaluateCasting(caster, spell, frozen(sl), undefined, {});
  if (!res.cast) return -1; // incantation non aboutie (DR < NI)
  banc.setState({
    ...incantationPosee({
      casterId: 'necro', targetId: 'necro', spellId: spell.id, missile: false,
      result: res, zone: { center: null },
    } as never),
  });
  castCommitZone(banc.getState, banc.setState, { x: 8, y: 5 });
  return banc.getState().battle!.combatants.filter((c) => c.summon).length;
}

describe('Nécromancie — compte d’invocations au lancement', () => {
  beforeEach(() => { banc.getState().ensemencerLeTirage(7); });

  it('Réanimation : exactement Bonus de Force Mentale + DR zombies (LDB 50 l.94)', () => {
    const bfm = bonus(effectiveChar(setup(1), 'force-mentale'));
    expect(bfm).toBe(6);
    expect(castAndCount('reanimation', 0)).toBe(bfm);
    expect(castAndCount('reanimation', 3)).toBe(bfm + 3);
  });

  it('Relever les morts : exactement DR + 1 squelettes (LDB 50 l.106)', () => {
    expect(castAndCount('relever-les-morts', 0)).toBe(1);
    expect(castAndCount('relever-les-morts', 4)).toBe(5);
  });

  it('ZdE : le compte est celui du LANCEMENT, jamais multiplié par le nombre de cibles dans la zone', () => {
    const solo = castAndCount('reanimation', 2, { foes: 1 });
    expect(castAndCount('reanimation', 2, { foes: 4 })).toBe(solo);
  });

  it('NI 8 sans Focalisation : le Sort n’aboutit qu’à partir de DR 8 (LDB 46 l.24)', () => {
    expect(castAndCount('reanimation', 7, { focused: false })).toBe(-1);
    const bfm = bonus(effectiveChar(setup(1), 'force-mentale'));
    expect(castAndCount('reanimation', 8, { focused: false })).toBe(bfm + 8);
  });
});
