/**
 * Flux de combat (tour par tour) — module à part du store.
 * Fonctions (get,set) : combat, magie, IA, desengagement, effets. RNG via ./battleRng.
 */
import { emporterHorsDuBord, evacuerLesVehicules } from './stationABord';
import type { Id, RefDesignee } from '../data/schemas/grammaire/ref';
import { traitsPortes } from '../engine/talentsPossedes';
import { estDistrait } from '../engine/effetsActifs';
import { gestesDesEffets } from '../engine/gesteOffert';
import { nomDe } from '../engine/nom';
import { maxBy } from '../engine/pick';
import { armeDuTraitArme } from '../engine/creatureEquip';
import type { IconId } from '../data/schemas/icons';
import type { FabriqueDId } from '../engine/fabriqueDId';
import type { PlayerText, SansMarqueNonAffichable } from '../i18n/playerText';
import { nomDejaVu, porteurEnVue } from './visionDuGroupe';
import type { IdDIntention } from './designations';
import { chainStep } from './enchainerEtape';
import type { CritiqueSuspendu, Jeu, BattleState, PosteDuBord, ShootingStanceKey, GesteDeSuite, TourEnCours, AllureDeLIA } from './etat';
import { cleDeTour, pointeurDeplace, tourEnCoursDe } from './etat';
import type { Get, PatchDeFlux, Set as SetFn } from './flowTypes';
import type {
  PendingCast,
  PendingDeviation,
  PendingCritSeverity,
  CoupSuspendu,
  CoupDeTouche,
  CoupDuMarin,
  DecisionDeCritique,
  CritiqueVoulu,
  DeviationCtx,
  IllusionDeCritique,
  PendingBladeTrap,
  FreeAttackFreeze,
  BladeTrapFreeze,
  ScheduledRespawn,
  PendingVictory,
  Perte,
  PertesDuMembre,
  PendingAttack,
  CascadeTableDecl,
  CascadeTableDone,
  PendingMiscastStep,
  CascadeStep,
  CascadeRoll,
  BatchParticipant,
  CounterDeclaration,
  DeclarationDeContreSort,
  RituelEnCours,
  ReactionDeBouclier,
  RevealEntry,
} from './pendings';
import { cloreLesJets, FLOWS, parryWeaponOf } from './rollFlowSpecs';
import { actionGate, offresDeLActif, refusDeFocalisation } from './actionRegistry';
import {
  Combatant,
  HitLocation,
  Weapon,
  type WeaponLoadout,
  Difficulty,
  type ShipPoste,
  type CoverClass,
  type EffectSource,
  CATEGORY_BY_SOURCE_KIND,
  type Main,
  type DiseaseExposure,
  type ItemInstance,
  DIFFICULTE_PAR_DEFAUT,
  type LigneDeDR,
  type LigneDeSource,
  type LigneDeModificateur,
  avecDR,
  type AireDEffet,
} from '../engine/types';
import { hitLocationByShape } from '../engine/localisationDuCoup';
import { brasDeLaMain } from '../engine/localisations';
import { battleRng } from './battleRng';
import {
  entiteDAction,
  ev,
  evDuGeste,
  evLines,
  journaliser,
  prolonger,
  type AuteurDuGeste,
  type CombatEvent,
  type CombatEventKind,
} from './combatLog';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique';
import { discreetPrayerDifficulty } from '../engine/prayer';
import { t as tr } from '../i18n';
import {
  entreeDeFait,
  faitsDe,
  faitDObjet,
  nomDeSource,
  type Applique,
  type FaitApplique,
  type FaitDAvantage,
  type FaitDObjet,
  type IssueDObjet,
  entreeEnPresence,
} from '../engine/faits';
 // alias : `t` est un identifiant local très fréquent ici (cibles/jets)
import { TEMPO } from './monde/tempo';
import { beatHold } from './combatDirector';
import { programmer } from './plateforme';
import { directionVers, facingToward, DELTA_DIR8, DIR8_DELTA, DIR8_ORDER, type Dir8 } from '../geometry/dir8';
import { navireVise } from './navireOps';
import { setVesselHull, activeSeaPrecipitation, coqueDuNavireDeCampagne } from './seaVoyageFlow';
import { visibilityTestDRMods } from '../engine/seaWeather';
import { tableDeLaCoque } from '../engine/shipBuild';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import {
  resolveMelee,
  substitutionJetee,
  type SubstitutionJetee,
  resolveRanged,
  bestRangedDefense,
  rangedDefenseModes,
  rollRangedAttacker,
  combatValue,
  manieSansAugmentation,
  attackModifiers,
  rollMeleeAttacker,
  rollDisengageAttack,
  rollGrappleForce,
  issuesSelonLaTaille,
  GRAPPLE_TEST_CTX,
  assertAttackWeapon,
  locationLabel,
  lancerDeLaSecondeMain,
  compteDuCoup,
  profilDuCoup,
  apresDeviations,
  critiqueIgnore,
  sansLesCritiquesIgnores,
  type CompteDuCoup,
  toucheAuJetPose,
  rangeBandName,
  belowMinRangeBand,
  resolveStrayRangedHit,
  resolveMeleePassive,
  toucheDuTestDeDefense,
  armeDeMainPrincipale,
  coupAApplique,
  finishMelee,
  rollMeleeDefender,
  AttackResult,
  type RollBreakdown,
  ModLine,
  crowdMod,
  defenseTargetMods,
  composeAttack,
  frozenDifficulty,
  hydrateAttackTR,
  type DifficultyShown,
  defenseValue,
  defenseValueModParts,
  DEFENSE_LABEL,
  type DefenseMode,
  type LignesDeDefense,
  type ModeDeDefenseArmee,
  attackHandGate,
  canFireWhileEngaged,
  coupApplique,
  coupSansDefense,
  coupSansJet,
  type IncidentDuCoup,
  type IssueDuGroupe,
  freeAttackWeapon,
  defaultParryWeapon,
  defenseTestOf,
  advantageModLine,
  toucheAvecPrise,
  toucheNonIgnoree,
  attackTestOf,
  baseTestModLines,
  weaponSkillId,
  jeterLAttaque,
  tueDOffice,
  armeADesarmer,
  armeDeLaParadeOuDeLaMain,
  type SuiteDuMode,
  rangeBandId,
  paireTenue,
  porteLaParade,
  localisationATirer,
  jetPourToucherDe,
} from '../engine/combat';
import { ligneDeRegle, ligneParSeuil, rangeeDeRegle, testDeRegle } from '../engine/reglesChiffrees';
import {
  engage,
  engagesDe,
  markAttacked,
  isEngaged,
  isEngagedWith,
  decayEngagement,
  chargeAdvantage,
  clearEngagementOf,
  areInContact,
  reachTiles,
  meleeReachTiles,
  meleeReachRank,
  setContact,
  clearContact,
  armePlusLongue,
  setEngaged,
} from '../engine/engagement';
import { areGrappling, cleDeLaPriseResolue, clearGrapple, empoigner, grappleEnvMod, voieDEmpoignade, type IssueDEmpoignade } from '../engine/grapple';
import {
  elanDe,
  faitDElan,
  partenaireDElan,
  perdreLElan,
  porteLaReserve,
  poserLElan,
  regleDElanJoue,
  type RegleDElan,
} from '../engine/elan';
import { groupAdvantage } from '../engine/advantagePool';
import {
  avantageDuCoup,
  avantagesAuJet,
  appliquerLAvantage,
  campGain,
  campAdvantageHooks,
  campSpend,
  etatDAvantage,
  spendableAdvantage,
  attaquePayable,
  acheterUneAttaque,
  remettreLesAttaquesAchetees,
  roundEndAdvantageTransfer,
  coupDApresLElan,
  faitsDuRenversement,
} from './combat/advantagePool';
import { impossibleHorsDeSaTaille, sizeGap } from '../engine/size';
import { dir8Schema, type ModeDeTouche } from '../data/schemas/grammaire/valeurs';
import {
  budgetsDAllure,
  cibleImposee,
  mouvementImpose,
  refusDAttaquer,
  refusHorsDeLaCibleImposee,
  hasFreeWeaponAttack,
  courseGratuite,
  coutDeLAction,
  refusActionDepensee,
  refusActionIndisponible,
  refusDeCharge,
  refusDeCourse,
  doitFuir,
  refusDeLaMontureEmportee,
  refusMouvementEntame,
  refusPriereImposee,
  refusRampe,
  refusSetDejaChange,
} from './refusDuTour';
import { actionDePlusOfferte } from './endTurnGuard';
import {
  acrobatiesMeilleures,
  acrobatiesOffertes,
  adversaireDeReference,
  departLibre,
  voieDeDepartLibre,
  adversairesCouverts,
  peutFuir,
  peutSacrifierLAvantage,
  refusDEsquiveDeDesengagement,
} from './combat/desengagement';
import { adversairesEngages, bouclierDuBinomeEnJeu, effectifAuContactParmi, surnombreDeLAttaque } from './combat/surnombre';
import {
  ancreDeLaScene,
  auContact,
  corpsDe,
  distanceAuSol,
  distanceDeContact,
  footprintN,
  porteeDuContact,
  porteParLaScene,
} from './monde/footprint';
import {
  isUnbreakable,
  hasQuality,
  dangerousNine,
  hasBladeTrap,
  strikesLast,
  bouclierQuiCompte,
  estUnObjetMagique,
  qualiteACapacite,
  resolveQualities,
  severiteDesCritiquesDe,
  type ResolvedQuality,
  lignesDuTestALObjet,
} from '../engine/qualities/dispatch';
import {
  applyTriggeredEffects,
  maneuverEffects,
  freeAttackSourcesOf,
  jouerLIssueDuTest,
  ciblesDeLEffet,
  figerLEvenement,
  flowOffert,
  faitsDeLArmeAdverse,
  effectSourcesOf,
  exposeChaqueJour,
  type TriggerCtx,
} from './triggeredEffects';
import {
  reloadGrantsAssessAdvantage,
  shieldReactionCost,
  contreSurDefenseGagnee,
  contresEpuisees,
  talentCritExtraWounds,
  featuresOf,
  arcaneDomainIdOf,
  chaosDomainOf,
  hasBattement,
  hasDesarmer,
  distraireDe,
  canPreemptRanged,
  tirRapideDe,
  fuitSansBrise,
  attackModesFor,
  secondeArmeSansMomentum,
  retreatAdvantageCost,
  keptAdvantageOnDisengage,
  reglesIgnorees,
  sourceDeLaCapacite,
  lanceDeuxFois,
  qualitesDesImprovisees,
  defautsIgnoresDe,
  esquiveDegage,
} from '../engine/combatFeatures/dispatch';
import {
  runMultiplier,
  immuneToSpellDomain,
  traitALaCapacite,
  D10_AU_MOINS,
  seuilAtteint,
  type SeuilDeSauvegarde,
} from '../engine/traits/dispatch';
import {
  toucheParLIncantation,
  isMagicMissile,
  uniteDeLaColere,
  ciblesDejaPriees,
  priereFeraitPecher,
  spellTargetCount,
  consignerLaPriere,
  castBlockedBy,
  prayerSinLock,
  prayerTalentMissing,
  prayerBannedOn,
  evaluateMissile,
  spellDRModFor,
  spellSLFor,
  sousLeNi,
  talentSpellDRMod,
  zoneTalentSpellDRMod,
  ligneDeResistance,
  sousLaResistance,
  type MagieDuTest,
  modDeZoneContre,
  drDuSortContre,
  type PorteeDuSort,
  applyFullPower,
  entreeDIncantation,
  issueDuJetDIncantation,
  defaultCritChoice,
  castAfterCrit,
  spellRangeTiles,
  effectiveSpellRangeTiles,
  durationClockMinutes,
  castInfo,
  castingValue,
  castPenaltyLine,
  sujetDIncantation,
  incantationArcane,
  knowsCastingSkill,
  DIFFICULTE_DU_CONTRE_SORT,
  isDispellableSpell,
  soutenuPartners,
  castTestOf,
  lignesDuTestDeMagie,
  counterspellOutcomeFrom,
  rederiveCastSL,
  zdeDiameterMeters,
  formeDeLaZdE,
  porteeDeLaVisee,
  facteurDesSorts,
  type FormeDeZdE,
  composantLie,
  maitriseLaMalepierre,
  sourcesDeFocalisation,
  prendUnComposant,
  castInfoIsPrayer,
  sortDesVoisins,
  incantationCritique,
  castLandProbability,
  malepierreItemOf,
  consumeMalepierre,
  tiragesDImparfaite,
  focalisationAboutie,
  niSansFocalisation,
  reserveDeFocalisation,
  lancerVideLaReserve,
  focalisationCritiqueImparfaite,
  incantationFocaliseeEchouee,
  sortInfligeDesDegats,
  focalisationTestee,
  focalisationValue,
  drDuJetDeFocalisation,
  critiqueEtMaladresseDeFocalisation,
  entreeDeFocalisation,
  focusCriticalDR,
  roundsDeReserveAboutie,
  tableDeMaladresseDeFocalisation,
  type FocusResult,
  type CastResult,
  type CritChoice,
  type MissileResult,
  type CounterspellOutcome,
  type SpellLike,
  resolveMagicMissile,
  resolveCasting,
  diviniteDeLaPriere,
  castOvercastSurplus,
  testDuLancement,
  etatsDuLancement,
} from '../engine/magic';
import {
  type OvercastAxis,
  type OvercastSpell,
  overcastSourceOf,
  overcastDurationParts,
  overcastAxesFor,
  cransDOption,
  drRestantsDeSurincantation,
  valeurSurincantee,
  type AuxValeursInitiales,
  overcastStepCost,
  SANS_SURINCANTATION,
  extraTargetCapacity,
} from '../engine/overcast';
import { groupesPris, optionsDuLancement, optionsPrises, type GroupeDuLancement, type OptionDuLancement } from '../engine/optionsDuLancement';
import {
  slBonus,
  valeurSansTirage,
  type DrsDuCtx,
  valeurAuDR,
} from '../engine/formule';
import { demandesDeDes } from '../engine/faitsDOp';
import {
  certainFlowOps,
  evalCondition,
  spellFlowFor,
  cibleLue,
  spellOps,
  sortAUnePasse,
  opsDuSortAuNavire,
  flowHasFreeAttack,
  flowPorteUneOp,
  type DeclencheurDAttaqueGratuite,
  flowHasImpureOp,
  flattenFlow,
  reecrireLesOps,
  EMPTY_FLOW,
  testFlow,
  type FlowTest,
  avecLeContexteDEtat,
  spellEffectOps,
} from '../engine/flowCore';
import { combatConditionCtx, projectileFrappe } from './combat/flowEval';
import { faitsDuLieu } from './faitsDuLieu';
import {
  applyOps,
  estOpDAttaquesSubies,
  entreeSansObjet,
  reussiteSansObjet,
  sansObjetDeLaRangee,
  SELF_REF,
  sourceDuCtx,
  vientDeMagie,
  type GameOp,
  type OpsCtx,
  type PerteHorsCoup,
  formulaExpectation,
  opSansObjet,
  difficulteDeLaGardeParFM,
  durationFromCtx,
  incomingAttackLines,
  type SortDeLIllusion,
} from '../engine/ops';
import { applySummon, purgeExpiredSummons } from './summonFlow';
import { incomingDamageNullified } from '../engine/mitigation';
import { payerLUsage, runConsumable } from './consumableFlow';
import { opsDeLUsage, sourceDeLUsage } from './verdictDeConsommation';
import { deDesVents, documentDesVents } from '../data/schemas/catalogue/vents-tourbillonnants';
import { windsModFromRoll } from '../engine/windsOfMagic';
import { formesAuChoix } from '../engine/formesAuChoix';
import {
  faitDuGainDeCorruption,
  gainCorruption,
  liesParLaCorruption,
  testDExposition,
  crochetsDeCorruption,
  acquerirLesCorruptions,
  laisserTomberLesCorruptions,
  releverLesCorruptionsDuCoup,
} from './corruptionFlow';
import { corruptionGain, EXPOSURE_LADDER, recoitLaCorruption, type ExposureLevel } from '../engine/corruption';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { critTableSchema } from '../data/schemas/grammaire/valeurs';
import { critiqueDie, critiqueDoc, type JeuDeCritique } from '../data/schemas/catalogue/criticals';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import {
  auDomaineDuLancement,
  canCastFromGrimoire, carriedGrimoire,
  domaineDuLancement,
  refusDeLireAuGrimoire,
  talentSuspenduDuSort,
} from '../engine/grimoire';
import { perteDeFocalisation, politiqueDIncantation } from '../engine/politiqueDIncantation';
import { effetsDeLaLecture, lectureDe, parcheminsDe, refusDeLier } from '../engine/lecture';
import { refusDInventaire } from './verrousDeFiche';
import { sortsDisponibles } from '../engine/sortsDuPnj';
import { effectiveCastingNumber } from '../engine/castingNumber';
import {
  rollMiscast, cadrerLeContrecoup, contrecoupALier, componentDowngrade, miscastTableId, miscastTableRows, miscastRowSource, miscastDie, miscastTables, LIBELLE_DE_GRAVITE,
  type MiscastSeverity, type MiscastResult,
} from '../engine/miscast';
import {
  evaluateTest,
  isDoubleRoll,
  easeDifficulty,
  hydrateTR,
  cibleBrute,
  cibleDe,
  cibleMesuree,
  estJete,
  verdictNaturel,
  avecModificateur,
  reverseRoll,
  type VainqueurOppose,
  type TestResult,
  type CibleMesuree,
  rejeuSansLaLigne,
  cibleDuJetDeCombat,
  cibleDuTest,
  type EchecSansJet,
  type JetDeTest,
  type JetPose,
} from '../engine/tests';
import { getTestPolicy } from '../engine/testPolicy';
import { effectiveChar, bonus, bonusDe, bonusDeForce, forceDuPorteur } from '../engine/characteristics';
import {
  assiste,
  membreAuTest,
  possesses,
  soutienDe,
  testValue,
  type SupportDetail,
  type TestDesigne,
  type SujetContextualise,
} from '../engine/skills';
import { libelleDeSpecSource, refLabel } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { IdsParEspace } from '../data/schemas/_ids.generated';
import type { file as fichierDesActions } from '../data/schemas/defs/actions';
import { exposedCrew, synchroniserLesEtatsNavals } from '../engine/shipCritical';
import { ouvrirLesCritiques } from './critiqueDeNavire';
import { endShanty, membreDuBord, monterLesVagues, resolveShipUnits, withCrewActed } from './shipCrew';
import { beginShipwreck } from './shipwreck';
import { isInanimate, isStructure, peutLancerLeTest, ramVsNonDoor } from '../engine/structures';
import {
  CATEGORIE_DES_CRITIQUES_DE_STRUCTURE,
  lireCritiqueDeStructure,
  type StructureCriticalResolved,
} from '../engine/structureCritical';
import { structureCriticalsDie, tableDesCritiquesDeStructure } from '../data/schemas/catalogue/structureCriticals';
import {
  actorIn,
  auContactDeLaSerie,
  autresDuLien,
  choisitSaMontureHorsCombat,
  ecrireActeur,
  entreesDesFaits,
  inBattleId,
  tientLeTour,
  porteurParId,
  possessionEnJeu,
  acteursEnJeu,
  betesSuivies,
  corpsDuCouple,
  aAgiCeRound,
} from './monde/combatants';
import { ecrireLeCorpsDeLaBete, estLieeAuMaitre, partageLaVie } from '../engine/possession';
import { detruireLaPossession } from './possessionsFlow';
import { checkPartyWiped } from './partyWipe';
import { choixDeCiblesDuSort, filtreDeCiblesDuSort, sortInscrit } from './reglagesDIncantation';
import { ficheDuPnjDeScene, nomDIndividu } from './monde/sceneNpc';
import { groupesDesPresents } from './personneChoisie';
import { garanti } from '../lib/garanti';
import type { QualityCapabilities } from '../data/schemas/defs/qualities';
import { progresDeDissipation, progresDeFocalisation, progresDeRecharge, roundsDeFocalisationAttendus } from './progresEtendu';
import { exposeAuxVents, touchActors, ventsDuLancement, windsMagicModOf, seaMagicContext, ventsAnnonces } from './combatOrParty';
import { apercoit } from '../engine/perception';
import { campDeNature, campOf, relationBetween, estUnHeros, followsCharacterRules, effectivelyHostile, tireSesMunitions, type Camp } from '../engine/relations';
import { loadRegister, weaponLoaded, reloadProgressOf, objetSourceDeLArme, isWeaponActive } from '../engine/weaponLoad';
import {
  recomputeLoadout,
  loadoutSetActive,
  armesDuSet,
  setCompatibleAvecSangle,
  weaponWithAmmo,
  loadedAmmo,
  porteeDeTir,
  loadWeapon,
  unloadWeapon,
  setReloadProgress,
  spendChamberedRound,
  consumeAmmo,
  libelleMunitionRequise,
  blessuresDeCritiqueEnMoins,
  damageArmour,
  deviatableArmourAt,
  casserLaPieceBaclee,
  type TrappingResolver,
  lacherLArme,
  laisserTomber,
  rederiverLArmeTenue,
  endommagerLArmeTenue,
  weaponIdentity,
  lacherLaTenue,
  objetTenu,
  bouclierPorte,
  REACH_IDS,
  retirerLesUnites,
  mainLibrePour,
  isRation,
  objetsDeMetal,
  detruireLObjetVise,
  type ObjetVise,
  contexteDeNaissanceDObjet,
  gabaritDObjet,
  profilDArmeDuGabarit,
  type JetPourToucher,
} from '../engine/items';
import type { FormuleSansTirage } from '../engine/ops';
import { crochetDuSol, lacherAuSol, lacherLeBouclierDuBinome } from './objetsAuSol';
import { payerLesVictoires } from './paieDesAmbitions';
import { crochetsDeBlessure } from './combat/perteHorsCoup';
import { bouclierDeLaDefense, casesDeLaPoussee, payerLaReaction, reactionsDuBouclier, reactionSurDefenseGagnee } from './combat/porteBouclier';
import { itemCapability } from '../engine/capabilities';
import { mouvementDeVol } from '../engine/encumbrance';
import {
  isOutOfAction,
  peutPrendrePourCible,
  appliquerMortSubite,
  retirerLEtat,
  hasCondition,
  cannotDefend,
  sansCouvertDeStructure,
  canTakeAction,
  applyZeroWounds,
  loseWounds,
  hemorragieImmediate,
  inDeathCondition,
  causeDeLaMortLente,
  stacks,
  incomingMeleeAdvantage,
  effectRef,
  COND,
  isActionLocked,
  isConditionLocked,
  regleDeLaPose,
  sansReactionAuxEtats,
  ecoulerLeTourDe,
  basculerHorsDeCombat,
  viderLesBlessures,
  partiDebout,
  sortirDeLaRencontre,
  sourceDeLEtat,
  poserLEtat,
  armeTientUnPion,
  finDEffet, removeActiveEffects,
  drDesEffets,
  inattaquable,
} from '../engine/conditions';
import {
  armeDesTentacules,
  attaqueDeCle,
  attaquesNaturelles,
  attaqueNaturelle,
  souffleDuType,
  selfManeuversOf,
  type AttackKind,
  type CreatureAttack,
  type ManoeuvreComposee,
} from '../engine/creatureAttacks';
import { consumeActiveFlag, hasActiveFlag } from '../engine/activeFlags';
import { capacitesDeLArmureA } from '../engine/pieceDArmure';

/** La garde de la sévérité d'une Blessure critique que `c` inflige avec `arme` : au choix du porteur (`lanceDeuxFois`
 *  `critique`), au choix entre le jet et ses chiffres inversés (capacité `critiqueInversible`), imposée au plus bas
 *  (capacité `critiqueAuPlusBas` de l'arme, ou d'une pièce que `cible` porte à `lieu`), un seul jet sans aucune ou quand
 *  un choix et le plus bas s'annulent (valeur maison, #6968). Point de fusion unique. LDB 41 l.170 ; AA 13 l.57 ;
 *  CRB 086 l.304 ; CRB 024 l.54 ; ADE II 04 l.248, l.364 */
function gardeDuCritique(
  c: Combatant | undefined | null, arme: Weapon | undefined, cible: Combatant, lieu: HitLocation, cat: Catalogue,
): DeviationCtx['critTwice'] {
  if (!c) return undefined;
  const auChoix = lanceDeuxFois(c, 'critique', cat) ? 'auChoix' : qualiteACapacite(arme, 'critiqueInversible', cat) ? 'inversible' : undefined;
  const auPlusBas = qualiteACapacite(arme, 'critiqueAuPlusBas', cat) !== undefined
    || capacitesDeLArmureA(cible, lieu, cat).some((caps) => caps.critiqueAuPlusBas);
  if (auPlusBas) return auChoix ? undefined : 'auPlusBas';
  return auChoix;
}
import {
  flowDuDomaine,
  isSorceryDomain,
  domainEnvironmentBonus,
  domainSeaFocusCritMiscastMajeure,
  effetsDesAttributs,
} from '../engine/domainAttributes';
import {
  decayZones,
  discTiles,
  entreeDeZone,
  wallTiles,
  type ImpactEnAttente,
  clampZoneTiles,
  resolveZoneMeters,
  casesDeLaZdE,
  casesCouvrent,
  type BattleZone,
  type PartDeZone,
  type Teleportation,
} from './monde/zones';
import { carryOverState, entreeEnRencontre, sortieDeRencontre } from '../engine/persistence';
import { auteurDeLaCause, constaterDeces } from '../engine/fortune';
import { valeurDeLaReserve, varierLaReserve } from '../engine/talentEffects';
import {
  expositionDue,
  applyContraction,
  symptomeALaCapacite,
  diseaseDefs,
  epreuveDeContraction,
  sujetDeContraction,
  tireSonEpreuve,
  type EpreuveDeMaladie,
  type PorteurDeMaladies,
} from '../engine/disease';
import {
  resolveCritique,
  findCritEntrySuffered,
  etatsDuModeDeTouche,
  jeuDeCritique,
  critiquesDuCoup,
  relanceLaLocalisation,
  estUnCoupCritique,
  type CauseCoupCritique,
  porteurDeCritique,
  regimeDePorteur,
  type OrigineCritique,
  severiteDuPorteur,
  type OptionsCritique,
  critiqueTriviale,
  type CompteDesCritiques,
  critEntryCodexCategory,
  prendreAmputationsDifferees,
  critTableKeyFor,
  critTableRows,
  type CriticalResolved,
  type CritTableKey,
  opsIllusoires,
} from '../engine/critical';
import { deDeLaTableTiree, facesDuDe, findTableEntry } from '../engine/tables';
import {
  isFumble,
  incidentDeTir,
  estATirer,
  oupsTire,
  jetDuTest,
  CLE_TIRAGE,
  type Maladresse,
  desDOups,
  desDeBrisDeLame,
  casseSurMaladresse,
  CLE_SOLIDE,
  CLE_DE_LA_TABLE_DE_SALVE,
  armeAPoudre,
  type OupsResolved,
  type DemandeDeCasse,
} from '../engine/oups';
import { documentDesOups, oupsDie, oupsTable, tableDIncidentDeTir } from '../data/schemas/catalogue/oups';
import { issueDeMarge, issueDeTest } from '../engine/issueDeTest';
import { lireSalveMisfire, TABLE_SALVE_MISFIRE } from '../engine/artilleryMisfire';
import { artilleryMisfireDie } from '../data/schemas/catalogue/artilleryMisfire';
import {
  traumaAvecConvalescence,
  dechirureFractureFicheId,
  poserDesSequellesPassageres,
  poserLesSequelles,
  maxFingersLostForWeapon,
  plaiesDuCoup,
  reinjuryBleed,
} from '../engine/trauma';
import {
  effectiveWeaponDamage,
  solideSaveThreshold,
  sauvegardeImperdable,
  effectiveWeapon,
  armeSousLaConsequence,
  sansEquipe,
  type WeaponContext,
} from '../engine/weaponDamage';
import { deDeDispersion, demiDistance, rangeeADistance, rangeeDeDispersion, scatter } from '../engine/scatter';
import { dissipateSpell, isFromSpell, type DispellableSpell, type EffetsRetires, isSpellActive } from '../engine/dispel';
import { TIME_COST } from '../engine/timeCost';
import { MINUTES_PER_DAY, dayIndex } from '../engine/clock';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDu } from '../engine/catalogueDu';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import {
  coeurDeLaPartie,
  collectionDuCatalogue,
  entreeDe,
  entreeOfferteDe,
  regle,
  regleActive,
  type Catalogue,
  type EntreeDuDataset,
} from '../data/schemas/catalogue/catalogue';
import { momentDeLaRecuperation } from '../engine/regimeDesBlessures';
import { combatStakeRef, derivedStake, stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { lieuTire, localisationTiree, TABLE_DE_LA_JAMBE, tableDeLocalisation, TABLES_DE_MEMBRE } from './tablesDeLocalisation';
import {
  documentDesCritiquesDeStructure,
  porteLesIncidentsDeSalve,
  reglesDEmpoignade,
  tablesDesCritiquesDuLivreDeBase,
} from '../data/schemas/catalogue/documentsDeCombat';
import { memoParIdentite } from '../lib/memoParIdentite';

export type JeuAvecCatalogue = Jeu & Partial<CatalogueDeLaPartie>;
type ActionId = IdsParEspace[typeof fichierDesActions];
type SpellData = EntreeDuDataset<'spells'>;
type ManeuverDef = EntreeDuDataset<'maneuvers'>;

/** Résout sous son id stable un sort du flux de combat. */
const resolveSpell = (id: string, cat: Catalogue) => entreeDe('spells', id, cat);
import { toBrass, fromBrass } from '../engine/money';
import { perdreUnHomme } from './marques';
import { partyMoneyTotal, condCtx, cotisationDuPrix, porteursDeLaCotisation } from './bourseFlow';
import {
  Scene,
  isMerScene,
  setStructureDown,
  setTileCollapsed,
  parapetTilesAbove,
  heightAt,
  surfaceDAtterrissage,
  structureIsDown,
  climbEdgeBetween,
  type VictoryCondition,
} from './monde/scene';
import { drDuPorteur } from '../engine/apportsDeLaFiche';
import { echelleDe, echelleDuFait, sceneMetresPerTile, type Echelle } from '../geometry/grid';
import { STEP_MAX_M } from './monde/relief';
import { bornesDeLaScene, pointDeChute } from './monde/espaceDeLaScene';
import { placeCombatant, placerLeCouple, positionPosee, spawnEnemy, terrainSousLeCorps } from './monde/spawn';
import { rollInitiative, combatOrder } from './combatSetup';
 // relance d'Initiative par Round (LDB 13 l.43)
import {
  testDuCavalier,
  corpsQuiForce,
  horsDuTirEnSelle,
  peutTournerSaMonture,
  insertByInitiative,
  corpsQuiPorte,
  corpsQuiRecule,
  mountedAttackMods,
  mountedDodgeMods,
  mountMovement,
  mouvementDonne,
  mouvementDeMarche,
  budgetDuTourDeCourse,
  mountOf,
  dmgProxyDuCoup,
  mountableNear,
  casesParcourues,
  depenserLeMouvement,
  prendreToutLeMouvement,
  metresDeFuite,
  echelleDeMarche,
  reserveDeCourse,
  movementRemaining,
  resteDuBudget,
  refusDuMouvement,
  riderFearSize,
  combatGeomOf,
  attackGeomOf,
  meleeWeaponInRange,
  desengagerLeCouple,
  montureNonDressee,
  actionDeLaMonturePrise,
  isControlledMount,
  ciblesDeLaMonture,
  ciblesDirigees,
  courtSansAction,
  prendreLActionDeLaMonture,
  pickAttackWeaponList,
  fuitSonAdversaire,
  moveDeFuiteDe,
} from './mount';
import {
  distanceDeCombat,
  cibleDegagee,
  couvertDuCoup,
  couvertDuTir,
  lineOfSightCover,
  losClear,
  pointVise,
  corpsInterposes,
  trajetDroit,
  trajetSubi,
  tileSeenByFoe,
  makeLosMemo,
} from './monde/lineOfSight';
import { ciblesDeLaVisee, gacherLaVisee } from './visee';
import { etiquettesDesObjetsPortes, sourcePsyAuCombat, sourcesPsyEnVue } from './monde/porteurs';
import { couvertDepuisDifficulte, couvertLePlusProtecteur } from '../engine/cover';
import { couvertDuPoste } from '../engine/navalTraits';
import {
  shipOfCrew,
  stationTenue,
  vehiculeDeBord,
  mountedWeaponBears,
  servingCrewPresent,
  servablePostes,
  equipeComplete,
  serveAtPoste,
  crewPosteOf,
  rechargeDuTour,
  posteDeLaBataille,
  armeDeLaRecharge,
  dechargerApresUsage,
  seuilDeRecharge,
} from './monde/shipPostes';
import { isVehicle, estNavire } from '../engine/coque';
import { ETATS_HORS_DE_COMBAT } from '../engine/etatsHorsDeCombat';
import { targetArc, headingToBear } from './monde/fireArc';
import { avecLesCapsDuGeste } from './orientation';
import { capEnCombat, provenanceDesNavires, vientDeFace } from './planDeNavire';
import { ouvrirLUsure } from './usureDArmure';
import { bearingPostes, mostArmedSide } from './monde/shipBattery';
import { manoeuvrerParLeBarreur, viragesAdmis } from './shipManeuver';
import { crewedFireWeapon } from '../engine/crewedWeapon';
import { warMachineFireWeapon, warMachineCrewRequired } from '../engine/warMachineCrew';
import { machineEnMarche, machineSansEmploi, pushCrewOk } from './siegePush';
import { executerPoussee, preparerPoussee } from './pousseeDeCombat';
import {
  fearSourceFor,
  groupesDeSource,
  groupesDesVises,
  idDeSource,
  libelleDeSource,
  sourceDejaAffrontee,
  type SourceEnVue,
  refreshAllDefendedPsych,
  sansPeurFace,
  sansPeurVs,
  afflictionsDe,
  type PsychAffliction,
  isPsychImmune,
  isFrenzied,
  clearPsychOf,
  targetedTriggers,
  psychologiesEclipsees,
  psychResolution,
  psychBranchFlow,
  cibleLabel,
  PSY,
  psychTest,
  sousPeur,
  indiceDePeur,
  vise,
  ciblesDePulsion,
  pasDePeur,
  difficulteDEntreeEnFrenesie,
  psychImmuneToFrom,
  sourceCombattant,
} from '../engine/psychology';
import { ouvrirLeTrauma, subirLaTerreur } from './cibleAcquise';
import { appliquerLaBrancheDePsychologie, reussirLePremierTest } from './encounterPsychFlow';
import { opPsy } from '../engine/psych/opsPsy';
import { estCibleType, identiteDeCiblage, libelleDePsy, type CiblePsy } from '../engine/psych/ciblage';
import { jourDeVoyageActif, meteoDuLieu } from './meteoDuLieu';
import type { MagicEnvironment } from '../engine/magicEnvironment';
import { magieDuLieu } from './magieDuLieu';
import {
  weatherRangedUseless,
  weatherPowderUseless,
  weatherLightningNervous,
  severiteDExposition,
  weatherAttackLine,
  weatherCondition,
  temperatureDef,
} from '../engine/travelStages';
import { exposureShelterFromTent, exposureTestCount, type ExposureKind, type ExposureSeverity } from '../engine/exposure';
import { groupeAPoudre, isThrownWeapon, maniementRetenu, sansAugmentationDuGroupe } from '../engine/weaponGroup';
import {
  distancesDeMarcheVers,
  placesAPortee,
  moveReachFor,
  flyReachable,
  reachable,
  fleeReachable,
  nApprochePas,
  pushAway,
  pullToward,
  pathTo,
  sensDepuis,
  tileKey,
  tileFromKey,
  estUnEspaceClos,
  Pt,
  arretSurLeChemin,
  porteeFiltree,
} from './monde/path';
import { terrainEntree } from './monde/terrain';
import { casesDansLaPortee, chebyshev, distanceEntre, porteeEnCases } from '../engine/grid';
import {
  adversairesDe,
  chooseEnemyAction,
  consumeAiRanking,
  decisionNotee,
  degatsDeLaFrappe,
  frappeEsperee,
  gardeSaDistance,
  nouveauMemoDeLaDecision,
  sortDeLAction,
  type EnemyAction,
  type EnemyTurnInput,
  type CastableSpell,
  type AiCandTrace,
} from './monde/ai';
import {
  HORIZON_DE_BENEFICE,
  cloneSousLesOps,
  degatsMoyensDuSort,
  drsMedians,
  expectedDamage,
  harmOfOps,
  issuesDeLaManoeuvre,
  opChiffree,
  soinPerdu,
  spellActionValue,
  tortAuxSiens,
  valeurDeLaManoeuvre,
  valeurNetteDeZone,
  FRIENDLY_FIRE_AVERSION,
  bestAttackEV,
} from './monde/aiSpellValue';
import {
  opIsDamage,
  opIsHostileControl,
  spellIsOffensive,
  sortDansSaZone,
} from '../engine/polariteDesOps';
import {
  chargeReach,
  mouvementDeSaut,
} from '../engine/movement';
import { plageNaturelle, type DiceSpec, type RNG } from '../engine/dice';
import { consommableDe, isConsumable, objetChargeDe, pouvoirDeLObjet, type UsageVise, usageConsommeLObjet } from '../engine/consumables';
import { ancreDeLaZdE } from '../engine/spellRange';
import { sautsDeLaScene } from './monde/jumpMove';
import { refusDeSaut, sautsDuTour, type SautDuTour } from './saut';
import { bus, EVT } from './bus';
import { emitCombatEvent } from './combatEvents';
import { peserLesBandes } from './deroute';
import { jouerSurChacun, risquerLeLieu } from './integrite';
import { courirDansLeNoir } from './tenebres';
import { effectiveSize } from '../engine/size';
import { offrirLaPoursuite, passerLOccasion, poursuivreLesFuyards } from './poursuiteDuCombat';
import { proposerLaPoursuite } from './poursuiteDuDesengage';
import { balayerLesGrappins, estAmarree, tientSaLigne } from './grappins';
import { massBattleTrackHit } from './massBattleFlow';
// Géométrie de combat (`combatGeometry`) et gestes de placement (`combatPlacement`) — usage interne.
import {
  arriveeOccupee, moveEnv, inRect, occupied, seChevauchent,
  combatantsWithinRadius, isFlankOrRear, smokeOf,
} from './monde/combatGeometry';
import { maladresseDuPassage, passageARamper, terrainsFermesA } from './monde/passages';
import {
  caseLibreAutourDe,
  degageDeSonChemin,
  displaceSmaller,
  garderLesFichesDesPnj,
  removeEntities,
  applyZoneCrossings,
  emettreLeDeplacement,
  ancreSurLaCaseLiberee,
  reculPerturbant,
} from './combatPlacement';
import { releaseSeat, releaseUnavailableSeats } from './monde/seating';
import { resolveWeaponArea, areaTargets, blastRadiusTiles, type AreaTargets } from './combatArea';
import { combatAdvanceBlocked } from './combatGate';
import { eclairagePourLePorteur, perceivedTiles } from './visionState';
import { cadenceAutoCombat } from '../engine/cadence';


// ---------------------------------------------------------------------------
// Helpers internes
// ---------------------------------------------------------------------------

export function activeCombatant(battle: BattleState): Combatant | undefined {
  return inBattleId(battle, battle.order[battle.turn]);
}

import { objetDuNarratif } from './monde/resolveursDuNarratif';
import {
  pushReveal,
  pushCombatStep,
  applyEffects,
  gearFromEffects,
  butinDesVaincus,
  avantLesPertes,
  pertesDuCombat,
  drainPendingLog,
  enfilerAuJournal,
  ouvrirChute,
  cloturer,
  comptePorteursDeSuite,
  confierLaSuite,
  ctxRepris,
  revealPurpose,
  nePeutPasDifferer,
  ouvrirLesDes,
  ouvrirLesEcheances,
  jouerFlowEntier,
  jouerLesClotures,
  lierLaSuite,
  rendreALEquipage,
  MAIN_RENDUE,
  adjacentAuMeneur,
  soutiensPossibles,
  type SignalDeSuite,
} from './combatEffects';
import { alliesAEncourager, alliesAPorteeDeVoix, teamCommandMod, valeurDuChefDeGuerre } from './monde/commandTeam';
import { collectHeroRoundEndUpkeep, tirerLesVents } from './combat/roundHooks';
import { aiDriven, controlsCombatant, defenseSurfaced, detientLAutoriteDuJeu, withActingSeat } from './netOwnership';
import { jetSurfaced, siegeDe, tenuParUnHumain } from './sieges';
import { issueDeLaRecuperation } from './combat/recover';
// effets de bord de tour (onTurnStart/onTurnEnd, dont la sortie de Frénésie en données) + gate d'action (Mandragore)
import {
  fireTurnStartTriggers,
  fireTurnEndTriggers,
  ouvrirLeTestDePerteDeSang,
  memoireDeLInvisible,
  ouvrirLesReperages,
  resolveActGates,
} from './combat/turnHooks';
// usage interne (applyCast : exécuteur de Flow de sort EN COMBAT, after-aware → canal de journal unique ; Surprise : opposition figée + bande de guetteurs)
import {
  dansUnEvenement,
  eprouverUneFois,
  runCombatFlow,
  routeTriggeredTest,
  rollFrozenOpposedAttacker,
  sujetDeLOpposition,
  frozenOpposedBatchStep,
  simpleBatchTestStep,
  jouerLesFinsDEffet,
} from './combat/triggeredTest';
import { defaireLesCouples } from './combat/desarconnement';
import { reveiller } from './combat/reveil';
import { gardesQuiVoient, sentinelleQuiAlerte } from './combat/sentinelle';
import { eviterLePremier } from '../engine/premierEvite';
// Sauvegardes post-touche en registre `HitModifier` ordonné (noyau/combat/hitModifiers, module FEUILLE) : SITE UNIQUE
// des sauvegardes de touche (applyAttackResult, applyCast), et leur prévision (`faitsAuJet`).
import {
  destinAvantLesDegats,
  avantLeCoupEnSuspens,
  destinEnAttente,
  issueNiee,
  ouvrirLaFenetreDuDestin,
  runHitModifiers,
  toucheAuJet,
  toucheSauvee,
  seuilsContreLeSort,
  type AbsorptionDUnObjet,
} from './combat/hitModifiers';
import {
  bestDefenseMode,
  defenseDeMelee,
  feinteOfferte,
  feinteDeLIA,
  frappeDArmeJouable,
  frappesDArmeDuTour,
  freeAttackTargetOk,
  gratuitesRestantes,
  gratuiteDeLaPrise,
  poserLeDelai,
  payerLaGratuiteDeLaPrise,
  refusDeLaManoeuvre,
  refusDuPrixDeLEmpoignade,
  OFFRE_D_EMPOIGNADE_PAR_TENTACULE,
  MELEE_MANEUVER_KINDS,
  testDeCombatBrut,
  resolveManeuver,
  appliquerLaManoeuvreSurCible,
  avantageDebite,
  availableAttacks,
  attaqueImmediate,
  ciblesDeManoeuvre,
  battementFoes,
  distraireFoes,
  adversairesADesarmer,
  adversairesAIntimider,
  meilleurTestDuDistraire,
  resolveDistraire,
  resolveBattement,
  type AttackOption,
  refusDeCibleDeManoeuvre,
  valeurDeLaZone,
} from './combatManeuvers';
import type { ArgumentsDuReglage } from './reglagesDuJet';
import { sansCorps, type HostJet } from './slotsDeJet';
import type { Effect, Flow } from '../data/schemas/defs-scenes/effets';
import {
  runCascadeImmediate,
  rollTableStep,
  laisserTomberLesEtapes,
  pushStep,
  drDuJetDeCascade,
  sortirDeLHote,
  etapesDeLaFenetre,
  stepInteraction,
  type TableStepDef,
  type TableStepCtx,
  type CascadeApplier,
  jetDeLEtape,
  jouerLesFenetresDuPiloteIA,
  jouerPourLIA,
  denouerLaRangee,
  traceDeLaRangee,
  marquerLeChefDeGuerre,
  bornerLaSequenceOuverte,
  confierLaBorne,
  oppositionDeLEtape,
  libererLesPnjsHeberges,
  purposeDeLaCascadeEnCours,
  ouvrirAuSlotLibre,
} from './cascade';
import type { ActionsDuNoyau } from './actionsDuNoyau';
import { inversionDeTalent } from '../engine/reverseToken';
import { nightBands, splitBandRows } from './nightBands';
import { combatEndBands, combatEndRowMeta } from './combatEndBands';
import type {
  CascadeStepMeta,
  ChaineDeBalayage,
  EnchainementDuCoup,
  TirsDeBordee,
  RebondDeChaine,
  SauvegardeSuite,
  CoupALocaliser,
  CritiqueSansTouche,
  CoupRetenu,
  SouffleDeSort,
  SortSurLaCible,
  SuiteDeCoup,
  ToucheDeProjectile,
  PendingCasseDArme,
  QueueDuCoup,
  Suite,
} from './pendings';
import { causeDuProjectile, recompteurDuCoup } from './combat/compteDuCoupSuspendu';
import {
  APRES_COUP,
  type JetDuGroupe,
  type DispersionDifferee,
  type FileDeFrappes,
  type IssueOpposee,
  type SortJoue,
  type SupportDuSort,
  type MunitionPerdue,
} from './pendings';
import { refuserGeste, refuserGesteDuSiege } from './refusVisible';
import {
  rollStep,
  surfaceOf,
  surfaceRow,
  monoStep,
  pousseSi,
  hostStep,
  idDansLaSequence,
  openSequence,
  openBand,
  pushHost,
  worldStep,
  pushTableDone,
  pushTable,
  pushChoice,
  pushMono,
  gardeDeDeuxJets,
  plusBas,
  choiceStep,
  pushBand,
  pushDisplay,
  pushDie,
  tableStep,
  makeBandFactory,
  stepDetail,
  stepPrecision,
  stepPsych,
  stepSansPeur,
  testeurDOffice,
  candidatsDuTest,
  composerLeJet,
  avecLaLigneDe,
  candidatsDeLEtape,
  participantsDuJet,
  ouvrirLEtape,
  type ChoiceSpec,
  type HostSpec,
  type LigneDuGroupe,
  type TableSpec,
} from './rollSeam';
import { designeGaranti, rollLine, type RollLineParts } from './ligneDeJet';
import { appliquerAtoutOptionnel } from '../engine/atoutsOptionnels';
import { ligneDeContraction } from './contraction';
import {
  avecLesTemps,
  bandeDeContraction,
  crochetDeMaladie,
  etapesDesEpreuves,
  ouvrirLesEpreuves,
  porteurDeContraction,
  type EpreuveATirer,
} from './maladiesALaPorte';
import { revealToStep } from './revealStep';
import { ouvrirLeCritique, cloreLeCritique } from '../engine/suiviDesCritiques';
import type { Cloture, PendingCascade } from './pendings';
import { poursuivreLaChargeDeChoc } from './combat/chargeDeChoc';
import type { BuiltCascadeStep } from './stepBrand';
import { zoneEnPose, zoneNonPosee, type ZoneEnPose } from './targetingHolder';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import {
  entreeDeConsequencePerdue,
  entreeDeDonnee,
  entreeDEtapeDuSort,
  entreeDeGeste,
  entreeDeSansObjet,
  type Designe,
  type EntreeDuJournal,
  entreeDeJalon,
  type RaisonDuRefus,
} from '../engine/journal';
import { recapDe } from './recapLine';
import { herosPlaces } from './compagnies';
import { effetAgissant, effetsAgissants, tempsSuspendu } from '../engine/suspension';
import { mirrorPools } from '../engine/advantagePool';
import { chancesDuJet, conditionsTenues, modulationDuJet, partieDuPorteur, soldeAttendu } from './soldeDuJet';

/** L'Avantage que l'État du défenseur accorde à l'assaillant en mêlée, lu en DONNÉES (`incomingMeleeAdvantage` →
 *  `passive` `incomingAdvantage`, kind `etat`), jamais par le nom de l'État. Le gain profite au jet en cours puis
 *  persiste : à appeler une seule fois par attaque, avant le 1er jet, pas sur une relance. LDB 16 l.125 */
export function applyIncomingMeleeAdvantage(get: Get, attacker: Combatant, target: Combatant, weapon: Weapon): void {
  const adv = weapon.type === 'melee' ? incomingMeleeAdvantage(target, get().catalogue) : 0;
  if (adv > 0) {
    campGain(get, attacker, adv, 'contenu');
    attacker.gainedAdvThisRound = true;
  }
}

/** Le coup d'un invisible que `target` n'aperçoit pas : elle est Surprise, et sait qu'on l'attaque (effet
 *  `memoireDeLInvisible`, qui ouvre son Test de repérage des Rounds suivants). À appeler avant le premier dé du coup. VDM 12 l.556 */
function surprendreParLInvisible(get: Get, attacker: Combatant, target: Combatant): void {
  const { battle, catalogue: cat, forgerUnId } = get();
  // Un leurre laisse voir le corps : seul l'invisible échappe à `apercoit`.
  if (!battle || isInanimate(target) || isOutOfAction(target, cat) || apercoit(target, attacker, cat)) return;
  const source = { kind: 'regle', id: 'adversaire-invisible' } as const;
  battle.log = prolonger(get(), battle.log, applyOps(target, [{ op: 'condition', id: { id: COND.surpris }, value: 1 }], { idNeuf: forgerUnId, caster: attacker, auteurId: null, catalogue: cat, source }).map((e) => ev('etat', e, target.id)));
  const memoire = memoireDeLInvisible(attacker.id);
  if (target.activeEffects?.some((e) => e.effectId?.startsWith(memoire))) return;
  target.activeEffects = [...(target.activeEffects ?? []), {
    effectId: `${memoire}${battle.round}`, label: garanti(entreeDe('regles', source.id, cat), source.id, 'règle').label, source, bonus: 0, duration: { scale: 'permanent' }, finDeRencontre: true,
  }];
}

/**
 * Arme RÉELLEMENT employée par une attaque PILOTÉE (`PendingAttack`) — SOURCE UNIQUE (#1026) consommée
 * par l'application (`jetValider('attaque')`) ET par la modale d'attaque : deux résolutions séparées peuvent
 * rendre des armes de type/portée différents pour le MÊME `pa`, donc deux verdicts d'interposition
 * (`surfacedDefensePending`) opposés — l'écran annoncerait le résultat puis la fenêtre l'invaliderait.
 *
 * Arme d'une gratuite : `armeDeLaGratuite`. LDB 85 l.387 ; LDB 85 l.405
 */
export function attackWeaponOf(resolveTrapping: TrappingResolver, scene: Scene | null, battle: BattleState, attacker: Combatant, target: Combatant, pa: PendingAttack, cat: Catalogue = catalogueDuProcessus()): Weapon {
  // L'attaque NATURELLE prime : son arme est SYNTHÉTISÉE (aucune arme tenue ne la porte), donc le
  // repli par uid ne peut pas la rendre. Le JET la reçoit d'ici (`jetLancer('attaque')`, `FLOWS.attaque.resolve`).
  const freeNatural = pa.freeManeuverId ? armeDeLaGratuite(attacker, pa.freeManeuverId, pa.weaponUid, cat) : null;
  // Sinon l'arme FIGÉE au jet (#1153) : `Combatant.weapons` ne porte que le loadout ACTIF, un uid seul
  // peut donc être introuvable et rendre la main à l'auto-choix. `firedWeapon` : pending pas encore
  // lancé (`openAttackCascade`, `frapperEnBalayage`) ou 2ᵉ frappe (`frapperDeLaSecondeArme`).
  return freeNatural ?? pa.weapon ?? firedWeapon(resolveTrapping, scene, attacker, target, pa.weaponUid, battle.combatants, pa.harpoonRopeCut, pa.atoutChoisi, cat);
}

/** Combattant qui ENCAISSE la touche d'une attaque PILOTÉE (`PendingAttack`) — SOURCE UNIQUE de l'aperçu
 *  au jet, de l'application (`jetValider('attaque')`), de la fenêtre de Défense et du réticule. LDB 14 l.106 ;
 *  LDB 14 l.116 ; LDB 18 l.53 */
export function victimeDuCoup(battle: BattleState, target: Combatant, pa: PendingAttack): Combatant {
  return pa.victimId ? inBattleId(battle, pa.victimId) ?? target : target;
}

/** Arme de l'attaque gratuite de créature `maneuverId` de `attacker` : celle du jet piloté
 *  (`attackWeaponOf`) et de l'aperçu du geste (`apercuDuGeste`). `null` quand
 *  l'attaque épingle une arme PORTÉE (`weaponUid`) : c'est alors elle qui frappe. LDB 85 l.387 */
export function armeDeLaGratuite(attacker: Combatant, maneuverId: string, weaponUid: string | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Weapon | null {
  if (weaponUid != null && attacker.weapons.some((w) => w.uid === weaponUid)) return null;
  const attaque = attaqueNaturelle(traitsPortes(attacker, cat), maneuverId, cat);
  if (!attaque) throw new Error(`armeDeLaGratuite : ${attacker.id} n'a aucune attaque naturelle « ${maneuverId} »`);
  return armeDesTentacules(attacker, attaque) ?? freeAttackWeapon(attaque, cat);
}

/** Arme effectivement tirée : mêlée au contact, distance sinon (Atout Pistolet pour tirer en Combat
 *  rapproché — LDB Armes l.297-298), AUGMENTÉE de la munition pour un héros (Dégâts + Atouts combinés).
 *  Centralisé pour que résolution / Chance / application voient la MÊME arme (munition, Empaleuse, reload). */
export function firedWeapon(
  resolveTrapping: TrappingResolver, scene: Scene | null, attacker: Combatant, target: Combatant,
  weaponUid: string | undefined = undefined,
  combatants: Combatant[] | undefined = undefined,
  harpoonRopeCut: boolean | undefined = undefined,
  atoutChoisi: PendingAttack['atoutChoisi'] = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Weapon {
  // Choix explicite du joueur (uid) sinon auto-choix PAR-ARME (#BUG-A, poule-et-œuf) : chaque candidate de
  // mêlée est évaluée avec SA PROPRE géométrie (`pickAttackWeaponList`) — un cavalier au contact par sa
  // monture choisit la mêlée (LDB 14), un chef de bélier via l'empreinte de LA PIÈCE, mais une arme
  // personnelle (épée du chef) ne bénéficie JAMAIS de l'allonge de la coque servie.
  const arme = pickAttackWeaponList(scene, combatants, attacker, target, weaponUid);
  const base = appliquerAtoutOptionnel(arme, atoutChoisi && arme.uid === atoutChoisi.weaponUid ? atoutChoisi.id : undefined, cat);
  const ammo = base.type === 'distance' && tireSesMunitions(attacker) ? loadedAmmo(resolveTrapping, attacker, base, cat) : undefined;
  let w = ammo ? weaponWithAmmo(base, ammo, cat) : base;
  // Pièce SERVIE en sous-effectif (poste) : bake les Défauts d'Arme d'équipe selon les servants APTES présents
  // (MDG 12 l.448-460) — recharge ×2 / Imprécise / Dangereuse, effectif COMPLET → tir net. `combatants` n'est
  // fourni QUE par les chemins de tir réels (résolution / aperçu / modale / re-jet) ; un chef sans poste → inchangé.
  if (combatants && attacker.mannedPoste) {
    const present = servingCrewPresent(attacker, combatants, cat);
    if (present != null) w = crewedFireWeapon(w, present, cat);
    // Machine de guerre ADE II (Qualité `equipe`, ch.08 l.233) : effectif BRUT du poste — le RAW ne pose
    // ICI aucune exigence de Compétence pour compter dans l'Équipe (≠ AA 10 l.230/MDG 12 l.442 ci-dessus) — 3ᵉ courbe,
    // jamais mêlée à celle d'AA (`warMachineFireWeapon` ne touche QUE `crewTeamIncomplete`, pas la Recharge).
    if (warMachineCrewRequired(w, cat) > 0) {
      const crew = (attacker.mannedPoste.crewIds ?? [])
        .map((id) => combatants.find((c) => c.id === id))
        .filter((c): c is Combatant => !!c);
      w = warMachineFireWeapon(w, exposedCrew(crew).length, cat);
    }
  }
  // Règles d'arme CONTEXTUELLES de Groupe (LDB 62) repliées sur le profil : Lance de cavalerie hors Charge
  // → improvisée (l.59) ; Fléau sans la Spécialisation → Dangereuse + aucun Atout (l.146-147). Liées ICI —
  // funnel UNIQUE attaquant ⊕ arme ⊕ contexte — donc la MÊME arme transformée sert la touche/les Dégâts
  // (`resolveAttack` → `applyHit`) ET la Maladresse sur un RATÉ : `jetValider('attaque')` et l'IA RE-DÉRIVENT l'arme
  // par `firedWeapon`, si bien que `dangerousNine` voit la Dangereuse du Fléau sans compétence.
  return effectiveWeapon(w, weaponContextOf(attacker, w, target, { harpoonRopeCut, sansEquipe: !!combatants && tireSansEquipe(scene, attacker, w, combatants, cat) }, cat), cat);
}

/** `attacker` tire `w` sans équipe : servants aptes de la pièce qu'il sert (`servingCrewPresent`), sinon lui et ses
 *  alliés au contact (`effectifAuContactParmi`). Faux pour une arme sans `perteSansEquipe`. AA 10 l.148 ; ZI 13 l.193 ;
 *  #4202 */
export function tireSansEquipe(scene: Scene | null, attacker: Combatant, w: Weapon, combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!w.perteSansEquipe) return false;
  const servants = attacker.mannedPoste?.item.uid === w.uid ? servingCrewPresent(attacker, combatants, cat) : undefined;
  return sansEquipe(servants ?? effectifAuContactParmi(scene, combatants, attacker, campOf(attacker), cat));
}

/** Ce que les Talents du porteur `c` changent à l'arme `w` qu'il emploie. CRB 021 l.302, l.640 */
const ceQueLePorteurChange = (c: Combatant, w: Weapon, cat: Catalogue): Pick<WeaponContext, 'atoutsDesImprovisees' | 'defautsIgnores'> =>
  ({ atoutsDesImprovisees: qualitesDesImprovisees(c, cat), defautsIgnores: defautsIgnoresDe(c, w, cat) });

/** LDB 62 l.176 */
export function weaponContextOf(attacker: Combatant, w: Weapon, target: Combatant | undefined = undefined, opts: { harpoonRopeCut?: boolean; sansEquipe?: boolean } | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): WeaponContext {
  const objetSource = objetSourceDeLArme(attacker, w);
  return {
    charged: !!attacker.chargedThisTurn || !!w.enCharge,
    mounted: !!attacker.mountId,
    sansAugmentation: manieSansAugmentation(attacker, w, w.type === 'distance' ? 'distance' : 'melee', cat), // LDB 62 l.139 ; CRB 086 l.19
    auContact: !!target && areInContact(attacker, target),
    improvised: !!target && ramVsNonDoor(w, target, cat), // Bélier hors-porte → improvisée (ADE II 8 l.249)
    // Mode de tir « corde séparée » (Lance-harpon, ADE II 02 l.720) : choix joueur (`opts`, #476) GATÉ sur
    // la capacité de l'arme (`ItemCapabilities.ropeMode`) — jamais un id d'arme en dur.
    harpoonRopeCut: !!opts?.harpoonRopeCut && !!objetSource && itemCapability(objetSource, 'ropeMode'),
    maniement: maniementRetenu(attacker, w, w.hands, cat), // AA 08 l.190 ; AA 08 l.343
    sansEquipe: !!opts?.sansEquipe, // AA 10 l.148 ; ZI 13 l.193
    cible: target, // EER 010 l.539 ; EER 010 l.579 ; EER 093 l.33
    ...ceQueLePorteurChange(attacker, w, cat),
  };
}

/** Restriction d'armes à distance EFFECTIVE (#471, NADJ 06 l.181 : « la PLUPART des lois locales
 *  interdisent de faire appel à des projectiles ») — SEUL point de résolution du défaut, consommé
 *  par `firedAttackBlock` (gate joueur/IA) ET `resolveAttack` (application). `banRanged` explicite
 *  PRIME (`true`/`false` = dérogation assumée par l'auteur) ; absent + `firstBlood` = interdit PAR
 *  DÉFAUT (le duel judiciaire est la seule rencontre où le RAW pose la restriction par défaut) ;
 *  absent hors `firstBlood` = autorisé (défaut historique, non-régression). */
export function banRangedActive(battle: BattleState | null | undefined): boolean {
  return battle?.banRanged ?? (battle?.victoryCondition?.type === 'firstBlood');
}

/** Le combattant `c` est-il du camp ASSAILLANT d'une rencontre de siège (`EncounterDef.siege` — #1680, commentaire
 *  5546039260 du 2026-09-04, verbatims au foyer unique : JSDoc de `siege`, `data/schemas/defs-scenes/scene.ts`) — SEUL
 *  point de résolution, consommé par `buildAiInput` pour offrir (ou non) les structures destructibles au choix de cible
 *  de l'IA. Rien n'est dérivé d'un autre champ, ni de `victoryCondition`, ni de la présence d'une structure dans la
 *  scène. MyEdO/game#7566 */
export function assiege(battle: BattleState, c: Combatant): boolean {
  return battle.siege !== undefined && campOf(c) === (battle.siege === 'ennemis' ? 'hostile' : 'groupe');
}

function effectifDeLArmeSuffisant(active: Combatant, arme: Weapon, combatants: Combatant[], cat: Catalogue): boolean {
  const poste = active.mannedPoste;
  return !poste || arme.uid !== poste.item.uid || pushCrewOk(poste, arme, combatants, cat);
}

/** Tir refusé, quel que soit le porteur — LÉGALITÉ de l'arme employée (tir en étant *Engagé*, `LDB 14 l.41` ; armes à distance
 *  bannies de la rencontre) ou RESSOURCE : arme à défaut Recharge non chargée (LDB 62 l.335) ou plus
 *  de munition compatible — `null` si le tir peut partir. Concern ORTHOGONAL à la géométrie (`attackPlan`),
 *  rejoué À L'IDENTIQUE par le clic (`cliquerLeCombattant`) ET le survol (`hoverTargeting`) pour que
 *  l'affordance ne mente jamais : un réticule de tir sur une arbalète vide DOIT dire « recharger », pas
 *  proposer une attaque qui se solderait par un log silencieux. Mêlée / pas d'arme à distance → `null`
 *  (la Recharge ne concerne que l'arme effectivement tirée, `firedWeapon`). */
export function firedAttackBlock(get: Get, active: Combatant, target: Combatant, weaponUid?: string): Extract<RaisonDuRefus, { motif: 'equipeTropReduite'
  | 'attaqueInterdite' | 'armeQuiEntrave' | 'armeHorsDeSaTaille' | 'sansSpecialisationDeTir' | 'engageSansPistolet' | 'armeARecharger'
  | 'armesADistanceBannies' | 'sansMunition' | 'tirTropProche' | 'tirHorsArc' }> | null {
  const b = get().battle;
  // Arme effectivement testée + distance PAR CETTE ARME (#BUG-A, poule-et-œuf) : choix EXPLICITE (poste
  // servi → `weaponUid`) sinon chaque candidate de mêlée évaluée avec SA PROPRE géométrie (`pickAttackWeapon`,
  // MÊME arbitrage que `firedWeapon`) — le gate ne doit pas mentir sur une AUTRE arme que celle qui tirera.
  const w = b
    ? pickAttackWeaponList(get().scene, b.combatants, active, target, weaponUid)
    : (weaponUid ? active.weapons.find((x) => x.uid === weaponUid) : undefined) ?? assertAttackWeapon(active.weapons, distanceDeContact(get().scene, active, target, get().catalogue) <= meleeReachTiles(active.weapons, echelleDe(get().scene)), get().catalogue);
  const refus = refusDeLArmeSansCible(get, active, w);
  if (refus || w.type !== 'distance') return refus;
  const resolveTrapping = objetDuNarratif(get().campaignNarratif, get().catalogue);
  // PORTÉE MINIMALE d'une machine de siège (ADE II 8 l.251/253) : REFUS (pas un malus) si la cible est
  // plus PROCHE que la bande minimale de l'arme — machines à distance : pas de Bout Portant (l.253) ;
  // trébuchet/mortier : rien sous la Portée Courte (l.251). DONNÉE générique `w.minRangeBand` (pas un flag par-machine).
  if (w.minRangeBand) {
    const distanceTiles = distanceDeLAttaque(get(), active, target, w, get().catalogue);
    const rangeM = porteeDeTir(resolveTrapping, active, w, get().catalogue);
    if (rangeM != null && belowMinRangeBand(distanceTiles, rangeM, w.minRangeBand, sceneMetresPerTile(get().scene), get().catalogue))
      return { motif: 'tirTropProche', arme: dataLabel(w.label), bande: dataLabel(garanti(rangeBandName(distanceTiles, rangeM, sceneMetresPerTile(get().scene), get().catalogue), w.uid, 'bande de portée du tir trop proche')) };
  }
  // Pièce d'artillerie à ARC (poste) : ne porte que dans son arc. NAVAL = relatif au cap de la coque support
  // (`shipOfCrew` → `capEnCombat`, `ship.pos`). EMPLACEMENT AU SOL (siège) : pas de coque (`shipOfCrew`
  // → undefined) → l'arc pivote avec l'orientation-monde ET la position DU CHEF lui-même. KIND-AGNOSTIQUE.
  // `mountSide` absent (arme non montée / pivot libre) → aucune contrainte. NB : l'IA aura le MÊME prédicat.
  if (w.mountSide && target.pos) {
    const battle = get().battle;
    const ship = battle ? shipOfCrew(battle.combatants, active.id) : undefined;
    const heading = capEnCombat(get(), ship?.id ?? active.id);
    const pos = ship?.pos ?? active.pos;
    if (!mountedWeaponBears(w, heading, pos, target.pos))
      return { motif: 'tirHorsArc', arme: dataLabel(w.label), cote: w.mountSide };
  }
  return null;
}

/** Les deux armes de `c` (`paireTenue`), chacune prête (`refusDeLArmeSansCible`) ; `undefined` sans paire.
 *  LDB 10 l.767-773 ; LDB 14 l.138 ; CRB 036 l.209 */
export function paireDesDeuxArmes(get: Get<JeuAvecCatalogue>, c: Combatant): { principale: Weapon; secondaire: Weapon } | undefined {
  const paire = paireTenue(c, catalogueDu(get()));
  return paire && !refusDeLArmeSansCible(get, c, paire.principale) && !refusDeLArmeSansCible(get, c, paire.secondaire) ? paire : undefined;
}

/** Refus d'une attaque de `active` à l'arme `w` qui ne dépendent pas de la cible : effectif de la pièce
 *  servie, portée que ses statuts interdisent (`refusDAttaquer`), arme qui entrave un combattant
 *  par un pion qu'elle tient (`armeTientUnPion`), arme impossible hors de sa Taille (`impossibleHorsDeSaTaille`), puis, pour un tir, légalité et ressource.
 *  LDB 14 l.41 ; LDB 62 l.335 ; NADJ 06 l.181 ; AA 10 l.148 ; CRB 042 l.61 ; LDB 62 l.258 ; CRB 086 l.238 ; ADE II 02 l.753 */
function refusDeLArmeSansCible(get: Get<JeuAvecCatalogue>, active: Combatant, w: Weapon): ReturnType<typeof firedAttackBlock> {
  const b = get().battle;
  const tir = { qui: nomDe(active), arme: dataLabel(w.label) };
  if (!effectifDeLArmeSuffisant(active, w, b?.combatants ?? [], catalogueDu(get())))
    return { motif: 'equipeTropReduite', ...tir };
  const interdite = refusDAttaquer(active, w.type === 'distance' ? 'distance' : 'melee', catalogueDu(get()));
  if (interdite) return interdite;
  if (w.uid != null && armeTientUnPion(b?.combatants ?? [], w.uid))
    return { motif: 'armeQuiEntrave', ...tir };
  if (impossibleHorsDeSaTaille(w, active.size, catalogueDu(get()))) // ADE II 02 l.753
    return { motif: 'armeHorsDeSaTaille', ...tir };
  if (w.type !== 'distance') return null;
  // Sans la Spé du Groupe, aucun Test de Projectiles, sauf un Groupe maniable sans Augmentation. LDB 62 l.180 ; CRB 086 l.104
  if (manieSansAugmentation(active, w, 'distance', catalogueDu(get())) && !sansAugmentationDuGroupe(w, catalogueDu(get())))
    return { motif: 'sansSpecialisationDeTir', ...tir };
  // Tir en étant *Engagé* : impossible sauf Atout d'arme Pistolet (`LDB 14 l.41`, `LDB 62 l.284-285`).
  // Refus AVANT les gates de ressource : recharger ne débloquerait rien.
  if (isEngaged(active, b?.combatants ?? []) && !canFireWhileEngaged(w, catalogueDu(get())))
    return { motif: 'engageSansPistolet', ...tir };
  // Restriction d'armes à distance de la rencontre (#471, NADJ 06 l.181) — même refus AVANT tout autre
  // gate de ressource (Recharge/munition), pour ne pas dire « recharger » à une arme de toute façon bannie.
  if (banRangedActive(b)) return { motif: 'armesADistanceBannies', arme: tir.arme };
  if (!weaponLoaded(active, w)) return { motif: 'armeARecharger', ...tir };
  const resolveTrapping = objetDuNarratif(get().campaignNarratif, catalogueDu(get()));
  const munition = libelleMunitionRequise(resolveTrapping, w, catalogueDu(get()));
  // Un PNJ tire sans munition notée à sa fiche. LDB 85 l.9 ; MyEdO/game#7417
  if (estUnHeros(active) && munition !== undefined && !loadedAmmo(resolveTrapping, active, w, catalogueDu(get()))) {
    return { motif: 'sansMunition', arme: tir.arme, munition };
  }
  return null;
}

/** La victime d'un tir manqué par la seule ligne `penalite` du tir dans la mêlée : l'un des engagés `engages` de la cible
 *  que vise sa rangée (`AttackEnv.inMelee`), au hasard ; `null` quand le tir n'aurait pas touché sans elle. LDB 14 l.116 ;
 *  CRB 036 l.203 */
export function strayShotVictim(res: AttackResult, penalite: Parameters<typeof rejeuSansLaLigne>[1], engages: readonly Combatant[], rng: RNG, cat: Catalogue = catalogueDuProcessus()): Combatant | null {
  if (res.hit || !res.attackerDetail || !engages.length) return null;
  if (!rejeuSansLaLigne(res.attackerDetail, penalite, getTestPolicy(cat)).success) return null; // n'aurait pas touché même sans la pénalité
  return engages[rng.int(0, engages.length - 1)];
}

/** Les engagés de `cible`, `attaquant` compris, quand son tir est un tir dans la mêlée : la rangée en vigueur existe et
 *  la cible est engagée avec l'un de ceux que nomme son `engageeAvec` (un allié de l'attaquant, ou quiconque) ; aucun
 *  sinon. LDB 14 l.114 ; CRB 036 l.203 */
export function engagesDuTirDansLaMelee(battle: BattleState, attaquant: Combatant, cible: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const rangee = rangeeDeRegle('tir-dans-un-combat-au-corps-a-corps', 'tir-dans-la-melee', cat);
  if (!rangee) return [];
  const engages = engagesDe(cible, battle.combatants, cat);
  const allie = (c: Combatant) => relationBetween({ id: attaquant.id, camp: campOf(attaquant) }, { id: c.id, camp: campOf(c) }) === 'allie';
  return rangee.engageeAvec !== 'allie' || engages.some(allie) ? engages : [];
}

/** LDB 14 l.106. */
export function crowdEligible(scene: Scene | null, battle: BattleState, attacker: Combatant, target: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return battle.combatants.filter(
    (c) => c.id !== attacker.id && !isOutOfAction(c, cat) && c.pos && auContact(scene, c, target, cat),
  );
}

/** L'étape `protection` : le Test de Force Mentale de `attaquant` avant de frapper `cible`, que sa garde impose
 *  (`difficulteDeLaGardeParFM`), `undefined` sans garde ; `meta`, ce que son applier rejoue. LDB 41 l.142 ; ADE II 04 l.240 */
export function etapeDeProtection(get: Get, attaquant: Combatant, cible: Combatant, meta: { intentionId?: string; coupRetenu?: CoupRetenu }): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const garde = difficulteDeLaGardeParFM(attaquant, cible, cat);
  if (!garde) return undefined;
  return monoStep({
    id: idDansLaSequence(get, 'protection'), kind: 'protection', label: tr('fenetre.protection'), actor: attaquant,
    ligne: { test: { characteristic: 'force-mentale' } }, difficulty: garde,
    stake: stakeRef('flux', 'protection-test', undefined, cat),
    meta: { source: entiteDAction('attaque'), adversaire: cible.id, ...meta },
    ...(meta.coupRetenu ? {} : { annulable: {} }),
  }, cat);
}

/** Surprise au début du combat (LDB 13 l.52-81) : le camp pris en EMBUSCADE (`surprisedSide`) subit UN
 *  Test opposé de Discrétion/Perception (l.77) — la Discrétion la plus FAIBLE des embusqueurs, jetée UNE
 *  fois, contre TOUS les guetteurs. Ce jet unique (`rollFrozenOpposedAttacker`) est le FREEZE partagé par
 *  les deux voies : les guetteurs pilotés par un humain forment UNE bande (étape BATCH `testDeclencheEnBande`,
 *  une rangée influençable par guetteur dans la MÊME fenêtre) ; les autres (ennemi embusqué, héros en cadence
 *  auto) passent par l'exécuteur cadence-aware (`runCombatFlow`, jet inline) avec le MÊME freeze en
 *  `opposedFreeze`. L'embusqueur (`sneak`) est le `caster` ; Furtif (LDB 85 l.152-154) est compté à la porte des jets.
 *  Sur défaite d'un guetteur (branche `echec`) : Vigilance (talent, LDB 10) interpose un Test de Perception
 *  (+0) pour ignorer la Surprise, sinon l'État `Surpris` — la branche est jouée PAR RANGÉE, donc ce second
 *  Test n'est appendu à la cascade que pour le porteur concerné. Appelée APRÈS la pose du `battle` (sujet
 *  HORS-TOUR : Round 1 pas encore commencé) ; à la fermeture de la cascade, `resumeSuspendedAI` est un no-op
 *  (turn -1 = aucun acteur). Les lignes inline partent dans la file différée → drainées ici. */
export function applySurprise(get: Get, set: SetFn, surprisedSide: 'groupe' | 'ennemis'): void {
  const { battle, catalogue: cat } = get();
  if (!battle) return;
  const groupeSurpris = surprisedSide === 'groupe';
  const surprised = battle.combatants.filter((c) => (campOf(c) === 'groupe') === groupeSurpris && !isOutOfAction(c, cat));
  const ambushers = battle.combatants.filter((c) => (campOf(c) === 'groupe') !== groupeSurpris && !isOutOfAction(c, cat));
  if (!surprised.length || !ambushers.length) return;
  // ADE II 04 l.171
  const voyants = gardesQuiVoient(surprised, ambushers, cat);
  for (const { garde, entree } of voyants) enfilerAuJournal(get, set, [entree], garde.id);
  if (voyants.length === surprised.length) {
    journaliser(get, set, [], 'information', { extra: drainPendingLog(get, set) });
    return;
  }
  // VDM 04 l.495
  if (!ambushers.every((c) => possesses(c, { id: 'discretion' }, cat))) return;
  // LDB 13 l.77
  const sneak = garanti(membreAuTest(ambushers, { skill: { id: 'discretion' } }, 'plusFaible', cat), 'embuscade', 'embusqueur');
  // Conséquence d'une défaite du guetteur : l'État Surpris. Vigilance (talent `vigilance`) interpose AVANT un
  // Test de Perception (+0) cadence-aware — réussite = pas de Surprise, échec = Surpris.
  // `sense` NON posé sur les deux Tests ci-dessous (Surprise ET Vigilance) — DÉCISION, pas un oubli :
  // LDB 13 l.53-59 mélange des déclencheurs visuels ET auditifs (dans le noir/sous un épais brouillard = la vue est
  // spécifiquement défaite, l'ouïe reste le dernier recours ; détonations/rixe = indices sonores). Un guetteur
  // Sourd reste donc VULNÉRABLE par défaut (`senseMatches`, trauma.ts : sens du Test inconnu → pénalité
  // appliquée, conservateur) plutôt qu'exempté en bloc — cohérent avec les scénarios d'embuscade cités.
  const surprise: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: COND.surpris }, value: 1 }] } };
  const onLose: Flow = {
    kind: 'si', condition: { kind: 'has', who: 'target', what: 'talent', ref: { id: 'vigilance' } },
    alors: testFlow<Effect>({ skill: { id: 'perception' }, difficulty: 'intermediaire', label: 'Vigilance', stake: combatStakeRef('embuscade-vigilance', undefined, cat) }, EMPTY_FLOW, surprise),
    sinon: surprise,
  };
  // Embusqueur (Discrétion, FIGÉE comme attaquant opposé) vs guetteurs (Perception, les défenseurs qui jettent).
  const difficulty: Difficulty = 'intermediaire';
  const opposition: NonNullable<FlowTest['opposed']> = { attacker: 'agilite', attackerSkill: 'discretion' };
  const test: FlowTest = {
    skill: { id: 'perception' }, difficulty, label: 'Surprise', stake: combatStakeRef('embuscade-reperer', undefined, cat), opposed: opposition,
  };
  const branches = { onSuccess: EMPTY_FLOW, onFail: onLose }; // le guetteur résiste → pas de Surprise
  // UN SEUL jet d'embusqueur pour toute l'embuscade (l.77) : tiré ici, partagé par la bande et les inlines.
  const whenHolds = conditionsTenues(get());
  const aT = rollFrozenOpposedAttacker(sneak, sujetDeLOpposition(opposition), difficulty, whenHolds, cat);
  const veille = sentinelleQuiAlerte(get, surprised, sneak, { aT, test: { skill: { id: 'discretion' } } }, difficulty, cat);
  enfilerAuJournal(get, set, veille.entrees, sneak.id);
  const aSurprendre = veille.alerte ? [] : surprised.filter((c) => !voyants.some((v) => v.garde === c));
  // SURFACE (#1262), pas affordance locale : le guetteur d'un AUTRE siège entre dans la bande — c'est SON
  // joueur qui roulera sa rangée. Les deux boucles lisent le MÊME prédicat : décaler l'une perdrait le
  // Test (ni rangée ni inline) ou le doublerait.
  const bande = aSurprendre.filter((c) => surfaceOf(get, c.id));
  const step = bande.length ? frozenOpposedBatchStep(bande, avecLeContexteDEtat({ test, reussite: branches.onSuccess, echec: branches.onFail }, cat).test, branches, EMPTY_FLOW, sneak, aT, whenHolds, cat, get().scene?.environment, faitsDuLieu(get)) : undefined;
  if (step) pushCombatStep(set, step);
  for (const c of aSurprendre) {
    if (surfaceOf(get, c.id)) continue; // sa rangée est dans la bande
    runCombatFlow({ get, set, target: c, caster: sneak, label: 'Surprise', opposedFreeze: aT }, testFlow<Effect>(test, branches.onSuccess, branches.onFail));
  }
  // Inline (embusqué ennemi / héros auto) : les lignes partent dans la file différée → on les folde dans le
  // journal de combat. Le héros manuel suspend (cascade) et n'en pousse aucune.
  const drained = drainPendingLog(get, set);
  journaliser(get, set, [], 'information', { extra: drained });
}

/** « Plein air » réussi à l'Étape du jour : la nuit n'a pas d'Exposition due au mauvais temps (EDOC 08 l.141). */
export function nuitDispenseeParPleinAir(get: Get<JeuAvecCatalogue>): boolean {
  return jourDeVoyageActif(get().travelPlan)?.pleinAir === true;
}

/** L'Exposition de la nuit du groupe : sévérité, volet et Difficulté de la température du temps du lieu
 *  (`meteoDuLieu`), la Tente qui l'abrite et le nombre de Tests qu'elle laisse. #2533 c.6071899887 ; LDB 18 l.328 */
export function expositionDeLaNuit(get: Get<JeuAvecCatalogue>): {
  severite: ExposureSeverity; tente: boolean; tests: number; temperature?: { id: Id<'temperature'>; volet: ExposureKind; difficulte: Difficulty };
} {
  const catalogue = catalogueDu(get());
  const tente = exposureShelterFromTent(get().party, catalogue);
  const { temps } = meteoDuLieu(get());
  const severite = temps && !nuitDispenseeParPleinAir(get) ? severiteDExposition(temps, catalogue) : 'clement';
  if (!temps || severite === 'clement') return { severite, tente, tests: 0 };
  const id = garanti(weatherCondition(temps, catalogue).temperature, temps, 'température du temps').id;
  const def = temperatureDef(id, catalogue);
  return {
    severite, tente, tests: exposureTestCount(severite, tente, catalogue),
    temperature: def.exposure && { id, volet: def.exposure, difficulte: def.difficulty ?? DIFFICULTE_PAR_DEFAUT },
  };
}

/** Estampille le temps du lieu (`meteoDuLieu`) sur CHAQUE combattant à l'ouverture du combat — SOURCE de
 *  `Combatant.envWeather` (canal `weatherTestMods`, #341) et de
 *  `Combatant.envPrecipitation` (`activeSeaPrecipitation`, canal `precipitationTestMods`, MDG 13 l.185),
 *  lus par attack/defenseModifiers/baseTestMods et les Tests d'équipage. Un lieu sans temps laisse les
 *  champs vides (aucune pénalité). No-op si pas de combat. */
export function stampEnvWeatherAtCombatStart(get: Get, set: SetFn): void {
  const battle = get().battle;
  if (!battle) return;
  const w = meteoDuLieu(get()).temps;
  const p = activeSeaPrecipitation(get);
  if (!w && !p) return;
  set({ battle: { ...battle, combatants: battle.combatants.map((c) => ({ ...c, ...(w ? { envWeather: w } : {}), ...(p ? { envPrecipitation: p } : {}) })) } });
}

/**
 * Éclairs de la pluie diluvienne (EDOC 8 l.82, #341) : à l'OUVERTURE d'un combat sous un temps du lieu
 * (`meteoDuLieu`) qui porte `lightningNervous` en donnée `weather.json`, chaque créature au Trait
 * Nerveux est effrayée UNE fois (une seule ouverture de combat par embuscade). MÊME dispatcher que le coup
 * d'arme à feu (bruits forts) : le tonnerre est un bruit fort → `startleCause:'noise'`, donc une
 * monture Dressée (Guerre) est exemptée par la donnée du Trait Nerveux (aucune branche par-nom ici).
 */
export function startleOnStormAtCombatStart(get: Get, set: SetFn): void {
  const battle = get().battle;
  if (!battle) return;
  const { temps } = meteoDuLieu(get());
  if (!temps || !weatherLightningNervous(temps, get().catalogue)) return;
  effrayerDuBruit(get, set, (entree, id) => { const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, [ev('etat', entree, id)]); });
}

/** Les Vents Tourbillonnants tirés à l'ouverture du combat (grain `scene`), par le corps du grain `round` (`tirerLesVents`) ;
 *  rien sous l'option éteinte. LDB 46 l.179-190 */
export function windsOfMagicAtCombatStart(get: Get, set: SetFn): void {
  const battle = get().battle;
  if (!battle || (regleActive('vents-tourbillonnants', get().catalogue) ?? 'off') === 'off') return;
  const jets = tirerLesVents(battle, get().catalogue);
  journaliser(get, set, [], 'information', { extra: jets.map(({ entree, porteur }) => ev('information', entree, porteur.id)) });
  for (const { porteur, issue } of jets) journaliser(get, set, jouerLIssueDuTest(get, porteur, { ...issue, set }), 'etat', { actorId: porteur.id });
}

/**
 * Le combat VU AVEC l'attaquant à la position qu'il OCCUPERA au moment de frapper.
 *
 * Un geste combiné (Charge, rejoindre-puis-attaquer) s'aperçoit depuis sa case d'ARRIVÉE : les
 * appelants passent un attaquant `{ ...actif, pos: destination }`. Or l'environnement du Test se lit
 * sur `battle.combatants` — Surnombre (`LDB 14 l.110`), Empoignade, occupants de la Ligne de Vue, monture :
 * sans substitution, l'attaquant y reste à sa case de DÉPART et ne se compte pas au contact de sa
 * propre cible, si bien que l'aperçu annonce un palier que le jet contredit (mesuré 2026-08-23,
 * #1411 P2-D : survol « Intermédiaire (+0) », modale « Accessible (+20) »).
 *
 * Substitution PAR ID, à l'identité près : quand l'attaquant EST déjà l'objet du combat, le `battle`
 * repart tel quel (aucune copie, aucun changement de comportement pour les appelants sur place).
 */
export function withAttackerAt(battle: BattleState, attacker: Combatant): BattleState {
  const i = battle.combatants.findIndex((c) => c.id === attacker.id);
  if (i < 0 || battle.combatants[i] === attacker) return battle;
  const combatants = battle.combatants.slice();
  combatants[i] = attacker;
  return { ...battle, combatants };
}

export function modificateursDeVisibiliteDuTir(get: Get<Jeu & Partial<CatalogueDeLaPartie>>, distanceM: number): LigneDeDR[] {
  const etat = get();
  return visibilityTestDRMods(meteoDuLieu(etat).visibilite, distanceM, catalogueDu(etat));
}

function visibiliteDeLAttaque(get: Get<JeuAvecCatalogue>, weapon: Weapon, distanceM: number, tirIndirect = false): LigneDeDR[] {
  return weapon.type === 'distance' && !weapon.resolveChar && !tirIndirect
    ? modificateursDeVisibiliteDuTir(get, distanceM)
    : [];
}

/** Environnement d'attaque (LdV/couvert/météo/mouvement/tir-mêlée/surnombre/monture) — SOURCE UNIQUE
 *  des modificateurs positionnels/scéniques, partagée par la RÉSOLUTION (`resolveAttack`) ET l'APERÇU
 *  (`previewAttack`), pour que l'aperçu affiche EXACTEMENT ce que le jet appliquera (R4). Pur (lit l'état).
 *  `blocked` = la cause qui empêche le tir (pas de Ligne de Vue, le temps, ou le côté que la monture ne laisse pas), `null` s'il part ; `inMelee` (les engagés de la cible, tireur compris, quand le tir est dans la
 *  mêlée, vide sinon), `crowd`/`cm` servent à la résolution (tir dévié, « Tirer dans le tas ») — l'aperçu n'utilise que `env`/`blocked`. */
export interface AttackEnv { env: LigneDeModificateur[]; blocked: null | 'ligneDeVue' | 'temps' | 'horsDuTirEnSelle'; inMelee: Combatant[]; crowd: Combatant[]; cm: LigneDeModificateur | null; flankRear?: boolean; }
export function attackEnv(
  get: Get<JeuAvecCatalogue>,
  attacker: Combatant,
  target: Combatant,
  weapon: Weapon,
  opts?: { dansLeTas?: boolean; tirImmobile?: boolean },
): AttackEnv {
  const s = get();
  const scene = s.scene!;
  const cat = catalogueDu(s);
  if (tempsSuspendu(target) || !apercoit(attacker, target, cat, 'adversaire')) return { env: [], blocked: 'ligneDeVue', inMelee: [], crowd: [], cm: null };
  // Environnement composé sur le combat où l'attaquant est DÉJÀ à sa case d'attaque (Charge/rejoindre) ; hors
  // bataille (série d'attaques subies, `serieSubie`), aucune file de combat.
  const enBataille = s.battle && withAttackerAt(s.battle, attacker);
  const { temps } = meteoDuLieu(s);
  const canal = weapon.type === 'distance' ? 'distance' : 'melee';
  const env: LigneDeModificateur[] = [];
  const poser = (l: LigneDeModificateur | null) => { if (l) env.push(l); };
  env.push(...lignesDuTestALObjet(weapon, () => groupesDesPresents(s, attacker), cat)); // ADE II 04 l.168
  // L'éclairage de la case de la cible pour l'attaquant, chaque rangée de son état sur son canal : LDB 14 l.75, l.79,
  // l.85 ; CRB 024 l.31 ; CRB 036 l.160. Hors bataille, la cible se tient à la case du groupe et l'assaillant à son contact.
  const caseCible = target.pos ?? s.partyPos;
  // Un invisible repéré prend sa rangée au lieu de celles de l'éclairage, hors du tir au noir : VDM 12 l.556.
  const eclairage = eclairagePourLePorteur({ ...s, battle: enBataille ?? null }, attacker, attacker.pos ?? caseCible, caseCible, cat);
  const obscurite = (!apercoit(attacker, target, cat, 'net') && !(eclairage === 'noir' && canal === 'distance') ? ['invisible'] as const : ({
    plein: [],
    penombre: ['penombre'],
    noir: ['noir', 'combat-rapproche-dans-le-noir', 'obscurite'],
  } as const)[eclairage])
    .map((cle) => ligneDeRegle('cible-dissimulee', cle, { canal }, cat));
  // Le sol sous l'attaquant (`terrains.json › difficulte`), sur le canal de sa rangée : LDB 14 l.82 ; CRB 036 l.167.
  const caseAttaquant = attacker.pos ?? caseCible;
  const sol = terrainEntree(terrainSousLeCorps(scene, caseAttaquant, cat), cat)?.difficulte;
  if (sol) poser(ligneDeRegle('neige-eau-terrain-difficile', sol, { canal }, cat));
  if (scene.environment) env.push(...incomingAttackLines(target, canal, { attaquant: attacker, milieu: scene.environment }, cat)); // ADE II 04 l.504
  // Empoignade (LDB 14 l.169) : un attaquant NON partie à l'Empoignade, mêlée comme tir.
  poser(grappleEnvMod(attacker, target, enBataille?.combatants ?? [], cat));
  // Couvert de la cible (LDB 14 l.72, l.81, l.86 ; CRB 036 l.159) sur le canal de sa rangée.
  // Le tireur qui en ignore la règle n'en subit rien. CRB 021 l.588
  const couvrir = (cover: CoverClass) => {
    if (cover === 'none' || reglesIgnorees(attacker, weapon, cat).has('cible-sous-couverture')) return;
    poser(ligneDeRegle('cible-sous-couverture', cover, { canal }, cat));
    poser(ligneDeRegle('cible-sous-couverture', 'couvert-ou-a-terre', { canal }, cat));
  };
  // Le point visé de la cible (`pointVise`) : la face exposée d'une structure, le pont d'un navire sur ses ponts.
  const voit = makeLosMemo(scene, enBataille ? smokeOf(enBataille, attacker, cat) : [], cat).clear;
  const viseeDe = (from: Pt): Pt => pointVise(scene, from, target, voit, cat);
  // Corps du couvert d'arête : l'attaquant par sa géométrie d'attaque (`attackGeomOf`) ; la cible avec le corps qui
  // la porte (`corpsQuiPorte`), ou son point visé quand sa `pos` n'est qu'une ancre de la scène (`ancreDeLaScene`).
  const corpsA = corpsDe(enBataille ? attackGeomOf(enBataille, attacker, weapon) : attacker);
  const corpsC = ancreDeLaScene(target) ? corpsA && { pos: viseeDe(corpsA.pos) } : corpsDe(enBataille ? corpsQuiPorte(enBataille.combatants, target) : target);
  if (weapon.type === 'distance') {
    const battle = garanti(enBataille, attacker.id, 'combat du tir');
    // Les corps des autres combattants couvrent ; un objet inanimé n'est pas un corps (MSRC 14 l.161).
    const occupants = battle.combatants
      .filter((c) => c.id !== attacker.id && c.id !== target.id && !isOutOfAction(c, cat) && !isInanimate(c));
    const losTo = viseeDe(attacker.pos!);
    const los = lineOfSightCover(scene, attacker.pos!, losTo, corpsInterposes(scene, occupants, cat), smokeOf(battle, attacker, cat), cat);
    if (los.blocked) return { env, blocked: 'ligneDeVue', inMelee: [], crowd: [], cm: null }; // pas de LdV (LDB 13 l.114)
    // AA 09 l.40 ; la monture qui peut encore se mouvoir se tourne vers la cible, et le tir se fait en mouvement : `maison`, #6388.
    const tourne = horsDuTirEnSelle(s, battle, attacker, target, weapon, cat);
    if (tourne && !peutTournerSaMonture(battle, attacker, echelleDe(scene), !!opts?.tirImmobile, cat)) return { env, blocked: 'horsDuTirEnSelle', inMelee: [], crowd: [], cm: null };
    // Temps du lieu (`meteoDuLieu`) : EDOC 8 l.76, l.82, l.127.
    if (temps) {
      if (weatherRangedUseless(temps, cat)) return { env, blocked: 'temps', inMelee: [], crowd: [], cm: null };
      if (weatherPowderUseless(temps, cat) && groupeAPoudre(groupeDeLArme(weapon, cat), cat)) return { env, blocked: 'temps', inMelee: [], crowd: [], cm: null };
      poser(weatherAttackLine(temps, canal, cat));
    }
    // Commandant d'équipe (AA 13 l.29-35) : un chef de pièce dirigé tire au score de Projectiles de son
    // commandant — re-validé ICI (vivant + à portée de voix) → un delta sur la base du chef (aperçu ET résolution).
    poser(teamCommandMod(scene, attacker, weapon, battle.combatants));
    // Couvert de PONT du défenseur (#248) : le servant d'un poste (`crewPosteOf`, chef ET support) ou qui se tient sur
    // une case des ponts d'une coque posée (`provenanceDesNavires`), ou à bord d'un véhicule sans ponts (`vehiculeDeBord`), reçoit le couvert de la coque (`couvertDuPoste`),
    // le plus protecteur avec celui du terrain et celui de sa station (`stationTenue`). Une cible au statut `sansCouvertDeStructure` perd le couvert de Structure
    // (arêtes et coque), une cible inanimée celui de la coque. MDG 12 l.364 ; MSRC 12 l.85 ; AA 10 l.23 ; MSRC 12 l.111.
    const exposee = sansCouvertDeStructure(target, cat);
    const abord = vehiculeDeBord(battle.combatants, target, cat);
    const servi = crewPosteOf(target.id, battle.combatants);
    const bord = target.pos && provenanceDesNavires(scene, cat).cases.get(`${target.pos.x},${target.pos.y},${target.pos.z ?? 0}`);
    const coque = exposee || isInanimate(target) ? undefined : servi?.hull ?? abord ?? (bord === undefined ? undefined : inBattleId(battle, bord));
    const station = exposee ? undefined : stationTenue(battle.combatants, target, cat)?.cover;
    const cover = exposee ? los.cover : couvertDuTir(scene, los.cover, corpsA!, corpsC!, cat);
    couvrir(couvertLePlusProtecteur(cover, couvertLePlusProtecteur(coque ? couvertDuPoste(coque, servi?.poste, cat) : 'none', station ?? 'none')));
    obscurite.forEach(poser); // sommée sous le plafond de `combineMods` (LDB 14 l.95)
    // Tir en bougeant (LDB 14 l.70 ; CRB 036 l.161) : sous `avantLeTir`, le seul déplacement déjà parcouru avant l'Action de
    // qui tient le tour ; sinon si l'on bouge ET tire au même Round. Le Mouvement étant
    // DÉCOMPOSABLE (on peut bouger APRÈS le tir), un HÉROS qui garde sa mobilité encaisse la pénalité par défaut ;
    // il ne l'évite qu'en décidant de tirer IMMOBILE (tirImmobile → consomme son Mouvement, cf. jetValider('attaque'))
    // — ou s'il NE PEUT PAS bouger (Mouvement effectif 0 : Empêtré/Surpris…), il est immobile d'office.
    // L'IA/ennemi (pas d'option) : seulement s'il a effectivement bougé ce Tour. À bord d'un véhicule sans ponts, on ne
    // tire pas en bougeant.
    const mobileShot = !vehiculeDeBord(battle.combatants, attacker, cat) && (tourne || (entreeDe('regles', 'tir-en-mouvement', cat)?.avantLeTir ? battle.movedPreAction && tientLeTour(battle, attacker.id)
      : attacker.kind === 'heros'
      ? (battle.movementUsed > 0 || (mountMovement(battle, attacker, echelleDe(scene), cat) > 0 && !opts?.tirImmobile))
      : battle.movementUsed > 0));
    if (mobileShot) poser(ligneDeRegle('tir-en-mouvement', 'tir-en-mouvement', undefined, cat));
    // Tir dans la mêlée : sa ligne, quand la cible a des engagés qui la font ; sans eux, ni pénalité NI tir dévié.
    // LDB 14 l.112-116 ; CRB 036 l.203
    const inMelee = engagesDuTirDansLaMelee(battle, attacker, target, cat);
    if (inMelee.length && !opts?.dansLeTas) poser(ligneDeRegle('tir-dans-un-combat-au-corps-a-corps', 'tir-dans-la-melee', { canal }, cat)); // « Tirer dans le tas » la REMPLACE (LDB 14 l.116 ; CRB 036 l.205)
    env.push(...mountedAttackMods(battle, attacker, target, weapon, cat)); // LDB 14 l.180 ; CRB 036 l.240
    // « Tirer dans le tas » (LDB 14 l.106) : selon la taille du groupe serré.
    const crowd = opts?.dansLeTas ? crowdEligible(scene, battle, attacker, target, cat) : [];
    const cm = opts?.dansLeTas ? crowdMod(crowd.length, cat) : null;
    poser(cm);
    return { env, blocked: null, inMelee, crowd, cm };
  }
  if (temps) poser(weatherAttackLine(temps, canal, cat)); // LDB 14 l.76
  obscurite.forEach(poser);
  // L'espace clos de l'attaquant, au rang d'Allonge de son arme : LDB 14 l.74 ; CRB 036 l.168 ; LDB 10 « Combattant en espace clos ».
  const rang = meleeReachRank(weapon);
  const moyenne = REACH_IDS.indexOf('moyenne');
  if (rang !== null && rang >= moyenne && !reglesIgnorees(attacker, weapon, cat).has('espace-clos') && estUnEspaceClos(scene, caseAttaquant, cat))
    poser(ligneDeRegle('espace-clos', rang > moyenne ? 'allonge-superieure' : 'allonge-moyenne', { canal }, cat));
  // Le coup par-dessus une arête : arbitrages #4105 du 2026-11-13 et #4291 du 2026-11-15 ; croisée, règle `combat-croisee-melee-difficulte`.
  if (corpsA && corpsC) {
    const croisee = couvertDepuisDifficulte(regle('combat-croisee-melee-difficulte', cat));
    couvrir(couvertDuCoup(scene, corpsA, corpsC, () => croisee, cat));
  }
  // Météo « Tests physiques » (EDOC 8 l.82) : canal unique `weatherTestMods` (attackModifiers, `attacker.envWeather`),
  // pour l'attaque, la défense et les activités (#341).
  // Flanc/dos (LDB 14 l.62) : attaquer un adversaire ENGAGÉ dans le dos ou sur les côtés —
  // orientation du défenseur AVANT cette attaque (il se retourne vers l'attaquant ENSUITE, applyAttackResult).
  const tFacing = capEnCombat(get(), target.id);
  const flankRear = !!(tFacing && isEngaged(target, get().battle?.combatants ?? []) && attacker.pos && target.pos && isFlankOrRear(tFacing, directionVers(target.pos, attacker.pos, echelleDe(scene))));
  if (flankRear) poser(ligneDeRegle('attaque-de-flanc-ou-de-dos', 'flanc-ou-dos', undefined, cat));
  // En contrebas, en hauteur : LDB 14 l.67 ; CRB 036 l.169, l.171 ; seuil `STEP_MAX_M` (relief.ts) sur `pos.h`.
  const denivele = (target.pos?.h ?? 0) - (attacker.pos?.h ?? 0);
  if (denivele > STEP_MAX_M) poser(ligneDeRegle('cible-en-contrebas', 'en-contrebas', undefined, cat));
  if (-denivele > STEP_MAX_M) poser(ligneDeRegle('cible-en-contrebas', 'en-hauteur', undefined, cat));
  if (enBataille) {
    poser(surnombreDeLAttaque(scene, enBataille.combatants, attacker, target, cat)); // LDB 14 l.110 ; CRB 036 l.167, l.195
    env.push(...mountedAttackMods(enBataille, attacker, target, weapon, cat)); // LDB 14 l.180-181 ; CRB 036 l.240-241
  }
  return { env, blocked: null, inMelee: [], crowd: [], cm: null, flankRear };
}

/** Environnement de défense — SOURCE UNIQUE des lignes de contexte du jet de défense de `defenseur`, par mode,
 *  symétrique d'`attackEnv` : l'aperçu et le jet les lisent, l'attente (`PendingAttack`, `PendingDefense`) les fige à
 *  sa création ; le réglage de l'arme de parade (`armeDeParade`, celle que le jet lira) les recalcule. Esquive : la monture
 *  (`mountedDodgeMods`) et le sol profond sous le défenseur. Parade : `attaquant` dans le noir pour le défenseur
 *  (`eclairagePourLePorteur` sous le champ de lumière de l'attaque), les rangées de `cible-dissimulee` au canal
 *  du Corps à corps, contre la mêlée comme contre le tir ; l'espace clos du pareur à l'Allonge de `armeDeParade` ; la
 *  rangée de `defense-contre-les-grosses-creatures` à l'écart de Taille, hors Nuée. Sans attaquant (Désengagement),
 *  l'Esquive seule. PUR.
 *  LDB 14 l.74, l.79, l.82, l.184 ; LDB 85 l.253, l.370 ; CRB 024 l.31 ; CRB 036 l.72-74, l.151 ; CRB 115 l.230, l.308 */
export function defenseEnv(s: JeuAvecCatalogue, defenseur: Combatant, attaquant: Combatant | undefined, armeDeParade: Weapon | undefined): LignesDeDefense {
  const cat = catalogueDu(s);
  const caseDuDefenseur = defenseur.pos ?? s.partyPos;
  // Le sol sous le défenseur (`terrains.json › difficulte`) : LDB 14 l.82.
  const sol = s.scene ? terrainEntree(terrainSousLeCorps(s.scene, caseDuDefenseur, cat), cat)?.difficulte : undefined;
  const esquive = [
    ...mountedDodgeMods(defenseur, cat),
    ...(sol === 'profond' ? [ligneDeRegle('neige-eau-terrain-difficile', 'esquive-en-terrain-profond', undefined, cat)].filter((l) => l !== null) : []),
  ];
  if (!attaquant) return { parade: [], esquive };
  const enBataille = s.battle && withAttackerAt(s.battle, attaquant);
  const eclairage = eclairagePourLePorteur({ ...s, battle: enBataille ?? null }, defenseur, caseDuDefenseur, attaquant.pos ?? caseDuDefenseur, cat);
  const noir = !apercoit(defenseur, attaquant, cat, 'net')
    ? [ligneDeRegle('cible-dissimulee', 'invisible', { canal: 'melee' }, cat)] // VDM 12 l.556
    : eclairage === 'noir'
    ? (['combat-rapproche-dans-le-noir', 'obscurite'] as const).map((cle) => ligneDeRegle('cible-dissimulee', cle, { canal: 'melee' }, cat))
    : [];
  const rang = meleeReachRank(armeDeParade);
  const clos = rang !== null && rang > REACH_IDS.indexOf('moyenne') && !reglesIgnorees(defenseur, armeDeParade, cat).has('espace-clos') && estUnEspaceClos(s.scene!, caseDuDefenseur, cat)
    ? [ligneDeRegle('espace-clos', 'parade-allonge-superieure', { canal: 'melee' }, cat)]
    : [];
  const plusGrand = attaquant.swarm || defenseur.swarm ? null : ligneParSeuil('defense-contre-les-grosses-creatures', sizeGap(attaquant.size, defenseur.size, cat), cat);
  const deLArme = lignesDuTestALObjet(armeDeParade, () => groupesDesPresents(s, defenseur), cat); // ADE II 04 l.168
  const sansAllonge = reglesIgnorees(attaquant, undefined, cat).has('allonge-longueur-d-arme'); // CRB 021 l.336
  return { parade: [...noir, ...clos, plusGrand, ...deLArme].filter((l) => l !== null), esquive, ...(sansAllonge ? { sansAllonge } : {}) };
}

/** Distance en cases entre les corps qui portent l'attaque et sa cible (LDB 14 l.175-187). */
export function distanceDeLAttaque(
  { scene, battle }: Pick<Jeu, 'scene' | 'battle'>,
  attacker: Combatant, target: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus(),
): number {
  const mesurer = weapon.type === 'distance' ? distanceDeCombat : distanceDeContact;
  return battle
    ? mesurer(scene, attackGeomOf(battle, attacker, weapon), combatGeomOf(battle, target), cat)
    : mesurer(scene, attacker, target, cat);
}

/** La feinte que la Melee Attack en attente (`pendingAttack`) offre à son attaquant (`feinteOfferte`), `undefined` hors
 *  mêlée. CRB 021 l.262 */
export function feinteDuCoupEnAttente(s: Jeu & Partial<CatalogueDeLaPartie>): RefDesignee | undefined {
  const { pendingAttack: pa, battle } = s;
  const attaquant = pa && battle ? inBattleId(battle, pa.attackerId) : undefined;
  const cible = pa && battle ? inBattleId(battle, pa.targetId) : undefined;
  if (!pa || !battle || !attaquant || !cible) return undefined;
  const cat = catalogueDu(s);
  const arme = attackWeaponOf(objetDuNarratif(s.campaignNarratif, cat), s.scene, battle, attaquant, cible, pa, cat);
  return arme.type === 'melee' ? feinteOfferte(battle, attaquant, cible, cat) : undefined;
}

/** Ce que dit au joueur la cause `blocked` d'`attackEnv` qui empêche le tir de `arme`. */
function refusDuTir(blocked: NonNullable<AttackEnv['blocked']>, arme: Weapon): RaisonDuRefus {
  if (blocked === 'ligneDeVue') return { motif: 'ligneDeVueMasquee' };
  return { motif: blocked === 'temps' ? 'tirEmpecheParLeTemps' : blocked, arme: dataLabel(arme.label) };
}

/** Cause d'un `resolveAttack` nul : arme à distance bannie, puis la cause d'`attackEnv` ; en mêlée, la cible hors d'Allonge. */
function refusDuJetNul(get: Get<JeuAvecCatalogue>, attacker: Combatant, target: Combatant, arme: Weapon, tirImmobile?: boolean): RaisonDuRefus {
  if (arme.type !== 'distance') return { motif: 'meleeOutOfRange' };
  if (banRangedActive(get().battle)) return { motif: 'armesADistanceBannies', arme: dataLabel(arme.label) };
  return refusDuTir(attackEnv(get, attacker, target, arme, { tirImmobile }).blocked ?? 'ligneDeVue', arme);
}

/** Le coup dont la suite est `suite` est-il gratuit ou supplémentaire : une gratuite qui rend l'Action, un maillon du
 *  balayage, la 2ᵉ frappe du Maniement de deux armes. CRB 115 l.220 */
const coupGratuit = (suite: SuiteDeCoup | undefined): boolean =>
  !!suite && (!!suite.restitution || !!suite.secondeFrappe || suite.enchainement?.mode === 'chaine');

/** L'attaque en attente `pa` est-elle le coup PRINCIPAL de `attacker` : ni balayage, ni 2ᵉ frappe, ni manœuvre
 *  gratuite. LDB 10 l.773 ; LDB 14 l.9 ; LDB 85 l.41-43 */
export const coupPrincipal = (s: JeuAvecCatalogue, attacker: Combatant, pa: PendingAttack): boolean =>
  (attacker.kind === 'heros' || aiDriven(s, attacker)) && !pa.cleave && !pa.dualSecond && !pa.freeManeuverId;

/** Le coup principal `pa` se joue-t-il sur l'attaque gratuite d'Arme de `attacker` (Frénésie) ? LDB 21 l.33 */
export const coupDeFrenesie = (s: JeuAvecCatalogue, attacker: Combatant, pa: PendingAttack): boolean =>
  coupPrincipal(s, attacker, pa) && hasFreeWeaponAttack(attacker, catalogueDu(s));

/** L'attaque en attente `pa` est-elle gratuite ou supplémentaire ? CRB 115 l.220 */
export const attaqueGratuite = (s: JeuAvecCatalogue, attacker: Combatant, pa: PendingAttack): boolean =>
  !!pa.freeManeuverId || !!pa.dualSecond || !!pa.cleave || coupDeFrenesie(s, attacker, pa);

export function resolveAttack(
  get: Get,
  attacker: Combatant,
  target: Combatant,
  weapon: Weapon, // #1026
  location?: HitLocation,
  fromCharge?: boolean,
  dansLeTas?: boolean,
  tirImmobile?: boolean,
  withhold?: boolean, // LDB 18 l.30 ; AA 07 l.59
  tirIndirect?: boolean,
  feinte?: RefDesignee, // CRB 021 l.262
  sansOpposition?: boolean, // CRB 086 l.246
  gratuite?: boolean, // CRB 115 l.220
  emplacement?: string, // EDOC 07 l.314
): { res: AttackResult; weapon: Weapon; victim?: Combatant; defenseEnv: LignesDeDefense } | null {
  // Hors bataille (série d'attaques subies, `serieSubie`), aucune file de combat.
  const s = get();
  const { battle, catalogue: cat } = s;
  const mpt = sceneMetresPerTile(s.scene);
  // Restriction d'armes à distance de la rencontre (#471, `EncounterDef.banRanged`, NADJ 06 l.181) —
  // convergence UNIQUE joueur ET IA (tout tir passe par `resolveAttack`) : refus AVANT le jet, même
  // chemin de refus silencieux que la LdV bloquée ci-dessous (`blocked`). Défaut effectif : `banRangedActive`.
  if (banRangedActive(battle) && weapon.type === 'distance') return null;
  // La série d'attaques subies déclare le contact de mêlée, sans case (MDG 15 l.145).
  if (weapon.type === 'melee' && !auContactDeLaSerie(s, attacker, target)) {
    const grille = garanti(battle, attacker.id, 'combat de la mêlée');
    if (distanceDeLAttaque({ scene: s.scene, battle: grille }, attacker, target, weapon, cat) > reachTiles(weapon, echelleDe(s.scene))) return null;
  }
  // LDB 16 l.125
  const { env, blocked, inMelee, crowd, cm, flankRear } = attackEnv(get, attacker, target, weapon, { dansLeTas, tirImmobile });
  if (blocked) return null; // pas de Ligne de Vue (mur/décor/fumée) → pas de tir (LDB 13 l.114)
  if (weapon.type === 'distance') {
    const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
    const dist = distanceDeLAttaque(s, attacker, target, weapon, cat);
    // Les lignes de contexte de la défense que le jet lit, à l'arme avec laquelle il parera (`parryWeaponOf`), l'Esquive
    // fût-elle la meilleure défense ; rendues pour que l'attente les fige.
    const auTir = bestRangedDefense(resolveTrapping, attacker, target, weapon, dist, true, mpt, bouclierDuBinomeEnJeu(get(), target, cat), cat);
    const lignesDeDefense = defenseEnv(s, target, attacker, parryWeaponOf(target, { parryWeaponUid: auTir?.parryWeapon?.uid }, cat));
    const modsDR = visibiliteDeLAttaque(get, weapon, dist * mpt, tirIndirect);
    // LDB 14 l.106
    if (dansLeTas) {
      const res = resolveRanged(resolveTrapping, attacker, target, weapon, battleRng(), dist, location, env, undefined, mpt, withhold, modsDR, undefined, vientDeFace(s, attacker, target), cat, emplacement);
      if (res.hit && crowd.length) {
        const victim = crowd[battleRng().int(0, crowd.length - 1)]; // « appliqué au hasard parmi les cibles éligibles »
        const ad = res.attackerDetail!;
        const rescued = !!cm && !('sens' in cm) && !rejeuSansLaLigne(ad, cm, getTestPolicy(cat)).success; // aurait échoué sans le bonus → 0 DR (l.146)
        const tir = hydrateAttackTR(ad, cat);
        const atk = rescued
          ? { ...tir, clamped: undefined, ...evaluateTest(tir.roll, avecModificateur(cibleBrute(tir), tir.roll - tir.target + (tir.clamped ?? 0)), tir.base, getTestPolicy(cat)) }
          : tir;
        const stray = resolveStrayRangedHit(attacker, victim, weapon, atk, { deFace: vientDeFace(s, attacker, victim), catalogue: cat }, ad, withhold);
        stray.incidents = [{ id: 'tirDansLeTas', reussiteDueAuBonus: rescued }];
        return { res: stray, weapon, victim, defenseEnv: lignesDeDefense };
      }
      return { res, weapon, defenseEnv: lignesDeDefense };
    }
    const res = resolveRanged(resolveTrapping, attacker, target, weapon, battleRng(), dist, location, env, defenseAutoDuTir(get, target, auTir, lignesDeDefense), mpt, withhold, modsDR, undefined, vientDeFace(s, attacker, target), cat, emplacement);
    return { ...tirDevieDansLaMelee(s, attacker, weapon, res, inMelee, withhold), weapon, defenseEnv: lignesDeDefense };
  }
  // LDB 14 l.183-184
  const dmgProxy = dmgProxyDuCoup(battle?.combatants, attacker, { fromCharge, gratuite }, cat);
  // Défenseur SURFACÉ (`defenseSurfaced`) : sa défense se joue dans SA fenêtre, jamais ici — on résout le
  // seul jet d'ATTAQUANT (`defense:'aucune'`) et l'interposition (`openSurfacedDefense`, chemin piloté) ou la
  // fenêtre réactive (`maybeOpenDefense`, chemin IA) opposera le jet de défense au jet figé.
  const surfaced = defenseSurfaced(get(), target);
  const defense = surfaced || sansOpposition ? 'aucune' : feinte ? 'social' : bestDefenseMode(target, cat);
  const lignesDeDefense = defenseEnv(s, target, attacker, defaultParryWeapon(target, cat));
  return { res: resolveMelee(attacker, target, weapon, battleRng(), { defense, ...(feinte && !surfaced ? { sub: substitutionJetee(target, feinte.id, cat) } : {}), location, emplacement, env, defenseEnv: lignesDeDefense, dmgProxy, withhold, flankRear, bouclierDuBinome: bouclierDuBinomeEnJeu(get(), target, cat) }, cat), weapon, defenseEnv: lignesDeDefense };
}

/** Le tir manqué par la seule ligne du tir dans la mêlée dévie et frappe l'un des engagés `inMelee` de la cible autre que
 *  le tireur, touche acquise et dégâts recalculés sur lui ; une source d'Avantage n'a jamais fait manquer un tir.
 *  LDB 14 l.116 ; CRB 036 l.203 */
function tirDevieDansLaMelee(
  s: JeuAvecCatalogue, attacker: Combatant, weapon: Weapon, res: AttackResult,
  inMelee: readonly Combatant[], withhold: boolean | undefined,
): { res: AttackResult; victim?: Combatant } {
  const cat = catalogueDu(s);
  const l = ligneDeRegle('tir-dans-un-combat-au-corps-a-corps', 'tir-dans-la-melee', { canal: 'distance' }, cat);
  const penalite = l && 'sens' in l ? (l.sens === 'desavantage' ? { ...l, sens: l.sens } : null) : l;
  if (!penalite) return { res };
  const ally = strayShotVictim(res, penalite, inMelee.filter((c) => c.id !== attacker.id), battleRng(), cat);
  if (!ally) return { res };
  const ad = res.attackerDetail!;
  const atk = rejeuSansLaLigne(hydrateAttackTR(ad, cat), penalite, getTestPolicy(cat));
  const stray = resolveStrayRangedHit(attacker, ally, weapon, atk, { deFace: vientDeFace(s, attacker, ally), catalogue: cat }, ad, withhold);
  stray.incidents = [{ id: 'tirDevieDansLaMelee' }];
  return { res: stray, victim: ally };
}

/** Défense RAW contre le tir (Protectrice 2+ / Bout Portant / tireur Engagé) : un défenseur dont la
 *  défense n'est PAS surfacée oppose AUTOMATIQUEMENT sa meilleure défense (la Ligne de Vue est acquise).
 *  Un défenseur SURFACÉ (`defenseSurfaced` : héros manuel, ennemi conduit par le siège MJ) la joue dans SA
 *  fenêtre réactive → `undefined`. Le `kind` ne décide de rien : un héros `aiControlled` n'est pas surfacé.
 *  Les lignes de contexte de la défense (`defenseEnv`) pèsent aussi sur la défense contre un tir. LDB 14 l.40-44 ;
 *  LDB 14 l.79, l.184 ; CRB 024 l.31 */
function defenseAutoDuTir(get: Get, target: Combatant, best: ReturnType<typeof bestRangedDefense>, lignesDeDefense: LignesDeDefense): Parameters<typeof resolveRanged>[8] {
  if (defenseSurfaced(get(), target)) return undefined;
  return best && { ...best, defenseEnv: lignesDeDefense };
}

/** 2ᵉ attaque du Maniement de deux armes, au jet d'attaquant IMPOSÉ `jet` (`PendingDualStrike.jet`) ; un
 *  défenseur SURFACÉ (#998) oppose sa défense dans SA fenêtre (`openSurfacedDefense` au chemin piloté,
 *  `maybeOpenDefense` à celui de la machine) ; `victim` : l'allié touché par un tir dévié (`tirDevieDansLaMelee`).
 *  LDB 10 l.767-773 ; LDB 14 l.78 ; LDB 14 l.116 ; LDB 16 l.113 ; LDB 16 l.125 */
export function resolveDualSecond(
  get: Get,
  attacker: Combatant,
  target: Combatant,
  offWeapon: Weapon,
  jet: number,
  opts?: { location?: HitLocation },
): { res: AttackResult; weapon: Weapon; victim?: Combatant; defenseEnv: LignesDeDefense } {
  const s = get();
  const cat = s.catalogue;
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, cat);
  // L'arme que lira l'application (`attackWeaponOf`) : munition et règles contextuelles de Groupe (LDB 62) comprises.
  const arme = firedWeapon(resolveTrapping, s.scene, attacker, target, offWeapon.uid, s.battle?.combatants, undefined, undefined, cat);
  surprendreParLInvisible(get, attacker, target);
  const { env, inMelee } = attackEnv(get, attacker, target, arme, {});
  if (arme.type === 'distance') {
    const mpt = sceneMetresPerTile(s.scene);
    const dist = distanceDeLAttaque(s, attacker, target, arme, cat);
    // Les lignes de contexte de la défense que le jet lit, à l'arme avec laquelle il parera (`parryWeaponOf`), l'Esquive
    // fût-elle la meilleure défense ; rendues pour que l'attente les fige.
    const auTir = bestRangedDefense(resolveTrapping, attacker, target, arme, dist, true, mpt, bouclierDuBinomeEnJeu(get(), target, cat), cat);
    const lignesDeDefense = defenseEnv(s, target, attacker, parryWeaponOf(target, { parryWeaponUid: auTir?.parryWeapon?.uid }, cat));
    const res = resolveRanged(resolveTrapping, attacker, target, arme, battleRng(), dist, opts?.location, env, defenseAutoDuTir(get, target, auTir, lignesDeDefense), mpt, false, visibiliteDeLAttaque(get, arme, dist * mpt), jet, vientDeFace(s, attacker, target), cat);
    return { ...tirDevieDansLaMelee(s, attacker, arme, res, inMelee, undefined), weapon: arme, defenseEnv: lignesDeDefense };
  }
  applyIncomingMeleeAdvantage(get, attacker, target, arme); // LDB 16 l.125
  const lignesDeDefense = defenseEnv(s, target, attacker, defaultParryWeapon(target, cat));
  const avantLeJet = { kind: 'melee' as const, location: opts?.location, env };
  const m = attackModifiers(attacker, target, arme, avantLeJet, cat);
  const valeur = combatValue(attacker, 'melee', arme, cat); // `TestResult.base` : départage du Test opposé (LDB 12 l.160), même grandeur que `rollMeleeAttacker`
  // Cible par le MONTEUR CANONIQUE (#1153) : plafond des Difficultés (LDB 14 l.91-96) puis MÊME
  // écrêtage que `rollTest` — la 2ᵉ frappe vise la cible que le moteur jetterait pour la 1ʳᵉ.
  const toHit = rollLine({
    actor: attacker, difficulty: 'intermediaire', combat: { kind: 'melee', weapon: arme },
    surLaCible: m.mods, plafond: 'difficultes',
  }, cat).target;
  const atk = jeterLAttaque({ porteur: attacker.id, teste: attackTestOf(attacker, arme, 'melee', { cat }) }, jet, cibleDuJetDeCombat(toHit), valeur, target, 'melee', m.sources, cat);
  // MÊME composition que la cible montée ci-dessus (`mods`, plafond compris) : les deux branches la
  // reçoivent FIGÉE — la 2ᵉ frappe annonce la Difficulté qui a fait sa cible.
  const compo = composeAttack(attackModifiers(attacker, target, arme, { ...avantLeJet, solde: atk.soldeDAvantage }, cat), cat);
  const mode = (cannotDefend(target, cat) || isInanimate(target) || defenseSurfaced(get(), target)) ? 'aucune' : bestDefenseMode(target, cat); // OBJET INANIMÉ (structure/véhicule/affût) : jamais de défense
  const res = mode === 'aucune'
    ? resolveMeleePassive(attacker, target, arme, atk, { catalogue: cat }, opts?.location, env, { gratuite: true }, false, compo)
    : finishMelee(attacker, target, arme, atk, rollMeleeDefender(target, mode, battleRng(), lignesDeDefense, defaultParryWeapon(target, cat), arme, undefined, cat), mode, { catalogue: cat }, opts?.location, env, lignesDeDefense, { gratuite: true }, defaultParryWeapon(target, cat), false, undefined, compo, bouclierDuBinomeEnJeu(get(), target, cat), cat);
  if (res.hit && tueDOffice(target, 'melee', cat)) res.autoKill = true;
  return { res, weapon: arme, defenseEnv: lignesDeDefense };
}

/** Cibles de la 2ᵉ frappe du Maniement de deux armes : aucune si l'arme secondaire ne peut plus frapper
 *  (`refusDeLArmeSansCible`, munition dépensée par la 1ʳᵉ frappe), sinon les adversaires actifs qu'elle atteint
 *  (`previewAttack` : Allonge, ou portée et Ligne de Vue du tir). Sans position connue → non filtré sur la
 *  distance. LDB 10 l.773 ; LDB 13 l.114 */
function dualStrikeTargets(get: Get<JeuAvecCatalogue>, attacker: Combatant, offWeapon: Weapon): Combatant[] {
  if (refusDeLArmeSansCible(get, attacker, offWeapon)) return [];
  return (get().battle?.combatants ?? []).filter((c) => {
    if (!peutPrendrePourCible(attacker, c, catalogueDu(get()))) return false;
    if (!attacker.pos || !c.pos) return true;
    const p = previewAttack(get, attacker, c, undefined, { weaponUid: offWeapon.uid });
    return p.inRange && !p.blocked;
  });
}

/** Les cibles que la 2ᵉ frappe en attente (`pendingDualStrike`) peut viser (`dualStrikeTargets`) : celles que
 *  `frapperDeLaSecondeArme` accepte. */
export function ciblesDeLaDoubleFrappe(s: Jeu): Combatant[] {
  const ds = s.pendingDualStrike;
  const attaquant = ds && s.battle ? inBattleId(s.battle, ds.attackerId) : undefined;
  const secondaire = attaquant?.weapons.find((w) => w.uid === ds?.offWeaponUid);
  return attaquant && secondaire ? dualStrikeTargets(() => s, attaquant, secondaire) : [];
}

/** Aperçu d'attaque (R4) : la valeur de toucher (cible du d100) et sa décomposition de modificateurs, SANS
 *  tirer le dé. Rejoue le MÊME `attackEnv` + `attackModifiers` que la résolution → l'aperçu ne ment jamais.
 *  `inRange` = cible atteignable (mêlée : Allonge ; tir : dans une bande de portée) ; `blocked` = la cause qui empêche le tir (`AttackEnv.blocked`). */
export interface AttackPreview extends Pick<CibleMesuree, 'sources'> {
  weapon: Weapon; kind: 'melee' | 'distance'; inRange: boolean; blocked: AttackEnv['blocked']; target: number; mods: ModLine[];
  modsDR?: LigneDeDR[];
  /** Difficulté du jet d'attaque, POSÉE À LA SOURCE — LDB 13 l.118 : « Lors d'un Combat, les Difficultés
   *  sont supposées être au niveau Intermédiaire (+0). » L'affichage la rend, il ne la devine pas.
   *  Quand des circonstances en composent un autre palier (`LDB 14 l.91-96`), c'est le monteur —
   *  jamais l'affichage — qui la DÉRIVE, et `difficultyParts` en porte la composition. */
  difficulty: Difficulty;
  /** Modificateur RÉEL des circonstances quand il ne tombe sur AUCUN cran de l'échelle
   *  (`RollLineParts.difficultyCombined`) : présent ⇒ `difficulty` est la DÉCLARÉE, et l'affichage
   *  compose « Combinée (+30) ». DÉRIVÉ par le monteur — aucun site ne le pose. */
  difficultyCombined?: number;
  /** Composition du palier DÉRIVÉ (`RollLineParts.difficultyParts`) : ces lignes ne sont PAS dans
   *  `mods`, le palier les porte. Absente = palier déclaré, tous les modificateurs sont en chips. */
  difficultyParts?: ModLine[];
  /** Valeur de combat NUE (`combatBaseValue`, lignes volatiles de Caractéristique sorties) —
   *  décomposition `target = base + Difficulté + Σ mods` pour l'affichage : la somme des chips est
   *  BRUTE, ce que le palier absorbe (circonstances, plafond) n'y est plus (#1153 L3b). */
  base: number;
  /** ÉCRÊTAGE réellement subi par la cible (`TestResult.clamped`) : la seule donnée qui autorise la
   *  chip « plafond 99 » sur le pré-jet (`PendingRoll.clamped`). Absent = aucun bornage. */
  clamped?: number;
  /** Dégâts d'arme (Force incluse) AVANT le DR du jet. */
  dmg: number;
  /** Le solde d'Avantage attendu du jet (`soldeAttendu`), que lit la Localisation visée ; absent sans jet possible. */
  soldeAttendu?: number;
}
export function previewAttack(
  get: Get<JeuAvecCatalogue>,
  attacker: Combatant,
  target: Combatant,
  location?: HitLocation,
  opts?: { dansLeTas?: boolean; tirImmobile?: boolean; weaponUid?: string; harpoonRopeCut?: boolean; weapon?: Weapon; tirIndirect?: boolean; emplacement?: string },
): AttackPreview {
  const s = get();
  const { battle } = s;
  const mpt = sceneMetresPerTile(s.scene);
  // `weapon` : l'arme que le JET lira (`attackWeaponOf`, `armeDeLaGratuite`) ; absente = arme tirée.
  const resolveTrapping = objetDuNarratif(get().campaignNarratif, catalogueDu(get()));
  const weapon = opts?.weapon ?? firedWeapon(resolveTrapping, get().scene, attacker, target, opts?.weaponUid, battle?.combatants, opts?.harpoonRopeCut, undefined, catalogueDu(get()));
  const kind: 'melee' | 'distance' = weapon.type === 'distance' ? 'distance' : 'melee';
  const dist = distanceDeLAttaque(s, attacker, target, weapon, catalogueDu(get()));
  // Estimation de dégâts (R4) : dégâts d'arme (Force incluse).
  const dmg = effectiveWeaponDamage(weapon, forceDuPorteur(attacker, catalogueDu(get())), catalogueDu(get()));
  const base = combatValue(attacker, kind, weapon, catalogueDu(get()));
  const aLAllonge = dist <= reachTiles(weapon, echelleDe(s.scene));
  if (kind === 'melee' && !aLAllonge) return { weapon, kind, inRange: false, blocked: null, target: 0, base, mods: [], dmg, difficulty: 'intermediaire' };
  const { env, blocked } = attackEnv(get, attacker, target, weapon, opts);
  if (blocked) return { weapon, kind, inRange: true, blocked, target: 0, base, mods: [], dmg, difficulty: 'intermediaire' };
  const distanceTiles = kind === 'distance' ? dist : undefined;
  const rangeM = porteeDeTir(resolveTrapping, attacker, weapon, catalogueDu(get())); // Portée résolue (jet `{bf}` → BF×N) + modificateur de la munition sélectionnée ; null = hors bande
  const inRange = kind === 'distance' ? (rangeM != null && rangeBandId(dist, rangeM, mpt, catalogueDu(get()), reglesIgnorees(attacker, weapon, catalogueDu(get()))) != null) : aLAllonge;
  // Ligne montée par le MONTEUR CANONIQUE (#1153) : base de combat NUE, composantes fondues dans la
  // valeur (lignes volatiles de Caractéristique — issue #202 — et mods de Test char-qualifiés) en
  // chips, PALIER composé par les circonstances (LDB 14 l.91-96) et MÊME écrêtage que le jet
  // (`clampTarget`). La Difficulté RENDUE est celle du monteur, jamais celle déclarée à l'entrée.
  const monter = (vise?: { location?: HitLocation; emplacement?: string }, solde?: number) => {
    const m = attackModifiers(attacker, target, weapon, { kind, ...vise, distanceTiles, env, metresPerTile: mpt, resolveTrapping, solde }, catalogueDu(get()));
    return { m, line: rollLine({
      actor: attacker, difficulty: 'intermediaire', combat: { kind, weapon },
      surLaCible: m.mods, plafond: 'difficultes', sources: m.sources,
    }, catalogueDu(get())) };
  };
  const solde = soldeAttendu(s, { porteur: attacker.id, teste: attackTestOf(attacker, weapon, kind, { cat: catalogueDu(get()) }) }, cibleDe(cibleMesuree(monter().line)));
  const { m, line } = monter({ location, emplacement: opts?.emplacement }, solde);
  const modsDR = [...m.modsDR, ...visibiliteDeLAttaque(get, weapon, dist * mpt, opts?.tirIndirect)];
  return {
    weapon, kind, inRange, blocked: null,
    ...cibleMesuree(line), base: line.base, mods: line.mods,
    ...(modsDR.length ? { modsDR } : {}),
    dmg, soldeAttendu: solde, difficulty: line.difficulty,
    ...(line.difficultyCombined != null ? { difficultyCombined: line.difficultyCombined } : {}),
    ...(line.difficultyParts ? { difficultyParts: line.difficultyParts } : {}),
  };
}

/** Ce qui empêche le jet de l'aperçu `p` : la cause d'`attackEnv` (Ligne de Vue, temps), puis la portée ; `null` s'il se
 *  jette. Lu par `attackPlan` et la fenêtre d'attaque (`fenetreDAttaque.bloque`). */
export function refusDeLApercu(p: Pick<AttackPreview, 'blocked' | 'inRange' | 'weapon'>): RaisonDuRefus | null {
  if (p.blocked) return refusDuTir(p.blocked, p.weapon);
  return p.inRange ? null : { motif: 'cibleHorsDePortee' };
}

/** La Difficulté d'une attaque APERÇUE, telle que la modale du jet la dira — la DONNÉE (cran de
 *  l'échelle + modificateur combiné quand la composition ne tombe sur aucun cran), que l'affichage met
 *  en mots par l'unique `noyau/difficultyText`. `undefined` sur un aperçu sans cible atteignable (hors
 *  portée / LdV coupée), où `previewAttack` ne compose aucune Difficulté. SOURCE UNIQUE de la question
 *  « que dira le jet de ce geste ? » : réticule au survol comme aperçu d'attaque de la projection. PUR. */
export function difficultyOf(p: AttackPreview): DifficultyShown | undefined {
  if (p.blocked || !p.inRange) return undefined;
  return { difficulty: p.difficulty, ...(p.difficultyCombined != null ? { difficultyCombined: p.difficultyCombined } : {}) };
}

/** Ligne ADVERSE du panneau de jet pré-rempli (modale d'attaque) : ce que le joueur est en droit
 *  de savoir de la défense à venir — la compétence probable (« Parade » / « Esquive ») et ses
 *  bonus/malus visibles (Avantage, États, Sur la défensive…), SANS la valeur de compétence ni
 *  l'encaissé. Compétence = meilleure défense (`bestDefenseMode`) par défaut ; Bestial → Esquive
 *  seule. `forcee` : la défense que le contexte IMPOSE (tir défendu, `bestRangedDefense` — LDB 13 l.135),
 *  `defenseEnv` les lignes de contexte de la défense, par mode (`defenseEnv` : monture, obscurité) — celles-là mêmes
 *  que la résolution passera au jet.
 *
 *  Montée par le MONTEUR CANONIQUE en mode plafonné, comme l'attaque, sur les modificateurs QUI FONT
 *  LA CIBLE du jet de défense (`defenseTargetMods` — source unique partagée avec `rollMeleeDefender`
 *  et la ligne résolue). La valeur est celle du moteur (`defenseValue`) et n'est pas un Niveau de
 *  Compétence — la rangée la masque de toute façon. */
export function previewDefense(
  defender: Combatant,
  ctx: { mode?: ModeDeDefenseArmee; parryWeapon?: Weapon; vsWeapon?: Weapon; defenseEnv?: LignesDeDefense; sub?: SubstitutionJetee } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { label: string; test: ReturnType<typeof defenseTestOf>; mods: ModLine[]; modsDR?: LigneDeDR[]; sources?: readonly LigneDeSource[]; difficulty: Difficulty; difficultyCombined?: number; difficultyParts?: ModLine[] } {
  const sub = ctx?.sub;
  const armee = ctx?.mode ?? bestDefenseMode(defender, cat);
  const mode = sub ? 'social' : armee;
  const arme = ctx && 'parryWeapon' in ctx ? ctx.parryWeapon : defaultParryWeapon(defender, cat);
  const { mods, modsDR, sources, difficulty, difficultyCombined, difficultyParts } = ligneDeDefense(defender, { ...ctx, mode, parryWeapon: arme, socialBase: sub?.base }, cat);
  return {
    label: sub?.label ?? DEFENSE_LABEL[armee], test: defenseTestOf(defender, mode, arme, sub?.skillId, cat), mods, difficulty,
    ...(modsDR ? { modsDR } : {}),
    ...(sources ? { sources } : {}),
    ...(difficultyCombined != null ? { difficultyCombined } : {}),
    ...(difficultyParts ? { difficultyParts } : {}),
  };
}

/** La ligne ENTIÈRE du jet de défense `mode` avant le dé, valeur et cible comprises : ce que le défenseur lit de sa
 *  propre réaction. Montée comme `rollMeleeDefender` la jette (valeur `defenseValue`, nommée en base NUE et
 *  `defenseValueModParts`, modificateurs qui font la cible `defenseTargetMods`, LDB 13 l.118), par le monteur canonique en mode plafonné. `socialBase` : la valeur de la
 *  Compétence substituée (LDB 09 l.207, l.287). */
export function ligneDeDefense(
  defender: Combatant,
  ctx: { mode: DefenseMode; parryWeapon?: Weapon; vsWeapon?: Weapon; defenseEnv?: LignesDeDefense; socialBase?: number },
  cat: Catalogue,
): RollLineParts {
  const { mods, modsDR, sources } = defenseTargetMods(defender, ctx.mode, ctx.defenseEnv, ctx.parryWeapon, ctx.vsWeapon, cat);
  return {
    ...rollLine({
      difficulty: 'intermediaire', // LDB 13 l.118
      valeur: defenseValue(defender, ctx.mode, ctx.parryWeapon, ctx.socialBase, cat), dansLaValeur: defenseValueModParts(defender, ctx.mode, ctx.parryWeapon, cat), valeurEtrangere: true,
      surLaCible: mods, surLeDR: modsDR, plafond: 'difficultes', sources,
    }, cat),
    ...(ctx.mode === 'parade' ? { combat: true as const } : {}), // CRB 036 l.72-74
  };
}

/** Ce qui se lance : la Prière, la lecture d'un parchemin, le Sort sans Test d'un anneau, ou l'Incantation et son NI `ni`.
 *  LDB 40 l.13 ; LDB 46 l.24 ; ADE II 04 l.420, l.459 */
export const libelleDuLancement = (spell: SpellLike, ni: number): string =>
  castInfoIsPrayer(spell) ? tr('cf.libelleDeLaPriere') : !spell.lecture ? tr('cf.libelleDuSort', { ni })
    : tr('sansTest' in spell.lecture ? 'cf.libelleSansTest' : 'cf.libelleDeLaLecture');

/** Pré-jet d'INCANTATION (même rôle que previewAttack/previewDefense) : la ligne du jet `p` de `lanceur` sur `cible`, montée
 *  par le monteur canonique sur le contexte que le jet lit (`jetNaturelDIncantation`). Avant le dé (`jete` faux), les Vents
 *  Tourbillonnants n'y entrent que révélés. LDB 46 l.123-125, l.179-190 */
export function previewCast(
  s: Jeu, p: Pick<PendingCast, 'zone' | 'missile' | 'discreet' | 'vents'>, lanceur: Combatant, cible: Combatant, spell: SpellLike, jete: { success: boolean } | null, cat: Catalogue,
): Pick<RollLineParts, 'base' | 'mods' | 'difficulty' | 'target' | 'clamped' | 'sources'> & { modsDR?: LigneDeDR[] } {
  const ci = castInfo(spell);
  const test = testDuLancement(lanceur, spell, cat);
  const jet = jetNaturelDIncantation(s, p, lanceur, cible, spell, cat, !!jete);
  const { base, mods, difficulty, target, clamped, sources } = rollLine({
    actor: lanceur, test: sujetDIncantation(lanceur, { ...ci, ...test }, cat), difficulty: jet.difficulty,
    valeur: castingValue(lanceur, { ...ci, ...test }, cat) + (jet.soutien?.bonus ?? 0), ...(jet.soutien ? { soutien: jet.soutien } : {}),
    dansLaValeur: [advantageModLine(lanceur, cat), castPenaltyLine(lanceur, ci.skill.id, ci.sort, cat)].filter((l): l is ModLine => l !== null),
    surLaCible: jet.mods,
  }, cat);
  // Sans la Compétence, aucun jet ne compte de DR (`resolveCasting`). LDB 09 l.17
  const lignes = (part: 'toujours' | 'porteur' | 'reussite'): LigneDeDR[] => (knowsCastingSkill(lanceur, ci.skill, cat)
    ? lignesDuTestDeMagie(lanceur, 'incantation', part, { spell, sea: jet.sea, env: jet.env }, cat) : []);
  const surReussite = !jete ? lignes('reussite').map((l) => ({ ...l, label: tr('incantation.dr.surReussite', { ligne: l.label }) }))
    : jete.success ? lignes('reussite') : [];
  const modsDR = [...(knowsCastingSkill(lanceur, ci.skill, cat) ? [...drDesEffets(lanceur, etatsDuLancement(lanceur, test, cat), cat), ...drDuPorteur(lanceur, test, false, partieDuPorteur(s, lanceur, test), cat).toute] : []), ...lignes('toujours'), ...lignes('porteur'), ...surReussite];
  return { base, mods, difficulty, target, ...(clamped ? { clamped } : {}), ...(sources?.length ? { sources } : {}), ...(modsDR.length ? { modsDR } : {}) };
}

/** L'actif s'il est un héros-ATTAQUANT (arme à brandir + position) — précondition PARTAGÉE des calculs
 *  d'éligibilité de cible. Un navire-coque (sans arme) renvoie null : il agit en UNITÉ (Tests d'équipage), il
 *  n'attaque pas au fusil/à l'épée → `previewAttack` n'est pas appelé sur lui (et planterait faute d'arme). */
function activeHeroAttacker(get: Get): Combatant | null {
  const battle = get().battle;
  if (!battle) return null;
  const active = activeCombatant(battle);
  return active && controlsCombatant(get(), active) && !!active.pos && active.weapons.length > 0 ? active : null;
}

/** Ennemis SANS Ligne de Vue depuis le héros actif (LDB 13 l.114 — le tir est impossible) :
 *  l'UI les GRISE pour distinguer « hors LdV » de « hors de portée » (pas d'anneau dans les
 *  deux cas). Même vérité que l'attaque réelle (`previewAttack.blocked`, arme à distance
 *  seulement — la mêlée n'est jamais bloquée par la LdV). */
export function outOfSightTargetIds(get: Get): Set<string> {
  const battle = get().battle;
  const ids = new Set<string>();
  if (!battle) return ids;
  const active = activeHeroAttacker(get); // navire-coque (sans arme) → aucune cible « hors de vue » à griser
  if (!active) return ids;
  for (const c of battle.combatants) {
    if (campOf(c) === campOf(active) || isOutOfAction(c, get().catalogue) || !c.pos) continue; // camp RELATIF
    if (previewAttack(get, active, c).blocked) ids.add(c.id);
  }
  return ids;
}

/** Ligne de Vue d'un SORT (LDB 46 l.121 : « sauf indication contraire, vous devez toujours être
 *  capable de voir – par exemple, avoir en Ligne de vue – votre cible ») : BINAIRE — un Sort n'est
 *  pas un tir, aucune règle ne lui applique de malus de couvert → seul `.blocked` compte.
 *  Occupants ignorés (une créature ne bloque pas la vue, elle ne donne que du couvert — hors sorts). */
export function castSightBlocked(get: Get<JeuAvecCatalogue>, from: Combatant, to: Pt): boolean {
  const { scene, battle } = get();
  if (!scene || !from.pos) return false;
  return !losClear(scene, from.pos, to, battle ? smokeOf(battle, from, catalogueDu(get())) : [], catalogueDu(get()));
}

/** `castSightBlocked` vers le point que `from` vise sur `cible` (`pointVise`). */
export function castTargetSightBlocked(get: Get<JeuAvecCatalogue>, from: Combatant, cible: Combatant): boolean {
  const { scene, battle } = get();
  if (!scene || !from.pos) return false;
  return !cibleDegagee(scene, from.pos, cible, makeLosMemo(scene, battle ? smokeOf(battle, from, catalogueDu(get())) : [], catalogueDu(get())).clear, catalogueDu(get()));
}

/** Ce que `lanceur` ne voit pas de `cible`, sa Ligne de Vue mise à part : il ne l'aperçoit pas (`apercoit`), ou sa case est au
 *  noir pour lui (`eclairagePourLePorteur`). LDB 46 l.121 */
function sortSansVoirSaCible(s: JeuAvecCatalogue, lanceur: Combatant, cible: Combatant): boolean {
  const cat = catalogueDu(s);
  return !apercoit(lanceur, cible, cat)
    || (!!s.battle && !!s.scene && lanceur.id !== cible.id && !!lanceur.pos && !!cible.pos && eclairagePourLePorteur(s, lanceur, lanceur.pos, cible.pos, cat) === 'noir');
}

/** Raisons pour lesquelles `resolveMovement` refuse une case. `course-non-armee` et `frenesie-eloigne`
 *  ne se jugent que si l'appelant fournit l'intention de Course (`resolveMovement(…, { courseArmee })`). */
export type MovementBlockReason =
  | 'horsCombat'
  | 'sansScene'
  | 'combatFini'
  | 'designation'
  | 'sansActeur'
  | 'nonControle'
  | 'engage'
  | 'montureEnFuite'
  | 'mouvementEpuise'
  | 'mouvementEntrelace'
  | 'piedATerreRequis'
  | 'horsDePortee'
  | 'sansChemin'
  | 'courseNonArmee'
  | 'cibleImposee';

export type MovementResolution =
  | { status: 'possible'; kind: 'deplacement' | 'course'; path: Pt[]; cost: number }
  | { status: 'bloque'; reason: MovementBlockReason };

/** Les refus du PRÉFIXE commun à tout déplacement de combat (`mobileDuTour`). */
export type RefusDuTour = Extract<MovementBlockReason, 'combatFini' | 'designation' | 'sansActeur' | 'nonControle' | 'montureEnFuite' | 'engage' | 'mouvementEpuise' | 'mouvementEntrelace' | 'piedATerreRequis'>;

/** Les refus du préfixe de tout déplacement de combat (`mobileDuTour`) qui nomment son mobile. */
const REFUS_DU_MOBILE = {
  nonControle: 'pasLaMain',
  montureEnFuite: 'montureEmportee',
  engage: 'doitSeDesengager',
  mouvementEpuise: 'mouvementEpuise',
  mouvementEntrelace: 'mouvementEntrelace',
} as const satisfies Record<Exclude<RefusDuTour, 'combatFini' | 'designation' | 'sansActeur' | 'piedATerreRequis'>, RaisonDuRefus['motif']>;

/** Le refus du tour (`actifDuTour`, `mobileDuTour`), dit au joueur. */
export function refusDuTour({ refus, mobile }: { refus: RefusDuTour; mobile?: Combatant }): RaisonDuRefus {
  switch (refus) {
    case 'combatFini': return { motif: 'combatTermine' };
    case 'designation': return { motif: 'actionArmee' };
    case 'sansActeur': return { motif: 'aucunActif' };
    case 'piedATerreRequis': return { motif: 'piedATerreRequis', action: { id: 'pied-a-terre' } };
    default: return { motif: REFUS_DU_MOBILE[refus], qui: nomDe(garanti(mobile, refus, 'mobile du tour refusé')) };
  }
}

/** Le combattant actif, piloté à la main par ce siège : le porteur de tout geste du tour, action gratuite comprise. */
export function actifDuTour(s: Jeu, battle: BattleState):
  | { mobile: Combatant; case: Pt }
  | { refus: Extract<RefusDuTour, 'combatFini' | 'sansActeur' | 'nonControle'>; mobile?: Combatant } {
  if (battle.over) return { refus: 'combatFini' };
  const active = activeCombatant(battle);
  if (!active?.pos) return { refus: 'sansActeur' };
  return controlsCombatant(s, active) ? { mobile: active, case: active.pos } : { refus: 'nonControle', mobile: active };
}

/**
 * PRÉFIXE de tout déplacement de combat : le combattant actif, piloté à la main par ce siège, peut-il
 * quitter sa case maintenant ? Partagé par le clic-sol (`resolveMovement`) et les gestes d'arête
 * (`noyau/gesteDArete.ts`). Engagé : LDB 15 l.43-49. `mobile` accompagne le refus dès qu'il existe.
 */
export function mobileDuTour(s: Jeu & Partial<CatalogueDeLaPartie>, battle: BattleState):
  | { mobile: Combatant; case: Pt }
  | { refus: RefusDuTour; mobile?: Combatant } {
  const tour = actifDuTour(s, battle);
  if ('refus' in tour) return tour;
  if (battle.action !== null) return { refus: 'designation' };
  const { mobile: active } = tour;
  if (refusDeLaMontureEmportee(battle, active, catalogueDu(s))) return { refus: 'montureEnFuite', mobile: active };
  if (vehiculeDeBord(battle.combatants, active, catalogueDu(s))) return { refus: 'piedATerreRequis', mobile: active };
  if (adversairesEngages({ active, battle }, catalogueDu(s)).length) return { refus: 'engage', mobile: active };
  const mouvement = refusDuMouvement(battle, active, echelleDe(s.scene), catalogueDu(s));
  if (mouvement) return { refus: mouvement, mobile: active };
  return tour;
}

/**
 * Résolution du DÉPLACEMENT vers `pt` (Marche ou Course) — verdict UNIQUE du clic-sol (aperçu tap-1 et
 * commit) et de l'aperçu au survol (`displayedReach`/`computeRunReach`/`pathTo`, géométrie de la monture
 * incluse). `armement.courseArmee` = la Course armée par l'intention du clic (`localIntent.courseArmee`, jamais relue ici) ;
 * fournie, elle fait juger la Course non armée (spec HUD § 2026-08-19, exemption Frénésie et effet) et la case qui
 * éloigne de la cible imposée (LDB 21 l.33). Absente : ni l'un ni l'autre. La Peur reste une porte de
 * Test au commit (LDB 21 l.27).
 */
export function resolveMovement(get: Get, pt: Pt, armement?: { courseArmee: boolean }): MovementResolution {
  const resolution = resoudreLaCase(get, pt);
  if (resolution.status !== 'possible' || !armement) return resolution;
  const active = activeCombatant(get().battle!)!;
  if (resolution.kind === 'course' && !armement.courseArmee && !isFrenzied(active) && !cibleImposee(get(), active, catalogueDu(get()))) return { status: 'bloque', reason: 'courseNonArmee' };
  return eloigneDeSaCibleImposee(get, active, pt) ? { status: 'bloque', reason: 'cibleImposee' } : resolution;
}

/** La case `pt` ne rapproche-t-elle pas `c` de la cible que son tour lui impose (`cibleImposee`) ? LDB 21 l.33 */
export function eloigneDeSaCibleImposee(get: Get<JeuAvecCatalogue>, c: Combatant, pt: Pt): boolean {
  return resteAussiLoinDe(get().scene, c, pt, cibleImposee(get(), c, catalogueDu(get())));
}

/** Le pas de `c` vers `vers` le laisse-t-il aussi loin de `cible`, en ligne droite : la porte de la cible imposée
 *  (`cibleImposee`), au geste du joueur comme à la décision de l'IA. LDB 21 l.33 */
const resteAussiLoinDe = (scene: Scene | null, c: Combatant, vers: Pt, cible: Combatant | null): boolean =>
  !!c.pos && !!cible?.pos && nApprochePas(echelleDe(scene), c.pos, vers, cible.pos);

/** Le chemin de `c`, monture comprise, de `depart` à `vers` : la ligne droite en Vol, sinon la route ; `null` sans route.
 *  LDB 85 l.433 */
export function cheminDuDeplacement(scene: Scene, battle: BattleState, c: Combatant, depart: Pt, vers: Pt, cat: Catalogue): Pt[] | null {
  const geom = mountOf(battle, c) ?? c;
  return mouvementDeVol(geom) != null ? trajetDroit(scene, depart, vers) : pathTo(scene, depart, vers, moveEnv(scene, battle, geom, cat), cat);
}

function resoudreLaCase(get: Get, pt: Pt): MovementResolution {
  const battle = get().battle;
  const scene = get().scene;
  if (!battle) return { status: 'bloque', reason: 'horsCombat' };
  if (!scene) return { status: 'bloque', reason: 'sansScene' };
  const tour = mobileDuTour(get(), battle);
  // Marche épuisée ou close par l'Action : la zone de Course reste résoluble (LDB 15 l.41 ; CRB 036 l.239).
  const courseSeule = 'refus' in tour && (tour.refus === 'mouvementEpuise' || tour.refus === 'mouvementEntrelace') && tour.mobile && computeRunReach(get).size > 0;
  if ('refus' in tour && !courseSeule) return { status: 'bloque', reason: tour.refus };
  const active = tour.mobile!;
  const depart = 'case' in tour ? tour.case : active.pos!;
  const k = tileKey(pt.x, pt.y, pt.z ?? 0); // z-aware : une case de rempart (z1) ne matche plus la clé « x,y » du sol
  const reach = displayedReach(get);
  const inWalk = reach.has(k);
  const runReach = inWalk ? null : computeRunReach(get);
  if (!inWalk && !runReach?.has(k)) return { status: 'bloque', reason: 'horsDePortee' };
  const preview = battle.preview;
  if ((preview?.kind === 'deplacement' || preview?.kind === 'course')
    && preview.tile.x === pt.x && preview.tile.y === pt.y && (preview.tile.z ?? 0) === (pt.z ?? 0)) {
    return { status: 'possible', kind: preview.kind, path: preview.path, cost: preview.cost };
  }
  const path = cheminDuDeplacement(scene, battle, active, depart, pt, get().catalogue);
  if (!path || path.length < 2) return { status: 'bloque', reason: 'sansChemin' };
  return { status: 'possible', kind: inWalk ? 'deplacement' : 'course', path, cost: (inWalk ? reach.get(k) : runReach!.get(k)) ?? 0 };
}

/** Ennemis SANS Ligne de Vue depuis le héros actif pour un SORT (LDB 46 l.121) — même grisage
 *  que le tir, mais indépendant de l'arme portée (mode incantation). */
export function castOutOfSightTargetIds(get: Get): Set<string> {
  const battle = get().battle;
  const ids = new Set<string>();
  if (!battle) return ids;
  const active = activeCombatant(battle);
  if (!active || !controlsCombatant(get(), active) || !active.pos) return ids;
  for (const c of battle.combatants) {
    if (campOf(c) === campOf(active) || isOutOfAction(c, get().catalogue) || !c.pos) continue; // camp RELATIF
    if (sortSansVoirSaCible(get(), active, c) || castTargetSightBlocked(get, active, c)) ids.add(c.id);
  }
  return ids;
}

/** Issue du Test opposé d'Esquive du Désengagement : le mover est l'« attaquant » du test ;
 *  une égalité parfaite (`egalite`) = statu quo (ni fuite, ni avantage à l'adversaire — LDB Tests). */
export function disengageOutcome(winner: VainqueurOppose): IssueOpposee {
  return winner === 'attaquant' ? 'reussite' : winner === 'egalite' ? 'egalite' : 'echec';
}

/** Lève l'Engagement de `mover` par le sacrifice de l'Avantage, dépensé par `campSpend` : la réserve du camp en mode
 *  « Avantage de groupe » (AA 11 l.37 ; AA 13 l.74), sinon l'Avantage ramené à 0, ou gardé par Impitoyable (LDB 10 l.591).
 *  LDB 15 l.47 ; CRB 035 l.47 */
export function sacrifierLAvantagePourPartir(get: Get, mover: Combatant): FaitDAvantage | null {
  const foes = adversairesEngages({ active: mover, battle: get().battle! });
  const fait = campSpend(get, mover, groupAdvantage(get().catalogue) ? retreatAdvantageCost(mover, get().catalogue) : Math.max(0, elanDe(mover) - keptAdvantageOnDisengage(mover, get().catalogue)));
  seDesengagerDe(get().battle!, mover, foes);
  return fait;
}

/** `mover` se Désengage de `foes` : chaque Engagement levé, chaque adversaire retenu parmi les quittés du Tour
 *  (`BattleState.quittes`). CRB 021 l.510 */
export function seDesengagerDe(battle: BattleState, mover: Combatant, foes: readonly Combatant[]): void {
  for (const f of foes) desengagerLeCouple(battle, mover, f);
  battle.quittes = [...(battle.quittes ?? []), ...foes.map((f) => f.id)];
}

/** Le déplacement rouvert à `mover` parti du contact : son Move de plus loin de `quitte`, l'adversaire dont il s'est
 *  Désengagé (`moveDeFuiteDe`), que l'annulation du déplacement ne reprend pas, et ses cases. LDB 15 l.47-49 ; CRB 035 l.47,
 *  l.51 ; CRB 021 l.278 */
export function rouvrirLeMouvement(get: Get, battle: BattleState, mover: Combatant, quitte: Combatant | undefined): Pick<BattleState, 'action' | 'reachable' | 'moveDeFuite' | 'moveSnapshot'> {
  const { scene, catalogue: cat } = get();
  const moveDeFuite = moveDeFuiteDe(battle, mover, quitte, echelleDe(scene), cat);
  const verse = moveDeFuite ? { moveDeFuite, moveSnapshot: null } : {};
  return { action: null, ...verse, reachable: casesDuMouvement(garanti(scene, mover.id, 'scène du Désengagement'), { ...battle, ...verse }, mover, cat) };
}

/** Les cases que `c` gagne de sa case avec le Mouvement qui lui reste, celles du Move de fuite réservées aux pas qui
 *  n'approchent pas l'adversaire quitté (`fuitSonAdversaire`). Vide sans case, ou quand `refusDuMouvement` le retient. */
function casesDuMouvement(scene: Scene, battle: BattleState, c: Combatant, cat: Catalogue): Map<string, number> {
  const echelle = echelleDe(scene);
  if (!c.pos || refusDuMouvement(battle, c, echelle, cat)) return new Map();
  const geom = mountOf(battle, c) ?? c;
  const libre = movementRemaining(battle, c, echelle, cat);
  const enFuyant = movementRemaining(battle, c, echelle, cat, true);
  const reach = moveReachFor(geom, scene, c.pos, enFuyant, moveEnv(scene, battle, geom, cat), cat);
  return enFuyant > libre ? porteeFiltree(reach, (k) => reach.get(k)! <= libre || fuitSonAdversaire(battle, c, tileFromKey(k), echelle)) : reach;
}

/** Lance le Désengagement d'un combattant Engagé (LDB 15 l.43-49) : départ libre (LDB 85 l.253,
 *  l.373-374) résolu direct ; sinon il quitte d'abord les adversaires dont un allié couvre la retraite (CRB 021 l.228),
 *  puis ouvre contre les restants le MENU de ses options ouvertes — Avantage, Esquive opposée au foe le
 *  plus dangereux. Rouvre le mouvement si plus aucun foe vivant. Options : `noyau/combat/desengagement.ts`. */
export function startDisengage(get: Get, set: SetFn, mover: Combatant): void {
  const battle = get().battle!;
  const ctx = { active: mover, battle, scene: get().scene };
  const libre = voieDeDepartLibre(ctx, get().catalogue);
  const quitte = libre === 'sans-desengagement' ? undefined : adversaireDeReference(ctx, get().catalogue);
  const couverts = libre === 'sans-desengagement' ? [] : adversairesCouverts(ctx, get().catalogue);
  seDesengagerDe(battle, mover, couverts);
  if (libre || couverts.length) battle.log = prolonger(get(), battle.log, [evDuGeste('deplacement', { id: mover.id, nom: nomDe(mover) }, { verbe: 'seDesengager', voie: libre === 'sans-desengagement' ? 'plusPetits' : 'couvert' })]);
  const foes = adversairesEngages(ctx);
  if (!foes.length || libre) {
    if (libre) for (const f of foes) desengagerLeCouple(battle, mover, f);
    // Lien d'Engagement périmé (foe mort/parti) OU départ libre : rouvrir le déplacement normal.
    set({ battle: { ...battle, ...rouvrirLeMouvement(get, battle, mover, quitte) } });
    return;
  }
  // Les options du MENU (`noyau/combat/desengagement.ts`) : l'Avantage (LDB 15 l.47 ; AA 11 l.37), l'Esquive
  // (LDB 15 l.49) et la Fuite (LDB 15 l.61). Aucune ouverte → rien à offrir (pas de menu vide).
  const canSacrifice = peutSacrifierLAvantage(ctx, get().catalogue);
  const refusEsquive = refusDEsquiveDeDesengagement(ctx, get().catalogue);
  const canFuir = peutFuir(ctx);
  if (!canSacrifice && refusEsquive && !canFuir) return void refuserGesteDuSiege(get, set, refusEsquive);
  // Ouvre le MENU de choix contre l'adversaire de référence (`adversaireDeReference`), son jet de CC figé d'avance.
  const foe = garanti(adversaireDeReference(ctx, get().catalogue), mover.id, 'adversaire du Désengagement');
  const atk = rollDisengageAttack(foe, battleRng(), get().catalogue);
  set({
    pendingDisengage: {
      moverId: mover.id,
      foeId: foe.id,
      canSacrifice,
      ...(refusEsquive ? { refusEsquive } : {}), // LDB 15 l.49
      canFuir, // LDB 15 l.61
      ...(acrobatiesOffertes(mover, get().catalogue) ? { acrobaties: true } : {}), // CRB 035 l.49
      phase: 'choix',
      atk,
      def: null,
      result: null,
    },
  });
  // « Une situation = une modale » : le Désengagement est hôté dans la cascade (rendu par sa fenêtre
  // via l'étape `jet:'desengagement'`). `pendingDisengage` reste le porteur de données/phases ; les
  // résolveurs ferment LES DEUX. La ligne d'attaque figée du foe et les portraits restent inchangés.
  const step = hostStep(get, { id: 'disengage', kind: 'desengagement', jet: 'desengagement', actorId: mover.id });
  if (step) openSequence(get, set, { title: tr('step.seDesengager'), icon: 'action/se-desengager', purpose: 'combat', steps: [step] });
}

/**
 * COMPLÉTION de la Fuite (LDB 15 l.66-68), APRÈS que le coup gratuit soit résolu : États Brisés d'un
 * Test de la fiche `fuite` raté, puis libération de TOUS les Engagements et budget de Course dans la direction
 * opposée à l'adversaire (« Une fois que ce coup gratuit est résolu, vous pouvez vous déplacer jusqu'à
 * la limite de votre Mouvement de Course […] dans la direction opposée à celle de votre adversaire »).
 * SOURCE UNIQUE des deux chemins : application directe (`jetValider('fuite')`) et reprise APRÈS une étape de
 * Déviation Critique (applier `mouvementDeFuite` ci-dessous) — le Mouvement se calcule donc toujours sur l'état
 * du fuyard APRÈS le coup (une Blessure critique à la jambe le ralentit).
 */
export function completeFlee(get: Get, set: SetFn, moverId: string, foeId: string, broken: number, sansCoup = false): Applique {
  const fuite = laFuite(get(), moverId, foeId);
  if (!fuite) return [];
  const { battle, scene, mover, foe } = fuite;
  const brise = poserLeBrise(mover, broken, get().catalogue);
  const log = prolonger(get(), battle.log, brise.map((e) => ev('peur', e, mover.id)));
  for (const f of adversairesEngages({ active: mover, battle }, get().catalogue)) desengagerLeCouple(battle, mover, f);
  set({ battle: { ...battle, action: null, rupture: { voie: 'fuite', sansCoup }, reachable: casesDeLaFuite(scene, battle, mover, foe, get().catalogue), log } });
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  return brise;
}

/** Les cases où la Fuite mène `mover` loin de `foe` (`metresDeFuite`). LDB 15 l.68 ; LDB 14 l.179 ; CRB 035 l.55 */
export function casesDeLaFuite(scene: Scene, battle: BattleState, mover: Combatant, foe: Combatant, cat: Catalogue): Map<string, number> {
  const geom = mountOf(battle, mover) ?? mover;
  return geom.pos && foe.pos
    ? fleeReachable(scene, geom.pos, foe.pos, casesDansLaPortee(metresDeFuite(battle, mover, cat), echelleDe(scene)), moveEnv(scene, battle, geom, cat), cat)
    : new Map<string, number>();
}

/** Le créneau d'un adversaire Engagé du fuyard : un choix, dont le oui accorde `grantFreeAttack` au prix de
 *  `coutEnAvantage: 1` (`acheterUneAttaque`). CRB 035 l.57 ; CRB 037 l.21 */
const creneauDeFuite = (): Flow => ({
  kind: 'choix', invite: tr('cs.fuiteCreneau'), icon: 'action/attaque-gratuite',
  oui: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'held', when: 'immediate', coutEnAvantage: 1 }] } },
});

/** L'attaque de l'autre main qui suit le coup de `attacker` à l'arme `arme` contre `cible`, au cœur qui la joue : un
 *  choix dont le oui accorde `grantFreeAttack { weapon: 'autreMain' }` au prix du Momentum (rien pour un porteur
 *  `secondeArmeSansMomentum`), par le chemin de l'attaque gratuite (`creneauDeFuite`). Offerte quand l'arme du coup est
 *  de la paire (`armeDeLAutreMain`) et que l'achat est payable ; le joueur choisit, l'IA frappe. Rend `true` quand une
 *  fenêtre de défense tient la main. CRB 036 l.214 ; CRB 037 l.21 ; CRB 021 l.232 */
function offrirLaSecondeArme(get: Get, set: SetFn, attacker: Combatant, cible: Combatant, arme: Weapon, touche: boolean): boolean {
  const cat = get().catalogue;
  if (!arme.uid || !armeDeLAutreMain(get, attacker, cible, arme)) return false;
  const fa: FreeAttackFreeze = { targetId: cible.id, cap: (attacker.freeAttacksThisRound?.['secondeArme'] ?? 0) + 1, key: 'secondeArme', apresLeCoup: { armeUid: arme.uid, touche } };
  const creneau: Flow = {
    kind: 'choix', invite: tr('cs.secondeArme'), icon: 'action/attaque-gratuite',
    oui: { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'autreMain', when: 'immediate', coutEnAvantage: secondeArmeSansMomentum(attacker, cat) ? 0 : 1 }] } },
  };
  if (!flowOffreUneAttaqueGratuite(get, attacker, creneau, fa)) return false;
  runCombatFlow({ get, set, target: attacker, caster: attacker, label: tr('cs.secondeArme'), freeAttack: fa }, creneau);
  return defenseEnCours(get());
}

/** L'arme de l'autre main que l'attaque de la seconde arme frapperait après le coup de `attacker` à l'arme `arme` contre
 *  `cible`, au cœur qui la joue : l'autre arme de la paire (`paireDesDeuxArmes`), quand elle atteint encore la cible.
 *  CRB 036 l.209, l.214 */
function armeDeLAutreMain(get: Get, attacker: Combatant, cible: Combatant, arme: Weapon): Weapon | undefined {
  const cat = get().catalogue;
  if (!regleDElanJoue('secondeArmeParMomentum', cat) || !arme.uid || isOutOfAction(attacker, cat)) return undefined;
  const paire = paireDesDeuxArmes(get, attacker);
  const autre = paire?.principale.uid === arme.uid ? paire.secondaire : paire?.secondaire.uid === arme.uid ? paire.principale : undefined;
  return autre && dualStrikeTargets(get, attacker, autre).some((t) => t.id === cible.id) ? autre : undefined;
}

/** L'op `grantFreeAttack` que porte `flow`. */
function opDeLaFrappe(flow: Flow): Extract<GameOp, { op: 'grantFreeAttack' }> | undefined {
  let op: Extract<GameOp, { op: 'grantFreeAttack' }> | undefined;
  flowPorteUneOp(flow, (o) => o.op === 'grantFreeAttack' && !!(op = o));
  return op;
}

/** Les corps de `f` que `frappeur` atteint de l'arme que lui donne sa frappe (`armeDeLaFrappeAccordee`), le plus grand coup
 *  espéré d'abord. #7491 */
function corpsAPortee(get: Get, frappeur: Combatant, f: FileDeFrappes['frappes'][number], corps: readonly Combatant[]): Combatant[] {
  const { battle, scene, catalogue: cat } = get();
  const op = opDeLaFrappe(f.flow);
  if (!battle || !op) return [];
  return corps.flatMap((c) => {
    const arme = armeDeLaFrappeAccordee(get, frappeur, c, op);
    if (arme?.type !== 'melee' || distanceDeLAttaque({ scene, battle }, frappeur, c, arme, cat) > reachTiles(arme, sceneMetresPerTile(scene))) return [];
    const attendu = expectedDamage(frappeur, c, arme, { kind: 'melee' }, cat);
    return [{ c, attendu: Number.isFinite(attendu) ? attendu : 0 }];
  }).sort((x, y) => y.attendu - x.attendu).map(({ c }) => c);
}

/** Le genre d'étape où un frappeur choisit, entre plusieurs corps à sa portée, celui qu'il frappe. SWC 05 */
const CORPS_A_FRAPPER_KIND = 'corpsAFrapper';

/**
 * UNE FILE DE FRAPPES ACCORDÉES (`FileDeFrappes`), chacune une attaque par le chemin canonique (`accorderLAttaqueGratuite`),
 * puis sa suite. Une frappe à plusieurs corps se choisit : le siège du frappeur à l'étape `corpsAFrapper`, l'automate au plus
 * grand coup espéré. Une frappe qui tient la main (choix du joueur, fenêtre de défense, Critique) confie le reste, repris à
 * sa fermeture. CRB 035 l.57 ; #7491
 */
export function poursuivreLesFrappes(get: Get, set: SetFn, file: FileDeFrappes): void {
  const confier = (frappes: FileDeFrappes['frappes']): void => {
    if (frappes.length || file.fin.length) confierLaSuite(set, [{ verbe: 'poursuivreLesFrappes', file: { frappes, fin: file.fin } }]);
  };
  if (defenseEnCours(get())) { confier(file.frappes); return; }
  for (let i = 0; i < file.frappes.length; i++) {
    const f = file.frappes[i];
    const { battle, catalogue: cat } = get();
    if (!battle || battle.over) return;
    const enJeu = f.cibles.flatMap((id) => { const c = inBattleId(battle, id); return c && !isOutOfAction(c, cat) ? [c] : []; });
    if (!enJeu.length) { if (f.arretSansCible) return; continue; }
    const frappeur = inBattleId(battle, f.frappeurId);
    if (!frappeur || isOutOfAction(frappeur, cat)) continue;
    const corps = f.cibles.length > 1 ? corpsAPortee(get, frappeur, f, enJeu) : enJeu;
    if (!corps.length) continue;
    const avant = comptePorteursDeSuite(get());
    if (corps.length > 1 && surfaceOf(get, frappeur.id)) {
      pushChoice(set, (index) => ({
        id: `${CORPS_A_FRAPPER_KIND}-${frappeur.id}-${index}`, kind: CORPS_A_FRAPPER_KIND, actorId: frappeur.id, icon: 'action/attaque-gratuite',
        label: dataLabel(f.label), options: corps.map((c) => ({ key: c.id, label: nomDe(c) })), defaultChoice: corps[0].id, meta: { frappe: f, differeLaSuite: true },
      }));
    } else {
      const fa: FreeAttackFreeze = { targetId: corps[0].id, cap: (frappeur.freeAttacksThisRound?.[f.cle] ?? 0) + 1, key: f.cle };
      if (!flowOffreUneAttaqueGratuite(get, frappeur, f.flow, fa)) continue;
      runCombatFlow({ get, set, target: frappeur, caster: frappeur, label: f.label, freeAttack: fa, ...(f.jetDeLAuteur ? { opsCtx: { jetDeLAuteur: f.jetDeLAuteur } } : {}) }, f.flow);
    }
    if (defenseEnCours(get()) || comptePorteursDeSuite(get()) > avant) { confier(file.frappes.slice(i + 1)); return; }
  }
  jouerLesClotures(get, set, file.fin);
}

/**
 * LA FUITE de `mover` devant `foe`, choisie au Désengagement (`desengagement.fuir`) ou imposée
 * (`fuiteDeLaMontureNonDressee`) : le bouclier du binôme lâché sous un État qui force la fuite, l'élan des adversaires
 * Engagés (`adversairesEngages`), puis, sous `fuiteDuCRB`, la poursuite que `sortie` joue : chaque adversaire Engagé
 * qui a le Momentum joue son créneau (`creneauDeFuite`), le joueur choisit pour le sien, l'IA frappe, puis le fuyard gagne
 * ses États Brisés et part (`completeFlee`) ; le fuyard tombé, tout s'arrête. Rend
 * `false` hors de la Fuite du CRB. LDB 15 l.63 ; CRB 035 l.57 ; ZI 13 l.193
 */
export function fuirDevant(get: Get, set: SetFn, mover: Combatant, foe: Combatant, sortie: (suite: () => void) => void): boolean {
  const cat = get().catalogue;
  if (isActionLocked(mover, cat)) lacherLeBouclierDuBinome(get, set, mover);
  campGain(get, foe, 1, 'fuiteAdverse');
  foe.gainedAdvThisRound = true;
  const engages = adversairesEngages({ active: mover, battle: get().battle! }, cat);
  for (const f of engages) campGain(get, f, 1, 'fuiteAdversesEngages');
  if (!regleDElanJoue('fuiteDuCRB', cat)) return false;
  sortie(() => {
    journaliser(get, set, [], 'fuite', { extra: [evDuGeste('fuite', { id: mover.id, nom: nomDe(mover) }, { verbe: 'joue', entite: { kind: 'regle', id: 'fuite' } })] });
    poursuivreLesFrappes(get, set, {
      frappes: engages.map((f) => ({ frappeurId: f.id, cibles: [mover.id], cle: 'fuite', label: tr('cs.fuiteCreneau'), flow: creneauDeFuite(), arretSansCible: true })),
      fin: [{ verbe: 'completerLaFuite', moverId: mover.id, foeId: foe.id, brises: fuitSansBrise(mover, cat) ? 0 : engages.length }],
    });
  });
  return true;
}

/**
 * La monture chevauchée non dressée (`montureNonDressee`) dont le couple est Engagé fuit à l'ouverture de son tour, sous
 * la règle `monture-non-dressee-fuit` : la Fuite (`fuirDevant`) sans le menu du Désengagement ni le départ libre, gardée
 * par `peutFuir`. CRB 032 l.55 ; CRB 035 l.55-57 ; CRB 042 l.67 ; #6793
 */
function fuiteDeLaMontureNonDressee(get: Get, set: SetFn, monture: Combatant): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !monture.riderId || isOutOfAction(monture, cat) || !regleActive('monture-non-dressee-fuit', cat) || !montureNonDressee(monture, cat)) return;
  const ctx = { active: monture, battle, scene };
  const foe = adversaireDeReference(ctx, cat);
  if (foe && peutFuir(ctx)) fuirDevant(get, set, monture, foe, (suite) => suite());
}

/** Joue à l'ouverture de son tour le déplacement que son tour impose à `c` (`mouvementImpose`) : tout son Mouvement y passe.
 *  `errer` le mène dans une direction de la Dispersion, tirée à la porte des dés (`ouvrirLaDispersion`, `faireErrer`) ;
 *  `rejoindre`, à la case de son Mouvement la plus proche du contact de sa cible. Engagé, il ne bouge pas. LDB 15 l.43-49 ;
 *  VDM 08 l.345 ; PDTC 27 l.192 */
function jouerLeMouvementImpose(get: Get, set: SetFn, c: Combatant): void {
  const { battle, scene, catalogue: cat } = get();
  const impose = battle && !isOutOfAction(c, cat) ? mouvementImpose(battle, c, cat) : undefined;
  if (!battle || !scene || !c.pos || !impose || refusDeLaMontureEmportee(battle, c, cat)) return;
  const cases = casesDuMouvement(scene, battle, c, cat);
  const metres = movementRemaining(battle, c, echelleDe(scene), cat) * sceneMetresPerTile(scene);
  set({ battle: { ...battle, ...mouvementDonne(scene, battle, c, cat), moveSnapshot: null } });
  if (!cases.size || adversairesEngages({ active: c, battle }, cat).length) return;
  journaliser(get, set, [], 'deplacement', { extra: [evDuGeste('deplacement', { id: c.id, nom: nomDe(c) }, { verbe: 'subirLeMouvement', source: impose.source })] });
  if (impose.op.geste === 'errer') {
    ouvrirLaDispersion(set, { depuis: { ...c.pos }, vers: { ...c.pos }, distance: { n: 0, sides: 1 }, unite: 'm', distancePosee: metres, chute: { genre: 'errance', marcheurId: c.id } }, cat);
    return;
  }
  const couple = corpsDuCouple(battle, c);
  const lanceur = inBattleId(battle, impose.lanceurId);
  const cible = impose.op.geste === 'rejoindre' && impose.op.qui === 'lanceur'
    ? lanceur && !isOutOfAction(lanceur, cat) ? lanceur : undefined
    : battle.combatants.filter((k) => k.pos && !couple.includes(k) && !isInanimate(k) && !isOutOfAction(k, cat))
      .sort((a, b) => distanceDeCombat(scene, c, a, cat) - distanceDeCombat(scene, c, b, cat))[0];
  if (!cible?.pos) return;
  const geom = mountOf(battle, c) ?? c;
  const { vers } = distancesDeMarcheVers(scene, placesAPortee(scene, geom, { ...cible, pos: cible.pos }, porteeDuContact(scene), cat), moveEnv(scene, battle, geom, cat), cat);
  const reste = (k: string) => vers(k) ?? Infinity;
  const ici = tileKey(c.pos.x, c.pos.y, c.pos.z ?? 0);
  const arrivee = [...cases.keys()].reduce((mieux, k) => (reste(k) < reste(mieux) ? k : mieux), ici);
  const chemin = arrivee === ici ? null : cheminDuDeplacement(scene, battle, c, c.pos, tileFromKey(arrivee), cat);
  if (chemin) acheverLeMouvementImpose(get, set, c, chemin);
}

/** `c` erre de `metres` au plus dans la direction de la rangée `direction` de la Dispersion : il s'arrête à l'obstacle, à
 *  l'occupant et au bord d'une chute. VDM 08 l.345 */
function faireErrer(get: Get, set: SetFn, c: Combatant, direction: number, metres: number): void {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene || !c.pos || isOutOfAction(c, cat)) return;
  const geom = mountOf(battle, c) ?? c;
  const env = moveEnv(scene, battle, geom, cat);
  const { dx, dy } = rangeeDeDispersion(direction, cat);
  const cases = casesDansLaPortee(metres, echelleDe(scene));
  const portee = moveReachFor(geom, scene, c.pos, cases, env, cat);
  const { chemin, chute } = pushAway(scene, { gx: dx, gy: dy }, c.pos, cases, env, cat);
  const { x, y } = c.pos;
  const pas = (chute === undefined ? chemin : chemin.slice(0, -1)).filter((p) => p.x !== x || p.y !== y);
  const dehors = pas.findIndex((p) => !portee.has(tileKey(p.x, p.y, p.z ?? 0)));
  const marche = dehors < 0 ? pas : pas.slice(0, dehors);
  if (marche.length) acheverLeMouvementImpose(get, set, c, [{ ...c.pos }, ...marche]);
}

/** Mène `c` au bout de `chemin` (`menerLeCouple`) et juge l'issue du combat que ses traversées ont pu clore. */
function acheverLeMouvementImpose(get: Get, set: SetFn, c: Combatant, chemin: Pt[]): void {
  menerLeCouple(get, set, c, chemin, chemin.slice(1));
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
}

/** La Fuite de `moverId` devant `foeId` sur l'état `s`, que `completeFlee` complète : sa bataille, sa scène, le fuyard et
 *  son adversaire ; aucune s'il en manque un. Lue par `completeFlee` et par l'annonce de l'étape de reprise
 *  (`mouvementDeFuite`). */
function laFuite(s: Pick<Jeu, 'battle' | 'scene'>, moverId: string, foeId: string) {
  const { battle, scene } = s;
  const mover = battle && inBattleId(battle, moverId);
  const foe = battle && inBattleId(battle, foeId);
  return battle && scene && mover && foe ? { battle, scene, mover, foe } : null;
}

/** Les États Brisés d'une Fuite ratée sur le fuyard (LDB 15 l.66), et leur pose. Partagé par `completeFlee` et
 *  l'annonce de son étape de reprise (`mouvementDeFuite`), qui le joue sur une copie. */
function poserLeBrise(fuyard: Combatant, broken: number, cat: Catalogue): Applique {
  return broken > 0 ? poserLEtat(fuyard, COND.brise, broken, cat) : [];
}

/** L'étape du Test opposé de Corps à corps d'Au contact de `mover` contre `foe` : le jet de `foe` figé à la construction
 *  (`rollDisengageAttack`), que `mover` doit remporter. LDB 62 l.176 ; LDB 12 l.160 ; LDB 14 l.215 */
function etapeDAuContact(get: Get, mover: Combatant, foe: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const aT = rollDisengageAttack(foe, battleRng(), cat);
  return monoStep({
    id: idDansLaSequence(get, 'auContact'), kind: 'auContact', label: tr('fenetre.auContact'), actor: mover,
    ligne: { combat: { kind: 'melee', weapon: mover.weapons[0] }, surLaCible: baseTestModLines(mover, 'capacite-de-combat', { skill: weaponSkillId('melee') }, cat) },
    teste: attackTestOf(mover, mover.weapons[0], 'melee', { cat }), difficulty: 'intermediaire',
    stake: stakeRef('flux', 'au-contact-test', undefined, cat),
    meta: { source: { kind: 'regle', id: 'au-contact' }, opposed: { aT, attackerId: foe.id, attackerName: nomDe(foe), test: attackTestOf(foe, foe.weapons[0], 'melee', { cat }), difficulty: 'intermediaire', defenderMustWin: true } },
    annulable: {},
  }, cat);
}

/** Ouvre l'étape d'Au contact de `mover` contre `foe` (`etapeDAuContact`). LDB 62 l.176 */
export function startAuContact(get: Get, set: SetFn, mover: Combatant, foe: Combatant): void {
  const step = etapeDAuContact(get, mover, foe);
  if (step) ouvrirLEtape(get, set, step, tr('fenetre.auContact'));
}

/** Ancrage de regle des effets d'Empoignade (LDB 14 l.159-161) — entree `empoignade` de `regles.json`. */
export const GRAPPLE_SOURCE = { kind: 'regle', id: 'empoignade' } as const;

/** L'étape du Test opposé de Force d'Empoignade de `actor` contre `foe` : le jet de `foe` figé à la construction
 *  (`rollGrappleForce`), que `actor` doit remporter ; `membre`, la gratuite de Tentacule qui le paie. LDB 14 l.161 ;
 *  LDB 12 l.160 ; LDB 16 l.64 ; LDB 85 l.405 */
function etapeDEmpoignade(get: Get, actor: Combatant, foe: Combatant, membre: string | undefined): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const aT = rollGrappleForce(foe, battleRng(), cat);
  const selonLaTaille = issuesSelonLaTaille(corpsQuiForce(get().battle, foe), corpsQuiForce(get().battle, actor), cat);
  return monoStep({
    id: idDansLaSequence(get, 'empoignade'), kind: 'empoignade', label: tr('fenetre.empoignade'), actor,
    ligne: { test: { characteristic: 'force', contexte: 'etat' }, valeur: effectiveChar(actor, 'force', cat), valeurEtrangere: true, surLaCible: baseTestModLines(actor, 'force', { ...GRAPPLE_TEST_CTX, contexte: 'etat' }, cat) },
    difficulty: 'intermediaire', stake: derivedStake(GRAPPLE_SOURCE, cat),
    meta: { source: GRAPPLE_SOURCE, opposed: { aT, attackerId: foe.id, attackerName: nomDe(foe), test: { characteristic: 'force' }, difficulty: 'intermediaire', defenderMustWin: true, ...(selonLaTaille ? { selonLaTaille } : {}) }, ...(membre ? { membre } : {}) },
    annulable: {},
  }, cat);
}

/** Le choix d'ouverture de `actor` qui peut briser l'Empoignade avec `foe` (`voie`) : le Test, refusé faute de son prix
 *  (`refusDuPrixDeLEmpoignade`), ou briser ; par défaut la voie, briser quand le Test est refusé. LDB 14 l.161 ; LDB 85 l.405 */
function ouvertureDEmpoignade(get: Get, actor: Combatant, foe: Combatant, membre: string | undefined, voie: 'briser' | 'tester'): BuiltCascadeStep | undefined {
  const refus = refusDuPrixDeLEmpoignade(get().scene, get().battle!, actor, foe, membre, get().catalogue);
  return choiceStep({
    id: idDansLaSequence(get, 'ouvertureDEmpoignade'), kind: 'ouvertureDEmpoignade', label: tr('fenetre.empoignade'), actorId: actor.id,
    options: (['tester', 'briser'] as const).map((key) => ({ key, label: tr(`valeur.${key}`), ...(key === 'tester' && refus ? { refus } : {}) })),
    defaultChoice: refus ? 'briser' : voie,
    stakeRule: { category: 'regles', id: GRAPPLE_SOURCE.id }, meta: { source: GRAPPLE_SOURCE, adversaire: foe.id, ...(membre ? { membre } : {}) },
    annulable: {},
  });
}

/** Ouvre le tour d'Empoigné de `actor` face à `foe` : le choix d'ouverture quand briser lui est ouvert (`voieDEmpoignade`,
 *  qui garde sa distance selon `gardeSaDistance`, hors de la prise d'un Tentacule), sinon l'étape du Test. LDB 14 l.161 ;
 *  LDB 85 l.405 ; CRB 036 l.225 */
export function startGrapple(get: Get, set: SetFn, actor: Combatant, foe: Combatant, membre?: string): void {
  const { battle, catalogue: cat } = get();
  const sorts = sortsDisponibles(actor, cat).flatMap((id) => {
    const data = resolveSpell(id, cat);
    return data && !refusDIncanter(get(), actor, data, undefined) ? [{ data }] : [];
  });
  const voie = voieDEmpoignade(actor, foe, !!refusActionDepensee(battle!), !membre && gardeSaDistance(actor, sorts, banRangedActive(battle), cat), cat);
  const step = voie ? ouvertureDEmpoignade(get, actor, foe, membre, voie) : etapeDEmpoignade(get, actor, foe, membre);
  if (step) ouvrirLEtape(get, set, step, tr('fenetre.empoignade'));
}

/** Une victoire d'Empoignade (LDB 14 l.161) : applique `win[mode]` (DONNÉE) — `liberer` se libère SOI-MÊME,
 *  `degats`/`empetrer` frappent l'adversaire — et rend ses faits, la Localisation des `degats` en tête. `dr` = DR du Test gagné (→ `ctx.issue`) ;
 *  `forceRoll` = jet de Force du VAINQUEUR (Localisation au lancer de Force, l.161). MUTE actor/foe ; ne touche NI
 *  `battle` NI `pending`, que son appelant pose. */
export function resolveGrappleWin(actor: Combatant, foe: Combatant, mode: IssueDEmpoignade, dr: number, forceRoll: number, idNeuf: FabriqueDId, cat: Catalogue = catalogueDuProcessus()): Applique {
  const faits = applyOps(mode === 'liberer' ? actor : foe, reglesDEmpoignade(cat).win[mode], { idNeuf, caster: actor, auteurId: actor.id, issue: issueDeMarge(dr), source: GRAPPLE_SOURCE, catalogue: cat });
  if (mode !== 'degats') return faits;
  const lieu = hitLocationByShape(reverseRoll(forceRoll), foe.bodyShape, cat); // LDB 14 l.163
  return [entreeDeFait(foe, { genre: 'localisation', cible: foe.id, camp: campOf(foe), valeur: lieu }, { entite: GRAPPLE_SOURCE }), ...faits];
}

/** Case ATTEIGNABLE d'où `mover`, posé là (`positionPosee`), est au contact de `target` (`auContact`) sans la recouvrir et
 *  qui coûte le moins de Mouvement (point d'arrivée d'une Charge). */
export function bestAdjacentReachable(reach: Map<string, number>, scene: Scene | null, mover: Combatant, target: Combatant, cat: Catalogue = catalogueDuProcessus()): Pt | null {
  let best: Pt | null = null;
  let bestD = Infinity;
  for (const k of reach.keys()) {
    const t = tileFromKey(k);
    const pose = { ...mover, pos: positionPosee(scene, t, cat) };
    if (!auContact(scene, pose, target, cat) || distanceAuSol(scene, pose, { ...target, pos: target.pos! }, cat) === 0) continue;
    const d = reach.get(k)!;
    if (d < bestD) {
      bestD = d;
      best = t;
    }
  }
  return best;
}

/** Cases de Mouvement LIBRE cliquables MAINTENANT (préfixe `mobileDuTour`) : Marche restante
 *  (mouvement décomposable), géométrie de la monture, règle M-A-M, filtre Brisé. Vide si Engagé
 *  (le déplacement passe par le Désengagement — LDB 15 l.45). Source unique pour l'affichage ET la
 *  validation des clics de déplacement. */
export function computeMoveReach(get: Get<JeuAvecCatalogue>): Map<string, number> {
  const { battle, scene } = get();
  if (!battle || !scene) return new Map();
  const tour = mobileDuTour(get(), battle);
  if ('refus' in tour) return new Map();
  const active = tour.mobile;
  return briseFleeFilter(scene, battle, active, casesDuMouvement(scene, battle, active, catalogueDu(get())), catalogueDu(get()));
}

/** État qui verrouille l'Action et le Mouvement (`doitFuir`) : LDB 16 l.52. Cases hors de vue de tout
 *  adversaire (`tileSeenByFoe` faux) s'il y en a, sinon celles qui ne rapprochent pas. */
function briseFleeFilter(scene: Scene, battle: BattleState, active: Combatant, reach: Map<string, number>, cat: Catalogue): Map<string, number> {
  if (!doitFuir(battle, active, cat)) return reach;
  const foes = battle.combatants.filter((c) => campOf(c) !== campOf(active) && !isOutOfAction(c, cat) && c.pos);
  if (!foes.length) return reach;
  const yeux = foes.filter((f) => apercoit(f, active, cat)).map((f) => ({ f, smoke: smokeOf(battle, f, cat) }));
  const hiddenTiles = porteeFiltree(reach, (k) => !yeux.some(({ f, smoke }) => tileSeenByFoe(scene, [f], tileFromKey(k), smoke, cat)));
  if (hiddenTiles.size) return hiddenTiles; // une cachette atteignable → s'y mettre à l'abri (RAW)
  const distNow = Math.min(...foes.map((e) => distanceEntre(echelleDe(scene), active.pos!, e.pos!)));
  return porteeFiltree(reach, (k) => {
    const t = tileFromKey(k);
    return Math.min(...foes.map((e) => distanceEntre(echelleDe(scene), t, e.pos!))) >= distNow;
  });
}

/** Où la monture Brisée de `cavalier`, qui partage son tour (`isControlledMount`), l'emporte avec le Mouvement qui lui reste : hors de vue de
 *  l'adversaire si elle le peut, sinon au plus loin de lui, Engagée ou non ; aucune case quand rien ne vaut mieux que la sienne. AA 09 l.63 */
export function caseDeLaMontureEmportee(get: Get<JeuAvecCatalogue>, cavalier: Combatant): Pt | undefined {
  const { battle, scene } = get(), cat = catalogueDu(get());
  const monture = battle && mountOf(battle, cavalier);
  if (!battle || !scene || !cavalier.pos || !monture || !isControlledMount(monture, cat) || !isActionLocked(monture, cat)) return undefined;
  const foes = battle.combatants.filter((c) => campOf(c) !== campOf(cavalier) && !isOutOfAction(c, cat) && c.pos);
  const vue = (p: Pt): boolean => foes.some((f) => apercoit(f, cavalier, cat) && tileSeenByFoe(scene, [f], p, smokeOf(battle, f, cat), cat));
  const distance = (p: Pt): number => Math.min(...foes.map((e) => distanceEntre(echelleDe(scene), p, e.pos!)));
  if (!foes.length || !vue(cavalier.pos)) return undefined;
  const cases = [...briseFleeFilter(scene, battle, cavalier, casesDuMouvement(scene, battle, cavalier, cat), cat).keys()].map(tileFromKey);
  const loin = cases.reduce<Pt | undefined>((m, p) => (m && distance(m) >= distance(p) ? m : p), undefined);
  return loin && (distance(loin) > distance(cavalier.pos) || !vue(loin)) ? loin : undefined;
}

/** Zone NOMINALE de Course (LDB 15 l.41) : le budget `budgetDeCourse` depuis la case courante — affichée dans une autre couleur ; un clic dedans demande le Test de
 *  la fiche `course`, le déplacement réel dépendant du jet. Verdict : `refusDeCourse`. */
export function computeRunReach(get: Get<JeuAvecCatalogue>): Map<string, number> {
  const { battle, scene } = get();
  if (!battle || !scene || battle.over) return new Map();
  // Mode-CASE (#198, résidus) : Pousser/Téléportation/pose de zone posent LEUR PROPRE ensemble dans
  // `battle.reachable` (déjà priorisé par `displayedReach` ci-dessous) — la zone de Course NOMINALE
  // (Marche+Course normales) n'a pas de sens pendant ces modes et ne doit pas s'y superposer (sinon la
  // grille 'course', qui porte `data-tile`, ratisse toute la carte au lieu du seul ensemble du mode).
  if (battle.reachable.size > 0) return new Map();
  const active = activeCombatant(battle);
  if (!active || !controlsCombatant(get(), active) || !active.pos) return new Map();
  if (refusDeCourse(scene, battle, active, catalogueDu(get()))) return new Map();
  const geom = mountOf(battle, active) ?? active;
  const reach = moveReachFor(geom, scene, active.pos, budgetDeCourse(battle, active, echelleDe(scene), catalogueDu(get())), moveEnv(scene, battle, geom, catalogueDu(get())), catalogueDu(get()));
  return briseFleeFilter(scene, battle, active, reach, catalogueDu(get()));
}

/** Les sauts ouverts à `c` depuis sa case, chacun jugé (`sautsDuTour`) puis tenu à la fuite qu'un État lui impose
 *  (`briseFleeFilter`) et à la cible que son tour lui impose (`eloigneDeSaCibleImposee`). SOURCE UNIQUE de la zone du joueur, de
 *  son clic (`sautVersLaCase`) et de l'IA (`buildAiInput`). LDB 15 l.76 ; CRB 032 l.39 ; LDB 16 l.52 ; LDB 21 l.33 */
export function sautsOuverts(get: Get<JeuAvecCatalogue>, c: Combatant): SautDuTour[] {
  const { battle, scene } = get();
  const cat = catalogueDu(get());
  if (!battle || !scene || refusDeSaut(scene, battle, c, cat)) return [];
  const ouverts = sautsDuTour(scene, battle, c, cat).filter((s) => !s.refus && !eloigneDeSaCibleImposee(get, c, s.arrivee));
  const cle = ({ arrivee: a }: SautDuTour) => tileKey(a.x, a.y, a.z ?? 0);
  const permises = briseFleeFilter(scene, battle, c, new Map(ouverts.map((s) => [cle(s), s.cases])), cat);
  return ouverts.filter((s) => permises.has(cle(s)));
}

/** La zone de saut de l'actif que ce siège mène : la case d'arrivée de chaque saut ouvert (`sautsOuverts`) → ses cases. */
export function computeLeapReach(get: Get<JeuAvecCatalogue>): Map<string, number> {
  const { battle } = get();
  const active = battle && !battle.over && battle.action === null ? activeCombatant(battle) : undefined;
  if (!active || !controlsCombatant(get(), active)) return new Map();
  return new Map(sautsOuverts(get, active).map(({ arrivee: a, cases }) => [tileKey(a.x, a.y, a.z ?? 0), cases]));
}

/** Le saut ouvert de l'actif `c` vers la case `pt`, ou la raison qui le refuse. */
export function sautVersLaCase(get: Get<JeuAvecCatalogue>, c: Combatant, pt: Pt): { saut: SautDuTour } | { refus: RaisonDuRefus } {
  const { battle, scene } = get();
  const cat = catalogueDu(get());
  const memeCase = ({ arrivee: a }: SautDuTour) => a.x === pt.x && a.y === pt.y && (a.z ?? 0) === (pt.z ?? 0);
  const ouvert = sautsOuverts(get, c).find(memeCase);
  if (ouvert) return { saut: ouvert };
  const saut = battle ? sautsDuTour(scene, battle, c, cat).find(memeCase) : undefined;
  if (!saut) return { refus: { motif: 'aucunSautVersLaCase' } };
  const cible = eloigneDeSaCibleImposee(get, c, pt) ? cibleImposee(get(), c, cat) : null;
  return { refus: saut.refus ?? (cible ? refusHorsDeLaCibleImposee(c, cible, 'frenesieDoitCharger', cat) : { motif: 'caseHorsDAtteinte' }) };
}

/** Budget NOMINAL de la zone de Course depuis la case courante, avant DR : le Mouvement restant et la réserve qu'une Course
 *  gratuite verserait (`reserveDeCourse`), sinon le budget du Tour de Course (`budgetDuTourDeCourse`) moins le parcouru.
 *  LDB 15 l.41 ; CRB 036 l.239. SOURCE UNIQUE de la zone du joueur (`computeRunReach`) et
 *  de la décision de l'IA (`aiApproachPlan`). */
export function budgetDeCourse(battle: BattleState, active: Combatant, echelle: Echelle, cat: Catalogue = catalogueDuProcessus()): number {
  if (courseGratuite(active, cat)) return movementRemaining({ ...battle, reserveDeMouvement: reserveDeCourse(battle, active, 0, echelle, cat) }, active, echelle, cat);
  return resteDuBudget(battle, budgetDuTourDeCourse(battle, active, 0, echelle, cat), echelle);
}

/** Budget d'une CHARGE (LDB 15 l.35-37) : la portée de Course du Mouvement du Tour (`chargeReach`). SOURCE UNIQUE de la
 *  zone du joueur (`computeChargeReach`) et de la décision de l'IA (`aiApproachPlan`). */
export function budgetDeCharge(battle: BattleState, active: Combatant, echelle: Echelle, cat: Catalogue = catalogueDuProcessus()): number {
  return chargeReach(mouvementDeMarche(battle, active, cat), runMultiplier((mountOf(battle, active) ?? active).traits, cat), echelle);
}

/** Zone d'arrivée d'une CHARGE (LDB 15 l.35-37) : les cases atteignables avec le budget `chargeReach`
 *  (`engine/movement`). Verdict : `refusDeCharge`, celui de la case `charge-possible`. Vide quand la Charge
 *  n'est pas offerte. */
export function computeChargeReach(get: Get<JeuAvecCatalogue>): Map<string, number> {
  const { battle, scene } = get();
  if (!battle || !scene || battle.over) return new Map();
  const active = activeCombatant(battle);
  if (!active || !controlsCombatant(get(), active) || !active.pos) return new Map();
  if (refusDeCharge(scene, battle, active, catalogueDu(get()))) return new Map();
  const geom = mountOf(battle, active) ?? active;
  return moveReachFor(geom, scene, active.pos, budgetDeCharge(battle, active, echelleDe(scene), catalogueDu(get())), moveEnv(scene, battle, geom, catalogueDu(get())), catalogueDu(get()));
}

/** Cases cliquables affichées/validées : budget SPÉCIAL stocké (Course, post-Désengagement)
 *  prioritaire, sinon Marche restante dérivée. */
export function displayedReach(get: Get<JeuAvecCatalogue>): Map<string, number> {
  const battle = get().battle;
  if (!battle) return new Map();
  return battle.reachable.size > 0 ? battle.reachable : computeMoveReach(get);
}

/**
 * L'ALLURE de l'approche de l'IA (LDB 15 l.35-41), sa DÉCISION seule : la Marche si elle amène au contact ; sinon une
 * CHARGE dans la zone du joueur (`budgets.charge`) qui y amène ; sinon une COURSE dans sa zone nominale
 * (`budgets.course`), dont l'étape se joue au geste (`ouvrirLaCourse`), plus loin que la Marche. Un budget `null` :
 * l'allure que la porte du joueur refuse (`budgetsDAllure`). `auContact` : le plan finit au contact de sa cible. Pure.
 */
export function aiApproachPlan(
  input: EnemyTurnInput,
  action: EnemyAction,
  budgets: { charge: number | null; course: number | null }, cat: Catalogue = catalogueDuProcessus(),
): { plan: EnemyAction; allure: AllureDeLIA; auContact: boolean } {
  const enemy = input.enemy;
  const adversaires = adversairesDe(input);
  const atContact = (a: EnemyAction): boolean =>
    a.kind === 'deplacement' && distanceDeContact(input.scene, { ...enemy, pos: positionPosee(input.scene, a.to) }, adversaires.find((h) => h.id === a.thenTargetId) ?? adversaires[0], cat) <= meleeReachTiles(enemy.weapons, echelleDe(input.scene));
  const none = { plan: action, allure: 'marche' as const, auContact: atContact(action) };
  if (action.kind !== 'deplacement' || input.movement <= 0) return none;
  if (!enemy.weapons.some((w) => w.type === 'melee')) return none;
  if (none.auContact) return none; // la Marche suffit déjà
  // Les deux ré-énumérations ci-dessous rejouent l'approche à un budget de mouvement SUPÉRIEUR sur la
  // MÊME géométrie : elles partagent les mémos de la décision, Ligne de Vue, distances à fermer et Blessures espérées (posés par
  // `buildAiInput` ; un appel PUR sans mémo en reçoit ici) — une case ou une cible n'est évaluée qu'une fois.
  const inp: EnemyTurnInput = { ...input, losMemo: input.losMemo ?? makeLosMemo(input.scene, input.smoke ?? [], cat), memoDeLaDecision: input.memoDeLaDecision ?? nouveauMemoDeLaDecision() };
  const charge = budgets.charge != null && budgets.charge > input.movement ? chooseEnemyAction({ ...inp, movement: budgets.charge }) : null;
  if (charge?.kind === 'deplacement' && atContact(charge)) return { plan: charge, allure: 'charge', auContact: true };
  const run = budgets.course != null && budgets.course > input.movement ? chooseEnemyAction({ ...inp, movement: budgets.course }) : action;
  if (run.kind === 'deplacement' && tileKey(run.to.x, run.to.y, run.to.z ?? 0) !== tileKey(action.to.x, action.to.y, action.to.z ?? 0))
    return { plan: run, allure: 'course', auContact: atContact(run) };
  // La Course ne porte pas plus loin que le plan de Marche : marcher normalement (pas d'Action gâchée).
  return none;
}

/** Les sources de PEUR actives dont `dest` RAPPROCHE l'acteur (LDB 21 l.27) — aucune s'il est immunisé à la
 *  Psychologie. « Sous l'emprise » : `sousPeur`. Pure. */
export function fearedSourcesTowards(get: Get, battle: BattleState, active: Combatant, dest: Pt) {
  const { pos } = active;
  if (!pos || isPsychImmune(active, undefined, get().catalogue)) return [];
  const { scene, campaignNarratif, catalogue: cat } = get();
  return peursDe(battle, active, cat).flatMap((p) => {
    if (p.sourceId === undefined) return [];
    const src = sourcePsyAuCombat(battle, p.sourceId, cat);
    const ancre = src.ancre;
    if (!ancre?.pos || isOutOfAction(ancre, cat) || distanceEntre(echelleDe(scene), dest, ancre.pos) >= distanceEntre(echelleDe(scene), pos, ancre.pos)) return [];
    if (src.genre === 'objet' && (!scene || !sourcesPsyEnVue(battle, scene, active, (c) => c.id === ancre.id, objetDuNarratif(campaignNarratif, cat), cat)
      .some((enVue) => idDeSource(enVue) === src.id))) return [];
    return [src];
  });
}

/** Le geste de `active` vers `dest` est-il retenu par sa Peur : refusé au `battle.fearGate` raté, ou différé derrière
 *  l'étape `etapeDApproche`, qui rejoue `intent` sur une réussite ? Lu par le clic-sol, la Charge et le
 *  déplacement-attaque. LDB 21 l.27 */
export function retenuParLaPeur(
  get: Get, set: SetFn, active: Combatant, dest: Pt,
  intent: { kind: 'tile'; pt: Pt; intentionId?: IdDIntention } | { kind: 'entity'; id: string; intentionId?: IdDIntention },
): boolean {
  const battle = get().battle;
  if (!battle || battle.fearGate === 'passed') return false;
  const craintes = fearedSourcesTowards(get, battle, active, dest);
  const [feared] = craintes;
  if (!feared) return false;
  if (battle.fearGate === 'failed') return refuserGeste(get, set, { motif: 'fearNoApproach', qui: nomDe(active), source: feared.nom });
  const { scene, campaignNarratif, catalogue: cat } = get();
  const test = testDeRegle('calme-d-approche', 'se-rapprocher', cat);
  const geste = intent.kind === 'tile' ? { x: intent.pt.x, y: intent.pt.y, ...(intent.pt.z != null ? { z: intent.pt.z } : {}) } : { adversaire: intent.id };
  const sources = scene ? sourcesPsyEnVue(battle, scene, active, (c) => !isOutOfAction(c, cat), objetDuNarratif(campaignNarratif, cat), cat) : [];
  const step = monoStep({
    id: idDansLaSequence(get, APPROCHE_KIND), kind: APPROCHE_KIND, label: tr('fenetre.approche'), actor: active,
    ligne: { test: { ...test, contexte: 'psych', psych: PSY.peur, psychGroups: groupesDesSources({ battle, sources }, craintes.map((s) => s.id), cat) } }, difficulty: test.difficulty,
    contexte: 'psych', // ADE II 09 l.33
    stake: stakeRef('flux', 'approche-test', undefined, cat),
    meta: { source: { kind: 'psychologie', id: PSY.peur }, sourcePsy: feared.id, ...geste, ...(intent.intentionId ? { intentionId: intent.intentionId } : {}) },
    annulable: {},
  }, cat);
  set({ battle: { ...battle, preview: null } });
  if (step) ouvrirLEtape(get, set, step, tr('fenetre.approche'));
  return true;
}

export type AttackPlan =
  | { kind: 'attaque' }
  | { kind: 'charge'; dest: Pt; path: Pt[]; adv: 0 | 1 }
  | { kind: 'deplacementEtAttaque'; dest: Pt; path: Pt[]; cost: number }
  | { kind: 'bloque'; reason: RaisonDuRefus };

/** Ce qu'un clic sur CET ennemi ferait : attaque directe (Allonge / tir), Charge implicite
 *  (non Engagé + Mouvement intact + mêlée, portée de Course — LDB 15 l.35-37), ou
 *  rejoindre-et-attaquer dans la Marche restante (pas une Charge → pas de bonus). Pure-store. */
export function attackPlan(get: Get<JeuAvecCatalogue>, active: Combatant, target: Combatant, opts?: { reach?: number; forceMelee?: boolean; weaponUid?: string }): AttackPlan {
  const battle = get().battle!, cat = catalogueDu(get());
  const scene = get().scene!;
  // Géométrie de COMBAT (LDB 14) : un cavalier mesure reach/adjacence depuis l'empreinte de sa MONTURE
  // (le couple partage position+empreinte, souvent 2×2) ; idem si la CIBLE est montée. Un chef de pièce
  // de MÊLÉE servie (bélier, #210) mesure depuis l'empreinte de la COQUE — `combatGeomOf` (SOURCE UNIQUE).
  const geom = combatGeomOf(battle, active);
  const tgtGeom = combatGeomOf(battle, target);
  // `opts` (attaque CHOISIE : arme tenue vs attaque naturelle gratuite) : `reach` impose l'Allonge (gratuites
  // de mêlée = 1, géométrie PERSONNELLE — soi, ou le corps qui le porte — jamais la coque d'une pièce que cette attaque
  // naturelle ne concerne pas) ; sans `reach`, chaque arme de mêlée TENUE est évaluée avec SA PROPRE
  // géométrie (`meleeWeaponInRange`, #BUG-A) — une arme personnelle n'hérite jamais de l'allonge de la
  // coque servie, et réciproquement la pièce (bélier) reste disponible même chef loin. `forceMelee` ignore
  // la branche distance même avec une arme à distance tenue.
  const inMeleeRange = opts?.reach != null
    ? distanceDeContact(get().scene, corpsQuiPorte(battle.combatants, active), tgtGeom, cat) <= opts.reach
    : !!meleeWeaponInRange(get().scene, battle, active, target);
  if (inMeleeRange) return { kind: 'attaque' };
  // L'arme du SET ACTIF décide : quand l'option ÉPINGLE une arme (`weaponUid` → pièce de poste servie, canon
  // OU bélier), on tranche par SON type ; sinon repli sur l'arme par défaut du set (`assertAttackWeapon` sur
  // TOUTES les armes tenues — poste inclus). Ne PAS passer par `personalWeaponsOf` ici : un chef qui ne porte
  // QUE la pièce servie (bélier, #210) n'a aucune arme personnelle et ferait échouer l'invariant mains-nues.
  // `assertAttackWeapon(active.weapons)` seul masquait le canon d'un poste RANGED (arme d'équipe, MDG 12) : le
  // tir joueur retombait sur une arme perso de mêlée et refusait « hors de portée » (#BUG-A). Gate PRÉ-clic
  // (parité sort) : sans Ligne de Vue (LDB 13 l.114) ou au-delà de la bande Extrême (Portée ×3), refuser AVANT
  // la modale — sinon « Lancer » fabrique un raté garanti qui consomme l'Action. Les gates de la résolution
  // restent (défense en profondeur). Le gate de RESSOURCE (Recharge/munition) est porté par `firedAttackBlock`
  // (concern orthogonal), rejoué par le clic ET le survol sur ce `{kind:'attack'}`.
  const decisive = (opts?.weaponUid ? active.weapons.find((w) => w.uid === opts.weaponUid) : undefined)
    ?? assertAttackWeapon(active.weapons, false, cat);
  if (!opts?.forceMelee && decisive.type === 'distance') {
    const refus = refusDeLApercu(previewAttack(get, active, target, undefined, { weaponUid: opts?.weaponUid }));
    return refus ? { kind: 'bloque', reason: refus } : { kind: 'attaque' };
  }
  // Mêlée hors d'Allonge :
  // Une STRUCTURE (ADE II 8) est inanimée : pas de Charge ni d'approche-puis-frappe implicite (la
  // frapper est une ACTION délibérée, sans +1 Avantage ni `fromCharge` qui bloquerait « Renoncer »).
  // On refuse → le joueur s'approche par un clic-sol normal (undoable), puis frappe une fois au contact.
  if (isInanimate(target)) return { kind: 'bloque', reason: { motif: 'approcheToiPourFrapper' } };
  if (adversairesEngages({ active, battle }, cat).length) return { kind: 'bloque', reason: { motif: 'desengageAvantDeRejoindre' } };
  const env = moveEnv(scene, battle, geom, cat);
  if (!refusMouvementEntame(battle) && !refusRampe(active, cat)) {
    // Charge (LDB 15 l.35-37) : manœuvre PLEINE, portée `budgetDeCharge`, arrivée adjacente la moins chère.
    const echelle = echelleDe(scene);
    const budget = budgetDeCharge(battle, active, echelle, cat);
    const reach = moveReachFor(geom, scene, active.pos!, budget, env, cat);
    const dest = bestAdjacentReachable(reach, scene, geom, tgtGeom, cat);
    if (!dest) return { kind: 'bloque', reason: { motif: 'chargeHorsPortee' } };
    return { kind: 'charge', dest, path: pathTo(scene, active.pos!, dest, env, cat) ?? [], adv: chargeAdvantage(mouvementDeMarche(battle, active, get().catalogue), distanceAuSol(scene, { ...geom, pos: active.pos! }, { ...target, pos: target.pos! }, cat), budget, echelle) };
  }
  // Mouvement entamé (ou À Terre) : rejoindre dans la Marche restante.
  const reach = displayedReach(get);
  const dest = bestAdjacentReachable(reach, scene, geom, tgtGeom, cat);
  if (!dest) return { kind: 'bloque', reason: { motif: 'meleeOutOfRange' } };
  return { kind: 'deplacementEtAttaque', dest, path: pathTo(scene, active.pos!, dest, env, cat) ?? [], cost: reach.get(tileKey(dest.x, dest.y, dest.z))! };
}

/** Mort d'un combattant sous un coup : pour un héros à Destin, suspend (pendingFateSave) au lieu de mourir
 *  (LDB 17 l.29) ; sinon finalise la mort. `avantLeCoup` = le porteur tel qu'avant le coup létal, pris avant
 *  ses Blessures et ses Critiques (`instantaneAvantLeCoup`), que « Comment ça a pu rater ? » restaure (LDB 17 l.32).
 *  `foe` : l'auteur du coup direct, d'où se lisent les Cibles d'une Animosité si le Destin est dépensé
 *  (`ciblesDAnimositeAcquise`, ADE II 09 l.15) ; absent pour la mort lente. Le fait de la mort est émis dans `a`. */
export function finalizeHeroDeath(get: Get, set: SetFn, hero: Combatant, avantLeCoup: Combatant, a: Applique, foe?: Combatant): void {
  const cause = { genre: 'coup', ...(foe ? { assaillantId: foe.id } : {}) } as const;
  if ((hero.fate ?? 0) > 0) {
    ouvrirLaFenetreDuDestin(get, set, { heroId: hero.id, source: 'hit', avantLeCoup, cause });
  } else {
    constaterDeces(hero, cause, foe?.id ?? null, a, get().catalogue);
  }
}

/** La tête de la file du Destin tranchée : la fenêtre suivante prend le slot, seule couture où la file avance. */
export function avancerLaFileDuDestin(get: Get, set: SetFn): void {
  const [suivante, ...reste] = get().fateSaveQueue;
  set({ pendingFateSave: suivante ?? null, fateSaveQueue: reste });
}

/** Le porteur tel qu'avant le coup : copie profonde, prise avant toute écriture du coup sur lui (Blessures, Critiques,
 *  séquelles, États). LDB 17 l.32 */
export function instantaneAvantLeCoup(porteur: Combatant): Combatant {
  return structuredClone(porteur);
}

/** `onKill` sur `auteurId` s'il est debout et adversaire de `c`, qui note la victime (`misHorsDeCombat`), ses lignes
 *  sous l'auteur en tête de `parActeur`. LDB 85 l.17 ; #5347 */
function crediterLAuteur(get: Get, set: SetFn, c: Combatant, auteurId: string | null | undefined, parActeur: { actorId: string; lines: EntreeDuJournal[] }[]): void {
  const auteur = auteurId ? porteurParId(get(), auteurId) : undefined;
  if (!auteur || isOutOfAction(auteur, get().catalogue) || !effectivelyHostile(auteur, c)) return;
  auteur.misHorsDeCombat = [...(auteur.misHorsDeCombat ?? []), c.id];
  const deLAuteur: EntreeDuJournal[] = [];
  emitCombatEvent('onKill', { get, set, battle: get().battle, self: auteur, sink: (entree) => deLAuteur.push(entree), triggerCtx: { victim: c } });
  parActeur.unshift({ actorId: auteur.id, lines: deLAuteur });
}

/** Ce que la mort de `c` fait à l'autre bout d'un lien de vie, son Test déclenché par `onDeath` joué : ses bêtes reçoivent
 *  `onMortDuMaitre` ; celles qui ne sont que de lui (`estLieeAuMaitre`) sans survivre à sa mort (`partageLaVie`) quittent la
 *  rencontre et disparaissent, où qu'elles soient ; puis chaque survivant lié (`partageLaVie`) reçoit son Trauma, sauf d'une
 *  mort par maladie (`deces`), et une bête qui garde un Point de Destin choisit de vivre en esprit de la nature. Rend les
 *  entrées par acteur. ADE3 70 l.49 ; VDM 13 l.374 */
function eprouverLeLien(get: Get, set: SetFn, c: Combatant): { actorId: string; lines: EntreeDuJournal[] }[] {
  const cat = get().catalogue;
  const estUneBete = !!possessionEnJeu(get(), c.id);
  const parActeur: { actorId: string; lines: EntreeDuJournal[] }[] = [];
  if (!estUneBete) {
    emitCombatEvent('onMortDuMaitre', {
      get, set, battle: get().battle, audience: autresDuLien(get(), c), 
      sink: (entree, bete) => parActeur.push({ actorId: bete?.id ?? c.id, lines: [entree] }),
    });
    for (const { uid } of get().possessions.filter((p) => p.ownerId === c.id && !p.destroyed && p.nature === 'bete' && !p.corps?.dead && estLieeAuMaitre(p, cat) && !partageLaVie(p, cat))) {
      const engagee = inBattleId(get().battle, uid);
      if (engagee?.dead) continue;
      const lines: Applique = [];
      if (engagee) sortirDeLaRencontre(engagee, 'finDInvocation', null, lines, cat);
      lines.push(...detruireLaPossession(get, set, uid, { libelle: tr('cf.mortDuProprietaire', { name: nomDe(c) }) }));
      parActeur.push({ actorId: uid, lines });
    }
  }
  for (const survivant of autresDuLien(get(), c, (p) => partageLaVie(p, cat))) {
    if (c.deces?.genre !== 'maladie') ouvrirLeTrauma(set, survivant, cat, estUneBete ? undefined : PSY.phobie);
    if (!estUneBete && valeurDeLaReserve(survivant, 'fate') > 0) pushStep(set, (i) => choiceStep({
      id: `destinDeLaSurvivante-${survivant.id}-${i}`,
      kind: 'destinDeLaSurvivante', actorId: survivant.id, icon: 'mecanique/psychologie',
      label: tr('step.destinDeLaSurvivante', { name: nomDe(survivant) }),
      options: [{ key: 'esprit', label: tr('opt.espritDeLaNature') }, { key: 'rester', label: tr('opt.resterEnBete') }],
      defaultChoice: 'rester',
    }), revealPurpose('sequence', false));
  }
  return parActeur;
}

/** Émet le déclencheur `onSlain` UNE seule fois pour un combattant mis HORS DE COMBAT — effets de DONNÉE
 *  « à la mise hors de combat » (Démoniaque banni, LDB 85 l.98) — et `onKill` sur son auteur (`misHorsDeCombatPar`,
 *  `crediterLAuteur`). Atteignable par plusieurs chemins de bascule → garde d'unicité `slainNotified`, réarmée quand le
 *  combattant revient en action. Émet aussi `onDeath` UNE fois au passage à la mort (garde `mortNotifiee`), et `onKill`
 *  sur celui qui tue (`deces`) quand ce n'est pas l'auteur de la mise hors de combat : l'achèvement d'un Inconscient
 *  (LDB 85 l.17) ; un homme venu d'un poste le quitte (`perdreUnHomme`) ; l'autre bout de son lien est éprouvé (`eprouverLeLien`). Rend les entrées de journal par acteur : celles
 *  d'`onKill` sous l'auteur, celles du lien sous l'éprouvé, les autres sous `c`. #5347 */
function notifySlain(get: Get, set: SetFn, c: Combatant): { actorId: string; lines: EntreeDuJournal[] }[] {
  const lines: EntreeDuJournal[] = [];
  const sink = (entree: EntreeDuJournal) => lines.push(entree);
  const parActeur = [{ actorId: c.id, lines }];
  if (!isOutOfAction(c, get().catalogue)) delete c.slainNotified;
  else if (!c.slainNotified) {
    c.slainNotified = true;
    releaseSeatsOfDowned(get, set); // un corps mis hors d'action ne tient plus sa chaise
    crediterLAuteur(get, set, c, c.misHorsDeCombatPar, parActeur);
    emitCombatEvent('onSlain', { get, set, battle: get().battle, self: c, sink });
  }
  if (c.dead && !c.mortNotifiee) {
    c.mortNotifiee = true;
    const tueur = c.deces ? auteurDeLaCause(c.deces) : null;
    if (tueur !== c.misHorsDeCombatPar) crediterLAuteur(get, set, c, tueur, parActeur);
    emitCombatEvent('onDeath', { get, set, battle: get().battle, self: c, sink });
    if (c.summon?.poste) lines.push(...perdreUnHomme(get, set, c.summon.poste.bien, c.summon.poste.id));
    parActeur.push(...eprouverLeLien(get, set, c));
  }
  return parActeur;
}

/** Le BALAYAGE UNIQUE des mises hors de combat et des morts (#5347) : `notifySlain` sur chaque acteur en jeu
 *  (`acteursEnJeu`), sur chaque héros placé hors de la rencontre (`herosPlaces`) et sur chaque bête suivie (`betesSuivies`, #6143, #7465), sauf le héros dont le Destin est en suspens (`destinEnAttente`, `avantLeCoupEnSuspens`, LDB 17 l.29), ses lignes au
 *  journal. Appelé par `checkBattleOver`, qui suit chaque résolution de combat, et à la fin de chaque verbe de premier
 *  niveau (`partie.ts`, `appeler`), hors bataille compris (#3984), et en tête de `fermerLaSerieSubie`, dont la sortie
 *  de rencontre retire l'assaillant d'`acteursEnJeu` et efface `misHorsDeCombatPar` dans le même geste. L'invité n'a pas l'autorité du jeu. */
export function constaterLesMisesHorsDeCombat(get: Get, set: SetFn): void {
  if (get().net.mode === 'invite') return;
  let touche = false;
  const porteurs = new Map([...betesSuivies(get()), ...herosPlaces(get()), ...acteursEnJeu(get())].map((c) => [c.id, c]));
  for (const c of porteurs.values()) {
    if (destinEnAttente(get(), c.id) || avantLeCoupEnSuspens(get(), c.id)) continue;
    // CRB 042 l.55. Le d10 et le Destin de la fin de Round ont leur propre reprise.
    if ((c.fate ?? 0) > 0 && hemorragieImmediate(c, get().catalogue)) {
      if (!get().pendingFateSave && !get().pendingCascade?.repriseDuRound) {
        ouvrirLaFenetreDuDestin(get, set, { heroId: c.id, source: 'immediate', cause: { genre: 'hemorragie' } });
      }
      continue;
    }
    const gardes = [c.slainNotified, c.mortNotifiee];
    for (const { actorId, lines } of notifySlain(get, set, c)) if (lines.length) journaliser(get, set, lines, 'mort', { actorId });
    touche ||= gardes[0] !== c.slainNotified || gardes[1] !== c.mortNotifiee;
  }
  if (touche) set(touchActors(get()));
}

/** Tables d'étape des Blessures critiques du LDB (une par table de rattachement — les six Localisations
 *  s'y projettent par `critTableKeyFor`). Les fourchettes et les ids STABLES viennent de la DONNÉE
 *  (`criticals.json`, lue par `critTableRows`, famille mémoïsée sur les datasets du seam) ; la ligne
 *  d'affichage est le libellé de l'entrée atteinte. */
export const CRIT_TABLE_IDS: Record<CritTableKey, string> = {
  tete: 'criticals-tete', bras: 'criticals-bras', corps: 'criticals-corps', jambe: 'criticals-jambe',
};
/** LDB 18 l.53 ; CRB 038 l.45-53 ; AA 07 l.36 ; #974 */
function tableDeSeverite(jeu: JeuDeCritique, key: CritTableKey, cat: Catalogue): string {
  return jeu === 'ldb' ? CRIT_TABLE_IDS[key] : critiqueDoc(jeu, key, cat).id;
}

export function critSeverityInSeam(twice: boolean | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return jeuDeCritique(twice, cat) !== 'aa';
}

/** LDB 18 l.17+53 ; LDB 41 l.170 ; CRB 038 l.45-53 */
export function critSeverityDecl(
  target: Combatant, location: HitLocation, overkill: number, twice: boolean | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), severite = 0,
): CascadeTableDecl {
  const jeu = jeuDeCritique(twice, cat);
  if (jeu === 'aa') {
    throw new Error(`critSeverityDecl : tables de cœur déclarées sous la variante « combat-aa-blessures » — la sévérité y est résolue sur les tables AA (#974).`);
  }
  return {
    tableId: tableDeSeverite(jeu, critTableKeyFor(location), cat),
    mod: severiteDuPorteur(jeu, target, overkill, cat) + severite, clamp: 'minimum',
  };
}

/** L'étape de sévérité `etape` d'une Blessure critique que `choisit` inflige : doublée par la porte de garde sous
 *  `garde` (`gardeDuCritique`), imposée au plus bas sous `auPlusBas`, son second jet inversé du premier sous
 *  `inversible`. LDB 41 l.170 ; AA 13 l.57 ; CRB 086 l.304 ; ADE II 04 l.248 */
function etapeDeSeverite(get: Get, etape: TableSpec, choisit: string, garde: DeviationCtx['critTwice']): BuiltCascadeStep | undefined {
  return garde ? gardeDeDeuxJets(get, etape, choisit, { impose: garde === 'auPlusBas' ? plusBas : undefined, inverse: garde === 'inversible' }) : tableStep(etape);
}

/**
 * SEAM du d100 de SÉVÉRITÉ d'une Blessure critique tirée hors de toute fenêtre (#942 L4) : le dé passe par la porte
 * (`etapeDeSeverite`), le jet gardé d'une sévérité doublée étant celui que la porte retient d'office ; puis le moteur
 * (`resolveCritique`) résout la ligne sur CE dé naturel. Rend le Critique ET la déclaration résolue.
 *
 * `forcedNatural` = dé POSÉ (mode table) : aucun dé consommé, aucune garde (`gardeDeDeuxJets`). `garde` garde aussi
 * la bifurcation AA exacte (`critSeverityInSeam`). Le `modeDeTouche` ou l'`entree` de `ctx` désigne la rangée, sans dé.
 * LDB 41 l.170 ; AA 13 l.57 ; CRB 086 l.304 ; CRB 021 l.191 ; AA 10 l.397
 */
export function resolveCritSeverity(
  target: Combatant, location: HitLocation, overkill: number, garde: DeviationCtx['critTwice'], forcedNatural: number | undefined,
  ctx: TableStepCtx & { choisit?: string; modeDeTouche?: ModeDeTouche; severite?: number; entree?: string },
): { crit: CriticalResolved; table?: CascadeTableDone } {
  const cat = catalogueDu(ctx.get());
  const { modeDeTouche, severite, entree } = ctx;
  if (modeDeTouche || entree || !critSeverityInSeam(!!garde, cat)) {
    const jeu = entree ? garanti(findCritEntrySuffered(entree, cat), entree, 'Blessure critique nommée').jeu : jeuDeCritique(!!garde, cat);
    return { crit: resolveCritique(jeu, target, location, battleRng(), { overkill, severite, modeDeTouche, entree }, cat) };
  }
  const decl: CascadeTableDecl = { ...critSeverityDecl(target, location, overkill, !!garde, cat, ctx.severite), forcedRoll: forcedNatural };
  const etape = garde && etapeDeSeverite(ctx.get, {
    id: `severite-${target.id}-${location}`, kind: 'deviation', actorId: target.id, label: tr('step.blessureCritique'), table: decl,
    stake: combatStakeRef('critique-severite', undefined, cat),
  }, ctx.choisit ?? target.id, garde);
  const gardee = etape?.deuxJets?.jets[Number(etape.chosen ?? etape.defaultChoice)];
  const rolled = gardee && 'lines' in gardee ? gardee : rollTableStep(decl, battleRng(), ctx);
  const crit = resolveCritique(jeuDeCritique(!!garde, cat), target, location, battleRng(), { overkill, severite: ctx.severite, forcedRoll: rolled.roll }, cat);
  return { crit, table: { ...decl, forcedRoll: rolled.roll, result: rolled } };
}

/** Issue d'une Blessure critique appliquée : `letale` (le caller finalise via `finalizeHeroDeath`),
 *  `subie`, `reportee` — sa file s'ouvre à la porte, et joue son après (`critiqueDeNavire.ts`) —, ou `aucune` —
 *  personne n'encaisse de Blessure critique (EDOC 07 l.334 ; #4202). */
export type IssueDuCritique = 'letale' | 'subie' | 'reportee' | 'aucune';

/** Les faits des Blessures critiques que la reprise d'une fenêtre de Déviation applique sous la révélation déjà montrée
 *  (`suppressReveal`), recueillis le temps de cette reprise (`recueillirLaReprise`), PAR RANG du Critique dans le plan
 *  du coup ; `rang` : celui que `appliquerLesCritiques` applique. `null` hors d'une reprise. */
let faitsDeLaReprise: { rang: number; parRang: FaitApplique[][] } | null = null;

/** Joue la reprise `reprise` d'une fenêtre de Déviation et rend les faits des Blessures critiques qu'elle applique, par
 *  rang du Critique dans le plan : l'applier `deviation` pose ceux du rang k sur l'étape de la fenêtre k. Ré-entrante :
 *  le collecteur d'une reprise englobante est rendu à la sortie. */
function recueillirLaReprise(reprise: () => void): FaitApplique[][] {
  const avant = faitsDeLaReprise;
  const recueillis = { rang: 0, parRang: [] as FaitApplique[][] };
  faitsDeLaReprise = recueillis;
  try {
    reprise();
  } finally {
    faitsDeLaReprise = avant;
  }
  return recueillis.parRang;
}

/** Pose `faits` au rang courant de la reprise en cours (`recueillirLaReprise`) ; hors d'une reprise, rien. */
function versLaReprise(faits: readonly FaitApplique[]): void {
  if (faitsDeLaReprise) (faitsDeLaReprise.parRang[faitsDeLaReprise.rang] ??= []).push(...faits);
}

/** Les ops de la Blessure critique `crit` sur `cible`, ses Blessures réduites de celles que l'armure portée à sa
 *  Localisation retranche (`blessuresDeCritiqueEnMoins`). LDB 18 ; ADE3 27 l.34 */
function opsDuCritique(cible: Combatant, crit: CriticalResolved, cat: Catalogue): GameOp[] {
  const moins = blessuresDeCritiqueEnMoins(cible, crit.critique.localisation, cat);
  return moins ? crit.ops.map((o) => (o.op === 'wounds' ? { ...o, extraAP: (o.extraAP ?? 0) + moins } : o)) : crit.ops;
}

/** CRB 038 l.72. Même sans Test ni seconde Blessure, les pertes de la colonne Wounds
 *  viennent après les autres effets, dans leur ordre. La prévision s'arrête au premier dé
 *  de cet ordre. Sous les autres tables, conserver les ops telles quelles. */
function ordonnerLesOpsDuCritique(ops: GameOp[], jeu: JeuDeCritique): GameOp[] {
  if (jeu !== 'crb') return ops;
  return [...ops.filter((o) => o.op !== 'wounds'), ...ops.filter((o) => o.op === 'wounds')];
}

/** CRB 038 l.53+72. Le premier critique qui inflige des Blessures à ce lieu consomme sa
 *  réouverture. Le lieu est celui du critique, jamais le membre tiré pour un effet annexe. */
function rechuteDuCritique(plaies: Map<HitLocation, number>, crit: CriticalResolved): number {
  const lieu = crit.critique.localisation;
  const rechute = plaies.get(lieu);
  if (!rechute || crit.critique.mortelle || !crit.ops.some((o) => o.op === 'wounds' && o.amount !== 0)) return 0;
  plaies.delete(lieu);
  return rechute;
}

type ContexteDuCritique = Pick<OpsCtx, 'location' | 'now' | 'idNeuf' | 'catalogue' | 'onLacher' | 'onTempsDeMaladie' | 'critiqueId' | 'magique' | 'membreAleatoire' | 'causeDeRetenue'>;

/** Le contexte des ops d'une Blessure critique infligée par `auteur`. `location` : main affectée par l'op `disarm` (#153) ;
 *  `now` : horloge de jeu des effets d'horloge (#153) ; `magique` : le coup l'est (`critiqueDeMagie`). */
const ctxDuCritique = (contexte: ContexteDuCritique, auteur: string | null): OpsCtx =>
  ({ ...contexte, auteurId: auteur, origineDuCoup: 'critique', source: { kind: 'regle', id: 'blessures-critiques' } });

/** LES OPS d'une Blessure critique appliquées à `cible`, aucune n'attendant de dé (`partagerLesOpsDuCritique`) : partagé par
 *  l'application (`applyCriticalToTarget`) et la prévision (`faitsPrevusDuCritique`). */
function appliquerLesOpsDuCritique(cible: Combatant, ops: GameOp[], auteur: string | null, contexte: ContexteDuCritique, rechute = 0): Applique {
  if (!ops.length) return [];
  const ctx = ctxDuCritique(contexte, auteur);
  const applique = applyOps(cible, ops, ctx);
  // Même à zéro PB, des Blessures sont reçues. Le pion d'une plaie antérieure n'appartient
  // pas au nouveau critique. Une prévision arrêtée avant les Blessures n'en pose aucun.
  if (rechute && (ctx.blessuresRecues ?? 0) > 0) applique.push(...poserLEtat(cible, COND.hemorragique, rechute, catalogueDu(contexte), { auteur, pose: { magique: contexte.magique } }));
  return applique;
}

/** Le coup de `ctx` est-il magique pour sa `cible` (`vientDeMagie`) : par son arme, son Sort ou son auteur ? Rend le champ
 *  `magique` du contexte de ses ops. VDM 13 l.514 */
function critiqueDeMagie(s: Jeu & Partial<CatalogueDeLaPartie>, ctx: Pick<DeviationCtx, 'attackerId' | 'weaponObj' | 'sourceSpellId' | 'coup'> | undefined, cible: Combatant): Pick<OpsCtx, 'magique'> {
  const source = {
    caster: ctx?.attackerId !== undefined ? porteurParId(s, ctx.attackerId) : undefined,
    weapon: ctx?.coup?.weapon ?? ctx?.weaponObj, sourceSpellId: ctx?.coup?.touche?.spell.id ?? ctx?.sourceSpellId,
  };
  return vientDeMagie(cible, source, catalogueDu(s)) ? { magique: true } : {};
}

/** Les ops d'une Blessure critique qui s'appliquent d'emblée, et celles qui attendent les dés de la porte : de la première qui en
 *  demande un, ou du désarmement dont la retenue dure autant que les effets de la liste (AA 08 l.236), à la dernière. Au membre
 *  tiré (CRB 038 l.160), toutes l'attendent. */
function partagerLesOpsDuCritique(cible: Combatant, ops: GameOp[], ctx: OpsCtx): { immediates: GameOp[]; auxDes: GameOp[] } {
  const demandes = (liste: GameOp[]) => demandesDeDes(liste, cible, { ...ctx }).length > 0;
  if (!demandes(ops)) return { immediates: ops, auxDes: [] };
  const rang = ctx.membreAleatoire ? 0 : ops.findIndex((o) => o.op === 'disarm' || demandes([o]));
  return { immediates: ops.slice(0, rang), auxDes: ops.slice(rang) };
}

/** Les faits que la Blessure critique `crit` fait à `cible` (mutée) sans dé ni réaction. `borne` : des ops attendent un dé, la
 *  copie n'est plus fidèle au-delà, la prévision s'arrête. */
function faitsSansDe(cible: Combatant, crit: CriticalResolved, jeu: JeuDeCritique, contexte: Pick<OpsCtx, 'now' | 'catalogue' | 'magique'>, rechute: number): { faits: FaitApplique[]; borne: boolean } {
  const ctx: ContexteDuCritique = { ...contexte, location: crit.critique.localisation, membreAleatoire: crit.membreAleatoire, idNeuf: () => 'prevision', onTempsDeMaladie: () => {} };
  const { immediates, auxDes } = partagerLesOpsDuCritique(cible, ordonnerLesOpsDuCritique(opsDuCritique(cible, crit, catalogueDu(contexte)), jeu), ctxDuCritique(ctx, null));
  const faits = faitsDe(sansReactionAuxEtats(() => appliquerLesOpsDuCritique(cible, immediates, null, ctx, rechute)));
  return { faits, borne: auxDes.length > 0 };
}

/* CRB 038 l.166. Les Dégâts avant absorption sont ceux de la cible qui les reçoit réellement. */
function degatsRecus(coup: CoupSuspendu): number {
  const touche = coup.mode === 'marin' ? coup.coupDuMarin : coup;
  if (touche.mode === 'melee' && !toucheAvecPrise(touche.res)) return 0;
  const resultat = touche.mode === 'melee' ? touche.res : touche.touche.mres;
  return resultat.degatsTransferes ? 0 : resultat.damage ?? 0;
}

/** CRB 038 l.166. Un coup absorbé peut encore rouvrir une plaie artérielle. */
function plaieSurDegats(cible: Combatant, lieu: HitLocation, coup: AttackResult): boolean {
  return toucheAvecPrise(coup) && !coup.degatsTransferes && (coup.damage ?? 0) > 0
    && !!cible.traumas?.some((t) => t.location === lieu && t.reouvertureSur === 'degats');
}

/** LES BLESSURES DU COUP sur `cible`, avant ses Blessures critiques : LDB 13 l.161 ; puis la réouverture d'une plaie
 *  critique (LDB 18 ; AA 07). Rend la pose d'Hémorragique de la rechute. Partagé par l'encaissement et la prévision
 *  d'une fenêtre de Blessure critique (`faitsPrevusDuCritique`), qui le joue sur une copie. `pose` : `critiqueDeMagie`. */
function preEncaisser(cible: Combatant, lieu: HitLocation, blessures: number, coup: CoupSuspendu, auteur: string | null, pose: Pick<OpsCtx, 'magique'>, cat: Catalogue): Applique {
  basculerHorsDeCombat(cible, auteur, () => { cible.wounds.current = Math.max(0, cible.wounds.current - blessures); }, cat);
  if (isInanimate(cible)) return [];
  const rechute = reinjuryBleed(cible, lieu, { degats: degatsRecus(coup), blessures });
  return rechute > 0 ? poserLEtat(cible, COND.hemorragique, rechute, cat, { auteur, pose }) : [];
}

/**
 * LA PRÉVISION d'une fenêtre de Blessure critique (#4574) : les faits que « Subir » appliquera à SA Blessure critique,
 * calculés à la lecture sur une copie de la cible — les Blessures du coup (`preEncaisser`, compte après les Déviations
 * tranchées), puis les Blessures critiques subies aux fenêtres d'avant, qui font évoluer la copie sans être publiées
 * (leurs faits vont à leurs étapes), puis la sienne : sa Localisation, ses séquelles (`poserLesSequelles`, le constructeur
 * de l'application), puis les faits de ses ops. Une Blessure létale (LDB 18 l.53) arrête la prévision après les séquelles ;
 * une op qui tire un dé (`faitsSansDe`) à une fenêtre d'avant l'arrête à la Localisation, que le compte du coup fixe : la
 * copie n'est plus fidèle au-delà.
 */
export function faitsPrevusDuCritique(s: Jeu & Partial<CatalogueDeLaPartie>, dev: PendingDeviation): FaitApplique[] {
  const cat = catalogueDu(s);
  const porteur = porteurParId(s, dev.targetId);
  if (!porteur) return [];
  const cible = structuredClone(porteur);
  const lieu = dev.crit.critique.localisation;
  let dejaBlesse: HitLocation | undefined;
  let twice = dev.mode === 'self' ? dev.ctx.critTwice : undefined;
  const magie = critiqueDeMagie(s, dev.mode === 'self' ? dev.ctx : { attackerId: dev.attackerId, coup: dev.mode === 'marin' ? dev.coupDuMarin : dev }, cible);
  const avant = dev.mode === 'self' ? [] : dev.decides.flatMap((d) => (d.deviation !== 'devier' && d.crit ? [d.crit] : []));
  if (dev.mode !== 'self') {
    const attaquant = porteurParId(s, dev.attackerId);
    if (!attaquant) return [];
    const coup = dev.mode === 'marin' ? dev.coupDuMarin : dev;
    twice = gardeDuCritique(attaquant, armeDuCoup(coup), porteur, lieu, cat);
    const { compte, lieu: duCoup } = recompteurDuCoup(attaquant, porteur, dev, cat)(dev.decides.filter((d) => d.deviation === 'devier').length);
    if (compte.blessures > 0) dejaBlesse = duCoup;
    sansReactionAuxEtats(() => preEncaisser(cible, duCoup, compte.blessures, dev, null, magie, cat));
  }
  const jeu = jeuDeCritique(!!twice, cat);
  const plaies = jeu === 'crb' ? plaiesDuCoup(porteur, dejaBlesse) : new Map<HitLocation, number>();
  const ctx = { now: s.gameTime, catalogue: cat, ...magie };
  const localisation: FaitApplique = { genre: 'localisation', cible: cible.id, camp: campOf(cible), valeur: lieu };
  for (const crit of avant) {
    poserLesSequelles(cible, crit.traumas);
    if (faitsSansDe(cible, crit, jeu, ctx, rechuteDuCritique(plaies, crit)).borne) return [localisation];
  }
  const sequelles = faitsDe(poserLesSequelles(cible, dev.crit.traumas));
  return dev.crit.critique.mortelle ? [localisation, ...sequelles] : [localisation, ...sequelles, ...faitsSansDe(cible, dev.crit, jeu, ctx, rechuteDuCritique(plaies, dev.crit)).faits];
}

type FinDeCritique = Extract<Cloture, { verbe: 'cloreLeCritique' }>;
interface FinsDuCoup { fins: FinDeCritique[]; enAttente: boolean }

/** CRB 038 l.72+76. Une seule fin de Blessure en ligne comme à la reprise. */
function finirLeCritique(get: Get, set: SetFn, cible: Combatant, fin: FinDeCritique, log: EntreeDuJournal[]): void {
  const { catalogue, forgerUnId, gameTime } = get();
  if (fin.pertes.length && !cible.dead) {
    const applique = appliquerLesOpsDuCritique(cible, fin.pertes, fin.auteurId, {
      idNeuf: forgerUnId, now: gameTime, location: fin.location, critiqueId: fin.critiqueId, catalogue, ...(fin.magique && { magique: fin.magique }), ...crochetDuSol(get, set),
    }, fin.rechute);
    for (const l of applique) log.push({ ...l, rattache: true });
  }
  log.push(...cloreLeCritique(cible, fin.critiqueId, catalogue));
}

function finirLesCritiques(get: Get, set: SetFn, cible: Combatant, lot: FinsDuCoup, log: EntreeDuJournal[]): void {
  if (lot.enAttente) confierLaSuite(set, lot.fins);
  else for (const fin of lot.fins) finirLeCritique(get, set, cible, fin, log);
}

/** Applique une Blessure critique (Coup Critique ou overkill) à `target` : PB (ignore BE+PA,
 *  plancher 0) + États + compteur. RETOURNE son issue (`IssueDuCritique`). Pousse le journal dans `log`. */
export function applyCriticalToTarget(
  target: Combatant,
  location: HitLocation,
  overkill: number,
  log: EntreeDuJournal[],
  set: SetFn,
  opts: {
    ctx?: DeviationCtx; // qui inflige le coup + l'arme (→ modale enrichie) ; critTwice = garde de la sévérité
    prerolled?: CriticalResolved; // Critique déjà tiré (déviation : on a montré CE Critique → on l'applique tel quel, sans re-tirer)
    suppressReveal?: boolean; // la modale de déviation a DÉJÀ affiché le Critique → ne pas re-pousser une révélation
    /** D'où naît la Blessure (Personnage) : titre de sa révélation. */
    origine?: OrigineCritique;
    /** Le Critique de Personnage, résolu, avant son application. */
    surLeCritique?: (crit: CriticalResolved) => void;
    finsDuCoup?: FinsDuCoup;
    plaies?: Map<HitLocation, number>;
    /** REQUIS : résout l'ÉQUIPAGE (`crewIds`) d'un navire, et OUVRE par la porte le Test que la rangée
     *  impose (`CriticalResolved.testFlow`) — un appelant sans `get` perdrait ce jet en silence. */
    get: Get;
  },
): IssueDuCritique {
  const { ctx, prerolled, suppressReveal, get, origine, surLeCritique } = opts;
  const { catalogue: cat } = get();
  // Aiguillage par porteur : `porteurDeCritique` (AA 10 l.114 ; MDG 13 l.656 ; EDOC 07 l.334).
  const porteur = porteurDeCritique(target);
  if (porteur === 'structure') {
    applyStructureCriticalToTarget(get, set, target, { attackerId: ctx?.attackerId, attackerKind: ctx?.attackerKind, weapon: ctx?.weapon }, log, { overkill });
    return 'subie'; // AA 10 l.127
  }
  if (porteur === 'coque') {
    const emplacement = ctx?.coup?.mode === 'melee' ? ctx.coup.res.emplacement : undefined;
    if (!emplacement && !tableDeLaCoque(target, cat)?.tirage) {
      log.push(entreeDeSansObjet(nomDe(target), { motif: 'critiqueEcartee', cause: 'sansTable' })); // EDOC 07 l.334
      return 'aucune';
    }
    log.push(...ouvrirLesCritiques(get, set, {
      coqueId: target.id, ...(ctx?.attackerId === undefined ? {} : { auteurId: ctx.attackerId }), file: [emplacement ? { id: emplacement } : 'aTirer'],
      ...(ctx ? { coup: { ctx, lieu: location, origine: garanti(origine, target.id, 'origine du Critique de navire') } } : {}),
    }));
    return 'reportee';
  }
  if (porteur === 'inerte') throw new Error(`applyCriticalToTarget : « ${target.label} » est inerte, REGIMES_DE_PORTEUR ne lui compte aucune Blessure critique.`);
  if (eviterLePremier(target, { quoi: 'blessureCritique' }, cat)) {
    log.push(entreeDeSansObjet(nomDe(target), { motif: 'critiqueEcartee', cause: 'premiereDuJour' }));
    return 'aucune';
  }
  const severity = prerolled ? undefined : resolveCritSeverity(target, location, overkill, ctx?.critTwice, undefined, { get, choisit: ctx?.attackerId, severite: ctx?.severite, entree: ctx?.entree });
  const crit = prerolled ?? severity!.crit;
  surLeCritique?.(crit);
  // AA 07 l.79
  const jeu = jeuDeCritique(!!ctx?.critTwice, cat);
  const aaTrivial = critiqueTriviale(jeu, crit.critique.localisation, crit.roll, cat);
  const critiqueId = ouvrirLeCritique(target, crit.critique.rangee.id, jeu);
  if (!critiqueId && !aaTrivial) target.criticalWounds = (target.criticalWounds ?? 0) + 1;
  target.tookCriticalThisFight = true; // fin de combat : Résistance Très Facile (+60) ou Infection Mineure (LDB 20 l.90)
  // Historique d'occurrence PAR ID D'ENTRÉE (LDB 18 l.71) : appendé après résolution — persiste à vie (jamais
  // réinitialisé au combat). `resolveCritique` l'a LU avant (`onRepeat` sur une 2e occurrence).
  target.critEntriesSuffered = [...(target.critEntriesSuffered ?? []), crit.critique.rangee.id];
  const ligneDuCritique: EntreeDuJournal = { sorte: 'critique', critique: crit.critique };
  log.push(ligneDuCritique);
  const revealLines: EntreeDuJournal[] = [ligneDuCritique];
  const portees = target.traumas?.length ?? 0;
  const rechute = critiqueId ? rechuteDuCritique(opts.plaies ?? plaiesDuCoup(target), crit) : 0;
  const sequelles = poserLesSequelles(target, crit.traumas, critiqueId);
  const auteurId = ctx?.attackerId ?? null;
  const magie = critiqueDeMagie(get(), ctx, target);
  // `now` : horloge de jeu — sans elle, un effet d'HORLOGE (durée en jours, #153) calculerait son
  // échéance depuis 0 → expirerait immédiatement au tick suivant (`purgeClockEffects` compare à `get().gameTime`
  // réel). `location` : main affectée par l'op `disarm` (#153, convention DROITIER `brasD`→main/`brasG`→off).
  const contexte: ContexteDuCritique = {
    ...crochetDeMaladie(get, set), ...crochetDuSol(get, set),
    idNeuf: get().forgerUnId, now: get().gameTime, location, critiqueId, catalogue: cat, ...magie,
    ...(crit.membreAleatoire ? { membreAleatoire: crit.membreAleatoire } : {}),
    causeDeRetenue: { sequelles: (target.traumas ?? []).slice(portees).map((t) => t.uid) },
  };
  const ops = opsDuCritique(target, crit, cat);
  const { immediates, auxDes } = crit.critique.mortelle ? { immediates: [], auxDes: [] }
    : partagerLesOpsDuCritique(target, ordonnerLesOpsDuCritique(ops, jeu), ctxDuCritique(contexte, auteurId));
  const differerLesPertes = critiqueId && (opts.finsDuCoup || crit.testFlow || auxDes.length) && !crit.critique.mortelle;
  const sansPertes = (liste: GameOp[]): GameOp[] => (differerLesPertes ? liste.filter((op) => op.op !== 'wounds') : liste);
  for (const l of sequelles) log.push({ ...l, rattache: true });
  const faits: FaitApplique[] = [{ genre: 'localisation', cible: target.id, camp: campOf(target), valeur: location }, ...faitsDe(sequelles)];
  if (!crit.critique.mortelle) {
    // Effet immédiat (PB ignorant BE+PA + États) — langue GameOp. Toute entrée va au journal ; la modale porte les
    // faits, et reprend les autres entrées.
    const applique = appliquerLesOpsDuCritique(target, sansPertes(immediates), auteurId, contexte, differerLesPertes ? 0 : rechute);
    for (const l of applique) log.push({ ...l, rattache: true });
    for (const l of applique.filter((e) => e.sorte !== 'fait')) revealLines.push({ ...l, rattache: true });
    faits.push(...faitsDe(applique));
  }
  // Sous la révélation déjà montrée (fenêtre de Déviation), les faits vont à l'étape que la reprise valide.
  if (suppressReveal) versLaReprise(faits);
  // « Un jet = une modale » : modale de Coup Critique COMPLÈTE (qui inflige + arme + dé + localisation +
  // Blessures + États + effets expliqués), au niveau de la modale d'attaque. (Sautée si la modale de
  // déviation l'a déjà affichée — la déviation fusionne choix ET révélation sur une seule modale.)
  // SEULEMENT si un héros est concerné — il le SUBIT ou l'INFLIGE (arbitrage 2026-06-11, spec coop
  // §4bis) ; un critique purement ennemi↔ennemi reste au journal/bandeau (les lignes sont déjà dans `log`).
  // Hors bataille, un héros qu'aucun siège ne tient (compagnie de l'IA) y reste aussi. MyEdO/game#7420
  const heroConcerned = (target.kind === 'heros' || ctx?.attackerKind === 'heros') && (!!get().battle || tenuParUnHumain(get(), target.id));
  if (!suppressReveal && heroConcerned) {
    pushReveal(get, set, {
      kind: 'critique', title: tr(estUnCoupCritique(origine) ? 'step.coupCritique' : 'step.blessureCritique'), ...(crit.naturel === undefined ? {} : { dice: crit.roll }), lines: revealLines, subjectId: target.id,
      ...(origine ? { origine } : {}),
      actorId: ctx?.attackerId, weapon: ctx?.weapon,
    }, { table: severity?.table, faits }); // la DÉCLARATION résolue voyage avec la révélation : dé + ligne atteinte sur la rangée
  }
  // Le(s) Test(s) que la Blessure impose (LDB 18 : « Réussissez un Test de Résistance… » ; l.74 pour un
  // déclencheur de séquelle) passent par la PORTE canonique, APRÈS la révélation du Critique : le SOCLE
  // seul décide de la surface (porteur tenu → étape influençable ; sinon voie inline). Patron
  // `MiscastResult.testFlow` (`finishMiscast`). Létal : le RAW n'applique aucun effet supplémentaire (l'`applyOps`
  // ci-dessus est gaté pareillement) — le Test n'a plus d'objet.
  const avantLesDes = comptePorteursDeSuite(get());
  ouvrirLesEcheances(get, set, target, portees);
  if (auxDes.length) ouvrirLesDes(get, set, target, sansPertes(auxDes), { ...ctxDuCritique(contexte, auteurId) });
  if (crit.testFlow && !crit.critique.mortelle) routeTriggeredTest(get, set, target, target, crit.testFlow, {
    idNeuf: get().forgerUnId, label: crit.label, auteurId, ...magie,
    ...(critiqueId ? { critiqueId, origineDuCoup: 'critique', location } : {}),
  });
  if (critiqueId) {
    const lot: FinsDuCoup = opts.finsDuCoup ?? { fins: [], enAttente: false };
    lot.enAttente ||= comptePorteursDeSuite(get()) > avantLesDes;
    lot.fins.push({
      verbe: 'cloreLeCritique', cibleId: target.id, critiqueId, auteurId, location, label: crit.label, ...magie,
      ...(differerLesPertes && rechute ? { rechute } : {}),
      pertes: differerLesPertes ? ops.filter((op) => op.op === 'wounds') : [],
    });
    if (!opts.finsDuCoup) finirLesCritiques(get, set, target, lot, log);
  }
  return crit.critique.mortelle ? 'letale' : 'subie'; // LDB 17 l.29
}

/** AA 10 l.116-127 */
export const STRUCTURE_CRIT_TABLE = 'structure-criticals';

/** AA 10 l.112-127 ; #942 */
export function applyStructureCriticalToTarget(
  get: Get,
  set: SetFn,
  target: Combatant,
  ctx: { attackerId?: string; attackerKind?: Combatant['kind']; weapon?: string },
  log: EntreeDuJournal[],
  opts: Pick<OptionsCritique, 'overkill' | 'forcedRoll'> = {},
): StructureCriticalResolved {
  const { overkill = 0, forcedRoll } = opts;
  const { catalogue, forgerUnId } = get();
  // AA 10 l.114 ; AA 07 l.36 ; LDB 18 l.17.
  const table: CascadeTableDecl = {
    tableId: STRUCTURE_CRIT_TABLE, forcedRoll,
    mod: severiteDuPorteur(jeuDeCritique(false, catalogue), target, overkill, catalogue), clamp: 'minimum',
  };
  const rolled = rollTableStep(table, battleRng(), { get });
  const outcome = lireCritiqueDeStructure(rolled.die, catalogue);
  if (!outcome.critique.triviale) target.criticalWounds = (target.criticalWounds ?? 0) + 1; // AA 07 l.79
  if (outcome.critique.effondree) target.effondree = true; // AA 10 l.127
  const applique = applyOps(target, [{ op: 'wounds' as const, amount: outcome.wounds }].filter((op) => op.amount > 0), {
    idNeuf: forgerUnId, auteurId: ctx.attackerId ?? null, catalogue,
  });
  // Le Critique, puis ce qu'il a appliqué ; l'hôte lit la prose de la rangée au Codex (AGENTS.md règle 5).
  const tete: EntreeDuJournal = { sorte: 'critiqueDeStructure', critique: outcome.critique };
  log.push(tete);
  for (const l of applique) log.push({ ...l, rattache: true });
  if (target.kind === 'heros' || ctx.attackerKind === 'heros') {
    // Étape à TABLE de la séquence : `table` DÉCLARE le tirage (id de ligne stable, dé naturel/effectif),
    // `reveal` porte le rendu détaillé partagé (qui inflige → arme → victime), les faits appliqués vont à l'étape.
    const lignesRevelees = [tete];
    const entry: RevealEntry = {
      kind: 'critique', title: tr('step.critiqueStructure'), dice: rolled.roll, lines: lignesRevelees,
      subjectId: target.id, actorId: ctx.attackerId, weapon: ctx.weapon,
    };
    // Étape poussée DÉJÀ tirée : le mint fait descendre l'enjeu à la ligne atteinte (`stakeAtTableRow`
    // lit la catégorie déclarée par la table), et porte la charge riche dans son slot `reveal`.
    pushTableDone(set, {
      id: `cons-critique-de-structure-${target.id}-${target.criticalWounds ?? 0}-${rolled.roll}`,
      kind: 'critique', actorId: target.id, icon: 'journal/critique', label: dataLabel(entry.title),
      table, result: rolled, reveal: entry, outcome: recapDe(lignesRevelees), faits: faitsDe(applique),
      stake: combatStakeRef('structure-critique', undefined, catalogue),
    }, catalogue);
  }
  return outcome;
}

/** Effondrement d'une STRUCTURE de siège (AA 10 l.127) → BRÈCHE franchissable : pose le flag
 *  `structureDown` sur l'arête (`structureEdge`), RETIRE le Combattant inerte de la bataille et re-render
 *  (SCENE_DIRTY). Appelée par le balayage de `checkBattleOver` (APRÈS le `set` qui réécrit `battle` depuis sa capture)
 *  → pas de clobber. No-op (réf inchangée pour la scène) si la cible n'a pas d'arête (structure hors scène). */
export function collapseStructure(get: Get, set: SetFn, target: Combatant): void {
  const e = target.structureEdge;
  // QUI tombe et de QUELLE hauteur — LU AVANT la transaction, sur la scène et la file courantes : un
  // updater Zustand est une fonction PURE de l'état, il ne remplit pas un tableau au passage (il peut
  // être rejoué). Le 1d10 des Dégâts est un dé comme un autre et part à la porte APRÈS (#1508,
  // `ouvrirChute`) — la transaction ci-dessous ne fait que la brèche, le déplacement et le journal.
  const avant = get();
  // La scène APRÈS l'effondrement (brèche + tuiles de passerelle effondrées), puis, SUR ELLE, l'atterrissage
  // de chaque occupant (`surfaceDAtterrissage`) : la tuile effondrée n'est plus une surface.
  const tuiles = e && avant.scene ? parapetTilesAbove(avant.scene, e, get().catalogue) : [];
  let sceneApres = e && avant.scene ? setStructureDown(avant.scene, e.x, e.y, e.side, e.z ?? 0, true) : avant.scene;
  for (const tl of tuiles) sceneApres = setTileCollapsed(sceneApres!, tl.x, tl.y, tl.z);
  const tombants = !avant.scene ? [] : tuiles.flatMap((tl) => {
    const hDepart = heightAt(avant.scene!, tl.x, tl.y, tl.z);
    const sol = surfaceDAtterrissage(sceneApres!, tl.x, tl.y, hDepart, undefined, undefined, get().catalogue);
    // Cas nommé `aucune-surface` (AA 10 l.125 → LDB 15 l.80, muets sur le lieu) : couche de base de la case.
    const sansSurface = sol.kind === 'aucune-surface';
    const to: Pt = sol.kind === 'surface' ? sol.to : { x: tl.x, y: tl.y, z: 0 };
    const metres = Math.max(0, hDepart - (sol.kind === 'surface' ? sol.hauteur : heightAt(sceneApres!, tl.x, tl.y, 0)));
    return (avant.battle?.combatants ?? [])
      .filter((c) => c.id !== target.id && c.pos?.x === tl.x && c.pos?.y === tl.y && (c.pos?.z ?? 0) === tl.z)
      .map((c) => ({ id: c.id, to, metres, sansSurface, enVol: peutSePoser(avant, c) }));
  });
  set((s: Jeu) => {
    const chutes: CombatEvent[] = [];
    const combatants = (s.battle?.combatants.filter((c) => c.id !== target.id) ?? []).map((c) => {
      const tb = tombants.find((x) => x.id === c.id);
      if (!tb) return c;
      const fallen = { ...c, wounds: { ...c.wounds }, conditions: c.conditions.map((x) => ({ ...x })) };
      placeCombatant(fallen, sceneApres, tb.to, get().catalogue); // atterrit sur la surface d'en dessous + hauteur rafraîchie
      chutes.push(ev(tb.enVol ? 'detail' : 'degats', { sorte: 'chuteDeLaPasserelle', nom: nomDe(c), sansSurface: tb.sansSurface, enVol: tb.enVol }, c.id));
      return fallen;
    });
    return { scene: sceneApres, battle: s.battle ? { ...s.battle, combatants, log: prolonger(s, s.battle.log, [ev('mort', { sorte: 'effondrementDeStructure', structure: nomDe(target) }, target.id), ...chutes]) } : s.battle };
  });
  for (const tb of tombants) {
    const c = inBattleId(get().battle, tb.id);
    if (c && !tb.enVol) ouvrirChute(get, set, c, tb.metres);
  }
  clearEngagementOf(get().battle?.combatants ?? [], target.id); // l'attaquant n'est plus Engagé avec la brèche
  bus.emit(EVT.SCENE_DIRTY);
}

/** Construit la révélation d'affichage d'un Coup Critique PRÉ-TIRÉ, SANS muter la cible (pour la modale
 *  de déviation : on montre le Critique qui menace avant le choix Dévier/Subir). Ses faits, séquelles comprises, se
 *  prévoient à la lecture (`faitsPrevusDuCritique`). */
export function previewCritEntry(target: Combatant, crit: CriticalResolved, origine: OrigineCritique, ctx?: { attackerId?: string; weapon?: string }): RevealEntry {
  return {
    kind: 'critique', title: tr(estUnCoupCritique(origine) ? 'step.coupCritique' : 'step.blessureCritique'), ...(crit.naturel === undefined ? {} : { dice: crit.roll }), lines: [{ sorte: 'critique', critique: crit.critique }], subjectId: target.id,
    actorId: ctx?.attackerId, weapon: ctx?.weapon, origine,
  };
}

/** Le coup d'une Déviation, que le dé de la pièce déviée recompte (`recompterLeCoupDevie`). */
export type CoupDevie = Required<Pick<CritiqueSuspendu, 'avantLeCoup' | 'ctx'>>;

/** « Dévier » tranché à une fenêtre (`damageArmour`) : le fait de l'armure entamée va au journal, et à l'étape que la
 *  reprise valide. Rend `false` sans PA à sacrifier : la Déviation n'a pas lieu. LDB 63 l.30 */
function devierALaReprise(get: Get, set: SetFn, target: Combatant, location: HitLocation, log: EntreeDuJournal[], coup: CoupDevie): boolean {
  const fait = damageArmour(target, location, get().catalogue);
  if (!fait) return false;
  ouvrirLUsure(get, set, target, fait, coup);
  log.push(entreeDeFait(target, fait));
  versLaReprise([fait]);
  return true;
}

/** Triptyque PARTAGÉ d'application d'un Critique (mêlée/opposé/magie) : applique la table puis finalise
 *  une éventuelle mort par le chemin normal. `avantLeCoup` = le porteur AVANT les dégâts de base (pris par
 *  l'appelant → restauration Destin correcte au Subir). */
function applyCritAndFinalize(
  get: Get, set: SetFn, target: Combatant, location: HitLocation, overkill: number, origine: OrigineCritique,
  log: EntreeDuJournal[], ctx: DeviationCtx, auteur: Combatant | undefined, avantLeCoup: Combatant, crit?: CriticalResolved, suppressReveal?: boolean,
  surLeCritique?: (crit: CriticalResolved) => void, finsDuCoup?: FinsDuCoup, plaies?: Map<HitLocation, number>,
): IssueDuCritique {
  const issue = applyCriticalToTarget(target, location, overkill, log, set, { ctx, prerolled: crit, suppressReveal, get, origine, surLeCritique, finsDuCoup, plaies });
  if (issue === 'letale') finalizeHeroDeath(get, set, target, avantLeCoup, log, auteur);
  return issue;
}

/**
 * DÉVIATION DÉCIDÉE PAR L'AUTOMATE (LDB 63 l.30) : rule-gated, sacrifie 1 PA à la loc du Critique si
 * possible → Critique ignoré. RETOURNE true si la Déviation a eu lieu. Révélation « dévié » si un héros
 * est concerné (parité avec la révélation du Critique subi). Source UNIQUE pour les 3 chemins.
 *
 * KIND-AGNOSTIQUE : son corps ne lit que la règle, l'armure et la cible. QUI décide est la question des
 * appelants, et elle a UNE réponse (#1426) — `tenuParUnHumain` : le RAW donne le choix à la victime
 * (« Cela ne se produit que si vous le choisissez », LDB 63 l.30), donc l'automate ne tranche que pour un
 * porteur qu'AUCUN siège humain ne tient. Un ennemi sous siège MJ reçoit l'étape Dévier/Subir comme un héros.
 */
function autoDeviate(
  get: Get, set: SetFn, target: Combatant, location: HitLocation,
  ctx: { attackerId?: string; weapon?: string }, roll: number, log: EntreeDuJournal[], heroConcerned: boolean, coup?: CoupDevie,
): boolean {
  const cat = get().catalogue;
  if (!regleActive('combat-deviation-critique', cat)) return false;
  if (!deviatableArmourAt(target, location, cat)) return false;
  const armure = damageArmour(target, location, cat);
  if (!armure) return false;
  ouvrirLUsure(get, set, target, armure, coup);
  log.push(entreeDeFait(target, armure));
  if (heroConcerned)
    pushReveal(get, set, {
      kind: 'critique', title: tr('cf.titreDuCritiqueDevie'), dice: roll,
      lines: [],
      subjectId: target.id, actorId: ctx.attackerId, weapon: ctx.weapon,
    }, { faits: [{ genre: 'localisation', cible: target.id, camp: campOf(target), valeur: location }, armure] });
  return true;
}

/** DÉCLARATION de l'étape UNIQUE d'une Blessure critique (#1426) : le d100 de SÉVÉRITÉ (LDB 18) et la
 *  décision Dévier/Subir (LDB 63 l.30) sont la MÊME fenêtre. `severite` = la table reste à tirer (le
 *  Critique n'existe qu'APRÈS le dé — il est posé par le PLI post-dé, table `plis`) ;
 *  `pretire` = aucune table déclarée pour ce cas (`critSeverityInSeam`, `applyCoupCritiqueSec`), le
 *  Critique voyage alors dans la charge dès le mint. */
interface DeviationStepSpec {
  targetId: string;
  /** La décision est-elle OFFERTE ? Sans voies, l'étape ne porte que le tirage — le Critique est subi. */
  offerte: boolean;
  severite?: { decl: CascadeTableDecl; charge: PendingCritSeverity; label: PlayerText };
  pretire?: PendingDeviation;
}

/** Pousse l'étape « Blessure critique » — tirage de sévérité et/ou choix Dévier/Subir dans UNE fenêtre, la sévérité
 *  doublée par sa garde (`etapeDeSeverite`). Builder UNIQUE des 3 chemins. Rend l'id de l'étape poussée. */
function pushDeviationStep(get: Get, set: SetFn, spec: DeviationStepSpec, cat: Catalogue): string {
  let etapeId = '';
  const options = spec.offerte
    ? [{ key: 'devier', label: tr('opt.devier') }, { key: 'subir', label: tr('opt.subir') }]
    : undefined;
  // UNE INSTANCE = UN ID : deux Critiques sur la MÊME cible à la MÊME localisation dans la même
  // séquence (Balayage, deux frappes du Maniement de deux armes) portaient le même id d'étape — les
  // seams keyés par id (`liveMerge` de `commitStep`, la pose du dé `jetImposerLeResultat('cascadeTirage')`) ne les
  // distinguaient plus. L'INDEX d'append est le discriminant canonique de la porte (`rollSeam`, forme
  // FABRIQUE : « il distingue deux étapes de MÊME clé dans une séquence »).
  if (spec.severite) {
    const sev = spec.severite;
    pushStep(set, (index) => etapeDeSeverite(get, {
      id: (etapeId = `cons-deviation-${spec.targetId}-${sev.charge.location}-${index}`),
      // Le titre d'étape porte la LOCALISATION : c'est elle qui dit sur QUELLE table le dé se pose.
      kind: 'deviation', actorId: spec.targetId, icon: 'journal/critique',
      label: sev.label,
      table: sev.decl,
      critSeverity: sev.charge,
      meta: { differeLaSuite: true },
      ...(options ? { options, defaultChoice: 'devier' } : {}),
      // Avant le dé, l'enjeu est celui du TABLEAU (fiche `blessures-critiques`) ; après, la re-pose
      // le fait descendre à la Blessure tirée (catégorie déclarée par la table de la Localisation).
      stake: combatStakeRef('critique-severite', undefined, cat),
    }, sev.charge.attackerId, sev.charge.twice), 'combat');
    return etapeId;
  }
  const dev = spec.pretire!;
  pushChoice(set, (index) => ({
    id: (etapeId = `cons-deviation-${dev.targetId}-${index}`), kind: 'deviation', actorId: dev.targetId, icon: 'feu/explosif',
    label: tr('step.critDevier'),
    options: options ?? [{ key: 'devier', label: tr('opt.devier') }, { key: 'subir', label: tr('opt.subir') }],
    defaultChoice: 'devier', deviation: dev, reveal: dev.reveal, meta: { differeLaSuite: true },
  }));
  return etapeId;
}

/** Suspend à l'étape `etapeId` la Blessure critique de `porteurId`, avec le porteur d'avant le coup, et le coup qu'elle
 *  recompte (`ctx`). LDB 17 l.32 */
export function suspendreLeCritique(set: SetFn, etapeId: string, porteurId: string, avantLeCoup: Combatant, ctx?: DeviationCtx): void {
  set((s: Jeu) => ({ critiquesSuspendus: [...s.critiquesSuspendus, { etapeId, porteurId, avantLeCoup, ...(ctx ? { ctx } : {}) }] }));
}

/** Le porteur d'avant le coup de la Blessure critique suspendue à l'étape `etapeId`, retirée des suspendues. */
export function reprendreLeCritiqueSuspendu(get: Get, set: SetFn, etapeId: string): Combatant {
  const suspendu = garanti(get().critiquesSuspendus.find((c) => c.etapeId === etapeId), etapeId, 'Blessure critique suspendue');
  set((s: Jeu) => ({ critiquesSuspendus: s.critiquesSuspendus.filter((c) => c !== suspendu) }));
  return suspendu.avantLeCoup;
}

/** Relève les étapes et les fenêtres de Corruption en vol au début d'un coup sur `porteurId` ; le geste rendu, joué à sa
 *  fin, suspend au coup celles qu'il a posées depuis et qui attendent encore une conséquence sur ce porteur. LDB 17 l.32 */
function releverLesEtapesDuCoup(get: Get, set: SetFn, porteurId: string, avantLeCoup: Combatant): () => void {
  const enVol = (): readonly CascadeStep[] => [...(get().pendingCascade?.participants ?? []), ...etapesDeLaFenetre()];
  const anterieures = new Set(enVol().map((st) => st.id));
  const marquerSesCorruptions = releverLesCorruptionsDuCoup(get, set, porteurId, avantLeCoup);
  return () => {
    marquerSesCorruptions();
    const suspendues = new Set(get().critiquesSuspendus.map((c) => c.etapeId));
    for (const st of enVol()) {
      if (anterieures.has(st.id) || suspendues.has(st.id) || st.committed || stepInteraction(st) === 'affichage') continue;
      if (st.actorId === porteurId || st.meta?.choiceTargetId === porteurId) suspendreLeCritique(set, st.id, porteurId, avantLeCoup);
    }
  };
}

/** Le coup de la queue `q` est-il celui que `assaillantId` porte à `porteurId` : la frappe, ou le Critique de la défense
 *  (LDB 13 l.183) ? */
const estLeCoupDe = (q: QueueDuCoup, porteurId: string, assaillantId: string | null): boolean =>
  (q.targetId === porteurId && q.attackerId === assaillantId) || (q.attackerId === porteurId && q.targetId === assaillantId);

/** Les séquences de `s`, l'après-coup du coup que `assaillantId` porte à `porteurId` marqué évité par `porteurId`, où
 *  qu'il attende : confié à une étape, à une séquence, ou au dé d'une casse d'arme. Le reste d'un effet que les étapes
 *  `duCoup` faisaient attendre sur ce porteur part avec elles. LDB 17 l.32 */
function marquerLeCoupEvite(s: Jeu, porteurId: string, assaillantId: string | null, duCoup: readonly string[]): Pick<Jeu, 'pendingCascade' | 'suspendedCascades'> {
  const queue = (q: QueueDuCoup): QueueDuCoup => (estLeCoupDe(q, porteurId, assaillantId) ? { ...q, evitePar: [...(q.evitePar ?? []), porteurId] } : q);
  const suite = (x: Suite): Suite => x.map((c) => (c.verbe === 'apresCoup' ? { ...c, queue: queue(c.queue) } : c));
  const sansLeReste = (x: Suite): Suite => x.filter((c) => c.verbe !== 'reprendreFlowDeCombat' || c.cibleId !== porteurId);
  const etape = (st: CascadeStep): CascadeStep => ({
    ...st,
    ...(st.meta?.apresSuite ? { meta: { ...st.meta, apresSuite: suite(duCoup.includes(st.id) ? sansLeReste(st.meta.apresSuite) : st.meta.apresSuite) } } : {}),
    ...(st.casse?.reprise.mode === 'oups' && st.casse.reprise.coup ? { casse: { ...st.casse, reprise: { ...st.casse.reprise, coup: queue(st.casse.reprise.coup) } } } : {}),
  });
  const sequence = (p: PendingCascade): PendingCascade => ({ ...p, participants: p.participants.map(etape), ...(p.apresSequence ? { apresSequence: suite(p.apresSequence) } : {}) });
  return { pendingCascade: s.pendingCascade && sequence(s.pendingCascade), suspendedCascades: s.suspendedCascades.map(sequence) };
}

/** Ce que le coup évité par `porteurId`, pris à `avantLeCoup`, laisse suspendu tombe sans se jouer ; ce qu'un autre coup a
 *  suspendu reste. L'instantané se compare en valeur, une sauvegarde en séparant les copies. LDB 17 l.32 */
export function laisserTomberLeCoup(get: Get, set: SetFn, { heroId: porteurId, avantLeCoup, cause }: Extract<NonNullable<Jeu['pendingFateSave']>, { source: 'hit' }>): void {
  const coup = JSON.stringify(avantLeCoup);
  const estLeCoup = (c: Combatant): boolean => JSON.stringify(c) === coup;
  const duCoup = get().critiquesSuspendus.filter((c) => c.porteurId === porteurId && estLeCoup(c.avantLeCoup));
  const etapes = duCoup.map((c) => c.etapeId);
  set((s: Jeu) => ({ ...marquerLeCoupEvite(s, porteurId, auteurDeLaCause(cause), etapes), critiquesSuspendus: s.critiquesSuspendus.filter((c) => !duCoup.includes(c)) }));
  laisserTomberLesCorruptions(get, set, estLeCoup);
  laisserTomberLesEtapes(get, set, etapes);
}

/** LDB 60 l.50. */
function breakBacleArmour(target: Combatant, loc: HitLocation, log: EntreeDuJournal[], cat: Catalogue): void {
  const fait = casserLaPieceBaclee(target, loc, cat);
  if (fait) log.push(entreeDeFait(target, fait));
}

/** L'armure de `loc` ignore la Blessure critique de `victime` (`critiqueIgnore`). LDB 60 l.50 */
function ecarterLeCritique(victime: Combatant, loc: HitLocation, log: EntreeDuJournal[], cat: Catalogue): void {
  log.push(entreeDeSansObjet(nomDe(victime), { motif: 'critiqueEcartee', cause: 'armure', localisation: loc, ...(victime.bodyShape ? { forme: victime.bodyShape } : {}) }));
  breakBacleArmour(victime, loc, log, cat);
}

/** « Arme possédant une lame » (Piège-lame, LDB 62 l.278) — flag maison éditable (le RAW ne liste
 *  pas les armes), keyé par id (`Weapon.bladed`), jamais par le libellé. */
export function weaponHasBlade(w: Weapon | undefined): boolean {
  return w?.type === 'melee' && !!w.bladed;
}

/** Blessure critique « sèche » de cause `cause` : le double d'un Test opposé (LDB 14 l.3), l'Incantation Critique
 *  d'un Sort à Dégâts hors Projectile (LDB 46 l.30). Sa Localisation, quand le compte la relance, se tire à la porte
 *  (`localisationDuCritiqueSansTouche`, LDB 18 l.53), puis `infligerLeCritiqueSansTouche`. Critique « sec » → aucune composante de Dégâts de base (overkill=0). La
 *  Déviation Critique (LDB 63 l.30) est offerte sur les TROIS chemins via les atomes partagés, sous le
 *  MÊME prédicat (#1426, `tenuParUnHumain`) : un porteur blindé TENU par un siège humain CHOISIT (étape
 *  `self`), un porteur blindé que personne ne tient voit l'automate trancher (`autoDeviate`, rule-gated),
 *  sinon le Critique est subi (`applyCritAndFinalize`). */
export function applyCoupCritiqueSec(
  get: Get,
  set: SetFn,
  victim: Combatant,
  roll: number,
  cause: CauseCoupCritique,
  ctx: Pick<DeviationCtx, 'attackerId' | 'weapon' | 'weaponObj' | 'sourceSpellId'>,
  log: EntreeDuJournal[],
  auteur: Combatant | undefined,
  avantLeCoup: Combatant,
): void {
  const cat = get().catalogue;
  const compte = compteDuCritiqueSansTouche(victim, cause, cat);
  if (!compte.critiques.length) return;
  const sec: CritiqueSansTouche = { ...ctx, roll, cause };
  // CRB 070 l.15 ; MDG 13 l.571 ; AA 10 l.105
  if (!compte.relance) {
    jouerFlowEntier(infligerLeCritiqueSansTouche(get, set, victim, sec, null, log, auteur, avantLeCoup));
    return;
  }
  const etapeId = pousserLaNouvelleLocalisation(get, set, victim, 'localisationDuCritiqueSansTouche', { critiqueSansTouche: sec });
  suspendreLeCritique(set, etapeId, victim.id, avantLeCoup);
}

/** Le compte d'une Blessure critique sans touche. LDB 14 l.3 ; LDB 46 l.30 : un seul Critique ; LDB 18 l.44, l.46 (Mort subite). */
function compteDuCritiqueSansTouche(victim: Combatant, cause: CauseCoupCritique, cat: Catalogue): CompteDesCritiques {
  const coup = { coupCritique: cause, prise: true, current: victim.wounds.current };
  return critiquesDuCoup(victim, { ...coup, touche: true, relance: relanceLaLocalisation(victim, coup, undefined, cat), blessures: 0 }, undefined, cat);
}

/** La Blessure critique sans touche à la Localisation `tiree`, ou sans Localisation (`null`), après son tirage. Rend
 *  `MAIN_RENDUE` quand la fenêtre Dévier/Subir du porteur la suspend. */
function infligerLeCritiqueSansTouche(
  get: Get, set: SetFn, victim: Combatant, sec: CritiqueSansTouche, tiree: HitLocation | null, log: EntreeDuJournal[],
  auteur: Combatant | undefined, avantLeCoup: Combatant,
): SignalDeSuite {
  const { roll, cause, ...ctx } = sec;
  const cat = get().catalogue;
  const compte = compteDuCritiqueSansTouche(victim, cause, cat);
  const [entree] = compte.critiques;
  if (!entree) return;
  const loc = tiree ?? 'corps';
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
  ctx: Pick<DeviationCtx, 'attackerId' | 'weapon' | 'weaponObj' | 'sourceSpellId'>, log: EntreeDuJournal[], auteur: Combatant | undefined, avantLeCoup: Combatant, mode?: ModeDeTouche,
): boolean {
  const cat = get().catalogue;
  // LDB 60 l.50
  const casserLaBaclee = (): void => { if (estUnCoupCritique(origine)) breakBacleArmour(victim, loc, log, cat); };
  // LDB 41 l.170 ; AA 13 l.57 ; CRB 086 l.304
  const heroConcerned = victim.kind === 'heros' || auteur?.kind === 'heros';
  const garde = mode ? undefined : gardeDuCritique(auteur, ctx.weaponObj, victim, loc, cat);
  const c2: DeviationCtx = { ...ctx, attackerKind: auteur?.kind, critTwice: garde, severite: severiteDesCritiquesDe(ctx.weaponObj, loc, cat) };
  const duMode = mode && resolveCritSeverity(victim, loc, 0, undefined, undefined, { get, modeDeTouche: mode }).crit;
  const deviable = regimeDePorteur(victim, cat).fenetre && regleActive('combat-deviation-critique', cat) && deviatableArmourAt(victim, loc, cat);
  if (deviable && !tenuParUnHumain(get(), victim.id)) {
    if (autoDeviate(get, set, victim, loc, ctx, roll, log, heroConcerned)) { casserLaBaclee(); return false; }
  } else if (deviable) {
    // Porteur blindé TENU : on SUSPEND pour son choix Dévier/Subir (étape `self`, Critique « sec » pré-tiré).
    const crit = duMode ?? resolveCritSeverity(victim, loc, 0, c2.critTwice, undefined, { get, choisit: c2.attackerId, severite: c2.severite }).crit;
    const reveal = previewCritEntry(victim, crit, origine, ctx);
    const etapeId = pushDeviationStep(get, set, { targetId: victim.id, offerte: true, pretire: {
      mode: 'self', attackerId: ctx.attackerId ?? '', targetId: victim.id, location: loc, crit,
      origine, overkill: 0, reveal, resumeAfter: true, ctx: c2,
    } }, cat);
    suspendreLeCritique(set, etapeId, victim.id, avantLeCoup);
    return true;
  }
  const issue = applyCritAndFinalize(get, set, victim, loc, 0, origine, log, c2, auteur, avantLeCoup, duMode);
  casserLaBaclee();
  apresLeCritiqueDe({ get, set, auteur, cible: victim, lieu: loc, log, ctx })(issue, origine); // #316
  return false;
}

/** Ce que lit l'après d'un Critique. */
interface ApresLeCritique {
  get: Get;
  set: SetFn;
  auteur: Combatant | undefined;
  cible: Combatant;
  lieu: HitLocation;
  log: EntreeDuJournal[];
  ctx: Pick<DeviationCtx, 'weaponObj' | 'woundsDealt'>;
}

/** Après un Critique (`issue` = rendu d'`applyCritAndFinalize`) : Frappe blessante sur une Blessure `subie`
 *  (LDB 10 ; LDB 18 l.15), puis `onCrit` (`TriggeredEffect.coupCritique` ; #316 ; #1595 c.6221792068 Q4,
 *  c.6226467544, c.6228496170 Q3, Q4b). Une Blessure `reportee` joue son après à son application (`critiqueDeNavire.ts`) :
 *  #4202. Sur une issue `aucune`, seuls les effets `coupCritique` jouent : EDOC 07 l.334 ; #4202. */
export function apresLeCritiqueDe(a: ApresLeCritique): (issue: IssueDuCritique, origine: OrigineCritique, lieu?: HitLocation) => void {
  return (issue, origine, lieu = a.lieu) => {
    const { get, set, auteur, cible, log, ctx: { weaponObj: arme, woundsDealt } } = a;
    if (!auteur || issue === 'letale' || issue === 'reportee') return;
    if (issue === 'subie') {
      const consequences: Applique = [];
      const frappe = featuresOf(auteur, get().catalogue).find(({ def }) => def.critExtraWounds);
      loseWounds(cible, talentCritExtraWounds(auteur, get().catalogue), auteur.id, consequences, 'sans', get().catalogue, undefined, frappe && { entite: frappe.ctx.source }); // LDB 10 l.488
      log.push(...consequences);
    }
    const battle = get().battle;
    if (!battle) return;
    emitCombatEvent('onCrit', {
      get, set, battle, self: auteur, sink: (entree) => log.push(entree),
      triggerCtx: { victim: cible, weapon: arme, location: lieu, woundsDealt, ...(arme && faitsDeLArmeAdverse(arme, get().catalogue)), origine, sansBlessureCritique: issue === 'aucune' },
    });
  };
}

/** Fabrique de cibles d'aire pour le combat COURANT (terre = rayon métrique à l'échelle de la scène ;
 *  navire = équipage exposé via `crewIds`) — SOURCE UNIQUE de la résolution `crewOf`, partagée par l'aire du
 *  tir individuel (`applyAttackResult`) ET le PILONNAGE INDIRECT (`poserLePointDImpact`). Évite la re-duplication. */
export function battleAreaTargets(get: Get): (qualite: ResolvedQuality) => AreaTargets {
  const { battle, scene } = get();
  const combat = garanti(battle, 'aire', 'combat en cours');
  return areaTargets(scene, combat.combatants, echelleDe(scene), (ship) => (ship.crewIds ?? []).map((id) => inBattleId(combat, id)).filter((c): c is Combatant => !!c));
}

/** Rayon (cases) de l'aire d'une pièce indirecte servie par `gunner` (munition CHARGÉE prise en compte —
 *  l'Explosion vient de la bombe), à l'échelle de la scène. Sert à dimensionner le placeur de case. */
export function siegeBlastRadiusTiles(resolveTrapping: TrappingResolver, gunner: Combatant, weapon: Weapon, scene: Scene | null, cat: Catalogue = catalogueDuProcessus()): number {
  const ammo = tireSesMunitions(gunner) ? loadedAmmo(resolveTrapping, gunner, weapon, cat) : undefined;
  const eff = ammo ? weaponWithAmmo(weapon, ammo, cat) : weapon;
  return Math.max(0, ...resolveQualities(eff, cat).filter((r) => r.caps?.explosion || r.caps?.areaFire).map((r) => blastRadiusTiles(r, echelleDe(scene))));
}

/**
 * POUSSE l'étape de SAUVEGARDE (#1508) — FABRIQUE UNIQUE des chemins de touche
 * (coup physique, Projectile magique et Sort non projectile, ADE II 04 l.479) : même étape, même lecture, un seul endroit à changer.
 *
 * AUCUNE gate de possession sur le TIRAGE, comme pour la table d'un Critique : l'étape est poussée pour
 * TOUT porteur (héros, PNJ, démon) et c'est le SOCLE qui décide de la fenêtre — un porteur qu'aucun siège
 * humain ne tient voit son dé résolu D'OFFICE et franchi, visible au bilan.
 *
 * GRAPPE : un seul dé ouvert à la fois (`seuils[0]`), le suivant n'étant poussé par l'applier que si
 * celui-ci a RATÉ (LDB 85 l.98 / l.278 : chaque Trait offre SA sauvegarde, aucune n'est mintée d'avance).
 */
function pousserSauvegarde(set: SetFn, porteurId: string, seuils: SeuilDeSauvegarde[], suite: SauvegardeSuite): void {
  pushDie(set, {
    id: `sauvegarde-${porteurId}`,
    kind: 'sauvegarde',
    label: tr('step.sauvegarde'),
    icon: 'journal/critique',
    spec: { n: 1, sides: seuils[0].faces },
    actorId: porteurId,
    seuil: seuils[0],
    wardSave: { seuils, suite },
  }, revealPurpose('sequence', false));
}

/** POUSSE l'étape du dé que l'objet porté `absorption.objet` retranche des Blessures du coup de `suite`, tiré par son
 *  porteur. ADE II 04 l.481 */
function pousserAbsorption(set: SetFn, porteurId: string, { objet, dice }: AbsorptionDUnObjet, suite: SauvegardeSuite): void {
  pushDie(set, {
    id: `absorption-${porteurId}`, kind: 'absorption', icon: 'journal/critique',
    label: tr('step.absorption', { objet: dataLabel(objet.label) }),
    spec: dice, actorId: porteurId, absorption: { objet: objet.uid, suite },
  }, revealPurpose('sequence', false));
}

/** RÉ-ENTRE dans le site qu'une fenêtre de la cible (sauvegarde, Destin avant les Dégâts, absorption) avait suspendu, avec sa
 *  décision. La décision voyage sur la TOUCHE elle-même (`AttackResult.sauvegarde`, `AttackResult.destin`, et leurs jumeaux
 *  `ToucheDeProjectile.sauvegarde`, `ToucheDeProjectile.destin`, jumeaux des
 *  `critiques: DecisionDeCritique[]` de la ré-entrée) : elle survit ainsi à la fenêtre SUIVANTE (Déviation Critique), qui
 *  repasse par le registre sans rejouer de dé ni de choix. */
export function reprendreApresSauvegarde(get: Get, set: SetFn, suite: SauvegardeSuite, decision: Pick<AttackResult, 'sauvegarde' | 'destin' | 'absorption'>): EntreeDuJournal[] {
  if (suite.mode === 'sort') {
    const [caster, cible] = [actorIn(get(), suite.sort.casterId), actorIn(get(), suite.sort.targetId)];
    if (!caster || !cible) return [entreeDeConsequencePerdue({ entite: { kind: 'sort', id: suite.sort.spell.id } }, 'cible')];
    return appliquerLeSortSurCible(get, set, caster, cible, { ...suite.sort, ...(decision.sauvegarde ? { sauvegarde: decision.sauvegarde } : {}), ...(decision.destin ? { destin: decision.destin } : {}) });
  }
  if (suite.mode === 'manoeuvre') return appliquerLaManoeuvreSurCible(get, set, { ...suite.touche, ...(decision.destin ? { destin: decision.destin } : {}) });
  if (suite.mode === 'projectile') {
    const appliquee = appliquerToucheDeProjectile(get, set, { ...suite.touche, ...decision });
    // La reprise JOUE ce que l'appelant avait DÉCLARÉ : le rebond relit les PB FRAIS de la cible — un
    // coup IGNORÉ par la sauvegarde (`LDB 85 l.98`) n'a réduit personne, il ne rebondit pas. Une
    // Déviation Critique enchaînée ici le remporte dans SA charge : c'est elle qui le jouera.
    if (appliquee.issue !== 'appliquee') return appliquee.lignes;
    return [...appliquee.lignes, ...jouerLeRebond(get, set, suite.touche, appliquee.blessures)];
  }
  resumeMeleeAfterSuspension(get, set, suite.attackerId, suite.targetId, suite.weapon,
    { ...suite.res, ...decision }, suite.suite ? { suite: suite.suite } : {});
  return [];
}

/** Ce que le plan des Blessures critiques d'un coup lit — arme ou Projectile. */
interface PlanDesCritiques {
  attacker: Combatant;
  target: Combatant;
  /** Le coup que la fenêtre suspend, et que sa reprise ré-entre. */
  coup: CoupSuspendu;
  /** Les décisions déjà tranchées (reprise). */
  decides: readonly DecisionDeCritique[];
}

/** L'arme du coup, absente d'un Projectile magique. */
const armeDuCoup = (coup: CoupSuspendu): Weapon | undefined => {
  if (coup.mode === 'marin') return armeDuCoup(coup.coupDuMarin);
  return coup.mode === 'melee' ? coup.weapon : undefined;
};

const libelleDuCoup = (coup: CoupSuspendu): string | undefined => {
  if (coup.mode === 'marin') return libelleDuCoup(coup.coupDuMarin);
  return coup.mode === 'melee' ? coup.weapon?.label : coup.touche.spell.label;
};

/**
 * LES BLESSURES CRITIQUES D'UN COUP, PLANIFIÉES (#1426 ; #1595 c.6220635824) — UNE fenêtre par Blessure
 * critique : le d100 de SÉVÉRITÉ (LDB 18) et la décision Dévier/Subir (LDB 63 l.30) sont la MÊME étape. Le
 * compte se refait à chaque entrée APRÈS les Déviations déjà tranchées (LDB 63 l.32) : Dévier la première
 * peut faire naître le dépassement (LDB 18 l.17). Rien n'est muté avant la dernière décision. Rend le plan
 * complet, ou `null` quand une fenêtre a SUSPENDU le coup — sa reprise ré-entre avec une décision de plus.
 *
 * AUCUNE gate de possession sur le TIRAGE : l'étape est poussée pour TOUT porteur, et c'est le SOCLE qui
 * décide de la fenêtre au rang du curseur (`cascade.poserLeCurseur`). La DÉCISION Dévier/Subir, elle, est
 * gatée par `tenuParUnHumain` (LDB 63 l.30) : sans humain, l'automate tranche AVANT toute poussée.
 * `critSeverityInSeam` : sous la variante Aux Armes la sévérité se résout sur les tables AA, non déclarées
 * en étapes — l'étape n'y porte que la décision, sur un Critique tiré au mint.
 */
function planifierLesCritiques(get: Get, set: SetFn, p: PlanDesCritiques): { plan: DecisionDeCritique[]; compte: CompteDuCoup } | null {
  const { target } = p;
  const s = get();
  if (coupATirer(p.coup)) {
    pousserLaNouvelleLocalisation(get, set, target, 'localisationDuCoup', { coupALocaliser: { ...p.coup, attackerId: p.attacker.id, targetId: target.id } });
    return null; // suspendu — la résolution part de l'applier 'localisationDuCoup'
  }
  const { plan, compte, fenetre } = deroulerLesCritiques(s, p, s.catalogue);
  if (!fenetre) return { plan, compte };
  const { entree, lieu: cloc, deviable, twice } = fenetre;
  const severite = severiteDesCritiquesDe(armeDuCoup(p.coup), cloc, s.catalogue);
  const charge = { attackerId: p.attacker.id, targetId: target.id, decides: plan };
  if (critSeverityInSeam(!!twice, s.catalogue)) {
    pushDeviationStep(get, set, {
      targetId: target.id, offerte: deviable,
      severite: {
        decl: critSeverityDecl(target, cloc, entree.overkill, !!twice, s.catalogue, severite),
        charge: { ...p.coup, ...charge, location: cloc, overkill: entree.overkill, origine: entree.origine, twice, severite },
        label: stepPrecision(tr('step.blessureCritique'), locationLabel(cloc, target.bodyShape)),
      },
    }, s.catalogue);
    return null; // suspendu — la résolution part de l'applier 'deviation'
  }
  const crit = resolveCritSeverity(target, cloc, entree.overkill, twice, undefined, { get, choisit: p.attacker.id, severite }).crit;
  const reveal = previewCritEntry(target, crit, entree.origine, { attackerId: p.attacker.id, weapon: libelleDuCoup(p.coup) });
  pushDeviationStep(get, set, { targetId: target.id, offerte: true, pretire: { ...p.coup, ...charge, crit, reveal, resumeAfter: true } }, s.catalogue);
  return null; // suspendu — la résolution part de l'applier 'deviation'
}

/** Le coup `coup` doit-il encore tirer sa nouvelle Localisation ? LDB 18 l.53 ; AA 07 l.32 */
function coupATirer(coup: CoupSuspendu): boolean {
  const touche = coup.mode === 'marin' ? coup.coupDuMarin : coup;
  return localisationATirer(touche.mode === 'melee' ? touche.res : { hit: !!touche.touche.mres.hit, critLocation: touche.touche.critLocation });
}

/** La touche `touche`, sa nouvelle Localisation tombée sur `critLocation`. */
function toucheLocalisee<T extends CoupDeTouche>(touche: T, critLocation: HitLocation): T {
  return touche.mode === 'melee' ? { ...touche, res: { ...touche.res, critLocation } } : { ...touche, touche: { ...touche.touche, critLocation } };
}

/** Pousse le tirage de la nouvelle Localisation de `porteur` sur la table de sa forme, à l'étape `kind` dont l'applier
 *  reprend ce que `meta` a suspendu. Rend l'id de l'étape. LDB 18 l.53 ; AA 07 l.32 ; CRB 038 l.51 */
function pousserLaNouvelleLocalisation(
  get: Get, set: SetFn, porteur: Combatant, kind: 'localisationDuCoup' | 'localisationDuCritiqueSansTouche' | 'localisationDeCritique',
  meta: CascadeStep['meta'], tableId = tableDeLocalisation(porteur.bodyShape ?? 'humanoide', get().catalogue),
): string {
  let id = '';
  pushStep(set, (index) => tableStep({
    id: (id = `${kind}-${porteur.id}-${index}`), kind, label: tr('step.localisation'), icon: 'journal/critique', actorId: porteur.id,
    table: { tableId }, stake: combatStakeRef('critique-localisation', undefined, get().catalogue), meta: { ...meta, differeLaSuite: true },
  }), revealPurpose('sequence', false));
  return id;
}

/** La première fenêtre du déroulé : la Blessure critique de rang `plan.length`, sa Localisation, la Déviation offerte, la
 *  garde de sa sévérité (`gardeDuCritique`). */
interface FenetreDuPlan { entree: CompteDuCoup['compte']['critiques'][number]; lieu: HitLocation; deviable: boolean; twice: DeviationCtx['critTwice'] }

/** LE DÉROULÉ des Blessures critiques d'un coup jusqu'à sa première fenêtre, sans rien pousser ni muter : le compte
 *  après les Déviations décidées (`recompteurDuCoup`), les Déviations de l'automate, les entrées sans fenêtre. PUR ;
 *  partagé par le plan (`planifierLesCritiques`) et la prévision (`faitsAuJet`). LDB 18 l.53 ; LDB 63 l.30, l.32 ;
 *  LDB 60 l.50 ; #1595 c.6228496170 Q1. */
function deroulerLesCritiques(s: Jeu, p: PlanDesCritiques, cat: Catalogue): { plan: DecisionDeCritique[]; compte: CompteDuCoup; fenetre: FenetreDuPlan | null } {
  const { target } = p;
  const regime = regimeDePorteur(target, cat);
  const tenu = tenuParUnHumain(s, target.id);
  const recompter = recompteurDuCoup(p.attacker, target, p.coup, cat);
  const plan: DecisionDeCritique[] = [...p.decides];
  const devies = (): number => plan.filter((d) => d.deviation === 'devier').length;
  const subieLetale = (): boolean => plan.some((d) => d.deviation !== 'devier' && !!d.crit?.critique.mortelle); // LDB 18 l.53
  let compte = recompter(devies());
  for (; compte.compte.critiques[plan.length] && !subieLetale(); compte = recompter(devies())) {
    const entree = compte.compte.critiques[plan.length];
    const lieu = estUnCoupCritique(entree.origine) ? compte.lieuDuDouble ?? compte.lieu : compte.lieu;
    // La casse suit le Coup Critique : l'entrée qui le porte voit encore sa pièce (`appliquerLesCritiques`).
    const casse = compte.coupCritique && !compte.compte.critiques.slice(plan.length).some((c) => estUnCoupCritique(c.origine));
    const devie = apresDeviations(target, lieu, devies(), { casse }, cat);
    const deviable = regime.fenetre && !!regleActive('combat-deviation-critique', cat) && deviatableArmourAt(devie, lieu, cat);
    const twice = gardeDuCritique(p.attacker, armeDuCoup(p.coup), devie, lieu, cat);
    if (deviable && !tenu) { plan.push({ deviation: 'devier', auto: true }); continue; }
    if (!regime.fenetre || !(deviable || critSeverityInSeam(!!twice, cat))) { plan.push({}); continue; }
    return { plan, compte, fenetre: { entree, lieu, deviable, twice } };
  }
  return { plan, compte, fenetre: null };
}

/** L'Atout Taille entame l'armure du coup : LDB 62 l.307. */
const entameLArmure = (res: AttackResult, arme: Weapon, cat: Catalogue): boolean =>
  toucheAvecPrise(res) && hasQuality(res.retenu ? profilDuCoup(arme, true, cat) : arme, 'taille', cat);

/**
 * LES FAITS AU JET d'une touche d'arme (#4574), ceux que son application posera. La touche passe d'abord par les
 * modificateurs de touche sans rien écrire (`toucheAuJet`), puis par l'Empoignade déclarée (`coupAApplique`) : sa
 * Localisation, les Blessures que la cible perdra et l'armure qu'entame l'Atout Taille, lus du déroulé de ses Blessures
 * critiques (`deroulerLesCritiques`) sur une copie de la cible, les Blessures d'un tiers qui encaisse à sa place, puis
 * son Avantage (`avantagesAuJet`). Une Déviation qu'un humain tranche borne la touche à sa Localisation ; un dé de
 * sauvegarde ou une nouvelle Localisation à tirer, ou un Destin à trancher, la borne aussi, avec l'Avantage de la touche seul. Une mort automatique perd les Blessures
 * courantes. PUR. LDB 13 l.161 ; LDB 14 l.159 ; LDB 16 l.113 ; LDB 18 l.53 ; LDB 60 l.50 ; LDB 62 l.307 ;
 * LDB 63 l.30, l.32 ; LDB 85 l.98, l.278 ; LDB 43 l.107.
 */
export function faitsAuJet(
  s: Jeu & Partial<CatalogueDeLaPartie>, jete: AttackResult, arme: Weapon, attaquant: Combatant, cible: Combatant,
  grapple: boolean | undefined, differe: boolean,
): FaitApplique[] {
  const cat = catalogueDu(s);
  const blessures = (c: Combatant, n: number): FaitApplique[] => (n > 0 ? [{ genre: 'blessures', cible: c.id, camp: campOf(c), valeur: -n }] : []);
  const localisation = (valeur: HitLocation): FaitApplique => ({ genre: 'localisation', cible: cible.id, camp: campOf(cible), valeur });
  const touche = toucheAuJet(s, { attacker: attaquant, target: cible, weapon: arme, attaque: arme.type === 'melee' ? 'melee' : 'distance', res: jete, differe });
  const res = coupAApplique(touche.res, grapple, cible);
  if (touche.suspendu || (localisationATirer(res) && !res.autoKill)) {
    const avantage = res.hit && res.autoKill ? [] : avantageDuCoup('touche', res, arme, attaquant, cible, etatDAvantage(s.battle, attaquant, cible), differe, cat).faits;
    const { lieu, lieuATirer } = compteDuCoup(res, arme, attaquant, cible, 0, cat);
    return [...(res.hit && !lieuATirer ? [localisation(lieu)] : []), ...avantage];
  }
  if (res.hit && res.autoKill) return [localisation(res.location ?? 'corps'), ...blessures(cible, cible.wounds.current)];
  const tiers = touche.encaisses.flatMap(({ porteur, pb }) => blessures(porteur, Math.min(pb, porteur.wounds.current)));
  const p: PlanDesCritiques = {
    attacker: attaquant, target: cible, coup: { mode: 'melee', weapon: arme, res },
    decides: [],
  };
  let d = deroulerLesCritiques(s, p, cat);
  for (; d.fenetre && !d.fenetre.deviable; d = deroulerLesCritiques(s, { ...p, decides: [...d.plan, {}] }, cat));
  const aTirer = { ...d.compte.compte, critiques: d.compte.compte.critiques.filter((_, i) => d.plan[i]?.deviation !== 'devier') };
  const avantages = avantagesAuJet(s.battle, res, arme, attaquant, cible, aTirer, differe, cat);
  if (!res.hit) return avantages;
  const { compte, lieu, coupCritique } = d.compte;
  if (d.fenetre) return [localisation(lieu), ...tiers, ...avantages];
  const devies = d.plan.filter((x) => x.deviation === 'devier').length;
  const taille = entameLArmure(res, arme, cat)
    ? damageArmour(structuredClone(apresDeviations(cible, lieu, devies, { casse: coupCritique }, cat)), lieu, cat)
    : null;
  return [localisation(lieu), ...blessures(cible, Math.min(compte.blessures, cible.wounds.current)), ...(taille ? [taille] : []), ...tiers, ...avantages];
}

/** Ce que l'application des Blessures critiques planifiées lit. */
interface ApplicationDesCritiques {
  get: Get;
  set: SetFn;
  target: Combatant;
  compte: CompteDuCoup;
  plan: readonly DecisionDeCritique[];
  log: EntreeDuJournal[];
  ctx: Omit<DeviationCtx, 'critTwice' | 'severite'>;
  auteur: Combatant | undefined;
  arme?: Weapon;
  /** Le porteur AVANT les Blessures du coup (restauration Destin, LDB 17 l.32). */
  avantLeCoup: Combatant;
  /** Le jet de toucher (révélation d'une Déviation de l'automate). */
  roll: number;
  /** Après une Blessure critique INFLIGÉE (Frappe blessante, `onCrit`). */
  apres?: (issue: IssueDuCritique, origine: OrigineCritique, lieu?: HitLocation) => void;
}

/** APPLIQUE le plan des Blessures critiques d'un coup, Blessures du coup déjà retirées : Mort subite, puis
 *  chaque décision dans l'ordre — Dévier (LDB 63 l.30 ; son échec applique la Blessure) ou Subir —, la
 *  casse de la pièce Bâclée après le Coup Critique. S'arrête à la première Blessure létale (LDB 18 l.53).
 *  Rend le d100 nu du tableau du Coup Critique, quand une table l'a tiré : LDB 10 l.773 ; LDB 18 l.53.
 *  Rend `infligees`, le nombre de Blessures critiques appliquées : LDB 63 l.30, l.32. */
function appliquerLesCritiques(a: ApplicationDesCritiques): { lancerDuTableau?: number; infligees: number } {
  const { target, log, ctx } = a;
  const cat = a.get().catalogue;
  const { compte, lieu: touche, lieuDuDouble, coupCritique } = a.compte;
  const heroConcerne = target.kind === 'heros' || ctx.attackerKind === 'heros';
  const suspendreSesEtapes = releverLesEtapesDuCoup(a.get, a.set, target.id, a.avantLeCoup);
  if (compte.mortSubite) appliquerMortSubite(target, a.auteur?.id ?? null, log, cat);
  // LDB 60 l.50 ; #1595 c.6225326419 : la casse suit le Coup Critique, dévié, subi ou ignoré.
  let bacle = coupCritique;
  const casse = (): void => { if (bacle) breakBacleArmour(target, lieuDuDouble ?? touche, log, cat); bacle = false; };
  if (!compte.critiques.some((c) => estUnCoupCritique(c.origine))) casse();
  let issue: IssueDuCritique | undefined;
  let lancerDuTableau: number | undefined;
  let infligees = 0;
  // CRB 038 l.53+72
  const garde = (lieu: HitLocation): DeviationCtx['critTwice'] => gardeDuCritique(a.auteur, a.ctx.weaponObj, target, lieu, cat);
  const crb = jeuDeCritique(!!garde(touche), cat) === 'crb';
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
      issue = applyCritAndFinalize(a.get, a.set, target, lieu, entree.overkill, entree.origine, log, { ...ctx, critTwice: garde(lieu), severite: severiteDesCritiquesDe(ctx.weaponObj, lieu, cat) }, a.auteur, a.avantLeCoup, decision.crit, !!decision.crit && !!decision.deviation, (crit) => { if (coupCritiqueEntree) lancerDuTableau = crit.naturel; }, finsDuCoup, plaies);
      a.apres?.(issue, entree.origine, lieu);
      if (issue !== 'aucune') infligees++;
    }
    if (coupCritiqueEntree) casse();
  }
  if (finsDuCoup) {
    if (issue === 'letale') for (const fin of finsDuCoup.fins) fin.pertes = [];
    finirLesCritiques(a.get, a.set, target, finsDuCoup, log);
  }
  suspendreSesEtapes();
  return lancerDuTableau == null ? { infligees } : { lancerDuTableau, infligees };
}

/** Ce que lit l'encaissement d'un coup d'arme planifié. */
interface EncaissementDuCoup {
  coup: CoupSuspendu;
  get: Get;
  set: SetFn;
  auteur: Combatant;
  cible: Combatant;
  compte: CompteDuCoup;
  plan: readonly DecisionDeCritique[];
  log: EntreeDuJournal[];
  ctx: ApplicationDesCritiques['ctx'];
  /** Le jet de toucher (révélation d'une Déviation de l'automate). */
  roll: number;
  arme?: Weapon;
  /** La cible avant toute écriture du coup sur elle (`instantaneAvantLeCoup`, LDB 17 l.32). */
  avantLeCoup: Combatant;
}

/** Les Blessures d'un coup d'arme, puis ses Blessures critiques planifiées, sur la cible : LDB 13 l.161 ;
 *  LDB 18 l.53 ; AA 07 l.25. */
function encaisserLeCoup(e: EncaissementDuCoup): { lancerDuTableau?: number; infligees: number } {
  const { get, set, cible, log, avantLeCoup } = e;
  const { lieu, compte: { blessures } } = e.compte;
  const currentBefore = cible.wounds.current;
  const ctx: DeviationCtx = { ...e.ctx, ...(e.arme ? { weaponObj: e.arme } : {}), woundsDealt: blessures };
  log.push(...preEncaisser(cible, lieu, blessures, e.coup, e.auteur.id, critiqueDeMagie(get(), ctx, cible), get().catalogue));
  const applique = appliquerLesCritiques({
    get, set, target: cible, compte: e.compte, plan: e.plan, log, ctx, auteur: e.auteur, avantLeCoup, roll: e.roll,
    apres: apresLeCritiqueDe({ get, set, auteur: e.auteur, cible, lieu, log, ctx }),
  });
  if (regimeDePorteur(cible, get().catalogue).clore) cloreLeCoup(get, cible, e.auteur.id, currentBefore, log);
  return applique;
}

/** La perte `perte` hors d'un coup, puis ses Blessures critiques à sa Localisation, sans Déviation ; rend les Blessures
 *  perdues. #5173 c.7261759180 Q1 ; LDB 18 l.17, l.53 ; LDB 63 l.30 ; CRB 038 l.9. `avantLeCoup` : le porteur avant
 *  toute écriture de la source de la perte (`instantaneAvantLeCoup`, LDB 17 l.32). */
export function perdreDesBlessures(
  get: Get, set: SetFn, porteur: Combatant, perte: PerteHorsCoup, log: EntreeDuJournal[], avantLeCoup: Combatant,
): number {
  const { blessures, lieu } = perte;
  const coup = { coupCritique: null, prise: true, current: porteur.wounds.current };
  const cat = get().catalogue;
  const relance = relanceLaLocalisation(porteur, coup, undefined, cat);
  const compte = sansLesCritiquesIgnores(
    critiquesDuCoup(porteur, { ...coup, touche: false, relance, blessures, critiqueAZero: perte.critiqueAZero }, undefined, cat),
    0, () => ({ cible: porteur, lieu }), cat, // `jet` : un `jetImpair` exige un Coup critique, `coupCritique` est nul
  );
  const perdues = loseWounds(porteur, blessures, perte.auteur, log, perte.mitigation, cat, undefined, perte.source);
  appliquerLesCritiques({
    get, set, target: porteur, compte: { compte, lieu, coupCritique: false }, plan: compte.critiques.map(() => ({})), log, ctx: {},
    auteur: undefined, avantLeCoup, roll: 0, // `roll` : lu par la seule Déviation, qu'aucune décision ne porte
  });
  return perdues;
}

/** Le coup dévié, relu quand le dé de la pièce de `porteur` à `lieu` rend `usee` : les Blessures et la Blessure critique que
 *  ce Dégât de plus ajoute au compte du coup (`recompteurDuCoup`), Déviation comprise. Le compte part du porteur d'avant le
 *  coup et des Dégâts que son armure a pris depuis. LDB 63 l.30, l.32 ; ADE3 27 l.25 */
export function recompterLeCoupDevie(get: Get, set: SetFn, porteur: Combatant, lieu: HitLocation, { avantLeCoup, ctx }: CoupDevie, log: EntreeDuJournal[]): void {
  if (!ctx.coup || porteur.dead) return;
  const cat = get().catalogue;
  const auteur = garanti(porteurParId(get(), garanti(ctx.attackerId, porteur.id, 'auteur du coup dévié')), porteur.id, 'auteur du coup dévié');
  const pris = (c: Combatant): number => (c.items ?? []).reduce((n, i) => n + (i.usure?.[lieu] ?? 0), 0);
  const usures = pris(porteur) - pris(avantLeCoup);
  const recompter = recompteurDuCoup(auteur, avantLeCoup, ctx.coup, cat);
  const [avant, apres] = [recompter(usures - 1, true), recompter(usures, true)];
  const blessures = apres.compte.blessures - avant.compte.blessures;
  loseWounds(porteur, blessures, auteur.id, log, null, cat);
  const critiques = [...apres.compte.critiques];
  for (const { origine } of avant.compte.critiques) critiques.splice(critiques.map((c) => c.origine).lastIndexOf(origine), 1);
  const [entree] = critiques;
  const loc = entree && estUnCoupCritique(entree.origine) ? apres.lieuDuDouble ?? apres.lieu : apres.lieu;
  const deviable = !!entree && regimeDePorteur(porteur, cat).fenetre && !!regleActive('combat-deviation-critique', cat) && deviatableArmourAt(porteur, loc, cat);
  if (deviable && tenuParUnHumain(get(), porteur.id)) {
    const critTwice = gardeDuCritique(auteur, armeDuCoup(ctx.coup), porteur, loc, cat);
    const { crit } = resolveCritSeverity(porteur, loc, entree.overkill, critTwice, undefined, { get, choisit: ctx.attackerId });
    const etapeId = pushDeviationStep(get, set, { targetId: porteur.id, offerte: true, pretire: {
      mode: 'self', attackerId: auteur.id, targetId: porteur.id, location: loc, crit, origine: entree.origine, overkill: entree.overkill,
      reveal: previewCritEntry(porteur, crit, entree.origine, ctx), resumeAfter: true, ctx: { ...ctx, critTwice },
    } }, cat);
    suspendreLeCritique(set, etapeId, porteur.id, avantLeCoup);
    return;
  }
  const { coup } = ctx;
  appliquerLesCritiques({
    get, set, target: porteur, log, ctx, auteur, avantLeCoup, roll: (coup.mode === 'melee' ? coup.res.attackerRoll : coup.touche.mres.roll) ?? 0,
    compte: { ...apres, coupCritique: false, compte: { ...apres.compte, critiques, mortSubite: apres.compte.mortSubite && !avant.compte.mortSubite } },
    plan: critiques.map(() => (deviable ? { deviation: 'devier', auto: true } : {})),
    apres: apresLeCritiqueDe({ get, set, auteur, cible: porteur, lieu: loc, log, ctx: { weaponObj: coup.weapon, woundsDealt: blessures } }),
  });
}

/** La Blessure critique illusoire que le Sort `sort` fait croire à `porteur` à `lieu` : tirée à son tableau, ses États et ses
 *  séquelles partent avec lui. RM 48 l.403-405 */
function croireLeCritique(get: Get, set: SetFn, porteur: Combatant, lieu: HitLocation, { sauf, mortelle, sort }: IllusionDeCritique, log: EntreeDuJournal[]): void {
  const cat = get().catalogue;
  const { crit } = resolveCritSeverity(porteur, lieu, 0, undefined, undefined, { get });
  const ctx: OpsCtx = {
    ...sort, idNeuf: get().forgerUnId, now: get().gameTime, location: lieu, auteurId: null, catalogue: cat,
    ...(crit.membreAleatoire ? { membreAleatoire: crit.membreAleatoire } : {}),
  };
  const rounds = sort.defaultDurationRounds;
  const { immediates, auxDes } = partagerLesOpsDuCritique(porteur, crit.critique.mortelle
    ? [{ op: 'condition', id: mortelle, carried: true, sansSuite: true }]
    : opsIllusoires(crit.ops, sauf, rounds), ctx);
  log.push({ sorte: 'critique', critique: crit.critique }, ...applyOps(porteur, immediates, ctx));
  if (crit.critique.mortelle) return;
  log.push(...poserDesSequellesPassageres(porteur, crit.traumas, durationFromCtx(ctx), crit.label, sourceDuCtx(ctx)));
  if (porteur.items?.length) recomputeLoadout(porteur, cat);
  if (auxDes.length) ouvrirLesDes(get, set, porteur, auxDes, ctx);
  if (crit.testFlow) routeTriggeredTest(get, set, porteur, porteur, reecrireLesOps(crit.testFlow, (o) => opsIllusoires([o], sauf, rounds)), ctx);
}

/** La Blessure critique que `voulu` impose à `porteur` à `lieu`, nommée ou tirée à son tableau modifié, sauf si l'armure
 *  l'ignore. ADE II 04 l.343 ; AA 12 l.57 ; AA 10 l.397 */
function imposerLeCritique(get: Get, set: SetFn, porteur: Combatant, lieu: HitLocation, { illusion, ...voulu }: CritiqueVoulu, log: EntreeDuJournal[]): void {
  const cat = get().catalogue;
  if (illusion) return croireLeCritique(get, set, porteur, lieu, illusion, log);
  if (critiqueIgnore({ origine: 'imposee', relance: false }, 0, porteur, lieu, cat)) ecarterLeCritique(porteur, lieu, log, cat);
  else applyCritAndFinalize(get, set, porteur, lieu, 0, 'imposee', log, voulu, undefined, instantaneAvantLeCoup(porteur));
}

/** La Blessure critique qu'une règle impose à `porteur` hors d'un coup, sans Déviation, à une Localisation imposée ou
 *  tirée (une jambe, un membre, ou toute la table), son tableau modifié de sa `severite` ; la séquence qu'elle ouvre hors
 *  combat et qu'aucun siège ne tient se joue d'office (`ouvrirAuSlotLibre`). CRB 037 l.45 ; DSLF 090 l.11,
 *  l.31 ; LDB 63 l.30 ; AA 12 l.57 */
export function subirUneBlessureCritique(
  get: Get, set: SetFn, porteur: Combatant, { lieu, severite, entree, illusoire }: Extract<GameOp, { op: 'blessureCritique' }>, log: EntreeDuJournal[], sort: SortDeLIllusion,
): void {
  if (porteur.dead) return;
  if (severite === 'prixDeLObjet') throw new Error(`Blessure critique de « ${porteur.label} » au prix d’un objet qu’aucune composition n’a figé (flowDeLActivite).`);
  const voulu: CritiqueVoulu = { ...(severite === undefined ? {} : { severite }), ...(entree === undefined ? {} : { entree }), ...(illusoire ? { illusion: { ...illusoire, sort } } : {}) };
  if (lieu === 'corps') {
    imposerLeCritique(get, set, porteur, lieu, voulu, log);
    return;
  }
  ouvrirAuSlotLibre(get, set, () => pousserLaNouvelleLocalisation(get, set, porteur, 'localisationDeCritique', voulu, lieu === 'aleatoire' ? undefined : TABLES_DE_MEMBRE[lieu]));
}

/** Coup finalisé : Premier sang (#471), 0 PB → À Terre (LDB 18 l.15), puis levée des liens d'une cible hors
 *  de combat (LDB 13). */
function cloreLeCoup(get: Get, cible: Combatant, auteur: string, currentBefore: number, log: EntreeDuJournal[]): void {
  resolveFirstBlood(cible, auteur, get().battle?.victoryCondition, currentBefore - cible.wounds.current, log, get().catalogue);
  const consequences: Applique = [];
  if (cible.wounds.current <= 0 && !cible.dead) applyZeroWounds(cible, auteur, consequences, get().catalogue);
  log.push(...consequences);
  delierLeHorsDeCombat(get, cible);
}

/** Les liens de bataille d'une cible hors de combat, levés : LDB 13 ; l'Amour re-mesuré (LDB 21 l.75). */
function delierLeHorsDeCombat(get: Get, cible: Combatant): void {
  const battle = get().battle;
  if (!battle || !isOutOfAction(cible, get().catalogue)) return;
  clearEngagementOf(battle.combatants, cible.id);
  clearPsychOf(battle.combatants, cible.id);
  refreshAllDefendedPsych(battle.combatants);
}

/** Le journal d'un coup appliqué : sous bataille, son `battle.log`, Action scellée selon `acted` ;
 *  hors bataille, `journaliser` puis `touchActors` (le groupe muté en place). */
function journaliserLeCoup(get: Get, set: SetFn, battle: BattleState | null, lignes: CombatEvent[], acted: boolean): void {
  if (battle) set({ battle: { ...battle, acted, action: null, log: prolonger(get(), battle.log, lignes) } });
  else {
    journaliser(get, set, lignes.map((l) => l.entree));
    set(touchActors(get()));
  }
}

/** La touche du marin d'un Critique de coque à l'Équipage, calculée contre LUI depuis le coup qui porte le
 *  Critique : MDG 13 l.584 ; LDB 85 l.360-361 ; LDB 14 l.183 ; #1595 c.6228605059 (b). */
function naissanceDuCoupDuMarin(s: JeuAvecCatalogue, coup: CoupDeTouche, attaquant: Combatant, marin: Combatant): CoupDuMarin {
  const cat = catalogueDu(s);
  const qui = { attackerId: attaquant.id, marinId: marin.id };
  if (coup.mode === 'melee') {
    const { res, weapon } = coup;
    const jet = garanti(res.attackerDetail ?? res.jetDePiece, attaquant.id, "jet d'attaque du coup qui porte le Critique d'Équipage (MDG 13 l.584)");
    const resDuMarin = toucheAuJetPose(attaquant, marin, weapon, jet, res.netSL, { deFace: vientDeFace(s, attaquant, marin), catalogue: cat }, !!res.retenu, res.dmgProxy);
    return { ...qui, mode: 'melee', weapon, res: resDuMarin };
  }
  const { touche } = coup;
  const mres = evaluateMissile(attaquant, marin, touche.spell, touche.mres, undefined, touche.overcastDamageSteps, cat);
  return { ...qui, mode: 'projectile', touche: { ...touche, targetId: marin.id, mres, ...nouvelleLocalisationDuProjectile(touche, marin, cat), critiques: undefined } };
}

/** LE COUP ENCAISSÉ PAR LE MARIN d'un Critique de coque à l'Équipage (MDG 13 l.584), par le pipeline des
 *  Critiques du coup : compte, plan, application. Ré-entrant : `coup` est une donnée sérialisable, `decides`
 *  les Blessures critiques déjà tranchées. Rend les lignes du journal, ou `null` quand une fenêtre de Blessure
 *  critique du marin a SUSPENDU le coup (`CoupSuspendu` `marin`, LDB 63 l.30). */
function encaisserLeCoupDuMarin(get: Get, set: SetFn, coup: CoupDuMarin, decides: readonly DecisionDeCritique[]): EntreeDuJournal[] | null {
  const battle = get().battle;
  const attaquant = garanti(inBattleId(battle, coup.attackerId), coup.attackerId, "auteur du coup qui porte le Critique d'Équipage");
  const marin = garanti(inBattleId(battle, coup.marinId), coup.marinId, "marin d'un Critique d'Équipage (MDG 13 l.584)");
  const touche = coup.mode === 'melee'
    ? { hit: coup.res.hit, roll: coup.res.attackerRoll, arme: coup.weapon as Weapon | undefined, libelle: coup.weapon.label }
    : { hit: !!coup.touche.mres.hit, roll: coup.touche.mres.roll ?? 0, arme: undefined, libelle: coup.touche.spell.label };
  const lignes: EntreeDuJournal[] = [];
  if (!touche.hit) return lignes;
  const planifie = planifierLesCritiques(get, set, { attacker: attaquant, target: marin, coup: { mode: 'marin', coupDuMarin: coup }, decides });
  if (!planifie) return null;
  const perdues = Math.min(planifie.compte.compte.blessures, marin.wounds.current);
  if (perdues > 0) lignes.push(entreeDeFait(marin, { genre: 'blessures', cible: marin.id, camp: campOf(marin), valeur: -perdues }));
  encaisserLeCoup({
    get, set, auteur: attaquant, cible: marin, coup, compte: planifie.compte, plan: planifie.plan, log: lignes, roll: touche.roll, arme: touche.arme, avantLeCoup: instantaneAvantLeCoup(marin),
    ctx: { attackerId: attaquant.id, attackerKind: attaquant.kind, weapon: touche.libelle, ...(touche.arme ? { weaponObj: touche.arme } : {}), coup },
  });
  return lignes;
}

/** Le coup du contexte `ctx`, porté sur le navire, frappe `marin`, exposé : rend les lignes du journal, aucune quand une
 *  fenêtre de Blessure critique du marin le suspend. MDG 13 l.584 */
export function frapperLeMarin(get: Get, set: SetFn, ctx: DeviationCtx, marin: Combatant): EntreeDuJournal[] {
  const coup = garanti(ctx.coup, marin.id, "coup qui porte le Critique d'Équipage");
  const attaquant = garanti(inBattleId(get().battle, ctx.attackerId), ctx.attackerId, "auteur du coup qui porte le Critique d'Équipage");
  return encaisserLeCoupDuMarin(get, set, naissanceDuCoupDuMarin(get(), coup, attaquant, marin), []) ?? [];
}

/**
 * CE QUI FAIT DE CE COUP CE COUP, à son application.
 */
export interface ApplicationDuCoup {
  /** Les Blessures critiques du coup déjà tranchées à leur fenêtre, dans l'ordre (#1426 ; LDB 63 l.30) —
   *  posées par la seule reprise de la fenêtre. */
  critiques?: readonly DecisionDeCritique[];
  /** CE QUE L'APPELANT FERA APRÈS CE COUP (#1508) — les drapeaux qui font de ce coup CE coup (Avantage
   *  différé du Maniement de deux armes, Empoignade) et ce qui reste à jouer derrière lui (maillon de
   *  balayage, attaque gratuite, réaction de Porte-Bouclier). Donnée d'ENTRÉE : toute fenêtre ouverte
   *  ici l'emporte dans sa charge et la rend à la reprise, si bien qu'une fenêtre de plus ne la perd pas. */
  suite?: SuiteDeCoup;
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
  coup: ApplicationDuCoup = {},
): SignalDeSuite {
  const avant = comptePorteursDeSuite(get());
  const avaitLElan = elanDe(target) > 0;
  // CRB 087 l.40
  if (bouclierQuiCompte({ weapons: [weapon] }, undefined, 'melee', get().catalogue)) attacker.bouclierAFrappe = weapon.uid;
  const finale = dansUnEvenement(() => appliquerLaTouche(get, set, attacker, target, weapon, res, coup), true);
  if (!finale) return MAIN_RENDUE;
  const { suite } = coup;
  // LDB 10 l.773 ; LDB 13 l.123 ; CRB 037 l.11.
  if (suite?.secondeFrappe && finale.advantageTo === 'attaquant') { campGain(get, attacker, 1, weapon.type === 'melee' ? 'opposeDeMeleeGagne' : 'toucheSansOpposition'); attacker.gainedAdvThisRound = true; }
  // CRB 021 l.522
  const queue: QueueDuCoup = { attackerId: attacker.id, targetId: target.id, weapon, res: finale, ...(suite ? { suite } : {}), depuis: APRES_COUP[0], ...(avaitLElan ? { elanAvantLaTouche: true } : {}) };
  // L'application a poussé une étape qui attend (Test, choix) : l'après-coup est SA suite (#4011).
  if (comptePorteursDeSuite(get()) > avant) {
    confierLaSuite(set, [{ verbe: 'apresCoup', queue }]);
    return MAIN_RENDUE;
  }
  return jouerLApresCoup(get, set, queue) ? MAIN_RENDUE : undefined;
}

/** La défense de `defenseur` perdue dans la Compétence substituée `skillId` : chez tous les combattants, la Peur que
 *  l'action `leveSurEchec` de cette Compétence a causée de la part de `defenseur` prend fin. LDB 09 l.287 */
function leverLaPeurDeLAction(get: Get, defenseur: Combatant, skillId: string): EntreeDuJournal[] {
  const { battle, catalogue: cat } = get();
  const cause = entreeDe('skills', skillId, cat)?.combatSubstitute?.leveSurEchec;
  if (!battle || !cause) return [];
  return opsPsyDeLAction(get, battle, battle.combatants, { op: 'endPsych', type: { id: PSY.peur }, sourceId: defenseur.id, cause }, defenseur, cause.id);
}

/** L'op psychologique `op` de l'action `actionId` de `auteur`, appliquée à chacune des `cibles` : la pose d'Intimider et de
 *  Dresser, la levée de leur Peur. LDB 09 l.204, l.287 */
function opsPsyDeLAction(get: Get, battle: BattleState, cibles: readonly Combatant[], op: GameOp, auteur: Combatant, actionId: string): EntreeDuJournal[] {
  const cat = get().catalogue;
  return cibles.flatMap((c) => applyOps(c, [op], { idNeuf: get().forgerUnId, auteurId: auteur.id, tourDeLAuteur: tientLeTour(battle, auteur.id), source: { kind: 'action', id: actionId }, label: nomDe(auteur), catalogue: cat }));
}

/** Attaquer un allié lève de `auteur` ce qui tenait jusqu'à sa trahison (`ActiveEffect.regainDeFortune`). CRB 070 l.206 */
function leverParLaTrahison(get: Get, set: SetFn, auteur: Combatant, cible: Combatant): void {
  if (auteur.id === cible.id || cible.dead || campOf(auteur) !== campOf(cible)) return;
  const sortie: Applique = [];
  const leves = removeActiveEffects(auteur, (e) => e.regainDeFortune?.jusqua === 'intermedeOuTrahison', sortie, get().catalogue);
  if (leves.length) enfilerAuJournal(get, set, [...leves.map((e) => finDEffet(auteur, e)), ...sortie], auteur.id);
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
  const deferAttackerAdvantage = suite?.deferAttackerAdvantage;
  leverParLaTrahison(get, set, attacker, target);
  // SEAM du télégraphe (#1143) : cette fonction est l'entonnoir UNIQUE de résolution d'une attaque —
  // toutes ses sorties écrivent la ligne de journal du geste, que le bandeau prend alors. Le réticule
  // d'intention de l'attaquant n'a donc plus lieu d'être ici, quel que soit le chemin qui a mené à l'application.
  clearActorAim(get, set, attacker.id);
  // Sauvegardes SYNCHRONES « après la touche » en registre ordonné (noyau/combat/hitModifiers) :
  // 5 réveil d'un dormeur → 8 Bouclier anti-flèches → 10 sauvegarde « 1d10 ≥ Indice », UNIQUE (traits
  // propres ET Trait octroyé par un Dôme, RNG) → 20 Destin avant les Dégâts → 30 absorption d'un objet → 35 premier coup amorti → 40 Martyr → 50 mode de touche.
  // Chaque modifier RE-TESTE l'état courant de `res` et le TRANSFORME — ordre encodé par `order`.
  // Un modifier ne suspend RIEN lui-même : il DÉCLARE (`ouvrirSauvegarde`, `ouvrirLeDestin`), c'est ICI que la
  // fenêtre s'ouvre et la résolution se suspend, AUCUNE mutation de la cible avant (ni Empoignade, ni mort-auto, ni
  // Critique), exactement comme la fenêtre de Déviation ci-dessous ; sa reprise RÉ-ENTRE ici avec la décision portée
  // par la touche (`res.sauvegarde`, `res.destin`). LDB 85 l.98, l.278 ; LDB 47 l.410 ; CRB 025 l.25. autoKill et
  // l'offre de Déviation Critique restent INLINE ci-dessous. Les modifiers posent leurs incidents dans `res.incidents`
  // (journalisés par `coupApplique` en fin de coup).
  const laSuite = (courant: AttackResult): Extract<SauvegardeSuite, { mode: 'melee' }> => ({
    mode: 'melee', attackerId: attacker.id, targetId: target.id, weapon, res: courant,
    ...(suite ? { suite } : {}),
  });
  const apresModifiers = runHitModifiers({
    get, set, attacker, target, weapon, res, differe: !!deferAttackerAdvantage,
    attaque: weapon.type === 'melee' ? 'melee' : 'distance',
    ouvrirSauvegarde: (seuils, courant) => { pousserSauvegarde(set, target.id, seuils, laSuite(courant)); },
    ouvrirAbsorption: (absorption, courant) => { pousserAbsorption(set, target.id, absorption, laSuite(courant)); },
    ouvrirLeDestin: (courant) => {
      ouvrirLaFenetreDuDestin(get, set, { heroId: target.id, source: 'avantLesDegats', suite: laSuite(courant), cause: { genre: 'coup', assaillantId: attacker.id } });
    },
  });
  res = apresModifiers.res;
  // Une fenêtre déclarée a ARRÊTÉ la chaîne : aucun modifier d'ordre supérieur n'a muté quoi que ce soit. La
  // résolution repart de sa reprise, qui rejouera la chaîne ENTIÈRE une fois la touche connue.
  if (apresModifiers.suspendu) return null;
  acquerirLesCorruptions(get, set, target.id);
  // LDB 14 l.159.
  res = coupAApplique(res, suite?.grapple, target);
  // LDB 16 l.113 ; LDB 17 l.29
  if (res.hit && res.autoKill) {
    gacherLaVisee(get().battle, attacker, 'action', get().catalogue);
    if (weapon.type === 'melee' && !isInanimate(target)) engage(attacker, target); // Engagé symétrique (LDB 13 l.174-175) — jamais avec un objet INANIMÉ
    if (!isInanimate(target)) markAttacked(attacker, target); // trace orientée du Round (LDB 85 l.383, `agressifEnvers`)
    const surpris = retirerLEtat(target, COND.surpris, 1, get().catalogue); // LDB 16 l.139 ; LDB 85 l.43
    const avantLeCoup = instantaneAvantLeCoup(target);
    const mort: Applique = [];
    viderLesBlessures(target, attacker.id, mort, get().catalogue);
    finalizeHeroDeath(get, set, target, avantLeCoup, mort, attacker);
    delierLeHorsDeCombat(get, target);
    if (attacker.pos && target.pos) {
      set((s: Jeu) => avecLesCapsDuGeste(s, { [attacker.id]: facingToward(attacker.pos!, target.pos!, echelleDe(s.scene)), [target.id]: facingToward(target.pos!, attacker.pos!, echelleDe(s.scene)) }));
    }
    bus.emit(EVT.ANIM_ATTACK, { from: attacker.id, to: target.id, result: res, kind: 'melee', defense: 'aucune', weapon, parryWeapon: res.parryWeapon, creatureAttack: creatureAttackKind(weapon), coup: coupApplique(res) });
    const b = get().battle ? markActed(get, set) : null; // scellé AVANT la copie du journal (le déclencheur y pousse ses lignes)
    const log = [
      ev('attaque', coupSansDefense(attacker, target), attacker.id, target.id),
      ...evLines(surpris, 'information', target.id), ...evLines(mort, 'mort', target.id),
    ];
    journaliserLeCoup(get, set, b, log, true);
    bus.emit(EVT.SCENE_DIRTY);
    checkBattleOver(get, set);
    return res; // application complète (mort-auto) — non suspendu côté cascade d'attaque
  }
  // LES BLESSURES CRITIQUES DU COUP : `planifierLesCritiques`.
  const suspendu: CoupSuspendu = { mode: 'melee', weapon, res, ...(suite ? { suite } : {}) };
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
  if (suite?.enchainement?.mode !== 'apresCoup') {
    gacherLaVisee(get().battle, attacker, 'action', get().catalogue); // LDB 14 l.61 ; CRB 036 l.175
    if (attacker.nextActionPenalty) attacker.nextActionPenalty = undefined; // pénalité de Maladresse consommée par ce Test
  }

  if (weapon.type === 'melee' && !isInanimate(target)) engage(attacker, target); // Engagé symétrique sur toute attaque de mêlée (LDB 13 l.169-171) — jamais avec un objet INANIMÉ
  if (!isInanimate(target)) markAttacked(attacker, target); // trace orientée du Round (LDB 85 l.383, `agressifEnvers`) — tir compris
  // LDB 16 l.139 ; LDB 85 l.43. La passe qui achève la tentative, première ou reprise, avant l'instantané.
  const critLog: EntreeDuJournal[] = retirerLEtat(target, COND.surpris, 1, get().catalogue);
  const avantLeCoup = instantaneAvantLeCoup(target); // LDB 17 l.32 — avant Renversement, Empoignade et Blessures
  const suspendreSesEtapes = releverLesEtapesDuCoup(get, set, target.id, avantLeCoup);
  // Avantage de l'attaquant (LDB 13 l.123, étape « 1 : Lancer pour Toucher ») — crédité AVANT le bloc
  // Critique (LDB 13 l.177, après les étapes 2 et 3) : un déclencheur `onCrit` lit ainsi la MÊME réserve
  // que `onHit`, et l'offre à X Avantages qu'il pose (Taillade, AA 08 l.87) est abordable comme le store
  // l'entend à l'application (`spendableAdvantage` reste l'unique source des deux verdicts).
  const touche = avantageDuCoup('touche', res, weapon, attacker, target, etatDAvantage(get().battle, attacker, target), !!deferAttackerAdvantage, get().catalogue);
  appliquerLAvantage(get, touche.faits, [attacker, target]);
  critLog.push(...faitsDuRenversement(touche, [attacker, target]));
  if (touche.aGagne) attacker.gainedAdvThisRound = true;
  // LDB 14 l.159 — pose APRÈS `engage`.
  if (res.sansPrise === 'empoignade') {
    applyOps(target, reglesDEmpoignade(get().catalogue).init, { idNeuf: get().forgerUnId, caster: attacker, auteurId: attacker.id, source: GRAPPLE_SOURCE, catalogue: get().catalogue });
  }
  // `res` prend ensuite le compte de l'application ; le coup du contexte garde celui du jet (`recompterLeCoupDevie`).
  const ctxCrit: ApplicationDesCritiques['ctx'] = {
    attackerId: attacker.id, attackerKind: attacker.kind, weapon: weapon?.label, coup: { ...suspendu, res: { ...res } },
  };
  const { compte, lieu, coupCritique } = coupCompte;
  const { relance, blessures } = compte;
  if (res.hit && (blessures || compte.critiques.length || compte.mortSubite || coupCritique || plaieSurDegats(target, lieu, res))) {
    // LDB 13 l.161, l.183 ; LDB 18 l.53, l.55 ; AA 07 l.25 ; AA 10 l.105, l.114 ; MDG 13 l.656 ; MDG 12 l.232.
    if (relance) res.location = lieu;
    res.woundsLost = blessures;
    const { lancerDuTableau, infligees } = encaisserLeCoup({
      get, set, auteur: attacker, cible: target, coup: suspendu, compte: coupCompte, plan, log: critLog, ctx: ctxCrit, roll: res.attackerRoll, arme: weapon, avantLeCoup,
    });
    res.critiques = infligees;
    if (lancerDuTableau != null) res.lancerDuTableau = lancerDuTableau;
  }
  // LDB 14 l.3 ; LDB 13 l.183 ; CRB 036 l.72-74
  // (Pas de garde `deviation` : une 1ʳᵉ entrée qui SUSPEND (déviation) fait son early-return AVANT ce
  // bloc — la reprise « Dévier »/« Subir » l'exécute donc UNE seule fois.)
  if (res.defenderDetail && (weapon.type === 'melee' || jeuDeCritique(false, get().catalogue) === 'crb')) {
    const ad = res.attackerDetail;
    const dd = res.defenderDetail;
    // (a) Attaquant : Critique au jet mais échange PERDU (pas de touche) → le défenseur subit un Critique sec.
    if (ad && ad.success && isDoubleRoll(ad.roll) && !res.retenu && !res.hit && !isOutOfAction(target, get().catalogue)) {
      critLog.push(entreeDeGeste({ id: attacker.id, nom: nomDe(attacker) }, { verbe: 'placerUnCritique', cible: { id: target.id, nom: nomDe(target) }, circonstance: 'malgreLaDefaite' }));
      applyCoupCritiqueSec(get, set, target, ad.roll, 'double', { attackerId: attacker.id, weapon: weapon?.label, weaponObj: weapon }, critLog, attacker, avantLeCoup);
    }
    // (b) Défenseur : LDB 13 l.183 ; LDB 62 l.278. `res.parryWeapon` n'est posé qu'en Parade (finishMelee).
    if (dd.success && isDoubleRoll(dd.roll) && !isOutOfAction(attacker, get().catalogue) && res.parryWeapon) {
      acquerirLesCorruptions(get, set, attacker.id);
      const regime = hasBladeTrap(res.parryWeapon, get().catalogue);
      // CRB 086 l.270
      if (regime && weaponHasBlade(weapon) && (regime === 'opposeDeForce' || sizeGap(target.size, attacker.size, get().catalogue) >= 0)) {
        const pbt: PendingBladeTrap = { defenderId: target.id, attackerId: attacker.id, weapon, parryWeaponUid: res.parryWeapon.uid!, defSL: dd.sl, roll: dd.roll };
        proposerLePiegeALame(get, set, pbt, target, attacker, res.parryWeapon);
      } else {
        critLog.push(entreeDeGeste({ id: target.id, nom: nomDe(target) }, { verbe: 'placerUnCritique', cible: { id: attacker.id, nom: nomDe(attacker) }, circonstance: 'enDefense' }));
        applyCoupCritiqueSec(get, set, attacker, dd.roll, 'double', { attackerId: target.id, weapon: res.parryWeapon?.label, weaponObj: res.parryWeapon }, critLog, target, instantaneAvantLeCoup(attacker));
      }
    }
  }
  // LDB 20 l.194.
  const nausee = res.defenderDetail?.mode === 'esquive' && !res.defenderDetail.success ? symptomeALaCapacite(target, 'nausea', get().catalogue) : undefined;
  if (nausee) critLog.push(...poserLEtat(target, COND.sonne, 1, get().catalogue, { source: { entite: nausee } }));
  if (res.hit && res.woundsLost && target.singingShanty) critLog.push(...endShanty(get, target)); // MDG 09 l.38
  // LDB 62 l.307.
  const cat = get().catalogue;
  const taille = entameLArmure(res, weapon, cat) ? damageArmour(target, lieu, cat) : null;
  if (taille) {
    ouvrirLUsure(get, set, target, taille, { avantLeCoup });
    critLog.push(entreeDeFait(target, taille));
  }
  // Un projectile de volée naît du tir : il ne charge, ne décharge ni ne consomme rien. ADE II 04 l.287
  const tire = weapon.type === 'distance' && !suite?.volee;
  const objetDuCoup = suite?.volee ? undefined : attacker.items?.find((it) => it.uid === weapon.uid);
  // Munition du coup : CELLE QUI ÉTAIT DANS L'ARME (`loadedAmmo`), lue AVANT que le tir ne décharge.
  const firedAmmo = tire && tireSesMunitions(attacker) ? loadedAmmo(objetDuNarratif(get().campaignNarratif, cat), attacker, weapon, cat) : undefined;
  // LDB 62 l.229, l.231, l.335 ; CRB 086 l.264-266, l.294-296 ; #126
  if (tire && (weapon.reload ?? 0) > 0 && !spendChamberedRound(attacker, weapon, cat)) {
    const propre = attacker.weapons.find((w) => weapon.uid != null && w.uid === weapon.uid) ?? weapon;
    dechargerApresUsage(objetDuNarratif(get().campaignNarratif, cat), attacker, propre, attacker.mannedPoste?.item.uid === weapon.uid ? attacker.mannedPoste : undefined, get().battle?.combatants, cat);
  }
  // Munition + Salve du tireur qui tire ses munitions (`tireSesMunitions`) ; `consumeAmmo` = source unique du décrément
  // (stock du poste servi OU inventaire).
  if (tire && tireSesMunitions(attacker)) {
    attacker.shotsThisTurn = (attacker.shotsThisTurn ?? 0) + 1; // Salve : compteur de tirs du tour (−10 cumulatif)
    if (firedAmmo && !res.hit && target.pos && estUnObjetMagique(firedAmmo, cat)) {
      ouvrirLaRecuperationDeMunition(get, set, attacker, { objet: { ...structuredClone(firedAmmo), uid: get().forgerUnId('it'), qty: 1 }, pos: { ...target.pos } });
    }
    if (firedAmmo) consumeAmmo(attacker, firedAmmo, critLog, { libelle: dataLabel(weapon.label) }, cat);
  }
  // LDB 62 l.335 ; CRB 086 l.296
  if (res.hit && res.woundsLost && entreeDe('regles', 'rechargement', cat)?.rechargeParTestEtendu) {
    for (const w of target.weapons ?? []) if (reloadProgressOf(target, w) > 0) setReloadProgress(target, w, 0);
    if ((target.mannedPoste?.reloadProgress ?? 0) > 0) setReloadProgress(target, undefined, 0, target.mannedPoste);
  }
  // LDB 62 l.335 ; LDB 09 l.308 ; LDB 43 l.97 ; CRB 070 l.65 ; CRB 067 l.296. Valeur maison, MyEdO/game#3549
  if (res.hit && res.woundsLost) target.traitement = undefined;
  const apres = avantageDuCoup('apresCoup', res, weapon, attacker, target, etatDAvantage(get().battle, attacker, target), !!deferAttackerAdvantage, get().catalogue);
  appliquerLAvantage(get, apres.faits, [attacker, target]);
  critLog.push(...faitsDuRenversement(apres, [attacker, target]));
  if (apres.aGagne) target.gainedAdvThisRound = true;
  const kind = weapon.type === 'distance' ? 'distance' : 'melee';
  const defense = weapon.type === 'distance' ? 'aucune' : bestDefenseMode(target, cat);
  // Orientation : l'attaquant se tourne vers la cible, le défenseur vers l'attaquant (frappe offensive) ; la monture du tireur
  // se tourne si le tir le demande. AA 09 l.40
  if (attacker.pos && target.pos) {
    const enCours = get().battle;
    const tournee = kind === 'distance' && enCours && horsDuTirEnSelle(get(), enCours, attacker, target, weapon, get().catalogue) ? attacker.mountId : undefined;
    set((s: Jeu) => avecLesCapsDuGeste(s, { ...(tournee ? { [tournee]: facingToward(attacker.pos!, target.pos!, echelleDe(s.scene)) } : {}), [attacker.id]: facingToward(attacker.pos!, target.pos!, echelleDe(s.scene)), [target.id]: facingToward(target.pos!, attacker.pos!, echelleDe(s.scene)) }));
  }
  // `weapon`/`parryWeapon` voyagent dans l'événement : le geste est celui de l'arme EMPLOYÉE
  // (2e frappe de dague gauche, tentacule…) et la parade de l'arme QUI A PARÉ (main-gauche,
  // bouclier) — pas ceux de l'arme principale.
  const entree = coupDApresLElan(coupApplique(res), !res.hit, apres.faits, target);
  bus.emit(EVT.ANIM_ATTACK, { from: attacker.id, to: target.id, result: res, kind, defense, weapon, parryWeapon: res.parryWeapon, creatureAttack: creatureAttackKind(weapon), coup: entree });
  const evKind: CombatEventKind = weapon.type === 'distance' ? 'tir' : 'attaque';
  const log = [ev(evKind, entree, attacker.id, target.id), ...evLines(apresModifiers.consequences, 'information', attacker.id, target.id)];
  const maladroit = !hasActiveFlag(attacker, 'maladresseIgnoree') && attackerFumbled(res, weapon, attacker, cat);
  const incident = maladroit ? incidentDuCoup(attacker, weapon, res, cat) : null;
  // LDB 14 l.34, l.142-151 ; CRB 036 l.102 ; #4330
  if (isThrownWeapon(weapon, cat) && attacker.pos && target.pos) {
    const chute: Applique = [];
    const lancee = laisserTomber(attacker, weapon, get().forgerUnId, chute, cat);
    log.push(...evLines(chute, 'etat', attacker.id));
    // LRCC 23 l.69 : lancer l'arme conjurée met fin à son Sort, rien ne tombe (`refusDePoser`, objetsAuSol).
    const sort = lancee?.conjured ? attacker.activeEffects?.find((e) => e.conjuredSet?.itemUid === lancee.uid)?.spell : undefined;
    if (sort) {
      const retraits: EffetsRetires[] = [];
      for (const porteur of battle ? battle.combatants : [attacker]) {
        const local: Applique = [];
        const [r] = dissipateSpell([porteur], sort.spellId, sort.casterId, local);
        log.push(...evLines(local, 'etat', porteur.id));
        if (r) retraits.push(r);
      }
      for (const { porteur, echus } of retraits) log.push(...evLines(jouerLesFinsDEffet(get, set, porteur, echus), 'sort', porteur.id));
    }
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
  if (weapon.type === 'distance' && armeAPoudre(weapon, cat) && !estATirer(incident)) effrayerDuBruit(get, set, (entree, id) => log.push(ev('etat', entree, id)));
  // Effets DÉCLENCHÉS « à la touche » authorés (donnée éditable) : Traits de l'attaquant (Toile, Venin…),
  // Atouts de l'arme (Assommante, Immobilisante…) et Enchantements actifs — agrégés et appliqués par UN
  // dispatcher générique (noyau/triggeredEffects). `location` (Assommante Tête) et `woundsDealt` (Venin
  // sur PB) alimentent les Conditions Flow de gating. LDB 85 l.98, l.278 ; LDB 14 l.159
  const auJournal = (id: string) => (entree: EntreeDuJournal): void => { log.push(ev('etat', entree, id)); };
  if (toucheNonIgnoree(res)) emitCombatEvent('onHit', { get, set, battle, self: attacker, sink: auJournal(target.id), triggerCtx: { victim: target, weapon, jet: jetPourToucherDe(res), woundsDealt: res.woundsLost, blessuresRecues: res.woundsLost, margin: res.netSL, location: res.location, attackKind: creatureAttackKind(weapon), attackType: weapon.type } });
  // Le touché réagit à la touche, l'attaquant en `victim`, les faits de son arme à plat. LRCC 23 l.245
  if (toucheNonIgnoree(res)) emitCombatEvent('onHitTaken', { get, set, battle, self: target, audience: [target], location: res.location, sink: auJournal(attacker.id), triggerCtx: { victim: attacker, woundsDealt: res.woundsLost, margin: res.netSL, location: res.location, ...faitsDeLArmeAdverse(weapon, get().catalogue) } });
  // Combat de masse (ADE II 08 l.139/145) : une Scène de COMBAT compte les touches des PJ sur l'ennemi
  // (−1/touche) ; no-op hors bataille de masse. Réduction PUIS résolue à la victoire (massBattleResumeCombat).
  if (res.hit) massBattleTrackHit(get, set, attacker, target);
  // Munitions/armes à AIRE (Tir de zone / Explosion) — résolveur UNIQUE partagé avec la bordée navale
  // (`combatArea.resolveWeaponArea`). Bande de portée + rayon en mètres convertis à l'échelle de la scène ;
  // les États « infligés par l'arme » sont propagés par le chemin GÉNÉRIQUE onHit (cf. `hitSecondary`).
  if (battle && res.hit && weapon.type === 'distance' && res.damage != null && attacker.pos && target.pos && !isOutOfAction(target, cat)) {
    const area = resolveWeaponArea(get, set, {
      attacker, primaryTarget: target, weapon, damage: res.damage, jet: jetPourToucherDe(res), location: res.location ?? 'corps', distanceTiles: distanceDeCombat(get().scene, attacker, target, cat), margin: res.netSL,
    }, battleAreaTargets(get));
    log.push(...evLines(area.lines, 'tir', attacker.id, target.id));
  }
  // Interruption de Focalisation (LDB 46 l.144) : Dégâts subis pendant qu'on focalise
  // → Test de la fiche `interruption-de-focalisation`.
  if (res.hit && res.woundsLost) checkFocusInterruption(get, set, target);
  // Salve (Aux Armes p.126) : un héros qui tire une arme à Salve gardant des tirs (chambered > 0) ne
  // consomme PAS son Action — il peut tirer encore ce tour (chaque tir suivant à −10 cumulatif).
  const salvoContinues = tireSesMunitions(attacker) && weapon.type === 'distance' && hasQuality(weapon, 'salve', cat) && (loadRegister(attacker, weapon).chambered ?? 0) > 0;
  // LDB 09 l.287
  if (res.hit && res.defenderDetail?.substituteSkillId) log.push(...evLines(leverLaPeurDeLAction(get, target, res.defenderDetail.substituteSkillId), 'peur', target.id));
  // Effet déclenché « après résolution de l'attaque » (touche OU raté) — dispatcher générique via le bus.
  // Point d'émission = fin de résolution d'attaque (LDB 14, Test de combat résolu). Inerte sans donnée.
  emitCombatEvent('onAttackResolved', { get, set, battle, self: attacker, weapon, res, ...(objetDuCoup ? { objet: objetDuCoup } : {}), ...(firedAmmo ? { munition: firedAmmo } : {}), sink: auJournal(target.id), triggerCtx: { victim: target, weapon, woundsDealt: res.woundsLost, margin: res.netSL, location: res.location, attackKind: creatureAttackKind(weapon), attackType: weapon.type, ...(maladroit ? { maladresse: true } : {}) } });
  // Le visé réagit à l'attaque, touché ou non, l'attaquant en `victim`, les faits de son arme à plat. LDB 48 l.134
  emitCombatEvent('onAttacked', { get, set, battle, self: target, audience: [target], sink: auJournal(attacker.id), triggerCtx: { victim: attacker, woundsDealt: res.woundsLost, margin: res.netSL, location: res.location, ...faitsDeLArmeAdverse(weapon, get().catalogue) } });
  // Une passe d'armes porte deux Tests : l'attaque de l'ATTAQUANT et la défense du DÉFENSEUR, chacun jouant sa propre
  // issue. Cadence-aware (`set` → héros : le FM de palier 2 en cascade ; PNJ inline). MSRC 16 l.152 ; LDB 17 l.81
  const { attackerDetail: attaque, defenderDetail: parade } = res;
  if (attaque) log.push(...evLines(jouerLIssueDuTest(get, attacker, { reussi: attaque.success, sl: attaque.sl, jet: { porteur: attacker.id, teste: attackTestOf(attacker, weapon, weapon.type, { cat }) }, set }), 'etat', attacker.id));
  if (parade?.mode) log.push(...evLines(jouerLIssueDuTest(get, target, { reussi: parade.success, sl: parade.sl, jet: { porteur: target.id, teste: designeGaranti(defenseTestOf(target, parade.mode, res.parryWeapon, parade.substituteSkillId, cat), target.id) }, set }), 'etat', target.id));
  // Lignes différées par un hook profond déclenché depuis le premier drain → foldées dans le MÊME `log` réécrit,
  // avant que ce `set` ne le clobbere.
  log.push(...drainPendingLog(get, set));
  suspendreSesEtapes();
  journaliserLeCoup(get, set, battle, log, !salvoContinues);
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  return res; // non suspendu : application complète terminée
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
  if (q.depuis === APRES_COUP[0] && q.weapon.type === 'melee' && q.res.hit && q.res.parryWeapon && q.res.defenderDetail?.success) {
    // CRB 021 l.522
    const lignes: EntreeDuJournal[] = [];
    emitCombatEvent('onToucheMalgreLaDefense', { get, set, battle: s.battle, self: target, audience: [target], sink: (e) => lignes.push(e), triggerCtx: { victim: attacker, elanEnJeu: !!elanAvantLaTouche } });
    journaliser(get, set, lignes, 'etat', { actorId: target.id });
  }
  for (let i = APRES_COUP.indexOf(q.depuis); i < APRES_COUP.length; i++) {
    const suivant: QueueDuCoup = { ...q, depuis: APRES_COUP[i + 1] ?? APRES_COUP[i] };
    switch (APRES_COUP[i]) {
      case 'oupsAttaquant':
        if (maladresseDeLAttaquant(get, set, attacker, q.weapon, q.res, suivant)) return true;
        break;
      case 'oupsDefenseur':
        if (maladresseDuDefenseur(get, set, target, q.res, suivant)) return true;
        break;
      case 'reaction':
        if (!s.battle) break;
        if (riposteDeclaree(attacker, target, q, get().catalogue)) return jouerLaFrappePassive(get, set, attacker, target, q, suivant, { id: 'riposte' });
        switch (reactionDuDefenseurAuBouclier(get, set, attacker, target, q)) {
          case 'degats': return jouerLaFrappePassive(get, set, attacker, target, q, suivant, { id: 'reactionDeBouclier' });
          case MAIN_RENDUE:
            confierLaSuite(set, [{ verbe: 'apresCoup', queue: { ...q, depuis: 'reaction' } }]);
            return true;
        }
        if (proposerLEcart(get, set, attacker, target, q, suivant)) return true;
        if (q.res.suiteDuMode && SUITES_DU_MODE[q.res.suiteDuMode](get, set, attacker, target, q, suivant)) return true;
        break;
      case 'volee': {
        const issue = jouerLaVolee(get, set, attacker, target, q);
        if (issue !== undefined) return issue;
        break;
      }
      case 'suite': {
        const avant = comptePorteursDeSuite(get());
        const suspendu = jouerLaSuiteDuCoup(get, set, attacker, target, q.weapon, q.res, q.suite);
        reconcilierLOffre(get, set, attacker);
        if ((defenseEnCours(get()) || comptePorteursDeSuite(get()) > avant) && q.suite?.gratuitesALaTouche && armeDeLAutreMain(get, attacker, target, q.weapon)) {
          confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
          return true;
        }
        if (suspendu) return true;
        break;
      }
      case 'secondeArme':
        if (!q.suite?.gratuitesALaTouche || get().pendingCleave?.attackerId === attacker.id) break;
        if (offrirLaSecondeArme(get, set, attacker, target, q.weapon, (q.res.sauvegarde?.sauve ? toucheSauvee(q.res) : q.res).hit)) return true;
        break;
    }
  }
  return false;
}

/** Les cibles qu'un projectile de la volée peut toucher, la principale d'abord : elle, puis les adversaires du tireur à
 *  `rayonMeters` d'elle et dans sa Ligne de vue. ADE II 04 l.287 */
function ciblesDeLaVolee(get: Get, attacker: Combatant, principale: Combatant, rayonMeters: number): Combatant[] {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !attacker.pos || !principale.pos) return [];
  return combatantsWithinRadius(
    scene, principale.pos, porteeEnCases(rayonMeters, echelleDe(scene)), battle.combatants,
    (c) => (c === principale ? !isOutOfAction(c, cat) : peutPrendrePourCible(attacker, c, cat)) && !castTargetSightBlocked(get, attacker, c),
    (_centre, c) => distanceDeCombat(scene, principale, c, cat),
  );
}

/**
 * LE TEMPS `volee` de l'après-coup : le tir d'une arme à volée ouvre le dé du nombre de ses projectiles, dont il est le
 * premier ; chacun des suivants est un coup entier, dont l'enchaînement rejoue ce temps. Le tireur tenu par un siège
 * humain désigne la cible de chacun quand il a le choix ; la principale, sinon la plus proche d'elle, à défaut.
 * `undefined` quand il n'y a rien à jouer ; sinon, comme `jouerLApresCoup`. ADE II 04 l.287
 */
function jouerLaVolee(get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup): boolean | undefined {
  const cat = get().catalogue;
  const volee = q.weapon.type === 'distance' && get().battle && !isOutOfAction(attacker, cat) ? qualiteACapacite(q.weapon, 'volee', cat)?.qualite.caps?.volee : undefined;
  if (!volee) return undefined;
  const reprise: QueueDuCoup = { ...q, depuis: 'volee' };
  if (!q.suite?.volee) {
    pushDie(set, {
      id: `nombreDeLaVolee-${attacker.id}`, kind: 'nombreDeLaVolee', label: tr('step.nombreDeLaVolee'), icon: 'action/attaquer',
      spec: structuredClone(volee.nombre), actorId: attacker.id, meta: { differeLaSuite: true, volee: reprise },
    }, revealPurpose('sequence', false));
    return true;
  }
  if (q.suite.volee.restantes <= 0) return undefined;
  const cibles = ciblesDeLaVolee(get, attacker, target, volee.rayonMeters);
  if (!cibles.length) return undefined;
  if (cibles.length === 1 || !tenuParUnHumain(get(), attacker.id)) return tirerDeLaVolee(get, set, attacker, cibles[0], reprise);
  pushChoice(set, (index) => ({
    id: `cibleDeLaVolee-${attacker.id}-${index}`, kind: 'cibleDeLaVolee', actorId: attacker.id, icon: 'action/attaquer',
    label: tr('step.cibleDeLaVolee', { restantes: q.suite!.volee!.restantes }),
    options: cibles.map((c) => ({ key: c.id, label: nomDe(c) })),
    defaultChoice: cibles[0].id,
    meta: { differeLaSuite: true, volee: reprise },
  }));
  return true;
}

/** Résout sur `cible` le projectile suivant de la volée `q`, à l'arme du tir ; les autres le suivent. ADE II 04 l.287 */
function tirerDeLaVolee(get: Get, set: SetFn, attacker: Combatant, cible: Combatant, q: QueueDuCoup): boolean {
  const suivants: QueueDuCoup = { ...q, suite: { ...q.suite, volee: { restantes: (q.suite?.volee?.restantes ?? 0) - 1 } } };
  const suite: SuiteDeCoup = { volee: { restantes: 0 }, enchainement: { mode: 'apresCoup', queue: suivants } };
  if (maybeOpenDefense(get, set, attacker, cible, q.weapon, suite)) return true;
  const r = resolveAttack(get, attacker, cible, q.weapon);
  if (!r) return jouerLApresCoup(get, set, suivants);
  return applyAttackResult(get, set, attacker, r.victim ?? cible, r.weapon, r.res, { suite }) === MAIN_RENDUE;
}

/** Ouvre le dé qui dit si la munition magique `perdue`, tirée par `tireur` et qui a manqué sa cible, se retrouve intacte.
 *  ADE II 04 l.278 */
function ouvrirLaRecuperationDeMunition(get: Get, set: SetFn, tireur: Combatant, perdue: MunitionPerdue): void {
  const { scene, catalogue: cat } = get();
  const { chance, chanceSurSolDefavorable, solsDefavorables } = garanti(entreeDe('regles', 'recuperation-de-munition-magique', cat)?.recuperationDeMunition, 'recuperation-de-munition-magique', 'chance de retrouver une munition magique');
  const sol = scene ? terrainSousLeCorps(scene, perdue.pos, cat) : undefined;
  pushStep(set, (index) => worldStep({
    id: `recuperationDeMunition-${tireur.id}-${index}`, kind: 'recuperationDeMunition', actorId: tireur.id, icon: 'objet/arme',
    label: tr('step.recuperationDeMunition', { item: perdue.objet.label }),
    cible: solsDefavorables.some((t) => t === sol) ? chanceSurSolDefavorable : chance,
    verdict: { reussite: tr('seuil.munitionRetrouvee'), echec: tr('seuil.munitionPerdue') },
    meta: { differeLaSuite: true, munitionPerdue: perdue },
  }), revealPurpose('sequence', false));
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

/** Le corps qui porte `c` (`corpsQuiPorte`) peut-il voler (`mouvementDeVol`) : sans sol sous lui, il se pose au lieu de
 *  tomber. LDB 85 l.433-435 ; CRB 115 l.108 */
const peutSePoser = ({ battle, catalogue }: Pick<Jeu, 'battle'> & CatalogueDeLaPartie, c: Combatant): boolean =>
  mouvementDeVol(battle ? corpsQuiPorte(battle.combatants, c) : c, catalogue) !== null;

/** Ouvre la chute de `c` sur `metres` (`ouvrirChute`), sauf quand il peut se poser (`peutSePoser`). LDB 15 l.80 */
function tomberOuSePoser(get: Get, set: SetFn, c: Combatant, metres: number): void {
  if (!peutSePoser(get(), c)) ouvrirChute(get, set, c, metres);
}

/** Qui déplace ou bouscule `c` le réveille (`reveiller`), au journal. LDB 47 l.277 */
function reveillerAuContact(get: Get, set: SetFn, c: Combatant): void {
  const lignes = reveiller(get, set, c, { par: 'contact' });
  if (lignes.length) journaliser(get, set, lignes, 'etat', { actorId: c.id });
}

/** Pose `c` et l'autre corps de son couple (`placerLeCouple`) où sa projection `recul` (`pushAway`, `pullToward`) l'arrête,
 *  dégage les plus petits sous lui au pied d'une chute (`displaceSmaller`), leur fait traverser les zones de son chemin, puis
 *  fait tomber chacun (`tomberOuSePoser`) ; rend si le corps a bougé et si une étape attend. Un corps que la scène porte
 *  (`porteParLaScene`) ne bouge pas. LDB 14 l.179 ; LDB 15 l.80 ; LDB 85 l.373-374 ; CRB 021 l.109 */
export function poserLeRecul(get: Get, set: SetFn, c: Combatant, recul: { dest: Pt; chemin: Pt[]; chute?: number }, allure?: 'repousse'): { bouge: boolean; attend: boolean } {
  reveillerAuContact(get, set, c);
  const { battle, scene, catalogue: cat } = get();
  const corps = battle && corpsQuiRecule(battle.combatants, c);
  if (!battle || !scene || !corps?.pos) return { bouge: false, attend: false };
  const porteurs = comptePorteursDeSuite(get()), depart = { ...corps.pos }, couple = porteursDuDeplacement(battle, c);
  if (!placerLeCouple(battle, scene, c, recul.dest, cat)) return { bouge: false, attend: false };
  if (recul.chute !== undefined) displaceSmaller(get, corps);
  for (const id of couple) bus.emit(EVT.ANIM_MOVE, { id, path: [depart, { ...recul.dest }], allure });
  applyZoneCrossings(get, set, c, recul.chemin);
  if (recul.chute !== undefined) for (const id of couple) {
    const tombant = porteurParId(get(), id);
    if (tombant && !tombant.dead) tomberOuSePoser(get, set, tombant, recul.chute);
  }
  bus.emit(EVT.SCENE_DIRTY);
  return { bouge: true, attend: comptePorteursDeSuite(get()) > porteurs };
}

/** Les places où l'Esquive de `esquiveur` contre `attaquant` peut l'écarter, par sens de boussole : au plus
 *  `casesDeLaPoussee`, plus loin de l'attaquant, la plus éloignée d'abord, avec le chemin qui y mène, arrêté au bord d'où
 *  `pushAway` le ferait tomber ; aucune à qui tient une station d'un véhicule (`vehiculeDeBord`). CRB 021 l.616 */
function ecartsDeLEsquive(get: Get, attaquant: Combatant, esquiveur: Combatant): { sens: Dir8; dest: Pt; chemin: Pt[] }[] {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !scene) return [];
  const corps = mountOf(battle, esquiveur) ?? esquiveur;
  const depart = corps.pos;
  if (!depart || !attaquant.pos || vehiculeDeBord(battle.combatants, esquiveur, cat) || isOutOfAction(esquiveur, cat) || mountMovement(battle, esquiveur, echelleDe(scene), cat) <= 0) return [];
  const foe = attaquant.pos;
  const env = moveEnv(scene, battle, corps, cat);
  const distance = (p: Pt) => Math.hypot(p.x - foe.x, p.y - foe.y);
  return DIR8_ORDER.flatMap((sens) => {
    const r = pushAway(scene, DIR8_DELTA[sens], depart, casesDeLaPoussee(scene), env, cat);
    const chemin = r.chute === undefined ? r.chemin : r.chemin.slice(0, -1), dest = chemin[chemin.length - 1];
    return chemin.length && distance(dest) > distance(depart) ? [{ sens, dest, chemin }] : [];
  }).sort((a, b) => distance(b.dest) - distance(a.dest));
}

/** Pose `esquiveur` à la place de son écart (`ecartsDeLEsquive`) et le dégage de tous ses adversaires, dont `attaquant`,
 *  sans attaque gratuite. CRB 021 l.616 */
function ecarterLEsquiveur(get: Get, set: SetFn, attaquant: Combatant, esquiveur: Combatant, { dest, chemin }: { dest: Pt; chemin: Pt[] }): void {
  const { battle, scene, catalogue: cat } = get();
  const corps = battle && (mountOf(battle, esquiveur) ?? esquiveur);
  if (!battle || !scene || !corps?.pos) return;
  const depart = { ...corps.pos };
  for (const f of adversairesEngages({ active: esquiveur, battle }, cat)) desengagerLeCouple(battle, esquiveur, f);
  placerLeCouple(battle, scene, esquiveur, dest, cat);
  for (const id of porteursDuDeplacement(battle, esquiveur)) bus.emit(EVT.ANIM_MOVE, { id, path: [depart, { ...dest }] });
  applyZoneCrossings(get, set, esquiveur, chemin);
  journaliser(get, set, [], 'deplacement', { extra: [evDuGeste('deplacement', { id: esquiveur.id, nom: nomDe(esquiveur) }, { verbe: 'seDesengager', voie: 'esquive', cible: { id: attaquant.id, nom: nomDe(attaquant) }, reussi: true })] });
  bus.emit(EVT.SCENE_DIRTY);
}

/** L'après-coup d'une Esquive réussie de `target` contre `attacker` : l'écart (`ecartsDeLEsquive`) offert au joueur (étape
 *  `ecartDeLEsquive`), pris au plus loin par l'IA. `true` quand l'étape attend. CRB 021 l.616 */
function proposerLEcart(get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup, suivant: QueueDuCoup): boolean {
  if (q.res.hit || q.res.defenderDetail?.mode !== 'esquive' || !esquiveDegage(target, get().catalogue)) return false;
  const ecarts = ecartsDeLEsquive(get, attacker, target);
  if (!ecarts.length) return false;
  if (!tenuParUnHumain(get(), target.id)) {
    ecarterLEsquiveur(get, set, attacker, target, ecarts[0]);
    return false;
  }
  pushChoice(set, (index) => ({
    id: `ecartDeLEsquive-${target.id}-${index}`, kind: 'ecartDeLEsquive', actorId: target.id, icon: 'action/se-desengager',
    label: tr('step.ecartDeLEsquive', { foe: nomDe(attacker) }),
    options: [
      ...ecarts.map(({ sens }) => ({ key: sens, label: tr('step.ecartDeLEsquive.vers', { direction: libelleDeValeur(dir8Schema, sens) }) })),
      { key: 'rester', label: tr('step.ecartDeLEsquive.rester') },
    ],
    defaultChoice: ecarts[0].sens,
    meta: { differeLaSuite: true, esquiveContreId: attacker.id },
  }));
  confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
  return true;
}

/** Le coup bas de `attacker` : `target` subit au corps la Blessure critique du mode (`subirLeCritiqueSec`). CRB 021 l.191 */
function infligerLeCoupBas(get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup, suivant: QueueDuCoup): boolean {
  if (target.dead) return false;
  const log: EntreeDuJournal[] = [];
  const suspendu = subirLeCritiqueSec(get, set, target, 'corps', 'imposee', 0, { attackerId: attacker.id, weapon: q.weapon.label, weaponObj: q.weapon }, log, attacker, instantaneAvantLeCoup(target), 'coupBas');
  if (!suspendu) return (cloreLaReprise(get, set, target, log, attacker.id), false);
  confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
  return true;
}

/** La réaction de Porte-bouclier du défenseur `target`, déclarée par le défenseur surfacé, la première du cœur
 *  (`reactionsDuBouclier`) sinon, au bouclier de sa défense (`bouclierDeLaDefense`) ; coût, réserve et défense gagnée
 *  jugés par `applyShieldReaction`, dont elle rend l'issue. AA 13 l.84 ; CRB 021 l.592 ; #1595. */
function reactionDuDefenseurAuBouclier(get: Get, set: SetFn, attacker: Combatant, target: Combatant, q: QueueDuCoup): ReturnType<typeof applyShieldReaction> {
  const cat = get().catalogue;
  const reaction = q.suite?.reaction ?? (defenseSurfaced(get(), target) ? undefined : reactionsDuBouclier(cat)[0]);
  const bouclier = bouclierDeLaDefense(target, q.res.parryWeapon, cat);
  return reaction && bouclier && applyShieldReaction(get, set, target, attacker, reaction, bouclier, defenseGagneeEnMelee(attacker, target, q.weapon, q.res, cat));
}

/** La frappe passive du défenseur est-elle due sur ce coup ? Test opposé de défense GAGNÉ en mêlée, plafond
 *  du Round non atteint, déclarée quand le porteur la choisit. LDB 10 l.1032, l.1037 ; LDB 85 l.71 ;
 *  LDB 13 l.123 ; #1595 c.6237601266. */
function riposteDeclaree(attacker: Combatant, target: Combatant, q: QueueDuCoup, cat: Catalogue): boolean {
  const { res } = q;
  if (!defenseGagneeEnMelee(attacker, target, q.weapon, res, cat)) return false;
  const contre = contreSurDefenseGagnee(target, res.parryWeapon, cat);
  if (!contre) return false;
  if (contresEpuisees(target, contre) != null) return false;
  return !contre.choisie || q.suite?.riposte !== false;
}

/** Le Test opposé de défense est-il GAGNÉ en mêlée, les deux camps encore en état de frapper et d'être
 *  frappés ? LDB 13 l.123 ; LDB 12 l.160. */
export function defenseGagneeEnMelee(attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (weapon.type !== 'melee' || res.advantageTo !== 'defenseur' || !res.defenderDetail) return false;
  return !isOutOfAction(target, cat) && !isOutOfAction(attacker, cat);
}

/** LA FRAPPE PASSIVE d'un défenseur, portée par son Test de défense gagné — appliquée comme toute touche
 *  (`applyAttackResult`), puis rend la main à l'après-coup du coup qui l'a provoquée (`suivant`). Rend
 *  `true` quand une fenêtre tient la main. LDB 10 l.1037 ; LDB 85 l.71 ; LDB 13 l.151 ; LDB 14 l.3 ;
 *  LDB 14 l.208-209 ; #1595 c.6234104573. */
function jouerLaFrappePassive(get: Get, set: SetFn, attacker: Combatant, defenseur: Combatant, q: QueueDuCoup, suivant: QueueDuCoup, incident: IncidentDuCoup): boolean {
  const tenue = q.res.parryWeapon ?? armeDeMainPrincipale(defenseur, get().catalogue);
  const arme = effectiveWeapon(tenue, { ...ceQueLePorteurChange(defenseur, tenue, get().catalogue), cible: attacker }, get().catalogue);
  if (contreSurDefenseGagnee(defenseur, q.res.parryWeapon, get().catalogue)?.plafond != null) defenseur.ripostesThisRound = (defenseur.ripostesThisRound ?? 0) + 1;
  const frappe = toucheDuTestDeDefense(defenseur, attacker, arme, q.res.defenderDetail!, q.res.netSL, { catalogue: get().catalogue });
  const res: AttackResult = { ...frappe, advantageTo: null, incidents: [...(frappe.incidents ?? []), incident] };
  return applyAttackResult(get, set, defenseur, attacker, arme, res, { suite: { enchainement: { mode: 'apresCoup', queue: suivant } } }) === MAIN_RENDUE;
}

/** ÉCRIT la Maladresse de `porteur` sur `arme` (LDB 14 l.19) — ÉCRITURE UNIQUE des deux temps de
 *  Maladresse d'un coup. `maladresse` = le Tableau des Oups ! à tirer, ou l'Incident de Tir du tir qui l'a produite
 *  (`incidentDeTir`) : déjà résolu (LDB 14 l.34), ou à tirer sur sa table (CRB 036 l.102). Rend `true` quand un dé de sa
 *  grappe tient la main (`applyOups`). Celui dont le Destin tranche ce coup, ou l'a évité, n'en joue pas : évité, le coup
 *  ne laisse aucune pénalité ; sinon il est hors de combat. LDB 17 l.29-32 */
export function ecrireLaMaladresse(get: Get, set: SetFn, porteur: Combatant, arme: Weapon, maladresse: Maladresse, suivant?: QueueDuCoup): boolean {
  const destin = destinEnAttente(get(), porteur.id);
  if (suivant && (suivant.evitePar?.includes(porteur.id) || (destin?.source === 'hit' && estLeCoupDe(suivant, porteur.id, auteurDeLaCause(destin.cause))))) return false;
  const ignoree = maladresseIgnoree(get, set, porteur);
  if (ignoree) { journaliser(get, set, [ignoree], 'information', { actorId: porteur.id }); return false; }
  if (estATirer(maladresse) && maladresse.tableau === 'oups' && maladresseAuPassage(get, set, porteur)) return false;
  return applyOups(get, set, porteur, arme, maladresse, new Map(), suivant) === MAIN_RENDUE;
}

/** La Maladresse de `porteur` dans un passage qui la remplace (`maladresseDuPassage`), à la place du Tableau des Oups !.
 *  LSS 38 l.23 */
function maladresseAuPassage(get: Get, set: SetFn, porteur: Combatant): boolean {
  const { scene, catalogue } = get();
  const subie = scene && maladresseDuPassage(scene, porteur, catalogue);
  if (!subie) return false;
  jouerSurChacun(get, set, [porteur], { kind: 'effet', effet: { type: 'ops', on: 'target', ops: subie.ops } }, subie.regle);
  set(touchActors(get()));
  checkBattleOver(get, set);
  return true;
}

/** CRB 047 l.21 */
function maladresseIgnoree(get: Get, set: SetFn, porteur: Combatant): EntreeDuJournal | null {
  const src = consumeActiveFlag(porteur, 'maladresseIgnoree');
  if (src === null) return null;
  set(touchActors(get()));
  return entreeDeFait(porteur, { genre: 'effet', cible: porteur.id, camp: campOf(porteur), op: { op: 'maladresseIgnoree' }, valeur: -1 }, { libelle: dataLabel(src) });
}

/** Un bruit fort effraie chaque combattant en état : son `onStartled`, cause `noise` ; il réveille les dormeurs (`reveiller`).
 *  LDB 85 l.249 ; CRB 115 l.274 ; LDB 47 l.277 */
function effrayerDuBruit(get: Get, set: SetFn, sink: (entree: EntreeDuJournal, id: string) => void): void {
  const { battle, catalogue } = get();
  for (const c of battle?.combatants ?? []) {
    if (!isOutOfAction(c, catalogue)) emitCombatEvent('onStartled', { get, set, battle, self: c, sink: (entree) => sink(entree, c.id), triggerCtx: { startleCause: 'noise' } });
    else for (const entree of reveiller(get, set, c, { par: 'bruit' })) sink(entree, c.id);
  }
}

/** L'Incident de Tir du coup : la Maladresse de l'attaquant sur ce jet en cause un. LDB 14 l.34 ; CRB 036 l.102 */
const incidentDuCoup = (attacker: Combatant, weapon: Weapon, res: AttackResult, cat: Catalogue): ReturnType<typeof incidentDeTir> =>
  attackerFumbled(res, weapon, attacker, cat) ? incidentDeTir(weapon, res.attackerDetail!.roll, cat) : null;

/** Maladresse de l'ATTAQUANT : son Test d'attaque raté sur un double (LDB 14 l.19), sur l'arme du coup. */
function maladresseDeLAttaquant(get: Get, set: SetFn, attacker: Combatant, weapon: Weapon, res: AttackResult, suivant: QueueDuCoup): boolean {
  if (!attackerFumbled(res, weapon, attacker, get().catalogue)) return false;
  return ecrireLaMaladresse(get, set, attacker, weapon, incidentDuCoup(attacker, weapon, res, get().catalogue) ?? { tableau: 'oups', jetDuTest: res.attackerDetail!.roll }, suivant);
}

/** Maladresse du DÉFENSEUR (Test opposé, LDB 14 l.13) : sa Parade/Esquive ratée sur un double, sur
 *  l'arme qui a PARÉ ; son jet ne tire pas, aucun Incident de Tir (LDB 14 l.34). Substitution sociale :
 *  pas un Test d'arme, aucune Maladresse. */
function maladresseDuDefenseur(get: Get, set: SetFn, target: Combatant, res: AttackResult, suivant: QueueDuCoup): boolean {
  const arme = res.parryWeapon ?? defaultParryWeapon(target, get().catalogue);
  if (!arme || !res.defenderDetail || res.defenderDetail.mode === 'social' || isOutOfAction(target, get().catalogue)) return false;
  if (!defenderFumbled(res, target, get().catalogue)) return false;
  return ecrireLaMaladresse(get, set, target, arme, { tableau: 'oups', jetDuTest: res.defenderDetail.roll }, suivant);
}

/**
 * Interruption de Focalisation (LDB 46 l.144), Test de la fiche `interruption-de-focalisation`.
 *
 * Le Test du focaliseur est ROUTÉ par l'exécuteur de Flow CADENCE-AWARE (`runCombatFlow`) : héros en
 * cadence MANUELLE → étape de cascade INFLUENÇABLE (il PEUT dépenser sa Chance / sa Résilience pour garder son
 * sort) ; ennemi / cadence auto → jet inline. La branche d'ÉCHEC porte le marqueur `interruptFocus`, dont la
 * conséquence PROCÉDURALE (perte des DR + Imparfaite Mineure) s'exécute APRÈS le Test résolu, via le hook
 * `focusInterrupt` (→ `applyFocusInterruption`). Le résultat est porté par l'étape de cascade (manuel) ou la
 * ligne inline (auto). Le journal inline part dans la file différée (`pendingLogQueue`,
 * drainée par l'appelant — `applyAttackResult` / `applyCast`). Un seul Test par événement
 * (`dansUnEvenement`). CRB 070 l.65
 */
export function checkFocusInterruption(get: Get, set: SetFn, target: Combatant): void {
  if (!target.focus || target.focus.dr <= 0 || target.focus.roundsLeft) return; // LDB 46 l.144 : seul celui qui focalise
  if (!eprouverUneFois(target.id)) return;
  // Branche d'échec : marqueur `interruptFocus` sur la cible (le focaliseur) → hook injecté. Succès = rien
  // (concentration maintenue, DR conservés). Le nœud `test` est résolu cadence-aware par `runCombatFlow`.
  const test = testDeRegle('interruption-de-focalisation', 'maintenir', get().catalogue);
  const flow = testFlow<Effect>(
    { ...test, stake: combatStakeRef('focalisation-interrompue', undefined, get().catalogue) },
    EMPTY_FLOW,
    { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'interruptFocus' }] } },
  );
  runCombatFlow({ get, set, target, caster: target, label: test.label }, flow); // le journal voyage par la cascade (manuel) ou la file différée (inline)
}

/** Les Blessures que `c` vient de perdre, par quelque voie que ce soit (`setWoundsLostHook`), interrompent sa Focalisation.
 *  LDB 46 l.144 ; CRB 070 l.65 */
export function interrompreParUnePerte(get: Get, set: SetFn, c: Combatant): void {
  if (c.focus && porteurParId(get(), c.id) === c) checkFocusInterruption(get, set, c);
}

/** L'État du livre `etat`, gagné par `c`, interrompt sa Focalisation comme le feraient des Dégâts. CRB 070 l.65 */
export function interrompreParUnEtat(get: Get, set: SetFn, c: Combatant, etat: string): void {
  const cat = get().catalogue;
  if (c.focus && politiqueDIncantation('etatInterrompt', cat) && entreeDe('etats', etat, cat)?.condition) checkFocusInterruption(get, set, c);
}

/** Le Test qui garde la réserve de `c` à la fin d'un Tour sans Focalisation ; raté, elle est perdue sans contrecoup.
 *  CRB 070 l.59 */
export function eprouverLaGardeDeLaReserve(get: Get, set: SetFn, c: Combatant): void {
  const test = testDeRegle('garde-de-la-focalisation', 'garder', get().catalogue);
  runCombatFlow({ get, set, target: c, caster: c, label: test.label }, testFlow<Effect>(
    { ...test, stake: combatStakeRef('focalisation-gardee', undefined, get().catalogue) },
    EMPTY_FLOW,
    { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'interruptFocus', sansContrecoup: true }] } },
  ));
}

/** Le genre de l'étape qui tire les DR qu'une Focalisation perd. */
const PERTE_DE_FOCALISATION_KIND = 'perteDeFocalisation';

/** Ce que perd la Focalisation de `spell` par `lanceur`, à la Maladresse comme à l'interruption : le dé de la perte s'ouvre
 *  à la porte, puis `appliquerLaPerte` ; sans réserve, l'Incantation Imparfaite Mineure seule. CRB 070 l.63, l.65 */
function perdreDeLaFocalisation(get: Get, set: SetFn, lanceur: Combatant, spell: SpellData, de: DiceSpec, composant: boolean): EntreeDuJournal[] {
  if (!lanceur.focus?.dr) return applyMiscast(get, set, lanceur, 'mineure', optionsDuContrecoup(spell, composant, get().catalogue));
  pushDie(set, {
    id: `perte-de-focalisation-${lanceur.id}`, kind: PERTE_DE_FOCALISATION_KIND, label: tr('step.perteDeFocalisation'), icon: 'navigation/des',
    spec: structuredClone(de), actorId: lanceur.id, meta: { sort: spell.id, composant, source: { kind: 'regle', id: 'focalisation-etendue' } },
  }, revealPurpose('sequence', false));
  return [];
}

/** Applique la perte tirée `step` : la réserve du lanceur baissée d'autant, au plus d'elle-même, et l'Incantation Imparfaite
 *  Mineure au modificateur des DR perdus. CRB 070 l.63 */
function appliquerLaPerte(get: Get, set: SetFn, step: CascadeStep, tire: number): Applique {
  const cat = get().catalogue;
  const lanceur = garanti(actorIn(get(), step.actorId ?? ''), step.id, 'lanceur de la Focalisation');
  const sort = String(step.meta?.sort);
  const perdus = Math.min(tire, lanceur.focus?.dr ?? 0);
  const reste = (lanceur.focus?.dr ?? 0) - perdus;
  lanceur.focus = reste > 0 ? { ...lanceur.focus!, dr: reste } : undefined;
  const modParDR = garanti(perteDeFocalisation(cat), step.id, 'perte de Focalisation').modParDR;
  return [
    { sorte: 'focalisation', lanceur: nomDe(lanceur), sort: { id: sort }, issue: { id: 'perdue', dr: perdus } },
    ...applyMiscast(get, set, lanceur, 'mineure', { ...optionsDuContrecoup(garanti(resolveSpell(sort, cat), sort, 'Sort focalisé'), step.meta?.composant === true, cat), mod: perdus * modParDR }),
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
  focuser.focus = undefined;
  if (!sansContrecoup) lines.push(...applyMiscast(get, set, focuser, 'mineure', { ...optionsDuContrecoup(auDomaineDuLancement(focuser, sort, get().catalogue), !!composant, get().catalogue), horsDuTest: true }));
  enfilerAuJournal(get, set, lines, focuser.id);
}

/** Une Maladresse de l'attaquant dans un résultat d'attaque ? (jet propre raté + double, LDB 14 l.19 ;
 *  arme Dangereuse : aussi tout jet raté incluant un 9, LDB 62 l.315 ; Doigts amputés : escalade par
 *  chiffre des unités si `attacker` fourni, LDB 18 l.251 — réutilise `maxFingersLostForWeapon`, #144). */
export function attackerFumbled(res: AttackResult, weapon: Weapon | undefined = undefined, attacker: Combatant | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!res.attackerDetail && testMaladroit(res.attackerDetail, weapon, attacker, cat);
}

/** Le jet naturel `jet` d'un Test de Corps à corps fait `arme` en main est-il une Maladresse de `porteur` ? LDB 14 l.19 ;
 *  LDB 62 l.315 ; LDB 18 l.251 */
export function testMaladroit({ roll, success }: { roll: number; success: boolean }, arme: Weapon | undefined, porteur: Combatant | undefined, cat: Catalogue): boolean {
  return isFumble(roll, success, porteur && arme ? maxFingersLostForWeapon(porteur, arme) : 0) || dangerousNine(arme, roll, success, cat);
}

/** L'arme `parryWeapon` dont `defender` pare, sans les Défauts qu'il en ignore. CRB 021 l.302 */
export const armeDeLaParade = (defender: Combatant, parryWeapon: Weapon | undefined, cat: Catalogue): Weapon | undefined =>
  parryWeapon && armeSousLaConsequence(parryWeapon, { removeQualities: defautsIgnoresDe(defender, parryWeapon, cat) });

/** Une Maladresse du DÉFENSEUR (Test opposé) : sa défense propre ratée sur un double (LDB 14 l.13). L'arme
 *  lue est celle qui a PARÉ (`res.parryWeapon`, Parade seule) : Dangereuse, LDB 62 l.315 ; Doigts amputés,
 *  LDB 18 l.251, #144. */
export function defenderFumbled(res: AttackResult, defender: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !!res.defenderDetail && testMaladroit(res.defenderDetail, armeDeLaParade(defender, res.parryWeapon, cat), defender, cat);
}

/** La cible est-elle dans une bande de tir/portée VALIDE de `weapon` pour `shooter` (LDB 14 l.54-84) ?
 *  Tir → bande de portée non nulle (munition + BF inclus) ; mêlée → Allonge (`reachTiles`). Position
 *  inconnue (tests) → vrai (aucun filtre géométrique). Source UNIQUE du test « à distance de frappe ». */
export function inFiringBand(resolveTrapping: TrappingResolver, scene: Scene | null, shooter: Combatant, target: Combatant, weapon: Weapon, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!shooter.pos || !target.pos) return true;
  if (weapon.type === 'distance') {
    const rm = porteeDeTir(resolveTrapping, shooter, weapon, cat);
    return rm != null && rangeBandId(distanceDeCombat(scene, shooter, target, cat), rm, sceneMetresPerTile(scene), cat, reglesIgnorees(shooter, weapon, cat)) != null;
  }
  return distanceDeContact(scene, shooter, target, cat) <= reachTiles(weapon, echelleDe(scene));
}

/** Alliés (même camp) encore actifs, hors `c`, et À PORTÉE de `weapon` (LDB 14 l.30 : « à distance »).
 *  Sans position connue (tests), on ne filtre pas. Hors bataille, aucun : #3892 (P2). */
function alliesAtRange(resolveTrapping: TrappingResolver, scene: Scene | null, battle: BattleState | null, c: Combatant, weapon: Weapon, cat: Catalogue): Combatant[] {
  return (battle?.combatants ?? []).filter((x) => x.id !== c.id && campOf(x) === campOf(c) && !isOutOfAction(x, cat) && inFiringBand(resolveTrapping, scene, c, x, weapon, cat));
}

/**
 * Tir rapide de l'IA, `LDB 11 l.97-103`. Boucle reprenable (#997) : suite `enchainement: 'tirRapide'`
 * (patron `runCleaveChain`), `faits` = tireurs déjà passés. Rend `true` quand un tir tient la main.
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
    const voit = makeLosMemo(scene, smokeOf(battle, shooter, get().catalogue), get().catalogue).clear;
    vus = [...vus, shooter.id];
    // Cible à portée et en Ligne de Vue : LDB 13 l.114 ; le plus proche d'abord est un choix de code. La LdV se tranche ici (`cibleDegagee`, au
    // point visé `pointVise` que vise aussi `resolveAttack`) AVANT le gate : un candidat masqué ne consomme aucun Test.
    const t0 = battle.combatants
      .filter((f) => peutPrendrePourCible(shooter, f, cat) && !!f.pos)
      .map((f) => ({ f, weapon: firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, shooter, f, undefined, battle.combatants, undefined, undefined, get().catalogue) }))
      .filter((x) => x.weapon.type === 'distance' && inFiringBand(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, shooter, x.f, x.weapon, get().catalogue)
        && !horsDuTirEnSelle(get(), battle, shooter, x.f, x.weapon, cat)) // AA 09 l.40
      .sort((a, b) => distanceDeCombat(get().scene, shooter, a.f, get().catalogue) - distanceDeCombat(get().scene, shooter, b.f, get().catalogue))
      .find((x) => cibleDegagee(scene, shooter.pos!, x.f, voit, get().catalogue))?.f;
    if (!t0) continue;
    const weapon = firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, shooter, t0, undefined, battle.combatants, undefined, undefined, get().catalogue);
    const main = attackHandGate(shooter, weapon.uid);
    if (!main) return jouerLeTirRapide(get, set, shooter, t0, vus);
    testerLaMain(get, set, shooter, main, { mode: 'tirRapide', cibleId: t0.id, faits: vus });
    return true;
  }
  ouvrirLeRound(get, set);
  return false;
}

/** Le Tir rapide de `tireur` sur `cible`, son Test de main passé ou sans objet ; `faits`, les tireurs déjà passés, lui
 *  compris. Rend `true` quand le tir, ou le suivant, tient la main. LDB 11 l.97-103 */
function jouerLeTirRapide(get: Get, set: SetFn, tireur: Combatant, cible: Combatant, faits: string[]): boolean {
  const weapon = firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, tireur, cible, undefined, get().battle!.combatants, undefined, undefined, get().catalogue);
  payerLeTirRapide(get, set, tireur);
  bus.emit(EVT.SCENE_DIRTY);
  const suite: SuiteDeCoup = { enchainement: { mode: 'tirRapide', faits } };
  if (maybeOpenDefense(get, set, tireur, cible, weapon, suite)) return true;
  const r = resolveAttack(get, tireur, cible, weapon);
  if (!r) return runPreemptShots(get, set, faits);
  return applyAttackResult(get, set, tireur, r.victim ?? cible, r.weapon, r.res, { suite }) === MAIN_RENDUE;
}

/** Le prix d'un Tir rapide, payé AVANT le coup : l'op `loseTurn` du talent sur `tireur`, dont le fait entre au journal
 *  avant le résultat. LDB 11 l.103 */
export function payerLeTirRapide(get: Get, set: SetFn, tireur: Combatant): void {
  const { catalogue } = get();
  const source = garanti(tirRapideDe(tireur, catalogue), tireur.id, 'Tir rapide').source;
  const faits = applyOps(tireur, [{ op: 'loseTurn', cause: 'prise' }], { idNeuf: get().forgerUnId, auteurId: null, catalogue, source });
  journaliser(get, set, faits, 'tir', { actorId: tireur.id });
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

/** Les effets peuvent remplacer la bataille. La transition ne transporte que le nouveau
 *  compteur ou le budget du Tour et s'applique à la bataille courante après les effets. */
function publierLaTransition(set: SetFn, suite:
  | { kind: 'round'; round: number }
  | ({ kind: 'tour' } & Pick<BattleState, 'turn' | 'movementUsed' | 'acted' | 'reserveTenue' | 'engageAuDebutDuTour'>),
): void {
  set(({ battle }) => {
    if (!battle) return {};
    if (suite.kind === 'round') return { battle: { ...battle, turn: 0, round: suite.round } };
    const { turn, movementUsed, acted, reserveTenue, engageAuDebutDuTour } = suite;
    return { battle: { ...battle, ...etatDeTourNeuf(), turn, movementUsed, acted, reserveTenue, engageAuDebutDuTour } };
  });
}

/**
 * OUVRE LE TOUR de rang `turn`, point UNIQUE des deux ouvertures (`ouvrirLeRound`, `advanceTurn`) : les postures du tour
 * passé de l'actif expirent (Sur la défensive, LDB 13 l.110 ; Maniement de deux armes, LDB 10 l.767-773), ses dus
 * (`loseNext*` : Oups! 61-80, Tir rapide LDB 11 l.97-103, `loseTurn`) et ses effets de début de tour
 * (`fireTurnStartTriggers`), puis son gate d'action (`resolveActGates`, LDB 71 l.35) et ses Tests de repérage (`ouvrirLesReperages`, VDM 12 l.556) se replient dans le budget du tour
 * posé. Rend `false` quand le combat s'achève à l'ouverture.
 */
function ouvrirLeTour(get: Get, set: SetFn, turn: number): boolean {
  const ouvert = get().battle;
  if (!ouvert || ouvert.over) return false;
  ecoulerLeTour(get, set, ouvert.order[turn], 'debut');
  const battle = get().battle ?? ouvert;
  const actif = inBattleId(battle, battle.order[turn]);
  let movementUsed = 0;
  let acted = false;
  let reserveTenue: BattleState['reserveTenue'];
  const engageAuDebutDuTour = actif && isEngaged(actif, battle.combatants, get().catalogue) ? actif.id : undefined; // CRB 115 l.374
  if (actif) {
    actif.defensiveStance = false;
    actif.dualStrikeDefensePenalty = undefined;
    actif.bouclierAFrappe = undefined;
    if (actif.loseNextMovement) { ({ movementUsed } = mouvementDonne(get().scene, battle, actif, get().catalogue)); actif.loseNextMovement = undefined; }
    // VDM 02 l.139
    if (actif.loseNextAction) { acted = true; reserveTenue = actif.loseNextAction.cause === 'perdue' ? 'actionPerdue' : undefined; actif.loseNextAction = undefined; }
    if (actionDeLaMonturePrise(actif)) acted = true; // AA 09 l.27
    fireTurnStartTriggers(get, set, actif);
    const gate = resolveActGates(get, set, actif);
    ouvrirLesReperages(get, set, actif);
    const courant = get().battle;
    if (!courant || courant.over) return false;
    courant.log = prolonger(get(), courant.log, gate.lines.map((line) => ev('detail', line, actif.id)));
    if (gate.loseAction && !acted) { acted = true; reserveTenue = 'actionPerdue'; }
    if (gate.loseMovement && movementUsed === 0) ({ movementUsed } = mouvementDonne(get().scene, courant, actif, get().catalogue));
  }
  publierLaTransition(set, { kind: 'tour', turn, movementUsed, acted, reserveTenue, engageAuDebutDuTour });
  if (checkBattleOver(get, set)) return false;
  bus.emit(EVT.SCENE_DIRTY);
  if (actif) fuiteDeLaMontureNonDressee(get, set, actif);
  if (actif) jouerLeMouvementImpose(get, set, actif);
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
    battle = get().battle;
    if (!battle || battle.over) return;
  }
  if (!ouvrirLeTour(get, set, turn)) return;
  openRoundStartPsych(get, set);
  if (get().pendingCascade) return; // la cascade tient la main ; sa fermeture reprendra l'IA
  maybeRunEnemyTurn(get, set);
}

/** Use/détruit l'arme sur l'ItemInstance SOURCE (héros → persiste, `recomputeLoadout` re-dérive),
 *  sinon sur le Weapon actif (ennemi/figurant, transient). Respecte Incassable (LDB 62 l.262). Rend ce que l'usure a
 *  fait de l'arme : le site qui JOURNALISE la casse lit son issue, il ne la re-déduit pas de l'état de l'arme.
 *
 *  `deSolide` = le 1d10 de la Sauvegarde Solide, TOMBÉ À LA PORTE (#1508 T3b-4) : cette écriture ne
 *  jette plus rien, elle DÉCIDE avec le dé reçu (LDB 60 l.30-32). Une arme Solide dont la destruction
 *  est demandée SANS dé est une grappe mal servie : le refus est nommé, jamais une casse en silence. */
function wearActiveWeapon(c: Combatant, weapon: Weapon, destroy: boolean, deSolide: number | undefined, cat: Catalogue): FaitDObjet {
  return faitDObjet(c, objetTenu(weapon), usure(c, weapon, destroy, deSolide, cat));
}

function usure(c: Combatant, weapon: Weapon, destroy: boolean, deSolide: number | undefined, cat: Catalogue): IssueDObjet {
  if (!destroy) return endommagerLArmeTenue(c, weapon, cat);
  const it = objetSourceDeLArme(c, weapon);
  if (isUnbreakable(it ?? weapon, cat)) return 'intacte'; // LDB 62 l.262
  // DÉJÀ brisée : la cassure a eu lieu, il n'y a plus de « cassure instantanée » contre quoi sauver
  // (LDB 60 l.30) — c'est pourquoi la grappe n'a pas demandé de dé (`engine/oups.desDOups`).
  if (it?.destroyed) return 'brisee';
  // Sauvegarde Solide(N) contre une cassure instantanée : 1d10 ≥ seuil → l'arme résiste (LDB 60 l.30-32).
  const thr = solideSaveThreshold(weapon, cat);
  if (thr != null) {
    // Seuil imperdable : la porte n'a ouvert aucun dé (`engine/oups.desDOups`) parce qu'aucun n'aurait
    // décidé — l'arme est sauvée sans dé (LDB 60 l.30).
    if (sauvegardeImperdable(thr)) return 'imperdable';
    if (deSolide == null) {
      throw new Error(`#1508 — « ${weapon.label} » est Solide (${thr}+) et sa destruction est demandée sans le dé de Sauvegarde `
        + '(engine/oups.desDOups) : la sauvegarde se joue à la porte, elle ne se saute pas.');
    }
    if (seuilAtteint({ ...D10_AU_MOINS, indice: thr }, deSolide)) return 'sauvee';
  }
  if (it) {
    it.destroyed = true;
    rederiverLArmeTenue(c, weapon, cat);
  } else lacherLArme(c, weapon, cat);
  return 'brisee';
}

/**
 * OUVRE à la porte UN dé de la grappe d'une CASSE D'ARME (#1508 T3b-4) — FABRIQUE UNIQUE des deux
 * lectures : SEUIL (Sauvegarde Solide, `LDB 60 l.30` : la rangée montre « ≥ Solide (9+) » AVANT le
 * lancer), TABLE (Incidents de Tir par Salve, `AA 10 l.270-277` : la LIGNE tirée est montrée, comme
 * une Blessure critique) et RANG (l'allié touché, `LDB 14 l.30`). Les dés sont servis UN à la fois, dans l'ordre
 * de la grappe.
 *
 * AUCUNE gate de possession : l'étape est poussée pour TOUT porteur, et c'est le socle qui décide de
 * la fenêtre (`cascade.tirageSansSiege` — un porteur qu'aucun siège ne tient voit son dé roulé d'office).
 */
function ouvrirDeDeCasse(set: SetFn, porteur: Combatant, demande: DemandeDeCasse, casse: PendingCasseDArme, cat: Catalogue): void {
  const id = `casse-${porteur.id}-${demande.cle}`;
  const { genre, enjeu } = GENRE_DE_DEMANDE[genreDeLaDemande(demande)];
  const stake = combatStakeRef(enjeu, undefined, cat);
  const commun = { kind: genre, label: demande.libelle, actorId: porteur.id, casse };
  if (!demande.spec) {
    // MÊME séquence d'accueil que le dé en seuil (`pushDie` ci-dessous) : la grappe ne se scinde pas
    // en deux fenêtres — d'où l'append direct plutôt que `pushTable` (qui vise la séquence 'combat').
    pushStep(set, (index) => tableStep({
      ...commun, id: `${id}-${index}`, icon: 'objet/arme',
      table: { tableId: demande.lecture.tableId },
      stake,
    }), revealPurpose('sequence', false));
    return;
  }
  pushDie(set, {
    ...commun,
    id,
    icon: 'objet/arme',
    spec: demande.spec,
    ...(demande.lecture.kind === 'seuil' ? { seuil: { ...D10_AU_MOINS, indice: demande.lecture.indice, source: demande.lecture.source, dome: false } } : { stake }),
  }, revealPurpose('sequence', false));
}

/** Ce que l'Oups `r` fait de l'arme : la casse que décide sa Sauvegarde Solide (`des`), puis le Dégât d'arme de son
 *  résultat. Partagé par l'application (`applyOups`) et la prévision (`faitsPrevusDeLOups`). LDB 14 l.21-30, l.34 ;
 *  LDB 60 l.30-32, l.50. */
function usureDeLOups(c: Combatant, weapon: Weapon, r: OupsResolved, des: Map<string, number>, cat: Catalogue): { casse?: FaitDObjet; faits: FaitDObjet[] } {
  const casse = casseSurMaladresse(weapon, r, cat) ? wearActiveWeapon(c, weapon, true, des.get(CLE_SOLIDE), cat) : undefined;
  const usure = r.kind === 'weaponDamageActLast' ? wearActiveWeapon(c, weapon, false, undefined, cat) : undefined;
  return { ...(casse ? { casse } : {}), faits: [casse, usure].filter((f): f is FaitDObjet => !!f) };
}

/** Les combattants que l'Oups `r` de `c` expose : les alliés à portée d'un `hitAlly` (LDB 14 l.30), l'équipage d'une
 *  arme d'équipe hors porteur pour un Incident de tir (MDG 12 l.464) ; aucun pour un autre Oups. Lu par l'application
 *  (`applyOups`) et la prévision (`faitsPrevusDeLOups`). */
function exposesDeLOups(s: Jeu, c: Combatant, weapon: Weapon, r: OupsResolved, cat: Catalogue): Combatant[] {
  if (r.kind === 'hitAlly') return alliesAtRange(objetDuNarratif(s.campaignNarratif, cat), s.scene, s.battle, c, weapon, cat);
  if (!r.explosion || !hasQuality(weapon, 'arme-d-equipe', cat) || !c.mannedPoste) return [];
  return exposedCrew((c.mannedPoste.crewIds ?? []).filter((id) => id !== c.id).map((id) => porteurParId(s, id)).filter((x): x is Combatant => !!x));
}

/** Le combattant que touche le coup `coup` de la Salve de `c`, sa Localisation à tirer (AA 10 l.275-276) : clé de son dé. */
const cleDeSalve = (coup: number, cible: Combatant): string => `${CLE_DE_SALVE}${coup}-${cible.id}`;
const CLE_DE_SALVE = 'salve-';
const CLE_JAMBE = 'jambe';
const CLE_ALLIE = 'allie';

/** La Salve de l'Incident de Tir `r` de `c`, son dé de table tombé, et ceux qu'elle touche. AA 10 l.264, l.270-277 */
function salveDeLOups(c: Combatant, weapon: Weapon, exposes: readonly Combatant[], des: ReadonlyMap<string, number>, cat: Catalogue) {
  const die = des.get(CLE_DE_LA_TABLE_DE_SALVE);
  return die === undefined ? null : { ...lireSalveMisfire(die, loadRegister(c, weapon).chambered ?? 0, cat), touches: [c, ...exposes] };
}

/** Les dés que la Maladresse `m` demande encore, dans l'ordre : ceux de son tirage et de l'arme (`desDOups`), puis, la
 *  rangée connue, la jambe tordue (LDB 14 l.29), l'allié touché parmi plusieurs (LDB 14 l.30) et la Localisation de
 *  chaque touche d'une Salve (AA 10 l.275-276 ; LDB 13 l.133). */
function desDeLaMaladresse(s: Jeu, c: Combatant, weapon: Weapon, m: Maladresse, des: ReadonlyMap<string, number>, cat: Catalogue): DemandeDeCasse[] {
  const premiers = desDOups(c, weapon, m, des, cat);
  if (premiers.length) return premiers;
  const r = garanti(oupsTire(m, des, cat), c.id, 'tirage de la Maladresse');
  const suite: DemandeDeCasse[] = [];
  if (r.kind === 'trauma') suite.push({ cle: CLE_JAMBE, libelle: tr('step.localisation'), lecture: { kind: 'table', tableId: TABLE_DE_LA_JAMBE } });
  const exposes = exposesDeLOups(s, c, weapon, r, cat);
  if (r.kind === 'hitAlly' && exposes.length > 1) suite.push({ cle: CLE_ALLIE, spec: { n: 1, sides: exposes.length }, libelle: tr('step.allieTouche', { allies: exposes.map((x, i) => `${i + 1} : ${nomDe(x)}`).join(', ') }), lecture: { kind: 'rang' } });
  const salve = r.kind === 'misfire' ? salveDeLOups(c, weapon, exposes, des, cat) : null;
  if (salve && salve.entry.location !== 'brasPrincipal') {
    for (let coup = 1; coup <= salve.hits; coup++) {
      for (const cible of salve.touches) suite.push({ cle: cleDeSalve(coup, cible), libelle: tr('step.localisationDe', { name: nomDe(cible) }), lecture: { kind: 'table', tableId: tableDeLocalisation(cible.bodyShape ?? 'humanoide', cat) } });
    }
  }
  return suite.filter((d) => !des.has(d.cle));
}

/** Le genre d'étape et l'enjeu de chaque dé d'une grappe. */
const GENRE_DE_DEMANDE = {
  tirage: { genre: 'jetDeMaladresse', enjeu: 'maladresse' },
  casse: { genre: 'casseDArme', enjeu: 'artillerie-salve-incident' },
  touche: { genre: 'toucheDeMaladresse', enjeu: 'maladresse' },
} as const;
const genreDeLaDemande = ({ cle, lecture }: DemandeDeCasse): keyof typeof GENRE_DE_DEMANDE =>
  cle === CLE_TIRAGE ? 'tirage' : lecture.kind === 'seuil' || cle === CLE_DE_LA_TABLE_DE_SALVE ? 'casse' : 'touche';

/** Ce que l'Oups `r` de `c` fait sans dé, à lui et à ses `exposes` (`exposesDeLOups`) : la Blessure qu'il s'inflige
 *  (LDB 14 l.24) ; Sonné faute d'allié à portée (LDB 14 l.30) ; les Blessures de son Incident de tir au Bras principal
 *  (LDB 14 l.34 ; LDB 13 l.159), puis celles de chaque servant exposé (MDG 12 l.464). Partagé par l'application
 *  (`applyOups`) et la prévision (`faitsPrevusDeLOups`). */
function oupsSansDe(c: Combatant, weapon: Weapon, r: OupsResolved, exposes: readonly Combatant[], cat: Catalogue): Applique {
  const a: Applique = [];
  switch (r.kind) {
    case 'selfWound':
      loseWounds(c, 1, c.id, a, 'sans', cat, undefined, { entite: OUPS });
      break;
    case 'hitAlly':
      if (exposes.length) break;
      a.push(...poserLEtat(c, COND.sonne, 1, cat, { source: { entite: OUPS } }));
      break;
    case 'misfire': {
      if (!r.explosion) break;
      const degats = effectiveWeaponDamage(weapon, forceDuPorteur(c, cat), cat) + r.explosion.dr;
      for (const cible of [c, ...exposes]) a.push(...toucherDeLOups(c, weapon, cible, brasDeLaMain('main'), degats, jetDeLOups(r, null), cat));
      break;
    }
  }
  return a;
}

/** Le jet pour toucher d'un Oups : le Test qui l'a causé, un échec, et le numéro de sa Localisation (`JetPourToucher`).
 *  LDB 14 l.30, l.34 ; CRB 036 l.92 */
const jetDeLOups = (r: OupsResolved, numeroDeLocalisation?: number | null): JetPourToucher => ({ roll: jetDuTest(r), critical: false, numeroDeLocalisation });

/** Une touche qu'inflige l'Oups de `c` à `cible` : son coup, rattaché à la rangée, puis ce que ses Blessures font.
 *  LDB 14 l.30, l.34 ; MDG 12 l.464 ; AA 10 l.264 */
function toucherDeLOups(c: Combatant, weapon: Weapon, cible: Combatant, lieu: HitLocation, degats: number, jet: JetPourToucher, cat: Catalogue): Applique {
  const { entree, blessures } = coupSansJet(weapon, c, cible, lieu, degats, jet, cat);
  const a: Applique = [{ ...entree, rattache: true }];
  loseWounds(cible, blessures, c.id, a, null, cat);
  return a;
}

/** LA PRÉVISION de la Maladresse tirée (#4574) : les faits que son application pose sans dé, l'usure de l'arme
 *  (`usureDeLOups`) puis ce que l'Oups fait au porteur et à ses exposés (`oupsSansDe`), sur une copie du porteur, de
 *  l'arme et des exposés ; aucun tant qu'un dé de sa grappe reste à jeter (`desDeLaMaladresse`). */
function faitsPrevusDeLOups(s: Jeu, step: CascadeStep, cat: Catalogue): Applique {
  const c = step.actorId ? porteurParId(s, step.actorId) : undefined;
  const die = step.table?.result?.die;
  if (!c || die === undefined || step.casse?.reprise.mode !== 'oups') return [];
  const { weapon, maladresse } = step.casse.reprise;
  const des = new Map(step.casse.des).set(CLE_TIRAGE, die);
  if (desDeLaMaladresse(s, c, weapon, maladresse, des, cat).length) return [];
  const r = garanti(oupsTire(maladresse, des, cat), c.id, 'tirage de la Maladresse');
  const copie = structuredClone({ c, weapon, exposes: exposesDeLOups(s, c, weapon, r, cat) });
  const { faits } = usureDeLOups(copie.c, copie.weapon, r, new Map(), cat);
  return [...faits.map((f) => entreeDeFait(c, f)), ...sansReactionAuxEtats(() => oupsSansDe(copie.c, copie.weapon, r, copie.exposes, cat))];
}

/** La règle d'une Maladresse, cause du Mouvement ou de l'Action qu'elle fait perdre. LDB 14 l.27-28 */
const OUPS = { kind: 'regle', id: 'maladresse-tableau-des-oups' } as const;

/**
 * Applique l'effet du Tableau des Oups ! au combattant `c` (mute + journalise). LDB 14 l.21-30.
 *
 * POINT D'APPLICATION (#1508 T3b-4) : tant qu'un dé de sa grappe reste à jeter
 * (`desDeLaMaladresse`), RIEN n'est appliqué : l'étape s'ouvre
 * avec sa charge de reprise et la fonction rend `MAIN_RENDUE`. Ses appelants CONSOMMENT ce retour.
 * `des` = les dés DÉJÀ TOMBÉS de la grappe, par clé ; `coup` = la queue du coup qui l'a déclenchée,
 * emportée par la charge pour être jouée à la reprise (le site appelant l'a rendue suspendue).
 */
export function applyOups(get: Get, set: SetFn, c: Combatant, weapon: Weapon, maladresse: Maladresse, des: Map<string, number> = new Map(), coup?: QueueDuCoup): typeof MAIN_RENDUE | { faits: FaitDObjet[] } {
  const { catalogue } = get();
  const [reste] = desDeLaMaladresse(get(), c, weapon, maladresse, des, catalogue);
  if (reste) {
    ouvrirDeDeCasse(set, c, reste, { des: [...des], reprise: { mode: 'oups', actorId: c.id, weapon, maladresse, ...(coup ? { coup } : {}) } }, catalogue);
    return MAIN_RENDUE;
  }
  const r = garanti(oupsTire(maladresse, des, catalogue), c.id, 'tirage de la Maladresse');
  const log: EntreeDuJournal[] = [entreeDeDonnee({ category: 'oups', id: r.id }, { nature: 'maladresse', nom: nomDe(c), jet: r.roll, libelle: dataLabel(r.label) })];
  // UNE Sauvegarde Solide par Maladresse (`engine/oups.desDOups`, #1764) : l'issue se DÉCIDE une fois,
  // et chaque cause de cassure la LIT — Bâclé (LDB 60 l.50), Incident de tir (LDB 14 l.34), Salve.
  const { faits } = usureDeLOups(c, weapon, r, des, catalogue);
  log.push(...faits.map((f) => entreeDeFait(c, f)));
  const degats = effectiveWeaponDamage(weapon, forceDuPorteur(c, catalogue), catalogue) + (jetDuTest(r) % 10);
  const exposes = exposesDeLOups(get(), c, weapon, r, catalogue);
  log.push(...oupsSansDe(c, weapon, r, exposes, catalogue));
  switch (r.kind) {
    case 'weaponDamageActLast':
      c.actLastNextRound = true;
      break;
    case 'actionPenalty':
      c.nextActionPenalty = r.mod;
      break;
    case 'loseMovement':
    case 'loseAction':
      log.push(...applyOps(c, [{ op: 'loseTurn', what: r.kind === 'loseMovement' ? 'movement' : 'action' }], { idNeuf: get().forgerUnId, auteurId: null, catalogue, source: OUPS }));
      break;
    case 'trauma': {
      c.criticalWounds = (c.criticalWounds ?? 0) + 1; // LDB 14 l.29
      const leg = lieuTire(TABLE_DE_LA_JAMBE, des.get(CLE_JAMBE), catalogue); // LDB 14 l.29
      log.push(...poserLesSequelles(c, [traumaAvecConvalescence(dechirureFractureFicheId('dechirure', 'mineur', leg), bonus(effectiveChar(c, 'endurance', catalogue)), leg, catalogue)]));
      break;
    }
    case 'hitAlly': {
      if (exposes.length) {
        const ally = exposes[(des.get(CLE_ALLIE) ?? 1) - 1];
        const loc = hitLocationByShape(reverseRoll(jetDuTest(r)), ally.bodyShape, catalogue);
        log.push(...toucherDeLOups(c, weapon, ally, loc, degats, jetDeLOups(r), catalogue)); // LDB 13 l.159
      }
      break;
    }
    case 'misfire': {
      // AA 10 l.264, l.270-277
      const salve = salveDeLOups(c, weapon, exposes, des, catalogue);
      if (salve) {
        log.push({ ...entreeDeDonnee({ category: 'artilleryMisfire', id: salve.id }, { nature: 'prose' }), rattache: true });
        for (let coup = 1; coup <= salve.hits; coup++) {
          for (const s of salve.touches) {
            const numero = des.get(cleDeSalve(coup, s)) ?? null;
            const loc = salve.entry.location === 'brasPrincipal' ? brasDeLaMain('main') : lieuTire(tableDeLocalisation(s.bodyShape ?? 'humanoide', catalogue), numero ?? undefined, catalogue);
            log.push(...toucherDeLOups(c, weapon, s, loc, degats, jetDeLOups(r, numero), catalogue));
          }
        }
      }
      if (!r.explosion) unloadWeapon(c, weapon); // CRB 036 l.112
      else if (tableDIncidentDeTir(catalogue)) effrayerDuBruit(get, set, (entree) => log.push(entree));
      break;
    }
  }
  journaliser(get, set, log, 'information', { actorId: c.id });
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  return { faits };
}

/** L'ARME dont CETTE grappe joue la casse, quel que soit le point d'application qui reprendra.
 *  `undefined` : la lame piégée n'est plus entre les mains de son porteur (lue par `uid`). */
function armeDeLaCasse(get: Get, casse: PendingCasseDArme): Weapon | undefined {
  const reprise = casse.reprise;
  if (reprise.mode === 'oups') return reprise.weapon;
  const porteur = porteurParId(get(), reprise.bt.attackerId);
  return porteur?.weapons.find((w) => w.uid === reprise.bt.weaponUid);
}

/** LES DEMANDES en attente de la grappe — LECTURE UNIQUE par mode de reprise : c'est
 *  elle qui dit quelle demande CETTE étape sert (la première non servie, comme à l'ouverture). */
function demandesDeLaCasse(get: Get, casse: PendingCasseDArme): DemandeDeCasse[] {
  const reprise = casse.reprise;
  const { catalogue } = get();
  if (reprise.mode === 'piegeALame') {
    const porteur = porteurParId(get(), reprise.bt.attackerId);
    const lame = porteur?.weapons.find((w) => w.uid === reprise.bt.weaponUid);
    return porteur && lame ? desDeBrisDeLame(porteur, lame, catalogue).filter((d) => !casse.des.some(([cle]) => cle === d.cle)) : [];
  }
  const c = porteurParId(get(), reprise.actorId);
  return c ? desDeLaMaladresse(get(), c, reprise.weapon, reprise.maladresse, new Map(casse.des), catalogue) : [];
}

/**
 * Réaction de Porte-bouclier en défense (AA 13 l.80, l.84 ; CRB 021 l.592). Coût et éligibilité en
 * DONNÉE (`shieldReactionCost`), réactions offertes sous le cœur (`reactionsDuBouclier`), sur une défense gagnée
 * (`reactionSurDefenseGagnee`). Débite la réserve et marque la cadence quand la réaction part (`payerLaReaction`) :
 * la poussée s'applique ici, et rend `MAIN_RENDUE` quand une étape attend ; `degats`, la frappe passe par
 * `jouerLaFrappePassive`.
 * #1595 c.6234104573 ; #1093.
 */
function applyShieldReaction(get: Get, set: SetFn, defender: Combatant, attacker: Combatant, kind: ReactionDeBouclier, parryWeapon: Weapon | undefined, defenseGagnee: boolean): 'degats' | typeof MAIN_RENDUE | undefined {
  const battle = get().battle;
  if (!battle || isOutOfAction(defender, get().catalogue)) return undefined;
  const cat = get().catalogue;
  const cost = shieldReactionCost(defender, parryWeapon, cat);
  if (cost <= 0 || defender.usedShieldReactionRound || spendableAdvantage(get().battle, defender) < cost) return undefined;
  if (!reactionsDuBouclier(cat).includes(kind) || (!defenseGagnee && reactionSurDefenseGagnee(kind, cat))) return undefined;
  payerLaReaction(get, defender, cost);
  if (kind === 'degats') return 'degats';
  for (const d of corpsDuCouple(battle, defender)) desengagerLeCouple(battle, attacker, d); // CRB 021 l.592
  const repousse = corpsQuiRecule(battle.combatants, attacker);
  let attend = false;
  if (defender.pos && repousse?.pos && !isOutOfAction(attacker, cat)) {
    const { scene } = get();
    const r = pushAway(scene!, sensDepuis(defender.pos, repousse.pos, echelleDe(scene)), repousse.pos, casesDeLaPoussee(scene), moveEnv(scene, battle, repousse, cat), cat);
    attend = r.pushed > 0 && poserLeRecul(get, set, attacker, r).attend;
  }
  journaliser(get, set, [], 'information', { extra: [evDuGeste('detail', { id: defender.id, nom: nomDe(defender) }, { verbe: 'repousserAuBouclier', cible: { id: attacker.id, nom: nomDe(attacker) } })] });
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  return attend ? MAIN_RENDUE : undefined;
}

/**
 * UNE DÉFENSE EST-ELLE EN COURS ? (#1852) — LE prédicat du slot `pendingDefense`, lu par la PORTE
 * d'ouverture (`maybeOpenDefense`, par où passe `runCleaveChain`) et par les trois FILES de frappes
 * (`drainerLesGratuites`, `resolveFreeAttacks`, `aiCreatureFreeAttacks`). LDB 85 l.41-43 : une attaque
 * gratuite est un Test d'attaque COMPLET, donc résolue entièrement — fenêtre du défenseur comprise —
 * avant que la suivante soit déclarée. Une file qui le lit s'ARRÊTE sans rien consommer : sa frappe
 * est reprise à la fermeture.
 */
export function defenseEnCours(s: Pick<Jeu, 'pendingDefense'>): boolean {
  return s.pendingDefense != null;
}

/** L'étape de choix Piéger ou Critique d'une parade Piège-lame, avec ses lignes de portée et d'issue : le flux de la mêlée
 *  et l'outillage de recette la poussent (`pushChoice`). Sous `arrachement`, chaque option dit aussi si le défenseur saisit
 *  la lame (offert quand `saisie`) et s'il tente de la briser. Le défaut est le choix de l'IA : piéger, saisir si elle le
 *  peut, tenter la brisure ; le geste du Critique en parade, lame à portée. LDB 62 l.278-280 ; CRB 086 l.270-272 */
export function choixPiegeLame(
  pbt: PendingBladeTrap, defenseur: Combatant, attaquant: Combatant, parade: Weapon, regime: NonNullable<QualityCapabilities['piegeALame']>, saisie: boolean,
): ChoiceSpec {
  const arrachement = regime === 'arrachement';
  const pieger = arrachement
    ? [
      ...(saisie ? [{ key: 'saisirEtBriser', label: tr('opt.saisirEtBriserLaLame') }, { key: 'saisir', label: tr('opt.saisirLaLame') }] : []),
      { key: 'briser', label: tr('opt.piegerEtBriserLaLame') }, { key: 'piege', label: tr('opt.piegerLame') },
    ]
    : [{ key: 'piege', label: tr('opt.piegerLame') }];
  return {
    id: `cons-piege-a-lame-${pbt.defenderId}`, kind: 'piegeALame', actorId: pbt.defenderId, icon: 'objet/arme',
    label: tr('step.paradePiegerLame'),
    options: [...pieger, { key: 'critique', label: tr('opt.coupCritique') }],
    defaultChoice: pieger[0].key, piegeLame: pbt, meta: { differeLaSuite: true },
    outcome: recapDe([entreeDeGeste({ id: defenseur.id, nom: nomDe(defenseur) }, {
      verbe: 'placerUnCritique', cible: { id: attaquant.id, nom: nomDe(attaquant) }, circonstance: 'enDefense', piege: { parade: objetTenu(parade), lame: objetTenu(pbt.weapon) },
    })]),
  };
}

/** Pousse le choix Piéger/Critique (`choixPiegeLame`) et y suspend le Coup Critique sur l'attaquant, avec l'attaquant
 *  d'avant le coup. Sous `arrachement`, la saisie au vol est offerte au défenseur qui porte un effet `onSaisieEnLAir`, a
 *  du Momentum à dépenser et une main libre qui peut tenir la lame. LDB 62 l.278 ; LDB 17 l.32 ; CRB 086 l.272 ;
 *  CRB 021 l.195 */
export function proposerLePiegeALame(get: Get, set: SetFn, pbt: PendingBladeTrap, defenseur: Combatant, attaquant: Combatant, parade: Weapon): void {
  const etat = get();
  const cat = etat.catalogue;
  const regime = garanti(hasBladeTrap(parade, cat), parade.uid, 'régime de la parade Piège-lame');
  const objet = objetSourceDeLArme(attaquant, pbt.weapon);
  const saisie = regime === 'arrachement' && spendableAdvantage(etat.battle, defenseur) > 0 && !!objet && !!mainLibrePour(defenseur, objet, cat)
    && effectSourcesOf(defenseur, objetDuNarratif(etat.campaignNarratif, cat), undefined, cat).some((src) => src.effects.some((e) => e.trigger === 'onSaisieEnLAir'));
  const choix = choixPiegeLame(pbt, defenseur, attaquant, parade, regime, saisie);
  pushChoice(set, choix);
  suspendreLeCritique(set, choix.id, attaquant.id, instantaneAvantLeCoup(attaquant));
}

/** REFUS d'ouverture : un producteur déclare une frappe par-dessus une défense vivante. DEV = throw
 *  (le producteur fautif se voit au premier passage) ; PROD = journal. CE QUI EST GARANTI : la frappe
 *  n'est jamais résolue SANS la fenêtre de son défenseur (LDB 85 l.41-43), et le `true` rendu empêche
 *  l'appelant de retomber sur la résolution instantanée. CE QUI NE L'EST PAS : cette frappe-là est
 *  ABANDONNÉE — aucun producteur ne la remet en file ; la file de frappes du tour est #1858. */
function refuserLaDefense(attacker: Combatant, target: Combatant): boolean {
  const msg = `[combat] défense déjà ouverte : ${attacker.label} déclare une frappe sur ${target.label} `
    + 'avant que la précédente soit résolue — la frappe est refusée.';
  console.error(msg);
  if (import.meta.env?.DEV) throw new Error(msg);
  return true;
}

/** OUVRE la fenêtre de Défense HÔTÉE par la cascade — les trois interpositions (tir réactif, mêlée
 *  réactive, défense du chemin d'attaque piloté) ouvrent la MÊME fenêtre. `pendingDefense`, posé par
 *  l'appelant JUSTE avant, porte la donnée que la fenêtre rend ; l'étape porte la possession du
 *  DÉFENSEUR (`actorId` → son siège), et le mint refuse d'ouvrir sans le pending.
 *
 *  RENVOIE si la fenêtre s'est ouverte : en PROD un refus du mint DÉGRADE (journalise, ne jette pas),
 *  et un appelant qui répondrait `true` d'office laisserait l'attaquant suspendu devant une fenêtre
 *  qui n'existe pas. Le verdict remonte donc au site d'interposition, à lui de résoudre sans elle. */
function openDefenseCascade(get: Get, set: SetFn, target: Combatant): boolean {
  // Une attaque GRATUITE rouvre une défense DANS la même séquence de combat (LDB 85 l.41-43 — chaque
  // gratuite est un Test d'attaque complet, donc SA fenêtre) : l'id se distingue par le compteur de la
  // séquence d'accueil (#1852).
  const step = hostStep(get, { id: idDansLaSequence(get, 'defense-jet', 'combat'), kind: 'jetDeDefense', jet: 'defense', actorId: target.id });
  if (!step) return false;
  openSequence(get, set, { title: tr('step.defense'), icon: 'action/se-defendre', purpose: 'combat', steps: [step] });
  return true;
}

/** Pourquoi la fenêtre de Défense réactive ne s'ouvre pas (`maybeOpenDefense`) ; `null` : elle s'ouvre. */
type RefusDeDefenseReactive = 'defense-en-cours' | 'non-surfacee' | 'tir-non-opposable' | 'sans-arme-de-coup' | 'hors-allonge' | 'ne-peut-se-defendre';

/** Le verdict de la fenêtre de Défense réactive : son refus, ou son ouverture avec, contre un tir, les modes
 *  de défense que la fenêtre offrira. */
function verdictDeDefenseReactive(s: JeuAvecCatalogue, attacker: Combatant, target: Combatant, weapon: Weapon | undefined):
  { refus: RefusDeDefenseReactive } | { refus: null; tir?: { distanceTiles: number; modes: ReturnType<typeof rangedDefenseModes> } } {
  if (defenseEnCours(s)) return { refus: 'defense-en-cours' };
  if (!defenseSurfaced(s, target)) return { refus: 'non-surfacee' };
  const cat = catalogueDu(s);
  // TIR : LDB 62 l.296 ; LDB 14 l.40 ; LDB 14 l.44. LoS acquise : l'IA ne tire que si elle voit (doAttack).
  if (weapon?.type === 'distance') {
    const distanceTiles = distanceDeLAttaque(s, attacker, target, weapon, cat);
    const modes = rangedDefenseModes(objetDuNarratif(s.campaignNarratif, cat), attacker, target, weapon, distanceTiles, true, sceneMetresPerTile(s.scene), bouclierDuBinomeEnJeu(s, target, cat), cat);
    return modes.length ? { refus: null, tir: { distanceTiles, modes } } : { refus: 'tir-non-opposable' };
  }
  if (weapon?.type !== 'melee') return { refus: 'sans-arme-de-coup' };
  if (!auContactDeLaSerie(s, attacker, target) && distanceDeLAttaque(s, attacker, target, weapon, cat) > reachTiles(weapon, echelleDe(s.scene))) return { refus: 'hors-allonge' };
  if (cannotDefend(target, cat)) return { refus: 'ne-peut-se-defendre' }; // LDB 16 l.135
  return { refus: null };
}

/** La raison qui ferme la fenêtre de Défense réactive de `target` contre `weapon`, ou `null`. Lue par
 *  l'outillage de recette qui nomme son refus ; `maybeOpenDefense` lit le verdict entier. */
export function refusDeDefenseReactive(s: JeuAvecCatalogue, attacker: Combatant, target: Combatant, weapon: Weapon | undefined): RefusDeDefenseReactive | null {
  return verdictDeDefenseReactive(s, attacker, target, weapon).refus;
}

/** Le jet d'attaquant DÉJÀ tiré, figé pour la fenêtre de Défense : le Test et la Difficulté qui a fait sa
 *  cible. Lu par les deux interpositions qui reçoivent un coup résolu (`openSurfacedDefense`, `maybeOpenDefense`). */
function jetFige(detail: RollBreakdown, cat: Catalogue): { atk: TestResult; atkCompo: ReturnType<typeof frozenDifficulty> } {
  return { atk: hydrateAttackTR(detail, cat), atkCompo: frozenDifficulty(detail) };
}

/** Ouvre la fenêtre de défense réactive quand rien ne la ferme (`verdictDeDefenseReactive` — le pilote de
 *  l'attaquant n'entre PAS dans la condition). Fige le jet d'attaque et suspend le tour de l'attaquant. Retourne true si la fenêtre s'est
 *  ouverte. Chemin d'attaque INSTANTANÉE (IA, attaques gratuites) ; le chemin d'attaque PILOTÉE (modale
 *  d'attaque) interpose sa défense à l'application, cf. `openSurfacedDefense`. `weapon` : l'arme du coup, la MÊME que
 *  l'appelant passe à `resolveAttack`. `resolu` : le coup dont le jet d'attaquant est DÉJÀ tiré (2ᵉ frappe du
 *  Maniement de deux armes, LDB 10 l.773) — la fenêtre fige ce jet (`jetFige`) au lieu d'en tirer un. */
export function maybeOpenDefense(
  get: Get,
  set: SetFn,
  attacker: Combatant,
  target: Combatant,
  weapon: Weapon,
  suite?: SuiteDeCoup,
  fromCharge?: boolean,
  resolu?: AttackResult,
  feinte?: RefDesignee, // CRB 021 l.262
): boolean {
  if (!resolu) surprendreParLInvisible(get, attacker, target);
  const verdict = verdictDeDefenseReactive(get(), attacker, target, weapon);
  if (verdict.refus === 'defense-en-cours') return refuserLaDefense(attacker, target);
  if (verdict.refus) return false;
  if (verdict.tir) {
    const resolveTrapping = objetDuNarratif(get().campaignNarratif, get().catalogue);
    const { modes, distanceTiles: dist } = verdict.tir;
    const mpt = sceneMetresPerTile(get().scene);
    const { env } = attackEnv(get, attacker, target, weapon);
    const { atk, atkCompo } = resolu?.attackerDetail ? jetFige(resolu.attackerDetail, get().catalogue) : {
      atk: rollRangedAttacker(resolveTrapping, attacker, target, weapon, battleRng(), dist, undefined, env, mpt, get().catalogue), // tir figé
      // La Difficulté du tir figé, avec les mêmes options que `rollRangedAttacker`.
      atkCompo: composeAttack(avecDR(attackModifiers(attacker, target, weapon, { kind: 'distance', distanceTiles: dist, env, metresPerTile: mpt, resolveTrapping }, get().catalogue), visibiliteDeLAttaque(get, weapon, dist * mpt)), get().catalogue),
    };
    const best = bestRangedDefense(resolveTrapping, attacker, target, weapon, dist, true, mpt, bouclierDuBinomeEnJeu(get(), target, get().catalogue), get().catalogue);
    const lignesDeDefense = defenseEnv(get(), target, attacker, parryWeaponOf(target, { parryWeaponUid: best?.parryWeapon?.uid }, get().catalogue));
    set({
      pendingDefense: {
        attackerId: attacker.id, defenderId: target.id, weapon, location: null, atk, env, atkCompo, defenseEnv: lignesDeDefense,
        mode: best?.mode ?? modes[0], parryWeaponUid: best?.parryWeapon?.uid, modes, distanceTiles: dist, def: null, result: null,
        suite: { mode: 'machine', coup: suite ?? {} },
      },
    });
    return openDefenseCascade(get, set, target);
  }
  // Le MÊME env que resolveAttack (météo, Flanc/dos +20, Surnombre, Combat monté) : le jet figé de la
  // défense réactive l'omettait — un cavalier IA attaquait un héros sans son +20 (LDB 14 l.180). Le
  // drapeau `flankRear` n'est PAS un champ du pending : il n'agit qu'ICI, au GEL du jet d'attaquant
  // (bonus d'Assourdi de flanc, LDB 16 l.29) ; ce qui voyage ensuite dans la fenêtre, c'est `env`.
  const { env, flankRear } = attackEnv(get, attacker, target, weapon);
  if (!resolu?.attackerDetail) applyIncomingMeleeAdvantage(get, attacker, target, weapon); // +1 Avantage si cible Sonnée, AVANT le jet que CE site tire (une seule fois)
  const { atk, atkCompo } = resolu?.attackerDetail ? jetFige(resolu.attackerDetail, get().catalogue) : {
    atk: rollMeleeAttacker(attacker, target, weapon, battleRng(), undefined, env, flankRear, get().catalogue), // jet d'attaque figé, flanc/dos compris
    // Les MÊMES options que le jet figé (flanc/dos compris) : la Difficulté affichée après la fenêtre est
    // celle qui a fait la cible, pas une recomposition d'un contexte appauvri.
    atkCompo: composeAttack(attackModifiers(attacker, target, weapon, { kind: 'melee', env, flankRear }, get().catalogue), get().catalogue),
  };
  // La fenêtre porte le proxy des Dégâts, sinon l'opposition différée le perdrait (le chemin inline le passe,
  // resolveAttack). LDB 14 l.183 ; CRB 036 l.243
  const dmgProxy = dmgProxyDuCoup(get().battle?.combatants, attacker, { fromCharge, gratuite: coupGratuit(suite) }, get().catalogue);
  const defense = defenseDeMelee(target, feinte, get().catalogue);
  const lignesDeDefense = defenseEnv(get(), target, attacker, defaultParryWeapon(target, get().catalogue));
  set({
    pendingDefense: {
      attackerId: attacker.id,
      defenderId: target.id,
      weapon,
      location: null, // l'IA ne vise pas de localisation
      atk,
      env,
      atkCompo,
      defenseEnv: lignesDeDefense,
      ...(dmgProxy ? { dmgProxy } : {}),
      ...defense,
      def: null,
      result: null,
      // CE QUE LA FERMETURE JOUERA : la suite que le producteur aurait passée à `applyAttackResult` sur
      // son chemin instantané (coup nu, maillon de balayage, gratuite — LDB 85 l.41-43).
      suite: { mode: 'machine', coup: suite ?? {} },
    },
  });
  return openDefenseCascade(get, set, target);
}

/**
 * Une fenêtre de Défense va-t-elle s'interposer entre CE jet d'attaque figé et son application ?
 * Test PUR (aucun `set`, aucun jet) — SOURCE UNIQUE consommée par `openSurfacedDefense` (qui ouvre la
 * fenêtre) ET par la modale d'attaque (qui doit taire le verdict d'une résolution `defense:'aucune'`
 * contre PERSONNE, #1004). Deux dérivations séparées divergeraient au premier changement de garde.
 *
 * Gardes : jet d'attaquant posé, sans jet de défense au résultat ; défenseur SURFACÉ (`defenseSurfaced`), capable
 * de défendre (`cannotDefend`) et animé ; tir DÉVIÉ (LDB 14 l.116) et pilonnage de zone
 * (AA 10 l.169/171) n'ouvrent aucune fenêtre ;
 * gardes RAW de mode (portée de mêlée Allonge comprise —
 * RAW-3 ; `rangedDefenseModes` : un tir sans mode reste NON OPPOSÉ, LDB 13 l.125).
 *
 * L'ARME employée se résout par `attackWeaponOf` (#1026) chez TOUS les appelants : une arme lue
 * autrement ferait diverger ce prédicat de la fenêtre réellement ouverte.
 */
export function surfacedDefensePending(s: JeuAvecCatalogue, attacker: Combatant, target: Combatant, weapon: Weapon, pa: PendingAttack): boolean {
  if (pa.defended || !pa.result?.attackerDetail || pa.result.defenderDetail) return false;
  if (pa.siege) return false;
  if (s.battle && victimeDuCoup(s.battle, target, pa).id !== target.id) return false;
  const cat = catalogueDu(s);
  if (!defenseSurfaced(s, target) || cannotDefend(target, cat) || isInanimate(target)) return false;
  if (weapon.type === 'distance') {
    const dist = pa.distanceTiles ?? distanceDeLAttaque(s, attacker, target, weapon, cat);
    return rangedDefenseModes(objetDuNarratif(s.campaignNarratif, cat), attacker, target, weapon, dist, true, sceneMetresPerTile(s.scene), bouclierDuBinomeEnJeu(s, target, cat), cat).length > 0;
  }
  return weapon.type === 'melee' && distanceDeContact(s.scene, attacker, target, cat) <= reachTiles(weapon, echelleDe(s.scene));
}

/**
 * INTERPOSITION de la défense sur le chemin d'attaque PILOTÉE (`jetValider('attaque')`) : le jet d'attaquant est
 * FIGÉ et FINAL (Chance/Pacte/Résilience déjà joués), le défenseur surfacé joue MAINTENANT sa défense dans
 * SA fenêtre. Gardes = `surfacedDefensePending` (source unique, partagée avec l'affichage). `pa` voyage sur le
 * `pendingDefense` : `jetValider('defense')` le rend à la résolution du coup (`combatSlice.resoudreLeCoup`) avec le
 * résultat OPPOSÉ, de sorte que le chemin d'application de l'attaque reste UNIQUE. Retourne true si la fenêtre s'est ouverte.
 */
export function openSurfacedDefense(get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon, pa: PendingAttack): boolean {
  if (!surfacedDefensePending(get(), attacker, target, weapon, pa) || !pa.result) return false;
  // Contexte d'OPPOSITION transporté À L'IDENTIQUE de l'appel inline (`resolveAttack`) : `env` (breakdown
  // d'attaque), « Retenir ses coups » (AA 07 l.59-61) et le proxy des Dégâts du jet figé — sans
  // eux, la même attaque donnerait des Dégâts différents selon qu'elle traverse ou non la fenêtre.
  const { env } = attackEnv(get, attacker, target, weapon);
  const { dmgProxy } = pa.result;
  const base = {
    attackerId: attacker.id, defenderId: target.id, weapon, location: pa.location, ...jetFige(pa.result.attackerDetail!, get().catalogue), def: null, result: null,
    env, withhold: pa.withhold, defenseEnv: pa.defenseEnv,
    ...(dmgProxy ? { dmgProxy } : {}),
    ...(pa.result.critLocation ? { critLocation: pa.result.critLocation } : {}),
    suite: { mode: 'pilotee' as const, pa: { ...pa, defended: true } },
  };
  if (weapon.type === 'distance') {
    const s = get();
    const mpt = sceneMetresPerTile(s.scene);
    const dist = pa.distanceTiles ?? distanceDeLAttaque(s, attacker, target, weapon, get().catalogue);
    const binome = bouclierDuBinomeEnJeu(s, target, get().catalogue);
    const resolveTrapping = objetDuNarratif(s.campaignNarratif, get().catalogue);
    const modes = rangedDefenseModes(resolveTrapping, attacker, target, weapon, dist, true, mpt, binome, get().catalogue);
    const best = bestRangedDefense(resolveTrapping, attacker, target, weapon, dist, true, mpt, binome, get().catalogue);
    set({ pendingDefense: { ...base, mode: best?.mode ?? modes[0], parryWeaponUid: best?.parryWeapon?.uid, modes, distanceTiles: dist } });
  } else {
    set({ pendingDefense: { ...base, ...defenseDeMelee(target, pa.feinte ? feinteOfferte(get().battle, attacker, target, get().catalogue) : undefined, get().catalogue) } });
  }
  return openDefenseCascade(get, set, target);
}

/** Le TIR IMMOBILE est-il armable ? Renvoie la RAISON du refus, `null` si armable.
 * PRÉDICAT UNIQUE de la posture (`LDB 14 l.70`) — TROIS lecteurs, aucun recodage : le gate du registre
 * d'actions (case de console), le store (`basculerLaPosture`) et la fenêtre de jet
 * (`noyau/fenetreDAttaque`). Il dit exactement ce que `attackEnv` mesure : seul un HÉROS a le choix (l'IA
 * encaisse le −10 dès qu'elle a bougé, elle n'arbitre rien), et une fois le Mouvement du Tour entamé —
 * ou sans Mouvement à céder — la posture n'annule plus rien. Sous `avantLeTir` (fiche `tir-en-mouvement`), bouger après
 * le tir ne coûte rien : elle est sans objet (CRB 036 l.161).
 * `weapon` = l'arme d'UN tir précis (fenêtre de jet) ; absente, la question est celle de l'ARSENAL
 * (la console arme la posture avant toute cible). */
export function heldGroundStanceBlock(battle: BattleState, c: Combatant, echelle: Echelle, weapon?: Weapon, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (c.kind !== 'heros') return { motif: 'stanceHeroOnlyHold' };
  const tir = weapon ? weapon.type === 'distance' : c.weapons.some((w) => w.type === 'distance');
  if (!tir) return { motif: weapon ? 'stanceNotAShot' : 'noRangedWeapon' };
  if (entreeDe('regles', 'tir-en-mouvement', cat)?.avantLeTir) return { motif: 'stanceSansObjet' };
  if (battle.movementUsed > 0) return { motif: 'movementStarted' };
  if (vehiculeDeBord(battle.combatants, c) || mountMovement(battle, c, echelle, cat) <= 0) return { motif: 'stanceNoMovementToYield' };
  return null;
}

/** « TIRER DANS LE TAS » est-il armable ? Même contrat de retour que `heldGroundStanceBlock`. Une posture du tireur,
 * armable face à une cible dont le groupe atteint un seuil de `crowdMod`, ou dont le tir serait dans la mêlée
 * (`engagesDuTirDansLaMelee` non vide). `target` absente = question de contexte (la console arme avant toute cible) :
 * une telle cible suffit. LDB 14 l.106 ; LDB 14 l.116 ; CRB 036 l.199 ; CRB 036 l.205 */
export function intoCrowdStanceBlock(scene: Scene | null, battle: BattleState, c: Combatant, weapon: Weapon | undefined = undefined, target: Combatant | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): RaisonDuRefus | null {
  if (c.kind !== 'heros') return { motif: 'stanceHeroOnlyCrowd' };
  const tir = weapon ? weapon.type === 'distance' : c.weapons.some((w) => w.type === 'distance');
  if (!tir) return { motif: weapon ? 'stanceNotAShot' : 'noRangedWeapon' };
  const serre = (t: Combatant) => !!crowdMod(crowdEligible(scene, battle, c, t, cat).length, cat) || engagesDuTirDansLaMelee(battle, c, t, cat).length > 0;
  const groupe = target
    ? serre(target)
    : battle.combatants.some((t) => t.id !== c.id && !isOutOfAction(t, cat) && !!t.pos && serre(t));
  if (!groupe) return { motif: 'stanceNoCrowd' };
  return null;
}

/** Les postures de tir, par champ armé : UNE table, un seul contrat de prédicat. Le store, le gate du
 *  registre et la fenêtre de jet la lisent — aucune posture ne peut naître sans son prédicat. */
export const STANCE_BLOCK: Record<ShootingStanceKey, typeof intoCrowdStanceBlock> = {
  tirImmobile: (scene, battle, c, weapon, _cible, cat) => heldGroundStanceBlock(battle, c, echelleDe(scene), weapon, cat),
  dansLeTas: intoCrowdStanceBlock,
};

/** Verse les POSTURES PRÉ-ARMÉES de l'attaquant (`battle.stances`, spec HUD §1a G5) dans le
 *  `PendingAttack` en construction. Un champ DÉJÀ porté par l'appelant prime — le Tir rapide
 *  d'interruption arme son `tirImmobile` d'office (`combatSlice`), la posture ne le contredit pas.
 *  Chaque posture est ÉVALUÉE SUR CE COUP (arme réelle `attackWeaponOf` + cible réelle) : une attaque
 *  de MÊLÉE ne porte jamais `tirImmobile`/`dansLeTas` — le champ y mentirait, et rien ne le lirait. */
function withArmedStance(get: Get, pa: PendingAttack): PendingAttack {
  const { battle, campaignNarratif, scene, catalogue: cat } = get();
  const attacker = battle ? inBattleId(battle, pa.attackerId) : null;
  const target = battle ? inBattleId(battle, pa.targetId) : null;
  const armee = battle?.stances?.[pa.attackerId];
  if (!battle || !attacker || !target || !armee) return pa;
  const weapon = attackWeaponOf(objetDuNarratif(campaignNarratif, cat), scene, battle, attacker, target, pa, cat);
  let out = pa;
  for (const key of Object.keys(STANCE_BLOCK) as ShootingStanceKey[]) {
    if (!armee[key] || pa[key] !== undefined) continue;
    if (STANCE_BLOCK[key](scene, battle, attacker, weapon, target, cat)) continue; // posture périmée / sans objet pour CE coup
    out = { ...out, [key]: true };
  }
  return out;
}
/**
 * OUVRE l'Action d'attaque `pa` (geste d'attaque, Tir rapide, Pilonnage) : le Test de main d'abord (`testerLaMain`) quand
 * l'arme du coup est tenue dans une main gatée (`attackHandGate`), dont l'applier ouvre l'attaque ; sinon la fenêtre
 * d'attaque. `pa.weaponUid` résolu ; absent, la main directrice. Le balayage et la 2ᵉ frappe continuent la MÊME Action.
 * RENVOIE si une fenêtre est ouverte ou un Test joué : la pose peut REFUSER l'étape hôte, et l'appelant décide alors de
 * l'Action sans fenêtre. AA 07 l.117
 */
export function openAttackCascade(get: Get, set: SetFn, pa0: PendingAttack, title: string, icon: IconId): boolean {
  const pa = withArmedStance(get, pa0);
  const attacker = actorIn(get(), pa.attackerId);
  const hand = attacker ? attackHandGate(attacker, pa.weaponUid) : null;
  if (!attacker || !hand) return poserLEtapeDAttaque(get, set, pa, title, icon);
  testerLaMain(get, set, attacker, hand, { mode: 'declaration', pa, title, icon });
  return true;
}

/** Joue le Test de Dextérité Accessible de `porteur` avant le coup `coup`, tenu dans la main gatée `main` : l'étape
 *  `mainEnsanglantee`, dont l'applier rend le coup à son cours (`rendreLeCoup`). AA 07 l.117 */
export function testerLaMain(get: Get, set: SetFn, porteur: Combatant, main: Main, coup: CoupRetenu): void {
  const cat = get().catalogue;
  jouerAvantLeCoup(get, set, coup, () => monoStep({
    id: idDansLaSequence(get, 'main-ensanglantee'), kind: 'mainEnsanglantee', label: tr('fenetre.mainEnsanglantee'), actor: porteur,
    ligne: { test: { characteristic: 'dexterite' } }, difficulty: 'accessible',
    stake: stakeRef('flux', 'main-ensanglantee-test', undefined, cat),
    meta: { source: entiteDAction('attaque'), mainGatee: main, coupRetenu: coup },
    ...(coup.mode === 'declaration' ? { annulable: {} } : {}),
  }, cat));
}

/** Joue le Test qui retient le coup `coup` : un coup déclaré ouvre sa fenêtre ; celui d'une séquence de combat en cours y
 *  pousse son étape ; les autres l'ouvrent seule (`ouvrirLEtape`). */
function jouerAvantLeCoup(get: Get, set: SetFn, coup: CoupRetenu, etape: () => BuiltCascadeStep | undefined): void {
  if (coup.mode !== 'declaration' && purposeDeLaCascadeEnCours(get()) === 'combat') return pushStep(set, etape, 'combat');
  const st = etape();
  if (st) ouvrirLEtape(get, set, st, garanti(st.label, st.id, 'titre du Test'));
}

/** Rend à son cours le coup que le Test de `acteur` retenait : `passe`, il part ; sinon l'acteur y renonce, et ce qui
 *  suivait se poursuit. LDB 41 l.142 ; AA 07 l.117 */
function rendreLeCoup(get: Get, set: SetFn, acteur: Combatant, coup: CoupRetenu, passe: boolean): void {
  switch (coup.mode) {
    case 'declaration': {
      const { pa, title, icon } = coup;
      if (pa.dualSecond) reprendreLeClic(get, acteur.id, () => (passe ? frapperDeLaSeconde(get, set, pa.targetId, true) : fermerLEnchainement(get, set, { pendingDualStrike: null })));
      else if (passe) reprendreLeClic(get, acteur.id, () => poserLEtapeDAttaque(get, set, pa, title, icon));
      return;
    }
    case 'serie': {
      const cible = garanti(porteurParId(get(), garanti(get().serieSubie, 'serieSubie', 'série d’attaques subies').cibleId), acteur.id, 'cible de la série d’attaques subies');
      jouerFlowEntier(passe ? attaqueDeLaSerie(get, set, acteur, cible, coup.franchis) : poursuivreLaSerie(get, set));
      return;
    }
    case 'tirRapide': {
      const cible = inBattleId(garanti(get().battle, acteur.id, 'combat du Tir rapide'), coup.cibleId);
      jouerFlowEntier((passe && cible ? jouerLeTirRapide(get, set, acteur, cible, coup.faits) : runPreemptShots(get, set, coup.faits)) ? MAIN_RENDUE : undefined);
      return;
    }
    case 'secondeFrappe': {
      const off = acteur.weapons.find((w) => w.uid === coup.offWeaponUid);
      const cibles = passe && off && !isOutOfAction(acteur, get().catalogue) ? dualStrikeTargets(get, acteur, off) : [];
      jouerFlowEntier((off && cibles.length ? frapperDeLaSecondeParLaMachine(get, set, acteur, off, cibles, coup.jet, coup.premiere) : jouerLApresCoup(get, set, coup.premiere)) ? MAIN_RENDUE : undefined);
    }
  }
}

/** La 2ᵉ frappe du Maniement de deux armes sur `targetId` ; `testPasse` : le Test de main de l'Action est déjà passé.
 *  LDB 10 l.767-773 */
export function frapperDeLaSeconde(get: Get, set: SetFn, targetId: string, testPasse: boolean): void {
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
    testerLaMain(get, set, attacker, 'secondaire', { mode: 'declaration', pa: { attackerId: attacker.id, targetId, location: null, result: null, weaponUid: off.uid, dualSecond: true }, title: 'Des deux armes', icon: 'action/attaquer' });
    return;
  }
  // 2ᵉ frappe : jet IMPOSÉ + pénalité main 2nde + nouveau jet de défense (LDB 10 l.767-773).
  const { res, victim, defenseEnv } = resolveDualSecond(get, attacker, target, off, ds.jet);
  // La frappe suivante pose son slot sur l'offre que la 1ʳᵉ frappe a poussée (#5636) ; l'attente fige les lignes de
  // défense que le jet a lues.
  set({ pendingAttack: { attackerId: attacker.id, targetId, location: res.location ?? null, result: res, defenseEnv, victimId: victim?.id, dualSecond: true, weaponUid: off.uid } });
}

/** Pose `pa` dans son slot et l'étape `attack` qui le rend, appendue à la séquence de combat ouverte ou
 *  dans une séquence neuve (`openAttackCascade`). La frappe suivante d'un enchaînement pose son slot sur
 *  l'offre que le coup a poussée (`reconcilierLOffre`). */
function poserLEtapeDAttaque(get: Get, set: SetFn, pa: PendingAttack, title: string, icon?: IconId): boolean {
  set({ pendingAttack: pa });
  // Une chaîne d'attaques (balayage, deux armes, gratuite) rejoint la séquence déjà ouverte : l'id se
  // distingue par le compteur de la séquence d'accueil (#1852).
  const step = hostStep(get, { id: idDansLaSequence(get, 'attack-jet', 'combat'), kind: 'jetDAttaque', jet: 'attaque', actorId: pa.attackerId });
  if (!step) return false;
  openSequence(get, set, { title, icon, purpose: 'combat', steps: [step] });
  return true;
}

/** Le Test de Main ensanglantée raté de `attacker` : l'objet de la main `hand` glisse (op `disarm`). Rend les lignes, et
 *  `tient` quand rien n'a glissé (gantelet verrouillé, objet qu'on n'arrache pas) : l'Action se poursuit alors.
 *  AA 07 l.117 ; AA 08 l.236 ; ADE II 02 l.738 */
export function glisseDeLaMain(get: Get, set: SetFn, attacker: Combatant, hand: Main): { lignes: EntreeDuJournal[]; tient: boolean } {
  const tenues = attacker.weapons.flatMap((w) => (w.uid ? [w.uid] : []));
  const lignes = applyOps(attacker, [{ op: 'disarm' }], { idNeuf: get().forgerUnId, auteurId: null, catalogue: get().catalogue, location: brasDeLaMain(hand), causeDeRetenue: { mainGatee: hand }, ...crochetDuSol(get, set) });
  return { lignes, tient: tenues.every((uid) => isWeaponActive(attacker, uid)) };
}

/** L'arme d'un coup instantané de `attaquant` sur `cible`, hors bataille comprise. */
const armeDuCoupInstantane = (get: Get, attaquant: Combatant, cible: Combatant): Weapon =>
  firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, attaquant, cible, undefined, get().battle?.combatants, undefined, undefined, get().catalogue);

/** L'attaque instantanée de `attacker` sur `target`. */
export function doAttack(get: Get, set: SetFn, attacker: Combatant, target: Combatant, enchainement?: EnchainementDuCoup): SignalDeSuite {
  const arme = armeDuCoupInstantane(get, attacker, target);
  // Coup PRINCIPAL : ses gratuites `onHit` (LDB 10 l.72) suivent la touche, comme celles du héros (`jetValider('attaque')`).
  const suite: SuiteDeCoup = { gratuitesALaTouche: true, ...(enchainement ? { enchainement } : {}) };
  const feinte = arme.type === 'melee' ? feinteDeLIA(get().battle, attacker, target, get().catalogue) : undefined; // CRB 021 l.262
  if (maybeOpenDefense(get, set, attacker, target, arme, suite, attacker.chargedThisTurn, undefined, feinte)) return MAIN_RENDUE; // suspendu : reprise via jetValider('defense')/jetAnnuler('defense') ; `chargedThisTurn` = le MÊME `fromCharge` que le `resolveAttack` ci-dessous
  // Tir ennemi : annoncé dans le journal de COMBAT (battle.log → fil + tiroir) DÈS la décision (#12d).
  if (arme.type === 'distance') {
    if (get().battle) journaliser(get, set, [], 'information', { extra: [evDuGeste('tir', { id: attacker.id, nom: nomDe(attacker) }, { verbe: 'joue', entite: { kind: 'action', id: 'attaque' }, cible: { id: target.id, nom: nomDe(target) } })] });
  }
  applyIncomingMeleeAdvantage(get, attacker, target, arme); // +1 Avantage si cible Sonnée (LDB 16 l.125), avant le jet
  // Charge montée (LDB 14 l.183) : si l'attaquant a chargé ce tour, ses dégâts utilisent la Force + la
  // Taille de sa monture — PARITÉ avec le joueur (le proxy ne s'applique que s'il chevauche réellement).
  const r = resolveAttack(get, attacker, target, arme, undefined, attacker.chargedThisTurn, undefined, undefined, undefined, undefined, feinte);
  if (!r) {
    if (controlsCombatant(get(), attacker)) refuserGeste(get, set, refusDuJetNul(get, attacker, target, arme));
    return undefined;
  }
  // r.victim = allié touché par un tir dévié (LDB 14 l.116) ; l'enchaînement non déclaré est le balayage
  // de la machine (`autoCleave`), joué par l'après-coup.
  return applyAttackResult(get, set, attacker, r.victim ?? target, r.weapon, r.res, { suite });
}

/** La cible de la série d'attaques subies : un héros du groupe, ou le membre de l'équipage tiré à son `poste`. */
export type CibleDeLaSerie = { heros: Combatant } | { poste: PosteDuBord };

/** OUVRE à la porte le dé `nombre` de l'op `attaquesSubies` sur la `cible` (patron `ouvrirChute`) : l'op voyage dans le
 *  `meta` de l'étape ; le héros est son `actorId`, le poste du membre de l'équipage est porté par le monde
 *  (`worldOwner`) et voyage dans le `meta`. L'applier `nombreDAttaquesSubies` ouvre la série au dé tombé.
 *  MDG 15 l.145, l.149 */
export function ouvrirLeNombreDAttaquesSubies(set: SetFn, op: Extract<GameOp, { op: 'attaquesSubies' }>, cible: CibleDeLaSerie): void {
  pushDie(set, {
    id: `nombreDAttaquesSubies-${'heros' in cible ? cible.heros.id : 'equipage'}`,
    kind: 'nombreDAttaquesSubies',
    label: tr('step.nombreDAttaquesSubies'),
    icon: 'action/attaquer',
    spec: op.nombre.dice,
    ...('heros' in cible ? { actorId: cible.heros.id } : { worldOwner: true }),
    meta: { differeLaSuite: true, attaquesSubies: [op], ...('poste' in cible ? { posteDuMembre: cible.poste } : {}) },
  }, revealPurpose('sequence', false));
}

/** Ouvre la SÉRIE D'ATTAQUES SUBIES de `op` sur la `cible`, hors bataille : l'assaillant naît de son statbloc
 *  (`spawnEnemy`, sans case) ; un héros entre dans la rencontre (`entreeEnRencontre`) et le groupe l'héberge, un membre
 *  de l'équipage naît au profil de son rôle (`membreDuBord`) et la série l'héberge. `restantes` est le dé tombé
 *  à la porte, `apresSuite` la suite que ce dé faisait attendre (#1508), gardée par la série jusqu'à sa fermeture ;
 *  puis la première attaque part par `attaqueDeLaSerie`.
 *  MDG 15 l.145, l.149 */
export function ouvrirLaSerieSubie(get: Get, set: SetFn, cible: CibleDeLaSerie, op: Extract<GameOp, { op: 'attaquesSubies' }>, restantes: number, apresSuite: Suite | undefined): SignalDeSuite {
  const assaillant = spawnEnemy({ statblock: op.assaillant.statblock }, get().forgerUnId('assaillant'), undefined, undefined, get().catalogue);
  const sortieALEntree: Applique = [];
  const enJeu = 'poste' in cible ? membreDuBord(cible.poste, get().forgerUnId('membre-du-bord'), get().catalogue) : entreeEnRencontre(cible.heros, sortieALEntree, get().catalogue);
  const hote = 'poste' in cible ? { membre: { combattant: enJeu, poste: cible.poste } } : { avant: cible.heros };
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
  if (!franchis.includes('protection') && difficulteDeLaGardeParFM(assaillant, cible, get().catalogue)) {
    const coup: CoupRetenu = { mode: 'serie', franchis: ['protection'] };
    jouerAvantLeCoup(get, set, coup, () => etapeDeProtection(get, assaillant, cible, { coupRetenu: coup }));
    return MAIN_RENDUE;
  }
  const main = franchis.includes('main') ? null : attackHandGate(assaillant, armeDuCoupInstantane(get, assaillant, cible).uid);
  if (main) {
    testerLaMain(get, set, assaillant, main, { mode: 'serie', franchis: ['protection', 'main'] });
    return MAIN_RENDUE;
  }
  if (doAttack(get, set, assaillant, cible, { mode: 'subie' }) === MAIN_RENDUE) return MAIN_RENDUE;
  return get().serieSubie ? poursuivreLaSerie(get, set) : undefined;
}

/** Le temps `suite` d'un coup de la série d'attaques subies (`enchainement: 'subie'`). `restantes` compte les attaques
 *  NON ACHEVÉES, le coup qui s'achève compris : il se décompte ICI, seule écriture. Tant que le Destin du héros est
 *  ouvert (`pendingFateSave`), le coup n'est pas achevé : la série attend. La dernière attaque achevée ou la cible hors
 *  d'action, la série se ferme (`fermerLaSerieSubie`) ; sinon l'assaillant qui perd son Action (`loseNextAction`) la
 *  voit décomptée sans être jouée (LDB 14 l.28), et l'attaque suivante part par `attaqueDeLaSerie`. Rend un
 *  `SignalDeSuite` : `MAIN_RENDUE` quand une fenêtre ou le Destin tient la main, `undefined` quand la série s'est fermée.
 *  MDG 15 l.145, l.149 */
export function poursuivreLaSerie(get: Get, set: SetFn): SignalDeSuite {
  if (get().pendingFateSave) return MAIN_RENDUE;
  const serie = garanti(get().serieSubie, 'serieSubie', 'série d’attaques subies');
  const restantes = serie.restantes - 1;
  const cible = garanti(porteurParId(get(), serie.cibleId), serie.cibleId, 'cible de la série d’attaques subies');
  if (restantes <= 0 || isOutOfAction(cible, get().catalogue)) {
    fermerLaSerieSubie(get, set);
    return undefined;
  }
  const { assaillant } = serie;
  if (assaillant.loseNextAction) {
    set({ serieSubie: { ...serie, restantes, assaillant: { ...assaillant, loseNextAction: undefined } } });
    return poursuivreLaSerie(get, set);
  }
  set({ serieSubie: { ...serie, restantes } });
  return attaqueDeLaSerie(get, set, assaillant, cible);
}

/** Ferme la série d'attaques subies, sa sortie unique : les mises hors de combat constatées (`constaterLesMisesHorsDeCombat`)
 *  tant que l'assaillant est en jeu et la marque de la cible intacte, puis la fin de rencontre décidée sur ses combattants
 *  (`ouvrirLaFinDeRencontre`) — ses Tests, amputation différée comprise, en étapes de la séquence, que le héros jette
 *  relu par son id —, puis la cible rendue à son hôte et la série vidée, PUIS sa suite jouée (`jouerLesClotures`), qui
 *  n'attend pas les Tests de fin de rencontre. Hôte groupe : la décision porte sur le héros et l'assaillant, le héros
 *  revient au groupe par la couture de retour (`sortieDeRencontre`), la défaite du groupe constatée
 *  (`checkPartyWiped`, qui purge la suite et les Tests ouverts). Hôte série : la décision porte sur l'assaillant seul, le
 *  membre revient à l'équipage (`rendreALEquipage`). Un Test ou un choix poussé par le dernier coup est déjà résolu : il
 *  portait l'après-coup qui ferme la série (`applyAttackResult`, #4011). Dans cet ordre : la décision lit les marqueurs
 *  de rencontre que la sortie efface, la suite s'applique à la cible rendue, que la sortie n'écrase plus, et hors de
 *  toute série, qu'elle peut rouvrir. LDB 18 l.171 ; LDB 20 l.25, l.90 ; MDG 15 l.145 */
export function fermerLaSerieSubie(get: Get, set: SetFn): void {
  constaterLesMisesHorsDeCombat(get, set);
  const serie = garanti(get().serieSubie, 'serieSubie', 'série d’attaques subies');
  const cible = garanti(porteurParId(get(), serie.cibleId), serie.cibleId, 'cible de la série d’attaques subies');
  const { avant, membre } = serie;
  ouvrirLaFinDeRencontre(get, set, avant ? [cible, serie.assaillant] : [serie.assaillant]);
  const sortieDuReport: Applique = [];
  set((s: Jeu) => ({ ...(avant ? { party: s.party.map((h) => (h.id === serie.cibleId ? sortieDeRencontre(avant, h, sortieDuReport, get().catalogue) : h)) } : {}), serieSubie: null }));
  if (sortieDuReport.length) get().ecrireAuJournal(sortieDuReport);
  if (membre) rendreALEquipage(get, set, cible, membre.poste);
  else if (checkPartyWiped(get, set)) return;
  jouerLesClotures(get, set, serie.apresSuite ?? []);
}

/**
 * Fait naître le coup du PREMIER tir restant sur la cible vivante (`toucheAuJetPose`), puis l'applique par
 * la couture du coup (MDG 14 l.128) ; les suivants voyagent dans sa suite (`enchainement: 'bordee'`), si
 * bien qu'une fenêtre ouverte par un coup (sauvegarde, Critique) les reprend à sa fermeture. Une cible
 * hors de combat ne reçoit plus rien.
 * Rend `true` quand un coup a suspendu.
 */
export function jouerLesTirsDeBordee(get: Get, set: SetFn, bordee: TirsDeBordee): boolean {
  const [tir, ...tirs] = bordee.tirs;
  const battle = get().battle;
  if (!tir || !battle || battle.over) return false;
  const tireur = inBattleId(battle, tir.tireurId);
  const cible = inBattleId(battle, bordee.targetId);
  if (!tireur || !cible || isOutOfAction(cible, get().catalogue)) return false;
  const res = toucheAuJetPose(tireur, cible, tir.weapon, tir.jet, tir.jet.sl, { deFace: vientDeFace(get(), tireur, cible), catalogue: get().catalogue });
  return applyAttackResult(get, set, tireur, cible, tir.weapon, res,
    { suite: { enchainement: { mode: 'bordee', targetId: bordee.targetId, actedAvant: bordee.actedAvant, tirs } } }) === MAIN_RENDUE;
}

// ---------------------------------------------------------------------------
// Frappe Mortelle — balayage (LDB 14 - Critiques et Maladresses.md l.9-12 + 85 l.299)
// ---------------------------------------------------------------------------

/** Cibles de balayage à portée de l'arme qui jouera le maillon. LDB 14 l.9 ; LDB 62 l.163-164 */
export function cleaveTargets(resolveTrapping: TrappingResolver, scene: Scene | null, battle: BattleState, attacker: Combatant, hitIds: string[], cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  const echelle = echelleDe(scene);
  return battle.combatants.filter((c) => {
    if (!peutPrendrePourCible(attacker, c, cat) || hitIds.includes(c.id)) return false;
    const weapon = firedWeapon(resolveTrapping, scene, attacker, c, undefined, battle.combatants, undefined, undefined, cat);
    return weapon.type === 'melee' && distanceDeLAttaque({ scene, battle }, attacker, c, weapon, cat) <= reachTiles(weapon, echelle);
  });
}

/** Les cibles que le balayage en attente (`pendingCleave`) peut frapper maintenant (`cleaveTargets`), aucune passé ses
 *  BCC enchaînements (LDB 14 l.9) : celles que `frapperEnBalayage` accepte. */
export function ciblesDuBalayage(s: JeuAvecCatalogue): Combatant[] {
  const pc = s.pendingCleave;
  const attaquant = pc && s.battle ? inBattleId(s.battle, pc.attackerId) : undefined;
  if (!pc || !s.battle || !attaquant || pc.count >= bonus(effectiveChar(attaquant, 'capacite-de-combat', catalogueDu(s)))) return [];
  return cleaveTargets(objetDuNarratif(s.campaignNarratif, catalogueDu(s)), s.scene, s.battle, attaquant, pc.hitIds, catalogueDu(s));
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
    // Le maillon SUIVANT entre AVEC le coup, par le HAUT : la MÊME valeur va à la fenêtre du défenseur
    // surfacé (qui la joue à sa fermeture) et à l'application instantanée ; la case libérée ne se lit
    // qu'APRÈS l'application (`resumeCleaveChain`).
    const suite: SuiteDeCoup = { enchainement: { mode: 'chaine', hitIds, n: n + 1, bcc: chain.bcc, fm: chain.fm }, ...(restitution ? { restitution } : {}) };
    const arme = firedWeapon(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, attacker, next, undefined, battle.combatants, undefined, undefined, get().catalogue);
    if (maybeOpenDefense(get, set, attacker, next, arme, suite)) return true; // chaîne suspendue : la reprise part de `jetValider('defense')`
    const r = resolveAttack(get, attacker, next, arme, undefined, undefined, undefined, undefined, undefined, undefined, undefined, undefined, coupGratuit(suite));
    if (!r) continue;
    // Le maillon suivant est la SUITE de ce coup : son après-coup la joue (`resumeCleaveChain`).
    return applyAttackResult(get, set, attacker, r.victim ?? next, r.weapon, r.res, { suite }) === MAIN_RENDUE;
  }
  set({ battle: { ...get().battle! } });
  bus.emit(EVT.SCENE_DIRTY);
  return false;
}

/** Recalage du balayage, y compris le corps qui porte le cavalier, d'où son empreinte tient (`ancreSurLaCaseLiberee`).
 *  LDB 14 l.9, l.175-187 ; LDB 85 l.373-374 */
function placerSurLaCaseLiberee(get: Get, attacker: Combatant, pos: Pt): void {
  const { battle, scene, catalogue: cat } = get();
  const corps = (battle && mountOf(battle, attacker)) ?? attacker;
  const ancre = battle && scene && ancreSurLaCaseLiberee(scene, battle, corps, pos, cat);
  if (!ancre) return;
  placerLeCouple(battle, scene, attacker, ancre, cat);
  displaceSmaller(get, corps);
}

/** REPREND une chaîne de balayage que le coup portait dans sa suite (`enchainement: 'chaine'`), une fois
 *  l'enchaînement appliqué : recalage sur la case d'une cible tuée (LDB 14 l.9) puis suite de la chaîne. */
export function resumeCleaveChain(get: Get, set: SetFn, attacker: Combatant, defender: Combatant, chain: ChaineDeBalayage, touche: boolean, restitution?: SuiteDeCoup['restitution']): boolean {
  const killed = isOutOfAction(defender, get().catalogue);
  if (killed && defender.pos) placerSurLaCaseLiberee(get, attacker, defender.pos);
  if (!(chain.fm ? killed : touche)) { // le maillon suivant naît d'un coup qui tue (LDB 14 l.9), ou qui touche (LDB 85 l.362)
    set({ battle: { ...get().battle! } });
    bus.emit(EVT.SCENE_DIRTY);
    return false;
  }
  return runCleaveChain(get, set, attacker, chain, restitution);
}

/** Ouvre la chaîne de balayage du Tour de `attaquant` : `true` si la sienne s'y est déjà ouverte, alors aucune autre
 *  ne naît. LDB 14 l.9 ; LDB 85 l.362 ; ADE II 02 l.623 ; arbitrage #5031 du 2026-11-25 */
function ouvrirLeBalayageDuTour(get: Get, attaquant: Combatant): boolean {
  const battle = get().battle;
  if (!battle) return false;
  if (battle.balayagesDuTour?.includes(attaquant.id)) return true;
  battle.balayagesDuTour = [...(battle.balayagesDuTour ?? []), attaquant.id];
  return false;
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
  if (isOutOfAction(primaryTarget, get().catalogue) && primaryTarget.pos) placerSurLaCaseLiberee(get, attacker, primaryTarget.pos);
  return runCleaveChain(get, set, attacker, { hitIds: [primaryTarget.id], n: 0, bcc, fm }, restitution);
}

/** Balayage d'un HÉROS (interactif) : appelé après l'application d'une attaque. Démarre le balayage
 *  sur une touche d'un plus grand (`res.cleave`), ou le poursuit si `wasChain` (un enchaînement vient
 *  d'être résolu). Ouvre/maintient `pendingCleave` tant qu'il reste des cibles à portée ET que le
 *  nombre d'enchaînements reste < BCC (LDB 14 l.9) ; sinon le ferme. Déplacement sur la case d'une
 *  cible tuée (l.9). Un attaquant hors de combat la ferme. Rend `true` quand la chaîne reste ouverte :
 *  elle emporte alors la `restitution` du coup qui l'a ouverte. */
export function maybeHeroCleave(get: Get, set: SetFn, attacker: Combatant, target: Combatant, res: AttackResult, wasChain: boolean, restitution?: SuiteDeCoup['restitution']): boolean {
  // SURFACE (#1426), jamais l'affordance LOCALE : le balayage d'un héros possédé par un siège DISTANT
  // est une FENÊTRE qui appartient à ce siège (`pendingCleave` → `modalArbiter`). Les deux chemins du
  // balayage se PARTAGENT tous les porteurs sans trou : ici ceux qu'un siège humain tient, `autoCleave`
  // (gaté `aiDriven`) ceux qu'un automate conduit — un prédicat seat-local laisserait un porteur entre
  // les deux, donc un enchaînement dû (LDB 14 l.9 / 85 l.362) jamais offert ni résolu.
  const enAction = !isOutOfAction(attacker, get().catalogue);
  if (enAction && !tenuParUnHumain(get(), attacker.id)) return false;
  const pc = get().pendingCleave;
  const sizeCleave = !!res.cleave; // Taille : enchaîne sur une simple TOUCHE (LDB 85 l.362)
  // Démarrage Frappe Mortelle (option, hors Taille) : la cible doit être TUÉE en un coup (LDB 14 l.9).
  const fmStart = !pc && !sizeCleave && !!regle('combat-frappe-mortelle', get().catalogue) && isOutOfAction(target, get().catalogue);
  if (!pc && ((!sizeCleave && !fmStart) || ouvrirLeBalayageDuTour(get, attacker))) return false; // ni balayage en cours, ni déclenché par cette touche
  const fm = pc ? !!pc.fm : fmStart; // mode porté par le pending (Taille vs Frappe Mortelle)
  const count = wasChain ? (pc?.count ?? 0) + 1 : pc?.count ?? 0; // un enchaînement résolu consomme une attaque
  const hitIds = pc ? [...new Set([...pc.hitIds, target.id])] : [target.id];
  if (enAction && isOutOfAction(target, get().catalogue) && target.pos) placerSurLaCaseLiberee(get, attacker, target.pos);
  const battle = get().battle!;
  const bcc = bonus(effectiveChar(attacker, 'capacite-de-combat', get().catalogue));
  const remaining = cleaveTargets(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, battle, attacker, hitIds, get().catalogue);
  // Frappe Mortelle : la poursuite EXIGE d'avoir tué la cible enchaînée (LDB 14 l.9) ; la Taille enchaîne sur une touche.
  const fmStop = wasChain && !(fm ? isOutOfAction(target, get().catalogue) : res.hit);
  if (enAction && !battle.over && count < bcc && remaining.length && !fmStop) {
    // La chaîne garde la restitution du coup qui l'a ouverte : une gratuite qui la rejoint en cours
    // (Assaut féroce sur la cible primaire) ne la remplace pas.
    const portee = pc?.restitution ?? restitution;
    set({ pendingCleave: { attackerId: attacker.id, hitIds, count, fm, ...(portee ? { restitution: portee } : {}) }, battle: { ...battle } });
    return true;
  }
  set({ pendingCleave: null, battle: { ...battle } });
  return false;
}

/** La main secondaire est seule gatée par la Main ensanglantée : la 2ᵉ frappe joue le Test de la main, que la
 *  déclaration de l'Action n'a pas joué. AA 07 l.117 */
export function seuleLaSecondeMainGatee(attacker: Combatant, offWeaponUid: string): boolean {
  return !!attackHandGate(attacker, offWeaponUid) && !attackHandGate(attacker);
}

/** La 2ᵉ frappe du Maniement de deux armes jouée par la machine (`dualMain.par === 'machine'`), maillon de la forme
 *  de `runCleaveChain` : cible choisie parmi `cibles` (`dualStrikeTargets`), au jet imposé `jet` ; un défenseur
 *  surfacé l'oppose dans SA fenêtre au jet figé ; le reste de l'après-coup de la 1ʳᵉ frappe (`premiere`) la suit.
 *  Rend `true` quand la frappe suspend (fenêtre, ou suspension de son propre coup). LDB 10 l.767-773 */
function frapperDeLaSecondeParLaMachine(get: Get, set: SetFn, attacker: Combatant, off: Weapon, cibles: Combatant[], jet: number, premiere: QueueDuCoup): boolean {
  const s = get();
  const resolveTrapping = objetDuNarratif(s.campaignNarratif, get().catalogue);
  const ctx = { combattants: s.battle?.combatants ?? [], scene: s.scene, resolveTrapping };
  const esperance = (t: Combatant): number => degatsDeLaFrappe(ctx, attacker, t, off, off.type === 'distance' ? { dist: distanceDeLAttaque(s, attacker, t, off, get().catalogue) } : undefined, true);
  const cible = cibles.reduce((m, t) => (esperance(t) > esperance(m) ? t : m));
  const { res, weapon, victim } = resolveDualSecond(get, attacker, cible, off, jet);
  // Le reste de l'après-coup de la 1ʳᵉ frappe (restitution, gratuites « à la touche ») suit la 2ᵉ.
  const suite: SuiteDeCoup = { deferAttackerAdvantage: true, enchainement: { mode: 'apresCoup', queue: premiere }, secondeFrappe: true };
  // Un tir dévié n'oppose personne (LDB 14 l.116).
  if (!victim && maybeOpenDefense(get, set, attacker, cible, weapon, suite, undefined, res)) return true;
  return applyAttackResult(get, set, attacker, victim ?? cible, weapon, res, { suite }) === MAIN_RENDUE;
}

/** Une OFFRE de frappe suivante de `acteurId` : son étape `attaque` non validée, sans frappe posée (#5636). */
function estUneOffre(s: Jeu, st: CascadeStep, acteurId: string): boolean {
  return st.jet === 'attaque' && !st.committed && st.actorId === acteurId && sansCorps(s, st);
}

/**
 * L'OFFRE DE FRAPPE SUIVANTE (#5636), jouée au temps `suite` de l'après-coup juste après `jouerLaSuiteDuCoup`, donc
 * après les gratuites « à la touche » et la défense qu'elles ouvrent : un
 * enchaînement ouvert (`pendingCleave`, `pendingDualStrike`) de l'attaquant a UNE étape `attaque` sans donnée dans
 * la séquence de combat, poussée derrière ce que le coup a poussé ; un enchaînement fermé n'en garde aucune
 * (`fermerLEnchainement`). Réconciliation : un coup qui rouvre l'enchaînement déjà offert n'en pousse pas une seconde.
 */
function reconcilierLOffre(get: Get, set: SetFn, attacker: Combatant): void {
  const s = get();
  const ouvert = s.pendingCleave?.attackerId === attacker.id || s.pendingDualStrike?.attackerId === attacker.id;
  const etapes = s.pendingCascade?.purpose === 'combat' ? [...s.pendingCascade.participants, ...etapesDeLaFenetre()] : etapesDeLaFenetre();
  const offerte = etapes.some((st) => estUneOffre(s, st, attacker.id));
  if (ouvert && !offerte) pushHost(get, set, (index) => ({ id: `attack-jet-${index}`, kind: 'jetDAttaque', jet: 'attaque', actorId: attacker.id }));
  else if (!ouvert && offerte) fermerLEnchainement(get, set, {});
}

/**
 * FERMER L'ENCHAÎNEMENT (#5636) — renoncer, 2ᵉ main ratée, arme absente, maillon annulé, fermeture par un coup :
 * l'offre de frappe suivante sort par la sortie d'hôte, dans le même état que la fenêtre fermée (`libere` : le pending
 * d'enchaînement, la restitution de l'Action).
 */
export function fermerLEnchainement(get: Get, set: SetFn, libere: Pick<PatchDeFlux, 'pendingCleave' | 'pendingDualStrike' | 'battle'>): void {
  sortirDeLHote(get, set, { pendingAttack: null, ...libere }, () => {});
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
 * aucun effet observable ; l'enchaînement `hero` exclut `dualMain`, jamais `manoeuvre` (LDB 14 l.9).
 * L'ENCHAÎNEMENT est une DÉCLARATION du site d'origine (`SuiteDeCoup.enchainement`), jamais un défaut
 * muet : les deux portes du balayage ne sont PAS exclusives pour un héros conduit par l'Auto-combat
 * (`tenuParUnHumain` vrai ET `aiDriven` vrai), et un fall-through en aurait ouvert une que le site
 * d'origine avait écartée. Un coup qui ne déclare RIEN est un coup de la machine : il enchaîne comme
 * `autoCleave` l'a toujours fait à la reprise (gardé par `aiDriven`).
 * Un attaquant HORS DE COMBAT n'enchaîne rien : ni balayage, ni 2ᵉ frappe.
 * La RESTITUTION de l'Action (LDB 85 l.43) se joue APRÈS l'enchaînement, qui la porte dans ses maillons :
 * un maillon qui suspend l'emporte, et cette fonction rend alors `true` sans la jouer ; la chaîne d'un
 * héros (`pendingCleave`) l'emporte de même, jusqu'à sa fermeture.
 */
function jouerLaSuiteDuCoup(get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon, res: AttackResult, suite?: SuiteDeCoup): boolean {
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
    const jet = lancerDeLaSecondeMain(touche, res.attackerDetail.roll, battleRng(), cat);
    if (dual.par === 'fenetre') set({ pendingDualStrike: { attackerId: attacker.id, offWeaponUid: dual.offWeaponUid, jet } });
    else {
      const { dualMain: _jouee, ...reste } = suite!;
      const premiere: QueueDuCoup = { attackerId: attacker.id, targetId: target.id, weapon, res, suite: reste, depuis: 'suite' };
      if (!seuleLaSecondeMainGatee(attacker, dual.offWeaponUid)) return frapperDeLaSecondeParLaMachine(get, set, attacker, offDual, ciblesDual, jet, premiere);
      testerLaMain(get, set, attacker, 'secondaire', { mode: 'secondeFrappe', offWeaponUid: dual.offWeaponUid, jet, premiere });
      return true;
    }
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
    case 'heros':
      if (weapon.type === 'melee' || enchainement.wasChain) {
        portee = maybeHeroCleave(get, set, attacker, target, touche, enchainement.wasChain, restitution);
      }
      break;
    case 'chaine': suspendu = resumeCleaveChain(get, set, attacker, target, enchainement, touche.hit, restitution); break; // la chaîne reprend où elle s'est arrêtée
    case 'bordee': // l'Action rendue APRÈS le `markActed` de l'application (MDG 14 l.37), puis le coup suivant
      { const b = get().battle; if (b) set({ battle: { ...b, acted: enchainement.actedAvant } }); }
      suspendu = jouerLesTirsDeBordee(get, set, enchainement);
      break;
    case 'auto':
      if (weapon.type === 'melee') suspendu = autoCleave(get, set, attacker, target, touche, restitution);
      break;
    case 'tirRapide': suspendu = runPreemptShots(get, set, enchainement.faits); break; // la boucle des tireurs reprend (#997)
    case 'aucun': break; // le site d'origine a tranché : aucun balayage ne suit ce coup
    case 'apresCoup': suspendu = jouerLApresCoup(get, set, enchainement.queue); break; // LDB 10 l.1037 ; LDB 85 l.71
    case 'subie': suspendu = poursuivreLaSerie(get, set) === MAIN_RENDUE; break; // MDG 15 l.145, l.149
  }
  if (suspendu) return true;
  if (restitution && !portee) set({ battle: { ...get().battle!, acted: restitution.prevActed } });
  // Gratuites `onHit` du coup principal (LDB 10 l.72), sur la touche RÉELLE : après la restitution, sauf chaîne
  // ouverte (`portee`), qui la garde jusqu'à sa fermeture.
  if (!suite?.gratuitesALaTouche || !touche.hit) return false;
  resolveFreeAttacks(get, set, attacker, 'onHit', target, { weapon, attackType: weapon.type });
  return defenseEnCours(get());
}

// ---------------------------------------------------------------------------
// Piétinement — action gratuite à 1 Avantage (LDB 85 - Traits de creature.md l.387)
// ---------------------------------------------------------------------------

/** L'attaque d'Arme GRATUITE « disponible » (`grantFreeAttack {when:'available'}`, la Frénésie, LDB 21 l.33) d'un
 *  combattant que l'IA conduit (`aiDriven`), par le GESTE du joueur (#5042) : l'offre de l'arme tenue, sans coût
 *  d'Action (`availableAttacks`), cliquée sur un adversaire au contact ; le joueur la joue lui-même.
 *
 *  REND SA SUSPENSION (#1852) : une frappe qui ouvre une fenêtre ARRÊTE la file — une attaque gratuite est un
 *  Test d'attaque COMPLET (LDB 85 l.41-43), résolu entièrement avant que la suivante soit déclarée. */
export function aiAvailableFreeAttack(get: Get, actor: Combatant): boolean {
  if (!aiDriven(get(), actor) || isOutOfAction(actor, get().catalogue) || !hasFreeWeaponAttack(actor, get().catalogue)) return false;
  const battle = get().battle;
  if (!battle || battle.over || !actor.pos) return false;
  const target = battle.combatants.find(
    (t) => peutPrendrePourCible(actor, t, get().catalogue) && !!t.pos && auContact(get().scene, actor, t, get().catalogue),
  );
  if (!target) return false;
  jouerSousLePiloteIA(get, actor, () => jouerLOffre(get, offreDuGeste(get, actor, undefined), target), target.id);
  return !get().battle!.over && (combatAdvanceBlocked(get()) || frappePiloteeEnAttente(get().battle!, actor.id));
}

/** Le cavalier piloté `actor` fait attaquer sa monture sans y mettre son Action, au geste du joueur. Rend vrai si une fenêtre tient la
 *  main. AA 09 l.30 */
function faireAttaquerLaMonture(get: Get, actor: Combatant): boolean {
  const { battle, scene, catalogue } = get();
  if (!battle || battle.over || !actor.mountId || !aiDriven(get(), actor)) return false;
  if (!actionGate('diriger-la-monture-gratuite', { active: actor, battle, scene, netMode: get().net.mode, gameTime: get().gameTime, catalogue }).ok) return false;
  const cible = ciblesDirigees(scene, battle, actor, catalogue)[0];
  if (!cible) return false;
  jouerSousLePiloteIA(get, actor, (a) => a.dirigerLaMonture(cible.id));
  return !get().battle!.over && (combatAdvanceBlocked(get()) || frappePiloteeEnAttente(get().battle!, actor.id));
}

/**
 * LES GRATUITES D'UN COMBATTANT, EN UNE FILE (#1852) — les attaques d'Arme « disponibles » (Frénésie,
 * LDB 21 l.33) PUIS les gratuites de créature (Morsure/Caudale/Piétinement…, LDB 85), dans l'ordre du
 * code existant (inchangé : le RAW est muet sur l'ordre de N gratuites). UN SEUL appel pour les sites qui
 * chaînaient les deux résolveurs sans lire le verdict du premier (le tour d'IA, la reprise de manœuvre) : la file S'ARRÊTE à la PREMIÈRE fenêtre ouverte, et l'appelant qui
 * reçoit `true` ne reprend NI le tour NI la suite. Les unités NON consommées restent en tête de
 * `pendingFreeAttacks` ; la fermeture les rappelle : `resumeManeuverDefense`, et `resumeSuspendedAI` au
 * dénouement de la séquence de combat (défense et Blessure critique comprises).
 *
 * L'attaque de la monture que dirige librement son cavalier part la première (`faireAttaquerLaMonture`). AA 09 l.30
 *
 * Les gratuites d'Arme partent quand l'Action de ce tour est faite par l'acteur actif (LDB 21 l.33) : un
 * état de la bataille, jamais une déclaration du site qui reprend la main (#4011).
 *
 * Les gratuites de créature ne partent qu'au TOUR de la créature (garde d'entrée d'`aiCreatureFreeAttacks`,
 * LDB 13 l.14, LDB 85 l.43) : hors de son tour, la file reste intacte et l'appelant reprend sa suite.
 */
export function drainerLesGratuites(get: Get, actor: Combatant): boolean {
  if (combatAdvanceBlocked(get())) return true; // une fenêtre tient la main (barre tenue) : la file attend sa fermeture
  const battle = get().battle;
  const aSonTour = !!battle && activeCombatant(battle)?.id === actor.id;
  if (aSonTour && faireAttaquerLaMonture(get, actor)) return true;
  if (aSonTour && battle.acted && aiAvailableFreeAttack(get, actor)) return true;
  return aiCreatureFreeAttacks(get, actor);
}

// ── Attaques GRATUITES accordées par un TALENT déclenché (Assaut féroce `onHit`, Frappe réactive
//    `onCharged`) : op `grantFreeAttack{when:'immediate'}` portée en DONNÉE par le talent. Résolution
//    INSTANTANÉE (motif aiAvailableFreeAttack — pas de modale), arme désignée par `op.weapon`, Action PRÉSERVÉE. La frappe est
//    OUVERTE par `accorderLAttaqueGratuite` que `runCombatFlow` appelle sur le `effet`/`grantFreeAttack` — un
//    éventuel jet préalable (Frappe réactive : Test d'Initiative LDB 10 l.496-500) est un nœud Flow
//    `test` EN AMONT (cadence-aware : héros manuel = jet influençable ; ennemi/auto = inline). ──

/** `actor` peut-il se voir offrir l'attaque gratuite `op` contre `fa.targetId` : plafond /Round (`fa.cap` = niveau, via
 *  `freeAttacksThisRound[fa.key]`), 1× par chargeur, l'attaque que rien n'interdit à la portée de son arme (`refusDAttaquer`), et payable à son prix (`attaquePayable`).
 *  Prédicat unique de l'offre (`resolveFreeAttacks`, la Fuite) et de la frappe (`applyTalentFreeAttack`).
 *  CRB 021 l.294 ; LDB 10 l.78 ; LDB 10 l.500 ; CRB 037 l.21 ; CRB 036 l.209 */
function attaqueGratuiteOffrable(get: Get, actor: Combatant, op: Extract<GameOp, { op: 'grantFreeAttack' }>, fa: FreeAttackFreeze): boolean {
  const uses = actor.freeAttacksThisRound ?? {};
  if ((uses[fa.key] ?? 0) >= fa.cap) return false;
  if (op.perChargerOncePerRound && (uses[`${fa.key}:${fa.targetId}`] ?? 0) >= 1) return false;
  const portee = op.weapon === 'autreMain' ? autreArmeTenue(actor, fa)?.type : undefined;
  if (refusDAttaquer(actor, portee ?? 'melee', get().catalogue)) return false;
  return attaquePayable(get().battle, actor, coutDeLAttaqueGratuite(op), get().catalogue);
}

/** L'arme que `actor` tient de l'autre main que celle du coup (`apresLeCoup`). CRB 036 l.214 */
const autreArmeTenue = (actor: Combatant, fa: FreeAttackFreeze): Weapon | undefined =>
  actor.weapons.find((w) => (w.hand === 'main' || w.hand === 'secondaire') && w.uid !== fa.apresLeCoup?.armeUid);

/** Le prix en Avantage de l'attaque gratuite `op`. AA 11 l.30-38 ; CRB 037 l.21 */
const coutDeLAttaqueGratuite = (op: Extract<GameOp, { op: 'grantFreeAttack' }>): number => op.coutEnAvantage ?? (op.avantageOuMouvement ? 1 : 0);

/** Le Flow `flow` offre-t-il à `actor` une attaque gratuite qu'il peut prendre (`attaqueGratuiteOffrable`) ? */
const flowOffreUneAttaqueGratuite = (get: Get, actor: Combatant, flow: Flow, fa: FreeAttackFreeze): boolean =>
  flowPorteUneOp(flow, (o) => o.op === 'grantFreeAttack' && attaqueGratuiteOffrable(get, actor, o, fa));

/** L'arme employée par `actor` contre `target` dans l'attaque gratuite `op`, sous son contexte (`weaponContextOf`) : celle que
 *  `op.weapon` désigne, `uid` d'abord, ou celle du catalogue qu'il nomme, tenue ou non ; la frappe `enCharge` la porte
 *  comme en Charge, et `bonusDegats` s'y ajoute. LDB 10 l.500 ; SWC 05 ; TOS 29 ; HEP 30 */
function armeDeLaFrappeAccordee(get: Get, actor: Combatant, target: Combatant, op: Extract<GameOp, { op: 'grantFreeAttack' }>, uid?: string): Weapon | undefined {
  const { battle, scene, campaignNarratif, catalogue: cat } = get();
  const resolveTrapping = objetDuNarratif(campaignNarratif, cat);
  const duCatalogue = typeof op.weapon === 'object' ? gabaritDObjet(op.weapon.objet.id, resolveTrapping, contexteDeNaissanceDObjet(actor, cat), cat) : undefined;
  if (duCatalogue === null) return undefined;
  const choisie = duCatalogue ? profilDArmeDuGabarit(duCatalogue, cat)
    : op.weapon === 'mainHand' ? armeDeMainPrincipale(actor, cat)
      : op.enCharge ? pickAttackWeaponList(scene, battle?.combatants, actor, target, uid) : null;
  const sousSonContexte = choisie && { ...choisie, ...(op.enCharge ? { enCharge: true as const } : {}) };
  const arme = sousSonContexte ? effectiveWeapon(sousSonContexte, weaponContextOf(actor, sousSonContexte, target, undefined, cat), cat)
    : firedWeapon(resolveTrapping, scene, actor, target, uid, battle?.combatants, undefined, undefined, cat);
  return op.bonusDegats === undefined ? arme : armeSousLaConsequence(arme, { damageBonus: valeurSansTirage(op.bonusDegats, actor, cat) });
}

/** Résout UNE attaque gratuite de talent contre la cible `fa.targetId` (un TIERS : le chargeur pour Frappe
 *  réactive, la victime touchée pour Assaut féroce) : l'offre (`attaqueGratuiteOffrable`), l'achat
 *  (`acheterUneAttaque`), l'usage compté au Round ; puis frappe INSTANTANÉE à l'arme
 *  que désigne `op.weapon` (`armeDeLaFrappeAccordee`), ou sur le jet de l'auteur qui vaut jet d'attaque, sans défense (`surLeJetDeLAuteur`, HEP 30), Action préservée. Le plafond borne aussi la récursion (un onHit qui touche → +1 attaque, recomptée
 *  → s'arrête au niveau). Appelée par `accorderLAttaqueGratuite` quand `runCombatFlow` exécute le `effet`/`grantFreeAttack`
 *  (le Test préalable a déjà réussi en amont, c'est un nœud Flow). L'attaque accordée, la ligne du geste de `source`, l'entité
 *  qui l'accorde, s'écrit avant la frappe. */
function applyTalentFreeAttack(get: Get, set: SetFn, actor: Combatant, op: Extract<GameOp, { op: 'grantFreeAttack' }>, fa: FreeAttackFreeze, { source, jetDeLAuteur }: Pick<OpsCtx, 'source' | 'jetDeLAuteur'>): SignalDeSuite {
  const target = inBattleId(get().battle, fa.targetId);
  if (!target || isOutOfAction(actor, get().catalogue) || isOutOfAction(target, get().catalogue) || !actor.pos || !target.pos) return undefined;
  const cat = get().catalogue;
  const autreMain = op.weapon === 'autreMain' ? autreArmeTenue(actor, fa) : undefined;
  if (op.weapon === 'autreMain' && (!fa.apresLeCoup || !autreMain?.uid)) return undefined;
  // LDB 85 l.213 ; CRB 115 l.328
  const duTrait = op.weapon === 'traitArme' ? armeDuTraitArme(actor, cat) : undefined;
  if (op.weapon === 'traitArme' && !duTrait?.uid) return undefined;
  const arme = armeDeLaFrappeAccordee(get, actor, target, op, autreMain?.uid ?? duTrait?.uid);
  if (!arme) return undefined;
  // CRB 036 l.209 : le Pistolet de l'autre main.
  if (arme.type !== 'melee' && !(autreMain && canFireWhileEngaged(arme, cat))) return undefined;
  if (op.surLeJetDeLAuteur && (!jetDeLAuteur?.success || distanceDeLAttaque({ scene: get().scene, battle: garanti(get().battle, actor.id, 'combat de la frappe') }, actor, target, arme, cat) > reachTiles(arme, sceneMetresPerTile(get().scene)))) return undefined;
  // CRB 086 l.246
  const sansOpposition = !!autreMain && !!fa.apresLeCoup?.touche && porteLaParade(actor, arme, cat);
  if (!attaqueGratuiteOffrable(get, actor, op, fa) || !acheterUneAttaque(get, actor, coutDeLAttaqueGratuite(op))) return undefined;
  const uses = actor.freeAttacksThisRound ?? {};
  actor.freeAttacksThisRound = { ...uses, [fa.key]: (uses[fa.key] ?? 0) + 1, ...(op.perChargerOncePerRound ? { [`${fa.key}:${target.id}`]: 1 } : {}) };
  if (source) direLeGeste(get, set, actor, source);
  const prevActed = get().battle?.acted ?? false; // gratuite : Action préservée
  // L'Action entre AVEC le coup : la MÊME suite va à la fenêtre du défenseur SURFACÉ et à l'application
  // instantanée, et la reprise rend l'Action APRÈS son `markActed`.
  // L'ENCHAÎNEMENT se DÉCLARE comme l'attaque principale : son conducteur la porte au siège humain
  // (`jetValider('attaque')` → `hero`) ou à l'automate (`aiAttack` → `auto`), partition de `aiDriven`.
  const enchainement: EnchainementDuCoup = aiDriven(get(), actor) ? { mode: 'auto' } : { mode: 'heros', wasChain: false };
  const suite: SuiteDeCoup = { restitution: { prevActed }, manoeuvre: { id: fa.key }, enchainement, ...(fa.lacherLaCible ? { lacherLaCible: true } : {}) };
  // HEP 30
  if (op.surLeJetDeLAuteur && jetDeLAuteur)
    return applyAttackResult(get, set, actor, target, arme, resolveMeleePassive(actor, target, arme, jetDeLAuteur, { catalogue: cat }), { suite });
  // Défenseur SURFACÉ : la frappe passe par la MÊME couture d'ouverture que l'attaque (`maybeOpenDefense`) — suspendue ici, appliquée à `jetValider('defense')` (Action restaurée).
  // REND sa suspension (#1852) : l'appelant s'arrête, la frappe suivante attend la fermeture.
  if (!sansOpposition && maybeOpenDefense(get, set, actor, target, arme, suite, op.enCharge)) return MAIN_RENDUE;
  const r = resolveAttack(get, actor, target, arme, undefined, op.enCharge, undefined, undefined, undefined, undefined, undefined, sansOpposition, coupGratuit(suite));
  if (!r) return undefined;
  return applyAttackResult(get, set, actor, r.victim ?? target, r.weapon, r.res, { suite });
}

/** Pont exécuteur de Flow → vraie frappe, appelé par `runCombatFlow` (`combat/triggeredTest`) sur un
 *  `effet`/`grantFreeAttack`. REND la
 *  suspension de la frappe (#1852) — le dispatcher d'ops s'arrête à la première fenêtre ouverte. */
export function accorderLAttaqueGratuite(get: Get, set: SetFn, actor: Combatant, op: Extract<GameOp, { op: 'grantFreeAttack' }>, fa: FreeAttackFreeze, ctx: Pick<OpsCtx, 'source' | 'jetDeLAuteur'>): SignalDeSuite {
  return applyTalentFreeAttack(get, set, actor, op, fa, ctx);
}

/** Écrit au journal de combat, après les lignes en file, le geste de l'entité `entite` que joue `acteur` : sa ligne précède
 *  ce que le geste fait. */
function direLeGeste(get: Get, set: SetFn, acteur: Combatant, entite: EffectSource): void {
  const enFile = drainPendingLog(get, set);
  garanti(get().battle, acteur.id, 'combat du geste');
  journaliser(get, set, [], 'information', { extra: [...enFile, evDuGeste('information', { id: acteur.id, nom: nomDe(acteur) }, { verbe: 'joue', entite })] });
}

/** SEUL émetteur des Flows qui accordent une attaque gratuite (`flowHasFreeAttack`) de `actor` pour
 *  `trigger` (contre `victim`, le tiers threadé dans `ctx.freeAttack`) : le bus les saute
 *  (`applyTriggeredEffects`). Chaque Flow est JOUÉ ENTIER par `runCombatFlow` (nœud `choix`/`test`
 *  cadence-aware, `effet`/`grantFreeAttack` qui ouvre la frappe), aux cibles de la MÊME enveloppe que le bus
 *  (`ciblesDeLEffet`). `ctx` = le contexte de l'événement (arme de la touche, type d'attaque). Vaut héros
 *  ET IA. Rend le nombre de Flows joués ; la file s'arrête à la première défense ouverte. LDB 10 l.500. */
export function resolveFreeAttacks(
  get: Get, set: SetFn, actor: Combatant, trigger: DeclencheurDAttaqueGratuite, victim: Combatant | undefined,
  ctx: Pick<TriggerCtx, 'weapon' | 'attackType' | 'conditionName' | 'origine'> = {},
): number {
  if (!victim) return 0;
  let joues = 0;
  for (const src of freeAttackSourcesOf(actor, objetDuNarratif(get().campaignNarratif, get().catalogue), ctx.weapon, get().catalogue)) {
    for (const declare of src.effects) {
      if (declare.trigger !== trigger || !flowHasFreeAttack(declare.flow)) continue;
      const eff = figerLEvenement(get(), actor, declare);
      if (!eff) continue;
      const fa: FreeAttackFreeze = { targetId: victim.id, cap: src.cap, key: src.key };
      const ciblage = ciblesDeLEffet(get, actor, eff, trigger, { ...ctx, victim });
      if ('demande' in ciblage) throw new Error(`Attaque gratuite de ${actor.id} : un ciblage à dé, que la grammaire lui refuse (\`triggeredEffectSchema\`).`);
      for (const t of ciblage.cibles) {
        if (defenseEnCours(get())) return joues; // #1858
        if (!flowOffreUneAttaqueGratuite(get, actor, eff.flow, fa)) continue;
        // L'ENTITÉ PORTEUSE de la réaction (Talent/Trait/Atout, taguée par `withSource`) voyage dans
        // l'`opsCtx` : un Test enfoui dans son Flow en DÉRIVE son enjeu (#1262 V2 L6d).
        runCombatFlow(
          { get, set, target: t, caster: actor, label: src.label, freeAttack: fa, ...(eff.source ? { opsCtx: { source: eff.source } } : {}) },
          flowOffert(eff),
        );
        joues++;
        if (defenseEnCours(get())) return joues; // #1858
      }
    }
  }
  return joues;
}

// ---------------------------------------------------------------------------
// Attaques GRATUITES de créature (Taille & traits) — chacune au prix de 1 Avantage, OPPOSÉE
// (la cible se défend Parade/Esquive, comme une attaque normale) et NE consomme PAS l'Action.
// RAW : Piétinement (LDB 85 l.387, BF+0), Morsure/Attaque caudale (l.237/47, Indice) ; priorité
// Morsure/Caudale (Indice) avant Piétinement (BF+0) — cf. exemple Aventures à Ubersreik.
// ---------------------------------------------------------------------------

/** Type d'attaque de créature : l'id STABLE `weapon.attackKind` stampé à la construction ; undefined =
 *  arme manufacturée. Lu par `EVT.ANIM_ATTACK` (`creatureAttack`) et la Condition Flow `attackKind`. */
export function creatureAttackKind(weapon: { attackKind?: string }): string | undefined {
  return weapon.attackKind;
}

/** Effets onHit AUTHORÉS (`maneuver.effects`) de la manœuvre `maneuverId` d'une attaque gratuite de mêlée, sur
 *  une touche non ignorée (`toucheNonIgnoree`) : la condition que pose le livre est une Condition de l'effet
 *  (`woundsDealt` ← `res.woundsLost`), jamais une sortie de cette fonction. LDB 85 l.47 ; LDB 85 l.405 ;
 *  LDB 85 l.98 */
export function applyFreeAttackEffects(get: Get, set: SetFn, attacker: Combatant, target: Combatant, maneuverId: string, res: AttackResult): void {
  if (!toucheNonIgnoree(res)) return;
  // (Constricteur = `effects` onHit du trait, appliqué par le `fireTriggers('onHit')` d'`applyAttackResult`
  //  — atteint aussi les attaques gratuites.)
  // SCOPED à cette manœuvre (≠ l'onHit générique des traits/atouts), via le MÊME exécuteur de Flow.
  const cat = get().catalogue;
  const def = attaqueNaturelle(traitsPortes(attacker, cat), maneuverId, cat)?.def;
  const mEffects = def ? maneuverEffects(def) : [];
  if (def && mEffects.length) applyTriggeredEffects(get, attacker, mEffects, 'onHit', { victim: target, woundsDealt: res.woundsLost, attackKind: def.kind, set }).forEach((e) => get().ecrireAuJournal(e));
  // (Vampirique = `effects` onHit du trait `vampirique`, gaté par la Condition Flow `attackKind: 'morsure'` →
  //  Vol de vie ; appliqué par le `fireTriggers('onHit')` d'`applyAttackResult` — atteint aussi les attaques gratuites.)
  // (Venin = `effects` du trait `Venin`, appliqué par le `fireTriggers('onHit')` d'`applyAttackResult`.)
}

/** Cible d'une attaque gratuite : adversaire adjacent actif, valide pour la manœuvre `maneuverId` (`freeAttackTargetOk`). */
function freeAttackTarget(scene: Scene | null, battle: BattleState, c: Combatant, maneuverId: string, cat: Catalogue): Combatant | undefined {
  return battle.combatants.find((t) => peutPrendrePourCible(c, t, cat) && !!t.pos && !!c.pos && auContact(scene, c, t, cat) && freeAttackTargetOk(scene, battle, c, maneuverId, t, cat));
}

/** La manœuvre `def` déplace-t-elle un combattant (op `teleport`) ? L'automate, qui ne choisit pas la case d'arrivée, n'en
 *  joue aucune. HEP 30 */
const manoeuvreTeleporte = (def: ManeuverDef | undefined): boolean =>
  !!def && maneuverEffects(def).some((e) => flowPorteUneOp(e.flow, (o) => o.op === 'teleport'));

/** La cible du geste qui joue l'offre gratuite `offre` de `c` : un adversaire valide au contact (`freeAttackTarget`) ;
 *  pour une manœuvre à distance, l'adversaire le plus proche qu'elle atteint (`refusDeCibleDeManoeuvre`), celui que vise
 *  `resolveManeuver` sans clic ; pour une manœuvre centrée sur une cible, celle où elle vaut le plus (`valeurDeLaZone`), la
 *  plus proche à valeur égale, aucune si elle ferait plus de mal aux siens. LDB 85 l.318 */
function cibleDeLaGratuite(scene: Scene | null, battle: BattleState, c: Combatant, offre: AttackOption, cat: Catalogue): Combatant | undefined {
  if (offre.def && manoeuvreTeleporte(offre.def)) return undefined;
  if (offre.freeManeuverId) return freeAttackTarget(scene, battle, c, offre.freeManeuverId, cat);
  const foes = battle.combatants.filter((t) => peutPrendrePourCible(c, t, cat) && !!t.pos && Number.isFinite(distanceDeContact(scene, c, t, cat))
    && !(offre.def && refusDeCibleDeManoeuvre(scene, battle, c, offre.def, t, cat)));
  const proches = foes.sort((a, b) => distanceDeContact(scene, c, a, cat) - distanceDeContact(scene, c, b, cat));
  const attaque = attaqueDeCle(traitsPortes(c, cat), offre.id, cat);
  if (attaque?.def.ciblage !== 'zone') return proches[0];
  const meilleure = maxBy(proches, (t) => valeurDeLaZone(scene, battle, c, attaque.def, attaque.indice, t, cat) ?? -Infinity);
  return meilleure && meilleure.value >= 0 ? meilleure.item : undefined;
}

/** Pousse le Test d'attaquant du lanceur `lanceur` d'un Sort Souffle, dont l'applier `souffleDeSort` joue la zone, ou la joue
 *  aussitôt quand son attaque est sans opposition. LDB 47 l.509 ; LDB 51 l.17 ; LDB 85 l.318 ; CRB 070 l.443 */
function pousserLeSouffle(get: Get, set: SetFn, lanceur: Combatant, souffle: SouffleDeSort): void {
  const cat = get().catalogue;
  const { def } = souffle;
  if (!def.defense) return jouerLeSouffle(get, set, lanceur, souffle, null);
  const source = { kind: 'manoeuvre', id: def.id } as const;
  pushMono(set, (index) => ({
    id: `souffleDeSort-${lanceur.id}-${index}`, kind: 'souffleDeSort', label: dataLabel(def.label), actor: lanceur,
    ...testDeCombatBrut(lanceur, 'distance', undefined, cat), difficulty: def.difficulty ?? DIFFICULTE_PAR_DEFAUT,
    stake: derivedStake(source, cat), meta: { source, souffleDeSort: souffle },
  }), cat);
}

/** Résout la zone du Souffle `souffle` de `lanceur`, au jet `atk` d'attaquant, chaque victime subissant les Dégâts de son
 *  Projectile magique. LDB 47 l.509 ; LDB 51 l.17 */
function jouerLeSouffle(get: Get, set: SetFn, lanceur: Combatant, { cible, def, indice, projectile }: SouffleDeSort, atk: TestResult | null): void {
  resolveManeuver(get, set, lanceur, def, indice, atk, 0, inBattleId(get().battle, cible), projectile);
  checkBattleOver(get, set);
}

/** Conséquence POST-TOUCHE de la Langue préhensile, lue par `applyManeuverEffects` (table `apresToucheDeManoeuvre`) sur
 *  une TOUCHE (un pion *Empêtré* posé ce tour), à l'IDENTIQUE pour la voie silencieuse et la voie cascade : la proie plus
 *  PETITE est tirée vers la créature (`entrainerLaProie`), puis la traction s'achève (`acheverLaTraction`), confiée à l'étape
 *  qu'elle ouvre. LDB 85 l.213 ; CRB 115 l.328 */
function jouerLApresToucheDeManoeuvre(get: Get, set: SetFn, attacker: Combatant, def: ManeuverDef, tgt: Combatant, hadEmpetre: number): EntreeDuJournal[] {
  const cat = get().catalogue;
  const empetre = stacks(tgt, COND.empetre, cat);
  if (!def.entraine || !get().battle || !attacker.pos || empetre <= hadEmpetre) return [];
  const { lignes, attend } = entrainerLaProie(get, set, attacker, tgt);
  if (!attend) return [...lignes, ...acheverLaTraction(get, set, attacker, def, tgt)];
  confierLaSuite(set, [{ verbe: 'acheverLaTraction', attackerId: attacker.id, cibleId: tgt.id, def }]);
  return lignes;
}

/** Ce qui suit la traction de la Langue de `attacker` : la proie plus petite Engagée avec lui au contact sous
 *  `proieEngagee`, puis la suite de la touche (`offrirLaSuiteDeLaLangue`). Rien sur une cible hors de combat.
 *  LDB 85 l.213 ; CRB 115 l.328 */
function acheverLaTraction(get: Get, set: SetFn, attacker: Combatant, def: ManeuverDef, tgt: Combatant): EntreeDuJournal[] {
  const cat = get().catalogue;
  if (isOutOfAction(tgt, cat)) return [];
  if (def.entraine === 'proieEngagee' && sizeGap(attacker.size, tgt.size, cat) > 0 && auContact(get().scene, attacker, tgt, cat)) setEngaged(attacker, tgt);
  return offrirLaSuiteDeLaLangue(get, set, attacker, def, tgt);
}

/** La proie plus petite que la créature, tirée vers elle, et si une étape attend (`poserLeRecul`) ; la Taille est celle de la
 *  cible tirée, le chemin celui du corps qui la porte (`corpsQuiRecule`).
 *  LDB 85 l.213 ; CRB 115 l.328 ; LDB 14 l.179 */
function entrainerLaProie(get: Get, set: SetFn, attacker: Combatant, tgt: Combatant): { lignes: EntreeDuJournal[]; attend: boolean } {
  const b = get().battle!;
  const cat = get().catalogue;
  const proie = corpsQuiRecule(b.combatants, tgt);
  if (!proie?.pos || !attacker.pos || sizeGap(attacker.size, tgt.size, cat) <= 0) return { lignes: [], attend: false };
  const r = pullToward(get().scene!, attacker.pos, proie.pos, distanceEntre(echelleDe(get().scene), attacker.pos, proie.pos), moveEnv(get().scene, b, proie, cat), cat);
  if (r.pulled <= 0) return { lignes: [], attend: false };
  const { bouge, attend } = poserLeRecul(get, set, tgt, r);
  if (!bouge) return { lignes: [], attend };
  return { lignes: [entreeDeGeste({ id: attacker.id, nom: nomDe(attacker) }, { verbe: 'entrainer', cible: { id: tgt.id, nom: nomDe(tgt) } })], attend };
}

/** Les suites d'une touche de la Langue, dans l'ordre de préférence de l'IA : l'Attaque gratuite de l'arme du Trait Arme
 *  quand la créature atteint la cible au contact, conserver la cible enroulée, la laisser partir.
 *  LDB 85 l.213 ; LDB 85 l.33 ; CRB 115 l.328 */
const SUITES_DE_LA_LANGUE = ['frapper', 'garder', 'relacher'] as const;
type SuiteDeLaLangue = typeof SUITES_DE_LA_LANGUE[number];

function suitesDeLaLangue(get: Get, attacker: Combatant, tgt: Combatant): SuiteDeLaLangue[] {
  const cat = get().catalogue;
  const frappe = !!armeDuTraitArme(attacker, cat) && auContact(get().scene, attacker, tgt, cat);
  return SUITES_DE_LA_LANGUE.filter((s) => s !== 'frapper' || frappe);
}

/** La suite de la touche, choisie par la créature : l'étape de choix de son siège quand elle est surfacée, sinon la
 *  préférence de l'IA, jouée en ligne. LDB 85 l.213 ; CRB 115 l.328 */
function offrirLaSuiteDeLaLangue(get: Get, set: SetFn, attacker: Combatant, def: ManeuverDef, tgt: Combatant): EntreeDuJournal[] {
  const suites = suitesDeLaLangue(get, attacker, tgt);
  if (!surfaceOf(get, attacker.id)) return jouerLaSuiteDeLaLangue(get, set, attacker, def.kind, tgt, suites[0]);
  pushChoice(set, (index) => ({
    id: `suite-de-la-langue-${attacker.id}-${index}`, kind: 'suiteDeLaLangue', actorId: attacker.id, icon: 'etat/empetre',
    label: dataLabel(def.label), options: suites.map((key) => ({ key, label: tr(`opt.suiteDeLaLangue.${key}`) })),
    defaultChoice: suites[0], meta: { cible: tgt.id, membre: def.kind },
  }));
  return [];
}

/** La suite `suite` de la touche de la Langue sur `tgt` : l'Empoignade posée, la cible relâchée, ou l'Attaque gratuite de
 *  l'arme du Trait Arme sur la cible encore Empêtrée, que la langue relâche une fois le coup appliqué (`lacherLaCible`).
 *  LDB 85 l.213 ; LDB 14 l.159 ; CRB 115 l.328 */
function jouerLaSuiteDeLaLangue(get: Get, set: SetFn, attacker: Combatant, membre: string, tgt: Combatant, suite: SuiteDeLaLangue): EntreeDuJournal[] {
  if (suite === 'relacher') return lacherLaCible(get, set, attacker, tgt);
  if (suite === 'garder') {
    empoigner(attacker, tgt, membre);
    set(touchActors(get()));
    return [entreeDeGeste({ id: attacker.id, nom: nomDe(attacker) }, { verbe: 'empoigner', cible: { id: tgt.id, nom: nomDe(tgt) } })];
  }
  const fa: FreeAttackFreeze = { targetId: tgt.id, cap: (attacker.freeAttacksThisRound?.[CLE_DE_LA_FRAPPE_DE_LA_LANGUE] ?? 0) + 1, key: CLE_DE_LA_FRAPPE_DE_LA_LANGUE, lacherLaCible: true };
  runCombatFlow({ get, set, target: attacker, caster: attacker, label: tr('opt.suiteDeLaLangue.frapper'), freeAttack: fa },
    { kind: 'effet', effet: { type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'traitArme', when: 'immediate', coutEnAvantage: 0 }] } });
  return [];
}

/** La clé d'imputation (`freeAttacksThisRound`) de l'Attaque gratuite qui suit une touche de la Langue. */
const CLE_DE_LA_FRAPPE_DE_LA_LANGUE = 'suiteDeLaLangue';

/** `porteur` lâche `cible` : le pion *Empêtré* que sa prise a posé est retiré. LDB 85 l.213 ; LDB 16 l.66 ; CRB 115 l.328 */
function lacherLaCible(get: Get, set: SetFn, porteur: Combatant, cible: Combatant): EntreeDuJournal[] {
  const retrait = retirerLEtat(cible, COND.empetre, 1, get().catalogue);
  set(touchActors(get()));
  return [entreeDeGeste({ id: porteur.id, nom: nomDe(porteur) }, { verbe: 'lacherPrise', cible: { id: cible.id, nom: nomDe(cible) } }), ...retrait];
}

/** Joue et paie la manœuvre `def` d'`attaquant` : sa gratuite comptée à son id, `avantage` dépensé, son Mouvement donné
 *  (`mouvement`), son délai posé (`poserLeDelai`), l'Action prise si elle est la sienne, avant ce qu'elle accorde. `atk` : son Test jeté, `null` sans
 *  Test. Clôt par `checkBattleOver`, que la fermeture d'une fenêtre ouverte porte. LDB 85 l.237, l.290, l.318 ; CRB 115 l.374 */
export function jouerLaManoeuvre(get: Get, set: SetFn, attaquant: Combatant, { def, indice }: Pick<CreatureAttack, 'def' | 'indice'>, atk: TestResult | null, avantage: number, cible?: Combatant): void {
  if (def.activation !== 'action') attaquant.freeAttacksThisTurn = { ...attaquant.freeAttacksThisTurn, [def.id]: (attaquant.freeAttacksThisTurn?.[def.id] ?? 0) + 1 };
  if (def.mouvement) set({ battle: { ...get().battle!, ...prendreToutLeMouvement(get().battle!, attaquant, echelleDe(get().scene), get().catalogue) } });
  poserLeDelai(get, attaquant, def);
  if (def.activation === 'action') set({ battle: markActed(get, set) });
  const suspendue = resolveManeuver(get, set, attaquant, def, indice, atk, avantage, cible);
  if (!suspendue) checkBattleOver(get, set);
}

/** L'attaque de clé `cle` (`attaqueDeCle`) dont la manœuvre ne porte aucun Test d'attaquant (`stat`), sur `cible` ou, sans
 *  elle, ceux que son `ciblage` rend : elle se résout sur-le-champ, l'Avantage qu'elle débite (`avantageDebite`) payé.
 *  LDB 85 l.170 ; #7491 */
export function jouerLaManoeuvreSansTest(get: Get, set: SetFn, attacker: Combatant, cle: string, cible?: Combatant): void {
  const cat = get().catalogue;
  const a = attaqueDeCle(traitsPortes(attacker, cat), cle, cat);
  const debit = a && avantageDebite(get().battle!, attacker, a.def);
  if (!attacker.pos || !a || debit == null) return;
  jouerLaManoeuvre(get, set, attacker, a, null, debit, cible);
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
 *  - `self` → le Critique pré-tiré d'`applyCoupCritiqueSec`. */
export function resolveDeviation(get: Get, set: SetFn, etapeId: string, dev: PendingDeviation, deviate: boolean): void {
  if (dev.mode !== 'self') {
    reprendreLeCoup(get, set, dev, [...dev.decides, { crit: dev.crit, deviation: deviate ? 'devier' : 'subir', etape: etapeId }]);
    return;
  }
  const avantLeCoup = reprendreLeCritiqueSuspendu(get, set, etapeId);
  const target = porteurParId(get(), dev.targetId);
  if (!target) {
    journaliser(get, set, [entreeDeConsequencePerdue({ libelle: tr('step.critDevier') }, 'cible')], 'information');
    return;
  }
  const log: EntreeDuJournal[] = [];
  const cat = get().catalogue;
  if (deviate) devierALaReprise(get, set, target, dev.location, log, { avantLeCoup, ctx: dev.ctx }); // LDB 63 l.30
  else {
    const auteur = dev.ctx.attackerId ? porteurParId(get(), dev.ctx.attackerId) : undefined;
    const issue = applyCritAndFinalize(get, set, target, dev.location, dev.overkill, dev.origine, log, dev.ctx, auteur, avantLeCoup, dev.crit, true); // Subir : Critique pré-tiré
    apresLeCritiqueDe({ get, set, auteur, cible: target, lieu: dev.location, log, ctx: dev.ctx })(issue, dev.origine); // #316
  }
  if (estUnCoupCritique(dev.origine)) breakBacleArmour(target, dev.location, log, cat); // LDB 60 l.50
  const consequences: Applique = [];
  if (target.wounds.current <= 0 && !target.dead) applyZeroWounds(target, dev.ctx.attackerId ?? null, consequences, cat); // LDB 18 l.15
  log.push(...consequences);
  cloreLaReprise(get, set, target, log, dev.attackerId);
}

/** Fin d'une reprise auto-contenue (Test opposé, Projectile) : cible neutralisée → on lève engagement +
 *  effets psy (parité avec la mêlée), le journal de la reprise, la fin de combat. */
export function cloreLaReprise(get: Get, set: SetFn, target: Combatant, log: EntreeDuJournal[], attackerId: string): void {
  if (isOutOfAction(target, get().catalogue)) {
    clearEngagementOf(get().battle?.combatants ?? [], target.id);
    clearPsychOf(get().battle?.combatants ?? [], target.id);
    refreshAllDefendedPsych(get().battle?.combatants ?? []); // l’Amour ne se clôt pas à la chute d’UN aimé (l.75) : verdict re-mesuré
  }
  journaliser(get, set, log, 'critique', { actorId: attackerId, targetId: target.id }); // acteur = attaquant, sujet = cible (parité mode melee)
  checkBattleOver(get, set);
}

/** REPRISE du coup qu'une fenêtre de Blessure critique ou le tirage de sa Localisation a suspendu, `critiques` tranchées : un coup d'arme
 *  ré-entre `applyAttackResult` (après-coup compris) ; le coup du marin ré-entre son seul pipeline
 *  (MDG 13 l.584) ; une touche de Projectile ré-entre son application, puis joue le rebond d'« Attaques en chaîne » (`LDB 47 l.340`) qu'elle déclarait, sur les PB frais. */
function reprendreLeCoup(get: Get, set: SetFn, dev: CoupALocaliser, critiques: readonly DecisionDeCritique[]): void {
  if (dev.mode === 'melee') {
    resumeMeleeAfterSuspension(get, set, dev.attackerId, dev.targetId, dev.weapon, dev.res, { critiques, ...(dev.suite ? { suite: dev.suite } : {}) });
    return;
  }
  if (dev.mode === 'marin') {
    const lignes = encaisserLeCoupDuMarin(get, set, dev.coupDuMarin, critiques);
    const marin = porteurParId(get(), dev.targetId);
    if (lignes && marin) cloreLaReprise(get, set, marin, lignes, dev.attackerId);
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

/** La file des attaques gratuites ouvertes (`refusDeLaManoeuvre`) d'une créature, par l'id de leur manœuvre, telle que son tour la pose (`aiCreatureFreeAttacks`) :
 *  - `zone` : ses attaques de ZONE/spéciales, dans l'ordre Souffle → Vomi → Langue → Hurlement, jouées d'abord ; une
 *    manœuvre de zone qui touche des HÉROS ouvre une cascade de défense INFLUENÇABLE (elle SUSPEND) ;
 *  - `melee` : Cornes quand sa Charge de ce tour lui a rapporté l'Avantage (LDB 85 l.83), puis une entrée par gratuite de MÊLÉE RESTANTE de ses
 *    traits (`gratuitesRestantes`, même plafond que le héros), dans l'ordre de `attaquesNaturelles`.
 *  LDB 85 l.237 ; LDB 85 l.47 ; LDB 85 l.405 */
export function fileDesGratuites({ scene, battle }: { scene: Scene | null; battle: BattleState }, enemy: Combatant, cat: Catalogue = catalogueDuProcessus()): { zone: string[]; melee: string[] } {
  const atks = attaquesNaturelles(traitsPortes(enemy, cat), cat).filter((a) => a.trigger !== 'action' && !refusDeLaManoeuvre(scene, battle, enemy, a.def, cat));
  const idsDe = (k: AttackKind): string[] => [...new Set(atks.filter((a) => a.kind === k).map((a) => a.def.id))];
  const traits = atks
    .filter((a) => a.trigger === 'free' && MELEE_MANEUVER_KINDS.includes(a.kind))
    .flatMap((a) => Array.from({ length: gratuitesRestantes(enemy, a) }, () => a.def.id));
  return {
    zone: (['souffle', 'vomi', 'langue', 'hurlement'] as const).flatMap(idsDe),
    melee: [...(enemy.chargeAvecAvantage ? idsDe('cornes') : []), ...traits],
  };
}

/** Pose sur `moi` la file de ses gratuites du tour (`fileDesGratuites`), persistée : la reprise re-appelle
 *  `aiCreatureFreeAttacks`, qui saute son initialisation et enchaîne l'unité suivante. */
function poserLaFileDesGratuites(get: Get, moi: Combatant): void {
  const file = fileDesGratuites({ scene: get().scene, battle: get().battle! }, moi, get().catalogue);
  moi.chargedThisTurn = false; // consommée
  moi.pendingFreeAttacks = [...file.zone, ...file.melee];
}

/** L'IA enchaîne ses attaques gratuites de créature après l'attaque principale (chacune 1 Avantage,
 *  OPPOSÉE). File initialisée au 1er appel (Morsure/Attaque caudale des traits, PUIS Piétinement de
 *  Taille — les Indices d'abord), puis poursuivie après chaque modale de défense résolue. Retourne
 *  true si une modale s'est ouverte (tour SUSPENDU). */
export function aiCreatureFreeAttacks(get: Get, enemy: Combatant): boolean {
  if (!aiDriven(get(), enemy) || isOutOfAction(enemy, get().catalogue)) { enemy.pendingFreeAttacks = undefined; return false; }
  const battle = get().battle;
  if (!battle || battle.over) { enemy.pendingFreeAttacks = undefined; return false; }
  if (activeCombatant(battle)?.id !== enemy.id) return false; // LDB 13 l.14 ; LDB 85 l.43
  let moi = enemy;
  if (enemy.pendingFreeAttacks === undefined) {
    // L'Empoignade que tient un Tentacule se résout par sa gratuite, au geste du joueur (`empoignerParLeGeste`). LDB 85 l.405
    for (const fid of [...(enemy.grapplingWith ?? [])]) {
      const b = get().battle!;
      const foe = inBattleId(b, fid);
      if (!foe || isOutOfAction(foe, get().catalogue) || !gratuiteDeLaPrise(get().scene, b, moi, foe, get().catalogue)) continue;
      empoignerParLeGeste(get, moi, foe, OFFRE_D_EMPOIGNADE_PAR_TENTACULE);
      moi = inBattleId(get().battle!, enemy.id) ?? moi; // le geste a pu réécrire l'acteur (`ecrireActeur`)
      if (combatAdvanceBlocked(get())) { poserLaFileDesGratuites(get, moi); return true; }
      if (get().battle?.over) break;
    }
    poserLaFileDesGratuites(get, moi);
  }
  for (;;) {
    const b2 = get().battle; if (!b2 || b2.over) break;
    // Son tour a fini sous la gratuite précédente (mis hors de combat par la défense, #5992) : `advanceTurn` a levé sa file.
    if (activeCombatant(b2)?.id !== moi.id) return true;
    // L'unité se joue par le GESTE du joueur sur son offre (`availableAttacks` : prix, plafond, Avantage minimal) ;
    // sans offre ni cible, elle est sautée. LDB 85 l.387 ; LDB 85 l.314
    const maneuverId = moi.pendingFreeAttacks?.shift();
    if (!maneuverId) break;
    const offre = availableAttacks(get().scene, moi, b2, get().catalogue).find((o) => o.def?.id === maneuverId && !o.refus);
    const cible = offre && cibleDeLaGratuite(get().scene, b2, moi, offre, get().catalogue);
    if (!offre || !cible?.pos) continue;
    jouerSousLePiloteIA(get, moi, () => jouerLOffre(get, offre, cible), cible.id);
    // Une fenêtre ouverte (défense, cascade de manœuvre) : la reprise rappelle la file à sa fermeture.
    if (!get().battle!.over && (combatAdvanceBlocked(get()) || frappePiloteeEnAttente(get().battle!, moi.id))) return true;
  }
  moi.pendingFreeAttacks = []; // file épuisée : posée pour ce tour, elle ne se repose qu'au suivant (`advanceTurn`)
  return false;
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
 * Composant d'incantation, appelé au Round de Focalisation ou au point d'incantation d'un Sort que la réserve du
 * lanceur ne couvre pas déjà (`focus.composant`) : le composant que porte le lanceur pour CE Sort (`composantLie`) est
 * consumé (`retirerLesUnites`, son fait dit dans `lines` sous le Sort), et `true` est renvoyé. Sans composant lié, `false`,
 * rien ne bouge. Hors combat, dans l'état `s`, les porteurs sont ceux des objets d'un prix que paie le lanceur
 * (`cotisationDuPrix`) : un familier après son sac prend celui de son maître (maison, #7465). LDB 46 l.107-113
 */
export function useSpellComponent(caster: Combatant, spellId: string, lines: EntreeDuJournal[], cat: Catalogue, s?: Jeu): boolean {
  const autres = s && !s.battle ? porteursDeLaCotisation(s, cotisationDuPrix(s, 'heros', caster.id), 'objets').filter((c) => c.id !== caster.id) : [];
  const porteur = [caster, ...autres].find((c) => composantLie(c, spellId));
  if (!porteur) return false;
  retirerLesUnites(porteur, { [composantLie(porteur, spellId)!.uid]: 1 }, lines, { entite: { kind: 'sort', id: spellId } }, cat);
  return true;
}

/** Les options d'`applyMiscast` d'un contrecoup du Sort `spell`, son composant utilisé (`composant`) ou non.
 *  LDB 46 l.111 ; LDB 49 l.5 ; CRB 072 l.81 */
function optionsDuContrecoup(spell: SpellData, composant: boolean, cat: Catalogue) {
  const sorcellerie = regleActive('magie-sorcellerie', cat) === true && isSorceryDomain(spell, cat);
  const jetMax = composant && !sorcellerie ? entreeDe('domains', spell.domainId?.id, cat)?.composant?.jetMax : undefined;
  return { componentDowngrade: composant && !sorcellerie && jetMax === undefined, sorceryCorruption: sorcellerie, sort: spell.id, ...(jetMax !== undefined ? { composantJusqua: jetMax } : {}) };
}

/** Le Domaine que lisent les rangées à `domainTable` du contrecoup `ctx` de `caster` : celui où il lance le Sort. VDM 02 l.238 ;
 *  LDB 47 l.309 */
export function domaineDuContrecoup(caster: Combatant, ctx: Pick<PendingMiscastStep, 'sort'>, cat: Catalogue): string | undefined {
  const sort = ctx.sort && entreeDe('spells', ctx.sort, cat);
  return sort ? domaineDuLancement(caster, sort, cat) : undefined;
}

/** Joue sur le lanceur les ops que lui coûte son lancement, sous leur propre source. */
function coutDuLancement(get: Get, set: SetFn, caster: Combatant, ops: GameOp[], source: EffectSource): EntreeDuJournal[] {
  return applyOps(caster, ops, {
    idNeuf: get().forgerUnId, caster, auteurId: caster.id, now: get().gameTime, source, catalogue: get().catalogue,
    ...crochetsDeCorruption(get, set), ...crochetsDeBlessure(get, set), ...campAdvantageHooks(get), ...crochetDuSol(get, set),
  });
}

/** Le lanceur à capacité `castingHunger` qui lance un Sort à composant sans en consumer un, et sans Vivres sur
 *  lui, perd 1 Blessure par NI du Sort (op `wounds`). ADE II 2 l.769 */
function faimALIncantation(get: Get, set: SetFn, caster: Combatant, spell: SpellData, componentUsed: boolean, lines: EntreeDuJournal[]): void {
  const faim = componentUsed || !prendUnComposant(spell, get().catalogue) ? undefined : traitALaCapacite(caster.traits, 'castingHunger', get().catalogue);
  if (!faim || (caster.items ?? []).some(isRation)) return;
  lines.push(...coutDuLancement(get, set, caster, [{ op: 'wounds', amount: spell.cn ?? 0 }], faim));
}

// ---------------------------------------------------------------------------
// Les tirages d'INCANTATION IMPARFAITE / COLÈRE en étapes à TABLE (#942 L6) — LDB 46 l.34-80 et
// LDB 40 l.52-89 ; les relances prescrites (l.54-55) sont des étapes INSÉRÉES.
// ---------------------------------------------------------------------------

/** DÉCLARATION de l'étape à TABLE d'une Imparfaite/Colère (dé à poser), sous l'`id` que l'appelant
 *  lui donne : une relance pousse une étape de plus dans la MÊME séquence, chacune avec son id. La
 *  déclaration se rend NUE (jamais mintée ici) — l'append la passe à `pushTable`, la relance de
 *  l'applier à `tableStep` : deux fenêtres différentes, un seul mint chacune. */
function miscastTableSpec(caster: Combatant, ctx: PendingMiscastStep, id: string, cat: Catalogue): TableSpec {
  const colere = ctx.severity === 'colere';
  return {
    id,
    kind: 'tableDIncantationImparfaite', actorId: caster.id,
    icon: colere ? 'magie/puissance' : 'feu/explosif',
    label: tr(LIBELLE_DE_GRAVITE[ctx.severity]),
    // Le modificateur de l'étape, et le dé que lui lègue le débordement de la table d'en dessous. CRB 070 l.63, l.184
    table: {
      tableId: miscastTableId(ctx.severity, cat, ctx.sansRemplacement),
      ...(ctx.mod ? { mod: ctx.mod } : {}), ...(ctx.jetImpose != null ? { forcedRoll: ctx.jetImpose } : {}),
    },
    // Deux tirages de nature DIFFÉRENTE partagent ce `kind` d'étape : le contrecoup magique (LDB 46)
    // et la sanction divine (LDB 40, +10 par Point de Péché) ne mettent pas la même chose en jeu.
    stake: combatStakeRef(colere ? 'colere-des-dieux' : 'incantation-imparfaite-table', undefined, cat),
    incantationImparfaite: ctx,
    meta: { differeLaSuite: true },
  };
}

/** Points de Péché VIVANTS pesant sur CE tirage : ceux de la Colère du lanceur, 0 partout ailleurs
 *  (le moteur ne les ajoute qu'à la Colère). SOURCE UNIQUE lue par la table (`modVivant`,
 *  au moment du jet) ET par le moteur (à l'application) — jamais un instantané pris à l'ouverture. */
function liveSinPoints(caster: Combatant, severity: MiscastSeverity): number {
  return severity === 'colere' ? caster.sinPoints ?? 0 : 0;
}

/**
 * Tire sur la table d'Incantation Imparfaite / Colère des dieux et applique au
 * LANCEUR les effets mécaniques modélisés (États, Blessures ignorant BE+PA,
 * réduction à 0 + Inconscient). Retourne les entrées de journal. `horsDuTest` : l'Imparfaite ne naît pas d'un Test
 * d'Incantation ou de Focalisation, aucun objet n'offre de l'ignorer. ADE II 04 l.450
 */
export const applyMiscast = (get: Get, set: SetFn, caster: Combatant, severity: MiscastSeverity, opts?: OptionsDeLImparfaite): EntreeDuJournal[] =>
  declencherLImparfaite(get, set, caster, severity, opts).lignes;

type OptionsDeLImparfaite = { suppressReveal?: boolean; componentDowngrade?: boolean; sorceryCorruption?: boolean; sort?: string; mod?: number; targetIds?: string[]; divinite?: string; horsDuTest?: boolean } & Pick<PendingMiscastStep, 'inscription' | 'composantJusqua'>;

/** `applyMiscast`, et ce qu'il est advenu de l'Imparfaite : évitée, à décider par le lanceur (`imparfaiteAIgnorer`), ou subie. */
function declencherLImparfaite(get: Get, set: SetFn, caster: Combatant, severity: MiscastSeverity, opts?: OptionsDeLImparfaite): { lignes: EntreeDuJournal[]; issue: 'evitee' | 'aDecider' | 'subie' } {
  // CRB 070 l.127-129
  const relevee = severity === 'mineure' && politiqueDIncantation('influenceCorruptrice', get().catalogue) === 'tableRelevee' && castNearCorruption(get, caster);
  let due: MiscastSeverity = relevee ? 'majeure' : severity;
  const lignes: EntreeDuJournal[] = [];
  // LDB 46 l.111 ; CRB 070 l.43
  if (opts?.componentDowngrade && due !== 'colere') {
    const downgraded = componentDowngrade(due);
    if (downgraded === null) return { lignes: [entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee' })], issue: 'evitee' };
    due = downgraded;
    lignes.push(entreeDEtapeDuSort({ etape: 'imparfaiteDegradee', lanceur: { id: caster.id, nom: nomDe(caster) } }));
  }
  const ignoree = severity === 'mineure' || due === 'mineure' ? maladresseIgnoree(get, set, caster) : null;
  if (ignoree) return { lignes: [...lignes, ignoree], issue: 'evitee' };
  const ctx: PendingMiscastStep = {
    casterId: caster.id, severity: due,
    ...(opts?.sort ? { sort: opts.sort } : {}),
    ...(opts?.mod ? { mod: opts.mod } : {}),
    ...(opts?.sorceryCorruption ? { sorceryCorruption: true } : {}),
    ...(opts?.suppressReveal ? { suppressReveal: true } : {}),
    ...(opts?.targetIds?.length ? { targetIds: opts.targetIds } : {}),
    ...(opts?.divinite ? { divinite: opts.divinite } : {}),
    ...(opts?.inscription ? { inscription: opts.inscription } : {}),
    ...(opts?.composantJusqua !== undefined && due !== 'colere' ? { composantJusqua: opts.composantJusqua } : {}),
  };
  const objet = due === 'mineure' && !opts?.horsDuTest
    ? objetChargeDe(caster, 'imparfaiteMineureIgnoree', objetDuNarratif(get().campaignNarratif, get().catalogue), get().gameTime)?.objet : undefined;
  if (objet) {
    pushChoice(set, (index) => ({
      id: `imparfaiteAIgnorer-${caster.id}-${index}`, kind: 'imparfaiteAIgnorer', actorId: caster.id, icon: 'feu/explosif',
      label: tr('step.imparfaiteAIgnorer', { objet: dataLabel(objet.label) }),
      options: [{ key: 'ignorer', label: tr('step.imparfaiteAIgnorer.ignorer') }, { key: 'subir', label: tr('step.imparfaiteAIgnorer.subir') }],
      defaultChoice: 'ignorer', incantationImparfaite: ctx, meta: { differeLaSuite: true },
    }));
    return { lignes, issue: 'aDecider' };
  }
  // Le tirage de la table est une étape à TABLE, poussée NON RÉSOLUE (#1426) : aucun effet n'est
  // appliqué avant que le DERNIER dé ne tombe (relances comprises), et il tombe au RANG de l'étape.
  // Ce qu'il advient de l'étape appartient au socle (`cascade.poserLeCurseur`) : fenêtre pour le
  // siège qui tient le LANCEUR (c'est SON Imparfaite), résolution d'office si nul siège ne le tient —
  // l'option « Dés fixés » n'y ajoute que la POSE. Le +10 par Point de Péché de la Colère
  // (LDB 40 l.46) est lu par la table au MOMENT du jet (`TableStepDef.modVivant`).
  //
  // La porte est celle de la séquence de COMBAT (`pushTable`), comme la révélation qui la dénoue et
  // le Test imbriqué qui la suit (`testDeclenche` → `pushCombatStep`) : le sous-arbre d'un contrecoup
  // tient dans UNE séquence. Hors combat, une séquence d'un autre `purpose` en vol est donc PARQUÉE
  // puis reprise — doctrine du slot, jamais un écrasement.
  pushTable(set, (index) => miscastTableSpec(caster, ctx, `miscast-table-${caster.id}-${index}`, get().catalogue));
  return { lignes: [...lignes, ...emitMiscastTriggered(get, set, caster)], issue: 'subie' }; // l'Imparfaite EST déclenchée, seule sa ligne reste à tirer
}

/**
 * Corruption de SORCELLERIE — LDB 49 l.5, verbatim : « À chaque fois qu'un pratiquant de la
 * Sorcellerie fait un jet sur le Tableau des Incantations Imparfaites, il gagne 1 Point de
 * Corruption. » C'est PAR JET : chaque étape à table est UN jet (relances comprises, chacune son
 * étape), et gagne son Point. LDB 51 ; #4096.
 */
function sorceryCorruption(get: Get, set: SetFn, caster: Combatant, ctx: PendingMiscastStep): Applique {
  return ctx.sorceryCorruption && recoitLaCorruption(caster, get().catalogue) ? gainCorruption(get, set, caster, 1) : [];
}

/** Les créatures dans l'aire `autour` du lanceur, lui compris si elle le dit, et cette aire : les combattants du champ de
 *  bataille, ou le groupe hors de lui. CRB 070 l.173, l.196, l.207, l.209 */
function autourDuLanceur(get: Get, caster: Combatant, autour: NonNullable<MiscastResult['autour']>, metres: number): { vises: Combatant[]; aire?: AireDEffet } {
  const { battle, scene, party } = get();
  const compte = (c: Combatant): boolean => !c.dead && !isInanimate(c) && (!!autour.centreCompris || c.id !== caster.id);
  if (!battle || !caster.pos) return { vises: party.filter(compte) };
  const aire: AireDEffet = { ...caster.pos, rayon: porteeEnCases(metres, echelleDe(scene)) };
  return { vises: combatantsWithinRadius(scene, aire, aire.rayon, battle.combatants, compte), aire };
}

/** DÉNOUEMENT de l'étape à table (applier `tableDIncantationImparfaite`) : ops immédiats et expiation
 *  du Péché, Corruption de Sorcellerie, étape de révélation, puis les ops qui attendent un dé et le Test imbriqué. Le déclencheur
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
    ...crochetsDeCorruption(get, set), ...crochetsDeBlessure(get, set), ...campAdvantageHooks(get), ...crochetDuSol(get, set),
    ...crochetsDInvocation(get, set), ...crochetDePoussee(get, set),
  });
  const aire = m.autour && autourDuLanceur(get, caster, m.autour, metres);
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
  // CRB 070 l.173, l.196, l.207, l.209
  const eprouves = aire ? aire.vises : [caster];
  const ctxDesEprouves: OpsCtx = aire ? { ...opsCtx, caster, auteurId: caster.id, ...(aire.aire ? { aire: aire.aire } : {}) } : opsCtx;
  for (const c of eprouves) jouer(c, m.ops, ctxDesEprouves);
  if (aire && !eprouves.length && m.autour?.siPersonne) jouer(caster, m.autour.siPersonne, opsCtx);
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
  // Sorcellerie : 1 Point de Corruption pour le jet de CETTE étape (LDB 49 l.5, verbatim en tête de
  // `sorceryCorruption`) ; les jets des étapes de relance ont été comptés par l'applier.
  absorber(sorceryCorruption(get, set, caster, ctx));
  // « Un jet = une modale » : le héros voit la conséquence (Colère/Imparfaite) INLINE dans la séquence
  // partagée (étape d'affichage). `suppressReveal` est un paramètre d'appel qu'AUCUN appelant ne pose
  // aujourd'hui (Focalisation interrompue comprise) — cf. #942, ticket de suite.
  const affichee = caster.kind === 'heros' && !ctx.suppressReveal;
  if (affichee) {
    const colere = severity === 'colere';
    const title = tr(colere ? 'step.colereDesDieux' : 'step.incantationImparfaite');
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
      label: colere ? title : tr('step.imparfaite'),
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
  if (m.testFlow) for (const c of eprouves) remettre(c, ctxDesEprouves, m.testFlow);
  for (const { cible, ctx: situe, etapes } of suites.values()) runCombatFlow({ get, set, target: cible, caster, label: rangee, opsCtx: situe }, { kind: 'sequence', etapes });
  // Le journal reçoit le dénouement ICI, que la révélation le montre ou non (#4787) ; `affichee` : l'étape de
  // révélation PORTE ces lignes et ces faits, l'appelant en cascade ne les montre pas une seconde fois.
  journaliser(get, set, lines, 'information', { actorId: caster.id });
  return { applique: lines, affichee };
}

/** Dénoue le contrecoup `resultat` dont la durée et le rayon sont tombés (`finishMiscast`) : un événement à lui seul. */
function denouerLeContrecoup(get: Get, set: SetFn, { contrecoup, resultat }: Extract<Cloture, { verbe: 'denouerLeContrecoup' }>): ReturnType<typeof finishMiscast> {
  const caster = garanti(actorIn(get(), contrecoup.casterId), contrecoup.casterId, 'lanceur du contrecoup');
  const fin = dansUnEvenement(() => finishMiscast(get, set, caster, contrecoup, resultat, get().catalogue), true);
  set(touchActors(get()));
  return fin;
}

/**
 * Effet déclenché « sur une Imparfaite » (`onMiscast`) — dispatcher générique via le bus. Émis UNE
 * fois par ÉVÉNEMENT d'Imparfaite (une par appel réel ; le repli-composant qui absorbe tout retourne
 * AVANT). C'est le déclencheur qui le dicte, pas le nombre de dés : son libellé joueur est « Sur une
 * Imparfaite » (`noyau/codex/triggerLabels.ts`), et ses consommateurs (hooks de machinerie +
 * `effects` de donnée) réagissent à l'ÉVÉNEMENT, pas à chaque lancer d'une cascade de relances.
 * D'où l'émission au site d'`applyMiscast` et NON dans le dénouement : sous l'option « Dés fixés »,
 * une Multiplication d'infortune dénoue DEUX fois et sur-déclencherait. Inerte sans donnée.
 */
function emitMiscastTriggered(get: Get, set: SetFn, caster: Combatant): EntreeDuJournal[] {
  const lines: EntreeDuJournal[] = [];
  emitCombatEvent('onMiscast', { get, set, battle: get().battle!, self: caster, sink: (entree) => lines.push(entree) });
  return lines;
}

/**
 * Clôt une action JOUEUR résolue (soin / incantation / Focalisation, et futures actions hors combat) :
 * EN COMBAT consomme l'Action (`acted`/`action:null`/`selectedSpellId:null`), journalise dans `battle.log`
 * et vérifie la fin de combat ; HORS COMBAT trace le `journal`. C'est la SORTIE commune — `combatOrParty`
 * fournit la RÉSOLUTION des acteurs (`actorIn`/`touchActors`), ce helper la finalisation.
 * `selectedSpellId:null` est neutre pour une action non-incantation (déjà null).
 * `geste` nomme l'auteur des lignes (`null` : un auteur hors des combattants, le chirurgien PNJ de l'infirmerie) et
 * l'action jouée, que la première ligne porte.
 */
export function finishPlayerAction(get: Get, set: SetFn, geste: { auteur: string; action?: ActionId } | { auteur: null }, lines: EntreeDuJournal[], kind: CombatEventKind = 'information'): void {
  const qui: AuteurDuGeste = geste.auteur === null ? {} : { actorId: geste.auteur, entite: 'action' in geste ? entiteDAction(geste.action) : undefined };
  const battle = get().battle;
  if (battle) {
    // Filet de sécurité (cf. applyAttackResult) : un hook profond (ex. `onGainCondition` d'un ennemi
    // touché par les ops d'un sort de soutien, OU un rider de Domaine) a pu pousser des lignes dans la
    // file différée APRÈS les drains inline d'`applyCast` → on les DRAINE ici et on les passe en `extra`
    // au routage unique, qui les écrit dans le MÊME `log` que `lines`. File vide (heal/focus) → no-op.
    const b = markActed(get, set); // scellé AVANT la copie du journal : les lignes du Test d'approche en font partie
    const extra = drainPendingLog(get, set);
    set({ battle: { ...b, action: b.teleportes ? 'teleportation' : null, selectedSpellId: null, selectedSupportUid: undefined } });
    journaliser(get, set, lines, kind, { ...qui, extra });
    bus.emit(EVT.SCENE_DIRTY);
    checkBattleOver(get, set);
  } else {
    set(touchActors(get()));
    journaliser(get, set, lines, kind, qui);
    bus.emit(EVT.SCENE_DIRTY);
  }
}

// (Le sommeil de groupe vit dans noyau/restFlow — `sleepParty`, source unique de la nuit.)

/** Le refus de viser `cible` d'un Sort dont la Cible est une bête du lanceur ou un navire (`SpellTarget`) ; aucun autre Sort ne la
 *  refuse. VDM 02 l.336 ; MDG 10 l.262 */
export function refusDeLaCibleNommee(s: Jeu & Partial<CatalogueDeLaPartie>, lanceur: Combatant, spell: Pick<SpellData, 'id' | 'target'>, cible: Combatant): RaisonDuRefus | null {
  const { target } = spell;
  if (target?.kind === 'bete') {
    return autresDuLien(s, lanceur, (p) => p.uid === cible.id).some((b) => !!b.traits?.some((t) => target.traits.some((id) => id === t.id)))
      ? null : { motif: 'cibleHorsDesBetes', sort: { id: spell.id } };
  }
  if (target?.kind !== 'navire') return null;
  const cat = catalogueDu(s);
  const ctx = combatConditionCtx(cible, { caster: lanceur, now: s.gameTime, catalogue: cat }, faitsDuLieu(() => ({ ...s, catalogue: cat })));
  const fermee = [{ kind: 'navire', who: 'target' } as const, ...(target.affects ? [target.affects] : [])].find((c) => !evalCondition(c, ctx, cat));
  return fermee ? { motif: 'conditionDeLancement', sort: { id: spell.id }, condition: fermee } : null;
}

/** Le refus de lancer `spell` de `caster` sur `cible`, ou sur la case où `cible` se tient quand il vise un point : sa Condition de
 *  lancement fermée, ou son usage unique déjà dépensé sur elle. LDB 43 l.91, l.115 ; LDB 42 l.86 ; EDOC 13 l.370 */
function refusSelonLaCible(s: JeuAvecCatalogue, caster: Combatant, spell: SortJoue, cible: Combatant): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const { lancement, uneFois } = spell;
  if (lancement && !evalCondition(lancement, combatConditionCtx(cible, { caster, now: s.gameTime, catalogue: cat }, faitsDuLieu(() => s)), cat)) {
    return { motif: 'conditionDeLancement', sort: { id: spell.id }, condition: lancement };
  }
  const subis = uneFois && cible.sortsSubis?.[spell.id];
  return subis && (uneFois === 'parCible' || subis.includes(domaineDuLancement(caster, spell, cat) ?? ''))
    ? { motif: 'sortDejaActif', qui: nomDe(cible), sort: { id: spell.id }, uneFois } : null;
}

/** Celui de lancer `spell` de `caster` sur la case `pt` (`refusSelonLaCible`) : sa Condition y lit le lieu. */
const refusSurLaCase = (s: JeuAvecCatalogue, caster: Combatant, spell: SortJoue, pt: Pt): RaisonDuRefus | null =>
  refusSelonLaCible(s, caster, spell, { ...caster, pos: { ...pt } });

/**
 * Ce qui met la CIBLE hors d'atteinte d'un Sort (portée LDB 47, puis Ligne de Vue LDB 46 l.121 :
 * « vous devez toujours être capable de voir […] votre cible » — binaire, pas de malus de couvert),
 * ou `null`. MESURE UNIQUE : `castSpell` la journalise (héros ET IA) et le CLIC du joueur
 * (`castClickCommit`) la DIT au point du geste. `range` null = portée non chiffrable (« le lanceur »,
 * spécial) → pas de gate. Une option de Surincantation qui étend la Portée admet la cible qu'elle atteint
 * (`porteeAvecSesOptions`).
 */
export function castTargetBlock(get: Get<JeuAvecCatalogue>, caster: Combatant, spell: SpellData, target: Combatant): { reason: 'range' | 'los' | 'cible-invalide'; refus: RaisonDuRefus } | null {
  const s = get();
  const cat = catalogueDu(s);
  if (sortSansVoirSaCible(s, caster, target)) return { reason: 'los', refus: { motif: 'sansLigneDeVue', sort: { id: spell.id } } };
  if (ancreDeLaZdE(spell) === 'target'
    && (!s.battle || !target.pos || isOutOfAction(target, cat) || campOf(target) === 'neutre' || !effectivelyHostile(caster, target))) {
    return { reason: 'cible-invalide', refus: { motif: 'projectileSansCible', sort: { id: spell.id } } };
  }
  if (spellIsOffensive(spell, cat) && (tempsSuspendu(target) || campOf(target) !== campOf(caster)) && (inattaquable(target, cat) || !apercoit(caster, target, cat, 'adversaire'))) {
    return { reason: 'cible-invalide', refus: { motif: 'cibleInattaquable', qui: nomDe(target), sort: { id: spell.id } } };
  }
  if (target.dead && spell.domainId && target.corpsConsacre?.includes(spell.domainId.id)) {
    return { reason: 'cible-invalide', refus: { motif: 'corpsConsacre', qui: nomDe(target), sort: { id: spell.id } } };
  }
  const refuse = refusSelonLaCible(s, caster, spell, target);
  if (refuse) return { reason: 'cible-invalide', refus: refuse };
  if (caster.id !== target.id && estDisparu(s.battle, target.id)) return { reason: 'los', refus: { motif: 'sansLigneDeVue', sort: { id: spell.id } } };
  const horsDeLaCible = refusDeLaCibleNommee(s, caster, spell, target);
  if (horsDeLaCible) return { reason: 'cible-invalide', refus: horsDeLaCible };
  if (!s.battle || !caster.pos || !target.pos || caster.id === target.id) return null;
  if (spell.cibleObjet && !objetsDeMetal(target, spell.cibleObjet, cat).length) return { reason: 'cible-invalide', refus: { motif: 'sansObjetVise', sort: { id: spell.id } } };
  const range = porteeAvecSesOptions(caster, spell, echelleDe(s.scene), cat);
  if (range != null && distanceDeCombat(s.scene, caster, target, cat) > range)
    return { reason: 'range', refus: { motif: 'sortHorsDePortee', sort: { id: spell.id }, portee: range, ...echelleDuFait(s.scene) } };
  if (castTargetSightBlocked(get, caster, target))
    return { reason: 'los', refus: { motif: 'sansLigneDeVue', sort: { id: spell.id } } };
  return null;
}

/** Refus d'un cast (sort introuvable, contrecoup bloquant, hors portée/LdV…) : dit par `refuserGeste` quand le siège
 *  local ou agissant contrôle le lanceur ; le geste refusé d'un lanceur qu'il ne contrôle pas n'est pas dit. */
export function castRefused(get: Get, set: SetFn, actor: Combatant, raison: RaisonDuRefus): void {
  if (controlsCombatant(get(), actor)) refuserGeste(get, set, raison);
}

/** Jet d'attaque (verbe `lancer` du flux `attaque`, `FLOWS.attaque.onRoll`). */
export function lancerLAttaque(get: Get, set: SetFn): void {
  const { battle, pendingAttack: pa } = get();
  if (!battle || !pa) return;
  const attacker = inBattleId(battle, pa.attackerId);
  const target = inBattleId(battle, pa.targetId);
  if (!attacker || !target) return;
  // L'arme du JET est celle de l'APPLICATION (`attackWeaponOf`, #1026) : arme naturelle synthétisée
  // d'une gratuite de créature comprise.
  const weapon = attackWeaponOf(objetDuNarratif(get().campaignNarratif, get().catalogue), get().scene, battle, attacker, target, pa, get().catalogue);
  surprendreParLInvisible(get, attacker, target);
  applyIncomingMeleeAdvantage(get, attacker, target, weapon); // +1 Avantage si cible Sonnée (LDB 16 l.125), avant le jet
  const r = resolveAttack(get, attacker, target, weapon, pa.location ?? undefined, pa.fromCharge, pa.dansLeTas, pa.tirImmobile, pa.withhold, pa.siege, pa.feinte ? feinteDuCoupEnAttente(get()) : undefined, undefined, attaqueGratuite(get(), attacker, pa), pa.emplacement); // LDB 14 l.183 ; LDB 18 l.30 ; AA 07 l.59 ; CRB 021 l.262
  if (!r) {
    if (controlsCombatant(get(), attacker)) refuserGeste(get, set, refusDuJetNul(get, attacker, target, weapon, pa.tirImmobile));
    sortirDeLHote(get, set, { pendingAttack: null }, () => {});
    return;
  }
  // Contexte du jet FIGÉ sur le pending (#1153) : l'OBJET arme réellement tiré, la distance et les
  // lignes de contexte de la défense (`defenseEnv`). Toutes les influences de la ligne résolue (Chance, Relancer, dé choisi,
  // Résilience) re-dérivent AVEC eux, sans repasser par le choix d'arme (`pickAttackWeaponList`),
  // qui reprend la mêlée dès qu'elle est à portée. `weaponUid` n'est JAMAIS réécrit : il porte le
  // choix du JOUEUR, et son absence discrimine l'attaque naturelle (`attackWeaponOf`, #1026).
  const distanceTiles = weapon.type === 'distance' ? distanceDeLAttaque(get(), attacker, target, weapon, get().catalogue) : distanceDeCombat(get().scene, attacker, target, get().catalogue);
  set({ pendingAttack: { ...pa, result: r.res, victimId: r.victim?.id, weapon: r.weapon, distanceTiles, defenseEnv: r.defenseEnv } });
}

/** Le contexte du jet naturel d'Incantation `p` de `lanceur` sur `cible` : sa Difficulté, son modificateur et ses lignes
 *  (`castContextMods` et Vents Tourbillonnants), le Soutien du lancement, que son modificateur compte, et ses sources d'Avantage,
 *  la mer, la magie du lieu et la Résistance à la Magie de `cible` (`MagieDuTest`), et sa résolution en Projectile (`missile`). Une ZdE
 *  non posée n'a ni cible désignée (ni ward individuel ni Résistance) ni Projectile : ses Dégâts se dérivent du même jet à la pose
 *  (`evaluateMissile`). Lu par `lancerLIncantation` et le flux `incantation` (relance, dé saisi, Résilience, +1 DR), et
 *  avant le dé (`jete` faux : les seuls Vents révélés, `ventsAnnonces`) par l'aperçu (`previewCast`) et l'estimation de
 *  l'IA (`buildAiInput`).
 *  LDB 43 l.145 ; LDB 48 l.203, l.690 ; LDB 40 l.40-42 ; LDB 46 l.179-190 ; LDB 47 l.28 ; CRB 024 l.58-63 ; CRB 115 l.174 */
export function jetNaturelDIncantation(
  s: Jeu, p: Pick<PendingCast, 'zone' | 'missile' | 'discreet' | 'vents'>, lanceur: Combatant, cible: Combatant, spell: SpellLike, cat: Catalogue, jete = true,
): { difficulty: Difficulty; extraMod: number; mods: ModLine[]; sea: ReturnType<typeof seaMagicContext>; env: MagieDuTest; missile: boolean; soutien?: SupportDetail; sources: readonly LigneDeSource[] } {
  const sansCible = zoneNonPosee(p);
  const ctx = castContextMods(s, lanceur, cible, spell, { skipWard: sansCible }, cat);
  const vents = ventsAnnonces(ventsDuLancement(s, p), lanceur, spell, jete);
  const soutien = soutienDeLIncantation(s, lanceur, spell, cat);
  const missile = p.missile && !sansCible;
  const discreet = !!p.discreet && castInfoIsPrayer(spell) && !!regle('priere-conviction', cat);
  const resistance = sansCible ? undefined : ligneDeResistance([cible], spell, cat);
  return {
    difficulty: discreetPrayerDifficulty(castInfo(spell).difficulte ?? DIFFICULTE_PAR_DEFAUT, discreet && !missile), sea: seaMagicContext(s), env: { ...magieDuLieu(s), ...(resistance ? { resistance } : {}) }, missile,
    extraMod: ctx.total + (vents?.value ?? 0) + (soutien?.bonus ?? 0), mods: vents ? [...ctx.mods, vents] : ctx.mods,
    ...(soutien ? { soutien } : {}), sources: soutien?.avantage ?? [],
  };
}

/** Le Test de groupe qu'est l'Incantation de `sort` par `lanceur`, seul jeteur, que soutient qui l'assiste
 *  (`assistantsLibres`) ; `null` quand personne ne l'assiste, qu'il ne sait pas incanter ou que le Sort se lance sans Test. ADE3 71 l.11 ; LDB 46 l.24 ;
 *  LDB 12 l.187-198 */
function groupeDeLIncantation(s: Jeu, lanceur: Combatant, sort: SpellLike, cat: Catalogue): ReturnType<typeof candidatsDuTest> {
  const info = castInfo(sort);
  const test = sujetDIncantation(lanceur, info, cat);
  const assistants = !info.sansTest && knowsCastingSkill(lanceur, info.skill, cat) ? assistantsLibres(s, lanceur, test) : [];
  if (!assistants.length) return null;
  return candidatsDuTest({
    membres: [lanceur], impose: lanceur, soutiens: () => assistants, valeurEtrangere: castingValue(lanceur, info, cat),
  }, test, { difficulty: info.difficulte ?? DIFFICULTE_PAR_DEFAUT }, cat);
}

/** Le Soutien de l'Incantation de `sort` par `lanceur` : celui du lancement en attente, sinon celui qui lui serait proposé
 *  (`groupeDeLIncantation`). ADE3 71 l.11 */
function soutienDeLIncantation(s: Jeu, lanceur: Combatant, sort: SpellLike, cat: Catalogue): SupportDetail | undefined {
  const pc = s.pendingCast;
  return pc?.casterId === lanceur.id && pc.spellId === sort.id ? pc.soutien : groupeDeLIncantation(s, lanceur, sort, cat)?.propose.support;
}

/** Le Soutien de qui assiste `lanceur` (`assistantsLibres`) à sa Focalisation de `sort`. ADE3 71 l.11 ; VDM 13 l.493 */
function soutienDeLaFocalisation(s: Jeu, lanceur: Combatant, sort: SpellLike, cat: Catalogue): SupportDetail | undefined {
  const skill = focalisationTestee(lanceur, sort, cat);
  return skill ? soutienDe(lanceur, { skill }, assistantsLibres(s, lanceur, { skill }).map((c) => c.id), cat) : undefined;
}

/** Pose l'issue du Sort en attente qui se lance sans Test, quand sa fenêtre n'a rien à jeter (`FLOWS.incantation.sansJet`) :
 *  celle d'un Projectile en jette la Localisation. ADE II 04 l.459, l.465 */
function lancerSansTest(get: Get, set: SetFn): void {
  const { pendingCast: pc, catalogue } = get();
  const spell = pc && effectiveSpellOf(pc, porteurParId(get(), pc.casterId), catalogue);
  if (spell && !pc.missile && castInfo(spell).sansTest) lancerLIncantation(get, set);
}

/** Test d'Incantation (verbe `lancer` du flux `incantation`, `FLOWS.incantation.onRoll`). */
export function lancerLIncantation(get: Get, set: SetFn): void {
  const { pendingCast: pc } = get();
  if (!pc) return;
  const caster = actorIn(get(), pc.casterId);
  const target = actorIn(get(), pc.targetId);
  const spell = effectiveSpellOf(pc, caster, get().catalogue); // NI ×2 si lecture au grimoire (LDB 47 l.21)
  if (!caster || !target || !spell) return;
  const { difficulty, extraMod, sources, sea, env, missile } = jetNaturelDIncantation(get(), pc, caster, target, spell, get().catalogue);
  const res = missile
    ? resolveMagicMissile(caster, target, spell, battleRng(), extraMod, sea, undefined, env, get().catalogue, sources)
    : resolveCasting(caster, spell, battleRng(), difficulty, extraMod, sea, undefined, env, pc.rituel?.niMods, get().catalogue, sources);
  // Lanceur conduit par le moteur : sa Surincantation se planifie (`aiOvercastPlan`). LDB 47 l.13-17 ; LDB 41 l.21-27 ; LDB 42 l.9-13
  // Lanceur CONDUIT PAR LE MOTEUR (IA, cadence auto) : il n'a pas de modale pour trancher son
  // Incantation Critique — sa politique (`defaultCritChoice`) est son CHOIX, et elle s'ÉCRIT ici
  // (LDB 46 l.28-32 : « vous pouvez aussi choisir »). Un lanceur piloté par un humain n'a aucun défaut.
  const critIA = aiDriven(get(), caster) && incantationCritique(res, spell, get().catalogue)
    ? { critChoice: defaultCritChoice(res, sortInfligeDesDegats(spell)) }
    : {};
  const auto = surincantationDuMoteur(get(), pc, caster, spell, res, critIA.critChoice);
  set({ pendingCast: { ...pc, result: res, ...auto, ...critIA } });
}

/** Renoncer à l'incantation (verbe `annuler` du flux `incantation`, `FLOWS.incantation.onCancel`). */
export function renoncerALIncantation(get: Get, set: SetFn): void {
  const pc = get().pendingCast;
  if (!pc) return;
  // Le jet lancé refuse le geste avant ce point (`FLOWS.incantation.refusDAnnuler`).
  // TERMINAL : ferme data + cascade-hôte par la sortie d'hôte (#4006).
  sortirDeLHote(get, set, { pendingCast: null }, () => {});
}

/** Refus d'incanter `spell`, AVANT toute modale, sinon null — porte UNIQUE de `castSpell` et de
 *  `castZoneSpell` : Sort quand l'Action est due à une Prière (LDB 40 l.74), sort hostile de qui aucune attaque n'est permise (`refusDAttaquer`, CRB 042 l.61), contrecoup bloquant
 *  (« Propos ésotériques », « Vous abusez de ma patience »…, LDB 46/40), Talent de Prière que le lanceur ne possède pas (LDB 10 l.109, l.625), Talent suspendu (CRB 070 l.193), verrou de Péché du
 *  culte lu en DONNÉE (`GodData.sinLocks`, MDG 11 l.148), composant que son Domaine exige (`composant.requis`, CRB 072 l.9),
 *  sauf de qui lit le Sort sur l'objet `supportUid` et d'un PNJ ; le Sort de ce lanceur encore actif, en 4e, comme sa Prière
 *  dans les deux éditions (LDB 46 l.119, LDB 40 l.16-19, VDM 02 l.118, CRB 065 l.17) ; et la Condition de lancement que le
 *  lanceur et le lieu suffisent à juger (`cibleLue`), sauf d'un Sort qu'il inscrit. */
export function refusDIncanter(s: JeuAvecCatalogue, caster: Combatant, spell: SpellData, supportUid: string | undefined): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const priere = castInfoIsPrayer(spell);
  const imposee = priere ? null : refusPriereImposee(caster);
  if (imposee) return imposee;
  const interdite = spellIsOffensive(spell, cat) ? refusDAttaquer(caster, 'all', cat) : null;
  if (interdite) return interdite;
  const blocked = castBlockedBy(caster, priere ? 'priere' : 'langue', cat);
  if (blocked) return { motif: priere ? 'priereBloquee' : 'incantationBloquee', qui: nomDe(caster), par: dataLabel(blocked) };
  if (opsDuSortAuNavire(spell.effects).length && !navireVise(s)) return { motif: 'sansNavire' };
  const talentManquant = prayerTalentMissing(caster, spell, cat);
  if (talentManquant) return { motif: 'talentDePriereManquant', qui: nomDe(caster), talent: talentManquant };
  const suspendu = talentSuspenduDuSort(caster, spell, cat);
  if (suspendu) return { motif: 'talentSuspendu', qui: nomDe(caster), talent: { id: suspendu } };
  const sinLock = prayerSinLock(caster, spell, cat);
  if (!priere && supportUid === undefined && estUnHeros(caster) && !composantLie(caster, spell.id) && !(caster.focus?.spell === spell.id && caster.focus.composant)
    && entreeDe('domains', domaineDuLancement(caster, spell, cat), cat)?.composant?.requis) return { motif: 'composantRequis', qui: nomDe(caster), sort: { id: spell.id } };
  if (sinLock) return { motif: 'talentRetireParLePeche', qui: nomDe(caster), talent: sinLock.family, culte: { id: sinLock.cult }, peche: caster.sinPoints ?? 0, seuil: sinLock.threshold };
  if (caster.items?.some((i) => i.uid === supportUid && i.ebauche)) return null;
  if ((priere || coeurDeLaPartie(cat) !== '5e') && isSpellActive(spell.id, caster.id, acteursEnJeu(s), s.battle?.zones ?? [], cat)) {
    return { motif: 'sortDejaActif', qui: nomDe(caster), sort: { id: spell.id } };
  }
  const surSoi = spell.range?.kind === 'self' || spell.target?.kind === 'self';
  return spell.lancement && (surSoi || !cibleLue(spell.lancement)) ? refusSelonLaCible(s, caster, spell, caster) : null;
}

/** L'objet `uid` de `lanceur` où il lit `spell`, ou ce qui l'en empêche : un parchemin (`lectureDe`, ADE II 04 l.420), ou
 *  l'écrit à achever où il l'inscrit (VDM 12 l.75-79). */
export function supportDuSort(s: JeuAvecCatalogue & Pick<Jeu, 'campaignNarratif' | 'gameTime'>, lanceur: Combatant, spell: SpellData, uid: string): { support: SupportDuSort } | { refus: RaisonDuRefus } {
  const cat = catalogueDu(s);
  const item = lanceur.items?.find((i) => i.uid === uid && !i.destroyed);
  if (!item) return { refus: { motif: 'supportSansCeSort', qui: nomDe(lanceur), sort: { id: spell.id } } };
  if (item.ebauche && item.spec === spell.id) {
    const refus = refusDInventaire(s) ?? refusDeLier(lanceur, spell.id, cat);
    return refus ? { refus } : { support: { uid, grimoire: canCastFromGrimoire(lanceur, spell, cat), inscription: true } };
  }
  const lue = lectureDe(lanceur, item, spell.id, s.gameTime, objetDuNarratif(s.campaignNarratif, cat), cat);
  return 'refus' in lue ? lue : { support: lue.lecture };
}

/** Le refus de lire `spell` sur l'objet `uid` (`supportDuSort`), ou sans objet au grimoire (`refusDeLireAuGrimoire`) ;
 *  `null` s'il se lance. */
export function refusDuSupport(s: JeuAvecCatalogue, lanceur: Combatant, spell: SpellData, uid: string | undefined): RaisonDuRefus | null {
  if (uid === undefined) return refusDeLireAuGrimoire(lanceur, spell, !!s.battle, catalogueDu(s));
  const lu = supportDuSort(s, lanceur, spell, uid);
  return 'refus' in lu ? lu.refus : null;
}

/** L'objet où `lanceur` lit `spell`, tel que le pose un lancement que `refusDuSupport` a admis : l'objet `uid`, ou le
 *  grimoire d'un Sort qu'il n'a pas mémorisé (LDB 47 l.21). */
function poseDuSupport(s: JeuAvecCatalogue, lanceur: Combatant, spell: SpellData, uid: string | undefined): Pick<PendingCast, 'support'> {
  if (uid === undefined) {
    const grimoire = canCastFromGrimoire(lanceur, spell, catalogueDu(s)) ? carriedGrimoire(lanceur) : undefined;
    return grimoire ? { support: { uid: grimoire.uid, grimoire: true } } : {};
  }
  const lu = supportDuSort(s, lanceur, spell, uid);
  return 'support' in lu ? lu : {};
}

/** Le sort élu de l'action d'incantation de `active` (`selectedSpellId`, `selectedSupportUid`), tel que son lancement le joue. */
export function sortElu(s: JeuAvecCatalogue, active: Combatant): SortJoue | undefined {
  const cat = catalogueDu(s);
  const spell = s.battle?.selectedSpellId ? entreeDe('spells', s.battle.selectedSpellId, cat) : undefined;
  return spell && sortAuSupport(s, active, spell, s.battle?.selectedSupportUid);
}

/** Refus de lancer `spell` de `lanceur` sur `cible` : `refusDIncanter`, puis l'objet où il le lit (`refusDuSupport`), puis la cible hors d'atteinte (`castTargetBlock`) — ou `null`. Verdict UNIQUE de `castSpell` et de l'incantation hors combat (`refusDIncantation`, `combatSlice.ts`). */
export function refusDuLancer(s: JeuAvecCatalogue, lanceur: Combatant, cible: Combatant, spell: SpellData, supportUid?: string): RaisonDuRefus | null {
  return refusDIncanter(s, lanceur, spell, supportUid)
    ?? refusDuSupport(s, lanceur, spell, supportUid)
    ?? castTargetBlock(() => s, lanceur, sortAuSupport(s, lanceur, spell, supportUid), cible)?.refus
    ?? null;
}

/** Le Sort `spell` tel que `lanceur` le joue sur l'objet `uid` (`effectiveSpellOf`). */
const sortAuSupport = (s: JeuAvecCatalogue, lanceur: Combatant, spell: SpellData, uid: string | undefined): SortJoue =>
  effectiveSpellOf({ spellId: spell.id, ...poseDuSupport(s, lanceur, spell, uid) }, lanceur, catalogueDu(s)) ?? spell;

/** Ouvre la modale d'incantation (jet différé, façon attaque) : pose `pendingCast` sans lancer. */
export function castSpell(
  get: Get,
  set: SetFn,
  caster: Combatant,
  target: Combatant,
  spellId: string,
  supportUid?: string,
  rituel?: RituelEnCours,
) {
  const spell = resolveSpell(spellId, get().catalogue);
  if (!spell) {
    castRefused(get, set, caster, { motif: 'sortAbsent', id: spellId });
    return;
  }
  const refus = refusDuLancer(get(), caster, target, spell, supportUid);
  if (refus) {
    castRefused(get, set, caster, refus);
    return;
  }
  set({
    pendingCast: {
      casterId: caster.id, targetId: target.id, spellId: spell.id, missile: toucheParLIncantation(sortAuSupport(get(), caster, spell, supportUid)),
      result: null, ...poseDuSupport(get(), caster, spell, supportUid), ...(rituel ? { rituel } : {}),
    },
  });
  lancerSansTest(get, set);
  openCastCascade(get, set, caster); // « Une situation = une modale » : hôte la situation d'incantation dans la cascade
  // Lanceur PILOTÉ PAR L'IA : le MOTEUR roule l'incantation (plus de « Lancer » joueur — on ne lance pas
  // le dé d'un combattant automate) ; son « Valider » cède ensuite la main au Contre-sort comme pour tout lanceur.
  // Lanceur dont l'étape est tenue (ennemi `groupOwner`, héros en Auto-combat) : sans fenêtre, la modale
  // pré-roulée sert de RÉVÉLATION (résultat + « Appliquer », sans « Lancer ») ; non tenue, `jouerLHoteDOffice` (#3892).
  if (aiDriven(get(), caster) && get().battle) get().jetLancer('incantation');
}

/**
 * Le Sort FIGÉ de `pc` est-il encore dissipable ? GARDE UNIQUE du Contre-sort (`LDB 46 l.156`), lue
 * par l'aiguilleur ET par le jet inline — plus deux gardes divergentes.
 *  - `isDispellableSpell` : `LDB 46 l.156` (« Si un Sort vous cible ») ;
 *  - effet d'Incantation Critique EFFECTIVEMENT CHOISI (`pc.critChoice` ÉCRIT — aucun défaut lu ici,
 *    `LDB 46 l.28` : sans choix, l'effet retenu est le lancer sur les Imparfaites Mineures, pas un des
 *    trois) = Force inéluctable → indissipable, sur un DR suffisant (`LDB 46 l.32`, `pc.result.cast`) ou au
 *    choix seul (`VDM 02 l.56` ; `CRB 070 l.17`).
 *    « Puissance totale » (`LDB 46 l.31`, `VDM 02 l.55`) reste dissipable, et l'ABOUTISSEMENT du Sort
 *    n'est PAS une condition : `l.156` fait de l'incantation l'objet du Test opposé et rend sa
 *    réussite POSTÉRIEURE.
 */
export function isDispellableCast(pc: PendingCast, spell: SpellLike, cat: Catalogue): boolean {
  // Un refus d'incanter n'a pas de Test d'Incantation à opposer. LDB 46 l.156
  if (!pc.result || pc.result.dispelled || (pc.result.target <= 0 && !pc.result.sansTest)) return false;
  if (!isDispellableSpell(spell)) return false;
  const ineluctable = pc.critChoice === 'ineluctable'
    && (!politiqueDIncantation('forceIneluctableExigeLeNi', cat) || pc.result.cast);
  return !ineluctable;
}

/** Les candidats au Contre-sort de l'incantation figée de `pc`, vide quand aucun n'est dû : en combat, le jet posé, le
 *  moment du Contre-sort à venir (`counterspellRouted` absent), le Sort dissipable (`isDispellableCast`) et au moins un
 *  candidat (`counterspellCandidates`, ancré au lanceur tant que la ZdE n'est pas posée), que l'effet d'une Incantation
 *  Critique soit choisi ou non. Lu par la cession de l'hôte (`jetValider('incantation')`, que la clôture
 *  `choixCritiqueDu` tient fermée jusqu'au choix, LDB 46 l.28-32), le masquage du jet figé (`JET_FIGE.incantation`) et
 *  l'issue de la fenêtre (`fenetreDIncantation`). LDB 46 l.156 ; fiche `user-doctrine-declaration-avant-jets` */
export function contreSortAttendu(s: JeuAvecCatalogue, pc: PendingCast): Combatant[] {
  const { battle, scene } = s;
  const cat = catalogueDu(s);
  if (!pc.result || pc.counterspellRouted || !battle) return [];
  const caster = inBattleId(battle, pc.casterId);
  const target = inBattleId(battle, pc.targetId);
  const spell = effectiveSpellOf(pc, caster, cat);
  if (!caster || !target || !spell) return [];
  if (!isDispellableCast(pc, spell, cat)) return [];
  return counterspellCandidates(battle, scene, caster, zoneNonPosee(pc) ? caster : target, cat);
}

/** Le Test de Contre-sort de chaque contre-lanceur : Langue (Magick) sur sa Caractéristique d'incantation. LDB 46 l.156 ;
 *  ADE II 2 l.771 */
const voieDuContreSort = (cat: Catalogue) => (c: Combatant): SujetContextualise => ({ ...sujetDIncantation(c, incantationArcane(), cat), contexte: 'dissipation' });

/** Qui peut jeter le Test de Contre-sort ou de dissipation : la définition de l'incantation. LDB 46 l.156, l.160 ;
 *  https://github.com/MyEdO/game/issues/6586#issuecomment-7600244717 */
const tenteLeContreSort = (cat: Catalogue) => (c: Combatant): boolean => knowsCastingSkill(c, incantationArcane().skill, cat);

/** Ce que la valeur du Contre-sort de `c` fond hors du Test (`castingValue`) : ses contrecoups et son Avantage. LDB 46 l.125 */
const lignesDuContreSort = (cat: Catalogue) => (c: Combatant): ModLine[] =>
  [castPenaltyLine(c, 'langue', undefined, cat), advantageModLine(c, cat)].filter((l): l is ModLine => l !== null);

/** Le contre-lanceur qui contre seul parmi `membres`, qu'aucun siège ne tient : le proposé de la porte du Test de groupe.
 *  LDB 12 l.189 */
function contreLanceurDOffice(membres: readonly Combatant[], cat: Catalogue): Combatant | undefined {
  const lignes = lignesDuContreSort(cat);
  return testeurDOffice({
    membres,
    extraMod: (c) => lignes(c).reduce((n, l) => n + l.value, 0),
    tenter: tenteLeContreSort(cat),
  }, voieDuContreSort(cat), 'sansSiege', cat)?.actor;
}

/** Le jet du Contre-sort uni que composent les `participants` parmi `membres` et `aides`, qui ne jettent pas
 *  (`composerLeJet`), ou son refus : aidants du même Domaine non hostiles (`soutenuPartners`) ou qui assistent le jeteur
 *  (`assiste`), sans l'adjacence de LDB 12 l.196, arbitrage [entériné 2026-08-04] #1042 ;
 *  un membre que ses statuts empêchent de se défendre par Langue (Magick) (`cannotDefend`) ne le jette pas.
 *  `surLeDR` : les lignes au DR de chaque jeteur ; aucune n'entre dans un refus. LDB 12 l.187-198 ; LDB 46 l.162 ;
 *  LDB 16 l.125 ; ADE3 71 l.11 */
function contreSortUni(membres: readonly Combatant[], participants: readonly string[], cat: Catalogue, aides: readonly Combatant[] = [], surLeDR?: LigneDuGroupe['surLeDR']): JetDuGroupe | { refus: RaisonDuRefus } {
  const tous = [...membres, ...aides];
  const porte = candidatsDuTest({
    membres,
    soutiens: () => tous,
    eligible: (aidant, jeteur, sujet) => assiste(jeteur, aidant, sujet) || soutenuPartners(jeteur, [aidant], cat).length > 0,
    tenter: (c) => tenteLeContreSort(cat)(c) && !cannotDefend(c, cat, incantationArcane().skill),
    dansLaValeur: lignesDuContreSort(cat),
  }, voieDuContreSort(cat), { difficulty: DIFFICULTE_DU_CONTRE_SORT, ...(surLeDR ? { surLeDR } : {}) }, cat);
  if (!porte) return { refus: { motif: 'sansJeteur' } };
  return composerLeJet(porte.candidats, participants, (id) => tous.find((c) => c.id === id));
}

/** Ceux d'`aides` que le jet des `participants` admet, chacun après les précédents (`composerLeJet`). LDB 12 l.198 */
const aidesAdmises = (participants: readonly string[], aides: readonly string[], composer: (ids: readonly string[]) => JetDuGroupe | { refus: RaisonDuRefus }): string[] =>
  aides.reduce<string[]>((admis, id) => ('refus' in composer([...participants, ...admis, id]) ? admis : [...admis, id]), []);

/** Ceux dont l'aura assiste `meneur` sur `sujet` (`assiste`) et qui ont encore, en combat, une Action à donner.
 *  ADE3 71 l.11 ; LDB 13 l.23 */
const assistantsLibres = (s: Jeu, meneur: Combatant, sujet: SujetDuJet): Combatant[] =>
  soutiensPossibles(s, meneur, sujet, []).filter((c) => assiste(meneur, c, sujet) && (!s.battle || aUneActionADonner(s.battle, c)));

/** Combattants des candidats au Contre-sort `candidats` (ids → acteurs vivants de l'état). PUR. */
export function counterspellActors(s: Jeu, candidats: readonly { id: string }[]): Combatant[] {
  return candidats.map((p) => porteurParId(s, p.id)).filter((c): c is Combatant => !!c);
}

/** Pourquoi le candidat `id` ne peut pas S'UNIR au Test Soutenu, `null` s'il le peut : aucun autre des `candidats` ne
 *  partage son Domaine sans lui être hostile (`soutenuPartners`, LDB 46 l.162), ou les candidats déjà unis et lui ne
 *  composent pas le jet (`composerLeJet`, LDB 12 l.189, l.195-198). Lu par l'étape de déclaration du Contre-sort
 *  (`pousserLaSuiteDuContreSort`), dont l'option `soutenu` porte ce refus. */
export function refusDeSUnir(s: Jeu & Partial<CatalogueDeLaPartie>, candidats: readonly DeclarationDeContreSort[], id: string): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const actors = counterspellActors(s, candidats);
  const me = actors.find((c) => c.id === id);
  if (me && !soutenuPartners(me, actors, cat).length) return { motif: 'sansPartenaire' };
  const unis = new Set([...candidats.filter((p) => p.choix === 'soutenu').map((p) => p.id), id]);
  const jet = contreSortUni(actors.filter((c) => unis.has(c.id)), [...unis], cat);
  return 'refus' in jet ? jet.refus : null;
}

/**
 * Bascule l'étape `jet:'incantation'` COURANTE en étape de GROUPE (`groupOwner` → owner de modale '*') dès
 * qu'un participant JOUÉ de la fenêtre d'incantation n'est pas le lanceur : la fenêtre porte alors les
 * jets de PLUSIEURS sièges (opposition de cible, Contre-sort), et l'arbitre `cascade` doit l'ouvrir à
 * tous — chacun n'influence que SA rangée (gating par rangée + `intentAllowedFor` par participant).
 * SOURCE UNIQUE des deux ouvertures multi de la situation de cast. NB : lanceur ENNEMI en combat → l'étape naît
 * déjà `groupOwner` (`openCastCascade`), cet appel est alors inerte.
 *
 * La bascule REMINTE l'étape au lieu de la muter : `hostStep` est le seul mint qui expose `groupOwner`
 * (#1262 B6), et il revérifie au passage que `pendingCast` — la donnée que la fenêtre partagée rend —
 * est toujours posé. Une étape hôte ne porte que sa déclaration : la situation vit dans `pendingCast`,
 * il n'y a donc rien à reprendre de plus que les champs redonnés ici.
 */
export function shareCastStep(get: Get, set: SetFn, playedIds: string[], casterId: string): void {
  const cascade = get().pendingCascade;
  if (!cascade) return;
  const cur = cascade.participants[cascade.cursor];
  if (cur?.jet !== 'incantation' || cur.groupOwner) return;
  if (!playedIds.some((id) => id !== casterId)) return;
  const step = hostStep(get, {
    id: cur.id, kind: cur.kind, actorId: cur.actorId ?? casterId, jet: 'incantation', groupOwner: true,
    ...(cur.label ? { label: cur.label } : {}),
    ...(cur.icon ? { icon: cur.icon } : {}),
    ...(cur.stake ? { stake: cur.stake } : {}),
    ...(cur.meta ? { meta: cur.meta } : {}),
  });
  if (!step) return;
  set({ pendingCascade: { ...cascade, participants: cascade.participants.map((s, i) => (i === cascade.cursor ? step : s)) } });
}

/** Ouvre le multijet d'OPPOSITION d'un Sort `spec.opposed` (Fauche-démon → FM, Parole de Tzeentch →
 *  Int) : chaque cible (vivante, qui peut lancer ce Test : `peutLancerLeTest`, LDB 12 l.160) dont la garde
 *  `opposed.garde` est vraie oppose son Test à l'incantation FIGÉE, DANS
 *  la modale de cast ; les autres subissent le Sort sans s'opposer (#6035).
 *  Cible dont un siège tient le jet (`jetSurfaced`) = rangée INTERACTIVE ; toute autre = rangée TÉMOIN
 *  (jet auto-roulé ici). MÊME table de vérité que le gate d'affichage de la rangée
 *  (`influencesLocally`) : une rangée marquée interactive que personne ne peut jouer ne
 *  serait NI cliquable NI auto-roulée, et `jetValider('opposition')` refuserait d'avancer. Renvoie false (→ le
 *  Sort s'applique normalement) si le Sort n'oppose pas ou s'il n'y a aucune cible. GARDE `pendingCast`. */
export function openCastOpposition(get: Get, set: SetFn, pc: PendingCast, targets: Combatant[]): boolean {
  const caster = actorIn(get(), pc.casterId);
  const spell = effectiveSpellOf(pc, caster, get().catalogue);
  const opposed = spell?.opposed;
  if (!spell || !opposed) return false;
  const test = testDOppositionDeSort(spell.id, opposed);
  const participants = targets
    .filter((t) => !isOutOfAction(t, get().catalogue) && peutLancerLeTest(t, test))
    .filter((t) => !opposed.garde || evalCondition(opposed.garde, combatConditionCtx(t, { caster, now: get().gameTime }, faitsDuLieu(get))))
    .map((t) => ({ id: t.id, interactive: jetSurfaced(get(), t), ligne: rollLine({ actor: t, test: { ...test, menace: 'magie' }, difficulty: 'intermediaire' }, get().catalogue), result: null }));
  if (!participants.length) return false;
  // `menace: 'magie'` : le Test opposé « résiste au Sort » → Résistance (Menace : Magie) offerte (LDB 10).
  set({ pendingCastOpposition: { participants, test, menace: 'magie' } });
  // Une rangée d'opposition INTERACTIVE tenue par un autre acteur joué que le lanceur → l'étape `cast`
  // devient de GROUPE (calque `disengage`/`forceDoor`) : sans cela l'owner de l'étape reste le lanceur,
  // la cible ne voit JAMAIS la fenêtre où se tient son Test et le sort s'appliquerait sans opposition.
  shareCastStep(get, set, participants.filter((p) => p.interactive).map((p) => p.id), pc.casterId);
  // Cibles IA (témoin) : jet auto-roulé immédiatement (révélé dans la modale, jamais caché).
  for (const p of participants) if (!p.interactive) get().jetLancer('opposition', p.id);
  return true;
}

/** Le Test que la cible oppose au Sort (`SpellData.opposed`) : la Compétence déclarée, sinon la Caractéristique. */
function testDOppositionDeSort(spellId: string, opposed: NonNullable<SpellData['opposed']>): TestDesigne {
  return opposed.skill ? { skill: opposed.skill } : { characteristic: garanti(opposed.characteristic, spellId, 'opposition de sort') };
}

/** Cibles SUPPLÉMENTAIRES d'une incantation figée (Surincantation, LDB 47 l.28-31), tenues dans leur capacité par leurs
 *  poseurs (`capaciteDeCibles`). SOURCE UNIQUE de l'application et de l'étape d'opposition. */
export function castExtraTargets(get: Get, pc: PendingCast): Combatant[] {
  return (pc.extraTargetIds ?? [])
    .map((id) => actorIn(get(), id))
    .filter((x): x is Combatant => !!x);
}

/** Étape « Test opposé de la/des cible(s) » d'une incantation figée (`SpellSpec.opposed`) : ouvre le
 *  multijet DANS la modale de cast et renvoie true quand l'application doit être DIFFÉRÉE (GARDE
 *  `pendingCast`). Une ZdE non posée n'y entre pas : sa pose passe d'abord (`jetValider('incantation')`). */
export function openCastOppositionStep(get: Get, set: SetFn): boolean {
  const pc = get().pendingCast;
  if (!pc?.result || !castAfterCrit(pc.result, pc.critChoice) || pc.opposedOutcome || !get().battle) return false;
  // IDEMPOTENT : une fenêtre d'opposition ouverte est CELLE de cette incantation — `pendingCast` suffit
  // comme clé d'identité (producteur UNIQUE `openCastOpposition`, terminal UNIQUE `jetValider('opposition')`,
  // qui écrit `opposedOutcome` sur ce même `pendingCast` et interdit tout second passage par la garde
  // ci-dessus). Sans ceci, tout ré-appel (2ᵉ « Appliquer », intent réseau, beat d'auto-cadence) la
  // RECONSTRUISAIT participants NEUFS : les Tests déjà opposés étaient perdus. Ici : rien n'est touché,
  // et l'application reste DIFFÉRÉE (la fenêtre due est toujours là).
  if (get().pendingCastOpposition) return true;
  if (zoneNonPosee(pc)) return false;
  const caster = actorIn(get(), pc.casterId);
  const target = actorIn(get(), pc.targetId);
  const spell = effectiveSpellOf(pc, caster, get().catalogue);
  if (!caster || !target || !spell) return false;
  return openCastOpposition(get, set, pc, [target, ...castExtraTargets(get, pc)]);
}

/** La portée en cases d'un Sort que son champ Portée ne chiffre pas : celle de son Souffle ; `null` sinon. LDB 47 l.509 ;
 *  CRB 070 l.443 */
const porteePropreDuSort = (caster: Combatant, spell: SortJoue, echelle: Echelle, cat: Catalogue): number | null =>
  spell.breathAttack?.portee !== undefined ? porteeEnCases(valeurSansTirage(spell.breathAttack.portee, caster, cat), echelle) : null;

/** La portée en cases du Sort tel qu'il se joue, `null` non chiffrée. */
const porteeDuSort = (caster: Combatant, spell: SortJoue, echelle: Echelle, cat: Catalogue): number | null =>
  porteePropreDuSort(caster, spell, echelle, cat) ?? spellRangeTiles(spell, caster, echelle, cat);

/** Les options de Surincantation ouvertes à `caster` qui changent la Portée de `spell`. LDB 47 l.17 ; CRB 072 l.150 */
const optionsDePortee = (caster: Combatant, spell: SortJoue, cat: Catalogue): OptionDuLancement[] =>
  optionsDuLancement(caster, spell, cat).filter((g) => g.ouvert).flatMap((g) => g.options).filter((o) => o.sort?.range);

/** La plus grande portée en cases que le Sort ou une de ses options (`optionsDePortee`) atteint ; `null` non chiffrée. */
function porteeAvecSesOptions(caster: Combatant, spell: SortJoue, echelle: Echelle, cat: Catalogue): number | null {
  const portees = [spell, ...optionsDePortee(caster, spell, cat).map((o) => choixDuLanceur(spell, {}, [o]))].map((s) => porteeDuSort(caster, s, echelle, cat));
  return portees.some((p) => p === null) ? null : Math.max(...portees.map(Number));
}

/** Rayon INITIAL d'un sort de ZONE en mètres, depuis la cible STRUCTURÉE (`target.area`, source unique —
 *  le rayon de ZdE y est plié). `null` = pas un sort de ZdE chiffrable. */
export function zoneRadiusMeters(spell: SpellData, caster: Combatant, cat: Catalogue = catalogueDuProcessus()): number | null {
  const d = zdeDiameterMeters(spell.target, caster, cat);
  return d == null ? null : d / 2;
}

/** Aucun pas de Surincantation : la forme initiale d'une ZdE. */
const SANS_PALIER = { zone: 0, range: 0 } as const;

/** La forme de la ZdE du lancement `pc`, après ses pas de Surincantation, à l'échelle de la scène (#1507) : dérivée du
 *  lancement, jamais cachée sur lui. LDB 47 l.15 */
export function formeDuLancer(
  s: Pick<Jeu, 'scene'>, pc: Pick<PendingCast, 'overcast'>, spell: Pick<SpellData, 'target' | 'range' | 'family' | 'effects'>, caster: Combatant, cat: Catalogue = catalogueDuProcessus(),
): FormeDeZdE | null {
  return formeDeLaZdE(spell, caster, { zone: pc.overcast?.zone ?? 0, range: pc.overcast?.range ?? 0, option: pc.overcast?.option ?? 0 }, echelleDe(s.scene), cat);
}

/** Ouvre le jet et le gabarit d'une ZdE centrée sur un point ou le lanceur. Les occupants
 *  sont recensés à la pose, après la Surincantation. LDB 47 l.15, l.28. */
export function castZoneSpell(get: Get, set: SetFn, caster: Combatant, label: string, supportUid?: string): boolean {
  const spell = resolveSpell(label, get().catalogue);
  if (!spell || ancreDeLaZdE(spell) === 'target') return false;
  if (!formeDeLaZdE(spell, caster, SANS_PALIER, echelleDe(get().scene), get().catalogue)) return false;
  const refus = refusDIncanter(get(), caster, spell, supportUid) ?? refusDuSupport(get(), caster, spell, supportUid);
  if (refus) {
    castRefused(get, set, caster, refus);
    return true; // c'était bien une zone — l'entrée est consommée (refus signalé)
  }
  set({
    pendingCast: {
      casterId: caster.id, targetId: caster.id, spellId: spell.id, missile: toucheParLIncantation(spell),
      result: null, ...poseDuSupport(get(), caster, spell, supportUid),
      zone: { center: null },
    },
  });
  lancerSansTest(get, set);
  openCastCascade(get, set, caster); // hôte la situation d'incantation (jet → pose de zone → effets) dans la cascade
  return true;
}

/** L'étape-hôte d'incantation de `caster`, d'id `id` : celle qu'ouvre `openCastCascade` et celle qui reprend le jet
 *  figé derrière le Contre-sort (`jetValider('incantation')`). Lanceur ENNEMI en combat → `groupOwner:true` (l'arbitre
 *  `cascade` met l'owner à '*' : moment partagé en coop) ; sinon owner dérivé de `actorId` (le lanceur). */
export function hoteDIncantation(get: Get, caster: Combatant, id: string): HostSpec {
  return { id, kind: 'incantation', jet: 'incantation', actorId: caster.id, ...(campOf(caster) === 'hostile' && get().battle ? { groupOwner: true } : {}) };
}

/** « Une situation = une modale » (pattern wrapper-fold) : OUVRE une cascade `combat` à UNE étape
 *  `jet:'incantation'` (`hoteDIncantation`) qui HÔTE la situation d'incantation (jet → Contre-sort → opposition de cible →
 *  Surincantation/pose de zone → Critique → effets). `pendingCast` reste le porteur de données ; ses
 *  résolveurs (`jetValider('incantation')`/`jetAnnuler('incantation')`/`castCommitZone`/`jetValider('opposition')`)
 *  ferment LES DEUX au point terminal. Le Contre-sort dû fait céder la main à l'hôte (`jetValider('incantation')`) :
 *  ses étapes, puis un second hôte au jet figé. Hôte aussi l'incantation HORS
 *  COMBAT (couture D) : la fenêtre lit les acteurs en jeu (`actorIn`), l'owner = le lanceur — héros, ou PNJ de scène
 *  hébergé (`pnjsHeberges`) qu'aucun humain ne tient, dont l'étape se joue d'office (`jouerLHoteDOffice`) —, et les
 *  résolveurs de cast ferment le pending directement (jamais la sortie du bilan → pas de reprise IA). L'hôte porte
 *  les candidats du Test, et le lancement son Soutien proposé (`groupeDeLIncantation`).
 *
 *  RENVOIE si la fenêtre s'est ouverte : le mint refuse l'étape sans `pendingCast`, et l'appelant reste
 *  maître de la dégradation (il vient de poser le pending, il sait quoi en faire). */
export function openCastCascade(get: Get, set: SetFn, caster: Combatant): boolean {
  const { pendingCast: pc, catalogue } = get();
  const sort = pc && !pc.result ? effectiveSpellOf(pc, caster, catalogue) : undefined;
  const groupe = sort ? groupeDeLIncantation(get(), caster, sort, catalogue) : null;
  if (pc && groupe) set({ pendingCast: { ...pc, soutien: groupe.propose.support } });
  const step = hostStep(get, { ...hoteDIncantation(get, caster, idDansLaSequence(get, `incantation-${caster.id}`, 'combat')), ...(groupe ? { candidats: groupe.candidats } : {}) });
  if (!step) return false;
  const sequence = { title: tr(pc?.rituel ? 'step.rituel' : 'step.incantation'), icon: 'action/incanter', purpose: 'combat' } as const;
  // Les Vents d'un lanceur que nul siège ne tient se tirent sur place : son hôte ouvre au curseur.
  const vents = etapeDesVents(get, caster);
  if (vents) openSequence(get, set, { ...sequence, steps: [vents] });
  openSequence(get, set, { ...sequence, steps: [step] });
  return true;
}

/** L'étape où l'Incantation en attente de `lanceur` tire la force des Vents avant son Test : près d'un objet qui les attire
 *  (`exposeAuxVents`), sauf Vents déjà tirés au combat, Prière ou Sort sans Test. ADE II 04 l.181 ; LDB 46 l.183-190 */
function etapeDesVents(get: Get, lanceur: Combatant): BuiltCascadeStep | undefined {
  const { battle, pendingCast: pc, catalogue } = get();
  const spell = pc && effectiveSpellOf(pc, lanceur, catalogue);
  if (!spell || battle?.windsOfMagic || castInfoIsPrayer(spell) || castInfo(spell).sansTest || !exposeAuxVents(get(), lanceur, catalogue)) return undefined;
  return tableStep({
    id: idDansLaSequence(get, `vents-${lanceur.id}`, 'combat'), kind: 'ventsDuLancement', actorId: lanceur.id, icon: 'magie/puissance',
    label: tr('step.ventsDuLancement'), table: { tableId: documentDesVents(catalogue).id },
    stake: combatStakeRef('vents-tourbillonnants-table', undefined, catalogue),
  });
}

/** `forme` : celle de la ZdE, `null` quand le lancement n'en chiffre aucune (lanceur hors du plateau, Cible non chiffrable). */
export type PlacingZone = { source: ZoneEnPose['source']; sort?: SortJoue; label: string; casterId: string; forme: FormeDeZdE | null; rangeTiles: number | null };
/** Gabarit de la zone EN POSE, celui qui suit le curseur : projection de `zoneEnPose`
 *  (`targetingHolder.ts`), qui en choisit la source (sort ou miracle à ZdE, pilonnage indirect).
 *  Ici se projettent libellé, ancre (`casterId`) et portée. Tout consommateur de `ZoneEnPose['source']`
 *  est TOTAL (`switch` fermé par `satisfies never`, ou table `satisfies Record<…['source'], …>`) :
 *  une source neuve fait nommer par le compilateur chaque site à compléter. Souffle et
 *  Vomissement n'en sont pas : LDB 85, `resolveManeuver`. */
export function placingZoneOf(s: Pick<Jeu, 'pendingCast' | 'pendingSiegeAim' | 'battle' | 'scene'>, cat: Catalogue = catalogueDuProcessus()): PlacingZone | null {
  const zp = zoneEnPose(s);
  switch (zp?.source) {
    case 'incantation': {
      const pc = zp.cast;
      const caster = inBattleId(s.battle, pc.casterId);
      const spell = effectiveSpellOf(pc, caster, cat);
      const forme = spell && caster ? formeDuLancer(s, pc, spell, caster, cat) : null;
      return {
        source: 'incantation', ...(spell ? { sort: spell } : {}), label: spell?.label ?? pc.spellId, casterId: pc.casterId, forme,
        rangeTiles: spell && caster ? porteeDeLaVisee(forme, spell, caster, pc.overcast?.range ?? 0, echelleDe(s.scene), cat) : null,
      };
    }
    // Pilonnage INDIRECT (AA 10 l.169/171) : l'ancre est le servant (`casterId`).
    case 'siege': return { source: 'siege', label: 'Pilonnage', casterId: zp.aim.gunnerId, forme: { kind: 'disque', rayon: zp.aim.radius }, rangeTiles: zp.aim.rangeTiles };
    case undefined: return null;
    default: return zp satisfies never;
  }
}

/** La case `pt` est-elle une POSE valide pour la zone en cours ? Portée depuis l'ancre + Ligne
 *  de Vue vers le point (LDB 46 l.121), et la case que le sort admet (`refusSurLaCase`) — partagé par le gabarit (couleur) et
 *  le clic. */
export function placedZoneValidAt(get: Get<JeuAvecCatalogue>, pz: Pick<PlacingZone, 'casterId' | 'rangeTiles' | 'sort'>, pt: Pt): boolean {
  const caster = inBattleId(get().battle, pz.casterId);
  if (!caster?.pos) return false;
  if (pz.rangeTiles != null && distanceEntre(echelleDe(get().scene), caster.pos, pt) > pz.rangeTiles) return false;
  if (pz.sort && refusSurLaCase(get(), caster, pz.sort, pt)) return false;
  return !castSightBlocked(get, caster, pt);
}

/** Le gabarit de zone sous le curseur `hover` : la zone EN POSE (`placingZoneOf`), sinon l'aperçu à la forme initiale
 *  du sort de ZdE que le héros actif a sélectionné sans modale ouverte ; ses cases (`casesDeLaZdE`, depuis le lanceur)
 *  et la validité de la pose (`placedZoneValidAt`, la règle du clic). `null` sans gabarit, ou sans lanceur posé sur le
 *  plateau. */
export function zoneSousLeCurseur(get: Get<JeuAvecCatalogue>, hover: Pt): { cases: PartDeZone[]; valide: boolean } | null {
  const s = get();
  const { battle } = s;
  if (!battle) return null;
  const cat = catalogueDu(s);
  const pz = placingZoneOf(s, cat);
  if (pz) {
    const origine = inBattleId(battle, pz.casterId)?.pos;
    return origine && pz.forme ? { cases: casesDeLaZdE(pz.forme, origine, hover, hover.z, echelleDe(s.scene)), valide: placedZoneValidAt(get, pz, hover) } : null;
  }
  const active = s.mode === 'battle' ? activeCombatant(battle) : undefined;
  if (battle.action !== 'incantation' || !battle.selectedSpellId || !active || aiDriven(s, active) || s.pendingCast || !active.pos) return null;
  const spell = resolveSpell(battle.selectedSpellId, cat);
  if (!spell || ancreDeLaZdE(spell) !== 'point') return null;
  const echelle = echelleDe(s.scene);
  const forme = formeDeLaZdE(spell, active, SANS_PALIER, echelle, cat);
  if (!forme) return null;
  return {
    cases: casesDeLaZdE(forme, active.pos, hover, hover.z, echelle),
    valide: placedZoneValidAt(get, { casterId: active.id, sort: spell, rangeTiles: porteeDeLaVisee(forme, spell, active, 0, echelle, cat) }, hover),
  };
}

/** Dépose la zone en cours sur `pt` — dispatch par source (chaque consommateur garde ses gates). */
export function commitPlacedZone(get: Get, set: SetFn, pt: Pt): void {
  const pz = placingZoneOf(get(), get().catalogue);
  if (!pz) return;
  switch (pz.source) {
    case 'incantation': cloreLesJets(FLOWS.incantation, get, set, () => castCommitZone(get, set, pt)); return;
    case 'siege': get().poserLePointDImpact(pt); return; // pilonnage indirect → ouvre la modale de tir sur la case
    default: pz.source satisfies never;
  }
}

/** POSE de la zone d'un SORT (après le jet et la Surincantation) : gates portée (LDB 47) + Ligne
 *  de Vue vers le point (LDB 46 l.121) et de la case (`refusSurLaCase`), puis applique le MÊME jet à tous les combattants du
 *  rayon FINAL (`resoudreLeSortDeZone`), zone vide comprise. */
export function castCommitZone(get: Get, set: SetFn, pt: Pt): void {
  const pc = get().pendingCast;
  const battle = get().battle;
  if (!pc?.zone || !pc.result || !battle) return;
  const caster = inBattleId(battle, pc.casterId);
  const spell = effectiveSpellOf(pc, caster, get().catalogue);
  if (!caster?.pos || !spell) return;
  const ancrage = ancreDeLaZdE(spell);
  const res = pc.result;
  if (ancrage === 'target' || !castAfterCrit(res, pc.critChoice)) return;
  const centre = ancrage === 'caster' ? caster.pos : pt;
  const forme = garanti(formeDuLancer(get(), pc, spell, caster, get().catalogue), spell.id, 'forme de la Zone d’Effet');
  const range = porteeDeLaVisee(forme, spell, caster, pc.overcast?.range ?? 0, echelleDe(get().scene), get().catalogue);
  const refus: RaisonDuRefus | null = range != null && distanceEntre(echelleDe(get().scene), caster.pos, centre) > range
    ? { motif: 'zoneHorsDePortee', sort: { id: spell.id }, portee: range, ...echelleDuFait(get().scene) }
    : ancrage !== 'caster' && castSightBlocked(get, caster, centre) ? { motif: 'sansLigneDeVue', sort: { id: spell.id } }
      : refusSurLaCase(get(), caster, spell, centre);
  if (refus) {
    castRefused(get, set, caster, refus);
    return;
  }
  const cases = casesDeLaZdE(forme, caster.pos, centre, centre.z, echelleDe(get().scene));
  const inZone = occupantsVises(get().scene, battle.combatants, caster, spell, cases, pc.choixDeCibles, { now: get().gameTime, sl: res.sl, resistance: res.resistance }, get().catalogue, faitsDuLieu(get));
  const pose = { centre: { ...centre }, cases };
  set({ pendingCast: { ...pc, zone: { ...pc.zone, center: { ...centre }, placing: false } } });
  if (!zoneDuSort(spell)) bus.emit(EVT.ANIM_AOE, { de: caster.id, centre: { ...centre }, tiles: clampZoneTiles(cases, get().scene?.dimensions), sort: spell.id });
  resoudreLeSortDeZone(get, set, pc, caster, spell, res, inZone, pose);
}

/** Les combattants de `pool` que la ZdE de `spell` vise sur `cases`. LDB 47 l.28 */
function occupantsVises(
  scene: Scene | null, pool: readonly Combatant[], caster: Combatant, spell: SortJoue, cases: readonly Pt[], choixDeCibles: string | undefined, ctx: { now?: number; sl: number; resistance?: number }, cat: Catalogue, lieu?: ReturnType<typeof faitsDuLieu>,
): Combatant[] {
  // `excludesCaster` (`SpellTarget` kind:'area', `src/engine/spellRange.ts`) : le lanceur n'est pas
  // compté parmi les combattants touchés par sa propre Zone d'Effet.
  const excludesCaster = spell.target?.kind === 'area' && spell.target.excludesCaster === true;
  // `affects` (`SpellTarget`, `src/engine/spellRange.ts`) : Condition évaluée PAR CANDIDAT (`target` = le candidat,
  // `caster` = le lanceur). Absente → LDB 47 l.28.
  const affects = filtreDeCiblesDuSort(spell.target, choixDeCibles);
  // Le DR confronté par la Condition est celui que SUBIT le candidat (Résistance à la Magie,
  // LDB 85 l.302 / LDB 10 l.1026). C'est ce filtre qui CONSTITUE la zone : chaque candidat est donc sa zone.
  const affected = (c: Combatant): boolean =>
    affects == null || evalCondition(affects, combatConditionCtx(c, { caster, now: ctx.now, issue: issueDeMarge(spellSLFor(sousLaResistance(ctx, [c], spell, cat).res.sl, c, undefined, cat)), catalogue: cat }, lieu), cat);
  return pool.filter((c) => !isOutOfAction(c, cat) && c.pos && casesCouvrent(cases, c.pos, scene, cat) && (!excludesCaster || c.id !== caster.id) && affected(c));
}

/** La pose d'une ZdE : sa visée et, quand sa forme est chiffrée, ses cases (`casesDeLaZdE`). */
type PoseDeZone = { centre: Pt; cases?: PartDeZone[] };

/** Résout la tentative d'un Sort de ZONE sur `targets`, vides pour une zone jamais posée ou posée dans le
 *  vide (LDB 47 l.28) : la sortie d'hôte de l'incantation (#4248, #4429), dont `applyCast` est la suite. Le tour de
 *  l'IA reprend au dénouement de la séquence de l'hôte (`dispatchCascadeDone`). */
export function resoudreLeSortDeZone(
  get: Get, set: SetFn, pc: PendingCast, caster: Combatant, spell: NonNullable<ReturnType<typeof effectiveSpellOf>>,
  res: CastResult & Partial<MissileResult>, targets: readonly Combatant[], pose?: Required<PoseDeZone>,
): void {
  const premiere = targets.find((t) => projectileFrappe(caster, spell, t, get().gameTime, get().catalogue));
  const r1 = pc.missile && res.cast && premiere ? evaluateMissile(caster, premiere, spell, res, undefined, undefined, get().catalogue) : res;
  const ocDur = overcastDurationParts(overcastSourceOf(spell), pc.overcast?.duration ?? 0, get().catalogue);
  sortirDeLHote(get, set, { pendingCast: null }, () => dansUnEvenement(() => applyCast(get, set, caster, targets, spell, r1, pc.missile, pc.critChoice, {
    durationMult: ocDur.mult,
    durationBonusRounds: ocDur.bonusRounds,
    overcastDurationSteps: pc.overcast?.duration ?? 0,
    drDOption: pc.overcast?.option ?? 0,
    overcastDamageSteps: pc.overcast?.damage ?? 0,
    overcastZoneSteps: pc.overcast?.zone ?? 0,
    optionsDeSurincantation: pc.optionsDeSurincantation,
    chosenTableRolls: pc.chosenTableRolls,
    pose,
    rituel: pc.rituel,
    aidants: pc.soutien?.ids,
  }), true));
}

/** Contexte de visibilité OPTIONNEL pour filtrer des cibles de sort par Ligne de Vue
 *  (LDB 46 l.121) : l'état du combat. Absent/null (hors combat, tests purs) : pas de filtre. */
export type SpellSight = JeuAvecCatalogue | null;
const spellSightBlocked = (sight: SpellSight | undefined, caster: Combatant, t: Combatant): boolean =>
  !!sight && !!caster.pos && !!t.pos && (sortSansVoirSaCible(sight, caster, t) || castTargetSightBlocked(() => sight, caster, t));
/** SpellSight depuis l'état courant, null hors combat. */
export const spellSightOf = (get: Get<JeuAvecCatalogue>): SpellSight =>
  get().scene && get().battle ? get() : null;

/**
 * Construit l'entrée de l'IA pour `enemy` : la LISTE complète de ses sorts, connus ou lus sur ses objets, RÉSOLUS + enrichis
 * (`CastableSpell[]` — portée/forme/fiabilité d'incantation/Focalisation/Unicité), plus le contexte
 * tactique partagé (escouade/orientation/perception/mouvement/blocage/fumée/vol). MUTUALISÉ par
 * `runEnemyAI`, le frais d'`aiApproachPlan` et les replans de budget (qui surchargent juste `movement`).
 * Couche IMPURE : a les DONNÉES de sort + le `battle`. Le `movement` n'inclut PAS le cas « vient
 * d'enfourcher » (Mouvement consommé) — l'appelant le force à 0 le cas échéant.
 */
function ciblesDeStructureIA(battle: BattleState, acteur: Combatant, cat: Catalogue): Combatant[] {
  return assiege(battle, acteur) ? battle.combatants.filter((cible) => isStructure(cible) && !isOutOfAction(cible, cat) && !!cible.pos) : [];
}

/** La zone que le Désengagement réussi de `enemy`, Engagé, lui ouvrira avec son Move de fuite (`moveDeFuiteDe`) ; aucune
 *  sans lui, ni par un départ sans Désengagement. CRB 021 l.278 */
function zoneDuDesengagementAVenir(scene: Scene, battle: BattleState, enemy: Combatant, cat: Catalogue): Pick<EnemyTurnInput, 'zonePosee'> {
  const ctx = { active: enemy, battle, scene };
  if (voieDeDepartLibre(ctx, cat) === 'sans-desengagement') return {};
  const moveDeFuite = moveDeFuiteDe(battle, enemy, adversaireDeReference(ctx, cat), echelleDe(scene), cat);
  return moveDeFuite ? { zonePosee: casesDuMouvement(scene, { ...battle, moveDeFuite }, enemy, cat) } : {};
}

export function buildAiInput(enemy: Combatant, get: Get): EnemyTurnInput & { resolveTrapping: TrappingResolver } {
  const resolveTrapping = objetDuNarratif(get().campaignNarratif, get().catalogue);
  const battle = get().battle!;
  const scene = get().scene!;
  const campAdverse = campOf(enemy) === 'hostile' ? 'groupe' : 'hostile';
  const heroes = battle.combatants.filter((c) => campOf(c) === campAdverse && !isOutOfAction(c, get().catalogue));
  const squad = battle.combatants.filter((c) => campOf(c) === campOf(enemy) && !isOutOfAction(c, get().catalogue) && c.pos && c.id !== enemy.id);
  const pulsion = ciblesDePulsion(enemy, battle.combatants, get().catalogue); // #3045
  // Sans manœuvre sur soi ni geste offert, rien à demander à la barre.
  const ouvertes = selfManeuversOf(traitsPortes(enemy, get().catalogue), get().catalogue).length || gestesDesEffets(enemy).length
    ? offresDeLActif({ active: enemy, battle, scene, netMode: get().net.mode, gameTime: get().gameTime, state: get() }).filter((o) => o.gate.ok)
    : [];
  // Géométrie porteuse (Combat monté, LDB 14) → empreinte + Mouvement + cases bloquées.
  const geom = mountOf(battle, enemy) ?? enemy;
  const auContact = adversairesEngages({ active: enemy, battle }, get().catalogue).length > 0;
  // Engagé sans départ libre ni Avantage à sacrifier : « cloué sur place » (LDB 15 l.49), sauf l'État qui le force à
  // fuir (LDB 16 l.52) tant que l'Esquive ou la Fuite lui reste ouverte. Le départ se joue au geste de déplacement,
  // par l'étape de Désengagement (`reglagesDuDesengagement`).
  const ctxDuContact = { active: enemy, battle, scene };
  const cloue = auContact && !departLibre(ctxDuContact, get().catalogue) && !peutSacrifierLAvantage(ctxDuContact, get().catalogue)
    && !(doitFuir(battle, enemy, get().catalogue) && (!refusDEsquiveDeDesengagement(ctxDuContact, get().catalogue) || peutFuir(ctxDuContact)));
  // Le budget et la géométrie du geste du joueur (`mountMovement`, `moveEnv`) : Marche ou Vol sous les États, monture.
  const movement = cloue || refusDeLaMontureEmportee(battle, enemy, get().catalogue) || refusDuMouvement(battle, enemy, echelleDe(scene), get().catalogue) ? 0 : movementRemaining(battle, enemy, echelleDe(scene), get().catalogue);
  const tour = tourEnCoursDe(battle, enemy.id);
  const refuses = new Set(tour?.casesRefusees ?? []);
  const imposee = cibleImposee(get(), enemy, get().catalogue);
  const ciblesRefusees = new Set(tour?.ciblesRefusees ?? []);
  const perceived = perceivedTiles(
    { scene, battle, party: get().party, meneurChoisi: get().meneurChoisi, partyPos: get().partyPos, gameTime: get().gameTime, lightLevel: get().lightLevel },
    enemy,
  );
  // Aucune source ne vient du sort : la cible du Test n'apporte rien à la modulation de son porteur.
  const modulationMagique = (jet: { teste: TestDesigne } & Partial<Pick<JetDeTest, 'contexte' | 'domaine'>>, sources: readonly LigneDeSource[] = []) => modulationDuJet(get(), { porteur: enemy.id, ...jet, composeSonDR: true }, { ...cibleDuTest(0), sources });
  // Sorts connus, puis ceux qu'il lit sur ses objets (`parcheminsDe`), résolus + enrichis (portée en cases, forme, fiabilité d'incantation, Focalisation, Unicité).
  const lieu = magieDuLieu(get());
  const vusPourUnSort = new Map<string, boolean>();
  const voitPourSonSort = (c: Combatant): boolean => {
    if (!vusPourUnSort.has(c.id)) vusPourUnSort.set(c.id, !sortSansVoirSaCible(get(), enemy, c));
    return vusPourUnSort.get(c.id)!;
  };
  const spells: CastableSpell[] = [];
  const lances: { id: string; supportUid?: string; prixDeLaLecture?: number }[] = [
    ...sortsDisponibles(enemy, get().catalogue).map((id) => ({ id })),
    ...parcheminsDe(enemy, resolveTrapping).map(({ item, sort }) => {
      const effets = effetsDeLaLecture(item, resolveTrapping, get().catalogue);
      return { id: sort, supportUid: item.uid, prixDeLaLecture: harmOfOps(enemy, enemy, (effets && opsDeLUsage(get(), enemy, effets, 'toutes')) ?? [], get().catalogue) };
    }),
  ];
  for (const { id, supportUid, prixDeLaLecture } of lances) {
    const spell = resolveSpell(id, get().catalogue);
    if (!spell || spell.isRitual || (refusDIncanter(get(), enemy, spell, supportUid) ?? refusDuSupport(get(), enemy, spell, supportUid))) continue; // `refusDuRituel`
    const data = supportUid === undefined ? spell : sortAuSupport(get(), enemy, spell, supportUid);
    const cn = data.cn ?? 0;
    const ready = supportUid === undefined && focalisationAboutie(enemy, data, lieu, get().catalogue);
    const missile = toucheParLIncantation(data);
    const recue = modulationMagique(testDuLancement(enemy, data, get().catalogue));
    const chancesContre = (lanceur: Combatant): CastableSpell['landProb'] => {
      const parModificateur = new Map<string, number>();
      return (cible, occupants = []) => {
        const { difficulty, extraMod, soutien, sea, env: envDuJet } = jetNaturelDIncantation(get(), cible ? { missile } : { missile, zone: { center: null } }, lanceur, cible ?? lanceur, data, get().catalogue, false);
        const env = occupants.length ? { ...envDuJet, resistance: ligneDeResistance(occupants, data, get().catalogue) } : envDuJet;
        const cle = `${extraMod}|${env.resistance?.dr ?? 0}`;
        const chance = parModificateur.get(cle) ?? castLandProbability(lanceur, data, { difficulty, extraMod: extraMod - (soutien?.bonus ?? 0), sea, env, ...(soutien ? { soutien } : {}) }, get().catalogue, recue);
        parModificateur.set(cle, chance);
        return chance;
      };
    };
    const landProb = chancesContre(enemy);
    // Un sort dont le payload est une INVOCATION alliée (`op:summon on:caster`) est routé 'self' (et JAMAIS
    // 'focusable' : on ne focalise pas une invocation, on la LANCE) AVANT toute logique de zone — la machinerie
    // `castArea` = zone de DÉGÂTS (centre sur un paquet d'ennemis) ne convient pas (un summon sans ennemi dans
    // la zone ne se résout pas, tour gâché). En 'self', le chemin `cast` normal déclenche le summon (`applyCast`)
    // et pose `spell.id` sur le lien → Unicité (plus de re-invocation en boucle). La zone d'un tel sort (Réanimation)
    // se centre alors sur le lanceur, d'où ses invoqués sortent (`applySummon`).
    const hasAllySummon = spellOps(data.effects, 'caster').some((o) => o.op === 'summon' && (o.camp ?? 'lanceur') === 'lanceur');
    const focalisee = !ready && !hasAllySummon && supportUid === undefined && !refusDeFocalisation(enemy, data, get().catalogue) ? focalisationTestee(enemy, data, get().catalogue) : undefined;
    const naturel = focalisee ? jetNaturelDeFocalisation(get(), enemy, data, get().catalogue) : undefined;
    const rounds = focalisee && naturel
      ? roundsDeFocalisationAttendus(enemy, data, { ...naturel, soutien: soutienDeLaFocalisation(get(), enemy, data, get().catalogue) }, get().catalogue, modulationMagique({ teste: { skill: focalisee } }, naturel.sources)) : null;
    const focusState: CastableSpell['focusState'] = ready ? 'ready'
      : rounds !== null ? { rounds, landProbNI0: chancesContre({ ...enemy, focus: { spell: data.id, dr: niSansFocalisation(data, enemy, lieu, get().catalogue) } }) }
        : 'none';
    const chaine = opDeChaine(data);
    const forme = hasAllySummon || ancreDeLaZdE(data) === 'target' ? null : formeDeLaZdE(data, enemy, SANS_PALIER, echelleDe(scene), get().catalogue);
    const shape: CastableSpell['shape'] = hasAllySummon ? 'self'
      : forme ? { area: forme }
        : (data.range?.kind === 'self' || data.target?.kind === 'self') ? 'self'
          : 'single';
    spells.push({
      id: data.id, ...(supportUid !== undefined ? { supportUid } : {}), ...(prixDeLaLecture ? { prixDeLaLecture } : {}), data: typeof shape === 'object' ? sortDansSaZone(data) : data, cn, range: porteePropreDuSort(enemy, data, echelleDe(scene), get().catalogue) ?? porteeDeLaVisee(forme, data, enemy, 0, echelleDe(scene), get().catalogue), shape, landProb, focusState,
      ...arriveeEsperee(get, enemy, data),
      ...(data.voisins ? { voisins: (t: Combatant) => voisinsDeLaZone(get, enemy, data, centreDirectDeLaZone(data, enemy, t), [t], 0) } : {}),
      ...(data.breathAttack ? { souffle: valeurDuSouffleDuSort(get, enemy, data, data.breathAttack) } : {}),
      ...(chaine ? { rebond: (de: Combatant, touchees: readonly string[]) => prochainRebond(get, enemy, de, touchees, mesuresDuRebond(get, enemy, data, chaine)) } : {}),
      vise: (c) => voitPourSonSort(c) && !refusDeLaCibleNommee(get(), enemy, data, c) && !refusSelonLaCible(get(), enemy, data, c)
        && (typeof shape === 'object' || spellIsOffensive(data, get().catalogue) || !isSpellActive(data.id, undefined, [c], [], get().catalogue)),
    });
  }
  const cibles = ciblesDeStructureIA(battle, enemy, get().catalogue);
  const poussee = cibles.length && enemy.mannedPoste?.item.kind === 'melee' ? preparerPoussee(battle, scene, enemy, get().catalogue) : null;
  const armesDeMelee = cibles.length ? enemy.weapons.filter((arme) => arme.type === 'melee' && !refusDeLArmeSansCible(get, enemy, arme)) : [];
  const smoke = smokeOf(battle, enemy, get().catalogue);
  const paire = attackModesFor(enemy, get().catalogue).includes('dual-wield') ? paireDesDeuxArmes(get, enemy) : undefined; // LDB 10 l.767-773
  return {
    lieu: faitsDuLieu(get), echelleDeMarche: echelleDeMarche(battle, enemy, echelleDe(scene), get().catalogue), enemy, heroes, resolveTrapping, catalogue: get().catalogue, ...(doitFuir(battle, enemy, get().catalogue) ? { doitFuir: true as const } : {}), ...(paire ? { paireDesDeuxArmes: paire } : {}), ...(pulsion.length ? { ciblesDePulsion: pulsion } : {}), scene, env: moveEnv(scene, battle, geom, get().catalogue), movement, spells,
    ...(mouvementDeVol(geom) == null ? { sauts: sautsDeLaScene(scene, mouvementDeSaut(geom, get().catalogue), footprintN(geom, get().catalogue), get().catalogue), sautOuvert: (arrivee: Pt) => !('refus' in sautVersLaCase(get, enemy, arrivee)) } : {}),
    ...(battle.action === null && battle.reachable.size > 0 ? { zonePosee: battle.reachable } : auContact && movement > 0 ? zoneDuDesengagementAVenir(scene, battle, enemy, get().catalogue) : {}),
    // La case que le geste a refusée à une décision de ce tour, qui n'approche pas de la cible imposée, ou qui
    // rapproche d'une source de Peur après l'échec du Test (`retenuParLaPeur`, LDB 21 l.27).
    deplacementRetenu: (to) => refuses.has(tileKey(to.x, to.y, to.z ?? 0)) || resteAussiLoinDe(scene, enemy, to, imposee) || (battle.fearGate === 'failed' && fearedSourcesTowards(get, battle, enemy, to).length > 0),
    attaqueRetenue: (id) => ciblesRefusees.has(id),
    // Ce que la porte du joueur imposera au geste : l'attaque qu'elle refuse sur l'arme qu'elle teste pour l'offre que le
    // geste arme (`offreDuGeste`), et sur l'arme décidée ; la cible imposée (LDB 21 l.33).
    attaqueRefusee: (w, cible) => !!firedAttackBlock(get, enemy, cible, offreDuGeste(get, enemy, w.uid)?.weaponUid) || !!firedAttackBlock(get, enemy, cible, w.uid)
      || (w.type === 'distance' && horsDuTirEnSelle(get(), battle, enemy, cible, w, get().catalogue) && !peutTournerSaMonture(battle, enemy, echelleDe(scene), false, get().catalogue)),
    cibleImposee: imposee,
    sansAction: !!refusActionIndisponible(battle, enemy, get().catalogue),
    smoke, flying: mouvementDeVol(geom) != null, perceived, facing: get().facing, squad,
    combatants: battle.combatants,
    // Mémo de Ligne de Vue de CETTE décision : posé ici parce que c'est ici que la scène et les fumées de
    // la décision sont fixées, et repassé tel quel aux ré-énumérations d'`aiApproachPlan`.
    losMemo: makeLosMemo(scene, smoke, get().catalogue),
    memoDeLaDecision: nouveauMemoDeLaDecision(),
    // « Servir cette pièce » (MDG 12) : postes de siège adjacents à l'équipe incomplète (`equipeComplete`) — KIND-AGNOSTIQUE (l'appelant
    // impur a la liste complète des combattants). Vide en scène sans emplacement → aucun candidat (parité golden).
    servablePostes: servablePostes(get().scene, enemy, battle.combatants).filter(({ hull, poste }) => !equipeComplete(poste, battle.combatants, get().catalogue)
      && !(poste.item.kind === 'melee' && assiege(battle, enemy) && machineSansEmploi(battle, scene, hull.pos!, heroes, get().catalogue))).map(({ hull, poste }) => ({ hullId: hull.id, posteUid: poste.item.uid })),
    // Les manœuvres sur soi et les gestes de ses effets que la barre du joueur lui offre ouverts, désignés par leur argument
    // (`maneuverId`, `gesteOffertId`) (#5042).
    manoeuvresSurSoiOffertes: ouvertes.flatMap((o) => (o.args.maneuverId && !manoeuvreTeleporte(entreeDe('maneuvers', o.args.maneuverId, get().catalogue)) ? [o.args.maneuverId] : [])),
    gestesOfferts: ouvertes.flatMap(({ args: { gesteOffertId, targetId } }) => (gesteOffertId ? [{ gesteId: gesteOffertId, ...(targetId ? { cibleId: targetId } : {}) }] : [])),
    structures: assiege(battle, enemy) ? cibles : undefined,
    ...(cibles.length ? {
      meleeDeStructure: {
        cibles, combattants: battle.combatants,
        profils: (cible) => armesDeMelee.map((arme) => arme.uid
          ? firedWeapon(resolveTrapping, scene, enemy, cible, arme.uid, battle.combatants, undefined, undefined, get().catalogue)
          : effectiveWeapon(arme, weaponContextOf(enemy, arme, cible, undefined, get().catalogue), get().catalogue)),
        ...(poussee ? { poussee: { coque: poussee.hull, arrivees: poussee.reachable } } : {}),
        ...(machineEnMarche(battle, scene, enemy, cibles, get().catalogue) ? { laisseLaPlace: true as const } : {}),
      },
    } : {}),
    // Tenue de FORMATION (#196) : crew d'un poste d'engin ACTIF (bélier, batterie de siège) → il ne charge
    // pas seul, c'est le poste qui le déplace (naval : le passager suit `shipOfCrew`, cas déjà distinct).
    holdsFormation: !!crewPosteOf(enemy.id, battle.combatants),
    // Restriction d'armes à distance de la rencontre (#537) — MÊME résolution que le gate joueur (`firedAttackBlock`),
    // aucune 2ᵉ source : `banRangedActive` reste l'unique point de vérité.
    banRanged: banRangedActive(battle),
  };
}

/** Axes de Surincantation OUVERTS au lancement `pc` : ceux de CE sort (`overcastAxesFor`), tant que
 *  le gabarit de zone n'est pas posé (`LDB 47 l.15`, `l.28`), aucun pour un Sort lu au grimoire (`CRB 070 l.123`). Lu par la modale et réglage `cast.surincantation*`. */
export function castOvercastAxes(pc: Pick<PendingCast, 'zone' | 'support'>, spell: OvercastSpell & SpellLike, cat: Catalogue = catalogueDuProcessus()): OvercastAxis[] {
  return surincantationFermee(pc, cat) ? [] : overcastAxesFor(spell, isMagicMissile(spell), cat);
}

/** Le Sort est-il lu au grimoire ? */
const luAuGrimoire = (support: SupportDuSort | undefined): boolean => !!support && 'grimoire' in support && support.grimoire;

/** Le lancement `pc` ne se surincante-t-il plus : gabarit de zone posé (`LDB 47 l.15`, `l.28`), ou lecture au grimoire quand
 *  la règle l'interdit (`CRB 070 l.123`) ? */
export const surincantationFermee = (pc: Pick<PendingCast, 'zone' | 'support'>, cat: Catalogue): boolean =>
  !!pc.zone?.center || (!!luAuGrimoire(pc.support) && !politiqueDIncantation('grimoireSurincante', cat));

/** Un geste a changé le budget de Surincantation après une allocation (effet d'Incantation Critique,
 *  jet relancé ou choisi, Contre-sort) : l'allocation retombe à zéro, options comprises, avec ce qui en dérive (cibles
 *  supplémentaires, jets au Tableau ; la forme de la ZdE suit, dérivée de l'allocation). Décision #3059. */
export function overcastReset(): Partial<PendingCast> {
  return { overcast: undefined, optionsDeSurincantation: undefined, extraTargetIds: undefined, chosenTableRolls: undefined };
}

/** Les cibles supplémentaires que `pas` pas de Cible ouvrent à `spell`, et celles qu'une option ajoute à sa Cible imprimée.
 *  LDB 47 l.15-17 */
export function capaciteDeCibles(spell: SortJoue, pas: number, caster: Combatant, cat: Catalogue): number {
  const imprimee = spellTargetCount(spell, caster, cat);
  const deLOption = spellTargetCount({ target: spell.target }, caster, cat) - imprimee;
  return Math.max(0, extraTargetCapacity(overcastSourceOf(spell), pas, imprimee, cat) + deLOption);
}

/** L'allocation de `pc` après un geste, ramenée à ce que son Sort permet : un axe fermé ou un cran perdu rend ses DR, les
 *  cibles supplémentaires restent éligibles et dans la capacité, les jets sur le Tableau dans les pas de Durée.
 *  LDB 47 l.15-31 ; EDOC 13 l.276 */
export function surincantationRejugee(s: JeuAvecCatalogue, pc: PendingCast): PendingCast {
  const cat = catalogueDu(s);
  const caster = actorIn(s, pc.casterId);
  const spell = effectiveSpellOf(pc, caster, cat);
  if (!caster || !spell) return pc;
  const axes = castOvercastAxes(pc, spell, cat);
  const permis = (axe: OvercastAxis, pas: number): number => (axes.includes(axe) && (axe !== 'option' || cransDOption(spell, pas, cat).includes(pas)) ? pas : 0);
  const oc = pc.overcast;
  const overcast = oc && {
    range: permis('range', oc.range), zone: permis('zone', oc.zone), duration: permis('duration', oc.duration),
    targets: permis('targets', oc.targets), damage: permis('damage', oc.damage), option: permis('option', oc.option),
  };
  const eligibles = pc.extraTargetIds?.length
    ? overcastTargetCandidates(s.scene, acteursEnJeu(s), caster, pc.targetId, spell, overcast?.range ?? 0, spellSightOf(() => s), cat).map((c) => c.id) : [];
  return {
    ...pc,
    ...(overcast ? { overcast } : {}),
    ...(pc.extraTargetIds ? { extraTargetIds: pc.extraTargetIds.filter((id) => eligibles.includes(id)).slice(0, capaciteDeCibles(spell, overcast?.targets ?? 0, caster, cat)) } : {}),
    ...(pc.chosenTableRolls != null ? { chosenTableRolls: Math.min(pc.chosenTableRolls, overcast?.duration ?? 0) } : {}),
  };
}

/** L'op dont `effects` poserait plus d'une : une zone ou un rebond par Sort. LDB 47 l.28, l.340 */
export function poseEnDouble(effects: Flow | undefined): 'zone' | 'chain' | null {
  const ops = spellOps(effects, 'caster');
  return (['zone', 'chain'] as const).find((op) => ops.filter((o) => o.op === op).length > 1) ?? null;
}

/** La Surincantation que le moteur dépense pour le lanceur `caster` qu'il conduit, sur le jet `res` de `pc` ({} pour un
 *  lanceur piloté par un humain) : point d'entrée unique du jet, de sa relance et du Contre-sort. LDB 47 l.13-17 ;
 *  LDB 41 l.21-27 ; LDB 42 l.9-13 */
export function surincantationDuMoteur(
  s: JeuAvecCatalogue, pc: PendingCast, caster: Combatant, spell: SpellData, res: CastResult, critChoice: CritChoice | undefined,
): ReturnType<typeof aiOvercastPlan> & Pick<PendingCast, 'formeChoisie'> {
  if (!aiDriven(s, caster)) return {};
  const cat = catalogueDu(s);
  const lieu = faitsDuLieu(() => s);
  const formeChoisie = formeDuMoteur(caster, spell, cat, lieu);
  return {
    ...(formeChoisie ? { formeChoisie } : {}),
    ...aiOvercastPlan(s.scene, caster, { ...pc, formeChoisie }, spell, res, acteursEnJeu(s), spellSightOf(() => s), critChoice, cat, lieu),
  };
}

/** La forme que le moteur retient pour le lanceur qu'il conduit : celle qui vaut le plus (`spellActionValue`), la première à
 *  valeur égale. LDB 48 l.23 ; CRB 070 l.415 ; CRB 071 l.27 */
const formeDuMoteur = (caster: Combatant, spell: SpellData, cat: Catalogue, lieu: ReturnType<typeof faitsDuLieu>): string | undefined =>
  maxBy(formesAuChoix(spell, caster, cat), ({ id }) =>
    spellActionValue(caster, spell, { kind: 'self' }, { landProb: 1, refEnemy: null, horizon: HORIZON_DE_BENEFICE, catalogue: cat, formeChoisie: id, lieu }))?.item.id;

/** Surincantation d'un lanceur conduit par le moteur, pour toute source : le budget (`castOvercastBudget`) se
 *  dépense sur les axes du joueur (`castOvercastAxes`), vers ses candidats (`overcastTargetCandidates`) dans sa
 *  capacité (`capaciteDeCibles`). Les options à prix fixe passent d'abord : tant qu'une option ouverte et payable gagne en
 *  valeur (`spellActionValue`, `valeurNetteDeZone`, prix déduit), celle qui gagne le plus par DR, jamais une dont le prix, au
 *  pire de ses dés, met le lanceur à 0 Blessure. L'échelle à prix ne se paie que d'un gain qui passe ce prix. Cibles
 *  retenues : de valeur positive, hors celles que la Prière ferait pécher (`priereFeraitPecher`), au plus proche. Le
 *  partage Portée/Cible couvre le plus de cibles au moins de pas ; le reliquat va au plus haut cran payable de l'option du Sort (`cransDOption`), puis aux Dégâts, sinon
 *  à la Durée. Rend le patch du pendingCast ({} si rien). LDB 47 l.13-17, l.28 ; LDB 41 l.21-27 ; LDB 42 l.9-13 ; VDM 02 l.198 ; CRB 070 l.75-79 ; #885 */
export function aiOvercastPlan(
  scene: Scene | null,
  caster: Combatant,
  pc: Pick<PendingCast, 'targetId' | 'zone' | 'support' | 'choixDeCibles' | 'formeChoisie'>,
  spell: SpellData,
  res: CastResult,
  pool: readonly Combatant[],
  sight: SpellSight | undefined = undefined,
  critChoice: CritChoice | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
  lieu?: ReturnType<typeof faitsDuLieu>,
): Pick<PendingCast, 'overcast' | 'extraTargetIds' | 'optionsDeSurincantation'> {
  const source = overcastSourceOf(spell);
  const surplus = castOvercastSurplus(spell, res, critChoice, caster, cat);
  if (surplus <= 0) return {};
  const evalCtx = { landProb: 1, refEnemy: null, horizon: HORIZON_DE_BENEFICE, catalogue: cat, formeChoisie: pc.formeChoisie, lieu };
  const retenues = (sort: SortJoue, r: number, capacite: number): Combatant[] => (capacite <= 0 ? [] : overcastTargetCandidates(scene, pool, caster, pc.targetId, sort, r, sight, cat)
    .filter((t) => spellActionValue(caster, sort, { kind: 'unit', subject: t }, evalCtx) > 0 && !priereFeraitPecher(caster, sort.id, t.id, cat))
    // Hors combat, sans position, l'écart est NaN : 0 garde l'ordre du groupe.
    .sort((a, b) => distanceDeCombat(scene, caster, a, cat) - distanceDeCombat(scene, caster, b, cat) || 0)
    .slice(0, capacite));

  const groupes = surincantationFermee(pc, cat) ? [] : optionsDuLancement(caster, spell, cat, pc.formeChoisie);
  const sousOptions = (prises: readonly OptionDuLancement[]): SortJoue => (prises.length ? choixDuLanceur(spell, {}, prises) : spell);
  const clesDe = (prises: readonly OptionDuLancement[]) => prises.map((o) => o.cle);
  const survitAuPrix = (prises: readonly OptionDuLancement[], drDOption = 0): boolean => {
    const prix = groupesPris(groupes, clesDe(prises), drDOption).flatMap((g) => g.prix ?? []);
    return !prix.length || cloneSousLesOps(caster, prix, undefined, cat, {}, (de) => plageNaturelle(de).max).wounds.current > 0;
  };
  const cible = pool.find((c) => c.id === pc.targetId);
  const valeurDuSort = (sort: SortJoue, extras: readonly Combatant[], drDOption?: number): number => {
    const ctx = drDOption === undefined ? evalCtx : { ...evalCtx, drDOption };
    if (pc.zone) {
      const centre: Pt | undefined = ancreDeLaZdE(sort) === 'caster' ? caster.pos : pc.zone.autoCenter;
      const forme = formeDeLaZdE(sort, caster, SANS_PALIER, echelleDe(scene), cat);
      if (!centre || !caster.pos || !forme) return 0;
      const couverts = occupantsVises(scene, pool, caster, sort, casesDeLaZdE(forme, caster.pos, centre, centre.z, echelleDe(scene)), pc.choixDeCibles, { sl: res.sl, resistance: res.resistance }, cat, lieu);
      return valeurNetteDeZone(caster, sortDansSaZone(sort), couverts.filter((c) => effectivelyHostile(caster, c)), couverts.filter((c) => !effectivelyHostile(caster, c)), ctx);
    }
    return [...(cible ? [cible] : []), ...extras]
      .reduce((n, c) => n + spellActionValue(caster, sort, c.id === caster.id ? { kind: 'self' } : { kind: 'unit', subject: c }, ctx), 0);
  };
  const coutDe = (dus: readonly GroupeDuLancement[]): number => dus.reduce((n, g) => n + harmOfOps(caster, caster, g.prix ?? [], cat), 0);
  const valeur = (prises: readonly OptionDuLancement[]): number => {
    const sort = sousOptions(prises);
    return valeurDuSort(sort, pc.zone ? [] : retenues(sort, 0, capaciteDeCibles(sort, 0, caster, cat))) - coutDe(groupesPris(groupes, clesDe(prises)));
  };
  let prises: OptionDuLancement[] = [];
  for (;;) {
    const payables = groupes.filter((g) => g.ouvert).flatMap((g) => g.options)
      .filter((o) => !prises.includes(o) && o.dr <= drRestantsDeSurincantation(source, surplus, {}, prises, cat))
      .map((o) => ({ dr: o.dr, avec: optionsPrises(groupes, [...clesDe(prises), o.cle]) }))
      .filter(({ avec }) => survitAuPrix(avec) && !poseEnDouble(sousOptions(avec).effects));
    if (!payables.length) break;
    const acquis = valeur(prises);
    const gains = payables.map(({ dr, avec }) => ({ avec, parDR: (valeur(avec) - acquis) / dr })).filter((g) => g.parDR > 0);
    const meilleur = maxBy(gains, (g) => g.parDR)?.item;
    if (!meilleur) break;
    prises = meilleur.avec;
  }

  const sort = sousOptions(prises);
  const coutDuPas = overcastStepCost(source, cat);
  const budget = Math.floor(drRestantsDeSurincantation(source, surplus, {}, prises, cat) / coutDuPas);
  const axes = castOvercastAxes(pc, sort, cat);
  let plan = { range: 0, targets: 0, extras: [] as Combatant[] };
  for (let r = 0; r <= (axes.includes('range') ? budget : 0); r++) {
    const pasDeCible = axes.includes('targets') ? budget - r : 0;
    const extras = retenues(sort, r, capaciteDeCibles(sort, pasDeCible, caster, cat));
    const targets = Array.from({ length: pasDeCible }, (_, n) => n).find((n) => capaciteDeCibles(sort, n, caster, cat) >= extras.length) ?? pasDeCible;
    if (extras.length > plan.extras.length) plan = { range: r, targets, extras };
  }
  const reste = drRestantsDeSurincantation(source, surplus, { range: plan.range, targets: plan.targets }, prises, cat);
  const echelle = groupes.find((g) => g.echelle);
  const echelleOuverte = axes.includes('option') && (!echelle || (echelle.ouvert && survitAuPrix(prises, 1)));
  const cran = echelleOuverte ? Math.max(0, ...cransDOption(sort, reste, cat)) : 0;
  const due = echelle?.prix && !groupesPris(groupes, clesDe(prises)).includes(echelle) ? echelle : undefined;
  const option = !due || valeurDuSort(sort, plan.extras, cran) - valeurDuSort(sort, plan.extras, 0) > coutDe([due]) ? cran : 0;
  const reliquat = Math.floor((reste - option) / coutDuPas);
  const damage = axes.includes('damage') ? reliquat : 0;
  const duration = !damage && axes.includes('duration') ? reliquat : 0;
  const options = prises.length ? { optionsDeSurincantation: clesDe(prises) } : {};
  if (!plan.extras.length && !option && !damage && !duration) return options;
  return { ...options, overcast: { ...SANS_SURINCANTATION, range: plan.range, duration, targets: plan.targets, damage, option }, extraTargetIds: plan.extras.map((t) => t.id) };
}

/** Cibles SUPPLÉMENTAIRES proposables pour la Surincantation « Cible », hors cible principale, à portée quand les
 *  positions existent, en état d'être ciblées : un sort offensif (`spellIsOffensive`) vise un adversaire encore en
 *  combat, un sort bénéfique un allié de la cible principale non mort ni évacué. LDB 47 l.28-31 ; LDB 18 l.42-46 */
export function overcastTargetCandidates(
  scene: Scene | null,
  pool: readonly Combatant[],
  caster: Combatant,
  targetId: string,
  spell: SortJoue,
  // `rangeSteps` 0 = portée de base ; étendre la Portée élargit l'ensemble des cibles atteignables. LDB 47 ; LDB 41 ; LDB 42
  rangeSteps: number,
  sight: SpellSight | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Combatant[] {
  const range = effectiveSpellRangeTiles(spell, caster, rangeSteps, echelleDe(scene), cat);
  const offensif = spellIsOffensive(spell, cat);
  const camp = campOf(pool.find((m) => m.id === targetId) ?? caster);
  return pool.filter((m) => {
    if (m.id === targetId) return false;
    if (offensif ? !peutPrendrePourCible(caster, m, cat) : campOf(m) !== camp || m.dead || m.outOfRencontre) return false;
    if (range != null && caster.pos && m.pos && distanceDeCombat(scene, caster, m, cat) > range) return false;
    // Ligne de Vue (LDB 46 l.121) : une cible supplémentaire doit aussi être visible du lanceur.
    return !spellSightBlocked(sight, caster, m);
  });
}

/** Le Sort `spell` sous les choix du lanceur, joués une fois pour tout le lancer : la branche de son effet racine `choix`
 *  qu'il retient (`effetAuChoix`, `oui` par défaut ; VDM 09 l.311), les options de Surincantation prises (`options` : leurs
 *  valeurs, sur les valeurs imprimées gardées en `initiales`, et leurs effets ; LDB 47 l.15-17), le cap de ses poussées au
 *  choix (`directionDePoussee`, à l'opposé du lanceur par défaut ; VDM 06 l.427), le Domaine de l'objet que lie son Rituel
 *  (`RituelEnCours.domaine` ; VDM 12 l.48), le familier qu'il crée (`RituelEnCours.familier` ; VDM 02 l.507-533). */
function choixDuLanceur<S extends SpellData>(spell: S, choix: Pick<PendingCast, 'effetAuChoix' | 'directionDePoussee' | 'rituel'> = {}, options: readonly OptionDuLancement[] = []): S & AuxValeursInitiales {
  const e = spell.effects;
  const retenu = e?.kind === 'choix' ? (choix.effetAuChoix === false ? e.non : e.oui) : e;
  type Effets = NonNullable<SpellData['effects']>;
  const joues: Effets[] = [options.some((o) => o.remplace) ? undefined : retenu, ...options.map((o) => o.effects)].flatMap((f) => f ?? []);
  const compose: Effets | undefined = joues.length > 1 ? { kind: 'sequence', etapes: joues.flatMap((f) => (f.kind === 'sequence' ? f.etapes : [f])) } : joues[0];
  const cap = choix.directionDePoussee !== 'loin' ? choix.directionDePoussee : undefined;
  const dirige = compose && cap ? reecrireLesOps(compose, (o) => (o.op === 'push' && o.direction === 'auChoix' ? { ...o, direction: cap } : o)) : compose;
  const { domaine, familier } = choix.rituel ?? {};
  const effects = dirige && domaine ? reecrireLesOps(dirige, (o) => {
    if (o.op === 'giveTrapping' && o.objet && !o.objet.spec) return { ...o, objet: { ...o.objet, spec: domaine } };
    if (o.op === 'naitreLeFamilier' && familier?.creature) return { ...o, creation: { creature: { id: familier.creature }, domaine: { id: domaine }, traits: familier.traits } };
    return o;
  }) : dirige;
  if (!options.length) return effects === e ? spell : { ...spell, effects };
  return {
    ...spell, ...Object.assign({}, ...options.map((o) => o.sort)), effects,
    initiales: { range: spell.range, target: spell.target, duration: spell.duration },
  };
}

/** Sort effectif d'un pendingCast : sous les choix de `lanceur` (`choixDuLanceur`), les options de Surincantation prises dans
 *  son offre (`optionsDuLancement`) comprises, NI d'une lecture au grimoire (`niDuGrimoire` ; LDB 47 l.21 ; `VDM 12 l.647`,
 *  `VDM 02 l.369` ; `CRB 070 l.123`), NI réduit compris (`VDM 02 l.398`), lu sur
 *  son parchemin (ADE II 04 l.420), sans cible ni effet quand il s'inscrit sur un écrit (VDM 12 l.79). */
export function effectiveSpellOf(
  pc: Pick<PendingCast, 'spellId' | 'support' | 'effetAuChoix' | 'directionDePoussee' | 'optionsDeSurincantation' | 'formeChoisie' | 'rituel' | 'deDeDuree'>, lanceur: Combatant | undefined, cat: Catalogue = catalogueDuProcessus(),
): SortJoue | undefined {
  const lu = entreeDe('spells', pc.spellId, cat);
  if (!lu) return lu;
  const { support } = pc;
  const cles = pc.optionsDeSurincantation;
  const joue: SortJoue = { ...choixDuLanceur(lu, pc, lanceur && cles?.length ? optionsPrises(optionsDuLancement(lanceur, lu, cat, pc.formeChoisie), cles) : []), ...(pc.deDeDuree === undefined ? {} : { deDeDuree: pc.deDeDuree }) };
  if (support && !('grimoire' in support)) return { ...joue, lecture: support };
  const spell = support?.inscription ? sortInscrit(lu, support.uid) : joue;
  if (!support?.grimoire || spell.cn == null) return spell;
  const subject = { id: spell.id, domainId: spell.domainId?.id, kind: spell.isRitual ? ('rituel' as const) : ('sort' as const) };
  const auGrimoire = (cn: number): number => effectiveCastingNumber(cn, subject, politiqueDIncantation('niDuGrimoire', cat));
  const reduit = spell.ritual?.reduced;
  return { ...spell, cn: auGrimoire(spell.cn), ...(spell.ritual && reduit ? { ritual: { ...spell.ritual, reduced: { ...reduit, cn: auGrimoire(reduit.cn) } } } : {}) };
}

/** Contre-lanceurs ÉLIGIBLES à la Dissipation contre un Sort de `caster` visant `target` : LDB 46 l.156. Portée :
 *  FM mètres convertis en cases au plancher à l'échelle de la scène (`echelleDe`) (`distanceDeCombat`) ; Ligne de Vue scène + fumée.
 *  Restriction de camp par HOSTILITÉ effective, jamais par `kind` (#1029, cf. `effectivelyHostile`,
 *  `src/engine/relations.ts` — maison UNIQUE du camp) ; `l.156` ne porte aucune clause de camp. Seul est candidat celui
 *  dont la porte du Test compose le jet de Contre-sort (`contreSortUni`), la source de la bande. LDB 09 l.30 */
export function counterspellCandidates(
  battle: BattleState | null,
  scene: Scene | null,
  caster: Combatant,
  target: Combatant,
  cat: Catalogue,
): Combatant[] {
  if (!battle || battle.over) return [];
  return battle.combatants.filter((c) => {
    if (!effectivelyHostile(c, caster) || c.id === caster.id || c.dispelledThisRound) return false;
    if (c.id !== target.id) {
      if (!c.pos || !target.pos) return false;
      if (distanceDeCombat(scene, c, target, cat) > casesDansLaPortee(effectiveChar(c, 'force-mentale', cat), echelleDe(scene))) return false;
      if (scene && !cibleDegagee(scene, c.pos, target, makeLosMemo(scene, smokeOf(battle, c, cat), cat).clear, cat)) return false;
    }
    return !('refus' in contreSortUni([c], [c.id], cat));
  });
}

/** Applique une issue de Contre-sort DÉJÀ obtenue (`out`) au `pendingCast` FIGÉ : dissipé → le Sort
 *  échoue ; sinon l'incantation se re-détermine au DR qu'elle garde (`CounterspellOutcome.drDuSort`, Projectile compris) et la Surincantation
 *  de l'IA est re-planifiée. Lue par l'applier de la bande du Contre-sort (`appliquerLeContreSort`). Écrit l'UNIQUE
 *  entrée du Contre-sort au `battle.log`. N'effectue PAS le jet (déjà fait) ni la consommation d'essai (à l'appelant). */
export function applyCounterspellOutcome(get: Get, set: SetFn, counter: Combatant, out: CounterspellOutcome): boolean {
  const { pendingCast: pc, battle, catalogue } = get();
  if (!pc?.result || pc.result.dispelled) return false;
  const caster = inBattleId(battle, pc.casterId);
  const target = inBattleId(battle, pc.targetId);
  const spell = effectiveSpellOf({ ...pc, ...overcastReset() }, caster, catalogue);
  if (!caster || !target || !spell) return false;
  const res = pc.result;
  let next: typeof pc.result;
  if (out.dispelled) {
    next = { ...res, cast: false, dispelled: true, hit: false, damage: undefined, woundsLost: undefined, defenderDefeated: false };
  } else {
    const { missile, env } = jetNaturelDIncantation(get(), pc, caster, target, spell, catalogue);
    next = rederiveCastSL(caster, target, spell, res, missile, out.drDuSort - res.sl, env, catalogue);
  }
  next = { ...next, slPropre: res.slPropre ?? res.sl };
  // Surincantation : le surplus a changé — re-plan IA (lanceur ennemi), remise à zéro sinon.
  const oc = surincantationDuMoteur(get(), pc, caster, spell, next, pc.critChoice);
  set({ pendingCast: { ...pc, result: next, ...overcastReset(), ...oc } });
  if (get().battle) journaliser(get, set, [], 'information', { extra: [ev('sort', out.log, counter.id, caster.id)] });
  return true;
}

/** Le genre d'étape de la déclaration d'un candidat au Contre-sort. LDB 46 l.156, l.162 */
const DECLARATION_DE_CONTRE_SORT_KIND = 'declaration-de-contre-sort';
/** Le genre d'étape de la bande des jeteurs du Contre-sort, opposée au Test d'Incantation figé. LDB 46 l.156 */
const CONTRE_SORT_KIND = 'contre-sort';

/** Le Contre-sort des `candidats` contre l'incantation figée de `pendingCast`, poussé dans la fenêtre d'insertion : le
 *  candidat qu'aucun humain ne tient et que la porte du Test de groupe propose contre seul (`contreLanceurDOffice`), les
 *  autres passent ; chaque candidat tenu déclare ensuite à son tour, puis la bande des jeteurs se lance. Toutes les
 *  déclarations précèdent les jets. LDB 46 l.156, l.162 ; LDB 12 l.189 */
export function pousserLeContreSort(get: Get, set: SetFn, candidats: readonly Combatant[]): void {
  const s = get();
  const office = contreLanceurDOffice(candidats.filter((c) => !tenuParUnHumain(s, c.id)), s.catalogue);
  pousserLaSuiteDuContreSort(get, set, candidats.map((c): DeclarationDeContreSort =>
    (tenuParUnHumain(s, c.id) ? { id: c.id } : { id: c.id, choix: c.id === office?.id ? 'solo' : 'passer' })));
}

/** La suite de la chaîne du Contre-sort des `candidats` : la déclaration du premier qui n'a pas déclaré, son refus de
 *  S'unir posé à sa naissance, et son « Annuler » qui passe comme « Passer » (`appliquerLaDeclarationDeContreSort`) ;
 *  sinon les assistants des jeteurs (`assistantsDuContreSort`), qui se déclarent à leur tour, puis la bande des jeteurs.
 *  LDB 46 l.156, l.162 ; ADE3 71 l.11 */
function pousserLaSuiteDuContreSort(get: Get, set: SetFn, candidats: readonly DeclarationDeContreSort[]): void {
  const s = get();
  const declarant = candidats.find((d) => d.choix === undefined);
  if (!declarant) {
    const assistants = assistantsDuContreSort(s, candidats);
    if (assistants.length) pousserLaSuiteDuContreSort(get, set, [...candidats, ...assistants]);
    else pousserLaBandeDuContreSort(get, set, candidats);
    return;
  }
  const nom = nomDe(garanti(porteurParId(s, declarant.id), declarant.id, 'déclarant du Contre-sort'));
  const aide = declarant.soutient !== undefined;
  const refus = aide ? null : refusDeSUnir(s, candidats, declarant.id);
  pushChoice(set, (index) => ({
    id: `${DECLARATION_DE_CONTRE_SORT_KIND}-${declarant.id}-${index}`, kind: DECLARATION_DE_CONTRE_SORT_KIND, actorId: declarant.id,
    label: tr('contreSort.trace', { name: nom }),
    options: (aide ? ['soutenu', 'passer'] as const : ['solo', 'soutenu', 'passer'] as const).map((choix) => ({
      key: choix, label: tr(`valeur.declaration.${choix}`), ...(choix === 'soutenu' && refus ? { refus } : {}),
    })),
    defaultChoice: aide ? 'soutenu' : 'solo',
    meta: { contreSort: candidats },
    annulable: {},
  }));
}

/** La déclaration de l'étape `step` jointe aux candidats de son `meta`, puis la suite de la chaîne. Une étape annulée
 *  n'a pas de choix : son déclarant passe. LDB 46 l.156 */
function appliquerLaDeclarationDeContreSort(get: Get, set: SetFn, step: CascadeStep): void {
  const choix: CounterDeclaration = step.chosen === 'solo' || step.chosen === 'soutenu' ? step.chosen : 'passer';
  const candidats = garanti(step.meta?.contreSort, step.id, 'candidats du Contre-sort');
  pousserLaSuiteDuContreSort(get, set, candidats.map((d) => (d.id === step.actorId ? { ...d, choix } : d)));
}

/** Les jets du Contre-sort que déclarent les `candidats` : un par candidat qui contre seul, un pour les unis, chacun avec
 *  les aides qui assistent l'un de ses `membres`. LDB 46 l.156, l.162 ; ADE3 71 l.11 */
function jetsDuContreSort(s: Jeu & CatalogueDeLaPartie, candidats: readonly DeclarationDeContreSort[], surLeDR?: LigneDuGroupe['surLeDR']): { jet: JetDuGroupe; membres: Combatant[]; aides: Combatant[] }[] {
  const porteur = ({ id }: DeclarationDeContreSort): Combatant => garanti(porteurParId(s, id), id, 'participant du Contre-sort');
  const seuls = candidats.filter((d) => d.choix === 'solo').map((d) => [porteur(d)]);
  const unis = candidats.filter((d) => d.choix === 'soutenu' && d.soutient === undefined).map(porteur);
  return [...seuls, ...(unis.length ? [unis] : [])].flatMap((membres) => {
    const aides = candidats.filter((d) => d.choix === 'soutenu' && membres.some((c) => c.id === d.soutient)).map(porteur);
    const jet = contreSortUni(membres, [...membres, ...aides].map((c) => c.id), s.catalogue, aides, surLeDR);
    return 'refus' in jet ? [] : [{ jet, membres, aides }];
  });
}

/** Les assistants à déclarer des jeteurs que composent les `candidats` déclarés : ceux qui ont leur Action
 *  (`assistantsLibres`) et que le jet admet encore (`aidesAdmises`), unis d'office quand aucun humain ne les tient.
 *  ADE3 71 l.11 ; LDB 12 l.198 */
function assistantsDuContreSort(s: Jeu & CatalogueDeLaPartie, candidats: readonly DeclarationDeContreSort[]): DeclarationDeContreSort[] {
  const cat = s.catalogue;
  return jetsDuContreSort(s, candidats).flatMap(({ jet, membres, aides }) => {
    const jeteur = garanti(membres.find((c) => c.id === jet.id), jet.id, 'jeteur du Contre-sort');
    const libres = assistantsLibres(s, jeteur, voieDuContreSort(cat)(jeteur)).filter((c) => !candidats.some((d) => d.id === c.id));
    return aidesAdmises([...membres, ...aides].map((c) => c.id), libres.map((c) => c.id), (ids) => contreSortUni(membres, ids, cat, [...aides, ...libres]))
      .map((id): DeclarationDeContreSort => ({ id, soutient: jeteur.id, ...(tenuParUnHumain(s, id) ? {} : { choix: 'soutenu' }) }));
  });
}

/** La bande des jeteurs du Contre-sort que déclarent les `candidats` : une rangée par jet (`jetsDuContreSort`), chacune
 *  opposée au Test d'Incantation figé et portant les DR de Dissipation de tout jet (`lignesDuTestDeMagie`) ;
 *  l'essai du Round consommé par chaque lanceur engagé, l'Action payée par chaque assistant (`payerLesActions`). Aucun
 *  jeteur, aucune bande. LDB 46 l.156, l.162 ; LDB 12 l.189 ; ADE3 71 l.11 */
function pousserLaBandeDuContreSort(get: Get, set: SetFn, candidats: readonly DeclarationDeContreSort[]): void {
  const s = get();
  const cat = s.catalogue;
  const pc = garanti(s.pendingCast, 'pendingCast', 'incantation contrée');
  const res = garanti(pc.result, pc.casterId, 'Test d’Incantation figé');
  const caster = garanti(porteurParId(s, pc.casterId), pc.casterId, 'lanceur du Sort contré');
  const spell = garanti(effectiveSpellOf(pc, caster, cat), pc.spellId, 'Sort contré');
  const env = magieDuLieu(s);
  const jets = jetsDuContreSort(s, candidats, (c) => lignesDuTestDeMagie(c, 'dissipation', 'toujours', { env, dissipe: spell }, cat));
  if (!jets.length) return;
  for (const { membres } of jets) for (const c of membres) c.dispelledThisRound = true;
  for (const { jet, aides } of jets) {
    if (!aides.length) continue;
    const entite = entiteDAction('dissipation');
    journaliser(get, set, payerLesActions(get, set, aides.map((c) => c.id), entite), 'information', { actorId: jet.id, entite });
  }
  set(touchActors(get()));
  pushBand(get, set, (index) => ({
    id: `${CONTRE_SORT_KIND}-${caster.id}-${index}`, kind: CONTRE_SORT_KIND, contexte: 'dissipation',
    meta: { opposed: { aT: castTestOf(res, cat), attackerId: caster.id, attackerName: nomDe(caster), test: { skill: castInfo(spell).skill } } },
    rows: jets.map(({ jet }) => ({
      id: jet.id, result: null, base: jet.base, ...(jet.mods ? { mods: jet.mods } : {}), ...(jet.modsDR ? { modsDR: jet.modsDR } : {}), ...cibleMesuree(jet), difficulty: jet.difficulty,
      teste: garanti(jet.teste, jet.id, 'ce que teste le Contre-sort'),
    })),
  }));
}

/** Applique le Contre-sort de la bande `step` : chaque rangée jetée traduite en issue (`counterspellOutcomeFrom`) contre
 *  le Test d'Incantation figé de son `meta.opposed` ; celle qui dissipe l'emporte, sinon celle de meilleur DR.
 *  LDB 46 l.156 ; VDM 02 l.184 */
function appliquerLeContreSort(get: Get, set: SetFn, step: CascadeStep): void {
  const s = get();
  const cat = s.catalogue;
  const policy = getTestPolicy(cat);
  const { aT } = garanti(step.meta?.opposed, step.id, 'Test d’Incantation figé');
  const issues = (step.participants ?? []).flatMap((p) => {
    const r = p.result;
    if (!estJete(r)) return [];
    const jeteur = garanti(porteurParId(s, p.id), p.id, 'jeteur du Contre-sort');
    const propre = p.forcee ? { ...r, forcee: true as const } : r;
    const counterT = hydrateTR({ ...propre, success: verdictNaturel(propre, policy), base: p.base }, cat);
    return [{ jeteur, out: counterspellOutcomeFrom(jeteur, counterT, aT, cat) }];
  });
  const retenue = issues.find((i) => i.out.dispelled) ?? maxBy(issues, (i) => i.out.counter.sl)?.item;
  if (retenue) applyCounterspellOutcome(get, set, retenue.jeteur, retenue.out);
}

type SouffleDuSort = NonNullable<SpellData['breathAttack']>;
type LigneDeSouffle = NonNullable<SouffleDuSort['types']>[number];

/** Durée d'un lancement au DR `sl` DU LANCER, SOURCE UNIQUE de ses effets, de sa zone et de son
 *  invocation : Rounds `base × mult + bonus`, sinon échéance d'horloge `base × mult`, `mult` sur la durée imprimée quand
 *  une option l'a changée (`valeurSurincantee`). LDB 47 l.15 ; #1695 ; LRCC 23 l.459-467. */
function dureeDuLancer(get: Get, caster: Combatant, spell: SortJoue, sl: number, mult = 1, bonusRounds = 0): Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'> {
  const { catalogue: cat, gameTime } = get();
  const facteur = facteurDesSorts(caster, spell, 'duree', cat);
  const enMinutes = (d: SortJoue['duration'] | undefined): number | null => {
    const minutes = d?.kind === 'rounds'
      ? valeurAuDR(d.value, caster, { issue: issueDeMarge(sl), drDIncantation: sl }, cat) * TIME_COST.combatRound
      : durationClockMinutes(d, caster, gameTime, sl, cat, spell.deDeDuree);
    return minutes == null ? null : minutes * facteur;
  };
  const base = enMinutes(spell.duration);
  if (base == null) return {};
  const imprimee = mult > 1 ? enMinutes(spell.initiales?.duration) ?? undefined : undefined;
  const minutes = valeurSurincantee(overcastSourceOf(spell), base, mult, cat, imprimee);
  return spell.duration?.kind === 'rounds'
    ? { defaultDurationRounds: minutes / TIME_COST.combatRound + bonusRounds }
    : { defaultUntilTime: gameTime + minutes };
}

/** Le dé que la durée du Sort `spell` attend encore. VDM 05 l.302 */
export const deDeLaDureeDu = (spell: SortJoue): DiceSpec | undefined =>
  (spell.duration?.kind === 'clock' && spell.deDeDuree === undefined ? spell.duration.de : undefined);

/** Pousse à la porte le dé de la durée du Sort `spell` de `caster`, une fois pour tout le lancer ; `garanti` : le lancer
 *  garanti que son applier (`dureeDuSort`) reprend, sinon l'incantation figée (`pendingCast`). VDM 05 l.302 */
export function pousserLeDeDeLaDuree(set: SetFn, caster: Combatant, spell: SortJoue, sortGaranti?: CascadeStepMeta['sortGaranti']): void {
  const spec = deDeLaDureeDu(spell);
  if (!spec) return;
  pushDie(set, {
    id: `dureeDuSort-${caster.id}`, kind: 'dureeDuSort', actorId: caster.id, icon: 'magie/puissance', spec,
    label: tr('sort.dureeDuSort', { sort: spell.label }),
    ...(sortGaranti ? { meta: { sortGaranti } } : {}),
  }, revealPurpose('sequence', false));
}

/** L'identité d'un lancement, marquée sur ce qu'il laisse, avec son NI pour un Sort, qui se dissipe. Elle
 *  porte la ZdE RÉSOLUE, lue par une aura de garde (Dôme, Bouclier anti-flèches) au lieu de la
 *  re-déclarer. LDB 46 l.158-160. */
function sourceDuSort(s: Jeu, spell: SortJoue, caster: Combatant, cat: Catalogue): NonNullable<OpsCtx['sourceSpell']> {
  const zdeDiam = zdeDiameterMeters(spell.target, caster, cat);
  return {
    spellId: spell.id, ...(castInfoIsPrayer(spell) ? {} : { ni: niSansFocalisation(spell, caster, magieDuLieu(s), cat) }), casterId: caster.id, label: spell.label,
    ...(zdeDiam != null ? { zde: { diametreM: zdeDiam, rayonM: zoneRadiusMeters(spell, caster, cat)! } } : {}),
  };
}

/** Ce qu'un lancement fixe pour UNE passe de son Flow. */
interface PasseDuLancer {
  /** DR du Test d'Incantation. */
  sl: number;
  /** DR du Test courant quand il n'est pas celui d'Incantation : la marge d'un Test opposé. */
  marge?: number;
  /** Le jet du lancer : sa Maladresse, son Incantation Critique (`incantationCritique`). LDB 46 l.26-34 */
  maladresse?: boolean;
  critique?: boolean;
  /** DR versés à l'option du Sort. CRB 070 l.77 */
  duree: Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'>;
  overcastDurationSteps?: number;
  /** DR alloués à l'option du Sort. LDB 47 l.17 */
  drDOption: number;
  chosenTableRolls?: number;
  sourceSpell?: OpsCtx['sourceSpell'];
  formeChoisie?: string;
  /** Localisation de la touche d'un Projectile. ISS 15 l.39 */
  location?: HitLocation;
  /** Blessures que la touche d'un Projectile inflige à la cible. CRB 071 l.87 */
  woundsDealt?: number;
  /** Centre de la zone visée. LDB 50 l.94 */
  centreDeZone?: OpsCtx['centreDeZone'];
}

/** Le contexte d'ops d'une passe de Flow de sort : SITE UNIQUE des passes cible, lanceur, Projectile
 *  et lancer garanti. Les crochets de Corruption viennent de `applyLeafOps`. */
function ctxDuLancer(get: Get, set: SetFn, caster: Combatant, spell: SortJoue, p: PasseDuLancer): OpsCtx {
  return {
    idNeuf: get().forgerUnId, caster, auteurId: caster.id, round: get().battle?.round, label: spell.label, now: get().gameTime, issue: issueDeMarge(p.marge ?? p.sl, p.maladresse), ...(p.critique ? { incantationCritique: true } : {}), drDIncantation: p.sl, drDOption: p.drDOption,
    overcastDurationSteps: p.overcastDurationSteps, chosenTableRolls: p.chosenTableRolls,
    ...p.duree,
    ...(p.sourceSpell ? { sourceSpell: p.sourceSpell } : {}), sourceSpellId: spell.id,
    source: { kind: castInfoIsPrayer(spell) ? 'priere' : 'sort', id: spell.id },
    ...(p.formeChoisie ? { formeChoisie: p.formeChoisie } : {}),
    ...(p.location ? { location: p.location, origineDuCoup: 'attaque' } : {}),
    ...(p.woundsDealt !== undefined ? { woundsDealt: p.woundsDealt } : {}),
    ...(p.centreDeZone ? { centreDeZone: p.centreDeZone } : {}),
    ...campAdvantageHooks(get), ...crochetDuSol(get, set),
  };
}

/** Un lancement sans pose de Zone ne reçoit que l'option de ciblage par défaut. */
function filtreHorsPoseDuSort(spell: SortJoue) {
  return choixDeCiblesDuSort(spell.target).length ? filtreDeCiblesDuSort(spell.target) : undefined;
}

/** Joue le Sort `lu` lancé au DR `sl` par `caster` sur `target`, sans option, le dé de sa durée tombé (`deDeDuree`) : le
 *  Flow par le walker (`runCastFlow`), une passe par côté (`spellFlowFor`), puis sa zone. Rend les lignes du journal,
 *  l'incantation tue. */
export function jouerLeSortLance(get: Get, set: SetFn, caster: Combatant, target: Combatant, lu: SpellData, sl: number, deDeDuree?: number): EntreeDuJournal[] {
  const spell: SortJoue = { ...choixDuLanceur(lu), ...(deDeDuree === undefined ? {} : { deDeDuree }) };
  const sourceSpell = sourceDuSort(get(), spell, caster, get().catalogue);
  const affects = filtreHorsPoseDuSort(spell);
  const cibleAdmise = !affects || evalCondition(affects, combatConditionCtx(target, { caster, now: get().gameTime, issue: issueDeMarge(sl) }, faitsDuLieu(get)));
  const centreDirect = centreDirectDeLaZone(spell, caster, target);
  const lignes = cibleAdmise
    ? runCastFlow(get, set, target, caster, spellFlowFor(spell.effects, 'target'),
      ctxDuLancer(get, set, caster, spell, { sl, drDOption: 0, duree: dureeDuLancer(get, caster, spell, sl), sourceSpell }))
    : [];
  if (spellOps(spell.effects, 'caster').length) {
    lignes.push(...runCastFlow(get, set, caster, caster, spellFlowFor(spell.effects, 'caster'),
      { ...ctxDuLancer(get, set, caster, spell, { sl, drDOption: 0, duree: dureeDuLancer(get, caster, spell, sl), sourceSpell }), victime: target }));
  }
  poserLaZoneDuSort(get, caster, spell, target, centreDirect, { paliers: 0, drs: { issue: issueDeMarge(sl), drDIncantation: sl, drDOption: 0 }, rounds: dureeDuLancer(get, caster, spell, sl).defaultDurationRounds ?? 1 }, lignes);
  return lignes;
}

/** Lancer GARANTI de l'Effet d'auteur `castSpell` `mode:'forcerLaReussite'` (#98) : aucun jet, DR = NI, le Sort joué par
 *  `jouerLeSortLance`, puis l'incantation garantie se dit. Le dé dû à la durée du Sort tombe d'abord
 *  (`pousserLeDeDeLaDuree`), qui reprend le lancer. */
function lancerLeSortGaranti(get: Get, set: SetFn, caster: Combatant, target: Combatant, spellId: string, deDeDuree?: number): EntreeDuJournal[] {
  const spell = resolveSpell(spellId, get().catalogue);
  if (!spell) return [];
  const joue: SortJoue = choixDuLanceur(spell);
  if (deDeDuree === undefined && deDeLaDureeDu(joue)) {
    pousserLeDeDeLaDuree(set, caster, joue, { casterId: caster.id, targetId: target.id, spellId });
    return [];
  }
  const sl = niSansFocalisation(joue, caster, magieDuLieu(get()), get().catalogue);
  return [...jouerLeSortLance(get, set, caster, target, spell, sl, deDeDuree), entreeDIncantation(caster, spell, { id: 'lance', dr: sl, garanti: true })];
}

/**
 * Exécute un sous-Flow de sort EN COMBAT via l'exécuteur UNIQUE `runCombatFlow` (after-aware) puis
 * RAMÈNE ses entrées de journal pour qu'`applyCast` les place INLINE dans son `logLines` (ordre du
 * journal de sort préservé).
 *
 * Pourquoi ce détour file→drain : `runCombatFlow` est le seul exécuteur qui porte la CONTINUATION
 * `after` d'un nœud `test` enfoui — un sort à Test interne (Lot 4) suspend alors en APPENDANT une étape
 * `testDeclenche` à la cascade `cast` active (openCastCascade), comme Critique/Maladresse de sort. Il
 * pousse son journal dans la file différée `pendingLogQueue` ; `drainPendingLog` la vide ici et rend ses
 * entrées — la file capte AUSSI les lignes des hooks profonds déclenchés par les ops du sort
 * (`onGainCondition` d'un ennemi → Mâchoires), donc elles ne sont plus orphelines.
 *
 * L'ENTITÉ PORTEUSE (`source: {kind:'spell', id}`) entre dans l'`opsCtx` ICI, une fois pour les trois
 * appelants : c'est elle que les `ActiveEffect` posés portent, et c'est d'elle que les `FlowTest`
 * authorés dans `spells.json` DÉRIVENT leur enjeu (#1262 V2 L6d) — « ce qui se joue » EST le sort. */
function runCastFlow(get: Get, set: SetFn, target: Combatant, caster: Combatant, flow: Flow, opsCtx: OpsCtx): EntreeDuJournal[] {
  const source = sourceDuCtx(opsCtx);
  const withSpell: OpsCtx = { ...opsCtx, ...(source ? { source } : {}) };
  // Le lancer est un geste délibéré : un effet certain sans objet sur cette cible se DIT, `applyOps` le tait.
  const certaines = certainFlowOps(flow);
  const sansObjet = certaines ? reussiteSansObjet(target, certaines, withSpell) : null;
  runCombatFlow({ get, set, target, caster, label: withSpell.label ?? nomDe(caster), opsCtx: withSpell }, flow);
  return [...(sansObjet ? [entreeSansObjet(target, sansObjet)] : []), ...drainPendingLog(get, set).map((e) => e.entree)];
}

/** L'ÉTAT DE FENÊTRE d'une touche de Projectile (#1508) — ce que l'appelant doit savoir pour décider
 *  s'il joue MAINTENANT ce qui suit la touche (le rebond d'« Attaques en chaîne ») ou s'il le laisse à
 *  la reprise. `appliquee` = la touche est close (y compris « rien à appliquer » : immunité de Domaine,
 *  DR retombé sous le NI, coup ignoré par une sauvegarde) ; les deux `suspendue-*` NOMMENT la fenêtre
 *  qui rendra la main (`suspendue-sauvegarde` : la sauvegarde, ou le Destin avant les Dégâts), et chacune porte la
 *  touche dans SA charge. */
type IssueDeTouche = 'appliquee' | 'suspendue-sauvegarde' | 'suspendue-deviation' | 'cible-absente';

/** Ce que rend l'application d'une touche : ses lignes de journal ET son état de fenêtre. */
interface ToucheAppliquee {
  issue: IssueDeTouche;
  lignes: EntreeDuJournal[];
  /** Les Blessures que la cible reçoit de la touche close. */
  blessures: number;
}

/** LA CLÔTURE d'une touche de Projectile, seul émetteur de son `ANIM_ATTACK`. LDB 46 l.30 ; LDB 18 l.17. */
function clore(get: Get, touche: ToucheDeProjectile, lignes: EntreeDuJournal[], resultat: CastResult & Partial<MissileResult>, critiques: number, blessures = 0): ToucheAppliquee {
  const result = { ...resultat, critiques };
  if (get().battle) bus.emit(EVT.ANIM_ATTACK, { from: touche.de, to: touche.targetId, result, kind: 'spell', projectile: true, spell: touche.spell.id, defense: 'aucune' });
  return { issue: 'appliquee', lignes, blessures };
}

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
  // La touche dans le vocabulaire partagé des touches (`AttackResult`) : l'attaque est MAGIQUE, elle n'a pas d'arme.
  let coup: AttackResult = {
    hit: true, attackerRoll: mres.roll ?? 0, netSL: 0, critical: false,
    advantageTo: null, defenderDefeated: false, issue: mres.issue,
    ...(mres.location ? { location: mres.location } : {}),
    ...(mres.damage != null ? { damage: mres.damage } : {}),
    ...(mres.woundsLost != null ? { woundsLost: mres.woundsLost } : {}),
    ...(mres.incidents ? { incidents: mres.incidents } : {}),
    ...(incomingDamageNullified(cible, caster, true, get().catalogue) ? { sansPrise: 'ethere' as const } : {}),
    ...(mres.degatsTransferes ? { degatsTransferes: true } : {}),
    ...(ch.critLocation ? { critLocation: ch.critLocation } : {}),
  };
  // Une RÉ-ENTRÉE de fenêtre de Critique porte la touche déjà passée par les sauvegardes.
  if (!ch.critiques) {
    // Sauvegardes « après la touche » — MÊME registre ordonné que le coup physique
    // (`noyau/combat/hitModifiers`), et c'est SON site unique : Démoniaque/Protection (LDB 85 l.98),
    // Dôme (LDB 47 l.410, qui nomme les attaques magiques), Martyr.
    // La décision d'une fenêtre déjà tranchée voyage sur la touche (`ch.sauvegarde`, `ch.destin`, `ch.absorption`), que la fenêtre suivante
    // emporte : aucun dé ni choix ne se rejoue à la reprise.
    const apresModifiers = runHitModifiers({
      get, set, attacker: caster, target: cible, attaque: 'magique', differe: false,
      res: { ...coup, ...(ch.sauvegarde ? { sauvegarde: ch.sauvegarde } : {}), ...(ch.destin ? { destin: ch.destin } : {}),
        ...(ch.absorption !== undefined ? { absorption: ch.absorption } : {}) },
      ouvrirSauvegarde: (seuils) => { pousserSauvegarde(set, cible.id, seuils, { mode: 'projectile', touche: ch }); },
      ouvrirAbsorption: (absorption) => { pousserAbsorption(set, cible.id, absorption, { mode: 'projectile', touche: ch }); },
      seuilsDuSort: seuilsContreLeSort(cible, spell, get().catalogue),
      ouvrirLeDestin: () => {
        ouvrirLaFenetreDuDestin(get, set, { heroId: cible.id, source: 'avantLesDegats', suite: { mode: 'projectile', touche: ch }, cause: { genre: 'coup', assaillantId: caster.id } });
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
  // LDB 18 l.53 ; LDB 63 l.32 ; LDB 46 l.30.
  const avecLaLigne = (applique: AttackResult): EntreeDuJournal[] => [
    ...(ch.critWound && !applique.critiques ? [entreeDIncantation(caster, spell, issueDuJetDIncantation(spell, mres, 'critique', get().catalogue))] : []),
    coupApplique(applique),
    ...lignes,
  ];
  // LDB 85 l.98 ; LDB 47 l.410.
  if (!toucheNonIgnoree(coup)) return clore(get, ch, avecLaLigne(coup), mres, 0);
  const currentBefore = cible.wounds.current;
  acquerirLesCorruptions(get, set, cible.id);
  const avantLeCoup = instantaneAvantLeCoup(cible); // LDB 17 l.32
  const suspendreSesEtapes = releverLesEtapesDuCoup(get, set, cible.id, avantLeCoup);
  let loc = mres.location ?? 'corps';
  let blessures = 0;
  let infligees = 0;
  // LDB 43 l.107 ; LDB 14 l.3.
  if (toucheAvecPrise(coup) && (mres.woundsLost || mres.degatsTransferes || plaieSurDegats(cible, loc, coup))) {
    const touche: ToucheDeProjectile = { ...ch, mres };
    const suspendu: CoupSuspendu = { mode: 'projectile', touche };
    const planifie = planifierLesCritiques(get, set, {
      attacker: caster, target: cible, coup: suspendu, decides: ch.critiques ?? [],
    });
    if (!planifie) return { issue: 'suspendue-deviation', lignes, blessures: 0 };
    const { plan, compte } = planifie;
    loc = compte.lieu;
    blessures = compte.compte.blessures;
    const ctx: DeviationCtx = { attackerId: caster.id, attackerKind: caster.kind, weapon: spell.label, coup: suspendu, woundsDealt: blessures };
    lignes.push(...preEncaisser(cible, loc, blessures, suspendu, caster.id, critiqueDeMagie(get(), ctx, cible), get().catalogue));
    infligees = appliquerLesCritiques({
      get, set, target: cible, compte, plan, log: lignes, auteur: caster, avantLeCoup, roll: mres.roll ?? 0, ctx,
      apres: apresLeCritiqueDe({ get, set, auteur: caster, cible, lieu: loc, log: lignes, ctx }),
    }).infligees;
    const consequences: Applique = [];
    if (cible.wounds.current <= 0 && !cible.dead) applyZeroWounds(cible, caster.id, consequences, get().catalogue); // LDB 18 l.15
    lignes.push(...consequences);
  }
  const infligeesALaCible = Math.min(blessures, currentBefore);
  // Effets ADDITIONNELS d'un Projectile sur la cible (« Grands feux d'U'Zhul » : +2 En flammes, À
  // Terre ; « Drain » : soigne le lanceur) — lus depuis `spell.effects` (Flow éditable, feuilles
  // `on:'target'`).
  const dureeDeLaTouche = (): Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'> => {
    const { mult, bonusRounds } = overcastDurationParts(overcastSourceOf(spell), ch.overcastDurationSteps ?? 0, get().catalogue);
    return dureeDuLancer(get, caster, spell, mres.sl, mult, bonusRounds);
  };
  if (spellOps(spell.effects, 'target').length) {
    // Surincantation de DURÉE sur un PROJECTILE (#1695) : la touche transporte les pas alloués
    // (`ch.overcastDurationSteps`) — la règle se relit à sa SOURCE UNIQUE (`overcastDurationParts`),
    // appliquée par `dureeDuLancer` comme dans la branche non-projectile. Sans elle, les effets
    // durables d'un Projectile (dont ses États PORTÉS) ignoraient les DR dépensés sur la Durée.
    lignes.push(...runCastFlow(get, set, cible, caster, spellFlowFor(spell.effects, 'target'), ctxDuLancer(get, set, caster, spell, {
      sl: spellSLFor(mres.sl, cible, ch.zoneTalentMod, get().catalogue), duree: dureeDeLaTouche(),
      overcastDurationSteps: ch.overcastDurationSteps, drDOption: ch.drDOption, chosenTableRolls: ch.chosenTableRolls,
      sourceSpell: ch.sourceSpell, critique: incantationCritique(mres, spell, get().catalogue), formeChoisie: ch.formeChoisie, location: loc, woundsDealt: infligeesALaCible,
    })));
  }
  // Les ops du lanceur que mesurent les Blessures infligées se jouent touche par touche. LDB 48 l.512, l.570 ; CRB 071 l.87
  const opsDuDrain = spellOps(spell.effects, 'caster').filter((o) => o.op === 'lifeSteal' || o.op === 'gainFocus');
  if (opsDuDrain.length) lignes.push(...applyOps(caster, opsDuDrain, { idNeuf: get().forgerUnId, caster, auteurId: caster.id, catalogue: get().catalogue, label: spell.label, woundsDealt: infligeesALaCible, sourceSpellId: spell.id, source: { kind: 'sort', id: spell.id } }));
  // Interruption de Focalisation : un Projectile magique blesse aussi un focaliseur (LDB 46 l.144).
  if (blessures) checkFocusInterruption(get, set, cible);
  lignes.push(...riderDesAttributs(get, set, caster, spell, cible, () => ({ ...dureeDeLaTouche(), sourceSpellId: spell.id, ...(ch.sourceSpell ? { sourceSpell: ch.sourceSpell } : {}) }), loc));
  suspendreSesEtapes();
  return clore(get, ch, avecLaLigne({ ...coup, location: loc, woundsLost: blessures, critiques: infligees }), { ...mres, location: loc, woundsLost: blessures }, infligees, blessures);
}

/** La nouvelle Localisation d'une touche de Projectile sur `cible` est-elle due à sa naissance (`relanceLaLocalisation`) ?
 *  LDB 18 l.53, l.55 ; AA 07 l.25, l.32 ; #1595 c.6226467544. */
function nouvelleLocalisationDuProjectile(touche: ToucheDeProjectile, cible: Combatant, cat: Catalogue): Pick<ToucheDeProjectile, 'critLocation'> {
  const coup = { coupCritique: causeDuProjectile(touche), prise: true, current: cible.wounds.current };
  return { critLocation: relanceLaLocalisation(cible, coup, undefined, cat) ? 'aTirer' : undefined };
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
  const mres = atteinte.drMod !== 0
    ? evaluateMissile(caster, cible, spell, { ...touche.mres, zoneSpellDRMod: touche.zoneTalentMod }, touche.mres.location, touche.overcastDamageSteps, get().catalogue)
    : touche.mres;
  const appliquee = dansUnEvenement(() => appliquerToucheDeProjectile(get, set, { ...touche, mres, ...nouvelleLocalisationDuProjectile(touche, cible, get().catalogue) }), true);
  return { ...appliquee, lignes: [...atteinte.lignes, ...appliquee.lignes] };
}

/** Ce qui retient le Sort `spell` de `caster` d'atteindre `cible`, FILTRE UNIQUE par cible de tout lancement, Projectile
 *  ou non : la portée que seule une option non prise atteignait (`horsDePortee`, CRB 072 l.150), le contact manqué (`contactManque`, LDB 46 l.105), l'opposition remportée (`resiste`), la Prière interdite (LDB 40 l.64), l'immunité de Domaine (VDM 13 l.24,
 *  l.61 ; ZI 08 l.28), le NI sous la Résistance à la Magie (LDB 85 l.302 ; LDB 10 l.1026 ; LDB 46 l.24). Rend ses lignes
 *  et le modificateur de DR de la Résistance ; une cible qu'il n'atteint pas n'a ni effet ni fenêtre de Destin. #6166 */
function atteinteDuSort(
  get: Get, caster: Combatant, spell: SpellData, cible: Combatant,
  p: { mres: Pick<CastResult, 'sl' | 'niRequired' | 'resistance'>; zoneTalentMod: number; resiste?: boolean; contactManque?: boolean; horsDePortee?: boolean },
): { atteint: boolean; lignes: EntreeDuJournal[]; drMod: number } {
  const cat = get().catalogue;
  const sans = (lignes: EntreeDuJournal[]) => ({ atteint: false, lignes, drMod: 0 });
  if (p.horsDePortee) return sans([entreeDeSansObjet(nomDe(cible), { motif: 'sortTropCourt', sort: spell.id })]);
  if (p.contactManque) return sans([entreeDeSansObjet(nomDe(cible), { motif: 'contactManque', sort: spell.id })]);
  if (p.resiste) return sans([entreeDeSansObjet(nomDe(cible), { motif: 'sortResiste', sort: spell.id })]);
  if (prayerBannedOn(cible, caster, spell, cat)) return sans([entreeDeSansObjet(nomDe(cible), { motif: 'priereInterdite', sort: spell.id })]);
  if (immuneToSpellDomain(cible.traits, domaineDuLancement(caster, spell, cat), cat)) return sans([entreeDeSansObjet(nomDe(cible), { motif: 'immuniteAuDomaine', sort: spell.id })]);
  const drMod = spellDRModFor(cible, p.zoneTalentMod, cat);
  const lignes = drMod === 0 ? [] : [entreeDEtapeDuSort({ etape: 'resistanceALaMagie', cible: { id: cible.id, nom: nomDe(cible) }, reduction: -drMod })];
  const sous = sousLeNi(p.mres, cible, p.zoneTalentMod, cat);
  if (!sous) return { atteint: true, lignes, drMod };
  return sans([...lignes, entreeDeSansObjet(nomDe(cible), { motif: 'sortSousLeNi', sort: spell.id, ...sous })]);
}

/** Les riders « à la touche » des attributs du lancement sur `cible` (`effetsDesAttributs`), un effet du Sort : joués par
 *  l'application par cible, une fois sa touche non ignorée. LDB 48 ; LRCC 23 l.105 ; LDB 85 l.98 ; CRB 025 l.25 ; CRB 074 */
function riderDesAttributs(get: Get, set: SetFn, caster: Combatant, spell: SpellData, cible: Combatant, sort: NonNullable<TriggerCtx['sort']>, lieu: HitLocation = 'corps'): EntreeDuJournal[] {
  return applyTriggeredEffects(get, caster, effetsDesAttributs(caster, spell, get().catalogue), 'onHit', { victim: cible, location: lieu, set, sort });
}

/**
 * UN SORT NON PROJECTILE APPLIQUÉ À UNE CIBLE qu'il atteint (`atteinteDuSort`), jumeau d'`appliquerToucheDeProjectile` :
 * RÉ-ENTRANT, la reprise du dé qui le fait échouer (ADE II 04 l.479) et celle du Destin le rappellent avec leur décision
 * (`SortSurLaCible.sauvegarde`, `SortSurLaCible.destin`). Un sort offensif
 * (`spellIsOffensive`) est une attaque contre la cible : son Destin s'offre avant les effets, et nié le sort n'en a aucun
 * sur elle. Puis les effets `target`, le Coup Critique d'une Incantation critique et le rider de Domaine.
 * CRB 025 l.25 ; CRB 071 l.153 ; CRB 067 l.13 ; LDB 46 l.30 ; LDB 18 l.21 ; #6166
 */
function appliquerLeSortSurCible(get: Get, set: SetFn, caster: Combatant, cible: Combatant, s: SortSurLaCible): EntreeDuJournal[] {
  const spell = s.spell;
  if (s.sauvegarde?.sauve) return [entreeDeSansObjet(nomDe(cible), { motif: 'sortDejoue', sort: spell.id })];
  const seuils = s.sauvegarde || cible.dead ? [] : seuilsContreLeSort(cible, spell, get().catalogue);
  if (seuils.length) {
    pousserSauvegarde(set, cible.id, seuils, { mode: 'sort', sort: s });
    return [];
  }
  if (!cible.dead && spellIsOffensive(spell, get().catalogue)) {
    const destin = destinAvantLesDegats(cible, s.destin, get().catalogue);
    if (destin === 'offert') {
      ouvrirLaFenetreDuDestin(get, set, { heroId: cible.id, source: 'avantLesDegats', suite: { mode: 'sort', sort: s }, cause: { genre: 'coup', assaillantId: caster.id } });
      return [];
    }
    if (destin === 'nie') return [{ sorte: 'coup', issue: issueNiee(caster, cible, { id: spell.id }) }];
  }
  acquerirLesCorruptions(get, set, cible.id);
  const avantLeCoup = s.critWound ? instantaneAvantLeCoup(cible) : null; // LDB 17 l.32
  const suspendreSesEtapes = avantLeCoup && releverLesEtapesDuCoup(get, set, cible.id, avantLeCoup);
  const lignes = runCastFlow(get, set, cible, caster, spellFlowFor(spell.effects, 'target'), ctxDuLancer(get, set, caster, spell, {
    sl: s.sl, ...(s.marge != null ? { marge: s.marge } : {}), duree: s.duree, overcastDurationSteps: s.overcastDurationSteps, drDOption: s.drDOption,
    chosenTableRolls: s.chosenTableRolls, sourceSpell: s.sourceSpell, critique: s.critique, formeChoisie: s.formeChoisie,
  }));
  // LDB 46 l.30 ; LDB 18 l.21
  if (avantLeCoup && cible.wounds.current < avantLeCoup.wounds.current) applyCoupCritiqueSec(get, set, cible, s.roll, 'incantation-critique', { attackerId: caster.id, weapon: spell.label, sourceSpellId: spell.id }, lignes, caster, avantLeCoup);
  lignes.push(...riderDesAttributs(get, set, caster, spell, cible, () => ({ ...s.duree, sourceSpellId: spell.id, ...(s.sourceSpell ? { sourceSpell: s.sourceSpell } : {}) })));
  suspendreSesEtapes?.();
  return lignes;
}

type OpDeChaine = Extract<GameOp, { op: 'chain' }>;
/** L'op `chain` du Sort, jouée par le lanceur. LDB 47 l.340 ; CRB 070 l.467 */
const opDeChaine = (spell: Pick<SortJoue, 'effects'>): OpDeChaine | undefined => spellOps(spell.effects, 'caster').find((o): o is OpDeChaine => o.op === 'chain');

/** Les distances, en cases, que respecte chaque rebond : depuis la cible précédente, et depuis le lanceur (`null` : libre). */
function mesuresDuRebond(get: Get, caster: Combatant, spell: SortJoue, chaine: OpDeChaine): Pick<RebondDeChaine, 'hopTiles' | 'initialRange'> {
  const { scene, catalogue } = get();
  return {
    hopTiles: porteeEnCases(Math.max(0, valeurSansTirage(chaine.hopMeters, caster, catalogue)), echelleDe(scene)),
    initialRange: chaine.dansLaPortee ? spellRangeTiles({ ...spell, range: (spell.initiales ?? spell).range }, caster, echelleDe(scene), catalogue) : null,
  };
}

/** La cible du prochain rebond : la plus proche de `prev`, de tout camp, ni touchée ni le lanceur. LDB 47 l.340 ; CRB 070 l.467 */
function prochainRebond(get: Get, caster: Combatant, prev: Combatant, touchees: readonly string[], mesures: Pick<RebondDeChaine, 'hopTiles' | 'initialRange'>): Combatant | undefined {
  const { battle, scene, catalogue } = get();
  const depuisPrev = (c: Combatant): number => distanceDeCombat(scene, prev, c, catalogue);
  return (battle?.combatants ?? [])
    .filter((c) => c.id !== caster.id && !touchees.includes(c.id) && !isOutOfAction(c, catalogue) && c.pos && depuisPrev(c) <= mesures.hopTiles
      && (mesures.initialRange == null || distanceDeCombat(scene, caster, c, catalogue) <= mesures.initialRange))
    .sort((a, b) => depuisPrev(a) - depuisPrev(b))[0];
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
    const touchee = prev.dead ? { ...prev, wounds: { ...prev.wounds, current: 0 } } : prev;
    if (!evalCondition(rebond.si, combatConditionCtx(touchee, { caster, now: get().gameTime, blessuresRecues: recues, catalogue: get().catalogue }), get().catalogue)) break;
    const next = prochainRebond(get, caster, prev, hitIds, rebond);
    if (!next) break;
    // « infligeant de nouveau les mêmes Dégâts » : le jet ORIGINAL du lancement, ré-évalué CONTRE cette
    // cible — le résultat déjà atténué de la précédente (Résistance à la Magie, loc de Critique) la
    // contaminerait. La cible d'un rebond est HORS de la zone du lancement : elle est SA propre zone.
    if (rebond.degatsParSaut) spell = { ...spell, damage: (spell.damage ?? 0) + rebond.degatsParSaut };
    const contre = sousLaResistance(rebond.res, [next], spell, get().catalogue);
    const r2 = evaluateMissile(caster, next, spell, contre.res, undefined, touche.overcastDamageSteps, get().catalogue);
    lignes.push(entreeDEtapeDuSort({ etape: 'rebond', sort: { id: spell.id }, cible: { id: next.id, nom: nomDe(next) } }), ...contre.lignes);
    hitIds = [...hitIds, next.id];
    const maillon = appliquerTouchePourCible(get, set, next, {
      ...touche, spell, de: prev.id, targetId: next.id, mres: r2, zoneTalentMod: talentSpellDRMod(next, get().catalogue),
      rebond: { ...rebond, bounce: bounce + 1, hitIds },
    });
    lignes.push(...maillon.lignes);
    if (maillon.issue !== 'appliquee') return lignes; // la reprise de cette fenêtre jouera le reste
    recues = maillon.blessures;
    prevId = next.id;
  }
  return lignes;
}

/** Applique un résultat d'incantation DÉJÀ obtenu (mute caster/cibles, consomme l'Action). `targets`
 *  peut être vide. Le centre d'une ZdE posée vient de `extras.pose` (LDB 47 l.28). */
export function applyCast(
  get: Get,
  set: SetFn,
  caster: Combatant,
  ciblesDuLancer: readonly Combatant[],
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
    optionsDeSurincantation?: PendingCast['optionsDeSurincantation'];
    chosenTableRolls?: number;
    formeChoisie?: string;
    opposedOutcome?: Record<string, { resisted: boolean; margin: number }>;
    contacts?: PendingCast['contacts'];
    localisations?: PendingCast['localisations'];
    objetsVises?: PendingCast['objetsVises'];
    pose?: Required<PoseDeZone>;
    rituel?: RituelEnCours;
    /** Ceux qui ont soutenu le Test, chacun pour son Action (`payerLesActions`). ADE3 71 l.11 */
    aidants?: readonly string[];
  },
) {
  const suitesAvant = comptePorteursDeSuite(get());
  const rituel = extras?.rituel;
  const degatsDOption = slBonus({ drDOption: extras?.drDOption ?? 0 }, sort.damagePerSL); // LDB 51 l.17
  const spell = degatsDOption ? { ...sort, damage: (sort.damage ?? 0) + degatsDOption } : sort;
  const battle = get().battle; // null = incantation HORS COMBAT (couture D) : même applyCast, sortie journal
  if (res.cast && spellIsOffensive(spell, get().catalogue)) for (const cible of ciblesDuLancer) leverParLaTrahison(get, set, caster, cible);
  const reserveServie = reserveDeFocalisation(caster, spell, magieDuLieu(get()), get().catalogue, rituel?.niMods) > 0;
  const composantEngage = reserveServie && caster.focus?.spell === spell.id && !!caster.focus.composant; // LDB 46 l.111-113
  // La réserve est consommée au lancement, avant toute touche ; celle d'un Rituel finit avec lui. LDB 46 l.132 ; VDM 02 l.133 ; CRB 070 l.59
  if (rituel || lancerVideLaReserve(caster, spell, magieDuLieu(get()), get().catalogue)) caster.focus = undefined;
  const affects = extras?.pose ? undefined : filtreHorsPoseDuSort(spell);
  const targets = affects
    ? ciblesDuLancer.filter((c) => evalCondition(affects, combatConditionCtx(c, { caster, now: get().gameTime, issue: issueDeMarge(spellSLFor(sousLaResistance(res, [c], spell, get().catalogue).res.sl, c, undefined, get().catalogue)) }, faitsDuLieu(get))))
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
  const contactManque = (t: Combatant): boolean => extras?.contacts?.[t.id]?.touche === false;
  const porteeSansOption = battle && !sort.initiales && optionsDePortee(caster, sort, get().catalogue).length ? porteeDuSort(caster, sort, echelleDe(get().scene), get().catalogue) : null;
  /** La cible qu'une option de Portée, non prise, admettait au ciblage. */
  const horsDePortee = (t: Combatant): boolean => porteeSansOption !== null && !!caster.pos && !!t.pos && distanceDeCombat(get().scene, caster, t, get().catalogue) > porteeSansOption;
  /** La Localisation qu'un Test de contact donne au Projectile, `undefined` sans lui. VDM 02 l.99-101 */
  const lieuDuContact = (t: Combatant): HitLocation | undefined => {
    const contact = extras?.contacts?.[t.id];
    return contact && hitLocationByShape(reverseRoll(contact.jet), t.bodyShape, get().catalogue);
  };
  const { cibleObjet } = spell;
  const objets = new Map(!cibleObjet ? [] : targets.flatMap((t): [string, ObjetVise][] => {
    const possibles = objetsDeMetal(t, cibleObjet, get().catalogue);
    const vise = possibles.find((o) => o.uid === extras?.objetsVises?.[t.id]) ?? possibles[0];
    return vise ? [[t.id, vise]] : [];
  }));
  const frappees = missile ? targets.filter((t) => projectileFrappe(caster, spell, t, get().gameTime, get().catalogue) && (!spell.cibleObjet || objets.get(t.id)?.porte)) : [];
  const [premiere, ...autres] = frappees;
  const lieuDe = (t: Combatant): HitLocation | undefined => extras?.localisations?.[t.id] ?? lieuDuContact(t);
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
  const impactPose = !!spell.impactDiffere && res.cast && !!extras?.pose?.cases; // CRB 071 l.237-239 ; LDB 48 l.147-149
  const centreDirect = centreDirectDeLaZone(spell, caster, ancre);
  // Un impact différé n'affecte personne avant sa chute (`faireTomberLImpact`). CRB 115 l.174 ; CRB 021 l.394
  const voisins = spell.voisins ? voisinsDeLaZone(get, caster, spell, centreDirect, targets, extras?.overcastZoneSteps ?? 0) : [];
  const resistance = sousLaResistance(res, impactPose ? [] : [...targets, ...voisins], spell, get().catalogue);
  if (resistance.res !== res) res = premiere ? evaluer(premiere, resistance.res) : resistance.res;
  const portee: PorteeDuSort = { sl: res.sl, niRequired: res.niRequired, resistance: res.resistance, zoneTalentMod: zoneTalentSpellDRMod(targets, get().catalogue), cibles: targets.map((t) => t.id) };
  const zoneMod = (t: Combatant): number => modDeZoneContre(portee, t, get().catalogue);
  /** DR du Sort tel que le subit `t` — lu par les Flows, les zones, l'invocation, le NI. */
  const slFor = (t: Combatant): number => drDuSortContre(portee, t, get().catalogue);

  const isSort = !castInfoIsPrayer(spell);
  const sourceSpell = sourceDuSort(get(), spell, caster, get().catalogue);
  // LDB 46 l.28-32, l.156 ; VDM 02 l.52-56
  const critique = incantationCritique(res, spell, get().catalogue);
  const effetCritique = critique && !res.dispelled ? critChoice : undefined;
  // Axe Dégâts de la Surincantation (`VDM 02 l.198`) : le résultat FIGÉ au jet (`pc.result`) ignorait
  // l'allocation (encore à venir) — on la reverse ici, avant tout autre recalcul de Projectile.
  if (premiere && res.cast && (overcastDamageSteps > 0 || degatsDOption > 0 || lieuDe(premiere) || premiere !== ancre || spell.initiales)) res = evaluer(premiere, res);
  const full = effetCritique === 'puissance' ? applyFullPower(res) : res;
  // LDB 46 l.31 ; VDM 02 l.55 ; CRB 070 l.16
  const puissanceTotale = full !== res;
  if (puissanceTotale) res = premiere ? evaluer(premiere, full) : full;
  if (missile && !premiere) res = { ...res, issue: undefined, hit: false };
  // LDB 46 l.28-32
  const entree = res.dispelled || (res.issue && (!effetCritique || effetCritique === 'critique'))
    ? null
    : entreeDIncantation(caster, spell, puissanceTotale ? { id: 'puissanceTotale' } : issueDuJetDIncantation(spell, res, effetCritique, get().catalogue));
  const logLines: EntreeDuJournal[] = [...resistance.lignes, ...(entree ? [entree] : [])];
  if (res.cast && !targets.length) logLines.push(entreeDeSansObjet(dataLabel(spell.label), { motif: 'zoneSansCible' })); // LDB 47 l.28
  // Le prix des options prises, avant les effets du Sort. LDB 47 l.17
  for (const { prix, source } of res.cast && !res.dispelled ? groupesPris(optionsDuLancement(caster, spell, get().catalogue), extras?.optionsDeSurincantation, drDOption) : []) {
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
  const optsDuSort = optionsDuContrecoup(sortDuDomaine, componentUsed, get().catalogue);
  const jetReussi = evaluateTest(res.roll, cibleBrute(res), undefined, getTestPolicy(get().catalogue)).success;
  const echecApresFocalisation = reserveServie && incantationFocaliseeEchouee(res, get().catalogue);
  const absorbeeParLeTalent = critique ? sourceDeLaCapacite(caster, 'castNoMiscastOnDouble', get().catalogue) : undefined;
  if (absorbeeParLeTalent) logLines.push(entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee', par: absorbeeParLeTalent }));
  // LDB 46 l.28, l.85, l.132
  const propre = isSort && ((critique && !absorbeeParLeTalent) || res.isFumble || echecApresFocalisation) ? 'mineure' : null;
  const tirages = tiragesDImparfaite(
    { propre, roll: res.roll, reussi: jetReussi, influence: isSort && !res.sansTest && castNearCorruption(get, caster), sorcellerie: isSort && optsDuSort.sorceryCorruption, composant: componentUsed }, get().catalogue,
  );
  /** Contrecoup de CE lancement : les cibles de l'incantation reçoivent les `targetOps` de la ligne
   *  tirée (« vos cibles », LDB 40 l.64), sous la divinité de la Prière (`diviniteDeLaPriere`, #6733). */
  const divinite = diviniteDeLaPriere(caster, spell.id, get().catalogue);
  const inscription = spell.inscription === undefined ? undefined : { uid: spell.inscription, sort: { id: spell.id } };
  const imparfaites = new Set<ReturnType<typeof declencherLImparfaite>['issue']>();
  const contrecoup = (severity: MiscastSeverity, opts: OptionsDeLImparfaite = {}): EntreeDuJournal[] => {
    const { lignes, issue } = declencherLImparfaite(get, set, caster, severity, { ...opts, targetIds: targets.map((t) => t.id), ...(divinite ? { divinite } : {}), ...(inscription ? { inscription } : {}) });
    imparfaites.add(issue);
    return lignes;
  };
  // LDB 46 l.123-125
  if (battle && isSort && domaine && res.cast) {
    const marks = battle.domainCasts ?? [];
    if (ancre && marks.some((m) => m.targetId === ancre.id && m.domain === domaine)) {
      const gain = campGain(get, caster, 1, 'sortDuMemeDomaine');
      if (gain) logLines.push(entreeDeFait(caster, gain, { entite: { kind: 'domaine', id: domaine } }));
    }
    // « visée » LDB 46 l.123 ; « affectée » VDM 02 l.126
    const marquees = regleActive('magie-vdm-incantation', get().catalogue) ? targets.filter((t) => !contactManque(t)) : targets;
    battle.domainCasts = [...marks, ...marquees.map((t) => ({ targetId: t.id, domain: domaine }))];
  }

  const poserLaZone = (): void => {
    if (!res.cast || res.dispelled) return;
    poserLaZoneDuSort(get, caster, spell, ancre, centreDirect, {
      pose: extras?.pose,
      paliers: extras?.overcastZoneSteps ?? 0,
      drs: { issue: issueDeMarge(!extras?.pose && ancre ? slFor(ancre) : res.sl), drDIncantation: res.sl, drDOption },
      rounds: dureeDuLancer(get, caster, spell, res.sl, durationMult, durationBonusRounds).defaultDurationRounds ?? 1,
    }, logLines);
  };

  /** Les effets `target` du sort sur `t`, sans touche : l'opposition résolue dans la modale y fait résister la cible qui l'a
   *  emportée, sinon les ops portent sur sa marge de DR. */
  const appliquerSansTouche = (t: Combatant, sort: SortJoue = spell): void => {
    const opp = extras?.opposedOutcome?.[t.id];
    const atteinte = atteinteDuSort(get, caster, sort, t, { mres: res, zoneTalentMod: zoneMod(t), resiste: opp?.resisted, contactManque: contactManque(t), horsDePortee: horsDePortee(t) });
    logLines.push(...atteinte.lignes);
    if (!atteinte.atteint) return;
    logLines.push(...appliquerLeSortSurCible(get, set, caster, t, {
      casterId: caster.id, targetId: t.id, spell: structuredClone(sort), roll: res.roll, sl: slFor(t), ...(opp ? { marge: opp.margin } : {}),
      duree: dureeDuLancer(get, caster, spell, res.sl, durationMult, durationBonusRounds), overcastDurationSteps, drDOption, ...(chosenTableRolls != null ? { chosenTableRolls } : {}),
      ...(extras?.formeChoisie ? { formeChoisie: extras.formeChoisie } : {}), ...(sourceSpell ? { sourceSpell } : {}),
      critWound: effetCritique === 'critique' && sort === spell, ...(critique ? { critique } : {}), // LDB 46 l.26-32
    }));
  };
  /** Les autres cibles de la Zone jouent leur propre touche. LDB 48 l.252 ; CRB 071 l.207 */
  const toucherLesVoisins = (toucher: (t: Combatant, sort: SortJoue) => void): void => {
    if (!res.cast || res.dispelled || !spell.voisins) return;
    const sort = sortDesVoisins(spell, spell.voisins);
    for (const t of voisins) toucher(t, sort);
  };

  if (impactPose) poserLImpact(get, caster, spell, garanti(extras?.pose, spell.id, 'point visé'), {
    res, critWound: effetCritique === 'critique', overcastDamageSteps, overcastDurationSteps, drDOption, ...(sourceSpell ? { sourceSpell } : {}),
  }, { zone: extras?.overcastZoneSteps ?? 0, range: 0 }, logLines);

  if (missile) {
    // Touche d'un Projectile : application des Blessures + Critique (choix/overkill).
    /** LA TOUCHE telle qu'elle voyage — bâtie ICI pour les sites de cible (initiale, cible supplémentaire de
     *  Surincantation, autre cible de la Zone, maillon de rebond), jamais recomposée à la reprise. */
    const toucheDe = (t: Combatant, mres: CastResult & Partial<MissileResult>, rebond?: RebondDeChaine): ToucheDeProjectile => ({
      casterId: caster.id, de: caster.id, targetId: t.id, spell: structuredClone(spell), mres, zoneTalentMod: zoneMod(t), // #2097
      critWound: effetCritique === 'critique', // LDB 46 l.30
      overcastDamageSteps, overcastDurationSteps, drDOption,
      ...(chosenTableRolls != null ? { chosenTableRolls } : {}),
      ...(extras?.formeChoisie ? { formeChoisie: extras.formeChoisie } : {}),
      ...(sourceSpell ? { sourceSpell } : {}),
      ...(contactManque(t) ? { contactManque: true } : {}),
      ...(rebond ? { rebond } : {}),
    });
    // LDB 47 l.340 ; CRB 070 l.467 : déclaré ici sur la touche initiale, joué par `jouerLeRebond` une fois la touche close.
    const chainOp = opDeChaine(spell);
    const rebond: RebondDeChaine | undefined = chainOp && res.cast && battle && caster.pos && premiere
      ? {
        hitIds: targets.map((t) => t.id), bounce: 0,
        maxBounces: Math.max(0, valeurSansTirage(chainOp.maxBounces, caster, get().catalogue)) + slBonus({ issue: issueDeMarge(res.sl), drDOption }, chainOp.ciblesParDR),
        si: structuredClone(chainOp.si), ...(chainOp.degatsParSaut ? { degatsParSaut: chainOp.degatsParSaut } : {}),
        ...mesuresDuRebond(get, caster, spell, chainOp), res,
      }
      : undefined;
    // Sort offensif : lanceur vers la cible, cible vers le lanceur.
    if (ancre && caster.pos && ancre.pos && caster.id !== ancre.id) {
      set((s: Jeu) => avecLesCapsDuGeste(s, { [caster.id]: facingToward(caster.pos!, ancre.pos!, echelleDe(s.scene)), [ancre.id]: facingToward(ancre.pos!, caster.pos!, echelleDe(s.scene)) }));
    }
    const toucheInitiale = premiere && !impactPose ? toucheDe(premiere, res, rebond) : undefined;
    const initiale = premiere && toucheInitiale ? appliquerTouchePourCible(get, set, premiere, toucheInitiale) : undefined;
    if (initiale) logLines.push(...initiale.lignes);
    // Nerveux (effet déclenché onStartled : magie → +3 Brisé) — dispatcher générique (noyau/triggeredEffects).
    // Cause 'magic' (présence de magie) → exemption Dressé (Magie) lue par la Condition Flow `startleCause`.
    for (const t of targets) {
      if (res.cast && !isOutOfAction(t, get().catalogue)) emitCombatEvent('onStartled', { get, set, battle: get().battle!, self: t, sink: (entree) => logLines.push(entree), triggerCtx: { startleCause: 'magic' } });
    }
    // Surincantation « Cible » (LDB 47 l.28-31) : le MÊME jet frappe les cibles supplémentaires.
    for (const t2 of autres) {
      if (!res.cast || impactPose) break;
      const touche2 = appliquerTouchePourCible(get, set, t2, toucheDe(t2, evaluer(t2, res)));
      logLines.push(...touche2.lignes);
    }
    if (res.cast && !impactPose) for (const t of targets) if (!frappees.includes(t)) appliquerSansTouche(t);
    toucherLesVoisins((t, sort) => {
      if (sort.damage === undefined) return appliquerSansTouche(t, sort);
      const mres = evaluateMissile(caster, t, sort, res, undefined, overcastDamageSteps, get().catalogue);
      logLines.push(...appliquerTouchePourCible(get, set, t, { ...toucheDe(t, mres), spell: structuredClone(sort), critWound: false }).lignes);
    });
    if (res.cast && !res.dispelled) for (const t of targets) {
      const vise = contactManque(t) ? undefined : objets.get(t.id);
      const fait = vise ? detruireLObjetVise(t, vise, get().catalogue) : null;
      if (fait) logLines.push(entreeDeFait(t, fait, { entite: { kind: 'sort', id: spell.id } }));
    }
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
      for (const t of targets) appliquerSansTouche(t);
      toucherLesVoisins(appliquerSansTouche);
      // LDB 47 l.509 ; LDB 51 l.17 ; LDB 46 l.101
      if (spec.breathAttack && ancre) {
        if (battle && caster.pos) {
          const { type, def, indice } = souffleDuSort(caster, spec, spec.breathAttack, { issue: issueDeMarge(res.sl), drDOption }, get().catalogue);
          journaliser(get, set, logLines.splice(0), 'sort', { actorId: caster.id });
          pousserLeSouffle(get, set, caster, {
            cible: ancre.id, def, indice,
            projectile: { ...portee, sort: { id: spell.id }, missile: isMagicMissile(spell), overcastDamageSteps, source: overcastSourceOf(spell) },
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
      set((s: Jeu) => avecLesCapsDuGeste(s, { [caster.id]: facingToward(caster.pos!, ancre.pos!, echelleDe(s.scene)) }));
    }
    if (battle && ancre) bus.emit(EVT.ANIM_ATTACK, { from: caster.id, to: ancre.id, result: res, kind: 'spell', projectile: false, spell: spell.id, defense: 'aucune' });
  }

  for (const severite of tirages) logLines.push(...contrecoup(severite, optsDuSort));
  if (castInfoIsPrayer(spell) && res.isFumble) logLines.push(...contrecoup('colere')); // LDB 40 l.46

  // Un Rituel joue le sien quand il finit (`poursuivreLeRituel`). LDB 43 l.91 ; EDOC 13 l.519 ; VDM 02 l.391
  if (!res.cast && !res.dispelled && !rituel) {
    const passe = { sl: res.sl, maladresse: res.isFumble, critique, drDOption, duree: {} };
    if (spellOps(spell.echec, 'target').length) for (const t of targets) logLines.push(...runCastFlow(get, set, t, caster, spellFlowFor(spell.echec, 'target'), ctxDuLancer(get, set, caster, spell, passe)));
    if (spellOps(spell.echec, 'caster').length) logLines.push(...runCastFlow(get, set, caster, caster, spellFlowFor(spell.echec, 'caster'), { ...ctxDuLancer(get, set, caster, spell, passe), ...(targets[0] ? { victime: targets[0] } : {}) }));
  }
  if (spell.uneFois && res.cast && !res.dispelled) {
    const sousLeDomaine = domaineDuLancement(caster, spell, get().catalogue) ?? '';
    for (const t of targets.filter((c) => !contactManque(c))) (t.sortsSubis ??= {})[spell.id] = [...new Set([...(t.sortsSubis[spell.id] ?? []), sousLeDomaine])];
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
      set, sort: () => ({ ...dureeDuLancer(get, caster, spell, res.sl, durationMult, durationBonusRounds), sourceSpellId: spell.id, ...(sourceSpell ? { sourceSpell } : {}) }),
    }));
    // Effets sur le LANCEUR (feuilles `on:'caster'` de `spell.effects` — Vol de vie « retirez tout État
    // Exténué dont vous souffrez », buffs de soi d'un sort offensif) : appliqués UNE seule fois par lancement.
    // Le Sort qui n'a touché personne n'a pas d'effet. LDB 46 l.105 ; CRB 070 l.35
    if (sortAUnePasse(spell.effects, 'caster') && !(targets.length && targets.every(contactManque))) {
      logLines.push(...runCastFlow(get, set, caster, caster, spellFlowFor(spell.effects, 'caster'), { ...ctxDuLancer(get, set, caster, spell, {
        sl: slFor(caster), duree: dureeDuLancer(get, caster, spell, res.sl, durationMult, durationBonusRounds),
        overcastDurationSteps, drDOption, chosenTableRolls, sourceSpell, critique, formeChoisie: extras?.formeChoisie, centreDeZone: extras?.pose?.centre,
      }), ...(targets[0] ? { victime: targets[0] } : {}) }));
    }
  }

  // La Colère d'une Maladresse s'est jouée plus haut. LDB 40 l.36, l.46
  const pecheDuLanceur = caster.sinPoints ?? 0;
  const unites = castInfoIsPrayer(spell) && !res.isFumble && res.roll > 0 ? uniteDeLaColere(res.roll, pecheDuLanceur) : null;
  if (unites !== null) {
    logLines.push(entreeDEtapeDuSort({ etape: 'colere', lanceur: { id: caster.id, nom: nomDe(caster) }, unites, peche: pecheDuLanceur }));
    logLines.push(...contrecoup('colere'));
  }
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

  // Effet déclenché « après incantation résolue » (réussie ou non) — dispatcher générique via le bus.
  // Point d'émission = incantation résolue (LDB 46, post-runCastFlow). Inerte sans donnée. Hors combat :
  // battle absent, runCombatHooks('onCastResolved') est un no-op (aucune machinerie abonnée).
  emitCombatEvent('onCastResolved', { get, set, battle: battle!, self: caster, ...(res.cast && !res.dispelled ? { targets: ciblesDuLancer, sort: spell } : {}), sink: (entree) => logLines.push(entree), triggerCtx: { ...(ancre ? { victim: ancre } : {}) } });
  if (extras?.aidants?.length) logLines.push(...payerLesActions(get, set, extras.aidants, entiteDAction('incantation')));
  finishPlayerAction(get, set, { auteur: caster.id }, logLines, 'sort'); // sortie commune combat (log+conso Action) / hors combat (journal)
  // VDM 02 l.391
  if (rituel && (!res.cast || res.dispelled)) {
    cloturer(get, set, comptePorteursDeSuite(get()) > suitesAvant ? MAIN_RENDUE : undefined, [{ verbe: 'poursuivreLeRituel', rituel, etape: 'echec', issue: issueDeMarge(res.sl, res.isFumble) }]);
  }
}

/** L'écrit à achever `uid` porte le Sort lancé sans Incantation Imparfaite, ou il est détruit ; sans effet sur un écrit que
 *  la première des deux Imparfaites d'un même lancer a déjà détruit. VDM 12 l.79 */
function conclureLInscription(caster: Combatant, { uid, sort }: NonNullable<PendingMiscastStep['inscription']>, reussie: boolean, a: EntreeDuJournal[], cat: Catalogue): void {
  const ecrit = caster.items?.find((i) => i.uid === uid);
  if (!ecrit) return;
  if (!reussie) return retirerLesUnites(caster, { [uid]: 1 }, a, { entite: { kind: 'sort', id: sort.id } }, cat);
  delete ecrit.ebauche;
  a.push(entreeDeGeste({ id: caster.id, nom: nomDe(caster) }, { verbe: 'inscrire', sort, objet: objetTenu(ecrit) }));
}

/** Le centre de la ZdE d'un sort sans placeur, relevé AVANT que son Flow ne joue : le lanceur ou la cible qui l'ancre ; un
 *  sort ancré à un point n'en a pas. */
function centreDirectDeLaZone(spell: SortJoue, caster: Combatant, ancre: Combatant | undefined): Pt | undefined {
  const ancrage = ancreDeLaZdE(spell);
  const position = ancrage === 'caster' ? caster.pos : ancrage === 'point' ? undefined : ancre?.pos;
  return position && { ...position };
}

/** La pose de la ZdE du sort à son centre direct, après `paliers` pas de Surincantation de Zone. */
function poseDirecte(get: Get, caster: Combatant, spell: SortJoue, centre: Pt | undefined, paliers: number): PoseDeZone | undefined {
  if (!centre) return undefined;
  const forme = formeDeLaZdE(spell, caster, { zone: paliers, range: 0 }, echelleDe(get().scene), get().catalogue);
  return { centre, ...(forme ? { cases: casesDeLaZdE(forme, caster.pos ?? centre, centre, centre.z, echelleDe(get().scene)) } : {}) };
}

/** Les combattants que `cases` couvrent, encore au combat, hors de `sauf`. LDB 47 l.28 */
function occupants(get: Get, cases: readonly Pt[], sauf: readonly Combatant[] = []): Combatant[] {
  const { battle, catalogue } = get();
  return (battle?.combatants ?? []).filter((c) => c.pos && !isOutOfAction(c, catalogue) && casesCouvrent(cases, c.pos) && !sauf.includes(c));
}

/** Les autres cibles de la Zone ancrée à la cible du Sort, tout camp, que ses `voisins` admettent (`parmi`). LDB 48 l.252 ;
 *  CRB 071 l.207 */
const voisinsDeLaZone = (get: Get, caster: Combatant, spell: SortJoue, centre: Pt | undefined, frappees: readonly Combatant[], paliers: number): Combatant[] => {
  const { catalogue, gameTime: now } = get(), parmi = spell.voisins?.parmi;
  return occupants(get, poseDirecte(get, caster, spell, centre, paliers)?.cases ?? [], frappees)
    .filter((c) => !parmi || evalCondition(parmi, combatConditionCtx(c, { caster, now, catalogue }), catalogue));
};

/** Pose la zone de l'impact différé de `spell`, visible jusqu'à lui. LDB 48 l.147-149 ; CRB 071 l.237-239 */
function poserLImpact(
  get: Get, caster: Combatant, spell: SortJoue, pose: PoseDeZone, lancer: Omit<ImpactEnAttente, 'centre' | 'forme' | 'spell'>, paliers: { zone: number; range: number }, logLines: EntreeDuJournal[],
): void {
  const { battle, scene, catalogue } = get();
  const attente = spell.impactDiffere;
  const forme = formeDeLaZdE(spell, caster, paliers, sceneMetresPerTile(scene), catalogue);
  if (!battle || !attente || !forme) return;
  const zone: BattleZone = {
    id: get().forgerUnId('zone'), label: spell.label, tiles: clampZoneTiles(pose.cases ?? [], scene?.dimensions), rounds: attente.rounds + 1,
    casterId: caster.id, source: { kind: 'sort', id: spell.id },
    impact: { ...structuredClone(lancer), centre: { ...pose.centre }, forme, spell: structuredClone(spell) }, // #2097
  };
  battle.zones = [...(battle.zones ?? []), zone];
  logLines.push(entreeDeZone(zone, 'posee'));
}

/** L'impact de la zone `zoneId` tombe à la case `point` : la zone part, chaque occupant de l'aire subit la touche du
 *  Projectile magique figé au lancer. LDB 48 l.149 ; CRB 071 l.239 */
function faireTomberLImpact(get: Get, set: SetFn, zoneId: string, point: Pt): void {
  const { battle, catalogue: cat, scene } = get();
  const zone = battle?.zones?.find((z) => z.id === zoneId);
  if (!battle || !zone?.impact) return;
  const { forme, spell, res: lancee, centre, ...lancer } = zone.impact;
  battle.zones = battle.zones?.filter((z) => z !== zone);
  const caster = inBattleId(battle, zone.casterId ?? '');
  if (!caster) { journaliser(get, set, [entreeDeConsequencePerdue({ entite: { kind: 'sort', id: spell.id } }, 'cible')], 'sort'); return; }
  const cases = casesDeLaZdE(forme, centre, point, centre.z);
  bus.emit(EVT.ANIM_AOE, { de: caster.id, centre: { ...point }, tiles: clampZoneTiles(cases, scene?.dimensions), sort: spell.id });
  const cibles = occupants(get, cases);
  const { res, lignes: resistance } = sousLaResistance(lancee, cibles, spell, cat);
  const portee: PorteeDuSort = { sl: res.sl, niRequired: res.niRequired, resistance: res.resistance, zoneTalentMod: zoneTalentSpellDRMod(cibles, cat), cibles: cibles.map((t) => t.id) };
  const lignes: EntreeDuJournal[] = cibles.length ? resistance : [entreeDeSansObjet(dataLabel(spell.label), { motif: 'zoneSansCible' })];
  for (const t of cibles) {
    markAttacked(caster, t);
    lignes.push(...appliquerTouchePourCible(get, set, t, {
      ...lancer, casterId: caster.id, de: caster.id, targetId: t.id, spell: structuredClone(spell), // #2097
      mres: evaluateMissile(caster, t, spell, res, undefined, lancer.overcastDamageSteps, cat), zoneTalentMod: modDeZoneContre(portee, t, cat),
    }).lignes);
  }
  journaliser(get, set, lignes, 'sort', { actorId: caster.id });
  set(touchActors(get()));
  checkBattleOver(get, set);
}

type ZoneAImpact = BattleZone & { id: string; impact: ImpactEnAttente };
/** Une issue de l'impact : la case la plus proche qui la donne, et qui elle frappe, par camp au regard du lanceur. */
interface IssueDImpact { point: Pt; adverses: Combatant[]; siens: Combatant[] }

/** Les issues qu'un déplacement de `cases` cases laisse à l'impact de `zone`, hors de celles qu'une autre domine (tous ses
 *  adversaires sans plus des siens) ; la plus favorable au lanceur d'abord. CRB 071 l.239 */
function issuesDImpact(get: Get, zone: ZoneAImpact, caster: Combatant, cases: number): IssueDImpact[] {
  const { centre, forme } = zone.impact;
  const parIssue = new Map<string, IssueDImpact>();
  const atteignables = clampZoneTiles(discTiles(centre, cases, centre.z), get().scene?.dimensions)
    .sort((a, b) => chebyshev(centre, a) - chebyshev(centre, b));
  for (const point of atteignables) {
    const touches = occupants(get, casesDeLaZdE(forme, centre, point, centre.z));
    const cle = touches.map((t) => t.id).join(' ');
    if (!parIssue.has(cle)) parIssue.set(cle, { point, adverses: touches.filter((t) => campOf(t) !== campOf(caster)), siens: touches.filter((t) => campOf(t) === campOf(caster)) });
  }
  const issues = [...parIssue.values()];
  const domine = (a: IssueDImpact, b: IssueDImpact): boolean => a !== b
    && b.adverses.every((t) => a.adverses.includes(t)) && a.siens.every((t) => b.siens.includes(t));
  const solde = (i: IssueDImpact): number => i.adverses.length - i.siens.length;
  return issues.filter((x) => !issues.some((y) => domine(y, x))).sort((a, b) => solde(b) - solde(a));
}

/** Les impacts dus au franchissement : la zone épuisée (`decayZones`). Le Test du lanceur guide le sien ; hors d'action, il
 *  ne guide rien et l'impact tombe au point visé (`impactDiffere.maison`). LDB 48 l.147 ; CRB 071 l.237 */
function impactsDus(get: Get, set: SetFn): BuiltCascadeStep[] {
  const { battle, catalogue: cat } = get();
  const dues = (battle?.zones ?? []).filter((z): z is ZoneAImpact => !!z.impact && z.id !== undefined && z.rounds <= 0);
  return dues.flatMap((zone) => {
    const caster = inBattleId(get().battle, zone.casterId ?? '');
    const { spell, centre } = zone.impact;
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
function guiderLImpact(get: Get, set: SetFn, zoneId: string, sl: number): BuiltCascadeStep | undefined {
  const { battle, scene, catalogue: cat } = get();
  const zone = battle?.zones?.find((z): z is ZoneAImpact => z.id === zoneId && !!z.impact);
  const caster = zone && inBattleId(battle, zone.casterId ?? '');
  if (!zone || !caster) return undefined;
  const { spell, centre } = zone.impact;
  const attente = garanti(spell.impactDiffere, spell.id, 'impact différé');
  if (sl < 0) {
    const parDR = attente.metresParDRNegatif;
    ouvrirLaDispersion(set, {
      depuis: centre, vers: centre, unite: 'm', chute: { genre: 'impact', zoneId },
      ...(typeof parDR === 'object' && 'sides' in parDR ? { distance: { n: -sl * parDR.n, sides: parDR.sides } } : { distance: DISTANCE_DE_DISPERSION, distancePosee: -sl * valeurSansTirage(parDR, caster, cat) }),
    }, cat);
    return undefined;
  }
  const issues = issuesDImpact(get, zone, caster, sl ? porteeEnCases(sl * valeurSansTirage(attente.metresParDR, caster, cat), sceneMetresPerTile(scene)) : 0);
  const cle = (p: Pt) => `${p.x},${p.y}`;
  const step = issues.length > 1 ? choiceStep({
    id: idDansLaSequence(get, 'pointDImpact'), kind: 'pointDImpact', label: dataLabel(spell.label), actorId: caster.id,
    options: issues.map(({ point, adverses, siens }) => {
      const touches = [...adverses, ...siens];
      return { key: cle(point), label: touches.length ? tr('step.pointDImpact.frapper', { noms: touches.map(nomDe).join(', ') }) : tr('step.pointDImpact.personne') };
    }),
    defaultChoice: cle(issues[0].point),
    meta: { source: { kind: 'sort', id: spell.id }, zoneDImpact: zoneId },
  }) : undefined;
  if (!step) faireTomberLImpact(get, set, zoneId, issues[0]?.point ?? centre);
  return step;
}

/** L'op `zone` du sort, la première de ses feuilles `on: caster` : la grammaire n'en admet qu'une (`defs/spells.ts`). */
const zoneDuSort = (spell: SortJoue): Extract<GameOp, { op: 'zone' }> | undefined =>
  spellOps(spell.effects, 'caster').find((o): o is Extract<GameOp, { op: 'zone' }> => o.op === 'zone');

/** Pose la zone du sort (`zoneDuSort`) à la pose choisie ou au centre direct de son ancrage, pour `rounds`. Seul
 *  poseur d'une zone sans durée : `applyLeafOps` ne la joue pas. #5676 */
function poserLaZoneDuSort(
  get: Get, caster: Combatant, spell: SortJoue, ancre: Combatant | undefined, centreDirect: Pt | undefined,
  opts: { pose?: PoseDeZone; paliers: number; drs: DrsDuCtx; rounds: number }, logLines: EntreeDuJournal[],
): void {
  const pz = zoneDuSort(spell);
  if (!pz) return;
  const pose = opts.pose ?? poseDirecte(get, caster, spell, centreDirect, opts.paliers);
  if (pose || (ancre && (ancreDeLaZdE(spell) !== 'point' || !get().battle))) placeSpellZone(get, caster, pose, spell, pz, opts.drs, opts.rounds, logLines);
}

/** LDB 47 l.15, l.28 ; LDB 48 l.252, l.284. */
function placeSpellZone(
  get: Get,
  caster: Combatant,
  pose: PoseDeZone | undefined,
  spell: SortJoue,
  pz: Extract<GameOp, { op: 'zone' }>,
  drs: DrsDuCtx,
  rounds: number,
  logLines: EntreeDuJournal[],
): void {
  if (!pose) { logLines.push(entreeDeSansObjet(dataLabel(spell.label), { motif: 'zoneSansPlace' })); return; }
  placeZoneFromOp(get, caster, pose, pz, spell.label, rounds, drs, logLines, { kind: 'sort', id: spell.id }, sourceDuSort(get(), spell, caster, get().catalogue));
}

/** Pose une zone persistante sur les cases du gabarit. Sans elles, le disque tire son rayon de l'op.
 *  Le Test de traversée tire son enjeu de l'identité de source conservée sur la zone (#1262 V2 L6d). */
function placeZoneFromOp(get: Get, caster: Combatant, pose: PoseDeZone, opDeZone: Extract<GameOp, { op: 'zone' }>, label: SansMarqueNonAffichable, rounds: number, drs: DrsDuCtx, logLines: EntreeDuJournal[], sourceRecue?: EffectSource, sortRecu?: OpsCtx['sourceSpell']): void {
  const { pz, source, spell } = structuredClone({ pz: opDeZone, source: sourceRecue, spell: sortRecu }); // #2097
  const battle = get().battle;
  if (!battle || !caster.pos) { logLines.push(entreeDeSansObjet(dataLabel(label), { motif: 'zoneSansPlace' })); return; }
  const { centre, cases } = pose;
  const echelle = echelleDe(get().scene);
  const casesDeLaZone = cases ?? (pz.shape === 'wall'
    ? wallTiles(caster.pos, centre, porteeEnCases(resolveZoneMeters(garanti(pz.lengthMeters, 'lengthMeters', 'longueur du mur'), pz.lengthPerSL, caster, drs, get().catalogue), echelle), centre.z, echelle)
    : discTiles(centre, porteeEnCases(Math.max(0, valeurSansTirage(pz.radiusMeters ?? 2, caster, get().catalogue)), echelle), centre.z, echelle));
  const tiles = clampZoneTiles(casesDeLaZone, get().scene?.dimensions);
  const sort = source?.kind === 'sort' ? resolveSpell(source.id, get().catalogue) : undefined;
  const domaine = sort && domaineDuLancement(caster, sort, get().catalogue);
  const zone: BattleZone = {
    label, tiles, rounds, casterId: caster.id,
    ...(drs.drDIncantation !== undefined ? { drDIncantation: drs.drDIncantation } : {}),
    ...(pz.blocksLoS ? { blocksLoS: true } : {}),
    ...(pz.onCross ? { onCross: pz.onCross } : {}),
    ...(pz.perRound ? { perRound: pz.perRound } : {}),
    ...(pz.crossTest ? { crossTest: pz.crossTest } : {}),
    ...(pz.barrier ? { barrier: {} } : {}),
    ...(pz.gate ? { gate: pz.gate } : {}),
    ...(pz.noCorruption ? { noCorruption: true } : {}),
    ...(source ? { source } : {}),
    ...(spell ? { spell } : {}),
    ...(domaine ? { domainId: { id: domaine } } : {}),
    ...(pz.rendu ? { rendu: pz.rendu } : {}),
  };
  battle.zones = [...(battle.zones ?? []), zone];
  logLines.push(entreeDeZone(zone, 'posee'));
  bus.emit(EVT.ANIM_AOE, { de: caster.id, centre: { ...centre }, tiles, ...(source?.kind === 'sort' ? { sort: source.id } : {}), ...(pz.rendu ? { rendu: pz.rendu.id } : {}) });
}

/** Les zones des effets à la touche d'une arme LANCÉE qui manque se posent à son point d'arrivée (`land`, Dispersion) ;
 *  ses autres effets à la touche n'ont pas lieu. #4202 ; LDB 14 l.142 */
function poserLesZonesALArrivee(get: Get, set: SetFn, attacker: Combatant, target: Combatant, weapon: Weapon, land: Pt): void {
  const source = { kind: 'objet' as const, id: weaponIdentity(weapon) };
  for (const eff of weapon.onHitEffects ?? []) {
    if (eff.trigger !== 'onHit') continue;
    const zones = reecrireLesOps(eff.flow, (o) => (o.op === 'zone' ? o : null));
    if (!flowHasImpureOp(zones)) continue;
    runCombatFlow({ get, set, target, caster: attacker, label: weapon.label, opsCtx: { caster: attacker, source: eff.source ?? source, centreDeZone: land } }, zones);
  }
}

/** Les dés de distance d'une arme de jet dispersée, en mètres. LDB 14 l.151 */
const DISTANCE_DE_DISPERSION: DiceSpec = { n: 2, sides: 10 };
/** La distance d'une arme désarmée, en pieds. CRB 021 l.195 */
const DISTANCE_DU_DESARMEMENT: DiceSpec = { n: 1, sides: 10 };
/** Mètres par unité de distance d'une Dispersion. CRB 021 l.195 */
const METRES_PAR_UNITE: Readonly<Record<DispersionDifferee['unite'], number>> = { m: 1, pieds: 0.3048 };

/**
 * OUVRE à la porte de dé de monde la Dispersion `d` (#1508) : le dé de direction du diagramme, puis, si sa rangée décale,
 * celui de distance ; l'applier `dispersionDe` pose ce qui tombe à la case d'arrivée (`scatter`) et la suite de l'appelant
 * attend ses dés. LDB 14 l.142-151 ; CRB 036 l.257-259
 */
function ouvrirLaDispersion(set: SetFn, d: DispersionDifferee, cat: Catalogue): void {
  const direction = d.direction === undefined;
  pushDie(set, {
    id: `dispersion-${direction ? 'direction' : 'distance'}`,
    kind: 'dispersionDe',
    label: tr(!direction ? 'step.dispersion.distance' : d.chute.genre === 'errance' ? 'step.errance.direction' : 'step.dispersion.direction'),
    icon: 'navigation/des',
    spec: structuredClone(direction ? deDeDispersion(cat) : d.distance), // #2097
    worldOwner: true,
    ...(direction ? {} : { unite: d.unite }),
    meta: { differeLaSuite: true, dispersion: d },
  }, revealPurpose('sequence', false));
}

/** Pose ce qui tombe de la Dispersion `d` à sa case d'arrivée, la rangée `direction` décalée de `metres`. LDB 14 l.142-151 ;
 *  CRB 021 l.195 */
function faireTomber(get: Get, set: SetFn, d: DispersionDifferee, direction: number, metres: number): void {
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
  const attacker = porteurParId(s, chute.attaquantId);
  const target = porteurParId(s, chute.cibleId);
  bus.emit(EVT.ANIM_FLOAT, { pos: land, text: tr('cf.dispersionFlottante'), kind: 'rate' });
  if (attacker && target) poserLesZonesALArrivee(get, set, attacker, target, chute.arme, land);
  if (chute.objet) lacherAuSol(get, set, chute.objet, land);
}

/** La distance et la direction de la Dispersion d'une arme désarmée que le vainqueur d'un Désarmer choisit. LDB 10 l.306 */
type PoseDuDesarmement = Pick<DispersionDifferee, 'distancePosee' | 'direction'>;

/** `attaquant` désarme `porteur` de l'arme tenue `arme` : l'événement `onSaisieEnLAir` joue les effets que son Talent
 *  déclare quand il la saisit au vol ; sinon `onDesarmement`, et l'objet lâché vole à 1d10 pieds dans une direction de
 *  la Dispersion, lue entre eux, sauf la distance et la direction que `pose` fixe : les deux fixées, il tombe sans dé.
 *  Rend ce qui s'est écrit. CRB 021 l.195 ; CRB 036 l.259 ; LDB 10 l.306 */
function desarmer(get: Get, set: SetFn, attaquant: Combatant, porteur: Combatant, arme: Weapon, issue: 'chute' | 'saisie', pose: PoseDuDesarmement = {}): Applique {
  const lignes: EntreeDuJournal[] = [];
  const evenement = { get, set, battle: get().battle, self: attaquant, audience: [attaquant], sink: (e: EntreeDuJournal) => lignes.push(e) };
  const triggerCtx = { victim: porteur, armeVisee: arme };
  const envoles: ItemInstance[] = [];
  if (issue === 'saisie') emitCombatEvent('onSaisieEnLAir', { ...evenement, triggerCtx });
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

/** Les paliers de marge du Désarmer : la distance choisie, la direction choisie, la saisie d'une main libre. LDB 10 l.306 */
const PALIERS_DU_DESARMER = { distance: 2, direction: 4, saisie: 6 } as const;

/** Ce que la marge `marge` d'un Désarmer gagné par `attaquant` sur l'arme `arme` de `porteur` le laisse choisir
 *  (`PALIERS_DU_DESARMER`) : la saisie exige une main libre qui peut la tenir (`mainLibrePour`). LDB 10 l.306 */
function choixDuDesarmer(attaquant: Combatant, porteur: Combatant, arme: Weapon, marge: number, cat: Catalogue): { distance: boolean; direction: boolean; saisie: boolean } {
  const objet = objetSourceDeLArme(porteur, arme);
  return {
    distance: marge >= PALIERS_DU_DESARMER.distance,
    direction: marge >= PALIERS_DU_DESARMER.direction,
    saisie: marge >= PALIERS_DU_DESARMER.saisie && !!objet && !!mainLibrePour(attaquant, objet, cat),
  };
}

/** Les distances d'une arme désarmée, en pieds, du plus petit au plus grand total de son dé. LDB 10 l.306 ; CRB 021 l.195 */
const distancesDuDesarmement = (): number[] =>
  Array.from({ length: DISTANCE_DU_DESARMEMENT.n * (DISTANCE_DU_DESARMEMENT.sides - 1) + 1 }, (_, i) => DISTANCE_DU_DESARMEMENT.n + i);

/** Les directions du diagramme de Dispersion qui décalent l'objet (`rangeeADistance`), par leur dé. LDB 14 l.144-151 */
const directionsQuiDecalent = (cat: Catalogue): number[] =>
  Array.from({ length: facesDuDe(deDeDispersion(cat)) }, (_, i) => i + 1).filter((n) => rangeeADistance(rangeeDeDispersion(n, cat)));

/** La direction qui éloigne le plus de `porteur` l'arme que `attaquant` fait voler à `distancePosee` pieds, la première du
 *  diagramme à égalité. LDB 10 l.306 ; LDB 14 l.144-151 */
function directionQuiEloigne(get: Get, attaquant: Combatant, porteur: Combatant, distancePosee: number): number {
  const s = get();
  const vers = garanti(porteur.pos, porteur.id, 'case du désarmé');
  const ecart = (n: number) => distanceEntre(echelleDe(s.scene), vers, scatter(attaquant.pos ?? vers, vers, n, distancePosee * METRES_PAR_UNITE.pieds, echelleDe(s.scene), s.scene ? bornesDeLaScene(s.scene, s.catalogue) : undefined, s.catalogue));
  return directionsQuiDecalent(s.catalogue).reduce((m, n) => (ecart(n) > ecart(m) ? n : m));
}

/** La conséquence du Désarmer que `attaquant` gagne de `marge` sur l'arme `arme` de `porteur` (`choixDuDesarmer`) : l'IA
 *  la saisit si elle le peut, sinon la jette au plus loin dans la direction qui l'éloigne (`directionQuiEloigne`) ; un
 *  humain qui a un choix l'arrête à l'étape `issueDuDesarmer`. LDB 10 l.306 */
function jouerLeDesarmer(get: Get, set: SetFn, attaquant: Combatant, porteur: Combatant, arme: Weapon, marge: number): { applique: Applique; insert?: BuiltCascadeStep[] } {
  const choix = choixDuDesarmer(attaquant, porteur, arme, marge, get().catalogue);
  const distances = distancesDuDesarmement();
  const loin = distances[distances.length - 1];
  if (!tenuParUnHumain(get(), attaquant.id)) {
    if (choix.saisie) return { applique: desarmer(get, set, attaquant, porteur, arme, 'saisie') };
    const pose = { ...(choix.distance ? { distancePosee: loin } : {}), ...(choix.direction ? { direction: directionQuiEloigne(get, attaquant, porteur, loin) } : {}) };
    return { applique: desarmer(get, set, attaquant, porteur, arme, 'chute', pose) };
  }
  if (!choix.distance) return { applique: desarmer(get, set, attaquant, porteur, arme, 'chute') };
  const step = choiceStep({
    id: idDansLaSequence(get, 'issueDuDesarmer'), kind: 'issueDuDesarmer', label: tr('step.issueDuDesarmer', { item: arme.label }), actorId: attaquant.id,
    options: [
      ...(choix.saisie ? [{ key: 'saisir', label: tr('step.saisieEnLAir.saisir') }] : []),
      ...distances.map((n) => ({ key: String(n), label: tr('step.issueDuDesarmer.distance', { n }) })),
    ],
    defaultChoice: choix.saisie ? 'saisir' : String(loin),
    meta: { desarmement: { attaquantId: attaquant.id, porteurId: porteur.id, arme, marge } },
  });
  return { applique: [], ...(step ? { insert: [step] } : {}) };
}

/** L'élan au verdict `jet` du Test opposé de Corps à corps que `meneur` mène contre `adversaire` : le vainqueur gagne +1
 *  Avantage, le vaincu perd le sien ; l'égalité parfaite ne change rien. Rend les faits des pertes. LDB 12 l.160 ;
 *  LDB 14 l.208, l.219 ; CRB 037 l.11, l.17 ; AA 11 l.42-44 */
export function departagerLElan(get: Get, meneur: Combatant, adversaire: Combatant, jet: CascadeRoll): CombatEvent[] {
  if (jet.statuQuo) return [];
  const cat = get().catalogue;
  const [gagnant, perdant] = jet.success ? [meneur, adversaire] : [adversaire, meneur];
  campGain(get, gagnant, 1, 'opposeDeMeleeGagne');
  return [...(groupAdvantage(cat) ? [] : perdreToutLElan(perdant, 'opposeDeMeleePerdu', cat)), ...perdreToutLElan(perdant, 'meleeRate', cat)];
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
  if (spendableAdvantage(get().battle, attacker) > 0) {
    if (!tenuParUnHumain(get(), attacker.id)) {
      journaliser(get, set, desarmer(get, set, attacker, target, arme, 'saisie'), 'etat', { actorId: attacker.id });
      return false;
    }
    pushChoice(set, (index) => ({
      id: `saisieEnLAir-${attacker.id}-${index}`, kind: 'saisieEnLAir', actorId: attacker.id, icon: 'melee/au-contact',
      label: tr('step.saisieEnLAir', { item: arme.label }),
      options: [{ key: 'saisir', label: tr('step.saisieEnLAir.saisir') }, { key: 'laisser', label: tr('step.saisieEnLAir.laisser') }],
      defaultChoice: 'saisir',
      meta: { differeLaSuite: true, desarmement: { attaquantId: attacker.id, porteurId: target.id, arme } },
    }));
  } else journaliser(get, set, desarmer(get, set, attacker, target, arme, 'chute'), 'etat', { actorId: attacker.id });
  confierLaSuite(set, [{ verbe: 'apresCoup', queue: suivant }]);
  return true;
}

/** Le crochet d'`applyOps` qui POSE la zone d'une op `zone` portant sa durée (`OpsCtx.onZone`) : au point
 *  `centreDeZone`, sinon sur la cible ; le poseur est le porteur de l'effet. #4202 */
export function crochetDeZone(get: Get): Required<Pick<OpsCtx, 'onZone'>> {
  return {
    onZone: (op, rounds, cible, ctx) => {
      const lines: EntreeDuJournal[] = [];
      const centre = ctx.centreDeZone ?? cible.pos;
      if (!centre) return [entreeDeSansObjet(dataLabel(nomDeSource(ctx)), { motif: 'zoneSansPlace' })];
      if (op.shape === 'disc' && op.radiusMeters === undefined) throw new Error(`op « zone » de ${nomDeSource(ctx)} : disque sans « radiusMeters » — hors sort, aucune Zone d'Effet ne le donne.`);
      placeZoneFromOp(get, ctx.caster ?? cible, { centre }, op, nomDeSource(ctx), rounds, ctx, lines, ctx.source, ctx.sourceSpell);
      return lines;
    },
  };
}

/** Les crochets d'`applyOps` qui JOUENT l'op `summon` et PROGRAMMENT l'op `scheduleRespawn` (`OpsCtx.onInvocation`,
 *  `onReconstitution`) : l'invocateur est le porteur de l'effet, ou le lanceur du sort, dont le contexte porte la durée, les
 *  DR et l'identité. #5698 */
export function crochetsDInvocation(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onInvocation' | 'onReconstitution'>> {
  return {
    onInvocation: (op, cible, ctx) => applySummon(get, set, ctx.caster ?? cible, op, {
      issue: ctx.issue, drDIncantation: ctx.drDIncantation, jetDeLAuteur: ctx.jetDeLAuteur, drDOption: ctx.drDOption, rounds: ctx.defaultDurationRounds ?? null,
      ...(ctx.sourceSpellId ? { label: ctx.label, spellId: ctx.sourceSpellId } : {}), ...(ctx.sourceSpell ? { spell: ctx.sourceSpell } : {}),
      cible, ...(ctx.centreDeZone ? { centre: ctx.centreDeZone } : {}),
    }),
    onReconstitution: (op, tirage, cible, ctx) => programmerLaReconstitution(set, ctx.caster ?? cible, op, tirage),
  };
}

/** Le crochet d'`applyOps` qui JOUE l'op `incantationImparfaite` (`OpsCtx.onImparfaite`) : elle ne naît pas d'un Test d'Incantation
 *  ou de Focalisation (`horsDuTest`). ADE II 04 l.162, l.450 */
export function crochetDImparfaite(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onImparfaite'>> {
  return { onImparfaite: ({ gravite }, cible) => applyMiscast(get, set, cible, gravite, { horsDuTest: true }) };
}

/** Le crochet d'`applyOps` qui JOUE l'op `push` (`OpsCtx.onPoussee`) : la cible recule en ligne à l'opposé du lanceur, ou
 *  vers le cap que l'op fixe (`pushAway`, `poserLeRecul`). Hors grille, ou porté par la scène (`porteParLaScene`), rien ne
 *  bouge ni n'est heurté. LDB 47 l.479 ; VDM 06 l.427 ; VDM 07 l.465 */
export function crochetDePoussee(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onPoussee'>> {
  return {
    onPoussee: (op, metres, cible, ctx) => {
      reveillerAuContact(get, set, cible);
      const battle = get().battle;
      const scene = get().scene;
      const immobile = { parcourus: 0, heurte: null };
      const corps = battle && corpsQuiRecule(battle.combatants, cible);
      if (!battle || !scene || !corps?.pos || isOutOfAction(cible, get().catalogue) || porteParLaScene(corps, get().catalogue)) return immobile;
      const sens = op.direction && op.direction !== 'auChoix' ? DIR8_DELTA[op.direction]
        : ctx.caster?.pos ? sensDepuis(ctx.caster.pos, corps.pos, echelleDe(scene)) : null;
      if (!sens) return immobile;
      const r = pushAway(scene, sens, corps.pos, casesDansLaPortee(metres, echelleDe(scene)), moveEnv(scene, battle, corps, get().catalogue), get().catalogue);
      const bouge = r.pushed > 0 && poserLeRecul(get, set, cible, r).bouge;
      return { parcourus: bouge ? r.pushed * sceneMetresPerTile(scene) : 0, heurte: r.heurte };
    },
  };
}

/** TÉLÉPORTATION (op `teleport`) de sa cible, lanceur compris : elle entre dans la file `battle.teleportes`, dont la tête
 *  choisit sa case d'arrivée au mode `teleportation`, parmi les cases que sa distance atteint (`teleportationEnTete`).
 *  Rend si elle se téléporte : hors grille, sans file ; hors de combat, non. LDB 47 l.517-519 ; VDM 08 l.247 ; HEP 30 */
export function crochetDeTeleportation(get: Get, set: SetFn): Required<Pick<OpsCtx, 'onTeleportation'>> {
  return {
    onTeleportation: (op, metres, cible, ctx) => {
      const battle = get().battle;
      const scene = get().scene;
      if (!battle || !scene || !cible.pos) return true;
      if (isOutOfAction(cible, get().catalogue)) return false;
      const file = battle.teleportes ?? [];
      const teleportes = [...file, structuredClone({ id: cible.id, cases: casesDansLaPortee(metres, echelleDe(scene)), op, label: nomDeSource(ctx), source: ctx.source })]; // #2097
      set({ battle: { ...battle, ...teleportationEnTete(scene, { ...battle, teleportes }, get().catalogue) } });
      const lanceur = ctx.caster ?? cible;
      if (!file.length && aiDriven(get(), lanceur)) while (get().battle?.teleportes) poserLeTeleporte(get, set, arriveeDuMoteur(get, lanceur));
      bus.emit(EVT.SCENE_DIRTY);
      return true;
    },
  };
}

/** Le mode de la file `teleportes` de `b` : sa tête encore en jeu tient le mode `teleportation` et les cases qu'elle survole,
 *  ou, `terrain`, qu'elle atteint à la marche ; file vide, le mode se referme. HEP 30 */
export function teleportationEnTete(scene: Scene, b: BattleState, cat: Catalogue): Pick<BattleState, 'action' | 'reachable' | 'teleportes'> {
  const [tete, ...reste] = b.teleportes ?? [];
  if (!tete) return { action: null, reachable: new Map(), teleportes: undefined };
  const c = inBattleId(b, tete.id);
  if (!c?.pos || isOutOfAction(c, cat)) return teleportationEnTete(scene, { ...b, teleportes: reste }, cat);
  return { action: 'teleportation', reachable: arriveesPossibles(scene, b, c, tete.op, tete.cases, cat), teleportes: b.teleportes };
}

/** Les cases où l'op `op` peut faire arriver `c`, à `cases` cases au plus, à la marche quand elle suit le `terrain` ; celles d'autrui comprises quand l'op dit ce
 *  qu'elle fait de leur occupant. LDB 47 l.519 ; CRB 071 l.319 ; HEP 30 */
function arriveesPossibles(scene: Scene, b: BattleState, c: Combatant, op: OpDeTeleportation, cases: number, cat: Catalogue): Map<string, number> {
  const env = moveEnv(scene, b, c, cat);
  return (op.terrain ? reachable : flyReachable)(scene, garanti(c.pos, c.id, 'case du téléporté'), cases, op.surLOccupant ? { ...env, blocked: occupied(scene, { combatants: [], zones: b.zones }, c, cat), noStop: undefined, corps: undefined, corpsTraverses: undefined } : env, cat);
}

type OpDeTeleportation = Teleportation['op'];

/** Les hostiles à `c` encore en action que `filtre` retient. */
const hostilesDe = (battle: BattleState, c: Combatant, cat: Catalogue, filtre: (o: Combatant) => boolean): Combatant[] =>
  battle.combatants.filter((o) => !isOutOfAction(o, cat) && effectivelyHostile(c, o) && filtre(o));

/** Les hostiles au contact de `c`, posé en `p`. LDB 13 l.169 */
const hostilesAuContactDe = (scene: Scene, battle: BattleState, c: Combatant, p: Pt, cat: Catalogue): Combatant[] => {
  const la = { ...(mountOf(battle, c) ?? c), pos: positionPosee(scene, p) };
  return hostilesDe(battle, c, cat, (o) => auContact(scene, la, o, cat));
};

/** Pose les États `etats` de la téléportation `t` à `cibles`. */
function poserLesEtatsDeLaTeleportation(get: Get, set: SetFn, t: Teleportation, cibles: readonly Combatant[], etats: OpEtats): void {
  const caster = porteurParId(get(), t.id);
  const flow: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: etats.map((id) => ({ op: 'condition', id: { id } })) } };
  for (const target of cibles) runCombatFlow({ get, set, target, caster, label: t.label, opsCtx: { caster, source: t.source } }, flow);
}
type OpEtats = NonNullable<OpDeTeleportation['surLesEngages']>['etats'];

/** La tête de la file `teleportes` quitte sa case pour `pt`, l'une de ses cases en surbrillance : elle y arrive, ou elle
 *  disparaît jusqu'au Round suivant. La file passe à la suivante. LDB 47 l.517-519 ; LDB 48 l.679, l.725 ; CRB 071 l.319, l.563 */
export function poserLeTeleporte(get: Get, set: SetFn, pt: Pt): void {
  const { battle, scene, catalogue: cat } = get();
  const [tete, ...reste] = battle?.teleportes ?? [];
  const c = tete && inBattleId(battle, tete.id);
  if (!battle || !scene || !c?.pos || !battle.reachable.has(tileKey(pt.x, pt.y, pt.z))) return;
  const { cases: _, ...t } = tete;
  const engages = t.op.surLesEngages?.depart ? hostilesDe(battle, c, cat, (o) => isEngagedWith(c, o, cat)) : [];
  journaliser(get, set, emporterHorsDuBord(battle.combatants, c, { idNeuf: get().forgerUnId, catalogue: cat }), 'etat', { actorId: c.id });
  if (t.op.auRoundSuivant) {
    battle.zones = [...(battle.zones ?? []), { id: get().forgerUnId('zone'), label: t.label, tiles: [{ ...pt }], rounds: 1, casterId: c.id, source: t.source, arrivee: t }];
    for (const corps of corpsDuCouple(battle, c)) { delete corps.pos; clearEngagementOf(battle.combatants, corps.id); }
  } else faireArriver(get, set, t, pt);
  const apres = garanti(get().battle, undefined, 'combat du téléporté');
  set({ battle: { ...apres, ...teleportationEnTete(scene, { ...apres, teleportes: reste }, cat), preview: null } });
  if (t.op.surLesEngages) poserLesEtatsDeLaTeleportation(get, set, t, engages, t.op.surLesEngages.etats);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Le téléporté arrive en `pt` : qui l'occupe est rejeté quand l'op le dit, sinon il arrive à la case libre la plus proche. Les
 *  hostiles à son contact prennent les États de l'arrivée. LDB 48 l.679, l.725 ; CRB 071 l.319 */
function faireArriver(get: Get, set: SetFn, t: Teleportation, pt: Pt): void {
  const { battle, scene, catalogue: cat } = get();
  const c = battle && inBattleId(battle, t.id);
  if (!battle || !scene || !c) return;
  const geom = mountOf(battle, c) ?? c;
  const couple = corpsDuCouple(battle, c);
  const occupes = battle.combatants.filter((o) => o.pos && !couple.includes(o) && !isOutOfAction(o, cat) && seChevauchent(scene, { ...geom, pos: positionPosee(scene, pt, cat) }, o, cat));
  const depart = c.pos && { ...c.pos };
  if (depart && tileKey(pt.x, pt.y, pt.z) !== tileKey(depart.x, depart.y, depart.z)) for (const f of adversairesEngages({ active: c, battle }, cat)) desengagerLeCouple(battle, c, f);
  const { surLOccupant, surLesEngages } = t.op;
  const la = !surLOccupant && occupes.some((o) => !degageDeSonChemin(geom, o, cat)) ? caseLibreAutourDe(scene, battle, geom, pt, cat) ?? pt : pt;
  placerLeCouple(battle, scene, c, la, cat);
  if (!surLOccupant) displaceSmaller(get, geom); // LDB 85 l.373-374
  if (depart) get().orienterSelonLeChemin(c.id, [depart, la]);
  for (const corps of couple) bus.emit(EVT.ANIM_MOVE, { id: corps.id, path: [{ ...la }] });
  if (surLOccupant) for (const o of occupes) {
    ouvrirLaDispersion(set, {
      depuis: la, vers: { ...garanti(o.pos, o.id, 'case de l’occupant') }, unite: 'm', distance: DISTANCE_DE_DISPERSION, distancePosee: Math.max(surLOccupant.recul, sceneMetresPerTile(scene)),
      chute: { genre: 'eruption', occupantId: o.id, teleportation: t },
    }, cat);
  }
  if (surLesEngages?.arrivee) poserLesEtatsDeLaTeleportation(get, set, t, hostilesAuContactDe(scene, battle, c, la, cat), surLesEngages.etats);
}

/** L'occupant `id` sous qui la téléportation `t` surgit est rejeté en `land`, ou à la case libre la plus proche. CRB 071 l.319 */
function rejeterLOccupant(get: Get, set: SetFn, id: string, t: Teleportation, land: Pt): void {
  const { battle, scene, catalogue: cat } = get();
  const o = battle && inBattleId(battle, id);
  if (!battle || !scene || !o?.pos || !t.op.surLOccupant) return;
  const depart = { ...o.pos };
  const geom = mountOf(battle, o) ?? o;
  const tient = land.x !== depart.x || land.y !== depart.y ? !arriveeOccupee(scene, battle, geom, { ...land, z: depart.z }, cat) : false;
  const dest = tient ? { ...land, z: depart.z } : caseLibreAutourDe(scene, battle, geom, depart, cat);
  if (dest) {
    placerLeCouple(battle, scene, o, dest, cat);
    for (const corps of corpsDuCouple(battle, o)) bus.emit(EVT.ANIM_MOVE, { id: corps.id, path: [depart, { ...dest }], allure: 'repousse' });
    applyZoneCrossings(get, set, o, trajetSubi(scene, depart, dest));
  }
  poserLesEtatsDeLaTeleportation(get, set, t, [o], t.op.surLOccupant.etats);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Les téléportations dues au franchissement : la zone épuisée (`decayZones`) rend qui l'attendait. LDB 48 l.725 ; CRB 071 l.319 */
function arriveesDues(get: Get, set: SetFn): void {
  const battle = get().battle;
  for (const zone of (battle?.zones ?? []).filter((z) => z.arrivee && z.rounds <= 0)) {
    battle!.zones = battle!.zones?.filter((z) => z !== zone);
    faireArriver(get, set, garanti(zone.arrivee, zone.id, 'téléportation en attente'), zone.tiles[0]);
    set(touchActors(get()));
    bus.emit(EVT.SCENE_DIRTY);
  }
}

/** `id` a disparu, son arrivée en attente dans une zone. LDB 48 l.725 ; CRB 071 l.319 */
const estDisparu = (battle: BattleState | null, id: string): boolean => !!battle?.zones?.some((z) => z.arrivee?.id === id);

/** Ce que vaut pour `c` d'arriver en `p` par l'op `op` : les États qu'elle pose à ses hostiles, moins ceux qu'elle pose à
 *  son camp et les coups de qui reste à son contact. LDB 48 l.679, l.725 ; CRB 071 l.319 */
function valeurDeLArrivee(scene: Scene, battle: BattleState, c: Combatant, op: OpDeTeleportation, p: Pt, cat: Catalogue): number {
  const { surLOccupant, surLesEngages } = op;
  const menace = (etats: OpEtats): number => etats.reduce((n, id) => n + (entreeDe('etats', id, cat)?.aiThreat ?? 0), 0);
  const auContact = hostilesAuContactDe(scene, battle, c, p, cat);
  const occupant = surLOccupant && battle.combatants.find((o) => o.id !== c.id && o.pos && !isOutOfAction(o, cat) && seChevauchent(scene, { ...(mountOf(battle, c) ?? c), pos: positionPosee(scene, p, cat) }, o, cat));
  return (surLesEngages?.depart ? menace(surLesEngages.etats) * hostilesDe(battle, c, cat, (o) => isEngagedWith(c, o, cat)).length : 0)
    + (surLesEngages?.arrivee ? menace(surLesEngages.etats) * auContact.length : 0)
    + (occupant ? menace(surLOccupant.etats) * (effectivelyHostile(c, occupant) ? 1 : -FRIENDLY_FIRE_AVERSION) : 0)
    - (surLesEngages?.arrivee ? 0 : auContact.reduce((n, o) => n + bestAttackEV(o, c, cat), 0));
}

/** La meilleure des arrivées `possibles` du téléporté `c`, et ce qu'elle vaut de plus que de rester, au regard de `lanceur`. */
function meilleureArrivee(scene: Scene, battle: BattleState, lanceur: Combatant, c: Combatant, op: OpDeTeleportation, possibles: ReadonlyMap<string, number>, cat: Catalogue): { item: Pt; value: number } | null {
  const signe = effectivelyHostile(lanceur, c) ? -1 : 1;
  const ici = garanti(c.pos, c.id, 'case du téléporté');
  const reste = valeurDeLArrivee(scene, battle, c, { op: 'teleport', meters: 0 }, ici, cat);
  const ailleurs = [...possibles.keys()].filter((k) => k !== tileKey(ici.x, ici.y, ici.z));
  return maxBy((ailleurs.length ? ailleurs : [...possibles.keys()]).map(tileFromKey), (p) => signe * (valeurDeLArrivee(scene, battle, c, op, p, cat) - reste));
}

/** Ce que vaut pour le lanceur conduit par le moteur l'arrivée où le porte `spell` (`CastableSpell.arrivee`). */
function arriveeEsperee(get: Get, lanceur: Combatant, spell: SpellData): { arrivee?: number } {
  const { battle, scene, catalogue: cat } = get();
  const op = spellOps(spell.effects, 'caster').find((o): o is OpDeTeleportation => o.op === 'teleport');
  if (!op || !battle || !scene || !lanceur.pos) return {};
  const cases = casesDansLaPortee(formulaExpectation(op.meters, lanceur, cat), echelleDe(scene));
  return { arrivee: meilleureArrivee(scene, battle, lanceur, lanceur, op, arriveesPossibles(scene, battle, lanceur, op, cases, cat), cat)?.value ?? 0 };
}

/** La case que le moteur choisit pour la tête de la file `teleportes` de son `lanceur`. */
function arriveeDuMoteur(get: Get, lanceur: Combatant): Pt {
  const battle = garanti(get().battle, undefined, 'combat du téléporté');
  const tete = garanti(battle.teleportes?.[0], undefined, 'téléporté en tête');
  const c = garanti(inBattleId(battle, tete.id), tete.id, 'téléporté');
  return garanti(meilleureArrivee(garanti(get().scene, undefined, 'scène du combat'), battle, lanceur, c, tete.op, battle.reachable, get().catalogue), tete.id, 'case d’arrivée').item;
}

/** RECONSTITUTION DIFFÉRÉE (op `scheduleRespawn`, Gardien éternel) : PROGRAMME (file `scheduledEffects`, horloge) la
 *  ré-invocation de la créature à `gameTime + jours`, délai et nombre tirés à la porte (`DES_DUNE_OP`). `SELF_REF` se
 *  résout au porteur de fiche du défunt (`Combatant.porteurDeFiche`, #1882). Un INSTANTANÉ minimal du défunt (id/name/kind/pos)
 *  sert de lanceur à `applySummon` au déclenchement. Le `cancelFlag` (précautions) reste désamorçable par un Effet de
 *  scène. Sans position (hors grille) : pas de point de reconstitution, rien n'est programmé. Middenheim 04 p.115 */
function programmerLaReconstitution(
  set: SetFn, actor: Combatant, op: Extract<GameOp, { op: 'scheduleRespawn' }>, { jours, nombre }: { jours: number; nombre: number },
): EntreeDuJournal[] {
  if (!actor.pos) return [];
  // LDB 76 l.11 ; #1882
  const porteur = op.creature.id === SELF_REF ? actor.porteurDeFiche : { ref: op.creature.id };
  if (!porteur) throw new Error(`[scheduleRespawn] « ${actor.id} » n'a été spawné d'aucune fiche : \`creature: { id: 'self' }\` ne peut le reconstituer (#1882)`);
  const respawn: ScheduledRespawn = {
    caster: { id: actor.id, label: actor.label, kind: actor.kind, pos: { ...actor.pos } },
    summon: { porteur, count: nombre, camp: op.camp },
  };
  set((s: Jeu) => ({ scheduledEffects: [...s.scheduledEffects, { executeAt: s.gameTime + jours * MINUTES_PER_DAY, cancelFlag: op.cancelFlag, respawn }] }));
  const fait: FaitApplique = { genre: 'presence', cible: actor.id, camp: campOf(actor), raison: 'reconstitution', valeur: 1 };
  return [{ sorte: 'differe', echeance: { jours }, fait, nom: nomDe(actor) }];
}

/** Le Type de Souffle du Sort et sa ligne de Dégâts : le Type fixé du Sort, sinon celui que donne le Domaine du lanceur,
 *  par la table du Sort, puis par son Domaine des Arcanes (`DomainData.arcane`). LDB 47 l.509 ; CRB 070 l.445-453 */
function typeDuSouffleDuSort(caster: Combatant, spell: Pick<SortJoue, 'breathType'>, souffle: SouffleDuSort, cat: Catalogue): { type?: string; ligne?: LigneDeSouffle } {
  if (spell.breathType) return { type: spell.breathType.id };
  const domaine: string | undefined = arcaneDomainIdOf(caster, cat);
  const dieu = domaine === undefined ? chaosDomainOf(caster, cat) : undefined;
  const directe = souffle.types?.find((l) => l.domaines.some((d) => d === domaine) || l.dieux?.some((d) => d === dieu));
  const type = directe?.type.id ?? entreeDe('domains', domaine, cat)?.arcane?.id;
  return { type, ligne: directe ?? souffle.types?.find((l) => l.type.id === type) };
}

/** L'attaque de Souffle que délivre le Sort `spell` : la manœuvre Souffle de son Type, à ses mesures et à ses Dégâts.
 *  LDB 47 l.509 ; LDB 51 l.17 ; CRB 070 l.441-453 ; CRB 074 l.33 */
function souffleDuSort(caster: Combatant, spell: Pick<SortJoue, 'breathType' | 'damagePerSL'>, souffle: SouffleDuSort, drs: DrsDuCtx, cat: Catalogue): { type?: string; def: ManoeuvreComposee; indice: number } {
  const { type, ligne } = typeDuSouffleDuSort(caster, spell, souffle, cat);
  const composee = souffleDuType(garanti(entreeDe('maneuvers', 'souffle', cat), 'souffle', 'manœuvre du Trait Souffle'), type, undefined, cat);
  const mesure = (f: FormuleSansTirage): number => valeurSansTirage(f, caster, cat);
  const sansDegats = ligne !== undefined && ligne.degats === undefined;
  const { defense, ...sansDefense } = composee;
  return {
    type,
    indice: mesure(souffle.indice) + (ligne?.degats ?? 0) + slBonus(drs, spell.damagePerSL),
    def: {
      ...sansDefense,
      ...(souffle.sansOpposition || sansDegats || !defense ? {} : { defense }),
      ...(souffle.portee !== undefined ? { range: { plus: mesure(souffle.portee) } } : {}),
      ...(souffle.rayon !== undefined ? { blast: { plus: mesure(souffle.rayon) } } : {}),
      ...(souffle.fumee !== undefined ? { roundsDeFumee: mesure(souffle.fumee) } : {}),
      ...(sansDegats ? { effects: [] } : {}),
    },
  };
}

/** Ce que vaut l'attaque de Souffle du Sort `spell` centrée sur une cible, aux Dégâts moyens de son Projectile, ou aux siens. LDB 47 l.509 ;
 *  CRB 070 l.443 */
function valeurDuSouffleDuSort(get: Get, caster: Combatant, spell: SortJoue, souffle: SouffleDuSort): (cible: Combatant) => number {
  const { scene, battle, catalogue: cat } = get();
  const { def, indice } = souffleDuSort(caster, spell, souffle, drsMedians(cat), cat);
  const degats = isMagicMissile(spell) ? degatsMoyensDuSort(caster, spell, indice, cat) : indice;
  return (cible) => (battle ? valeurDeLaZone(scene, battle, caster, def, degats, cible, cat) ?? 0 : 0);
}

/** Bonus d'incantation CONDITIONNEL du Domaine (Aqshy, LDB 48 l.203 : +`bonus` par État `perCondition` situé à
 *  `radiusStat` m du lanceur) — PARAMÈTRE en données (`DomainData.castBonus`) ; géométrie résolue ici. */
export function domainCastBonus(
  s: Jeu, caster: Combatant, spell: { domainId?: { id: string } }, cat: Catalogue = catalogueDuProcessus(),
): number {
  const cb = entreeDe('domains', spell.domainId?.id, cat)?.castBonus;
  if (!cb || !caster.pos) return 0;
  const radius = porteeEnCases(bonusDe(caster, cb.radiusStat, undefined, cat), echelleDe(s.scene));
  let pions = 0;
  for (const c of s.battle?.combatants ?? []) {
    if (!c.pos || isOutOfAction(c, cat)) continue;
    if (distanceDeCombat(s.scene, caster, c, cat) <= radius) pions += stacks(c, cb.perCondition, cat);
  }
  return cb.bonus * pions;
}

/** `lanceur` est-il « à proximité d'une Influence corruptrice » (LDB 46 l.89 / page 182) ? Data-driven :
 *  soit le lieu est marqué corrompu (flag de scène/campagne `corruption`, posé par un Effet setFlag de
 *  l'éditeur — décision D1), soit un combattant présent rayonne la Corruption (Trait `corruption`, réutilise
 *  `worstCorruptionExposure`), soit un combattant présent PORTE une malepierre (« Se trouver à proximité
 *  d'une malepierre », `data/trappings.json`, reconnue par sa DONNÉE via `malepierreItemOf` — jamais par
 *  id), soit un combattant présent est exposé chaque jour par ce qu'il porte (`exposeChaqueJour`). ADE II 04 l.166, l.183.
 *  La malepierre ne compte pas pour qui la maîtrise (`maitriseLaMalepierre`). CRB 070 l.139
 *  Le Trait du lanceur ne compte pour lui que sous la « Règle du 8 » : LDB 46 l.89 ; VDM 02 l.159 ; CRB 070 l.129.
 *  Consommé par `tiragesDImparfaite` et par la table relevée (`applyMiscast`). */
export function castNearCorruption(get: Get, lanceur: Combatant): boolean {
  if (get().flags['corruption']) return true;
  const { battle, catalogue: cat } = get();
  const horsDeCause = politiqueDIncantation('influenceCorruptrice', cat) !== 'unitesA8';
  if (battle && worstCorruptionExposure(horsDeCause ? battle.combatants.filter((c) => c.id !== lanceur.id) : battle.combatants, cat)) return true;
  const combatants = battle ? battle.combatants : get().party;
  const horsDeCompte = maitriseLaMalepierre(lanceur, cat);
  return combatants.some((c) => (!horsDeCompte && !!malepierreItemOf(c)) || exposeChaqueJour(get, c));
}

/** Aura anti-Sort qui frappe la CIBLE d'un Sort (`ActiveEffect.castWard`, posé par l'op du même nom —
 *  `LDB 43 l.139-145`), rendue en ligne NOMMÉE à la valeur de son op : le libellé et le renvoi Codex
 *  sont ceux de l'ENTITÉ qui a posé l'aura, la provenance ceux de son PORTEUR. Sorts seulement (les
 *  Prières passent par Prière, pas Langue). Une SEULE ligne même sous plusieurs auras : la plus forte
 *  (plus grand écart à 0), à égalité la première dans l'ordre des combattants puis de leurs effets.
 *  Hors combat (pas de géométrie), l'aura ne s'applique pas. */
export function castWardLine(s: JeuAvecCatalogue, target: Combatant, spell: SpellLike): ModLine | null {
  if (castInfoIsPrayer(spell)) return null;
  if (!target.pos) return null;
  const cat = catalogueDu(s);
  let best: ModLine | null = null;
  for (const w of s.battle?.combatants ?? []) {
    if (isOutOfAction(w, cat) || !w.pos) continue;
    for (const e of effetsAgissants(w)) {
      if (!e.castWard) continue;
      if (distanceDeCombat(s.scene, w, target, cat) > porteeEnCases(e.castWard.radiusMeters, echelleDe(s.scene))) continue;
      if (!best || Math.abs(e.castWard.mod) > Math.abs(best.value))
        best = { label: e.label, value: e.castWard.mod, famille: 'jet', ref: effectRef(e), by: [{ id: w.id }] };
    }
  }
  return best;
}
/**
 * Modificateurs de CONTEXTE d'un Test d'Incantation, NOMMÉS et chiffrés — SOURCE UNIQUE de la somme
 * que le jet applique et que l'aperçu annonce, et de celle d'un Test de Focalisation, sans l'aura : l'aura anti-Sort sur la CIBLE (`castWardLine`,
 * LDB 43 l.139-145), l'attribut de Domaine (Aqshy, LDB 48 l.203) et le bonus d'ENVIRONNEMENT de
 * Domaine (Ghyran, LDB 48 l.690). Les Vents Tourbillonnants restent HORS de cette somme : leur
 * révélation (Seconde vue) décide de leur présence dans l'APERÇU, pas dans le jet.
 * `skipWard` : Zone non encore posée — aucune cible désignée, donc pas de protection individuelle.
 */
export function castContextMods(
  s: Jeu, caster: Combatant, target: Combatant, spell: SpellLike,
  opts: { skipWard?: boolean; kind?: 'focalisation' } | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): { mods: ModLine[]; total: number; ward: number; domain: number; env: number } {
  const wardLine = opts?.skipWard ? null : castWardLine(s, target, spell);
  const ward = wardLine?.value ?? 0;
  const sortDuDomaine = auDomaineDuLancement(caster, spell, cat); // LRCC 23 l.105
  const domain = domainCastBonus(s, caster, sortDuDomaine, cat);
  const env = domainEnvironmentBonus(sortDuDomaine, s.scene?.environment, opts?.kind ?? 'incantation', cat);
  // La ligne de Domaine (attribut ET environnement) porte SON Domaine en référence : c'est lui, pas une
  // règle générique, qui décrit le bonus (Aqshy/Ghyran — LDB 48 l.203/690).
  const dref = sortDuDomaine.domainId ? { category: 'domains', id: sortDuDomaine.domainId.id } : undefined;
  const mods: ModLine[] = [
    ...(wardLine ? [wardLine] : []),
    ...(domain ? [{ label: 'Domaine', value: domain, famille: 'jet' as const, ref: dref }] : []),
    ...(env ? [{ label: 'Environnement', value: env, famille: 'jet' as const, ref: dref }] : []),
  ];
  return { mods, total: ward + domain + env, ward, domain, env };
}

/**
 * ENTRÉE DE RÈGLE d'un Test de Contraction (LDB 20) — DISCRIMINANT de bande, jamais un libellé :
 *  - `infection` : Infection Mineure d'après Blessure critique (LDB 20 l.90) ;
 *  - `contagion` : exposition à une créature/source infectée (LDB 20 l.25/l.51) ;
 *  - `chirurgie` : suites d'une opération (LDB 10 l.184, hors combat).
 * Deux entrées peuvent réclamer la MÊME maladie au MÊME personnage — d'où deux fenêtres, pas une.
 */
export type ContractionEntry = 'infection' | 'contagion' | 'chirurgie';

/** LDB 18 l.298 ; LDB 20 l.25, l.51, l.90 ; EDO App.2 l.228-230 */
interface CombatEndDiseaseTest extends EpreuveDeMaladie { entry: ContractionEntry; disease: string; label: PlayerText; instant?: boolean; transmetteur?: DiseaseExposure['transmetteur'] }

/**
 * DÉCIDE et CONSOMME les Tests de fin de combat DUS pour le porteur `c` retenu par `ouvrirLaFinDeRencontre`
 * (LDB 18 l.298 ; LDB 20 l.25, l.51, l.90 ; LDB 19 ; #143 ; #6306) — SOURCE UNIQUE de
 * la décision : les marqueurs (`tookCriticalThisFight`/`woundDressed`/`diseaseExposure`) sont purgés ICI
 * (idempotent). Retourne la LISTE des Tests de Contraction de maladie dus + le NIVEAU d'exposition à la
 * Corruption (worst des créatures affrontées) s'il la reçoit (`recoitLaCorruption`), ou `null`. PUR de RNG (aucun
 * jet) : le jet vit dans l'étape de cascade (manuel) OU dans la résolution inline (non-interactif).
 */
function decideCombatEndHeroTests(
  c: Combatant, worstCorruption: import('../engine/corruption').ExposureLevel | null, jour: number, cat: Catalogue,
): { diseases: CombatEndDiseaseTest[]; aTirer: EpreuveATirer[]; corruption: import('../engine/corruption').ExposureLevel | null } {
  const dm = regle('maladie-mode', cat) as string;
  const diseases: CombatEndDiseaseTest[] = [];
  // Infection Mineure post-critique (LDB 20 l.90) : Résistance Très Facile (+60) — sauf blessure PANSÉE
  // (LDB 18 l.298). Règle « Utilisation des Maladies » : seul 'full' (RAW) applique l'Infection Mineure.
  if (c.tookCriticalThisFight && entreeOfferteDe('maladies', 'infection-mineure', cat)) {
    const dressed = c.woundDressed;
    if (!c.dead && !dressed && dm === 'full' && expositionDue(c, 'infection-mineure', jour, cat))
      diseases.push({ entry: 'infection', disease: 'infection-mineure', sujet: sujetDeContraction('infection-mineure', cat), difficulty: 'tresFacile', label: stepPrecision(refLabel('maladies', { id: 'infection-mineure' }, undefined, cat), tr('step.blessureCritique')) });
  }
  c.tookCriticalThisFight = false; // consommé (idempotent)
  c.woundDressed = false;
  // Exposition aux Maladies (LDB 20 l.25/51 ; LDB 85 l.187/225) — SOURCE UNIQUE `diseaseExposure` (Infecté/
  // Rongeur/Maladie/munition/Contagieux exposent via l'op `exposeDisease`). Épreuve = celle de la
  // maladie (`epreuveDeContraction`), décalée des crans de l'exposition (Contagieux, EDO App.2
  // l.228-230 : « 2 niveaux plus difficile » → shift −2 ; « incubation “Instantanée” » → `instant`).
  // 'off' : aucune contraction.
  const { tests, aTirer } = c.dead ? { tests: [], aTirer: [] } : contagionsDues(c, c.diseaseExposure ?? [], jour, cat);
  diseases.push(...tests);
  c.diseaseExposure = undefined;
  return { diseases, aTirer, corruption: !c.dead && recoitLaCorruption(c, cat) ? worstCorruption : null };
}

/** Les Tests de Contraction que doivent les `expositions` du `porteur` (op `exposeDisease`) le jour `jour` :
 *  l'épreuve de la maladie (`epreuveDeContraction`), sa Difficulté décalée des crans de l'exposition ; ou l'épreuve
 *  qu'elle tire d'abord (`aTirer`). LDB 20 l.25/51 ; EDO App.2 l.228-230 ; CRB 039 l.29 ; Lustria 79 l.111-126 */
export function contagionsDues(porteur: PorteurDeMaladies, expositions: readonly DiseaseExposure[], jour: number, cat: Catalogue): { tests: CombatEndDiseaseTest[]; aTirer: EpreuveATirer[] } {
  const tests: CombatEndDiseaseTest[] = [];
  const aTirer: EpreuveATirer[] = [];
  if (regle('maladie-mode', cat) === 'off') return { tests, aTirer };
  for (const { disease, difficultyShift: crans = 0, instant, transmetteur } of expositions) {
    const def = diseaseDefs(cat)[disease];
    if (!def || !expositionDue(porteur, def.id, jour, cat)) continue;
    if (tireSonEpreuve(def.id, cat)) {
      aTirer.push({ maladieId: def.id, crans, ...(instant ? { instant: true } : {}) });
      continue;
    }
    const { sujet, difficulty } = epreuveDeContraction(def.id, cat);
    tests.push({
      entry: 'contagion',
      disease: def.id,
      sujet,
      difficulty: easeDifficulty(difficulty, crans),
      label: stepPrecision(tr('step.contagion'), refLabel('maladies', { id: def.id }, undefined, cat)),
      ...(instant ? { instant: true } : {}),
      ...(transmetteur ? { transmetteur } : {}),
    });
  }
  return { tests, aTirer };
}

/** HORS COMBAT, les expositions des porteurs `ids` (`porteurParId` : héros, réserve, bête qui suit le groupe ; op
 *  `exposeDisease`) se résolvent tout de suite : une bande de Tests de Contraction par maladie et épreuve, même
 *  applier que le bilan de combat ; les marqueurs sont consommés. LDB 20 l.25/51 ; Lustria 87 l.51 */
export function ouvrirLesContagions(get: Get, set: SetFn, ids: readonly string[]): void {
  const exposes = ids.flatMap((id) => {
    const h = porteurParId(get(), id);
    return h?.diseaseExposure?.length ? [h] : [];
  });
  if (!exposes.length) return;
  const bandes = new Map<string, { test: CombatEndDiseaseTest; porteurs: Combatant[] }>();
  const epreuves: { id: string; aTirer: EpreuveATirer[] }[] = [];
  for (const h of exposes) {
    if (h.dead) continue;
    const { tests, aTirer } = contagionsDues(h, h.diseaseExposure ?? [], dayIndex(get().gameTime), get().catalogue);
    epreuves.push({ id: h.id, aTirer });
    for (const d of tests) {
      const cle = `${d.disease}|${JSON.stringify(d.sujet)}|${d.difficulty}|${d.instant ? 'instant' : ''}|${JSON.stringify(d.transmetteur ?? null)}`;
      const bande = bandes.get(cle) ?? { test: d, porteurs: [] };
      bande.porteurs.push(h);
      bandes.set(cle, bande);
    }
  }
  for (const h of exposes) h.diseaseExposure = undefined;
  set((s) => ecrireActeur(s, exposes.map((h) => h.id), (h) => ({ ...h })));
  for (const { test, porteurs } of bandes.values()) {
    ouvrirLaBandeDeContraction(get, set, porteurs, test, test.label);
  }
  for (const { id, aTirer } of epreuves) ouvrirLesEpreuves(get, set, id, aTirer);
}

/** Pire Degré d'EXPOSITION à la Corruption que portent les non-héros parmi les `combattants` de la rencontre, quel que
 *  soit leur camp, désigné par l'id de son Trait, avec le libellé de son registre — `null` si aucun n'est corrompu.
 *  LDB 85 l.87 ; LDB 19 l.27, l.41 */
function worstCorruptionExposure(combattants: readonly Combatant[], cat: Catalogue): { level: ExposureLevel; label: string } | null {
  const rangs = combattants
    .filter((c) => !estUnHeros(c))
    .flatMap((c) => (c.traits ?? []).filter((t) => t.id === 'corruption').map((t) => EXPOSURE_LADDER.indexOf(t.arg as ExposureLevel)));
  const pire = Math.max(-1, ...rangs);
  if (pire < 0) return null;
  const level = EXPOSURE_LADDER[pire];
  return { level, label: libelleDeSpecSource('exposureLevels', level, cat) };
}

/**
 * ROUTE une bande par PILOTE : les rangées des porteurs pilotés à la main rejoignent la cascade
 * INFLUENÇABLE (`steps`), les autres (cadence auto, siège absent, hors d'action) forment une bande
 * RÉSOLUE D'OFFICE — jamais silencieuse : son applier applique et journalise. Une étape que la
 * fabrique a REFUSÉ de bander suit le chemin d'origine (elle ne peut pas se dissoudre dans une
 * scission de rangées). Couture COMMUNE aux deux familles que la fin de combat consomme : ses propres
 * jets de bilan et la file d'entretien différée.
 */
function routeBandByPilot(
  get: Get, set: SetFn, band: BuiltCascadeStep, steps: BuiltCascadeStep[], manual: (id: string) => boolean,
): void {
  if (!band.participants) {
    const c = band.actorId ? porteurParId(get(), band.actorId) : undefined;
    if (c && manual(c.id)) steps.push(band);
    else runCascadeImmediate(get, set, [band]);
    return;
  }
  const { kept, others } = splitBandRows(band, manual);
  if (kept) steps.push(kept);
  if (others) runCascadeImmediate(get, set, [others]); // conséquence appliquée + journalisée par l'applier
}

/** La fin de rencontre de la `battle` conclue : un geste différé encore en attente ne partira plus, ses télégraphes
 *  s'effacent (#3058), puis la fin de rencontre se décide sur ses combattants (`ouvrirLaFinDeRencontre`). */
function ouvrirLaFinDeLaBataille(get: Get, set: SetFn, battle: BattleState, borne?: 'combatEndBoundary'): void {
  for (const c of battle.combatants) effacerLesTelegraphes(get, set, c.id);
  ouvrirLaFinDeRencontre(get, set, battle.combatants, borne);
}

/**
 * CASCADE de fin de combat (LDB 18/19/20) : la fin de rencontre de la bataille (`ouvrirLaFinDeLaBataille`), puis la
 * séquence RÉELLEMENT ouverte porte `combatEndBoundary` : à sa fermeture, le store enchaîne sur `finishCombatEnd`
 * (writeback + écran de victoire).
 */
export function openCombatEndCascade(get: Get, set: SetFn): void {
  const battle = get().battle;
  if (!battle) return;
  ouvrirLaFinDeLaBataille(get, set, battle, 'combatEndBoundary');
  // Un Test d'amputation surfacé peut l'avoir ouverte à lui seul (`startCascade` renonce sur `steps` vide).
  // Sans la borne, sa fermeture rappellerait `openCombatEndCascade` et rejouerait l'Exposition à la
  // Corruption, dont le Degré n'est pas un marqueur.
  bornerLaSequenceOuverte(get, set, 'combatEndBoundary');
}

/**
 * DÉCISION de fin de RENCONTRE (LDB 18/19/20) sur ses `combattants` — la bataille, ou la série d'attaques subies
 * (`fermerLaSerieSubie`) : elle PRÉCÈDE le report (`sortieDeRencontre`), qui perd les marqueurs de rencontre.
 *
 * « Une situation = une fenêtre » (#1117 L4) : les Tests dus sont bâtis pour TOUS les porteurs vivants
 * (`followsCharacterRules`, ou bête possédée : `possessionEnJeu`, #143, #6306), puis
 * REGROUPÉS par ENTRÉE DE RÈGLE (`combatEndBands`) — une bande par (Infection post-critique | Contagion
 * d'une maladie), UNE bande pour l'Exposition à la Corruption (le Degré est GLOBAL : le pire des
 * créatures affrontées). Chaque bande est ensuite SCINDÉE par pilote (`routeBandByPilot`) : rangées
 * pilotées à la main dans la cascade influençable (Chance/Résilience offertes, conséquence à la
 * validation), les autres résolues d'office.
 *
 * Les marqueurs sont consommés ici. La bataille donne sa borne de dénouement à la séquence ouverte.
 */
function ouvrirLaFinDeRencontre(get: Get, set: SetFn, combattants: readonly Combatant[], borne?: 'combatEndBoundary'): void {
  const corr = worstCorruptionExposure(combattants, get().catalogue);
  const steps: BuiltCascadeStep[] = [];
  const monos: BuiltCascadeStep[] = [];
  const inlineLines: EntreeDuJournal[] = [];
  // Amputations DIFFÉRÉES à la fin de la rencontre (LDB 18 l.171 : « Une fois la rencontre terminée… ») :
  // le nœud ARMÉ au critique (`Trauma.pendingAmputation`, enjeu posé) part par la PORTE canonique — porteur
  // SURFACÉ : étape influençable APPENDÉE à la cascade 'combat' de fin de combat (`startCascade` OU-e la
  // borne quand `openSequence` suit), en bataille comme à la fermeture d'une série (`fermerLaSerieSubie`, la série
  // encore posée) ; sinon voie inline de la porte, dont le journal est drainé ici.
  for (const c of combattants) {
    if (c.dead) continue;
    for (const { critiqueId, location, label, flow } of prendreAmputationsDifferees(c)) {
      const avant = comptePorteursDeSuite(get());
      routeTriggeredTest(get, set, c, c, flow, {
        idNeuf: get().forgerUnId, auteurId: null, label,
        ...(critiqueId ? { critiqueId, location, origineDuCoup: 'critique' } : {}),
      });
      if (critiqueId) finirLesCritiques(get, set, c, {
        enAttente: comptePorteursDeSuite(get()) > avant,
        fins: [{ verbe: 'cloreLeCritique', cibleId: c.id, critiqueId, auteurId: null, location, label, pertes: [] }],
      }, inlineLines);
    }
  }
  inlineLines.push(...drainPendingLog(get, set).map((e) => e.entree));
  const exposes = new Map<string, Combatant>();
  for (const c of combattants) {
    if (c.dead || !(followsCharacterRules(c) || possessionEnJeu(get(), c.id)?.nature === 'bete')) continue; // LDB 18 l.5 ; LDB 20 l.14, l.25, l.206 ; #143 ; #6306
    const decided = decideCombatEndHeroTests(c, corr?.level ?? null, dayIndex(get().gameTime), get().catalogue);
    for (const d of decided.diseases) {
      // L'id porte l'ENTRÉE DE RÈGLE en plus de la maladie : l'Infection post-critique et la Contagion
      // peuvent viser la MÊME maladie chez le MÊME personnage (LDB 20 l.90 vs l.25/l.51) — deux étapes de
      // même id étaient injoignables (la surface de rangée keye par id nu).
      const step = monoStep({
        id: `maladieDeFinDeCombat-${c.id}-${d.entry}-${d.disease}`, kind: 'maladieDeFinDeCombat', actor: c, icon: 'medical/infection',
        difficulty: d.difficulty,
        ligne: { ...ligneDeContraction(c, d.disease, get().catalogue, d.sujet, d.transmetteur), combat: { kind: 'test' } },
        label: d.label, meta: { entry: d.entry, disease: d.disease, ...(d.instant ? { instant: true } : {}), ...(d.transmetteur ? { transmetteur: d.transmetteur } : {}) },
        stake: combatStakeRef('combat-fin-maladie', { entryId: d.disease }, get().catalogue),
        menace: 'maladie', // Test de Contraction = « résister à la Maladie » (Résistance (Menace), LDB 10)
      }, get().catalogue);
      pousseSi(monos, step);
    }
    steps.push(...etapesDesEpreuves(c.id, decided.aTirer, steps.length, get().catalogue));
    if (decided.corruption) exposes.set(c.id, c);
  }
  // ADE3 70 l.47
  for (const c of [...exposes.values()]) for (const lie of liesParLaCorruption(get(), c)) if (!exposes.has(lie.id)) exposes.set(lie.id, lie);
  if (corr) for (const c of exposes.values()) {
    const { test } = testDExposition('physique', undefined, get().catalogue);
    const step = monoStep({
      id: `corruptionDeFinDeCombat-${c.id}`, kind: 'corruptionDeFinDeCombat', actor: c, icon: 'navigation/mutation',
      difficulty: test.difficulty,
      ligne: { test: { skill: test.skill }, combat: { kind: 'test' } },
      label: stepPrecision(tr('step.expoCorruption'), dataLabel(corr.label)), meta: { level: corr.level },
      // L'enjeu DIT le coût de l'échec, lu à l'applier : `corruptionGain(niveau, false, …)` est constant
      // par niveau (1/2/3) — la valeur interpolée vient donc du MÊME calcul que la conséquence.
      stake: combatStakeRef('combat-fin-corruption', { values: { niveau: corr.label, gainEchec: corruptionGain(corr.level, false, 0, get().catalogue) } }, get().catalogue),
      menace: 'corruption', // Test d'Exposition = « résister à la Corruption » (Résistance (Menace), LDB 10)
    }, get().catalogue);
    pousseSi(monos, step);
  }
  // Rangée qui rejoint la cascade influençable : porteur SURFACÉ (#1262 — le héros d'un autre siège en
  // est, c'est SON joueur qui roule) et pas hors d'action, sinon par sa fuite. `isOutOfAction` est le critère MÉTIER du
  // site : ici il fait tomber le Test dans la voie RÉSOLUE D'OFFICE (il est jeté), là où la fin de Round
  // le SAUTE tout court (`openRoundEndCascade`) — divergence MESURÉE (#1265).
  const manual = (id: string) => { const c = actorIn(get(), id); return !!c && surfaceOf(get, c.id) && (partiDebout(c) || !isOutOfAction(c, get().catalogue)); };
  // Le dé d'entretien appartient aussi au héros du groupe resté hors de la file (#253, CRB 038 l.13), celui d'une
  // Exposition partagée au lié qui n'est pas de la rencontre (ADE3 70 l.47).
  const pilote = (id: string) => {
    const c = porteurParId(get(), id);
    return !!c && surfaceOf(get, id) && (partiDebout(c) || !isOutOfAction(c, get().catalogue));
  };
  if (inlineLines.length) get().ecrireAuJournal(inlineLines);
  for (const band of combatEndBands(monos)) routeBandByPilot(get, set, band, steps, pilote);
  // Tests d'entretien du FRANCHISSEMENT DE JOUR mis en file pendant le combat (#253) : consommés ICI, à la
  // MÊME cadence-awareness que les jets de fin de combat — la file porte des BANDES (#1117 L3), scindées
  // par le MÊME routage. 3ᵉ des TROIS bâtisseurs à passer par la fabrique — une file écrite par un build
  // antérieur y redevient bande au lieu de s'appliquer en MONO.
  // La file est VIDÉE (jamais rejouée) ; `lastUpkeepDay` garde l'anti-double-résolution.
  const queued = get().deferredUpkeepQueue;
  if (queued.length) {
    // Jusqu'au dernier jet d'office, la file retient les PNJ hébergés pour plusieurs Tests (#5350).
    const pilotage = momentDeLaRecuperation(get().catalogue) === 'finDuJour' ? pilote : manual;
    for (const st of nightBands(queued)) routeBandByPilot(get, set, st, steps, pilotage);
    set({ deferredUpkeepQueue: [] });
  }
  // TOUTE la séquence est MINTÉE : les jets bâtis ici (`monoStep`, `combatEndBands`/`splitBandRows` →
  // `bandStep`) comme ceux venus de la file, qui est elle-même typée à la marque (#1262 V2) — la dernière
  // ouverture de combat par littéral passe donc par la porte.
  if (steps.length) openSequence(get, set, { title: tr('step.consequencesDuCombat'), icon: 'etat/hemorragique', purpose: 'combat', steps, borne });
  if (queued.length) libererLesPnjsHeberges(get, set);
}

/**
 * La conséquence d'un `kind` de fin de combat SOUS FORME DE BANDE (#1117 L4) : la boucle PAR RANGÉE
 * (verdict sur SA rangée, conséquence attribuée à SON porteur) est écrite ICI une fois pour toutes —
 * calque de `bandeDeNuit`. Une étape sans rangées RENONCE (fail-closed) : un jet de bilan de combat
 * ne s'applique qu'en bande.
 *
 * Aucune `applique` d'étape : les lignes partent au journal PAR RANGÉE (`denouerLaRangee`, `row.outcome` les rend
 * dans la fenêtre), jamais en bloc d'étape — deux porteurs ne partagent pas une issue.
 */
function bandeDeFinDeCombat(
  rowFn: (get: Get, set: SetFn, band: CascadeStep, row: BatchParticipant, hero: Combatant, meta: CascadeStepMeta) => Applique,
): CascadeApplier {
  return (get, set, step) => {
    if (!step.participants) return;
    for (const row of step.participants) {
      const hero = porteurParId(get(), row.id);
      if (!hero || !row.result) { row.outcome = []; continue; }
      for (const l of denouerLaRangee(row, rowFn(get, set as SetFn, step, row, hero, combatEndRowMeta(step, row)))) get().ecrireAuJournal(l.entree);
    }
    set(touchActors(get()));
    return {};
  };
}

/** Les Points que doit la rangée jetée `row` de la bande d'Exposition de fin de combat `band` (`corruptionGain`, selon
 *  son Degré et son DR) ; 0 sans Degré ni dé. LDB 19 l.35 ; LDB 19 l.48 ; LDB 19 l.58 */
function gainDeLaRangeeDExposition(band: CascadeStep, row: BatchParticipant, cat: Catalogue): number {
  const level = combatEndRowMeta(band, row).level as ExposureLevel | undefined;
  return level && row.result ? corruptionGain(level, row.result.success, Math.max(0, row.result.sl), cat) : 0;
}

/** Les faits que prévoit la rangée `row` de la bande `band`, jetée et non validée (#4574) : l'Exposition à la Corruption,
 *  le fait de son gain (`faitDuGainDeCorruption`). Ce que le Test du seuil d'un porteur qu'aucun siège ne tient décide
 *  à la validation (`corruptionFlow.gainCorruption`, LDB 19 l.70) n'en est pas : un dé le tire. */
export function faitsPrevusDeLaRangee(s: JeuAvecCatalogue, band: CascadeStep, row: BatchParticipant): FaitApplique[] {
  const hero = porteurParId(s, row.id);
  if (band.kind !== 'corruptionDeFinDeCombat' || !hero || !row.result) return [];
  const gain = gainDeLaRangeeDExposition(band, row, catalogueDu(s));
  const fait = gain > 0 ? faitDuGainDeCorruption(s, hero, gain, catalogueDu(s)) : null;
  return fait ? [fait] : [];
}

/** Ouvre le Test de Contraction du patient après une Chirurgie. LDB 10 l.184 */
export function openContractionCascade(get: Get, set: SetFn, patient: Combatant, disease: string, difficulty: Difficulty, title: string): void {
  ouvrirLaBandeDeContraction(get, set, [patient], { entry: 'chirurgie', disease, sujet: sujetDeContraction(disease, get().catalogue), difficulty }, title);
}

/** Ouvre HORS COMBAT une bande de Tests de Contraction de `disease` pour `porteurs` (applier `maladieDeFinDeCombat`). */
function ouvrirLaBandeDeContraction(
  get: Get, set: SetFn, porteurs: readonly Combatant[], test: Pick<CombatEndDiseaseTest, 'entry' | 'disease' | 'sujet' | 'difficulty' | 'instant' | 'transmetteur'>, title: string,
): void {
  const { entry, disease, sujet, difficulty, instant, transmetteur } = test;
  const { catalogue: cat } = get();
  const bande = bandeDeContraction(`infection-${porteurs.map((p) => p.id).join('-')}-${entry}-${disease}`, 'maladieDeFinDeCombat', dataLabel(title),
    { entry, disease, difficulty, instant, transmetteur }, porteurs.map((p) => porteurDeContraction(p, disease, sujet, cat, transmetteur)), cat);
  openBand(get, set, { ...bande, title, purpose: 'test' });
}

/**
 * COUTURE UNIQUE « la mort ou l'indisponibilité libère la place » — le seul endroit qui
 * traduise « ce corps est hors d'action » en « sa chaise est rendue ». Appelée là où la mise hors de
 * combat est ACTÉE : le balayage `constaterLesMisesHorsDeCombat` (tous les chemins de bascule d'un combattant, garde
 * d'unicité `slainNotified`, #5347) et l'entretien hors combat de `avancerLeTemps` (agonie, Hémorragie, Poison, Flammes —
 * la seule voie par laquelle un corps s'éteint sans combat).
 *
 * L'oracle de disponibilité est bâti ICI, où le groupe ET le combat sont lisibles : un héros du
 * groupe doit être vivant et debout (`isOutOfAction` couvre mort, Inconscient, Mort Subite) ; un PNJ
 * de scène ne devient indisponible qu'en tant que combattant enrôlé (hors combat, sa disparition
 * passe par `removeEntities`, qui renormalise déjà).
 * No-op complet — et référence de scène INCHANGÉE — si personne n'est assis ou si tout le monde tient.
 */
export function releaseSeatsOfDowned(get: Get, set: SetFn): void {
  const scene = get().scene;
  if (!scene?.seatAssignments) return;
  const party = get().party;
  const combattants = get().battle?.combatants;
  const next = releaseUnavailableSeats(scene, (o) => {
    if (o.kind === 'groupe') {
      const hero = party[o.rang - 1];
      return !!hero && !hero.dead && !isOutOfAction(hero, get().catalogue);
    }
    const c = combattants?.find((x) => x.id === o.entityId.id);
    return !c || !isOutOfAction(c, get().catalogue);
  });
  if (next !== scene) set({ scene: next });
}

/**
 * Un combat MET DEBOUT ceux qu'il enrôle : chaque corps devenu combattant quitte la place assise
 * qu'il tenait — le PNJ attablé comme un HÉROS, dont le combattant porte l'id du membre de `party` :
 * son EMPLACEMENT (rang) se déduit de `party`, puisqu'une place de groupe désigne un rang, pas un id
 * (les deux formes d'occupant se lèvent donc pour un même combattant, et il n'y a pas deux coutures).
 * PURE — rend la scène à écrire, que l'appelant fond dans SA propre écriture (l'ouverture de combat
 * en a déjà une), donc AVANT toute capture de mutation ; la SUPPRESSION des corps hors d'action
 * passe, elle, par `removeEntities`, qui renormalise à son tour.
 * Rend la scène d'entrée, même référence, si personne n'était assis.
 */
export function releaseSeatsOfCombatants<S extends Scene | null>(
  scene: S,
  combatants: readonly Pick<Combatant, 'id'>[],
  party: readonly Pick<Combatant, 'id'>[],
): S {
  if (!scene?.seatAssignments) return scene;
  let next: Scene = scene;
  for (const c of combatants) {
    next = releaseSeat(next, { kind: 'entite', entityId: { id: c.id } });
    const rang = party.findIndex((h) => h.id === c.id) + 1;
    if (rang) next = releaseSeat(next, { kind: 'groupe', rang });
  }
  return next as S;
}

/** Fin de combat : réécrit l'état persistant de chaque héros (Blessures, critiques, mort, États
 *  persistants) vers sa copie de place, `party` ou la réserve de sa compagnie (`herosPlaces`, #5251, #5252). Idempotent ;
 *  les champs non persistants de la copie de place sont conservés. Après ce report (`battle.over`, `apresLeReport`), la
 *  copie de place fait seul foi : toute recherche d'un héros la rend et toute écriture la touche (`acteursEnJeu`),
 *  fenêtres de fin encore ouvertes comprises. #4860 */
export function finalizeBattle(get: Get, set: SetFn): void {
  const { battle, party, compagnies, catalogue: cat } = get();
  if (!battle) return;
  // Effets « fin de combat » authorés de chaque combattant survivant (inerte tant qu'aucune donnée ne
  // porte un effet `onCombatEnd`) → collectés dans le journal de fin de combat.
  const endLines: EntreeDuJournal[] = [];
  emitCombatEvent('onCombatEnd', {
    get, set, battle, sink: (entree) => endLines.push(entree),
    audience: battle.combatants.filter((c) => !isOutOfAction(c, cat)),
    
  });
  // Couture de RETOUR complète (`REPORT_DE_COMBATTANT`, #2312) : ce qui est propre à la rencontre
  // (`outOfRencontre`, LDB 17 l.31) n'en sort pas.
  const sortieDuReport: Applique = [];
  const reporte = (h: Combatant): Combatant => {
    const c = inBattleId(battle, h.id);
    return c ? sortieDeRencontre(h, c, sortieDuReport, cat) : h;
  };
  // Les PNJ de la scène qui tiennent encore sortent de même, sur leur fiche d'avant (`ficheDuPnjDeScene`) dont ils
  // gardent le camp et la monture, que la déclaration du membre posait pour cette rencontre. #2333
  const scene = get().scene;
  const entIds = new Set(scene?.entities.map((e) => e.id));
  const fichesDesPnj = battle.combatants.flatMap((c) => {
    const avant = entIds.has(c.id) && !isOutOfAction(c, cat) && !party.some((h) => h.id === c.id) ? ficheDuPnjDeScene(get(), c.id, null) : undefined;
    return avant ? [{ ...sortieDeRencontre(avant, c, sortieDuReport, cat), kind: avant.kind, mountable: avant.mountable }] : [];
  });
  set({ party: party.map(reporte), compagnies: compagnies.map((c) => ({ ...c, reserve: c.reserve.map((m) => ({ ...m, heros: reporte(m.heros) })) })) });
  garderLesFichesDesPnj(get, set, fichesDesPnj);
  // Possession en pièce (#618 SOCLE POSSESSIONS) — convention `Combatant.id === Possession.uid` (`pos-N`).
  // Morte → `destroyed:true` (items/cargo restent CO-LOCALISÉS sur la Possession, comme la bête abandonnée en
  // voyage, `travelFlow.ts`) ; une bête, vive ou morte, garde son état de corps tel qu'il sort de la rencontre pour un
  // héros (`carryOverState`, `ecrireLeCorpsDeLaBete`), et sa Focalisation et sa Dissipation d'avant la rencontre ; une autre possession qui porte `wounds` l'écrit, clampé à SON max. #6143
  const possessions = get().possessions;
  if (possessions.length) {
    let changed = false;
    const nextPossessions = possessions.map((p) => {
      const c = inBattleId(battle, p.uid);
      if (!c) return p;
      if (p.nature === 'bete') {
        const suivante = ecrireLeCorpsDeLaBete(p, { ...c, ...carryOverState(c, sortieDuReport, cat), focus: p.corps?.focus, dispel: p.corps?.dispel }, cat);
        if (suivante !== p) changed = true;
        return suivante;
      }
      if (c.dead) { changed = true; return { ...p, destroyed: true }; }
      if ('wounds' in p && p.wounds) {
        const current = Math.max(0, Math.min(c.wounds.current, p.wounds.max));
        if (current !== p.wounds.current) { changed = true; return { ...p, wounds: { ...p.wounds, current } }; }
      }
      return p;
    });
    if (changed) set({ possessions: nextPossessions });
  }
  // DSLF 104 l.17-19 ; #7467
  const tour = get().tourDeCampagne;
  const [jouee, ...suivantes] = tour?.rencontres ?? [];
  if (tour && jouee && 'camps' in jouee) set({ tourDeCampagne: { ...tour, rencontres: [{ ...jouee, enfuis: battle.combatants.filter(partiDebout).map((c) => c.id) }, ...suivantes] } });
  endLines.push(...sortieDuReport);
  if (endLines.length) get().ecrireAuJournal(endLines);
  // #30/#296 — Blessures de COQUE persistantes : si une coque du combat EST le navire de campagne
  // son état de fin de combat est écrit sur `CampaignVessel.wounds` (SOURCE
  // UNIQUE) — le voyage maritime/fluvial en repart, et `reprendreLeVoyage` recharge la copie de travail
  // (`travelPlan.vehicle`) restée en mémoire depuis AVANT ce combat.
  const vessel = get().vessel;
  const hull = battle.combatants.find((c) => estLeNavireDeCampagne(c, vessel));
  if (vessel && hull) {
    setVesselHull(get, set, hull.wounds.current, hull.wounds.max);
    const coqueDeTrajet = coqueDuNavireDeCampagne(get().travelPlan, vessel);
    if (coqueDeTrajet) synchroniserLesEtatsNavals(coqueDeTrajet, hull, cat);
  }
  // Réconciliation de la scène : tout combattant ISSU d'une entité de scène (identité unifiée,
  // Combatant.id === SceneEntity.id) et hors d'action quitte la scène, un navire seulement s'il a sombré : pris ou
  // rendu, il reste à flot avec ses ponts (MDG 13 l.674 ; #6523). Les héros du groupe ne sont jamais des entités de
  // scène (jamais touchés).
  const quitteLaScene = (c: Combatant) =>
    estNavire(c, cat) ? c.dead === true || hasCondition(c, ETATS_HORS_DE_COMBAT.vehicule, cat) : isOutOfAction(c, cat);
  const fallen = battle.combatants.filter((c) => entIds.has(c.id) && quitteLaScene(c)).map((c) => c.id);
  if (fallen.length) removeEntities(get, set, fallen);
}

/** `c` tient-il `camp` ouvert dans l'issue du combat (`checkBattleOver`, `finishCombatEnd`, `reachZone`) ? Un combattant
 *  de ce camp en action, ni objet inanimé (`isInanimate`), ni possession en jeu (`possessionEnJeu`, #4804).
 *  Son camp est le courant, sauf pour la défaite, qui lit `campDeNature` : un héros retourné tient encore son groupe.
 *  LDB 13 l.19 ; CRB 033 l.19 ; MDG 13 l.119 ; MDG 14 l.128 ; LDB 14 l.184 ; CRB 036 l.243 */
export function tientSonCamp(s: Pick<Jeu, 'possessions'>, c: Combatant, camp: Camp, cat: Catalogue, campDe: (c: Combatant) => Camp = campOf): boolean {
  return campDe(c) === camp && !isInanimate(c) && !possessionEnJeu(s, c.id) && !isOutOfAction(c, cat);
}

/** Un héros tient-il encore son groupe (`tientSonCamp`, camp de nature) ? Retourné, tant que l'effet qui le retourne s'achève
 *  en Rounds, ou que quelqu'un se bat encore au camp du groupe : le combat finit toujours. LDB 13 l.19 */
function leGroupeTient(s: Pick<Jeu, 'possessions'>, battle: BattleState, cat: Catalogue): boolean {
  const debout = battle.combatants.filter((c) => tientSonCamp(s, c, 'groupe', cat, campDeNature));
  return debout.some((c) => campOf(c) === 'groupe' || effetAgissant(c, 'allegeance')?.duration.scale === 'rounds')
    || (debout.length > 0 && battle.combatants.some((c) => tientSonCamp(s, c, 'groupe', cat)));
}

/** L'OBJECTIF de victoire de la rencontre en cours est-il rempli ? (#197) Absent = `allEnemiesDead`
 *  (équivalent à `!enemiesAlive`). `enemiesAlive` est passé par l'appelant (déjà calculé par `checkBattleOver`,
 *  `tientSonCamp`). PUR (aucune écriture). */
function victoryConditionMet(s: Pick<Jeu, 'possessions'>, vc: VictoryCondition | undefined, battle: BattleState, scene: Scene | null, enemiesAlive: boolean, cat: Catalogue): boolean {
  switch (vc?.type) {
    case undefined:
    case 'allEnemiesDead':
      return !enemiesAlive;
    case 'destroyStructure':
      return !!scene && structureIsDown(scene, vc.edge);
    case 'surviveRounds':
      return battle.round > vc.rounds;
    case 'reachZone': {
      const camp = (vc.camp ?? 'groupe') === 'groupe' ? 'groupe' : 'hostile';
      return battle.combatants.some((c) => tientSonCamp(s, c, camp, cat) && c.pos && inRect(c.pos, vc.rect));
    }
    case 'woundsThreshold': {
      if (vc.targetId === undefined) return !enemiesAlive;
      // MDG 15 l.138
      const target = inBattleId(battle, vc.targetId.id);
      return !enemiesAlive || (!!target && auSeuilDeBlessures(target, vc.atOrBelowPercent));
    }
    case 'firstBlood':
      // Les DEUX fins du RAW restent actives en parallèle (NADJ 06 l.175-177) : premier sang — marqué
      // PAR-COUP par `resolveFirstBlood` (applyAttackResult, au moment où les Blessures d'UN coup sont
      // connues), sweep déclaratif ici — OU incapacité standard à 0 Blessure (`!enemiesAlive`, MÊME
      // prédicat que `allEnemiesDead`, déjà porté par `isOutOfAction`).
      return !enemiesAlive || battle.combatants.some((c) => c.exitReason === 'firstBlood');
  }
}

/** `c` est-il à `pct` % de ses Blessures de départ OU MOINS ? MDG 15 l.138, l.146 */
const auSeuilDeBlessures = (c: Combatant, pct: number): boolean => !!c.wounds && c.wounds.max > 0 && c.wounds.current * 100 <= c.wounds.max * pct;

/** SORTIE À SEUIL (#215) — sweep de `checkBattleOver` pour un objectif `woundsThreshold` : dès qu'une
 *  cible (la `targetId`, sinon chaque adversaire) atteint le seuil, elle sort du combat (`outOfRencontre`,
 *  même mécanisme que la coque PRISE de `resolveShipUnits` — aucun 2e flag de sortie de combat) : un
 *  navire amène son pavillon, une créature est repoussée. Idempotent (`outOfRencontre` déjà posé → no-op) ;
 *  muet sur une cible déjà hors d'action (mort/coulée) — `isOutOfAction` couvre alors seule la fin de
 *  rencontre. MDG 15 l.138, l.146 */
function resolveSurrenderThreshold(battle: BattleState, vc: VictoryCondition | undefined, cat: Catalogue): Applique {
  if (vc?.type !== 'woundsThreshold') return [];
  const cibles = vc.targetId === undefined
    ? battle.combatants.filter((c) => campOf(c) === 'hostile' && !c.inert)
    : [inBattleId(battle, vc.targetId.id)].filter((c): c is Combatant => !!c);
  const a: Applique = [];
  for (const c of cibles.filter((x) => !isOutOfAction(x, cat) && auSeuilDeBlessures(x, vc.atOrBelowPercent))) {
    sortirDeLaRencontre(c, estNavire(c, cat) ? 'reddition' : 'repousse', null, a, cat);
  }
  return a;
}

/** DUEL JUDICIAIRE — premier sang (#471, NADJ 06 l.175-177) : « le premier sang est la première
 *  attaque qui cause une perte de plus de [threshold] Blessures » — testé PAR-COUP (`lostThisHit` =
 *  la perte RÉELLE infligée par CE coup, pas un seuil cumulatif comme `woundsThreshold`) au point où
 *  `applyAttackResult` connaît les Blessures du coup. La cible TOUCHÉE est la partie vaincue : sortie
 *  par le MÊME mécanisme que la reddition (`outOfRencontre`/`exitReason`, #215).
 *  No-op si la cible est déjà sortie/morte, ou hors `firstBlood`. */
function resolveFirstBlood(target: Combatant, auteur: string, vc: VictoryCondition | undefined, lostThisHit: number, sink: EntreeDuJournal[], cat: Catalogue): void {
  if (vc?.type !== 'firstBlood' || target.outOfRencontre || target.dead) return;
  const threshold = vc.threshold ?? 3;
  if (lostThisHit <= threshold) return;
  sortirDeLaRencontre(target, 'firstBlood', auteur, sink, cat);
}

export function checkBattleOver(get: Get, set: SetFn): boolean {
  if (!get().battle || get().battle!.over) return true;
  // LDB 17 l.29-32 ; #4860 : un Destin en suspens peut retourner l'issue, le report attend son choix ; les autres
  // mises hors de combat de la résolution se constatent sans l'attendre.
  if (get().pendingFateSave) {
    constaterLesMisesHorsDeCombat(get, set);
    return true;
  }
  // Structure EFFONDRÉE (AA 10 l.127) : BRÈCHE et retrait, APRÈS le `set` de clôture de toute résolution.
  for (const s of get().battle!.combatants.filter((c) => c.effondree)) collapseStructure(get, set, s);
  const battle = get().battle;
  if (!battle || battle.over) return true;
  // Les balayages de la résolution, AVANT le calcul de victoire : chacun mute `battle` et verse son journal en place, dans
  // l'ordre de la passe, et la passe se publie une fois.
  const scene = get().scene;
  let balaye = false;
  const verser = (entrees: readonly EntreeDuJournal[]): void => {
    if (!entrees.length) return;
    battle.log = prolonger(get(), battle.log, evLines([...entrees], 'detail'));
    balaye = true;
  };
  // Un allié n'est pas un adversaire : ses liens avec le camp qu'une allégeance lui donne tombent. LDB 13 l.169-171
  for (const c of battle.combatants) if (effetAgissant(c, 'allegeance')) {
    clearEngagementOf(battle.combatants.filter((o) => campOf(o) === campOf(c)), c.id);
    if (battle.advantagePools) mirrorPools(battle.advantagePools, [c]); // AA 11 l.11-13
  }
  // AA 09 l.124 ; #6388
  if (defaireLesCouples(get, set)) verser(drainPendingLog(get, set).map((e) => e.entree));
  if (scene) verser(evacuerLesVehicules(battle, scene, { idNeuf: get().forgerUnId, catalogue: get().catalogue }));
  // Navires comme UNITÉS (MDG 13-14) : une coque COULÉE emporte son équipage par-dessus bord, une coque sans équipage en
  // état est PRISE et sort du combat. La réserve d'abordage d'une coque monte AVANT qu'elle soit déclarée prise. MDG 15 l.142, l.148
  const balayerLesNavires = (b: BattleState): EntreeDuJournal[] =>
    [...(scene ? monterLesVagues(b, scene, get().catalogue) : []), ...resolveShipUnits(b.combatants, get().catalogue)];
  verser(balayerLesNavires(battle));
  // Reddition à seuil de dommage (#215) : une cible sous le seuil de son objectif `woundsThreshold` sort du combat.
  verser(resolveSurrenderThreshold(battle, battle.victoryCondition, get().catalogue));
  // Les lignes de grappin rompues, et l'échappée. MSRC 14 l.161
  const grappins = balayerLesGrappins(battle);
  verser(grappins.journal);
  if (balaye) {
    set({ battle: { ...battle } });
    bus.emit(EVT.SCENE_DIRTY);
  }
  // La déroute des bandes, sur les pertes de toute voie, AVANT le calcul de victoire. MSRC 14 l.163-165 ; AU1 10 l.387
  const enFuite = peserLesBandes(get, set, battle);
  if (enFuite.length) {
    const b = get().battle!;
    // MDG 13 l.420 ; MDG 15 l.142, l.148 ; MSRC 14 l.163-165
    const navires = balayerLesNavires(b);
    journaliser(get, set, [], 'information', { extra: [...evLines(enFuite, 'fuite'), ...evLines(navires, 'detail')] });
    bus.emit(EVT.SCENE_DIRTY);
  }
  // #5347 : chaque mise hors de combat de la résolution, ses balayages compris, AVANT le calcul de victoire.
  constaterLesMisesHorsDeCombat(get, set);
  if (get().pendingFateSave) return true;
  // NAUFRAGE du NAVIRE DE CAMPAGNE (MDG 13 l.674) : détecté AVANT le calcul victoire/défaite — si la coque
  // du groupe a coulé sous ses héros (équipage passé par-dessus bord vivant, `resolveShipUnits`), l'issue
  // n'est ni victoire ni défaite mais une SÉQUENCE de survie (Natation → échouage, `beginShipwreck`),
  // quelle que soit la situation côté ennemis (on peut couler ET avoir coulé l'adversaire).
  const vessel = get().vessel;
  const campaignHull = battle.combatants.find((c) => estLeNavireDeCampagne(c, vessel));
  if (campaignHull && isOutOfAction(campaignHull, get().catalogue)) {
    const aboardIds = (campaignHull.crewIds ?? [])
      .map((id) => inBattleId(battle, id))
      .filter((c): c is Combatant => !!c && campDeNature(c) === 'groupe' && !possessionEnJeu(get(), c.id) && !c.dead)
      .map((c) => c.id);
    const anyOverboardAlive = aboardIds.some((id) => inBattleId(battle, id)?.exitReason === 'naufrage');
    if (aboardIds.length && anyOverboardAlive) {
      openCombatEndCascade(get, set); // maladie/Corruption de fin de combat inline (aucun héros interactif)
      finalizeBattle(get, set);       // writeback party (Blessures/États/morts) AVANT la nage
      set({ battle: null });
      beginShipwreck(get, set, { aboardIds });
      return true;
    }
  }
  // LDB 13 l.19 ; CRB 033 l.19 ; MDG 13 l.119 ; MDG 14 l.128
  const rompu = campEnFuite(get(), battle, get().catalogue);
  const heroesAlive = !rompu && leGroupeTient(get(), battle, get().catalogue);
  const enemiesAlive = battle.combatants.some((c) => tientSonCamp(get(), c, 'hostile', get().catalogue));
  // LDB 15 l.88 ; CRB 032 l.79 ; #511
  if (heroesAlive && !enemiesAlive && !get().pendingCascade && offrirLaPoursuite(get, set)) return true;
  // Objectif de victoire authorable (#197) : par défaut `allEnemiesDead` (`!enemiesAlive`) ; chaque autre type dit sa
  // propre fin (`victoryConditionMet`).
  if (grappins.echappee || victoryConditionMet(get(), battle.victoryCondition, battle, scene, enemiesAlive, get().catalogue)) {
    // Tests de fin de combat des héros survivants (maladie/Corruption) AVANT l'écran de victoire (décision
    // utilisateur) : cadence-aware (héros manuel → cascade influençable). Si une cascade s'ouvre, on DIFFÈRE
    // la victoire — sa fermeture (`combatEndBoundary`) enchaîne sur `finishCombatEnd`/`finishVictory`.
    // Slot occupé par une cascade de SETUP (Surprise, purpose 'combat') : on DIFFÈRE sans ouvrir plutôt
    // que d'y APPENDRE les Tests de fin (`startCascade` appende à même `purpose`, #942 L1) —
    // l'écran de victoire ne doit pas dépendre de la résolution d'une séquence de setup. À la clôture de
    // cette cascade 'combat', `dispatchCascadeDone` (combatSlice) RE-VÉRIFIE `checkBattleOver` — slot LIBRE
    // → il OUVRE alors la cascade de fin (#345). C'est ce re-check déterministe (PAS `resumeSuspendedAI`, qui
    // est un no-op pour la Surprise hors-tour) qui porte la continuation, sans dépendre d'un clic joueur.
    if (!get().pendingCascade) openCombatEndCascade(get, set);
    // On DIFFÈRE la victoire tant qu'une cascade est ouverte — la cascade de fin de combat
    // (`combatEndBoundary`, dont la fermeture enchaîne `finishCombatEnd`→`finishVictory`) MAIS aussi
    // toute cascade de SETUP non résolue (Surprise, purpose 'combat') : l'écran de victoire (HORS_MODAL)
    // ne doit jamais s'empiler sur une modale de cascade (doctrine suspension/reprise, cascade.ts). La
    // clôture d'une cascade 'combat' non-boundary passe par `dispatchCascadeDone`, qui re-vérifie
    // `checkBattleOver` (slot libre) puis reprend l'IA si le combat continue.
    if (get().pendingCascade) return true; // l'écran de victoire suit la cascade
    finishVictory(get, set);
    return true;
  }
  if (!heroesAlive) {
    if (battle.combatants.some((c) => campDeNature(c) === 'groupe' && avantLeCoupEnSuspens(get(), c.id))) return true; // LDB 17 l.32 : la reprise du Critique re-juge
    if (rompu && !get().pendingCascade && poursuivreLesFuyards(get, set, 'groupe')) return true;
    if (!rompu || !get().pendingCascade) openCombatEndCascade(get, set);
    if (rompu && get().pendingCascade) return true; // l'écran de fuite suit la cascade, comme celui de la victoire
    cloreSansHeros(get, set);
    return true;
  }
  return false;
}

/** Les héros engagés au camp du groupe, compagnies alliées comprises (`herosPlaces`). */
const herosDuCamp = (s: Pick<Jeu, 'party' | 'detenus' | 'compagnies'>, battle: BattleState): Combatant[] =>
  herosPlaces(s).flatMap((h) => inBattleId(battle, h.id) ?? []).filter((c) => campDeNature(c) === 'groupe');

/** Le camp du groupe a-t-il rompu : un de ses héros parti debout, plus aucun qui tienne devant un adversaire debout ?
 *  Les alliés qui les suivaient gardent leur place dans la scène. MyEdO/game#7448 */
function campEnFuite(s: Jeu, battle: BattleState, cat: Catalogue): boolean {
  const heros = herosDuCamp(s, battle);
  return heros.some(partiDebout) && !heros.some((c) => tientSonCamp(s, c, 'groupe', cat, campDeNature)) && battle.combatants.some((c) => tientSonCamp(s, c, 'hostile', cat));
}

/** Clôt le combat que plus aucun héros ne tient : la fuite si l'un d'eux est parti debout, sinon la défaite.
 *  LDB 13 l.19 ; CRB 033 l.19 */
function cloreSansHeros(get: Get, set: SetFn): void {
  const issue = herosDuCamp(get(), get().battle!).some(partiDebout) ? 'fuite' : 'defaite';
  const avant = avantLesPertes(herosPlaces(get()));
  finalizeBattle(get, set);
  const pertes = pertesDuCombat(avant, herosPlaces(get()), get().battle!.combatants, get().catalogue);
  set({ battle: { ...get().battle!, pertes } });
  poserLIssueDuCombat(get, set, issue, pertes);
}

/** Les adversaires du groupe au combat de `s`, comptés par nom : le dernier que le groupe leur a vu (`nomDejaVu`),
 *  sinon `nomDe`. */
function adversairesDuCombat(s: Jeu): { nom: string; nombre: number }[] {
  const comptes = new Map<string, number>();
  for (const c of s.battle!.combatants) if (campDeNature(c) === 'hostile') {
    const nom = nomDejaVu(s, c.id) ?? nomDe(c);
    comptes.set(nom, (comptes.get(nom) ?? 0) + 1);
  }
  return [...comptes].map(([nom, nombre]) => ({ nom, nombre }));
}

/** Pose l'issue `issue` du combat, son jalon au journal du combat (`journaliser`), son bilan (adversaires, `pertes`) à
 *  celui de la partie, sauf d'une rencontre de compagnies, dont le tour écrit l'issue (`suivreLIssue`), et l'annonce au
 *  bus. MyEdO/game#7558 */
function poserLIssueDuCombat(get: Get, set: SetFn, issue: IssueDuGroupe, pertes: readonly PertesDuMembre[]): void {
  set({ battle: { ...get().battle!, over: issue } });
  journaliser(get, set, [entreeDeJalon({ flux: 'combat', moment: 'cloture', issue })], 'information');
  const touches = (genre: Perte['genre']): Designe[] => pertes.filter((p) => p.pertes.some((x) => x.genre === genre))
    .map((p) => garanti(herosPlaces(get()).find((h) => h.id === p.heroId), p.heroId, 'héros touché')).map((h) => ({ id: h.id, nom: nomDe(h) }));
  const affaire = get().tourDeCampagne?.rencontres[0];
  if (!affaire || 'visite' in affaire) {
    get().ecrireAuJournal([entreeDeJalon({
      flux: 'combat', moment: 'bilan', issue, morts: touches('mort'), horsDeCombat: touches('horsDeCombat'),
      adversaires: adversairesDuCombat(get()),
    })]);
  }
  bus.emit(EVT.BATTLE_OVER, { issue });
}

/**
 * Finalisation de la VICTOIRE : writeback (`finalizeBattle`) PUIS pose de `over:'victoire'` + capture des
 * récompenses dans `pendingVictory` (l'écran de victoire les lit). Appelée DIRECTEMENT par `checkBattleOver`
 * quand aucun Test de fin de combat n'est influençable, OU par `finishCombatEnd` à la fermeture de la
 * cascade de fin de combat. Idempotente vis-à-vis d'un `battle.over` déjà posé (garde en tête).
 */
export function finishVictory(get: Get, set: SetFn): void {
  const battle = get().battle;
  if (!battle || battle.over) return;
  const avant = avantLesPertes(herosPlaces(get()));
  finalizeBattle(get, set);
  const pertes = pertesDuCombat(avant, herosPlaces(get()), get().battle!.combatants, get().catalogue);
  poserLIssueDuCombat(get, set, 'victoire', pertes);
  // Capture des récompenses pour l'écran de victoire : on mesure ce que onVictory octroie (PX de chaque héros/or/butin)
  // par diff avant/après sur les héros placés (`herosPlaces`), + la liste des vaincus (groupée par nom), que l'écran de victoire lit dans `pendingVictory`.
  const xpBefore = Object.fromEntries(herosPlaces(get()).map((h) => [h.id, h.xp ?? 0]));
  const brassBefore = toBrass(partyMoneyTotal(get));
  // #9 : on sépare les effets onVictory. Récompenses/flags/journal s'appliquent MAINTENANT (pour peupler
  // l'écran) ; ceux qui CHANGENT le contexte (téléport/dialogue/combat) sont DIFFÉRÉS à la sortie de la
  // victoire — sinon le téléport masque l'écran de victoire (cas de l'arène).
  const CONTEXT = new Set(['transition', 'transitionBack', 'startDialogue', 'startCombat']);
  // onVictory est un Flow (UN format avec triggers/dialogues) — on l'APLATIT ici (les `si` résolus contre
  // l'état courant) pour garder la partition CONTEXT/immédiat + la mesure de récompense sur la séquence plate.
  const all = battle.onVictory ? flattenFlow(battle.onVictory, condCtx(get)) : [];
  // Une série d'attaques subies s'ouvre hors bataille (`rencontreEngagee`) : sa feuille part avec la sortie. #5663
  const differe = (e: Effect): boolean => CONTEXT.has(e.type) || (e.type === 'ops' && e.ops.some(estOpDAttaquesSubies));
  const deferred = all.filter(differe);
  // L'ÉQUIPEMENT (giveTrapping sans heroId) devient du butin ATTRIBUABLE sur l'écran (qualités
  // conservées) au lieu d'aller d'office au 1er héros — même brique que la fenêtre de loot
  // (gearFromEffects). Un giveTrapping ciblé (heroId d'auteur) s'applique directement.
  const { gear: dons, rest: immediate } = gearFromEffects(all.filter((e) => !differe(e)), objetDuNarratif(get().campaignNarratif, get().catalogue), get().forgerUnId, get().catalogue);
  const gear = battle.butinDesVaincus ? [...dons, ...butinDesVaincus(get().battle!.combatants, get().forgerUnId, get().catalogue)] : dons;
  payerLesVictoires(get, set);
  const issue = immediate.length ? applyEffects(get, set, immediate, undefined, tr('fenetre.victoire')) : undefined;
  const counts = new Map<string, PendingVictory['defeated'][number]>();
  for (const c of battle.combatants) if (campDeNature(c) === 'hostile') {
    const enVue = porteurEnVue(get(), c.id);
    const key = `${c.creatureId ?? c.id}/${enVue}`;
    const e = counts.get(key);
    if (e) e.count++; else counts.set(key, { nom: nomDe(c), count: 1, creatureId: c.creatureId, enVue });
  }
  // L'écran de victoire est la CLÔTURE de ce verbe (#1508) : un Effet `onVictory` qui ouvre un dé à la
  // porte le ferait s'afficher DEVANT sa conséquence, et ses deltas de PX/bourse se liraient sur l'état
  // d'AVANT le dé. D'où les deux bornes de départ, relues à la pose de l'écran.
  cloturer(get, set, issue, [{
    verbe: 'ouvrirEcranDeVictoire',
    xpAvant: xpBefore,
    laitonAvant: brassBefore,
    ecran: {
      gear: gear.length ? gear : undefined,
      defeated: [...counts.values()],
      onContinue: deferred.length ? deferred : undefined,
      pertes,
    },
  }]);
}

/** Continuation à la FERMETURE de la cascade de fin de combat (`combatEndBoundary`) : re-dérive l'issue depuis l'état
 *  COURANT — un héros encore en action → victoire ; sinon → fuite ou défaite (`cloreSansHeros`). Les fenêtres de fin encore ouvertes (seuil de Corruption,
 *  renoncement, mutation) se résolvent après ce report, sur `party` (#4860). */
export function finishCombatEnd(get: Get, set: SetFn): void {
  const battle = get().battle;
  if (!battle || battle.over) return;
  const heroesAlive = !campEnFuite(get(), battle, get().catalogue) && leGroupeTient(get(), battle, get().catalogue);
  if (heroesAlive) { finishVictory(get, set); return; }
  cloreSansHeros(get, set);
}

/** Clôt SANS ISSUE la bataille que le groupe quitte (`quitterLaScene`) : sa fin de rencontre, sans borne ni écran
 *  d'issue (`ouvrirLaFinDeLaBataille`), puis le report (`finalizeBattle`), comme la série subie
 *  (`fermerLaSerieSubie`). Une bataille déjà reportée (`over`) ne se reporte pas deux fois : son écran d'issue garde
 *  sa sortie. Rend `true` quand elle a clos la bataille. LDB 18 l.171 ; LDB 20 l.25, l.90 */
export function cloreLeCombatQuitte(get: Get, set: SetFn): boolean {
  const battle = get().battle;
  if (!battle || battle.over) return false;
  ouvrirLaFinDeLaBataille(get, set, battle);
  finalizeBattle(get, set);
  return true;
}

/**
 * La conséquence d'un Piège-lame (op `breakBlade`, ou sans Test sous `arrachement`) sur la lame `bt.weaponUid` de
 * l'attaquant, selon le régime `bt.mode` : sous `opposeDeForce`, le Test opposé gagné ; brisée au Succès Stupéfiant de
 * la marge nette, ou sauvée. Sous `arrachement`, brisée quand le Test de brisure a réussi (`brisure`), ou sauvée. Sa
 * Sauvegarde Solide part à la porte avant toute mutation, et sa reprise ré-entre ici avec son dé. Puis la lame tombe
 * (op `disarm`), ou passe intacte dans la main libre du défenseur qui la saisit au vol (`desarmer` en `saisie`). La
 * conséquence va au journal à son application, et s'affiche dans une étape d'affichage de la cascade (applier muet) :
 * ses faits, et leurs phrases en `outcome`. `net` : le DR net du Test opposé, vu du défenseur.
 * LDB 62 l.280 ; LDB 60 l.30 ; AA 08 l.236 ; CRB 086 l.272 ; CRB 021 l.195
 */
export function applyBladeTrap(get: Get, set: SetFn, defender: Combatant, bt: BladeTrapFreeze, net: number, des: Map<string, number> = new Map()): SignalDeSuite {
  const etat = get();
  const { catalogue, forgerUnId } = etat;
  const attacker = porteurParId(etat, bt.attackerId);
  if (!attacker || isOutOfAction(attacker, catalogue)) return undefined;
  const drop = attacker.weapons.find((w) => w.uid === bt.weaponUid);
  if (!drop) return undefined;
  const a: Applique = [];
  let brisee = false;
  if (bt.mode.regime === 'arrachement' ? bt.mode.brisure : net >= getTestPolicy(catalogue).paliers.stupefiant) {
    const reste = desDeBrisDeLame(attacker, drop, catalogue).filter((d) => !des.has(d.cle));
    if (reste.length) {
      ouvrirDeDeCasse(set, attacker, reste[0], { des: [...des], reprise: { mode: 'piegeALame', defenderId: defender.id, bt, net } }, catalogue);
      return MAIN_RENDUE;
    }
    // L'issue fait foi, jamais l'état de `drop`, que `recomputeLoadout` a pu rendre périmé.
    const usure = wearActiveWeapon(attacker, drop, true, des.get('piege-a-lame-solide'), catalogue);
    a.push(entreeDeFait(attacker, usure));
    brisee = usure.issue === 'brisee';
  }
  if (brisee) {
    const chute: Applique = [];
    a.push(entreeDeFait(attacker, lacherLaTenue(attacker, drop, forgerUnId, crochetDuSol(get, set).onLacher, chute, catalogue)), ...chute);
  }
  else if (bt.mode.regime === 'arrachement' && bt.mode.saisie) a.push(...desarmer(get, set, defender, attacker, drop, 'saisie'));
  else a.push(...applyOps(attacker, [{ op: 'disarm' }], { idNeuf: forgerUnId, catalogue, auteurId: defender.id, armeVisee: drop, ...crochetDuSol(get, set) }));
  journaliser(get, set, a, 'information', { actorId: defender.id });
  // `actorId` : le défenseur piégeur, propriétaire de la modale en coop.
  pushDisplay(set, { id: idDansLaSequence(get, `cons-issue-du-piege-a-lame-${defender.id}`, 'combat'), kind: 'issueDuPiegeALame', actorId: defender.id, icon: 'objet/arme', label: tr('cf.libelleDuPiegeALame'), outcome: recapDe(a), faits: faitsDe(a) });
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  checkBattleOver(get, set);
  return undefined;
}

/** Fin des TÉLÉGRAPHES d'intention (`actorAim`, `actorMove`, `actorAoe`) — chacun appartient au GESTE de son
 *  AUTEUR : posé quand l'IA déclare son geste, effacé au SEAM où naît la ligne de journal de ce geste
 *  (`applyAttackResult`, entonnoir UNIQUE de résolution d'attaque — c'est cette ligne que le bandeau prend ensuite),
 *  à l'exécution du geste ou à son AVORTEMENT, et par son seul auteur (#1143, #3058). Tant
 *  qu'une fenêtre suspend le tour sans rien résoudre, il TIENT. Idempotents. */
function clearActorAim(get: Get, set: SetFn, auteurId: string): void {
  if (get().actorAim?.fromId === auteurId) set({ actorAim: null });
}
function clearActorMove(get: Get, set: SetFn, auteurId: string): void {
  if (get().actorMove?.id === auteurId) set({ actorMove: null });
}
function clearActorAoe(get: Get, set: SetFn, auteurId: string): void {
  if (get().actorAoe?.casterId === auteurId) set({ actorAoe: null });
}
function effacerLesTelegraphes(get: Get, set: SetFn, auteurId: string): void {
  clearActorAim(get, set, auteurId);
  clearActorMove(get, set, auteurId);
  clearActorAoe(get, set, auteurId);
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

/** L'état de TOUR de la bataille remis à neuf : SOURCE UNIQUE de tout début de Tour — le Tour suivant
 *  (`advanceTurn`), la pause de début de Round (`enterRoundStartPause`), le premier Tour du Round après les
 *  tirs d'interruption (`ouvrirLeRound`) et le `turn` de recette (`devtools.ts`). Le site y ajoute ce qui
 *  lui est propre (index du Tour, Mouvement/Action déjà perdus, état de Round). Une valeur neuve par appel (`reachable`). */
export function etatDeTourNeuf(): Pick<BattleState, 'action' | 'teleportes' | 'selectedAttack' | 'selectedSpellId' | 'selectedSupportUid' | 'movementUsed' | 'movedPreAction' | 'acted' | 'balayagesDuTour'
  | 'reserveTenue' | 'engageAuDebutDuTour' | 'actionsDePlus' | 'loadoutSwapped' | 'stances' | 'reachable' | 'preview' | 'runBudget' | 'reserveDeMouvement' | 'moveDeFuite' | 'quittes' | 'fearGate' | 'moveSnapshot' | 'rupture'> {
  return {
    action: null, teleportes: undefined, selectedAttack: undefined, selectedSpellId: null, selectedSupportUid: undefined, movementUsed: 0, movedPreAction: false, acted: false, balayagesDuTour: undefined,
    reserveTenue: undefined, engageAuDebutDuTour: undefined, actionsDePlus: undefined,
    loadoutSwapped: false, stances: {}, reachable: new Map(), preview: null, runBudget: null, reserveDeMouvement: null, moveDeFuite: null, quittes: undefined, fearGate: null, moveSnapshot: null, rupture: undefined,
  };
}

/** L'ordre d'un Round tiré de l'ordre `base` : qui agit en dernier (Maladresse Oups! 21-40, arme Lente) rejeté en fin.
 *  LDB 62 l.331. */
function ordreDuRound(base: string[], combatants: Combatant[], cat: Catalogue): string[] {
  const lastIds = combatants.filter((c) => c.actLastNextRound || strikesLast(c, cat)).map((c) => c.id);
  return [...base.filter((id) => !lastIds.includes(id)), ...base.filter((id) => lastIds.includes(id))];
}

/** L'ordre que le Round suivant jouera, tiré de l'ordre canonique (`baseOrder`) : un réordonnancement du Round courant
 *  (pré-emption, Maladresse) n'y survit pas (LDB 17 l.22-25). `null` sous la règle optionnelle
 *  `combat-relancer-initiative` (LDB 13 l.43) : il n'est pas encore tiré. */
export function ordreDuRoundSuivant(battle: Pick<BattleState, 'baseOrder' | 'order' | 'combatants'>, cat: Catalogue = catalogueDuProcessus()): string[] | null {
  return regleActive('combat-relancer-initiative', cat) ? null : ordreDuRound(battle.baseOrder ?? battle.order, battle.combatants, cat);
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
  if ((prevActive?.riderId || prevActive?.mountable) && battle.acted) prendreLActionDeLaMonture(prevActive); // AA 09 l.27
  if (prevActive?.chargedThisTurn) prevActive.chargedThisTurn = false;
  if (prevActive?.chargeAvecAvantage) prevActive.chargeAvecAvantage = false;
  if (prevActive?.freeAttacksThisTurn) prevActive.freeAttacksThisTurn = undefined; // `Combatant.freeAttacksThisTurn`
  remettreLesAttaquesAchetees(battle.combatants, get().catalogue);
  if (prevActive) ecoulerLeTour(get, set, prevActive.id, 'fin');
  if (prevActive?.pendingFreeAttacks) prevActive.pendingFreeAttacks = undefined; // la file des gratuites de créature se pose une fois par tour
  fireTurnEndTriggers(get, set, prevActive); // effets de bord « fin de tour » authorés (inerte sans donnée)
  if (passerLOccasion(get, set, prevActive) && checkBattleOver(get, set)) return;

  const courant = get().battle;
  const sortant = courant && inBattleId(courant, courant.order[courant.turn]);
  const perteDeSang = !!sortant && ouvrirLeTestDePerteDeSang(get, set, sortant);
  const poursuite = !!sortant && proposerLaPoursuite(get, set, sortant);
  if (perteDeSang || poursuite) return;
  franchirLeTour(get, set);
}

/** Le début ou la fin d'un Turn de `parId`, ou sa sortie de l'ordre du Round (`sortie`) : les effets comptés à ce moment
 *  en passent un, ou tous (`ecoulerLeTourDe`), leurs fins jouées et dites au journal. CRB 021 l.63 ; CRB 071 l.219 */
function ecoulerLeTour(get: Get, set: SetFn, parId: string, moment: 'debut' | 'fin' | 'sortie'): void {
  const { battle, catalogue } = get();
  if (!battle) return;
  for (const c of battle.combatants) {
    const { journal, echus } = ecoulerLeTourDe(c, parId, moment, catalogue);
    const fins = jouerLesFinsDEffet(get, set, c, echus);
    const b = get().battle;
    if (b) b.log = prolonger(get(), b.log, evLines([...journal, ...fins], 'etat', c.id));
  }
}

/** Un Turn de `parId` sauté : son début, puis sa fin (`ecoulerLeTour`). CRB 021 l.63 */
function sauterLeTour(get: Get, set: SetFn, parId: string): void {
  ecoulerLeTour(get, set, parId, 'debut');
  ecoulerLeTour(get, set, parId, 'fin');
}

/** Retire `ids` de l'ordre du Round de `battle` (`order`, `baseOrder`), le pointeur gardé sur l'actif restant ; leurs
 *  effets « jusqu'à la fin de son prochain Turn » échoient (`ecoulerLeTour`). CRB 021 l.63 */
export function sortirDeLOrdre(get: Get, set: SetFn, battle: BattleState, ids: ReadonlySet<string>): void {
  const actif = battle.order[battle.turn];
  battle.order = battle.order.filter((id) => !ids.has(id));
  if (battle.baseOrder) battle.baseOrder = battle.baseOrder.filter((id) => !ids.has(id));
  if (actif !== undefined && !ids.has(actif)) Object.assign(battle, pointeurDeplace(battle, actif, battle.order.indexOf(actif)));
  for (const id of ids) ecoulerLeTour(get, set, id, 'sortie');
}

/** `id` entre dans l'ordre du Round de `battle` à son rang d'Initiative (`insertByInitiative`), le pointeur gardé sur l'actif ;
 *  sans effet s'il y est déjà. LDB 14 l.182 ; AA 09 l.116 */
export function rentrerDansLOrdre(battle: BattleState, id: string): void {
  if (battle.order.includes(id)) return;
  const actif = battle.order[battle.turn];
  const base = battle.baseOrder ?? battle.order;
  battle.order = insertByInitiative(battle.order, battle.combatants, id);
  battle.baseOrder = insertByInitiative(base, battle.combatants, id);
  if (actif !== undefined) Object.assign(battle, pointeurDeplace(battle, actif, battle.order.indexOf(actif)));
}

export function franchirLeTour(get: Get, set: SetFn): void {
  const { catalogue } = get();
  let battle = get().battle;
  if (!battle || battle.over) return;
  let turn = battle.turn;
  for (let i = 0; i < battle.order.length; i++) {
    turn += 1;
    if (turn >= battle.order.length) {
      // Franchissement de Round : upkeep (dégâts périodiques + 0 PB→Inconscient), puis la résolution
      // (morts lentes avec sauvetage par Destin) est déléguée à resolveRoundBoundary — résumable,
      // car elle peut suspendre (pendingFateSave / pendingRoundStart).
      const round = battle.round + 1;
      get().avancerLeTemps(TIME_COST.combatRound); // « tout est horodaté » : 1 Round franchi = +combatRound min
      battle = get().battle;
      if (!battle || battle.over) return;
      journaliser(get, set, [entreeDeJalon({ flux: 'combat', moment: 'round', round })], 'round');
      battle = get().battle!;
      // Ordre du Round (`ordreDuRoundSuivant`) ; sous `combat-relancer-initiative` (LDB 13 l.43), chaque Initiative se
      // re-tire par `rollInitiative` (même méthode `combat-methode-initiative` qu'à l'ouverture) et l'ordre recalculé
      // devient la base canonique de CE Round.
      const suite = ordreDuRoundSuivant(battle, catalogue);
      if (suite) battle.order = suite;
      else {
        for (const c of battle.combatants) c.initiative = rollInitiative(c, battleRng(), catalogue);
        battle.baseOrder = combatOrder(battle.combatants, isMerScene(get().scene), battleRng(), get().catalogue);
        battle.order = ordreDuRound(battle.baseOrder, battle.combatants, catalogue);
      }
      for (const c of battle.combatants) if (c.actLastNextRound) { c.actLastNextRound = false; battle.log = prolonger(get(), battle.log, [evDuGeste('detail', { id: c.id, nom: nomDe(c) }, { verbe: 'agirEnDernier' }, OUPS)]); }
      jouerLaFinDuRound(get, set, { round, lignes: [] });
      return;
    }
    const next = inBattleId(battle, battle.order[turn]);
    if (next && !isOutOfAction(next, catalogue)) break;
    sauterLeTour(get, set, battle.order[turn]);
    battle = get().battle;
    if (!battle || battle.over) return;
  }
  // Tour suivant dans le MÊME Round.
  if (!ouvrirLeTour(get, set, turn)) return;
  maybeRunEnemyTurn(get, set);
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
        if (c?.kind === 'heros') lignes.push(entree);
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
 * 3e usage) sinon sélection de l'acteur + IA. Rappelée par fate* après résolution d'une mort lente.
 */
export function resolveRoundBoundary(get: Get, set: SetFn): void {
  const { battle, catalogue } = get();
  if (!battle || battle.over) return;
  // (1) Un mourant à Destin non résolu → suspend : la RESSOURCE en décide, comme au coup (`finalizeHeroDeath`). LDB 17 l.9, l.29
  const dying = battle.combatants.find((c) => (c.fate ?? 0) > 0 && inDeathCondition(c, catalogue));
  if (dying) {
    ouvrirLaFenetreDuDestin(get, set, { heroId: dying.id, source: 'slow', cause: causeDeLaMortLente(dying) });
    return;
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
    .map(({ id, ...d }) => ({ ...d, c: inBattleId(battle, id) }))
    .filter((d): d is { c: Combatant; annonce?: EntreeDuJournal } => !!d.c && !d.c.dead && !d.c.outOfRencontre);
  const bleedFate = doomedBleed.find((d) => (d.c.fate ?? 0) > 0);
  if (bleedFate) {
    ouvrirLaFenetreDuDestin(get, set, { heroId: bleedFate.c.id, source: 'slow', cause: { genre: 'hemorragie' } });
    return;
  }
  for (const d of doomedBleed) {
    const a: Applique = [];
    constaterDeces(d.c, { genre: 'hemorragie' }, sourceDeLEtat(d.c, COND.hemorragique), a, catalogue);
    const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, [...(d.annonce ? [ev('mort', d.annonce, d.c.id)] : []), ...evLines(a, 'mort', d.c.id)]);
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
    c.usedShieldReactionRound = false; // Porte-Bouclier (variante AA 13 l.84) : « une fois par Round »
    c.ripostesThisRound = undefined; // LDB 10 l.1037
    c.freeAttacksThisRound = undefined; // CRB 021 l.294 ; LDB 10 l.78 ; LDB 10 l.500
    c.dispelledThisRound = undefined; // Dissipation : « un seul Sort chaque Round » (LDB 46 l.156)
  }
  // Nuée (LDB 85 l.253) : tout opposant ENGAGÉ avec une nuée perd 1 PB en fin de Round (submergé).
  const swarms = battle.combatants.filter((s) => s.swarm && !isOutOfAction(s, catalogue));
  if (swarms.length)
    for (const c of battle.combatants) {
      if (c.swarm || isOutOfAction(c, catalogue) || !swarms.some((s) => isEngagedWith(c, s))) continue;
      const consequences: Applique = [];
      loseWounds(c, 1, null, consequences, 'sans', catalogue);
      for (const e of consequences) {
        if (e.sorte !== 'fait') continue;
        const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, [e.fait.genre === 'etat' ? { kind: 'etat', entree: e, actorId: c.id, entite: { kind: 'etat', id: e.fait.id } } : { kind: 'degats', entree: e, actorId: c.id }]);
      }
    }
  for (const c of battle.combatants) c.gainedAdvThisRound = false;
  decayEngagement(battle.combatants);
  // Zones persistantes (L11) : un Round de moins ; les zones épuisées se dissipent (fumée, Mur de feu…).
  if (battle.zones?.length) {
    const d = decayZones(battle.zones);
    battle.zones = d.zones;
    const vivante = get().battle!; vivante.log = prolonger(get(), vivante.log, d.journal.map((e) => ev('information', e)));
  }
  // « Avantages et Magie » : la convergence de Domaine ne vaut que DANS le Round (LDB 46 l.123-125).
  if (battle.domainCasts?.length) battle.domainCasts = undefined;
  // (4) Le combat est-il terminé à ce franchissement ? (morts lentes finalisées ci-dessus → victoire/défaite,
  //     capture des récompenses incluse). On tranche AVANT de proposer la fenêtre d'initiative.
  if (checkBattleOver(get, set)) return;
  // (4bis) Psychologie de FIN de Round (LDB 21 l.19, l.25, l.39). APRÈS le Destin (résolu en (1), peut avoir suspendu/re-rappelé) ET les
  //     décomptes UNE-FOIS-PAR-ROUND ci-dessus (Avantage/Nuée/Engagement/zones — DÉJÀ appliqués), on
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
  const reset = { ...b, ...etatDeTourNeuf(), crewActed: {} }; // `crewActed` : par Round (`BattleState.crewActed`)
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

/** Un geste que mène le pilote du tour, devant tout geste de l'IA : sa frappe, ou sa Charge pas à pas. */
const estPilotee = (geste: GesteDeSuite | undefined): geste is Extract<GesteDeSuite, { reprise?: GesteDeSuite }> =>
  geste?.kind === 'frappePilotee' || geste?.kind === 'chargeDeChoc';

/** Le tour de ce combattant attend encore l’ouverture de sa frappe pilotée. */
export function frappePiloteeEnAttente(battle: BattleState, id: string): boolean {
  return estPilotee(tourEnCoursDe(battle, id)?.suite?.geste);
}

/** Une frappe pilotée armée tient le tour jusqu'à son ouverture. Une frappe parquée se réarme à la reprise. */
function servirLaFrappePilotee(get: Get, set: SetFn, battle: BattleState, acteur: Combatant): boolean {
  const tour = tourEnCoursDe(battle, acteur.id);
  if (!tour || !estPilotee(tour.suite?.geste)) return false;
  if (tour.parquee) reprendreLaSuite(get, set, acteur, tour);
  return true;
}

/** Chaque genre de geste différé : `tenue` de sa reprise parquée ; `decideParLIA` — un geste que l'IA a décidé, qui ne
 *  part que si elle tient toujours le siège ; `consomme` — le budget du tour qu'il dépense, caduc si ce budget a été
 *  dépensé depuis la décision (« poursuivre » à la place, `budgetCaduc`). */
const GENRES_DE_GESTE: Record<GesteDeSuite['kind'], { tenue: keyof typeof TEMPO; decideParLIA: boolean; consomme?: 'action' | 'frappe' | 'mouvement' }> = {
  frappePilotee: { tenue: 'preAttack', decideParLIA: false },
  chargeDeChoc: { tenue: 'preAttack', decideParLIA: false },
  frappe: { tenue: 'preAttack', decideParLIA: true, consomme: 'frappe' },
  sort: { tenue: 'aimTelegraph', decideParLIA: true, consomme: 'action' },
  zone: { tenue: 'aimTelegraph', decideParLIA: true, consomme: 'action' },
  deplacer: { tenue: 'moveTelegraph', decideParLIA: true, consomme: 'mouvement' },
  poursuivre: { tenue: 'enemyAdvance', decideParLIA: false },
};

/** Le budget que dépense `geste` l'est-il déjà ? L'Action : prise, ou que l'acteur ne peut prendre ; la frappe : ni
 *  l'Action ni une attaque d'Arme gratuite (`frappeDArmeJouable`) ; le Mouvement : parcouru depuis la décision.
 *  LDB 13 l.14 ; LDB 21 l.33 */
function budgetCaduc(battle: BattleState, acteur: Combatant, geste: GesteDeSuite, cat: Catalogue): boolean {
  switch (GENRES_DE_GESTE[geste.kind].consomme) {
    case 'action': return battle.acted || !canTakeAction(acteur, cat);
    case 'frappe': return !frappeDArmeJouable(battle, acteur, cat);
    case 'mouvement': return geste.kind === 'deplacer' && casesParcourues(battle) > geste.mouvementAvant;
    default: return false;
  }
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

/** Le geste que `acteur` vient de jouer a passé la main (la frappe gratuite de sa Fuite l'a abattu, LDB 15 l.61) : le
 *  tour en cours est celui d'un autre, que rien de ce geste n'arme ni ne finit. */
const tourPasse = (battle: BattleState, acteur: Combatant): boolean => activeCombatant(battle)?.id !== acteur.id;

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
        openAttackCascade(get, set, geste.pa, 'Attaque', 'action/attaquer');
        jouerLesFenetresDuPiloteIA(get); // la fenêtre qu'ouvre la frappe d'un combattant que l'IA conduit (#5042)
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
        castSpell(get, set, acteur, cible, geste.spellId, geste.supportUid);
        // Étape tenue (ennemi `groupOwner`, héros en Auto-combat) : la modale d'incantation témoin (Lancer →
        // Appliquer, Contre-sort en étapes entre deux) SUSPEND le tour de l'IA ; non tenue, elle se joue d'office (#3892). La reprise
        // est portée par le dénouement de la séquence → resumeEnemyTurn. castSpell peut refuser (contrecoup bloquant,
        // hors de portée…) → pas de modale → l'acteur passe.
        if (get().pendingCast) return;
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

/** La frappe d'un tour d'IA par le GESTE du joueur (#5042) : l'action spéciale de la créature d'abord, s'il y en a
 *  une (`gesteSpecialDuTour`), puis l'attaque de l'offre (`armerLAttaque`) sur la cible, par le clic du joueur
 *  (`cliquerLaCase`) sous le pilote IA, Charge armée (`charge`) ; la fenêtre d'attaque reçoit les réglages de la
 *  décision (arme, deux armes). Refusé, rien n'a bougé : la cible est écartée et l'IA re-décide (`redeciderLeTour`).
 *  Une fenêtre ouverte reprend le tour à sa fermeture ; sinon « poursuivre » (`poursuivreApresLaFrappe`). */
function frapperParLeGeste(get: Get, set: SetFn, acteur: Combatant, cible: Combatant, geste: Extract<GesteDeSuite, { kind: 'frappe' }>): void {
  const special = geste.charge || (geste.weaponUid && isStructure(cible)) ? null : gesteSpecialDuTour(get, acteur, cible, geste.weaponUid);
  if (special) {
    const avantLeSpecial = etatDuGeste(get, acteur);
    jouerSousLePiloteIA(get, acteur, special.jouer, cible.id);
    // Une fenêtre ouverte reprend le tour à sa fermeture ; refusé, le geste spécial laisse la frappe.
    if (combatAdvanceBlocked(get()) || (special.action && !rienNaBouge(get, acteur, avantLeSpecial))) return poursuivreApresLaFrappe(get, set, acteur);
  }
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

/** L'offre d'attaque que le geste de l'IA arme pour frapper de `weaponUid` : celle qui porte cette arme (poste
 *  servi, attaque naturelle armée), sinon l'attaque de l'arme tenue. Sa porte teste l'arme de l'offre. */
function offreDuGeste(get: Get, acteur: Combatant, weaponUid: string | undefined): AttackOption | undefined {
  const offres = availableAttacks(get().scene, acteur, get().battle!, get().catalogue).filter((o) => !o.refus);
  return offres.find((o) => !!weaponUid && o.weaponUid === weaponUid) ?? offres.find((o) => o.kind === 'arme');
}

/** Le geste du joueur qui joue l'offre `offre` de l'actif sur `cible` (#5042) : l'attaque immédiate de zone se lance
 *  (`lancerLAttaqueDeZone`) ; sinon l'offre s'arme (`armerLAttaque`) et la cible se clique, `intentionId` armée. */
function jouerLOffre(get: Get, offre: AttackOption | undefined, cible: Combatant, intentionId?: 'charge'): void {
  if (offre && attaqueImmediate(offre)) return get().lancerLAttaqueDeZone(offre.id);
  if (offre && (get().battle!.selectedAttack ?? 'arme') !== offre.id) get().armerLAttaque(offre.id);
  get().cliquerLaCase({ ...cible.pos! }, cible.id, { confirm: true, ...(intentionId ? { intentionId } : {}) });
}

/** L'Empoignade de l'IA au geste du joueur (#5245) : l'offre `offreId` s'arme et l'adversaire se clique (`jouerLOffre`) ;
 *  la cascade tranche le choix d'ouverture et l'issue. LDB 14 l.161 ; LDB 85 l.405 */
function empoignerParLeGeste(get: Get, acteur: Combatant, foe: Combatant, offreId: string): void {
  const offre = availableAttacks(get().scene, acteur, get().battle!, get().catalogue).find((o) => o.id === offreId);
  if (!offre) return;
  jouerSousLePiloteIA(get, acteur, () => jouerLOffre(get, offre, foe));
}

/** La suite du tour après une frappe de l'IA : rien tant qu'une fenêtre la tient ou que sa frappe pilotée attend son
 *  ouverture (leur fermeture reprend le tour) ; sinon « poursuivre » (`poursuivreLeTour`). */
function poursuivreApresLaFrappe(get: Get, set: SetFn, acteur: Combatant): void {
  if (combatAdvanceBlocked(get()) || frappePiloteeEnAttente(get().battle!, acteur.id)) return;
  armerLaSuite(get, set, acteur, { kind: 'poursuivre' }, beatHold(get, 'postAttack'));
}

/** SEULE sortie d'un geste joué du tour de l'IA (#5179) : ses gratuites, l'Action prise (`drainerLesGratuites`), puis
 *  son Action de plus (`prendreLActionDePlus`), puis la re-décision sur le budget vivant (`redeciderLeTour`), que la décision lit par les portes du joueur (`refusDuMouvement`,
 *  `sansAction`). Sans Action ni Mouvement, une manœuvre sur soi gratuite encore voulue se joue
 *  (`manoeuvreGratuiteVoulue`), sinon, ou pour l'acteur que l'IA ne conduit plus ou hors de combat, le tour
 *  finit. LDB 13 l.14 */
function poursuivreLeTour(get: Get, set: SetFn, acteur: Combatant): void {
  if (!aiDriven(get(), acteur) || isOutOfAction(acteur, get().catalogue)) return advanceTurn(get, set);
  if (get().battle!.acted && drainerLesGratuites(get, acteur)) return;
  if (actionDePlusOfferte(acteur, get().battle!, get().catalogue)) jouerSousLePiloteIA(get, acteur, (a) => a.prendreLActionDePlus());
  const battle = get().battle!;
  if (battle.acted && refusDuMouvement(battle, acteur, echelleDe(get().scene), get().catalogue)) {
    const gratuite = manoeuvreGratuiteVoulue(get, acteur, buildAiInput(acteur, get), { kind: 'fin' });
    if (!gratuite) return advanceTurn(get, set);
    const avant = etatDuGeste(get, acteur);
    jouerSousLePiloteIA(get, acteur, (a) => a.manoeuvrerSurSoi(gratuite));
    return rienNaBouge(get, acteur, avant) ? advanceTurn(get, set) : poursuivreApresLaFrappe(get, set, acteur);
  }
  redeciderLeTour(get, set, acteur);
}

/** L'action spéciale qu'une créature joue à la place de sa frappe (#5042), par l'offre ou le verbe du joueur : Regard
 *  pétrifiant ou Étreinte glaciale sur `cible` (son Avantage : tout, LDB 85 l.290), si l'une de ses ops y a un objet (`opSansObjet`),
 *  la manœuvre qui vaut plus que la frappe de `weaponUid` (`techniqueVoulue`), Battement (LDB 10 l.103 ;
 *  AA 13 l.17) d'un adversaire armé qui a de l'Avantage, Désarmer (LDB 10 l.306) d'un adversaire à désarmer
 *  (`adversairesADesarmer`), Intimider la cible (`intimidationVoulue`), sinon Distraire (LDB 10 l.364 ; AA 13 l.51 ; CRB 021 l.199) d'un
 *  adversaire non distrait qui a de l'Avantage, au contact sans portée du Talent. `action` : elle a pris l'Action du
 *  tour. `null` : aucune. */
function gesteSpecialDuTour(get: Get, enemy: Combatant, cible: Combatant, weaponUid: string | undefined): { jouer: () => void; action: boolean } | null {
  const battle = get().battle!;
  const offres = availableAttacks(get().scene, enemy, battle, get().catalogue).filter((o) => !o.refus);
  const manoeuvre = offres.find((o) => o.targeting === 'zone' && !(o.def && refusDeCibleDeManoeuvre(get().scene, battle, enemy, o.def, cible, get().catalogue))
    && (o.kind === 'regard' || o.kind === 'etreinte')
    && maneuverEffects(o.def!).flatMap((e) => spellEffectOps(e.flow)).some((op) => !opSansObjet(cible, op, { catalogue: get().catalogue })));
  if (manoeuvre && cible.pos) return { action: true, jouer: () => jouerLOffre(get, manoeuvre, cible) };
  const technique = techniqueVoulue(get, enemy, cible, offres, weaponUid);
  if (technique) return { action: true, jouer: () => jouerLOffre(get, technique, cible) };
  const battu = hasBattement(enemy, get().catalogue) ? battementFoes(enemy, battle, get().catalogue).find((c) => spendableAdvantage(battle, c) > 0) : undefined;
  if (battu) return { action: true, jouer: () => get().faireUnBattement(battu.id) };
  const cat = get().catalogue;
  const [desarme] = hasDesarmer(enemy, cat) ? adversairesADesarmer(enemy, battle.combatants, objetDuNarratif(get().campaignNarratif, cat), cat) : [];
  if (desarme) return { action: true, jouer: () => get().tenterDeDesarmer(desarme.id) };
  if (intimidationVoulue(get, enemy, cible)) return { action: true, jouer: () => get().tenterDIntimider('intimider', cible.id) };
  const aPortee = (c: Combatant): boolean => distraireDe(enemy, cat)?.portee !== undefined || auContact(get().scene, enemy, c, cat);
  const distrait = meilleurTestDuDistraire(enemy, cat) ? distraireFoes(get().scene, enemy, battle, cat).find((c) => !estDistrait(c) && spendableAdvantage(battle, c) > 0 && aPortee(c)) : undefined;
  if (distrait) return { action: false, jouer: () => get().tenterDeDistraire(distrait.id) };
  return null;
}

/** L'offre d'Action de `offres` dont la manœuvre atteint `cible` et dont la valeur attendue sur tous ceux qu'elle atteint
 *  (`valeurDeLaManoeuvre`), le tort fait aux siens retranché (`tortAuxSiens`), passe le plus la frappe espérée de
 *  `weaponUid` sur elle (`frappeEsperee`), ou aucune. #7491 ; CRB 115 l.374 */
function techniqueVoulue(get: Get, enemy: Combatant, cible: Combatant, offres: readonly AttackOption[], weaponUid: string | undefined): AttackOption | undefined {
  const { scene, catalogue: cat } = get();
  const battle = get().battle!;
  const contact = distanceDeContact(scene, enemy, cible, cat);
  const atteignent = offres.flatMap((o) => {
    if (!o.cost.action || !o.def || manoeuvreTeleporte(o.def) || (o.def.ciblage === 'melee' && contact > 1)) return [];
    const { affected } = ciblesDeManoeuvre(scene, battle, enemy, o.def, cible, cat);
    return affected.some((c) => c.id === cible.id) ? [{ offre: o, def: o.def, affected }] : [];
  });
  if (!atteignent.length) return undefined;
  const arme = enemy.weapons.find((w) => w.uid !== undefined && w.uid === weaponUid);
  const kind = (arme ? arme.type === 'melee' : contact <= meleeReachTiles(enemy.weapons, sceneMetresPerTile(scene))) ? 'melee' : 'tir';
  const frappe = frappeEsperee(buildAiInput(enemy, get), { kind, targetId: cible.id, ...(weaponUid ? { weaponUid } : {}) });
  const ctx = { elan: spendableAdvantage(battle, enemy), refEnemy: cible, horizon: HORIZON_DE_BENEFICE, catalogue: cat, combatants: battle.combatants };
  const meilleure = maxBy(atteignent, ({ offre, def, affected }) => {
    const avecIndice = { ...ctx, indice: attaqueDeCle(traitsPortes(enemy, cat), offre.id, cat)?.indice };
    return valeurDeLaManoeuvre(def, enemy, affected, avecIndice) - tortAuxSiens(def, enemy, affected, avecIndice);
  });
  return meilleure && meilleure.value > frappe ? meilleure.item.offre : undefined;
}

/** Politique maison de l'IA : intimider `cible` en vue, sans l'attaquer, quand elle n'est ni déjà sujette à sa Peur ni
 *  immunisée, et que la valeur d'Intimidation de `enemy` passe la meilleure valeur d'attaque de ses armes. LDB 09 l.273 ;
 *  CRB 037 l.33 */
function intimidationVoulue(get: Get, enemy: Combatant, cible: Combatant): boolean {
  const { battle, scene, catalogue: cat } = get();
  if (!battle || !adversairesAIntimider(battle, scene, enemy, cat).some((c) => c.id === cible.id)) return false;
  if ((cible.psychState ?? []).some((p) => sousPeur(p) && p.sourceId === enemy.id) || immuniseALaPeurDe(battle, cible, enemy, cat)) return false;
  const attaque = Math.max(0, ...enemy.weapons.map((w) => combatValue(enemy, w.type, w, cat)));
  return testValue(enemy, { skill: { id: 'intimidation' } }, undefined, cat) > attaque;
}

/** Le sort de ZONE d'un tour d'IA (ZdE, LDB 47 l.28), au centre décidé par l'IA pure. */
function lancerLaZone(get: Get, set: SetFn, acteur: Combatant, { spellId, supportUid, centre }: Extract<GesteDeSuite, { kind: 'zone' }>): void {
  if (!castZoneSpell(get, set, acteur, spellId, supportUid)) { advanceTurn(get, set); return; } // pas une zone chiffrable → passe
  const pc = get().pendingCast;
  if (!pc) { resumeEnemyTurn(get, set); return; } // refus (contrecoup bloquant) — castZoneSpell a journalisé
  // Porte le centre auto-choisi sur le pending (zone non encore posée, `center` reste null pour que le
  // Contre-sort s'intercale) — `jetValider('incantation')` PARTAGÉ posera la zone dessus, sur l'hôte qui l'applique.
  if (pc.zone) set({ pendingCast: { ...pc, zone: { ...pc.zone, autoCenter: centre } } });
  // Jet figé de l'IA, Surincantation comprise (`aiOvercastPlan`), puis le MÊME « Valider » PARTAGÉ que
  // le missile : il cède la main au Contre-sort dû, sinon pose la zone sur autoCenter (caster aiDriven) et reprend le
  // tour de l'IA.
  get().jetLancer('incantation');
  get().jetValider('incantation');
}

/** Les porteurs d'un déplacement, dont l'hôte peut attendre la marche : l'acteur, et sa monture qui le porte. */
export function porteursDuDeplacement(battle: Pick<BattleState, 'combatants'>, acteur: Combatant): readonly string[] {
  return corpsDuCouple(battle, acteur).map((c) => c.id);
}

/** Émet les effets de l’approche, à l'`allure` de l'action qui la résout, et désigne les porteurs dont l’hôte peut
 *  attendre la marche. */
export function emettreLApproche(battle: Pick<BattleState, 'combatants'>, acteur: Combatant, parcours: Pt[], allure?: ActionId): readonly string[] | undefined {
  const porteurs = porteursDuDeplacement(battle, acteur);
  for (const id of porteurs) bus.emit(EVT.ANIM_MOVE, { id, path: parcours, allure });
  return parcours.length > 1 ? porteurs : undefined;
}

/** Le geste `franchir` d'escalade de `mover` dont le chemin franchit une arête `WallSeg.climb` sans Test, celui de
 *  `franchirLArete` ; le clic-sol et l'approche qui précède une frappe (`attackClickCommit`) l'écrivent. LDB 85 l.160-162 ; #504 */
export function journaliserLEscalade(get: Get, mover: Combatant, path: readonly Pt[]): void {
  const scene = get().scene;
  if (scene && path.some((p, i) => i > 0 && climbEdgeBetween(scene, path[i - 1], p, get().catalogue)?.climb)) {
    const b = get().battle!;
    b.log = prolonger(get(), b.log, [evDuGeste('deplacement', { id: mover.id, nom: nomDe(mover) }, { verbe: 'franchir', passage: 'escalade' })]);
  }
}

/** Au plus autant de re-décisions d'un tour d'IA (geste refusé, tour resté sans suite) avant qu'il ne finisse. */
const REDECISIONS_DU_TOUR_MAX = 3;

/** Un tour est EN JEU : sa décision ou son geste, jusqu'à leur retour synchrone (#5042). La pile d'appels est celle
 *  d'un seul état : le drapeau ne couvre qu'elle. */
let tourEnJeu = false;

/** Joue `jouer` dans le tour EN JEU (`tourEnJeu`) ; la plus externe des imbrications le referme. */
function enJeu(jouer: () => void): void {
  const externe = !tourEnJeu;
  tourEnJeu = true;
  try {
    jouer();
  } finally {
    if (externe) tourEnJeu = false;
  }
}

/** Joue `geste` au nom de l'IA qui conduit `acteur` en combat (`jouerPourLIA`), puis la cible d'un couple monté que
 *  demande le geste (LDB 14 l.181), `cibleId`, celle de la décision, au même pilote. Un refus s'y tait : il se lit à
 *  l'état inchangé (`rienNaBouge`). */
function jouerSousLePiloteIA(get: Get, acteur: Combatant, geste: (actions: ActionsDuNoyau) => void, cibleId?: string): void {
  jouerPourLIA(get, acteur.id, geste);
  if (cibleId && get().pendingMountTarget) jouerPourLIA(get, acteur.id, (a) => a.fenetreChoisir('cibleDeMonture', 'cible', cibleId));
  const tour = tourEnCoursDe(get().battle!, acteur.id);
  if (tour?.reglages && !combatAdvanceBlocked(get()) && !frappePiloteeEnAttente(get().battle!, acteur.id)) delete tour.reglages;
}

/** Les réglages `gestes` que la décision de l'IA pose sur l'étape-jet `jet` que son prochain geste ouvre à `acteur` :
 *  le jeu d'office les joue avant sa paire (`prendreLesReglagesDeLaDecision`). */
function poserLesReglages(get: Get, acteur: Combatant, jet: HostJet, gestes: readonly ArgumentsDuReglage[]): void {
  const tour = tourEnCoursDe(get().battle!, acteur.id);
  if (!tour) return;
  if (gestes.length) tour.reglages = { [jet]: gestes };
  else delete tour.reglages;
}

/** Ce qu'un geste de l'IA peut changer à son tour : armements, Action, Mouvement, position, Avantage dépensable,
 *  psychologie, objets, gratuites jouées, gestes de ses effets. */
function etatDuGeste(get: Get, acteur: Combatant): { armements: number; acted: boolean; mouvement: number; pos: string; avantage: number; psy: string; objets: string; gratuites: string; gestes: string } {
  const battle = get().battle!;
  const moi = inBattleId(battle, acteur.id) ?? acteur;
  return {
    armements: tourEnCoursDe(battle, acteur.id)?.armements ?? 0, acted: battle.acted, mouvement: casesParcourues(battle), pos: moi.pos ? tileKey(moi.pos.x, moi.pos.y, moi.pos.z ?? 0) : '',
    avantage: spendableAdvantage(battle, moi), psy: JSON.stringify(moi.psychState ?? []), objets: JSON.stringify(moi.items ?? []), gratuites: JSON.stringify(moi.freeAttacksThisTurn ?? {}), gestes: JSON.stringify(gestesDesEffets(moi)),
  };
}

/** Le geste de l'IA a-t-il été refusé ? Aucune fenêtre ne s'est ouverte et rien de son tour n'a bougé (#5042). */
function rienNaBouge(get: Get, acteur: Combatant, avant: ReturnType<typeof etatDuGeste>): boolean {
  if (combatAdvanceBlocked(get())) return false;
  const apres = etatDuGeste(get, acteur);
  return (Object.keys(avant) as (keyof typeof avant)[]).every((k) => apres[k] === avant[k]);
}

/** La voie du Désengagement que la décision de l'IA prend au geste qui quitte le contact (LDB 15 l.43-61), en réglage
 *  de l'étape `desengagement` : l'Avantage s'il est ouvert, sinon l'Esquive (la paire de l'étape) ou Représentation
 *  (Acrobaties) quand elle vaut mieux, sinon la Fuite. CRB 035 l.47-49 */
function reglagesDuDesengagement(get: Get, acteur: Combatant): ArgumentsDuReglage[] {
  const ctx = { active: acteur, battle: get().battle!, scene: get().scene };
  if (!adversairesEngages(ctx).length || departLibre(ctx, get().catalogue)) return [];
  if (peutSacrifierLAvantage(ctx, get().catalogue)) return [['desengagement', 'sacrifier', true]];
  if (!refusDEsquiveDeDesengagement(ctx, get().catalogue)) return acrobatiesMeilleures(acteur, get().catalogue) ? [['desengagement', 'acrobaties', true]] : []; // CRB 035 l.49
  return peutFuir(ctx) ? [['desengagement', 'fuir', true]] : [];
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
 *  `REDECISIONS_DU_TOUR_MAX` fois ; au-delà, son tour finit, comme celui d'un véhicule, que la décision ne conduit pas. */
function redeciderLeTour(get: Get, set: SetFn, enemy: Combatant, refus?: { case: Pt } | { cibleId: string }): void {
  if (tourPasse(get().battle!, enemy)) return;
  const tour = tourEnCoursDe(get().battle!, enemy.id);
  if (!tour || isVehicle(enemy)) return advanceTurn(get, set);
  if (refus && 'case' in refus) tour.casesRefusees = [...(tour.casesRefusees ?? []), tileKey(refus.case.x, refus.case.y, refus.case.z ?? 0)];
  else if (refus) tour.ciblesRefusees = [...(tour.ciblesRefusees ?? []), refus.cibleId];
  tour.redecisions = (tour.redecisions ?? 0) + 1;
  if (tour.redecisions > REDECISIONS_DU_TOUR_MAX) return advanceTurn(get, set);
  deciderLeTour(get, set, enemy);
}

/** La suite d'un déplacement de l'IA : la frappe s'il arrive au contact, la frappe encore jouable
 *  (`frappeDArmeJouable`, l'attaque gratuite comprise après une Course) ; sinon « poursuivre ». LDB 15 l.41 ; LDB 21 l.33 */
function armerLaFrappeOuPoursuivre(get: Get, set: SetFn, enemy: Combatant, mv: Extract<GesteDeSuite, { kind: 'deplacer' }>, apresDeplacement: readonly string[] | undefined): void {
  const tgt = inBattleId(get().battle!, mv.thenTargetId);
  // LDB 40 l.74
  if (!tgt || !frappeDArmeJouable(get().battle!, enemy, get().catalogue) || refusPriereImposee(enemy) || distanceDeContact(get().scene, enemy, tgt, get().catalogue) > meleeReachTiles(enemy.weapons, echelleDe(get().scene))) {
    armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, 0, apresDeplacement);
    return;
  }
  armerLaSuite(get, set, enemy, { kind: 'frappe', cibleId: tgt.id }, TEMPO.preAttack, apresDeplacement);
}

/** `chargeur` Charge `cible`, `adv` = l'Avantage de sa course (`chargeAdvantage`) : SOURCE UNIQUE de la déclaration
 *  d'une Charge, de l'IA comme du joueur, après le placement et avant la frappe. Rend `true` si la cible a répondu
 *  (`subirLaCharge`) ou si le chargeur, sans voir où il court, a dû faire son Test (`courirDansLeNoir`). LDB 15 l.35-37 ; LDB 85 l.83 ; LDB 62 l.319 */
export function declarerLaCharge(get: Get, set: SetFn, chargeur: Combatant, cible: Combatant, adv: number): boolean {
  const gain = adv ? campGain(get, chargeur, adv, 'charge') : null;
  if (adv) {
    chargeur.gainedAdvThisRound = true;
    chargeur.chargeAvecAvantage = true;
  }
  chargeur.chargedThisTurn = true;
  const geste = evDuGeste('charge', { id: chargeur.id, nom: nomDe(chargeur) }, { verbe: 'joue', entite: { kind: 'action', id: 'charge' }, cible: { id: cible.id, nom: nomDe(cible) } });
  journaliser(get, set, [], 'information', { extra: [geste, ...(gain ? [ev('detail', entreeDeFait(chargeur, gain), chargeur.id)] : [])] });
  const trebuche = courirDansLeNoir(get, set, chargeur);
  return subirLaCharge(get, set, cible, chargeur) || trebuche;
}

/** `charge` est Chargé par `chargeur` (LDB 15 l.35) : l'événement `onCharged` part UNE fois — le bus
 *  pour ses effets, `resolveFreeAttacks` pour ses attaques gratuites, AVANT l'attaque du chargeur (LDB 10 l.500).
 *  Rend `true` si au moins un effet ou une attaque gratuite a été exercé. */
export function subirLaCharge(get: Get, set: SetFn, charge: Combatant, chargeur: Combatant): boolean {
  const lignes: EntreeDuJournal[] = [];
  const effets = emitCombatEvent('onCharged', { get, set, battle: get().battle!, self: charge, sink: (entree) => lignes.push(entree), triggerCtx: { victim: chargeur } });
  journaliser(get, set, lignes, 'etat', { actorId: charge.id });
  return effets + resolveFreeAttacks(get, set, charge, 'onCharged', chargeur) > 0;
}

/** LDB 21 (Psychologie) l.27, Test de la fiche `calme-d-approche`. L'unité de la règle est LE DÉPLACEMENT :
 *  appelé une fois, APRÈS le déplacement COMPLET de `mover`, il compare la position de DÉPART
 *  (`fromPos`) à sa position d'ARRIVÉE — les cases traversées n'existent pas pour la règle. Tout
 *  combattant qui le craint (Peur active non vaincue) et dont il a fini plus près fait le Test
 *  `calme-d-approche` › `source-se-rapproche` ; la source, elle, ne jette RIEN (Test simple, aucune opposition). Les craintifs appelés par
 *  CE déplacement et affrontant la MÊME entrée de règle (la Peur de cette source, à cet Indice) forment
 *  UNE BANDE influençable quand ils sont pilotés à la main ; les autres (ennemi, héros auto) restent
 *  résolus INLINE par le même Flow — patron EXACT de la Surprise (`resolveAmbush`). La conséquence PURE
 *  de l'échec (1 État Brisé) est une op `condition` portée par la branche `echec`. */
export function approachFearTrigger(get: Get, set: SetFn, mover: Combatant, fromPos: Pt, toPos?: Pt): void {
  const { battle, scene, campaignNarratif, catalogue: cat } = get();
  const arrivee = toPos ?? mover.pos;
  if (!battle || !arrivee) return;
  const portees = etiquettesDesObjetsPortes(mover, objetDuNarratif(campaignNarratif, cat), cat);
  const objets = new Set(portees.map((s) => s.id));
  const fumees = objets.size ? smokeOf(battle) : [];
  const dues: { c: Combatant; indice: number | undefined; sourceIds: readonly string[] }[] = [];
  for (const c of battle.combatants) {
    const pos = c.pos;
    if (c.id === mover.id || isOutOfAction(c, cat) || !pos) continue;
    if (distanceEntre(echelleDe(scene), arrivee, pos) >= distanceEntre(echelleDe(scene), fromPos, pos)) continue;
    const peurs = peursDe(battle, c, cat).filter((p) => (p.sourceId === mover.id
      || (p.sourceId !== undefined && objets.has(p.sourceId) && scene !== null && losClear(scene, pos, arrivee, fumees, cat))));
    if (peurs.length) dues.push({ c, indice: indiceDePeur(peurs[0]), sourceIds: peurs.map((p) => p.sourceId!) });
  }
  if (!dues.length) return;
  // Le foyer est l'ENTRÉE de psychologie affrontée (`peur`), qui porte déjà son enjeu et sa fiche — pas
  // un gabarit de `kind` : c'est la MÊME Peur que celle des Tests de Round. Sa source et son Indice font donc la
  // CLÉ de bande (deux sources ou deux Indices = deux règles en jeu, donc deux fenêtres).
  const testFor = ({ indice, sourceIds }: Pick<(typeof dues)[number], 'indice' | 'sourceIds'>): FlowTest & { difficulty: Difficulty; label: string } => ({
    ...testDeRegle('calme-d-approche', 'source-se-rapproche', cat),
    contexte: 'psych', psych: PSY.peur, psychGroups: groupesDesSources({ battle, sources: portees }, sourceIds, cat), // ADE II 09 l.33
    stake: combatStakeRef('combat-psychologie', { entryId: PSY.peur, ...(indice !== undefined ? { values: { indice } } : {}) }, cat),
  });
  const branches = {
    onSuccess: EMPTY_FLOW, // réussite : garde son sang-froid, rien à faire
    onFail: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: COND.brise }, value: 1 }] } } as Flow,
  };
  // La Peur affrontée est la source de ses Tests : leurs lignes la nomment, d'où naît son geste.
  const opsCtx = { source: { kind: 'psychologie', id: PSY.peur } } as const;
  const bandes = new Map<string, typeof dues>();
  for (const d of dues) {
    // SURFACE (#1262), pas affordance locale : le craintif d'un AUTRE siège a SA rangée dans la bande.
    if (!surfaceOf(get, d.c.id)) continue; // sa résolution reste inline (ci-dessous)
    const cle = `${d.sourceIds.join('+')}-${d.indice ?? ''}`;
    bandes.set(cle, [...(bandes.get(cle) ?? []), d]);
  }
  for (const [cle, craintifs] of bandes) {
    // DEUX déplacements de la même source dans la même cascade = deux bandes de MÊME clé de règle : la
    // fabrique à `index` (pushStep) les distingue, sans quoi `jetLancer('cascadeEnBande')` retrouverait la première.
    // La bande est MONTÉE DANS la fabrique (et non recopiée après coup) : l'id indexé fait partie de la
    // déclaration, et l'étape sort mintée du socle.
    const ft = testFor(craintifs[0]);
    pushCombatStep(set, (index) => simpleBatchTestStep(
      craintifs.map((d) => d.c), ft, branches, EMPTY_FLOW, `approach-fear-${cle}-${index}`, conditionsTenues(get()), opsCtx, faitsDuLieu(get),
    ));
  }
  for (const d of dues) {
    if (surfaceOf(get, d.c.id)) continue; // sa rangée est dans la bande
    const ft = testFor(d);
    runCombatFlow({ get, set, target: d.c, caster: d.c, label: ft.label, opsCtx }, testFlow<Effect>(ft, branches.onSuccess, branches.onFail));
  }
  // Inline (mover ennemi → héros auto/ennemi craintif) : les lignes partent dans la file différée. Le héros
  // manuel suspend (cascade) et n'en pousse aucune. On les folde dans le `battle.log` que le `move` réécrit.
  const verses = drainPendingLog(get, set);
  const vivante = get().battle;
  if (vivante) vivante.log = prolonger(get(), vivante.log, verses);
}

/** Enregistre le déplacement COMPLET de `c` (`from` → sa position d'arrivée) comme événement d'approche
 *  EN ATTENTE. Le déclencheur (LDB 21 l.27) ne s'évalue qu'à l'IRRÉVOCABILITÉ du déplacement : Action
 *  prise (`markActed`) ou fin de tour (`advanceTurn`) — le premier des deux. Un déplacement encore
 *  révocable (`annulerLeDeplacement`, charge annulée avant le jet) est purgé par `clearApproachMoves`. Un
 *  déplacement = UN événement : deux déplacements dans le tour en laissent deux. */
export function noteApproachMove(c: Combatant, from: Pt): void {
  if (!c.pos) return;
  c.approachMoves = [...(c.approachMoves ?? []), { from: { x: from.x, y: from.y }, to: { x: c.pos.x, y: c.pos.y } }];
}

/** `c` et son couple vont au bout de `chemin`, les zones de `traversees` et leurs effets de déplacement joués ; rien n'en est
 *  dépensé. Rend si l'un de ces effets a joué (`emettreLeDeplacement`). */
export function menerLeCouple(get: Get, set: SetFn, c: Combatant, chemin: Pt[], traversees: Pt[], allure?: 'course'): boolean {
  const battle = garanti(get().battle, c.id, 'combat du déplacement');
  const from = { ...garanti(c.pos, c.id, 'case du mobile') };
  if (isActionLocked(c, get().catalogue)) lacherLeBouclierDuBinome(get, set, c); // fuite forcée : ZI 13 l.193
  const corps = corpsDuCouple(battle, c);
  placerLeCouple(battle, get().scene, c, chemin[chemin.length - 1], get().catalogue);
  displaceSmaller(get, mountOf(battle, c) ?? c); // un grand « dégage » les plus petits sous son empreinte (85 l.373-374)
  for (const k of corps) get().orienterSelonLeChemin(k.id, chemin);
  for (const k of corps) bus.emit(EVT.ANIM_MOVE, { id: k.id, path: chemin, ...(allure ? { allure } : {}) });
  applyZoneCrossings(get, set, c, traversees); // Mur de feu & co (L11) : traverser coûte
  journaliserLEscalade(get, c, chemin);
  noteApproachMove(c, from); // LDB 21 l.27 — événement EN ATTENTE : scellé à l'Action ou à la fin du tour
  return emettreLeDeplacement(get, set, c);
}

/** Purge les événements d'approche en attente de `c` — le déplacement a été DÉFAIT (la position d'avant
 *  est restaurée), il n'a donc jamais eu lieu. */
export function clearApproachMoves(c: Combatant | null | undefined): void {
  if (c) c.approachMoves = undefined;
}

/** Consomme les événements d'approche en attente de `c` : chacun rejoue `approachFearTrigger` sur SON
 *  déplacement complet (départ→arrivée de cet événement, la position courante ne décide pas). Consommés
 *  d'abord : jamais deux Tests pour le même déplacement. */
export function sealApproachMoves(get: Get, set: SetFn, c: Combatant | null | undefined): void {
  const moves = c?.approachMoves;
  if (!c || !moves?.length) return;
  c.approachMoves = undefined;
  for (const m of moves) approachFearTrigger(get, set, c, m.from, m.to);
}

/** `c` perd tout son élan par `regle` ; rend l'évènement du fait d'Avantage de la perte réelle. LDB 14 l.219 ; CRB 037 l.17 */
export function perdreToutLElan(c: Combatant, regle: RegleDElan, cat: Catalogue): CombatEvent[] {
  const avant = elanDe(c);
  perdreLElan(c, 'tout', regle, cat);
  return elanDe(c) < avant ? [ev('detail', entreeDeFait(c, faitDElan(c, elanDe(c) - avant, elanDe(c), cat)), c.id)] : [];
}

/** Pose ou retire l'état au contact du vainqueur `mover` et de `foe` selon son `choix`, `null` à l'égalité ; rend
 *  l'entrée du geste. LDB 62 l.176 ; LDB 12 l.160 */
function applyAuContact(get: Get, set: SetFn, mover: Combatant, foe: Combatant, choix: 'normal' | 'contact' | null): EntreeDuJournal {
  if (choix === 'contact') setContact(mover, foe);
  else if (choix === 'normal') clearContact(mover, foe);
  set(touchActors(get()));
  bus.emit(EVT.SCENE_DIRTY);
  return entreeDeGeste({ id: mover.id, nom: nomDe(mover) }, { verbe: 'auContact', cible: { id: foe.id, nom: nomDe(foe) }, choix });
}

/** Pose `acted` (Action du Tour consommée, ou tour d'une coque IA joué : MDG 14 l.37 ; #1852 ; #1595)
 *  et scelle du même geste les
 *  déplacements en attente de l'acteur — une Action prise interdit `annulerLeDeplacement`, donc le
 *  déplacement est irrévocable et son approche est due (LDB 21 l.27). L'Action prise gâche sa visée
 *  (`gacherLaVisee`). Rend le `BattleState` à poser. */
export function markActed(get: Get, set: SetFn): BattleState {
  // L'acteur se lit dans l'état VIVANT : un effet joué avant (`ecrireActeur`, #2312) a pu remplacer son objet.
  const vivant = garanti(get().battle, 'battle', 'markActed');
  sealApproachMoves(get, set, inBattleId(vivant, vivant.order[vivant.turn]));
  const scelle = garanti(get().battle, 'battle', 'markActed');
  gacherLaVisee(scelle, activeCombatant(scelle), 'action', get().catalogue);
  return { ...scelle, acted: true }; // RE-LU après le scellement : ce qu'il a écrit ne se réverte pas
}

/** Le genre d'étape du choix de la cible de la visée. CRB 036 l.175 */
const VISEE_KIND = 'cibleDeVisee';

/** Ouvre l'Action de Viser de `tireur` : contre le seul adversaire en vue, sinon par l'étape de son choix, quand la visée
 *  retient sa cible (`ciblesDeLaVisee`) ; sans cible quand elle n'en retient pas. LDB 14 l.61 ; CRB 036 l.175 */
export function startVisee(get: Get, set: SetFn, tireur: Combatant): void {
  const cibles = ciblesDeLaVisee(garanti(get().battle, tireur.id, 'combat de la visée'), get().scene, tireur, get().catalogue);
  if (!cibles) return viser(get, set, tireur, undefined);
  const [premier] = cibles;
  if (!premier) return;
  if (cibles.length === 1) return viser(get, set, tireur, premier);
  const etape = choiceStep({
    id: idDansLaSequence(get, VISEE_KIND), kind: VISEE_KIND, label: tr('fenetre.viser'), actorId: tireur.id,
    options: cibles.map((c) => ({ key: c.id, label: nomDe(c) })), defaultChoice: premier.id, meta: { source: entiteDAction('visee') }, annulable: {},
  });
  if (etape) ouvrirLEtape(get, set, etape, tr('fenetre.viser'));
}

/** `tireur` prend l'Action de Viser, sur `cible` quand la visée la retient. LDB 14 l.61 ; CRB 036 l.175 */
function viser(get: Get, set: SetFn, tireur: Combatant, cible: Combatant | undefined): void {
  const b = markActed(get, set);
  garanti(inBattleId(b, tireur.id), tireur.id, 'tireur qui vise').aiming = cible ? { cible: cible.id } : true;
  set({ battle: { ...b, action: null, log: prolonger(get(), get().battle!.log, [evDuGeste('visee', { id: tireur.id, nom: nomDe(tireur) }, { verbe: 'joue', entite: { kind: 'action', id: 'visee' }, ...(cible ? { cible: { id: cible.id, nom: nomDe(cible) } } : {}) })]) } });
  bus.emit(EVT.SCENE_DIRTY);
}

// ── La recharge et la dissipation : des Tests de groupe de la cascade (LDB 12 l.187-200) ───────────────────

/** Le genre d'étape de la recharge d'une arme. LDB 62 l.335 */
const RECHARGE_KIND = 'recharge';
/** Le genre d'étape de la dissipation d'un Sort durable. LDB 46 l.158-162 */
const DISSIPATION_KIND = 'dissipation';
/** Le genre d'étape du Test d'entrée en Frénésie. LDB 21 l.31 */
const FRENESIE_KIND = 'frenesie';
/** Le genre d'étape d'un Round de Test étendu de Focalisation. LDB 46 l.128-132 */
const FOCALISATION_KIND = 'focalisation';
/** Le genre d'étape du Test de Calme qui laisse approcher une source de Peur. LDB 21 l.27 */
const APPROCHE_KIND = 'approche';
/** Le genre d'étape du Test de Course. LDB 15 l.41 */
const COURSE_KIND = 'course';

/** `c` a-t-il encore une Action à donner ce Round : son tour n'est pas passé, son Action n'est pas déjà due, et il n'est
 *  pas déjà engagé sur une coque. LDB 13 l.23 ; MDG 14 l.53 */
function aUneActionADonner(battle: BattleState, c: Combatant): boolean {
  return !aAgiCeRound(battle, c.id) && !c.loseNextAction && !Object.values(battle.crewActed ?? {}).some((ids) => ids.includes(c.id));
}

/** L'Action de chacun de `payeurs` : l'actif paie par son tour (`markActed`), ou par son Mouvement quand l'action
 *  `source` coûte le Mouvement (`coutDeLAction`) ; un combattant sans tour propre, par son engagement du Round sur sa coque
 *  (`crewActed`) ; un autre, par l'Action de son tour à venir (op `loseTurn`). Rend les faits du journal.
 *  LDB 13 l.23, l.106 ; LDB 12 l.189 ; MDG 14 l.37, l.53 ; VDM 02 l.139 ; LDB 10 l.364 */
function payerLesActions(get: Get, set: SetFn, aPayer: readonly string[], source: EffectSource | undefined): Applique {
  const battle = get().battle;
  if (!battle) {
    set(touchActors(get()));
    return [];
  }
  const payeurs = [...new Set(aPayer)];
  const faits: Applique = [];
  let crewActed = battle.crewActed;
  for (const id of payeurs) {
    const c = inBattleId(battle, id);
    if (!c || id === activeCombatant(battle)?.id) continue;
    gacherLaVisee(battle, c, 'action', get().catalogue);
    const coque = battle.order.includes(id) ? undefined : crewPosteOf(id, battle.combatants)?.hull;
    if (coque) crewActed = withCrewActed(crewActed, coque.id, [id]);
    else faits.push(...applyOps(c, [{ op: 'loseTurn', what: 'action', cause: 'prise' }], { idNeuf: get().forgerUnId, auteurId: null, catalogue: get().catalogue, source }));
  }
  const actif = activeCombatant(battle);
  const paye = actif && payeurs.includes(actif.id);
  const def = paye && source?.kind === 'action' ? entreeDe('actions', source.id, get().catalogue) : undefined;
  if (paye && def && coutDeLAction(def, actif) === 'mouvement') {
    const b = get().battle!;
    set({ battle: { ...b, action: null, crewActed, ...prendreToutLeMouvement(b, actif, echelleDe(get().scene), get().catalogue), reachable: new Map() } });
    return faits;
  }
  const b = paye ? markActed(get, set) : get().battle!;
  set({ battle: { ...b, action: null, crewActed } });
  return faits;
}

/** L'étape du Test de la recharge de `arme` par `porteur` (`armeDeLaRecharge`), tentée par le porteur et l'équipage de la
 *  pièce qui a encore son Action, un seul aidant adjacent au jeteur. LDB 62 l.335 ; MDG 12 l.448-462 ; LDB 12 l.187-200 */
function etapeDeRecharge(get: Get, porteur: Combatant, arme: Weapon, { chargee, piece, present }: ReturnType<typeof armeDeLaRecharge>, indice: number): BuiltCascadeStep | undefined {
  const s = get();
  const cat = s.catalogue;
  const battle = garanti(s.battle, porteur.id, 'combat de la recharge');
  const w = present != null ? crewedFireWeapon(chargee, present, cat) : chargee;
  const equipage = (piece?.crewIds ?? []).flatMap((id) => {
    const c = inBattleId(battle, id);
    return c && c.id !== porteur.id && aUneActionADonner(battle, c) ? [c] : [];
  });
  return monoStep({
    id: idDansLaSequence(get, RECHARGE_KIND), kind: RECHARGE_KIND, label: dataLabel(w.label), difficulty: 'intermediaire',
    stake: stakeRef('flux', 'rechargement-test', { values: { indice } }, cat),
    groupe: { membres: [porteur, ...equipage], aidantsMax: 1, sansAidantPropose: true, eligible: (aidant, jeteur, sujet) => adjacentAuMeneur(s, jeteur, sujet, cat)?.(aidant) ?? true },
    // LDB 09 l.44
    test: (c) => {
      const projectiles = attackTestOf(c, w, 'distance', { cat });
      return projectiles.skill ? [{ test: projectiles }, { test: { characteristic: 'capacite-de-tir' } }] : [{ test: projectiles }];
    },
    extendedDrTarget: indice,
    meta: { porteur: porteur.id, arme: arme.uid ?? '', source: entiteDAction(piece ? 'rechargement-piece' : 'rechargement') },
    annulable: {},
  }, cat);
}

/** Ouvre la recharge de `arme` par `porteur` (`armeDeLaRecharge`) vers son seuil (`seuilDeRecharge`) : le geste sans
 *  Test (`rechargerSansTest`) hors Test étendu, sinon l'étape de son Test (`etapeDeRecharge`). Rend `'resolue'` jouée sur
 *  place, `'ouverte'` quand sa fenêtre attend, `undefined` sans recharge. Lue par `rechargerLArme` et le tour de l'IA.
 *  LDB 62 l.335 ; CRB 086 l.296 */
export function ouvrirLaRecharge(get: Get, set: SetFn, porteur: Combatant, arme: Weapon): 'resolue' | 'ouverte' | undefined {
  const cat = get().catalogue;
  const vers = armeDeLaRecharge(objetDuNarratif(get().campaignNarratif, cat), porteur, arme, get().battle?.combatants, cat);
  const { seuil, parTest } = seuilDeRecharge(porteur, vers, cat);
  if (!parTest) {
    rechargerSansTest(get, set, porteur, arme, vers, seuil);
    return 'resolue';
  }
  const step = etapeDeRecharge(get, porteur, arme, vers, seuil);
  if (!step) return undefined;
  return ouvrirLEtape(get, set, step, tr('fenetre.rechargement')) ? 'resolue' : 'ouverte';
}

/** La recharge de `arme` par `porteur` portée à `avance` : l'arme chargée (`loadWeapon`) ou son cumul
 *  écrit (`setReloadProgress`), l'Action de chacun de `payeurs` (`payerLesActions`) et l'équipage sans tour propre de la
 *  pièce engagé sur sa coque (`crewActed`) ; rend l'entrée `etendu` de la recharge et les faits du paiement.
 *  MDG 12 l.442-458 ; MDG 14 l.39, l.53 */
function finirLaRecharge(
  get: Get, set: SetFn, porteur: Combatant, arme: Weapon,
  avance: { cumul: number; indice: number; chargee: boolean; unite?: 'actions' }, payeurs: readonly string[], source: EffectSource | undefined,
): Applique {
  const cat = get().catalogue;
  const battle = garanti(get().battle, porteur.id, 'combat de la recharge');
  if (avance.chargee) loadWeapon(objetDuNarratif(get().campaignNarratif, cat), porteur, arme, undefined, cat);
  else setReloadProgress(porteur, arme, avance.cumul);
  const faits = payerLesActions(get, set, payeurs, source);
  const piece = porteur.mannedPoste?.item.uid === arme.uid ? porteur.mannedPoste : undefined;
  const coque = piece && posteDeLaBataille(piece.item.uid, battle.combatants)?.porteur;
  const sansTour = (piece?.crewIds ?? []).filter((id) => !battle.order.includes(id));
  if (coque && sansTour.length) set({ battle: { ...get().battle!, crewActed: withCrewActed(get().battle!.crewActed, coque.id, sansTour) } });
  bus.emit(EVT.SCENE_DIRTY);
  const commun = { sorte: 'etendu', porteur: nomDe(porteur), objet: dataLabel(arme.label), cumul: avance.cumul, cible: avance.indice } as const;
  const entree: EntreeDuJournal = avance.unite ? { ...commun, test: 'rechargeEnActions' } : { ...commun, test: 'recharge' };
  return [entree, ...faits];
}

/** Le geste de recharge sans Test de `arme` par `porteur` : son Action, ajoutée au cumul vers `indice`, ses Actions de
 *  recharge (`seuilDeRecharge`). CRB 086 l.294-296 ; CRB 034 l.9 ; AA 10 l.236-241 (maison) */
function rechargerSansTest(get: Get, set: SetFn, porteur: Combatant, arme: Weapon, { piece }: ReturnType<typeof armeDeLaRecharge>, indice: number): void {
  const cumul = reloadProgressOf(porteur, arme) + 1;
  const source = entiteDAction(piece ? 'rechargement-piece' : 'rechargement');
  const faits = finirLaRecharge(get, set, porteur, arme, { cumul, indice, chargee: cumul >= indice, unite: 'actions' }, [porteur.id], source);
  journaliser(get, set, faits, 'information', { actorId: porteur.id, entite: source });
}

/** Applique la recharge jetée `step` : cumul du Test étendu (`progresDeRecharge`), Avantage d'Évaluer du jeteur, et
 *  l'Action du porteur et des participants, l'aidant exempté hors `recharge-aidant-depense-son-action`
 *  (`finirLaRecharge`). LDB 62 l.335 ; LDB 13 l.106 (arbitrage #3595) ; AA 13 l.9, l.90 ; MDG 12 l.462 */
function appliquerLaRecharge(get: Get, set: SetFn, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const battle = garanti(get().battle, step.id, 'combat de la recharge');
  const porteur = garanti(inBattleId(battle, String(step.meta?.porteur)), String(step.meta?.porteur), 'porteur de la recharge');
  const jeteur = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'jeteur de la recharge');
  const arme = garanti(porteur.weapons.find((w) => (w.uid ?? '') === step.meta?.arme), String(step.meta?.arme), 'arme rechargée');
  const indice = garanti(step.extendedDrTarget, step.id, 'indice de la recharge');
  const { total, done } = progresDeRecharge({ ...step.result, isDouble: isDoubleRoll(step.result.roll) }, reloadProgressOf(porteur, arme), indice, jeteur, arme, cat);
  if (step.result.success && reloadGrantsAssessAdvantage(jeteur, cat)) campGain(get, jeteur, 1, 'contenu');
  const participants = participantsDuJet(step);
  const payeurs = [porteur.id, ...(regleActive('recharge-aidant-depense-son-action', cat) === true ? participants : participants.slice(0, 1))];
  return finirLaRecharge(get, set, porteur, arme, { cumul: total, indice, chargee: done }, payeurs, step.meta?.source);
}

/** L'étape de la dissipation du Sort `cible` par `lanceur` : tentée par le lanceur et les lanceurs du même Domaine qui ne
 *  lui sont pas hostiles (`soutenuPartners`) et ont encore leur Action, chacun sur sa Caractéristique d'incantation, un
 *  aidant adjacent au jeteur en combat ; qui assiste le jeteur (`assistantsLibres`) le soutient sans être lanceur, et le
 *  jet proposé le compte. LDB 46 l.158-162 ; VDM 02 l.182-184 ; LDB 12 l.187-200 ; ADE3 71 l.11 */
export function etapeDeDissipation(get: Get, lanceur: Combatant, cible: DispellableSpell): BuiltCascadeStep | undefined {
  const s = get();
  const cat = s.catalogue;
  const battle = s.battle;
  const partenaires = soutenuPartners(lanceur, acteursEnJeu(s), cat).filter((c) => !battle || aUneActionADonner(battle, c));
  const membres = [lanceur, ...partenaires];
  const voie = voieDuContreSort(cat);
  const etape = monoStep({
    id: idDansLaSequence(get, DISSIPATION_KIND), kind: DISSIPATION_KIND, label: dataLabel(cible.label), difficulty: 'intermediaire', contexte: 'dissipation',
    stake: stakeRef('flux', 'dissipation-test', { values: { ni: cible.ni } }, cat),
    groupe: {
      membres,
      sansAidantPropose: true,
      soutiens: (jeteur, sujet) => [...membres, ...assistantsLibres(s, jeteur, sujet).filter((c) => !membres.some((m) => m.id === c.id))],
      eligible: (aidant, jeteur, sujet) => (assiste(jeteur, aidant, sujet) || soutenuPartners(jeteur, [aidant], cat).length > 0) && (adjacentAuMeneur(s, jeteur, sujet, cat)?.(aidant) ?? true),
      tenter: tenteLeContreSort(cat),
    },
    test: voie,
    ligne: { surLeDR: (jeteur) => lignesDuTestDeMagie(jeteur, 'dissipation', 'toujours', { env: magieDuLieu(s) }, cat) },
    extendedDrTarget: cible.ni,
    meta: { lanceur: lanceur.id, sort: cible.spellId, lanceurDuSort: cible.casterId, libelle: cible.label, source: entiteDAction('dissipation-sort') },
    annulable: {},
  }, cat);
  const candidats = candidatsDeLEtape(etape);
  const jeteur = membres.find((c) => c.id === etape?.actorId);
  if (!etape || !candidats || !jeteur) return etape;
  const composer = (ids: readonly string[]) => composerLeJet(candidats, ids, (id) => porteurParId(s, id));
  const jet = composer([jeteur.id, ...aidesAdmises([jeteur.id], assistantsLibres(s, jeteur, voie(jeteur)).map((c) => c.id), composer)]);
  return 'refus' in jet ? etape : avecLaLigneDe(etape, jet);
}

/** Applique la dissipation jetée `step` : le cumul de l'équipe (`progresDeDissipation`) écrit sur chaque participant, le
 *  Sort dissipé au NI, et l'Action du lanceur et de chaque participant (`payerLesActions`). LDB 46 l.158-162 ;
 *  VDM 02 l.182-186 ; CRB 076 l.113 */
function appliquerLaDissipation(get: Get, set: SetFn, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const sort = { spellId: String(step.meta?.sort), spellCasterId: String(step.meta?.lanceurDuSort), ni: garanti(step.extendedDrTarget, step.id, 'NI du Sort dissipé') };
  const libelle = dataLabel(String(step.meta?.libelle));
  const participants = participantsDuJet(step).flatMap((id) => actorIn(get(), id) ?? []);
  const { total, done, echoue } = progresDeDissipation(sort, participants, { ...step.result, isDouble: isDoubleRoll(step.result.roll) }, cat);
  const lignes: Applique = [];
  for (const c of participants) c.dispel = echoue ? undefined : { spellId: sort.spellId, spellCasterId: sort.spellCasterId, total };
  if (done) {
    const tous = [...acteursEnJeu(get())];
    for (const c of tous) if (c.dispel?.spellId === sort.spellId && c.dispel.spellCasterId === sort.spellCasterId) c.dispel = undefined;
    const portes: Applique = [];
    const retraits = dissipateSpell(tous, sort.spellId, sort.spellCasterId, portes);
    lignes.push(...portes, { sorte: 'etendu', test: 'dissipation', objet: libelle, cumul: total, cible: sort.ni });
    for (const { porteur, echus } of retraits) lignes.push(...jouerLesFinsDEffet(get, set, porteur, echus, true));
    const { battle } = get();
    if (battle) {
      const dissipees = (battle.zones ?? []).filter((z) => isFromSpell(z, sort.spellId, sort.spellCasterId));
      if (dissipees.length) battle.zones = battle.zones!.filter((z) => !dissipees.includes(z));
      lignes.push(...dissipees.map((z) => entreeDeZone(z, 'dissipee')), ...purgeExpiredSummons(get, set, battle, battle.round));
    }
  } else if (echoue) lignes.push({ sorte: 'etendu', test: 'dissipation', objet: libelle, cumul: 0, cible: sort.ni, echoue: true });
  else lignes.push({ sorte: 'etendu', test: 'dissipation', objet: libelle, cumul: total, cible: sort.ni });
  set(touchActors(get()));
  return [...lignes, ...payerLesActions(get, set, [String(step.meta?.lanceur), ...participantsDuJet(step)], step.meta?.source)];
}

/** Le contexte du jet naturel de Focalisation de `spell` par `lanceur`, avant le dé : la mer, la magie du lieu, les lignes annoncées et leur
 *  somme (`castContextMods` sans cible, Vents Tourbillonnants révélés), les Vents tus que le seul jet compte, et les sources
 *  d'Avantage du lieu (`sourcesDeFocalisation`). Lu par
 *  l'étape (`etapeDeFocalisation`) et l'estimation de l'IA (`buildAiInput`). LDB 48 l.203, l.690 ; LDB 46 l.179-190 */
function jetNaturelDeFocalisation(
  s: Jeu, lanceur: Combatant, spell: SpellLike, cat: Catalogue,
): { sea: ReturnType<typeof seaMagicContext>; env: MagicEnvironment; mods: ModLine[]; extraMod: number; ventsTus: number; sources: LigneDeSource[] } {
  const ctx = castContextMods(s, lanceur, lanceur, spell, { skipWard: true, kind: 'focalisation' }, cat);
  const vents = ventsAnnonces(s.battle?.windsOfMagic, lanceur, spell, false);
  const env = magieDuLieu(s);
  return {
    sources: sourcesDeFocalisation(lanceur, spell, { environment: s.scene?.environment, dominantWinds: env.dominantWinds }, cat),
    sea: seaMagicContext(s), env, mods: vents ? [...ctx.mods, vents] : ctx.mods, extraMod: ctx.total + (vents?.value ?? 0),
    ventsTus: windsMagicModOf(s.battle?.windsOfMagic, lanceur, spell) - (vents?.value ?? 0),
  };
}

/** L'étape d'un Round de Test étendu de Focalisation de `spell` par `lanceur`, vers le NI du Sort sans sa réserve
 *  (`niSansFocalisation`) : sa valeur (`focalisationValue`), son contexte (`jetNaturelDeFocalisation`), et au DR les lignes de tout
 *  jet (`lignesDuTestDeMagie`), sous le Domaine où il le lance. Le lanceur jette, que seul
 *  soutient qui l'assiste (`assiste`) et a encore son Action. `undefined` quand
 *  la porte des jets la refuse (`monoStep`). Lue par `focaliserLeSort` après le verdict `refusDeFocalisation`, et par le tour
 *  de l'IA. Le Test d'un Rituel `rituel` vise son NI, ne s'annule pas, fait passer son Round (`TIME_COST.combatRound`) et
 *  rend la main à sa boucle. LDB 46 l.128-132, l.179-190 ; LDB 10 l.19 ; ADE3 71 l.11 ; CRB 024 l.58-63 ; VDM 02 l.129-141, l.777 */
export function etapeDeFocalisation(get: Get, lanceur: Combatant, spell: SpellData, rituel?: RituelEnCours): BuiltCascadeStep | undefined {
  const s = get();
  const cat = s.catalogue;
  const skill = garanti(focalisationTestee(lanceur, spell, cat), lanceur.id, 'Compétence Focalisation du lanceur');
  const { sea, env, mods, ventsTus, sources } = jetNaturelDeFocalisation(s, lanceur, spell, cat);
  const ni = niSansFocalisation(spell, lanceur, env, cat, rituel?.niMods);
  const ctx = { spell, sea, env };
  const contrecoups = castPenaltyLine(lanceur, 'focalisation', undefined, cat);
  return monoStep({
    id: idDansLaSequence(get, FOCALISATION_KIND), kind: FOCALISATION_KIND, label: dataLabel(spell.label), difficulty: 'intermediaire',
    test: { skill },
    groupe: {
      membres: [lanceur], impose: lanceur,
      valeurEtrangere: focalisationValue(lanceur, skill, cat) + ventsTus, dansLaValeur: () => (contrecoups ? [contrecoups] : []),
      soutiens: (jeteur, sujet) => assistantsLibres(s, jeteur, sujet),
    },
    ligne: { ...(sources.length ? { sources: () => sources } : {}), surLaCible: mods, surLeDR: () => lignesDuTestDeMagie(lanceur, 'focalisation', 'toujours', ctx, cat) },
    stake: stakeRef('flux', 'focalisation-test', { values: { ni } }, cat),
    domaine: domaineDuLancement(lanceur, spell, cat),
    extendedDrTarget: ni,
    meta: { sort: spell.id, source: entiteDAction('focalisation'), ...(rituel ? { apresSuite: [{ verbe: 'avancerHorloge', minutes: TIME_COST.combatRound }, { verbe: 'poursuivreLeRituel', rituel, etape: 'tour' }] } : {}) },
    ...(rituel ? {} : { annulable: {} }),
  }, cat);
}

/** Le Critique et la Maladresse du Round de Focalisation jeté `step`, dé choisi compris. LDB 46 l.136, l.140 ; LDB 17 l.68 */
function critiqueDeLaFocalisation(s: Jeu, step: CascadeStep & { result: CascadeRoll }, cat: Catalogue): Pick<FocusResult, 'isCritical' | 'isFumble'> {
  const caster = garanti(actorIn(s, step.actorId ?? ''), step.id, 'lanceur de la Focalisation');
  const spell = garanti(entreeDe('spells', String(step.meta?.sort), cat), String(step.meta?.sort), 'Sort focalisé');
  const { roll, success } = step.result;
  return critiqueEtMaladresseDeFocalisation({ roll, success, isDouble: isDoubleRoll(roll) }, auDomaineDuLancement(caster, spell, cat), seaMagicContext(s).atSea, cat);
}

/** Applique le Round de Focalisation jeté `step` : son DR (`drDuJetDeFocalisation`), cumulé à la réserve du lanceur
 *  (`progresDeFocalisation`), la malepierre et le composant consumés, celui-ci porté par la réserve,
 *  les tirages d'Imparfaite (`tiragesDImparfaite`), et l'Action du lanceur (`payerLesActions`). LDB 46 l.89, l.107-113, l.128-140, l.173 ; LDB 49 l.5 ; LDB 12 l.174 ;
 *  CRB 076 l.113 ; VDM 02 l.139, l.145-149, l.157-165 ; MDG 02 l.186 ; LDB 17 l.68 */
function appliquerLaFocalisation(get: Get, set: SetFn, step: CascadeStep & { result: CascadeRoll }): Applique {
  const cat = get().catalogue;
  const caster = garanti(actorIn(get(), step.actorId ?? ''), step.id, 'lanceur de la Focalisation');
  const spell = auDomaineDuLancement(caster, garanti(entreeDe('spells', String(step.meta?.sort), cat), String(step.meta?.sort), 'Sort focalisé'), cat);
  const ni = garanti(step.extendedDrTarget, step.id, 'NI du Sort focalisé');
  const atSea = seaMagicContext(get()).atSea;
  const { roll, success, sl } = step.result;
  const { dr, malepierreConsumed } = drDuJetDeFocalisation(caster, spell, { success, sl }, atSea, cat);
  const { isCritical, isFumble } = critiqueDeLaFocalisation(get(), step, cat);
  const res: FocusResult = { dr, success, isCritical, isFumble, roll, target: step.result.target, sl };
  const { total, echoue } = progresDeFocalisation(spell, res, caster, ni, cat);
  const avant = caster.focus;
  const lignes: EntreeDuJournal[] = [entreeDeFocalisation(caster, spell, res, cat)];
  const composant = (avant?.spell === spell.id && !!avant.composant) || useSpellComponent(caster, spell.id, lignes, cat, get()); // LDB 46 l.109-113
  const reserve = isCritical ? focusCriticalDR(caster, total, ni, cat) : total;
  // LDB 46 l.130, l.136
  caster.focus = echoue ? undefined : { spell: spell.id, dr: reserve, ...(composant ? { composant } : {}), ...(reserve >= ni ? { roundsLeft: roundsDeReserveAboutie(cat) } : {}) };
  const malepierreItem = malepierreConsumed ? malepierreItemOf(caster) : undefined;
  consumeMalepierre(caster, malepierreConsumed, cat);
  if (malepierreItem && !maitriseLaMalepierre(caster, get().catalogue)) runConsumable(get, set, caster, malepierreItem);
  const perte = isFumble ? perteDeFocalisation(cat) : undefined;
  let propre = isFumble && !perte ? tableDeMaladresseDeFocalisation(cat) : null;
  if (isCritical && focalisationCritiqueImparfaite(cat)) {
    const seaMajeure = domainSeaFocusCritMiscastMajeure(spell, atSea, cat);
    const par = sourceDeLaCapacite(caster, 'focusNoMiscastOnDouble', cat);
    if (par) propre = seaMajeure ? 'mineure' : null; // MDG 02 l.186
    else propre = seaMajeure ? 'majeure' : 'mineure';
    if (!propre && par) lignes.push(entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee', par }));
  }
  lignes.push({ sorte: 'etendu', test: 'focalisation', porteur: nomDe(caster), objet: dataLabel(spell.label), cumul: reserve, cible: ni });
  // LDB 46 l.140 ; VDM 02 l.149 ; CRB 070 l.63
  if (perte) lignes.push(...perdreDeLaFocalisation(get, set, caster, spell, perte.de, composant));
  const contrecoup = optionsDuContrecoup(spell, composant, cat);
  for (const severite of tiragesDImparfaite(
    { propre, roll, reussi: success, influence: castNearCorruption(get, caster), sorcellerie: contrecoup.sorceryCorruption && !perte, composant }, cat,
  )) {
    lignes.push(...applyMiscast(get, set, caster, severite, contrecoup));
  }
  const enCombat = get().battle;
  if (enCombat) set({ battle: { ...enCombat, reserveTenue: 'focalisation' } }); // VDM 02 l.139 ; CRB 070 l.59
  return [...lignes, ...payerLesActions(get, set, [caster.id, ...participantsDuJet(step)], step.meta?.source)];
}

// Le pilote ne survit pas à la fermeture de l’étape. Au rejeu, retrouver celui du porteur
// pour que le clic passe les mêmes contrôles et ouvre ses fenêtres au bon siège.
function reprendreLeClic(get: Get, acteurId: string, clic: () => void): void {
  chainStep(get, () => {
    const s = get();
    const acteur = inBattleId(s.battle, acteurId);
    if (!acteur) return;
    if (aiDriven(s, acteur)) jouerPourLIA(get, acteurId, clic);
    else withActingSeat(siegeDe(s, acteurId), clic);
  });
}

/** Applique le Test d'approche jeté `step` : `battle.fearGate`, et sur une réussite le geste retenu (`retenuParLaPeur`)
 *  rejoué par son clic, au siège du porteur, une fois l'étape close (`chainStep`). LDB 21 l.27 */
function appliquerLApproche(get: Get, set: SetFn, step: CascadeStep & { result: CascadeRoll }): void {
  const battle = garanti(get().battle, step.id, 'combat de l’Approche');
  const porteur = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'porteur de l’Approche');
  const ok = step.result.success;
  set({ battle: { ...battle, fearGate: ok ? 'passed' : 'failed' } });
  if (ok) {
    const { adversaire, intentionId, x, y, z } = step.meta ?? {};
    const opts = { confirm: true, ...(typeof intentionId === 'string' ? { intentionId } : {}) };
    reprendreLeClic(get, porteur.id, () => {
      // La cible du couple monté a déjà été choisie avant le Test de Peur.
      if (typeof adversaire === 'string') get().cliquerLeCombattant(adversaire, { ...opts, skipMountChoice: true });
      else get().cliquerLaCaseDuCombat({ x: Number(x), y: Number(y), ...(z != null ? { z: Number(z) } : {}) }, opts);
    });
  }
}

/** L'étape du Test de Course de `active` le long de `chemin`, au Test du cavalier quand il est monté (`testDuCavalier`).
 *  Lue par `ouvrirLaCourse`. LDB 15 l.41 ; LDB 14 l.179 */
export function etapeDeCourse(get: Get, active: Combatant, chemin: readonly Pt[]): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  const test = testDuCavalier(garanti(get().battle, active.id, 'combat de la Course'), active, testDeRegle('course', 'courir', cat), cat);
  return monoStep({
    id: idDansLaSequence(get, COURSE_KIND), kind: COURSE_KIND, label: tr('fenetre.course'), actor: active,
    ligne: { test }, difficulty: test.difficulty,
    stake: stakeRef('flux', 'course-test', undefined, cat),
    meta: { source: entiteDAction('course'), chemin: chemin.map((p) => tileKey(p.x, p.y, p.z ?? 0)) },
    annulable: {},
  }, cat);
}

/** Applique le Test de Course jeté `step` : le couple court `meta.chemin` jusqu'à son dernier point dans le budget du Tour
 *  de Course (`budgetDuTourDeCourse`, au DR du jet), et l'Action est prise, celle de sa monture et la sienne, sauf s'il la
 *  dirige librement (`courtSansAction`) ; gratuite (`courseGratuite`), elle n'en prend pas au coureur et verse sa distance
 *  dans la réserve (`reserveDeCourse`). Le Test jeté ferme l'annulation du déplacement.
 *  LDB 15 l.41 ; AA 09 l.27-30 ; LDB 15 l.18-31 ; LDB 21 l.27 ; CRB 035 l.37 ; CRB 036 l.239 */
function appliquerLaCourse(get: Get, set: SetFn, step: CascadeStep & { result: CascadeRoll }): Applique {
  const battle = garanti(get().battle, step.id, 'combat de la Course');
  const scene = garanti(get().scene, step.id, 'scène de la Course');
  const c = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'porteur de la Course');
  const from = garanti(c.pos, step.id, 'case du porteur de la Course');
  const chemin = (Array.isArray(step.meta?.chemin) ? step.meta.chemin.filter((k): k is string => typeof k === 'string') : []).map(tileFromKey);
  const geom = mountOf(battle, c) ?? c;
  const cat = get().catalogue;
  const echelle = echelleDe(scene);
  const gratuite = courseGratuite(c, cat);
  const budget: Pick<BattleState, 'runBudget' | 'reserveDeMouvement'> = gratuite
    ? { reserveDeMouvement: reserveDeCourse(battle, c, step.result.sl, echelle, cat) }
    : { runBudget: budgetDuTourDeCourse(battle, c, step.result.sl, echelle, cat) };
  const range = movementRemaining({ ...battle, ...budget }, c, echelle, cat);
  const env = moveEnv(scene, battle, geom, cat);
  const arret = arretSurLeChemin(scene, chemin, moveReachFor(geom, scene, from, range, env, cat), range, env, cat);
  const stop = arret?.chemin[arret.chemin.length - 1];
  let cost = 0;
  let court = false;
  if (arret && stop && (stop.x !== from.x || stop.y !== from.y)) {
    const sub = arret.chemin;
    cost = arret.cout;
    menerLeCouple(get, set, c, sub, sub, 'course');
    const dest = chemin[chemin.length - 1];
    court = stop.x !== dest.x || stop.y !== dest.y;
  }
  const lignes = [entreeDeGeste({ id: c.id, nom: nomDe(c) }, { verbe: 'courir', cases: cost, ...echelleDuFait(scene), ...(court ? { court: true as const } : {}) })];
  const monture = mountOf(battle, c);
  if (monture) prendreLActionDeLaMonture(monture);
  const sansAction = gratuite || courtSansAction(battle, c, cat);
  if (sansAction) sealApproachMoves(get, set, c);
  const b = { ...(sansAction ? garanti(get().battle, step.id, 'combat de la Course') : markActed(get, set)), ...budget };
  set({ battle: { ...b, ...depenserLeMouvement(b, c, cost, cat), moveSnapshot: null, action: null, reachable: new Map(), preview: null } });
  journaliser(get, set, lignes, 'deplacement', { actorId: c.id, entite: entiteDAction('course') });
  if (cost) courirDansLeNoir(get, set, c);
  if (cost) risquerLeLieu(get, set, c, { actes: ['course'], taille: effectiveSize(c.size) });
  return lignes;
}

/** L'étape du Test de Force Mentale d'entrée en Frénésie de `porteur`, à la Difficulté de `frenesie-difficulte`. Lue par
 *  `entrerEnFrenesie` et le critère de l'IA. LDB 21 l.31 */
export function etapeDeFrenesie(get: Get, porteur: Combatant): BuiltCascadeStep | undefined {
  const cat = get().catalogue;
  return monoStep({
    id: idDansLaSequence(get, FRENESIE_KIND), kind: FRENESIE_KIND, label: tr('fenetre.frenesie'), actor: porteur,
    ligne: { test: { characteristic: 'force-mentale', contexte: 'frenesie', psych: PSY.frenesie } }, difficulty: difficulteDEntreeEnFrenesie(cat),
    stake: stakeRef('flux', 'frenesie-test', undefined, cat),
    meta: { source: entiteDAction('frenesie') },
    annulable: {},
  }, cat);
}

/** Applique le Test d'entrée en Frénésie jeté `step` : la Frénésie posée sur une réussite, et l'Action du porteur
 *  (`payerLesActions`). LDB 21 l.31 */
function appliquerLaFrenesie(get: Get, set: SetFn, step: CascadeStep & { result: CascadeRoll }): Applique {
  const battle = garanti(get().battle, step.id, 'combat de la Frénésie');
  const porteur = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'porteur de la Frénésie');
  const geste = step.meta?.source;
  const pose = step.result.success ? poserLaFrenesie(get, porteur, geste) : [];
  set(touchActors(get()));
  return [...pose, ...payerLesActions(get, set, [porteur.id, ...participantsDuJet(step)], geste)];
}

/** Pose la Frénésie sur `porteur`, au nom du `geste`. LDB 21 l.31 */
function poserLaFrenesie(get: Get, porteur: Combatant, geste: EffectSource | undefined): Applique {
  return applyOps(porteur, [opPsy.pose(PSY.frenesie)], { idNeuf: get().forgerUnId, auteurId: null, catalogue: get().catalogue, source: geste });
}

/** L'entrée en Frénésie sans Test de `porteur`, qui la maîtrise (`frenesieMaitrisee`) : la Frénésie posée, sans Action ni
 *  Test. CRB 021 l.59 ; CRB 034 l.39 */
export function entrerEnFrenesieSansTest(get: Get, set: SetFn, porteur: Combatant): void {
  const pose = poserLaFrenesie(get, porteur, entiteDAction('frenesie'));
  set(touchActors(get()));
  journaliser(get, set, pose, 'frenesie', { actorId: porteur.id, entite: entiteDAction('frenesie') });
}

/** Un Test de Psychologie de combat DÛ (cumul `prevDR` = 0 sauf Peur étendue), allégé par Sans Peur
 *  (`sansPeurFace`) face à une source neuve ; `groupes`, ceux de sa source. */
type PsychDue = { kind: string; sourceId: string; cause?: Id<'action'>; groupes: readonly string[]; sourceName: PlayerText; indice: number; prevDR: number; cible?: CiblePsy; sansPeur: boolean };

/** Une source de Peur ou de Terreur en vue, neuve pour le porteur (`sourceDejaAffrontee` faux). */
type SourceNeuve = { source: SourceEnVue; id: string; label: PlayerText; kind: string; indice: number };

/** Plus grand Avantage des Engagés de `c`, que lit Belliqueux. LDB 85 l.51 ; LDB 13 l.169-171 */
function avantageDesEngages(battle: BattleState, c: Combatant): number | undefined {
  const adv = engagesDe(c, battle.combatants).map((e) => elanDe(e));
  return adv.length ? Math.max(...adv) : undefined;
}

/** `c` ignore-t-il la Peur que le combattant `source` lui cause : immunisé à la Psychologie (`isPsychImmune`, Belliqueux
 *  compris), ou à la Peur de cette source (`psychImmuneToFrom`) ? LDB 85 l.179 ; LDB 21 l.33, l.41, l.75 */
function immuniseALaPeurDe(battle: BattleState, c: Combatant, source: Combatant, cat: Catalogue): boolean {
  return isPsychImmune(c, avantageDesEngages(battle, c), cat) || psychImmuneToFrom(c, sourceCombattant(source), PSY.peur, cat);
}

/** Les Peurs auxquelles `c` est sujet, hors celles d'un combattant dont il ignore la Peur (`psychImmuneToFrom`). LDB 21 l.25, l.41 ;
 *  VDM 11 l.386 */
function peursDe(battle: BattleState, c: Combatant, cat: Catalogue): PsychAffliction[] {
  return (c.psychState ?? []).filter((p) => {
    const source = p.sourceId === undefined ? undefined : battle.combatants.find((x) => x.id === p.sourceId);
    return sousPeur(p) && !(source && psychImmuneToFrom(c, sourceCombattant(source), PSY.peur, cat));
  });
}

/** Ce qu'une passe de Psychologie de combat lit de `c` : ses sources en vue (combattants en Ligne de Vue,
 *  étiquette de la scène) et ses sources neuves ; `null` s'il est immunisé (Belliqueux compris). Pur de lecture. */
function lecturePsy(get: Get, c: Combatant): { battle: BattleState; sources: SourceEnVue[]; neuves: SourceNeuve[] } | null {
  const battle = get().battle;
  const scene = get().scene;
  if (!battle || !scene || !c.pos || tempsSuspendu(c) || isPsychImmune(c, avantageDesEngages(battle, c), get().catalogue)) return null;
  const { campaignNarratif, catalogue: cat } = get();
  const sources = sourcesPsyEnVue(battle, scene, c, (v) => !isOutOfAction(v, cat), objetDuNarratif(campaignNarratif, cat), cat); // LDB 85 l.264-266
  const neuves = sources.flatMap((source): SourceNeuve[] => {
    const src = fearSourceFor(c, source, riderFearSize(battle, c)); // AA 13 l.25
    const id = idDeSource(source);
    if (!src || sourceDejaAffrontee(c, id) || (allieConnu(c, source) && entreeDe('psychologies', src.kind, cat)?.saufAllies)) return [];
    return [{ source, id, label: libelleDeSource(source), ...src }];
  });
  return { battle, sources, neuves };
}

/** La source est un combattant du camp de `c`. CRB 041 l.23, l.43 ; lecture A32 de #6165 */
const allieConnu = (c: Combatant, s: SourceEnVue): boolean => s.genre === 'combattant' && campOf(s.c) === campOf(c);

/** Deux Tests dus d'un même Test : non ciblés, de même type, et de même source, ou de toute source sous
 *  `testUniqueAuPlusHaut`. LDB 21 l.25 ; CRB 041 l.23, l.43 ; M2 de #6901 */
function memeTest(a: Pick<PsychDue, 'kind' | 'sourceId' | 'cible'>, b: Pick<PsychDue, 'kind' | 'sourceId' | 'cible'>, cat: Catalogue): boolean {
  return !a.cible && !b.cible && a.kind === b.kind && (a.sourceId === b.sourceId || !!entreeDe('psychologies', a.kind, cat)?.testUniqueAuPlusHaut);
}

/** Les Tests dus d'un même Test (`memeTest`) réduits au seul de plus haut Indice, au cumul le plus avancé et face aux
 *  Groupes de toutes leurs sources ; les autres passent. LDB 21 l.25 ; CRB 041 l.23, l.43 */
function unTestAuPlusHaut(dues: PsychDue[], cat: Catalogue): PsychDue[] {
  return dues.flatMap((d) => {
    const memes = dues.filter((x) => memeTest(d, x, cat));
    const retenu = memes.reduce((a, b) => (b.indice > a.indice ? b : a));
    return retenu === d ? [{ ...d, prevDR: Math.max(...memes.map((x) => x.prevDR)), groupes: [...new Set(memes.flatMap((x) => x.groupes))] }] : [];
  });
}

/** Les autres entrées que vaut le Test `cp` de `c` (`memeTest`) : posées ou neuves, d'Indice égal ou inférieur, chacune
 *  avec sa cause. LDB 21 l.25 ; CRB 041 l.23, l.43 */
function autresSourcesDuTestUnique(get: Get, c: Combatant, cp: CombatPsychDecl): { sourceId: string; cause: Id<'action'> | undefined; sourceName: PlayerText; indice: number }[] {
  const cat = get().catalogue;
  if (cp.cible) return [];
  const l = lecturePsy(get, c);
  if (!l) return [];
  const posees = cp.kind === PSY.peur
    ? peursDe(l.battle, c, cat).flatMap((p) => {
      const indice = indiceDePeur(p);
      return indice !== undefined ? [{ sourceId: p.sourceId!, cause: p.cause, sourceName: nomDeLaSource(l, p.sourceId!, cat), indice }] : [];
    })
    : [];
  const neuves = l.neuves.filter((n) => n.kind === cp.kind).map((n) => ({ sourceId: n.id, cause: undefined, sourceName: n.label, indice: n.indice }));
  return [...posees, ...neuves].filter((x) => memeTest({ kind: cp.kind, sourceId: x.sourceId }, cp, cat) && (x.sourceId !== cp.sourceId || x.cause !== cp.cause) && x.indice <= cp.indice);
}

function dueDeSource(c: Combatant, n: SourceNeuve, cat: Catalogue): PsychDue {
  return { kind: n.kind, sourceId: n.id, groupes: groupesDeSource(n.source, cat), sourceName: n.label, indice: n.indice, prevDR: 0, sansPeur: sansPeurFace(c, n.kind, n.source) }; // LDB 10 l.1051
}

/** Le nom de la source `id` d'une Peur portée : parmi les sources de la passe, sinon au roster (combattant hors de
 *  vue, `nomDe`). */
function nomDeLaSource(l: { battle: BattleState; sources: readonly SourceEnVue[] }, id: string, cat: Catalogue): PlayerText {
  const s = l.sources.find((v) => idDeSource(v) === id);
  if (s) return libelleDeSource(s);
  return sourcePsyAuCombat(l.battle, id, cat).nom;
}

/** Les Groupes perçus des sources `ids` d'un même Test : chacune parmi les sources de la passe, sinon au roster (combattant
 *  hors de vue). GMB 23 l.23 */
function groupesDesSources(l: { battle: BattleState; sources: readonly SourceEnVue[] }, ids: readonly string[], cat: Catalogue): readonly string[] {
  return [...new Set(ids.flatMap((id) => {
    const horsDeVue = inBattleId(l.battle, id);
    const s = l.sources.find((v) => idDeSource(v) === id) ?? (horsDeVue && sourceCombattant(horsDeVue));
    return s ? groupesDeSource(s, cat) : [];
  }))];
}

/** Re-tests des afflictions ciblées actives de `c` dus au `moment` du Round `round`, tant qu'un membre de
 *  leur Cible est en vue. LDB 21 l.19, l.39, l.48 */
function retestsCibles(c: Combatant, sources: readonly SourceEnVue[], round: number, moment: 'roundStart' | 'roundEnd', cat: Catalogue): PsychDue[] {
  return afflictionsDe(c, cat).flatMap((p): PsychDue[] => {
    const cible = p.cible;
    if (!p.active || !cible || !estCibleType(p.type, cat) || p.lastTestRound === round) return [];
    if ((entreeDe('psychologies', p.type, cat)?.retestAt ?? 'roundStart') !== moment) return [];
    const membre = sources.find((v) => vise(cible, v, 'percu', c, cat));
    if (!membre) return [];
    return [{ kind: p.type, sourceId: p.sourceId ?? '', groupes: groupesDesVises(cible, sources, c, cat), sourceName: libelleDeSource(membre), indice: 0, prevDR: 0, cible, sansPeur: false }];
  });
}

/** Tests de Psychologie dus à `c` au DÉBUT du Round `round`. Terreur : LDB 21 l.54-56 ; Peur neuve face à
 *  Sans Peur : LDB 10 l.1051, #3045 ; re-test : LDB 21 l.48 ; premier Test d'un Trait ciblé : LDB 21 l.9.
 *  Pur de lecture. */
export function collectRoundStartPsych(get: Get, c: Combatant, round: number): PsychDue[] {
  const l = lecturePsy(get, c);
  if (!l) return [];
  return [
    ...unTestAuPlusHaut(l.neuves.filter((n) => n.kind === PSY.terreur || sansPeurVs(c, n.source)).map((n) => dueDeSource(c, n, get().catalogue)), get().catalogue),
    ...retestsCibles(c, l.sources, round, 'roundStart', get().catalogue),
    ...targetedTriggers(c, l.sources).map((tt): PsychDue => ({ kind: tt.type, sourceId: tt.sourceId, groupes: groupesDesVises(tt.cible, l.sources, c, get().catalogue), sourceName: nomDeLaSource(l, tt.sourceId, get().catalogue), indice: 0, prevDR: 0, cible: tt.cible, sansPeur: false })),
  ];
}

/** Tests de Psychologie dus à `c` à la FIN du Round `round` : Test étendu de chaque Peur non surmontée pas
 *  encore testée ce Round (LDB 21 l.25), source apparue en cours de Round comprise (#3045) ; re-tests
 *  LDB 21 l.19, l.39. Pur de lecture. */
export function collectRoundEndPsych(get: Get, c: Combatant, round: number): PsychDue[] {
  const l = lecturePsy(get, c);
  if (!l) return [];
  return [
    ...unTestAuPlusHaut([
      ...l.neuves.filter((n) => n.kind === PSY.peur).map((n) => dueDeSource(c, n, get().catalogue)),
      ...peursDe(l.battle, c, get().catalogue).flatMap((p): PsychDue[] => {
        const indice = indiceDePeur(p);
        return indice !== undefined && p.lastTestRound !== round ? [{
          kind: PSY.peur, sourceId: p.sourceId!, ...(p.cause !== undefined ? { cause: p.cause } : {}), groupes: groupesDesSources(l, [p.sourceId!], get().catalogue), sourceName: nomDeLaSource(l, p.sourceId!, get().catalogue), indice, prevDR: p.calmeDR ?? 0, sansPeur: false,
        }] : [];
      }),
    ], get().catalogue),
    ...retestsCibles(c, l.sources, round, 'roundEnd', get().catalogue),
  ];
}

/** Pose sans Test les Peurs neuves de `c` (Sans Peur excepté, testé par `collectRoundStartPsych`), chacune nommant
 *  sa source, et rend ce que leurs poses ont fait. LDB 21 l.25 ; #3045 */
function enregistrerLesPeursNeuves(get: Get, c: Combatant): EntreeDuJournal[] {
  const neuves = (lecturePsy(get, c)?.neuves ?? []).filter((n) => n.kind === PSY.peur && !sansPeurVs(c, n.source));
  if (!neuves.length) return [];
  return [
    ...neuves.flatMap((n) => applyOps(c, [opPsy.pose(PSY.peur, { indice: n.indice, sourceId: n.id, calmeDR: 0 })], { idNeuf: get().forgerUnId, auteurId: null, source: { kind: 'psychologie', id: PSY.peur }, label: n.label, catalogue: get().catalogue })),
    ...psychologiesEclipsees(c, get().catalogue),
  ];
}

/** Verse les lignes de Psychologie `psy` (`psychology.json`) de `c` au journal de combat, à défaut de combat au journal. */
function journaliserPsy(get: Get, set: SetFn, c: Combatant, psy: string, lines: EntreeDuJournal[]): void {
  if (!lines.length) return;
  const b = touchActors(get()).battle;
  if (!b) { get().ecrireAuJournal(lines); return; }
  set({ battle: { ...b, log: prolonger(get(), b.log, evLines(lines, 'peur', c.id, undefined, { kind: 'psychologie', id: psy })) } });
}

/** DÉCLARATION COMMUNE d'une bande de Psychologie de combat — telle qu'elle vit sur l'ÉTAPE. */
type CombatPsychDecl = NonNullable<CascadeStep['psychologieDeCombat']>;

/** Ce qui DIVERGE d'un héros à l'autre DANS une bande (charge utile de RANGÉE, socle L0) : le DR déjà
 *  cumulé du Test étendu et l'allègement « Sans Peur ». */
interface CombatPsychRowMeta { prevDR: number; sansPeur: boolean }

/** Charge utile d'une RANGÉE, avec ses défauts neutres (aucun cumul, aucun allègement). */
function psychRowMeta(part: BatchParticipant): CombatPsychRowMeta {
  return { prevDR: part.extendedDrDone ?? 0, sansPeur: !!part.meta?.sansPeur };
}

/** Un Test de Psychologie de combat DÛ par un héros, avant regroupement : la déclaration de règle qui
 *  l'appelle (clé de bande), sa RANGÉE, et la présentation qui en découle (commune à toute la bande). */
interface CombatPsychDue { decl: CombatPsychDecl; row: BatchParticipant; icon: IconId; label: PlayerText }

/** Le Test de Psychologie de combat `t` dû à `c` au Round `round`, sous forme de RANGÉE + déclaration de
 *  règle. */
function psychDueFor(get: Get, c: Combatant, t: PsychDue, round: number): CombatPsychDue {
  const isCible = estCibleType(t.kind, get().catalogue);
  const cl = isCible ? cibleLabel(t.kind) : null;
  const { sansPeur } = t;
  const { skill, difficulty } = psychTest(t.kind, sansPeur);
  const skillLabel = refLabel('skills', skill, undefined, get().catalogue);
  // LDB 21 l.25 ; LDB 12 l.174
  const extended = psychResolution(t.kind).mode === 'etendu';
  const ligne = { actor: c, test: { skill, contexte: 'psych' as const, psych: t.kind, psychGroups: t.groupes }, combat: { kind: 'test' as const }, difficulty }; // LDB 21 l.9
  return {
    decl: { kind: t.kind, sourceId: t.sourceId, ...(t.cause !== undefined ? { cause: t.cause } : {}), sourceName: t.sourceName, indice: t.indice, cible: t.cible, round },
    row: {
      id: c.id, interactive: true, result: null,
      // Le Test allégé se lit SUR LA RANGÉE qui en profite (sa Difficulté, son libellé de ligne) : deux
      // héros face à la MÊME source ne partagent pas forcément le Talent.
      label: sansPeur ? stepSansPeur(skillLabel) : skillLabel,
      teste: { skill: structuredClone(skill) }, difficulty, // #2097
      // Ligne montée par le monteur CANONIQUE (#1153), canal `combat` NON-attaque : base nue, pénalité d'États nommée et
      // comptée une fois dans la cible (LDB 16 l.13), bonus des Tests de Psychologie (LDB 09 l.126). La valeur du Chef de
      // guerre qui a commandé `c` y est fondue. CRB 021 l.720
      ...rollStep({ ...ligne, ...valeurDuChefDeGuerre(get().scene, get().battle?.combatants ?? [], ligne, t.kind, get().catalogue) }, get().catalogue),
      ...(extended ? { extendedDrTarget: t.indice, extendedDrDone: t.prevDR } : {}),
      ...(sansPeur ? { meta: { sansPeur: true } } : {}),
    },
    icon: cl?.icon ?? (t.kind === PSY.terreur ? 'creature/hurlement' : 'drapeau/peur'),
    label: cl ? libelleDePsy(t.kind, t.cible, nomDIndividu(get()), get().catalogue) : stepPsych(t.kind, t.indice),
  };
}

/**
 * BANDES de Psychologie de combat (#1117 L2) — la CLÉ d'une bande EST l'entrée de règle mise en jeu :
 * type psy + source + cible + Indice font UNE fenêtre, dont la DÉCLARATION vit sur l'ÉTAPE et dont les
 * héros appelés sont les RANGÉES (jets INDÉPENDANTS, `aggregate:'none'`). L'ordre des bandes est celui
 * de leur première rencontre en parcourant les combattants.
 *
 * DÉCLARATION au socle (`makeBandFactory`, #1262 V2) : Map keyée, dédoublement de clé, place réservée
 * et mint. La POSSESSION est celle du socle (`bandStep`) : plusieurs porteurs → `groupOwner`, un seul
 * → SON `actorId`. Les rangées sont déjà montées (`psychDueFor`) et leurs porteurs déjà SURFACÉS par
 * les collecteurs — c'est la seule chose que la bande ajoute.
 */
const combatPsychBands = (cat: Catalogue) => makeBandFactory<CombatPsychDue>({
  cle: ({ decl: d }) => `${d.sourceId}|${d.cause ?? ''}|${identiteDeCiblage(d.kind, d.cible)}|${d.indice}`,
  rangee: (due) => due.row,
  situation: ({ decl: d, icon, label }, { index }) => ({
    id: `psych-${d.kind}-${index}`, kind: 'psychologieDeCombat', icon, label,
    psychologieDeCombat: d,
    contexte: 'psych', // ADE II 09 l.33 ; LDB 21 l.9
    // L'enjeu descend à l'AFFLICTION affrontée : ses conséquences lui sont propres (`psychResolution`
    // lit `failCondition`/`failAmount`/`becomes` de SON entrée), donc son texte vit sur SON entrée.
    stake: combatStakeRef('combat-psychologie', { entryId: d.kind, values: { indice: d.indice } }, cat),
    // Les DEUX issues, dérivées des ops que l'applier appliquera (`psychBranchOps`) : la surface
    // les rend en chips codex-liées avant le jet, et le verdict est le MÊME bloc filtré (#1117).
    meta: { onSuccess: psychBranchFlow(d, true), onFail: psychBranchFlow(d, false) },
  }),
});

/** Une cascade de Round est-elle interdite (modale/cascade bloquante déjà ouverte) ? */
function roundCascadeBlocked(get: Get): boolean {
  const battle = get().battle;
  return !battle || !!battle.over || !!get().pendingCascade || !!get().pendingFateSave;
}

/** Une passe de Psychologie de combat du Round `round` : chaque Test dû à un combattant debout devient sa
 *  RANGÉE ; surfacée, elle rejoint les bandes rendues, sinon elle est jetée et résolue sur-le-champ, au même
 *  moment (`surfaceRow`, patron `deferInteractiveTest`). LDB 21 l.9, l.25 */
function passeDePsy(get: Get, set: SetFn, collect: (get: Get, c: Combatant, round: number) => PsychDue[], round: number): CombatPsychDue[] {
  const surfacees: CombatPsychDue[] = [];
  for (const c of get().battle!.combatants) {
    if (isOutOfAction(c, get().catalogue)) continue;
    for (const t of collect(get, c, round)) {
      const due = psychDueFor(get, c, t, round);
      const reussi = reussirLePremierTest(get, c, due.decl, round);
      if (reussi) { journaliserPsy(get, set, c, t.kind, reussi); continue; }
      const row = surfaceRow(get, c.id, due.row);
      if (row.interactive) surfacees.push({ ...due, row });
      else resoudreEnLigne(get, set, c, due.decl, row);
    }
  }
  return surfacees;
}

/** Résout sur-le-champ la rangée jetée d'un porteur qu'aucune fenêtre ne montre, par la résolution des bandes :
 *  la voie Talent de l'inversion (À sang-froid compris) s'y prend d'office, celle qu'une rangée pilotée
 *  offre au clic ; le journal, seule surface du jet, en reçoit la trace avant la conséquence. LDB 85 l.13 ; #3045 */
function resoudreEnLigne(get: Get, set: SetFn, c: Combatant, decl: CombatPsychDecl, row: BatchParticipant): void {
  const jet = garanti(row.result, c.id, 'rangée de Psychologie jetée');
  const inv = estJete(jet)
    ? inversionDeTalent(c, { skill: row.teste.skill, contexte: 'psych' }, jet.roll, cibleBrute(jet),
      (tr) => drDuJetDeCascade(row, hydrateTR({ ...cibleMesuree(jet), roll: tr.roll, sl: tr.sl, success: tr.success, base: row.base })))
    : null;
  const r = inv && estJete(jet) ? { ...jet, ...inv } : jet;
  if (inv?.success) marquerLeChefDeGuerre(get, set, c.id, row.teste);
  const trace = traceDeLaRangee(get, { ...row, result: r });
  journaliserPsy(get, set, c, decl.kind, [...(trace ? [trace] : []), ...recapDe(resolveCombatPsychRow(get, set, c, decl, psychRowMeta(row), r, false)).map((l) => l.entree)]);
}

/** Passe de Psychologie de DÉBUT de Round (LDB 21 l.9, l.25) : les Peurs neuves s'enregistrent, puis les
 *  Tests dus se jouent, une bande par entrée de règle pour les rangées surfacées. Appelée APRÈS
 *  `lancerLeRound` (acteur posé) ; la cascade suspend l'IA jusqu'à résolution. */
export function openRoundStartPsych(get: Get, set: SetFn): void {
  const battle = get().battle;
  if (!battle || battle.over) return;
  // « tant que vous défendez les êtres aimés » (LDB 21 l.75) : le Round est l'un des DEUX seuls
  // détenteurs du roster — il rafraîchit ici le verdict de présence porté par `active`, que les
  // résolutions d'attaque (sans roster) liront ensuite.
  if (refreshAllDefendedPsych(battle.combatants)) set(touchActors(get()));
  for (const c of battle.combatants) if (!isOutOfAction(c, get().catalogue)) journaliserPsy(get, set, c, PSY.peur, enregistrerLesPeursNeuves(get, c));
  const dues = passeDePsy(get, set, collectRoundStartPsych, battle.round);
  if (!dues.length || roundCascadeBlocked(get)) return; // Maladresse = étape de pendingCascade (déjà couverte)
  openSequence(get, set, { title: 'Sang-froid', icon: 'ressource/determination', purpose: 'combat', steps: combatPsychBands(get().catalogue)(dues) });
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
    // `deferInteractiveTest` ; le porteur hors d'action est sauté (`isOutOfAction`). LDB 16 l.68-78
    if (!surfaceOf(get, c.id) || isOutOfAction(c, get().catalogue)) continue;
    steps.push(...collectHeroRoundEndUpkeep(get, c));
  }
  // Psychologie du Round qui se CLÔT (le franchissement a déjà incrémenté `round`). LDB 21 l.19, l.25, l.39
  steps.push(...combatPsychBands(get().catalogue)(passeDePsy(get, set, collectRoundEndPsych, battle.round - 1)));
  // Séquence d'accueil : celle en vol, quel que soit son `purpose` (doctrine de `revealPurpose`), jamais parquée.
  if (steps.length) openSequence(get, set, { title: tr('step.finDeRound'), icon: 'temps/heure', purpose: revealPurpose('combat', false)(get()), steps, borne: 'roundBoundary' });
  // Une révélation d'entretien du franchissement a pu l'ouvrir seule : sa fermeture ouvre le Round (#2916).
  bornerLaSequenceOuverte(get, set, 'roundBoundary');
}

/**
 * Conséquence d'un Test de Calme de COMBAT POUR UNE RANGÉE : pose/met à jour le `psychState` du héros par la
 * branche réalisée (`appliquerLaBrancheDePsychologie`) et rend ce qu'elle a fait, et l'entrée `etendu` de la Peur qui
 * tient. La résolution kind-agnostique (`rollTest(Calme)`) est faite par `FLOWS.cascadeEnBande` ; ici on interprète le
 * résultat avec la déclaration COMMUNE de la bande (`cp`) et ce qui est PROPRE au héros (`rm` : DR déjà cumulé, Sans Peur).
 * LDB 21 l.25 ; CRB 076 l.113
 * SOURCE UNIQUE de la résolution par héros — l'applier de bande l'appelle pour CHACUNE de ses rangées.
 */
function resolveCombatPsychRow(get: Get, set: SetFn, hero: Combatant, cp: CombatPsychDecl, rm: CombatPsychRowMeta, r: JetPose | EchecSansJet, immune: boolean): Applique {
  const battle = get().battle;
  // LDB 17 l.59
  if (immune) return [];
  const res = psychResolution(cp.kind);
  // LDB 21 l.25 ; LDB 10 l.1051
  const pas = res.mode === 'terreur' || estCibleType(cp.kind, get().catalogue) ? undefined : pasDePeur(rm.prevDR, { ...r, isDouble: r.roll != null && isDoubleRoll(r.roll) }, cp.indice, rm.sansPeur);
  // CONSÉQUENCES de la branche réalisée, en ops dérivées de `psychology.json` — les MÊMES que la
  // surface annonce (`meta.onSuccess`/`onFail`). Le DR du jet est versé au contexte : la quantité
  // d'État de l'échec (`valuePerSL{onFailure}`) s'y résout. LDB 21 l.54-56
  const issue = { success: r.success, calmeDR: pas?.calmeDR, surmontee: pas?.surmontee, sansPeur: rm.sansPeur, round: cp.round };
  // CRB 041 l.23, l.43 ; M2 de #6901
  const autres = autresSourcesDuTestUnique(get, hero, cp);
  const duJet = issueDeTest(r, { requis: 0 }, get().catalogue);
  const applique = appliquerLaBrancheDePsychologie(get, hero, cp, issue, duJet, cp.sourceName);
  const valentPourLesAutres = autres.flatMap((a) => appliquerLaBrancheDePsychologie(get, hero, { ...cp, ...a }, { ...issue, autreSource: true }, duJet, a.sourceName));
  const phobie = res.mode === 'terreur' ? subirLaTerreur(get, set, hero, applique, inBattleId(battle, cp.sourceId)) : null;
  const progres: EntreeDuJournal[] = [];
  if (pas && !pas.surmontee) {
    const commun = { sorte: 'etendu', test: 'peur', porteur: nomDe(hero), objet: cp.sourceName, cumul: pas.calmeDR, cible: cp.indice } as const;
    progres.push(pas.echoue ? { ...commun, echoue: true } : commun);
  }
  // Immunités croisées (LDB 21) : Animosité/Préjugé cèdent dès qu'on tombe sous un effet psy dominant.
  return [...applique, ...valentPourLesAutres, ...progres, ...(phobie ? [phobie] : []), ...psychologiesEclipsees(hero, get().catalogue)];
}

// === TRACE DE DÉCISION IA (DEV uniquement) ==================================================
// Buffer en anneau des derniers tours pilotés par l'IA : action CHOISIE + classement des candidats
// (l'« intention », via `consumeAiRanking`). Rempli au SEUL site d'enregistrement de `runEnemyAI`
// (jamais pollué par les appels secondaires aiApproachPlan / peek de Frénésie). Lu par les devtools
// (`__wfrp.aiLog`). N'a de contenu que si le flag `AI_TRACE` (ai.ts) est ON — sinon `top` reste vide.
/** Une décision du tour : `redecision`, une re-décision du tour déjà ouvert (`redeciderLeTour`). */
export interface AiTurnRec { round: number; id: string; label: string; action: string; top: AiCandTrace[]; redecision?: true }
const AI_TURN_LOG: AiTurnRec[] = [];
export function aiTurnLog(): AiTurnRec[] { return AI_TURN_LOG; }
export function clearAiTurnLog() { AI_TURN_LOG.length = 0; }
/** Résumé COURT d'une action IA pour la trace (un coup d'œil = quoi/qui/où). */
function describeAiAction(a: EnemyAction): string {
  switch (a.kind) {
    case 'incantation': return `incantation ${a.spell}→${a.targetId}`;
    case 'incantationDeZone': return `incantationDeZone ${a.spell}@${a.center.x},${a.center.y}`;
    case 'focalisation': return `focalisation ${a.spell}`;
    case 'tir': return `tir ${a.targetId}${a.deuxArmes ? ' des deux armes' : ''}`;
    case 'melee': return `melee ${a.targetId}${a.deuxArmes ? ' des deux armes' : ''}`;
    case 'poussee': return `poussee→${a.targetId}@${a.to.x},${a.to.y}`;
    case 'deplacement': return `deplacement→${a.thenTargetId}@${a.to.x},${a.to.y}`;
    case 'franchir': return `franchir→${a.thenTargetId}@${a.vers.x},${a.vers.y}`;
    case 'saut': return `saut→${a.thenTargetId}@${a.arrivee.x},${a.arrivee.y}`;
    case 'ouvrirLaPorte': return `ouvrirLaPorte ${a.porte}→${a.thenTargetId}`;
    case 'rechargement': return 'rechargement';
    case 'liberation': return `liberation ${a.state}`;
    case 'depenseDeRessource': return `depenseDeRessource ${a.resource}→${a.id}`;
    case 'empoignade': return `empoignade ${a.resolution}→${a.targetId}`;
    case 'servirLePoste': return `servirLePoste ${a.hullId}/${a.posteUid}`;
    case 'manoeuvreSurSoi': return `manoeuvreSurSoi ${a.maneuverId}`;
    case 'gesteOffert': return `gesteOffert ${a.gesteId}${a.cibleId ? `→${a.cibleId}` : ''}`;
    case 'sortieDuCombat': return 'sortieDuCombat';
    case 'fin': return 'fin';
  }
}

/** `c` prend son set `loadoutId`, tenu de lui (`refusDePrendreLaPanoplie`) : ses armes re-dérivées et, en combat, le geste au
 *  journal, le plafond du Tour, puis `onDegaine` pour chaque arme qu'il ne tenait pas. LDB 13 l.106 ; ADE II 04 l.225 */
export function tenirLaPanoplie(get: Get, set: SetFn, c: Combatant, loadoutId: string): void {
  const cat = get().catalogue;
  const tenues = new Set(c.weapons.map((w) => w.uid));
  loadoutSetActive(c, loadoutId);
  recomputeLoadout(c, cat);
  set(touchActors(get()));
  const battle = get().battle;
  if (!battle) return;
  const lo = garanti(c.loadouts?.find((l) => l.id === loadoutId), loadoutId, 'set d’armes pris en main');
  const auJournal = (evs: CombatEvent[]): void => set((s: Jeu) => ({ battle: { ...s.battle!, log: prolonger(s, s.battle!.log, evs) } }));
  set({ battle: { ...battle, loadoutSwapped: true } });
  auJournal([evDuGeste('detail', { id: c.id, nom: nomDe(c) }, { verbe: 'degainer', armes: armesDuSet(c, lo, cat).map(objetTenu) }, { kind: 'action', id: 'panoplie' })]);
  for (const weapon of c.weapons.filter((w) => w.uid && !tenues.has(w.uid))) {
    emitCombatEvent('onDegaine', { get, set, battle: get().battle, self: c, sink: (entree) => auJournal([ev('detail', entree, c.id)]), triggerCtx: { weapon } });
  }
}

/** Set actif choisi par l'IA d'un porteur qui a un set de tir et un set de mêlée : la mêlée au contact, en Frénésie ou
 *  quand la porte du joueur refuse l'arme de tir pour une raison que recharger ne lève pas (`refusDeLArmeSansCible`), le
 *  tir sinon, sous le plafond du Tour (`refusSetDejaChange`). Le genre d'un set est celui de la première arme qu'il donne (`armesDuSet`). Sans dé. MyEdO/game#7417 */
function aiSelectLoadout(get: Get, set: SetFn, enemy: Combatant, battle: BattleState): void {
  const { scene, catalogue: cat } = get();
  const sets = enemy.loadouts ?? [];
  if (sets.length < 2 || !enemy.pos) return;
  const setKind = (lo: WeaponLoadout): Weapon['type'] | null => setCompatibleAvecSangle(enemy, lo, cat) ? armesDuSet(enemy, lo, cat)[0]?.type ?? null : null;
  const rangedSet = sets.find((l) => setKind(l) === 'distance');
  const meleeSet = sets.find((l) => setKind(l) === 'melee');
  if (!rangedSet || !meleeSet) return; // pas un hybride tir+mêlée → on ne touche pas au set choisi
  const foes = battle.combatants.filter((c) => campOf(c) !== campOf(enemy) && !isOutOfAction(c, cat) && c.pos);
  const engaged = foes.some((f) => auContact(scene, enemy, f, cat));
  const refus = refusDeLArmeSansCible(get, enemy, armesDuSet(enemy, rangedSet, cat)[0]);
  const want = engaged || isFrenzied(enemy) || (refus && refus.motif !== 'armeARecharger') ? meleeSet : rangedSet;
  if (enemy.activeLoadoutId === want.id || refusSetDejaChange(battle)) return;
  tenirLaPanoplie(get, set, enemy, want.id);
}

// ── IA DE COQUE (couche MER, navire-unité — MDG 13-14) ─────────────────────────────────────────────
/** Le virage admis (`viragesAdmis`, crans signés d'octant) qui rapproche le plus le cap `from` de `to` par le plus
 *  court, le plus franc à égalité. PUR. */
function shipTurnToward(admis: readonly number[], from: Dir8, to: Dir8): number {
  const d = (DIR8_ORDER.indexOf(to) - DIR8_ORDER.indexOf(from) + 8) % 8; // 0..7
  const signed = d <= 4 ? d : d - 8; // −3..4
  return admis.reduce((a, b) => (Math.abs(b - signed) < Math.abs(a - signed) || (Math.abs(b - signed) === Math.abs(a - signed) && Math.abs(b) > Math.abs(a)) ? b : a));
}

/** Portée NUMÉRIQUE (m) d'une pièce (une portée `{bf}` — arme perso résolue au BF — n'a pas cours pour une pièce de
 *  navire à portée fixe : traitée comme 0, hors du gate d'engagement naval). PUR. */
const posteRangeM = (p: ShipPoste): number => (typeof p.item.range === 'number' ? p.item.range : 0);

/** Portée maximale (m) des pièces CHARGÉES d'une coque, tous bords confondus. PUR. */
function shipMaxPosteRange(ship: Combatant): number {
  return Math.max(0, ...(ship.postes ?? []).filter((p) => p.loaded !== false).map(posteRangeM));
}

/** Clôt le tour d'une coque IA (readability : mêmes tenues que le tour ennemi). Ne progresse PAS si la bordée a
 *  conclu le combat (reddition/naufrage — `checkBattleOver` l'a déjà fermé). */
function endShipTurn(get: Get, set: SetFn, ship: Combatant, delay?: number): void {
  armerLaSuite(get, set, ship, { kind: 'poursuivre' }, delay ?? beatHold(get, 'enemyAdvance'));
}

/**
 * IA d'une COQUE à son tour (échelle MER) — décision RAW-sensée, headless (aucune modale) :
 *  1. si un bord ARMÉ porte sur une coque adverse ET qu'elle est à portée → BORDÉE (`tirerLaBordee` : Test
 *     d'équipage des Artilleurs résolu sans modale, mêmes fns pures que le joueur) ;
 *  2. sinon MANŒUVRE (`manoeuvrerParLeBarreur`, barreur = meilleur de l'équipage APTE) : virer pour amener le bord le plus
 *     armé en batterie quand la cible est déjà à portée, sinon fermer la distance cap sur elle (la coque avance
 *     TOUJOURS le long du cap, MDG 13) — l'approche se joue donc sur plusieurs Rounds. Sans barreur apte, le
 *     Test est un échec sans jet (LDB 09 l.30 ; MDG 13 l.68-75).
 * Les Tests d'équipage adverses sont auto-résolus par ces mêmes flux ; tout est journalisé (aucun jet silencieux).
 */
function runShipAI(get: Get, set: SetFn, ship: Combatant): void {
  const battle = get().battle!;
  const scene = get().scene!;
  const campAdverse = campOf(ship) === 'hostile' ? 'groupe' : 'hostile';
  const targets = battle.combatants.filter((c) => campOf(c) === campAdverse && isVehicle(c) && !isOutOfAction(c, get().catalogue) && c.pos);
  if (!ship.pos || !targets.length) return endShipTurn(get, set, ship);
  const shipPos = ship.pos;
  const target = targets.reduce((a, b) => (chebyshev(shipPos, b.pos!) < chebyshev(shipPos, a.pos!) ? b : a));
  const targetPos = target.pos!;
  const mpt = sceneMetresPerTile(scene);
  const heading = capEnCombat(get(), ship.id) ?? 'N';
  const bearing = facingToward(shipPos, targetPos);
  const distMetres = chebyshev(shipPos, targetPos) * mpt;
  // 1) Le bord qui porte (cap courant) est-il armé ET la cible à portée de ses pièces ? → FEU.
  const side = targetArc(heading, shipPos, targetPos);
  const bearingRange = Math.max(0, ...bearingPostes(ship, side).map(posteRangeM));
  if (bearingRange > 0 && distMetres <= bearingRange && get().tirerLaBordee(ship.id, target.id)) {
    return endShipTurn(get, set, ship, TEMPO.aimTelegraph);
  }
  if (estAmarree(battle, ship.id)) return endShipTurn(get, set, ship); // MSRC 14 l.161
  // 2) MANŒUVRE : aligner le bord le plus armé (si à portée) ou fermer la distance (hors portée).
  const primary = mostArmedSide(ship);
  const inRange = shipMaxPosteRange(ship) > 0 && distMetres <= shipMaxPosteRange(ship);
  const desired = inRange && primary ? headingToBear(primary, bearing) : bearing;
  manoeuvrerParLeBarreur(get, set, ship.id, shipTurnToward(viragesAdmis(scene, ship.id, get().catalogue), heading, desired));
  endShipTurn(get, set, ship);
}

/** `c` marche-t-il jusqu'au contact d'une de `cibles`, debout ou `aTerre` (`terrainsFermesA`) ? */
function rejointUneCible(scene: Scene, battle: BattleState, c: Combatant, cibles: readonly Combatant[], aTerre: boolean, cat: Catalogue): boolean {
  const marche = distancesDeMarcheVers(scene, [c.pos!], { ...moveEnv(scene, battle, c, cat), terrainsFermes: terrainsFermesA(c, cat, aTerre) }, cat);
  return cibles.some(({ pos }) => pos && DIR8_ORDER.some((d) => marche.vers(tileKey(pos.x + DIR8_DELTA[d].gx, pos.y + DIR8_DELTA[d].gy, pos.z ?? 0)) !== undefined));
}

/** La posture que l'IA prend au passage étroit : À Terre au bord de celui qui seul mène à une cible de `cibles`, debout
 *  dès qu'elle en est sortie, par les gestes du joueur (`seMettreATerre`, `seRelever`). LSS 38 l.15, l.25 */
function prendreSaPosture(get: Get, c: Combatant, cibles: readonly Combatant[]): void {
  const { scene, battle, catalogue: cat } = get();
  if (!scene || !battle || !c.pos || !canTakeAction(c, cat)) return;
  const aTerre = c.conditions.find((x) => x.id === COND.aTerre);
  if (aTerre) {
    if (regleDeLaPose(aTerre, cat)?.passage && !isConditionLocked(aTerre, c, cat) && (rejointUneCible(scene, battle, c, cibles, false, cat) || !rejointUneCible(scene, battle, c, cibles, true, cat))) jouerSousLePiloteIA(get, c, (a) => a.seRelever());
    return;
  }
  if (passageARamper(scene, c, cat) && !rejointUneCible(scene, battle, c, cibles, false, cat) && rejointUneCible(scene, battle, c, cibles, true, cat)) jouerSousLePiloteIA(get, c, (a) => a.seMettreATerre());
}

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
  if (isVehicle(enemy)) return estNavire(enemy, get().catalogue) ? runShipAI(get, set, enemy) : endShipTurn(get, set, enemy);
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
  // Combat monté (LDB 14 l.175-187) : un PNJ à pied, non Engagé, au Mouvement encore entier, adjacent à une monture
  // libre de son camp, l'enfourche par le geste du joueur (`monterEnSelle`), qui consomme son Mouvement. Le groupe
  // choisit sa monture hors combat (#4804).
  if (!enemy.mountId && get().battle!.movementUsed === 0 && !isEngaged(enemy, battle.combatants) && canTakeAction(enemy, get().catalogue) && !choisitSaMontureHorsCombat(get(), enemy)) {
    const freeMount = mountableNear(get(), battle, scene, enemy);
    if (freeMount) jouerSousLePiloteIA(get, enemy, (a) => a.monterEnSelle(freeMount.id));
  }
  prendreSaPosture(get, inBattleId(get().battle!, enemy.id) ?? enemy, heroes);
  const servie = enemy.mannedPoste && assiege(battle, enemy) ? posteDeLaBataille(enemy.mannedPoste.item.uid, battle.combatants) : undefined;
  if (servie?.poste.item.kind === 'melee' && servie.porteur.pos && machineSansEmploi(battle, scene, servie.porteur.pos, heroes, get().catalogue)) jouerSousLePiloteIA(get, enemy, (a) => a.quitterLePoste());
  const moi = inBattleId(get().battle!, enemy.id) ?? enemy;
  // Sélection de loadout (avant de bâtir l'entrée IA) : dégaine l'arme à distance hors de portée de mêlée,
  // l'arme de mêlée au contact — pour que `buildAiInput` voie le bon `weapons` (le tireur tire sa fronde).
  aiSelectLoadout(get, set, moi, get().battle!);
  deciderLeTour(get, set, moi);
}

/** Les décisions dont l'Action se remplace par l'entrée en Frénésie : la frappe et l'approche, hors fuite. Amendement du
 *  design jugé de #5042 (2026-11-27). */
const DECISIONS_REMPLACABLES_PAR_LA_FRENESIE: ReadonlySet<EnemyAction['kind']> = new Set(['melee', 'tir', 'deplacement']);

/** L'IA entre-t-elle en Frénésie à la place de l'Action décidée `b` (#5042, design jugé du 2026-11-27, amendé) ? La
 *  porte du joueur l'ouvre (offre `frenesie`), et P·S_A ≥ S_B (`frappeDeLaFrenesie`) : P, la réussite du Test de Force
 *  Mentale (`etapeDeFrenesie`), son Action prise. LDB 21 l.31-35 */
function entreraitEnFrenesie(get: Get, enemy: Combatant, input: EnemyTurnInput, b: EnemyAction): boolean {
  const s = get();
  const battle = s.battle!;
  if (!actionGate('frenesie', { active: enemy, battle, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime }).ok) return false;
  const frenetique: Combatant = { ...enemy, psychState: [...(enemy.psychState ?? []), { type: PSY.frenesie }] };
  const sA = frappeDeLaFrenesie(get, input, b, frenetique, true);
  const etape = etapeDeFrenesie(get, enemy);
  if (!etape?.teste || 'puissance' in etape.teste) return false;
  return sA != null && chancesDuJet(s, { ...jetDeLEtape(etape), teste: etape.teste }, cibleDe(etape)) * sA >= frappeDeLAction(s.scene, battle, input, b, get().catalogue);
}

/** S_A, les Blessures espérées de `frenetique`, entré en Frénésie à la place de l'Action décidée `b` (`frappeDuFrenetique`,
 *  son Action prise ou gardée), ou `null` : `b` n'est ni une frappe ni une approche hors fuite, ou la Frénésie n'a pas
 *  de cible (`cibleImposee`). Critère partagé de l'entrée par Test et de la Rage (#5042). LDB 21 l.33 ; LDB 15 l.35 */
function frappeDeLaFrenesie(get: Get, input: EnemyTurnInput, b: EnemyAction, frenetique: Combatant, actionPrise: boolean): number | null {
  if (!DECISIONS_REMPLACABLES_PAR_LA_FRENESIE.has(b.kind) || (b.kind === 'deplacement' && b.fuite)) return null;
  const cible = cibleImposee(get(), frenetique, get().catalogue);
  return cible ? frappeDuFrenetique(get, frenetique, cible, input, actionPrise) : null;
}

/** L'allié que `enemy` encourage : sous `commandementDuLDB`, de son Action, quand la décision `b` ne la prend pas (rien à
 *  faire, ou un Mouvement sans frappe, `frappeDeLAction`), le plus proche à portée de voix qui a une Peur à surmonter, sans
 *  le bonus d'un encouragement (LDB 09 l.126 ; maison de l'action) ; sinon, avant son Action, le plus proche Brisé
 *  (`alliesAEncourager`, CRB 037 l.27 ; A51 de #6165). */
function encouragementVoulu(get: Get, enemy: Combatant, input: EnemyTurnInput, b: EnemyAction): Combatant | undefined {
  const { battle, scene, catalogue: cat } = get();
  if (!battle) return undefined;
  if (!regleDElanJoue('commandementDuLDB', cat)) return alliesAEncourager(scene, enemy, battle.combatants, COND.brise, cat)[0];
  const depuis = enemy.pos;
  if (!depuis || battle.acted || !canTakeAction(enemy, cat) || stacks(enemy, COND.brise, cat)) return undefined;
  const sousLaPeur = alliesAPorteeDeVoix(scene, enemy, battle.combatants)
    .filter((c) => c.pos && (c.psychState ?? []).some(sousPeur) && !effetsAgissants(c).some((e) => e.testModContexte === 'psych'));
  if (!sousLaPeur.length) return undefined;
  if (b.kind !== 'fin' && (b.kind !== 'deplacement' || frappeDeLAction(scene, battle, input, b, cat) > 0)) return undefined;
  return sousLaPeur.sort((a, b) => distanceEntre(echelleDe(scene), depuis, a.pos!) - distanceEntre(echelleDe(scene), depuis, b.pos!))[0];
}

/** La manœuvre sur soi GRATUITE que l'IA joue avant l'Action décidée `b`, ou `undefined` (#5042, design jugé du
 *  2026-11-28) : parmi celles que la barre lui offre, une fois par tour chacune, celle dont la frappe espérée est la
 *  meilleure, son prix payé (`avantageDebite`) et ses ops subies par un clone, chaque issue à sa chance
 *  (`issuesDeLaManoeuvre`). Le clone qu'elle met en Frénésie suit le critère de l'entrée par Test, son Action gardée
 *  (`frappeDeLaFrenesie`) ; un autre doit gagner sur la frappe de `b` (`frappeDeLAction`), ou l'égaler et valoir plus que
 *  son prix (`valeurDeLaManoeuvre`). LDB 85 l.282 ; #7491 */
function manoeuvreGratuiteVoulue(get: Get, enemy: Combatant, input: EnemyTurnInput, b: EnemyAction): string | undefined {
  const s = get();
  const battle = s.battle!;
  const cat = s.catalogue;
  const offertes = selfManeuversOf(traitsPortes(enemy, cat), cat)
    .filter((def) => def.activation === 'free' && input.manoeuvresSurSoiOffertes.includes(def.id) && gratuitesRestantes(enemy, { def }) > 0);
  if (!offertes.length) return undefined;
  const sB = frappeDeLAction(s.scene, battle, input, b, cat);
  const elan = spendableAdvantage(battle, enemy);
  const refEnemy = input.heroes[0] ?? null;
  const sansMouvement: BattleState = { ...battle, ...mouvementDonne(s.scene, battle, enemy, s.catalogue) };
  let meilleure: { id: string; frappe: number; valeur: number } | undefined;
  for (const def of offertes) {
    const reste = elan - garanti(avantageDebite(battle, enemy, def), def.id, 'prix de la manœuvre offerte');
    let frappe: number | null = 0;
    let frenetique = false;
    for (const { poids, ops } of issuesDeLaManoeuvre(def, enemy, enemy, reste, cat, battle.combatants)) {
      const clone = cloneSousLesOps(enemy, ops.map((o) => o.op), { kind: 'manoeuvre', id: def.id }, cat);
      poserLElan(clone, reste);
      const entre = isFrenzied(clone) && !isFrenzied(enemy);
      frenetique ||= entre;
      const restant: EnemyTurnInput = def.mouvement ? { ...input, movement: 0 } : input;
      const apres: EnemyTurnInput = { ...restant, enemy: clone, memoDeLaDecision: nouveauMemoDeLaDecision() };
      const sienne: number | null = entre ? frappeDeLaFrenesie(get, restant, b, clone, false) : frappeDeLAction(s.scene, def.mouvement ? sansMouvement : battle, apres, chooseEnemyAction(apres), cat);
      frappe = frappe == null || sienne == null ? null : frappe + poids * sienne;
    }
    if (frappe == null || frappe < sB) continue;
    const valeur = valeurDeLaManoeuvre(def, enemy, [enemy], { elan, refEnemy, horizon: HORIZON_DE_BENEFICE, catalogue: cat, combatants: battle.combatants });
    if (frappe === sB && !frenetique && valeur <= 0) continue;
    if (!meilleure || frappe > meilleure.frappe || (frappe === meilleure.frappe && valeur > meilleure.valeur)) meilleure = { id: def.id, frappe, valeur };
  }
  return meilleure?.id;
}

/** Un consommable que la barre offre à son porteur : l'objet, et l'usage qu'il en vise. */
type OffreDeConsommable = { itemUid: string; usage?: UsageVise };

/** Le consommable que l'IA emploie avant son Action, ou `undefined` : parmi ceux que la barre offre ouverts à `enemy`
 *  (`offresDeLActif`), celui qui vaut le plus, au-dessus de 0 (`valeurDuConsommable`). LDB 13 l.106 ; #7545 */
export function consommableVoulu(get: Get, enemy: Combatant, input: EnemyTurnInput): OffreDeConsommable | undefined {
  const s = get();
  const resoudre = objetDuNarratif(s.campaignNarratif, s.catalogue);
  if (!enemy.items?.some((i) => isConsumable(i, resoudre, s.catalogue))) return undefined;
  let meilleur: { offre: OffreDeConsommable; valeur: number } | undefined;
  for (const o of offresDeLActif({ active: enemy, battle: s.battle!, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s })) {
    const { itemUid, usage } = o.args;
    if (!o.gate.ok || o.geste?.verbe !== 'utiliserLObjet' || !itemUid) continue;
    const item = garanti(enemy.items.find((i) => i.uid === itemUid), itemUid, 'consommable offert');
    const valeur = valeurDuConsommable(get, enemy, input, item, usage);
    if (valeur > 0 && (!meilleur || valeur > meilleur.valeur)) meilleur = { offre: { itemUid, ...(usage ? { usage } : {}) }, valeur };
  }
  return meilleur?.offre;
}

/** Ce que l'usage de `item` vaut à `enemy`, dans l'unité de la décision : ses ops à la réussite de ses Tests, chacune à
 *  ce qu'elle chiffre (`opChiffree`), moins le soin qu'une dose perdrait (`soinPerdu`) et le mal de toutes ses issues (`harmOfOps`), celui qu'une op diffère
 *  compté au seul camp du groupe, qui vit après le combat ; celles qui ne chiffrent rien valent ce
 *  qu'elles ajoutent à la note de la décision (`decisionNotee`), rejouée sur un clone qui les a subies. #7545 */
function valeurDuConsommable(get: Get, enemy: Combatant, input: EnemyTurnInput, item: ItemInstance, usage: UsageVise | undefined): number {
  const s = get();
  const cat = s.catalogue;
  const flow = consommableDe(item, objetDuNarratif(s.campaignNarratif, cat), cat, usage);
  const ops = flow && opsDeLUsage(s, enemy, flow, 'reussite');
  const toutes = flow && opsDeLUsage(s, enemy, flow, 'toutes');
  if (!ops || !toutes) return 0;
  const ctx = { refEnemy: adversairesDe(input)[0] ?? null, horizon: HORIZON_DE_BENEFICE, catalogue: cat };
  const notees = ops.filter((o) => !opIsDamage(o) && !opIsHostileControl(o, cat)).map((op) => ({ op, valeur: opChiffree(op, enemy, enemy, ctx) ?? 0 }));
  const subies = campOf(enemy) === 'groupe' ? toutes.flatMap((op) => (op.op === 'delayed' ? op.ops : [op])) : toutes;
  const gache = usageConsommeLObjet(item, objetDuNarratif(s.campaignNarratif, cat)) ? soinPerdu(ops, enemy, cat) : 0;
  const direct = notees.reduce((n, { valeur }) => n + valeur, 0) - gache - harmOfOps(enemy, enemy, subies, cat);
  const muettes = notees.flatMap(({ op, valeur }) => (valeur === 0 ? [op] : []));
  if (!muettes.length) return direct;
  const clone = cloneSousLesOps(enemy, muettes, sourceDeLUsage(item, usage, cat), cat);
  return direct + decisionNotee(buildAiInput(clone, get)).utilite - decisionNotee(input).utilite;
}

/** Les Blessures espérées de la frappe que l'Action de `b` donne ce tour : la frappe décidée, ou celle qui suit
 *  l'approche au contact qui ne prend pas l'Action (`aiApproachPlan`, budgets de la porte du joueur) ; 0 sinon.
 *  LDB 15 l.35-41 ; CRB 036 l.239 */
function frappeDeLAction(scene: Scene | null, battle: BattleState, input: EnemyTurnInput, b: EnemyAction, cat: Catalogue, gratuite?: true): number {
  if (b.kind !== 'deplacement') return frappeEsperee(input, b, undefined, gratuite);
  if (b.fuite) return 0;
  const enemy = input.enemy;
  const approche = aiApproachPlan(input, b, budgetsDAllure(scene, battle, enemy, { charge: budgetDeCharge(battle, enemy, echelleDe(scene), cat), course: budgetDeCourse(battle, enemy, echelleDe(scene), cat) }, cat), cat);
  if (!approche.auContact || (approche.allure === 'course' && !courseGratuite(enemy, cat)) || approche.plan.kind !== 'deplacement') return 0;
  return frappeEsperee(input, { kind: 'melee', targetId: approche.plan.thenTargetId }, approche.plan.to, gratuite);
}

/** Les Blessures espérées des frappes de `frenetique`, entré en Frénésie, son Action prise ou gardée (`actionPrise`),
 *  sur la `cible` que la Frénésie lui impose (`cibleImposee`) : déjà au contact, sinon au bout de son Mouvement seul
 *  (`frappeDeLAction`), à chacune des attaques d'Arme que le tour lui donne (`frappesDArmeDuTour`). LDB 21 l.33 */
function frappeDuFrenetique(get: Get, frenetique: Combatant, cible: Combatant, input: EnemyTurnInput, actionPrise: boolean): number {
  const battle: BattleState = { ...get().battle!, acted: actionPrise };
  const apres: EnemyTurnInput = { ...input, enemy: frenetique, cibleImposee: cible, sansAction: actionPrise, memoDeLaDecision: nouveauMemoDeLaDecision() };
  const auContact = distanceDeContact(get().scene, frenetique, cible, get().catalogue) <= meleeReachTiles(frenetique.weapons, echelleDe(get().scene));
  const action: EnemyAction = auContact ? { kind: 'melee', targetId: cible.id } : chooseEnemyAction(apres);
  return frappesDArmeDuTour(battle, frenetique, get().catalogue)
    .reduce((total, { gratuite }) => total + (auContact ? frappeEsperee(apres, action, undefined, gratuite) : frappeDeLAction(get().scene, battle, apres, action, get().catalogue, gratuite)), 0);
}

/** Politique maison de l'IA, par priorité : désarmer une cible qui tient une arme à perdre, sinon battre une cible qui
 *  parerait, l'une et l'autre pas plus grandes que lui, sinon le coup bas sur une cible sans l'État qu'il pose ; jamais
 *  repousser. Tout mode armé renonce aux Dégâts de la touche. CRB 021 l.63 ; CRB 021 l.191, l.195 ; CRB 021 l.592 ;
 *  LDB 62 l.272-274 */
const MODES_DE_TOUCHE_VOULUS: readonly { mode: ModeDeTouche; voulu: (cible: Combatant, s: ReturnType<Get>, enemy: Combatant) => boolean }[] = [
  { mode: 'desarmement', voulu: (cible, s, enemy) => sizeGap(cible.size, enemy.size, s.catalogue) <= 0 && !!armeDeLaParadeOuDeLaMain(cible, undefined, objetDuNarratif(s.campaignNarratif, s.catalogue)) },
  { mode: 'battement', voulu: (cible, s, enemy) => sizeGap(cible.size, enemy.size, s.catalogue) <= 0 && bestDefenseMode(cible, s.catalogue) === 'parade' },
  { mode: 'coupBas', voulu: (cible, s) => etatsDuModeDeTouche('coupBas', s.catalogue).some((etat) => !hasCondition(cible, etat)) },
];

/** Arme, par le geste du joueur (`basculerLeModeDeTouche`), le premier mode de `MODES_DE_TOUCHE_VOULUS` que la barre
 *  ouvre à `enemy` et qu'il veut contre `cible`, avant sa Melee Attack. */
function armerLeModeVoulu(get: Get, enemy: Combatant, cible: Combatant): void {
  const s = get();
  const offerts = new Set(offresDeLActif({ active: enemy, battle: s.battle!, scene: s.scene, netMode: s.net.mode, gameTime: s.gameTime, state: s })
    .flatMap((o) => (o.gate.ok && o.def.modeDeTouche ? [o.def.modeDeTouche] : [])));
  const mode = MODES_DE_TOUCHE_VOULUS.find((m) => offerts.has(m.mode) && m.voulu(cible, s, enemy))?.mode;
  if (mode && enemy.modeDeTouche !== mode) jouerSousLePiloteIA(get, enemy, (a) => a.basculerLeModeDeTouche(mode));
}

/** La DÉCISION du tour de l'IA (`chooseEnemyAction`), puis le jeu de l'action décidée — une entrée d'`AI_TURN_LOG` par
 *  décision. Rejouée sur le budget vivant (`redeciderLeTour`). */
function deciderLeTour(get: Get, set: SetFn, enemy: Combatant): void {
  if (!tourEnJeu) return enJeu(() => deciderLeTour(get, set, enemy));
  let battle = get().battle!;
  let scene = get().scene!;
  // Combat monté (LDB 14 l.179) : géométrie porteuse (monture) pour le déplacement réel — empreinte +
  // chemin ; le couple est solidaire (positions synchronisées à l'exécution du « move »).
  const geom = mountOf(battle, enemy) ?? enemy;
  // Le classement de la décision jouée (`consumeAiRanking`), relevé à chaque décision : les estimations qui suivent la
  // rejouent (`entreraitEnFrenesie`, `aiApproachPlan`).
  let classement: AiCandTrace[] = [];
  // La bataille, la scène et l'acteur vivants, relus après chaque geste de la boucle : une écriture remplace l'objet du combattant
  // dont le maximum des Blessures bouge (`transitionDuJeu.ts`), la Frénésie par son Bonus de Force (LDB 21 l.33).
  const relire = (): void => {
    battle = get().battle!;
    scene = get().scene!;
    enemy = inBattleId(battle, enemy.id) ?? enemy;
  };
  const choisir = (entree: EnemyTurnInput): EnemyAction => {
    const choisie = chooseEnemyAction(entree);
    classement = consumeAiRanking();
    return choisie;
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
  let gratuite: string | undefined;
  let consommable: OffreDeConsommable | undefined;
  let encourage: Combatant | undefined;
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
      serveAtPoste(enemy, poste, batailleCourante.combatants, get().catalogue);
      set({ battle: { ...batailleCourante, log: prolonger(get(), batailleCourante.log, [evDuGeste('detail', { id: enemy.id, nom: nomDe(enemy) }, { verbe: 'servirLaPiece', piece: objetTenu(poste.item) }, { kind: 'action', id: 'service-poste' })]) } });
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
    } else if ((gratuite = manoeuvreGratuiteVoulue(get, enemy, input, action))) {
      // Manœuvre sur soi gratuite (arbitrage du 2026-11-26), par le geste du joueur, puis l'IA re-décide.
      const maneuverId = gratuite; // capture AVANT la closure (narrowing perdu sur un `let` réassigné)
      const avant = etatDuGeste(get, enemy);
      jouerSousLePiloteIA(get, enemy, (a) => a.manoeuvrerSurSoi(maneuverId));
      if (combatAdvanceBlocked(get())) return;
      if (rienNaBouge(get, enemy, avant)) break;
    } else if ((consommable = consommableVoulu(get, enemy, input))) {
      // Employer un consommable (LDB 13 l.106), par le geste du joueur, puis l'IA re-décide.
      const { itemUid, usage } = consommable; // capture AVANT la closure (narrowing perdu sur un `let` réassigné)
      const avant = etatDuGeste(get, enemy);
      jouerSousLePiloteIA(get, enemy, (a) => a.utiliserLObjet(itemUid, usage));
      if (combatAdvanceBlocked(get())) return;
      if (rienNaBouge(get, enemy, avant)) break;
    } else if (actionGate('calmer-la-monture', { active: enemy, battle: get().battle!, scene: get().scene, netMode: get().net.mode, gameTime: get().gameTime, catalogue: get().catalogue }).ok) {
      // Calmer sa monture, par le geste du joueur, puis l'IA re-décide. AA 09 l.63
      const avant = etatDuGeste(get, enemy);
      jouerSousLePiloteIA(get, enemy, (a) => a.calmerLaMonture(COND.brise));
      if (combatAdvanceBlocked(get())) return;
      if (rienNaBouge(get, enemy, avant)) break;
    } else if ((encourage = encouragementVoulu(get, enemy, input, action))) {
      // Encourager l'allié d'`encouragementVoulu`, par le geste du joueur, puis l'IA re-décide. LDB 09 l.126 ; CRB 037 l.27
      const allieId = encourage.id; // capture AVANT la closure (narrowing perdu sur un `let` réassigné)
      const avant = etatDuGeste(get, enemy);
      jouerSousLePiloteIA(get, enemy, (a) => a.encourager(allieId, COND.brise));
      if (combatAdvanceBlocked(get())) return;
      if (rienNaBouge(get, enemy, avant)) break;
    } else if (entreraitEnFrenesie(get, enemy, input, action)) {
      // Entrer en Frénésie (LDB 21 l.31), par le geste du joueur : son Test prend l'Action ; les gratuites partent, puis
      // l'IA re-décide sur le budget qui reste (LDB 21 l.33). Une fenêtre ouverte reprend le tour à sa fermeture.
      const avant = etatDuGeste(get, enemy);
      jouerSousLePiloteIA(get, enemy, (a) => a.entrerEnFrenesie());
      if (rienNaBouge(get, enemy, avant)) break;
      if (drainerLesGratuites(get, enemy)) return;
    } else break;
    relire();
    input = buildAiInput(enemy, get);
    action = choisir(input);
  }
  relire();
  // TRACE IA (DEV) : SEUL site d'enregistrement, le classement de la décision jouée (`classement`). `top` vide si flag off.
  AI_TURN_LOG.push({ round: battle.round, id: enemy.id, label: enemy.label, action: describeAiAction(action.kind === 'fin' ? pousseeJouee ?? action : action), top: classement, ...(tourEnCoursDe(battle, enemy.id)?.redecisions ? { redecision: true as const } : {}) });
  if (AI_TURN_LOG.length > 400) AI_TURN_LOG.shift();
  const targetOf = (id: string) => inBattleId(battle, id)!;
  const canAct = canTakeAction(enemy, get().catalogue); // Sonné : pas d'Action — déplacement seul (LDB 16 l.125)

  // Attaque (mêlée ou tir, selon l'arme active) par le geste du joueur, après le télégraphe — cadence préservée.
  const attackThenAdvance = (target: Combatant, weaponUid?: string, deuxArmes?: true) => { armerLaSuite(get, set, enemy, { kind: 'frappe', cibleId: target.id, ...(weaponUid ? { weaponUid } : {}), ...(deuxArmes ? { deuxArmes } : {}) }, TEMPO.aimTelegraph); };

  // Monture chevauchée : LDB 14 l.179, l.182 ; AA 09 l.44-53 ; CRB 036 l.237, l.239 ; CRB 115 l.274. Sa fuite imposée (`fleeMove`) se joue
  // comme celle de tout acteur : CRB 042 l.67 ; #6793.
  if (enemy.riderId && !(action.kind === 'deplacement' && action.fuite)) {
    const foe = !frappeDArmeJouable(battle, enemy, get().catalogue) ? undefined
      : ciblesDeLaMonture(get().scene, battle, enemy, get().catalogue, tourEnCoursDe(battle, enemy.id)?.ciblesRefusees)[0];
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
    case 'incantation': {
      if (!canAct) return advanceTurn(get, set);
      const ctgt = targetOf(action.targetId);
      // Télégraphe d'incantation (parité tir) : ligne pointillée + réticule ~0,7 s avant le jet.
      set({ actorAim: { fromId: enemy.id, toId: ctgt.id, kind: 'incantation' } });
      bus.emit(EVT.SCENE_DIRTY);
      armerLaSuite(get, set, enemy, { kind: 'sort', spellId: action.spell, cibleId: ctgt.id, ...(action.supportUid !== undefined ? { supportUid: action.supportUid } : {}) }, TEMPO.aimTelegraph);
      return;
    }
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
    case 'manoeuvreSurSoi': {
      // La manœuvre sur soi par le geste du joueur (#5042) ; refusée, son tour finit.
      const { maneuverId } = action; // capture AVANT la closure (narrowing perdu sur un `let` réassigné)
      const avant = etatDuGeste(get, enemy);
      jouerSousLePiloteIA(get, enemy, (a) => a.manoeuvrerSurSoi(maneuverId));
      if (rienNaBouge(get, enemy, avant)) return advanceTurn(get, set);
      armerLaSuite(get, set, enemy, { kind: 'poursuivre' }, beatHold(get, 'enemyAdvance'));
      return;
    }
    case 'incantationDeZone': {
      if (!canAct) return advanceTurn(get, set);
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
      const aoeSp = resolveSpell(action.spell, get().catalogue);
      const center = aoeSp && ancreDeLaZdE(aoeSp) === 'caster' ? enemy.pos ?? action.center : action.center;
      set({ actorAoe: { casterId: enemy.id, cases: casesDeLaZdE(forme, enemy.pos ?? center, center, center.z, echelleDe(get().scene)) } });
      bus.emit(EVT.SCENE_DIRTY);
      armerLaSuite(get, set, enemy, { kind: 'zone', spellId: action.spell, centre: center, ...(action.supportUid !== undefined ? { supportUid: action.supportUid } : {}) }, TEMPO.aimTelegraph);
      return;
    }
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
      armerLeModeVoulu(get, enemy, cible);
      attackThenAdvance(cible, action.weaponUid, action.deuxArmes);
      return;
    }
    case 'liberation': {
      // Se remettre de l'État (LDB 16 l.66, l.84), par le geste du joueur : son Test prend l'Action ; une fenêtre ouverte
      // reprend le tour à sa clôture.
      if (!canAct) return advanceTurn(get, set);
      const avant = etatDuGeste(get, enemy);
      jouerSousLePiloteIA(get, enemy, (a) => a.seRemettre(enemy.id, action.state));
      if (combatAdvanceBlocked(get())) return;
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
      const approche = aiApproachPlan(input, action, budgetsDAllure(scene, battle, enemy, { charge: budgetDeCharge(battle, enemy, echelleDe(scene), get().catalogue), course: budgetDeCourse(battle, enemy, echelleDe(scene), get().catalogue) }, get().catalogue), get().catalogue);
      const mv = approche.plan.kind === 'deplacement' ? approche.plan : action;
      // Au contact au bout de l'approche, la Charge ouverte et la frappe jouable (`frappeDArmeJouable`) : le geste
      // d'attaque du joueur, Charge armée, sur la cible (LDB 15 l.35-37) — son chemin, sa Peur (`retenuParLaPeur`) et son
      // Vol sont ceux du joueur.
      const cible = inBattleId(battle, mv.thenTargetId);
      const refusees = tourEnCoursDe(battle, enemy.id)?.ciblesRefusees ?? [];
      if (approche.allure !== 'course' && approche.auContact && !action.fuite && cible && !refusees.includes(cible.id) && !refusDeCharge(scene, battle, enemy, get().catalogue)) {
        armerLaSuite(get, set, enemy, { kind: 'frappe', cibleId: cible.id, charge: true }, TEMPO.aimTelegraph);
        return;
      }
      const path = pathTo(scene, enemy.pos!, mv.to, moveEnv(scene, battle, geom, get().catalogue), get().catalogue);
      // Télégraphe de DÉPLACEMENT (parité héros) : montrer le chemin + la destination AVANT que l'ennemi
      // bouge (« où il va »), puis il glisse dessus. Le mouvement réel + la suite (attaque/fin de tour)
      // sont DIFFÉRÉS après la tenue (beatHold moveTelegraph) — mêmes effets, juste annoncés d'abord.
      set({ actorMove: { id: enemy.id, path: path ?? [{ ...enemy.pos! }, { ...mv.to }] }, battle: { ...battle } });
      bus.emit(EVT.SCENE_DIRTY);
      armerLaSuite(get, set, enemy, {
        kind: 'deplacer', vers: { ...mv.to }, thenTargetId: mv.thenTargetId, allure: approche.allure === 'course' ? 'course' : 'marche', mouvementAvant: casesParcourues(battle),
      }, beatHold(get, 'moveTelegraph'));
      return;
    }
  }
}

/**
 * APPLIER d'une étape de la grappe d'une Maladresse ou d'une CASSE D'ARME (#1508 T3b-4) : le dé est tombé (lancé ou POSÉ),
 * qu'il soit lu en SEUIL (Sauvegarde Solide) ou en TABLE (Oups !, Incidents). Le dé rejoint les dés
 * de la grappe et le point d'application est RE-JOUÉ avec eux — c'est lui qui ouvre le dé suivant s'il
 * en reste un (patron de l'applier `operationsDe`), ou qui applique enfin la Maladresse / le Piège-lame.
 */
const appliquerLeDeDeLaCasse: CascadeApplier = (get, set, step, porteur) => {
  const casse = step.casse;
  if (!casse) return;
  const tirage = step.de?.result?.total ?? step.table?.result?.die;
  if (tirage == null) return; // aucun résultat sur l'étape : elle est ouverte, le goulot repassera
  // Porteur introuvable = conséquence PERDUE : elle se DIT (patron `sauvegarde`/`operationsDe`).
  if (!porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
  if (!armeDeLaCasse(get, casse)) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
  const des = new Map(casse.des);
  const [demande] = demandesDeLaCasse(get, casse);
  if (!demande) return; // la grappe a changé sous le dé : rien n'est appliqué au hasard
  des.set(demande.cle, tirage);
  if (casse.reprise.mode === 'piegeALame') {
    const defenseur = porteurParId(get(), casse.reprise.defenderId);
    if (!defenseur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
    // Le seul dé du Piège-lame vient de tomber : l'application n'a plus rien à ouvrir — et si elle le
    // faisait, le fail-fast le dirait plutôt que de laisser la conséquence jouer devant un dé.
    nePeutPasDifferer(applyBladeTrap(get, set, defenseur, casse.reprise.bt, casse.reprise.net, des), 'reprise du dé de Sauvegarde Solide (Piège-lame)');
    return;
  }
  const c = porteurParId(get(), casse.reprise.actorId);
  if (!c) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
  const issue = applyOups(get, set, c, casse.reprise.weapon, casse.reprise.maladresse, des, casse.reprise.coup);
  // Les faits se nomment avant l'après-coup : il clôt parfois la série, et son membre d'équipage avec elle.
  const applique = issue === MAIN_RENDUE ? [] : entreesDesFaits(get(), issue.faits);
  // La Maladresse appliquée, l'APRÈS-COUP du coup reprend au temps que le dé avait suspendu.
  // Rien ne suit que la conclusion du dé de casse : un après-coup qui tient la main emporte sa queue.
  if (issue !== MAIN_RENDUE && casse.reprise.coup) jouerFlowEntier(jouerLApresCoup(get, set, casse.reprise.coup) ? MAIN_RENDUE : undefined);
  // La reprise a journalisé ces faits à son application (`applyOups`) : `dejaDites`.
  return applique.length ? { applique, dejaDites: true } : undefined;
};

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = [
  'mouvementDeFuite', 'sauvegarde', 'absorption', 'casseDArme', 'jetDeMaladresse', 'toucheDeMaladresse', 'dureeDuSort', 'deviation', 'tableDIncantationImparfaite', 'ventsDuLancement', 'maladieDeFinDeCombat',
  'corruptionDeFinDeCombat', 'issueDuPiegeALame', 'piegeALame', 'psychologieDeCombat', 'nombreDAttaquesSubies', 'dispersionDe',
  'nombreDeLaVolee', 'cibleDeLaVolee', 'recuperationDeMunition',
  'localisationDuCoup', 'localisationDuCritiqueSansTouche', 'souffleDeSort', 'localisationDeCritique', 'imparfaiteAIgnorer', 'saisieEnLAir', 'ecartDeLEsquive', VISEE_KIND, RECHARGE_KIND, DISSIPATION_KIND, FRENESIE_KIND, FOCALISATION_KIND, PERTE_DE_FOCALISATION_KIND, APPROCHE_KIND, COURSE_KIND, 'liberation', 'distraire', 'intimider', 'desarmer', 'issueDuDesarmer', 'directionDuDesarmer', 'guidageDeLImpact', 'pointDImpact', 'battement', 'protection', 'mainEnsanglantee', 'manoeuvre', 'auContact', 'issueDAuContact', 'suiteDeLaLangue', CORPS_A_FRAPPER_KIND, 'ouvertureDEmpoignade', 'empoignade', 'issueDEmpoignade', DECLARATION_DE_CONTRE_SORT_KIND, CONTRE_SORT_KIND, 'destinDeLaSurvivante',
] as const;
/** Les genres d'étape à pli que ce module déclare (table `plis`). */
export const PLIS = ['deviation'] as const satisfies readonly (typeof GENRES_D_ETAPE)[number][];
/** Les genres d'étape dont le jet peut être critique que ce module déclare (table `critiques`). */
export const CRITIQUES = [FOCALISATION_KIND] as const satisfies readonly (typeof GENRES_D_ETAPE)[number][];
/** Les genres d'étape que ce module produit SANS applier : l'hôte ou le jet les traite (`GenreHote`). */
export const GENRES_HOTES = ['jetDAttaque', 'jetDeDefense', 'desengagement', 'incantation'] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    [RECHARGE_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaRecharge(get, set, { ...step, result: step.result }) } : {}),
    // CRB 036 l.175
    [VISEE_KIND]: (get, set, step, tireur) => {
      const cible = tireur && step.chosen !== undefined ? inBattleId(get().battle, String(step.chosen)) : undefined;
      if (tireur && cible) viser(get, set, tireur, cible);
    },
    [DISSIPATION_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaDissipation(get, set, { ...step, result: step.result }) } : {}),
    [FRENESIE_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaFrenesie(get, set, { ...step, result: step.result }) } : {}),
    [FOCALISATION_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaFocalisation(get, set, { ...step, result: step.result }) } : {}),
    [PERTE_DE_FOCALISATION_KIND]: (get, set, step) => (step.de?.result ? { applique: appliquerLaPerte(get, set, step, step.de.result.total) } : {}),
    [APPROCHE_KIND]: (get, set, step) => {
      if (estJete(step.result)) appliquerLApproche(get, set, { ...step, result: step.result });
      return {};
    },
    [COURSE_KIND]: (get, set, step) => (estJete(step.result) ? { applique: appliquerLaCourse(get, set, { ...step, result: step.result }), dejaDites: true } : {}),
    // L'État `meta.etat` retiré (`issueDeLaRecuperation`), puis l'Action du porteur (`payerLesActions`). LDB 16 l.66, l.84 ; ZI 02 l.176
    liberation: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const porteur = garanti(inBattleId(get().battle, step.actorId ?? ''), step.id, 'porteur de la récupération');
      return { applique: [...issueDeLaRecuperation(get, porteur, { ...step, result: step.result }), ...payerLesActions(get, set, [porteur.id, ...participantsDuJet(step)], step.meta?.source)] };
    },
    // `resolveDistraire` sur le verdict de l'opposition figée (`meta.opposed`), puis le coût de l'action (`payerLesActions`).
    // LDB 10 l.364 ; CRB 021 l.199
    distraire: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const battle = garanti(get().battle, step.id, 'combat du Distraire');
      const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'meneur du Distraire');
      const foe = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'adversaire du Distraire');
      const sortie = resolveDistraire(get, set, mover, foe, step.result.success);
      set(touchActors(get()));
      return { applique: [...sortie, ...payerLesActions(get, set, [mover.id, ...participantsDuJet(step)], step.meta?.source)] };
    },
    // L'élan au verdict de l'opposition figée (`departagerLElan`), la conséquence d'une victoire (`jouerLeDesarmer`), puis
    // le coût de l'action (`payerLesActions`). LDB 10 l.306 ; LDB 12 l.160 ; LDB 14 l.208, l.219
    desarmer: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const battle = garanti(get().battle, step.id, 'combat du Désarmer');
      const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'meneur du Désarmer');
      const foe = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'adversaire du Désarmer');
      const elan = departagerLElan(get, mover, foe, step.result).map((e) => e.entree);
      const arme = step.result.success ? armeADesarmer(foe, objetDuNarratif(get().campaignNarratif, get().catalogue), get().catalogue) : undefined;
      const marge = garanti(oppositionDeLEtape(step, step.result), step.id, 'opposition du Désarmer').netSL;
      const issue = arme ? jouerLeDesarmer(get, set, mover, foe, arme, marge) : { applique: [] };
      return { applique: [...elan, ...issue.applique, ...payerLesActions(get, set, [mover.id, ...participantsDuJet(step)], step.meta?.source)], ...(issue.insert ? { insert: issue.insert } : {}) };
    },
    // Le dé de la durée d'un Sort (`pousserLeDeDeLaDuree`) : l'incantation figée le retient, le lancer garanti reprend. VDM 05 l.302
    dureeDuSort: (get, set, step) => {
      const de = step.de?.result?.total;
      if (de === undefined) return;
      const lancer = step.meta?.sortGaranti;
      if (!lancer) {
        set((s) => (s.pendingCast ? { pendingCast: { ...s.pendingCast, deDeDuree: de } } : {}));
        return { applique: [] };
      }
      const caster = garanti(porteurParId(get(), lancer.casterId), step.id, 'lanceur du Sort garanti');
      const target = garanti(porteurParId(get(), lancer.targetId), step.id, 'cible du Sort garanti');
      return { applique: lancerLeSortGaranti(get, set, caster, target, lancer.spellId, de) };
    },
    // La Peur de la règle de l'action (`rule`, `peurInfligee`) au DR net de l'opposition figée, de sa cause, sur chaque cible
    // qui ne l'ignore pas (`immuniseALaPeurDe`), les Bonus de Force + DR premières quand l'étape le dit (`parBonusDeForce`) ;
    // +1 Avantage au gagnant sous `testOpposeGagne` ; puis l'Action (`payerLesActions`). LDB 09 l.204, l.273, l.287 ;
    // LDB 14 l.208 ; LDB 85 l.179 ; CRB 037 l.33-35 ; CRB 041 l.17
    intimider: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const battle = garanti(get().battle, step.id, 'combat d’Intimider');
      const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'meneur d’Intimider');
      const opposant = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'opposant d’Intimider');
      const cat = get().catalogue;
      const net = garanti(oppositionDeLEtape(step, step.result), step.id, 'opposition d’Intimider').netSL;
      const action = garanti(entreeDe('actions', garanti(step.meta?.source, step.id, 'action d’Intimider').id, cat), step.id, 'action d’Intimider');
      const peur = garanti(entreeDe('regles', garanti(action.rule, action.id, 'règle de l’action').id, cat)?.peurInfligee, step.id, 'Peur d’Intimider');
      const pose = opPsy.peurInfligee(peur, mover.id, net, action.id);
      const visees = (garanti(step.meta?.cibles, step.id, 'cibles d’Intimider') as string[]).flatMap((id) => inBattleId(battle, id) ?? []);
      const cibles = !step.result.success ? [] : step.meta?.parBonusDeForce ? visees.slice(0, Math.max(0, bonusDeForce(mover, cat) + net)) : visees;
      const peurs = opsPsyDeLAction(get, battle, cibles.filter((c) => !immuniseALaPeurDe(battle, c, mover, cat)), pose, mover, action.id);
      const gagnant = step.result.success ? mover : opposant;
      const gain = step.result.statuQuo ? null : campGain(get, gagnant, 1, 'testOpposeGagne');
      set(touchActors(get()));
      return { applique: [...peurs, ...(gain ? [entreeDeFait(gagnant, gain, { entite: { kind: 'action', id: action.id } })] : []), ...payerLesActions(get, set, [mover.id, ...participantsDuJet(step)], step.meta?.source)] };
    },
    // `resolveBattement` au Test jeté, puis l'Action (`payerLesActions`). LDB 10 l.103 ; AA 13 l.17
    battement: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const battle = garanti(get().battle, step.id, 'combat du Battement');
      const attaquant = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'attaquant du Battement');
      const foe = garanti(inBattleId(battle, String(step.meta?.adversaire)), step.id, 'adversaire du Battement');
      const issue = resolveBattement(get, foe, step.result);
      set(touchActors(get()));
      return { applique: [...issue, ...payerLesActions(get, set, [attaquant.id, ...participantsDuJet(step)], step.meta?.source)] };
    },
    // AA 07 l.117
    mainEnsanglantee: (get, set, step) => {
      const { mainGatee, coupRetenu } = step.meta ?? {};
      if (!mainGatee || !coupRetenu || !estJete(step.result)) return {};
      const porteur = garanti(porteurParId(get(), step.actorId ?? ''), step.id, 'porteur de la main ensanglantée');
      const glisse = step.result.success ? undefined : glisseDeLaMain(get, set, porteur, mainGatee);
      if (glisse) {
        journaliser(get, set, glisse.lignes, 'detail', { actorId: porteur.id });
        set(touchActors(get()));
        bus.emit(EVT.SCENE_DIRTY);
      }
      rendreLeCoup(get, set, porteur, coupRetenu, !glisse || glisse.tient);
      return glisse ? { applique: glisse.lignes, dejaDites: true } : {};
    },
    // Réussi, le coup retenu part (`rendreLeCoup`), ou l'attaque déclarée sur la cible bénie reprend par son clic, au
    // siège de l'attaquant, la garde franchie (`wardCleared`), une fois l'étape close (`chainStep`) ; raté, rien n'est
    // consommé. LDB 41 l.142
    protection: (get, set, step) => {
      if (!estJete(step.result)) return {};
      if (step.meta?.coupRetenu) {
        const assaillant = garanti(porteurParId(get(), step.actorId ?? ''), step.id, 'assaillant de la Protection');
        rendreLeCoup(get, set, assaillant, step.meta.coupRetenu, step.result.success);
        return {};
      }
      const battle = garanti(get().battle, step.id, 'combat de la Protection');
      const attaquant = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'attaquant de la Protection');
      const cible = garanti(inBattleId(battle, String(step.meta?.adversaire)), step.id, 'cible de la Protection');
      const intentionId = step.meta?.intentionId;
      const opts = { confirm: true, skipMountChoice: true, wardCleared: true, ...(typeof intentionId === 'string' ? { intentionId } : {}) };
      if (step.result.success) reprendreLeClic(get, attaquant.id, () => get().cliquerLeCombattant(cible.id, opts));
      return { applique: [] };
    },
    // La manœuvre au Test jeté de l'attaquant, l'Avantage `meta.avantage` dépensé. LDB 85 l.290, l.318 ; CRB 115 l.374
    manoeuvre: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const cat = get().catalogue;
      const battle = garanti(get().battle, step.id, 'combat de la manœuvre');
      const attaquant = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'attaquant de la manœuvre');
      const a = garanti(attaqueDeCle(traitsPortes(attaquant, cat), String(step.meta?.attaque), cat), step.id, 'manœuvre de l’attaquant');
      jouerLaManoeuvre(get, set, attaquant, a, hydrateTR(step.result, cat), Number(step.meta?.avantage), typeof step.meta?.cible === 'string' ? inBattleId(battle, step.meta.cible) : undefined);
      return {};
    },
    // LDB 47 l.509 ; LDB 51 l.17 ; LDB 85 l.318
    souffleDeSort: (get, set, step) => {
      const souffle = step.meta?.souffleDeSort;
      if (!souffle || !estJete(step.result)) return {};
      const cat = get().catalogue;
      const battle = garanti(get().battle, step.id, 'combat du Sort Souffle');
      const lanceur = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'lanceur du Sort Souffle');
      jouerLeSouffle(get, set, lanceur, souffle, hydrateTR(step.result, cat));
      return {};
    },
    // L'Avantage du vainqueur et les pertes du vaincu, l'Action (`payerLesActions`), puis l'issue : la réussite insère le
    // choix du vainqueur, l'échec le laisse à l'adversaire (`armePlusLongue`), l'égalité ne change rien. LDB 62 l.176 ;
    // LDB 12 l.160 ; LDB 14 l.208, l.219 ; CRB 037 l.11, l.17 ; AA 11 l.42-44
    auContact: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const battle = garanti(get().battle, step.id, 'combat d’Au contact');
      const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'meneur d’Au contact');
      const foe = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'adversaire d’Au contact');
      const ok = step.result.success;
      const [armeDuMeneur, armeAdverse] = [mover, foe].map((c) => c.weapons.find((w) => w.type === 'melee'));
      const applique = [...departagerLElan(get, mover, foe, step.result).map((e) => e.entree), ...payerLesActions(get, set, [mover.id, ...participantsDuJet(step)], step.meta?.source)];
      if (step.result.statuQuo) return { applique: [...applique, applyAuContact(get, set, mover, foe, null)] };
      if (!ok) return { applique: [...applique, applyAuContact(get, set, foe, mover, armePlusLongue(armeDuMeneur, armeAdverse) ? 'contact' : 'normal')] };
      const choix = choiceStep({
        id: idDansLaSequence(get, 'issueDAuContact'), kind: 'issueDAuContact', label: tr('fenetre.auContact'), actorId: mover.id,
        options: (['normal', 'contact'] as const).map((key) => ({ key, label: tr(`valeur.${key}`) })),
        defaultChoice: armePlusLongue(armeAdverse, armeDuMeneur) ? 'contact' : 'normal',
        stakeRule: { category: 'regles', id: 'au-contact' }, meta: { source: step.meta?.source, adversaire: foe.id },
      });
      return { applique, ...(choix ? { insert: [choix] } : {}) };
    },
    // Le choix du vainqueur d'Au contact. LDB 62 l.176
    issueDAuContact: (get, set, step) => {
      const battle = garanti(get().battle, step.id, 'combat d’Au contact');
      const mover = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'vainqueur d’Au contact');
      const foe = garanti(inBattleId(battle, String(step.meta?.adversaire)), step.id, 'adversaire d’Au contact');
      return { applique: [applyAuContact(get, set, mover, foe, step.chosen === 'contact' ? 'contact' : 'normal')] };
    },
    // La suite que la créature choisit après la touche de sa Langue. LDB 85 l.213 ; CRB 115 l.328
    suiteDeLaLangue: (get, set, step) => {
      const battle = garanti(get().battle, step.id, 'combat de la Langue préhensile');
      const porteur = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'créature à la Langue préhensile');
      const cible = garanti(inBattleId(battle, String(step.meta?.cible)), step.id, 'cible de la Langue préhensile');
      const suite = SUITES_DE_LA_LANGUE.find((s) => s === step.chosen) ?? garanti(step.defaultChoice as SuiteDeLaLangue | undefined, step.id, 'suite de la Langue préhensile');
      return { applique: jouerLaSuiteDeLaLangue(get, set, porteur, String(step.meta?.membre), cible, suite) };
    },
    // Le corps que frappe celui qui en a plusieurs à sa portée. SWC 05
    [CORPS_A_FRAPPER_KIND]: (get, set, step) => {
      const f = garanti(step.meta?.frappe, step.id, 'frappe accordée');
      poursuivreLesFrappes(get, set, { frappes: [{ ...f, cibles: [garanti(step.chosen ?? step.defaultChoice, step.id, 'corps à frapper')] }], fin: [] });
      return { applique: drainPendingLog(get, set).map((e) => e.entree) };
    },
    // Le choix d'ouverture : le Test inséré, ou briser, sans l'Action. LDB 14 l.161
    ouvertureDEmpoignade: (get, set, step) => {
      const battle = garanti(get().battle, step.id, 'combat d’Empoignade');
      const actor = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'Empoigné qui agit');
      const foe = garanti(inBattleId(battle, String(step.meta?.adversaire)), step.id, 'partenaire d’Empoignade');
      if (step.chosen === 'tester') {
        const test = etapeDEmpoignade(get, actor, foe, step.meta?.membre as string | undefined);
        return test ? { insert: [test] } : {};
      }
      clearGrapple(actor, foe);
      const sortie = retirerLEtat(actor, COND.empetre, 'tous', get().catalogue);
      sortie.push(...purgeExpiredSummons(get, set, battle, battle.round));
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
      return { applique: [entreeDeGeste({ id: actor.id, nom: nomDe(actor) }, { verbe: 'briserLEmpoignade', cible: { id: foe.id, nom: nomDe(foe) } }), ...sortie] };
    },
    // Le prix du Test (la gratuite `membre`, sinon `payerLesActions`), la prise résolue ce tour (`cleDeLaPriseResolue`),
    // l'Avantage du vainqueur et les pertes du vaincu, puis l'issue : la réussite insère le choix du vainqueur, l'égalité ne change rien. LDB 14 l.161, l.167, l.208,
    // l.219 ; LDB 12 l.160 ; LDB 85 l.405 ; AA 11 l.42-44 ; CRB 037 l.11
    empoignade: (get, set, step) => {
      if (!estJete(step.result)) return {};
      const cat = get().catalogue;
      const battle = garanti(get().battle, step.id, 'combat d’Empoignade');
      const actor = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'Empoigné qui agit');
      const foe = garanti(inBattleId(battle, step.meta?.opposed?.attackerId ?? ''), step.id, 'partenaire d’Empoignade');
      const membre = step.meta?.membre as string | undefined;
      const gratuite = membre ? gratuiteDeLaPrise(get().scene, battle, actor, foe, cat) : undefined;
      if (gratuite) payerLaGratuiteDeLaPrise(get, set, actor, gratuite);
      const applique: Applique = membre ? [] : payerLesActions(get, set, [actor.id, ...participantsDuJet(step)], step.meta?.source);
      if (membre) set({ battle: { ...get().battle!, action: null } });
      actor.freeAttacksThisTurn = { ...actor.freeAttacksThisTurn, [cleDeLaPriseResolue(foe)]: 1 };
      const { statuQuo, success } = step.result;
      const [gagnant, perdant] = success ? [actor, foe] : [foe, actor];
      const gain = statuQuo ? null : campGain(get, gagnant, 1, 'testOpposeGagne');
      const pertes = statuQuo || groupAdvantage(cat) ? [] : perdreToutLElan(perdant, 'opposeDeMeleePerdu', cat);
      const paye = [...applique, ...(gain ? [entreeDeFait(gagnant, gain, { entite: GRAPPLE_SOURCE })] : []), ...pertes.map((e) => e.entree)];
      if (statuQuo || !success) return { applique: paye };
      const duTrait = (actor.traits ?? []).flatMap((t) => entreeDe('traits', t.id, cat)?.capabilities?.issuesDEmpoignade ?? []);
      const issues: readonly IssueDEmpoignade[] = duTrait.length ? duTrait : ['degats', 'empetrer', 'liberer'];
      const choix = choiceStep({
        id: idDansLaSequence(get, 'issueDEmpoignade'), kind: 'issueDEmpoignade', label: tr('fenetre.empoignade'), actorId: actor.id,
        options: issues.map((key) => ({ key, label: tr(`valeur.${key}`) })),
        defaultChoice: issues[0],
        stakeRule: { category: 'regles', id: GRAPPLE_SOURCE.id },
        meta: { source: GRAPPLE_SOURCE, adversaire: foe.id, dr: garanti(oppositionDeLEtape(step, step.result), step.id, 'opposition d’Empoignade').netSL, jetDeForce: step.result.roll },
      });
      return { applique: paye, ...(choix ? { insert: [choix] } : {}) };
    },
    // L'issue choisie par le vainqueur (`resolveGrappleWin`). LDB 14 l.161
    issueDEmpoignade: (get, set, step) => {
      const battle = garanti(get().battle, step.id, 'combat d’Empoignade');
      const actor = garanti(inBattleId(battle, step.actorId ?? ''), step.id, 'vainqueur d’Empoignade');
      const foe = garanti(inBattleId(battle, String(step.meta?.adversaire)), step.id, 'partenaire d’Empoignade');
      const mode = garanti(step.chosen, step.id, 'issue d’Empoignade') as IssueDEmpoignade; // `key ∈ options` : `setCascadeChoice`
      const applique = resolveGrappleWin(actor, foe, mode, Number(step.meta?.dr), Number(step.meta?.jetDeForce), get().forgerUnId, get().catalogue);
      applique.push(...purgeExpiredSummons(get, set, battle, battle.round));
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
      checkBattleOver(get, set);
      return { applique };
    },
    [DECLARATION_DE_CONTRE_SORT_KIND]: (get, set, step) => {
      appliquerLaDeclarationDeContreSort(get, set, step);
      return {};
    },
    [CONTRE_SORT_KIND]: (get, set, step) => {
      appliquerLeContreSort(get, set, step);
      return {};
    },
    /** Étape de reprise « fuite » : la Déviation Critique du coup dans le dos a SUSPENDU l'application ; une
     *  fois le Critique tranché (Dévier/Subir), la fuite se complète ICI — jamais avant (LDB 15 l.68). */
    mouvementDeFuite: (get, set, step) => {
      const f = step.fuite;
      const brise = f ? completeFlee(get, set, f.moverId, f.foeId, f.broken) : [];
      return brise.length ? { applique: brise, dejaDites: true } : undefined;
    },
    /**
     * APPLIER de l'étape de SAUVEGARDE (#1508) : le dé est tombé (lancé ou POSÉ), lu par `seuilAtteint`.
     *  - RATÉ et un seuil reste → le dé suivant de la grappe s'ouvre (patron `ouvrirDesDOps`) ;
     *  - sinon → la suite du coup RÉ-ENTRE à son site d'origine avec la sauvegarde décidée, jamais une
     *    application parallèle (patron de l'applier `deviation`, qui rejoue `applyAttackResult`).
     */
    sauvegarde: (get, set, step, porteur) => {
      const ws = step.wardSave;
      if (!ws || !step.de?.result) return;
      // Porteur introuvable = conséquence PERDUE : elle se DIT (patron `operationsDe`/`chuteDe`).
      if (!porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const sauve = seuilAtteint(ws.seuils[0], step.de.result.total);
      const reste = ws.seuils.slice(1);
      if (!sauve && reste.length) {
        pousserSauvegarde(set, porteur.id, reste, ws.suite);
        return;
      }
      return { applique: reprendreApresSauvegarde(get, set, ws.suite, { sauvegarde: { sauve } }) };
    },
    /** L'objet qui absorbe se décharge, et la suite du coup RÉ-ENTRE à son site d'origine avec les Blessures retranchées.
     *  ADE II 04 l.481 */
    absorption: (get, set, step, porteur) => {
      const a = step.absorption;
      const total = step.de?.result?.total;
      if (!a || total == null) return;
      const objet = porteur?.items?.find((it) => it.uid === a.objet);
      if (!porteur || !objet) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const pouvoir = pouvoirDeLObjet(objet, objetDuNarratif(get().campaignNarratif, get().catalogue));
      const suites = pouvoir ? payerLUsage(get, set, porteur, objet).suites : [];
      return { applique: [...suites, ...reprendreApresSauvegarde(get, set, a.suite, { absorption: total })] };
    },
    casseDArme: appliquerLeDeDeLaCasse,
    toucheDeMaladresse: appliquerLeDeDeLaCasse,
    jetDeMaladresse: appliquerLeDeDeLaCasse,
    /** Le dé de direction de la Dispersion est tombé : la rangée qui décale ouvre le dé de distance, sinon ce qui tombe se
     *  pose ; le dé de distance tombé, borné au plafond, pose ce qui tombe. LDB 14 l.142-151 ; CRB 021 l.195 */
    dispersionDe: (get, set, step) => {
      const d = step.meta?.dispersion;
      if (!d || !step.de?.result) return;
      const total = step.de.result.total;
      if (d.direction !== undefined) faireTomber(get, set, d, d.direction, Math.min(total * METRES_PAR_UNITE[d.unite], d.plafondM ?? Infinity));
      else if (!rangeeADistance(rangeeDeDispersion(total, get().catalogue))) {
        // Un impact dévie toujours, un occupant est toujours rejeté, un errant marche : la rangée sans direction se rejette. CRB 071 l.239, l.319 ; VDM 08 l.345
        if (d.chute.genre === 'impact' || d.chute.genre === 'eruption' || d.chute.genre === 'errance') ouvrirLaDispersion(set, d, get().catalogue);
        else faireTomber(get, set, d, total, 0);
      }
      else if (d.distancePosee !== undefined) faireTomber(get, set, d, total, d.distancePosee * METRES_PAR_UNITE[d.unite]);
      else ouvrirLaDispersion(set, { ...d, direction: total }, get().catalogue);
      return { applique: [] };
    },
    /** L'Imparfaite Mineure est ignorée, et l'objet qui la piège se décharge ; sinon, ou l'objet perdu à la décision, elle se
     *  tire. L'écrit où le Sort s'inscrivait est achevé ou perdu avec elle. ADE II 04 l.450 ; VDM 12 l.79 */
    imparfaiteAIgnorer: (get, set, step, caster) => {
      const ctx = step.incantationImparfaite;
      if (!ctx || !caster || (step.chosen !== 'ignorer' && step.chosen !== 'subir')) return;
      const { catalogue, gameTime, campaignNarratif } = get();
      const charge = step.chosen === 'ignorer' ? objetChargeDe(caster, 'imparfaiteMineureIgnoree', objetDuNarratif(campaignNarratif, catalogue), gameTime) : undefined;
      if (charge) {
        const suites = charge.pouvoir ? payerLUsage(get, set, caster, charge.objet).suites : [];
        const applique: EntreeDuJournal[] = [entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee', ...(charge.pouvoir ? { par: charge.pouvoir.src } : {}) }), ...suites];
        if (ctx.inscription) conclureLInscription(caster, ctx.inscription, true, applique, catalogue);
        return { applique };
      }
      const tirage = tableStep({ ...miscastTableSpec(caster, ctx, `${step.id}-table`, catalogue), meta: step.meta });
      const applique = emitMiscastTriggered(get, set, caster);
      if (ctx.inscription) conclureLInscription(caster, ctx.inscription, false, applique, catalogue);
      return { ...(tirage ? { insert: [tirage], suite: [] } : {}), applique };
    },
    /** La saisie au vol de l'arme désarmée est décidée : saisie, l'arme va à l'attaquant contre son Momentum ; sinon, ou
     *  sans Momentum à la décision, elle vole. CRB 021 l.195 */
    saisieEnLAir: (get, set, step) => {
      const dz = step.meta?.desarmement;
      if (!dz || (step.chosen !== 'saisir' && step.chosen !== 'laisser')) return;
      const attaquant = porteurParId(get(), dz.attaquantId);
      const porteur = porteurParId(get(), dz.porteurId);
      if (!attaquant || !porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      return { applique: desarmer(get, set, attaquant, porteur, dz.arme, step.chosen === 'saisir' && spendableAdvantage(get().battle, attaquant) > 0 ? 'saisie' : 'chute') };
    },
    // LDB 18 l.53, l.55 ; AA 07 l.32
    localisationDuCoup: (get, set, step) => {
      const coup = step.meta?.coupALocaliser;
      if (!coup) return;
      const lieu = localisationTiree(step.table?.result?.id);
      reprendreLeCoup(get, set, coup.mode === 'marin' ? { ...coup, coupDuMarin: toucheLocalisee(coup.coupDuMarin, lieu) } : toucheLocalisee(coup, lieu), []);
    },
    // LDB 14 l.3 ; LDB 18 l.53 ; LDB 46 l.30 ; CRB 038 l.51
    localisationDuCritiqueSansTouche: (get, set, step) => {
      const sec = step.meta?.critiqueSansTouche;
      if (!sec) return;
      const avantLeCoup = reprendreLeCritiqueSuspendu(get, set, step.id);
      const porteur = porteurParId(get(), step.actorId ?? '');
      if (!porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      if (porteur.dead) return;
      const log: EntreeDuJournal[] = [];
      const auteur = sec.attackerId ? porteurParId(get(), sec.attackerId) : undefined;
      const issue = infligerLeCritiqueSansTouche(get, set, porteur, sec, localisationTiree(step.table?.result?.id), log, auteur, avantLeCoup);
      if (issue === MAIN_RENDUE) journaliser(get, set, log, 'critique', { actorId: sec.attackerId ?? '', targetId: porteur.id });
      else cloreLaReprise(get, set, porteur, log, sec.attackerId ?? '');
    },
    /** L'écart de l'Esquive est décidé : la case du sens choisi, relue à la décision. CRB 021 l.616 */
    ecartDeLEsquive: (get, set, step, esquiveur) => {
      const id = step.meta?.esquiveContreId;
      if (typeof id !== 'string' || step.chosen === undefined) return;
      const attaquant = porteurParId(get(), id);
      if (!attaquant || !esquiveur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const choisi = ecartsDeLEsquive(get, attaquant, esquiveur).find(({ sens }) => sens === step.chosen);
      if (choisi) ecarterLEsquiveur(get, set, attaquant, esquiveur, choisi);
      return { applique: [] };
    },
    /** La distance de l'arme désarmée est choisie, ou sa saisie : saisie, elle va au vainqueur ; sinon, au palier de la
     *  direction, l'étape `directionDuDesarmer` la suit, et sans lui elle vole à cette distance dans une direction de la
     *  Dispersion. LDB 10 l.306 */
    // CRB 037 l.45 ; AA 12 l.57
    localisationDeCritique: (get, set, step) => {
      const porteur = porteurParId(get(), step.actorId ?? '');
      if (!porteur || porteur.dead) return {};
      const lieu = localisationTiree(step.table?.result?.id);
      const applique: Applique = [];
      imposerLeCritique(get, set, porteur, lieu, { severite: step.meta?.severite, entree: step.meta?.entree, illusion: step.meta?.illusion }, applique);
      return { applique };
    },
    /** La distance de l'arme désarmée est choisie, ou sa saisie : saisie, elle va au vainqueur ; sinon, au palier de la
     *  direction, l'étape `directionDuDesarmer` la suit, et sans lui elle vole à cette distance dans une direction de la
     *  Dispersion. LDB 10 l.306 */
    issueDuDesarmer: (get, set, step) => {
      const dz = step.meta?.desarmement;
      if (!dz || step.chosen === undefined) return;
      const attaquant = porteurParId(get(), dz.attaquantId);
      const porteur = porteurParId(get(), dz.porteurId);
      if (!attaquant || !porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      if (step.chosen === 'saisir') return { applique: desarmer(get, set, attaquant, porteur, dz.arme, 'saisie') };
      const distance = Number(step.chosen);
      if (!choixDuDesarmer(attaquant, porteur, dz.arme, dz.marge ?? 0, get().catalogue).direction) return { applique: desarmer(get, set, attaquant, porteur, dz.arme, 'chute', { distancePosee: distance }) };
      const cat = get().catalogue;
      const direction = choiceStep({
        id: idDansLaSequence(get, 'directionDuDesarmer'), kind: 'directionDuDesarmer', label: tr('step.directionDuDesarmer', { item: dz.arme.label }), actorId: attaquant.id,
        options: directionsQuiDecalent(cat).map((n) => {
          const r = rangeeDeDispersion(n, cat);
          return { key: String(n), label: dataLabel(libelleDeValeur(dir8Schema, DELTA_DIR8[`${r.dx},${r.dy}`])) };
        }),
        defaultChoice: String(directionQuiEloigne(get, attaquant, porteur, distance)),
        meta: { desarmement: { ...dz, distance } },
      });
      return direction ? { insert: [direction] } : undefined;
    },
    // LDB 48 l.147-149 ; CRB 071 l.237-239
    guidageDeLImpact: (get, set, step) => {
      const zoneId = step.meta?.zoneDImpact;
      if (!zoneId || !estJete(step.result)) return;
      const choix = guiderLImpact(get, set, zoneId, step.result.sl);
      return { applique: [], ...(choix ? { insert: [choix] } : {}) };
    },
    // LDB 48 l.147 ; CRB 071 l.239
    pointDImpact: (get, set, step) => {
      const zoneId = step.meta?.zoneDImpact;
      if (!zoneId || step.chosen === undefined) return;
      const [x, y] = String(step.chosen).split(',').map(Number);
      faireTomberLImpact(get, set, zoneId, { x, y });
      return { applique: [] };
    },
    /** La direction de l'arme désarmée est choisie : elle tombe à la distance et dans la direction choisies. LDB 10 l.306 */
    directionDuDesarmer: (get, set, step) => {
      const dz = step.meta?.desarmement;
      if (!dz || dz.distance === undefined || step.chosen === undefined) return;
      const attaquant = porteurParId(get(), dz.attaquantId);
      const porteur = porteurParId(get(), dz.porteurId);
      if (!attaquant || !porteur) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      return { applique: desarmer(get, set, attaquant, porteur, dz.arme, 'chute', { distancePosee: dz.distance, direction: Number(step.chosen) }) };
    },
    /** Le dé `nombre` de l'op `attaquesSubies` est tombé (lancé ou POSÉ) : la série s'ouvre sur le héros de l'étape ou
     *  le membre de l'équipage de son `meta` (`ouvrirLaSerieSubie`) et garde la suite de l'étape. Héros
     *  introuvable = conséquence PERDUE : elle se DIT (patron `chuteDe`). */
    nombreDAttaquesSubies: (get, set, step, heros) => {
      const op = step.meta?.attaquesSubies?.[0];
      if (!op || !step.de?.result) return;
      const poste = step.meta?.posteDuMembre;
      const cible: CibleDeLaSerie | undefined = poste ? { poste } : heros && { heros };
      if (!cible) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      jouerFlowEntier(ouvrirLaSerieSubie(get, set, cible, op, step.de.result.total, step.meta?.apresSuite));
      return { applique: [], suite: [] };
    },
    /** Le nombre de projectiles de la volée est tombé, le tir compris : les autres se résolvent. ADE II 04 l.287 */
    nombreDeLaVolee: (get, set, step) => {
      const q = step.meta?.volee;
      if (!q || !step.de?.result) return;
      jouerFlowEntier(jouerLApresCoup(get, set, { ...q, suite: { ...q.suite, volee: { restantes: step.de.result.total - 1 } } }) ? MAIN_RENDUE : undefined);
      return { applique: [] };
    },
    /** La cible du projectile suivant de la volée est désignée. ADE II 04 l.287 */
    cibleDeLaVolee: (get, set, step) => {
      const q = step.meta?.volee;
      if (!q || step.chosen === undefined) return;
      const tireur = porteurParId(get(), q.attackerId);
      const cible = porteurParId(get(), step.chosen);
      if (!tireur || !cible) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      jouerFlowEntier(tirerDeLaVolee(get, set, tireur, cible, q) ? MAIN_RENDUE : undefined);
      return { applique: [] };
    },
    /** La munition retrouvée intacte gît à la case de la cible manquée. ADE II 04 l.278 */
    recuperationDeMunition: (get, set, step) => {
      const perdue = step.meta?.munitionPerdue;
      if (perdue && step.result?.success) lacherAuSol(get, set, perdue.objet, perdue.pos);
      return { applique: [] };
    },
    /** Applier UNIQUE de l'étape « Blessure critique » (#1426) : le Critique est celui que le PLI post-dé a
     *  posé (ou celui du mint quand aucune table n'est déclarée). L'étape offrait-elle ses voies ?
     *   · OUI — « Subir » applique le Critique montré, « Dévier » l'ignore (−1 PA) : `resolveDeviation` ;
     *   · NON — le Critique est subi, et sa RÉVÉLATION reste DUE (aucune fenêtre ne l'a montrée) : la
     *     reprise part sans `deviation` tranchée, ce qui laisse le chemin normal la produire.
     *  `resume:false` → la reprise de l'IA part de la FERMETURE de séquence (`jetValider('cascade')`, la sortie du bilan
     *  → `resumeSuspendedAI`). Le reste de l'attaque re-déclenché APPEND ses conséquences à la séquence
     *  (préservées par le liveMerge de commitStep). */
    deviation: (get, set, step) => {
      const dev = step.deviation;
      // Le pli n'a pas posé le Critique : sa cible est introuvable, la conséquence se DIT (patron `sauvegarde`).
      if (!dev) return step.critSeverity ? { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] } : undefined;
      // Les faits de la Blessure critique de rang k vont à l'étape de la fenêtre k, que sa prévision annonçait
      // (`faitsPrevusDuCritique`) : celle-ci, ou une fenêtre d'avant, validée sans rien appliquer.
      const parRang = recueillirLaReprise(() => {
        if (!step.options && dev.mode !== 'self') reprendreLeCoup(get, set, dev, [...dev.decides, { crit: dev.crit, etape: step.id }]);
        else resolveDeviation(get, set, step.id, dev, step.chosen === 'devier');
      });
      const rang = dev.mode === 'self' ? 0 : dev.decides.length;
      const faits = parRang[rang] ?? [];
      const avant = dev.mode === 'self' ? [] : dev.decides.flatMap((d, k) => (d.etape && parRang[k]?.length ? [[d.etape, parRang[k]] as const] : []));
      if (!faits.length && !avant.length) return undefined;
      // La reprise a journalisé ses faits à leur application : l'étape les montre.
      return {
        ...(faits.length ? { applique: entreesDesFaits(get(), faits), dejaDites: true as const } : {}),
        ...(avant.length ? { faitsDesEtapesValidees: Object.fromEntries(avant) } : {}),
      };
    },
    ventsDuLancement: (get, set, step) => {
      const pc = get().pendingCast;
      const roll = step.table?.result?.roll;
      if (pc && roll != null) set({ pendingCast: { ...pc, vents: { roll, mod: windsModFromRoll(roll, get().catalogue) } } });
      return undefined;
    },
    /**
     * La LIGNE tirée (`result.id` via le dé posé, jamais un re-lookup local) résout le contrecoup. Une
     * ligne à RELANCE n'applique RIEN : elle INSÈRE les étapes des lancers suivants (`relance`), pilotables à leur
     * tour, chez qui un dé effectif d'au moins `relancerDes` insère une étape de plus sur la même table ; la table qui
     * relance `sansRemplacement` n'en remplace plus aucune pour toute la descendance. LDB 46 l.54-55 ; EERC 022 l.48-60
     */
    tableDIncantationImparfaite: (get, set, step, caster) => {
      const ctx = step.incantationImparfaite;
      const table = step.table;
      const rolled = table?.result;
      if (!ctx || !table || !rolled || !caster) return;
      const catalogue = get().catalogue;
      // CRB 072 l.81
      if (ctx.composantJusqua !== undefined && ctx.severity !== 'colere') {
        const { composantJusqua, ...sansComposant } = ctx;
        const due = rolled.roll <= composantJusqua ? componentDowngrade(ctx.severity) : ctx.severity;
        if (due === null) return { applique: [entreeDeSansObjet(nomDe(caster), { motif: 'imparfaiteAbsorbee' })] };
        if (due !== ctx.severity) {
          const etape = tableStep(miscastTableSpec(caster, { ...sansComposant, severity: due, jetImpose: rolled.roll }, `${step.id}-composant`, catalogue));
          return { ...(etape ? { insert: [etape] } : {}), applique: [entreeDEtapeDuSort({ etape: 'imparfaiteDegradee', lanceur: { id: caster.id, nom: nomDe(caster) } })] };
        }
      }
      const m = rollMiscast(ctx.severity, liveSinPoints(caster, ctx.severity), domaineDuContrecoup(caster, ctx, catalogue), { tableId: table.tableId, roll: rolled.roll, mod: ctx.mod }, catalogue);
      // GARDE DE LIGNE : le moteur doit retomber sur la ligne AFFICHÉE par le résolveur d'étape. Les deux
      // lisent le même compteur vivant ; s'il bougeait entre le dé et la validation, on appliquerait une
      // autre ligne que celle montrée — ça s'arrête ici, ça ne se subit pas en silence.
      if (m.tirage.rangee.id !== rolled.id) {
        throw new Error(`Imparfaite : la ligne appliquée (« ${m.tirage.rangee.id} ») n'est pas celle affichée (« ${rolled.id} », dé ${rolled.roll}→${rolled.die}) — le modificateur a bougé entre le jet et sa validation.`);
      }
      const aRelancer = ctx.relancerDes !== undefined && rolled.die >= ctx.relancerDes;
      if (aRelancer || m.relance) {
        // Le JET de cette étape compte pour la Corruption de Sorcellerie même s'il ne fait que relancer
        // (LDB 49 l.5, verbatim au site de `finishMiscast`) : par JET, pas par Imparfaite résolue.
        const corruption = sorceryCorruption(get, set, caster, ctx);
        set(touchActors(get()));
        // Les lancers d'une relance ne portent ni le +10 de Péché (la Colère ne relance jamais), ni le modificateur de l'étape. CRB 070 l.184
        const { mod: _mod, ...sansMod } = ctx;
        // La suite de l'étape passe au dernier lancer de sa relance.
        const relance = (over: Partial<PendingMiscastStep>, suffixe: string, meta = step.meta) =>
          tableStep({ ...miscastTableSpec(caster, { ...sansMod, ...over }, `${step.id}-${suffixe}`, catalogue), meta });
        // Un mint qui REFUSE n'insère rien (politique de la porte : DEV throw, PROD dégradé) — le canal
        // `insert` ne porte donc que les étapes réellement montées.
        const sortie = (insert: readonly (BuiltCascadeStep | undefined)[]) =>
          ({ insert: insert.filter((s): s is BuiltCascadeStep => !!s), suite: [], ...(corruption.length ? { applique: corruption } : {}) });
        if (aRelancer || !m.relance) return sortie([relance({}, 'relance')]);
        const { gravite = ctx.severity, fois = 1, relancerDes, sansRemplacement } = m.relance;
        // CRB 070 l.184
        const exces = ctx.mod && gravite !== ctx.severity ? rolled.die - 100 : 0;
        const over: Partial<PendingMiscastStep> = {
          severity: gravite, relancerDes, ...(exces > 0 ? { jetImpose: Math.min(100, exces) } : {}),
          ...(sansRemplacement ? { sansRemplacement: [...(ctx.sansRemplacement ?? []), table.tableId] } : {}),
        };
        return sortie(Array.from({ length: fois }, (_, k) => relance(over, fois === 1 ? gravite : `${gravite}-${k}`, k < fois - 1 ? { differeLaSuite: true } : step.meta)));
      }
      const lie = lierLaSuite(get, set, { verbe: 'denouerLeContrecoup', contrecoup: ctx, resultat: contrecoupALier(m), label: refLabel(m.tirage.rangee.category, { id: m.tirage.rangee.id }, undefined, catalogue) });
      if (lie === MAIN_RENDUE) return;
      const fin = denouerLeContrecoup(get, set, lie);
      // Le dénouement est au journal (`finishMiscast`) ; l'étape de révélation le montre quand elle est poussée.
      return fin.affichee ? undefined : { applique: fin.applique, dejaDites: true };
    },
    /** Conséquence d'une RANGÉE de bande `maladieDeFinDeCombat` (LDB 18/20) : Test de Contraction RÉSOLU →
     *  échec = contracte la maladie (`applyContraction`). La maladie et l'incubation « Instantanée »
     *  (Contagieux) sont lues dans la charge de rangée, la bande portant l'entrée de règle commune. */
    maladieDeFinDeCombat: bandeDeFinDeCombat((get, set, _band, row, hero, meta) => {
      const disease = typeof meta.disease === 'string' ? meta.disease : undefined;
      if (!disease) return [];
      return avecLesTemps(get, set, (ouvrir) => applyContraction(hero, disease, row.result!.success, ouvrir, dayIndex(get().gameTime), { ...(meta.instant === true ? { instant: true } : {}), ...(meta.transmetteur ? { transmetteur: meta.transmetteur } : {}) }, get().catalogue));
    }),
    /** Conséquence d'une RANGÉE de bande `corruptionDeFinDeCombat` (LDB 19) : Test `influences-corruptrices` RÉSOLU →
     *  `corruptionGain` selon le Degré et le DR, puis `gainCorruption` (seuil/mutation via sa propre
     *  modale, mise en file quand le slot est déjà pris). */
    corruptionDeFinDeCombat: bandeDeFinDeCombat((get, set, band, row, hero, meta) => {
      if (!meta.level || !recoitLaCorruption(hero, get().catalogue)) return [];
      // #5790 : le Degré affronté est la situation de la bande, que sa rangée ou sa trace dit.
      const gain = gainDeLaRangeeDExposition(band, row, get().catalogue);
      return gain > 0 ? gainCorruption(get, set, hero, gain) : [];
    }),
    /** Applier muet de l'étape d'affichage du Piège-lame : `applyBladeTrap` a appliqué et journalisé la conséquence,
     *  que l'étape montre. */
    issueDuPiegeALame: () => {},
    /** Applier de l'étape de CHOIX « piège-lame ». « Coup Critique » inflige le critique normal sur sa défense. Piéger
     *  sous `opposeDeForce` route un Test opposé de Force (le défenseur jette, l'attaquant oppose sa Force, le DR de la
     *  défense `defSL` s'ajoute au jet du défenseur), dont la victoire porte l'op `breakBlade`. Piéger sous `arrachement`
     *  arrache la lame sans Test (`applyBladeTrap`), saisie au vol si l'option le dit ; l'option qui tente la brisure route
     *  d'abord un Test de Force Très difficile, `defSL` en bonus de DR, dont les deux branches portent `breakBlade` et
     *  dont l'issue fait la brisure. Les Tests sont CADENCE-AWARE (`runCombatFlow`). LDB 62 l.278-280 ; LDB 14 l.3 ;
     *  CRB 086 l.270-272 */
    piegeALame: (get, set, step) => {
      const pbt = step.piegeLame;
      if (!pbt) return;
      const avantLeCoup = reprendreLeCritiqueSuspendu(get, set, step.id);
      const defender = porteurParId(get(), pbt.defenderId);
      const attacker = porteurParId(get(), pbt.attackerId);
      if (!defender || !attacker) return { applique: [entreeDeConsequencePerdue({ libelle: dataLabel(step.label) }, 'cible')] };
      const parade = defender.weapons.find((w) => w.uid === pbt.parryWeaponUid);
      if (step.chosen === 'critique') {
        const lines = [entreeDeGeste({ id: defender.id, nom: nomDe(defender) }, { verbe: 'placerUnCritique', cible: { id: attacker.id, nom: nomDe(attacker) }, circonstance: 'enDefense' })];
        applyCoupCritiqueSec(get, set, attacker, pbt.roll, 'double', { attackerId: defender.id, weapon: parade?.label ?? 'arme', weaponObj: parade }, lines, defender, avantLeCoup);
        journaliser(get, set, lines, 'information', { actorId: defender.id, targetId: attacker.id });
        set(touchActors(get()));
        bus.emit(EVT.SCENE_DIRTY);
        checkBattleOver(get, set);
        return;
      }
      if (isOutOfAction(attacker, get().catalogue)) return;
      const cat = get().catalogue;
      const stake = combatStakeRef('piege-lame-force', undefined, cat);
      const breakBlade: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'breakBlade' }] } };
      if (hasBladeTrap(parade, cat) === 'arrachement') {
        const saisie = step.chosen === 'saisir' || step.chosen === 'saisirEtBriser';
        const bt: BladeTrapFreeze = { attackerId: attacker.id, weaponUid: pbt.weapon.uid!, mode: { regime: 'arrachement', saisie, brisure: false } };
        if (step.chosen === 'briser' || step.chosen === 'saisirEtBriser') {
          runCombatFlow({ get, set, target: defender, caster: attacker, label: 'Piège-lame', piegeALame: bt },
            testFlow<Effect>({ characteristic: 'force', difficulty: 'tresDifficile', label: 'Piège-lame', stake, bonusSL: pbt.defSL }, breakBlade, breakBlade));
          return;
        }
        nePeutPasDifferer(applyBladeTrap(get, set, defender, bt, 0), 'Piège-lame sans Test de brisure');
        return;
      }
      const bt: BladeTrapFreeze = { attackerId: attacker.id, weaponUid: pbt.weapon.uid!, mode: { regime: 'opposeDeForce' } };
      // `defenderMustWin` : le piégeur est le jeteur de ce Test, la lame ne s'arrache qu'à SA victoire. LDB 62 l.280
      runCombatFlow({ get, set, target: defender, caster: attacker, label: 'Piège-lame', piegeALame: bt },
        testFlow<Effect>({ characteristic: 'force', label: 'Piège-lame', stake, bonusSL: pbt.defSL, opposed: { attacker: 'force', defenderMustWin: true } }, breakBlade, EMPTY_FLOW));
    },
    /** Applier de BANDE de Psychologie de combat : la déclaration de règle est celle de l'ÉTAPE, la
     *  conséquence se joue RANGÉE PAR RANGÉE (résultat, charge utile et Détermination du porteur), et
     *  chaque verdict reste SUR SA rangée (le portrait attribue) — jamais un agrégat (`aggregate:'none'`). */
    psychologieDeCombat: (get, set, step) => {
      const cp = step.psychologieDeCombat;
      if (!cp || !step.participants) return;
      for (const part of step.participants) {
        const hero = porteurParId(get(), part.id);
        if (!hero || !part.result) { part.outcome = []; continue; }
        journaliserPsy(get, set, hero, cp.kind, denouerLaRangee(part, resolveCombatPsychRow(get, set, hero, cp, psychRowMeta(part), part.result, !!part.immune)).map((l) => l.entree));
      }
      set(touchActors(get()));
      return {};
    },
    /** ADE3 70 l.49 : la bête qui survit à son maître dépense un Point de Destin, sort de la rencontre et quitte le groupe. */
    destinDeLaSurvivante: (get, set, step, bete) => {
      if (!bete || bete.dead || step.chosen !== 'esprit') return;
      const depense = varierLaReserve(bete, 'fate', -1);
      if (!depense) return;
      const applique: Applique = [entreeDeFait(bete, depense)];
      if (inBattleId(get().battle, bete.id)) sortirDeLaRencontre(bete, 'destin', null, applique, get().catalogue);
      set(touchActors(get()));
      applique.push(...detruireLaPossession(get, set, bete.id, { libelle: tr('opt.espritDeLaNature') }));
      return { applique };
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  plis: {
    /**
     * PLI POST-DÉ de l'étape « Blessure critique » (#1426) — le dé de l'étape EST le dé naturel du Critique :
     * le moteur en fait la ligne AU MOMENT où le dé tombe (`resolveCritique` en `forcedRoll`, qui prime sur
     * `twice`), et le résultat est POSÉ sur l'étape. Il ne peut pas être re-dérivé au rendu : `resolveCritique`
     * consomme du RNG (amputation, relances) même sous dé posé, donc chaque redessin donnerait une autre
     * Blessure. C'est un pli IMPUR : le site unique de pose le MÉMORISE par valeur de dé sur l'étape
     * (`tableStepResolved`), de sorte qu'explorer les poses puis revenir sur un dé déjà vu rend LE MÊME
     * Critique. La révélation riche n'est portée par l'étape QUE si une décision y est offerte (le Critique
     * s'y lit pour choisir) ; sans options, elle reste due au chemin normal, après application.
     */
    deviation: (step, get) => {
      const p = step.critSeverity;
      const rolled = step.table?.result;
      if (!p || !rolled) return step;
      const s = get();
      const target = porteurParId(s, p.targetId);
      if (!target) return step;
      const crit = resolveCritique(jeuDeCritique(!!p.twice, s.catalogue), target, p.location, battleRng(), { overkill: p.overkill, severite: p.severite, forcedRoll: rolled.roll }, s.catalogue);
      const reveal = previewCritEntry(target, crit, p.origine, { attackerId: p.attackerId, weapon: libelleDuCoup(p) });
      const { attackerId, targetId, decides, location: _lieu, overkill: _depassement, origine: _origine, twice: _twice, severite: _severite, ...coup } = p;
      const dev: PendingDeviation = { ...coup, attackerId, targetId, crit, decides, reveal, resumeAfter: true };
      return { ...step, deviation: dev, ...(step.options ? { reveal } : {}) };
    },
  } satisfies PartDeTable<'plis', typeof PLIS>,
  critiques: {
    [FOCALISATION_KIND]: (s, step, cat) => estJete(step.result) && critiqueDeLaFocalisation(s, { ...step, result: step.result }, cat).isCritical,
  } satisfies PartDeTable<'critiques', typeof CRITIQUES>,
  annonces: {
    /** La reprise de la Fuite, puis les États Brisés qu'elle pose (`completeFlee`), joués sur une copie du fuyard. */
    mouvementDeFuite: (s, step, cat) => {
      const f = step.fuite;
      const fuite = f && laFuite(s, f.moverId, f.foeId);
      if (!fuite) return [];
      const brise = sansReactionAuxEtats(() => poserLeBrise(structuredClone(fuite.mover), f.broken, cat));
      return [entreeDeGeste({ id: fuite.mover.id, nom: nomDe(fuite.mover) }, { verbe: 'seDesengager', voie: 'fuite', cible: { id: fuite.foe.id, nom: nomDe(fuite.foe) } }), ...brise];
    },
    jetDeMaladresse: faitsPrevusDeLOups,
  } satisfies PartDeTable<'annonces', readonly ['mouvementDeFuite', 'jetDeMaladresse']>,
  tablesTirables: {},
  famillesTirables: [
    memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
      tablesDesCritiquesDuLivreDeBase(cat).map(({ localisation: key, jeu }) => {
        const rows = critTableRows(jeu, key, cat);
        return [tableDeSeverite(jeu, key, cat), {
          label: stepDetail(tr('step.blessuresCritiques'), dataLabel(libelleDeValeur(critTableSchema, key))),
          get die() { return critiqueDie(jeu, key, cat); },
          rows,
          lines: (die) => [findTableEntry(rows, die).label],
          entryCategory: critEntryCodexCategory(key, jeu, cat),
        }];
      }),
    )),
    memoParIdentite((cat: Catalogue) => {
      const tables = new Map<string, TableStepDef>();
      const structure = documentDesCritiquesDeStructure(cat);
      if (structure) {
        const rows = tableDesCritiquesDeStructure(cat);
        tables.set(STRUCTURE_CRIT_TABLE, {
          label: dataLabel(structure.label),
          die: structureCriticalsDie(cat),
          rows,
          lines: (die) => [findTableEntry(rows, die).label],
          entryCategory: CATEGORIE_DES_CRITIQUES_DE_STRUCTURE,
        });
      }
      if (porteLesIncidentsDeSalve(cat)) {
        const rows = collectionDuCatalogue('artilleryMisfire', cat);
        tables.set(TABLE_SALVE_MISFIRE, {
          label: tr('step.salveMisfire'),
          get die() { return artilleryMisfireDie(cat); },
          rows,
          lines: (die) => [findTableEntry(rows, die).label],
          entryCategory: 'artilleryMisfire',
        });
      }
      if (cat['oups.json']) {
        const incident = tableDIncidentDeTir(cat);
        for (const { id, label, die, rows } of [
          { id: 'oups', label: documentDesOups(cat).label, die: oupsDie(cat), rows: oupsTable(cat) },
          ...(incident ? [{ id: 'incidentDeTir', label: tr('step.incidentDeTir'), die: deDeLaTableTiree(incident), rows: incident.entries }] : []),
        ]) tables.set(id, { label: dataLabel(label), die, rows, lines: (jet) => [findTableEntry(rows, jet).label], entryCategory: 'oups' });
      }
      return tables;
    }),
    memoParIdentite((cat: Catalogue) => {
      const vents = documentDesVents(cat);
      if (!vents) return new Map<string, TableStepDef>();
      const { id, label } = vents;
      const rows = collectionDuCatalogue('ventsTourbillonnants', cat);
      return new Map<string, TableStepDef>([[id, {
        label: dataLabel(label), die: deDesVents(cat), rows, lines: (die) => [findTableEntry(rows, die).label], entryCategory: 'ventsTourbillonnants',
      }]]);
    }),
    memoParIdentite((cat: Catalogue) => new Map<string, TableStepDef>(
      miscastTables(cat).map((table) => {
        const rows = miscastTableRows(table.id, cat);
        return [table.id, {
          label: table.label,
          die: miscastDie(table.id, cat),
          rows,
          lines: (die) => [findTableEntry(rows, die).label],
          ...(table.gravite === 'colere' ? { modVivant: (_s: Jeu, lanceur: Combatant) => liveSinPoints(lanceur, 'colere') * 10 } : {}),
          entryCategory: CATEGORY_BY_SOURCE_KIND.imparfaite,
        }];
      }),
    )),
  ],
  clotures: {
    apresCoup: (get, set, c) => { jouerFlowEntier(jouerLApresCoup(get, set, c.queue) ? MAIN_RENDUE : undefined); },
    poursuivreLesFrappes: (get, set, c) => poursuivreLesFrappes(get, set, c.file),
    denouerLeContrecoup: (get, set, c) => { denouerLeContrecoup(get, set, c); },
    completerLaFuite: (get, set, c) => { completeFlee(get, set, c.moverId, c.foeId, c.brises); },
    acheverLaTraction: (get, set, { attackerId, cibleId, def }) => {
      const attacker = porteurParId(get(), attackerId), cible = porteurParId(get(), cibleId);
      if (!attacker || !cible) { journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(def.label) }, 'cible')], 'information'); return; }
      journaliser(get, set, acheverLaTraction(get, set, attacker, def, cible), 'attaque', { actorId: attacker.id });
      set(touchActors(get()));
      bus.emit(EVT.SCENE_DIRTY);
    },
    // Clôture `reprendreFlowDeCombat` (#2689) : `combatEffects` ne peut pas importer `combat/triggeredTest`
    // (cycle) ; elle s'enregistre donc ICI, où `combatEffects` est entièrement initialisé.
    reprendreFlowDeCombat: (get, set, c) => {
      const { label } = c;
      // Cible ou coque disparue : CE maillon est perdu et se DIT (applier `operationsDe`) ; les suivants jouent.
      const cible = actorIn(get(), c.cibleId);
      if (!cible) { journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(label) }, 'cible')], 'information'); return; }
      const opsCtx = ctxRepris(get, set, c.ctx);
      if (!opsCtx) { journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(label) }, 'navire')], 'information'); return; }
      runCombatFlow({ get, set, target: cible, caster: opsCtx.caster ?? cible, label, opsCtx, ...(c.freeAttack ? { freeAttack: c.freeAttack } : {}) }, c.flow);
    },
    cloreLeCritique: (get, set, c) => {
      const cible = actorIn(get(), c.cibleId);
      if (!cible) { journaliser(get, set, [entreeDeConsequencePerdue({ libelle: dataLabel(c.label) }, 'cible')], 'information'); return; }
      const log: EntreeDuJournal[] = [];
      finirLeCritique(get, set, cible, c, log);
      journaliser(get, set, log, 'information');
      set(touchActors(get()));
    },
    ouvrirEcranDeVictoire: (get, set, c) => {
      set({
        pendingVictory: {
          ...c.ecran,
          destinataires: {},
          xp: Object.fromEntries(herosPlaces(get()).flatMap((h) => {
            const avant = c.xpAvant[h.id];
            const gain = avant === undefined ? 0 : (h.xp ?? 0) - avant;
            return gain > 0 ? [[h.id, gain]] : [];
          })),
          gold: fromBrass(Math.max(0, toBrass(partyMoneyTotal(get)) - c.laitonAvant)),
        },
      });
    },
  },
  // Effet d'auteur `castSpell` (#98, scene.ts) : EN COMBAT, route par CE flux standard — enregistré ici
  // (pas dans combatEffects.ts, module FEUILLE qui n'importe rien de combatFlow).
  lancerLeSort: castSpell,
  lancerLeSortGaranti,
  // Câble la conséquence POST-TOUCHE (entraînement de la Langue) dans le résolveur feuille (inversion de
  // dépendance : combatManeuvers reste sans import de combatFlow). Enregistré à l'import, comme les appliers.
  apresToucheDeManoeuvre: jouerLApresToucheDeManoeuvre,
} satisfies FragmentDeTables;
