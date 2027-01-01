import { draineCascade } from './cascade.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { type EntreeDuJournal } from '../engine/journal';
import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import { emitCombatEvent } from './combatEvents';
import { applyCoupCritiqueSec } from './combat/critiquesDuCoup';
import { instantaneAvantLeCoup } from './combat/critique';
import { traits } from '../data';
import { setDataset } from '../data/overrides';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { seedBattleRng } from './battleRng';

import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { hasCondition } from '../engine/conditions';
import type { Combatant, Weapon } from '../engine/types';
import type { TriggeredEffect } from '../engine/flowCore';
import type { EffectTrigger } from '../engine/flowCore';
import { blessuresSurLeProfil, blessuresDeBase, profilDeTest } from '../engine/combattantDeTest.testkit';
import { COND } from '../engine/etatsNommes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * #316 — les triggers ORPHELINS (jamais émis) sont CÂBLÉS au bus (`emitCombatEvent`) à leur
 * site naturel : `onAttackResolved` (résolution d'attaque), `onCastResolved` (incantation résolue),
 * `onMiscast` (Imparfaite), `onCharged` (charge subie), et 7bis `onCrit` sur Critique OPPOSÉ. Preuve :
 * un effet de DONNÉE synthétique posé sur chaque trigger SE DÉCLENCHE via le bus.
 */

const bare = (over: Partial<Combatant> = {}): Combatant => (blessuresSurLeProfil({
  id: 'c', name: 'C', camp: 'ennemis',
  characteristics: profilDeTest({ force: 35, endurance: 35 }),
  wounds: blessuresDeBase(15), advantage: elanFixe(0), conditions: [], skills: [], talents: [], traits: [],
  weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, items: [],
  ...over,
}) as unknown as Combatant);

/** Stub du getter d’état (`Get`) exposant une battle minimale + pas de scène. */
const stub = (c: Combatant) => (() => ({ battle: { combatants: [c] }, scene: undefined })) as never;
const empetre = (c: Combatant) => c.conditions.find((x) => x.id === 'empetre');

/** Enregistre un trait synthétique (`effects` sur `trigger`) et le pose sur un combattant nu. */
function withSyntheticTrait(id: string, effects: TriggeredEffect[]): Combatant {
  setDataset('traits', [...traits, { id, label: id, effects } as never]);
  banc = ouvrirLeBanc();
  return bare({ traits: [{ id }] } as Partial<Combatant>);
}
const SELF_EMPETRE: TriggeredEffect = {
  trigger: 'onHit', on: 'soi',
  flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'empetre' }, value: 1 }] } },
};

const TRAITS_LIVRES = [...traits];

describe('#316 — triggers orphelins câblés au bus (émission + déclenchement de donnée)', () => {
  afterEach(() => { setDataset('traits', TRAITS_LIVRES); });

  it.each<[EffectTrigger, string]>([
    ['onAttackResolved', 'synth-onattackresolved'],
    ['onCastResolved', 'synth-oncastresolved'],
    ['onInvocation', 'synth-oninvocation'],
    ['onMiscast', 'synth-onmiscast'],
    ['onSortSubi', 'synth-onsortsubi'],
    ['onSortDissipe', 'synth-onsortdissipe'],
    ['onSonSortDissipe', 'synth-onsonsortdissipe'],
    ['onRituelRompu', 'synth-onrituelrompu'],
    ['onSortAdverse', 'synth-onsortadverse'],
  ])('un effet de donnée sur %s SE DÉCLENCHE via emitCombatEvent', (trigger, id) => {
    const c = withSyntheticTrait(id, [{ ...SELF_EMPETRE, trigger }]);
    emitCombatEvent(trigger, { get: stub(c), set: (() => {}) as never, battle: {} as never, self: c, audience: [c], sink: () => {}, triggerCtx: {} });
    expect(empetre(c)?.value).toBe(1);
  });

  it('onCharged (point 4) : un effet de donnée se déclenche via le bus, un Flow qui accorde une attaque gratuite y est sauté (LDB 10 l.498)', () => {
    // Le seul émetteur d'un Flow `flowHasFreeAttack` est `resolveFreeAttacks` (reaction-une-offre.hors-store.test.ts) :
    // le bus ne joue ni son attaque ni ses autres ops.
    const c = withSyntheticTrait('synth-oncharged', [
      { ...SELF_EMPETRE, trigger: 'onCharged' },
      {
        trigger: 'onCharged', on: 'soi',
        flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [
          { op: 'condition', id: { id: 'a-terre' }, value: 1 },
          { op: 'grantFreeAttack', when: 'immediate' } as never,
        ] } },
      },
    ]);
    emitCombatEvent('onCharged', { get: stub(c), set: (() => {}) as never, battle: {} as never, self: c, audience: [c], sink: () => {}, triggerCtx: {} });
    expect(empetre(c)?.value).toBe(1);
    expect(c.conditions.map((x) => x.id)).toEqual(['empetre']);
    expect(c.freeAttacksThisRound).toBeUndefined();
  });
});

/**
 * 7bis (#316) : un Coup Critique OPPOSÉ (LDB 14 l.3 — double au Test opposé) est une Blessure Critique ;
 * `applyCoupCritiqueSec` émet `onCrit` via le bus → les Atouts d'arme « sur Critique » (Taillade
 * → Hémorragique, AA 49 l.11) s'appliquent, avec l'arme RÉELLE de l'attaquant (weaponObj).
 */
describe('7bis — applyCoupCritiqueSec émet onCrit (Taillade sur Critique opposé)', () => {
  const taillade = (): Weapon => ({ label: 'Hache de Taillade', type: 'melee', damage: { plusBF: true, flat: 6 }, qualities: [{ id: 'taillade' }] } as Weapon);

  it('un Critique opposé de l’attaquant Taillade → la victime gagne Hémorragique', () => {
    seedBattleRng(3);
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    H.armour = { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }; // pas de PA déviable → application directe
    E.weapons = [taillade()];
    banc.setState({ battle: { ...b } });

    const log: EntreeDuJournal[] = [];
    applyCoupCritiqueSec(banc.getState, banc.setState, H, 40, 'double', { attackerId: E.id, weapon: 'Hache de Taillade', weaponObj: taillade() }, log, E, instantaneAvantLeCoup(H));
    draineCascade(banc.getState);

    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(hasCondition(h, COND.hemorragique)).toBe(true); // onCrit émis par le bus → Taillade appliquée
  });
});
