import { GENRE_DU_HEROS } from '../lib/idDeHerosDuRoster';
import { cleDeLaCible } from '../engine/cibleDesignee';
import { avecSigne } from '../lib/avecSigne';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { IconId } from '../data/schemas/icons';
import {
  coeurDeLaPartie,
  collectionDuCatalogue,
  entreeDe,
  regle,
  regleActive,
  type Catalogue,
  type EntreeDuDataset,
} from '../data/schemas/catalogue/catalogue';
import { effectTableDie, findEffectTableById, issueDeTable } from '../data/schemas/catalogue/effectTables';
import { deDeLaTableTiree, findTableEntry } from '../engine/tables';
import { memoParIdentite } from '../lib/memoParIdentite';
import { libelleEffet, type Effect, type Flow } from '../data/schemas/defs-scenes/effets';
import { cibleDeFeuilleSchema } from '../data/schemas/grammaire/mecanique/conditions';
import { type PorteeDeCotisation, type SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { memeCleDObjectif, relireLaTenue, type EtatDeJeu, type Jeu, type Objective, type PorteurDObjectif, type PosteDuBord } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import { appliquerJusquAuSol, crochetDuSol } from './objetsAuSol';
import { emporterHorsDuBord } from './stationABord';
import type { Get, PatchDeFlux, Set as SetFn } from './flowTypes';
import { armChapterRecapIfDue } from './chapitreRecap';
import {
  ambitionsDuPorteur,
  sorteDe,
  sousLeCoeurDe,
  recruterLeHeros,
  refusDeRecruter,
  type OptionsDeRecrutement,
  placeDe,
  placesExclusives,
  sorteOuverte,
} from './partyFlow';
import { consignerLeSolde, franchirLesEtapes, terminerLaSeance, proposerLesReprises, transmettreDesDefunts } from './paieDesAmbitions';
import { abattusParLeGroupe } from '../engine/abattus';
import { dropExpiredGrantedPsych, dropExpiredGrantedTraits, grantPsychTrait, grantTrait, memeTraitPsy, sameInstance } from '../engine/grantedTraits';
import { cibleDeRef, type CiblePsy } from '../engine/psych/ciblage';
import { engagementDeLaPersonne, engagementDeLExpert, engagementDuPersonnage, refusDeLaFiche, type PersonneAEngager } from './creation/engagement';
import { avecLeDepart } from './generateur';
import { etablissementEcrit, majLieu } from './worldMapEdit';
import type { Ambition } from '../data/schemas/defs-scenes/narratif';
import { tableTotale } from '../lib/tableTotale';
import { tablesPosees, type ClotureApplier, type FragmentDeTables, type PartDeTable } from './tablesPosees';
import type {
  LootGear,
  CascadeStep,
  CascadeStepMeta,
  CascadeTableDone,
  Cloture,
  ClotureALier,
  OpsCtxPorte,
  PendingCascade,
  PendingTest,
  ScheduledEffect,
  ScheduledRespawn,
  Suite,
  RevealEntry,
  Perte,
  PertesDuMembre,
  PendingExtendedTest,
  CandidatDuTest,
  JetDuGroupe,
} from './pendings';
import {
  WORLD_STEP_OWNER,
  type ObjetEnJeu,
  type PorteurDuFlow,
} from './pendings';
import { entiteInterlocutrice, ouvrirDialogue } from './dialogue';
import { accueilDuGroupe, haisDeLInterlocuteur, refusDInteragir } from './accueil';
import { revealToStep } from './revealStep';
import {
  Combatant,
  ItemInstance,
  estLigneDeDR,
  type Difficulty,
  type DiseaseExposure,
  type ShipPoste,
  type EffectSource,
  type LigneDeModificateur,
  type ModificateursDuTest,
  type ModLine,
  type ActiveEffect,
  type ContexteDeTest,
} from '../engine/types';
import { RULE_REF } from '../engine/ruleRefs';
import {
  type FacesDeNaissance,
  DE_CENT,
  type DiceSpec,
} from '../engine/dice';
import type { PorteurDeFiche } from '../engine/statblock';
import {
  applyOps,
  cleDeDe,
  demandesDeDes,
  demandesDeDesDuMonde,
  gelerOpsCtx,
  estOpDAttaquesSubies,
  estOpDeLaBourseDuGroupe,
  estOpDuMonde,
  estOpDuPaiementEnObjets,
  seJoueSurLesHerosVises,
  type OpsCtx,
  type DemandeDe,
  type GameOp,
  incomingTestLines,
  resolveFormula,
} from '../engine/ops';
import {
  estUnDelai,
  poserLesDes,
  TEMPS_DU_DIFFERE,
  type OpDesAmbitions,
  tablesDepliees,
  DECISION_DE_RELANCE,
} from '../engine/faitsDOp';
import { referentDuLancer, valeurAuxDes, valeurSansTirage, type DrsDuCtx, type Referent } from '../engine/formule';
import {
  entreeDeFait,
  faitDAcquis,
  faitDeChargement,
  faitDeJauge,
  faitDEquipage,
  faitDePossession,
  objetPossede,
  sourceDuLot,
  nomDeSource,
  type Applique,
  type FaitApplique,
} from '../engine/faits';
import { catalogueDu } from '../engine/catalogueDu';
import { bordQuiSepare } from './monde/shipPostes';
import { choixDeLAuteur, estOpAChoix, resoudreLeChoixDOp, type OpAChoix } from '../engine/opAChoix';
import { corruptionTarget, crochetsDeCorruption } from './corruptionFlow';
import {
  ecrireLeGrimoire,
  jetsDeLIdentite,
  verdictApprentissage,
  retenirLeSort,
} from '../engine/grimoire';
import {
  culteDe,
  attaqueSaCible,
} from '../engine/magic';
import { degatsDeChute, fallFromTest } from '../engine/movement';
import { chuteToujoursDeliberee, lanceDeuxFois } from '../engine/combatFeatures/dispatch';
import { bonus, bonusDe, effectiveChar } from '../engine/characteristics';
import { acteurOuPnjDeScene, ficheDuPnjDeScene, nomDIndividu } from './monde/sceneNpc';
import {
  refusDesSortsChoisis,
  sortsImprimes,
} from '../engine/sortsDuPnj';
import { dialoguesDeLaScene } from './monde/scene';
import {
  peutTenter,
  possesses,
  isSocialTest,
  socialPsychLabel,
  modificateursDeStatut,
  modificateursSociauxPsy,
  seMesureAuStatut,
  testSocialInterdit,
  testValue,
  assistantsDe,
  employesQuiAssistent,
  assiste,
  refusPersonneNePeutTenter,
  refusNePeutTenter,
  type TestDesigne,
  augmentationsDe,
} from '../engine/skills';
import {
  identitesDEmprunt,
  drDuCapricieux,
  reactionAuStatutDe,
  type IssueDeReaction,
} from '../engine/social';
import {
  cibleDe,
  cibleMesuree,
  ISSUE_AVANT_LE_JET,
  ECHEC_SANS_JET,
  contexteDuJet,
  estJete,
  type Verdict,
} from '../engine/tests';
import { issueDeTest, type IssueDeTest } from '../engine/issueDeTest';
import { constaterDeces, restoreFortune } from '../engine/fortune';
import { contexteDeQuiSOppose, resoudreFlowTest } from '../engine/decisionDuTest';
import {
  acquisitionPsychoActive,
  traitsPsyPossedes,
  type PsychTrait,
  sourceCombattant,
  sourceInterlocuteur,
} from '../engine/psychology';
import type { TraitInstance } from '../engine/statEntry';
import { talentQuiDispense } from '../engine/talentsPossedes';
import { faitDuTraitCible, testerLeTrauma } from './cibleAcquise';
import type { FabriqueDId } from '../engine/fabriqueDId';
import {
  contexteDeNaissanceDObjet,
  itemFromGive,
  giveTrappingLabel,
  avecObjet,
  quitterSonPorteur,
  objetsAPerdre,
  unitesDeLObjet,
  type TrappingResolver,
  itemLabel,
  kindOf,
} from '../engine/items';
import type { IdDeCompagnie, IdDeLigneDeButin } from './designations';
import type { TenantDAuteur } from '../data/schemas/grammaire/faction';
import { ambitionsDeLaPartie, documentDuNarratif, indiceDuNarratif, objetDuNarratif, presetDuNarratif } from './monde/resolveursDuNarratif';
import { recitDeLaRangee } from './recitDeRangee';
import { revealClue, discreditClue } from './monde/clues';
import { jaugeDuMoral, scoreDuMoral } from '../engine/crewMorale';
import { etatAZeroTenu } from '../engine/shipBuild';
import { etatDeLaJauge, jaugeDuCatalogue, jaugesNeuves, jaugesTenues, sureteDe } from '../engine/jauges';
import { emitCombatEvent } from './combatEvents';
import {
  varierLaJaugeDuNavire,
  clampSaboteurDR,
  contracterABord,
  effectifNominal,
  noterLaBlessure,
  perdreUnMembreDuBord,
  porteursABord,
  posteDuMembre,
  shipboardSouls,
  type PorteurABord,
  blessureDuMembre,
  membreDuBord,
  membresSansFiche,
} from './shipCrew';
import { suffocationTick } from '../engine/suffocation';
import { etatDeLaRecolte, harvestSizeOf, harvestYield, testsDeConservation, testsDeRecolte } from '../engine/harvest';
import { harvestProfileFor } from './recolteDeLaCreature';
import { applySummon } from './summonFlow';
import { avecLesDus, bandeDeContraction, ouvrirLesEpreuves } from './maladiesALaPorte';
import { contractDiseaseOnce, exposerALaMaladie, applyContraction, expositionSansObjet } from '../engine/disease';
import { HEAL_SKILL, SOIN_AUX_ANIMAUX } from '../engine/healing';
import { ouvrirLeMedecin, refusDeSoins } from './medicFlow';
import { pratiqueLActe, refusDeLActeALInfirmerie, type MedicNpc } from './acteDeSoin';
import { crochetDePoussee, crochetDImparfaite } from './combat/enchainement';
import { crochetDuCavalier, crochetDeTeleportation, crochetsDInvocation, crochetDeLaFrayeur } from './combat/crochets';
import { crochetDeZoneDeplacee, refusDuLancer } from './combat/incantation';
import { crochetDeZone } from './combat/coup';
import { crochetDeLOups } from './combat/passive';
import { ouvrirLeNombreDAttaquesSubies } from './combat/attaque';
import { contagionsDues, ouvrirLesContagions } from './combat/finDeCombat';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { crochetDuTourPerdu } from './mount';
import { activeSeaPrecipitation, openPortAt, setVesselHull } from './seaVoyageFlow';
import { tempsSubiPar } from './meteoDuLieu';
import {
  designeLeLieu,
  placeById,
  quaiDuGroupe,
  ouSeTient,
  ecrireLaCarte,
  regionsDe,
} from './worldMap';
import { cleDuContrat, contratsOuverts, lieuxDesContrats, nomDuContrat } from './lieuFlow';
import { LIEU_NEUF, refDeLieuDe } from '../data/schemas/grammaire/lieu';
import { batir, developper, refusDeBatir, refusDeDevelopper } from './developpement';
import { mettreEnAttente, reporterALaProchaineAventure } from './opsDIntermede';
import { leverAuLieu } from './etatsDesLieux';
import {
  apresLaPrise,
  betesDeChasse,
  CHASSE,
  choixDeChasse,
  choixDeRecolte,
  activiteDuChoix,
  flowDeLaChasse,
  flowDuRetour,
  herbesARecolter,
  RECOLTE,
  RENTRER,
  sitesAUneJournee,
  TERMINER,
  type EtatDeRecolte,
} from './recolte';
import {
  flowDeLActivite,
  periodeDuFlow,
  tablesDIntermedeDe,
} from './verdictsDInterlude';
import { activityById, chasseAvecDesBetes, refusCandidatActivite, viseUnGibier } from '../engine/activities';
import { AVAILABILITIES, DIFFICULTE_PAR_DEFAUT } from '../engine/types';
import { maxBy } from '../engine/pick';
import { groupesDe } from '../engine/groups';
import {
  issueDeLEtape,
  jouerLesFinsDEffet,
  opposedAttackerFreeze,
  rollFrozenOpposedAttacker,
  sujetDeLOpposition,
  ligneDeLOpposition,
  drAccordesALOpposition,
  lignesDuJeteur,
  surLeDRDuJeteur,
} from './combat/triggeredTest';
import type { IdDeLieu } from '../lib/idDeLieu';
import { exposesALaPsychologie, openScriptedPsych } from './encounterPsychFlow';
import { ouvrirLesJeux, refusDOuvrirLaTaverne, tavernNpcOffers } from './tavernFlow';
import { ouvrirLeRepos, placesOfKind, refusDuRepos, refusDuReposClos, sceneLieu } from './restFlow';
import { recueillirLesRumeurs, refusDesRumeurs } from './innFlow';
import { offrirDesRecrues, refusDOffrirDesRecrues } from './piloteDesCompagnies';
import { refusDuMarche } from './landMarketFlow';
import { refusDuPort } from './portFlow';
import { ouvrirLeTravailPaye, refusDeConfier, refusDeLInterlude } from './interludeFlow';
import { fautesDeLActiviteConfiee } from './verdictsDInterlude';
import { entrepriseDe, entrepriseDuHeros } from './entreprises';
import { refusDeQuitterLaScene } from './entreeEnScene';
import { refusDOuvrirLaCarte } from './travelFlow';
import { refusDAmorcerLaBataille } from './massBattleFlow';
import { porteUneAura, refusDeLaBoutique, refusDuMarchand } from './merchantFlow';
import { refusDeLaDesignation } from './campagne';
import { chatierLeProfanateur } from '../engine/fauxEtMorts';
import { echeanceTombee, traumaAvecConvalescence, poserLesSequelles } from '../engine/trauma';
import { MINUTES_PER_DAY, ancreDePhase, dayIndex, minutesUntilNext, scheduleAt } from '../engine/clock';
import { TIME_COST } from '../engine/timeCost';
import {
  embarquerDesVivres,
  rationsDuVivre,
  retirerDuVivre,
  type Besoin,
} from '../engine/provisions';
import { appliquerLEchecDePrivation } from './echecDePrivation';
import { BOURSE_TRAPPING_ID, bourseOf } from '../engine/bourse';
import { toBrass, fromBrass } from '../engine/money';
import {
  payerLePrix,
  prixDeLEtape,
  prixHorsChoix,
  condCtx,
  ccDuTesteur,
  conditionCtxDe,
  totalDesBourses,
  membresDeLaCotisation,
  porteursDeLaCotisation,
  cotisationDeLaCompagnie,
  cotisationQuiPaieLeHeros,
  creditBourse,
  faitsDuMouvement,
  mouvementDeLaBourseDuGroupe,
  partagerLeGain,
  payerUnHerosDeLaCompagnie,
  bourseDeLaCotisation,
} from './bourseFlow';
import { exigeUnReferent, jouerLesOpsDuMonde, refusDOpDuMonde, type ContexteDuMonde } from './opsDuMonde';
import { setDoorOpen, setDoorRevealed, setDoorTentee, verrousDe, verrousMis } from './monde/scene';
import { groupePosable } from './monde/exploreNav';
import { marqueDuDeclencheur, triggersEnJeu, type TriggerEnJeu } from './monde/decouvertePorteSecrete';
import { caseDuRegard, computeStateVisible, eclairagePourLePorteur } from './visionState';
import { ligneDeRegle, testDeRegle } from '../engine/reglesChiffrees';
import type { Pt } from './monde/path';
import { placerLeCouple, spawnEnemy } from './monde/spawn';
import { refuserGeste } from './refusVisible';
import { flowFromEffects } from './monde/flow';
import {
  type FlowTest,
  type ConditionCtx,
  type EffectOp,
  type CibleDeRole,
  type CibleDeVolontaires,
  type Condition,
  flowEffects,
  evalCondition,
  executerFlow,
  repartitionHorsDuLancer,
  leafOpsCtx,
  lierLesTirages,
  EMPTY_FLOW,
  optionDOffice,
  testFlow,
  walkFlow,
  type ArretDeFlow,
  type ResteDuFlow,
  reecrireFlow,
} from '../engine/flowCore';
import { blessuresAttendues } from './monde/aiSpellValue';
import { entreDansLaZone, combatantsWithinRadius } from './monde/combatGeometry';
import { ecrireLesZones, hebergerLePnjGarde, removeEntity } from './combatPlacement';
import { engendrer, refusDEngendrer } from './engendrer';
import { tirerEnSecret } from './testSansFenetre';
import { denouerLesReponsesEchues, intriguer, refusDIntriguer } from './intrigueFlow';
import { ouvrirLIntrigue } from '../engine/intrigues';
import { estEntiteDeNavire } from './planDeNavire';
import { porterLeNavire } from './shipManeuver';
import { bus, EVT } from './bus';
import { auContact } from './monde/footprint';
import {
  type CascadeApplier,
  type TableStepDef,
  pushStep,
  sequenceDuPiloteAContexteHorsCombat,
  idDeLaDernierePoussee,
  etapesDeLaFenetre,
  annoterEtapeDeLaFenetre,
  confierALaSequenceDeLaFenetre,
  idDeLEtapeEnValidation,
  libererLesPnjsHeberges,
  accueilDuMonde,
  ouvrirAuSlotLibre,
} from './cascade';
import { exposureWaveBand } from './nightBands';
import {
  gardeDeDeuxJets,
  buildBand,
  candidatsDuTest,
  choiceStep,
  rollStep,
  hostStep,
  idDansLaSequence,
  libelleDuTeste,
  monoStep,
  openBand,
  openChoice,
  openSequence,
  pushDie,
  tableStep,
  sourceAuxFaces,
  sourceDeLaGraine,
  dieStep,
  jouerLaSequence,
} from './rollSeam';
import { type BuiltCascadeStep } from './stepBrand';
import { refusDeLaPoursuite, startGroundPursuit } from './pursuitFlow';
import { groupesLabel, refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { combatStakeRef, stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { premierOffert, sorteSemee } from '../data/schemas/catalogue/semences';
import { designeGaranti, sujetDeLaVoie } from './ligneDeJet';
import { waterExposureDe, sourceExposureMod, autoExposureMods, seRetire } from '../engine/waterExposure';
import { causeDeLaMortLente, inDeathCondition, isOutOfAction, hasCondition, COND, removeActiveEffects, sortirDeLaRencontre } from '../engine/conditions';
import { flowPorteUneOp } from '../engine/flowCore';
import { PSY } from '../engine/psych/registry';
import { sourcePsyAuCombat } from './monde/porteurs';
import { etiquetteDeLaZone, zonesEnJeu, type BattleZone } from './monde/zones';
import { campDeNature, campOf, type Camp } from '../engine/relations';
import { ecrireLesPorteurs, lotDeLObjet, patchDuTransfert } from './monde/carrier';
import { touchActors } from './combatOrParty';
import {
  acteursEnJeu,
  groupeEnJeu,
  actorIn,
  apresLeReport,
  betesSuivies,
  coqueParId,
  ecrireActeur,
  estDebout,
  inBattleId,
  meneurDeboutDuMonde,
  meneurDuMonde,
  porteurParId,
  porteursDeLaCompagnie,
  possessionEnJeu,
  rencontreEngagee,
} from './monde/combatants';
import {
  appliquerAuNavire,
  coqueReprise,
  faitsDesVivres,
  coqueEnBataille,
  navireVise,
  ouvrirLeTestDEquipage,
  referentDeScene,
  referentDuHeros,
} from './navireOps';
import { espacesDEquipageOccupes } from './carriers';
import { marinsDuRole } from '../engine/shipCritical';
import { garanti } from '../lib/garanti';
import { jsonCanonique } from '../lib/jsonCanonique.mjs';
import { chasseEncore } from './mandats';
import { humanizeFlowSentence } from './codex/humanize';
import { humanizeRefus } from './codex/refus';
import { crochetDuLien } from './lienDeLaBete';
import { faitsDuLieu } from './faitsDuLieu';
import { crochetDuBruit } from './combat/entreeDansLAura';
import { crochetDuFeu } from './feuDuDecor';
import { crochetDuDecorAgrandi } from './decorAgrandi';
import { crochetDeLaPorte } from './porteDuDecor';
import { crochetDeRevelation } from './revelation';
import { crochetDeLEtatDuLieu } from './etatsPosesDesLieux';
import { crochetDeLaConception, naissanceAuTerme } from './enfants';
import { crochetDuRetraitDuJeu } from './retraitDuJeu';
import { crochetDuCiel } from './meteoDuLieu';
import { ajouterLaPossession } from './possessionsFlow';
import { ouvrirLesNaissancesPuis } from './naissances';
import { possessionNeuve } from '../engine/possessionGrants';
import { estNeeEnPersonnage, possessionLabel, type Possession, type PossessionInput, type PossessionLocation } from '../engine/possession';
import { effectiveTalents, valeurDeLaReserve } from '../engine/talentEffects';
import { ev, journaliser, type CombatEvent } from './combatLog';
import { bandesDesJoueurs, drapeauxDeLaBande, tenuParUnHumain } from './sieges';
import { metaDesVoyageurs, voyageursDuHeros } from './voyageursDuTrajet';
import { t } from '../i18n';
import {
  choixDeploye,
  choixDu,
  offreDesOptions,
  optionPrise,
  optionsOuvertes,
  ouiOuNon,
  type NoeudDeChoix,
  type OptionDuNoeud,
  type OptionOuverte,
  type OptionPortee,
} from './noeudDeChoix';
import { composerLeJet, stepPrecision, stepDetail, type LigneMontee } from './rollSeam';
import { dataLabel } from '../data/schemas/dataLabel';
import { flowStakeRef } from '../data';
import { actionsAuthorees, cleFeuilleRamassee, objetDuSol, type Drapeaux } from './monde/usable';
import type { Scene, SceneEntity } from './monde/scene';
import { campAdvantageHooks, creditOpposingAdvantage } from './combat/advantagePool';
import { poserLeGroupe } from './marcheDuGroupe';
import { deplacerLEntite } from './monde/decorVise';
import { nomDe } from '../engine/nom';
import { nouvellesDuMonde } from './nouvelles';
import {
  avecLaCompagnie,
  compagnieDeLaFactionAuLieu,
  compagnieDeLaPlace,
  compagnieParId,
  designeLaCompagnie,
  effectifDeLaCompagnie,
  herosPlaces,
  lieuJoueAilleurs,
  membreParId,
  placeDuHeros,
  membresDeLaCompagnieDuGroupe,
  participantDeLaCompagnie,
  porteurDuFlow,
  positionDuGroupe,
  refusAutreLieu,
  refusEnRoute,
  type CampsDeLaRencontre,
  type PlaceDuHeros,
  detentionDe,
  alliesDuHeros,
} from './compagnies';
import { estHommeDeMain, type LotAPrendre } from './lieutenants';
import { avecLaMinuterie, bandeDeLaMinuterie, donnerAuxAutresBandes, porteurDeLaBande } from './bandesDeJoueurs';
import {
  entreeDeConsequencePerdue,
  entreeDeNarration,
  entreeDeRefus,
  entreeDeSansObjet,
  entreeDeGeste,
  type Designe,
  type EntreeDuJournal,
  type RaisonDuRefus,
  entreeDePiste,
  entreeDuJetCache,
} from '../engine/journal';
import { chancesDuJet, conditionsTenues, seuilDuJet } from './soldeDuJet';
import { jouerLaDepouille } from './triggeredEffects';
import { deDeReactionAuStatut, deDuCapricieux } from '../data/schemas/catalogue/social';

// Effets de scène/campagne (`Effect[]`) appliqués par le store : le grand `applyEffects`
// (setFlag/journal/dons/transitions/tests/soins…) + la brique de butin ATTRIBUABLE
// (`gearFromEffects`/`applyEffectsLoot`/`attribuerLaLigne`), les déclencheurs de zone
// (`checkTriggers`) et l'empilement des révélations en étapes d'affichage (`pushReveal`).
// Module FEUILLE — n'importe RIEN de combat/.

/**
 * SÉQUENCE D'ACCUEIL d'une révélation (#942 L8) — évaluée sur l'état qui reçoit l'étape :
 *  - `own` : la révélation ouvre SA séquence, quoi qu'il y ait en vol. La séquence en vol d'un AUTRE
 *    `purpose` est alors PARQUÉE par la doctrine du slot (`pushStep`/`startCascade`, noyau/cascade.ts)
 *    et reprend à la clôture — c'est ce que réclame la carte d'ENTRÉE DE ZONE, qui doit passer AVANT
 *    les Tests de Psychologie de rencontre déclenchés au même instant ;
 *  - une séquence EN VOL : la SIENNE — la révélation REJOINT l'hôte au lieu de le suspendre. C'est le
 *    cas dominant (en combat la séquence en vol EST celle de l'arène) et le seul correct quand la
 *    révélation est émise DEPUIS un applier de cette séquence : les trois tirages chaînés d'une
 *    mutation (`corruptionFlow`) sont suivis de « Mutation — X », qui doit s'appender et non parquer
 *    la séquence en cours de commit ; de même, un abordage qui s'ouvre PENDANT une séquence de voyage
 *    ne doit pas la faire parquer une seconde fois par sa propre révélation ;
 *  - slot libre EN COMBAT : `'combat'`, la séquence de l'arène (inchangé) ;
 *  - sinon : le `site` déclaré par l'appelant (l'entretien quotidien a le sien), à défaut `'affichage'`.
 * Lu tel quel par les lecteurs dont l'étape doit être JOUÉE par la séquence en vol. `pushReveal`, lui, ouvre
 * le `site` sous la séquence d'un pilote à contexte hors combat tenue au slot (`sequenceDuPiloteAContexteHorsCombat`).
 */
export const revealPurpose = (site: PendingCascade['purpose'], own: boolean) => (s: Jeu): PendingCascade['purpose'] =>
  own ? site : (s.pendingCascade?.purpose ?? (s.battle ? 'combat' : site));

/** Empile une révélation en étape d'AFFICHAGE de cascade (`pushStep` : append à la séquence d'accueil,
 *  sinon elle l'ouvre). `purpose` = la séquence du SITE d'émission quand il en a une naturelle ;
 *  `own` = la révélation ne rejoint AUCUNE séquence en vol, elle ouvre la sienne (celle en vol est
 *  parquée puis reprise). Sous la séquence d'un pilote à contexte hors combat tenue au slot
 *  (`sequenceDuPiloteAContexteHorsCombat`, #4075), la révélation ouvre aussi la sienne : le pilote repris
 *  franchirait l'affichage sans fenêtre, alors qu'il la montre quand il joue l'étape lui-même (slot libre).
 *  Hors combat et hors de toute application, la séquence que la révélation OUVRE et qu'aucun siège ne tient se joue
 *  d'office (`ouvrirAuSlotLibre`, MyEdO/game#6612). ÉMETTEUR UNIQUE de toute révélation. */
export function pushReveal(
  get: Get,
  set: SetFn,
  entry: RevealEntry,
  opts?: { table?: CascadeTableDone; purpose?: PendingCascade['purpose']; own?: boolean; faits?: FaitApplique[] },
): void {
  const site = opts?.purpose ?? 'affichage';
  ouvrirAuSlotLibre(get, set, () => pushStep(set, (index) => revealToStep(entry, index, { table: opts?.table, faits: opts?.faits }),
    (s) => (sequenceDuPiloteAContexteHorsCombat(s) ? site : revealPurpose(site, !!opts?.own)(s))));
}

/** Vide la file d'entrées de journal différées (`pendingLogQueue`) → événements de combat. SOURCE
 *  UNIQUE : appelée JUSTE AVANT chaque couture qui réécrit `battle.log` (le `set` y replace `log` →
 *  les lignes poussées par un hook profond — `onGainCondition` ennemi/auto — seraient sinon clobberées).
 *  Clôt la file (set) et RENVOIE les événements pour que l'appelant les FOLDE dans le MÊME `log` réécrit
 *  (bon ordre, zéro double `set` sur `battle`). File vide → no-op (tableau vide, pas de `set`). */
export function drainPendingLog(get: Get, set: SetFn): CombatEvent[] {
  const q = get().pendingLogQueue;
  if (!q.length) return [];
  set({ pendingLogQueue: [] });
  return q.map((e) => ev('detail', e.entree, e.cid));
}

/** Pousse les entrées d'un émetteur profond dans la file différée : SEUL à y ajouter ;
 *  `drainPendingLog` et `entreesDe` les en sortent. */
export function enfilerAuJournal(get: Get, set: SetFn, entrees: readonly EntreeDuJournal[], cid: string): void {
  if (entrees.length) set({ pendingLogQueue: [...get().pendingLogQueue, ...entrees.map((entree) => ({ entree, cid }))] });
}

/** Joue `jouer` et rend ses entrées, celles qu'il a mises en file comprises ; les entrées déjà en file y attendent toujours
 *  leur émetteur, à leur rang. */
export function entreesDe(get: Get, set: SetFn, jouer: () => readonly EntreeDuJournal[]): EntreeDuJournal[] {
  const enAttente = new Set(get().pendingLogQueue);
  const rendues = jouer();
  const file = get().pendingLogQueue;
  set({ pendingLogQueue: file.filter((e) => enAttente.has(e)) });
  return [...rendues, ...file.filter((e) => !enAttente.has(e)).map((e) => e.entree)];
}

/** Les entrées (`entreesDe`) d'un événement que `emettre` diffuse à `emitCombatEvent`, dont il lui tend le `sink`. */
export const entreesDeLEmission = (get: Get, set: SetFn, emettre: (sink: (entree: EntreeDuJournal) => void) => void): EntreeDuJournal[] =>
  entreesDe(get, set, () => {
    const dites: EntreeDuJournal[] = [];
    emettre((entree) => dites.push(entree));
    return dites;
  });

/** Pousse une ÉTAPE de séquence de combat déjà MINTÉE (`BuiltCascadeStep` — un constructeur de la
 *  porte `rollSeam`, ou `revealToStep`) : le cas `purpose:'combat'` de la primitive générique
 *  `pushStep` (noyau/cascade.ts). La variante FABRIQUE (`index` = position d'append) est celle de
 *  `pushStep` : un `kind` poussé PLUSIEURS fois dans la même séquence (relance d'Imparfaite, #942 L6)
 *  y prend un id unique. La fabrique peut rendre `undefined` — comme celle de `pushStep` : un
 *  constructeur de la porte qui REFUSE sa déclaration n'a aucune étape à donner, et l'index d'append
 *  n'est connu que dans le `set` atomique.
 *
 *  MURAGE (#1262 B4) : la marque est REQUISE ici — un littéral d'étape monté à la main ne compile
 *  plus. Les étapes de combat se déclarent aux portes (`pushBand`/`pushChoice`/`pushMono`/`pushTable`/
 *  `pushDisplay`/`pushHost`), qui montent, surfacent et possèdent ; ce point d'entrée
 *  sert aux SEULES étapes déjà mintées par une fabrique tierce (bandes de `combat/triggeredTest`,
 *  révélations). */
export function pushCombatStep(set: SetFn, step: BuiltCascadeStep | ((index: number) => BuiltCascadeStep | undefined)): void {
  pushStep(set, step, 'combat');
}

/** Feuille `ops` qui ne fait que mouvoir la bourse du groupe d'un montant littéral (op `money` à `groupe`) : la feuille
 *  donneuse d'argent, ramassable comme un objet. */
const estFeuilleDArgent = (e: Effect): boolean =>
  e.type === 'ops' && e.ops.length > 0 && e.ops.every((o) => estOpDeLaBourseDuGroupe(o) && typeof o.montant.brass === 'number');

/** Items ramassables d'un décor : l'objet posé au sol qu'il montre (`objetDuSol`, clé = son uid), puis un par feuille
 *  `effet` « donneuse » de CHAQUE action authorée encore jouable (`actionsAuthorees`). `key` =
 *  `<actionId>:eff:<index dans flowEffects(action.flow)>` — elle porte l'action, parce que le ramassage épuise UNE
 *  action, pas un décor. Aucun d'un décor que ses verrous tiennent fermé. `lot` : ce qu'on y prend (`refusDEquiperLHomme`). Effets non-objet & branches (test) ignorés. */
export function entityPickables(
  scene: Pick<Scene, 'flags'> | null, ent: SceneEntity, flags: Drapeaux, objetDe: TrappingResolver, objetsAuSol: Jeu['objetsAuSol'],
  cat: Catalogue = catalogueDuProcessus(),
): { key: string; label: string; lot: LotAPrendre }[] {
  if (scene && verrousMis(scene, verrousDe(ent)).length) return [];
  const out: ReturnType<typeof entityPickables> = objetDuSol(ent, objetsAuSol, cat).map((o) => ({ ...o, lot: objetsAuSol[ent.id] }));
  for (const a of actionsAuthorees(ent, flags))
    flowEffects(a.flow).forEach((e, i) => {
      if (flags[cleFeuilleRamassee(ent.id, a.id, i)]) return; // déjà pris, un objet à la fois
      if (e.type === 'giveTrapping') out.push({ key: `${a.id}:eff:${i}`, label: giveTrappingLabel(e, objetDe, cat), lot: [e.objet && objetDe(e.objet.id)].flatMap((fiche) => (fiche ? [{ kind: kindOf(fiche.categorie) }] : [])) });
      else if (estFeuilleDArgent(e)) out.push({ key: `${a.id}:eff:${i}`, label: t('ecran.argent'), lot: [] });
    });
  return out;
}

/**
 * Le Flow d'une action authorée PRIVÉ des feuilles déjà ramassées — SOURCE UNIQUE de « ce qu'il reste
 * à donner », lue par l'exécuteur d'exploration (`jouerAction`) comme par le pool de combat.
 * L'original n'est pas touché : un `sequence` rend une copie sans ces pas, une feuille unique ramassée rend
 * le Flow VIDE.
 */
export function flowRestant(entId: string, action: { id: string; flow: Flow }, flags: Drapeaux): Flow {
  const pris = (i: number) => !!flags[cleFeuilleRamassee(entId, action.id, i)];
  if (action.flow.kind === 'sequence') {
    let rang = -1;
    return { ...action.flow, etapes: action.flow.etapes.filter((s) => (s.kind === 'effet' ? !pris(++rang) : true)) };
  }
  return action.flow.kind === 'effet' && pris(0) ? EMPTY_FLOW : action.flow;
}

/** Joue les déclencheurs de zone (`triggersEnJeu` : authorés + dérivés des portes secrètes) où le groupe
 *  vient d'ENTRER, son dernier pas marché parti de `de` (`entreDansLaZone`). Seul appelant : la pose du groupe en exploration (`poserLeGroupe`) — ni le combat, ni l'entrée de scène
 *  (`quitterLaScene`/`lancerLaScene`) sans premier pas ne jouent un déclencheur. */
export function checkTriggers(get: Get, set: SetFn, de?: Pt) {
  const { scene, partyPos, flags, catalogue } = get();
  if (!scene) return;
  const dansLaZone = triggersEnJeu(scene, () => computeStateVisible(get()), catalogue).filter((trig) => !flags[marqueDuDeclencheur(trig.id)] && entreDansLaZone(scene, trig.rect, partyPos, de, catalogue));
  for (let i = 0; i < dansLaZone.length; i++) {
    const trig = dansLaZone[i];
    const etat = get();
    if (trig.when && !evalCondition(trig.when, conditionCtxDe(etat), etat.catalogue)) continue;
    if (trig.once) flags[marqueDuDeclencheur(trig.id)] = true;
    set({ flags: { ...flags } });
    const issue = runFlow(get, set, trig.flow, t('eff.titreDeDecouverte'));
    // Le déclencheur a ouvert un dé (#1508) : les déclencheurs SUIVANTS de la même case sont AUTHORÉS
    // APRÈS lui, donc ils sont sa suite. Chacun garde sa garde `when` et son marquage `once` en
    // repartant en Flow (`si` de la grammaire + Effet `setFlag`) : la condition se relit sur l'état
    // VIVANT au moment où il jouera, exactement comme le tour de boucle qu'il remplace.
    if (issue === MAIN_RENDUE) {
      const restants = dansLaZone.slice(i + 1).map(enFlowDeDeclencheur);
      if (restants.length) confierLaSuite(set, [{ verbe: 'reprendreFlow', flow: { kind: 'sequence', etapes: restants }, label: t('eff.titreDeDecouverte') }]);
      return;
    }
  }
}

/** UN déclencheur de zone en FLOW pur (#1508) : sa garde `when` devient le `si` de la grammaire, son
 *  marquage `once` l'Effet `setFlag` — le tour de boucle, en donnée différable. */
function enFlowDeDeclencheur(trig: TriggerEnJeu): Flow {
  const corps: Flow = trig.once
    ? { kind: 'sequence', etapes: [{ kind: 'effet', effet: { type: 'setFlag', flag: marqueDuDeclencheur(trig.id), value: true } as Effect }, trig.flow] }
    : trig.flow;
  const pasDejaJoue: Condition = { kind: 'flag', expr: `!${marqueDuDeclencheur(trig.id)}` };
  const cond: Condition = trig.when ? { kind: 'all', of: [pasDejaJoue, trig.when] } : pasDejaJoue;
  return { kind: 'si', condition: cond, alors: corps };
}

/** Sépare d'un lot d'Effets les giveTrapping ATTRIBUABLES (sans heroId) → lignes de butin
 *  « qui l'emporte ? ». Brique partagée écran de victoire / fenêtre de loot. Un giveTrapping
 *  AVEC heroId est un don d'auteur ciblé : il reste dans `rest` et s'applique directement. */
export function gearFromEffects(
  effects: Effect[], objetDe: TrappingResolver, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus(),
): { gear: LigneDeDon[]; rest: Effect[] } {
  const gear: LigneDeDon[] = [];
  const rest: Effect[] = [];
  for (const e of effects) {
    if (e.type === 'giveTrapping' && !e.heroId) gear.push({ uid: idNeuf('it'), label: giveTrappingLabel(e, objetDe, cat), magic: !!e.qualities?.length || porteUneAura(e), effect: e });
    else rest.push(e);
  }
  return { gear, rest };
}

/** Une ligne de butin qui donne un objet neuf (`gearFromEffects`). */
type LigneDeDon = Extract<LootGear, { effect: object }>;

/** Ceux de `combattants` qui laissent leurs possessions au vainqueur : chaque combattant du camp `vaincu` hors de combat sans
 *  `exitReason` et hors des `rentres`, qui survivent et regagnent leur compagnie. #5201 § 7 ; MyEdO/game#7875 */
export const vaincusADepouiller = (combattants: readonly Combatant[], vaincu: Camp, rentres: ReadonlySet<string>, cat: Catalogue): Combatant[] =>
  combattants.filter((c) => campDeNature(c) === vaincu && !c.exitReason && !rentres.has(c.id) && isOutOfAction(c, cat));

/** Les lignes de butin des possessions de `vaincus` : un lot (`lotDeLObjet`) par objet qu'aucun de ses contenants ne tient, que la
 *  ligne `transfert` fige, l'armure faite pour son porteur (`quitterSonPorteur`) ; leur Bourse va à `verserLesBourses`. Sous `repris`,
 *  les seuls objets qui viennent d'un de ces combattants (`ItemInstance.provenance`).
 *  #5201 § 7 ; ADE3 22 l.11 ; MyEdO/game#7875 ; MyEdO/game#5042 */
export function butinDesVaincus(vaincus: readonly Combatant[], idNeuf: FabriqueDId, cat: Catalogue, repris?: ReadonlySet<string>): LootGear[] {
  return vaincus.flatMap((c) => {
    const items = (c.items ?? []).filter((i) => i.trappingId !== BOURSE_TRAPPING_ID && (!repris || (i.provenance !== undefined && repris.has(i.provenance))));
    const uids = new Set(items.map((i) => i.uid));
    return items.filter((i) => !i.inside || !uids.has(i.inside)).map((objet) => ({
      uid: idNeuf('it'), label: itemLabel(objet, cat), magic: porteUneAura(objet),
      transfert: { porteur: c.id, lot: lotDeLObjet(items, objet.uid).map((i) => quitterSonPorteur(i, c, cat)) },
    }));
  });
}

/** Vide les Bourses de `vaincus` dans celles de la compagnie `compagnie` (`mouvementDeLaBourseDuGroupe`), le journal les dit, et
 *  rend la somme, en sous de cuivre. DPG 34 l.313 ; MyEdO/game#7875 */
export function verserLesBourses(get: Get, set: SetFn, vaincus: readonly Combatant[], compagnie: IdDeCompagnie): number {
  const sommes = new Map(vaincus.map((c) => [c.id, (c.items ?? []).reduce((n, i) => n + (i.money ? toBrass(i.money) : 0), 0)]));
  const total = [...sommes.values()].reduce((n, x) => n + x, 0);
  if (!total) return 0;
  const vider = (items: ItemInstance[]) => items.map((i) => (i.money ? { ...i, money: fromBrass(0) } : i));
  const vides = [...sommes].filter(([, x]) => x).map(([id]) => id);
  set(ecrireLesPorteurs(get(), tableTotale(vides, () => vider), get().catalogue));
  const source = { libelle: t('fenetre.butin') };
  const pris = tableTotale(vides.filter((id) => membreParId(get(), id)), (id) => fromBrass(sommes.get(id)!));
  const [preneur] = porteursDeLaCotisation(get(), { compagnie }).filter((h) => !h.dead);
  const verses = mouvementDeLaBourseDuGroupe(get, set, total, { compagnie });
  get().ecrireAuJournal([...faitsDuMouvement(get(), pris, -1, source), ...faitsDuMouvement(get(), verses, 1, source), ...(preneur ? chatierLeProfanateur(garanti(membreParId(get(), preneur.id), preneur.id, 'membre de la bande'), get().catalogue) : [])]);
  return total;
}

/** Les objets de la ligne de butin `g`, celui qu'elle nomme en tête, tels qu'un sac les reçoit. PUR. */
export const objetsDeLaLigne = (s: Pick<Jeu, 'campaignNarratif'> & CatalogueDeLaPartie, g: LootGear): ItemInstance[] => {
  const [tete, ...contenu] = g.transfert ? g.transfert.lot : [objetDuDon(s, g.effect, () => g.uid, undefined)];
  return [{ ...tete, equipped: false, inside: undefined }, ...contenu];
};

/** Les lignes de `lignes` groupées par objet pareil à l'œil : même nom, mêmes qualités, ni magie (`LootGear.magic`) ni contenu. PUR.
 *  MyEdO/game#7875 */
export function lignesPareilles(lignes: readonly LootGear[]): LootGear[][] {
  const groupes = new Map<string, LootGear[]>();
  for (const g of lignes) {
    const qualites = (g.transfert ? g.transfert.lot[0].qualities : g.effect.qualities) ?? [];
    const cle = g.magic || (g.transfert && g.transfert.lot.length > 1) ? g.uid : jsonCanonique([g.label, g.transfert?.lot[0].qty ?? g.effect?.qty ?? 1, qualites]);
    groupes.set(cle, [...(groupes.get(cle) ?? []), g]);
  }
  return [...groupes.values()];
}

/** Ce que portaient les héros avant la réécriture de fin de combat (`finalizeBattle`), par id : s'ils étaient déjà morts, le nombre de leurs
 *  critiques subis, les `uid` de leurs séquelles. */
export type AvantLesPertes = ReadonlyMap<string, { mort: boolean; critiques: number; sequelles: ReadonlySet<string> }>;

/** L'instantané `AvantLesPertes` des héros `heros`. */
export const avantLesPertes = (heros: readonly Combatant[]): AvantLesPertes =>
  new Map(heros.map((h) => [h.id, { mort: !!h.dead, critiques: h.critEntriesSuffered?.length ?? 0, sequelles: new Set((h.traumas ?? []).map((t) => t.uid)) }]));

/** Les pertes du combat des héros réécrits `heros` (`PertesDuMembre`), depuis leur instantané `avant` et leurs
 *  combattants de la bataille `combattants` : la tranche neuve de `critEntriesSuffered`, répétitions comprises, et les
 *  séquelles de fiche (`traumaId`) dont l'`uid` est neuf : une séquelle sans fiche suit son critique, déjà compté
 *  (`stampCriticalEscalation`). Un héros sans perte n'a pas d'entrée, ni celui de l'autre camp que `camp`, qui compte aux
 *  vaincus. #5742, #7160 */
export function pertesDuCombat(avant: AvantLesPertes, heros: readonly Combatant[], combattants: readonly Combatant[], camp: Exclude<Camp, 'neutre'>, cat: Catalogue): PertesDuMembre[] {
  return heros.flatMap((h) => {
    const c = combattants.find((x) => x.id === h.id);
    if ((!!c && campDeNature(c) === 'hostile') !== (camp === 'hostile')) return [];
    const deja = avant.get(h.id);
    const pertes: Perte[] = [
      ...(h.dead && !deja?.mort ? [{ genre: 'mort' } as const] : []),
      ...(c?.exitReason ? [{ genre: 'sortie', raison: c.exitReason } as const] : []),
      ...(c && !h.dead && !c.exitReason && hasCondition(c, COND.inconscient, cat) ? [{ genre: 'horsDeCombat' } as const] : []),
      ...(h.critEntriesSuffered ?? []).slice(deja?.critiques ?? 0).map((critId) => ({ genre: 'critique', critId }) as const),
      ...(h.traumas ?? []).flatMap((t) => (t.traumaId && !deja?.sequelles.has(t.uid) ? [{ genre: 'sequelle', traumaId: t.traumaId } as const] : [])),
    ];
    return pertes.length ? [{ heroId: h.id, pertes }] : [];
  });
}

/** Qui reçoit une ligne de butin destinée à `destinataire`, à défaut au premier du groupe (`choisirHeros`) : lui, ou, pour un homme de
 *  main (`estHommeDeMain`), le premier porteur de sa compagnie. MyEdO/game#7875 */
function receveurDuButin(s: Jeu & CatalogueDeLaPartie, destinataire: string | undefined): Combatant | null {
  const voulu = choisirHeros(s, undefined, destinataire);
  const place = voulu && estHommeDeMain(s, voulu) ? placeDuHeros(s, voulu.id) : undefined;
  const [porteur] = place ? porteursDeLaCotisation(s, { compagnie: compagnieDeLaPlace(s, place) }).filter((h) => !h.dead) : [];
  return porteur ?? voulu;
}

/** Livre chaque ligne de `lignes` à son destinataire (`destinataires`, par `uid` de ligne, `receveurDuButin`), dans l'ordre des
 *  lignes ; sans lui, un don va au premier du groupe, et une dépouille reste sur place. Une ligne `transfert` change son lot de porteur par le cœur de
 *  `transmettreLObjet` (`patchDuTransfert`), son porteur écrit s'il est encore en jeu ; une
 *  ligne `effect` donne son objet (`remettreLeDon`) ; le journal les dit de `titre`. Dépouiller un mort est une profanation (`chatierLeProfanateur`),
 *  et ce qui garde son corps, parmi les `corps` du combat, prend le premier qui y puise (`jouerLaDepouille`). */
export function livrerLeButin(get: Get, set: SetFn, lignes: readonly LootGear[], destinataires: Readonly<Record<string, string>> = {}, corps: readonly Combatant[] = [], titre: string = t('fenetre.butin')): void {
  const pilles = new Set<string>();
  const parReceveur = new Map<string, { receveur: Combatant; transferts: NonNullable<LootGear['transfert']>[] }>();
  for (const g of lignes) {
    const receveur = g.transfert && destinataires[g.uid] !== undefined ? receveurDuButin(get(), destinataires[g.uid]) : null;
    if (receveur) parReceveur.set(receveur.id, { receveur, transferts: [...(parReceveur.get(receveur.id)?.transferts ?? []), g.transfert!] });
  }
  for (const { receveur, transferts } of parReceveur.values()) {
    const { patch, faits } = patchDuTransfert(get(), transferts.map((u) => ({ de: u.porteur, vers: receveur.id, lot: u.lot })), get().catalogue, { libelle: dataLabel(titre) });
    set(patch);
    get().ecrireAuJournal(faits);
    // DPG 34 l.313
    const profanateur = choisirHeros(get(), undefined, receveur.id);
    const chatiment = profanateur ? chatierLeProfanateur(profanateur, get().catalogue) : [];
    if (chatiment.length) get().ecrireAuJournal(chatiment);
    for (const mort of corps.filter((c) => !pilles.has(c.id) && transferts.some((u) => u.porteur === c.id))) {
      pilles.add(mort.id);
      const pilleur = choisirHeros(get(), undefined, receveur.id);
      const maudit = pilleur ? jouerLaDepouille(get, set, mort, pilleur) : [];
      if (maudit.length) get().ecrireAuJournal(maudit);
    }
  }
  for (const g of lignes) if (g.effect) remettreLeDon(get, set, g.effect, receveurDuButin(get(), destinataires[g.uid])?.id, titre);
}

/** Donne à `destinataire`, à défaut au premier du groupe, l'objet de la feuille `don` que le groupe a trouvé : une armure
 *  que l'auteur ne destine à aucun héros (`giveTrapping.heroId`) n'est faite pour personne. ADE3 22 l.11 */
export function remettreLeDon(get: Get, set: SetFn, don: Extract<Effect, { type: 'giveTrapping' }>, destinataire: string | undefined, titre: string = t('fenetre.butin')): void {
  donnerLObjet(structuredClone(don), makeEffectEnv(get, set, undefined, titre), destinataire); // #2097
}

/** applyEffects + fenêtre de loot : hors combat, l'équipement trouvé (giveTrapping sans heroId)
 *  devient ATTRIBUABLE dans `pendingLoot` au lieu d'aller en silence au 1er héros ; l'argent
 *  s'applique à la bourse ET s'affiche, sauf celui qu'apporte un membre entré par ce lot (`engagerAGages`) ; les textes `journal` du lot deviennent le texte
 *  d'ambiance de la fenêtre. Sans butin (ou en combat : Ramasser/victoire ont leurs flux, ou porté par
 *  une compagnie hors du groupe, `porteurDuFlow` : MyEdO/game#7312), strictement équivalent à applyEffects. Fenêtre déjà ouverte → le butin s'y AJOUTE. */
export function applyEffectsLoot(get: Get, set: SetFn, effects: Effect[], title: string, issue?: IssueDeTest, porteur?: PorteurDuFlow): SignalDeSuite {
  const etat = get();
  if (etat.battle) return applyEffects(get, set, effects, issue, undefined, porteur);
  if (porteurDuFlow(etat, porteur?.heroId)) return applyEffects(get, set, effects, issue, title, porteur);
  const cat = etat.catalogue;
  const { gear, rest } = gearFromEffects(structuredClone(effects), objetDuNarratif(etat.campaignNarratif, cat), etat.forgerUnId, cat); // #2097
  // #2689
  const avant = toBrass(totalDesBourses(etat.party));
  const membres = new Set(etat.party.map((h) => h.id));
  const differe = applyEffects(get, set, rest, issue, title, porteur);
  if (differe) {
    if (gear.length) confierLaSuite(set, [{ verbe: 'reprendreFlow', flow: flowFromEffects(gear.map((g) => g.effect)), label: title, ...(issue !== undefined ? { issue } : {}), ...(porteur !== undefined ? { porteur } : {}) }]);
    return differe;
  }
  const found = toBrass(totalDesBourses(get().party.filter((h) => membres.has(h.id)))) - avant;
  if (!gear.length && found <= 0) return undefined; // dépense ou simple récit : pas de fenêtre
  const messages = effects.flatMap((e) => (e.type === 'journal' && e.desc ? [e.desc] : []));
  set((s: Jeu) => {
    const prev = s.pendingLoot;
    if (!prev) return { pendingLoot: { title, messages: messages.length ? messages : undefined, gold: found > 0 ? fromBrass(found) : undefined, gear } };
    return {
      pendingLoot: {
        ...prev,
        gear: [...prev.gear, ...gear],
        gold: found > 0 ? fromBrass(toBrass(prev.gold ?? { gold: 0, silver: 0, brass: 0 }) + found) : prev.gold,
        messages: [...(prev.messages ?? []), ...messages.filter((m) => !(prev.messages ?? []).includes(m))],
      },
    };
  });
  return undefined;
}

/** Attribue la ligne `uid` du butin hors combat (`pendingLoot`) au héros choisi (`livrerLeButin` : qualités, teinte et
 *  identification conservées), la ligne quitte la fenêtre, que la dernière ferme. Corps du choix `butin.ligne`. */
export function attribuerLaLigne(get: Get, set: SetFn, uid: IdDeLigneDeButin, heroId: string) {
  const bucket = garanti(get().pendingLoot, 'pendingLoot', 'butin ouvert');
  const ligne = garanti(bucket.gear.find((g) => g.uid === uid), uid, 'ligne de butin');
  // Une ligne de butin est un `giveTrapping` ou un transfert par construction (`gearFromEffects`, `butinDesVaincus`) :
  // elle ne porte aucun canal de dés, donc le retrait qui suit ne peut pas passer devant un dé (#1508).
  livrerLeButin(get, set, [ligne], { [uid]: heroId }, [], bucket.title);
  const gear = bucket.gear.filter((g) => g.uid !== uid);
  const retrait: PatchDeFlux = { pendingLoot: gear.length ? { ...bucket, gear } : null };
  set(retrait);
}

/** Destine la ligne `uid` du butin de la victoire au héros `heroId`, reprenable : la ligne reste à la fenêtre, et sa
 *  fermeture la livre à son destinataire (`livrerLeButin`). Corps du choix `victoire.ligne`. */
export function destinerLaLigne(get: Get, set: SetFn, uid: IdDeLigneDeButin, heroId: string) {
  const pv = garanti(get().pendingVictory, 'pendingVictory', 'victoire ouverte');
  set({ pendingVictory: { ...pv, destinataires: { ...pv.destinataires, [uid]: heroId } } });
}

/** Les créatures que le choix `victoire.depecer` offre : les vaincues de `pendingVictory` à profil de récolte. ZI 13 */
export function creaturesDeLaRecolte(s: Jeu, cat: Catalogue = catalogueDuProcessus()): string[] {
  const pv = s.pendingVictory;
  if (!pv) return [];
  return [...new Set(pv.defeated.flatMap((d) => (d.creatureId && harvestProfileFor(d.creatureId, cat) ? [d.creatureId] : [])))];
}

/** Refus du dépeçage de la créature `creatureId` de la victoire : ses pièces sont déjà récoltées ; `null` sinon. */
export const refusDeDepecer = (s: Jeu, creatureId: string): RaisonDuRefus | null => (s.pendingVictory?.harvested?.includes(creatureId) ? { motif: 'piecesDejaRecoltees' } : null);

/** Les créatures que le choix `victoire.depecer` accepte : celles de la récolte que rien ne refuse. ZI 13 */
export function creaturesADepecer(s: Jeu, cat: Catalogue = catalogueDuProcessus()): string[] {
  return creaturesDeLaRecolte(s, cat).filter((id) => refusDeDepecer(s, id) === null);
}

/** Récolte « Précieuses Entrailles » (ZI) d'une créature vaincue (écran de victoire) : un nœud Flow
 *  `test` de Savoir (Bêtes) → `giveTrapping` — la réussite donne les pièces fraîches à pleine quantité,
 *  l'échec une quantité réduite (un cran de Taille en moins). Les pièces, une unité par point d'Encombrement, gardent leur
 *  créature (`ItemInstance.spec`) et la minute de leur récolte, et portent la valeur de marché de leur lot, conservées
 *  (`giveTrapping.price`). */
export function harvestVictoryCreature(get: Get, set: SetFn, creatureId: string) {
  const cat = get().catalogue;
  const pv = garanti(get().pendingVictory, creatureId, 'écran de victoire (`refusDuChoix`)');
  const c = garanti(entreeDe('creatures', creatureId, cat), creatureId, 'créature à dépecer');
  const p = garanti(harvestProfileFor(creatureId, cat), creatureId, 'profil de récolte');
  const name = c.label; // affichage depuis le record (résolu par id)
  const size = harvestSizeOf(c, cat);
  const [{ difficulty, ...conserver }, ...autrement] = testsDeConservation(c, cat);
  /** Les pièces prélevées au DR `dr` du jet, à conserver aussitôt si le groupe en a le matériel et le veut ; aucune quand la
   *  quantité tombe à 0. ZI 13 l.316, l.393-395 */
  const pieces = (dr: number): Flow => {
    const { enc, total } = harvestYield(p, size, dr, 'conserve', cat);
    const lot = (recolte: 'fraiche' | 'conservee'): Flow =>
      flowFromEffects([{ type: 'giveTrapping', objet: { id: cat['recolte.json'].piece.id, spec: creatureId }, qty: enc, price: total, recolte }]);
    const [oui, non] = ouiOuNon(testFlow<Effect>({ ...conserver, difficulty, ...(autrement.length ? { ou: autrement } : {}), label: t('eff.conservation') }, lot('conservee'), EMPTY_FLOW), lot('fraiche'));
    return enc > 0 ? {
      kind: 'choix', invite: t('eff.conserver', { objet: name }), icon: 'objet/divers',
      options: [
        { ...oui, prix: { montant: { brass: 0 }, objets: cat['recolte.json'].conservation.materiel.map((id) => ({ objet: { id }, count: enc })), payeur: 'groupe' } },
        non,
      ],
    } : EMPTY_FLOW;
  };
  /** L'échec, Degré par Degré, jusqu'à la quantité nulle : un cran de moins par DR sous 0. ZI 13 l.316 */
  const parDegre = (dr: number): Flow => (harvestYield(p, size, dr, 'conserve', cat).enc === 0
    ? EMPTY_FLOW
    : { kind: 'si', condition: { kind: 'slThreshold', op: '>=', value: dr }, alors: pieces(dr), sinon: parDegre(dr - 1) });
  const titre = stepDetail(t('eff.recolte'), dataLabel(name));
  // ZI 13 l.316
  const [{ skill }, ...ou] = testsDeRecolte(c, cat);
  set({ pendingVictory: { ...pv, harvested: [...(pv.harvested ?? []), creatureId] } }); // grise le bouton
  jouerFlowEntier(runFlow(get, set, testFlow<Effect>(
    { skill, ...(ou.length ? { ou } : {}), difficulty: 'intermediaire', label: titre, stake: combatStakeRef('recolte-creature', { values: { encPlein: harvestYield(p, size, 0, 'conserve', cat).enc } }, cat) },
    pieces(0),
    parDegre(0),
  ), titre));
}

/** Lot 0 — déclenche les effets PROGRAMMÉS (file `scheduledEffects`, et `reconstitutions` de la rencontre) dont l'échéance est atteinte.
 *  Tiré par `avancerLHorloge` à chaque avance d'horloge (le temps progresse par actions discrètes →
 *  un événement programmé entre deux pas se déclenche dès le pas qui le dépasse). Un effet dont le
 *  `cancelFlag` a été posé est CONSOMMÉ sans s'appliquer (désamorçage). Les entrées dues sont
 *  retirées AVANT application (pas de re-déclenchement) ; celle d'un joueur sans bande attend qu'il en
 *  tienne une (`bandeDeLaMinuterie`). */
export function fireScheduledEffects(get: Get, set: SetFn) {
  const { gameTime: now, scheduledEffects: all, battle } = get();
  const enRencontre = battle?.reconstitutions ?? [];
  const echu = (s: ScheduledEffect): boolean => s.executeAt <= now && !!bandeDeLaMinuterie(get(), s);
  const due = [...all, ...enRencontre].filter(echu);
  if (!due.length) return;
  set({ scheduledEffects: all.filter((s) => !due.includes(s)) });
  if (battle && enRencontre.length) battle.reconstitutions = enRencontre.filter((s) => !due.includes(s));
  jouerEffetsProgrammes(get, set, due);
}

/** Fait échoir les reconstitutions encore à venir quand la rencontre se clôt. SWC 06 l.89 */
export function echoirLesReconstitutions(get: Get, set: SetFn): void {
  const { battle } = get();
  if (!battle?.reconstitutions?.length) return;
  const dues = battle.reconstitutions;
  battle.reconstitutions = [];
  jouerEffetsProgrammes(get, set, dues);
}

/** Prédicat de l'effet dont l'échéance finit la Peur de la source `id`. VDM 08 l.372-374 */
export const estLaFinDeLaPeur = (id: string) => (e: ActiveEffect): boolean =>
  !!e.flowAtExpiry && flowPorteUneOp(e.flowAtExpiry, (o) => o.op === 'endPsych' && o.sourceId === id);

/** Remplace les zones en jeu par `zones` ; en combat, la Peur d'un Sort dont aucune ne demeure finit sur tous ses porteurs, et rend
 *  ses lignes. LDB 21 l.25-27 ; VDM 08 l.374 ; VDM 09 l.299-303 */
export function changerLesZones(get: Get, set: SetFn, zones: BattleZone[]): EntreeDuJournal[] {
  const { battle, catalogue: cat, forgerUnId: idNeuf } = get();
  const demeurent = new Set(zones.map(etiquetteDeLaZone));
  const finies = new Set(zonesEnJeu(get()).flatMap((z) => { const id = etiquetteDeLaZone(z); return id === undefined || demeurent.has(id) ? [] : [id]; }));
  ecrireLesZones(get, set, zones);
  if (!battle) return [];
  const lignes: Applique = [];
  for (const sourceId of finies) for (const c of battle.combatants) {
    removeActiveEffects(c, estLaFinDeLaPeur(sourceId), lignes, cat);
    if (c.psychState?.some((p) => p.type === PSY.peur && p.sourceId === sourceId))
      lignes.push(...applyOps(c, [{ op: 'endPsych', type: { id: PSY.peur }, sourceId }], { idNeuf, auteurId: null, source: { kind: 'psychologie', id: PSY.peur }, label: sourcePsyAuCombat(battle, sourceId, cat).nom, catalogue: cat }));
  }
  return lignes;
}

/** Retire les zones que le défunt de `respawn` a posées par l'effet qui le reconstitue. SWC 06 l.89 */
function eteindreLeFoyer(get: Get, set: SetFn, { caster, source }: ScheduledRespawn): void {
  const zones = get().battle?.zones;
  if (!zones || !source) return;
  for (const line of changerLesZones(get, set, zones.filter((z) => z.casterId !== caster.id || z.source?.kind !== source.kind || z.source.id !== source.id))) get().ecrireAuJournal(line);
}

/**
 * JOUE des entrées programmées DUES, dans leur ordre. REPRENABLE par construction : si l'une d'elles
 * ouvre un dé (#1508), celles qui restent partent en CLÔTURE avec ce dé (`effetsProgrammes`) au lieu de
 * se jouer devant lui. Elles voyagent telles quelles, `respawn` compris — la file `scheduledEffects`
 * porte quatre charges, et une seule est un `Flow` : d'où une clôture qui les transporte, et non un Flow.
 * L'échéance sans participant est à toute la partie : ce qu'elle pose l'est à chaque bande (`donnerAuxAutresBandes`), un
 * `cancelFlag` de l'une d'elles la désamorce ; celle d'un participant (`ScheduledEffect.participant`) n'est qu'à sa bande, dont un membre porte le Flow
 * (`porteurDeLaBande`).
 * MyEdO/game#5325
 */
function jouerEffetsProgrammes(get: Get, set: SetFn, entrees: ScheduledEffect[]): void {
  const drapeaux = bandesDesJoueurs(get()).map((b) => ({ participant: b.participant, flags: drapeauxDeLaBande(get(), b.compagnie) }));
  for (let i = 0; i < entrees.length; i++) {
    const s = entrees[i];
    const commune = s.participant === undefined;
    if (drapeaux.some(({ participant, flags }) => (commune || participant === s.participant) && s.cancelFlag && flags[s.cancelFlag])) continue;
    if (soinRompu(get(), s)) {
      const [feuille] = s.flow ? flowEffects(s.flow) : [];
      get().ecrireAuJournal(entreeDeConsequencePerdue({ libelle: dataLabel((feuille?.type === 'ops' && feuille.label) || t('eff.titreDEvenement')) }, 'repos'));
      continue;
    }
    // Reconstitution DIFFÉRÉE (Gardien éternel) : ré-invoque la créature programmée à la mort, près de sa
    // position de chute et dans son camp (`applySummon`, MÊME résolveur que les invocations de sort). Le
    // `caster` est un instantané minimal du défunt — applySummon n'en lit que id/name/kind/pos.
    if (s.respawn) {
      eteindreLeFoyer(get, set, s.respawn);
      for (const line of applySummon(get, set, s.respawn.caster as unknown as Combatant, s.respawn.summon, {})) get().ecrireAuJournal(line);
      continue;
    }
    if (s.evenementDePort) {
      const restants = entrees.slice(i + 1);
      jouerLesClotures(get, set, [{ verbe: 'evenementDePort', ...s.evenementDePort }, ...(restants.length ? [{ verbe: 'effetsProgrammes' as const, restants }] : [])]);
      return;
    }
    const naissance = s.naissance && naissanceAuTerme(get, set, s.naissance, s.executeAt);
    const lie = naissance && lierLaSuite(get, set, naissance);
    if (lie && lie !== MAIN_RENDUE) jouerLesClotures(get, set, [lie]);
    const { flags, scheduledEffects } = get();
    const don: Suite = commune && drapeaux.length > 1 ? [{ verbe: 'donnerAuxAutresBandes', avant: { flags, scheduledEffects } }] : [];
    const bande = bandeDeLaMinuterie(get(), s);
    const heroId = s.detenu ?? (bande && porteurDeLaBande(get(), bande));
    const issue = lie === MAIN_RENDUE ? lie : s.flow && runFlow(get, set, s.flow, t('eff.titreDEvenement'), heroId === undefined ? undefined : { heroId });
    if (issue === MAIN_RENDUE) {
      const restants = entrees.slice(i + 1);
      confierLaSuite(set, [...don, ...(restants.length ? [{ verbe: 'effetsProgrammes' as const, restants }] : [])]);
      return;
    }
    jouerLesClotures(get, set, don);
  }
}

/** Programme les ops d'une op IMPURE `delayed` (ext. #50-D) dans la file `scheduledEffects` — même
 *  mécanique que l'Effet de scène `delayedEffect` (Lot 0). Échéance : `afterMinutes/Hours/Days`, dés posés, résolus
 *  MAINTENANT contre la cible. `forMinutes/Hours/Days` :
 *  durée d'horloge PROPRE des ops différées (bakée sur la feuille programmée — Délice de Ranald :
 *  pénalité après les 3 h, LDB 71 l.24). Le Flow programmé vise `cible`, par défaut le porteur par id
 *  (`on:'hero'`) ; la cible `navire` le garde (`appliquerAuNavire`). Il n'attend la main d'aucun joueur : sa cible est
 *  désignée. MDG 15 l.257 ; MyEdO/game#5325 */
export function scheduleDelayedOps(
  get: Get, set: SetFn, target: Combatant,
  op: Extract<import('../engine/ops').GameOp, { op: 'delayed' }>,
  base: { now: number; label?: string; source?: EffectSource; catalogue?: Catalogue; drs?: DrsDuCtx; lanceur?: string },
  cible: Pick<EffectOp, 'on' | 'heroId'> = { on: 'heros', heroId: target.id },
): void {
  const cat = base.catalogue ?? get().catalogue;
  const [delayMin, forMin] = [true, false].map((delai) => TEMPS_DU_DIFFERE.filter(({ champ }) => estUnDelai(champ) === delai)
    .reduce((n, { champ, minutes }) => n + resolveFormula(op[champ] ?? 0, target, undefined, undefined, undefined, undefined, undefined, base.drs, cat) * minutes, 0));
  const executeAt = base.now + Math.max(0, delayMin);
  const flow: Flow = {
    kind: 'effet',
    effet: {
      type: 'ops', ...cible, ops: op.ops,
      ...(base.label ? { label: base.label } : {}),
      ...(base.source ? { source: base.source } : {}),
      ...(forMin > 0 ? { untilTime: executeAt + forMin } : {}),
    },
  };
  if (!op.interruptible) { set((s: Jeu) => ({ scheduledEffects: [...s.scheduledEffects, { executeAt, flow }] })); return; }
  const entre = [...new Set([target.id, ...(base.lanceur ? [base.lanceur] : [])])];
  const enCours = get().scheduledEffects.filter((e) => !soinRompu(get(), e));
  for (const id of entre) {
    const c = porteurParId(get(), id);
    if (c) c.soinJusqua = Math.max(executeAt, c.soinJusqua ?? 0);
  }
  set({ scheduledEffects: [...enCours, { executeAt, flow, interruptible: { entre } }] });
}

/** L'un de ceux que l'entrée `e` tient au repos est parti, mort ou blessé depuis. LDB 43 l.20 */
const soinRompu = (s: Jeu & CatalogueDeLaPartie, e: ScheduledEffect): boolean => !!e.interruptible?.entre.some((id) => {
  const c = actorIn(s, id);
  return !c || !!c.dead || (c.soinJusqua ?? 0) < e.executeAt;
});

/**
 * L'application a RENDU LA MAIN (#1508, #2689) : un dé est ouvert à la porte ou un geste joueur est ouvert, un
 * porteur tient la suite (`comptePorteursDeSuite`), et l'appelant DOIT lui confier la sienne au lieu de poursuivre.
 * Une valeur DISTINCTE d'un journal vide : « aucune ligne » et « pas encore joué » sont deux états différents, et seul
 * le second oblige l'appelant à confier sa suite.
 */
export const MAIN_RENDUE = Symbol('#2689 main rendue : un porteur tient la suite');

/**
 * CE QUE REND TOUT POINT D'APPLICATION d'Effets/d'ops (#1508) : `MAIN_RENDUE` si l'application a
 * ouvert un porteur de suite (dé à la porte ou geste joueur : l'appelant DOIT confier sa suite), `undefined` sinon.
 *
 * Le type est la LEUR à tous — `applyLeafOps`, `applyEffects`, `applyEffectsLoot`, `runFlow`, le `flush`
 * des walkers : un maillon qui rendrait `void` couperait le signal, et l'appelant appliquerait sa suite
 * PAR-DESSUS un dé en vol.
 *
 * Un appelant a DEUX formes, et pas de troisième : il confie sa suite (`confierLaSuite`), ou il passe
 * par `jouerFlowEntier` ci-dessous — qui NOMME le fait qu'il n'a pas de suite. Un appel dont le retour
 * tombe par terre n'est ni l'un ni l'autre, et le scan de forme le refuse
 * (`roll-seam-exclusivity-guard.test.ts`).
 */
export type SignalDeSuite = typeof MAIN_RENDUE | undefined;

/**
 * CONSOMME le signal là où RIEN NE SUIT (#1508) : l'instruction suivante du site est son `return` ou
 * la fin de sa fonction. Une déférance laisse simplement la cascade OUVERTE — le dé se joue, sa
 * conséquence se dit, et il n'y a aucune suite à confier.
 *
 * Exceptions nommées, toutes deux une avance du CURSEUR de la cascade après l'appel :
 * - la suite d'une sortie d'hôte (`cascade.sortirDeLHote`, `jetValider('attaque')` et `jetValider('defense')`,
 *   #5636) : un coup suspendu sur une ÉTAPE (sauvegarde, Déviation) l'a poussée dans la fenêtre d'insertion de
 *   l'hôte, et le curseur avance DESSUS.
 * - l'applier du dernier dé d'une Maladresse (`combat/registre.appliquerLeDeDeLaCasse`) : l'après-coup qui tient
 *   la main a poussé ses étapes DERRIÈRE la sienne, et le curseur avance dessus.
 *
 * Ce qui suit AILLEURS (horloge, dialogue, retrait de décor, seam de Test raté) n'est PAS exempté :
 * c'est une `Cloture`, confiée avec la suite.
 *
 * Le type et le lint acceptent un appel de fonction dont la valeur rendue est jetée.
 */
export function jouerFlowEntier(_applique: SignalDeSuite): void {
  // Rien : la valeur est CONSOMMÉE par le seul fait d'être nommée ici (cf. contrat ci-dessus).
}

/**
 * CONSOMME le signal d'un lot qui NE PEUT PAS ouvrir de dé (#1508) — le site applique une donnée
 * LITTÉRALE dont le type d'Effet n'a pas de canal de dés (`giveTrapping`, feuille d'argent littérale…), et
 * ce qui le suit ne pourrait donc jamais passer devant un dé.
 *
 * Ce n'est pas une exemption, c'est un FAIL-FAST : si un jour ce lot atteint la porte, il lève ICI,
 * nommément, au lieu d'inverser l'ordre en silence. Un site qui « ne devrait pas » différer et le
 * ferait est un fait à connaître, pas une perte à découvrir au journal.
 */
export function nePeutPasDifferer(applique: SignalDeSuite, site: string): void {
  if (applique === MAIN_RENDUE) {
    throw new Error(`#1508 — « ${site} » a ouvert un dé à la porte alors que sa donnée n'en porte pas : `
      + 'ce qui suit ce site jouerait devant le dé. Lui confier une continuation (`confierLaSuite`).');
  }
}

/** Applique les ops d'UNE feuille EffectOp à `c` — SOURCE UNIQUE des exécuteurs d'EffectOp (handler de
 *  scène `ops`, `runCombatFlow`, runner de consommable) : pendant un interlude, celles « pendant la prochaine aventure »
 *  partent à la clôture (`reporterALaProchaineAventure`), les `delayed` sont PROGRAMMÉES
 *  (`scheduleDelayedOps`), celles des héros visés jouées d'abord sur `c` (`jouerLesOpsDuMonde`), les `zone` qui portent leur durée posées (`crochetDeZone`), les invocations jouées (`crochetsDInvocation`), les Imparfaites tirées (`crochetDImparfaite`), l'occupant d'un objet joué (`crochetDeLOccupant`), les poussées (`crochetDePoussee`) et les téléportations (`crochetDeTeleportation`), les temps de maladie remis à l'ouvreur de l'appelant s'il en a un, le reste passe par `applyOps` avec le contexte de la FEUILLE (`leafOpsCtx` —
 *  untilTime/label bakés priment, sinon le contexte appelant ; sans lanceur au contexte, celui du lancer dont la feuille vient). Renvoie le journal, ou `MAIN_RENDUE`
 *  si les dés de la feuille sont partis à la porte (l'appelant confie alors SA SUITE à l'étape ouverte,
 *  cf. `confierLaSuite`).
 *
 *  FAIL-FAST assumé : l'énumération des dés (`demandesDeDes`) LÈVE sur donnée malformée (table de chute
 *  inconnue, coque absente au contexte) AVANT qu'aucune op de la feuille ne s'applique — une feuille
 *  qu'on ne sait pas annoncer entièrement ne s'applique pas à moitié. Même politique que le `case`
 *  correspondant du moteur, qui levait déjà au même endroit. */
export function applyLeafOps(get: Get, set: SetFn, visee: Combatant, feuille: EffectOp, base: OpsCtx): EntreeDuJournal[] | typeof MAIN_RENDUE {
  const e = structuredClone(feuille); // #2097
  const etat = get();
  const catalogue = base.catalogue ?? etat.catalogue;
  const now = base.now ?? etat.gameTime;
  const lancer = e.source?.lancer, lanceur = base.caster ?? (lancer && porteurParId(etat, lancer.parId)); // LDB 43 l.20
  const ctx = leafOpsCtx({
    ...base, ...(base.drDIncantation === undefined && lancer ? { drDIncantation: lancer.dr, drDOption: lancer.drDOption ?? 0 } : {}), ...(lanceur ? { caster: lanceur } : {}), now, catalogue, resolveTrapping: objetDuNarratif(etat.campaignNarratif, catalogue),
    ...crochetsDeCorruption(get, set), ...crochetsDeBlessure(get, set), ...crochetDeZone(get, set), ...crochetsDInvocation(get, set), ...crochetDImparfaite(get, set), ...crochetDeLOups(get, set), ...crochetDeLaFrayeur(get, set), ...crochetDeLOccupant(get, set), ...crochetDePoussee(get, set),
    ...crochetDeTeleportation(get, set), ...crochetDeZoneDeplacee(get, set), ...crochetDuRetraitDuJeu(get, set), ...crochetDuLien(get, set), ...crochetDuCavalier(get, set), ...crochetDuCiel(get, set), ...crochetDeRevelation(get, set), ...crochetDeLEtatDuLieu(get, set), ...crochetDeLaConception(get, set), ...crochetDuBruit(get, set), ...crochetDuFeu(get, set), ...crochetDuDecorAgrandi(get, set), ...crochetDeLaPorte(get, set),
    onChoixDOp: crochetDuChoixDOp(get, set),
    ...(base.onTempsDeMaladie ? { onTempsDeMaladie: base.onTempsDeMaladie } : {}),
  }, e);
  const maintenant = reporterALaProchaineAventure(get, set, visee.id, e.ops, ctx);
  const avant = comptePorteursDeSuite(get());
  const { reste: rest, lignes: duMonde } = jouerLesOpsDuMonde(get, set, maintenant, {
    label: ctx.label, referent: () => visee, heros: () => [visee.id], surObjet: ctx.objet !== undefined, ...(ctx.issue !== undefined ? { issue: ctx.issue } : {}),
  });
  const lignes = [...duMonde];
  const c = apresLesOpsDuMonde(get, visee, maintenant);
  // CANAL op → applier (#1508) : les dés que ces ops DEMANDENT (`demandesDeDes`) passent par la porte
  // avant que quoi que ce soit ne s'applique — une étape à dé nu par dé, appendue à la séquence en vol,
  // affichable/lançable/posable comme un Critique. La feuille s'applique à la RÉSOLUTION du dernier dé
  // (`operationsDe`), avec les valeurs tombées. Aucune demande ⇒ chemin inchangé.
  if (ouvrirLesDes(get, set, c, rest, ctx)) {
    if (lignes.length) journaliser(get, set, lignes, 'etat', { actorId: c.id });
    return MAIN_RENDUE;
  }
  programmerLesDifferees(get, set, c, rest, ctx);
  const immediates = rest.filter((o) => o.op !== 'delayed');
  const portes = c.activeEffects;
  if (immediates.length) lignes.push(...appliquerLesOps(get, set, c, immediates, ctx));
  // LDB 46 l.160 ; RM 48 l.83
  if (portes && immediates.some((o) => o.op === 'leverLEffetDurable' || o.op === 'fermerLeGesteOffert')) lignes.push(...jouerLesFinsDEffet(get, set, c, portes.filter((e) => !c.activeEffects?.includes(e))));
  // La touche de la feuille se lit aux nœuds suivants du Flow, comme au marcheur pur (`runPureFlowLines`).
  base.woundsDealt = ctx.woundsDealt;
  base.blessuresRecues = ctx.blessuresRecues;
  if (!get().battle) lignes.push(...drainPendingLog(get, set).map((e) => e.entree));
  if (comptePorteursDeSuite(get()) <= avant) return lignes;
  set(touchActors(get()));
  journaliser(get, set, lignes, 'etat', { actorId: c.id });
  return MAIN_RENDUE;
}

/** Applique `ops` à `c` (`appliquerJusquAuSol`), puis juge la réserve ou la plage sûre qu'elles déplacent (`emettreHorsSurete`), leurs lignes déjà au journal. */
function appliquerLesOps(get: Get, set: SetFn, c: Combatant, ops: GameOp[], ctx: OpsCtx): EntreeDuJournal[] {
  const avant = ecartALaSurete(c, catalogueDu(ctx)) === undefined ? undefined : photoDeLaReserve(c);
  const lignes = appliquerJusquAuSol(get, set, c, ops, ctx);
  if (!avant || ctx.horsDuTour || ecartALaSurete({ ...c, ...avant }, catalogueDu(ctx)) === ecartALaSurete(c, catalogueDu(ctx))) return lignes;
  enfilerAuJournal(get, set, lignes, c.id);
  emettreHorsSurete(get, set, c, { etat: avant, dUnServant: !!ctx.caster && ctx.caster.id !== c.id });
  return [];
}

/** Ce qu'il faut du véhicule `c` pour juger sa réserve après coup (`emettreHorsSurete`). */
const photoDeLaReserve = ({ conditions, jauges }: Combatant): Pick<Combatant, 'conditions' | 'jauges'> => structuredClone({ conditions, jauges });

/** De combien la réserve du véhicule `c` sort de sa plage sûre (`sureteDe`) ; `undefined` sans réserve à plage. EW 18 l.13-15 */
function ecartALaSurete(c: Combatant, cat: Catalogue): number | undefined {
  const jauge = jaugesTenues(c, cat).find((j) => j.surete);
  const surete = jauge && sureteDe(c, jauge, cat);
  if (!surete) return undefined;
  const { score } = etatDeLaJauge(c.jauges, jauge);
  return Math.max(0, surete.min - score, score - surete.max);
}

/** ÉMETTEUR UNIQUE d'`onHorsSurete`, sur le véhicule `c` dont la réserve est hors de sa plage sûre (`Jauge.surete`) : au début du
 *  Round (sans `avant`) ; pendant un Tour, quand elle en sort, le score ou la borne déplacés, ou quand le geste d'un servant l'en
 *  éloigne. Une épave n'en émet pas (`etatAZeroTenu`). EW 17 l.28 ; EW 18 l.13-15 ; EW 19 l.122 */
export function emettreHorsSurete(get: Get, set: SetFn, c: Combatant, avant?: { etat: Pick<Combatant, 'conditions' | 'jauges'>; dUnServant: boolean }): void {
  const { battle, catalogue } = get();
  if (!battle || isOutOfAction(c, catalogue) || etatAZeroTenu(c, catalogue)) return;
  const dehors = ecartALaSurete(c, catalogue);
  const deja = avant && (ecartALaSurete({ ...c, ...avant.etat }, catalogue) ?? 0);
  if (!dehors || (deja !== undefined && (dehors <= deja || (deja > 0 && !avant?.dUnServant)))) return;
  emitCombatEvent('onHorsSurete', { get, set, battle, audience: [c], sink: (e, porteur) => enfilerAuJournal(get, set, [e], (porteur ?? c).id) });
}

/** Joue `ops` sur `cible` par le chemin complet d'une feuille (`applyLeafOps`) ; rend les lignes du journal à dire tout de
 *  suite, aucune quand ses dés sont partis à la porte : la conséquence se dit alors à leur chute. */
export function jouerDesOps(get: Get, set: SetFn, cible: Combatant, ops: readonly GameOp[], base: OpsCtx): EntreeDuJournal[] {
  if (!ops.length) return [];
  const issue = applyLeafOps(get, set, cible, { type: 'ops', ops: [...ops] }, base);
  return issue === MAIN_RENDUE ? [] : issue;
}

/** Prend `cout` à la réserve de `coque`, au nom de `auteur`. EW 16 l.17-31 ; EW 18 l.31 ; EW 19 l.7 */
export const payerDeLaReserve = (get: Get, set: SetFn, auteur: Combatant, coque: Combatant, { en, points }: NonNullable<ShipPoste['cout']>): EntreeDuJournal[] =>
  jouerDesOps(get, set, coque, [{ op: 'jauge', jauge: { id: jaugeDuCatalogue(en.id, get().catalogue).id }, delta: -points }], { idNeuf: get().forgerUnId, auteurId: auteur.id, caster: auteur });

/** L'acteur `c` relu de l'état quand une op de `ops` s'est jouée sur les héros visés, dont le geste écrit un acteur neuf
 *  (`ecrireActeur`) ; `c` sinon. */
export const apresLesOpsDuMonde = <C extends Combatant | undefined>(get: Get, c: C, ops: readonly GameOp[]): C =>
  (c && ops.some(seJoueSurLesHerosVises) ? (actorIn(get(), c.id) as C | undefined) ?? c : c);

/** L'invite et l'icône du choix que laisse l'op `o`. */
function inviteDuChoixDOp(o: OpAChoix, cat: Catalogue): Pick<Parameters<typeof choiceStep>[0], 'label' | 'icon'> {
  if (o.op === 'grantTrait') return { label: t('step.choixDOp.trait', { trait: refLabel('traits', o.trait, undefined, cat) }), icon: 'magie/puissance' };
  if (o.op === 'augmentWeapon') return { label: t('step.choixDOp.arme'), icon: 'objet/arme' };
  if (o.op === 'suspendreLObjet') return { label: t('step.choixDOp.suspension'), icon: 'magie/puissance' };
  if (o.op === 'effetsDeclenches' || o.op === 'push') return { label: t('step.choixDOp.cap'), icon: 'voyage/boussole' };
  if (o.op === 'sortOuvert') return { label: t('step.choixDOp.sort'), icon: 'magie/puissance' };
  if (o.op === 'grantPsychTrait' || o.op === 'aura') return { label: t('step.choixDOp.psychologie'), icon: 'mecanique/psychologie' };
  if (o.op === 'meteoImposee') return { label: t(`step.choixDOp.ciel.${o.auChoix[0]}`), icon: 'meteo/pluie' };
  if (o.op === 'perdreUnAcquis') return { label: t('step.choixDOp.acquis'), icon: 'magie/puissance' };
  if (o.op === 'objetPerdu') return { label: t(o.aLaTire ? 'step.choixDOp.objetVole' : 'step.choixDOp.objetPerdu'), icon: 'objet/divers' };
  if (o.op !== 'poserDesQualites') return { label: t('step.choixDOp.objet'), icon: 'objet/divers' };
  return { label: t(o.auChoix === 'atout' ? 'step.choixDOp.atout' : 'step.choixDOp.defaut'), icon: 'objet/divers' };
}

/** Le crochet d'`applyOps` qui joue les ops de l'occupant des objets de la cible (`OpsCtx.onOccupant`), sous la Qualité qui les
 *  porte (`jouerLOccupant`). ADE II 04 l.179 */
export const crochetDeLOccupant = (get: Get, set: SetFn): Required<Pick<OpsCtx, 'onOccupant'>> => ({
  onOccupant: (op, cible, { source, now }) => (source?.kind === 'qualite' ? tablesPosees().jouerLOccupant(get, set, cible, op, source.id, now ?? get().gameTime) : []),
});

/** Le crochet d'`applyOps` qui ouvre à l'humain qui tient la cible le choix qu'une op lui laisse (`OpsCtx.onChoixDOp`).
 *  EDOC 13 l.245, l.276 ; LDB 85 l.207 ; ADE II 04 l.109, l.113, l.249 ; HEPG 42 l.35, l.79 ; LDB 40 l.83 */
export function crochetDuChoixDOp(get: Get, set: SetFn): NonNullable<OpsCtx['onChoixDOp']> {
  return (cible, op, options, ctx) => {
    const decideur = choixDeLAuteur(op) ? ctx.caster ?? cible : cible;
    if (!tenuParUnHumain(get(), decideur.id)) return false;
    pushStep(set, (index) => choiceStep({
      id: `choixDOp-${cible.id}-${index}`,
      kind: 'choixDOp',
      actorId: decideur.id,
      ...inviteDuChoixDOp(op, ctx.catalogue ?? get().catalogue),
      options,
      meta: { differeLaSuite: true, ...(decideur.id === cible.id ? {} : { choiceTargetId: cible.id }), operationsDe: [op], opsDeCtx: porterOpsCtx(ctx) },
    }), revealPurpose('sequence', false));
    return true;
  };
}

/** REFUS NOMMÉ d'un contexte que la reprise ne saurait pas rebâtir (#1508) : `onOpposingAdvantage` se rebâtit sur le
 *  porteur ; porté sans lui, il lève ICI plutôt que de s'appliquer plus tard AMPUTÉ. */
function refuserSiNonRebatissable(ctx: OpsCtx): void {
  if (ctx.onOpposingAdvantage && !ctx.caster) throw new Error('#1508 — `onOpposingAdvantage` porté sans porteur `caster` : la reprise ne saurait pas le rebâtir.');
}

/** Pousse l'étape à DÉ NU `spec` dans la séquence de `purpose` ; la séquence qu'elle ouvre hors combat et qu'aucun siège ne
 *  tient se joue d'office (`ouvrirAuSlotLibre`). MyEdO/game#6612 */
function pousserLeDe(get: Get, set: SetFn, spec: Parameters<typeof pushDie>[1], purpose: Parameters<typeof pushDie>[2]): void {
  ouvrirAuSlotLibre(get, set, () => pushDie(set, spec, purpose));
}

/** Le choix de garder le tirage tombé, `resultat`, ou de le relancer (`DECISION_DE_RELANCE`) ; l'automate garde. DSLF 022 l.5 */
const choixDeRelance = (resultat: string) => ({
  icon: 'navigation/des' as const, defaultChoice: 'garder',
  options: [{ key: 'garder', label: t('op.tirage.garder', { resultat }) }, { key: 'relancer', label: t('verbe.relancer') }],
});

/** OUVRE à la porte UN dé demandé par les ops de `cible`, au porteur qui le jette : l'auteur de l'effet pour un dé posé
 *  (`DemandeDe.posee`), la cible sinon, le monde pour la coque du navire de campagne. #1508 ; `.claude/rules/moteur-et-flux.md` */
function ouvrirDesDOps(get: Get, set: SetFn, cible: Combatant, ops: GameOp[], ctx: OpsCtx, demande: DemandeDe, groupe?: string): void {
  const porteur = demande.posee ? ctx.caster ?? cible : cible;
  const duMonde = !porteurParId(get(), porteur.id);
  const spec = {
    id: `operationsDe-${cible.id}-${demande.cle}`,
    kind: 'operationsDe',
    label: demande.libelle,
    ...(duMonde ? { worldOwner: true as const } : { actorId: porteur.id }),
    meta: {
      differeLaSuite: true,
      ...(duMonde || porteur.id !== cible.id ? { choiceTargetId: cible.id } : {}),
      operationsDe: ops,
      opsDeCle: demande.cle,
      ...(groupe ? { opsDeGroupe: groupe } : {}),
      opsDeCtx: porterOpsCtx(ctx),
    },
  } as const;
  const purpose = revealPurpose('sequence', false);
  if (demande.decision !== undefined) {
    const { label, ...etape } = spec;
    ouvrirAuSlotLibre(get, set, () => pushStep(set, (i) => choiceStep({
      ...etape, id: `${spec.id}-${i}`, label, actorId: porteur.id, ...choixDeRelance(demande.decision!),
    }), purpose));
    return;
  }
  const deuxFois = demande.deuxJets !== undefined && lanceDeuxFois(cible, demande.deuxJets, get().catalogue); // MSRC 17 l.307
  if (demande.table) {
    const { enjeu, ...table } = demande.table;
    ouvrirAuSlotLibre(get, set, () => pushStep(set, (i) => {
      const etape = { ...spec, id: `${spec.id}-${i}`, icon: 'navigation/des', table, stake: enjeu } as const;
      return deuxFois ? gardeDeDeuxJets(get, etape, cible.id) : tableStep(etape);
    }, purpose));
    return;
  }
  const etape = { ...spec, icon: 'journal/chute', spec: demande.spec, ...(demande.unite ? { unite: demande.unite } : {}) } as const;
  if (deuxFois) ouvrirAuSlotLibre(get, set, () => pushStep(set, () => gardeDeDeuxJets(get, etape, cible.id), purpose));
  else pousserLeDe(get, set, etape, purpose);
}

/**
 * OUVRE à la porte UN dé de MONDE (#1508) : étape à DÉ NU sans acteur (`worldOwner`), appendue à la séquence en vol
 * (`accueilDuMonde`, MyEdO/game#7138), posable sous « Dés fixés », qui fait attendre la suite de l'appelant (`differeLaSuite`), avec les
 * voyageurs du héros porteur `porteurId` (`voyageursDuHeros`), dont le dé suit la tenue (`cascade.porteurDe`). La grappe se reconnaît par
 * `opsDeCle`/`opsDeGroupe` (`desDeLaGrappe`) ; l'applier du `kind` ouvre le dé suivant ou joue le demandeur.
 */
function pousserUnDeDuMonde(get: Get, set: SetFn, kind: 'operationsDuMondeDe' | 'valeurLieeDe' | 'possessionDe' | 'effetDe', demande: DemandeDe, porteurId: string | undefined, meta: CascadeStepMeta, groupe?: string): void {
  const porte = { ...(porteurId === undefined ? {} : metaDesVoyageurs(voyageursDuHeros(get(), porteurId))), ...meta, differeLaSuite: true, opsDeCle: demande.cle, ...(groupe ? { opsDeGroupe: groupe } : {}) };
  const { decision } = demande;
  if (decision !== undefined) {
    ouvrirAuSlotLibre(get, set, () => pushStep(set, (i) => choiceStep({
      id: `${kind}-${demande.cle}-${i}`, kind, label: demande.libelle, actorId: garanti(porteurId, kind, 'porteur de la décision'), meta: porte, ...choixDeRelance(decision),
    }), accueilDuMonde));
    return;
  }
  pousserLeDe(get, set, {
    id: `${kind}-${demande.cle}`,
    kind,
    label: demande.libelle,
    icon: 'navigation/des',
    spec: demande.spec,
    worldOwner: true,
    ...(demande.unite ? { unite: demande.unite } : {}),
    ...(demande.auMJ ? { auMJ: demande.auMJ } : {}),
    meta: porte,
  }, accueilDuMonde);
}

/**
 * OUVRE à la porte UN dé demandé par une op du MONDE (#1508, `demandesDeDesDuMonde`) ; l'applier `operationsDuMondeDe`
 * enchaîne le dé suivant de la grappe, ou rejoue l'op par `jouerLesOpsDuMonde` avec les dés tombés. Le contexte du
 * monde (libellé, héros visés, porteur, rangée source, compagnie qui cotise) est porté en ids, sous la tenue du porteur, sinon du premier héros visé. CRB 046 l.9 ; MyEdO/game#7138
 */
export function ouvrirLeDeDuMonde(get: Get, set: SetFn, o: GameOp, ctx: Pick<ContexteDuMonde, 'label' | 'heros' | 'porteur' | 'source' | 'cotisation'>, demande: DemandeDe, groupe?: string): void {
  const heros = ctx.heros();
  pousserUnDeDuMonde(get, set, 'operationsDuMondeDe', demande, ctx.porteur ?? heros[0], {
    operationsDe: [o],
    mondeHeros: [...heros],
    ...(ctx.label !== undefined ? { mondeLabel: ctx.label } : {}),
    ...(ctx.porteur !== undefined ? { mondePorteur: ctx.porteur } : {}),
    ...(ctx.source !== undefined ? { mondeSource: ctx.source } : {}),
    ...(ctx.cotisation !== undefined ? { mondeCompagnie: ctx.cotisation.compagnie } : {}),
  }, groupe);
}

/** Le référent d'une formule que porte le héros `porteurId` : ce héros placé, sinon le référent de la scène
 *  (`referentDeScene`). */
function referentDuPorteur(s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string | undefined): Referent | undefined {
  const heros = porteurId === undefined ? undefined : placeDuHeros(s, porteurId)?.heros;
  return heros ? referentDuHeros(s, heros) : referentDeScene(s);
}

/** Le héros qui porte la suite `reprise` hors du combat ; `undefined` sans porteur, ou pour une suite de combat. */
const porteurDeLaReprise = (reprise: ClotureALier): string | undefined =>
  (reprise.verbe === 'reprendreFlow' ? reprise.porteur?.heroId : reprise.verbe === 'reprendreFlowDeCombat' || reprise.verbe === 'denouerLeContrecoup' || reprise.verbe === 'passerLesTravaux' || reprise.verbe === 'naitre' ? undefined : reprise.heroId);

type DonDePossession = Extract<Effect, { type: 'givePossession' }>;

/** Le dé que le don `e` attend : s'il a lieu (`chance`), son espèce parmi `parmi` (`auHasard`), puis son âge
 *  (`jeune.chance`) ; `undefined` : tout est tombé. ADE3 69 l.5-11 */
function tirageDuDon(e: DonDePossession): DemandeDe | undefined {
  if (e.chance !== undefined) return { cle: 'chance', spec: { n: 1, sides: 100 }, libelle: t('eff.possession.chance', { chance: e.chance }) };
  if (e.auHasard && e.parmi) return { cle: 'espece', spec: { n: 1, sides: e.parmi.length }, libelle: t('eff.possession.espece') };
  return typeof e.jeune === 'object' ? { cle: 'jeune', spec: { n: 1, sides: 100 }, libelle: t('eff.possession.jeune', { chance: e.jeune.chance }) } : undefined;
}

/** Le don `e` une fois tombé le dé que `tirageDuDon` lui demande ; `null` : il n'a pas lieu. ADE3 69 l.5-11 */
function donResolu(e: DonDePossession, total: number): DonDePossession | null {
  if (e.chance !== undefined) {
    const { chance, ...don } = e;
    return total <= chance ? don : null;
  }
  if (e.auHasard && e.parmi) {
    const { auHasard: _, parmi, ...don } = e;
    return { ...don, ref: parmi[total - 1] };
  }
  const { jeune, ...don } = e;
  return typeof jeune === 'object' && total <= jeune.chance ? { ...don, jeune: true } : don;
}

/** Le référent des valeurs liées d'une suite, lu de sa reprise : le lanceur et la cible de la pile pour un Flow de combat
 *  (`surLaCible`), le lanceur d'un contrecoup, l'acteur qui la porte pour une durée, le porteur de la suite sinon (`referentDuPorteur`). */
function referentDeLaReprise(get: Get, reprise: ClotureALier): Combatant | Referent {
  if (reprise.verbe === 'jouerLUsage' || reprise.verbe === 'poserLaPeineDeReeducation') return garanti(porteurParId(get(), reprise.heroId), reprise.heroId, 'porteur de la durée');
  if (reprise.verbe === 'denouerLeContrecoup') return garanti(actorIn(get(), reprise.contrecoup.casterId), reprise.contrecoup.casterId, 'lanceur du contrecoup');
  if (reprise.verbe !== 'reprendreFlowDeCombat') return garanti(referentDuPorteur(get(), porteurDeLaReprise(reprise)), 'valeur liée', 'porteur ou meneur du groupe');
  const cible = garanti(actorIn(get(), reprise.cibleId), 'valeur liée', 'cible de la pile');
  const lanceur = reprise.ctx.casterId ? actorIn(get(), reprise.ctx.casterId) : undefined;
  return referentDuLancer(lanceur ?? cible, cible, get().catalogue);
}

/**
 * LIE les valeurs d'une suite différée (`lierLesTirages` sur la clôture entière) sur les dés que la porte a posés (#5488) :
 * chaque terme `{dice}` d'une définition est un dé de MONDE, sous la clé `cleDeDe(rang, nom)` ; la valeur est la formule
 * évaluée sur ces dés (`valeurAuxDes`) contre le référent de la reprise. Tous tombés (`des`) ou aucun demandé : la clôture
 * liée. Sinon le premier manquant s'ouvre (`pousserUnDeDuMonde`), libellé par `reprise.label`, porteur de `reprise`, et
 * `MAIN_RENDUE`. MDG 15 l.245-247
 */
export function lierLaSuite<C extends ClotureALier>(get: Get, set: SetFn, reprise: C, des?: ReadonlyMap<string, number>, groupe?: string): C | typeof MAIN_RENDUE {
  let manque: DemandeDe | undefined;
  const lie = lierLesTirages(reprise, (de, nom) => Math.round(valeurAuxDes(de, referentDeLaReprise(get, reprise), (spec, rang) => {
    const cle = cleDeDe(rang, nom);
    const pose = des?.get(cle);
    if (pose !== undefined) return pose;
    manque ??= { cle, spec, libelle: t('eff.valeurLiee.de', { label: reprise.label }) };
    return 0;
  }, get().catalogue)));
  if (!manque) return lie;
  pousserUnDeDuMonde(get, set, 'valeurLieeDe', manque, porteurDeLaReprise(reprise), { valeursALier: [reprise] }, groupe);
  return MAIN_RENDUE;
}

/** Les ops DIFFÉRÉES que porte une étape — le `meta` est une union (il porte aussi des ids), donc la
 *  lecture NOMME ce qu'elle attend : un tableau d'objets à `op`. Rien d'autre n'est appliqué. */
export function opsDeLEtape(step: CascadeStep): GameOp[] | null {
  const v = step.meta?.operationsDe;
  if (!Array.isArray(v) || !v.every((o) => typeof o === 'object' && o !== null && 'op' in o)) return null;
  return v as GameOp[];
}

/** Programme chaque op `delayed` d'`ops` sur `cible`, aux dés que la porte a posés (`ctx.des`). */
function programmerLesDifferees(get: Get, set: SetFn, cible: Combatant, ops: readonly GameOp[], ctx: OpsCtx): void {
  const posees = structuredClone(ops);
  if (ctx.des) poserLesDes(posees, ctx.des);
  for (const o of posees) {
    if (o.op === 'delayed') scheduleDelayedOps(get, set, cible, o, { now: ctx.now ?? get().gameTime, label: ctx.label, source: ctx.source, catalogue: ctx.catalogue, drs: ctx, lanceur: ctx.caster?.id });
  }
}

function applyOpsReprises(get: Get, set: SetFn, cible: Combatant, ops: GameOp[], ctx: OpsCtx) {
  programmerLesDifferees(get, set, cible, ops, ctx);
  const journal = appliquerLesOps(get, set, cible, ops, ctx);
  set(touchActors(get()));
  if (!get().battle) ouvrirLesContagions(get, set, [cible.id]);
  return { applique: [...drainPendingLog(get, set).map((e) => e.entree), ...journal] };
}

/** La suite d'une feuille de combat différée, sa touche (`woundsDealt`, `blessuresRecues`) écrite par les ops reprises :
 *  les nœuds suivants du Flow la lisent, comme au marcheur (`applyLeafOps`). */
export const suiteALaTouche = (suite: Suite, { woundsDealt, blessuresRecues }: Pick<OpsCtx, 'woundsDealt' | 'blessuresRecues'>): Suite => suite.map((c) =>
  (c.verbe === 'reprendreFlowDeCombat' ? { ...c, ctx: { ...c.ctx, gele: { ...c.ctx.gele, woundsDealt, blessuresRecues } } } : c));

/** IDENTITÉ de la grappe de dés d'une étape : celle qu'elle DÉCLARE, sinon la SIENNE (elle l'ouvre). */
export const groupeDe = (s: CascadeStep): string => (typeof s.meta?.opsDeGroupe === 'string' ? s.meta.opsDeGroupe : s.id);

/** Les dés TOMBÉS de la grappe de `step`, par clé (`opsDeCle`), relus sur les étapes sœurs jusqu'à elle : rien n'est
 *  recopié dans le `meta`, donc rien ne peut diverger de ce que la fenêtre a montré. */
export function desDeLaGrappe(step: CascadeStep, { steps, index }: { steps: CascadeStep[]; index: number }): Map<string, number> {
  const groupe = groupeDe(step);
  const des = new Map<string, number>();
  for (const s of steps.slice(0, index + 1)) {
    const cle = s.meta?.opsDeCle;
    const valeur = s.de?.result?.total ?? s.table?.result?.roll ?? ((s.kind === 'operationsDe' || s.kind === 'operationsDuMondeDe') && (s.chosen === 'garder' || s.chosen === 'relancer') ? DECISION_DE_RELANCE[s.chosen] : undefined);
    if (groupeDe(s) === groupe && typeof cle === 'string' && valeur !== undefined) des.set(cle, valeur);
  }
  return des;
}

/** PORTE l'`OpsCtx` d'une feuille jusqu'à sa reprise (`OpsCtxPorte`) — pendant d'écriture de `ctxRepris`.
 *  Un contexte non rebâtissable lève ici (`refuserSiNonRebatissable`). */
export function porterOpsCtx(ctx: OpsCtx): OpsCtxPorte {
  refuserSiNonRebatissable(ctx);
  return {
    gele: gelerOpsCtx(ctx),
    ...(ctx.caster ? { casterId: ctx.caster.id } : {}),
    ...(ctx.victime ? { victimeId: ctx.victime.id } : {}),
    ...(ctx.onOpposingAdvantage ? { creditAdverse: true as const } : {}),
    ...(ctx.hull ? { hullId: ctx.hull.id } : {}),
    ...(ctx.crew ? { crewIds: ctx.crew.map((m) => m.id) } : {}),
  };
}

/**
 * RECONSTRUIT l'`OpsCtx` porté à sa reprise (étapes `operationsDe`, `testDeclenche`, `choixDeclenche`,
 * `personneChoisie`, clôture `reprendreFlowDeCombat`) — lecture UNIQUE de la partition totale d'`OpsCtx`
 * (`engine/ops`) : la part GELÉE revient verbatim, les Combattants sont retrouvés par ID, et ce qui ne se
 * sérialise pas se REBÂTIT par un chemin nommé (le catalogue de la partie, les hooks de Corruption et de gain
 * d'Avantage branchés sur l'état, `onOpposingAdvantage` sur le porteur, cf. `OPS_CTX_REBATIS`).
 * `des` est monté par l'applier depuis les étapes sœurs, jamais recopié.
 *
 * Rend `null` quand la COQUE déclarée a disparu entre le mint et la résolution (voyage clos, cascade
 * suspendue puis reprise) : l'appelant le DIT au lieu de jouer la conséquence à moitié.
 */
export function ctxRepris(get: Get, set: SetFn, porte: OpsCtxPorte): OpsCtx | null {
  const etat = get();
  const hull = porte.hullId ? coqueParId(etat, porte.hullId) : undefined;
  if (porte.hullId && !hull) return null;
  const caster = porte.casterId ? actorIn(etat, porte.casterId) : undefined;
  const victime = porte.victimeId ? actorIn(etat, porte.victimeId) : undefined;
  const crew = porte.crewIds?.map((id) => actorIn(etat, id)).filter((m): m is Combatant => !!m);
  return {
    ...porte.gele,
    idNeuf: etat.forgerUnId,
    catalogue: etat.catalogue,
    nomDIndividu: nomDIndividu(etat),
    ...crochetsDeCorruption(get, set),
    ...crochetsDeBlessure(get, set),
    ...campAdvantageHooks(get),
    ...crochetDuSol(get, set),
    ...crochetDeZone(get, set),
    ...crochetsDInvocation(get, set),
    ...crochetDImparfaite(get, set),
    ...crochetDeLOups(get, set),
    ...crochetDeLaFrayeur(get, set),
    ...crochetDeLOccupant(get, set),
    ...crochetDePoussee(get, set),
    ...crochetDeTeleportation(get, set),
    ...crochetDeZoneDeplacee(get, set), ...crochetDuRetraitDuJeu(get, set),
    ...crochetDuLien(get, set), ...crochetDuCavalier(get, set), ...crochetDuCiel(get, set), ...crochetDeRevelation(get, set), ...crochetDeLEtatDuLieu(get, set), ...crochetDeLaConception(get, set), ...crochetDuBruit(get, set), ...crochetDuFeu(get, set), ...crochetDuDecorAgrandi(get, set), ...crochetDeLaPorte(get, set),
    ...crochetDuTourPerdu(get, set),
    onChoixDOp: crochetDuChoixDOp(get, set),
    ...(porte.creditAdverse && caster ? { onOpposingAdvantage: (n: number) => creditOpposingAdvantage(get, caster, n) } : {}),
    ...(hull ? { hull } : {}),
    ...(caster ? { caster } : {}),
    ...(victime ? { victime } : {}),
    ...(crew?.length ? { crew } : {}),
  };
}

/** CANAL op → applier (#1508) : les dés que les ops DEMANDENT sur `cible` (`demandesDeDes`) passent par la porte avant que quoi que ce
 *  soit ne s'applique — une étape à dé nu par dé, appendue à la séquence en vol. Les ops s'appliquent à la RÉSOLUTION du
 *  dernier (`operationsDe`). Rend si un dé s'est ouvert : l'appelant confie alors sa suite (`confierLaSuite`). */
export function ouvrirLesDes(get: Get, set: SetFn, cible: Combatant, ops: GameOp[], ctx: OpsCtx): boolean {
  const [premiere] = demandesDeDes(ops, cible, ctx);
  if (premiere) ouvrirDesDOps(get, set, cible, ops, ctx, premiere);
  return !!premiere;
}

/** Joue la chute de `cible` sur `metres`, son Test joué ou sans objet, par l'op `fall`, foyer unique de la règle, `de` : le dé de Dégâts tombé. */
function jouerLaChute(get: Get, set: SetFn, cible: Combatant, metres: number, de?: number): EntreeDuJournal[] {
  const { forgerUnId, gameTime, catalogue } = get();
  return applyOps(cible, [{ op: 'fall', hauteur: { metres } }], {
    idNeuf: forgerUnId, auteurId: null, now: gameTime, catalogue, ...crochetsDeBlessure(get, set), onChute: undefined,
    ...(de === undefined ? {} : { des: new Map([[cleDeDe(0, 'degats'), de]]) }),
  });
}

/** Le genre d'étape du Test d'une chute subie qui compte comme délibérée. CRB 021 l.109 */
const CHUTE_RATTRAPEE = 'chuteRattrapee';

/** Ouvre le Test de chute volontaire (fiche `chute`) de `cible`, debout, dont toute chute compte comme délibérée, sans
 *  coût d'Action : son applier joue la chute réduite (`fallFromTest`). `false` : la chute se subit entière.
 *  CRB 021 l.109 ; CRB 032 l.43 */
export function rattraperLaChute(get: Get, set: SetFn, cible: Combatant, metres: number): boolean {
  const { catalogue: cat } = get();
  if (metres <= 0 || !estDebout(cible) || !chuteToujoursDeliberee(cible, cat)) return false;
  const test = testDeRegle('chute', 'tenter', cat);
  ouvrirAuSlotLibre(get, set, () => pushStep(set, (index) => buildBand(get, {
    id: `${CHUTE_RATTRAPEE}-${cible.id}-${index}`, kind: CHUTE_RATTRAPEE, label: dataLabel(test.label), difficulty: test.difficulty,
    porteurs: [{ actor: cible, ligne: { test } }],
    stake: flowStakeRef('chute-test', { values: { metres } }),
    meta: { differeLaSuite: true, chuteMetres: metres },
  }), revealPurpose('sequence', false)));
  return true;
}

/** La chute subie d'une hauteur CONNUE (effondrement d'une passerelle, chute de selle, projection (`poserLeRecul`), Effet
 *  d'auteur) : rattrapée par qui la fait compter comme délibérée (`rattraperLaChute`), sinon entière. CRB 021 l.109 */
export function ouvrirChute(get: Get, set: SetFn, cible: Combatant, metres: number): void {
  if (!rattraperLaChute(get, set, cible, metres)) ouvrirLesDegatsDeChute(get, set, cible, metres);
}

/** Les Dégâts d'une chute de `metres`, son Test joué ou sans objet. Le dé de Dégâts de la règle (`degatsDeChute`) s'OUVRE
 *  à la porte, comme celui d'un Critique ; une règle sans dé se joue aussitôt. */
export function ouvrirLesDegatsDeChute(get: Get, set: SetFn, cible: Combatant, metres: number): void {
  const { de } = degatsDeChute(get().catalogue);
  if (!de) {
    const lignes = jouerLaChute(get, set, cible, metres);
    set(touchActors(get()));
    journaliser(get, set, lignes, 'degats', { actorId: cible.id });
    return;
  }
  pousserLeDe(get, set, {
    id: `chute-${cible.id}`,
    kind: 'chuteDe',
    label: t('op.chute.deDegats'),
    icon: 'journal/chute',
    spec: de,
    actorId: cible.id,
    meta: { differeLaSuite: true, chuteMetres: metres },
  }, revealPurpose('sequence', false));
}

/** Pose sur `cible` la séquelle que la scène inflige et compte sa Blessure critique, le dé de son échéance ouvert à la porte ;
 *  rend les faits de la pose. LDB 18 l.202, l.222, l.233-286 */
function infligerLeTrauma(get: Get, set: SetFn, cible: Combatant, { trauma, location }: Extract<Effect, { type: 'inflictTrauma' }>): Applique {
  const cat = get().catalogue;
  const sequelle = traumaAvecConvalescence(trauma.id, bonusDe(cible, 'endurance', undefined, cat), location, cat);
  let faits: Applique = [];
  set((s: Jeu) => ecrireActeur(s, cible.id, (h) => {
    const blesse = { ...h, criticalWounds: (h.criticalWounds ?? 0) + 1 };
    faits = poserLesSequelles(blesse, [structuredClone(sequelle)]);
    return blesse;
  }));
  return faits;
}

/** OUVRE à la porte le dé de l'échéance due à chacune des séquelles que `cible` porte depuis le rang `depuis` (`Trauma.joursDus`).
 *  LDB 18 l.180, l.202 */
export function ouvrirLesEcheances(get: Get, set: SetFn, cible: Combatant, depuis: number): void {
  for (const { uid, joursDus } of (cible.traumas ?? []).slice(depuis)) {
    if (joursDus) pousserLeDe(get, set, {
      id: `echeance-${uid}`,
      kind: 'echeanceDe',
      label: t(`eff.deDEcheance.${joursDus.echeance}`),
      icon: 'journal/critique',
      spec: joursDus.de,
      unite: 'jours',
      actorId: cible.id,
      meta: { differeLaSuite: true, sequelleUid: uid },
    }, revealPurpose('sequence', false));
  }
}

// ---------------------------------------------------------------------------
// CONTINUATION d'un lot/d'une pile dont l'application a rendu la main (#1508, #2689)
// ---------------------------------------------------------------------------

/** Les slots de l'état dont la valeur porte une `suite` confiée (`Suite`) : chacun est un geste hors cascade. */
type PorteSuite<V> = string extends keyof V ? false : 'suite' extends keyof V ? (V extends { suite?: Suite } ? true : false) : false;
type SlotAPorteur = { [K in keyof Jeu]-?: PorteSuite<NonNullable<Jeu[K]>> extends true ? K : never }[keyof Jeu];

/**
 * Les GESTES JOUEUR hors cascade (#2689) : le slot ouvert tient la main, et porte la suite qu'on lui confie
 * jusqu'à sa clôture (sortie du document, choix de la désignation, choix du Destin). Registre EXHAUSTIF par le type : tout slot de
 * `Jeu` qui porte une `suite` y figure (`_registreExhaustif`). Un geste tenu par une étape de cascade (Test, Test
 * étendu, porte, choix) n'y figure pas : son étape est marquée `differeLaSuite`.
 */
export const PORTEURS_DE_GESTE = ['document', 'pendingDesignationHeros', 'pendingFateSave'] as const satisfies readonly SlotAPorteur[];
const _registreExhaustif: [Exclude<SlotAPorteur, (typeof PORTEURS_DE_GESTE)[number]>] extends [never] ? true : never = true;
void _registreExhaustif;

/** Le geste hors cascade ouvert, s'il y en a un. Deux à la fois n'ont pas d'ordre : ils lèvent. */
export function gesteOuvert(s: Jeu): (typeof PORTEURS_DE_GESTE)[number] | undefined {
  const ouverts = PORTEURS_DE_GESTE.filter((k) => s[k] != null);
  if (ouverts.length > 1) throw new Error(`#2689 — deux gestes ouverts ensemble (${ouverts.join(', ')}) : la suite n'aurait pas de porteur unique.`);
  return ouverts[0];
}

/** Ouvrir un geste hors cascade quand un geste l'est déjà écraserait sa suite, ou la rendrait sans porteur : lève. */
export function refuserUnSecondGeste(s: Jeu, geste: (typeof PORTEURS_DE_GESTE)[number]): void {
  const ouvert = gesteOuvert(s);
  if (ouvert) throw new Error(`#2689 — « ${geste} » s'ouvre alors que « ${ouvert} » tient la main : sa suite serait perdue.`);
}

/** L'étape `p` fait-elle attendre ce qui la suit : elle le déclare (`differeLaSuite`), ou retient un coup (`coupRetenu`), dont
 *  la suite attend l'issue. LDB 40 l.25-31 ; LDB 41 l.76, l.142 ; AA 07 l.117 */
const attend = (p: { meta?: CascadeStepMeta }): boolean => p.meta?.differeLaSuite === true || !!p.meta?.coupRetenu;

/** Le rang de la dernière étape de `c` qui fait attendre sa conséquence, hors l'étape `enValidation` et celles que le
 *  curseur a passées, dont la suite est rendue ; -1 sans elle. */
const derniereQuiAttend = (c: PendingCascade, enValidation: string | null): number =>
  c.participants.map((x, k) => k >= c.cursor && x.id !== enValidation && attend(x)).lastIndexOf(true);

/**
 * NOMBRE de porteurs qui tiennent une suite : les étapes qui font attendre leur conséquence (`attend` : dé à la porte,
 * étape-hôte d'un geste, coup retenu) — dans la séquence au slot, dans les séquences PARQUÉES (une ouverture d'un
 * autre `purpose` parque celle en vol sans la clore) et dans la fenêtre d'insertion —, et le geste hors cascade
 * ouvert. Les walkers s'en servent tous de la MÊME façon : si ce nombre a AUGMENTÉ pendant qu'ils appliquaient,
 * l'application a rendu la main — le reste de leur lot/pile est la suite du porteur, pas la suite immédiate. Lu sur
 * l'ÉTAT, jamais sur une valeur de retour : un geste ouvert en profondeur (effet programmé tiré par l'horloge) se
 * voit comme un dé.
 */
export function comptePorteursDeSuite(s: Jeu): number {
  // La séquence en cours de validation n'est pas toujours dans le slot : un dé ouvert PENDANT une
  // application est COLLECTÉ par la fenêtre d'insertion (`cascade`) et n'entrera dans le tableau qu'au
  // commit. Ne compter que le store ferait croire à l'appelant que rien n'attend, et sa suite passerait
  // devant le dé — exactement le défaut que ce compte existe pour empêcher.
  const sequences = [...(s.pendingCascade ? [s.pendingCascade] : []), ...s.suspendedCascades];
  return sequences.flatMap((c) => c.participants).filter(attend).length + etapesDeLaFenetre().filter(attend).length
    + (gesteOuvert(s) ? 1 : 0);
}

/** La séquence ouverte et pendante de `s` : au slot, ou parquée. */
export const sequenceEnAttente = (s: Pick<Jeu, 'pendingCascade' | 'suspendedCascades'>): boolean => !!s.pendingCascade || s.suspendedCascades.length > 0;

/**
 * CONFIE la suite de l'appelant au porteur qui tient la main (#2689, #5904), dans l'ordre des FAITS : l'étape que
 * l'application en cours vient de pousser, sinon le geste hors cascade ouvert, sinon la DERNIÈRE étape qui attend au
 * slot, sinon la séquence du slot elle-même (`PendingCascade.apresSequence`, jouée à sa clôture), aux bornes de la
 * fenêtre d'insertion quand c'est elle que l'application en cours valide (`cascade.confierALaSequenceDeLaFenetre`) ;
 * slot libre, la séquence parquée la plus récente, à la DERNIÈRE de ses étapes qui attend, sinon à elle-même. Jamais
 * l'étape en cours de validation : elle rend sa suite à son commit. Un lot d'Effets ou une pile de Flow qui
 * poursuivrait par-dessus appliquerait ses conséquences AVANT celle qui attend : l'ordre AUTHORÉ s'inverse.
 *
 * Toujours en APPEND : deux confidences sur le même porteur sont deux maillons de la même suite, rejoués
 * dans l'ordre où ils ont été confiés (`jouerLesClotures`).
 *
 * La DERNIÈRE étape, parce qu'une feuille peut en ouvrir plusieurs (une par cible d'un Effet de groupe) :
 * la suite reprend quand le dernier dé du lot est tombé. Aucun porteur ni séquence : la suite serait perdue, elle lève.
 */
export function confierLaSuite(set: SetFn, suite: Suite): void {
  if (!suite.length) return;
  const ajoute = (actuel: CascadeStepMeta | undefined): CascadeStepMeta => ({ ...actuel, apresSuite: [...(actuel?.apresSuite ?? []), ...suite] });
  const annote = (c: PendingCascade, i: number): PendingCascade => ({ ...c, participants: c.participants.map((x, k) => (k === i ? { ...x, meta: ajoute(x.meta) } : x)) });
  const aLaSequence = (c: PendingCascade): PendingCascade => ({ ...c, apresSequence: [...(c.apresSequence ?? []), ...suite] });
  // Un dé ouvert PENDANT une application attend dans la fenêtre d'insertion, hors du store : c'est LÀ
  // qu'on lui confie la suite. La chercher dans le slot la donnerait à une autre étape, ou à personne.
  const pousse = idDeLaDernierePoussee();
  const enFenetre = pousse ? etapesDeLaFenetre().find((x) => x.id === pousse) : undefined;
  if (enFenetre && annoterEtapeDeLaFenetre(enFenetre.id, ajoute(enFenetre.meta))) return;
  set((s: Jeu) => {
    if (gesteOuvert(s)) return suiteDuGeste(s, suite);
    const p = s.pendingCascade;
    const i = p ? indexDeLEtapeQuiAttend(p) : -1;
    if (p && i >= 0) return { pendingCascade: annote(p, i) };
    if (confierALaSequenceDeLaFenetre(s, suite)) return {};
    if (p) return { pendingCascade: aLaSequence(p) };
    const pile = s.suspendedCascades;
    if (pile.length) {
      const derniere = pile[pile.length - 1];
      const k = derniereQuiAttend(derniere, null);
      return { suspendedCascades: [...pile.slice(0, -1), k >= 0 ? annote(derniere, k) : aLaSequence(derniere)] };
    }
    throw new Error(`#2689 — aucun porteur ne tient la main : la suite (${suite.map((c) => c.verbe).join(', ')}) serait perdue.`);
  });
}

/** La suite confiée au geste hors cascade ouvert, rejouée à sa fermeture. */
function suiteDuGeste(s: Jeu, suite: Suite): PatchDeFlux {
  const geste = garanti(gesteOuvert(s), 'geste', 'geste ouvert');
  const ouvert = garanti(s[geste], geste, 'geste ouvert');
  return { [geste]: { ...ouvert, suite: [...(ouvert.suite ?? []), ...suite] } } as PatchDeFlux;
}

/** Confie `suite` au geste hors cascade ouvert, même pendant l'application d'une étape qui en a poussé une autre :
 *  c'est ce geste qui tient la main. #6173 */
export function confierAuGeste(set: SetFn, suite: Suite): void {
  set((s: Jeu) => suiteDuGeste(s, suite));
}

/**
 * L'ÉTAPE à qui confier une suite (#1508) : celle que l'application EN COURS vient de pousser
 * (`cascade.idDeLaDernierePoussee`), sinon la dernière du tableau qui fait attendre sa conséquence.
 *
 * Les deux divergent depuis que les étapes s'INSÈRENT derrière l'étape courante : le tableau peut se
 * terminer par le dé d'un AUTRE porteur, poussé avant. La poussée est le fait juste ; la position n'est
 * qu'un repli, pour les sites qui ouvrent hors de toute application (un walker de scène).
 */
function indexDeLEtapeQuiAttend(p: PendingCascade): number {
  const pousse = idDeLaDernierePoussee();
  if (pousse) {
    const porteurs = p.participants.map((x, k) => (x.id === pousse ? k : -1)).filter((k) => k >= 0);
    // Un id porté par PLUSIEURS étapes ne désigne personne : prendre le premier accrocherait la suite à
    // un porteur au hasard — souvent l'étape DÉJÀ validée, qui ne la rejouera jamais. C'est le symptôme
    // d'une identité non monotone (`PendingCascade.seq`) : il se dit, il ne se contourne pas.
    if (porteurs.length > 1) {
      throw new Error(`#1508 — identité d'étape AMBIGUË : ${porteurs.length} étapes portent l'id « ${pousse} » `
        + '(indices ' + porteurs.join(', ') + '). Le compteur `PendingCascade.seq` doit donner un id NEUF à chaque poussée.');
    }
    if (porteurs.length === 1 && attend(p.participants[porteurs[0]])) return porteurs[0];
  }
  return derniereQuiAttend(p, idDeLEtapeEnValidation());
}

/**
 * LES CLÔTURES (#1508) — chaque verbe de l'union `Cloture` est résolu par UNE fonction, déclarée par le
 * module qui la POSSÈDE (`TablesDuJeu.clotures`, totale au type : un verbe sans applier ne compile pas).
 * La donnée voyage (sauvegarde, réseau), le code reste ici.
 *
 * JOUE une suite, dans l'ordre de la confidence — et si l'UN de ses maillons ouvre un dé, une fenêtre d'attaque ou de défense à son tour
 * (l'horloge d'une fouille peut tirer un effet programmé qui fait tomber), ceux qui RESTENT partent
 * avec ce dé. Rien ne double-passe : l'étape SOURCE rend sa suite en se validant (`cascade.commitStep`,
 * au même endroit que son mémo de pli), et seuls les maillons NON ENCORE joués sont reportés.
 *
 * Jouée par le GOULOT de validation (`cascade.commitStep`) pour la suite d'une étape : elle vaut pour
 * TOUTE étape qui en porte une, sans qu'aucun applier ait à y penser.
 */
export function jouerLesClotures(get: Get, set: SetFn, suite: Suite): void {
  for (let i = 0; i < suite.length; i++) {
    const c = suite[i];
    const avant = comptePorteursDeSuite(get());
    const { pendingDefense: defense, pendingAttack: attaque } = get();
    const applier = tablesPosees().clotures[c.verbe] as ClotureApplier<Cloture['verbe']> | undefined;
    if (!applier) throw new Error(`#1508 — clôture « ${c.verbe} » sans applier (table \`clotures\`) : la suite du verbe serait perdue.`);
    applier(get, set, c);
    if ((comptePorteursDeSuite(get()) > avant || (!defense && get().pendingDefense) || (!attaque && get().pendingAttack)) && i + 1 < suite.length) {
      confierLaSuite(set, suite.slice(i + 1));
      return;
    }
  }
}
/**
 * CLÔT un verbe (#1508) — LE geste des sites dont quelque chose SUIT le Flow : il consomme le signal
 * d'application et place ses clôtures du bon côté du dé. Déféré ⇒ elles sont confiées au porteur (elles
 * se joueront après la conséquence) ; sinon ⇒ elles se jouent MAINTENANT, dans l'ordre du site.
 *
 * Le site n'a donc aucune question à se poser (« y a-t-il un dé en vol ? ») : il DIT ce qu'il allait
 * faire ensuite, et la porte décide quand.
 */
export function cloturer(get: Get, set: SetFn, applique: SignalDeSuite, suite: Suite): void {
  if (applique === MAIN_RENDUE) { confierLaSuite(set, suite); return; }
  jouerLesClotures(get, set, suite);
}

/** Cibles d'un EffectOp de scène (`ops` on=groupe/heros). `groupe` : le groupe engagé (`groupeEnJeu`). `heros` : le porteur
 *  désigné par `heroId`, où qu'il soit (`porteurParId`) ; défaut, le premier du `groupe`. SOURCE UNIQUE. */
export function effectTargets(s: Jeu, target: 'groupe' | 'heros', heroId?: string): Combatant[] {
  const groupe = groupeEnJeu(s);
  if (target === 'groupe') return groupe;
  if (!heroId) return groupe.slice(0, 1);
  const designe = porteurParId(s, heroId);
  return designe ? [designe] : [];
}

/**
 * VOCABULAIRE DE CIBLAGE d'un Effet de SCÈNE : une scène vise le GROUPE, UN héros désigné par son
 * `heroId` (`on` absent = `groupe`), ou le NAVIRE de campagne (`noyau/navireOps.ts`). `target`/`caster` sont ceux du DÉCLENCHÉ — cible et lanceur résolus
 * par sa porte (`routeTriggeredTest`, `combat/triggeredTest.ts`) —, que le marcheur de scène ne connaît
 * pas. SOURCE UNIQUE de la LEVÉE du handler `ops`, de sa VALIDATION (`refs`, lue par `validateScene`)
 * et de l'entrée `scene` de `CIBLES_PAR_RACINE`.
 */
const CIBLES_DU_MARCHEUR_DE_SCENE = [
  { on: 'groupe', label: libelleDeValeur(cibleDeFeuilleSchema, 'groupe') },
  { on: 'porteurs', label: libelleDeValeur(cibleDeFeuilleSchema, 'porteurs') },
  { on: 'heros', label: libelleDeValeur(cibleDeFeuilleSchema, 'heros') },
  { on: 'navire', label: libelleDeValeur(cibleDeFeuilleSchema, 'navire') },
  { on: 'role', label: 'Un rôle d’équipage' },
  { on: 'membreAuHasard', label: libelleDeValeur(cibleDeFeuilleSchema, 'membreAuHasard') },
  { on: 'volontaires', label: 'Les héros volontaires' },
] as const;
/** Les participants se résolvent par cuisson (`avecLesParticipants`) dans la branche d'un Test de scène, à son placement
 *  prouvé par `sceneFlowSchema` (#4834). */
export const CIBLES_D_EFFET_DE_SCENE = [
  ...CIBLES_DU_MARCHEUR_DE_SCENE,
  { on: 'participants', label: libelleDeValeur(cibleDeFeuilleSchema, 'participants') },
] as const;
export type CibleDEffetDeScene = (typeof CIBLES_D_EFFET_DE_SCENE)[number]['on'];

/** Le GENRE d'une cible de feuille : la valeur de `on`, ou `role` / `volontaires` pour ses formes objet
 *  (`CibleDeRole`, `CibleDeVolontaires`) — la clé que les tables de cibles (`CIBLES_PAR_RACINE`) et l'atelier lisent. */
export const genreDeCible = (on: EffectOp['on']): string | undefined => (typeof on === 'object' ? ('role' in on ? 'role' : 'volontaires') : on);

/**
 * REGISTRE des tables de cibles d'un Effet `ops`, une entrée par RACINE : chaque table offre EXACTEMENT
 * les `on` que le marcheur de sa racine honore, sous le libellé du RÔLE réel. Sa PREMIÈRE entrée est le
 * `on` d'une feuille qui n'en porte pas.
 *  - `scene` : handler `ops` (`EFFECT_HANDLERS.ops`, `effectTargets`) ;
 *  - `sort` : `runCastFlow` sur `spellFlowFor(…, 'target' | 'caster')` (`combat/lancer.ts`), sa feuille du navire par `appliquerAuNavire` ; et le sacrifice et l'échec d'un
 *    Rituel (`jouerPuis`, `rituelFlow.ts`) ;
 *  - `declenche` : `runPureFlowLines(cible, porteur, …)` (`triggeredEffects.ts`), les témoins cuits par `figerLEvenement` ; un Flow à `test` passe
 *    par la porte `routeTriggeredTest` (voie routée) ou par `resolveInlineFlowTest` (entretien hors combat) ; et le Flow
 *    d'expiration d'un effet (`jouerLesFinsDEffet`, `runCombatFlow` sur son porteur), dont le réveil et la gueule de bois
 *    du Tableau d'Ivresse (`drunkenness.json`) ; et le Test qu'impose la chute (`regles.json`, `onTestImpose`) ; et le prix d'une bête
 *    forcée (`incidents-monture.json`, `payerLePrixDuJour`, `journeeEnSelle.ts`) ;
 *  - `critique` : `routeTriggeredTest(victime, victime, …)`, depuis `applyCriticalToTarget` et
 *    `openCombatEndCascade` (`combat/finDeCombat.ts`) ;
 *  - `maladie` : `spellOps(node.fail, 'target')` (`engine/disease.ts`, `opsDeLEchec`), et `flattenFlow` de la branche
 *    d'échec d'un Test à la fin d'un symptôme (`aLaFin`, applier `maladie-fin-de-symptome`, `noyau/restFlow.ts`)
 *    et de la `persistance` d'un symptôme (`applyDiseasePersist`, `engine/disease.ts`) ;
 *  - `consommable` : `bakeConsumableFlow` réécrit toute feuille sur le buveur (`engine/consumables.ts`) ;
 *  - `critiqueDeCoque` : `bandeTriggeredTest` sur les marins touchés (`engine/shipCritical.ts`, `applyCrewHit`) ;
 *  - `consequenceDeRangee` : `runFlow` sur la `consequence` d'une rangée de table tirée — `sea-events.json`
 *    (`resolveBoardEvent`, `jouerLEvenementDePort`, `finalizeFastVoyage`, `seaVoyageFlow.ts`), `tables.json` et les
 *    Événements d'une sorte d'Entreprise de `lieux-services.json` (`jouerLaRangee`, `rangeesDeTable.ts`), et le Test au
 *    départ d'un profil de `profils-de-voyage.json` (`etapeOrientation`, `travelPostes.ts`), et la suite d'un échec
 *    d'Exposition d'une température de `weather.json` (`appliquerLEchecDExposition`, `echecDExposition.ts`), celle d'un
 *    temps de `weather.json` (`etapeSuiteDuTemps`, `travelPostes.ts`),
 *    celle d'une bande d'issue de `activities.json` (`appliquerLeProduitFini`, `interludeFlow.ts`), et la fin de Round et
 *    le Test de la troupe d'un facteur de `mass-battle.json` (`jouerPourLesHeros`, `massBattleFlow.ts`) — le
 *    marcheur de scène, donc sa table, sans les participants : sa grammaire (`mecaniqueDe(REGIMES_DE_SCENE).flow` en mer,
 *    au départ du voyage, à la suite d'un temps et aux tables `nature: rencontre`, `mecaniqueDe(REGIMES_DU_MONDE).flow` aux autres tables et aux
 *    Événements d'Entreprise, `mecaniqueDe(REGIMES_DES_HEROS_VISES).flow` à la température) n'en prouve pas le placement ;
 *  - `offre` : `conclureLaPrise` (`interactionsDExploration.ts`) sur le `flow` d'une entrée d'offre de `activities.json`
 *    (`pratiquer`, `interludeFlow.ts`) et sur celui d'une offre de sorte d'établissement de `lieux-services.json`
 *    (`prendreLOffre`, `lieuFlow.ts`), prises par la même queue, et `runFlow` sur la `suiteDesRevenus` d'une carrière
 *    (`appliquerLActivite`, `interludeFlow.ts`) — le marcheur de scène sous son porteur
 *    (`makeEffectEnv`), dont la grammaire (`sceneFlowSchema`) prouve le placement des participants.
 */
export const CIBLES_PAR_RACINE = {
  scene: CIBLES_D_EFFET_DE_SCENE,
  sort: [{ on: 'target', label: 'La cible' }, { on: 'caster', label: 'Le lanceur' }, { on: 'ciblesDuSort', label: libelleDeValeur(cibleDeFeuilleSchema, 'ciblesDuSort') }, { on: 'navire', label: libelleDeValeur(cibleDeFeuilleSchema, 'navire') }],
  declenche: [{ on: 'target', label: 'La cible du déclencheur' }, { on: 'caster', label: 'Le porteur' }, { on: 'groupe', label: 'La compagnie du porteur' }, { on: 'compagnonsTemoins', label: libelleDeValeur(cibleDeFeuilleSchema, 'compagnonsTemoins') }, { on: 'navire', label: libelleDeValeur(cibleDeFeuilleSchema, 'navire') }],
  critique: [{ on: 'target', label: 'La victime' }],
  maladie: [{ on: 'target', label: 'Le malade' }],
  consommable: [{ on: 'target', label: 'Le buveur' }],
  critiqueDeCoque: [{ on: 'target', label: 'Le marin touché' }],
  consequenceDeRangee: CIBLES_DU_MARCHEUR_DE_SCENE,
  offre: CIBLES_D_EFFET_DE_SCENE,
} as const;
export type RacineDEffet = keyof typeof CIBLES_PAR_RACINE;
export type RacineDeCatalogue = Exclude<RacineDEffet, 'scene'>;

/** `on` (défaut `groupe`) appartient-il au vocabulaire de scène ? Garde de type : le handler narrowe
 *  dessus avant d'appeler `env.targets`. */
export function estCibleDeScene(on: EffectOp['on']): on is Exclude<CibleDEffetDeScene, 'role' | 'volontaires'> | CibleDeRole | CibleDeVolontaires {
  return CIBLES_D_EFFET_DE_SCENE.some((c) => c.on === (genreDeCible(on) ?? 'groupe'));
}

/** La cotisation que l'op du monde `o` sollicite. MyEdO/game#5251 */
const porteeDeLOpDuMonde = (o: GameOp): PorteeDeCotisation | undefined =>
  (estOpDeLaBourseDuGroupe(o) && o.groupe === 'compagnie') || (estOpDuPaiementEnObjets(o) && o.portee === 'compagnie') ? 'compagnie' : undefined;

/** MDG 15 l.245-247 ; LDB 22 l.64 ; CRB 046 l.5, l.89 */
function resoudreLesOpsDuMonde(env: EffectEnv, e: EffectOp): EffectOp | null {
  if (!e.ops.some(estOpDuMonde)) return e;
  const cotisation = porteurDuFlow(env.get(), env.porteurId);
  const { reste, lignes } = jouerLesOpsDuMonde(env.get, env.set, e.ops, {
    label: e.label ?? env.label,
    referent: (o) => (cotisation && membresDeLaCotisation(env.get(), cotisation).find((h) => !h.dead)) ?? referentDeScene(env.get(), porteeDeLOpDuMonde(o))
      ?? (env.porteurId === undefined ? undefined : membreParId(env.get(), env.porteurId)),
    heros: () => env.targets(e.on === 'heros' ? 'heros' : 'groupe', e.heroId).map((c) => c.id),
    ...(cotisation !== undefined ? { cotisation } : {}),
    ...(env.source !== undefined ? { source: env.source } : {}),
    ...(env.objet !== undefined ? { objet: env.objet } : {}),
    ...(env.ouvrage !== undefined ? { ouvrage: env.ouvrage } : {}),
    ...(env.activite !== undefined ? { activite: env.activite } : {}),
    ...(env.issue !== undefined ? { issue: env.issue } : {}),
    ...(env.porteurId !== undefined ? { porteur: env.porteurId } : {}),
  });
  env.get().ecrireAuJournal(lignes, env.porteurId);
  return reste.length ? { ...e, ops: reste } : null;
}
/** La feuille `e`, sa durée `pendantJours` de `jours` bakée en échéance d'horloge sous la source du Flow ; sa durée se dit par
 *  la `duree` des faits de ses poses. MDG 15 l.164, l.174 */
function avecSaDuree(env: EffectEnv, e: EffectOp, jours: number): EffectOp {
  const { pendantJours: _tiree, ...reste } = e;
  const label = e.label ?? env.label;
  return { ...reste, untilTime: env.get().gameTime + Math.max(0, Math.round(jours)) * MINUTES_PER_DAY, ...(label ? { label } : {}) };
}

/** Combien d'âmes à bord tient le tirage d'un membre du bord, une face chacune : les héros vivants, l'effectif PNJ, puis la
 *  troupe du groupe. MDG 15 l.145, l.149 ; MDG 14 l.15 */
function amesDuBord(s: Jeu): number {
  const { crew, troupe } = shipboardSouls(s);
  return effectTargets(s, 'groupe').length + crew + troupe;
}

/** Le membre du bord que désigne la `face` d'un dé à `amesDuBord` faces : un héros, ou un membre sans fiche à son
 *  poste (`posteDuMembre`), que porte l'équipage collectif (`porteursABord`). MDG 15 l.145, l.149 ; MDG 14 l.15 */
function membreTire(get: Get, set: SetFn, face: number): { heros: Combatant } | { equipage: PorteurABord; poste: PosteDuBord } {
  const heros = effectTargets(get(), 'groupe');
  return face <= heros.length ? { heros: heros[face - 1] }
    : { equipage: equipageABord(get, set), poste: posteDuMembre(get(), face - 1 - heros.length) };
}

/** L'équipage collectif à bord (`porteursABord`). */
const equipageABord = (get: Get, set: SetFn): PorteurABord =>
  garanti(porteursABord(get, set).find((p) => p.id === WORLD_STEP_OWNER), WORLD_STEP_OWNER, 'équipage collectif à bord');

/** La feuille `e` tirée sur l'équipage collectif `equipage` : les maladies de ses ops `ops`, tables dépliées
 *  (`tablesDepliees`) ; toute autre op est écartée et dite. Hors combat seulement. MDG 15 l.145, l.149 ; LDB 20 l.25/51 */
function appliquerALEquipage(env: EffectEnv, equipage: PorteurABord, e: EffectOp, ops: readonly GameOp[]): void {
  let expositions: DiseaseExposure[] = [];
  let ecartees = 0;
  for (const o of ops) {
    if (o.op !== 'exposeDisease' && o.op !== 'contractDisease') { ecartees++; continue; }
    if (env.get().battle) throw new Error(t('eff.maladieDeLEquipageEnCombat'));
    if (o.op === 'exposeDisease') { expositions = exposerALaMaladie(expositions, o); continue; }
    if (!o.disease) { ecartees++; continue; }
    const { id: maladie } = o.disease;
    avecLesDus(env.get, env.set, (ouvrir) => {
      contractDiseaseOnce(equipage.porteur, maladie, ouvrir, o, env.get().catalogue).forEach((l) => env.get().ecrireAuJournal(l, env.porteurId));
      equipage.ecrire();
    });
  }
  if (ecartees) env.get().ecrireAuJournal(entreeDeSansObjet(dataLabel(e.label ?? env.label, t('eff.titreDeFlux')), { motif: 'marinSansFiche' }), env.porteurId);
  exposerLEquipage(env.get, env.set, equipage, expositions);
}

/** La clé du dé qui désigne le membre du bord d'une feuille `on: 'membreAuHasard'`. */
const CLE_DU_MEMBRE_DU_BORD = 'membre';

/** Le porteur du Flow d'un lot d'Effets, relu de son environnement. */
const porteurDeLEnv = ({ porteurId, source, activite, objet, coque, ctx }: EffectEnv): PorteurDuFlow | undefined =>
  (porteurId === undefined ? undefined : { heroId: porteurId, ...(source !== undefined ? { source } : {}), ...(activite !== undefined ? { activite } : {}), ...(objet !== undefined ? { objet } : {}), ...(coque !== undefined ? { coque } : {}), ...(ctx !== undefined ? { ctx } : {}) });

/** La cible de scène de la feuille `e` ; lève sur une cible que le marcheur de scène ne joue pas. */
function cibleJouable(e: EffectOp): 'groupe' | 'porteurs' | 'heros' | 'navire' | 'membreAuHasard' | CibleDeRole {
  const on = e.on ?? 'groupe';
  if (!estCibleDeScene(on)) throw new Error(messageCibleHorsScene(e, on));
  if (typeof on === 'object' && 'volontaires' in on) throw new Error(t('eff.volontairesHorsFlow', { question: on.volontaires }));
  if (on === 'participants') throw new Error(t('eff.participantsHorsDuTest'));
  return on;
}

/** Un effet de scène qui attend un dé du monde (`CascadeStepMeta.effetATirer`). */
export type EffetATirer = EffectOp | Extract<Effect, { type: 'petitePriere' }>;

/** Ouvre au monde le dé `demande` de l'effet de scène `effet`, qui se rejoue une fois ce dé tombé (`effetDe`), sous l'environnement `env`. */
function ouvrirLeDeDeLEffet(env: EffectEnv, demande: DemandeDe, effet: EffetATirer, grappe?: string): void {
  const flowPorteur = porteurDeLEnv(env);
  pousserUnDeDuMonde(env.get, env.set, 'effetDe', demande, env.porteurId, {
    effetATirer: [effet], ...(flowPorteur ? { flowPorteur } : {}),
    ...(env.label !== undefined ? { flowLabel: env.label } : {}), ...(env.issue !== undefined ? { issue: env.issue } : {}),
  }, grappe);
}

/** Le total jusqu'où le d100 de la Petite Prière de `priant` l'exauce. LDB 25 l.24 */
const seuilDeLaPetitePriere = (priant: Combatant, cat: Catalogue): number =>
  1 + Math.max(0, augmentationsDe(priant, { id: 'priere' }, cat)) * Number(regle('priere-petites-bonus-par-avance', cat));

/** Joue la Petite Prière `e` : son d100, que le MJ seul lit, puis, tombé à `de`, la récompense d'une prière entendue. LDB 25 l.22-24 */
function jouerLaPetitePriere(env: EffectEnv, e: Extract<Effect, { type: 'petitePriere' }>, de?: number): void {
  const p = priantDeLaPetitePriere(env.get(), e);
  if ('refus' in p) return void (p.dite && env.get().ecrireAuJournal(entreeDeRefus(p.refus), env.porteurId));
  const seuil = seuilDeLaPetitePriere(p.priant, env.get().catalogue);
  if (de === undefined) ouvrirLeDeDeLEffet(env, { cle: 'priere', spec: DE_CENT, libelle: t('eff.petitePriere.de', { nom: nomDe(p.priant), seuil }), auMJ: true }, { ...e, heroId: p.priant.id });
  else if (de <= seuil) jouerFlowEntier(runFlow(env.get, env.set, e.reward, t('eff.recompenseDePetitePriere')));
}

/** Joue la feuille `e` sur ses cibles de scène, ses ops du monde jouées, aux dés tombés `des` ; le premier dé qui manque (op
 *  du navire, membre du bord, table de l'équipage, durée) s'ouvre au monde dans la grappe `groupe`, et la feuille se rejoue une fois tombé
 *  (`effetDe`). MDG 15 l.145, l.149, l.164 ; #7587 */
function jouerLaFeuille(env: EffectEnv, e: EffectOp, des: ReadonlyMap<string, number> = new Map(), groupe?: string): void {
  const on = cibleJouable(e);
  if (on === 'navire') {
    appliquerAuNavire(env.get, env.set, e, { ...baseDeLaFeuille(env), idNeuf: env.get().forgerUnId, label: e.label ?? env.label },
      { des, porteur: porteurDeLEnv(env), ouvrir: (demande, reste, suite) => ouvrirLeDeDeLEffet(env, demande, reste, suite ? groupe : undefined) },
      coqueEnBataille(env.get(), env.coque === undefined ? undefined : actorIn(env.get(), env.coque)),
    ).forEach((l) => env.get().ecrireAuJournal(l, env.porteurId));
    return;
  }
  const ouvrir = (demande: DemandeDe): void => ouvrirLeDeDeLEffet(env, demande, e, groupe);
  const issue = env.issue === undefined ? {} : { issue: env.issue };
  const catalogue = env.get().catalogue;
  let targets: Combatant[];
  if (on === 'membreAuHasard') {
    const faces = amesDuBord(env.get());
    if (!faces) return;
    const face = faces > 1 ? des.get(CLE_DU_MEMBRE_DU_BORD) : 1;
    if (face === undefined) { ouvrir({ cle: CLE_DU_MEMBRE_DU_BORD, spec: { n: 1, sides: faces }, libelle: t('eff.membreAuHasard.de') }); return; }
    const tire = membreTire(env.get, env.set, face);
    if ('equipage' in tire) {
      const serie = e.ops.find(estOpDAttaquesSubies);
      if (serie) { ouvrirLeNombreDAttaquesSubies(env.set, serie, { poste: tire.poste }); return; }
      const depliees = tablesDepliees(e.ops, { ...issue, catalogue }, des);
      if (depliees.manque) ouvrir(depliees.manque);
      else appliquerALEquipage(env, tire.equipage, e, depliees.ops);
      return;
    }
    targets = [tire.heros];
  } else targets = typeof on === 'object' ? marinsDuRole(env.targets('groupe'), on.role.id) : ciblesDesOperations(env.get(), on, e, e.heroId ?? env.porteurId, env.targets);
  if (!targets.length) {
    if (typeof on === 'object') env.get().ecrireAuJournal(entreeDeSansObjet(dataLabel(e.label ?? env.label, t('eff.titreDeFlux')), { motif: 'roleSansTitulaire', role: on.role.id }), env.porteurId);
    return;
  }
  let manque: DemandeDe | undefined;
  const jours = e.pendantJours === undefined ? undefined : valeurAuxDes(e.pendantJours, targets[0], (spec, rang) => {
    const cle = cleDeDe(rang, 'pendantJours');
    if (!des.has(cle)) manque ??= { cle, spec, libelle: t('op.differe.deDuree'), unite: 'jours' };
    return des.get(cle) ?? 0;
  }, catalogue);
  if (manque) { ouvrir(manque); return; }
  const feuille = jours === undefined ? e : avecSaDuree(env, e, jours);
  jouerSurLesCibles(env, targets, feuille, e.portee);
  const serie = feuille.ops.find(estOpDAttaquesSubies);
  if (serie) ouvrirLeNombreDAttaquesSubies(env.set, serie, { heros: targets[0] });
}

/** Joue la feuille `e` (`on: 'navire'`) d'un Flow de combat ou de Sort, sous son contexte `ctx` et au nom de `porteurId`, comme
 *  celle d'une scène (`jouerLaFeuille`), sur la coque que vise `cible` en bataille (`coqueEnBataille`). MDG 10 l.284 ; HEPG 46 l.137, l.175 */
export function jouerSurLeNavire(get: Get, set: SetFn, e: EffectOp, ctx: OpsCtx, porteurId: string, cible: Combatant | undefined): void {
  jouerLaFeuille(makeEffectEnv(get, set, ctx.issue, nomDeSource(ctx), { heroId: porteurId, ctx: porterOpsCtx(ctx), ...(cible ? { coque: cible.id } : {}) }), e);
  set(touchActors(get()));
}

/** Le contexte d'ops d'une feuille jouée par le marcheur de scène : celui que porte son lot (`EffectEnv.ctx`), sinon le sien ; celle d'une Activité d'interlude en porte le nom et la source. */
const baseDeLaFeuille = (env: EffectEnv): Omit<OpsCtx, 'idNeuf'> =>
  (env.ctx && ctxRepris(env.get, env.set, env.ctx)) ?? ({ issue: env.issue, auteurId: null, ...(env.activite === undefined ? { label: env.label }
    : { label: garanti(activityById(env.activite, env.get().catalogue), env.activite, 'Activité du Flow').label, source: { kind: 'activite', id: env.activite } }), ...(env.objet !== undefined ? { objet: env.objet.uid } : {}) });

/** Les ops de `feuille` sur chaque cible de `cibles` (`applyLeafOps`), dans leur ordre ; celle dont un dé part à la porte se
 *  dit à la résolution de ce dé. #1508 */
function jouerSurLesCibles(env: EffectEnv, cibles: readonly Combatant[], feuille: EffectOp, portee?: EffectOp['portee']): void {
  const base = baseDeLaFeuille(env);
  const lines = cibles.flatMap((c) => {
    const issue = applyLeafOps(env.get, env.set, c, feuille, { idNeuf: env.get().forgerUnId, ...base, ...campAdvantageHooks(env.get), ...crochetDuSol(env.get, env.set) });
    return issue === MAIN_RENDUE ? [] : issue;
  });
  env.set(portee === undefined || env.get().battle ? touchActors(env.get())
    : ecrireActeur(env.get(), cibles.map((c) => c.id), (c) => ({ ...c })));
  lines.forEach((l) => env.get().ecrireAuJournal(l, env.porteurId));
  if (!env.get().battle) ouvrirLesContagions(env.get, env.set, cibles.map((c) => c.id));
}

/** Les `expositions` de l'équipage collectif `equipage` ouvrent chacune sa bande de Contraction. LDB 20 l.25/51 ; MDG 15 l.145 */
function exposerLEquipage(get: Get, set: SetFn, equipage: PorteurABord, expositions: readonly DiseaseExposure[]): void {
  const cat = get().catalogue;
  const { tests, aTirer } = contagionsDues(equipage.porteur, expositions, dayIndex(get().gameTime), cat);
  for (const d of tests) {
    const bande = bandeDeContraction(`${MALADIE_DE_L_EQUIPAGE}-${d.disease}`, MALADIE_DE_L_EQUIPAGE, d.label, { ...d, entry: undefined }, [equipage.contraction(d.disease, d.sujet)], cat);
    openBand(get, set, { ...bande, title: d.label, purpose: 'test' });
  }
  ouvrirLesEpreuves(get, set, equipage.id, aTirer);
}

/** Le `membre` de l'équipage à son `poste` sort de la série d'attaques subies : mort, ou en condition de mort
 *  (`inDeathCondition`) et sa mort alors constatée, il quitte l'effectif et son registre (`perdreUnMembreDuBord`) ; sinon
 *  il revient à l'équipage, qui reçoit ses expositions, et son registre note ce qu'il lui reste de Blessures (`noterLaBlessure`) ; ses
 *  Critiques et ses États ne persistent pas. Rend ses entrées. LDB 18 l.34, l.294 ; LDB 20 l.25/51 ; MDG 15 l.145 */
export function rendreALEquipage(get: Get, set: SetFn, membre: Combatant, poste: PosteDuBord): Applique {
  const cat = get().catalogue;
  if (membre.dead || inDeathCondition(membre, cat)) {
    const a: Applique = [];
    if (!membre.dead) constaterDeces(membre, causeDeLaMortLente(membre), null, a, cat);
    return [...a, ...perdreUnMembreDuBord(get, set, poste)];
  }
  const sortie: Applique = [];
  sortirDeLaRencontre(membre, 'retourABord', null, sortie, cat);
  noterLaBlessure(get, set, poste, membre.wounds.current < membre.wounds.max ? membre.wounds.current : undefined);
  exposerLEquipage(get, set, equipageABord(get, set), membre.diseaseExposure ?? []);
  return sortie;
}

/** Un Round où les membres du bord sans fiche subissent `ops`, au nom de `source`, l'air qui leur manque compris (`suffocationTick`) ; qui était déjà à
 *  0 Blessure en meurt, le registre ne tenant pas son décompte (maison). LDB 18 l.344-346 ; DPG 30 l.117 */
export function eprouverLesSansFiche(get: Get, set: SetFn, ops: readonly GameOp[], source: OpsCtx['source']): Applique {
  const { catalogue: cat, forgerUnId, gameTime } = get();
  const postes = membresSansFiche(get());
  if (!postes.length) return [];
  const rendus = postes.flatMap((poste) => {
    const membre = membreDuBord(poste, forgerUnId('membre-du-bord'), sourceDeLaGraine, cat);
    applyOps(membre, [...ops], { idNeuf: forgerUnId, auteurId: null, source, catalogue: cat, now: gameTime });
    if (blessureDuMembre(poste) === 0) membre.suffocationCountdown = 1;
    suffocationTick(membre, cat);
    return rendreALEquipage(get, set, membre, poste);
  });
  return [entreeDeNarration(t('air.bordSuffoque', { n: postes.length })), ...rendus];
}

/** Le genre de la bande de Contraction de l'équipage collectif (`appliquerALEquipage`). */
const MALADIE_DE_L_EQUIPAGE = 'maladieDeLEquipage';

/** Le refus, dit UNE fois — même phrase à la validation d'une scène et à la levée du marcheur. */
export function messageCibleHorsScene(e: { label?: string; on?: EffectOp['on'] }, on: string): string {
  return `Effet ${e.label ? `« ${e.label} » ` : ''}à « on: ${on} » : ce vocabulaire est celui d'un effet DÉCLENCHÉ `
    + '(cible et lanceur résolus par sa porte, `routeTriggeredTest`), que le marcheur de scène ne connaît pas. '
    + 'Une scène vise `groupe`, `heros` (+ `heroId`), `navire`, `membreAuHasard`, les `participants` (branche d’un Test), un rôle d’équipage (`{ role }`) ou des volontaires (`{ volontaires }`).';
}

/** Les cibles de scène que lit `ContexteDuMonde.heros` sans les rabattre sur le groupe (les participants y sont cuits en héros). */
const CIBLES_DES_HEROS_VISES: readonly string[] = ['groupe', 'heros', 'participants'] satisfies CibleDEffetDeScene[];

/** Le refus d'une op du monde jouée sur les héros visés (`seJoueSurLesHerosVises`) posée sur une autre cible : elle se
 *  jouerait sur tout le groupe. */
function messageOpDesHerosHorsDesHeros(e: { on?: EffectOp['on']; ops: readonly GameOp[] }): string | undefined {
  const ops = e.ops.filter(seJoueSurLesHerosVises).map((o) => o.op);
  const on = genreDeCible(e.on) ?? 'groupe';
  return ops.length && !CIBLES_DES_HEROS_VISES.includes(on)
    ? t('eff.opDesHerosHorsDesHeros', { on, ops: ops.join(', ') })
    : undefined;
}

/** MyEdO/game#5251 */
function operationImmediatePourUnMembre(o: GameOp): boolean {
  switch (o.op) {
    case 'money': return typeof o.montant.brass === 'number';
    case 'giveTrapping': return (o.count === undefined || typeof o.count === 'number') && o.perSL === undefined && !o.price;
    case 'heal': return typeof o.amount === 'number' && o.perSL === undefined;
    case 'cureCriticalWound': return o.countPerSL === undefined;
    case 'removeCondition': return true;
    case 'gainResource': return o.perSL === undefined && !o.temporary && !o.finDeRencontre;
    default: return false;
  }
}

/** Le refus d'une opération posée sur une cible qu'elle ne vise pas. */
export function messageOpHorsDeSaCible(e: Omit<EffectOp, 'type' | 'ops'> & { ops: readonly GameOp[] }): string | undefined {
  if (e.portee === 'compagnie' && (e.pendantJours !== undefined || e.untilTime !== undefined || !e.ops.every(operationImmediatePourUnMembre)
    || (e.on !== undefined && e.on !== 'groupe' && e.on !== 'heros'))) return t('eff.porteeCompagnieImmediate');
  return messageOpDesHerosHorsDesHeros(e);
}

/** Le Test `spec` tire-t-il une Réaction au Statut. LDB 08 l.40-46 */
export const reactionAuStatutActive = (spec: Pick<FlowTest, 'skill' | 'vsStatus'>, cat: Catalogue): boolean =>
  seMesureAuStatut(spec, cat) && regleActive('social-reaction-au-statut', cat) === true;

/** Les lignes que l'écart des Statuts pose au Test `test` de `acteur`, qui se tient en `ou`, sous la Réaction `reaction`.
 *  LDB 08 l.57-83 ; LDB 10 l.570 ; CRB 028 l.78-82 */
export const lignesDuStatut = (s: Pick<EtatDeJeu, 'worldMap' | 'battle'>, ou: Parameters<typeof regionsDe>[1], acteur: Combatant,
  test: Omit<Parameters<typeof modificateursDeStatut>[1], 'roundDeCombat'>, cat: Catalogue): ModificateursDuTest =>
  modificateursDeStatut(acteur, { ...test, roundDeCombat: !!s.battle }, cat, identitesDEmprunt(acteur, regionsDe(s.worldMap, ou), cat));

/** Une voie d'un Test de flux : le sujet complet de son jet, et sa Difficulté propre s'il en a une. */
type VoieDeFlux = SujetDuJet & Pick<FlowTest, 'difficulty'>;

/** Les voies du Test `test` : sa Compétence ou sa Caractéristique, puis chacune de ses voies au choix (`ou`), le Savoir
 *  du lieu (`duTrajet`) déplié en un Savoir par spécialisation `savoirs` du trajet (`TrajetEnLecture.savoirs`), chacune
 *  le sujet complet de son jet, à sa Difficulté quand elle en déclare une. EDOC 08 l.27, l.163 ; CRB 040 l.5 ; Lustria 83 l.117 */
export function voiesDuTestDeFlux(test: Pick<FlowTest, 'skill' | 'characteristic' | 'ou'>, savoirs: readonly string[]): VoieDeFlux[] {
  return [{ skill: test.skill, characteristic: test.characteristic }, ...(test.ou ?? []).flatMap(({ duTrajet, skill, characteristic, difficulty }) => (duTrajet
    ? savoirs.map((savoir) => ({ skill: { id: garanti(skill, 'duTrajet', 'Compétence de la voie du trajet').id, spec: savoir }, characteristic: undefined }))
    : [{ skill, characteristic }]).map((voie) => (difficulty ? { ...voie, difficulty } : voie)))];
}

/** Les lignes du Test à la vue des cases `regarde` pour `acteur`, qui les regarde de sa case (`caseDuRegard`) : aucune
 *  case éclairée pour lui (`eclairagePourLePorteur`), la cible est dans le noir, à la rangée en vigueur. CRB 024 l.31 ; LSS 38 l.43 */
function lignesDuRegard(s: EtatDeJeu, regarde: readonly Pt[], acteur: Combatant, cat: Catalogue): LigneDeModificateur[] {
  const depuis = caseDuRegard(s, acteur);
  if (!depuis || regarde.some((c) => eclairagePourLePorteur(s, acteur, depuis, c, cat) !== 'noir')) return [];
  return (['obscurite', 'regard-dans-le-noir'] as const).flatMap((cle) => ligneDeRegle('cible-dissimulee', cle, undefined, cat) ?? []);
}

function preparerLeTestDeScene(
  s: EtatDeJeu & Partial<CatalogueDeLaPartie>, spec: FlowTest, cc: ConditionCtx, parmi: readonly string[] | undefined, cat: Catalogue,
  options?: { impose: Combatant | undefined; reaction: IssueDeReaction | undefined; groupe: readonly Combatant[] | undefined; dresses: readonly string[] },
) {
  const groupe = options?.groupe ?? groupeEnJeu(s);
  const imposed = options?.impose;
  if (imposed?.dead) return undefined;
  const groupes = isSocialTest(spec, cat) && spec.vsGroups?.length ? spec.vsGroups : undefined;
  const duStatut = (acteur: Combatant) => lignesDuStatut(s, ouSeTient(s), acteur, { ...spec, monde: cc.monde, reaction: options?.reaction }, cat);
  // LDB 21 ; LDB 08 ; CRB 041 l.17 ; CRB 115 l.15
  const interlocuteur = groupes && sourceInterlocuteur(groupes);
  const parle = entiteInterlocutrice(s);
  const adversaire = parle && ficheDuPnjDeScene(s, parle.id, accueilDuGroupe(s));
  const sociauxPsy = (acteur: Combatant) => (interlocuteur ? modificateursSociauxPsy(acteur, interlocuteur, cat) : { mods: [], modsDR: [], sources: [] });
  const lignesPsy = (acteur: Combatant) => sociauxPsy(acteur).mods;
  const lignesSociales = (acteur: Combatant): ModLine[] => [...lignesPsy(acteur), ...duStatut(acteur).mods];
  // LDB 21 l.39 ; CRB 041 l.37
  const hais = haisDeLInterlocuteur(s);
  const interdit = (c: Combatant): boolean => hais.has(c.id) || (!!interlocuteur && testSocialInterdit(c, interlocuteur, cat));
  const admis = (c: Combatant): boolean => (!parmi || parmi.includes(c.id)) && !interdit(c);
  if (imposed && !admis(imposed)) return undefined;
  // Sous `parmi` (la `gate` jugée par héros) comme sous un sujet imposé, la décision se lit sur chaque testeur, seul.
  // MDG 15 l.157 ; LDB 23 l.197
  const parTesteur = !!parmi || !!imposed;
  const decisionDe = (acteur: Combatant, voie: FlowTest = spec) => resoudreFlowTest(voie, parTesteur
    ? { cc: ccDuTesteur(cc, acteur, cat), ...(imposed ? { sujet: imposed } : {}), groupe, catalogue: cat }
    : { cc, groupe, catalogue: cat });
  if (!parTesteur && !resoudreFlowTest(spec, { cc, groupe, catalogue: cat }).joue) return undefined;
  const membres = groupe.filter(admis);
  const acteurDe = (id: string): Combatant => garanti(imposed?.id === id ? imposed : membres.find((c) => c.id === id), id, 'candidat du Test de scène');
  // EDOC 08 l.27, l.163
  const voies = voiesDuTestDeFlux(spec, cc.monde?.trajet?.savoirs ?? []).map((sujet) => {
    const test = { ...spec, ...sujet, monde: cc.monde, adversaire };
    return { test, difficulty: (acteur: Combatant) => decisionDe(acteur, test).difficulty };
  });
  const { regarde } = spec;
  const entite = isSocialTest(spec, cat) ? entiteInterlocutrice(s) : undefined;
  const pnj = entite && ficheDuPnjDeScene(s, entite.id, accueilDuGroupe(s));
  const duRegard = (acteur: Combatant) => (regarde ? lignesDuRegard(s, regarde, acteur, cat) : []);
  const jeu = candidatsDuTest({
    membres,
    ...(imposed ? { impose: imposed } : {}),
    // LDB 12 l.187-197
    soutiens: (jeteur, sujet) => soutiensPossibles(s, jeteur, sujet, groupe),
    eligible: (aidant, jeteur, sujet) => (adjacentAuMeneur(s, jeteur, sujet, cat)?.(aidant) ?? true) && !interdit(aidant),
    dresses: options?.dresses,
    ...(spec.noSupport ? { sansSoutien: true } : {}),
    dansLaValeur: (acteur) => [...lignesSociales(acteur), ...duRegard(acteur).filter((l) => 'value' in l)],
  }, voies, {
    difficulty: (acteur) => decisionDe(acteur).difficulty,
    sources: (acteur: Combatant) => [...duRegard(acteur).filter((l) => 'sens' in l), ...sociauxPsy(acteur).sources, ...duStatut(acteur).sources],
    surLeDR: (acteur: Combatant) => [...duRegard(acteur).filter(estLigneDeDR), ...sociauxPsy(acteur).modsDR, ...duStatut(acteur).modsDR, ...lignesDuJeteur(spec, acteur, ccDuTesteur(cc, acteur, cat), cat, s.battle).surLeDR],
    sense: spec.sense, modificateurs: spec.modificateurs, contexte: spec.contexte, menace: spec.menace, vsGroups: spec.vsGroups, ...(pnj ? { vsCulte: culteDe(pnj, cat) } : {}), vsStatus: spec.vsStatus, etat: spec.etat, autrePartie: spec.autrePartie, adversaire, monde: cc.monde, pont: activeSeaPrecipitation(() => s), temps: (acteur: Combatant) => tempsSubiPar(s, acteur.id), // MDG 13 l.185 ; EDOC 08 l.82
    whenHolds: conditionsTenues(s),
  }, cat);
  if (!jeu) return undefined;
  const proposeDecision = decisionDe(jeu.acteur);
  if (!proposeDecision.joue) return undefined;
  // L'allègement se NOMME : la difficulté affichée porte ce qui l'a permise (compétence ou talent).
  const cause = proposeDecision.allegePar;
  const easedBy = cause ? ('skill' in cause ? refLabel('skills', cause.skill, undefined, cat) : refLabel('talents', { id: cause.talent }, undefined, cat)) : undefined;
  const habiller = <C extends { id: string }>(c: C): C => {
    const acteur = acteurDe(c.id);
    const psychMod = lignesPsy(acteur).reduce((total, ligne) => total + ligne.value, 0);
    const psychLabel = interlocuteur && socialPsychLabel(acteur, interlocuteur, cat);
    // Objet catalogué → match par `trappingId` STABLE (id, jamais le libellé).
    const tool = spec.tool ? acteur.items?.find((i) => i.trappingId === spec.tool && !i.destroyed) : undefined;
    return {
      ...c,
      ...(psychMod ? { psychMod } : {}),
      ...(groupes && psychLabel ? { psychDetail: t('eff.psychologieSocialeEnvers', { mods: psychLabel, groupes: groupesLabel(groupes, cat) }) } : {}),
      ...(tool ? { itemUid: tool.uid } : {}),
    };
  };
  const voie = jeu.voies && jeu.voie !== undefined
    ? { voie: jeu.voie, voies: Object.fromEntries(Object.entries(jeu.voies).map(([cle, v]) => [cle, { ...v, candidats: v.candidats.map(habiller) }])) }
    : {};
  return { candidats: jeu.candidats.map(habiller), ...voie, propose: habiller(jeu.propose), easedBy };
}

/** La ligne du jet que composent les `participants` (`composerLeJet`), le seuil qu'il annoncera (`seuilDuJet`) et la
 *  probabilité (0 à 1) de réussite de son d100 naturel. `undefined` si aucune ligne certaine ne peut être préparée pour ces participants. LDB 12 l.187-200 */
export function previsualiserLeTest(
  s: EtatDeJeu & Partial<CatalogueDeLaPartie>, participants: readonly string[], noeud: { test: FlowTest },
): { ligne: Pick<LigneMontee, 'target' | 'clamped' | 'sources' | 'base' | 'mods'> & { difficulty: Difficulty }; seuil: number; chances: number; teste: TestDesigne } | undefined {
  const { test } = noeud;
  const cat = catalogueDu(s);
  if (test.crewTestType || reactionAuStatutActive(test, cat)) return undefined;
  const cc = conditionCtxDe(s);
  const candidats = preparerLeTestDeScene(s, test, cc, testeursAdmis(s.party, test, cc, cat), cat);
  if (!candidats) return undefined;
  const candidat = composerLeJet(candidats.candidats, participants, (id) => groupeEnJeu(s).find((c) => c.id === id));
  if ('refus' in candidat) return undefined;
  const { base, mods, difficulty, teste } = candidat;
  if (!teste) return undefined;
  const ligne = { ...cibleMesuree(candidat), base, mods, difficulty };
  const jet = { porteur: candidat.id, teste, ...contexteDuJet(test) };
  return { ligne, seuil: seuilDuJet(s, jet, cibleDe(ligne)), chances: chancesDuJet(s, jet, cibleDe(ligne)), teste };
}

/** L'étape d'un dé social (`ouvrirLeTestDuFlow`). */
const DE_DU_TEST_SOCIAL = 'deDuTestSocial';

/** Les dés de table qu'un Test social fait tomber avant lui, par leur total : la Réaction au Statut et le Capricieux de
 *  l'interlocuteur. LDB 08 l.38-46 ; MSRC 15 l.160-170 */
export type DesDuTestSocial = { reaction?: number; capricieux?: number };

/** Le Test social qu'attend son dé `cle` (`CascadeStepMeta.testSocial`). */
export type TestSocialEnAttente = { test: FlowTest; actorId?: string; parmi?: string[]; des: DesDuTestSocial; cle: keyof DesDuTestSocial };

/** Les dés sociaux que le Test `spec` demande. LDB 08 l.38-46 ; MSRC 15 l.160-170 */
const desDuTestSocial = (spec: FlowTest, cat: Catalogue): { [Cle in keyof DesDuTestSocial]?: DiceSpec } => ({
  ...(reactionAuStatutActive(spec, cat) ? { reaction: deDeReactionAuStatut(cat) } : {}),
  ...(isSocialTest(spec, cat) && spec.vsCapricieux ? { capricieux: deDuCapricieux(cat) } : {}),
});

/** La préparation (`preparerLeTestDeScene`) du Test que porte le Flow de `porteur`, jeté par `impose` ou l'un de `parmi`. */
function preparerLeTestDuPorteur(
  s: Jeu, spec: FlowTest, cc: ConditionCtx, { parmi, porteur }: { parmi?: readonly string[]; porteur?: PorteurDuFlow } = {}, cat: Catalogue,
  { impose, reaction }: { impose: Combatant | undefined; reaction?: IssueDeReaction },
) {
  const { heroId, activiteDuTest } = porteur ?? {};
  const activite = activiteDuTest && activityById(activiteDuTest.id, cat);
  const dresses = activite && chasseAvecDesBetes(activite, activiteDuTest.gibier, cat)
    ? betesDeChasse(s, porteurDuFlow(s, heroId) ?? 'groupe').map((b) => b.id) : [];
  return preparerLeTestDeScene(s, spec, cc, parmi, cat, { impose, reaction, groupe: effectifDuFlow(s, heroId), dresses });
}

/** Ouvre le Test du nœud `node` d'un Flow, jeté par `qui`, sous le contexte `cc` ; ses dés sociaux qui manquent à `des`
 *  tombent d'abord au monde, un par étape (`desDuTestSocial`). `false` : personne ne peut le tenter. LDB 08 l.38-46 ;
 *  MSRC 15 l.160-170 */
function ouvrirLeTestDuFlow(
  get: Get, set: SetFn, node: Extract<Flow, { kind: 'test' }>, cc: ConditionCtx, qui: { actorId?: string; parmi?: string[] }, label: string,
  porteur: PorteurDuFlow | undefined, des: DesDuTestSocial = {},
): boolean {
  const { catalogue } = get();
  const manque = Object.entries(desDuTestSocial(node.test, catalogue)).find(([cle]) => !(cle in des));
  if (!manque) return openSkillTest(get, set, node.test, cc, node.reussite, node.echec, { ...qui, ...(porteur !== undefined ? { porteur } : {}), des });
  const impose = qui.actorId ? porteurParId(get(), qui.actorId) : undefined;
  if ((qui.actorId && !impose) || !preparerLeTestDuPorteur(get(), node.test, cc, { ...qui, porteur }, catalogue, { impose })) return false;
  const [cle, spec] = manque as [keyof DesDuTestSocial, DiceSpec];
  const de = dieStep({
    id: idDansLaSequence(get, DE_DU_TEST_SOCIAL, 'test'), kind: DE_DU_TEST_SOCIAL, worldOwner: true, icon: 'navigation/des',
    label: t(cle === 'reaction' ? 'step.reactionAuStatut' : 'step.capricieux'), spec,
    stake: stakeRef('flux', cle === 'reaction' ? 'reaction-de-l-interlocuteur' : 'capricieux', undefined, catalogue),
    meta: { ...metaDeBranche(node, label, porteur), testSocial: { test: structuredClone(node.test), ...qui, des, cle } }, // #2097
  });
  if (!de) return false;
  jouerLaSequence(get, set, { title: label, icon: 'navigation/des', purpose: 'test', steps: [de] });
  return true;
}

/** Joue le Test SECRET `spec` (`FlowTest.secret`) du candidat que proposerait sa fenêtre (`preparerLeTestDeScene`) : sa
 *  ligne « jet caché » au journal, et s'il est réussi ; `undefined` si personne ne le tente. LDB 23 l.118 ; CRB 048 l.90 */
function jouerLeTestSecret(get: Get, spec: FlowTest, cc: ConditionCtx, qui: { actorId?: string; parmi?: readonly string[]; porteur?: PorteurDuFlow }): Verdict | undefined {
  const s = get();
  const impose = qui.actorId === undefined ? undefined : porteurParId(s, qui.actorId);
  const preparation = preparerLeTestDeScene(s, spec, cc, qui.parmi, s.catalogue, { impose, reaction: undefined, groupe: effectifDuFlow(s, qui.porteur?.heroId), dresses: [] });
  if (!preparation) return undefined;
  const { propose } = preparation;
  const teste = garanti(propose.teste, propose.id, 'ce que teste le Test secret');
  s.ecrireAuJournal(entreeDuJetCache(nomDe(garanti(porteurParId(s, propose.id), propose.id, 'jeteur du Test secret')), teste));
  return tirerEnSecret({ porteur: propose.id, teste, ...contexteDuJet(spec) }, cibleDe(propose), spec.requireSL ?? 0, s.catalogue);
}

/** Ouvre la modale d'un Test de compétence — SOURCE UNIQUE (le nœud Flow `test` ET `Effect.test` y
 *  passent), jeté et soutenu par le groupe du Flow de son `porteur` (`effectifDuFlow`). `onSuccess`/`onFailure` = branches (Flows) ; `after` = continuation reprise APRÈS la
 *  branche (suite d'un `sequence`). Choix du meilleur PJ effectif (malus social compris), candidats,
 *  `easierIf`, outil. Retourne false si aucun héros vivant ne peut tenter (le flux continue sans Test). */
export function openSkillTest(
  get: Get, set: SetFn, spec: FlowTest, cc: ConditionCtx, onSuccess: Flow, onFailure: Flow,
  opts?: {
    actorId?: string;
    issueTue?: boolean;
    /** Action de combat « Cumuler l'Avantage » (LDB 09 l.305-308) : l'octroi porté par le pending et
     *  appliqué par `jetValider('test')` — la couture reste la même, seule la conséquence est déclarée ici. */
    combatAdvantage?: { combatantId: string; cap: number };
    escalade?: PendingTest['escalade'];
    /** Test initié en COMBAT : annulable pré-jet (l'Action n'est pas encore dépensée). */
    cancellable?: boolean;
    /** Test SUBI : le vocabulaire de sa branche (`PendingTest.subi`) — posé par `routeTriggeredTest`. */
    subi?: PendingTest['subi'];
    /** Les seuls héros qui peuvent jeter le Test (`FlowTest.gate`) ; le meilleur d'entre eux est proposé. */
    parmi?: readonly string[];
    /** Le héros qui porte le Flow du Test (`runFlow`) et sa rangée : ses branches se jouent portées par lui. */
    porteur?: PorteurDuFlow;
    /** Les dés sociaux du Test, tombés à la porte avant lui (`ouvrirLeTestDuFlow`). */
    des?: DesDuTestSocial;
  },
): boolean {
  const cat = get().catalogue;
  const attendus = desDuTestSocial(spec, cat);
  const [reactionTiree, capricieuxTire] = (['reaction', 'capricieux'] as const).map((cle) => (attendus[cle] ? garanti(opts?.des?.[cle], cle, 'dé social du Test') : undefined));
  const reaction = reactionTiree === undefined ? undefined : reactionAuStatutDe(reactionTiree, cat);
  const capDR = capricieuxTire === undefined ? 0 : drDuCapricieux(capricieuxTire, cat);
  const impose = opts?.actorId ? porteurParId(get(), opts.actorId) : undefined;
  if (opts?.actorId && !impose) return false;
  const preparation = preparerLeTestDuPorteur(get(), spec, cc, opts, cat, { impose, reaction });
  if (!preparation) return false;
  const { candidats, voie, voies, propose: def, easedBy } = preparation;
  // L'interlocuteur d'un dialogue déclare sur sa fiche ce qu'il est (amateur d'art, de théâtre) : ACE 12 l.60-62.
  const parle = get().dialogue?.speakerId;
  const contrepartie = parle ? get().scene?.entities.find((e) => e.id === parle)?.amateur : undefined;
  // Compétence/Caractéristique RÉELLE (cadre de jet) ≠ intitulé de situation (titre). Char → libellé long.
  const skill = def.teste ? libelleDuTeste(def.teste, cat) : testSkillLabel(spec, cat);
  // Le titre nomme le Test entier, toutes ses voies ; la ligne de jet, la voie jetée. EDOC 08 l.27
  const label = spec.label || testSkillLabel(spec, cat) || 'Test';
  set({
    pendingTest: {
      actorId: def.id, label, skill, skillValue: def.value, difficulty: def.difficulty,
      sujet: sujetDeLaVoie(def.teste, { skill: spec.skill && structuredClone(spec.skill), characteristic: spec.characteristic }), // #2097 ; réf structurée pour `niveauxAuDR` (LDB 10)
      requireSL: spec.requireSL ?? 0, ...cibleMesuree(def), base: def.base, mods: def.mods, ...(def.modsDR ? { modsDR: def.modsDR } : {}), psychMod: def.psychMod, psychDetail: def.psychDetail,
      itemUid: def.itemUid, roll: null, ...ISSUE_AVANT_LE_JET,
      support: def.support, easedBy,
      capriciousRoll: capricieuxTire, capriciousDR: capDR || undefined,
      ...contexteDuJet({ contexte: contrepartie ?? spec.contexte, menace: spec.menace, vsGroups: spec.vsGroups, vsStatus: spec.vsStatus, etat: spec.etat, autrePartie: spec.autrePartie ?? entiteInterlocutrice(get())?.id }),
      ...structuredClone({ onSuccess, onFailure }), // #2097
      ...(opts?.issueTue ? { issueTue: true } : {}),
      ...(opts?.combatAdvantage ? { combatAdvantage: opts.combatAdvantage } : {}),
      ...(opts?.escalade ? { escalade: structuredClone(opts.escalade) } : {}),
      ...(opts?.cancellable ? { cancellable: true } : {}),
      ...(opts?.subi ? { subi: opts.subi } : {}),
      ...(opts?.porteur !== undefined ? { porteur: opts.porteur } : {}),
    },
  });
  // « Une situation = une modale » : le Test EST une cascade à une étape `jet:'test'`, rendue par
  // `CascadeModal` (via `useTestJetProps`). `pendingTest` coexiste comme porteur de données (comme
  // `pendingAttack` pour l'attaque) ; `jetValider('test')` ferme les deux. Pas d'applier : la conséquence
  // (branche onSuccess/onFailure + continuation) est lancée par `jetValider('test')`.
  // ENJEU (#1117) : `FlowTest.stake` DESCEND sur l'étape qui lance — c'est elle que `CascadeModal` lit.
  // Second transporteur du champ, à parité avec les deux fabriques de `combat/triggeredTest.ts` : sans
  // lui, tout Flow joué par `runFlow` (Escalade, Saut, Récolte…) porterait un enjeu que rien n'affiche.
  const jet = hostStep(get, {
    id: idDansLaSequence(get, 'test-jet', 'test'), kind: 'jetDeTestDeScene', jet: 'test', actorId: def.id,
    meta: { differeLaSuite: true }, ...(spec.stake ? { stake: spec.stake } : {}), candidats, voie, voies,
  });
  if (!jet) return false; // le mint ne refuse QUE si `pendingTest` manque — rien à défaire, il vient d'être posé
  openSequence(get, set, { title: label, icon: 'navigation/des', purpose: 'test', steps: [jet] });
  return true;
}

/**
 * OUVRE une décision (Test, choix, question) puis MESURE (#2689) : si un porteur tient la main — la décision, ou ce que
 * sa résolution immédiate (pilote automatique) a ouvert —, `reste` lui est confié et la fonction rend `true` ; sinon
 * rien ne tient la main et l'appelant continue par `reste`. La mesure, et non « ai-je ouvert ? », dit qui tient.
 */
export function ouvrirEtConfier(get: Get, set: SetFn, ouvre: () => void, reste: Flow, label?: string, porteur?: PorteurDuFlow, issue?: IssueDeTest): boolean {
  const avant = comptePorteursDeSuite(get());
  ouvre();
  if (comptePorteursDeSuite(get()) <= avant) return false;
  if (reste.kind !== 'sequence' || reste.etapes.length) {
    confierLaSuite(set, [{ verbe: 'reprendreFlow', flow: reste, ...(label !== undefined ? { label } : {}), ...(issue !== undefined ? { issue } : {}), ...(porteur !== undefined ? { porteur } : {}) }]);
  }
  return true;
}

/** Le contexte des Conditions et des Tests d'un Flow : son porteur jugé seul (`ccDuTesteur`), sa bourse, ses objets, ses
 *  compétences, sous le contexte et les drapeaux de la compagnie de sa place (`conditionCtxDe`) ; porté pour sa compagnie
 *  (`pourSaCompagnie`), jugé sur elle. MyEdO/game#7012 ; MyEdO/game#7105 */
function ccDuPorteurDuFlow(get: Get, porteur: PorteurDuFlow | undefined): ConditionCtx {
  const s = get();
  const place = porteur !== undefined ? placeDuHeros(s, porteur.heroId) : undefined;
  const cc = !place ? condCtx(get) : porteur?.pourSaCompagnie ? conditionCtxDe(s, compagnieDeLaPlace(s, place)) : ccDuHeros(s, place);
  const rune = porteur?.ouvrage === undefined ? undefined : membreParId(s, porteur.heroId)?.ouvrages?.find((o) => o.uid === porteur.ouvrage)?.rune;
  return rune ? { ...cc, ouvrage: rune } : cc;
}

/**
 * Exécute un Flow (logique authorée : séquence/branches/Test) — SOURCE UNIQUE. `effet` accumule les
 * Effets et les applique en lot (butin attribuable via `applyEffectsLoot`) ; `si` vide d'abord le lot
 * (la condition lit l'état VIVANT — flags/horloge — donc après les Effets émis) puis branche ; `test`,
 * `choix` et les volontaires vident le lot puis OUVRENT leur décision, dont l'étape joue la branche.
 * Pas de boucle → terminaison garantie.
 *
 * Rend `MAIN_RENDUE` (#1508, #2689) quand l'application a rendu la main (dé à la porte, geste joueur, décision
 * ouverte) : la pile RESTANTE a été confiée au porteur, et l'appelant n'a plus rien à jouer. CHAQUE vidange du lot
 * est un point d'application, donc chacune consulte le signal — le `si` et le `test` compris, dont le NŒUD COURANT
 * reste à consommer et repart en tête de la continuation (il branchera quand le porteur sera clos, sur
 * l'état que sa conséquence aura produit).
 */
export function runFlow(get: Get, set: SetFn, flow: Flow, label: string = t('eff.titreDeFlux'), porteur?: PorteurDuFlow, issue?: IssueDeTest): SignalDeSuite {
  const batch: Effect[] = [];
  const flush = (): SignalDeSuite => {
    return batch.length ? applyEffectsLoot(get, set, batch.splice(0), label, issue, porteur) : undefined;
  };
  const suiteDuTest = { ...(porteur !== undefined ? { porteur } : {}), ...(issue !== undefined ? { issue } : {}) };
  const confier = (flow: Flow): ArretDeFlow<SignalDeSuite> => {
    confierLaSuite(set, [{ verbe: 'reprendreFlow', flow, label, ...suiteDuTest }]);
    return { arret: MAIN_RENDUE };
  };
  /** Le lot vient de rendre la main : `node` (non consommé) et le reste de la pile deviennent la suite du porteur. */
  const vidange = (node: Flow, reste: ResteDuFlow<Effect>): ArretDeFlow<SignalDeSuite> | undefined =>
    (flush() ? confier({ kind: 'sequence', etapes: [node, ...reste().etapes] }) : undefined);
  /** `sinon` : la pile quand la décision n'a pas été ouverte (rien à décider), `after` quand elle s'est résolue aussitôt. */
  const ouvrir = (ouvre: () => boolean, after: Flow, sinon: Flow): ArretDeFlow<SignalDeSuite> | Flow => {
    let ouverte = false;
    if (ouvrirEtConfier(get, set, () => { ouverte = ouvre(); }, after, label, porteur, issue)) return { arret: MAIN_RENDUE };
    return ouverte ? after : sinon;
  };
  const ccDuFlow = (): ConditionCtx => ccDuPorteurDuFlow(get, porteur);
  // L'issue du Test dont ce Flow est la branche se lit aux Conditions (`slThreshold`, `maladresse`).
  const conditions = (): ConditionCtx => ({ ...ccDuFlow(), ...(issue !== undefined ? { issue } : {}) });
  // Un `si` de tête se branche avant de lier : seules se tirent les valeurs de la branche tenue.
  let tenu = flow;
  while (tenu.kind === 'si') tenu = (evalCondition(tenu.condition, conditions(), get().catalogue) ? tenu.alors : tenu.sinon) ?? EMPTY_FLOW;
  const lie = lierLaSuite(get, set, { verbe: 'reprendreFlow', flow: structuredClone(tenu), label, ...suiteDuTest }); // #2097
  if (lie === MAIN_RENDUE) return MAIN_RENDUE;
  /** `heros` a-t-il la Compétence d'une voie du Test, ou en est-il une sans Compétence ? LDB 09 l.30 ; CRB 020 l.17 */
  const saitTenter = (heros: Combatant, test: FlowTest, cc: ConditionCtx): boolean =>
    voiesDuTestDeFlux(test, cc.monde?.trajet?.savoirs ?? []).some((v) => !v.skill || possesses(heros, v.skill, get().catalogue));
  /** Le groupe du Flow (`EffectEnv.targets`) : celui de la compagnie de son porteur. MyEdO/game#7105 */
  const groupeDuFlow = () => makeEffectEnv(get, set, issue, label, porteur).targets('groupe');
  return executerFlow<Effect, SignalDeSuite>(lie.flow, {
    conditions,
    avantDecision: vidange,
    feuille: (node, reste) => {
      // Les VOLONTAIRES décident avant la feuille : même patron que le `choix` ci-dessous.
      const volontaires = node.effet.type === 'ops' && typeof node.effet.on === 'object' && 'volontaires' in node.effet.on ? node.effet.on.volontaires : undefined;
      if (volontaires !== undefined) {
        const differe = vidange(node, reste);
        if (differe) return differe;
        const after = reste();
        return ouvrir(() => demanderLesVolontaires(get, set, groupeDuFlow(), volontaires, {
          ...(porteur !== undefined ? { flowPorteur: porteur } : {}),
        }, ouiOuNon({ kind: 'effet', effet: node.effet }), label, undefined, issue), after, after);
      }
      batch.push(node.effet);
      return undefined;
    },
    test: (node, reste) => {
      const after = reste();
      if (node.test.crewTestType) {
        return ouvrir(() => {
          // Aucun marin apte à bord : aucun DR au total, échec. MDG 14 l.13
          if (!ouvrirLeTestDEquipage(get, set, node, label, porteur)) jouerLaBranche(get, set, metaDeBranche(node, label, porteur), issueDeTest(ECHEC_SANS_JET, { requis: 0 }, get().catalogue));
          return true;
        }, after, after);
      }
      // Personne ne peut tenter : on reprend directement la continuation, comme le Test simple.
      if (node.test.interlocuteur) return ouvrir(() => ouvrirLeTestDeLInterlocuteur(get, set, node, label, ccDuFlow(), groupeDuFlow(), porteur), after, after);
      if (node.test.chacun) {
        const hais = haisDeLInterlocuteur(get());
        const groupe = groupeDuFlow().filter((h) => !hais.has(h.id));
        const cc = ccDuFlow();
        const capables = node.test.chacun === 'unSuffit' ? groupe.filter((h) => saitTenter(h, node.test, cc)) : groupe;
        // LDB 09 l.30 ; CRB 020 l.17
        if (groupe.length && !capables.length) return { kind: 'sequence', etapes: [node.echec, after] };
        return ouvrir(() => ouvrirLeTestDeChacun(get, set, node, label, cc, capables, porteur), after, after);
      }
      // Test non joué ou personne ne peut tenter → on reprend directement la continuation. La `gate` et le `testeur`
      // d'un Flow porté se jugent sur son porteur seul, ou sur chaque membre de la compagnie pour qui il le porte.
      const cc = ccDuFlow();
      if (node.test.opposed) return ouvrir(() => ouvrirLeTestOppose(get, set, node, label, cc, porteur), after, after);
      const seul = porteur?.pourSaCompagnie ? undefined : porteur?.heroId;
      const porteurEnJeu = seul !== undefined ? membreParId(get(), seul) : undefined;
      const parmi = testeursAdmis(porteur === undefined ? get().party : seul === undefined ? groupeDuFlow() : porteurEnJeu ? [porteurEnJeu] : [], node.test, cc, get().catalogue);
      if (seul !== undefined && parmi && !parmi.includes(seul)) return after;
      // LDB 09 l.30 ; CRB 020 l.17
      if (porteurEnJeu && !saitTenter(porteurEnJeu, node.test, cc)) {
        if (node.test.secret) get().ecrireAuJournal(entreeDuJetCache(nomDe(porteurEnJeu), designeGaranti(node.test, porteurEnJeu.id)));
        return { kind: 'sequence', etapes: [node.echec, after] };
      }
      const teneurs = porteurEnJeu ? [porteurEnJeu] : (porteur === undefined ? get().party : groupeDuFlow()).filter((h) => !h.dead && (!parmi || parmi.includes(h.id)));
      const dispense = dispenseDuFlow(get(), teneurs, node.test, cc);
      if (dispense) {
        get().ecrireAuJournal([dispense]);
        return { kind: 'sequence', etapes: [node.reussite, after] };
      }
      const qui = seul !== undefined ? { actorId: seul } : parmi ? { parmi } : {};
      if (node.test.secret) {
        const reussi = jouerLeTestSecret(get, node.test, cc, { ...qui, ...(porteur !== undefined ? { porteur } : {}) });
        return reussi === undefined ? after : { kind: 'sequence', etapes: [reussi ? node.reussite : node.echec, after] };
      }
      return ouvrir(() => ouvrirLeTestDuFlow(get, set, node, cc, qui, label, porteur), after, after);
    },
    choix: (node, reste) => {
      const after = reste();
      return ouvrir(() => ouvrirLeChoixDuFlow(get, set, node, label, conditions(), porteur, issue), after, { kind: 'sequence', etapes: [optionDOffice(node.options).flow ?? EMPTY_FLOW, after] });
    },
    repartition: repartitionHorsDuLancer,
    // Vidange FINALE : la pile est vide, il n'y a plus de suite à confier — le signal est rendu tel quel
    // à l'appelant, à qui de décider (c'est lui qui sait s'il enchaîne quelque chose).
    fin: flush,
  }, get().catalogue);
}

/** Ce que fait une branche de choix, en prose joueur : la conséquence chiffrée (valeurs liées déjà tirées) se
 *  lit avant de trancher. MDG 15 l.246 */
export const detailDeBranche = (f: Flow | undefined, cat: Catalogue): { detail?: string } => {
  const detail = f ? humanizeFlowSentence(f, [], cat) : '';
  return detail ? { detail } : {};
};

/** Ce qui empêche `decideur` de payer la branche `f`, `null` s'il le peut : un bien de prix (`objetPerdu`, hors ce qu'un peuple réclame et l'objet désigné) qu'il n'a pas
 *  (`objetsAPrix`), un allié (`alliePerdu`) quand il n'en a pas parmi les `allies`, plus de points d'une réserve (`gainResource` négatif) qu'il n'en a (`valeurDeLaReserve`), ou tout son
 *  maximum de Blessures (`attrMod` négatif au total). `fois` : payée autant de fois. Un choix se paie dès que ses
 *  options, mélangées, se paient `fois` fois. Lustria 83 l.116-117 ; VDM 02 l.507, l.513, l.612 */
export function refusDeLaBranche(f: Flow | undefined, decideur: Combatant, allies: readonly Combatant[], cat: Catalogue, fois = 1): RaisonDuRefus | null {
  if (f?.kind === 'sequence') return f.etapes.map((s) => refusDeLaBranche(s, decideur, allies, cat, fois)).find((r) => r !== null) ?? null;
  if (f?.kind === 'choix') {
    let dus = fois;
    for (const o of f.options) for (let n = dus; n > 0; n--) if (!refusDeLaBranche(o.flow, decideur, allies, cat, n)) { dus -= n; break; }
    return dus > 0 ? refusDeLaBranche(f.options[0].flow, decideur, allies, cat, fois) : null;
  }
  if (f?.kind !== 'effet' || f.effet.type !== 'ops') return null;
  if (f.effet.ops.some((o) => o.op === 'objetPerdu' && o.tirage !== 'reclames' && o.tirage !== 'designe' && o.tirage !== 'vise' && !objetsAPerdre(decideur, o, cat).length)) return { motif: 'sansBienDePrix' };
  if (f.effet.ops.some((o) => o.op === 'alliePerdu') && allies.length < fois) return { motif: 'sansAllie' };
  for (const o of f.effet.ops) {
    const stock = o.op === 'gainResource' && !o.perSL ? valeurDeLaReserve(decideur, o.resource) : Infinity;
    if (o.op === 'gainResource' && stock < -o.amount * fois) return { motif: 'reserveInsuffisante', qui: nomDe(decideur), reserve: o.resource, n: -o.amount * fois, stock };
    const { max } = decideur.wounds;
    if (o.op === 'attrMod' && o.attr === 'wounds' && o.auTotal && typeof o.mod === 'number' && max <= -o.mod * fois) return { motif: 'blessuresInsuffisantes', qui: nomDe(decideur), n: -o.mod * fois, max };
  }
  return null;
}

/** La branche `f` coûte-t-elle à `decideur`, en moyenne, toutes les Blessures qui lui restent ? */
const lAbat = (f: Flow | undefined, decideur: Combatant, cat: Catalogue): boolean =>
  blessuresAttendues((f ? flowEffects(f) : []).flatMap((e) => (e.type === 'ops' ? e.ops : [])), decideur, cat) >= decideur.wounds.current;

/** L'offre d'`ouvertes` à `decideur` (`offreDesOptions`), chaque option qu'il ne peut payer refusée (`refusDeLaBranche`), et
 *  proposée d'avance la première qui se paie et le laisse debout (`lAbat`), à défaut la première qui se paie, puis la dernière. */
export function offreAuDecideur(ouvertes: readonly OptionOuverte[], decideur: Combatant, allies: readonly Combatant[], cat: Catalogue): ReturnType<typeof offreDesOptions> & Pick<BuiltCascadeStep, 'defaultChoice'> & { options: NonNullable<BuiltCascadeStep['options']> } {
  const { options: libellees, optionsDuChoix } = offreDesOptions(ouvertes, cat);
  const options = libellees.map((o, i): NonNullable<BuiltCascadeStep['options']>[number] => {
    const refus = refusDeLaBranche(optionsDuChoix[i].flow, decideur, allies, cat);
    return refus ? { ...o, refus } : o;
  });
  const payables = options.flatMap(({ key, refus }, i) => (refus ? [] : [{ key, flow: optionsDuChoix[i].flow }]));
  const { key: defaultChoice } = payables.find(({ flow }) => !lAbat(flow, decideur, cat)) ?? payables[0] ?? options[options.length - 1];
  return { options, optionsDuChoix, defaultChoice };
}

/** L'index du premier de `heros` qui sait Prier, que vise un Péché sans coupable nommé. LDB 40 l.25 */
const premierPriant = (heros: readonly Combatant[]): number => Math.max(0, heros.findIndex((h) => h.skills.some((sk) => sk.id === 'priere' && sk.advances >= 1)));

/** Ce que joue une étape de choix de Flow : l'effet de l'option prise (`optionPrise`), `undefined` sans clé connue. Un choix
 *  dû (`choixDu`) dont cette option ne se paie plus (`refusDeLaBranche`, jugé sur `decideur` au moment de jouer) se repose
 *  tant qu'une autre se paie. VDM 02 l.612 */
export function brancheDeLEtape(step: Pick<BuiltCascadeStep, 'id' | 'chosen' | 'label' | 'icon' | 'options' | 'meta'>, decideur: Combatant | undefined, allies: readonly Combatant[], cat: Catalogue): Flow | undefined {
  const prise = optionPrise(step);
  if (!prise) return undefined;
  const offertes = step.meta!.optionsDuChoix!;
  const noeud: NoeudDeChoix = {
    kind: 'choix', invite: garanti(step.label, step.id, 'libellé de l’étape de choix'), ...(step.icon ? { icon: step.icon } : {}),
    options: offertes.map(({ id, flow }) => ({ id, label: garanti(step.options?.find((o) => o.key === id), id, 'option offerte').label, ...(flow ? { flow } : {}) })),
  };
  const seRepose = decideur && choixDu(offertes) && refusDeLaBranche(prise.flow, decideur, allies, cat) && !refusDeLaBranche(noeud, decideur, allies, cat);
  return seRepose ? noeud : prise.flow ?? EMPTY_FLOW;
}

/**
 * Ouvre la DÉCISION d'un nœud `choix` d'un Flow de scène (`runFlow`) : une étape de choix `choixDeFlux`
 * au PORTEUR du Flow (le héros qui a tiré la rangée, donc le siège qui le tient, résolu par `membreParId`), sinon au MENEUR du groupe, ses
 * options ouvertes (`optionsOuvertes`, sous les Conditions `cc` du Flow, sans coût (`cout`), LDB 14 l.219),
 * porteuse de la suite (`differeLaSuite`), dont l'applier joue l'option. Un porteur qu'aucun siège ne tient
 * (`tenuParUnHumain`) se résout d'office et prend celle qu'on lui propose d'avance (`offreAuDecideur`), la dernière quand le choix n'est qu'au
 * joueur (`auJoueur`), comme la décision automatique d'un choix de
 * combat (`resolveFlowChoice`). `false` quand rien ne se choisit : la dernière option seule ouverte, ou personne pour
 * décider — elle se joue alors (`optionDOffice`). Un nœud `unanime` se vote (`demanderLesVolontaires`, `flowUnanime`) : la question va
 * à chaque investisseur vivant de l'Entreprise du porteur, héros placé (`herosPlaces`), qui participe à l'interlude
 * ouvert (`perHero`), dans l'ordre des héros placés. Un nœud `chacunParmi` se pose à chaque membre du groupe du Flow qui est
 * de l'un de ces Groupes (`flowDeChacun`). ADE3 09 l.139 ; HEPG 49 l.45
 */
export function ouvrirLeChoixDuFlow(get: Get, set: SetFn, choix: Extract<Flow, { kind: 'choix' }>, label: string, cc: ConditionCtx, porteur?: PorteurDuFlow, issue?: IssueDeTest): boolean {
  const decideur = porteur !== undefined ? membreParId(get(), porteur.heroId) : meneurDeboutDuMonde(get()) ?? meneurDuMonde(get());
  const node = choixDeploye(choix, decideur, get().catalogue, undefined, faitsDuLieu(get).entreesDuMonde(decideur));
  if (node.unanime) {
    const s = get();
    const ref = porteur && entrepriseDuHeros(s, porteur.heroId);
    const investi = (ref && entrepriseDe(s, ref)?.investi) ?? {};
    const votants = herosPlaces(s).filter((h) => !h.dead && investi[h.id] !== undefined && (!s.interlude || s.interlude.perHero[h.id]));
    return demanderLesVolontaires(get, set, votants, node.invite, {
      flowUnanime: true,
      ...(porteur !== undefined ? { flowPorteur: porteur } : {}),
    }, node.options, label, node.icon, issue);
  }
  if (node.chacunParmi) {
    const { catalogue: cat } = get();
    const groupes: readonly string[] = node.chacunParmi;
    const votants = makeEffectEnv(get, set, issue, label, porteur).targets('groupe').filter((h) => groupesDe(h, cat).some((g) => groupes.includes(g)));
    return demanderLesVolontaires(get, set, votants, node.invite, {
      flowDeChacun: true,
      ...(porteur !== undefined ? { flowPorteur: porteur } : {}),
    }, node.options, label, node.icon, issue);
  }
  if (!decideur) return false;
  const { catalogue } = get();
  const derniere = optionDOffice(node.options);
  const ouvertes = optionsOuvertes(get(), node, decideur.id, (o) => o === derniere || (o.cout === undefined && (!o.quand || evalCondition(o.quand, cc, catalogue))));
  if (ouvertes.length < 2) return false;
  const { options, optionsDuChoix, defaultChoice } = offreAuDecideur(ouvertes, decideur, alliesDuHeros(get(), decideur.id), catalogue);
  openChoice(get, set, {
    title: label, purpose: 'test', icon: node.icon ?? 'interface/reflexion',
    id: idDansLaSequence(get, 'choixDeFlux', 'test'), kind: 'choixDeFlux', actorId: decideur.id, label: dataLabel(node.invite),
    options: options.map((o, i) => ({ ...o, ...detailDeBranche(optionsDuChoix[i].flow, catalogue) })),
    defaultChoice: node.auJoueur ? derniere.id : defaultChoice,
    meta: { differeLaSuite: true, optionsDuChoix, flowLabel: label, ...(issue !== undefined ? { issue } : {}), ...(porteur !== undefined ? { flowPorteur: porteur } : {}) },
  });
  return true;
}

/**
 * Ouvre le Test d'un nœud `test` que chaque héros fait (`chacun`) : une bande (`openBand`) d'une rangée par héros du
 * `groupe` du Flow qu'admet la `gate`, sous le contexte `cc` du Flow, chacune à la Difficulté que sa décision lui donne,
 * sur sa meilleure voie (`voieDuHeros`) ; son applier `testDeChacun` joue la branche du verdict commun (`tous`,
 * `unSuffit`, ou `compter`, au DR du nombre de réussites) sous le `porteur` du Flow, ou celle de chacun sous lui (`pourSoi`), porteuse de la suite (`differeLaSuite`).
 * `subis` : ce que l'autre camp leur impose. `false` : personne ne peut tenter. EDOC 08 l.227 ;
 * Lustria 83 l.114-127 ; MyEdO/game#7105
 */
function ouvrirLeTestDeChacun(get: Get, set: SetFn, node: Extract<Flow, { kind: 'test' }>, label: string, cc: ConditionCtx, groupe: readonly Combatant[], porteur?: PorteurDuFlow, subis: ModificateursDuTest = { mods: [], modsDR: [], sources: [] }): boolean {
  const cat = get().catalogue;
  const parmi = testeursAdmis(groupe, node.test, cc, cat);
  const pont = activeSeaPrecipitation(get);
  const s = get();
  const whenHolds = conditionsTenues(s);
  const voies = voiesDuTestDeFlux(node.test, cc.monde?.trajet?.savoirs ?? []);
  const parle = entiteInterlocutrice(s);
  const enFace = parle && ficheDuPnjDeScene(s, parle.id, accueilDuGroupe(s));
  const porteurs = groupe.filter((h) => !parmi || parmi.includes(h.id)).flatMap((actor) => {
    const decision = resoudreFlowTest(node.test, { cc: ccDuTesteur(cc, actor, cat), sujet: actor, catalogue: cat });
    if (!decision.joue) return [];
    const { difficulty = decision.difficulty, ...voie } = voieDuHeros(s, actor, voies, decision.difficulty, node.test, cat) ?? {};
    const sujet = { ...decision.sujet, ...voie };
    const apports = lignesDuJeteur(node.test, actor, cc, cat, s.battle);
    return [{ actor, difficulty, ...(porteur?.activiteDuTest ? { cadreDuTest: { activite: porteur.activiteDuTest } } : {}), ligne: { test: testEnSituation(node.test, sujet, cc, enFace && enFace.id !== actor.id ? enFace : undefined), whenHolds, pont, temps: tempsSubiPar(s, actor.id), surLaCible: [...subis.mods, ...apports.surLaCible], sources: subis.sources, surLeDR: [...subis.modsDR, ...apports.surLeDR] } }];
  });
  if (!porteurs.length) return false;
  openBand(get, set, {
    id: idDansLaSequence(get, 'testDeChacun', 'test'), kind: 'testDeChacun', icon: 'navigation/des', label: dataLabel(node.test.label, testSkillLabel(node.test, cat) ?? label),
    aggregate: node.test.chacun === 'pourSoi' ? 'none' : node.test.chacun,
    difficulty: resoudreFlowTest(node.test, { cc, catalogue: cat }).difficulty, porteurs,
    ...(node.test.stake ? { stake: node.test.stake } : {}),
    ...(node.test.requireSL ? { requireSL: node.test.requireSL } : {}),
    meta: metaDeBranche(node, label, porteur),
    title: label, purpose: 'test',
  });
  return true;
}

/** La voie du Test au choix `test` la plus sûre pour `heros` (`chancesDuJet`) parmi celles qu'il peut tenter, sa Difficulté propre
 *  ou `difficulty` comprise ; `undefined` sans choix, ou s'il n'en tente aucune. LDB 12 l.195 ; Lustria 83 l.117 */
export function voieDuHeros(s: Jeu, heros: Combatant, voies: readonly VoieDeFlux[], difficulty: Difficulty, test: FlowTest, cat: Catalogue): VoieDeFlux | undefined {
  const chance = ({ difficulty: propre = difficulty, ...sujet }: VoieDeFlux) => chancesDuJet(
    s, { porteur: heros.id, teste: designeGaranti(sujet, 'voie du Test de chacun'), ...contexteDuJet(test) },
    cibleDe(rollStep({ actor: heros, test: { ...sujet, sense: test.sense }, difficulty: propre }, cat)),
  );
  return voies.length > 1 ? maxBy(voies.filter((v) => peutTenter(heros, v, cat)), chance)?.item : undefined;
}

/** Le Test que lit la ligne de son jeteur : son sujet `sujet`, et ce que le nœud `test` dit de sa situation (sens, modificateurs,
 *  groupes, Statut, monde), face à `adversaire`. LDB 12 l.137 */
const testEnSituation = (test: FlowTest, sujet: ReturnType<typeof resoudreFlowTest>['sujet'], { monde }: ConditionCtx, adversaire: Combatant | undefined) => ({
  ...sujet, sense: test.sense, modificateurs: test.modificateurs, vsGroups: test.vsGroups, vsStatus: test.vsStatus ?? sujet.vsStatus, etat: test.etat, monde, adversaire,
});

/** Ouvre le Test que fait l'interlocuteur du dialogue (`FlowTest.interlocuteur`), à sa fiche de scène : une rangée de
 *  `ouvrirLeTestDeChacun`, sous ce que lui impose (`incomingTestLines`) et lui vaut de ses Psychologies à un Test social
 *  (`modificateursSociauxPsy`) le membre du `groupe` face à qui il a le moins de chances, hors de ceux avec qui il refuse
 *  d'interagir. `false` : aucun interlocuteur à fiche. ADE II 04 l.498 ; LDB 21 l.19, l.39, l.45 */
function ouvrirLeTestDeLInterlocuteur(get: Get, set: SetFn, node: Extract<Flow, { kind: 'test' }>, label: string, cc: ConditionCtx, groupe: readonly Combatant[], porteur?: PorteurDuFlow): boolean {
  const entite = entiteInterlocutrice(get());
  const s = get();
  const cat = s.catalogue;
  const pnj = entite && ficheDuPnjDeScene(s, entite.id, accueilDuGroupe(s));
  if (!pnj) return false;
  const { test } = node;
  const social = isSocialTest(test, cat);
  const { difficulty } = resoudreFlowTest(test, { cc, catalogue: cat });
  const hais = haisDeLInterlocuteur(s);
  const subis = groupe.filter((h) => !h.dead && !hais.has(h.id)).map((h): ModificateursDuTest => {
    const psy = social ? modificateursSociauxPsy(pnj, sourceCombattant(h), cat) : { mods: [], modsDR: [], sources: [] };
    const subi = incomingTestLines(h, test, s.scene?.environment, cat);
    return { ...psy, mods: [...subi.surLaCible, ...psy.mods], modsDR: [...subi.surLeDR, ...psy.modsDR] };
  });
  const chances = ({ mods, modsDR, sources }: ModificateursDuTest) => chancesDuJet(
    s, { porteur: pnj.id, teste: designeGaranti(test, 'Test de l’interlocuteur'), ...contexteDuJet(test) },
    cibleDe(rollStep({ actor: pnj, test, difficulty, surLaCible: mods, surLeDR: modsDR, sources }, cat)),
  );
  return ouvrirLeTestDeChacun(get, set, node, label, cc, [pnj], porteur, maxBy(subis, (m) => -chances(m))?.item);
}

/**
 * Ouvre le Test OPPOSÉ d'un nœud `test` hors combat (`FlowTest.opposed.adversaire`) : le porteur du Flow, sinon le meneur du
 * groupe, sinon le premier membre vivant que l'interlocuteur du dialogue ne refuse pas (`haisDeLInterlocuteur`), jette contre la fiche de l'adversaire, dont le jet est figé (`rollFrozenOpposedAttacker`) sous ses
 * `modificateurs` ; les bonus de DR dont la Condition est vraie s'ajoutent au sien (`drAccordesALOpposition`). L'applier `testOppose` joue la branche du
 * verdict au DR net, porteuse de la suite (`differeLaSuite`). Les dés de la fiche de l'adversaire passent d'abord par la
 * porte (`ouvrirLesNaissancesPuis`) ; `ne` : son id et leurs faces, une fois tombés. `false` : le Test ne se joue pas.
 * LDB 12 l.160-166 ; DSLF 060 l.51, l.55 ; #7589
 */
function ouvrirLeTestOppose(get: Get, set: SetFn, node: Extract<Flow, { kind: 'test' }>, label: string, cc: ConditionCtx, porteur?: PorteurDuFlow, ne?: { rival: string; faces: FacesDeNaissance }): boolean {
  const cat = get().catalogue;
  const opp = garanti(node.test.opposed, label, 'opposition du Test');
  const adversaire = garanti(opp.adversaire, label, 'adversaire du Test hors combat');
  const hais = haisDeLInterlocuteur(get());
  const meneur = meneurDeboutDuMonde(get()) ?? meneurDuMonde(get());
  const hero = porteur !== undefined ? membreParId(get(), porteur.heroId) : meneur && hais.has(meneur.id) ? get().party.find((h) => !h.dead && !hais.has(h.id)) : meneur;
  if (!hero || hero.dead || hais.has(hero.id)) return false;
  const siennes = ccDuTesteur(cc, hero, cat);
  const decision = resoudreFlowTest(node.test, { cc: siennes, sujet: hero, catalogue: cat });
  if (!decision.joue) return false;
  const fiche: PorteurDeFiche = { ref: adversaire.id };
  if (!ne) {
    const id = get().forgerUnId('assaillant');
    ouvrirLesNaissancesPuis(get, set, { individus: [{ id, porteur: fiche }] }, { verbe: 'opposerLeRival', noeud: node, label, rival: id, ...(porteur !== undefined ? { porteur } : {}) });
    return true;
  }
  const rival = spawnEnemy(fiche, ne.rival, undefined, sourceAuxFaces(new Map(Object.entries(ne.faces))).des, undefined, cat);
  const vaut = ({ when }: { when?: Condition }) => !when || evalCondition(when, siennes, cat);
  const ref = porteur?.source === undefined ? undefined : { category: 'effectTableRows', id: porteur.source } as const;
  const contreLeHeros = incomingTestLines(hero, { ...sujetDeLOpposition(opp), contexte: node.test.contexte }, get().scene?.environment, cat);
  const surLaCible: ModLine[] = [...(opp.modificateurs ?? []).filter(vaut).map((m) => ({ label: m.label, value: Math.round(valeurSansTirage(m.mod, rival, cat)), famille: 'circonstance' as const, ref })),
    ...contreLeHeros.surLaCible];
  const whenHolds = conditionsTenues(get());
  const aT = rollFrozenOpposedAttacker(rival, { ...sujetDeLOpposition(opp), ...contexteDeQuiSOppose(node.test, cat), adversaire: hero }, decision.declaree, whenHolds, cat, ligneDeLOpposition(opp, { surLaCible, surLeDR: contreLeHeros.surLeDR }));
  const skillLabel = testSkillLabel(node.test, cat) ?? label;
  const etape = monoStep({
    id: idDansLaSequence(get, 'testOppose', 'test'), kind: 'testOppose', icon: 'navigation/des', rollLabel: skillLabel,
    actor: hero, ligne: { test: testEnSituation(node.test, { ...contexteDeQuiSOppose({ skill: opp.attackerSkill }, cat, rival, hero), ...decision.sujet }, siennes, rival), whenHolds, temps: tempsSubiPar(get(), hero.id), ...incomingTestLines(rival, decision.sujet, get().scene?.environment, cat) }, label: dataLabel(node.test.label, skillLabel), difficulty: decision.difficulty, stake: node.test.stake,
    ...(porteur?.activiteDuTest ? { cadreDuTest: { activite: porteur.activiteDuTest } } : {}),
    meta: {
      ...metaDeBranche(node, label, porteur),
      opposed: { aT, attackerName: nomDe(rival), ...opposedAttackerFreeze(opp), difficulty: decision.declaree, ...drAccordesALOpposition(node.test, siennes, cat), ...(opp.defenderMustWin ? { defenderMustWin: true } : {}) },
    },
  }, cat);
  if (!etape) return false;
  openSequence(get, set, { title: label, icon: 'navigation/des', purpose: 'test', steps: [etape] });
  return true;
}

/** Ce qu'une étape garde du nœud `test` qui l'ouvre, et que `jouerLaBranche` lit : ses deux branches, le libellé et le
 *  porteur de son Flow. L'issue du Flow parent n'y entre pas : sa suite la garde (`ouvrirEtConfier`). */
export const metaDeBranche = (node: Extract<Flow, { kind: 'test' }>, label: string, porteur?: PorteurDuFlow) => ({
  differeLaSuite: true as const, onSuccess: node.reussite, onFail: node.echec, flowLabel: label,
  ...(porteur !== undefined ? { flowPorteur: porteur } : {}),
});

/** LA PORTE des branches d'un Test de Flow de scène : des deux branches de `meta`, joue celle que l'`issue` du Test
 *  désigne, sous cette issue, le libellé et le porteur de son Flow. #6204 */
export function jouerLaBranche(get: Get, set: SetFn, meta: Pick<CascadeStepMeta, 'onSuccess' | 'onFail' | 'flowLabel' | 'flowPorteur'> | undefined, issue: IssueDeTest): void {
  jouerFlowEntier(runFlow(get, set, (issue.reussi ? meta?.onSuccess : meta?.onFail) ?? EMPTY_FLOW, meta?.flowLabel, meta?.flowPorteur, issue));
}

/** Les héros vivants de `heros` qui ouvrent la `gate` du Test, évaluée sur chacun seul. MDG 15 l.157, l.173 */
function testeursAdmis(heros: readonly Combatant[], test: FlowTest, cc: ConditionCtx, cat: Catalogue): string[] | undefined {
  // lecture déclarée : la `gate` d'un Test de scène se juge par héros, chacun par `resoudreFlowTest` (MDG 15 l.157)
  if (!test.gate && !test.testeur) return undefined;
  return heros.filter((h) => !h.dead && (!test.testeur || h.id === test.testeur)
    && resoudreFlowTest(test, { cc: ccDuTesteur(cc, h, cat), catalogue: cat }).joue).map((h) => h.id);
}

/** Ce que le journal dit du premier de `heros` qu'un Talent dispense du Test `test` (`talentQuiDispense`) ; `undefined` : il se jette. CRB 021 l.93 */
function dispenseDuFlow(s: EtatDeJeu & CatalogueDeLaPartie, heros: readonly Combatant[], test: FlowTest, cc: ConditionCtx): EntreeDuJournal | undefined {
  for (const h of heros) {
    const { sujet, difficulty } = resoudreFlowTest(test, { cc: ccDuTesteur(cc, h, s.catalogue), sujet: h, catalogue: s.catalogue });
    const talent = talentQuiDispense(h, { ...sujet, contexte: test.contexte }, difficulty, conditionsTenues(s), s.catalogue);
    if (talent) return entreeDeSansObjet(nomDe(h), { motif: 'dispenseDuTest', talent });
  }
  return undefined;
}

/** Le contexte de Condition du héros de la place `place`, jugé sur lui seul (`ccDuTesteur`) sous le contexte de la
 *  compagnie de sa place (`compagnieDeLaPlace`) : le Flow qu'il porte, l'étape d'Ambition qu'il porte, l'offre qu'il
 *  prend ; un détenu y est au lieu de sa geôle, hors de l'Événement d'un établissement. MyEdO/game#7012 ; MyEdO/game#7019 ; MyEdO/game#7105 */
export function ccDuHeros(s: EtatDeJeu & Partial<CatalogueDeLaPartie>, place: PlaceDuHeros): ConditionCtx {
  const cc = ccDuTesteur(conditionCtxDe(s, compagnieDeLaPlace(s, place)), place.heros, catalogueDu(s));
  const geole = s.interlude?.bienEnJeu ? undefined : detentionDe(s, place.heros.id)?.lieu.lieu;
  return geole === undefined || !cc.monde ? cc : { ...cc, monde: { ...cc.monde, lieuEvalue: geole } };
}

/**
 * Pose la question `question` à chacun des `votants`, en série, à son siège (étapes `volontaireDeFlux`, la dernière des
 * `options` par défaut : l'auto-pilote renonce) ; l'applier de la dernière, porteuse de la suite (`differeLaSuite`) et de
 * `suite`, en joue l'agrégat : la feuille de la première option sur ceux qui l'ont prise, ou, au vote unanime
 * (`flowUnanime`), l'option que tous ont prise, sinon la dernière ; à chacun (`flowDeChacun`), la
 * sienne. `false` sans votant. MDG 15 l.155 ; ADE3 09 l.139 ; HEPG 49 l.45
 */
function demanderLesVolontaires(
  get: Get, set: SetFn, votants: readonly Combatant[], question: string,
  suite: Pick<CascadeStepMeta, 'flowUnanime' | 'flowDeChacun' | 'flowPorteur'>, options: readonly OptionDuNoeud[],
  label: string, icon: IconId | undefined, issue?: IssueDeTest,
): boolean {
  if (!votants.length) { get().ecrireAuJournal(entreeDeSansObjet(dataLabel(question), { motif: 'sansVolontaire' })); return false; }
  const offre = offreDesOptions(options.map((option) => ({ option })), get().catalogue);
  const meta = { differeLaSuite: true as const, ...suite, optionsDuChoix: offre.optionsDuChoix, flowLabel: label, ...(issue !== undefined ? { issue } : {}) };
  const serie = idDansLaSequence(get, `volontaireDeFlux-${question}`, 'test');
  const etapes = votants.map((h, i) => choiceStep({
    id: `${serie}-${h.id}`, kind: 'volontaireDeFlux', actorId: h.id, icon: icon ?? 'interface/reflexion',
    label: stepPrecision(dataLabel(question), nomDe(h)),
    options: offre.options,
    defaultChoice: optionDOffice(options).id,
    ...(i === votants.length - 1 ? { meta } : {}),
  }));
  openSequence(get, set, { title: label, purpose: 'test', icon: 'interface/reflexion', steps: etapes.filter((x): x is BuiltCascadeStep => !!x) });
  return true;
}

/** Joue l'une après l'autre les `branches`, chacune portée par son héros : quand l'une rend la main, les suivantes sont la
 *  suite de son porteur (`confierLaSuite`). HEPG 49 l.45 */
function jouerLaBrancheDeChacun(get: Get, set: SetFn, branches: readonly { heroId: string; flow: Flow }[], { flowLabel: label, flowPorteur, issue }: CascadeStepMeta): void {
  const { pourSaCompagnie: _seul, ...commun } = flowPorteur ?? { heroId: '' };
  branches.some(({ heroId, flow }, i) => {
    const avant = comptePorteursDeSuite(get());
    const rendue = runFlow(get, set, flow, label, { ...commun, heroId }, issue) === MAIN_RENDUE;
    if (!rendue && comptePorteursDeSuite(get()) <= avant) return false;
    confierLaSuite(set, branches.slice(i + 1).map((b) => ({
      verbe: 'reprendreFlow' as const, flow: b.flow, porteur: { ...commun, heroId: b.heroId },
      ...(label !== undefined ? { label } : {}), ...(issue !== undefined ? { issue } : {}),
    })));
    return true;
  });
}

/**
 * Environnement d'exécution d'un Effet : l'état (get/set) + les helpers FACTORISÉS du switch d'origine.
 * `hero` choisit le héros d'un Effet, `mutateHero` le choisit puis l'écrit par `ecrireActeur` (#2312) ;
 * `targets` = `effectTargets` (cibles party/hero, file de combat ou groupe) ; `log`/`pushReveal` =
 * raccourcis. Aucune logique de domaine ici (chaque conséquence vit dans son handler).
 */
export interface EffectEnv {
  get: Get;
  set: SetFn;
  pushReveal(entry: RevealEntry): void;
  /** L'issue du Test résolu qui a produit ce lot d'Effets (`jetValider('test')`, symétrique de
   *  `opsCtx.issue` en combat, `applyTriggeredTestBranch`, `combat/triggeredTest.ts`) — absente hors Test (déclencheur de scène, etc.). */
  issue?: IssueDeTest;
  /** Libellé du Flow qui applique ce lot (`runFlow`) : la SOURCE d'un effet durable ou d'un état du navire
   *  qu'une feuille ne nomme pas (`EffectOp.label`). */
  label?: string;
  /** La rangée de table qui a tiré ce lot (`PorteurDuFlow.source`, id stable) : les ops du monde s'écrivent sous elle. */
  source?: string;
  /** Le héros qui porte ce lot (`PorteurDuFlow.heroId`) : la cible `heros` d'un Effet qui ne désigne personne. CRB 047 l.5 ;
   *  LDB 22 l.5 */
  porteurId?: string;
  /** L'objet en jeu de ce lot (`PorteurDuFlow.objet`). */
  objet?: ObjetEnJeu;
  /** L'ouvrage que ce lot avance (`PorteurDuFlow.ouvrage`). DPG 33 l.49 */
  ouvrage?: PorteurDuFlow['ouvrage'];
  /** L'Activité d'interlude qui joue ce lot (`PorteurDuFlow.activite`). LDB 23 l.5 */
  activite?: PorteurDuFlow['activite'];
  /** Ce que vise ce lot en bataille, dont se lit la coque d'une feuille du navire (`PorteurDuFlow.coque`). HEPG 46 l.137, l.175 */
  coque?: PorteurDuFlow['coque'];
  /** Le contexte de la feuille de combat ou de Sort que ce lot joue au navire (`PorteurDuFlow.ctx`). HEPG 46 l.137, l.175 */
  ctx?: PorteurDuFlow['ctx'];
  /** Cibles d'un effet `groupe`/`heros` (héros vivants concernés, bon ensemble) — `effectTargets`. */
  targets(on: 'groupe' | 'heros', heroId?: string): Combatant[];
  /**
   * Héros choisi, lu là où le jeu le lit : chaque membre du groupe du Flow (`effectifDuFlow`) pris dans la file de combat en
   * combat (`inBattleId`), sinon au groupe. `heroId` désigne ; absent, `pick(heros)` rend l'index
   * (−1 = abandon), et sans `pick` le premier. `null` : aucun.
   */
  hero(heroId: string | undefined, pick?: (heros: Combatant[]) => number): Combatant | null;
  /**
   * Choisit le héros comme `hero`, l'écrit par `ecrireActeur` et rend l'ORIGINAL (pour le journal).
   * `mutate` s'applique à chaque copie (groupe, file de combat), au contrat d'`ecrireActeur` ;
   * renvoyer `hero` inchangé = pas de mutation.
   */
  mutateHero(
    heroId: string | undefined,
    mutate: (hero: Combatant) => Combatant,
    pick?: (heros: Combatant[]) => number,
  ): Combatant | null;
}

/** L'environnement d'un lot d'Effets, sous son `porteur` quand il en a un. */
function makeEffectEnv(get: Get, set: SetFn, issue?: IssueDeTest, label?: string, porteur?: PorteurDuFlow): EffectEnv {
  return {
    get,
    set,
    issue,
    label,
    ...(porteur?.source !== undefined ? { source: porteur.source } : {}),
    ...(porteur?.activite !== undefined ? { activite: porteur.activite } : {}),
    ...(porteur !== undefined ? { porteurId: porteur.heroId } : {}),
    ...(porteur?.objet !== undefined ? { objet: porteur.objet } : {}),
    ...(porteur?.coque !== undefined ? { coque: porteur.coque } : {}),
    ...(porteur?.ctx !== undefined ? { ctx: porteur.ctx } : {}),
    ...(porteur?.ouvrage !== undefined ? { ouvrage: porteur.ouvrage } : {}),
    pushReveal: (entry) => pushReveal(get, set, entry),
    targets: (on, heroId) => ciblesDuFlow(get(), porteur?.heroId, on, heroId),
    hero: (heroId, pick) => choisirHeros(get(), porteur?.heroId, heroId, pick),
    mutateHero: (heroId, mutate, pick) => {
      const chosen = choisirHeros(get(), porteur?.heroId, heroId, pick);
      if (chosen) set((s: Jeu) => ecrireActeur(s, chosen.id, mutate));
      return chosen;
    },
  };
}

/** Le filtre d'adjacence du Soutien autour de `meneur` sur `sujet`, lu sur les positions de la file de combat, après le
 *  report compris (#4860), que passe qui l'assiste (`assiste`) ; `undefined` hors combat. LDB 12 l.196 ; ADE3 71 l.11 */
export function adjacentAuMeneur(s: Pick<EtatDeJeu, 'battle' | 'scene'>, meneur: Combatant, sujet: SujetDuJet, cat: Catalogue): ((c: Combatant) => boolean) | undefined {
  const lui = inBattleId(s.battle, meneur.id);
  if (!lui?.pos) return undefined;
  return (c) => {
    if (assiste(meneur, c, sujet)) return true;
    const lautre = inBattleId(s.battle, c.id);
    return !!lautre?.pos && auContact(s.scene, lui, lautre, cat);
  };
}

/** L'effectif vivant de la compagnie que sert un Flow porté par le héros `porteurId` (`porteurDuFlow`), qui en est le
 *  groupe ; absent : le groupe de la partie. MyEdO/game#7105, MyEdO/game#7312 */
function effectifDuFlow(s: Jeu, porteurId: string | undefined): Combatant[] | undefined {
  const cotisation = porteurDuFlow(s, porteurId);
  return cotisation && membresDeLaCotisation(s, cotisation).filter((h) => !h.dead);
}

/** Les cibles `on` d'un Effet du Flow porté par le héros `porteurId` : le groupe du Flow (`effectifDuFlow`), ou le héros
 *  désigné, son porteur par défaut (`effectTargets`). */
const ciblesDuFlow = (s: Jeu, porteurId: string | undefined, on: 'groupe' | 'heros', heroId?: string): Combatant[] =>
  (on === 'groupe' ? effectifDuFlow(s, porteurId) : undefined) ?? effectTargets(s, on, heroId ?? porteurId);

/** Le héros d'un Effet : celui que désigne `heroId` (`membreParId`) ; sans lui, celui que `pick` choisit, le premier par
 *  défaut, dans le groupe du Flow porté par `porteurId` (`effectifDuFlow`). */
function choisirHeros(s: Jeu, porteurId: string | undefined, heroId: string | undefined, pick?: (heros: Combatant[]) => number): Combatant | null {
  if (heroId) return membreParId(s, heroId) ?? null;
  const heros = effectifDuFlow(s, porteurId) ?? s.party.map((h) => actorIn(s, h.id) ?? h);
  return heros[pick ? pick(heros) : 0] ?? null;
}

/** Écrit le drapeau `flag` à `valeur` chez le porteur d'une donnée écrite par le héros `porteurId` (`porteurDuFlow`) :
 *  la compagnie de sa place, sinon la partie (`EtatDeJeu.flags`). Écrivain UNIQUE de l'Effet `setFlag` et des
 *  conséquences d'une prise (`resoudreLaFouille`, `sites.ts`). MyEdO/game#7012, MyEdO/game#7014 */
export function ecrireLeDrapeau(get: Get, set: SetFn, porteurId: string | undefined, flag: string, valeur: boolean): void {
  const porteur = porteurDuFlow(get(), porteurId);
  if (!porteur) return set((s: Jeu) => ({ flags: { ...s.flags, [flag]: valeur } }));
  set((etat: Jeu) => ({ compagnies: avecLaCompagnie(etat.compagnies, porteur.compagnie, (c) => ({ ...c, flags: { ...c.flags, [flag]: valeur } })) }));
}

/** Contexte de validation des réfs d'un effet (id-sets de la scène/projet + bornes de la carte). Fourni
 *  par `validateScene` ; `refs` produit des avertissements génériques (sans scope/refId — re-décorés par
 *  l'appelant), ce qui co-localise la validation d'un effet AVEC son application (fin du switch parallèle). */
export interface EffectRefCtx {
  catalogue?: Catalogue;
  sceneIds: ReadonlySet<string>;
  /** Les personnages de la scène (`PERSONNAGES_DE_LA_SCENE`). */
  entityIds: ReadonlySet<string>;
  /** LA FICHE derrière une entité `personnage`, par la MÊME projection que le runtime (`sceneNpc`) —
   *  un handler peut ainsi exiger une COMPÉTENCE du PNJ désigné, pas seulement son existence. Fourni
   *  comme `within` : une fonction du contexte, jamais un canal parallèle vers la scène. */
  npcSheet(id: string): Combatant | undefined;
  within(x: number, y: number): boolean;
  /** Le groupe peut-il être posé en (x,y), étage `z` — `groupePosable` de la scène, comme `within`. Lue sur une case `within`. */
  walkable(x: number, y: number, z: number): boolean;
}
export interface EffectRefIssue {
  level: 'error' | 'warn';
  message: string;
}

/**
 * Un effet = UN handler portant TOUTES ses facettes (fin des Records parallèles `EFFECT_LABEL`/
 * `EFFECT_ICON`/`EFFECT_GROUPS`/`newEffect` + du switch `checkEffect`) : son APPLICATION (`apply`), ses
 * métadonnées d'auteur (`label`/`icon`/`group` pour le picker de l'éditeur), sa FABRIQUE par défaut
 * (`make`), sa VALIDATION de réfs (`refs`) et son REFUS D'OUVERTURE (`refusDOuverture`). Le RENDU des champs
 * (`EffectFields`) et le `summary` restent dans l'UI (`EffectList`) car ils dépendent de React / `opSummary` (sib. éditeur) : l'inverser
 * tirerait l'UI dans le moteur (cycle). `T` = la variante d'Effet narrowée (apply/make typés sur elle).
 */
export interface EffectHandler<T extends Effect = Effect> {
  /** Groupe d'intention d'auteur. */
  group: string;
  /** Libellé long (picker) et icône (rangée repliée). */
  label: string;
  icon: IconId;
  /** Effet par défaut posé quand l'auteur ajoute ce type. */
  make(cat: Catalogue): T;
  /** Conséquence appliquée par `applyEffects`/`runFlow`. Un effet qui ouvre un porteur de suite (dé à la porte,
   *  geste joueur) n'en dit rien : `applyEffects` le lit à l'état (`comptePorteursDeSuite`) et lui confie le reste. */
  apply(e: T, env: EffectEnv): void;
  /** Réfs cassées / valeurs invalides. Absent = rien à valider. */
  refs?(e: T, ctx: EffectRefCtx): EffectRefIssue[];
  /** La raison pour laquelle cet effet ne s'ouvrirait pas sur l'état `s`, porté par le héros `porteurId`
   *  (`EffectEnv.porteurId`), `null` s'il s'ouvre : le verdict que son application lit aussi, et que l'offre d'un Flow lit
   *  avant de le jouer (`refusDOuvrirLeFlow`) ; qui l'affiche la rédige (`humanizeRefus`). `sansRefus` : l'effet s'ouvre
   *  toujours, ou n'ouvre rien. PUR. */
  refusDOuverture(e: T, s: Jeu & Partial<CatalogueDeLaPartie>, porteurId?: string): RaisonDuRefus | null;
  /** Refusé, il refuse le Flow entier dont il est une étape (`refusDOuvrirLeFlow`) : ce que le Flow raconte tient à lui. */
  tientLeFlow?: true;
  /** Le dialogue de la scène que cet effet OUVRE — `validateScene` avertit d'un dialogue qu'aucun
   *  ouvreur ne cite. Absent = l'effet n'en ouvre aucun. */
  ouvreDialogue?(e: T): string;
}

type SpellData = EntreeDuDataset<'spells'>;
type WaterExposureMode = Extract<Effect, { type: 'waterExposure' }>['mode'];

const creatureSemee = (cat: Catalogue) =>
  premierOffert(collectionDuCatalogue('creatures', cat), 'Créature semée par un effet neuf');

const personneSemee = (cat: Catalogue): PersonneAEngager =>
  ({ profil: { id: creatureSemee(cat) }, carriere: { id: premierOffert(collectionDuCatalogue('careers', cat), 'Carrière semée par un effet neuf') }, niveau: 1 });

/** Un engagé l'est à gages. LDB 75 l.5 ; CRB 101 l.13 */
const A_GAGES: OptionsDeRecrutement = { aGages: true };
/** Le personnage de la scène s'engage à gages, ou sans eux (`sansGages`). PUR. MyEdO/game#7939 */
const auxConditionsDe = ({ sansGages }: { sansGages?: true }): OptionsDeRecrutement => (sansGages ? {} : A_GAGES);

/** Engage à gages, dans la compagnie `compagnie`, l'expert que connaît le héros `heroId`, sous l'id qu'il garde d'un
 *  engagement à l'autre (`ExpertConnu.engage`). LDB 75 l.5-7 ; CRB 101 l.13 */
function engagerLExpert(get: Get, set: SetFn, heroId: string, compagnie: IdDeCompagnie | undefined): void {
  const s = get();
  const connu = garanti(membreParId(s, heroId)?.expertConnu, heroId, 'expert connu');
  const expert = { ...connu, engage: connu.engage ?? s.forgerUnId(GENRE_DU_HEROS) };
  if (recruterLeHeros(get, set, engagementDeLExpert(expert, s.catalogue), compagnie, A_GAGES)) set(ecrireActeur(get(), heroId, (h) => ({ ...h, expertConnu: expert })));
}

const sequelleSemee = (cat: Catalogue) =>
  premierOffert(collectionDuCatalogue('traumas', cat), 'Séquelle semée par un effet neuf');

const gardeSemee = (cat: Catalogue) =>
  premierOffert(collectionDuCatalogue('activities', cat).filter((a) => a.defense || a.poursuite), 'Garde semée par un effet neuf');

const chasseSemee = (cat: Catalogue) =>
  premierOffert(collectionDuCatalogue('activities', cat).filter(viseUnGibier), 'Chasse semée par un effet neuf');

const enjeuDuTestEtendu = (cat: Catalogue) => ({ key: stakeRef('flux', 'test-etendu', undefined, cat).key });

/** Mappe chaque `type` d'Effet à son handler narrowé — garantit l'EXHAUSTIVITÉ (tsc échoue si un type
 *  manque) ET le typage par variante de `apply`/`make`/`refs`. */
type EffectHandlerMap = {
  [K in Effect['type']]: EffectHandler<Extract<Effect, { type: K }>>;
};


/** Les écrans d'un établissement du lieu (`ouvrirLEtablissement`) : le refus de l'ouvrir pour la compagnie `compagnie` (par
 *  défaut celle du groupe ; seule l'échoppe la lit, #5477), et ce qui l'ouvre. */
const ECRANS_D_ETABLISSEMENT: Readonly<Record<Extract<Effect, { type: 'ouvrirLEtablissement' }>['ecran'], { refus(s: Jeu, etablissement: string, compagnie?: string): RaisonDuRefus | null; ouvrir(get: Get, set: SetFn, etablissement: string, effet: Extract<Effect, { type: 'ouvrirLEtablissement' }>): void }>> = {
  repos: { refus: refusDuRepos, ouvrir: (get, _set, id) => get().ouvrirLeRepos(id) },
  rumeurs: { refus: refusDesRumeurs, ouvrir: (get, set, id, { difficulty }) => recueillirLesRumeurs(get, set, id, difficulty) },
  boutique: { refus: (s, id, compagnie) => refusDeLaBoutique(s, id, compagnie), ouvrir: (get, _set, id, { compagnie }) => get().ouvrirLaBoutique(id, compagnie?.id) },
  marche: { refus: (s) => refusDuMarche(s), ouvrir: (get) => get().ouvrirLeMarche() },
  port: { refus: (s) => refusDuPort(s), ouvrir: (get) => get().ouvrirLePort() },
};

/** Le refus d'ouverture d'un effet qui s'ouvre toujours, ou qui n'ouvre rien. */
const sansRefus = (): null => null;

/** Pourquoi le Flow `flow` ne s'engage pas pour l'interlude suivant du héros `heroId` : personne à qui le garder, ou chaque
 *  Activité qu'il confie refusée à ce héros (`refusDeConfier`), la première dite. PUR. MyEdO/game#7489 */
function refusDeDifferer(s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string | undefined, flow: Flow): RaisonDuRefus | null {
  if (heroId === undefined) return { motif: 'aucuneCible' };
  const refus: (RaisonDuRefus | null)[] = [];
  walkFlow(flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'confierUneActivite') refus.push(refusDeConfier(s, heroId, n.effet)); });
  return refus.includes(null) ? null : refus[0] ?? null;
}

/** Une affliction sans cible ne fait rien : son refus. PUR. */
const refusSansCible = (cibles: readonly Combatant[]): RaisonDuRefus | null => (cibles.length ? null : { motif: 'aucuneCible' });

/** Un effet sur le héros `heroId`, dans un Flow porté par `porteurId` (`choisirHeros`, celui que lit son `apply`), ne
 *  fait rien sans lui : son refus. PUR. */
const refusSansHeros = (s: Jeu, porteurId: string | undefined, heroId: string | undefined): RaisonDuRefus | null => (choisirHeros(s, porteurId, heroId) ? null : { motif: 'aucuneCible' });

/** Les cibles des ops `e`, le héros `heroId` pour `heros`, sinon celles du Flow (`cibles`, `EffectEnv.targets`) ; la
 *  compagnie se choisit explicitement pour un effet hors scène ; `porteurs`, les porteurs de la compagnie de la place du
 *  héros `heroId` (`porteursDeLaCompagnie`), celle du groupe sans place. MyEdO/game#5251 ; Lustria 87 l.51 ;
 *  MyEdO/game#7105 ; MyEdO/game#7127 */
function ciblesDesOperations(s: Jeu, on: 'groupe' | 'porteurs' | 'heros', e: EffectOp, heroId: string | undefined, cibles: EffectEnv['targets']): Combatant[] {
  if (on === 'porteurs') {
    const place = heroId === undefined ? undefined : placeDuHeros(s, heroId);
    return porteursDeLaCompagnie(s, place ? compagnieDeLaPlace(s, place) : s.compagnieDuGroupe).filter((c) => !c.dead);
  }
  if (e.portee === undefined || s.battle) return cibles(on, heroId);
  const vivants = membresDeLaCotisation(s, e.portee).filter((h) => !h.dead);
  if (on === 'groupe') return vivants;
  const id = heroId ?? vivants[0]?.id;
  return vivants.filter((h) => h.id === id);
}

/** Le refus des ops de scène `e` : le refus déclaré d'une de ses ops du monde (`refusDOpDuMonde`) ; puis, quand aucune
 *  ne trouve sa cible : ni op du monde hors des héros visés (`seJoueSurLesHerosVises`) jouée sans référent
 *  (`exigeUnReferent`) ou avec le sien (`resoudreLesOpsDuMonde`), ni navire visé (`navireVise`), ni titulaire du rôle
 *  (`marinsDuRole`), ni groupe ou héros visé par le Flow de `porteurId` (`ciblesDuFlow`). PUR. */
function refusDesOps(s: Jeu & Partial<CatalogueDeLaPartie>, e: EffectOp, porteurId: string | undefined): RaisonDuRefus | null {
  const refus = e.ops.map((o) => refusDOpDuMonde(s, o, (seJoueSurLesHerosVises(o) ? e.heroId : undefined) ?? porteurId)).find((r) => r !== null);
  if (refus !== undefined) return refus;
  if (e.ops.some((o) => estOpDuMonde(o) && !seJoueSurLesHerosVises(o) && (!exigeUnReferent(o) || referentDeScene(s, porteeDeLOpDuMonde(o))))) return null;
  const on = e.on ?? 'groupe';
  if (on === 'navire') return navireVise(s) ? null : { motif: 'sansNavire' };
  if (typeof on === 'object' && 'role' in on) return marinsDuRole(effectTargets(s, 'groupe'), on.role.id).length ? null : { motif: 'roleSansTitulaire', role: { id: on.role.id } };
  return on === 'groupe' || on === 'porteurs' || on === 'heros' ? refusSansCible(ciblesDesOperations(s, on, e, e.heroId, (o, h) => ciblesDuFlow(s, porteurId, o, h))) : null;
}

/** L'apprenti du sort de l'effet `learnSpell` (`verdictApprentissage`), ou la raison qu'il n'y en ait pas ; `null` sans
 *  sort au catalogue. LDB 46 l.14-20 ; PUR. */
function apprentiDuSort(s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string | undefined, e: Extract<Effect, { type: 'learnSpell' }>): { sp: SpellData; who: Combatant } | { refus: RaisonDuRefus } | null {
  const cat = catalogueDu(s);
  const sp = entreeDe('spells', e.sort.id, cat);
  if (!sp) return null;
  const who = choisirHeros(s, porteurId, e.heroId, (heros) => heros.findIndex((h) => verdictApprentissage(h, sp, cat) === 'eligible'));
  if (!who) return { refus: e.heroId ? { motif: 'herosInconnu', id: e.heroId } : { motif: 'sansApprenti', sort: { id: sp.id } } };
  const verdict = verdictApprentissage(who, sp, cat);
  if (verdict === 'eligible') return { sp, who };
  return { refus: { motif: verdict === 'dejaConnu' ? 'sortDejaConnu' : 'sortInapprenable', qui: nomDe(who), sort: { id: sp.id } } };
}

/** Les cibles du souffle `e` dans le disque (`combatantsWithinRadius`) : en combat par position de chaque
 *  combattant ; hors combat, le groupe entier est à partyPos. PUR. */
function ciblesDuSouffle(s: Jeu & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'zoneBlast' }>): Combatant[] {
  const pp = s.partyPos;
  // Hors combat : on positionne virtuellement les héros à partyPos pour la géométrie d'aire partagée.
  const pool: Combatant[] = s.battle ? s.battle.combatants : s.party.filter((c) => c.kind === 'heros').map((c) => ({ ...c, pos: pp }));
  // `Effect.zoneBlast.center` n'authore que `{x,y}` (pas d'étage éditable) — hors combat, le pool
  // entier est virtuellement à `pp` (ligne ci-dessus) : le centre du souffle DOIT porter le même
  // étage que `pp`, sinon le défaut z-aware de `combatantsWithinRadius` (`center.z ?? 0`) exclut
  // le groupe dès que `pp.z` n'est pas 0 (bombe posée à l'étage, #opera). En combat, le centre
  // reste tel qu'authoré (les combattants réels portent chacun leur propre étage).
  const center = s.battle ? e.center : { ...e.center, z: pp.z };
  return combatantsWithinRadius(s.scene, center, 0, e.radius, pool, (c) => !c.dead && !bordQuiSepare(pool, undefined, c, catalogueDu(s)));
}

/** Le héros de l'effet `inflictDisease` porte-t-il déjà la maladie ? */
const porteLaMaladie = (h: Combatant, disease: string): boolean => (h.diseases ?? []).some((d) => d.id === disease);

/** La raison du refus d'un effet qui tient le Flow `flow` (`tientLeFlow`), parmi les étapes que rien ne garde. */
const refusDeCeQuiTient = (s: Jeu & Partial<CatalogueDeLaPartie>, flow: Flow, porteurId?: string): RaisonDuRefus | null => {
  if (flow.kind === 'sequence') return flow.etapes.reduce<RaisonDuRefus | null>((refus, etape) => refus ?? refusDeCeQuiTient(s, etape, porteurId), null);
  if (flow.kind !== 'effet') return null;
  const effet = EFFECT_HANDLERS[flow.effet.type] as EffectHandler;
  return effet.tientLeFlow ? effet.refusDOuverture(flow.effet, s, porteurId) : null;
};

/** La raison du refus d'ouverture du Flow `flow` sur l'état `s`, porté par le héros `porteurId` : celle de son effet
 *  (`refusDOuverture`) ; une `sequence` est refusée quand l'est une étape qui la tient (`tientLeFlow`), ou quand
 *  CHACUNE de ses étapes l'est, et dit alors le refus de la première ; `null` quand il s'ouvre, ou pour une
 *  décision (`si`, `choix`, `test`) qui se tranche au jeu. Une étape refusée ne change pas l'état : aucune ne rend
 *  jouable la suivante. PUR. */
export function refusDOuvrirLeFlow(s: Jeu & Partial<CatalogueDeLaPartie>, flow: Flow, porteurId?: string): RaisonDuRefus | null {
  if (flow.kind === 'sequence') {
    const refus = flow.etapes.map((etape) => refusDOuvrirLeFlow(s, etape, porteurId));
    return refusDeCeQuiTient(s, flow, porteurId) ?? (refus.length && refus.every((r) => r !== null) ? refus[0] : null);
  }
  return flow.kind === 'effet' ? (EFFECT_HANDLERS[flow.effet.type] as EffectHandler).refusDOuverture(flow.effet, s, porteurId) : null;
}

/** Joue `flow` sous le héros `referent`, pour toute sa compagnie, dans la séquence en cours ; le refus d'ouvrir s'écrit à
 *  l'étape. Sans `referent`, rien ne se joue. EDOC 08 l.27, l.86 ; ADE II 08 l.315-316 */
export function jouerLeFlowDeLaCompagnie(get: Get, set: SetFn, referent: Combatant | undefined, flow: Flow, label: string): { applique: Applique } {
  if (!referent) return { applique: [] };
  const refus = refusDOuvrirLeFlow(get(), flow, referent.id);
  if (!refus) jouerFlowEntier(runFlow(get, set, flow, label, { heroId: referent.id, pourSaCompagnie: true }));
  return { applique: refus ? [entreeDeRefus(refus)] : [] };
}

/** La compagnie qui pose l'objectif de l'Effet `setObjective` à poseur `poseur`, porté par le héros `porteurId` : celle de
 *  la faction du poseur qui se tient au lieu où se tient la compagnie du porteur (`porteurDuFlow`, celle du groupe sinon ;
 *  `ouSeTient`, `compagnieDeLaFactionAuLieu`) ; `undefined` sans elle, ou la compagnie du porteur en route. PUR.
 *  MyEdO/game#7115 */
function poseurDeLObjectif(s: Jeu, poseur: TenantDAuteur, porteurId: string | undefined): IdDeCompagnie | undefined {
  const ou = ouSeTient(s, porteurDuFlow(s, porteurId)?.compagnie ?? s.compagnieDuGroupe);
  return ou && 'lieu' in ou ? compagnieDeLaFactionAuLieu(s, poseur.faction.id, ou.lieu) : undefined;
}

/** Le refus de l'Effet `setObjective` à poseur `poseur`, porté par le héros `porteurId` : aucune compagnie de sa faction
 *  au lieu du porteur (`poseurDeLObjectif`) ; `null` sans poseur ou quand elle s'y tient. PUR. MyEdO/game#7115 */
const refusDuPoseur = (s: Jeu, poseur: TenantDAuteur | undefined, porteurId: string | undefined): RaisonDuRefus | null =>
  !poseur || poseurDeLObjectif(s, poseur, porteurId) !== undefined ? null : { motif: 'poseurAbsent', faction: { id: poseur.faction.id } };

/** Le montant au solde de l'Effet `setObjective` `e` porté par le héros `porteurId`, en sous de cuivre : sa formule lue
 *  (`valeurSansTirage`, sous le catalogue de la partie) sur son référent (`referentDuPorteur`), arrondie et jamais négative ; `undefined` sans montant. Lu par l'Effet et par ce qu'une offre
 *  engage (`lieuEnVue`). PUR. MyEdO/game#7017 ; MyEdO/game#7024 */
export function montantAuSoldeDeLObjectif(s: Jeu & Partial<CatalogueDeLaPartie>, e: Pick<Extract<Effect, { type: 'setObjective' }>, 'id' | 'montantAuSolde'>, porteurId: string | undefined): number | undefined {
  if (!e.montantAuSolde) return undefined;
  const referent = garanti(referentDuPorteur(s, porteurId), e.id, 'référent du montant au solde');
  return Math.max(0, Math.round(valeurSansTirage(e.montantAuSolde.brass, referent, catalogueDu(s))));
}

/** La rencontre `encounterId` de la scène courante. */
export const rencontreDeLaScene = (s: Pick<Jeu, 'scene'>, encounterId: string) => s.scene?.encounters.find((e) => e.id === encounterId);

/** Pourquoi le combat de la rencontre `encounterId` ne se lance pas, sous les camps de compagnies `camps` : la scène n'a
 *  pas cette rencontre ; la rencontre à `adversaire` sans camps, ou l'inverse ; un camp sans compagnie ; un camp du groupe
 *  nommé avec un groupe engagé (`party`) sans la compagnie du groupe ; sans camp du groupe, un camp adverse de plus que `tailleDuGroupe` membres ; une
 *  compagnie inconnue ou nommée deux fois (sans camp du groupe, celle du groupe comprise) ; sans
 *  camp du groupe, une compagnie en route, ou qui ne se tient pas à son lieu ; avec, une compagnie qui ne se tient pas au
 *  lieu de la première nommée ; une compagnie qui n'engage aucun membre ; un membre hors de son effectif
 *  (`effectifDeLaCompagnie`, `party` compris pour la compagnie du groupe), en double ou mort.
 *  `null` sinon. Verdict de `lancerLeCombat` et de l'effet `startCombat`. PUR. #5252 ; MyEdO/game#5474 ; MyEdO/game#5753 ;
 *  MyEdO/game#5221 */
export function refusDeLancerLeCombat(
  s: Pick<Jeu, 'scene' | 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe' | 'tailleDuGroupe' | 'travelPlan' | 'net'>,
  encounterId: string,
  camps?: CampsDeLaRencontre,
): RaisonDuRefus | null {
  const rencontre = rencontreDeLaScene(s, encounterId);
  if (!rencontre) return { motif: 'rencontreInconnue', id: encounterId };
  if (!camps) return rencontre.adversaire ? { motif: 'adversaireAttendu', id: encounterId } : null;
  if (!rencontre.adversaire) return { motif: 'adversaireSansEmplacement', id: encounterId };
  const { groupe, adverses } = camps;
  if (!adverses.length || groupe?.length === 0) return { motif: 'campSansCompagnie' };
  if (groupe && s.party.length && !groupe.some((e) => e.compagnie === s.compagnieDuGroupe)) return { motif: 'groupeEngage' };
  const nombre = adverses.reduce((n, a) => n + a.membres.length, 0);
  if (!groupe && nombre > s.tailleDuGroupe) return { motif: 'adversaireTropNombreux', engages: nombre, max: s.tailleDuGroupe };
  const nommees = [...(groupe ?? []), ...adverses];
  const vues = new Set<string>(groupe ? [] : [s.compagnieDuGroupe]);
  const vus = new Set<string>();
  for (const engagee of nommees) {
    const compagnie = compagnieParId(s, engagee.compagnie);
    if (!compagnie) return { motif: 'compagnieInconnue', id: engagee.compagnie };
    const qui = dataLabel(compagnie.label);
    if (vues.has(compagnie.id)) return { motif: 'compagnieEnDouble', qui };
    vues.add(compagnie.id);
    const ailleurs = groupe ? refusAutreLieu(s, nommees[0].compagnie, compagnie.id) : refusEnRoute(s) ?? refusAutreLieu(s, s.compagnieDuGroupe, compagnie.id);
    if (ailleurs) return ailleurs;
    if (!engagee.membres.length) return { motif: 'compagnieSansMembre', qui };
    for (const id of engagee.membres) {
      const membre = effectifDeLaCompagnie(s, compagnie.id).find((h) => h.id === id);
      if (!membre) return { motif: 'membreHorsReserve', id, compagnie: compagnie.id };
      if (vus.has(id)) return { motif: 'membreEnDouble', qui: nomDe(membre) };
      if (membre.dead) return { motif: 'membreMort', qui: nomDe(membre) };
      vus.add(id);
    }
  }
  return null;
}

/** Le lanceur — un acteur en jeu ou le PNJ de scène hors rencontre (`acteurOuPnjDeScene`) —, le sort et la cible de
 *  l'effet `castSpell`, ou la raison qui l'empêche. PUR. */
function lancerDeLEffet(s: Jeu & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'castSpell' }>): { caster: Combatant; spell: SpellData; target: Combatant } | { refus: RaisonDuRefus } {
  const caster = acteurOuPnjDeScene(s, e.casterId, accueilDuGroupe(s));
  if (!caster) return { refus: { motif: 'lanceurAbsent', id: e.casterId } };
  const { targetId = e.casterId } = e;
  const target = targetId === e.casterId ? caster : actorIn(s, targetId);
  if (!target) return { refus: { motif: 'cibleAbsente', id: targetId } };
  const cat = catalogueDu(s);
  const spell = entreeDe('spells', e.sort.id, cat);
  if (!spell) return { refus: { motif: 'sortAbsent', id: e.sort.id } };
  if (!peutTenter(caster, {}, cat)) return { refus: refusNePeutTenter(caster, { action: dataLabel(spell.label) }) };
  return { caster, spell, target };
}

/** Un Projectile magique hors combat n'a pas de cible à viser. PUR. */
const refusDuMissileHorsCombat = (s: Pick<Jeu, 'battle'>, spell: SpellData): RaisonDuRefus | null =>
  (!s.battle && attaqueSaCible(spell) ? { motif: 'projectileSansCible', sort: { id: spell.id } } : null);

/** Les soutiens possibles du meneur `a` sur `sujet` : en bataille non terminée, son camp (`campOf`) ; après le report et
 *  hors combat, le `groupe` du Test, par défaut le groupe engagé (`groupeEnJeu`), les bêtes nées en Personnage de ses
 *  membres qui agissent avec lui (`acteursEnJeu`), et celles qui l'assistent (`assistantsDe`), les employés de son
 *  Entreprise n'étant aucun acteur (`employesQuiAssistent`). LDB 12 l.187-196 ;
 *  ADE3 68 l.5 ; ADE3 71 l.11 ; VDM 02 l.511 ; PUR. */
export function soutiensPossibles(s: EtatDeJeu, a: Combatant, sujet: SujetDuJet, groupe: readonly Combatant[] = groupeEnJeu(s)): readonly Combatant[] {
  if (s.battle && !s.battle.over) return acteursEnJeu(s).filter((c) => campOf(c) === campOf(a) && !c.dead);
  const nees = acteursEnJeu(s).filter((c) => {
    const p = possessionEnJeu(s, c.id);
    return p?.nature === 'bete' && estNeeEnPersonnage(p) && !c.dead && groupe.some((h) => h.id === p.ownerId);
  });
  const presents = [...groupe, ...nees];
  const employes = employesQuiAssistent(a, sujet);
  const assistants = assistantsDe(a, sujet).filter((id) => !employes.includes(id) && !presents.some((c) => c.id === id));
  if (!assistants.length) return presents;
  const betes = betesSuivies(s);
  return [...presents, ...assistants.map((id) => garanti(betes.find((b) => b.id === id), id, 'bête qui assiste'))];
}

/** Les candidats du Test étendu `e`, au contexte `contexte`, dans le groupe engagé (`groupeEnJeu`), soutenus par `soutiensPossibles`, chacun à sa
 *  Difficulté et ses DR ajoutés (`bonusSL`), et le meneur proposé, ou la raison qu'il ne se joue pas : personne ne peut le tenter, ou sa `gate` le
 *  ferme au proposé (`resoudreFlowTest`). `reussite` n'y admet que le porteur du Flow `porteurId`, `parmi` que ceux qu'il nomme. L'interlocuteur du dialogue en écarte ceux qu'il refuse (`haisDeLInterlocuteur`).
 *  LDB 12 l.170-200 ; LDB 21 l.39 ; PUR. */
export function candidatsDuTestEtendu(s: Jeu & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'extendedTest' }>, { porteurId, contexte, parmi }: { porteurId?: string; contexte?: ContexteDeTest; parmi?: readonly string[] } = {}): { propose: JetDuGroupe; candidats: CandidatDuTest[] } | { refus: RaisonDuRefus } {
  const cat = catalogueDu(s);
  const decisionDe = (sujet: Combatant) => resoudreFlowTest(e, { cc: conditionCtxDe(s), sujet, groupe: s.party, catalogue: cat });
  const hais = haisDeLInterlocuteur(s);
  const groupe = candidatsDuTest({
    membres: groupeEnJeu(s).filter((h) => !hais.has(h.id) && (!e.reussite || h.id === porteurId) && (parmi?.includes(h.id) ?? true)),
    soutiens: (jeteur, sujet) => soutiensPossibles(s, jeteur, sujet),
    eligible: (aidant, jeteur, sujet) => (adjacentAuMeneur(s, jeteur, sujet, cat)?.(aidant) ?? true) && !hais.has(aidant.id),
    etendu: true,
  }, e, { difficulty: (acteur) => decisionDe(acteur).difficulty, surLeDR: (acteur: Combatant) => surLeDRDuJeteur(e, ccDuTesteur(conditionCtxDe(s), acteur, cat), cat).surLeDR ?? [], contexte }, cat);
  if (!groupe) return { refus: refusPersonneNePeutTenter(e.skill ? { skill: e.skill } : { characteristic: garanti(e.characteristic, e.type, 'Caractéristique du Test étendu') }) };
  if (!decisionDe(groupe.acteur).joue) return { refus: { motif: 'testFerme', qui: dataLabel(e.label) } };
  return { propose: groupe.propose, candidats: groupe.candidats.filter((c) => decisionDe(garanti(porteurParId(s, c.id), c.id, 'candidat du Test étendu')).joue) };
}

/** Ouvre le Test étendu `effet` sur ses candidats (`candidatsDuTestEtendu`), avec l'issue de domaine et le temps par Round
 *  que son appelant lui donne, `parmi` ceux qui le mènent et depuis le `total` acquis ; rien quand il ne se joue pas. LDB 12 l.170-200 ; CRB 076 l.115 */
export function ouvrirLeTestEtenduDuGroupe(get: Get, effet: Extract<Effect, { type: 'extendedTest' }>, reglages: Pick<PendingExtendedTest, 'outcome' | 'tentativesMax' | 'minutesParRound' | 'contexte'> & Partial<Pick<PendingExtendedTest, 'total'>> & { parmi?: readonly string[] } = {}, porteurId?: string): void {
  const e = structuredClone(effet); // #2097
  const cat = get().catalogue;
  const { parmi, ...suite } = reglages;
  const groupe = candidatsDuTestEtendu(get(), e, { porteurId, contexte: suite.contexte, parmi });
  if ('refus' in groupe) return;
  const { propose, candidats } = groupe;
  get().ouvrirLeTestEtendu({
    actorId: propose.id, label: e.label, skillLabel: garanti(testSkillLabel(e, cat), e.skill?.id ?? e.characteristic, 'Compétence ou Caractéristique du Test étendu'),
    ...(e.skill ? { skill: e.skill } : {}), ...(e.characteristic ? { characteristic: e.characteristic } : {}),
    ...cibleMesuree(propose), drCible: e.drCible, flag: e.flag, stake: e.stake ?? enjeuDuTestEtendu(cat),
    ...(propose.aidants ? { aidants: propose.aidants } : propose.support ? { support: propose.support } : {}),
    candidats, ...(e.reussite ? { outcome: { kind: 'opsDuPorteur' as const, meta: { heroId: propose.id, operationsDe: e.reussite } } } : {}), ...suite,
  });
}

/** Les héros vivants qui enfoncent la porte de l'effet `forceDoor`. EDO Append. 2 */
const enfonceursDeLaPorte = (s: Pick<Jeu, 'party'>): string[] => s.party.filter((h) => !h.dead).map((h) => h.id);

/** Le lieu de la carte où l'effet `openPort` ouvre le port. */
const lieuDuPort = (s: Pick<Jeu, 'worldMap'>, lieu: IdDeLieu) => (s.worldMap ? placeById(s.worldMap, lieu) : undefined);

/** L'atterrissage de la chute `e` refusé : un `to` où le groupe ne se pose pas. PUR. */
const refusDeLaChute = (s: Pick<Jeu, 'scene'> & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'fall' }>): RaisonDuRefus | null =>
  (e.to && s.scene && !groupePosable(s.scene, e.to, catalogueDu(s)) ? { motif: 'atterrissageImpossible' } : null);

const estBeni = (h: Combatant, cat: Catalogue) => effectiveTalents(h, cat).some((x) => x.talentId === 'beni' && (x.times ?? 1) >= 1);

/** Le héros qui fait la Petite Prière `e`, ou la raison qu'elle ne se fasse pas : option éteinte, personne pour prier,
 *  ou un Béni, qui prie normalement (`dite` : seul refus que l'effet dit au journal). LDB 25 l.22-24 ; PUR. */
function priantDeLaPetitePriere(s: Pick<Jeu, 'party'> & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'petitePriere' }>): { priant: Combatant } | { refus: RaisonDuRefus; dite?: true } {
  const cat = catalogueDu(s);
  if (!regle('priere-petites', cat)) return { refus: { motif: 'regleEteinte', regle: { id: 'priere-petites' } } };
  const priant = e.heroId ? s.party.find((h) => h.id === e.heroId && !h.dead) : s.party.find((h) => !h.dead && !estBeni(h, cat));
  if (!priant) return { refus: { motif: 'sansPriant' } };
  return estBeni(priant, cat) ? { refus: { motif: 'priantBeni', qui: nomDe(priant) }, dite: true } : { priant };
}

/** Le soigneur de l'effet `medicalAid` : sa fiche, sa Guérison, son Bonus d'Intelligence, les actes qu'il pratique
 *  (`pratiqueLActe`), leur tarif résolu (`prixHorsChoix`) et qui les paie, ou la raison qu'il ne soigne pas. LDB 09 l.30 ;
 *  LDB 10 l.184 ; LDB 75 ; PUR. */
function soigneurDuSoinPayant(s: Jeu & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'medicalAid' }>): MedicNpc | { refus: RaisonDuRefus } {
  const npc = ficheDuPnjDeScene(s, e.entityId.id, accueilDuGroupe(s));
  if (!npc) return { refus: { motif: 'medecinAbsent', id: e.entityId.id || '(aucun)' } };
  const cat = catalogueDu(s);
  if (!peutTenter(npc, {}, cat)) return { refus: refusNePeutTenter(npc, { skill: { id: HEAL_SKILL } }) };
  if (!possesses(npc, { id: HEAL_SKILL }, cat)) return { refus: { motif: 'sansCompetenceDeSoin', qui: nomDe(npc) } };
  const acts = (e.acts ?? []).filter((a) => pratiqueLActe(npc, a.act, cat))
    .map(({ act, montant }) => ({ act, ...(montant ? { montant: prixHorsChoix(s, { montant, payeur: e.portee ?? 'groupe' }).montant } : {}) }));
  if (!acts.length) return { refus: { motif: 'sansActeDeSoin', qui: nomDe(npc) } };
  return {
    id: e.entityId.id,
    label: nomDe(npc),
    skill: { id: HEAL_SKILL, value: testValue(npc, { skill: { id: HEAL_SKILL } }, undefined, cat) },
    ...(possesses(npc, { id: SOIN_AUX_ANIMAUX }, cat)
      ? { soinAnimal: testValue(npc, { skill: { id: SOIN_AUX_ANIMAUX } }, undefined, cat) } : {}),
    intBonus: bonus(effectiveChar(npc, 'intelligence', cat)),
    acts,
    ...(e.portee ? { portee: e.portee } : {}),
  };
}

/** Chaque acte du soin payant `e` sur le membre `patientId`, son tarif et son refus à l'infirmerie
 *  (`refusDeLActeALInfirmerie`), sans l'ouvrir ; sinon la raison que le soigneur ne soigne pas. PUR. */
export function actesDuSoinPayant(s: Jeu & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'medicalAid' }>, patientId: string): (MedicNpc['acts'][number] & { refus: RaisonDuRefus | null })[] | { refus: RaisonDuRefus } {
  const npc = soigneurDuSoinPayant(s, e);
  if ('refus' in npc) return { refus: npc.refus };
  const infirmerie = { ...s, medic: { npc, patientId }, pendingSurgery: null };
  return npc.acts.map((a) => ({ ...a, refus: refusDeLActeALInfirmerie(infirmerie, a.act) }));
}

/** L'objet neuf de la feuille `e`, né pour `destinataire`. PUR. */
function objetDuDon(s: Pick<Jeu, 'campaignNarratif'> & Partial<CatalogueDeLaPartie>, e: Extract<Effect, { type: 'giveTrapping' }>, idNeuf: FabriqueDId, destinataire: Combatant | undefined): ItemInstance {
  const cat = catalogueDu(s);
  const price = e.price && { gold: e.price.gold ?? 0, silver: e.price.silver ?? 0, brass: e.price.brass ?? 0 };
  return itemFromGive(
    { ...e, trappingId: e.objet?.id, spec: e.objet?.spec, price }, idNeuf, undefined, objetDuNarratif(s.campaignNarratif, cat),
    destinataire ? contexteDeNaissanceDObjet(destinataire, cat) : undefined, cat,
  );
}

/** Donne au héros `heroId`, à défaut au premier du groupe du Flow (`choisirHeros`), l'objet neuf de la feuille `e`. */
function donnerLObjet(e: Extract<Effect, { type: 'giveTrapping' }>, env: EffectEnv, heroId: string | undefined): void {
  const destinataire = env.hero(heroId);
  const etat = env.get();
  const cat = catalogueDu(etat);
  const ne = objetDuDon(etat, e, etat.forgerUnId, destinataire ?? undefined);
  const ecrit = destinataire ? ecrireLeGrimoire(ne, jetsDeLIdentite(ne.uid), cat) : ne;
  const it = e.heroId ? ecrit : quitterSonPorteur(ecrit, undefined, cat);
  // Butin magique : qualités ajoutées, objet non identifié, aura connue. ADE II 04 l.43-52 ; LDB 10 l.336
  if (e.identified === false) it.identified = false;
  if (e.magicKnown) it.magicKnown = true; // aura détectée en fenêtre de loot → suit l'objet
  if (e.detectTriedBy) it.detectTriedBy = [...e.detectTriedBy];
  if (e.appraiseTriedDay != null) it.appraiseTriedDay = e.appraiseTriedDay;
  if (e.recolte) {
    const recolte = { le: etat.gameTime, ...(e.recolte === 'conservee' ? { conservee: true as const } : {}) };
    it.recolte = { ...recolte, etat: etatDeLaRecolte(recolte, etat.gameTime, cat) };
  }
  const who = env.mutateHero(heroId, (h) => avecObjet(h, it, cat)); // arrive NON équipé
  env.get().ecrireAuJournal(who
    ? entreeDeFait(who, faitDePossession(who, objetPossede(it, cat), unitesDeLObjet(it)), sourceDuLot({ label: env.label }))
    : entreeDeConsequencePerdue({ libelle: libelleEffet('giveTrapping') }, 'cible'), env.porteurId);
}

/** Les échecs de Faim ou de Soif que l'aventure impose, un par jour, leurs dés à la porte (`appliquerLEchecDePrivation`).
 *  LDB 18 l.340-342 ; CRB 037 l.65-67 */
const infligerLaPrivation = (besoin: Besoin) => (e: Extract<Effect, { type: 'inflictHunger' | 'inflictThirst' }>, env: EffectEnv): void => {
  const sorties = env.targets(e.target ?? 'groupe', e.heroId).map((c) => appliquerLEchecDePrivation(env.get, env.set, c, besoin, Math.max(1, e.days ?? 1)));
  if (!sorties.length) return;
  env.set(touchActors(env.get()));
  for (const l of sorties.flatMap((s) => s.applique)) env.get().ecrireAuJournal(l, env.porteurId);
  const steps = sorties.flatMap((s) => s.insert);
  if (steps.length) openSequence(env.get, env.set, { title: t(besoin === 'faim' ? 'prov.faim' : 'prov.soif'), icon: 'drapeau/affame', purpose: 'test', steps });
};

/**
 * REGISTRE des effets — source unique des fabriques, de leur application et de la validation des références.
 */
export const EFFECT_HANDLERS: EffectHandlerMap = {
  // ── Narration ──────────────────────────────────────────────────────────
  journal: {
    group: 'Narration', label: libelleEffet('journal'), icon: 'journal/detail',
    make: () => ({ type: 'journal', desc: undefined, descRef: undefined, adapteDe: undefined }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      const s = env.get(), qui = env.porteurId === undefined ? undefined : membreParId(s, env.porteurId);
      if (e.nouvelles && qui && s.tourDeCampagne) {
        const faits = nouvellesDuMonde(s, e.nouvelles, 1 + (e.uneParDR ? Math.max(0, env.issue?.sl ?? 0) : 0), true);
        s.ecrireAuJournal({ sorte: 'nouvelles', acteur: { id: qui.id, nom: nomDe(qui) }, faits }, qui.id);
      } else if (e.desc) s.ecrireAuJournal({ ...entreeDeNarration(dataLabel(e.desc)), ...(env.activite && qui ? { acteur: { id: qui.id, nom: nomDe(qui) } } : {}) }, env.porteurId);
    },
  },
  document: {
    group: 'Narration', label: libelleEffet('document'), icon: 'fichier/document',
    make: () => ({ type: 'document', documentId: '' }),
    refusDOuverture: (e, s) => (documentDuNarratif(s.campaignNarratif)(e.documentId) ? null : { motif: 'documentInconnu', id: e.documentId }),
    // EDO 02 l.89-95 : chaque document remis se lit avant la suite, refermé par sa sortie (`fenetreFermer('document')`) qui la rejoue.
    apply: (e, env) => {
      const doc = documentDuNarratif(env.get().campaignNarratif)(e.documentId);
      if (!doc) { console.warn(`document : document inconnu « ${e.documentId} ».`); return; }
      env.get().remettreLeDocument({ genre: 'auteur', title: doc.titre, text: doc.prose, documentId: doc.id, ...(doc.source ? { source: structuredClone(doc.source) } : {}) }); // #2097
    },
  },
  revealClue: {
    group: 'Narration', label: libelleEffet('revealClue'), icon: 'interface/rechercher',
    make: () => ({ type: 'revealClue', indiceId: '' }),
    refusDOuverture: (e, s) => {
      const ind = indiceDuNarratif(s.campaignNarratif)(e.indiceId);
      return ind && revealClue(s.clues, ind, s.gameTime, e.stade) === s.clues ? { motif: 'indiceSansNouveau', qui: dataLabel(ind.titre) } : null;
    },
    apply: (e, env) => {
      const ind = indiceDuNarratif(env.get().campaignNarratif)(e.indiceId);
      if (!ind) { console.warn(`revealClue : indice inconnu « ${e.indiceId} ».`); return; }
      const before = env.get().clues[e.indiceId];
      const clues = revealClue(env.get().clues, ind, env.get().gameTime, e.stade);
      if (clues === env.get().clues) return;
      env.set({ clues });
      env.get().ecrireAuJournal(entreeDePiste({ genre: 'indice', issue: before?.statut === 'refute' ? 'reactive' : before ? 'precise' : 'revele', indice: { id: e.indiceId, nom: dataLabel(ind.titre) } }), env.porteurId);
    },
  },
  discreditClue: {
    group: 'Narration', label: libelleEffet('discreditClue'), icon: 'interface/interdit',
    make: () => ({ type: 'discreditClue', indiceId: '' }),
    refusDOuverture: (e, s) => {
      const ind = indiceDuNarratif(s.campaignNarratif)(e.indiceId);
      return ind && discreditClue(s.clues, ind, s.gameTime) === s.clues ? { motif: 'indiceSansNouveau', qui: dataLabel(ind.titre) } : null;
    },
    apply: (e, env) => {
      const ind = indiceDuNarratif(env.get().campaignNarratif)(e.indiceId);
      if (!ind) { console.warn(`discreditClue : indice inconnu « ${e.indiceId} ».`); return; }
      const clues = discreditClue(env.get().clues, ind, env.get().gameTime);
      if (clues === env.get().clues) return;
      env.set({ clues });
      env.get().ecrireAuJournal(entreeDePiste({ genre: 'indice', issue: 'ecarte', indice: { id: e.indiceId, nom: dataLabel(ind.titre) } }), env.porteurId);
    },
  },
  startDialogue: {
    group: 'Narration', label: libelleEffet('startDialogue'), icon: 'journal/dialogue',
    make: () => ({ type: 'startDialogue', dialogue: { id: '' } }),
    refusDOuverture: (e, s) => (e.speakerId ? refusDInteragir(s, e.speakerId.id) : null),
    apply: (e, env) => {
      const scene = env.get().scene;
      const dlg = scene && dialoguesDeLaScene(scene).get(e.dialogue.id);
      if (dlg) env.set({ dialogue: ouvrirDialogue(env.get(), dlg, e.speakerId?.id) });
    },
    ouvreDialogue: (e) => e.dialogue.id,
  },
  endDialogue: {
    group: 'Narration', label: libelleEffet('endDialogue'), icon: 'interface/fermer',
    make: () => ({ type: 'endDialogue' }),
    refusDOuverture: (_e, s) => (s.dialogue ? null : { motif: 'aucunDialogue' }),
    apply: (_e, env) => {
      if (env.get().dialogue) env.get().avancerLeTemps(TIME_COST.dialogue); // clôture d'une conversation ≈ dialogue min
      env.set({ dialogue: null });
    },
  },
  setFlag: {
    group: 'Narration', label: libelleEffet('setFlag'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'setFlag', flag: '', value: true }),
    refusDOuverture: sansRefus,
    apply: (e, env) => ecrireLeDrapeau(env.get, env.set, env.porteurId, e.cible ? `${e.flag}:${cleDeLaCible(e.cible.designee)}` : e.flag, e.value ?? true),
  },
  // États de campagne (#2539, registre `narratif.etats`) : forme et valeur contrôlées au chargement.
  poserEtat: {
    group: 'Narration', label: libelleEffet('poserEtat'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'poserEtat', etat: '', valeur: '' }),
    refusDOuverture: sansRefus,
    apply: (e, env) => env.set((s: Jeu) => ({ etats: { ...s.etats, [e.etat]: e.valeur } })),
  },
  designerHeros: {
    group: 'Narration', label: libelleEffet('designerHeros'), icon: 'navigation/point-d-entree',
    make: () => ({ type: 'designerHeros', etat: '' }),
    // EDO 02 l.91 : décision de GROUPE (`pendingDesignationHeros`, modale `designationHeros`) refermée
    // par son choix (`designationHeros.heros`) ou, sans héros vivant, par sa sortie, qui rejouent la suite.
    refusDOuverture: (_e, s) => refusDeLaDesignation(s),
    apply: (e, env) => { env.get().ouvrirLaDesignation({ etat: e.etat, ...(e.invite ? { invite: e.invite } : {}) }); },
  },
  setObjective: {
    group: 'Narration', label: libelleEffet('setObjective'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'setObjective', id: '', titre: '', desc: '' }),
    refusDOuverture: (e, s, porteurId) => refusDuPoseur(s, e.poseur, porteurId),
    apply: (e, env) => {
      // Le patron de `document` : la même résolution que le refus, rien de posé sans elle. MyEdO/game#7115
      const poseur = e.poseur && poseurDeLObjectif(env.get(), e.poseur, env.porteurId);
      if (e.poseur && poseur === undefined) { console.warn(`setObjective : aucun poseur de la faction « ${e.poseur.faction.id} » au lieu du porteur.`); return; }
      const texte = garanti(e.desc, e.id, 'texte de l’objectif matérialisé');
      // Re-poser la même clé remplace l'objectif et le remonte en fin de pile. #238 ; MyEdO/game#7017
      const hasSched = e.afterMinutes != null || e.afterDays != null || e.atDate != null || e.atHour != null || e.atMinute != null;
      const { gameTime, catalogue } = env.get();
      const deadline = hasSched ? scheduleAt(gameTime, e, catalogue) : undefined;
      const porteur = porteurDuFlow(env.get(), env.porteurId);
      const montantAuSolde = montantAuSoldeDeLObjectif(env.get(), e, env.porteurId);
      const paie = {
        ...(poseur ? { poseur } : {}),
        ...(montantAuSolde === undefined ? {} : { montantAuSolde }),
      };
      const tenue = e.pendantJours === undefined ? {} : { tenue: { minutes: e.pendantJours * MINUTES_PER_DAY } };
      poserLObjectif(env.get, env.set, { id: e.id, titre: e.titre, text: texte, deadline, ...(e.quand ? { quand: e.quand } : {}), ...(porteur ? { porteur } : {}), ...paie, ...(e.auSolde ? { auSolde: e.auSolde } : {}), ...tenue, ...(e.intrigue ? { intrigue: ouvrirLIntrigue(e.intrigue) } : {}), ...(e.mandat ? { mandat: e.mandat } : {}), ...(e.vers ? { vers: e.vers } : {}), ...(e.enRetrait ? { enRetrait: true } : {}) });
    },
  },
  poserAmbition: {
    group: 'Narration', label: libelleEffet('poserAmbition'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'poserAmbition', ambitionId: '' }),
    // Une Ambition de groupe va au porteur du Flow, la partie sans héros. LDB 05 l.816 ; MyEdO/game#7020
    refusDOuverture: (e, s, porteurId) => {
      const ambition = ambitionsDeLaPartie(s.campaignNarratif, catalogueDu(s)).get(e.ambitionId);
      return ambition && sorteDe(ambition, s).portee === 'groupe' ? null : refusSansHeros(s, porteurId, e.heroId);
    },
    apply: (e, env) => {
      const ambition = garanti(ambitionsDeLaPartie(env.get().campaignNarratif, env.get().catalogue).get(e.ambitionId), e.ambitionId, 'Ambition de la partie');
      const designe = e.heroId ?? env.porteurId;
      const personnelle = sorteDe(ambition, env.get()).portee === 'heros';
      const heros = personnelle ? env.hero(designe) : undefined;
      if (personnelle && !heros) return;
      const porteur = porteurDeLaSorte(env.get(), sorteDe(ambition, env.get()), heros?.id ?? designe);
      if (e.ambitionQuittee) quitterLesEtapes(env.set, garanti(ambitionsDeLaPartie(env.get().campaignNarratif, env.get().catalogue).get(e.ambitionQuittee), e.ambitionQuittee, 'Ambition de la partie').etapes, porteur);
      poserLesEtapes(env.get, env.set, ambition, porteur);
    },
  },
  clearObjective: {
    group: 'Narration', label: libelleEffet('clearObjective'), icon: 'interface/fermer',
    make: () => ({ type: 'clearObjective' }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      // Les objectifs du porteur du Flow (`porteurDuFlow`), comme `setObjective`. MyEdO/game#7105
      const porteur = porteurDuFlow(env.get(), env.porteurId);
      solderLesObjectifs(env.get, env.set, env.get().objectives.filter((o) => memeCleDObjectif(o, { id: e.id ?? o.id, porteur })));
    },
  },
  setLight: {
    group: 'Narration', label: libelleEffet('setLight'), icon: 'scene/lumiere',
    make: () => ({ type: 'setLight', level: 0.3 }),
    refusDOuverture: sansRefus,
    apply: (e, env) => { env.set({ lightLevel: Math.max(0, Math.min(1, e.level)) }); }, // mise en scène (Lot L) : niveau borné [0,1]
  },
  setDoor: {
    group: 'Narration', label: libelleEffet('setDoor'), icon: 'outil-de-carte/porte',
    make: () => ({ type: 'setDoor', x: 0, y: 0, side: 'N', open: true }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      env.set((s: Jeu) => {
        if (!s.scene) return {};
        const z = e.z ?? 0;
        const tentee = e.attempted === undefined ? s.scene : setDoorTentee(s.scene, e.x, e.y, e.side, z, e.attempted);
        const revelee = e.revealed === undefined ? tentee : setDoorRevealed(tentee, e.x, e.y, e.side, z, e.revealed);
        return { scene: e.open === undefined ? revelee : setDoorOpen(revelee, e.x, e.y, e.side, z, e.open) };
      });
    },
  },
  moveEntity: {
    group: 'Narration', label: libelleEffet('moveEntity'), icon: 'voyage/a-pied',
    make: () => ({ type: 'moveEntity', id: { id: '' } }),
    refusDOuverture: (e, s) => (s.scene?.entities.some((x) => x.id === e.id.id) ? null : { motif: 'entiteAbsente', id: e.id.id }),
    apply: (e, env) => {
      const sc = env.get().scene;
      if (!sc) return;
      const ent = sc.entities.find((x) => x.id === e.id.id);
      if (!ent) return; // entité introuvable → no-op
      // Un navire posé emporte ce qui est à son bord (`porterLeNavire`) ; ce qu'une autre entité porte la suit, et ce
      // qui ne tient plus sur elle (une autre couche) retombe au sol.
      if (e.to && estEntiteDeNavire(ent, env.get().catalogue)) porterLeNavire(env.get, env.set, ent.id, { pos: { x: e.to.x, y: e.to.y }, facing: ent.facing });
      else if (e.to) {
        env.set({ scene: deplacerLEntite(sc, e.id.id, e.to, env.get().catalogue) });
      }
      if (e.remove) removeEntity(env.get, env.set, e.id.id); // APRÈS le repositionnement (fuite-puis-disparition)
    },
  },
  engagerAGages: {
    group: 'Récompenses', label: libelleEffet('engagerAGages'), icon: 'interface/ajouter',
    make: (cat) => ({ type: 'engagerAGages', personne: personneSemee(cat) }),
    tientLeFlow: true,
    refusDOuverture: (e, s, porteurId) => {
      const cat = catalogueDu(s);
      const { personne } = e;
      if (personne !== 'expert' && 'entite' in personne) {
        const ent = s.scene?.entities.find((x) => x.id === personne.entite.id);
        const engagement = ent && engagementDuPersonnage(ent, cat);
        return engagement ? refusDeRecruter(s, engagement, e.compagnie?.id, auxConditionsDe(personne)) : { motif: 'entiteAbsente', id: personne.entite.id };
      }
      if (personne !== 'expert') return refusDeRecruter(s, engagementDeLaPersonne(personne, cat), e.compagnie?.id, A_GAGES);
      const preneur = porteurId === undefined ? undefined : membreParId(s, porteurId);
      if (!preneur) return { motif: 'aucuneCible' };
      return preneur.expertConnu ? refusDeRecruter(s, engagementDeLExpert(preneur.expertConnu, cat), e.compagnie?.id, A_GAGES) : { motif: 'sansExpert', qui: nomDe(preneur) };
    },
    apply: (e, env) => {
      const refus = EFFECT_HANDLERS.engagerAGages.refusDOuverture(e, env.get(), env.porteurId);
      if (refus) return void env.get().ecrireAuJournal(entreeDeRefus(refus));
      const { catalogue } = env.get();
      if (e.personne === 'expert') return engagerLExpert(env.get, env.set, garanti(env.porteurId, e.type, 'preneur'), e.compagnie?.id);
      const { personne } = e;
      if ('entite' in personne) {
        const { id } = personne.entite;
        const engagement = engagementDuPersonnage(garanti(env.get().scene?.entities.find((x) => x.id === id), id, e.type), catalogue, personne.nom);
        const connus = new Set(env.get().party.map((h) => h.id));
        if (!engagement || !recruterLeHeros(env.get, env.set, engagement, e.compagnie?.id, auxConditionsDe(personne))) return;
        removeEntity(env.get, env.set, id);
        // La personne engagée finit sa conversation sous l'identité du héros qu'elle est devenue.
        const [heros] = env.get().party.filter((h) => !connus.has(h.id));
        const { dialogue } = env.get();
        if (heros && dialogue?.speakerId === id) env.set({ dialogue: { ...dialogue, speakerId: heros.id } });
        return;
      }
      if (!recruterLeHeros(env.get, env.set, engagementDeLaPersonne(personne, catalogue), e.compagnie?.id, A_GAGES) || !e.lieu) return;
      const { lieu, etablissement } = refDeLieuDe(e.lieu);
      ecrireLaCarte(env.get, env.set, (carte) => {
        const place = placeById(carte, lieu);
        const quitte = place?.services?.find((sv) => sv.id === etablissement);
        return place && quitte ? majLieu(carte, lieu, etablissementEcrit(place, avecLeDepart(quitte, personne, catalogue))) : carte;
      });
    },
    refs: (e, { catalogue = catalogueDuProcessus() }) => {
      if (e.personne === 'expert' || 'entite' in e.personne) return [];
      const refus = refusDeLaFiche(engagementDeLaPersonne(e.personne, catalogue).fiche, catalogue);
      return refus ? [{ level: 'error', message: `Engager à gages « ${e.personne.profil.id} » : ${humanizeRefus(refus, catalogue)}` }] : [];
    },
  },
  engendrer: {
    group: 'Narration', label: libelleEffet('engendrer'), icon: 'navigation/des',
    make: (cat) => {
      const id = premierOffert(collectionDuCatalogue('generateurs', cat), 'Générateur semé par un effet neuf');
      return { type: 'engendrer', generateur: { id }, ...(entreeDe('generateurs', id, cat)?.sortie.genre === 'pnj' ? { entityId: { id: '' } } : {}) };
    },
    refusDOuverture: (e, s) => refusDEngendrer(s, e),
    apply: (e, env) => {
      const refus = refusDEngendrer(env.get(), e);
      if (refus) return void env.get().ecrireAuJournal(entreeDeRefus(refus));
      engendrer(env.get, env.set, e, env.porteurId);
    },
  },
  intriguer: {
    group: 'Narration', label: libelleEffet('intriguer'), icon: 'journal/dialogue',
    make: (cat) => ({ type: 'intriguer', acte: { id: premierOffert(collectionDuCatalogue('methodesDIntrigue', cat).flatMap((m) => m.actes), 'Acte d’intrigue semé par un effet neuf') } }),
    refusDOuverture: (e, s, porteurId) => refusDIntriguer(s, e, porteurId),
    apply: (e, env) => intriguer(env.get, env.set, e, env.porteurId),
  },
  playSfx: {
    group: 'Narration', label: libelleEffet('playSfx'), icon: 'son/volume',
    make: () => ({ type: 'playSfx', id: '' }),
    refusDOuverture: sansRefus,
    // Le son est un ÉVÉNEMENT (`EVT.SFX`) que l'hôte joue (`state/audioWiring`). Coop : `applyEffects`
    // tourne côté HÔTE, le son ponctuel scripté ne sonne donc que chez lui.
    apply: (e) => { bus.emit(EVT.SFX, { id: e.id }); },
  },

  // ── Récompenses ────────────────────────────────────────────────────────
  giveTrapping: {
    group: 'Récompenses', label: libelleEffet('giveTrapping'), icon: 'objet/divers',
    make: () => ({ type: 'giveTrapping', custom: '' }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId),
    apply: (e, env) => donnerLObjet(e, env, e.heroId),
  },
  givePossession: {
    group: 'Récompenses', label: libelleEffet('givePossession'), icon: 'objet/divers',
    make: (cat) => ({ type: 'givePossession', nature: 'bete', ref: { id: creatureSemee(cat), type: 'creature' } }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId) ?? (e.auLieu && positionDuGroupe(s) === null ? { motif: 'horsDesLieux' } : null),
    apply: (e, env) => {
      const owner = env.hero(e.heroId ?? env.porteurId);
      if (!owner) return;
      const tirage = tirageDuDon(e);
      if (tirage) {
        return pousserUnDeDuMonde(env.get, env.set, 'possessionDe', tirage, env.porteurId ?? owner.id, {
          possessionATirer: flowFromEffects([e]), flowPorteur: porteurDeLEnv(env) ?? { heroId: owner.id },
          ...(env.label !== undefined ? { flowLabel: env.label } : {}),
        });
      }
      // La possession au choix se résout à la composition de l'Activité (`flowDeLActivite`).
      const r = garanti(e.ref, 'givePossession', 'référence résolue avant la pose (`flowDeLActivite`)');
      // Le `type` de la référence choisit la variante : un véhicule ou un navire, ou le vivant (`LivingRef`) de sa nature.
      const ici = positionDuGroupe(env.get());
      const location: PossessionLocation = e.auLieu && ici ? { kind: 'au-lieu', ref: { lieu: ici.lieu } } : { kind: 'avec-son-proprietaire' };
      const commun = { ownerId: owner.id, location, items: [] };
      const nature = e.nature === 'serviteur' ? 'serviteur' : 'bete';
      const input = ((): PossessionInput => {
        if ('custom' in r) return { nature, ref: r, ...commun };
        switch (r.type) {
          case 'vehicle': return possessionNeuve(r, commun, env.get().gameTime, env.get().catalogue);
          case 'creature':
            return { nature, ref: { id: r.id }, ...(e.jeune && nature === 'bete' ? { jeune: true as const } : {}), ...commun };
        }
      })();
      const uid = ajouterLaPossession(env.get, env.set, input);
      const nom = possessionLabel({ ...input, uid } as Possession, env.get().catalogue);
      env.get().ecrireAuJournal(entreeDeFait(owner, faitDePossession(owner, { possession: { id: uid, nom } }, 1)), env.porteurId);
    },
    // La bête ou le serviteur donné est une RÉFÉRENCE : sa fiche (monture de combat, `spawnEnemy`) s'y lit (#1882).
    refs: (e, ctx) => (e.parmi ?? [e.ref]).flatMap((r): ReturnType<NonNullable<EffectHandler['refs']>> => {
      if (!r || 'custom' in r) return [];
      switch (r.type) {
        case 'creature':
          return entreeDe('creatures', r.id, catalogueDu(ctx)) ? [] : [{ level: 'error', message: `Possession → créature inexistante « ${r.id || '(aucune)'} »` }];
        case 'vehicle':
          return entreeDe('vehicles', r.id, catalogueDu(ctx)) ? [] : [{ level: 'error', message: `Possession → véhicule inexistant « ${r.id || '(aucun)'} »` }];
      }
    }),
  },
  learnSpell: {
    group: 'Récompenses', label: libelleEffet('learnSpell'), icon: 'magie/puissance',
    make: () => ({ type: 'learnSpell', sort: { id: '' }, heroId: '' }),
    refusDOuverture: (e, s, porteurId) => { const a = apprentiDuSort(s, porteurId, e); return a && 'refus' in a ? a.refus : null; },
    apply: (e, env) => {
      // LDB 46 l.14-20, #1702, #2312.
      const a = apprentiDuSort(env.get(), env.porteurId, e);
      if (!a) return;
      if ('refus' in a) return void env.get().ecrireAuJournal(entreeDeRefus(a.refus), env.porteurId);
      const { sp, who } = a;
      env.mutateHero(who.id, (h) => { const apprenti = { ...h }; retenirLeSort(apprenti, sp, undefined, env.get().catalogue); return apprenti; });
      env.get().ecrireAuJournal(entreeDeFait(who, faitDAcquis(who, { quoi: 'sort', sort: { id: sp.id } }, false)), env.porteurId);
    },
  },
  petitePriere: {
    group: 'Récompenses', label: libelleEffet('petitePriere'), icon: 'foi/priere',
    make: () => ({ type: 'petitePriere', reward: EMPTY_FLOW }),
    refusDOuverture: (e, s) => { const p = priantDeLaPetitePriere(s, e); return 'refus' in p ? p.refus : null; },
    apply: (e, env) => jouerLaPetitePriere(env, e),
  },
  sessionEnd: {
    group: 'Récompenses', label: libelleEffet('sessionEnd'), icon: 'journal/detail',
    make: () => ({ type: 'sessionEnd' }),
    refusDOuverture: sansRefus,
    // La fin de séance est celle du porteur du Flow (`porteurDuFlow`) : seule la partie en a une. MyEdO/game#7093
    apply: (_e, env) => { if (porteurDuFlow(env.get(), env.porteurId) === undefined) terminerLaSeance(env.get, env.set); },
  },
  openCharacterCreator: {
    group: 'Récompenses', label: libelleEffet('openCharacterCreator'), icon: 'interface/ajouter',
    make: () => ({ type: 'openCharacterCreator' }),
    refusDOuverture: sansRefus,
    apply: () => { bus.emit(EVT.HEROS_A_CREER); }, // l'hôte ouvre son assistant de création, nouveau héros
  },
  restoreFortune: {
    group: 'Récompenses', label: libelleEffet('restoreFortune'), icon: 'ressource/chance',
    make: () => ({ type: 'restoreFortune' }),
    refusDOuverture: sansRefus,
    apply: (_e, env) => {
      // LDB 17 l.41 ; CRB 076 l.73
      const { catalogue } = env.get();
      const source = { libelle: libelleEffet('restoreFortune') };
      const membres = membresDeLaCompagnieDuGroupe(env.get());
      const faits = membres.flatMap((h) => {
        const { fait } = restoreFortune(h, catalogue);
        return fait ? [entreeDeFait(h, fait, source)] : [];
      });
      env.set((s: Jeu) => ecrireActeur(s, membres.map((h) => h.id), (h) => restoreFortune(h, catalogue).heros));
      env.get().ecrireAuJournal(faits, env.porteurId);
    },
  },
  grantFavor: {
    group: 'Récompenses', label: libelleEffet('grantFavor'), icon: 'interface/balance',
    make: () => ({ type: 'grantFavor', level: 'mineure', owedTo: '', desc: '' }),
    refusDOuverture: (e, s) => refusSansCible(effectTargets(s, 'heros', e.heroId)),
    apply: (e, env) => {
      // Faveur de départ de campagne ou octroi narratif (#509) — cible : héros désigné, sinon le
      // premier héros vivant (`env.targets` : même défaut que les autres Effets `heros`).
      const hero = env.targets('heros', e.heroId)[0];
      if (hero) env.get().accorderLaFaveur(hero.id, e.level, e.owedTo, garanti(e.desc, e.owedTo, 'texte de la Faveur matérialisé'), 'due');
    },
  },

  leverLaRuine: {
    group: 'Navigation', label: libelleEffet('leverLaRuine'), icon: 'scenario/siege',
    make: () => ({ type: 'leverLaRuine', lieu: { id: LIEU_NEUF } }),
    refusDOuverture: sansRefus,
    apply: (e, env) => { env.get().ecrireAuJournal(leverAuLieu(env.get, env.set, 'ruinesAnnoncees', e.lieu.id), env.porteurId); },
  },

  leverLeBlocus: {
    group: 'Navigation', label: libelleEffet('leverLeBlocus'), icon: 'voyage/ancre',
    make: () => ({ type: 'leverLeBlocus', lieu: { id: LIEU_NEUF } }),
    refusDOuverture: sansRefus,
    apply: (e, env) => { env.get().ecrireAuJournal(leverAuLieu(env.get, env.set, 'blocus', e.lieu.id), env.porteurId); },
  },

  franchirLaGarde: {
    group: 'Navigation', label: libelleEffet('franchirLaGarde'), icon: 'action/attaquer',
    make: (cat) => ({ type: 'franchirLaGarde', activite: { id: gardeSemee(cat) } }),
    refusDOuverture: sansRefus,
    apply: (e, env) => { env.get().franchirLaGarde(e.activite.id); },
  },

  // ── Afflictions ────────────────────────────────────────────────────────
  ops: {
    group: 'Afflictions', label: libelleEffet('ops'), icon: 'mecanique/modificateur',
    make: () => ({ type: 'ops', on: 'groupe', ops: [{ op: 'wounds', amount: 5 }] }),
    refusDOuverture: (e, s, porteurId) => refusDesOps(s, e, porteurId),
    apply: (feuilleAuthoree, env) => {
      // EffectOp : applique les GameOps (vocabulaire mécanique des sorts) à la cible de SCÈNE
      // (`groupe`/`heros`, défaut `groupe`). `applyLeafOps` = SOURCE UNIQUE : contexte de FEUILLE
      // (untilTime/label bakés par un consommable — la branche d'un `test` suspendu garde sa durée)
      // + programmation des ops `delayed`.
      const horsCible = messageOpHorsDeSaCible(feuilleAuthoree);
      if (horsCible) throw new Error(horsCible);
      cibleJouable(feuilleAuthoree);
      // Refusée AVANT tout `set` (aucune op de la feuille, aucun dé posé) : la série s'ouvre hors bataille, une à la fois.
      if (feuilleAuthoree.ops.some(estOpDAttaquesSubies) && rencontreEngagee(env.get())) throw new Error(t('eff.attaquesSubiesSerieEngagee'));
      const e = resoudreLesOpsDuMonde(env, feuilleAuthoree);
      if (!e) return;
      jouerLaFeuille(env, e);
    },
    // Un contenu de scène fautif se refuse dans l'ÉDITEUR (`validateScene`), avec le MÊME message
    // que la levée du marcheur.
    refs: (e) => {
      const on = e.on ?? 'groupe';
      if (!estCibleDeScene(on)) return [{ level: 'error', message: messageCibleHorsScene(e, on) }];
      const horsCible = messageOpHorsDeSaCible(e);
      return horsCible ? [{ level: 'error', message: horsCible }] : [];
    },
  },
  zoneBlast: {
    group: 'Afflictions', label: libelleEffet('zoneBlast'), icon: 'magie/zone',
    make: () => ({ type: 'zoneBlast', center: { x: 0, y: 0 }, radius: 2, ops: [{ op: 'wounds', amount: { dice: { n: 1, sides: 10, plus: 15 } } }] }),
    refusDOuverture: (e, s) => refusSansCible(ciblesDuSouffle(s, e)),
    apply: (e, env) => {
      const etat = env.get();
      const targets = ciblesDuSouffle(etat, e);
      if (!targets.length) return;
      // La géométrie se lit sur le pool ci-dessus ; les Effets s'appliquent à l'acteur en jeu par id (`actorIn`, #4860).
      jouerSurLesCibles(env, targets.map((c) => actorIn(env.get(), c.id) ?? c), { type: 'ops', ops: e.ops });
    },
    refs: (e, ctx) => {
      const out: EffectRefIssue[] = [];
      if (!ctx.within(e.center.x, e.center.y)) out.push({ level: 'warn', message: `Souffle de zone : centre (${e.center.x},${e.center.y}) hors de la carte` });
      if (!e.ops?.length) out.push({ level: 'error', message: `Souffle de zone : aucun effet mécanique` });
      if (e.radius < 0) out.push({ level: 'error', message: `Souffle de zone : rayon négatif` });
      return out;
    },
  },
  fall: {
    group: 'Afflictions', label: libelleEffet('fall'), icon: 'journal/chute',
    make: () => ({ type: 'fall', target: 'groupe', metres: 4 }),
    refusDOuverture: (e, s) => refusDeLaChute(s, e),
    apply: (e, env) => {
      // LDB 15 l.80-84 ; CRB 037 l.45. Le dé de chaque tombant passe par la PORTE (#1508, `ouvrirChute`).
      const targets = env.targets(e.target, e.heroId);
      const m = Math.max(0, e.metres);
      // `to` pose le groupe hors combat ou les combattants ciblés en combat.
      // Hors combat, l'atterrissage du groupe est une POSE : `poserLeGroupe` (déclencheurs, cap du groupe).
      // Un `to` où le groupe ne se pose pas (faute d'authoring, levée par `refs`) REFUSE l'Effet entier.
      const refus = refusDeLaChute(env.get(), e);
      if (refus) return void refuserGeste(env.get, env.set, refus);
      const sc = env.get().scene;
      const surLaFile = !!env.get().battle && !apresLeReport(env.get());
      if (e.to && surLaFile && sc) for (const c of targets) {
        const { battle, forgerUnId, catalogue } = env.get();
        journaliser(env.get, env.set, emporterHorsDuBord(battle!, c, { idNeuf: forgerUnId, catalogue }), 'etat', { actorId: c.id });
        placerLeCouple(battle, sc, c, e.to, catalogue);
      }
      if (e.to && !surLaFile) poserLeGroupe(env.get, env.set, e.to);
      if (targets.length) {
        env.set(touchActors(env.get()));
        if (m > 0) for (const c of targets) ouvrirChute(env.get, env.set, c, m);
      }
    },
    refs: (e, ctx) => {
      if (!e.to) return [];
      if (!ctx.within(e.to.x, e.to.y)) return [{ level: 'error', message: `Chute : atterrissage (${e.to.x},${e.to.y}) hors de la carte` }];
      const z = e.to.z ?? 0;
      return ctx.walkable(e.to.x, e.to.y, z) ? [] : [{ level: 'error', message: `Chute : atterrissage (${e.to.x},${e.to.y}, étage ${z}) sur une case non marchable` }];
    },
  },
  inflictDisease: {
    group: 'Afflictions', label: libelleEffet('inflictDisease'), icon: 'medical/infection',
    make: (cat) => ({ type: 'inflictDisease', disease: collectionDuCatalogue('maladies', cat)[0]?.id ?? '', heroId: '' }),
    refusDOuverture: (e, s: Jeu & Partial<CatalogueDeLaPartie>, porteurId) => {
      const cible = choisirHeros(s, porteurId, e.heroId);
      if (!cible) return { motif: 'aucuneCible' };
      return porteLaMaladie(cible, e.disease) ? { motif: 'maladieDejaPortee', qui: nomDe(cible), maladie: { id: e.disease } } : null;
    },
    apply: (e, env) => {
      // LDB 20 l.10-14, l.127-129
      const cible = env.hero(e.heroId);
      if (!cible) return;
      const { catalogue } = env.get();
      const contractee = { ...cible };
      avecLesDus(env.get, env.set, (ouvrir) => {
        const applique = applyContraction(contractee, e.disease, false, ouvrir, dayIndex(env.get().gameTime), undefined, catalogue);
        if (!applique.length) return;
        const dz = garanti(contractee.diseases?.find((d) => d.id === e.disease), e.disease, 'maladie contractée');
        env.mutateHero(cible.id, (h) => ({ ...h, diseases: [...(h.diseases ?? []), structuredClone(dz)] }));
        for (const l of applique) env.get().ecrireAuJournal(l, env.porteurId);
        // VISIBLE (le journal seul ne suffit pas) : effet d'AUTEUR → révélation témoin.
        const disease = refLabel('maladies', { id: e.disease }, undefined, catalogue);
        env.pushReveal({ kind: 'effet', title: t('eff.titreDeMaladie', { disease }), lines: applique, subjectId: cible.id });
      });
    },
  },
  inflictHunger: {
    group: 'Afflictions', label: libelleEffet('inflictHunger'), icon: 'drapeau/affame',
    make: () => ({ type: 'inflictHunger', days: 1, target: 'groupe' }),
    refusDOuverture: (e, s) => refusSansCible(effectTargets(s, e.target ?? 'groupe', e.heroId)),
    apply: infligerLaPrivation('faim'),
  },
  inflictThirst: {
    group: 'Afflictions', label: libelleEffet('inflictThirst'), icon: 'drapeau/affame',
    make: () => ({ type: 'inflictThirst', days: 1, target: 'groupe' }),
    refusDOuverture: (e, s) => refusSansCible(effectTargets(s, e.target ?? 'groupe', e.heroId)),
    apply: infligerLaPrivation('soif'),
  },
  exposureNight: {
    group: 'Afflictions', label: libelleEffet('exposureNight'), icon: 'repos/froid',
    make: () => ({ type: 'exposureNight', kind: 'froid', count: 2, target: 'groupe' }),
    refusDOuverture: (e, s) => refusSansCible(effectTargets(s, e.target ?? 'groupe', e.heroId)),
    apply: (e, env) => {
      // LDB 18 l.326-334
      const kind = e.kind;
      const cat = env.get().catalogue;
      const { bande, applique } = exposureWaveBand(env.targets(e.target ?? 'groupe', e.heroId), {
        route: 'exposition-nocturne', volet: kind, difficulte: DIFFICULTE_PAR_DEFAUT, vagues: Math.max(1, e.count ?? 2), etape: null,
        stake: stakeRef('nuit', 'exposition-nocturne', undefined, cat),
      }, cat);
      if (applique.length) { env.set(touchActors(env.get())); applique.forEach((l) => env.get().ecrireAuJournal(l, env.porteurId)); }
      if (bande.length) openSequence(env.get, env.set, { title: t(kind === 'froid' ? 'eff.expoFroidTitre' : 'eff.expoChaleurTitre'), icon: 'repos/froid', purpose: 'test', steps: bande });
    },
  },
  inflictTrauma: {
    group: 'Afflictions', label: libelleEffet('inflictTrauma'), icon: 'journal/critique',
    make: (cat) => ({ type: 'inflictTrauma', trauma: { id: sequelleSemee(cat) }, location: 'jambeD', heroId: '' }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId),
    apply: (e, env) => {
      const cible = env.hero(e.heroId);
      if (!cible) return;
      const depuis = cible.traumas?.length ?? 0;
      const faits = infligerLeTrauma(env.get, env.set, cible, e);
      faits.forEach((f) => env.get().ecrireAuJournal(f, env.porteurId));
      env.pushReveal({ kind: 'effet', title: t('eff.titreDeCritique'), lines: faits, subjectId: cible.id });
      ouvrirLesEcheances(env.get, env.set, garanti(actorIn(env.get(), cible.id), cible.id, 'blessé'), depuis);
    },
  },
  inflictNightmares: {
    group: 'Afflictions', label: libelleEffet('inflictNightmares'), icon: 'drapeau/peur',
    make: () => ({ type: 'inflictNightmares', heroId: '' }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId),
    apply: (e, env) => {
      // Trauma « Cauchemars » (LDB 21 l.95) posé sur un héros (défaut : le premier).
      const who = env.mutateHero(e.heroId, (h) => ({ ...h, nightmares: true }));
      if (who) env.get().ecrireAuJournal(entreeDeFait(who, { genre: 'psychologie', cible: who.id, camp: campOf(who), trauma: 'cauchemars', valeur: 1 }, { libelle: libelleEffet('inflictNightmares') }), env.porteurId);
    },
  },
  ambitionLost: {
    group: 'Afflictions', label: libelleEffet('ambitionLost'), icon: 'journal/ambition-brisee',
    make: () => ({ type: 'ambitionLost', heroId: '' }),
    refusDOuverture: (e, s: Jeu & Partial<CatalogueDeLaPartie>, porteurId) =>
      (e.ambitionId !== undefined || acquisitionPsychoActive(catalogueDu(s)) ? refusSansHeros(s, porteurId, e.heroId) : { motif: 'regleEteinte', regle: { id: 'psycho-acquisition-optionnelle' } }),
    apply: (e, env) => {
      // ADE II 09 l.21
      const cible = env.hero(e.heroId);
      if (!cible || (e.ambitionId !== undefined && !perdreLAmbition(env.get, env.set, e.ambitionId, cible.id))) return;
      testerLeTrauma(env.get, env.set, cible);
    },
  },
  inflictPsychology: {
    group: 'Afflictions', label: libelleEffet('inflictPsychology'), icon: 'drapeau/peur',
    make: () => ({ type: 'inflictPsychology', kind: 'peur', indice: 1, label: 'Une vision terrifiante', target: 'groupe' }),
    refusDOuverture: (e, s) => refusSansCible(exposesALaPsychologie(effectTargets(s, e.target ?? 'groupe', e.heroId), catalogueDu(s))),
    apply: (e, env) => {
      // Source de Peur/Terreur SCÉNIQUE (apparition, présage) : MÊME cascade de Tests de Calme que la
      // Psychologie de rencontre (`openScriptedPsych`, applier 'psychologieDeRencontre' partagé) — jamais un jet
      // silencieux. Frénésie s'octroie déjà via `ops`/`grantPsychTrait` (capacité, pas une affliction testée).
      const heroes = env.targets(e.target ?? 'groupe', e.heroId);
      openScriptedPsych(env.get, env.set, e.kind, Math.max(1, e.indice ?? 1), e.label || t('eff.sceneDePsychologie'), heroes);
    },
  },
  corruptionExposure: {
    group: 'Afflictions', label: libelleEffet('corruptionExposure'), icon: 'navigation/mutation',
    make: () => ({ type: 'corruptionExposure', level: 'mineure', nature: 'physique', heroId: '' }),
    refusDOuverture: (e, s: Jeu & Partial<CatalogueDeLaPartie>, porteurId) => {
      const cat = catalogueDu(s);
      return corruptionTarget(s, e.heroId || porteurId, cat) ? null : { motif: 'aucuneCible' };
    },
    apply: (e, env) => {
      // LDB 19 l.29 ; VDM 05 l.269
      const hero = corruptionTarget(env.get(), e.heroId || env.porteurId, env.get().catalogue);
      if (!hero) return;
      const lignes = jouerDesOps(env.get, env.set, hero, [{ op: 'corruptionExposure', level: e.level, nature: e.nature }],
        { idNeuf: env.get().forgerUnId, auteurId: null, ...(env.label !== undefined && { label: env.label }) });
      if (lignes.length) {
        env.set(touchActors(env.get()));
        lignes.forEach((l) => env.get().ecrireAuJournal(l, env.porteurId));
      }
    },
  },
  giveSin: {
    group: 'Afflictions', label: libelleEffet('giveSin'), icon: 'interface/balance',
    make: () => ({ type: 'giveSin', amount: 1, heroId: '' }),
    refusDOuverture: (e, s, porteurId) => refusSansHeros(s, porteurId, e.heroId),
    apply: (e, env) => {
      // Points de Péché (LDB 40 l.25) : sanction d'auteur, 1 à 3 selon la gravité — appliquée par
      // l'op `sinMod` (COUTURE UNIQUE du Péché, partagée avec les issues d'Activité ACE).
      // Cible : héros désigné, sinon le premier sachant Prier (le Péché vise un Bienheureux).
      const amount = Math.max(1, e.amount ?? 1);
      const cible = env.hero(e.heroId, premierPriant);
      if (!cible) return;
      const apres = { ...cible };
      const lines = applyOps(apres, [{ op: 'sinMod', amount }], { idNeuf: env.get().forgerUnId, auteurId: null, now: env.get().gameTime });
      env.mutateHero(cible.id, (h) => ({ ...h, sinPoints: apres.sinPoints, dernierPeche: apres.dernierPeche }));
      for (const l of lines) env.get().ecrireAuJournal(l, env.porteurId);
    },
  },
  waterExposure: {
    group: 'Afflictions', label: libelleEffet('waterExposure'), icon: 'voyage/vague',
    make: () => ({ type: 'waterExposure', mode: 'ingestion', target: 'heros' }),
    refusDOuverture: (e, s) => refusSansCible(effectTargets(s, e.target ?? 'heros', e.heroId)),
    apply: (e, env) => openWaterExposure(env.get, env.set, env.targets(e.target ?? 'heros', e.heroId), e),
  },

  // ── Temps & repos ──────────────────────────────────────────────────────
  rest: {
    group: 'Temps & repos', label: libelleEffet('rest'), icon: 'repos/lit',
    make: () => ({ type: 'rest', days: 1 }),
    refusDOuverture: (_e, s) => refusDuReposClos(s),
    apply: (e, env) => {
      // Repos déclenché par l'éditeur (trigger/dialogue) : ouvre la MODALE DE NUIT (couchage +
      // pitance par héros, prix RAW, bilan globalisé). `lodging` non renseigné dans l'effet ⇒
      // défaut maison (arbitrage de contexte, cf. `placesOfKind`).
      ouvrirLeRepos(env.get, env.set, { places: placesOfKind(e.lodging ?? 'maison'), lieu: sceneLieu(env.get), quality: e.quality, days: e.days ?? 1 });
    },
  },
  interlude: {
    group: 'Temps & repos', label: libelleEffet('interlude'), icon: 'temps/calendrier',
    make: () => ({ type: 'interlude', weeks: 1 }),
    refusDOuverture: (_e, s) => refusDeLInterlude(s),
    apply: (e, env) => {
      // « Entre deux aventures » (LDB 22-23) — via l'action store (pas d'import direct : cycle).
      env.get().ouvrirLInterlude(e.weeks ?? 1);
    },
  },
  confierUneActivite: {
    group: 'Temps & repos', label: libelleEffet('confierUneActivite'), icon: 'temps/calendrier',
    make: (cat) => ({
      type: 'confierUneActivite', activite: { id: '' },
      executant: personneSemee(cat),
    }),
    refusDOuverture: (e, s, porteurId) => (s.interlude ? refusDeConfier(s, porteurId ?? meneurDuMonde(s)?.id, e) : { motif: 'horsDInterlude' }),
    apply: (e, env) => {
      const refus = EFFECT_HANDLERS.confierUneActivite.refusDOuverture(e, env.get(), env.porteurId);
      if (refus) return void env.get().ecrireAuJournal(entreeDeRefus(refus));
      const employeur = env.porteurId ?? garanti(meneurDuMonde(env.get()), e.type, 'meneur du groupe').id;
      ouvrirLeTravailPaye(env.get, env.set, e, employeur, dataLabel(env.label, t('eff.titreDeFlux')));
    },
    refs: (e, { catalogue = catalogueDuProcessus() }) =>
      fautesDeLActiviteConfiee(e, catalogue).map((faute) => ({ level: 'error', message: `Activité confiée « ${e.activite.id} » : ${faute}` })),
  },
  seFaireAider: {
    group: 'Temps & repos', label: libelleEffet('seFaireAider'), icon: 'temps/calendrier',
    make: (cat) => ({ type: 'seFaireAider', carriere: { id: premierOffert(collectionDuCatalogue('careers', cat), 'Carrière semée par un effet neuf') }, aide: { kind: 'sequence', etapes: [] } }),
    refusDOuverture: (_e, s) => (s.interlude ? null : { motif: 'horsDInterlude' }),
    apply: (e, env) => {
      const refus = EFFECT_HANDLERS.seFaireAider.refusDOuverture(e, env.get(), env.porteurId);
      if (refus) return void env.get().ecrireAuJournal(entreeDeRefus(refus));
      const employeur = env.porteurId ?? garanti(meneurDuMonde(env.get()), e.type, 'meneur du groupe').id;
      ouvrirLeTravailPaye(env.get, env.set, e, employeur, dataLabel(env.label, t('eff.titreDeFlux')));
    },
  },
  setTime: {
    group: 'Temps & repos', label: libelleEffet('setTime'), icon: 'temps/heure',
    make: () => ({ type: 'setTime', phase: 'nuit' }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      // Saut EN AVANT jusqu'à la prochaine occurrence de la phase/heure visée (le temps ne recule jamais).
      // `phase` ⊕ `hour` (XOR porté par `setTimeSchema`, defs-scenes/effets.ts).
      const s = env.get();
      const target = e.phase !== undefined
        ? ancreDePhase(collectionDuCatalogue('calendarPhases', s.catalogue), e.phase)
        : (e.hour ?? 0) * 60 + (e.minute ?? 0);
      s.avancerLeTemps(minutesUntilNext(s.gameTime, target));
    },
  },
  delayedEffect: {
    group: 'Temps & repos', label: libelleEffet('delayedEffect'), icon: 'interface/attendre',
    make: () => ({ type: 'delayedEffect', afterMinutes: 60, flow: EMPTY_FLOW, cancelFlag: '' }),
    refusDOuverture: (e, s, porteurId) => (e.auProchainInterlude ? refusDeDifferer(s, porteurId ?? meneurDuMonde(s)?.id, e.flow) : null),
    apply: (e, env) => {
      if (e.auProchainInterlude) {
        const heroId = env.porteurId ?? garanti(meneurDuMonde(env.get()), e.type, 'meneur du groupe').id;
        mettreEnAttente(env.set, { genre: 'differe', heroId, flow: e.flow, label: dataLabel(env.label, t('eff.titreDeFlux')), ...(e.cancelFlag ? { cancelFlag: e.cancelFlag } : {}) });
        return;
      }
      // Échéance absolue (minute `gameTime`), résolue par `scheduleAt` (engine/clock — source unique).
      const { gameTime, catalogue } = env.get();
      const executeAt = scheduleAt(gameTime, e, catalogue);
      env.set((s: Jeu) => avecLaMinuterie(s, { executeAt, flow: e.flow, cancelFlag: e.cancelFlag }, porteurDuFlow(s, env.porteurId)?.compagnie));
    },
  },

  // ── Navigation ─────────────────────────────────────────────────────────
  transition: {
    group: 'Navigation', label: libelleEffet('transition'), icon: 'navigation/point-d-entree',
    make: () => ({ type: 'transition', scene: { id: '' }, entry: '' }),
    refusDOuverture: (e) => refusDeQuitterLaScene(e.scene.id),
    apply: (e, env) => {
      const cur = env.get();
      if (cur.scene && !refusDeQuitterLaScene(e.scene.id)) env.set({ previousScene: { id: cur.scene.id, pos: { ...cur.partyPos } } });
      env.get().quitterLaScene(e.scene.id, e.entry);
    },
    refs: (e, ctx) => ctx.sceneIds.has(e.scene.id) ? [] : [{ level: 'error', message: `Effet → scène inexistante « ${e.scene.id} »` }],
  },
  transitionBack: {
    group: 'Navigation', label: libelleEffet('transitionBack'), icon: 'interface/revenir',
    make: () => ({ type: 'transitionBack' }),
    refusDOuverture: (_e, s) => (s.previousScene ? null : { motif: 'aucuneSceneDOrigine' }),
    apply: (_e, env) => {
      const prev = env.get().previousScene;
      if (prev) {
        env.set({ previousScene: null });
        env.get().quitterLaScene(prev.id, undefined, prev.pos);
      }
    },
  },
  openWorldMap: {
    group: 'Navigation', label: libelleEffet('openWorldMap'), icon: 'voyage/cosmopolite',
    make: () => ({ type: 'openWorldMap' }),
    refusDOuverture: (_e, s) => refusDOuvrirLaCarte(s),
    apply: (_e, env) => { env.get().ouvrirLaCarte(); }, // « Partir en voyage » depuis une porte/route de la scène (#T2)
  },
  setVessel: {
    group: 'Navigation', label: libelleEffet('setVessel'), icon: 'voyage/ancre',
    make: (cat) => ({
      type: 'setVessel',
      navire: { id: premierOffert(collectionDuCatalogue('vehicles', cat).filter((v) => v.ship), 'Navire semé par un effet neuf') },
      morale: jaugeDuMoral(cat).base,
    }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      // Pose le NAVIRE DE CAMPAGNE (`state.vessel`) — comme le champ de scénario `ContenuDeScenario.vessel`,
      // mais authorable. Jauges neuves (`jaugesNeuves`), le Moral au score authoré ; coque intacte sauf `hull*` authoré.
      const cat = env.get().catalogue;
      const v = entreeDe('vehicles', e.navire.id, cat);
      if (!v?.ship) return;
      const jauges = jaugesNeuves('navire', env.get().gameTime, cat);
      const moral = jaugeDuMoral(cat);
      const uid = env.get().forgerUnId('navire');
      env.set({
        vessel: {
          uid,
          vehicleId: e.navire.id,
          ...(e.label?.trim() ? { label: e.label.trim() } : {}), // #230 — nom d'instance (affichage)
          jauges: e.morale == null ? jauges : { ...jauges, [moral.id]: { ...jauges[moral.id], score: e.morale } },
          ...(e.hullMax != null ? { wounds: { current: e.hullCurrent ?? e.hullMax, max: e.hullMax } } : {}),
          ...(e.saboteurDR != null ? { saboteurDR: e.saboteurDR } : {}),
          ...(e.waterLitres != null ? { waterLitres: Math.max(0, e.waterLitres) } : {}),
          ...(e.vivre && e.provisions != null ? { provisions: embarquerDesVivres([], e.vivre.id, e.provisions, env.get().gameTime) } : {}),
          ...(e.crew && e.crew.length ? { crew: e.crew.filter((h) => h.roleId && h.count > 0) } : {}),
          ...quaiDuGroupe(env.get(), { vehicleId: e.navire.id }, conditionCtxDe(env.get()), cat),
        },
      });
      env.get().ecrireAuJournal(entreeDeGeste(null, { verbe: 'prendreLeNavire', navire: { id: uid, nom: dataLabel(e.label?.trim() || v.label) } }), env.porteurId);
    },
  },
  adjustVessel: {
    group: 'Navigation', label: libelleEffet('adjustVessel'), icon: 'voyage/ancre',
    make: (cat) => ({ type: 'adjustVessel', morale: jaugeDuMoral(cat).base }),
    refusDOuverture: (_e, s) => (s.vessel ? null : { motif: 'sansNavire' }),
    apply: (e, env) => {
      const vessel = env.get().vessel;
      if (!vessel) { env.get().ecrireAuJournal(entreeDeConsequencePerdue({ libelle: libelleEffet('adjustVessel') }, 'navire'), env.porteurId); return; }
      const source = sourceDuLot({ label: libelleEffet('adjustVessel') });
      const avant = navireVise(env.get())?.coque;
      const next: typeof vessel = { ...vessel };
      const nom = e.label?.trim();
      if (nom && nom !== vessel.label) {
        next.label = nom;
        if (avant) env.get().ecrireAuJournal(entreeDeFait(avant, { genre: 'designation', cible: avant.id, camp: campOf(avant), valeur: 0, designe: { quoi: 'nom', nom: dataLabel(nom) } }, source), env.porteurId);
      }
      if (e.saboteurDR != null) next.saboteurDR = clampSaboteurDR(e.saboteurDR);
      if (e.waterLitres != null) next.waterLitres = Math.max(0, e.waterLitres);
      if (e.vivre && e.provisions != null) {
        // Valeur absolue d'auteur : l'écart s'embarque daté de maintenant, ou se retire du lot le plus vieux au plus jeune.
        const lots = vessel.provisions ?? [];
        const ecart = e.provisions - rationsDuVivre(lots, e.vivre.id);
        next.provisions = ecart >= 0 ? embarquerDesVivres(lots, e.vivre.id, ecart, env.get().gameTime) : retirerDuVivre(lots, e.vivre.id, -ecart);
      }
      if (e.crew && e.crew.length) next.crew = e.crew.filter((h) => h.roleId && h.count > 0);
      // Blessures de coque, valeurs ABSOLUES d'auteur (#308) : l'écart des Blessures courantes passe par la porte du navire
      // (`appliquerAuNavire`), qui en dit le fait, puis le maximum s'écrit en muet (`setVesselHull`).
      const hullMax = e.hullMax ?? vessel.wounds?.max ?? env.get().travelPlan?.vehicle?.wounds.max;
      const hasHullWrite = hullMax != null && (e.hullMax != null || e.hullCurrent != null);
      env.set({ vessel: next });
      const coque = navireVise(env.get())?.coque;
      const sabotage = (next.saboteurDR ?? 0) - clampSaboteurDR(vessel.saboteurDR ?? 0);
      if (coque && sabotage) env.get().ecrireAuJournal(entreeDeFait(coque, faitDeJauge(coque, 'sabotage', sabotage, next.saboteurDR ?? 0), source), env.porteurId);
      const eau = (next.waterLitres ?? 0) - (vessel.waterLitres ?? 0);
      if (coque && eau) env.get().ecrireAuJournal(entreeDeFait(coque, faitDeChargement(coque, 'eauDouce', eau, next.waterLitres ?? 0), source), env.porteurId);
      if (coque) env.get().ecrireAuJournal(faitsDesVivres(coque, vessel.provisions ?? [], next.provisions ?? [], source, env.get().catalogue), env.porteurId);
      if (coque && e.morale != null) env.get().ecrireAuJournal(varierLaJaugeDuNavire(env.get, env.set, coque, jaugeDuMoral(env.get().catalogue), e.morale - scoreDuMoral(vessel.jauges, env.get().catalogue), source), env.porteurId);
      const ajustement = (next.crew ?? []).reduce((n, h) => n + h.count, 0) - (vessel.crew ?? []).reduce((n, h) => n + h.count, 0);
      if (coque && ajustement) {
        env.get().ecrireAuJournal(entreeDeFait(coque, faitDEquipage(coque, 'ajustement', ajustement, espacesDEquipageOccupes(env.get(), next, env.get().catalogue), effectifNominal(next, env.get().catalogue)), source), env.porteurId);
      }
      if (hasHullWrite) {
        const cible = Math.max(0, Math.min(e.hullCurrent ?? hullMax, hullMax));
        const ecart = cible - (vessel.wounds?.current ?? hullMax);
        if (ecart) {
          appliquerAuNavire(env.get, env.set, {
            type: 'ops', on: 'navire',
            ops: [ecart < 0 ? { op: 'wounds', amount: -ecart, ignoreTB: true, ignoreAP: true } : { op: 'heal', amount: ecart }],
          }, { idNeuf: env.get().forgerUnId, auteurId: null, label: libelleEffet('adjustVessel') }).forEach((l) => env.get().ecrireAuJournal(l, env.porteurId));
        }
        setVesselHull(env.get, env.set, cible, hullMax);
      }
    },
  },

  // ── Combat & social ────────────────────────────────────────────────────
  startCombat: {
    group: 'Combat & social', label: libelleEffet('startCombat'), icon: 'action/attaquer',
    make: () => ({ type: 'startCombat', encounter: { id: '' } }),
    refusDOuverture: (e, s) => refusDeLancerLeCombat(s, e.encounter.id),
    apply: (e, env) => { env.get().lancerLeCombat(e.encounter.id); },
  },
  startPursuit: {
    group: 'Combat & social', label: libelleEffet('startPursuit'), icon: 'voyage/a-pied',
    make: (cat) => ({ type: 'startPursuit', partyRole: 'fleeing', distance: 4, skill: { id: 'athletisme' }, foes: [{ id: creatureSemee(cat) }] }),
    refusDOuverture: (e, s) => refusDeLaPoursuite(s.party, e.foes),
    apply: (e, env) => { startGroundPursuit(env.get, env.set, { partyRole: e.partyRole, distance: e.distance, escapeAt: e.escapeAt, skill: e.skill.id, foes: e.foes, encounter: e.encounter?.id, rattrapes: e.rattrapes, policy: e.policy }); },
    refs: (e, ctx) => {
      const cat = catalogueDu(ctx);
      const issues: EffectRefIssue[] = [];
      if (!e.foes?.length) issues.push({ level: 'error', message: 'Poursuite : aucun adversaire' });
      // Chaque adversaire est une RÉFÉRENCE : c'est sur la fiche que se lisent son Mouvement et sa
      // valeur de Test — une référence cassée n'a aucune stat à offrir.
      for (const f of e.foes ?? []) {
        if ('id' in f && !entreeDe('creatures', f.id, cat)) {
          issues.push({ level: 'error', message: `Poursuite → créature inexistante « ${f.id || '(aucune)'} »` });
        }
      }
      return issues;
    },
  },
  startMassBattle: {
    group: 'Combat & social', label: libelleEffet('startMassBattle'), icon: 'outil-de-carte/depart',
    make: () => ({ type: 'startMassBattle', battle: { puissanceAlliee: 50, puissanceEnnemie: 50, plannedRounds: 3 } }),
    refusDOuverture: (_e, s) => refusDAmorcerLaBataille(s),
    apply: (e, env) => { env.get().amorcerLaBataille(e.battle); }, // ouvre l'écran de bataille sur le spec authoré (ADE II 08)
  },
  openMerchant: {
    group: 'Combat & social', label: libelleEffet('openMerchant'), icon: 'marchand/panier',
    make: () => ({ type: 'openMerchant', entityId: { id: '' } }),
    refusDOuverture: (e, s) => refusDuMarchand(s, e.entityId.id),
    apply: (e, env) => { env.get().ouvrirLeMarchand(e.entityId.id); }, // ouvre la boutique de l'entité (Marchand inclus dans un dialogue, #2)
  },
  ouvrirLEtablissement: {
    group: 'Combat & social', label: libelleEffet('ouvrirLEtablissement'), icon: 'navigation/point-d-entree',
    make: () => ({ type: 'ouvrirLEtablissement', ecran: 'repos' }),
    refs: (e) => (e.etablissement ? [] : [{ level: 'error', message: 'Effet → aucun établissement du lieu désigné' }]),
    refusDOuverture: (e, s) => (e.etablissement ? ECRANS_D_ETABLISSEMENT[e.ecran].refus(s, e.etablissement.id, e.compagnie?.id) : { motif: 'etablissementNonDesigne' }),
    apply: (e, env) => { if (e.etablissement) ECRANS_D_ETABLISSEMENT[e.ecran].ouvrir(env.get, env.set, e.etablissement.id, e); },
  },
  offrirDesRecrues: {
    group: 'Combat & social', label: libelleEffet('offrirDesRecrues'), icon: 'interface/ajouter',
    make: () => ({ type: 'offrirDesRecrues', profil: '', label: 'Candidats' }),
    refusDOuverture: (e, s) => refusDOffrirDesRecrues(s, e.profil),
    apply: (e, env) => { offrirDesRecrues(env.get, env.set, e.profil, e.label); },
  },
  developper: {
    group: 'Narration', label: libelleEffet('developper'), icon: 'navigation/atelier',
    make: () => ({ type: 'developper', cible: { lieu: { id: LIEU_NEUF } } }),
    refs: (e) => (e.cible ? [] : [{ level: 'error', message: 'Effet → aucun établissement à développer désigné' }]),
    // Sans `cible` : la composition de l'interlude la remplit et juge son refus (`refusDeLaComposition`).
    refusDOuverture: (e, s) => (e.cible ? refusDeDevelopper(s, refDeLieuDe(e.cible)) : null),
    apply: (e, env) => { if (e.cible) developper(env.get, env.set, refDeLieuDe(e.cible), e.entreprise, e.releve?.source); },
  },
  batir: {
    group: 'Narration', label: libelleEffet('batir'), icon: 'navigation/atelier',
    make: (cat) => ({ type: 'batir', sortes: [sorteSemee(cat) ?? ''] }),
    // `sortes` : la composition de l'interlude choisit la sorte et juge son refus (`refusDeLaComposition`).
    refusDOuverture: (e, s) => (e.sorte ? refusDeBatir(s, e.sorte.id) : null),
    apply: (e, env) => { if (e.sorte) for (const entree of batir(env.get, env.set, e.sorte.id, e.niveau ?? 1, env.porteurId, { ...(e.benediction ? { benediction: e.benediction } : {}), ...(e.dieu ? { dieu: e.dieu } : {}) }, e.entreprise)) env.get().ecrireAuJournal(entree, env.porteurId); },
  },
  recolter: {
    group: 'Récompenses', label: libelleEffet('recolter'), icon: 'magie/composante',
    make: () => ({ type: 'recolter', coutEnDR: tableTotale(AVAILABILITIES, () => 1) }),
    refusDOuverture: sansRefus,
    apply: (e, env) => {
      const preneur = env.hero(env.porteurId);
      if (!preneur) return;
      const herbes = herbesARecolter(env.get(), sitesAUneJournee(env.get()));
      if (!ouvrirLaRecolte(env.get, env.set, preneur.id, { dr: env.issue?.sl ?? 0, herbes, coutEnDR: e.coutEnDR })) {
        env.get().ecrireAuJournal({ sorte: 'recolteVide', preneur: nomDe(preneur) }, env.porteurId);
      }
    },
  },
  chasser: {
    group: 'Récompenses', label: libelleEffet('chasser'), icon: 'action/tirer',
    make: (cat) => ({ type: 'chasser', activite: { id: chasseSemee(cat) }, tests: 1 }),
    refusDOuverture: (e, s, porteurId) => {
      const cat = catalogueDu(s);
      const chasseur = choisirHeros(s, porteurId, porteurId);
      const def = activityById(e.activite.id, cat);
      if (!chasseur || !def) return { motif: 'aucuneCible' };
      if (e.domaine && chasseur.casier?.gravite) return { motif: 'repondDUnDelit', qui: nomDe(chasseur) };
      return refusCandidatActivite(chasseur, def, cat) ?? null;
    },
    apply: (e, env) => {
      const chasseur = env.hero(env.porteurId);
      if (!chasseur) return;
      const porteur: PorteurDuFlow = { heroId: chasseur.id, ...(env.source === undefined ? {} : { source: env.source }), ...(env.activite === undefined ? {} : { activite: env.activite }) };
      openChoice(env.get, env.set, { ...choixDeChasse(env.get(), idDansLaSequence(env.get, CHASSE, 'test'), chasseur, porteur, e), title: env.label ?? libelleEffet('chasser'), purpose: 'test' });
    },
  },
  openPort: {
    group: 'Navigation', label: libelleEffet('openPort'), icon: 'voyage/ancre',
    make: () => ({ type: 'openPort', lieu: { id: LIEU_NEUF } }),
    refusDOuverture: (e, s) => (lieuDuPort(s, e.lieu.id) ? null : { motif: 'lieuInconnu', id: e.lieu.id }),
    apply: (e, env) => {
      // SOURCE UNIQUE avec l'accostage en mer (`finishSeaDay`) : `openPortAt` (noyau/seaVoyageFlow).
      const place = lieuDuPort(env.get(), e.lieu.id);
      if (!place) return;
      openPortAt(env.get, env.set, place);
    },
  },
  openTavernGames: {
    group: 'Combat & social', label: libelleEffet('openTavernGames'), icon: 'navigation/des',
    make: () => ({ type: 'openTavernGames' }),
    refusDOuverture: (_e, s: Jeu & Partial<CatalogueDeLaPartie>) => refusDOuvrirLaTaverne(catalogueDu(s)),
    // Option facultative : sans effet si éteinte (comme interlude). Le PROPOSEUR est celui qui PARLE
    // (`state.dialogue.speakerId`, posé par l'interaction ou `startDialogue`) quand son entité offre
    // une partie (`SceneEntity.tavernGame`) : la table s'ouvre alors sur SON offre. Aucun PNJ n'est
    // nommé ici — tout proposeur en hérite, et une ouverture hors dialogue reste générique.
    apply: (e, env) => {
      const { catalogue: cat, dialogue, scene, campaignNarratif } = env.get();
      if (refusDOuvrirLaTaverne(cat)) return;
      const parle = dialogue?.speakerId;
      const propose = parle && tavernNpcOffers(scene, presetDuNarratif(campaignNarratif), objetDuNarratif(campaignNarratif, cat), cat).some((o) => o.id === parle);
      ouvrirLesJeux(env.get, env.set, propose ? parle : undefined, e.jeu);
    },
  },
  medicalAid: {
    group: 'Combat & social', label: libelleEffet('medicalAid'), icon: 'medical/soins-payants',
    // tarif par défaut : « aide médicale 4-6 pistoles » (LDB 75) → 5 pa
    make: () => ({ type: 'medicalAid', acts: [{ act: 'blessures', montant: { brass: 60 } }], entityId: { id: '' } }),
    refusDOuverture: (e, s) => { const soigneur = soigneurDuSoinPayant(s, e); return 'refus' in soigneur ? soigneur.refus : refusDeSoins(s, undefined, soigneur); },
    apply: (e, env) => { openMedicalAidEffect(env.get, env.set, e); }, // soins payants d'un PNJ : ouvre son infirmerie (actes tarifés)
    // Le soigneur PORTE ses stats (LDB 09 l.30) ; un soigneur absent de la scène, le parse le refuse
    // (`PERSONNAGES_DE_LA_SCENE`).
    refs: (e, ctx) => {
      if (!ctx.entityIds.has(e.entityId.id)) return [];
      const npc = ctx.npcSheet(e.entityId.id);
      const cat = catalogueDu(ctx);
      if (!npc) return [{ level: 'error', message: `Soins payants → le PNJ « ${e.entityId.id} » n'a aucune fiche (ni réf de bestiaire, ni profil, ni preset)` }];
      if (!possesses(npc, { id: HEAL_SKILL }, cat)) return [{ level: 'error', message: `Soins payants → le PNJ « ${e.entityId.id} » ne possède pas la Compétence Guérison` }];
      return (e.acts ?? []).filter((a) => !pratiqueLActe(npc, a.act, cat)).map((a) => ({ level: 'error', message: `Soins payants → le PNJ « ${e.entityId.id} » ne pratique pas l'acte « ${a.act} » (Talent Chirurgie)` }));
    },
  },
  castSpell: {
    group: 'Combat & social', label: libelleEffet('castSpell'), icon: 'magie/puissance',
    make: () => ({ type: 'castSpell', casterId: '', sort: { id: '' }, mode: 'jet' }),
    // Le lancer garanti ne passe pas par `refusDuLancer` (`lancerLeSortGaranti`). #98
    refusDOuverture: (e, s) => {
      const lancer = lancerDeLEffet(s, e);
      if ('refus' in lancer) return lancer.refus;
      if (e.mode === 'forcerLaReussite') return null;
      return refusDuMissileHorsCombat(s, lancer.spell) ?? refusDuLancer(s, lancer.caster, lancer.target, lancer.spell);
    },
    apply: (e, env) => {
      const { get, set } = env;
      const lancer = lancerDeLEffet(get(), e);
      if ('refus' in lancer) return void env.get().ecrireAuJournal(entreeDeRefus(lancer.refus), env.porteurId);
      const { spell, target } = lancer;
      const forcer = e.mode === 'forcerLaReussite';
      const missile = forcer ? null : refusDuMissileHorsCombat(get(), spell);
      if (missile) return void refuserGeste(get, set, missile);
      // Le PNJ de scène incante hébergé : ses écritures et ses étapes le trouvent parmi les acteurs en jeu.
      const caster = hebergerLePnjGarde(get, set, get().scene?.id, lancer.caster);
      if (forcer) {
        // Exécuteur déclaré par `combat/enchainement` (table `lancerLeSortGaranti`). #98
        for (const line of tablesPosees().lancerLeSortGaranti(get, set, caster, target, spell.id)) env.get().ecrireAuJournal(line, env.porteurId);
      } else tablesPosees().lancerLeSort(get, set, caster, target, spell.id);
      libererLesPnjsHeberges(get, set);
    },
    // Un PNJ de la scène incante de sa fiche : un sort que son profil imprime (`sortsImprimes`), sinon un sort des listes
    // qu'elle ouvre (`refusDesSortsChoisis`) ; son Talent se juge à l'incantation (`refusDuLancer`).
    refs: (e, ctx) => {
      if (!e.casterId) return [{ level: 'error', message: 'Effet Incanter : lanceur manquant' }];
      if (!ctx.entityIds.has(e.casterId)) return [];
      const npc = ctx.npcSheet(e.casterId);
      if (!npc) return [{ level: 'error', message: `Incanter → le PNJ « ${e.casterId} » n'a aucune fiche (ni réf de bestiaire, ni profil, ni preset)` }];
      const cat = catalogueDu(ctx);
      const imprimes = sortsImprimes(npc.porteurDeFiche, cat);
      const refus = !imprimes
        ? refusDesSortsChoisis(npc, [e.sort.id], cat) ?? null
        : imprimes.includes(e.sort.id)
          ? undefined
          : { motif: 'horsImprimes', sort: { id: e.sort.id } } as const;
      return refus ? [{ level: 'error', message: `Incanter → le PNJ « ${e.casterId} » : ${humanizeRefus(refus, cat)}` }] : [];
    },
  },

  // ── Tests ──────────────────────────────────────────────────────────────
  extendedTest: {
    group: 'Tests', label: libelleEffet('extendedTest'), icon: 'interface/cle',
    make: (cat) => ({ type: 'extendedTest', skill: { id: 'crochetage' }, difficulty: 'intermediaire', label: 'Crocheter la serrure', drCible: 5, flag: '', stake: enjeuDuTestEtendu(cat) }),
    refusDOuverture: (e, s, porteurId) => { const groupe = candidatsDuTestEtendu(s, e, { porteurId }); return 'refus' in groupe ? groupe.refus : null; },
    apply: (e, env) => ouvrirLeTestEtenduDuGroupe(env.get, e, {}, env.porteurId),
  },
  forceDoor: {
    group: 'Tests', label: libelleEffet('forceDoor'), icon: 'action/enfoncer',
    make: () => ({ type: 'forceDoor', label: 'Porte', doorBE: 3, doorB: 10, flag: '' }),
    refusDOuverture: (_e, s) => (enfonceursDeLaPorte(s).length ? null : { motif: 'sansHerosVivant' }),
    apply: (e, env) => {
      // Enfoncer une PORTE/objet à plusieurs (EDO Append. 2) : tout le groupe vivant frappe.
      const heroes = enfonceursDeLaPorte(env.get());
      if (!heroes.length) return;
      env.get().enfoncerLaPorte({ label: e.label, doorBE: e.doorBE, doorB: e.doorB, heroIds: heroes, flag: e.flag });
    },
  },
};

// MSRC 16 l.13
export const WATER_EXPOSURE_KINDS = ['expositionHydrique', 'fleuveExposition'] as const;
export type WaterExposureKind = (typeof WATER_EXPOSURE_KINDS)[number];

export function etapesDExpositionHydrique(heroes: readonly Combatant[], e: { mode: WaterExposureMode; source?: string }, kind: WaterExposureKind, cat: Catalogue): BuiltCascadeStep[] {
  if (!heroes.length) return [];
  const { test } = waterExposureDe(cat);
  const sujet = { skill: test.skill, contexte: 'toxineAmbiante' } as const;
  const src = sourceExposureMod(e.source, cat);
  return heroes.flatMap((actor) => {
    const parts = [...(src ? [src] : []), ...autoExposureMods(actor, e.mode, cat)];
    const detail = parts.map((m) => `${m.label} ${avecSigne(m.mod)}`).join(' · ');
    const surLaCible = parts.map((m): ModLine => ({
      label: m.label, value: m.mod, famille: 'jet', ref: RULE_REF['exposition-hydrique'],
    }));
    const step = monoStep({
      id: `${kind}-${actor.id}`, kind, actor, icon: 'voyage/vague',
      rollLabel: refLabel('skills', test.skill, undefined, cat),
      label: t('eff.expositionHydrique', { mode: e.mode === 'immersion' ? 'immersion' : 'ingestion', detail: detail ? ` (${detail})` : '' }),
      difficulty: test.difficulty,
      teste: designeGaranti(sujet, kind),
      montee: rollStep({ actor, test: sujet, difficulty: test.difficulty, surLaCible }, cat),
      stake: combatStakeRef('exposition-a-l-eau', undefined, cat),
    }, cat);
    return step ? [step] : [];
  });
}

export function openWaterExposure(get: Get, set: SetFn, heroes: readonly Combatant[], e: { mode: WaterExposureMode; source?: string }): void {
  const steps = etapesDExpositionHydrique(heroes, e, 'expositionHydrique', get().catalogue);
  if (steps.length) openSequence(get, set, { title: t('eff.titreDeLEau'), icon: 'voyage/vague', purpose: 'test', steps });
}

const MALADIE_DE_L_EAU = 'maladie-hydrique';

/** La table des maladies transmises par l'eau. MSRC 16 l.51-63 */
const tableDesMaladiesDeLEau = memoParIdentite((cat: Catalogue): ReadonlyMap<string, TableStepDef> => {
  const diseases = cat['water-exposure.json']?.diseases;
  if (!diseases) return new Map();
  return new Map([[MALADIE_DE_L_EAU, {
    label: t('eff.maladieDeLEau'),
    die: deDeLaTableTiree(diseases),
    rows: diseases.entries.map(({ min, max, disease }) => ({ id: disease, min, max })),
    lines: (die) => [refLabel('maladies', { id: findTableEntry(diseases.entries, die).disease }, undefined, cat)],
    entryCategory: 'maladies',
  }]]);
});

/** Le tirage `rang` de la maladie que `hero` tient de l'eau, au modificateur `mod`. MSRC 16 l.49-63 */
const etapeDeMaladieDeLEau = (hero: Combatant, exposition: string, mod: number, rang: number, cat: Catalogue): BuiltCascadeStep => garanti(tableStep({
  id: `${exposition}-maladie-${rang}`, kind: MALADIE_DE_L_EAU, actorId: hero.id, icon: 'medical/infection', label: t('eff.maladieDeLEau'),
  table: { tableId: MALADIE_DE_L_EAU, clamp: 'plage', ...(mod ? { mod } : {}) },
  stake: combatStakeRef('exposition-a-l-eau', undefined, cat), meta: { exposition, mod, rang },
}), exposition, 'tirage de la maladie de l’eau');

// MSRC 16 l.49
const appliquerLExpositionHydrique: CascadeApplier = (get, _set, step, hero) => {
  if (!hero || !step.result) return;
  if (step.result.success) return { applique: [] };
  const cat = get().catalogue;
  const mod = waterExposureDe(cat).rollModPerNegativeSL * Math.max(0, -step.result.sl);
  return { insert: [etapeDeMaladieDeLEau(hero, step.id, mod, 0, cat)] };
};

/** La maladie tirée : retirée quand la rangée ne prend qu'un blessé, contractée sinon. MSRC 16 l.49-63 */
const appliquerLaMaladieDeLEau: CascadeApplier = (get, set, step, hero) => {
  if (!hero || !step.table?.result) return;
  const cat = get().catalogue;
  const { id: maladie } = step.table.result;
  if (seRetire(hero, maladie, cat)) return { insert: [etapeDeMaladieDeLEau(hero, String(step.meta?.exposition), Number(step.meta?.mod), Number(step.meta?.rang) + 1, cat)] };
  const jour = dayIndex(get().gameTime);
  const sans = expositionSansObjet(hero, maladie, jour, cat);
  return { applique: sans ? [entreeDeSansObjet(nomDe(hero), sans)] : avecLesDus(get, set, (ouvrir) => applyContraction(hero, maladie, false, ouvrir, jour, undefined, cat)) };
};

/**
 * Applique une liste d'Effets via le REGISTRE `EFFECT_HANDLERS` (1 effet = 1 handler). Un effet qui ouvre un
 * porteur de suite (dé à la porte, geste joueur) lui laisse le RESTE du lot : la boucle s'arrête là, aucun Effet
 * ne se perd ni ne passe devant.
 */
export function applyEffects(get: Get, set: SetFn, effects: Effect[], issue?: IssueDeTest, label?: string, porteur?: PorteurDuFlow): SignalDeSuite {
  const env = makeEffectEnv(get, set, issue, label, porteur);
  const file = structuredClone(effects); // #2097
  let differe: SignalDeSuite;
  while (file.length) {
    const e = file.shift()!;
    const handler = EFFECT_HANDLERS[e.type] as EffectHandler;
    // CONTINUATION (#1508, #2689) : si l'effet OUVRE un porteur (dé à la porte, geste joueur), le reste du lot
    // est SA suite — même geste que le `test` d'un hôte d'`executerFlow`, qui empaquette le reste de la pile. Le
    // signal REMONTE ensuite : ce qui suit CET appel est lui aussi la suite du porteur, pas la suite immédiate.
    const differesAvant = comptePorteursDeSuite(get());
    handler.apply(e, env);
    if (comptePorteursDeSuite(get()) > differesAvant) {
      const reste = file.splice(0);
      if (reste.length) confierLaSuite(set, [{ verbe: 'reprendreFlow', flow: flowFromEffects(reste), ...(label ? { label } : {}), ...(issue !== undefined ? { issue } : {}), ...(porteur !== undefined ? { porteur } : {}) }]);
      differe = MAIN_RENDUE;
      break;
    }
  }
  return differe;
}

/** L'id du porteur `p` d'un objectif, son héros ou sa compagnie, qui dit au journal où il se tient ; `undefined` : la partie.
 *  MyEdO/game#7574 */
const idDuPorteur = (p: PorteurDObjectif | undefined): string | undefined => p && ('heros' in p ? p.heros : p.compagnie);

/** ÉCRIVAIN UNIQUE de la pile des objectifs : pose `objectif` à sa clé (`memeCleDObjectif`), qu'il remplace et remonte en
 *  fin de pile, son épingle gardée, et le dit au journal, son porteur désigné (`designeLePorteur`) hors de la partie. Effets `setObjective`,
 *  `poserAmbition` et `engendrer`, prime d'un mandat rempli. #238 ; MyEdO/game#7017 ; MyEdO/game#7019 ; MyEdO/game#7020 */
export function poserLObjectif(get: Get, set: SetFn, objectif: Objective): void {
  set((s: Jeu) => ({
    objectives: [...s.objectives.filter((o) => !memeCleDObjectif(o, objectif)), s.objectives.some((o) => o.epingle && memeCleDObjectif(o, objectif)) ? { ...objectif, epingle: true } : objectif],
  }));
  const s = get();
  s.ecrireAuJournal(entreeDePiste({
    genre: 'objectif', issue: 'pose', objectif: { id: objectif.id, nom: objectif.titre ?? objectif.text },
    ...(objectif.porteur ? { porteur: designeLePorteur(s, objectif.porteur) } : {}),
  }), idDuPorteur(objectif.porteur));
}

/** Pose à `porteur` (absent : la partie) les étapes de l'Ambition `ambition` qu'il n'a pas franchies
 *  (`Jeu.etapesFranchies`), toutes d'un coup, la première au sommet de la pile : chacune se solde par son `quand`, sinon à la déclaration du joueur
 *  (`declarerLEtape`) ou d'un Effet. Une
 *  étape n'a qu'une phrase, son titre et son texte. L'Effet `poserAmbition` et le geste `fixerLAmbition`.
 *  MyEdO/game#7019 ; MyEdO/game#7024 ; MyEdO/game#7315 */
export function poserLesEtapes(get: Get, set: SetFn, ambition: Ambition, porteur: PorteurDObjectif | undefined): void {
  const franchies = get().etapesFranchies;
  for (const etape of ambition.etapes.filter((e) => !franchies.some((f) => memeCleDObjectif(f, { id: e.id, porteur }))).reverse()) {
    const texte = garanti(etape.desc, etape.id, 'texte de l’étape matérialisé');
    poserLObjectif(get, set, { id: etape.id, titre: texte, text: texte, ...(etape.quand ? { quand: structuredClone(etape.quand) } : {}), ...(porteur ? { porteur } : {}) });
  }
}

/** Retire de la pile les étapes `etapes` de `porteur`, ni atteintes ni échouées : l'Ambition est quittée. L'Effet `poserAmbition` et le geste
 *  `fixerLAmbition`. MyEdO/game#7827 */
export function quitterLesEtapes(set: SetFn, etapes: readonly { id: string }[], porteur: PorteurDObjectif | undefined): void {
  set((s: Jeu) => ({ objectives: s.objectives.filter((o) => !etapes.some((e) => memeCleDObjectif(o, { id: e.id, porteur }))) }));
}

/** Solde en échec les étapes en cours de l'Ambition `ambitionId`, au porteur qu'en fait sa sorte pour le héros `heroId`
 *  (`porteurDeLaSorte`) ; `false` s'il n'en a aucune en cours. ADE II 09 l.21 */
function perdreLAmbition(get: Get, set: SetFn, ambitionId: string, heroId: string): boolean {
  const s = get();
  const ambition = garanti(ambitionsDeLaPartie(s.campaignNarratif, s.catalogue).get(ambitionId), ambitionId, 'Ambition de la partie');
  const porteur = porteurDeLaSorte(s, sorteDe(ambition, s), heroId);
  const enCours = s.objectives.filter((o) => ambition.etapes.some((e) => memeCleDObjectif(o, { id: e.id, porteur })));
  solderLesObjectifs(get, set, enCours, true);
  return enCours.length > 0;
}

/** Le porteur d'une Ambition de la sorte `sorte` pour le héros `heroId` : lui, ou, pour celle d'un groupe, celui de son Flow
 *  (`porteurDuFlow`). LDB 05 l.816 ; MyEdO/game#7020 */
const porteurDeLaSorte = (s: Jeu, sorte: EntreeDuDataset<'sortesDAmbition'>, heroId: string | undefined): PorteurDObjectif | undefined =>
  (heroId !== undefined && sorte.portee === 'heros' ? { heros: heroId } : porteurDuFlow(s, heroId));

/** La place d'Ambition que `sortes` donne au héros `heroId` : celles qui lui sont ouvertes (`sorteOuverte`), ou à son groupe, et qu'aucune
 *  Ambition en cours n'exclut (`placesExclusives`), à un même porteur ; `undefined` sans aucune. LSS 41 l.73 ; LSS 42 l.116 */
function placeAAccorder(s: Jeu & Partial<CatalogueDeLaPartie>, sortes: readonly string[], heroId: string | undefined): Jeu['placesDAmbition'][number] | undefined {
  const cat = catalogueDu(s);
  const coeur = coeurDeLaPartie(cat);
  const placeDeLaSorte = (sorte: EntreeDuDataset<'sortesDAmbition'>) => entreeDe('sortesDAmbition', placeDe(sorte, coeur), cat) ?? sorte;
  const [premiere, ...autres] = sortes.map((id) => garanti(entreeDe('sortesDAmbition', id, cat), id, 'sorte d’Ambition'))
    .map((sorte) => ({ sorte, porteur: porteurDeLaSorte(s, sorte, heroId) }))
    .filter(({ sorte, porteur }) => sorteOuverte(sorte, coeur, contexteDuPorteur(s, porteur), cat)
      && !ambitionsDuPorteur(s, porteur).some((a) => a.enPile.length > 0 && placesExclusives(placeDeLaSorte(sorte), placeDeLaSorte(a.sorte), coeur)));
  if (!premiere) return undefined;
  const { porteur } = premiere;
  return { sortes: [premiere, ...autres.filter((x) => memeCleDObjectif({ id: '', porteur: x.porteur }, { id: '', porteur }))].map(({ sorte }) => sorte.id), ...(porteur ? { porteur } : {}) };
}

/** Le refus PUR de l'op d'Ambition `o` portée par le héros `heroId`, par le groupe sans lui : aucune place à y accorder. */
export function refusDeLOpDesAmbitions(o: OpDesAmbitions, s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string | undefined): RaisonDuRefus | null {
  if (o.op !== 'accorderUneAmbition') return null;
  const vises = heroId === undefined ? s.party.map((h) => h.id) : [heroId];
  return vises.some((id) => placeAAccorder(s, o.sortes, id)) ? null : { motif: 'sorteDAmbitionFermee', sorte: { id: o.sortes[0] } };
}

/** Joue l'op d'Ambition `o` sur les héros `heros` : une place par porteur distinct, la plus ancienne accomplie de chacun, ou celles d'une sorte perdues. */
export function jouerLOpDesAmbitions(get: Get, set: SetFn, o: OpDesAmbitions, heros: readonly string[]): [] {
  if (o.op === 'accomplirUneAmbition') heros.forEach((id) => accomplirLaPlusAncienne(get, set, o.sortes, id, !!o.partout));
  else if (o.op === 'abandonnerLAmbition') heros.forEach((id) => abandonnerLaSorte(get, set, o.sorte.id, id));
  else {
    const places = heros.flatMap((id) => placeAAccorder(get(), o.sortes, id) ?? []);
    const memePorteur = (a: PorteurDObjectif | undefined, b: PorteurDObjectif | undefined) => memeCleDObjectif({ id: '', porteur: a }, { id: '', porteur: b });
    set((s) => ({ placesDAmbition: [...s.placesDAmbition, ...places.filter((x, i) => places.findIndex((y) => memePorteur(x.porteur, y.porteur)) === i)] }));
  }
  return [];
}

/** Perd chaque Ambition en cours du héros `heroId` qu'il porte sous la sorte `sorteId` (Effet `ambitionLost`). HEPG 17 l.46 */
function abandonnerLaSorte(get: Get, set: SetFn, sorteId: string, heroId: string): void {
  for (const { ambition } of ambitionsDuPorteur(get(), { heros: heroId }).filter(({ sorte, enPile }) => sorte.id === sorteId && enPile.length > 0)) perdreLAmbition(get, set, ambition.id, heroId);
}

/** Accomplit la plus ancienne Ambition en cours du héros `heroId` parmi les sortes `sortes` : ses étapes en cours se soldent,
 *  atteintes ; `partout`, chez tous ceux qui la portent. LSS 41 l.105, l.133 */
function accomplirLaPlusAncienne(get: Get, set: SetFn, sortes: readonly string[], heroId: string, partout: boolean): void {
  const s = get();
  const siennes = [...ambitionsDeLaPartie(s.campaignNarratif, s.catalogue).values()].map((ambition) => ({ ambition, porteur: porteurDeLaSorte(s, sorteDe(ambition, s), heroId) }))
    .filter(({ ambition, porteur }) => sortes.includes(sorteDe(ambition, s, porteur).id));
  const ancienne = s.objectives.flatMap((o) => siennes.find(({ ambition, porteur }) => ambition.etapes.some((e) => memeCleDObjectif(o, { id: e.id, porteur }))) ?? [])[0];
  if (!ancienne) return;
  solderLesObjectifs(get, set, s.objectives.filter((o) => ancienne.ambition.etapes.some((e) => (partout ? o.id === e.id : memeCleDObjectif(o, { id: e.id, porteur: ancienne.porteur })))));
}

/** Le héros vivant qui porte l'objectif `o` porté par un héros placé (`placeDuHeros`) ; `undefined` mort, sans place ou
 *  pour un autre porteur. MyEdO/game#7019 */
const herosVivantDuPorteur = (s: Jeu, o: Objective): Combatant | undefined => {
  const heros = o.porteur && 'heros' in o.porteur ? placeDuHeros(s, o.porteur.heros)?.heros : undefined;
  return heros && !heros.dead ? heros : undefined;
};

/** Solde `soldes`, atteints, ou échoués sous `echoue` : les retire de la pile et les ARCHIVE (`objectifsSoldes`, #717), une
 *  fois par clé (`memeCleDObjectif`), puis paie le `montantAuSolde` de chaque atteint : débité de la cotisation de son
 *  `poseur` qui le paie (`cotisationQuiPaieLeHeros`) à hauteur de ce qu'elle a (`payerUnHerosDeLaCompagnie`), crédité au héros porteur vivant (`herosVivantDuPorteur`), au
 *  premier membre vivant de la compagnie porteuse, qui le partage (`partagerLeGain`) ; sans
 *  poseur, crédité sans débit. Consigne chaque étape d'Ambition atteinte (`franchirLesEtapes`), et l'Ambition que son porteur vivant perd (`consignerLeSolde`). Puis joue l'`auSolde` de chaque atteint au contexte de son porteur : son héros, sinon le
 *  premier de la cotisation de sa compagnie, le groupe pour la partie. Chaque solde se dit au journal : sous un tour de campagne ouvert, en fait du tour
 *  (`objectif-rempli`, `objectif-echoue`) ; sinon, en piste. Sans objectif soldé, l'état ne change pas.
 *  CRB 101 l.5 (maison) ; MyEdO/game#7017 */
export function solderLesObjectifs(get: Get, set: SetFn, soldes: readonly Objective[], echoue?: true): void {
  if (!soldes.length) return;
  set((s: Jeu) => ({
    objectives: s.objectives.filter((o) => !soldes.some((solde) => memeCleDObjectif(o, solde))),
    objectifsSoldes: [...s.objectifsSoldes, ...soldes.filter((o) => !s.objectifsSoldes.some((archive) => memeCleDObjectif(archive, o)))
      .map((o) => (echoue ? { ...o, issue: 'echoue' as const } : o))],
  }));
  for (const o of soldes) {
    const s = get();
    const porteuse = o.porteur && 'compagnie' in o.porteur ? o.porteur.compagnie : s.compagnieDuGroupe;
    const beneficiaire = echoue ? undefined : o.porteur && 'heros' in o.porteur ? herosVivantDuPorteur(s, o)
      : membresDeLaCotisation(s, cotisationDeLaCompagnie(s, porteuse)).find((h) => !h.dead);
    const du = beneficiaire ? o.montantAuSolde ?? 0 : 0;
    const paye = o.poseur === undefined ? du : Math.min(du, toBrass(bourseDeLaCotisation(s, cotisationQuiPaieLeHeros(s, o.poseur, beneficiaire?.id))));
    if (beneficiaire && paye > 0) {
      const debits = o.poseur === undefined ? {} : payerUnHerosDeLaCompagnie(get, set, o.poseur, beneficiaire.id, fromBrass(paye), 'gages') ?? {};
      if (o.poseur === undefined) creditBourse(get, set, beneficiaire.id, fromBrass(paye));
      const source = { libelle: dataLabel(o.titre ?? o.text) };
      get().ecrireAuJournal([...faitsDuMouvement(get(), debits, -1, source), ...faitsDuMouvement(get(), { [beneficiaire.id]: fromBrass(paye) }, 1, source)], porteuse);
      if (!(o.porteur && 'heros' in o.porteur)) get().ecrireAuJournal(partagerLeGain(get, set, beneficiaire.id, toBrass(bourseOf(beneficiaire))), porteuse);
    }
    const tour = s.tourDeCampagne;
    const objectif = { id: o.id, nom: o.titre ?? o.text };
    const porteur = o.porteur ? { porteur: designeLePorteur(s, o.porteur) } : {};
    if (!tour) get().ecrireAuJournal(entreeDePiste({ genre: 'objectif', issue: echoue ? 'echoue' : 'accompli', objectif, ...porteur }), idDuPorteur(o.porteur));
    else get().ecrireAuJournal({ sorte: 'tour', fait: echoue ? { genre: 'objectif-echoue', numero: tour.numero, objectif, ...porteur }
      : { genre: 'objectif-rempli', numero: tour.numero, objectif, paye, enEntier: paye >= (o.montantAuSolde ?? 0), ...porteur } });
  }
  if (echoue) {
    const s = get();
    const perdues = soldes.filter((o) => o.porteur === undefined || herosVivantDuPorteur(s, o));
    for (const a of ambitionsDeLaPartie(s.campaignNarratif, s.catalogue).values()) {
      const perdue = perdues.find((o) => a.etapes.some((e) => e.id === o.id));
      if (perdue) consignerLeSolde(get, set, a, perdue.porteur, true);
    }
    return;
  }
  franchirLesEtapes(get, set, soldes);
  for (const o of soldes) {
    if (!o.auSolde) continue;
    const s = get();
    const heroId = o.porteur && 'heros' in o.porteur ? o.porteur.heros
      : membresDeLaCotisation(s, cotisationDeLaCompagnie(s, o.porteur?.compagnie ?? s.compagnieDuGroupe))[0]?.id;
    jouerFlowEntier(runFlow(get, set, o.auSolde, o.text, heroId === undefined ? undefined : { heroId }));
  }
}

/** Le héros `id` désigné au journal (`{ id, nom }`), son id pour nom s'il n'a plus de place. MyEdO/game#7019 */
const designeLeHerosPorteur = (s: Pick<Jeu, 'party' | 'compagnies' | 'detenus'>, id: string): Designe => {
  const heros = placeDuHeros(s, id)?.heros;
  return { id, nom: heros ? nomDe(heros) : id };
};

/** Le porteur `p` d'un objectif désigné au journal et au carnet (`carnetEnVue`) : sa compagnie (`designeLaCompagnie`),
 *  ou son héros (`designeLeHerosPorteur`). MyEdO/game#7019 ; MyEdO/game#7020 ; MyEdO/game#7231 */
export const designeLePorteur = (s: Pick<Jeu, 'party' | 'compagnies' | 'detenus'>, p: PorteurDObjectif): Designe =>
  ('compagnie' in p ? designeLaCompagnie(s, p.compagnie) : designeLeHerosPorteur(s, p.heros));

/** Le contexte de Condition du porteur `p` d'un objectif : celui d'une compagnie est le sien (`conditionCtxDe`, celle du
 *  groupe pour la partie), celui d'un héros le sien seul (`ccDuHeros`), `undefined` sans place. MyEdO/game#7017 ; MyEdO/game#7019 */
export const contexteDuPorteur = (s: Jeu, p: PorteurDObjectif | undefined): ConditionCtx | undefined => {
  if (p === undefined || 'compagnie' in p) return conditionCtxDe(s, p?.compagnie);
  const place = placeDuHeros(s, p.heros);
  return place && ccDuHeros(s, place);
};

/** Avant que la compagnie `compagnie` et ses membres `membres` sortent de l'état : ce que ses défunts laissent
 *  (`transmettreDesDefunts`), puis les objectifs qu'elle ou eux portent, échoués (`solderLesObjectifs`), tant que l'état sait encore
 *  les nommer. DPG 22 l.73 ; MyEdO/game#7128 */
export function solderCeQuiSEnVa(get: Get, set: SetFn, compagnie: IdDeCompagnie, membres: ReadonlySet<string>): void {
  transmettreDesDefunts(get, set);
  solderLesObjectifs(get, set, get().objectives.filter(({ porteur }) => porteur && ('compagnie' in porteur ? porteur.compagnie === compagnie : membres.has(porteur.heros))), true);
}

/** Relit chaque objectif de la pile au contexte de son porteur (`contexteDuPorteur`), dans l'ordre : son `quand` vrai, il est atteint, à tenue
 *  (`Objective.tenue`) seulement vrai à chaque relecture depuis au moins ses `minutes` (`relireLaTenue`) ; son échéance passée, son
 *  porteur absent, sa chasse finie (`chasseEncore`), ou son intrigue démasquée, il échoue. La minute `tenue.depuis` se pose à la première relecture vraie et s'efface à une fausse,
 *  l'état écrit seulement quand elle change, la pile dans son ordre. Une compagnie est absente hors des compagnies, un
 *  héros mort ou sans place. #5213 ; MyEdO/game#7017 ; MyEdO/game#7019 ; MyEdO/game#7216 */
function solderLesObjectifsAtteints(get: Get, set: SetFn): void {
  const etat = get();
  const present = (o: Objective) => o.porteur === undefined
    || ('compagnie' in o.porteur ? !!compagnieParId(etat, o.porteur.compagnie) : !!herosVivantDuPorteur(etat, o));
  const vrai = (o: Objective) => {
    const cc = o.quand && contexteDuPorteur(etat, o.porteur);
    return !o.intrigue?.demasquee && !!o.quand && !!cc && evalCondition(o.quand, cc, etat.catalogue);
  };
  const relus = etat.objectives.map((o): { o: Objective; atteinte: boolean } => {
    const { depuis, atteinte } = relireLaTenue(vrai(o), o.tenue ?? { minutes: 0 }, etat.gameTime);
    if (!o.tenue || depuis === o.tenue.depuis) return { o, atteinte };
    return { o: { ...o, tenue: { minutes: o.tenue.minutes, ...(depuis === undefined ? {} : { depuis }) } }, atteinte };
  });
  if (relus.some(({ o }, i) => o !== etat.objectives[i])) set({ objectives: relus.map(({ o }) => o) });
  const echoue = (o: Objective) => (o.deadline !== undefined && etat.gameTime > o.deadline) || !present(o) || !chasseEncore(etat, o) || o.intrigue?.demasquee !== undefined;
  const atteints = relus.filter(({ atteinte }) => atteinte).map(({ o }) => o);
  solderLesObjectifs(get, set, atteints);
  // Un `auSolde` joué ci-dessus a pu retirer un objectif de la pile. MyEdO/game#7093
  solderLesObjectifs(get, set, get().objectives.filter((o) => !atteints.includes(o) && echoue(o)), true);
}

/** Relit les contrats ouverts au groupe à chaque lieu de la carte où un contrat peut s'ouvrir (`lieuxDesContrats`,
 *  `contratsOuverts`) contre ceux de la dernière relecture (`Jeu.contratsOffertsAuGroupe`) : sous un tour de campagne ouvert, chaque contrat qui s'ouvre se dit en fait du tour
 *  (`contrat-offert`) ; hors d'un tour, seule la mémoire le suit. Un contrat refermé sort de la mémoire, hors
 *  ceux d'un lieu joué ailleurs (`lieuJoueAilleurs`), relus au retour de sa bande. Sans
 *  changement, l'état ne change pas. MyEdO/game#7018 */
function annoncerLesContrats(get: Get, set: SetFn): void {
  const s = get();
  const ouverts = lieuxDesContrats(s).flatMap((lieu) => contratsOuverts(s, lieu));
  const participant = participantDeLaCompagnie(s, s.compagnieDuGroupe);
  const cles = [...ouverts.map(cleDuContrat), ...s.contratsOffertsAuGroupe.filter((c) => lieuJoueAilleurs(s, c.lieu, participant))];
  const memeContrat = (a: Jeu['contratsOffertsAuGroupe'][number], b: Jeu['contratsOffertsAuGroupe'][number]) =>
    a.lieu === b.lieu && a.etablissement === b.etablissement && a.offre === b.offre;
  const neufs = ouverts.filter((_, i) => !s.contratsOffertsAuGroupe.some((m) => memeContrat(m, cles[i]!)));
  if (!neufs.length && cles.length === s.contratsOffertsAuGroupe.length) return;
  set({ contratsOffertsAuGroupe: cles });
  const tour = get().tourDeCampagne;
  if (!tour || !neufs.length) return;
  get().ecrireAuJournal(neufs.map((c) => ({ sorte: 'tour' as const, fait: {
    genre: 'contrat-offert' as const, numero: tour.numero, contrat: { id: c.offre.id, nom: nomDuContrat(c.offre) },
    etablissement: { id: c.etablissement.id, nom: c.etablissement.label }, lieu: designeLeLieu(s.worldMap, c.lieu),
  } })));
}

/** La Cible de l'Ambition `ambition` au contexte `cc` de son porteur : celle du dernier de ses `heritiers` dont le `quand` est
 *  vrai, sinon la sienne. DPG 22 l.53 */
const cibleEnCours = ({ cible, heritiers = [] }: Pick<Ambition, 'cible' | 'heritiers'>, cc: ConditionCtx | undefined, cat: Catalogue): Ambition['cible'] =>
  heritiers.reduce((c, h) => (cc && evalCondition(h.quand, cc, cat) ? h.cible : c), cible);

/** Ce qu'une Ambition fait tenir : un Trait psychologique envers sa Cible, ou un Trait de la fiche, sans Cible. */
type TraitDAmbition = { psy: PsychTrait & { cible: CiblePsy } } | { fiche: TraitInstance };

/** Deux Traits d'Ambition sont-ils le même : même Trait, même Cible, même provenance. */
const memeTraitDAmbition = (a: TraitDAmbition) => (b: TraitDAmbition): boolean =>
  ('psy' in a ? 'psy' in b && memeTraitPsy(a.psy)(b.psy) : 'fiche' in b && sameInstance(a.fiche, b.fiche));

/** Les Traits que tient `heros` de ses Ambitions en cours et de celles du groupe (`tantQuElleCourt`), chacun une fois, sa
 *  sorte pour provenance : le Trait psychologique envers la Cible en cours de l'Ambition (`cibleEnCours`), le Trait ordinaire sans elle.
 *  DPG 22 l.49, l.53, l.67 ; HEPG 17 l.7-21 ; MyEdO/game#7318 */
function traitsDesAmbitions(s: ReturnType<Get>, heros: Combatant): TraitDAmbition[] {
  const porteur = { heros: heros.id };
  return [porteur, undefined].flatMap((p) => ambitionsDuPorteur(s, p)).flatMap(({ ambition, sorte, enPile }): TraitDAmbition[] => {
    const tenu = enPile.length ? sousLeCoeurDe(sorte, heros, s.catalogue)?.tantQuElleCourt : undefined;
    if (!tenu) return [];
    const cc = contexteDuPorteur(s, porteur);
    if (tenu.when && !(cc && evalCondition(tenu.when, cc, s.catalogue))) return [];
    const { trait: { id } } = tenu;
    const src = { kind: 'ambition' as const, id: sorte.id };
    if (!entreeDe('psychologies', id, s.catalogue)) return [{ fiche: { id, src } }];
    const cible = cibleEnCours(ambition, cc, s.catalogue);
    return cible ? [{ psy: { type: id, cible: cibleDeRef(cible), src } }] : [];
  }).filter((t, i, tous) => tous.findIndex(memeTraitDAmbition(t)) === i);
}

/** Rapproche, pour chaque héros vivant de la compagnie du groupe, réserve comprise, les Traits qu'il tient d'une Ambition
 *  (leur `src`, suspendus compris) de ceux que lui donnent les siennes et celles du groupe (`traitsDesAmbitions`) :
 *  pose les neufs, retire ceux d'une Ambition qui ne court plus, avec leur affliction, et dit chacun au journal. Sans
 *  écart, l'état ne change pas. DPG 22 l.49, l.67 ; MyEdO/game#7318 */
function tenirLesTraitsDesAmbitions(get: Get, set: SetFn): void {
  const s = get();
  const cat = s.catalogue;
  const entrees = membresDeLaCompagnieDuGroupe(s).flatMap((heros): EntreeDuJournal[] => {
    if (heros.kind !== 'heros' || heros.dead) return [];
    const dus = traitsDesAmbitions(s, heros);
    const tenus: TraitDAmbition[] = [
      ...traitsPsyPossedes(heros).flatMap((pt) => (pt.src?.kind === 'ambition' && pt.cible !== undefined ? [{ psy: { ...pt, cible: pt.cible } }] : [])),
      ...(heros.traits ?? []).flatMap((fiche) => (fiche.src?.kind === 'ambition' ? [{ fiche }] : [])),
    ];
    const neufs = dus.filter((t) => !tenus.some(memeTraitDAmbition(t)));
    const echus = tenus.filter((t) => !dus.some(memeTraitDAmbition(t)));
    if (!neufs.length && !echus.length) return [];
    set((etat: Jeu) => ecrireActeur(etat, heros.id, (h) => {
      const c = structuredClone(h);
      dropExpiredGrantedPsych(c, echus.flatMap((t) => ('psy' in t ? [{ grantedPsychTrait: t.psy }] : [])));
      dropExpiredGrantedTraits(c, echus.flatMap((t) => ('fiche' in t ? [{ grantedTrait: t.fiche }] : [])), cat);
      for (const t of neufs) {
        if ('psy' in t) grantPsychTrait(c, t.psy.type, t.psy.cible, t.psy.src);
        else grantTrait(c, t.fiche, undefined, cat);
      }
      return c;
    }));
    const fait = (t: TraitDAmbition, gagne: boolean): EntreeDuJournal => ('psy' in t
      ? faitDuTraitCible(s, heros, t.psy, gagne ? 'grantPsychTrait' : 'removePsychTrait')
      : entreeDeFait(heros, { genre: 'effet', cible: heros.id, camp: campOf(heros), op: { op: 'grantTrait', trait: { id: t.fiche.id } }, ...(gagne ? { valeur: 1 } : { valeur: -1 }) }, { entite: t.fiche.src! }));
    return [...echus.map((t) => fait(t, false)), ...neufs.map((t) => fait(t, true))];
  });
  if (entrees.length) get().ecrireAuJournal(entrees);
}

/** Consigne les abattus du combat (`abattusParLeGroupe`) que `Jeu.abattus` n'a pas encore, et, dans une partie dérivée du
 *  tour, le combat entier au rapport (`Jeu.combatsRapportes`). DPG 22 l.11, l.53 */
function consignerLesAbattus(get: Get, set: SetFn): void {
  const { battle, abattus, combatsRapportes, catalogue, tourDeCampagne } = get();
  if (!battle) return;
  const duCombat = abattusParLeGroupe(battle.combatants, battle.over === 'victoire', catalogue);
  const ids = new Set(duCombat.map(({ id }) => id));
  const neufs = [...ids].filter((id) => !abattus.includes(id));
  if (neufs.length) set({ abattus: [...abattus, ...neufs] });
  const consigne = combatsRapportes.find((c) => c.some(({ id }) => ids.has(id)));
  if (tourDeCampagne?.rencontres.length && duCombat.length > (consigne?.length ?? 0)) set({ combatsRapportes: [...combatsRapportes.filter((c) => c !== consigne), duCombat] });
}

/** Couture UNIQUE des Conditions d'état authorées (#717, #5213) : les abattus du combat (`consignerLesAbattus`), ce qu'un défunt laisse, ses Ambitions encore à la pile
 *  (`transmettreDesDefunts`), ce que son successeur en reprend (`proposerLesReprises`), les réponses échues des intrigues (`denouerLesReponsesEchues`), le `quand` d'un objectif, les Traits des Ambitions en
 *  cours (`tenirLesTraitsDesAmbitions`), les contrats ouverts au groupe
 *  (`annoncerLesContrats`) puis la CLÔTURE du chapitre se relisent à la fin de CHAQUE verbe de premier niveau
 *  (`partie.ts`, `appeler`), jamais par un branchement chez un écrivain de fait (un `when` peut porter sur l'horloge, la
 *  bourse, le groupe autant que sur un drapeau). L'invité n'a pas l'autorité du jeu. Hors les abattus, rien ne se relit tant qu'une affaire
 *  du tour attend (`TourDeCampagne.rencontres`) : sa partie dérivée (`partieDeLAffaire`) n'a pas les autres compagnies.
 *  MyEdO/game#7018 ; MyEdO/game#7432 ; MyEdO/game#7467 */
export function relireLesConditionsDEtat(get: Get, set: SetFn): void {
  if (get().net.mode === 'invite') return;
  consignerLesAbattus(get, set);
  if (get().tourDeCampagne?.rencontres.length) return;
  transmettreDesDefunts(get, set);
  proposerLesReprises(get, set);
  denouerLesReponsesEchues(get, set);
  solderLesObjectifsAtteints(get, set);
  tenirLesTraitsDesAmbitions(get, set);
  annoncerLesContrats(get, set);
  armChapterRecapIfDue(get, set);
  const relus = ({ combatsRapportes }: Pick<Jeu, 'combatsRapportes'>) => combatsRapportes.length > 0;
  if (relus(get())) set({ combatsRapportes: [] });
  if (get().compagnies.some((c) => c.memoire && relus(c.memoire))) {
    set((s: Jeu) => ({ compagnies: s.compagnies.map((c) => (c.memoire ? { ...c, memoire: { ...c.memoire, combatsRapportes: [] } } : c)) }));
  }
}

/**
 * Soins PAYANTS d'un PNJ (Effet `medicalAid`, LDB 75) : ouvre l'INFIRMERIE (noyau/medicFlow) avec
 * la compétence du PNJ et ses actes tarifés — le débit a lieu à l'acte, dans la modale. Le joueur
 * choisit les patients ; le PNJ effectue les jets (la Chance interroge `actorIn(healerId)` →
 * introuvable pour un PNJ → boutons inertes).
 */
function openMedicalAidEffect(get: Get, set: SetFn, e: Extract<Effect, { type: 'medicalAid' }>): void {
  const soigneur = soigneurDuSoinPayant(get(), e);
  if ('refus' in soigneur) return void get().ecrireAuJournal(entreeDeRefus(soigneur.refus));
  ouvrirLeMedecin(get, set, undefined, soigneur);
}

/** Ouvre le choix de la récolte `r` au héros `porteurId` (`choixDeRecolte`), porteur de la suite ; `false` sans herbe
 *  abordable. MSRC 04 l.63 */
function ouvrirLaRecolte(get: Get, set: SetFn, porteurId: string, r: EtatDeRecolte): boolean {
  const choix = choixDeRecolte(get(), idDansLaSequence(get, RECOLTE, 'test'), porteurId, r);
  if (!choix) return false;
  openChoice(get, set, { ...choix, title: t('recolte.titre'), purpose: 'test' });
  return true;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [...WATER_EXPOSURE_KINDS, MALADIE_DE_L_EAU, RECOLTE, CHASSE, 'operationsDe', 'operationsDuMondeDe', 'valeurLieeDe', 'possessionDe', 'effetDe', DE_DU_TEST_SOCIAL, 'choixDOp', 'chuteDe', CHUTE_RATTRAPEE, 'echeanceDe', 'choixDeFlux', 'testDeChacun', 'testOppose', 'volontaireDeFlux', MALADIE_DE_L_EQUIPAGE] as const;

/** Les genres d'étape que ce module produit SANS applier : l'hôte ou le jet les traite (`GenreHote`). */
export const GENRES_HOTES = ['jetDeTestDeScene'] as const;

/** Les tables tirées du catalogue, sauf celles d'intermède, que `interludeFlow` déclare (`tablesDIntermedeDe`). */
function tablesDeLOperation(cat: Catalogue): ReadonlyMap<string, TableStepDef> {
  const tables = new Map<string, TableStepDef>();
  const dIntermede = new Set(tablesDIntermedeDe(cat));
  for (const entree of collectionDuCatalogue('effectTables', cat)) {
    if (dIntermede.has(entree.id)) continue;
    const t = findEffectTableById(entree.id, cat);
    const issue = issueDeTable(t);
    if (!issue) continue;
    tables.set(t.id, {
      label: t.label,
      die: effectTableDie(t.id, cat),
      rows: issue.entries,
      lines: (roll, ctx) => {
        const rangee = findTableEntry(issue.entries, roll);
        return [(ctx && rangee.id !== undefined ? recitDeLaRangee(ctx.get(), rangee.id) : undefined) ?? rangee.desc ?? rangee.label ?? rangee.id];
      },
      entryCategory: 'effectTableRows',
    });
  }
  return tables;
}

/** Les issues de Test étendu que ce module déclare (table `issuesDeTestEtendu`). */
export const ISSUES_DE_TEST_ETENDU = ['opsDuPorteur'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  issuesDeTestEtendu: {
    /** Les ops de `extendedTest.reussite`, sur celui qui l'a mené. HEPG 47 l.59 */
    opsDuPorteur: (get, set, p, _total, done) => {
      if (done) jouerFlowEntier(applyEffects(get, set, [{ type: 'ops', on: 'heros', heroId: String(p.outcome?.meta?.heroId), ops: p.outcome?.meta?.operationsDe as GameOp[] }], undefined, p.label));
    },
  } satisfies PartDeTable<'issuesDeTestEtendu', typeof ISSUES_DE_TEST_ETENDU>,
  famillesTirables: [tablesDeLOperation, tableDesMaladiesDeLEau],
  appliers: {
    ...tableTotale(WATER_EXPOSURE_KINDS, () => appliquerLExpositionHydrique),
    [MALADIE_DE_L_EAU]: appliquerLaMaladieDeLEau,
    /**
     * APPLIER du canal op → applier (#1508) : le dé de cette étape est tombé (lancé ou POSÉ). S'il reste
     * une demande non servie pour la MÊME grappe, elle s'ouvre à son tour ; sinon les ops s'appliquent AVEC
     * tous les dés de la grappe (`OpsCtx.des`), donc sans qu'aucun d'eux ne soit retiré, et la CONTINUATION
     * confiée par le walker qui a différé est rejouée APRÈS.
     *
     * Les dés déjà tombés se relisent sur les ÉTAPES SŒURS de la séquence (même grappe) : rien n'est
     * recopié dans le `meta`, donc rien ne peut diverger de ce que la fenêtre a montré.
     */
    operationsDe: (get, set, step, porteur, sctx) => {
      const ops = opsDeLEtape(step);
      if (!ops || (!step.de?.result && !step.table?.result && !step.chosen)) return;
      const cibleId = step.meta?.choiceTargetId;
      const membre = cibleId ? porteurParId(get(), cibleId) : porteur;
      const visee = membre || !cibleId ? null : coqueReprise(get, set, cibleId);
      const cible = membre ?? visee?.coque;
      // Cible introuvable = conséquence PERDUE : elle se DIT, comme la coque disparue (`ctxRepris`).
      if (!cible) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const ctx = ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });
      if (!ctx) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      const des = desDeLaGrappe(step, sctx);
      const reste = demandesDeDes(ops, cible, { ...ctx, des }).filter((d) => !des.has(d.cle));
      if (reste.length) { ouvrirDesDOps(get, set, cible, ops, ctx, reste[0], groupeDe(step)); return; }
      // La suite confiée à cette étape est rejouée par le GOULOT (`cascade.commitStep`), une fois cette
      // conséquence journalisée (`jouerLesClotures`).
      const repris: OpsCtx = { ...ctx, des };
      const { applique } = applyOpsReprises(get, set, cible, ops, repris);
      visee?.persister(applique);
      return { applique, suite: suiteALaTouche(step.meta?.apresSuite ?? [], repris) };
    },
    /** APPLIER du dé d'une op du MONDE (`ouvrirLeDeDuMonde`) : les dés de la grappe relus sur les étapes sœurs, le
     *  suivant ouvert s'il en reste, sinon l'op rejouée avec eux. CRB 046 l.9 */
    operationsDuMondeDe: (get, set, step, _hero, sctx) => {
      const o = opsDeLEtape(step)?.[0];
      if (!o || (!step.de?.result && !step.chosen)) return;
      const des = desDeLaGrappe(step, sctx);
      const heros = Array.isArray(step.meta?.mondeHeros) ? step.meta.mondeHeros.filter((x): x is string => typeof x === 'string') : [];
      const label = typeof step.meta?.mondeLabel === 'string' ? step.meta.mondeLabel : undefined;
      const source = typeof step.meta?.mondeSource === 'string' ? step.meta.mondeSource : undefined;
      const porteur = typeof step.meta?.mondePorteur === 'string' ? step.meta.mondePorteur : undefined;
      const compagnie = step.meta?.mondeCompagnie;
      const cotisation = compagnie === undefined ? undefined : { compagnie };
      const ctx: ContexteDuMonde = {
        referent: (op) => (cotisation && porteursDeLaCotisation(get(), cotisation).find((h) => !h.dead)) ?? heros.flatMap((id) => porteurParId(get(), id) ?? []).find((h) => !h.dead) ?? referentDeScene(get(), porteeDeLOpDuMonde(op)),
        heros: () => heros, des, groupe: groupeDe(step),
        ...(label !== undefined ? { label } : {}),
        ...(porteur !== undefined ? { porteur } : {}),
        ...(source !== undefined ? { source } : {}),
        ...(cotisation ? { cotisation } : {}),
      };
      const reste = demandesDeDesDuMonde([o]).filter((d) => !des.has(d.cle));
      if (reste.length) { ouvrirLeDeDuMonde(get, set, o, ctx, reste[0], groupeDe(step)); return; }
      return { applique: jouerLesOpsDuMonde(get, set, [o], ctx).lignes };
    },
    /** APPLIER du dé d'une valeur liée (`lierLaSuite`) : la grappe relue, le dé suivant ouvert s'il en reste, sinon la
     *  suite jouée liée. MDG 15 l.245 */
    valeurLieeDe: (get, set, step, _hero, sctx) => {
      const reprise = step.meta?.valeursALier?.[0];
      if (!reprise || !step.de?.result) return;
      const lie = lierLaSuite(get, set, reprise, desDeLaGrappe(step, sctx), groupeDe(step));
      if (lie === MAIN_RENDUE) return;
      jouerLesClotures(get, set, [lie]);
      return { applique: [] };
    },
    /** APPLIER du dé d'un don au hasard (`tirageDuDon`) : le don résolu de sa face, rejoué s'il a lieu. ADE3 69 l.5-11 */
    possessionDe: (get, set, step) => {
      const total = step.de?.result?.total;
      const { possessionATirer, flowLabel, flowPorteur } = step.meta ?? {};
      if (!possessionATirer || total === undefined) return;
      jouerFlowEntier(runFlow(get, set, reecrireFlow(possessionATirer, (n) => {
        if (n.kind !== 'effet' || n.effet.type !== 'givePossession') return n;
        const effet = donResolu(n.effet, total);
        return effet ? { ...n, effet } : EMPTY_FLOW;
      }), flowLabel, flowPorteur));
      return { applique: [] };
    },
    /** APPLIER du dé d'un effet de scène (`ouvrirLeDeDeLEffet`) : la Petite Prière à son dé, ou la feuille rejouée avec ceux de sa
     *  grappe. MDG 15 l.145, l.164 ; LDB 25 l.24 */
    effetDe: (get, set, step, _hero, sctx) => {
      const { effetATirer, flowLabel, flowPorteur, issue } = step.meta ?? {};
      if (!effetATirer || !step.de?.result) return;
      const env = makeEffectEnv(get, set, issue, flowLabel, flowPorteur);
      const [effet] = effetATirer;
      if (effet.type === 'petitePriere') jouerLaPetitePriere(env, effet, step.de.result.total);
      else jouerLaFeuille(env, effet, desDeLaGrappe(step, sctx), groupeDe(step));
      return { applique: [] };
    },
    /** APPLIER d'un dé social (`ouvrirLeTestDuFlow`) : le dé suivant, sinon le Test, ouvert avec ceux déjà tombés. LDB 08 l.38-46 ; MSRC 15 l.160-170 */
    [DE_DU_TEST_SOCIAL]: (get, set, step) => {
      const { testSocial, onSuccess, onFail, flowLabel, flowPorteur } = step.meta ?? {};
      if (!testSocial || !onSuccess || !onFail || !step.de?.result) return;
      const { test, cle, des, ...qui } = testSocial;
      ouvrirLeTestDuFlow(get, set, { kind: 'test', test, reussite: onSuccess, echec: onFail }, ccDuPorteurDuFlow(get, flowPorteur), qui, garanti(flowLabel ?? step.label, step.id, 'libellé du Test social'), flowPorteur, { ...des, [cle]: step.de.result.total });
      return { applique: [] };
    },
    choixDOp: (get, set, step, decideur) => {
      const cible = typeof step.meta?.choiceTargetId === 'string' ? porteurParId(get(), step.meta.choiceTargetId) : decideur;
      const op = opsDeLEtape(step)?.[0];
      const choix = step.options?.find(({ key }) => key === step.chosen);
      if (!op || !estOpAChoix(op) || !choix) return;
      if (!cible || cible.dead) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const ctx = ctxRepris(get, set, step.meta?.opsDeCtx ?? { gele: { auteurId: null } });
      if (!ctx) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'navire')] };
      return applyOpsReprises(get, set, cible, [resoudreLeChoixDOp(op, choix.key, get().catalogue)], ctx);
    },
    /** Décision d'un nœud `choix` de `runFlow` (`ouvrirLeChoixDuFlow`) : l'option choisie, sous le libellé et l'issue
     *  du Flow qui l'a ouverte. La continuation est la suite confiée à l'étape (`apresSuite`). */
    choixDeFlux: (get, set, step, decideur) => {
      const prise = optionPrise(step);
      const choisie = brancheDeLEtape(step, decideur, decideur ? alliesDuHeros(get(), decideur.id) : [], get().catalogue);
      if (!prise || !choisie) return;
      const porteur = step.meta?.flowPorteur;
      const prix = prixDeLEtape(get(), prise, porteur?.heroId ?? step.actorId);
      const refus = prix ? payerLePrix(get, set, prix, { libelle: dataLabel(step.meta?.flowLabel ?? step.label) }) : null;
      if (refus) refuserGeste(get, set, refus);
      const branche = refus ? optionDOffice(step.meta!.optionsDuChoix!).flow ?? EMPTY_FLOW : choisie;
      jouerFlowEntier(runFlow(get, set, branche, step.meta?.flowLabel, porteur, step.meta?.issue));
      return { applique: [] };
    },
    /** Verdict du Test que chaque héros fait (`ouvrirLeTestDeChacun`) : sa branche ; chacun pour soi, celle de
     *  chaque héros, portée par lui sous l'issue de son jet, l'une après l'autre. La continuation est la
     *  suite confiée à l'étape. EDOC 08 l.227 ; Lustria 83 l.114-127 */
    testDeChacun: (get, set, step) => {
      const { meta } = step;
      if (step.aggregate === 'none') {
        jouerLesClotures(get, set, (step.participants ?? []).flatMap((rangee): Suite => {
          const { id, result } = rangee;
          const issue = result && issueDeLEtape(step, result, get().catalogue, rangee);
          const flow = issue && (issue.reussi ? meta?.onSuccess : meta?.onFail);
          return flow ? [{ verbe: 'reprendreFlow', flow, label: meta?.flowLabel, issue, porteur: { heroId: id, ...(meta?.flowPorteur?.source !== undefined ? { source: meta.flowPorteur.source } : {}) } }] : [];
        }));
        return { applique: [] };
      }
      if (!step.result) return;
      jouerLaBranche(get, set, step.meta, issueDeLEtape(step, step.result, get().catalogue));
      return { applique: [] };
    },
    /** Verdict du Test opposé hors combat (`ouvrirLeTestOppose`) : la branche, au DR net de l'opposition. LDB 12 l.160 */
    testOppose: (get, set, step) => {
      if (!step.result) return;
      jouerLaBranche(get, set, step.meta, issueDeLEtape(step, step.result, get().catalogue));
      return { applique: [] };
    },
    /** Réponse d'un votant à la question de `demanderLesVolontaires` : la dernière étape de la série joue la feuille
     *  de la première option sur chaque héros qui l'a prise, ou, au vote unanime (`flowUnanime`), l'option que tous ont
     *  prise, sinon la dernière ; à chacun (`flowDeChacun`), celle qu'il a prise, qu'il porte ; la continuation est la suite
     *  confiée à l'étape. MDG 15 l.155 ; ADE3 09 l.139 ; HEPG 49 l.45 */
    volontaireDeFlux: (get, set, step, _hero, sctx) => {
      if (step.chosen === undefined) return;
      const meta = step.meta;
      if (!meta?.differeLaSuite) return { applique: [] };
      const serie = step.id.slice(0, step.id.length - (step.actorId ?? '').length);
      const voix = sctx.steps.slice(0, sctx.index + 1).filter((x) => x.kind === 'volontaireDeFlux' && x.id.startsWith(serie));
      const offertes = meta.optionsDuChoix ?? [];
      if (meta.flowDeChacun) {
        const branches = voix.flatMap((x) => (x.actorId ? [{ heroId: x.actorId, flow: offertes.find((o) => o.id === x.chosen)?.flow ?? EMPTY_FLOW }] : []));
        jouerLaBrancheDeChacun(get, set, branches, meta);
        return { applique: [] };
      }
      const feuilles = ({ id, flow: feuille }: OptionPortee): Flow => {
        if (feuille?.kind !== 'effet' || feuille.effet.type !== 'ops') return EMPTY_FLOW;
        const e = feuille.effet;
        const oui = voix.filter((x) => x.chosen === id && x.actorId).map((x) => x.actorId!);
        if (!oui.length) get().ecrireAuJournal(entreeDeSansObjet(dataLabel((e.on as CibleDeVolontaires).volontaires), { motif: 'sansVolontaire' }));
        return { kind: 'sequence', etapes: oui.map((heroId) => ({ kind: 'effet', effet: { ...e, on: 'heros', heroId } })) };
      };
      const branche = meta.flowUnanime ? (offertes.find((o) => voix.every((x) => x.chosen === o.id)) ?? optionDOffice(offertes)).flow : feuilles(offertes[0]);
      const porteur = meta.flowPorteur;
      jouerFlowEntier(runFlow(get, set, branche ?? EMPTY_FLOW, meta.flowLabel, porteur, meta.issue));
      return { applique: [] };
    },
    /** Contraction de l'équipage collectif (`appliquerALEquipage`) : le verdict de sa rangée. LDB 20 l.25 ; MDG 15 l.145 */
    [MALADIE_DE_L_EQUIPAGE]: (get, set, step) => ({
      applique: (step.participants ?? []).flatMap((row) => contracterABord(get, set, row, String(step.meta?.disease ?? ''), dayIndex(get().gameTime), { instant: !!step.meta?.instant })),
    }),
    /** Le choix de la récolte : une dose de l'herbe choisie (`giveTrapping`), puis le choix du reste ; « Terminer » perd
     *  le DR qui reste. MSRC 04 l.63 */
    [RECOLTE]: (get, set, step) => {
      const r = step.meta?.recolte;
      if (!r || !step.chosen || step.chosen === TERMINER || !step.actorId) return;
      nePeutPasDifferer(applyEffects(get, set, [{ type: 'giveTrapping', objet: { id: step.chosen }, heroId: step.actorId }]), 'combatEffects.recolte');
      ouvrirLaRecolte(get, set, step.actorId, apresLaPrise(get(), r, step.chosen));
      return { applique: [] };
    },
    /** Le choix d'une chasse : le Flow de son Test et de ce qui reste (`flowDeLaChasse`), sous l'enjeu et la période de
     *  l'Activité d'interlude qui la porte (`flowDeLActivite`) ; « Rentrer » la clôt (`flowDuRetour`). DSLF 121 l.17 */
    [CHASSE]: (get, set, step, chasseur) => {
      const { chasse, flowPorteur: porteur } = step.meta ?? {};
      if (!chasse || !porteur || !chasseur || !step.chosen) return;
      const cat = get().catalogue;
      if (step.chosen === RENTRER) {
        jouerFlowEntier(runFlow(get, set, flowDuRetour(chasse), undefined, porteur));
        return { applique: [] };
      }
      const flow = flowDeLaChasse(chasseur, chasse, step.chosen, cat);
      const activite = porteur.activite === undefined ? undefined : activityById(porteur.activite, cat);
      jouerFlowEntier(runFlow(get, set, activite
        ? flowDeLActivite({ ...activite, flow }, undefined, undefined, { periode: periodeDuFlow(get(), porteur.heroId, activite.id) })
        : flow, activite?.label, { ...porteur, activiteDuTest: activiteDuChoix(get(), chasse, step.chosen) }));
      return { applique: [] };
    },
    [CHUTE_RATTRAPEE]: (get, set, step) => {
      const metres = step.meta?.chuteMetres;
      const rangee = step.participants?.[0];
      if (typeof metres !== 'number' || !rangee || !estJete(rangee.result)) return;
      const cible = porteurParId(get(), rangee.id);
      if (!cible) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const { effectiveMetres } = fallFromTest(rangee.result, metres, get().catalogue);
      if (effectiveMetres <= 0) return { applique: [entreeDeSansObjet(nomDe(cible), { motif: 'chuteSansDegat' })] };
      ouvrirLesDegatsDeChute(get, set, cible, effectiveMetres);
      return { applique: [] };
    },
    chuteDe: (get, set, step, hero) => {
      const metres = step.meta?.chuteMetres;
      // Le dé n'a pas encore de résultat : l'étape est ouverte, rien à appliquer — le goulot repassera.
      if (typeof metres !== 'number' || !step.de?.result) return;
      // Cible introuvable = conséquence PERDUE : elle se DIT, comme la coque disparue (`ctxRepris`).
      if (!hero) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const applique = jouerLaChute(get, set, hero, metres, step.de.result.total);
      set(touchActors(get()));
      return { applique };
    },
    /** APPLIER du dé d'une échéance de séquelle (`ouvrirLesEcheances`). LDB 18 l.180, l.202 */
    echeanceDe: (_get, set, step, hero) => {
      const jours = step.de?.result?.total;
      if (!hero || jours === undefined) return;
      set((s: Jeu) => ecrireActeur(s, hero.id, (h) => ({ ...h, traumas: h.traumas?.map((x) => {
        if (x.uid !== step.meta?.sequelleUid || !x.joursDus) return x;
        const echue = structuredClone(x);
        echeanceTombee(echue, jours);
        return echue;
      }) })));
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    donnerAuxAutresBandes: (_get, set, c) => donnerAuxAutresBandes(set, c.avant),
    effetsProgrammes: (get, set, c) => jouerEffetsProgrammes(get, set, c.restants),
    reprendreFlow: (get, set, c) => jouerFlowEntier(runFlow(get, set, c.flow, c.label, c.porteur, c.issue)),
    opposerLeRival: (get, set, { noeud, label, porteur, rival, faces }) => { ouvrirLeTestOppose(get, set, noeud, label, ccDuPorteurDuFlow(get, porteur), porteur, { rival, faces }); },
  },
} satisfies FragmentDeTables;
