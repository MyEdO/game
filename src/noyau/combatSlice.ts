/**
 * Actions de COMBAT du jeu (#2817 D5) — `createCombatSlice(get, set)`, fabrique du noyau : clic de
 * combat (`cliquerLeCombattant`, `cliquerLaCaseDuCombat`), attaque, défense et cascade, désengagement, monture, fin de tour, pause de
 * Round, Destin, magie de combat. Le propriétaire de l'état l'étale parmi ses actions.
 */
import { jouerLeLancer } from './contactDuSort';
import {
  accorderLaStation,
  descendreDuBord,
  piecesDeLEchange,
  placeAPrendre,
  prendreStation,
  sautEnMarche,
  stationsAPrendre,
  logerLEquipageEnVol,
  type PieceEchangee,
} from './stationABord';
import { accueilDuGroupe } from './accueil';
import type { IdDIntimidation } from './designations';
import { ancreDeLaZdE } from '../engine/spellRange';
import { elanDe, libelleDElan, regleDElanJoue, testDeCorpsACorpsRate } from '../engine/elan';
import { nomDe, nomOuAbsence } from '../engine/nom';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { atoutsAChoisir } from '../engine/atoutsOptionnels';
import type { Get, Set } from './flowTypes';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import type { CatalogueDeLaPartie, MachinerieDuNoyau } from './machinerieDuNoyau';
import { catalogueDu } from '../engine/catalogueDu';
import { tickCombatAuto } from './combatAuto';
import type { ModeDeTouche } from '../data/schemas/grammaire/valeurs/combat';
import { type Jeu, type BattleState, type ShootingStanceKey } from './etat';
import {
  ACTION_GATES,
  actionGate,
  armeADistanceParDefaut,
  ciblesAAsperger,
  etatDeLaBarre,
  refusDeFocalisation,
  refusDeLOffreHorsDuTour,
  type ContexteDOffre,
  type EtatDeLaBarre,
} from './actionRegistry';
import type { BattleActionMode } from '../data/schemas/defs/combat/actions';
import { portDe, type FaitAccompli, type LaissezPasser } from '../engine/actesReconnus';
import type { AttaqueJetee, PendingAttack } from './pendings/attaque';
import type { GesteRetenu } from './pendings/cloture';
import type { SuiteDeCoup, EnchainementDuCoup } from './pendings/coup';
import type { PendingCascade } from './pendings/cascade';
import { fleeBackstab, fleeTouche, fleeToucheDu } from './pendings/fuite';
import { issueDOppose } from './pendings/attaque';
import { SceneEntity, type EncounterDef, porteEnJeu, porteMasquee, structureIsDown } from './monde/scene';
import * as travelFlow from './travelFlow';
import { groupeAuxAguets } from './travelPostes';
import { continueRestNights } from './restFlow';
import { continueRiverDayAfterCascade, continueRiverDayAfterExposure } from './riverVoyageFlow';
import { etapeDExtinction } from './incendieDeCoque';
import {
  altitudeDuDecollage,
  appareilAuxCommandes,
  atteindreLAltitude,
  changerDAltitude,
  continueAirDayAfterCascade,
  continueAirDayAfterHealth,
  prendreLeMouvementDuPilote,
} from './airVoyageFlow';
import {
  Combatant,
  CHAR_LABELS,
  DIFFICULTE_PAR_DEFAUT,
  sommeDesModificateursDR,
  type FireArc,
  type LigneDeDR,
  type RangRapide,
  type ShipPoste,
} from '../engine/types';
import { hostStep, idDansLaSequence, ouvrirLEtape, pushDisplay, pushHost, sourceSansDe, temoinSiSansJet } from './rollSeam';
import { selfManeuversOf } from '../engine/creatureAttacks';
import { activeCombatant, firedWeapon, refusDuDetourne, manoeuvreOfferte, paireDeLaDoubleFrappe, attackWeaponOf, refusDuLargage } from './combat/arme';
import { ouvrirLaRecharge, etapeDeFrenesie, entrerEnFrenesieSansTest, etapeDeCourse, payerLesActions, startVisee } from './combat/etapes';
import { ouvertureDeLaDissipation, contreSortAttendu, pousserLeContreSort } from './combat/contreSort';
import {
  etapeDeFocalisation,
  startGrapple,
  castSpell,
  choixDuSortPermis,
  refusDuLancer,
  refusDeLaCibleNommee,
  ciblesDeLIncantation,
  overcastTargetCandidates,
  spellSightOf,
  castZoneSpell,
  centreDeLIA,
  hoteDIncantation,
  openCastOppositionStep,
  capaciteDeCibles,
  surincantationRejugee,
  poserLeDomaineDeFocalisation,
  refusDIncanter,
  refusDuSupport,
  sortsDissipables,
} from './combat/incantation';
import {
  atteintsDeLAttaque,
  atteintsDuCoup,
  autresDuTourbillon,
  avancerLaFileDuDestin,
  relierDAvantLeCoup,
  laisserTomberLeCoup,
  siegeBlastRadiusTiles,
} from './combat/critique';
import { openAttackCascade, fermerLEnchainement, ciblesDuBalayage, frapperDeLaSeconde, confierLaSuiteDeLEtape } from './combat/attaque';
import { withArmedStance, coupEnCours, openSurfacedDefense } from './combat/defense';
import {
  startDisengage,
  rouvrirLeMouvement,
  sacrifierLAvantagePourPartir,
  seDesengagerDe,
  fuitSansRiposte,
  startAuContact,
  resolveMovement,
  refusDuPrudent,
  retenuParLaPeur,
  sautVersLaCase,
  caseDeLaMontureEmportee,
} from './combat/deplacement';
import { menerLeCouple } from './combat/crochets';
import { completeFlee, finishPlayerAction, checkBattleOver, cloreLaReprise, finishCombatEnd, releaseSeatsOfCombatants } from './combat/finDeCombat';
import { fuirDevant } from './combat/gratuites';
import { perdreToutLElan, markActed, sealApproachMoves, clearApproachMoves } from './combat/tourPilote';
import {
  applyAttackResult,
  jouerLesTirsDeBordee,
  renoncerAuLancement,
  resumeEnemyTurn,
  reprendreApresSauvegarde,
  jouerLesEffetsEnAttente,
  poursuivreLaSerie,
  advanceTurn,
  franchirLeTour,
  jouerLaFinDuRound,
  reprendreLaLimiteDuRound,
  enterRoundStartPause,
  lancerLeRound,
  maybeRunEnemyTurn,
  resumeSuspendedAI,
  resumeManeuverDefense,
  castCommitZone,
  resoudreLeSortDeZone,
  pilonner,
  reprendreLaRelance,
} from './combat/enchainement';
import { modificateursDeVisibiliteDuTir, tirImposeEnAttente, defenseEnv } from './combat/environnement';
import { effectiveSpellOf, overcastReset, epreuveDue } from './combat/surincantation';
import { inFiringBand, payerLeTirRapide } from './combat/oups';
import { attackerFumbled } from './combat/focalisation';
import { victimeDuCoup, localiserLeCritique, coupDeFrenesie, coupPrincipal } from './combat/resolution';
import { jouerLaManoeuvre } from './combat/passive';
import { ancreDuLanceur, deDuSortDu, pousserLEpreuve, pousserLeDeDuSort } from './combat/lancer';
import { applySurprise } from './combat/protection';
import { rentrerDansLOrdre, accorderLOrdreDesAppareils } from './combat/tour';
import { changerDePiece, servirLaPiece, tenirLaPanoplie, objetsPrisEnMain } from './combat/pieces';
import { startleOnStormAtCombatStart, stampEnvWeatherAtCombatStart, gaterLaPoudreAuDebutDuCombat, piecesQuiTirent } from './combat/meteo';
import {
  auContactEligible,
  refusDEmpoignade,
  avantageDebite,
  availableAttacks,
  attaqueImmediate,
  ciblesDeManoeuvre,
  poserLeDelai,
  startBattement,
  startDistraire,
  startDesarmer,
  startIntimider,
  adversairesADesarmer,
  meilleurTestDuDistraire,
  battementFoes,
  distraireFoes,
  alliesDuRang,
  enginMene,
  etapeDeManoeuvre,
} from './combatManeuvers';
import { routeDuTrace } from './conduiteDeCoque';
import { hebergerLePnjGarde, removeEntity } from './combatPlacement';
import { pnjsEnVue } from './visionDuGroupe';
import { pnjsAReveler } from './revelation';
import { qualiteACapacite } from '../engine/qualities/dispatch';
import { hasBattement, hasDesarmer, dualStrikeDefensePenalty, attackModesFor } from '../engine/combatFeatures/dispatch';
import {
  cibleDegagee,
  makeLosMemo,
  pointDeVueDe,
  distanceDeCombat,
  tilesBetween,
} from './monde/lineOfSight';
import { voileDuLieu } from './meteoDuLieu';
import { passageARamper, prendreLesPostures, seMettreATerreAuPassage } from './monde/passages';
import type { SautDuTour } from './saut';
import {
  combatantsWithinRadius,
  captureMoveSnapshot,
  campAuContact,
  seChevauchent,
} from './monde/combatGeometry';
import { emitCombatEvent } from './combatEvents';
import { runCombatFlow } from './combat/triggeredTest';
import { campOf } from '../engine/relations';
import { actionDePlusOfferte, endTurnArmed, ouvrirLActionDePlus, rendreLAction, turnEconomyStamp, wastesAction } from './endTurnGuard';
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import { jaugesTenues } from '../engine/jauges';
import { EMPTY_FLOW, flowEffects, flowFromEffects, testFlow } from '../engine/flowCore';
import { champAttendSaFenetre, zoneNonPosee } from './targetingHolder';
import {
  cibleImposee,
  sourcesDesGratuitesDArme,
  refusActionDepensee,
  refusDAttaquer,
  refusDeCourse,
  refusDeMagieDuTour,
  refusDuMouvementImpose,
  refusHorsDEtatDAgir,
  refusHorsDeLaCibleImposee,
  refusSetDejaChange,
} from './refusDuTour';
import {
  mountUp,
  harnacher,
  depenserLeMouvement,
  fuitSonAdversaire,
  segmentJoue,
  prendreToutLeMouvement,
  dismount,
  mountOf,
  mountablesNear,
  sautVers,
  chevaucher,
  ciblesDirigees,
  DIRIGER,
  dirigeLibrement,
  montureNonDressee,
  prendreLActionDeLaMonture,
  horsDuTirEnSelle,
  nearestFreeFoot,
  testDuCavalier,
  mountMovement,
} from './mount';
import { freeTilesNear, invocationsEnScene } from './summonFlow';
import { accepteUnCavalier } from '../engine/traits/dispatch';
import { corrompreParLaChance, depenserLaChance } from './corruptionFlow';
import { fermetureDuReveil, objetsEnMain, reveiller, runesDormantesDe } from './defautsDeRune';
import { ouvrirLeDesamorcage } from './pieceCoincee';
import { coqueQuiPlonge, ordonnerLaProfondeur } from './plongee';
import { type CombatEvent, entiteDAction, ev, evDAction, evDuGeste, evLines, journaliser, prolonger } from './combatLog';
import { auteurDeLaCause, constaterDeces, survivreParLeDestin } from '../engine/fortune';
import { appliquerLeSoin, ouvrirLaMaladresseDeSoin, reprendreLOperationApresLeDestin } from './medicFlow';
import { courseArmee, intentionDuClic, intentionDuProprietaire, sautArme } from './localIntent';
import { refuserGeste, refuserGesteDuSiege } from './refusVisible';
import { agressionDe, faitsDuSort, franchirLaConscience, franchirLaPorte, refuseParSonDieu } from './infraction';
import { lieuxVisables } from './fenetreDAttaque';
import { fenetreDeDefense } from './fenetreDeDefense';
import type { GesteFermable } from './actionsDuNoyau';
import { refuseSi } from './verrousDeFiche';
import { lacherLeBouclierDuBinome, ramasserDuSol, ramasserHorsCombat } from './objetsAuSol';
import { confierAuxNaissances } from './naissances';
import { nePeutPasDifferer, jouerFlowEntier, MAIN_RENDUE, type SignalDeSuite } from './effets/marche';
import { entityPickables, remettreLeDon } from './effets/butin';
import { applyEffects, runFlow } from './effets/effets';
import { openSkillTest } from './effets/testDuFlux';
import { drainPendingLog } from './effets/journal';
import { rencontreDeLaScene, refusDeLancerLeCombat } from './effets/refus';
import { jouerLesClotures, gesteOuvert, confierLaSuite } from './effets/suites';
import { combatConditionCtx } from './combat/flowEval';
import { faitsDuLieu } from './faitsDuLieu';
import type { MovementBlockReason } from './combat/deplacement';
import { entrerParLaPoursuite, mettreAuContactDeLaProie, partirSansCoup, trancherLeCoupDeLaFuite } from './poursuiteDuCombat';
import { t } from '../i18n';
import {
  backstabWeapon,
  hydrateAttackTR,
} from '../engine/combat';
import { groupAdvantage, mirrorPools } from '../engine/advantagePool';
import { avantageDiffere, campGain, cederLeMomentum, spendableAdvantage, startAdvantagePools } from './combat/advantagePool';
import { ciblesDuGesteOffert, gacherLaVisee, gestesAuGreDe } from './visee';
import { decorVise } from './monde/decorVise';
import { alliesSansBouclier, payerLaReaction, prixDeLaReaction, reactionsDuBouclier } from './combat/porteBouclier';
import { adversairesEngages } from './combat/surnombre';
import { skillAdvantageCap } from '../engine/skillCombatApps';
import {
  reserveAEvacuer,
  attaqueSaCible,
  castAfterCrit,
  peutDissiper,
  incantationArcane,
  knowsCastingSkill,
  castInfoIsPrayer,
  castBlockedBy,
} from '../engine/magic';
import { SANS_SURINCANTATION, type OvercastAxis } from '../engine/overcast';
import { ligneSansJet } from '../engine/tests';
import { issueDeLaCible, type IssueDeTest } from '../engine/issueDeTest';
import { type Applique, type FaitApplique, entreeDeFait } from '../engine/faits';
import { refusDeQuitterLeCombat } from './combat/sortieDuCombat';
import { bonusDe } from '../engine/characteristics';
import { spendResolveForPsychImmunity, ciblesDAnimositeAcquise } from '../engine/psychology';
import { recomputeLoadout, chargerLesArmesDuCombattant, setCompatibleAvecSangle } from '../engine/items/armesDuPorteur';
import { unloadWeapon, choisirLaMunition } from '../engine/items/munitions';
import { casqueAVisiere, refusDuMecanisme } from '../engine/items/mecanisme';
import { objetTenu } from '../engine/items/gabarit';
import { bouclierUtilisable } from '../engine/items/lots';
import { retirerLesUnites } from '../engine/items/inventaire';
import { allongeDeLaPrise, tenirEnMainLibre } from '../engine/items/reception';
import { itemCapability } from '../engine/capabilities';
import { batimentDeLArete } from './batimentDeplace';
import { portesDuMobile } from './marcheDuGroupe';
import { objetDuNarratif, presetDuNarratif } from './monde/resolveursDuNarratif';
import { hasCommandTeam, frenesieMaitrisee } from '../engine/combatFeatures/dispatch';
import { alliesAEncourager, alliesAPorteeDeVoix, BONUS_DE_LENCOURAGEMENT, teamCommandTargets } from './monde/commandTeam';
import {
  consommableDe,
  usagePayeDuMouvement,
  usageDeLObjet,
  type UsageVise,
} from '../engine/consumables';
import { consignerLeGesteGratuit, refusDuGesteOffert, type GesteOffertPorte } from '../engine/gesteOffert';
import { SOURCE_DE_L_IVRESSE } from '../engine/passifsDIvresse';
import {
  payerLUsage,
  runConsumable,
  lancerLeGesteOffert,
} from './consumableFlow';
import { refusDeConsommer, refusHorsDuJeu } from './verdictDeConsommation';
import {
  isOutOfAction,
  peutPrendrePourCible,
  canTakeAction,
  peutEntrerEnFrenesie,
  stacks,
  COND,
  raisonRefusDetermination,
  fenetreDetermination,
  syncDerivedConditions,
  isConditionLocked,
  soinDeDetermination,
  poseDeterminationCanceller,
  isActionLocked,
  retirerLEtat,
  retirerLesPions,
  raisonVerrouEtat,
  removeActiveEffects,
  sortirDeLaRencontre,
} from '../engine/conditions';
import { applyActiveEffect } from '../engine/effetsActifs';
import { applyHealWounds } from '../engine/healing';
import {
  estUneOuverture,
  ouvertureDuSoin,
  refusDeLaFourniture,
  refusDuModeDuSoin,
  refusDuSoigneur,
  refusDuTestDuSoin,
  soinDuTest,
  soinOuvert,
  soinSousLActe,
  soinSousLaFourniture,
} from './soin';
import { parametresDuSoin, patientDuSoin, soinDeLActe } from './acteDeSoin';
import { avecSesAcquis, suspendSource, effetsAgissants } from '../engine/suspension';
import { armeAuPalier } from '../engine/manoeuvreDuCoup';
import { compteursDeRencontreRemis, entreeEnRencontre } from '../engine/persistence';
import { placeCombatant, placerLeCouple, projeterLaBete } from './monde/spawn';
import { ficheDEntite, ficheDuPnjDeScene, ficheExigeeDuPnjDeScene } from './monde/sceneNpc';
import { machinesDe } from './monde/machinesDeSiege';
import { siegeEmplacementEntity } from './monde/siegeEmplacement';
import {
  applyShipPostes,
  autoFormCrews,
  poserLAltitude,
  shipOfCrew,
  vehiculeDeBord,
  servablePostes,
  leaveChef,
  pieceADesamorcer,
  rechargeDuTour,
  dechargerApresUsage,
  planifierTranslationFormation,
  translaterFormation,
  contexteDeBord,
  motifDeSeparation,
  posteDeLaBataille,
  renforcerLaPiece,
} from './monde/shipPostes';
import { decalage } from './translationDeLaScene';
import { preparerPoussee } from './pousseeDeCombat';
import {
  altitudeDuMouvement,
  applyShipManeuver,
  entreeDeManoeuvre,
  fenetreDeManoeuvre,
  mouvementEnVol,
  maneuverCrewTotal,
  issueDeLaManoeuvre,
  viragesAdmis,
} from './shipManeuver';
import {
  crewTestContributors,
  navigationDuNavire,
  shipCrewAssignments,
  drPlatsDEquipage,
  shipUndercrew,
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
  continueSeaDayAfterCascade,
  continueSeaDayAfterScorbut,
  continueSeaDayAfterExposure,
  continueSeaDayAfterExhaustion,
  continuerLeTempsEnMer,
  finalizePortArrival,
} from './voyageEnMer/journee';
import { rechargerLesAvariesDuNavire } from './voyageEnMer/coque';
import { continueSeaActivitiesAfterCascade } from './seaActivities';
import { synchroniserLesEtatsNavals } from '../engine/shipCritical';
import { crewTestSuccess, crewRoleValue } from '../engine/crewMorale';
import { knownShanties } from '../engine/combatFeatures/dispatch';
import { testerLAnimosite } from './cibleAcquise';
import { combatStakeRef, derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import {
  actionDuVerbe,
  collectionDuCatalogue,
  depenseOfferteDe,
  entreeDe,
  regle,
  regleActive,
  type Catalogue,
  type EntreeDuDataset,
} from '../data/schemas/catalogue/catalogue';
import { idDeLaStructure, isInanimate, structureCombatant } from '../engine/structures';
import { targetArc, headingToBear } from './monde/fireArc';
import { capEnCombat } from './planDeNavire';
import {
  DIR8_DELTA,
  facingToward,
  secteurDe,
  type Dir8,
} from '../geometry/dir8';
import { mostArmedSide, piecesDuBord } from './monde/shipBattery';
import { resolveVolley } from '../engine/volley';
import { ligneAuDR, ligneDeRegle } from '../engine/reglesChiffrees';
import type { ShipManeuverParticipant } from './pendings/navire';
import { estUnAeronef } from '../engine/airNavigation';
import {
  estNavire,
  isVehicle,
  seDeplace,
} from '../engine/coque';
import type { TestDe } from '../engine/ruleRefs';
import { monterSur, sauterEnSelle } from './combat/desarconnement';
import { estAmarree, poserLesGrappins } from './grappins';
import { postesDeLaCoque } from '../engine/vehicle';
import { vehiculeEnRencontre } from './attelage';
import { estLeNavireDeCampagne, lierLaCoqueDeCampagne, prendreLesPieces } from './monde/coqueDeCampagne';
import { chargeDuNavireDeCampagne } from './carriers';
import { sceneZonesToBattle, structuresDesZones, zonesEnJeu } from './monde/zones';
import { bandeDeLAlea } from './aleaDeBataille';
import { resetFields } from './stateFields';
import { touchActors } from './combatOrParty';
import {
  acteursEnJeu,
  actorIn,
  ecrireActeur,
  inBattleId,
  porteurParId,
  apresLeReport,
  betesHorsRencontre,
} from './monde/combatants';
import { poserDansBarre } from './dispositionConsole';
import { aSaBarre, garnituresDe } from './emplacementsRapides';
import {
  effectifDeLaCompagnie,
  membreParId,
  possessionLaOuEstLeGroupe,
  type AdversaireDuCombat,
  rixeEnCours,
  placeDuHeros,
} from './compagnies';
import { betesDesHeros, formerLesHeros, membresEngages } from './entreeDesHeros';
import { poserLeScenario } from './objetsDuScenario';
import { quitterLeTravail } from './travailDesCompagnies';
import { etapesQuiAttendent, refusDeDepenserLaDetermination, testEtenduSansCritiques } from './determinationDuJet';
import { ecrireLesPorteurs, objetsDuPorteur, porteurDeLObjet, resolveCarrier, utilisateurDeLObjet } from './monde/carrier';
import { garanti } from '../lib/garanti';
import { aPorteeDe } from './monde/exploreNav';
import { aiDriven, controlsCombatant, decidingSeat, piloteIAAgit } from './netOwnership';
import { agitEnHeros } from './sieges';
import {
  batteryBlock,
  currentTargetingMode,
  type BattleClickOpts,
  type OptionsDuClic,
  lancerLaManoeuvre,
} from './targetingModes';
import { etapeDeLiberation, etapeDeRecuperation } from './combat/recover';
import { fireRoundStartTriggers, tirerLesVents } from './combat/roundHooks';
import type { CorpsDesReglages } from './reglagesDuJet';
import type { ChoixDesFenetres, CorpsDesChoix } from './choixDesFenetres';
import {
  refusDeLaForme,
  refusDeLaPose,
  refusDuCapDePoussee,
  refusDuDomaine,
  refusDuChoixCritique,
  refusDuChoixDeCibles,
  refusDesOptionsDeSurincantation,
  refusDuPasDeSurincantation,
  refusDeLOptionDuSort,
  refusDesBlessuresContreDR,
} from './fenetreDIncantation';
import {
  domainesEnAttente,
  estCapDePoussee,
  optionsDeSurincantationEnAttente,
  formesEnAttente,
} from './reglagesDIncantation';
import { optionsPrises } from '../engine/optionsDuLancement';
import { sortDeDomaineAccessibleParTrait, sortsDisponibles, sortsOublies } from '../engine/sortsDuPnj';
import { canCastFromGrimoire, refusDeLireAuGrimoire } from '../engine/grimoire';
import { tileKey, Pt } from './monde/path';
import { distanceEntre } from '../engine/grid';
import { maxBy } from '../engine/pick';
import { tireLaCoque } from '../engine/shipCritical';
import { corpsDe, coteDeLEmpreinte, directionDesCorps, distanceAuSol, footprintN, footprintTiles, porteParLaScene } from './monde/footprint';
import { combatOrder } from './combatSetup';
import { ouvrirLaPhaseDInitiative, ouvrirLeDepartage } from './combat/initiativeDeCombat';
import { dansLaZoneJouable, isMerScene, type Scene } from './monde/scene';
import { dansLaCarte } from './sceneEditLecture';
import { echelleDe, sceneMetresPerTile } from '../geometry/grid';
import { bus, EVT } from './bus';
import {
  advanceCascade,
  parqueeHorsDeSaScene,
  finalizeCascade,
  setCascadeChoice,
  setCascadeAmount,
  poserLaVoie,
  poserLesParticipants,
  suspendActiveCascade,
  passerLeTestSansObjet,
  reprendreLaPile,
  sortirDeLHote,
  confierLaBorne,
  reprendreLePilote,
  bornerLaSequenceOuverte,
  poserLaCourante,
  libererLesPnjsHeberges,
} from './cascade';
import { ouvrirLeRituel, refusDuRituel } from './rituelFlow';
import { abandonSequence, closeSequenceRound, pasVersLAbandon } from './sequenceCore';
import { checkPartyWiped } from './partyWipe';
import {
  jetImmunise,
  type CloturesDuJet,
  parryWeaponOf,
  rederiveAttack,
  coupSansOpposition,
  perdreDesBlessuresContreDR,
} from './rollFlowSpecs';
import type { SortiesDeFenetre } from './sortieDeFenetre';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import { actionsAuthorees, cleFeuilleRamassee } from './monde/usable';
import { testDeRegle } from '../engine/reglesChiffrees';
import { varierLaReserve } from '../engine/talentEffects';
import { campDuJet, entreeDeGeste, entreeDeJalon, type EntreeDuJournal, type RaisonDuRefus } from '../engine/journal';
import { dataLabel } from '../data/schemas/dataLabel';
import { rompreAuTestManque, risquerLaMontee } from './critiqueDeNavire';
import { etapeDeLOuvrage } from './reparationEnRoute';

type SpellData = EntreeDuDataset<'spells'>;

/** La feuille qui lie `commande` à `chef` par un Test de Commandement de combat réussi (op `teamCommander`).
 *  AA 13 l.29-35 ; CRB 021 l.720 */
function lierAuChef(commande: Combatant, chef: Combatant): Flow {
  return { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: commande.id, ops: [{ op: 'teamCommander', commanderId: chef.id }] } };
}

/** La barre d'un geste de combat hors des verbes de la barre (#3700) : son verdict (`etatDeLaBarre`), et un Sort qui
 *  désigne ses cibles ou pose sa zone (`pendingCast`), qu'elle ne compte pas, tient la main. */
function barreDuGeste(s: Jeu): EtatDeLaBarre {
  const barre = etatDeLaBarre(s);
  return barre.forme === 'ouverte' && s.pendingCast ? { forme: 'tenue', raison: { motif: 'mainTenue' } } : barre;
}

/** Le refus du geste de combat de l'acteur `acteurId` (#3700) : la barre (`barreDuGeste`), puis l'actif, dit par
 *  `horsDuTour`. `null` = admis. */
function refusDuTourDe(s: Jeu, acteurId: string, horsDuTour: RaisonDuRefus): RaisonDuRefus | null {
  const barre = barreDuGeste(s);
  return barre.forme !== 'ouverte' ? barre.raison : barre.active.id !== acteurId ? horsDuTour : null;
}

/** Refus de prendre le set d'armes `loadoutId` de `hero` : en combat, le tour (`refusDuTourDe`), puis le set déjà
 *  changé ce tour (`refusSetDejaChange`) ; puis le set introuvable. Verdict UNIQUE de `prendreLaPanoplie` et de son offre
 *  (`gesteDeLaPanoplie`). LDB 13 l.106 */
export function refusDePrendreLaPanoplie(s: Jeu & Partial<CatalogueDeLaPartie>, hero: Combatant, loadoutId: string): RaisonDuRefus | null {
  const enCombat = s.battle ? refusDuTourDe(s, hero.id, { motif: 'horsDuTour', qui: nomDe(hero) }) ?? refusSetDejaChange(s.battle) : null;
  if (enCombat) return enCombat;
  const lo = hero.loadouts?.find((l) => l.id === loadoutId);
  if (!lo) return { motif: 'loadoutNotFound' };
  return setCompatibleAvecSangle(hero, lo, catalogueDu(s)) ? null : { motif: 'sangleIncompatible' };
}

/** Refus d'ouvrir ou de fermer la visière du casque `uid` : personne ne le porte ; en combat, le tour (`refusDuTourDe`), un
 *  casque que l'actif ne porte pas, puis les gates de l'offre `visiere` ; hors combat, un objet sans visière ; un
 *  mécanisme bloqué (`refusDuMecanisme`). Verdict
 *  UNIQUE de `basculerLaVisiere` et de son offre (`gestesDeLObjet`). ADE3 25 l.34 */
export function refusDeBasculerLaVisiere(s: Jeu & Partial<CatalogueDeLaPartie>, uid: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const porteurId = porteurDeLObjet(s, uid);
  if (porteurId === undefined) return { motif: 'objetSansPorteur' };
  if (s.battle) {
    const refus = refusDuTourDe(s, porteurId, { motif: 'inventoryLocked' });
    if (refus) return refus;
    const actif = garanti(inBattleId(s.battle, porteurId), porteurId, 'actif du combat');
    const casque = casqueAVisiere(actif, cat);
    return casque?.uid === uid ? refusDuMecanisme(casque, cat) ?? refusDeLOffreHorsDuTour(s, 'visiere') : { motif: 'noVisor' };
  }
  const it = objetsDuPorteur(garanti(resolveCarrier(s, porteurId), porteurId, 'porteur')).find((i) => i.uid === uid);
  return it && qualiteACapacite(it, 'visiere', cat) ? refusDuMecanisme(it, cat) : { motif: 'noVisor' };
}

/** Refus de réveiller la rune `rune` de l'objet `uid` que `porteurId` porte ou sert : hors d'un combat ou éveillée, aucune ne dort de
 *  son caprice ; la pause du premier Round passée, le tour (`refusDuTourDe`) ; la Chance (`fermetureDuReveil`). Verdict UNIQUE de
 *  `reveillerLaRune` et de son offre (`gestesDeLObjet`). DPG 33 l.60 */
export function refusDeReveillerLaRune(s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string, uid: string, rune: string): RaisonDuRefus | null {
  const porteur = inBattleId(s.battle, porteurId);
  if (!s.battle || !porteur || !runesDormantesDe(porteur).some((d) => d.item.uid === uid && d.rune === rune)) return { motif: 'runeEveillee' };
  const ouverture = !!s.pendingRoundStart && s.battle.round === 1;
  const tour = ouverture ? null : refusDuTourDe(s, porteurId, { motif: 'horsDuTour', qui: nomDe(porteur) });
  if (tour) return tour;
  const fermeture = fermetureDuReveil(porteur, catalogueDu(s));
  return fermeture && { motif: 'jetFerme', fermeture };
}

/** Refus d'incanter `spell` de `lanceur`, lu sur l'objet `supportUid` s'il en désigne un. En combat : le tour (`refusDuTourDe`),
 *  l'Action dépensée, la magie close ce Tour (`refusDeMagieDuTour`), un Rituel, qui ne se joue pas en combat, le sort indisponible (`refusDuSortIndisponible`), ce qui
 *  empêche le lanceur de l'incanter (`refusDIncanter`), l'objet ou les mains qui l'empêchent de le lire (`refusDuSupport`) ; la cible s'y désigne au clic. Hors combat : l'étape qui l'attend
 *  (`refusDuLanceurOccupe`), un Projectile magique, un Rituel (`refusDuRituel`), le sort indisponible, le lanceur hors d'état
 *  d'agir (`refusHorsDEtatDAgir`), la cible `cibleId` qui n'est pas de celles de `cibleHorsCombat`, puis `refusDuLancer`. Verdict UNIQUE d'`incanterLeSort`
 *  et de son offre (`gesteDIncantation`). LDB 46 */
function refusDIncantation(s: Jeu & Partial<CatalogueDeLaPartie>, lanceur: Combatant, spell: SpellData, cibleId: string | undefined, supportUid?: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const deMemoire = supportUid === undefined ? refusDuSortIndisponible(lanceur, spell, cat) : null;
  if (s.battle) {
    return refusDuTourDe(s, lanceur.id, { motif: 'horsDuTour', qui: nomDe(lanceur) }) ?? refusActionDepensee(s.battle)
      ?? refusDeMagieDuTour(s.battle, spell) ?? (spell.isRitual ? { motif: 'rituelEnCombat', sort: { id: spell.id } } : deMemoire ?? refusDIncanter(s, lanceur, spell, supportUid) ?? refusDuSupport(s, lanceur, spell, supportUid));
  }
  const occupe = refusDuLanceurOccupe(s, lanceur);
  if (occupe) return occupe;
  if (attaqueSaCible(spell) && !lanceur.items?.some((i) => i.uid === supportUid && i.ebauche)) return { motif: 'projectileSansCible', sort: { id: spell.id } };
  if (spell.isRitual) return refusDuRituel({ ...s, catalogue: cat }, lanceur, spell, cibleId);
  if (deMemoire) return deMemoire;
  const horsDEtat = refusHorsDEtatDAgir(lanceur, cat);
  if (horsDEtat) return horsDEtat;
  const cible = cibleHorsCombat(s, lanceur, spell, cibleId);
  return cible ? refusDuLancer(s, lanceur, cible, spell, supportUid) : { motif: 'cibleAbsente', id: cibleId! };
}

/** Les ids de décor que `quoi` fait viser hors combat : les objets de la scène, ou les contenants que le groupe atteint pour une cible
 *  `porte` seule ; les bâtiments, chacun par une de ses portes ; puis les portes qu'il touche (`portesDuMobile`), les verrouillées d'abord. LDB 47 l.107, l.267 */
function decorsAPortee(s: Jeu & Partial<CatalogueDeLaPartie>, quoi: readonly string[]): string[] {
  const portes = quoi.includes('porte') ? portesDuMobile(s).map((p) => ({ id: 'edge' in p ? idDeLaStructure({ ...p.edge, z: p.z }) : p.id, tenue: !!p.verrous })) : [];
  const batis = quoi.includes('batiment') ? (s.scene?.architecture ?? []).flatMap((b) => s.scene!.walls?.find((w) => porteEnJeu(s.scene!, w) && batimentDeLArete(s.scene!, w) === b.id) ?? []).map((w) => ({ id: idDeLaStructure(w) })) : [];
  const decors = (s.scene?.entities ?? []).filter((e) => quoi.includes('objet') || (quoi.includes('porte') && aPorteeDe(s.scene, s.partyPos, e, catalogueDu(s))));
  return [...decors, ...batis, ...portes.filter((p) => p.tenue), ...portes.filter((p) => !p.tenue)].map((x) => x.id);
}

/** La cible hors combat de `spell` : le héros `cibleId` ou le lanceur, lui par défaut ; pour un Sort qui vise une bête du lanceur,
 *  celle qui est auprès du groupe (`betesHorsRencontre`) d'id `cibleId`, la première admise par défaut ; pour un Sort qui vise un navire, la coque du trajet (`refusDeLaCibleNommee`).
 *  Un Sort qui révèle une personne vise aussi un PNJ de la scène (`pnjsAReveler`). VDM 02 l.336 ; MDG 10 l.262 */
function cibleHorsCombat(s: Jeu & Partial<CatalogueDeLaPartie>, lanceur: Combatant, spell: SpellData, cibleId: string | undefined): Combatant | undefined {
  const nommees = spell.target?.kind === 'bete' ? betesHorsRencontre(s) : spell.target?.kind === 'navire' && s.travelPlan?.vehicle ? [s.travelPlan.vehicle]
    : spell.target?.kind === 'decor' ? decorsAPortee(s, spell.target.quoi).flatMap((id) => decorVise(s.scene, id, catalogueDu(s)) ?? []) : [];
  const admises = nommees.filter((c) => !refusDeLaCibleNommee(s, lanceur, spell, c));
  return cibleId === undefined ? admises[0] ?? lanceur : [...admises, ...s.party, lanceur, ...pnjsAReveler(s, spell)].find((c) => c.id === cibleId);
}

/** Refus de tout geste de magie hors combat (incanter, focaliser, évacuer) du lanceur `lanceur` tant qu'une étape à venir,
 *  au slot ou parquée, l'attend, de quelque flux qu'elle soit. La boucle de son Rituel en dépend. VDM 02 l.129-141 */
function refusDuLanceurOccupe(s: Jeu, lanceur: Combatant): RaisonDuRefus | null {
  return etapesQuiAttendent(s, lanceur).length ? { motif: 'mainTenue' } : null;
}

/** L'offre de dépenser la Détermination du combattant `combattantId` pour `option` (l'État `etat` à retirer) : le geste
 *  `depenserLaDetermination` et son refus ; `null` si le combattant est inconnu. */
export function gesteDeDetermination(s: Jeu & Partial<CatalogueDeLaPartie>, combattantId: string, option: OptionDeDetermination, etat?: string): GesteFermable | null {
  const porteur = actorIn(s, combattantId);
  return porteur ? { geste: { verbe: 'depenserLaDetermination', args: etat === undefined ? [combattantId, option] : [combattantId, option, etat] }, refus: refusDeDepenserLaDetermination(s, porteur, option, etat) } : null;
}

/** L'offre d'incanter le sort `spellId` de `lanceurId` sur `cibleId` (`incanterLeSort`), `null` sans le lanceur ou sans
 *  le sort, lu sur l'objet `supportUid` s'il en désigne un : son refus, `refusDIncantation`. PUR. */
export function gesteDIncantation(s: Jeu & Partial<CatalogueDeLaPartie>, lanceurId: string, spellId: string, cibleId?: string, supportUid?: string): GesteFermable | null {
  const lanceur = actorIn(s, lanceurId);
  const spell = entreeDe('spells', spellId, catalogueDu(s));
  if (!lanceur || !spell) return null;
  return { geste: { verbe: 'incanterLeSort', args: [lanceurId, spellId, ...(supportUid !== undefined ? [cibleId ?? lanceurId, supportUid] : cibleId === undefined ? [] : [cibleId])] }, refus: refusDIncantation(s, lanceur, spell, cibleId, supportUid) };
}

/** Refus d'un Sort sans NI chiffré, connu ou lu, puis d'un Sort d'Arcane ou de Domaine que `lanceur` n'a pas
 *  (`sortsDisponibles`) et ne lit pas à son grimoire (`canCastFromGrimoire`). LDB 46 l.20 ; LDB 47 l.21 ; VDM 02 l.567 */
function refusDuSortIndisponible(lanceur: Combatant, sort: SpellData, cat: Catalogue): RaisonDuRefus | null {
  if (!castInfoIsPrayer(sort) && sort.cn === null) return { motif: 'rituelNoFormula', sort: { id: sort.id } };
  if (sortsOublies(lanceur).has(sort.id)) return { motif: 'sortOublie', qui: nomDe(lanceur), sort: { id: sort.id } };
  if (sortsDisponibles(lanceur, cat).includes(sort.id) || canCastFromGrimoire(lanceur, sort, cat)) return null;
  return sort.family === 'arcane' || sortDeDomaineAccessibleParTrait(sort, cat) ? { motif: 'grimoireRefuse', qui: nomDe(lanceur), sort: { id: sort.id } } : null;
}

/** Refus de `porteur` de jouer en combat l'entrée `entree` du registre sur les arguments `args` : le tour (`refusDuTourDe`), le sien ou celui de
 *  `auTour`, puis
 *  la porte de l'entrée. */
function refusDeLEntree(s: Jeu & Partial<CatalogueDeLaPartie> & { battle: BattleState }, porteur: Combatant, entree: EntreeDuDataset<'actions'> | undefined, args: ContexteDOffre, auTour: Combatant = porteur): RaisonDuRefus | null {
  const horsDuTour = refusDuTourDe(s, auTour.id, { motif: 'horsDuTour', qui: nomDe(porteur) });
  if (horsDuTour) return horsDuTour;
  if (!entree) return { motif: 'sansEntree' };
  const verdict = actionGate(entree.id, { active: auTour, battle: s.battle, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s, catalogue: catalogueDu(s), campaignNarratif: s.campaignNarratif, args });
  return verdict.ok ? null : garanti(verdict.reason, entree.id, 'raison du refus de l’entrée');
}

/** Refus de `porteur` de se remettre de `affliction` (`seRemettre`), hors de l'entrée du registre qui la traite, l'une de ses deux voies
 *  (`autrement`). `coqueId` : le véhicule qui la porte, au tour de `porteur` ou à celui du véhicule quand il n'en a pas. LDB 16 l.66,
 *  l.84 ; MDG 13 l.491, l.588, l.676 */
function refusDeSeRemettre(s: Jeu & Partial<CatalogueDeLaPartie>, porteur: Combatant, affliction: string, coqueId?: string, autrement = false): RaisonDuRefus | null {
  const { battle } = s;
  if (!battle) return { motif: 'personneNAgit' };
  const remises = collectionDuCatalogue('actions', catalogueDu(s)).filter((a) => a.run === 'seRemettre');
  if (coqueId === undefined) return refusDeLEntree({ ...s, battle }, porteur, remises.find((a) => a.rule?.id === affliction && !!a.autrement === autrement), {});
  const auTour = battle.order.includes(porteur.id) ? porteur : garanti(actorIn(s, coqueId), coqueId, 'véhicule secouru');
  return refusDeLEntree({ ...s, battle }, porteur, remises.find((a) => a.candidates === 'etats-de-la-coque'), { crewId: porteur.id, afflictionId: affliction, shipId: coqueId }, auTour);
}

/** Ceux qu'un geste offert peut viser hors combat : le groupe et les PNJ en vue de la scène. */
const presentsHorsCombat = (s: Jeu): readonly Combatant[] => (s.battle ? s.party : [...s.party, ...pnjsEnVue(s).filter((c) => !s.party.some((h) => h.id === c.id))]);

/** Refus de `porteur` de jouer le geste offert `id` sur `cibleId` : en combat, l'entrée du registre de sa part du tour ; hors combat,
 *  son porteur en état d'agir ; un geste à cumul qui prend ses minutes, seulement hors combat (RM 48 l.83) ; puis une cible hors de celles qu'il choisit (`ciblesDuGesteOffert`). Verdict UNIQUE du verbe
 *  `jouerLeGesteOffert` et de son offre (`offresDesGestesOfferts`). MSRC 04 l.211 */
function refusDeJouerLeGesteOffert(s: Jeu & Partial<CatalogueDeLaPartie>, porteur: Combatant, id: string, cibleId: string | undefined): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const { battle } = s;
  const portes = gestesAuGreDe(battle?.combatants ?? [], porteur, cat);
  const offert = portes.find((g) => g.id === id);
  if (!offert) return { motif: 'effetSansGesteOffert' };
  const cout = offert.effet.gesteOffert.cout ?? 'action';
  if (battle && offert.effet.gesteOffert.cumul && offert.effet.gesteOffert.minutes !== undefined) return { motif: 'gesteHorsCombat' };
  const refus = battle
    ? refusDeLEntree({ ...s, battle }, porteur, collectionDuCatalogue('actions', cat).find((a) => a.run === 'jouerLeGesteOffert' && a.coutAction === cout), { gesteOffertId: id })
    : refusHorsDEtatDAgir(porteur, cat) ?? refusDuGesteOffert(porteur, portes, id, s.gameTime, cat) ?? null;
  return refus ?? (ciblesDuGesteOffert(battle, s.scene, voileDuLieu(s, porteur), porteur, offert, cat, s.gameTime, presentsHorsCombat(s)).some((c) => c?.id === cibleId) ? null : { motif: 'sansCandidatDuContexte' });
}

/** Les gestes que les effets de `porteurId` et de la coque qui le porte lui offrent (`gestesAuGreDe`), sur chacune de leurs cibles, chacun nommé, son verbe et son refus. */
export function offresDesGestesOfferts(s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string): (Pick<GesteOffertPorte, 'id' | 'ref'> & { libelle: string } & GesteFermable)[] {
  const porteur = actorIn(s, porteurId);
  return porteur ? gestesAuGreDe(s.battle?.combatants ?? [], porteur, catalogueDu(s)).flatMap((offert) => ciblesDuGesteOffert(s.battle, s.scene, voileDuLieu(s, porteur), porteur, offert, catalogueDu(s), s.gameTime, presentsHorsCombat(s)).map((cible) => ({
    id: offert.id, ref: offert.ref, libelle: cible ? t('offre.gesteSurCible', { geste: offert.effet.label, cible: nomDe(cible) }) : offert.effet.label,
    geste: { verbe: 'jouerLeGesteOffert' as const, args: [porteurId, offert.id, ...(cible ? [cible.id] : [])] }, refus: refusDeJouerLeGesteOffert(s, porteur, offert.id, cible?.id),
  }))) : [];
}

/** Ouvre l'étape du Test, ou de l'`autrement`, qui retire l'État `etat` de l'actif `active` (`etapeDeLiberation`).
 *  LDB 16 l.66, l.84 ; EDOC 07 l.180-182 */
function ouvrirLaRecuperation(get: Get, set: Set, active: Combatant, etat: string, autrement: boolean): void {
  const step = etapeDeLiberation(get, active, etat, { id: idDansLaSequence(get, 'liberation'), annulable: {} }, autrement);
  if (step) ouvrirLEtape(get, set, step, t('fenetre.recuperation'));
}

/** `marin` avance l'ouvrage d'un Critique du véhicule `coque` (`etapeDeLOuvrage`), ou combat son État `etat` : une Action de plus au compte des Rounds que l'État demande (`tache`), le
 *  dernier ouvrant son Test (`etapeDeRecuperation`). MDG 13 l.491, l.588, l.676, l.692 */
function secourirLaCoque(get: Get, set: Set, marin: Combatant, etat: string, coque: Combatant): void {
  const { catalogue } = get();
  const entite = garanti(entiteDAction(collectionDuCatalogue('actions', catalogue).find((a) => a.candidates === 'etats-de-la-coque')?.id), etat, 'action de secours');
  if (coque.critEntriesSuffered?.includes(etat)) {
    const ouvrage = etapeDeLOuvrage(get, coque, etat, [marin], { annulable: {}, meta: { source: entite } });
    if (ouvrage) ouvrirLEtape(get, set, ouvrage, t('fenetre.recuperation'));
    return;
  }
  const rounds = (marin.tache?.etat === etat ? marin.tache.rounds : 0) + 1;
  if (rounds < (entreeDe('etats', etat, catalogue)?.recover?.rounds ?? 1)) {
    const faits = payerLesActions(get, set, [marin.id], entite);
    garanti(inBattleId(get().battle, marin.id), marin.id, 'marin à la tâche').tache = { etat, rounds };
    set(touchActors(get()));
    journaliser(get, set, [entreeDeGeste({ id: marin.id, nom: nomDe(marin) }, { verbe: 'joue', entite }), ...faits], 'detail', { actorId: marin.id, entite });
    return;
  }
  const step = etapeDeRecuperation(get, coque, etat, {
    id: idDansLaSequence(get, 'liberation'), kind: 'liberation', label: t('fenetre.recuperation'), meta: { source: entite }, annulable: {},
  }, { equipage: { membres: [marin] } });
  if (step) ouvrirLEtape(get, set, step, t('fenetre.recuperation'));
}

/** Le verdict de l'ENTRÉE du registre (`actionGate`) que ce commit exécute, lu au commit comme à l'offre.
 *  Quand l'acteur est piloté (`controlsCombatant`), `refuserGesteDuSiege` dit le refus au siège qui a agi.
 *  `true` = refusé. */
function refuseParSonEntree(get: Get, set: Set, entree: string, active: Combatant, battle: BattleState, args?: ContexteDOffre): boolean {
  const verdict = actionGate(entree, { active, battle, scene: get().scene, netMode: get().net.mode, gameTime: get().gameTime, state: get(), catalogue: get().catalogue, campaignNarratif: get().campaignNarratif, args });
  if (verdict.ok) return false;
  if (controlsCombatant(get(), active)) refuserGesteDuSiege(get, set, verdict.reason!);
  return true;
}

/** L'Animosité que le héros qui vient de sacrifier son Destin peut acquérir envers le tueur `foeId`. ADE II 09 l.15 */
function animositeDuDestin(get: Get, set: Set, hero: Combatant, foeId: string | undefined): void {
  const tueur = foeId === undefined || foeId === hero.id ? undefined : porteurParId(get(), foeId);
  if (tueur) testerLAnimosite(get, set, hero, ciblesDAnimositeAcquise(hero, tueur, get().catalogue));
}

/** Hors bataille, le Destin résolu du héros `heroId` rend la main à ce qui l'attendait : la série d'attaques subies
 *  ouverte (`poursuivreLaSerie`), sinon l'opération dont la passe l'a ouvert (`reprendreLOperationApresLeDestin`), puis la
 *  défaite du groupe, si son choix la différait (`defaite`, `checkPartyWiped`). LDB 17 l.29-32 ; MDG 15 l.145 */
function reprendreHorsBatailleApresLeDestin(get: Get, set: Set, heroId: string, issue: ChoixDesFenetres['destin']['issue'], defaite: boolean): void {
  set(touchActors(get()));
  if (get().serieSubie) jouerFlowEntier(poursuivreLaSerie(get, set));
  else {
    reprendreLOperationApresLeDestin(get, set, heroId, issue);
    if (defaite) checkPartyWiped(get, set);
  }
}

/** La bataille reprend après le Destin : la limite de Round qu'il tenait ; sinon l'issue, que le Destin différait
 *  (`checkBattleOver`, #4860), puis le tour adverse (`resumeEnemyTurn`). Avant les Dégâts, la touche suspendue a d'abord
 *  rejoué son coup entier, après-coup compris (`reprendreApresSauvegarde`). */
function reprendreApresLeDestin(get: Get, set: Set): void {
  if (!reprendreLaLimiteDuRound(get, set) && !checkBattleOver(get, set)) resumeEnemyTurn(get, set);
}

/** Où chaque geste d'altitude mène l'appareil, en pieds, 0 au sol. EER 014 l.11 ; DPG 28 l.19 ; DPG 29 l.21 */
const ALTITUDES_DES_GESTES = {
  decollage: (get, coque) => altitudeDuDecollage(coque, get().catalogue),
  atterrissage: () => 0,
  'prendre-de-l-altitude': (get, coque) => altitudeDuMouvement(get, coque, 'haut'),
  'perdre-de-l-altitude': (get, coque) => altitudeDuMouvement(get, coque, 'bas'),
} satisfies Record<string, (get: Get, coque: Combatant) => number>;

/** Le pilote actif mène son appareil à l'altitude de son `geste`, de son Mouvement ; ce qu'il porte arrive avec lui, sur des
 *  cases libres à cette altitude. Quitter le sol ou s'y poser demande un Test. DPG 28 l.19 ; DPG 29 l.21, l.58 */
function piloterLAppareil(get: Get, set: Set, geste: keyof typeof ALTITUDES_DES_GESTES): void {
  const { battle, scene, catalogue: cat } = get();
  const active = battle && !battle.over ? activeCombatant(battle) : undefined;
  if (!battle || !active || refuseParSonEntree(get, set, geste, active, battle)) return;
  const { coque, pilotes } = garanti(appareilAuxCommandes(battle, active, cat), active.id, 'aéronef aux commandes');
  const pieds = ALTITUDES_DES_GESTES[geste](get, coque);
  if (geste === 'decollage' && !pieds) return void refuserGesteDuSiege(get, set, { motif: 'plafondNul' });
  const aBord = new Set([coque.id, ...(coque.crewIds ?? [])]);
  const arrives = battle.combatants.map((c) => (aBord.has(c.id) ? { ...c, altitude: pieds || undefined } : c));
  if (!(pieds && porteParLaScene(coque, cat)) && !planifierTranslationFormation(arrives, scene, aBord)((p) => p)) return void refuserGesteDuSiege(get, set, { motif: 'pose', pose: 'occupee', navire: nomDe(coque) });
  set({ battle: { ...battle, ...prendreLeMouvementDuPilote(battle, active, echelleDe(scene), cat) } });
  if (geste === 'decollage' || geste === 'atterrissage') return changerDAltitude(get, set, coque, pilotes, pieds);
  journaliser(get, set, atteindreLAltitude(get, set, coque.id, pieds), 'deplacement', { actorId: coque.id, extra: [evDuGeste('deplacement', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: geste } })] });
}

/** L'actif prend son Action pour ordonner à la coque qu'il mène de plonger ou de remonter. DPG 30 l.107-115 */
function ordonnerParLaBarre(get: Get, set: Set, sens: 'plonger' | 'remonter'): void {
  const barre = barreDuGeste(get());
  if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
  const { active, battle } = barre;
  const { catalogue } = get();
  const action = garanti(actionDuVerbe(catalogue, sens), sens, 'action de plongée');
  if (refuseParSonEntree(get, set, action, active, battle)) return;
  const paye = payerLesActions(get, set, [active.id], entiteDAction(action));
  journaliser(get, set, paye, 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: action } })] });
  ordonnerLaProfondeur(get, set, garanti(coqueQuiPlonge(battle, active, catalogue), active.id, 'coque qui plonge'), sens);
}

/** OUVERTURE partagée d'un Test d'équipage MULTI (MDG 14) : contributeurs par rôle (`crewTestContributors` —
 *  UN jet par poste, PJ interactifs, l.9/39/41), Manque de bras (l.55) et DR plats (`drPlatsDEquipage`) dérivés du
 *  navire. SOURCE UNIQUE des flux jumeaux (manœuvre / bordée) — le pending appelant y ajoute ses champs propres
 *  (turnSteps, targetId+side). `null` si aucun rôle tenu. */
function openCrewTestPending(get: Get, ship: Combatant, testTypeId: string): {
  participants: ShipManeuverParticipant[];
  essentialRoleId?: string;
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
      contexte: 'equipage',
      cumul: (battle.crewActed?.[ship.id] ?? []).includes(a.crew.id), // déjà engagé dans un Test ce Round → cumul +2 crans (l.53)
      ...(refus != null ? ligneSansJet(refus) : { result: null }),
    });
  });
  const extraDR = drPlatsDEquipage(get, ship, testTypeId);
  return {
    participants, essentialRoleId,
    undercrew: shipUndercrew(get, ship, battle.combatants),
    ...(extraDR ? { extraDR } : {}),
  };
}

/** La rangée du pilote `pilote` à la pointe de vitesse de son aéronef `coque`. DPG 21 l.159 ; DPG 29 l.58 */
function rangeeDuPilote(get: Get, battle: BattleState, coque: Combatant, pilote: Combatant): ShipManeuverParticipant {
  return {
    id: pilote.id, interactive: true, essential: true, navigation: navigationDuNavire(get, coque), contexte: 'pointeDeVitesse',
    roleId: garanti(entreeDe('crewTestTypes', 'manoeuvre', get().catalogue), 'manoeuvre', 'type de Test d’équipage').essential.id,
    cumul: (battle.crewActed?.[coque.id] ?? []).includes(pilote.id), result: null,
  };
}

/** Les lignes de DR que les circonstances du tir posent au Test d'équipage d'une bordée : la visibilité, sous le regard du
 *  chef de batterie, et le tir en vol. MDG 14 l.128 ; LDB 85 l.439 ; CRB 115 l.110 */
function circonstancesDeLaBordee(get: Get, ship: Combatant, target: Combatant): LigneDeDR[] {
  const { scene, battle, catalogue } = get();
  const chef = battle && chefDeBatterie(get, ship, battle);
  const enVol = (ship.altitude ?? 0) > 0 ? ligneDeRegle('tir-en-vol', 'tir-en-vol', undefined, catalogue) : null;
  return [...modificateursDeVisibiliteDuTir(get, chef ?? ship, distanceDeCombat(scene, ship, target, catalogue) * sceneMetresPerTile(scene)), ...(enVol ? [ligneAuDR(enVol)] : [])];
}

/** Le membre du groupe qui tient le rôle d'Artilleur de `ship` et dirige sa batterie. MDG 14 l.9, l.39 */
function chefDeBatterie(get: Get, ship: Combatant, battle: BattleState): Combatant | undefined {
  const duGroupe = new Set(get().party.map((h) => h.id));
  return shipCrewAssignments(ship, battle.combatants, 'batterie', navigationDuNavire(get, ship), get().catalogue)
    .find((a) => a.roleId === 'artilleur' && duGroupe.has(a.crew.id))?.crew;
}

/** Les pièces qu'une prise de place à bord de `vehicule` met en main, chacune admise : à `c`, celles de `postes` et celle de l'allié
 *  `avec` ; à l'allié, celle de `c` (`piecesDeLEchange`). `null` si l'un d'eux est retenu. EW 16 l.31 ; LDB 40 l.25-31 ; LDB 41 l.76 */
function franchirLEchange(get: Get, set: Set, c: Combatant, vehicule: Combatant, avec: Combatant | undefined, postes: readonly ShipPoste[], reprise: GesteRetenu): { pieces: (PieceEchangee & { passe: LaissezPasser })[] } | null {
  const echange = avec ? piecesDeLEchange(vehicule, c, avec) : [];
  const siennes = [...new Set([...postes, ...echange.flatMap((p) => (p.servant === c ? [p.poste] : []))])];
  const cedees = echange.filter((p) => p.servant !== c);
  const faits = cedees.length ? [portDe(cedees.map((p) => p.poste.item))] : [];
  const passe = franchirLaPorte(get, set, c, siennes.length ? [portDe(siennes.map((p) => p.item))] : [], reprise);
  if (!passe) return null;
  const deLAllie = !avec || !cedees.length || refuseParSonDieu(get, set, avec, faits) ? null : franchirLaConscience(get, set, avec, faits);
  if (cedees.length && !deLAllie) return null;
  return { pieces: [...siennes.map((poste) => ({ servant: c, poste, passe })), ...(deLAllie ? cedees.map((p) => ({ ...p, passe: deLAllie })) : [])] };
}

/** Le laissez-passer de la bordée de `ship` sur `target` : `franchir` juge chaque servant qui tire une pièce du bord `side`
 *  sur ceux que son coup atteint et sur les pièces qu'il prend en main (`changerDePiece`) ; `null` dès qu'un seul est retenu, ou sans pièce servie. LDB 40 l.25-31 ; MDG 14 l.39, l.128 */
function franchirLaBordee(get: Get, ship: Combatant, target: Combatant, side: FireArc, franchir: (tireur: Combatant, faits: FaitAccompli[]) => LaissezPasser | null): LaissezPasser | null {
  const visee = batteryBlock(get, ship, target, side);
  const pieces = 'refus' in visee ? [] : piecesDuBord(get().scene, get().battle, ship, visee.postes, get().catalogue);
  let passe: LaissezPasser | null = null;
  for (const tireur of new Set(pieces.map((p) => p.tireur))) {
    const siennes = pieces.filter((p) => p.tireur === tireur);
    const atteints = new Set(siennes.flatMap((p) => atteintsDuCoup(get, tireur, target, p.weapon)));
    const prises = (ship.postes ?? []).filter((poste) => poste !== tireur.mannedPoste && poste.crewIds?.[0] === tireur.id && siennes.some((p) => p.posteUid === poste.item.uid));
    passe = franchir(tireur, [...[...atteints].map(agressionDe), ...(prises.length ? [portDe(prises.map((poste) => poste.item))] : [])]);
    if (!passe) return null;
  }
  return passe;
}

/**
 * APPLIQUE une bordée (MDG 14 l.128), à la clôture de son Test d'équipage (`jetValider('tirDeBatterie')`), que le siège ou
 * l'IA (`tirerLaBordeeDeLIA`) l'ait joué. Chaque pièce du bord qui voit la cible à sa portée (`batteryBlock`) a fait feu : elle se décharge (LDB 62 l.335) ; chaque
 * coup, touché ou raté, passe ensuite par la couture du coup (`jouerLesTirsDeBordee` → `applyAttackResult`), qui
 * le résout selon sa cible et consomme la munition. NE touche PAS au pending ni à `crewActed`. Rend `true` quand
 * un coup a suspendu la résolution (ses suivants reprennent à la fermeture de sa fenêtre).
 */
function applyBatteryVolley(get: Get, set: Set, ship: Combatant, target: Combatant, side: FireArc, dr: number, success: boolean, passe: LaissezPasser): boolean {
  const battle = get().battle;
  if (!battle) return false;
  const crew = (ship.crewIds ?? []).map((id) => inBattleId(battle, id)).filter((c): c is Combatant => !!c);
  const visee = batteryBlock(get, ship, target, side);
  const shots = resolveVolley(ship, 'postes' in visee ? visee.postes : [], dr, success, crew, { merScale: isMerScene(get().scene) }, get().catalogue);
  for (const s of shots) { // la PIÈCE a fait feu (l.128), touchée ou non
    const poste = ship.postes?.find((pp) => pp.item.uid === s.posteUid);
    if (poste) unloadWeapon(undefined, undefined, poste);
  }
  const chef = chefDeBatterie(get, ship, battle);
  journaliser(get, set, [], 'tir', { extra: [evDuGeste('tir', { id: ship.id, nom: nomDe(ship) }, {
    verbe: 'lacherLaBordee', bord: side, cible: { id: target.id, nom: nomDe(target) }, pieces: shots.length,
    ...(chef ? { chef: { id: chef.id, nom: nomDe(chef) } } : {}),
  }, entiteDAction('bordee'))] });
  return jouerLesTirsDeBordee(get, set, { passe, targetId: target.id, actedAvant: get().battle!.acted, tirs: shots.map((s) => ({ tireurId: s.tireur.id, weapon: s.weapon, issue: s.issue })) });
}

/**
 * SURPRISE NAVALE (couche Mer) traduite en AVANTAGE DE POSITION — PAS de tour gratuit (une coque n'a ni Action ni
 * psychologie ; l'État Surpris LDB 16 ne s'y transpose pas → arbitrage sobre, maison). L'assaillant NON repéré a eu le
 * temps de se PLACER : chaque coque ambusher se rapproche à ~portée MOYENNE du canon (75 m, MDG 12 l.403) de sa
 * cible et vire pour amener son bord le plus armé EN BATTERIE. Repérés (Perception réussie, `noSurprise`) → non appelée :
 * placement authoré (~150 m, aucun avantage). Mute pos + facing.
 */
function applyNavalSurprisePosition(get: Get, set: Set, surprisedSide: 'groupe' | 'ennemis'): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene) return;
  const campSurpris = surprisedSide === 'groupe' ? 'groupe' : 'hostile';
  const ambushers = battle.combatants.filter((c) => estNavire(c, cat) && campOf(c) !== campSurpris && c.pos);
  const victims = battle.combatants.filter((c) => estNavire(c, cat) && campOf(c) === campSurpris && c.pos);
  if (!ambushers.length || !victims.length) return;
  const mpt = sceneMetresPerTile(scene);
  const gap = Math.max(1, Math.round(75 / mpt)); // ~portée moyenne du canon (MDG 12 l.403)
  const facing = { ...get().facing };
  for (const amb of ambushers) {
    const victim = victims.reduce((a, b) => (distanceAuSol(scene, corpsDe(amb)!, corpsDe(b)!, cat) < distanceAuSol(scene, corpsDe(amb)!, corpsDe(a)!, cat) ? b : a));
    const vise = corpsDe(victim)!;
    // Rapprochement le long de l'axe ambusher→victime, arrêt à ~`gap` cases (jamais plus près, jamais hors de la zone jouable).
    const depart = corpsDe(amb)!, arrivees: { x: number; y: number }[] = [];
    let corps = depart;
    for (;;) {
      const { gx, gy } = DIR8_DELTA[secteurDe(directionDesCorps(scene, corps, vise, cat))];
      const pas = { ...corps, pos: { x: corps.pos.x + gx, y: corps.pos.y + gy } };
      if (distanceAuSol(scene, pas, vise, cat) < gap || !dansLaZoneJouable(scene, pas.pos.x, pas.pos.y)) break;
      corps = pas;
      arrivees.unshift(pas.pos);
    }
    arrivees.some((p) => translaterFormation(battle.combatants, scene, [amb.id, ...amb.crewIds ?? []], decalage(p.x - depart.pos.x, p.y - depart.pos.y)));
    // Bord le plus armé DÉJÀ aligné en batterie sur la victime (l'assaillant a choisi son bord d'attaque).
    const primary = mostArmedSide(piecesQuiTirent(get, amb));
    if (primary) facing[amb.id] = headingToBear(primary, secteurDe(directionDesCorps(scene, corpsDe(amb)!, vise, cat)));
    battle.log = prolonger(get(), battle.log, [evDuGeste('detail', { id: amb.id, nom: nomDe(amb) }, { verbe: 'surgir', cible: { id: victim.id, nom: nomDe(victim) } })]);
  }
  set({ facing, battle: { ...battle } });
  for (const amb of ambushers) autoFormCrews(battle.combatants, scene, (h) => facing[h.id], get().catalogue, amb); // TOS 24 l.9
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

/** Un segment du Mouvement de l'actif `c`, de `cout` cases (`menerLeCouple`). Mouvement décomposable : le joueur peut
 *  re-cliquer une case OU enchaîner une Action. Le PREMIER segment du Tour capture l'état positionnel d'avant, que
 *  `annulerLeDeplacement` restaure tant qu'aucune Action n'a été prise, sauf quand un effet de ce déplacement a joué. */
function jouerLeSegment(get: Get, set: Set, c: Combatant, chemin: Pt[], traversees: Pt[], cout: number): void {
  const battle = garanti(get().battle, c.id, 'combat du déplacement');
  const moveSnapshot = segmentJoue(battle) ? battle.moveSnapshot ?? null : captureMoveSnapshot(battle, get().facing);
  const fuit = fuitSonAdversaire(battle, c, chemin[chemin.length - 1], echelleDe(get().scene));
  const definitif = menerLeCouple(get, set, c, chemin, traversees);
  const apres = garanti(get().battle, c.id, 'combat du déplacement');
  set({ battle: { ...apres, ...depenserLeMouvement(apres, c, cout, get().catalogue, fuit), trajetDuTour: [...(apres.trajetDuTour ?? []), ...traversees], moveSnapshot: definitif ? null : moveSnapshot, action: null, reachable: new Map(), preview: null } });
  bus.emit(EVT.SCENE_DIRTY);
}

/** Le Test du `saut` de l'actif `c`, sa place prise ou quittée d'avance : manqué, il en tombe, en `vers` si la case est dite.
 *  EDOC 07 l.326-330 ; EW 19 l.13 */
function sauterEnMarche(get: Get, set: Set, c: Combatant, { regle, test, chute }: ReturnType<typeof sautEnMarche>, vers?: Pt): void {
  const cat = get().catalogue;
  sealApproachMoves(get, set, c);
  set({ battle: { ...garanti(get().battle, c.id, 'combat du saut en marche'), moveSnapshot: null } });
  openSkillTest(get, set, { ...test, stake: derivedStake({ kind: 'regle', id: regle }, cat) }, combatConditionCtx(c, {}), EMPTY_FLOW,
    flowFromEffects<Effect>([{ type: 'fall', target: 'heros', heroId: c.id, metres: chute, ...(vers ? { to: vers } : {}) }]), { actorId: c.id });
}

/** Joue le saut `saut` de l'actif `c` : sans Test, un segment de son Mouvement ; sinon il prend l'Action, sauf gratuit
 *  (`SautDuTour.prendLAction`), et le Test (`testDuCavalier`) dont l'échec le fait tomber ferme l'annulation du
 *  déplacement. LDB 15 l.76 ; LDB 14 l.179 ; CRB 032 l.21, l.39 ; CRB 034 l.17 ; CRB 036 l.239 */
function jouerLeSaut(get: Get, set: Set, c: Combatant, { arrivee, cases, plan, prendLAction }: SautDuTour): void {
  const depart = { ...garanti(c.pos, c.id, 'case du sauteur') };
  const chemin = [depart, { ...arrivee }];
  const survolees = [depart, ...tilesBetween(depart, arrivee), { ...arrivee }];
  if (plan.kind === 'free') return jouerLeSegment(get, set, c, chemin, survolees, cases);
  const fuit = fuitSonAdversaire(garanti(get().battle, c.id, 'combat du saut'), c, arrivee, echelleDe(get().scene));
  menerLeCouple(get, set, c, chemin, survolees);
  if (!prendLAction) sealApproachMoves(get, set, c);
  const b = prendLAction ? markActed(get, set) : garanti(get().battle, c.id, 'combat du saut');
  set({ battle: { ...b, ...depenserLeMouvement(b, c, cases, get().catalogue, fuit), trajetDuTour: [...(b.trajetDuTour ?? []), ...survolees], moveSnapshot: null, action: null, reachable: new Map(), preview: null } });
  bus.emit(EVT.SCENE_DIRTY);
  const { test, reussite, echec } = plan.flow;
  openSkillTest(get, set, testDuCavalier(b, c, test, get().catalogue), combatConditionCtx(c, {}, faitsDuLieu(get)), reussite, echec, { actorId: c.id });
}

/** Ce qu'un clic-sol REFUSÉ dit au joueur, par raison du résolveur (`resolveMovement`). Les raisons
 *  ABSENTES sont des verrous structurels (pas de combat/scène, ciblage armé, tour d'un autre joueur,
 *  Engagement — routé vers le Désengagement avant d'arriver ici) : elles ne répondent à aucun geste, et
 *  ne disent donc rien. */
const REFUS_DEPLACEMENT: Partial<Record<MovementBlockReason, (get: Get, active: Combatant) => RaisonDuRefus>> = {
  horsDePortee: () => ({ motif: 'caseHorsDAtteinte' }),
  montureEnFuite: (_get, active) => ({ motif: 'montureEmportee', qui: nomDe(active) }),
  mouvementEpuise: (get, active) => refusDuMouvementImpose(garanti(get().battle, active.id, 'combat du déplacement'), active, get().catalogue) ?? { motif: 'mouvementEpuise', qui: nomDe(active) },
  mouvementEntrelace: (_get, active) => ({ motif: 'mouvementEntrelace', qui: nomDe(active) }),
  piedATerreRequis: () => ({ motif: 'piedATerreRequis', action: { id: 'pied-a-terre' } }),
  surLaParoi: (_get, active) => ({ motif: 'surLaParoi', qui: nomDe(active) }),
  sansChemin: () => ({ motif: 'caseSansChemin' }),
  courseNonArmee: () => ({ motif: 'courseNonArmee' }),
  cibleImposee: (get, active) => refusHorsDeLaCibleImposee(active, garanti(cibleImposee(get(), () => voileDuLieu(get(), active), active, get().catalogue), active.id, 'cible imposée'), 'frenesieDoitCharger', get().catalogue),
};

/**
 * « Retirez un État » par Détermination, SOURCE UNIQUE des deux dépenses (l'actif du tour, un porteur par id). Rend
 * `false` quand la dépense n'a rien levé : le point n'est alors pas débité. Un État porté par un canal passif
 * (`derivedFrom`) suspend sa source (`suspendSource`) le temps de la fenêtre (`fenetreDetermination`) ; ce que la
 * suspension n'a pas emporté d'un pion partagé avec une cause native, le retrait l'emporte, verrou compris quand la
 * dépense le dit (`verrouCompris`). Un État natif qui revient si sa cause tient (`EtatData.revientSiSaCauseTient`) et
 * dont le verrou tient est mis de côté sur la même fenêtre (`ActiveEffect.etatMisDeCote`). Le refus
 * (`raisonRefusDetermination`) est évalué d'abord ; le soin que l'État déclare (`EtatData.resolveHeals`) précède le
 * retrait, et se reprend si rien n'est levé. LDB 17 l.61 ; LDB 16 l.115, l.117 ; LDB 18 l.15 ; LDB 72 l.28 ;
 * CRB 025 l.11 ; CRB 042 l.33, l.137
 */
function retireEtatParDetermination(c: Combatant, conditionName: string, now: number, a: Applique, cat: Catalogue): boolean {
  if (raisonRefusDetermination(c, conditionName, cat)) return false;
  const avant = stacks(c, conditionName, cat);
  const soigne = soinDeDetermination(c, conditionName, cat);
  const soin: Applique = [];
  const retrait: Applique = [];
  const avantLeSoin = { ...c.wounds };
  if (soigne > 0) applyHealWounds(c, soigne, soin, { wake: false }, cat);
  const inst = c.conditions.find((x) => x.id === conditionName);
  const src = inst?.derivedFrom?.src;
  const rechute = !src && inst && entreeDe('etats', conditionName, cat)?.revientSiSaCauseTient && raisonVerrouEtat(inst, c, cat);
  const fenetre = src || rechute ? fenetreDetermination(c, conditionName, now, cat) : undefined;
  const miseDeCote = rechute && fenetre && inst ? { label: 'Détermination (conscience)', bonus: 0, duration: fenetre, effectId: determinationWindowId(conditionName), etatMisDeCote: structuredClone(inst) } : undefined;
  if (miseDeCote) applyActiveEffect(c, miseDeCote, retrait, cat);
  if (src && fenetre) {
    // GRANULAIRE (#1695) : « Retirez un État » (LDB 17 l.61) — une source qui en porte PLUSIEURS
    // (Transmutation de Chamon : Aveuglé, Assourdi, Sonné) ne perd que celui que la dépense vise.
    suspendSource(c, src, fenetre, 'Détermination (conscience)', determinationWindowId(conditionName), conditionName);
    retrait.push(...syncDerivedConditions(c, cat));
  }
  // LDB 17 l.61 ; Lustria 86 l.90
  const pions = effetsAgissants(c).some((e) => e.retraitParDetermination === conditionName) ? stacks(c, conditionName, cat) : 1;
  const portee = depenseOfferteDe('determination', 'retirerUnEtat', cat)?.verrouCompris ? 'verrouCompris' : 'natifs';
  if (stacks(c, conditionName, cat) >= avant) retrait.push(...retirerLEtat(c, conditionName, pions, cat, undefined, portee));
  const retire = stacks(c, conditionName, cat) < avant;
  if (!retire && miseDeCote) removeActiveEffects(c, (e) => e === miseDeCote, retrait, cat);
  // ATOMICITÉ : le point n'est pas débité quand rien n'est levé (appelants) — le soin ne doit pas rester
  // non plus. Reste ici le retrait qu'un PLANCHER de pions dérivés refuse (`retireEtat`).
  if (!retire && soigne > 0) {
    c.wounds = avantLeSoin;
    syncDerivedConditions(c, cat);
  }
  if (retire) a.push(...soin, ...retrait);
  return retire;
}

/** Les options de la dépense d'un Point de Détermination. LDB 17 l.59-61 ; LDB 09 l.487 */
export type OptionDeDetermination = 'immuniserALaPsychologie' | 'ignorerLesCritiques' | 'ignorerLIvresse' | 'retirerUnEtat';

/** Dépense d'un Point de Détermination de `c` pour `option`, l'État `etat` pour le retrait : les lignes du journal, ou
 *  `null` quand rien n'est levé et que le point n'est pas débité. Le verdict (`refusDeDetermination`) précède. */
function depenseDeDetermination(c: Combatant, option: OptionDeDetermination, etat: string | undefined, now: number, cat: Catalogue, auTestEtendu = false): EntreeDuJournal[] | null {
  const entite = entiteDAction(actionDuVerbe(cat, option));
  const dite = (depense: FaitApplique) => entreeDeFait(c, depense, entite && { entite });
  switch (option) {
    case 'immuniserALaPsychologie': {
      const sortie: Applique = [];
      const depense = spendResolveForPsychImmunity(c, sortie);
      return depense && [dite(depense), ...sortie];
    }
    case 'ignorerLesCritiques': {
      const depense = garanti(varierLaReserve(c, 'determination', -1), c.id, 'Point de Détermination dépensé');
      const sortie: Applique = [];
      if (!auTestEtendu) poseDeterminationCanceller(c, { scale: 'rounds', left: 1 }, 'Détermination (Critique)', sortie, cat);
      return [dite(depense), ...sortie];
    }
    case 'ignorerLIvresse': {
      const depense = garanti(varierLaReserve(c, 'determination', -1), c.id, 'Point de Détermination dépensé');
      suspendSource(c, SOURCE_DE_L_IVRESSE, { scale: 'rounds', left: 2 }, 'Détermination (ivresse)', 'determination-ivresse');
      return [dite(depense)];
    }
    case 'retirerUnEtat': {
      const sortie: Applique = [];
      const retire = retireEtatParDetermination(c, garanti(etat, c.id, 'État retiré par Détermination'), now, sortie, cat);
      if (!retire) return null;
      const depense = garanti(varierLaReserve(c, 'determination', -1), c.id, 'Point de Détermination dépensé');
      return [dite(depense), ...sortie];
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

/** L'Initiative de l'ouverture déterminée : l'ordre se pose (`combatOrder`), sans les objets inanimés hors coque, qui restent
 *  ciblables dans `battle.combatants` (`isInanimate`), ses égalités exactes se départagent (`ouvrirLeDepartage`), puis
 *  l'ouverture du combat se poursuit. LDB 13 l.31 ; CRB 033 l.29 ; MDG 14 ; LDB 62 l.331 */
function reprendreLOuverture(get: Get, set: Set, ouverture: NonNullable<PendingCascade['ouvertureDuCombat']>): void {
  const { battle, scene, catalogue } = get();
  if (!battle || !scene) return;
  if (!battle.order.length) {
    const sansTour = new Set(battle.combatants.filter((c) => isInanimate(c) && !isVehicle(c)).map((c) => c.id));
    const order = combatOrder(battle.combatants, isMerScene(scene), catalogue).filter((id) => !sansTour.has(id));
    set({ battle: { ...battle, order, baseOrder: order } });
    if (ouvrirLeDepartage(get, set, { ouvertureDuCombat: ouverture })) return;
  }
  poursuivreLOuverture(get, set, ouverture);
}

/** L'ouverture d'un combat dont l'ordre est posé : effets « début de combat », météo, Vents, orage, Surprise, crochets du
 *  Round 1, puis la pause de début de Round une fois la séquence d'ouverture close (borne `roundBoundary`). LDB 13 l.21-23 ;
 *  LDB 17 l.25 ; LDB 46 l.179-190 ; EDOC 8 l.82 ; MDG 13 l.185 */
function poursuivreLOuverture(get: Get, set: Set, { surprise }: NonNullable<PendingCascade['ouvertureDuCombat']>): void {
  const battle = get().battle;
  if (!battle) return;
  const auJournal = (entree: EntreeDuJournal, c?: Combatant) => { const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, [ev('detail', entree, c?.id)]); };
  // EW 18 l.9
  for (const c of battle.combatants) for (const { id, remiseAuCombat } of c.jauges ? jaugesTenues(c, get().catalogue) : []) if (remiseAuCombat) delete c.jauges![id];
  emitCombatEvent('onCombatStart', {
    get, set, battle, sink: auJournal,
    audience: battle.combatants.filter((c) => !isOutOfAction(c, get().catalogue)),
  });
  stampEnvWeatherAtCombatStart(get, set);
  gaterLaPoudreAuDebutDuCombat(get, set);
  if ((regleActive('vents-tourbillonnants', get().catalogue) ?? 'off') !== 'off') tirerLesVents(get, set);
  startleOnStormAtCombatStart(get, set);
  if (surprise) { if (isMerScene(get().scene)) applyNavalSurprisePosition(get, set, surprise); else applySurprise(get, set, surprise); }
  fireRoundStartTriggers(get, set, auJournal);
  bornerLaSequenceOuverte(get, set, { roundBoundary: true });
  if (!get().pendingCascade) enterRoundStartPause(get, set);
}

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
  // de reprendre la route — no-op en combat (`combatEndBoundary` gère la défaite via `battle`). Sous une défaite DÉJÀ
  // constatée, la séquence parquée depuis va au bout, comme son pilote (`piloteImmediat`).
  const dejaAneanti = get().partyWiped;
  if (done && checkPartyWiped(get, set)) { if (dejaAneanti) reprendreLaPile(get, set); return; }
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
  if (done?.purpose === 'night' && done.restNights && done.restNights.nightsLeft > 0) { continueRestNights(get, set, done.restNights, done.participants); handled = true; }
  else if (done?.purpose === 'travelDay') {
    handled = true;
    // Une journée que l'effet d'un péril a menée hors de sa scène est un voyage interrompu, dans tout milieu. #4115
    if (parqueeHorsDeSaScene(get(), done)) set({ travelPlan: { ...get().travelPlan!, interrupted: true } });
    if (get().travelPlan?.river) continueRiverDayAfterCascade(get, set, done);
    else if (get().travelPlan?.air) continueAirDayAfterCascade(get, set, done);
    else if (get().travelPlan?.sea) continueSeaDayAfterCascade(get, set);
    else travelFlow.continueTravelDayAfterCascade(get, set, done);
  }
  // Exposition hydrique fluviale (MSRC 16) surfacée APRÈS le jour (#344) : la clôture reprend la fin du
  // jour (halte de nuit / arrivée), DIFFÉRÉE le temps du Test de Résistance — sinon le Repos et l'Exposition
  // se court-circuitent et la journée suivante ne se ré-arme jamais (patron du sibling `seaScorbut`).
  else if (done?.purpose === 'riverExposure') { continueRiverDayAfterExposure(get, set, done); handled = true; }
  else if (done?.purpose === 'airHealth') { continueAirDayAfterHealth(get, set, done); handled = true; }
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
  // slot la reçoit à son tour (`confierLaBorne`). #5167
  if (done?.travelHalt) {
    if (!confierLaBorne(get, set, { travelHalt: true })) travelFlow.continueTravelAfterNight(get, set);
    handled = true;
  }
  // La SUITE confiée à la séquence (#5904, `effets/suites.confierLaSuite`) : la continuation de l'appelant, pas un
  // dénouement — elle ne retient pas la reprise de l'IA.
  if (done?.apresSequence) jouerLesClotures(get, set, done.apresSequence);
  // Fin de combat : l'écran de victoire/défaite prend la main. EXCLUSION MÉTIER déclarée avec les deux
  // bornes suivantes (jamais un accident de chaîne) — combat TERMINÉ ⇒ ni tour à reprendre, ni Round
  // suivant à ouvrir.
  if (done?.ouvertureDuCombat) { reprendreLOuverture(get, set, done.ouvertureDuCombat); handled = true; }
  if (done?.relanceDInitiative) { reprendreLaRelance(get, set, done.relanceDInitiative); handled = true; }
  if (done?.combatEndBoundary) { finishCombatEnd(get, set, done.combatEndBoundary); handled = true; } // Tests de fin de combat clos → écran de victoire/défaite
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
  else if (done?.repriseDuRound) { jouerLaFinDuRound(get, set, done.repriseDuRound); handled = true; }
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

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['victimeDuTir'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    /** Le dé de la victime est tombé : le coup reprend à sa résolution, sur celui que sa face désigne. LDB 14 l.106, l.116 ;
     *  CRB 036 l.203 */
    victimeDuTir: (get, set, step) => {
      const hasard = step.meta?.tirAuHasard;
      if (!hasard || !step.de?.result) return;
      const suspendu = resoudreLeCoup(get, set, hasard.pa, hasard.parmi[step.de.result.total - 1]);
      return confierLaSuiteDeLEtape(set, step, suspendu);
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    denouerLaSequence: (get, set, c) => dispatchCascadeDone(get, set, c.done),
    lancerLeCombat: (get, _set, { rencontre, onVictory, opts }) => get().lancerLeCombat(rencontre, onVictory, opts),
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
 *  pousse suit immédiatement l'hôte, et elle n'avance aucun curseur. `victimeId` : celui que le dé d'un tir au hasard a
 *  désigné (`victimeDuTir`). Rend `MAIN_RENDUE` quand une fenêtre ou le coup tient la main. */
function resoudreLeCoup(get: Get, set: Set, pa: AttaqueJetee, victimeId?: string): SignalDeSuite {
  const { battle } = get();
  // Hors bataille, l'assaillant est celui de la série d'attaques subies (`porteurParId`). MDG 15 l.163-164
  const attacker = porteurParId(get(), pa.attackerId);
  const target = porteurParId(get(), pa.targetId);
  const wasChain = !!pa.cleave; // cette attaque faisait-elle partie d'un balayage en cours ?
  const restitutionDeChaine = wasChain ? get().pendingCleave?.restitution : undefined;
  // Arme RÉELLEMENT employée (arme naturelle d'une manœuvre de trait comprise) : primitive
  // PARTAGÉE avec la modale d'attaque (#1026) — deux résolutions divergentes rendraient deux
  // verdicts d'interposition opposés pour le même `pa`.
  const portee = attacker && target ? attackWeaponOf(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, battle, attacker, target, pa, get().catalogue) : undefined;
  // Défense SURFACÉE du défenseur (#989) : le jet d'attaquant est FINAL (influence jouée) — SA fenêtre de
  // défense s'interpose AVANT toute application : son étape est la suite immédiate de l'hôte. `jetValider('defense')`
  // rend la main ICI avec le résultat opposé → un seul chemin d'application, l'interruption Tir
  // rapide comprise (#997). Un tir dans le tas et le pilonnage de zone n'opposent personne
  // (LDB 14 l.106 ; AA 10 l.169) : gardes portées par `surfacedDefensePending`, prédicat PARTAGÉ avec l'affichage de la
  // modale d'attaque (#1004).
  if (!attacker || !target || !portee) return undefined;
  if (openSurfacedDefense(get, set, attacker, target, portee, pa)) return MAIN_RENDUE;
  target.activeEffects = avecSesAcquis(target).activeEffects; // AA 12 l.30
  // Au jet final, défense close : la touche est à celui que le sort désigne. LDB 14 l.106, l.116 ; CRB 036 l.203
  const porte = victimeDuCoup(get, set, attacker, target, portee, pa, victimeId);
  if (!porte) return MAIN_RENDUE;
  const { victime: victim, lance } = porte;
  const weapon = armeAuPalier(portee, lance.attackerDetail?.sl ?? 0, get().catalogue); // AA 12 l.11-16
  // Le coup porté hors du geste d'attaque (`porterLeCoup`) : son prix est payé, et sa suite déclarée.
  if (pa.suite) {
    const { suite, reaction, riposte } = pa;
    return applyAttackResult(get, set, attacker, target, weapon, lance, { victime: victim, suite: { ...suite, ...(reaction ? { reaction } : {}), ...(riposte != null ? { riposte } : {}) } });
  }
  if (!battle) return undefined;
  if (pa.interrupt) {
    // Tir rapide (INTERRUPTION, LDB 11 l.97-103) : le tireur n'est PAS actif (on est à pendingRoundStart). On
    // applique le tir puis on N'AVANCE PAS le tour ; on épuise son tour NORMAL — l'Action (= ce tir) et
    // le Mouvement, consommés à l'ouverture de son slot normal (loseNext*). Aucun effet début/fin de tour
    // n'est déplacé (ils vivent dans `advanceTurn` et `ouvrirLeRound`). La fenêtre du
    // défenseur surfacé s'est interposée plus haut (#997) : on arrive ici avec le résultat opposé.
    payerLeTirRapide(get, set, attacker);
    const signal = applyAttackResult(get, set, attacker, target, weapon, lance, { victime: victim, suite: { passe: pa.passe, enchainement: { mode: 'aucun' } } });
    // Le tour n'avance pas : à la pause de début de Round (`turn: -1`), `resumeSuspendedAI`/`advanceTurn`
    // sont no-op au dénouement de la séquence.
    set({ battle: { ...get().battle! } });
    bus.emit(EVT.SCENE_DIRTY);
    checkBattleOver(get, set);
    return signal;
  }
  if (pa.siege && pa.center) {
    pilonner(get, set, pa.passe, attacker, target, weapon, lance, pa.center);
    return undefined;
  }
  const prevActed = battle.acted; // restitution de la Frénésie (LDB 21 l.33)
  const isDualMain = !!pa.dualMode && !pa.dualSecond; // main directrice d'un dual
  const isDualSecond = !!pa.dualSecond; // 2ᵉ frappe (off-hand)
  // Maladresse de l'attaquant (LDB 14 l.19) : ÉCRITE par le temps `oupsAttaquant` de l'après-coup ;
  // mesurée ICI parce qu'elle exclut le balayage que ce site déclare ci-dessous.
  const fumbled = attackerFumbled(lance, weapon, attacker, get().catalogue);
  const off = isDualMain ? paireDeLaDoubleFrappe(get, attacker)?.secondaire : undefined;
  const principal = coupPrincipal(get(), attacker, pa);
  // Frénésie (LDB 21 l.33), `grantFreeAttack{available}` : la suite rend l'Action (`restitution`) ;
  // plafond /Round via `freeAttacksThisTurn['arme']`.
  const frenesie = coupDeFrenesie(get(), attacker, pa);
  // LES PRIX DE LA DÉCLARATION, dus quelle que soit l'issue du coup : payés AVANT lui.
  if (fumbled) set({ pendingCleave: null }); // la Maladresse interrompt le balayage
  // Maniement de deux armes, pénalité de défense (LDB 10 l.773) : `dualStrikeDefensePenalty`.
  if (isDualMain) {
    attacker.dualStrikeDefensePenalty = dualStrikeDefensePenalty(attacker, get().catalogue);
    set({ battle: { ...get().battle! } });
  }
  if (isDualSecond) set({ pendingDualStrike: null, battle: { ...get().battle! } });
  // Attaque gratuite de mêlée : compteur dû dès la déclaration, plafond `plafondParTour`. LDB 85 l.237
  if (pa.freeManeuverId) {
    attacker.freeAttacksThisTurn = { ...attacker.freeAttacksThisTurn, [pa.freeManeuverId]: (attacker.freeAttacksThisTurn?.[pa.freeManeuverId] ?? 0) + 1 };
    poserLeDelai(get, attacker, garanti(entreeDe('maneuvers', pa.freeManeuverId, get().catalogue), pa.freeManeuverId, 'manœuvre de l’attaque gratuite'));
    set({ battle: { ...get().battle! } });
  }
  if (frenesie) {
    attacker.freeAttacksThisTurn = { ...attacker.freeAttacksThisTurn, arme: (attacker.freeAttacksThisTurn?.['arme'] ?? 0) + 1 };
    const entite = garanti(sourcesDesGratuitesDArme(attacker, get().catalogue)[0], attacker.id, 'source de l’attaque gratuite');
    journaliser(get, set, [], 'information', { extra: [evDuGeste('frenesie', { id: attacker.id, nom: nomDe(attacker) }, { verbe: 'joue', entite })] });
  }
  // Tir IMMOBILE (LDB 14 l.70) : le héros a renoncé à bouger pour annuler le −10 → on consomme son
  // Mouvement du Tour. Seule CETTE posture tombe : elle a un PRIX (le Mouvement). « Dans le tas » ne
  // coûte rien (`LDB 14 l.106`). HÉROS SEUL — parité stricte avec `attackEnv` et `heldGroundStanceBlock`.
  if (pa.tirImmobile && weapon.type === 'distance' && agitEnHeros(get(), attacker)) {
    const b2 = get().battle;
    if (b2) {
      const { tirImmobile: _depensee, ...restantes } = b2.stances?.[attacker.id] ?? {};
      set({ battle: { ...b2, ...prendreToutLeMouvement(b2, attacker, echelleDe(get().scene), get().catalogue), stances: { ...b2.stances, [attacker.id]: restantes } } });
    }
  }
  // CE QUE CE SITE FERA APRÈS LE COUP (#1508) — donnée d'ENTRÉE : tout ce qui DÉPEND de l'issue du
  // coup (Frappe Mortelle qui exige la mort LDB 14 l.9, ouverture de la 2ᵉ frappe qui lit l'étape de
  // Critique, effets de la manœuvre gratuite, Action rendue, gratuites « à la touche ») voyage avec
  // lui et se joue quand elle est connue — une fenêtre ouverte ici l'emporte dans sa charge.
  // Maniement de deux armes : l'Avantage des deux frappes est différé. `pa.grapple` = Empoignade
  // (LDB 14 l.159) : pose l'Empoignade au lieu des Dégâts.
  // DPG 21 l.203
  const tourbillon: EnchainementDuCoup | undefined = pa.tourbillon && lance.hit && lance.attackerDetail
    ? { mode: 'tourbillon', cibles: autresDuTourbillon(battle, attacker, victim, get().catalogue).map((c) => c.id),
      touche: { attackerDetail: lance.attackerDetail, netSL: lance.netSL, ...(lance.location ? { location: lance.location } : {}), ...(lance.dmgProxy ? { dmgProxy: lance.dmgProxy } : {}) } }
    : undefined;
  const suite: SuiteDeCoup = {
    passe: pa.passe,
    deferAttackerAdvantage: avantageDiffere(pa),
    grapple: pa.grapple,
    ...(pa.freeManeuverId || frenesie ? { restitution: { prevActed } } : restitutionDeChaine ? { restitution: restitutionDeChaine } : {}),
    ...(pa.freeManeuverId ?? pa.manoeuvre ? { manoeuvre: { id: (pa.freeManeuverId ?? pa.manoeuvre)! } } : {}),
    // Talents d'attaque DÉCLENCHÉE (Assaut féroce, LDB 10 l.72) : `grantFreeAttack{onHit, immediate}`.
    ...(principal ? { gratuitesALaTouche: true } : {}),
    // L'ENCHAÎNEMENT se DÉCLARE, toujours : une Maladresse de l'attaquant ou une frappe du Maniement
    // de deux armes n'en ouvrent AUCUN (`aucun`) — sans déclaration, la queue partagée tomberait dans
    // le balayage de la machine (LDB 85 l.362), que ce site écarte. Manœuvre gratuite : LDB 14 l.9.
    enchainement: tourbillon ?? (fumbled || isDualMain || isDualSecond || pa.tourbillon ? { mode: 'aucun' } : { mode: 'balayage', wasChain }),
    ...(isDualMain && off?.uid ? { dualMain: { offWeaponUid: off.uid } } : {}),
    ...(isDualSecond ? { secondeFrappe: true as const } : {}),
    ...(pa.tirImmobile ? { tirImmobile: true as const } : {}),
    ...(pa.reaction ? { reaction: pa.reaction } : {}),
    ...(weapon.manoeuvre?.acquisAdversesSuspendus ? { riposte: false } : pa.riposte != null ? { riposte: pa.riposte } : {}), // LDB 10 l.1037 ; AA 12 l.30
  };
  return applyAttackResult(get, set, attacker, target, weapon, lance, { victime: victim, suite });
}

/** Valide l'étape courante de la cascade (`advanceCascade`) et joue le dénouement de la dernière : la clôture du flux
 *  `cascade` (`jetValider('cascade')`), et la suite d'un geste de combat qui rend la main au curseur. */
function validerLEtape(get: Get, set: Set): void {
  dispatchCascadeDone(get, set, advanceCascade(get, set));
}

/** Le couple de chaque corps de `membres` qui déborde de la carte ou tient les cases d'un corps placé avant lui (`deja`,
 *  puis `membres` dans l'ordre) passe à l'emplacement libre le plus proche (`freeTilesNear`) : il ne pourrait plus bouger.
 *  Un véhicule porte ce qui est posé sur lui. Mute les `pos`. LDB 15 l.12 */
function separerLesCorps(scene: Scene, zones: BattleState['zones'], deja: readonly Combatant[], membres: readonly Combatant[], cat: Catalogue): void {
  const corps = (c: Combatant) => !c.mountId && !isVehicle(c) && !porteParLaScene(c, cat);
  const poses = deja.filter(corps);
  for (const c of membres) {
    if (!c.pos || !corps(c)) continue;
    const etendue = scene.deplacement === 'libre' ? 1 : footprintN(c, cat);
    if (!footprintTiles(c.pos, etendue).every((t) => dansLaCarte(scene, t)) || poses.some((p) => seChevauchent(scene, p, c, cat))) {
      const autres = [...deja, ...membres].filter((a) => a !== c && a.mountId !== c.id);
      const [libre] = freeTilesNear(scene, { combatants: autres, zones }, c.pos, 1, c, cat);
      if (libre) placerLeCouple({ combatants: [...membres] }, scene, c, libre, cat);
    }
    poses.push(c);
  }
}

/** Actions de combat du store, spreadées EN TÊTE du `create`. */
export function createCombatSlice(get: Get, set: Set) {
  /** La monture Brisée de l'actif part avec lui (`caseDeLaMontureEmportee`), Désengagée d'abord : libre, elle repart aussitôt ; sinon le
   *  joueur tranche. Faux quand rien n'a bougé. AA 09 l.63 ; LDB 15 l.43-49 */
  const laMontureLEmporte = (id: string): boolean => {
    const { battle } = get();
    const cavalier = inBattleId(battle, id);
    const but = cavalier && caseDeLaMontureEmportee(get, cavalier);
    if (!battle || !but) return false;
    const engage = () => adversairesEngages({ active: cavalier, battle }, get().catalogue).length > 0;
    const etaitEngage = engage();
    set({ battle: { ...battle, action: null } });
    get().cliquerLaCaseDuCombat(but, { confirm: true });
    if (get().pendingDisengage || get().battle?.movementUsed !== battle.movementUsed) return true;
    return etaitEngage && !engage() && laMontureLEmporte(id);
  };
  /** Dissout l'INTENTION LOCALE armée et dit s'il y en avait une (spec zone 4) : le clic du champ qui
   *  la consomme reste, lui, le geste par défaut. */
  const consumeIntent = (): boolean => {
    if (!intentionDuProprietaire(get)) return false;
    set({ localIntent: null });
    return true;
  };

  /** L'actif `active` donne tout son Mouvement du Tour pour une monture, dit par `entrees`. LDB 14 l.182 ; EDOC 07 l.328 */
  const prendreLaMonture = (active: Combatant, entrees: CombatEvent[]): void => {
    const battle = garanti(get().battle, active.id, 'combat de la mise en selle');
    set({ battle: { ...battle, ...prendreToutLeMouvement(battle, active, echelleDe(get().scene), get().catalogue), moveSnapshot: null, action: null, reachable: new Map(), log: prolonger(get(), battle.log, entrees) } });
  };

  /** L'actif `active` quitte son bord ou sa selle, puis saute sur `monture` en marche (`sauterEnSelle`), pour son Mouvement.
   *  EDOC 07 l.328-330 */
  const sauterSurLaMonture = (active: Combatant, monture: Combatant, cle: TestDe<'sauter-en-marche'>): void => {
    const battle = garanti(get().battle, active.id, 'combat du saut en selle'), scene = garanti(get().scene, active.id, 'scène du saut en selle'), { catalogue, forgerUnId } = get();
    const quittee = mountOf(battle, active), faits: Applique = [];
    if (quittee) {
      dismount(battle, scene, active, faits);
      rentrerDansLOrdre(battle, quittee.id);
    } else if (vehiculeDeBord(battle.combatants, active, catalogue)) {
      const bord = descendreDuBord(battle, scene, active, { idNeuf: forgerUnId, catalogue });
      if (!bord) return void refuserGesteDuSiege(get, set, { motif: 'caseHorsDAtteinte' });
      faits.push(...bord);
    }
    const saut = evDuGeste('deplacement', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'mise-en-selle' }, cible: { id: monture.id, nom: nomDe(monture) } });
    prendreLaMonture(active, [saut, ...evLines(faits, 'etat', active.id)]);
    bus.emit(EVT.SCENE_DIRTY);
    sauterEnSelle(get, set, active, monture, cle);
    journaliser(get, set, [], 'deplacement', { extra: drainPendingLog(get, set) });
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
      if (!active) return;
      const montures = mountablesNear(get(), battle, scene, active);
      // Monture EXPLICITE (pastille de CETTE monture) → elle, et seulement si elle est enfourchable ;
      // sinon (touche du registre) → la plus proche. Même patron que `servirLePoste`.
      const mount = mountId ? montures.find((m) => m.id === mountId) : montures[0];
      if (!mount) return;
      const saut = sautVers(battle.combatants, active, mount, get().catalogue);
      if (saut) return sauterSurLaMonture(active, mount, saut);
      const lien = monterSur(get, set, active, mount);
      prendreLaMonture(active, lien.map((e) => evDAction('deplacement', 'mise-en-selle', e, active.id)));
      bus.emit(EVT.SCENE_DIRTY);
    },
    mettrePiedATerre: () => {
      const { battle, scene } = get();
      if (!battle || !scene || battle.over || battle.movementUsed > 0) return;
      const active = activeCombatant(battle);
      if (!active) return;
      const parti = { ...prendreToutLeMouvement(battle, active, echelleDe(scene), get().catalogue), action: null, reachable: new Map() };
      const vehicule = vehiculeDeBord(battle.combatants, active, get().catalogue);
      if (vehicule) {
        const bord = descendreDuBord(battle, scene, active, { idNeuf: get().forgerUnId, catalogue: get().catalogue });
        if (!bord) return void refuserGesteDuSiege(get, set, vehicule.altitude ? { motif: vehicule.altitude < 0 ? 'coqueEnPlongee' : 'enVol', qui: nomDe(vehicule) } : { motif: 'caseHorsDAtteinte' });
        accorderLOrdreDesAppareils(get, set);
        const descente = evDuGeste('deplacement', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'pied-a-terre' } });
        set({ battle: { ...battle, ...parti, log: prolonger(get(), battle.log, [descente, ...evLines(bord, 'etat', active.id)]) } });
        bus.emit(EVT.SCENE_DIRTY);
        return seDeplace(vehicule) ? sauterEnMarche(get, set, active, sautEnMarche('allure-differente', get().catalogue)) : undefined;
      }
      if (!active.mountId) return;
      const mount = mountOf(battle, active);
      const lien: Applique = [];
      dismount(battle, scene, active, lien);
      if (mount) rentrerDansLOrdre(battle, mount.id);
      set({ battle: { ...battle, ...prendreToutLeMouvement(battle, active, echelleDe(get().scene), get().catalogue), action: null, reachable: new Map(), log: prolonger(get(), battle.log, lien.map((e) => evDAction('deplacement', 'pied-a-terre', e, active.id))) } });
      bus.emit(EVT.SCENE_DIRTY);
    },

    decoller: () => piloterLAppareil(get, set, 'decollage'),
    sePoser: () => piloterLAppareil(get, set, 'atterrissage'),
    prendreDeLAltitude: () => piloterLAppareil(get, set, 'prendre-de-l-altitude'),
    perdreDeLAltitude: () => piloterLAppareil(get, set, 'perdre-de-l-altitude'),
    plonger: () => ordonnerParLaBarre(get, set, 'plonger'),
    remonter: () => ordonnerParLaBarre(get, set, 'remonter'),

    // EER 014 l.79, l.105
    eteindreLaCoque: () => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      const { catalogue } = get();
      const action = garanti(actionDuVerbe(catalogue, 'eteindreLaCoque'), 'eteindreLaCoque', 'action d’extinction');
      if (refuseParSonEntree(get, set, action, active, battle)) return;
      const step = etapeDExtinction(get, active, garanti(shipOfCrew(battle.combatants, active.id), active.id, 'coque à éteindre'), entiteDAction(action));
      if (step) ouvrirLEtape(get, set, step, t('step.feuABord'));
    },

    // AA 09 l.63
    calmerLaMonture: (etat: string) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      const cat = get().catalogue;
      if (refuseParSonEntree(get, set, 'calmer-la-monture', active, battle)) return;
      const monture = garanti(mountOf(battle, active), active.id, 'monture à calmer');
      const { aLaReussite, perSL } = garanti(entreeDe('regles', 'calmer-la-monture', cat)?.calmeDeLaMonture, 'calmer-la-monture', 'calme de la monture');
      set({ battle: { ...markActed(get, set), action: null } });
      journaliser(get, set, [], 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'calmer-la-monture' } })] });
      openSkillTest(get, set, { ...testDeRegle('calmer-la-monture', 'calmer', cat), skill: chevaucher(monture, cat), stake: derivedStake({ kind: 'regle', id: 'calmer-la-monture' }, cat) },
        combatConditionCtx(active, {}, faitsDuLieu(get)), { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: monture.id, ops: [{ op: 'removeCondition', id: { id: etat }, value: aLaReussite, valuePerSL: perSL }] } }, EMPTY_FLOW, { actorId: active.id });
      bus.emit(EVT.SCENE_DIRTY);
    },

    // AA 09 l.27-30, l.44-53 ; LDB 40 l.25-31
    dirigerLaMonture: (cibleId: string) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      const cat = get().catalogue;
      const monture = mountOf(battle, active);
      const libre = !!monture && dirigeLibrement(active, monture, cat);
      const entree = libre ? 'diriger-la-monture-gratuite' : 'diriger-la-monture';
      if (refuseParSonEntree(get, set, entree, active, battle)) return;
      if (!monture || !ciblesDirigees(get().scene, battle, active, cat).some((c) => c.id === cibleId)) return;
      const cible = garanti(inBattleId(battle, cibleId), cibleId, 'cible de la monture dirigée');
      if (!franchirLaPorte(get, set, active, [agressionDe(cible)], { verbe: 'dirigerLaMonture', args: [cibleId] })) return;
      prendreLActionDeLaMonture(monture);
      set({ battle: { ...(libre ? battle : markActed(get, set)), action: null } });
      const sansTest = libre || !montureNonDressee(monture, cat);
      if (sansTest) journaliser(get, set, [], 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: entree } })] });
      const attaque = flowFromEffects<Effect>([{ type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate' }] }]);
      runCombatFlow({
        get, set, target: active, caster: monture, label: refLabel('regles', { id: DIRIGER }, undefined, cat), ...(sansTest ? {} : { opsCtx: { source: { kind: 'regle' as const, id: DIRIGER } } }),
        freeAttack: { targetId: cibleId, cap: (monture.freeAttacksThisRound?.[DIRIGER] ?? 0) + 1, key: DIRIGER },
      }, sansTest ? attaque
        : testFlow<Effect>({ ...testDeRegle(DIRIGER, 'diriger', cat), skill: chevaucher(monture, cat) }, attaque, EMPTY_FLOW));
    },

    prendreLaStation: (vehiculeId: string, station: string) => {
      const { battle, scene, catalogue } = get();
      if (!battle || battle.over || battle.movementUsed > 0) return;
      const active = activeCombatant(battle);
      const choisie = active && stationsAPrendre(battle, scene, active, catalogue).find((s) => s.vehicule.id === vehiculeId && s.station.id === station);
      if (!choisie) return;
      const place = placeAPrendre(get(), battle, scene, active, choisie, catalogue);
      if ('refus' in place) return;
      const admis = franchirLEchange(get, set, active, choisie.vehicule, place.avec, [], { verbe: 'prendreLaStation', args: [vehiculeId, station] });
      if (!admis) return;
      const aCote = place.saut && scene ? (place.saut.chute ? nearestFreeFoot(battle, scene, choisie.vehicule, active) : { ...active.pos! }) : undefined;
      const faits = prendreStation(battle, scene, active, choisie, { idNeuf: get().forgerUnId, catalogue }, place.avec);
      accorderLOrdreDesAppareils(get, set);
      const prise = evDuGeste('deplacement', { id: active.id, nom: nomDe(active) },
        { verbe: 'joue', entite: { kind: 'station', id: choisie.station.id }, cible: { id: vehiculeId, nom: nomDe(choisie.vehicule) } });
      set({ battle: { ...battle, ...prendreToutLeMouvement(battle, active, echelleDe(scene), catalogue), action: null, reachable: new Map(), log: prolonger(get(), battle.log, [prise, ...evLines(faits, 'etat', active.id)]) } });
      bus.emit(EVT.SCENE_DIRTY);
      for (const { passe, servant, poste } of admis.pieces) servirLaPiece(get, set, passe, servant, poste);
      if (place.saut) sauterEnMarche(get, set, active, place.saut, aCote);
      risquerLaMontee(get, set, choisie.vehicule, active, station);
    },

    // ── Désengagement (héros Engagé qui veut quitter le combat, LDB 15 l.43-49) ──
    rompreLEngagement: () => {
      const battle = get().battle;
      if (!battle || battle.over) return; // option A (Sacrifier l'Avantage) reste possible même après avoir agi
      const active = activeCombatant(battle);
      if (!active || !adversairesEngages({ active, battle }, get().catalogue).length) return;
      startDisengage(get, set, active);
    },

    // Règle `combat-longueur-arme`. LDB 62 l.176
    ouvrirLAuContact: (targetId: string) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      // Le Test opposé coûte l'Action.
      const refus = refusActionDepensee(battle) ?? refusHorsDEtatDAgir(active, get().catalogue) ?? refusDAttaquer(active, 'all', get().catalogue);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const foe = inBattleId(battle, targetId);
      if (!foe || !auContactEligible(active, foe)) return void refuserGesteDuSiege(get, set, { motif: 'sansCandidatDuContexte' });
      const passe = franchirLaPorte(get, set, active, [agressionDe(foe)], { verbe: 'ouvrirLAuContact', args: [targetId] });
      if (passe) startAuContact(get, set, passe, active, foe);
    },
    // LDB 14 l.161 ; LDB 85 l.405
    ouvrirLEmpoignade: (targetId: string, membre?: string) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre;
      const foe = inBattleId(battle, targetId);
      if (!foe) return void refuserGesteDuSiege(get, set, { motif: 'sansCandidatDuContexte' });
      const refus = refusDEmpoignade(get().scene, battle, active, foe, membre, get().catalogue);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const passe = franchirLaPorte(get, set, active, [agressionDe(foe)], { verbe: 'ouvrirLEmpoignade', args: membre === undefined ? [targetId] : [targetId, membre] });
      if (passe) startGrapple(get, set, passe, active, foe, membre);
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
      if (adversairesEngages({ active, battle }, get().catalogue).length) {
        startDisengage(get, set, active);
        return;
      }
      if (sautArme(intentionId)) {
        const verdict = sautVersLaCase(get, active, pt);
        if ('refus' in verdict) return void refuserGeste(get, set, verdict.refus);
        const prudence = refusDuPrudent(get, active, { saut: true });
        if (prudence) return void refuserGeste(get, set, prudence);
        if (retenuParLaPeur(get, set, active, verdict.saut.arrivee, { kind: 'tile', pt: { ...pt }, intentionId: intentionId ?? undefined })) return;
        return void jouerLeSaut(get, set, active, verdict.saut);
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
      const prudence = refusDuPrudent(get, active, { chemin: movement.path });
      if (prudence) return void refuserGeste(get, set, prudence);
      // Peur (LDB 21 l.27) : `retenuParLaPeur`. L'intention rejoue le clic BRUT (`pt`) après le Test →
      // `cliquerLaCaseDuCombat` re-résout l'escalier ; le contrôle, lui, porte sur la destination réelle (`dest`).
      const fearGateBlocks = (): boolean =>
        retenuParLaPeur(get, set, active, dest, { kind: 'tile', pt: { ...pt }, intentionId: intentionId ?? undefined });
      const prev = battle.preview;
      if (movement.kind === 'course') {
        // Zone de Course : tap 1 = aperçu « Courir » ; tap 2 = le Test de Course (`ouvrirLaCourse`).
        if (!clickOpts?.confirm && !(prev?.kind === 'course' && prev.path === movement.path)) {
          set({ battle: { ...battle, preview: { kind: 'course', tile: { ...dest }, path: movement.path, cost: movement.cost } } });
          bus.emit(EVT.SCENE_DIRTY);
          return;
        }
        if (fearGateBlocks()) return;
        get().ouvrirLaCourse({ ...dest }, movement.path);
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
      jouerLeSegment(get, set, active, movement.path, movement.path, movement.cost);
    },

    annulerLeDeplacement: () => {
      const { battle } = get();
      if (!battle || battle.over) return;
      const snap = battle.moveSnapshot;
      const active = activeCombatant(battle);
      // Aide PRÉ-Action uniquement : on n'annule que tant qu'aucune Action n'a été prise ce Tour (sinon
      // l'Action aurait été résolue depuis une position effacée). Rien à annuler sans segment.
      if (!snap || !active || battle.acted || !segmentJoue(battle)) return;
      const rendus: CombatEvent[] = snap.poussee
        ? [evDuGeste('deplacement', { id: active.id, nom: nomDe(active) }, { verbe: 'pousser', engin: snap.poussee, annule: true }, entiteDAction('poussee'))]
        : [];
      for (const c of battle.combatants) {
        const p = snap.pos[c.id];
        if (p) c.pos = { ...p }; // restaure TOUS (un grand a pu en déplacer d'autres sous son empreinte)
        clearApproachMoves(c); // position d'avant restaurée : le déplacement n'a jamais eu lieu (LDB 21 l.27)
        // Défait le `loseNextMovement` posé par une poussée d'engin annulée (#199), et lève son fait.
        const pose = c.loseNextMovement;
        c.loseNextMovement = snap.loseNextMovement?.[c.id] ?? (pose?.ceRound ? { ...pose, ceRound: 'seule' } : undefined);
        if (c.id in snap.visee) c.aiming = snap.visee[c.id]; // CRB 036 l.175
        if (c.id in snap.allures) c.conduite = snap.allures[c.id];
        if (pose && !c.loseNextMovement) {
          rendus.push(ev('detail', entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op: { op: 'loseTurn', what: 'movement' }, valeur: -1 }, { entite: pose }), c.id));
        }
      }
      set({
        facing: { ...snap.facing },
        // `annulerLeDeplacement` est l'INVERSE de l'économie du tour : il la rend à son état d'avant le segment,
        // empreinte comprise (`endTurnGuard.ts`) — donc il désarme la fin de tour.
        battle: { ...battle, log: prolonger(get(), battle.log, rendus), movementUsed: 0, trajetDuTour: undefined, movedPreAction: snap.movedPreAction, reserveDeMouvement: snap.reserveDeMouvement, moveDeFuite: snap.moveDeFuite, moveSnapshot: null, action: null, reachable: new Map(), preview: null, endTurnArmed: undefined },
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
    // Tentacule). Source des entrées : `availableAttacks` (combat/). Le clic-ennemi résout l'armée. ──
    armerLAttaque: (attaqueId: string) => {
      const avant = get().battle;
      if (!avant || avant.over) return;
      const active = activeCombatant(avant);
      if (!active) return;
      // Arme une attaque pour le clic-ennemi (mode neutre : `action===null`). Re-sélectionner revient à l'Arme.
      // L'offre d'une autre pièce de l'actif la lui fait tenir : c'est elle que `poste` nomme alors. DPG 29 l.40
      const aTenir = availableAttacks(get().scene, active, avant, get().catalogue).find((o) => o.id === attaqueId)?.pieceATenir;
      const piece = aTenir === undefined ? undefined : posteDeLaBataille(aTenir, avant.combatants)?.poste.item;
      if (piece) {
        const passe = franchirLaPorte(get, set, active, [portDe([piece])], { verbe: 'armerLAttaque', args: [attaqueId] });
        if (!passe) return;
        changerDePiece(get, set, passe, active, piece.uid);
      }
      const battle = garanti(get().battle, active.id, 'combat de l’attaque armée');
      const armee = aTenir ? 'poste' : attaqueId;
      const next = !aTenir && battle.selectedAttack === attaqueId ? 'arme' : armee;
      set({ battle: { ...battle, action: null, selectedAttack: next, selectedSpellId: null, selectedSupportUid: undefined, sortLibre: undefined, preview: null }, pendingSiegeAim: null });
      // Pièce INDIRECTE servie (mortier/catapulte, AA 10 l.169/171) : ARMER l'option « Servir … » ouvre le PLACEUR
      // DE CASE (le tir vise un point au sol, pas un combattant) ; le désarmer (retour à 'arme') le referme.
      if (next === armee) {
        const opt = availableAttacks(get().scene, active, battle, get().catalogue).find((o) => o.id === armee);
        if (opt?.indirect && opt.weaponUid) {
          const w = active.weapons.find((x) => x.uid === opt.weaponUid);
          const refus = w && refusDuLargage(get(), active, w);
          if (refus) refuserGeste(get, set, refus);
          else if (w?.uid) set({ pendingSiegeAim: { gunnerId: active.id, weaponUid: w.uid, radius: siegeBlastRadiusTiles(objetDuNarratif(get().campaignNarratif, get().catalogue), active, w, get().scene, get().catalogue), rangeTiles: null } });
        }
      }
    },
    lancerLAttaqueDeZone: (attaqueId: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active) return;
      // Les attaques IMMÉDIATES que l'offre `attaque-zone` énumère (`attaques-de-zone`), abordables (`availableAttacks`).
      const offre = availableAttacks(get().scene, active, battle, get().catalogue).find((x) => x.id === attaqueId && attaqueImmediate(x) && !x.refus);
      if (!offre?.def) return;
      const { affected } = ciblesDeManoeuvre(get().scene, battle, voileDuLieu(get(), active), get().possessions, active, offre.def, undefined, get().catalogue);
      const passe = franchirLaPorte(get, set, active, affected.map(agressionDe), { verbe: 'lancerLAttaqueDeZone', args: [attaqueId] });
      if (passe) lancerLaManoeuvre(get, set, passe, active, offre);

    },
    // L'entrée qui l'admet (`refusDuGeste`) a jugé sa porte et son candidat (`manoeuvreSurSoiJouable`) ; son `activation`
    // dit si elle prend l'Action.
    manoeuvrerSurSoi: (maneuverId: string, trace?: string) => {
      const battle = get().battle!;
      const active = activeCombatant(battle)!;
      const def = garanti(selfManeuversOf(active, get().catalogue).find((m) => m.id === maneuverId), maneuverId, 'manœuvre sur soi admise');
      const engin = enginMene(battle, active, def, get().catalogue);
      if (engin) {
        const { preview } = battle;
        if (!trace || preview?.kind !== 'marche' || preview.maneuverId !== maneuverId || preview.trace !== trace) {
          const { pos, chemin } = garanti(routeDuTrace(get().scene, battle, engin.coque, trace ?? '', get().catalogue), maneuverId, 'route du tracé admis');
          set({ battle: { ...battle, action: null, preview: { kind: 'marche', maneuverId, trace: trace ?? '', tile: pos, path: chemin } } });
          bus.emit(EVT.SCENE_DIRTY);
          return;
        }
      }
      const passe = franchirLaPorte(get, set, active, [], { verbe: 'manoeuvrerSurSoi', args: [maneuverId, ...(trace === undefined ? [] : [trace])] });
      if (!passe) return;
      if (engin) engin.coque.conduite = { allure: 0, ...engin.coque.conduite, trace };
      set({ battle: { ...battle, action: null, preview: null } }); // referme le menu
      jouerLaManoeuvre(get, set, passe, active, { def, indice: 0 }, null, garanti(avantageDebite(battle, active, def), maneuverId, 'prix de la manœuvre admise'), active);
    },

    // LDB 10 l.103 ; AA 13 l.17
    faireUnBattement: (foeId?: string) => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return; // l'Action de Battement est indisponible si déjà agi
      const active = activeCombatant(battle);
      if (!active || !canTakeAction(active, get().catalogue) || !hasBattement(active, get().catalogue)) return;
      const foes = battementFoes(active, battle, get().catalogue);
      startBattement(get, set, active, foeId ? foes.filter((c) => c.id === foeId) : foes);
    },

    // LDB 10 l.364 ; AA 13 l.51 ; CRB 021 l.199
    tenterDeDistraire: (foeId?: string) => {
      const { battle } = get();
      if (!battle || battle.over || battle.movementUsed > 0) return;
      const active = activeCombatant(battle);
      if (!active?.pos || !meilleurTestDuDistraire(active, get().catalogue)) return;
      const foes = distraireFoes(get().scene, active, battle, get().catalogue);
      startDistraire(get, set, active, foeId ? foes.filter((c) => c.id === foeId) : foes);
    },

    // LDB 10 l.306
    tenterDeDesarmer: (foeId?: string) => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active || !canTakeAction(active, get().catalogue) || !hasDesarmer(active, get().catalogue)) return;
      const foes = adversairesADesarmer(active, battle.combatants, objetDuNarratif(get().campaignNarratif, get().catalogue), get().catalogue);
      startDesarmer(get, set, active, foeId ? foes.filter((c) => c.id === foeId) : foes);
    },


    // LDB 15 l.41 ; ZI 13 l.193
    ouvrirLaCourse: (dest: Pt, chemin?: readonly Pt[]) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active } = barre;
      const refus = refusDeCourse(get().scene, barre.battle, active, get().catalogue);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      if (isActionLocked(active, get().catalogue)) lacherLeBouclierDuBinome(get, set, active);
      const voie = chemin ? { status: 'possible' as const, path: chemin } : resolveMovement(get, dest);
      if (voie.status === 'bloque') return;
      const step = etapeDeCourse(get, active, voie.path);
      set({ battle: { ...garanti(get().battle, active.id, 'combat de la Course'), action: null, preview: null } });
      if (step) ouvrirLEtape(get, set, step, t('fenetre.course'));
    },

    // MDG 13 l.49-75 ; MDG 14 l.13 ; DPG 29 l.52
    manoeuvrerLeNavire: (id: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const { catalogue } = get();
      const active = activeCombatant(battle);
      if (!active || active.id !== id) return;
      const ship = [active, shipOfCrew(battle.combatants, id)].find((c) => c && estNavire(c, catalogue));
      if (!ship) return;
      const aeronef = estUnAeronef(ship.creatureId, catalogue);
      if (aeronef ? refuseParSonEntree(get, set, entreeDeManoeuvre(ship, catalogue), active, battle) : battle.acted || !canTakeAction(active, catalogue)) return;
      if (estAmarree(battle, ship.id)) return void refuserGesteDuSiege(get, set, { motif: 'navireAmarre', navire: nomDe(ship) }); // MSRC 14 l.161
      const opened = aeronef ? { distance: mouvementEnVol(get, ship), participants: [rangeeDuPilote(get, battle, ship, active)] } : openCrewTestPending(get, ship, 'manoeuvre');
      if (!opened) return; // aucun rôle tenu → le navire ne peut pas manœuvrer
      set({ pendingShipManeuver: { shipId: ship.id, turnSteps: 0, ...opened }, battle: { ...battle, action: null, preview: null } });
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
      if (!estNavire(ship, get().catalogue)) return void refuserGeste(get, set, { motif: 'bordeeSansNavire', navire: nomDe(ship) }); // MDG 14 l.128
      // ARC, temps, PORTÉE et vue jugés AU COMMIT, par la MÊME mesure que le survol (`batteryBlock`) : sans elle, le
      // clic tirait hors de portée, et l'arc ne se disait qu'au journal — invisible en combat.
      const block = batteryBlock(get, ship, target);
      if ('refus' in block) return void refuserGeste(get, set, block.refus);
      const side = targetArc(capEnCombat(get(), ship.id) ?? 'N', directionDesCorps(get().scene, corpsDe(ship)!, corpsDe(target)!, get().catalogue)); // bord qui porte (auto-dérivé de la cible)
      // La coque que mène l'IA ne lâche pas la bordée d'un servant que son dieu ou sa Conscience retient. LDB 40 l.25-31 ; LDB 41 l.76
      const passe = franchirLaBordee(get, ship, target, side, piloteIAAgit()
        ? (tireur, faits) => (refuseParSonDieu(get, set, tireur, faits) ? null : franchirLaConscience(get, set, tireur, faits))
        : (tireur, faits) => franchirLaPorte(get, set, tireur, faits, { verbe: 'ouvrirLaBordee', args: [shipId, targetId] }));
      if (!passe) return;
      const opened = openCrewTestPending(get, ship, 'batterie'); // Artilleurs (UN jet/poste)
      if (!opened) return void refuserGeste(get, set, { motif: 'bordeeSansServant', navire: nomDe(ship) }); // MDG 14 l.39
      const modsDR = circonstancesDeLaBordee(get, ship, target);
      const extraDR = (opened.extraDR ?? 0) + sommeDesModificateursDR(modsDR);
      set({
        pendingShipBattery: { passe, shipId: ship.id, targetId: target.id, side, ...opened, ...(modsDR.length ? { modsDR, extraDR } : {}) },
        battle: { ...get().battle!, action: null, preview: null },
      });
      for (const part of opened.participants) if (!part.interactive) get().jetLancer('tirDeBatterie', part.id); // témoins (marins PNJ) auto-roulés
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



    // LDB 13 l.19 ; CRB 033 l.19 ; MyEdO/game#7448
    quitterLeCombat: () => {
      const { battle: ouvert, scene, catalogue } = get();
      const active = ouvert && !ouvert.over ? activeCombatant(ouvert) : undefined;
      if (!ouvert || !active || refusDeQuitterLeCombat({ scene, battle: ouvert, active }, catalogue)) return;
      if (isActionLocked(active, catalogue)) lacherLeBouclierDuBinome(get, set, active); // fuite forcée : ZI 13 l.193
      const battle = get().battle!;
      const sortants = [active.id, active.mountId, active.riderId].flatMap((id) => (id ? inBattleId(battle, id) ?? [] : []));
      const a: Applique = [];
      for (const c of sortants) sortirDeLaRencontre(c, 'fuite', null, a, catalogue);
      const [sortie, ...suites] = a;
      set({ battle: { ...battle, action: null, preview: null, log: prolonger(get(), battle.log, [evDAction('fuite', 'sortie-du-combat', sortie, active.id), ...evLines(suites, 'fuite', active.id)]) } });
      bus.emit(EVT.SCENE_DIRTY);
      if (!checkBattleOver(get, set)) advanceTurn(get, set);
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
      const [releve, ...suites] = retirerLEtat(active, COND.aTerre, 1, get().catalogue, { entite: { kind: 'action', id: 'relevement' } });
      set({ battle: { ...battle, ...prendreToutLeMouvement(battle, active, echelleDe(get().scene), get().catalogue), action: null, log: prolonger(get(), battle.log, [evDAction('deplacement', 'relevement', releve, active.id), ...evLines(suites, 'etat', active.id)]) } });
      bus.emit(EVT.SCENE_DIRTY);
    },

    // Se mettre À Terre au bord d'un passage où l'on ne tient pas debout, sans coût. LSS 38 l.15, l.25
    seMettreATerre: () => {
      const { battle, scene, catalogue } = get();
      if (!battle || battle.over || !scene) return;
      const active = activeCombatant(battle);
      const regle = active && passageARamper(scene, active, catalogue);
      if (!regle) return;
      const [tombe, ...suites] = seMettreATerreAuPassage(active, regle, catalogue);
      set({ battle: { ...battle, reachable: new Map(), log: prolonger(get(), battle.log, [evDAction('deplacement', 'mise-a-terre', tombe, active.id), ...evLines(suites, 'deplacement', active.id)]) } });
      bus.emit(EVT.SCENE_DIRTY);
    },

    // « Servir cette pièce » (MDG 12-13) : le héros ACTIF REJOINT un poste de siège adjacent — CHEF s'il est
    // non servi (arme octroyée, taguée mountSide ; tire au tour suivant via l'option 'poste'), sinon SUPPORT (Arme
    // d'équipe : occupe la pièce, compte dans l'Indice contre le sous-effectif, mais ne tire pas). MÊME mutation
    // KIND-AGNOSTIQUE (`serveAtPoste`) que l'IA et l'author-time ; `recomputeLoadout` canonicalise l'arme du chef.
    // GRATUIT (LDB 13 l.106), sauf la pièce qui nomme sa station : sa place et le Mouvement (EW 16 l.31). IA : `manPoste`.
    servirLePoste: (posteUid?: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active || isOutOfAction(active, get().catalogue)) return;
      const { catalogue, scene } = get();
      const servable = servablePostes(scene, active, battle.combatants, catalogue);
      // Pièce DÉSIGNÉE (clic sur la pièce) → ce poste ; sinon (bouton hotbar) → le 1er servable.
      const chosen = posteUid === undefined ? servable[0] : servable.find((sp) => sp.poste.item.uid === posteUid);
      if (!chosen) return;
      const { hull: vehicule, poste } = chosen;
      const station = entreeDe('stations', poste.station?.id, catalogue);
      const place = station && placeAPrendre(get(), battle, scene, active, { vehicule, station }, catalogue, poste);
      if (place && 'refus' in place) return;
      const admis = franchirLEchange(get, set, active, vehicule, place?.avec, [poste], { verbe: 'servirLePoste', args: [poste.item.uid] });
      if (!admis) return;
      const aCote = place?.saut && scene ? nearestFreeFoot(battle, scene, vehicule, active) : undefined;
      const faits = station && place ? prendreStation(battle, scene, active, { vehicule, station }, { idNeuf: get().forgerUnId, catalogue }, place.avec) : [];
      set({ battle: { ...battle, ...(station ? { ...prendreToutLeMouvement(battle, active, echelleDe(scene), catalogue), reachable: new Map() } : {}), action: null, log: prolonger(get(), battle.log, evLines(faits, 'etat', active.id)) } });
      for (const { passe, servant, poste: piece } of admis.pieces) {
        servirLaPiece(get, set, passe, servant, piece);
        recomputeLoadout(servant, catalogue);
      }
      if (place?.saut) sauterEnMarche(get, set, active, place.saut, aCote);
    },
    // « Quitter la pièce » (release) : le héros actif lâche le poste qu'il sert → il redevient servable par un autre.
    // `leaveChef` retire le lien + l'équipage + l'arme ; `recomputeLoadout` re-dérive sans la pièce. GRATUIT
    // (LDB 13 l.106), sauf la pièce qui nomme sa station, qu'il garde : le Mouvement (EW 16 l.31). Symétrique de `servirLePoste`.
    quitterLePoste: () => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active) return;
      const poste = active.mannedPoste;
      if (!poste) return;
      const { catalogue, scene } = get();
      leaveChef(active, poste, battle.combatants, catalogue);
      recomputeLoadout(active, catalogue);
      set({ battle: { ...battle, ...(poste.station ? { ...prendreToutLeMouvement(battle, active, echelleDe(scene), catalogue), reachable: new Map() } : {}), action: null, log: prolonger(get(), battle.log, [evDuGeste('detail', { id: active.id, nom: nomDe(active) }, { verbe: 'quitterLaPiece', piece: objetTenu(poste.item) }, { kind: 'action', id: poste.station ? 'abandon-poste-a-bord' : 'abandon-poste' })]) } });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // ADE II 08 l.233, l.258 ; LDB 13 l.79, l.106.
    pousserLEngin: () => {
      const { battle, scene } = get();
      if (!battle || battle.over || !scene) return;
      if (battle.action === 'poussee') return void get().desarmerLeMode();
      const active = activeCombatant(battle);
      const poussee = active && preparerPoussee(battle, scene, active, get().catalogue);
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
      const onSuccess: Flow = { kind: 'sequence', etapes: chiefs.map((c) => lierAuChef(c, active)) };
      const b = markActed(get, set);
      set({ battle: { ...b, action: null, log: prolonger(get(), b.log, [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'direction-equipe' } })]) } }); // le Test EST l'Action (réussite ou non)
      openSkillTest(get, set,
        { skill: { id: 'commandement' }, ...contexteDeBord(battle.combatants, active.id, chiefs[0].id, 'equipage'), difficulty: 'intermediaire', label: t('cs.teamCommandTest'), stake: combatStakeRef('equipe-direction', undefined, get().catalogue) },
        combatConditionCtx(active, {}, faitsDuLieu(get)), onSuccess, EMPTY_FLOW, { actorId: active.id });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // Sous `commandementDuLDB`, le Test est l'Action, et la réussite transfère 1 Avantage, plus 1 par DR (LDB 09 l.128 ;
    // LDB 13 l.106) ; sinon le Momentum se perd avant le Test, et l'allié qui le gagne est lié au porteur (CRB 037 l.29 ;
    // CRB 024 l.77 ; A53 de #6165).
    transmettreLeMomentum: (allieId: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      const cat = get().catalogue;
      if (!active || spendableAdvantage(battle, active) <= 0) return;
      const duLDB = regleDElanJoue('commandementDuLDB', cat);
      if (duLDB && (battle.acted || !canTakeAction(active, cat))) return;
      const allie = alliesAPorteeDeVoix(get().scene, active, battle.combatants).find((c) => c.id === allieId);
      if (!allie) return;
      const onSuccess: Flow = duLDB ? cederLeMomentum(get, active, [allie], true) : { kind: 'sequence', etapes: [cederLeMomentum(get, active, [allie]), lierAuChef(allie, active)] };
      if (duLDB) set({ battle: { ...markActed(get, set), action: null } }); // le Test EST l'Action
      journaliser(get, set, [], 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'transmettre-le-momentum' } })] });
      openSkillTest(get, set, { skill: { id: 'commandement' }, ...contexteDeBord(battle.combatants, active.id, allie.id, 'equipage'), difficulty: DIFFICULTE_PAR_DEFAUT, label: garanti(entreeDe('actions', 'transmettre-le-momentum', cat), 'transmettre-le-momentum', 'action').label, stake: combatStakeRef('momentum-transmis', undefined, cat) },
        combatConditionCtx(active, {}, faitsDuLieu(get)), onSuccess, EMPTY_FLOW, { actorId: active.id });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // Sous `commandementDuLDB` : LDB 09 l.124-126 ; LDB 13 l.106, l.118. Sinon : CRB 037 l.27 ; A51 de #6165.
    encourager: (allieId: string, etat: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      const cat = get().catalogue;
      if (!active?.pos || stacks(active, etat, cat)) return;
      let onSuccess: Flow;
      if (regleDElanJoue('commandementDuLDB', cat)) {
        if (battle.acted || !canTakeAction(active, cat)) return;
        const voix = alliesAPorteeDeVoix(get().scene, active, battle.combatants);
        const allie = voix.find((c) => c.id === allieId);
        if (!allie) return;
        const depuis = active.pos;
        const ordre = [allie, ...voix.filter((c) => c !== allie && c.pos).sort((a, b) => distanceEntre(echelleDe(get().scene), depuis, a.pos!) - distanceEntre(echelleDe(get().scene), depuis, b.pos!))];
        const bsoc = bonusDe(active, 'sociabilite', undefined, cat);
        const libelle = garanti(entreeDe('actions', 'encourager', cat), 'encourager', 'action').label;
        onSuccess = {
          kind: 'sequence',
          etapes: ordre.map((c, i): Flow => {
            const bonus: Flow = { kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: c.id, label: libelle, ops: [{ op: 'testMod', amount: BONUS_DE_LENCOURAGEMENT, contexte: 'psych', durationRounds: 2 }] } };
            return i < bsoc ? bonus : { kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: i - bsoc + 1 }, alors: bonus };
          }),
        };
        set({ battle: { ...markActed(get, set), action: null } }); // le Test EST l'Action
      } else {
        const brises = alliesAEncourager(get().scene, active, battle.combatants, etat, cat);
        const allie = brises.find((c) => c.id === allieId);
        if (!allie) return void refuserGeste(get, set, { motif: 'etatNonPorte' });
        const proches = brises.filter((c) => c !== allie);
        let retiresAvant = 0;
        // L'allié à qui un État est retiré est lié au porteur : l'allié choisi d'office, un autre au DR qui lui en laisse un.
        // A53 de #6165
        onSuccess = {
          kind: 'sequence',
          etapes: [allie, ...proches].flatMap((c): Flow[] => {
            const value = 1 - retiresAvant;
            const lien = retiresAvant ? { kind: 'si' as const, condition: { kind: 'slThreshold' as const, op: '>=' as const, value: retiresAvant + 1 }, alors: lierAuChef(c, active) } : lierAuChef(c, active);
            retiresAvant += Math.max(1, stacks(c, etat, cat)); // EER 084 l.77-85
            return [{ kind: 'effet', effet: { type: 'ops', on: 'heros', heroId: c.id, ops: [{ op: 'removeCondition', id: { id: etat }, value, valuePerSL: { every: 1, amount: 1, apresLePremier: true } }] } }, lien];
          }),
        };
      }
      journaliser(get, set, [], 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'encourager' } })] });
      openSkillTest(get, set, { skill: { id: 'commandement' }, ...contexteDeBord(battle.combatants, active.id, allieId, 'apaiserLEquipage'), difficulty: DIFFICULTE_PAR_DEFAUT, label: t('cs.encouragerTest'), stake: combatStakeRef('encouragement', undefined, cat) },
        combatConditionCtx(active, {}, faitsDuLieu(get)), onSuccess, EMPTY_FLOW, { actorId: active.id });
      bus.emit(EVT.SCENE_DIRTY);
    },
    // LDB 09 l.204, l.273 ; CRB 037 l.31-37
    tenterDIntimider: (intimidationId: IdDIntimidation, foeId?: string) => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active?.pos || !canTakeAction(active, get().catalogue)) return;
      startIntimider(get, set, active, intimidationId, foeId);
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
      journaliser(get, set, [], 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'momentum-au-rang' } })] });
      bus.emit(EVT.SCENE_DIRTY);
      jouerFlowEntier(runFlow(get, set, don));
    },
    // CRB 021 l.592
    transmettreLaProtection: (allieId: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      const cat = get().catalogue;
      const cout = active && prixDeLaReaction(spendableAdvantage(battle, active), active, bouclierUtilisable(active, cat), 'porteBouclierPreteSesPa', cat);
      const allie = active && alliesSansBouclier(get().scene, battle, active, cat).find((c) => c.id === allieId);
      if (!active || cout == null || !allie) return;
      payerLaReaction(get, active, cout);
      const sortie: EntreeDuJournal[] = [];
      emitCombatEvent('onProtectionPretee', { get, set, battle: get().battle, self: active, audience: [active], sink: (e) => sortie.push(e), triggerCtx: { victim: allie } });
      journaliser(get, set, sortie, 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'protection-du-bouclier' } })] });
      bus.emit(EVT.SCENE_DIRTY);
    },

    // Le garde-fou « tour gâché » (spec §1c-bis COIN) : finir avec l'Action intacte ARME la fin, le geste suivant
    // passe la main. L'IA et les flux internes passent, eux, par `advanceTurn`.
    terminerLeTour: () => {
      const s = get();
      const b = s.battle;
      const active = b ? activeCombatant(b) : undefined;
      if (active && laMontureLEmporte(active.id)) return;
      if (b && active && wastesAction(active, b, s.pendingCleave, catalogueDu(s)) && !endTurnArmed(b)) { s.armerLaFinDuTour(); return; }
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
      if (!target || !peutPrendrePourCible(hero, target, get().catalogue)) return;
      const detourne = refusDuDetourne(get, hero, target); // LDB 09 l.219
      if (detourne) return void refuserGeste(get, set, detourne);
      // Cible VALIDE seulement (arme à distance + bande de portée + Ligne de Vue) — sinon on N'OUVRE PAS la
      // modale (le tir résolu hors-tour heurterait la cascade). Le refus se DIT au point du geste
      // (`refusVisible`) : le survol, lui, ne montre plus rien sur une cible invalide (arbitrage 2026-08-24).
      const scene = get().scene;
      const weapon = firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), scene, hero, target, undefined, battle.combatants, undefined, undefined, get().catalogue);
      const separation = motifDeSeparation(battle.combatants, hero, target, get().catalogue, weapon.uid);
      if (separation) return void refuserGeste(get, set, { motif: separation });
      const blocked = !!(hero.pos && target.pos && scene) && !cibleDegagee(scene, pointDeVueDe(hero, hero.pos), target, makeLosMemo(scene, voileDuLieu(get(), hero), get().catalogue).clear, get().catalogue);
      // Chaque cause dit LA SIENNE : une cible hors de portée n'annonce pas un mur qui n'existe pas.
      if (weapon.type !== 'distance') return void refuserGeste(get, set, { motif: 'tirArmeDeMelee', arme: dataLabel(weapon.label) });
      if (!inFiringBand(objetDuNarratif(get().campaignNarratif, get().catalogue), scene, hero, target, weapon, get().catalogue)) return void refuserGeste(get, set, { motif: 'cibleHorsDePortee' });
      if (blocked) return void refuserGeste(get, set, { motif: 'ligneDeVueMasquee' });
      if (horsDuTirEnSelle(get(), battle, hero, target, weapon, get().catalogue)) return void refuserGeste(get, set, { motif: 'horsDuTirEnSelle', arme: dataLabel(weapon.label) }); // AA 09 l.40
      const tir: PendingAttack = { attackerId: hero.id, targetId: target.id, location: null, result: null, interrupt: true, tirImmobile: true };
      if (!franchirLaPorte(get, set, hero, atteintsDeLAttaque(get, withArmedStance(get, tir)).map(agressionDe), { verbe: 'declencherLeTirPreventif', args: [heroId, targetId] })) return;
      // Le tir se résout par la modale de jet NORMALE (jetLancer('attaque')/jetValider('attaque')) ; le tireur n'est PAS actif.
      // `pendingAttack.interrupt` → jetValider('attaque') applique le tir sans avancer le tour + épuise son tour normal.
      // La modale d'attaque est rendue par la CASCADE (CascadeModal → useAttackJetProps), comme TOUTE attaque :
      // on ouvre donc une cascade à une étape `jet:'attaque'` pour le tireur (refermée par jetValider('attaque')).
      // `tirImmobile: true` : l'interruption est un tir IMMOBILE d'office (elle coûte le Mouvement du tour) → pas
      // de pénalité « Tir en bougeant » (LDB 14), qui n'aurait aucun sens hors du tour du tireur.
      openAttackCascade(get, set, tir, 'Tir rapide', 'action/tirer');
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
      set({ battle: { ...b, handRaisedBy } });
      journaliser(get, set, [entreeDeGeste(null, { verbe: 'demanderLaPause', levee })], 'information');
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
      set({ battle: { ...markActed(get, set), action: null, log: prolonger(get(), get().battle!.log, [evDuGeste('defensive', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'defensive' } })]) } });
      bus.emit(EVT.SCENE_DIRTY);
    },

    /** L'Action de plus de l'actif (`actionDePlusOfferte`) : son Action lui est rendue, ses gestes d'avant restent faits
     *  (`ouvrirLActionDePlus`). ADE II 04 l.238 */
    prendreLActionDePlus: () => {
      const battle = get().battle;
      const active = battle && activeCombatant(battle);
      if (!battle || battle.over || !active || !actionDePlusOfferte(active, battle, get().catalogue)) return;
      set({ battle: { ...ouvrirLActionDePlus(active, battle, get().catalogue), action: null, moveSnapshot: null, log: prolonger(get(), battle.log, [evDuGeste('detail', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'action-de-plus' } })]) } });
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
      const pris = objetsPrisEnMain(hero, loadoutId, new Set(hero.weapons.map((w) => w.uid)));
      const passe = franchirLaPorte(get, set, hero, [portDe(pris)], { verbe: 'prendreLaPanoplie', args: [heroId, loadoutId] });
      if (!passe) return;
      gacherLaVisee(s.battle, hero, 'autre', s.catalogue);
      tenirLaPanoplie(get, set, passe, hero, loadoutId);
      bus.emit(EVT.SCENE_DIRTY);
    },

    /** Range `garniture` dans l'emplacement rapide `rang` de `heroId`, l'actif du combat ou, hors combat, un héros placé
     *  (`placeDuHeros`), ou le vide : ce qui s'y offre (`garnituresDe`) et rien d'autre. MyEdO/game#7778 */
    garnirLEmplacement: (heroId: string, rang: RangRapide, garniture: string | null) => {
      const s = get();
      const hero = s.battle ? actorIn(s, heroId) : placeDuHeros(s, heroId)?.heros;
      if (!hero) return;
      const refus = s.battle && refusDuTourDe(s, heroId, { motif: 'horsDuTour', qui: nomDe(hero) });
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const entree = garniture === null ? null : garnituresDe(s, hero).find((g) => g.id === garniture)?.entree;
      if (entree === undefined) return void refuserGesteDuSiege(get, set, { motif: 'offreAbsente', action: null });
      set(ecrireActeur(s, heroId, (c) => poserDansBarre(aSaBarre(s, c), rang, entree)));
    },

    /** Ouvre ou ferme la visière du casque `uid` : en combat, au prix de l'Action de l'actif. ADE3 25 l.34 */
    basculerLaVisiere: (uid: string) => {
      const s = get();
      const refus = refusDeBasculerLaVisiere(s, uid);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const porteurId = porteurDeLObjet(s, uid)!;
      set(ecrireLesPorteurs(s, {
        [porteurId]: (items) => items.map((i) => (i.uid === uid ? { ...i, visiereOuverte: i.visiereOuverte ? undefined : true } : i)),
      }, s.catalogue));
      const active = inBattleId(get().battle, porteurId);
      if (!active) return;
      active.aiming = false; // une autre action que le tir gâche la visée
      set({ battle: { ...markActed(get, set), action: null, log: prolonger(get(), get().battle!.log, [evDuGeste('detail', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'visiere' } })]) } });
      bus.emit(EVT.SCENE_DIRTY);
    },

    /** Réveille contre 1 point de Chance la rune capricieuse `rune` de l'objet `uid`, jusqu'à la fin du combat. DPG 33 l.60 */
    reveillerLaRune: (porteurId: string, uid: string, rune: string) => {
      const s = get();
      const refus = refusDeReveillerLaRune(s, porteurId, uid, rune);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const porteur = garanti(inBattleId(s.battle, porteurId), porteurId, 'porteur de la rune');
      reveiller(get, set, porteur, garanti(objetsEnMain(porteur).find((i) => i.uid === uid), uid, 'objet runique'), rune);
      bus.emit(EVT.SCENE_DIRTY);
    },

    // ── Action Viser : sur la cible au choix quand la visée la retient. LDB 14 l.61 ; CRB 036 l.175 ──
    prendreLaVisee: () => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active || !canTakeAction(active, get().catalogue)) return;
      startVisee(get, set, active);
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
    // (`withArmedStance`, combat/defense). Bascule, pas une Action.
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
      const recharge = rechargeDuTour(active, battle, weaponUid, get().catalogue);
      if (recharge) ouvrirLaRecharge(get, set, recharge.porteur, recharge.arme);
    },
    // DPG 30 l.167
    desarmerLaPiece: (posteUid?: string) => {
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active, battle } = barre, { catalogue } = get();
      if (refuseParSonEntree(get, set, garanti(actionDuVerbe(catalogue, 'desarmerLaPiece'), 'desarmerLaPiece', 'action de désamorçage'), active, battle)) return;
      const piece = pieceADesamorcer(active, battle, posteUid, catalogue);
      if (piece) ouvrirLeDesamorcage(get, set, piece.servant, piece.poste);
    },
    // LDB 62 l.258 ; CRB 086 l.238
    mettreFinALEntrave: (weaponUid: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active?.weapons.some((w) => w.uid === weaponUid)) return;
      const journal: EntreeDuJournal[] = [];
      for (const c of battle.combatants) retirerLesPions(c, (p) => p.armeQuiEntrave === weaponUid, journal, get().catalogue);
      if (!journal.length) return;
      set(touchActors(get()));
      const b = get().battle!;
      set({ battle: { ...b, action: null, log: prolonger(get(), b.log, evLines(journal, 'etat', active.id, undefined, entiteDAction('liberation-de-l-arme'))) } });
      bus.emit(EVT.SCENE_DIRTY);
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
      const cat = get().catalogue;
      const resolveTrapping = objetDuNarratif(get().campaignNarratif, cat);
      const poste = active.mannedPoste?.item.uid === rw.uid ? active.mannedPoste : undefined;
      if (choisirLaMunition(resolveTrapping, active, rw, uid, poste, cat)) dechargerApresUsage(resolveTrapping, active, rw, poste, battle.combatants, cat);
      journaliser(get, set, [], 'information', { extra: [evDuGeste('information', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'munition' } })] });
      bus.emit(EVT.SCENE_DIRTY);
    },

    /** Dépense un Point de Détermination du combattant `combattantId` pour l'une de ses options (LDB 17 l.59-61 ; LDB 09 l.487),
     *  l'actif à sa barre, un défenseur à sa modale, le porteur d'un jet de Psychologie dans sa fenêtre
     *  (`fenetreDeDetermination`), un acteur de l'IA Brisé qui se ressaisit : verdict `refusDeDetermination`, celui de
     *  l'immunité `refusDImmunite`, dit au siège qui pilote le porteur (`controlsCombatant`), muet pour un acteur de
     *  l'IA ; les Critiques et l'ivresse ignorés durent des Rounds, et se refusent hors combat, sauf les Critiques au Test étendu
     *  de qui le peut (`testEtenduSansCritiques`, HEPG 45 l.73). L'immunité frappe le jet de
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
      const etendu = option === 'ignorerLesCritiques' ? testEtenduSansCritiques(s, porteur) : null;
      const lignes = depenseDeDetermination(porteur, option, etat, s.gameTime, s.catalogue, !!etendu);
      if (!lignes) return; // rien à lever : le point n'est pas débité
      gacherLaVisee(s.battle, porteur, 'autre', s.catalogue);
      const jet = option === 'immuniserALaPsychologie' ? jetImmunise(get(), porteur) : null;
      set({ ...jet?.patch, ...etendu, ...touchActors(get()) });
      journaliser(get, set, lignes, 'information', { actorId: porteur.id, entite: entiteDAction(actionDuVerbe(s.catalogue, option)) });
      for (const l of lignes) if (l.sorte === 'fait' && l.fait.genre === 'reserve') corrompreParLaChance(get, set, porteur, l.fait);
      passerLeTestSansObjet(get, set);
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
      if (heroId !== undefined && heroId !== active.id) return void refuserGesteDuSiege(get, set, { motif: 'ramasserHorsDuTour', qui: nomOuAbsence(actorIn(s, heroId), 'combattant', heroId) });
      if (refuseParSonEntree(get, set, 'ramassage', active, battle, { entityId, pickKey: key })) return;
      const scene = s.scene!;
      const ent = scene.entities.find((e) => e.id === entityId && e.kind === 'prop');
      const objetDe = objetDuNarratif(s.campaignNarratif, s.catalogue);
      const pickable = ent && entityPickables(s.scene, ent, s.flags, objetDe, s.objetsAuSol, s.catalogue).find((p) => p.key === key);
      if (!ent || !pickable) return void refuserGesteDuSiege(get, set, { motif: 'ramasserInconnu' });
      if (!active.pos || !aPorteeDe(get().scene, { ...active.pos, altitude: active.altitude }, ent, get().catalogue, allongeDeLaPrise(active, s.objetsAuSol[entityId]?.[0].enc ?? 0, get().catalogue))) return void refuserGesteDuSiege(get, set, { motif: 'ramasserHorsDePortee', objet: dataLabel(pickable.label) });
      if (s.objetsAuSol[entityId]) {
        const faits = ramasserDuSol(get, set, entityId, active.id);
        set((s) => ecrireActeur(s, active.id, (c) => { const clone = structuredClone(c); tenirEnMainLibre(clone, key, get().catalogue); return clone; }));
        set({ battle: { ...markActed(get, set), action: null, log: prolonger(get(), get().battle!.log, faits.map((e) => evDAction('objet', 'ramassage', e, active.id))) } });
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
      if (eff.type === 'giveTrapping') remettreLeDon(get, set, eff, active.id);
      else nePeutPasDifferer(applyEffects(get, set, [eff]), 'combatSlice.pickupItem');
      // La feuille prise se FERME par un drapeau (`cleFeuilleRamassee`), jamais en réécrivant le Flow de
      // l'action : le document de scène est de la DONNÉE d'auteur, l'état de la partie vit dans les
      // drapeaux — et c'est le même drapeau que la fouille en exploration lit pour ne pas redonner ce
      // qui est déjà pris (`flowRestant`).
      set((s) => ({ flags: { ...s.flags, [cleFeuilleRamassee(entityId, action.id, idx)]: true } }));
      // Pool de ramassables vidé : `consume` → le décor disparaît ; sinon il reste (ses Effets non-objet
      // — journal/document — restent fouillables en exploration ; pas de sens à les grappiller en combat).
      const apres = get();
      if (action.consume && entityPickables(apres.scene, ent, apres.flags, objetDuNarratif(apres.campaignNarratif, apres.catalogue), apres.objetsAuSol, apres.catalogue).length === 0) {
        removeEntity(get, set, entityId);
        set({ battle: { ...markActed(get, set), action: null, log: prolonger(get(), get().battle!.log, [evDuGeste('objet', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'ramassage' } })]) } });
      } else {
        set({ scene: { ...scene }, battle: { ...markActed(get, set), action: null, log: prolonger(get(), get().battle!.log, [evDuGeste('objet', { id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'ramassage' } })]) } });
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
      const piece = gunner?.weapons.find((w) => w.uid === sa.weaponUid);
      const refus = gunner && piece && refusDuLargage(get(), gunner, piece, pt);
      if (refus) {
        if (controlsCombatant(get(), gunner)) refuserGeste(get, set, refus);
        return;
      }
      const fermerLePlaceur = () => get().fenetreFermer('viseeDeSiege'); // MÊME porte que la sortie d'interlude
      if (!gunner || isOutOfAction(gunner, get().catalogue) || !canTakeAction(gunner, get().catalogue) || battle.acted) return void fermerLePlaceur();
      const [aim] = combatantsWithinRadius(get().scene, pt, 0, sa.radius, battle.combatants, (c) => peutPrendrePourCible(gunner, c, get().catalogue) && !refusDuDetourne(get, gunner, c));
      if (!aim) {
        fermerLePlaceur();
        if (controlsCombatant(get(), gunner)) refuserGeste(get, set, { motif: 'siegeSansCible', qui: nomDe(gunner) });
        return;
      }
      // Pilonnage : la pièce est SERVIE (hors loadout main/secondaire) → `openAttackCascade` ne gate jamais un
      // canon monté (`attackHandGate` = null), mais passe par le MÊME point partagé que les autres attaques.
      const pilonnage: PendingAttack = { attackerId: gunner.id, targetId: aim.id, location: null, result: null, weaponUid: sa.weaponUid, center: { ...pt }, siege: true };
      if (!franchirLaPorte(get, set, gunner, atteintsDeLAttaque(get, pilonnage).map(agressionDe), { verbe: 'poserLePointDImpact', args: [{ ...pt }] })) return;
      fermerLePlaceur();
      openAttackCascade(get, set, pilonnage, 'Pilonnage', 'feu/explosif');
    },
    frapperEnBalayage: (targetId: string) => {
      const pc = get().pendingCleave;
      const cible = ciblesDuBalayage(get()).find((t) => t.id === targetId);
      const attaquant = inBattleId(get().battle, pc?.attackerId);
      if (!pc || coupEnCours(get()) || !cible || !attaquant || !franchirLaPorte(get, set, attaquant, [agressionDe(cible)], { verbe: 'frapperEnBalayage', args: [targetId] }, { enchaine: true })) return;
      set({ pendingAttack: { attackerId: pc.attackerId, targetId, location: null, result: null, cleave: true } }); // sur l'offre du coup précédent (#5636)
    },
    frapperDeLaSecondeArme: (targetId: string) => frapperDeLaSeconde(get, set, targetId),


    lancerLeCombat: (encounterId: string, onVictory?: Flow, opts?: Parameters<MachinerieDuNoyau['lancerLeCombat']>[2]) => {
      const { scene, party, partyPos, catalogue: cat } = get();
      const camps = opts?.camps;
      if (!scene || refusDeLancerLeCombat(get(), encounterId, camps)) return;
      if (confierAuxNaissances(get, set, [structuredClone({ verbe: 'lancerLeCombat', rencontre: encounterId, ...(onVictory ? { onVictory } : {}), ...(opts ? { opts } : {}) })])) return;
      quitterLeTravail(get, set, get().compagnieDuGroupe);
      const rencontre = garanti(rencontreDeLaScene(get(), encounterId), encounterId, 'rencontre de la scène');
      const { enc, victoire } = structuredClone({ enc: rencontre, victoire: onVictory }); // #2097
      // Couture UNIVERSELLE de suspension (noyau/cascade.ts) : un combat qui s'ouvre PENDANT une
      // cascade active (ex. un abordage déclenché par l'applier d'une étape de voyage) la PARQUE au
      // lieu de la perdre au `resetFields('combatStart')` ci-dessous — jamais un cas spécial « mer ».
      suspendActiveCascade(get, set);
      // Les cases des membres de la rencontre ne reçoivent aucun héros (`formationDeCombat`).
      const adversaires: Pt[] = [];
      const prises = new Set((enc.members ?? []).flatMap((m) => {
        const ent = scene.entities.find((e) => e.id === m.entityId.id);
        if (m.side !== 'allie' && ent?.pos) adversaires.push(ent.pos);
        return ent?.pos ? footprintTiles(ent.pos, ent.vehicule ? 1 : coteDeLEmpreinte(ent, cat)).map((p) => tileKey(p.x, p.y, ent.z ?? 0)) : [];
      }));
      const { campaignNarratif } = get();
      const resolveTrapping = objetDuNarratif(campaignNarratif, cat);
      const sortieALEntree: Applique = [];
      const ancre = camps ? garanti(enc.adversaire && scene.entryPoints?.[enc.adversaire.id], encounterId, 'ancre de l’adversaire') : null;
      const depart = (enc.depart && scene.entryPoints?.[enc.depart.id]) ?? partyPos;
      // Le camp du groupe, au départ de la rencontre (`EncounterDef.depart`), sinon où il se tient : le groupe engagé, ou les
      // compagnies de son camp ; le camp adverse, à l'ancre de la rencontre. La réserve d'un camp entre plus tard
      // (`faireEntrerLaReserve`). Celui qui donne l'assaut (`enc.siege`) amène les machines de siège de son effectif.
      const attend = new Set(opts?.scenario?.reserve?.membres);
      const entrants = (heros: readonly Combatant[]) => heros.filter((h) => !attend.has(h.id));
      const effectifs = (liste: readonly AdversaireDuCombat[]): Combatant[] => liste.flatMap(({ compagnie }) => effectifDeLaCompagnie(get(), compagnie));
      const machinesDuCamp = (camp: NonNullable<EncounterDef['siege']>, effectif: readonly Combatant[]) => (enc.siege === camp ? machinesDe(get().possessions, effectif) : []);
      const { heros: heroes, batteries: nosBatteries } = formerLesHeros(get(), entrants(camps?.groupe ? membresEngages(get(), camps.groupe) : party), 'heros', depart, ancre ? [ancre] : adversaires, prises, sortieALEntree,
        machinesDuCamp('groupe', camps?.groupe ? effectifs(camps.groupe) : party));
      const { heros: adverses, batteries: leursBatteries } = camps && ancre
        ? formerLesHeros(get(), entrants(membresEngages(get(), camps.adverses)), 'ennemi', ancre, [depart], prises, sortieALEntree, machinesDuCamp('ennemis', effectifs(camps.adverses)))
        : { heros: [], batteries: [] };
      const batteries = [...nosBatteries, ...leursBatteries];
      // Chaque machine en batterie entre sous l'uid de sa possession, sa pièce avec elle, que `finalizeBattle` rend au registre. MyEdO/game#7632 ; MyEdO/game#7464
      const machines = batteries.map(({ kind, facing, mise: { machine, pos, servants } }): Combatant => {
        const engin = garanti(machine.exemplaire.trappingId, machine.uid, 'fiche de la machine');
        const emplacement = garanti(siegeEmplacementEntity(machine.uid, engin, pos, { crewIds: servants, facing }, cat), engin, 'emplacement de la machine');
        const affut = ficheDEntite(emplacement, presetDuNarratif(campaignNarratif), sourceSansDe, resolveTrapping, cat);
        return { ...affut, postes: affut.postes?.map((poste) => ({ ...poste, item: structuredClone(machine.exemplaire) })), kind, pos };
      });
      // Le véhicule du trajet entre sous l'uid de sa possession, que `finalizeBattle` rend au registre. EW 17 ; #7491
      const vehiculeDuTrajet = camps ? undefined : vehiculeEnRencontre(get(), heroes, cat);
      if (vehiculeDuTrajet) machines.push(vehiculeDuTrajet);
      // Chaque membre RÉFÉRENCE une entité de la scène. L'entité PORTE le profil/apparence/arme/traits
      // — on résout (membre + entité appariés), puis on spawne en CONSERVANT l'id de l'entité :
      // identité UNIFIÉE explo↔combat (Combatant.id === SceneEntity.id),
      // pas de figurant dupliqué, et réconciliation post-combat directe (finalizeBattle).
      const byEntity = new Map(scene.entities.map((e) => [e.id, e]));
      const roster = (enc.members ?? [])
        .map((m) => ({ m, ent: byEntity.get(m.entityId.id) }))
        .filter((r): r is { m: typeof r.m; ent: SceneEntity } => !!r.ent);
      // La fiche du membre (`ficheExigeeDuPnjDeScene`) entre en rencontre comme un héros (`entreeEnRencontre`). #2333
      const accueil = accueilDuGroupe(get());
      const enemies = roster.map(({ ent }) => entreeEnRencontre(ficheExigeeDuPnjDeScene(get(), ent, accueil), sortieALEntree, get().catalogue));
      // MSRC 07 l.48-58 ; MDG 13 l.571-582
      const voieDuTrajet = get().travelPlan?.vehicle?.voie;
      if (voieDuTrajet) for (const coque of enemies.filter(isVehicle)) Object.assign(coque, { voie: voieDuTrajet });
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
      const surLeNavireDeCampagne = (!travelPlan?.sea && !travelPlan?.river && !travelPlan?.air) || estLeNavireDeCampagne(travelPlan.vehicle, vessel0);
      const coquesDesignees = enemies.filter((_, i) => roster[i].m.navireDeCampagne);
      const coqueDeCampagne = coquesDesignees.length === 1 ? coquesDesignees[0] : undefined;
      if (surLeNavireDeCampagne && vessel0 && coqueDeCampagne?.kind === 'heros'
        && estNavire(coqueDeCampagne, cat) && lierLaCoqueDeCampagne(coqueDeCampagne, vessel0)) {
        rechargerLesAvariesDuNavire(coqueDeCampagne, vessel0, cat);
        coqueDeCampagne.upgrades = vessel0.upgrades ? [...vessel0.upgrades] : undefined; // MDG 12 l.295-313
        coqueDeCampagne.cargoEnc = chargeDuNavireDeCampagne(get(), cat);
        const postes = postesDeLaCoque(roster[enemies.indexOf(coqueDeCampagne)].ent.postes, entreeDe('vehicles', vessel0.vehicleId, cat));
        if (postes) prendreLesPieces(coqueDeCampagne, vessel0, postes, cat);
        if (travelPlan?.vehicle && estLeNavireDeCampagne(travelPlan.vehicle, vessel0)) {
          synchroniserLesEtatsNavals(coqueDeCampagne, travelPlan.vehicle, cat);
          coqueDeCampagne.cadences = structuredClone(travelPlan.vehicle.cadences);
        }
        if (vessel0.label) coqueDeCampagne.label = vessel0.label;
      }
      roster.forEach(({ m }, i) => {
        if (m.ridesEntityId == null) return;
        const mi = idxByEntity.get(m.ridesEntityId.id);
        const mount = mi == null ? undefined : enemies[mi];
        if (!mount || !accepteUnCavalier(mount, enemies[i], cat)) return;
        mount.mountable = true;
        mountUp(enemies[i], mount, []); // partage la position/empreinte de la monture (LDB 14 l.179)
        harnacher(enemies[i], mount);
      });
      // Les invocations posées dans la scène combattent au camp que leur Sort leur donne, sous leur lien et leur échéance d'horloge. LDB 46 l.93
      const membres = new Set(roster.map(({ ent }) => ent.id));
      enemies.push(...invocationsEnScene(get()).filter((c) => !membres.has(c.id)).map((c) => entreeEnRencontre(garanti(ficheDuPnjDeScene(get(), c.id, null), c.id, 'fiche de l’invocation'), sortieALEntree, cat)));
      // Formation runtime des servants d'un poste TERRESTRE crewé (#210 résidu) : un servant sans position
      // PROPRE authorée (pos == celle de la coque) est réparti en anneau autour de l'empreinte.
      // Un navire tiré, sans cap d'auteur, prend celui de `orienterLesCombattants` : vers l'adversaire le plus proche.
      const capALaPose = (corps: readonly Combatant[]) => (hull: Combatant): Dir8 | undefined => {
        const cap = byEntity.get(hull.id)?.facing, { pos } = hull;
        if (cap || !pos || !corps.some((c) => hull.crewIds?.includes(c.id) && tireLaCoque(c, cat)) || !estNavire(hull, cat)) return cap;
        const adversaire = maxBy(corps.filter((c) => c.pos && (campOf(c) === 'groupe') !== (campOf(hull) === 'groupe')), (c) => -distanceEntre(echelleDe(scene), c.pos!, pos))?.item;
        return adversaire && facingToward(pos, adversaire.pos!, echelleDe(scene));
      };
      const poses = [...heroes, ...adverses, ...enemies];
      autoFormCrews(poses, scene, capALaPose(poses), cat);
      const zones = [...sceneZonesToBattle(scene.effectZones, scene.dimensions), ...structuredClone(zonesEnJeu({ scene })), ...bandeDeLAlea(get(), scene, [...heroes, ...adverses, ...enemies])];
      separerLesCorps(scene, zones, [...heroes, ...adverses, ...machines], enemies, cat);
      const sortieDePoursuite = opts?.poursuite && entrerParLaPoursuite(heroes, enemies, opts.poursuite, sortieALEntree, cat);
      const presents = heroes.filter((h) => !h.outOfRencontre);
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
      // `heroesAlive` ne compte pas les bêtes possédées (`possessionEnJeu`, `checkBattleOver`).
      const aLaPiece = new Set([...batteries.flatMap(({ mise }) => mise.servants), ...(vehiculeDuTrajet?.crewIds ?? [])]);
      const { montures, compagnons } = betesDesHeros(get(), presents, { combatants: [...heroes, ...adverses, ...machines, ...enemies, ...structures], zones }, sortieALEntree, aLaPiece);
      // Les bêtes du groupe à l'attelage de son navire, à l'eau devant sa proue ; sans place, comme sur la scène du pont,
      // elles n'entrent pas en rencontre. TOS 24 l.9-19
      const coqueTiree = enemies.find((c) => c.pos && estLeNavireDeCampagne(c, vessel0));
      const betesDuNavire = coqueTiree ? get().possessions.flatMap((p) => (p.nature === 'bete' && tireLaCoque({ station: p.corps?.station }, cat) && possessionLaOuEstLeGroupe(get(), p) ? [projeterLaBete(p, { ...coqueTiree.pos! }, cat)] : [])) : [];
      const attelage: Combatant[] = [];
      if (coqueTiree && betesDuNavire.length) {
        const equipage = coqueTiree.crewIds ?? [];
        coqueTiree.crewIds = [...equipage, ...betesDuNavire.map((c) => c.id)];
        const corps = [...heroes, ...adverses, ...machines, ...enemies, ...structures, ...montures, ...compagnons, ...betesDuNavire];
        const placees = new Set(autoFormCrews(corps, scene, capALaPose(corps), cat, coqueTiree).map(({ mobile }) => mobile.id));
        attelage.push(...betesDuNavire.filter((c) => placees.has(c.id)).map((c) => entreeEnRencontre(c, sortieALEntree, cat)));
        coqueTiree.crewIds = [...equipage, ...attelage.map((c) => c.id)];
      }
      // MSRC 14 l.159-161 : les cordes des lignes de grappin, objets à Blessures, et les amarrages qu'elles tiennent.
      const { cordes, amarrages } = poserLesGrappins(enc.grappins, scene, [...heroes, ...adverses, ...machines, ...enemies, ...structures, ...montures, ...compagnons, ...attelage], cat);
      const all = structuresDesZones([...heroes, ...adverses, ...machines, ...enemies, ...structures, ...montures, ...compagnons, ...attelage, ...cordes], zones, cat);
      // COUCHE MER (navire-unité, MDG 14) : le groupe EMBARQUE — les PJ tiennent les rôles de leur navire
      // (l.39 « la performance des Personnages représente celle de tout l'équipage »). On les rattache à la coque
      // ALLIÉE (celle de campagne si connue, sinon la 1re coque alliée) → PASSAGERS (hors ordre ET hors rendu),
      // qui s'expriment par les Tests d'équipage (manœuvre / bordée) et n'ont pas de tour individuel person-scale.
      if (isMerScene(scene)) {
        const allyHull = all.find((c) => estLeNavireDeCampagne(c, vessel0))
          ?? all.find((c) => estNavire(c, cat) && campOf(c) === 'groupe');
        if (allyHull) allyHull.crewIds = [...new Set([...(allyHull.crewIds ?? []), ...[...heroes, ...compagnons].map((c) => c.id)])];
      }
      for (const c of all) chargerLesArmesDuCombattant(resolveTrapping, c, cat);
      // Postes d'artillerie (MDG 12-13) : sert chaque poste de coque à son chef de pièce (mannedPoste +
      // octroi du canon dérivé). Après le spawn, sur TOUS les combattants (héros/allié/ennemi indifférent).
      applyShipPostes(all, get().catalogue);
      for (const { mise } of batteries) {
        const [poste] = garanti(all.find((c) => c.id === mise.machine.uid)?.postes, mise.machine.uid, 'poste de la machine');
        for (const id of mise.servants.slice(1)) renforcerLaPiece(garanti(all.find((c) => c.id === id), id, 'servant de la machine'), poste);
      }
      // Qui tient une station d'un véhicule sans ponts y partage sa case. #7491
      for (const c of all) {
        const bord = vehiculeDeBord(all, c, cat);
        if (bord?.pos) c.pos = { ...bord.pos };
      }
      // L'altitude de chaque véhicule, à lui et à son équipage : celle du vol pour l'appareil du groupe, sinon celle de son entité.
      for (const v of all.filter(isVehicle)) poserLAltitude(all, v, (estLeNavireDeCampagne(v, vessel0) ? travelPlan?.air?.altitude ?? travelPlan?.vehicle?.altitude : undefined) ?? v.altitude ?? 0);
      // Hauteur métrique au SPAWN : stampe `pos.h` (relief de la scène) sur TOUS les combattants posés —
      // héros, ennemis, structures et montures — pour que la distance verticale et le −10 « en contrebas »
      // partent justes (RAFRAÎCHIE ensuite à chaque déplacement via `placeCombatant`).
      for (const c of all) if (c.pos) placeCombatant(c, scene, c.pos, cat);
      const ctxDeStation = { idNeuf: get().forgerUnId, catalogue: cat };
      for (const c of all) sortieALEntree.push(...accorderLaStation(all, c, ctxDeStation));
      // Surprise (LDB 13) : si l'encounter le déclare, le camp embusqué teste Perception vs Discrétion.
      // EDOC 08 l.157.
      const groupeProtege = enc.surprise === 'groupe'
        && (opts?.noSurprise === 'groupe' || (!!travelPlan?.land && groupeAuxAguets(travelPlan.stage)));
      const doSurprise = !!enc.surprise && opts?.noSurprise !== true && !groupeProtege;
      prendreLesPostures(scene, all, get().catalogue);
      const battle: BattleState = {
        combatants: all,
        // L'ordre se pose après la phase d'Initiative (`reprendreLOuverture`).
        order: [],
        baseOrder: [],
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
        log: prolonger(get(), [], [ev('round', entreeDeJalon({ flux: 'combat', moment: 'ouverture' })), ...evLines(sortieALEntree, 'etat')]),
        over: null,
        onVictory: victoire ?? enc.onVictory,
        victoryCondition: enc.victoryCondition,
        ...(rixeEnCours(get()) ? { banRanged: true, coupsRetenus: true } : { banRanged: enc.banRanged }),
        siege: enc.siege,
        dangereuse: enc.dangereuse,
        butinDesVaincus: enc.butinDesVaincus,
        deroute: enc.deroute,
        objetsUtilises: [],
        ...sortieDePoursuite,
        amarrages,
        // Pièges/hasards authorés de la scène → zones de bataille PERMANENTES (même runtime que les sorts).
        zones,
        // Réserves d'Avantage par camp (AA 11 l.53-65) : seulement en mode « Avantage de groupe ».
        // Positionnement initial AUTO-dérivé : Surnombre + Surprise (calculés) + Manœuvrabilité/Menace/
        // Terrain (marqueurs éditables de la rencontre, AA 11 l.53-65).
        advantagePools: groupAdvantage(cat) ? startAdvantagePools(all, doSurprise, enc) : undefined,
      };
      battle.log = prolonger(get(), battle.log, evLines(all.flatMap((v) => logerLEquipageEnVol(battle, scene, v, ctxDeStation)), 'etat'));
      mettreAuContactDeLaProie(scene, battle, cat);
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
      set({ ...resetFields('combatStart'), ...(opts?.convoi ? { cargoRaid: true } : {}), battle, mode: 'battle', scene: deboutScene, scheduledEffects: get().scheduledEffects.filter((e) => !e.interruptible), party: get().party.map((h) => compteursDeRencontreRemis(h, get().catalogue)) });
      if (opts?.scenario) {
        const { reserve } = opts.scenario;
        const tenus = (liste: readonly AdversaireDuCombat[]): AdversaireDuCombat[] =>
          liste.flatMap(({ compagnie, membres }) => (membres.some((id) => attend.has(id)) ? [{ compagnie, membres: membres.filter((id) => attend.has(id)) }] : []));
        const duGroupe = reserve?.camp === 'groupe';
        poserLeScenario(get, set, opts.scenario, reserve && ancre && camps ? {
          camp: reserve.camp, auRound: reserve.auRound, compagnies: tenus((duGroupe ? camps.groupe : camps.adverses) ?? []),
          depart: { ...(duGroupe ? depart : ancre) }, cible: { ...(duGroupe ? ancre : depart) },
        } : undefined);
      }
      get().orienterLesCombattants();
      const ouverture = doSurprise ? { surprise: enc.surprise! } : {};
      if (!ouvrirLaPhaseDInitiative(get, set, all, { ouvertureDuCombat: ouverture })) reprendreLOuverture(get, set, ouverture);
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
      const sortElu = a === 'incantation' ? { selectedSpellId: battle.selectedSpellId, selectedSupportUid: battle.selectedSupportUid, sortLibre: battle.sortLibre } : { selectedSpellId: null, selectedSupportUid: undefined, sortLibre: undefined };
      // Changer (ou quitter) le mode armé oublie le PORTEUR élu du mode Dissiper : son panneau de
      // paramètre n'a plus de déclencheur allumé d'où naître.
      // Le mode Pousser peint SA portée (`reachable`, `pousserLEngin`) : le quitter la purge.
      const reachable = battle.action === 'poussee' && a !== 'poussee' ? new Map() : battle.reachable;
      set({ battle: { ...battle, action: a, ...sortElu, preview: null, reachable }, dispelCarrierId: null });
      bus.emit(EVT.SCENE_DIRTY);
    },

    // ── Guérison (LDB 09 l.254-269) — soin de Blessures / arrêt d'Hémorragie ──
    ouvrirLaGuerison: (targetId: string) => {
      // La barre du geste (`barreDuGeste`) ; le Soin armé.
      const barre = barreDuGeste(get());
      if (barre.forme !== 'ouverte') return void refuserGesteDuSiege(get, set, barre.raison);
      const { active: healer, battle } = barre;
      if (refuseParSonEntree(get, set, 'soins', healer, battle)) return;
      if (battle.action !== 'soins') return void refuserGesteDuSiege(get, set, { motif: 'soinNonArme' }); // le commit du mode armé (`HEAL_MODE`)
      const target = inBattleId(battle, targetId);
      if (!target) return void refuserGesteDuSiege(get, set, { motif: 'patientIntrouvable' });
      if (!campAuContact(get().scene, battle, healer).some((c) => c.id === target.id)) return void refuserGesteDuSiege(get, set, { motif: 'patientHorsDeContact', qui: nomDe(target) });
      // L'acte d'ouverture : le premier que le soigneur ouvre sur la cible ; il se change par `jetRegler('soins', 'mode')`.
      const ouverture = ouvertureDuSoin(get(), healer, target);
      if (!estUneOuverture(ouverture)) return void refuserGesteDuSiege(get, set, ouverture);
      set({
        pendingHeal: soinOuvert(get(), healer, target, ouverture),
        battle: { ...battle, action: null },
      });
    },

    // ── Contre-mesure « Asperger d'eau » (MDG 16 l.19, #497 ; VDM 10 l.314) ──

    /** « Asperger d'eau » : Action DIRECTE (aucun jet, aucune modale) — pose `wateredThisRound` sur
     *  la cible, lui joue ses effets `onAsperge`, dépense le contenant et l'Action. `cibleId` explicite (choix
     *  parmi plusieurs candidats) sinon le 1ᵉʳ candidat éligible (MÊME patron que `servirLePoste`).
     *  Candidats : `ciblesAAsperger`. */
    aspergerDEau: (cibleId?: string) => {
      const battle = get().battle;
      if (!battle || battle.over) return;
      const active = activeCombatant(battle);
      if (!active || battle.acted || !canTakeAction(active, get().catalogue)) return;
      const cat = get().catalogue;
      const candidates = ciblesAAsperger({ active, battle, scene: get().scene, campaignNarratif: get().campaignNarratif }, cat);
      const target = cibleId ? candidates.find((c) => c.id === cibleId) : candidates[0];
      if (!target) return;
      const lignes = [entreeDeGeste({ id: active.id, nom: nomDe(active) }, { verbe: 'joue', entite: { kind: 'action', id: 'aspersion' }, cible: { id: target.id, nom: nomDe(target) } })];
      const contenant = garanti(active.items?.find((it) => itemCapability(it, 'waterContainer')), 'aspersion', 'contenant d’eau');
      retirerLesUnites(active, { [contenant.uid]: 1 }, lignes, { entite: { kind: 'action', id: 'aspersion' } }, cat);
      target.wateredThisRound = true;
      emitCombatEvent('onAsperge', { get, set, battle, self: target, audience: [target], sink: (e) => lignes.push(e), triggerCtx: { victim: active } });
      finishPlayerAction(get, set, { auteur: active.id, action: 'aspersion' }, lignes, 'detail');
    },

    /** Incante le sort `spellId` de `lanceurId` (LDB 46). En combat, la cible se désigne au clic : le sort ARME le mode
     *  d'incantation de l'actif, et un sort de ZONE ouvre sa modale DIRECTEMENT (flux « jet puis pose », LDB 47 l.15).
     *  Hors combat, le lanceur du groupe cible `cibleId` (lui-même par défaut), un sort NON offensif : les Projectiles
     *  magiques exigent une cible ennemie ; un Rituel vise la cible qu'il déclare (`cibleDuRituel`). */
    incanterLeSort: (lanceurId: string, spellId: string, cibleId?: string, supportUid?: string) => {
      const s = get();
      const battle = s.battle;
      const lanceur = actorIn(s, lanceurId);
      const spell = entreeDe('spells', spellId, get().catalogue);
      if (!lanceur || !spell) return;
      const refus = refusDIncantation(s, lanceur, spell, cibleId, supportUid);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const geste = (viseeId: string): GesteRetenu => ({ verbe: 'incanterLeSort', args: [lanceurId, spellId, viseeId, ...(supportUid === undefined ? [] : [supportUid])] });
      if (battle) {
        set({ battle: { ...battle, action: 'incantation', selectedSpellId: spellId, selectedSupportUid: supportUid, sortLibre: undefined, reachable: new Map() } });
        castZoneSpell(get, set, lanceur, spellId, geste(lanceurId), supportUid); // no-op si le sort n'est pas une ZdE chiffrable
        bus.emit(EVT.SCENE_DIRTY);
        return;
      }
      if (spell.isRitual) return void ouvrirLeRituel(get, set, lanceur, spell, { cibleId });
      const visee = cibleHorsCombat(s, lanceur, spell, cibleId)!;
      const cible = pnjsAReveler(s, spell).some((c) => c.id === visee.id) ? hebergerLePnjGarde(get, set, s.scene?.id, visee) : visee;
      castSpell(get, set, lanceur, cible, spellId, geste(cible.id), supportUid); // pose `pendingCast` (missile:false)
    },

    /** Qui se sert de l'objet `uid` (`utilisateurDeLObjet`) l'utilise (potion, drogue, bandage, outil, pièce servie), dans son usage
     *  `vise`, celui par défaut sans lui (`usageDeLObjet`), Action gratuite
     *  (LDB 13 l.106) : consommé AVANT l'effet (dose unique) sauf s'il est réutilisable (`usageConsommeLObjet`), son Flow joué par la voie du contexte (`runConsumable` : un
     *  Test « au boire » devient en combat une étape de cascade influençable, hors combat il ouvre sa modale), et le Mouvement du Tour pris quand il s'en paie (`usagePayeDuMouvement`). En combat,
     *  l'actif à sa barre ; hors combat, un héros du groupe depuis sa fiche. */
    utiliserLObjet: (uid: string, vise?: UsageVise) => {
      const porteurId = utilisateurDeLObjet(get(), uid);
      if (!porteurId) return void refuserGesteDuSiege(get, set, { motif: 'objetSansPorteur' });
      const s = get();
      const battle = s.battle;
      const porteur = membreParId(s, porteurId);
      const it = porteur?.items?.find((i) => i.uid === uid) ?? posteDeLaBataille(uid, battle?.combatants ?? [])?.poste.item;
      if (!porteur || !it) return void refuserGesteDuSiege(get, set, { motif: 'objetHorsDesHeros' });
      if (refuseSi(get, set, (s) => refusHorsDuJeu(s, porteur))) return;
      if (battle) {
        const refus = refusDuTourDe(s, porteurId, { motif: 'consommableHorsDuTour', qui: nomDe(porteur) });
        if (refus) return void refuserGesteDuSiege(get, set, refus);
      }
      const resolveTrapping = objetDuNarratif(s.campaignNarratif, get().catalogue);
      const vu = usageDeLObjet(it, resolveTrapping, get().catalogue, vise);
      const flow = vu && consommableDe(it, resolveTrapping, get().catalogue, vu.vise);
      if (!flow) return void refuserGesteDuSiege(get, set, { motif: 'objetNonConsommable', objet: dataLabel(it.label) });
      if (refuseSi(get, set, (s) => refusDeConsommer(s, porteur, it, flow, vu.vise))) return;
      const entite = entiteDAction('usage-objet')!;
      const { perdu, suites } = payerLUsage(get, set, porteur, it, vu.vise);
      gacherLaVisee(battle, porteur, 'action', s.catalogue); // LDB 14 l.61
      if (battle && usagePayeDuMouvement(it, resolveTrapping)) set({ battle: { ...battle, movementUsed: mountMovement(battle, porteur, echelleDe(s.scene)), reachable: new Map() } });
      set(touchActors(get()));
      journaliser(get, set, [...(perdu.length ? perdu : [entreeDeGeste({ id: porteur.id, nom: nomDe(porteur) }, { verbe: 'utiliser', objet: objetTenu(it) })]), ...suites], 'objet', { actorId: porteur.id, entite });
      runConsumable(get, set, garanti(membreParId(get(), porteurId), porteurId, 'porteur de l’objet utilisé'), it, { vise: vu.vise });
      const b = get().battle;
      // Les lignes du Flow (inline) rejoignent le journal du combat.
      if (b) set({ battle: { ...b, action: null, log: prolonger(get(), b.log, drainPendingLog(get, set)) } });
      bus.emit(EVT.SCENE_DIRTY);
    },

    /** Focalise le sort d'Arcane ou de Domaine `spellId` de `lanceurId` (Test étendu de Focalisation, LDB 46) : OUVRE
     *  son étape (`etapeDeFocalisation`). En combat, l'actif à sa barre, au verdict de l'entrée `focalisation` ; hors combat,
     *  un lanceur du groupe, aux verdicts `refusHorsDEtatDAgir`, `refusDeFocalisation` et `refusDeLireAuGrimoire`, un Rituel s'y ouvrant entier
     *  (`ouvrirLeRituel`) ; puis, partout, `refusDuSortIndisponible`. */
    // CRB 021 l.728
    incanterEnActionGratuite: (lanceurId: string, spellId: string) => {
      const s = get();
      const battle = s.battle;
      const lanceur = actorIn(s, lanceurId);
      const spell = entreeDe('spells', spellId, s.catalogue);
      if (!battle || !lanceur || !spell) return;
      const refus = refusDuTourDe(s, lanceur.id, { motif: 'horsDuTour', qui: nomDe(lanceur) });
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      if (refuseParSonEntree(get, set, 'incantation-gratuite', lanceur, battle, { spellId })) return;
      const indisponible = refusDuSortIndisponible(lanceur, spell, s.catalogue);
      if (indisponible) return void refuserGesteDuSiege(get, set, indisponible);
      set({ battle: { ...battle, action: 'incantation', selectedSpellId: spellId, selectedSupportUid: undefined, sortLibre: true, reachable: new Map() } });
      castZoneSpell(get, set, lanceur, spellId, { verbe: 'incanterEnActionGratuite', args: [lanceurId, spellId] }, undefined, true);
      bus.emit(EVT.SCENE_DIRTY);
    },

    focaliserLeSort: (lanceurId: string, spellId: string) => {
      const s = get();
      const battle = s.battle;
      const lanceur = actorIn(s, lanceurId);
      const spell = entreeDe('spells', spellId, get().catalogue);
      if (!lanceur || !spell) return;
      if (battle) {
        const refusDuTour = refusDuTourDe(s, lanceur.id, { motif: 'horsDuTour', qui: nomDe(lanceur) });
        if (refusDuTour) return void refuserGesteDuSiege(get, set, refusDuTour);
        // Action, sort focalisable, Compétence, contrecoup (LDB 46/40) : le verdict de l'entrée `focalisation`.
        if (refuseParSonEntree(get, set, 'focalisation', lanceur, battle, { spellId })) return;
      } else {
        const refusDuLanceur = refusDuLanceurOccupe(s, lanceur) ?? refusHorsDEtatDAgir(lanceur, s.catalogue)
          ?? (spell.isRitual ? refusDuRituel(s, lanceur, spell) : refusDeFocalisation(lanceur, spell, s.catalogue) ?? refusDeLireAuGrimoire(lanceur, spell, false, s.catalogue));
        if (refusDuLanceur) return void refuserGeste(get, set, refusDuLanceur);
        if (spell.isRitual) return void ouvrirLeRituel(get, set, lanceur, spell);
      }
      const refus = refusDuSortIndisponible(lanceur, spell, s.catalogue);
      if (refus) return void refuserGesteDuSiege(get, set, refus);
      const step = etapeDeFocalisation(get, lanceur, spell);
      if (step) ouvrirLEtape(get, set, step, t('fenetre.focalisation')); // sinon refusé par la porte des jets (`refusePorte`)
    },

    /** Évacue la réserve de Focalisation de `lanceurId` (VDM 02 l.141), pour son Action : en combat, l'actif à sa barre, au
     *  verdict de l'entrée `evacuation-de-l-energie` ; hors combat, un lanceur du groupe. */
    quitterLaFocalisation: (lanceurId: string) => {
      const s = get();
      const battle = s.battle;
      const lanceur = actorIn(s, lanceurId);
      if (!lanceur) return;
      if (battle) {
        const refus = refusDuTourDe(s, lanceur.id, { motif: 'horsDuTour', qui: nomDe(lanceur) });
        if (refus) return void refuserGesteDuSiege(get, set, refus);
        if (refuseParSonEntree(get, set, 'evacuation-de-l-energie', lanceur, battle)) return;
      } else if (refuseSi(get, set, () => refusDuLanceurOccupe(s, lanceur) ?? refusHorsDEtatDAgir(lanceur, s.catalogue) ?? (reserveAEvacuer(lanceur, s.catalogue) ? null : { motif: 'noReserveToVent' }))) return;
      const { spell, dr } = garanti(lanceur.focus, lanceur.id, 'réserve de Focalisation');
      lanceur.focus = undefined;
      const ligne: EntreeDuJournal = { sorte: 'focalisation', lanceur: nomDe(lanceur), sort: { id: spell }, issue: { id: 'evacuee', dr } };
      finishPlayerAction(get, set, { auteur: lanceur.id, action: 'evacuation-de-l-energie' }, [ligne], 'focalisation');
    },

    seRemettre: (porteurId: string, affliction: string, coque?: string | null, autrement = false) => {
      const s = get(), coqueId = coque ?? undefined;
      const porteur = actorIn(s, porteurId);
      if (!porteur) return;
      const refus = refusDeSeRemettre(s, porteur, affliction, coqueId, autrement);
      if (!refus && coqueId !== undefined) return secourirLaCoque(get, set, porteur, affliction, garanti(inBattleId(s.battle, coqueId), coqueId, 'véhicule secouru'));
      if (!refus) return ouvrirLaRecuperation(get, set, porteur, affliction, autrement);
      if (controlsCombatant(s, porteur)) refuserGesteDuSiege(get, set, refus);
    },

    jouerLeGesteOffert: (porteurId: string, gesteId: string, cibleId?: string) => {
      const s = get();
      const porteur = actorIn(s, porteurId);
      if (!porteur) return;
      const refus = refusDeJouerLeGesteOffert(s, porteur, gesteId, cibleId);
      if (refus) {
        if (controlsCombatant(s, porteur)) refuserGesteDuSiege(get, set, refus);
        return;
      }
      const offert = garanti(gestesAuGreDe(s.battle?.combatants ?? [], porteur, s.catalogue).find((g) => g.id === gesteId), gesteId, 'geste offert admis');
      const { cout } = offert.effet.gesteOffert;
      if (s.battle && offert.coque) consignerLeGesteGratuit(offert.coque, offert.ref, s.battle.round);
      if (s.battle && cout === 'mouvement') set({ battle: { ...s.battle, ...prendreToutLeMouvement(s.battle, porteur, echelleDe(s.scene), s.catalogue), action: null } });
      else if (s.battle && cout === 'gratuit') consignerLeGesteGratuit(porteur, offert.ref, s.battle.round);
      else if (s.battle) set({ battle: { ...markActed(get, set), action: null } });
      const auPNJ = actorIn(s, cibleId ?? porteurId) ? undefined : pnjsEnVue(s).find((c) => c.id === cibleId);
      lancerLeGesteOffert(get, set, porteur, offert, cibleId === undefined ? undefined : garanti(auPNJ ? hebergerLePnjGarde(get, set, s.scene?.id, auPNJ) : actorIn(s, cibleId) ?? decorVise(s.scene, cibleId, s.catalogue), cibleId, 'cible du geste offert'));
      journaliser(get, set, [], undefined, { extra: drainPendingLog(get, set) });
      if (get().battle) checkBattleOver(get, set);
      else libererLesPnjsHeberges(get, set);
      bus.emit(EVT.SCENE_DIRTY);
    },

    /** ÉLIT (ou oublie) le PORTEUR dont on va dissiper un Sort — porte UNIQUE de `dispelCarrierId` :
     *  le clic-token du mode Dissiper l'appelle, la fermeture du panneau-paramètre aussi. Aucun jet,
     *  aucune ressource : c'est un choix d'écran, annulable gratuitement. */
    designerLeSupport: (carrierId: string | null) => set({ dispelCarrierId: carrierId }),
    /** Dissipe le Sort permanent `spellId` que porte `porteurId` (LDB 46 l.158-160), pour l'Action de `lanceurId` et des
     *  participants de son Test de groupe (`ouvertureDeLaDissipation`) : en combat comme hors combat (#461). Action RÉPÉTÉE
     *  chaque Round en combat ; le DR cumule sur le `dispel` de chaque participant jusqu'au NI. */
    dissiperLeSort: (lanceurId: string, spellId: string, porteurId: string) => {
      const s = get();
      const battle = s.battle;
      const lanceur = actorIn(s, lanceurId);
      if (!lanceur) return;
      if (battle) {
        const refus = refusDuTourDe(s, lanceur.id, { motif: 'horsDuTour', qui: nomDe(lanceur) });
        if (refus) return void refuserGesteDuSiege(get, set, refus);
        if (refuseParSonEntree(get, set, 'dissipation', lanceur, battle)) return;
      } else if (refuseSi(get, set, () => refusHorsDEtatDAgir(lanceur, s.catalogue))) return;
      // LDB 46 l.160 ; LDB 09 l.30
      if (!peutDissiper(lanceur, s.catalogue, true)) {
        const interdit = knowsCastingSkill(lanceur, incantationArcane().skill, s.catalogue) ? castBlockedBy(lanceur, 'dissipation', s.catalogue) : null; // ADE3 56 l.137
        return void refuserGesteDuSiege(get, set, interdit ? { motif: 'incantationBloquee', qui: nomDe(lanceur), par: dataLabel(interdit) } : { motif: 'cannotDispel' });
      }
      const target = sortsDissipables(s).find((d) => d.spellId === spellId && d.casterId === porteurId);
      if (!target) return void refuserGesteDuSiege(get, set, { motif: 'sansCandidatDuContexte' });
      const step = ouvertureDeLaDissipation(get, lanceur, target);
      if (!step) return void refuserGesteDuSiege(get, set, { motif: 'cannotDispel' });
      // Le paramètre est choisi : le panneau borné qui l'a servi n'a plus lieu d'être.
      set({ dispelCarrierId: null });
      ouvrirLEtape(get, set, step, t('fenetre.dissipation'));
    },
    // ── Entrée en Frénésie d'un héros (LDB 21 l.31) ──

    entrerEnFrenesie: () => {
      const battle = get().battle;
      if (!battle || battle.over || battle.acted) return;
      const active = activeCombatant(battle);
      if (!active || !peutEntrerEnFrenesie(active, get().catalogue)) return;
      if (frenesieMaitrisee(active, get().catalogue)) return entrerEnFrenesieSansTest(get, set, active);
      const step = etapeDeFrenesie(get, active);
      if (step) ouvrirLEtape(get, set, step, t('fenetre.frenesie'));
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
        { skill: { id: skillId }, difficulty: 'intermediaire', label: libelleDElan('testDeCompetence', undefined, cat), noSupport: true, stake: combatStakeRef('competence-avantage', { entryId: skillId, values: { capChar } }, cat) },
        combatConditionCtx(active, {}, faitsDuLieu(get)), EMPTY_FLOW, EMPTY_FLOW,
        { actorId: active.id, combatAdvantage: { combatantId: active.id, cap }, cancellable: true });
    },
  };
}

/** Les choix des fenêtres du combat (`CorpsDesChoix`) : `fenetreChoisir` les joue, parmi les valeurs que l'état ouvre
 *  (`OUVERTS_DU_CHOIX`). */
export function choixDuCombat(get: Get, set: Set): Pick<CorpsDesChoix, 'destin' | 'cibleDeMonture' | 'debutDuRound'> {
  /** Le Point de Destin sacrifié (LDB 17 l.29-32) résout la tête de la file `pendingFateSave`, que la fenêtre suivante
   *  remplace (`avancerLaFileDuDestin`). Avant les Dégâts, la touche suspendue reprend avec le choix (CRB 025 l.25), ses
   *  lignes closes par `cloreLaReprise` ; acceptée, la mort se constate. Les fenêtres d'un coup dans la file, au
   *  porteur sans Point, se tranchent ainsi sans s'ouvrir, sauf la mort de qui a survécu ; la dernière fenêtre tranchée
   *  rend la main à ce qui l'attendait, hors bataille comme en bataille, où le tour adverse reprend ensuite. */
  const reprendreApresLeChoix = (p: NonNullable<Jeu['pendingFateSave']>, issue: ChoixDesFenetres['destin']['issue'], defaite = false): void => {
    let mourant = p.source === 'avantLesDegats' ? null : p;
    for (let tranchee: typeof p | null = p; tranchee;) {
      const hero = porteurParId(get(), tranchee.heroId);
      if (tranchee.source === 'avantLesDegats') {
        const lignes = reprendreApresSauvegarde(get, set, tranchee.suite, { destin: { nie: tranchee === p && issue === 'eviter' } });
        const cible = porteurParId(get(), tranchee.heroId);
        if (lignes.length && cible) cloreLaReprise(get, set, cible, lignes, tranchee.cause.assaillantId);
      } else if (hero && (tranchee === p ? issue === 'accepter' : hero.exitReason !== 'destin' && !(issue === 'survivre' && hero.id === p.heroId))) {
        mourant ??= tranchee;
        defaite ||= !!hero.mortEnSuspens?.defaite;
        const mort: Applique = [];
        constaterDeces(hero, tranchee.cause, hero.mortEnSuspens?.auteur ?? auteurDeLaCause(tranchee.cause), mort, get().catalogue);
        journaliser(get, set, mort, 'mort', { actorId: hero.id });
      }
      const tete = get().pendingFateSave;
      tranchee = (tete?.source === 'avantLesDegats' || tete?.source === 'hit') && !porteurParId(get(), tete.heroId)?.fate ? tete : null;
      if (tranchee?.source === 'hit') jouerLesEffetsEnAttente(get, set, tranchee, false);
      if (tranchee) avancerLaFileDuDestin(get, set);
    }
    if (get().pendingFateSave) {
      if (defaite) checkPartyWiped(get, set); // le héros suivant de la file la porte à son tour
      set(touchActors(get()));
      return;
    }
    if (get().battle) reprendreApresLeDestin(get, set);
    else if (!mourant) set(touchActors(get()));
    else reprendreHorsBatailleApresLeDestin(get, set, mourant.heroId, mourant === p ? issue : 'accepter', defaite);
  };
  const issues = {
    eviter: () => {
      const p = get().pendingFateSave;
      if (p?.source !== 'hit' && p?.source !== 'avantLesDegats') return; // `fateSaveOptions` : seul un coup s'évite
      if (p.source === 'hit') laisserTomberLeCoup(get, set, p); // LDB 17 l.32
      const hero = porteurParId(get(), p.heroId);
      if (!hero) return avancerLaFileDuDestin(get, set);
      // LDB 17 l.32 : le porteur rendu à son état d'avant le coup, puis le Point de Destin dépensé ; CRB 025 l.25 : avant
      // les Dégâts, le coup n'a encore rien écrit sur lui.
      if (p.source === 'hit') {
        for (const cle of Object.keys(hero)) if (!(cle in p.avantLeCoup)) delete (hero as unknown as Record<string, unknown>)[cle];
        Object.assign(hero, p.avantLeCoup);
        relierDAvantLeCoup(get, hero, p.avantLeCoup);
        const reserves = get().battle?.advantagePools;
        if (reserves) mirrorPools(reserves, [hero]); // AA 11 l.11-13
      }
      const sacrifice = varierLaReserve(hero, 'fate', -1);
      journaliser(get, set, sacrifice ? [entreeDeFait(hero, sacrifice, { libelle: t('journal.destin.eviter') })] : [], 'information', { actorId: hero.id });
      animositeDuDestin(get, set, hero, p.cause.assaillantId);
      if (p.source === 'hit') jouerLesEffetsEnAttente(get, set, p, true);
      avancerLaFileDuDestin(get, set);
      reprendreApresLeChoix(p, 'eviter');
    },
    survivre: () => {
      const p = get().pendingFateSave;
      if (!p || p.source === 'avantLesDegats') return; // `fateSaveOptions` : survivre ne s'offre qu'à la mort
      const hero = porteurParId(get(), p.heroId);
      if (p.source === 'hit') jouerLesEffetsEnAttente(get, set, p, false);
      avancerLaFileDuDestin(get, set);
      if (!hero) return;
      const defaite = hero.mortEnSuspens?.defaite;
      const sortie: Applique = [];
      if (!survivreParLeDestin(hero, hero.mortEnSuspens?.auteur ?? auteurDeLaCause(p.cause), !apresLeReport(get()) && !!inBattleId(get().battle, hero.id), sortie, get().catalogue, hero.mortEnSuspens?.survie)) return; // #237
      journaliser(get, set, sortie, 'information', { actorId: hero.id });
      if (p.source === 'hit') animositeDuDestin(get, set, hero, p.cause.assaillantId);
      reprendreApresLeChoix(p, 'survivre', defaite);
    },
    accepter: () => {
      const p = get().pendingFateSave;
      if (!p) return;
      if (p.source === 'hit') jouerLesEffetsEnAttente(get, set, p, false);
      avancerLaFileDuDestin(get, set);
      reprendreApresLeChoix(p, 'accepter');
    },
  } satisfies Record<ChoixDesFenetres['destin']['issue'], () => void>;
  return {
    destin: { issue: (issue) => issues[issue]() },
    // LDB 14 l.181 : l'attaque ou la charge se relance sur l'id choisi, la modale court-circuitée (`skipMountChoice`).
    cibleDeMonture: {
      cible: (id) => {
        const pm = garanti(get().pendingMountTarget, id, 'cible de la case partagée');
        set({ pendingMountTarget: null });
        // L'intention du clic d'origine revient avec la relance (même raison que le gate de Peur).
        get().cliquerLeCombattant(id, { skipMountChoice: true, intentionId: pm.intentionId });
      },
    },
    debutDuRound: {
      // LDB 17 l.25 ; LDB 62 l.298-300
      promouvoir: (heroId) => {
        const battle = garanti(get().battle, heroId, 'bataille de la pause');
        const hero = garanti(inBattleId(battle, heroId), heroId, 'héros promu');
        const free = freeActFirst(hero);
        const order = [heroId, ...battle.order.filter((id) => id !== heroId)];
        const ordre = evDuGeste('information', { id: hero.id, nom: nomDe(hero) }, { verbe: 'agirEnPremier', ...(free ? { rapide: true as const } : {}) });
        const promouvoir = () => set({ battle: { ...battle, order, log: prolonger(get(), battle.log, [ordre]) } });
        if (free) promouvoir();
        else depenserLaChance(hero, get, set, (depense) => { promouvoir(); depense(); });
        bus.emit(EVT.SCENE_DIRTY);
      },
      // LDB 11 l.97-103 : le tir part au clic du combattant visé (`declencherLeTirPreventif`).
      viser: (heroId) => set({ preemptAiming: heroId }),
    },
  };
}

/** Les réglages des jets du combat (`CorpsDesReglages`) : `jetRegler` les joue, dans leur phase (`REGLAGES_DU_JET`). */
export function reglagesDuCombat(get: Get, set: Set): Pick<CorpsDesReglages, 'attaque' | 'defense' | 'incantation' | 'cascade' | 'desengagement' | 'soins' | 'manoeuvreDuNavire' | 'chansonDeMarin'> {
  /** Une option de l'attaque posée sur `pendingAttack`, qui en retire le tourbillon et la manœuvre ; `duGeste` : option fermée
   *  au coup dont la suite est déclarée (`PendingAttack.suite`). DPG 21 l.205 */
  const option = (champ: 'harpoonRopeCut' | 'withhold' | 'feinte' | 'grapple', duGeste = false) => (on: boolean) => {
    const pa = get().pendingAttack;
    if (pa && !(duGeste && pa.suite)) set({ pendingAttack: { ...pa, [champ]: on, ...(on && champ !== 'harpoonRopeCut' ? { tourbillon: false, manoeuvre: undefined } : {}) } });
  };
  /** Les options qu'une option exclusive (tourbillon, manœuvre) retire. DPG 21 l.205 */
  const SEULE_OPTION = { dualMode: false, withhold: false, feinte: false, grapple: false };
  /** Les pas de Surincantation de l'axe `axis` (`REGLAGE_DE_L_AXE`), refusés par `refusDuPasDeSurincantation`, que la
   *  fenêtre lit aussi. L'EFFET d'un pas est SOURCE-AWARE (`engine/overcast.ts`). */
  const surincantation = (axis: OvercastAxis) => (pas: number) => {
    if (refuseSi(get, set, (s) => refusDuPasDeSurincantation(s, axis, pas))) return;
    const pc = garanti(get().pendingCast, 'pendingCast', 'Surincantation');
    const oc = pc.overcast ?? SANS_SURINCANTATION;
    set({ pendingCast: surincantationRejugee(get(), { ...pc, overcast: { ...oc, [axis]: pas } }) });
  };
  return {
    attaque: {
      localisation: (valeur) => {
        const { pendingAttack: pa, battle, catalogue: cat } = get();
        const cible = pa && inBattleId(battle, pa.targetId);
        if (!pa || !cible) return;
        const lieux = lieuxVisables(cible, cat);
        const vise = lieux.find((l) => (l.location ?? l.piece?.uid ?? l.emplacement) === valeur);
        if (valeur !== null && !vise) {
          refuserGeste(get, set, { motif: 'choixInconnu', cle: valeur, etape: t('step.localisation'), voies: lieux.map((l) => l.location ?? l.piece?.uid ?? l.emplacement) });
          return;
        }
        set({ pendingAttack: { ...pa, location: vise?.location ?? null, emplacement: vise?.emplacement && { id: vise.emplacement, ...(vise.piece ? { piece: vise.piece.uid } : {}) } } });
      },
      arme: (uid) => {
        const pa = get().pendingAttack;
        const weaponUid = uid ?? undefined;
        if (pa && !pa.suite) set({ pendingAttack: { ...pa, weaponUid, ...(weaponUid === pa.weaponUid ? {} : { atoutChoisi: undefined, deImpose: undefined, tourbillon: false, manoeuvre: undefined }) } });
      },
      atoutOptionnel: (id) => {
        const { pendingAttack: pa, battle, scene } = get();
        if (!pa || pa.result || pa.weapon || !battle) return;
        const attaquant = inBattleId(battle, pa.attackerId);
        const cible = inBattleId(battle, pa.targetId);
        if (!attaquant || !cible) return;
        const arme = attackWeaponOf(objetDuNarratif(get().campaignNarratif, get().catalogue), scene, battle, attaquant, cible, pa, get().catalogue);
        if (!arme.uid || !atoutsAChoisir(attaquant, arme, get().catalogue).some((q) => q.id === id)) return;
        set({ pendingAttack: { ...pa, atoutChoisi: { weaponUid: arme.uid, id } } });
      },
      deuxArmes: (on) => {
        const pa = get().pendingAttack;
        if (!pa || pa.suite) return;
        // LDB 10 l.767-773 : l'Action frappe de la main principale, la 2ᵉ frappe suit.
        const a = inBattleId(get().battle, pa.attackerId);
        const paire = a && attackModesFor(a, get().catalogue).includes('dual-wield') ? paireDeLaDoubleFrappe(get, a) : undefined;
        if (on && !paire) return;
        const weaponUid = paire && on ? paire.principale.uid : pa.weaponUid;
        set({ pendingAttack: { ...pa, dualMode: on, ...(on ? { tourbillon: false, manoeuvre: undefined } : {}), weaponUid, ...(weaponUid === pa.weaponUid ? {} : { atoutChoisi: undefined, deImpose: undefined }) } });
      },
      sansLaCorde: option('harpoonRopeCut', true),
      retenirSesCoups: option('withhold'),
      feinte: option('feinte'),
      imposerLeDe: (on) => {
        const pa = get().pendingAttack;
        const deImpose = on ? tirImposeEnAttente(get())?.op.de : undefined;
        if (pa) set({ pendingAttack: { ...pa, deImpose } });
      },
      empoigner: option('grapple', true),
      tourbillon: (on) => {
        const pa = get().pendingAttack;
        if (pa) set({ pendingAttack: { ...pa, tourbillon: on, ...(on ? { ...SEULE_OPTION, manoeuvre: undefined } : {}) } });
      },
      manoeuvre: (on) => {
        const pa = get().pendingAttack;
        if (pa) set({ pendingAttack: { ...pa, ...(on ? { ...SEULE_OPTION, tourbillon: false } : {}), manoeuvre: on ? manoeuvreOfferte(get())?.def.id : undefined } });
      },
      localisationAuPalier: (lieu) => {
        const s = get();
        const { pendingAttack: pa, battle, catalogue: cat } = s;
        const attaquant = pa && inBattleId(battle, pa.attackerId);
        const cible = pa && inBattleId(battle, pa.targetId);
        const pose = pa?.result?.attackerDetail;
        if (!pa?.result || !pose || !attaquant || !cible) return;
        // Le Critique qui porte à la Localisation du coup la suit. AA 12 l.13 ; DPG 34 l.437
        const suitLeCoup = !!pa.weapon?.critiqueChoisi && pa.result.critLocation === pa.result.location;
        const declaree = { ...pa, localisationAuPalier: lieu, ...(suitLeCoup ? { result: { ...pa.result, critLocation: undefined } } : {}) };
        set({ pendingAttack: { ...declaree, result: rederiveAttack(objetDuNarratif(s.campaignNarratif, cat), s, attaquant, cible, declaree, hydrateAttackTR(pose, cat), cat) } });
      },
      localisationDuCritique: (loc) => {
        const s = get();
        const pa = s.pendingAttack;
        const battle = s.battle;
        const cible = pa ? inBattleId(battle, pa.targetId) : undefined;
        const attaquant = pa ? inBattleId(battle, pa.attackerId) : undefined;
        if (!battle || !pa || !cible || !attaquant) return;
        const arme = attackWeaponOf(objetDuNarratif(s.campaignNarratif, get().catalogue), s.scene, battle, attaquant, cible, pa, get().catalogue);
        const localisee = localiserLeCritique(s, pa, attaquant, cible, arme, loc);
        if (localisee) set({ pendingAttack: localisee });
      },
    },
    defense: {
      // Jugée par les options que la fenêtre offre.
      reaction: (reaction) => {
        const pd = get().pendingDefense;
        const fenetre = fenetreDeDefense(get());
        if (!pd || !fenetre?.reaction?.options.some((o) => o.valeur === reaction)) return;
        if (reaction === 'renoncement') return set({ pendingDefense: { ...pd, renonce: true } });
        const mode = reaction === 'parade' || reaction === 'esquive' ? reaction : 'substituee';
        set({ pendingDefense: { ...pd, mode, competenceSubstituee: fenetre.substituees.find((o) => o.valeur === reaction)?.competence, renonce: undefined } });
      },
      // L'arme déclarée est une entrée des lignes de contexte de la Parade (`defenseEnv`) : elles se recalculent pour elle.
      armeDeParade: (uid) => {
        const s = get();
        const pd = s.pendingDefense;
        if (!pd) return;
        const declaree = { ...pd, parryWeaponUid: uid ?? undefined };
        const defenseur = s.battle && inBattleId(s.battle, pd.defenderId);
        const attaquant = s.battle && inBattleId(s.battle, pd.attackerId);
        set({ pendingDefense: defenseur ? { ...declaree, defenseEnv: defenseEnv(s, defenseur, attaquant ?? undefined, parryWeaponOf(defenseur, declaree, catalogueDu(s))) } : declaree });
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
       *  ligne, Difficulté) ; en combat, la Difficulté dépend du mode (`healDifficulty`). */
      mode: (mode) => {
        const ph = garanti(get().pendingHeal, mode, 'soin de l’acte');
        const raison = refusDuModeDuSoin(get(), mode);
        if (raison) return void refuserGesteDuSiege(get, set, raison);
        if (!get().battle) return void set({ pendingHeal: soinDeLActe(get(), mode, ph.fourniture) });
        set({ pendingHeal: soinSousLActe(get(), mode) });
      },
      /** Jugé par `refusDuTestDuSoin` ; valeur, Difficulté et ligne re-dérivées du soigneur combattant (un PNJ soigneur
       *  ne jette que sa Guérison). */
      test: (test) => {
        const ph = get().pendingHeal;
        if (!ph) return;
        if (refuseSi(get, set, () => refusDuTestDuSoin(get(), test))) return;
        const soigneur = garanti(porteurParId(get(), ph.healerId), ph.healerId, 'soigneur du Test');
        const patient = garanti(patientDuSoin(get(), ph.targetId), ph.targetId, 'patient du soin');
        set({ pendingHeal: { ...ph, ...soinDuTest(get(), soigneur, test, ph.mode, patient, ph.support, parametresDuSoin(get(), ph).remede) } });
      },
      /** Jugé par `refusDeLaFourniture` ; la route coop n'admet que le siège du porteur (`porteurDeLaValeur`). */
      fourniture: (uid) => {
        if (!get().pendingHeal) return;
        if (refuseSi(get, set, () => refusDeLaFourniture(get(), uid))) return;
        set({ pendingHeal: soinSousLaFourniture(get(), uid) });
      },
      /** Jugé par `refusDuSoigneur` ; l'acte recalcule son soin entier autour du soigneur choisi (`soinDeLActe`). */
      soigneur: (soigneurId) => {
        const ph = garanti(get().pendingHeal, soigneurId, 'soin du soigneur');
        if (refuseSi(get, set, () => refusDuSoigneur(get(), soigneurId))) return;
        const medic = { ...garanti(get().medic, soigneurId, 'infirmerie du soigneur'), soigneurId };
        set({ medic, pendingHeal: soinDeLActe({ ...get(), medic }, ph.mode, ph.fourniture) });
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
      formeConjuree: (forme) => {
        if (refuseSi(get, set, (s) => refusDeLaForme(s, forme)) || !choixDuSortPermis(get, set, { formeChoisie: forme }, { verbe: 'jetRegler', args: ['incantation', 'formeConjuree', forme] })) return;
        const pc = garanti(get().pendingCast, 'pendingCast', 'forme au choix du lanceur');
        // Les options d'une forme (ses Traits facultatifs) tombent avec elle.
        set({ pendingCast: { ...pc, formeChoisie: forme, ...((pc.formeChoisie ?? formesEnAttente(get())[0]?.id) === forme ? {} : { optionsDeSurincantation: undefined }) } });
      },
      domaine: (id) => {
        if (refuseSi(get, set, (s) => refusDuDomaine(s, id))) return;
        const pc = garanti(get().pendingCast, 'pendingCast', 'Domaine du lancement');
        set({ pendingCast: { ...pc, domaine: id } });
      },
      choixDeCibles: (id) => {
        if (refuseSi(get, set, (s) => refusDuChoixDeCibles(s, id))) return;
        const pc = garanti(get().pendingCast, 'pendingCast', 'choix des cibles du sort');
        set({ pendingCast: { ...pc, choixDeCibles: id } });
      },
      effetAuChoix: (id) => {
        if (refuseSi(get, set, (s) => refusDeLOptionDuSort(s, id)) || !choixDuSortPermis(get, set, { effetAuChoix: id }, { verbe: 'jetRegler', args: ['incantation', 'effetAuChoix', id] })) return;
        const pc = garanti(get().pendingCast, 'pendingCast', 'option du sort');
        set({ pendingCast: { ...pc, effetAuChoix: id } });
      },
      directionDePoussee: (cap) => {
        if (refuseSi(get, set, (s) => refusDuCapDePoussee(s, cap)) || !estCapDePoussee(cap)) return;
        const pc = garanti(get().pendingCast, 'pendingCast', 'cap de la poussée');
        set({ pendingCast: { ...pc, directionDePoussee: cap } });
      },
      participants: (ids) => poserLesParticipants(get, set, ids),
      discret: (discreet) => {
        const pc = get().pendingCast;
        if (pc) set({ pendingCast: { ...pc, discreet } });
      },
      /** Refusé par `refusDesBlessuresContreDR`, que la fenêtre lit aussi. ADE II 04 l.452 */
      blessuresContreDR: (n) => {
        if (refuseSi(get, set, (s) => refusDesBlessuresContreDR(s, n))) return;
        perdreDesBlessuresContreDR(get, set, n);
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
      surincantationOption: surincantation('option'),
      /** Refusé par `refusDesOptionsDeSurincantation`, que la fenêtre lit aussi ; les axes et les cibles déjà pris se
       *  rejugent (`surincantationRejugee`). */
      optionsDeSurincantation: (cles) => {
        if (refuseSi(get, set, (s) => refusDesOptionsDeSurincantation(s, cles))) return;
        const pc = garanti(get().pendingCast, 'pendingCast', 'options de Surincantation');
        const prises = optionsPrises(optionsDeSurincantationEnAttente(get()), cles).map((o) => o.cle);
        set({ pendingCast: surincantationRejugee(get(), { ...pc, optionsDeSurincantation: prises.length ? prises : undefined }) });
      },
      /** Les cibles ÉLIGIBLES (portée surincantée comprise, éveillées, LDB 47), dans la capacité (`capaciteDeCibles`). Une
       *  liste hors de ces bornes est refusée. */
      ciblesSupplementaires: (ids) => {
        const pc = get().pendingCast;
        if (!pc || !pc.result?.cast) return;
        const pool = acteursEnJeu(get());
        const caster = actorIn(get(), pc.casterId);
        const spell = effectiveSpellOf(pc, caster, get().catalogue);
        if (!caster || !spell) return;
        const eligibles = new Set(overcastTargetCandidates(get().scene, pool, caster, pc.targetId, spell, pc.overcast?.range ?? 0, spellSightOf(get), get().catalogue).map((c) => c.id));
        const cap = capaciteDeCibles(spell, pc.overcast?.targets ?? 0, caster, get().catalogue);
        const refus: RaisonDuRefus | null = ids.length > cap ? { motif: 'ciblesAuDela', cap }
          : new Set(ids).size < ids.length ? { motif: 'cibleRepetee' }
            : ids.some((id) => id === pc.targetId || !eligibles.has(id)) ? { motif: 'cibleIneligible' } : null;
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
      issue: (cle, pid) => {
        const id = garanti(pid, 'cascade', 'étape de l’issue');
        setCascadeChoice(get, set, id, cle);
        const pc = get().pendingCascade;
        const e = pc?.participants[pc.cursor];
        if (e?.id === id && e.chosen === cle) validerLEtape(get, set);
      },
      participants: (ids, pid) => poserLesParticipants(get, set, ids, garanti(pid, 'cascade', 'étape du Test de groupe')),
      domaine: (id, pid) => {
        const pc = get().pendingCascade;
        if (pc?.participants[pc.cursor]?.id !== pid) return;
        if (domainesEnAttente(get()).some((d) => d.id === id)) poserLeDomaineDeFocalisation(get, set, id);
        else refuserGeste(get, set, { motif: 'domaineNonOffert' });
      },
      voie: (voie, pid) => poserLaVoie(get, set, voie, garanti(pid, 'cascade', 'étape du Test de groupe')),
      // L'étape courante de la manœuvre reconstruite à l'Avantage dépensé, de 1 au dépensable : sa ligne lit le reste. LDB 85 l.290
      avantage: (n, pid) => {
        const pc = get().pendingCascade;
        const e = pc?.participants[pc.cursor];
        const attaquant = e?.id === garanti(pid, 'cascade', 'étape de la manœuvre') ? inBattleId(get().battle, e.actorId) : undefined;
        if (!pc || !e || !attaquant) return;
        const avantage = Math.max(1, Math.min(n, spendableAdvantage(get().battle, attaquant)));
        const { attaque, cible, passe } = e.meta ?? {};
        const etape = etapeDeManoeuvre(get, attaquant, { attaque: String(attaque), ...(cible ? { cible: String(cible) } : {}), avantage, passe: garanti(passe, e.id, 'laissez-passer de la manœuvre') }, e.id);
        if (etape) poserLaCourante(get, set, etape);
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
        const sacrifice = sacrifierLAvantagePourPartir(get, mover); // LDB 15 l.47
        // L'hôte `desengagement` se clôt par la sortie d'hôte (#4255) : l'issue est sa suite.
        sortirDeLHote(get, set, { pendingDisengage: null }, () => {
          const b = get().battle!;
          set({
            battle: {
              ...b,
              ...rouvrirLeMouvement(get, b, mover, inBattleId(b, pd.foeId)), // LDB 15 l.47
              rupture: { voie: 'avantage', depense: sacrifice ? -sacrifice.valeur : 0 },
              log: prolonger(get(), b.log, [sacrifice
                ? evDAction('fuite', 'desengagement', entreeDeFait(mover, sacrifice, { entite: { kind: 'action', id: 'desengagement' } }), mover.id)
                : evDuGeste('fuite', { id: mover.id, nom: nomDe(mover) }, { verbe: 'joue', entite: { kind: 'action', id: 'desengagement' } })]),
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
        const sansRiposte = fuitSansRiposte(mover, get().catalogue);
        if (!pd.coup && !sansRiposte && trancherLeCoupDeLaFuite(get, set, mover, foe)) return;
        if (fuirDevant(get, set, mover, foe, (suite) => sortirDeLHote(get, set, { pendingDisengage: null }, suite))) return;
        if (!regleDElanJoue('fuiteDuLDB', get().catalogue)) return;
        if (sansRiposte) {
          sortirDeLHote(get, set, { pendingDisengage: null }, () => partirSansCoup(get, set, mover, foe, true));
          return;
        }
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
            ...garanti(get().pendingDisengage, mover.id, 'Désengagement'),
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
    manoeuvreDuNavire: {
      virage: (steps) => {
        const p = get().pendingShipManeuver;
        if (p && viragesAdmis(get().scene, p.shipId, get().catalogue).includes(steps)) set({ pendingShipManeuver: { ...p, turnSteps: steps } });
      },
      distance: (metres) => {
        const p = get().pendingShipManeuver;
        const bornes = fenetreDeManoeuvre(get())?.distance.bornes;
        const coque = inBattleId(get().battle, p?.shipId);
        if (!p || !coque || !bornes || !Number.isInteger(metres) || metres < bornes.min || metres > bornes.max) return;
        set({ pendingShipManeuver: { ...p, distance: metres } });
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
    /** La zone du Sort reste où elle est ; le geste est joué. LDB 48 l.100 */
    zoneADeplacer: () => set({ pendingZoneADeplacer: null }),
    /** Fin du balayage : la restitution que la chaîne portait, fermée avec l'offre de frappe suivante (`fermerLEnchainement`). */
    frappeMortelle: () => {
      const { battle, pendingCleave: pc } = get();
      if (get().pendingAttack?.suite) return;
      fermerLEnchainement(get, set, { pendingCleave: null, ...(battle && pc?.restitution ? { battle: rendreLAction(battle, pc.restitution.prevActed) } : {}) });
    },
    /** Renoncer à la 2ᵉ frappe : pas de 2ᵉ attaque, pas d'Avantage. LDB 10 l.767-773 */
    secondeFrappe: () => { if (!get().pendingAttack?.suite) fermerLEnchainement(get, set, { pendingDualStrike: null }); },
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
    // LDB 15 l.49
    desengagement: () => {
      const { battle, scene, pendingDisengage: pd } = get();
      if (!battle || !scene || !pd) return;
      const mover = garanti(inBattleId(battle, pd.moverId), pd.moverId, 'désengagé');
      const foe = garanti(inBattleId(battle, pd.foeId), pd.foeId, 'adversaire du Désengagement');
      // L'hôte `desengagement` se clôt par la sortie d'hôte (#4255) : l'issue de l'Esquive est sa suite.
      sortirDeLHote(get, set, { pendingDisengage: null }, () => {
        const b = markActed(get, set); // le Test d'Esquive EST l'Action : scellé AVANT le versement au journal
        const dits: CombatEvent[] = [];
        if (pd.atk && pd.result && testDeCorpsACorpsRate(pd.atk.success, issueDOppose(pd.result, 'adverse'))) dits.push(...perdreToutLElan(foe, 'meleeRate', get().catalogue)); // CRB 037 l.17
        if (pd.result === 'reussite') {
          const gain = campGain(get, mover, 1, 'desengagementReussi'); // LDB 15 l.49
          mover.gainedAdvThisRound = true;
          // LDB 15 l.49
          seDesengagerDe(b, mover, adversairesEngages({ active: mover, battle: b }));
          dits.push(evDuGeste('fuite', { id: mover.id, nom: nomDe(mover) }, { verbe: 'seDesengager', voie: 'esquive', cible: { id: foe.id, nom: nomDe(foe) }, reussi: true }, entiteDAction('desengagement')));
          if (gain) dits.push(ev('detail', entreeDeFait(mover, gain), mover.id));
          set({
            battle: { ...b, ...rouvrirLeMouvement(get, b, mover, foe), rupture: { voie: 'esquive' }, log: prolonger(get(), b.log, dits) },
          });
        } else if (pd.result === 'egalite') {
          // LDB 12 l.160 ; LDB 15 l.49
          dits.push(evDuGeste('fuite', { id: mover.id, nom: nomDe(mover) }, { verbe: 'seDesengager', voie: 'esquive', cible: { id: foe.id, nom: nomDe(foe) }, reussi: false }, entiteDAction('desengagement')));
          set({ battle: { ...b, action: null, reachable: new Map(), log: prolonger(get(), b.log, dits) } });
        } else {
          const gainAuLDB = campGain(get, foe, 1, 'desengagementAdverseRate'); // LDB 15 l.49
          foe.gainedAdvThisRound = true;
          const gainsAuCRB = adversairesEngages({ active: mover, battle: b }).map((f) => ({ f, gain: campGain(get, f, 1, 'desengagementAdversesRate') })); // CRB 035 l.51
          dits.push(evDuGeste('fuite', { id: mover.id, nom: nomDe(mover) }, { verbe: 'seDesengager', voie: 'esquive', cible: { id: foe.id, nom: nomDe(foe) }, reussi: false }, entiteDAction('desengagement')));
          if (gainAuLDB) dits.push(ev('detail', entreeDeFait(foe, gainAuLDB), foe.id));
          for (const { f, gain } of gainsAuCRB) if (gain) dits.push(ev('detail', entreeDeFait(f, gain), f.id));
          set({ battle: { ...b, action: null, reachable: new Map(), log: prolonger(get(), b.log, dits) } });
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
        journaliser(get, set, [], 'information', { extra: [evDuGeste('fuite', { id: mover.id, nom: nomDe(mover) }, { verbe: 'seDesengager', voie: 'fuite', cible: { id: foe.id, nom: nomDe(foe) } }, entiteDAction('desengagement'))] });
        // Attaque GRATUITE (elle ne consomme pas l'Action du fuyard, dont c'est le tour) : l'Action rendue
        // est la SUITE du coup, jouée par son après-coup — à la reprise quand le coup est suspendu.
        const suspended = applyAttackResult(get, set, foe, mover, backstabWeapon(foe, get().catalogue), res,
          { suite: { passe: garanti(pd.coup, foe.id, 'laissez-passer du coup dans le dos'), restitution: { prevActed: battle.acted }, manoeuvre: { id: 'dos' }, enchainement: { mode: 'balayage', wasChain: false } } });
        const jet = toucheSlot?.jet;
        const broken = jet && !jet.success ? 1 + Math.max(0, -jet.sl) : 0; // échec → 1 + DR négatif (LDB 15 l.66)
        if (suspended) {
          // Le coup gratuit n'est PAS résolu : `applyAttackResult` a EMPILÉ une étape qui tient la main (Déviation
          // Critique du fuyard, Test ou choix poussé par la touche, qui porte l'après-coup). La fuite (Brisé + Course)
          // attend SA résolution, dans la même fenêtre, via l'étape de reprise `mouvementDeFuite` (LDB 15 l.68 :
          // « une fois que ce coup gratuit est résolu… »).
          pushDisplay(set, { id: `flee-move-${mover.id}`, kind: 'mouvementDeFuite', actorId: mover.id, icon: 'melee/fuir', label: t('step.fuite'),
            fuite: { moverId: mover.id, foeId: foe.id, broken } });
          return suspended;
        }
        completeFlee(get, set, mover.id, foe.id, broken);
        return undefined;
      });
    },
    manoeuvreDuNavire: () => {
      const { battle, pendingShipManeuver: p } = get();
      if (!battle || !p) return;
      const ship = inBattleId(battle, p.shipId);
      if (!ship) return;
      const result = issueDeLaManoeuvre(get, ship, p);
      const { catalogue: cat, scene } = get();
      const entree = entreeDeManoeuvre(ship, cat);
      set({ pendingShipManeuver: null, battle: { ...battle, log: prolonger(get(), battle.log, [evDuGeste('deplacement', { id: ship.id, nom: nomDe(ship) }, { verbe: 'joue', entite: { kind: 'action', id: entree } })]) } });
      if (result) journaliser(get, set, [{ sorte: 'testDEquipage', libelle: refLabel('actions', { id: entree }, undefined, cat), dr: result.dr, reussi: result.success }], 'information', { actorId: ship.id });
      applyShipManeuver(get, set, p.shipId, result, p.turnSteps, p.distance);
      if (result) journaliser(get, set, rompreAuTestManque(get, set, ship, 'manoeuvre', { success: result.success, sl: result.dr }), 'etat', { actorId: ship.id });
      const bM = get().battle!;
      const actif = garanti(activeCombatant(bM), ship.id, 'actif de la manœuvre');
      const aeronef = estUnAeronef(ship.creatureId, cat);
      const paye = aeronef ? { ...bM, ...prendreLeMouvementDuPilote(bM, actif, echelleDe(scene), cat) } : markActed(get, set);
      const engages = aeronef ? [] : p.participants.map(({ id }) => id);
      set({ battle: { ...paye, action: null, preview: null, crewActed: aeronef ? bM.crewActed : withCrewActed(bM.crewActed, p.shipId, engages) } }); // un jet = une Action, ou le Mouvement du pilote (DPG 29 l.52, l.58) ; marins engagés ce Round
      engages.forEach((id) => gacherLaVisee(get().battle, inBattleId(get().battle, id), 'action', get().catalogue));
      bus.emit(EVT.SCENE_DIRTY);
    },
    tirDeBatterie: () => {
      const { battle, pendingShipBattery: p } = get();
      if (!battle || !p) return;
      const ship = inBattleId(battle, p.shipId);
      const target = inBattleId(battle, p.targetId);
      if (!ship || !target) { set({ pendingShipBattery: null }); return; }
      const dr = maneuverCrewTotal(p.participants, p.essentialRoleId, p.undercrew, p.extraDR); // DR PARTAGÉ (Σ, essentiel ×2, + Manque de bras, + DR plats du navire)
      set({ pendingShipBattery: null });
      const suspendu = applyBatteryVolley(get, set, ship, target, p.side, dr, crewTestSuccess(dr, get().catalogue), p.passe);
      const bB = get().battle!;
      set({ battle: { ...bB, action: null, preview: null, crewActed: withCrewActed(bB.crewActed, p.shipId, p.participants.map((x) => x.id)) } }); // Artilleurs engagés ce Round
      p.participants.forEach((x) => gacherLaVisee(get().battle, inBattleId(get().battle, x.id), 'action', get().catalogue));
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
      gacherLaVisee(battle, singer, 'autre', get().catalogue); // CRB 036 l.175
      if (!lance.success) ship.lastShantyQuart = quartIndex(get().gameTime); // la chanson a été chantée (30 s) — le quart est consommé, sans effet
      const lignes = lance.success ? applyShantyToCrew(get, ship, singer, p.shantyId, lance.sl) : [];
      set({ battle: { ...get().battle! } });
      journaliser(get, set, lignes, 'information', { actorId: singer.id, entite: entiteDAction('chanson-de-marin') });
      bus.emit(EVT.SCENE_DIRTY);
    },
    attaque: () => {
      const { pendingAttack: pa } = get();
      if (!pa) return;
      const lance = garanti(pa.result ? pa : null, pa.attackerId, 'jet de l’attaque');
      sortirDeLHote(get, set, { pendingAttack: null }, () => { return resoudreLeCoup(get, set, lance); });
    },
    // Sans `annuler`. LDB 13 l.123
    defense: () => {
      const pd = get().pendingDefense;
      if (!pd) return;
      // Hors bataille, l'assaillant est celui de la série d'attaques subies (`porteurParId`). MDG 15 l.145
      const attacker = porteurParId(get(), pd.attackerId);
      const defender = porteurParId(get(), pd.cibleId ?? pd.defenderId);
      const lance = garanti(pd.renonce && attacker && defender ? coupSansOpposition(get(), attacker, defender, pd) : pd.result, pd.defenderId, 'issue de la défense');
      // CE QUE CETTE FENÊTRE FERA APRÈS LE COUP (#1858) : la DÉCLARATION de celui qui l'a ouverte, lue
      // ICI et nulle part ailleurs. Une sauvegarde « 1d10 ≥ Indice » (LDB 85 l.98) ou une Déviation
      // ouverte par l'application l'emporte dans SA charge (#1508) : c'est la reprise qui la joue.
      const suite = pd.suite;
      // Réaction de Porte-Bouclier (AA 13 l.84 ; CRB 021 l.592) DÉCLARÉE à cette fenêtre : elle entre avec le
      // coup, et son temps d'après-coup la joue APRÈS l'application.
      const reaction = pd.renonce ? undefined : pd.shieldReaction;
      const riposte = pd.riposte != null ? { riposte: pd.riposte } : {};
      // L'hôte `defense` se clôt par la sortie d'hôte : le coup, issue opposée comprise, est sa suite. Défense
      // SURFACÉE d'une attaque PILOTÉE (#989, `openSurfacedDefense`) : le chemin d'application UNIQUE de l'attaque
      // (`resoudreLeCoup`) ; sinon le coup de la machine, que le dénouement de la séquence suit (reprise de l'IA).
      sortirDeLHote(get, set, { pendingDefense: null }, () => {
        if (!attacker || !defender) return undefined;
        if (suite.mode === 'pilotee') {
          return resoudreLeCoup(get, set, { ...suite.pa, result: lance, defended: pd.renonce, defenseEnv: pd.defenseEnv, location: lance.location ?? suite.pa.location, ...(reaction ? { reaction } : {}), ...riposte });
        }
        return resoudreLeCoup(get, set, {
          attackerId: attacker.id, targetId: defender.id, location: null, weapon: pd.weapon, result: lance, defended: pd.renonce, withhold: pd.withhold, defenseEnv: pd.defenseEnv,
          passe: suite.coup.passe, suite: suite.coup, ...(reaction ? { reaction } : {}), ...riposte,
        });
      });
    },
    /** « Appliquer » : applique le soin (le jet est déjà figé). Coûte l'Action en combat. L'infirmerie
     *  (`infirmerie`) n'est PAS touchée : la modale persistante reste ouverte pour l'acte suivant. */
    soins: () => {
      const ph = get().pendingHeal;
      if (!ph) return;
      if (ph.roll == null) {
        // CRB 042 l.57 ; LDB 67 l.13. Valider directement, sans jet et sans consommer une Action si le geste est devenu impossible.
        const refus = refusDuModeDuSoin(get(), ph.mode) ?? refusDeLaFourniture(get(), ph.fourniture);
        if (refus) return void refuserGesteDuSiege(get, set, refus);
      }
      set({ pendingHeal: null });
      if (!ouvrirLaMaladresseDeSoin(get, set, ph, ph.mode)) appliquerLeSoin(get, set, ph);
    },
    incantation: () => {
      const { pendingCast: pc } = get();
      if (!pc) return;
      const lance = garanti(pc.result, pc.casterId, 'jet d’incantation');
      // Contre-sort dû : l'hôte cède la main, le jet figé (`counterspellRouted`). Sa suite pousse les étapes du
      // Contre-sort puis l'hôte qui reprend l'incantation et l'applique. LDB 46 l.156 ; contrat-hote.md
      const candidats = contreSortAttendu(get(), pc);
      if (candidats.length) {
        const caster = garanti(actorIn(get(), pc.casterId), pc.casterId, 'lanceur');
        sortirDeLHote(get, set, { pendingCast: { ...pc, counterspellRouted: true } }, () => {
          pousserLeContreSort(get, set, candidats);
          pushHost(get, set, (index) => hoteDIncantation(get, caster, `incantation-${caster.id}-${index}`));
        });
        return;
      }
      // Test dû par une option prise : même cession de main. HEPG 42 l.95, l.247
      const { catalogue: cat } = get();
      const eprouve = garanti(actorIn(get(), pc.casterId), pc.casterId, 'lanceur');
      const option = castAfterCrit(lance, pc.critChoice) ? epreuveDue(pc, eprouve, cat) : undefined;
      if (option) {
        sortirDeLHote(get, set, { pendingCast: { ...pc, counterspellRouted: true } }, () => {
          pousserLEpreuve(set, eprouve, option, { id: pc.spellId }, cat);
          pushHost(get, set, (index) => hoteDIncantation(get, eprouve, `incantation-${eprouve.id}-${index}`));
        });
        return;
      }
      // Dé dû par un Sort qui aboutit : l'hôte cède la main comme au Contre-sort, le jet figé. VDM 05 l.302 ; HEPG 42 l.163
      const lanceur = garanti(actorIn(get(), pc.casterId), pc.casterId, 'lanceur');
      const joue = garanti(effectiveSpellOf(pc, lanceur, get().catalogue), pc.spellId, 'sort');
      if (castAfterCrit(lance, pc.critChoice) && deDuSortDu(joue, lanceur, cat)) {
        sortirDeLHote(get, set, { pendingCast: { ...pc, counterspellRouted: true } }, () => {
          pousserLeDeDuSort(set, lanceur, joue, cat);
          pushHost(get, set, (index) => hoteDIncantation(get, lanceur, `incantation-${lanceur.id}-${index}`));
        });
        return;
      }
      // ZONE non posée → la confirmation NE résout JAMAIS en mono-cible sur l'ancre lanceur : ce bloc est
      // l'UNIQUE sortie d'une ZdE non posée (héros comme IA), exactement la même pour tous. Seul l'éventuel
      // « clic » de pose change de SOURCE (souris du héros / décision de l'IA), comme l'auto-combat fournit
      // déjà ses jets.
      if (zoneNonPosee(pc)) {
        const caster = garanti(actorIn(get(), pc.casterId), pc.casterId, 'lanceur');
        const spell = garanti(effectiveSpellOf(pc, caster, get().catalogue), pc.spellId, 'sort');
        const castable = castAfterCrit(lance, pc.critChoice);
        // Sort qui n'aboutit PAS (raté / DISSIPÉ par Contre-sort, LDB 46 l.156) : aucune zone à poser, aucune
        // cible (LDB 47 l.28) — la tentative se résout sans cible.
        const ia = aiDriven(get(), caster);
        const centre = ancreDeLaZdE(spell) === 'caster' ? ancreDuLanceur(spell, caster) : (ia || pc.gardes) && pc.zone.autoCenter ? { ...pc.zone.autoCenter, altitude: pc.zone.autoCenter.altitude ?? 0 } : ia ? centreDeLIA(get, pc, caster, spell, lance) : undefined;
        if (!castable || (ia && !centre)) {
          const passe = franchirLaPorte(get, set, caster, [], { verbe: 'jetValider', args: ['incantation'] }, { enchaine: true });
          if (passe) resoudreLeSortDeZone(get, set, passe, pc, caster, spell, lance, []);
          return;
        }
        if (centre && get().battle) castCommitZone(get, set, centre);
        else get().jetRegler('incantation', 'carte', 'zone');
        return;
      }
      // La Surincantation a pu ajouter des cibles depuis le clic. LDB 47 l.28-31 ; LDB 40 l.29-31
      const cibles = ciblesDeLIncantation(get(), pc, joue);
      const passe = franchirLaPorte(get, set, lanceur, castAfterCrit(lance, pc.critChoice) ? faitsDuSort(lanceur, cibles, joue, get().catalogue, pc.formeChoisie) : [], { mode: 'incantation' }, { enchaine: true });
      if (passe === 'attend') return;
      if (passe === 'perdu') return renoncerAuLancement(get, set);
      // OPPOSITION (`spec.opposed`) : un Sort réussi dont la/les cible(s) opposent leur Test (FM/Int) voit
      // son application DIFFÉRÉE — on ouvre d'abord le multijet d'opposition DANS la modale (GARDE pendingCast).
      // `jetValider('opposition')` repose `opposedOutcome` puis revalide l'incantation (ce bloc est alors sauté).
      if (openCastOppositionStep(get, set)) return;
      // L'hôte `incantation` se clôt par la sortie d'hôte (#4248, #4429) : ses contacts puis `applyCast` (`jouerLeLancer`)
      // sont sa suite, ce qu'ils poussent (contact, Critique, Imparfaite, Colère) suit l'hôte dans sa séquence.
      sortirDeLHote(get, set, { pendingCast: null }, () => jouerLeLancer(get, set, { ...pc, passe }));
    },
    opposition: () => {
      const pco = get().pendingCastOpposition;
      const pc = get().pendingCast;
      if (!pco || !pc) return;
      // Issue par cible → portée par `pendingCast.opposedOutcome`, lue par applyCast.
      const outcome: Record<string, IssueDeTest> = {};
      for (const { id, result } of pco.participants) if (result) outcome[id] = issueDeLaCible(result.oppose, { resiste: result.resisted, marge: result.margin }, get().catalogue);
      set({ pendingCastOpposition: null, pendingCast: { ...pc, opposedOutcome: outcome } });
      get().jetValider('incantation'); // opposition résolue → application (cibles résistantes ignorées, autres à la marge)
    },
  } satisfies Partial<CloturesDuJet>;
}
