import { issueDeMarge } from '../engine/issueDeTest';
import { catalogueDuDuel } from './elanDuDuel.testkit';
import { composer } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { makeRNG } from '../engine/dice';
import { qualiteDeFixture } from '../engine/bouclierDuCrb.testkit';
import { hasCondition } from '../engine/conditions';
import { isOutOfAction } from '../engine/poseDesEtats';
import { applyAttackResult } from './combat/toucheDuCoup';
import { jouerLesTirsDeBordee } from './combat/suiteDuCoup';
import { battleAreaTargets } from './combat/critique';
import { draineEtapes } from './cascade.testkit';
import type { AttackResult } from '../engine/modeDeCombat';
import { TOUCHE_DE_TEST } from '../engine/journal.testkit';
import { elanFixe } from '../engine/elan.testkit';
import { deFixe, desEnSuite } from '../engine/dice.testkit';
import { rollTest } from '../engine/tests';
import { JET_DE_TEST, verdictFixe, drFixe } from '../engine/tests.testkit';
import { describe, it, expect, beforeEach } from 'vitest';
import { resolveWeaponArea, areaTargets, blastRadiusTiles, type AreaHit } from './combatArea';
import { resolveQualities } from '../engine/qualities/dispatch';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { poserBattleRng, seedBattleRng } from './battleRng';
import { draineCascade } from './cascade.testkit';
import type { Combatant, Weapon } from '../engine/types';
import { campOf } from '../engine/relations';
import { nomDe } from '../engine/nom';
import type { TriggeredEffect } from '../engine/flowCore';
import { blessuresSurLeProfil, blessuresDeBase, FICHE_DE_TEST } from '../engine/combattantDeTest.testkit';
import { PASSE } from './laissezPasser.testkit';
import { poserLesBlessures } from '../engine/characteristics';

const EXPLOSION = 'explosion-de-test';
const TIR_DE_ZONE = 'tir-de-zone-de-test';
const qualites = [
  qualiteDeFixture(EXPLOSION, { explosion: 'radius' }, { capabilities: { explosion: 'diameter', sansOpposition: true }, passive: [{ op: 'weaponDamageMod', sansDR: true }] }),
  qualiteDeFixture(TIR_DE_ZONE, { areaFire: true }),
];
const cat4e = catalogueDuDuel({ coeur: '4e', regles: {} }, { qualities: qualites });
const cat5e = catalogueDuDuel({ coeur: '5e', regles: {} }, { qualities: qualites });
let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc({ catalogue: cat4e }); });

/**
 * Résolveur d'aire UNIQUE (Tir de zone / Explosion) — tests déterministes (RNG seedé). On monte un `battle`
 * réel sur le banc du noyau (le helper lit `get()` pour les triggers onHit) et on appelle `resolveWeaponArea`
 * directement avec la stratégie de cibles voulue (terre = rayon métrique / mer = équipage exposé).
 */

// ── Fabriques minimales ────────────────────────────────────────────────────────────────────────────────
const foe = (id: string, x: number, y: number, wounds = 20, E = 30): Combatant =>
  (blessuresSurLeProfil({ id, name: id, camp: 'ennemis', pos: { x, y }, wounds: blessuresDeBase(wounds), advantage: elanFixe(0),
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: E, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 }, conditions: [], traits: [], talents: [], skills: [], weapons: [] })) as unknown as Combatant;

const shooter = (id = 'tireur', x = 0, y = 0): Combatant =>
  ({ ...foe(id, x, y), camp: 'groupe' }) as Combatant;

/** Arme à distance porteuse de qualités/effets — `qualities` lus par `resolveQualities`, `onHitEffects` par `fireTriggers`. */
const rangedWeapon = (qualities: { id: string; value?: number }[], range = 60, flat = 12, onHitEffects?: TriggeredEffect[]): Weapon =>
  ({ name: 'Arme', type: 'distance', range, damage: { flat, plusBF: false }, qualities, ...(onHitEffects ? { onHitEffects } : {}) }) as unknown as Weapon;

/** Scène minimale VALIDE (grille 40×40 d'herbe) — `losClear`/LoS lus par `fireTriggers` exigent `dimensions`+`layers`. */
const miniScene = (metresPerTile: number) =>
  ({ id: 's', name: 's', dimensions: { w: 40, h: 40 }, metresPerTile, ambiance: 'jour',
    layers: [{ z: 0, tiles: Array.from({ length: 40 * 40 }, () => 'herbe') }], entities: [], dialogues: [], triggers: [], encounters: [] });

/** Monte un battle minimal sur le banc et renvoie un `(get, set)` pointant dessus. */
function mountBattle(combatants: Combatant[], metresPerTile = 2) {
  seedBattleRng(7);
  banc.setState({
    battle: { combatants, order: combatants.map((c) => c.id), turn: 0, round: 1, acted: false, log: [], zones: [] } as never,
    scene: miniScene(metresPerTile) as never,
    party: [], facing: {},
  });
  const get = () => banc.getState();
  const set: Parameters<typeof resolveWeaponArea>[1] = (p) => banc.setState(p as never);
  return { get, set };
}

const mkHit = (attacker: Combatant, primaryTarget: Combatant, weapon: Weapon, damage: number, distanceTiles: number): AreaHit =>
  ({ passe: PASSE, attacker, primaryTarget, weapon, damage, jet: { roll: 31, critical: false }, issue: issueDeMarge(0), location: 'corps', distanceTiles });

describe('le catalogue de la partie sur un banc 4e (LDB 62 l.252 ; CRB 038 l.96-98)', () => {
  it.each([false, true])('à zéro exact le figurant secondaire subit la Mort Subite du CRB, décès choisi %s', (deces) => {
    const explosion = 'explosion-du-crb-de-test';
    const catalogue = catalogueDuDuel({ coeur: '5e', regles: { 'combat-mort-subite-deces': deces } },
      { qualities: [qualiteDeFixture(explosion, { explosion: 'radius' })] });
    const atk = shooter();
    const cible = foe('cible', 4, 0);
    const proche = foe('voisin', 5, 0, 3);
    proche.porteurDeFiche = FICHE_DE_TEST;
    const { get, set } = mountBattle([atk, cible, proche]);
    const partie = () => ({ ...get(), catalogue });
    const hit = mkHit(atk, cible, rangedWeapon([{ id: explosion, value: 2 }]), 6, 4);
    resolveWeaponArea(partie, set, hit, battleAreaTargets(partie));
    expect([proche.wounds.current, proche.misHorsDeCombatPar, !!proche.dead]).toEqual([0, atk.id, deces]);
    expect(hasCondition(proche, 'inconscient', catalogue)).toBe(!deces);
    expect(hasCondition(proche, 'a-terre', catalogue)).toBe(false);
  });

  it('un figurant à zéro sorti par Aux Armes ne figure plus parmi les cibles secondaires (AA 45 l.43-45)', () => {
    const catalogue = composer({ ...AUX_ARMES_DE_TEST, 'reglesOptionnelles.json': REGLES_DES_FLUX },
      { coeur: '5e', regles: { 'combat-aa-blessures': 'aa' } });
    const atk = shooter();
    const cible = foe('cible', 4, 0);
    const sorti = foe('sorti', 5, 0);
    sorti.porteurDeFiche = FICHE_DE_TEST;
    poserLesBlessures(sorti, { ...sorti.wounds, current: 0 });
    const actif = foe('actif', 5, 1);
    const { get } = mountBattle([atk, cible, sorti, actif]);
    const partie = () => ({ ...get(), catalogue });
    const hit = mkHit(atk, cible, rangedWeapon([{ id: EXPLOSION, value: 2 }]), 6, 4);
    expect(battleAreaTargets(partie)(resolveQualities(hit.weapon, catalogue)[0]!)(hit, catalogue).map((c) => c.id)).toEqual([actif.id]);
  });
});

// ── Tir de zone (Aux Armes p.89 / MDG 58) ─────────────────────────────────────────────────────────────
describe('resolveWeaponArea — Tir de zone (bandes RAW)', () => {
  it('Bout portant → la seule cible du tir, dont la touche porte déjà l’Indice : l’aire ne lui ôte rien et ne prend aucun voisin', () => {
    const atk = shooter('tireur', 0, 0);
    const tgt = foe('cible', 0, 0, 20, 30);
    const voisin = foe('voisin', 1, 0);
    const { get, set } = mountBattle([atk, tgt, voisin], 2);
    const { lines } = resolveWeaponArea(get, set, mkHit(atk, tgt, rangedWeapon([{ id: TIR_DE_ZONE, value: 5 }], 60, 12), 12, 0), areaTargets(null, [atk, tgt, voisin], 2));
    expect([tgt.wounds.current, voisin.wounds.current, lines]).toEqual([20, voisin.wounds.max, []]);
  });

  it('Courte-Longue → cible + Indice plus proches, dans Indice mètres (échelle 2 m/case)', () => {
    const atk = shooter('tireur', 0, 0);
    const tgt = foe('cible', 10, 0); // 10 cases → Moyenne (20 m ≤ 60)
    const a = foe('a', 11, 0); // 1 case de la cible (rayon Indice 3 m → 1 case) → DANS la gerbe
    const b = foe('b', 13, 0); // 3 cases > 1 case de rayon → HORS de la gerbe
    const { get, set } = mountBattle([atk, tgt, a, b], 2);
    const w = rangedWeapon([{ id: TIR_DE_ZONE, value: 3 }], 60, 12);
    const wa = a.wounds.current, wb = b.wounds.current;
    resolveWeaponArea(get, set, mkHit(atk, tgt, w, 12, 10), areaTargets(null, [atk, tgt, a, b], 2));
    expect(a.wounds.current).toBeLessThan(wa); // a (1 case) pris dans la gerbe
    expect(b.wounds.current).toBe(wb); // b (3 cases > rayon) hors de la gerbe, indemne
  });

  it.each([['sur une cible, les Dégâts de la touche, déjà réduits par l’arme', true, 14], ['sur une case, −Indice', false, 11]] as const)('Extrême → %s (AA 49 l.19)', (_n, surCible, attendu) => {
    const atk = shooter('tireur', 0, 0);
    const tgt = foe('cible', 28, 0); // 56 m ≤ 60 (×3) → Extrême
    const sec = foe('sec', 29, 0, 50, 0); // BE 0 → lit le Dégât brut
    const { get, set } = mountBattle([atk, tgt, sec], 2);
    const { primaryTarget, ...hit } = mkHit(atk, tgt, rangedWeapon([{ id: TIR_DE_ZONE, value: 3 }], 20, 14), 14, 28);
    resolveWeaponArea(get, set, { ...hit, ...(surCible ? { primaryTarget } : { center: tgt.pos! }) }, areaTargets(null, [atk, tgt, sec], 2));
    expect(50 - sec.wounds.current).toBe(attendu);
  });

  it('Courte-Longue → seules les créatures VISIBLES du tireur sont prises (AA 49 l.17 ; MDG 58 l.36)', () => {
    const atk = shooter('tireur', 0, 10);
    const tgt = foe('cible', 10, 10);
    const vu = foe('vu', 10, 8); // 2 cases de la cible, ligne dégagée
    const cache = foe('cache', 10, 12); // 2 cases de la cible, derrière la fumée
    const { get, set } = mountBattle([atk, tgt, vu, cache], 2);
    banc.setState({ battle: { ...get().battle!, zones: [{ label: 'Fumée', tiles: [{ x: 4, y: 11 }, { x: 5, y: 11 }, { x: 6, y: 11 }, { x: 4, y: 12 }, { x: 5, y: 12 }, { x: 6, y: 12 }], duration: { scale: 'rounds', left: 2 }, blocksLoS: true }] } as never });
    const w = rangedWeapon([{ id: TIR_DE_ZONE, value: 5 }], 60, 12); // Indice 5 : rayon 2 cases, jusqu'à 5 créatures
    const wv = vu.wounds.current, wc = cache.wounds.current;
    resolveWeaponArea(get, set, mkHit(atk, tgt, w, 12, 10), areaTargets(null, [atk, tgt, vu, cache], 2));
    expect(vu.wounds.current).toBeLessThan(wv);
    expect(cache.wounds.current).toBe(wc);
  });
});

// ── Explosion (LDB 62 l.252) ────────────────────────────────────────────────────────────────────────────────
describe('resolveWeaponArea — Explosion (rayon Indice m, États propagés)', () => {
  it('toutes les cibles à ≤ Indice mètres subissent DR+Dégâts ; hors rayon = épargné', () => {
    const atk = shooter('tireur', 0, 0);
    const tgt = foe('cible', 10, 0);
    const near = foe('near', 11, 0, 50, 0); // 1 case = 2 m ≤ Indice 4 m
    const far = foe('far', 13, 0, 50, 0); // 3 cases = 6 m > 4 m
    const { get, set } = mountBattle([atk, tgt, near, far], 2);
    const w = rangedWeapon([{ id: EXPLOSION, value: 4 }], 60, 14);
    const wnear = near.wounds.current, wfar = far.wounds.current;
    const { lines } = resolveWeaponArea(get, set, mkHit(atk, tgt, w, 14, 10), areaTargets(null, [atk, tgt, near, far], 2));
    expect(near.wounds.current).toBe(wnear - 14); // DR+Dégâts (brut, BE 0)
    expect(lines, 'la victime du souffle dite par son seul fait, à la source de l’Explosion, sans atténuation déclarée').toEqual([
      { sorte: 'fait', fait: { genre: 'blessures', cible: near.id, camp: campOf(near), valeur: -14 }, nom: nomDe(near), source: { entite: { kind: 'qualite', id: EXPLOSION } } },
    ]);
    expect(far.wounds.current).toBe(wfar); // hors rayon
  });

  it('propage les ÉTATS infligés par l’arme (onHit → condition) sur les cibles du souffle', () => {
    const atk = shooter('tireur', 0, 0);
    const tgt = foe('cible', 4, 0);
    const near = foe('near', 5, 0, 50, 0);
    const { get, set } = mountBattle([atk, tgt, near], 2);
    // Atout Explosion + effet onHit générique posant l'État « en-flammes » (chemin GÉNÉRIQUE, pas bespoke).
    const onHit: TriggeredEffect[] = [{ trigger: 'onHit', on: 'victime', flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'en-flammes' }, value: 1 }] } } } as never];
    const w = rangedWeapon([{ id: EXPLOSION, value: 4 }], 60, 14, onHit);
    resolveWeaponArea(get, set, mkHit(atk, tgt, w, 14, 4), areaTargets(null, [atk, tgt, near], 2));
    expect((near.conditions ?? []).some((c) => c.id === 'en-flammes')).toBe(true); // État propagé au secondaire
  });

  it('échelle 10 m/case : un rayon Indice 4 m ne couvre que la case de la cible, la case adjacente (10 m) est épargnée', () => {
    const atk = shooter('tireur', 0, 0);
    const tgt = foe('cible', 5, 0);
    const meme = foe('meme', 5, 0, 50, 0);
    const adj = foe('adj', 6, 0, 50, 0);
    const { get, set } = mountBattle([atk, tgt, meme, adj], 10);
    const w = rangedWeapon([{ id: EXPLOSION, value: 4 }], 200, 14);
    const avant = { meme: meme.wounds.current, adj: adj.wounds.current };
    resolveWeaponArea(get, set, mkHit(atk, tgt, w, 14, 5), areaTargets(null, [atk, tgt, meme, adj], 10));
    expect({ meme: avant.meme - meme.wounds.current, adj: avant.adj - adj.wounds.current }).toEqual({ meme: 14, adj: 0 });
  });
});

// ── L'aire touche tout individu, la primaire hors des secondaires (LDB 62 l.252 ; CRB 086 l.212 ; AA 49 l.17) ──
describe('resolveWeaponArea — l’aire de l’Explosion et du Tir de zone, sous chaque cœur', () => {
  /** Rayon en cases de la qualité d'aire seule de `w` sous `catalogue`, à 2 m/case. */
  const rayon = (w: Weapon, catalogue: typeof cat4e): number => blastRadiusTiles(resolveQualities(w, catalogue)[0]!, 2);
  it('4e : l’Indice est un rayon (3, 5, 15 m → 1, 2, 7 cases) ; 5e : la cote est un diamètre (3, 4, 5 yards → 0, 1, 1 case)', () => {
    const par = (coeur: typeof cat4e, indices: number[]) => indices.map((value) => rayon(rangedWeapon([{ id: EXPLOSION, value }]), coeur));
    expect({ '4e': par(cat4e, [3, 5, 15]), '5e': par(cat5e, [3, 4, 5]) }).toEqual({ '4e': [1, 2, 7], '5e': [0, 1, 1] });
  });
  for (const [coeur, catalogue] of [['4e', cat4e], ['5e', cat5e]] as const) {
    it(`${coeur} : l’Explosion touche l’allié de l’attaquant dans l’aire ; la primaire n’est pas frappée une seconde fois`, () => {
      const atk = shooter('tireur', 0, 0);
      const tgt = foe('cible', 10, 0, 50, 0);
      const allie = { ...foe('allie', 11, 0, 50, 0), camp: 'groupe' } as Combatant;
      const { get, set } = mountBattle([atk, tgt, allie], 2);
      const partie = () => ({ ...get(), catalogue });
      const avant = { cible: tgt.wounds.current, allie: allie.wounds.current };
      resolveWeaponArea(partie, set, mkHit(atk, tgt, rangedWeapon([{ id: EXPLOSION, value: 4 }], 60, 9), 9, 10), areaTargets(null, [atk, tgt, allie], 2));
      expect({ cible: avant.cible - tgt.wounds.current, allie: avant.allie - allie.wounds.current }).toEqual({ cible: 0, allie: 9 });
    });
  }
  it('le Tir de zone prend les plus proches, de tout camp', () => {
    const atk = shooter('tireur', 0, 0);
    const tgt = foe('cible', 10, 0);
    const allie = { ...foe('allie', 11, 0, 50, 0), camp: 'groupe' } as Combatant;
    const { get, set } = mountBattle([atk, tgt, allie], 2);
    const avant = allie.wounds.current;
    resolveWeaponArea(get, set, mkHit(atk, tgt, rangedWeapon([{ id: TIR_DE_ZONE, value: 3 }], 60, 12), 12, 10), areaTargets(null, [atk, tgt, allie], 2));
    expect(avant - allie.wounds.current).toBe(12);
  });
});

// ── z-blindness (#798) : un autre étage à même (x,y) N'est PAS dans le souffle ───────────────────────────
describe('resolveWeaponArea — Explosion, z-blindness (#798)', () => {
  it("une cible sur un autre étage à MÊME (x,y), dans le rayon horizontal, est épargnée", () => {
    const atk = shooter('tireur', 0, 0);
    const tgt = foe('cible', 10, 0);
    tgt.pos = { ...tgt.pos!, z: 0 };
    const near = foe('near', 11, 0, 50, 0); // 1 case = 2 m ≤ Indice 4 m, MÊME étage → touché
    const ghost = foe('ghost', 11, 0, 50, 0); // même (x,y) que `near`, étage 1 → PAS touché
    ghost.pos = { ...ghost.pos!, z: 1 };
    const { get, set } = mountBattle([atk, tgt, near, ghost], 2);
    const w = rangedWeapon([{ id: EXPLOSION, value: 4 }], 60, 14);
    const wnear = near.wounds.current, wghost = ghost.wounds.current;
    resolveWeaponArea(get, set, mkHit(atk, tgt, w, 14, 10), areaTargets(null, [atk, tgt, near, ghost], 2));
    expect(near.wounds.current).toBe(wnear - 14); // même étage que la primaire : touché
    expect(ghost.wounds.current).toBe(wghost); // autre étage, même (x,y) : hors de l'aire (non touché)
  });
});

// ── Branche NAVALE : cible = navire → équipage exposé (composition MDG 59-70 × ch.12) ──────────────────────
describe('resolveWeaponArea — cible NAVIRE → équipage exposé (Éclats-like)', () => {
  const ship = (id: string): Combatant =>
    (blessuresSurLeProfil({ id, name: id, camp: 'ennemis', bodyShape: 'vehicule', pos: { x: 9, y: 5 }, crewIds: ['m1', 'm2', 'm3'],
      wounds: blessuresDeBase(50), advantage: elanFixe(0), characteristics: { 'capacite-de-combat': 0, 'capacite-de-tir': 0, force: 0, endurance: 0, initiative: 0, agilite: 0, dexterite: 0, intelligence: 0, 'force-mentale': 0, sociabilite: 0 },
      armour: { corps: 0 }, conditions: [], traits: [], talents: [], skills: [], weapons: [] })) as unknown as Combatant;

  it('Tir de zone → jusqu’à Indice marins exposés (pas le rayon métrique, dégénéré à 10 m/case)', () => {
    const atk = shooter('ship-tireur', 5, 5);
    const hull = ship('hull');
    const m1 = foe('m1', 9, 5, 8, 0), m2 = foe('m2', 9, 5, 8, 0), m3 = foe('m3', 9, 5, 8, 0);
    const crew = [m1, m2, m3];
    const { get, set } = mountBattle([atk, hull, ...crew], 10);
    const w = rangedWeapon([{ id: TIR_DE_ZONE, value: 2 }], 200, 12);
    // distance 15 cases → 30 m ≤ 100 (200/2) = Courte (≠ Bout portant) → la bande à cibles secondaires.
    resolveWeaponArea(get, set, mkHit(atk, hull, w, 12, 15), areaTargets(null, [atk, hull, ...crew], 10, () => crew));
    draineCascade(get);
    const touched = crew.filter((m) => m.wounds.current < 8).length;
    expect(touched).toBe(2); // EXACTEMENT Indice (2) marins balayés
  });

  it('Explosion → TOUT l’équipage exposé est touché', () => {
    const atk = shooter('ship-tireur', 5, 5);
    const hull = ship('hull');
    const m1 = foe('m1', 9, 5, 8, 0), m2 = foe('m2', 9, 5, 8, 0), m3 = foe('m3', 9, 5, 8, 0);
    const crew = [m1, m2, m3];
    const { get, set } = mountBattle([atk, hull, ...crew], 10);
    const w = rangedWeapon([{ id: EXPLOSION, value: 5 }], 200, 12);
    resolveWeaponArea(get, set, mkHit(atk, hull, w, 12, 4), areaTargets(null, [atk, hull, ...crew], 10, () => crew));
    draineCascade(get);
    expect(crew.every((m) => m.wounds.current < 8)).toBe(true); // tous les marins exposés touchés
  });
});

// ── Non-régression : munition simple → aucune cible secondaire ─────────────────────────────────────────────
describe('l’aire d’un tir qui abat sa cible (LDB 62 l.252 ; AA 49 l.17)', () => {
  const touche = (o: Partial<AttackResult> = {}): AttackResult =>
    ({ hit: true, attackerRoll: 31, netSL: 1, location: 'corps', damage: 12, woundsLost: 9, critical: false, advantageTo: 'attaquant', defenderDefeated: false, issue: TOUCHE_DE_TEST, ...o });
  /** Le tireur, sa cible à une Blessure de la fin, un voisin à une case d'elle et un combattant hors de l'aire. */
  function devantLaCible() {
    const [atk, cible, voisin, loin] = [shooter(), foe('cible', 10, 0, 1), foe('voisin', 11, 0), foe('loin', 20, 0)];
    cible.porteurDeFiche = FICHE_DE_TEST;
    return { atk, cible, voisin, loin, ...mountBattle([atk, cible, voisin, loin]) };
  }

  it.each([
    ['Explosion, la cible à 0 Blessure', EXPLOSION, {}], ['Tir de zone, la cible à 0 Blessure', TIR_DE_ZONE, {}], ['Explosion, la cible tuée d’office (CRB 036 l.185)', EXPLOSION, { autoKill: true }],
  ] as const)('%s : le voisin est frappé, au-delà du rayon personne', (_nom, id, o) => {
    const { get, set, atk, cible, voisin, loin } = devantLaCible();
    applyAttackResult(get, set, atk, cible, rangedWeapon([{ id, value: 3 }]), touche(o), { suite: { passe: PASSE } });
    draineEtapes(get, 20);
    expect([isOutOfAction(cible, get().catalogue), voisin.wounds.current, loin.wounds.current]).toEqual([true, 11, 20]);
  });

  it('la bordée : la pièce qui tire après la chute de la cible frappe encore son aire (MDG 73 l.73)', () => {
    const { get, set, atk, cible, voisin } = devantLaCible();
    const issue = { success: verdictFixe(true), sl: drFixe(1) };
    const tir = { tireurId: atk.id, weapon: { ...rangedWeapon([{ id: EXPLOSION, value: 3 }], 60, 8), uid: 'piece' }, issue, de: 31 };
    jouerLesTirsDeBordee(get, set, { passe: PASSE, targetId: cible.id, actedAvant: false, tirs: [tir] });
    draineEtapes(get, 20);
    const apresUne = 20 - voisin.wounds.current;
    expect([isOutOfAction(cible, get().catalogue), apresUne > 0]).toEqual([true, true]);
    jouerLesTirsDeBordee(get, set, { passe: PASSE, targetId: cible.id, actedAvant: false, tirs: [tir] });
    expect(20 - voisin.wounds.current).toBe(2 * apresUne);
  });
});

describe('resolveWeaponArea — munition SANS atout d’aire', () => {
  it('aucune ligne, aucune cible secondaire affectée', () => {
    const atk = shooter('tireur', 0, 0);
    const tgt = foe('cible', 4, 0);
    const near = foe('near', 5, 0, 50, 0);
    const { get, set } = mountBattle([atk, tgt, near], 2);
    const w = rangedWeapon([], 60, 14); // pas d'aire
    const before = near.wounds.current;
    const { lines } = resolveWeaponArea(get, set, mkHit(atk, tgt, w, 14, 4), areaTargets(null, [atk, tgt, near], 2));
    expect(lines).toEqual([]);
    expect(near.wounds.current).toBe(before);
  });
});

describe('resolveWeaponArea — arme en jet (EW 19 l.66)', () => {
  const JET = 'jet-de-test';
  const catalogue = catalogueDuDuel({ coeur: '4e', regles: {} }, { qualities: [qualiteDeFixture(EXPLOSION, { explosion: 'radius' }), qualiteDeFixture(JET, { jet: true })] });
  it('chacun, du tireur à la cible et autour d’elle, oppose son Esquive au même jet', () => {
    const [atk, entre, cible, voisin, loin] = [shooter(), foe('entre', 3, 0), foe('cible', 6, 0), foe('voisin', 7, 0), foe('loin', 3, 2)];
    const { get, set } = mountBattle([atk, entre, cible, voisin, loin]);
    const partie = () => ({ ...get(), catalogue });
    const hit: AreaHit = { ...mkHit(atk, cible, rangedWeapon([{ id: EXPLOSION, value: 2 }, { id: JET }], 40, 6), 0, 6), attaque: { test: rollTest(JET_DE_TEST, 50, 'intermediaire', deFixe(31)), compares: new Set([cible.id]) } };
    poserBattleRng({ ...makeRNG(1), int: desEnSuite([95, 1]).int });
    resolveWeaponArea(partie, set, hit, battleAreaTargets(partie));
    draineCascade(get);
    expect([entre, voisin, cible, loin].map((c) => c.wounds.current < 20)).toEqual([false, true, false, false]);
  });

  it.each([[1, false], [99, true]])('le héros qu’un siège tient jette son Esquive (%i) dans une fenêtre, sa perte différée : %s', (de, blesse) => {
    banc = ouvrirLeBanc({ catalogue });
    const [atk, cible, tenu] = [foe('tireur', 0, 0), foe('cible', 6, 0), shooter('tenu', 7, 0)];
    const { get, set } = mountBattle([atk, cible, tenu]);
    const attaque = { test: rollTest(JET_DE_TEST, 50, 'intermediaire', deFixe(31)), compares: new Set([cible.id]) };
    resolveWeaponArea(get, set, { ...mkHit(atk, cible, rangedWeapon([{ id: EXPLOSION, value: 2 }, { id: JET }], 40, 6), 0, 6), attaque }, battleAreaTargets(get));
    expect(get().pendingCascade?.participants.map((e) => [e.kind, e.actorId])).toEqual([['esquiveDuJet', 'tenu']]);
    const vie = () => get().battle!.combatants.find((c) => c.id === 'tenu')!.wounds.current;
    expect(vie()).toBe(20);
    draineCascade(get, 20, () => de);
    expect(vie() < 20).toBe(blesse);
  });
});
