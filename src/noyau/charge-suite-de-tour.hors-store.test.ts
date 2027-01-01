/**
 * UN TOUR EN COURS PART AU PLUS UNE FOIS (#3058, #1852, #3059) : pour une clé de tour, l'IA décide une fois et chaque
 * geste différé — décidé par l'IA (frappe, poursuivre, sort, zone, déplacer) ou frappe pilotée du joueur — part au plus
 * une fois ; un tour suspendu se reprend par SA suite, jamais par un rejeu ni par un second armement.
 *
 * Cas canonique : un héros en Auto-combat charge un porteur de Frappe réactive (LDB 10 l.498), dont la riposte
 * ouvre sa fenêtre sur le chargeur pendant le télégraphe de la charge. Chaque test épingle sa
 * graine et AFFIRME le chemin qu'il prend.
 */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { BattleState, GesteDeSuite } from './etatDeBataille';
import { advanceTurn, maybeRunEnemyTurn } from './combat/passageDuTour';
import { aiTurnLog, clearAiTurnLog } from './combat/journalIA';
import { finalizeHeroDeath, instantaneAvantLeCoup } from './combat/critique';
import { appliquerLIntentionDUnSiege } from './intentionsDeSiege';
import { readCorpus } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { seedBattleRng } from './battleRng';
import { startCascade } from './cascade';
import { avanceEtapeCascade } from './cascade.testkit';
import { deDeCombat } from './ouvertureDuTour.testkit';
import { fenetreDAttaque } from './fenetreDAttaque';
import { cleDeFixture } from './noyau.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { bus, EVT } from './bus';
import { spawnEnemy } from './monde/spawn';
import { setCadence } from '../engine/cadence';
import { reglerLaPartie, retablirLaPartie } from './reglesDeLaPartie.testkit';
import { isOutOfAction } from '../engine/poseDesEtats';
import { issuesDesTestsDe } from '../engine/journal.testkit';
import { herosDeScenario } from '../scenes/test-scenarios/_heros';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { blessuresSurLeProfil, blessuresDeBase, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { sourceDeLaGraine } from './rollSeam';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { idDeLaDefense, jouerLaDefense } from './defenseReactive.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { incantationEnCours } from './etapeDIncantation';
import { jeterLIncantation } from './incantation.testkit';
import { poserLesBlessures } from '../engine/characteristics';

const chars = { 'capacite-de-combat': 45, 'capacite-de-tir': 50, force: 35, endurance: 35, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const mk = (id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }, weapons: Weapon[] = [sword], pv = 40): Combatant =>
  (blessuresSurLeProfil({ id, name: id, label: id, camp, ...(camp === 'groupe' ? {} : { porteurDeFiche: FICHE_DE_TEST }), characteristics: { ...chars }, conditions: [], engagedWith: [], skills: [], talents: [],
     weapons, advantage: elanFixe(0), size: 'moyenne', pos, wounds: blessuresDeBase(pv),
     armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4 }) as unknown as Combatant);
const sword: Weapon = { name: 'Épée', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, uid: 'sw', qualities: [] } as unknown as Weapon;
const CROSSBOW: Weapon = { label: 'Arbalète', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 60, reload: 1, qualities: [], uid: 'xb', loaded: false } as unknown as Weapon;

/** Pose un combat de Round 1 (ordre = ordre des combattants), en solo. */
function poser(banc: Banc, seed: number, combattants: Combatant[]): void {
  seedBattleRng(seed);
  const ids = combattants.map((c) => c.id);
  const battle = {
    combatants: combattants, order: ids, baseOrder: ids, turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({
    battle, mode: 'battle', scene: testScene(), party: combattants.filter((c) => c.camp === 'groupe'),
    pendingCascade: null, suspendedCascades: [],
    net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat: undefined, ownership: {} },
  } as never);
}

/** Le héros `h` (Auto-combat), hors contact, charge `e`, porteur de Frappe réactive au Test d'Initiative quasi-garanti. */
function charge(banc: Banc, seed: number, autres: Combatant[] = [], pvDuChargeur = 40): void {
  const h = mk('h', 'groupe', { x: 4, y: 0 }, [sword], pvDuChargeur);
  const e = mk('e', 'ennemis', { x: 0, y: 0 });
  e.talents = [{ talentId: 'frappe-reactive', times: 1 }] as never;
  e.characteristics.initiative = 99;
  poser(banc, seed, [h, e, ...autres]);
}

let banc: Banc;
const g = () => banc.getState();
const b = () => g().battle!;
const attaques = (de: string, sur?: string) => b().log.filter((l) => l.kind === 'attaque' && l.actorId === de && (!sur || l.targetId === sur)).length;
const decisions = (id: string, round = 1) => aiTurnLog().filter((r) => r.id === id && r.round === round).length;
/** Les ouvertures du tour de `id` au Round `round` : ses décisions hors re-décision du tour ouvert (#5179). */
const ouvertures = (id: string, round = 1) => aiTurnLog().filter((r) => r.id === id && r.round === round && !r.redecision).length;
const suite = (): GesteDeSuite['kind'] | undefined => b().tourEnCours?.suite?.geste.kind;
const parquee = () => !!b().tourEnCours?.parquee;

/** Reprend les échéances une à une tant que `encore` tient (borne : un pilote qui ne progresse pas ÉCHOUE). */
function tantQue(encore: () => boolean, borne = 300): void {
  for (let i = 0; i < borne && encore(); i++) if (!banc.jusquALaProchaine()) return;
}
/** Le combat tient au premier tour du Round 1. */
const auPremierTour = () => b().turn === 0 && b().round === 1 && !b().over;

/** Joue la séquence ouverte comme le joueur jusqu'à sa clôture : une fenêtre de défense par Lancer → Appliquer,
 *  toute autre étape par le kit (`avanceEtapeCascade`). */
function jouerLaSequence(borne = 40): void {
  for (let i = 0; i < borne; i++) {
    if (defenseEnCours(g())) { jouerLaDefense(g); continue; }
    if (avanceEtapeCascade(g) === undefined) return;
  }
}

/** Une fenêtre NEUTRE (séquence d'affichage) qui tient la main du combat dans toute cadence : un choix sans défaut
 *  authoré attend le joueur (`combatAuto.ts`). */
function ouvrirUneFenetreNeutre(acteurId: string): void {
  startCascade(g, banc.setState, { title: fixtureText('T'), purpose: 'combat', steps: [{ id: 'aff', kind: cleDeFixture('display'), actorId: acteurId, options: [{ key: 'ok', label: fixtureText('OK') }] }] });
}

/** Le joueur tranche et valide l'unique étape de la fenêtre neutre : la séquence se clôt (`jetValider('cascade')`). */
function fermerLaFenetreNeutre(): void {
  avanceEtapeCascade(g);
}

/** Le joueur remet l'Auto-combat (effet de la préférence de cadence, `state/preferences.ts`). */
function remettreLAutoCombat(): void {
  setCadence('auto');
  g().reprendreLaCadence();
}
/** Le joueur reprend la main (cadence manuelle). */
function passerEnManuel(): void {
  setCadence('manuel');
  g().reprendreLaCadence();
}

describe('#3058 — la charge du héros en Auto-combat sur un porteur de Frappe réactive : UNE décision, UNE frappe', () => {
  it('A-avant (graine 3) : la fenêtre de la riposte se ferme AVANT la frappe — la suite attend, puis part une fois', () => {
    banc = ouvrirLeBanc({ cadence: 'auto' });
    clearAiTurnLog();
    charge(banc, 3);
    maybeRunEnemyTurn(g, banc.setState);
    let fenetre = false;
    let preuve: { suite?: string; parquee: boolean; reticule?: string; attaques: number } | null = null;
    for (let i = 0; i < 300 && auPremierTour(); i++) {
      const avant = !!defenseEnCours(g());
      if (!banc.jusquALaProchaine()) break;
      if (defenseEnCours(g())) fenetre = true;
      if (avant && !defenseEnCours(g()) && !preuve) preuve = { suite: suite(), parquee: parquee(), reticule: g().actorAim?.fromId, attaques: attaques('h', 'e') };
    }
    expect(fenetre, 'chemin : la riposte ouvre SA fenêtre sur le chargeur').toBe(true);
    expect(preuve, 'preuve d’instance : à la fermeture, la frappe est la SUITE armée du tour, réticule tenu, rien frappé').toEqual({ suite: 'frappePilotee', parquee: false, reticule: 'h', attaques: 0 });
    expect(attaques('h', 'e'), 'une frappe').toBe(1);
    expect(ouvertures('h'), 'une ouverture du tour').toBe(1);
    expect(b().turn, 'le tour a avancé').toBe(1);
  });

  it('A-parquée (graine 3) : la frappe échoit PENDANT la fenêtre que le joueur tient — elle est parquée, puis part une fois', () => {
    banc = ouvrirLeBanc({ cadence: 'auto' });
    clearAiTurnLog();
    charge(banc, 3);
    maybeRunEnemyTurn(g, banc.setState);
    tantQue(() => !defenseEnCours(g()));
    expect(defenseEnCours(g())?.defenderId, 'chemin : le chargeur se défend de la riposte').toBe('h');
    const fenetreRiposte = defenseEnCours(g());
    passerEnManuel(); // la fenêtre tient la main du joueur
    expect(() => banc.reprendreTout()).not.toThrow();
    expect(defenseEnCours(g()), 'la fenêtre de la riposte tient toujours la main').toEqual(fenetreRiposte);
    expect([suite(), parquee(), attaques('h', 'e')], 'la frappe échue sur la main tenue est PARQUÉE, rien frappé').toEqual(['frappePilotee', true, 0]);
    jouerLaSequence();
    remettreLAutoCombat();
    tantQue(auPremierTour);
    expect(attaques('h', 'e'), 'la frappe du chargeur n’est pas perdue : une').toBe(1);
    expect(ouvertures('h'), 'une ouverture du tour').toBe(1);
    expect(b().turn, 'le tour a avancé').toBe(1);
  });

  it('E (graine 1) : la riposte met le chargeur hors de combat — aucune frappe, le tour avance', () => {
    banc = ouvrirLeBanc({ cadence: 'auto' });
    clearAiTurnLog();
    charge(banc, 1, [mk('h2', 'groupe', { x: 9, y: 9 })], 1);
    maybeRunEnemyTurn(g, banc.setState);
    tantQue(auPremierTour);
    expect(isOutOfAction(b().combatants.find((c) => c.id === 'h')!, g().catalogue), 'chemin : la riposte a mis le chargeur hors de combat').toBe(true);
    expect(attaques('e', 'h'), 'la riposte a frappé').toBe(1);
    expect(attaques('h'), 'le chargeur ne frappe pas').toBe(0);
    expect(b().turn, 'le tour a avancé').toBe(1);
  });

  it('E-fin (graine 1) : la riposte met le dernier héros hors de combat — le combat finit, sans télégraphe de son geste', () => {
    banc = ouvrirLeBanc({ cadence: 'auto' });
    clearAiTurnLog();
    charge(banc, 1, [], 1);
    maybeRunEnemyTurn(g, banc.setState);
    tantQue(() => !b().over);
    expect([b().over?.groupe, attaques('e', 'h'), attaques('h')], 'chemin : la riposte a fini le combat avant la frappe du chargeur').toEqual(['defaite', 1, 0]);
    expect([g().actorAim, g().actorMove, g().actorAoe], 'aucun télégraphe ne survit au combat').toEqual([null, null, null]);
  });

  it('E-victoire (graine 1) : la riposte du héros met le dernier ennemi hors de combat — sous la séquence de fin, aucun télégraphe de son geste', () => {
    banc = ouvrirLeBanc();
    clearAiTurnLog();
    const e = mk('e', 'ennemis', { x: 4, y: 0 }, [sword], 1);
    e.traits = [{ id: 'corruption', arg: 'mineure' }] as never;
    const h = mk('h', 'groupe', { x: 0, y: 0 });
    h.talents = [{ talentId: 'frappe-reactive', times: 1 }] as never;
    h.characteristics.initiative = 99;
    h.aiControlled = true; // riposte résolue par l'IA ; le héros manuel `h2` tient le Test de fin de combat
    poser(banc, 1, [e, h, mk('h2', 'groupe', { x: 9, y: 9 })]);
    maybeRunEnemyTurn(g, banc.setState);
    tantQue(() => !isOutOfAction(b().combatants[0], g().catalogue));
    expect([isOutOfAction(b().combatants[0], g().catalogue), attaques('h', 'e'), attaques('e')], 'chemin : la riposte a fini l’ennemi avant sa frappe').toEqual([true, 1, 0]);
    expect([g().pendingCascade?.purpose, b().over], 'chemin : la séquence de fin de combat tient la main, la victoire attend').toEqual(['combat', null]);
    expect([g().actorAim, g().actorMove, g().actorAoe], 'aucun télégraphe sous la séquence de fin').toEqual([null, null, null]);
    banc.reprendreTout();
    expect([g().actorAim, g().actorMove, g().actorAoe], 'ni après l’échéance de son geste').toEqual([null, null, null]);
  });

  it('H (graine 3) : bascule en manuel pendant la suite parquée — la frappe de la charge s’ouvre au joueur, qui la joue à la main, puis remet l’Auto-combat — une frappe, le tour avance', () => {
    banc = ouvrirLeBanc({ cadence: 'auto' });
    clearAiTurnLog();
    charge(banc, 3);
    maybeRunEnemyTurn(g, banc.setState);
    tantQue(() => !defenseEnCours(g()));
    passerEnManuel();
    banc.reprendreTout();
    expect([suite(), parquee()], 'chemin : la frappe est parquée').toEqual(['frappePilotee', true]);
    jouerLaSequence();
    tantQue(() => !attaqueEnCours(g()));
    expect(attaqueEnCours(g())?.attackerId, 'la frappe de SA charge s’ouvre au joueur, qui tient son jet').toBe('h');
    lancerLAttaque(g());
    g().jetValider('cascade');
    jouerLaSequence();
    expect([attaques('h', 'e'), b().acted], 'le joueur a frappé à la main : son Action est dépensée').toEqual([1, true]);
    remettreLAutoCombat();
    expect(g().actorAim, 'la frappe jouée, aucun réticule ne reste').toBeNull();
    tantQue(auPremierTour);
    expect(attaques('h', 'e'), 'une frappe au total').toBe(1);
    expect(decisions('h'), 'la décision du tour, puis la re-décision du tour resté sans suite').toBe(2);
    expect(b().turn, 'le tour a avancé').toBe(1);
  });

  it('H′ (graine 3) : bascule en manuel pendant la suite NON parquée — la frappe de la charge s’ouvre au joueur ; retour en Auto sans geste du joueur — la frappe part une fois', () => {
    banc = ouvrirLeBanc({ cadence: 'auto' });
    clearAiTurnLog();
    charge(banc, 3);
    maybeRunEnemyTurn(g, banc.setState);
    tantQue(() => !defenseEnCours(g()));
    tantQue(() => !!defenseEnCours(g()));
    expect([suite(), parquee(), attaques('h', 'e')], 'chemin : la fenêtre est close, la frappe attend son échéance').toEqual(['frappePilotee', false, 0]);
    passerEnManuel();
    banc.reprendreTout();
    expect([suite(), attaqueEnCours(g())?.attackerId, attaques('h', 'e')], 'la frappe de SA charge s’ouvre au joueur, rien frappé').toEqual([undefined, 'h', 0]);
    remettreLAutoCombat();
    tantQue(auPremierTour);
    expect(attaques('h', 'e'), 'une frappe').toBe(1);
    expect(ouvertures('h'), 'une ouverture du tour').toBe(1);
    expect(b().turn, 'le tour a avancé').toBe(1);
  });

  it('H″ (graine 3) : le joueur reprend la main avant l’échéance de la frappe de SA charge — son clic ne double pas la frappe, qui part une fois', () => {
    banc = ouvrirLeBanc({ cadence: 'auto' });
    clearAiTurnLog();
    charge(banc, 3);
    maybeRunEnemyTurn(g, banc.setState);
    tantQue(() => !defenseEnCours(g()));
    tantQue(() => !!defenseEnCours(g()));
    passerEnManuel();
    cliquerSurLeCombattant(g, 'e', { confirm: true });
    jouerLaSequence();
    expect([suite(), attaques('h', 'e')], 'chemin : la frappe de la charge est la suite du geste, le clic n’en ouvre pas une autre').toEqual(['frappePilotee', 0]);
    remettreLAutoCombat();
    tantQue(auPremierTour);
    expect(attaques('h', 'e'), 'une frappe').toBe(1);
    expect(b().turn, 'le tour a avancé').toBe(1);
  });

  it('Action dépensée ET fenêtre ouverte à l’échéance (graine 3) : la suite est parquée, puis le tour avance une fois', () => {
    banc = ouvrirLeBanc({ cadence: 'auto' });
    clearAiTurnLog();
    charge(banc, 3);
    maybeRunEnemyTurn(g, banc.setState);
    tantQue(() => !defenseEnCours(g()));
    tantQue(() => !!defenseEnCours(g()));
    passerEnManuel();
    reglerLaPartie('combat-sur-la-defensive', true);
    try {
      g().prendreLaDefensive(); // une Action hors attaque : aucune frappe pilotée ne devance la suite (LDB 13 l.108-110)
    } finally { retablirLaPartie('combat-sur-la-defensive'); }
    remettreLAutoCombat();
    ouvrirUneFenetreNeutre('h');
    banc.reprendreTout();
    expect([suite(), parquee(), b().acted, b().turn], 'chemin : la suite échue sur la fenêtre est parquée, l’Action dépensée').toEqual(['frappePilotee', true, true, 0]);
    fermerLaFenetreNeutre();
    tantQue(auPremierTour);
    expect(attaques('h', 'e'), 'aucune frappe').toBe(0);
    expect(b().turn, 'le tour a avancé une fois').toBe(1);
  });
});

/** L'ennemi `e`, source de Peur du héros MANUEL `h` qui le craint, s'en approche (Peur à l'approche, LDB 21 l.27). */
function approche(banc: Banc, depart: { x: number; y: number }): void {
  const h = mk('h', 'groupe', { x: 0, y: 0 });
  h.psychState = [{ type: 'peur', sourceId: 'e', indice: 2, calmeDR: 0 }];
  const e = mk('e', 'ennemis', depart);
  e.movement = 2;
  e.traits = [{ id: 'bestial' }]; // sans langage, il ne dicte rien à qui le craint. LDB 85 l.57
  poser(banc, 4, [e, h]);
}
const bandeOuverte = () => !!g().pendingCascade?.participants.some((s) => s.kind === 'testDeclencheEnBande');

describe('#3058 — Peur à l’approche (LDB 21 l.27) : la bande tient la main pendant la suite du tour', () => {
  it('B (graine 1) : la frappe échoit sur la bande — parquée, puis UNE frappe à sa clôture', () => {
    banc = ouvrirLeBanc();
    clearAiTurnLog();
    approche(banc, { x: 3, y: 0 });
    maybeRunEnemyTurn(g, banc.setState);
    tantQue(() => !bandeOuverte());
    expect(bandeOuverte(), 'chemin : l’approche ouvre la bande de Peur').toBe(true);
    banc.avancer(3000);
    expect([suite(), parquee(), attaques('e', 'h')], 'la frappe est parquée, rien frappé').toEqual(['frappePilotee', true, 0]);
    g().jetLancer('cascadeEnBande', 'h');
    g().jetValider('cascade');
    tantQue(() => !defenseEnCours(g()));
    jouerLaSequence();
    banc.reprendreTout();
    expect(attaques('e', 'h'), 'une frappe').toBe(1);
    expect(ouvertures('e'), 'une ouverture du tour').toBe(1);
  });

  it('B′ (graine 1) : déplacement sans contact — le « poursuivre » échu sur la bande est parqué, puis le tour avance une fois', () => {
    banc = ouvrirLeBanc();
    clearAiTurnLog();
    approche(banc, { x: 7, y: 0 });
    maybeRunEnemyTurn(g, banc.setState);
    tantQue(() => !bandeOuverte());
    expect(bandeOuverte(), 'chemin : l’approche ouvre la bande de Peur').toBe(true);
    banc.avancer(3000);
    expect([suite(), parquee(), b().turn], 'le « poursuivre » est parqué').toEqual(['poursuivre', true, 0]);
    g().jetLancer('cascadeEnBande', 'h');
    g().jetValider('cascade');
    banc.reprendreTout();
    expect(attaques('e'), 'aucune frappe').toBe(0);
    expect(ouvertures('e'), 'une ouverture du tour').toBe(1);
    expect([b().round, b().turn], 'le tour a avancé une fois').toEqual([1, 1]);
  });

  it('C (graine 1) : la bande jouée AVANT l’échéance — la frappe part à son échéance, une fois', () => {
    banc = ouvrirLeBanc();
    clearAiTurnLog();
    approche(banc, { x: 3, y: 0 });
    maybeRunEnemyTurn(g, banc.setState);
    tantQue(() => !bandeOuverte());
    expect([bandeOuverte(), suite(), parquee()], 'chemin : la bande est ouverte, la frappe attend son échéance').toEqual([true, 'frappePilotee', false]);
    g().jetLancer('cascadeEnBande', 'h');
    g().jetValider('cascade');
    tantQue(() => !defenseEnCours(g()));
    jouerLaSequence();
    banc.reprendreTout();
    expect(attaques('e', 'h'), 'une frappe').toBe(1);
    expect(ouvertures('e'), 'une ouverture du tour').toBe(1);
  });
});

/** Un lanceur ennemi (Langue (Magick)) qui connaît `sort`, face aux héros MANUELS `heros`. */
function lanceur(banc: Banc, seed: number, sort: string, heros: Combatant[]): void {
  const e = spawnEnemy({ ref: 'humain' }, 'e', { x: 1, y: 1 }, sourceDeLaGraine, undefined, banc.getState().catalogue);
  e.characteristics.intelligence = 60;
  e.characteristics['force-mentale'] = 60;
  e.skills = [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 } as never];
  e.spells = [sort];
  e.weapons = [];
  poser(banc, seed, [e, ...heros]);
}
const pretire = (id: string, pos: { x: number; y: number }): Combatant => {
  const h = herosDeScenario(idsDeTest, 'soldat');
  h.id = id; h.label = id; h.pos = pos; poserLesBlessures(h, blessuresDeBase(99, 99, h));
  return h;
};
/** Compte les incantations ouvertes par `id`. */
function incantations(id: string): () => number {
  let n = 0;
  banc.subscribe((s, p) => { if (incantationEnCours(s)?.casterId === id && incantationEnCours(p)?.casterId !== id) n++; });
  return () => n;
}

describe('#3058 — fenêtre neutre à l’échéance d’un geste : il est parqué, puis exécuté UNE fois', () => {
  /** Laisse l'IA décider (le minuteur de tour échoit) et rend le geste qu'elle a différé. */
  const decider = (): GesteDeSuite['kind'] | undefined => { maybeRunEnemyTurn(g, banc.setState); tantQue(() => !b().tourEnCours); return suite(); };
  /** La fenêtre neutre tient la main à l'échéance, puis se clôt. */
  const tenirPuisClore = (acteurId: string) => {
    ouvrirUneFenetreNeutre(acteurId);
    banc.avancer(3000);
    const tenue = [suite(), parquee()];
    fermerLaFenetreNeutre();
    return tenue;
  };

  it('F-frappe (graine 1) : au contact du héros manuel, la frappe parquée part une fois', () => {
    banc = ouvrirLeBanc();
    clearAiTurnLog();
    poser(banc, 1, [mk('e', 'ennemis', { x: 1, y: 0 }), mk('h', 'groupe', { x: 0, y: 0 })]);
    expect(decider(), 'chemin : l’IA décide une frappe').toBe('frappe');
    expect(tenirPuisClore('e'), 'parquée sur la fenêtre').toEqual(['frappe', true]);
    tantQue(() => !defenseEnCours(g()));
    jouerLaSequence();
    banc.reprendreTout();
    expect(attaques('e', 'h'), 'une frappe').toBe(1);
    expect(ouvertures('e'), 'une ouverture du tour').toBe(1);
    expect(b().turn, 'le tour a avancé').toBe(1);
  });

  it('F-poursuivre (graine 1) : la recharge prend l’Action — le « poursuivre » parqué avance le tour une fois', () => {
    banc = ouvrirLeBanc();
    clearAiTurnLog();
    poser(banc, 1, [mk('e', 'ennemis', { x: 9, y: 0 }, [{ ...CROSSBOW }]), mk('h', 'groupe', { x: 0, y: 0 })]);
    expect(decider(), 'chemin : l’IA recharge, puis poursuit son tour').toBe('poursuivre');
    expect(tenirPuisClore('e'), 'parqué sur la fenêtre').toEqual(['poursuivre', true]);
    banc.reprendreTout();
    expect([b().round, b().turn], 'le tour a avancé une fois').toEqual([1, 1]);
    expect(ouvertures('e'), 'une ouverture du tour').toBe(1);
  });

  it('M9 (graine 1) : un « poursuivre » réarmé ne part pas au minuteur qu’il remplace', () => {
    banc = ouvrirLeBanc();
    clearAiTurnLog();
    poser(banc, 1, [mk('e', 'ennemis', { x: 9, y: 0 }, [{ ...CROSSBOW }]), mk('h', 'groupe', { x: 0, y: 0 })]);
    expect(decider(), 'chemin : l’IA recharge, puis poursuit son tour').toBe('poursuivre');
    const premier = b().tourEnCours?.suite?.n ?? 0;
    ouvrirUneFenetreNeutre('e');
    fermerLaFenetreNeutre(); // la clôture réarme le « poursuivre » du tour
    expect(b().tourEnCours?.suite?.n, 'chemin : la suite est réarmée').toBe(premier + 1);
    banc.jusquALaProchaine(); // le minuteur du premier armement
    expect(b().turn, 'le minuteur remplacé n’avance pas le tour').toBe(0);
    banc.jusquALaProchaine();
    expect([b().round, b().turn], 'le réarmement avance le tour, une fois').toEqual([1, 1]);
  });

  it('F-sort (graine 1) : la Fléchette parquée s’incante une fois', () => {
    banc = ouvrirLeBanc();
    clearAiTurnLog();
    lanceur(banc, 1, 'flechette', [pretire('h', { x: 7, y: 7 })]);
    const n = incantations('e');
    expect(decider(), 'chemin : l’IA décide un sort').toBe('sort');
    expect(tenirPuisClore('e'), 'parqué sur la fenêtre').toEqual(['sort', true]);
    banc.reprendreTout();
    expect(n(), 'une incantation').toBe(1);
    expect(ouvertures('e'), 'une ouverture du tour').toBe(1);
  });

  it('F-zone (graine 5) : le Vortex d’âmes parqué s’incante une fois', () => {
    banc = ouvrirLeBanc();
    clearAiTurnLog();
    // LDB 48 : le Vortex n'est un Projectile que contre un Mort-vivant (`missileContre`).
    const mortVivant = (h: Combatant): Combatant => ({ ...h, traits: [{ id: 'mort-vivant' }] });
    lanceur(banc, 5, 'vortex-d-ames', [pretire('h0', { x: 5, y: 5 }), pretire('h1', { x: 6, y: 5 })].map(mortVivant));
    const n = incantations('e');
    expect(decider(), 'chemin : l’IA décide une zone').toBe('zone');
    expect(g().actorAoe?.casterId, 'le télégraphe de zone est posé').toBe('e');
    expect(tenirPuisClore('e'), 'parquée sur la fenêtre').toEqual(['zone', true]);
    banc.reprendreTout();
    expect(n(), 'une incantation').toBe(1);
    expect(ouvertures('e'), 'une ouverture du tour').toBe(1);
  });

  it('F-déplacer (graine 1) : le déplacement parqué se joue une fois', () => {
    banc = ouvrirLeBanc();
    clearAiTurnLog();
    poser(banc, 1, [mk('e', 'ennemis', { x: 12, y: 0 }), mk('h', 'groupe', { x: 0, y: 0 })]); // hors de portée de Charge (LDB 15 l.35)
    let glisses = 0;
    const off = bus.on(EVT.ANIM_MOVE, (p: { id: string }) => { if (p.id === 'e') glisses++; });
    try {
      expect(decider(), 'chemin : l’IA décide un déplacement').toBe('deplacer');
      expect(g().actorMove?.id, 'le télégraphe de déplacement est posé').toBe('e');
      expect(tenirPuisClore('e'), 'parqué sur la fenêtre').toEqual(['deplacer', true]);
      banc.reprendreTout();
    } finally { off(); }
    expect(glisses, 'un déplacement').toBe(1);
    expect(g().actorMove, 'le télégraphe est effacé par son auteur').toBeNull();
    expect(ouvertures('e'), 'une ouverture du tour').toBe(1);
  });
});

describe('#3058 — un geste décidé par l’IA ne part pas par-dessus une Action humaine', () => {
  it('H-sort (graine 1) : sort parqué sur une fenêtre, bascule en manuel, le joueur incante, retour en Auto — une incantation, le tour avance', () => {
    banc = ouvrirLeBanc({ cadence: 'auto' });
    clearAiTurnLog();
    const h = herosDeScenario(idsDeTest, 'sorcier');
    h.id = 'h'; h.label = 'h'; h.pos = { x: 1, y: 1 }; poserLesBlessures(h, blessuresDeBase(99, 99, h));
    h.characteristics.intelligence = 60;
    h.skills = [...h.skills.filter((sk) => sk.id !== 'langue'), { id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 60 } as never];
    h.spells = ['flechette'];
    h.weapons = [];
    poser(banc, 1, [h, pretire('e', { x: 7, y: 7 })]);
    b().combatants[1].camp = 'ennemis';
    const n = incantations('h');
    maybeRunEnemyTurn(g, banc.setState);
    tantQue(() => !b().tourEnCours);
    expect(suite(), 'chemin : l’IA du héros décide un sort').toBe('sort');
    ouvrirUneFenetreNeutre('h');
    passerEnManuel();
    banc.reprendreTout();
    expect([suite(), parquee(), n()], 'chemin : le sort échu sur la fenêtre est parqué, rien incanté').toEqual(['sort', true, 0]);
    fermerLaFenetreNeutre();
    g().incanterLeSort(h.id, 'flechette');
    cliquerSurLeCombattant(g, 'e', { confirm: true });
    for (let i = 0; i < 6 && incantationEnCours(g()); i++) { if (incantationEnCours(g())!.result == null) jeterLIncantation(g()); else g().jetValider('cascade'); }
    jouerLaSequence();
    expect([n(), b().acted], 'le joueur a incanté à la main : son Action est dépensée').toEqual([1, true]);
    remettreLAutoCombat();
    tantQue(auPremierTour);
    expect(n(), 'une incantation au total').toBe(1);
    expect(ouvertures('h'), 'une ouverture du tour').toBe(1);
    expect(b().turn, 'le tour a avancé').toBe(1);
  });
});

describe('#3058 — un déplacement décidé par l’IA ne part pas par-dessus un Mouvement humain', () => {
  it('H-déplacer (graine 1) : déplacement parqué sur une fenêtre, bascule en manuel, le joueur se déplace, retour en Auto — le déplacement parqué ne part pas, l’IA re-décide sur le reste, le tour avance', () => {
    banc = ouvrirLeBanc({ cadence: 'auto' });
    clearAiTurnLog();
    poser(banc, 1, [mk('h', 'groupe', { x: 12, y: 0 }), mk('e', 'ennemis', { x: 0, y: 0 })]); // hors de portée de Charge (LDB 15 l.35)
    let glisses = 0;
    const off = bus.on(EVT.ANIM_MOVE, (p: { id: string }) => { if (p.id === 'h') glisses++; });
    try {
      maybeRunEnemyTurn(g, banc.setState);
      tantQue(() => !b().tourEnCours);
      expect(suite(), 'chemin : l’IA du héros décide un déplacement').toBe('deplacer');
      ouvrirUneFenetreNeutre('h');
      passerEnManuel();
      banc.reprendreTout();
      expect([suite(), parquee(), glisses], 'chemin : le déplacement échu sur la fenêtre est parqué, rien joué').toEqual(['deplacer', true, 0]);
      fermerLaFenetreNeutre();
      g().cliquerLaCase({ x: 11, y: 0 }, undefined, { confirm: true });
      expect(b().movementUsed, 'le joueur s’est déplacé à la main').toBeGreaterThan(0);
      const apresLeJoueur = glisses;
      remettreLAutoCombat();
      tantQue(auPremierTour);
      expect(glisses - apresLeJoueur, 'le déplacement parqué ne part pas : au plus le pas re-décidé sur le Mouvement restant').toBeLessThanOrEqual(1);
    } finally { off(); }
    expect([ouvertures('h'), decisions('h')], 'une ouverture du tour, puis une re-décision sur ce que le joueur a laissé').toEqual([1, 2]);
    expect(b().turn, 'le tour a avancé').toBe(1);
  });
});

describe('#3058 — un geste périmé ne touche pas au tour suivant', () => {
  it('I (graine 1) : l’échéance d’un acteur dont le tour est passé ne frappe pas, ni n’efface la suite et le réticule du suivant', () => {
    banc = ouvrirLeBanc();
    clearAiTurnLog();
    poser(banc, 1, [mk('e', 'ennemis', { x: 1, y: 0 }), mk('e2', 'ennemis', { x: 0, y: 1 }), mk('h', 'groupe', { x: 0, y: 0 })]);
    maybeRunEnemyTurn(g, banc.setState);
    tantQue(() => !b().tourEnCours);
    expect([b().tourEnCours?.cle, suite()], 'chemin : `e` a armé sa frappe').toEqual(['1:0:e', 'frappe']);
    advanceTurn(g, banc.setState); // le tour passe avant l'échéance
    tantQue(() => b().tourEnCours?.cle !== '1:1:e2');
    const sienne = b().tourEnCours?.suite;
    expect([sienne?.geste.kind, g().actorAim?.fromId], 'chemin : `e2` a armé SA frappe, réticule posé').toEqual(['frappe', 'e2']);
    banc.jusquALaProchaine(); // l'échéance périmée de `e` (850 ms après son armement, avant celle de `e2`)
    expect([attaques('e'), attaques('e2')], 'la frappe périmée de `e` ne part pas, celle de `e2` attend').toEqual([0, 0]);
    expect(b().tourEnCours?.suite, 'la suite de `e2` tient').toBe(sienne);
    expect(g().actorAim?.fromId, 'le réticule de `e2` tient').toBe('e2');
  });
});

describe('#3058 — saut de tour sans talent (une séquence de conséquences ouverte par la frappe)', () => {
  for (const graine of [2, 19, 25]) {
    it(`G (graine ${graine}) : au contact, 400 PV, Auto-combat — chaque combattant ouvre son tour une fois par Round`, () => {
      banc = ouvrirLeBanc({ cadence: 'auto' });
      clearAiTurnLog();
      poser(banc, graine, [mk('h', 'groupe', { x: 1, y: 0 }, [sword], 400), mk('e', 'ennemis', { x: 0, y: 0 }, [sword], 400)]);
      maybeRunEnemyTurn(g, banc.setState);
      let sequenceApresLaFrappe = false;
      for (let i = 0; i < 2000 && b().round <= 3 && !b().over; i++) {
        if (!banc.jusquALaProchaine()) break;
        if (b().acted && g().pendingCascade) sequenceApresLaFrappe = true;
      }
      expect(sequenceApresLaFrappe, 'chemin : une frappe a ouvert une séquence de conséquences').toBe(true);
      for (const r of [1, 2]) for (const id of ['h', 'e']) expect(ouvertures(id, r), `${id}, Round ${r}`).toBe(1);
    });
  }
});

/** Le héros MANUEL `h`, hors contact, charge `e` (porteur de Frappe réactive au Test d'Initiative quasi-garanti, sauf
 *  `reactive: false`). */
function chargeManuelle(seed: number, o: { reactive?: boolean; autres?: Combatant[]; pvDuChargeur?: number; depart?: { x: number; y: number } } = {}): void {
  banc = ouvrirLeBanc({ cadence: 'manuel' });
  clearAiTurnLog();
  charge(banc, seed, o.autres ?? [], o.pvDuChargeur ?? 40);
  if (o.reactive === false) qui('e').talents = [];
  if (o.depart) qui('h').pos = { ...o.depart };
}
const qui = (id: string): Combatant => b().combatants.find((c) => c.id === id)!;
const cliquerLaCharge = () => cliquerSurLeCombattant(g, 'e', { confirm: true, intentionId: 'charge' });
const frappeOuverte = () => (attaqueEnCours(g()) ? { de: attaqueEnCours(g())!.attackerId, fromCharge: !!attaqueEnCours(g())!.fromCharge, annulable: !!attaqueEnCours(g())!.chargeUndo } : null);
/** Le joueur lance et applique la frappe ouverte, puis joue la séquence jusqu'à sa clôture. */
function frapper(): void {
  lancerLAttaque(g());
  g().jetValider('cascade');
  jouerLaSequence();
}

describe('#3059 — la Charge d’un héros MANUEL fait « être Chargé » ; sa frappe différée ne se perd pas', () => {
  it('A (graine 4) : la cible réagit AVANT toute frappe du héros ; après sa défense, la frappe du héros s’ouvre une fois, le tour reste le sien', () => {
    chargeManuelle(4);
    cliquerLaCharge();
    expect([defenseEnCours(g())?.defenderId, attaques('h'), frappeOuverte()], 'la riposte ouvre la défense du chargeur avant toute frappe de sa part').toEqual(['h', 0, null]);
    banc.reprendreTout();
    expect([suite(), parquee(), frappeOuverte()], 'la frappe échue pendant la défense tenue est parquée, pas perdue').toEqual(['frappePilotee', true, null]);
    jouerLaSequence();
    expect(attaques('e', 'h'), 'la riposte a frappé').toBe(1);
    banc.reprendreTout();
    expect(frappeOuverte(), 'la frappe de la Charge s’ouvre, sans Annuler : la cible a répondu').toEqual({ de: 'h', fromCharge: true, annulable: false });
    frapper();
    banc.reprendreTout();
    expect([attaques('h', 'e'), frappeOuverte(), b().turn], 'une frappe, rien ne se rouvre, le tour du joueur reste le sien').toEqual([1, null, 0]);
  });

  it('A′ (graine 4) : une cible pilotée par un humain choisit sa réaction (une étape de choix) avant le jet d’attaque du chargeur', () => {
    chargeManuelle(4);
    banc.setState({ net: { ...g().net, gmSeat: 0 } } as never);
    cliquerLaCharge();
    const etapes = () => g().pendingCascade?.participants.map((p) => p.kind) ?? [];
    expect([etapes(), frappeOuverte(), attaques('h')], 'la réaction s’offre au pilote de la cible, avant toute frappe').toEqual([['choixDeclenche'], null, 0]);
    jouerLaSequence();
    banc.reprendreTout();
    expect(frappeOuverte()?.de, 'la frappe du chargeur s’ouvre ensuite').toBe('h');
  });

  it('A″ (graine 4) : la riposte d’une cible tenue se jette dans SA fenêtre ; la frappe échue de la Charge l’attend (#1474)', () => {
    chargeManuelle(4);
    banc.setState({ net: { ...g().net, gmSeat: 0 } } as never);
    cliquerLaCharge();
    for (let i = 0; i < 5 && !attaqueEnCours(g()); i++) avanceEtapeCascade(g, undefined, () => 'oui');
    expect(frappeOuverte(), 'la fenêtre de la riposte').toMatchObject({ de: 'e' });
    banc.reprendreTout();
    expect([frappeOuverte()?.de, parquee()], 'la frappe du chargeur est parquée, la riposte tient sa fenêtre').toEqual(['e', true]);
    lancerLAttaque(g());
    g().jetValider('cascade');
    jouerLaSequence();
    expect(attaques('e', 'h'), 'la riposte a frappé une fois').toBe(1);
    banc.reprendreTout();
    expect(frappeOuverte(), 'puis la frappe de la Charge s’ouvre').toMatchObject({ de: 'h', fromCharge: true });
  });

  it('B (graine 4) : coop — l’invité charge par intent : chez l’hôte, la cible réagit avant, la frappe de l’invité s’ouvre après', () => {
    chargeManuelle(4);
    banc.setState({ net: { ...g().net, mode: 'hote', mySeat: 0, roomCode: 'ABCDEF', seatNames: { 0: 'Hôte', 1: 'Antoine' }, ownership: { h: 1 }, slots: [1, 1, 0, 0] } } as never);
    expect(appliquerLIntentionDUnSiege(g, 1, 'cliquerLaCase', [{ ...qui('e').pos! }, 'e', { confirm: true, intentionId: 'charge' }]), 'l’intent de l’invité est appliqué').toBe('appliquee');
    expect([defenseEnCours(g())?.defenderId, attaques('h'), frappeOuverte()], 'la riposte ouvre la défense du chargeur avant toute frappe').toEqual(['h', 0, null]);
    for (let i = 0; i < 40; i++) {
      if (defenseEnCours(g())) { appliquerLIntentionDUnSiege(g, 1, 'jetLancer', ['cascade', idDeLaDefense(g())]); appliquerLIntentionDUnSiege(g, 1, 'jetValider', ['cascade']); continue; }
      if (avanceEtapeCascade(g) === undefined) break;
    }
    banc.reprendreTout();
    expect([frappeOuverte()?.de, b().turn], 'la frappe de l’invité s’ouvre chez l’hôte, son tour tient').toEqual(['h', 0]);
  });

  it('C (graine 4) : une Charge SANS Avantage (course trop courte, LDB 15 l.37) fait aussi « être Chargé »', () => {
    chargeManuelle(4, { depart: { x: 2, y: 0 } });
    qui('h').movement = 8;
    cliquerLaCharge();
    expect([qui('h').advantage, qui('h').chargedThisTurn, defenseEnCours(g())?.defenderId], 'aucun Avantage, chargé, la cible réagit').toEqual([0, true, 'h']);
  });

  it('D (graine 4) : sans réaction de la cible, l’Annuler d’avant le jet défait la Charge', () => {
    chargeManuelle(4, { reactive: false });
    cliquerLaCharge();
    banc.reprendreTout();
    expect(frappeOuverte(), 'aucune réaction : la frappe s’ouvre annulable').toEqual({ de: 'h', fromCharge: true, annulable: true });
    expect(fenetreDAttaque(g())?.annulation, 'la fenêtre offre l’Annuler').toBeNull();
    g().jetAnnuler('cascade');
    expect([qui('h').pos, qui('h').chargedThisTurn, frappeOuverte(), g().pendingCascade], 'Annuler rend la case de départ et ferme la séquence').toEqual([{ x: 4, y: 0 }, false, null, null]);
    cliquerLaCharge();
    banc.reprendreTout();
    expect(frappeOuverte(), 'une nouvelle Charge rouvre la frappe').toEqual({ de: 'h', fromCharge: true, annulable: true });
  });

  it('D′ (graine 4) : une cible qui a répondu engage la Charge — l’Annuler est refusé', () => {
    chargeManuelle(4);
    cliquerLaCharge();
    jouerLaSequence();
    banc.reprendreTout();
    const depuis = { ...qui('h').pos! };
    expect(fenetreDAttaque(g())?.annulation, 'la fenêtre ferme l’Annuler avec la raison du geste').toEqual({ motif: 'chargeEngagee' });
    g().jetAnnuler('cascade');
    expect([frappeOuverte()?.annulable, qui('h').pos, qui('h').chargedThisTurn], 'la cible a répondu : Annuler est refusé, la Charge reste').toEqual([false, depuis, true]);
  });

  it('S3 : un second clic pendant le glissé laisse la frappe de la Charge attendre son échéance', () => {
    chargeManuelle(4, { reactive: false });
    cliquerLaCharge();
    const premiere = b().tourEnCours?.suite;
    cliquerSurLeCombattant(g, 'e', { confirm: true });
    expect(b().tourEnCours?.suite).toBe(premiere);
    expect(frappeOuverte()).toBeNull();
    banc.reprendreTout();
    expect(frappeOuverte(), 'la frappe originale s’ouvre et garde son Annuler').toEqual({ de: 'h', fromCharge: true, annulable: true });
    frapper();
    banc.reprendreTout();
    expect([attaques('h', 'e'), frappeOuverte(), g().pendingCascade]).toEqual([1, null, null]);
  });

  it('S5 : l’Auto-combat remis après une frappe pilotée — le combat avance', () => {
    chargeManuelle(4, { reactive: false });
    cliquerLaCharge();
    banc.reprendreTout();
    frapper();
    expect([attaques('h', 'e'), b().tourEnCours?.cle], 'chemin : le joueur a frappé, son tour porte un enregistrement').toEqual([1, '1:0:h']);
    remettreLAutoCombat();
    tantQue(auPremierTour);
    expect([attaques('h', 'e'), b().turn], 'aucune frappe de plus, le tour a avancé').toEqual([1, 1]);
    setCadence('manuel');
  });

  it('E manuel (graine 1) : la riposte met le chargeur hors de combat — aucune frappe, le tour ne passe pas seul', () => {
    chargeManuelle(1, { autres: [mk('h2', 'groupe', { x: 9, y: 9 })], pvDuChargeur: 1 });
    cliquerLaCharge();
    jouerLaSequence();
    banc.reprendreTout();
    expect(isOutOfAction(qui('h'), g().catalogue), 'chemin : la riposte a mis le chargeur hors de combat').toBe(true);
    expect([attaques('h'), frappeOuverte(), b().turn], 'aucune frappe, le tour reste au joueur').toEqual([0, null, 0]);
  });

  it('C9 (graine 4) : le Destin dépensé pendant la Charge reprend la frappe du joueur, sans finir son tour', () => {
    chargeManuelle(4);
    qui('h').fate = 1;
    cliquerLaCharge();
    jouerLaSequence();
    finalizeHeroDeath(g, banc.setState, qui('h'), instantaneAvantLeCoup(qui('h')), [], qui('e'));
    expect(!!g().pendingFateSave, 'chemin : le Destin est offert').toBe(true);
    g().fenetreChoisir('destin', 'issue', 'eviter');
    banc.reprendreTout();
    expect([frappeOuverte()?.de, b().turn], 'la frappe du joueur s’ouvre, son tour tient').toEqual(['h', 0]);
  });

  it('P1 (graine 4) : Sur la Défensive pendant le glissé prend l’Action — la frappe pilotée s’abandonne, le tour reste au joueur', () => {
    chargeManuelle(4, { reactive: false });
    reglerLaPartie('combat-sur-la-defensive', true);
    try {
      cliquerLaCharge();
      g().prendreLaDefensive();
      banc.reprendreTout();
    } finally { retablirLaPartie('combat-sur-la-defensive'); }
    expect([frappeOuverte(), attaques('h'), b().acted, b().turn], 'aucune frappe, l’Action est prise, le tour tient').toEqual([null, 0, true, 0]);
  });

  it('P7 (graine 1) : chargeur K.O. par la riposte, puis Auto-combat — le combat avance', () => {
    chargeManuelle(1, { autres: [mk('h2', 'groupe', { x: 9, y: 9 })], pvDuChargeur: 1 });
    cliquerLaCharge();
    jouerLaSequence();
    banc.reprendreTout();
    expect(isOutOfAction(qui('h'), g().catalogue), 'chemin : le chargeur est hors de combat').toBe(true);
    remettreLAutoCombat();
    tantQue(auPremierTour);
    expect(b().turn, 'le tour a avancé').toBe(1);
    setCadence('manuel');
  });

  it('P8 (graine 4) : le Destin dépensé sur le tour d’un héros manuel sans geste en attente ne finit pas son tour', () => {
    chargeManuelle(4, { reactive: false });
    qui('h').fate = 1;
    finalizeHeroDeath(g, banc.setState, qui('h'), instantaneAvantLeCoup(qui('h')), [], qui('e'));
    g().fenetreChoisir('destin', 'issue', 'eviter');
    banc.reprendreTout();
    expect(b().turn, 'le tour reste au joueur').toBe(0);
  });

  it('P8b (graine 4) : idem après la frappe pilotée consommée', () => {
    chargeManuelle(4, { reactive: false });
    qui('h').fate = 1;
    cliquerLaCharge();
    banc.reprendreTout();
    frapper();
    expect([attaques('h', 'e'), b().acted], 'chemin : l’Action est prise par la frappe').toEqual([1, true]);
    finalizeHeroDeath(g, banc.setState, qui('h'), instantaneAvantLeCoup(qui('h')), [], qui('e'));
    g().fenetreChoisir('destin', 'issue', 'eviter');
    banc.reprendreTout();
    expect(b().turn, 'le tour reste au joueur').toBe(0);
  });

  it('L’Auto-combat charge d’une main ensanglantée : le Test raté rend la main sans frappe, l’IA re-décide et le combat avance. AA 46 l.49', () => {
    banc = ouvrirLeBanc({ cadence: 'auto' });
    const h = {
      ...mk('h', 'groupe', { x: 4, y: 0 }), items: [{ uid: 'sw', label: 'Épée', kind: 'melee', qualities: [] }] as never,
      loadouts: [{ id: 'lo', main: 'sw' }], activeLoadoutId: 'lo', handGates: [{ main: 'main', tantQue: 'hemorragique' }] as never, conditions: [{ id: 'hemorragique', value: 1 }],
    };
    poser(banc, 1, [h, mk('e', 'ennemis', { x: 0, y: 0 })]);
    deDeCombat(99);
    maybeRunEnemyTurn(g, banc.setState);
    tantQue(auPremierTour);
    expect(issuesDesTestsDe('dexterite', b().log.map((l) => l.entree)), 'chemin : le Test de la main est raté').toContain(false);
    expect(b().log.some((l) => l.kind === 'charge' && l.actorId === 'h'), 'chemin : le héros a chargé').toBe(true);
    expect(auPremierTour(), 'le tour du chargeur finit').toBe(false);
  });

  it('quarantaine : `declarerLaCharge` est le seul appelant de `subirLaCharge`', () => {
    const appels: string[] = [];
    for (const { rel, text } of readCorpus(['src'])) {
      for (const m of text.matchAll(/(?<!function )\bsubirLaCharge\(/g)) {
        const fonction = [...text.slice(0, m.index).matchAll(/function (\w+)\(/g)].pop()?.[1];
        appels.push(`${rel}:${fonction}`);
      }
    }
    expect(appels.sort()).toEqual(['src/noyau/combat/gratuites.ts:declarerLaCharge']);
  });
});
