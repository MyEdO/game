import { findTrappingById } from '../data';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { applyAttackResult } from './combat/toucheDuCoup';
import { doAttack } from './combat/porterLeCoup';
import { checkBattleOver } from './combat/finDeCombat';
import { firedAttackBlock } from './combat/environnement';
import { firedWeapon } from './combat/arme';
import { resolveAttack } from './combat/resolution';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import type { Scene } from './monde/scene';
import type { Weapon } from '../engine/types';
import type { FaitApplique } from '../engine/faits';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { jeterLeD100 } from './battleRng.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * DUEL JUDICIAIRE (#471, NADJ 21 l.125-142) — deux mécaniques indépendantes de `EncounterDef` :
 * `victoryCondition: { type: 'firstBlood' }` (premier sang, PAR-COUP, NADJ 21 l.125-127) et `banRanged`
 * (restriction d'armes à distance, dérogeable, NADJ 21 l.131). Patron calqué sur `woundsThreshold` (#215,
 * `victoryCondition.hors-store.test.ts`) et le harnais `applyAttackResult` direct de `at-terre.hors-store.test.ts`.
 */

function setup(scene: Scene = testScene()) {
  const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
  banc.setState({ party: [hero], battle: null });
  banc.getState().lancerLaScene(scene);
  banc.getState().lancerLeCombat('enc-mutants');
  banc.getState().fenetreValider('debutDuRound');
  banc.abandonner();
  const b = banc.getState().battle!;
  const H = b.combatants.find((c) => c.camp === 'groupe')!;
  const E = b.combatants.find((c) => c.camp === 'ennemis')!;
  return { H, E };
}

describe('Duel judiciaire — premier sang (#471, NADJ 21 l.125-127)', () => {
  it("un coup à PILE le seuil (3 Blessures, défaut) → le combat CONTINUE (« plus de 3 »)", () => {
    const { H, E } = setup();
    poserLesBlessures(E, blessuresDeBase(10, 10, E));
    banc.setState({ battle: { ...banc.getState().battle!, victoryCondition: { type: 'firstBlood' } } });
    const res: AttackResult = naitreLaTouche({
      attackerRoll: 40, netSL: 1, location: 'corps', damage: 3, woundsLost: 3,
      critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
    }, 'gardee');
    applyAttackResult(banc.getState, banc.setState, H, E, H.weapons[0], res, { suite: { passe: PASSE } });
    const e = banc.getState().battle!.combatants.find((c) => c.id === E.id)!;
    expect(e.outOfRencontre).toBeFalsy();
    const over = checkBattleOver(banc.getState, banc.setState);
    expect(over).toBe(false);
    expect(banc.getState().battle!.over).toBeNull();
  });

  it("un coup à seuil+1 (4 Blessures) → premier sang, la cible TOUCHÉE est le perdant, journal explicite", () => {
    const { H, E } = setup();
    poserLesBlessures(E, blessuresDeBase(10, 10, E));
    banc.setState({ battle: { ...banc.getState().battle!, victoryCondition: { type: 'firstBlood' } } });
    const res: AttackResult = naitreLaTouche({
      attackerRoll: 40, netSL: 1, location: 'corps', damage: 4, woundsLost: 4,
      critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
    }, 'gardee');
    applyAttackResult(banc.getState, banc.setState, H, E, H.weapons[0], res, { suite: { passe: PASSE } });
    const e = banc.getState().battle!.combatants.find((c) => c.id === E.id)!;
    expect(e.outOfRencontre).toBe(true);
    expect(e.exitReason).toBe('firstBlood');
    const coupEtFaits = banc.getState().battle!.log.flatMap((ev): ('coup' | FaitApplique)[] => (ev.entree.sorte === 'coup' ? ['coup'] : ev.entree.sorte === 'fait' ? [ev.entree.fait] : []));
    expect(coupEtFaits, 'le coup, puis le retrait du perdant').toEqual(['coup', { genre: 'presence', cible: E.id, camp: 'ennemis', raison: 'firstBlood', valeur: -1 }]);
    const over = checkBattleOver(banc.getState, banc.setState);
    draineCascade(banc.getState);
    expect(over).toBe(true);
    expect(banc.getState().battle!.over?.groupe).toBe('victoire');
    expect(banc.getState().scene!.entities.some((x) => x.id === E.id), 'le vaincu debout reste sur place').toBe(true);
  });

  it.each([4, 3])('un coup de %i Blessures au héros : au-delà du seuil, le groupe perd le duel debout, sinon le combat continue', (perte) => {
    const { H, E } = setup();
    poserLesBlessures(H, blessuresDeBase(10, 10, H));
    banc.setState({ battle: { ...banc.getState().battle!, victoryCondition: { type: 'firstBlood' } } });
    const res: AttackResult = naitreLaTouche({
      attackerRoll: 40, netSL: 1, location: 'corps', damage: perte, woundsLost: perte,
      critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
    }, 'gardee');
    applyAttackResult(banc.getState, banc.setState, E, H, E.weapons[0], res, { suite: { passe: PASSE } });
    const over = checkBattleOver(banc.getState, banc.setState);
    draineCascade(banc.getState);
    expect([over, banc.getState().battle!.over?.groupe ?? null]).toEqual(perte > 3 ? [true, 'defaite'] : [false, null]);
    expect(banc.getState().party[0].dead).toBeFalsy();
  });

  it("0 Blessure (fin standard, RAW NADJ 21 l.127) reste active en parallèle — même sous firstBlood, avec des coups ≤ seuil", () => {
    setup();
    // Tous les ennemis directement à 0 PB et morts : la fin STANDARD (incapacité), indépendante du premier sang.
    const b = banc.getState().battle!;
    for (const c of b.combatants) if (c.camp === 'ennemis') { c.dead = true; poserLesBlessures(c, { ...c.wounds, current: 0 }); }
    banc.setState({ battle: { ...b, victoryCondition: { type: 'firstBlood' } } });
    const over = checkBattleOver(banc.getState, banc.setState);
    draineCascade(banc.getState);
    expect(over).toBe(true);
    expect(banc.getState().battle!.over?.groupe).toBe('victoire');
  });

  it("seuil ÉDITÉ en donnée (5) → un coup à 5 continue, à 6 termine", () => {
    const { H, E } = setup();
    poserLesBlessures(E, blessuresDeBase(10, 10, E));
    banc.setState({ battle: { ...banc.getState().battle!, victoryCondition: { type: 'firstBlood', seuil: 5 } } });
    const res5: AttackResult = naitreLaTouche({
      attackerRoll: 40, netSL: 1, location: 'corps', damage: 5, woundsLost: 5,
      critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
    }, 'gardee');
    applyAttackResult(banc.getState, banc.setState, H, E, H.weapons[0], res5, { suite: { passe: PASSE } });
    expect(banc.getState().battle!.combatants.find((c) => c.id === E.id)!.outOfRencontre).toBeFalsy();

    const res6: AttackResult = naitreLaTouche({
      attackerRoll: 40, netSL: 1, location: 'corps', damage: 6, woundsLost: 6,
      critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
    }, 'gardee');
    const e = banc.getState().battle!.combatants.find((c) => c.id === E.id)!;
    poserLesBlessures(e, blessuresDeBase(10, 10, e)); // frais : le 1er coup (≤ seuil) ne doit pas biaiser le 2e par clampage
    applyAttackResult(banc.getState, banc.setState, H, e, H.weapons[0], res6, { suite: { passe: PASSE } });
    expect(banc.getState().battle!.combatants.find((c) => c.id === E.id)!.exitReason).toBe('firstBlood');
  });
});

describe('Duel judiciaire — restriction d\'armes à distance (#471, NADJ 21 l.131)', () => {
  const RANGED: Weapon = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [] };

  it('banRanged actif : resolveAttack REFUSE une arme à distance — chemin JOUEUR', () => {
    const { H, E } = setup();
    H.weapons = [RANGED];
    H.pos = { x: 0, y: 0 };
    E.pos = { x: 5, y: 0 };
    banc.setState({ battle: { ...banc.getState().battle!, banRanged: true } });
    const r = resolveAttack(banc.getState, H, E, firedWeapon(findTrappingById, banc.getState().scene, H, E, undefined, banc.getState().battle?.combatants), jeterLeD100);
    expect(r).toBeNull();
  });

  it("banRanged actif : firedAttackBlock refuse l'arme à distance pour le héros (motif `armesADistanceBannies`)", () => {
    const { H, E } = setup();
    H.weapons = [RANGED];
    banc.setState({ battle: { ...banc.getState().battle!, banRanged: true } });
    const block = firedAttackBlock(banc.getState, H, E);
    expect(block).toMatchObject({ motif: 'armesADistanceBannies' });
  });

  it('banRanged actif : resolveAttack REFUSE aussi une arme à distance — chemin IA (doAttack)', () => {
    const { H, E } = setup();
    E.weapons = [RANGED];
    E.pos = { x: 0, y: 0 };
    H.pos = { x: 5, y: 0 };
    banc.setState({ battle: { ...banc.getState().battle!, banRanged: true } });
    const woundsBefore = H.wounds.current;
    doAttack(banc.getState, banc.setState, PASSE, E, H);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.wounds.current).toBe(woundsBefore);
  });

  it('banRanged absent (défaut) : une arme à distance tire normalement (comportement historique)', () => {
    const { H, E } = setup();
    H.weapons = [RANGED];
    H.pos = { x: 0, y: 0 };
    E.pos = { x: 5, y: 0 };
    const r = resolveAttack(banc.getState, H, E, firedWeapon(findTrappingById, banc.getState().scene, H, E, undefined, banc.getState().battle?.combatants), jeterLeD100);
    expect(r).not.toBeNull();
  });

  it("duel firstBlood SANS banRanged posé : interdit PAR DÉFAUT (#471 défaut 1, NADJ 21 l.131 « la plupart »)", () => {
    const { H, E } = setup();
    H.weapons = [RANGED];
    H.pos = { x: 0, y: 0 };
    E.pos = { x: 5, y: 0 };
    banc.setState({ battle: { ...banc.getState().battle!, victoryCondition: { type: 'firstBlood' } } });
    expect(resolveAttack(banc.getState, H, E, firedWeapon(findTrappingById, banc.getState().scene, H, E, undefined, banc.getState().battle?.combatants), jeterLeD100)).toBeNull();
    expect(firedAttackBlock(banc.getState, H, E)).toMatchObject({ motif: 'armesADistanceBannies' });
  });

  it("duel firstBlood + banRanged:false EXPLICITE : dérogation, le tir passe (« pas toutes » les lois locales)", () => {
    const { H, E } = setup();
    H.weapons = [RANGED];
    H.pos = { x: 0, y: 0 };
    E.pos = { x: 5, y: 0 };
    banc.setState({ battle: { ...banc.getState().battle!, victoryCondition: { type: 'firstBlood' }, banRanged: false } });
    expect(resolveAttack(banc.getState, H, E, firedWeapon(findTrappingById, banc.getState().scene, H, E, undefined, banc.getState().battle?.combatants), jeterLeD100)).not.toBeNull();
    expect(firedAttackBlock(banc.getState, H, E)).toBeNull();
  });
});

describe('Duel judiciaire — premier sang mesuré sur le coup FINALISÉ (#471 défaut 2, Blessures ajoutées par un Critique)', () => {
  it('coup relancé au Bras gauche (1 Blessure) + Coupure profonde (+3, LDB 18) = 4 > seuil 3 → premier sang déclenché', () => {
    const { H, E } = setup();
    E.important = true; // LDB 18 l.44 : hors Mort subite
    poserLesBlessures(E, blessuresDeBase(20, 20, E));
    E.armour = { corps: 0, tete: 0, brasD: 0, brasG: 0, jambeD: 0, jambeG: 0 } as never;
    banc.getState().ensemencerLeTirage(1); // graine calibrée : table du Bras, « Coupure profonde » (+3 Blessures)
    banc.setState({ battle: { ...banc.getState().battle!, victoryCondition: { type: 'firstBlood' } } });
    const res: AttackResult = naitreLaTouche({
      attackerRoll: 33, netSL: 1, location: 'corps', damage: 2, woundsLost: 2,
      critical: true, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
    }, 'brasG');
    applyAttackResult(banc.getState, banc.setState, H, E, H.weapons[0], res, { suite: { passe: PASSE } });
    draineCascade(banc.getState); // la sévérité du Critique se tire DANS la fenêtre (#1426)
    const e = banc.getState().battle!.combatants.find((c) => c.id === E.id)!;
    expect(20 - e.wounds.current).toBe(4); // 1 de base (relancée au Bras gauche) + 3 du Critique
    expect(e.outOfRencontre).toBe(true);
    expect(e.exitReason).toBe('firstBlood');
  });
});
