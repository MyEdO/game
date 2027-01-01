import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { hitLocationByShape } from '../engine/localisationDuCoup';
import { elanFixe } from '../engine/elan.testkit';
import { poserLElan } from '../engine/elan';
import { findTrappingById } from '../data';
import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, surUnBancHorsTest, type Banc } from './banc.testkit';
import type { BattleState } from './etatDeBataille';
import type { NetState } from './etat';
import { type AttaqueDue } from './pendings/attaque';
import { avanceEtapeCascade } from './cascade.testkit';
import { firedWeapon } from './combat/arme';
import { resolveAttack } from './combat/resolution';
import { openAttackCascade } from './combat/attaque';
import { defenderFumbled } from './combat/oups';
import { doAttack } from './combat/porterLeCoup';
import { previewAttack } from './combat/apercu';
import { ouvrirLaDefense, idDeLaDefense, jouerLaDefense } from './defenseReactive.testkit';
import { distanceDeCombat } from './monde/lineOfSight';
import { mountUp } from './mount';
import { defenseSurfaced, aiDriven, intentAllowedFor, ownsLocal } from './netOwnership';
import { modalOwnerOf } from './modalArbiter';
import { willAutoResolve } from './combatAuto';
import { evaluateTest, maxForcedRoll, reverseRoll, cibleDuTest } from '../engine/tests';
import { fermerLeSiege } from './sieges';
import { seedBattleRng } from './battleRng';
import { setDesFixes } from '../engine/fixedDie';
import { setCadence } from '../engine/cadence';
import type { AttackResult } from '../engine/modeDeCombat';
import { testScene } from '../scenes/scene.testkit';
import type { Combatant, Weapon } from '../engine/types';
import type { TravelPlan } from './devisDeTrajet';
import { blessuresSurLeProfil, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { jeterLeD100 } from './battleRng.testkit';
import { PASSE } from './laissezPasser.testkit';
import { defenseEnCours } from './combat/oppositionDuCoup';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { idDeLAttaque, lancerLAttaque } from './attaque.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { fixtureText } from '../i18n/fixtureText';

/**
 * #989 — la Défense se SURFACE dès qu'un siège humain QUELCONQUE possède le défenseur : le pilote de
 * l'ATTAQUANT n'entre pas dans la condition, et un défenseur surfacé n'est jamais roulé en silence.
 * Les gardes RAW de mode restent (portée de mêlée, `rangedDefenseModes` — un tir sans mode de défense
 * RAW reste NON OPPOSÉ : « Test de Projectiles simple, non opposé », LDB 13 l.125).
 * Patron mk()/setup() de `ranged-defense-modal.hors-store.test.ts`.
 */
const chars = { 'capacite-de-combat': 45, 'capacite-de-tir': 50, force: 35, endurance: 35, initiative: 30, agilite: 40, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 };
const mk = (id: string, camp: 'groupe' | 'ennemis', pos: { x: number; y: number }, weapons: Weapon[]): Combatant =>
  (blessuresSurLeProfil({ id, name: id, label: id, camp, characteristics: { ...chars }, conditions: [], engagedWith: [], skills: [], talents: [],
     weapons, advantage: elanFixe(0), size: 'moyenne', pos, wounds: blessuresDeBase(18),
     armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4 }) as unknown as Combatant);
const bow: Weapon = { name: 'Arc', label: 'Arc', type: 'distance', damage: { plusBF: false, flat: 4 }, range: 60, qualities: [], uid: 'bw' } as unknown as Weapon;
const sword: Weapon = { name: 'Épée', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, uid: 'sw', qualities: [] } as unknown as Weapon;

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function setup(enemyPos: { x: number; y: number }, enemyWeapons: Weapon[], net?: Partial<NetState>) {
  seedBattleRng(7);
  const enemy = mk('e', 'ennemis', enemyPos, enemyWeapons);
  const hero = mk('h', 'groupe', { x: 0, y: 0 }, [sword]);
  const battle: BattleState = {
    combatants: [enemy, hero], order: [enemy.id, hero.id], baseOrder: [enemy.id, hero.id],
    turn: 0, round: 1, action: null, selectedSpellId: null, reachable: new Map(),
    movementUsed: 0, movedPreAction: false, acted: false, log: [], over: null,
  } as unknown as BattleState;
  banc.setState({
    battle, mode: 'battle', scene: testScene(), pendingCascade: null,
    net: { ...banc.getState().net, mode: 'local', mySeat: 0, gmSeat: undefined, ownership: {}, ...net },
  });
  return { enemy, hero };
}

describe('#989 — surfaçage de la défense : le pilote de l’ATTAQUANT ne décide de rien', () => {
  it('A — siège MJ posé (attaquant CONDUIT par un humain), mêlée sur un héros : la fenêtre s’OUVRE (plus de jet volé)', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], { gmSeat: 0 });
    expect(aiDriven(banc.getState(), enemy), 'l’ennemi n’est PAS piloté par l’IA').toBe(false);
    expect(ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })).toBe(true);
    const pd = defenseEnCours(banc.getState())!;
    expect(pd.defenderId).toBe(hero.id);
    expect(banc.getState().pendingCascade?.participants.some((s) => s.kind === 'jetDeDefense' && s.actorId === hero.id)).toBe(true);
  });

  it('B — siège MJ posé, tir à Bout Portant sur un héros : la fenêtre s’OUVRE (plus de tir non opposé)', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [bow], { gmSeat: 0 });
    expect(ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })).toBe(true);
    expect(defenseEnCours(banc.getState())!.modes).toContain('esquive');
  });

  it.each(['réactif', 'piloté'] as const)('Tir %s à 12 m : la défense reprend le jet figé et compte une seule fois son brouillard et sa Peur', (mode) => {
    const arme = { ...bow, range: 150 };
    const { enemy, hero } = setup({ x: 6, y: 0 }, [arme], mode === 'piloté' ? { gmSeat: 0 } : undefined);
    enemy.psychState = [{ type: 'peur', sourceId: hero.id, indice: 2, calmeDR: 0 }]; // LDB 21 l.27
    const g = banc.getState;
    const scene = g().scene!;
    banc.setState({
      scene: { ...scene, metresPerTile: 2, layers: [{ z: 0, tiles: new Array(scene.dimensions.w * scene.dimensions.h).fill('herbe') }] },
      travelPlan: { sea: { weather: { precipitations: 'aucune', visibilite: 'brouillard' } } } as TravelPlan,
    });
    let affiche: number | undefined;
    if (mode === 'piloté') {
      openAttackCascade(g, banc.setState, { attackerId: enemy.id, targetId: hero.id, location: null, result: null, weaponUid: arme.uid }, fixtureText('Attaque'), 'action/attaquer');
      lancerLAttaque(g());
      affiche = attaqueEnCours(g())?.result?.attackerDetail?.sl;
      expect(affiche).toBeDefined();
      g().jetValider('cascade');
    } else {
      doAttack(g, banc.setState, PASSE, enemy, hero);
    }
    const p = defenseEnCours(g())!;
    expect(p?.modes).toContain('esquive');
    expect(p.atkCompo?.modsDR).toEqual([expect.objectContaining({ label: 'Brouillard', dr: -2 })]);
    expect(p.atk.sl).toBe(evaluateTest(p.atk.roll, cibleDuTest(p.atk.target)).sl);
    g().jetLancer('cascade', idDeLaDefense(banc.getState()));
    const d = defenseEnCours(g())!.result!.attackerDetail!;
    expect(d).toMatchObject({ roll: p.atk.roll, sl: p.atk.sl - 3 });
    expect(d.modsDR?.map((l) => [l.label, l.dr])).toEqual([['Brouillard', -2], ['Peur', -1]]);
    if (mode === 'piloté') expect(d.sl).toBe(affiche);
  });

  it.each(['tireur', 'cible'] as const)('Tir réactif sur monture du côté %s : l’empreinte ramène le tir à 10 m', (role) => {
    const arme = { ...bow, range: 150 };
    const { enemy, hero } = setup({ x: 6, y: 0 }, [arme]);
    const g = banc.getState;
    const scene = g().scene!;
    const cavalier = role === 'tireur' ? enemy : hero;
    if (role === 'tireur') [enemy.pos, hero.pos] = [hero.pos, enemy.pos];
    const monture = mk('cheval', role === 'tireur' ? 'ennemis' : 'groupe', cavalier.pos!, []);
    monture.footprint = 2;
    mountUp(cavalier, monture, []);
    banc.setState({
      battle: { ...g().battle!, combatants: [...g().battle!.combatants, monture] },
      scene: { ...scene, metresPerTile: 2, layers: [{ z: 0, tiles: new Array(scene.dimensions.w * scene.dimensions.h).fill('herbe') }] },
      travelPlan: { sea: { weather: { precipitations: 'aucune', visibilite: 'brouillard' } } } as TravelPlan,
    });
    expect(distanceDeCombat(g().scene, enemy, hero)).toBe(6);
    const [origine, cible] = role === 'tireur' ? [monture, hero] : [enemy, monture];
    expect(distanceDeCombat(g().scene, origine, cible)).toBe(5);
    const apercu = previewAttack(g, enemy, hero, undefined, { weapon: arme });
    expect(apercu).toMatchObject({ blocked: null, inRange: true });
    expect(apercu.modsDR).toBeUndefined();

    doAttack(g, banc.setState, PASSE, enemy, hero);
    const p = defenseEnCours(g())!;
    expect(p?.modes).toContain('esquive');
    expect(p.distanceTiles).toBe(5);
    expect(p.atk.target).toBe(apercu.target);
    expect(p.atkCompo?.modsDR).toBeUndefined();
    g().jetLancer('cascade', idDeLaDefense(banc.getState()));
    const d = defenseEnCours(g())!.result!.attackerDetail!;
    expect(d.sl).toBe(p.atk.sl);
    expect(d.modsDR).toBeUndefined();
  });

  it('B bis — tir hors Bout Portant sur un héros nu : AUCUNE fenêtre (le RAW ne donne aucun mode, LDB 13 l.125)', () => {
    const { enemy, hero } = setup({ x: 10, y: 0 }, [bow], { gmSeat: 0 });
    expect(ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })).toBe(false);
    expect(defenseEnCours(banc.getState())).toBeNull();
  });

  it('C — SANS siège MJ, coop hôte : le héros d’un AUTRE siège surface aussi, et SON siège tient le jet', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], { mode: 'hote', mySeat: 0, ownership: { h: 1 } });
    expect(defenseSurfaced(banc.getState(), hero), 'seat-agnostique : le siège local ne décide pas').toBe(true);
    expect(ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })).toBe(true);
    const s = banc.getState();
    expect(defenseEnCours(s)!.defenderId).toBe(hero.id);
    expect(intentAllowedFor(s, 1, 'jetLancer', ['cascade', idDeLaDefense(s)]), 'le siège 1 (propriétaire du héros) roule').toBe(true);
    expect(intentAllowedFor(s, 0, 'jetLancer', ['cascade', idDeLaDefense(s)]), 'l’hôte ne roule pas le héros d’un autre').toBe(false);
  });

  it('E — héros `aiControlled` : PAS de fenêtre, mais le repli `bestRangedDefense` reste (aucune amputation)', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [bow]);
    hero.aiControlled = true;
    expect(defenseSurfaced(banc.getState(), hero)).toBe(false);
    expect(ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })).toBe(false);
    seedBattleRng(7);
    const r = resolveAttack(banc.getState, enemy, hero, firedWeapon(findTrappingById, banc.getState().scene, enemy, hero, undefined, banc.getState().battle?.combatants), jeterLeD100)!;
    expect(r.res.defenderDetail, 'le héros piloté-IA oppose sa défense RAW (Bout Portant)').toBeTruthy();
  });
});

describe('#989 — quadrant siège MJ : attaque PILOTÉE → la défense s’interpose sans avancer le tour', () => {
  it('gmSeat mêlée sur héros : l’attaque lancée puis validée interpose la fenêtre ; jetValider@defense ne fait PAS avancer le tour', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], { gmSeat: 0 });
    const g = banc.getState;
    openAttackCascade(g, banc.setState, { attackerId: enemy.id, targetId: hero.id, location: null, result: null, weaponUid: 'sw' }, fixtureText('Attaque'), 'action/attaquer');
    expect(attaqueEnCours(g()), 'la cascade d’attaque est ouverte').toBeTruthy();
    lancerLAttaque(g());
    expect(attaqueEnCours(g())!.result!.defenderDetail, 'aucune défense roulée en silence au jet d’attaque').toBeUndefined();
    const turnBefore = g().battle!.turn;
    g().jetValider('cascade');
    const pd = defenseEnCours(g());
    expect(pd, 'la fenêtre de défense s’interpose').toBeTruthy();
    expect(pd!.defenderId).toBe(hero.id);
    expect(g().pendingCascade!.participants[g().pendingCascade!.cursor].kind, 'le curseur est SUR l’étape défense').toBe('jetDeDefense');
    expect(intentAllowedFor(g(), 0, 'jetLancer', ['cascade', idDeLaDefense(g())]), 'le siège du héros roule sa défense').toBe(true);
    g().jetLancer('cascade', idDeLaDefense(banc.getState()));
    g().jetValider('cascade');
    expect(defenseEnCours(g())).toBeNull();
    expect(g().battle!.turn, 'le tour du MJ n’a PAS avancé').toBe(turnBefore);
  });

  it('héros → PNJ avec un siège MJ : la fenêtre s’ouvre POUR le siège MJ (changement assumé)', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], { gmSeat: 0 });
    const g = banc.getState;
    banc.setState({ battle: { ...g().battle!, turn: 1 } }); // tour du héros
    openAttackCascade(g, banc.setState, { attackerId: hero.id, targetId: enemy.id, location: null, result: null, weaponUid: 'sw' }, fixtureText('Attaque'), 'action/attaquer');
    lancerLAttaque(g());
    g().jetValider('cascade');
    const pd = defenseEnCours(g());
    expect(pd, 'l’ennemi conduit par le MJ défend lui-même').toBeTruthy();
    expect(pd!.defenderId).toBe(enemy.id);
    expect(intentAllowedFor(g(), 0, 'jetLancer', ['cascade', idDeLaDefense(g())]), 'le siège MJ tient le jet de défense de l’ennemi').toBe(true);
  });
});

/**
 * DÉPARTAGE d'un Test opposé SUR LE CHEMIN RÉEL de la défense surfacée (LDB 12 l.160, #1142) : à DR
 * égaux, c'est la valeur NUE des deux camps qui tranche — jamais leur cible modifiée. La valeur nue
 * ne survit que si elle VOYAGE dans le `TestResult` de chaque camp, y compris quand le dé est POSÉ
 * par le joueur (option « Dés fixés » / Résilience) : le socle du dé choisi reconstruit le jet depuis
 * l'accesseur de dé (`ForcedPick`), et un accesseur muet sur la valeur nue faisait retomber le
 * départage sur les DEUX cibles (recette : « 55 > 40 » annoté sous une ligne qui affiche « 45 +10 »).
 */
describe('#1142 — la valeur NUE traverse la fenêtre de défense, dé POSÉ compris', () => {

  it('DR égaux : le départage cite les valeurs NUES (45 > 40), pas les cibles modifiées (55 > 40)', () => {
    setDesFixes(true);
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], { gmSeat: 0 });
    poserLElan(enemy, 1); // +10 à l'attaque (Avantage) : la cible (55) s'écarte de la valeur nue (45)
    hero.characteristics['capacite-de-combat'] = 25; // Esquive (Agilité 40) = sa meilleure défense
    const g = banc.getState as unknown as () => Record<string, (...a: unknown[]) => void>;
    openAttackCascade(banc.getState, banc.setState, { attackerId: enemy.id, targetId: hero.id, location: null, result: null, weaponUid: 'sw' }, fixtureText('Attaque'), 'action/attaquer');
    lancerLAttaque(banc.getState());
    g().jetImposerLeResultat('cascade', 21, idDeLAttaque(banc.getState())); // DR 3 côté attaque (cible 55)
    g().jetValider('cascade');
    const parked = defenseEnCours(banc.getState())!;
    expect(parked.atk.base, 'le jet d’attaque PARQUÉ garde sa valeur nue').toBe(45);
    expect(parked.mode).toBe('esquive');
    g().jetLancer('cascade', idDeLaDefense(banc.getState()));
    g().jetImposerLeResultat('cascade', 12, idDeLaDefense(banc.getState())); // DR 3 côté défense (cible 40) → DR ÉGAUX
    const pd = defenseEnCours(banc.getState())!;
    expect(pd.def!.sl, 'précondition : les DR sont égaux, seul le départage peut trancher').toBe(parked.atk.sl);
    expect(pd.def!.base, 'le dé POSÉ ne dépouille pas le jet de sa valeur nue').toBe(40);
    expect(pd.result!.attackerDetail!.decided).toEqual({ by: 'valeur', own: 45, other: 40 });
    expect(pd.result!.attackerDetail!.target, 'la cible reste 45+10 : c’est bien la NUE qui est citée').toBe(55);
  });
});

describe('#989 LOT 0 — fermeture du siège MJ : `gmSeat` est PURGÉ', () => {
  it('siège MJ fermé → `net.gmSeat` null et l’ennemi repasse à l’IA (plus de modale orpheline)', () => {
    const { enemy } = setup({ x: 1, y: 0 }, [sword], { mode: 'hote', mySeat: 0, gmSeat: 1, ownership: { h: 1 }, slots: [0, 1, 0, 0], seatNames: { 0: 'Hôte', 1: 'Invité' } });
    expect(aiDriven(banc.getState(), enemy)).toBe(false);
    banc.setState({ net: fermerLeSiege(banc.getState().net, 1) });
    const net = banc.getState().net;
    expect(net.gmSeat ?? null, 'le rôle MJ ne survit pas à son siège').toBeNull();
    expect(net.ownership['h'], 'ses héros reviennent à l’hôte').toBe(0);
    expect(aiDriven(banc.getState(), enemy), 'sans siège MJ, l’ennemi est à l’IA').toBe(true);
  });

  it('la fermeture d’un AUTRE siège ne touche pas le rôle MJ', () => {
    setup({ x: 1, y: 0 }, [sword], { mode: 'hote', mySeat: 0, gmSeat: 1, slots: [0, 1, 2, 0], seatNames: { 1: 'MJ', 2: 'Autre' } });
    banc.setState({ net: fermerLeSiege(banc.getState().net, 2) });
    expect(banc.getState().net.gmSeat).toBe(1);
  });
});

// ── Parité du DR net / des Dégâts à travers la fenêtre (verdicts R1/R2 du juge) ──────────────────

/** Joue une attaque PILOTÉE de bout en bout (déclaration → jet → interposition → défense → application)
 *  et rend le résultat OPPOSÉ figé par la fenêtre (`defenseEnCours().result`, avant l'Appliquer). */
function playWindow(seed: number, pa: Partial<Omit<AttaqueDue, 'result' | 'defenseEnv' | 'passe'>>, opts?: { force?: boolean }): AttackResult {
  const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], { gmSeat: 0 });
  const g = banc.getState;
  if (opts?.force) enemy.resilience = 1; // la Résilience est une RESSOURCE : sans point, `forcerLaReussite` est un no-op
  seedBattleRng(seed);
  openAttackCascade(g, banc.setState, { attackerId: enemy.id, targetId: hero.id, location: null, result: null, weaponUid: 'sw', ...pa }, fixtureText('Attaque'), 'action/attaquer');
  // « au lieu de lancer les dés pour un Test, vous choisissez le résultat » (LDB 17 l.68)
  if (opts?.force) g().jetForcerLaReussite('cascade', idDeLAttaque(g())); else lancerLAttaque(g());
  g().jetValider('cascade');
  g().jetLancer('cascade', idDeLaDefense(banc.getState()));
  return defenseEnCours(g())!.result!;
}

describe('#989 R1 — le contexte d’opposition TRAVERSE la fenêtre (pas de Dégâts à deux vitesses)', () => {
  it('A — « Retenir ses coups » (AA 45 l.37-39) survit à l’interposition : le Critique est supprimé', () => {
    // Graine DÉTERMINISTE : une attaque qui touche en Critique à travers la fenêtre, SANS withhold.
    let seed = 0;
    for (let sd = 1; sd <= 400 && !seed; sd++) { const r = playWindow(sd, {}); if (r.hit && r.critical) seed = sd; }
    expect(seed, 'une graine de Critique à travers la fenêtre existe').toBeGreaterThan(0);
    const plain = playWindow(seed, {});
    const held = playWindow(seed, { withhold: true }); // même graine → mêmes dés, seul `withhold` change
    expect(plain.critical, 'sans withhold : Critique').toBe(true);
    expect(held.attackerRoll, 'mêmes dés des deux côtés').toBe(plain.attackerRoll);
    expect(held.critical, 'withhold TRANSPORTÉ : « maîtriser sans tuer » supprime le Critique').toBe(false);
  });

  /** Le tir de l'ennemi sur le héros : à distance `x` > 1 il reste passif (`attaqueEnCours`), au contact il est défendu (`defenseEnCours().result`). */
  function tirerSur(seed: number, x: number, pa: Partial<Omit<AttaqueDue, 'result' | 'defenseEnv' | 'passe'>>): AttackResult {
    const { enemy, hero } = setup({ x, y: 0 }, [bow], { gmSeat: 0 });
    const g = banc.getState;
    seedBattleRng(seed);
    openAttackCascade(g, banc.setState, { attackerId: enemy.id, targetId: hero.id, location: null, result: null, weaponUid: 'bw', ...pa }, fixtureText('Attaque'), 'action/attaquer');
    lancerLAttaque(g());
    const passif = attaqueEnCours(g())!.result!;
    if (x > 1) return passif;
    g().jetValider('cascade');
    g().jetLancer('cascade', idDeLaDefense(banc.getState()));
    g().jetImposerLeResultat('cascade', 97, idDeLaDefense(banc.getState())); // LDB 18 l.53
    return defenseEnCours(g())!.result!;
  }

  for (const [voie, x] of [['non défendu, `resolveAttack`', 10], ['défendu, `finishDefenseResult`', 1]] as const) {
    it(`« Retenir ses coups » au tir ${voie} : le Coup Critique est ignoré (LDB 18 l.30)`, () => {
      const plain = tirerSur(21, x, {});
      const held = tirerSur(21, x, { withhold: true });
      expect(plain.hit && plain.critical, 'la graine 21 touche en Critique').toBe(true);
      expect(held.attackerRoll, 'mêmes dés des deux côtés').toBe(plain.attackerRoll);
      expect(held.critical).toBe(false);
      expect(held.woundsLost).toBe(plain.woundsLost);
      expect(plain.critLocation, 'le Coup Critique relance la Localisation (LDB 18 l.53)').toBeDefined();
      expect(held.critLocation, 'sans Coup Critique, aucune Localisation relancée (LDB 18 l.53)').toBeUndefined();
    });
  }
});

describe('#989 R2 — Résilience « Je ne faillirai pas ! » (LDB 17 l.68) honorée par la fenêtre', () => {
  it('B — 10 graines : l’attaque FORCÉE l’emporte TOUJOURS sur la défense jouée après coup', () => {
    const perdues: number[] = [];
    for (let sd = 1; sd <= 10; sd++) {
      const r = playWindow(sd, {}, { force: true });
      if (!r.hit) perdues.push(sd);
    }
    expect(perdues, 'aucune graine ne doit perdre le Test opposé après un point de Résilience').toEqual([]);
  });
});

describe('#989 R3 — cadence Rapide : l’auto-résolution suit le SIÈGE propriétaire (jamais « l’hôte par défaut »)', () => {

  it('C — fenêtre possédée par le siège MJ : l’hôte ne l’auto-résout PAS ; le siège MJ, si', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], { mode: 'hote', mySeat: 0, gmSeat: 1, ownership: { h: 1 } });
    expect(ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })).toBe(true);
    setCadence('rapide');
    expect(willAutoResolve(banc.getState()), 'l’hôte ne roule pas la défense d’un héros du siège 1').toBe(false);
    banc.setState({ net: { ...banc.getState().net, mySeat: 1 } });
    expect(willAutoResolve(banc.getState()), 'le siège propriétaire, lui, auto-résout').toBe(true);
  });

  it('C bis — étape MONDE/ennemi conduit par le MJ : l’hôte ne vole pas le jet (même routage `seatOwns`)', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], { mode: 'hote', mySeat: 0, gmSeat: 1 });
    hero.aiControlled = true; // seul l'ENNEMI est surfacé → la fenêtre appartient au siège MJ
    expect(ouvrirLaDefense(banc.getState, banc.setState, hero, enemy, hero.weapons[0], { passe: PASSE })).toBe(true);
    setCadence('rapide');
    expect(willAutoResolve(banc.getState())).toBe(false);
  });

  it('SOLO (net par défaut) : comportement inchangé — tout est auto-résolu localement', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword]);
    expect(ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })).toBe(true);
    setCadence('rapide');
    expect(willAutoResolve(banc.getState())).toBe(true);
  });
});

describe('#989 R4 — Maladresse du défenseur : UN helper, MÊME ordre (après application) des deux côtés', () => {
  /** Joue une attaque pilotée jusqu'au bout ; `wounds` = Blessures du héros AVANT le coup. */
  function playToFumble(seed: number, wounds: number) {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], { gmSeat: 0 });
    poserLesBlessures(hero, { ...hero.wounds, current: wounds });
    const g = banc.getState;
    seedBattleRng(seed);
    openAttackCascade(g, banc.setState, { attackerId: enemy.id, targetId: hero.id, location: null, result: null, weaponUid: 'sw' }, fixtureText('Attaque'), 'action/attaquer');
    lancerLAttaque(g()); g().jetValider('cascade'); g().jetLancer('cascade', idDeLaDefense(banc.getState()));
    const res = defenseEnCours(g())!.result!;
    return { hero, res, confirm: () => g().jetValider('cascade'), state: g };
  }

  // Graine DÉTERMINISTE : défense RATÉE sur un double (Maladresse, LDB 14 l.13) ET touche qui blesse.
  let seed = 0;
  surUnBancHorsTest((b) => {
    banc = b;
    for (let sd = 1; sd <= 800 && !seed; sd++) {
      const { hero, res } = playToFumble(sd, 18);
      if (defenderFumbled(res, hero) && res.hit && (res.woundsLost ?? 0) > 0) seed = sd;
    }
  });

  it('une graine de Maladresse de défense AVEC touche existe', () => {
    expect(seed).toBeGreaterThan(0);
  });

  it('défenseur qui SURVIT au coup : son Oups! remonte à SON nom (contrat positif)', () => {
    const { hero, confirm, state } = playToFumble(seed, 18);
    confirm();
    expect(state().pendingCascade?.participants.some((s) => s.kind === 'jetDeMaladresse' && s.actorId === hero.id)).toBe(true);
  });

  it('l’Oups! du défenseur est appendu APRÈS les conséquences de l’attaque (ordre de référence = chemin réactif)', () => {
    const { hero, confirm, state } = playToFumble(seed, 1); // touche à 0 Blessure → Coup Critique empilé par l'attaque
    confirm();
    // La Blessure critique est une étape JOUÉE (tirage de sévérité, #1426) : l'Oups! du défenseur ne
    // s'appende qu'APRÈS sa résolution — on joue donc la fenêtre avant de mesurer l'ordre.
    for (let i = 0; i < 6 && state().pendingCascade
      && !state().pendingCascade!.participants.some((s) => s.kind === 'jetDeMaladresse'); i++) avanceEtapeCascade(state);
    const steps = state().pendingCascade!.participants;
    // La conséquence empilée par l'attaque est l'étape « Blessure critique » (#1426 : le tirage de
    // sévérité et la décision Dévier/Subir y sont UNE fenêtre) — ou sa révélation quand le Critique
    // arrive déjà tiré. C'est APRÈS elle que l'Oups! du défenseur se pose.
    const iCrit = steps.findIndex((s) => s.kind === 'deviation' || s.kind === 'critique');
    const iFumble = steps.findIndex((s) => s.kind === 'jetDeMaladresse' && s.actorId === hero.id);
    expect(iCrit, 'l’attaque a bien empilé sa conséquence').toBeGreaterThanOrEqual(0);
    expect(iFumble, 'l’Oups! du défenseur est là').toBeGreaterThanOrEqual(0);
    expect(iFumble, 'appendu APRÈS l’application de l’attaque, jamais avant').toBeGreaterThan(iCrit);
  });
});

// ── B1 : affichage de la fenêtre du siège MJ (contre-passe du juge) ──────────────────────────────

describe('#989 B1 — la fenêtre du siège MJ se REND chez le MJ (cadence manuelle)', () => {
  it('ennemi conduit par le MJ : `ownsLocal` (gate d’AFFICHAGE) répond comme `intentAllowedFor`', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], { mode: 'hote', mySeat: 0, gmSeat: 1 });
    hero.aiControlled = true; // seul l'ENNEMI est surfacé → la fenêtre appartient au siège MJ
    expect(ouvrirLaDefense(banc.getState, banc.setState, hero, enemy, hero.weapons[0], { passe: PASSE })).toBe(true);
    const s0 = banc.getState();
    expect(modalOwnerOf(s0), 'la fenêtre est celle de l’ennemi').toBe(enemy.id);
    expect(ownsLocal(s0, enemy.id), 'l’HÔTE ne rend pas la fenêtre du MJ (bandeau spectateur)').toBe(false);
    expect(intentAllowedFor(s0, 0, 'jetLancer', ['cascade', idDeLaDefense(s0)]), 'et il ne peut pas agir non plus').toBe(false);
    banc.setState({ net: { ...s0.net, mySeat: 1 } }); // on se place au siège MJ
    const s1 = banc.getState();
    expect(ownsLocal(s1, enemy.id), 'le MJ VOIT sa fenêtre').toBe(true);
    expect(intentAllowedFor(s1, 1, 'jetLancer', ['cascade', idDeLaDefense(s1)]), 'afficher et agir répondent pareil').toBe(true);
  });

  it('héros d’un autre siège : inchangé (le gate d’affichage reste l’ownership)', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], { mode: 'hote', mySeat: 0, ownership: { h: 1 } });
    expect(ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })).toBe(true);
    expect(ownsLocal(banc.getState(), hero.id)).toBe(false);
    banc.setState({ net: { ...banc.getState().net, mySeat: 1 } });
    expect(ownsLocal(banc.getState(), hero.id)).toBe(true);
  });

  it('SOLO (net par défaut) : `ownsLocal` reste vrai pour tous — bit-à-bit', () => {
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword]);
    const s = banc.getState();
    expect([ownsLocal(s, hero.id), ownsLocal(s, enemy.id), ownsLocal(s, undefined)]).toEqual([true, true, true]);
  });
});

// ── B2 : #1000 — deux « Je ne faillirai pas ! » sur le MÊME Test opposé ─────────────────────────

/**
 * #1000, cf. `opposedForcingCancelled` (`noyau/rollFlowSpecs.ts`) : le second forçage est ACCEPTÉ,
 * dépense son Point et POSE son dé ; les DEUX garanties de victoire (LDB 17 l.68 : « vous l'emportez
 * avec au moins DR +1 ») s'éteignent, et le Test se résout aux dés posés (un succès peut y porter
 * DR 0, LDB 12 l.94) — la localisation et le résultat du dé, eux, restent.
 */
function playForcings(seed: number, opts: { atk?: boolean; def?: boolean }) {
  const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], { gmSeat: 0 });
  const g = banc.getState;
  enemy.resilience = 1; hero.resilience = 1;
  seedBattleRng(seed);
  openAttackCascade(g, banc.setState, { attackerId: enemy.id, targetId: hero.id, location: null, result: null, weaponUid: 'sw' }, fixtureText('Attaque'), 'action/attaquer');
  // Chaque forçage remplace le jet de son camp (LDB 17 l.68)
  if (opts.atk) g().jetForcerLaReussite('cascade', idDeLAttaque(g())); else lancerLAttaque(g());
  g().jetValider('cascade');
  if (opts.def) g().jetForcerLaReussite('cascade', idDeLaDefense(banc.getState())); else g().jetLancer('cascade', idDeLaDefense(banc.getState()));
  const resilienceOf = (id: string) => g().battle!.combatants.find((c) => c.id === id)!.resilience ?? 0;
  return { pd: defenseEnCours(g())!, atkResilience: resilienceOf('e'), defResilience: resilienceOf('h') };
}

/** Même opposition avec des dés POSÉS : `forceAtk`/`forceDef` choisissent la PROVENANCE de chaque dé —
 *  Résilience (Point dépensé, garantie éventuelle) ou « dés fixés » (aucune ressource, évaluation
 *  naturelle). Un dé absent (`atkDie`/`defDie` non fourni) laisse le jet naturel en place. Support de
 *  la sonde DIFFÉRENTIELLE (double forçage vs dés nus) ET des sondes de garantie simple. */
function playPosed(opts: { forceAtk?: boolean; forceDef?: boolean; atkDie?: number | 'pire'; defDie?: number | 'pire'; seed?: number }) {
  const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], { gmSeat: 0 });
  const g = banc.getState;
  enemy.resilience = 1; hero.resilience = 1;
  seedBattleRng(opts.seed ?? 3);
  openAttackCascade(g, banc.setState, { attackerId: enemy.id, targetId: hero.id, location: null, result: null, weaponUid: 'sw' }, fixtureText('Attaque'), 'action/attaquer');
  // Chaque forçage remplace le jet de son camp (LDB 17 l.68)
  if (opts.forceAtk) g().jetForcerLaReussite('cascade', idDeLAttaque(g())); else lancerLAttaque(g());
  // « pire » = la réussite la MOINS bonne (DR naturel minimal) : sans garantie, ce dé perd l'opposition.
  const atkTarget = attaqueEnCours(g())!.result!.attackerDetail!.target;
  const atkDie = opts.atkDie === 'pire' ? maxForcedRoll(atkTarget) : opts.atkDie;
  if (atkDie != null) g().jetImposerLeResultat('cascade', atkDie, idDeLAttaque(g()));
  g().jetValider('cascade');
  if (opts.forceDef) g().jetForcerLaReussite('cascade', idDeLaDefense(banc.getState())); else g().jetLancer('cascade', idDeLaDefense(banc.getState()));
  const target = defenseEnCours(g())!.def!.target;
  const defDie = opts.defDie === 'pire' ? maxForcedRoll(target) : opts.defDie;
  if (defDie != null) g().jetImposerLeResultat('cascade', defDie, idDeLaDefense(banc.getState()));
  const pd = defenseEnCours(g())!;
  const resilienceOf = (id: string) => g().battle!.combatants.find((c) => c.id === id)!.resilience ?? 0;
  return {
    pd, atkDie, defDie, target,
    issue: { hit: pd.result!.hit, netSL: pd.result!.netSL, atkSL: pd.result!.attackerDetail!.sl, defSL: pd.result!.defenderDetail!.sl },
    points: [resilienceOf('e'), resilienceOf('h')],
  };
}

describe('#1000 — les deux camps forcent le MÊME Test opposé : les garanties s’annulent', () => {
  it('a — DIFFÉRENTIELLE : mêmes dés posés, avec double forçage OU en dés fixés → MÊME issue, MÊME DR net', () => {
    // Paire de dés qui RENVERSAIT l'issue tant qu'un plancher résiduel subsistait (31 vs 41).
    for (const [atkDie, defDie] of [[31, 41], [11, 45]] as const) {
      const force = playPosed({ forceAtk: true, forceDef: true, atkDie, defDie });
      const nu = playPosed({ atkDie, defDie });
      expect(force.pd.atk.roll, 'même dé d’attaque posé des deux côtés de la sonde').toBe(nu.pd.atk.roll);
      expect(force.pd.def!.roll, 'même dé de défense posé').toBe(nu.pd.def!.roll);
      expect(force.issue, `dés ${atkDie}/${force.defDie} : le double forçage rend le Test aux dés, à l’identique`)
        .toEqual(nu.issue);
      expect(force.points, 'les deux Points sont bel et bien brûlés').toEqual([0, 0]);
      expect(nu.points, 'l’arme témoin ne dépense rien').toEqual([1, 1]);
    }
  });

  it('a bis — le dé par DÉFAUT des deux forçages : Points dépensés, aucun DR relevé par une garantie', () => {
    for (const seed of [1, 2, 3, 5, 8]) {
      const { pd, atkResilience, defResilience } = playForcings(seed, { atk: true, def: true });
      expect([atkResilience, defResilience], `graine ${seed} : les deux Points sont brûlés`).toEqual([0, 0]);
      expect(pd.forcee, 'le forçage du défenseur est acquis').toBe(true);
      expect(pd.result!.attackerDetail!.sl, `graine ${seed} : le DR de l’attaquant reste celui de SON dé`).toBe(pd.atk.sl);
      expect(pd.result!.defenderDetail!.sl, `graine ${seed} : le DR du défenseur reste celui de SON dé`).toBe(pd.def!.sl);
      expect(pd.def!.sl, `graine ${seed} : DR naturel du dé posé`).toBe(evaluateTest(pd.def!.roll, cibleDuTest(pd.def!.target)).sl);
    }
  });

  it('b — un SEUL camp force : sa garantie l’emporte, même avec le PIRE dé posé (les deux sens)', () => {
    // Dé posé = la réussite la moins bonne : SEULE la garantie (LDB 17 l.68) peut lui faire emporter le Test.
    const atkOnly = playPosed({ forceAtk: true, atkDie: 'pire' });
    expect(atkOnly.issue.atkSL, 'l’attaquant seul forcé l’emporte avec DR +1 sur le défenseur')
      .toBe(Math.max(atkOnly.pd.def!.sl + 1, 1));
    expect(atkOnly.issue.hit, 'et l’attaque touche').toBe(true);
    expect(atkOnly.points, 'un seul Point dépensé, côté attaquant').toEqual([0, 1]);

    const defOnly = playPosed({ forceDef: true, defDie: 'pire' });
    expect(defOnly.issue.defSL, 'le défenseur seul forcé l’emporte avec DR +1 sur l’attaquant')
      .toBe(Math.max(defOnly.pd.atk.sl + 1, 1));
    expect(defOnly.issue.hit, 'et la défense tient').toBe(false);
    expect(defOnly.points, 'un seul Point dépensé, côté défenseur').toEqual([1, 0]);
  });

  it('b bis — dé par DÉFAUT, un seul camp forcé : l’issue lui revient sur 5 graines (non-régression)', () => {
    for (const seed of [1, 2, 3, 5, 8]) {
      const atkOnly = playForcings(seed, { atk: true });
      expect(atkOnly.pd.result!.attackerDetail!.sl, `graine ${seed} : l’attaquant seul forcé l’emporte avec DR +1`)
        .toBeGreaterThanOrEqual(atkOnly.pd.def!.sl + 1);
      expect(atkOnly.pd.result!.hit, `graine ${seed} : l’attaque forcée touche`).toBe(true);

      const defOnly = playForcings(seed, { def: true });
      expect(defOnly.pd.result!.defenderDetail!.sl, `graine ${seed} : le défenseur seul forcé l’emporte avec DR +1`)
        .toBeGreaterThanOrEqual(defOnly.pd.atk.sl + 1);
      expect(defOnly.pd.result!.hit, `graine ${seed} : la défense forcée tient`).toBe(false);
      expect(defOnly.defResilience, 'le Point du défenseur est dépensé').toBe(0);
    }
  });

  it('c — les POSES survivent à l’annulation : dés CHOISIS, double de Critique et localisation conservés', () => {
    // Dé d'attaque 11 (double → Coup Critique) ; dé de défense RÉUSSI le moins bon (DR naturel minimal).
    const { pd, defDie, target } = playPosed({ forceAtk: true, forceDef: true, atkDie: 11, defDie: 'pire' });
    expect(pd.atk.roll, 'le dé CHOISI de l’attaquant reste posé').toBe(11);
    expect(pd.result!.attackerDetail!.roll, 'et c’est CE dé que l’opposition sert').toBe(11);
    expect(pd.def!.roll, 'le dé CHOISI du défenseur reste posé').toBe(defDie);
    expect(pd.def!.sl, 'aucun plancher : le DR du dé posé s’évalue au naturel, DR 0 compris (LDB 12 l.94)')
      .toBe(evaluateTest(defDie!, cibleDuTest(target)).sl);
    expect(pd.result!.hit, 'l’opposition se tranche aux dés posés').toBe(true);
    expect(pd.result!.critical, 'le double du dé posé donne toujours son Coup Critique').toBe(true);
    expect(pd.result!.location, 'la localisation dérive du dé posé (LDB 13 l.142)').toBe(hitLocationByShape(reverseRoll(11), 'humanoide', catalogueDuProcessus()));
  });
});

// ── B3 : R4 en coop — le héros d'un AUTRE siège obtient son Oups! ───────────────────────────────

describe('#989 B3 — Maladresse de défense d’un héros d’un AUTRE siège (coop)', () => {
  it('l’étape Oups! existe et porte le nom du héros du siège 1', () => {
    const net = { mode: 'hote' as const, mySeat: 0, ownership: { h: 1 } };
    let seed = 0;
    for (let sd = 1; sd <= 800 && !seed; sd++) {
      const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], net);
      seedBattleRng(sd);
      if (!ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE })) continue;
      banc.getState().jetLancer('cascade', idDeLaDefense(banc.getState()));
      const pd = defenseEnCours(banc.getState())!;
      if (defenderFumbled(pd.result!, hero)) seed = sd;
    }
    expect(seed, 'une graine de Maladresse de défense existe').toBeGreaterThan(0);
    const { enemy, hero } = setup({ x: 1, y: 0 }, [sword], net);
    seedBattleRng(seed);
    ouvrirLaDefense(banc.getState, banc.setState, enemy, hero, enemy.weapons[0], { passe: PASSE });
    jouerLaDefense(banc.getState);
    const c = banc.getState().pendingCascade;
    expect(c?.participants.some((s) => s.kind === 'jetDeMaladresse' && s.actorId === hero.id),
      'le héros d’un autre siège joue SA Maladresse (surfaçage, pas affordance locale)').toBe(true);
  });
});
