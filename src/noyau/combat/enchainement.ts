import { garderLesBlessures } from '../../engine/reportDesBlessures';
import { nomDe } from '../../engine/nom';
import { groupesDe, groupMatch } from '../../engine/groups';
import { armeDuTraitArme } from '../../engine/creatureEquip';
import { chainStep } from '../enchainerEtape';
import type { Jeu, BattleState, GesteDeSuite, TourEnCours } from '../etat';
import { cleDeTour, tourEnCoursDe } from '../etat';
import type { Get, Set as SetFn } from '../flowTypes';
import type {
  PendingCast,
  PendingDeviation,
  CoupSuspendu,
  CoupAReprendre,
  ToucheSansJet,
  DecisionDeCritique,
  CritiqueVoulu,
  DeviationCtx,
  GardeDeSeverite,
  PendingBladeTrap,
  FreeAttackFreeze,
  SouffleAuPoint,
  PendingMiscastStep,
  CascadeStep,
  CascadeRoll,
  RituelEnCours,
  RevealEntry,
  CascadeStepMeta,
  ChaineDeBalayage,
  EnchainementDuCoup,
  DepenseDuTir,
  TirsDeBordee,
  ToucheDeTourbillon,
  RebondDeChaine,
  SauvegardeSuite,
  RenvoiDuCoup,
  CoupALocaliser,
  CoupPorte,
  EffetDuCoup,
  CritiqueSansTouche,
  CoupRetenu,
  SortDuCoup,
  SortSurLaCible,
  SuiteDeCoup,
  ToucheDeProjectile,
  ContactDuSort,
  LancerDuSort,
  QueueDuCoup,
  Suite,
  DispersionDifferee,
  SortJoue,
  Cloture,
  PendingCascade,
} from '../pendings';
import { cloreLesJets, FLOWS } from '../rollFlowSpecs';
import { gesteVoulu } from '../gestesDeLIA';
import type { GesteRetenu as GesteDeLIA } from '../gestesDeLIA';
import type { Combatant, HitLocation, Weapon, ItemInstance } from '../../engine/types';
import { DIFFICULTE_PAR_DEFAUT } from '../../engine/types';
import { entiteDAction, ev, evDuGeste, evLines, journaliser, prolonger } from '../combatLog';
import type { CombatEventKind } from '../combatLog';
import { t as tr } from '../../i18n';
import { entreeDeFait, faitsDe, entreeEnPresence } from '../../engine/faits';
import type { Applique } from '../../engine/faits';
import { TEMPO } from '../monde/tempo';
import { beatHold } from '../combatDirector';
import { deDuJeteur } from '../testSansFenetre';
import { programmer } from '../plateforme';
import { DIR8_DELTA } from '../../geometry/dir8';
import { localisationDeLaCoque } from '../../engine/shipBuild';
import {
  causeDuCoupCritique,
  jetDePiece,
  lancerDeLaSecondeMain,
  critiqueIgnore,
  sansLesCritiquesIgnores,
  toucheAuJetPose,
  resolveMeleePassive,
  toucheDuTestDeDefense,
  armeDeMainPrincipale,
  coupAApplique,
  attackHandGate,
  canFireWhileEngaged,
  coupApplique,
  coupSansDefense,
  jugerLaLocalisation,
  localisationsAbsentes,
  rateSurLocalisationAbsente,
  toucheATrancher,
  toucheAvecPrise,
  toucheNonIgnoree,
  blessuresApresAbsorption,
  attackTestOf,
  armeDeLaParadeOuDeLaMain,
  armeALaBandeDuTir,
  degatsAuDR,
  porteLaParade,
  jetPourToucherDe,
} from '../../engine/combat';
import type { AttackResult, IncidentDuCoup, SuiteDuMode } from '../../engine/combat';
import { engage, markAttacked, isEngaged, isEngagedWith, decayEngagement, reachTiles, meleeReachTiles } from '../../engine/engagement';
import { areGrappling } from '../../engine/grapple';
import { elanDe, partenaireDElan, perdreLElan, poserLElan, porteLaReserve } from '../../engine/elan';
import { groupAdvantage } from '../../engine/advantagePool';
import {
  avantageDuCoup,
  defaireLAvantage,
  appliquerLAvantage,
  campGain,
  campAdvantageHooks,
  campSpend,
  etatDAvantage,
  spendableAdvantage,
  acheterUneAttaque,
  remettreLesAttaquesAchetees,
  roundEndAdvantageTransfer,
  coupDApresLElan,
  faitsDuRenversement,
} from './advantagePool';
import { sizeGap } from '../../engine/size';
import type { ModeDeTouche } from '../../data/schemas/grammaire/valeurs';
import { budgetsDAllure, refusDeCharge, refusPriereImposee } from '../refusDuTour';
import { actionDePlusOfferte, perdreLAction, rendreLAction, tenirLaReserve } from '../endTurnGuard';
import { adversairesEngages } from './surnombre';
import { distanceDeContact, footprintN, footprintsOverlap, porteParLaScene } from '../monde/footprint';
import { hasBladeTrap, bouclierQuiCompte, qualiteACapacite } from '../../engine/qualities/dispatch';
import { applyTriggeredEffects, jouerLIssueDuTest, jouerLeDelit, faitsDeLArmeAdverse, jouerLAgression, jouerLePort } from '../triggeredEffects';
import { portDe } from '../../engine/actesReconnus';
import type { FaitAccompli, LaissezPasser } from '../../engine/actesReconnus';
import { agressionDe, choixAverti, consentir, enfreint, faitsDuSort, franchirLaConscience, franchirLaPorte, sansChoix, sortSEnPrendA } from '../infraction';
import {
  contreSurDefenseGagnee,
  talentCritExtraWounds,
  featuresOf,
  canPreemptRanged,
  tirRapideDe,
  reglesIgnorees,
  sourceDeLaCapacite,
} from '../../engine/combatFeatures/dispatch';
import { immuniseAuSort } from '../../engine/traits/dispatch';
import {
  fermerLesGestes,
  isMagicMissile,
  uniteDeLaColere,
  ciblesDejaPriees,
  consignerLaPriere,
  evaluateMissile,
  sourceDesDegatsDuSort,
  spellDRModFor,
  spellSLFor,
  talentSpellDRMod,
  sousLaResistance,
  modDeZoneContre,
  drDuSortContre,
  porteeDuLancement,
  applyFullPower,
  entreeDIncantation,
  issueDuJetDIncantation,
  castAfterCrit,
  doublesImparfaits,
  porteeDeLaVisee,
  maitriseLaMalepierre,
  castInfoIsPrayer,
  sortDesVoisins,
  sortDuProjectile,
  estUneRune,
  incantationCritique,
  malepierreItemOf,
  consumeMalepierre,
  canauxOuverts,
  domaineDeLImparfaite,
  contrecoupsDuSort,
  niSansFocalisation,
  reserveDeFocalisation,
  lancerVideLaReserve,
  focalisationCritiqueImparfaite,
  incantationFocaliseeEchouee,
  margeSurLeNi,
  focalisationTestee,
  auVentDuLieu,
  drDuJetDeFocalisation,
  entreeDeFocalisation,
  focusCriticalDR,
  roundsDeReserveAboutie,
  tableDeMaladresseDeFocalisation,
  diviniteDeLaPriere,
} from '../../engine/magic';
import type { PorteeDuSort, FocusResult, CastResult, CritChoice, MissileResult } from '../../engine/magic';
import { overcastSourceOf, overcastDurationParts } from '../../engine/overcast';
import { demandesDeDes } from '../../engine/faitsDOp';
import { groupesPris, optionsDuLancement } from '../../engine/optionsDuLancement';
import { caseOuSeTient } from '../visionState';
import { slBonus, valeurSansTirage } from '../../engine/formule';
import { aUnePasseDuLanceur, evalCondition, spellFlowFor, spellOps, EMPTY_FLOW, spellEffectOps } from '../../engine/flowCore';
import { resoudreFlowTest } from '../../engine/decisionDuTest';
import { combatConditionCtx, projectileFrappe } from './flowEval';
import { faitsDuLieu } from '../faitsDuLieu';
import { applyOps, sansObjetDeLaRangee, gardeParFM, testAvantLHostilite, unTourDeMoins } from '../../engine/ops';
import type { GameOp, OpsCtx, PerteHorsCoup, SortDeLIllusion } from '../../engine/ops';
import { ramenerAuLanceur } from '../summonFlow';
import { incomingDamageNullified } from '../../engine/mitigation';
import { payerLaCharge, payerLUsage, runConsumable } from '../consumableFlow';
import { crochetsDeCorruption } from '../corruptionFlow';
import { auDomaineDuLancement, domaineDuLancement } from '../../engine/grimoire';
import { perteDeFocalisation, politiqueDIncantation } from '../../engine/politiqueDIncantation';
import { effetsDeLaLecture } from '../../engine/lecture';
import { risquerLeSurmenage } from '../surmenage';
import { cadrerLeContrecoup, componentDowngrade, miscastRowSource, LIBELLE_DE_GRAVITE } from '../../engine/miscast';
import type { MiscastSeverity, MiscastResult } from '../../engine/miscast';
import { ECHEC_SANS_JET, evaluateTest, isDoubleRoll, cibleBrute, issueAgregee } from '../../engine/tests';
import type { Jeteur } from '../../engine/tests';
import { getTestPolicy } from '../../engine/testPolicy';
import { effectiveChar, bonus } from '../../engine/characteristics';
import { refLabel } from '../../data/schemas/catalogue/libelles';
import { dataLabel } from '../../data/schemas/dataLabel';
import { membreDuBord, withCrewActed } from '../shipCrew';
import { isInanimate } from '../../engine/structures';
import { actorIn, choisitSaMontureHorsCombat, inBattleId, tientLeTour, porteurParId, estSuspendu } from '../monde/combatants';
import { garanti } from '../../lib/garanti';
import { progresDeFocalisation } from '../progresEtendu';
import { touchActors, seaMagicContext } from '../combatOrParty';
import { chatierLeProfanateur } from '../../engine/fauxEtMorts';
import { campOf, effectivelyHostile, tireSesMunitions } from '../../engine/relations';
import { loadRegister, reloadProgressOf, objetSourceDeLArme } from '../../engine/weaponLoad';
import { porteeDeTir, setReloadProgress, deviatableArmourAt, laisserTomber, bouclierPorte, porteUneLame } from '../../engine/items';
import { crochetDuSol, lacherAuSol, lacherLeBouclierDuBinome } from '../objetsAuSol';
import { crochetsDeBlessure } from './perteHorsCoup';
import { itemCapability } from '../../engine/capabilities';
import {
  isOutOfAction,
  peutPrendrePourCible,
  appliquerMortSubite,
  retirerLEtat,
  canTakeAction,
  applyZeroWounds,
  loseWounds,
  inDeathCondition,
  causeDeLaMortLente,
  stacks,
  COND,
  isActionLocked,
  viderLesBlessures,
  auteursDeSaVulnerabilite,
  sourceDeLEtat,
  poserLEtat,
  finDEffet,
  removeActiveEffects,
} from '../../engine/conditions';
import { hasActiveFlag } from '../../engine/activeFlags';
import { flowDuDomaine, domainSeaFocusCritMiscastMajeure, effetsDesAttributs } from '../../engine/domainAttributes';
import { decayZones, entreeDeZone, clampZoneTiles, casesDeLaZdE, barrieresATest, zonesEnJeu, zoneEpuisee } from '../monde/zones';
import type { PoseCouverte, PoseDeZone } from '../monde/zones';
import { decorVise, sansLeDecor } from '../monde/decorVise';
import { entreeEnRencontre } from '../../engine/persistence';
import { auteurDeLaCause, constaterDeces } from '../../engine/fortune';
import { varierLaReserve } from '../../engine/talentEffects';
import { symptomeALaCapacite } from '../../engine/disease';
import {
  jeuDeCritique,
  jeuDuCritique,
  critiquesDuCoup,
  relanceLaLocalisation,
  estUnCoupCritique,
  porteurDeCritique,
  regimeDePorteur,
} from '../../engine/critical';
import type { CauseCoupCritique, OrigineCritique, CriticalResolved } from '../../engine/critical';
import { estATirer, armeAPoudre } from '../../engine/oups';
import { issueDeMarge, issueDeTest } from '../../engine/issueDeTest';
import type { IssueDeTest } from '../../engine/issueDeTest';
import { echelleDesDeplacementsSubis, plaiesDuCoup } from '../../engine/trauma';
import { effectiveWeapon } from '../../engine/weaponDamage';
import { demiDistance, scatter } from '../../engine/scatter';
import { lancerDe } from '../../engine/dispel';
import { TIME_COST } from '../../engine/timeCost';
import { entreeDe, regle, regleActive } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { combatStakeRef, stakeRef } from '../../data/schemas/catalogue/enjeuDeCascade';
import { TABLES_DE_MEMBRE } from '../tablesDeLocalisation';
import { reglesDEmpoignade } from '../../data/schemas/catalogue/documentsDeCombat';
import { isMerScene } from '../monde/scene';
import { echelleDe, echelleDuFait, sceneMetresPerTile } from '../../geometry/grid';
import { bornesDeLaScene, pointDeChute } from '../monde/espaceDeLaScene';
import { spawnEnemy } from '../monde/spawn';
import { combatOrder } from '../combatSetup';
import { ouvrirLaPhaseDInitiative, ouvrirLeDepartage } from './initiativeDeCombat';
import {
  horsDuTirEnSelle,
  corpsQuiRecule,
  mouvementDonne,
  mountOf,
  mountableNear,
  casesParcourues,
  refusDuMouvement,
  ciblesDeLaMonture,
  auteurDeLActe,
  prendreLActionDeLaMonture,
} from '../mount';
import { distanceDeCombat, cibleDegagee, makeLosMemo, pointDeVueDe } from '../monde/lineOfSight';
import { gacherLaVisee } from '../visee';
import { coqueDuSansTour, pieceADesamorcer, rechargeDuTour, posteDeLaBataille, bordQuiSepare, motifDeSeparation } from '../monde/shipPostes';
import { isVehicle, estNavire, seDeplace } from '../../engine/coque';
import { avecLesCapsDuGeste } from '../orientation';
import { provenanceDuCoup } from '../planDeNavire';
import { ouvrirLUsure } from '../usureDArmure';
import { casesDeLargage } from '../shipManeuver';
import { appareilAuxCommandes, brulerAuCombat } from '../airVoyageFlow';
import { avancerLesCoquesLancees, marcheDe } from '../conduiteDeCoque';
import { machineSansEmploi } from '../siegePush';
import { executerPoussee } from '../pousseeDeCombat';
import { ajoutDeLaFoule } from '../fouleDuDomaine';
import { voileDuLieu } from '../meteoDuLieu';
import { epargnerLaCorruption } from '../../engine/contrecoup';
import { energiesEtrangeres, energiesManiees } from '../../engine/energieEtrangere';
import { magieDuLieu } from '../magieDuLieu';
import { isThrownWeapon, seLargue } from '../../engine/weaponGroup';
import type { MoveEnv, Pt } from '../monde/path';
import { pushAway, pullToward, sensDepuis, tileKey } from '../monde/path';
import { casesDansLaPortee, distanceEntre, porteeEnCases } from '../../engine/grid';
import { consumeAiRanking, decisionNotee, degatsDeLaFrappe, nouveauMemoDeLaDecision, sortDeLAction } from '../monde/ai';
import type { DecisionDeLIA, EnemyAction, EnemyTurnInput, AiCandTrace } from '../monde/ai';
import { chanceDuTest } from '../monde/aiSpellValue';
import { spellIsOffensive, sortAttaqueSaCible } from '../../engine/polariteDesOps';
import { DE_CENT } from '../../engine/dice';
import type { DiceSpec } from '../../engine/dice';
import { objetChargeDe } from '../../engine/consumables';
import { ancreDeLaZdE, toucheApresSaPose } from '../../engine/spellRange';
import { dirigerVers, dissiperLeVortex, lancerVers, ouvrirLeDeplacementDesVortex } from './vortex';
import { bus, EVT } from '../bus';
import { typesDeLArme } from '../../engine/typesDeDegats';
import { emitCombatEvent } from '../combatEvents';
import { passerLOccasion } from '../poursuiteDuCombat';
import { proposerLaPoursuite } from '../poursuiteDuDesengage';
import { tientSaLigne } from '../grappins';
import { caseDansLeTerrain, moveEnv, occupants } from '../monde/combatGeometry';
import { hebergerLesCibles, reculPerturbant } from '../combatPlacement';
import { combatAdvanceBlocked } from '../combatGate';
import { cadenceAutoCombat } from '../../engine/cadence';
import { objetDuNarratif } from '../monde/resolveursDuNarratif';
import {
  crochetDuChoixDOp,
  pushReveal,
  pushCombatStep,
  drainPendingLog,
  enfilerAuJournal,
  cloturer,
  comptePorteursDeSuite,
  confierLaSuite,
  revealPurpose,
  jouerDesOps,
  jouerFlowEntier,
  MAIN_RENDUE,
  changerLesZones,
  openWaterExposure,
} from '../combatEffects';
import type { SignalDeSuite } from '../combatEffects';
import { passerLeRoundDesInfluences } from '../../engine/influence';
import { collectHeroRoundEndUpkeep } from './roundHooks';
import { aiDriven, controlsCombatant, detientLAutoriteDuJeu } from '../netOwnership';
import { agitEnHeros, tenuParUnHumain } from '../sieges';
import { fireTurnEndTriggers, oublierLeTour, ouvrirLeTestDePerteDeSang } from './turnHooks';
import { dansUnEvenement, runCombatFlow, reactionsALaPerte } from './triggeredTest';
import { finirLaMarche } from './etrier';
import { effrayerDuBruit } from './entreeDansLAura';
import {
  destinAvantLesDegats,
  issueNiee,
  ouvrirLaFenetreDuDestin,
  pousserAbsorption,
  pousserSauvegarde,
  runHitModifiers,
  toucheAuJet,
  toucheSauvee,
  seuilsContre,
  seuilsContreLeSort,
} from './hitModifiers';
import { bestDefenseMode, feinteDeLIA, frappeDArmeJouable, appliquerLaManoeuvreSurCible, refusDeLaPiece } from '../combatManeuvers';
import type { ArgumentsDuReglage } from '../reglagesDuJet';
import type { Flow } from '../../data/schemas/defs-scenes/effets';
import { pushStep, sortirDeLHote, jouerLesFenetresDuPiloteIA, bornerLaSequenceOuverte, confierLaBorne, ouvrirAuSlotLibre } from '../cascade';
import { recompteurDuCoup } from './compteDuCoupSuspendu';
import { confierALaFenetre, confierAuCoup, coupDeLaPerte, coupRetenu, livrerLesEffets, remplacerLaFenetre, retenirLesEffets, sousLeCoup } from './effetsDuCoup';
import type { FenetreDuCoup } from './effetsDuCoup';
import { APRES_COUP } from '../pendings';
import { refuserGeste } from '../refusVisible';
import {
  surfaceOf,
  monoStep,
  idDansLaSequence,
  openSequence,
  pushHost,
  pushChoice,
  choiceStep,
  pushDie,
  participantsDuJet,
  ouvrirLEtape,
  sourceAuxFaces,
} from '../rollSeam';
import { revealToStep } from '../revealStep';
import { rappelerParLIncantation } from '../retraitDuJeu';
import { poursuivreLaChargeDeChoc, reprendreLaChargeDeChoc } from './chargeDeChoc';
import type { BuiltCascadeStep } from '../stepBrand';
import { zoneEnPose } from '../targetingHolder';
import { entreeDeConsequencePerdue, entreeDEtapeDuSort, entreeDeGeste, entreeDeRefus, entreeDeSansObjet, entreeDeJalon } from '../../engine/journal';
import type { EntreeDuJournal, RaisonDuRefus } from '../../engine/journal';
import { avecSesAcquis, sansSesAcquis } from '../../engine/suspension';
import { reprendreLeClic, leverLeSort, payerLesActions, sortDeLaFocalisation, critiqueDeLaFocalisation, ouvrirLaRecharge } from './etapes';
import type { FinsDuCoup, IssueDuCritique, ApresLeCritique, LigneDuCoup, ApplicationDesCritiques, EncaissementDuCoup, CoupDevie } from './critique';
import {
  ouvrirLaSeverite,
  applyCriticalToTarget,
  finalizeHeroDeath,
  compteDuCritiqueSansTouche,
  suspendreLeCritique,
  pousserLaNouvelleLocalisation,
  ecarterLeCritique,
  marquerLeCoup,
  breakBacleArmour,
  severiteDuCritique,
  critiqueDesigne,
  autoDeviate,
  pushDeviationStep,
  previewCritEntry,
  emettreLeCritique,
  emettreLaToucheSansJet,
  AVANT_DE_DELIER,
  relierDAvantLeCoup,
  releverLesEtapesDuCoup,
  faitsDeLaReprise,
  devierALaReprise,
  armeDuCoup,
  finirLesCritiques,
  natureDuCoup,
  preEncaisser,
  instantaneAvantLeCoup,
  reprendreLeCritiqueSuspendu,
  sourceDuLancer,
  planifierLesCritiques,
  pousserLeTestDAmorti,
  gagnerParLesDeuxArmes,
  opposantDuCoup,
  jouerLAvantageDuCoup,
  plaieSurDegats,
  entamerLArmure,
  viseeDuCoup,
  exploser,
  estLeCoupDe,
  atteintsDuCoup,
  atteintsDeLAttaque,
  croireLeCritique,
  sortDuCoup,
  collapseStructure,
  acquerirLesEtapesDuCoup,
  avecLaTouche,
  coupDeLAmorti,
} from './critique';
import {
  gardeDuCritique,
  ceQueLePorteurChange,
  resolveSpell,
  refusDuDetourne,
  firedWeapon,
  surprendreParLInvisible,
  applyIncomingMeleeAdvantage,
  enSecondeMain,
  paireDeLaDoubleFrappe,
  attackWeaponOf,
  tourbillonOffert,
  manoeuvreOfferte,
  activeCombatant,
  assiege,
} from './arme';
import { emettreLaTouche, checkFocusInterruption, encaisserLAire, attackerFumbled, issuesDuCoup, PERTE_DE_FOCALISATION_KIND } from './focalisation';
import {
  effetsDuProjectile,
  effetsDuDomaineEtDuCoeur,
  toucheDuMemeJet,
  coupDuProjectile,
  deDuSortDu,
  centreDirectDeLaZone,
  agitApresSaPose,
  pousserLeDeDuSort,
  toucheSansJet,
  sourceDuSort,
  dureeDuLancer,
  nouvelleLocalisationDuProjectile,
  atteinteDuSort,
  jouerLeFlowDuSort,
  prochainRebond,
  toucheDuLancer,
  contactManque,
  jetSubi,
  runCastFlow,
  ctxDuLancer,
  filtreHorsPoseDuSort,
  lieuDuContact,
  aireDuSort,
  toucherEnChemin,
  ouvrirEntreLesCibles,
  toucherLesStructures,
  opDeChaine,
  mesuresDuRebond,
  resteDuBatiment,
  decorTropGrand,
  conclureLInscription,
  ancreDuLanceur,
} from './lancer';
import {
  delierLeHorsDeCombat,
  suiteSurLaVictime,
  leverParLaTrahison,
  journaliserLeCoup,
  jouerLInfluence,
  leverLEffetDeLAction,
  echangeDevie,
  issueDeLaDefense,
  rebondir,
  disperserLeSouffle,
  apresLeTemps,
  riposteDeclaree,
  proposerLEcart,
  voleeEntamee,
  poserLeRecul,
  crochetDeZone,
  SANS_DECISION,
  reveillerAuContact,
  accorderLesSols,
} from './coup';
import {
  cloreLeCoup,
  checkBattleOver,
  cloreLaReprise,
  castNearCorruption,
  pousserLeSouffle,
  finishPlayerAction,
  faireErrer,
  faireTomberLeSouffle,
  constaterLesMisesHorsDeCombat,
} from './finDeCombat';
import {
  perdreToutLElan,
  markActed,
  noterLaMagieDuTour,
  sealApproachMoves,
  tourEnJeu,
  estPilotee,
  GENRES_DE_GESTE,
  budgetCaduc,
  tourPasse,
  etatDuGeste,
  rienNaBouge,
  enJeu,
  offreDuGeste,
  poserLesReglages,
  jouerSousLePiloteIA,
  jouerLOffre,
  frappePiloteeEnAttente,
  jouerLeGesteVoulu,
  reglagesDuDesengagement,
  porteursDuDeplacement,
  REDECISIONS_DU_TOUR_MAX,
  empoignerParLeGeste,
} from './tourPilote';
import type { ApplicationDuCoup } from './coup';
import { proposerLePiegeALame, coupEnCours, refuserLeCoup, maybeOpenDefense, ouvrirLaRelanceDuCoup } from './defense';
import {
  clearActorAim,
  sauterLeTour,
  effacerLesTelegraphes,
  ecoulerLeTour,
  donneUneActionImmediate,
  ordreDuRound,
  suspendreLaLimiteDuRound,
  etatDeTourNeuf,
  clearActorAoe,
  clearActorMove,
} from './tour';
import {
  creatureAttackKind,
  servirLeTir,
  offrirLaSecondeArme,
  applyFreeAttackEffects,
  lacherLaCible,
  resolveFreeAttacks,
  rejoindreAuContact,
  armeDeLaFrappeAccordee,
  attaqueGratuiteOffrable,
  coutDeLAttaqueGratuite,
  direLeGeste,
  useSpellComponent,
  regimeDuSort,
} from './gratuites';
import {
  GRAPPLE_SOURCE,
  ciblesDeLaVolee,
  aPorteeDeFrappe,
  castSightBlocked,
  cheminDuDeplacement,
  aiApproachPlan,
  budgetDeCharge,
  budgetDeCourse,
} from './deplacement';
import { incidentDuCoup, maladresseDeLAttaquant, maladresseDuDefenseur, maladresseIgnoree } from './passive';
import {
  ouvrirLaDispersion,
  crochetsDInvocation,
  souffleDuSort,
  rejeterLOccupant,
  faitsDeLaSaisie,
  choixDuDesarmer,
  distancesDuDesarmement,
  directionQuiEloigne,
  quiRetientLeDecor,
  pousserLeDecor,
  sensDuPlusProche,
  sensDuCourant,
  arriveesDues,
} from './crochets';
import {
  DISTANCE_DE_DISPERSION,
  zonesDuSort,
  frappesParLImpact,
  zoneAImpact,
  memePoint,
  faitsDuGuidage,
  issuesDImpact,
  choixDUneIssue,
  poserLesZonesALArrivee,
  DISTANCE_DU_DESARMEMENT,
  METRES_PAR_UNITE,
} from './zoneDuSort';
import {
  frappePassiveChoisie,
  reactionDuDefenseurAuBouclier,
  applyShieldReaction,
  inFiringBand,
  payerLeTirRapide,
  ouvrirLeTour,
  publierLaTransition,
  OUPS,
} from './oups';
import {
  reconcilierLOffre,
  jouerAvantLeCoup,
  testerLaMain,
  openAttackCascade,
  poserLEtapeDAttaque,
  confierLaSuiteDeLEtape,
  armeDuCoupInstantane,
  fermerLaSerieSubie,
  depenserLeTirDeBordee,
  cleaveTargets,
  placerSurLaCaseLiberee,
  ouvrirLeBalayageDuTour,
  maybeHeroCleave,
  drainerLesGratuites,
} from './attaque';
import {
  armeDeLAutreMain,
  dualStrikeTargets,
  resolveAttack,
  coupGratuit,
  victimeDuCoup,
  refusDuJetNul,
  resolveDualSecond,
  jeterLAttaqueEnAttente,
  attackPlan,
} from './resolution';
import type { SpellData } from './arme';
import {
  optionsDuContrecoup,
  autresSujets,
  emitMiscastTriggered,
  etapeDImparfaite,
  miscastTableSpec,
  autourDe,
  corruptionDuTirage,
  jouerLeSortLance,
  avecLesPresents,
  coutDuLancement,
  faimALIncantation,
  suitesDuTest,
  jouerLesOpsDuDe,
  sujetsDuTirage,
} from './imparfaite';
import { etapeDeProtection } from './protection';
import { openRoundStartPsych, combatPsychBands, passeDePsy, collectRoundEndPsych } from './psychologie';
import type { CoupAPorter } from './attaque';
import { changerDePiece, armesNeuves, aiSelectLoadout, servirLaPiece } from './pieces';
import { distanceDeLAttaque, tirImposeEnAttente } from './environnement';
import type { OptionsDeLImparfaite } from './imparfaite';
import {
  placingZoneOf,
  placedZoneValidAt,
  zonesDuLancer,
  deplacerLesZones,
  poseDuSort,
  formeDuLancer,
  refusSurLaCase,
  castRefused,
  visesDeLaPose,
  hoteDIncantation,
  domaineDe,
  optionDeDepart,
  voisinsDeLaZone,
  clore,
  viseParLeSort,
  objetEnJeu,
  objetsQueViseLeSort,
  optionsDePortee,
  porteeDuSort,
  poserApresLeLancer,
  poserLaZoneDuSort,
  ciblesDesignables,
  castSpell,
  castZoneSpell,
  poseAttendue,
  etapeDeFocalisation,
} from './incantation';
import { effectiveSpellOf, epreuveDue, drDeSurincantation, choixDuLanceur } from './surincantation';
import type { ToucheAppliquee, PasseDuLancer } from './lancer';
import type { ZoneAImpact } from './zoneDuSort';
import type { PoseDuDesarmement } from './crochets';
import { buildAiInput, ciblesDeStructureIA, prendreUnePlaceUtile } from './vueIA';
import { bombesALarguer, meilleurLargage, menerLaCoque, prendreSaPosture, tenirUnePiecePrete } from './navireIA';
import { secoursVoulu, arretVoulu, marcheVoulue } from './equipage';
import { incantationLibreVoulue, etapeSansBarriere, eprouveUneBarriere } from './derouleDuTour';
import { AI_TURN_LOG, describeAiAction } from './journalIA';

/** L'issue du Test de Conscience `step` : réussi, `auteur` tient ce qu'il a consenti ; raté, ses gestes se ferment
 *  (`fermerLesGestes`), son Flow d'échec se joue en combat, et le geste en préparation est abandonné : la zone d'un sort en
 *  pose, les cibles que la Surincantation ajoute, l'attaque déclarée, la case d'un pilonnage. L'Action que l'échec lui ôte est
 *  celle du tour qu'il tient, sinon celle de son prochain tour ; sans tour propre, son engagement du Round
 *  (`coqueDuSansTour`). LDB 41 l.76 ; CRB 066 l.77 */
export function conclureLaConscience(get: Get, set: SetFn, auteur: Combatant, { consentements, gestesFermes, onFail, source }: CascadeStepMeta, reussi: boolean): void {
  const enCombat = !!get().battle;
  if (reussi) auteur.infractionsConsenties = [...new Set([...auteur.infractionsConsenties ?? [], ...consentements ?? []])];
  else fermerLesGestes(auteur, gestesFermes ?? [], get().gameTime, enCombat);
  if (!reussi && enCombat && onFail) {
    const due = auteur.loseNextAction;
    auteur.loseNextAction = undefined;
    runCombatFlow({ get, set, target: auteur, caster: auteur, label: tr('fenetre.conscience'), opsCtx: { now: get().gameTime, round: get().battle!.round, ...(source ? { source } : {}) } }, onFail);
    const perdue = auteur.loseNextAction;
    const { battle } = get();
    const coque = battle && coqueDuSansTour(battle, auteur.id);
    const aSonTour = tientLeTour(battle, auteur.id);
    if (!perdue || aSonTour || coque) auteur.loseNextAction = due;
    if (perdue && aSonTour) set({ battle: perdreLAction(battle) });
    else if (perdue && coque) set({ battle: { ...battle, crewActed: withCrewActed(battle.crewActed, coque.id, [auteur.id]) } });
  }
  set(touchActors(get()));
  if (reussi) return;
  const { pendingCast, pendingAttack, pendingSiegeAim } = get();
  if (pendingCast?.zone && pendingCast.casterId === auteur.id) renoncerAuLancement(get, set);
  if (pendingAttack && !pendingAttack.result && pendingAttack.attackerId === auteur.id) reprendreLeClic(get, auteur.id, () => get().jetAnnuler('attaque'));
  if (pendingSiegeAim?.gunnerId === auteur.id) set({ pendingSiegeAim: null });
}

/** Triptyque PARTAGÉ d'application d'un Critique (mêlée/opposé/magie) : applique la table puis finalise
 *  une éventuelle mort par le chemin normal. La sévérité d'un Personnage, quand elle reste à tirer, s'ouvre à son étape
 *  (`ouvrirLaSeverite`) et le Critique est `reportee`. `avantLeCoup` = le porteur AVANT les dégâts de base (pris par
 *  l'appelant → restauration Destin correcte au Subir). */
function applyCritAndFinalize(
  get: Get, set: SetFn, target: Combatant, location: HitLocation, overkill: number, origine: OrigineCritique,
  log: EntreeDuJournal[], ctx: DeviationCtx, auteur: Combatant | undefined, avantLeCoup: Combatant, crit?: CriticalResolved, suppressReveal?: boolean,
  finsDuCoup?: FinsDuCoup, plaies?: Map<HitLocation, number>,
): IssueDuCritique {
  if (!crit && !ctx.entree && porteurDeCritique(target) === 'personnage') {
    ouvrirLaSeverite(get, set, { mode: 'self', attackerId: ctx.attackerId ?? '', targetId: target.id, location, overkill, origine, ctx }, false, avantLeCoup);
    return 'reportee';
  }
  const retenu = coupRetenu(avantLeCoup);
  retenirLesEffets(avantLeCoup, get().catalogue);
  const issue = sousLeCoup(avantLeCoup, () => applyCriticalToTarget(target, location, overkill, log, set, { ctx, prerolled: crit, suppressReveal, get, origine, finsDuCoup, plaies }));
  if (issue === 'letale') finalizeHeroDeath(get, set, target, avantLeCoup, log, auteur, ctx.source);
  if (!retenu) solderLeCoup(get, set, avantLeCoup, log);
  return issue;
}

/** Blessure critique « sèche » de cause `cause` : le double d'un Test opposé, touche sans jet propre à l'arme `ctx.weaponObj`
 *  dont la victime se défend (`encaisserLaToucheSansJet`), ou l'Incantation Critique d'un Sort à Dégâts hors Projectile, déjà
 *  jugé. Puis `infligerLeCritiqueSansTouche`, sans Dégâts de base. LDB 14 l.3 ; LDB 46 l.30 ; LDB 85 l.98 ; CRB 025 l.25 */
export function applyCoupCritiqueSec(
  get: Get,
  set: SetFn,
  victim: Combatant,
  roll: number,
  cause: CauseCoupCritique,
  ctx: Pick<DeviationCtx, 'attackerId' | 'weapon' | 'weaponObj' | 'sourceSpellId' | 'source'>,
  log: EntreeDuJournal[],
  auteur: Combatant | undefined,
  avantLeCoup: Combatant,
): void {
  const cat = get().catalogue;
  const compte = compteDuCritiqueSansTouche(victim, cause, cat);
  if (!compte.critiques.length) return;
  const sec: CritiqueSansTouche = { ...ctx, roll, cause };
  if (!ctx.weaponObj) {
    jouerFlowEntier(infligerLeCritiqueSansTouche(get, set, victim, sec, null, log, auteur, avantLeCoup));
    return;
  }
  // LDB 14 l.3 ; LDB 85 l.98 ; CRB 025 l.25
  const res: AttackResult = {
    hit: true, attackerRoll: roll, netSL: 0, critical: true, damage: 0, woundsLost: 0, advantageTo: null, defenderDefeated: false,
    issue: { id: 'touche', attaquant: auteur ? nomDe(auteur) : dataLabel(ctx.weaponObj.label), cible: nomDe(victim), forme: victim.bodyShape, mitigation: { pa: 'touches', be: 'deduit' } },
  };
  const cle = (n: number): string => (get().critiquesSuspendus.some((c) => c.etapeId === `echangePerdu-${victim.id}-${n}`) ? cle(n + 1) : `echangePerdu-${victim.id}-${n}`);
  const echange = cle(0);
  suspendreLeCritique(set, echange, victim.id, avantLeCoup);
  log.push(...(encaisserLaToucheSansJet(get, set, {
    mode: 'melee', weapon: ctx.weaponObj, res, attackerId: ctx.attackerId ?? null, targetId: victim.id, critiqueSansTouche: sec, avantLeCoup: echange,
  }, undefined, victim) ?? []));
}

/** La Blessure critique sans touche à la Localisation `tiree`, sinon (`null`) à celle que son compte tire à la porte
 *  (`localisationDuCritiqueSansTouche`), ou sans Localisation. La Déviation s'offre au porteur blindé TENU par un siège humain
 *  (étape `self`), l'automate tranche pour l'autre (`autoDeviate`). Rend `MAIN_RENDUE` quand l'un de ces dés ou choix la
 *  suspend. LDB 18 l.53 ; LDB 63 l.30 */
export function infligerLeCritiqueSansTouche(
  get: Get, set: SetFn, victim: Combatant, sec: CritiqueSansTouche, tiree: HitLocation | null, log: EntreeDuJournal[],
  auteur: Combatant | undefined, avantLeCoup: Combatant,
): SignalDeSuite {
  const { roll, cause, ...ctx } = sec;
  const cat = get().catalogue;
  const compte = compteDuCritiqueSansTouche(victim, cause, cat);
  const [entree] = compte.critiques;
  if (!entree) return;
  // CRB 070 l.15 ; MDG 13 l.571 ; AA 10 l.105
  if (compte.relance && !tiree) {
    suspendreLeCritique(set, pousserLaNouvelleLocalisation(get, set, victim, 'localisationDuCritiqueSansTouche', { critiqueSansTouche: sec }), victim.id, avantLeCoup);
    return MAIN_RENDUE;
  }
  const loc = tiree ?? 'corps';
  // EERC 030 l.39 ; EDOC 12 l.102
  if (tiree && localisationsAbsentes(victim, cat).has(tiree)) {
    log.push(entreeDeSansObjet(nomDe(victim), { motif: 'critiqueEcartee', cause: 'localisationAbsente', localisation: tiree, ...(victim.bodyShape ? { forme: victim.bodyShape } : {}) }));
    return;
  }
  // LDB 60 l.50 ; LDB 63 l.78 ; #1595 c.6228496170 Q4a.
  if (tiree && critiqueIgnore({ ...entree, relance: compte.relance }, roll, victim, loc, cat)) {
    ecarterLeCritique(victim, loc, log, cat);
    return;
  }
  return subirLeCritiqueSec(get, set, victim, loc, entree.origine, roll, ctx, log, auteur, avantLeCoup) ? MAIN_RENDUE : undefined;
}

/** Subit la Blessure critique sèche d'`origine` à `loc` de `victim`, au tableau tiré, ou à la rangée du `mode` de touche :
 *  la Déviation offerte ou tranchée d'abord. `true` quand une étape tient le Critique suspendu. LDB 63 l.30 ; CRB 021 l.191 */
function subirLeCritiqueSec(
  get: Get, set: SetFn, victim: Combatant, loc: HitLocation, origine: OrigineCritique, roll: number,
  ctx: Pick<DeviationCtx, 'attackerId' | 'weapon' | 'weaponObj' | 'sourceSpellId' | 'source'>, log: EntreeDuJournal[], auteur: Combatant | undefined, avantLeCoup: Combatant, mode?: ModeDeTouche,
): boolean {
  const cat = get().catalogue;
  if (auteur && ctx.weaponObj) marquerLeCoup(victim, auteur, ctx.weaponObj);
  // LDB 60 l.50
  const casserLaBaclee = (): void => { if (estUnCoupCritique(origine)) breakBacleArmour(victim, loc, log, cat); };
  // LDB 41 l.170 ; AA 13 l.57 ; CRB 086 l.304
  const heroConcerned = victim.kind === 'heros' || auteur?.kind === 'heros';
  const garde = mode ? undefined : gardeDuCritique(auteur, ctx.weaponObj, victim, loc, cat);
  const c2: DeviationCtx = { ...ctx, attackerKind: auteur?.kind, critTwice: garde, severite: severiteDuCritique(auteur, undefined, ctx.weaponObj, origine, loc, cat) };
  const duMode = mode && critiqueDesigne(victim, loc, { modeDeTouche: mode }, cat);
  const deviable = regimeDePorteur(victim, cat).fenetre && regleActive('combat-deviation-critique', cat) && deviatableArmourAt(victim, loc, cat);
  if (deviable && !tenuParUnHumain(get(), victim.id)) {
    if (autoDeviate(get, set, victim, loc, ctx, roll, log, heroConcerned)) { casserLaBaclee(); return false; }
  } else if (deviable) {
    // Porteur blindé TENU : son choix Dévier/Subir (étape `self`).
    const sec = { mode: 'self', attackerId: ctx.attackerId ?? '', targetId: victim.id, location: loc, origine, overkill: 0, ctx: c2 } as const;
    if (duMode) {
      const etapeId = pushDeviationStep(get, set, { targetId: victim.id, offerte: true, pretire: { ...sec, crit: duMode, reveal: previewCritEntry(victim, duMode, origine, ctx), resumeAfter: true } }, cat);
      suspendreLeCritique(set, etapeId, victim.id, avantLeCoup);
    } else ouvrirLaSeverite(get, set, sec, true, avantLeCoup);
    return true;
  }
  const issue = applyCritAndFinalize(get, set, victim, loc, 0, origine, log, c2, auteur, avantLeCoup, duMode);
  if (issue === 'reportee') return true;
  casserLaBaclee();
  apresLeCritiqueDe({ get, set, auteur, cible: victim, lieu: loc, log, ctx, avantLeCoup })(issue, origine); // #316
  return false;
}

/** Après un Critique (`issue` = rendu d'`applyCritAndFinalize`) : Frappe blessante sur une Blessure `subie`
 *  (LDB 10 ; LDB 18 l.15), puis `onCritSubi` chez qui la subit (FOB 15 l.9) et `onCrit` (`TriggeredEffect.coupCritique` ; #316 ; #1595 c.6221792068 Q4,
 *  c.6226467544, c.6228496170 Q3, Q4b). Une Blessure `reportee` joue son après à son application (`critiqueDeNavire.ts`) :
 *  #4202. Sur une issue `aucune`, seuls les effets `coupCritique` jouent : EDOC 07 l.334 ; #4202. */
export function apresLeCritiqueDe(a: ApresLeCritique): (issue: IssueDuCritique, origine: OrigineCritique, lieu?: HitLocation) => void {
  return (issue, origine, lieu = a.lieu) => {
    const { get, set, auteur, cible, log, ctx: { weaponObj: arme, woundsDealt } } = a;
    if (issue === 'letale' || issue === 'reportee') return;
    if (issue === 'subie' && auteur) {
      const consequences: Applique = [];
      const frappe = featuresOf(auteur, get().catalogue).find(({ def }) => def.critExtraWounds);
      sousLeCoup(a.avantLeCoup, () => loseWounds(cible, talentCritExtraWounds(auteur, get().catalogue), auteur.id, consequences, 'sans', get().catalogue, undefined, frappe && { entite: frappe.ctx.source }, arme ? typesDeLArme(arme, get().catalogue) : [])); // LDB 10 l.488 ; LDB 18 l.53 ; AA 07 l.40
      log.push(...consequences);
    }
    jouerOuConfier(get, set, a.avantLeCoup, {
      genre: 'critique', subie: issue === 'subie', origine, cibleId: cible.id, lieu, ...(auteur ? { auteurId: auteur.id } : {}), ...(arme ? { arme } : {}), ...(woundsDealt !== undefined ? { woundsDealt } : {}),
    }, log);
  };
}

/** JOUE l'effet `e` d'un coup ; rend ses lignes. Un protagoniste disparu depuis n'en joue aucun. */
function jouerLEffetDuCoup(get: Get, set: SetFn, e: EffetDuCoup): LigneDuCoup[] {
  const lignesDe = (de: string, entrees: readonly EntreeDuJournal[]): LigneDuCoup[] => entrees.map((entree) => ({ entree, de }));
  const camps = ({ attackerId, targetId }: Pick<CoupPorte, 'attackerId' | 'targetId'>) => ({ attacker: porteurParId(get(), attackerId), target: porteurParId(get(), targetId) });
  switch (e.genre) {
    case 'avantage': return [];
    case 'critique': return lignesDe(e.cibleId, emettreLeCritique(get, set, e));
    case 'perte': {
      const c = porteurParId(get(), e.cibleId);
      return c ? lignesDe(c.id, reactionsALaPerte(get, set, c, e.perdues, e.types)) : [];
    }
    case 'touche': {
      const { attacker, target } = camps(e.coup);
      return attacker && target ? emettreLaTouche(get, set, e.coup, attacker, target) : [];
    }
    case 'toucheSansJet': return emettreLaToucheSansJet(get, set, e);
    case 'projectile': return lignesDe(e.touche.casterId, effetsDuProjectile(get, set, e));
    case 'sort': return lignesDe(e.sort.casterId, effetsDuDomaineEtDuCoeur(get, set, e.sort, e.blessures));
    case 'rebond': return lignesDe(e.touche.casterId, jouerLeRebond(get, set, e.touche, e.blessures));
    case 'apresCoup':
      jouerFlowEntier(jouerLApresCoup(get, set, e.queue) ? MAIN_RENDUE : undefined);
      return [];
  }
}

/** JOUE un effet que le coup pris à `avantLeCoup` avait retenu : sa victime y a les liens d'avant sa mise hors de combat. LDB 85 l.310 */
function jouerLEffetRetenu(get: Get, set: SetFn, avantLeCoup: Combatant, e: EffetDuCoup): LigneDuCoup[] {
  const victime = AVANT_DE_DELIER.has(e.genre) && get().battle ? porteurParId(get(), avantLeCoup.id) : undefined;
  if (!victime || !isOutOfAction(victime, get().catalogue)) return jouerLEffetDuCoup(get, set, e);
  relierDAvantLeCoup(get, victime, avantLeCoup);
  const lignes = jouerLEffetDuCoup(get, set, e);
  delierLeHorsDeCombat(get, victime);
  return lignes;
}

/** Joue l'effet `e` du coup pris à `avantLeCoup`, ses lignes dans `log` ; son coup le retient ou l'attend (`confierAuCoup`). */
function jouerOuConfier(get: Get, set: SetFn, avantLeCoup: Combatant, e: EffetDuCoup, log: EntreeDuJournal[]): void {
  if (!confierAuCoup(get, set, avantLeCoup, e)) log.push(...jouerLEffetDuCoup(get, set, e).map((l) => l.entree));
}

/** Les Blessures critiques du coup pris à `avantLeCoup` sont jouées : ses effets retenus se jouent, ou passent à la fenêtre de
 *  Destin de sa victime, ou à la Blessure critique qui lui reste à subir. LDB 17 l.32 */
export function solderLeCoup(get: Get, set: SetFn, avantLeCoup: Combatant, log: EntreeDuJournal[]): void {
  for (const e of livrerLesEffets(get, set, avantLeCoup)) log.push(...jouerLEffetRetenu(get, set, avantLeCoup, e).map((l) => l.entree));
}

/** Le Destin de la fenêtre `p` est tranché : ce que le coup fait aux autres se joue, avant ce que le choix fait au porteur ;
 *  évité (`evite`), il n'en reste que l'après-coup d'une touche manquée. LDB 17 l.31-32 */
export function jouerLesEffetsEnAttente(get: Get, set: SetFn, p: FenetreDuCoup, evite: boolean): void {
  const { effets = [], ...fenetre } = p;
  remplacerLaFenetre(get, set, p, { ...fenetre, tranchee: true });
  for (const e of effets) {
    if (evite && e.genre === 'avantage') {
      const porteurs = e.faits.flatMap((f) => porteurParId(get(), f.cible) ?? []);
      defaireLAvantage(get, e.faits, p.heroId, e.touche, porteurs);
      const gagnant = e.gagnant !== undefined ? porteurParId(get(), e.gagnant) : undefined;
      if (gagnant) gagnant.gainedAdvThisRound = !e.touche;
    }
    if (evite && e.genre !== 'apresCoup') continue;
    const joue: EffetDuCoup = evite && e.genre === 'apresCoup' ? { ...e, queue: { ...e.queue, evitePar: [...(e.queue.evitePar ?? []), p.heroId] } } : e;
    for (const { entree, de } of jouerLEffetRetenu(get, set, p.avantLeCoup, joue)) journaliser(get, set, [entree], 'etat', { actorId: de });
  }
}

/** Le coup de `suite`, réduit à 0 Dégât en `amorti`, RÉ-ENTRE sans prise à son site d'origine, puis touche `cible` au même jet, par la
 *  touche sans jet propre, qu'aucun Test n'amortit plus (`amortiParTest`) ; sans `cible`, il se perd. VDM 11 l.288 */
export function renvoyerLeCoup(get: Get, set: SetFn, { suite, amorti }: Pick<RenvoiDuCoup, 'suite' | 'amorti'>, assaillant: Combatant, cible: Combatant | undefined): EntreeDuJournal[] {
  const touche = cible && toucheDuMemeJet(get(), { mode: 'melee', ...coupDeLAmorti(suite) }, assaillant, cible);
  const res: AttackResult = { ...amorti, sansPrise: 'renvoi', advantageTo: null, incidents: [...(amorti.incidents ?? []), { id: 'renvoi', ...(cible ? { sur: nomDe(cible) } : {}) }] };
  return [
    ...reprendreApresSauvegarde(get, set, avecLaTouche(suite, res), {}),
    ...(cible && touche?.mode === 'melee' ? encaisserLaToucheSansJet(get, set, { ...touche, res: { ...touche.res, amortiParTest: true as const } }, undefined, cible) ?? [] : []),
  ];
}

/** RÉ-ENTRE dans le site qu'une fenêtre de la cible (sauvegarde, Destin avant les Dégâts, absorption) avait suspendu, avec sa
 *  décision. La décision voyage sur la TOUCHE elle-même (`AttackResult.sauvegarde`, `AttackResult.destin`, et leurs jumeaux
 *  `ToucheDeProjectile.sauvegarde`, `ToucheDeProjectile.destin`, `ToucheDeManoeuvre.sauvegarde`, `ToucheDeManoeuvre.absorption`, jumeaux des
 *  `critiques: DecisionDeCritique[]` de la ré-entrée) : elle survit ainsi à la fenêtre SUIVANTE (Déviation Critique), qui
 *  repasse par le registre sans rejouer de dé ni de choix. */
export function reprendreApresSauvegarde(get: Get, set: SetFn, suite: SauvegardeSuite, decision: Pick<AttackResult, 'sauvegarde' | 'destin' | 'absorption'>): EntreeDuJournal[] {
  if (suite.mode === 'sort') {
    const [caster, cible] = [actorIn(get(), suite.sort.casterId), actorIn(get(), suite.sort.targetId)];
    if (!caster || !cible) return [entreeDeConsequencePerdue({ entite: { kind: 'sort', id: suite.sort.spell.id } }, 'cible')];
    return appliquerLeSortSurCible(get, set, caster, cible, { ...suite.sort, ...(decision.sauvegarde ? { sauvegarde: decision.sauvegarde } : {}), ...(decision.destin ? { destin: decision.destin } : {}) });
  }
  if (suite.mode === 'manoeuvre') return appliquerLaManoeuvreSurCible(get, set, { ...suite.touche, ...decision });
  if (suite.mode === 'sansJet') {
    const { sansJet } = suite;
    const cible = porteurParId(get(), sansJet.targetId);
    const { label } = sansJet.mode === 'melee' ? sansJet.weapon : sansJet.touche.spell;
    if (!cible) return [entreeDeConsequencePerdue({ libelle: dataLabel(label) }, 'cible')];
    return encaisserLaToucheSansJet(get, set, sansJet.mode === 'melee' ? { ...sansJet, res: { ...sansJet.res, ...decision } } : { ...sansJet, touche: { ...sansJet.touche, ...decision } }, undefined, cible) ?? [];
  }
  if (suite.mode === 'projectile') {
    const appliquee = appliquerToucheDeProjectile(get, set, { ...suite.touche, ...decision });
    // La reprise JOUE ce que l'appelant avait DÉCLARÉ : le rebond relit les PB FRAIS de la cible — un
    // coup IGNORÉ par la sauvegarde (`LDB 85 l.98`) n'a réduit personne, il ne rebondit pas. Une
    // Déviation Critique enchaînée ici le remporte dans SA charge : c'est elle qui le jouera.
    if (appliquee.issue !== 'appliquee') return appliquee.lignes;
    return [...appliquee.lignes, ...jouerLeRebond(get, set, suite.touche, appliquee.blessures)];
  }
  resumeMeleeAfterSuspension(get, set, suite.attackerId, suite.targetId, suite.weapon,
    { ...suite.res, ...decision }, { suite: suite.suite });
  return [];
}

/** APPLIQUE le plan des Blessures critiques d'un coup, Blessures du coup déjà retirées : Mort subite, puis
 *  chaque décision dans l'ordre — Dévier (LDB 63 l.30 ; son échec applique la Blessure) ou Subir —, la
 *  casse de la pièce Bâclée après le Coup Critique. S'arrête à la première Blessure létale (LDB 18 l.53).
 *  Rend le d100 nu du tableau du Coup Critique, quand une table l'a tiré : LDB 10 l.773 ; LDB 18 l.53.
 *  Rend `infligees`, le nombre de Blessures critiques appliquées : LDB 63 l.30, l.32.
 *  Un véhicule en marche, d'un coup critique ou à 0 Blessure, fait passer un seul Test à qui le conduit. */
function appliquerLesCritiques(a: ApplicationDesCritiques): { lancerDuTableau?: number; infligees: number } {
  const { target, log, ctx } = a;
  const cat = a.get().catalogue;
  const { compte, lieu: touche, lieuDuDouble, coupCritique } = a.compte;
  const heroConcerne = target.kind === 'heros' || ctx.attackerKind === 'heros';
  retenirLesEffets(a.avantLeCoup, cat);
  const suspendreSesEtapes = releverLesEtapesDuCoup(a.get, a.set, target.id, a.avantLeCoup);
  const porteurs = comptePorteursDeSuite(a.get());
  if (compte.mortSubite) appliquerMortSubite(target, a.auteur?.id ?? null, log, cat, ctx.source);
  // LDB 60 l.50 ; #1595 c.6225326419 : la casse suit le Coup Critique, dévié, subi ou ignoré.
  let bacle = coupCritique;
  const casse = (): void => { if (bacle) breakBacleArmour(target, lieuDuDouble ?? touche, log, cat); bacle = false; };
  if (!compte.critiques.some((c) => estUnCoupCritique(c.origine))) casse();
  let issue: IssueDuCritique | undefined;
  let lancerDuTableau: number | undefined;
  let infligees = 0;
  // CRB 038 l.53+72
  const garde = (lieu: HitLocation): GardeDeSeverite | undefined => gardeDuCritique(a.auteur, a.ctx.weaponObj, target, lieu, cat);
  const tire = a.plan.find((d) => d.crit)?.crit;
  const crb = (tire ? jeuDuCritique(tire, cat) : jeuDeCritique(!!garde(touche), cat)) === 'crb';
  const plaies = crb ? plaiesDuCoup(a.avantLeCoup, compte.blessures > 0 ? touche : undefined) : undefined;
  const finsDuCoup: FinsDuCoup | undefined = a.plan.length > 1 && crb ? { fins: [], enAttente: false } : undefined;
  for (let i = 0; i < a.plan.length && issue !== 'letale'; i++) {
    const decision = a.plan[i];
    const entree = compte.critiques[i];
    const coupCritiqueEntree = estUnCoupCritique(entree.origine);
    const lieu = coupCritiqueEntree ? lieuDuDouble ?? touche : touche;
    if (coupCritiqueEntree) lancerDuTableau = decision.crit?.naturel;
    // Les faits de la décision de rang `i` vont au rang `i` de la reprise (`recueillirLaReprise`).
    if (faitsDeLaReprise) faitsDeLaReprise.rang = i;
    const devie = decision.deviation === 'devier' && (decision.auto
      ? autoDeviate(a.get, a.set, target, lieu, { attackerId: ctx.attackerId, weapon: ctx.weapon }, a.roll, log, heroConcerne, { avantLeCoup: a.avantLeCoup, ctx })
      : devierALaReprise(a.get, a.set, target, lieu, log, { avantLeCoup: a.avantLeCoup, ctx }));
    if (!devie) {
      // « Subir » applique LA Blessure déjà montrée, sans la re-révéler ; le Critique d'une fenêtre sans voies
      // (pose du dé, #942 L4) garde sa révélation.
      issue = applyCritAndFinalize(a.get, a.set, target, lieu, entree.overkill, entree.origine, log, { ...ctx, critTwice: garde(lieu), severite: severiteDuCritique(a.auteur, ctx.coup, (ctx.coup && armeDuCoup(ctx.coup)) ?? ctx.weaponObj, entree.origine, lieu, cat) }, a.auteur, a.avantLeCoup, decision.crit, !!decision.crit && !!decision.deviation, finsDuCoup, plaies);
      a.apres?.(issue, entree.origine, lieu);
      if (issue !== 'aucune') infligees++;
    }
    if (coupCritiqueEntree) casse();
  }
  if (finsDuCoup) {
    if (issue === 'letale') for (const fin of finsDuCoup.fins) fin.pertes = [];
    finirLesCritiques(a.get, a.set, target, finsDuCoup, log);
  }
  solderLeCoup(a.get, a.set, a.avantLeCoup, log);
  suspendreSesEtapes();
  // SWC 05 l.55 ; EDOC 07 l.334
  if (isVehicle(target) && seDeplace(target) && (compte.critiques.some((c) => estUnCoupCritique(c.origine)) || (a.avantLeCoup.wounds.current > 0 && target.wounds.current <= 0))) {
    cloturer(a.get, a.set, comptePorteursDeSuite(a.get()) > porteurs ? MAIN_RENDUE : undefined, [{ verbe: 'eprouverLaConduite', coqueId: target.id }]);
  }
  return lancerDuTableau == null ? { infligees } : { lancerDuTableau, infligees };
}

/** Les Blessures d'un coup d'arme, puis ses Blessures critiques planifiées, sur la cible : LDB 13 l.161 ;
 *  LDB 18 l.53 ; AA 07 l.25. */
function encaisserLeCoup(e: EncaissementDuCoup): { lancerDuTableau?: number; infligees: number } {
  const { get, set, cible, log, avantLeCoup } = e;
  const { lieu, compte: { blessures } } = e.compte;
  if (e.arme && e.auteur) marquerLeCoup(cible, e.auteur, e.arme);
  const currentBefore = cible.wounds.current;
  const auteurId = e.ctx.attackerId ?? null;
  const ctx: DeviationCtx = { ...e.ctx, ...(e.arme ? { weaponObj: e.arme } : {}), woundsDealt: blessures };
  const nature = natureDuCoup(get(), ctx, cible);
  log.push(...preEncaisser(cible, lieu, blessures, e.coup, auteurId, nature, get().catalogue));
  const applique = appliquerLesCritiques({
    get, set, target: cible, compte: e.compte, plan: e.plan, log, ctx, auteur: e.auteur, avantLeCoup, roll: e.roll,
    apres: apresLeCritiqueDe({ get, set, auteur: e.auteur, cible, lieu, log, ctx, avantLeCoup }),
  });
  const perdues = Math.min(blessures, currentBefore);
  if (perdues > 0) jouerOuConfier(get, set, avantLeCoup, { genre: 'perte', cibleId: cible.id, perdues, types: nature.typesDesDegats ?? [] }, log);
  if (regimeDePorteur(cible, get().catalogue).clore) cloreLeCoup(get, cible, auteurId, currentBefore, log);
  return applique;
}

/** La perte `perte` hors d'un coup, puis ses Blessures critiques à sa Localisation, sans Déviation ; rend les Blessures
 *  perdues. #5173 c.7261759180 Q1 ; LDB 18 l.17, l.53 ; LDB 63 l.30 ; CRB 038 l.9. `avantLeCoup` : le porteur avant
 *  toute écriture de la source de la perte (`instantaneAvantLeCoup`, LDB 17 l.32). */
export function perdreDesBlessures(
  get: Get, set: SetFn, porteur: Combatant, perte: PerteHorsCoup, log: EntreeDuJournal[], avantLeCoup: Combatant,
): number {
  const { blessures, lieu } = perte;
  const cat = get().catalogue;
  const auteur = perte.auteur && perte.auteur !== porteur.id ? porteurParId(get(), perte.auteur) : undefined; // #5347
  const compte = sansLesCritiquesIgnores(
    critiquesDuCoup(porteur, { coupCritique: null, prise: true, current: porteur.wounds.current, touche: perte.emplacement !== undefined, relance: false, blessures, critiqueAZero: perte.critiqueAZero }, undefined, cat),
    0, () => ({ cible: porteur, lieu }), cat, // `jet` : un `jetImpair` exige un Coup critique, `coupCritique` est nul
  );
  retenirLesEffets(avantLeCoup, cat);
  const perdues = sousLeCoup(avantLeCoup, () => loseWounds(porteur, blessures, perte.auteur, log, perte.mitigation, cat, undefined, perte.source, perte.types));
  appliquerLesCritiques({
    get, set, target: porteur, compte: { compte, lieu, coupCritique: false }, plan: compte.critiques.map(() => ({})), log, ctx: { source: perte.source?.entite, ...(auteur ? { attackerId: auteur.id, attackerKind: auteur.kind } : {}), ...(perte.types?.length ? { typesDesDegats: perte.types } : {}), ...(perte.emplacement ? { emplacement: perte.emplacement } : {}) },
    auteur, avantLeCoup, roll: 0, // `roll` : lu par la seule Déviation, qu'aucune décision ne porte
  });
  return perdues;
}

/** Le coup dévié, relu quand le dé de la pièce de `porteur` à `lieu` rend `usee` : les Blessures et la Blessure critique que
 *  ce Dégât de plus ajoute au compte du coup (`recompteurDuCoup`), Déviation comprise. Le compte part du porteur d'avant le
 *  coup et des Dégâts que son armure a pris depuis. LDB 63 l.30, l.32 ; ADE3 27 l.25 */
export function recompterLeCoupDevie(get: Get, set: SetFn, porteur: Combatant, lieu: HitLocation, { avantLeCoup, ctx }: CoupDevie, log: EntreeDuJournal[]): void {
  if (!ctx.coup || porteur.dead) return;
  const cat = get().catalogue;
  const auteur = ctx.attackerId === undefined ? undefined : garanti(porteurParId(get(), ctx.attackerId), porteur.id, 'auteur du coup dévié');
  const pris = (c: Combatant): number => (c.items ?? []).reduce((n, i) => n + (i.usure?.[lieu] ?? 0), 0);
  const usures = pris(porteur) - pris(avantLeCoup);
  const recompter = recompteurDuCoup(auteur, avantLeCoup, ctx.coup, cat);
  const [avant, apres] = [recompter(usures - 1, true), recompter(usures, true)];
  const blessures = apres.compte.blessures - avant.compte.blessures;
  retenirLesEffets(avantLeCoup, cat);
  sousLeCoup(avantLeCoup, () => loseWounds(porteur, blessures, auteur?.id ?? null, log, null, cat, undefined, undefined, natureDuCoup(get(), ctx, porteur).typesDesDegats));
  const critiques = [...apres.compte.critiques];
  for (const { origine } of avant.compte.critiques) critiques.splice(critiques.map((c) => c.origine).lastIndexOf(origine), 1);
  const [entree] = critiques;
  const loc = entree && estUnCoupCritique(entree.origine) ? apres.lieuDuDouble ?? apres.lieu : apres.lieu;
  const deviable = !!entree && regimeDePorteur(porteur, cat).fenetre && !!regleActive('combat-deviation-critique', cat) && deviatableArmourAt(porteur, loc, cat);
  if (deviable && tenuParUnHumain(get(), porteur.id)) {
    const critTwice = gardeDuCritique(auteur, armeDuCoup(ctx.coup), porteur, loc, cat);
    ouvrirLaSeverite(get, set, {
      mode: 'self', attackerId: auteur?.id ?? '', targetId: porteur.id, location: loc, origine: entree.origine, overkill: entree.overkill,
      ctx: { ...ctx, critTwice, severite: severiteDuCritique(auteur, ctx.coup, armeDuCoup(ctx.coup), entree.origine, loc, cat) },
    }, true, avantLeCoup);
    solderLeCoup(get, set, avantLeCoup, log);
    return;
  }
  const { coup } = ctx;
  appliquerLesCritiques({
    get, set, target: porteur, log, ctx, auteur, avantLeCoup, roll: (coup.mode === 'melee' ? coup.res.attackerRoll : coup.touche.mres.roll) ?? 0,
    compte: { ...apres, coupCritique: false, compte: { ...apres.compte, critiques, mortSubite: apres.compte.mortSubite && !avant.compte.mortSubite } },
    plan: critiques.map(() => (deviable ? { deviation: 'devier', auto: true } : {})),
    apres: apresLeCritiqueDe({ get, set, auteur, cible: porteur, lieu: loc, log, ctx: { weaponObj: coup.weapon, woundsDealt: blessures }, avantLeCoup }),
  });
}

/** La Blessure critique que `voulu` impose à `porteur` à `lieu`, nommée ou tirée à son tableau modifié, sauf si l'armure
 *  l'ignore. ADE II 04 l.343 ; AA 12 l.57 ; AA 10 l.397 */
export function imposerLeCritique(get: Get, set: SetFn, porteur: Combatant, lieu: HitLocation, { illusion, ...voulu }: CritiqueVoulu, log: EntreeDuJournal[]): void {
  const cat = get().catalogue;
  if (illusion) return ouvrirLaSeverite(get, set, { mode: 'self', attackerId: '', targetId: porteur.id, location: lieu, overkill: 0, origine: 'imposee', ctx: {}, illusion }, false, instantaneAvantLeCoup(porteur));
  if (critiqueIgnore({ origine: 'imposee', relance: false }, 0, porteur, lieu, cat)) ecarterLeCritique(porteur, lieu, log, cat);
  else applyCritAndFinalize(get, set, porteur, lieu, 0, 'imposee', log, voulu, undefined, instantaneAvantLeCoup(porteur));
}

/** La Blessure critique qu'une règle impose à `porteur` hors d'un coup, sans Déviation, à une Localisation imposée ou
 *  tirée (une jambe, un membre, ou toute la table), son tableau modifié de sa `severite` ; la séquence qu'elle ouvre hors
 *  combat et qu'aucun siège ne tient se joue d'office (`ouvrirAuSlotLibre`). CRB 037 l.45 ; DSLF 090 l.11,
 *  l.31 ; LDB 63 l.30 ; AA 12 l.57 */
export function subirUneBlessureCritique(
  get: Get, set: SetFn, porteur: Combatant, { lieu, severite, entree, sansFracture, illusoire }: Extract<GameOp, { op: 'blessureCritique' }>, log: EntreeDuJournal[], sort: SortDeLIllusion,
): void {
  if (porteur.dead) return;
  if (severite === 'prixDeLObjet') throw new Error(`Blessure critique de « ${porteur.label} » au prix d’un objet qu’aucune composition n’a figé (flowDeLActivite).`);
  const voulu: CritiqueVoulu = { ...(severite === undefined ? {} : { severite }), ...(entree === undefined ? {} : { entree }), ...(sansFracture && { sansFracture }), ...(illusoire ? { illusion: { ...illusoire, sort } } : {}) };
  ouvrirAuSlotLibre(get, set, () => (lieu === 'corps' || lieu === 'tete'
    ? imposerLeCritique(get, set, porteur, lieu, voulu, log)
    : pousserLaNouvelleLocalisation(get, set, porteur, 'localisationDeCritique', voulu, lieu === 'aleatoire' ? undefined : TABLES_DE_MEMBRE[lieu])));
}

/** LA TOUCHE SANS JET PROPRE ENCAISSÉE par `cible` (`ToucheSansJet`), par le pipeline du coup : les modificateurs de touche
 *  (`runHitModifiers`) quand elle a un auteur, le compte et le plan des Critiques, l'application, puis les effets de touche
 *  de l'arme (`onHit`) ; ignorée, sa seule ligne. Ré-entrante : `coup` est une donnée sérialisable, `decides` les Blessures
 *  critiques déjà tranchées, absent tant que la touche n'a pas passé les modificateurs. Seul un Personnage compte des
 *  Blessures critiques. Rend les lignes du journal, ou `null` quand une fenêtre de la cible a SUSPENDU la touche.
 *  LDB 85 l.98, l.278 ; CRB 025 l.25 ; LDB 13 l.161 ; AA 07 l.36, l.42 ; LDB 62 l.254 ; LDB 63 l.30 ; MDG 13 l.584 */
function encaisserLaToucheSansJet(get: Get, set: SetFn, coup: ToucheSansJet, decides: readonly DecisionDeCritique[] | undefined, cible: Combatant): EntreeDuJournal[] | null {
  const cat = get().catalogue;
  const lignes: EntreeDuJournal[] = [];
  const echange = coup.avantLeCoup;
  if (echange !== undefined && !get().critiquesSuspendus.some((c) => c.etapeId === echange)) return lignes; // LDB 17 l.32
  const avantLeCoup = echange !== undefined ? reprendreLeCritiqueSuspendu(get, set, echange) : coupDeLaPerte(cible) ?? instantaneAvantLeCoup(cible);
  if (cible.dead) return lignes;
  const auteur = coup.attackerId !== null && coup.attackerId !== cible.id ? porteurParId(get(), coup.attackerId) : undefined; // #5347
  const touche = coup.mode === 'melee'
    ? { hit: coup.res.hit, roll: coup.res.attackerRoll, arme: coup.weapon as Weapon | undefined, libelle: coup.weapon.label }
    : { hit: !!coup.touche.mres.hit, roll: coup.touche.mres.roll ?? 0, arme: undefined, libelle: coup.touche.spell.label };
  if (!coup.critiqueSansTouche) {
    const ne = coup.mode === 'melee' ? coup.res : coup.touche.mres.issue && coupDuProjectile(coup.touche, coup.touche.mres.issue);
    const juge = ne && jugerLaLocalisation(ne, auteur ?? cible, cible, cat);
    if (juge && rateSurLocalisationAbsente(juge)) return [coupApplique(juge)]; // EERC 030 l.39
  }
  if (!touche.hit) return lignes;
  const frappeur = decides || coup.attackerId === null ? undefined : porteurParId(get(), coup.attackerId);
  if (frappeur) {
    const { spell, mres } = coup.touche ?? {};
    const deMelee = coup.mode === 'melee' ? coup : undefined;
    const laSuite = (courant: AttackResult): Extract<SauvegardeSuite, { mode: 'sansJet' }> =>
      ({ mode: 'sansJet', sansJet: coup.mode === 'melee' ? { ...coup, res: courant } : coup });
    const res: AttackResult = coup.mode === 'melee' ? { ...coup.res, frappePassive: true } : coupDuProjectile(coup.touche, garanti(coup.touche.mres.issue, cible.id, 'issue du Projectile magique'));
    const apresModifiers = runHitModifiers({
      get, set, attacker: frappeur, target: cible, weapon: touche.arme, res, differe: false,
      attaque: coup.mode === 'projectile' ? 'magique' : coup.weapon.type,
      ...(spell ? { spell } : {}),
      ouvrirSauvegarde: (seuils, courant) => { pousserSauvegarde(set, cible.id, seuils, laSuite(courant)); },
      ouvrirAbsorption: (absorption, courant) => { pousserAbsorption(set, cible.id, absorption, laSuite(courant)); },
      ouvrirLeTestDAmorti: (op, courant) => { if (deMelee) pousserLeTestDAmorti(get, set, cible, op, { mode: 'sansJet', sansJet: { ...deMelee, res: courant } }); },
      ouvrirLeDestin: (courant) => {
        ouvrirLaFenetreDuDestin(get, set, { heroId: cible.id, source: 'avantLesDegats', touche: laSuite(courant), cause: { genre: 'coup', assaillantId: frappeur.id, ...(spell && mres ? { source: sourceDuLancer(frappeur.id, spell, mres.sl) } : {}) } });
      },
    });
    if (apresModifiers.suspendu) {
      if (echange !== undefined) suspendreLeCritique(set, echange, cible.id, avantLeCoup);
      return null;
    }
    const { res: finale, consequences } = apresModifiers;
    if (!toucheNonIgnoree(finale)) return [coupApplique(finale), ...consequences];
    lignes.push(...(finale.degatsTransferes ? [coupApplique(finale)] : []), ...consequences); // LDB 43 l.107
    coup = coup.mode === 'melee' ? { ...coup, res: finale }
      : { ...coup, touche: { ...coup.touche, mres: { ...coup.touche.mres, woundsLost: finale.woundsLost, damage: finale.damage, incidents: finale.incidents, degatsTransferes: finale.degatsTransferes }, amorti: finale.amorti } };
  }
  if (coup.critiqueSansTouche) {
    jouerFlowEntier(infligerLeCritiqueSansTouche(get, set, cible, coup.critiqueSansTouche, null, lignes, auteur, avantLeCoup));
    return lignes;
  }
  let recues: number;
  if (coup.mode === 'melee' && porteurDeCritique(cible) !== 'personnage') {
    recues = blessuresApresAbsorption(coup.res.woundsLost ?? 0, coup.res);
    loseWounds(cible, recues, coup.attackerId, lignes, null, cat, undefined, coup.source, typesDeLArme(coup.weapon, cat)); // LDB 62 l.254
  } else {
    // AA 07 l.25, l.32 ; LDB 18 l.53, l.55
    const aRelocaliser = coup.mode === 'melee' && !decides?.length && coup.res.critLocation === undefined
      && relanceLaLocalisation(cible, { coupCritique: causeDuCoupCritique(coup.res), prise: toucheAvecPrise(coup.res), current: cible.wounds.current }, undefined, cat);
    const sansJet: ToucheSansJet = aRelocaliser && coup.mode === 'melee' ? { ...coup, res: { ...coup.res, critLocation: 'aTirer' as const } } : coup;
    const planifie = planifierLesCritiques(get, set, { attacker: auteur, target: cible, coup: { mode: 'sansJet', sansJet }, decides: decides ?? [] });
    if (!planifie) {
      if (lignes.length) journaliser(get, set, lignes, 'information', { actorId: coup.attackerId ?? cible.id, targetId: cible.id });
      return null;
    }
    recues = planifie.compte.compte.blessures;
    const perdues = Math.min(recues, cible.wounds.current);
    if (perdues > 0) {
      lignes.push(entreeDeFait(cible, { genre: 'blessures', cible: cible.id, camp: campOf(cible), valeur: -perdues }, coup.source));
      if (!groupAdvantage(cat)) lignes.push(...perdreToutLElan(cible, 'degats', cat).map((e) => e.entree)); // LDB 14 l.219 ; CRB 037 l.17
    }
    encaisserLeCoup({
      get, set, auteur, cible, coup: { mode: 'sansJet', sansJet }, compte: planifie.compte, plan: planifie.plan, log: lignes, roll: touche.roll, arme: touche.arme, avantLeCoup,
      ctx: { ...(coup.attackerId !== null ? { attackerId: coup.attackerId } : {}), ...(auteur ? { attackerKind: auteur.kind } : {}), weapon: touche.libelle, coup: sansJet },
    });
    if (recues > 0) checkFocusInterruption(get, set, cible); // LDB 46 l.144 ; CRB 070 l.65
  }
  // L'arme à Dégâts « Spéciaux » pose son État à 0 Blessure. ADE II 08 l.243
  if (coup.mode === 'melee' && coup.onHit && auteur && !isOutOfAction(cible, cat)) {
    const { weapon, res: { location }, onHit: { jet, issue } } = coup;
    jouerOuConfier(get, set, avantLeCoup, { genre: 'toucheSansJet', attackerId: auteur.id, targetId: cible.id, weapon, location, jet, issue, blessures: recues }, lignes);
  }
  return lignes;
}

/** Porte à `cible` la touche `perte.touche`, sans jet propre, de Blessures `perte.blessures` : une attaque, comptée comme
 *  telle, Déviation et auteur compris. Rend les Blessures perdues à cet instant : aucune quand elle est suspendue. AA 07 l.36 ;
 *  LDB 13 l.161 ; LDB 63 l.30 */
export function porterUneTouche(
  get: Get, set: SetFn, cible: Combatant, { blessures, lieu, auteur, source }: PerteHorsCoup, { arme, degats, jet, onHit, dejaJugee }: NonNullable<PerteHorsCoup['touche']>, log: EntreeDuJournal[],
): number {
  const avant = cible.wounds.current;
  const frappeur = auteur === null ? undefined : porteurParId(get(), auteur);
  const res: AttackResult = {
    hit: true, attackerRoll: jet.roll, netSL: 0, critical: false, location: lieu, damage: degats, woundsLost: blessures,
    ...(jet.defautsIgnores ? { defautsIgnores: jet.defautsIgnores } : {}), ...(jet.tirDeFace ? { tirDeFace: true as const } : {}),
    ...(dejaJugee ? { sauvegarde: { sauve: false }, destin: { nie: false } } : {}),
    ...(blessures > 0 ? {} : { sansPrise: 'sans-degats' as const }), advantageTo: null, defenderDefeated: false,
    issue: { id: 'touche', attaquant: frappeur ? nomDe(frappeur) : dataLabel(arme.label), cible: nomDe(cible), forme: cible.bodyShape, mitigation: { pa: 'touches', be: 'deduit' } },
  };
  const coup: ToucheSansJet = {
    mode: 'melee', weapon: arme, res, attackerId: auteur, targetId: cible.id,
    ...(source ? { source } : {}), ...(onHit ? { onHit: { jet, ...onHit } } : {}),
  };
  log.push(...(encaisserLaToucheSansJet(get, set, coup, undefined, cible) ?? []));
  return Math.max(0, avant - cible.wounds.current);
}

/** Le coup du contexte `ctx`, porté sur le navire, frappe `marin`, exposé : rend les lignes du journal, aucune quand une
 *  fenêtre de Blessure critique du marin le suspend. MDG 13 l.584 */
export function frapperLeMarin(get: Get, set: SetFn, ctx: DeviationCtx, marin: Combatant): EntreeDuJournal[] {
  const coup = garanti(ctx.coup, marin.id, "coup qui porte le Critique d'Équipage");
  const attaquant = garanti(inBattleId(get().battle, ctx.attackerId), ctx.attackerId, "auteur du coup qui porte le Critique d'Équipage");
  return encaisserLaToucheSansJet(get, set, toucheDuMemeJet(get(), coup, attaquant, marin), undefined, marin) ?? [];
}

/**
 * UN COUP (#1508 T3b-4) = son application (`appliquerLaTouche`) PUIS son après-coup (`jouerLApresCoup`),
 * une seule fonction. Rend `MAIN_RENDUE` quand une fenêtre tient la main (sauvegarde, Déviation,
 * Maladresse, dé de casse, fenêtre de défense d'un maillon ou d'une gratuite de la suite) : c'est sa
 * reprise qui rejouera la suite, jamais l'appelant. L'appelant DÉCLARE ce qui suit le coup (`suite`) ;
 * il ne joue rien après l'appel qui dépende de l'issue.
 */
export function applyAttackResult(
  get: Get,
  set: SetFn,
  attacker: Combatant,
  target: Combatant,
  weapon: Weapon,
  res: AttackResult,
  { victime, ...coup }: ApplicationDuCoup,
): SignalDeSuite {
  if (victime && victime.id !== target.id) {
    const vise = res.echangeVise;
    return applyAttackResult(get, set, attacker, victime, weapon, res, vise?.defenderDetail ? { ...coup, suite: suiteSurLaVictime(attacker, target, weapon, vise, coup.suite) } : coup);
  }
  const avant = comptePorteursDeSuite(get());
  const avaitLElan = elanDe(target) > 0;
  // CRB 087 l.40
  if (bouclierQuiCompte({ weapons: [weapon] }, undefined, 'melee', get().catalogue)) attacker.bouclierAFrappe = weapon.uid;
  const finale = dansUnEvenement(() => appliquerLaTouche(get, set, attacker, target, weapon, res, coup), true);
  if (!finale) return MAIN_RENDUE;
  if (finale.opposant) journaliser(get, set, brulerAuCombat(get, set, target), 'information', { actorId: finale.opposant }); // EER 014 l.43
  const { suite } = coup;
  // CRB 021 l.522
  const queue: QueueDuCoup = { attackerId: attacker.id, targetId: target.id, weapon, res: finale, suite, depuis: APRES_COUP[0], ...(avaitLElan ? { elanAvantLaTouche: true } : {}) };
  // L'application a poussé une étape qui attend (Test, choix) : l'après-coup est SA suite (#4011).
  if (comptePorteursDeSuite(get()) > avant) {
    confierLaSuite(set, [{ verbe: 'apresCoup', queue }]);
    return MAIN_RENDUE;
  }
  return jouerLApresCoup(get, set, queue) ? MAIN_RENDUE : undefined;
}

/** Ce que le Test de défense de `target` contre `attacker` produit de lui-même, quoi qu'il advienne du coup : son Critique,
 *  et la nausée d'une Esquive ratée. LDB 13 l.183 ; LDB 20 l.194 ; CRB 036 l.72 */
function suitesDeLaDefense(get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult, critLog: EntreeDuJournal[]): void {
  const dd = res.defenderDetail;
  // LDB 13 l.183 ; LDB 62 l.278 ; CRB 036 l.72. `res.parryWeapon` n'est posé qu'en Parade (finishMelee).
  if (dd && (weapon.type === 'melee' || jeuDeCritique(false, get().catalogue) === 'crb') && dd.success && isDoubleRoll(dd.roll) && !isOutOfAction(attacker, get().catalogue) && res.parryWeapon) {
    acquerirLesEtapesDuCoup(get, set, attacker.id);
    const regime = hasBladeTrap(res.parryWeapon, get().catalogue);
    // CRB 086 l.270
    if (regime && weapon.type === 'melee' && porteUneLame(weapon) && (regime === 'opposeDeForce' || sizeGap(target.size, attacker.size, get().catalogue) >= 0)) {
      const pbt: PendingBladeTrap = { defenderId: target.id, attackerId: attacker.id, weapon, parryWeaponUid: res.parryWeapon.uid!, defSL: dd.sl, roll: dd.roll };
      proposerLePiegeALame(get, set, pbt, target, attacker, res.parryWeapon);
    } else {
      critLog.push(entreeDeGeste({ id: target.id, nom: nomDe(target) }, { verbe: 'placerUnCritique', cible: { id: attacker.id, nom: nomDe(attacker) }, circonstance: 'enDefense' }));
      // L'instantané garde l'Avantage que l'échange laisse à l'attaquant. LDB 14 l.219 ; LDB 17 l.32
      const avant = instantaneAvantLeCoup(attacker);
      poserLElan(avant, avantageDuCoup('apresCoup', res, weapon, attacker, target, etatDAvantage(get().battle, attacker, target), false, get().catalogue).etat.attaquant);
      applyCoupCritiqueSec(get, set, attacker, dd.roll, 'double', { attackerId: target.id, weapon: res.parryWeapon?.label, weaponObj: res.parryWeapon }, critLog, target, avant);
    }
  }
  // LDB 20 l.194.
  const nausee = res.defenderDetail?.mode === 'esquive' && !res.defenderDetail.success ? symptomeALaCapacite(target, 'nausea', get().catalogue) : undefined;
  if (nausee) critLog.push(...poserLEtat(target, COND.sonne, 1, get().catalogue, { source: { entite: nausee } }));
}

/** L'APPLICATION du coup, sans son après-coup. Rend la touche FINALE, celle que les modificateurs de
 *  touche ont pu copier ; `null` quand elle a SUSPENDU (sauvegarde, Déviation) : la reprise ré-entre par
 *  `applyAttackResult`, qui joue alors l'après-coup. */
function appliquerLaTouche(
  get: Get,
  set: SetFn,
  attacker: Combatant,
  target: Combatant,
  weapon: Weapon,
  res: AttackResult,
  coup: ApplicationDuCoup,
): AttackResult | null {
  const { critiques: decides = [], suite } = coup;
  const { passe } = suite;
  const deferAttackerAdvantage = suite.deferAttackerAdvantage || suite.eperonnage; // EW 18 l.39
  const { damage: degatsDuTir } = res; // LDB 62 l.254 ; CRB 086 l.212 ; AA 08 l.93
  const vulnerable = auteursDeSaVulnerabilite(target, get().catalogue);
  leverParLaTrahison(get, set, attacker, target);
  // SEAM du télégraphe (#1143) : cette fonction est l'entonnoir UNIQUE de résolution d'une attaque —
  // toutes ses sorties écrivent la ligne de journal du geste, que le bandeau prend alors. Le réticule
  // d'intention de l'attaquant n'a donc plus lieu d'être ici, quel que soit le chemin qui a mené à l'application.
  clearActorAim(get, set, attacker.id);
  // La touche se tranche à sa Localisation finale, avant tout modificateur : EERC 030 l.39 ; LDB 18 l.53, l.55.
  if (toucheATrancher(res, target, get().catalogue)) {
    pousserLaNouvelleLocalisation(get, set, target, 'localisationDuCoup', { coupALocaliser: { mode: 'melee', weapon, res, suite, attackerId: attacker.id, targetId: target.id } });
    return null;
  }
  res = jugerLaLocalisation(res, attacker, target, get().catalogue);
  // Sauvegardes SYNCHRONES « après la touche » en registre ordonné (noyau/combat/hitModifiers) :
  // 5 réveil d'un dormeur → 8 Bouclier anti-flèches → 10 sauvegarde « 1d10 ≥ Indice », UNIQUE (traits
  // propres ET Trait octroyé par un Dôme, RNG) → 15 Test d'amorti → 20 Destin avant les Dégâts → 30 absorption d'un objet → 35 premier coup amorti → 40 Martyr → 50 mode de touche → 60 Blessures rendues.
  // Chaque modifier RE-TESTE l'état courant de `res` et le TRANSFORME — ordre encodé par `order`.
  // Un modifier ne suspend RIEN lui-même : il DÉCLARE (`ouvrirSauvegarde`, `ouvrirLeDestin`), c'est ICI que la
  // fenêtre s'ouvre et la résolution se suspend, AUCUNE mutation de la cible avant (ni Empoignade, ni mort-auto, ni
  // Critique), exactement comme la fenêtre de Déviation ci-dessous ; sa reprise RÉ-ENTRE ici avec la décision portée
  // par la touche (`res.sauvegarde`, `res.destin`). LDB 85 l.98, l.278 ; LDB 47 l.410 ; CRB 025 l.25. autoKill et
  // l'offre de Déviation Critique restent INLINE ci-dessous. Les modifiers posent leurs incidents dans `res.incidents`
  // (journalisés par `coupApplique` en fin de coup).
  const laSuite = (courant: AttackResult): Extract<SauvegardeSuite, { mode: 'melee' }> => ({
    mode: 'melee', attackerId: attacker.id, targetId: target.id, weapon, res: courant, suite,
  });
  const apresModifiers = runHitModifiers({
    get, set, attacker, target, weapon, res, differe: !!deferAttackerAdvantage,
    attaque: weapon.type === 'melee' ? 'melee' : 'distance',
    ouvrirSauvegarde: (seuils, courant) => { pousserSauvegarde(set, target.id, seuils, laSuite(courant)); },
    ouvrirAbsorption: (absorption, courant) => { pousserAbsorption(set, target.id, absorption, laSuite(courant)); },
    ouvrirLeTestDAmorti: (op, courant) => { pousserLeTestDAmorti(get, set, target, op, laSuite(courant)); },
    ouvrirLeDestin: (courant) => {
      ouvrirLaFenetreDuDestin(get, set, { heroId: target.id, source: 'avantLesDegats', touche: laSuite(courant), cause: { genre: 'coup', assaillantId: attacker.id } });
    },
  });
  res = apresModifiers.res;
  // Une fenêtre déclarée a ARRÊTÉ la chaîne : aucun modifier d'ordre supérieur n'a muté quoi que ce soit. La
  // résolution repart de sa reprise, qui rejouera la chaîne ENTIÈRE une fois la touche connue.
  if (apresModifiers.suspendu) return null;
  acquerirLesEtapesDuCoup(get, set, target.id);
  // LDB 14 l.159.
  res = coupAApplique(res, suite.grapple, target);
  // LDB 16 l.113 ; LDB 17 l.29
  if (res.hit && res.autoKill) {
    gacherLaVisee(get().battle, attacker, 'action', get().catalogue);
    attacker.pointage = undefined;
    // Engagé symétrique (LDB 13 l.174-175), jamais avec un objet INANIMÉ, ni par l'éperonnage (EW 18 l.39)
    if (weapon.type === 'melee' && !isInanimate(target) && !suite?.eperonnage) engage(attacker, target);
    if (!isInanimate(target)) markAttacked(attacker, target); // trace orientée du Round (LDB 85 l.383, `agressifEnvers`)
    const surpris = retirerLEtat(target, COND.surpris, 1, get().catalogue); // LDB 16 l.139 ; LDB 85 l.43
    const avantLeCoup = instantaneAvantLeCoup(target);
    const mort: Applique = [];
    marquerLeCoup(target, attacker, weapon);
    viderLesBlessures(target, attacker.id, mort, get().catalogue);
    finalizeHeroDeath(get, set, target, avantLeCoup, mort, attacker);
    delierLeHorsDeCombat(get, target);
    if (attacker.pos && target.pos) {
      set((s: Jeu) => avecLesCapsDuGeste(s, [[attacker, target], [target, attacker]]));
    }
    bus.emit(EVT.ANIM_ATTACK, { from: attacker.id, to: target.id, result: res, kind: 'melee', defense: 'aucune', weapon, parryWeapon: res.parryWeapon, creatureAttack: creatureAttackKind(weapon), coup: coupApplique(res) });
    const b = get().battle ? markActed(get, set) : null; // scellé AVANT la copie du journal (le déclencheur y pousse ses lignes)
    const log = [
      ev('attaque', coupSansDefense(attacker, target), attacker.id, target.id),
      ...evLines(surpris, 'information', target.id), ...evLines(mort, 'mort', target.id),
      ...evLines(encaisserLAire(get, set, passe, attacker, target, weapon, { ...res, damage: degatsDuTir }, suite.depense), 'tir', attacker.id, target.id),
      ...evLines(jouerLAgression(get, set, passe, attacker, target), 'etat', attacker.id),
    ];
    journaliserLeCoup(get, set, b, log, true);
    if (suite.secondeFrappe) gagnerParLesDeuxArmes(get, set, attacker, weapon, res, avantLeCoup);
    bus.emit(EVT.SCENE_DIRTY);
    checkBattleOver(get, set);
    return res; // application complète (mort-auto) — non suspendu côté cascade d'attaque
  }
  // LES BLESSURES CRITIQUES DU COUP : `planifierLesCritiques`.
  const suspendu: CoupAReprendre = { mode: 'melee', weapon, res, suite };
  const planifie = planifierLesCritiques(get, set, {
    attacker, target, coup: suspendu, decides,
  });
  if (!planifie) {
    // La reprise porte la touche déjà passée par les modificateurs : leurs lignes ne se redisent pas.
    journaliser(get, set, apresModifiers.consequences, 'information', { actorId: attacker.id, targetId: target.id });
    return null;
  }
  const { plan, compte: coupCompte } = planifie;
  const battle = get().battle;
  // LDB 10 l.1037 ; LDB 85 l.71 : la frappe passive se joue sur le Test de défense, pas sur un Test d'Action.
  const declare = suite.enchainement;
  if ((declare?.mode === 'defenseVisee' ? declare.queue.suite.enchainement : declare)?.mode !== 'apresCoup') {
    gacherLaVisee(get().battle, attacker, 'action', get().catalogue); // LDB 14 l.61 ; CRB 036 l.175
    attacker.pointage = undefined;
    if (attacker.nextActionPenalty) attacker.nextActionPenalty = undefined; // pénalité de Maladresse consommée par ce Test
  }

  // Engagé symétrique sur toute attaque de mêlée (LDB 13 l.169-171), jamais avec un objet INANIMÉ, ni par l'éperonnage (EW 18 l.39)
  if (weapon.type === 'melee' && !isInanimate(target) && !suite?.eperonnage) engage(attacker, target);
  if (!isInanimate(target)) markAttacked(attacker, target); // trace orientée du Round (LDB 85 l.383, `agressifEnvers`) — tir compris
  // LDB 16 l.139 ; LDB 85 l.43. La passe qui achève la tentative, première ou reprise, avant l'instantané.
  const critLog: EntreeDuJournal[] = retirerLEtat(target, COND.surpris, 1, get().catalogue);
  const avantLeCoup = instantaneAvantLeCoup(target); // LDB 17 l.32 — avant Renversement, Empoignade et Blessures
  const suspendreSesEtapes = releverLesEtapesDuCoup(get, set, target.id, avantLeCoup);
  // Avantage de l'attaquant (LDB 13 l.123, étape « 1 : Lancer pour Toucher ») — crédité AVANT le bloc
  // Critique (LDB 13 l.177, après les étapes 2 et 3) : un déclencheur `onCrit` lit ainsi la MÊME réserve
  // que `onHit`, et l'offre à X Avantages qu'il pose (Taillade, AA 08 l.87) est abordable comme le store
  // l'entend à l'application (`spendableAdvantage` reste l'unique source des deux verdicts).
  const opposant = opposantDuCoup(get(), target, res);
  retenirLesEffets(avantLeCoup, get().catalogue);
  critLog.push(...faitsDuRenversement(jouerLAvantageDuCoup(get, set, 'touche', attacker, target, weapon, res, !!deferAttackerAdvantage, avantLeCoup), [attacker, opposant]));
  // LDB 14 l.159 — pose APRÈS `engage`.
  if (res.sansPrise === 'empoignade') {
    applyOps(target, reglesDEmpoignade(get().catalogue).init, { idNeuf: get().forgerUnId, caster: attacker, auteurId: attacker.id, source: GRAPPLE_SOURCE, catalogue: get().catalogue });
  }
  // `res` prend ensuite le compte de l'application ; le coup du contexte garde celui du jet (`recompterLeCoupDevie`).
  const ctxCrit: ApplicationDesCritiques['ctx'] = {
    attackerId: attacker.id, attackerKind: attacker.kind, weapon: weapon?.label, coup: { ...suspendu, res: { ...res } },
  };
  const { compte, lieu, lieuDuDouble, coupCritique } = coupCompte;
  const { relance, blessures } = compte;
  // CRB 038 l.51-53 ; EDOC 12 l.102
  if (lieuDuDouble && localisationsAbsentes(target, get().catalogue).has(lieuDuDouble)) {
    critLog.push(entreeDeSansObjet(nomDe(target), { motif: 'critiqueEcartee', cause: 'localisationAbsente', localisation: lieuDuDouble, ...(target.bodyShape ? { forme: target.bodyShape } : {}) }));
  }
  if (res.hit && (blessures || compte.critiques.length || compte.mortSubite || coupCritique || plaieSurDegats(target, lieu, res))) {
    // LDB 13 l.161, l.183 ; LDB 18 l.53, l.55 ; AA 07 l.25 ; AA 10 l.105, l.114 ; MDG 13 l.656 ; MDG 12 l.234.
    if (relance) res.location = lieu;
    res.woundsLost = blessures;
    const { lancerDuTableau, infligees } = encaisserLeCoup({
      get, set, auteur: attacker, cible: target, coup: suspendu, compte: coupCompte, plan, log: critLog, ctx: ctxCrit, roll: res.attackerRoll, arme: weapon, avantLeCoup,
    });
    res.critiques = infligees;
    if (lancerDuTableau != null) res.lancerDuTableau = lancerDuTableau;
  }
  solderLeCoup(get, set, avantLeCoup, critLog);
  // LDB 14 l.3 ; LDB 13 l.183 ; CRB 036 l.72-74
  // (Pas de garde `deviation` : une 1ʳᵉ entrée qui SUSPEND (déviation) fait son early-return AVANT ce
  // bloc — la reprise « Dévier »/« Subir » l'exécute donc UNE seule fois.)
  if (res.defenderDetail && (weapon.type === 'melee' || jeuDeCritique(false, get().catalogue) === 'crb')) {
    const ad = res.attackerDetail;
    // (a) Attaquant : Critique au jet mais échange PERDU (pas de touche) → le défenseur subit un Critique sec.
    if (ad && ad.success && isDoubleRoll(ad.roll) && !res.retenu && !weapon.sansCritique && !res.hit && !rateSurLocalisationAbsente(res) && !isOutOfAction(target, get().catalogue)) {
      critLog.push(entreeDeGeste({ id: attacker.id, nom: nomDe(attacker) }, { verbe: 'placerUnCritique', cible: { id: target.id, nom: nomDe(target) }, circonstance: 'malgreLaDefaite' }));
      applyCoupCritiqueSec(get, set, target, ad.roll, 'double', { attackerId: attacker.id, weapon: weapon?.label, weaponObj: weapon }, critLog, attacker, avantLeCoup);
    }
  }
  suitesDeLaDefense(get, set, attacker, target, weapon, res, critLog);
  // LDB 62 l.307.
  const cat = get().catalogue;
  const taille = entamerLArmure(res, weapon, attacker, target, lieu, cat);
  if (taille) {
    ouvrirLUsure(get, set, target, taille, { avantLeCoup });
    critLog.push(entreeDeFait(target, taille));
  }
  const objetDuCoup = suite.volee ? undefined : objetSourceDeLArme(attacker, weapon);
  // Un projectile de volée naît du tir : il ne charge, ne décharge ni ne consomme rien. ADE II 04 l.287
  const { firedAmmo, ciblesPayees }: DepenseDuTir = weapon.type !== 'distance' || suite.volee ? {} : suite.depense ?? servirLeTir(get, set, attacker, weapon, critLog, { cible: target, res });
  // LDB 62 l.335 ; CRB 086 l.296
  if (res.hit && res.woundsLost && entreeDe('regles', 'rechargement', cat)?.rechargeParTestEtendu) {
    for (const w of target.weapons ?? []) if (reloadProgressOf(target, w) > 0) setReloadProgress(target, w, 0);
    if ((target.mannedPoste?.reloadProgress ?? 0) > 0) setReloadProgress(target, undefined, 0, target.mannedPoste);
  }
  // LDB 62 l.335 ; LDB 09 l.308 ; LDB 43 l.97 ; CRB 070 l.65 ; CRB 067 l.296. Valeur maison, MyEdO/game#3549
  if (res.hit && res.woundsLost) target.traitement = undefined;
  const apres = jouerLAvantageDuCoup(get, set, 'apresCoup', attacker, target, weapon, res, !!deferAttackerAdvantage, avantLeCoup);
  critLog.push(...faitsDuRenversement(apres, [attacker, opposant]));
  const kind = weapon.type === 'distance' ? 'distance' : 'melee';
  const defense = weapon.type === 'distance' || isInanimate(target) ? 'aucune' : bestDefenseMode(target, cat);
  // Orientation : l'attaquant se tourne vers la cible, le défenseur vers l'attaquant (frappe offensive) ; la monture du tireur
  // se tourne si le tir le demande. AA 09 l.40
  if (attacker.pos && target.pos) {
    const enCours = get().battle;
    const tournee = kind === 'distance' && enCours && horsDuTirEnSelle(get(), enCours, attacker, target, weapon, get().catalogue) ? mountOf(enCours, attacker) : undefined;
    set((s: Jeu) => avecLesCapsDuGeste(s, [...(tournee ? [[tournee, target] as const] : []), [attacker, target], [target, attacker]]));
  }
  // `weapon`/`parryWeapon` voyagent dans l'événement : le geste est celui de l'arme EMPLOYÉE
  // (2e frappe de dague gauche, tentacule…) et la parade de l'arme QUI A PARÉ (main-gauche,
  // bouclier) — pas ceux de l'arme principale.
  const entree = coupDApresLElan(coupApplique(res), !res.hit, apres.faits, opposant);
  bus.emit(EVT.ANIM_ATTACK, { from: attacker.id, to: target.id, result: res, kind, defense, weapon, parryWeapon: res.parryWeapon, creatureAttack: creatureAttackKind(weapon), coup: entree });
  const evKind: CombatEventKind = weapon.type === 'distance' ? 'tir' : 'attaque';
  const log = [ev(evKind, entree, attacker.id, target.id), ...evLines(apresModifiers.consequences, 'information', attacker.id, target.id)];
  const maladroit = !hasActiveFlag(attacker, 'maladresseIgnoree') && attackerFumbled(res, weapon, attacker, cat);
  const incident = incidentDuCoup(get(), attacker, target, weapon, res);
  const issues = issuesDuCoup(attacker, opposant, weapon, res, cat);
  // LDB 14 l.34, l.142-151 ; CRB 036 l.102 ; DPG 34 l.91 ; #4330
  if (isThrownWeapon(weapon, cat) && !(res.hit && weapon.revientEnMain) && attacker.pos && target.pos) {
    const chute: Applique = [];
    const lancee = laisserTomber(attacker, weapon, get().forgerUnId, chute, cat);
    log.push(...evLines(chute, 'etat', attacker.id));
    // LRCC 23 l.69 : lancer l'arme conjurée met fin à son Sort, rien ne tombe (`refusDePoser`, objetsAuSol).
    const sort = lancee?.conjured ? attacker.activeEffects?.find((e) => e.conjuredSet?.itemUid === lancee.uid)?.spell : undefined;
    for (const entree of sort ? leverLeSort(get, set, battle ? battle.combatants : [attacker], sort, false) : [])
      log.push(...evLines([entree], 'sort', (entree.sorte === 'fait' && entree.fait.cible) || attacker.id));
    const objet = lancee && !lancee.conjured && !itemCapability(lancee, 'detruitAuLancer') ? lancee : undefined;
    if (res.hit) { if (objet) lacherAuSol(get, set, objet, target.pos); } else if (!incident) {
      ouvrirLaDispersion(set, {
        depuis: attacker.pos, vers: target.pos, distance: DISTANCE_DE_DISPERSION, unite: 'm',
        plafondM: demiDistance(attacker.pos, target.pos, echelleDe(get().scene)),
        chute: { genre: 'armeLancee', attaquantId: attacker.id, cibleId: target.id, arme: weapon, ...(objet ? { objet } : {}) },
      }, cat);
    }
  }
  // Les lignes des flux que le coup a déclenchés (Test d'un Critique, ses États) suivent la ligne qui les porte (#4911).
  log.push(...evLines(critLog, 'critique', attacker.id, target.id), ...drainPendingLog(get, set));
  // Nerveux, bruits forts : LDB 85 l.249 ; #4345
  if (weapon.type === 'distance' && armeAPoudre(weapon, cat) && !estATirer(incident)) effrayerDuBruit(get, set, attacker, (entree, id) => log.push(ev('etat', entree, id)));
  // Effets DÉCLENCHÉS « à la touche » authorés (donnée éditable) : Traits de l'attaquant (Toile, Venin…),
  // Atouts de l'arme (Assommante, Immobilisante…) et Enchantements actifs — agrégés et appliqués par UN
  // dispatcher générique (noyau/triggeredEffects). `location` (Assommante Tête) et `woundsDealt` (Venin
  // sur PB) alimentent les Conditions Flow de gating.
  const auJournal = (id: string) => (entree: EntreeDuJournal): void => { log.push(ev('etat', entree, id)); };
  const porte: CoupPorte = { attackerId: attacker.id, targetId: target.id, weapon, res };
  if (!res.hit || !confierAuCoup(get, set, avantLeCoup, { genre: 'touche', coup: porte })) for (const l of emettreLaTouche(get, set, porte, attacker, target)) log.push(ev('etat', l.entree, l.de));
  garderLesBlessures(target, attacker, res.woundsLost ?? 0, get().catalogue);
  log.push(...evLines(encaisserLAire(get, set, passe, attacker, target, weapon, { ...res, damage: degatsDuTir }, { ciblesPayees, firedAmmo }), 'tir', attacker.id, target.id));
  // Interruption de Focalisation (LDB 46 l.144) : Dégâts subis pendant qu'on focalise
  // → Test de la fiche `interruption-de-focalisation`.
  if (res.hit && res.woundsLost) checkFocusInterruption(get, set, target);
  // Salve (Aux Armes p.126) : un héros qui tire une arme à Salve gardant des tirs (chambered > 0) ne
  // consomme PAS son Action — il peut tirer encore ce tour (chaque tir suivant à −10 cumulatif).
  const salvoContinues = tireSesMunitions(attacker) && weapon.type === 'distance' && qualiteACapacite(weapon, 'salvo', cat) !== undefined && (loadRegister(attacker, weapon).chambered ?? 0) > 0
    && !refusDeLaPiece(battle?.combatants ?? [], weapon.uid, cat);
  // LDB 09 l.103-108, l.287 ; LDB 12 l.160
  const { joueLAction, leveSurEchec } = entreeDe('skills', res.defenderDetail?.competenceSubstituee?.id, cat)?.combatSubstitute ?? {};
  if (battle && joueLAction) {
    log.push(...evLines(jouerLInfluence(get, battle, opposant, joueLAction.id, [attacker], res.advantageTo === 'defenseur' ? 'gagne' : res.hit ? 'perdu' : 'statuQuo'), 'etat', opposant.id));
  } else if (res.hit && leveSurEchec) log.push(...evLines(leverLEffetDeLAction(get, opposant, leveSurEchec.id), 'peur', opposant.id));
  // Effet déclenché « après résolution de l'attaque » (touche OU raté) — dispatcher générique via le bus.
  // Point d'émission = fin de résolution d'attaque (LDB 14, Test de combat résolu). Inerte sans donnée.
  emitCombatEvent('onAttackResolved', { get, set, battle, self: attacker, weapon, res, ...(objetDuCoup ? { objet: objetDuCoup } : {}), ...(firedAmmo ? { munition: firedAmmo } : {}), sink: auJournal(target.id), triggerCtx: { victim: target, weapon, woundsDealt: res.woundsLost, issue: issues.attaquant, location: res.location, attackKind: creatureAttackKind(weapon), attackType: weapon.type } });
  // AA 12 l.30
  if (res.advantageTo === 'defenseur') emitCombatEvent('onAttaquePerdue', { get, set, battle, self: attacker, weapon, res, ...(objetDuCoup ? { objet: objetDuCoup } : {}), ...(firedAmmo ? { munition: firedAmmo } : {}), sink: auJournal(target.id), triggerCtx: { victim: target, weapon, woundsDealt: res.woundsLost, issue: issues.attaquant, location: res.location, attackKind: creatureAttackKind(weapon), attackType: weapon.type } });
  log.push(...evLines(jouerLAgression(get, set, passe, attacker, viseeDuCoup(battle, target, res)), 'etat', attacker.id));
  // Le visé réagit à l'attaque, touché ou non, l'attaquant en `victim`, les faits de son arme à plat. LDB 48 l.134
  emitCombatEvent('onAttacked', { get, set, battle, self: target, audience: [target], sink: auJournal(attacker.id), triggerCtx: { victim: attacker, woundsDealt: res.woundsLost, issue: issues.vise, location: res.location, ...faitsDeLArmeAdverse(weapon, get().catalogue), ...(suite.grapple ? { attackKind: 'empoignade' } : {}) } });
  // LDB 43 l.281
  for (const id of new Set(vulnerable.length ? [attacker.id, ...vulnerable] : [])) {
    const delinquant = inBattleId(battle, id ?? undefined);
    if (delinquant) enfilerAuJournal(get, set, jouerLeDelit(get, set, delinquant), delinquant.id);
  }
  // Une passe d'armes porte deux Tests : l'attaque de l'ATTAQUANT et la défense du DÉFENSEUR, chacun jouant sa propre
  // issue. Cadence-aware (`set` → héros : le FM de palier 2 en cascade ; PNJ inline). MSRC 16 l.152 ; LDB 17 l.81
  const { attackerDetail: attaque } = echangeDevie(res) ?? res;
  if (attaque) log.push(...evLines(jouerLIssueDuTest(get, attacker, { issue: issueDeTest(hasActiveFlag(attacker, 'maladresseIgnoree') ? ECHEC_SANS_JET : attaque, { gagne: attaque.success, net: attaque.sl, maladroit }, cat), de: attaque.roll, jet: { porteur: attacker.id, teste: attackTestOf(attacker, weapon, weapon.type, { cat }) }, set }), 'etat', attacker.id));
  log.push(...evLines(issueDeLaDefense(get, set, opposant, res), 'etat', opposant.id));
  // Lignes différées par un hook profond déclenché depuis le premier drain → foldées dans le MÊME `log` réécrit,
  // avant que ce `set` ne le clobbere.
  log.push(...drainPendingLog(get, set));
  suspendreSesEtapes();
  journaliserLeCoup(get, set, battle, log, !salvoContinues);
  if (suite.secondeFrappe) gagnerParLesDeuxArmes(get, set, attacker, weapon, res, avantLeCoup);
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  return res; // non suspendu : application complète terminée
}

/** PILONNAGE INDIRECT de la case `centre` par la pièce de `attacker`, le jet `res` porté contre `repere`, l'ennemi le plus
 *  proche de l'impact : l'aire touche sans touche directe ni Critique, le tir se dépense, et sa Maladresse se joue en
 *  après-coup. Une bombe larguée à côté explose où elle se disperse, sauf Incident de Tir. AA 10 l.169, l.171 ; LDB 62 l.254 ;
 *  LDB 14 l.19 ; DPG 27 l.115-117 */
export function pilonner(get: Get, set: SetFn, passe: LaissezPasser, attacker: Combatant, repere: Combatant, weapon: Weapon, res: AttackResult, centre: Pt): void {
  const cat = get().catalogue;
  const lignes: EntreeDuJournal[] = [];
  const touche = res.hit && res.damage != null;
  const souffle: SouffleAuPoint = {
    passe, attaquantId: attacker.id, arme: structuredClone(weapon), degats: res.damage ?? degatsAuDR(attacker, weapon, res.attackerRoll, 0, cat), // #2097
    jet: jetPourToucherDe(res), issue: issuesDuCoup(attacker, repere, weapon, res, cat).attaquant, lieu: res.location ?? 'corps', distanceTiles: distanceDeCombat(get().scene, attacker, repere, cat), ...(touche ? { margin: res.netSL } : {}),
  };
  const incident = incidentDuCoup(get(), attacker, repere, weapon, res);
  if (touche) lignes.push(...exploser(get, set, attacker, souffle, centre));
  servirLeTir(get, set, attacker, weapon, lignes, { cible: repere, res });
  set({ battle: { ...markActed(get, set), action: null, preview: null, log: prolonger(get(), get().battle!.log, evLines(lignes, 'tir', attacker.id)) } });
  if (armeAPoudre(weapon, cat) && !estATirer(incident)) effrayerDuBruit(get, set, attacker, (entree, id) => journaliser(get, set, [entree], 'etat', { actorId: id }));
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  if (touche) rebondir(get, set, attacker, souffle, centre);
  else if (seLargue(weapon, cat) && !incident) disperserLeSouffle(set, attacker, souffle, centre, cat);
  jouerFlowEntier(jouerLApresCoup(get, set, { attackerId: attacker.id, targetId: repere.id, weapon, res, suite: { passe, enchainement: { mode: 'aucun' } }, depuis: APRES_COUP[0] }) ? MAIN_RENDUE : undefined);
}

/**
 * L'APRÈS-COUP d'un coup appliqué (#1508 T3b-4) — ÉCRITURE UNIQUE, jouée par le coup lui-même et par
 * TOUTE reprise d'une fenêtre ouverte par un de ses temps (dé de casse d'arme, Maladresse du défenseur).
 * Les temps (`APRES_COUP`) se jouent dans l'ordre à partir de `q.depuis` ; un temps qui ouvre une fenêtre
 * lui confie la queue au temps SUIVANT (le curseur) et rend `true`. Le temps `suite` est le dernier : ce
 * qu'il ouvre (fenêtre de défense du maillon suivant) porte sa PROPRE reprise (`PendingDefense.suite`),
 * et sa suspension remonte de même.
 * Les combattants se lisent dans tout l'univers de jeu (`porteurParId`) : hors bataille (série d'attaques subies,
 * `serieSubie`), les Maladresses se jouent (LDB 14 l.13, l.19) et la réaction n'a pas lieu (#3892, P3).
 */
export function jouerLApresCoup(get: Get, set: SetFn, queue: QueueDuCoup): boolean {
  const s = get();
  const { elanAvantLaTouche, ...q } = queue;
  const attacker = porteurParId(s, q.attackerId);
  const target = porteurParId(s, q.targetId);
  if (!attacker || !target) {
    journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(q.weapon.label) }, 'cible')], 'information');
    return false;
  }
  // Le Destin d'un des deux camps tient encore le coup : l'après-coup attend son choix ; évité par sa cible, il est celui d'une touche manquée. LDB 17 l.32
  if (confierALaFenetre(get, set, (p) => estLeCoupDe(queue, p.heroId, auteurDeLaCause(p.cause)), { genre: 'apresCoup', queue })) return true;
  if (q.evitePar?.includes(target.id) && q.res.hit) q.res = { ...toucheSauvee(q.res), hit: false, cleave: undefined, sansPrise: 'destin', advantageTo: null };
  if (q.depuis === APRES_COUP[0] && q.weapon.type === 'melee' && q.res.hit && q.res.parryWeapon && q.res.defenderDetail?.success) {
    // CRB 021 l.522
    const lignes: EntreeDuJournal[] = [];
    emitCombatEvent('onToucheMalgreLaDefense', { get, set, battle: s.battle, self: target, audience: [target], sink: (e) => lignes.push(e), triggerCtx: { victim: attacker, elanEnJeu: !!elanAvantLaTouche } });
    journaliser(get, set, lignes, 'etat', { actorId: target.id });
  }
  for (let i = APRES_COUP.indexOf(q.depuis); i < APRES_COUP.length; i++) {
    const suivant = apresLeTemps({ ...q, depuis: APRES_COUP[i] });
    switch (APRES_COUP[i]) {
      case 'oupsAttaquant':
        if (maladresseDeLAttaquant(get, set, attacker, target, q.weapon, q.res, suivant)) return true;
        break;
      case 'oupsDefenseur':
        if (q.suite.enchainement?.mode === 'defenseVisee') return jouerLaDefenseVisee(get, set, attacker, q, q.suite.enchainement.queue);
        if (maladresseDuDefenseur(get, set, target, q.res, suivant)) return true;
        break;
      case 'reaction': {
        if (!s.battle) break;
        // LDB 40 l.25-31 ; LDB 41 l.76
        const coup: CoupRetenu = { mode: 'reaction', queue: { ...q, depuis: 'reaction' } };
        const passe = frappePassiveChoisie(get, attacker, target, q)
          ? franchirLaPorte(get, set, target, [agressionDe(attacker)], coup) : sansChoix('frappePassive');
        if (passe === 'attend' || passe === 'perdu') return coupNonParti(get, set, target, coup, passe) === MAIN_RENDUE;
        if (riposteDeclaree(get, attacker, target, q)) return jouerLaFrappePassive(get, set, passe, attacker, target, q, suivant, { id: 'riposte' });
        switch (reactionDuDefenseurAuBouclier(get, set, attacker, target, q)) {
          case 'degats': return jouerLaFrappePassive(get, set, passe, attacker, target, q, suivant, { id: 'reactionDeBouclier' });
          case MAIN_RENDUE:
            confierLaSuite(set, [{ verbe: 'apresCoup', queue: { ...q, depuis: 'reaction' } }]);
            return true;
        }
        if (proposerLEcart(get, set, attacker, target, q, suivant)) return true;
        if (q.res.suiteDuMode && SUITES_DU_MODE[q.res.suiteDuMode](get, set, attacker, target, q, suivant)) return true;
        break;
      }
      case 'volee': {
        const issue = jouerLaVolee(get, set, attacker, target, q);
        if (issue !== undefined) return issue;
        break;
      }
      case 'suite': {
        const avant = comptePorteursDeSuite(get());
        const suspendu = jouerLaSuiteDuCoup(get, set, attacker, target, q);
        reconcilierLOffre(get, set, attacker);
        if (suspendu) {
          // Les gratuites « à la touche » et la seconde arme suivent l'enchaînement qui tient la main, sauf derrière la 2ᵉ
          // frappe de la machine, qui les porte (`premiere`). LDB 10 l.72
          const { passe, gratuitesALaTouche, dualMain } = q.suite;
          if (get().battle && gratuitesALaTouche && !dualMain) {
            confierLaSuite(set, [{ verbe: 'apresCoup', queue: { ...q, suite: { passe, gratuitesALaTouche, enchainement: { mode: 'aucun' } }, depuis: 'suite' } }]);
          }
          return true;
        }
        if ((coupEnCours(get()) || comptePorteursDeSuite(get()) > avant) && q.suite.gratuitesALaTouche && armeDeLAutreMain(get, attacker, target, q.weapon.uid)) {
          confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
          return true;
        }
        break;
      }
      case 'secondeArme':
        if (!q.suite.gratuitesALaTouche || get().pendingCleave?.attackerId === attacker.id) break;
        if (offrirLaSecondeArme(get, set, attacker, target, q.weapon, (q.res.sauvegarde?.sauve ? toucheSauvee(q.res) : q.res).hit)) return true;
        break;
    }
  }
  return false;
}

/** La défense de la cible visée du tir `q`, porté sur un autre, `visee` son échange (`suiteSurLaVictime`) : ce que son Test
 *  produit, l'Avantage qu'elle lui vaut, puis les temps de défense de l'après-coup ; ceux du coup, à partir de `volee`, les
 *  suivent. LDB 14 l.19, l.116 ; CRB 036 l.72 ; CRB 021 l.616 ; AA 13 l.84 */
function jouerLaDefenseVisee(get: Get, set: SetFn, attacker: Combatant, q: QueueDuCoup, visee: QueueDuCoup): boolean {
  const { enchainement, ...deLaDefense } = visee.suite;
  const { enchainement: _range, ...suite } = q.suite;
  const reste: QueueDuCoup = { ...q, suite: { ...suite, ...(enchainement ? { enchainement } : {}) }, depuis: 'volee' };
  const queue: QueueDuCoup = { ...visee, suite: { ...deLaDefense, enchainement: { mode: 'apresCoup', queue: reste } } };
  const cible = garanti(porteurParId(get(), visee.targetId), visee.targetId, 'cible visée');
  const avant = comptePorteursDeSuite(get());
  dansUnEvenement(() => {
    const lignes: EntreeDuJournal[] = [];
    suitesDeLaDefense(get, set, attacker, cible, visee.weapon, visee.res, lignes);
    const elan = avantageDuCoup('apresCoup', visee.res, visee.weapon, attacker, cible, etatDAvantage(get().battle, attacker, cible), false, get().catalogue);
    const faits = elan.faits.filter((f) => f.cible === cible.id);
    appliquerLAvantage(get, faits, [cible]);
    if (elan.aGagne) cible.gainedAdvThisRound = true;
    lignes.push(...faits.map((f) => entreeDeFait(cible, f)), ...issueDeLaDefense(get, set, cible, visee.res));
    journaliser(get, set, lignes, 'critique', { actorId: attacker.id, targetId: cible.id, extra: drainPendingLog(get, set) });
  }, true);
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  if (comptePorteursDeSuite(get()) > avant) {
    confierLaSuite(set, [{ verbe: 'apresCoup', queue }]);
    return true;
  }
  return jouerLApresCoup(get, set, queue);
}

/**
 * LE TEMPS `volee` de l'après-coup : le tir d'une arme à volée ouvre le dé du nombre de ses projectiles, dont il est le
 * premier ; chacun des suivants est un coup entier, dont l'enchaînement rejoue ce temps. Le tireur tenu par un siège
 * humain désigne la cible de chacun quand il a le choix ; à défaut la principale, sinon la plus proche d'elle, celles que
 * son dieu protège (`enfreint`) après les autres. La machine n'en détourne aucun sur une cible protégée.
 * `undefined` quand il n'y a rien à jouer ; sinon, comme `jouerLApresCoup`. ADE II 04 l.287 ; LDB 40 l.25-31
 */
function jouerLaVolee(get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup): boolean | undefined {
  const cat = get().catalogue;
  const volee = q.weapon.type === 'distance' && get().battle && !isOutOfAction(attacker, cat) ? qualiteACapacite(q.weapon, 'volee', cat)?.qualite.caps?.volee : undefined;
  if (!volee) return undefined;
  const reprise: QueueDuCoup = { ...q, depuis: 'volee' };
  if (!q.suite.volee) {
    pushDie(set, {
      id: `nombreDeLaVolee-${attacker.id}`, kind: 'nombreDeLaVolee', label: tr('step.nombreDeLaVolee'), icon: 'action/attaquer',
      spec: structuredClone(volee.nombre), actorId: attacker.id, meta: { differeLaSuite: true, volee: reprise },
    }, revealPurpose('sequence', false));
    return true;
  }
  if (q.suite.volee.restantes <= 0) return undefined;
  const cibles = ciblesDeLaVolee(get, attacker, target, volee.rayonMeters).filter((c) => !q.suite.volee!.epargnees?.includes(c.id));
  if (!cibles.length) return undefined;
  const permise = cibles.find((c) => !enfreint(attacker, atteintsDuCoup(get, attacker, c, q.weapon).map(agressionDe), get().gameTime, cat));
  if (!tenuParUnHumain(get(), attacker.id)) {
    const visee = permise ?? cibles.find((c) => c.id === target.id);
    return visee && tirerDeLaVolee(get, set, attacker, visee, reprise);
  }
  if (cibles.length === 1) return tirerDeLaVolee(get, set, attacker, cibles[0], reprise);
  pushChoice(set, (index) => ({
    id: `cibleDeLaVolee-${attacker.id}-${index}`, kind: 'cibleDeLaVolee', actorId: attacker.id, icon: 'action/attaquer',
    label: tr('step.cibleDeLaVolee', { restantes: q.suite.volee!.restantes }),
    options: cibles.map((c) => ({ key: c.id, label: nomDe(c) })),
    defaultChoice: (permise ?? cibles[0]).id,
    meta: { differeLaSuite: true, volee: reprise },
  }));
  return true;
}

/** Résout sur `cible` le projectile suivant de la volée `q`, à l'arme du tir, sauf s'il attend un choix ou un Test
 *  (`franchirLaPorte`) ; les autres le suivent. ADE II 04 l.287 ; LDB 40 l.29-31 */
export function tirerDeLaVolee(get: Get, set: SetFn, attacker: Combatant, cible: Combatant, q: QueueDuCoup): boolean {
  const coup: CoupRetenu = { mode: 'volee', cibleId: cible.id, queue: q };
  const passe = franchirLaPorte(get, set, attacker, atteintsDuCoup(get, attacker, cible, q.weapon).map(agressionDe), coup, { enchaine: true });
  if (passe === 'attend' || passe === 'perdu') return coupNonParti(get, set, attacker, coup, passe) === MAIN_RENDUE;
  const suivants = voleeEntamee(q);
  const suite: SuiteDeCoup = { passe, volee: { restantes: 0 }, enchainement: { mode: 'apresCoup', queue: suivants } };
  const issue = porterLeCoup(get, set, { attaquant: attacker, cible, arme: q.weapon, suite, tirImmobile: q.suite.tirImmobile });
  return issue === null ? jouerLApresCoup(get, set, suivants) : issue === MAIN_RENDUE;
}

/** Ce que joue l'après-coup pour la conséquence que le mode de touche a déclarée (`AttackResult.suiteDuMode`) : `true`
 *  quand une étape attend, à qui la suite `suivant` est confiée. CRB 021 l.592 ; CRB 021 l.191, l.195 ; CRB 021 l.63 ;
 *  LDB 62 l.272-274 */
const SUITES_DU_MODE: Readonly<Record<SuiteDuMode, (get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup, suivant: QueueDuCoup) => boolean>> = {
  repousseAuBouclier: (get, set, attacker, target, _q, suivant) => {
    if (applyShieldReaction(get, set, attacker, target, 'repousser', bouclierPorte(attacker, get().catalogue), true) !== MAIN_RENDUE) return false;
    confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
    return true;
  },
  repoussePerturbante: (get, set, attacker, target, q, suivant) => {
    const recul = reculPerturbant(get(), attacker, target, Math.max(0, q.res.netSL), get().catalogue);
    if (!recul?.pushed) return false;
    const { attend } = poserLeRecul(get, set, target, recul, 'repousse');
    checkBattleOver(get, set);
    if (!attend) return false;
    confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
    return true;
  },
  desarmement: jouerLeDesarmement,
  battement: (get, set, attacker, target) => {
    const lignes: EntreeDuJournal[] = [];
    emitCombatEvent('onBattement', { get, set, battle: get().battle, self: attacker, audience: [attacker], sink: (e) => lignes.push(e), triggerCtx: { victim: target } });
    journaliser(get, set, lignes, 'etat', { actorId: attacker.id });
    return false;
  },
  coupBas: infligerLeCoupBas,
};

/** Le coup bas de `attacker` : `target` subit au corps la Blessure critique du mode (`subirLeCritiqueSec`). CRB 021 l.191 */
function infligerLeCoupBas(get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup, suivant: QueueDuCoup): boolean {
  if (target.dead) return false;
  const log: EntreeDuJournal[] = [];
  const suspendu = subirLeCritiqueSec(get, set, target, 'corps', 'imposee', 0, { attackerId: attacker.id, weapon: q.weapon.label, weaponObj: q.weapon }, log, attacker, instantaneAvantLeCoup(target), 'coupBas');
  if (!suspendu) return (cloreLaReprise(get, set, target, log, attacker.id), false);
  confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
  return true;
}

/** LA FRAPPE PASSIVE d'un défenseur, portée par son Test de défense gagné — appliquée comme toute touche
 *  (`applyAttackResult`), puis rend la main à l'après-coup du coup qui l'a provoquée (`suivant`). Rend
 *  `true` quand une fenêtre tient la main. LDB 10 l.1037 ; LDB 85 l.71 ; LDB 13 l.151 ; LDB 14 l.3 ;
 *  LDB 14 l.208-209 ; #1595 c.6234104573. */
function jouerLaFrappePassive(get: Get, set: SetFn, passe: LaissezPasser, attacker: Combatant, defenseur: Combatant, q: QueueDuCoup, suivant: QueueDuCoup, incident: IncidentDuCoup): boolean {
  const tenue = q.res.parryWeapon ?? armeDeMainPrincipale(defenseur, get().catalogue);
  const arme = effectiveWeapon(tenue, { ...ceQueLePorteurChange(defenseur, tenue, attacker, get().catalogue), cible: attacker }, get().catalogue);
  if (contreSurDefenseGagnee(defenseur, q.res.parryWeapon, get().catalogue)?.plafond != null) defenseur.ripostesThisRound = (defenseur.ripostesThisRound ?? 0) + 1;
  const frappe = toucheDuTestDeDefense(defenseur, attacker, arme, q.res.defenderDetail!, q.res.netSL, { catalogue: get().catalogue });
  const res: AttackResult = { ...frappe, advantageTo: null, incidents: [...(frappe.incidents ?? []), incident] };
  return applyAttackResult(get, set, defenseur, attacker, arme, res, { suite: { passe, enchainement: { mode: 'apresCoup', queue: suivant } } }) === MAIN_RENDUE;
}

/** Ce que perd la Focalisation de `spell` par `lanceur`, à la Maladresse comme à l'interruption : le dé de la perte s'ouvre
 *  à la porte, puis `appliquerLaPerte` ; sans réserve, l'Incantation Imparfaite Mineure seule. CRB 070 l.63, l.65 */
function perdreDeLaFocalisation(get: Get, set: SetFn, lanceur: Combatant, spell: SpellData, de: DiceSpec, composant: boolean): EntreeDuJournal[] {
  if (!lanceur.focus?.dr) return applyMiscast(get, set, lanceur, 'mineure', optionsDuContrecoup(lanceur, spell, 'focalisation', composant, get().catalogue));
  pushDie(set, {
    id: `perte-de-focalisation-${lanceur.id}`, kind: PERTE_DE_FOCALISATION_KIND, label: tr('step.perteDeFocalisation'), icon: 'navigation/des',
    spec: structuredClone(de), actorId: lanceur.id, meta: { sort: spell.id, composant, source: { kind: 'regle', id: 'focalisation-etendue' } },
  }, revealPurpose('sequence', false));
  return [];
}

/** Applique la perte tirée `step` : la réserve du lanceur baissée d'autant, au plus d'elle-même, et l'Incantation Imparfaite
 *  Mineure au modificateur des DR perdus. CRB 070 l.63 */
export function appliquerLaPerte(get: Get, set: SetFn, step: CascadeStep, tire: number): Applique {
  const cat = get().catalogue;
  const lanceur = garanti(actorIn(get(), step.actorId ?? ''), step.id, 'lanceur de la Focalisation');
  const sort = String(step.meta?.sort);
  const contrecoup = optionsDuContrecoup(lanceur, garanti(resolveSpell(sort, cat), sort, 'Sort focalisé'), 'focalisation', step.meta?.composant === true, cat);
  const perdus = Math.min(tire, lanceur.focus?.dr ?? 0);
  const reste = (lanceur.focus?.dr ?? 0) - perdus;
  lanceur.focus = reste > 0 ? { ...lanceur.focus!, dr: reste } : undefined;
  const modParDR = garanti(perteDeFocalisation(cat), step.id, 'perte de Focalisation').modParDR;
  return [
    { sorte: 'focalisation', lanceur: nomDe(lanceur), sort: { id: sort }, issue: { id: 'perdue', dr: perdus } },
    ...applyMiscast(get, set, lanceur, 'mineure', { ...contrecoup, mod: perdus * modParDR }),
  ];
}

/**
 * Conséquence PROCÉDURALE du Test `interruption-de-focalisation` RATÉ (op `interruptFocus`, hook `focusInterrupt`) :
 * le focaliseur perd sa réserve et le composant qu'elle porte, et subit une Incantation Imparfaite Mineure
 * (`optionsDuContrecoup`). LDB 46 l.111, l.144 ; LDB 49 l.5. L'Imparfaite garde son rendu propre (étape de cascade
 * `miscast` pour un héros / lignes pour un ennemi) : le Test est l'étape influençable visible,
 * l'Imparfaite est sa conséquence en aval. Les lignes partent dans la file
 * différée (`pendingLogQueue`), drainée par l'appelant qui réécrit `battle.log`. `sansContrecoup` : la réserve perdue seule
 * (CRB 070 l.59) ; sous une perte tirée (`perteDeFocalisation`), `perdreDeLaFocalisation` (CRB 070 l.65).
 */
export function applyFocusInterruption(get: Get, set: SetFn, focuser: Combatant, sansContrecoup?: true): void {
  if (!focuser.focus || focuser.focus.dr <= 0) return; // garde (la réserve a pu changer entre Test et conséquence)
  const { spell, dr, composant } = focuser.focus;
  const cat = get().catalogue;
  const sort = garanti(resolveSpell(spell, cat), spell, 'Sort focalisé');
  const perte = sansContrecoup ? undefined : perteDeFocalisation(cat);
  if (perte) {
    enfilerAuJournal(get, set, perdreDeLaFocalisation(get, set, focuser, sort, perte.de, !!composant), focuser.id);
    return;
  }
  const lines: EntreeDuJournal[] = [{ sorte: 'focalisation', lanceur: nomDe(focuser), sort: { id: spell }, issue: { id: 'perdue', dr } }];
  const contrecoup = optionsDuContrecoup(focuser, sort, 'focalisation', !!composant, cat);
  focuser.focus = undefined;
  if (!sansContrecoup) lines.push(...applyMiscast(get, set, focuser, 'mineure', { ...contrecoup, horsDuTest: true }));
  enfilerAuJournal(get, set, lines, focuser.id);
}

/**
 * Tir rapide de l'IA, `LDB 11 l.97-103`. Boucle reprenable (#997) : suite `enchainement: 'tirRapide'`
 * (patron `runCleaveChain`), `faits` = tireurs déjà passés. Nul ne tire sur qui son dieu protège (`enfreint`,
 * LDB 40 l.25-31). Rend `true` quand un tir tient la main.
 */
export function runPreemptShots(get: Get, set: SetFn, faits: string[] = []): boolean {
  const battle = get().battle;
  if (!battle || battle.over) return false;
  // LDB 17 l.29-32 ; #4860
  if (get().pendingFateSave) {
    set({ battle: { ...battle, tirsRapidesSuspendus: faits } });
    return true;
  }
  if (faits.length && checkBattleOver(get, set)) return false;
  const cat = get().catalogue;
  const niveauDuTirRapide = (c: Combatant) => garanti(tirRapideDe(c, cat), c.id, 'Tir rapide').level;
  const shooters = battle.combatants
    .filter((s) => !faits.includes(s.id) && aiDriven(get(), s) && canPreemptRanged(s, cat) && canTakeAction(s, cat) && !s.loseNextAction && !isOutOfAction(s, cat) && !!s.pos)
    .sort((a, b) => niveauDuTirRapide(b) - niveauDuTirRapide(a)); // LDB 11 l.103
  const scene = get().scene!;
  let vus = faits;
  for (const shooter of shooters) {
    const voit = makeLosMemo(scene, voileDuLieu(get(), shooter), cat).clear;
    vus = [...vus, shooter.id];
    // Cible à portée et en Ligne de Vue : LDB 13 l.114 ; le plus proche d'abord est un choix de code. La LdV se tranche ici (`cibleDegagee`, au
    // point visé `pointVise` que vise aussi `resolveAttack`) AVANT le gate : un candidat masqué ne consomme aucun Test.
    const t0 = battle.combatants
      .filter((f) => peutPrendrePourCible(shooter, f, cat) && !!f.pos && !refusDuDetourne(get, shooter, f))
      .map((f) => ({ f, weapon: firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, shooter, f, undefined, battle.combatants, undefined, undefined, get().catalogue) }))
      .filter((x) => x.weapon.type === 'distance' && inFiringBand(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, shooter, x.f, x.weapon, get().catalogue)
        && !horsDuTirEnSelle(get(), battle, shooter, x.f, x.weapon, cat) // AA 09 l.40
        && !motifDeSeparation(battle.combatants, shooter, x.f, cat, x.weapon.uid) && !refusDeLaPiece(battle.combatants, x.weapon.uid, cat))
      .sort((a, b) => distanceDeCombat(get().scene, shooter, a.f, get().catalogue) - distanceDeCombat(get().scene, shooter, b.f, get().catalogue))
      .find((x) => !enfreint(shooter, atteintsDuCoup(get, shooter, x.f, x.weapon).map(agressionDe), get().gameTime, cat) && cibleDegagee(scene, pointDeVueDe(shooter, shooter.pos!), x.f, voit, cat))?.f;
    if (!t0) continue;
    return jouerLeTirRapide(get, set, shooter, t0, vus);
  }
  ouvrirLeRound(get, set);
  return false;
}

/** Le Tir rapide de `tireur` sur `cible`, une fois franchis le Test que la cible exige avant un acte hostile (`etapeDeProtection`),
 *  puis son Test de main ; `franchis`, ceux qui le sont déjà ; `faits`, les tireurs déjà passés, lui compris. Rend `true` quand
 *  le tir, ou le suivant, tient la main. LDB 11 l.97-103 ; LDB 41 l.142 ; AA 07 l.117 ; TOS 28 l.13, l.190 */
function jouerLeTirRapide(get: Get, set: SetFn, tireur: Combatant, cible: Combatant, faits: string[], franchis: readonly ('protection' | 'main')[] = []): boolean {
  const tir = { mode: 'tirRapide', cibleId: cible.id, faits } as const;
  const garde: CoupRetenu = { ...tir, franchis: ['protection'] };
  const etape = franchis.includes('protection') ? undefined : etapeDeProtection(get, tireur, cible, { coupRetenu: garde });
  if (etape) {
    jouerAvantLeCoup(get, set, garde, () => etape);
    return true;
  }
  const weapon = firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, tireur, cible, undefined, get().battle!.combatants, undefined, undefined, get().catalogue);
  const passes = [...new Set(['protection' as const, ...franchis])];
  const coup: CoupRetenu = { ...tir, franchis: passes };
  const passe = franchirLaConscience(get, set, tireur, atteintsDuCoup(get, tireur, cible, weapon).map(agressionDe), { reprise: coup });
  if (passe === 'attend' || passe === 'perdu') return coupNonParti(get, set, tireur, coup, passe) === MAIN_RENDUE;
  const main = franchis.includes('main') ? null : attackHandGate(tireur, weapon.uid);
  if (main) {
    testerLaMain(get, set, tireur, main, { ...tir, franchis: [...passes, 'main'] });
    return true;
  }
  payerLeTirRapide(get, set, tireur);
  bus.emit(EVT.SCENE_DIRTY);
  const suite: SuiteDeCoup = { passe, enchainement: { mode: 'tirRapide', faits } };
  const issue = porterLeCoup(get, set, { attaquant: tireur, cible, arme: weapon, suite });
  return issue === null ? runPreemptShots(get, set, faits) : issue === MAIN_RENDUE;
}

/** La boucle des Tirs rapides que le Destin suspendait reprend à ses tireurs déjà passés (`runPreemptShots`), une fois
 *  le combat débloqué ; rend `true` quand elle reprend. LDB 11 l.97-103 ; LDB 17 l.29-32 */
function reprendreLesTirsRapides(get: Get, set: SetFn): boolean {
  const { tirsRapidesSuspendus: faits, ...battle } = get().battle!;
  if (!faits) return false;
  set({ battle });
  jouerFlowEntier(runPreemptShots(get, set, faits) ? MAIN_RENDUE : undefined);
  return true;
}

/**
 * OUVRE LES TOURS du Round, une fois les tirs d'interruption joués (`runPreemptShots`) : premier combattant
 * valide de l'ordre, son tour ouvert par `ouvrirLeTour`, puis la Psychologie de début de Round (LDB 21 l.9) et
 * l'IA.
 */
function ouvrirLeRound(get: Get, set: SetFn): void {
  let battle = get().battle;
  if (!battle || battle.over) return;
  let turn = 0;
  for (let i = 0; i < battle.order.length; i++) {
    const c = inBattleId(battle, battle.order[i]);
    if (c && !isOutOfAction(c, get().catalogue)) {
      turn = i;
      break;
    }
    sauterLeTour(get, set, battle.order[i]);
    oublierLeTour(get, set, battle.order[i]);
    battle = get().battle;
    if (!battle || battle.over) return;
  }
  if (!ouvrirLeTour(get, set, turn)) return;
  openRoundStartPsych(get, set);
  if (get().pendingCascade) return; // la cascade tient la main ; sa fermeture reprendra l'IA
  maybeRunEnemyTurn(get, set);
}

/** Rend à son cours le coup que le Test de `acteur` retenait : `passe`, il part ; sinon l'acteur y renonce, et ce qui
 *  suivait se poursuit ; rend la suspension de ce qu'il joue. LDB 41 l.142 ; AA 07 l.117 */
function rendreLeCoup(get: Get, set: SetFn, acteur: Combatant, coup: CoupRetenu, passe: boolean): SignalDeSuite {
  switch (coup.mode) {
    case 'declaration': {
      const { pa, title, icon, franchis } = coup;
      if (franchis) { if (passe) reprendreLeClic(get, acteur.id, () => void openAttackCascade(get, set, pa, title, icon, franchis)); }
      else if (passe) reprendreLeClic(get, acteur.id, () => poserLEtapeDAttaque(get, set, pa, title, icon));
      return undefined;
    }
    case 'deuxArmes': {
      const pa = garanti(get().pendingAttack, acteur.id, 'attaque des deux armes');
      set({ pendingAttack: { ...pa, ...(passe ? { secondeMainEprouvee: true } : { dualMode: false }) } });
      if (passe) reprendreLeClic(get, acteur.id, () => get().jetLancer('attaque'));
      return undefined;
    }
    case 'serie': {
      const cible = garanti(porteurParId(get(), garanti(get().serieSubie, 'serieSubie', 'série d’attaques subies').cibleId), acteur.id, 'cible de la série d’attaques subies');
      return passe ? attaqueDeLaSerie(get, set, acteur, cible, coup.franchis) : poursuivreLaSerie(get, set);
    }
    case 'tirRapide': {
      const cible = inBattleId(garanti(get().battle, acteur.id, 'combat du Tir rapide'), coup.cibleId);
      return (passe && cible ? jouerLeTirRapide(get, set, acteur, cible, coup.faits, coup.franchis) : runPreemptShots(get, set, coup.faits)) ? MAIN_RENDUE : undefined;
    }
    case 'secondeFrappe': {
      const off = acteur.weapons.find((w) => w.uid === coup.offWeaponUid);
      const cibles = passe && off && !isOutOfAction(acteur, get().catalogue) ? dualStrikeTargets(get, acteur, off) : [];
      return (off && cibles.length ? frapperDeLaSecondeParLaMachine(get, set, acteur, off, cibles, coup.jet, coup.premiere) : jouerLApresCoup(get, set, coup.premiere)) ? MAIN_RENDUE : undefined;
    }
    case 'volee': {
      const cible = inBattleId(garanti(get().battle, acteur.id, 'combat de la volée'), coup.cibleId);
      return (passe && cible ? tirerDeLaVolee(get, set, acteur, cible, coup.queue) : jouerLApresCoup(get, set, voleeEntamee(coup.queue, coup.cibleId))) ? MAIN_RENDUE : undefined;
    }
    case 'gratuite':
      return passe ? applyTalentFreeAttack(get, set, acteur, coup.op, coup.fa, coup) : undefined;
    case 'reaction':
      return jouerLApresCoup(get, set, passe ? coup.queue : apresLeTemps(coup.queue)) ? MAIN_RENDUE : undefined;
    case 'fuite':
      confierLaSuite(set, [{ verbe: 'jouerLaFuite', moverId: coup.fuyardId, foeId: acteur.id, issue: passe ? 'frapper' : 'laisser' }]);
      return undefined;
    case 'saisie': {
      const porteur = garanti(porteurParId(get(), coup.porteurId), coup.porteurId, 'désarmé');
      journaliser(get, set, passe ? saisirEnLAir(get, set, acteur, porteur, coup.arme) : desarmer(get, set, acteur, porteur, coup.arme, 'chute'), 'etat', { actorId: acteur.id });
      return undefined;
    }
    case 'impact':
      return passe ? porterLImpact(get, set, coup.zoneId, coup.point) : laisserTomberLImpact(get, set, coup.zoneId);
    case 'renversement':
      reprendreLaChargeDeChoc(get, set, acteur, coup.charge, passe);
      return undefined;
    case 'incantation': {
      const { pose } = coup;
      if (passe) reprendreLeClic(get, acteur.id, () => (pose ? get().cliquerLaCaseDuCombat(pose) : get().jetValider('incantation')));
      else if (!pose || aiDriven(get(), acteur)) renoncerAuLancement(get, set);
      return undefined;
    }
    case 'vortex':
      journaliser(get, set, passe ? lancerVers(get, set, coup.zoneId, coup.cap) : dissiperLeVortex(get, set, coup.zoneId), 'sort', { actorId: acteur.id });
      return undefined;
    case 'vortexDirige':
      if (passe) journaliser(get, set, dirigerVers(get, set, coup.zoneId, coup.choix), 'sort', { actorId: acteur.id });
      return undefined;
  }
}

/** Dénoue l'étape `step`, qui retenait un coup d'`acteur` : le coup part ou se perd (`rendreLeCoup`), et la suite confiée à
 *  l'étape passe à ce qu'il ouvre ; sinon elle se joue au commit de l'étape. LDB 41 l.76, l.142 ; AA 07 l.117 */
export function denouerLeCoupRetenu(get: Get, set: SetFn, step: CascadeStep, acteur: Combatant, passe: boolean): { suite?: Suite } {
  const signal = rendreLeCoup(get, set, acteur, garanti(step.meta?.coupRetenu, step.id, 'coup retenu'), passe);
  return confierLaSuiteDeLEtape(set, step, signal);
}

/** Le coup `coup` d'`acteur` que la porte ne laisse pas partir : il attend son choix ou son Test, ou ce qui le suivait se
 *  poursuit sans lui (`rendreLeCoup`). LDB 40 l.25-31 ; LDB 41 l.76 */
function coupNonParti(get: Get, set: SetFn, acteur: Combatant, coup: CoupRetenu, sort: SortDuCoup): SignalDeSuite {
  return sort === 'attend' ? MAIN_RENDUE : rendreLeCoup(get, set, acteur, coup, false);
}

/**
 * LA COUTURE D'UN COUP HORS DU GESTE D'ATTAQUE (#1474) : l'attaquant qu'un siège tient le jette dans sa fenêtre d'attaque
 * (`PendingAttack.suite`) ; sinon il tombe ici, le défenseur tenu l'oppose dans la sienne (`maybeOpenDefense`), le lanceur qui
 * peut le faire relancer le voit (`ouvrirLaRelanceDuCoup`), puis il s'applique, au besoin à celui que le sort désigne (`victimeDuCoup`). Rend `MAIN_RENDUE` quand une fenêtre ou le coup tient
 * la main, `null` quand aucun jet n'est possible (`resolveAttack`) : l'appelant poursuit alors sans lui.
 */
function porterLeCoup(get: Get, set: SetFn, coup: CoupAPorter): SignalDeSuite | null {
  const { attaquant, cible, arme, suite, fromCharge, sansOpposition, feinte, tirImmobile, resolu } = coup;
  if (!resolu && surfaceOf(get, attaquant.id)) {
    if (coupEnCours(get())) refuserLeCoup(attaquant, cible);
    else {
      poserLEtapeDAttaque(get, set, {
        attackerId: attaquant.id, targetId: cible.id, location: null, result: null, weapon: arme, suite,
        ...(fromCharge ? { fromCharge } : {}), ...(sansOpposition ? { sansOpposition } : {}), ...(tirImmobile ? { tirImmobile } : {}),
      }, tr('jet.attaque'), 'action/attaquer');
    }
    return MAIN_RENDUE;
  }
  if (!resolu) {
    surprendreParLInvisible(get, attaquant, cible);
    applyIncomingMeleeAdvantage(get, attaquant, cible, arme); // LDB 16 l.125
  }
  const r = resolu ?? resolveAttack(get, attaquant, cible, arme, deDuJeteur(get, attaquant.id), undefined, fromCharge, undefined, tirImmobile, undefined, undefined, feinte, sansOpposition, coupGratuit(suite));
  if (!r) return null;
  if (!sansOpposition && maybeOpenDefense(get, set, attaquant, cible, arme, r, suite, feinte, tirImmobile)) return MAIN_RENDUE;
  if (ouvrirLaRelanceDuCoup(get, set, attaquant, cible, r, suite, tirImmobile)) return MAIN_RENDUE;
  const coupPorte = victimeDuCoup(get, set, attaquant, cible, arme, { attackerId: attaquant.id, targetId: cible.id, location: null, result: r.res, weapon: arme, defenseEnv: r.defenseEnv, passe: suite.passe, suite, ...(tirImmobile ? { tirImmobile } : {}) });
  if (!coupPorte) return MAIN_RENDUE;
  return applyAttackResult(get, set, attaquant, cible, arme, coupPorte.lance, { suite, victime: coupPorte.victime });
}

/** Ce qui suivait un coup porté à la fenêtre de son attaquant (`porterLeCoup`) dont aucun jet n'est possible : son
 *  enchaînement, puis la restitution de l'Action. */
function poursuivreSansLeCoup(get: Get, set: SetFn, attaquant: Combatant, { enchainement, restitution }: SuiteDeCoup): SignalDeSuite {
  const suspendu = enchainement?.mode === 'apresCoup' ? jouerLApresCoup(get, set, enchainement.queue)
    : enchainement?.mode === 'chaine' ? runCleaveChain(get, set, attaquant, enchainement, restitution)
      : enchainement?.mode === 'tirRapide' ? runPreemptShots(get, set, enchainement.faits)
        : enchainement?.mode === 'subie' && poursuivreLaSerie(get, set) === MAIN_RENDUE;
  if (suspendu) return MAIN_RENDUE;
  const { battle } = get();
  if (restitution && battle) set({ battle: rendreLAction(battle, restitution.prevActed) });
  return undefined;
}

/** L'attaque instantanée de `attacker` sur `target`. */
export function doAttack(get: Get, set: SetFn, passe: LaissezPasser, attacker: Combatant, target: Combatant, enchainement?: EnchainementDuCoup): SignalDeSuite {
  const arme = armeDuCoupInstantane(get, attacker, target);
  const detourne = refusDuDetourne(get, attacker, target);
  if (detourne) {
    if (controlsCombatant(get(), attacker)) refuserGeste(get, set, detourne);
    return undefined;
  }
  // Coup PRINCIPAL : ses gratuites `onHit` (LDB 10 l.72) suivent la touche, comme celles du héros (`jetValider('attaque')`).
  const suite: SuiteDeCoup = { passe, gratuitesALaTouche: true, ...(enchainement ? { enchainement } : {}) };
  const feinte = arme.type === 'melee' ? feinteDeLIA(get().battle, attacker, target, get().catalogue) : undefined; // CRB 021 l.262
  // Tir ennemi : annoncé dans le journal de COMBAT (battle.log → fil + tiroir) DÈS la décision (#12d).
  if (arme.type === 'distance') {
    if (get().battle) journaliser(get, set, [], 'information', { extra: [evDuGeste('tir', { id: attacker.id, nom: nomDe(attacker) }, { verbe: 'joue', entite: { kind: 'action', id: 'attaque' }, cible: { id: target.id, nom: nomDe(target) } })] });
  }
  // Charge montée (LDB 14 l.183) : si l'attaquant a chargé ce tour, ses dégâts utilisent la Force + la
  // Taille de sa monture — PARITÉ avec le joueur (le proxy ne s'applique que s'il chevauche réellement).
  // L'enchaînement non déclaré est le balayage de la machine (`autoCleave`), joué par l'après-coup.
  const issue = porterLeCoup(get, set, { attaquant: attacker, cible: target, arme, suite, fromCharge: attacker.chargedThisTurn, feinte });
  if (issue === null && controlsCombatant(get(), attacker)) refuserGeste(get, set, refusDuJetNul(get, attacker, target, arme));
  return issue ?? undefined;
}

/** Commence la série `c`, ses individus nés aux faces tombées (`Cloture`). */
export function commencerLaSerieSubie(get: Get, set: SetFn, { cible, assaillant: idDeLAssaillant, op, restantes, apresSuite, faces }: Extract<Cloture, { verbe: 'commencerLaSerieSubie' }>): SignalDeSuite {
  const { des } = sourceAuxFaces(new Map(Object.entries(faces)));
  const assaillant = spawnEnemy({ statblock: op.assaillant.statblock }, idDeLAssaillant, undefined, des, undefined, get().catalogue);
  const sortieALEntree: Applique = [];
  const heros = 'heros' in cible ? garanti(porteurParId(get(), cible.heros), cible.heros, 'héros assailli') : undefined;
  const enJeu = 'poste' in cible ? membreDuBord(cible.poste, cible.id, des, get().catalogue) : entreeEnRencontre(garanti(heros, 'heros', 'héros assailli'), sortieALEntree, get().catalogue);
  const hote = 'poste' in cible ? { membre: { combattant: enJeu, poste: cible.poste } } : { avant: garanti(heros, 'heros', 'héros assailli') };
  set((s: Jeu) => ({
    ...('avant' in hote ? { party: s.party.map((h) => (h.id === enJeu.id ? enJeu : h)) } : {}),
    serieSubie: { assaillant, cibleId: enJeu.id, restantes, ...(apresSuite ? { apresSuite } : {}), ...hote },
  }));
  if (sortieALEntree.length) get().ecrireAuJournal(sortieALEntree);
  if ('membre' in hote) get().ecrireAuJournal(entreeEnPresence(enJeu, 'assailli', { libelle: nomDe(assaillant) }));
  return attaqueDeLaSerie(get, set, assaillant, enJeu);
}

/** Une attaque de la série d'attaques subies : `doAttack`, sa suite déclarée `subie`, une fois franchis le Test de Force
 *  Mentale de la Bénédiction de Protection de la cible et le Test de main de l'assaillant ; `franchis`, ceux qui le sont
 *  déjà. Un coup refusé ou renoncé est achevé et décompté par `poursuivreLaSerie`.
 *  LDB 41 l.142 ; AA 07 l.117 ; MDG 15 l.145, l.149 */
function attaqueDeLaSerie(get: Get, set: SetFn, assaillant: Combatant, cible: Combatant, franchis: readonly ('protection' | 'main')[] = []): SignalDeSuite {
  if (!franchis.includes('protection') && (gardeParFM(assaillant, cible, get().catalogue) || testAvantLHostilite(assaillant, cible))) {
    const coup: CoupRetenu = { mode: 'serie', franchis: ['protection'] };
    jouerAvantLeCoup(get, set, coup, () => etapeDeProtection(get, assaillant, cible, { coupRetenu: coup }));
    return MAIN_RENDUE;
  }
  const main = franchis.includes('main') ? null : attackHandGate(assaillant, armeDuCoupInstantane(get, assaillant, cible).uid);
  if (main) {
    testerLaMain(get, set, assaillant, main, { mode: 'serie', franchis: ['protection', 'main'] });
    return MAIN_RENDUE;
  }
  if (doAttack(get, set, sansChoix('attaqueSubie'), assaillant, cible, { mode: 'subie' }) === MAIN_RENDUE) return MAIN_RENDUE;
  return get().serieSubie ? poursuivreLaSerie(get, set) : undefined;
}

/** Le temps `suite` d'un coup de la série d'attaques subies (`enchainement: 'subie'`). `restantes` compte les attaques
 *  NON ACHEVÉES, le coup qui s'achève compris : il se décompte ICI, seule écriture. Tant que le Destin du héros est
 *  ouvert (`pendingFateSave`), le coup n'est pas achevé : la série attend. La dernière attaque achevée ou la cible hors
 *  d'action, la série se ferme (`fermerLaSerieSubie`) ; sinon l'assaillant qui perd son Action (`loseNextAction`) la
 *  voit décomptée sans être jouée (LDB 14 l.28), et l'attaque suivante part par `attaqueDeLaSerie`. Rend un
 *  `SignalDeSuite` : `MAIN_RENDUE` quand une fenêtre ou le Destin tient la main, `undefined` quand sa cible en est sortie.
 *  MDG 15 l.145, l.149 */
export function poursuivreLaSerie(get: Get, set: SetFn): SignalDeSuite {
  if (get().pendingFateSave) return MAIN_RENDUE;
  const serie = garanti(get().serieSubie, 'serieSubie', 'série d’attaques subies');
  const restantes = serie.restantes - 1;
  const cible = garanti(porteurParId(get(), serie.cibleId), serie.cibleId, 'cible de la série d’attaques subies');
  if (restantes <= 0 || isOutOfAction(cible, get().catalogue)) return fermerLaSerieSubie(get, set);
  const { assaillant } = serie;
  if (assaillant.loseNextAction && assaillant.loseNextAction.ceRound !== 'seule') {
    set({ serieSubie: { ...serie, restantes, assaillant: { ...assaillant, loseNextAction: unTourDeMoins(assaillant.loseNextAction) } } });
    return poursuivreLaSerie(get, set);
  }
  set({ serieSubie: { ...serie, restantes } });
  return attaqueDeLaSerie(get, set, assaillant, cible);
}

/**
 * Fait tomber le dé du PREMIER tir restant à la porte (étape `deDePiece`), touché ou non (`incidentDuCoup`), puis naître son coup sur la
 * cible vivante (`toucheAuJetPose`), et l'applique par la couture du coup (MDG 14 l.128) ; les suivants voyagent dans sa suite (`enchainement: 'bordee'`), si
 * bien qu'une fenêtre ouverte par un coup (sauvegarde, Critique) les reprend à sa fermeture. Une cible
 * hors de combat ne reçoit plus rien. Toutes les pièces ont fait feu : chaque tir dépense sa munition avant le premier coup.
 * Rend `true` quand un coup a suspendu.
 */
export function jouerLesTirsDeBordee(get: Get, set: SetFn, bordee: TirsDeBordee): boolean {
  const battle = get().battle;
  if (!battle || battle.over) return false;
  const [tir, ...tirs] = bordee.tirs.map((t) => (t.depense ? t : { ...t, depense: depenserLeTirDeBordee(get, set, bordee.passe, battle, bordee.targetId, t) }));
  if (!tir) return false;
  const tireur = inBattleId(battle, tir.tireurId);
  const cible = inBattleId(battle, bordee.targetId);
  if (!tireur || !cible) return false;
  changerDePiece(get, set, bordee.passe, tireur, tir.weapon.uid);
  if (tir.de === undefined) {
    pushDie(set, {
      id: `deDePiece-${tireur.id}`, kind: 'deDePiece', label: tr('step.deDePiece', { piece: dataLabel(tir.weapon.label) }), icon: 'action/attaquer',
      spec: DE_CENT, actorId: tireur.id, meta: { differeLaSuite: true, bordee: { ...bordee, tirs: [tir, ...tirs] } },
    }, revealPurpose('sequence', false));
    return true;
  }
  const { scene, campaignNarratif, catalogue: cat } = get();
  const weapon = armeALaBandeDuTir(tir.weapon, {
    distanceTiles: distanceDeCombat(scene, tireur, cible, cat), rangeMeters: porteeDeTir(objetDuNarratif(campaignNarratif, cat), tireur, tir.weapon, cat), metresPerTile: sceneMetresPerTile(scene), ignorees: reglesIgnorees(tireur, tir.weapon, cat), tireur, cible,
  }, cat);
  const res: AttackResult = toucheAuJetPose(tireur, cible, weapon, jetDePiece(tir.issue, tir.de), tir.issue.sl, { ...provenanceDuCoup(get(), tireur, cible), catalogue: cat });
  if (tir.depense?.firedAmmo) res.munition = { ...tir.depense.firedAmmo, qty: 1 };
  if (isOutOfAction(cible, cat)) {
    // LDB 47 l.24
    const { sansPrise } = toucheAuJet(get(), { attacker: tireur, target: cible, weapon, attaque: 'distance', res, differe: false }).res;
    journaliser(get, set, encaisserLAire(get, set, bordee.passe, tireur, cible, weapon, { ...res, ...(sansPrise ? { sansPrise } : {}) }, tir.depense), 'tir', { actorId: tireur.id, targetId: cible.id });
    checkBattleOver(get, set);
    return jouerLesTirsDeBordee(get, set, { ...bordee, tirs });
  }
  return applyAttackResult(get, set, tireur, cible, weapon, res,
    { suite: { passe: bordee.passe, depense: tir.depense, enchainement: { mode: 'bordee', ...bordee, tirs } } }) === MAIN_RENDUE;
}

/** La touche du tourbillon de `attacker` sur le PREMIER Engagé restant encore en action (`toucheAuJetPose`), par la couture du
 *  coup ; les suivants voyagent dans sa suite, patron `jouerLesTirsDeBordee`. L'Avantage du Test gagné est celui du premier
 *  coup. Rend `true` quand un coup a suspendu. DPG 21 l.203 */
function jouerLeTourbillon(get: Get, set: SetFn, passe: LaissezPasser, attacker: Combatant, weapon: Weapon, { cibles, touche }: ToucheDeTourbillon): boolean {
  const { battle, catalogue: cat } = get();
  if (!battle || battle.over) return false;
  const [cible, ...reste] = cibles.flatMap((id) => { const c = inBattleId(battle, id); return c && !isOutOfAction(c, cat) ? [c] : []; });
  if (!cible) return false;
  const res = toucheAuJetPose(attacker, cible, weapon, touche.attackerDetail, touche.netSL, { ...provenanceDuCoup(get(), attacker, cible), catalogue: cat }, false, touche.dmgProxy, touche.location);
  return applyAttackResult(get, set, attacker, cible, weapon, res,
    { suite: { passe, deferAttackerAdvantage: true, enchainement: { mode: 'tourbillon', cibles: reste.map((c) => c.id), touche } } }) === MAIN_RENDUE;
}

/** Poursuit la chaîne de balayage. Chaque enchaînement passe par la MÊME couture d'ouverture que l'attaque
 *  principale (`maybeOpenDefense`) : le maillon SUIVANT est la suite que le coup
 *  emporte, que la fenêtre du défenseur SURFACÉ s'interpose (`jetValider('defense')` la joue) ou non — la chaîne
 *  n'est jamais roulée en silence. La `restitution` du coup voyage dans chaque maillon. Rend `true` quand
 *  un maillon tient la main (fenêtre de défense, ou suspension de son propre coup). */
function runCleaveChain(get: Get, set: SetFn, attacker: Combatant, chain: ChaineDeBalayage, restitution?: SuiteDeCoup['restitution']): boolean {
  let hitIds = chain.hitIds;
  for (let n = chain.n; n < chain.bcc; n++) {
    const battle = get().battle;
    if (!battle || battle.over) break;
    const next = cleaveTargets(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, battle, attacker, hitIds, get().catalogue)[0];
    if (!next) break;
    hitIds = [...hitIds, next.id];
    const arme = firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, attacker, next, undefined, battle.combatants, undefined, undefined, get().catalogue);
    // Un prêtre que la machine conduit n'enchaîne pas sur qui son dieu protège. LDB 40 l.25-31 ; LDB 41 l.76
    const faits = atteintsDuCoup(get, attacker, next, arme).map(agressionDe);
    const passe = enfreint(auteurDeLActe(battle, attacker, get().catalogue), faits, get().gameTime, get().catalogue) ? null : franchirLaConscience(get, set, attacker, faits, { enchaine: true });
    if (!passe) { n -= 1; continue; }
    // Le maillon SUIVANT entre AVEC le coup, par le HAUT : la MÊME valeur va à la fenêtre du défenseur
    // surfacé (qui la joue à sa fermeture) et à l'application instantanée ; la case libérée ne se lit
    // qu'APRÈS l'application (`resumeCleaveChain`).
    const suite: SuiteDeCoup = { passe, enchainement: { mode: 'chaine', hitIds, n: n + 1, bcc: chain.bcc, fm: chain.fm }, ...(restitution ? { restitution } : {}) };
    // Le maillon suivant est la SUITE de ce coup : son après-coup la joue (`resumeCleaveChain`).
    const issue = porterLeCoup(get, set, { attaquant: attacker, cible: next, arme, suite });
    if (issue !== null) return issue === MAIN_RENDUE;
  }
  set({ battle: { ...get().battle! } });
  bus.emit(EVT.SCENE_DIRTY);
  return false;
}

/** REPREND une chaîne de balayage que le coup portait dans sa suite (`enchainement: 'chaine'`), une fois
 *  l'enchaînement appliqué : recalage sur la case d'une cible tuée (LDB 14 l.9) puis suite de la chaîne. */
export function resumeCleaveChain(get: Get, set: SetFn, attacker: Combatant, defender: Combatant, chain: ChaineDeBalayage, touche: boolean, restitution?: SuiteDeCoup['restitution']): boolean {
  const killed = isOutOfAction(defender, get().catalogue);
  if (killed && defender.pos) placerSurLaCaseLiberee(get, set, attacker, defender.pos);
  if (!(chain.fm ? killed : touche)) { // le maillon suivant naît d'un coup qui tue (LDB 14 l.9), ou qui touche (LDB 85 l.362)
    set({ battle: { ...get().battle! } });
    bus.emit(EVT.SCENE_DIRTY);
    return false;
  }
  return runCleaveChain(get, set, attacker, chain, restitution);
}

/** Balayage AUTOMATIQUE d'un attaquant conduit par l'IA après une touche de mêlée d'un plus grand
 *  (`res.cleave`, LDB 85 l.362) : enchaîne jusqu'à BCC attaques sur des adversaires à portée non encore
 *  frappés, se déplaçant sur la case d'une cible tuée (l.10).
 *  MACHINERIE GÉOMÉTRIQUE (pas une réaction d'entité câblée par-nom) : le déclencheur `res.cleave` est
 *  dérivé GÉNÉRIQUEMENT (combat.ts : `attacker.swarm` ∨ `sizeGap ≥ 1`) et la Frappe Mortelle est une
 *  RÈGLE OPTIONNELLE (`combat-frappe-mortelle`). Le ciblage passe par `cleaveTargets`. Aucun
 *  trait/talent n'est nommé — règle universelle de l'arène pour les attaquants surdimensionnés/Nuée. */
export function autoCleave(get: Get, set: SetFn, attacker: Combatant, primaryTarget: Combatant, res: AttackResult, restitution?: SuiteDeCoup['restitution']): boolean {
  if (!aiDriven(get(), attacker)) return false;
  const sizeCleave = !!res.cleave; // Taille/Nuée : enchaîne sur une simple TOUCHE (LDB 85 l.362)
  // Frappe Mortelle (option, hors Taille) : enchaîner seulement après avoir TUÉ en un coup (LDB 14 l.9).
  const fm = !sizeCleave && !!regle('combat-frappe-mortelle', get().catalogue) && isOutOfAction(primaryTarget, get().catalogue);
  if ((!sizeCleave && !fm) || ouvrirLeBalayageDuTour(get, attacker)) return false;
  const bcc = bonus(effectiveChar(attacker, 'capacite-de-combat', get().catalogue));
  if (bcc < 1) return false;
  // Cible primaire tuée → l'attaquant se déplace sur sa case avant d'enchaîner (l.10).
  if (isOutOfAction(primaryTarget, get().catalogue) && primaryTarget.pos) placerSurLaCaseLiberee(get, set, attacker, primaryTarget.pos);
  return runCleaveChain(get, set, attacker, { hitIds: [primaryTarget.id], n: 0, bcc, fm }, restitution);
}

/** La 2ᵉ frappe du Maniement de deux armes jouée par la machine (`aiDriven`), maillon de la forme
 *  de `runCleaveChain` : cible choisie parmi `cibles` (`dualStrikeTargets`), au jet imposé `jet` ; un défenseur
 *  surfacé l'oppose dans SA fenêtre au jet figé ; le reste de l'après-coup de la 1ʳᵉ frappe (`premiere`) la suit.
 *  Rend `true` quand la frappe suspend (fenêtre, ou suspension de son propre coup). LDB 10 l.767-773 */
function frapperDeLaSecondeParLaMachine(get: Get, set: SetFn, attacker: Combatant, off: Weapon, cibles: Combatant[], jet: number, premiere: QueueDuCoup): boolean {
  const s = get();
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, get().catalogue);
  const ctx = { combattants: s.battle?.combatants ?? [], scene: s.scene, resolveTrapping };
  const esperance = (t: Combatant): number => degatsDeLaFrappe(ctx, attacker, t, off, off.type === 'distance' ? { dist: distanceDeLAttaque(s, attacker, t, off, get().catalogue) } : undefined, get().catalogue, true);
  const cible = cibles.reduce((m, t) => (esperance(t) > esperance(m) ? t : m));
  const offWeaponUid = garanti(off.uid, attacker.id, 'arme de la main secondaire');
  const coup: CoupRetenu = { mode: 'secondeFrappe', offWeaponUid, jet, premiere };
  const passe = franchirLaConscience(get, set, attacker, atteintsDeLAttaque(get, { attackerId: attacker.id, targetId: cible.id, location: null, result: null, weaponUid: offWeaponUid, dualSecond: true }).map(agressionDe), { reprise: coup, enchaine: true });
  if (passe === 'attend' || passe === 'perdu') return coupNonParti(get, set, attacker, coup, passe) === MAIN_RENDUE;
  const resolu = resolveDualSecond(get, attacker, cible, off, jet);
  // Le reste de l'après-coup de la 1ʳᵉ frappe (restitution, gratuites « à la touche ») suit la 2ᵉ.
  const suite: SuiteDeCoup = { passe, deferAttackerAdvantage: true, enchainement: { mode: 'apresCoup', queue: premiere }, secondeFrappe: true };
  return porterLeCoup(get, set, { attaquant: attacker, cible, arme: resolu.weapon, suite, resolu }) === MAIN_RENDUE;
}

/**
 * CE QU'ON FAIT APRÈS UN COUP APPLIQUÉ (#1508) — le temps `suite` de l'après-coup (`jouerLApresCoup`),
 * son SEUL lecteur.
 * Tout ce qu'elle joue DÉPEND de l'issue du coup : le jouer avant le dé de sauvegarde, c'est le juger
 * sur une touche dont l'effet sera peut-être ignoré (LDB 85 l.98).
 *
 * La touche est lue TELLE QU'ELLE A SURVÉCU (`hitModifiers.toucheSauvee`) : le coup a bien eu lieu
 * (LDB 13 l.123), seul son effet est ignoré.
 *
 * Les deux premières branches sont MUTUELLEMENT EXCLUSIVES par construction du site d'origine
 * (`dualMain` exige la main directrice ; `manoeuvre` exige une manœuvre) — leur ordre interne n'a donc
 * aucun effet observable ; l'enchaînement `balayage` exclut `dualMain`, jamais `manoeuvre` (LDB 14 l.9).
 * L'ENCHAÎNEMENT est une DÉCLARATION du site d'origine (`SuiteDeCoup.enchainement`) ; qui le joue, la machine ou une
 * fenêtre, se lit ICI, sur le conducteur du moment (`aiDriven`) : une fenêtre de défense a pu voir l'attaquant changer
 * de siège. Un coup qui ne déclare RIEN est un coup de la machine (`autoCleave`, gardé par `aiDriven`).
 * Un attaquant HORS DE COMBAT n'enchaîne rien : ni balayage, ni 2ᵉ frappe.
 * La RESTITUTION de l'Action (LDB 85 l.43) se joue APRÈS l'enchaînement, qui la porte dans ses maillons :
 * un maillon qui suspend l'emporte, et cette fonction rend alors `true` sans la jouer ; la chaîne d'un
 * héros (`pendingCleave`) l'emporte de même, jusqu'à sa fermeture.
 */
function jouerLaSuiteDuCoup(get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup): boolean {
  const { weapon, res, suite } = q;
  const touche = res.sauvegarde?.sauve ? toucheSauvee(res) : res;
  if (suite?.manoeuvre) applyFreeAttackEffects(get, set, attacker, target, suite.manoeuvre.id, touche);
  if (suite?.lacherLaCible) journaliser(get, set, lacherLaCible(get, set, attacker, target), 'etat', { actorId: attacker.id });
  const enAction = !isOutOfAction(attacker, get().catalogue);
  // LDB 10 l.767-773 ; patron de la chaîne de balayage sans cible restante (`maybeHeroCleave`).
  const dual = suite?.dualMain;
  const offDual = dual ? attacker.weapons.find((w) => w.uid === dual.offWeaponUid) : undefined;
  const ciblesDual = enAction && touche.hit && offDual && res.attackerDetail ? dualStrikeTargets(get, attacker, offDual) : [];
  if (dual && offDual && res.attackerDetail && ciblesDual.length) {
    // LDB 10 l.773 ; LDB 18 l.53 ; #1595 c.6229354257, c.6229550544.
    const cat = get().catalogue;
    const du = dual.jet === undefined ? lancerDeLaSecondeMain(touche, res.attackerDetail.roll, cat) : { lancer: dual.jet };
    if ('de' in du) {
      pushDie(set, {
        id: `jetDeSecondeFrappe-${attacker.id}`, kind: 'jetDeSecondeFrappe', label: tr('step.jetDeSecondeFrappe'), icon: 'action/attaquer',
        spec: { n: du.de.n, sides: du.de.sides }, actorId: attacker.id, meta: { differeLaSuite: true, secondeFrappe: { ...q, depuis: 'suite' } },
      }, revealPurpose('sequence', false));
      return true;
    }
    const jet = du.lancer;
    if (aiDriven(get(), attacker)) {
      const { dualMain: _jouee, ...reste } = suite!;
      return frapperDeLaSecondeParLaMachine(get, set, attacker, offDual, ciblesDual, jet, { attackerId: attacker.id, targetId: target.id, weapon, res, suite: reste, depuis: 'suite' });
    }
    set({ pendingDualStrike: { attackerId: attacker.id, offWeaponUid: dual.offWeaponUid, jet } });
  }
  // La chaîne d'un héros est une fenêtre (`pendingCleave`) : hors de combat, `maybeHeroCleave` la FERME.
  const declare: EnchainementDuCoup = suite?.enchainement ?? { mode: 'auto' };
  // Seul un BALAYAGE exige l'attaquant en action ; la boucle des Tirs rapides est celle des AUTRES tireurs.
  const balaie = declare.mode === 'chaine' || declare.mode === 'auto';
  const enchainement: EnchainementDuCoup = enAction || !balaie ? declare : { mode: 'aucun' };
  const restitution = suite?.restitution;
  let suspendu = false;
  let portee = false;
  switch (enchainement.mode) {
    case 'balayage':
      if (weapon.type === 'melee' && !enchainement.wasChain && aiDriven(get(), attacker)) suspendu = autoCleave(get, set, attacker, target, touche, restitution);
      else if (weapon.type === 'melee' || enchainement.wasChain) {
        portee = maybeHeroCleave(get, set, attacker, target, touche, enchainement.wasChain, restitution);
      }
      break;
    case 'chaine': suspendu = resumeCleaveChain(get, set, attacker, target, enchainement, touche.hit, restitution); break; // la chaîne reprend où elle s'est arrêtée
    case 'bordee': // l'Action rendue APRÈS le `markActed` de l'application (MDG 14 l.37), puis le coup suivant
      { const b = get().battle; if (b) set({ battle: rendreLAction(b, enchainement.actedAvant) }); }
      suspendu = jouerLesTirsDeBordee(get, set, enchainement);
      break;
    case 'tourbillon': suspendu = jouerLeTourbillon(get, set, garanti(suite, attacker.id, 'suite du tourbillon').passe, attacker, weapon, enchainement); break; // DPG 21 l.203
    case 'auto':
      if (weapon.type === 'melee') suspendu = autoCleave(get, set, attacker, target, touche, restitution);
      break;
    case 'tirRapide': suspendu = runPreemptShots(get, set, enchainement.faits); break; // la boucle des tireurs reprend (#997)
    case 'aucun': break; // le site d'origine a tranché : aucun balayage ne suit ce coup
    case 'defenseVisee': // LDB 14 l.116
    case 'apresCoup': suspendu = jouerLApresCoup(get, set, enchainement.queue); break; // LDB 10 l.1037 ; LDB 85 l.71
    case 'subie': suspendu = poursuivreLaSerie(get, set) === MAIN_RENDUE; break; // MDG 15 l.145, l.149
  }
  if (suspendu) return true;
  if (restitution && !portee) set({ battle: rendreLAction(get().battle!, restitution.prevActed) });
  // Gratuites `onHit` du coup principal (LDB 10 l.72), sur la touche RÉELLE : après la restitution, sauf chaîne
  // ouverte (`portee`), qui la garde jusqu'à sa fermeture.
  if (!suite?.gratuitesALaTouche || !touche.hit) return false;
  resolveFreeAttacks(get, set, attacker, 'onHit', target, { weapon, attackType: weapon.type });
  return coupEnCours(get());
}

/** Résout UNE attaque gratuite de talent contre la cible `fa.targetId` (un TIERS : le chargeur pour Frappe
 *  réactive, la victime touchée pour Assaut féroce) : l'offre (`attaqueGratuiteOffrable`), l'achat
 *  (`acheterUneAttaque`), l'usage compté au Round ; puis frappe (`porterLeCoup`) à l'arme
 *  que désigne `op.weapon` (`armeDeLaFrappeAccordee`), ou sur le jet de l'auteur qui vaut jet d'attaque, sans défense (`surLeJetDeLAuteur`, HEPG 30 ; `choc`, SWC 05 l.125), Action préservée. Le plafond borne aussi la récursion (un onHit qui touche → +1 attaque, recomptée
 *  → s'arrête au niveau). Appelée par `accorderLAttaqueGratuite` quand `runCombatFlow` exécute le `effet`/`grantFreeAttack`
 *  (le Test préalable a déjà réussi en amont, c'est un nœud Flow). L'attaque accordée, la ligne du geste de `source`, l'entité
 *  qui l'accorde, s'écrit avant la frappe. */
function applyTalentFreeAttack(get: Get, set: SetFn, actor: Combatant, op: Extract<GameOp, { op: 'grantFreeAttack' }>, fa: FreeAttackFreeze, { source, jetDeLAuteur }: Pick<OpsCtx, 'source' | 'jetDeLAuteur'>): SignalDeSuite {
  const target = inBattleId(get().battle, fa.targetId);
  if (!target || actor.dead || (isOutOfAction(actor, get().catalogue) && !fa.auGain) || !aPorteeDeFrappe(target, op, get().catalogue) || !actor.pos || !target.pos) return undefined;
  const cat = get().catalogue;
  const autreMain = op.weapon === 'autreMain' ? armeDeLAutreMain(get, actor, target, fa.apresLeCoup?.armeUid) : undefined;
  if (op.weapon === 'autreMain' && !autreMain?.uid) return undefined;
  // LDB 85 l.213 ; CRB 115 l.328
  const duTrait = op.weapon === 'traitArme' ? armeDuTraitArme(actor, cat) : undefined;
  if (op.weapon === 'traitArme' && !duTrait?.uid) return undefined;
  if (op.versLePlusProche) rejoindreAuContact(get, set, actor, target);
  const tenue = armeDeLaFrappeAccordee(get, actor, target, op, autreMain?.uid ?? duTrait?.uid);
  if (!tenue) return undefined;
  const arme = autreMain && autreMain.uid === fa.apresLeCoup?.armeUid ? enSecondeMain(tenue) : tenue; // DPG 34 l.47
  // CRB 036 l.209 : le Pistolet de l'autre main.
  if (arme.type !== 'melee' && !(autreMain && canFireWhileEngaged(arme, cat))) return undefined;
  if (op.weapon === 'choc' && !jetDeLAuteur?.success) return undefined;
  if (op.surLeJetDeLAuteur && !jetDeLAuteur?.success) return undefined;
  if (op.surLeJetDeLAuteur && !fa.designee && distanceDeLAttaque({ scene: get().scene, battle: garanti(get().battle, actor.id, 'combat de la frappe') }, actor, target, arme, cat) > reachTiles(arme, sceneMetresPerTile(get().scene))) return undefined;
  // CRB 086 l.246
  const sansOpposition = !!autreMain && !!fa.apresLeCoup?.touche && porteLaParade(actor, arme, cat);
  if (!attaqueGratuiteOffrable(get, actor, op, fa)) return undefined;
  const coup: CoupRetenu = { mode: 'gratuite', op, fa, ...(source ? { source } : {}), ...(jetDeLAuteur ? { jetDeLAuteur } : {}) };
  const passe = franchirLaPorte(get, set, actor, atteintsDuCoup(get, actor, target, arme).map(agressionDe), coup, fa.apresLeCoup ? { enchaine: true } : {});
  if (passe === 'attend' || passe === 'perdu') return coupNonParti(get, set, actor, coup, passe);
  if (!acheterUneAttaque(get, actor, coutDeLAttaqueGratuite(op))) return undefined;
  const uses = actor.freeAttacksThisRound ?? {};
  actor.freeAttacksThisRound = { ...uses, [fa.key]: (uses[fa.key] ?? 0) + 1, ...(op.perChargerOncePerRound ? { [`${fa.key}:${target.id}`]: 1 } : {}) };
  if (source) direLeGeste(get, set, actor, source);
  const depense = op.coutEnChance === undefined ? null : varierLaReserve(actor, 'fortune', -op.coutEnChance);
  if (depense) journaliser(get, set, [entreeDeFait(actor, depense)], 'information', { actorId: actor.id });
  const prevActed = get().battle?.acted ?? false; // gratuite : Action préservée
  // L'Action entre AVEC le coup : la MÊME suite va à la fenêtre du défenseur SURFACÉ et à l'application
  // instantanée, et la reprise rend l'Action APRÈS son `markActed`.
  const suite: SuiteDeCoup = { passe, restitution: { prevActed }, manoeuvre: { id: fa.key }, enchainement: { mode: 'balayage', wasChain: false }, ...(fa.lacherLaCible ? { lacherLaCible: true } : {}) };
  // SWC 05 l.73, l.125-132 ; EW 18 l.37-41
  if (op.weapon === 'choc' && jetDeLAuteur) {
    const eperonne = !!marcheDe(actor, cat);
    return applyAttackResult(get, set, actor, target, arme, toucheAuJetPose(actor, target, arme, { ...jetDeLAuteur, piece: true, label: arme.label, base: jetDeLAuteur.target, modifier: 0 }, jetDeLAuteur.sl,
      { ...provenanceDuCoup(get(), actor, target), catalogue: cat }, false, { sb: 0, size: eperonne ? actor.size : target.size },
      jetDeLAuteur.forcee && 'corps'), { suite: eperonne ? { ...suite, enchainement: { mode: 'aucun' }, eperonnage: true } : suite });
  }
  // HEPG 30
  if (op.surLeJetDeLAuteur && jetDeLAuteur)
    return applyAttackResult(get, set, actor, target, arme, resolveMeleePassive(actor, target, arme, jetDeLAuteur, { catalogue: cat }), { suite });
  // REND sa suspension (#1852) : l'appelant s'arrête, la frappe suivante attend la fermeture.
  return porterLeCoup(get, set, { attaquant: actor, cible: target, arme, suite, fromCharge: op.enCharge, sansOpposition }) ?? undefined;
}

/** Pont exécuteur de Flow → vraie frappe, appelé par `runCombatFlow` (`combat/triggeredTest`) sur un
 *  `effet`/`grantFreeAttack`. REND la
 *  suspension de la frappe (#1852) — le dispatcher d'ops s'arrête à la première fenêtre ouverte. */
export function accorderLAttaqueGratuite(get: Get, set: SetFn, actor: Combatant, op: Extract<GameOp, { op: 'grantFreeAttack' }>, fa: FreeAttackFreeze, ctx: Pick<OpsCtx, 'source' | 'jetDeLAuteur'>): SignalDeSuite {
  return applyTalentFreeAttack(get, set, actor, op, fa, ctx);
}

/**
 * REPRISE d'une attaque de MÊLÉE suspendue par une fenêtre de la victime (choix de Déviation, pose du
 * dé de sévérité) : RÉ-ENTRE `applyAttackResult` avec ce que la fenêtre a tranché — le coup ENTIER,
 * après-coup compris. SOURCE UNIQUE des reprises de mêlée.
 */
function resumeMeleeAfterSuspension(
  get: Get, set: SetFn, attackerId: string, targetId: string, weapon: Weapon, res: AttackResult,
  // Ce que la fenêtre a tranché, et ce que la fenêtre de SAUVEGARDE (#1508) suspend EN PLUS du
  // Critique : les drapeaux du coup que l'applier doit rendre à l'identique (une Empoignade reprise
  // sans son drapeau infligerait des Dégâts, LDB 14 l.159), et la chaîne de balayage parquée.
  coup: ApplicationDuCoup,
): void {
  const attacker = porteurParId(get(), attackerId);
  const target = porteurParId(get(), targetId);
  if (!attacker || !target) {
    journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(weapon.label) }, 'cible')], 'information');
    return;
  }
  // RE-SUSPENDU par la fenêtre SUIVANTE (sauvegarde ratée → Critique à dévier) : la suite lui est
  // REPASSÉE, elle voyage dans SA charge, et c'est la DERNIÈRE reprise qui la joue — une fois.
  jouerFlowEntier(applyAttackResult(get, set, attacker, target, weapon, res, coup));
}

/** Résout une Déviation Critique — invoquée par l'applier de l'étape de séquence 'deviation' (la reprise
 *  de l'IA est gérée par la FERMETURE de la séquence, pas ici). « Subir » applique le Critique pré-tiré
 *  (`dev.crit`) tel quel ; « Dévier » l'ignore (−1 PA). Union discriminée :
 *  - `melee` → RÉ-ENTRE `applyAttackResult` avec la décision (son tail décision-indépendant tourne UNE fois) ;
 *  - `self` → le Critique d'une Blessure auto-contenue, révélé par la fenêtre quand le choix y était `offerte`. */
export function resolveDeviation(get: Get, set: SetFn, etapeId: string, dev: PendingDeviation, deviate: boolean, offerte = true): void {
  if (dev.mode !== 'self') {
    reprendreLeCoup(get, set, dev, [...dev.decides, { crit: dev.crit, deviation: deviate ? 'devier' : 'subir', etape: etapeId }]);
    return;
  }
  const avantLeCoup = reprendreLeCritiqueSuspendu(get, set, etapeId);
  const target = porteurParId(get(), dev.targetId);
  const log: EntreeDuJournal[] = [];
  if (!target || target.dead) {
    solderLeCoup(get, set, avantLeCoup, log);
    journaliser(get, set, [entreeDeConsequencePerdue({ libelle: tr('step.critDevier') }, 'cible'), ...log], 'information');
    return;
  }
  const cat = get().catalogue;
  if (dev.illusion) {
    croireLeCritique(get, set, target, dev.location, dev.crit, dev.illusion, log);
    cloreLaReprise(get, set, target, log, dev.attackerId);
    return;
  }
  if (deviate) devierALaReprise(get, set, target, dev.location, log, { avantLeCoup, ctx: dev.ctx }); // LDB 63 l.30
  else {
    const auteur = dev.ctx.attackerId ? porteurParId(get(), dev.ctx.attackerId) : undefined;
    const issue = applyCritAndFinalize(get, set, target, dev.location, dev.overkill, dev.origine, log, dev.ctx, auteur, avantLeCoup, dev.crit, offerte); // Subir
    apresLeCritiqueDe({ get, set, auteur, cible: target, lieu: dev.location, log, ctx: dev.ctx, avantLeCoup })(issue, dev.origine); // #316
  }
  if (estUnCoupCritique(dev.origine)) breakBacleArmour(target, dev.location, log, cat); // LDB 60 l.50
  const consequences: Applique = [];
  if (target.wounds.current <= 0 && !target.dead) applyZeroWounds(target, dev.ctx.attackerId ?? null, consequences, cat, dev.ctx.source); // LDB 18 l.15
  log.push(...consequences);
  solderLeCoup(get, set, avantLeCoup, log);
  cloreLaReprise(get, set, target, log, dev.attackerId);
}

/** REPRISE du coup qu'une fenêtre de Blessure critique ou le tirage de sa Localisation a suspendu, `critiques` tranchées : un coup d'arme
 *  ré-entre `applyAttackResult` (après-coup compris) ; `critiques` absentes, une touche de Projectile passe encore ses sauvegardes ; une touche sans jet propre ré-entre son seul pipeline
 *  (MDG 13 l.584) ; une touche de Projectile ré-entre son application, puis joue le rebond d'« Attaques en chaîne » (`LDB 47 l.340`) qu'elle déclarait, sur les PB frais. */
export function reprendreLeCoup(get: Get, set: SetFn, dev: CoupALocaliser, critiques: readonly DecisionDeCritique[] | undefined): void {
  if (dev.mode === 'melee') {
    resumeMeleeAfterSuspension(get, set, dev.attackerId, dev.targetId, dev.weapon, dev.res, { critiques, suite: dev.suite });
    return;
  }
  if (dev.mode === 'sansJet') {
    const cible = garanti(porteurParId(get(), dev.targetId), dev.targetId, 'cible d’une touche sans jet propre');
    const lignes = encaisserLaToucheSansJet(get, set, dev.sansJet, critiques, cible);
    if (lignes) cloreLaReprise(get, set, cible, lignes, dev.attackerId);
    return;
  }
  const appliquee = appliquerToucheDeProjectile(get, set, { ...dev.touche, critiques });
  const target = porteurParId(get(), dev.targetId);
  if (!target) {
    journaliser(get, set, [entreeDeConsequencePerdue({ entite: { kind: 'sort', id: dev.touche.spell.id } }, 'cible')], 'information');
    return;
  }
  const log = appliquee.issue === 'appliquee' ? [...appliquee.lignes, ...jouerLeRebond(get, set, dev.touche, appliquee.blessures)] : appliquee.lignes;
  cloreLaReprise(get, set, target, log, dev.attackerId);
}

/** Reprend le tour de la créature après la fermeture d'une cascade de DÉFENSE à sa manœuvre de zone
 *  (Souffle/Regard/…). Miroir du dénouement d'une séquence de combat (`dispatchCascadeDone`) : les héros ont défendu (influençable), on
 *  vérifie la fin de combat, puis on enchaîne les attaques gratuites RESTANTES (file persistée) — qui peuvent
 *  ROUVRIR une cascade (souffle → vomi → …) — sinon on avance. */
export function resumeManeuverDefense(get: Get, set: SetFn, resume: { attackerId: string }): void {
  checkBattleOver(get, set);
  const battle = get().battle;
  if (!battle || battle.over) return;
  const attacker = inBattleId(battle, resume.attackerId);
  if (attacker && !isOutOfAction(attacker, get().catalogue)) {
    // Manœuvre-ACTION (Regard/Étreinte) → libres d'Arme (Frénésie) après l'Action, puis la file de
    // créature : UN appel qui s'arrête à la première fenêtre ouverte (#1852).
    if (drainerLesGratuites(get, attacker)) return;
  }
  resumeEnemyTurn(get, set); // → advanceTurn
}

/**
 * Tire sur la table d'Incantation Imparfaite / Colère des dieux et applique au
 * LANCEUR les effets mécaniques modélisés (États, Blessures ignorant BE+PA,
 * réduction à 0 + Inconscient). Retourne les entrées de journal. `horsDuTest` : l'Imparfaite ne naît pas d'un Test
 * d'Incantation ou de Focalisation, aucun objet n'offre de l'ignorer. ADE II 04 l.450
 */
export const applyMiscast = (get: Get, set: SetFn, caster: Combatant, severity: MiscastSeverity, opts?: OptionsDeLImparfaite): EntreeDuJournal[] =>
  declencherLImparfaite(get, set, caster, severity, opts).lignes;

/** Ce que coûte à `c` un Test manqué sur l'énergie des Domaines `domaines`, un étranger à elle (`contrecoup.etranger`) : une
 *  Exposition à la Corruption et un tirage sur leur table, sauf celle du Domaine `tire`, que le Test a déjà fait tirer.
 *  TT 11 l.114-120 */
export function subirLEnergieEtrangere(get: Get, set: SetFn, c: Combatant, domaines: readonly (string | undefined)[], tire?: string): EntreeDuJournal[] {
  const { catalogue: cat, forgerUnId: idNeuf, gameTime: now } = get();
  return energiesEtrangeres(c, domaines, cat).flatMap(({ id, exposition: level }) => [
    ...jouerDesOps(get, set, c, [{ op: 'corruptionExposure', level, nature: 'spirituelle' }], // LDB 19 l.29 ; valeur maison MyEdO/game#7875
      { idNeuf, auteurId: null, now, source: { kind: 'domaine', id }, catalogue: cat }),
    ...(id === tire ? [] : applyMiscast(get, set, c, 'mineure', { horsDuTest: true, domaineDesImparfaites: id })),
  ]);
}

/** LECTEUR UNIQUE de la Colère qu'appelle un Test de Prière de `c`, réussi ou non : sa Maladresse (`maladresse`), ou le dé des
 *  unités de son dé naturel `de` (`null` : aucun dé) sous ses Points de Péché, ou ceux d'avant le Test (`peche`), que son tirage ajoute alors aussi. LDB 40 l.36, l.46 */
export function jouerLaColereDuTest(get: Get, set: SetFn, c: Combatant, { de, maladresse, peche: avant }: { de: number | null; maladresse: boolean; peche?: number }, opts?: OptionsDeLImparfaite): EntreeDuJournal[] {
  const peche = avant ?? c.sinPoints ?? 0;
  const unites = maladresse || !de ? null : uniteDeLaColere(de, peche);
  if (!maladresse && unites === null) return [];
  return [
    ...(unites === null ? [] : [entreeDEtapeDuSort({ etape: 'colere', lanceur: { id: c.id, nom: nomDe(c) }, unites, peche })]),
    ...applyMiscast(get, set, c, 'colere', { ...opts, ...(avant !== undefined ? { peche: avant } : {}) }),
  ];
}

/** `applyMiscast`, et ce qu'il est advenu de l'Imparfaite : évitée, à décider par le lanceur (`imparfaiteAIgnorer`), ou subie. */
function declencherLImparfaite(get: Get, set: SetFn, caster: Combatant, severity: MiscastSeverity, opts?: OptionsDeLImparfaite): { lignes: EntreeDuJournal[]; issue: 'evitee' | 'aDecider' | 'subie' } {
  if (opts?.sujets && !opts.sujets.length) return { lignes: [], issue: 'evitee' }; // EDOC 13 l.232
  // CRB 070 l.127-129
  const relevee = severity === 'mineure' && politiqueDIncantation('influenceCorruptrice', get().catalogue).tableRelevee && castNearCorruption(get, caster);
  let due: MiscastSeverity = relevee || (severity === 'mineure' && opts?.toutesMajeures) ? 'majeure' : severity;
  const lignes: EntreeDuJournal[] = [];
  // LDB 46 l.111 ; CRB 070 l.43
  if (opts?.componentDowngrade && !opts.sansRemede && due !== 'colere') {
    const downgraded = componentDowngrade(due);
    if (downgraded === null) return { lignes: [entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee' })], issue: 'evitee' };
    due = downgraded;
    lignes.push(entreeDEtapeDuSort({ etape: 'imparfaiteDegradee', lanceur: { id: caster.id, nom: nomDe(caster) } }));
  }
  const ignoree = !opts?.sansRemede && (severity === 'mineure' || due === 'mineure') ? maladresseIgnoree(get, set, caster) : null;
  // Ce que le lanceur ignore, ceux de sa zone le subissent. EDOC 13 l.232
  const sujets = ignoree ? autresSujets(caster, opts?.sujets) : opts?.sujets;
  if (ignoree) {
    lignes.push(ignoree);
    if (!sujets?.length) return { lignes, issue: 'evitee' };
  }
  // TT 11 l.23
  const propre = due === 'mineure' || due === 'majeure' ? opts?.domaineDesImparfaites : undefined;
  const table = entreeDe('domains', propre, get().catalogue)?.contrecoup?.imparfaites?.table.id;
  const mod = (opts?.mod ?? 0) + (propre === undefined ? 0 : ajoutDeLaFoule(get(), caster, propre, get().catalogue));
  const ctx: PendingMiscastStep = {
    casterId: caster.id, severity: due,
    ...(opts?.sort ? { sort: opts.sort } : {}),
    ...(opts?.sortSubi ? { sortSubi: opts.sortSubi } : {}),
    ...(mod ? { mod } : {}),
    ...(table === undefined ? {} : { table }),
    ...(opts?.dr === undefined ? {} : { dr: opts.dr }),
    ...(opts?.corruptionParTirage ? { corruptionParTirage: opts.corruptionParTirage } : {}),
    ...(opts?.epargneDeCorruption ? { epargneDeCorruption: opts.epargneDeCorruption } : {}),
    ...(sujets ? { sujets } : {}),
    ...(opts?.suppressReveal ? { suppressReveal: true } : {}),
    ...(opts?.targetIds?.length ? { targetIds: opts.targetIds } : {}),
    ...(opts?.divinite ? { divinite: opts.divinite } : {}),
    ...(opts?.peche !== undefined ? { peche: opts.peche } : {}),
    ...(opts?.inscription ? { inscription: opts.inscription } : {}),
    ...(opts?.composantJusqua !== undefined && !opts.sansRemede && due !== 'colere' ? { composantJusqua: opts.composantJusqua } : {}),
  };
  const objet = due === 'mineure' && !opts?.horsDuTest && !opts?.sansRemede && !ignoree
    ? objetChargeDe(caster, 'imparfaiteMineureIgnoree', objetDuNarratif(get().campaignNarratif, get().catalogue), get().gameTime, get().catalogue)?.objet : undefined;
  if (objet) {
    pushChoice(set, (index) => ({
      id: `imparfaiteAIgnorer-${caster.id}-${index}`, kind: 'imparfaiteAIgnorer', actorId: caster.id, icon: 'feu/explosif',
      label: tr('step.imparfaiteAIgnorer', { objet: dataLabel(objet.label) }),
      options: [{ key: 'ignorer', label: tr('step.imparfaiteAIgnorer.ignorer') }, { key: 'subir', label: tr('step.imparfaiteAIgnorer.subir') }],
      defaultChoice: 'ignorer', incantationImparfaite: ctx, meta: { differeLaSuite: true },
    }));
    return { lignes, issue: 'aDecider' };
  }
  if (ctx.sortSubi) return { lignes: [...lignes, ...emitMiscastTriggered(get, set, caster, ctx.sort), ...lancerLeSortGaranti(get, set, caster, caster, ctx.sortSubi.id)], issue: 'subie' };
  // Le tirage de la table est une étape à TABLE, poussée NON RÉSOLUE (#1426) : aucun effet n'est
  // appliqué avant que le DERNIER dé ne tombe (relances comprises), et il tombe au RANG de l'étape.
  // Ce qu'il advient de l'étape appartient au socle (`cascade.poserLeCurseur`) : fenêtre pour le
  // siège qui tient le LANCEUR (c'est SON Imparfaite), résolution d'office si nul siège ne le tient —
  // l'option « Dés fixés » n'y ajoute que la POSE. Le +10 par Point de Péché de la Colère
  // (LDB 40 l.46) est lu par la table au MOMENT du jet (`TableStepDef.modVivant`).
  //
  // La porte est celle de la séquence de COMBAT (`pushStep`), comme la révélation qui la dénoue et
  // le Test imbriqué qui la suit (`testDeclenche` → `pushCombatStep`) : le sous-arbre d'un contrecoup
  // tient dans UNE séquence. Hors combat, une séquence d'un autre `purpose` en vol est donc PARQUÉE
  // puis reprise — doctrine du slot, jamais un écrasement.
  pushStep(set, (index) => etapeDImparfaite(get, caster, miscastTableSpec(caster, ctx, `miscast-table-${caster.id}-${index}`, get().catalogue)), 'combat');
  return { lignes: severity === 'complication' ? lignes : [...lignes, ...emitMiscastTriggered(get, set, caster, ctx.sort)], issue: 'subie' }; // l'Imparfaite EST déclenchée, seule sa ligne reste à tirer
}

/** DÉNOUEMENT de l'étape à table (applier `tableDIncantationImparfaite`) : ops immédiats et expiation
 *  du Péché, Corruption du tirage, étape de révélation, puis les ops qui attendent un dé et le Test imbriqué. Le déclencheur
 *  `onMiscast` n'est PAS ici : il vaut par ÉVÉNEMENT d'Imparfaite, donc au site d'`applyMiscast`
 *  (`emitMiscastTriggered`) — une Multiplication d'infortune dénoue DEUX fois. */
function finishMiscast(get: Get, set: SetFn, caster: Combatant, ctx: PendingMiscastStep, m: MiscastResult, cat: Catalogue): { applique: Applique; affichee: boolean } {
  const { severity } = ctx;
  const { tirage } = m;
  const entreeDuTirage: EntreeDuJournal = { sorte: 'fiasco', tirage };
  /** Le nom de la rangée tirée, source des effets qu'elle pose. */
  const rangee = refLabel(tirage.rangee.category, { id: tirage.rangee.id }, undefined, cat);
  const lines: EntreeDuJournal[] = [entreeDuTirage];
  // La révélation porte les faits, et les autres entrées.
  const revealLines: EntreeDuJournal[] = [entreeDuTirage];
  const absorber = (a: Applique): void => {
    lines.push(...a);
    revealLines.push(...a.filter((e) => e.sorte !== 'fait'));
  };
  // Ops IMMÉDIATS de la rangée (États, Blessures et leur mitigation DÉCLARÉE, Corruption,
  // pénalités/blocages d'incantation, réduction à 0) — applicateur unique, AVANT le Test imbriqué
  // que la même rangée porte (LDB 46 l.55-75, LDB 40 l.56-89).
  /** Contexte d'application des ops de la rangée. */
  const { ctx: opsCtx, metres } = cadrerLeContrecoup(m, caster, {
    idNeuf: get().forgerUnId,
    auteurId: null,
    label: rangee,
    now: get().gameTime,
    // ANCRAGE DE RÈGLE des effets posés par le contrecoup : la RANGÉE tirée (`tirage.rangee`, l'autorité de
    // ligne) — sans lui, la pastille d'un effet durable (« Purifier la chair », `LDB 40 l.75`) s'afficherait nue, sans fiche ni popover.
    source: miscastRowSource(tirage.rangee.id),
    catalogue: cat,
    ...(ctx.divinite ? { divinite: ctx.divinite } : {}),
    ...(ctx.sort ? { sortDuContrecoup: ctx.sort } : {}),
    ...(ctx.dr === undefined ? {} : { issue: issueDeMarge(ctx.dr) }),
    ...crochetsDeCorruption(get, set), ...crochetsDeBlessure(get, set), ...campAdvantageHooks(get), ...crochetDuSol(get, set),
    ...crochetsDInvocation(get, set), ...crochetDePoussee(get, set), ...crochetDeZone(get, set), onChoixDOp: crochetDuChoixDOp(get, set),
  });
  /** Par éprouvé, ce qui se joue une fois la rangée révélée : ses ops qui attendent un dé de la porte, puis son Test. */
  const suites = new Map<string, { cible: Combatant; ctx: OpsCtx; etapes: Flow[] }>();
  const remettre = (cible: Combatant, ctx: OpsCtx, etape: Flow): void => {
    const suite = suites.get(cible.id) ?? { cible, ctx, etapes: [] };
    suite.etapes.push(etape);
    suites.set(cible.id, suite);
  };
  const jouer = (cible: Combatant, ops: GameOp[], ctx: OpsCtx): void => {
    absorber(sansObjetDeLaRangee(cible, ops, ctx));
    if (demandesDeDes(ops, cible, ctx).length) remettre(cible, ctx, { kind: 'effet', effet: { type: 'ops', on: 'target', ops } });
    else absorber(applyOps(cible, ops, ctx));
  };
  // CRB 070 l.173, l.196, l.207, l.209 ; EDOC 13 l.232
  const porteurs = ctx.sujets ? ctx.sujets.map((id) => actorIn(get(), id)).filter((c): c is Combatant => !!c && !c.dead) : [caster];
  const eprouves = porteurs.flatMap((porteur) => {
    const { autour } = m;
    if (!autour) return [{ cible: porteur, ctx: opsCtx }];
    if (autour.auLanceur) jouer(porteur, autour.auLanceur, opsCtx);
    const { vises, aire } = autourDe(get, porteur, metres, (c) => !c.dead && !isInanimate(c) && (!!autour.centreCompris || c.id !== porteur.id)
      && (!autour.onlyGroups || autour.onlyGroups.some((g) => groupMatch(g, groupesDe(c, cat), cat)))
      && (!autour.parmi || evalCondition(autour.parmi, combatConditionCtx(c, { caster: porteur, catalogue: cat }), cat)));
    if (!vises.length && autour.siPersonne) jouer(porteur, autour.siPersonne, opsCtx);
    return vises.map((cible) => ({ cible, ctx: { ...opsCtx, caster: porteur, auteurId: porteur.id, ...(aire ? { aire } : {}) } }));
  });
  const epargnees = epargnerLaCorruption(m.ops, Math.max(0, (ctx.epargneDeCorruption ?? 0) - (ctx.corruptionParTirage ?? 0))).ops;
  for (const e of eprouves) jouer(e.cible, e.cible.id === caster.id ? epargnees : m.ops, e.ctx);
  // LDB 40 l.46
  if (severity === 'colere') absorber(applyOps(caster, [{ op: 'sinMod', amount: -1 }], opsCtx));
  // « vos cibles » (LDB 40 l.64) : les cibles de l'incantation, le lanceur en contexte (sa divinité).
  if (m.targetOps.length) {
    const cibles = (ctx.targetIds ?? []).map((id) => actorIn(get(), id)).filter((c): c is Combatant => !!c);
    if (!cibles.length) {
      const perdue = entreeDeConsequencePerdue(opsCtx.source ? { entite: opsCtx.source } : { libelle: rangee }, 'cible');
      lines.push(perdue);
      revealLines.push(perdue);
    }
    for (const c of cibles) jouer(c, m.targetOps, { ...opsCtx, caster, auteurId: caster.id });
  }
  // Le jet de CETTE étape ; ceux des étapes de relance ont été comptés par l'applier. LDB 49 l.5
  absorber(corruptionDuTirage(get, set, caster, ctx));
  // « Un jet = une modale » : le héros voit la conséquence (Colère/Imparfaite) INLINE dans la séquence
  // partagée (étape d'affichage). `suppressReveal` est un paramètre d'appel qu'AUCUN appelant ne pose
  // aujourd'hui (Focalisation interrompue comprise) — cf. #942, ticket de suite.
  const affichee = agitEnHeros(get(), caster) && !ctx.suppressReveal;
  if (affichee) {
    const colere = severity === 'colere';
    const title = tr(colere || severity === 'complication' ? LIBELLE_DE_GRAVITE[severity] : 'step.incantationImparfaite');
    // Charge riche `reveal` (table : dé + lignes) — comme le Critique ; le dé reste observable (Péché +10).
    const reveal: RevealEntry = { kind: 'incantationImparfaite', title, dice: tirage.jet, lines: revealLines, subjectId: caster.id };
    // FOLD : l'Imparfaite/Colère est une ÉTAPE de la cascade d'incantation ACTIVE (parité avec le
    // Critique d'attaque, appendu via pushReveal) — plus une cascade SÉPARÉE. L'append vise la
    // cascade `purpose:'combat'` en cours (jet d'incantation), ou démarre « Conséquences » si aucune
    // (Focalisation interrompue suppressReveal / contextes hors-cast) — la MÊME séquence que l'étape
    // à table qu'elle dénoue et que le Test imbriqué qui la suit. Le mint de révélation
    // (`revealToStep`) monte l'étape ; l'en-tête de la RANGÉE est plus court que le titre de la
    // charge, et son icône dit la sévérité — d'où les deux surcharges.
    pushCombatStep(set, (index) => revealToStep(reveal, index, {
      label: colere || severity === 'complication' ? title : tr('step.imparfaite'),
      icon: colere ? 'magie/puissance' : 'feu/explosif',
      faits: faitsDe(lines),
    }));
  }
  // Les ops aux dés, puis le Test imbriqué de l'entrée (« Résistance ou Sonné ») — résolu CADENCE-AWARE par l'exécuteur de Flow
  // UNIQUE, APRÈS les ops de la rangée et l'étape de révélation : un lanceur HÉROS manuel le subit comme une
  // étape de cascade INFLUENÇABLE (Chance/Pacte/Résilience), appendue à la cascade d'incantation active ;
  // un ENNEMI/cadence auto le jette inline. Plus de jet imbriqué silencieux (fin du goal « aucun jet
  // silencieux héros »). `onFailHard` (Purifier la chair −4 DR → Inconscient) est honoré dans la branche
  // d'échec via la Condition Flow `slThreshold ≤ −4` (cf. `mkTest`).
  if (m.testFlow) for (const e of eprouves) remettre(e.cible, e.ctx, m.testFlow);
  for (const { cible, ctx: situe, etapes } of suites.values()) runCombatFlow({ get, set, target: cible, caster, label: rangee, opsCtx: situe }, { kind: 'sequence', etapes });
  if (m.sortAuHasard) lines.push(...pousserLeSortAuHasard(get, set, caster, ctx, valeurSansTirage(m.sortAuHasard.radiusMeters, caster, cat)));
  // Le journal reçoit le dénouement ICI, que la révélation le montre ou non (#4787) ; `affichee` : l'étape de
  // révélation PORTE ces lignes et ces faits, l'appelant en cascade ne les montre pas une seconde fois.
  journaliser(get, set, lines, 'information', { actorId: caster.id });
  return { applique: lines, affichee };
}

/** Dénoue le contrecoup `resultat` dont la durée et le rayon sont tombés (`finishMiscast`) : un événement à lui seul. */
export function denouerLeContrecoup(get: Get, set: SetFn, { contrecoup, resultat }: Extract<Cloture, { verbe: 'denouerLeContrecoup' }>): ReturnType<typeof finishMiscast> {
  const caster = garanti(porteurParId(get(), contrecoup.casterId), contrecoup.casterId, 'lanceur du contrecoup');
  const fin = dansUnEvenement(() => finishMiscast(get, set, caster, contrecoup, resultat, get().catalogue), true);
  set(touchActors(get()));
  return fin;
}

/** Jet d'attaque (verbe `lancer` du flux `attaque`, `FLOWS.attaque.onRoll`). */
export function lancerLAttaque(get: Get, set: SetFn, jeter: Jeteur): void {
  const { battle, pendingAttack: pa } = get();
  if (!pa) return;
  const attacker = porteurParId(get(), pa.attackerId);
  const target = porteurParId(get(), pa.targetId);
  if (!attacker || !target) return;
  // « Des deux armes » tient aussi l'arme de la main secondaire ; la principale est éprouvée à la déclaration
  // (`openAttackCascade`). AA 07 l.117 ; LDB 10 l.767-773
  const seconde = pa.dualMode && !pa.secondeMainEprouvee ? paireDeLaDoubleFrappe(get, attacker)?.secondaire : undefined;
  if (seconde?.uid && attackHandGate(attacker, seconde.uid)) return testerLaMain(get, set, attacker, 'secondaire', { mode: 'deuxArmes' });
  // L'arme réglée dans la fenêtre change ceux que le coup atteint. LDB 40 l.29-31
  const passe = pa.suite?.passe ?? franchirLaPorte(get, set, attacker, atteintsDeLAttaque(get, pa).map(agressionDe), { verbe: 'jetLancer', args: ['attaque'] }, pa.cleave ? { enchaine: true } : {});
  if (!passe) return;
  const weapon = attackWeaponOf(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, battle, attacker, target, pa, get().catalogue);
  surprendreParLInvisible(get, attacker, target);
  applyIncomingMeleeAdvantage(get, attacker, target, weapon); // +1 Avantage si cible Sonnée (LDB 16 l.125), avant le jet
  const prix = pa.tourbillon ? tourbillonOffert(get()) : undefined;
  const octroi = pa.manoeuvre ? manoeuvreOfferte(get()) : undefined;
  if (weapon.manoeuvre?.acquisAdversesSuspendus) target.activeEffects = sansSesAcquis(target, weapon.manoeuvre).activeEffects; // AA 12 l.30
  const jet = jeterLAttaqueEnAttente(get, pa, attacker, target, weapon, jeter);
  if (!jet) {
    target.activeEffects = avecSesAcquis(target).activeEffects;
    if (controlsCombatant(get(), attacker)) refuserGeste(get, set, refusDuJetNul(get, attacker, target, weapon, pa.tirImmobile));
    sortirDeLHote(get, set, { pendingAttack: null }, () => { if (pa.suite) return poursuivreSansLeCoup(get, set, attacker, pa.suite); });
    return;
  }
  const impose = pa.deImpose === undefined ? undefined : tirImposeEnAttente(get());
  if (impose) enfilerAuJournal(get, set, payerLaCharge(get, set, attacker, impose), attacker.id);
  // DPG 21 l.203
  const depense = prix === undefined ? null : varierLaReserve(attacker, 'fortune', -prix);
  if (depense) journaliser(get, set, [entreeDeFait(attacker, depense)], 'information', { actorId: attacker.id });
  // AA 12 l.9, l.28
  if (octroi) {
    const sortie: Applique = [];
    const usees = removeActiveEffects(attacker, (e) => e === octroi.effet, sortie, get().catalogue);
    journaliser(get, set, [...usees.map((e) => finDEffet(attacker, e)), ...sortie], 'information', { actorId: attacker.id });
  }
  const distanceTiles = weapon.type === 'distance' ? distanceDeLAttaque(get(), attacker, target, weapon, get().catalogue) : distanceDeCombat(get().scene, attacker, target, get().catalogue);
  set({ pendingAttack: { ...pa, passe, ...jet, distanceTiles } });
}

/** Renoncer à l'incantation (verbe `annuler` du flux `incantation`, `FLOWS.incantation.onCancel`). */
export function renoncerALIncantation(get: Get, set: SetFn): void {
  const pc = get().pendingCast;
  if (!pc) return;
  // Un jet lancé n'arrive ici que sa zone en pose (`FLOWS.incantation`, `clotures.annuler`). LDB 47 l.15, l.28
  if (zoneEnPose({ pendingCast: pc, pendingSiegeAim: null, pendingZoneADeplacer: null })) return renoncerALaPose(get, set);
  // TERMINAL : ferme data + cascade-hôte par la sortie d'hôte (#4006).
  sortirDeLHote(get, set, { pendingCast: null }, () => {});
}

/** Dépose la zone en cours sur `pt` — dispatch par source (chaque consommateur garde ses gates). */
export function commitPlacedZone(get: Get, set: SetFn, pt: Pt): void {
  const pz = placingZoneOf(get(), get().catalogue);
  if (!pz) return;
  switch (pz.source) {
    case 'incantation': cloreLesJets(FLOWS.incantation, get, set, () => castCommitZone(get, set, pt)); return;
    case 'deplacement': {
      const deplacee = get().pendingZoneADeplacer;
      if (!deplacee || !placedZoneValidAt(get, pz, pt)) return;
      const siennes = zonesDuLancer(get().battle, deplacee), suivante = deplacee.zoneId === undefined ? undefined : siennes[siennes.findIndex((z) => z.id === deplacee.zoneId) + 1]?.id;
      set({ pendingZoneADeplacer: suivante === undefined ? null : { ...deplacee, zoneId: suivante } });
      journaliser(get, set, deplacerLesZones(get, set, deplacee, pt), 'sort', { actorId: deplacee.casterId });
      return;
    }
    case 'siege': get().poserLePointDImpact(pt); return; // pilonnage indirect → ouvre la modale de tir sur la case
    default: pz.source satisfies never;
  }
}

/** POSE de la zone d'un SORT (après le jet et la Surincantation) : gates portée (LDB 47) + Ligne
 *  de Vue vers le point (LDB 46 l.121) et de la case (`refusSurLaCase`), puis applique le MÊME jet à tous les combattants du
 *  rayon FINAL (`resoudreLeSortDeZone`), zone vide comprise. Un occupant qui exige un Test avant un acte hostile
 *  (`testAvantLHostilite`) le fait jeter avant ; manqué, il n'est pas visé. TOS 28 l.13, l.190 */
export function castCommitZone(get: Get, set: SetFn, pt: PoseDeZone['centre']): void {
  const pc = get().pendingCast;
  const battle = get().battle;
  if (!pc?.zone || !pc.result || !battle) return;
  const { zone } = pc;
  const poser = (ou: { center?: Pt } = {}): void => set({ pendingCast: { ...pc, zone: { ...zone, ...ou, placing: false } } });
  const caster = inBattleId(battle, pc.casterId);
  const spell = effectiveSpellOf(pc, caster, get().catalogue);
  if (!caster?.pos || !spell) return;
  const ancrage = ancreDeLaZdE(spell);
  const res = pc.result;
  if (ancrage === 'target' || !castAfterCrit(res, pc.critChoice)) return;
  // Un Test ou un dé dû passe avant la pose, qu'il peut changer. HEPG 42 l.95, l.163
  if (epreuveDue(pc, caster, get().catalogue) || deDuSortDu(spell, caster, get().catalogue)) {
    poser();
    get().jetValider('incantation');
    return;
  }
  const centre = centreDirectDeLaZone(get, spell, caster, undefined) ?? poseDuSort(get, pt);
  const forme = garanti(formeDuLancer(get(), pc, spell, caster, get().catalogue), spell.id, 'forme de la Zone d’Effet');
  const range = porteeDeLaVisee(forme, spell, caster, pc.overcast?.range ?? 0, echelleDe(get().scene), get().catalogue);
  const refus: RaisonDuRefus | null = ancrage !== 'caster' && range != null && distanceEntre(echelleDe(get().scene), caster.pos, centre) > range
    ? { motif: 'zoneHorsDePortee', sort: { id: spell.id }, portee: range, ...echelleDuFait(get().scene) }
    : ancrage !== 'caster' && castSightBlocked(get, caster, centre) ? { motif: 'sansLigneDeVue', sort: { id: spell.id } }
      : refusSurLaCase(get(), caster, spell, centre);
  if (refus) {
    castRefused(get, set, caster, refus);
    return;
  }
  const { cases, vises } = visesDeLaPose(get(), pc, caster, spell, forme, centre);
  const apresSaPose = agitApresSaPose(spell);
  const coup: CoupRetenu = { mode: 'incantation', ...(ancrage === 'point' ? { pose: { ...pt } } : {}) };
  const passe = franchirLaPorte(get, set, caster, faitsDuSort(caster, vises, spell, get().catalogue, pc.formeChoisie), coup);
  if (passe === 'attend' || passe === 'perdu') {
    jouerFlowEntier(coupNonParti(get, set, caster, coup, passe));
    return;
  }
  const garde = !apresSaPose && spellIsOffensive(spell, get().catalogue) ? vises.find((c) => !pc.gardes?.[c.id] && testAvantLHostilite(caster, c)) : undefined;
  if (garde) {
    sortirDeLHote(get, set, { pendingCast: { ...pc, zone: { ...zone, autoCenter: { ...centre }, placing: false }, counterspellRouted: true } }, () => {
      pushStep(set, () => etapeDeProtection(get, caster, garde, { sortRetenu: { spellId: spell.id, enZone: true } }), 'combat');
      pushHost(get, set, (index) => hoteDIncantation(get, caster, `incantation-${caster.id}-${index}`));
    });
    return;
  }
  const pose = { centre: { ...centre }, cases, forme };
  poser({ center: { ...centre } });
  if (!apresSaPose && !zonesDuSort(spell, caster, get().catalogue).length) bus.emit(EVT.ANIM_AOE, { de: caster.id, centre: { ...centre }, tiles: cases, sort: spell.id, ...domaineDe(spell) });
  resoudreLeSortDeZone(get, set, passe, pc, caster, spell, res, apresSaPose ? [] : vises, pose);
}

/** Le lanceur renonce à ce que son sort jeté enfreindrait : les cibles que la Surincantation ajoute d'abord, puis toutes. Joué une
 *  fois rendu le geste en cours (`chainStep`, l'hôte du sort dans sa séquence), dont la clôture (`cloreLesJets`) laisse l'issue du
 *  Test à la sienne. LDB 40 l.25-31 ; LDB 41 l.76 */
export function renoncerAuLancement(get: Get, set: SetFn): void {
  chainStep(get, () => {
    const { pendingCast: pc } = get();
    const caster = pc?.result ? actorIn(get(), pc.casterId) : undefined;
    if (!pc || !caster) return;
    if (pc.extraTargetIds?.length) {
      set({ pendingCast: { ...pc, extraTargetIds: [] } });
      return reprendreLeClic(get, caster.id, () => get().jetValider('incantation'));
    }
    renoncerALaPose(get, set);
  });
}

/** Le lanceur renonce à toute cible de son sort jeté, zone à poser comprise : il se résout sans elles, l'issue de son Test
 *  jouée (`cloreLesJets`). LDB 47 l.28 */
function renoncerALaPose(get: Get, set: SetFn): void {
  const pc = get().pendingCast;
  if (!pc?.result) return;
  const caster = actorIn(get(), pc.casterId);
  const spell = effectiveSpellOf(pc, caster, get().catalogue);
  if (!caster || !spell) return;
  const passe = franchirLaPorte(get, set, caster, faitsDuSort(caster, [], spell, get().catalogue, pc.formeChoisie), { verbe: 'jetAnnuler', args: ['incantation'] }, { enchaine: true });
  const { result } = pc;
  if (passe) cloreLesJets(FLOWS.incantation, get, set, () => resoudreLeSortDeZone(get, set, passe, pc, caster, spell, result, [], null));
}

/** Résout la tentative d'un Sort de ZONE sur `targets`, vides pour une zone jamais posée ou posée dans le
 *  vide (LDB 47 l.28), `pose` nulle quand le lanceur y renonce : la sortie d'hôte de l'incantation (#4248, #4429), dont `applyCast` est la suite. Le tour de
 *  l'IA reprend au dénouement de la séquence de l'hôte (`dispatchCascadeDone`). */
export function resoudreLeSortDeZone(
  get: Get, set: SetFn, passe: LaissezPasser, pc: PendingCast, caster: Combatant, spell: NonNullable<ReturnType<typeof effectiveSpellOf>>,
  res: CastResult & Partial<MissileResult>, targets: readonly Combatant[], pose?: PoseCouverte | null,
): void {
  const premiere = targets.find((t) => projectileFrappe(caster, spell, t, get().gameTime, get().catalogue));
  const r1 = pc.missile && res.cast && premiere ? evaluateMissile(caster, premiere, spell, res, undefined, undefined, get().catalogue) : res;
  const ocDur = overcastDurationParts(overcastSourceOf(spell), pc.overcast?.duration ?? 0, get().catalogue);
  sortirDeLHote(get, set, { pendingCast: null }, () => dansUnEvenement(() => applyCast(get, set, passe, caster, targets, spell, r1, pc.missile, pc.critChoice, {
    durationMult: ocDur.mult,
    durationBonusRounds: ocDur.bonusRounds,
    overcastDurationSteps: pc.overcast?.duration ?? 0,
    drDOption: pc.overcast?.option ?? 0,
    formeChoisie: pc.formeChoisie,
    overcastDamageSteps: pc.overcast?.damage ?? 0,
    overcastZoneSteps: pc.overcast?.zone ?? 0,
    overcastRangeSteps: pc.overcast?.range ?? 0,
    optionsDeSurincantation: pc.optionsDeSurincantation,
    chosenTableRolls: pc.chosenTableRolls,
    pose,
    rituel: pc.rituel,
    libre: pc.libre,
    aidants: pc.soutien?.ids,
    drDeSurincantation: drDeSurincantation(caster, pc, spell, get().catalogue),
  }), true));
}

/** Lancer GARANTI de l'Effet d'auteur `castSpell` `mode:'forcerLaReussite'` (#98) et du Sort qu'une Imparfaite détourne
 *  (`pousserLeSortAuHasard`) : aucun jet, DR = NI, sur `target` et, en combat, sur les autres occupants de sa ZdE. Un Projectile
 *  magique les touche (`appliquerTouchePourCible`), un autre Sort se joue par `jouerLeSortLance`, puis l'incantation
 *  garantie se dit. Les dés dus par le Sort tombent d'abord (`pousserLeDeDuSort`), qui reprennent le lancer. LDB 46 l.101 */
export function lancerLeSortGaranti(get: Get, set: SetFn, caster: Combatant, target: Combatant, spellId: string, des?: SortJoue['desDuSort']): EntreeDuJournal[] {
  const spell = resolveSpell(spellId, get().catalogue);
  if (!spell) return [];
  const joue: SortJoue = { ...choixDuLanceur(spell, optionDeDepart(get(), caster, target, spell)), ...(des ? { desDuSort: des } : {}) };
  const ni = niSansFocalisation(joue, caster, magieDuLieu(get(), caster), get().catalogue);
  if (ni === undefined && !castInfoIsPrayer(spell)) {
    castRefused(get, set, caster, { motif: 'rituelNoFormula', sort: { id: spell.id } });
    return [];
  }
  if (deDuSortDu(joue, caster, get().catalogue, true)) {
    pousserLeDeDuSort(set, caster, joue, get().catalogue, { casterId: caster.id, targetId: target.id, spellId, ...(des ? { des } : {}) });
    return [];
  }
  const sl = ni ?? 0;
  const voisins = voisinsDeLaZone(get, caster, joue, centreDirectDeLaZone(get, joue, caster, target) ?? target.pos, [target], 0);
  return [...(toucheSansJet(joue)
    ? toucherDuSortGaranti(get, set, caster, [...hebergerLesCibles(get, set, [target, ...voisins])], joue, sl)
    : jouerLeSortLance(get, set, caster, target, spell, sl, des, voisins)), entreeDIncantation(caster, spell, { id: 'lance', dr: sl, garanti: true })];
}

/** Touche `cibles` du Projectile magique `spell` lancé sans jet au DR `sl`, à une seule Localisation (`desDuSort.localisation`). LDB 46 l.101 */
function toucherDuSortGaranti(get: Get, set: SetFn, caster: Combatant, cibles: readonly Combatant[], spell: SortJoue, sl: number): EntreeDuJournal[] {
  const cat = get().catalogue;
  const roll = spell.localisation ? 0 : garanti(spell.desDuSort?.localisation, spell.id, 'dé de Localisation du Projectile garanti');
  const res: CastResult = { cast: true, sansTest: true, roll, target: 0, base: 0, sl: issueAgregee(sl, true).sl, isCritical: false, isFumble: false };
  const sourceSpell = sourceDuSort(get(), spell, caster, 0, cat);
  return toucherLesCouverts(get, set, caster, {
    casterId: caster.id, spell, res, margeSurLeNi: 0, critWound: false, duree: dureeDuLancer(get, caster, spell, sl), overcastDamageSteps: 0, overcastDurationSteps: 0, drDOption: 0, ...(sourceSpell ? { sourceSpell } : {}),
  }, cibles.filter((t) => projectileFrappe(caster, spell, t, get().gameTime, cat)));
}

/** Le Sort du contrecoup `ctx` se lance (`lancerLeSortGaranti`) sur l'un de ceux qui se tiennent à `metres` de `caster`, lui
 *  compris, tiré à la porte des dés ; seul, il en est la cible. TT 11 l.70 */
function pousserLeSortAuHasard(get: Get, set: SetFn, caster: Combatant, ctx: PendingMiscastStep, metres: number): EntreeDuJournal[] {
  const cat = get().catalogue;
  const sort = garanti(ctx.sort, caster.id, 'Sort du contrecoup');
  const candidats = autourDe(get, caster, metres, (c) => !c.dead && !isInanimate(c)).vises;
  if (candidats.length < 2) return lancerLeSortGaranti(get, set, caster, caster, sort);
  pushDie(set, {
    id: `sortAuHasard-${caster.id}`, kind: 'sortAuHasard', actorId: caster.id, icon: 'feu/explosif', spec: { n: 1, sides: candidats.length },
    label: tr('eff.ciblage.cible', { label: refLabel('spells', { id: sort }, undefined, cat), candidats: candidats.map((c, i) => `${i + 1} ${nomDe(c)}`).join(', ') }),
    meta: { sort, candidats: candidats.map((c) => c.id) },
  }, revealPurpose('sequence', false));
  return [];
}

/** Le crochet d'une op `wounds` à `projectile` : le Sort qui joue l'op touche `cible` d'un Projectile magique, de son lanceur et au DR
 *  du lancer, par la même touche qu'au lancer (`appliquerToucheDeProjectile`). LDB 46 l.101 ; VDM 10 l.518 */
export const crochetDuProjectile = (get: Get, set: SetFn): Required<Pick<OpsCtx, 'onProjectile'>> => ({
  onProjectile: (cible, op, { degats, lieu }, ctx, sortie) => {
    const cat = get().catalogue;
    const lancer = garanti(lancerDe({ spell: ctx.sourceSpell, source: ctx.source }), ctx.sourceSpellId, 'Sort qui émet le Projectile');
    const sort = garanti(resolveSpell(lancer.spellId, cat), lancer.spellId, 'Sort qui émet le Projectile');
    const caster = actorIn(get(), lancer.casterId);
    if (!caster) {
      sortie.push(entreeDeConsequencePerdue({ entite: { kind: 'sort', id: sort.id } }, 'cible'));
      return 0;
    }
    if (immuniseAuSort(cible.traits, { family: sort.family, domaine: domaineDuLancement(caster, sort, cat) }, cat)) {
      sortie.push(entreeDeSansObjet(nomDe(cible), { motif: 'immuniteAuxSorts', sort: sort.id }));
      return 0;
    }
    const spell = sortDuProjectile(sort, op, degats);
    // Le DR figé du lancer porte déjà la Résistance à la Magie de qui l'a reçu (`drDuSortContre`). LDB 85 l.302
    const zoneTalentMod = talentSpellDRMod(cible, cat);
    const { sl } = issueDeMarge((ctx.drDIncantation ?? 0) - spellDRModFor(cible, zoneTalentMod, cat));
    const overcastDamageSteps = ctx.overcastDamageSteps ?? 0;
    const res: CastResult = { cast: true, roll: ctx.jet?.roll ?? 0, target: 0, sl, isCritical: false, isFumble: false };
    const mres = evaluateMissile(caster, cible, spell, res, lieu, overcastDamageSteps, cat);
    markAttacked(caster, cible);
    const touche: ToucheDeProjectile = {
      casterId: caster.id, de: caster.id, targetId: cible.id, spell, mres, zoneTalentMod, critWound: false, margeSurLeNi: sl,
      overcastDamageSteps, overcastDurationSteps: 0, drDOption: 0,
    };
    const appliquee = dansUnEvenement(() => appliquerToucheDeProjectile(get, set, { ...touche, ...nouvelleLocalisationDuProjectile(touche, cible, cat) }), true);
    sortie.push(...appliquee.lignes);
    return appliquee.blessures;
  },
});

/**
 * LA TOUCHE d'un Projectile magique, APPLIQUÉE (#1508) — HISSÉE hors de la closure d'`applyCast` pour
 * être RÉ-ENTRANTE : la sauvegarde « 1d10 ≥ Indice » se joue à la porte (étape par cible, push SYNCHRONE :
 * la boucle multi-cibles de l'appelant continue), et l'applier de l'étape RAPPELLE cette fonction avec la
 * décision — exactement comme `resolveDeviation` rappelle `applyAttackResult` avec le Critique construit.
 * Sa charge est de la DONNÉE (`ToucheDeProjectile`) : elle voyage sur l'étape.
 *
 * RAMENE ses lignes de journal : l'appelant les place INLINE dans son `logLines` (application immédiate),
 * l'applier en fait les conséquences de l'étape (reprise). Aucune mutation avant la sauvegarde.
 *
 * Elle rend AUSSI son `issue` : une touche SUSPENDUE n'a rien appliqué, et ce que l'appelant fait APRÈS
 * elle (le rebond d'« Attaques en chaîne ») ne se joue qu'à la reprise.
 *
 * Ses Blessures critiques passent par le plan et l'application PARTAGÉS avec le coup d'arme
 * (`planifierLesCritiques`, `appliquerLesCritiques`) ; une fenêtre de Critique la ré-entre avec ses
 * décisions (`ch.critiques`), sur la touche déjà passée par les sauvegardes.
 */
function appliquerToucheDeProjectile(get: Get, set: SetFn, ch: ToucheDeProjectile): ToucheAppliquee {
  const lignes: EntreeDuJournal[] = [];
  // `actorIn` (combat OU groupe) et non `inBattleId` : un Projectile se lance aussi HORS COMBAT
  // (couture D d'`applyCast`, `battle == null`) — les protagonistes y vivent dans le groupe.
  const caster = actorIn(get(), ch.casterId);
  const cible = actorIn(get(), ch.targetId);
  // Protagoniste disparu entre l'ouverture du dé et sa reprise : la conséquence se DIT (patron `operationsDe`).
  if (!caster || !cible) return { issue: 'cible-absente', lignes: [entreeDeConsequencePerdue({ entite: { kind: 'sort', id: ch.spell.id } }, 'cible')], blessures: 0 };
  const spell = ch.spell;
  let mres = ch.mres;
  // Un Projectile qui ne touche pas n'a pas de coup : rien ne se dit ni ne s'applique sur cette cible.
  if (!mres.hit || !mres.issue) return clore(get, ch, lignes, mres, 0);
  const ne: AttackResult = { ...coupDuProjectile(ch, mres.issue), ...(incomingDamageNullified(cible, sourceDesDegatsDuSort(caster, ch.spell, get().catalogue), get().catalogue) ? { sansPrise: 'ethere' as const } : {}) };
  // LDB 18 l.53 ; LDB 63 l.32 ; LDB 46 l.30.
  const avecLaLigne = (applique: AttackResult): EntreeDuJournal[] => [
    ...(ch.critWound && !applique.critiques ? [entreeDIncantation(caster, spell, issueDuJetDIncantation(spell, mres, 'critique', get().catalogue))] : []),
    coupApplique(applique),
    ...lignes,
  ];
  // Comme le coup d'arme (`appliquerLaTouche`), la touche se tranche à sa Localisation finale, avant toute sauvegarde :
  // EERC 030 l.39 ; EDOC 12 l.102 ; LDB 18 l.53, l.55.
  if (!ch.critiques && toucheATrancher(ne, cible, get().catalogue)) {
    pousserLaNouvelleLocalisation(get, set, cible, 'localisationDuCoup', { coupALocaliser: { mode: 'projectile', touche: ch, attackerId: caster.id, targetId: cible.id } });
    return { issue: 'suspendue-deviation', lignes, blessures: 0 };
  }
  let coup = jugerLaLocalisation(ne, caster, cible, get().catalogue);
  if (rateSurLocalisationAbsente(coup)) return clore(get, ch, avecLaLigne(coup), { ...mres, hit: false, woundsLost: 0, defenderDefeated: false }, 0);
  // Une RÉ-ENTRÉE de fenêtre de Critique porte la touche déjà passée par les sauvegardes.
  if (!ch.critiques) {
    // Sauvegardes « après la touche » — MÊME registre ordonné que le coup physique
    // (`noyau/combat/hitModifiers`), et c'est SON site unique : Démoniaque/Protection (LDB 85 l.98),
    // Dôme (LDB 47 l.410, qui nomme les attaques magiques), Martyr.
    // La décision d'une fenêtre déjà tranchée voyage sur la touche (`ch.sauvegarde`, `ch.destin`, `ch.absorption`), que la fenêtre suivante
    // emporte : aucun dé ni choix ne se rejoue à la reprise.
    const apresModifiers = runHitModifiers({
      get, set, attacker: caster, target: cible, attaque: 'magique', differe: false,
      res: coup, spell,
      ouvrirSauvegarde: (seuils) => { pousserSauvegarde(set, cible.id, seuils, { mode: 'projectile', touche: ch }); },
      ouvrirAbsorption: (absorption) => { pousserAbsorption(set, cible.id, absorption, { mode: 'projectile', touche: ch }); },
      ouvrirLeDestin: () => {
        ouvrirLaFenetreDuDestin(get, set, { heroId: cible.id, source: 'avantLesDegats', touche: { mode: 'projectile', touche: ch }, cause: { genre: 'coup', assaillantId: caster.id, source: sourceDuLancer(caster.id, spell, mres.sl) } });
      },
    });
    if (apresModifiers.suspendu) return { issue: 'suspendue-sauvegarde', lignes, blessures: 0 }; // suspendu AVANT toute mutation : cette cible reprendra par l'applier
    coup = apresModifiers.res;
    lignes.push(...apresModifiers.consequences);
    mres = {
      ...mres, woundsLost: coup.woundsLost, damage: coup.damage,
      ...(coup.incidents ? { incidents: coup.incidents } : {}), ...(coup.degatsTransferes ? { degatsTransferes: true } : {}),
    };
  }
  // LDB 85 l.98 ; LDB 47 l.410.
  if (!toucheNonIgnoree(coup)) return clore(get, ch, avecLaLigne(coup), mres, 0);
  const currentBefore = cible.wounds.current;
  acquerirLesEtapesDuCoup(get, set, cible.id);
  const avantLeCoup = coupDeLaPerte(cible) ?? instantaneAvantLeCoup(cible); // LDB 17 l.32
  const suspendreSesEtapes = releverLesEtapesDuCoup(get, set, cible.id, avantLeCoup);
  let loc = mres.location ?? 'corps';
  let blessures = 0;
  let infligees = 0;
  let typesDesDegats: readonly string[] = [];
  // LDB 43 l.107 ; LDB 14 l.3.
  if (toucheAvecPrise(coup) && (mres.woundsLost || mres.degatsTransferes || plaieSurDegats(cible, loc, coup))) {
    const touche: ToucheDeProjectile = { ...ch, mres, ...(coup.amorti !== undefined ? { amorti: coup.amorti } : {}), ...(coup.report !== undefined ? { report: coup.report } : {}) };
    const suspendu: CoupSuspendu = { mode: 'projectile', touche };
    const planifie = planifierLesCritiques(get, set, {
      attacker: caster, target: cible, coup: suspendu, decides: ch.critiques ?? [],
    });
    if (!planifie) return { issue: 'suspendue-deviation', lignes, blessures: 0 };
    const { plan, compte } = planifie;
    loc = compte.lieu;
    blessures = compte.compte.blessures;
    const ctx: DeviationCtx = { attackerId: caster.id, attackerKind: caster.kind, weapon: spell.label, coup: suspendu, source: sortDuCoup(suspendu), woundsDealt: blessures };
    const nature = natureDuCoup(get(), ctx, cible);
    typesDesDegats = nature.typesDesDegats ?? [];
    lignes.push(...preEncaisser(cible, loc, blessures, suspendu, caster.id, nature, get().catalogue));
    infligees = appliquerLesCritiques({
      get, set, target: cible, compte, plan, log: lignes, auteur: caster, avantLeCoup, roll: mres.roll ?? 0, ctx,
      apres: apresLeCritiqueDe({ get, set, auteur: caster, cible, lieu: loc, log: lignes, ctx, avantLeCoup }),
    }).infligees;
    const consequences: Applique = [];
    if (cible.wounds.current <= 0 && !cible.dead) applyZeroWounds(cible, caster.id, consequences, get().catalogue, sortDuCoup(suspendu)); // LDB 18 l.15
    lignes.push(...consequences);
  }
  const infligeesALaCible = Math.min(blessures, currentBefore);
  garderLesBlessures(cible, caster, infligeesALaCible, get().catalogue);
  // Interruption de Focalisation : un Projectile magique blesse aussi un focaliseur (LDB 46 l.144).
  if (blessures) checkFocusInterruption(get, set, cible);
  jouerOuConfier(get, set, avantLeCoup, { genre: 'projectile', touche: { ...ch, mres }, lieu: loc, infligees: infligeesALaCible, types: typesDesDegats }, lignes);
  suspendreSesEtapes();
  return clore(get, ch, avecLaLigne({ ...coup, location: loc, woundsLost: blessures, critiques: infligees }), { ...mres, location: loc, woundsLost: blessures }, infligees, blessures, infligeesALaCible);
}

/**
 * UNE touche de Projectile POUR UNE CIBLE (#1508) — ÉCRITURE UNIQUE des pré-traitements qui précèdent
 * l'application : immunité de Domaine (Middenheim, #18), re-localisation d'un Coup Critique
 * (`LDB 18 l.53-55`), Résistance à la Magie (`LDB 85 l.302` / `LDB 10 l.1026`). HISSÉE hors de la closure
 * d'`applyCast` pour être RÉ-ENTRANTE, comme `appliquerToucheDeProjectile` qu'elle appelle : la cible
 * initiale, une cible supplémentaire de Surincantation et un maillon de rebond passent tous par ICI.
 */
function appliquerTouchePourCible(get: Get, set: SetFn, cible: Combatant, touche: ToucheDeProjectile): ToucheAppliquee {
  const caster = actorIn(get(), touche.casterId);
  if (!caster) return { issue: 'cible-absente', lignes: [entreeDeConsequencePerdue({ entite: { kind: 'sort', id: touche.spell.id } }, 'cible')], blessures: 0 };
  if (!touche.mres.cast) return appliquerToucheDeProjectile(get, set, touche);
  const spell = touche.spell;
  const atteinte = atteinteDuSort(get, caster, spell, cible, { mres: touche.mres, zoneTalentMod: touche.zoneTalentMod, contactManque: touche.contactManque });
  if (!atteinte.atteint) return clore(get, touche, atteinte.lignes, { ...touche.mres, woundsLost: 0 }, 0);
  // Les Dégâts suivent le DR réduit par la Résistance à la Magie ; le jet figé n'est pas rejoué. LDB 85 l.302 ; LDB 13 l.155-163
  const evaluee = atteinte.drMod !== 0
    ? evaluateMissile(caster, cible, spell, { ...touche.mres, zoneSpellDRMod: touche.zoneTalentMod }, touche.mres.location, touche.overcastDamageSteps, get().catalogue, touche.rebond?.ligne && touche.rebond.bounce > 0 ? 0 : 1)
    : touche.mres;
  // LDB 46 l.101 ; EER 014 l.49-58
  const emplacement = localisationDeLaCoque(cible, evaluee.roll, provenanceDuCoup(get(), caster, cible).cote, get().catalogue);
  const mres = emplacement ? { ...evaluee, emplacement: { id: emplacement } } : evaluee;
  const appliquee = dansUnEvenement(() => appliquerToucheDeProjectile(get, set, { ...touche, mres, ...nouvelleLocalisationDuProjectile(touche, cible, get().catalogue) }), true);
  return { ...appliquee, lignes: [...atteinte.lignes, ...appliquee.lignes] };
}

/**
 * UN SORT NON PROJECTILE APPLIQUÉ À UNE CIBLE qu'il atteint (`atteinteDuSort`), jumeau d'`appliquerToucheDeProjectile` :
 * RÉ-ENTRANT, la reprise du dé qui le fait échouer (ADE II 04 l.479) et celle du Destin le rappellent avec leur décision
 * (`SortSurLaCible.sauvegarde`, `SortSurLaCible.destin`). Un sort offensif sur elle
 * (`sortAttaqueSaCible`) est une attaque contre la cible : son Destin s'offre avant les effets, et nié le sort n'en a aucun
 * sur elle. Puis les effets `target`, le Coup Critique d'une Incantation critique, le rider de Domaine et le cœur du vortex.
 * CRB 025 l.25 ; CRB 071 l.153 ; CRB 067 l.13 ; LDB 46 l.30 ; LDB 18 l.21 ; #6166
 */
function appliquerLeSortSurCible(get: Get, set: SetFn, caster: Combatant, cible: Combatant, s: SortSurLaCible): EntreeDuJournal[] {
  const spell = s.spell;
  if (s.sauvegarde?.sauve) return [entreeDeSansObjet(nomDe(cible), { motif: 'sortDejoue', sort: spell.id })];
  const cat = get().catalogue;
  const seuils = s.sauvegarde || cible.dead ? []
    : [...seuilsContreLeSort(cible, spell, cat), ...(spellIsOffensive(spell, cat) ? seuilsContre(cible, sourceDesDegatsDuSort(caster, spell, cat), cat) : [])];
  if (seuils.length) {
    pousserSauvegarde(set, cible.id, seuils, { mode: 'sort', sort: s });
    return [];
  }
  if (!cible.dead && sortAttaqueSaCible(spell, get().catalogue)) {
    const destin = destinAvantLesDegats(cible, s.destin, get().catalogue);
    if (destin === 'offert') {
      ouvrirLaFenetreDuDestin(get, set, { heroId: cible.id, source: 'avantLesDegats', touche: { mode: 'sort', sort: s }, cause: { genre: 'coup', assaillantId: caster.id, source: sourceDuLancer(caster.id, spell, s.sl) } });
      return [];
    }
    if (destin === 'nie') return [{ sorte: 'coup', issue: issueNiee(caster, cible, { id: spell.id }) }];
  }
  acquerirLesEtapesDuCoup(get, set, cible.id);
  const avantLeCoup = s.critWound || sortAttaqueSaCible(spell, get().catalogue) ? instantaneAvantLeCoup(cible) : null; // LDB 17 l.32
  const suspendreSesEtapes = avantLeCoup && releverLesEtapesDuCoup(get, set, cible.id, avantLeCoup);
  const blessuresAvant = cible.wounds.current;
  const jouer = (): EntreeDuJournal[] => jouerLeFlowDuSort(get, set, caster, cible, s, spellFlowFor(spell.effects, 'target'));
  if (avantLeCoup) retenirLesEffets(avantLeCoup, get().catalogue);
  const lignes = avantLeCoup ? sousLeCoup(avantLeCoup, jouer) : jouer();
  // LDB 46 l.30 ; LDB 18 l.21
  if (s.critWound && avantLeCoup && cible.wounds.current < avantLeCoup.wounds.current) applyCoupCritiqueSec(get, set, cible, s.jet.roll, 'incantation-critique', { attackerId: caster.id, weapon: spell.label, sourceSpellId: spell.id, source: sourceDuLancer(caster.id, spell, s.sl) }, lignes, caster, avantLeCoup);
  const blessures = Math.max(0, blessuresAvant - cible.wounds.current);
  if (avantLeCoup) {
    jouerOuConfier(get, set, avantLeCoup, { genre: 'sort', sort: s, blessures }, lignes);
    solderLeCoup(get, set, avantLeCoup, lignes);
  } else lignes.push(...effetsDuDomaineEtDuCoeur(get, set, s, blessures));
  suspendreSesEtapes?.();
  return lignes;
}

/**
 * LE REBOND d'« Attaques en chaîne » (`LDB 47 l.340`), JOUÉ depuis la touche qui le DÉCLARE — l'appelant
 * DÉCLARE, la reprise JOUE. Relit `get().battle` à CHAQUE maillon : « réduit la cible à 0 Blessure » se
 * juge sur l'état FRAIS, jamais sur celui d'avant une fenêtre en vol (sauvegarde, Déviation Critique).
 * Un maillon qui SUSPEND rend la main — sa charge porte le rebond RESTANT (`bounce`/`hitIds` avancés),
 * et c'est la reprise de CETTE fenêtre qui rappellera cette fonction : jamais deux fois le même maillon.
 */
function jouerLeRebond(get: Get, set: SetFn, touche: ToucheDeProjectile, blessures: number): EntreeDuJournal[] {
  const rebond = touche.rebond;
  if (!rebond) return [];
  let spell = touche.spell;
  let recues = blessures;
  const lignes: EntreeDuJournal[] = [];
  let prevId = touche.targetId;
  let hitIds = rebond.hitIds;
  for (let bounce = rebond.bounce; bounce < rebond.maxBounces; bounce++) {
    const battle = get().battle;
    if (!battle) break;
    const caster = inBattleId(battle, touche.casterId);
    const prev = inBattleId(battle, prevId);
    if (!caster?.pos || !prev) break;
    if (confierALaFenetre(get, set, (p) => p.heroId === prev.id && auteurDeLaCause(p.cause) === caster.id, { genre: 'rebond', touche: { ...touche, spell, targetId: prev.id, rebond: { ...rebond, bounce, hitIds } }, blessures: recues })) break;
    const touchee = prev.dead ? { ...prev, wounds: { ...prev.wounds, current: 0 } } : prev;
    if (!evalCondition(rebond.si, combatConditionCtx(touchee, { caster, now: get().gameTime, blessuresRecues: recues, catalogue: get().catalogue }), get().catalogue)) break;
    const next = prochainRebond(get, caster, prev, hitIds, rebond, spell);
    if (!next) break;
    // « infligeant de nouveau les mêmes Dégâts » : le jet ORIGINAL du lancement, ré-évalué CONTRE cette
    // cible — le résultat déjà atténué de la précédente (Résistance à la Magie, loc de Critique) la
    // contaminerait. La cible d'un rebond est HORS de la zone du lancement : elle est SA propre zone.
    if (rebond.degatsParSaut) spell = { ...spell, damage: valeurSansTirage(spell.damage ?? 0, caster, get().catalogue) + rebond.degatsParSaut };
    const contre = sousLaResistance(rebond.res, [next], spell, get().catalogue);
    const r2 = evaluateMissile(caster, next, spell, contre.res, undefined, touche.overcastDamageSteps, get().catalogue, rebond.ligne ? 0 : 1);
    lignes.push(entreeDEtapeDuSort({ etape: 'rebond', sort: { id: spell.id }, cible: { id: next.id, nom: nomDe(next) } }), ...contre.lignes);
    hitIds = [...hitIds, next.id];
    const maillon = appliquerTouchePourCible(get, set, next, {
      ...touche, ...SANS_DECISION, spell, de: prev.id, targetId: next.id, mres: r2, zoneTalentMod: talentSpellDRMod(next, get().catalogue, spell),
      rebond: { ...rebond, bounce: bounce + 1, hitIds },
    });
    lignes.push(...maillon.lignes);
    if (maillon.issue !== 'appliquee') return lignes; // la reprise de cette fenêtre jouera le reste
    recues = maillon.blessures;
    prevId = next.id;
  }
  return lignes;
}

/** Le Projectile `lancer` sur `cible` hors de la touche initiale : le même jet, évalué contre elle. LDB 47 l.28-31 */
function toucherParLeLancer(get: Get, set: SetFn, caster: Combatant, cible: Combatant, lancer: LancerDuSort, portee: PorteeDuSort, objetVise: PasseDuLancer['objetVise']): EntreeDuJournal[] {
  const cat = get().catalogue;
  const mres = evaluateMissile(caster, cible, lancer.spell, lancer.res, undefined, lancer.overcastDamageSteps, cat);
  return appliquerTouchePourCible(get, set, cible, { ...toucheDuLancer(lancer, cible, mres, modDeZoneContre(portee, cible, cat)), ...(objetVise ? { objetVise } : {}) }).lignes;
}

/** Le Sort non Projectile `lancer` sur `cible`. L'opposition résolue dans la modale : la cible qui l'a emportée résiste ; sinon
 *  les ops lisent son issue, à la marge du lanceur. Un Sort Souffle n'atteint que par la touche de sa manœuvre
 *  (`appliquerLaManoeuvreSurCible`). LDB 47 l.509 */
function appliquerLeLancerSurCible(
  get: Get, set: SetFn, caster: Combatant, cible: Combatant, lancer: LancerDuSort, portee: PorteeDuSort,
  { contact, opp, horsDePortee, objetVise }: { contact?: ContactDuSort; opp?: IssueDeTest; horsDePortee?: boolean; objetVise?: PasseDuLancer['objetVise'] } = {},
): EntreeDuJournal[] {
  const cat = get().catalogue;
  const { res, spell, ...fixe } = lancer;
  const atteinte = atteinteDuSort(get, caster, spell, cible, { mres: res, zoneTalentMod: modDeZoneContre(portee, cible, cat), resiste: opp?.reussi, contactManque: contactManque(contact), horsDePortee });
  if (!atteinte.atteint || spell.breathAttack) return atteinte.lignes;
  const sl = drDuSortContre(portee, cible, cat);
  return [...atteinte.lignes, ...appliquerLeSortSurCible(get, set, caster, cible, {
    ...fixe, spell: structuredClone(spell), targetId: cible.id, jet: jetSubi(res, sl, cat), sl, ...(opp ? { issue: opp } : {}), ...(objetVise ? { objetVise } : {}),
  })];
}

/** Ce que le lancer `lancer` fait à ceux de `couverts` qu'il vise (`viseParLeSort`), qu'un vortex balaie en un déplacement ou qu'un groupe désigné couvre : les Dégâts et
 *  les effets du Sort, et avec eux ceux du cœur du vortex à celles de `coeur` ; ce que touche le seul cœur n’en subit que les
 *  effets. LDB 47 l.28 ; VDM 02 l.79 ; VDM 07 l.465 ; VDM 09 l.301-303 */
export function toucherLesCouverts(get: Get, set: SetFn, caster: Combatant, lancer: LancerDuSort, couverts: readonly Combatant[], coeur?: { effets: Flow; cibles: readonly Combatant[] }): EntreeDuJournal[] {
  const { spell } = lancer;
  const cat = get().catalogue;
  const cibles = couverts.filter((c) => viseParLeSort(caster, c, spell, undefined, { now: get().gameTime, sl: lancer.res.sl, resistance: lancer.res.resistance }, cat, faitsDuLieu(get)));
  const { res, lignes: resistance } = sousLaResistance(lancer.res, [...cibles, ...(coeur?.cibles ?? [])], spell, cat);
  const subi = auDomaineDuLancement(caster, spell, cat);
  const portee = porteeDuLancement(res, cibles, cat, subi);
  const projectile = isMagicMissile(spell);
  const lignes: EntreeDuJournal[] = [...resistance];
  for (const c of cibles) {
    if (projectile) markAttacked(caster, c);
    const objetVise = objetEnJeu(spell, objetsQueViseLeSort(get(), caster, c, spell, { issue: issueDeMarge(res.sl), drDIncantation: res.sl, drDOption: lancer.drDOption }));
    const touche: LancerDuSort = { ...lancer, res, ...(coeur?.cibles.includes(c) ? { coeur: structuredClone(coeur.effets) } : {}) }; // #2097
    lignes.push(...(projectile ? toucherParLeLancer(get, set, caster, c, touche, portee, objetVise) : appliquerLeLancerSurCible(get, set, caster, c, touche, portee, { objetVise })));
    if (projectile && !isOutOfAction(c, cat)) emitCombatEvent('onStartled', { get, set, battle: get().battle, self: c, sink: (e) => lignes.push(e), triggerCtx: { startleCause: 'magic' } });
  }
  if (coeur) for (const c of coeur.cibles.filter((x) => !cibles.includes(x))) {
    if (atteinteDuSort(get, caster, spell, c, { mres: res, zoneTalentMod: portee.zoneTalentMod }).atteint)
      lignes.push(...runCastFlow(get, set, c, caster, coeur.effets, ctxDuLancer(get, set, caster, spell, { sl: drDuSortContre(portee, c, cat), drDOption: lancer.drDOption, duree: lancer.duree, sourceSpell: lancer.sourceSpell })));
  }
  return lignes;
}

/** Applique un résultat d'incantation DÉJÀ obtenu (mute caster/cibles, consomme l'Action). `targets`
 *  peut être vide. Le centre d'une ZdE posée vient de `extras.pose` (LDB 47 l.28). */
export function applyCast(
  get: Get,
  set: SetFn,
  passe: LaissezPasser,
  caster: Combatant,
  designees: readonly Combatant[],
  sort: SortJoue,
  res: CastResult & Partial<MissileResult>,
  missile: boolean,
  critChoice?: CritChoice,
  extras?: {
    durationMult?: number;
    durationBonusRounds?: number;
    overcastDurationSteps?: number;
    drDOption?: number;
    overcastDamageSteps?: number;
    overcastZoneSteps?: number;
    overcastRangeSteps?: number;
    optionsDeSurincantation?: PendingCast['optionsDeSurincantation'];
    chosenTableRolls?: number;
    formeChoisie?: string;
    opposedOutcome?: Record<string, IssueDeTest>;
    contacts?: PendingCast['contacts'];
    localisations?: PendingCast['localisations'];
    objetsVises?: PendingCast['objetsVises'];
    /** La zone posée ; nulle quand le lanceur renonce à son Sort jeté (`renoncerALaPose`). */
    pose?: PoseCouverte | null;
    rituel?: RituelEnCours;
    libre?: true;
    /** Ceux qui ont soutenu le Test, chacun pour son Action (`payerLesActions`). ADE3 71 l.11 */
    aidants?: readonly string[];
    /** Les DR dépensés en Surincantation (`drDeSurincantation`). HEPG 39 l.13 */
    drDeSurincantation?: number;
  },
) {
  const ciblesDuLancer = hebergerLesCibles(get, set, designees);
  const suitesAvant = comptePorteursDeSuite(get());
  const rituel = extras?.rituel;
  const degatsDOption = slBonus({ drDOption: extras?.drDOption ?? 0 }, sort.damagePerSL); // LDB 51 l.17
  const spell: SortJoue = {
    ...avecLesPresents(get, caster, sort), ...(degatsDOption ? { damage: valeurSansTirage(sort.damage ?? 0, caster, get().catalogue) + degatsDOption } : {}),
    ...(extras?.optionsDeSurincantation?.length || extras?.drDOption ? { lancement: get().forgerUnId('lancement') } : {}),
  };
  const perdu = extras?.libre ? campSpend(get, caster, 1) : null; // CRB 021 l.728
  const battle = get().battle; // null = incantation HORS COMBAT (couture D) : même applyCast, sortie journal
  // LDB 46 l.28-32, l.156 ; VDM 02 l.52-56
  const critique = incantationCritique(res, spell, get().catalogue);
  const effetCritique = critique && !res.dispelled ? critChoice : undefined;
  if (res.cast) rappelerParLIncantation(get, set, spell.id, caster.id);
  const part = res.cast || effetCritique === 'puissance'; // LDB 46 l.31 ; VDM 02 l.55 ; CRB 070 l.16
  if (part && spellIsOffensive(spell, get().catalogue)) for (const cible of ciblesDuLancer) {
    surprendreParLInvisible(get, caster, cible);
    leverParLaTrahison(get, set, caster, cible);
  }
  const armesTenues = new Set(caster.weapons.map((w) => w.uid));
  const reserveServie = reserveDeFocalisation(caster, spell, magieDuLieu(get(), caster), get().catalogue, rituel?.niMods) > 0;
  const composantEngage = reserveServie && caster.focus?.spell === spell.id && !!caster.focus.composant; // LDB 46 l.111-113
  const contrecoups = contrecoupsDuSort(caster, spell, 'incantation', get().catalogue); // avant que la réserve ne se vide
  // La réserve est consommée au lancement, avant toute touche ; celle d'un Rituel finit avec lui. LDB 46 l.132 ; VDM 02 l.133 ; CRB 070 l.59
  if (rituel || lancerVideLaReserve(caster, spell, magieDuLieu(get(), caster), get().catalogue)) caster.focus = undefined;
  const affects = extras?.pose ? undefined : filtreHorsPoseDuSort(spell);
  // CRB 067 l.350
  const sansEnnemi = spell.target?.kind === 'area' && !!spell.target.lanceurSansEnnemi && !ciblesDuLancer.some((c) => effectivelyHostile(caster, c));
  const targets = sansEnnemi ? [caster] : affects
    ? ciblesDuLancer.filter((c) => evalCondition(affects, combatConditionCtx(c, { caster, now: get().gameTime, centreDeZone: centreDirectDeLaZone(get, spell, caster, ciblesDuLancer[0]), issue: issueDeMarge(spellSLFor(sousLaResistance(res, [c], spell, get().catalogue).res.sl, c, undefined, get().catalogue, auDomaineDuLancement(caster, spell, get().catalogue))) }, faitsDuLieu(get))))
    : ciblesDuLancer;
  // Durée surincantée DÉCOMPOSÉE (engine/overcast) : `rounds = base × mult + bonus`. Arcane/Miracle :
  // mult = 1+pas, bonus = 0 (×initial, joue aussi sur une durée d'horloge). Bénédiction : mult = 1,
  // bonus = 6 Rounds × pas (FIXE, rounds-only — pas de Bénédiction à durée d'horloge).
  const durationMult = Math.max(1, extras?.durationMult ?? 1);
  const durationBonusRounds = Math.max(0, extras?.durationBonusRounds ?? 0);
  // Jets supplémentaires COUPLÉS au pas de Surincantation alloué à la Durée (EDOC 13 l.270-276) —
  // jamais au DR total du jet (`rollTable.extraRollsPerStep`, `OpsCtx.overcastDurationSteps`). Le jet est
  // DÉCLINABLE (l.276 « vous pouvez ») : `chosenTableRolls` (absent = tous les pas).
  const overcastDurationSteps = Math.max(0, extras?.overcastDurationSteps ?? 0);
  const drDOption = extras?.drDOption ?? 0;
  // DR alloués à la colonne « Dégât en plus » du Tableau de Surincantation (`VDM 02 l.198`,
  // `missileOvercastDamageBonus`) — le jet est FIGÉ avant l'allocation (`pc.result`) : la
  // réévaluation ci-dessous (et à chaque recalcul de Projectile) est le SEUL point qui verse ce DR.
  const overcastDamageSteps = Math.max(0, extras?.overcastDamageSteps ?? 0);
  const chosenTableRolls = extras?.chosenTableRolls;
  const [ancre] = targets;
  const contactDe = (t: Combatant): ContactDuSort | undefined => extras?.contacts?.[t.id];
  const porteeSansOption = battle && !sort.initiales && optionsDePortee(caster, sort, get().catalogue).length ? porteeDuSort(caster, sort, echelleDe(get().scene), get().catalogue) : null;
  /** La cible qu'une option de Portée, non prise, admettait au ciblage. */
  const horsDePortee = (t: Combatant): boolean => porteeSansOption !== null && !!caster.pos && !!t.pos && distanceDeCombat(get().scene, caster, t, get().catalogue) > porteeSansOption;
  const drDuLancer = res.sl;
  const possibles = new Map(targets.map((t) => [t.id, objetsQueViseLeSort(get(), caster, t, spell, { issue: issueDeMarge(drDuLancer), drDIncantation: drDuLancer, drDOption })]));
  const objetDe = (t: Combatant): { objetVise?: PasseDuLancer['objetVise'] } => {
    const objetVise = objetEnJeu(spell, possibles.get(t.id) ?? [], extras?.objetsVises?.[t.id]);
    return objetVise ? { objetVise } : {};
  };
  /** L'objet que vise le sort est-il porté par `t` ? CRB 071 l.444 */
  const surElle = (t: Combatant): boolean => !!possibles.get(t.id)?.some((o) => o.lieu === 'surLui' && [objetDe(t).objetVise].flat().includes(o.uid));
  const frappees = missile ? targets.filter((t) => projectileFrappe(caster, spell, t, get().gameTime, get().catalogue) && (!spell.cibleObjet || surElle(t))) : [];
  const [premiere, ...autres] = frappees;
  const lieuDe = (t: Combatant): HitLocation | undefined => extras?.localisations?.[t.id] ?? lieuDuContact(contactDe(t), t, get().catalogue);
  const evaluer = (t: Combatant, jet: CastResult & Partial<MissileResult>): CastResult & Partial<MissileResult> =>
    evaluateMissile(caster, t, spell, jet, lieuDe(t), overcastDamageSteps, get().catalogue);
  // Résistance à la Magie (LDB 85 l.302 / LDB 10 l.1026) : le modificateur du TALENT est celui de la
  // ZONE des cibles de ce lancement (un seul pour tout le Sort) ; celui du TRAIT reste per-cible. Une
  // cible touchée HORS de cette zone (rebond d'une attaque en chaîne) est sa propre zone.
  // « la zone de sa cible » (LDB 10 l.1026) est LUE comme les CIBLES du lancement, jamais l'aire
  // géométrique : un porteur du Talent présent sur le terrain mais NON ciblé ne confère rien
  // (rétrécissement assumé — lecture retenue, réf #1007).
  // Projectile magique (LDB 46) : c'est une ATTAQUE (jet du lanceur opposé à la défense de la cible) —
  // trace orientée du Round posée par le MÊME helper que les armes (`markAttacked`, LDB 85 l.383). Les
  // autres Sorts passent ici aussi bien pour soigner que pour nuire : rien ne s'y marque.
  if (missile) for (const t of targets) markAttacked(caster, t);
  const centreDirect = centreDirectDeLaZone(get, spell, caster, ancre);
  // Un Sort qui agit après sa pose n'affecte personne avant elle (`toucherLesCouverts`). CRB 115 l.174 ; CRB 021 l.394
  const voisins = spell.voisins ? hebergerLesCibles(get, set, voisinsDeLaZone(get, caster, spell, centreDirect ?? extras?.pose?.centre, targets, extras?.overcastZoneSteps ?? 0)) : [];
  const resistance = sousLaResistance(res, agitApresSaPose(spell) ? [] : [...targets, ...voisins], spell, get().catalogue);
  if (resistance.res !== res) res = premiere ? evaluer(premiere, resistance.res) : resistance.res;
  const marge = margeSurLeNi(res); // avant la Puissance totale, qui lève le NI

  const isSort = !castInfoIsPrayer(spell) && !estUneRune(spell);
  const sourceSpell = sourceDuSort(get(), spell, caster, extras?.overcastZoneSteps ?? 0, get().catalogue);
  // Axe Dégâts de la Surincantation (`VDM 02 l.198`) : le résultat FIGÉ au jet (`pc.result`) ignorait
  // l'allocation (encore à venir) — on la reverse ici, avant tout autre recalcul de Projectile.
  if (premiere && res.cast && (overcastDamageSteps > 0 || degatsDOption > 0 || lieuDe(premiere) || premiere !== ancre || spell.initiales)) res = evaluer(premiere, res);
  // LDB 46 l.31 ; VDM 02 l.55 ; CRB 070 l.16
  const puissanceTotale = effetCritique === 'puissance' && !res.cast;
  if (effetCritique === 'puissance') { const full = applyFullPower(res); res = premiere ? evaluer(premiere, full) : full; }
  const portee = porteeDuLancement(res, targets, get().catalogue, { domainId: auDomaineDuLancement(caster, spell, get().catalogue).domainId, family: spell.family });
  const zoneMod = (t: Combatant): number => modDeZoneContre(portee, t, get().catalogue);
  /** DR du Sort tel que le subit `t` — lu par les Flows, les zones, l'invocation, le NI. */
  const slFor = (t: Combatant): number => drDuSortContre(portee, t, get().catalogue);
  if (missile && !premiere) res = { ...res, issue: undefined, hit: false };
  // LDB 46 l.28-32
  const entree = res.dispelled || (res.issue && (!effetCritique || effetCritique === 'critique'))
    ? null
    : entreeDIncantation(caster, spell, puissanceTotale ? { id: 'puissanceTotale' } : issueDuJetDIncantation(spell, res, effetCritique, get().catalogue));
  const logLines: EntreeDuJournal[] = [...resistance.lignes, ...(entree ? [entree] : [])];
  const renonce = extras?.pose === null;
  if (res.cast && (renonce || (!targets.length && !agitApresSaPose(spell)))) logLines.push(entreeDeSansObjet(dataLabel(spell.label), { motif: renonce ? 'sortRenonce' : 'zoneSansCible' })); // LDB 47 l.28
  // Le prix des options prises, avant les effets du Sort. LDB 47 l.17
  const groupesDuLancer = res.cast && !res.dispelled ? groupesPris(optionsDuLancement(caster, spell, get().catalogue), extras?.optionsDeSurincantation, drDOption) : [];
  for (const { prix, source } of groupesDuLancer) {
    if (!prix) continue;
    logLines.push(entreeDEtapeDuSort({ etape: 'prixDeSurincantation', lanceur: { id: caster.id, nom: nomDe(caster) }, source }), ...coutDuLancement(get, set, caster, prix, source));
  }
  // LDB 46 l.111, l.113 ; ADE II 04 l.424 ; VDM 12 l.69
  const componentUsed = isSort && (spell.lecture !== undefined || composantEngage || useSpellComponent(caster, spell.id, logLines, get().catalogue, get()));
  if (isSort) faimALIncantation(get, set, caster, spell, componentUsed, logLines);
  // Malepierre PORTÉE (`VDM 02 l.163-165`) : le doublement du DR (déjà figé sur `res.malepierreConsumed`,
  // `engine/magic.ts`) décrémente ICI la réserve — seul point d'ÉCRITURE (`consumeMalepierre`).
  const malepierreItem = res.malepierreConsumed ? malepierreItemOf(caster) : undefined;
  consumeMalepierre(caster, res.malepierreConsumed, get().catalogue);
  // LDB 46 l.173 : « Incanter ou Focaliser à l'aide d'une malepierre entraîne une influence
  // corruptrice ». Réutilise le `corruptionExposure` déjà porté par l'entrée du catalogue
  // (`TrappingData.consumable`) — MÊME chemin d'exécution qu'un consommable bu (`runConsumable`),
  // jamais un second chemin ad hoc.
  if (malepierreItem && !maitriseLaMalepierre(caster, get().catalogue)) runConsumable(get, set, caster, malepierreItem);
  // ADE II 04 l.418, l.422, l.465 ; VDM 12 l.61, l.67
  const parchemin = spell.lecture && (res.cast || res.dispelled) ? caster.items?.find((i) => i.uid === spell.lecture!.uid) : undefined;
  if (parchemin) {
    const { perdu, suites } = payerLUsage(get, set, caster, parchemin);
    logLines.push(...perdu, ...suites);
    const effets = effetsDeLaLecture(parchemin, objetDuNarratif(get().campaignNarratif, get().catalogue), get().catalogue);
    if (effets) runConsumable(get, set, caster, parchemin, { flow: effets });
  }
  const sortDuDomaine = auDomaineDuLancement(caster, spell, get().catalogue); // LRCC 23 l.105 ; LDB 47 l.309
  const domaine = sortDuDomaine.domainId?.id;
  const imposee = spell.lecture && 'sansTest' in spell.lecture ? spell.lecture.imparfaite : undefined;
  const optsDuSort = { ...regimeDuSort(caster, contrecoups, spell, componentUsed && !imposee, get().catalogue), dr: res.sl };
  const jetReussi = evaluateTest(res.roll, cibleBrute(res), undefined, getTestPolicy(get().catalogue)).success;
  const echecApresFocalisation = reserveServie && incantationFocaliseeEchouee(res, get().catalogue);
  const absorbeeParLeTalent = critique ? sourceDeLaCapacite(caster, 'castNoMiscastOnDouble', get().catalogue) : undefined;
  if (absorbeeParLeTalent) logLines.push(entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee', par: absorbeeParLeTalent }));
  // LDB 46 l.28, l.85, l.132 ; SHP 06 l.23
  const propre = isSort && (imposee || (critique && !absorbeeParLeTalent) || res.isFumble || echecApresFocalisation) ? 'mineure' : null;
  const suites = suitesDuTest(get, caster, contrecoups, { propre, roll: res.roll, reussi: jetReussi, composant: componentUsed }, !isSort || res.sansTest);
  /** Contrecoup de CE lancement : les cibles de l'incantation reçoivent les `targetOps` de la ligne
   *  tirée (« vos cibles », LDB 40 l.64), sous la divinité de la Prière (`diviniteDeLaPriere`, #6733). */
  const divinite = diviniteDeLaPriere(caster, spell.id, get().catalogue);
  const inscription = spell.inscription === undefined ? undefined : { uid: spell.inscription, sort: { id: spell.id } };
  const imparfaites = new Set<ReturnType<typeof declencherLImparfaite>['issue']>();
  const optionsDeSonContrecoup: OptionsDeLImparfaite = { targetIds: targets.map((t) => t.id), ...(divinite ? { divinite } : {}), ...(inscription ? { inscription } : {}) };
  const contrecoup = (severity: MiscastSeverity, opts: OptionsDeLImparfaite = {}): EntreeDuJournal[] => {
    const { lignes, issue } = declencherLImparfaite(get, set, caster, severity, { ...opts, ...optionsDeSonContrecoup });
    imparfaites.add(issue);
    return lignes;
  };
  // LDB 46 l.123-125
  if (res.cast && domaine) logLines.push(...chatierLeProfanateur(caster, get().catalogue, domaine));
  if (battle && isSort && domaine && res.cast) {
    const marks = battle.domainCasts ?? [];
    if (ancre && marks.some((m) => m.targetId === ancre.id && m.domain === domaine)) {
      const gain = campGain(get, caster, 1, 'sortDuMemeDomaine');
      if (gain) logLines.push(entreeDeFait(caster, gain, { entite: { kind: 'domaine', id: domaine } }));
    }
    // « visée » LDB 46 l.123 ; « affectée » VDM 02 l.126
    const marquees = regleActive('magie-vdm-incantation', get().catalogue) ? targets.filter((t) => !contactManque(contactDe(t))) : targets;
    battle.domainCasts = [...marks, ...marquees.map((t) => ({ targetId: t.id, domain: domaine }))];
  }

  const aire = aireDuSort(get, caster, spell, extras?.pose?.centre ?? centreDirect, extras?.overcastZoneSteps ?? 0);
  const lancer = (): LancerDuSort => ({
    casterId: caster.id, spell, res, margeSurLeNi: marge, critWound: effetCritique === 'critique', // LDB 46 l.30
    duree: dureeDuLancer(get, caster, spell, res.sl, durationMult, durationBonusRounds),
    overcastDamageSteps, overcastDurationSteps, drDOption,
    ...(chosenTableRolls != null ? { chosenTableRolls } : {}),
    ...(extras?.formeChoisie ? { formeChoisie: extras.formeChoisie } : {}),
    ...(sourceSpell ? { sourceSpell } : {}), ...(critique ? { critique } : {}), ...(aire ? { aire } : {}),
  });
  if (res.cast && !res.dispelled && extras?.pose?.cases) {
    const pose = { centre: extras.pose.centre, cases: extras.pose.cases };
    logLines.push(...toucherLesStructures(get, set, caster, lancer(), pose), ...toucherEnChemin(get, set, caster, lancer(), pose, targets));
  }
  const poserLaZone = (): void => {
    if (!res.cast || res.dispelled || renonce) return;
    if (agitApresSaPose(spell)) {
      poserApresLeLancer(get, set, caster, lancer(), { zone: extras?.overcastZoneSteps ?? 0, range: extras?.overcastRangeSteps ?? 0 }, extras?.pose?.centre ?? (ancre?.pos && { ...ancre.pos, altitude: ancre.altitude }), logLines);
      return;
    }
    poserLaZoneDuSort(get, set, caster, ancre, centreDirect, {
      pose: extras?.pose ?? undefined,
      paliers: extras?.overcastZoneSteps ?? 0,
      drs: { issue: issueDeMarge(!extras?.pose && ancre ? slFor(ancre) : res.sl), drDIncantation: res.sl, drDOption },
      lancer: lancer(),
      jet: res.roll,
    }, logLines);
  };

  /** Les Blessures que ce lancement inflige, toutes cibles réunies. TOS 28 l.5 */
  let infligees = 0;
  const appliquerSansTouche = (t: Combatant, sort: SortJoue = spell): void => {
    const avant = t.wounds.current;
    logLines.push(...appliquerLeLancerSurCible(get, set, caster, t, { ...lancer(), ...(sort === spell ? {} : { spell: sort, critWound: false }) }, portee, { contact: contactDe(t), opp: extras?.opposedOutcome?.[t.id], horsDePortee: horsDePortee(t), ...objetDe(t) }));
    infligees += Math.max(0, avant - t.wounds.current);
  };

  /** Une touche de Projectile sur `t`, sur les Blessures de son jet quand sa fenêtre la suspend. */
  const frapper = (t: Combatant, touche: ToucheDeProjectile): ToucheAppliquee => {
    const appliquee = appliquerTouchePourCible(get, set, t, touche);
    infligees += appliquee.issue.startsWith('suspendue') ? touche.mres.woundsLost ?? 0 : appliquee.blessures;
    return appliquee;
  };
  /** Les autres cibles de la Zone jouent leur propre touche. LDB 48 l.252 ; CRB 071 l.207 */
  const toucherLesVoisins = (toucher: (t: Combatant, sort: SortJoue) => void): void => {
    if (!res.cast || res.dispelled || !spell.voisins) return;
    const sort = sortDesVoisins(spell, spell.voisins);
    for (const t of voisins) toucher(t, sort);
  };

  if (missile) {
    // Touche d'un Projectile : application des Blessures + Critique (choix/overkill).
    const lance = lancer();
    // LDB 47 l.340 ; CRB 070 l.467 : déclaré ici sur la touche initiale, joué par `jouerLeRebond` une fois la touche close.
    const chainOp = opDeChaine(spell);
    const rebond: RebondDeChaine | undefined = chainOp && res.cast && battle && caster.pos && premiere
      ? {
        hitIds: targets.map((t) => t.id), bounce: 0,
        maxBounces: Math.max(0, valeurSansTirage(chainOp.maxBounces, caster, get().catalogue)) + slBonus({ issue: issueDeMarge(res.sl), drDOption }, chainOp.ciblesParDR),
        si: structuredClone(chainOp.si), ...(chainOp.degatsParSaut ? { degatsParSaut: chainOp.degatsParSaut } : {}),
        ...mesuresDuRebond(get, caster, spell, chainOp, premiere), res,
      }
      : undefined;
    // Sort offensif : lanceur vers la cible, cible vers le lanceur.
    if (ancre && caster.pos && ancre.pos && caster.id !== ancre.id) {
      set((s: Jeu) => avecLesCapsDuGeste(s, [[caster, ancre], [ancre, caster]]));
    }
    const toucheInitiale = premiere ? { ...toucheDuLancer(lance, premiere, res, zoneMod(premiere), contactDe(premiere)), ...objetDe(premiere), ...(rebond ? { rebond } : {}) } : undefined;
    const initiale = premiere && toucheInitiale ? frapper(premiere, toucheInitiale) : undefined;
    if (initiale) logLines.push(...initiale.lignes);
    // Nerveux (effet déclenché onStartled : magie → +3 Brisé) — dispatcher générique (noyau/triggeredEffects).
    // Cause 'magic' (présence de magie) → exemption Dressé (Magie) lue par la Condition Flow `startleCause`.
    for (const t of targets) {
      if (res.cast && !isOutOfAction(t, get().catalogue)) emitCombatEvent('onStartled', { get, set, battle: get().battle, self: t, sink: (entree) => logLines.push(entree), triggerCtx: { startleCause: 'magic' } });
    }
    // Surincantation « Cible » (LDB 47 l.28-31) : le MÊME jet frappe les cibles supplémentaires.
    for (const t2 of autres) {
      if (!res.cast) break;
      logLines.push(...frapper(t2, { ...toucheDuLancer(lance, t2, evaluer(t2, res), zoneMod(t2), contactDe(t2)), ...objetDe(t2) }).lignes);
    }
    if (res.cast) for (const t of targets) if (!frappees.includes(t)) appliquerSansTouche(t);
    toucherLesVoisins((t, sort) => {
      if (sort.damage === undefined) return appliquerSansTouche(t, sort);
      const mres = evaluateMissile(caster, t, sort, res, undefined, overcastDamageSteps, get().catalogue);
      logLines.push(...frapper(t, { ...toucheDuLancer(lance, t, mres, zoneMod(t)), spell: structuredClone(sort), critWound: false }).lignes);
    });
    // Le rebond DÉCLARÉ plus haut ne se joue ICI que si la touche initiale est CLOSE : suspendue
    // (sauvegarde, Déviation Critique), c'est SA reprise qui le jouera, sur des PB frais.
    if (rebond && toucheInitiale && initiale?.issue === 'appliquee') logLines.push(...jouerLeRebond(get, set, toucheInitiale, initiale.blessures));
    poserLaZone();
  } else {
    if (res.cast) {
      // Effets structurés du sort (spec curée du registre, sinon repli regex sur la
      // desc — iso-POC). Durée hors-rounds (minutes/heures/jours, LDB 47) : l'effet reçoit une durée
      // `{scale:'clock'}` (échéance d'HORLOGE `gameTime`, purgée par l'horloge), pas un nombre de
      // Rounds — on n'en invente PAS. Surincantation « Durée » : ×(1+n) (LDB 47).
      const spec = spell;
      const emmene = spellEffectOps(spec.effects).some((o) => o.op === 'teleport'); // le bâtiment suit la structure visée
      const batiment = emmene ? [] : targets.flatMap((t) => resteDuBatiment(get(), spell, t));
      for (const t of [...targets, ...batiment]) {
        if (decorTropGrand(get(), caster, spell, res.sl, t)) castRefused(get, set, caster, { motif: 'sansObjetVise', sort: { id: spell.id } });
        else appliquerSansTouche(t);
      }
      for (const nu of batiment.filter((c) => c.effondree && !inBattleId(get().battle, c.id))) collapseStructure(get, set, nu);
      toucherLesVoisins(appliquerSansTouche);
      if (!res.dispelled) logLines.push(...ouvrirEntreLesCibles(get, set, caster, lancer(), targets));
      // LDB 47 l.509 ; LDB 51 l.17 ; LDB 46 l.101
      if (spec.breathAttack && ancre) {
        if (battle && caster.pos) {
          const { type, def, indice } = souffleDuSort(caster, spec, spec.breathAttack, { issue: issueDeMarge(res.sl), drDOption }, get().catalogue);
          journaliser(get, set, logLines.splice(0), 'sort', { actorId: caster.id });
          pousserLeSouffle(get, set, caster, {
            passe, cible: ancre.id, def, indice,
            projectile: { ...portee, sort: { id: spell.id, roll: res.roll, marge, ...lancer().duree, ...(sourceSpell ? { sourceSpell } : {}) }, missile: isMagicMissile(spell), overcastDamageSteps, source: overcastSourceOf(spell) },
          });
          if (!type) logLines.push(entreeDeSansObjet(nomDe(caster), { motif: 'souffleSansType' }));
        } else {
          logLines.push(entreeDeSansObjet(dataLabel(spell.label), { motif: 'zoneSansPlace' }));
        }
      }
      poserLaZone();
    }
    // Sort de SOUTIEN (bénédiction/soin/buff) ou prière non-projectile : émet aussi l'event
    // d'incantation → halo/aura tinté à l'école.
    // Soutien : le lanceur se tourne vers la cible ; pas de réaction de la cible (ce n'est pas une frappe).
    // Hors combat (pas de file/token tactique), on n'anime pas le geste iso.
    if (battle && ancre && caster.pos && ancre.pos && caster.id !== ancre.id) {
      set((s: Jeu) => avecLesCapsDuGeste(s, [[caster, ancre]]));
    }
    if (battle && ancre) bus.emit(EVT.ANIM_ATTACK, { from: caster.id, to: ancre.id, result: res, kind: 'spell', projectile: false, spell: spell.id, ...domaineDe(spell), defense: 'aucune' });
  }

  // TOS 27 l.33 ; TOS 28 l.12
  const epargnes = groupesDuLancer.filter((g) => !g.siDegats || infligees > 0)
    .flatMap((g) => g.options.flatMap((o) => (o.epargne && extras?.optionsDeSurincantation?.includes(o.cle) ? [o.epargne] : [])));
  let epargne = jouerLesOpsDuDe(get, set, caster, suites.ops, epargnes.reduce<number>((n, e) => n + (e === 'tout' ? Infinity : e), 0));
  for (const { severite, zone, sansRemede } of epargnes.includes('tout') ? [] : suites.tirages) {
    logLines.push(...contrecoup(severite, { ...optsDuSort, ...sujetsDuTirage(get, caster, zone), sansRemede, ...(spell.imparfaite ? { sortSubi: spell.imparfaite } : {}), ...(epargne ? { epargneDeCorruption: epargne } : {}) }));
    epargne = 0;
  }
  if (isSort && !res.sansTest && !jetReussi) logLines.push(...subirLEnergieEtrangere(get, set, caster, [domaine, ...energiesManiees(caster, get().catalogue)], suites.tirages.length ? domaine : undefined));

  // Un Rituel joue le sien quand il finit (`poursuivreLeRituel`). LDB 43 l.91 ; EDOC 13 l.519 ; VDM 02 l.391
  if (spell.echec && !res.cast && !res.dispelled && !rituel) {
    const passe: PasseDuLancer = { sl: res.sl, maladresse: res.isFumble, critique, drDOption, duree: dureeDuLancer(get, caster, spell, res.sl), centreDeZone: extras?.pose?.centre, casesDeZone: extras?.pose?.cases, ...(sourceSpell ? { sourceSpell } : {}) };
    if (spellOps(spell.echec, 'target').length) for (const t of targets) logLines.push(...runCastFlow(get, set, t, caster, spellFlowFor(spell.echec, 'target'), ctxDuLancer(get, set, caster, spell, passe)));
    if (spellOps(spell.echec, 'caster').length) logLines.push(...runCastFlow(get, set, caster, caster, spellFlowFor(spell.echec, 'caster'), { ...ctxDuLancer(get, set, caster, spell, passe), ...(targets[0] ? { victime: targets[0] } : {}) }));
  }
  if (spell.uneFois && res.cast && !res.dispelled) {
    const sousLeDomaine = domaineDuLancement(caster, spell, get().catalogue) ?? '';
    for (const t of targets.filter((c) => !contactManque(contactDe(c)))) (t.sortsSubis ??= {})[spell.id] = [...new Set([...(t.sortsSubis[spell.id] ?? []), sousLeDomaine])];
  }

  if (inscription) {
    const perdue = !res.cast || imparfaites.has('subie');
    if (perdue || !imparfaites.has('aDecider')) conclureLInscription(caster, inscription, !perdue, logLines, get().catalogue);
  }
  // Attributs de Domaine (LDB 48 — L14) : riders post-lancement d'un Sort « issu du Domaine », celui où le lanceur
  // le lance (LRCC 23 l.105).
  else if (res.cast) {
    const sortDuDomaine = auDomaineDuLancement(caster, spell, get().catalogue);
    // Ops post-incantation au LANCEUR (Bête → Peur 1) — paramètre en données (DomainData.casterOps).
    const duDomaine = flowDuDomaine(sortDuDomaine, get().catalogue);
    if (duDomaine) runCombatFlow({ get, set, target: caster, caster, label: duDomaine.label, opsCtx: { auteurId: null, label: duDomaine.label, source: duDomaine.source, round: battle?.round } }, duDomaine.flow);
    // CRB 071 l.507
    logLines.push(...applyTriggeredEffects(get, caster, effetsDesAttributs(caster, spell, get().catalogue), 'onCastResolved', {
      set, issue: issueDeMarge(marge), woundsDealt: infligees, indice: spell.cn ?? undefined, sort: () => ({ ...dureeDuLancer(get, caster, spell, res.sl, durationMult, durationBonusRounds), sourceSpellId: spell.id, ...(sourceSpell ? { sourceSpell } : {}) }),
    }));
    // Effets sur le LANCEUR (feuilles `on:'caster'` de `spell.effects` — Vol de vie « retirez tout État
    // Exténué dont vous souffrez », buffs de soi d'un sort offensif) : appliqués UNE seule fois par lancement.
    // Le Sort qui n'a touché personne n'a pas d'effet. LDB 46 l.105 ; CRB 070 l.35
    if (aUnePasseDuLanceur(spell.effects) && !(targets.length && targets.every((t) => contactManque(contactDe(t)) || decorTropGrand(get(), caster, spell, res.sl, t)))) {
      const atteintes = () => targets.filter((t) => atteinteDuSort(get, caster, spell, t, { mres: res, zoneTalentMod: zoneMod(t), resiste: extras?.opposedOutcome?.[t.id]?.reussi }).atteint);
      logLines.push(...runCastFlow(get, set, caster, caster, spellFlowFor(spell.effects, 'caster'), { ...ctxDuLancer(get, set, caster, spell, {
        sl: slFor(caster), duree: dureeDuLancer(get, caster, spell, res.sl, durationMult, durationBonusRounds),
        overcastDurationSteps, drDOption, chosenTableRolls, sourceSpell, critique, formeChoisie: extras?.formeChoisie, centreDeZone: extras?.pose?.centre, casesDeZone: extras?.pose?.cases,
      }), ...(targets[0] ? { victime: targets[0] } : {}), ciblesDuSort: atteintes().map((t) => t.id), ciblesDesignables: ciblesDesignables(get, caster, spell, extras?.overcastRangeSteps ?? 0, atteintes) }));
    }
  }

  if (castInfoIsPrayer(spell)) logLines.push(...jouerLaColereDuTest(get, set, caster, { de: res.roll, maladresse: res.isFumble }, optionsDeSonContrecoup));
  // Après la Colère de ce Test, qui lit le Péché d'avant. LDB 41 l.17 ; LDB 40 l.36 ; #5056
  if (castInfoIsPrayer(spell) && res.cast) {
    const cibleIds = targets.map((t) => t.id);
    const peche = regle('priere-repetee-peche', get().catalogue);
    const repetees = ciblesDejaPriees(caster, spell.id, cibleIds);
    if (peche > 0 && repetees.length) {
      logLines.push(...applyOps(caster, repetees.map(() => ({ op: 'sinMod', amount: peche })), { idNeuf: get().forgerUnId, auteurId: null, now: get().gameTime, catalogue: get().catalogue, sourceSpellId: spell.id }));
    }
    consignerLaPriere(caster, spell.id, cibleIds);
  }

  const pose = extras?.pose;
  const agresses = !spell.impactDiffere ? targets : pose?.cases ? occupants(get().scene, get().battle?.combatants ?? [], { centre: pose.centre, cases: pose.cases }, get().catalogue) : [];
  if (res.cast && !res.dispelled) for (const t of agresses.filter((c) => sortSEnPrendA(caster, c, spell, get().catalogue))) logLines.push(...jouerLAgression(get, set, passe, caster, t));
  const octroyees = armesNeuves(caster, armesTenues);
  if (octroyees.length) logLines.push(...jouerLePort(get, set, passe, caster, octroyees));

  // Le Rituel dissipé est rompu (`poursuivreLeRituel`). TOS 27 l.19
  if (res.dispelled && !rituel) emitCombatEvent('onSonSortDissipe', { get, set, battle, self: caster, attributs: effetsDesAttributs(caster, spell, get().catalogue), sink: (entree) => logLines.push(entree) });
  // TT 11 l.108
  if (res.cast && !res.dispelled && !castInfoIsPrayer(spell)) for (const cible of ciblesDuLancer) emitCombatEvent('onSortSubi', { get, set, battle, self: cible, sink: (entree) => logLines.push(entree), triggerCtx: { victim: caster } });
  // Effet déclenché « après incantation résolue » (réussie ou non) — dispatcher générique via le bus.
  // Point d'émission = incantation résolue (LDB 46, post-runCastFlow), en combat comme hors combat, où seule la machinerie est muette.
  emitCombatEvent('onCastResolved', { get, set, battle, self: caster, ...(res.cast && !res.dispelled ? { targets: ciblesDuLancer, sort: spell } : {}), sink: (entree) => logLines.push(entree), triggerCtx: { ...(ancre ? { victim: ancre } : {}), ...(res.cast && !res.dispelled ? { sortLance: spell } : {}) } });
  if (res.cast && !res.dispelled) risquerLeSurmenage(set, caster, spell, extras?.drDeSurincantation ?? 0, get().catalogue);
  if (extras?.aidants?.length) logLines.push(...payerLesActions(get, set, extras.aidants, entiteDAction('incantation')));
  if (!castInfoIsPrayer(spell)) noterLaMagieDuTour(get, set, caster, extras?.libre);
  finishPlayerAction(get, set, extras?.libre ? { auteur: caster.id, action: 'incantation-gratuite' } : { auteur: caster.id }, perdu ? [...logLines, entreeDeFait(caster, perdu, { entite: { kind: 'action', id: 'incantation-gratuite' } })] : logLines, 'sort', extras?.libre); // sortie commune combat (log+conso Action) / hors combat (journal)
  // VDM 02 l.391
  if (rituel && (!res.cast || res.dispelled)) {
    cloturer(get, set, comptePorteursDeSuite(get()) > suitesAvant ? MAIN_RENDUE : undefined, [{ verbe: 'poursuivreLeRituel', rituel, etape: 'echec', issue: issueDeMarge(res.sl, res.isFumble) }]);
  }
}

/** L'impact de la zone `zoneId` tombe à la case `point` : la zone part, le lancer figé touche chaque occupant de l'aire
 *  (`toucherLesCouverts`) ; `guide` : le lanceur l'y a porté, et s'en prend à eux. LDB 48 l.149 ; CRB 071 l.239 ; LDB 40 l.25-31 */
function faireTomberLImpact(get: Get, set: SetFn, zoneId: string, point: Pt, guide?: LaissezPasser): void {
  const { battle, scene } = get();
  const zone = battle?.zones?.find((z) => z.id === zoneId);
  if (!battle || !zone?.impact) return;
  const { forme, lancer, centre } = zone.impact;
  const { spell } = lancer;
  journaliser(get, set, changerLesZones(get, set, (battle.zones ?? []).filter((z) => z !== zone)), 'sort');
  const caster = inBattleId(battle, lancer.casterId);
  if (!caster) { journaliser(get, set, [entreeDeConsequencePerdue({ entite: { kind: 'sort', id: spell.id } }, 'cible')], 'sort'); return; }
  const cases = casesDeLaZdE(forme, centre, point, centre.z, scene);
  bus.emit(EVT.ANIM_AOE, { de: caster.id, centre: { ...centre, x: point.x, y: point.y }, tiles: cases, sort: spell.id, ...domaineDe(spell) });
  const cibles = frappesParLImpact(get, { ...zone, impact: zone.impact }, point).filter((c) => !bordQuiSepare(battle.combatants, caster, c, get().catalogue));
  if (spellIsOffensive(spell, get().catalogue)) for (const cible of cibles) leverParLaTrahison(get, set, caster, cible);
  const lignes = [entreeDeZone(zone, 'tombee'), ...(cibles.length ? toucherLesCouverts(get, set, caster, lancer, cibles) : [entreeDeSansObjet(dataLabel(spell.label), { motif: 'zoneSansCible' })])];
  if (guide) lignes.push(...cibles.filter((c) => sortSEnPrendA(caster, c, spell, get().catalogue)).flatMap((c) => jouerLAgression(get, set, guide, caster, c)));
  journaliser(get, set, lignes, 'sort', { actorId: caster.id });
  set(touchActors(get()));
  checkBattleOver(get, set);
}

/** Laisse l'impact de `zoneId` tomber au point visé, sans guidage. LDB 48 l.147 */
function laisserTomberLImpact(get: Get, set: SetFn, zoneId: string): undefined {
  const zone = zoneAImpact(get, zoneId);
  if (zone) faireTomberLImpact(get, set, zoneId, zone.impact.centre);
}

/** Le lanceur porte l'impact de `zoneId` à `point`, admis par la porte ; sa Conscience l'en empêche, l'impact tombe sans guidage.
 *  LDB 48 l.147 ; LDB 40 l.25-31 ; LDB 41 l.76 */
export function porterLImpact(get: Get, set: SetFn, zoneId: string, point: Pt): SignalDeSuite {
  const zone = zoneAImpact(get, zoneId);
  const caster = zone && inBattleId(get().battle, zone.impact.lancer.casterId);
  if (!zone || !caster || memePoint(point, zone.impact.centre)) return laisserTomberLImpact(get, set, zoneId);
  const faits = faitsDuGuidage(get, caster, zone, point, frappesParLImpact(get, zone, point));
  const coup: CoupRetenu = { mode: 'impact', zoneId, point };
  const passe = franchirLaPorte(get, set, caster, faits, coup);
  if (passe === 'attend' || passe === 'perdu') return coupNonParti(get, set, caster, coup, passe);
  faireTomberLImpact(get, set, zoneId, point, passe);
  return undefined;
}

/** Les impacts dus au franchissement : la zone épuisée (`decayZones`). Le Test du lanceur guide le sien ; hors d'action, il
 *  ne guide rien et l'impact tombe au point visé (`impactDiffere.maison`). LDB 48 l.147 ; CRB 071 l.237 */
function impactsDus(get: Get, set: SetFn): BuiltCascadeStep[] {
  const { battle, catalogue: cat } = get();
  const dues = (battle?.zones ?? []).filter((z): z is ZoneAImpact => !!z.impact && z.id !== undefined && zoneEpuisee(z, get().gameTime));
  return dues.flatMap((zone) => {
    const caster = inBattleId(get().battle, zone.casterId ?? '');
    const { lancer: { spell }, centre } = zone.impact;
    const attente = garanti(spell.impactDiffere, spell.id, 'impact différé');
    const step = caster && !isOutOfAction(caster, cat) ? monoStep({
      id: `guidageDeLImpact-${zone.id}`, kind: 'guidageDeLImpact', label: dataLabel(spell.label),
      groupe: { membres: [caster] },
      test: attente.tests.map(({ difficulty = DIFFICULTE_PAR_DEFAUT, duTrajet: _, ...test }) => ({ test, difficulty: () => difficulty })), difficulty: DIFFICULTE_PAR_DEFAUT,
      stake: stakeRef('flux', 'impact-differe-test', undefined, cat),
      meta: { source: { kind: 'sort', id: spell.id }, zoneDImpact: zone.id },
    }, cat) : undefined;
    if (step) return [step];
    faireTomberLImpact(get, set, zone.id, centre);
    return [];
  });
}

/** Le Test du lanceur, au DR `sl`, guide l'impact : il le déplace où il veut dans la portée que donne son DR ; à DR négatif,
 *  l'impact dévie au hasard. LDB 48 l.147-149 ; CRB 071 l.239 */
export function guiderLImpact(get: Get, set: SetFn, etape: CascadeStep, zoneId: string, sl: number): { insert?: BuiltCascadeStep[]; suite?: Suite } {
  const { battle, scene, catalogue: cat } = get();
  const zone = zoneAImpact(get, zoneId);
  const caster = zone && inBattleId(battle, zone.casterId ?? '');
  if (!zone || !caster) return {};
  const { lancer: { spell }, centre } = zone.impact;
  const attente = garanti(spell.impactDiffere, spell.id, 'impact différé');
  if (sl < 0) {
    const parDR = attente.metresParDRNegatif;
    ouvrirLaDispersion(set, {
      depuis: centre, vers: centre, unite: 'm', chute: { genre: 'impact', zoneId },
      ...(typeof parDR === 'object' && 'sides' in parDR ? { distance: { n: -sl * parDR.n, sides: parDR.sides } } : { distance: DISTANCE_DE_DISPERSION, distancePosee: -sl * valeurSansTirage(parDR, caster, cat) }),
    }, cat);
    return {};
  }
  const faitsVers = (point: Pt, touches: readonly Combatant[]): FaitAccompli[] => faitsDuGuidage(get, caster, zone, point, touches);
  const issues = issuesDImpact(get, caster, centre, sl ? porteeEnCases(sl * valeurSansTirage(attente.metresParDR, caster, cat), echelleDe(scene)) : 0, (point) => frappesParLImpact(get, zone, point), faitsVers);
  const step = issues.length > 1 ? choiceStep({
    id: idDansLaSequence(get, 'pointDImpact'), kind: 'pointDImpact', label: dataLabel(spell.label), actorId: caster.id,
    ...choixDUneIssue(get, caster, issues, faitsVers),
    meta: { source: { kind: 'sort', id: spell.id }, zoneDImpact: zoneId },
  }) : undefined;
  if (step) return { insert: [step] };
  const signal = porterLImpact(get, set, zoneId, issues[0].point);
  return confierLaSuiteDeLEtape(set, etape, signal);
}

/** Pose ce qui tombe de la Dispersion `d` à sa case d'arrivée, la rangée `direction` décalée de `metres`. LDB 14 l.142-151 ;
 *  CRB 021 l.195 */
export function faireTomber(get: Get, set: SetFn, d: DispersionDifferee, direction: number, metres: number): void {
  const s = get();
  if (d.chute.genre === 'errance') {
    const marcheur = porteurParId(s, d.chute.marcheurId);
    if (marcheur) faireErrer(get, set, marcheur, direction, metres);
    return;
  }
  const land = pointDeChute(s.scene, scatter(d.depuis, d.vers, direction, metres, echelleDe(s.scene), s.scene ? bornesDeLaScene(s.scene, s.catalogue) : undefined, s.catalogue), d.vers, s.catalogue);
  const chute = d.chute;
  if (chute.genre === 'impact') {
    faireTomberLImpact(get, set, chute.zoneId, land);
    return;
  }
  if (chute.genre === 'armeDesarmee') {
    lacherAuSol(get, set, chute.objet, land);
    return;
  }
  if (chute.genre === 'eruption') {
    rejeterLOccupant(get, set, chute.occupantId, chute.teleportation, land);
    return;
  }
  if (chute.genre === 'explosion') {
    faireTomberLeSouffle(get, set, chute, direction, land);
    return;
  }
  const attacker = porteurParId(s, chute.attaquantId);
  const target = porteurParId(s, chute.cibleId);
  bus.emit(EVT.ANIM_FLOAT, { pos: land, text: tr('cf.dispersionFlottante'), kind: 'rate' });
  if (attacker && target) poserLesZonesALArrivee(get, set, attacker, target, chute.arme, land);
  if (chute.objet) lacherAuSol(get, set, chute.objet, land);
}

/** `attaquant` désarme `porteur` de l'arme tenue `arme` : l'événement `onSaisieEnLAir` joue les effets que son Talent
 *  déclare quand il la saisit au vol ; sinon `onDesarmement`, et l'objet lâché vole à 1d10 pieds dans une direction de
 *  la Dispersion, lue entre eux, sauf la distance et la direction que `pose` fixe : les deux fixées, il tombe sans dé.
 *  Rend ce qui s'est écrit. CRB 021 l.195 ; CRB 036 l.259 ; LDB 10 l.306 */
export function desarmer(get: Get, set: SetFn, attaquant: Combatant, porteur: Combatant, arme: Weapon, issue: 'chute' | LaissezPasser, pose: PoseDuDesarmement = {}): Applique {
  const lignes: EntreeDuJournal[] = [];
  const evenement = { get, set, battle: get().battle, self: attaquant, audience: [attaquant], sink: (e: EntreeDuJournal) => lignes.push(e) };
  const triggerCtx = { victim: porteur, armeVisee: arme };
  const envoles: ItemInstance[] = [];
  const tenues = new Set(attaquant.weapons.map((w) => w.uid));
  if (issue !== 'chute') {
    emitCombatEvent('onSaisieEnLAir', { ...evenement, triggerCtx });
    const prises = armesNeuves(attaquant, tenues);
    if (prises.length) lignes.push(...jouerLePort(get, set, issue, attaquant, prises));
  }
  else emitCombatEvent('onDesarmement', { ...evenement, triggerCtx: { ...triggerCtx, onLacher: (_c, objet) => envoles.push(objet) } });
  const vers = garanti(porteur.pos, porteur.id, 'case du désarmé');
  for (const objet of envoles) {
    const d: DispersionDifferee = { depuis: attaquant.pos ?? vers, vers, distance: DISTANCE_DU_DESARMEMENT, unite: 'pieds', chute: { genre: 'armeDesarmee', objet }, ...pose };
    if (d.direction !== undefined && d.distancePosee !== undefined) faireTomber(get, set, d, d.direction, d.distancePosee * METRES_PAR_UNITE[d.unite]);
    else ouvrirLaDispersion(set, d, get().catalogue);
  }
  set(touchActors(get()));
  return lignes;
}

/** `attaquant` saisit au vol l'arme `arme` de `porteur`, ce que sa fenêtre annonçait consenti (`choixAverti`), sauf Test de
 *  Conscience à passer. CRB 021 l.195 ; LDB 10 l.306 ; LDB 41 l.76 */
export function saisirEnLAir(get: Get, set: SetFn, attaquant: Combatant, porteur: Combatant, arme: Weapon): Applique {
  const { gameTime, catalogue: cat } = get();
  const faits = faitsDeLaSaisie(attaquant, porteur, arme, cat);
  consentir(attaquant, faits, gameTime, cat);
  const passe = franchirLaConscience(get, set, attaquant, faits, { reprise: { mode: 'saisie', porteurId: porteur.id, arme } });
  return passe === 'attend' ? [] : desarmer(get, set, attaquant, porteur, arme, passe === 'perdu' ? 'chute' : passe);
}

/** La conséquence du Désarmer que `attaquant` gagne de `marge` sur l'arme `arme` de `porteur` (`choixDuDesarmer`) : l'IA
 *  la saisit si elle le peut, sinon la jette au plus loin dans la direction qui l'éloigne (`directionQuiEloigne`) ; un
 *  humain qui a un choix l'arrête à l'étape `issueDuDesarmer`. LDB 10 l.306 */
export function jouerLeDesarmer(get: Get, set: SetFn, attaquant: Combatant, porteur: Combatant, arme: Weapon, marge: number): { applique: Applique; insert?: BuiltCascadeStep[] } {
  const choix = choixDuDesarmer(attaquant, porteur, arme, marge, get().catalogue);
  const distances = distancesDuDesarmement();
  const loin = distances[distances.length - 1];
  const faits = faitsDeLaSaisie(attaquant, porteur, arme, get().catalogue);
  if (!tenuParUnHumain(get(), attaquant.id)) {
    if (choix.saisie && !enfreint(attaquant, faits, get().gameTime, get().catalogue)) return { applique: saisirEnLAir(get, set, attaquant, porteur, arme) };
    const pose = { ...(choix.distance ? { distancePosee: loin } : {}), ...(choix.direction ? { direction: directionQuiEloigne(get, attaquant, porteur, loin) } : {}) };
    return { applique: desarmer(get, set, attaquant, porteur, arme, 'chute', pose) };
  }
  if (!choix.distance) return { applique: desarmer(get, set, attaquant, porteur, arme, 'chute') };
  const step = choiceStep({
    id: idDansLaSequence(get, 'issueDuDesarmer'), kind: 'issueDuDesarmer', label: tr('step.issueDuDesarmer', { item: arme.label }), actorId: attaquant.id,
    ...choixAverti(get(), attaquant, {
      options: [
        ...(choix.saisie ? [{ key: 'saisir', label: tr('step.saisieEnLAir.saisir') }] : []),
        ...distances.map((n) => ({ key: String(n), label: tr('step.issueDuDesarmer.distance', { n }) })),
      ],
      defaultChoice: choix.saisie ? 'saisir' : String(loin),
    }, ['saisir'], faits, String(loin), get().catalogue),
    meta: { desarmement: { attaquantId: attaquant.id, porteurId: porteur.id, arme, marge } },
  });
  return { applique: [], ...(step ? { insert: [step] } : {}) };
}

/**
 * L'APRÈS-COUP d'un désarmement (`issue` `desarmement`) : l'arme que perd la cible vole à 1d10 pieds dans une direction de la
 * Dispersion ; l'attaquant qui a le Momentum peut la saisir au vol, offert au joueur (étape `saisieEnLAir`), pris par l'IA.
 * Rend `true` quand une étape attend, à qui la suite du coup `suivant` est confiée. CRB 021 l.195 ; CRB 036 l.259
 */
function jouerLeDesarmement(get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup, suivant: QueueDuCoup): boolean {
  const cat = get().catalogue;
  const arme = armeDeLaParadeOuDeLaMain(target, q.res.parryWeapon, objetDuNarratif(get().campaignNarratif, cat));
  if (!arme) return false;
  const faits = faitsDeLaSaisie(attacker, target, arme, cat);
  const humain = tenuParUnHumain(get(), attacker.id);
  if (spendableAdvantage(get().battle, attacker) > 0 && (humain || !enfreint(attacker, faits, get().gameTime, cat))) {
    if (!humain) {
      const avant = comptePorteursDeSuite(get());
      journaliser(get, set, saisirEnLAir(get, set, attacker, target, arme), 'etat', { actorId: attacker.id });
      if (comptePorteursDeSuite(get()) === avant) return false;
      confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
      return true;
    }
    pushChoice(set, (index) => ({
      id: `saisieEnLAir-${attacker.id}-${index}`, kind: 'saisieEnLAir', actorId: attacker.id, icon: 'melee/au-contact',
      label: tr('step.saisieEnLAir', { item: arme.label }),
      ...choixAverti(get(), attacker, { options: [{ key: 'saisir', label: tr('step.saisieEnLAir.saisir') }, { key: 'laisser', label: tr('step.saisieEnLAir.laisser') }], defaultChoice: 'saisir' }, ['saisir'], faits, 'laisser', cat),
      meta: { differeLaSuite: true, desarmement: { attaquantId: attacker.id, porteurId: target.id, arme } },
    }));
  } else journaliser(get, set, desarmer(get, set, attacker, target, arme, 'chute'), 'etat', { actorId: attacker.id });
  confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
  return true;
}

/** Le crochet d'`applyOps` qui JOUE l'op `incantationImparfaite` (`OpsCtx.onImparfaite`) : elle ne naît pas d'un Test d'Incantation
 *  ou de Focalisation (`horsDuTest`), et se tire à la table du Domaine de `cible` (`domaineDeLImparfaite`). ADE II 04 l.162, l.450 ;
 *  TT 11 l.23 */
export function crochetDImparfaite(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onImparfaite'>> {
  return {
    onImparfaite: ({ gravite }, cible, ctx) => {
      const { catalogue } = get();
      const sort = ctx.caster?.id === cible.id && ctx.sourceSpellId !== undefined ? resolveSpell(ctx.sourceSpellId, catalogue) : undefined;
      return applyMiscast(get, set, cible, gravite, { horsDuTest: true, domaineDesImparfaites: domaineDeLImparfaite(cible, sort, catalogue) });
    },
  };
}

/** Le crochet d'`applyOps` qui JOUE l'op `push` (`OpsCtx.onPoussee`) : la cible recule en ligne à l'opposé du lanceur, est
 *  traînée vers lui, à son contact au plus (`pullToward`), ou suit le cap que l'op fixe (`pushAway`, `poserLeRecul`). Hors combat, seul un décor glisse, qu'arrêtent le
 *  groupe et les personnes de la scène ; porté par la scène (`porteParLaScene`), rien ne bouge ni n'est heurté. LDB 47 l.479 ; VDM 06 l.427 ; VDM 07 l.465 ; TOS 19 l.60 ; HEPG 46 l.205 */
export function crochetDePoussee(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onPoussee'>> {
  return {
    onPoussee: (op, metres, cible, ctx) => {
      if (!op.decor) reveillerAuContact(get, set, cible);
      const battle = get().battle;
      const scene = get().scene;
      const immobile = { parcourus: 0, heurte: null };
      const corps = (battle && !op.decor && corpsQuiRecule(battle.combatants, cible)) || decorVise(scene, op.decor ?? cible.id, get().catalogue);
      const decor = !!corps && !inBattleId(battle, corps.id);
      if (!scene || !corps?.pos || (!decor && isOutOfAction(cible, get().catalogue)) || porteParLaScene(corps, get().catalogue)) return immobile;
      const subi = decor ? 1 : echelleDesDeplacementsSubis(corps, get().catalogue);
      if (!subi) return immobile;
      const { retenuPar, ...librement } = op, { caster } = ctx;
      const tenant = decor && retenuPar && caster && battle ? quiRetientLeDecor(battle, scene, corps, caster, retenuPar, get().catalogue) : undefined;
      if (tenant && caster && retenuPar) {
        runCombatFlow({ get, set, target: tenant, caster, label: ctx.label ?? nomDe(corps), opsCtx: ctx }, {
          kind: 'test', test: { characteristic: retenuPar, difficulty: 'intermediaire', menace: 'magie', opposed: { attacker: 'force-mentale' }, stake: combatStakeRef('combat-objet-retenu', undefined, get().catalogue) },
          reussite: EMPTY_FLOW, echec: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ ...librement, meters: metres, perSL: undefined, decor: corps.id }] } },
        });
        return immobile;
      }
      const auteur = caster && caseOuSeTient(get(), caster);
      const cases = casesDansLaPortee(metres * subi, echelleDe(scene));
      const aire = decor ? sansLeDecor(scene, corps.id) : scene;
      const env = battle ? moveEnv(aire, battle, corps, get().catalogue) : { blocked: new Set([get().partyPos, ...scene.entities.filter((e) => e.kind === 'personnage').map((e) => ({ ...e.pos, z: e.z }))].map((p) => tileKey(p.x, p.y, p.z))) };
      if (op.versTerrain) {
        const dest = battle && !decor ? caseDansLeTerrain(scene, op.versTerrain.id, corps.pos, cases, env.blocked) : undefined;
        if (!dest || !poserLeRecul(get, set, cible, { dest, chemin: [] }).bouge) return immobile;
        openWaterExposure(get, set, [cible], { mode: 'immersion' });
        return { ...immobile, parcourus: metres };
      }
      if (op.direction === 'lanceur') {
        if (!auteur) return immobile;
        const { pulled, ...r } = pullToward(aire, auteur, corps.pos, cases, env, get().catalogue);
        if (!battle || decor) return pousserLeDecor(get, set, corps, { ...r, heurte: null });
        return { ...immobile, parcourus: pulled > 0 && poserLeRecul(get, set, cible, r).bouge ? pulled * sceneMetresPerTile(scene) : 0 };
      }
      const sens = op.direction === 'versLePlusProche' ? battle && sensDuPlusProche(battle, scene, corps, get().catalogue)
        : op.direction === 'courant' ? battle && sensDuCourant(battle, scene, corps, get().catalogue)
        : op.direction && op.direction !== 'auChoix' && op.direction !== 'auHasard' && op.direction !== 'auChoixAChaqueFois' ? DIR8_DELTA[op.direction]
        : auteur && sensDepuis(auteur, corps.pos, echelleDe(scene));
      if (!sens) return immobile;
      const r = pushAway(aire, sens, corps.pos, cases, env, get().catalogue);
      if (!battle || decor) return pousserLeDecor(get, set, corps, r);
      const bouge = r.pushed > 0 && poserLeRecul(get, set, cible, r).bouge;
      if (r.heurte === 'occupant' && (op.impact?.attaque || op.renverse)) {
        const enFace = { ...corps.pos, x: corps.pos.x + sens.gx, y: corps.pos.y + sens.gy };
        const heurtee = battle.combatants.find((x) => x.id !== cible.id && x.id !== corps.id && !!x.pos && !estSuspendu(x) && !isOutOfAction(x, get().catalogue)
          && footprintsOverlap(enFace, footprintN(corps, get().catalogue), x.pos, footprintN(x, get().catalogue)));
        if (heurtee && op.impact?.attaque) jouerFlowEntier(doAttack(get, set, sansChoix('attaqueSubie'), cible, heurtee));
        // CRB 070 l.559
        if (heurtee && op.renverse && sizeGap(heurtee.size, corps.size, get().catalogue) <= 0) {
          journaliser(get, set, applyOps(heurtee, [{ op: 'condition', id: { id: COND.aTerre } }], ctx), 'detail', { actorId: heurtee.id });
        }
      }
      return { parcourus: bouge ? r.pushed * sceneMetresPerTile(scene) : 0, heurte: r.heurte };
    },
  };
}

/** Reprend le tour de l'IA suspendu par une fenêtre (défense, incantation, Destin…) : il se POURSUIT sur son budget
 *  vivant (« poursuivre », `poursuivreLeTour`), sauf si un geste de ce tour attend encore — alors `maybeRunEnemyTurn`, seul point de reprise, le réarme s'il est
 *  parqué. Le tour d'un acteur que l'IA ne pilote pas ne finit jamais ici : il reste au joueur. No-op si le combat
 *  est terminé. */
export function resumeEnemyTurn(get: Get, set: SetFn): void {
  if (!detientLAutoriteDuJeu(get()) || combatAdvanceBlocked(get()) || reprendreLesTirsRapides(get, set)) return;
  const active = activeCombatant(get().battle!);
  if (!active || !aiDriven(get(), active) || !armerLaSuite(get, set, active, { kind: 'poursuivre' }, beatHold(get, 'enemyAdvance'))) maybeRunEnemyTurn(get, set);
}

/** Reprend un tour d'IA SUSPENDU par la séquence de conséquences de combat (jets, révélations) une
 *  fois qu'elle est CLOSE — appelée par la fin de cette séquence (`jetValider('cascade')`, la sortie du bilan →
 *  `dispatchCascadeDone`), seule couture depuis #942 L8. Garde alignée sur celle de `resumeEnemyTurn`. */
export function resumeSuspendedAI(get: Get, set: SetFn): void {
  const s = get();
  // `resumeSuspendedAI` ne surveillait historiquement PAS `pendingCast` → `{ cast: false }` (iso A1).
  if (!detientLAutoriteDuJeu(s) || combatAdvanceBlocked(s, { cast: false }) || reprendreLesTirsRapides(get, set)) return;
  const battle = s.battle!;
  const active = activeCombatant(battle);
  if (!active || servirLaFrappePilotee(get, set, battle, active) || !aiDriven(s, active)) return;
  // L'acteur IA actif est MORT pendant la conséquence suspendue (ex. critique défensif du héros — un
  // démembrement — qui tue le chargeur PENDANT sa propre attaque) → son tour est terminé : AVANCER au
  // combattant suivant. `advanceTurn` saute de lui-même les hors-combat.
  if (isOutOfAction(active, get().catalogue)) { advanceTurn(get, set); return; }
  // Acteur IA ayant déjà agi (conséquence d'attaque) → ses gratuites restantes, puis fin de tour. LDB 85 l.41-43 ; #1858
  if (battle.acted) {
    if (drainerLesGratuites(get, active)) return;
    resumeEnemyTurn(get, set);
    return;
  }
  // Tour sans Action consommée : décidé, il reprend SA suite ; non décidé, il se décide (#1852, #3058).
  maybeRunEnemyTurn(get, set);
}

export function advanceTurn(get: Get, set: SetFn) {
  // Pause de début de Round (PERSONNE n'est actif, turn -1) : un advanceTurn retardataire (timer
  // d'IA en vol) ne doit pas ré-incrémenter le tour SOUS la pause — `lancerLeRound` le posera.
  if (get().pendingRoundStart) return;
  if (combatAdvanceBlocked(get())) return;
  if (get().localIntent) set({ localIntent: null }); // l'intention armée appartient au tour qui s'achève
  const battle = get().battle!; // non-null garanti par combatAdvanceBlocked ci-dessus
  // La Charge ne vaut que pour le tour où elle a lieu (Cornes LDB 85, Épuisante LDB 62 l.319) :
  // consommée au passage au combattant suivant (filet de sécurité, l'IA la consomme aussi en chemin).
  const prevActive = inBattleId(battle, battle.order[battle.turn]);
  if (prevActive) effacerLesTelegraphes(get, set, prevActive.id); // les télégraphes de l'acteur sortant appartiennent au tour qui s'achève
  // Seconde porte d'irrévocabilité du déplacement (la première étant l'Action prise, `markActed`) :
  // passer la main fige ce qui a été parcouru → les approches en attente sont dues (LDB 21 l.27).
  sealApproachMoves(get, set, prevActive);
  const horsDuTour = battle.actionsImmediates?.reprise !== undefined;
  if (!horsDuTour && (prevActive?.riderId || prevActive?.mountable) && battle.acted) prendreLActionDeLaMonture(prevActive); // AA 09 l.27
  if (prevActive?.chargedThisTurn) prevActive.chargedThisTurn = false;
  if (prevActive?.chargeAvecAvantage) prevActive.chargeAvecAvantage = false;
  if (prevActive?.freeAttacksThisTurn) prevActive.freeAttacksThisTurn = undefined; // `Combatant.freeAttacksThisTurn`
  remettreLesAttaquesAchetees(battle.combatants, get().catalogue);
  if (prevActive?.pendingFreeAttacks) prevActive.pendingFreeAttacks = undefined; // la file des gratuites de créature se pose une fois par tour
  if (horsDuTour) return cloreLActionImmediate(get, set);
  if (prevActive) ecoulerLeTour(get, set, prevActive.id, 'fin');
  if (prevActive) finirLaMarche(get, set, prevActive);
  fireTurnEndTriggers(get, set, prevActive); // effets de bord « fin de tour » authorés (inerte sans donnée)
  if (passerLOccasion(get, set, prevActive) && checkBattleOver(get, set)) return;
  if (prevActive) ramenerAuLanceur(get, set, prevActive);

  const courant = get().battle;
  const sortant = courant && inBattleId(courant, courant.order[courant.turn]);
  const enMouvement = !!sortant && ouvrirLeDeplacementDesVortex(get, set, sortant.id);
  const perteDeSang = !!sortant && ouvrirLeTestDePerteDeSang(get, set, sortant);
  const poursuite = !!sortant && proposerLaPoursuite(get, set, sortant);
  if (enMouvement || perteDeSang || poursuite) return;
  franchirLeTour(get, set);
}

/** Ouvre la prochaine Action jouée hors du tour (`BattleState.actionsImmediates`), avant que le tour avance : ceux qu'un effet
 *  en dote entrent dans la file et le perdent, puis le premier par Initiative prend la main, sans Mouvement ni déclencheur de
 *  tour. File vide : le tour revient à celui après qui il reprend, et rend `false`. VDM 04 l.349 ; VDM 09 l.501 */
function ouvrirLActionImmediate(get: Get, set: SetFn): boolean {
  const { battle, scene, catalogue } = get();
  if (!battle || battle.over) return false;
  const doues = battle.combatants.flatMap((c) => {
    const dons = (c.activeEffects ?? []).filter(donneUneActionImmediate(false));
    if (dons.length) c.activeEffects = c.activeEffects!.filter((e) => !dons.includes(e));
    return dons.map((): { id: string; mort?: undefined } => ({ id: c.id }));
  });
  const { file: attente = [], reprise = battle.order[battle.turn] ?? null } = battle.actionsImmediates ?? {};
  const file = [...attente, ...doues].flatMap((entree) => {
    const acteur = inBattleId(battle, entree.id);
    const rang = battle.order.indexOf(entree.id);
    return acteur && rang >= 0 && (entree.mort || !isOutOfAction(acteur, catalogue)) ? [{ entree, acteur, rang }] : [];
  }).sort((a, b) => a.rang - b.rang);
  if (!file.length) {
    if (battle.actionsImmediates) set({ battle: { ...battle, turn: reprise === null ? -1 : battle.order.indexOf(reprise), actionsImmediates: undefined, tourEnCours: undefined } });
    return false;
  }
  const [{ acteur, rang }] = file;
  set({ battle: { ...battle, tourEnCours: undefined, actionsImmediates: { reprise, file: file.map(({ entree }) => entree) } } });
  publierLaTransition(set, { kind: 'tour', turn: rang, acted: false, reserveTenue: undefined, engageAuDebutDuTour: undefined, ...mouvementDonne(scene, battle, acteur, catalogue) });
  journaliser(get, set, [], 'detail', { extra: [evDuGeste('detail', { id: acteur.id, nom: nomDe(acteur) }, { verbe: 'joue', entite: { kind: 'action', id: 'action-de-plus' } })] });
  bus.emit(EVT.SCENE_DIRTY);
  maybeRunEnemyTurn(get, set);
  return true;
}

/** L'Action hors du tour est jouée : le mourant qui l'a prise meurt, puis la suivante s'ouvre, ou le tour avance.
 *  VDM 04 l.349 ; VDM 09 l.501 */
function cloreLActionImmediate(get: Get, set: SetFn): void {
  const { battle, catalogue } = get();
  const immediates = garanti(battle?.actionsImmediates, undefined, 'Action hors du tour en cours');
  const [{ id, mort }, ...file] = immediates.file;
  set({ battle: { ...battle!, actionsImmediates: { ...immediates, file } } });
  const mourant = mort && inBattleId(get().battle, id);
  if (mourant) {
    const sortie: Applique = [];
    constaterDeces(mourant, mort.cause, mort.auteur, sortie, catalogue);
    journaliser(get, set, sortie, 'mort', { actorId: id });
    constaterLesMisesHorsDeCombat(get, set);
    if (checkBattleOver(get, set)) return;
  }
  franchirLeTour(get, set);
}

export function franchirLeTour(get: Get, set: SetFn): void {
  if (ouvrirLActionImmediate(get, set)) return;
  const { catalogue } = get();
  let battle = get().battle;
  if (!battle || battle.over) return;
  let turn = battle.turn;
  for (let i = 0; i < battle.order.length; i++) {
    turn += 1;
    if (turn >= battle.order.length) {
      // Les vortex dont le lanceur n'a pas eu de tour ce Round. VDM 02 l.82
      battle.turn = battle.order.length - 1;
      if (ouvrirLeDeplacementDesVortex(get, set)) return; // VDM 02 l.70-97
      // Franchissement de Round : upkeep (dégâts périodiques + 0 PB→Inconscient), puis la résolution
      // (morts lentes avec sauvetage par Destin) est déléguée à resolveRoundBoundary — résumable,
      // car elle peut suspendre (pendingFateSave / pendingRoundStart).
      const porteurs = comptePorteursDeSuite(get());
      avancerLesCoquesLancees(get, set);
      battle = get().battle;
      if (!battle || battle.over) return;
      const round = battle.round + 1;
      get().avancerLeTemps(TIME_COST.combatRound); // « tout est horodaté » : 1 Round franchi = +combatRound min
      battle = get().battle;
      if (!battle || battle.over) return;
      journaliser(get, set, [entreeDeJalon({ flux: 'combat', moment: 'round', round })], 'round');
      if (regleActive('combat-relancer-initiative', catalogue)) relancerLInitiative(get, set, round, porteurs);
      else entrerDansLeRound(get, set, round, porteurs);
      return;
    }
    const next = inBattleId(battle, battle.order[turn]);
    if (next && !isOutOfAction(next, catalogue)) break;
    sauterLeTour(get, set, battle.order[turn]);
    oublierLeTour(get, set, battle.order[turn]);
    battle = get().battle;
    if (!battle || battle.over) return;
  }
  // Tour suivant dans le MÊME Round.
  if (!ouvrirLeTour(get, set, turn)) return;
  maybeRunEnemyTurn(get, set);
}

/** L'ordre du Round `round` se pose (`ordreDuRound`), qui devait agir en dernier l'a payé, puis la fin du Round d'avant se
 *  joue. LDB 17 l.22-25 */
function entrerDansLeRound(get: Get, set: SetFn, round: number, porteurs: number): void {
  const { battle, catalogue } = get();
  if (!battle || battle.over) return;
  battle.order = ordreDuRound(battle.baseOrder ?? battle.order, battle.combatants, catalogue);
  for (const c of battle.combatants) if (c.actLastNextRound) { c.actLastNextRound = false; battle.log = prolonger(get(), battle.log, [evDuGeste('detail', { id: c.id, nom: nomDe(c) }, { verbe: 'agirEnDernier' }, OUPS)]); }
  if (comptePorteursDeSuite(get()) > porteurs && confierLaBorne(get, set, { repriseDuRound: { round, lignes: [] } })) return;
  jouerLaFinDuRound(get, set, { round, lignes: [] });
}

/** Relance l'Initiative de ceux qui sont dans l'ordre (`ouvrirLaPhaseDInitiative`) avant le Round `round`. LDB 13 l.43 */
function relancerLInitiative(get: Get, set: SetFn, round: number, porteurs: number): void {
  const battle = garanti(get().battle, undefined, 'combat qui relance l’Initiative');
  const relance = { round };
  const enLice = battle.combatants.filter((c) => (battle.baseOrder ?? battle.order).includes(c.id));
  if (!ouvrirLaPhaseDInitiative(get, set, enLice, { relanceDInitiative: relance })) reprendreLaRelance(get, set, relance, porteurs);
}

/** L'Initiative relancée : le nouvel ordre canonique se pose et se départage (`ouvrirLeDepartage`), puis le Round
 *  s'ouvre. LDB 13 l.31, l.43 */
export function reprendreLaRelance(get: Get, set: SetFn, { round, ordonnee }: NonNullable<PendingCascade['relanceDInitiative']>, porteurs = comptePorteursDeSuite(get())): void {
  const { battle, scene, catalogue } = get();
  if (!battle || battle.over) return;
  if (!ordonnee) {
    const enLice = new Set(battle.baseOrder ?? battle.order);
    const order = combatOrder(battle.combatants, isMerScene(scene), catalogue).filter((id) => enLice.has(id));
    set({ battle: { ...battle, order, baseOrder: order } });
    if (ouvrirLeDepartage(get, set, { relanceDInitiative: { round, ordonnee: true } })) return;
  }
  entrerDansLeRound(get, set, round, porteurs);
}

/** Joue les crochets de fin de Round à partir de `apres`, puis la révélation de ses lignes de héros et la frontière. Un
 *  crochet qui ouvre un dé ou un Test tient la main : la suite se joue à la clôture de sa séquence (`repriseDuRound`).
 *  CRB 042 l.53-55 */
export function jouerLaFinDuRound(get: Get, set: SetFn, { round, lignes: dites, apres }: NonNullable<PendingCascade['repriseDuRound']>): void {
  const battle = get().battle;
  const lignes = [...dites];
  let porteurs = comptePorteursDeSuite(get());
  let suspendu = false;
  if (battle && !battle.over) {
    emitCombatEvent('onRoundEnd', {
      get, set, battle,
      reprise: {
        apres,
        suspend: (id) => {
          const avant = porteurs;
          porteurs = comptePorteursDeSuite(get());
          suspendu = porteurs > avant && confierLaBorne(get, set, { repriseDuRound: { round, lignes, apres: id } });
          return suspendu;
        },
      },
      sink: (entree, c) => {
        const b = get().battle;
        if (b) b.log = prolonger(get(), b.log, [ev('etat', entree, c?.id)]);
        if (c && agitEnHeros(get(), c)) lignes.push(entree);
      },
    });
  }
  if (suspendu) return;
  if (lignes.length) pushReveal(get, set, { kind: 'round', title: tr('cf.titreDeFinDeRound', { n: round - 1 }), lines: lignes });
  publierLaTransition(set, { kind: 'round', round });
  resolveRoundBoundary(get, set);
}

/**
 * Fin de Round, RÉSUMABLE : (1) résout les morts lentes une par une — pour un combattant à Destin,
 * suspend (pendingFateSave 'slow') ; (2) finalise les morts restantes ; (3) décrément d'Avantage
 * + Engagement (une seule fois, après toutes les morts) ; (4) pré-emption d'initiative (Chance,
 * 3e usage) sinon sélection de l'acteur + IA. Une fenêtre de Destin, déjà ouverte par un crochet de fin de Round ou
 * ouverte ici, la suspend (`limiteDuRound`) ; `reprendreLaLimiteDuRound` la rejoue.
 */
export function resolveRoundBoundary(get: Get, set: SetFn): void {
  const { battle, catalogue } = get();
  if (!battle || battle.over) return;
  if (get().pendingFateSave) return suspendreLaLimiteDuRound(set, 'morts');
  // (1) Un mourant à Destin non résolu → suspend : la RESSOURCE en décide, comme au coup (`finalizeHeroDeath`). LDB 17 l.9, l.29
  const dying = battle.combatants.find((c) => (c.fate ?? 0) > 0 && (c.mortEnSuspens || inDeathCondition(c, catalogue)));
  if (dying) {
    ouvrirLaFenetreDuDestin(get, set, { heroId: dying.id, source: 'slow', cause: dying.mortEnSuspens?.cause ?? causeDeLaMortLente(dying) });
    return suspendreLaLimiteDuRound(set, 'morts');
  }
  // (2) Finaliser les morts lentes restantes (sans Destin) ; leurs déclencheurs suivent au balayage (`constaterLesMisesHorsDeCombat`).
  for (const c of battle.combatants) {
    if (!inDeathCondition(c, catalogue)) continue;
    const a: Applique = [];
    constaterDeces(c, causeDeLaMortLente(c), null, a, catalogue);
    const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, evLines(a, 'mort', c.id));
  }
  // (2bis) LDB 16 l.105 ; AA 07 l.7 ; LDB 17 l.29 ; #1595 c.6240485441
  const doomedBleed = (battle.bleedDoomed ?? [])
    .map((id) => inBattleId(battle, id))
    .filter((c): c is Combatant => !!c && !c.dead && !c.outOfRencontre);
  const bleedFate = doomedBleed.find((c) => (c.fate ?? 0) > 0);
  if (bleedFate) {
    ouvrirLaFenetreDuDestin(get, set, { heroId: bleedFate.id, source: 'slow', cause: { genre: 'hemorragie' } });
    return suspendreLaLimiteDuRound(set, 'morts');
  }
  for (const c of doomedBleed) {
    const a: Applique = [];
    constaterDeces(c, { genre: 'hemorragie' }, sourceDeLEtat(c, COND.hemorragique), a, catalogue);
    const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, evLines(a, 'mort', c.id));
  }
  battle.bleedDoomed = undefined;
  // (3) Avantage : LDB 14 l.219 ; AA 11 l.44 ; CRB 037 l.17 ; CRB 035 l.31. Engagé périmé : LDB 13 l.171.
  if (groupAdvantage(catalogue)) {
    const vivante = garanti(get().battle, undefined, 'combat en fin de Round');
    vivante.log = prolonger(get(), vivante.log, evLines(roundEndAdvantageTransfer(battle), 'detail'));
  }
  for (const c of battle.combatants) {
    if (porteLaReserve(c)) {
      const corps = [c, partenaireDElan(c)].filter((x) => x !== undefined);
      if (!groupAdvantage(catalogue) && !isOutOfAction(c, catalogue) && elanDe(c) > 0 && !corps.some((x) => x.gainedAdvThisRound)) perdreLElan(c, 1, 'finDeRound', catalogue);
      if (!corps.some((x) => x.meleeThisRound?.length)) perdreLElan(c, 'tout', 'pauseDuCombat', catalogue);
    }
    passerLeRoundDesInfluences(c); // LDB 09 l.108, l.219
    c.usedShieldReactionRound = false; // Porte-Bouclier (variante AA 13 l.84) : « une fois par Round »
    c.ripostesThisRound = undefined; // LDB 10 l.1037
    c.freeAttacksThisRound = undefined; // CRB 021 l.294 ; LDB 10 l.78 ; LDB 10 l.500
    c.servisCeRound = undefined; // EW 16 l.17-31
    c.dispelledThisRound = undefined; // Dissipation : « un seul Sort chaque Round » (LDB 46 l.156)
  }
  // Nuée (LDB 85 l.253) : tout opposant ENGAGÉ avec une nuée perd 1 PB en fin de Round (submergé).
  const swarms = battle.combatants.filter((s) => s.swarm && !isOutOfAction(s, catalogue));
  if (swarms.length)
    for (const c of battle.combatants) {
      if (c.swarm || isOutOfAction(c, catalogue) || !swarms.some((s) => isEngagedWith(c, s))) continue;
      const consequences: Applique = [];
      crochetsDeBlessure(get, set).onPerteHorsCoup(c, { blessures: 1, lieu: 'corps', auteur: null, mitigation: 'sans' }, consequences);
      for (const e of consequences) {
        const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, [e.sorte === 'fait' && e.fait.genre === 'etat' ? { kind: 'etat', entree: e, actorId: c.id, entite: { kind: 'etat', id: e.fait.id } } : { kind: 'degats', entree: e, actorId: c.id }]);
      }
    }
  for (const c of battle.combatants) c.gainedAdvThisRound = false;
  decayEngagement(battle.combatants);
  // « Avantages et Magie » : la convergence de Domaine ne vaut que DANS le Round (LDB 46 l.123-125).
  if (battle.domainCasts?.length) battle.domainCasts = undefined;
  // Zones persistantes (L11) : leur durée ; les zones épuisées se dissipent (fumée, Mur de feu…).
  if (battle.zones?.length) {
    const d = decayZones(zonesEnJeu({ battle }), get().gameTime);
    const finies = changerLesZones(get, set, d.zones);
    accorderLesSols(get, set, d.finies, d.sols);
    const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, [...d.journal, ...finies].map((e) => ev('information', e)));
  }
  ouvrirLeRoundSuivant(get, set);
}

/** Reprend la limite de Round que la file du Destin tenait ; rend `false` quand elle n'en tenait aucune. LDB 17 l.29 */
export function reprendreLaLimiteDuRound(get: Get, set: SetFn): boolean {
  const limite = get().battle?.limiteDuRound;
  if (!limite) return false;
  set((s: Jeu) => ({ battle: s.battle && { ...s.battle, limiteDuRound: undefined } }));
  if (limite === 'morts') resolveRoundBoundary(get, set);
  else ouvrirLeRoundSuivant(get, set);
  return true;
}

/** La fin de la limite de Round, ses décomptes joués : l'issue du combat, les Tests de fin de Round, la pause du Round neuf. */
function ouvrirLeRoundSuivant(get: Get, set: SetFn): void {
  // (4) Le combat est-il terminé à ce franchissement ? (morts lentes finalisées ci-dessus → victoire/défaite,
  //     capture des récompenses incluse). On tranche AVANT de proposer la fenêtre d'initiative.
  if (checkBattleOver(get, set)) {
    if (get().pendingFateSave) suspendreLaLimiteDuRound(set, 'ouverture');
    return;
  }
  // (4bis) Psychologie de FIN de Round (LDB 21 l.19, l.25, l.39). APRÈS le Destin et les décomptes UNE-FOIS-PAR-ROUND
  //     de `resolveRoundBoundary` (Avantage/Nuée/Engagement/zones — DÉJÀ appliqués), on
  //     ouvre UNE cascade (une BANDE par entrée de règle, applier 'psychologieDeCombat') qui SUSPEND la suite jusqu'à
  //     résolution. À sa fermeture (`roundBoundary`), le store enchaîne DIRECTEMENT sur `enterRoundStartPause`
  //     — surtout PAS `resolveRoundBoundary` (qui re-jouerait ces décomptes). Sinon (aucune séquence due), on
  //     enchaîne ici même.
  openRoundEndCascade(get, set);
  if (get().pendingCascade) return;
  enterRoundStartPause(get, set);
}

/** Pause de DÉBUT DE ROUND (LDB 17 l.25) : on s'arrête au début du Round pour montrer l'initiative (frise
 *  d'initiative) et permettre la pré-emption (Chance, 3e usage). L'IA reste gelée jusqu'à « Commencer le round »
 *  (`lancerLeRound`) — cf. garde de maybeRunEnemyTurn. EN COOP (arbitrage 2026-06-11) et en Auto-combat solo, seul le
 *  Round 1 s'arrête. Posée une fois les Tests d'ouverture du Round joués : par `lancerLeCombat` et `resolveRoundBoundary`
 *  quand aucune séquence n'est due, sinon à la clôture de la séquence (borne `roundBoundary`). */
export function enterRoundStartPause(get: Get, set: SetFn): void {
  const b = get().battle;
  if (!b || b.over) return;
  for (const c of b.combatants) if (c.shotsThisTurn) c.shotsThisTurn = 0; // Salve : compteur de tirs réinitialisé à chaque Round
  const enMarche = Object.entries(b.survolees ?? {}).flatMap(([id, cases]) => (cases.length ? [id] : []));
  const reset = { ...b, ...etatDeTourNeuf(), crewActed: {}, survolees: {}, enMarche, carburantBrule: undefined }; // par Round (`BattleState.crewActed`, `survolees`, `enMarche`, `carburantBrule`)
  // Après le Round 1, les Rounds s'enchaînent sans pause en coop (sauf main levée) et en Auto-combat SOLO (l'IA joue
  // tout le groupe) ; le Round 1 garde sa pause (ready-check de la coop), comme le mode manuel/Rapide chaque Round.
  const enchaine = get().net.mode === 'local' ? cadenceAutoCombat() : !(b.handRaisedBy?.length);
  if (b.round > 1 && enchaine) {
    set({ battle: reset, pendingRoundStart: null });
    lancerLeRound(get, set);
    return;
  }
  // Pause de début de Round : PERSONNE n'est actif (turn -1) — `lancerLeRound` posera le tour.
  set({ battle: { ...reset, turn: -1, handRaisedBy: [] }, pendingRoundStart: { round: b.round } });
}

/** Lance le Round que la pause tenait : la pause se ferme et toute visée Tir rapide armée retombe, puis les tirs
 *  d'interruption, et `ouvrirLeRound` au bout de leur boucle (LDB 11 l.97-103). Rien ne suit ici : un tir qui tient la
 *  main emporte la boucle dans sa suite (`enchainement: 'tirRapide'`). Corps de `fenetreValider('debutDuRound')`, joué
 *  aussi par l'enchaînement des Rounds sans pause. */
export function lancerLeRound(get: Get, set: SetFn): void {
  set({ pendingRoundStart: null, preemptAiming: null });
  jouerFlowEntier(runPreemptShots(get, set) ? MAIN_RENDUE : undefined);
}

/** IA : si le combattant actif est PILOTÉ par l'IA (ennemi sans MJ, allié IA ou héros en Auto-combat),
 *  il agit puis passe la main — cf. `aiDriven`. SEUL point de reprise d'un tour en cours (#1852, #3058, #3059) :
 *  rappelé par tout ce qui relance le combat (`reprendreLaCadence`, clôture d'une fenêtre, scrutation de recette), il
 *  réarme la frappe pilotée PARQUÉE du joueur, ne décide qu'un tour que l'IA n'a pas décidé, et ne réarme d'un tour
 *  décidé que sa suite PARQUÉE ; resté sans suite hors du jeu de son geste (`tourEnJeu`), il se re-décide, borné. */
export function maybeRunEnemyTurn(get: Get, set: SetFn) {
  if (!detientLAutoriteDuJeu(get())) return;
  if (combatAdvanceBlocked(get(), { roundStart: true })) return;
  const battle = get().battle!;
  const active = activeCombatant(battle);
  if (!active) return;
  if (servirLaFrappePilotee(get, set, battle, active)) return;
  if (!aiDriven(get(), active)) return;
  // L'acteur que l'IA pilote est hors de combat : son tour est fini (comme `resumeSuspendedAI`).
  if (isOutOfAction(active, get().catalogue)) { advanceTurn(get, set); return; }
  const tour = tourEnCoursDe(battle, active.id);
  if (tour?.decide) {
    if (tour.parquee && tour.suite) reprendreLaSuite(get, set, active, tour);
    // Tour décidé resté sans suite hors du jeu de son geste (frappe rendue à la main puis défaite ou jouée, Auto-combat
    // remis, frappe pilotée caduque) : l'IA re-décide, bornée (`redeciderLeTour`).
    else if (!tour.suite && !tourEnJeu) redeciderLeTour(get, set, active);
    return;
  }
  programmer(() => runEnemyAI(get, set, active.id), beatHold(get, 'turnHandoff'));
}

/** Une frappe pilotée armée tient le tour jusqu'à son ouverture. Une frappe parquée se réarme à la reprise. */
function servirLaFrappePilotee(get: Get, set: SetFn, battle: BattleState, acteur: Combatant): boolean {
  const tour = tourEnCoursDe(battle, acteur.id);
  if (!tour || !estPilotee(tour.suite?.geste)) return false;
  if (tour.parquee) reprendreLaSuite(get, set, acteur, tour);
  return true;
}

/** Réarme la suite parquée de `tour` ; un geste de l'IA dont le budget est déjà dépensé devient « poursuivre ». */
function reprendreLaSuite(get: Get, set: SetFn, acteur: Combatant, tour: TourEnCours): void {
  let geste = tour.suite!.geste;
  if (GENRES_DE_GESTE[geste.kind].decideParLIA && budgetCaduc(get().battle!, acteur, geste, get().catalogue)) {
    tour.suite = undefined;
    geste = { kind: 'poursuivre' };
  }
  armerLaSuite(get, set, acteur, geste, beatHold(get, GENRES_DE_GESTE[geste.kind].tenue));
}

/** SEUL armeur d'un geste différé du tour en cours (#3058, #3059), de l'IA ou du joueur : écrit la suite sous la clé
 *  du tour courant, numérotée par son armement, pose le réticule d'une frappe d'IA, et la joue après `delai`
 *  (sur-le-champ à 0 sans déplacement associé), derrière `avant`, qui la trouve armée. Après un déplacement, la tenue minimale est celle d’`afterMove`.
 *  Seule autre écriture de la suite, sans minuteur : la `reprise` qu'une frappe pilotée remet
 *  PARQUÉE dans `jouerLaSuite`, que `maybeRunEnemyTurn` réarme par ici. Un « poursuivre » n'écrase jamais un autre geste en attente : il est refusé (`false`), sans
 *  rien écrire ni programmer, comme tout geste de l'IA dont l'acteur n'a plus la main (`tourPasse`). Le geste de l'IA d'un acteur hors de combat devient « poursuivre ». */
export function armerLaSuite(get: Get, set: SetFn, acteur: Combatant, geste: GesteDeSuite, delai: number, apresDeplacement?: readonly string[], avant?: () => void): boolean {
  const s = get();
  if (!detientLAutoriteDuJeu(s) || !s.battle) return false;
  const battle = s.battle;
  if (!estPilotee(geste) && tourPasse(battle, acteur)) return false;
  // L'acteur hors de combat ne joue plus le geste de l'IA : son tour finit, sans télégraphe.
  if (GENRES_DE_GESTE[geste.kind].decideParLIA && isOutOfAction(acteur, get().catalogue)) geste = { kind: 'poursuivre' };
  const cle = cleDeTour(battle, acteur.id);
  const tour = tourEnCoursDe(battle, acteur.id) ?? (battle.tourEnCours = { cle, armements: 0 });
  if (geste.kind === 'poursuivre' && tour.suite && tour.suite.geste.kind !== 'poursuivre') return false;
  // La frappe du joueur devance un geste de l'IA en attente : il reprend derrière elle (`jouerLaSuite`).
  if (estPilotee(geste) && tour.suite && !estPilotee(tour.suite.geste)) geste = { ...geste, reprise: tour.suite.geste };
  const n = ++tour.armements;
  tour.suite = { geste, n };
  delete tour.parquee;
  if (geste.kind === 'poursuivre') effacerLesTelegraphes(get, set, acteur.id);
  if (geste.kind === 'frappe') {
    const cible = inBattleId(battle, geste.cibleId);
    // Télégraphe (réticule + ligne — PLEINE en mêlée, pointillée au tir) pendant la pré-attaque :
    // même affordance que la visée du joueur, des deux côtés.
    if (cible) set({ actorAim: { fromId: acteur.id, toId: cible.id, kind: firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, acteur, cible, geste.weaponUid, battle.combatants, undefined, undefined, get().catalogue).type === 'distance' ? 'tir' : acteur.chargedThisTurn ? 'charge' : 'melee' } });
    bus.emit(EVT.SCENE_DIRTY);
  }
  const tenue = apresDeplacement ? Math.max(delai, beatHold(get, 'afterMove')) : delai;
  avant?.();
  if (tenue > 0) programmer(() => jouerLaSuite(get, set, acteur.id, cle, n), tenue, apresDeplacement);
  else jouerLaSuite(get, set, acteur.id, cle, n);
  return true;
}

/** SEULE garde d'un geste différé (#3058, #3059) : il ne part que s'il est l'armement `n` de la suite du tour `cle`,
 *  tour courant ; une main tenue à l'échéance, ou un geste de l'IA dont elle n'a plus le siège, est PARQUÉ, et
 *  `maybeRunEnemyTurn` le réarmera. Consommé AVANT d'être exécuté : un geste part au plus une fois. Un geste de l'IA
 *  dont l'acteur est hors de combat, ou dont le budget est déjà dépensé (`budgetCaduc`), se poursuit (`poursuivreLeTour`) ; une frappe
 *  pilotée caduque (acteur hors de combat, cible morte ou absente, Action prise sans attaque gratuite qui reste)
 *  s'abandonne : le tour du joueur reste le sien, celui que l'IA conduit se re-décide (`maybeRunEnemyTurn`). Une frappe pilotée qui devançait un geste de l'IA le remet en
 *  suite PARQUÉE, numérotée, sans minuteur (`reprise`). */
function jouerLaSuite(get: Get, set: SetFn, acteurId: string, cle: string, n: number): void {
  const s = get();
  if (!detientLAutoriteDuJeu(s)) return;
  const battle = s.battle;
  const tour = battle?.tourEnCours;
  const acteur = battle ? inBattleId(battle, acteurId) : undefined;
  if (!battle || battle.over || !acteur || !tour || tour.cle !== cle || cle !== cleDeTour(battle, acteurId) || tour.suite?.n !== n) {
    // Périmé : ses télégraphes s'effacent, sauf si l'acteur a une suite plus récente qui les porte.
    if (!(battle && tour?.suite && tour.cle === cleDeTour(battle, acteurId))) effacerLesTelegraphes(get, set, acteurId);
    return;
  }
  const { geste } = tour.suite;
  const genre = GENRES_DE_GESTE[geste.kind];
  if (combatAdvanceBlocked(get()) || (genre.decideParLIA && !aiDriven(get(), acteur))) {
    tour.parquee = true;
    return;
  }
  tour.suite = undefined;
  delete tour.parquee;
  if (genre.decideParLIA && (isOutOfAction(acteur, get().catalogue) || budgetCaduc(battle, acteur, geste, get().catalogue))) {
    poursuivreLeTour(get, set, acteur);
    return;
  }
  const jouer = (): void => {
    if (estPilotee(geste) && geste.reprise) {
      tour.suite = { geste: geste.reprise, n: ++tour.armements };
      tour.parquee = true;
    }
    switch (geste.kind) {
      case 'chargeDeChoc':
        poursuivreLaChargeDeChoc(get, set, geste.charge);
        return;
      case 'frappePilotee': {
        const cible = inBattleId(battle, geste.pa.targetId);
        if (isOutOfAction(acteur, get().catalogue) || !cible || cible.dead || (!geste.pa.freeManeuverId && !frappeDArmeJouable(battle, acteur, get().catalogue))) {
          maybeRunEnemyTurn(get, set); // celui du joueur reste le sien
          return;
        } // LDB 21 l.33
        const arme = attackWeaponOf(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, battle, acteur, cible, geste.pa, get().catalogue);
        if (arme.type === 'melee' && distanceDeLAttaque(get(), acteur, cible, arme, get().catalogue) > reachTiles(arme, echelleDe(get().scene))) {
          journaliser(get, set, [entreeDeRefus({ motif: 'meleeOutOfRange' })], 'information', { actorId: acteur.id });
          if (geste.pa.fromCharge) set({ battle: { ...markActed(get, set), action: null } }); // LDB 15 l.35 ; VDM 04 l.373-380
          maybeRunEnemyTurn(get, set);
          return;
        }
        openAttackCascade(get, set, geste.pa, 'Attaque', 'action/attaquer');
        jouerLesFenetresDuPiloteIA(get); // la fenêtre qu'ouvre la frappe d'un combattant que l'IA conduit (#5042)
        maybeRunEnemyTurn(get, set); // le Test avant le coup, joué sur place, a pu y renoncer. AA 07 l.117
        return;
      }
      case 'poursuivre':
        poursuivreLeTour(get, set, acteur);
        return;
      case 'frappe': {
        const cible = inBattleId(battle, geste.cibleId);
        if (!cible || isOutOfAction(cible, get().catalogue)) { advanceTurn(get, set); return; }
        frapperParLeGeste(get, set, acteur, cible, geste);
        return;
      }
      case 'sort': {
        const cible = inBattleId(battle, geste.cibleId);
        if (!cible) { advanceTurn(get, set); return; }
        const avant = etatDuGeste(get, acteur);
        castSpell(get, set, acteur, cible, geste.spellId, null, geste.supportUid, undefined, geste.libre);
        // Étape tenue (ennemi `groupOwner`, héros en Auto-combat) : la modale d'incantation témoin (Lancer →
        // Appliquer, Contre-sort en étapes entre deux) SUSPEND le tour de l'IA ; non tenue, elle se joue d'office (#3892). La reprise
        // est portée par le dénouement de la séquence → resumeEnemyTurn. castSpell peut refuser (contrecoup bloquant,
        // hors de portée…) → pas de modale → l'acteur passe.
        if (get().pendingCast || combatAdvanceBlocked(get())) return;
        if (rienNaBouge(get, acteur, avant)) advanceTurn(get, set);
        else armerLaSuite(get, set, acteur, { kind: 'poursuivre' }, beatHold(get, 'enemyAdvance'));
        return;
      }
      case 'zone':
        clearActorAoe(get, set, acteur.id);
        lancerLaZone(get, set, acteur, geste);
        return;
      case 'deplacer':
        clearActorMove(get, set, acteur.id);
        deplacerPuisSuivre(get, set, acteur, geste);
        return;
    }
  };
  // Le geste se joue dans le tour EN JEU : une reprise qu'il déclenche ne le re-décide pas (`maybeRunEnemyTurn`) ; la
  // frappe pilotée caduque, rendue sans geste joué, le laisse re-décider.
  if (estPilotee(geste)) jouer();
  else enJeu(jouer);
}

/** La frappe d'un tour d'IA par le GESTE du joueur (#5042) : l'attaque de l'offre (`armerLAttaque`) sur la cible, par le clic du joueur
 *  (`cliquerLaCase`) sous le pilote IA, Charge armée (`charge`) ; la fenêtre d'attaque reçoit les réglages de la
 *  décision (arme, deux armes). Refusé, rien n'a bougé : la cible est écartée et l'IA re-décide (`redeciderLeTour`).
 *  Une fenêtre ouverte reprend le tour à sa fermeture ; sinon « poursuivre » (`poursuivreApresLaFrappe`). */
function frapperParLeGeste(get: Get, set: SetFn, acteur: Combatant, cible: Combatant, geste: Extract<GesteDeSuite, { kind: 'frappe' }>): void {
  const avant = etatDuGeste(get, acteur);
  const offre = offreDuGeste(get, acteur, geste.weaponUid);
  const arme = offre?.weaponUid ? undefined : geste.weaponUid;
  poserLesReglages(get, acteur, 'attaque', [
    ...(arme ? [['attaque', 'arme', arme] satisfies ArgumentsDuReglage] : []),
    ...(geste.deuxArmes ? [['attaque', 'deuxArmes', true] satisfies ArgumentsDuReglage] : []),
    ...(feinteDeLIA(get().battle, acteur, cible, get().catalogue) ? [['attaque', 'feinte', true] satisfies ArgumentsDuReglage] : []), // CRB 021 l.262
  ]);
  jouerSousLePiloteIA(get, acteur, () => jouerLOffre(get, offre, cible, geste.charge ? 'charge' : undefined), cible.id);
  // L'IA ne défait jamais son approche : elle est irrévocable dès le geste joué (`sealApproachMoves`, LDB 21 l.27).
  sealApproachMoves(get, set, inBattleId(get().battle!, acteur.id));
  if (rienNaBouge(get, acteur, avant)) return redeciderLeTour(get, set, acteur, { cibleId: cible.id });
  poursuivreApresLaFrappe(get, set, acteur);
}

/** La suite du tour après une frappe de l'IA : rien tant qu'une fenêtre la tient ou que sa frappe pilotée attend son
 *  ouverture (leur fermeture reprend le tour) ; sinon « poursuivre » (`poursuivreLeTour`). */
function poursuivreApresLaFrappe(get: Get, set: SetFn, acteur: Combatant): void {
  if (combatAdvanceBlocked(get()) || frappePiloteeEnAttente(get().battle!, acteur.id)) return;
  armerLaSuite(get, set, acteur, { kind: 'poursuivre' }, beatHold(get, 'postAttack'));
}

/** SEULE sortie d'un geste joué du tour de l'IA (#5179) : ses gratuites, l'Action prise (`drainerLesGratuites`), puis
 *  son Action de plus (`prendreLActionDePlus`), puis la re-décision sur le budget vivant (`redeciderLeTour`), que la décision lit par les portes du joueur (`refusDuMouvement`,
 *  `sansAction`). Sans Action ni Mouvement, un geste gratuit encore voulu se joue
 *  (`gesteVoulu`), sinon, ou pour l'acteur que l'IA ne conduit plus, un véhicule ou un hors de combat, le tour
 *  finit. LDB 13 l.14 */
function poursuivreLeTour(get: Get, set: SetFn, acteur: Combatant): void {
  if (!aiDriven(get(), acteur) || isVehicle(acteur) || isOutOfAction(acteur, get().catalogue)) return advanceTurn(get, set);
  if (get().battle!.acted && drainerLesGratuites(get, acteur)) return;
  if (actionDePlusOfferte(acteur, get().battle!, get().catalogue)) jouerSousLePiloteIA(get, acteur, (a) => a.prendreLActionDePlus());
  const battle = get().battle!;
  if (battle.acted && refusDuMouvement(battle, acteur, echelleDe(get().scene), get().catalogue)) {
    const input = buildAiInput(acteur, get);
    const geste = gesteVoulu({ get, moi: acteur, input, decision: decisionNotee(input) });
    if (!geste) return advanceTurn(get, set);
    jouerLeGesteVoulu(get, acteur, geste);
    return poursuivreApresLaFrappe(get, set, acteur);
  }
  redeciderLeTour(get, set, acteur);
}

/** Le sort de ZONE d'un tour d'IA (ZdE, LDB 47 l.28), au centre décidé par l'IA pure. */
function lancerLaZone(get: Get, set: SetFn, acteur: Combatant, { spellId, supportUid, centre, libre }: Extract<GesteDeSuite, { kind: 'zone' }>): void {
  if (!castZoneSpell(get, set, acteur, spellId, null, supportUid, libre)) { advanceTurn(get, set); return; } // pas une zone chiffrable → passe
  const pc = get().pendingCast;
  // Un refus, ou un Test de Conscience perdu, passe le tour ; celui qu'une fenêtre joue le reprend à sa fermeture.
  if (!pc) { if (!combatAdvanceBlocked(get())) advanceTurn(get, set); return; }
  // Porte le centre auto-choisi sur le pending (zone non encore posée, `center` reste null pour que le
  // Contre-sort s'intercale) — `jetValider('incantation')` PARTAGÉ posera la zone dessus, sur l'hôte qui l'applique.
  if (pc.zone) set({ pendingCast: { ...pc, zone: { ...pc.zone, autoCenter: centre } } });
  // Jet figé de l'IA, Surincantation comprise (`aiOvercastPlan`), puis le MÊME « Valider » PARTAGÉ que
  // le missile : il cède la main au Contre-sort dû, sinon pose la zone sur autoCenter (caster aiDriven) et reprend le
  // tour de l'IA.
  get().jetLancer('incantation');
  get().jetValider('incantation');
}

/** Le déplacement d'un tour d'IA, puis sa suite. La Marche et la Course se jouent par le GESTE du joueur
 *  (`cliquerLaCase`, sous `jouerSousLePiloteIA`) : chemin et empreinte de la monture, Test de Course, Peur ; Engagé, le
 *  geste ouvre le Désengagement, que la décision règle (`reglagesDuDesengagement`), puis le même clic le fait partir.
 *  Un geste refusé, où rien n'a bougé, écarte sa case et l'IA re-décide (`redeciderLeTour`). Arrivé au contact en
 *  Marchant, il frappe ; sinon son tour finit après le glissé. */
function deplacerPuisSuivre(get: Get, set: SetFn, enemy: Combatant, mv: Extract<GesteDeSuite, { kind: 'deplacer' }>): void {
  const depuis = { ...enemy.pos! };
  const avant = etatDuGeste(get, enemy);
  const clic = () => get().cliquerLaCase({ ...mv.vers }, undefined, { confirm: true, ...(mv.allure === 'course' ? { intentionId: 'course' } : {}) });
  const engage = adversairesEngages({ active: enemy, battle: get().battle! }, get().catalogue).length > 0;
  if (engage) poserLesReglages(get, enemy, 'desengagement', reglagesDuDesengagement(get, enemy));
  jouerSousLePiloteIA(get, enemy, () => {
    clic();
    if (engage && !tourPasse(get().battle!, enemy) && !combatAdvanceBlocked(get()) && !adversairesEngages({ active: enemy, battle: get().battle! }, get().catalogue).length) clic();
  });
  // Le Désengagement tenu (fenêtre ouverte) : le déplacement se parque et se rejoue à sa fermeture (`budgetCaduc`).
  if (engage && combatAdvanceBlocked(get())) return void armerLaSuite(get, set, enemy, mv, 0);
  const moi = inBattleId(get().battle!, enemy.id) ?? enemy;
  const bouge = !!moi.pos && (moi.pos.x !== depuis.x || moi.pos.y !== depuis.y || (moi.pos.z ?? 0) !== (depuis.z ?? 0));
  // L'IA ne défait jamais son déplacement : il est irrévocable dès le geste joué (`sealApproachMoves`, LDB 21 l.27).
  if (bouge) sealApproachMoves(get, set, moi);
  else if (rienNaBouge(get, moi, avant)) return redeciderLeTour(get, set, moi, { case: mv.vers });
  armerLaFrappeOuPoursuivre(get, set, moi, mv, bouge ? porteursDuDeplacement(get().battle!, moi) : undefined);
}

/** La re-décision du tour de l'IA : quand le geste lui refuse une case ou une cible, elle est écartée
 *  (`TourEnCours.casesRefusees`, `ciblesRefusees`) ; le tour resté sans suite se re-décide tel quel. Au plus
 *  `REDECISIONS_DU_TOUR_MAX` fois ; au-delà, son tour finit. */
function redeciderLeTour(get: Get, set: SetFn, enemy: Combatant, refus?: { case: Pt } | { cibleId: string }): void {
  if (tourPasse(get().battle!, enemy)) return;
  const tour = tourEnCoursDe(get().battle!, enemy.id);
  if (!tour) return advanceTurn(get, set);
  if (refus && 'case' in refus) tour.casesRefusees = [...(tour.casesRefusees ?? []), tileKey(refus.case.x, refus.case.y, refus.case.z ?? 0)];
  else if (refus) tour.ciblesRefusees = [...(tour.ciblesRefusees ?? []), refus.cibleId];
  tour.redecisions = (tour.redecisions ?? 0) + 1;
  if (tour.redecisions > REDECISIONS_DU_TOUR_MAX) return advanceTurn(get, set);
  if (isVehicle(enemy)) return conduireLeVehicule(get, set, enemy);
  deciderLeTour(get, set, enemy);
}

/** La suite d'un déplacement de l'IA : la frappe s'il arrive au contact, la frappe encore jouable
 *  (`frappeDArmeJouable`, l'attaque gratuite comprise après une Course) ; sinon « poursuivre ». LDB 15 l.41 ; LDB 21 l.33 */
function armerLaFrappeOuPoursuivre(get: Get, set: SetFn, enemy: Combatant, mv: Extract<GesteDeSuite, { kind: 'deplacer' }>, apresDeplacement: readonly string[] | undefined): void {
  const tgt = mv.thenTargetId === undefined ? undefined : inBattleId(get().battle!, mv.thenTargetId);
  // LDB 40 l.74
  if (!tgt || !frappeDArmeJouable(get().battle!, enemy, get().catalogue) || refusPriereImposee(enemy) || distanceDeContact(get().scene, enemy, tgt, get().catalogue) > meleeReachTiles(enemy.weapons, echelleDe(get().scene))) {
    armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, 0, apresDeplacement);
    return;
  }
  armerLaSuite(get, set, enemy, { kind: 'frappe', cibleId: tgt.id }, TEMPO.preAttack, apresDeplacement);
}

/** Applique le Round de Focalisation jeté `step` : son DR (`drDuJetDeFocalisation`), cumulé à la réserve du lanceur
 *  (`progresDeFocalisation`), la malepierre et le composant consumés, celui-ci porté par la réserve,
 *  ce que coûte le dé (`suitesDuTest`), et l'Action du lanceur (`payerLesActions`). Le Round d'une Activité
 *  cumule au Rituel du lanceur (`Combatant.ritual`), sans composant lié (#879). LDB 46 l.89, l.107-113, l.128-140, l.173 ; LDB 49 l.5 ; LDB 12 l.174 ;
 *  CRB 076 l.113 ; VDM 02 l.139, l.145-149, l.157-165, l.777 ; MDG 02 l.186 ; LDB 17 l.68 */
export function appliquerLaFocalisation(get: Get, set: SetFn, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const caster = garanti(actorIn(get(), step.actorId ?? ''), step.id, 'lanceur de la Focalisation');
  const spell = auDomaineDuLancement(caster, sortDeLaFocalisation(step, cat), cat);
  const ni = garanti(step.extendedDrTarget, step.id, 'NI du Sort focalisé');
  const atSea = seaMagicContext(get()).atSea;
  const { roll, success, sl } = step.result;
  const { dr, malepierreConsumed } = drDuJetDeFocalisation(caster, spell, { success, sl }, atSea, magieDuLieu(get(), caster), cat);
  const { isCritical, isFumble } = critiqueDeLaFocalisation(get(), step, cat);
  const res: FocusResult = { dr, success, isCritical, isFumble, roll, target: step.result.target, sl };
  const { total, echoue } = progresDeFocalisation(spell, res, caster, ni, cat);
  const avant = caster.focus;
  const contrecoups = contrecoupsDuSort(caster, spell, 'focalisation', cat);
  const testee = focalisationTestee(caster, spell, cat)?.spec;
  const canal = canauxOuverts(caster, spell).find((v) => v === testee);
  const lignes: EntreeDuJournal[] = [entreeDeFocalisation(caster, spell, res, cat)];
  const composant = (avant?.spell === spell.id && !!avant.composant) || useSpellComponent(caster, spell.id, lignes, cat, get()); // LDB 46 l.109-113
  const reserve = isCritical ? focusCriticalDR(caster, total, ni, cat) : total;
  // LDB 46 l.130, l.136
  caster.focus = echoue ? undefined : { spell: spell.id, ...domaineDe(spell), ...(canal === undefined ? {} : { canal }), dr: reserve, ...(composant ? { composant } : {}), ...(reserve >= ni ? { roundsLeft: roundsDeReserveAboutie(cat) } : {}) };
  const malepierreItem = malepierreConsumed ? malepierreItemOf(caster) : undefined;
  consumeMalepierre(caster, malepierreConsumed, cat);
  if (malepierreItem && !maitriseLaMalepierre(caster, get().catalogue)) runConsumable(get, set, caster, malepierreItem);
  const perte = isFumble ? perteDeFocalisation(cat) : undefined;
  let propre = isFumble && !perte ? tableDeMaladresseDeFocalisation(cat) : null;
  if (isCritical && focalisationCritiqueImparfaite(cat)) {
    const seaMajeure = domainSeaFocusCritMiscastMajeure(auVentDuLieu(caster, spell, magieDuLieu(get(), caster), cat), atSea, cat);
    const par = sourceDeLaCapacite(caster, 'focusNoMiscastOnDouble', cat);
    if (par) propre = seaMajeure ? 'mineure' : null; // MDG 02 l.186
    else propre = seaMajeure ? 'majeure' : 'mineure';
    if (!propre && par && !doublesImparfaits(caster, cat)) lignes.push(entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee', par }));
  }
  lignes.push({ sorte: 'etendu', test: 'focalisation', porteur: nomDe(caster), objet: dataLabel(spell.label), cumul: reserve, cible: ni });
  // LDB 46 l.140 ; VDM 02 l.149 ; CRB 070 l.63
  if (perte) lignes.push(...perdreDeLaFocalisation(get, set, caster, spell, perte.de, composant));
  const suites = suitesDuTest(get, caster, contrecoups, { propre, roll, reussi: success, composant: composant || !!perte });
  jouerLesOpsDuDe(get, set, caster, suites.ops);
  const regime = { ...regimeDuSort(caster, contrecoups, spell, composant, cat), dr };
  for (const { severite, zone, sansRemede } of suites.tirages) lignes.push(...applyMiscast(get, set, caster, severite, { ...regime, ...sujetsDuTirage(get, caster, zone), sansRemede }));
  if (!success) lignes.push(...subirLEnergieEtrangere(get, set, caster, [spell.domainId?.id, ...energiesManiees(caster, cat)], suites.tirages.length ? spell.domainId?.id : undefined));
  const enCombat = get().battle;
  if (enCombat) set({ battle: tenirLaReserve(enCombat, 'focalisation') }); // VDM 02 l.139 ; CRB 070 l.59
  noterLaMagieDuTour(get, set, caster);
  return [...lignes, ...payerLesActions(get, set, [caster.id, ...participantsDuJet(step)], step.meta?.source)];
}

/**
 * Cascade de FIN de Round (combat) — un SEUL `pendingCascade` fusionnant les Tests d'upkeep
 * INFLUENÇABLES (Empoisonné → récupération du Brisé → se-fatiguer, LDB 16) PUIS les BANDES de la passe
 * de Psychologie de fin de Round (`passeDePsy`, LDB 21 l.19, l.25, l.39). Les ENNEMIS sont déjà résolus en silence par les hooks
 * `roundBoundary` (poison-resist/broken-recovery/se-fatiguer). Ordre choisi : upkeep AVANT la
 * Peur (les effets de Round RAW — dont les hooks ennemi — précèdent la révélation/Psychologie de fin
 * de Round, et la sortie d'un État Sonné/Brisé peut influer sur l'état d'esprit) ; ENTRE familles cet
 * ordre est conservé, mais il vaut famille par famille (tous les upkeeps, puis les bandes)
 * et non plus héros par héros — une bande est UNE question posée à N héros, elle ne peut pas
 * s'entrelacer avec l'entretien de chacun d'eux. Appelée au franchissement de Round APRÈS
 * l'entretien/le Destin ; suspend l'IA jusqu'à résolution.
 */
export function openRoundEndCascade(get: Get, set: SetFn): void {
  const battle = get().battle;
  if (!battle || battle.over || get().pendingFateSave) return; // une séquence en vol n'interdit rien : doctrine du slot (`startCascade`)
  arriveesDues(get, set);
  const steps: BuiltCascadeStep[] = impactsDus(get, set);
  if (get().battle?.over) return;
  for (const c of get().battle!.combatants) {
    // Le porteur de tout siège entre par sa surface (#1262), même prédicat que les hooks `roundBoundary` et
    // `deferInteractiveTest`. LDB 16 l.68-78
    steps.push(...collectHeroRoundEndUpkeep(get, c));
  }
  // Psychologie du Round qui se CLÔT (le franchissement a déjà incrémenté `round`). LDB 21 l.19, l.25, l.39
  steps.push(...combatPsychBands(get().catalogue)(passeDePsy(get, set, collectRoundEndPsych, battle.round - 1)));
  // Séquence d'accueil : celle en vol, quel que soit son `purpose` (doctrine de `revealPurpose`), jamais parquée.
  if (steps.length) openSequence(get, set, { title: tr('step.finDeRound'), icon: 'temps/heure', purpose: revealPurpose('combat', false)(get()), steps, borne: 'roundBoundary' });
  // Une révélation d'entretien du franchissement a pu l'ouvrir seule : sa fermeture ouvre le Round (#2916).
  bornerLaSequenceOuverte(get, set, { roundBoundary: true });
}

/** Clôt le tour d'une coque IA (readability : mêmes tenues que le tour ennemi). Ne progresse PAS si la bordée a
 *  conclu le combat (reddition/naufrage — `checkBattleOver` l'a déjà fermé). */
function endShipTurn(get: Get, set: SetFn, ship: Combatant, delay?: number): void {
  armerLaSuite(get, set, ship, { kind: 'poursuivre' }, delay ?? beatHold(get, 'enemyAdvance'));
}

/** `moi` largue sa bombe là où il est passé, si le souffle y prend un adversaire et personne d'autre ; rend `true` si le geste
 *  est parti. DPG 27 l.115 */
function larguerPourLIA(get: Get, set: SetFn, moi: Combatant): boolean {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene || battle.acted || !canTakeAction(moi, cat)) return false;
  for (const w of bombesALarguer(get, moi)) {
    const servie = w.uid === undefined ? undefined : posteDeLaBataille(w.uid, battle.combatants);
    const largage = servie && meilleurLargage(get, moi, w, casesDeLargage(scene, battle, servie.porteur, cat));
    if (!largage) continue;
    jouerSousLePiloteIA(get, moi, (a) => {
      if (moi.mannedPoste !== servie.poste || get().battle?.selectedAttack !== 'poste') a.armerLAttaque(moi.mannedPoste === servie.poste ? 'poste' : `poste:${w.uid}`);
      commitPlacedZone(get, set, largage.pt);
    });
    if (!get().battle?.acted && !combatAdvanceBlocked(get())) continue;
    armerLaSuite(get, set, moi, { kind: 'poursuivre' }, beatHold(get, 'postAttack'));
    return true;
  }
  return false;
}

/** Le tour d'une coque que mène l'IA (`menerLaCoque`). */
function runShipAI(get: Get, set: SetFn, ship: Combatant): void {
  const arret = menerLaCoque(get, set, ship, ship);
  if (arret !== 'fenetre') endShipTurn(get, set, ship, arret === 'bordee' ? TEMPO.aimTelegraph : undefined);
}

/** Le tour d'un véhicule : celui de la coque (`runShipAI`), rien pour un autre. */
const conduireLeVehicule = (get: Get, set: SetFn, vehicule: Combatant): void =>
  (estNavire(vehicule, get().catalogue) ? runShipAI(get, set, vehicule) : endShipTurn(get, set, vehicule));

export function runEnemyAI(get: Get, set: SetFn, enemyId: string) {
  const s = get();
  const { battle, scene } = s;
  if (!detientLAutoriteDuJeu(s) || !battle || !scene || battle.over) return;
  if (!tientLeTour(battle, enemyId)) return;
  const enemy = inBattleId(battle, enemyId);
  if (!enemy || isOutOfAction(enemy, get().catalogue)) return advanceTurn(get, set);
  // Re-test du prédicat de contrôle À L'ENTRÉE : `maybeRunEnemyTurn` l'a évalué AVANT de
  // différer par `programmer`, et `affecterLeSiegeMJ` (`reseau.ts`) n'attend aucune fenêtre de combat —
  // un siège MJ pris entre la planification et le tir rend cet acteur conduit à la MAIN. On rend la main
  // sans jouer : le MJ le pilote via l'UI (`controlsCombatant`), l'IA n'a plus à décider pour lui.
  if (!aiDriven(get(), enemy)) return;
  // DÉCISION DU TOUR (#1852, #3058) — un tour se décide UNE fois, et seulement quand c'est celui de son porteur :
  //  - un beat armé avant que le tour ne tourne tirerait un tour HORS de son rang (ordre d'initiative) ;
  //  - une fenêtre ouverte tient la main (`combatAdvanceBlocked`) : l'IA n'a rien à décider par-dessus ;
  //  - un second appel pour le MÊME « round:turn:id » est un DOUBLON : le tour décidé se poursuit par SA suite.
  // Le refus est SILENCIEUX : c'est un appel qui arrive trop tard (ou deux fois).
  if (combatAdvanceBlocked(s)) return;
  const tour = tourEnCoursDe(battle, enemyId);
  if (tour?.decide || estPilotee(tour?.suite?.geste)) return;
  if (tour) tour.decide = true;
  else battle.tourEnCours = { cle: cleDeTour(battle, enemyId), decide: true, armements: 0 };
  // Couche MER (navire-unité) : une coque IA agit en UNITÉ via des Tests d'équipage (manœuvre/bordée), pas comme
  // une créature (ni psychologie, ni marche de fantassin). Branche DÉDIÉE — `chooseEnemyAction` n'a aucun candidat naval.
  if (isVehicle(enemy)) return conduireLeVehicule(get, set, enemy);
  if (tientSaLigne(battle, enemy.id)) { // MSRC 14 l.159
    get().ecrireAuJournal({ sorte: 'grappin', fait: { genre: 'tient', nom: nomDe(enemy) } });
    return advanceTurn(get, set);
  }
  // Cible = camp opposé à l'acteur : un ennemi vise les héros, un héros en Auto-combat les ennemis.
  const campAdverse = campOf(enemy) === 'hostile' ? 'groupe' : 'hostile';
  const heroes = battle.combatants.filter((c) => campOf(c) === campAdverse && !isOutOfAction(c, get().catalogue));
  if (heroes.length === 0) {
    if (checkBattleOver(get, set)) return;
    if (!ciblesDeStructureIA(get().battle!, enemy, get().catalogue).length) return advanceTurn(get, set);
  }
  // Son véhicule brûle ou coule : il le secourt, par le geste du joueur. MDG 13 l.588, l.672-676
  const secours = secoursVoulu(get, enemy);
  if (secours) {
    const avant = etatDuGeste(get, enemy);
    jouerSousLePiloteIA(get, enemy, (a) => a.seRemettre(secours.marin, secours.etat, secours.coque));
    if (combatAdvanceBlocked(get())) return;
    if (!rienNaBouge(get, enemy, avant)) return armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'afterMove'));
  }
  // Sa pièce va éclater : il la désamorce, par le geste du joueur. DPG 30 l.167
  if (pieceADesamorcer(enemy, get().battle!, undefined, get().catalogue)) {
    const avant = etatDuGeste(get, enemy);
    jouerSousLePiloteIA(get, enemy, (a) => a.desarmerLaPiece());
    if (combatAdvanceBlocked(get())) return;
    if (!rienNaBouge(get, enemy, avant)) return armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'afterMove'));
  }
  // Son véhicule endommagé ne va pas plus vite que le pas (`maison`). EDOC 07 l.280
  const arret = arretVoulu(get, enemy);
  if (arret) {
    const avant = etatDuGeste(get, enemy);
    jouerSousLePiloteIA(get, enemy, (a) => a.manoeuvrerSurSoi(arret));
    if (combatAdvanceBlocked(get())) return;
    if (!rienNaBouge(get, enemy, avant)) return armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'afterMove'));
  }
  // Il mène son engin vers l'adversaire : le tracé montré, puis engagé. EW 18 l.31-35
  const marche = marcheVoulue(get, enemy, heroes);
  if (marche) {
    const avant = etatDuGeste(get, enemy);
    for (let clic = 0; clic < 2; clic++) jouerSousLePiloteIA(get, enemy, (a) => a.manoeuvrerSurSoi(marche.id, marche.trace));
    if (combatAdvanceBlocked(get())) return;
    if (!rienNaBouge(get, enemy, avant)) return armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'afterMove'));
  }
  const vol = isMerScene(scene) ? undefined : appareilAuxCommandes(battle, enemy, get().catalogue);
  if (vol) {
    menerLaCoque(get, set, vol.coque, enemy);
    if (checkBattleOver(get, set) || combatAdvanceBlocked(get()) || !tientLeTour(get().battle!, enemyId)) return;
  }
  // Combat monté (LDB 14 l.175-187) : un PNJ à pied, non Engagé, au Mouvement encore entier, adjacent à une monture
  // libre de son camp, l'enfourche par le geste du joueur (`monterEnSelle`), qui consomme son Mouvement. Le groupe
  // choisit sa monture hors combat (#4804).
  if (!enemy.mountId && get().battle!.movementUsed === 0 && !isEngaged(enemy, battle.combatants) && canTakeAction(enemy, get().catalogue) && !choisitSaMontureHorsCombat(get(), enemy)) {
    const freeMount = mountableNear(get(), battle, scene, enemy);
    if (freeMount && !isActionLocked(freeMount, get().catalogue)) jouerSousLePiloteIA(get, enemy, (a) => a.monterEnSelle(freeMount.id));
  }
  prendreUnePlaceUtile(get, enemy);
  if (combatAdvanceBlocked(get())) return;
  if (isOutOfAction(inBattleId(get().battle!, enemy.id) ?? enemy, get().catalogue)) return advanceTurn(get, set);
  prendreSaPosture(get, inBattleId(get().battle!, enemy.id) ?? enemy, heroes);
  const servie = enemy.mannedPoste && assiege(battle, enemy) ? posteDeLaBataille(enemy.mannedPoste.item.uid, battle.combatants) : undefined;
  if (servie?.poste.item.kind === 'melee' && servie.porteur.pos && machineSansEmploi(battle, scene, servie.porteur.pos, heroes, get().catalogue)) jouerSousLePiloteIA(get, enemy, (a) => a.quitterLePoste());
  const moi = inBattleId(get().battle!, enemy.id) ?? enemy;
  if (larguerPourLIA(get, set, moi)) return;
  tenirUnePiecePrete(get, set, moi, heroes);
  if (combatAdvanceBlocked(get())) return;
  // Sélection de loadout (avant de bâtir l'entrée IA) : dégaine l'arme à distance hors de portée de mêlée,
  // l'arme de mêlée au contact — pour que `buildAiInput` voie le bon `weapons` (le tireur tire sa fronde).
  aiSelectLoadout(get, set, moi, get().battle!);
  deciderLeTour(get, set, moi);
}

/** Arme l'incantation décidée `action` de l'IA derrière son télégraphe, par l'armeur unique ; `libre` : en Action gratuite. */
function armerLIncantation(get: Get, set: SetFn, enemy: Combatant, input: EnemyTurnInput, action: Extract<EnemyAction, { kind: 'incantation' | 'incantationDeZone' }>, libre?: true): void {
  const commun = { spellId: action.spell, ...(action.supportUid !== undefined ? { supportUid: action.supportUid } : {}), ...(libre ? { libre } : {}) };
  if (action.kind === 'incantation') {
    const ctgt = garanti(inBattleId(get().battle!, action.targetId), action.targetId, 'cible du sort de l’IA');
    // Télégraphe d'incantation (parité tir) : ligne pointillée + réticule ~0,7 s avant le jet.
    set({ actorAim: { fromId: enemy.id, toId: ctgt.id, kind: 'incantation' } });
    bus.emit(EVT.SCENE_DIRTY);
    armerLaSuite(get, set, enemy, { kind: 'sort', cibleId: ctgt.id, ...commun }, TEMPO.aimTelegraph);
    return;
  }
  // Sort de ZONE (ZdE, LDB 47 l.28) d'un lanceur IA : MÊME drive que le missile (`case 'cast'`) — la
  // seule spécificité est de PORTER le centre décidé par l'IA pure (`action.center`, sur un paquet de
  // héros) dans `pendingCast.zone.autoCenter`. Ce centre est l'ÉQUIVALENT du curseur souris d'un héros :
  // le `jetValider('incantation')` PARTAGÉ le lira pour poser la zone tout seul (gardé par `aiDriven`), exactement
  // comme l'auto-combat fournit ses jets. PLUS de `castCommitZone` bespoke ici : la pose vit dans le
  // `jetValider('incantation')` UNIQUE. PARITÉ RAW (LDB 46 l.156) : le Contre-sort s'intercale AVANT la
  // pose (le « Valider » de l'incantation lui cède la main) ; dissipée → `jetValider('incantation')` ne pose RIEN.
  // Télégraphe de ZONE (parité missile) : peint les cases de la ZdE ~0,7 s avant la résolution, au lieu de
  // l'ancien `actorAim` dégénéré (ligne enemy→enemy, n'indiquait PAS l'aire). Forme = celle du sort CHOISI
  // (`area` portée par `input.spells`).
  const chosenAoe = sortDeLAction(input.spells, action);
  const forme = garanti(chosenAoe && typeof chosenAoe.shape === 'object' ? chosenAoe.shape.area : undefined, action.spell, 'forme de la Zone d’Effet');
  const sort = chosenAoe?.data;
  const auLanceur = !!sort && ancreDeLaZdE(sort) === 'caster';
  const center = auLanceur ? ancreDuLanceur(sort, enemy) ?? action.center : action.center;
  const { scene } = get();
  const pose = auLanceur && toucheApresSaPose(sort.effects) ? poseAttendue(get(), enemy, sort) : undefined;
  set({ actorAoe: { casterId: enemy.id, cases: pose ? clampZoneTiles(pose.cases, scene?.dimensions) : casesDeLaZdE(forme, enemy.pos ?? center, center, center.z, scene) } });
  bus.emit(EVT.SCENE_DIRTY);
  armerLaSuite(get, set, enemy, { kind: 'zone', centre: center, ...commun }, TEMPO.aimTelegraph);
}

/** La DÉCISION du tour de l'IA (`decisionNotee`), une barrière à Test pesée à la chance de la passer (`barrieresATest`), puis le jeu de l'action décidée — une entrée d'`AI_TURN_LOG` par
 *  décision. Rejouée sur le budget vivant (`redeciderLeTour`). */
function deciderLeTour(get: Get, set: SetFn, enemy: Combatant): void {
  if (!tourEnJeu) return enJeu(() => deciderLeTour(get, set, enemy));
  let battle = get().battle!;
  let scene = get().scene!;
  // Combat monté (LDB 14 l.179) : géométrie porteuse (monture) pour le déplacement réel — empreinte +
  // chemin ; le couple est solidaire (positions synchronisées à l'exécution du « move »).
  const geom = mountOf(battle, enemy) ?? enemy;
  // Le classement de la décision jouée (`consumeAiRanking`), relevé à chaque décision : les estimations qui suivent la
  // rejouent (`gesteVoulu`, `aiApproachPlan`).
  let classement: AiCandTrace[] = [];
  // La bataille, la scène et l'acteur vivants, relus après chaque geste de la boucle : une écriture remplace l'objet du combattant
  // dont le maximum des Blessures bouge (`transitionDuJeu.ts`), la Frénésie par son Bonus de Force (LDB 21 l.33).
  const relire = (): void => {
    battle = get().battle!;
    scene = get().scene!;
    enemy = inBattleId(battle, enemy.id) ?? enemy;
  };
  // L'atteinte des barrières à Test fermées, quand le tour les contourne. VDM 04 l.373-380
  let contourne: MoveEnv | undefined;
  let decision: DecisionDeLIA;
  const choisir = (entree: EnemyTurnInput): EnemyAction => {
    contourne = undefined;
    const ouverte = decision = decisionNotee(entree);
    classement = consumeAiRanking();
    const { fermees, tests } = barrieresATest(zonesEnJeu({ battle }), enemy, battle.combatants, get().catalogue);
    if (!tests.length) return ouverte.action;
    const env = moveEnv(scene, { ...battle, zones: fermees }, geom, get().catalogue);
    const parContournement = decisionNotee({ ...entree, env, zonePosee: undefined, memoDeLaDecision: nouveauMemoDeLaDecision() });
    const autre = consumeAiRanking();
    const chance = Math.min(...tests.map(({ test, caster = enemy }) => {
      const { joue, difficulty } = resoudreFlowTest(test, { cc: combatConditionCtx(enemy, { caster, catalogue: get().catalogue }), sujet: enemy, catalogue: get().catalogue });
      return joue ? chanceDuTest(test, enemy, caster, difficulty, get().catalogue) : 1;
    }));
    if (chance * ouverte.utilite >= parContournement.utilite) return ouverte.action;
    contourne = env;
    classement = autre;
    decision = parContournement;
    return parContournement.action;
  };
  // Entrée de l'IA MUTUALISÉE (sorts résolus + escouade/orientation/perception/mouvement/vol/blocage).
  let input = buildAiInput(enemy, get);
  let action = choisir(input);
  // Dépense PROACTIVE de Détermination (LDB 17 l.57-61) : si l'IA décide de se DÉVERROUILLER (action
  // `spendResource`, ex. Brisé), on dépense la Détermination via l'action store `depenserLaDetermination`
  // (coop-safe, hôte-autoritaire, ne consomme PAS l'Action — retire 1 pion/dépense) PUIS on RE-CHOISIT
  // l'action, le tout AVANT le dispatch, pour que l'acteur DÉVERROUILLÉ joue sa vraie action (melee/cast/
  // move) le MÊME tour. Borne anti-boucle STRICTE : 1 pion par
  // tour ; on s'arrête si la dépense est sans effet (état inchangé) ou après les pions initiaux (safety).
  // ... et MÊME boucle pour « Briser l'Empoignade » (LDB 14 l.161) : Briser est GRATUIT (par le Mouvement) et
  // n'épuise PAS l'Action → l'ennemi libéré RE-DÉCIDE et joue sa vraie action (tir/cast/charge) le même tour.
  // Multi-Empoignade : chaque tour de boucle dénoue UN lien ; `grapplingWith` se vide → la garde ne re-fire plus.
  let pieceServie = false;
  let pousseeJouee: EnemyAction | undefined;
  let geste: GesteDeLIA | undefined;
  for (let safety = 8; safety > 0; safety--) {
    if (action.kind === 'depenseDeRessource') {
      const before = stacks(enemy, action.id, get().catalogue);
      get().depenserLaDetermination(enemy.id, 'retirerUnEtat', action.id);
      if (stacks(enemy, action.id, get().catalogue) >= before) break; // dépense inopérante → on n'insiste pas (anti-boucle dure)
    } else if (action.kind === 'empoignade' && action.resolution === 'briser') {
      // « Briser » au geste du joueur, sans l'Action ; libéré, il re-décide. LDB 14 l.161
      const foe = inBattleId(get().battle!, action.targetId);
      if (!foe) break;
      empoignerParLeGeste(get, enemy, foe, 'grapple');
      const [moi, lui] = [inBattleId(get().battle!, enemy.id), inBattleId(get().battle!, foe.id)]; // le geste a pu réécrire les porteurs
      if (!moi || !lui || areGrappling(moi, lui)) break;
    } else if (action.kind === 'poussee') {
      if (pousseeJouee) break;
      if (executerPoussee(get, set, enemy, action.to)) pousseeJouee = action;
      else {
        action = choisir({ ...input, movement: 0 });
        break;
      }
    } else if (action.kind === 'servirLePoste') {
      // Servir la pièce : Action gratuite (LDB 13 l.106, arbitrage #3595), puis l'IA re-décide.
      const { posteUid } = action; // capture AVANT la closure (narrowing perdu sur un `let` réassigné)
      const batailleCourante = get().battle!;
      const poste = posteDeLaBataille(posteUid, batailleCourante.combatants)?.poste;
      if (!poste || pieceServie || (poste.crewIds ?? []).includes(enemy.id)) break;
      pieceServie = true;
      // LDB 41 l.76
      const passe = franchirLaConscience(get, set, enemy, [portDe([poste.item])]);
      if (!passe) break;
      servirLaPiece(get, set, passe, enemy, poste);
      bus.emit(EVT.SCENE_DIRTY);
    } else if (action.kind === 'franchir') {
      // Le geste d'arête du joueur (`franchirLArete`), puis l'IA re-décide sur le Mouvement qui reste.
      const { vers, geste } = action; // capture AVANT la closure (narrowing perdu sur un `let` réassigné)
      const avant = etatDuGeste(get, enemy);
      jouerSousLePiloteIA(get, enemy, (a) => a.franchirLArete(vers, geste));
      if (combatAdvanceBlocked(get())) return;
      if (rienNaBouge(get, enemy, avant)) break;
    } else if (action.kind === 'saut') {
      // Le saut par le clic du joueur, son intention jointe, puis l'IA re-décide sur ce qui reste du Tour.
      const { arrivee } = action; // capture AVANT la closure (narrowing perdu sur un `let` réassigné)
      const avant = etatDuGeste(get, enemy);
      jouerSousLePiloteIA(get, enemy, (a) => a.cliquerLaCase(arrivee, undefined, { confirm: true, intentionId: 'saut' }));
      if (combatAdvanceBlocked(get())) return;
      if (rienNaBouge(get, enemy, avant)) break;
    } else if (action.kind === 'ouvrirLaPorte') {
      // La porte, par le verbe du joueur (`actionnerLaPorte`), sans coût, puis l'IA re-décide sur la scène ouverte.
      const { porte } = action; // capture AVANT la closure (narrowing perdu sur un `let` réassigné)
      jouerSousLePiloteIA(get, enemy, (a) => a.actionnerLaPorte(porte));
      if (get().scene === scene) break;
    } else if ((geste = gesteVoulu({ get, moi: enemy, input, decision: decision! }))) {
      // Le geste de la barre qui vaut plus que la décision, puis l'IA re-décide ; il prend l'Action : la suite du tour.
      const jouee = geste.economie === 'action' && !get().battle!.acted;
      jouerLeGesteVoulu(get, enemy, geste);
      if (combatAdvanceBlocked(get()) || tourPasse(get().battle!, enemy)) return;
      if (jouee && get().battle!.acted) return poursuivreApresLaFrappe(get, set, enemy);
      if (tourEnCoursDe(get().battle!, enemy.id)?.gestesJoues?.includes(geste.cle)) safety++; // consigné, il ne se rejoue pas : il ne compte pas
    } else break;
    relire();
    input = buildAiInput(enemy, get);
    action = choisir(input);
  }
  relire();
  // TRACE IA (DEV) : SEUL site d'enregistrement, le classement de la décision jouée (`classement`). `top` vide si flag off.
  const libre = incantationLibreVoulue(get, enemy, input, action);
  if (libre) classement = consumeAiRanking();
  AI_TURN_LOG.push({ round: battle.round, id: enemy.id, label: enemy.label, action: describeAiAction(libre ?? (action.kind === 'fin' ? pousseeJouee ?? action : action)), top: classement, ...(tourEnCoursDe(battle, enemy.id)?.redecisions ? { redecision: true as const } : {}) });
  if (AI_TURN_LOG.length > 400) AI_TURN_LOG.shift();
  if (libre) return armerLIncantation(get, set, enemy, input, libre, true);
  const targetOf = (id: string) => inBattleId(battle, id)!;
  const canAct = canTakeAction(enemy, get().catalogue); // Sonné : pas d'Action — déplacement seul (LDB 16 l.125)

  // Attaque (mêlée ou tir, selon l'arme active) par le geste du joueur, après le télégraphe — cadence préservée.
  const attackThenAdvance = (target: Combatant, weaponUid?: string, deuxArmes?: true) => { armerLaSuite(get, set, enemy, { kind: 'frappe', cibleId: target.id, ...(weaponUid ? { weaponUid } : {}), ...(deuxArmes ? { deuxArmes } : {}) }, TEMPO.aimTelegraph); };

  // Télégraphe de DÉPLACEMENT (parité héros) : montrer le chemin + la destination AVANT que l'ennemi
  // bouge (« où il va »), puis il glisse dessus. Le mouvement réel + la suite (attaque/fin de tour)
  // sont DIFFÉRÉS après la tenue (beatHold moveTelegraph) — mêmes effets, juste annoncés d'abord.
  const annoncerLeDeplacement = (to: Pt, suite: Partial<Pick<Extract<GesteDeSuite, { kind: 'deplacer' }>, 'thenTargetId' | 'allure'>> = {}): void => {
    const path = cheminDuDeplacement(scene, battle, geom, enemy.pos!, to, get().catalogue, { env: contourne, enCourse: suite.allure === 'course' });
    const vers = (contourne && path && etapeSansBarriere(get, enemy, geom, path)) || to;
    set({ actorMove: { id: enemy.id, path: path ?? [{ ...enemy.pos! }, { ...to }] }, battle: { ...battle } });
    bus.emit(EVT.SCENE_DIRTY);
    armerLaSuite(get, set, enemy, { kind: 'deplacer', vers: { ...vers }, allure: 'marche', mouvementAvant: casesParcourues(battle), ...suite }, beatHold(get, 'moveTelegraph'));
  };

  // Monture chevauchée : LDB 14 l.179, l.182 ; AA 09 l.44-53 ; CRB 036 l.237, l.239 ; CRB 115 l.274. Sa fuite imposée (`fleeMove`) se joue
  // comme celle de tout acteur : CRB 042 l.67 ; #6793.
  if (enemy.riderId && !(action.kind === 'deplacement' && action.fuite)) {
    const foe = !frappeDArmeJouable(battle, enemy, get().catalogue) ? undefined
      : ciblesDeLaMonture(get().scene, battle, enemy, get().catalogue, tourEnCoursDe(battle, enemy.id)?.ciblesRefusees).find((c) => !input.cibleInterdite?.(c.id));
    if (foe) { attackThenAdvance(foe); return; }
    return advanceTurn(get, set);
  }

  // Sonné : l'ennemi ne peut pas agir → il renonce à son Action (l'éventuel déplacement
  // a déjà été réduit de moitié via effectiveMovement). Le « move » plus bas garde son
  // déplacement mais n'attaque pas en arrivant.
  switch (action.kind) {
    case 'fin':
      return advanceTurn(get, set);
    case 'poussee':
    case 'servirLePoste':
    case 'depenseDeRessource':
    case 'franchir':
    case 'saut':
    case 'ouvrirLaPorte':
      // La boucle de dépense ci-dessus n'a PAS pu déverrouiller (dépense inopérante — l'acteur reste
      // verrouillé) : il n'a aucune autre action légale ce tour → il passe la main (terminal anti-boucle).
      return advanceTurn(get, set);
    case 'incantation':
    case 'incantationDeZone':
      if (!canAct) return advanceTurn(get, set);
      return armerLIncantation(get, set, enemy, input, action);
    case 'sortieDuCombat': {
      jouerSousLePiloteIA(get, enemy, (a) => a.quitterLeCombat());
      return get().battle && inBattleId(get().battle!, enemy.id)?.exitReason === 'fuite' ? undefined : advanceTurn(get, set);
    }
    case 'gesteOffert': {
      // Le geste de son effet par le verbe du joueur ; refusé, son tour finit.
      const { gesteId, cibleId } = action; // capture AVANT la closure (narrowing perdu sur un `let` réassigné)
      const avant = etatDuGeste(get, enemy);
      jouerSousLePiloteIA(get, enemy, (a) => a.jouerLeGesteOffert(enemy.id, gesteId, cibleId));
      if (rienNaBouge(get, enemy, avant)) return advanceTurn(get, set);
      armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'enemyAdvance'));
      return;
    }
    case 'defensive':
    case 'manoeuvreSurSoi': {
      // Le geste du joueur (#5042) ; refusé, son tour finit.
      const geste = action; // capture AVANT la closure (narrowing perdu sur un `let` réassigné)
      const avant = etatDuGeste(get, enemy);
      jouerSousLePiloteIA(get, enemy, (a) => (geste.kind === 'defensive' ? a.prendreLaDefensive() : a.manoeuvrerSurSoi(geste.maneuverId)));
      if (rienNaBouge(get, enemy, avant)) return advanceTurn(get, set);
      armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'enemyAdvance'));
      return;
    }
    case 'attaqueDeZone': {
      // L'attaque immédiate par le geste du joueur (#5042) ; refusée, son tour finit.
      const { attaqueId } = action;
      const avant = etatDuGeste(get, enemy);
      jouerSousLePiloteIA(get, enemy, (a) => a.lancerLAttaqueDeZone(attaqueId));
      if (rienNaBouge(get, enemy, avant)) return advanceTurn(get, set);
      return poursuivreApresLaFrappe(get, set, enemy);
    }
    case 'survol':
      return annoncerLeDeplacement(action.to);
    case 'focalisation': {
      // L'étape de `focaliserLeSort`, par l'ouvreur unique : jetée sur place sans siège, sinon sa fenêtre, dont la
      // clôture reprend le tour. LDB 46 l.128-132
      if (!canAct) return advanceTurn(get, set);
      const sort = entreeDe('spells', action.spell, get().catalogue);
      const step = sort && etapeDeFocalisation(get, enemy, sort);
      if (!step) return advanceTurn(get, set);
      if (ouvrirLEtape(get, set, step, tr('fenetre.focalisation'))) armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'afterMove'));
      return;
    }
    case 'tir':
      // Le télégraphe (réticule + ligne pointillée ~0,85 s) est porté par attackThenAdvance — même
      // affordance « qui va être frappé » que la mêlée et le sort (plus de double télégraphe).
      attackThenAdvance(targetOf(action.targetId), action.weaponUid, action.deuxArmes);
      return;
    case 'rechargement': {
      // `ouvrirLaRecharge` : une fenêtre ouverte reprend le tour à sa clôture. LDB 62 l.335 ; CRB 086 l.296
      if (!canAct) return advanceTurn(get, set);
      const rw = enemy.weapons.find((w) => w.type === 'distance');
      const recharge = rw && rechargeDuTour(enemy, battle, rw.uid, get().catalogue);
      const issue = recharge && ouvrirLaRecharge(get, set, recharge.porteur, recharge.arme);
      if (!issue) return advanceTurn(get, set);
      if (issue === 'resolue') armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'afterMove'));
      return;
    }
    case 'melee': {
      const cible = targetOf(action.targetId);
      attackThenAdvance(cible, action.weaponUid, action.deuxArmes);
      return;
    }
    case 'eteindreLaCoque': {
      // Éteindre sa coque (EER 014 l.79), par le geste du joueur : son Test prend l'Action ; une fenêtre ouverte
      // reprend le tour à sa clôture.
      if (!canAct) return advanceTurn(get, set);
      const avant = etatDuGeste(get, enemy);
      jouerSousLePiloteIA(get, enemy, (a) => a.eteindreLaCoque());
      if (combatAdvanceBlocked(get())) return;
      if (rienNaBouge(get, enemy, avant)) return advanceTurn(get, set);
      armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'afterMove'));
      return;
    }
    case 'ramassage': {
      // L'objet du scénario à portée, par le geste du joueur : il prend l'Action. MyEdO/game#5215
      const avant = etatDuGeste(get, enemy);
      jouerSousLePiloteIA(get, enemy, (a) => a.ramasserLObjet(action.entityId, action.key));
      if (rienNaBouge(get, enemy, avant)) return advanceTurn(get, set);
      armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'afterMove'));
      return;
    }
    case 'empoignade': {
      // L'Action d'un Empoigné : le Test opposé de Force, au geste du joueur (`empoignerParLeGeste`). LDB 14 l.161
      const foe = targetOf(action.targetId);
      if (!foe) return advanceTurn(get, set);
      const avant = etatDuGeste(get, enemy);
      empoignerParLeGeste(get, enemy, foe, 'grapple');
      if (combatAdvanceBlocked(get())) return;
      if (rienNaBouge(get, enemy, avant)) return advanceTurn(get, set);
      checkBattleOver(get, set);
      armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'postAttack'));
      return;
    }
    case 'deplacement': {
      if (action.fuite) lacherLeBouclierDuBinome(get, set, enemy); // ZI 13 l.193
      // Les verdicts du joueur bornent l'allure (`budgetsDAllure`). LDB 15 l.35-41
      const approche = aiApproachPlan(contourne ? { ...input, env: contourne, zonePosee: undefined } : input, action, budgetsDAllure(scene, battle, enemy, { charge: budgetDeCharge(battle, enemy, null, echelleDe(scene), get().catalogue), course: budgetDeCourse(battle, enemy, echelleDe(scene), get().catalogue) }, get().catalogue), (cible) => budgetDeCharge(battle, enemy, cible, echelleDe(scene), get().catalogue), get().catalogue);
      const mv = approche.plan.kind === 'deplacement' ? approche.plan : action;
      // Au contact au bout de l'approche, la Charge ouverte et la frappe jouable (`frappeDArmeJouable`) : le geste
      // d'attaque du joueur, Charge armée, sur la cible (LDB 15 l.35-37) — son chemin, sa Peur (`retenuParLaPeur`) et son
      // Vol sont ceux du joueur.
      const cible = inBattleId(battle, mv.thenTargetId);
      const refusees = tourEnCoursDe(battle, enemy.id)?.ciblesRefusees ?? [];
      const charge = contourne && cible ? attackPlan(get, enemy, cible) : undefined;
      const detourne = charge?.kind === 'charge' && eprouveUneBarriere(get, enemy, geom, [enemy.pos!, ...charge.path]);
      if (approche.allure !== 'course' && approche.auContact && !detourne && !action.fuite && !mv.versLeBut && cible && !refusees.includes(cible.id) && !refusDeCharge(scene, battle, enemy, get().catalogue)) {
        armerLaSuite(get, set, enemy, { kind: 'frappe', cibleId: cible.id, charge: true }, TEMPO.aimTelegraph);
        return;
      }
      return annoncerLeDeplacement(mv.to, { thenTargetId: mv.thenTargetId, allure: approche.allure === 'course' ? 'course' : 'marche' });
    }
  }
}
