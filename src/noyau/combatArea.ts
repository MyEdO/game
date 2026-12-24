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
 * La coque dont la table dit le souffle (`tables-de-coque.json › souffle`) y expose une station, qui Teste pour l'éviter :
 * une bande à la porte transporte la touche. EER 014 l.85-93
 *
 * APPLIQUE les effets (mute via `loseWounds` + `fireTriggers`) et renvoie les lignes de journal. RNG injecté.
 */
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import type { Get, Set as SetFn } from './flowTypes';
import type { Combatant, Weapon, HitLocation } from '../engine/types';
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
import { tableDeLaCoque } from '../engine/shipBuild';
import { findTableEntry, tableOuverte } from '../engine/tables';
import { t } from '../i18n';
import { garanti } from '../lib/garanti';
import { entreeDeConsequencePerdue, type EntreeDuJournal } from '../engine/journal';
import { exposedCrew } from '../engine/shipCritical';
import { touchActors } from './combatOrParty';
import { actorIn } from './monde/combatants';
import { combatantsWithinRadius, smokeOf } from './monde/combatGeometry';
import { stationTenue } from './monde/shipPostes';
import { pushBand } from './rollSeam';
import { conditionsTenues } from './soldeDuJet';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { emitCombatEvent } from './combatEvents';
import { faitsDeLArmeAdverse } from './triggeredEffects';
import type { Pt } from './monde/path';

const SOUFFLE = 'souffleDeCoque';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [SOUFFLE] as const;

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
  /** L'emplacement de coque touché (`AttackResult.emplacement`). EER 014 l.49 */
  emplacement?: string;
  /** Distance attaquant→cible en CASES (pour la bande de portée). */
  distanceTiles: number;
  /** Point d'impact CHOISI (pilonnage indirect) : l'aire se centre ICI. Absent → centre = `primaryTarget.pos`
   *  (tir direct/bordée — STRICTEMENT inchangé). Présent : l'Explosion frappe tout le rayon autour de la case. */
  center?: Pt;
  /** DR (Degrés de Réussite) du jet de tir — propagé aux effets `onHit` des cibles de zone (`ctx.issue`) pour
   *  les échelles `valuePerSL` (Canon à flammes nain : « 2 + DR En flammes », ADE II 8 l.243). Absent → 0. */
  margin?: number;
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
    return combatantsWithinRadius(scene, center, hit.center ? 0 : hit.primaryTarget?.altitude, blastRadiusTiles(qualite, echelle), combatants,
      (c) => c.id !== hit.primaryTarget?.id && !isOutOfAction(c, cat));
  };
}

/** Ce qu'une cible secondaire prend de la touche. */
type ToucheTransmise = Pick<AreaHit, 'attacker' | 'weapon' | 'jet' | 'location' | 'margin'>;

/** La touche que transporte l'étape `souffleDeCoque`, l'attaquant par son id, et la qualité au nom de laquelle elle blesse.
 *  EER 014 l.85 */
export type SouffleDeCoque = Omit<ToucheTransmise, 'attacker'> & Pick<AreaHit, 'damage'> & { attaquantId: string; qualite: string };

/** Applique les Dégâts `damage` à une cible SECONDAIRE, au nom de la qualité `qualite` qui la prend, et propage les États
 *  « infligés par l'arme » (chemin générique `onHit`). Renvoie les faits de la touche + ceux des effets déclenchés. */
function hitSecondary(
  get: Get, set: SetFn, hit: ToucheTransmise, victim: Combatant, damage: number, qualite: string,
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
    emitCombatEvent('onHit', { get, set, battle: get().battle, self: hit.attacker, sink: (entree) => lines.push(entree), triggerCtx: { victim, weapon: hit.weapon, jet: hit.jet, woundsDealt: wl, blessuresRecues: wl, margin: hit.margin, location: hit.location, attackType: hit.weapon.type} });
    emitCombatEvent('onHitTaken', { get, set, battle: get().battle, self: victim, audience: [victim], location: hit.location, sink: (entree) => lines.push(entree), triggerCtx: { victim: hit.attacker, woundsDealt: wl, margin: hit.margin, location: hit.location, ...faitsDeLArmeAdverse(hit.weapon, get().catalogue)} });
  }
  return lines;
}

/** L'Explosion `expl` de `hit` sur la `coque` dont la table dit le `souffle` : à l'emplacement exposé, une bande de Tests pour
 *  qui tient la station, la touche aussitôt pour qui n'est pas en état de Tester ; ailleurs, personne. EER 014 l.85-93 */
function souffler(
  get: Get, set: SetFn, hit: AreaHit, coque: Combatant, expl: ResolvedQuality,
  { localisation, station, test, bandes }: NonNullable<NonNullable<ReturnType<typeof tableDeLaCoque>>['souffle']>,
): EntreeDuJournal[] {
  if (hit.emplacement !== localisation.id) return [];
  const { battle, catalogue } = get();
  const combatants = battle?.combatants ?? [];
  const exposes = exposedCrew(combatants).filter((c) => coque.crewIds?.includes(c.id) && stationTenue(combatants, c, catalogue)?.id === station.id);
  const inertes = exposes.filter((c) => isOutOfAction(c, catalogue));
  const { attacker, weapon, damage, jet, location, margin } = hit;
  const { difficulty } = findTableEntry(tableOuverte(bandes), expl.indice ?? 1);
  pushBand(get, set, (index) => ({
    id: `${SOUFFLE}-${index}`, kind: SOUFFLE, icon: 'journal/critique', label: t('step.souffleDeCoque'), difficulty,
    porteurs: exposes.filter((c) => !inertes.includes(c)).map((actor) => ({ actor, ligne: { test, whenHolds: conditionsTenues(get()), combat: { kind: 'test' } } })),
    stake: combatStakeRef('souffle-a-bord', undefined, catalogue),
    meta: { differeLaSuite: true, souffleDeCoque: { attaquantId: attacker.id, weapon, damage, jet, location, qualite: expl.id, ...(margin === undefined ? {} : { margin }) } },
  }));
  return inertes.flatMap((c) => hitSecondary(get, set, hit, c, damage, expl.id));
}

/**
 * Résout TOUS les effets d'aire d'une touche (Tir de zone ET Explosion cumulables), mutant les cibles et
 * renvoyant les entrées de journal. `targetsFor(qualite)` = STRATÉGIE de cibles secondaires (terrestre/naval).
 * NE re-jette AUCUN jet de toucher (RAW : un nuage de projectiles / un souffle ne re-teste pas).
 */
export function resolveWeaponArea(
  get: Get, set: SetFn, hit: AreaHit, targetsFor: (qualite: ResolvedQuality) => AreaTargets,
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
    const band = rangeM != null ? rangeBandId(hit.distanceTiles, rangeM, sceneMetresPerTile(scene), hit.attacker, target, cat, reglesIgnorees(hit.attacker, weapon, cat)) : 'bout-portant';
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
      const depuis = hit.attacker.pos && { ...hit.attacker.pos, altitude: hit.attacker.altitude };
      const voit = scene && depuis ? makeLosMemo(scene, battle ? smokeOf(battle) : [], cat).clear : undefined;
      const visibles = targetsFor(tz)(hit, cat).filter((c) => !voit || !scene || !depuis || cibleDegagee(scene, depuis, c, voit, cat));
      for (const sec of visibles.slice(0, indice))
        lines.push(...hitSecondary(get, set, hit, sec, dmg, tz.id));
    }
  }

  // ── Explosion : toutes les cibles candidates, sans plafond d'Indice. LDB 62 l.254 ; CRB 086 l.212 ──
  const expl = quals.find((r) => r.caps?.explosion);
  const souffle = target && tableDeLaCoque(target, cat)?.souffle;
  if (expl && souffle) lines.push(...souffler(get, set, hit, target, expl, souffle));
  else if (expl) {
    for (const victim of targetsFor(expl)(hit, cat))
      lines.push(...hitSecondary(get, set, hit, victim, hit.damage, expl.id));
  }

  return { lines };
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** EER 014 l.85 */
    [SOUFFLE]: (get, set, step) => {
      const { attaquantId, damage, qualite, ...touche } = garanti(step.meta?.souffleDeCoque, step.id, 'touche du souffle');
      const attacker = actorIn(get(), attaquantId);
      if (!attacker) return { applique: [entreeDeConsequencePerdue({ libelle: t('step.souffleDeCoque') }, 'cible')] };
      const applique = (step.participants ?? []).flatMap(({ id, result }) => {
        const victim = result?.success ? undefined : actorIn(get(), id);
        return victim && !victim.dead ? hitSecondary(get, set, { ...touche, attacker }, victim, damage, qualite) : [];
      });
      set(touchActors(get()));
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;
