/**
 * #5927 manque 3 — LA MORT SUSPENDUE AU FIL DES ROUNDS. Un sort de fixture pose `deathWard` et sa fin
 * (`atExpiry` : `si` 0 PB alors `kill`) ; la fin de Round garde le porteur en vie tant que le sort dure, puis il meurt
 * à 0 PB et vit à PB > 0 (valeur maison « traitement suffisant = PB > 0 à l'expiration », #5927). ISS 14 l.31
 */
import { describe, it, expect, beforeEach } from 'vitest';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { runCombatFlow } from './triggeredTest';
import { resolveRoundBoundary } from './passageDuTour';
import { runCombatHooks, type CombatHookCtx } from '../combatHooks';
import { ev, prolonger } from '../combatLog';
import { createHero } from '../../engine/character';
import { testScene } from '../../scenes/scene.testkit';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { poserLEtat } from '../../engine/poseDesEtats';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import type { Combatant } from '../../engine/types';
import { poserLesBlessures } from '../../engine/characteristics';
import { COND } from '../../engine/etatsNommes';

let banc: Banc;
const get = () => banc.getState();
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

/** Un ennemi sans Destin à 0 PB, Inconscient, plus de Critiques que son BE : la mort lente le prend en fin de Round. */
function mourant(): { H: Combatant; E: Combatant } {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero], pendingFateSave: null });
  get().lancerLaScene(testScene());
  get().lancerLeCombat('enc-mutants');
  get().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = get().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
  enemies.slice(1).forEach((e) => (e.dead = true));
  const E = enemies[0];
  poserLesBlessures(E, blessuresDeBase(10, 0, E));
  E.criticalWounds = 9;
  E.fate = 0;
  poserLEtat(E, COND.inconscient, 1, get().catalogue, { auteur: null });
  banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
  return { H, E };
}

/** Le sort de fixture : la mort suspendue, et sa fin. */
const SUSPENDRE: Flow = {
  kind: 'effet',
  effet: {
    type: 'ops', on: 'target',
    ops: [
      { op: 'deathWard' },
      { op: 'atExpiry', flow: { kind: 'si', condition: { kind: 'compare', subject: { who: 'target', field: 'woundsCurrent' }, op: '==', value: 0 }, alors: { kind: 'effet', effet: { type: 'ops', ops: [{ op: 'kill' }] } } } },
    ],
  },
};

function lancer(H: Combatant, E: Combatant, rounds: number): void {
  runCombatFlow({ get, set: banc.setState, target: E, caster: H, label: 'Sort de fixture', opsCtx: { source: { kind: 'sort', id: 'suspendre-de-fixture' }, defaultDurationRounds: rounds } }, SUSPENDRE);
}

function finDeRound(): void {
  const battle = get().battle!;
  const sink: CombatHookCtx['sink'] = (entree, c) => { const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, [ev('information', entree, c?.id)]); };
  runCombatHooks('onRoundEnd', { get, set: banc.setState, battle, sink });
  resolveRoundBoundary(get, banc.setState);
}

const mort = (id: string): boolean => get().battle!.combatants.find((c) => c.id === id)!.dead === true;

describe('mort suspendue en combat', () => {
  it('témoin sans le sort : la mort lente le prend à la première fin de Round', () => {
    const { E } = mourant();
    finDeRound();
    expect(mort(E.id)).toBe(true);
  });

  it('sous un sort de 2 Rounds : vivant à la 1ʳᵉ fin de Round, mort à l’expiration s’il est toujours à 0 PB', () => {
    const { H, E } = mourant();
    lancer(H, E, 2);
    finDeRound();
    expect(mort(E.id), 'le sort dure').toBe(false);
    finDeRound();
    expect(mort(E.id), 'le sort a expiré, 0 PB').toBe(true);
  });

  it('soigné avant l’expiration (PB > 0) : il vit', () => {
    const { H, E } = mourant();
    lancer(H, E, 2);
    finDeRound();
    poserLesBlessures(get().battle!.combatants.find((c) => c.id === E.id)!, { ...get().battle!.combatants.find((c) => c.id === E.id)!.wounds, current: 3 });
    finDeRound();
    expect(mort(E.id)).toBe(false);
  });
});
