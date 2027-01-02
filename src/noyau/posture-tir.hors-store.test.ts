import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { afterEach, describe, it, expect, beforeEach, vi } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { draineCascade } from './cascade.testkit';
import { imposerLesD100 } from './battleRng.testkit';
import { createHero } from '../engine/character';
import { testScene } from '../scenes/scene.testkit';
import { actionGate } from './actionRegistry';
import { attackEnv } from './combat/environnement';
import { openAttackCascade } from './combat/attaque';
import { previewAttack } from './combat/apercu';
import { STANCE_BLOCK } from './combat/defense';
import type { Combatant } from '../engine/types';
import { ligneDe } from '../engine/modLine.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { attaquePosee, lancerLAttaque } from './attaque.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { naitreLaTouche } from '../engine/modeDeCombat';

const DOSSIER = dirname(fileURLToPath(import.meta.url));
const lire = (rel: string) => readFileSync(join(DOSSIER, rel), 'utf8');

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });
afterEach(() => { vi.restoreAllMocks(); });

/**
 * POSTURE DE TIR PRÉ-ARMÉE (spec HUD combat §1a G5) — l'entrée `posture-tir` du registre cesse d'être
 * une dette : la case pose le choix HORS de la fenêtre de jet (`battle.stances`), la construction du
 * `AttaqueDue` le consomme, et le −10 « Tirer pendant un Round où vous utilisez aussi votre
 * Mouvement » (`LDB 14 l.70`, fiche `regles/tir-en-mouvement`) tombe pour de vrai — mesuré sur la
 * production (`previewAttack`), jamais sur une valeur recopiée.
 */
describe('G5 — posture de tir pré-armée (`battle.stances`)', () => {
  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 1 });
    banc.setState({ party: [hero], screen: 'campaign' });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    H.weapons = [{ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [] }] as never;
    H.pos = { x: 6, y: 10 };
    E.pos = { x: 12, y: 10 }; // hors de portée de contact → l'arme à distance est celle qui parle
    banc.setState({ battle: { ...banc.getState().battle!, turn: b.order.indexOf(H.id), acted: false, movementUsed: 0, movedPreAction: false } });
    return { H, E };
  }

  const armer = () => banc.jouerLaCase('posture-tir');
  const posturee = (id: string) => !!banc.getState().battle!.stances?.[id]?.tirImmobile;

  it('l’entrée du registre est VIVANTE : dispatcher + champ de posture, aucune dette déclarée', () => {
    const def = entreeDe('actions', 'posture-tir', catalogueDuProcessus())!;
    expect(def.blocked, 'la posture ne se déclare plus bloquée').toBeUndefined();
    expect(def.run).toBe('basculerLaPosture');
    expect(def.stance).toBe('tirImmobile');
  });

  it('la case ARME et DÉSARME la posture du combattant actif (bascule)', () => {
    const { H } = setup();
    expect(posturee(H.id)).toBe(false);
    armer();
    expect(posturee(H.id), 'un clic arme la posture').toBe(true);
    armer();
    expect(posturee(H.id), 're-clic : la posture se désarme').toBe(false);
  });

  it('le gate PORTE SA RAISON : sans arme à distance, et une fois le Mouvement entamé', () => {
    const { H } = setup();
    const ctx = () => ({ scene: banc.getState().scene, active: banc.getState().battle!.combatants.find((c) => c.id === H.id)!, battle: banc.getState().battle!, gameTime: banc.getState().gameTime });
    expect(actionGate('posture-tir', ctx()).ok, 'arc en main, Mouvement intact → offerte').toBe(true);

    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: 1 } });
    const bouge = actionGate('posture-tir', ctx());
    expect(bouge.ok).toBe(false);
    expect(bouge.reason).toEqual({ motif: 'movementStarted' });
    armer();
    expect(posturee(H.id), 'le store refuse ce que le gate refuse').toBe(false);
    expect(banc.getState().refus?.raison, 'et le dit, de la raison du gate').toEqual(bouge.reason);

    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: 0 } });
    (banc.getState().battle!.combatants.find((c) => c.id === H.id) as Combatant).weapons = [];
    const nu = actionGate('posture-tir', ctx());
    expect(nu.ok).toBe(false);
    expect(nu.reason).toEqual({ motif: 'noRangedWeapon' });
  });

  it('EFFET MÉCANIQUE : la posture armée passe dans le `AttaqueDue` et efface le −10 (LDB 14 l.70)', () => {
    const { H, E } = setup();
    const attaquant = () => banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    const cible = () => banc.getState().battle!.combatants.find((c) => c.id === E.id)!;
    const pa = () => ({ attackerId: H.id, targetId: E.id, location: null, result: null });

    openAttackCascade(banc.getState, banc.setState, pa(), fixtureText('Tir'), 'action/tirer');
    const mobile = attaqueEnCours(banc.getState())!;
    expect(mobile.tirImmobile, 'sans posture armée, rien n’est pré-rempli').toBeUndefined();
    const vMobile = previewAttack(banc.getState, attaquant(), cible(), undefined, { tirImmobile: mobile.tirImmobile });

    banc.setState({ pendingCascade: null }); // la fenêtre du premier tir tiendrait la main
    armer();
    openAttackCascade(banc.getState, banc.setState, pa(), fixtureText('Tir'), 'action/tirer');
    const immobile = attaqueEnCours(banc.getState())!;
    expect(immobile.tirImmobile, 'la posture pré-armée arrive dans la fenêtre de jet').toBe(true);
    const vImmobile = previewAttack(banc.getState, attaquant(), cible(), undefined, { tirImmobile: immobile.tirImmobile });

    // Le chiffre est celui de la PRODUCTION : l'écart mesuré est le cran « Complexe (-10) » du tir mobile.
    expect(vImmobile.target - vMobile.target).toBe(10);
    const ligne = (p: typeof vMobile) => ligneDe([...p.mods, ...(p.difficultyParts ?? [])], refDeRegle('tir-en-mouvement'));
    expect(ligne(vMobile)?.value).toBe(-10);
    expect(ligne(vImmobile), 'posture armée : plus aucune ligne « Tir en bougeant »').toBeUndefined();
  });

  it('la créature ailée qui garde son Mouvement tire en vol, à −20 ; posée ou Casse-cou, non (LDB 85 l.439 ; DPG 21 l.161)', () => {
    const { H, E } = setup();
    const enVol = (o: Partial<Combatant>, tirImmobile = false) => {
      const tireur = { ...H, ...o };
      const ligne = ligneDe(attackEnv(banc.getState, tireur, E, H.weapons[0], { tirImmobile }).env, refDeRegle('tir-en-vol'));
      return ligne && 'value' in ligne ? ligne.value : undefined;
    };
    const ailes = { traits: [{ id: 'vol', value: 30 }] };
    const casseCou = { talents: [{ id: 'casse-cou', times: 1 }] };
    expect([enVol({}), enVol(ailes), enVol(ailes, true), enVol({ ...ailes, ...casseCou })]).toEqual([undefined, -20, undefined, undefined]);
  });

  it('une posture PÉRIMÉE (Mouvement entamé depuis) ne se recopie pas dans le jet', () => {
    const { H, E } = setup();
    armer();
    banc.setState({ battle: { ...banc.getState().battle!, movementUsed: 1 } });
    openAttackCascade(banc.getState, banc.setState, { attackerId: H.id, targetId: E.id, location: null, result: null }, fixtureText('Tir'), 'action/tirer');
    expect(attaqueEnCours(banc.getState())!.tirImmobile).toBeUndefined();
  });

  it('la posture ne SURVIT pas au Tour : le changement de Tour vide `stances`', () => {
    const { H } = setup();
    armer();
    expect(posturee(H.id)).toBe(true);
    const tour = banc.getState().battle!.turn;
    banc.getState().terminerLeTour(); // l'Action intacte : le 1er geste arme la fin du tour, le 2ᵉ la passe
    banc.getState().terminerLeTour();
    expect(banc.getState().battle!.turn).not.toBe(tour);
    expect(banc.getState().battle!.stances?.[H.id]?.tirImmobile).toBeFalsy();
  });

  it('MÊLÉE : une attaque au contact ne porte JAMAIS une posture de tir', () => {
    const { H, E } = setup();
    armer();
    banc.jouerLaCase('posture-tas'); // l'autre posture aussi, si le contexte l'offre
    const epee = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0 }, uid: 'ep', qualities: [] } as never;
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    h.weapons = [...h.weapons, epee];
    const e = banc.getState().battle!.combatants.find((c) => c.id === E.id)!;
    e.pos = { x: 7, y: 10 }; // au contact : c'est l'épée qui parle
    openAttackCascade(banc.getState, banc.setState, { attackerId: H.id, targetId: E.id, location: null, result: null, weaponUid: 'ep' }, fixtureText('Attaque'), 'action/attaquer');
    const pa = attaqueEnCours(banc.getState())!;
    expect(pa.tirImmobile, 'un pending de mêlée ne porte pas `tirImmobile`').toBeUndefined();
    expect(pa.dansLeTas, 'un pending de mêlée ne porte pas `dansLeTas`').toBeUndefined();
  });
});

/**
 * MATRICE kind × ARMABLE × GAIN (sonde du juge adversarial promue en contrat). `attackEnv` ne donne le
 * choix qu'au HÉROS (`combat/defense.ts`, « l'IA/ennemi (pas d'option) ») : un tireur piloté ne gagne RIEN
 * à la posture, il ne doit donc ni pouvoir l'armer ni en payer le Mouvement.
 */
describe('G5 — postures et KIND du tireur (parité stricte avec `attackEnv`)', () => {
  function setup() {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 3 });
    banc.setState({ party: [hero], screen: 'campaign' });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    banc.abandonner();
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const E = b.combatants.find((c) => c.camp === 'ennemis')!;
    const arc = { label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [] } as never;
    H.weapons = [arc];
    E.weapons = [arc];
    H.pos = { x: 6, y: 10 };
    E.pos = { x: 12, y: 10 };
    banc.setState({ battle: { ...banc.getState().battle!, acted: false, movementUsed: 0, movedPreAction: false } });
    return { H, E };
  }

  it('ARMABLE : oui pour le héros, non pour le tireur piloté (et la raison le dit)', () => {
    const { H, E } = setup();
    const b = () => banc.getState().battle!;
    const par = (id: string) => b().combatants.find((c) => c.id === id)!;
    expect(STANCE_BLOCK.tirImmobile(banc.getState().scene, b(), par(H.id)), 'héros : armable').toBeNull();
    expect(STANCE_BLOCK.tirImmobile(banc.getState().scene, b(), par(E.id))).toEqual({ motif: 'stanceHeroOnlyHold' });
    expect(STANCE_BLOCK.dansLeTas(banc.getState().scene, b(), par(E.id))).toEqual({ motif: 'stanceHeroOnlyCrowd' });
  });

  it('GAIN : le tireur piloté ne brûle PAS son Mouvement, même `tirImmobile` posé sur le pending', () => {
    const { H, E } = setup();
    banc.setState({
      battle: { ...banc.getState().battle!, turn: banc.getState().battle!.order.indexOf(E.id), acted: false, movementUsed: 0 },
      ...attaquePosee({ passe: PASSE,
        attackerId: E.id, targetId: H.id, location: null, tirImmobile: true, defenseEnv: { parade: [], esquive: [] },
        result: naitreLaTouche({ attackerRoll: 40, netSL: 1, location: 'corps', damage: 3, woundsLost: 3, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST }, 'gardee'),
      }),
    });
    banc.getState().jetValider('cascade');
    expect(banc.getState().battle!.movementUsed, 'aucun gain de posture → aucun Mouvement dépensé').toBe(0);
  });
});

/**
 * « TIRER DANS LE TAS » — `LDB 14 l.104` (bonus +20/+40/+60, succès appliqué au hasard) et
 * `LDB 14 l.114` (verbatim : « Si vous n'avez cure de savoir sur qui vous tirez, vous gagnez un bonus allant
 * de +20 à +60 ») : c'est un CHOIX, donc une posture de console au patron de `posture-tir`.
 */
describe('G5 — posture « Dans le tas » (`dansLeTas`)', () => {
  /** `serre` : deux badauds AU CONTACT de la cible → groupe de 3 avec elle (seuil `crowdMod`). */
  function setup(serre: boolean) {
    const hero = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'H', seed: 5 });
    banc.setState({ party: [hero], screen: 'campaign' });
    banc.getState().lancerLaScene(testScene());
    banc.getState().lancerLeCombat('enc-mutants');
    banc.getState().fenetreValider('debutDuRound');
    const b = banc.getState().battle!;
    const H = b.combatants.find((c) => c.camp === 'groupe')!;
    const foes = b.combatants.filter((c) => c.camp === 'ennemis');
    const E = foes[0];
    H.weapons = [{ label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 8 }, range: 60, qualities: [] }] as never;
    H.pos = { x: 6, y: 10 };
    E.pos = { x: 12, y: 10 };
    // Les AUTRES adversaires : collés à la cible (groupe serré) ou dispersés au loin.
    foes.slice(1).forEach((f, i) => { f.pos = serre ? { x: 12 + (i % 2), y: 11 } : { x: 20 + i, y: 2 }; });
    banc.setState({ battle: { ...banc.getState().battle!, turn: b.order.indexOf(H.id), acted: false, movementUsed: 0 } });
    return { H, E, foes };
  }

  it('gate : offerte face à un GROUPE serré, refusée (avec sa raison) sans groupe', () => {
    const nu = setup(false);
    const ctx = (id: string) => ({ scene: banc.getState().scene, active: banc.getState().battle!.combatants.find((c) => c.id === id)!, battle: banc.getState().battle!, gameTime: banc.getState().gameTime });
    const refus = actionGate('posture-tas', ctx(nu.H.id));
    expect(refus.ok).toBe(false);
    expect(refus.reason).toEqual({ motif: 'stanceNoCrowd' });

    const tas = setup(true);
    expect(actionGate('posture-tas', ctx(tas.H.id)).ok, 'un groupe de 3 au contact ouvre la posture').toBe(true);
  });

  it('EFFET MÉCANIQUE : armée, elle passe dans le pending et ajoute le bonus de groupe (LDB 14 l.104)', () => {
    const { H, E, foes } = setup(true);
    const attaquant = () => banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    const cible = () => banc.getState().battle!.combatants.find((c) => c.id === E.id)!;
    expect(foes.length, 'la rencontre doit fournir de quoi faire un groupe').toBeGreaterThanOrEqual(3);

    banc.jouerLaCase('posture-tas');
    expect(banc.getState().battle!.stances?.[H.id]?.dansLeTas).toBe(true);
    openAttackCascade(banc.getState, banc.setState, { attackerId: H.id, targetId: E.id, location: null, result: null }, fixtureText('Tir'), 'action/tirer');
    const pa = attaqueEnCours(banc.getState())!;
    expect(pa.dansLeTas, 'la posture pré-armée arrive dans la fenêtre de jet').toBe(true);

    const vise = previewAttack(banc.getState, attaquant(), cible(), undefined, {});
    const tas = previewAttack(banc.getState, attaquant(), cible(), undefined, { dansLeTas: pa.dansLeTas });
    expect(tas.target - vise.target).toBe(20); // groupe de 3 à 6 → Accessible (+20)
    const ligne = ligneDe([...tas.mods, ...(tas.difficultyParts ?? [])], refDeRegle('tirer-dans-le-tas'));
    expect(ligne?.value).toBe(20);
  });

  /**
   * DÉPENSE PAR POSTURE. Le tir immobile a un PRIX (le Mouvement du Tour, `LDB 14 l.70`) : le tir le
   * consomme. « Dans le tas » n'en a aucun (`LDB 14 l.104` : un modificateur de Test, rien à dépenser)
   * — elle tient jusqu'au changement de Tour, qui vide `stances`. Une purge en bloc les confondait.
   */
  it('un tir IMMOBILE ne désarme que SA posture : « Dans le tas » survit au coup', () => {
    const { H, E } = setup(true);
    banc.jouerLaCase('posture-tir');
    banc.jouerLaCase('posture-tas');
    const armees = () => banc.getState().battle!.stances?.[H.id] ?? {};
    expect(armees().tirImmobile, 'tir immobile armé').toBe(true);
    expect(armees().dansLeTas, '« Dans le tas » armée').toBe(true);

    openAttackCascade(banc.getState, banc.setState, { attackerId: H.id, targetId: E.id, location: null, result: null }, fixtureText('Tir'), 'action/tirer');
    const pa = attaqueEnCours(banc.getState())!;
    expect(pa.tirImmobile, 'le coup part immobile').toBe(true);
    imposerLesD100(30);
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    draineCascade(banc.getState);

    expect(banc.getState().battle!.movementUsed, 'le tir immobile a bien payé son Mouvement').toBeGreaterThan(0);
    expect(armees().tirImmobile, 'la posture DÉPENSÉE tombe').toBeFalsy();
    expect(armees().dansLeTas, 'la posture SANS PRIX reste armée').toBe(true);
    banc.getState().terminerLeTour();
    expect(banc.getState().battle!.stances?.[H.id]?.dansLeTas, 'et le Tour, lui, la vide').toBeFalsy();
  });

  it('la posture se refuse hors contexte : sans groupe, le store ne l’arme pas', () => {
    const { H } = setup(false);
    banc.jouerLaCase('posture-tas');
    expect(banc.getState().battle!.stances?.[H.id]?.dansLeTas).toBeFalsy();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'stanceNoCrowd' });
  });
});

/**
 * GARDE STRUCTURELLE (grief « prédicat unique ») : le prédicat des postures vit à UN seul endroit.
 * Aucune surface ne peut re-dériver « Mouvement intact » à la main — c'est cette divergence qui avait
 * fait mentir la fenêtre de jet sur le kind du tireur ET sur l'arme employée.
 */
describe('G5 — le prédicat de posture n’est recodé nulle part', () => {
  it('aucune surface ne re-dérive le Mouvement de la posture (`STANCE_BLOCK` seul)', () => {
    // Périmètre = la SURFACE de la posture au noyau (le registre des actions) : c'est là qu'un
    // second prédicat naît. `combat/gestes/attaque.ts` porte le même motif pour l'économie du Mouvement elle-même
    // (Maladresse, annulation de segment), qui n'a rien d'une posture.
    for (const rel of ['../noyau/actionRegistry.ts']) {
      expect(lire(rel), `${rel} recode le prédicat de posture`).not.toMatch(/movementUsed\s*===\s*0/);
    }
    // … et le prédicat, lui, l'exprime bien (une garde qui ne mesure rien serait verte pour rien).
    expect(lire('../noyau/combat/defense.ts')).toMatch(/battle\.movementUsed > 0/);
  });
});
