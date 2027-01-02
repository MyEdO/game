/**
 * MANŒUVRE NAVALE jouable (MDG 61 l.13-39, MDG 62 l.3-9 ; MDG 72 l.9) : le Test de Navigation du barreur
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
  ECHEC_SANS_JET,
} from '../engine/tests';
import { peutTenter, refusPersonneNePeutTenter } from '../engine/skills';
import { controlsCombatant } from './netOwnership';
import { resolveShipManeuver, type ShipManeuverOutcome } from '../engine/shipNavigation';
import { contenanceDuNavire, navalMoveMod, navalMoveMult, navalSkillTestDR, navalTestTypeDR } from '../engine/navalTraits';
import { cargoOverload } from '../engine/seaVoyage';
import { estUnAeronef, navigationAerienne, PIEDS_PAR_YARD } from '../engine/airNavigation';
import {
  drDuCritiqueAuTestDEquipage,
  drDuCritiqueDeNavire,
  lignesDeLaBarre,
  obeitALaBarre,
  occupantsExposes,
  propulsionAvarieeDuNavire,
  remorqueDuBord,
  tireLaCoque,
  plafondEnVigueur,
} from '../engine/shipCritical';
import { crewTestSuccess } from '../engine/crewMorale';
import { autoFormCrews, emettreLaFormation, placementPenalty, translaterFormation, vehiculeDeBord } from './monde/shipPostes';
import { placeCombatant } from './monde/spawn';
import { sceneAuteurDuRegistre } from './monde/registreDesScenes';
import { deplacerLeNavire } from './monde/sceneInstance';
import { decalage } from './translationDeLaScene';
import type { CollisionShip, ChocDeNavires } from '../engine/collision';
import { inBattleId } from './monde/combatants';
import { combatantAtTile } from './monde/combatGeometry';
import { dansLaZoneJouable, type Scene } from './monde/scene';
import { echelleDuFait, sceneMetresPerTile } from '../geometry/grid';
import { casesDansLaPortee, chebyshev } from '../engine/grid';
import type { ActionCtx } from './gestesOfferts';
import { catalogueDu } from '../engine/catalogueDu';
import { garanti } from '../lib/garanti';
import { altitudePerdue } from './altitudeDuVol';
import { pousserPourLaCoque, rompreAuTestManque } from './critiqueDeNavire';
import { reparationTemporaireApresLaManoeuvre } from './voyageEnMer/reparationTemporaire';
import { refuserGeste } from './refusVisible';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { estNavire, metresParPoint, procedureDeLaVoie, voieEnVigueur } from '../engine/coque';
import { riverDriftKm } from '../engine/riverNavigation';
import { membresExposes } from './registresDuBord';
import {
  navigationDuNavire,
  withCrewActed,
  drPlatsDEquipage,
} from './shipCrew';
import { propulsionEnJeu, ventSurLaCoque } from './conseilDeBord';
import { windAdjustedM, type WindEffectCell } from '../engine/navigationAuVent';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { Combatant, LigneDeDR } from '../engine/types';
import { isOutOfAction } from '../engine/poseDesEtats';
import type { Get, Set } from './flowTypes';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';

import { rotateDir8, DIR8_DELTA, DIR8_ORDER, type Dir8 } from '../geometry/dir8';
import { bus, EVT } from './bus';
import { evDuGeste, journaliser } from './combatLog';
import { auContact, footprintN, footprintsOverlap, footprintTiles, porteParLaScene, rayonDuCorps } from './monde/footprint';
import { casesTenues, corpsEnPlace } from './monde/combatGeometry';
import { espaceDeLaScene } from './monde/espaceDeLaScene';
import { tileKey, walkNeighbors, type Pt, pointDeCase, trajetDroit } from './monde/path';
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
import { jouerLesDeclencheursDuCombat } from './effets/declencheurs';
import { openPartyTest, choiceStep, idDansLaSequence, jouerLaSequence, monoStep} from './rollSeam';
import { type GroupeDuTest, testeurPrevu } from './jetDeGroupe';
import { accompagneALaBarre } from './testDeBarre';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { FabriqueDuNoyau } from './machinerieDuNoyau'; // défini côté pendings (neutre) — cf. quarantaine #328
import { eauxProfondes } from '../engine/nage';
import { maxBy } from '../engine/pick';
import { t } from '../i18n';
import type { BuiltCascadeStep } from './stepBrand';

/** `ManeuverResult` d'un Test d'ÉQUIPAGE : le total d'équipage tient lieu de DR de Navigation ; `success` =
 *  `crewTestSuccess` du DR final, Man compris (MDG 72 l.9, MDG 73 l.21). Le déplacement suit la Progression. PUR. */
export function deriveManeuverFromCrew(ship: Combatant, crewTotal: number, voie: string | undefined, cat: Catalogue = catalogueDuProcessus(), retenue?: string, vent?: WindEffectCell,
): ManeuverResult {
  const params = shipManeuverParams(ship, voie, cat, retenue, vent);
  const out = progressionDeLaManoeuvre(params, crewTotal, undefined, cat);
  return { ...out, success: crewTestSuccess(out.dr, cat) && !auGreDuCourant(params.propulsionBloquee, voie, cat) };
}

/** Le groupe qui tient la barre de `ship` en bataille : l'équipage présent (`occupantsExposes`), un seul barreur. LDB 16 l.113 */
export const aLaBarre = ({ battle, catalogue }: Pick<Jeu, 'battle'> & CatalogueDeLaPartie, ship: Combatant): GroupeDuTest =>
  ({ membres: occupantsExposes((ship.crewIds ?? []).flatMap((id) => inBattleId(battle, id) ?? []), catalogue), sansSoutien: true });

/** Quelqu'un en état sert-il la coque `ship` : à son bord (`aLaBarre`), ou parmi les gens du navire de campagne (`membresExposes`) ?
 *  MDG 62 l.9 ; MDG 73 l.73 */
export const coqueServie = (s: Parameters<typeof aLaBarre>[0] & Parameters<typeof membresExposes>[0], ship: Combatant): boolean =>
  aLaBarre(s, ship).membres.length > 0 || (!!s.vessel && estLeNavireDeCampagne(ship, s.vessel) && membresExposes(s).length > 0);

/** `coque` est-elle un navire que quelqu'un sert (`coqueServie`), au contexte `ctx` d'une action ? MDG 62 l.9 ; MDG 73 l.73 */
export const navireServi = (ctx: Pick<ActionCtx, 'state' | 'battle' | 'catalogue'>, coque: Combatant): boolean => {
  const { battle } = ctx, catalogue = catalogueDu(ctx);
  return estNavire(coque, catalogue) && coqueServie({ ...garanti(ctx.state, coque.id, 'état de la partie'), battle, catalogue }, coque);
};

export interface ManeuverResult extends ShipManeuverOutcome {
  /** Issue du virage = issue du Test qui le porte : Test individuel (LDB 12 l.11), Test d'équipage
   *  (MDG 72 l.9, MDG 73 l.21) ; un bateau au gré du courant ne vire pas (MSRC 28 l.22, MSRC 29 l.35-39). */
  success: boolean;
}

/** Paramètres de Manœuvre d'un navire, lus en DONNÉE (facette `ship` de `vehicles.json` + Traits/Améliorations
 *  + répartition des pièces). PUR — `M`/`Man`/`extraDR` EFFECTIFS (Lissage, Peu maniable, déséquilibre des bords).
 *  `extraDR` NE PORTE PAS le `skillDRBonus` ciblé `crewTestType:"manoeuvre"` (#221) — SOURCE UNIQUE de son addition :
 *  `rangeesDEquipage` (`bandeDEquipage.ts`) pour le Test d'équipage, `deriveManeuver` pour le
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
  const enVigueur = garanti(
    propulsionAvarieeDuNavire(ship.creatureId, ship.upgrades, voie, ship, retenue, cat),
    ship.creatureId, 'propulsion du navire',
  );
  const { m: baseM, avarie, propulsion } = enVigueur;
  const remorque = remorqueDuBord(ship, enVigueur, vent, cat);
  const competence = remorque?.competence ?? enVigueur.competence;
  const procedure = procedureDeLaVoie(voie, cat);
  // Répartition des pièces, hors de la voie des airs (MDG 57 l.67-68 ; DPG 29 l.34-40) : un bord surchargé pénalise −1/−2 M, Man ET DR de Navigation
  // (trois colonnes RAW DISTINCTES → cumulées). Sans Contenance connue → aucune pénalité.
  const place = contenance && procedure !== 'air'
    ? placementPenalty((ship.postes ?? []).flatMap((p) => (p.side ? [{ side: p.side, weight: p.item.enc }] : [])), contenance)
    : { m: 0, man: 0, navDR: 0 };
  // SURCHARGE de la cale (MDG 54 l.71-76, DISTINCT du déséquilibre de bord) : −1/−2/−3 M ET DR Manœuvre par
  // palier d'Encombrement supplémentaire (`ship.cargoEnc` recopié de `CampaignVessel.cargo`). Cumulée aux autres.
  const overload = contenance ? cargoOverload(ship.cargoEnc ?? 0, contenance, procedure, cat) : null;
  // « Lissage » → op `moveMod` (M +1, MDG 56 l.97) ; « Peu maniable » → op `skillDRBonus` (Voile/Ramer, −1/niveau,
  // MDG 55 l.65, DISTINCT du Man) — lus en GameOp (`naval-traits.json`, langue unique) sur Traits+Améliorations.
  // #221 : op `skillDRBonus` ciblée par `crewTestType` (ex. « manoeuvre ») — agnostique de skillId, cumulée.
  // « Coque de course » → op `moveScale` (2×M, MSRC 39 l.27) : facteur MULTIPLICATIF appliqué APRÈS les
  // `moveMod` additifs (ordre canonique d'`effectiveMovement`). Le M de VOYAGE (route.speed/travelSpeed) suit un
  // autre modèle et n'en dépend pas — le 2× ne joue qu'ici, où le M du navire pilote la manœuvre tactique.
  const mult = navalMoveMult(ship, cat);
  const mouvement = Math.round(((baseM + navalMoveMod(ship, cat) + (ship.carene?.m ?? 0) + place.m + (overload?.mMod ?? 0)) * mult.num) / mult.den);
  // MDG 63 l.98-136
  const auVent = remorque ? remorque.m : vent ? windAdjustedM(Math.max(0, mouvement), vent, propulsion.vent) : mouvement;
  const { facteurDeVitesse } = avarie;
  const baseApresAvarie = avarie.mMod !== 0 || avarie.facteur !== 1
    ? Math.max(0, (auVent ?? 0) + avarie.mMod) * (avarie.facteur / facteurDeVitesse)
    : auVent ?? 0;
  return {
    baseM: auGreDuCourant(avarie.bloque, voie, cat) ? riverDriftKm(Math.max(0, mouvement), 'aval', cat) : baseApresAvarie,
    propulsionBloquee: avarie.bloque || auVent === null,
    facteurDeVitesse,
    manoeuvre: (entreeDe('vehicles', ship.creatureId, cat)?.manoeuvre ?? 0) + (remorque?.manDR ?? 0) + (ship.carene?.manDR ?? 0) + place.man + (overload?.drDeManoeuvre ?? 0) + drDuCritiqueAuTestDEquipage(ship, 'manoeuvre', cat), // MDG 70 l.100
    extraDR: navalSkillTestDR(ship, competence.id, cat) + (ship.carene?.navDR ?? 0) + place.navDR, // MDG 55 l.65 ; MDG 57 l.65
    competence,
  };
}

/** Une propulsion `bloquee` laisse le bateau au gré du courant de la voie `voie`, que la mer n'a pas. MSRC 28 l.22, MSRC 29 l.35-39 */
const auGreDuCourant = (bloquee: boolean, voie: string | undefined, cat: Catalogue): boolean =>
  bloquee && procedureDeLaVoie(voie, cat) === 'fleuve';

/** MDG 61 l.32-39, MDG 70 l.63-66 ; MSRC 28 l.22 */
function progressionDeLaManoeuvre(params: ManeuverParams, navDR: number, extraDR = params.extraDR, cat: Catalogue = catalogueDuProcessus()): ShipManeuverOutcome {
  const out = resolveShipManeuver(navDR, params.baseM, params.manoeuvre, extraDR, cat);
  return { ...out, movement: params.propulsionBloquee ? params.baseM : out.movement * params.facteurDeVitesse };
}

/** Manœuvre qu'obtient le Test de Navigation `jet` du barreur de `ship` : la réussite du Test fait le virage, son DR modifié
 *  la Progression. PUR. LDB 12 l.11 ; MDG 61 l.32-39, MDG 62 l.9 ; MDG 54 l.51 */
export function deriveManeuver(ship: Combatant, jet: { sl: number; success: boolean }, voie: string | undefined, cat: Catalogue = catalogueDuProcessus(), retenue?: string, vent?: WindEffectCell): ManeuverResult {
  const params = shipManeuverParams(ship, voie, cat, retenue, vent);
  const out = progressionDeLaManoeuvre(params, jet.sl, params.extraDR + navalTestTypeDR(ship, 'manoeuvre', cat), cat);
  return { ...out, success: jet.success && !auGreDuCourant(params.propulsionBloquee, voie, cat) };
}

/** Manœuvre d'un navire que personne ne peut barrer : la Progression au DR d'`ECHEC_SANS_JET`, sans aucun modificateur de
 *  Test. PUR. MDG 54 l.51 ; MDG 61 l.32-39, MDG 62 l.9 ; LDB 09 l.30 ; #2588 Q1 */
export function maneuverSansJet(ship: Combatant, voie: string | undefined, cat: Catalogue = catalogueDuProcessus(), retenue?: string, vent?: WindEffectCell): ManeuverResult {
  const out = progressionDeLaManoeuvre({ ...shipManeuverParams(ship, voie, cat, retenue, vent), manoeuvre: 0 }, ECHEC_SANS_JET.sl, 0, cat);
  return { ...out, success: ECHEC_SANS_JET.success };
}

/** L'entrée d'action qui manœuvre `ship` : celle de l'aéronef, qui prend le Mouvement de son pilote, ou celle du navire.
 *  MDG 72 l.9 ; DPG 29 l.52, l.58 */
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
 *  aéronef, au-delà de son Mouvement, sa pointe de vitesse. MDG 61 l.13-39 ; DPG 28 l.19-21 ; DPG 21 l.31 ; DPG 29 l.58 */
export const testDeManoeuvreDu = (get: Parameters<typeof propulsionEnJeu>[0], coque: Combatant, distance: number | undefined): boolean =>
  distance === undefined || distance > mouvementEnVol(get, coque);

/** Applique une manœuvre d'issue `result`, `null` sans Test : la réussite vire de `turnSteps` crans (`virerLeNavire`), et le
 *  navire avance le long de son cap (`avancerLeNavire`) ; sans propulsion ni barre, le virage demandé est refusé. Un aéronef
 *  avance de toute la `distance` choisie, sans Test comme à une pointe de vitesse réussie ; ratée, elle avance d'un bateau, et
 *  de loin, coûte de l'altitude (`altitudePerdue`). Sa manœuvre du Round est faite (`appareilAManoeuvre`), les cases qu'il
 *  quitte survolées (`BattleState.survolees`).
 *  MDG 61 l.13-39, MDG 69 l.15, MDG 70 l.74 ; MSRC 28 l.22, MSRC 30 l.13 ; DPG 28 l.19-21 ; DPG 29 l.54, l.58 */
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

/** La manœuvre du navire `shipId` par qui tient sa barre (`aLaBarre`), au Test qu'elle demande (`testDeManoeuvreDu`), pour
 *  virer de `turnSteps` crans et, d'un aéronef, avancer de `distance` mètres ; que nul ne sert (`coqueServie`), rien ; sans barreur, le refus est dit, un bateau échoue sans
 *  jet et un aéronef ne manœuvre pas. MDG 62 l.5-9 ; LDB 09 l.30 ; DPG 28 l.19-21 ; EER 014 l.7 */
export function manoeuvrerParLeBarreur(get: Get, set: Set, shipId: string, turnSteps: number, distance?: number): void {
  const { battle, catalogue, travelPlan } = get();
  const ship = garanti(inBattleId(battle, shipId), shipId, 'manoeuvrerParLeBarreur');
  const test = { skill: navigationDuNavire(get, ship) };
  const groupe = aLaBarre(get(), ship);
  if (!coqueServie(get(), ship)) return;
  if (!groupe.membres.some((c) => peutTenter(c, test, catalogue))) {
    journaliser(get, set, [entreeDeRefus(refusPersonneNePeutTenter(test))], 'deplacement', { actorId: shipId });
    if (distance === undefined) applyShipManeuver(get, set, shipId, maneuverSansJet(ship, voieEnVigueur(ship, travelPlan, catalogue), catalogue, propulsionEnJeu(get, ship).propulsion.id, ventSurLaCoque(get(), ship)), turnSteps);
    return;
  }
  if (!testDeManoeuvreDu(get, ship, distance)) return applyShipManeuver(get, set, shipId, null, turnSteps, distance);
  const pointe = distance !== undefined;
  const modificateurDR = drDuCritiqueDeNavire(ship, test.skill, catalogue);
  openPartyTest(get, set, {
    ...groupe, ...test, ...(pointe ? { contexte: 'pointeDeVitesse' } : {}), difficulty: 'intermediaire', actionLabel: refLabel('actions', { id: entreeDeManoeuvre(ship, catalogue) }, undefined, catalogue),
    stake: stakeRef('combat', pointe ? POINTE_DE_VITESSE : MANOEUVRE_DU_BARREUR, undefined, catalogue), surLaCible: lignesDeLaBarre(ship, catalogue),
  }, MANOEUVRE_DU_BARREUR, { hullId: shipId, turnSteps, ...(distance === undefined ? {} : { distance }), ...(modificateurDR ? { modificateurDR } : {}) });
}

export const MANOEUVRE_DU_BARREUR = 'manoeuvre-du-barreur';
/** L'enjeu d'une pointe de vitesse (`stakes.json`), son Test et l'altitude qu'elle coûte. DPG 29 l.58 */
export const POINTE_DE_VITESSE = 'pointe-de-vitesse';

/** Ce que chaque barre tente au moment d'un choc, puis son Test. MDG 66 l.37-40 */
const CONSIGNE_DU_CHOC = 'choc-consigne';
const MANOEUVRE_DU_CHOC = 'choc-manoeuvre';

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [MANOEUVRE_DU_BARREUR, CONSIGNE_DU_CHOC, MANOEUVRE_DU_CHOC] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** MDG 61 l.32-39, MDG 62 l.5-9 */
    [MANOEUVRE_DU_BARREUR]: accompagneALaBarre((get, set, step) => {
      const { battle, catalogue, travelPlan } = get();
      const ship = inBattleId(battle, step.meta?.hullId);
      if (!ship || !step.result) return;
      applyShipManeuver(get, set, ship.id, deriveManeuver(ship, step.result, voieEnVigueur(ship, travelPlan, catalogue), catalogue, propulsionEnJeu(get, ship).propulsion.id, ventSurLaCoque(get(), ship)), garanti(step.meta?.turnSteps, step.id, 'crans de virage'), step.meta?.distance);
      journaliser(get, set, rompreAuTestManque(get, set, ship, 'manoeuvre', step.result), 'etat', { actorId: ship.id });
    }),
    [CONSIGNE_DU_CHOC]: (get, set, step) => {
      const choc = garanti(step.meta?.choc, step.id, 'choc');
      const { barre, hull } = barreDuChoc(get, choc);
      const { catalogue: cat } = get();
      if (step.chosen !== 'limiter' && step.chosen !== 'aggraver') return { insert: etapesDuChoc(get, set, { ...choc, drs: { ...choc.drs, [barre]: 0 } }) };
      const etape = monoStep({
        id: idDansLaSequence(get, `${MANOEUVRE_DU_CHOC}-${hull.id}`, 'combat'), kind: MANOEUVRE_DU_CHOC, icon: 'voyage/navire-a-voile',
        label: t(step.chosen === 'limiter' ? 'opt.choc.limiter' : 'opt.choc.aggraver'),
        groupe: aLaBarre(get(), hull), test: { skill: navigationDuNavire(get, hull) }, ligne: { surLaCible: lignesDeLaBarre(hull, cat), surLeDR: () => drDuNavireALaManoeuvre(get, hull) },
        difficulty: 'intermediaire', stake: stakeRef('combat', MANOEUVRE_DU_CHOC, undefined, cat), meta: { hullId: hull.id, choc: { ...choc, sens: step.chosen } },
      }, cat);
      return { insert: etape ? [etape] : etapesDuChoc(get, set, { ...choc, drs: { ...choc.drs, [barre]: 0 } }) };
    },
    /** « Le nombre de DR générés » : un Test manqué n'en génère aucun. MDG 66 l.37-40 */
    [MANOEUVRE_DU_CHOC]: accompagneALaBarre((get, set, step) => {
      if (!step.result) return;
      const { sens, ...choc } = garanti(step.meta?.choc, step.id, 'choc');
      const { barre, hull } = barreDuChoc(get, choc);
      journaliser(get, set, rompreAuTestManque(get, set, hull, 'manoeuvre', step.result), 'etat', { actorId: hull.id });
      const dr = step.result.success ? Math.max(0, step.result.sl) : 0;
      return { insert: etapesDuChoc(get, set, { ...choc, drs: { ...choc.drs, [barre]: sens === 'limiter' ? -dr : dr } }) };
    }),
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
} satisfies FragmentDeTables;

/** Le plus grand virage d'une manœuvre, en crans d'octant : un quart de tour (valeur maison, #6523). MDG 61 l.13-39,
 *  MDG 62 l.3-9 */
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

/** Pousse chaque nageur que la flottaison du navire posé `id` recouvre dans `scene` à l'eau libre la plus proche ; valeur maison. */
function repousserLesNageurs(combatants: Combatant[], scene: Scene, id: string, cat: Catalogue): void {
  const { flottaison } = provenanceDesNavires(scene, cat), eaux = eauxProfondes(cat), { w } = scene.dimensions;
  for (const c of combatants) {
    const { pos } = c, z = pos?.z ?? 0;
    if (!pos || !c.dansLEau || !footprintTiles(pos, footprintN(c, cat)).some((p) => flottaison.get(`${p.x},${p.y},${z}`) === id)) continue;
    const tenues = casesTenues(combatants, c.altitude, (o) => o.id !== c.id, cat);
    const libres = (scene.layers.find((l) => l.z === z)?.tiles ?? []).flatMap((t, i) => (eaux?.has(t) ? [{ x: i % w, y: Math.floor(i / w) }] : []))
      .filter((p) => !tenues.has(tileKey(p.x, p.y, z)));
    const vers = maxBy(libres, (p) => -chebyshev(p, pos))?.item;
    if (!vers) continue;
    const depart = { ...pos };
    placeCombatant(c, scene, pointDeCase(vers.x, vers.y, z), cat);
    emettreLaFormation([{ mobile: c, depart }], id);
  }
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
  const deplaces = translaterFormation(combatants, arrivee, aBord, d.carte, cat);
  if (!deplaces) return false;
  const { partyPos } = get();
  const groupeABord = d.bord.has(`${partyPos.x},${partyPos.y},${partyPos.z ?? 0}`);
  set({ scene: arrivee, ...(groupeABord ? { partyPos: { ...partyPos, ...d.carte(partyPos) } } : {}) });
  if (hull?.pos) {
    deplaces.unshift({ mobile: hull, depart: { ...hull.pos } });
    placeCombatant(hull, arrivee, hull.pos, cat);
  }
  emettreLaFormation(deplaces, id);
  repousserLesNageurs(combatants, arrivee, id, cat);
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
  const prises = casesTenues(battle.combatants, hull.altitude, autre, cat), pas = chebyshev(de, vers);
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
  const deplaces = translaterFormation(battle.combatants.filter((c) => !traverses.includes(corpsQuiPorte(battle.combatants, c, cat))), sansLaCoque(scene, id), gens.map((c) => c.id), decalage(vers.pos.x - depart.x, vers.pos.y - depart.y), cat);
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

/** Le navire `hull`, au cap `dir`, percute `victim` de sa proue : collision FRONTALE si la victime tient un cap opposé à un octant
 *  près, fuyante si elle tient le même, frappée en `struck`. MDG 66 l.23-43 */
function percuter(get: Get, set: Set, hull: Combatant, victim: Combatant, dir: Dir8, struck: CollisionShip['struck']): void {
  const opp = rotateDir8(dir, 4), vf = capEnCombat(get(), victim.id);
  const frontal = vf === opp || vf === rotateDir8(opp, 1) || vf === rotateDir8(opp, -1);
  const steps = etapesDuChoc(get, set, { causeur: hull.id, victime: victim.id, frontal, fuyante: vf === dir, ...(struck ? { struck } : {}), drs: {} });
  if (steps.length) jouerLaSequence(get, set, { title: steps[0].label!, icon: 'voyage/navire-a-voile', purpose: 'combat', steps });
}

/** Ce que tente la prochaine barre qui n'a pas manœuvré au `choc` ; sans plus aucune, les deux coques encaissent (`applyShipCollision`). Une
 *  barre que personne ne sait tenir n'y met rien. MDG 66 l.37-40 ; LDB 09 l.30 */
function etapesDuChoc(get: Get, set: Set, choc: ChocDeNavires): BuiltCascadeStep[] {
  const { battle, catalogue: cat, travelPlan } = get();
  const barre = (['causeur', 'victime'] as const).find((b) => choc.drs[b] === undefined);
  if (!barre) {
    const [causeur, victime] = [choc.causeur, choc.victime].map((id) => garanti(inBattleId(battle, id), id, 'navire du choc'));
    const { lines } = applyShipCollision(causeur, victime, voieEnVigueur(causeur, travelPlan, cat), { ramProue: true, ...choc }, get().forgerUnId, cat);
    journaliser(get, set, lines, 'deplacement', { actorId: causeur.id, targetId: victime.id });
    return [];
  }
  const hull = garanti(inBattleId(battle, choc[barre]), choc[barre], 'navire du choc');
  const barreur = testeurPrevu(aLaBarre(get(), hull), { skill: navigationDuNavire(get, hull) }, cat);
  if (!barreur) return etapesDuChoc(get, set, { ...choc, drs: { ...choc.drs, [barre]: 0 } });
  return [garanti(choiceStep({
    id: idDansLaSequence(get, `${CONSIGNE_DU_CHOC}-${hull.id}`, 'combat'), kind: CONSIGNE_DU_CHOC, actorId: barreur.id, icon: 'voyage/navire-a-voile',
    label: t('step.choc.consigne', { navire: nomDe(hull) }),
    options: [
      { key: 'limiter', label: t('opt.choc.limiter'), detail: t('opt.choc.limiter.detail') },
      { key: 'aggraver', label: t('opt.choc.aggraver'), detail: t('opt.choc.aggraver.detail') },
      { key: 'laisser', label: t('opt.choc.laisser') },
    ],
    defaultChoice: barre === 'causeur' ? 'aggraver' : 'limiter',
    stake: stakeRef('combat', MANOEUVRE_DU_CHOC, undefined, cat), meta: { choc },
  }), CONSIGNE_DU_CHOC, 'consigne du choc')];
}

/** Le DR que le navire `hull` met à tout Test de Manœuvre de son barreur : sa Manœuvre, ses modificateurs, ceux du type de Test. MDG 54 l.51 ;
 *  MDG 72 l.40-42 ; MDG 74 l.56-71 */
export function drDuNavireALaManoeuvre(get: Get, hull: Combatant): LigneDeDR[] {
  const { catalogue: cat, travelPlan } = get();
  const p = shipManeuverParams(hull, voieEnVigueur(hull, travelPlan, cat), cat, undefined, ventSurLaCoque(get(), hull));
  const dr = p.manoeuvre + p.extraDR + drPlatsDEquipage(get, hull, 'manoeuvre');
  return dr ? [{ label: nomDe(hull), famille: 'jet', dr, ref: { category: 'vehicles', id: garanti(hull.creatureId, hull.id, 'modèle du navire') } }] : [];
}

/** La barre dont c'est le tour au `choc`, et son navire. */
const barreDuChoc = (get: Get, choc: ChocDeNavires) => {
  const barre = choc.drs.causeur === undefined ? 'causeur' : 'victime';
  return { barre, hull: garanti(inBattleId(get().battle, choc[barre]), choc[barre], 'navire du choc') } as const;
};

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
      const origine: Pt = { ...hull.pos };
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
        const corps = [...new Set(battle.combatants.filter((c) => traverses.includes(c.id)).map((c) => corpsQuiPorte(battle.combatants, c, cat)))];
        const obstacles = { combatants: battle.combatants.filter((c) => !corps.includes(corpsQuiPorte(battle.combatants, c, cat))) };
        while (moved < cases && laCoqueTient(scene, obstacles, hull, a(moved), a(Math.min(cases, moved + 1)), cat)) moved = Math.min(cases, moved + 1);
        if (moved > 0 && !porterLaCoque(get, set, shipId, { pos: a(moved), facing: cap }, corps)) {
          moved = 0;
          refuserGeste(get, set, { motif: 'formationBloquee' });
        }
      } else {
        if (porteParLaScene(hull, cat)) {
          refuserGeste(get, set, { motif: 'corpsImmobile', qui: nomDe(hull) });
          return 0;
        }
        // Autres NAVIRES percutables (≠ self, pos connue) : une tuile occupée par un navire arrête l'avance ADJACENT
        // (pas de chevauchement) et déclenche la collision (MDG 66 l.3-44), à la même altitude (LDB 85 l.437).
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
        // le mouvement de combat (combat/gestes/champ.ts : ANIM_MOVE).
        const voulu = moved, sansAttelage = battle.combatants.filter((c) => !tireLeNavire(hull, c, cat));
        let deplaces: ReturnType<typeof translaterFormation> = null;
        while (moved > 0 && !(deplaces = translaterFormation(sansAttelage, scene, [hull.id, ...hull.crewIds ?? []], decalage(d.gx * moved, d.gy * moved), cat))) {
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
      if (moved > 0 && scene) jouerLesDeclencheursDuCombat(get, set, hull, hull, trajetDroit(scene, origine, hull.pos));
      return moved;
    },
  } satisfies FabriqueDuNoyau;
}
