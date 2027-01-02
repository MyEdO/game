/** Les munitions, le rechargement et les consommables au banc du noyau. */
import { elanFixe } from '../engine/elan.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { fixtureText } from '../i18n/fixtureText';
import type { BattleState } from './etatDeBataille';
import { avanceEtapeCascade } from './cascade.testkit';
import { createHero } from '../engine/character';
import { modificateurDeDifficulte, type Combatant, type ItemInstance, type Weapon } from '../engine/types';
import { applyAttackResult } from './combat/toucheDuCoup';
import { activeCombatant } from './combat/arme';
import { loadWeapon, unloadWeapon, setReloadProgress } from '../engine/items/munitions';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { garanti } from '../lib/garanti';
import { loadRegister, weaponLoaded, reloadProgressOf } from '../engine/weaponLoad';
import { findTrappingById } from '../data';
import { ligneDe } from '../engine/modLine.testkit';
import { refDeRegle } from '../engine/reglesChiffrees';
import { entreeDeFait, faitDePossession, objetPossede } from '../engine/faits';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { cliquerSurLeCombattant } from './combatOrParty.testkit';
import { offresDeLActif } from './verbesDeLaBarre';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import { etapeDuGenre } from './cargaison.testkit';
import { PASSE } from './laissezPasser.testkit';
import { attaqueEnCours } from './combat/attaqueEnCours';
import { lancerLAttaque } from './attaque.testkit';
import { banc, rangedOf, poserLeBancDeJeu } from './boucleDeJeu.testkit';
import { poserLesBlessures } from '../engine/characteristics';
import { poserLInventaire } from '../engine/items/pose';
import { resolveMeleePassive } from '../engine/attaqueSansOpposition';
import { emptyScene } from './monde/sceneNeuve';

poserLeBancDeJeu();

/** Le registre de charge de l'arme à distance de `c` (`loadRegister`). */
const chargeDe = (c: Combatant) => loadRegister(c, rangedOf(c));

describe('Utiliser un consommable en combat (store) — Action gratuite, LDB 13 l.106', () => {
  const combatHero = (over: Partial<Combatant> = {}): Combatant =>
    combattantDeTest({
      id: 'h',
      label: 'H',
      camp: 'groupe',
      characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 35, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 }, // BE = 3
      wounds: blessuresDeBase(12, 5),
      advantage: elanFixe(0),
      conditions: [],
      weapons: [],
      armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
      items: [],
      skills: [],
      talents: [],
      movement: 4,
      ...over,
    });

  /** Un consommable du catalogue (son Flow se lit par `trappingId`). */
  const potion = (uid: string, trappingId: string): ItemInstance => ({ ...garanti(itemFromTrappingById(trappingId, idsDeTest), trappingId, 'consommable'), uid });

  const mkBattle = (h: Combatant, over = {}): BattleState => ({
    combatants: [h],
    order: [h.id],
    turn: 0,
    round: 1,
    action: null,
    selectedSpellId: null,
    reachable: new Map(),
    movementUsed: 0, movedPreAction: false,
    acted: false,
    log: [],
    over: null,
    ...over,
  });

  it('Potion de guérison : soigne du Bonus d’Endurance, consomme l’objet, laisse l’Action', () => {
    const h = combatHero({
      wounds: blessuresDeBase(12, 5),
      items: [potion('p1', 'potion-de-guerison')],
    });
    banc.setState({ mode: 'battle', battle: mkBattle(h) });
    banc.getState().utiliserLObjet('p1');
    const b = banc.getState().battle!;
    expect(b.combatants[0].wounds.current).toBe(8); // 5 + BE(35) = 8
    expect(b.combatants[0].items!.find((i) => i.uid === 'p1')).toBeUndefined();
    expect(b.acted).toBe(false);
  });

  it('Potion de vitalité : retire l’État Exténué (toutes les piles)', () => {
    const h = combatHero({
      conditions: [{ id: 'extenue', value: 2 }],
      items: [potion('p2', 'potion-de-vitalite')],
    });
    banc.setState({ mode: 'battle', battle: mkBattle(h) });
    banc.getState().utiliserLObjet('p2');
    const b = banc.getState().battle!;
    expect(b.combatants[0].conditions.find((c) => c.id === 'extenue')).toBeUndefined();
    expect(b.acted).toBe(false);
  });

  it('Potion de vitalité sans Exténué : refusée et dite avant de boire, objet et Action gardés', () => {
    const h = combatHero({
      items: [potion('p4', 'potion-de-vitalite')],
    });
    banc.setState({ mode: 'battle', battle: mkBattle(h), refus: null });
    banc.getState().utiliserLObjet('p4');
    const b = banc.getState().battle!;
    expect(banc.getState().refus?.raison).toEqual({ motif: 'consommableSansObjet', qui: h.label, objet: 'Potion de vitalité', sansObjet: { op: 'removeCondition', etat: 'extenue' } });
    expect(b.combatants[0].items!.find((i) => i.uid === 'p4'), 'pas consommée').toBeTruthy();
    expect(b.acted, 'l’Action reste').toBe(false);
  });

  it('Action déjà dépensée : la potion se boit quand même', () => {
    const h = combatHero({
      wounds: blessuresDeBase(12, 5),
      items: [potion('p3', 'potion-de-guerison')],
    });
    banc.setState({ mode: 'battle', battle: mkBattle(h, { acted: true }) });
    banc.getState().utiliserLObjet('p3');
    const b = banc.getState().battle!;
    expect(b.combatants[0].wounds.current).toBe(8);
    expect(b.combatants[0].items!.find((i) => i.uid === 'p3')).toBeUndefined();
  });
});

describe('Munitions & rechargement (héros, LDB Armes/Tests)', () => {
  /** Ouvre la recharge du Tour, la jette au d100 `de` (dés fixés) et la valide. LDB 62 l.333 */
  function rechargerAuDe(de: number): void {
    banc.getState().rechargerLArme();
    avanceEtapeCascade(banc.getState, () => de);
  }

  function archer() {
    const H = createHero({ idNeuf: idsDeTest, speciesId: 'humains-reiklander', careerId: 'soldat', label: 'A', seed: 3 });
    poserLInventaire(H, [
      { uid: 'w-arb', label: 'Arbalète', kind: 'distance', subType: 'arbalete', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [{ id: 'recharge', value: 1 }], enc: 1, equipped: true },
      { uid: 'am1', label: 'Carreau', kind: 'ammo', qualities: [{ id: 'empaleuse' }], enc: 0, equipped: false, subType: 'arbalete', qty: 2 },
    ] as ItemInstance[]);
    H.loadouts = [{ id: 'arb', main: 'w-arb' }] as never;
    H.activeLoadoutId = 'arb';
    recomputeLoadout(H);
    chargeDe(H).loaded = true;
    H.pos = { x: 0, y: 0 };
    const E: Combatant = JSON.parse(JSON.stringify(H));
    E.id = 'enemy-0';
    E.label = 'Cible';
    E.camp = 'ennemis';
    E.pos = { x: 4, y: 0 };
    poserLInventaire(E, []);
    E.weapons = [{ label: 'Mains nues', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] }];
    const battle: BattleState = {
      combatants: [H, E], order: [H.id, E.id], turn: 0, round: 1, action: null, selectedSpellId: null,
      reachable: new Map(), movementUsed: 99, movedPreAction: false, acted: false, log: [], over: null,
    };
    banc.setState({ party: [H], mode: 'battle', battle, scene: emptyScene('scene-test', 8, 8), pendingCascade: null });
    return { H, E };
  }

  it('tirer consomme 1 munition et décharge une arme à Recharge', () => {
    const { H, E } = archer();
    banc.getState().ensemencerLeTirage(2);
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true }); // ouvre la modale d'attaque (chargé + munition OK)
    expect(attaqueEnCours(banc.getState())).not.toBeNull();
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect((h.items ?? []).find((i) => i.uid === 'am1')!.qty).toBe(1); // 2 → 1
    expect(chargeDe(h).loaded).toBe(false); // Recharge 1 → déchargé
  });

  it('deux tirs d’un carquois de 2, sans Recharge : chaque tir dit EXACTEMENT −1 de la munition ; le dernier laisse armes et charge telles quelles', () => {
    const { H, E } = archer();
    H.items![0].qualities = [];
    recomputeLoadout(H);
    banc.setState({ party: [H], battle: { ...banc.getState().battle!, combatants: [H, banc.getState().battle!.combatants[1]] } });
    banc.getState().ensemencerLeTirage(2);
    const tireur = () => banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    const tirer = () => {
      const b = banc.getState().battle!;
      banc.setState({ battle: { ...b, turn: 0, acted: false, action: null, log: [] } });
      cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
      lancerLAttaque(banc.getState());
      banc.getState().jetValider('cascade');
      return banc.getState().battle!.log.flatMap((e) => (e.entree.sorte === 'fait' && e.entree.fait.genre === 'possession' ? [e.entree] : []));
    };
    const carreau = garanti(H.items?.find((i) => i.uid === 'am1'), 'am1', 'carreau');
    const moinsUn = () => [entreeDeFait(tireur(), faitDePossession(tireur(), objetPossede(carreau), -1), { libelle: fixtureText('Arbalète') })];
    expect(tirer(), 'premier tir').toEqual(moinsUn());
    const avant = { armes: structuredClone(tireur().weapons), charge: structuredClone(chargeDe(tireur())) };
    expect(tirer(), 'dernière munition').toEqual(moinsUn());
    expect((tireur().items ?? []).some((i) => i.uid === 'am1'), 'le carquois vidé sort').toBe(false);
    expect({ armes: tireur().weapons, charge: chargeDe(tireur()) }).toEqual(avant);
  });

  it('arme déchargée : tir refusé (modale non ouverte)', () => {
    const { H, E } = archer();
    chargeDe(H).loaded = false;
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    expect(attaqueEnCours(banc.getState())).toBeNull();
  });

  it('rechargerLArme OUVRE l’étape de la recharge (Test de Projectiles, Action pas encore consommée)', () => {
    const { H } = archer();
    chargeDe(H).loaded = false;
    chargeDe(H).reloadProgress = 0;
    banc.getState().rechargerLArme();
    const e = etapeDuGenre(banc.getState, 'recharge')!;
    expect(e.extendedDrTarget).toBe(1); // Indice DR
    expect(e.result ?? null).toBeNull(); // pas encore lancé
    expect(banc.getState().battle!.acted).toBe(false); // l'Action n'est consommée qu'à Appliquer
  });

  it('la recharge jetée puis validée : cumule le DR (Test étendu), recharge à ≥ Indice, consomme l’Action', () => {
    const { H } = archer();
    chargeDe(H).loaded = false;
    chargeDe(H).reloadProgress = 0;
    banc.getState().ensemencerLeTirage(2);
    banc.getState().rechargerLArme();
    banc.getState().jetLancer('cascade', etapeDuGenre(banc.getState, 'recharge')!.id);
    const r = etapeDuGenre(banc.getState, 'recharge')!.result as { sl: number };
    const expected = Math.max(0, 0 + r.sl); // formule du Test étendu (clamp à 0)
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    if (expected >= 1) {
      expect(chargeDe(h).loaded).toBe(true);
      expect(chargeDe(h).reloadProgress).toBe(0);
    } else {
      expect(chargeDe(h).loaded).toBe(false);
      expect(chargeDe(h).reloadProgress).toBe(expected);
    }
    expect(banc.getState().battle!.acted).toBe(true);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('la recharge validée : un DR insuffisant (Recharge 2) laisse l’arme déchargée et garde le progrès', () => {
    const { H } = archer();
    H.weapons = [{ label: 'Arbalète lourde', type: 'distance', damage: { plusBF: false, flat: 9 }, range: 100, qualities: [{ id: 'recharge', value: 2 }], subType: 'arbalete', reload: 2 }];
    chargeDe(H).loaded = false;
    chargeDe(H).reloadProgress = 0;
    banc.getState().ensemencerLeTirage(2);
    banc.getState().rechargerLArme();
    banc.getState().jetLancer('cascade', etapeDuGenre(banc.getState, 'recharge')!.id);
    const r = etapeDuGenre(banc.getState, 'recharge')!.result as { sl: number };
    const expected = Math.max(0, 0 + r.sl);
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(chargeDe(h).loaded).toBe(expected >= 2);
    expect(chargeDe(h).reloadProgress).toBe(expected >= 2 ? 0 : expected);
  });

  it('rechargerLArme refusé si l’Action est déjà consommée', () => {
    const { H } = archer();
    chargeDe(H).loaded = false;
    banc.setState({ battle: { ...banc.getState().battle!, acted: true } });
    banc.getState().rechargerLArme();
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('plus de munitions : tir refusé', () => {
    const { H, E } = archer();
    garanti(H.items?.find((i) => i.uid === 'am1'), 'am1', 'carreau').qty = 0;
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    expect(attaqueEnCours(banc.getState())).toBeNull();
  });

  // La munition se fixe au CHARGEMENT et l'état de charge vit sur CHAQUE ARME : charger sélectionne une
  // munition, et deux armes à distance gèrent chacune leur rechargement et leur munition. Test étendu de
  // rechargement : LDB 62 l.333.
  const am2 = () => ({ uid: 'am2', label: 'Carreau perçant', kind: 'ammo', qualities: [{ id: 'perforante' }], enc: 0, equipped: false, subType: 'arbalete', qty: 3 } as ItemInstance);

  // CONTRAT CENTRAL du modèle par-arme : deux armes à distance dans deux SETS, chacune son cycle. Changer
  // de set ne téléporte ni n'efface un coup chargé — l'arme retrouvée est dans l'état où on l'a laissée.
  it('changement de set : chaque arme garde SON état de charge (arbalète en cours de recharge ⇄ pistolet chargé)', () => {
    const { H, E } = archer();
    poserLInventaire(H, [
      { uid: 'w-arb', label: 'Arbalète', kind: 'distance', subType: 'arbalete', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [{ id: 'recharge', value: 1 }], enc: 1, equipped: true },
      { uid: 'w-pist', label: 'Pistolet', kind: 'distance', subType: 'poudre-noire', damage: { plusBF: false, flat: 8 }, range: 20, qualities: [{ id: 'recharge', value: 1 }], enc: 1, equipped: true },
      { uid: 'am1', label: 'Carreau', kind: 'ammo', subType: 'arbalete', qty: 5, qualities: [], enc: 0, equipped: false },
      { uid: 'am-balles', label: 'Balles et poudre', kind: 'ammo', subType: 'poudre-noire', qty: 5, qualities: [], enc: 0, equipped: false },
    ] as ItemInstance[]);
    H.skills = [...H.skills, { id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 0 }];
    H.loadouts = [{ id: 'arb', main: 'w-arb' }, { id: 'pist', main: 'w-pist' }] as never;
    H.activeLoadoutId = 'arb';
    const swap = (id: string) => {
      banc.setState({ battle: { ...banc.getState().battle!, loadoutSwapped: false } }); // le plafond 1×/tour n'est pas l'objet du test
      banc.getState().prendreLaPanoplie(H.id, id);
      return banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    };

    // (1) Set PISTOLET : on le charge (Test étendu abouti) — il porte SA munition.
    let h = swap('pist');
    loadWeapon(findTrappingById, h, h.weapons.find((w) => w.uid === 'w-pist')!);
    expect(loadRegister(h, h.weapons.find((w) => w.uid === 'w-pist')!).loadedAmmoUid).toBe('am-balles');
    // (2) Set ARBALÈTE : elle a tiré, son Test étendu est à 1 DR.
    h = swap('arb');
    const arb = h.weapons.find((w) => w.uid === 'w-arb')!;
    unloadWeapon(h, arb); // elle a tiré : couture UNIQUE (l'état va sur SON registre)
    loadRegister(h, arb).reloadProgress = 1; // 1 DR déjà cumulé au Test étendu
    // (3) Retour au PISTOLET : toujours chargé → le tir part (le gate ne réclame pas de rechargement).
    h = swap('pist');
    expect(weaponLoaded(h, h.weapons.find((w) => w.uid === 'w-pist')!)).toBe(true);
    banc.getState().ensemencerLeTirage(2);
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    expect(attaqueEnCours(banc.getState()), 'le pistolet chargé TIRE').not.toBeNull();
    banc.getState().jetAnnuler('cascade');
    // (4) Retour à l'ARBALÈTE : elle est restée déchargée, avec SA progression intacte.
    h = swap('arb');
    const arb2 = h.weapons.find((w) => w.uid === 'w-arb')!;
    expect(weaponLoaded(h, arb2)).toBe(false);
    expect(reloadProgressOf(h, arb2)).toBe(1);
  });

  // CAS NOMMÉ « deux pistolets » : deux armes à distance TENUES en même temps (main + main gauche). Le
  // chemin JOUEUR les distingue — `rechargerLArme(uid)` recharge celle qu'on désigne, `approvisionnerLArme(uid,
  // armeUid)` choisit la munition de celle-là, et l'autre ne bouge pas.
  it('deux armes à distance tenues : recharger/choisir vise l’arme DÉSIGNÉE, l’autre garde son état', () => {
    const { H } = archer();
    H.skills = [...H.skills, { id: 'projectiles', spec: 'poudre-noire', characteristic: 'capacite-de-tir', advances: 5 }];
    poserLInventaire(H, [
      { uid: 'p1', label: 'Pistolet droit', kind: 'distance', subType: 'poudre-noire', damage: { plusBF: false, flat: 8 }, range: 20, qualities: [{ id: 'recharge', value: 1 }], enc: 1, equipped: true },
      { uid: 'p2', label: 'Pistolet gauche', kind: 'distance', subType: 'poudre-noire', damage: { plusBF: false, flat: 8 }, range: 20, qualities: [{ id: 'recharge', value: 1 }], enc: 1, equipped: true },
      { uid: 'balles', label: 'Balles et poudre', kind: 'ammo', subType: 'poudre-noire', qty: 9, qualities: [], enc: 0, equipped: false },
      { uid: 'balles-fines', label: 'Balles fines', kind: 'ammo', subType: 'poudre-noire', qty: 4, qualities: [], enc: 0, equipped: false },
    ] as ItemInstance[]);
    H.loadouts = [{ id: 'duo', main: 'p1', secondaire: 'p2' }] as never;
    H.activeLoadoutId = 'duo';
    recomputeLoadout(H);
    const of = (uid: string) => banc.getState().battle!.combatants.find((c) => c.id === H.id)!.weapons.find((w) => w.uid === uid)!;
    const hero = () => banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    loadWeapon(findTrappingById, H, H.weapons.find((w) => w.uid === 'p1')!);
    loadWeapon(findTrappingById, H, H.weapons.find((w) => w.uid === 'p2')!);

    // (1) La munition se choisit ARME PAR ARME : le gauche passe aux balles fines, le droit n'y touche pas.
    banc.getState().approvisionnerLArme('balles-fines', 'p2');
    expect(loadRegister(hero(), of('p2')).ammoUid).toBe('balles-fines');
    expect(loadRegister(hero(), of('p1')).ammoUid).not.toBe('balles-fines');
    expect(weaponLoaded(hero(), of('p2'))).toBe(false); // il était chargé : la bascule l'a déchargé
    expect(weaponLoaded(hero(), of('p1'))).toBe(true);  // le droit reste prêt

    // (2) Le rechargement vise l'arme DÉSIGNÉE : la modale s'ouvre sur le gauche, pas sur le droit.
    banc.getState().rechargerLArme('p2');
    expect(etapeDuGenre(banc.getState, 'recharge')!.meta?.arme).toBe('p2');
    banc.setState({ pendingCascade: null });
    // (3) Sans uid : la 1re arme DÉCHARGÉE (ici le gauche) — jamais une arme déjà prête.
    banc.getState().rechargerLArme();
    expect(etapeDuGenre(banc.getState, 'recharge')!.meta?.arme).toBe('p2');
  });

  it('approvisionnerLArme sur arme NON chargée : libre, et le Test étendu en cours garde son progrès', () => {
    const { H } = archer();
    poserLInventaire(H, [...H.items!, am2()]);
    chargeDe(H).loaded = false;
    chargeDe(H).reloadProgress = 1;
    banc.getState().approvisionnerLArme('am2');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(chargeDe(h).ammoUid).toBe('am2');
    expect(chargeDe(h).loaded).toBe(false);
    expect(chargeDe(h).reloadProgress).toBe(1);
  });

  it('approvisionnerLArme sur arme CHARGÉE : décharge (rechargement complet exigé), aucune munition détruite', () => {
    const { H } = archer();
    poserLInventaire(H, [...H.items!, am2()]);
    chargeDe(H).loaded = true;
    chargeDe(H).loadedAmmoUid = 'am1';
    banc.getState().approvisionnerLArme('am2');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(chargeDe(h).ammoUid).toBe('am2');
    expect(chargeDe(h).loaded).toBe(false);
    expect(chargeDe(h).reloadProgress).toBe(0);
    expect(chargeDe(h).loadedAmmoUid).toBeUndefined();
    expect(h.items!.find((i) => i.uid === 'am1')!.qty).toBe(2); // stock intact : le décompte n'a lieu qu'au TIR
    expect(h.items!.find((i) => i.uid === 'am2')!.qty).toBe(3);
  });

  it('approvisionnerLArme sur la munition DÉJÀ chargée : sans effet (aucun rechargement imposé)', () => {
    const { H } = archer();
    chargeDe(H).loaded = true;
    chargeDe(H).ammoUid = 'am1';
    chargeDe(H).loadedAmmoUid = 'am1';
    banc.getState().approvisionnerLArme('am1');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(chargeDe(h).loaded).toBe(true);
    expect(chargeDe(h).loadedAmmoUid).toBe('am1');
  });

  it('la recharge validée CAPTURE la munition choisie sur le coup chargé', () => {
    const { H } = archer();
    poserLInventaire(H, [...H.items!, am2()]);
    chargeDe(H).loaded = false;
    chargeDe(H).reloadProgress = 0;
    chargeDe(H).ammoUid = 'am2';
    rechargerAuDe(1);
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(chargeDe(h).loaded).toBe(true);
    expect(chargeDe(h).loadedAmmoUid).toBe('am2');
  });

  // Chaîne COMPLÈTE mesurée au COMPORTEMENT (le stock, pas le câblage) : on recharge en ayant choisi la 2ᵉ
  // munition, on tire, et c'est CETTE pile qui baisse.
  it('recharger avec la 2ᵉ munition puis tirer : c’est SA pile qui baisse (qty)', () => {
    const { H, E } = archer();
    poserLInventaire(H, [...H.items!, am2()]);
    chargeDe(H).loaded = false;
    chargeDe(H).reloadProgress = 0;
    chargeDe(H).ammoUid = 'am2';
    rechargerAuDe(1);
    banc.setState({ battle: { ...banc.getState().battle!, acted: false } });
    // La sélection change APRÈS le chargement : le coup déjà chargé, lui, ne change pas.
    chargeDe(banc.getState().battle!.combatants.find((c) => c.id === H.id)!).ammoUid = 'am1';
    banc.getState().ensemencerLeTirage(2);
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.items!.find((i) => i.uid === 'am2')!.qty).toBe(2); // 3 → 2 : le coup chargé est parti
    expect(h.items!.find((i) => i.uid === 'am1')!.qty).toBe(2); // l'autre pile n'a pas bougé
  });

  it('le tir consomme la munition CAPTURÉE, jamais la sélection courante', () => {
    const { H, E } = archer();
    poserLInventaire(H, [...H.items!, am2()]);
    chargeDe(H).loaded = true;
    chargeDe(H).loadedAmmoUid = 'am1';
    chargeDe(H).ammoUid = 'am2';
    banc.getState().ensemencerLeTirage(2);
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.items!.find((i) => i.uid === 'am1')!.qty).toBe(1); // capturée : 2 → 1
    expect(h.items!.find((i) => i.uid === 'am2')!.qty).toBe(3); // sélection courante : intacte
    expect(chargeDe(h).loadedAmmoUid).toBeUndefined(); // le coup est parti
  });

  it('arme SANS cycle de chargement (Arc, Recharge 0) : la bascule reste libre et le tir suit la sélection', () => {
    const { H, E } = archer();
    H.skills = [...H.skills, { id: 'projectiles', spec: 'arc', characteristic: 'capacite-de-tir', advances: 0 }];
    H.weapons = [{ uid: 'w-arc', label: 'Arc', type: 'distance', damage: { plusBF: true, flat: 3 }, range: 60, qualities: [], subType: 'arc', reload: 0 }];
    poserLInventaire(H, [
      { uid: 'fl1', label: 'Flèche', kind: 'ammo', qualities: [{ id: 'empaleuse' }], enc: 0, equipped: false, subType: 'arc', qty: 5 } as ItemInstance,
      { uid: 'fl2', label: 'Flèche barbelée', kind: 'ammo', qualities: [], enc: 0, equipped: false, subType: 'arc', qty: 5 } as ItemInstance,
    ]);
    chargeDe(H).loaded = true;
    banc.getState().approvisionnerLArme('fl2');
    expect(chargeDe(banc.getState().battle!.combatants.find((c) => c.id === H.id)!).loaded).toBe(true);
    banc.getState().ensemencerLeTirage(2);
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    lancerLAttaque(banc.getState());
    banc.getState().jetValider('cascade');
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.items!.find((i) => i.uid === 'fl2')!.qty).toBe(4);
    expect(h.items!.find((i) => i.uid === 'fl1')!.qty).toBe(5);
  });

  it('héros mixte (mêlée en weapons[0] + arc) peut tirer une cible éloignée (gate via attackWeapon)', () => {
    const { H, E } = archer();
    H.weapons = [
      { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] },
      { label: 'Arc', type: 'distance', damage: { plusBF: true, flat: 3 }, range: 60, qualities: [], subType: 'arc', reload: 0 },
    ];
    H.skills = [...H.skills, { id: 'projectiles', spec: 'arc', characteristic: 'capacite-de-tir', advances: 0 }];
    poserLInventaire(H, [{ uid: 'fl1', label: 'Flèche', kind: 'ammo', qualities: [{ id: 'empaleuse' }], enc: 0, equipped: false, subType: 'arc', qty: 5 } as ItemInstance]);
    chargeDe(H).loaded = true;
    chargeDe(H).ammoUid = 'fl1';
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true }); // E à (4,0) → l'Arc (weapons[1]) doit s'employer, pas « hors de portée de mêlée »
    expect(attaqueEnCours(banc.getState())).not.toBeNull();
  });

  it('la recharge validée : cumul sous 0 → reloadProgress revient à 0 (Test étendu « recommence », LDB 12 l.174)', () => {
    const { H } = archer();
    chargeDe(H).loaded = false;
    chargeDe(H).reloadProgress = 1;
    H.weapons = [{ ...H.weapons[0], qualities: [{ id: 'recharge', value: 2 }], reload: 2 }];
    rechargerAuDe(95);
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(chargeDe(h).reloadProgress).toBe(0); // 1 + un DR négatif → plancher 0
    expect(chargeDe(h).loaded).toBe(false);
  });

  it('action Viser : pose aiming SANS jet, +20 au tir, puis consommée', () => {
    const { H, E } = archer();
    banc.getState().prendreLaVisee();
    const h1 = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h1.aiming).toBe(true);
    expect(banc.getState().battle!.acted).toBe(true);
    expect(banc.getState().pendingCascade).toBeNull(); // « pas de Test exigé pour viser »
    // Tirer : la ligne NOMME « Viser +20 », puis aiming est consommée. « Tirer alors que vous avez
    // passé votre dernière action à viser » est une entrée de la table (`LDB 14`) : elle COMPOSE la
    // Difficulté du jet (#1153) au lieu de flotter en chip — on lit donc TOUT ce que la ligne nomme.
    banc.setState({ battle: { ...banc.getState().battle!, acted: false, action: null } });
    banc.getState().ensemencerLeTirage(2);
    cliquerSurLeCombattant(banc.getState, E.id, { confirm: true });
    lancerLAttaque(banc.getState());
    const pa = attaqueEnCours(banc.getState())!;
    const d = pa.result!.attackerDetail!;
    const nomme = [...(d.mods ?? []), ...(d.difficultyParts ?? [])];
    expect(ligneDe(nomme, refDeRegle('viser'))?.value).toBe(20);
    // …et il PÈSE sur la cible : tout l'écart base→cible est nommé (un +20 annoncé mais non appliqué
    // — ou l'inverse — casse cette égalité).
    const dv = d.difficultyCombined ?? (d.difficulty ? modificateurDeDifficulte(d.difficulty, '4e') : 0);
    expect(d.target - d.base).toBe(dv + (d.mods ?? []).reduce((s, m) => s + m.value, 0));
    banc.getState().jetValider('cascade');
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.aiming).toBe(false);
  });

  /** L'entrée `actionId` est-elle offerte à l'actif ? */
  const offerte = (actionId: string) => {
    const s = banc.getState();
    const active = activeCombatant(s.battle!)!;
    return offresDeLActif({ scene: s.scene, active, battle: s.battle!, netMode: s.net.mode, gameTime: s.gameTime, state: s }).some((o) => o.actionId === actionId);
  };

  it('Viser (LDB 14 l.61) : sans arme à distance, ni offert ni pris, refusé de sa raison', () => {
    const { H } = archer();
    expect(offerte('visee'), 'témoin : arbalète en main, Viser est offert').toBe(true);
    H.weapons = [{ label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] }];
    expect(offerte('visee'), 'sans arme à distance, Viser n’est pas offert').toBe(false);
    banc.getState().prendreLaVisee();
    expect(banc.getState().refus?.raison).toEqual({ motif: 'noRangedWeapon' });
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.aiming).toBeFalsy();
    expect(banc.getState().battle!.acted, 'l’Action n’est pas dépensée').toBe(false);
  });

  it('Repousser : sans arme de mêlée qui repousse, ni offert ni basculé, refusé de sa raison', () => {
    const { H } = archer();
    expect(offerte('repousse'), 'arbalète seule : Repousser n’est pas offert').toBe(false);
    banc.getState().basculerLeModeDeTouche('repousse');
    expect(banc.getState().refus?.raison).toEqual({ motif: 'noPushbackWeapon' });
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.modeDeTouche).toBeFalsy();
  });

  // L'arme DÉRIVE d'un objet possédé : son registre de charge est l'ITEM, pas l'instance re-fabriquée à
  // chaque re-dérivage du set. Le contrat se mesure donc par `reloadProgressOf` — une remise à zéro écrite
  // sur la copie laisserait ce test rouge.
  it('interruption : un héros touché en plein rechargement repart de zéro, DANS le registre de son arme (LDB 62 l.333)', () => {
    const { H, E } = archer();
    poserLInventaire(H, [
      { uid: 'w-arb', label: 'Arbalète', kind: 'distance', subType: 'arbalete', damage: { plusBF: false, flat: 9 }, range: 60, qualities: [{ id: 'recharge', value: 1 }], enc: 1, equipped: true },
      { uid: 'am1', label: 'Carreau', kind: 'ammo', subType: 'arbalete', qty: 5, qualities: [], enc: 0, equipped: false },
    ] as ItemInstance[]);
    H.loadouts = [{ id: 'arb', main: 'w-arb' }] as never;
    H.activeLoadoutId = 'arb';
    recomputeLoadout(H);
    const arb = rangedOf(H);
    unloadWeapon(H, arb);
    setReloadProgress(H, arb, 1);
    expect(H.items!.find((i) => i.uid === 'w-arb')!.reloadProgress, 'le registre EST l’objet possédé').toBe(1);
    H.pos = { x: 1, y: 0 };
    // PB larges : la touche BLESSE sans DÉPASSER les PB courants → pas d'offre de Déviation Critique
    // (un dépassement EST une Blessure Critique déviable, LDB 63 l.30) qui suspendrait l'application.
    poserLesBlessures(H, blessuresDeBase(25, 25, H));
    E.pos = { x: 0, y: 0 }; // adjacents
    E.characteristics.force = 60; // gros frappeur → la touche inflige des Blessures
    const atk = { roll: 5, target: 80, success: verdictFixe(true), sl: drFixe(7), isDouble: false };
    const weapon: Weapon = { label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 4 }, qualities: [] } as Weapon;
    // Touche subie SANS défense opposable (cas imposé RAW) → doit interrompre le rechargement.
    const res = resolveMeleePassive(E, H, weapon, atk, {}, 'corps');
    applyAttackResult(banc.getState, banc.setState, E, H, weapon, res, { suite: { passe: PASSE } });
    const h = banc.getState().battle!.combatants.find((c) => c.id === H.id)!;
    expect(h.wounds.current).toBeLessThan(h.wounds.max); // a bien encaissé une touche
    expect(reloadProgressOf(h, rangedOf(h))).toBe(0); // rechargement interrompu, DANS le registre
    expect(h.items!.find((i) => i.uid === 'w-arb')!.reloadProgress).toBe(0);
  });
});
