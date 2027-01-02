/**
 * Talents d'attaque DÉCLENCHÉE en DONNÉE (`TalentData.effects` → op `grantFreeAttack{immediate}`, résolu
 * par `resolveFreeAttacks`). LDB 10 l.78 ; LDB 10 l.498. Preuve que créer un talent qui DONNE une attaque
 * fonctionne de bout en bout depuis la donnée.
 */
import { poserLElan } from '../engine/elan';
import { echelleDe } from '../geometry/grid';
import { refusDuMouvement } from './mount';
import { applyAttackResult } from './combat/toucheDuCoup';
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
import type { BattleState } from './etatDeBataille';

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
    banc.setState({ battle: { ...banc.getState().battle!, turn: banc.getState().battle!.order.indexOf(H.id), acted: false }, ...attaquePosee({ passe: PASSE, attackerId: H.id, targetId: E.id, location: null, result: HIT, defenseEnv: { parade: [], esquive: [] } }) });
    banc.getState().jetValider('cascade');
    expect(offre(), 'les deux prix du livre, et le refus').toEqual(['avantage', 'mouvement', 'non']);
    expect(vif(H.id).freeAttacksThisRound?.['assaut-feroce'], 'rien ne part sans son accord').toBeUndefined();
    driveChoice('avantage');
    expect([vif(H.id).freeAttacksThisRound?.['assaut-feroce'], vif(H.id).advantage, banc.getState().battle!.movementUsed], 'l’Avantage de la touche, puis le prix').toEqual([1, 3, 0]);
  });

  /** Les options de l'étape de choix au curseur. */
  const offre = () => { const pc = banc.getState().pendingCascade; const e = pc?.participants[pc.cursor]; return e?.kind === 'choixDeclenche' ? e.options?.map((o) => o.key) : undefined; };
  const vif = (id: string) => banc.getState().battle!.combatants.find((c) => c.id === id)!;
  /** Le tour de `H`, au contact de `E`, `H` riche de `elan` et d'un niveau `times` d'Assaut féroce. */
  function aSonTour(elan: number, times = 1, bataille: Partial<BattleState> = {}) {
    banc.getState().ensemencerLeTirage(2);
    const { H, E } = setup();
    H.talents = [...(H.talents ?? []), { talentId: 'assaut-feroce', times }];
    poserLElan(H, elan);
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, turn: b.order.indexOf(H.id), movementUsed: 0, movedPreAction: false, acted: true, ...bataille } });
    return { H, E, toucher: (suite: object = {}) => applyAttackResult(banc.getState, banc.setState, vif(H.id), vif(E.id), vif(H.id).weapons[0], { ...HIT, advantageTo: null } as AttackResult, { suite: { passe: PASSE, enchainement: { mode: 'aucun' }, ...suite } }) };
  }

  it('Assaut féroce se paie du Mouvement entier, sans Avantage (LDB 10 l.78)', () => {
    const { H, toucher } = aSonTour(0);
    toucher({ gratuitesALaTouche: true });
    expect(offre()).toEqual(['mouvement', 'non']);
    driveChoice('mouvement');
    const { battle, scene } = banc.getState();
    expect([vif(H.id).freeAttacksThisRound?.['assaut-feroce'], refusDuMouvement(battle!, vif(H.id), echelleDe(scene))]).toEqual([1, 'mouvementEpuise']);
  });

  it('Mouvement entamé : le Mouvement n’est plus un prix, et sans Avantage rien n’est offert (#2592)', () => {
    aSonTour(1, 1, { movementUsed: 1 }).toucher({ gratuitesALaTouche: true });
    expect(offre()).toEqual(['avantage', 'non']);
    aSonTour(0, 1, { movementUsed: 1 }).toucher({ gratuitesALaTouche: true });
    expect(offre()).toBeUndefined();
  });

  it('une fois par Round, au deuxième niveau comme au premier (LDB 10 l.78, l.11)', () => {
    const { H, toucher } = aSonTour(3, 2);
    toucher({ gratuitesALaTouche: true });
    driveChoice('avantage');
    jouerLaFrappe(banc.getState, 12);
    expect([vif(H.id).freeAttacksThisRound?.['assaut-feroce'], offre()]).toEqual([1, undefined]);
  });

  it('toute touche à son tour l’offre ; hors de son tour, aucune que le coup principal n’annonce (#2592)', () => {
    aSonTour(3).toucher();
    expect(offre()).toEqual(['avantage', 'mouvement', 'non']);
    const { H, toucher } = aSonTour(3);
    const b = banc.getState().battle!;
    banc.setState({ battle: { ...b, turn: b.order.findIndex((id) => id !== H.id) } });
    toucher();
    expect(offre()).toBeUndefined();
  });

  it('l’IA l’achète, d’Avantage d’abord, de son Mouvement sinon (#2592)', () => {
    for (const [elan, use] of [[2, false], [0, true]] as const) {
      const { H, toucher } = aSonTour(elan);
      vif(H.id).aiControlled = true;
      toucher({ gratuitesALaTouche: true });
      expect([offre(), vif(H.id).freeAttacksThisRound?.['assaut-feroce'], banc.getState().battle!.movementUsed > 0]).toEqual([undefined, 1, use]);
    }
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
    resolveFreeAttacks(banc.getState, banc.setState, loup(), 'onHit', E, { attackType: 'melee' });
    driveChoice('avantage');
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
