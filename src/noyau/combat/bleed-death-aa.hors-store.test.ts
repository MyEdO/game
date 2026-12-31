import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { runCombatHooks, type CombatHookCtx } from '../combatHooks';
import { createHero } from '../../engine/character';
import { seedBattleRng } from '../battleRng';
import { ev, prolonger } from '../combatLog';
import { stacks } from '../../engine/pionsDEtat';
import { poserLEtat } from '../../engine/poseDesEtats';
import { testScene } from '../../scenes/scene.testkit';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { draineEtapes } from '../cascade.testkit';
import { poserLesBlessures } from '../../engine/characteristics';
import { COND } from '../../engine/etatsNommes';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/** AA 42 l.7 ; LDB 16 l.105 */
describe('#38 (d) — gate AA du jet de mort par Hémorragique (AA 42 l.7)', () => {
  beforeEach(() => {
    banc.setState({ pendingCascade: null, pendingFateSave: null, battle: null });
  });

  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
    const E = enemies[0];
    enemies.slice(1).forEach((e) => (e.dead = true)); // une seule source vivante → RNG déterministe
    poserLesBlessures(E, blessuresDeBase(20, 20, E)); // marge : les dégâts d'Hémorragie ne le tuent pas avant le jet
    banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
    return { E };
  }

  function roundEndHooksOnly() {
    const battle = banc.getState().battle!;
    const sink: CombatHookCtx['sink'] = (entree, c) => { const vivante = banc.getState().battle!; vivante.log = prolonger(banc.getState(), vivante.log, [ev('etat', entree, c?.id)]); };
    const ctx: CombatHookCtx = { get: banc.getState, set: banc.setState, battle, sink };
    runCombatHooks('onRoundEnd', ctx);
    draineEtapes(banc.getState);
    return banc.getState().battle!;
  }

  it('mode AA : un bleeder CONSCIENT n’est PAS soumis au jet (aucune coagulation, stack inchangé)', () => {
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' }));
    const { E } = setup();
    seedBattleRng(21); // double : coagulerait SI le jet avait lieu
    poserLEtat(E, COND.hemorragique, 3, catalogueDuProcessus(), { auteur: null }); // pas d'État Inconscient → gate AA 42 l.7 l'exclut
    const battle = roundEndHooksOnly();
    expect(stacks(E, COND.hemorragique)).toBe(3); // jamais roulé → pas de coagulation
    expect((battle.bleedDoomed ?? []).includes(E.id)).toBe(false);
  });

  it('mode AA : un bleeder INCONSCIENT est soumis au jet (double → coagulation, stack 3 → 2)', () => {
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': 'aa' }));
    const { E } = setup();
    seedBattleRng(21);
    poserLesBlessures(E, blessuresDeBase(20, 0, E));
    poserLEtat(E, COND.inconscient, 1, catalogueDuProcessus(), { auteur: null });
    poserLEtat(E, COND.hemorragique, 3, catalogueDuProcessus(), { auteur: null });
    roundEndHooksOnly();
    expect(stacks(E, COND.hemorragique)).toBe(2); // roulé → coagulation (le gate laisse passer l'Inconscient)
  });

  it('mode LDB (défaut) : un bleeder conscient n’est PAS soumis au jet (LDB 16 l.105 ; #1595 c.6240485441)', () => {
    const { E } = setup(); // rule ldb par défaut
    seedBattleRng(21);
    poserLEtat(E, COND.hemorragique, 3, catalogueDuProcessus(), { auteur: null });
    roundEndHooksOnly();
    expect(stacks(E, COND.hemorragique)).toBe(3); // jamais roulé → pas de coagulation
  });
});
