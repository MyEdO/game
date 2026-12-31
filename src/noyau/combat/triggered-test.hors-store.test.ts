import { idsDeTest } from '../../engine/idsDeTest.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { catalogueDuBanc, ouvrirLeBanc, type Banc } from '../banc.testkit';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { createHero } from '../../engine/character';
import { seedBattleRng } from '../battleRng';
import { stacks } from '../../engine/pionsDEtat';
import { hasCondition } from '../../engine/conditions';
import { combatTestPenalty } from '../../engine/porteeDUnTest';
import { poserLEtat } from '../../engine/poseDesEtats';
import type { DureeDeLaPose } from '../../engine/dureeDesEtats';
import { rawCombatTestBase, skillBaseValue } from '../../engine/skills';
import { inexplique } from '../cascade.testkit';
import { initialNet } from '../etat';
import { intentAllowedFor } from '../netOwnership';
import { modalOwnerOf } from '../modalArbiter';
import { appliquerLIntentionDUnSiege } from '../intentionsDeSiege';
import { TIME_COST } from '../../engine/timeCost';
import { modificateurDeDifficulte, type Combatant } from '../../engine/types';

import { testScene } from '../../scenes/scene.testkit';
import { setCadence } from '../../engine/cadence';
import { COND } from '../../engine/etatsNommes';

const cat = catalogueDeTest(livreDe(catalogueDuBanc()));
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat }); });

function sonner(c: Combatant, valeur = 1): void {
  poserLEtat(c, COND.sonne, valeur, cat);
}

/**
 * Mâchoires d'acier (LDB 10) en effet DÉCLENCHÉ `onGainCondition` data-driven, résolu cadence-aware
 * par la brique `combat/triggeredTest` : « chaque fois que vous gagnez un État Sonné… Test de
 * Résistance Intermédiaire → ignore 1 + DR ». On vérifie : (a) héros MANUEL gagnant Sonné en combat →
 * étape de cascade `testDeclenche` NON lancée (influençable) puis `jetLancer('cascade', id)`+`jetValider('cascade')` retire
 * 1 + DR ; (b) ENNEMI avec Mâchoires → résolu INLINE (jamais d'étape de cascade) ; (c) le filtre
 * `condition` : gagner un AUTRE État (Empoisonné) ne déclenche PAS Mâchoires.
 */
describe('Mâchoires d’acier — effet onGainCondition cadence-aware (brique triggeredTest)', () => {
  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 }, cat);
    banc.setState({ party: [hero] });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const enemies = b.combatants.filter((c) => c.camp === 'ennemis');
    const E = enemies[0];
    enemies.slice(1).forEach((e) => (e.dead = true));
    H.pos = { x: 10, y: 10 };
    E.pos = { x: 20, y: 20 };
    banc.setState({ battle: { ...b }, pendingCascade: null, pendingLogQueue: [] });
    return { H, E };
  }

  function choisir(reponse: 'oui' | 'non') {
    const cascade = banc.getState().pendingCascade!;
    const choix = cascade.participants[cascade.cursor];
    expect(choix.kind).toBe('choixDeclenche');
    banc.getState().jetRegler('cascade', 'choix', reponse, choix.id);
    banc.getState().jetValider('cascade');
  }

  it('héros MANUEL gagne Sonné → choix, puis Test de Résistance influençable', () => {
    seedBattleRng(7);
    const { H } = setup();
    H.talents = [...(H.talents ?? []), { talentId: 'machoires-d-acier', times: 1 }];

    sonner(H, 2); // déclenche onGainCondition → routé en cascade (héros manuel)

    const c = banc.getState().pendingCascade!;
    expect(c).toBeTruthy();
    expect(c.purpose).toBe('combat');
    expect(c.participants).toHaveLength(1);
    expect(c.participants[0]).toMatchObject({ kind: 'choixDeclenche', actorId: H.id });
    choisir('oui');
    const step = banc.getState().pendingCascade!.participants[1];
    expect(step.kind).toBe('testDeclenche');
    expect(step.actorId).toBe(H.id);
    expect(step.result).toBeFalsy(); // pas encore lancé → Chance/Résilience possibles
    expect(step.meta?.onSuccess).toBeTruthy(); // la conséquence voyage dans le meta (sérialisable, coop)
    expect(step.meta?.onFail).toBeTruthy();
  });

  it('RAW : la pénalité d’État (Sonné ×2 = −20) est comptée UNE seule fois dans le Test (≠ testValue + combatTestPenalty = −40)', () => {
    seedBattleRng(7);
    const { H } = setup();
    H.talents = [...(H.talents ?? []), { talentId: 'machoires-d-acier', times: 1 }];
    // Effet ACTIF char-QUALIFIÉ : il vit dans la valeur TESTÉE de combat et PAS dans la valeur NUE. Sans
    // lui, `base` vaudrait `rawCombatTestBase` par coïncidence et l'assert ne discriminerait rien.
    H.activeEffects = [...(H.activeEffects ?? []), { id: 'fx-e', label: 'Mystracine', duration: { scale: 'permanent' }, testModChar: 'endurance', testMod: -10 } as never];
    sonner(H, 2); // H porte Sonné AU MOMENT du Test → sa pénalité ne compte qu'UNE fois
    choisir('oui');
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    const nue = skillBaseValue(H, { skill: { id: 'resistance' } }, cat);
    expect(nue, 'sonde inerte : sans écart nue/valeur testée, l’assert passerait par coïncidence').not.toBe(rawCombatTestBase(H, { skill: { id: 'resistance' } }, undefined, cat));
    // `base` = Niveau de Compétence NU (`LDB 09 l.17`) ; `target` = valeur TESTÉE de combat + Intermédiaire(0)
    // + `combatTestPenalty` (UNE fois) ; tout l'écart entre les deux est NOMMÉ en `mods` (zéro chip anonyme).
    expect(step.base).toBe(nue);
    expect(step.target).toBe(rawCombatTestBase(H, { skill: { id: 'resistance' } }, undefined, cat) + modificateurDeDifficulte('intermediaire', '4e') + combatTestPenalty(H, {}, cat));
    expect(inexplique(step)).toBe(0);
    expect(combatTestPenalty(H, {}, cat)).toBe(-20); // 2 pions de Sonné : −10 par pion (LDB 16 l.11) — comptés une fois
  });

  it('héros MANUEL : jetLancer@cascade + jetValider@cascade retire 1 + DR États Sonné (Résistance réussie)', () => {
    seedBattleRng(5);
    const { H } = setup();
    H.characteristics.endurance = 90; // Endurance élevée → Test de Résistance réussi
    H.talents = [...(H.talents ?? []), { talentId: 'machoires-d-acier', times: 1 }];

    sonner(H, 2);
    choisir('oui');
    const step = banc.getState().pendingCascade!.participants.find((s) => s.kind === 'testDeclenche')!;
    expect(step).toBeTruthy();

    banc.getState().jetLancer('cascade', step.id);
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((x) => x.id === H.id)!;
    expect(stacks(h, COND.sonne, cat)).toBeLessThan(2); // au moins 1 Sonné retiré (1 + DR)
  });

  it('le porteur peut renoncer et conserver les deux États', () => {
    const { H } = setup();
    H.talents = [{ talentId: 'machoires-d-acier', times: 1 }];
    sonner(H, 2);

    choisir('non');

    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'testDeclenche')).toBeFalsy();
    expect(stacks(H, COND.sonne, cat)).toBe(2);
  });

  it('un réserviste reste porteur de sa réaction au siège invité pendant la bataille', () => {
    setup();
    const get = banc.getState;
    const reserve = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'R', seed: 2 }, cat);
    reserve.talents = [{ talentId: 'machoires-d-acier', times: 1 }];
    reserve.characteristics.endurance = 90;
    banc.setState({
      party: [...get().party, reserve],
      net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [reserve.id]: 1 }, slots: [0, 1, 0, 0] },
    });
    expect(get().battle?.combatants.some((c) => c.id === reserve.id)).toBe(false);

    const porteur = () => get().party.find((c) => c.id === reserve.id)!;
    sonner(porteur(), 1);

    const choix = get().pendingCascade!.participants[0];
    const args = ['cascade', 'choix', 'oui', choix.id];
    expect(modalOwnerOf(get())).toBe(reserve.id);
    expect(intentAllowedFor(get(), 0, 'jetRegler', args)).toBe(false);
    expect(intentAllowedFor(get(), 1, 'jetRegler', args)).toBe(true);
    banc.setState({ net: { ...get().net, mySeat: 1 } });
    choisir('oui');
    const jet = get().pendingCascade!.participants[1];
    expect(jet).toMatchObject({ kind: 'testDeclenche', actorId: reserve.id });
    seedBattleRng(8);
    get().jetLancer('cascade', jet.id);
    expect(get().pendingCascade!.participants[1].result?.success).toBe(true);
    get().jetValider('cascade');
    expect(stacks(porteur(), COND.sonne, cat)).toBe(0);
  });

  it.each<DureeDeLaPose>([{ roundsLeft: 5 }, { depuis: 0, minutes: 5 }])('la cadence automatique peut retirer un Sonné temporisé dès son gain (%o)', (duree) => {
    const { H } = setup();
    setCadence('auto');
    seedBattleRng(8);
    H.characteristics.endurance = 90;
    H.talents = [{ talentId: 'machoires-d-acier', times: 1 }];

    poserLEtat(H, COND.sonne, 1, cat, { duree });

    expect(stacks(H, COND.sonne, cat)).toBe(0);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('ENNEMI avec Mâchoires gagne Sonné → résolu INLINE (jamais d’étape de cascade)', () => {
    seedBattleRng(5);
    const { E } = setup();
    E.characteristics.endurance = 90; // Résistance réussie → retrait inline
    E.talents = [...(E.talents ?? []), { talentId: 'machoires-d-acier', times: 1 }];

    sonner(E, 2); // ennemi → branche inline (jamais de cascade)

    expect(banc.getState().pendingCascade).toBeNull(); // AUCUNE étape de cascade pour un ennemi
    const e = banc.getState().battle!.combatants.find((x) => x.id === E.id)!;
    expect(stacks(e, COND.sonne, cat)).toBeLessThan(2); // Sonné retiré inline (Résistance réussie)
    // La ligne de journal de l'effet inline part dans la file différée (drainée au rendu).
    expect(banc.getState().pendingLogQueue.length).toBeGreaterThan(0);
  });

  it('filtre `condition` : un héros qui gagne un AUTRE État (Empoisonné) ne déclenche PAS Mâchoires', () => {
    seedBattleRng(7);
    const { H } = setup();
    H.talents = [...(H.talents ?? []), { talentId: 'machoires-d-acier', times: 1 }];

    poserLEtat(H, COND.empoisonne, 1, cat, { auteur: null }); // gain d'un AUTRE État → le filtre `condition:'sonne'` bloque

    expect(banc.getState().pendingCascade).toBeNull(); // pas de Mâchoires (condition ≠ sonne)
    expect(hasCondition(H, COND.empoisonne, cat)).toBe(true);   // l'Empoisonné est bien posé
  });

  it('héros en cadence AUTO gagne Sonné → résolu INLINE (auto-piloté comme un monstre, pas de cascade)', () => {
    setCadence('auto');
    seedBattleRng(5);
    const { H } = setup();
    H.characteristics.endurance = 90;
    H.talents = [...(H.talents ?? []), { talentId: 'machoires-d-acier', times: 1 }];

    sonner(H, 2);

    expect(banc.getState().pendingCascade).toBeNull(); // auto → pas d'étape influençable
    const h = banc.getState().battle!.combatants.find((x) => x.id === H.id)!;
    expect(stacks(h, COND.sonne, cat)).toBeLessThan(2); // retrait inline
  });
});


it('« Tout résoudre » du siège invité s’arrête devant le Test d’entretien du siège hôte', () => {
  const get = banc.getState;
  const invite = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'I', seed: 1 }, cat);
  const hote = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 2 }, cat);
  for (const c of [invite, hote]) {
    c.characteristics['force-mentale'] = 90;
    poserLEtat(c, COND.brise, 1, cat);
  }
  banc.setState({
    party: [invite, hote],
    net: { ...initialNet(), mode: 'hote', mySeat: 0, ownership: { [invite.id]: 1, [hote.id]: 0 }, slots: [0, 1, 0, 0] },
  });

  seedBattleRng(8);
  get().avancerLeTemps(TIME_COST.combatRound);
  expect(modalOwnerOf(get())).toBe(invite.id);
  expect(appliquerLIntentionDUnSiege(get, 1, 'jetLancer', ['cascade'])).toBe('appliquee');

  const cascade = get().pendingCascade!;
  const restant = cascade.participants[cascade.cursor];
  expect(restant).toMatchObject({ kind: 'testDeclenche', actorId: hote.id, result: null });
  expect(restant.committed).toBeFalsy();
  expect(get().party.map((c) => stacks(c, COND.brise, cat))).toEqual([0, 1]);
  expect(modalOwnerOf(get())).toBe(hote.id);
  expect(appliquerLIntentionDUnSiege(get, 0, 'jetLancer', ['cascade'])).toBe('appliquee');
  expect(get().party.map((c) => stacks(c, COND.brise, cat))).toEqual([0, 0]);
});
