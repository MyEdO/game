import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { runCombatHooks, type CombatHookCtx } from '../combatHooks';
import { advanceTurn } from '../combatFlow';
import { createHero } from '../../engine/character';
import { seedBattleRng } from '../battleRng';
import { ev } from '../combatLog';
import { hasCondition, COND, poserEtatAAuteur } from '../../engine/conditions';
import { bonus, effectiveChar } from '../../engine/characteristics';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { testScene } from '../../scenes/test-fixture';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: false }); });

/** AA 07 l.5, l.7 ; LDB 18 l.15 ; #1595 c.6219559935 */
describe('#38 — chute Inconscient par perte de sang AA (Aux Armes AA 07 l.5)', () => {
  beforeEach(() => {
    banc.setState({ pendingCascade: null, pendingFateSave: null, battle: null });
  });

  function setup(mode: 'aa' | 'ldb' = 'aa') {
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': mode }));
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.kind === 'heros')!;
    const enemies = b.combatants.filter((c) => c.kind === 'ennemi');
    const E = enemies[0];
    enemies.slice(1).forEach((e) => (e.dead = true)); // une seule source vivante → RNG déterministe
    // Hors Mort Subite, donc en jeu à 0 PB : PNJ important (LDB 18 l.46), à Talent Chanceux (AA 07 l.67).
    E.important = true;
    E.talents = [...(E.talents ?? []), { talentId: 'chanceux', times: 1 }];
    E.wounds = blessuresDeBase(20, 0, E);
    banc.setState({
      battle: { ...b, order: [E.id, H.id], turn: 0, acted: true },
      pendingRoundStart: null, pendingCascade: null, pendingLogQueue: [],
    });
    return { E, H, round: b.round };
  }

  function roundEndHooksOnly() {
    const battle = banc.getState().battle!;
    const sink: CombatHookCtx['sink'] = (entree, c) => battle.log.push(ev('etat', entree, c?.id));
    const ctx: CombatHookCtx = { get: banc.getState, set: banc.setState, battle, sink };
    runCombatHooks('onRoundEnd', ctx);
    return battle;
  }

  it('une Résistance ratée met le combattant Inconscient avant le Tour suivant du même Round', () => {
    const { E, H, round } = setup();
    seedBattleRng(98); // d100 élevé → Test de Résistance raté
    poserEtatAAuteur(E, COND.hemorragique, 1, null);
    advanceTurn(banc.getState, banc.setState);
    expect(hasCondition(E, COND.inconscient)).toBe(true);
    const b = banc.getState().battle!;
    expect([b.round, b.order[b.turn]]).toEqual([round, H.id]);
  });

  it('une Résistance réussie permet de rester conscient et la fin du Round ne refait pas le Test', () => {
    const { E } = setup();
    seedBattleRng(7);
    poserEtatAAuteur(E, COND.hemorragique, 1, null);
    advanceTurn(banc.getState, banc.setState);
    expect(hasCondition(E, COND.inconscient)).toBe(false);
    seedBattleRng(98);
    roundEndHooksOnly();
    expect(hasCondition(E, COND.inconscient)).toBe(false);
  });

  it('mode AA : à 0 PB SANS Hémorragique, 1er Round à 0 → aucun Test, reste conscient', () => {
    const { E } = setup();
    seedBattleRng(98);
    advanceTurn(banc.getState, banc.setState);
    expect(hasCondition(E, COND.inconscient)).toBe(false);
  });

  it('mode AA : à 0 PB SANS Hémorragique depuis BE Rounds → Inconscient par `tick-death` (LDB 18 l.15 ; #1595 c.6219559935)', () => {
    const { E } = setup();
    E.roundsAtZero = bonus(effectiveChar(E, 'endurance'));
    roundEndHooksOnly();
    expect(hasCondition(E, COND.inconscient)).toBe(true);
  });

  it('le mode LDB ne demande pas le Test de Résistance de fin de Tour', () => {
    const { E } = setup('ldb');
    seedBattleRng(98);
    poserEtatAAuteur(E, COND.hemorragique, 1, null);
    advanceTurn(banc.getState, banc.setState);
    expect(hasCondition(E, COND.inconscient)).toBe(false);
  });
  it('le Test du dernier Tour suspend le Round et permet le jet de mortalité après sa résolution', () => {
    const { E, H, round } = setup();
    const g = banc.getState;
    H.wounds.current = 0;
    H.characteristics.endurance = 20;
    H.fate = 1;
    poserEtatAAuteur(H, COND.hemorragique, 3, E.id);
    banc.setState({ battle: { ...g().battle!, turn: 1 } });
    g().terminerLeTour();
    const cascade = g().pendingCascade!;
    expect(cascade.turnBoundary).toBe(true);
    expect(cascade.participants.map((step) => [step.kind, step.actorId])).toEqual([['hemorragieInconscient', H.id]]);
    expect(g().battle!.round).toBe(round);

    seedBattleRng(98);
    g().jetLancer('cascade', cascade.participants[0].id);
    seedBattleRng(7);
    g().jetValider('cascade');
    if (g().pendingCascade?.turnBoundary) g().jetValider('cascade');

    expect(g().battle!.round).toBe(round + 1);
    expect(g().pendingFateSave).toMatchObject({ heroId: H.id, cause: { genre: 'hemorragie' } });
    expect(g().battle!.combatants.find((c) => c.id === H.id)?.misHorsDeCombatPar).toBe(E.id);
  });
});
