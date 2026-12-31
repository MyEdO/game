/**
 * LE VOCABULAIRE DES RÈGLES : ce que la surface du noyau (`./index.ts`) sert à un hôte
 * du moteur et des données, sans l'orchestration. Chaque nom vient du module qui le déclare.
 */
export {
  AVAILABILITIES,
  CHAR_KEYS,
  DIFFICULTE_PAR_DEFAUT,
  DIFFICULTY_NAMES,
  libelleDeDifficulte,
  LOCALISATIONS_DE_COUP,
  locationLabel,
  type Difficulty,
  type EffectSource,
} from '../engine/types';
export { refusDeRecuperation } from '../engine/rest';
export { adresseDeCreation } from '../engine/adresseDeCreation';
export { REGLE_DES_GAGES, type CodexTarget } from '../engine/ruleRefs';
export { elanDe, libelleDElan, libelleDeLUnite, uniteDElan, type UniteDElan } from '../engine/elan';
export {
  argentEnMots,
  avecLeMontant,
  enCo,
  formatMoney,
  formuleDeRevenus,
  fromBrass,
  libelleDuStatut,
  PA_PER_CO,
  spellMoney,
  toBrass,
  type Money,
  type Status,
} from '../engine/money';
export { actorStatus } from '../engine/social';
export { joursALaTable, rationCount, vivresAssuresParmi } from '../engine/provisions';
export { isPrayerFamily } from '../engine/combatFeatures/types';
export { designeDe } from '../engine/equipageDEtape';
export { seuilDePerteBancaire, tauxDInteretBancaire } from '../engine/apprentissage';
export { nomDeLObjetOuvre } from '../engine/ouvrages';
export { uniteDeScore } from '../engine/tavernGame';
export { EMPTY_FLOW } from '../engine/flowCore';
export type { ConditionCondCtx } from '../data/schemas/grammaire/campagne';
export {
  nomDeSource,
  estUnBien,
  estUnGain,
  faitsDe,
  gainsSommes,
  surUnePieceDArmure,
  type DureeDuFait,
  type Acquis,
  type FaitApplique,
  type ObjetPossede,
  type FaitDeBlessures,
  type EtapeDeConvalescence,
  type FaitDeSequelle,
  type FaitDeDureeDeMaladie,
  type FaitDIvresse,
  type ChampDeReserve,
  type FaitDEtat,
  type FaitDObjet,
  type IssueDObjet,
  objetPossede,
} from '../engine/faits';
export { libelleDeSequelle } from '../engine/evolutionDesTraumas';
export { traumaFicheById } from '../engine/trauma';
export { idDeLaStructure } from '../engine/structures';
export { noeudsDuLieu } from '../engine/factions';
export { rangeeDIvresse } from '../engine/drunkenness';
export {
  entreeDeNarration,
  type CampDuJet,
  type ContexteDuJet,
  type Designe,
  type FaitRevele,
  type IntentionRevelee,
  type LieuRevele,
  type MaleficeRevele,
  type MortRevelee,
  type EntreeDuCoup,
  type EntreeDuJournal,
  type SujetDeRumeur,
  type EtapeDuSort,
  type EtenduAcheveParUnFait,
  type FaitDuTour,
  type CompteDeFlux,
  type EffetDeBataille,
  type GesteJoue,
  type JalonDeFlux,
  type Piste,
  type RecapTone,
  type SourceDuFait,
  type SujetDuCamp,
} from '../engine/journal';
export { type RaisonDuRefus, type FaitDuGrappin } from '../engine/raisonsDuRefus';
export { LIBELLE_DE_GRAVITE, type TirageDeFiasco } from '../engine/miscast';
export { findCritEntrySuffered, type CritiqueDuCombattant } from '../engine/critical';
export { critiquesEnVigueur, entreeDuCritiqueDeNavire, estRafistole } from '../engine/critiquesAuRegistre';
export type { CritiqueDuNavire } from '../engine/shipCritical';
export type { CritiqueDeStructure } from '../engine/structureCritical';
export { sizeGap } from '../engine/size';
export { sizeCategorySchema } from '../data/schemas/grammaire/valeurs/profil';
export type { IncidentDuCoup, ToucheDuCoup } from '../engine/modeDeCombat';
export type { IssueDuCamp, IssuesDesCamps } from '../engine/toucheResolue';
export { strandingPenalty } from '../engine/seaPerils';
export { formatSpellDuration, formatSpellRange, formatSpellTarget } from '../engine/spellRangeFormat';
export {
  aubeApresNuits,
  campaignStart,
  dawnMinute,
  dayIndex,
  dayPhase,
  formatImperial,
  formatJourImperial,
  heureImperiale,
  jourImperial,
  joursParSemaine,
  MINUTES_PER_DAY,
  toDate,
  type DayPhaseId,
  type ImperialDate,
} from '../engine/clock';
export { libelleDeDistance, travelModeLabels } from '../engine/travel';
export { allureLabel } from '../engine/mountTravel';
export { clockLabel } from '../engine/duration';
export { currentSeason } from '../engine/travelStages';
export { dailyWaterLitres, type WindDirection } from '../engine/navigationAuVent';
export { AXES_DU_CIEL, degresDeLAxe, libelleDuCiel, type CielDeMer } from '../engine/ciel';
export { riverForceLabel } from '../engine/riverNavigation';
export { isEngagedWith } from '../engine/engagement';
export {
  etatDeLaJauge,
  jaugesTenues,
  palierDeLaJauge,
  sureteDe,
} from '../engine/jauges';
export { ficheDeLaCoque } from '../engine/navalTraits';
export {
  hashSeed,
  makeRNG,
  type RNG,
  rollDice,
  roll,
} from '../engine/dice';
export { chebyshev } from '../engine/grid';
export { hasCondition, isActionLocked } from '../engine/conditions';
export { hasTalent } from '../engine/canauxDeMagie';
export { isOutOfAction, limiteDeCritiques, raisonVerrouDe, raisonVerrouEtat } from '../engine/poseDesEtats';
export { refusDeDetermination } from '../engine/porteeDUnTest';
export { modeleDe, type Coeur } from '../engine/modeleDeProgression';
export { casesDuNiveau } from '../engine/casesDeCarriere';
export { domainesPratiques, spellCost, talentOuvre } from '../engine/grimoire';
export { spellSupportOf } from '../engine/spellspec';
export { castingKindOf } from '../engine/combatFeatures/dispatch';
export { reloadProgressOf } from '../engine/weaponLoad';
export { peutTenter, testValue, type TestDesigne } from '../engine/skills';
export { cibleDuJetDeCombat, cibleDuTest, auDRRequis, libellesDesDifficultes } from '../engine/tests';
export { type VerdictDuJet } from '../engine/paliersDeTest';
export { TIME_COST } from '../engine/timeCost';
export { chargeSurLeMouvement, encumbrancePenalties, palierDEncombrement } from '../engine/encumbrance';
export { penalitesEnVigueur } from '../engine/wearPenalty';
export { consommableDe, isConsumable } from '../engine/consumables';
export { effectiveWeaponDamage } from '../engine/weaponDamage';
export { ZONES_D_ARMURE } from '../engine/classementDeTrait';
export { armourCastDRPenalty, priestCult, ventDuDomaine } from '../engine/canauxDeMagie';
export { leDieuReprouveLePort } from '../engine/magic';
export { dureJusquALaMort, formatDiseaseTime, sansEcheance } from '../engine/disease';
export { avecSesLocalisations, corruptionThreshold } from '../engine/corruption';
export { HEAL_SKILL, actesDeSoin, libelleDeLActe, retraitParSoins, type HealMode } from '../engine/healing';
export type { QualiteDeRepos } from '../data/schemas/grammaire/valeurs/enums';
export type { Prix, PrixSansTirage, SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
export { memeSpecialisation, refCouvre, type RefASpecialisation, type RefDesignee } from '../data/schemas/grammaire/ref';
export { rangDeLEmplacement } from '../data/schemas/grammaire/avancement';
export { champsDeChoix, parAdresse } from '../data/schemas/grammaire/choixDeCreation';
export { quantiteImprimee } from '../data/schemas/grammaire/ficheDeHeros';
export { parserSousCatalogue } from '../data/schemas/catalogue/references';
export { fluxDeCreation, skillCharacteristicById } from '../engine/character';
export { ETATS_HORS_DE_COMBAT } from '../engine/etatsHorsDeCombat';
export { libelleDeCouleur, tableDeTalents } from '../data/schemas/catalogue/creation';
export type { FlowDeScene } from '../data/schemas/defs-scenes/effets';
export { HORS_DE_LA_FICHE_DE_HEROS } from '../data/schemas/defs-scenes/scene';
export { estLigneDeTable } from '../data/schemas/source/decoupe/bloc';
export { parseTable } from '../data/schemas/source/decoupe/table';
export type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
export {
  advancementLabel,
  bandesDe,
  byId,
  careerLabelFor,
  conditionLabel,
  diseaseLabel,
  findQualityById,
  findSpeciesById,
  findTrappingById,
  idDObjet,
  races,
  skills,
  symptomLabel,
  testSkillLabel,
  trappingsEnVente,
  trappingsInstanciables,
  weaponGroups,
  type PorteurDeSexe,
  findSpellById,
  lightLevels,
  lightTones,
  libelleDeLaCible,
  refLabel,
} from '../data';
export { ammoFamily, chargeLArme } from '../engine/items/munitions';
export { contexteDeNaissanceDObjet } from '../engine/items/naissance';
export { qualitesSues } from '../engine/items/connaissance';
export { passifsDeLaFiche } from '../engine/qualities/dispatch';
export { COUCHES_D_ARMURE, isWearable, seMetEnUsage } from '../engine/items/port';
export { damageString, isShieldTrapping, reachRankOf } from '../engine/items/arme';
export { emplacementDArmure, emplacementDeCape, wornArmourPoints } from '../engine/items/armure';
export { equipConflicts, objetsDeLInventaire, recomputeLoadout } from '../engine/items/armesDuPorteur';
export { essaiPour, itemsEncumbrance, maxEncumbrance, totalEncumbrance } from '../engine/items/charge';
export { gabaritDObjet, itemFromTrappingById, type ObjetDAuteur, type GabaritDObjet } from '../engine/items/gabarit';
export { isOffHandEligible, setADeuxMains } from '../engine/items/maniement';
export { itemLabel } from '../engine/items/don';
export { loadoutCreate, loadoutSetSlot, profilDArmeDuGabarit } from '../engine/items/lots';
export { preparerLesObjetsDuCatalogue, type DotationResolue } from '../engine/items/dotations';
export { unitesDeLObjet, unitesDuTrapping, valeurDeLObjet } from '../engine/items/inventaire';
export { paDeLaPiece } from '../engine/pieceDArmure';
export { favorRequiredActivities } from '../engine/favor';
export {
  carriereActuelle,
  designationsDeCarriere,
  parcoursDe,
  parcoursRetouche,
  refusDuParcours,
  talentsDuParcours,
  type ParcoursDeCarriere,
} from '../engine/pnjDeCarriere';
export { texteDeLaFaute } from '../engine/fauteDeDonnee';
export { listesDeSorts, sortsImprimes } from '../engine/sortsDuPnj';
export { choixOuvertsDuGabarit, choixParDefautDuGabarit, libelleDeLOption, quotasDesGabarits, refusDesGabarits } from '../engine/gabaritsDeCreature';
export { variationDuMarchandage, type SensDuPrix } from '../engine/bargain';
export { BOURSE_TRAPPING_ID } from '../engine/bourse';
export { predictionDuTalent, talentMaxById, type PorteurDeTalents } from '../engine/acquisitionTalents';
export {
  availableChars,
  candidatsDuSlot,
  interditALEspece,
  parseRefKey,
  prisParLesAutres,
  refKey,
  skillSlots,
} from '../engine/careerSlots';
export {
  dotationsDuPnj,
  emplacementsDeDotation,
  emplacementsOuverts,
  estEmplacementRacine,
  libelleDeLEmplacement,
  libelleDeLaValeur,
  porteurDuProfil,
  sousEmplacementActif,
  valeursDeLEmplacement,
  type ChoixDeDotation,
  type EmplacementDeDotation,
} from '../engine/trappingChoices';
export {
  fichierEnseigneSchema,
  MODELES_DE_PORTAIL,
  MODELES_DE_PORTE,
  MODELES_DE_VITRAIL,
  PENTE_TOIT_DEG,
} from '../data/schemas/grammaire/bati';
export { encombrementDHabillage, estHabillageDeMur } from '../data/schemas/grammaire/encombrementDesAjouts';
export { PARTS_RELIEF } from '../data/schemas/materials.types';
export type { Cadence } from '../engine/cadence';
export { fabriqueLocale, type FabriqueDId, type FabriqueDuRoster } from '../engine/fabriqueDId';
export { bandeDe, campOf, CAMPS_ADVERSES, type Camp, type CampDeLaRencontre, type Equipe } from '../engine/relations';
export {
  OPTIONAL_RULES,
  lireSousLeCatalogue,
  memesRegles,
  refusDesSurcharges,
  type OptionalRule,
  type RegleOptionnelleId,
  type RuleValue,
} from '../engine/policy';
export { valeurConforme } from '../data/schemas/grammaire/formeDeControle';
export { ACTIONS } from '../data/index';
export { DESSINS_DES_PARTS } from '../data/schemas/defs/combat/actions';
export { ICON_DEFS, type IconId } from '../data/schemas/icons';
export { COUCHES_DE_PAYSAGE, type IdDeCouche } from '../data/schemas/paysages';
export {
  CADRE_DES_MOTIFS,
  DESSINS_DES_MOTIFS,
  NATURE_DES_MOTIFS,
  estDeNature,
  type IdDeMotif,
} from '../data/schemas/motifs';
export { entreesDesFiches } from '../data/schemas/dossiers';
export { findTeinteById, gardeRobe } from '../data/index';
export type { LigneDeGardeRobe } from '../data/index';
export { aLEchelleDesPonts } from '../data/schemas/catalogue/poseDesPonts';
export { libelleDeValeur } from '../data/schemas/grammaire/meta';
export { formeDeTeteSchema, formesDeTeteSchema, type FormesDeTete } from '../data/schemas/grammaire/valeurs/objets';
export { type Sexe } from '../data/schemas/grammaire/valeurs/apparence';
export {
  bonusDe,
  charModLines,

  effectiveChar,
  effectiveMaxWounds,
  forceDuPorteur,
  malusDAgiliteDEncombrement,
} from '../engine/characteristics';
export { effectiveMovement } from '../engine/encumbrance';
export { reservesPropres } from '../engine/talentEffects';
export { effectiveTalents } from '../engine/talentsPossedes';
export type { Nouvelle } from '../engine/journal';
export type {
  ArmourPoints,
  Availability,
  CharKey,
  Combatant,
  ConditionInstance,
  ItemInstance,
  LigneDeDR,
  LigneDeSource,
  Main,
  ModLine,
} from '../engine/types';
export { attackTestOf, combatBaseValue, hasWeaponGroupSkill, penaliteDeMainSecondaire, weaponSkillId } from '../engine/modeDeCombat';
export { armeDefensiveAUneMain } from '../engine/weaponGroup';
export { RETOUR_DE_POSE_M } from '../data/schemas/piecesDArete';
export { angleDuDecor } from '../data/schemas/props.types';
export type { RectDeCases } from '../data/schemas/grammaire/valeurs/plan';
export { FORMES_D_ETAT, type FormeDEtatKind } from '../data/schemas/defs-scenes/formes-d-etat';
export { SOUS_ENTREES } from '../data/schemas/defs-scenes/ecritures-du-narratif';
export { allMusicDefs } from '../data/schemas/sons/musique';
export type { CampDesigne, IssueDUnCamp } from '../engine/journal';
export { maladieDeclaree } from '../engine/passifsDeMaladie';
export { noteDesConditionnels, rangeSpecLabel, weaponStatParts } from '../engine/weaponStats';
export type { FaitAccompli } from '../engine/actesReconnus';
export { activitesDeLaBete } from '../engine/traits/dispatch';
export { CHAR_LABELS, montantAffiche } from '../engine/types';
export { exposureFirstFailChars, SECOND_FAIL } from '../engine/exposure';
export { findFallTable } from '../data/schemas/catalogue/shipCriticals';
export { formatDice, formatEffetSigne } from '../engine/dice';
export {
  facesDuDe,
  findTierEntry,
  fourchette,
  type DeDeTable,
  findTableEntry,
} from '../engine/tables';
export {
  careerLabelFor as careerLabelForSousCatalogue,
  charAbr,
  displayLabelForSex,
  refLabel as refLabelSousCatalogue,
  sexeDuPorteur,
} from '../data/schemas/catalogue/libelles';
export { effectTableDie, findEffectTableById } from '../data/schemas/catalogue/effectTables';
export { careersForSpecies, carriereSousLEdition } from '../data/schemas/catalogue/carrieresAleatoires';
export { cheminLisible, fauteLisible, type Faute } from '../data/schemas/validate';
export type { Livre } from '../data/schemas/catalogue/composition';
export { desFixes } from '../engine/fixedDie';
export { cleDuNoeud, idDeLieuSchema, idDEtablissementSchema, idDeRegionSchema, type RefDeLieu } from '../data/schemas/grammaire/lieu';
export { placeServiceSchema } from '../data/schemas/defs-scenes/worldmap';
export type { Id } from '../data/schemas/grammaire/ref';
export { catalogueDu } from '../engine/catalogueDu';
export { isVehicle, premiereVoie, procedureDeLaVoie, voieSansVehicule } from '../engine/coque';
export { isInanimate, isStructure } from '../engine/structures';
export { contactPresent, type Contact } from '../engine/contacts';
export { tailleEcrite } from '../engine/croissances';
export { rangeeDeSite } from '../data/schemas/catalogue/sites';
export { libelleDeTalent } from '../engine/psych/ciblage';
export {
  coeurDeLaPartie,
  entreeDe,
  libelleDe,
  regleDuPanneau,
  regleOffertePour,
  type Catalogue,
  type EntreeDuDataset,
  depenseOfferteDe,
  collectionDuCatalogue,
} from '../data/schemas/catalogue/catalogue';
export { blessuresAuxArmesOffertes, regimeDesBlessures } from '../engine/regimeDesBlessures';
export {
  isNamed,
  levelsForCareer,
  entreesDeNiveau,
  ligneDuHeros,
  niveauxDeCompetence,
  niveauxProlonges,
  premierNiveau,
} from '../data/schemas/catalogue/porteurs';
export { choixDeLaSpec } from '../data/schemas/catalogue/choix';
export { entreeOuverte } from '../data/schemas/catalogue/marqueurs';
export { estSpecialisable } from '../data/schemas/catalogue/ids';
export { choixDeLArg, type TraitPose } from '../data/schemas/grammaire/reference';
export { facultatifsOfferts } from '../engine/statEntry';
export { parseSkillRef, parseTalentRef, parseTraitInstance } from '../data/refFormatLivre';
export { scoreDuMoral } from '../engine/crewMorale';
export { COND } from '../engine/etatsNommes';
