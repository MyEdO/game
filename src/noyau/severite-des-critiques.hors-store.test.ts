/**
 * Ce qu'un coup ajoute au Tableau des Critiques (`severiteDesCritiques`) : l'arme altérée par *Morsure du loup*, le Projectile
 * magique *Broyeur d'os*. PDTC 35 l.57 ; ADE II 07-16 ; HEPG 30 l.45 ; #7492
 */
import { beforeEach, expect, it } from 'vitest';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { evaluateMissile } from '../engine/testDeMagie';
import { type CastResult } from '../engine/magic';
import { type SpellLike } from '../engine/canauxDeMagie';
import { drFixe } from '../engine/tests.testkit';
import type { Combatant } from '../engine/types';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { tirerLesLocalisations } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { applyCast } from './combat/resolutionDuSort';
import { runCombatFlow } from './combat/triggeredTest';
import type { BattleState } from './etatDeBataille';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { rederivePassiveAttack } from '../engine/attaqueSansOpposition';
import { emptyScene } from './monde/sceneNeuve';

let banc: Banc;
let H: Combatant;
let E: Combatant;
beforeEach(() => {
  banc = ouvrirLeBanc({ cadence: 'manuel' });
  [H, E] = (['groupe', 'ennemis'] as const).map((camp, x) => combattantDeTest({ id: camp, label: camp, camp, pos: { x, y: 0 }, weapons: [] }));
  poserLInventaire(E, [{ ...itemFromTrappingById('arme-simple', idsDeTest)!, uid: 'arme', equipped: true, hand: 'main' } as never]);
  recomputeLoadout(E, banc.getState().catalogue);
  poserLesBlessures(H, { ...blessuresDeBase(12, 12, H), current: 1 });
  const battle: BattleState = { combatants: [H, E], order: [E.id, H.id], baseOrder: [E.id, H.id], turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null };
  banc.setState({ battle, mode: 'battle', scene: emptyScene('severite'), party: [H] });
});
const sort = (id: string): SpellLike => entreeDe('spells', id, banc.getState().catalogue)! as never;
/** Le modificateur du Tableau des Critiques qu'ouvre le coup que vient de recevoir H. */
function modificateur(): number {
  tirerLesLocalisations(banc.getState);
  return banc.getState().pendingCascade!.participants.find((s) => s.kind === 'deviation')!.table!.mod!;
}
function frapper(): number {
  const arme = E.weapons[0];
  applyAttackResult(banc.getState, banc.setState, E, H, arme, rederivePassiveAttack(E, H, arme, { roll: 44, target: 90, success: true, sl: 5, isDouble: true } as never, 'melee', {}, 'corps'), { suite: { passe: PASSE } });
  return modificateur();
}
function lancer(spell: SpellLike): number {
  const cr: CastResult = { cast: true, roll: 41, target: 60, sl: drFixe(4), isCritical: false, isFumble: false };
  applyCast(banc.getState, banc.setState, PASSE, E, [H], spell as never, evaluateMissile(E, H, spell as never, cr, 'corps'), true, undefined, undefined);
  return modificateur();
}

it('Morsure du loup : +20 aux Critiques que l’arme inflige', () => {
  runCombatFlow({ get: banc.getState, set: banc.setState, target: E, caster: E, label: 'Morsure du loup', opsCtx: { source: { kind: 'sort', id: 'morsure-du-loup' } } as never }, (sort('morsure-du-loup') as unknown as { effects: never }).effects);
  expect(frapper()).toBe(20);
});
it('sans elle, aucun', () => { expect(frapper()).toBe(0); });
it('Broyeur d’os : +20 aux Critiques du Projectile, et à eux seuls', () => {
  expect(lancer(sort('broyeur-d-os'))).toBe(20);
});
it('un autre Projectile, aucun', () => {
  expect(lancer({ ...sort('broyeur-d-os'), severiteDesCritiques: undefined } as never)).toBe(0);
});
