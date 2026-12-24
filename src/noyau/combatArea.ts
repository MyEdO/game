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
import type { Get, Set as SetFn } from './flowTypes';
import type { Combatant, Weapon, HitLocation } from '../engine/types';
import { estNavire } from '../engine/coque';
import { degatsAuDR, enJet, rangeBandId, woundsFromHit } from '../engine/combat';
import { estJete, hydrateTR, type TestResult } from '../engine/tests';
import { campDuJet } from '../engine/journal';
import { nomDe } from '../engine/nom';
import { dataLabel } from '../data/schemas/dataLabel';
import { carreDeLaDistanceAuSegment } from '../geometry/contour';
import { debordDuCorps, rayonDuCorps } from './monde/footprint';
import { memeNiveau } from './monde/espaceDeLaScene';
import { reagirSansFenetre } from './testSansFenetre';
import { reactionDe } from './combatManeuvers';
import { resoudreOppositionDeCascade } from './cascade';
import { defenseSurfaced } from './netOwnership';
import { conditionsTenues } from './soldeDuJet';
import { touchActors } from './combatOrParty';
import { inBattleId } from './monde/combatants';
import { battleRng } from './battleRng';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { garanti } from '../lib/garanti';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { entreeDOppositionFigee, pushBand } from './rollSeam';
import { reglesIgnorees } from '../engine/combatFeatures/dispatch';
import { echelleDe, sceneMetresPerTile, type Echelle } from '../geometry/grid';
import { paIgnoresParLaTouche, porteeDeTir, type JetPourToucher } from '../engine/items';
import { resolveQualities, type ResolvedQuality } from '../engine/qualities/dispatch';
import { porteeEnCases, rayonDuDisque } from '../engine/grid';
import type { Scene } from './monde/scene';
import { cibleDegagee, makeLosMemo } from './monde/lineOfSight';
import { loseWounds, isOutOfAction } from '../engine/conditions';
import type { EntreeDuJournal } from '../engine/journal';
import { exposedCrew } from '../engine/shipCritical';
import { combatantsWithinRadius, smokeOf } from './monde/combatGeometry';
import { emitCombatEvent } from './combatEvents';
import { faitsDeLArmeAdverse } from './triggeredEffects';
import { RNG } from '../engine/dice';
import type { Pt } from './monde/path';

/** Contexte d'une touche à résoudre en aire — commun au tir individuel, à la bordée ET au pilonnage
 *  INDIRECT (« viser une case », AA 10 l.169/171 : mortier/catapulte à arc élevé visent un POINT au sol). */
export interface AreaHit {
  attacker: Combatant;
  /** Cible primaire — celle qui a encaissé la touche directe (tir individuel/bordée), EXCLUE de l'aire.
   *  ABSENTE pour le tir INDIRECT visant une CASE : le centre n'est pas forcément un combattant, l'Explosion
   *  frappe alors tout le rayon (aucune primaire à exclure). */
  primaryTarget?: Combatant;
  /** Arme EFFECTIVE (munition + sous-effectif déjà bakés) — porteuse des Atouts d'aire et des effets `onHit`. */
  weapon: Weapon;
  /** Dégâts BRUTS du tir (`qualityDamageStep` compris) déjà subis par la cible primaire. */
  damage: number;
  /** Le jet pour toucher, commun à toutes les cibles de l'aire. LDB 62 l.254 ; AA 08 l.93 ; MDG 12 l.471 */
  jet: JetPourToucher;
  /** Localisation de la touche primaire (re-jouée sur les cibles secondaires faute de jet par cible). */
  location: HitLocation;
  /** Distance attaquant→cible en CASES (pour la bande de portée). */
  distanceTiles: number;
  /** Point d'impact CHOISI (pilonnage indirect) : l'aire se centre ICI. Absent → centre = `primaryTarget.pos`
   *  (tir direct/bordée — STRICTEMENT inchangé). Présent : l'Explosion frappe tout le rayon autour de la case. */
  center?: Pt;
  /** DR (Degrés de Réussite) du jet de tir — propagé aux effets `onHit` des cibles de zone (`ctx.issue`) pour
   *  les échelles `valuePerSL` (Canon à flammes nain : « 2 + DR En flammes », ADE II 8 l.243). Absent → 0. */
  margin?: number;
  /** Le Test d'attaque, auquel chaque cible d'un jet oppose son Esquive. EW 19 l.66 */
  attaque?: TestResult;
}

/**
 * SOURCE des cibles secondaires d'une aire — STRATÉGIE injectée (terrestre vs naval) : renvoie, des plus
 * « proches »/prioritaires aux moins, les cibles candidates EXCLUANT la primaire. `resolveWeaponArea`
 * applique ensuite le plafond d'Indice (Tir de zone) ou prend toute la liste (Explosion).
 */
export type AreaTargets = (hit: AreaHit, cat: Catalogue) => Combatant[];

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
 *    s'applique pas (10 m/case → < 1 case). Le plafond d'Indice (Tir de zone) est appliqué par `resolveWeaponArea`.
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

/** Les combattants que le jet tiré de `depuis` à `vers` traverse, `aire` déjà prise. EW 19 l.66 */
function surLeTrajet(scene: Scene, combattants: readonly Combatant[], hit: AreaHit, aire: readonly Combatant[], cat: Catalogue): Combatant[] {
  const depuis = hit.attacker.pos;
  const vers = hit.center ?? hit.primaryTarget?.pos;
  if (!depuis || !vers) return [];
  const mpt = sceneMetresPerTile(scene);
  const demiCase = scene.deplacement === 'libre' ? porteeEnCases(rayonDuCorps({}, mpt, cat), echelleDe(scene)) : 0.5;
  return combattants.filter((c) => c.pos && c.id !== hit.attacker.id && c.id !== hit.primaryTarget?.id && !aire.includes(c) && !isOutOfAction(c, cat)
    && memeNiveau(scene, vers, c.pos) && Math.sqrt(carreDeLaDistanceAuSegment(c.pos, depuis, vers)) - debordDuCorps(scene, c, cat) <= demiCase);
}

/** Le jet pris par `cibles` : chacune y oppose son Esquive, en une bande pour celles qu'un siège tient (`esquiveDuJet`),
 *  sans fenêtre pour les autres ; contre qui ne peut esquiver, l'attaque est un Test simple. EW 19 l.66 ; LDB 16 l.135 */
function prendreDansLeJet(get: Get, set: SetFn, hit: AreaHit, cibles: readonly Combatant[], attaque: TestResult, qualite: string, rng: RNG): EntreeDuJournal[] {
  const cat = get().catalogue;
  const { attacker, weapon } = hit;
  const adverse = { aT: attaque, attackerName: nomDe(attacker), attackerLabel: dataLabel(weapon.label) };
  const reactions = cibles.map((cible) => ({ cible, reaction: reactionDe(cible, 'esquive', cat) }));
  const tenues = reactions.flatMap(({ cible, reaction }) => (reaction && defenseSurfaced(get(), cible) ? [{ cible, test: reaction.teste }] : []));
  if (tenues.length) {
    const whenHolds = conditionsTenues(get());
    pushBand(get, set, (index) => ({
      id: `esquiveDuJet-${attacker.id}-${index}`, kind: 'esquiveDuJet', label: adverse.attackerLabel,
      stake: combatStakeRef('esquive-du-jet', {}, cat), difficulty: 'intermediaire',
      porteurs: tenues.map(({ cible, test }) => ({ actor: cible, ligne: { test, whenHolds, combat: { kind: 'test' } } })),
      meta: {
        opposed: { ...adverse, attackerId: attacker.id },
        esquiveDuJet: { attaquantId: attacker.id, arme: structuredClone(weapon), jet: hit.jet, location: hit.location, qualite, ...(hit.margin != null ? { margin: hit.margin } : {}) },
      },
    }));
  }
  const toucher = (cible: Combatant, dr: number): EntreeDuJournal[] => hitSecondary(get, set, hit, cible, degatsAuDR(attacker, weapon, attaque.roll, dr, cat), qualite, rng);
  return reactions.flatMap(({ cible, reaction }) => {
    if (!reaction) return attaque.success ? toucher(cible, attaque.sl) : [];
    if (tenues.some((c) => c.cible === cible)) return [];
    return reagirSansFenetre(get, set, cible, reaction, attaque, rng, (jet, opposition) => [
      entreeDOppositionFigee(adverse, campDuJet(nomDe(cible), { teste: reaction.teste, difficulte: 'intermediaire' }, jet), opposition.winner, cat),
      ...(opposition.attackerWins ? toucher(cible, opposition.netSL) : []),
    ]);
  });
}

/** Applique les Dégâts `damage` à une cible SECONDAIRE, au nom de la qualité `qualite` qui la prend, et propage les États
 *  « infligés par l'arme » (chemin générique `onHit`). Renvoie les faits de la touche + ceux des effets déclenchés. */
function hitSecondary(
  get: Get, set: SetFn, hit: Pick<AreaHit, 'attacker' | 'weapon' | 'location' | 'jet' | 'margin'>, victim: Combatant, damage: number, qualite: string, rng: RNG,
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
  return lines;
}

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
  const { catalogue: cat, campaignNarratif, scene, battle } = get();
  const quals = resolveQualities(weapon, cat);

  // ── Tir de zone (Aux Armes p.89 / MDG 12) ──────────────────────────────────────────────────────────
  const tz = quals.find((r) => r.caps?.areaFire);
  if (tz) {
    const indice = tz.indice ?? 1;
    const rangeM = porteeDeTir(objetDuNarratif(campaignNarratif, cat), hit.attacker, weapon, cat); // Portée résolue (BF) + modificateur de munition
    const band = rangeM != null ? rangeBandId(hit.distanceTiles, rangeM, sceneMetresPerTile(scene), cat, reglesIgnorees(hit.attacker, weapon, cat)) : 'bout-portant';
    if (band === 'bout-portant' && target) {
      // +Indice aux DÉGÂTS sur la cible seule (≠ +Indice Blessures brut). La cible a déjà encaissé `damage` ;
      // on applique le SURCROÎT de Blessures dû à `damage + indice` (woundsFromHit est monotone). Sans primaire
      // (pilonnage indirect d'une case) il n'y a PAS de « cible seule » de Bout portant → on retombe sur la branche
      // d'aire (les N plus proches autour de la case), via la condition `&& target`.
      const ignores = paIgnoresParLaTouche(target, hit.location, weapon, hit.jet, cat);
      const blessures = (degats: number): number => woundsFromHit(weapon, target, hit.location, degats, -ignores, 0, hit.attacker, cat);
      const extra = blessures(hit.damage + indice) - blessures(hit.damage);
      if (!isOutOfAction(target, cat)) loseWounds(target, extra, hit.attacker.id, lines, null, cat, undefined, { entite: { kind: 'qualite', id: tz.id } });
    } else {
      // Courte-Longue : cible + Indice plus proches VISIBLES du tireur. Extrême : idem mais −Indice aux Dégâts. AA 08 l.93 ; MDG 12 l.471
      const dmg = band === 'extreme' ? hit.damage - indice : hit.damage;
      const depuis = hit.attacker.pos;
      const voit = scene && depuis ? makeLosMemo(scene, battle ? smokeOf(battle) : [], cat).clear : undefined;
      const visibles = targetsFor(tz)(hit, cat).filter((c) => !voit || !scene || !depuis || cibleDegagee(scene, depuis, c, voit, cat));
      for (const sec of visibles.slice(0, indice))
        lines.push(...hitSecondary(get, set, hit, sec, dmg, tz.id, rng));
    }
  }

  // ── Explosion : toutes les cibles candidates, sans plafond d'Indice. LDB 62 l.254 ; CRB 086 l.212 ──
  const expl = quals.find((r) => r.caps?.explosion);
  if (expl) {
    const aire = targetsFor(expl)(hit, cat);
    if (hit.attaque && enJet(weapon, cat)) {
      lines.push(...prendreDansLeJet(get, set, hit, [...aire, ...(scene ? surLeTrajet(scene, battle?.combatants ?? [], hit, aire, cat) : [])], hit.attaque, expl.id, rng));
      return { lines };
    }
    for (const victim of aire)
      lines.push(...hitSecondary(get, set, hit, victim, hit.damage, expl.id, rng));
  }

  return { lines };
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['esquiveDuJet'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Chaque rangée qui n'esquive pas prend les Dégâts du jet à la marge de son opposition. EW 19 l.66 */
    esquiveDuJet: (get, set, step) => {
      const touche = garanti(step.meta?.esquiveDuJet, step.id, 'touche du jet');
      const { aT } = garanti(step.meta?.opposed, step.id, 'jet d’attaque figé');
      const attacker = inBattleId(get().battle, touche.attaquantId);
      if (!attacker) return;
      const cat = get().catalogue;
      const journal: EntreeDuJournal[] = [];
      for (const rangee of step.participants ?? []) {
        const cible = inBattleId(get().battle, rangee.id);
        if (!cible || !estJete(rangee.result) || rangee.result.success) continue;
        const { netSL } = resoudreOppositionDeCascade(hydrateTR({ ...rangee.result, base: rangee.base }, cat), { aT }, rangee.base);
        journal.push(...hitSecondary(get, set, { attacker, weapon: touche.arme, location: touche.location, jet: touche.jet, ...(touche.margin != null ? { margin: touche.margin } : {}) },
          cible, degatsAuDR(attacker, touche.arme, aT.roll, netSL, cat), touche.qualite, battleRng()));
      }
      set(touchActors(get()));
      return { applique: journal };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
