/**
 * Actions de COMBAT du jeu (#2817 D5) — `createCombatSlice(get, set)`, fabrique du noyau : clic de
 * combat (`cliquerLeCombattant`, `cliquerLaCaseDuCombat`), attaque, défense et cascade, désengagement, monture, fin de tour, pause de
 * Round, Destin, magie de combat. Le propriétaire de l'état l'étale parmi ses actions.
 */
import { avecSigne } from '../lib/avecSigne';
import { elanDe, perdreLElan, regleDElanJoue, testDeCorpsACorpsRate, type RegleDElan } from '../engine/elan';
import { nomDe, nomOuAbsence } from '../engine/nom';
import { atoutsOptionnelsDe } from '../engine/atoutsOptionnels';
import type { Get, Set } from './flowTypes';
import type { FragmentDeTables } from './tablesPosees';
import type { CatalogueDeLaPartie, MachinerieDuNoyau } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { fenetreSansTemoin, tickCombatAuto } from './combatAuto';
import type { ModeDeTouche } from '../data/schemas/grammaire/valeurs';
import { pointeurDeplace, type Jeu, type BattleState, type ShootingStanceKey } from './etat';
import {
  ACTION_GATES,
  actionGate,
  armeADistanceParDefaut,
  etatDeLaBarre,
  refusDeLOffreHorsDuTour,
  type ContexteDOffre,
  type EtatDeLaBarre,
} from './actionRegistry';
import type { BattleActionMode } from '../data/schemas/defs/actions';
import type { CounterParticipant, CounterDeclaration, IssueDEmpoignade, PendingGrapple, SuiteDeCoup, PendingAttack, EnchainementDuCoup } from './pendings';
import { fleeBackstab, fleeTouche, fleeToucheDu, issueDOppose } from './pendings';
import { SceneEntity, porteMasquee, structureIsDown } from './monde/scene';
import * as travelFlow from './travelFlow';
import { groupeAuxAguets } from './travelPostes';
import { continueRestNights } from './restFlow';
import { continueRiverDayAfterCascade, continueRiverDayAfterExposure } from './riverVoyageFlow';
import { Combatant, CHAR_LABELS, DIFFICULTE_PAR_DEFAUT, sommeDesModificateursDR, type FireArc } from '../engine/types';
import { hostStep, pushDisplay, temoinSiSansJet, testeurDOffice } from './rollSeam';
import { rollLine, type RollLineParts } from './ligneDeJet';
import { attaqueDeCle, type AttackKind, selfManeuversOf } from '../engine/creatureAttacks';
import { battleRng } from './battleRng';
import {
  activeCombatant,
  jetDeRecharge,
  appliquerLaRecharge,
  firedWeapon,
  openAttackCascade,
  glisseDeLaMain,
  poserLeTestDeMain,
  fermerLEnchainement,
  startDisengage,
  sacrifierLAvantagePourPartir,
  completeFlee,
  poursuivreLaFuite,
  startAuContact,
  startGrapple,
  resolveGrappleWin,
  applyAttackResult,
  jouerLesTirsDeBordee,
  modificateursDeVisibiliteDuTir,
  openSurfacedDefense,
  castSpell,
  refusDuLancer,
  applyCast,
  effectiveSpellOf,
  finishPlayerAction,
  applyMiscast,
  useSpellComponent,
  checkBattleOver,
  resumeEnemyTurn,
  poursuivreLaSerie,
  advanceTurn,
  franchirLeTour,
  resolveRoundBoundary,
  enterRoundStartPause,
  lancerLeRound,
  inFiringBand,
  maybeRunEnemyTurn,
  resumeSuspendedAI,
  resumeManeuverDefense,
  attackerFumbled,
  applyOups,
  jouerLApresCoup,
  ciblesDuBalayage,
  ciblesDeLaDoubleFrappe,
  resolveDualSecond,
  paireDesDeuxArmes,
  seuleLaSecondeMainGatee,
  overcastTargetCandidates,
  overcastReset,
  attackWeaponOf,
  victimeDuCoup,
  applyWail,
  spellSightOf,
  castZoneSpell,
  castCommitZone,
  ancreDeLaZdE,
  resoudreLeSortDeZone,
  routeCounterspell,
  applyCounterspellOutcome,
  applyCounterspellFallback,
  refusDeSUnir,
  counterspellDeclarePhase,
  counterspellRolls,
  resumeAfterCounterspell,
  openCastOppositionStep,
  castExtraTargets,
  resolveCastChain,
  applySurprise,
  resolveMovement,
  retenuParLaPeur,
  markActed,
  noteApproachMove,
  journaliserLEscalade,
  clearApproachMoves,
  frenzyTarget,
  finishCombatEnd,
  battleAreaTargets,
  siegeBlastRadiusTiles,
  startleOnStormAtCombatStart,
  stampEnvWeatherAtCombatStart,
  windsOfMagicAtCombatStart,
  releaseSeatsOfCombatants,
  payerLeTirRapide,
  defenseEnv,
} from './combatFlow';
import {
  auContactEligible,
  gratuiteDeLaPrise,
  payerLaGratuiteDeLaPrise,
  refusDEmpoignade,
  resolveManeuver,
  avantageDebite,
  availableAttacks,
  attaqueImmediate,
  startBattement,
  startDistraire,
  resolveBattement,
  resolveDistraire,
  meilleurTestDuDistraire,
  testsDuDistraire,
  battementFoes,
  distraireFoes,
  adversairesDuBattement,
  adversairesADistraire,
  alliesDuRang,
} from './combatManeuvers';
import { resolveWeaponArea } from './combatArea';
import { removeEntity, applyZoneCrossings, displaceSmaller } from './combatPlacement';
import { hasBattement, dualStrikeDefensePenalty } from '../engine/combatFeatures/dispatch';
import { cibleDegagee, makeLosMemo } from './monde/lineOfSight';
import { smokeOf, captureMoveSnapshot, formationDeCombat, moveEnv, campAuContact } from './monde/combatGeometry';
import { emitCombatEvent } from './combatEvents';
import { campOf } from '../engine/relations';
import { endTurnArmed, turnEconomyStamp, wastesAction } from './endTurnGuard';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { EMPTY_FLOW, flowEffects } from '../engine/flowCore';
import { pickActiveModalKey } from './modalArbiter';
import { champAttendSaFenetre } from './targetingHolder';
import { hasFreeWeaponAttack, refusActionDepensee, refusDeCourse, refusHorsDEtatDAgir, refusSetDejaChange } from './refusDuTour';
import { mountMovement, budgetDuTourDeCourse, mountUp, harnacher, dismount, mountOf, mountablesNear, isControlledMount, insertByInitiative } from './mount';
import { compagnonsDuHeros, heroCombatMount } from '../engine/mountTravel';
import { freeTilesNear } from './summonFlow';
import { accepteUnCavalier } from '../engine/traits/dispatch';
import { refKey } from '../engine/careerSlots';
import { type CombatEvent, entiteDAction, ev, evDAction, evDuGeste, evDuGesteDeLEntite, evLines, journaliser } from './combatLog';
import { auteurDeLaCause, constaterDeces, survivreParLeDestin, type FateSaveSource } from '../engine/fortune';
import { reprendreLOperationApresLeDestin } from './medicFlow';
import { courseArmee, intentionDuClic, intentionDuProprietaire } from './localIntent';
import { refuserGeste, refuserGesteDuSiege } from './refusVisible';
import type { GesteFermable } from './actionsDuNoyau';
import { refuseSi } from './verrousDeFiche';
import { lacherLeBouclierDuBinome, ramasserDuSol, ramasserHorsCombat } from './objetsAuSol';
import {
  nePeutPasDifferer,
  jouerFlowEntier,
  MAIN_RENDUE,
  entityPickables,
  cleFeuilleRamassee,
  applyEffects,
  openSkillTest,
  drainPendingLog,
  rencontreDeLaScene,
  refusDeLancerLeCombat,
  jouerLesClotures,
  gesteOuvert,
  confierLaSuite,
  runFlow,
} from './combatEffects';
import { combatConditionCtx } from './combat/flowEval';
import type { MovementBlockReason } from './combatFlow';
import { t } from '../i18n';
import { backstabWeapon, coupAuJet, coupAApplique, type AttackResult } from '../engine/combat';
import { disengageFrom, isEngaged, setContact, setEngaged, clearContact, meleeReachRank } from '../engine/engagement';
import { clearGrapple, setGrapple } from '../engine/grapple';
import { applyOps } from '../engine/ops';
import { opPsy } from '../engine/psych/opsPsy';
import { groupAdvantage, mirrorPools } from '../engine/advantagePool';
import { avantageDiffere, campGain, cederLeMomentum, spendableAdvantage, startAdvantagePools } from './combat/advantagePool';
import { alliesSansBouclier, payerLaReaction, prixDeLaReaction, reactionsDuBouclier } from './combat/porteBouclier';
import { adversairesEngages } from './combat/desengagement';
import { combatSubstitute, skillAdvantageCap } from '../engine/skillCombatApps';
import {
  isArcaneSpell,
  reserveDUnAutreVent,
  reserveAEvacuer,
  isMagicMissile,
  castBlockedBy,
  spellTargetCount,
  castAfterCrit,
  focusCriticalDR,
  tableDeMaladresseDeFocalisation,
  roundsDeReserveAboutie,
  consumeMalepierre,
  malepierreItemOf,
  niSansFocalisation,
  entreeDeFocalisation,
} from '../engine/magic';
import { domainSeaFocusCritMiscastMajeure } from '../engine/domainAttributes';
import { type OvercastAxis, overcastSourceOf, extraTargetCapacity, overcastDurationParts } from '../engine/overcast';
import { resolveOpposed, ligneSansJet, cibleMesuree, ISSUE_AVANT_LE_JET } from '../engine/tests';
import { dispellableSpellsOn, dissipateSpell } from '../engine/dispel';
import { type Applique, type FaitApplique, entreeDeFait, faitsDe } from '../engine/faits';
import { effectiveChar, bonus } from '../engine/characteristics';
import { spendResolveForPsychImmunity, calmeDAcquisition, ciblesDAnimositeAcquise, PSY } from '../engine/psychology';
import { recomputeLoadout, chargerLesArmesDuCombattant, unloadWeapon, choisirLaMunition, loadoutSetActive, loadoutLabel } from '../engine/items';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { talentFearIndice, hasCommandTeam, hasFocusHarmony } from '../engine/combatFeatures/dispatch';
import { alliesAPorteeDeVoix, teamCommandTargets } from './monde/commandTeam';
import { consommableDe, usageConsommeLObjet } from '../engine/consumables';
import { consignerLaDose, refusDeConsommer, refusHorsDuJeu, runConsumable } from './consumableFlow';
import {
  isOutOfAction,
  removeCondition,
  canTakeAction,
  peutEntrerEnFrenesie,
  stacks,
  COND,
  releaseConditionLocks,
  raisonRefusDetermination,
  refusDeDetermination,
  fenetreDetermination,
  syncDerivedConditions,
  isConditionLocked,
  soinDeDetermination,
  poseDeterminationCanceller,
  isActionLocked,
} from '../engine/conditions';
import {
  modesDOuverture,
  HEAL_MODES,
  raisonDeModeDeSoinEnCombat,
  resolveWoundsHeal,
  resolveBleedHeal,
  resolveExtractLodgedAmmo,
  applyHealWounds,
  soinDOuverture,
  refusDuTestDeSoin,
  difficulteDuSoin,
  actePanse,
  retirerUnBandage,
  IDS_DU_TEST_DE_SOIN,
} from '../engine/healing';
import { jetDuSoigneur, refusDesBandages, refusDuModeDuSoin, refusDuSoigneur, refusDuTestDuSoin } from './soin';
import { patientDuSoin, soinDeLActe } from './acteDeSoin';
import { hasWaterContainer, waterSprayCandidates } from '../engine/suffocation';
import { treatTrauma, receiveMedicalAid } from '../engine/trauma';
import { suspendSource } from '../engine/suspension';
import { compteursDeRencontreRemis, entreeEnRencontre } from '../engine/persistence';
import { testValue, actorHasSkill, soutienDuMeneurEtendu, type SupportDetail } from '../engine/skills';
import { placeCombatant, projeterLaBete } from './monde/spawn';
import { ficheExigeeDuPnjDeScene } from './monde/sceneNpc';
import {
  applyShipPostes,
  autoFormCrews,
  shipOfCrew,
  servablePostes,
  serveAtPoste,
  leaveChef,
  isPosteManned,
  rechargeDuTour,
} from './monde/shipPostes';
import { preparerPoussee } from './pousseeDeCombat';
import { applyShipManeuver, maneuverCrewTotal, deriveManeuverFromCrew, viragesAdmis } from './shipManeuver';
import {
  crewTestContributors,
  navigationDuNavire,
  shipCrewAssignments,
  shipMoraleScore,
  shipUndercrew,
  shipSaboteurDR,
  applyShantyToCrew,
  quartIndex,
  quartChante,
  chanteurDuNavire,
  withCrewActed,
  chansonsDuChanteur,
} from './shipCrew';
import { freeActFirst } from './turnEconomy';
import { preemptShooterIds } from './targeting';
import {
  resolveSteamSave,
  continueSeaDayAfterCascade,
  continueSeaDayAfterScorbut,
  continueSeaDayAfterExposure,
  continueSeaDayAfterExhaustion,
  continuerLeTempsEnMer,
  finalizePortArrival,
  synchroniserAvariesDuNavire,
} from './seaVoyageFlow';
import { continueSeaActivitiesAfterCascade } from './seaActivities';
import { drDuCritiqueDeNavire, synchroniserLesEtatsNavals } from '../engine/shipCritical';
import { resolveCrewTestByRoles, crewTestSuccess, capToSuccesMinime, crewRoleValue } from '../engine/crewMorale';
import { knownShanties } from '../engine/combatFeatures/dispatch';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import { acquerirLeTrait } from './cibleAcquise';
import { combatStakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { actionDuVerbe, entreeDe, regle, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { idDeLaStructure, isInanimate, structureCombatant } from '../engine/structures';
import { targetArc, headingToBear } from './monde/fireArc';
import { capEnCombat } from './planDeNavire';
import { facingToward } from '../geometry/dir8';
import { bearingPostes, mostArmedSide } from './monde/shipBattery';
import { resolveVolley } from '../engine/volley';
import type { ShipManeuverParticipant } from './pendings';
import { estNavire, isVehicle, milieuDeLaCoque } from '../engine/coque';
import { estAmarree, poserLesGrappins } from './grappins';
import { estLeNavireDeCampagne, lierLaCoqueDeCampagne } from './monde/coqueDeCampagne';
import { navalTestTypeDR, hullNavalTraits } from '../engine/navalTraits';
import { sceneZonesToBattle } from './monde/zones';
import { resetFields } from './stateFields';
import { seaMagicContext, touchActors } from './combatOrParty';
import { acteursEnJeu, actorIn, inBattleId, porteurParId } from './monde/combatants';
import { effectifDeLaCompagnie, membreParId, type CampsDeLaRencontre } from './compagnies';
import { refusDImmunite } from './determinationDuJet';
import { porteurDeLObjet } from './monde/carrier';
import { garanti } from '../lib/garanti';
import { nomEnVue } from './visionDuGroupe';
import { sourcePsyAuCombat } from './monde/porteurs';
import { armeDuJetDeRecharge, progresDeDissipation, progresDeFocalisation } from './progresEtendu';
import { aPorteeDe } from './monde/exploreNav';
import { aiDriven, controlsCombatant, influencesLocally, decidingSeat, refuserAuSiegeAgissant } from './netOwnership';
import { batteryBlock, currentTargetingMode, type BattleClickOpts, type OptionsDuClic } from './targetingModes';
import { appliquerLaRecuperation, entreeDeLaRecuperation, resolveRecoverTest } from './combat/recover';
import { fireRoundStartTriggers } from './combat/roundHooks';
import { jouerLesFinsDEffet } from './combat/triggeredTest';
import { conjureFormOptions } from '../engine/conjuredWeapons';
import { declarationDuReglageNomme, type CorpsDesReglages } from './reglagesDuJet';
import type { ChoixDesFenetres, CorpsDesChoix } from './choixDesFenetres';
import {
  refusDeLaForme,
  refusDeLaPose,
  refusDuCapDePoussee,
  refusDuChoixCritique,
  refusDuChoixDeCibles,
  refusDuPasDeSurincantation,
} from './fenetreDIncantation';
import { estCapDePoussee } from './reglagesDIncantation';
import { sortDeDomaineAccessibleParTrait, sortsDisponibles } from '../engine/sortsDuPnj';
import { moveReachFor, tileKey, Pt } from './monde/path';
import { chebyshev } from '../engine/grid';
import { distanceDeCombat, distanceDeContact } from './monde/footprint';
import { combatOrder, rollInitiative } from './combatSetup';
import { dansLaZoneJouable, isMerScene } from './monde/scene';
import { sceneMetresPerTile } from '../geometry/grid';
import { bus, EVT } from './bus';
import {
  advanceCascade,
  parqueeHorsDeSaScene,
  maladresseCourante,
  finalizeCascade,
  setCascadeChoice,
  setCascadeAmount,
  poserLesParticipants,
  suspendActiveCascade,
  reprendreLaPile,
  sortirDeLHote,
  confierLaHalte,
  reprendreLePilote,
  bornerLaSequenceOuverte,
} from './cascade';
import { abandonSequence, closeSequenceRound, pasVersLAbandon } from './sequenceCore';
import { checkPartyWiped } from './partyWipe';
import { entreeDuJetDeFrenesie, jetImmunise, parryWeaponOf, rangeesAReglerIci, type CloturesDuJet } from './rollFlowSpecs';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import { actionsAuthorees } from './monde/usable';
import { testDeRegle } from '../engine/reglesChiffrees';
import { testDuCavalier } from '../engine/movement';
import { varierLaReserve } from '../engine/talentEffects';
import { campDuJet, ligneDeTexte, type EntreeDuJournal } from '../engine/journal';
import { recapDe } from './recapLine';

type SpellData = EntreeDuDataset<'spells'>;

/** La ligne du jet de Dissipation, figée à son ouverture sur sa valeur, Soutien « même Domaine » compris. LDB 46 l.158-162 */
const ligneDeDissipation = (lanceur: Combatant, value: number, soutien: SupportDetail, cat: Catalogue): RollLineParts =>
  rollLine({ actor: lanceur, test: { skill: { id: 'langue', spec: 'magick' } }, difficulty: 'intermediaire', valeur: value, soutien: soutienDuMeneurEtendu(soutien) }, cat);

/** Un flux DIFFÉRÉ tient la main (modale de jet/révélation, ciblage par carte : Frappe Mortelle,
 *  2ᵉ frappe, Surincantation +Cible, pose de zone) :
 *  toutes les actions d'INTENTION de la hotbar sont inertes — on ne change pas d'action au milieu
 *  d'un jet. La console masque ses cases, mais ce garde-fou couvre AUSSI le clavier, les
 *  intents coop et la recette. */
const combatBusy = (s: Pick<Jeu, 'pendingCleave' | 'pendingDualStrike' | 'pendingCast'>): boolean =>
  !!(pickActiveModalKey(s) || s.pendingCleave || s.pendingDualStrike || s.pendingCast);

/** La barre d'un geste de combat hors des verbes de la barre (#3700) : son verdict (`etatDeLaBarre`), et un Sort qui
 *  désigne ses cibles ou pose sa zone (`pendingCast`), qu'elle ne compte pas, tient la main. */
function barreDuGeste(s: Jeu): EtatDeLaBarre {
  const barre = etatDeLaBarre(s);
  return barre.forme === 'ouverte' && s.pendingCast ? { forme: 'tenue', raison: t('barre.mainTenue') } : barre;
}

/** Le refus du geste de combat de l'acteur `acteurId` (#3700) : la barre (`barreDuGeste`), puis l'actif, dit par
 *  `horsDuTour`. `null` = admis. */
function refusDuTourDe(s: Jeu, acteurId: string, horsDuTour: string): string | null {
  const barre = barreDuGeste(s);
  return barre.forme !== 'ouverte' ? barre.raison : barre.active.id !== acteurId ? horsDuTour : null;
}

/** Refus de prendre le set d'armes `loadoutId` de `hero` : en combat, le tour (`refusDuTourDe`), puis le set déjà
 *  changé ce tour (`refusSetDejaChange`) ; puis le set introuvable. Verdict UNIQUE de `prendreLaPanoplie` et de son offre
 *  (`gesteDeLaPanoplie`). LDB 13 l.106 */
export function refusDePrendreLaPanoplie(s: Jeu, hero: Combatant, loadoutId: string): string | null {
  const enCombat = s.battle ? refusDuTourDe(s, hero.id, t('cs.horsDuTour', { name: nomDe(hero) })) ?? refusSetDejaChange(s.battle) : null;
  return enCombat ?? (hero.loadouts?.some((l) => l.id === loadoutId) ? null : t('pf.loadoutNotFound'));
}

/** Refus d'incanter `spell` de `lanceur`. En combat : le tour (`refusDuTourDe`), l'Action dépensée, le sort de
 *  Domaine indisponible ; la cible s'y désigne au clic. Hors combat : un Projectile magique, le sort de Domaine
 *  indisponible hors grimoire, la cible `cibleId` qui n'est pas un héros du groupe (absente : le lanceur), puis
 *  `refusDuLancer`. Verdict UNIQUE d'`incanterLeSort` et de son offre (`gesteDIncantation`). LDB 46 */
function refusDIncantation(s: Jeu & Partial<CatalogueDeLaPartie>, lanceur: Combatant, spell: SpellData, cibleId: string | undefined, fromGrimoire = false): string | null {
  const cat = catalogueDu(s);
  if (s.battle) {
    return refusDuTourDe(s, lanceur.id, t('cs.horsDuTour', { name: nomDe(lanceur) })) ?? refusActionDepensee(s.battle) ?? refusDuSortDeDomaine(lanceur, spell, cat);
  }
  if (isMagicMissile(spell)) return t('cs.magicMissileNeedsTarget', { spell: spell.label });
  const domaine = fromGrimoire ? null : refusDuSortDeDomaine(lanceur, spell, cat);
  if (domaine) return domaine;
  const cible = cibleId === undefined ? lanceur : s.party.find((c) => c.id === cibleId);
  return cible ? refusDuLancer(s, lanceur, cible, spell, fromGrimoire) : t('cs.cibleHorsDuGroupe', { spell: spell.label, id: cibleId! });
}

/** Refus de dépenser la Détermination de `porteur` pour `option` (l'État `etat` à retirer) : verdict UNIQUE du verbe
 *  `depenserLaDetermination` et de son offre `gesteDeDetermination`. LDB 17 l.59-61 */
function refusDeDepenserLaDetermination(s: Jeu & Partial<CatalogueDeLaPartie>, porteur: Combatant, option: OptionDeDetermination, etat?: string): string | null {
  return (option === 'immuniserALaPsychologie' ? refusDImmunite(s, porteur)
    : refusDeDetermination(porteur, option === 'retirerUnEtat' ? etat : undefined, catalogueDu(s))
      ?? (option === 'retirerUnEtat' ? (etat ? undefined : t('agate.stateNotCarried')) : s.battle ? undefined : t('cs.determinationHorsCombat'))) ?? null;
}

/** L'offre de dépenser la Détermination du combattant `combattantId` pour `option` (l'État `etat` à retirer) : le geste
 *  `depenserLaDetermination` et son refus ; `null` si le combattant est inconnu. */
export function gesteDeDetermination(s: Jeu & Partial<CatalogueDeLaPartie>, combattantId: string, option: OptionDeDetermination, etat?: string): GesteFermable | null {
  const porteur = actorIn(s, combattantId);
  return porteur ? { geste: { verbe: 'depenserLaDetermination', args: etat === undefined ? [combattantId, option] : [combattantId, option, etat] }, refus: refusDeDepenserLaDetermination(s, porteur, option, etat) } : null;
}

/** L'offre d'incanter le sort `spellId` de `lanceurId` sur `cibleId` (`incanterLeSort`), `null` sans le lanceur ou sans
 *  le sort : son refus, `refusDIncantation`. PUR. */
export function gesteDIncantation(s: Jeu & Partial<CatalogueDeLaPartie>, lanceurId: string, spellId: string, cibleId?: string): GesteFermable | null {
  const lanceur = actorIn(s, lanceurId);
  const spell = entreeDe('spells', spellId, catalogueDu(s));
  if (!lanceur || !spell) return null;
  return { geste: { verbe: 'incanterLeSort', args: cibleId === undefined ? [lanceurId, spellId] : [lanceurId, spellId, cibleId] }, refus: refusDIncantation(s, lanceur, spell, cibleId) };
}

function refusDuSortDeDomaine(lanceur: Combatant, sort: SpellData, cat: Catalogue): string | null {
  return sortDeDomaineAccessibleParTrait(sort, cat) && !sortsDisponibles(lanceur, cat).includes(sort.id)
    ? t('cs.sortIndisponible', { name: nomDe(lanceur), spell: sort.label })
    : null;
}

/** Le verdict de l'ENTRÉE du registre (`actionGate`) que ce commit exécute, lu au commit comme à l'offre.
 *  Quand l'acteur est piloté (`controlsCombatant`), `refuserGesteDuSiege` dit le refus au siège qui a agi.
 *  `true` = refusé. */
function refuseParSonEntree(get: Get, set: Set, entree: string, active: Combatant, battle: BattleState, args?: ContexteDOffre): boolean {
  const verdict = actionGate(entree, { active, battle, scene: get().scene, netMode: get().net.mode, gameTime: get().gameTime, catalogue: get().catalogue, args });
  if (verdict.ok) return false;
  if (controlsCombatant(get(), active)) refuserGesteDuSiege(get, set, verdict.reason!);
  return true;
}

/** Animosité & Haine sur Destin dépensé (ADE II 09 l.15) : sur un Test de Calme raté (`calmeDAcquisition`), le
 *  Trait envers l'une des Cibles qu'offre le tueur `foeId` (`ciblesDAnimositeAcquise`, `acquerirLeTrait`) ; rend
 *  sa ligne de journal, `null` sans Trait posé d'office. */
function acquireAnimositeOnFate(get: Get, set: Set, hero: Combatant, foeId: string | undefined): string | null {
  const jeu = get();
  const tueur = foeId === undefined ? undefined : porteurParId(jeu, foeId);
  if (!tueur) return null;
  const calme = calmeDAcquisition(hero, 'intermediaire', battleRng(), jeu.catalogue);
  if (!calme || calme.success) return null;
  return acquerirLeTrait(get, set, hero, PSY.animosite, ciblesDAnimositeAcquise(hero, tueur, jeu.catalogue));
}

/** Hors bataille, le Destin résolu du héros `heroId` rend la main à ce qui l'attendait : la série d'attaques subies
 *  ouverte (`poursuivreLaSerie`), sinon l'opération dont la passe l'a ouvert (`reprendreLOperationApresLeDestin`).
 *  LDB 17 l.29-32 ; MDG 15 l.163-164 */
function reprendreHorsBatailleApresLeDestin(get: Get, set: Set, heroId: string, issue: ChoixDesFenetres['destin']['issue']): void {
  set(touchActors(get()));
  if (get().serieSubie) jouerFlowEntier(poursuivreLaSerie(get, set));
  else reprendreLOperationApresLeDestin(get, set, heroId, issue);
}

/** La bataille reprend après le Destin : la limite de Round pour une mort lente ; sinon l'issue, que le Destin différait
 *  (`checkBattleOver`, #4860), puis le tour adverse (`resumeEnemyTurn`). */
function reprendreApresLeDestin(get: Get, set: Set, source: FateSaveSource): void {
  if (source === 'slow') resolveRoundBoundary(get, set);
  else if (!checkBattleOver(get, set)) resumeEnemyTurn(get, set);
}

/** OUVERTURE partagée d'un Test d'équipage MULTI (MDG 14) : contributeurs par rôle (`crewTestContributors` —
 *  UN jet par poste, PJ interactifs, l.9/39/41), Moral, Manque de bras (l.55) et SABOTAGE (l.45-47) dérivés du
 *  navire. SOURCE UNIQUE des flux jumeaux (manœuvre / bordée) — le pending appelant y ajoute ses champs propres
 *  (turnSteps, targetId+side). `null` si aucun rôle tenu. */
function openCrewTestPending(get: Get, ship: Combatant, testTypeId: string): {
  participants: ShipManeuverParticipant[];
  essentialRoleId?: string;
  moraleScore: number;
  undercrew: ReturnType<typeof shipUndercrew>;
  extraDR?: number;
} | null {
  const { battle, party, catalogue } = get();
  if (!battle) return null;
  const partyIds = new Set(party.map((h) => h.id));
  const navigation = navigationDuNavire(get, ship);
  const contributors = crewTestContributors(ship, battle.combatants, testTypeId, partyIds, navigation, undefined, catalogue);
  if (!contributors.length) return null;
  const essentialRoleId = entreeDe('crewTestTypes', testTypeId, catalogue)?.essential.id;
  const participants: ShipManeuverParticipant[] = contributors.map((a) => {
    const role = entreeDe('crewRoles', a.roleId, catalogue);
    // LDB 09 l.30 ; #2588 Q1.
    const refus = role ? crewRoleValue(a.crew, role, navigation, undefined, catalogue).refus : undefined;
    return temoinSiSansJet({
      id: a.crew.id,
      interactive: partyIds.has(a.crew.id),
      roleId: a.roleId,
      essential: a.roleId === essentialRoleId,
      navigation,
      cumul: (battle.crewActed?.[ship.id] ?? []).includes(a.crew.id), // déjà engagé dans un Test ce Round → cumul +2 crans (l.53)
      ...(refus != null ? ligneSansJet(refus) : { result: null }),
    });
  });
  const saboteur = shipSaboteurDR(ship); // MDG 14 l.45-47 : −1..−5 DR plats
  // #221 : Traits/Améliorations navals ciblant CE type de Test d'équipage (op `skillDRBonus` à `testType`).
  const traits = hullNavalTraits(ship, catalogue);
  const extraDR = saboteur + navalTestTypeDR(traits, testTypeId, catalogue);
  return {
    participants, essentialRoleId,
    moraleScore: shipMoraleScore(get, ship),
    undercrew: shipUndercrew(get, ship, battle.combatants),
    ...(extraDR ? { extraDR } : {}),
  };
}

function visibiliteDeLaBordee(get: Get, ship: Combatant, target: Combatant) {
  const { scene } = get();
  return modificateursDeVisibiliteDuTir(get, distanceDeCombat(scene, ship, target, get().catalogue) * sceneMetresPerTile(scene));
}

/** Ligne de journal des SERVANTS d'une bordée (MDG 14 l.39 — l'équipage s'exprime, jamais un poste muet) : un PJ
 *  tenant le rôle d'Artilleur DIRIGE la batterie (nominé, l.9) ; sinon l'équipage ABSTRAIT du bord fait feu (couche
 *  Mer, l.39). PUR (lit les assignations de rôle du navire pour ce Test). */
function bordeeGunnersLine(get: Get, ship: Combatant, side: FireArc): string {
  const battle = get().battle;
  const partyIds = new Set(get().party.map((h) => h.id));
  const chief = battle
    ? shipCrewAssignments(ship, battle.combatants, 'batterie', navigationDuNavire(get, ship), get().catalogue).find((a) => a.roleId === 'artilleur' && partyIds.has(a.crew.id))?.crew
    : undefined;
  return chief
    ? t('cs.bordeeGunnersChief', { chief: nomDe(chief), side, ship: nomDe(ship) })
    : t('cs.bordeeGunnersCrew', { side, ship: nomDe(ship) });
}

/**
 * APPLIQUE une bordée (MDG 14 l.128) — corps PARTAGÉ par le confirm JOUEUR (`jetValider('tirDeBatterie')`) ET l'auto-pilote
 * NAVIRE (`tirerLaBordee`). Chaque pièce du bord qui porte a fait feu : elle se décharge (LDB 62 l.335) ; chaque
 * coup, touché ou raté, passe ensuite par la couture du coup (`jouerLesTirsDeBordee` → `applyAttackResult`), qui
 * le résout selon sa cible et consomme la munition. NE touche PAS au pending ni à `crewActed`. Rend `true` quand
 * un coup a suspendu la résolution (ses suivants reprennent à la fermeture de sa fenêtre).
 */
function applyBatteryVolley(get: Get, set: Set, ship: Combatant, target: Combatant, side: FireArc, dr: number, success: boolean): boolean {
  const battle = get().battle;
  if (!battle) return false;
  const crew = (ship.crewIds ?? []).map((id) => inBattleId(battle, id)).filter((c): c is Combatant => !!c);
  const shots = resolveVolley(ship, bearingPostes(ship, side), dr, success, crew, battleRng(), { merScale: isMerScene(get().scene) }, get().catalogue);
  for (const s of shots) { // la PIÈCE a fait feu (l.128), touchée ou non
    const poste = ship.postes?.find((pp) => pp.item.uid === s.posteUid);
    if (poste) unloadWeapon(undefined, undefined, poste);
  }
  const n = shots.length;
  const drTxt = avecSigne(dr);
  journaliser(get, set, [
    ligneDeTexte(bordeeGunnersLine(get, ship, side)), // MDG 14 l.39
    ligneDeTexte(success
      ? t('cs.bordee', { side, ship: nomDe(ship), target: nomDe(target), dr: drTxt, n })
      : t('cs.bordeeManque', { side, ship: nomDe(ship), target: nomDe(target), dr: drTxt, n })),
  ], 'tir', { actorId: ship.id, targetId: target.id, entite: entiteDAction('bordee') });
  return jouerLesTirsDeBordee(get, set, { targetId: target.id, actedAvant: get().battle!.acted, tirs: shots.map((s) => ({ tireurId: s.tireur.id, weapon: s.weapon, jet: s.jet })) });
}

/**
 * SURPRISE NAVALE (couche Mer) traduite en AVANTAGE DE POSITION — PAS de tour gratuit (une coque n'a ni Action ni
 * psychologie ; l'État Surpris LDB 16 ne s'y transpose pas → arbitrage sobre, maison). L'assaillant NON repéré a eu le
 * temps de se PLACER : chaque coque ambusher se rapproche à ~portée MOYENNE du canon (75 m, MDG 12 l.401) de sa
 * cible et vire pour amener son bord le plus armé EN BATTERIE. Repérés (Perception réussie, `noSurprise`) → non appelée :
 * placement authoré (~150 m, aucun avantage). Mute pos + facing.
 */
function applyNavalSurprisePosition(get: Get, set: Set, surprisedSide: 'groupe' | 'ennemis'): void {
  const { battle, scene } = get();
  if (!battle || !scene) return;
  const surprisedKind = surprisedSide === 'groupe' ? 'heros' : 'ennemi';
  const ambushers = battle.combatants.filter((c) => estNavire(c, get().catalogue) && c.kind !== surprisedKind && c.pos);
  const victims = battle.combatants.filter((c) => estNavire(c, get().catalogue) && c.kind === surprisedKind && c.pos);
  if (!ambushers.length || !victims.length) return;
  const mpt = sceneMetresPerTile(scene);
  const gap = Math.max(1, Math.round(75 / mpt)); // ~portée moyenne du canon (MDG 12 l.401)
  const facing = { ...get().facing };
  for (const amb of ambushers) {
    const victim = victims.reduce((a, b) => (chebyshev(amb.pos!, b.pos!) < chebyshev(amb.pos!, a.pos!) ? b : a));
    // Rapprochement le long de l'axe ambusher→victime, arrêt à ~`gap` cases (jamais plus près, jamais hors de la zone jouable).
    const dx = Math.sign(victim.pos!.x - amb.pos!.x), dy = Math.sign(victim.pos!.y - amb.pos!.y);
    let nx = amb.pos!.x, ny = amb.pos!.y;
    while (chebyshev({ x: nx + dx, y: ny + dy }, victim.pos!) >= gap
      && dansLaZoneJouable(scene, nx + dx, ny + dy)) { nx += dx; ny += dy; }
    if (nx !== amb.pos!.x || ny !== amb.pos!.y) placeCombatant(amb, scene, { x: nx, y: ny }, get().catalogue);
    // Bord le plus armé DÉJÀ aligné en batterie sur la victime (l'assaillant a choisi son bord d'attaque).
    const primary = mostArmedSide(amb);
    if (primary) facing[amb.id] = headingToBear(primary, facingToward(amb.pos!, victim.pos!));
    battle.log.push(ev('detail', ligneDeTexte(t('cs.navalSurprise', { ship: nomDe(amb), target: nomDe(victim) })), amb.id));
  }
  set({ facing, battle: { ...battle } });
}


/** Entrées des jets d'une fuite lancés et clos dans le même geste : aucune rangée ne les a montrés, le journal est
 *  leur seule surface. */
function tracerLaFuite(get: Get, set: Set, mover: Combatant, foe: Combatant, jets: { dos: boolean; touche: boolean }): void {
  const pd = get().pendingDisengage;
  if (!pd) return;
  const d = jets.dos ? fleeBackstab(pd)?.result?.attackerDetail : undefined;
  const slot = jets.touche ? fleeTouche(pd) : undefined;
  const jet = slot?.jet;
  journaliser(get, set, [
    ...(d ? [{
      sorte: 'jet' as const,
      camp: campDuJet(nomDe(foe), { teste: { skill: { id: 'corps-a-corps' } }, difficulte: d.difficulty }, d),
      reussi: d.success,
      contexte: { id: 'dansLeDos' as const },
    }] : []),
    ...(slot && jet?.target != null ? [{
      sorte: 'jet' as const,
      camp: campDuJet(nomDe(mover), { teste: { skill: slot.test.skill }, difficulte: slot.test.difficulty }, { ...jet, target: jet.target }),
      reussi: jet.success,
    }] : []),
  ], 'information', { actorId: mover.id });
}

/** `c` perd tout son élan par `regle` ; rend l'évènement du fait d'Avantage de la perte réelle. LDB 14 l.219 ; CRB 037 l.17 */
function perdreToutLElan(c: Combatant, regle: RegleDElan, cat: Catalogue): CombatEvent[] {
  const avant = elanDe(c);
  perdreLElan(c, 'tout', regle, cat);
  return elanDe(c) < avant ? [ev('detail', entreeDeFait(c, { genre: 'avantage', cible: c.id, camp: campOf(c), valeur: elanDe(c) - avant, total: elanDe(c) }), c.id)] : [];
}

/** Applique l'issue d'« Au Contact » (LDB 62 l.176) : pose/retire l'état au contact selon le choix du
 *  vainqueur (`'contact'`/`'normal'`, ou `null` = égalité → statu quo), CONSOMME l'Action (le Test
 *  opposé EST l'Action) et ferme la modale. Pas de jet ici — pose une relation symétrique. */
function applyAuContact(get: Get, set: Set, mover: Combatant, foe: Combatant, choice: 'normal' | 'contact' | null): void {
  if (choice === 'contact') setContact(mover, foe);
  else if (choice === 'normal') clearContact(mover, foe);
  const key = choice === 'contact' ? 'cs.auContactClose' : choice === 'normal' ? 'cs.auContactNormal' : 'cs.auContactTie';
  const b = markActed(get, set); // scellé AVANT la copie du journal (le déclencheur y pousse ses lignes)
  const log = [...b.log, ev('attaque', ligneDeTexte(t(key, { name: nomDe(mover), foe: nomDe(foe) })), mover.id, foe.id)];
  set({ pendingAuContact: null, battle: { ...b, action: null, log } });
  bus.emit(EVT.SCENE_DIRTY);
}

/** Applique le CHOIX du vainqueur d'un Test opposé d'Empoignade gagné (LDB 14 l.161) : l'issue en DONNÉE
 *  (`resolveGrappleWin`), puis ferme le pending ; le prix du Test est payé à sa validation (`payerLEmpoignade`).
 *  `dr` = DR net du Test (→ `ctx.sl`). */
function applyGrapple(get: Get, set: Set, actor: Combatant, foe: Combatant, mode: IssueDEmpoignade, dr: number, forceRoll: number): void {
  const line = resolveGrappleWin(actor, foe, mode, dr, forceRoll, get().forgerUnId, get().catalogue);
  set({ pendingGrapple: null, battle: { ...get().battle!, action: null, log: [...get().battle!.log, ev('attaque', line, actor.id, foe.id)] } });
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set); // les Dégâts ont pu mettre l'adversaire hors de combat
}

/** Paie le Test opposé d'Empoignade de `actor` : la gratuite de Tentacule qui le résout (`pd.membre`), sinon l'Action.
 *  LDB 14 l.161 ; LDB 85 l.405 */
function payerLEmpoignade(get: Get, set: Set, actor: Combatant, foe: Combatant, pd: PendingGrapple): BattleState {
  if (!pd.membre) return markActed(get, set);
  const a = gratuiteDeLaPrise(get().battle!, actor, foe, get().catalogue);
  if (a) payerLaGratuiteDeLaPrise(get, actor, a);
  return get().battle!;
}

/** Ce qu'un clic-sol REFUSÉ dit au joueur, par raison du résolveur (`resolveMovement`). Les raisons
 *  ABSENTES sont des verrous structurels (pas de combat/scène, ciblage armé, tour d'un autre joueur,
 *  Engagement — routé vers le Désengagement avant d'arriver ici) : elles ne répondent à aucun geste, et
 *  ne disent donc rien. */
const REFUS_DEPLACEMENT: Partial<Record<MovementBlockReason, (get: Get, active: Combatant) => string>> = {
  horsDePortee: () => t('cs.refusCaseHorsPortee'),
  mouvementEpuise: () => t('cs.refusMouvementEpuise'),
  sansChemin: () => t('cs.refusAucunChemin'),
  courseNonArmee: () => t('cs.refusCourseNonArmee'),
  frenesieEloigne: (get, active) => t('cs.frenzyMustCharge', { name: nomDe(active), foe: nomDe(garanti(frenzyTarget(get, active), active.id, 'cible de Frénésie')) }),
};

/**
 * « Retirez un État » par Détermination (LDB 17 l.61) — SOURCE UNIQUE des DEUX dépenses (l'actif du tour,
 * un porteur par id). Rend `false` quand la dépense n'a RIEN levé : le point n'est alors pas débité.
 *
 * Un État PORTÉ par un canal passif (`derivedFrom`) ne se retire pas à la main : le fait le reposerait
 * aussitôt. On SUSPEND donc la SOURCE qui le porte (`suspendSource`, le même applier que la Racine de
 * terre — LDB 72 l.28), le temps de la fenêtre que l'op PORTEUSE déclare (`fenetreDetermination`,
 * `ResolveWindow` en donnée ; défaut LDB 16 l.117) ; la réconciliation retire l'État, et l'expiration
 * de la fenêtre le repose. Aucune famille d'entité n'est nommée ici.
 *
 * Le pion peut être PARTAGÉ avec une cause native (KO à 0 PB — LDB 16 l.115) : ce que la suspension n'a
 * pas emporté, le retrait de LDB 17 l.61 l'emporte.
 * Le seul REFUS est celui que la donnée déclare (`raisonRefusDetermination`), ÉVALUÉ D'ABORD : rien
 * n'est soigné ni débité sur une dépense refusée. `soigne` = les Blessures que `EtatData.resolveHeals`
 * déclare (LDB 17 l.61), rendues AVANT le retrait — c'est ce soin qui lève le verrou d'À Terre
 * (LDB 18 l.15). La dépense est ATOMIQUE : retrait non acquis, le soin est repris.
 */
function retireEtatParDetermination(c: Combatant, conditionName: string, now: number, a: Applique, cat: Catalogue): boolean {
  if (raisonRefusDetermination(c, conditionName, cat)) return false;
  const avant = stacks(c, conditionName, cat);
  const soigne = soinDeDetermination(c, conditionName, cat);
  const soin: Applique = [];
  const retrait: Applique = [];
  if (soigne > 0) applyHealWounds(c, soigne, soin, { wake: false }, cat);
  const src = c.conditions.find((x) => x.id === conditionName)?.derivedFrom?.src;
  const fenetre = src ? fenetreDetermination(c, conditionName, now, battleRng(), cat) : undefined;
  if (src && fenetre) {
    // GRANULAIRE (#1695) : « Retirez un État » (LDB 17 l.61) — une source qui en porte PLUSIEURS
    // (Transmutation de Chamon : Aveuglé, Assourdi, Sonné) ne perd que celui que la dépense vise.
    suspendSource(c, src, fenetre, 'Détermination (conscience)', determinationWindowId(conditionName), conditionName);
    // Le retrait du pion porté est dit par `cs.determinationRemove` : la réconciliation n'en verse que le fait.
    const r = syncDerivedConditions(c, cat);
    const dit = faitsDe(r).find((f): f is Extract<FaitApplique, { genre: 'etat' }> => f.genre === 'etat' && f.id === conditionName && f.valeur < 0);
    retrait.push(...r.filter((e) => e.sorte !== 'fait' || e.fait !== dit));
  }
  // LDB 17 l.61 ; Lustria 86 l.90
  const pions = (c.activeEffects ?? []).some((e) => e.retraitParDetermination === conditionName) ? stacks(c, conditionName, cat) : 1;
  if (stacks(c, conditionName, cat) >= avant) removeCondition(c, conditionName, pions, retrait, cat);
  const retire = stacks(c, conditionName, cat) < avant;
  // ATOMICITÉ : le point n'est pas débité quand rien n'est levé (appelants) — le soin ne doit pas rester
  // non plus. Reste ici le retrait qu'un PLANCHER de pions dérivés refuse (`retireEtat`).
  if (!retire && soigne > 0) {
    c.wounds.current -= soigne;
    syncDerivedConditions(c, cat);
  }
  if (retire) a.push(...soin, ...retrait);
  return retire;
}

/** Les trois options de la dépense d'un Point de Détermination (LDB 17 l.59-61). */
export type OptionDeDetermination = 'immuniserALaPsychologie' | 'ignorerLesCritiques' | 'retirerUnEtat';

/** Dépense d'un Point de Détermination de `c` pour `option`, l'État `etat` pour le retrait : les lignes du journal, ou
 *  `null` quand rien n'est levé et que le point n'est pas débité. Le verdict (`refusDeDetermination`) précède. */
function depenseDeDetermination(c: Combatant, option: OptionDeDetermination, etat: string | undefined, now: number, cat: Catalogue): EntreeDuJournal[] | null {
  switch (option) {
    case 'immuniserALaPsychologie': {
      const sortie: Applique = [];
      const depense = spendResolveForPsychImmunity(c, sortie);
      return depense && [ligneDeTexte(t('psy.determinationImmune', { name: nomDe(c) })), entreeDeFait(c, depense), ...sortie];
    }
    case 'ignorerLesCritiques': {
      const depense = garanti(varierLaReserve(c, 'determination', -1), c.id, 'Point de Détermination dépensé');
      const sortie: Applique = [];
      poseDeterminationCanceller(c, { scale: 'rounds', left: 1 }, 'Détermination (Critique)', sortie, cat);
      return [ligneDeTexte(t('cs.determinationCrit', { name: nomDe(c) })), entreeDeFait(c, depense), ...sortie];
    }
    case 'retirerUnEtat': {
      const sortie: Applique = [];
      const retire = retireEtatParDetermination(c, garanti(etat, c.id, 'État retiré par Détermination'), now, sortie, cat);
      if (!retire) return null;
      const depense = garanti(varierLaReserve(c, 'determination', -1), c.id, 'Point de Détermination dépensé');
      return [ligneDeTexte(t('cs.determinationRemove', { name: nomDe(c), cond: refLabel('etats', { id: etat! }, etat, cat) })), entreeDeFait(c, depense), ...sortie];
    }
    default: return option satisfies never;
  }
}

/** `effectId` de la fenêtre ci-dessus — PRÉFIXE commun, que les lecteurs retrouvent par ce nom. */
export const DETERMINATION_CONSCIENCE_ID = 'determination-conscience';

/** IDENTITÉ d'une fenêtre de Détermination : une par ÉTAT visé (#1695). Une nouvelle dépense sur le MÊME
 *  État REMPLACE la sienne ; deux dépenses sur deux États d'une même source (LDB 17 l.61, « Retirez un
 *  État » par point) ouvrent DEUX fenêtres — la seconde n'écrase plus la première. */
export const determinationWindowId = (conditionId: string): string => `${DETERMINATION_CONSCIENCE_ID}:${conditionId}`;

/** CLÔTURE d'une cascade — partagée par la validation d'étape (`validerLEtape`) et la sortie de son bilan (`terminerLaCascade`),
 *  posée par `brancherLeJeu` pour la reprise d'une séquence parquée. Le JOUR de voyage
 *  (`purpose:'travelDay'`) se ROUTE par domaine — fluvial (recalcul des km puis halte/arrivée) OU
 *  terrestre (marche forcée eager/nuit + halte/arrivée) : le domaine se lit sur le plan (`river`
 *  présent = descente fluviale), pas par deux chemins ad hoc. */
export function dispatchCascadeDone(get: Get, set: Set, done: ReturnType<typeof advanceCascade>): void {
  // Un geste hors cascade (document, désignation) que la séquence a ouvert tient la main : son dénouement, toutes bornes
  // comprises, se joue à sa fermeture, comme la suite d'un commit qui rend la main. #5640
  if (done && gesteOuvert(get())) { confierLaSuite(set, [{ verbe: 'denouerLaSequence', done }]); return; }
  // Une cascade de NUIT/voyage (faim, exposition, maladie) a pu anéantir tout le groupe : défaite AVANT
  // de reprendre la route — no-op en combat (`combatEndBoundary` gère la défaite via `battle`).
  if (done && checkPartyWiped(get, set)) return;
  // `handled` : un dénouement a été joué (le filet `checkBattleOver` de fin ne se déclenche que pour
  // une clôture NON routée). Deux étages, dans l'ordre historique de la chaîne :
  //  (1) le dénouement de `purpose` — exclusif PAR CONSTRUCTION (une séquence porte UN `purpose`) ;
  //  (2) les BORNES portées par la séquence — CUMULATIVES depuis #942 L1 : deux fragments FUSIONNÉS
  //      (append de même `purpose`) apportent chacun sa borne ; une chaîne `else if` n'en jouait
  //      qu'UNE et affamait les autres (ex. `maneuverResume` mangé par `roundBoundary`).
  let handled = false;
  // Repos MULTI-JOURS (#347) : la nuit qui vient de se clore en enchaîne une AUTRE tant qu'il en
  // reste (une nuit INTERMÉDIAIRE d'un séjour ne porte jamais `travelHalt`, cf. `openRestNight` — seule la
  // DERNIÈRE nuit peut le porter).
  if (done?.purpose === 'night' && done.restNights && done.restNights.nightsLeft > 0) { continueRestNights(get, set, done.restNights); handled = true; }
  else if (done?.purpose === 'travelDay') {
    handled = true;
    // Une journée que l'effet d'un péril a menée hors de sa scène est un voyage interrompu, dans tout milieu. #4115
    if (parqueeHorsDeSaScene(get(), done)) set({ travelPlan: { ...get().travelPlan!, interrupted: true } });
    if (get().travelPlan?.river) continueRiverDayAfterCascade(get, set, done);
    else if (get().travelPlan?.sea) continueSeaDayAfterCascade(get, set);
    else travelFlow.continueTravelDayAfterCascade(get, set, done);
  }
  // Exposition hydrique fluviale (MSRC 16) surfacée APRÈS le jour (#344) : la clôture reprend la fin du
  // jour (halte de nuit / arrivée), DIFFÉRÉE le temps du Test de Résistance — sinon le Repos et l'Exposition
  // se court-circuitent et la journée suivante ne se ré-arme jamais (patron du sibling `seaScorbut`).
  else if (done?.purpose === 'riverExposure') { continueRiverDayAfterExposure(get, set, done); handled = true; }
  else if (done?.purpose === 'sequence') { closeSequenceRound(get, set, done); handled = true; } // manche de SÉQUENCE close → le socle résout puis rouvre/dénoue (noyau/sequenceCore)
  // Entretien-survie maritime surfacé au MJ (#272 résiduel, seam #275) : la clôture enchaîne la phase suivante de la journée.
  else if (done?.purpose === 'seaScorbut') { continueSeaDayAfterScorbut(get, set, done.participants); handled = true; }
  else if (done?.purpose === 'seaExposure') { continueSeaDayAfterExposure(get, set, done.participants); handled = true; }
  else if (done?.purpose === 'seaExhaustion') { continueSeaDayAfterExhaustion(get, set, done.participants); handled = true; }
  else if (done?.purpose === 'seaHealth') { continuerLeTempsEnMer(get, set, done.participants); handled = true; }
  else if (done?.purpose === 'seaActivities') { continueSeaActivitiesAfterCascade(get, set); handled = true; } // Activités en mer (#273 Étape 2) → Commerce d'opportunité séquencé puis halte
  // ── Étage 2 : BORNES portées par la séquence — plus une chaîne EXCLUSIVE (#942 L1) ──
  // Accostage à FINALISER à la clôture (désertion à la relâche surfacée, #387) : `travelPlan` est déjà nul
  // ici (l'arrivée l'a annulé) — la séquence porte sa continuation dans `portArrival`. Couture GÉNÉRALE
  // (la CLASSE « séquence dont la fermeture finalise une transition ») : `pendingCascade` est DÉJÀ null.
  // INDÉPENDANTE des trois bornes de combat ci-dessous : elle se joue TOUJOURS si présente.
  if (done?.portArrival) { finalizePortArrival(get, set, done.portArrival); handled = true; }
  // HALTE DE VOYAGE : la route reprend au matin, quel que soit le `purpose` de la séquence qui porte la borne — la nuit
  // elle-même, ou la séquence qui tenait la main quand la nuit sans jet s'est close. Une séquence qui tient encore le
  // slot la reçoit à son tour (`confierLaHalte`). #5167
  if (done?.travelHalt) {
    if (!confierLaHalte(get, set)) travelFlow.continueTravelAfterNight(get, set);
    handled = true;
  }
  // La SUITE confiée à la séquence (#5904, `combatEffects.confierLaSuite`) : la continuation de l'appelant, pas un
  // dénouement — elle ne retient pas la reprise de l'IA.
  if (done?.apresSequence) jouerLesClotures(get, set, done.apresSequence);
  // Fin de combat : l'écran de victoire/défaite prend la main. EXCLUSION MÉTIER déclarée avec les deux
  // bornes suivantes (jamais un accident de chaîne) — combat TERMINÉ ⇒ ni tour à reprendre, ni Round
  // suivant à ouvrir.
  if (done?.combatEndBoundary) { finishCombatEnd(get, set); handled = true; } // Tests de fin de combat clos → écran de victoire/défaite
  // PRÉCÉDENCE déclarée `maneuverResume` > `roundBoundary` (le défaut que corrige #942 L1 était l'inverse :
  // la borne de Round, première dans la chaîne, AFFAMAIT la reprise de tour d'une séquence FUSIONNÉE).
  // Les deux bornes ne sont PAS équivalentes : au franchissement, `advanceTurn` a DÉJÀ posé `{turn: 0, round}` et
  // joué les décomptes une-fois-par-Round (`advanceTurn` → `resolveRoundBoundary` →
  // `openRoundEndCascade`) ; le `roundBoundary` de la séquence porte seulement `enterRoundStartPause`.
  // Lui céder la place SACRIFIE donc, pour le Round COURANT, la pause de début de Round et son reset
  // per-Round (`shotsThisTurn`/`acted`/`movementUsed`…) — au profit du tour EN COURS. Moindre mal :
  // l'inverse perd le tour définitivement (la pause pose `turn: -1` et GÈLE la machinerie,
  // `combatAdvanceBlocked`), alors que ce qu'`advanceTurn` re-dérivera est la borne du Round SUIVANT.
  // Chemin sans producteur mesuré aujourd'hui : `combatGate` bloque la fusion pendant un combat.
  else if (done?.maneuverResume) { resumeManeuverDefense(get, set, done.maneuverResume); handled = true; } // défense de manœuvre de zone close → reprendre le tour de la créature (attaques gratuites restantes / avance)
  else if (done?.turnBoundary) { franchirLeTour(get, set); handled = true; }
  else if (done?.roundBoundary) { enterRoundStartPause(get, set); handled = true; } // Peur de fin de Round close → pause de début de Round (PAS resolveRoundBoundary : décomptes déjà appliqués)
  // REPRISE DE L'IA à la clôture — fondée sur l'ÉTAT (un combat tourne), jamais sur le `purpose` de
  // la séquence close : une séquence `'test'`/`'affichage'` peut s'ouvrir EN COMBAT (Test déclenché
  // par `routeTriggeredTest`, révélation d'un jet subi) et c'est ELLE qui gelait le tour via
  // `combatAdvanceBlocked` — la clôturer sans reprendre laissait l'IA figée. `resumeSuspendedAI`
  // porte ses propres gardes (`combatAdvanceBlocked` : bataille finie, autre pending, cascade encore
  // ouverte ; acteur actif non piloté par l'IA) : l'élargissement ne peut pas la faire agir à tort.
  // Continuation DÉTERMINISTE de la victoire différée (#345) d'abord : `checkBattleOver` a pu DIFFÉRER
  // la cascade de fin de combat tant que ce slot était occupé — on re-vérifie ICI, slot libre, sans
  // dépendre d'un clic (`fenetreValider('debutDuRound')`). Le garde `!pendingCascade` (checkBattleOver) protège la
  // double-ouverture. `handled` (dénouement déjà joué : pause de Round, reprise de manœuvre…) garde
  // la main sur son propre enchaînement.
  if (!handled && get().battle) {
    if (!checkBattleOver(get, set)) resumeSuspendedAI(get, set); // combat non terminé → reprendre l'IA
  }
  // REPRISE d'une séquence PARQUÉE (couture de CLÔTURE, #942 L1) par la reprise partagée (`reprendreLaPile`),
  // APRÈS le dénouement ci-dessus : s'il a ouvert la suite, le slot est tenu et elle passe d'abord.
  reprendreLaPile(get, set);
}

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    denouerLaSequence: (get, set, c) => dispatchCascadeDone(get, set, c.done),
    reprendreLePilote: (get, set, c) => reprendreLePilote(get, set, c.sequence),
  },
} satisfies FragmentDeTables;

/** « Terminer » : ferme la cascade et enchaîne la suite (reprise de voyage…). Le joueur ne la joue qu'au bilan
 *  (`fenetreFermer('cascade')`, `MODAL_DEFS.cascade.sortieFermee`) ; l'abandon d'une manche à son ouverture la joue
 *  d'emblée (`jetRegler('cascade', 'abandon', true)`, `sequenceCore.ts`). */
function terminerLaCascade(get: Get, set: Set): void {
  dispatchCascadeDone(get, set, finalizeCascade(get, set));
}

/** RÉSOUDRE LE COUP d'une attaque pilotée au jet FINAL (#5636) : interposition de la défense surfacée, Tir rapide,
 *  pilonnage ou coup normal. Suite de la sortie d'hôte (`sortirDeLHote`) des flux `attaque` et `defense` : ce qu'elle
 *  pousse suit immédiatement l'hôte, et elle n'avance aucun curseur. */
function resoudreLeCoup(get: Get, set: Set, pa: PendingAttack, lance: AttackResult): void {
  const battle = get().battle;
  if (!battle) return;
  const attacker = inBattleId(battle, pa.attackerId);
  const target = inBattleId(battle, pa.targetId);
  // Tir dévié dans la mêlée (LDB 14 l.116) : la touche est appliquée à l'allié intercalé, pas à la cible.
  const victim = target && victimeDuCoup(battle, target, pa);
  const wasChain = !!pa.cleave; // cette attaque faisait-elle partie d'un balayage en cours ?
  const restitutionDeChaine = wasChain ? get().pendingCleave?.restitution : undefined;
  // Arme RÉELLEMENT employée (arme naturelle d'une manœuvre de trait comprise) : primitive
  // PARTAGÉE avec la modale d'attaque (#1026) — deux résolutions divergentes rendraient deux
  // verdicts d'interposition opposés pour le même `pa`.
  const weapon = attacker && target ? attackWeaponOf(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, battle, attacker, target, pa, get().catalogue) : undefined;
  // Défense SURFACÉE du défenseur (#989) : le jet d'attaquant est FINAL (influence jouée) — SA fenêtre de
  // défense s'interpose AVANT toute application : son étape est la suite immédiate de l'hôte. `jetValider('defense')`
  // rend la main ICI avec le résultat opposé (`pa.defended`) → un seul chemin d'application, l'interruption Tir
  // rapide comprise (#997). Un tir DÉVIÉ (victime ≠ cible) et le pilonnage de zone n'opposent personne
  // (LDB 14 l.116) : gardes portées par `surfacedDefensePending`, prédicat PARTAGÉ avec l'affichage de la
  // modale d'attaque (#1004).
  if (attacker && target && victim && weapon && openSurfacedDefense(get, set, attacker, target, weapon, pa)) return;
  if (attacker && target && victim && weapon && pa.interrupt) {
    // Tir rapide (INTERRUPTION, LDB 11 l.97-103) : le tireur n'est PAS actif (on est à pendingRoundStart). On
    // applique le tir puis on N'AVANCE PAS le tour ; on épuise son tour NORMAL — l'Action (= ce tir) et
    // le Mouvement, consommés à l'ouverture de son slot normal (loseNext*). Aucun effet début/fin de tour
    // n'est déplacé (ils vivent dans `advanceTurn` et `ouvrirLeRound`). La fenêtre du
    // défenseur surfacé s'est interposée plus haut (#997) : on arrive ici avec le résultat opposé.
    payerLeTirRapide(get, set, attacker);
    jouerFlowEntier(applyAttackResult(get, set, attacker, victim, weapon, lance, { suite: { enchainement: { mode: 'aucun' } } }));
    // Le tour n'avance pas : à la pause de début de Round (`turn: -1`), `resumeSuspendedAI`/`advanceTurn`
    // sont no-op au dénouement de la séquence.
    set({ battle: { ...get().battle! } });
    bus.emit(EVT.SCENE_DIRTY);
    checkBattleOver(get, set);
    return;
  }
  if (attacker && target && victim && weapon) {
    // PILONNAGE INDIRECT (« viser une case », AA 10 l.169/171) : la touche DÉTONE sur la CASE choisie
    // (`pa.center`). L'Atout Explosion/Tir de zone frappe UNIFORMÉMENT le rayon (RAW LDB 62 l.254) — AUCUNE
    // touche directe « primaire » ni Critique par victime (l'aire ne re-teste pas) ; `target` (l'ennemi le
    // plus proche de l'impact) n'a servi qu'à la BANDE DE PORTÉE/au DR. Réutilise le résolveur d'aire UNIQUE.
    if (pa.siege && pa.center) {
      const lines = lance.hit && lance.damage != null
        ? [ligneDeTexte(t('cf.impactDeSiege', { name: nomDe(attacker) })), ...resolveWeaponArea(get, set,
            { attacker, weapon, damage: lance.damage, location: lance.location ?? 'corps', distanceTiles: distanceDeCombat(get().scene, attacker, target, get().catalogue), center: pa.center },
            battleAreaTargets(get), battleRng()).lines]
        : [ligneDeTexte(t('cf.siegeRate', { name: nomDe(attacker) }))];
      set({ battle: { ...markActed(get, set), action: null, preview: null, log: [...get().battle!.log, ...evLines(lines, 'tir', attacker.id)] } });
      bus.emit(EVT.SCENE_DIRTY);
      checkBattleOver(get, set);
      return;
    }
    const prevActed = battle.acted; // restitution de la Frénésie (LDB 21 l.33)
    const isDualMain = !!pa.dualMode && !pa.dualSecond; // main directrice d'un dual
    const isDualSecond = !!pa.dualSecond; // 2ᵉ frappe (off-hand)
    // Maladresse de l'attaquant (LDB 14 l.19) : ÉCRITE par le temps `oupsAttaquant` de l'après-coup ;
    // mesurée ICI parce qu'elle exclut le balayage que ce site déclare ci-dessous.
    const fumbled = attackerFumbled(lance, weapon, attacker, get().catalogue);
    const off = isDualMain ? paireDesDeuxArmes(get, attacker)?.secondaire : undefined;
    // L'enchaînement se déclare par le conducteur du frappeur, partition de `aiDriven` (#5042) : la machine joue
    // son balayage et sa 2ᵉ frappe, le siège humain les choisit à la fenêtre.
    const machine = aiDriven(get(), attacker);
    const coupPrincipal = (attacker.kind === 'heros' || machine) && !wasChain && !isDualSecond && !pa.freeKind;
    // Frénésie (LDB 21 l.33), `grantFreeAttack{available}` : la suite rend l'Action (`restitution`) ;
    // plafond /Round via `freeAttacksThisTurn['arme']`.
    const frenesie = coupPrincipal && hasFreeWeaponAttack(attacker, get().catalogue);
    // LES PRIX DE LA DÉCLARATION, dus quelle que soit l'issue du coup : payés AVANT lui.
    if (fumbled) set({ pendingCleave: null }); // la Maladresse interrompt le balayage
    // Maniement de deux armes, pénalité de défense (LDB 10 l.773) : `dualStrikeDefensePenalty`.
    if (isDualMain) {
      attacker.dualStrikeDefensePenalty = dualStrikeDefensePenalty(attacker, get().catalogue);
      set({ battle: { ...get().battle! } });
    }
    if (isDualSecond) set({ pendingDualStrike: null, battle: { ...get().battle! } });
    // Attaque gratuite de mêlée : compteur dû dès la déclaration, plafond `plafondParTour`. LDB 85 l.237
    if (pa.freeKind) {
      attacker.freeAttacksThisTurn = { ...attacker.freeAttacksThisTurn, [pa.freeKind]: (attacker.freeAttacksThisTurn?.[pa.freeKind] ?? 0) + 1 };
      set({ battle: { ...get().battle! } });
    }
    if (frenesie) {
      attacker.freeAttacksThisTurn = { ...attacker.freeAttacksThisTurn, arme: (attacker.freeAttacksThisTurn?.['arme'] ?? 0) + 1 };
      set({ battle: { ...get().battle!, log: [...get().battle!.log, ev('frenesie', ligneDeTexte(t('cs.freeAttack', { name: nomDe(attacker) })), attacker.id)] } });
    }
    // Tir IMMOBILE (LDB 14 l.70) : le héros a renoncé à bouger pour annuler le −10 → on consomme son
    // Mouvement du Tour. Seule CETTE posture tombe : elle a un PRIX (le Mouvement). « Dans le tas » ne
    // coûte rien (`LDB 14 l.106`). HÉROS SEUL — parité stricte avec `attackEnv` et `heldGroundStanceBlock`.
    if (pa.tirImmobile && weapon.type === 'distance' && attacker.kind === 'heros') {
      const b2 = get().battle;
      if (b2) {
        const { tirImmobile: _depensee, ...restantes } = b2.stances?.[attacker.id] ?? {};
        set({ battle: { ...b2, movementUsed: mountMovement(b2, attacker, sceneMetresPerTile(get().scene)), stances: { ...b2.stances, [attacker.id]: restantes } } });
      }
    }
    // CE QUE CE SITE FERA APRÈS LE COUP (#1508) — donnée d'ENTRÉE : tout ce qui DÉPEND de l'issue du
    // coup (Frappe Mortelle qui exige la mort LDB 14 l.9, ouverture de la 2ᵉ frappe qui lit l'étape de
    // Critique, effets de la manœuvre gratuite, Action rendue, gratuites « à la touche ») voyage avec
    // lui et se joue quand elle est connue — une fenêtre ouverte ici l'emporte dans sa charge.
    // Maniement de deux armes : l'Avantage des deux frappes est différé. `pa.grapple` = Empoignade
    // (LDB 14 l.159) : pose l'Empoignade au lieu des Dégâts.
    const suite: SuiteDeCoup = {
      deferAttackerAdvantage: avantageDiffere(pa),
      grapple: pa.grapple,
      ...(pa.freeKind || frenesie ? { restitution: { prevActed } } : restitutionDeChaine ? { restitution: restitutionDeChaine } : {}),
      ...(pa.freeKind ? { manoeuvre: { kind: pa.freeKind } } : {}),
      // Talents d'attaque DÉCLENCHÉE (Assaut féroce, LDB 10 l.72) : `grantFreeAttack{onHit, immediate}`.
      ...(coupPrincipal ? { gratuitesALaTouche: true } : {}),
      // L'ENCHAÎNEMENT se DÉCLARE, toujours : une Maladresse de l'attaquant ou une frappe du Maniement
      // de deux armes n'en ouvrent AUCUN (`aucun`) — sans déclaration, la queue partagée tomberait dans
      // le balayage de la machine (LDB 85 l.362), que ce site écarte. Manœuvre gratuite : LDB 14 l.9.
      enchainement: fumbled || isDualMain || isDualSecond ? { mode: 'aucun' } : machine ? { mode: 'auto' } : { mode: 'heros', wasChain },
      ...(isDualMain && off?.uid ? { dualMain: { offWeaponUid: off.uid, par: machine ? 'machine' as const : 'fenetre' as const } } : {}),
      ...(isDualSecond ? { secondeFrappe: true as const } : {}),
      ...(pa.reaction ? { reaction: pa.reaction } : {}),
      ...(pa.riposte != null ? { riposte: pa.riposte } : {}),
    };
    jouerFlowEntier(applyAttackResult(get, set, attacker, victim, weapon, lance, { suite }));
  }
}

/** Valide l'étape courante de la cascade (`advanceCascade`) et joue le dénouement de la dernière : la clôture du flux
 *  `cascade` (`jetValider('cascade')`), et la suite d'un geste de combat qui rend la main au curseur. */
function validerLEtape(get: Get, set: Set): void {
  dispatchCascadeDone(get, set, advanceCascade(get, set));
}

/** La 2ᵉ frappe du Maniement de deux armes sur `targetId` (LDB 10 l.767-773) ; `testPasse` : le Test de main de
 *  l'Action est déjà passé (reprise de `jetValider('mainEnsanglantee')`). */
function frapperDeLaSeconde(get: Get, set: Set, targetId: string, testPasse: boolean): void {
  const { battle, pendingDualStrike: ds } = get();
  if (!battle || !ds) return;
  const attacker = inBattleId(battle, ds.attackerId);
  const target = inBattleId(battle, targetId);
  if (!attacker || !target) return;
  const off = attacker.weapons.find((w) => w.uid === ds.offWeaponUid);
  if (!off) { fermerLEnchainement(get, set, { pendingDualStrike: null }); return; }
  if (!ciblesDeLaDoubleFrappe(get()).some((t) => t.id === targetId)) return;
  // AA 07 l.117 : la main directrice est testée à la déclaration (`openAttackCascade`).
  if (!testPasse && off.uid && seuleLaSecondeMainGatee(attacker, off.uid)) {
    poserLeTestDeMain(set, attacker, 'secondaire', { attackerId: attacker.id, targetId, location: null, result: null, weaponUid: off.uid, dualSecond: true }, 'Des deux armes', 'action/attaquer', get().catalogue);
    return;
  }
  // 2ᵉ frappe : jet IMPOSÉ + pénalité main 2nde + nouveau jet de défense (LDB 10 l.767-773).
  const { res, victim, defenseEnv } = resolveDualSecond(get, attacker, target, off, ds.jet);
  // La frappe suivante pose son slot sur l'offre que la 1ʳᵉ frappe a poussée (#5636) ; l'attente fige les lignes de
  // défense que le jet a lues.
  set({ pendingAttack: { attackerId: attacker.id, targetId, location: res.location ?? null, result: res, defenseEnv, victimId: victim?.id, dualSecond: true, weaponUid: off.uid } });
}

/** Actions de combat du store, spreadées EN TÊTE du `create`. */
export function createCombatSlice(get: Get, set: Set) {
  /** Dissout l'INTENTION LOCALE armée et dit s'il y en avait une (spec zone 4) : le clic du champ qui
   *  la consomme reste, lui, le geste par défaut. */
  const consumeIntent = (): boolean => {
    if (!intentionDuProprietaire(get)) return false;
    set({ localIntent: null });
    return true;
  };

  return {
    // ── Combat monté : Monter / Descendre — MAISON [entériné 2026-07-17] (« Met les en Maison pour le
    // moment », #526) : aucune clause de coût citable (LDB 14/15/09 + AA 9 fouillés en entier) ;
    // cadre RAW du combat monté : LDB 14 l.175-187. ──
    // Enfourcher/descendre ne demande AUCUN jet (Chevaucher sans Test si l'on a la Compétence, LDB 09 l.112)
    // → ce n'est PAS une Action (critère : tout jet = une Action) : c'est juste du MOUVEMENT (repositionnement
    // sur/hors la monture). On consomme donc le Mouvement du tour, pas l'Action — on peut enfourcher PUIS attaquer.
    monterEnSelle: (mountId?: string) => {
      const { battle, scene } = get();
      if (!battle || !scene || battle.over || battle.movementUsed > 0) return;
      const active = activeCombatant(battle);
      if (!active || active.mountId) return;
      const montures = mountablesNear(get(), battle, scene, active);
      // Monture EXPLICITE (pastille de CETTE monture) → elle, et seulement si elle est enfourchable ;
      // sinon (touche du registre) → la plus proche. Même patron que `servirLePoste`.
      const mount = mountId ? montures.find((m) => m.id === mountId) : montures[0];
      if (!mount) return;
      mountUp(active, mount);
      // Monture Nerveux chevauchée : elle perd son tour propre (LDB 14 l.182) → la retirer de l'ordre
      // (et décaler le pointeur si son slot précédait l'actif). Un destrier (sans Nerveux) garde son tour.
      const orderPatch: Partial<BattleState> = {};
      if (isControlledMount(mount)) {
        const mIdx = battle.order.indexOf(mount.id);
        orderPatch.order = battle.order.filter((id) => id !== mount.id);
        orderPatch.baseOrder = (battle.baseOrder ?? battle.order).filter((id) => id !== mount.id);
        if (mIdx >= 0 && mIdx < battle.turn) Object.assign(orderPatch, pointeurDeplace(battle, active.id, battle.turn - 1));
      }
      set({ battle: { ...battle, ...orderPatch, movementUsed: mountMovement(battle, active, sceneMetresPerTile(get().scene)), action: null, reachable: new Map(), log: [...battle.log, evDAction('deplacement', 'mise-en-selle', ligneDeTexte(t('cs.mount', { name: nomDe(active), mount: nomDe(mount) })), active.id)] } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    mettrePiedATerre: () => {
      const { battle, scene } = get();
      if (!battle || !scene || battle.over || battle.movementUsed > 0) return;
      const active = activeCombatant(battle);
      if (!active || !active.mountId) return;
      const mount = mountOf(battle, active);
      const mountName = nomOuAbsence(mount, 'combattant', active.mountId);
      const wasControlled = !!mount && isControlledMount(mount); // monture Nerveux exclue de l'ordre tant que montée
      dismount(battle, scene, active);
      // La monture Nerveux redevient un combattant indépendant → réintègre l'ordre à son rang d'Initiative.
      const orderPatch: Partial<BattleState> = {};
      if (wasControlled && mount) {
        orderPatch.order = insertByInitiative(battle.order, battle.combatants, mount.id);
        orderPatch.baseOrder = insertByInitiative(battle.baseOrder ?? battle.order, battle.combatants, mount.id);
        Object.assign(orderPatch, pointeurDeplace(battle, active.id, orderPatch.order.indexOf(active.id))); // garder le pointeur sur le cavalier qui descend
      }
      set({ battle: { ...battle, ...orderPatch, movementUsed: mountMovement(battle, active, sceneMetresPerTile(get().scene)), action: null, reachable: new Map(), log: [...battle.log, evDAction('deplacement', 'pied-a-terre', ligneDeTexte(t('cs.dismount', { name: nomDe(active), mount: mountName })), active.id)] } });
      bus.emit(EVT.SCENE_DIRTY);
    },

    // ── Désengagement (héros Engagé qui veut quitter le combat, LDB 15 l.43-49) ──
    rompreLEngagement: () => {
      const battle = get().battle;
      if (!battle || battle.over) return; // option A (Sacrifier l'Avantage) reste possible même après avoir agi
      const active = activeCombatant(battle);
      if (!active || !isEngaged(active, battle.combatants)) return;
      startDisengage(get, set, active);
    },

    // ── « Au Contact » (LDB 62 l.176, Option « Longueur d'arme », règle `combat-longueur-arme`) :
    //    Test opposé de Corps à corps mover vs foe pour entrer dans la longueur d'arme ; le VAINQUEUR
    //    choisit « combat normal » ou « au contact » (toute arme > Courte y devient improvisée). ──
    ouvrirLAuContact: (targetId: string) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      // Le Test opposé coûte l'Action.
      const refus = refusActionDepensee(battle) ?? refusHorsDEtatDAgir(active, get().catalogue);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const foe = inBattleId(battle, targetId);
      if (!foe || !auContactEligible(active, foe)) return void refuserGesteDuSiege(get, set, t('offre.sansCandidatDuContexte'));
      startAuContact(get, set, active, foe);
    },
    // ── Empoignade (LDB 14 l.161) : action à son tour entre deux Empoignés. Test opposé de FORCE OU
    //    « Briser » (Avantage supérieur, gratuit) ; le VAINQUEUR choisit Dégâts / Empêtrer / Se libérer. ──
    ouvrirLEmpoignade: (targetId: string, membre?: string) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      const foe = inBattleId(battle, targetId);
      if (!foe) return void refuserGesteDuSiege(get, set, t('offre.sansCandidatDuContexte'));
      // « Briser » ne coûte rien ; le Test opposé, son prix, que le jet redemande (`refusDuPrixDeLEmpoignade`). LDB 14 l.161
      const refus = refusDEmpoignade(battle, active, foe, membre, get().catalogue);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      startGrapple(get, set, active, foe, membre);
    },
    cliquerLaCaseDuCombat: (pt: Pt, opts?: OptionsDuClic) => {
      const { battle, scene } = get();
      if (!battle || !scene || battle.over || champAttendSaFenetre(get())) return;
      const active = activeCombatant(battle);
      if (!active || !controlsCombatant(get(), active)) return;
      // INTENTION LOCALE armée (spec zone 4) : ce clic EST son commit — elle se dissout et vaut
      // confirmation (la case a été choisie sciemment). L'intention du clic (`intentionDuClic`) se lit AVANT que
      // `consumeIntent` ne l'efface.
      const intention = intentionDuClic(get, opts);
      if ('refus' in intention) return void refuserGesteDuSiege(get, set, intention.refus);
      const { intentionId } = intention;
      const courseDemandee = courseArmee(intentionId);
      const armedTile = consumeIntent();
      const clickOpts = armedTile ? { ...opts, confirm: true } : opts;
      // Le MODE de ciblage courant peut posséder un commit-CASE (téléportation, pose de zone de sort
      // après jet, pilonnage indirect de siège, ouverture d'un sort de ZdE) — source UNIQUE targetingModes.
      const mode = currentTargetingMode(get);
      if (mode.commitTile) { mode.commitTile(get, set, active, pt); return; }
      // Mode NEUTRE = clic-sol implicite. Les modes restants sans commit-CASE (soin/munition/dissipation/
      // Détermination) ne déplacent pas au clic-case → inertes ; seul le mode neutre (action null) marche.
      if (battle.action !== null) return;
      // Engagé : pas de déplacement libre (LDB 15 l.45) → le clic-sol route vers le Désengagement.
      if (isEngaged(active, battle.combatants)) {
        startDisengage(get, set, active);
        return;
      }
      const dest = pt;
      const movement = resolveMovement(get, dest, { courseArmee: courseDemandee });
      if (movement.status === 'bloque') {
        // Le clic-sol REFUSÉ le DIT (modèle de gestes 2026-08-19 ; le survol, lui, ne peint plus rien sur
        // une case injouable — arbitrage 2026-08-24). Seules les raisons qui répondent à un GESTE du
        // joueur parlent : les verrous structurels (pas de combat, ciblage armé, tour d'autrui) ne sont
        // pas des refus, ils n'ont rien à dire. Table locale à UN consommateur (ce site est le clic-sol).
        const dit = REFUS_DEPLACEMENT[movement.reason];
        if (dit) refuserGeste(get, set, dit(get, active));
        get().effacerLApercu();
        return;
      }
      // Peur (LDB 21 l.27) : `retenuParLaPeur`. L'intention rejoue le clic BRUT (`pt`) après le Test →
      // `cliquerLaCaseDuCombat` re-résout l'escalier ; le contrôle, lui, porte sur la destination réelle (`dest`).
      const fearGateBlocks = (): boolean =>
        retenuParLaPeur(get, set, active, dest, { kind: 'tile', pt: { ...pt }, intentionId: intentionId ?? undefined });
      const geom = mountOf(battle, active) ?? active;
      const prev = battle.preview;
      if (movement.kind === 'course') {
        // Zone de Course : tap 1 = aperçu « Courir » ; tap 2 = Test de `course` (pendingRun + destination).
        if (!clickOpts?.confirm && !(prev?.kind === 'course' && prev.path === movement.path)) {
          set({ battle: { ...battle, preview: { kind: 'course', tile: { ...dest }, path: movement.path, cost: movement.cost } } });
          bus.emit(EVT.SCENE_DIRTY);
          return;
        }
        if (fearGateBlocks()) return;
        get().ouvrirLaCourse({ ...dest }, { path: movement.path, cost: movement.cost });
        return;
      }
      // Tap 1 : APERÇU (chemin + coût) — sauf confirmation directe ou re-tap de la même case.
      if (!clickOpts?.confirm && !(prev?.kind === 'deplacement' && prev.path === movement.path)) {
        set({ battle: { ...battle, preview: { kind: 'deplacement', tile: { ...dest }, path: movement.path, cost: movement.cost } } });
        bus.emit(EVT.SCENE_DIRTY);
        return;
      }
      // Tap 2 : COMMIT.
      if (fearGateBlocks()) return;
      // Annulation (R6/LOT 6) : au PREMIER segment du Tour (movementUsed === 0), on capture l'état
      // positionnel AVANT de bouger, pour pouvoir tout annuler tant qu'aucune Action n'a été prise.
      const snapshot =
        (battle.movementUsed ?? 0) === 0 ? captureMoveSnapshot(battle, get().facing) : battle.moveSnapshot ?? null;
      const path = movement.path;
      const fromPos = { ...active.pos! };
      if (isActionLocked(active, get().catalogue)) lacherLeBouclierDuBinome(get, set, active); // fuite forcée : ZI 13 l.193
      placeCombatant(active, scene, dest, get().catalogue);
      if (geom !== active) placeCombatant(geom, scene, dest, get().catalogue); // déplace la monture sous le cavalier (couple solidaire)
      displaceSmaller(get, geom); // un grand « dégage » les plus petits sous son empreinte (85 l.373-374)
      get().orienterSelonLeChemin(active.id, path);
      if (geom !== active) get().orienterSelonLeChemin(geom.id, path);
      bus.emit(EVT.ANIM_MOVE, { id: active.id, path });
      if (geom !== active) bus.emit(EVT.ANIM_MOVE, { id: geom.id, path });
      applyZoneCrossings(get, set, active, path ?? [{ ...dest }]); // Mur de feu & co (L11) : traverser coûte
      journaliserLEscalade(get, active, path);
      noteApproachMove(active, fromPos); // LDB 21 l.27 — événement EN ATTENTE : scellé à l'Action ou à la fin du tour
      // Mouvement décomposable : cumule le coût du segment ; reste en mode neutre → le joueur peut
      // re-cliquer une case (s'il reste du Mouvement) OU enchaîner une Action. Si ce segment précède
      // l'Action, on marque `movedPreAction` (verrouille tout Mouvement post-Action).
      set({ battle: { ...battle, moveSnapshot: snapshot, movementUsed: (battle.movementUsed ?? 0) + movement.cost, movedPreAction: battle.movedPreAction || !battle.acted, action: null, reachable: new Map(), preview: null } });
      bus.emit(EVT.SCENE_DIRTY);
    },

    annulerLeDeplacement: () => {
      const { battle } = get();
      if (!battle || battle.over) return;
      const snap = battle.moveSnapshot;
      const active = activeCombatant(battle);
      // Aide PRÉ-Action uniquement : on n'annule que tant qu'aucune Action n'a été prise ce Tour (sinon
      // l'Action aurait été résolue depuis une position effacée). Rien à annuler sans segment.
      if (!snap || !active || battle.acted || (battle.movementUsed ?? 0) === 0) return;
      const rendus: CombatEvent[] = [];
      for (const c of battle.combatants) {
        const p = snap.pos[c.id];
        if (p) c.pos = { ...p }; // restaure TOUS (un grand a pu en déplacer d'autres sous son empreinte)
        clearApproachMoves(c); // position d'avant restaurée : le déplacement n'a jamais eu lieu (LDB 21 l.27)
        // Défait le `loseNextMovement` posé par une poussée d'engin annulée (#199), et lève son fait.
        const pose = c.loseNextMovement;
        c.loseNextMovement = snap.loseNextMovement?.[c.id] ?? undefined;
        if (pose && !c.loseNextMovement) {
          rendus.push(ev('detail', entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op: { op: 'loseTurn', what: 'movement' }, valeur: -1 }, { entite: pose }), c.id));
        }
      }
      set({
        facing: { ...snap.facing },
        // `annulerLeDeplacement` est l'INVERSE de l'économie du tour : il la rend à son état d'avant le segment,
        // empreinte comprise (`endTurnGuard.ts`) — donc il désarme la fin de tour.
        battle: { ...battle, log: [...battle.log, ...rendus], movementUsed: 0, movedPreAction: snap.movedPreAction, moveSnapshot: null, action: null, reachable: new Map(), preview: null, endTurnArmed: undefined },
      });
      bus.emit(EVT.SCENE_DIRTY);
    },

    // INTENTION LOCALE (spec zone 4) : la case d'action ARME le geste que le prochain clic du champ
    // commettra, et sa PORTÉE se peint aussitôt (`localIntent.ts` → `HighlightsView.intentReach`).
    // Purement locale : aucun intent réseau ne part d'ici (seul le COMMIT du geste en émet un).
    poserLIntention: (actionId: string | null) => {
      set({ localIntent: actionId ? { actionId } : null });
      bus.emit(EVT.SCENE_DIRTY);
    },
    cliquerLeCombattant: (id: string, opts?: BattleClickOpts) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      // Tir rapide ARMÉ (pause de début de Round, LDB 11 l.97-103) : cliquer un adversaire — token de carte OU portrait
      // de frise, tous deux passent ICI — déclenche l'interruption hors du tour (le tireur n'est pas l'actif).
      const aiming = get().preemptAiming;
      if (aiming) {
        set({ preemptAiming: null }); // désarme avant d'ouvrir la modale de tir
        get().declencherLeTirPreventif(aiming, id);
        return;
      }
      if (champAttendSaFenetre(get())) return;
      const active = activeCombatant(battle);
      if (!active || !controlsCombatant(get(), active)) return;
      // INTENTION LOCALE armée (spec zone 4) : ce clic EST son commit — elle se dissout, et vaut
      // confirmation (la cible a déjà été choisie sciemment). L'intention du clic (`intentionDuClic`), seule à autoriser
      // l'approche vers la cible (spec § 2026-08-19), se lit avant que `consumeIntent` ne l'efface.
      const intention = intentionDuClic(get, opts);
      if ('refus' in intention) return void refuserGesteDuSiege(get, set, intention.refus);
      const armed = consumeIntent();
      const clickOpts: BattleClickOpts = { ...opts, intentionId: intention.intentionId ?? undefined, ...(armed ? { confirm: true } : {}) };
      // Le MODE de ciblage courant possède le commit-COMBATTANT (attaque/cast/soin/bordée, ou flux
      // différés : Surincantation +Cible / Frappe Mortelle / 2ᵉ frappe, ou pose de zone sur la case
      // d'un combattant). Source UNIQUE : targetingModes (réticule au survol = ce même mode).
      currentTargetingMode(get).commitCombatant?.(get, set, active, id, clickOpts);
    },
    // ── Sélection d'ATTAQUE (« Attaque ▾ ») : arme une `AttackOption` (Arme + gratuites/zone/Piétinement/
    // Tentacule). Source des entrées : `availableAttacks` (combatFlow). Le clic-ennemi résout l'armée. ──
    armerLAttaque: (attaqueId: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active) return;
      // Arme une attaque pour le clic-ennemi (mode neutre : `action===null`). Re-sélectionner revient à l'Arme.
      const next = battle.selectedAttack === attaqueId ? 'arme' : attaqueId;
      set({ battle: { ...battle, action: null, selectedAttack: next, selectedSpellId: null, preview: null }, pendingSiegeAim: null });
      // Pièce INDIRECTE servie (mortier/catapulte, AA 10 l.169/171) : ARMER l'option « Servir … » ouvre le PLACEUR
      // DE CASE (le tir vise un point au sol, pas un combattant) ; le désarmer (retour à 'arme') le referme.
      if (next === attaqueId) {
        const opt = availableAttacks(get().scene, active, battle, get().catalogue).find((o) => o.id === attaqueId);
        if (opt?.indirect && opt.weaponUid) {
          const w = active.weapons.find((x) => x.uid === opt.weaponUid);
          if (w?.uid) set({ pendingSiegeAim: { gunnerId: active.id, weaponUid: w.uid, radius: siegeBlastRadiusTiles(objetDuNarratif(get().campaignNarratif, get().catalogue), active, w, get().scene, get().catalogue), rangeTiles: null } });
        }
      }
    },
    lancerLAttaqueDeZone: (kind: AttackKind) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active) return;
      // Les attaques IMMÉDIATES que l'offre `attaque-zone` énumère (`attaques-de-zone`), abordables (`availableAttacks`).
      if (!availableAttacks(get().scene, active, battle, get().catalogue).some((x) => x.kind === kind && attaqueImmediate(x))) return;
      set({ battle: { ...battle, action: null } }); // referme le menu avant la résolution
      // Hurlement (LDB 85 l.170) : PAS de jet d'attaquant — chaque cible tire son 1d10 + Test de
      // Résistance (jets SUBIS montrés au feed). Aucune modale différable → résolution immédiate (le
      // wrapper roule les jets subis + checkBattleOver). Dépense TOUS les Avantages (min 2).
      applyWail(get, set, active);
    },
    // L'entrée qui l'admet (`refusDuGeste`) a jugé sa porte et son candidat (`manoeuvreSurSoiJouable`) ; son `activation`
    // dit si elle prend l'Action.
    manoeuvrerSurSoi: (maneuverId: string) => {
      const battle = get().battle!;
      const active = activeCombatant(battle)!;
      const def = garanti(selfManeuversOf(active, get().catalogue).find((m) => m.id === maneuverId), maneuverId, 'manœuvre sur soi admise');
      set({ battle: { ...battle, action: null } }); // referme le menu
      resolveManeuver(get, set, active, def, 0, null, garanti(avantageDebite(battle, active, def), maneuverId, 'prix de la manœuvre admise'), active); // cible = SOI (transformation, mue…)
      if (def.activation === 'action') set({ battle: markActed(get, set) });
      checkBattleOver(get, set);
    },

    // ── Battement (LDB 10 l.103 / AA 13 l.17) : Action, Test de Corps à corps NON opposé retirant de
    //    l'Avantage adverse. Le jet passe par FLOWS.battement (Lancer/Chance/Pacte/Résilience) ;
    //    « Appliquer » (`jetValider('battement')`) appelle `resolveBattement` et consomme l'Action. ──
    faireUnBattement: (foeId?: string) => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return; // l'Action de Battement est indisponible si déjà agi
      const active = activeCombatant(battle);
      if (!active || !canTakeAction(active, get().catalogue) || !hasBattement(active, get().catalogue)) return;
      const foes = battementFoes(active, battle, get().catalogue);
      const foe = foeId ? foes.find((c) => c.id === foeId) : foes[0]; // défaut = 1er éligible ; picker via réglage `battement.adversaire`
      if (!foe) return;
      startBattement(get, set, active, foe);
    },

    // LDB 10 l.364 ; AA 13 l.51 ; CRB 021 l.199
    tenterDeDistraire: (foeId?: string) => {
      const { battle } = get();
      if (!battle || battle.over || battle.movementUsed > 0) return;
      const active = activeCombatant(battle);
      const test = active?.pos && meilleurTestDuDistraire(active, get().catalogue);
      if (!active || !test) return;
      const foes = distraireFoes(get().scene, active, battle, get().catalogue);
      const foe = foeId ? foes.find((c) => c.id === foeId) : foes[0];
      if (!foe) return;
      startDistraire(get, set, active, foe, test);
    },


    // ── Course (LDB 15 l.41) : utilise l'Action + le Test de la fiche `course` → déplacement
    //    étendu (Mouvement restant + Course + DR) vers la destination cliquée dans la zone de Course. « Un jet = une
    //    modale » : le Test passe par pendingRun. ──
    ouvrirLaCourse: (dest?: Pt, movement?: { path: Pt[]; cost: number }) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      const refus = refusDeCourse(get().scene, battle, active, get().catalogue);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      if (isActionLocked(active, get().catalogue)) lacherLeBouclierDuBinome(get, set, active); // fuite forcée : ZI 13 l.193
      const resolved = dest && !movement ? resolveMovement(get, dest) : null;
      if (resolved?.status === 'bloque') return;
      const plan = movement ?? (resolved?.status === 'possible' ? { path: resolved.path, cost: resolved.cost } : undefined);
      set({ pendingRun: { combatantId: active.id, test: testDuCavalier(active, testDeRegle('course', 'courir', get().catalogue)), dest, ...plan, result: null }, battle: { ...battle, action: null, preview: null } });
    },

    // ── Manœuvre navale (MDG 13) : le barreur (héros ACTIF, à la barre) dépense son Action pour un Test
    //    de Navigation → vire le cap (re-mappe les bordées) + avance la coque. « Un jet = une Action » : le
    //    jet passe par pendingShipManeuver, `acted` consommé au confirm. La direction se choisit au pré-jet. ──
    manoeuvrerLeNavire: (id: string) => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active || active.id !== id || !canTakeAction(active, get().catalogue)) return;
      // À l'échelle MER, le NAVIRE est l'acteur (`id` = la coque, barreur = meilleur de l'équipage) ; au person-scale,
      // un héros-équipage prend la barre (`id` = le héros, navire dérivé via `shipOfCrew`).
      const ship = estNavire(active, get().catalogue) ? active : shipOfCrew(battle.combatants, id);
      if (!ship) return;
      if (estAmarree(battle, ship.id)) return void refuserGesteDuSiege(get, set, t('grappins.amarree', { ship: nomDe(ship) })); // MSRC 14 l.161
      const opened = openCrewTestPending(get, ship, 'manoeuvre');
      if (!opened) return; // aucun rôle tenu → le navire ne peut pas manœuvrer
      set({
        pendingShipManeuver: { shipId: ship.id, turnSteps: 0, ...opened },
        battle: { ...battle, action: null, preview: null },
      });
      // Auto-roule les TÉMOINS (marins PNJ) — leur jet initial est résolu sans influence (cf. makeRollFlow).
      for (const part of opened.participants) if (!part.interactive) get().jetLancer('manoeuvreDuNavire', part.id);
    },

    // ── BORDÉE (« Tir de batterie », MDG 14 l.128) — JUMEAU de la manœuvre : Test d'équipage MULTI des Artilleurs (★),
    //    dont le DR PARTAGÉ remplace le jet de chaque pièce du bord qui porte. `ouvrirLaBordee(shipId, targetId)` ouvre
    //    la modale (le bord est dérivé de la cible via `targetArc`) ; `jetValider('tirDeBatterie')` résout la volée (`resolveVolley`). ──
    ouvrirLaBordee: (shipId: string, targetId: string) => {
      const battle = get().battle;
      if (!battle) return;
      const ship = inBattleId(battle, shipId);
      const target = inBattleId(battle, targetId);
      if (!ship || !target || !ship.pos || !target.pos) return;
      if (!estNavire(ship, get().catalogue)) return void refuserGeste(get, set, t('cs.bordeeSansNavire', { ship: nomDe(ship) })); // MDG 14 l.128
      // ARC et PORTÉE jugés AU COMMIT, par la MÊME mesure que le survol (`batteryBlock`) : sans elle, le
      // clic tirait hors de portée, et l'arc ne se disait qu'au journal — invisible en combat.
      const block = batteryBlock(get, ship, target);
      if (block) return void refuserGeste(get, set, block.detail);
      const side = targetArc(capEnCombat(get(), ship.id) ?? 'N', ship.pos, target.pos); // bord qui porte (auto-dérivé de la cible)
      const opened = openCrewTestPending(get, ship, 'batterie'); // Artilleurs (UN jet/poste)
      if (!opened) return; // aucun Artilleur apte → pas de bordée
      const modsDR = visibiliteDeLaBordee(get, ship, target);
      const extraDR = (opened.extraDR ?? 0) + sommeDesModificateursDR(modsDR);
      set({
        pendingShipBattery: { shipId: ship.id, targetId: target.id, side, ...opened, ...(modsDR.length ? { modsDR, extraDR } : {}) },
        battle: { ...battle, action: null, preview: null },
      });
      for (const part of opened.participants) if (!part.interactive) get().jetLancer('tirDeBatterie', part.id); // témoins (marins PNJ) auto-roulés
    },

    // ── AUTO-PILOTE : bordée HEADLESS (aucun pending) — l'IA de coque (couche Mer) lâche une bordée sur un navire
    //    ennemi. Le Test d'équipage des Artilleurs se résout SANS modale (`resolveCrewTestByRoles`, équipage abstrait
    //    l.39 : les rôles nominaux tenus arment les pièces, le Manque de bras est LA pénalité RAW) → DR partagé,
    //    puis le MÊME corps de bordée que le joueur (`applyBatteryVolley`). Renvoie true si des pièces ont fait feu. ──
    tirerLaBordee: (shipId: string, targetId: string): boolean => {
      const battle = get().battle;
      if (!battle) return false;
      const ship = inBattleId(battle, shipId);
      const target = inBattleId(battle, targetId);
      if (!ship || !target || !ship.pos || !target.pos || !estNavire(ship, get().catalogue)) return false; // MDG 14 l.128
      const side = targetArc(capEnCombat(get(), ship.id) ?? 'N', ship.pos, target.pos); // bord qui porte (auto-dérivé de la cible)
      if (!bearingPostes(ship, side).length) return false; // aucune pièce chargée sur ce bord → rien à lâcher
      const navigation = navigationDuNavire(get, ship);
      const assignments = shipCrewAssignments(ship, battle.combatants, 'batterie', navigation, get().catalogue); // équipage abstrait → rôles tenus (Artilleur ★)
      const undercrew = shipUndercrew(get, ship, battle.combatants);
      const traits = hullNavalTraits(ship, get().catalogue);
      const visibilityDR = sommeDesModificateursDR(visibiliteDeLaBordee(get, ship, target));
      const extraDR = shipSaboteurDR(ship) + navalTestTypeDR(traits, 'batterie', get().catalogue) + visibilityDR;
      // DR partagé calé sur le chemin JOUEUR (`maneuverCrewTotal`) : Σ contributions (essentiel ×2) + Moral +
      // Manque de bras (−2/tranche) + sabotage/traits ; plafonné à un Succès Minime dès qu'une tranche manque (l.55).
      const crewTest = resolveCrewTestByRoles(assignments, 'batterie', 'intermediaire', shipMoraleScore(get, ship), navigation, battleRng(), {
        extraDR: undercrew.dr + extraDR,
        drParCompetence: (id) => drDuCritiqueDeNavire(ship.critEntriesSuffered, id, get().catalogue),
      }, get().catalogue);
      const dr = undercrew.capSuccesMinime ? capToSuccesMinime(crewTest.total) : crewTest.total;
      const gunners = assignments.map((a) => a.crew.id);
      const bA = markActed(get, set); // AVANT la volée : `actedAvant` le capture, chaque reprise de coup le rend (#1852 ; #1595)
      set({ battle: { ...bA, crewActed: withCrewActed(bA.crewActed, shipId, gunners) } }); // équipage engagé ce Round (Manque de bras / cumul, l.53)
      const suspendu = applyBatteryVolley(get, set, ship, target, side, dr, crewTestSuccess(dr, get().catalogue));
      if (!suspendu) checkBattleOver(get, set);
      bus.emit(EVT.SCENE_DIRTY);
      return true;
    },

    // ── CHANSON DE MARIN (Talent, MDG 09 l.32-40) : le chanteur (équipage doté du Talent) choisit une
    //    chanson CONNUE (spec du Talent) puis lance son Test de Divertissement (Chant) ; réussi → l'effet
    //    (`crewOps`/`captainOps`) couvre l'équipage 3 min + DR. Tâche PARALLÈLE du tour du navire (comme
    //    Recharger : le chant occupe le CHANTEUR, pas l'Action du navire) ; une chanson par QUART (l.40). ──
    chanterLaChanson: (shipId: string) => {
      const { battle, catalogue } = get();
      if (!battle || battle.over) return;
      const ship = inBattleId(battle, shipId);
      if (!ship || quartChante(ship, get().gameTime)) return;
      const singer = chanteurDuNavire(ship, battle, catalogue);
      if (!singer) return;
      const known = knownShanties(singer, catalogue);
      set({
        pendingShanty: { shipId: ship.id, singerId: singer.id, shantyId: known.length === 1 ? entreeDe('seaShanties', known[0], catalogue)?.id ?? null : null, result: null },
        battle: { ...battle, action: null, preview: null },
      });
    },



    // ── Se relever d'À Terre — LDB 16 l.35 · LDB 18 l.15. Le Mouvement, pas l'Action. ──
    seRelever: () => {
      const battle = get().battle;
      if (!battle || battle.over || battle.movementUsed > 0) return;
      const active = activeCombatant(battle);
      // MÊME lecture que la case du registre (gate `remede-atteignable`) : hors d'état d'agir, aucun
      // geste ; État verrouillé, aucun retrait (LDB 18 l.15).
      if (!active || isOutOfAction(active, get().catalogue)) return;
      const inst = active.conditions.find((c) => c.id === COND.aTerre);
      if (!inst || isConditionLocked(inst, active, get().catalogue)) return;
      const sortie: Applique = [];
      removeCondition(active, COND.aTerre, 1, sortie, get().catalogue);
      set({ battle: { ...battle, movementUsed: mountMovement(battle, active, sceneMetresPerTile(get().scene)), action: null, log: [...battle.log, evDAction('deplacement', 'relevement', ligneDeTexte(t('cs.standUp', { name: nomDe(active) })), active.id), ...evLines(sortie, 'etat', active.id)] } });
      bus.emit(EVT.SCENE_DIRTY);
    },

    // « Servir cette pièce » (MDG 12-13) : le héros ACTIF REJOINT un poste de siège adjacent — CHEF s'il est
    // non servi (arme octroyée, taguée mountSide ; tire au tour suivant via l'option 'poste'), sinon SUPPORT (Arme
    // d'équipe : occupe la pièce, compte dans l'Indice contre le sous-effectif, mais ne tire pas). MÊME mutation
    // KIND-AGNOSTIQUE (`serveAtPoste`) que l'IA et l'author-time ; `recomputeLoadout` canonicalise l'arme du chef.
    // GRATUIT (LDB 13 l.106). « Tout le monde peut servir une arme de siège » (cf. l'IA `manPoste`).
    servirLePoste: (posteUid?: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active || isOutOfAction(active, get().catalogue)) return;
      const servable = servablePostes(get().scene, active, battle.combatants);
      // Pièce DÉSIGNÉE (clic sur la pièce) → ce poste ; sinon (bouton hotbar) → le 1er servable.
      const chosen = posteUid === undefined ? servable[0] : servable.find((sp) => sp.poste.item.uid === posteUid);
      if (!chosen) return;
      const joining = isPosteManned(chosen.poste, battle.combatants); // pièce déjà servie → on REJOINT en renfort
      const { catalogue } = get();
      serveAtPoste(active, chosen.poste, battle.combatants, catalogue);
      recomputeLoadout(active, catalogue);
      set({ battle: { ...battle, action: null, log: [...battle.log, evDAction('detail', 'service-poste', ligneDeTexte(t(joining ? 'cs.joinPoste' : 'cs.manPoste', { name: nomDe(active), weapon: chosen.poste.item.label })), active.id)] } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // « Quitter la pièce » (release) : le héros actif lâche le poste qu'il sert → il redevient servable par un autre.
    // `leaveChef` retire le lien + l'équipage + l'arme ; `recomputeLoadout` re-dérive sans la pièce. GRATUIT
    // (LDB 13 l.106). Symétrique de `servirLePoste`.
    quitterLePoste: () => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active) return;
      const poste = active.mannedPoste;
      if (!poste) return;
      const weapon = poste.item.label;
      const { catalogue } = get();
      leaveChef(active, poste, battle.combatants, catalogue);
      recomputeLoadout(active, catalogue);
      set({ battle: { ...battle, action: null, log: [...battle.log, evDAction('detail', 'abandon-poste', ligneDeTexte(t('cs.leavePoste', { name: nomDe(active), weapon })), active.id)] } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // ADE II 08 l.233, l.258 ; LDB 13 l.79, l.106.
    pousserLEngin: () => {
      const { battle, scene } = get();
      if (!battle || battle.over || !scene) return;
      if (battle.action === 'poussee') return void get().desarmerLeMode();
      const active = activeCombatant(battle);
      const poussee = active && preparerPoussee(battle, scene, active);
      if (!poussee) return;
      set({ battle: { ...battle, action: 'poussee', reachable: poussee.reachable, preview: null } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // « Diriger l'équipe » (Commandant d'équipe, AA 13 l.29-35) : le Personnage doté du Talent aide une équipe
    // servant une Arme d'équipe à portée de voix — Test de Commandement Intermédiaire (+0) RÉUTILISÉ (openSkillTest/
    // pendingTest, LANCEUR restreint à l'acteur actif ; Soutien laissé au régime général du § Soutien,
    // LDB 12 l.187-198). Sur réussite, chaque chef dirigé est lié au commandant (op
    // `teamCommander`) → son équipe tire ensuite au score de Projectiles du commandant (substitution `attackEnv`).
    aiderLEquipe: () => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active || isOutOfAction(active, get().catalogue) || !canTakeAction(active, get().catalogue) || !hasCommandTeam(active, get().catalogue)) return;
      const chiefs = teamCommandTargets(get().scene, active, battle.combatants);
      if (!chiefs.length) return;
      const onSuccess: Flow = {
        kind: 'sequence',
        etapes: chiefs.map((c) => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: c.id, ops: [{ op: 'teamCommander', commanderId: active.id }] } })),
      };
      const b = markActed(get, set);
      set({ battle: { ...b, action: null, log: [...b.log, evDuGeste('information', 'direction-equipe', { id: active.id, nom: nomDe(active) })] } }); // le Test EST l'Action (réussite ou non)
      openSkillTest(get, set,
        { skill: { id: 'commandement' }, difficulty: 'intermediaire', label: t('cs.teamCommandTest'), stake: combatStakeRef('equipe-direction', undefined, get().catalogue) },
        combatConditionCtx(active, {}), onSuccess, EMPTY_FLOW, { actorId: active.id });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // CRB 037 l.29 ; CRB 024 l.77
    transmettreLeMomentum: (allieId: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active || !regleDElanJoue('leadership', get().catalogue) || spendableAdvantage(battle, active) <= 0) return;
      const allie = alliesAPorteeDeVoix(get().scene, active, battle.combatants).find((c) => c.id === allieId);
      if (!allie) return;
      const onSuccess = cederLeMomentum(get, active, [allie]);
      journaliser(get, set, [], 'information', { extra: [evDuGeste('information', 'transmettre-le-momentum', { id: active.id, nom: nomDe(active) })] });
      openSkillTest(get, set, { skill: { id: 'commandement' }, difficulty: DIFFICULTE_PAR_DEFAUT, label: t('cs.leadershipTest'), stake: combatStakeRef('momentum-transmis', undefined, get().catalogue) },
        combatConditionCtx(active, {}), onSuccess, EMPTY_FLOW, { actorId: active.id });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // CRB 021 l.228
    transmettreLeMomentumAuRang: () => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active || spendableAdvantage(battle, active) <= 0) return;
      const allies = alliesDuRang(get().scene, battle, active, get().catalogue);
      if (!allies.length) return;
      const don = cederLeMomentum(get, active, allies);
      journaliser(get, set, [], 'information', { extra: [evDuGeste('information', 'momentum-au-rang', { id: active.id, nom: nomDe(active) })] });
      bus.emit(EVT.SCENE_DIRTY);
      jouerFlowEntier(runFlow(get, set, don));
    },
    // CRB 021 l.592
    transmettreLaProtection: (allieId: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      const cat = get().catalogue;
      const cout = active && prixDeLaReaction(battle, active, 'porteBouclierPreteSesPa', cat);
      const allie = active && alliesSansBouclier(get().scene, battle, active, cat).find((c) => c.id === allieId);
      if (!active || cout == null || !allie) return;
      payerLaReaction(get, active, cout);
      const sortie: EntreeDuJournal[] = [];
      emitCombatEvent('onProtectionPretee', { get, set, battle: get().battle, self: active, audience: [active], sink: (e) => sortie.push(e), triggerCtx: { victim: allie, rng: battleRng() } });
      journaliser(get, set, sortie, 'information', { extra: [evDuGeste('information', 'protection-du-bouclier', { id: active.id, nom: nomDe(active) })] });
      bus.emit(EVT.SCENE_DIRTY);
    },

    // Le garde-fou « tour gâché » (spec §1c-bis COIN) : finir avec l'Action intacte ARME la fin, le geste suivant
    // passe la main. L'IA et les flux internes passent, eux, par `advanceTurn`.
    terminerLeTour: () => {
      const s = get();
      const b = s.battle;
      const active = b ? activeCombatant(b) : undefined;
      if (b && active && wastesAction(active, b, s.pendingCleave) && !endTurnArmed(b)) { s.armerLaFinDuTour(); return; }
      advanceTurn(get, set);
    },
    /** ARMEMENT du garde-fou « tour gâché » : le 1er geste de fin de tour EMPREINT l'économie du tour
     *  (`turnEconomyStamp`), le 2ᵉ passe la main. L'état vit dans `battle` — donc répliqué (l'invité
     *  voit son propre armement revenir de l'hôte) et lisible par la plaque de sortie. */
    armerLaFinDuTour: () => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      set({ battle: { ...barre.battle, endTurnArmed: turnEconomyStamp(barre.battle) } });
    },
    /** Retire l'aperçu armé par un premier clic (`battle.preview`), celui que le second clic commettrait. */
    effacerLApercu: () => {
      const b = get().battle;
      if (!b?.preview) return;
      set({ battle: { ...b, preview: null } });
      bus.emit(EVT.SCENE_DIRTY);
    },

    // ── Tir rapide (talent, LDB 11 l.97-103) : INTERRUPTION à distance en début de Round, hors de l'ordre d'Initiative ──
    declencherLeTirPreventif: (heroId: string, targetId: string) => {
      const battle = get().battle;
      if (!battle || get().pendingAttack || !preemptShooterIds(get).includes(heroId)) return;
      const hero = garanti(inBattleId(battle, heroId), heroId, 'tireur');
      const target = inBattleId(battle, targetId);
      if (!target || target.kind === hero.kind || isOutOfAction(target, get().catalogue)) return;
      // Cible VALIDE seulement (arme à distance + bande de portée + Ligne de Vue) — sinon on N'OUVRE PAS la
      // modale (le tir résolu hors-tour heurterait la cascade). Le refus se DIT au point du geste
      // (`refusVisible`) : le survol, lui, ne montre plus rien sur une cible invalide (arbitrage 2026-08-24).
      const scene = get().scene;
      const weapon = firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), scene, hero, target, undefined, battle.combatants, undefined, undefined, get().catalogue);
      const blocked = !!(hero.pos && target.pos && scene) && !cibleDegagee(scene, hero.pos, target, makeLosMemo(scene, smokeOf(battle), get().catalogue).clear, get().catalogue);
      // Chaque cause dit LA SIENNE : une cible hors de portée n'annonce pas un mur qui n'existe pas.
      if (weapon.type !== 'distance') return void refuserGeste(get, set, t('cs.refusTirArmeDeMelee', { weapon: weapon.label }));
      if (!inFiringBand(objetDuNarratif(get().campaignNarratif, get().catalogue), scene, hero, target, weapon, get().catalogue)) return void refuserGeste(get, set, t('cf.horsDePortee'));
      if (blocked) return void refuserGeste(get, set, t('cf.ligneDeVueMasquee'));
      // Le tir se résout par la modale de jet NORMALE (jetLancer('attaque')/jetValider('attaque')) ; le tireur n'est PAS actif.
      // `pendingAttack.interrupt` → jetValider('attaque') applique le tir sans avancer le tour + épuise son tour normal.
      // La modale d'attaque est rendue par la CASCADE (CascadeModal → useAttackJetProps), comme TOUTE attaque :
      // on ouvre donc une cascade à une étape `jet:'attaque'` pour le tireur (refermée par jetValider('attaque')).
      // `tirImmobile: true` : l'interruption est un tir IMMOBILE d'office (elle coûte le Mouvement du tour) → pas
      // de pénalité « Tir en bougeant » (LDB 14), qui n'aurait aucun sens hors du tour du tireur.
      openAttackCascade(get, set, { attackerId: hero.id, targetId: target.id, location: null, result: null, interrupt: true, tirImmobile: true }, 'Tir rapide', 'action/tirer');
    },
    /** DEMANDE DE PAUSE au prochain Round, POSÉE (`levee`) ou RETIRÉE PAR SON SIÈGE : le siège vient de `decidingSeat`
     *  (le siège agissant quand l'hôte applique l'intent d'un invité, sinon le siège local), jamais d'un argument — la
     *  demande d'un joueur ne peut pas être signée d'un autre. Le retrait est gratuit : tant que le Round n'a pas tourné,
     *  un joueur qui s'est ravisé rend la table à son enchaînement ; il ne retire QUE son siège, la pause tient tant
     *  qu'un autre siège la demande. Refusée, et dite, au verdict de l'offre qui la déclare (`pause`). */
    leverLaMain: (levee: boolean) => {
      const b = get().battle;
      if (!b) return;
      const refus = refusDeLOffreHorsDuTour(get(), 'pause');
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const seat = decidingSeat(get());
      const deja = b.handRaisedBy ?? [];
      if (deja.includes(seat) === levee) return;
      const handRaisedBy = levee ? [...deja, seat] : deja.filter((s) => s !== seat);
      set({ battle: { ...b, handRaisedBy, log: [...b.log, ev('information', ligneDeTexte(t(levee ? 'store.handRaised' : 'store.handLowered')))] } });
    },

    /** Reprise après un CHANGEMENT DE CADENCE en plein combat. Le passage en Auto/Rapide ne traverse NI la boucle de tours NI la
     *  souscription de `combatAuto` (aucun `set`) : le combat se figeait sur le tour courant. On RÉ-ENTRE donc
     *  explicitement : `tickCombatAuto` auto-résout une éventuelle modale ouverte, `maybeRunEnemyTurn` joue le
     *  tour de l'acteur si l'IA le pilote. La reprise requiert un combat en cours. */
    reprendreLaCadence: () => {
      const b = get().battle;
      if (!b || b.over) return;
      tickCombatAuto(get, set);
      maybeRunEnemyTurn(get, set);
    },

    prendreLaDefensive: () => {
      if (!regle('combat-sur-la-defensive', get().catalogue)) return; // règle optionnelle : Action « Sur la Défensive » désactivée (LDB 13 l.118)
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active) return;
      if (!canTakeAction(active, get().catalogue)) return; // Sonné : pas d'Action (LDB 16 l.125)
      active.defensiveStance = true;
      active.aiming = false; // une autre action que le tir gâche la visée
      set({ battle: { ...markActed(get, set), action: null, log: [...get().battle!.log, evDAction('defensive', 'defensive', ligneDeTexte(t('cs.defensive', { name: nomDe(active) })), active.id)] } });
      bus.emit(EVT.SCENE_DIRTY);
    },

    /** Prend le set d'armes `loadoutId` de `heroId`, Action gratuite (LDB 13 l.106) : en combat, l'actif, au plafond
     *  MAISON de 1×/tour, AUTORISÉ même Engagé (`panoplie`, `actions.json`) ; hors combat, depuis la fiche. */
    prendreLaPanoplie: (heroId: string, loadoutId: string) => {
      const s = get();
      const hero = actorIn(s, heroId);
      if (!hero) return;
      const refus = refusDePrendreLaPanoplie(s, hero, loadoutId);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      if (hero.activeLoadoutId === loadoutId) return;
      const lo = hero.loadouts!.find((l) => l.id === loadoutId)!;
      loadoutSetActive(hero, loadoutId);
      recomputeLoadout(hero, get().catalogue); // re-dérive les armes actives
      set(touchActors(get()));
      const b = get().battle;
      if (b) set({ battle: { ...b, loadoutSwapped: true, log: [...b.log, evDAction('detail', 'panoplie', ligneDeTexte(t('cs.draw', { name: nomDe(hero), weapon: loadoutLabel(lo, hero, get().catalogue) })), hero.id)] } });
      bus.emit(EVT.SCENE_DIRTY);
    },

    // ── Action Viser (LDB 14 l.61) ──
    prendreLaVisee: () => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active || !canTakeAction(active, get().catalogue)) return;
      active.aiming = true;
      set({ battle: { ...markActed(get, set), action: null, log: [...get().battle!.log, evDAction('visee', 'visee', ligneDeTexte(t('cs.aim', { name: nomDe(active) })), active.id)] } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // Arme le mode de touche `mode`, ou le désarme : bascule, pas une Action. LDB 62 l.272-274 ; CRB 021 l.63 ; CRB 021 l.592
    basculerLeModeDeTouche: (mode: ModeDeTouche) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active) return;
      active.modeDeTouche = active.modeDeTouche === mode ? undefined : mode;
      set({ battle: { ...battle } });
    },

    // Posture de TIR pré-armée (spec HUD §1a G5) : le choix se pose AVANT toute cible, sur le
    // combattant actif (`battle.stances`), et la construction du `PendingAttack` le consomme
    // (`withArmedStance`, combatFlow). Bascule, pas une Action.
    basculerLaPosture: (stance: ShootingStanceKey) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active) return;
      const armee = battle.stances?.[active.id] ?? {};
      set({ battle: { ...battle, stances: { ...battle.stances, [active.id]: { ...armee, [stance]: !armee[stance] } } } });
    },

    // LDB 62 l.335, LDB 12 l.170-174, #2998
    rechargerLArme: (weaponUid?: string) => {
      const { battle } = get();
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active) return;
      const recharge = rechargeDuTour(active, battle, weaponUid);
      if (recharge) set({ pendingReload: jetDeRecharge(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, recharge.porteur, recharge.arme, battle.combatants, get().catalogue) });
    },
    seRemettreDeLEtat: (etat: string) => {
      const { battle } = get();
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active || !canTakeAction(active, get().catalogue)) return;
      const inst = active.conditions.find((c) => c.id === etat);
      if (!inst || inst.value <= 0) return; // pas porteur de l'État
      if (isConditionLocked(inst, active, get().catalogue)) return; // État verrouillé : le Test ne l'ôterait pas (LDB 18)
      // Le Test de récupération lu de la DONNÉE (`EtatData.recover`) par `resolveRecoverTest`. LDB 16 l.66, l.84
      const rt = resolveRecoverTest(active, etat, battle, get().catalogue);
      if (!rt) return; // État non récupérable par Action (pas de `recover` en donnée)
      set({
        pendingStateRecovery: {
          actorId: active.id, state: etat,
          skillLabel: rt.skillLabel, teste: rt.teste, skillValue: rt.skillValue, skillBase: rt.skillBase, difficulty: rt.difficulty,
          opposition: rt.opposition, requireSl: rt.requireSl,
          entangleOnFail: rt.entangleOnFail, struggleDamage: rt.struggleDamage,
          roll: null, opponentRoll: null, netSL: 0, success: false,
        },
      });
    },
    // La munition de `weaponUid` (absent → la 1re arme à distance), deux armes à distance portant chacune la sienne :
    // `choisirLaMunition` en dit la règle.
    approvisionnerLArme: (uid: string, weaponUid?: string) => {
      const { battle } = get();
      if (!battle) return;
      const active = activeCombatant(battle);
      if (!active) return;
      const rw = weaponUid
        ? active.weapons.find((w) => w.uid === weaponUid && w.type === 'distance')
        : armeADistanceParDefaut(active);
      if (!rw) return; // aucune arme à distance : rien à choisir
      // Chef qui SERT cette pièce : le cycle de charge vit sur la PIÈCE — la bascule doit la décharger ELLE.
      choisirLaMunition(objetDuNarratif(get().campaignNarratif, get().catalogue), active, rw, uid, active.mannedPoste?.item.uid === rw.uid ? active.mannedPoste : undefined, get().catalogue);
      set({ battle: { ...battle, log: [...battle.log, evDuGeste('information', 'munition', { id: active.id, nom: nomDe(active) })] } });
      bus.emit(EVT.SCENE_DIRTY);
    },

    /** Dépense un Point de Détermination du combattant `combattantId` pour l'une de ses trois options (LDB 17 l.59-61),
     *  l'actif à sa barre, un défenseur à sa modale, le porteur d'un jet de Psychologie dans sa fenêtre
     *  (`fenetreDeDetermination`), un acteur de l'IA Brisé qui se ressaisit : verdict `refusDeDetermination`, celui de
     *  l'immunité `refusDImmunite`, dit au siège qui pilote le porteur (`controlsCombatant`), muet pour un acteur de
     *  l'IA ; les Critiques ignorés durent des Rounds, et se refusent hors combat. L'immunité frappe le jet de
     *  Psychologie ouvert du porteur (`jetImmunise`). */
    depenserLaDetermination: (combattantId: string, option: OptionDeDetermination, etat?: string) => {
      const s = get();
      const porteur = actorIn(s, combattantId);
      if (!porteur) return;
      const refus = refusDeDepenserLaDetermination(s, porteur, option, etat);
      if (refus) {
        if (controlsCombatant(s, porteur)) refuserGesteDuSiege(get, set, refus);
        return;
      }
      const lignes = depenseDeDetermination(porteur, option, etat, s.gameTime, s.catalogue);
      if (!lignes) return; // rien à lever : le point n'est pas débité
      const jet = option === 'immuniserALaPsychologie' ? jetImmunise(get(), porteur) : null;
      set({ ...jet?.patch, ...touchActors(get()) });
      journaliser(get, set, [...lignes, ...(jet?.ligne ? [jet.ligne] : [])], 'information', { actorId: porteur.id, entite: entiteDAction(actionDuVerbe(s.catalogue, option)) });
      bus.emit(EVT.SCENE_DIRTY);
    },

    // ── Ramasser un objet d'un décor : en combat, un à la fois, au prix de l'Action (`ramassage` de `actions.json`) ──
    /** Ramasse l'objet `key` du décor `entityId`. Hors combat, un objet posé au sol (`ramasserHorsCombat`). En combat,
     *  l'actif (`heroId`, s'il est nommé) au verdict de l'offre `ramassage` (`refuseParSonEntree`), à portée (`aPorteeDe`). */
    ramasserLObjet: (entityId: string, key: string, heroId?: string) => {
      const s = get();
      if (!s.battle) return ramasserHorsCombat(get, set, entityId, key, heroId);
      const barre = barreDuGeste(s);
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      if (heroId !== undefined && heroId !== active.id) return void refuserGesteDuSiege(get, set, t('cs.ramasserHorsDuTour', { name: nomOuAbsence(actorIn(s, heroId), 'combattant', heroId) }));
      if (refuseParSonEntree(get, set, 'ramassage', active, battle, { entityId, pickKey: key })) return;
      const scene = s.scene!;
      const ent = scene.entities.find((e) => e.id === entityId && e.kind === 'prop');
      const objetDe = objetDuNarratif(s.campaignNarratif, s.catalogue);
      const pickable = ent && entityPickables(ent, s.flags, objetDe, s.objetsAuSol, s.catalogue).find((p) => p.key === key);
      if (!ent || !pickable) return void refuserGesteDuSiege(get, set, t('pf.ramasserInconnu'));
      if (!active.pos || !aPorteeDe(active.pos, ent)) return void refuserGesteDuSiege(get, set, t('pf.ramasserHorsDePortee', { item: pickable.label }));
      if (s.objetsAuSol[entityId]) {
        const label = ramasserDuSol(get, set, entityId, active.id);
        set({ battle: { ...markActed(get, set), action: null, log: [...get().battle!.log, evDAction('objet', 'ramassage', ligneDeTexte(t('cs.pickup', { name: nomDe(active), label })), active.id)] } });
        bus.emit(EVT.SCENE_DIRTY);
        return;
      }
      // Clé = `<actionId>:eff:<index dans flowEffects(action.flow)>` (cf. `entityPickables`) : c'est l'ACTION authorée
      // qu'on grappille, une feuille donneuse (`giveTrapping`, feuille d'argent) encore jouable. L'effet de JEU donne (#2312) ;
      // une feuille LITTÉRALE ne porte aucun canal de dés : le retrait de la feuille ramassée qui suit ne peut pas passer
      // devant un dé (#1508).
      const [actionId, , idxStr] = key.split(':');
      const action = actionsAuthorees(ent, s.flags).find((a) => a.id === actionId)!;
      const idx = Number(idxStr);
      const eff = flowEffects(action.flow)[idx];
      const label = pickable.label;
      nePeutPasDifferer(applyEffects(get, set, [eff.type === 'giveTrapping' ? { ...eff, heroId: active.id } : eff]), 'combatSlice.pickupItem');
      // La feuille prise se FERME par un drapeau (`cleFeuilleRamassee`), jamais en réécrivant le Flow de
      // l'action : le document de scène est de la DONNÉE d'auteur, l'état de la partie vit dans les
      // drapeaux — et c'est le même drapeau que la fouille en exploration lit pour ne pas redonner ce
      // qui est déjà pris (`flowRestant`).
      set((s) => ({ flags: { ...s.flags, [cleFeuilleRamassee(entityId, action.id, idx)]: true } }));
      // Pool de ramassables vidé : `consume` → le décor disparaît ; sinon il reste (ses Effets non-objet
      // — journal/document — restent fouillables en exploration ; pas de sens à les grappiller en combat).
      const apres = get();
      if (action.consume && entityPickables(ent, apres.flags, objetDuNarratif(apres.campaignNarratif, apres.catalogue), apres.objetsAuSol, apres.catalogue).length === 0) {
        removeEntity(get, set, entityId);
        set({ battle: { ...markActed(get, set), action: null, log: [...get().battle!.log, evDAction('objet', 'ramassage', ligneDeTexte(t('cs.pickup', { name: nomDe(active), label })), active.id)] } });
      } else {
        set({ scene: { ...scene }, battle: { ...markActed(get, set), action: null, log: [...get().battle!.log, evDAction('objet', 'ramassage', ligneDeTexte(t('cs.pickup', { name: nomDe(active), label })), active.id)] } });
      }
      bus.emit(EVT.SCENE_DIRTY);
    },

    // `jetAnnuler('attaque')` (« Annuler » / défaire-charge) est GÉNÉRÉ par la fabrique
    // (`FLOWS.attaque.onCancel`, cf. la liste de verbes ci-dessus) — plus d'action bespoke ici.
    // PILONNAGE INDIRECT (« viser une case », AA 10 l.169/171) : la case d'impact est déposée par le placeur
    // ('siege', commitPlacedZone). Ouvre la modale de tir de la pièce indirecte servie (`pendingAttack` siège) :
    // le JET de tir (DR) reste l'attaque NORMALE (Chance/Résilience par la cascade), mais la touche DÉTONE sur
    // la case — l'Explosion frappe tout le rayon (résolution dans jetValider('attaque')). Cible-repère = ennemi le plus
    // proche de l'impact (bande de portée/DR) ; aucune dans le rayon → tir à vide annoncé, sans détonation.
    poserLePointDImpact: (pt: Pt) => {
      const { battle, pendingSiegeAim: sa } = get();
      if (!battle || battle.over || !sa) return;
      const gunner = inBattleId(battle, sa.gunnerId);
      get().fenetreFermer('viseeDeSiege'); // referme le placeur — MÊME porte que la sortie d'interlude
      if (!gunner || isOutOfAction(gunner, get().catalogue) || !canTakeAction(gunner, get().catalogue) || battle.acted) return;
      const aim = battle.combatants
        .filter((c) => c.kind !== gunner.kind && !isOutOfAction(c, get().catalogue) && c.pos && chebyshev(pt, c.pos) <= sa.radius)
        .sort((a, b) => chebyshev(pt, a.pos!) - chebyshev(pt, b.pos!))[0];
      if (!aim) {
        const etat = get();
        const refus = t('cf.siegeSansCible', { name: nomDe(gunner) });
        if (!refuserAuSiegeAgissant(etat, refus)) etat.ecrireAuJournal(ligneDeTexte(refus));
        return;
      }
      // Pilonnage : la pièce est SERVIE (hors loadout main/secondaire) → `openAttackCascade` ne gate jamais un
      // canon monté (`attackHandGate` = null), mais passe par le MÊME point partagé que les autres attaques.
      openAttackCascade(get, set, { attackerId: gunner.id, targetId: aim.id, location: null, result: null, weaponUid: sa.weaponUid, center: { ...pt }, siege: true }, 'Pilonnage', 'feu/explosif');
    },
    frapperEnBalayage: (targetId: string) => {
      const pc = get().pendingCleave;
      if (!pc || !ciblesDuBalayage(get()).some((t) => t.id === targetId)) return;
      set({ pendingAttack: { attackerId: pc.attackerId, targetId, location: null, result: null, cleave: true } }); // sur l'offre du coup précédent (#5636)
    },
    frapperDeLaSecondeArme: (targetId: string) => frapperDeLaSeconde(get, set, targetId, false),


    lancerLeCombat: (encounterId: string, onVictory?: Flow, opts?: Parameters<MachinerieDuNoyau['lancerLeCombat']>[2]) => {
      const { scene, party, partyPos, catalogue: cat } = get();
      const camps = opts?.camps;
      if (!scene || refusDeLancerLeCombat(get(), encounterId, camps)) return;
      const rencontre = garanti(rencontreDeLaScene(get(), encounterId), encounterId, 'rencontre de la scène');
      const { enc, victoire } = structuredClone({ enc: rencontre, victoire: onVictory }); // #2097
      // Couture UNIVERSELLE de suspension (noyau/cascade.ts) : un combat qui s'ouvre PENDANT une
      // cascade active (ex. un abordage déclenché par l'applier d'une étape de voyage) la PARQUE au
      // lieu de la perdre au `resetFields('combatStart')` ci-dessous — jamais un cas spécial « mer ».
      suspendActiveCascade(get, set);
      // Les cases des membres de la rencontre ne reçoivent aucun héros (`formationDeCombat`).
      const prises = new Set((enc.members ?? []).flatMap((m) => {
        const ent = scene.entities.find((e) => e.id === m.entityId.id);
        return ent?.pos ? [tileKey(ent.pos.x, ent.pos.y, ent.z ?? 0)] : [];
      }));
      const { campaignNarratif } = get();
      const resolveTrapping = objetDuNarratif(campaignNarratif, cat);
      const sortieALEntree: Applique = [];
      // Le combattant d'un héros placé, à la position et au camp `pose` que pose l'appelant : le groupe et l'adversaire (#5252).
      const entree = (h: Combatant, pose: Pick<Combatant, 'pos'> & Partial<Pick<Combatant, 'kind'>>): Combatant => {
        const c: Combatant = { ...entreeEnRencontre(h, sortieALEntree, get().catalogue), ...pose };
        // Re-dérive les armes ACTIVES depuis les items persistés : une arme usée/détruite au combat
        // précédent (damageTaken/destroyed sur l'ItemInstance) reste usée/détruite (LDB 62 l.135).
        if (c.items?.length) recomputeLoadout(c, cat);
        return c;
      };
      // Les héros engagés des compagnies `liste`, pris à leur effectif (`effectifDeLaCompagnie`, `party` compris pour la
      // compagnie du groupe) (#5252, D3 de #5199 ; MyEdO/game#5753 ; MyEdO/game#5221).
      const engages = (liste: CampsDeLaRencontre['adverses']): Combatant[] => liste.flatMap(({ compagnie, membres }) => {
        const effectif = effectifDeLaCompagnie(get(), compagnie);
        return membres.map((id) => garanti(effectif.find((h) => h.id === id), id, 'membre engagé'));
      });
      // Un camp : ses héros vivants (couture d'ENTRÉE `entreeEnRencontre`, #2312 ; ni morts ni éjectés), sous `kind`, formés
      // depuis `depart` hors des cases prises (`formationDeCombat`), qu'ils prennent à leur tour.
      const former = (heros: readonly Combatant[], kind: Combatant['kind'], depart: Pt): Combatant[] => {
        const vivants = heros.filter((h) => !h.dead && !h.outOfRencontre);
        const cases = formationDeCombat(scene, depart, vivants.length, prises);
        for (const p of cases) prises.add(tileKey(p.x, p.y, p.z ?? 0));
        return vivants.map((h, i) => entree(h, { kind, pos: cases[i] }));
      };
      // Le camp du groupe, au départ de la scène : le groupe engagé, ou les compagnies de son camp ; le camp adverse, à
      // l'ancre de la rencontre.
      const heroes = former(camps?.groupe ? engages(camps.groupe) : party, 'heros', partyPos);
      const adverses = camps
        ? former(engages(camps.adverses), 'ennemi', garanti(enc.adversaire && scene.entryPoints?.[enc.adversaire.id], encounterId, 'ancre de l’adversaire'))
        : [];
      // Chaque membre RÉFÉRENCE une entité de la scène. L'entité PORTE le profil/apparence/arme/traits
      // — on résout (membre + entité appariés), puis on spawne en CONSERVANT l'id de l'entité :
      // identité UNIFIÉE explo↔combat (Combatant.id === SceneEntity.id),
      // pas de figurant dupliqué, et réconciliation post-combat directe (finalizeBattle).
      const byEntity = new Map(scene.entities.map((e) => [e.id, e]));
      const roster = (enc.members ?? [])
        .map((m) => ({ m, ent: byEntity.get(m.entityId.id) }))
        .filter((r): r is { m: typeof r.m; ent: SceneEntity } => !!r.ent);
      // La fiche du membre (`ficheExigeeDuPnjDeScene`) entre en rencontre comme un héros (`entreeEnRencontre`). #2333
      const enemies = roster.map(({ ent }) => entreeEnRencontre(ficheExigeeDuPnjDeScene(get(), ent), sortieALEntree, get().catalogue));
      // Combat monté (LDB 14) : marquer les montures rideables, basculer les « alliés », puis appairer
      // les couples pré-montés (ridesEntityId → la monture). Le cavalier monte SUR sa monture.
      const idxByEntity = new Map(roster.map((r, i) => [r.ent.id, i]));
      roster.forEach(({ m }, i) => {
        if (m.side === 'allie') enemies[i].kind = 'heros';
        if (m.ai) enemies[i].aiControlled = true; // PNJ allié IA (défenseur de siège) : agit seul (aiDriven)
        if (m.mount) enemies[i].mountable = true;
      });
      // #30
      const { vessel: vessel0, travelPlan } = get();
      const surLeNavireDeCampagne = (!travelPlan?.sea && !travelPlan?.river) || estLeNavireDeCampagne(travelPlan.vehicle, vessel0);
      const coquesDesignees = enemies.filter((_, i) => roster[i].m.navireDeCampagne);
      const coqueDeCampagne = coquesDesignees.length === 1 ? coquesDesignees[0] : undefined;
      if (surLeNavireDeCampagne && vessel0 && coqueDeCampagne?.kind === 'heros'
        && estNavire(coqueDeCampagne, cat) && lierLaCoqueDeCampagne(coqueDeCampagne, vessel0)) {
        synchroniserAvariesDuNavire(coqueDeCampagne, vessel0);
        if (travelPlan?.vehicle && estLeNavireDeCampagne(travelPlan.vehicle, vessel0)) synchroniserLesEtatsNavals(coqueDeCampagne, travelPlan.vehicle, cat);
        if (vessel0.label) coqueDeCampagne.label = vessel0.label;
      }
      roster.forEach(({ m }, i) => {
        if (m.ridesEntityId == null) return;
        const mi = idxByEntity.get(m.ridesEntityId.id);
        const mount = mi == null ? undefined : enemies[mi];
        if (!mount || !accepteUnCavalier(mount, enemies[i], cat)) return;
        mount.mountable = true;
        mountUp(enemies[i], mount); // partage la position/empreinte de la monture (LDB 14 l.179)
        harnacher(enemies[i], mount);
      });
      // Structures destructibles de siège (AA 10 l.94-127) : chaque arête portant une `structure` INTACTE devient
      // un Combattant inerte à PV (kind 'pnj' → ne fausse pas la fin de combat, cf. checkBattleOver qui ne
      // compte que les 'ennemi'). Son `structureEdge` mémorise l'arête à ABATTRE (BRÈCHE) à sa destruction ;
      // une structure déjà abattue n'est pas ré-instanciée, une porte secrète masquée (`porteMasquee`) non plus.
      // Source = WallSeg (≠ SceneEntity) → enrôlée ICI.
      const structures = (scene.walls ?? [])
        .filter((w) => !!w.structure && !structureIsDown(scene, w) && !porteMasquee(scene, w))
        .map((w) => {
          const data = entreeDe('structures', w.structure, cat);
          if (!data) return null;
          const c = structureCombatant(data, idDeLaStructure(w), cat);
          c.pos = { x: w.x, y: w.y };
          c.structureEdge = { x: w.x, y: w.y, side: w.side, z: w.z ?? 0 };
          return c;
        })
        .filter((c): c is Combatant => !!c);
      // Une bête possédée entre en rencontre par `projeterLaBete`, puis comme un héros (`entreeEnRencontre`, #6143 ;
      // writeback #618 dans `finalizeBattle`) ;
      // `heroesAlive` ne la compte pas (`possessionEnJeu`, checkBattleOver, combatFlow.ts).
      // #621 — Montures-possession des héros (combat monté, LDB 14 l.179), appairées au cavalier.
      const mountCombatants: Combatant[] = [];
      for (const hero of heroes) {
        const mp = heroCombatMount(hero, get().possessions, cat);
        if (!mp) continue;
        const mount = entreeEnRencontre(projeterLaBete(mp, hero.pos ? { ...hero.pos } : { x: 0, y: 0 }, cat), sortieALEntree, cat);
        mount.mountable = true;
        mountUp(hero, mount); // câble mountId/riderId + partage la case (LDB 14 l.179)
        mountCombatants.push(mount);
      }
      // Bêtes-compagnons (#4804) : toute autre bête du héros avec le groupe, voisine de son maître, à son propre tour.
      // LDB 75 l.11 ; LDB 13 l.14
      const zones = sceneZonesToBattle(scene.effectZones, scene.dimensions);
      const compagnons: Combatant[] = [];
      for (const hero of heroes) {
        if (!hero.pos) continue;
        for (const { bete, montable } of compagnonsDuHeros(hero, get().possessions, cat)) {
          const compagnon = entreeEnRencontre(projeterLaBete(bete, undefined, cat), sortieALEntree, cat);
          const pos = freeTilesNear(scene, { combatants: [...heroes, ...adverses, ...enemies, ...structures, ...mountCombatants, ...compagnons], zones }, hero.pos, 1, compagnon, cat)[0];
          if (!pos) continue;
          compagnon.pos = pos;
          if (montable) compagnon.mountable = true;
          compagnons.push(compagnon);
        }
      }
      // MSRC 14 l.159-161 : les cordes des lignes de grappin, objets à Blessures, et les amarrages qu'elles tiennent.
      const { cordes, amarrages } = poserLesGrappins(enc.grappins, scene, [...heroes, ...adverses, ...enemies, ...structures, ...mountCombatants, ...compagnons], cat);
      const all = [...heroes, ...adverses, ...enemies, ...structures, ...mountCombatants, ...compagnons, ...cordes];
      // COUCHE MER (navire-unité, MDG 14) : le groupe EMBARQUE — les PJ tiennent les rôles de leur navire
      // (l.39 « la performance des Personnages représente celle de tout l'équipage »). On les rattache à la coque
      // ALLIÉE (celle de campagne si connue, sinon la 1re coque alliée) → PASSAGERS (hors ordre ET hors rendu),
      // qui s'expriment par les Tests d'équipage (manœuvre / bordée) et n'ont pas de tour individuel person-scale.
      if (isMerScene(scene)) {
        const allyHull = all.find((c) => estLeNavireDeCampagne(c, vessel0))
          ?? all.find((c) => estNavire(c, cat) && c.kind === 'heros');
        if (allyHull) allyHull.crewIds = [...new Set([...(allyHull.crewIds ?? []), ...[...heroes, ...compagnons].map((c) => c.id)])];
      }
      for (const c of all) chargerLesArmesDuCombattant(resolveTrapping, c, cat);
      // Postes d'artillerie (MDG 12-13) : sert chaque poste de coque à son chef de pièce (mannedPoste +
      // octroi du canon dérivé). Après le spawn, sur TOUS les combattants (héros/allié/ennemi indifférent).
      applyShipPostes(all, get().catalogue);
      // Formation runtime des servants d'un poste TERRESTRE crewé (#210 résidu) : un servant sans position
      // PROPRE authorée (pos == celle de la coque) est réparti en anneau autour de l'empreinte — AVANT le
      // stampage de hauteur ci-dessous, pour que sa `pos.h` finale soit celle de sa case de formation.
      autoFormCrews(all, scene, (hull) => byEntity.get(hull.id)?.facing);
      // Hauteur métrique au SPAWN : stampe `pos.h` (relief de la scène) sur TOUS les combattants posés —
      // héros, ennemis, structures et montures — pour que la distance verticale et le −10 « en contrebas »
      // partent justes (RAFRAÎCHIE ensuite à chaque déplacement via `placeCombatant`).
      for (const c of all) if (c.pos) placeCombatant(c, scene, c.pos, cat);
      // Surprise (LDB 13) : si l'encounter le déclare, le camp embusqué teste Perception vs Discrétion.
      // EDOC 08 l.157.
      const groupeProtege = enc.surprise === 'groupe'
        && (opts?.noSurprise === 'groupe' || (!!travelPlan?.land && groupeAuxAguets(travelPlan.stage)));
      const doSurprise = !!enc.surprise && opts?.noSurprise !== true && !groupeProtege;
      // Initiative : on fixe l'Initiative de chaque combattant (point nommé `rollInitiative` — seam de la
      // règle « méthode d'Initiative »). Combat instinctif (LDB 10) : +10 × niveau, via talentInitiativeBonus.
      for (const c of all) c.initiative = rollInitiative(c, battleRng());
      // Effrayant (LDB 10) : le porteur inspire Peur (Indice = niveau) — comme un statbloc « Peur N ».
      for (const c of all) {
        const fear = talentFearIndice(c, cat);
        if (fear > 0) c.causesPeur = Math.max(c.causesPeur ?? 0, fear);
      }
      // Ordre d'initiative (arme « Lente » en dernier, LDB 62 l.331). À l'échelle MER, l'équipage est PASSAGER
      // (hors `order`) : seules les coques ont un tour (navire-unité, MDG 14). Au person-scale, ordre complet.
      // Un objet inanimé hors coque — Structure de siège, objet noté BE et B, affût inerte servi (`isInanimate`) — n'a PAS de
      // tour (ni piloté par l'IA ni par le joueur : le laisser dans `order` figerait la boucle de tour). Il RESTE dans
      // `combatants` (ciblable / servable) ; seul son slot d'`order` est retiré — même traitement que les passagers de
      // coque (MDG 14). Les coques-VÉHICULES, elles, GARDENT leur tour (unité navire).
      const turnlessIds = new Set(all.filter((c) => isInanimate(c) && !isVehicle(c)).map((c) => c.id));
      const order = combatOrder(all, isMerScene(scene), battleRng()).filter((id) => !turnlessIds.has(id)); // départage RAW des égalités exactes par Test d'Ag (LDB 13 l.31)
      const battle: BattleState = {
        combatants: all,
        order,
        baseOrder: order,
        // Pause d'ouverture : PERSONNE n'est actif (turn -1) tant qu'on n'a pas « Commencé » —
        // toutes les affordances (marche/course, anneaux, visée, clics, IA) dérivent de l'actif
        // et se taisent d'elles-mêmes ; `lancerLeRound` pose le vrai tour (LDB 17 l.25).
        turn: -1,
        round: 1,
        action: null,
        selectedSpellId: null,
        reachable: new Map(),
        movementUsed: 0,
        movedPreAction: false,
        acted: false,
        log: [ev('round', ligneDeTexte(t('cs.combatStart'))), ...evLines(sortieALEntree, 'etat')],
        over: null,
        onVictory: victoire ?? enc.onVictory,
        victoryCondition: enc.victoryCondition,
        banRanged: enc.banRanged,
        siege: enc.siege,
        dangereuse: enc.dangereuse,
        butinDesVaincus: enc.butinDesVaincus,
        deroute: enc.deroute,
        amarrages,
        // Pièges/hasards authorés de la scène → zones de bataille PERMANENTES (même runtime que les sorts).
        zones,
        // Réserves d'Avantage par camp (AA 11 l.53-65) : seulement en mode « Avantage de groupe ».
        // Positionnement initial AUTO-dérivé : Surnombre + Surprise (calculés) + Manœuvrabilité/Menace/
        // Terrain (marqueurs éditables de la rencontre, AA 11 l.53-65).
        advantagePools: groupAdvantage(cat) ? startAdvantagePools(all, doSurprise, enc) : undefined,
      };
      if (battle.advantagePools) mirrorPools(battle.advantagePools, all); // projette la réserve de départ sur chaque combattant
      // Repart d'aucune modale de jet héritée d'un combat/contexte précédent.
      // Un combat MET DEBOUT ceux qu'il enrôle : un PNJ attablé qui devient combattant ne peut pas
      // rester assis sur sa place — ni le MENEUR, qui entre au combat depuis sa chaise. Fondu dans
      // l'écriture de pose du combat — donc avant toute capture de mutation, et sans une seconde
      // écriture de scène. `all` = tous les participants, groupe compris.
      const deboutScene = releaseSeatsOfCombatants(get().scene, all, get().party);
      get().marquerUnCombatOuvert();
      // La rencontre est celle du GROUPE : chaque membre, entrant ou non, y repart de ses compteurs de rencontre
      // (`compteursDeRencontreRemis`). #5347 ; MyEdO/game#5204
      set({ ...resetFields('combatStart'), battle, mode: 'battle', scene: deboutScene, party: get().party.map(compteursDeRencontreRemis) });
      // Les lignes des effets d'ouverture partent au journal de combat.
      const auJournal = (entree: EntreeDuJournal, c?: Combatant) => { battle.log.push(ev('detail', entree, c?.id)); };
      // Effets « début de combat » authorés de chaque combattant (inerte tant qu'aucune donnée ne porte
      // un effet `onCombatStart`) — APRÈS la pose du `battle`.
      emitCombatEvent('onCombatStart', {
        get, set, battle, sink: auJournal,
        audience: battle.combatants.filter((c) => !isOutOfAction(c, cat)),
        triggerCtx: { rng: battleRng() },
      });
      // Météo du JOUR estampillée sur chaque combattant (#341 ; Précipitations MDG 13 l.185) : SOURCE des
      // canaux `weatherTestMods` et `precipitationTestMods` — AVANT tout jet de ce combat.
      stampEnvWeatherAtCombatStart(get, set);
      // Option « Vents Tourbillonnants » (LDB 46 l.179-190, #491) : tirage 1d10 de la force des Vents
      // + Test de Perception (Seconde vue) des porteurs — AVANT tout jet d'Incantation/Focalisation.
      windsOfMagicAtCombatStart(get, set);
      // Éclairs de la pluie diluvienne (EDOC 8 l.82, #341) : les montures Nerveuses non Dressées (Guerre)
      // sont effrayées à l'ouverture d'une embuscade sous l'orage — MÊME dispatcher onStartled/'noise'.
      startleOnStormAtCombatStart(get, set);
      // Surprise APRÈS la pose du `battle` : le Test du guetteur est cadence-aware (héros manuel → cascade
      // influençable, qui s'ouvre AVANT la pause d'ouverture ; embusqué ennemi → inline dans le journal).
      // COUCHE MER : la Surprise ne pose PAS l'État Surpris (une coque n'a ni Action ni psychologie — ce serait un
      // « tour gratuit de créature ») ; elle se traduit en AVANTAGE DE POSITION (l'assaillant a eu le temps de se
      // placer : entrée plus PRÈS + bord déjà aligné). Repérés (Perception réussie) → placement authoré (~150 m).
      if (doSurprise) { if (isMerScene(scene)) applyNavalSurprisePosition(get, set, enc.surprise!); else applySurprise(get, set, enc.surprise!); }
      // Début du Round 1, après la Surprise (LDB 13 l.21-23) : effets « début de Round » (Régénération, Stupide…), par le
      // chemin du franchissement (`fireRoundStartTriggers`). La pause de début de Round (LDB 17 l.25 :
      // frise d'Initiative, pré-emption) n'est posée qu'une fois la séquence d'ouverture close (borne `roundBoundary`),
      // comme aux Rounds suivants.
      fireRoundStartTriggers(get, set, battle, auJournal);
      bornerLaSequenceOuverte(get, set, 'roundBoundary');
      if (!get().pendingCascade) enterRoundStartPause(get, set);
      get().orienterLesCombattants();
      bus.emit(EVT.SCENE_DIRTY);
    },

    // ── Écran de victoire : assignation du butin (même flux que le marchand) + fermeture ──

    armerLeMode: (a: BattleActionMode | null) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      // État qui verrouille l'Action (LDB 16 l.52) : le gate du registre `hors-verrou-d-etat`, celui des offres.
      // Seule la fermeture (null) passe.
      const verrou = ACTION_GATES['hors-verrou-d-etat']({ active, battle, scene: get().scene, gameTime: get().gameTime, catalogue: get().catalogue });
      if (!verrou.ok && a !== null) return void refuserGesteDuSiege(get, set, garanti(verrou.reason, 'hors-verrou-d-etat', 'refus du mode'));
      // Pas d'Action ce tour (Sonné LDB 16 l.125 / Surpris l.135 — lu en DONNÉES via `canTakeAction`/gating,
      // jamais une branche par-nom) ; les manœuvres gratuites (Se relever, Se désengager…) sont des slots
      // DIRECTS qui n'appellent pas armerLeMode.
      const horsDEtat = a !== null ? refusHorsDEtatDAgir(active, get().catalogue) : null;
      if (horsDEtat) return void refuserGesteDuSiege(get, set, horsDEtat);
      // Quitter le mode incantation oublie le sort sélectionné. Le déplacement et l'attaque sont
      // implicites au clic (cliquerLaCaseDuCombat/cliquerLeCombattant), sans mode : le reachable stocké ne
      // porte que les budgets spéciaux (Course, post-Désengagement), on ne le touche pas ici.
      const selectedSpellId = a === 'incantation' ? battle.selectedSpellId : null;
      // Changer (ou quitter) le mode armé oublie le PORTEUR élu du mode Dissiper : son panneau de
      // paramètre n'a plus de déclencheur allumé d'où naître.
      // Le mode Pousser peint SA portée (`reachable`, `pousserLEngin`) : le quitter la purge.
      const reachable = battle.action === 'poussee' && a !== 'poussee' ? new Map() : battle.reachable;
      set({ battle: { ...battle, action: a, selectedSpellId, preview: null, reachable }, dispelCarrierId: null });
      bus.emit(EVT.SCENE_DIRTY);
    },

    // ── Guérison (LDB 09 l.254-269) — soin de Blessures / arrêt d'Hémorragie ──
    // Variante AA (AA 07 l.9) : retirer un État Hémorragique passe par un Test de Guérison
    // Accessible (+20) au lieu d'Intermédiaire (+0) — le soin de Blessures reste Intermédiaire dans
    // les deux versions. Gaté par la règle optionnelle `combat-aa-blessures` (policy.ts).

    ouvrirLaGuerison: (targetId: string) => {
      // La barre du geste (`barreDuGeste`) ; le Soin armé.
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active: healer, battle } = barre;
      if (refuseParSonEntree(get, set, 'soins', healer, battle)) return;
      if (battle.action !== 'soins') return void refuserGesteDuSiege(get, set, t('heal.soinNonArme')); // le commit du mode armé (`HEAL_MODE`)
      const target = inBattleId(battle, targetId);
      if (!target) return void refuserGesteDuSiege(get, set, t('medic.patientIntrouvable'));
      if (!campAuContact(get().scene, battle, healer).some((c) => c.id === target.id)) return void refuserGesteDuSiege(get, set, t('cf.horsDePortee'));
      // L'acte d'ouverture : le premier que le soigneur ouvre sur la cible ; il se change par `jetRegler('soins', 'mode')`.
      const mode = modesDOuverture(target, healer)[0] ?? HEAL_MODES[0];
      const ouverture = soinDOuverture(healer, mode, target);
      const raison = raisonDeModeDeSoinEnCombat(target, mode) ?? (ouverture ? null : refusDuTestDeSoin(healer, mode, { test: 'guerison', bandages: false }, target));
      if (raison || !ouverture) return void refuserGesteDuSiege(get, set, garanti(raison, mode, 'refus du soin'));
      const { skillValue, difficulty, ligne } = jetDuSoigneur(healer, ouverture.test, mode);
      set({
        pendingHeal: {
          healerId: healer.id, healerName: nomDe(healer), targetId: target.id,
          mode, intBonus: bonus(effectiveChar(healer, 'intelligence', get().catalogue)),
          // Le siège du soigneur ouvre : il n'engage que les Bandages de son héros (réglage `soins.bandages`).
          test: ouverture.test, bandagesDe: ouverture.bandages ? healer.id : null,
          skillValue, difficulty, roll: null, ...ISSUE_AVANT_LE_JET,
          ligne, ...cibleMesuree(ligne),
        },
        battle: { ...battle, action: null },
      });
    },

    // ── Contre-mesure « Asperger d'eau » (MDG 16 l.19, #497) — Créature marine hors de l'eau ──

    /** « Asperger d'eau » : Action DIRECTE (aucun jet, aucune modale) — pose `wateredThisRound` sur
     *  une Créature marine adjacente hors de l'eau, consomme l'Action. `cibleId` explicite (choix
     *  parmi plusieurs candidats) sinon le 1ᵉʳ candidat éligible (MÊME patron que `servirLePoste`).
     *  Gate : l'aspergeur PORTE un contenant d'eau (`hasWaterContainer`, trapping `waterContainer`). */
    aspergerDEau: (cibleId?: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active || battle.acted || !canTakeAction(active, get().catalogue) || !hasWaterContainer(active)) return;
      const candidates = waterSprayCandidates(active, campAuContact(get().scene, battle, active));
      const target = cibleId ? candidates.find((c) => c.id === cibleId) : candidates[0];
      if (!target) return;
      target.wateredThisRound = true;
      finishPlayerAction(get, set, { auteur: active.id, action: 'aspersion' }, [ligneDeTexte(t('cs.waterSpray', { name: nomDe(active), target: nomDe(target) }))], 'detail');
    },

    /** Incante le sort `spellId` de `lanceurId` (LDB 46). En combat, la cible se désigne au clic : le sort ARME le mode
     *  d'incantation de l'actif, et un sort de ZONE ouvre sa modale DIRECTEMENT (flux « jet puis pose », LDB 47 l.15).
     *  Hors combat, le lanceur du groupe cible `cibleId` (lui-même par défaut), un sort NON offensif : les Projectiles
     *  magiques exigent une cible ennemie. */
    incanterLeSort: (lanceurId: string, spellId: string, cibleId?: string, fromGrimoire?: boolean) => {
      const s = get();
      const battle = s.battle;
      const lanceur = actorIn(s, lanceurId);
      const spell = entreeDe('spells', spellId, get().catalogue);
      if (!lanceur || !spell) return;
      const refus = refusDIncantation(s, lanceur, spell, cibleId, fromGrimoire);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      if (battle) {
        set({ battle: { ...battle, action: 'incantation', selectedSpellId: spellId, reachable: new Map() } });
        castZoneSpell(get, set, lanceur, spellId); // no-op si le sort n'est pas une ZdE chiffrable
        bus.emit(EVT.SCENE_DIRTY);
        return;
      }
      const cible = cibleId === undefined ? lanceur : s.party.find((c) => c.id === cibleId)!;
      castSpell(get, set, lanceur, cible, spellId, fromGrimoire); // pose `pendingCast` (missile:false)
    },

    /** Le porteur de l'objet `uid` (`porteurDeLObjet`) l'utilise (potion, drogue, bandage, outil), Action gratuite
     *  (LDB 13 l.106) : consommé AVANT l'effet (dose unique) sauf s'il est réutilisable (`usageConsommeLObjet`), son Flow joué par la voie du contexte (`runConsumable` : un
     *  Test « au boire » devient en combat une étape de cascade influençable, hors combat il ouvre sa modale). En combat,
     *  l'actif à sa barre ; hors combat, un héros du groupe depuis sa fiche. */
    utiliserLObjet: (uid: string) => {
      const porteurId = porteurDeLObjet(get(), uid);
      if (!porteurId) return void refuserGesteDuSiege(get, set, t('pf.objetSansPorteur'));
      const s = get();
      const battle = s.battle;
      const porteur = membreParId(s, porteurId);
      if (!porteur) return void refuserGesteDuSiege(get, set, t('pf.objetHorsDesHeros'));
      if (refuseSi(get, set, (s) => refusHorsDuJeu(s, porteur))) return;
      if (battle) {
        const refus = refusDuTourDe(s, porteurId, t('cs.consommableHorsDuTour', { name: nomDe(porteur) }));
        if (refus) return void refuserGesteDuSiege(get, set, refus);
      }
      const it = (porteur.items ?? []).find((i) => i.uid === uid)!;
      const resolveTrapping = objetDuNarratif(s.campaignNarratif, get().catalogue);
      const flow = consommableDe(it, resolveTrapping);
      if (!flow) return void refuserGesteDuSiege(get, set, t('cs.objetNonConsommable', { item: it.label }));
      if (refuseSi(get, set, (s) => refusDeConsommer(s, porteur, it, flow))) return;
      if (usageConsommeLObjet(it, resolveTrapping)) porteur.items = (porteur.items ?? []).filter((i) => i.uid !== uid);
      consignerLaDose(get(), porteur, it);
      porteur.aiming = false; // une autre action que le tir gâche la visée
      set(touchActors(get()));
      journaliser(get, set, [ligneDeTexte(t('cs.useConsumable', { name: nomDe(porteur), item: it.label }))], 'objet', { actorId: porteur.id, entite: entiteDAction('usage-objet') });
      runConsumable(get, set, porteur, it, flow);
      const b = get().battle;
      // Les lignes du Flow (inline) rejoignent le journal du combat.
      if (b) set({ battle: { ...b, action: null, log: [...b.log, ...drainPendingLog(get, set)] } });
      bus.emit(EVT.SCENE_DIRTY);
    },

    /** Focalise le sort d'Arcane ou de Domaine `spellId` de `lanceurId` (Test étendu de Focalisation, LDB 46) : OUVRE
     *  la modale. En combat, l'actif à sa barre ou l'IA pour elle-même (`runEnemyAI`), au verdict de l'entrée
     *  `focalisation` ; hors combat, un lanceur du groupe. */
    focaliserLeSort: (lanceurId: string, spellId: string) => {
      const s = get();
      const battle = s.battle;
      const lanceur = actorIn(s, lanceurId);
      const spell = entreeDe('spells', spellId, get().catalogue);
      if (!lanceur || !spell) return;
      if (battle) {
        if (aiDriven(s, lanceur)) {
          // L'IA pour elle-même (`runEnemyAI`) : aucun siège ne la pilote, à qui le refus se dirait.
          if (combatBusy(s) || battle.over || activeCombatant(battle)?.id !== lanceur.id) return;
        } else {
          const refus = refusDuTourDe(s, lanceur.id, t('cs.horsDuTour', { name: nomDe(lanceur) }));
          if (refus) return void refuserGesteDuSiege(get, set, refus);
        }
        // Action, sort focalisable, Compétence, contrecoup (LDB 46/40) : le verdict de l'entrée `focalisation`.
        if (refuseParSonEntree(get, set, 'focalisation', lanceur, battle, { spellId })) return;
      } else {
        if (!isArcaneSpell(spell)) return void refuserGeste(get, set, t('cs.cannotFocus'));
        const fblocked = castBlockedBy(lanceur, 'focalisation', get().catalogue);
        if (fblocked) return void refuserGeste(get, set, t('cs.focusBlocked', { name: nomDe(lanceur), reason: fblocked }));
        const vent = reserveDUnAutreVent(lanceur, spell, get().catalogue);
        if (vent) return void refuserGeste(get, set, t('agate.reserveDUnAutreVent', { wind: vent }));
      }
      const refus = refusDuSortDeDomaine(lanceur, spell, s.catalogue);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      set({ pendingFocus: { casterId: lanceur.id, spellId: spell.id, result: null } });
    },

    /** Évacue la réserve de Focalisation de `lanceurId` (VDM 02 l.141), pour son Action : en combat, l'actif à sa barre, au
     *  verdict de l'entrée `evacuation-de-l-energie` ; hors combat, un lanceur du groupe. */
    quitterLaFocalisation: (lanceurId: string) => {
      const s = get();
      const battle = s.battle;
      const lanceur = actorIn(s, lanceurId);
      if (!lanceur) return;
      if (battle) {
        const refus = refusDuTourDe(s, lanceur.id, t('cs.horsDuTour', { name: nomDe(lanceur) }));
        if (refus) return void refuserGesteDuSiege(get, set, refus);
        if (refuseParSonEntree(get, set, 'evacuation-de-l-energie', lanceur, battle)) return;
      } else if (!reserveAEvacuer(lanceur, s.catalogue)) return void refuserGeste(get, set, t('agate.noReserveToVent'));
      const { spell, dr } = garanti(lanceur.focus, lanceur.id, 'réserve de Focalisation');
      lanceur.focus = undefined;
      const ligne: EntreeDuJournal = { sorte: 'focalisation', lanceur: nomDe(lanceur), sort: { id: spell }, issue: { id: 'evacuee', dr } };
      finishPlayerAction(get, set, { auteur: lanceur.id, action: 'evacuation-de-l-energie' }, [ligne], 'focalisation');
    },

    /** ÉLIT (ou oublie) le PORTEUR dont on va dissiper un Sort — porte UNIQUE de `dispelCarrierId` :
     *  le clic-token du mode Dissiper l'appelle, la fermeture du panneau-paramètre aussi. Aucun jet,
     *  aucune ressource : c'est un choix d'écran, annulable gratuitement. */
    designerLeSupport: (carrierId: string | null) => set({ dispelCarrierId: carrierId }),
    /** Dissipe le Sort permanent `spellId` que porte `porteurId` (LDB 46 l.158-160), pour l'Action de `lanceurId` :
     *  en combat comme hors combat, la règle n'étant pas bornée au combat (#461). Action RÉPÉTÉE chaque Round en combat
     *  (comme la Focalisation) ; le DR cumule sur `caster.dispel` jusqu'au NI. */
    dissiperLeSort: (lanceurId: string, spellId: string, porteurId: string) => {
      const s = get();
      const battle = s.battle;
      const lanceur = actorIn(s, lanceurId);
      if (!lanceur) return;
      if (battle) {
        const refus = refusDuTourDe(s, lanceur.id, t('cs.horsDuTour', { name: nomDe(lanceur) }));
        if (refus) return void refuserGesteDuSiege(get, set, refus);
        if (refuseParSonEntree(get, set, 'dissipation', lanceur, battle)) return;
      }
      if (!actorHasSkill(lanceur, { id: 'langue', spec: 'magick' })) return void refuserGesteDuSiege(get, set, t('cs.cannotDispel'));
      const population = battle ? battle.combatants : s.party;
      const target = dispellableSpellsOn(population).find((d) => d.spellId === spellId && d.casterId === porteurId);
      if (!target) return void refuserGesteDuSiege(get, set, t('offre.sansCandidatDuContexte'));
      // SOUTIEN « même Domaine » (LDB 46 l.162) : les AUTRES héros possédant Langue (Magick) ET partageant un Domaine
      // (Vent) avec le meneur l'assistent, par la porte du Test de groupe, le lanceur imposé (LDB 12 l.187-200) ;
      // en combat, l'adjacence (l.196) par le MÊME prédicat `distanceDeContact` que `openSkillTest`.
      // `Combatant.spells` = ids STABLES au runtime → résolution par id SEULE (pas de repli libellé : interdit).
      const domainsOf = (h: Combatant) => new Set((h.spells ?? []).map((id) => entreeDe('spells', id, s.catalogue)?.subType).filter(Boolean) as string[]);
      const mine = domainsOf(lanceur);
      const sup = garanti(testeurDOffice({
        membres: population, impose: lanceur,
        eligible: (c) => c.kind === lanceur.kind && [...domainsOf(c)].some((d) => mine.has(d))
          && (!battle || !lanceur.pos || (!!c.pos && distanceDeContact(get().scene, lanceur, c, get().catalogue) <= 1)),
      }, { skill: { id: 'langue', spec: 'magick' }, characteristic: 'intelligence' }, 'horsHote', get().catalogue), lanceur.id, 'lanceur de la dissipation').support;
      const value = testValue(lanceur, { skill: { id: 'langue', spec: 'magick' } }, undefined, get().catalogue) + sup.bonus;
      set({
        pendingDispel: {
          casterId: lanceur.id, spellId, spellCasterId: porteurId, label: target.label, ni: target.ni, value,
          ligne: ligneDeDissipation(lanceur, value, sup, s.catalogue),
          result: null,
        },
        // Le paramètre est choisi : le panneau borné qui l'a servi n'a plus lieu d'être.
        dispelCarrierId: null,
      });
    },
    // ── Entrée en Frénésie d'un héros (LDB 21 l.31) ──

    entrerEnFrenesie: () => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active || !peutEntrerEnFrenesie(active, get().catalogue)) return;
      // OUVRE la modale — le Test de FM se fait au clic « Lancer ».
      set({ pendingFrenzy: { combatantId: active.id, result: null }, battle: { ...battle, action: null } });
    },

    // ── Cumuler l'Avantage par une Compétence (LDB 09 l.305-308 : Intuition/Savoir/Survie → Int, Prière → Soc) ──
    // « Chaque Round que vous passez à [observer/prier]… réussissant un Test… vous gagnez +1 Avantage »
    // → une ACTION dont la modale de Test STANDARD (cascade, `pendingTest`) octroie l'Avantage plafonné
    // (`combatAdvantage` lu par `jetValider('test')`). Data-driven : l'action n'existe que si `skillAdvantageCap`
    // (donnée `SkillData.combatAdvantage`) est > 0 — aucune Compétence nommée en dur.
    gagnerLAvantage: (skillId: string) => {
      const { battle, catalogue: cat } = get();
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active || !canTakeAction(active, cat)) return;
      const cap = skillAdvantageCap(active, skillId, cat);
      if (cap <= 0 || elanDe(active) >= cap) return; // pas d'application « Avantage », ou déjà au plafond de la méthode
      const sd = entreeDe('skills', skillId, cat);
      // Le plafond est une DONNÉE PAR COMPÉTENCE (`SkillData.combatAdvantage.cap`, appliquée par
      // `skillAdvantageCap`) : Intuition relève de l'Initiative mais plafonne au Bonus d'Intelligence
      // (LDB 09 l.304+308). L'enjeu nomme donc CETTE Caractéristique — id en donnée, label à l'affichage.
      const capChar = sd?.combatAdvantage ? CHAR_LABELS[sd.combatAdvantage.cap] : '';
      set({ battle: { ...battle, action: null } });
      // COUTURE UNIQUE (`openSkillTest`) : l'observateur reste l'acteur imposé (`actorId`), et son
      // Test est PERSONNEL — `noSupport` (LDB 09 l.308, LDB 12 l.197).
      openSkillTest(get, set,
        { skill: { id: skillId }, difficulty: 'intermediaire', label: t('cs.skillAdvantageTest'), noSupport: true, stake: combatStakeRef('competence-avantage', { entryId: skillId, values: { capChar } }, cat) },
        combatConditionCtx(active, {}), EMPTY_FLOW, EMPTY_FLOW,
        { actorId: active.id, combatAdvantage: { combatantId: active.id, cap }, cancellable: true });
    },
  };
}

/** Les choix des fenêtres du combat (`CorpsDesChoix`) : `fenetreChoisir` les joue, parmi les valeurs que l'état ouvre
 *  (`OUVERTS_DU_CHOIX`). */
export function choixDuCombat(get: Get, set: Set): Pick<CorpsDesChoix, 'destin' | 'cibleDeMonture' | 'debutDuRound'> {
  /** Le Point de Destin sacrifié (LDB 17 l.29-32) résout la suspension `pendingFateSave`. */
  const issues = {
    eviter: () => {
      const p = get().pendingFateSave;
      if (p?.source !== 'hit') return; // `fateSaveOptions` : seul un coup s'évite
      const hero = porteurParId(get(), p.heroId);
      set({ pendingFateSave: null });
      if (!hero) return;
      // LDB 17 l.32 : le porteur rendu à son état d'avant le coup, puis le Point de Destin dépensé.
      for (const cle of Object.keys(hero)) if (!(cle in p.avantLeCoup)) delete (hero as unknown as Record<string, unknown>)[cle];
      Object.assign(hero, p.avantLeCoup);
      // Les liens levés par la mise hors de combat (`clearEngagementOf`), reposés des deux côtés sur les vivants ; un lien
      // vers un absent ou un hors de combat sort de la liste du héros.
      for (const [cle, lier] of [['engagedWith', setEngaged], ['contactWith', setContact], ['grapplingWith', setGrapple]] as const) {
        const vivants = (hero[cle] ?? []).map((id) => porteurParId(get(), id)).filter((o): o is Combatant => !!o && !isOutOfAction(o, get().catalogue));
        if (hero[cle]) hero[cle] = vivants.map((o) => o.id);
        for (const o of vivants) lier(hero, o);
      }
      const sacrifice = varierLaReserve(hero, 'fate', -1);
      const anim = acquireAnimositeOnFate(get, set, hero, p.cause.assaillantId); // ADE II 09 l.15
      journaliser(get, set, [ligneDeTexte(t('cs.fateDodge', { name: nomDe(hero) })), ...(sacrifice ? [entreeDeFait(hero, sacrifice)] : [])], 'information', { actorId: hero.id });
      if (anim) journaliser(get, set, [ligneDeTexte(anim)], 'peur', { actorId: hero.id });
      if (get().battle) reprendreApresLeDestin(get, set, p.source);
      else reprendreHorsBatailleApresLeDestin(get, set, p.heroId, 'eviter');
    },
    survivre: () => {
      const p = get().pendingFateSave;
      if (!p) return;
      const hero = porteurParId(get(), p.heroId);
      set({ pendingFateSave: null });
      if (!hero) return;
      const sortie: Applique = [];
      if (!survivreParLeDestin(hero, auteurDeLaCause(p.cause), !!get().battle, sortie)) return; // #237
      const anim = acquireAnimositeOnFate(get, set, hero, p.source === 'hit' ? p.cause.assaillantId : undefined); // ADE II 09 l.15
      journaliser(get, set, sortie, 'information', { actorId: hero.id });
      if (anim) journaliser(get, set, [ligneDeTexte(anim)], 'peur', { actorId: hero.id });
      if (get().battle) reprendreApresLeDestin(get, set, p.source);
      else reprendreHorsBatailleApresLeDestin(get, set, p.heroId, 'survivre');
    },
    accepter: () => {
      const p = get().pendingFateSave;
      if (!p) return;
      const hero = porteurParId(get(), p.heroId);
      set({ pendingFateSave: null });
      if (hero) {
        const mort: Applique = [];
        constaterDeces(hero, p.cause, auteurDeLaCause(p.cause), mort);
        journaliser(get, set, mort, 'mort', { actorId: hero.id });
      }
      if (get().battle) reprendreApresLeDestin(get, set, p.source);
      else reprendreHorsBatailleApresLeDestin(get, set, p.heroId, 'accepter');
    },
  } satisfies Record<ChoixDesFenetres['destin']['issue'], () => void>;
  return {
    destin: { issue: (issue) => issues[issue]() },
    // LDB 14 l.181 : l'attaque ou la charge se relance sur l'id choisi, la modale court-circuitée (`skipMountChoice`).
    cibleDeMonture: {
      cible: (id) => {
        const pm = garanti(get().pendingMountTarget, id, 'cible du couple monté');
        set({ pendingMountTarget: null });
        // L'intention du clic d'origine revient avec la relance (même raison que le gate de Peur).
        get().cliquerLeCombattant(id, { skipMountChoice: true, intentionId: pm.intentionId });
      },
    },
    debutDuRound: {
      // LDB 17 l.25, LDB 62 l.298-300 : en tête de l'ordre du Round, 1 Chance sauf arme Rapide.
      promouvoir: (heroId) => {
        const battle = garanti(get().battle, heroId, 'bataille de la pause');
        const hero = garanti(inBattleId(battle, heroId), heroId, 'héros promu');
        const free = freeActFirst(hero);
        const depense = free ? null : varierLaReserve(hero, 'fortune', -1);
        const order = [heroId, ...battle.order.filter((id) => id !== heroId)];
        const ordre = ev('information', ligneDeTexte(t('cs.actFirst', { name: nomDe(hero), reason: free ? t('cs.reasonFast') : t('cs.reasonLuck') })), hero.id);
        set({ battle: { ...battle, order, log: [...battle.log, ordre, ...(depense ? [ev('information', entreeDeFait(hero, depense), hero.id)] : [])] } });
        bus.emit(EVT.SCENE_DIRTY);
      },
      // LDB 11 l.97-103 : le tir part au clic du combattant visé (`declencherLeTirPreventif`).
      viser: (heroId) => set({ preemptAiming: heroId }),
    },
  };
}

/** Les réglages des jets du combat (`CorpsDesReglages`) : `jetRegler` les joue, dans leur phase (`REGLAGES_DU_JET`). */
export function reglagesDuCombat(get: Get, set: Set): Pick<CorpsDesReglages, 'attaque' | 'defense' | 'incantation' | 'cascade' | 'contreSort' | 'desengagement' | 'auContact' | 'empoignade' | 'soins' | 'battement' | 'distraire' | 'manoeuvre' | 'manoeuvreDuNavire' | 'chansonDeMarin'> {
  /** Un champ de `pendingAttack` posé tel quel. */
  const attaque = <K extends 'location' | 'harpoonRopeCut' | 'withhold' | 'feinte' | 'grapple'>(champ: K) => (v: PendingAttack[K]) => {
    const pa = get().pendingAttack;
    if (pa) set({ pendingAttack: { ...pa, [champ]: v } });
  };
  /** Les pas de Surincantation de l'axe `axis` (`REGLAGE_DE_L_AXE`), refusés par `refusDuPasDeSurincantation`, que la
   *  fenêtre lit aussi. L'EFFET d'un pas est SOURCE-AWARE (`engine/overcast.ts`). */
  const surincantation = (axis: OvercastAxis) => (pas: number) => {
    if (refuseSi(get, set, (s) => refusDuPasDeSurincantation(s, axis, pas))) return;
    const pc = garanti(get().pendingCast, 'pendingCast', 'Surincantation');
    const spell = garanti(entreeDe('spells', pc.spellId, get().catalogue), pc.spellId, 'Surincantation');
    const source = overcastSourceOf(spell);
    const oc = pc.overcast ?? { range: 0, zone: 0, duration: 0, targets: 0, damage: 0 };
    const next = { ...oc, [axis]: pas };
    // Cible RÉDUITE : on élague les désignations au-delà de la nouvelle capacité (alloc ⊥ désignation).
    const caster = actorIn(get(), pc.casterId);
    const cap = caster ? extraTargetCapacity(source, next.targets, spellTargetCount(spell, caster, get().catalogue), get().catalogue) : 0;
    const extraTargetIds = (pc.extraTargetIds ?? []).length > cap ? (pc.extraTargetIds ?? []).slice(0, cap) : pc.extraTargetIds;
    // Le choix de jets sur le Tableau (EDOC 13 l.276) reste borné aux pas Durée alloués : si l'axe
    // Durée redescend, re-clamp (jamais un choix > allocation) ; aucun choix explicite encore posé →
    // rien à clamper (défaut = tous les pas, résolu à l'application).
    const chosenTableRolls = axis === 'duration' && pc.chosenTableRolls != null
      ? Math.min(pc.chosenTableRolls, next.duration)
      : pc.chosenTableRolls;
    set({ pendingCast: { ...pc, overcast: next, ...(extraTargetIds !== pc.extraTargetIds ? { extraTargetIds } : {}), ...(chosenTableRolls !== pc.chosenTableRolls ? { chosenTableRolls } : {}) } });
  };
  /**
   * DÉCLARATION d'une rangée de la fenêtre — PHASE 1 : contrer SEUL, s'UNIR au Test Soutenu
   * (`LDB 46 l.162`, transposé à la fenêtre réactive — cf. `jetValider('contreSort')` ci-dessous) ou
   * PASSER. Le MENEUR n'est pas un choix : il se DÉRIVE des rangées unies (`counterspellSoutenu`)
   * et se re-dérive à chaque déclaration. Chaque rangée choisit pour elle (mix libre : unis et
   * lanceurs seuls coexistent dans la MÊME fenêtre) — arbitrages utilisateur 2026-08-04
   * [entériné 2026-08-04], verbatims aux tickets #1042/#1059.
   * GARDES : rangée jouable au siège qui agit (`influencesLocally`, la table de possession de
   * l'affordance), refus motivé de `soutenu` (`refusDeSUnir`, rendu par `refuserGeste`), et PHASE encore
   * ouverte (`counterspellDeclarePhase`) — la dernière déclaration FIGE la composition.
   */
  const declarerLaRangee = (pid: string, choice: CounterDeclaration): void => {
    const s = get();
    const pcs = s.pendingCounterspell;
    if (!pcs || !counterspellDeclarePhase(pcs)) return;
    const part = pcs.participants.find((p) => p.id === pid);
    if (!part || !part.interactive || !influencesLocally(s, pid)) return;
    const refus = choice === 'soutenu' ? refusDeSUnir(s, pcs, pid) : null;
    if (refus) { refuserGeste(get, set, refus); return; }
    set({ pendingCounterspell: { ...pcs, participants: pcs.participants.map((p) => (p.id === pid ? { ...p, declared: choice } : p)) } });
    // PORTE UNIQUE : la phase close SANS aucun lanceur (tout le monde passe) n'a plus rien à jouer —
    // la fenêtre se referme par le résolveur CANONIQUE (`jetValider('contreSort')`, qui agrège et retombe
    // sur le repli IA), jamais par un troisième chemin de fermeture.
    const fresh = get().pendingCounterspell;
    if (fresh && !counterspellDeclarePhase(fresh) && !fresh.participants.some((p) => counterspellRolls(get(), fresh, p))) {
      get().jetValider('contreSort');
    }
  };
  return {
    attaque: {
      localisation: attaque('location'),
      arme: (uid) => {
        const pa = get().pendingAttack;
        const weaponUid = uid ?? undefined;
        if (pa) set({ pendingAttack: { ...pa, weaponUid, atoutChoisi: weaponUid === pa.weaponUid ? pa.atoutChoisi : undefined } });
      },
      atoutOptionnel: (id) => {
        const { pendingAttack: pa, battle, scene } = get();
        if (!pa || pa.result || pa.weapon || !battle) return;
        const attaquant = inBattleId(battle, pa.attackerId);
        const cible = inBattleId(battle, pa.targetId);
        if (!attaquant || !cible) return;
        const arme = attackWeaponOf(objetDuNarratif(get().campaignNarratif, get().catalogue), scene, battle, attaquant, cible, pa, get().catalogue);
        if (!arme.uid || arme.atoutOptionnel === undefined || !atoutsOptionnelsDe(arme, get().catalogue).some((q) => q.id === id)) return;
        set({ pendingAttack: { ...pa, atoutChoisi: { weaponUid: arme.uid, id } } });
      },
      deuxArmes: (on) => {
        const pa = get().pendingAttack;
        if (!pa) return;
        // LDB 10 l.767-773 : l'Action frappe de la main principale, la 2ᵉ frappe suit.
        const a = inBattleId(get().battle, pa.attackerId);
        const paire = a && paireDesDeuxArmes(get, a);
        if (on && !paire) return;
        const weaponUid = paire && on ? paire.principale.uid : pa.weaponUid;
        set({ pendingAttack: { ...pa, dualMode: on, weaponUid, atoutChoisi: weaponUid === pa.weaponUid ? pa.atoutChoisi : undefined } });
      },
      sansLaCorde: attaque('harpoonRopeCut'),
      retenirSesCoups: attaque('withhold'),
      feinte: attaque('feinte'),
      empoigner: attaque('grapple'),
      localisationDuCritique: (loc) => {
        const s = get();
        const pa = s.pendingAttack;
        // LDB 17 l.68 ; #1595 c.6226467544, c.6228496170 R1.
        const battle = s.battle;
        const cible = pa ? inBattleId(battle, pa.targetId) : undefined;
        const attaquant = pa ? inBattleId(battle, pa.attackerId) : undefined;
        if (!battle || !pa || !pa.forcee || !pa.result || !cible || !attaquant) return;
        const victime = victimeDuCoup(battle, cible, pa);
        const arme = attackWeaponOf(objetDuNarratif(s.campaignNarratif, get().catalogue), s.scene, battle, attaquant, cible, pa, get().catalogue);
        if (!coupAuJet(victime, coupAApplique(pa.result, pa.grapple, victime), arme, attaquant, s.catalogue).compte.relance) return;
        set({ pendingAttack: { ...pa, result: { ...pa.result, critLocation: loc } } });
      },
    },
    defense: {
      reaction: (mode) => {
        const { pendingDefense: pd, battle, catalogue: cat } = get();
        if (!pd || !battle || pd.feinte || (mode !== 'social' && pd.modes && !pd.modes.includes(mode))) return;
        const defenseur = inBattleId(battle, pd.defenderId);
        const attaquant = inBattleId(battle, pd.attackerId);
        // LDB 09 l.207, l.287
        const substitut = mode === 'social' && defenseur && attaquant ? combatSubstitute(defenseur, attaquant, 'defense', cat)?.skillId : undefined;
        set({ pendingDefense: { ...pd, mode, substituteSkillId: substitut } });
      },
      // L'arme déclarée est une entrée des lignes de contexte de la Parade (`defenseEnv`) : elles se recalculent pour elle.
      armeDeParade: (uid) => {
        const s = get();
        const pd = s.pendingDefense;
        if (!pd) return;
        const declaree = { ...pd, parryWeaponUid: uid ?? undefined };
        const defenseur = s.battle && inBattleId(s.battle, pd.defenderId);
        const attaquant = s.battle && inBattleId(s.battle, pd.attackerId);
        set({ pendingDefense: defenseur ? { ...declaree, defenseEnv: defenseEnv(s, defenseur, attaquant ?? undefined, parryWeaponOf(defenseur, declaree)) } : declaree });
      },
      porteBouclier: (kind) => {
        const pd = get().pendingDefense;
        if (pd && (!kind || reactionsDuBouclier(get().catalogue).includes(kind))) set({ pendingDefense: { ...pd, shieldReaction: kind ?? undefined } });
      },
      riposte: (riposte) => {
        const pd = get().pendingDefense;
        if (pd) set({ pendingDefense: { ...pd, riposte } });
      },
    },
    soins: {
      /** Jugé par `refusDuModeDuSoin`. Hors combat, l'acte recalcule son soin entier (`soinDeLActe` : soigneur,
       *  ligne, Difficulté) ; en combat, la Difficulté dépend du mode (variante AA, cf. `healDifficulty`). */
      mode: (mode) => {
        const ph = garanti(get().pendingHeal, mode, 'soin de l’acte');
        const raison = refusDuModeDuSoin(get(), mode);
        if (raison) return void refuserGesteDuSiege(get, set, raison);
        const bandagesDe = actePanse(mode) ? ph.bandagesDe : null;
        if (!get().battle) return void set({ pendingHeal: { ...soinDeLActe(get(), mode), bandagesDe } });
        const soigneur = actorIn(get(), ph.healerId);
        const difficulty = difficulteDuSoin(ph.test, mode);
        const ligne = rollLine({
          actor: soigneur, ...(soigneur ? { test: IDS_DU_TEST_DE_SOIN[ph.test] } : {}),
          difficulty, valeur: ph.skillValue, soutien: ph.test === 'guerison' ? ph.support : undefined,
        }, get().catalogue);
        set({ pendingHeal: { ...ph, mode, bandagesDe, difficulty, clamped: undefined, ligne, ...cibleMesuree(ligne) } });
      },
      /** Jugé par `refusDuTestDuSoin` ; valeur, Difficulté et ligne re-dérivées du soigneur combattant (un PNJ soigneur
       *  ne jette que sa Guérison). */
      test: (test) => {
        const ph = get().pendingHeal;
        if (!ph) return;
        if (refuseSi(get, set, () => refusDuTestDuSoin(get(), test))) return;
        const soigneur = garanti(actorIn(get(), ph.healerId), ph.healerId, 'soigneur combattant');
        const { skillValue, difficulty, ligne } = jetDuSoigneur(soigneur, test, ph.mode, ph.support);
        set({ pendingHeal: { ...ph, test, skillValue, difficulty, clamped: undefined, ligne, ...cibleMesuree(ligne) } });
      },
      /** Jugé par `refusDesBandages` ; la route coop n'admet que le siège du porteur (`porteurDeLaValeur`). */
      bandages: (porteurId) => {
        const ph = get().pendingHeal;
        if (!ph) return;
        if (refuseSi(get, set, () => refusDesBandages(get(), porteurId))) return;
        set({ pendingHeal: { ...ph, bandagesDe: porteurId } });
      },
      /** Jugé par `refusDuSoigneur` ; l'acte recalcule son soin entier autour du soigneur choisi (`soinDeLActe`). */
      soigneur: (soigneurId) => {
        const ph = garanti(get().pendingHeal, soigneurId, 'soin du soigneur');
        if (refuseSi(get, set, () => refusDuSoigneur(get(), soigneurId))) return;
        const medic = { ...garanti(get().medic, soigneurId, 'infirmerie du soigneur'), soigneurId };
        set({ medic, pendingHeal: { ...soinDeLActe({ ...get(), medic }, ph.mode), bandagesDe: ph.bandagesDe } });
      },
    },
    incantation: {
      /** Refusé par `refusDuChoixCritique`, que la fenêtre lit aussi. Le budget de Surincantation en dépend
       *  (`castOvercastBudget`) : l'allocation retombe (`overcastReset`). */
      effetCritique: (choice) => {
        if (refuseSi(get, set, (s) => refusDuChoixCritique(s, choice))) return;
        const pc = garanti(get().pendingCast, 'pendingCast', 'Incantation Critique');
        const inchange = pc.critChoice === choice;
        set({ pendingCast: { ...pc, critChoice: choice, ...(inchange ? {} : overcastReset()) } });
      },
      /** Refusé par `refusDeLaForme`, que la fenêtre lit aussi. */
      formeConjuree: (arme) => {
        if (refuseSi(get, set, (s) => refusDeLaForme(s, arme))) return;
        const pc = garanti(get().pendingCast, 'pendingCast', 'forme d’arme invoquée');
        const lanceur = garanti(actorIn(get(), pc.casterId), pc.casterId, 'forme d’arme invoquée');
        set({ pendingCast: { ...pc, conjureForm: garanti(conjureFormOptions(lanceur, get().catalogue).find((f) => f.weapon === arme), arme, 'forme d’arme invoquée') } });
      },
      choixDeCibles: (id) => {
        if (refuseSi(get, set, (s) => refusDuChoixDeCibles(s, id))) return;
        const pc = garanti(get().pendingCast, 'pendingCast', 'choix des cibles du sort');
        set({ pendingCast: { ...pc, choixDeCibles: id } });
      },
      effetAuChoix: (oui) => {
        const pc = get().pendingCast;
        if (pc) set({ pendingCast: { ...pc, effetAuChoix: oui } });
      },
      directionDePoussee: (cap) => {
        if (refuseSi(get, set, (s) => refusDuCapDePoussee(s, cap)) || !estCapDePoussee(cap)) return;
        const pc = garanti(get().pendingCast, 'pendingCast', 'cap de la poussée');
        set({ pendingCast: { ...pc, directionDePoussee: cap } });
      },
      discret: (discreet) => {
        const pc = get().pendingCast;
        if (pc) set({ pendingCast: { ...pc, discreet } });
      },
      jetsDeTable: (n) => {
        const pc = get().pendingCast;
        if (!pc || !pc.result?.cast) return;
        const max = pc.overcast?.duration ?? 0;
        set({ pendingCast: { ...pc, chosenTableRolls: Math.max(0, Math.min(n, max)) } });
      },
      surincantationPortee: surincantation('range'),
      surincantationZone: surincantation('zone'),
      surincantationDuree: surincantation('duration'),
      surincantationCibles: surincantation('targets'),
      surincantationDegats: surincantation('damage'),
      /** Les cibles ÉLIGIBLES (portée surincantée comprise, éveillées, LDB 47), dans la capacité SOURCE-AWARE : pas ×
       *  cible initiale (×initial arcane/miracle) ; pas × 1 (bénédiction). Une liste hors de ces bornes est refusée. */
      ciblesSupplementaires: (ids) => {
        const pc = get().pendingCast;
        if (!pc || !pc.result?.cast) return;
        const pool = acteursEnJeu(get());
        const caster = actorIn(get(), pc.casterId);
        const spell = entreeDe('spells', pc.spellId, get().catalogue);
        if (!caster || !spell) return;
        const eligibles = new Set(overcastTargetCandidates(get().scene, pool, caster, pc.targetId, spell, overcastSourceOf(spell), pc.overcast?.range ?? 0, spellSightOf(get), get().catalogue).map((c) => c.id));
        const cap = extraTargetCapacity(overcastSourceOf(spell), pc.overcast?.targets ?? 0, spellTargetCount(spell, caster, get().catalogue), get().catalogue);
        const refus = ids.length > cap ? t('cast.refus.ciblesAuDela', { cap })
          : new Set(ids).size < ids.length ? t('cast.refus.cibleRepetee')
            : ids.some((id) => id === pc.targetId || !eligibles.has(id)) ? t('cast.refus.cibleIneligible') : null;
        if (refus) return void refuserGeste(get, set, refus);
        set({ pendingCast: { ...pc, extraTargetIds: [...ids] } });
      },
      /** La carte prend la main : la désignation des cibles (en combat seulement, hors combat la fenêtre les nomme), la
       *  pose de la zone, refusée par `refusDeLaPose` ; `null` rend la main à la fenêtre. */
      carte: (tenue) => {
        const placant = !!get().pendingCast?.zone?.placing;
        if (tenue === 'zone' || (tenue === null && placant)) {
          if (refuseSi(get, set, (s) => refusDeLaPose(s, tenue === 'zone'))) return;
          const pc = garanti(get().pendingCast, 'pendingCast', 'pose de la zone');
          const zone = garanti(pc.zone, pc.spellId, 'pose de la zone');
          set({ pendingCast: { ...pc, zone: { ...zone, placing: tenue === 'zone' } } });
          return;
        }
        const pc = get().pendingCast;
        if (!pc || !pc.result?.cast || !get().battle) return;
        set({ pendingCast: { ...pc, pickingTargets: tenue === 'cibles' } });
      },
    },
    cascade: {
      /** L'abandon est DEMANDÉ (`abandonSequence`), et la manche se clôt par les gestes du joueur (« Suivant »,
       *  « Terminer ») jusqu'à la clôture, qui le joue, ou jusqu'à une étape due, que le joueur joue avant. Une manche
       *  sans jet posé se ferme d'emblée. */
      abandon: () => {
        abandonSequence(get, set);
        for (let pas = pasVersLAbandon(get); pas; pas = pasVersLAbandon(get)) {
          if (pas === 'terminer') terminerLaCascade(get, set);
          else validerLEtape(get, set);
        }
      },
      choix: (cle, pid) => setCascadeChoice(get, set, garanti(pid, 'cascade', 'étape du choix'), cle),
      quantite: (n, pid) => setCascadeAmount(get, set, garanti(pid, 'cascade', 'étape de la quantité'), n),
      participants: (ids, pid) => poserLesParticipants(get, set, ids, garanti(pid, 'cascade', 'étape du Test de groupe')),
    },
    /** Sans rangée, « contrer seul » ou la valeur dite pour chaque rangée encore vierge de CE siège (le drive
     *  d'auto-cadence, `FENETRE_DU_JET`) ; les rangées TÉMOIN sont déjà déclarées à l'ouverture
     *  (`autoDeclareWitnessRows`). */
    contreSort: {
      declaration: (choice, pid) => {
        if (pid !== undefined) { declarerLaRangee(pid, choice); return; }
        for (const id of rangeesAReglerIci(get(), declarationDuReglageNomme('contreSort', 'declaration'))) declarerLaRangee(id, choice);
      },
    },
    desengagement: {
      // CRB 035 l.49
      acrobaties: (parAcrobaties) => {
        const pd = get().pendingDisengage;
        if (!pd) return;
        const { parAcrobaties: _avant, ...reste } = pd;
        set({ pendingDisengage: parAcrobaties ? { ...reste, parAcrobaties: true } : reste });
      },
      // LDB 15 l.47 ; CRB 035 l.47
      sacrifier: () => {
        const { battle, scene, pendingDisengage: pd } = get();
        if (!battle || !scene || !pd) return;
        const mover = garanti(inBattleId(battle, pd.moverId), pd.moverId, 'désengagé');
        sacrifierLAvantagePourPartir(get, mover); // LDB 15 l.47
        // L'hôte `desengagement` se clôt par la sortie d'hôte (#4255) : l'issue est sa suite.
        sortirDeLHote(get, set, { pendingDisengage: null }, () => {
          const b = get().battle!;
          const geom = mountOf(b, mover) ?? mover;
          set({
            battle: {
              ...b,
              action: null, // LDB 15 l.47
              reachable: moveReachFor(geom, scene, mover.pos!, mountMovement(b, mover, sceneMetresPerTile(scene)), moveEnv(b, geom, get().catalogue), get().catalogue),
              log: [...b.log, evDAction('fuite', 'desengagement', ligneDeTexte(t('cs.disengageSacrifice', { name: nomDe(mover) })), mover.id)],
            },
          });
          bus.emit(EVT.SCENE_DIRTY);
        });
      },
      // ── « Fuir » (LDB 15 l.59-68) : OUVRE le flux MULTI `flee` — un slot par acteur (coup dans le dos
      //    du FRAPPEUR, Test de la fiche `fuite` du FUYARD). Aucun jet ni aucune conséquence ici : `jetValider('fuite')`
      //    applique tout. La modale s'ouvre dès qu'UN des deux acteurs est JOUÉ (symétrie). ──
      fuir: () => {
        const { battle, pendingDisengage: pd } = get();
        if (!battle || !pd) return;
        const mover = garanti(inBattleId(battle, pd.moverId), pd.moverId, 'fuyard');
        const foe = garanti(inBattleId(battle, pd.foeId), pd.foeId, 'adversaire de la Fuite');
        if (isActionLocked(mover, get().catalogue)) lacherLeBouclierDuBinome(get, set, mover); // fuite forcée : ZI 13 l.193
        campGain(get, foe, 1, 'fuiteAdverse'); // LDB 15 l.63
        foe.gainedAdvThisRound = true;
        for (const f of adversairesEngages({ active: mover, battle })) if (campGain(get, f, 1, 'fuiteAdversesEngages')) f.gainedAdvThisRound = true; // CRB 035 l.57
        if (regleDElanJoue('fuiteDuCRB', get().catalogue)) {
          const engages = adversairesEngages({ active: mover, battle }).map((f) => f.id);
          sortirDeLHote(get, set, { pendingDisengage: null }, () => {
            journaliser(get, set, [], 'fuite', { extra: [evDuGesteDeLEntite('fuite', { kind: 'regle', id: 'fuite' }, { id: mover.id, nom: nomDe(mover) })] });
            poursuivreLaFuite(get, set, { moverId: mover.id, foeId: foe.id, frappeurs: engages, brises: engages.length }); // CRB 035 l.57
          });
          return;
        }
        if (!regleDElanJoue('fuiteDuLDB', get().catalogue)) return;
        // `interactive` = le slot est-il JOUÉ (héros du groupe, quel que soit le SIÈGE qui le possède) —
        // jamais `pilotedByHuman` (évalué chez l'hôte, il dégraderait le héros d'un autre siège en témoin).
        // Même prédicat que les autres multis (`openCrewTestPending` : `partyIds.has`).
        const partyIds = new Set(get().party.map((h) => h.id));
        const played = (c: Combatant) => partyIds.has(c.id);
        const cascade = get().pendingCascade;
        const cur = cascade?.participants[cascade.cursor];
        // Deux acteurs JOUÉS (potentiellement de deux SIÈGES) sur la même fenêtre → étape de GROUPE :
        // l'arbitre coop met l'owner à '*' et chacun influence SON slot (calque `forceDoor`). La bascule
        // REMINTE l'étape hôte au lieu de la muter — `hostStep` est le seul mint qui expose `groupOwner`
        // (#1262 B6), et il revérifie au passage que `pendingDisengage`, la donnée que la fenêtre rend,
        // est toujours posé. Une étape hôte ne porte que sa déclaration : la situation vit dans le pending.
        const partagee = cascade && cur?.jet === 'desengagement' && played(foe) && played(mover)
          ? hostStep(get, {
            id: cur.id, kind: cur.kind, jet: 'desengagement', actorId: cur.actorId ?? mover.id, groupOwner: true,
            ...(cur.label ? { label: cur.label } : {}),
            ...(cur.icon ? { icon: cur.icon } : {}),
            ...(cur.stake ? { stake: cur.stake } : {}),
            ...(cur.meta ? { meta: cur.meta } : {}),
          })
          : undefined;
        set({
          battle: { ...battle },
          pendingDisengage: {
            ...pd,
            phase: 'fuir',
            fuir: {
              participants: [
                { id: foe.id, kind: 'backstab', interactive: played(foe), result: null },
                { id: mover.id, kind: 'touche', interactive: played(mover), test: testDeRegle('fuite', 'touche-en-fuyant', get().catalogue), jet: null },
              ],
            },
          },
          ...(cascade && partagee
            ? { pendingCascade: { ...cascade, participants: cascade.participants.map((s, i) => (i === cascade.cursor ? partagee : s)) } }
            : {}),
        });
        bus.emit(EVT.SCENE_DIRTY);
        // Rangée TÉMOIN auto-roulée à l'ouverture (comme les témoins d'`openCrewTestPending`) : le coup dans le dos d'un
        // frappeur non joué est résolu tout de suite ; celui d'un héros l'attend (il porte son cycle).
        if (!played(foe)) get().jetLancer('fuite', foe.id);
        // Aucune modale affichable (aucun des deux acteurs JOUÉ, combat fini, Destin en attente) →
        // résolution HEADLESS par LE MÊME flux (jamais un chemin de calcul parallèle). MÊME prédicat que
        // les rangées ci-dessus (`played`) — une fenêtre se joue exactement quand une rangée est
        // `interactive` ; jamais `pilotedByHuman`, pour la raison dite plus haut.
        const st = get();
        if (played(mover) || played(foe)) {
          if (!st.battle?.over && !st.pendingFateSave) return;
        }
        const pdOpen = get().pendingDisengage;
        if (!pdOpen?.fuir) return;
        if (!fleeBackstab(pdOpen)?.result) get().jetLancer('fuite', foe.id);
        const pdRolled = get().pendingDisengage;
        if (pdRolled && fleeToucheDu(pdRolled) && !fleeTouche(pdRolled)?.jet) get().jetLancer('fuite', mover.id);
        tracerLaFuite(get, set, mover, foe, { dos: true, touche: true });
        get().jetValider('fuite');
      },
    },
    auContact: {
      // Le vainqueur HÉROS tranche : « au contact » pose l'état, « combat normal » le retire.
      issue: (mode) => {
        const { battle, pendingAuContact: pd } = get();
        if (!battle || !pd) return;
        const mover = inBattleId(battle, pd.moverId);
        const foe = inBattleId(battle, pd.foeId);
        if (!mover || !foe) return set({ pendingAuContact: null });
        applyAuContact(get, set, mover, foe, mode);
      },
    },
    empoignade: {
      // « Briser l'Empoignade » (l.161) : gratuit (via le Mouvement), réservé à un Avantage SUPÉRIEUR, AVANT
      // tout jet. Libère les deux + retire l'*Empêtré* lié de l'acteur. NE consomme PAS l'Action.
      briser: () => {
        const { battle, pendingGrapple: pd } = get();
        if (!battle || !pd) return;
        const actor = inBattleId(battle, pd.actorId);
        const foe = inBattleId(battle, pd.foeId);
        if (!actor || !foe) return set({ pendingGrapple: null });
        clearGrapple(actor, foe);
        const sortie: Applique = [];
        removeCondition(actor, COND.empetre, stacks(actor, COND.empetre, get().catalogue), sortie, get().catalogue); // l'acteur se libère de l'*Empêtré* de l'Empoignade
        const log = [...battle.log, ev('esquive', ligneDeTexte(t('cs.grappleBreak', { name: nomDe(actor), foe: nomDe(foe) })), actor.id, foe.id), ...evLines(sortie, 'etat', actor.id)];
        set({ pendingGrapple: null, battle: { ...battle, log } }); // gratuit : pas d'`acted`
        bus.emit(EVT.SCENE_DIRTY);
      },
      // Le vainqueur tranche : Dégâts (BF+DR, PA ignorés) / Empêtrer l'adversaire / Se libérer (LDB 14 l.161).
      issue: (mode) => {
        const { battle, pendingGrapple: pd } = get();
        if (!battle || !pd) return;
        const actor = inBattleId(battle, pd.actorId);
        const foe = inBattleId(battle, pd.foeId);
        if (!actor || !foe || !pd.def || !pd.atk) return set({ pendingGrapple: null });
        const dr = Math.max(0, resolveOpposed(pd.def, pd.atk).netSL); // DR net du Test gagné
        applyGrapple(get, set, actor, foe, mode, dr, pd.def.roll);
      },
    },
    battement: {
      /** Re-ouvre sur l'adversaire choisi. */
      adversaire: (foeId) => {
        const { battle, pendingBattement: pb } = get();
        if (!battle || !pb) return;
        const active = inBattleId(battle, pb.attackerId);
        const foe = adversairesDuBattement(get()).find((c) => c.id === foeId);
        if (!active || !foe) return;
        startBattement(get, set, active, foe);
      },
    },
    distraire: {
      /** Re-fige le jet de l'adversaire choisi. */
      adversaire: (foeId) => {
        const { battle, pendingDistraire: pd } = get();
        if (!battle || !pd) return;
        const mover = inBattleId(battle, pd.moverId);
        const foe = adversairesADistraire(get()).find((c) => c.id === foeId);
        if (!mover || !foe) return;
        startDistraire(get, set, mover, foe, pd.test);
      },
      // CRB 021 l.199
      test: (cle) => {
        const { battle, pendingDistraire: pd } = get();
        const mover = pd && battle ? inBattleId(battle, pd.moverId) : undefined;
        const test = mover && testsDuDistraire(mover, get().catalogue).find((r) => refKey(r.id, r.spec) === cle);
        if (pd && test && !pd.atk) set({ pendingDistraire: { ...pd, test: structuredClone(test) } }); // #2097
      },
    },
    manoeuvre: {
      avantage: (n) => {
        const { battle, pendingManeuver: pm } = get();
        if (!battle || !pm) return;
        const attacker = inBattleId(battle, pm.attackerId);
        if (!attacker) return;
        const clamped = Math.max(1, Math.min(n, spendableAdvantage(battle, attacker))); // 1..Avantage (LDB 85 l.290)
        set({ pendingManeuver: { ...pm, avantageSpent: clamped } });
      },
    },
    manoeuvreDuNavire: {
      virage: (steps) => {
        const p = get().pendingShipManeuver;
        if (p && viragesAdmis(get().scene, p.shipId, get().catalogue).includes(steps)) set({ pendingShipManeuver: { ...p, turnSteps: steps } });
      },
    },
    chansonDeMarin: {
      chanson: (shantyId) => {
        const p = get().pendingShanty;
        if (p && chansonsDuChanteur(get()).includes(shantyId)) set({ pendingShanty: { ...p, shantyId } });
      },
    },
  };
}

/** Les sorties des fenêtres du combat : le bilan de la cascade, le choix de monture, le placeur du pilonnage. */
export function sortiesDuCombat(get: Get, set: Set) {
  return {
    cascade: () => terminerLaCascade(get, set),
    cibleDeMonture: () => set({ pendingMountTarget: null }),
    /** REFERME le placeur de case du pilonnage SANS tirer : le pending tombe et l'option « Servir … »
     *  se désarme (l'attaque redevient celle de l'Arme) — l'état exact que laisse un re-clic sur la
     *  case d'attaque (`armerLAttaque`). Sortie de l'interlude `poseDeLaZone` quand la zone en cours
     *  vient du siège (`placingZoneOf` source `siege`), et point de fermeture unique de `poserLePointDImpact`.
     *  Aucun coût : rien n'a été jeté. */
    viseeDeSiege: () => set((s) => ({ pendingSiegeAim: null, ...(s.battle && { battle: { ...s.battle, selectedAttack: undefined, preview: null } }) })),
    /** Fin du balayage : la restitution que la chaîne portait, fermée avec l'offre de frappe suivante (`fermerLEnchainement`). */
    frappeMortelle: () => {
      const { battle, pendingCleave: pc } = get();
      fermerLEnchainement(get, set, { pendingCleave: null, ...(battle && pc?.restitution ? { battle: { ...battle, acted: pc.restitution.prevActed } } : {}) });
    },
    /** Renoncer à la 2ᵉ frappe : pas de 2ᵉ attaque, pas d'Avantage. LDB 10 l.767-773 */
    secondeFrappe: () => fermerLEnchainement(get, set, { pendingDualStrike: null }),
  } satisfies Partial<SortiesDeFenetre>;
}

/** La validation de la pause de début de Round : le Round se lance (`lancerLeRound`). */
export function validationsDuCombat(get: Get, set: Set) {
  return { debutDuRound: () => lancerLeRound(get, set) } satisfies Partial<ValidationsDeFenetre>;
}

/** Les clôtures des flux du combat (`CloturesDuJet`) : `jetValider` les joue, tant que le flux les ouvre. */
export function cloturesDuCombat(get: Get, set: Set) {
  return {
    // Valider l'étape courante de la cascade, quelle que soit son interaction.
    cascade: () => validerLEtape(get, set),
    // Maladresse (LDB 14) : les Oups ! tirés sur l'étape COURANTE (`step.maladresse`) s'appliquent.
    maladresse: () => {
      const step = maladresseCourante(get().pendingCascade);
      if (!step) return;
      const oups = garanti(step.maladresse.result, step.actorId, 'tirage des Oups !');
      const c = step.actorId ? porteurParId(get(), step.actorId) : undefined;
      // La queue du coup dont cette Maladresse est un temps d'après-coup (#1508 T3b-4) : elle reprend
      // une fois la Maladresse appliquée — ou voyage avec le dé de casse qui la diffère.
      const coup = step.maladresse.coup;
      if (!c) journaliser(get, set, [ligneDeTexte(t('cascade.cibleDisparue', { label: step.maladresse.weapon.label }))], 'information');
      // Une casse d'arme peut partir à la porte (#1508 T3b-4) : la Maladresse n'est alors PAS appliquée,
      // son dé l'appliquera. L'étape de casse s'APPEND DERRIÈRE cette étape (`cascade.pushStep`), donc
      // le curseur y ARRIVE — la suite de ce verbe est le curseur, jamais une application.
      const issue = c ? applyOups(get, set, c, step.maladresse.weapon, oups, new Map(), coup) : undefined;
      const differee = issue === MAIN_RENDUE;
      const suite = get().pendingCascade;
      // Fail-fast : une casse différée sans étape derrière elle ferait FERMER la cascade au curseur
      // (`advanceCascade`, curseur au bout) — le dé en vol serait perdu avec sa Maladresse.
      if (differee && (suite ? suite.participants.length - (suite.cursor + 1) : 0) <= 0) {
        throw new Error('#1508 — casse d’arme différée sans étape derrière la Maladresse : le curseur fermerait la cascade sur un dé jamais servi.');
      }
      // L'après-coup qui tient la main a poussé ses étapes DERRIÈRE celle-ci : la suite est le curseur.
      if (!differee && coup) jouerFlowEntier(jouerLApresCoup(get, set, coup) ? MAIN_RENDUE : undefined);
      // La Maladresse est l'étape COURANTE de la cascade combat → enchaîner le curseur (sa clôture reprend l'IA).
      validerLEtape(get, set);
    },
    // LDB 15 l.49
    desengagement: () => {
      const { battle, scene, pendingDisengage: pd } = get();
      if (!battle || !scene || !pd) return;
      const mover = garanti(inBattleId(battle, pd.moverId), pd.moverId, 'désengagé');
      const foe = garanti(inBattleId(battle, pd.foeId), pd.foeId, 'adversaire du Désengagement');
      // L'hôte `desengagement` se clôt par la sortie d'hôte (#4255) : l'issue de l'Esquive est sa suite.
      sortirDeLHote(get, set, { pendingDisengage: null }, () => {
        const b = markActed(get, set); // le Test d'Esquive EST l'Action : scellé AVANT la copie du journal
        const log = [...b.log];
        if (pd.atk && pd.result && testDeCorpsACorpsRate(pd.atk.success, issueDOppose(pd.result, 'adverse'))) log.push(...perdreToutLElan(foe, 'meleeRate', get().catalogue)); // CRB 037 l.17
        if (pd.result === 'reussite') {
          campGain(get, mover, 1, 'desengagementReussi'); // LDB 15 l.49
          mover.gainedAdvThisRound = true;
          // LDB 15 l.49
          const foes = (mover.engagedWith ?? [])
            .map((id) => inBattleId(b, id))
            .filter((c): c is Combatant => !!c);
          for (const f of foes) disengageFrom(mover, f);
          log.push(evDAction('fuite', 'desengagement', ligneDeTexte(t('cs.disengageDodge', { name: nomDe(mover) })), mover.id, foe.id));
          const geom = mountOf(b, mover) ?? mover;
          set({
            battle: { ...b, action: null, reachable: moveReachFor(geom, scene, mover.pos!, mountMovement(b, mover, sceneMetresPerTile(scene)), moveEnv(b, geom, get().catalogue), get().catalogue), log },
          });
        } else if (pd.result === 'egalite') {
          // LDB 12 l.160 ; LDB 15 l.49
          log.push(evDAction('fuite', 'desengagement', ligneDeTexte(t('cs.disengageNeutral', { name: nomDe(mover) })), mover.id, foe.id));
          set({ battle: { ...b, action: null, reachable: new Map(), log } });
        } else {
          campGain(get, foe, 1, 'desengagementAdverseRate'); // LDB 15 l.49
          foe.gainedAdvThisRound = true;
          for (const f of adversairesEngages({ active: mover, battle: b })) if (campGain(get, f, 1, 'desengagementAdversesRate')) f.gainedAdvThisRound = true; // CRB 035 l.51
          log.push(evDAction('fuite', 'desengagement', ligneDeTexte(t('cs.disengageFail', { name: nomDe(mover), foe: nomDe(foe) })), mover.id, foe.id));
          set({ battle: { ...b, action: null, reachable: new Map(), log } });
        }
        bus.emit(EVT.SCENE_DIRTY);
      });
    },
    // ── « Fuir » — « Appliquer » : applique le coup dans le dos par l'applicateur CANONIQUE d'attaque
    //    (Coup Critique sur double LDB 13 l.183, Blessure critique + À Terre au dépassement LDB 13 l.161,
    //    Avantage, Frappe Mortelle), PUIS la fuite elle-même (`completeFlee` : États Brisés du Test `fuite` raté
    //    l.66 + libération des Engagements + budget de Course l.68). ──
    fuite: () => {
      const { battle, scene, pendingDisengage: pd } = get();
      if (!battle || !scene || !pd?.fuir) return;
      const mover = garanti(inBattleId(battle, pd.moverId), pd.moverId, 'fuyard');
      const foe = garanti(inBattleId(battle, pd.foeId), pd.foeId, 'adversaire de la Fuite');
      const res = garanti(fleeBackstab(pd)?.result, pd.moverId, 'coup dans le dos de la Fuite');
      const toucheSlot = fleeTouche(pd);
      if (fleeToucheDu(pd) && !toucheSlot?.jet) {
        get().jetLancer('fuite', mover.id); // fuyard non joué : sa rangée témoin se résout par le flux, puis on applique
        tracerLaFuite(get, set, mover, foe, { dos: false, touche: true });
        return get().jetValider('fuite');
      }
      // L'hôte `desengagement` se clôt par la sortie d'hôte (#4255) : la modale se ferme AVANT l'application, qui
      // est sa suite (une conséquence peut ouvrir la sienne).
      sortirDeLHote(get, set, { pendingDisengage: null }, () => {
        const b = get().battle!;
        set({ battle: { ...b, log: [...b.log, evDAction('fuite', 'desengagement', ligneDeTexte(t('cs.fleeBackstab', { name: nomDe(mover), foe: nomDe(foe) })), mover.id, foe.id)] } });
        // Attaque GRATUITE (elle ne consomme pas l'Action du fuyard, dont c'est le tour) : l'Action rendue
        // est la SUITE du coup, jouée par son après-coup — à la reprise quand le coup est suspendu.
        // Enchaînement déclaré par le conducteur du frappeur, partition de `aiDriven` (`applyTalentFreeAttack`).
        const enchainement: EnchainementDuCoup = aiDriven(get(), foe) ? { mode: 'auto' } : { mode: 'heros', wasChain: false };
        const suspended = applyAttackResult(get, set, foe, mover, backstabWeapon(foe, get().catalogue), res,
          { suite: { restitution: { prevActed: battle.acted }, manoeuvre: { kind: 'dos' }, enchainement } });
        const jet = toucheSlot?.jet;
        const broken = jet && !jet.success ? 1 + Math.max(0, -jet.sl) : 0; // échec → 1 + DR négatif (LDB 15 l.66)
        if (suspended) {
          // Le coup gratuit n'est PAS résolu : `applyAttackResult` a EMPILÉ une étape qui tient la main (Déviation
          // Critique du fuyard, Test ou choix poussé par la touche, qui porte l'après-coup). La fuite (Brisé + Course)
          // attend SA résolution, dans la même fenêtre, via l'étape de reprise `mouvementDeFuite` (LDB 15 l.68 :
          // « une fois que ce coup gratuit est résolu… »).
          pushDisplay(set, { id: `flee-move-${mover.id}`, kind: 'mouvementDeFuite', actorId: mover.id, icon: 'melee/fuir', label: t('step.fuite'),
            outcome: recapDe([
              ligneDeTexte(t('cs.fuiteReprise', { name: nomDe(mover), foe: nomDe(foe) })),
              ...(broken > 0 ? [ligneDeTexte(t('cs.panic', { name: nomDe(mover), broken }))] : []),
            ]),
            fuite: { moverId: mover.id, foeId: foe.id, broken } });
          return;
        }
        completeFlee(get, set, mover.id, foe.id, broken);
      });
    },
    // Cycle Chance/+1 DR/Pacte/Résilience (spec `auContact`) : foe (atk) figé, seul le jet du mover se (re)joue.
    // « Appliquer » : le Test opposé EST l'Action. Le mover (héros) gagne → IL choisit (phase 'choix') ;
    // le foe gagne → l'IA tranche par heuristique (arme la plus courte = au contact) ; égalité → statu quo.
    auContact: () => {
      const { battle, pendingAuContact: pd } = get();
      if (!battle || !pd) return;
      const mover = inBattleId(battle, pd.moverId);
      const foe = inBattleId(battle, pd.foeId);
      if (!mover || !foe) return set({ pendingAuContact: null });
      const pertes: CombatEvent[] = [];
      if (pd.result === 'reussite' || pd.result === 'echec') {
        const [gagnant, perdant] = pd.result === 'reussite' ? [mover, foe] : [foe, mover];
        if (campGain(get, gagnant, 1, 'opposeDeMeleeGagne')) gagnant.gainedAdvThisRound = true; // LDB 14 l.208 ; CRB 037 l.11
        if (!groupAdvantage()) pertes.push(...perdreToutLElan(perdant, 'opposeDeMeleePerdu', get().catalogue)); // LDB 14 l.219 ; AA 11 l.42-44
      }
      if (pd.result) {
        for (const [c, jet, camp] of [[mover, pd.def, 'initiateur'], [foe, pd.atk, 'adverse']] as const) {
          if (jet && testDeCorpsACorpsRate(jet.success, issueDOppose(pd.result, camp))) pertes.push(...perdreToutLElan(c, 'meleeRate', get().catalogue)); // CRB 037 l.17
        }
      }
      journaliser(get, set, [], 'information', { extra: pertes });
      if (pd.result === 'reussite') return set({ pendingAuContact: { ...pd, phase: 'choix' }, battle: { ...get().battle! } }); // le héros tranche
      if (pd.result === 'egalite') return applyAuContact(get, set, mover, foe, null); // statu quo, Action consommée
      // Le foe (IA) l'emporte → au contact si SON arme est plus COURTE (il neutralise l'allonge adverse).
      // Sans arme de mêlée, il frappe à Mains nues (« Personnelle », LDB 62 l.28/l.158) ; deux longueurs
      // comparables sont requises pour conclure (l.172), sinon statu quo.
      const fr = meleeReachRank(foe.weapons.find((w) => w.type === 'melee'));
      const mr = meleeReachRank(mover.weapons.find((w) => w.type === 'melee'));
      applyAuContact(get, set, mover, foe, fr != null && mr != null && fr < mr ? 'contact' : 'normal');
    },
    // Cycle Chance/+1 DR/Pacte/Résilience (spec `grapple`) : foe (atk) figé, seul le jet de l'acteur se (re)joue.
    // « Appliquer » : le Test opposé est payé (`payerLEmpoignade`). Succès → l'acteur choisit (phase 'options') ; échec →
    // l'Avantage du foe (LDB 14 l.208) ; égalité → statu quo.
    empoignade: () => {
      const { battle, pendingGrapple: pd } = get();
      if (!battle || !pd) return;
      const actor = inBattleId(battle, pd.actorId);
      const foe = inBattleId(battle, pd.foeId);
      if (!actor || !foe) return set({ pendingGrapple: null });
      if (pd.result === 'reussite') return set({ pendingGrapple: { ...pd, phase: 'options' }, battle: { ...payerLEmpoignade(get, set, actor, foe, pd), action: null } }); // l'acteur tranche ; prix payé
      if (pd.result === 'echec') campGain(get, foe, 1, 'empoignadeGagnee'); // LDB 14 l.208
      const key = pd.result === 'echec' ? 'cs.grappleLose' : 'cs.grappleTie';
      const b = payerLEmpoignade(get, set, actor, foe, pd); // scellé AVANT la copie du journal (le déclencheur y pousse ses lignes)
      const log = [...b.log, ev('attaque', ligneDeTexte(t(key, { name: nomDe(actor), foe: nomDe(foe) })), actor.id, foe.id)];
      set({ pendingGrapple: null, battle: { ...b, action: null, log } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // Cycle Lancer/Chance/+1 DR/Pacte/Résilience (spec `battement`) : jet de CC de l'attaquant, non opposé.
    // « Appliquer » : `resolveBattement` retire l'Avantage adverse (LDB 10 l.103) ; consomme l'Action.
    battement: () => {
      const { battle, pendingBattement: pb } = get();
      if (!battle || !pb) return;
      const lance = garanti(pb.result, pb.attackerId, 'jet du Battement');
      const attacker = inBattleId(battle, pb.attackerId);
      const foe = inBattleId(battle, pb.foeId);
      set({ pendingBattement: null });
      if (!attacker || !foe) return;
      const line = resolveBattement(get, attacker, foe, lance); // MUTE le foe (et la réserve du camp)
      set({ battle: { ...markActed(get, set), action: null, log: [...get().battle!.log, evDAction('attaque', 'battement', line, attacker.id, foe.id)] } });
      bus.emit(EVT.SCENE_DIRTY);
      checkBattleOver(get, set);
    },
    // LDB 10 l.364 ; CRB 021 l.199
    distraire: () => {
      const { battle, pendingDistraire: pd } = get();
      if (!battle || !pd) return;
      const lance = garanti(pd.atk, pd.moverId, 'jet de Distraire');
      const mover = inBattleId(battle, pd.moverId);
      const foe = inBattleId(battle, pd.foeId);
      set({ pendingDistraire: null });
      if (!mover || !foe) return;
      const { ligne, sortie } = resolveDistraire(get, set, mover, foe, lance, pd.defRoll);
      set({ battle: { ...get().battle!, action: null, movementUsed: mountMovement(get().battle!, mover, sceneMetresPerTile(get().scene)), reachable: new Map(), log: [...get().battle!.log, evDAction('attaque', 'distraire', ligne, mover.id, foe.id), ...evLines(sortie, 'information', foe.id)] } });
      bus.emit(EVT.SCENE_DIRTY);
      checkBattleOver(get, set);
    },
    // ── Manœuvre de créature par modale (Souffle/Vomi/Langue/Regard/Étreinte — LDB 85) : le jet de
    //    l'ATTAQUANT passe par FLOWS.manoeuvre (Lancer/Chance/Pacte/Résilience) ; « Appliquer » roule les
    //    défenseurs et résout l'opposition au feed via le RÉSOLVEUR GÉNÉRIQUE `resolveManeuver`. ──
    manoeuvre: () => {
      const { battle, pendingManeuver: pm } = get();
      if (!battle || !pm) return;
      const attacker = inBattleId(battle, pm.attackerId);
      set({ pendingManeuver: null });
      if (!attacker) return;
      const a = attaqueDeCle(attacker.traits ?? [], pm.attaque, get().catalogue);
      if (!a) return;
      const prevActed = battle.acted;
      // RÉSOLVEUR GÉNÉRIQUE unique : dépense `avantageSpent`, choisit la/les cible(s) (clic = `targetId`),
      // roule les défenseurs, applique les effets AUTHORÉS de la `ManeuverDef`. Étreinte/Regard = Action.
      const chosen = pm.targetId ? inBattleId(battle, pm.targetId) : undefined;
      resolveManeuver(get, set, attacker, a.def, a.indice, pm.result, pm.avantageSpent, chosen);
      // Manœuvre GRATUITE de zone (Souffle/Vomi/Langue/Regard) : 1/tour aussi (RAW « une Attaque gratuite ») —
      // même compteur partagé. (Étreinte/Regard à l'Action ne comptent pas — gérées par `acted` ci-dessous.)
      if (a.trigger === 'free') {
        const atk = inBattleId(get().battle, pm.attackerId);
        if (atk) atk.freeAttacksThisTurn = { ...atk.freeAttacksThisTurn, [a.kind]: (atk.freeAttacksThisTurn?.[a.kind] ?? 0) + 1 };
      }
      const acted = a.trigger === 'action' ? true : prevActed; // Action consommée seulement par Étreinte/Regard
      set({ battle: { ...get().battle!, acted } });
      checkBattleOver(get, set);
    },
    course: () => {
      const { battle, scene, pendingRun: pr } = get();
      if (!battle || !scene || !pr || !pr.dest) return;
      const lance = garanti(pr.result, pr.combatantId, 'jet de la Course');
      const c = inBattleId(battle, pr.combatantId);
      set({ pendingRun: null });
      if (!c) return;
      // Combat monté : Course au Mouvement de la monture, empreinte/collisions de la monture (couple solidaire).
      const geom = mountOf(battle, c) ?? c;
      // Budget du Tour de Course (`budgetDuTourDeCourse`) ; portée depuis la case courante = budget moins le parcouru.
      const runBudget = budgetDuTourDeCourse(battle, c, lance.dr, sceneMetresPerTile(scene));
      const range = Math.max(0, runBudget - (battle.movementUsed ?? 0));
      const env = moveEnv(battle, geom, get().catalogue);
      // Le jet peut porter MOINS loin que la destination demandée : on suit le chemin et on s'arrête au
      // dernier point que le budget permet (« au max qu'il puisse faire »).
      const reach = moveReachFor(geom, scene, c.pos!, range, env, get().catalogue);
      const fallback = pr.path ? null : resolveMovement(get, pr.dest);
      const path = pr.path ?? (fallback?.status === 'possible' ? fallback.path : []);
      let stopIdx = -1;
      for (let i = path.length - 1; i >= 0; i--) {
        if (reach.has(`${path[i].x},${path[i].y}`)) { stopIdx = i; break; }
      }
      const stop = stopIdx >= 0 ? path[stopIdx] : null;
      if (!stop || (stop.x === c.pos!.x && stop.y === c.pos!.y)) {
        // Jet désastreux : aucun pas possible — l'Action est tout de même consommée (le Test a eu lieu).
        const b = markActed(get, set); // scellé AVANT la copie du journal (le déclencheur y pousse ses lignes)
        const log = [...b.log, evDAction('deplacement', 'course', ligneDeTexte(t('cs.runStumble', { name: nomDe(c) })), c.id)];
        set({ battle: { ...b, action: null, runBudget, reachable: new Map(), preview: null, log } });
        bus.emit(EVT.SCENE_DIRTY);
        return;
      }
      const sub = path.slice(0, stopIdx + 1);
      const cost = reach.get(`${stop.x},${stop.y}`) ?? sub.length;
      const fromPos = { ...c.pos! };
      placeCombatant(c, scene, stop, get().catalogue);
      if (geom !== c) placeCombatant(geom, scene, stop, get().catalogue); // la monture court sous le cavalier
      noteApproachMove(c, fromPos); // LDB 21 l.27 — la Course est une Action : `markActed` scelle l'événement plus bas
      displaceSmaller(get, geom);
      get().orienterSelonLeChemin(c.id, sub);
      if (geom !== c) get().orienterSelonLeChemin(geom.id, sub);
      bus.emit(EVT.ANIM_MOVE, { id: c.id, path: sub, allure: 'course' });
      if (geom !== c) bus.emit(EVT.ANIM_MOVE, { id: geom.id, path: sub, allure: 'course' });
      const short = stop.x !== pr.dest.x || stop.y !== pr.dest.y;
      // Budget du Tour = Marche + Course + DR (LDB 15 l.41), lu par `movementRemaining` ; le reliquat ne se
      // dépense en segments que si `canMove` l'admet (aucune Marche avant l'Action).
      const b = markActed(get, set); // scellé AVANT la copie du journal (le déclencheur y pousse ses lignes)
      const log = [...b.log, evDAction('deplacement', 'course', ligneDeTexte(t('cs.run', { name: nomDe(c), cost, short: short ? t('cs.fragRunShort') : '' })), c.id)];
      set({ battle: { ...b, action: null, runBudget, movementUsed: (battle.movementUsed ?? 0) + cost, reachable: new Map(), preview: null, log } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    manoeuvreDuNavire: () => {
      const { battle, pendingShipManeuver: p } = get();
      if (!battle || !p) return;
      const ship = inBattleId(battle, p.shipId);
      if (!ship) return;
      const total = maneuverCrewTotal(p.participants, p.essentialRoleId, p.moraleScore, p.undercrew, p.extraDR, get().catalogue); // Σ DR (essentiel ×2) + Moral + Manque de bras + sabotage
      const result = deriveManeuverFromCrew(ship, total, milieuDeLaCoque(ship, get().travelPlan, get().catalogue), get().catalogue); // virage si le Test d'équipage est réussi (MDG 14 l.13)
      set({ pendingShipManeuver: null, battle: { ...battle, log: [...battle.log, evDuGeste('deplacement', 'manoeuvre-du-navire', { id: ship.id, nom: nomDe(ship) })] } });
      applyShipManeuver(get, set, p.shipId, result, p.turnSteps); // vire (si succès) + avance ; logue ; Test de la réparation temporaire
      const bM = get().battle!;
      set({ battle: { ...markActed(get, set), action: null, preview: null, crewActed: withCrewActed(bM.crewActed, p.shipId, p.participants.map((x) => x.id)) } }); // un jet = une Action ; marins engagés ce Round
      bus.emit(EVT.SCENE_DIRTY);
    },
    tirDeBatterie: () => {
      const { battle, pendingShipBattery: p } = get();
      if (!battle || !p) return;
      const ship = inBattleId(battle, p.shipId);
      const target = inBattleId(battle, p.targetId);
      if (!ship || !target) { set({ pendingShipBattery: null }); return; }
      const dr = maneuverCrewTotal(p.participants, p.essentialRoleId, p.moraleScore, p.undercrew, p.extraDR, get().catalogue); // DR PARTAGÉ (Σ, essentiel ×2, + Moral, + Manque de bras, + sabotage)
      set({ pendingShipBattery: null });
      const suspendu = applyBatteryVolley(get, set, ship, target, p.side, dr, crewTestSuccess(dr, get().catalogue)); // corps de bordée PARTAGÉ — cf. tirerLaBordee
      const bB = get().battle!;
      set({ battle: { ...bB, action: null, preview: null, crewActed: withCrewActed(bB.crewActed, p.shipId, p.participants.map((x) => x.id)) } }); // Artilleurs engagés ce Round
      if (!suspendu) checkBattleOver(get, set);
      bus.emit(EVT.SCENE_DIRTY);
    },
    chansonDeMarin: () => {
      const { battle, pendingShanty: p } = get();
      if (!battle || !p || !p.shantyId) return;
      const lance = garanti(p.result, p.singerId, 'jet de la Chanson');
      const ship = inBattleId(battle, p.shipId);
      const singer = inBattleId(battle, p.singerId);
      set({ pendingShanty: null });
      if (!ship || !singer) return;
      let lignes: EntreeDuJournal[];
      if (lance.success) lignes = applyShantyToCrew(get, ship, singer, p.shantyId, lance.sl);
      else {
        ship.lastShantyQuart = quartIndex(get().gameTime); // la chanson a été chantée (30 s) — le quart est consommé, sans effet
        lignes = [ligneDeTexte(t('cs.shantyFail', { name: nomDe(singer) }))];
      }
      set({ battle: { ...get().battle! } });
      journaliser(get, set, lignes, 'information', { actorId: singer.id, entite: entiteDAction('chanson-de-marin') });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // ── Approche d'une source de Peur (LDB 21 l.27) : le Test `pendingApproach.test` qui DIFFÈRE le
    //    clic d'approche. Succès → fearGate 'passed' (approches libres ce Tour) + l'intention est relancée ;
    //    échec → fearGate 'failed' (aucune approche ce Tour). « Un jet = une modale ». ──
    approche: () => {
      const { battle, pendingApproach: pa } = get();
      if (!battle || !pa) return;
      const lance = garanti(pa.result, pa.combatantId, 'jet de l’Approche');
      const c = inBattleId(battle, pa.combatantId);
      const src = sourcePsyAuCombat(battle, pa.sourceId, get().catalogue);
      set({ pendingApproach: null });
      if (!c) return;
      const ok = lance.success;
      const nomDeLaSource = src.genre === 'objet' ? src.nom : garanti(nomEnVue(get(), pa.sourceId), pa.sourceId, 'source de l’Approche');
      const log = [...battle.log, ...evLines([ligneDeTexte(ok
        ? t('cs.courageYes', { name: nomDe(c), src: nomDeLaSource })
        : t('cs.courageNo', { name: nomDe(c), src: nomDeLaSource }))], 'peur', c.id, src.genre === 'combattant' ? src.ancre?.id : undefined, { kind: 'psychologie', id: PSY.peur })];
      set({ battle: { ...get().battle!, fearGate: ok ? 'passed' : 'failed', log } });
      if (ok) {
        // Relance le geste différé (le gate est 'passed') AVEC l'intention de son clic d'origine, que ce clic a dissoute.
        if (pa.intent.kind === 'tile') get().cliquerLaCaseDuCombat(pa.intent.pt, { confirm: true, intentionId: pa.intent.intentionId });
        else get().cliquerLeCombattant(pa.intent.id, { confirm: true, intentionId: pa.intent.intentionId });
      }
      bus.emit(EVT.SCENE_DIRTY);
    },
    // ── Bénédiction de Protection (LDB 41 l.142) : Test de FM Accessible (+20) qui DIFFÈRE la déclaration
    //    d'attaque sur une cible bénie. Succès → l'attaque est relancée (`wardCleared` saute ce gate) ;
    //    échec → l'attaque n'a pas lieu (rien n'est consommé). « Un jet = une modale ». ──
    protection: () => {
      const { battle, pendingWard: pw } = get();
      if (!battle || !pw) return;
      const lance = garanti(pw.result, pw.attackerId, 'jet de la Protection');
      const attacker = inBattleId(battle, pw.attackerId);
      const target = inBattleId(battle, pw.targetId);
      set({ pendingWard: null });
      if (!attacker || !target) return;
      const ok = lance.success;
      const log = [...battle.log, ev('information', ligneDeTexte(t(ok ? 'cs.shameOvercome' : 'cs.shameBlocked', { name: nomDe(attacker), foe: nomDe(target) })), attacker.id, target.id)];
      set({ battle: { ...get().battle!, log } });
      // Succès : relance la déclaration d'attaque (le gate est franchi pour CE clic via `wardCleared`).
      if (ok) get().cliquerLeCombattant(pw.targetId, { confirm: true, wardCleared: true, intentionId: pw.intentionId });
      bus.emit(EVT.SCENE_DIRTY);
    },
    rechargement: () => {
      const { battle, pendingReload: pr } = get();
      if (!battle || !pr) return;
      const sansTemoin = fenetreSansTemoin(get(), pr.actorId);
      set({ pendingReload: null });
      const porteur = inBattleId(battle, pr.actorId);
      if (!porteur) return;
      appliquerLaRecharge(get, set, pr, garanti(armeDuJetDeRecharge(pr, porteur), pr.weaponUid, 'arme rechargée'), sansTemoin);
      // Acteur PILOTÉ par l'IA (Auto-combat) : son tour était suspendu par la modale → reprise (comme cast/défense).
      const active = activeCombatant(get().battle!);
      if (active && aiDriven(get(), active)) resumeEnemyTurn(get, set);
    },
    // Main ensanglantée (AA 07 l.117) : « Appliquer » le Test de Dextérité PAR ACTION.
    mainEnsanglantee: () => {
      const { battle, pendingHandGate: pg } = get();
      if (!battle || !pg) return;
      const attacker = inBattleId(battle, pg.attackerId);
      set({ pendingHandGate: null });
      if (!attacker) return;
      if (!pg.success) {
        // Échec : l'objet glisse (`glisseDeLaMain`, main gatée). Comme le gate de Bénédiction (`attackWardGate`),
        // rien d'AUTRE n'est consommé — le joueur choisit une autre cible ou Action (mais l'arme est perdue).
        const { lignes, tient } = glisseDeLaMain(get, set, attacker, pg.hand);
        const b1 = get().battle!;
        set({ battle: { ...touchActors(get()).battle!, log: [...b1.log, ...evLines(lignes, 'attaque', attacker.id)] } });
        bus.emit(EVT.SCENE_DIRTY);
        if (!tient) {
          // 2ᵉ frappe « des deux armes » ratée : la 2ᵉ est renoncée (l'Action reste dépensée par la 1ʳᵉ frappe),
          // l'enchaînement se ferme avec son offre (calque `fenetreFermer('secondeFrappe')`).
          if (pg.pa.dualSecond) { fermerLEnchainement(get, set, { pendingDualStrike: null }); return; }
          // Héros PILOTÉ par l'IA (Auto-combat) : son tour était suspendu par la modale → reprise (calque jetValider('rechargement')).
          if (aiDriven(get(), attacker) && get().battle) resumeEnemyTurn(get, set);
          return;
        }
      }
      // Réussite, ou rien n'a glissé : l'Action déclarée s'ouvre TELLE QUELLE (`skipGate` pour ne pas re-tester). Une 2ᵉ
      // frappe « des deux armes » reprend sa résolution pré-figée (`frapperDeLaSeconde`) ; sinon la cascade d'attaque.
      if (pg.pa.dualSecond) frapperDeLaSeconde(get, set, pg.pa.targetId, true);
      else openAttackCascade(get, set, pg.pa, pg.title, pg.icon, true);
    },
    recuperation: () => {
      const { battle, pendingStateRecovery: sr } = get();
      if (!battle || !sr) return;
      const a = inBattleId(battle, sr.actorId);
      const sansTemoin = fenetreSansTemoin(get(), sr.actorId);
      set({ pendingStateRecovery: null });
      if (!a) return;
      const jet = garanti(sr.roll, sr.actorId, 'jet de récupération');
      const entrave = sr.opponentRoll;
      const trace = sansTemoin ? [entreeDeLaRecuperation(a, sr, jet, sr.success, entrave ? { jet: entrave, vainqueur: resolveOpposed(jet, entrave).winner } : undefined)] : [];
      finishPlayerAction(get, set, { auteur: a.id, action: actionDuVerbe(get().catalogue, 'seRemettreDeLEtat', sr.state) }, [...trace, ...appliquerLaRecuperation(get, a, sr.state, sr)], 'etat'); // consomme l'Action
    },
    fuiteDeVapeur: () => {
      const p = get().pendingSteamSave;
      if (!p) return;
      set({ pendingSteamSave: null });
      resolveSteamSave(get, set, p); // échec → ébouillanté (scaldOps), puis la boucle maritime reprend
    },
    attaque: () => {
      const { battle, pendingAttack: pa } = get();
      if (!battle || !pa) return;
      const lance = garanti(pa.result, pa.attackerId, 'jet de l’attaque');
      sortirDeLHote(get, set, { pendingAttack: null }, () => resoudreLeCoup(get, set, pa, lance));
    },
    // Sans `annuler`. LDB 13 l.123
    defense: () => {
      const pd = get().pendingDefense;
      if (!pd) return;
      const lance = garanti(pd.result, pd.defenderId, 'jet de la défense');
      // Hors bataille, l'assaillant est celui de la série d'attaques subies (`porteurParId`). MDG 15 l.163-164
      const attacker = porteurParId(get(), pd.attackerId);
      const defender = porteurParId(get(), pd.defenderId);
      // CE QUE CETTE FENÊTRE FERA APRÈS LE COUP (#1858) : la DÉCLARATION de celui qui l'a ouverte, lue
      // ICI et nulle part ailleurs. Une sauvegarde « 1d10 ≥ Indice » (LDB 85 l.98) ou une Déviation
      // ouverte par l'application l'emporte dans SA charge (#1508) : c'est la reprise qui la joue.
      const suite = pd.suite;
      // Réaction de Porte-Bouclier (AA 13 l.84 ; CRB 021 l.592) DÉCLARÉE à cette fenêtre : elle entre avec le
      // coup, et son temps d'après-coup la joue APRÈS l'application.
      const reaction = pd.shieldReaction;
      const riposte = pd.riposte != null ? { riposte: pd.riposte } : {};
      // L'hôte `defense` se clôt par la sortie d'hôte : le coup, issue opposée comprise, est sa suite. Défense
      // SURFACÉE d'une attaque PILOTÉE (#989, `openSurfacedDefense`) : le chemin d'application UNIQUE de l'attaque
      // (`resoudreLeCoup`) ; sinon le coup de la machine, que le dénouement de la séquence suit (reprise de l'IA).
      sortirDeLHote(get, set, { pendingDefense: null }, () => {
        if (!attacker || !defender) return;
        if (suite.mode === 'pilotee') {
          resoudreLeCoup(get, set, { ...suite.pa, result: lance, defenseEnv: pd.defenseEnv, location: lance.location ?? suite.pa.location, ...(reaction ? { reaction } : {}), ...riposte }, lance);
          return;
        }
        jouerFlowEntier(applyAttackResult(get, set, attacker, defender, pd.weapon, lance, { suite: { ...suite.coup, ...(reaction ? { reaction } : {}), ...riposte } }));
      });
    },
    /** « Appliquer » : applique le soin (le jet est déjà figé). Coûte l'Action en combat. L'infirmerie
     *  (`infirmerie`) n'est PAS touchée : la modale persistante reste ouverte pour l'acte suivant. */
    soins: () => {
      const ph = get().pendingHeal;
      if (!ph) return;
      set({ pendingHeal: null });
      const st = get();
      const target = patientDuSoin(st, ph.targetId);
      if (!target) return;
      const log: EntreeDuJournal[] = [];
      // Bandages engagés : une unité s'use réussite ou échec (décision de l'orchestrateur, 2026-11-03, #3059, maison).
      const porteur = ph.bandagesDe ? actorIn(st, ph.bandagesDe) : undefined;
      const panse = !!porteur && retirerUnBandage(porteur);
      if (panse && porteur) log.push(ligneDeTexte(t('heal.bandageUtilise', { name: nomDe(porteur) })));
      const params = { test: ph.test, bandages: panse };
      if (ph.mode === 'blessures') {
        const r = resolveWoundsHeal(target, ph.intBonus, ph.sl, ph.success, battleRng(), params);
        log.push(...r.log);
        if (r.healed > 0) bus.emit(EVT.ANIM_FLOAT, { to: target.id, text: t('fx.soin', { n: r.healed }), kind: 'soin' });
      } else if (ph.mode === 'hemorragie') {
        log.push(...resolveBleedHeal(target, ph.sl, ph.success, params));
      } else if (ph.mode === 'munition') {
        log.push(...resolveExtractLodgedAmmo(target, ph.success)); // LDB 62 l.250 — Test de Guérison Intermédiaire
      } else {
        log.push(...treatTrauma(target, ph.sl, ph.success, get().catalogue).map((l) => ligneDeTexte(l))); // mode 'traumatisme' — l'échec consomme aussi le jet (LDB 18 l.222)
      }
      // LDB 18 l.308-311
      if (ph.success || panse) log.push(...receiveMedicalAid(target), ...releaseConditionLocks(target, 'medicalAid', get().catalogue));
      finishPlayerAction(get, set, { auteur: ph.healerId, action: 'soins' }, log, 'soin'); // sortie commune combat / hors combat
    },
    incantation: () => {
      const { pendingCast: pc } = get();
      if (!pc) return;
      const lance = garanti(pc.result, pc.casterId, 'jet d’incantation');
      // Choix tranché : l'aiguilleur du Contre-sort, différé au jet, s'exécute maintenant.
      if (lance.isCritical && !pc.counterspellRouted && routeCounterspell(get, set)) return;
      // ZONE non posée → la confirmation NE résout JAMAIS en mono-cible sur l'ancre lanceur : ce bloc est
      // l'UNIQUE sortie d'une ZdE non posée (héros comme IA), exactement la même pour tous. Seul l'éventuel
      // « clic » de pose change de SOURCE (souris du héros / décision de l'IA), comme l'auto-combat fournit
      // déjà ses jets.
      if (pc.zone && !pc.zone.center) {
        const caster = garanti(actorIn(get(), pc.casterId), pc.casterId, 'lanceur');
        const spell = garanti(effectiveSpellOf(pc, get().catalogue), pc.spellId, 'sort');
        const castable = castAfterCrit(lance, pc.critChoice);
        // Sort qui n'aboutit PAS (raté / DISSIPÉ par Contre-sort, LDB 46 l.156) : aucune zone à poser, aucune
        // cible (LDB 47 l.28) — la tentative se résout sans cible.
        if (!castable) {
          resoudreLeSortDeZone(get, set, pc, caster, spell, lance, []);
          return;
        }
        const centre = ancreDeLaZdE(spell) === 'caster' ? caster.pos : aiDriven(get(), caster) ? pc.zone.autoCenter : undefined;
        if (centre && get().battle) castCommitZone(get, set, centre);
        else get().jetRegler('incantation', 'carte', 'zone');
        return;
      }
      const caster = garanti(actorIn(get(), pc.casterId), pc.casterId, 'lanceur');
      const target = garanti(actorIn(get(), pc.targetId), pc.targetId, 'cible du sort');
      const spell = garanti(effectiveSpellOf(pc, get().catalogue), pc.spellId, 'sort'); // NI ×2 si lecture au grimoire (LDB 47 l.21)
      // Surincantation : cibles supplémentaires + multiplicateur de durée (LDB 47 l.28-31).
      // ZdE : TOUTES les cibles de la zone sont visées (pas de budget de Surincantation).
      const extras = castExtraTargets(get, pc);
      // OPPOSITION (`spec.opposed`) : un Sort réussi dont la/les cible(s) opposent leur Test (FM/Int) voit
      // son application DIFFÉRÉE — on ouvre d'abord le multijet d'opposition DANS la modale (GARDE pendingCast).
      // `jetValider('opposition')` repose `opposedOutcome` puis reprend la chaîne (`resolveCastChain`, ce bloc est alors sauté).
      if (openCastOppositionStep(get, set)) return;
      // L'hôte `incantation` se clôt par la sortie d'hôte (#4248, #4429) : `applyCast` est sa suite, ce qu'il pousse
      // (Critique, Imparfaite, Colère) suit l'hôte dans sa séquence.
      const ocDur = overcastDurationParts(overcastSourceOf(spell), pc.overcast?.duration ?? 0, get().catalogue);
      sortirDeLHote(get, set, { pendingCast: null }, () => {
        applyCast(get, set, caster, [target, ...extras], spell, lance, pc.missile, pc.critChoice, {
          durationMult: ocDur.mult,
          durationBonusRounds: ocDur.bonusRounds,
          overcastDurationSteps: pc.overcast?.duration ?? 0,
          overcastDamageSteps: pc.overcast?.damage ?? 0,
          overcastZoneSteps: pc.overcast?.zone ?? 0,
          chosenTableRolls: pc.chosenTableRolls,
          conjureForm: pc.conjureForm,
          opposedOutcome: pc.opposedOutcome,
        });
      });
    },
    contreSort: () => {
      const pcs = get().pendingCounterspell;
      if (!pcs) return;
      // SITE CANONIQUE (#1040) : PLUSIEURS lanceurs peuvent tenter de dissiper le MÊME Sort, chacun
      // par son lancer SÉPARÉ (`VDM 02 l.184`, clarifie `LDB 46 l.162` — passage du § Sorts
      // permanents, TRANSPOSÉ à la fenêtre réactive : transposition maison, arbitrage utilisateur
      // 2026-08-03 [entériné 2026-08-03], verbatim au ticket). Chacun consomme SA tentative du Round
      // (`l.156`, `VDM 02 l.176`). AGRÉGATION maison : un succès quelconque dissipe (`l.156`) ;
      // échec collectif → le Sort se résout au meilleur DR opposé.
      const rolled = pcs.participants.filter((p): p is CounterParticipant & { result: NonNullable<CounterParticipant['result']> } => !!p.result);
      const disp = rolled.find((p) => p.result.dispelled);
      const best = disp ?? (rolled.length ? rolled.reduce((b, p) => (p.result.counter.sl > b.result.counter.sl ? p : b)) : undefined);
      set({ pendingCounterspell: null });
      if (best) {
        const counter = actorIn(get(), best.id);
        if (counter) applyCounterspellOutcome(get, set, counter, best.result); // mute `pendingCast.result`
      } else {
        // Fenêtre VIERGE : « Appliquer » referme le même état que « Laisser passer » — même repli IA,
        // sinon deux boutons rendaient deux issues opposées sur un état identique.
        applyCounterspellFallback(get, set, pcs);
      }
      resumeAfterCounterspell(get, set); // reprend la chaîne (opposition due, sinon application — mono-cible OU ZdE, + reprise IA) SAUF si le lanceur surfacé tient encore sa modale
    },
    opposition: () => {
      const pco = get().pendingCastOpposition;
      const pc = get().pendingCast;
      if (!pco || !pc) return;
      // Issue par cible (résisté + marge de DR) → portée par `pendingCast.opposedOutcome`, lue par applyCast.
      const outcome: Record<string, { resisted: boolean; margin: number }> = {};
      for (const part of pco.participants) if (part.result) outcome[part.id] = { resisted: part.result.resisted, margin: part.result.margin };
      set({ pendingCastOpposition: null, pendingCast: { ...pc, opposedOutcome: outcome } });
      resolveCastChain(get, set); // opposition résolue → application (cibles résistantes ignorées, autres à la marge)
    },
    // Focalisation COMMUNE combat/hors-combat (couture D) : acteur via `actorIn`, sortie journal hors combat.
    focalisation: () => {
      const { pendingFocus: pf } = get();
      if (!pf) return;
      const caster = actorIn(get(), pf.casterId);
      const spell = entreeDe('spells', pf.spellId, get().catalogue);
      set({ pendingFocus: null });
      if (!caster || !spell) return;
      const res = garanti(pf.result, pf.casterId, 'jet de Focalisation');
      const ni = niSansFocalisation(spell, caster, get().catalogue);
      caster.focus = { spell: pf.spellId, dr: garanti(progresDeFocalisation(pf, caster, ni, get().catalogue).step, pf.spellId, 'jet de Focalisation').total };
      // Malepierre PORTÉE (`VDM 02 l.163-165`) : le doublement du DR (déjà figé sur
      // `res.malepierreConsumed`, `engine/magic.ts`) décrémente ICI la réserve — seul point
      // d'ÉCRITURE (`consumeMalepierre`).
      const malepierreItem = res.malepierreConsumed ? malepierreItemOf(caster) : undefined;
      consumeMalepierre(caster, res.malepierreConsumed, get().catalogue);
      // LDB 46 l.173 : « Incanter ou Focaliser à l'aide d'une malepierre entraîne une influence
      // corruptrice ». Réutilise le `corruptionExposure` déjà porté par l'entrée du catalogue
      // (`TrappingData.consumable`) — MÊME chemin d'exécution qu'un consommable bu (`runConsumable`),
      // jamais un second chemin ad hoc.
      if (malepierreItem) runConsumable(get, set, caster, malepierreItem);
      const logLines: EntreeDuJournal[] = [entreeDeFocalisation(caster, spell, res)];
      // Composant d'incantation (LDB 46 l.107-113) : la Focalisation est une incantation en cours —
      // un composant adapté au Sort est consumé (si un contrecoup survient) et dégrade l'Imparfaite.
      const compUsed = (res.isCritical || res.isFumble) && useSpellComponent(caster, pf.spellId, logLines);
      // Focalisation CRITIQUE (LDB 46 l.136) : le sort est lançable au prochain Round
      // QUEL QUE SOIT le DR accumulé — mais tant de magie si vite concentrée provoque un
      // contrecoup : Imparfaite Mineure, sauf Talent Harmonisation aethyrique. Sous `VDM 02 l.145`
      // (`focusCriticalDR`) : un DR bonus égal au Bonus de Force Mentale s'ajoute, sans compléter.
      if (res.isCritical) {
        caster.focus = { spell: pf.spellId, dr: focusCriticalDR(caster, caster.focus.dr, ni, get().catalogue) };
        logLines.push(ligneDeTexte(t('cs.focusCrit', { name: nomDe(caster), spell: spell.label })));
        // Vie/Ghyran en mer (MDG 02 l.186) : une Focalisation Critique donne une Imparfaite MAJEURE
        // au lieu de Mineure ; le porteur d'Harmonisation aethyrique n'échappe plus au contrecoup —
        // il lance quand même sur le tableau des Imparfaites MINEURES (au lieu d'y échapper).
        const seaMajeure = domainSeaFocusCritMiscastMajeure(spell, seaMagicContext(get()).atSea, get().catalogue);
        if (hasFocusHarmony(caster, get().catalogue)) {
          if (seaMajeure) logLines.push(...applyMiscast(get, set, caster, 'mineure', { componentDowngrade: compUsed, domainId: spell.domainId?.id }));
          else logLines.push(ligneDeTexte(t('cs.focusHarmonized')));
        } else {
          logLines.push(...applyMiscast(get, set, caster, seaMajeure ? 'majeure' : 'mineure', { componentDowngrade: compUsed, domainId: spell.domainId?.id }));
        }
      }
      const borne = caster.focus.dr >= ni ? roundsDeReserveAboutie() : undefined;
      if (borne) caster.focus = { ...caster.focus, roundsLeft: borne }; // LDB 46 l.130, l.136
      logLines.push(ligneDeTexte(caster.focus.dr >= ni ? t('cs.focusEnough', { name: nomDe(caster), spell: spell.label }) : t('cs.focusProgress', { dr: caster.focus.dr, ni })));
      // LDB 46 l.140 ; VDM 02 l.149
      if (res.isFumble) logLines.push(...applyMiscast(get, set, caster, tableDeMaladresseDeFocalisation(get().catalogue), { componentDowngrade: compUsed, domainId: spell.domainId?.id }));
      const enCombat = get().battle;
      if (enCombat) set({ battle: { ...enCombat, reserveTenue: true } }); // VDM 02 l.139
      finishPlayerAction(get, set, { auteur: caster.id, action: 'focalisation' }, logLines, 'focalisation'); // sortie commune combat / hors combat (pose `acted:true`)
      // Lanceur ENNEMI (modale auto-pilotée) : le tour de l'IA était suspendu → reprise (calqué sur
      // jetValider('incantation')). No-op si une interaction bloquante s'est ouverte (Imparfaite/révélation) — elle
      // reprendra elle-même (resumeSuspendedAI à la clôture).
      if (aiDriven(get(), caster) && get().battle) resumeEnemyTurn(get, set);
    },
    // Dissipation COMMUNE combat/hors-combat (couture D, #461) : acteur via `actorIn`, sortie
    // journal hors combat (calque `jetValider('focalisation')`).
    dissipation: () => {
      const { pendingDispel: pd } = get();
      if (!pd) return;
      const caster = actorIn(get(), pd.casterId);
      set({ pendingDispel: null });
      if (!caster) return;
      const { step } = progresDeDissipation(pd, caster, get().catalogue);
      const { total, done, echoue } = garanti(step, pd.spellId, 'jet de Dissipation');
      const logLines: EntreeDuJournal[] = [];
      if (done) {
        // Réussite (DR cumulé ≥ NI, LDB 46 l.160) : retire les effets du sort de tous ses porteurs.
        // Dissipation COMMUNE combat/hors-combat (couture D, #461) : le porteur du sort peut être
        // hors du `battle.combatants` courant (cible du groupe hors combat) → cible la BONNE liste.
        caster.dispel = undefined;
        const b = get().battle;
        // Les États PORTÉS par le Sort partent à ce geste (#1695) : leurs lignes rejoignent CELLES de
        // l'Action (`finishPlayerAction` ci-dessous).
        const portes: Applique = [];
        const retraits = dissipateSpell(b ? b.combatants : get().party, pd.spellId, pd.spellCasterId, portes);
        logLines.push(...portes);
        const n = retraits.length;
        logLines.push(ligneDeTexte(t('cs.dispelDone', { spell: pd.label, extra: n > 1 ? t('cs.fragTargetsFreed', { n }) : '' })));
        for (const { porteur, echus } of retraits) logLines.push(...jouerLesFinsDEffet(get, set, porteur, echus));
        set(touchActors(get()));
      } else if (echoue) {
        caster.dispel = undefined; // CRB 076 l.113
        logLines.push({ sorte: 'etenduEchoue', etendu: 'dissipation', objet: dataLabel(pd.label) });
      } else {
        caster.dispel = { spellId: pd.spellId, spellCasterId: pd.spellCasterId, total };
        logLines.push(ligneDeTexte(t('cs.dispelProgress', { spell: pd.label, total, ni: pd.ni })));
      }
      finishPlayerAction(get, set, { auteur: caster.id, action: 'dissipation-sort' }, logLines, 'sort'); // Action consommée (catégorie magie au journal)
    },
    frenesie: () => {
      const { battle, pendingFrenzy: pf } = get();
      if (!battle || !pf) return;
      const lance = garanti(pf.result, pf.combatantId, 'jet de Frénésie');
      const c = inBattleId(battle, pf.combatantId);
      const sansTemoin = fenetreSansTemoin(get(), pf.combatantId);
      set({ pendingFrenzy: null });
      if (!c) return;
      const geste = entiteDAction('frenesie');
      const log = [
        ...(sansTemoin ? [entreeDuJetDeFrenesie(c, lance, get().catalogue)] : []),
        ...(lance.success ? applyOps(c, [opPsy.pose(PSY.frenesie)], { idNeuf: get().forgerUnId, rng: battleRng(), auteurId: null, catalogue: get().catalogue, source: geste }) : []),
      ];
      set({ battle: { ...markActed(get, set), action: null, log: [...get().battle!.log, ...evLines(log, 'frenesie', c.id, undefined, geste)] } });
      checkBattleOver(get, set);
    },
  } satisfies Partial<CloturesDuJet>;
}
