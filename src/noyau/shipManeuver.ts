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
import { entreeDeRefus, type RefusNonTentable } from '../engine/journal';
import {
  rollTest,
  forcedTR,
  easeDifficulty,
  bestForcedRoll,
  ECHEC_SANS_JET,
  ligneSansJet,
  type EchecSansJet,
  cibleDe,
  cibleMesuree,
  bumpSL,
  drCompte,
} from '../engine/tests';
import { rollLine, type RollLineParts } from './ligneDeJet';
import { refusPersonneNePeutTenter } from '../engine/skills';
import { controlsCombatant } from './netOwnership';
import { resolveShipManeuver, type ShipManeuverOutcome } from '../engine/shipNavigation';
import { navalMoveMod, navalMoveMult, navalSkillTestDR, navalTestTypeDR, navalNavTestDR, hullNavalTraits } from '../engine/navalTraits';
import { cargoOverload } from '../engine/seaVoyage';
import { METRES_PAR_POINT_DE_MOUVEMENT } from '../engine/seaNavigation';
import { drDuCritiqueAuTestDEquipage, drDuCritiqueDeNavire, occupantsExposes, propulsionAvarieeDuNavire, tireLaCoque } from '../engine/shipCritical';
import { crewRoleValue, crewRoleTestMods, jetDuRole, capToSuccesMinime, crewTestSuccess } from '../engine/crewMorale';
import { autoFormCrews, emettreLaFormation, placementPenalty, translaterFormation, vehiculeDeBord } from './monde/shipPostes';
import { placeCombatant } from './monde/spawn';
import { sceneAuteurDuRegistre } from './monde/registreDesScenes';
import { deplacerLeNavire } from './monde/sceneInstance';
import { decalage } from './translationDeLaScene';
import type { CollisionShip } from '../engine/collision';
import { inBattleId } from './monde/combatants';
import { dansLaZoneJouable, type Scene } from './monde/scene';
import { echelleDuFait, sceneMetresPerTile } from '../geometry/grid';
import { casesDansLaPortee, chebyshev } from '../engine/grid';
import { garanti } from '../lib/garanti';
import { reparationTemporaireApresLaManoeuvre } from './seaVoyageFlow';
import { refuserGeste } from './refusVisible';
import type { CrewRoleData } from '../data';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { profilNavalDe, estNavire, procedureDeLaVoie, voieEnVigueur } from '../engine/coque';
import { riverDriftKm } from '../engine/riverNavigation';
import { navigationDuNavire, propulsionEnJeu } from './shipCrew';
import { stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { RNG } from '../engine/dice';
import type { Combatant, Difficulty } from '../engine/types';
import { isOutOfAction } from '../engine/conditions';
import type { PairedSense } from '../engine/ops';
import type { BattleState } from './etat';
import type { Get, Set } from './flowTypes';

import type { CrewRoleRoll, ShipManeuverParticipant } from './pendings';
import { rotateDir8, DIR8_DELTA, DIR8_ORDER, type Dir8 } from '../geometry/dir8';
import { bus, EVT } from './bus';
import { evDuGeste, journaliser } from './combatLog';
import { auContact, footprintTiles, footprintN, porteParLaScene, rayonDuCorps } from './monde/footprint';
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

/** Jet d'UN contributeur à son rôle : Test de la compétence du rôle (MDG 14). PUR (RNG injecté). Rend la LIGNE
 *  de la rangée — le jet, ou `ligneSansJet` avec le refus nommé (LDB 09 l.30 ; #2588 Q1). `null` si le
 *  rôle est inconnu. La valeur suit `crewRoleValue` (meilleure compétence du rôle pour ce marin) ;
 *  la porte lit les DR du marin au contexte du Test d'équipage (`jetDuRole`). MDG 09 l.54
 *  `sense` (optionnel) : sens narratif du Test précis (Vigie du phare, MDG 13 l.337) — transmis à `crewRoleValue`. */
export function rollCrewRole(
  crew: Combatant, roleId: string, navigation: RefDesignee, rng: RNG, cumul = false, sense: PairedSense | undefined = undefined,
  navire: Pick<Combatant, 'critEntriesSuffered' | 'conditions'> | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): { result: CrewRoleRoll; refus?: RefusNonTentable } | null {
  const role = entreeDe('crewRoles', roleId, cat);
  if (!role) return null;
  const rv = crewRoleValue(crew, role, navigation, sense, cat);
  if (rv.refus != null) return ligneSansJet(rv.refus);
  const surCible = crewRoleTestMods(crew, role, navigation, sense, cat).reduce((s, m) => s + m.value, 0);
  const t = rollTest(jetDuRole(crew, rv.used), rv.value, difficulteDuRole(cumul), rng, surCible);
  const b = bumpSL(t, drCompte(t, drDuCritiqueDeNavire(navire, rv.used, cat)));
  return { result: { roll: b.roll, sl: b.sl, ...cibleMesuree(b) } };
}

/** Difficulté du Test d'un rôle ; `cumul` : marin engagé dans un autre Test d'équipage ce Round — MDG 14 l.53. */
function difficulteDuRole(cumul: boolean): Difficulty {
  return cumul ? easeDifficulty('intermediaire', -2) : 'intermediaire';
}

function ligneDuRoleTentable(crew: Combatant, role: CrewRoleData, valeur: number, navigation: RefDesignee, cumul: boolean, sense: PairedSense | undefined, cat: Catalogue): RollLineParts {
  return rollLine({ actor: crew, difficulty: difficulteDuRole(cumul), valeur, surLaCible: crewRoleTestMods(crew, role, navigation, sense, cat) }, cat);
}

/** La ligne qu'annonce, avant son dé, la rangée `p` d'un Test d'équipage tenue par `crew` : celle que jette `rollCrewRole` ;
 *  `null` quand le rôle ne se tente pas. MDG 14 l.13 */
export function ligneDuRole(crew: Combatant, p: Pick<ShipManeuverParticipant, 'roleId' | 'navigation' | 'cumul' | 'sense'>, cat: Catalogue): RollLineParts | null {
  const role = entreeDe('crewRoles', p.roleId, cat);
  const rv = role && crewRoleValue(crew, role, p.navigation, p.sense, cat);
  return rv && rv.refus == null ? ligneDuRoleTentable(crew, role, rv.value, p.navigation, !!p.cumul, p.sense, cat) : null;
}

/** Résilience « Je ne faillirai pas ! » pour UN contributeur (PJ) : DR MAXIMAL à son rôle (LDB 17 l.68). PUR. */
export function forceCrewRole(
  crew: Combatant, roleId: string, navigation: RefDesignee, cumul = false, sense: PairedSense | undefined = undefined,
  navire: Pick<Combatant, 'critEntriesSuffered' | 'conditions'> | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): Exclude<CrewRoleRoll, EchecSansJet> | null {
  const role = entreeDe('crewRoles', roleId, cat);
  if (!role) return null;
  const rv = crewRoleValue(crew, role, navigation, sense, cat);
  if (rv.refus != null) return null; // aucun jet à forcer — LDB 17 l.68, LDB 09 l.30
  // Résilience à DR max ; cible abaissée de +2 crans si cumul (Manque de bras, l.53). Le dé forcé est
  // POLICY-AWARE (`bestForcedRoll` : standard → 01 = DR max ; Fast DR → dé le plus haut, LDB 12 l.102) —
  // un 01 en dur DONNERAIT DR 0 en Fast DR (dizaines du jet).
  // La cible passe par le MONTEUR, donc par `clampTarget` — le MÊME écrêtage que `rollTest` applique
  // au jumeau qui roule (`rollCrewRole`, ci-dessus). Effet MESURÉ aux bornes seulement : une valeur
  // de rôle à 110 rend DR 9 (cible 99), pas DR 11. Alignement VOULU : les deux
  // voies d'un même Test — roulé et forcé par Résilience — ne peuvent pas jetter sur deux cibles.
  const ligne = ligneDuRoleTentable(crew, role, rv.value, navigation, cumul, sense, cat);
  const { target } = ligne;
  const cible = cibleDe(ligne);
  const die = bestForcedRoll(target);
  const critique = drDuCritiqueDeNavire(navire, rv.used, cat);
  const t = bumpSL(forcedTR(jetDuRole(crew, rv.used), die, cible, { plancher: 1 - critique }, undefined, undefined, cat), critique);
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
  participants: { roleId: string; result: CrewRoleRoll | null }[],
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
export function deriveManeuverFromCrew(ship: Combatant, crewTotal: number, voie: string | undefined, cat: Catalogue = catalogueDuProcessus(), retenue?: string,
): ManeuverResult {
  const params = shipManeuverParams(ship, voie, cat, retenue);
  const out = progressionDeLaManoeuvre(params, crewTotal);
  return { ...out, success: crewTestSuccess(out.dr, cat) && !auGreDuCourant(params.propulsionBloquee, voie, cat) };
}

/** Le barreur : le testeur d'office de `competence` (Voile/Ramer) parmi l'équipage présent (`occupantsExposes`).
 *  LDB 16 l.113 */
function bestHelmsman(crew: Combatant[], competence: RefDesignee, cat: Catalogue): Combatant | undefined {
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
export function shipManeuverParams(ship: Combatant, voie: string | undefined, cat: Catalogue = catalogueDuProcessus(), retenue?: string): ManeuverParams {
  const vd = profilNavalDe(ship, cat);
  const { m: baseM, competence, avarie } = garanti(
    propulsionAvarieeDuNavire(ship.creatureId, ship.upgrades, voie, ship, retenue, cat),
    ship.creatureId, 'propulsion du navire',
  );
  // Répartition des pièces (MDG 12 l.432-433) : un bord surchargé pénalise −1/−2 M, Man ET DR de Navigation
  // (trois colonnes RAW DISTINCTES → cumulées). Sans Contenance connue → aucune pénalité.
  const place = vd?.capacity
    ? placementPenalty((ship.postes ?? []).flatMap((p) => (p.side ? [{ side: p.side, weight: p.item.enc }] : [])), vd.capacity)
    : { m: 0, man: 0, navDR: 0 };
  // SURCHARGE de la cale (MDG 12 l.70-75, DISTINCT du déséquilibre de bord) : −1/−2/−3 M ET DR Manœuvre par
  // palier d'Encombrement supplémentaire (`ship.cargoEnc` recopié de `CampaignVessel.cargo`). Cumulée aux autres.
  const overload = vd?.capacity ? cargoOverload(ship.cargoEnc ?? 0, vd.capacity, cat) : null;
  // « Lissage » → op `moveMod` (M +1, l.293) ; « Peu maniable » → op `skillDRBonus` (Voile/Ramer, −1/niveau,
  // l.173, DISTINCT du Man) — lus en GameOp (`naval-traits.json`, langue unique) sur Traits+Améliorations.
  // #221 : op `skillDRBonus` ciblée par `testType` (ex. « manoeuvre ») — agnostique de skillId, cumulée.
  // « Coque de course » → op `moveScale` (2×M, MSRC 12 l.27) : facteur MULTIPLICATIF appliqué APRÈS les
  // `moveMod` additifs (ordre canonique d'`effectiveMovement`). Le M de VOYAGE (route.speed/travelSpeed) suit un
  // autre modèle et n'en dépend pas — le 2× ne joue qu'ici, où le M du navire pilote la manœuvre tactique.
  const navalTraits = hullNavalTraits(ship, cat);
  const mult = navalMoveMult(navalTraits, cat);
  const mouvement = Math.round(((baseM + navalMoveMod(navalTraits, cat) + place.m + (overload?.mMod ?? 0)) * mult.num) / mult.den);
  const { facteurDeVitesse } = avarie;
  const baseApresAvarie = avarie.mMod !== 0 || avarie.facteur !== 1
    ? Math.max(0, mouvement + avarie.mMod) * (avarie.facteur / facteurDeVitesse)
    : mouvement;
  return {
    baseM: auGreDuCourant(avarie.bloque, voie, cat) ? riverDriftKm(Math.max(0, mouvement), cat) : baseApresAvarie,
    propulsionBloquee: avarie.bloque,
    facteurDeVitesse,
    manoeuvre: (entreeDe('vehicles', ship.creatureId, cat)?.manoeuvre ?? 0) + place.man + (overload?.drDeManoeuvre ?? 0) + drDuCritiqueAuTestDEquipage(ship, 'manoeuvre', cat), // MDG 13 l.754
    // « Bouteur » (MSRC 12 l.66) → +20 au Test de Navigation pour diriger ; « Gréement de course » (l.137)
    // → −10. Converti en DR d'équipage (`navalNavTestDR`, ÷10) — injecté ICI UNE fois (deriveManeuver/FromCrew),
    // jamais dans openCrewTestPending, pour ne pas double-compter.
    extraDR: navalSkillTestDR(navalTraits, competence.id, cat) + navalNavTestDR(navalTraits, cat) + place.navDR,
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
 *  la Progression. PUR. LDB 12 l.11 ; MDG 13 l.68-75, l.119 ; MDG 12 l.50 */
export function deriveManeuver(ship: Combatant, jet: { sl: number; success: boolean }, voie: string | undefined, cat: Catalogue = catalogueDuProcessus(), retenue?: string): ManeuverResult {
  const params = shipManeuverParams(ship, voie, cat, retenue);
  const navDR = jet.sl + drDuCritiqueDeNavire(ship, params.competence, cat);
  const out = progressionDeLaManoeuvre(params, navDR, params.extraDR + navalTestTypeDR(hullNavalTraits(ship, cat), 'manoeuvre', cat));
  return { ...out, success: jet.success && !auGreDuCourant(params.propulsionBloquee, voie, cat) };
}

/** Manœuvre d'un navire que personne ne peut barrer : la Progression au DR d'`ECHEC_SANS_JET`, sans aucun modificateur de
 *  Test. PUR. MDG 12 l.50 ; MDG 13 l.68-75, l.119 ; LDB 09 l.30 ; #2588 Q1 */
export function maneuverSansJet(ship: Combatant, voie: string | undefined, cat: Catalogue = catalogueDuProcessus(), retenue?: string): ManeuverResult {
  const out = progressionDeLaManoeuvre({ ...shipManeuverParams(ship, voie, cat, retenue), manoeuvre: 0 }, ECHEC_SANS_JET.sl, 0);
  return { ...out, success: ECHEC_SANS_JET.success };
}

/** Applique une manœuvre : la réussite vire de `turnSteps` crans (`virerLeNavire`), et le navire avance le long de son cap
 *  dans tous les cas (`avancerLeNavire`) ; sans propulsion, le virage demandé est refusé. MDG 13 l.49-75, l.651 ; MSRC 07 l.38, l.117 */
export function applyShipManeuver(get: Get, set: Set, shipId: string, result: ManeuverResult, turnSteps: number): void {
  const ship = garanti(inBattleId(get().battle, shipId), shipId, 'applyShipManeuver');
  const { travelPlan, catalogue } = get();
  const voie = voieEnVigueur(ship, travelPlan, catalogue);
  if (result.success) get().virerLeNavire(shipId, turnSteps);
  else if (turnSteps && controlsCombatant(get(), ship) && auGreDuCourant(shipManeuverParams(ship, voie, catalogue).propulsionBloquee, voie, catalogue)) refuserGeste(get, set, { motif: 'virageSansPropulsion' });
  get().avancerLeNavire(shipId, casesDansLaPortee(METRES_PAR_POINT_DE_MOUVEMENT * result.movement, sceneMetresPerTile(get().scene)));
  reparationTemporaireApresLaManoeuvre(get, set, ship);
}

/** Le Test de Manœuvre du navire `shipId` par son meilleur barreur (`bestHelmsman`), pour virer de `turnSteps` crans ; sans
 *  barreur, le refus est dit et la manœuvre échoue sans jet. MDG 13 l.115-119 ; LDB 09 l.30 */
export function manoeuvrerParLeBarreur(get: Get, set: Set, shipId: string, turnSteps: number): void {
  const { battle, catalogue, travelPlan } = get();
  const ship = garanti(inBattleId(battle, shipId), shipId, 'manoeuvrerParLeBarreur');
  const test = { skill: navigationDuNavire(get, ship) };
  const equipage = (ship.crewIds ?? []).flatMap((id) => inBattleId(battle, id) ?? []);
  const barreur = bestHelmsman(equipage, test.skill, catalogue);
  if (!barreur) {
    journaliser(get, set, [entreeDeRefus(refusPersonneNePeutTenter(test))], 'deplacement', { actorId: shipId });
    applyShipManeuver(get, set, shipId, maneuverSansJet(ship, voieEnVigueur(ship, travelPlan, catalogue), catalogue, propulsionEnJeu(get, ship).propulsion.id), turnSteps);
    return;
  }
  openRoll(get, set, {
    side: { actorId: barreur.id }, test, difficulty: 'intermediaire', actionLabel: refLabel('actions', { id: 'manoeuvre-du-navire' }, undefined, catalogue),
    stake: stakeRef('combat', MANOEUVRE_DU_BARREUR, undefined, catalogue),
  }, MANOEUVRE_DU_BARREUR, { hullId: shipId, turnSteps });
}

const MANOEUVRE_DU_BARREUR = 'manoeuvre-du-barreur';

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
      applyShipManeuver(get, set, ship.id, deriveManeuver(ship, step.result, voieEnVigueur(ship, travelPlan, catalogue), catalogue, propulsionEnJeu(get, ship).propulsion.id), Number(step.meta?.turnSteps));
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
    return marche.glisser({ ...de, z }, vers, corpsEnPlace(libre, battle.combatants, autre, cat)).heurte === null;
  }
  const prises = casesTenues(battle.combatants, autre), pas = chebyshev(de, vers);
  const [dx, dy] = [(vers.x - de.x) / pas, (vers.y - de.y) / pas];
  return Array.from({ length: pas }, (_, i) => footprintTiles({ x: de.x + i * dx, y: de.y + i * dy }, footprintN(hull, cat))).flat().every(({ x, y }) =>
    !prises.has(tileKey(x + dx, y + dy, z)) && walkNeighbors(libre, z ? { x, y, z } : { x, y }, cat).some((v) => v.x === x + dx && v.y === y + dy && (v.z ?? 0) === z));
}

/** Porte la coque terrestre `id` à la pose `vers` : son entité de scène, son combattant et ses gens
 *  (`translaterFormation`), dont l'Engagement avec qui n'est plus au contact est rompu ; `false` si l'un d'eux n'y trouve pas sa
 *  place, rien n'ayant bougé. Le corps `traverse` ne les arrête pas : sous l'arrivée, il se dégage (`degagerDeDessous`, `maison`). #7491 */
export function porterLaCoque(get: Get, set: Set, id: string, vers: PoseDemandee, traverse?: Combatant): boolean {
  const { catalogue: cat } = get();
  const battle = garanti(get().battle, id, 'combat de la coque');
  const scene = garanti(get().scene, id, 'scène de la coque');
  const hull = garanti(inBattleId(battle, id), id, 'coque portée');
  const depart = { ...garanti(hull.pos, id, 'case de la coque') };
  const gens = gensDeLaCoque(battle.combatants, id, cat);
  const deplaces = translaterFormation(battle.combatants.filter((c) => !traverse || corpsQuiPorte(battle.combatants, c) !== traverse), sansLaCoque(scene, id), gens.map((c) => c.id), decalage(vers.pos.x - depart.x, vers.pos.y - depart.y));
  if (!deplaces) return false;
  const arrivee: Scene = { ...scene, entities: scene.entities.map((e) => (e.id === id ? { ...e, pos: { x: vers.pos.x, y: vers.pos.y }, facing: vers.facing } : e)) };
  set({ scene: arrivee });
  placeCombatant(hull, arrivee, hull.pos!, cat);
  if (traverse && !isOutOfAction(traverse, cat)) degagerDeDessous(get, hull, traverse);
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
    avancerLeNavire: (shipId, cases, traverseId) => {
      const etat = get();
      const { battle, scene, catalogue: cat } = etat;
      const dir = capEnCombat(etat, shipId);
      const hull = inBattleId(battle, shipId);
      if (!battle || !hull?.pos || !dir) return 0;
      const d = DIR8_DELTA[dir];
      let moved = 0;
      let victim: Combatant | undefined;
      let struck: CollisionShip['struck'];
      if (estPoseParSesPonts(scene, shipId, cat)) {
        // Pas à pas le long du cap : le dernier pas libre (`refusDeLaPose`), avant ce qui l'arrête.
        const ent = garanti(scene!.entities.find((e) => e.id === shipId), shipId, 'entité du navire');
        const auteur = garanti(sceneAuteurDuRegistre(scene!.id), scene!.id, 'scène auteur du navire posé');
        const vers = (n: number): PoseDemandee => ({ pos: { x: ent.pos.x + d.gx * n, y: ent.pos.y + d.gy * n }, facing: dir });
        let refus: RefusDePose | null = null;
        const autres = battle.combatants.filter((c) => !tireLeNavire(hull, c, cat));
        for (let step = 1; step <= Math.max(0, cases) && !refus; step++) {
          refus = refusDeLaPose(scene!, auteur, shipId, vers(step), autres, cat);
          if (!refus) moved = step;
        }
        if (refus?.kind === 'collision') {
          victim = inBattleId(battle, refus.victime);
          struck = zoneFrappee(scene!, refus.victime, refus.contact, cat);
        }
        const bloque = moved > 0 ? manoeuvrerLeNavirePose(get, set, hull, vers(moved)) : refus?.kind === 'collision' ? null : refus;
        if (bloque) {
          refuserGeste(get, set, { motif: 'pose', pose: bloque.kind, navire: nomDe(hull) });
          return 0;
        }
      } else if (scene && seMontreParLeMonde(scene, shipId, cat)) {
        // Pas à pas le long du cap : au dernier pas où la coque tient (`laCoqueTient`), au contact de ce qui l'arrête.
        const depart = { x: hull.pos.x, y: hull.pos.y }, pas = scene.deplacement === 'libre' ? 1 / Math.hypot(d.gx, d.gy) : 1;
        const a = (n: number): Pt => ({ x: depart.x + d.gx * pas * n, y: depart.y + d.gy * pas * n });
        const cible = traverseId === undefined ? undefined : inBattleId(battle, traverseId), traverse = cible && corpsQuiPorte(battle.combatants, cible);
        const obstacles = { combatants: battle.combatants.filter((c) => !traverse || corpsQuiPorte(battle.combatants, c) !== traverse) };
        while (moved < cases && laCoqueTient(scene, obstacles, hull, a(moved), a(Math.min(cases, moved + 1)), cat)) moved = Math.min(cases, moved + 1);
        if (moved > 0 && !porterLaCoque(get, set, shipId, { pos: a(moved), facing: dir }, traverse)) {
          moved = 0;
          refuserGeste(get, set, { motif: 'formationBloquee' });
        }
      } else {
        if (porteParLaScene(hull)) {
          refuserGeste(get, set, { motif: 'corpsImmobile', qui: nomDe(hull) });
          return 0;
        }
        // Autres NAVIRES percutables (≠ self, pos connue) : une tuile occupée par un navire arrête l'avance ADJACENT
        // (pas de chevauchement) et déclenche la collision (MDG 13 l.423-465).
        const otherHulls = battle.combatants.filter((c) => c.id !== shipId && estNavire(c, cat) && c.pos);
        const hullAt = (x: number, y: number) => otherHulls.find((c) => footprintTiles(c.pos!, footprintN(c)).some((t) => t.x === x && t.y === y));
        // Avance PAS-À-PAS le long du cap (coque 1×1) : on s'arrête au dernier pas libre — sortie de la zone jouable OU coque devant.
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
      if (moved > 0) journaliser(get, set, [], 'deplacement', { extra: [evDuGeste('deplacement', { id: hull.id, nom: nomDe(hull) }, { verbe: 'avancer', cases: moved, ...echelleDuFait(scene), cap: dir })] });
      if (victim) percuter(get, set, hull, victim, dir, struck);
      if (moved > 0 || victim) { set({ battle: { ...get().battle! } }); bus.emit(EVT.SCENE_DIRTY); }
      return moved;
    },
  } satisfies FabriqueDuNoyau;
}
