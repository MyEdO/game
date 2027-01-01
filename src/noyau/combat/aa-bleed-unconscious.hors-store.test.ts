import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { advanceTurn } from './passageDuTour';
import { seedBattleRng } from '../battleRng';
import { isImportantEvent } from '../combatLog';
import { hasCondition } from '../../engine/conditions';
import { poserLEtat } from '../../engine/poseDesEtats';
import { bonus, effectiveChar, poserLesBlessures } from '../../engine/characteristics';
import { combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { donneeDe, faitDEtat } from '../../engine/journal.testkit';
import type { BattleState } from '../etatDeBataille';
import { COND } from '../../engine/etatsNommes';
import { emptyScene } from '../monde/sceneNeuve';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ cadence: 'manuel', desFixes: false }); });

/** AA 42 l.5, l.7 ; LDB 18 l.15 ; #1595 c.6219559935 */
describe('#38 — chute Inconscient par perte de sang AA (Aux Armes AA 42 l.5)', () => {
  beforeEach(() => {
    banc.setState({ pendingCascade: null, pendingFateSave: null, battle: null });
  });

  function setup(mode: 'aa' | 'ldb' = 'aa') {
    banc.recomposer(catalogueDuBanc({ 'combat-aa-blessures': mode }));
    const H = combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', pos: { x: 0, y: 0 } });
    // Hors Mort Subite, donc en jeu à 0 PB : PNJ important (LDB 18 l.46), à Talent Chanceux (AA 45 l.45).
    const E = combattantDeTest({ id: 'e', label: 'E', camp: 'ennemis', pos: { x: 3, y: 0 }, important: true, talents: [{ talentId: 'chanceux', times: 1 }] });
    poserLesBlessures(E, { ...E.wounds, current: 0 });
    const battle = {
      combatants: [E, H], order: [E.id, H.id], baseOrder: [E.id, H.id], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 0, movedPreAction: false, acted: true, log: [], over: null,
    } as unknown as BattleState;
    banc.setState({ party: [H], battle, mode: 'battle', scene: emptyScene('scene-test'), pendingRoundStart: null, pendingCascade: null, pendingLogQueue: [] });
    return { E, H, round: battle.round };
  }

  it('une Résistance ratée, sans pilote : le jet puis le fait d’Inconscient, avant le Tour suivant du même Round', () => {
    const { E, H, round } = setup();
    seedBattleRng(98); // Test de Résistance raté, 51 contre 30
    poserLEtat(E, COND.hemorragique, 1, catalogueDuProcessus(), { auteur: null });
    advanceTurn(banc.getState, banc.setState);
    const b = banc.getState().battle!;
    expect(b.log.filter((e) => e.actorId === E.id).map((e) => ({ kind: e.kind, entree: donneeDe(e.entree) }))).toEqual([
      { kind: 'information', entree: { sorte: 'jet', camp: { nom: 'E', sujet: { teste: { skill: { id: 'resistance' } }, difficulte: 'intermediaire' }, roll: 51, cible: 30, dr: -2 }, reussi: false } },
      { kind: 'information', entree: faitDEtat(E.id, COND.inconscient) },
    ]);
    expect([b.round, b.order[b.turn]]).toEqual([round, H.id]);
  });

  it('une Résistance réussie permet de rester conscient et la fin du Round ne refait pas le Test', () => {
    const { E } = setup();
    seedBattleRng(7);
    poserLEtat(E, COND.hemorragique, 1, catalogueDuProcessus(), { auteur: null });
    advanceTurn(banc.getState, banc.setState);
    expect(hasCondition(E, COND.inconscient)).toBe(false);
    seedBattleRng(98);
    const { round } = banc.getState().battle!;
    advanceTurn(banc.getState, banc.setState);
    expect([banc.getState().battle!.round, hasCondition(E, COND.inconscient)]).toEqual([round + 1, false]);
  });

  it('mode AA : à 0 PB SANS Hémorragique, 1er Round à 0 → aucun Test, reste conscient', () => {
    const { E } = setup();
    seedBattleRng(98);
    advanceTurn(banc.getState, banc.setState);
    expect(hasCondition(E, COND.inconscient)).toBe(false);
  });

  it('mode AA : à 0 PB SANS Hémorragique depuis BE Rounds → Inconscient par `tick-death`, dit par son fait, temps fort de l’entretien (LDB 18 l.15 ; #1595 c.6219559935)', () => {
    const { E } = setup();
    E.roundsAtZero = bonus(effectiveChar(E, 'endurance'));
    banc.setState({ battle: { ...banc.getState().battle!, turn: 1 } });
    advanceTurn(banc.getState, banc.setState);
    const dits = banc.getState().battle!.log.filter((e) => e.actorId === E.id);
    expect(dits.map((e) => ({ kind: e.kind, entree: donneeDe(e.entree), important: isImportantEvent(e, banc.getState().catalogue) }))).toEqual([
      { kind: 'etat', entree: faitDEtat(E.id, COND.inconscient), important: true },
    ]);
  });

  it('le mode LDB ne demande pas le Test de Résistance de fin de Tour', () => {
    const { E } = setup('ldb');
    seedBattleRng(98);
    poserLEtat(E, COND.hemorragique, 1, catalogueDuProcessus(), { auteur: null });
    advanceTurn(banc.getState, banc.setState);
    expect(hasCondition(E, COND.inconscient)).toBe(false);
  });
  it('le Test du dernier Tour suspend le Round et permet le jet de mortalité après sa résolution', () => {
    const { E, H, round } = setup();
    const g = banc.getState;
    poserLesBlessures(H, { ...H.wounds, current: 0 });
    H.characteristics.endurance = 20;
    H.fate = 1;
    poserLEtat(H, COND.hemorragique, 3, catalogueDuProcessus(), { auteur: E.id });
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
