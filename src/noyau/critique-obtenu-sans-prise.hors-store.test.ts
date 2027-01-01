/**
 * Le Critique OBTENU au jet reste un fait du jet ; l'effet nul passe par `sansPrise` (#1595 c.6229550544).
 * LDB 13 l.183 ; LDB 62 l.246 ; LDB 85 l.98 ; LDB 85 l.134 ; LDB 14 l.157.
 */
import { elanFixe } from '../engine/elan.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import { applyAttackResult } from './combat/toucheDuCoup';
import { draineCascade } from './cascade.testkit';
import { bus, EVT } from './bus';
import { type AttackResult } from '../engine/modeDeCombat';
import type { Combatant, Weapon } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { rederivePassiveAttack } from '../engine/attaqueSansOpposition';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const CHARS = { 'capacite-de-combat': 45, 'capacite-de-tir': 45, force: 40, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };

const mk = (camp: Combatant['camp'], id: string, over: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id, label: id, camp, characteristics: { ...CHARS },
    wounds: blessuresDeBase(30), advantage: elanFixe(0), conditions: [], traumas: [], criticalWounds: 0,
    weapons: [], items: [], skills: [], talents: [], traits: [], movement: 4, bodyShape: 'humanoide',
    pos: { x: 0, y: 0 }, fate: 0, engagedWith: [], size: 'moyenne', important: true,
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...over,
  }) as unknown as Combatant);

function setBattle(combatants: Combatant[]): void {
  const battle = {
    combatants, order: combatants.map((c) => c.id), baseOrder: combatants.map((c) => c.id),
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({ battle, mode: 'battle', scene: emptyScene('scene-test'), gameTime: 720, party: [], journal: [], pendingCascade: null, pendingFateSave: null, pendingLogQueue: [] });
}

const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as unknown as Weapon;

/** Double réussi (LDB 13 l.183), par la couture du jeu (`rederivePassiveAttack` → `applyHit`). */
const doubleReussi = (h: Combatant, cible: Combatant): AttackResult =>
  rederivePassiveAttack(h, cible, epee, { roll: 44, target: 90, success: true, sl: 4, isDouble: true } as never, 'melee', {}, 'corps');

/** La touche FINALE telle que le jeu l'émet, et les étapes jouées. */
function frappe(h: Combatant, cible: Combatant, res: AttackResult, grapple = false): { finale: AttackResult; etapes: string[] } {
  let finale: AttackResult | undefined;
  const lache = bus.on(EVT.ANIM_ATTACK, (p) => { if (p.kind === 'melee' && p.to === cible.id) finale = p.result; });
  applyAttackResult(banc.getState, banc.setState, h, cible, epee, res, { suite: { passe: PASSE, ...(grapple ? { grapple } : {}) } });
  const etapes = draineCascade(banc.getState, 200, (st) => (st.kind === 'sauvegarde' ? 9 : undefined));
  lache();
  expect(finale, 'la touche finale est émise').toBeDefined();
  return { finale: finale!, etapes };
}

const vivant = (id: string): Combatant => banc.getState().battle!.combatants.find((c) => c.id === id)!;

beforeEach(() => {
  banc.setState({ battle: null, party: [], journal: [], pendingCascade: null });
});

describe('Critique obtenu, touche sans prise', () => {
  it('Éthéré, arme non magique, double : Critique obtenu, sansPrise « ethere », aucun Critique compté', () => {
    const h = mk('groupe', 'h');
    const spectre = mk('ennemis', 'spectre', { pos: { x: 1, y: 0 }, traits: [{ id: 'ethere' }] as never });
    setBattle([h, spectre]);
    const res = doubleReussi(h, spectre);
    expect(res).toMatchObject({ hit: true, critical: true, sansPrise: 'ethere', woundsLost: 0 });
    const { finale, etapes } = frappe(h, spectre, res);
    expect(finale).toMatchObject({ critical: true, sansPrise: 'ethere' });
    expect(finale.critiques ?? 0).toBe(0);
    expect(etapes.filter((k) => k === 'critique' || k === 'deviation')).toEqual([]);
    expect(vivant(spectre.id).criticalWounds ?? 0).toBe(0);
    expect(vivant(spectre.id).wounds.current).toBe(30);
  });

  it('sauvegarde démoniaque réussie sur un double : Critique obtenu, sansPrise « sauvegarde », aucun Critique compté', () => {
    const h = mk('groupe', 'h');
    const demon = mk('ennemis', 'demon', { pos: { x: 1, y: 0 }, traits: [{ id: 'demoniaque', value: 8 }] as never });
    setBattle([h, demon]);
    const { finale, etapes } = frappe(h, demon, doubleReussi(h, demon));
    expect(etapes).toContain('sauvegarde');
    expect(finale).toMatchObject({ hit: true, critical: true, sansPrise: 'sauvegarde' });
    expect(finale.critiques ?? 0).toBe(0);
    expect(etapes.filter((k) => k === 'critique' || k === 'deviation')).toEqual([]);
    expect(vivant(demon.id).criticalWounds ?? 0).toBe(0);
    expect(vivant(demon.id).wounds.current).toBe(30);
  });

  it('Empoignade sur un double : le Critique du jet est conservé, sansPrise « empoignade », aucune Blessure', () => {
    const h = mk('groupe', 'h', { engagedWith: ['proie'] as never });
    const proie = mk('ennemis', 'proie', { pos: { x: 1, y: 0 }, engagedWith: ['h'] as never });
    setBattle([h, proie]);
    const { finale, etapes } = frappe(h, proie, doubleReussi(h, proie), true);
    expect(finale).toMatchObject({ hit: true, critical: true, sansPrise: 'empoignade', woundsLost: 0 });
    expect(finale.critiques ?? 0).toBe(0);
    expect(etapes.filter((k) => k === 'critique' || k === 'deviation')).toEqual([]);
    expect(vivant(proie.id).criticalWounds ?? 0).toBe(0);
    expect(vivant(proie.id).wounds.current).toBe(30);
  });

  it('Empoignade déclarée contre une Structure : ignorée, le coup inflige ses Dégâts (#1595 c.6230022636)', () => {
    const h = mk('groupe', 'h');
    const mur = mk('ennemis', 'mur', { pos: { x: 1, y: 0 }, bodyShape: 'structure', important: false });
    setBattle([h, mur]);
    const res = rederivePassiveAttack(h, mur, epee, { roll: 21, target: 90, success: true, sl: 6, isDouble: false } as never, 'melee', {}, 'corps');
    const { finale } = frappe(h, mur, res, true);
    expect(finale.hit).toBe(true);
    expect(finale.sansPrise).toBeUndefined();
    expect(finale.woundsLost).toBeGreaterThan(0);
    expect(vivant(mur.id).wounds.current).toBeLessThan(30);
    expect(vivant(mur.id).grapplingWith ?? []).toEqual([]);
    expect(vivant(h.id).grapplingWith ?? []).toEqual([]);
    expect(vivant(mur.id).conditions.map((c) => c.id)).not.toContain('empetre');
  });
});
