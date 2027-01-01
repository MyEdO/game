/**
 * Talents d'attaque DÉCLENCHÉE en DONNÉE (`TalentData.effects` → op `grantFreeAttack{immediate}`, résolu
 * par `resolveFreeAttacks`). Assaut féroce (LDB 10 l.72-78) : « une fois par Round, si vous touchez en mêlée
 * → attaque supplémentaire (coût Avantage ou Mouvement) ». Preuve que créer un talent qui DONNE une attaque
 * fonctionne de bout en bout depuis la donnée.
 */
import { poserLElan } from '../engine/elan';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { resolveFreeAttacks } from './combat/gratuites';
import { avanceEtapeCascade, jouerLaMaladresse, jouerLaFrappe } from './cascade.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';

import type { AttackResult } from '../engine/modeDeCombat';
import { setCadence } from '../engine/cadence';
import { setRule } from '../engine/policy';
import { applySummon } from './summonFlow';
import { campGain } from './combat/advantagePool';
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

describe('Talents d’attaque déclenchée (grantFreeAttack en donnée)', () => {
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
    E.pos = { x: 11, y: 10 }; // adjacent → l'attaque supplémentaire est à portée
    return { H, E };
  }

  it('Assaut féroce (onHit) : une touche du héros déclenche UNE attaque supplémentaire (1/Round)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    H.talents = [...(H.talents ?? []), { talentId: 'assaut-feroce', times: 1 }];
    poserLElan(H, 3); // de quoi payer l'attaque supplémentaire (coût Avantage)
    banc.setState({ battle: { ...banc.getState().battle!, acted: false }, ...attaquePosee({ passe: PASSE, attackerId: H.id, targetId: E.id, location: null, result: HIT, defenseEnv: { parade: [], esquive: [] } }) });
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.freeAttacksThisRound?.['assaut-feroce']).toBe(1); // le talent a tiré son attaque supplémentaire, 1× ce Round
  });

  // Mode « Avantage de groupe » (AA 84 l.11-13, l.29-37) : une invocation alliée naît projetée sur la
  // réserve de son camp, et sa porte lit le solde que `campSpend` débite.
  it('Assaut féroce (mode groupe) : une invocation alliée paie sur la réserve du camp', () => {
    setRule('combat-aa-avantage-groupe', true);
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    campGain(banc.getState, H, 2, 'contenu');
    applySummon(banc.getState, banc.setState, H, { creature: { id: 'loup' }, count: 1 }, {});
    const loup = () => banc.getState().battle!.combatants.find((c) => c.summon)!;
    expect(loup().camp).toBe('groupe');
    expect(loup().advantage).toBe(2);
    loup().talents = [...(loup().talents ?? []), { talentId: 'assaut-feroce', times: 1 }];
    loup().pos = { x: 11, y: 11 };
    resolveFreeAttacks(banc.getState, banc.setState, loup(), 'onHit', E);
    expect(loup().freeAttacksThisRound?.['assaut-feroce']).toBe(1);
  });

  it('sans le talent : une touche ne déclenche AUCUNE attaque supplémentaire', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    poserLElan(H, 3);
    banc.setState({ battle: { ...banc.getState().battle!, acted: false }, ...attaquePosee({ passe: PASSE, attackerId: H.id, targetId: E.id, location: null, result: HIT, defenseEnv: { parade: [], esquive: [] } }) });
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.freeAttacksThisRound?.['assaut-feroce']).toBeUndefined();
  });

  // Frappe réactive (LDB 10 l.494-498) = CHOIX opt-in (« vous POUVEZ ») + Test d'Initiative. Pour un HÉROS
  // en cadence MANUELLE, ces deux jets sont CADENCE-AWARE : ils s'ouvrent en étapes de cascade influençables
  // (modale de choix puis Test d'Init), pas en silence — c'est le principe « aucun jet de héros muet ».
  function driveChoice(key: string) {
    avanceEtapeCascade(banc.getState, undefined, () => key);
  }
  function driveTest() {
    avanceEtapeCascade(banc.getState);
  }

  it('Frappe réactive (onCharged) : héros MANUEL → modale de CHOIX puis Test d’Init INFLUENÇABLE ; succès → riposte', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    H.talents = [...(H.talents ?? []), { talentId: 'frappe-reactive', times: 1 }];
    H.characteristics.initiative = 99; // Test d'Initiative Intermédiaire quasi-garanti

    resolveFreeAttacks(banc.getState, banc.setState, H, 'onCharged', E);
    // 1) Étape de CHOIX opt-in `choixDeclenche` (aucune frappe en silence).
    const choice = banc.getState().pendingCascade!;
    expect(choice.participants[choice.cursor].kind).toBe('choixDeclenche');
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.freeAttacksThisRound?.['frappe-reactive']).toBeUndefined();
    driveChoice('oui');
    // 2) Test d'Init INFLUENÇABLE (étape `testDeclenche`).
    const test = banc.getState().pendingCascade!;
    expect(test.participants[test.cursor].kind).toBe('testDeclenche');
    driveTest();
    // 3) Succès → la frappe gratuite, imputée 1× contre ce chargeur, se jette dans la fenêtre du héros.
    expect(attaqueEnCours(banc.getState())).toMatchObject({ attackerId: H.id, targetId: E.id, result: null });
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.freeAttacksThisRound?.['frappe-reactive']).toBe(1);
  });

  it('Frappe réactive d’un Frénétique tenu : sa fenêtre ne prend ni l’Action ni la gratuite d’Arme de la Frénésie (LDB 21 l.33 ; #1474)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    H.talents = [...(H.talents ?? []), { talentId: 'frappe-reactive', times: 1 }];
    H.characteristics.initiative = 99;
    H.psychState = [{ type: 'frenesie' }];
    const prise = banc.getState().battle!.acted;
    resolveFreeAttacks(banc.getState, banc.setState, H, 'onCharged', E);
    driveChoice('oui');
    driveTest();
    expect(attaqueEnCours(banc.getState())?.attackerId, 'la fenêtre de la riposte').toBe(H.id);
    jouerLaFrappe(banc.getState, 12);
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect([attaqueEnCours(banc.getState()), banc.getState().battle!.acted, h.freeAttacksThisTurn?.['arme'], h.freeAttacksThisRound?.['frappe-reactive']]).toEqual([null, prise, undefined, 1]);
  });

  it('Frappe réactive : « Renoncer » → aucune riposte (décision opt-in respectée)', () => {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    H.talents = [...(H.talents ?? []), { talentId: 'frappe-reactive', times: 1 }];
    resolveFreeAttacks(banc.getState, banc.setState, H, 'onCharged', E);
    driveChoice('non');
    expect(banc.getState().pendingCascade).toBeNull(); // pas de Test d'Init
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.freeAttacksThisRound?.['frappe-reactive']).toBeUndefined();
  });

  it('Frappe réactive (auto) : un héros en cadence AUTO riposte INLINE si le Test d’Init réussit, 1× par chargeur', () => {
    setCadence('auto');
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    H.talents = [...(H.talents ?? []), { talentId: 'frappe-reactive', times: 1 }];
    H.characteristics.initiative = 99; // Test d'Initiative quasi-garanti
    resolveFreeAttacks(banc.getState, banc.setState, H, 'onCharged', E);
    // Cadence auto : choix + Test d'Init inline. Graine 2 : la riposte rate sur un double (88) → sa
    // Maladresse est un dé du HÉROS (`jetSurfaced`), que le pilote mène (`combatAuto.autoResolveCascade`).
    const pc = banc.getState().pendingCascade!;
    expect(pc.participants[pc.cursor]).toMatchObject({ kind: 'jetDeMaladresse', actorId: H.id });
    jouerLaMaladresse(banc.getState);
    expect(banc.getState().pendingCascade).toBeNull();
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.freeAttacksThisRound?.['frappe-reactive']).toBe(1); // a riposté 1× contre ce chargeur
    // 2ᵉ tentative contre le MÊME chargeur ce Round : refusée (1× par chargeur).
    resolveFreeAttacks(banc.getState, banc.setState, H, 'onCharged', E);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.freeAttacksThisRound?.['frappe-reactive']).toBe(1);
  });
});
