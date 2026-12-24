/**
 * RÉSOLVEUR D'AIRE des munitions/armes à effet de zone — SOURCE UNIQUE, appelée par la couture du coup
 * (`combatFlow.applyAttackResult`), bordée comprise, et par le pilonnage indirect. Module FEUILLE
 * n'importe RIEN de combatFlow.
 *
 * Lit GÉNÉRIQUEMENT les capacités d'arme (`resolveQualities` → `caps`) — aucun id d'arme ni chemin naval bespoke :
 *  - Tir de zone (`areaFire`), par bande de portée : AA 08 l.89-95 ; MDG 12 l.466-472 ;
 *  - Explosion (`explosion`), les Dégâts de la touche primaire et les États de l'arme par le chemin générique
 *    `onHit` : LDB 62 l.254 ; CRB 086 l.212.
 *
 * SOURCE DES CIBLES SECONDAIRES — DEUX branches dans `areaTargets`, dispatchées sur la NATURE de la cible primaire :
 *  - cible qui n'est pas un navire : le disque de l'aire (`blastRadiusTiles`) autour du centre, à l'échelle de la scène.
 *    EDOC 07 l.332 ;
 *  - cible = navire (`estNavire`) : son ÉQUIPAGE EXPOSÉ (`exposedCrew`, même précédent que les Éclats d'un Critique de
 *    coque), car à l'échelle Mer (10 m/case) le disque n'attraperait personne. MDG 13 l.584 ; MDG 12 l.466-472.
 *
 * APPLIQUE les effets (mute via `loseWounds` + `fireTriggers`) et renvoie les lignes de journal. RNG injecté.
 */
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { JeuAvecCatalogue } from './combatFlow';
import type { Get, Set as SetFn } from './flowTypes';
import type { Combatant, Weapon, HitLocation } from '../engine/types';
import { catalogueDu } from '../engine/catalogueDu';
import { estNavire } from '../engine/coque';
import { woundsFromHit, rangeBandId } from '../engine/combat';
import { reglesIgnorees } from '../engine/combatFeatures/dispatch';
import { sceneMetresPerTile, type Echelle } from '../geometry/grid';
import { paIgnoresParLaTouche, porteeDeTir, type JetPourToucher } from '../engine/items';
import { resolveQualities, type ResolvedQuality } from '../engine/qualities/dispatch';
import { rayonDuDisque } from '../engine/grid';
import type { Scene } from './monde/scene';
import { cibleDegagee, makeLosMemo } from './monde/lineOfSight';
import { loseWounds, isOutOfAction } from '../engine/conditions';
import type { EntreeDuJournal } from '../engine/journal';
import { exposedCrew } from '../engine/shipCritical';
import { combatantsWithinRadius, smokeOf } from './monde/combatGeometry';
import { emitCombatEvent } from './combatEvents';
import type { LaissezPasser } from '../engine/actesReconnus';
import { faitsDeLArmeAdverse, jouerLAgression } from './triggeredEffects';
import { RNG } from '../engine/dice';
import type { Pt } from './monde/path';

/** Un tir à juger ou à résoudre en aire — commun au tir individuel, à la bordée ET au pilonnage
 *  INDIRECT (« viser une case », AA 10 l.169/171 : mortier/catapulte à arc élevé visent un POINT au sol). */
export interface TirEnAire {
  attacker: Combatant;
  /** Cible primaire — celle qui a encaissé la touche directe (tir individuel/bordée), EXCLUE de l'aire.
   *  ABSENTE pour le tir INDIRECT visant une CASE : le centre n'est pas forcément un combattant, l'Explosion
   *  frappe alors tout le rayon (aucune primaire à exclure). */
  primaryTarget?: Combatant;
  /** Arme EFFECTIVE (munition + sous-effectif déjà bakés) — porteuse des Atouts d'aire et des effets `onHit`. */
  weapon: Weapon;
  /** Distance attaquant→cible en CASES (pour la bande de portée). */
  distanceTiles: number;
  /** Point d'impact CHOISI (pilonnage indirect) : l'aire se centre ICI. Absent → centre = `primaryTarget.pos`
   *  (tir direct/bordée — STRICTEMENT inchangé). Présent : l'Explosion frappe tout le rayon autour de la case. */
  center?: Pt;
}

/** Sa touche. */
export interface AreaHit extends TirEnAire {
  /** Ce qui a admis le tir. LDB 40 l.25-31 */
  passe: LaissezPasser;
  /** Dégâts BRUTS du tir (`qualityDamageStep` compris) déjà subis par la cible primaire. */
  damage: number;
  /** Le jet pour toucher, commun à toutes les cibles de l'aire. LDB 62 l.254 ; AA 08 l.93 ; MDG 12 l.471 */
  jet: JetPourToucher;
  /** Localisation de la touche primaire (re-jouée sur les cibles secondaires faute de jet par cible). */
  location: HitLocation;
  /** DR (Degrés de Réussite) du jet de tir — propagé aux effets `onHit` des cibles de zone (`ctx.issue`) pour
   *  les échelles `valuePerSL` (Canon à flammes nain : « 2 + DR En flammes », ADE II 8 l.243). Absent → 0. */
  margin?: number;
}

/**
 * SOURCE des cibles secondaires d'une aire — STRATÉGIE injectée (terrestre vs naval) : renvoie, des plus
 * « proches »/prioritaires aux moins, les cibles candidates EXCLUANT la primaire. `aireDuTirDeZone`
 * applique ensuite le plafond d'Indice (Tir de zone) ou prend toute la liste (Explosion).
 */
export type AreaTargets = (hit: TirEnAire, cat: Catalogue) => Combatant[];

/** Rayon (dans l'unité du plan) de l'aire d'une qualité d'aire à l'échelle de la scène, converti comme le disque d'une ZdE
 *  (`formeDeLaZdE`) : l'Indice chiffre le rayon, ou le diamètre que l'Explosion déclare ; le Tir de zone chiffre un rayon.
 *  PUR. LDB 62 l.254 ; CRB 086 l.212 ; AA 08 l.93 ; LDB 47 l.28 */
export function blastRadiusTiles(qualite: ResolvedQuality, echelle: Echelle): number {
  return rayonDuDisque(qualite.caps?.explosion ?? 'radius', qualite.indice ?? 1, echelle);
}

/**
 * SOURCE des cibles secondaires — DEUX branches RAW (cf. en-tête) dispatchées sur la cible primaire :
 *  - autre qu'un navire → les combattants vivants, de tout camp, dans le rayon de l'aire de `qualite` (`blastRadiusTiles`), du plus proche au plus loin ;
 *  - navire (`estNavire`) → son ÉQUIPAGE EXPOSÉ (`crewOf` → `exposedCrew`) ; le rayon métrique ne
 *    s'applique pas (10 m/case → < 1 case). Le plafond d'Indice (Tir de zone) est appliqué par `aireDuTirDeZone`.
 * `crewOf` résout les `crewIds` d'un navire en combattants (le caller le fournit ; combatFlow renvoie [] : pas d'équipage en person-scale).
 */
export function areaTargets(scene: Scene | null, combatants: Combatant[], echelle: Echelle, crewOf: (ship: Combatant) => Combatant[] = () => []): (qualite: ResolvedQuality) => AreaTargets {
  return (qualite) => (hit, cat) => {
    if (hit.primaryTarget && estNavire(hit.primaryTarget)) return exposedCrew(crewOf(hit.primaryTarget)); // MDG 13 l.584
    // Centre : le point d'impact CHOISI (pilonnage indirect) sinon la position de la primaire (tir direct/bordée).
    const center = hit.center ?? hit.primaryTarget?.pos;
    if (!center) return [];
    // La primaire (si présente) est exclue ; viser une CASE n'a pas de primaire → l'Explosion frappe tout le rayon. LDB 62 l.254 ; CRB 086 l.212 ; AA 08 l.93
    return combatantsWithinRadius(scene, center, blastRadiusTiles(qualite, echelle), combatants,
      (c) => c.id !== hit.primaryTarget?.id && !isOutOfAction(c, cat));
  };
}

/** Applique les Dégâts `damage` à une cible SECONDAIRE, au nom de la qualité `qualite` qui la prend, et propage les États
 *  « infligés par l'arme » (chemin générique `onHit`). Renvoie les faits de la touche + ceux des effets déclenchés. */
function hitSecondary(
  get: Get, set: SetFn, hit: AreaHit, victim: Combatant, damage: number, qualite: string, rng: RNG,
): EntreeDuJournal[] {
  const cat = get().catalogue;
  const wl = woundsFromHit(hit.weapon, victim, hit.location, damage, -paIgnoresParLaTouche(victim, hit.location, hit.weapon, hit.jet, cat), 0, hit.attacker, cat); // plancher 0 (navire/ricochet)
  const lines: EntreeDuJournal[] = [];
  loseWounds(victim, wl, hit.attacker.id, lines, null, cat, undefined, { entite: { kind: 'qualite', id: qualite } });
  // États « infligés par l'arme » via le MÊME dispatcher que le tir individuel (Empêtré, En flammes, Venin…),
  // déclenchés dès la touche, comme pour la cible PRIMAIRE (`toucheNonIgnoree`).
  // Une arme à Dégâts « Spéciaux » (Canon à flammes nain, ADE II 8 l.243) applique donc son État à 0 Blessure ;
  // les effets qui EXIGENT une Blessure se gardent EUX-MÊMES (Condition Flow `woundsDealt > 0` : Venin/Empoisonnement).
  if (!isOutOfAction(victim, cat)) {
    emitCombatEvent('onHit', { get, set, battle: get().battle, self: hit.attacker, sink: (entree) => lines.push(entree), triggerCtx: { victim, weapon: hit.weapon, jet: hit.jet, woundsDealt: wl, blessuresRecues: wl, margin: hit.margin, location: hit.location, attackType: hit.weapon.type, rng } });
    emitCombatEvent('onHitTaken', { get, set, battle: get().battle, self: victim, audience: [victim], location: hit.location, sink: (entree) => lines.push(entree), triggerCtx: { victim: hit.attacker, woundsDealt: wl, margin: hit.margin, location: hit.location, ...faitsDeLArmeAdverse(hit.weapon, get().catalogue), rng } });
  }
  if (victim.id !== hit.attacker.id) lines.push(...jouerLAgression(get, set, hit.passe, hit.attacker, victim));
  return lines;
}

/** Le Tir de zone de l'arme du tir : son Indice, sa bande de portée, et ceux qu'il prend, la cible primaire à part : aucun à
 *  Bout portant d'une cible, sinon les Indice plus proches VISIBLES du tireur. AA 08 l.89-95 ; MDG 12 l.466-472 */
function aireDuTirDeZone(get: Get<JeuAvecCatalogue>, tir: TirEnAire, targetsFor: (qualite: ResolvedQuality) => AreaTargets): { id: string; indice: number; bande: ReturnType<typeof rangeBandId>; victimes: Combatant[] } | undefined {
  const s = get();
  const { campaignNarratif, scene, battle } = s;
  const cat = catalogueDu(s);
  const { attacker, weapon } = tir;
  const tz = resolveQualities(weapon, cat).find((r) => r.caps?.areaFire);
  if (!tz) return undefined;
  const indice = tz.indice ?? 1;
  const rangeM = porteeDeTir(objetDuNarratif(campaignNarratif, cat), attacker, weapon, cat); // Portée résolue (BF) + modificateur de munition
  const bande = rangeM != null ? rangeBandId(tir.distanceTiles, rangeM, sceneMetresPerTile(scene), cat, reglesIgnorees(attacker, weapon, cat)) : 'bout-portant';
  if (bande === 'bout-portant' && tir.primaryTarget) return { id: tz.id, indice, bande, victimes: [] };
  const depuis = attacker.pos;
  const voit = scene && depuis ? makeLosMemo(scene, battle ? smokeOf(battle) : [], cat).clear : undefined;
  return { id: tz.id, indice, bande, victimes: targetsFor(tz)(tir, cat).filter((c) => !voit || !scene || !depuis || cibleDegagee(scene, depuis, c, voit, cat)).slice(0, indice) };
}

/** L'Explosion de l'arme du tir, et tous ceux qu'elle prend, la cible primaire à part. LDB 62 l.254 ; CRB 086 l.212 */
function aireDeLExplosion(get: Get<JeuAvecCatalogue>, tir: TirEnAire, targetsFor: (qualite: ResolvedQuality) => AreaTargets): { id: string; victimes: Combatant[] } | undefined {
  const cat = catalogueDu(get());
  const expl = resolveQualities(tir.weapon, cat).find((r) => r.caps?.explosion);
  return expl && { id: expl.id, victimes: targetsFor(expl)(tir, cat) };
}

/** Ceux que les effets d'aire du tir `tir` prendraient, la cible primaire à part, chacun une fois. */
export const victimesDeLAire = (get: Get<JeuAvecCatalogue>, tir: TirEnAire, targetsFor: (qualite: ResolvedQuality) => AreaTargets): Combatant[] =>
  [...new Set([aireDuTirDeZone(get, tir, targetsFor), aireDeLExplosion(get, tir, targetsFor)].flatMap((aire) => aire?.victimes ?? []))];

/**
 * Résout TOUS les effets d'aire d'une touche (Tir de zone ET Explosion cumulables), mutant les cibles et
 * renvoyant les entrées de journal. `targetsFor(qualite)` = STRATÉGIE de cibles secondaires (terrestre/naval).
 * NE re-jette AUCUN jet de toucher (RAW : un nuage de projectiles / un souffle ne re-teste pas).
 */
export function resolveWeaponArea(
  get: Get, set: SetFn, hit: AreaHit, targetsFor: (qualite: ResolvedQuality) => AreaTargets, rng: RNG,
): { lines: EntreeDuJournal[] } {
  const lines: EntreeDuJournal[] = [];
  const { primaryTarget: target, weapon } = hit;
  const { catalogue: cat } = get();

  // ── Tir de zone (Aux Armes p.89 / MDG 12) ──────────────────────────────────────────────────────────
  const tz = aireDuTirDeZone(get, hit, targetsFor);
  if (tz?.bande === 'bout-portant' && target) {
    // +Indice aux DÉGÂTS sur la cible seule (≠ +Indice Blessures brut). La cible a déjà encaissé `damage` ;
    // on applique le SURCROÎT de Blessures dû à `damage + indice` (woundsFromHit est monotone).
    const ignores = paIgnoresParLaTouche(target, hit.location, weapon, hit.jet, cat);
    const blessures = (degats: number): number => woundsFromHit(weapon, target, hit.location, degats, -ignores, 0, hit.attacker, cat);
    const extra = blessures(hit.damage + tz.indice) - blessures(hit.damage);
    if (!isOutOfAction(target, cat)) loseWounds(target, extra, hit.attacker.id, lines, null, cat, undefined, { entite: { kind: 'qualite', id: tz.id } });
  } else if (tz) {
    // Courte-Longue : les Dégâts du tir. Extrême : −Indice aux Dégâts. AA 08 l.93 ; MDG 12 l.471
    const dmg = tz.bande === 'extreme' ? hit.damage - tz.indice : hit.damage;
    for (const sec of tz.victimes) lines.push(...hitSecondary(get, set, hit, sec, dmg, tz.id, rng));
  }

  // ── Explosion : toutes les cibles candidates, sans plafond d'Indice. LDB 62 l.254 ; CRB 086 l.212 ──
  const expl = aireDeLExplosion(get, hit, targetsFor);
  for (const victim of expl?.victimes ?? []) lines.push(...hitSecondary(get, set, hit, victim, hit.damage, expl!.id, rng));

  return { lines };
}
