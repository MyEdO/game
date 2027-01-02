import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { attaquePosee } from './attaque.testkit';
import { naitreLaTouche } from '../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const HIT: AttackResult = naitreLaTouche({
  attackerRoll: 40, netSL: 1, location: 'corps', damage: 3, woundsLost: 3,
  critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST,
}, 'gardee');

describe('Frénésie du héros — attaque de CC GRATUITE chaque Round (LDB 21 l.33)', () => {
  beforeEach(() => {
    banc.setState({ battle: null, pendingCascade: null });
  });

  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    H.pos = { x: 10, y: 10 };
    E.pos = { x: 11, y: 10 };
    H.talents = [...(H.talents ?? []), { talentId: 'frenesie', times: 1 }]; // octroie l'attaque d'arme libre (donnée)
    return { H, E };
  }

  it('1re attaque du Round = gratuite (Action préservée) + comptée (freeAttacksThisTurn)', () => {
    const { H, E } = setup();
    (H.psychState ??= []).push({ type: 'frenesie' });
    banc.setState({ battle: { ...banc.getState().battle!, acted: false }, ...attaquePosee({ passe: PASSE, attackerId: H.id, targetId: E.id, location: null, result: HIT, defenseEnv: { parade: [], esquive: [] } }) });
    banc.getState().jetValider('cascade');
    const st = banc.getState();
    const h = st.battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.freeAttacksThisTurn?.['arme']).toBe(1);
    expect(st.battle!.acted).toBe(false); // l'Action n'est PAS consommée par l'attaque libre
  });

  it('2e attaque du même Round (gratuite déjà utilisée) → consomme l’Action', () => {
    const { H, E } = setup();
    (H.psychState ??= []).push({ type: 'frenesie' });
    H.freeAttacksThisTurn = { arme: 1 }; // attaque d'arme libre déjà utilisée ce Round (plafond atteint)
    banc.setState({ battle: { ...banc.getState().battle!, acted: false }, ...attaquePosee({ passe: PASSE, attackerId: H.id, targetId: E.id, location: null, result: HIT, defenseEnv: { parade: [], esquive: [] } }) });
    banc.getState().jetValider('cascade');
    expect(banc.getState().battle!.acted).toBe(true);
  });

  it('héros NON frénétique → l’attaque consomme l’Action', () => {
    const { H, E } = setup();
    banc.setState({ battle: { ...banc.getState().battle!, acted: false }, ...attaquePosee({ passe: PASSE, attackerId: H.id, targetId: E.id, location: null, result: HIT, defenseEnv: { parade: [], esquive: [] } }) });
    banc.getState().jetValider('cascade');
    expect(banc.getState().battle!.acted).toBe(true);
  });

  it('attaque libre de Frénésie INITIABLE même Action dépensée (entrée en Frénésie ce tour)', () => {
    const { H, E } = setup();
    (H.psychState ??= []).push({ type: 'frenesie' });
    const b = banc.getState().battle!;
    const turn = b.order.indexOf(H.id);
    banc.setState({ battle: { ...b, turn, action: null, acted: true } }); // Action déjà dépensée (Test de FM d'entrée)
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    expect(attaqueEnCours(banc.getState())).not.toBeNull(); // l'attaque libre s'ouvre malgré `acted`
  });
});
