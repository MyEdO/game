/**
 * MANŒUVRE NAVALE jouable (MDG 13 « Navigation maritime ») — couche STATE (dépend du cap/grille, comme
 * `fireArc`/`shipPostes` ; le moteur reste pur). Le « Personnage à la barre » jette un Test de Navigation —
 * **Voile** si le navire avance à la voile, **Ramer** s'il avance aux avirons — modifié par le **Man** du
 * navire (`resolveShipManeuver`, moteur pur). Sur réussite du Test qui le porte (`ManeuverResult.success`), le
 * navire VIRE de `turnSteps` crans (`virerLeNavire` re-mappe d'un coup ses arcs de bordée) ; il avance TOUJOURS le
 * long du cap (`avancerLeNavire`).
 *
 * SÉPARATION jet ⟂ application (patron des flux différés, cf. `run`) : `rollShipManeuver` résout le Test
 * (RNG, AUCUNE mutation) → `ManeuverResult` ; `applyShipManeuver` exécute le virage + l'avance (mutation).
 * `maneuverShip` (IA navale, devtools, tests) compose jet+application.
 *
 * Le M (Mouvement) et le Man du navire vivent dans `vehicles.json` (facette `ship`), PAS sur le Combattant-coque
 * (`vehicleCombatant` met `movement:0`) → on les relit via `creatureId` (`shipManeuverParams`).
 */
import { ligneDeTexte } from '../engine/journal';
import { battleRng } from './battleRng';
import {
  rollTest,
  evaluateTest,
  forcedTR,
  easeDifficulty,
  bestForcedRoll,
  ECHEC_SANS_JET,
  ligneSansJet,
  type EchecSansJet,
  cibleDe,
  cibleMesuree,
  bumpSL,
} from '../engine/tests';
import { rollLine, type RollLineParts } from './ligneDeJet';
import { testValue, partyBest, peutTenter, refusNePeutTenter, refusPersonneNePeutTenter } from '../engine/skills';
import { resolveShipManeuver, type ShipManeuverOutcome } from '../engine/shipNavigation';
import { navalMoveMod, navalMoveMult, navalSkillTestDR, navalTestTypeDR, navalNavTestDR, hullNavalTraits } from '../engine/navalTraits';
import { cargoOverload } from '../engine/seaVoyage';
import { METRES_PAR_POINT_DE_MOUVEMENT } from '../engine/seaNavigation';
import { avarieDeVoile, drDuCritiqueDeNavire, exposedCrew, propulsionAvarieeDuNavire } from '../engine/shipCritical';
import { crewRoleValue, crewRoleTestMods, crewTalentDR, moraleBand, capToSuccesMinime, crewTestSuccess } from '../engine/crewMorale';
import { placementPenalty, translaterFormation } from './monde/shipPostes';
import { inBattleId } from './monde/combatants';
import { dansLaZoneJouable } from './monde/scene';
import { sceneMetresPerTile } from '../geometry/grid';
import { casesDansLaPortee } from '../engine/grid';
import { garanti } from '../lib/garanti';
import { reparationTemporaireApresLaManoeuvre } from './seaVoyageFlow';
import { t } from '../i18n';
import { refuserGeste } from './refusVisible';
import type { CrewRoleData } from '../data';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { profilNavalDe, estNavire, milieuDeLaCoque } from '../engine/coque';
import type { MilieuDeNavigation } from '../engine/shipBuild';
import type { RefDesignee } from '../data/schemas/grammaire/ref';
import type { RNG } from '../engine/dice';
import type { Combatant, Difficulty } from '../engine/types';
import type { PairedSense } from '../engine/ops';
import type { Get, Set } from './flowTypes';
import type { PlayerText } from '../i18n/playerText';

import type { CrewRoleRoll } from './pendings';
import { rotateDir8, DIR8_DELTA } from '../geometry/dir8';
import { bus, EVT } from './bus';
import { footprintTiles, footprintN, porteParLaScene } from './monde/footprint';
import { applyShipCollision } from './monde/shipCollision';
import { capEnCombat, estPoseParSesPonts, seMontreParLeMonde } from './planDeNavire';
import { nomDe } from '../engine/nom';
import type { FabriqueDuNoyau } from './machinerieDuNoyau'; // défini côté pendings (neutre) — cf. quarantaine #328

/** Jet d'UN contributeur à son rôle : Test de la compétence du rôle (MDG 14). PUR (RNG injecté). Rend la LIGNE
 *  de la rangée — le jet, ou `ligneSansJet` avec le refus nommé (LDB 09 l.30 ; #2588 Q1). `null` si le
 *  rôle est inconnu. La valeur suit `crewRoleValue` (meilleure compétence du rôle pour ce marin) ; sur un jet
 *  RÉUSSI s'ajoute le +DR de Talent en contexte Test d'équipage (`crewTalentDR` — Commandant émérite, MDG 09 l.54).
 *  `sense` (optionnel) : sens narratif du Test précis (Vigie du phare, MDG 13 l.337) — transmis à `crewRoleValue`. */
export function rollCrewRole(
  crew: Combatant, roleId: string, navigation: RefDesignee, rng: RNG, cumul = false, sense: PairedSense | undefined = undefined,
  critiques: readonly string[] | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): { result: CrewRoleRoll; refus?: PlayerText } | null {
  const role = entreeDe('crewRoles', roleId, cat);
  if (!role) return null;
  const rv = crewRoleValue(crew, role, navigation, sense, cat);
  if (rv.refus != null) return ligneSansJet(rv.refus);
  const surCible = crewRoleTestMods(crew, role, navigation, sense, cat).reduce((s, m) => s + m.value, 0);
  const t = rollTest({ porteur: crew.id, teste: { skill: rv.used } }, rv.value, difficulteDuRole(cumul), rng, surCible);
  const b = bumpSL(t, drDuCritiqueDeNavire(critiques, rv.used.id, cat) + (t.success ? crewTalentDR(crew, role, navigation, cat) : 0));
  return { result: { roll: b.roll, sl: b.sl, ...cibleMesuree(b) } };
}

/** Difficulté du Test d'un rôle ; `cumul` : marin engagé dans un autre Test d'équipage ce Round — MDG 14 l.53. */
function difficulteDuRole(cumul: boolean): Difficulty {
  return cumul ? easeDifficulty('intermediaire', -2) : 'intermediaire';
}

function ligneDuRoleTentable(crew: Combatant, role: CrewRoleData, valeur: number, navigation: RefDesignee, cumul: boolean, sense: PairedSense | undefined, cat: Catalogue): RollLineParts {
  return rollLine({ actor: crew, difficulty: difficulteDuRole(cumul), valeur, surLaCible: crewRoleTestMods(crew, role, navigation, sense, cat) }, cat);
}

/** Résilience « Je ne faillirai pas ! » pour UN contributeur (PJ) : DR MAXIMAL à son rôle (LDB 17 l.68). PUR. */
export function forceCrewRole(
  crew: Combatant, roleId: string, navigation: RefDesignee, cumul = false, sense: PairedSense | undefined = undefined,
  critiques: readonly string[] | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): Exclude<CrewRoleRoll, EchecSansJet> | null {
  const role = entreeDe('crewRoles', roleId, cat);
  if (!role) return null;
  const rv = crewRoleValue(crew, role, navigation, sense, cat);
  if (rv.refus != null) return null; // aucun jet à forcer — LDB 17 l.68, LDB 09 l.30
  // Résilience à DR max ; cible abaissée de +2 crans si cumul (Manque de bras, l.53). Le dé forcé est
  // POLICY-AWARE (`bestForcedRoll` : standard → 01 = DR max ; Fast DR → dé le plus haut, LDB 12 l.102) —
  // un 01 en dur DONNERAIT DR 0 en Fast DR (dizaines du jet). `crewTalentDR` (Commandant émérite, MDG 09 l.54)
  // PRÉSERVÉ, ajouté au DR (jamais double-compté).
  // La cible passe par le MONTEUR, donc par `clampTarget` — le MÊME écrêtage que `rollTest` applique
  // au jumeau qui roule (`rollCrewRole`, ci-dessus). Effet MESURÉ aux bornes seulement : une valeur
  // de rôle à 110 forçait un DR 11 et rend désormais DR 9 (cible 99). Alignement VOULU : les deux
  // voies d'un même Test — roulé et forcé par Résilience — ne peuvent pas jetter sur deux cibles.
  const ligne = ligneDuRoleTentable(crew, role, rv.value, navigation, cumul, sense, cat);
  const { target } = ligne;
  const cible = cibleDe(ligne);
  const die = bestForcedRoll(target);
  const t = forcedTR({ porteur: crew.id, teste: { skill: rv.used } }, die, cible, evaluateTest(die, cible).sl + crewTalentDR(crew, role, navigation, cat) + drDuCritiqueDeNavire(critiques, rv.used.id, cat));
  return { roll: die, target, sl: t.sl };
}

/** Total du Test d'équipage de MANŒUVRE (MDG 14 l.13) : Σ des DR des contributeurs, le rôle ESSENTIEL compté
 *  DOUBLE (l.19), + la bande de Moral (l.13 « bonus/pénalités… en masse »), + le **Manque de bras** global
 *  (`undercrew` : −2 DR/tranche de 10 % manquant + plafond Succès Minime, l.55), + `extraDR` (SABOTAGE,
 *  l.45-47 : −1..−5 DR imposés au Test d'équipage). Ce total tient lieu de DR de
 *  Navigation que la manœuvre (ch.13) module ensuite par le Man du navire. PUR — pending MULTI de COMBAT
 *  (`ShipManeuverParticipant[]`, `roleId` matché à `essentialRoleId`, RollShell). Le même « essentiel ×2 »
 *  (l.19) est ré-implémenté sur une forme DISTINCTE par `aggregateBatchRolls` (`cascade.ts`, `BatchParticipant[]`
 *  + flag `essential` — Cascade `CascadeStep.participants`) : NON convergentes VOLONTAIREMENT, deux pendings
 *  de forme différente (#351). */
export function maneuverCrewTotal(
  participants: { roleId: string; result: CrewRoleRoll | null }[],
  essentialRoleId: string | undefined,
  moraleScore: number,
  undercrew: { dr: number; capSuccesMinime: boolean } | undefined = undefined,
  extraDR = 0,
  cat: Catalogue = catalogueDuProcessus(),
): number {
  let base = 0;
  for (const p of participants) {
    if (!p.result) continue;
    base += essentialRoleId && p.roleId === essentialRoleId ? p.result.sl * 2 : p.result.sl;
  }
  let total = base + moraleBand(moraleScore, cat).crewTestDR + (undercrew?.dr ?? 0) + extraDR;
  if (undercrew?.capSuccesMinime) total = capToSuccesMinime(total); // jamais mieux qu'un Succès Minime (l.55)
  return total;
}

/** `ManeuverResult` d'un Test d'ÉQUIPAGE : le total d'équipage tient lieu de DR de Navigation ; `success` =
 *  `crewTestSuccess` du DR final, Man compris (MDG 14 l.13, l.76). Le déplacement suit la Progression. PUR. */
export function deriveManeuverFromCrew(ship: Combatant, crewTotal: number, milieu: MilieuDeNavigation, cat: Catalogue = catalogueDuProcessus(),
): ManeuverResult {
  const params = shipManeuverParams(ship, milieu, cat);
  const out = progressionDeLaManoeuvre(params, crewTotal);
  return { ...out, success: crewTestSuccess(out.dr, cat), navDR: crewTotal, advanced: 0 };
}

/** Le barreur : parmi l'équipage présent (`exposedCrew` : vivant, Blessures > 0) qui peut tenter le Test
 *  (`peutTenter`, lu par `partyBest` — un Inconscient ne tient pas la barre, LDB 16 l.113), celui qui a la
 *  MEILLEURE valeur de Test de `competence` (Voile/Ramer). */
function bestHelmsman(crew: Combatant[], competence: RefDesignee, cat: Catalogue): Combatant | undefined {
  // Argmax sur l'axe ACTEUR (`partyBest` = maxBy sur `testValue`) : first-max strict, identique au tri desc stable
  // qui rendait le PREMIER max en `[0]`.
  return partyBest(exposedCrew(crew), { skill: competence }, undefined, undefined, cat)?.actor;
}

export interface ManeuverResult extends ShipManeuverOutcome {
  /** Issue du virage = issue du Test qui le porte : Test individuel (LDB 12 l.11), Test d'équipage
   *  (MDG 14 l.13, l.76). */
  success: boolean;
  /** DR du Test de Navigation du barreur (avant ajout du Man — `dr` final = `navDR` + Man + extra). */
  navDR: number;
  /** d100 du Test de Navigation (affichage de la RollLine). Synthétique (≈1) si réussite forcée. */
  roll?: number;
  /** Valeur cible du Test de Navigation (affichage). */
  target?: number;
  /** Nom du barreur (journal). */
  helmsman?: PlayerText;
  /** Refus NOMMÉ d'une barre que personne ne peut tenir (LDB 09 l.30 ; #2588 Q1) : le Test n'a pas roulé. */
  refus?: PlayerText;
  /** Cases réellement parcourues par la coque (rempli à l'application, sinon 0). */
  advanced: number;
}

/** Paramètres de Manœuvre d'un navire, lus en DONNÉE (facette `ship` de `vehicles.json` + Traits/Améliorations
 *  + répartition des pièces). PUR — `M`/`Man`/`extraDR` EFFECTIFS (Lissage, Peu maniable, déséquilibre des bords).
 *  `extraDR` NE PORTE PAS le `skillDRBonus` ciblé `testType:"manoeuvre"` (#221) — SOURCE UNIQUE de son addition :
 *  `openCrewTestPending` (combatSlice.ts, testTypeId='manoeuvre') pour le Test d'équipage ; `maneuverTestTypeDR`
 *  ci-dessous pour le barreur SOLO (`deriveManeuver`, hors Test d'équipage) — jamais les deux à la fois. */
export interface ManeuverParams {
  baseM: number;
  propulsionBloquee: boolean;
  facteurDeVitesse: number;
  manoeuvre: number;
  extraDR: number;
  competence: RefDesignee;
}
/** `skillDRBonus` ciblé `testType:"manoeuvre"` (#221) — consommé UNIQUEMENT par `deriveManeuver` (barreur solo,
 *  hors Test d'équipage) ; le Test d'équipage l'obtient déjà via `openCrewTestPending`. PUR. */
function maneuverTestTypeDR(ship: Combatant, cat: Catalogue): number {
  return navalTestTypeDR(hullNavalTraits(ship, cat), 'manoeuvre', cat);
}
export function shipManeuverParams(ship: Combatant, milieu: MilieuDeNavigation, cat: Catalogue = catalogueDuProcessus()): ManeuverParams {
  const vd = profilNavalDe(ship, cat);
  const avarie = avarieDeVoile(ship.critEntriesSuffered, cat);
  const { m: baseM, competence, mode } = garanti(
    propulsionAvarieeDuNavire(ship.creatureId, ship.upgrades, milieu, ship.critEntriesSuffered, undefined, cat),
    ship.creatureId, 'propulsion du navire',
  );
  const voileAvariee = mode === 'voile' ? avarie : undefined;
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
  const facteurDeVitesse = voileAvariee?.facteurDeVitesse ?? 1;
  const baseApresAvarie = voileAvariee && (voileAvariee.mMod !== 0 || voileAvariee.facteur !== 1)
    ? Math.max(0, mouvement + voileAvariee.mMod) * (voileAvariee.facteur / facteurDeVitesse)
    : mouvement;
  return {
    baseM: baseApresAvarie,
    propulsionBloquee: voileAvariee?.bloque ?? false,
    facteurDeVitesse,
    manoeuvre: (vd?.manoeuvre ?? 0) + place.man + (overload?.drDeManoeuvre ?? 0),
    // « Bouteur » (MSRC 12 l.66) → +20 au Test de Navigation pour diriger ; « Gréement de course » (l.137)
    // → −10. Converti en DR d'équipage (`navalNavTestDR`, ÷10) — injecté ICI UNE fois (deriveManeuver/FromCrew),
    // jamais dans openCrewTestPending, pour ne pas double-compter.
    extraDR: navalSkillTestDR(navalTraits, competence.id, cat) + navalNavTestDR(navalTraits, cat) + place.navDR,
    competence,
  };
}

/** MDG 13 l.68-75, l.715-718 */
function progressionDeLaManoeuvre(params: ManeuverParams, navDR: number, extraDR = params.extraDR): ShipManeuverOutcome {
  const out = resolveShipManeuver(navDR, params.baseM, params.manoeuvre, extraDR);
  return { ...out, movement: params.propulsionBloquee ? 0 : out.movement * params.facteurDeVitesse };
}

/** `ManeuverResult` du Test de Navigation d'un barreur SOLO (PUR, aucune mutation, aucun RNG) : `success`
 *  = `nav.success` (LDB 12 l.11) ; le Man entre au DR (MDG 13 l.119 ; MDG 12 l.50). */
function deriveManeuver(params: ManeuverParams, ship: Combatant, nav: { sl: number; roll: number; target: number; success: boolean }, helmsman: PlayerText, cat: Catalogue): ManeuverResult {
  const navDR = nav.sl + drDuCritiqueDeNavire(ship.critEntriesSuffered, params.competence.id, cat);
  const out = progressionDeLaManoeuvre(params, navDR, params.extraDR + maneuverTestTypeDR(ship, cat));
  return { ...out, success: nav.success, navDR, roll: nav.roll, target: nav.target, helmsman, advanced: 0 };
}

/** Barre que personne ne peut tenir : aucun Test, donc rien que Man ni les modificateurs du Test ne
 *  modifient (MDG 12 l.50, MDG 13 l.119). La Progression (MDG 13 l.68-75) se lit au DR d'`ECHEC_SANS_JET`.
 *  `helmsman` : le barreur IMPOSÉ qui ne peut pas tenter, nommé au journal. LDB 09 l.30 ; #2588 Q1. */
function maneuverSansJet(params: ManeuverParams, refus: PlayerText, helmsman?: PlayerText): ManeuverResult {
  const out = progressionDeLaManoeuvre({ ...params, manoeuvre: 0 }, ECHEC_SANS_JET.sl, 0);
  return { ...out, success: ECHEC_SANS_JET.success, navDR: ECHEC_SANS_JET.sl, ...(helmsman != null ? { helmsman } : {}), refus, advanced: 0 };
}

/**
 * Jet du Test de Navigation du barreur (RNG de combat) → `ManeuverResult`. `helmsmanId` force le barreur,
 * sinon le meilleur de l'équipage APTE en Voile/Ramer. **PUR** (ne mute rien : ni virage, ni avance, ni log).
 * `null` hors combat / navire introuvable. La direction (`turnSteps`) est ORTHOGONALE au jet (appliquée au confirm).
 */
export function rollShipManeuver(get: Get, shipId: string, helmsmanId?: string): ManeuverResult | null {
  const { battle, catalogue } = get();
  const ship = inBattleId(battle, shipId);
  if (!battle || !ship || estPoseParSesPonts(get().scene, shipId, catalogue)) return null;
  const params = shipManeuverParams(ship, milieuDeLaCoque(ship, get().travelPlan, catalogue), catalogue);
  const crew = (ship.crewIds ?? [])
    .map((id) => inBattleId(battle, id))
    .filter((c): c is Combatant => !!c);
  const imposed = helmsmanId ? inBattleId(battle, helmsmanId) : undefined;
  const helm = helmsmanId ? (imposed && peutTenter(imposed, { skill: params.competence }, catalogue) ? imposed : undefined) : bestHelmsman(crew, params.competence, catalogue);
  // LDB 09 l.30, MSRC 7 l.17 ; #2588 Q1.
  if (!helm) return imposed ? maneuverSansJet(params, refusNePeutTenter(imposed, { skill: params.competence }), nomDe(imposed)) : maneuverSansJet(params, refusPersonneNePeutTenter({ skill: params.competence }));
  const barre = { skill: params.competence };
  return deriveManeuver(params, ship, rollTest({ porteur: helm.id, teste: barre }, testValue(helm, barre, undefined, catalogue), 'intermediaire', battleRng()), nomDe(helm), catalogue);
}

/**
 * APPLIQUE une manœuvre résolue (mutation) : sur réussite, vire de `turnSteps` crans (`virerLeNavire` re-mappe les
 * arcs) ; le navire avance TOUJOURS le long du cap (`avancerLeNavire`, MDG 13 — déplacement INCONDITIONNEL,
 * M÷2 plancher). Renvoie les cases avancées. Logue le succès (via `virerLeNavire`) ou l'échec. Appende le Test
 * d'Endurance de la coque tenue par une réparation temporaire (MDG 13 l.651 ; MSRC 7 l.117).
 */
export function applyShipManeuver(get: Get, set: Set, shipId: string, result: ManeuverResult, turnSteps: number): number {
  if (estPoseParSesPonts(get().scene, shipId, get().catalogue)) return 0;
  const ship = garanti(inBattleId(get().battle, shipId), shipId, 'applyShipManeuver');
  if (result.success) get().virerLeNavire(shipId, turnSteps); // vire + re-mappe les arcs + logue le nouveau cap
  else {
    if (result.refus != null) get().ecrireAuJournal(ligneDeTexte(result.refus));
    get().ecrireAuJournal(ligneDeTexte(t('shipManv.failLine', { helmsman: result.helmsman ?? t('shipManv.crewFallback'), ship: nomDe(ship), dr: result.dr })));
  }
  const cases = casesDansLaPortee(METRES_PAR_POINT_DE_MOUVEMENT * result.movement, sceneMetresPerTile(get().scene));
  const advanced = get().avancerLeNavire(shipId, cases);
  reparationTemporaireApresLaManoeuvre(get, set, ship);
  return advanced;
}

/**
 * Manœuvre COMPOSÉE (jet + application) — `helmsmanId` force le barreur. Utilisée par les devtools `__wfrp`
 * et les tests headless ; le flux différé jouable (modale) appelle `rollShipManeuver`/`applyShipManeuver`
 * séparément. `null` hors combat.
 */
export function maneuverShip(get: Get, set: Set, shipId: string, turnSteps: number, helmsmanId?: string): ManeuverResult | null {
  const r = rollShipManeuver(get, shipId, helmsmanId);
  if (!r) return null;
  const advanced = applyShipManeuver(get, set, shipId, r, turnSteps);
  return { ...r, advanced };
}

export function creerActionsDeManoeuvre(get: Get, set: Set) {
  return {
    virerLeNavire: (shipId, turnSteps) => {
      const etat = get();
      const { facing, battle, scene } = etat;
      if (seMontreParLeMonde(scene, shipId, etat.catalogue)) return;
      const cur = capEnCombat(etat, shipId);
      if (!cur) return; // navire sans cap initial → rien à virer
      const next = rotateDir8(cur, turnSteps);
      set({ facing: { ...facing, [shipId]: next } });
      // Re-mappe TOUS les arcs de bordée d'un coup : firedAttackBlock / targeting relisent son cap (`capEnCombat`).
      const ship = garanti(inBattleId(battle, shipId), shipId, 'navire viré');
      get().ecrireAuJournal(ligneDeTexte(t('store.shipTack', { ship: nomDe(ship), dir: next })));
      bus.emit(EVT.SCENE_DIRTY);
    },
    avancerLeNavire: (shipId, cases) => {
      const etat = get();
      const { battle, scene } = etat;
      if (estPoseParSesPonts(scene, shipId, etat.catalogue)) return 0;
      const dir = capEnCombat(etat, shipId);
      const hull = inBattleId(battle, shipId);
      if (!battle || !hull?.pos || !dir) return 0;
      if (porteParLaScene(hull)) {
        refuserGeste(get, set, t('cs.refusCorpsImmobile', { name: nomDe(hull) }));
        return 0;
      }
      const d = DIR8_DELTA[dir];
      // Autres NAVIRES percutables (≠ self, pos connue) : une tuile occupée par un navire arrête l'avance ADJACENT
      // (pas de chevauchement) et déclenche la collision (MDG 13 l.423-465).
      const otherHulls = battle.combatants.filter((c) => c.id !== shipId && estNavire(c, etat.catalogue) && c.pos);
      const hullAt = (x: number, y: number) => otherHulls.find((c) => footprintTiles(c.pos!, footprintN(c)).some((t) => t.x === x && t.y === y));
      // Avance PAS-À-PAS le long du cap (coque 1×1) : on s'arrête au dernier pas libre — sortie de la zone jouable OU coque devant.
      let moved = 0;
      let victim: Combatant | undefined;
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
      const voulu = moved;
      let deplaces: ReturnType<typeof translaterFormation> = null;
      while (moved > 0 && !(deplaces = translaterFormation(battle.combatants, scene, hull, hull.crewIds ?? [], { x: d.gx * moved, y: d.gy * moved }))) {
        moved--;
        victim = undefined;
      }
      for (const { mobile, depart } of deplaces ?? []) bus.emit(EVT.ANIM_MOVE, { id: mobile.id, path: [depart, { ...mobile.pos! }] });
      if (moved > 0) get().ecrireAuJournal(ligneDeTexte(t('store.avancerLeNavire', { ship: nomDe(hull), n: moved, s: moved > 1 ? 's' : '', dir })));
      else if (voulu > 0) refuserGeste(get, set, t('cs.refusFormationBloquee'));
      // Éperonnage (MDG 13) : on percute de la PROUE (avance vers l'avant) ; FRONTAL si la victime tient un cap
      // ~opposé (octant opposé ±1). Dégâts sur les DEUX coques par la langue unique (`applyShipCollision`→`applyOps`).
      if (victim) {
        const opp = rotateDir8(dir, 4);
        const vf = capEnCombat(etat, victim.id);
        const frontal = vf === opp || vf === rotateDir8(opp, 1) || vf === rotateDir8(opp, -1);
        const milieu = milieuDeLaCoque(hull, etat.travelPlan, etat.catalogue);
        const retour = applyShipCollision(hull, victim, milieu, { ramProue: true, frontal }, battleRng(), get().forgerUnId);
        for (const line of retour.lines) get().ecrireAuJournal(line);
      }
      if (moved > 0 || victim) { set({ battle: { ...battle } }); bus.emit(EVT.SCENE_DIRTY); }
      return moved;
    },
  } satisfies FabriqueDuNoyau;
}
