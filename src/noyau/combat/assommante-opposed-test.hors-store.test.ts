import { poserLElan } from '../../engine/elan';
import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, SANS_DEROUTE, type Banc } from '../banc.testkit';
import { fireTriggers } from '../declenchement';
import { createHero } from '../../engine/character';
import { seedBattleRng } from '../battleRng';
import { hasCondition } from '../../engine/conditions';
import { resolveOpposed } from '../../engine/testOppose';
import { jete } from '../../engine/tests.testkit';
import { testValue, skillBaseValue } from '../../engine/skills';

import { testScene } from '../../scenes/scene.testkit';
import type { Weapon } from '../../engine/types';
import { blessuresDeBase } from '../../engine/combattantDeTest.testkit';
import { heroFaceAUnEnnemi } from '../combatDeTest.testkit';
import { imposerLesD100 } from '../battleRng.testkit';
import { doAttack } from './porterLeCoup';
import { applyAttackResult } from './toucheDuCoup';
import { TOUCHE_DE_TEST } from '../../engine/journal.testkit';
import { armeDeTest } from '../../engine/objetsDeTest.testkit';
import { PASSE } from '../laissezPasser.testkit';
import { defenseEnCours } from './oppositionDuCoup';
import { idDeLaDefense } from '../defenseReactive.testkit';
import { poserLesBlessures } from '../../engine/characteristics';
import { stacks } from '../../engine/pionsDEtat';
import type { AttackResult } from '../../engine/modeDeCombat';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(SANS_DEROUTE) }); });

/**
 * Assommante (LDB 62 l.233) en nœud Flow `test` OPPOSÉ (Lot 4c) : « Si vous touchez la Tête avec une
 * arme Assommante, tentez un Test opposé Force/Résistance contre la cible frappée. Si vous remportez le
 * Test, votre adversaire gagne Sonné. » L'attaquant (porteur de l'arme) oppose sa FORCE (FIGÉE) à la
 * RÉSISTANCE de la victime ; l'issue vient de `resolveOpposed` (PAS d'un test simple plié) — l'attaquant
 * doit REMPORTER (égalité = victime résiste, RAW). Trois cas :
 *  (a) victime HÉROS MANUEL → étape de cascade `testDeclenche` INFLUENÇABLE portant l'attaquant figé ;
 *      l'issue (Sonné ou non) suit `resolveOpposed(jetDéfenseur, aT)`.
 *  (a-bis) ÉGALITÉ (même DR + même cible) → la victime RÉSISTE, PAS de Sonné (preuve de fidélité : un
 *      test simple plié aurait conclu « réussite » sur le jet de l'attaquant, ici l'égalité ne suffit pas).
 *  (b) victime ENNEMIE → jet INLINE + Sonné si l'attaquant l'emporte.
 */
const assommante = (): Weapon => ({ label: "Marteau de guerre", type: 'melee', damage: { plusBF: true, flat: 6 }, qualities: [{ id: 'assommante' }] });

describe('Assommante — nœud Flow test OPPOSÉ (Force figée vs Résistance, resolveOpposed)', () => {
  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
    const wielder = enemies[0]; // le porteur de l'arme Assommante (attaquant)
    const prey = enemies[1];    // une victime ENNEMIE (cas b)
    enemies.slice(2).forEach((e) => (e.dead = true));
    poserLesBlessures(H, blessuresDeBase(200, 200, H));
    poserLesBlessures(prey, blessuresDeBase(200, 200, prey));
    banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
    return { H, wielder, prey };
  }

  it('(a) victime HÉROS MANUEL : étape testDeclenche OPPOSÉE influençable (Force attaquant figée dans meta.opposed)', () => {
    seedBattleRng(7);
    const { H, wielder } = setup();
    wielder.characteristics.force = 55;

    // onHit à la TÊTE → l'Atout Assommante teste Force(attaquant) vs Résistance(victime).
    fireTriggers(banc.getState, wielder, 'onHit', { victim: H, weapon: assommante(), location: 'tete', set: banc.setState });

    const casc = banc.getState().pendingCascade!;
    expect(casc).toBeTruthy();
    expect(casc.purpose).toBe('combat');
    const step = casc.participants.find((s) => s.kind === 'testDeclenche')!;
    expect(step).toBeTruthy();
    expect(step.actorId).toBe(H.id);
    expect(step.result).toBeFalsy();        // pas encore lancé → Chance/Pacte/Résilience possibles
    expect(step.rollLabel).toBe('Résistance'); // le DÉFENSEUR jette la Résistance
    // L'attaquant est PRÉ-JETÉ et FIGÉ dans le meta (sérialisable, coop) → la cascade re-oppose à chaque influence.
    expect(step.meta?.opposed).toBeTruthy();
    expect(typeof step.meta?.opposed?.aT.roll).toBe('number');
    // Le côté attaquant voyage en STRUCTURE (le rendu en écrit le libellé) : la donnée de l'Atout ne
    // porte aucun libellé pré-composé, elle nomme la Caractéristique jetée.
    expect(step.meta?.opposed?.test).toEqual({ characteristic: 'force' });
    expect(step.meta?.opposed?.attackerLabel, 'aucun libellé authoré : « Force » se dérive').toBeUndefined();
  });

  it('(a) HÉROS : jetLancer@cascade+jetValider@cascade → l’issue (Sonné ou non) SUIT resolveOpposed(jetDéfenseur, Force figée)', () => {
    seedBattleRng(3);
    const { H, wielder } = setup();
    wielder.characteristics.force = 60;
    H.characteristics.endurance = 30; // Résistance basse → l’attaquant l’emporte probablement

    fireTriggers(banc.getState, wielder, 'onHit', { victim: H, weapon: assommante(), location: 'tete', set: banc.setState });
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    const aT = step.meta!.opposed!.aT; // attaquant figé

    banc.getState().jetLancer('cascade', step.id);
    // Le jet du défenseur (Résistance) est posé sur l’étape ; l’issue doit être COHÉRENTE avec resolveOpposed
    // (ATTAQUANT figé en 1ʳᵉ position, comme la production) : la victime résiste si l’attaquant ne l’emporte pas.
    const rolled = jete(banc.getState().pendingCascade!.participants.find((s) => s.id === step.id)!.result);
    const expectedResist = resolveOpposed(aT, { roll: rolled.roll, target: rolled.target, success: rolled.success, sl: rolled.sl, isDouble: false }).winner !== 'attaquant';
    banc.getState().jetValider('cascade');

    const h = banc.getState().battle!.combatants.find((x) => x.id === H.id)!;
    // Sonné posé SSI l’attaquant l’emporte (la victime ne résiste PAS) — preuve que l’applier branche via resolveOpposed.
    expect(hasCondition(h, 'sonne')).toBe(!expectedResist);
  });

  it('(a-bis) ÉGALITÉ (même DR + mêmes NUES) : STATU QUO — la victime RÉSISTE, PAS de Sonné', () => {
    // Deux étages d'égalité, tous deux nécessaires : même CIBLE effective → même DR sur un dé identique ;
    // mêmes valeurs NUES (`skillBaseValue`) → le départage à DR égal (LDB 12 l.160) ne tranche pas non
    // plus. `resolveOpposed` conclut 'egalite' → STATU QUO (l.160, arbitrage `opposedBranchSuccess`) : ici
    // « vous » (LDB 62 l.233 : « Si vous remportez le Test, votre adversaire gagne un État *Sonné*. »)
    // est l'ATTAQUANT, pas le jeteur — rien ne se passe se lit donc « la victime RÉSISTE ».
    const { H, wielder } = setup();
    wielder.characteristics.force = 50;
    const fNue = skillBaseValue(wielder, { characteristic: 'force' }); // Force NUE de l'attaquant
    // Aligne la Résistance NUE du héros sur elle (compense les avances de compétence : Résistance = E + avances).
    H.characteristics.endurance += fNue - skillBaseValue(H, { skill: { id: 'resistance' } });
    expect(skillBaseValue(H, { skill: { id: 'resistance' } })).toBe(fNue);
    // Les valeurs TESTÉES suivent ici les nues (aucun État, aucun passif en jeu) — c'est ce qui rend les
    // CIBLES égales, donc les DR comparables sur un dé identique.
    expect(testValue(H, { skill: { id: 'resistance' } })).toBe(testValue(wielder, { characteristic: 'force' }));

    // seed POSÉ ICI (après le spawn qui consomme le RNG d’initiative) : la 1ʳᵉ consommation est le jet de
    // l’ATTAQUANT, la 2ᵉ celui du défenseur (jetLancer('cascade', id)). seed 113 → deux d100 IDENTIQUES → ÉGALITÉ stricte.
    seedBattleRng(113);
    fireTriggers(banc.getState, wielder, 'onHit', { victim: H, weapon: assommante(), location: 'tete', set: banc.setState });
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    const aT = step.meta!.opposed!.aT;
    // L'étape et le jet figé portent chacun LEUR nue — c'est par elles que passe le départage.
    expect(aT.base, 'le pré-jet de l’attaquant porte sa Force NUE').toBe(fNue);
    expect(step.base, 'l’étape du défenseur porte sa Résistance NUE').toBe(fNue);

    banc.getState().jetLancer('cascade', step.id);
    const rolled = jete(banc.getState().pendingCascade!.participants.find((s) => s.id === step.id)!.result);
    // Le cœur de la preuve : jet défenseur == jet attaquant (même roll/cible/DR) → ÉGALITÉ stricte.
    expect(rolled.roll).toBe(aT.roll);
    expect(rolled.target).toBe(aT.target);
    expect(rolled.sl).toBe(aT.sl);
    // Ré-opposition à l'identique de la production : les DEUX camps avec leur nue (jamais un mixte).
    expect(resolveOpposed(aT, { roll: rolled.roll, target: rolled.target, success: rolled.success, sl: rolled.sl, isDouble: false, base: step.base }).winner).toBe('egalite');
    // L’étape conclut « résiste » (success) — un test simple plié sur le jet de l’ATTAQUANT aurait conclu autrement.
    expect(rolled.success).toBe(true);
    banc.getState().jetValider('cascade');

    const h = banc.getState().battle!.combatants.find((x) => x.id === H.id)!;
    expect(hasCondition(h, 'sonne')).toBe(false); // ÉGALITÉ → PAS de Sonné (l’attaquant ne remporte pas)
  });

  it('(b) victime ENNEMIE : jet INLINE + Sonné si l’attaquant l’emporte (pas de cascade)', () => {
    seedBattleRng(5);
    const { wielder, prey } = setup();
    wielder.characteristics.force = 90; // Force élevée
    prey.characteristics.endurance = 1;     // Résistance minimale → l’attaquant l’emporte

    fireTriggers(banc.getState, wielder, 'onHit', { victim: prey, weapon: assommante(), location: 'tete', set: banc.setState });

    expect(banc.getState().pendingCascade).toBeNull(); // ennemi → jamais d’étape influençable
    const live = banc.getState().battle!.combatants.find((c) => c.id === prey.id)!;
    expect(hasCondition(live, 'sonne')).toBe(true); // l’attaquant l’emporte → Sonné posé inline
    // L’entrée d’opposition (Force vs Résistance, #1294) part dans la file différée : les deux porteurs, ce qu’ils
    // jettent, l’issue.
    const entrees = banc.getState().pendingLogQueue.map((q) => q.entree);
    expect(entrees.filter((e) => e.sorte === 'opposition'), JSON.stringify(entrees)).toEqual([expect.objectContaining({
      attaquant: expect.objectContaining({ nom: wielder.label }),
      defenseur: expect.objectContaining({ nom: prey.label, sujet: expect.objectContaining({ teste: { skill: { id: 'resistance' } } }) }),
      vainqueur: 'attaquant',
    })]);
  });

  it.each([[5, 95, true], [95, 5, false]])('(d) porteur HÉROS : sa Force se jette dans sa fenêtre, puis la victime que nul ne tient contre elle, une fois (%i contre %i)', (duHeros, deLaVictime, sonnee) => {
    const { H, prey } = setup();
    H.characteristics.force = 50;
    prey.characteristics.endurance = 50;
    fireTriggers(banc.getState, H, 'onHit', { victim: prey, weapon: assommante(), location: 'tete', set: banc.setState });
    const ouvertes = banc.getState().pendingCascade!.participants;
    expect(ouvertes.map((x) => [x.kind, x.actorId, x.result, x.teste])).toEqual([['adverseDuTestOppose', H.id, null, { characteristic: 'force' }]]);
    const sonne = () => hasCondition(banc.getState().battle!.combatants.find((c) => c.id === prey.id)!, 'sonne');
    banc.getState().jetLancer('cascade', ouvertes[0].id);
    banc.getState().jetImposerLeResultat('cascade', duHeros, ouvertes[0].id);
    expect(sonne(), 'rien avant la clôture').toBe(false);
    let deLaVictimeJouee: unknown;
    const fin = banc.subscribe((s) => { deLaVictimeJouee = s.pendingCascade?.participants.find((x) => x.kind === 'testDeclenche' && x.result) ?? deLaVictimeJouee; });
    imposerLesD100(deLaVictime);
    banc.getState().jetValider('cascade');
    fin();
    expect(deLaVictimeJouee).toMatchObject({ actorId: prey.id, meta: { opposed: { attackerId: H.id, aT: { roll: duHeros }, issueDuFige: true } }, result: { roll: deLaVictime } });
    expect(sonne()).toBe(sonnee);
  });

  describe('l’issue propre du jet du porteur de l’arme (LDB 12 l.160)', () => {
    const DEPIT = { label: 'Dépit de test', bonus: 0, duration: { scale: 'permanent' }, effects: [{ trigger: 'onOwnTestFailed', on: 'soi', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'aveugle' } }] } } }] } as never;
    /** Les Aveuglé que son propre jet, tombé à `de`, vaut au porteur, face à une victime tenue ou non par un siège. */
    const aveugleA = (victime: 'H' | 'prey', de: number): number => {
      const { H, wielder, prey } = setup();
      wielder.characteristics.force = 50;
      wielder.activeEffects = [DEPIT];
      imposerLesD100(de, 50);
      fireTriggers(banc.getState, wielder, 'onHit', { victim: victime === 'H' ? H : prey, weapon: assommante(), location: 'tete', set: banc.setState });
      if (victime === 'H') {
        banc.getState().jetLancer('cascade', banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!.id);
        banc.getState().jetValider('cascade');
      }
      return stacks(banc.getState().battle!.combatants.find((c) => c.id === wielder.id)!, 'aveugle');
    };
    it.each([['H', 95, 1], ['H', 5, 0], ['prey', 95, 1], ['prey', 5, 0]] as const)('victime %s, dé %i : %i', (victime, de, attendu) => {
      expect(aveugleA(victime, de)).toBe(attendu);
    });
  });

  it('(c) touche AILLEURS qu’à la Tête : aucun Test (la Condition `location:tete` ne passe pas)', () => {
    seedBattleRng(5);
    const { wielder, prey } = setup();
    wielder.characteristics.force = 90;
    prey.characteristics.endurance = 1;

    fireTriggers(banc.getState, wielder, 'onHit', { victim: prey, weapon: assommante(), location: 'corps', set: banc.setState });

    expect(banc.getState().pendingCascade).toBeNull();
    const live = banc.getState().battle!.combatants.find((c) => c.id === prey.id)!;
    expect(hasCondition(live, 'sonne')).toBe(false); // pas à la Tête → pas de Test opposé, pas de Sonné
  });
});

describe('Assommante à la Tête d’un héros : le coup attend le Test de l’Atout (#4011)', () => {
  it('la gratuite `onHit` du coup (Assaut féroce, LDB 10 l.78) attend la clôture du Test : LDB 62 l.233', () => {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    const g = banc.getState;
    E.weapons = [armeDeTest('marteau-a-bec-de-corbin')];
    E.talents = [...(E.talents ?? []), { talentId: 'assaut-feroce', times: 1 }];
    poserLElan(E, 3);
    poserLesBlessures(H, blessuresDeBase(200, 200, H));
    banc.setState({ battle: { ...g().battle! } });
    imposerLesD100(20, 23, 20, 23, 20, 23, 20, 23);
    doAttack(g, banc.setState, PASSE, E, H);
    g().jetLancer('cascade', idDeLaDefense(g()));
    g().jetImposerLeResultat('cascade', 97, idDeLaDefense(g()));
    expect(defenseEnCours(g())!.result).toMatchObject({ hit: true, location: 'tete' });
    g().jetValider('cascade');
    const gratuites = () => g().battle!.combatants.find((c) => c.id === E.id)!.freeAttacksThisRound?.['assaut-feroce'];
    const ouvertes = g().pendingCascade!.participants.filter((x) => !x.committed);
    expect(ouvertes.map((x) => x.kind)).toEqual(['testDeclenche']);
    expect(gratuites()).toBeUndefined();
    expect(defenseEnCours(g())).toBeNull();
    g().jetLancer('cascade', ouvertes[0].id);
    g().jetImposerLeResultat('cascade', 97, ouvertes[0].id); // gagné, le Test ôterait à E l'Avantage que la gratuite dépense
    g().jetValider('cascade');
    expect(gratuites()).toBe(1);
    expect(defenseEnCours(g())).toMatchObject({ attackerId: E.id, defenderId: H.id });
  });

  it('porteur HÉROS : la gratuite de son coup attend sa Force, puis la Résistance de la victime. LDB 10 l.78 ; LDB 62 l.233', () => {
    const { H, E } = heroFaceAUnEnnemi(banc, testScene());
    const g = banc.getState;
    H.weapons = [armeDeTest('marteau-a-bec-de-corbin')];
    H.talents = [...(H.talents ?? []), { talentId: 'assaut-feroce', times: 1 }];
    poserLElan(H, 3);
    poserLesBlessures(E, blessuresDeBase(200, 200, E));
    banc.setState({ battle: { ...g().battle! } });
    const res = { hit: true, attackerRoll: 20, netSL: 3, location: 'tete', damage: 3, woundsLost: 3, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST } as unknown as AttackResult;
    applyAttackResult(g, banc.setState, H, E, H.weapons[0], res, { suite: { passe: PASSE } });
    const etapes = () => (g().pendingCascade?.participants ?? []).map((x) => [x.kind, x.actorId, !!x.committed]);
    expect(etapes()).toEqual([['adverseDuTestOppose', H.id, false]]);
    imposerLesD100(5, 95);
    g().jetLancer('cascade', g().pendingCascade!.participants[0].id);
    g().jetValider('cascade');
    expect(etapes()).toEqual([['adverseDuTestOppose', H.id, true], ['testDeclenche', E.id, true], ['choixDeclenche', H.id, false]]);
  });
});
