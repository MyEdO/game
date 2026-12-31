import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { casesBarrees, type BattleZone } from './monde/zones';
import { isProfane } from '../engine/corruption';
import { hasCondition } from '../engine/conditions';
import { stacks } from '../engine/pionsDEtat';
import { flowPorteUneOp } from '../engine/flowCore';
import { makeRNG } from '../engine/dice';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyCast } from './combat/resolutionDuSort';
import { createHero } from '../engine/character';
import { findSpellById } from '../data';
import { testScene } from '../scenes/scene.testkit';
import type { CastResult } from '../engine/magic';
import type { Combatant } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { drFixe } from '../engine/tests.testkit';
import { PASSE } from './laissezPasser.testkit';
import {
  surLOccupant,
  passerUnRoundDansLesZones,
} from './monde/zones.testkit';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * Protection de Phâ (LDB 48 l.391) — Zone sacrée centrée sur le lanceur (diamètre BFM, durée BFM Rounds) :
 *  (1) les créatures PROFANES (Mort-vivant/Démoniaque, mutées, ou Corruption > BFM+BE) ne peuvent ENTRER
 *      (barrière `qui: profane`) ; (2) celles déjà à l'intérieur gagnent Brisé ENTRETENU (sans empiler) ;
 *  (3) nul gain de Corruption dans la Zone. Implémenté sur le système de Zone existant (op `zone`).
 */
const mk = (over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'c', name: 'C', camp: 'ennemis',
  characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
  wounds: blessuresDeBase(10), advantage: elanFixe(0), conditions: [], skills: [], talents: [], traits: [],
  weapons: [], armour: { corps: 0 }, movement: 4, pos: { x: 5, y: 5 }, groups: [],
  ...over,
})) as unknown as Combatant;

const ward = (over: Partial<BattleZone> = {}): BattleZone => ({
  label: 'Protection de Phâ', tiles: [{ x: 5, y: 5 }], duration: { scale: 'rounds', left: 3 }, barriere: {}, qui: { kind: 'profane', who: 'target' },
  perRound: surLOccupant({ op: 'condition', id: { id: 'brise' }, unlessCondition: { id: 'brise' } }), noCorruption: true, ...over,
});

describe('isProfane (LDB 48 l.391)', () => {
  it('Mort-vivant / Démoniaque (traits) → profane', () => {
    expect(isProfane(mk({ traits: [{ id: 'mort-vivant' }] as never }))).toBe(true);
    expect(isProfane(mk({ traits: [{ id: 'demoniaque' }] as never }))).toBe(true);
  });
  it('porteuse de Mutations → profane', () => {
    expect(isProfane(mk({ mutations: [{ kind: 'physique', label: 'Cornes' }] as never }))).toBe(true);
  });
  it('Corruption > BFM+BE → profane (sinon non)', () => {
    expect(isProfane(mk({ corruption: 7 }))).toBe(true); // BFM 3 + BE 3 = 6 < 7
    expect(isProfane(mk({ corruption: 6 }))).toBe(false);
  });
  it('créature ordinaire → non profane', () => {
    expect(isProfane(mk({ traits: [{ id: 'bestial' }] as never }))).toBe(false);
  });
});

describe('Protection de Phâ — barrière : seuls les profanes ne peuvent entrer', () => {
  it('un profane est bloqué sur les cases de la Zone', () => {
    expect(casesBarrees([ward()], mk({ pos: { x: 3, y: 5 }, traits: [{ id: 'demoniaque' }] as never }), [], null)).toEqual([{ x: 5, y: 5 }]);
  });
  it('un vivant ordinaire n’est PAS bloqué', () => {
    expect(casesBarrees([ward()], mk({ pos: { x: 3, y: 5 }, camp: 'groupe' }), [], null)).toEqual([]);
  });
});

describe('Protection de Phâ — Brisé entretenu aux profanes présents (sans empiler)', () => {
  it('un profane dans la Zone gagne 1 Brisé ; re-tick → reste à 1 (unlessCondition)', () => {
    const demon = mk({ id: 'd', traits: [{ id: 'demoniaque' }] as never, pos: { x: 5, y: 5 } as never });
    passerUnRoundDansLesZones([ward()], [demon], makeRNG(1));
    expect(stacks(demon, COND.brise)).toBe(1);
    passerUnRoundDansLesZones([ward()], [demon], makeRNG(1));
    expect(stacks(demon, COND.brise)).toBe(1); // entretenu, pas empilé
  });
  it('un vivant dans la Zone ne gagne PAS de Brisé (qui : profane)', () => {
    const hero = mk({ id: 'h', camp: 'groupe', pos: { x: 5, y: 5 } as never });
    passerUnRoundDansLesZones([ward()], [hero], makeRNG(1));
    expect(hasCondition(hero, COND.brise)).toBe(false);
  });
  it('un profane HORS de la Zone n’est pas affecté', () => {
    const demon = mk({ id: 'd', traits: [{ id: 'demoniaque' }] as never, pos: { x: 99, y: 99 } as never });
    passerUnRoundDansLesZones([ward()], [demon], makeRNG(1));
    expect(hasCondition(demon, COND.brise)).toBe(false);
  });
});

describe('Protection de Phâ — incantation pose la Zone (intégration applyCast)', () => {
  it('cast self → Zone sacrée centrée sur le lanceur (barrière profane + Brisé + noCorruption + durée BFM)', () => {
    const W = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'W', seed: 3 });
    banc.setState({ party: [W] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    banc.getState().ensemencerLeTirage(5);
    const b = banc.getState().battle!;
    const caster = b.combatants.find((c) => c.label === 'W')!;
    caster.skills.push({ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 });
    caster.characteristics['force-mentale'] = 40; // BFM 4
    caster.pos = { x: 7, y: 7 };
    const ok: CastResult = { cast: true, roll: 30, target: 70, sl: drFixe(0), isCritical: false, isFumble: false };
    applyCast(banc.getState, banc.setState, PASSE, caster, [caster], findSpellById('protection-de-pha')!, ok, false);

    const z = (banc.getState().battle!.zones ?? []).find((x) => x.label === 'Protection de Phâ')!;
    expect(z).toBeTruthy();
    expect(z.barriere).toBeTruthy();
    expect(z.qui).toEqual({ kind: 'profane', who: 'target' });
    expect(z.noCorruption).toBe(true);
    expect(flowPorteUneOp(z.perRound!, (o) => o.op === 'condition' && o.id.id === 'brise')).toBe(true);
    expect(z.duration).toEqual({ scale: 'rounds', left: 4 }); // (BFM 4) Rounds
    expect(z.casterId).toBe(caster.id);
    expect(z.tiles.some((t) => t.x === 7 && t.y === 7)).toBe(true); // centrée sur le lanceur (range self)
  });
});
