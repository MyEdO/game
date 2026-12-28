/**
 * Fin de combat — un effet actif sort du combat pour sa Durée restante (LDB 46 l.93, CRB 070 l.27) :
 * `finalizeBattle` le rend au groupe par `carryOverState`, et ses Rounds s'écoulent hors combat
 * (LDB 13 l.45-47, `outOfCombatUpkeep`). À l'expiration, la donnée qu'il porte (`grantedMutation`,
 * `grantedTrait` — Allure démoniaque, EDOC 13 l.270-276) se détache par `removeActiveEffects`.
 */
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { finalizeBattle } from './combat/finDeCombat';
import { createHero } from '../engine/character';
import { makeRNG } from '../engine/dice';
import { attacherLaMutation } from '../engine/items/usure';
import { TIME_COST } from '../engine/timeCost';
import { testScene } from '../scenes/test-fixture';
import { mutationAuxDes } from '../engine/mutationsDeTest.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

describe('finalizeBattle — un effet en Rounds revient au groupe et s’écoule hors combat', () => {
  function setup() {
    const W = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'W', seed: 3 });
    banc.setState({ party: [W] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    return b.combatants.find((c) => c.label === 'W')!;
  }
  const heros = (id: string) => banc.getState().party.find((h) => h.id === id)!;
  const rounds = (n: number) => banc.getState().avancerLeTemps(n * TIME_COST.combatRound);

  it('mutation accordée pour 3 Rounds : revient au groupe, puis se détache au 3e Round hors combat', () => {
    const caster = setup();
    const m = mutationAuxDes('edoc-phys-nurgle', makeRNG(4));
    attacherLaMutation(caster, m, [], []);
    caster.activeEffects = [{ label: 'Allure démoniaque', bonus: 0, duration: { scale: 'rounds', left: 3 }, grantedMutation: m }];
    finalizeBattle(banc.getState, banc.setState);
    banc.setState({ battle: null });
    expect(heros(caster.id).activeEffects?.map((e) => e.duration)).toEqual([{ scale: 'rounds', left: 3 }]);
    expect(heros(caster.id).mutations?.some((x) => x.id === m.id)).toBe(true);
    rounds(2);
    expect(heros(caster.id).mutations?.some((x) => x.id === m.id)).toBe(true);
    rounds(1);
    expect(heros(caster.id).activeEffects ?? []).toEqual([]);
    expect(heros(caster.id).mutations?.some((x) => x.id === m.id)).toBe(false);
  });

  it('Trait accordé pour 2 Rounds : revient au groupe, puis se détache à expiration hors combat', () => {
    const caster = setup();
    caster.traits = [...(caster.traits ?? []), { id: 'peur', value: 3 }];
    caster.activeEffects = [{ label: 'Allure démoniaque', bonus: 0, duration: { scale: 'rounds', left: 2 }, grantedTrait: { id: 'peur', value: 3 } }];
    finalizeBattle(banc.getState, banc.setState);
    banc.setState({ battle: null });
    expect((heros(caster.id).traits ?? []).some((t) => t.id === 'peur')).toBe(true);
    rounds(2);
    expect((heros(caster.id).traits ?? []).some((t) => t.id === 'peur')).toBe(false);
  });

  it('effets PERMANENT et d’HORLOGE : reviennent au groupe intacts', () => {
    const caster = setup();
    caster.activeEffects = [
      { label: 'Buff permanent', bonus: 0, duration: { scale: 'permanent' }, characteristic: 'force' },
      { label: 'Contrecoup', bonus: 0, duration: { scale: 'clock', until: 999999 } },
    ];
    finalizeBattle(banc.getState, banc.setState);
    expect(heros(caster.id).activeEffects?.map((e) => e.duration.scale)).toEqual(['permanent', 'clock']);
  });
});
