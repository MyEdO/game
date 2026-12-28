/**
 * MANŒUVRE NAVALE jouable (MDG 13 l.49-75, l.113-119 ; MDG 14 l.13) : le Test de Navigation du barreur
 * (`manoeuvrerParLeBarreur`) ou de l'équipage (`deriveManeuverFromCrew`) donne le virage (`virerLeNavire`, `viragesAdmis`)
 * et l'avance le long du cap (`avancerLeNavire`) ; un navire posé par ses ponts emporte ce qui est à son bord
 * (`deplacerLeNavire`, #6523), une coque terrestre son entité de scène et ses gens (`porterLaCoque`, #7491).
 *
 * Le jet passe par la porte (`rollSeam`), `deriveManeuver` en lit le DR et `applyShipManeuver` vire puis avance.
 *
 * M et Man du navire se lisent sur sa fiche de véhicule (`shipManeuverParams`), pas sur le Combattant-coque.
 */
import { entreeDeRefus } from '../engine/journal';
import {
  forcedTR,
  bestForcedRoll,
  ECHEC_SANS_JET,
  type EchecSansJet,
  type JetTente,
  cibleDe,
  cibleMesuree,
  bumpSL,
  estJete,
  verdictNaturel,
} from '../engine/tests';
import { rollLine, type RollLineParts } from './ligneDeJet';
import { refusPersonneNePeutTenter } from '../engine/skills';
import { controlsCombatant } from './netOwnership';
import { resolveShipManeuver, type ShipManeuverOutcome } from '../engine/shipNavigation';
import { contenanceDuNavire, navalMoveMod, navalMoveMult, navalSkillTestDR, navalTestTypeDR, navalNavTestDR, hullNavalTraits } from '../engine/navalTraits';
import { cargoOverload } from '../engine/seaVoyage';
import { estUnAeronef, navigationAerienne, PIEDS_PAR_YARD } from '../engine/airNavigation';
import type { DiceSpec } from '../engine/dice';
import {
  drDuCritiqueAuTestDEquipage,
  drDuCritiqueDeNavire,
  malusDeBarreDesEtats,
  obeitALaBarre,
  occupantsExposes,
  propulsionAvarieeDuNavire,
  tireLaCoque,
  plafondEnVigueur,
} from '../engine/shipCritical';
import {
  crewRoleValue,
  crewRoleTestMods,
  crewTestModParts,
  type CrewRoleValue,
  capToSuccesMinime,
  crewTestSuccess,
  difficulteDuRole,
  jetDuRole,
} from '../engine/crewMorale';
import { autoFormCrews, emettreLaFormation, placementPenalty, translaterFormation, vehiculeDeBord } from './monde/shipPostes';
import { placeCombatant } from './monde/spawn';
import { sceneAuteurDuRegistre } from './monde/registreDesScenes';
import { deplacerLeNavire } from './monde/sceneInstance';
import { decalage } from './translationDeLaScene';
import type { CollisionShip } from '../engine/collision';
import { inBattleId } from './monde/combatants';
import { combatantAtTile } from './monde/combatGeometry';
import { dansLaZoneJouable, type Scene } from './monde/scene';
import { echelleDuFait, sceneMetresPerTile } from '../geometry/grid';
import { casesDansLaPortee, chebyshev } from '../engine/grid';
import { garanti } from '../lib/garanti';
import { altitudePerdue } from './airVoyageFlow';
import { pousserPourLaCoque, rompreAuTestManque } from './critiqueDeNavire';
import { reparationTemporaireApresLaManoeuvre } from './seaVoyageFlow';
import { refuserGeste } from './refusVisible';
import type { CrewRoleData } from '../data';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { estNavire, metresParPoint, procedureDeLaVoie, voieEnVigueur } from '../engine/coque';
import { riverDriftKm } from '../engine/riverNavigation';
import { navigationDuNavire, propulsionEnJeu, ventSurLaCoque, withCrewActed } from './shipCrew';
import { windAdjustedM, type WindEffectCell } from '../engine/seaWeather';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { Combatant, ContexteDEquipage, Difficulty } from '../engine/types';
import { isOutOfAction } from '../engine/conditions';
import type { PairedSense } from '../engine/ops';
import type { Get, Set } from './flowTypes';
import type { BattleState, Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { libelleDuReglage } from './libelles';
import { gesteDuReglage, type QuantiteNommee } from './reglages';
import type { PendingShipManeuver, ShipManeuverParticipant } from './pendings';

import { rotateDir8, DIR8_DELTA, DIR8_ORDER, type Dir8 } from '../geometry/dir8';
import { bus, EVT } from './bus';
import { evDuGeste, journaliser } from './combatLog';
import { auContact, footprintN, footprintsOverlap, footprintTiles, porteParLaScene, rayonDuCorps } from './monde/footprint';
import { casesTenues, corpsEnPlace } from './monde/combatGeometry';
import { espaceDeLaScene } from './monde/espaceDeLaScene';
import { tileKey, walkNeighbors, type Pt } from './monde/path';
import { memoByRefDeps } from './monde/sceneMemo';
import { adversairesEngages } from './combat/surnombre';
import { corpsQuiPorte, desengagerLeCouple } from './mount';
import { degagerDeDessous } from './combatPlacement';
import { applyShipCollision } from './monde/shipCollision';
import {
  CAPS_DES_PONTS,
  capEnCombat,
  deplacementDuNavire,
  estPoseParSesPonts,
  provenanceDesNavires,
  refusDeLaPose,
  seMontreParLeMonde,
  zoneFrappee,
  type PoseDemandee,
  type RefusDePose,
} from './planDeNavire';
import { nomDe } from '../engine/nom';
import { openRoll, testeurDOffice } from './rollSeam';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { FabriqueDuNoyau } from './machinerieDuNoyau'; // défini côté pendings (neutre) — cf. quarantaine #328

function ligneDuRoleTentable(crew: Combatant, role: CrewRoleData, { value: valeur, used }: Extract<CrewRoleValue, { value: number }>, navigation: RefDesignee, cumul: boolean, sense: PairedSense | undefined, cat: Catalogue): RollLineParts {
  return rollLine({ actor: crew, test: { skill: used, contexte: 'equipage', sense }, difficulty: difficulteDuRole(cumul), valeur, dansLaValeur: crewTestModParts(crew), surLaCible: crewRoleTestMods(crew, role, navigation, sense, cat) }, cat);
}

/** La ligne qu'annonce, avant son dé, la rangée `p` d'un Test d'équipage tenue par `crew` : celle que jette `rollCrewRole` ;
 *  `null` quand le rôle ne se tente pas. MDG 14 l.13 */
export function ligneDuRole(crew: Combatant, p: Pick<ShipManeuverParticipant, 'roleId' | 'navigation' | 'cumul' | 'sense'>, cat: Catalogue): RollLineParts | null {
  const role = entreeDe('crewRoles', p.roleId, cat);
  const rv = role && crewRoleValue(crew, role, p.navigation, p.sense, cat);
  return rv && rv.refus == null ? ligneDuRoleTentable(crew, role, rv, p.navigation, !!p.cumul, p.sense, cat) : null;
}

/** Résilience « Je ne faillirai pas ! » pour UN contributeur (PJ) : DR MAXIMAL à son rôle (LDB 17 l.68). PUR. */
export function forceCrewRole(
  crew: Combatant, roleId: string, navigation: RefDesignee, cumul = false, sense: PairedSense | undefined = undefined,
  navire: Pick<Combatant, 'critEntriesSuffered' | 'conditions'> | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), contexte: ContexteDEquipage = 'equipage',
): Exclude<JetTente, EchecSansJet> | null {
  const role = entreeDe('crewRoles', roleId, cat);
  if (!role) return null;
  const rv = crewRoleValue(crew, role, navigation, sense, cat);
  if (rv.refus != null) return null; // aucun jet à forcer — LDB 17 l.68, LDB 09 l.30
  // Résilience à DR max ; cible abaissée de +2 crans si cumul (Manque de bras, l.53). Le dé forcé est
  // POLICY-AWARE (`bestForcedRoll` : standard → 01 = DR max ; Fast DR → dé le plus haut, LDB 12 l.102) —
  // un 01 en dur DONNERAIT DR 0 en Fast DR (dizaines du jet).
  // La cible passe par le MONTEUR, donc par `clampTarget` — le MÊME écrêtage que `rollTest` applique
  // au jumeau qui roule (`rollCrewRole`). Effet MESURÉ aux bornes seulement : une valeur
  // de rôle à 110 rend DR 9 (cible 99), pas DR 11. Alignement VOULU : les deux
  // voies d'un même Test — roulé et forcé par Résilience — ne peuvent pas jetter sur deux cibles.
  const ligne = ligneDuRoleTentable(crew, role, rv, navigation, cumul, sense, cat);
  const { target } = ligne;
  const cible = cibleDe(ligne);
  const die = bestForcedRoll(target);
  const critique = drDuCritiqueDeNavire(navire, rv.used, cat);
  const t = bumpSL(forcedTR(jetDuRole(crew, rv.used, contexte), die, cible, { plancher: 1 - critique }, undefined, undefined, cat), critique);
  return { roll: die, sl: t.sl, ...cibleMesuree(t) };
}

/** Total du Test d'équipage de MANŒUVRE (MDG 14 l.13) : Σ des DR des contributeurs, le rôle ESSENTIEL compté
 *  DOUBLE (l.19), + le **Manque de bras** global (`undercrew` : −2 DR/tranche de 10 % manquant + plafond Succès Minime,
 *  l.55), + `extraDR`, les DR plats du navire (`drPlatsDEquipage`). Ce total tient lieu de DR de
 *  Navigation que la manœuvre (ch.13) module ensuite par le Man du navire. PUR — pending MULTI de COMBAT
 *  (`ShipManeuverParticipant[]`, `roleId` matché à `essentialRoleId`, RollShell). Le même « essentiel ×2 »
 *  (l.19) est ré-implémenté sur une forme DISTINCTE par `aggregateBatchRolls` (`cascade.ts`, `BatchParticipant[]`
 *  + flag `essential` — Cascade `CascadeStep.participants`) : NON convergentes VOLONTAIREMENT, deux pendings
 *  de forme différente (#351). */
export function maneuverCrewTotal(
  participants: { roleId: string; result: JetTente | null }[],
  essentialRoleId: string | undefined,
  undercrew: { dr: number; capSuccesMinime: boolean } | undefined = undefined,
  extraDR = 0,
): number {
  let base = 0;
  for (const p of participants) {
    if (!p.result) continue;
    base += essentialRoleId && p.roleId === essentialRoleId ? p.result.sl * 2 : p.result.sl;
  }
  let total = base + (undercrew?.dr ?? 0) + extraDR;
  if (undercrew?.capSuccesMinime) total = capToSuccesMinime(total); // jamais mieux qu'un Succès Minime (l.55)
  return total;
}

/** `ManeuverResult` d'un Test d'ÉQUIPAGE : le total d'équipage tient lieu de DR de Navigation ; `success` =
 *  `crewTestSuccess` du DR final, Man compris (MDG 14 l.13, l.76). Le déplacement suit la Progression. PUR. */
export function deriveManeuverFromCrew(ship: Combatant, crewTotal: number, voie: string | undefined, cat: Catalogue = catalogueDuProcessus(), retenue?: string, vent?: WindEffectCell,
): ManeuverResult {
  const params = shipManeuverParams(ship, voie, cat, retenue, vent);
  const out = progressionDeLaManoeuvre(params, crewTotal);
  return { ...out, success: crewTestSuccess(out.dr, cat) && !auGreDuCourant(params.propulsionBloquee, voie, cat) };
}

/** Le barreur : le testeur d'office de `competence` (Voile/Ramer) parmi l'équipage présent (`occupantsExposes`).
 *  LDB 16 l.113 */
export function bestHelmsman(crew: Combatant[], competence: RefDesignee, cat: Catalogue): Combatant | undefined {
  return testeurDOffice({ membres: occupantsExposes(crew, cat), sansSoutien: true }, { skill: competence }, 'role', cat)?.actor;
}

export interface ManeuverResult extends ShipManeuverOutcome {
  /** Issue du virage = issue du Test qui le porte : Test individuel (LDB 12 l.11), Test d'équipage
   *  (MDG 14 l.13, l.76) ; un bateau au gré du courant ne vire pas (MSRC 07 l.38, l.78-82). */
  success: boolean;
}

/** Paramètres de Manœuvre d'un navire, lus en DONNÉE (facette `ship` de `vehicles.json` + Traits/Améliorations
 *  + répartition des pièces). PUR — `M`/`Man`/`extraDR` EFFECTIFS (Lissage, Peu maniable, déséquilibre des bords).
 *  `extraDR` NE PORTE PAS le `skillDRBonus` ciblé `testType:"manoeuvre"` (#221) — SOURCE UNIQUE de son addition :
 *  `openCrewTestPending` (combatSlice.ts, testTypeId='manoeuvre') pour le Test d'équipage, `deriveManeuver` pour le
 *  barreur seul. */
export interface ManeuverParams {
  baseM: number;
  propulsionBloquee: boolean;
  facteurDeVitesse: number;
  manoeuvre: number;
  extraDR: number;
  competence: RefDesignee;
}
export function shipManeuverParams(ship: Combatant, voie: string | undefined, cat: Catalogue = catalogueDuProcessus(), retenue?: string, vent?: WindEffectCell): ManeuverParams {
  const contenance = contenanceDuNavire(ship.creatureId, ship.upgrades, cat);
  const { m: baseM, competence, avarie, propulsion } = garanti(
    propulsionAvarieeDuNavire(ship.creatureId, ship.upgrades, voie, ship, retenue, cat),
    ship.creatureId, 'propulsion du navire',
  );
  const procedure = procedureDeLaVoie(voie, cat);
  // Répartition des pièces, hors de la voie des airs (MDG 12 l.434-435 ; DPG 29 l.34-40) : un bord surchargé pénalise −1/−2 M, Man ET DR de Navigation
  // (trois colonnes RAW DISTINCTES → cumulées). Sans Contenance connue → aucune pénalité.
  const place = contenance && procedure !== 'air'
    ? placementPenalty((ship.postes ?? []).flatMap((p) => (p.side ? [{ side: p.side, weight: p.item.enc }] : [])), contenance)
    : { m: 0, man: 0, navDR: 0 };
  // SURCHARGE de la cale (MDG 12 l.72-77, DISTINCT du déséquilibre de bord) : −1/−2/−3 M ET DR Manœuvre par
  // palier d'Encombrement supplémentaire (`ship.cargoEnc` recopié de `CampaignVessel.cargo`). Cumulée aux autres.
  const overload = contenance ? cargoOverload(ship.cargoEnc ?? 0, contenance, procedure, cat) : null;
  // « Lissage » → op `moveMod` (M +1, l.293) ; « Peu maniable » → op `skillDRBonus` (Voile/Ramer, −1/niveau,
  // l.173, DISTINCT du Man) — lus en GameOp (`naval-traits.json`, langue unique) sur Traits+Améliorations.
  // #221 : op `skillDRBonus` ciblée par `testType` (ex. « manoeuvre ») — agnostique de skillId, cumulée.
  // « Coque de course » → op `moveScale` (2×M, MSRC 12 l.27) : facteur MULTIPLICATIF appliqué APRÈS les
  // `moveMod` additifs (ordre canonique d'`effectiveMovement`). Le M de VOYAGE (route.speed/travelSpeed) suit un
  // autre modèle et n'en dépend pas — le 2× ne joue qu'ici, où le M du navire pilote la manœuvre tactique.
  const mult = navalMoveMult(ship, cat);
  const mouvement = Math.round(((baseM + navalMoveMod(ship, cat) + place.m + (overload?.mMod ?? 0)) * mult.num) / mult.den);
  // MDG 13 l.262-298
  const auVent = vent ? windAdjustedM(Math.max(0, mouvement), vent, propulsion.vent) : mouvement;
  const { facteurDeVitesse } = avarie;
  const baseApresAvarie = avarie.mMod !== 0 || avarie.facteur !== 1
    ? Math.max(0, (auVent ?? 0) + avarie.mMod) * (avarie.facteur / facteurDeVitesse)
    : auVent ?? 0;
  return {
    baseM: auGreDuCourant(avarie.bloque, voie, cat) ? riverDriftKm(Math.max(0, mouvement), cat) : baseApresAvarie,
    propulsionBloquee: avarie.bloque || auVent === null,
    facteurDeVitesse,
    manoeuvre: (entreeDe('vehicles', ship.creatureId, cat)?.manoeuvre ?? 0) + place.man + (overload?.drDeManoeuvre ?? 0) + drDuCritiqueAuTestDEquipage(ship, 'manoeuvre', cat), // MDG 13 l.754
    // « Bouteur » (MSRC 12 l.66) → +20 au Test de Navigation pour diriger ; « Gréement de course » (l.137)
    // → −10. Converti en DR d'équipage (`navalNavTestDR`, ÷10) — injecté ICI UNE fois (deriveManeuver/FromCrew),
    // jamais dans openCrewTestPending, pour ne pas double-compter.
    extraDR: navalSkillTestDR(ship, competence.id, cat) + navalNavTestDR(hullNavalTraits(ship, cat), cat) + place.navDR + malusDeBarreDesEtats(ship, cat).reduce((dr, { value }) => dr + value / 10, 0), // MSRC 07 l.86
    competence,
  };
}

/** Une propulsion `bloquee` laisse le bateau au gré du courant de la voie `voie`, que la mer n'a pas. MSRC 07 l.38, l.78-82 */
const auGreDuCourant = (bloquee: boolean, voie: string | undefined, cat: Catalogue): boolean =>
  bloquee && procedureDeLaVoie(voie, cat) === 'fleuve';

/** MDG 13 l.68-75, l.715-718 ; MSRC 07 l.38 */
function progressionDeLaManoeuvre(params: ManeuverParams, navDR: number, extraDR = params.extraDR): ShipManeuverOutcome {
  const out = resolveShipManeuver(navDR, params.baseM, params.manoeuvre, extraDR);
  return { ...out, movement: params.propulsionBloquee ? params.baseM : out.movement * params.facteurDeVitesse };
}

/** Manœuvre qu'obtient le Test de Navigation `jet` du barreur de `ship` : la réussite du Test fait le virage, son DR modifié
 *  la Progression. PUR. LDB 12 l.11 ; MDG 13 l.68-75, l.119 ; MDG 12 l.52 */
export function deriveManeuver(ship: Combatant, jet: { sl: number; success: boolean }, voie: string | undefined, cat: Catalogue = catalogueDuProcessus(), retenue?: string, vent?: WindEffectCell): ManeuverResult {
  const params = shipManeuverParams(ship, voie, cat, retenue, vent);
  const out = progressionDeLaManoeuvre(params, jet.sl, params.extraDR + navalTestTypeDR(ship, 'manoeuvre', cat));
  return { ...out, success: jet.success && !auGreDuCourant(params.propulsionBloquee, voie, cat) };
}

/** Manœuvre d'un navire que personne ne peut barrer : la Progression au DR d'`ECHEC_SANS_JET`, sans aucun modificateur de
 *  Test. PUR. MDG 12 l.52 ; MDG 13 l.68-75, l.119 ; LDB 09 l.30 ; #2588 Q1 */
export function maneuverSansJet(ship: Combatant, voie: string | undefined, cat: Catalogue = catalogueDuProcessus(), retenue?: string, vent?: WindEffectCell): ManeuverResult {
  const out = progressionDeLaManoeuvre({ ...shipManeuverParams(ship, voie, cat, retenue, vent), manoeuvre: 0 }, ECHEC_SANS_JET.sl, 0);
  return { ...out, success: ECHEC_SANS_JET.success };
}

/** L'entrée d'action qui manœuvre `ship` : celle de l'aéronef, qui prend le Mouvement de son pilote, ou celle du navire.
 *  MDG 14 l.13 ; DPG 29 l.52, l.58 */
export const entreeDeManoeuvre = (ship: Pick<Combatant, 'creatureId'>, cat: Catalogue): string =>
  (estUnAeronef(ship.creatureId, cat) ? 'manoeuvre-de-l-appareil' : 'manoeuvre-du-navire');

/** L'aéronef `coque` a-t-il fait sa manœuvre de ce Round (`applyShipManeuver`) ? DPG 28 l.19 */
export const appareilAManoeuvre = (battle: Pick<BattleState, 'crewActed'>, coque: Combatant): boolean => !!battle.crewActed?.[coque.id]?.includes(coque.id);

/** Les cases sous l'aéronef `coque` ancré en `ancre` : son empreinte, ou ses ponts s'il est posé par eux. DPG 27 l.115 */
export function casesSousLAppareil(scene: Scene, coque: Combatant, ancre: Pt, cat: Catalogue): Pt[] {
  if (!coque.surSesPonts || !coque.pos) return footprintTiles(ancre, footprintN(coque, cat)).map((p) => ({ ...ancre, ...p }));
  const { pos } = coque;
  const ponts = [...provenanceDesNavires(scene, cat).cases].flatMap(([cle, id]) => (id === coque.id ? [cle.split(',').map(Number)] : []));
  return ponts.map(([x, y]) => ({ ...ancre, x: x + ancre.x - pos.x, y: y + ancre.y - pos.y }));
}

/** Les ancres d'où `coque` largue ce Round : la sienne, et celles de son passage. DPG 27 l.115 */
const ancresDeLargage = (battle: Pick<BattleState, 'survolees'>, coque: Combatant): Pt[] =>
  [...(coque.pos ? [coque.pos] : []), ...(battle.survolees?.[coque.id] ?? [])];

/** Les cases où `coque` largue ce Round : sous elle, et là où elle est passée. DPG 27 l.115 */
export const casesDeLargage = (scene: Scene, battle: Pick<BattleState, 'survolees'>, coque: Combatant, cat: Catalogue): Pt[] =>
  ancresDeLargage(battle, coque).flatMap((ancre) => casesSousLAppareil(scene, coque, ancre, cat));

/** `coque` est-elle au-dessus du point `pt`, ou y est-elle passée ce Round ? DPG 27 l.115 */
export const survole = (scene: Scene, battle: Pick<BattleState, 'survolees'>, coque: Combatant, pt: Pt, cat: Catalogue): boolean =>
  coque.surSesPonts
    ? casesDeLargage(scene, battle, coque, cat).some((c) => c.x === pt.x && c.y === pt.y && (c.z ?? 0) === (pt.z ?? 0))
    : ancresDeLargage(battle, coque).some((pos) => !!combatantAtTile(scene, [{ ...coque, pos }], pt.x, pt.y, pt.z, cat));

/** Les mètres du Mouvement en vigueur de l'aéronef `coque`. DPG 28 l.19 */
export function mouvementEnVol(get: Parameters<typeof propulsionEnJeu>[0], coque: Combatant): number {
  const { travelPlan, catalogue: cat } = get();
  const voie = voieEnVigueur(coque, travelPlan, cat);
  const { baseM, propulsionBloquee, facteurDeVitesse } = shipManeuverParams(coque, voie, cat, propulsionEnJeu(get, coque).propulsion.id);
  return propulsionBloquee ? 0 : Math.floor(baseM * facteurDeVitesse * metresParPoint(voie, cat));
}

/** La plus grande avance que choisit le pilote de l'aéronef `coque` : son Mouvement (`mouvementEnVol`), ou la pointe de sa
 *  propulsion. DPG 28 l.19 ; DPG 29 l.58 */
export const distanceMaximaleEnVol = (get: Parameters<typeof propulsionEnJeu>[0], coque: Combatant): number =>
  mouvementEnVol(get, coque) * (propulsionEnJeu(get, coque).pointe ?? 1);

/** L'altitude où tout le Mouvement de l'aéronef en vol `coque` le mène, en pieds, vers le haut ou vers le bas : au plus son
 *  plafond en vigueur, au moins celle d'où l'on ne s'écrase pas. DPG 28 l.19 ; EER 014 l.103, l.109 */
export function altitudeDuMouvement(get: Parameters<typeof propulsionEnJeu>[0], coque: Combatant, sens: 'haut' | 'bas'): number {
  const { catalogue: cat } = get();
  const pieds = mouvementEnVol(get, coque) * PIEDS_PAR_YARD;
  const altitude = coque.altitude ?? 0;
  return sens === 'haut'
    ? Math.max(altitude, Math.min(altitude + pieds, plafondEnVigueur(coque, cat)))
    : Math.min(altitude, Math.max(altitude - pieds, navigationAerienne(cat).ecrasement.altitudeAuPlus + 1));
}

/** Avancer `coque` de `distance` mètres demande-t-il un Test : toujours pour un bateau, dont la distance est absente ; pour un
 *  aéronef, au-delà de son Mouvement, sa pointe de vitesse. MDG 13 l.49-75 ; DPG 28 l.19-21 ; DPG 21 l.31 ; DPG 29 l.58 */
const testDeManoeuvreDu = (get: Parameters<typeof propulsionEnJeu>[0], coque: Combatant, distance: number | undefined): boolean =>
  distance === undefined || distance > mouvementEnVol(get, coque);

/** Ce que risque la pointe de vitesse que règle la fenêtre : la Difficulté de son Test, les mètres choisis, ceux de l'échec,
 *  les DR d'échec qui coûtent de l'altitude, et le dé des pieds perdus. DPG 29 l.58 */
export interface PointeAnnoncee { difficulte: Difficulty; metres: number; auPlus: number; drDEchec: number; altitude: DiceSpec }

/** L'avance que choisit le pilote de la manœuvre en attente, de 0 (vol stationnaire) à `distanceMaximaleEnVol`, d'une case
 *  à l'autre, et la pointe de vitesse qu'elle devient, `null` sans Test (`testDeManoeuvreDu`) ; `null` hors de la manœuvre d'un aéronef. DPG 28 l.19 ; DPG 29 l.54, l.58 */
export function fenetreDeManoeuvre(s: Jeu & Partial<CatalogueDeLaPartie>): { distance: QuantiteNommee; pointe: PointeAnnoncee | null } | null {
  const p = s.pendingShipManeuver;
  const coque = inBattleId(s.battle, p?.shipId);
  if (p?.distance === undefined || !coque) return null;
  const catalogue = catalogueDu(s);
  const get = () => ({ ...s, catalogue });
  const max = distanceMaximaleEnVol(get, coque);
  const { pointeDeVitesse, tempete } = navigationAerienne(catalogue);
  const pointe = testDeManoeuvreDu(get, coque, p.distance)
    ? { difficulte: difficulteDuRole(!!p.participants[0]?.cumul), metres: p.distance, auPlus: mouvementEnVol(get, coque), drDEchec: pointeDeVitesse.drDEchec, altitude: tempete.altitudePerdue.dice } : null;
  return { pointe, distance: {
    geste: gesteDuReglage('manoeuvreDuNavire', 'distance'), libelle: libelleDuReglage('manoeuvreDuNavire', 'distance', catalogue), courante: p.distance,
    bornes: { min: 0, max, pas: Math.max(1, Math.min(sceneMetresPerTile(s.scene), max)) },
  } };
}

/** La manœuvre en attente se fait-elle sans Test (`testDeManoeuvreDu`) ? DPG 28 l.19-21 */
export const manoeuvreSansTest = (s: Jeu & Partial<CatalogueDeLaPartie>): boolean => fenetreDeManoeuvre(s)?.pointe === null;

/** L'issue de la manœuvre `p` de `ship`, tous ses jets tombés : celle du Test d'équipage d'un bateau (`maneuverCrewTotal`), celle du
 *  Test du pilote d'un aéronef en pointe de vitesse ; `null` sans Test (`testDeManoeuvreDu`). MDG 14 l.13 ; DPG 28 l.19 ; DPG 29 l.58 */
export function issueDeLaManoeuvre(get: Parameters<typeof propulsionEnJeu>[0], ship: Combatant, p: PendingShipManeuver): ManeuverResult | null {
  if (!testDeManoeuvreDu(get, ship, p.distance)) return null;
  const { travelPlan, catalogue: cat } = get();
  const voie = voieEnVigueur(ship, travelPlan, cat);
  const retenue = propulsionEnJeu(get, ship).propulsion.id;
  const vent = ventSurLaCoque(get(), ship);
  if (p.distance === undefined) return deriveManeuverFromCrew(ship, maneuverCrewTotal(p.participants, p.essentialRoleId, p.undercrew, p.extraDR), voie, cat, retenue, vent);
  const jet = p.participants[0]?.result ?? ECHEC_SANS_JET;
  return deriveManeuver(ship, { sl: jet.sl, success: estJete(jet) && verdictNaturel(jet) }, voie, cat, retenue, vent);
}

/** Applique une manœuvre d'issue `result`, `null` sans Test : la réussite vire de `turnSteps` crans (`virerLeNavire`), et le
 *  navire avance le long de son cap (`avancerLeNavire`) ; sans propulsion ni barre, le virage demandé est refusé. Un aéronef
 *  avance de toute la `distance` choisie, sans Test comme à une pointe de vitesse réussie ; ratée, elle avance d'un bateau, et
 *  de loin, coûte de l'altitude (`altitudePerdue`). Sa manœuvre du Round est faite (`appareilAManoeuvre`), les cases qu'il
 *  quitte survolées (`BattleState.survolees`).
 *  MDG 13 l.49-75, l.651, l.727 ; MSRC 07 l.38, l.117 ; DPG 28 l.19-21 ; DPG 29 l.54, l.58 */
export function applyShipManeuver(get: Get, set: Set, shipId: string, result: ManeuverResult | null, turnSteps: number, distance?: number): void {
  const { travelPlan, catalogue: cat } = get();
  const ship = garanti(inBattleId(get().battle, shipId), shipId, 'applyShipManeuver');
  const voie = voieEnVigueur(ship, travelPlan, cat);
  if ((!result || result.success) && obeitALaBarre(ship, cat)) get().virerLeNavire(shipId, turnSteps);
  else if (turnSteps && controlsCombatant(get(), ship) && !obeitALaBarre(ship, cat)) refuserGeste(get, set, { motif: 'virageSansBarre' });
  else if (turnSteps && controlsCombatant(get(), ship) && auGreDuCourant(shipManeuverParams(ship, voie, cat).propulsionBloquee, voie, cat)) refuserGeste(get, set, { motif: 'virageSansPropulsion' });
  const progression = result ? metresParPoint(voie, cat) * result.movement : 0;
  const metres = distance === undefined ? progression : !result || result.success ? distance : Math.min(distance, progression);
  const depart = structuredClone(inBattleId(get().battle, shipId)?.pos); // #2097
  const cases = get().avancerLeNavire(shipId, casesDansLaPortee(metres, sceneMetresPerTile(get().scene)));
  if (distance !== undefined && result && !result.success && result.dr <= -navigationAerienne(cat).pointeDeVitesse.drDEchec)
    pousserPourLaCoque(get, set, shipId, {}, (commun, index) => altitudePerdue(get, ship, { ...commun, id: `altitude-perdue-pointe-${index}`, stake: stakeRef('combat', POINTE_DE_VITESSE, undefined, cat) }));
  if (estUnAeronef(ship.creatureId, cat)) {
    const { gx, gy } = DIR8_DELTA[capEnCombat(get(), shipId) ?? 'N'];
    const passees = depart ? Array.from({ length: cases }, (_, i) => ({ ...depart, x: depart.x + gx * i, y: depart.y + gy * i })) : [];
    set((s) => ({ battle: s.battle && {
      ...s.battle, crewActed: withCrewActed(s.battle.crewActed, shipId, [shipId]),
      survolees: { ...s.battle.survolees, [shipId]: [...(s.battle.survolees?.[shipId] ?? []), ...passees] },
    } }));
  }
  reparationTemporaireApresLaManoeuvre(get, set, ship);
}

/** La manœuvre du navire `shipId` par son meilleur barreur (`bestHelmsman`), au Test qu'elle demande (`testDeManoeuvreDu`), pour
 *  virer de `turnSteps` crans et, d'un aéronef, avancer de `distance` mètres ; sans barreur, le refus est dit, un bateau échoue sans
 *  jet et un aéronef ne manœuvre pas. MDG 13 l.115-119 ; LDB 09 l.30 ; DPG 28 l.19-21 ; EER 014 l.7 */
export function manoeuvrerParLeBarreur(get: Get, set: Set, shipId: string, turnSteps: number, distance?: number): void {
  const { battle, catalogue, travelPlan } = get();
  const ship = garanti(inBattleId(battle, shipId), shipId, 'manoeuvrerParLeBarreur');
  const test = { skill: navigationDuNavire(get, ship) };
  const equipage = (ship.crewIds ?? []).flatMap((id) => inBattleId(battle, id) ?? []);
  const barreur = bestHelmsman(equipage, test.skill, catalogue);
  if (!barreur) {
    journaliser(get, set, [entreeDeRefus(refusPersonneNePeutTenter(test))], 'deplacement', { actorId: shipId });
    if (distance === undefined) applyShipManeuver(get, set, shipId, maneuverSansJet(ship, voieEnVigueur(ship, travelPlan, catalogue), catalogue, propulsionEnJeu(get, ship).propulsion.id, ventSurLaCoque(get(), ship)), turnSteps);
    return;
  }
  if (!testDeManoeuvreDu(get, ship, distance)) return applyShipManeuver(get, set, shipId, null, turnSteps, distance);
  const pointe = distance !== undefined;
  const modificateurDR = drDuCritiqueDeNavire(ship, test.skill, catalogue);
  openRoll(get, set, {
    side: { actorId: barreur.id }, test: { ...test, ...(pointe ? { contexte: 'pointeDeVitesse' } : {}) }, difficulty: 'intermediaire', actionLabel: refLabel('actions', { id: entreeDeManoeuvre(ship, catalogue) }, undefined, catalogue),
    stake: stakeRef('combat', pointe ? POINTE_DE_VITESSE : MANOEUVRE_DU_BARREUR, undefined, catalogue),
  }, MANOEUVRE_DU_BARREUR, { hullId: shipId, turnSteps, ...(distance === undefined ? {} : { distance }), ...(modificateurDR ? { modificateurDR } : {}) });
}

const MANOEUVRE_DU_BARREUR = 'manoeuvre-du-barreur';
/** L'enjeu d'une pointe de vitesse (`stakes.json`), son Test et l'altitude qu'elle coûte. DPG 29 l.58 */
const POINTE_DE_VITESSE = 'pointe-de-vitesse';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [MANOEUVRE_DU_BARREUR] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** MDG 13 l.68-75, l.115-119 */
    [MANOEUVRE_DU_BARREUR]: (get, set, step) => {
      const { battle, catalogue, travelPlan } = get();
      const ship = inBattleId(battle, String(step.meta?.hullId));
      if (!ship || !step.result) return;
      applyShipManeuver(get, set, ship.id, deriveManeuver(ship, step.result, voieEnVigueur(ship, travelPlan, catalogue), catalogue, propulsionEnJeu(get, ship).propulsion.id, ventSurLaCoque(get(), ship)), Number(step.meta?.turnSteps), step.meta?.distance === undefined ? undefined : Number(step.meta.distance));
      journaliser(get, set, rompreAuTestManque(get, set, ship, 'manoeuvre', step.result), 'etat', { actorId: ship.id });
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;

/** Le plus grand virage d'une manœuvre, en crans d'octant : un quart de tour (valeur maison, #6523). MDG 13 l.49-75,
 *  l.113-119 */
const VIRAGE_MAXIMAL = 2;

/** Les virages qu'admet la pose du navire `id` de `scene`, en crans d'octant signés (> 0 tribord) : un pas parmi les
 *  caps de sa pose, les cardinaux d'un navire posé par ses ponts (`CAPS_DES_PONTS`), les huit d'une coque en jeton,
 *  jusqu'à `maximum`. PUR. */
export function viragesAdmis(scene: Scene | null | undefined, id: string, cat: Catalogue = catalogueDuProcessus(), maximum = VIRAGE_MAXIMAL): readonly number[] {
  const pas = estPoseParSesPonts(scene, id, cat) ? DIR8_ORDER.length / CAPS_DES_PONTS.length : 1;
  return Array.from({ length: (2 * maximum) / pas + 1 }, (_, i) => i * pas - maximum);
}

/** `c` tire-t-il le navire `hull` (`tireLaCoque`) ? TOS 24 l.9 */
const tireLeNavire = (hull: Combatant | undefined, c: Combatant, cat: Catalogue): boolean =>
  !!hull && !!hull.crewIds?.includes(c.id) && estNavire(hull, cat) && tireLaCoque(c, cat);

/** Les bêtes du navire `hull`, qui vient de bouger, reprennent leur place devant sa proue (`autoFormCrews`) ; l'Engagement avec
 *  qui n'est plus au contact est rompu. TOS 24 l.9-19 */
function ramenerLAttelage(get: Get, hull: Combatant): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene) return;
  const deplacees = autoFormCrews(battle.combatants, scene, (h) => capEnCombat(get(), h.id), cat, hull);
  for (const { mobile } of deplacees) for (const f of adversairesEngages({ active: mobile, battle }, cat)) if (!auContact(scene, mobile, f, cat)) desengagerLeCouple(battle, mobile, f);
  emettreLaFormation(deplacees, hull.id);
}

/** Porte le navire posé `id` à la pose `vers` (`deplacerLeNavire`) et, avec lui, le groupe posé sur ses ponts (`partyPos`)
 *  et, en combat, les combattants à son bord (`translaterFormation`) ; `false` si l'un d'eux n'y trouve pas sa place ou si ses ponts n'y tiennent pas, rien
 *  n'ayant bougé. */
export function porterLeNavire(get: Get, set: Set, id: string, vers: PoseDemandee): boolean {
  const { battle, catalogue: cat } = get();
  const scene = garanti(get().scene, id, 'scène du navire posé');
  const auteur = garanti(sceneAuteurDuRegistre(scene.id), scene.id, 'scène auteur du navire posé');
  const d = deplacementDuNavire(scene, id, vers, cat);
  const arrivee = deplacerLeNavire(scene, auteur, id, vers, cat);
  if (!d || !arrivee) return false;
  const hull = inBattleId(battle, id);
  const combatants = (battle?.combatants ?? []).filter((c) => !tireLeNavire(hull, c, cat));
  const aBord = combatants.filter((c) => c.id !== id && c.pos && d.bord.has(`${c.pos.x},${c.pos.y},${c.pos.z ?? 0}`)).map((c) => c.id);
  const deplaces = translaterFormation(combatants, arrivee, aBord, d.carte);
  if (!deplaces) return false;
  const { partyPos } = get();
  const groupeABord = d.bord.has(`${partyPos.x},${partyPos.y},${partyPos.z ?? 0}`);
  set({ scene: arrivee, ...(groupeABord ? { partyPos: { ...partyPos, ...d.carte(partyPos) } } : {}) });
  if (hull?.pos) {
    deplaces.unshift({ mobile: hull, depart: { ...hull.pos } });
    placeCombatant(hull, arrivee, hull.pos, cat);
  }
  emettreLaFormation(deplaces, id);
  if (hull?.pos) ramenerLAttelage(get, hull);
  return true;
}

/** Le refus de la pose `vers` du navire posé `hull` (`refusDeLaPose`), ou `null` quand il s'y porte (`porterLeNavire`). */
export function manoeuvrerLeNavirePose(get: Get, set: Set, hull: Combatant, vers: PoseDemandee): RefusDePose | null {
  const { battle, catalogue: cat } = get();
  const scene = garanti(get().scene, hull.id, 'scène du navire posé');
  const auteur = garanti(sceneAuteurDuRegistre(scene.id), scene.id, 'scène auteur du navire posé');
  const refus = refusDeLaPose(scene, auteur, hull.id, vers, (battle?.combatants ?? []).filter((c) => !tireLeNavire(hull, c, cat)), cat);
  return refus ?? (porterLeNavire(get, set, hull.id, vers) ? null : { kind: 'occupee' });
}

const memoriserSansLaCoque = memoByRefDeps<Scene, Scene>();
/** `scene` sans l'entité de la coque terrestre `id`, qui y bloque les cases qu'elle quitte (`aUnCorpsSolide`, #4471). */
const sansLaCoque = (scene: Scene, id: string): Scene =>
  memoriserSansLaCoque(scene, [id], () => ({ ...scene, entities: scene.entities.filter((e) => e.id !== id) }));

/** Ceux de `combatants` qui tiennent une station à bord de la coque `id` (`vehiculeDeBord`), morts compris. */
const gensDeLaCoque = (combatants: readonly Combatant[], id: string, cat: Catalogue): Combatant[] =>
  combatants.filter((c) => vehiculeDeBord(combatants, c, cat)?.id === id);

/** La coque terrestre `hull` va-t-elle en ligne droite de `de` à `vers` : à chaque pas, chaque case de son empreinte passe à pied à la suivante
 *  (`walkNeighbors`), qu'aucun combattant hors d'elle et de ses gens ne tient ; au déplacement libre, son corps y glisse droit,
 *  sans rien heurter (`MarcheDansLEspace.glisser`). SWC 05 ; #7491 */
export function laCoqueTient(scene: Scene, battle: Pick<BattleState, 'combatants'>, hull: Combatant, de: Pt, vers: Pt, cat: Catalogue): boolean {
  const libre = sansLaCoque(scene, hull.id), z = hull.pos?.z ?? 0;
  const siens = new Set([hull.id, ...gensDeLaCoque(battle.combatants, hull.id, cat).map((c) => c.id)]);
  const autre = (c: Combatant): boolean => !siens.has(c.id);
  if (scene.deplacement === 'libre') {
    const marche = espaceDeLaScene(libre, cat).pour(rayonDuCorps(hull, sceneMetresPerTile(scene), cat));
    return marche.glisser({ ...de, z }, vers, corpsEnPlace(libre, battle.combatants, hull.altitude, autre, cat)).heurte === null;
  }
  const prises = casesTenues(battle.combatants, hull.altitude, autre), pas = chebyshev(de, vers);
  const [dx, dy] = [(vers.x - de.x) / pas, (vers.y - de.y) / pas];
  return Array.from({ length: pas }, (_, i) => footprintTiles({ x: de.x + i * dx, y: de.y + i * dy }, footprintN(hull, cat))).flat().every(({ x, y }) =>
    !prises.has(tileKey(x + dx, y + dy, z)) && walkNeighbors(libre, z ? { x, y, z } : { x, y }, cat).some((v) => v.x === x + dx && v.y === y + dy && (v.z ?? 0) === z));
}

/** Porte la coque terrestre `id` à la pose `vers` : son entité de scène, son combattant et ses gens
 *  (`translaterFormation`), dont l'Engagement avec qui n'est plus au contact est rompu ; `false` si l'un d'eux n'y trouve pas sa
 *  place, rien n'ayant bougé. Les corps `traverses` ne les arrêtent pas : sous l'arrivée, chacun se dégage (`degagerDeDessous`,
 *  `maison`). #7491 */
export function porterLaCoque(get: Get, set: Set, id: string, vers: PoseDemandee, traverses: readonly Combatant[] = []): boolean {
  const { catalogue: cat } = get();
  const battle = garanti(get().battle, id, 'combat de la coque');
  const scene = garanti(get().scene, id, 'scène de la coque');
  const hull = garanti(inBattleId(battle, id), id, 'coque portée');
  const depart = { ...garanti(hull.pos, id, 'case de la coque') };
  const gens = gensDeLaCoque(battle.combatants, id, cat);
  const deplaces = translaterFormation(battle.combatants.filter((c) => !traverses.includes(corpsQuiPorte(battle.combatants, c))), sansLaCoque(scene, id), gens.map((c) => c.id), decalage(vers.pos.x - depart.x, vers.pos.y - depart.y));
  if (!deplaces) return false;
  const arrivee: Scene = { ...scene, entities: scene.entities.map((e) => (e.id === id ? { ...e, pos: { x: vers.pos.x, y: vers.pos.y }, facing: vers.facing } : e)) };
  set({ scene: arrivee });
  placeCombatant(hull, arrivee, hull.pos!, cat);
  for (const c of traverses) if (!isOutOfAction(c, cat)) degagerDeDessous(get, set, hull, c);
  for (const c of [hull, ...gens]) for (const f of adversairesEngages({ active: c, battle }, cat)) {
    if (!gens.includes(f) && !auContact(arrivee, hull, f, cat)) desengagerLeCouple(battle, c, f);
  }
  if (hull.pos!.x !== depart.x || hull.pos!.y !== depart.y) emettreLaFormation([{ mobile: hull, depart }, ...deplaces], id);
  return true;
}

/** Le navire `hull`, au cap `dir`, percute `victim` de sa proue (MDG 13 l.444-464) : collision FRONTALE si la victime
 *  tient un cap opposé à un octant près, frappée en `struck` ; les Dégâts des deux coques passent par
 *  `applyShipCollision`, ses lignes au journal du combat. */
function percuter(get: Get, set: Set, hull: Combatant, victim: Combatant, dir: Dir8, struck: CollisionShip['struck']): void {
  const etat = get();
  const opp = rotateDir8(dir, 4);
  const vf = capEnCombat(etat, victim.id);
  const frontal = vf === opp || vf === rotateDir8(opp, 1) || vf === rotateDir8(opp, -1);
  const voie = voieEnVigueur(hull, etat.travelPlan, etat.catalogue);
  const retour = applyShipCollision(hull, victim, voie, { ramProue: true, frontal, struck }, get().forgerUnId);
  journaliser(get, set, retour.lines, 'deplacement', { actorId: hull.id, targetId: victim.id });
}

export function creerActionsDeManoeuvre(get: Get, set: Set) {
  return {
    virerLeNavire: (shipId, turnSteps) => {
      const etat = get();
      const { battle, scene, catalogue: cat } = etat;
      const cur = capEnCombat(etat, shipId);
      if (!cur) return; // navire sans cap initial → rien à virer
      const next = rotateDir8(cur, turnSteps);
      const ship = garanti(inBattleId(battle, shipId), shipId, 'navire viré');
      if (estPoseParSesPonts(scene, shipId, cat)) {
        const ent = garanti(scene!.entities.find((e) => e.id === shipId), shipId, 'entité du navire viré');
        const refus = manoeuvrerLeNavirePose(get, set, ship, { pos: ent.pos, facing: next });
        if (refus) return void refuserGeste(get, set, { motif: 'pose', pose: refus.kind, navire: nomDe(ship) });
      } else if (seMontreParLeMonde(scene, shipId, cat)) {
        if (!porterLaCoque(get, set, shipId, { pos: garanti(ship.pos, shipId, 'case de la coque virée'), facing: next })) return void refuserGeste(get, set, { motif: 'formationBloquee' });
      }
      else {
        set({ facing: { ...etat.facing, [shipId]: next } });
        ramenerLAttelage(get, ship);
      }
      // Re-mappe TOUS les arcs de bordée d'un coup : firedAttackBlock / targeting relisent son cap (`capEnCombat`).
      journaliser(get, set, [], 'deplacement', { extra: [evDuGeste('deplacement', { id: ship.id, nom: nomDe(ship) }, { verbe: 'virerDeBord', cap: next })] });
      bus.emit(EVT.SCENE_DIRTY);
    },
    avancerLeNavire: (shipId, cases, vers, traverses = [], aReculons) => {
      const etat = get();
      const { battle, scene, catalogue: cat } = etat;
      const cap = vers ?? capEnCombat(etat, shipId);
      const hull = inBattleId(battle, shipId);
      if (!battle || !hull?.pos || !cap) return 0;
      if (!vers && battle.zones?.some((z) => z.retenus?.[shipId] !== undefined)) {
        refuserGeste(get, set, { motif: 'corpsImmobile', qui: nomDe(hull) });
        return 0;
      }
      if (estUnAeronef(hull.creatureId, cat) && !hull.altitude) {
        refuserGeste(get, set, { motif: 'auSol', qui: nomDe(hull) });
        return 0;
      }
      const dir = aReculons ? rotateDir8(cap, 4) : cap;
      const d = DIR8_DELTA[dir];
      let moved = 0;
      let victim: Combatant | undefined;
      let struck: CollisionShip['struck'];
      if (estPoseParSesPonts(scene, shipId, cat)) {
        // Pas à pas le long du cap : le dernier pas libre (`refusDeLaPose`), avant ce qui l'arrête.
        const ent = garanti(scene!.entities.find((e) => e.id === shipId), shipId, 'entité du navire');
        const auteur = garanti(sceneAuteurDuRegistre(scene!.id), scene!.id, 'scène auteur du navire posé');
        const poseA = (n: number): PoseDemandee => ({ pos: { x: ent.pos.x + d.gx * n, y: ent.pos.y + d.gy * n }, facing: cap });
        let refus: RefusDePose | null = null;
        const autres = battle.combatants.filter((c) => !tireLeNavire(hull, c, cat));
        for (let step = 1; step <= Math.max(0, cases) && !refus; step++) {
          refus = refusDeLaPose(scene!, auteur, shipId, poseA(step), autres, cat);
          if (!refus) moved = step;
        }
        if (refus?.kind === 'collision') {
          victim = inBattleId(battle, refus.victime);
          struck = zoneFrappee(scene!, refus.victime, refus.contact, cat);
        }
        const bloque = moved > 0 ? manoeuvrerLeNavirePose(get, set, hull, poseA(moved)) : refus?.kind === 'collision' ? null : refus;
        if (bloque) {
          refuserGeste(get, set, { motif: 'pose', pose: bloque.kind, navire: nomDe(hull) });
          return 0;
        }
      } else if (scene && seMontreParLeMonde(scene, shipId, cat)) {
        // Pas à pas le long du cap : au dernier pas où la coque tient (`laCoqueTient`), au contact de ce qui l'arrête.
        const depart = { x: hull.pos.x, y: hull.pos.y }, pas = scene.deplacement === 'libre' ? 1 / Math.hypot(d.gx, d.gy) : 1;
        const a = (n: number): Pt => ({ x: depart.x + d.gx * pas * n, y: depart.y + d.gy * pas * n });
        const corps = [...new Set(battle.combatants.filter((c) => traverses.includes(c.id)).map((c) => corpsQuiPorte(battle.combatants, c)))];
        const obstacles = { combatants: battle.combatants.filter((c) => !corps.includes(corpsQuiPorte(battle.combatants, c))) };
        while (moved < cases && laCoqueTient(scene, obstacles, hull, a(moved), a(Math.min(cases, moved + 1)), cat)) moved = Math.min(cases, moved + 1);
        if (moved > 0 && !porterLaCoque(get, set, shipId, { pos: a(moved), facing: cap }, corps)) {
          moved = 0;
          refuserGeste(get, set, { motif: 'formationBloquee' });
        }
      } else {
        if (porteParLaScene(hull)) {
          refuserGeste(get, set, { motif: 'corpsImmobile', qui: nomDe(hull) });
          return 0;
        }
        // Autres NAVIRES percutables (≠ self, pos connue) : une tuile occupée par un navire arrête l'avance ADJACENT
        // (pas de chevauchement) et déclenche la collision (MDG 13 l.423-465), à la même altitude (LDB 85 l.437).
        const otherHulls = battle.combatants.filter((c) => c.id !== shipId && estNavire(c, cat) && c.pos && (c.altitude ?? 0) === (hull.altitude ?? 0));
        const hullAt = (x: number, y: number) => otherHulls.find((c) => footprintsOverlap({ x, y }, footprintN(hull, cat), c.pos!, footprintN(c, cat)));
        // Avance PAS-À-PAS le long du cap : on s'arrête au dernier pas libre — sortie de la zone jouable OU coque devant.
        for (let step = 1; step <= Math.max(0, cases); step++) {
          const nx = hull.pos.x + d.gx * step, ny = hull.pos.y + d.gy * step;
          if (scene && !dansLaZoneJouable(scene, nx, ny)) break;
          const hit = hullAt(nx, ny);
          if (hit) { victim = hit; break; } // coque devant → stop adjacent (moved = step − 1)
          moved = step;
        }
        // Coque + équipage À BORD : formation rigide (`translaterFormation`), qui refuse une arrivée invalide ; le
        // navire s'arrête alors au dernier pas où toute la formation passe, sans percuter. MÊME patron de commit que
        // le mouvement de combat (combatSlice : ANIM_MOVE).
        const voulu = moved, sansAttelage = battle.combatants.filter((c) => !tireLeNavire(hull, c, cat));
        let deplaces: ReturnType<typeof translaterFormation> = null;
        while (moved > 0 && !(deplaces = translaterFormation(sansAttelage, scene, [hull.id, ...hull.crewIds ?? []], decalage(d.gx * moved, d.gy * moved)))) {
          moved--;
          victim = undefined;
        }
        emettreLaFormation(deplaces ?? [], hull.id);
        if (deplaces) ramenerLAttelage(get, hull);
        if (moved === 0 && voulu > 0) refuserGeste(get, set, { motif: 'formationBloquee' });
      }
      if (moved > 0) journaliser(get, set, [], 'deplacement', { extra: [evDuGeste('deplacement', { id: hull.id, nom: nomDe(hull) }, { verbe: aReculons ? 'reculer' : 'avancer', cases: moved, ...echelleDuFait(scene), cap: dir })] });
      if (victim) percuter(get, set, hull, victim, dir, struck);
      if (moved > 0 || victim) { set({ battle: { ...get().battle! } }); bus.emit(EVT.SCENE_DIRTY); }
      return moved;
    },
  } satisfies FabriqueDuNoyau;
}
