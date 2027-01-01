import { personnagesDeScene } from './monde/acteurDeScene';
import { issueDeMarge } from '../engine/issueDeTest';
import { elanFixe } from '../engine/elan.testkit';
import { garanti } from '../lib/garanti';
import { findTrappingById } from '../data';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { describe, it, beforeEach, expect } from 'vitest';
import { applyShipPostes, leaveChef, rechargeDuTour, serveAtPoste } from './monde/shipPostes';
import { firedWeapon } from './combat/arme';
import { hasQuality } from '../engine/qualities/dispatch';
import { firedAttackBlock } from './combat/environnement';
import { resolveAttack } from './combat/resolution';
import { resolveWeaponArea, areaTargets, type AreaHit } from './combatArea';
import { tirInterdit } from '../engine/modeDeCombat';
import { crewedFireWeapon } from '../engine/crewedWeapon';
import { hydratePoste, mannedPosteWeapon } from '../engine/items/postes';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { weaponWithAmmo } from '../engine/items/munitions';
import { spawnEnemy } from './monde/spawn';
import { seedBattleRng } from './battleRng';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import type { JeuDuNoyau } from './machinerieDuNoyau';
import type { Combatant, ShipPoste, Weapon, FireArc } from '../engine/types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Scene } from './monde/scene';
import { initialNet } from './etat'; // `resolveAttack` lit `net` (surfaçage de la défense, #989) — l'état forgé le porte
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { etapeDuGenre } from './cargaison.testkit';
import { jeterLeD100 } from './battleRng.testkit';
import { PASSE } from './laissezPasser.testkit';
import { sourceDeLaGraine } from './rollSeam';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

/**
 * EMPLACEMENT DE SIÈGE AU SOL (AA / MDG 57) — une pièce d'artillerie d'équipe (`armes-de-siege`, qualité
 * `arme-d-equipe`) PORTÉE par une SceneEntity NON-navire et SERVIE par son équipage tire/recharge/fait de l'AoE
 * à l'échelle tactique au sol, en RÉUTILISANT la machinerie d'« arme d'équipe » navale SANS couplage navire
 * (pas de merScale, pas de footprint, pas de bordée). Kind-agnostique : héros / PNJ / ennemi peuvent servir.
 *
 * Différence vs le poste NAVAL : aucune coque (`shipOfCrew` → undefined) → l'arc, si la pièce en a un, pivote
 * avec l'orientation-monde et la position DU CHEF de pièce (pas d'un cap de navire).
 */

const CHARS = (CT = 75) =>
  ({ 'capacite-de-combat': 30, 'capacite-de-tir': CT, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 });

const mkGunner = (id: string, camp: 'groupe' | 'neutre' | 'ennemis', pos: { x: number; y: number }, CT = 75): Combatant =>
  combattantDeTest({
    id, label: id, camp, characteristics: CHARS(CT),
    wounds: blessuresDeBase(12), advantage: elanFixe(0), conditions: [], skills: [], talents: [], weapons: [],
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, movement: 4, pos,
  });

const mkCrewman = (id: string, alive = true): Combatant =>
  combattantDeTest({ id, label: id, camp: 'neutre', conditions: [], weapons: [], skills: [], talents: [], characteristics: CHARS(30) as never,
    dead: !alive, wounds: blessuresDeBase(5, alive ? 5 : 0) });

const mkEnemy = (id: string, x: number, y: number, E = 30, wounds = 40): Combatant =>
  combattantDeTest({ id, label: id, camp: 'ennemis', pos: { x, y }, conditions: [], weapons: [], skills: [], talents: [],
    characteristics: { ...CHARS(0), endurance: E }, wounds: blessuresDeBase(wounds), advantage: elanFixe(0),
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 } });

/** Emplacement AU SOL : une SceneEntity NON-navire qui PORTE la pièce (`postes`) — SANS `crewIds` au niveau
 *  porteur (≠ coque) pour que `shipOfCrew(chef)` rate et que l'arc retombe sur l'orientation du chef. */
const mkEmplacement = (poste: ShipPoste, pos = { x: 5, y: 7 }): Combatant =>
  combattantDeTest({ id: 'emplacement', label: 'Affût de baliste', camp: 'ennemis', pos, conditions: [], weapons: [],
    inert: true, wounds: blessuresDeBase(0), advantage: elanFixe(0), postes: [poste] }); // affût RAW-pur (AA 78 l.39-57) : 0 Blessure, immune

const mkPoste = (engineId: string, crewIds: string[], side?: FireArc): ShipPoste =>
  ({ ...hydratePoste({ engin: { id: engineId }, side }, idsDeTest('it')), crewIds });

/** Scène terrestre minimale (40×40 d'herbe, 2 m/case) — PAS de merScale/metresPerTile « Mer ». */
const groundScene = (): Scene =>
  ({ id: 's', name: 's', dimensions: { w: 40, h: 40 }, ambiance: 'jour', metresPerTile: 2,
    layers: [{ z: 0, tiles: new Array(40 * 40).fill('herbe') }], entities: [], dialogues: [], triggers: [], encounters: [] }) as unknown as Scene;

const mkGet = (sc: Scene, combatants: Combatant[], facing: Record<string, string> = {}, movementUsed = 0): (() => JeuDuNoyau) =>
  (() => ({ scene: sc, battle: { combatants, movementUsed }, facing, gameTime: 0, pendingCascade: null, suspendedCascades: [], catalogue: catalogueDuProcessus(), net: initialNet(), ecrireAuJournal: () => {} })) as unknown as () => JeuDuNoyau;

// (A) SERVICE — la SceneEntity au sol qui PORTE des postes se spawn avec `Combatant.postes` ; au combat,
//     `applyShipPostes` (kind-agnostique) sert la pièce au chef d'équipage. SANS `side` (tir omni).
describe('(A) Service — emplacement au sol : spawn lit les postes, le chef est servi (mannedPoste)', () => {
  it('SceneEntity NON-navire portant `postes` → `Combatant.postes` au spawn (comme la voie navale)', () => {
    const poste = { engin: { id: 'baliste' }, servants: personnagesDeScene('gunner', 's1') }; // PAS de `side` → exige `side` optionnel
    const emplacement = spawnEnemy({ statblock: { name: 'Affût de baliste', char: { B: 20 } } as never }, 'emplacement', { x: 5, y: 5 }, sourceDeLaGraine, { postes: [poste] });
    expect(emplacement.postes).toBeTruthy();
    expect(emplacement.bodyShape).not.toBe('vehicule'); // AUCUN couplage navire (pas une coque)
  });

  it('`applyShipPostes` pose `mannedPoste` sur le chef (crewIds[0]) et octroie la baliste dérivée (omni)', () => {
    const poste = mkPoste('baliste', ['gunner', 's1']);
    const emplacement = mkEmplacement(poste);
    const gunner = mkGunner('gunner', 'neutre', { x: 5, y: 6 });
    const s1 = mkCrewman('s1');
    const all = [emplacement, gunner, s1, mkEnemy('cible', 9, 5)];
    applyShipPostes(all);
    expect(gunner.mannedPoste).toBeTruthy();
    expect(gunner.mannedPoste!.item.uid).toBe(poste.item.uid);
    const w = gunner.weapons.find((x) => x.uid === poste.item.uid);
    expect(w?.type).toBe('distance');
    expect(w?.subType).toBe('armes-de-siege');
    expect(w?.mountSide).toBeUndefined(); // pas de `side` → arc omni
  });
});

// (B) TIR — le chef tire la baliste sur la cible via le chemin `firedWeapon` → `resolveAttack` ; une touche se
//     résout (Blessures appliquées), seed fixe.
describe('(B) Tir — le chef sert la pièce et touche la cible (resolveAttack, seed fixe)', () => {
  it.each([
    { id: 'baliste', spec: 'arbalete', equipe: 'arme-d-equipe', effectif: 2, degats: 12, recharge: 3 },
    { id: 'baliste-ade2', spec: 'machine-de-guerre', equipe: 'equipe', effectif: 4, degats: 14, recharge: 2 },
  ])('$id : le chef tire avec le profil et les munitions de son poste (AA 78 l.43 ; ADE II 29 l.129)', ({ id, spec, equipe, effectif, degats, recharge }) => {
    seedBattleRng(1);
    const artilleurs = Array.from({ length: effectif }, (_, i) => {
      const c = mkGunner(`servant-${i}`, i === 0 ? 'groupe' : 'neutre', { x: 5 + i, y: 5 }, 80);
      c.skills = [{ id: 'projectiles', spec, characteristic: 'capacite-de-tir', advances: 0 }];
      return c;
    });
    const [chef] = artilleurs;
    const affut = spawnEnemy({ engin: id }, 'emplacement', { x: 5, y: 5 }, sourceDeLaGraine, { postes: [{
      engin: { id: id },
      munitions: { 'carreau-de-baliste': 2 },
      selectedAmmo: { id: 'carreau-de-baliste' },
    }] });
    const poste = affut.postes![0];
    poste.crewIds = artilleurs.map((c) => c.id);
    expect(poste.item.trappingId).toBe(id);
    const cible = mkEnemy('cible', 20, 5, 30, 60);
    const all = [affut, ...artilleurs, cible];
    const scene = groundScene();
    const get = mkGet(scene, all);
    applyShipPostes(all);

    expect(chef.mannedPoste).toBe(poste);
    expect(chef.items?.some((it) => it.trappingId === id)).toBeFalsy();
    expect(chef.weapons).toContainEqual(expect.objectContaining({
      trappingId: id, weaponGroup: spec, qualities: expect.arrayContaining([{ id: equipe, value: effectif }]),
    }));
    expect(poste.loadedAmmoUid).toBe('emplacement-poste-0-carreau-de-baliste');
    expect(firedAttackBlock(get, chef, cible, poste.item.uid)).toBeNull();

    const tiree = firedWeapon(findTrappingById, scene, chef, cible, poste.item.uid, all);
    expect(tiree).toMatchObject({ uid: poste.item.uid, trappingId: id, damage: { plusBF: false, flat: degats }, reload: recharge });
    const r = resolveAttack(get, chef, cible, tiree, jeterLeD100, undefined, false, false, false);
    expect(r?.res.hit).toBe(true);
    expect(r?.res.woundsLost ?? 0).toBeGreaterThan(0);
  });
});

// (C) SOUS-EFFECTIF — équipage < Indice de `arme-d-equipe` → pénalité (recharge ×2 + Imprécise) via
//     `crewedFireWeapon` (réutilisé par `firedWeapon`), PAS de réimplémentation.
describe('(C) Sous-effectif — la pénalité d’Arme d’équipe s’applique au sol (crewedFireWeapon)', () => {
  // Équipage CONFORME au RAW (AA 79 l.5) : les servants comptés possèdent la Projectiles du Groupe (baliste =
  // Arbalète) — la seule variable testée ici est leur PRÉSENCE physique (vivant/à terre), pas la compétence.
  const arb = () => [{ id: 'projectiles', spec: 'arbalete', characteristic: 'capacite-de-tir', advances: 0 }] as never;

  it('baliste (Indice 2) servie en sous-effectif → recharge ×2 + Arme d’équipe retirée (firedWeapon ⊃ crewedFireWeapon)', () => {
    const poste = mkPoste('baliste', ['chef', 's1']); // baliste : arme-d-equipe Indice 2, Recharge 3, Dégâts 12
    const chef = mkGunner('chef', 'groupe', { x: 5, y: 5 });
    chef.skills = arb();
    const all = [mkEmplacement(poste), chef, mkCrewman('s1', false), mkEnemy('cible', 12, 5)]; // s1 à terre → présent 1, déficit 1
    applyShipPostes(all);
    const w = firedWeapon(findTrappingById, banc.getState().scene, chef, all[3], poste.item.uid, all);
    expect(w.reload).toBe(6); // Recharge 3 ×2 (sous-effectif)
    expect(hasQuality(w, 'arme-d-equipe')).toBe(false); // équipage RÉEL résolu → retirée
  });

  it('effectif COMPLET (2/2) → arme nette : recharge normale, Arme d’équipe retirée (pas de double)', () => {
    const poste = mkPoste('baliste', ['chef', 's1']);
    const chef = mkGunner('chef', 'groupe', { x: 5, y: 5 });
    chef.skills = arb();
    const s1 = mkCrewman('s1');
    s1.skills = arb();
    const all = [mkEmplacement(poste), chef, s1, mkEnemy('cible', 12, 5)];
    applyShipPostes(all);
    const w = firedWeapon(findTrappingById, banc.getState().scene, chef, all[3], poste.item.uid, all);
    expect(w.reload).toBe(3); // effectif complet (présent 2 ≥ Indice 2) → pas de ×2
  });

  it('Indice 3 (mortier) servi par le chef SEUL → Imprécise ajoutée (escalade de crewedFireWeapon, déficit ≥ 2)', () => {
    // crewedFireWeapon est la SOURCE UNIQUE de la dégradation (réutilisée par firedWeapon) — éprouvée sur
    // l'arme dérivée du poste (le mortier n'a PAS le Défaut Imprécise de base → la pénalité l'AJOUTE).
    const chef = mkGunner('chef', 'groupe', { x: 5, y: 5 });
    const w0 = mannedPosteWeapon(chef, { ...hydratePoste({ engin: { id: 'mortier' } }, idsDeTest('it')), crewIds: ['chef'] })!;
    const w = crewedFireWeapon(w0, 1); // présent 1, Indice 3 → déficit 2
    expect(w.reload).toBe(8); // Recharge 4 ×2
    expect(w.qualities.some((q) => q.id === 'imprecise')).toBe(true); // Défaut AJOUTÉ par le sous-effectif
  });
});

// (D) RECHARGE — le chef d'une pièce AU SOL la recharge à SON Tour, de son Action, comme une arme portée (LDB 62 l.333 ;
//     LDB 13 l.106, arbitrage #3595 du 2026-11-07), soutenu par un servant adjacent (MDG 58 l.27).
describe('(D) Recharge — Test étendu du chef rechargeant l’emplacement au sol (rechargerLArme, étape `recharge`)', () => {
  const setup = (order = ['chef', 'emplacement', 's1']) => {
    const poste = { ...hydratePoste({ engin: { id: 'baliste' }, munitions: { 'carreau-de-baliste': 4 }, loaded: false, reloadProgress: 2 }, idsDeTest('it')), crewIds: [] };
    const { item } = poste;
    const chef = mkGunner('chef', 'groupe', { x: 5, y: 6 }, 80);
    chef.skills = [{ id: 'projectiles', spec: 'arbalete', characteristic: 'capacite-de-tir', advances: 20 }] as never;
    const s1 = mkGunner('s1', 'neutre', { x: 6, y: 6 }, 40);
    s1.skills = [{ id: 'projectiles', spec: 'arbalete', characteristic: 'capacite-de-tir', advances: 10 }] as never;
    const emplacement = mkEmplacement(poste);
    const all = [emplacement, chef, s1];
    serveAtPoste(PASSE, chef, poste, all); // chef : l'arme de la pièce
    serveAtPoste(PASSE, s1, poste, all); // renfort
    banc.setState({
      battle: { combatants: all, order, turn: 0, round: 1, acted: false, log: [], crewActed: {} } as never,
      party: [chef], facing: {}, scene: null as never,
    });
    return { item, poste };
  };

  it('ouvre l’étape de recharge sur le CHEF, cible = Recharge (effectif complet → pas de ×2), Soutien du renfort retenu', () => {
    const { item } = setup();
    banc.getState().rechargerLArme(item.uid);
    const e = etapeDuGenre(banc.getState, 'recharge')!;
    expect(e.actorId).toBe('chef');
    expect(e.extendedDrTarget).toBe(3); // Recharge 3, équipage complet (chef + s1 ≥ Indice 2) → pas doublée
    banc.getState().jetRegler('cascade', 'participants', ['chef', 's1'], e.id);
    expect(etapeDuGenre(banc.getState, 'recharge')!.support?.ids).toEqual(['s1']); // MDG 58 l.27
  });

  it('réussite suffisante → la PIÈCE est rechargée, et l’Action du chef est prise (LDB 13 l.106, arbitrage #3595)', () => {
    seedBattleRng(1); // CT 80 → réussite, DR ≥ 1 → 2 + DR ≥ 3 → rechargée
    const { item, poste } = setup();
    banc.getState().rechargerLArme(item.uid);
    banc.getState().jetLancer('cascade');
    banc.getState().jetValider('cascade');
    expect(poste.loaded).toBe(true);
    expect(poste.reloadProgress).toBe(0);
    expect(banc.getState().battle!.acted).toBe(true);
  });

  it('au Tour de l’emplacement, son chef qui a un Tour propre ne recharge pas : il le fera au sien', () => {
    const { item } = setup(['emplacement', 'chef', 's1']);
    banc.getState().rechargerLArme(item.uid);
    expect(banc.getState().pendingCascade).toBeNull();
  });
});

// (E) AoE — un engin à munition Explosion (mortier + bombe) touche un GROUPE d'ennemis serrés : branche TERRE de
//     `resolveWeaponArea` (rayon métrique à l'échelle 2 m/case), réutilisée sans chemin naval.
describe('(E) AoE — mortier + bombe explosion frappe un groupe au sol (branche terre de resolveWeaponArea)', () => {
  it('toutes les cibles dans le rayon Indice subissent DR+Dégâts ; hors rayon = épargné', () => {
    seedBattleRng(7);
    const chef = mkGunner('chef', 'groupe', { x: 0, y: 0 });
    const mortier = mannedPosteWeapon(chef, { ...hydratePoste({ engin: { id: 'mortier' } }, idsDeTest('it')), crewIds: ['chef'] })!;
    const bomb = itemFromTrappingById('bombe-de-mortier', idsDeTest)!; // Explosion Indice 5, Dégâts 12
    const w: Weapon = weaponWithAmmo(mortier, bomb); // arme effective : la qualité a-explosion est fusionnée
    expect(w.qualities.some((q) => q.id === 'a-explosion')).toBe(true);

    const cible = mkEnemy('cible', 10, 0, 0, 50);
    const a = mkEnemy('a', 11, 0, 0, 50); // 1 case ≤ rayon (ceil(5/2)=3 cases)
    const b = mkEnemy('b', 12, 0, 0, 50); // 2 cases ≤ rayon
    const far = mkEnemy('far', 14, 0, 0, 50); // 4 cases > rayon
    const combatants = [chef, cible, a, b, far];
    banc.setState({ battle: { combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, log: [], zones: [] } as never, scene: groundScene() as never, party: [], facing: {} });
    const get = () => banc.getState();
    const set = ((p: never) => banc.setState(p)) as never;
    const hit: AreaHit = { passe: PASSE, attacker: chef, primaryTarget: cible, weapon: w, damage: 12, jet: { roll: 31, critical: false }, issue: issueDeMarge(0), location: 'corps', distanceTiles: 10 };

    const wa = a.wounds.current, wb = b.wounds.current, wf = far.wounds.current;
    const { lines } = resolveWeaponArea(get, set, hit, areaTargets(null, combatants, 2));
    expect(lines.length).toBeGreaterThan(0);
    expect(a.wounds.current).toBeLessThan(wa); // touché par le souffle
    expect(b.wounds.current).toBeLessThan(wb); // touché par le souffle
    expect(far.wounds.current).toBe(wf); // hors rayon → indemne
  });
});

// (F) ARC — la garde d'arc de `firedAttackBlock` au sol : SANS `side` → omni ; AVEC `side` → relative à
//     l'orientation-monde DU CHEF (pas d'une coque). C'est le test du fallback orienté-monde.
describe('(F) Arc — emplacement au sol : omni sans side, sinon arc relatif au facing du CHEF', () => {
  const groundGunner = (side?: FireArc, facing = 'N') => {
    const poste: ShipPoste = {
      item: {
        uid: 'piece', label: 'Artillerie de banc', kind: 'distance', subType: 'armes-de-siege', weaponGroup: 'catapulte',
        range: 30, damage: { plusBF: false, flat: 14 }, qualities: [{ id: 'recharge', value: 4 }],
        enc: 0, equipped: false,
      },
      crewIds: ['g'],
      ammo: [{
        uid: 'projectile', label: 'Projectile de banc', kind: 'ammo', subType: 'munition-de-siege',
        qty: 1, qualities: [], enc: 0, equipped: false,
      }],
      ...(side ? { side } : {}),
    };
    const gunner = mkGunner('g', 'groupe', { x: 5, y: 5 });
    gunner.skills = [{ id: 'projectiles', spec: 'catapulte', characteristic: 'capacite-de-tir', advances: 0 }];
    const east = mkEnemy('east', 9, 5);
    const west = mkEnemy('west', 1, 5);
    const combatants = [mkEmplacement(poste), gunner, east, west];
    applyShipPostes(combatants);
    expect(poste.loadedAmmoUid).toBe('projectile');
    return { get: mkGet(groundScene(), combatants, { g: facing }), gunner, uid: poste.item.uid, east, west };
  };

  it('SANS `side` → tir omni : la cible est valide dans N’IMPORTE quelle direction', () => {
    const { get, gunner, uid, east, west } = groundGunner();
    expect(firedAttackBlock(get, gunner, east, uid)).toBeNull();
    expect(firedAttackBlock(get, gunner, west, uid)).toBeNull();
  });

  it('AVEC `side` (tribord) → l’arc suit le facing du CHEF : cible hors arc bloquée (motif `tirHorsArc`)', () => {
    const { get, gunner, uid, east, west } = groundGunner('tribord');
    expect(firedAttackBlock(get, gunner, east, uid)).toBeNull();
    expect(firedAttackBlock(get, gunner, west, uid)).toMatchObject({ motif: 'tirHorsArc' });
  });

  it('pivoter le CHEF au Sud inverse l’arc (preuve qu’il suit le chef, pas une coque)', () => {
    const { get, gunner, uid, east, west } = groundGunner('tribord', 'S');
    expect(firedAttackBlock(get, gunner, east, uid)).toMatchObject({ motif: 'tirHorsArc' });
    expect(firedAttackBlock(get, gunner, west, uid)).toBeNull();
  });
});

describe('chef d’une pièce : la Compétence du Groupe d’armes, la baliste exceptée (MDG 57 l.9-11 ; LDB 62 l.178, l.333)', () => {
  const cat = catalogueDuProcessus();
  const heros = (id: string, spec?: string): Combatant => Object.assign(mkGunner(id, 'groupe', { x: 5, y: 5 }),
    { skills: spec ? [{ id: 'projectiles', spec, characteristic: 'capacite-de-tir', advances: 0 }] : [] });
  const service = (engin: string, equipage: Combatant[]) => {
    const affut = mkEmplacement({ ...mkPoste(engin, equipage.map((c) => c.id)), loaded: false });
    applyShipPostes([affut, ...equipage], cat);
    return { affut, poste: affut.postes![0], tous: [affut, ...equipage] };
  };
  const recharge = (c: Combatant, tous: Combatant[]) =>
    rechargeDuTour(findTrappingById, c, { combatants: tous, order: tous.map((x) => x.id) }, groundScene(), c.mannedPoste?.item.uid, cat);

  it.each([['pierrier', undefined, false], ['pierrier', 'arc', false], ['pierrier', 'poudre-noire', true], ['pierrier', 'ingenierie', true], ['baliste', undefined, true]] as const)(
    '%s, Projectiles (%s) : se recharge %s', (engin, spec, permis) => {
      const c = heros('servant', spec);
      const { poste, tous } = service(engin, [c]);
      const munition = garanti(findTrappingById(garanti(poste.item.defaultAmmo, engin, 'munition')), engin, 'munition au catalogue');
      poste.ammo = [{ uid: 'projectile', trappingId: munition.id, label: munition.label, kind: 'ammo', subType: munition.subType?.id, qty: 4, qualities: [], enc: 0, equipped: false }];
      expect(!!recharge(c, tous)).toBe(permis);
      expect(tirInterdit(c, c.weapons[0], cat)).toBe(!permis);
    });

  it('le chef est le servant qui sait la servir ; à son départ, le suivant qui sait', () => {
    const [ignorant, premier, autre, second] = [heros('ignorant'), heros('premier', 'poudre-noire'), heros('autre'), heros('second', 'ingenierie')];
    const { poste, tous } = service('pierrier', [ignorant, premier, autre, second]);
    expect(poste.crewIds).toEqual(['premier', 'ignorant', 'autre', 'second']);
    leaveChef(premier, poste, tous, cat);
    expect(poste.crewIds).toEqual(['second', 'ignorant', 'autre']);
  });

  it('qui sait la servir prend la tête à qui ne sait pas, jamais à qui sait', () => {
    const [ignorant, premier, second] = [heros('ignorant'), heros('premier', 'poudre-noire'), heros('second', 'poudre-noire')];
    const { poste, tous } = service('pierrier', [ignorant]);
    tous.push(premier, second);
    serveAtPoste(PASSE, premier, poste, tous, cat);
    serveAtPoste(PASSE, second, poste, tous, cat);
    expect([poste.crewIds, ...[ignorant, premier].map((c) => c.weapons.some((w) => w.uid === poste.item.uid))]).toEqual([['premier', 'ignorant', 'second'], false, true]);
  });
});
