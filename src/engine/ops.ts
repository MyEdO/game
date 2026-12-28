/**
 * Ops — vocabulaire d'effets mécaniques PARTAGÉ par les sorts (specs structurées,
 * cf. engine/spellspec + data/spellspecs), les tables d'Incantations Imparfaites /
 * Colère des dieux (engine/miscast) et les mutations de Corruption (à venir).
 *
 * Chaque `GameOp` décrit UNE opération sur un Combatant ; `applyOps` les exécute
 * (mutation directe, comme le reste du moteur) et renvoie les lignes de journal.
 * Les quantités sont des `Formula` résolues à l'application — littéral, « (Bonus
 * de X) », « (X) », jet de dés — contre un RÉFÉRENT (le lanceur pour un sort,
 * la victime pour une table de contrecoup).
 *
 * Fidélité (règle 1) : une op n'existe que si la règle source la décrit — la
 * citation est portée par la spec/table qui l'emploie ; ce qui n'est pas
 * modélisable reste une op `narrative`, sa phrase recopiée VERBATIM de la prose (règle 5 d'`AGENTS.md`).
 */
import { estLEffet } from './cibleDesignee';
import type { z } from 'zod';
import { revelerLeDefaut } from './defautDeRune';
import type { IssueDeTest } from './issueDeTest';
import type { RegleOptionnelleId } from './policy';
import type { FabriqueDId } from './fabriqueDId';
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel as libelleDeRef } from '../data/schemas/catalogue/libelles';
import {
  type DiceSpec,
  moyenneDuDe,
} from './dice';
import { getTestPolicy } from './testPolicy';
import { bonus, caracHorsDuPool, effectiveChar, effectiveArmourAt, effectPool, modEntreBornes } from './characteristics';
import { effectiveMovement } from './encumbrance';
import { hitLocationByShape } from './localisationDuCoup';
import { armourPhysiqueAt } from './armourBypass';
import { LOCALISATIONS_DE_COUP, mainDuBras, membreDeLAttaque } from './localisations';
import { contexteTenu, DIFFICULTY_LADDER, reverseRoll, type JetDeTest } from './tests';
import type { ContexteDeTest } from './types';
import { D10_AU_MOINS, hasTrait, seuilAtteint } from './traits/dispatch';
import { sauvegardeImperdable, solideSaveThreshold } from './weaponDamage';
import {
  type PoseDEtat,
  lierMainAuSaignement,
  immuniseALEtat,
  poserLEtat,
  etatReserveALaMagie,
  suiteDUnMalMagique,
  exceptionDeLEtat,
  annoncerLEtatPsychologique,
  retirerLEtat,
  retirerLesPions,
  pionsQuiBlessent,
  isConditionLocked,
  type EtatTestCtx,
  sourceDeLEtat,
  loseWounds,
  perteSansCritique,
  hasCondition,
  releaseConditionLocks,
  syncDerivedConditions,
  removeActiveEffects,
  finDEffet,
  effetActif,
  pionsPortes,
  pionsRetirables,
  reconcilierLesBlessures,
  acheverUnePenitence,
  effetsAPenitence,
  porteUnPionDe,
} from './conditions';
import { MINUTES_PER_DAY, dayIndex, joursParSemaine, minutesJusquALAube, minutesParSemaine } from './clock';
import { mangerUnePortion } from './provisions';
import { groupesDe } from './groups';
import {
  infectionsActives,
  contractDiseaseOnce,
  type OuvreurDeTemps,
  exposerALaMaladie,
  aggravateDiseaseSymptom,
  attenuateDiseaseSymptom,
  grantDiseaseSymptom,
  leverLesPertesLocalisees,
  maladieSansRemede,
  muerLaMaladie,
  perdreDeLaCaracteristique,
  prendreLeRemede,
  regagnerLesCaracteristiques,
  revenirParPalier,
  suspendSymptom,
} from './disease';
import { dissipateSpell, isFromSpell, pionLeveAvecLeSort } from './dispel';
import { occurrenceARegenerer, regenererLesCritiques } from './regeneration';
import {
  attackHasKeyword,
  blessuresApresAbsorption,
  blessuresInfligeesPar,
  incomingDamageNullified,
  degatsReduits,
  vientDUnSort,
  type SourceDeDegats,
} from './mitigation';
import { consumeActiveFlag, hasActiveFlag } from './activeFlags';
import { isStructure, isObjet } from './structures';
import { isVehicle, postesDeLaFamille } from './coque';
import { applyFall, SOURCE_DE_CHUTE } from './movement';
import {
  ALL_MAGIC,
  MAINS,
  type AireDEffet,
  type Difficulty,
  type Main,
  type CastPenalty,
  type QualityInstance,
  type GravureDeRune,
} from './types';
import type { DerivationDeTouche } from './combat';
import type { CeQueTeste, TestResult } from './tests';
import type { TermeDeBareme } from './modeleDeProgression';
import type { ConditionDuTest } from '../data/schemas/grammaire/mecanique/tests';
import type { SujetDuJet } from '../data/schemas/grammaire/mecanique/valeursDOp';
import { refCouvre, type Id, type RefDesignee } from '../data/schemas/grammaire/ref';
import {
  perSLSchema,
  effetDurableSchema,
  type EnvironnementDeScene,
  type MatiereDObjet,
  type NatureDInfluence,
  type PreparationId,
} from '../data/schemas/grammaire/valeurs';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import type { FormuleParDR, fenetreDeDeterminationSchema, senseSchema } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { GameOp, OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { bypassedAP, paUnParUn } from './armourBypass';
import {
  bouclierQuiCompte,
  griefsDeLObjet,
  passifsDeLaFiche,
  estMagique,
  qualiteSuperflue,
  hasQuality,
  resolveQualities,
  estUnObjetMagique,
} from './qualities/dispatch';
import { traitCapability } from './traits/dispatch';
import { isPrayerFamily } from './combatFeatures/types';
import { qualitesAuChoix } from './qualities/craftEconomy';
import { avecLaQualite, qualityInstance } from '../data/schemas/catalogue/objets';
import {
  dernierIndex,
  grantPsychTrait,
  grantTrait,
  memeTraitPsy,
  remplacerParLeTraitPsy,
  removeGrantedTrait,
  sameInstance,
  surLesIndicesPropres,
  suspendreLesOctrois,
  traitsAccordesPar,
} from './grantedTraits';
import {
  caracDuCombattant,
  evaluer,
  quantiteParDR,
  referentDuLancer,
  resolveFormula,
  slBonus,
  valeurSansTirage,
  estAuDR,
} from './formule';
import { cleDeSource, estOpAChoix, resoudreLeChoixDOp, SUR_PLACE, octroiPsyAuChoix, type ChoixDOp, type OpAChoix, type OpSurUnObjet } from './opAChoix';
import { choixDuTrait, tablesDuTirage, traitsOctroyes } from './traitOctroye';
import { cibleTiree } from '../data/schemas/catalogue/obsessions';
import {
  mutationById,
  tirerLaMutation,
} from '../data/schemas/catalogue/mutations';
import { easeExposure, corruptionEaseSteps, recoitLaCorruption, tableDeMutationTiree, tablesDeCiblesDe } from './corruption';
import { jouerLOpDeJauge } from './faitsDeJauge';
import { dejaCompte, etatDeLaJauge, jaugeDuCatalogue, passifsDesJaugesDuPersonnage, tientLaJauge } from './jauges';
import { etatsSansEffetSurLAttaque } from './combatFeatures/dispatch';
import { catalogueDu } from './catalogueDu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';
import { objetsAuMonde } from './capabilities';
import { TIME_COST } from './timeCost';
import { tableTotale } from '../lib/tableTotale';
import {
  entreeDeFait,
  faitDePossession,
  objetPossede,
  faitDArgent,
  faitDeChute,
  faitDeMartyr,
  faitDObjet,
  nomDeSource,
  type Applique,
  type DureeDuFait,
  type FaitAvecLigne,
  type FaitDObjet,
  type FaitDeDureeDeMaladie,
  type MitigationDesBlessures,
  type ObjetTenu,
  type OpAppliquee,
  sourceDuLot,
} from './faits';
import { dataLabel } from '../data/schemas/dataLabel';
import {
  clearGrapple,
  empoigner,
  peutEtreEmpoigne,
} from './grapple';
import type { CodexTarget } from './ruleRefs'; // module FEUILLE (aucun import) : type de l'identité de source portée par PassiveMod
import { cureDiseases, blessDiseaseDuration, maladieABenir, maladiesAGuerir } from './rest';
import { boire, EFFET_D_IVRESSE, porteurDIvresse, retirerLIvresse } from './drunkenness';
import {
  abregerLaFracture,
  cureCriticalWounds,
  guerieParUnSoinDeCritique,
  guerirLaSequelle,
  echeanceTombee,
  fractureAAbreger,
  receiveMedicalAid,
  traumaPassiveMods,
  opsDuPorteur,
  passifsAvecLesTraits,
  passiveMods,
  passivePartLine,
  testModRestreint,
  LEG, permanentAmputations,
  consolidateAmputations,
  estPlaieAmputation,
  plaieDAmputation,
  poserLesSequelles,
  poserDesSequellesPassageres,
  traumaById,
  type SequelleNeuve,
  sousLesPools,
  lesionAAbreger,
  abregerLaConvalescence,
  altitudeDe,
} from './trauma';
import { traitPassiveMods } from './traits/dispatch';
import { infectionsDePlaie, panserLaPlaie, traiterUneInfectionDePlaie } from './plaiesOuvertes';
import { aideOperante, applyHealWounds, cappedHealAmount, guerisonReservee, type LimitesDuSoin, plaieAPanser, soinMagiqueOperant } from './healing';
import {
  causeDuDecesDe,
  fateSaveOrDie,
  constaterDeces,
  peutEtreRanime,
  minutesDuCorpsPerdu,
  releverDesMorts,
} from './fortune';
import { acquerirTalent, refKey } from './careerSlots';
import { acquisAPerdre, acquisDesigne, acquisTires, choixDesAcquis, designation, oterLAcquis, recevoirLAcquis } from './acquisPerdus';
import {
  maxEncumbrance,
  contexteDeNaissanceDObjet,
  exemplaireSansEffet,
  leverDeLExemplaire,
  damageArmour,
  detruireLesPieces,
  piecesADetruire,
  userLArmure,
  armureAUser,
  endommagerLEquipementPorte,
  sertAuPorteur,
  itemFromGive,
  giveTrappingLabel,
  recomputeLoadout,
  attacherLaMutation,
  weaponItem,
  activeLoadout,
  recevoirLObjet,
  armuresAUser,
  detruireLObjetVise,
  objetsDissous,
  viderLesContenants,
  refusDOter,
  lacherLaTenue,
  lierLaRetenue,
  recevoirEnMainLibre,
  armeNaturelleAccordee,
  armeDeLaMain,
  estUneVraieArme,
  fixeeALaMain,
  ganteletRetient,
  objetDeSlot,
  objetTenu,
  uidDArme,
  objetLePlusPrecieux,
  objetsAPerdre,
  valeurDeLObjet,
  objetsAPrix,
  objetsMagiques,
  objetsADelester,
  prisesEntieres,
  isolerDuLot,
  retirerLesUnites,
  unitesDeLObjet,
  estLieAUnDomaine,
  paIgnoresParLaTouche,
  type ContexteDeNaissanceDObjet,
  type JetPourToucher,
  type TrappingResolver,
  talentAltereLesArmes,
  maintenirLesPieces,
  objetEtContenu,
  quitterLePort,
  casesDeMain,
  mainLibrePour,
  prendreEnMain,
  multiplierLeLot,
  objetsVisables,
  poserLEtatDeLObjet,
  sertLeDomaine,
  detruireLArmeTenue,
  retirerLePoste,
  deLaMatiereVisee,
  champsDeLaMatiere,
  enVersionMetallique,
} from './items';
import { ouvrageAmeliore, ouvrageAAmeliorer } from './activities';
import { ecrireLeGrimoire, type ChampDuGrimoire } from './grimoire';
import { itemCapability } from './capabilities';
import { degatsSubis, remettreEnEtat, reprendreLObjet } from './repair';
import {
  degatsAttenues,
  etatEcarteParLArmure,
  paContreLesTypes,
  sourceDuCoup,
  typeAttenueA,
  typesDuSort,
  estDeFeu,
} from './typesDeDegats';
import { bourseBrass, reunirLesBourses, setBourseBrass } from './bourse';
import { fromBrass } from './money';
import { isWeaponActive, objetSourceDeLArme } from './weaponLoad';
import { trouveDans } from './milieux';
import { psychologieOfferte } from './psych/registry';
import {
  effectivePsychTraits,
  isFrenzyCapable,
  psychologiesIgnorees,
  isPsychAfflictionActive,
  psychResolution,
  suppressPsychTraits,
  type CibleEnVue,
  type PsychAffliction,
  possedeLeTraitPsy,
  traitOuRemplacant,
  changerLesAfflictions,
} from './psychology';
import { cibleDeRef, ciblePsy, ciblePsyLue, enversDeLaCible, estCibleType, identiteDeCiblage, individuDe, type NomDIndividu } from './psych/ciblage';
import { traitOctroye, traitsPsyAuChoix } from './psych/opsPsy';
import { norm } from '../lib/normalize';
import {
  equipConjuredWeapon,
  specDArmeInvoquee,
  armeAuProfilDeLaForme,
} from './conjuredWeapons';
import { competencesDeLaForme, formeDeLaMetamorphose, polymorphOps } from './polymorph';
import { jusquALaFinDuProchainTourDe, jusquALaFinDuTourDe, jusquAuDebutDuProchainTourDe, type Duration } from './duration';
import { cumulerLeGesteOffert, fermerLeGesteOffert, viseLesCiblesDuSort } from './gesteOffert';
import { effetsAgissants, memeSource, passifsSousCondition, suspendSource } from './suspension';
import { eligibleTalent, oublierLeSort, sortsDeToutDomaine } from './grimoire';
import { sortsAOublier } from './sortsDuPnj';
import { parcheminsDe, tirerLeSort } from './lecture'; // cycle runtime (lecture→items→ops) : appelé à l'application, jamais à l'init du module
import {
  crediterLaReserve,
  deitySkills,
  focaliseEncore,
  formeParDefaut,
  priestCult,
} from './magic'; // cycle runtime (magic→ops) : appelé à l'application, jamais à l'init du module
import { completerLElan, elanApresGain, elanApresPerte, elanDe, faitDElan, gagnerLElan, perdreLElan, type Elan } from './elan';
// Type-only (effacé à la compilation) : la FORME unifiée des effets « à la touche » d'une arme
// enchantée/invoquée = un `TriggeredEffect` (feuille EffectOp — noyau engine pur, jamais de transition),
// dispatché par `noyau/triggeredEffects` (pas ici).
import { attendUnArgument, contreLIncantation, flowPorteUneOp, reecrireFlow, reecrireLesOps, type ActorView, type TriggeredEffect } from './flowCore';
import { dosageDe, effectiveSize, possessionASaTaille, type SizeCategory } from './size';
import type { Flow, FlowTestNode } from './flowCore';
import {
  type ActiveEffect,
  type TestDAgir,
  effectRef,
  EffectSource,
  CharKey,
  Combatant,
  type ConditionId,
  type ModLine,
  type LigneDeDR,
  type LigneDeModificateur,
  HitLocation,
  ItemInstance,
  WeaponEnchant,
  Weapon,
  type BodyShape,
} from './types';
import {
  entreeDeDonnee,
  entreeDeJalon,
  type Designe,
  type EntreeDuJournal,
  type SourceDuFait,
  entreeDeSansObjet,
} from './journal';
import { applyExposureFailure, echecsDExpositionPoses, exposureFailureRank, retirerUnEchecDExposition, type ExposureKind } from './exposure';
import { blessuresDExposition, releverBlessuresDExposition } from './passifsDePrivation';
import { usageDe, usageDePoison } from './consumables';
import type { MotifDeRefusDeRecuperation } from './rest';
import type { PlayerText } from '../i18n/playerText';
import type { TraitInstance } from './statEntry';
import { campOf } from './relations';
import { woundsFromHit } from './woundsCalc';
import type { ChaosAlign, ExposureLevel, SuiteDeCorruption } from './corruption';
import { t } from '../i18n';
import { applyActiveEffect, EFFET_DU_RABAIS_D_INTERMEDE } from './effetsActifs';
import {
  armeADetruire,
  JAMBES,
  brasVise,
  ciblesTombees,
  cleDeDe,
  desDeclaresDe,
  desDuTirage,
  hauteurDeChute,
  munitionDesQualites,
  poserLesDes,
  sousVueDesDes,
  viseLeGroupe,
  tireSaLocalisation,
  type DeDeclare,
  fractureDeLOp,
} from './faitsDOp';
import { nomDe } from './nom';
import { ecrireLaReserve, POINTS_ACCORDES, varierLaReserve } from './talentEffects';
import { vapeursPercees } from './perception';
import { DIR8_ORDER } from '../geometry/dir8';
import type { Echelle } from '../geometry/grid';
// cycle runtime (grapple→structures→…→conditions→ops) : appelés à l'application, jamais à l'init du module
// Type-only (effacé à la compilation) : la FORME unifiée des effets « à la touche » d'une arme
// enchantée/invoquée = un `TriggeredEffect` (feuille EffectOp — noyau engine pur, jamais de transition),
// dispatché par `noyau/triggeredEffects` (pas ici).

export { applyActiveEffect } from './effetsActifs';
export { resolveFormula } from './formule';
export {
  cleDeDe,
  demandesDeDes,
  demandesDeDesDuMonde,
  estNomDAlteration,
  estNomDAttaquesSubies,
  estNomDAttaqueGratuite,
  estNomDeMarqueurDeCombat,
  estNomDeZone,
  estNomDOpACrochet,
  estNomDOpDesHerosVises,
  estNomDOpDifferee,
  estNomDOpDuGroupe,
  estNomDOpDuMonde,
  estNomDOpDuNavire,
  estNomDeMeteo,
  estNomDOpDuWalkerDeCombat,
  estNomDOups,
  estNomDePoussee,
  estNomDeRebond,
  estNomDeTeleportation,
  estOpDAttaquesSubies,
  estOpDeDeplacement,
  estOpDeLaBete,
  estOpDeLEntreprise,
  estOpDePeriodeDeLEntreprise,
  estOpDeLaBourseDuGroupe,
  estOpDePx,
  estOpDIntermede,
  estOpDeTirageDeDivinite,
  estOpDeLaTenue,
  estOpDuMarche,
  estOpDuMonde,
  estOpABord,
  estOpDuPaiementEnObjets,
  estOpDuFretDuLieu,
  estOpDesLotsIllicites,
  estOpDuRavitaillementDuLieu,
  estOpDesLieux,
  estOpDeTirageCommun,
  estOpDeLaJustice,
  estOpDePiste,
  estOpDeLAlliePerdu,
  estOpDeLevee,
  estOpDeRangeeDeTable,
  estOpDuTrajet,
  differeesDeRangeeInertes,
  estTableDuNavire,
  opsJoueesEnPlace,
  seJoueSurLesHerosVises,
  type DemandeDe,
  type OpDeDeplacement,
  type OpDeLaBete,
  type OpDeLEntreprise,
  type OpDeLaTenue,
  type OpDesLieux,
  type OpDIntermede,
  type NomDeMarqueurDeCombat,
  type NomDOpDesHerosVises,
  type NomDOpDuGroupe,
  type NomDOpDuNavire,
  type OpParcourue,
  type NomDOpDuTrajet,
  type NomDOpDuWalkerDeCombat,
  type OpABord,
  type OpDuTrajet,
  estOpDeLExpert,
  estOpDePretDeTalent,
  estOpDeRenseignement,
  estOpDesContacts,
  surLesDesTombes,
  estOpDesAmbitions,
} from './faitsDOp';

// ---------------------------------------------------------------------------
// Formules
// ---------------------------------------------------------------------------

/** Autant de dés que le DR du Test courant, aucun sans DR positif (`desTires`). HEPG 45 l.69 */
export type DesAuDR = { n: { sl: true }; sides: number };

/** Termes dont la valeur ne se connaît qu'AU jet : les dés, la VALEUR du jet d'une op `rollThreshold`
 *  (`{rolled}` — Régénération « récupère [le dé] PB »), les DR du Test courant. */
export type TermeDeJet =
  | { dice: DiceSpec | DesAuDR }
  | { rolled: true }
  | TermeDeDR
  /** Le DR du Test que l'auteur du Flow a jeté (`ctx.jetDeLAuteur`). #7491 */
  | { sl: 'auteur' }
  /** Les DR alloués à l'option du Sort (`ctx.drDOption`). HEPG 42 l.19 */
  | { sl: 'option' }
  | TermeLie;

/** DR (Degrés de Réussite) du Test COURANT (`ctx.issue`), pour une quantité échelonnée par la marge que `perSL`, pas
 *  linéaire ajouté à un socle, n'exprime pas : celle de Mendier. Hors d'un Test : 0. `'incantation'` lit
 *  `ctx.drDIncantation`. LDB 09 l.97 ; LRCC 23 l.197 */
export type TermeDeDR = { sl: true | 'incantation' };

/** VALEUR LIÉE dans la portée d'un Flow : `{tire, de}` la DÉFINIT, `{tire}` la RELIT. Toutes sont liées
 *  UNE fois au départ du Flow et substituées par leur valeur (`lierLesTirages`, `engine/flowCore.ts`) avant
 *  toute évaluation ; les dés d'une définition passent par la porte des dés de monde
 *  (`noyau/combatEffects.lierLaSuite`). MDG 15 l.245. Lue non liée, elle lève. */
export type TermeLie = { tire: string; de?: Formula };

/** La grammaire d'une quantité, paramétrée par les termes de jet qu'elle admet (`J`). */
export type FormuleDe<J> =
  | number
  | { bonusOf: CharKey }
  | { charOf: CharKey }
  | J
  /** INDICE de l'attaque NATURELLE en cours (« Morsure +10 », « Souffle +15 ») — injecté par le
   *  résolveur de manœuvre (`ctx.indice`). Permet d'authorer les Dégâts « Indice » d'une manœuvre en
   *  GameOp : `wounds { amount: {indiceOf:true}, ignoreTB:false, ignoreAP:false }`. 0 hors contexte. */
  | { indiceOf: true }
  /** Nombre de PIONS de l'État qui DÉCLENCHE l'effet (Empoisonné « 1 PB/pion », En Flammes « +1/pion ») —
   *  injecté par le bus d'événements (`ctx.stacks`) quand un `effects: onRoundEnd` d'État est joué. 0 hors contexte. */
  | { stacks: 'self' }
  /** ÉCART d'Avantage avec les adversaires ENGAGÉS (`max(0, meilleur Avantage ennemi engagé − le sien)`) —
   *  injecté par le dispatcher de combat (`ctx.engagedAdvantageGap`, calculé sur la `battle`). Valeur
   *  RELATIONNELLE de l'arène (Instable « perd la différence d'Avantage », LDB 85 l.177). 0 hors contexte. */
  | { engagedAdvantageGap: true }
  /** Blessures infligées par l'attaque/lancement courant (`ctx.woundsDealt`) — miroir Formula de la
   *  Condition `woundsDealt`. Absorption « Toute attaque qui touche la créature inflige une quantité ÉGALE
   *  de Dégâts à la victime absorbée » (EDO 11 l.222) : `wounds { amount: { woundsDealt: true } }`. 0 hors contexte. */
  | { woundsDealt: true }
  /** Dégâts du coup qui cause l'effet, avant l'encaisse de sa cible (`ctx.degatsDuCoup`). 0 hors contexte. EDOC 07 l.347 */
  | { degatsDuCoup: true }
  /** BLESSURES MAXIMALES du référent (`wounds.max`) — « Le vaisseau perd 75 % de ses Blessures »
   *  (MDG 15 l.33) s'écrit `{parTranche:4, of:{times:{of:{blessuresMax:true}, factor:3}}}`. 0 sans combattant. */
  | { blessuresMax: true }
  /** TAILLE du navire référent, sa longueur en mètres (MDG 12 l.56) : « payer 1d10 CO plus la Taille du
   *  navire en pistoles » (MDG 15 l.246). 0 hors du référent du navire de campagne (`referentDuNavire`). */
  | { tailleDuNavire: true }
  /** VALEUR de la cargaison en cale du navire référent, en sous de cuivre (Enc × prix de base de chaque lot) :
   *  « 10 % de la valeur de toute la cargaison » (MDG 15 l.247). 0 hors du référent du navire de campagne. `illicite` : celle
   *  des lots illicites du groupe (`lotsIllicites`, `noyau/carriers.ts`), avec ou sans navire (`referentDuHeros`). Salzenmund 69 l.46 */
  | { valeurCargaison: true | 'illicite' }
  /** NOMBRE de combattants distincts que le référent a mis hors de combat dans sa dernière rencontre (`misHorsDeCombat`),
   *  celui d'id `victime` seul quand il est posé ; pour un crédit de PX, le référent est le groupe engagé
   *  (`referentAuGroupe`). 0 hors d'un combattant. #5347 ; CRB 076 l.127 ; MyEdO/game#5204 */
  | { misHorsDeCombat: true; victime?: string }
  /** PX d'un poste du barème de récompense, lu sur le modèle de progression du référent (`pxDuBareme`).
   *  LDB 51 l.232-249 ; CRB 076 l.127-138 */
  | TermeDeBareme
  /** SOMME de termes (composition) — « 1d10 + (pions − 1) » des Dégâts d'En Flammes (LDB 16 l.84). Permet
   *  d'authorer une formule composée sans coder en dur l'addition au moteur. Récursif. */
  | { sum: FormuleDe<J>[] }
  /** FACTEUR multiplicatif (« 1d10 × 10 minutes » — Mystracine/Mandragore, LDB 71 l.33/35) : résout `of`
   *  puis multiplie par `factor`. NB : `10d10` n'est PAS équivalent (distribution différente) — fidélité RAW.
   *  `factor` est lui-même une `Formula` : le PRODUIT DE DEUX FORMULES (« (Force Mentale) × 1d10 minutes »,
   *  VDM 05 — Contact doré) s'écrit `{times:{of:{charOf:'force-mentale'}, factor:{dice:{n:1,sides:10}}}}`. */
  | { times: { of: FormuleDe<J>; factor: FormuleDe<J> } }
  /** VALEUR d'une RÈGLE OPTIONNELLE du registre (`src/data/reglesOptionnelles.json`, lue par
   *  `regle(id, cat)`, `formule.ts`) — terme GÉNÉRAL : toute quantité qu'un livre ne chiffre pas (`maison`) reste ÉDITABLE
   *  au panneau in-game au lieu d'être figée dans le moteur. Une règle non numérique (ou inconnue) vaut
   *  0, comme toute formule malformée. */
  | { rule: RegleOptionnelleId }
  /** BORNE BASSE d'un terme (`max(minimum, of)`) — clause d'ENTRÉE du livre, portée par la formule
   *  qui la reçoit : « inutilisable pour 1d10 – (Bonus d'Endurance) Rounds (minimum de 1) »
   *  (`AA 07 l.113`, `LDB 18 l.110`) s'écrit `{minimum:1, of:{sum:[…]}}`. Récursif. `minimum` nomme CE
   *  concept seul — `atLeast` est déjà le seuil d'un palier (`rollThreshold`) et d'une Condition. */
  | { minimum: number; of: FormuleDe<J> }
  /** NOMBRE DE TRANCHES ENTIÈRES de `parTranche` dans `of` (`⌊of / parTranche⌋`) — « l'État Sonné pour
   *  chaque tranche de 5 Blessures subies » (`LDB 85 l.324`) s'écrit
   *  `{minimum:1, of:{parTranche:5, of:{woundsDealt:true}}}`. Récursif. */
  | { parTranche: number; of: FormuleDe<J> }
  /** CORRUPTION du référent, ses points (`Combatant.corruption`). ISS 09 l.49 ; AU2 05 l.205 */
  | { corruption: true }
  /** Le nombre de mutations (`mutationsComptees`). HEPG 47 l.212 */
  | { mutations: true }
  /** DOSES de l'objet nommé que le référent a prises ce jour (`Combatant.dosesDuJour`). MSRC 04 l.171 */
  | { dosesDuJour: { id: string } }
  /** PA PORTÉS par le référent, sommés sur ses Localisations (`paPortes`, `engine/armourBypass`). Lustria 53 l.73 */
  | { paPortes: true }
  /** PA du bouclier qui compte pour le référent (`paDuBouclier`, `engine/armourBypass`). CRB 021 l.592 ; CRB 087 l.34 */
  | { paDuBouclier: true }
  /** MOUVEMENT du référent sous ses États et son Encombrement (`effectiveMovement`, `engine/encumbrance`). HEPG 30 */
  | { mouvement: true }
  /** CRANS DE TAILLE qui séparent le référent de la Taille nommée, quand il est plus petit (`sizeGap`), 0 sinon.
   *  Lustria 83 l.114 */
  | { cransSousLaTaille: SizeCategory }
  /** NIVEAU auquel le référent porte le Talent nommé (`niveauDuTalent`, `engine/talentEffects`), 0 sans lui.
   *  DPG 21 l.55, l.79 */
  | { niveauDuTalent: { id: string } }
  /** TAILLE du lieu où se tient le groupe (`tailleDuLieu`, `noyau/worldMap.ts`), figée en littéral à la composition de
   *  l'Activité qui la lit (`flowDeLActivite`) ; 0 hors d'elle, comme `indiceOf` hors d'une manœuvre. LDB 23 l.118 */
  | { tailleDuLieu: true }
  /** MISE du joueur, en sous de cuivre, figée en littéral à la composition de l'Activité qui la lit (`flowDeLActivite`) ;
   *  0 hors d'elle. DSLF 040 l.17-19 */
  | { mise: true }
  /** RÉSERVE du véhicule de l'auteur (`OpsCtx.hull`, à défaut l'auteur) : son score, ou ce qui le sépare de son maximum sûr
   *  (`Jauge.surete`), négatif au-dessus. 0 sans réserve. EW 18 l.7-9 */
  | { reserve: 'score' | 'marge' }
  /** Les vivants à `radiusMeters` au plus du lanceur, hors lui et ses adversaires, figés en littéral au lancer du Sort qui les
   *  lit (`avecLesPresents`, `noyau/combat/imparfaite.ts`) ; 0 hors de lui. DSLF 024 l.43 */
  | { presents: { radiusMeters: FormuleDe<J> } }
  /** Les pions que le référent porte de l'État. MDG 11 l.215 */
  | { condition: Id<'etat'> }
  /** STANDING du référent dans son Échelon (`actorStatus`, `engine/social`). LSS 41 l.41 */
  | { standing: true }
  | SurLaCible<J>;

/** Le contenu lu sur la CIBLE de l'op, et non sur le lanceur : un terme d'application, admis dans la seule grammaire
 *  avec jet (la cible n'est connue qu'à l'application). Évalué sans cible, il lève (`cibleNonLiee`). #6215 ;
 *  ISS 09 l.49 ; VDM 09 l.338 ; LDB 48 l.353 */
export type SurLaCible<J> = [J] extends [never] ? never : { surLaCible: FormuleDe<J> };

/** Quantité résolue à l'application : littéral, « (Bonus de X) », « (X) », dés, terme de jet. */
export type Formula = FormuleDe<TermeDeJet>;

/** Quantité LUE AVANT tout jet — portée, cibles et zone d'un Sort, bonus de DR, modificateur de Test
 *  affiché : aucun terme de jet n'y entre (#2817), son évaluation (`valeurSansTirage`) ne tire rien. */
export type FormuleSansTirage = FormuleDe<never>;

/** Quantité lue une fois le Test joué, sans aucun dé : la durée d'un Sort. Elle lit le DR (`{sl}`), son évaluation
 *  (`valeurAuDR`) ne tire rien. LRCC 23 l.459-467 */
export type FormuleAuDR = FormuleDe<TermeDeDR>;

/** Le prix d'un nœud `choix` : sans tirage, hormis la valeur liée qu'il définit, liée au départ du Flow
 *  (`lierLesTirages`) ; son évaluation (`valeurLiee`) ne tire rien. MDG 15 l.245-247 */
export type FormuleLiee = FormuleDe<TermeLie>;

/** L'Avantage d'un CAMP SANS FICHE (habitué, figurants) après des ops DÉCLARÉES : seul le vocabulaire
 *  d'Avantage s'y lit (`gainAdvantage`, `spendAdvantage`), par la porte de l'élan (`engine/elan`). Toute
 *  autre op lève : elle n'a aucun porteur où tomber (#2333). */
export function avantageDeCampSansFiche(avant: Elan, ops: readonly GameOp[], plafond: number, ref: Combatant | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Elan {
  return ops.reduce((n, o) => {
    if (o.op === 'gainAdvantage') {
      if (typeof o.amount !== 'number' && !ref) throw new Error(`[avantage de camp] formule d'Avantage sans fiche où la résoudre (#2333)`);
      return elanApresGain(n, Math.max(0, typeof o.amount === 'number' ? o.amount : resolveFormula(o.amount, ref!, undefined, undefined, undefined, undefined, undefined, undefined, cat)), plafond, 'contenu', undefined, cat);
    }
    if (o.op === 'spendAdvantage') return elanApresPerte(n, o.amount ?? 'tout', 'contenu', undefined, cat);
    throw new Error(`[avantage de camp] op « ${o.op} » hors du vocabulaire d'Avantage d'un camp sans fiche (#2333)`);
  }, avant);
}

/** Clés reconnues d'une `Formula` OBJET — SOURCE UNIQUE, alignée sur l'union `Formula` et sur les
 *  branches de `resolveFormula`. Réutilisée par le garde-fou d'intégrité des données
 *  (`src/data/data-wellformed.test.ts`) pour valider les champs Formula des `GameOp` sans re-coder la liste. */
export const FORMULA_OBJECT_KEYS = ['bonusOf', 'charOf', 'dice', 'rolled', 'indiceOf', 'stacks', 'engagedAdvantageGap', 'woundsDealt', 'degatsDuCoup', 'blessuresMax', 'misHorsDeCombat', 'tailleDuNavire', 'valeurCargaison', 'bareme', 'sl', 'tire', 'rule', 'sum', 'times', 'minimum', 'parTranche', 'corruption', 'mutations', 'dosesDuJour', 'paPortes', 'paDuBouclier', 'mouvement', 'cransSousLaTaille', 'niveauDuTalent', 'tailleDuLieu', 'presents', 'mise', 'standing', 'condition', 'surLaCible', 'reserve'] as const;

/** Une valeur est-elle une `Formula` VALIDE — résoluble par `resolveFormula` sans planter ? `number` FINI,
 *  ou objet portant exactement une clé connue (`sum` récursif). PUR. Rejette une string (un `'$indice'`
 *  non substitué qui atteindrait `resolveFormula` — le bug qu'on garde), un objet vide, `NaN`/`Infinity`. */
export function isValidFormula(f: unknown): f is Formula {
  if (typeof f === 'number') return Number.isFinite(f);
  if (typeof f !== 'object' || f === null) return false;
  const o = f as Record<string, unknown>;
  if ('minimum' in o) return typeof o.minimum === 'number' && Number.isFinite(o.minimum) && isValidFormula(o.of);
  if ('parTranche' in o) return Number.isInteger(o.parTranche) && (o.parTranche as number) > 0 && isValidFormula(o.of);
  if ('sum' in o) return Array.isArray(o.sum) && o.sum.every(isValidFormula);
  if ('tire' in o) return typeof o.tire === 'string' && (o.de === undefined || isValidFormula(o.de));
  if ('surLaCible' in o) return isValidFormula(o.surLaCible);
  if ('times' in o) {
    const t = o.times as Record<string, unknown> | null;
    return !!t && typeof t === 'object' && isValidFormula(t.of) && isValidFormula(t.factor);
  }
  return FORMULA_OBJECT_KEYS.some((k) => k in o);
}

/** Fenêtre d'une dépense de Point de Détermination sur l'État que porte une op `condition` PASSIVE, distincte de la durée
 *  de l'État posé (`durationRounds`/`durationMinutes`/`durationHours`). LDB 16 l.117 ; LDB 17 l.61 ; LDB 20 l.170, l.188 */
export type ResolveWindow = z.output<typeof fenetreDeDeterminationSchema>;

/** Résout la fenêtre ci-dessus en `Duration` sous `cat`, `undefined` pour un refus. PURE (`now` injecté). */
export function resolveWindowDuration(w: ResolveWindow | undefined, ref: Combatant, now: number, cat: Catalogue = catalogueDuProcessus()): Duration | undefined {
  if (w === undefined) return { scale: 'rounds', left: 1 };
  if (w === 'none') return undefined;
  if (w.scale === 'rounds') return { scale: 'rounds', left: valeurSansTirage(w.left, ref, cat) };
  return { scale: 'clock', until: now + valeurSansTirage(w.minutes, ref, cat) };
}

/** Échelle « par +N DR » d'un sort (LDB 41/42/47 — « +1 par +2 DR », « +DR Dégâts ») :
 *  appliquée au DR du jet d'incantation (`OpsCtx.issue`), jamais négative. */
export type PerSL = z.output<typeof perSLSchema>;
/** Estimation DÉTERMINISTE d'une `Formula` pour le SCORING (jamais de tirage — le planning ne doit PAS
 *  consommer le RNG seedable, sous peine de désync du flux déterministe / coop / tests reproductibles, et
 *  d'une magnitude aléatoire). Calque la convention statique de `missileDamage` (valeur écrite). Les dés
 *  rendent leur MOYENNE (`n×(faces+1)/2 + plus`) ; `(X)`/`(Bonus de X)` la valeur réelle (déterministe) ;
 *  `{rolled}` une valeur de référence neutre (le dé moyen d'un d10 ≈ 5,5) ; `{rule}` la valeur de la règle,
 *  comme `resolveFormula` (terme PUR et déterministe : il se score comme il se résout) ; les axes
 *  relationnels (écart d'Avantage/PB infligés) absents au planning → 0, l'Indice et les pions aussi sauf `indice` et `stacks` connus. `{minimum}` borne
 *  l'espérance de `of` — approximation : E[max(n,X)] ≥ max(n,E[X]). `cible` : la cible candidate que lit
 *  `surLaCible` (#5927). PUR, sans RNG. */
export function formulaExpectation(f: Formula, ref: Combatant, cat: Catalogue = catalogueDuProcessus(), cible: Combatant | undefined = undefined, indice: number | undefined = undefined, stacks: number | undefined = undefined): number {
  const referent = cible ? referentDuLancer(ref, cible, cat) : caracDuCombattant(ref, cat);
  const espere = (t: TermeDeJet): number => ('tire' in t && t.de !== undefined ? evaluer<TermeDeJet>(t.de, referent, espere, indice, stacks, undefined, undefined, cat) : jetEspere(t));
  return evaluer<TermeDeJet>(f, referent, espere, indice, stacks, undefined, undefined, cat);
}

/** Le terme de jet à son espérance (`formulaExpectation`) : dé moyen, `{rolled}` 5,5, `{sl}`, une valeur liée relue
 *  et tout objet inconnu (formule malformée) 0 ; une définition `{tire, de}` vaut l'espérance de `de`. */
function jetEspere(t: TermeDeJet): number {
  if ('dice' in t) return estAuDR(t.dice) ? 0 : moyenneDuDe(t.dice);
  if ('rolled' in t) return 5.5;
  return 0;
}

/** Un bonus de DR que le porteur n'ajoute qu'à une réussite entre-t-il dans la cible de chaque dé, avant le verdict ? Oui au
 *  cœur dont le DR juge la réussite, où tout DR compte avant elle. Unique aiguillage des deux (`drDuPorteur`,
 *  `castTestTalentDR`). LDB 10 l.19 ; CRB 024 l.58-63 */
export const drDesEffetsDansLaCible = (cat: Catalogue): boolean => getTestPolicy(cat).verdict === 'dr';

/** Les ops passives de `c` que lisent les DR par Compétence et par Caractéristique, hors Traits de `c.traits`, auras et
 *  objets possédés : ses séquelles, ses jauges et ce qu'un `tantQue` tenu lui sert, et au cœur dont le DR juge la réussite ses autres passifs (`passiveMods` : maladies,
 *  mutations, Talents, Traits reçus). LDB 18 l.61, l.72 ; CRB 039 l.153-197 */
function passifsADR(c: Combatant, cat: Catalogue): PassiveMod[] {
  if (!drDesEffetsDansLaCible(cat)) return [...traumaPassiveMods(c, cat), ...passifsDesJaugesDuPersonnage(c, cat), ...passifsSousCondition(c)];
  return passiveMods(c, cat).filter((m) => !c.passifsProjetes?.includes(m) && m.src?.category !== 'trappings' && !(m.src?.category === 'traits' && c.traits?.some((t) => t.id === m.src?.id)));
}

/** Les DR que `drDe` lit sur les ops de `c`, chacun au nom de ce qui l'octroie : ses Traits propres, ses autres passifs
 *  (`passifsADR`), ceux que lui projettent les auras et les rôles à bord (`passifsProjetes`). */
function drDesOps(c: Combatant, drDe: (op: GameOp) => number, cat: Catalogue): LigneDeDR[] {
  return drDesPassifs([
    ...traitPassiveMods(c.traits, cat), ...passifsADR(c, cat),
    ...(c.passifsProjetes ?? []).map((m): PassiveMod => (m.src ? m : { ...m, label: t('cond.natureAura') })),
  ], drDe, cat);
}

/** Les DR que `drDe` lit sur `passifs`, une ligne chacun, au nom de ce qui l'octroie. */
const drDesPassifs = (passifs: readonly PassiveMod[], drDe: (op: GameOp) => number, cat: Catalogue): LigneDeDR[] =>
  passifs.flatMap((m) => {
    const dr = drDe(m.op);
    if (!dr) return [];
    const { label, ref } = passivePartLine(m, dr, cat);
    return [{ label, dr, famille: 'jet' as const, ref }];
  });

/** Les DR que `vise` retient parmi ceux que donnent les effets actifs de `c` (`ActiveEffect.drBonus`), au nom de chacun. */
const drDesEffetsActifs = (c: Combatant, vise: (b: NonNullable<ActiveEffect['drBonus']>[number]) => boolean): LigneDeDR[] =>
  effetsAgissants(c).flatMap((e) => (e.drBonus ?? []).filter((b) => b.bonus && vise(b)).map((b) => ({ label: e.label, dr: b.bonus, famille: 'jet' as const, ref: effectRef(e) })));

/** Les passifs des objets que possède `c`, une fois par fiche et par Spécialisation : un objet ne
 *  vaut que s'il lui sert (`sertAuPorteur`), et le bonus de Compétence d'un objet lié à un Domaine (`estLieAUnDomaine`) que
 *  pour ceux qu'il sert (`sertLeDomaine`), `domaine` compris. VDM 12 l.9-11 ; CRB 099 l.9-11 ; HEPG 41 l.31 */
function passifsDesObjets(c: Combatant, domaine: string | undefined, cat: Catalogue): PassiveMod[] {
  const comptes = new Set<string>();
  return (c.items ?? []).flatMap((it) => {
    const horsDomaine = estLieAUnDomaine(it, cat) && (it.spec === undefined || !sertLeDomaine(it.spec, domaine, cat));
    const passifs = passifsDeLaFiche(it).filter((op) => op.op !== 'skillDRBonus' || !horsDomaine);
    if (!passifs.length || !sertAuPorteur(c, it, cat)) return [];
    const cle = it.trappingId === undefined ? undefined : refKey(it.trappingId, it.spec);
    if (cle !== undefined && comptes.has(cle)) return [];
    if (cle !== undefined) comptes.add(cle);
    return passifs.map((op): PassiveMod => ({ op, label: it.label, ...(it.trappingId ? { src: { category: 'trappings', id: it.trappingId } } : {}) }));
  });
}

/** Ce qui borne un `skillDRBonus` : le Domaine du sort, les milieux et le contexte du Test, et l'issue qu'il exige.
 *  MDG 09 l.232, l.236 ; LDB 47 l.366 */
interface ContexteDuBonusDeDR extends Pick<JetDeTest, 'contexte' | 'psych' | 'chaosMagic'> { domaine?: string; milieux?: () => readonly string[]; surReussite?: boolean }

/** Les DR à la Compétence `skill` (Spécialisation comprise) que porte `c`, une ligne par passif ou effet, au nom de son
 *  octroyeur et liée à sa fiche : op `skillDRBonus` de ses Traits, passifs et passifs projetés (`drDesOps`), de ses objets
 *  (`passifsDesObjets`) ou d'un effet actif (`drDesEffetsActifs`). Le `contexte` du Test borne chaque bonus : son Domaine à
 *  celui du Sort, ses milieux à ceux où se fait le Test (`trouveDans`), son contexte à celui du Test (`contexteTenu`), et ce qu'il lit, les bonus d'un Test réussi
 *  (`surReussite`) ou de toute issue. Distincts de `skillMod` (valeur du Test). LDB 10 l.19 ; LDB 85 l.29 ; MDG 09 l.228 ;
 *  MDG 14 l.275 ; LDB 18 l.61, l.72 ; DSLF 125 l.16 ; CRB 046 l.17 */
export function skillDRBonusLines(c: Combatant, skill: RefDesignee, contexte: ContexteDuBonusDeDR = {}, cat: Catalogue = catalogueDuProcessus()): LigneDeDR[] {
  const { domaine, chaosMagic, milieux = () => [], surReussite = false } = contexte;
  const matches = (s: RefDesignee | undefined, d?: string, m?: readonly string[], r?: true, q?: ContexteDeTest, chaos?: true): boolean => s != null && refCouvre(s, skill)
    && !!r === surReussite && (q === undefined || contexteTenu(q, contexte, cat)) && (d === undefined || d === domaine) && (!chaos || !!chaosMagic) && (m === undefined || trouveDans(milieux(), m, cat));
  const drDe = (op: GameOp): number => (op.op === 'skillDRBonus' && 'skill' in op && matches(op.skill, op.domaine?.id, op.milieux, op.surReussite, op.contexte, op.chaosMagic) ? valeurSansTirage(op.bonus, c, cat) : 0);
  return [
    ...drDesOps(c, drDe, cat),
    ...drDesPassifs(passifsDesObjets(c, domaine ?? skill.spec, cat), drDe, cat),
    ...drDesEffetsActifs(c, (b) => 'skill' in b && matches(b.skill, b.domaine, b.milieux, b.surReussite, b.contexte, b.chaosMagic)),
  ];
}

/** Ops `offTerrainMod` des passifs du combattant (`opsDuPorteur`), effets actifs compris. MDG 16 l.17 ; MSRC 15 l.150 ;
 *  LDB 42 l.33. PUR. */
function offTerrainOps(c: Combatant, cat: Catalogue): Extract<GameOp, { op: 'offTerrainMod' }>[] {
  return opsDuPorteur(c, 'offTerrainMod', cat);
}

/** Le diviseur du dé que lance l'effet du Trait `source` porté par `c` : le `parTranche` de son op passive
 *  `jetDeTraitDivise` qui nomme ce Trait, 1 sans elle. TT 10 l.167 */
function diviseurDuJetDeTrait(c: Combatant, source: EffectSource | undefined, cat: Catalogue): number {
  if (source?.kind !== 'trait') return 1;
  for (const t of c.traits ?? []) {
    for (const op of entreeDe('traits', t.id, cat)?.passive ?? []) if (op.op === 'jetDeTraitDivise' && op.trait.id === source.id) return op.parTranche;
  }
  return 1;
}

/** Terrains d'ÉLECTION requis par les passifs `offTerrainMod` (`eau` pour Créature marine/Aquatique) —
 *  vide = aucune contrainte. Lu par le state (`placeCombatant`) pour poser le drapeau `offTerrain`. PUR. */
export function requiredTerrains(c: Combatant, cat: Catalogue = catalogueDuProcessus(), largeurM: (terrain: string) => number = () => Infinity): string[] {
  return [...new Set(offTerrainOps(c, cat).filter((o) => o.etendueMinM === undefined || largeurM(o.terrain.id) >= o.etendueMinM).map((o) => o.terrain.id))];
}

/** `c` est-il dans son élément sous la surface : son terrain d'élection (`requiredTerrains`) est celui d'une voie de plongée,
 *  et il y est ? MDG 16 l.17-19 ; DPG 30 l.115 */
export const estDansLEau = (c: Combatant, cat: Catalogue): boolean =>
  !c.offTerrain && requiredTerrains(c, cat).some((id) => collectionDuCatalogue('voiesDeDeplacement', cat).some((v) => v.terrain?.id === id));

/** Mouvement IMPOSÉ hors de son terrain (op `offTerrainMod.mSet` — Créature marine : « son M tombe à 1 »,
 *  MDG 16 l.17 ; Aquatique : « ne peut pas se déplacer sur la terre ferme », MSRC 15 l.150 → 0), actif seulement
 *  quand le drapeau POSITIONNEL `c.offTerrain` est posé. Plusieurs sources → la plus contraignante (min).
 *  `null` = pas de contrainte. Lu par `effectiveMovement`. PUR. */
export function offTerrainMoveCap(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number | null {
  if (!c.offTerrain) return null;
  const sets = offTerrainOps(c, cat).filter((o) => o.mSet != null).map((o) => o.mSet!);
  return sets.length ? Math.min(...sets) : null;
}

/** Les malus de DR à TOUS les Tests hors de son terrain (op `offTerrainMod.testDR` — Créature marine :
 *  « tous les Tests qu'elle effectue subissent –2 DR », MDG 16 l.17), gatés par `c.offTerrain`, une ligne par op, au nom du
 *  Trait ou de l'effet qui la porte. PUR. */
export function offTerrainTestDRLines(c: Combatant, cat: Catalogue = catalogueDuProcessus()): LigneDeDR[] {
  if (!c.offTerrain) return [];
  return drDesPassifs(passifsAvecLesTraits(c, cat), (op) => (op.op === 'offTerrainMod' ? op.testDR ?? 0 : 0), cat).map((l) => ({ ...l, famille: 'circonstance' as const }));
}

/** Suffocation hors de son terrain (op `offTerrainMod.suffocates` — Créature marine : « doivent être
 *  immergées pour respirer correctement (…) sinon elles se mettent à suffoquer », MDG 16 l.19), gaté par
 *  `c.offTerrain`. Consommé par `suffocationTick` (`engine/suffocation.ts`) — SOURCE UNIQUE avec le
 *  drapeau d'effet `suffocates` (sorts) ; aucun `hasTrait` de créature nommée. PUR. */
export function offTerrainSuffocates(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!c.offTerrain) return false;
  return offTerrainOps(c, cat).some((o) => o.suffocates);
}

/** Les lignes de DR aux Tests d'une CARACTÉRISTIQUE (op `charDRBonus` — chanson « Camarades
 *  d'équipage » : +1 DR aux Tests de Sociabilité, MDG 09 l.236) : Traits, passifs (`passifsADR`), auras et effets actifs, hors
 *  `testBrut` (`drDesTestsBruts`) ; `surReussite` lit les bonus d'un Test réussi, sinon ceux de toute issue. */
export function charDRBonusOf(c: Combatant, char: CharKey | undefined, cat: Catalogue = catalogueDuProcessus(), surReussite = false): LigneDeDR[] {
  if (!char) return [];
  return [
    ...drDesOps(c, (op) => (op.op === 'charDRBonus' && !op.testBrut && op.characteristic === char && !!op.surReussite === surReussite ? valeurSansTirage(op.bonus, c, cat) : 0), cat),
    ...drDesEffetsActifs(c, (b) => 'characteristic' in b && !b.testBrut && b.characteristic === char && !!b.surReussite === surReussite),
  ];
}

/** Une op `incomingAttackMod` de `cible` donne-t-elle `effet` aux attaques de portée `mode` ? HEPG 42 l.69 */
export const assautFausse = (cible: Combatant, mode: Weapon['type'], effet: 'bouclierSansEffet' | 'localisationAuChoix', cat: Catalogue): boolean =>
  passiveMods(cible, cat).some(({ op }) => op.op === 'incomingAttackMod' && !!op[effet] && (op.mode === mode || op.mode === 'all'));

/** Les lignes de l'op `incomingAttackMod` des États, des traits, des effets actifs et des auras (`passifsProjetes`) et des passifs projetés de `cible` que reçoit
 *  `opts.attaquant` pour une attaque de portée `mode`, rangées par unité, chacune au nom de son octroyeur. Une `rangee`
 *  déjà tenue par `opts.deja` ou par une ligne retenue ne compte pas ; `saufAttaquant` se lit sur `opts.attaquant`.
 *  États en pourcentage : LDB 16 l.13, l.29, l.37, l.137 ; en DR : CRB 036 l.153, l.159, l.163 ; en Avantage :
 *  CRB 042 l.13, l.61, l.109. Traits et effets : LDB 85 l.253, l.257 ; LRCC 23 l.411. Circonstance : LDB 14 l.48 ; LSS 38 l.76.
 *  Psychologie, la seule source de l'affliction (`vs`) : CRB 041 l.25. Les ops bornées à des environnements
 *  (`environments`) sont celles que rend `opts.milieu`, et lui seul (ADE II 04 l.504). */
export function incomingAttackLines(
  cible: Combatant, mode: 'melee' | 'distance',
  opts: { attaquant?: Combatant; flankRear?: boolean; deja?: readonly LigneDeModificateur[]; sansCouvert?: boolean; milieu?: EnvironnementDeScene } = {},
  cat: Catalogue = catalogueDuProcessus(),
): LigneDeModificateur[] {
  type Apport = Extract<GameOp, { op: 'incomingAttackMod' }>;
  // La rangée `couvert` est celle de la règle `cible-sous-couverture`, que l'attaquant peut ignorer (`sansCouvert`).
  // CRB 036 l.159 ; CRB 021 l.588
  const tenue = opts.deja?.find((l) => memeSource(l.ref, { category: 'regles', id: 'cible-sous-couverture' }));
  const couvert = tenue && ('dr' in tenue ? 10 * tenue.dr : 'value' in tenue ? tenue.value : undefined); // CRB 024 l.60
  const rangees = new Set<string>(opts.sansCouvert || (tenue && couvert === undefined) ? ['couvert'] : []);
  const retenu = (op: Apport): boolean => {
    if (!op.amount && op.unite !== 'avantage') return false;
    if (op.mode !== mode && op.mode !== 'all') return false;
    if (opts.milieu ? !op.environments?.includes(opts.milieu) : op.environments) return false;
    if (op.saufAttaquant && opts.attaquant && hasCondition(opts.attaquant, op.saufAttaquant.id, cat)) return false;
    if (!op.rangee) return true;
    if (rangees.has(op.rangee) || (couvert !== undefined && (op.unite || op.amount >= couvert))) return false;
    rangees.add(op.rangee);
    return true;
  };
  const ligne = (op: Apport, label: string, ref: CodexTarget | undefined, montant: number): LigneDeModificateur =>
    op.unite === 'dr' ? { label, famille: 'circonstance', ref, dr: montant }
      : op.unite === 'avantage' || op.unite === 'desavantage' ? { label, famille: 'circonstance', ref, sens: op.unite, cause: ref ? `${ref.category}/${ref.id}` : label }
        : { label, famille: 'circonstance', ref, value: montant };
  const etats: LigneDeModificateur[] = [];
  const effets: LigneDeModificateur[] = [];
  const traits: LigneDeModificateur[] = [];
  let meilleur: ModLine | undefined;
  let flanc: ModLine | undefined;
  const sansEffet = etatsSansEffetSurLAttaque(cible, cat); // DPG 21 l.195
  for (const m of passiveMods(cible, cat)) {
    if (m.op.op !== 'incomingAttackMod' || m.src?.category === 'traits' || !retenu(m.op)) continue;
    if (m.op.amount > 0 && m.kind === 'etat' && m.src && sansEffet.has(m.src.id)) continue;
    if (m.op.vs === 'source' ? !opts.attaquant || m.sourceId !== opts.attaquant.id : m.op.vs && !adverseDuDehors(opts.attaquant, cible, m.src)) continue;
    const l = { ...passivePartLine(m, m.op.amount, cat), famille: 'circonstance' as const };
    if (m.kind !== 'etat') effets.push(ligne(m.op, l.label, l.ref, m.op.amount - (m.op.rangee ? couvert ?? 0 : 0))); // DPG 34 l.419
    else if (m.op.unite === 'dr') etats.push(ligne(m.op, l.label, l.ref, m.op.amount));
    else if (m.op.unite) { const sens = m.op.unite; if (!etats.some((x) => 'sens' in x && x.sens === sens)) etats.push(ligne(m.op, l.label, l.ref, m.op.amount)); }
    else if (m.op.flankRear) { if (opts.flankRear && l.value > (flanc?.value ?? 0)) flanc = l; }
    else if (l.value > (meilleur?.value ?? 0)) meilleur = l;
  }
  for (const t of cible.traits ?? []) {
    const trait = entreeDe('traits', t.id, cat);
    const parUnite = new Map<Apport['unite'], Apport>();
    for (const op of trait?.passive ?? []) {
      if (op.op !== 'incomingAttackMod' || !retenu(op)) continue;
      const deja = parUnite.get(op.unite);
      parUnite.set(op.unite, deja ? { ...deja, amount: deja.amount + op.amount } : op);
    }
    for (const op of parUnite.values()) if (op.amount || op.unite === 'avantage' || op.unite === 'desavantage') traits.push(ligne(op, trait!.label, { category: 'traits', id: t.id }, op.amount));
  }
  // Une aura ne compte qu'une fois par source, au montant le plus fort ; celle qui a un `kind` est déjà dans `passiveMods`. LDB 85 l.262 ; DPG 21 l.117
  const auras = new Map<string, LigneDeModificateur>();
  const force = (l: LigneDeModificateur | undefined): number => Math.abs((l && 'value' in l ? l.value : l && 'dr' in l ? l.dr : 0) ?? 0);
  for (const m of cible.passifsProjetes ?? []) {
    if (m.kind || m.op.op !== 'incomingAttackMod' || !retenu(m.op)) continue;
    const { label, ref } = passivePartLine(m, m.op.amount, cat);
    const cle = `${m.op.unite ?? ''} ${ref ? `${ref.category}/${ref.id}` : label}`;
    const l = ligne(m.op, label, ref, m.op.amount);
    if (!auras.has(cle) || force(l) > force(auras.get(cle))) auras.set(cle, l);
  }
  return [...[meilleur, flanc].filter((l): l is ModLine => !!l?.value), ...etats, ...traits, ...effets, ...auras.values()];
}

/** `attaquant`, du camp adverse de `cible`, ne reçoit rien lui-même de la source `src` ? LRCC 23 l.279 */
const adverseDuDehors = (attaquant: Combatant | undefined, cible: Combatant, src: CodexTarget | undefined): boolean =>
  !!attaquant && campOf(attaquant) !== campOf(cible) && !attaquant.passifsProjetes?.some((p) => memeSource(p.src, src));

/** La Condition `cond` d'un modificateur de Test, l'autre partie `cibleDuSort` figée en l'id de `cible`. VDM 08 l.548 */
function figerLaCible(cond: ConditionDuTest, cible: Combatant | undefined): ConditionDuTest {
  switch (cond.kind) {
    case 'all': case 'any': return { ...cond, of: cond.of.map((x) => figerLaCible(x, cible)) };
    case 'not': return { ...cond, of: figerLaCible(cond.of, cible) };
    case 'interlocuteur':
      if (cond.cibleDuSort !== true) return cond;
      if (!cible) throw new Error('op `testMod` : `cibleDuSort` sans cible au contexte (`OpsCtx.victime`), que pose la passe du lanceur.');
      return { ...cond, cibleDuSort: cible.id };
    default: return cond;
  }
}

/** Ce que l'op passive `incomingTestMod` de `cible`, projetée sur elle comprise (`passifsProjetes`), impose à un Test au `sujet` opposé à elle, sous l'environnement `milieu`
 *  de la Scène : sur la cible du jet et sur son DR, chaque unité sous ses pools (`sousLesPools`). ADE II 04 l.498, l.501, l.504 ;
 *  LDB 46 l.119 ; LDB 47 l.212 */
export function incomingTestLines(
  cible: Combatant, sujet: SujetDuJet & Pick<EtatTestCtx, 'contexte' | 'psych'>, milieu: EnvironnementDeScene | undefined, cat: Catalogue = catalogueDuProcessus(),
): { surLaCible: ModLine[]; surLeDR: LigneDeDR[] } {
  const subis = [...passiveMods(cible, cat), ...(cible.passifsProjetes ?? []).filter((m) => !m.kind)];
  const auTest = (unite: 'dr' | undefined) => sousLesPools(subis.filter(({ op }) =>
    op.op === 'incomingTestMod' && op.unite === unite && (!op.skills || op.skills.some((s) => sujet.skill && refCouvre(s, sujet.skill)))
    && (!op.contexte || contexteTenu(op.contexte, sujet, cat)) && (!op.environments || (!!milieu && op.environments.includes(milieu)))), montantSubi, cat)
    .map((m) => ({ ...passivePartLine(m, montantSubi(m), cat), famille: 'circonstance' as const }));
  return { surLaCible: auTest(undefined), surLeDR: auTest('dr').map(({ value: dr, ...ligne }) => ({ ...ligne, dr })) };
}
const montantSubi = (m: PassiveMod): number => (m.op as Extract<GameOp, { op: 'incomingTestMod' }>).amount;

/** La source des ops du contexte `ctx` est-elle un Sort (ni Bénédiction ni Miracle), le contrecoup d'un Sort, ou un objet
 *  magique ? La créature magique se lit sur le lanceur (`attackHasKeyword`). VDM 13 l.514, l.518, l.548-550 */
function sourceMagique(ctx: Pick<OpsCtx, 'source' | 'sourceSpellId' | 'weapon'>, cat: Catalogue): boolean {
  if (estMagique(ctx.weapon, cat)) return true;
  const source: EffectSource | undefined = ctx.sourceSpellId ? { kind: 'sort', id: ctx.sourceSpellId } : ctx.source;
  switch (source?.kind) {
    case 'sort': return !isPrayerFamily(entreeDe('spells', source.id, cat)?.family);
    case 'domaine': case 'imparfaite': return true;
    case 'manoeuvre': return !!entreeDe('maneuvers', source.id, cat)?.magic; // LDB 85 l.331
    case 'objet': return estMagique({ qualities: (entreeDe('trappings', source.id, cat)?.qualities ?? []).map(qualityInstance) }, cat);
    default: return false;
  }
}

/** Le Domaine de `source` : celui du Sort, ou le Domaine lui-même. VDM 13 l.510 */
const domaineDeLaSource = (source: EffectSource | undefined, cat: Catalogue): string | undefined =>
  (source?.kind === 'sort' ? entreeDe('spells', source.id, cat)?.domainId?.id : source?.kind === 'domaine' ? source.id : undefined);

/** Ce que subit `cible` sous `ctx` lui vient-il de magie : d'une source magique (`sourceMagique`), ou d'un autre, lanceur ou
 *  assaillant, qui porte le Trait Magique (`attackHasKeyword`) ? VDM 13 l.514, l.518 */
export const vientDeMagie = (cible: Combatant, ctx: Pick<OpsCtx, 'source' | 'sourceSpellId' | 'weapon' | 'caster'>, cat: Catalogue): boolean =>
  sourceMagique(ctx, cat) || (!!ctx.caster && ctx.caster.id !== cible.id && attackHasKeyword(ctx.caster, 'magic', cat));

/** Le Bonus d'Endurance que `c` compte une seconde fois contre le premier coup ; `undefined` sans amorti. LSS 42 l.65 */
export const amortiDuPremierCoup = (c: Combatant, cat: Catalogue): number | undefined =>
  hasActiveFlag(c, 'premierCoupAmorti') ? bonus(effectiveChar(c, 'endurance', cat)) : undefined;

/** Consomme un amorti de `c`, et rend sa ligne ; aucune sans amorti. LSS 42 l.65 */
export function consommerLAmorti(c: Combatant): Applique {
  const libelle = consumeActiveFlag(c, 'premierCoupAmorti');
  return libelle === null ? [] : [entreeDeFait(c, { genre: 'effet', cible: c.id, camp: campOf(c), op: { op: 'premierCoupAmorti' }, valeur: -1 }, { libelle: dataLabel(libelle) })];
}

/** Les Types des Dégâts que l'op `o` fait perdre sous `ctx` : celui qu'elle nomme, ceux de son Sort, celui de l'État qui la
 *  joue, et ceux du coup dont elle joue la Blessure critique. LDB 85 l.298 ; CRB 115 l.202 */
const typesDeLaPerte = (o: Extract<GameOp, { op: 'wounds' }>, ctx: OpsCtx, cat: Catalogue): string[] => [
  ...(o.typeDeDegats ? [o.typeDeDegats.id] : []),
  ...typesDuSort(ctx.sourceSpellId, undefined, cat),
  ...(ctx.source?.kind === 'etat' ? [entreeDe('etats', ctx.source.id, cat)?.typeDeDegats?.id ?? []].flat() : []),
  ...(ctx.origineDuCoup === 'critique' ? ctx.typesDesDegats ?? [] : []),
];

/** Ce qui borne le soin de l'op `o` sous `ctx` (`LimitesDuSoin`). LDB 85 l.298, l.421 ; CRB 115 l.202, l.366 */
const limitesDuSoin = ({ saufLeFeu }: { saufLeFeu?: true }, ctx: Pick<OpsCtx, 'attackKind' | 'source'>): LimitesDuSoin =>
  ({ voie: ctx, ...(saufLeFeu ? { saufLeFeu } : {}) });

/** Les ops qui soignent : Blessures, Blessures critiques, plaies, maladies. */
const OPS_DE_SOIN = ['heal', 'aideMedicale', 'preventInfection', 'cureCriticalWound', 'cureDisease', 'reduceDiseaseDays'] as const;
const estUnSoin = (o: GameOp): o is Extract<GameOp, { op: (typeof OPS_DE_SOIN)[number] }> => OPS_DE_SOIN.some((op) => op === o.op);

// ---------------------------------------------------------------------------
// Ops
// ---------------------------------------------------------------------------

/** Sens PAIRÉ (œil/oreille, LDB 18) — vocabulaire PARTAGÉ par `senseLoss` (perte de l'organe) et la
 *  restriction `skillMod.sense` (le Test SOLLICITE ce sens : Surdité ne pénalise que les Tests de
 *  Perception basés sur l'ouïe, pas ceux basés sur la vue/l'odorat — LDB 18). */
export type PairedSense = z.output<typeof senseSchema>;

/** Mot RÉSERVÉ de `summon.creature` : le Serviteur du dieu du lanceur (`serviteurDe`). LDB 40 l.87, l.96 */
export const SERVITEUR_DIVIN = 'serviteur-divin';

export type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';

/** Aggravation d'une météo imposée : le dé de chaque matin, son seuil, et les axes qu'il impose. MDG 15 l.248 */
export type AggravationMeteo = NonNullable<Extract<GameOp, { op: 'meteoImposee' }>['aggravation']>;

/** Op d'une liste lue par le collecteur `passiveMods` : sans `auTotal` (#3060). */
export type { OpPassive } from '../data/schemas/grammaire/mecanique/typesDesOps';

/** Profil d'ANNULATION d'un effet PASSIF (système unifié) — le « flag de typage » qui dit CE QUI le neutralise.
 *  Porté par chaque `PassiveMod` ; une table `kind → annulateurs` (engine/trauma) applique le gating. */
export type PassiveKind =
  | 'douleur'      // pénalité de douleur (séquelle) : Détermination + Insensible + prothèse 'all'
  | 'mobilite'     // pénalité de mobilité (séquelle de jambe) : idem + prothèse 'movement'
  | 'structurel'   // membre perdu : prothèse 'all' SEULE (ni Détermination ni Insensible)
  | 'sensoriel'    // organe perdu : rien
  | 'maladie'      // symptôme de maladie : Détermination SEULE (pas Insensible)
  | 'faim'         // pénalité de Faim : « Plus besoin de manger »
  | 'magique'      // effet ACTIF (ActiveEffect) : inconditionnel ; pool selon sa SOURCE (`poolDeNonCumul` : Sorts LDB 46 l.119, même Prière LDB 40 l.19), sinon sommé ; expire seul
  | 'etat'         // pénalité/effet d'un État (LDB 16) : pool NON-CUMUL, le pire seul (LDB 16 l.13) ; Exténué ×stacks
  | 'ivresse'      // pénalité d'Ivresse (LDB 09 l.475) : sommée (LDB 14 l.95) ; écartée par la suspension de sa source (`sourceSuspended`)
  | 'intrinseque'; // trait/mutation/qualité : inconditionnel ET ADDITIF (Σ dans la base — corps/équipement permanent)

/** Effet PASSIF porté par un élément (trauma/trait/mutation/qualité…) : une op + son profil d'annulation.
 *  Unité du collecteur unifié `passiveMods` ; `kind` absent ⇒ `intrinseque`.
 *
 *  `src` = IDENTITÉ Codex de l'entité qui porte le passif (l'État pour un `kind:'etat'`, le symptôme
 *  pour un `kind:'maladie'`, le trait pour une aura) — posée par le collecteur, qui la connaît au
 *  moment où il pousse. Elle sert l'AFFICHAGE nommé d'une composante (chip « −30 Brisé » et son
 *  renvoi Codex, `combatTestPenaltyParts`) ; le calcul ne la lit jamais. */
export interface PassiveMod {
  op: OpPassive;
  kind?: PassiveKind;
  /** Entité ÉMETTRICE en ids stables — c'est elle qui NOMME la composante d'un détail de jet et lui
   *  donne son renvoi Codex (`passivePartLine`). À poser à l'ÉMISSION, jamais devinée au rendu. */
  src?: CodexTarget;
  /** Id du combattant qui émet l'aura projetée (`aurasDuCombat`), ou d'un employé qui n'en est pas un (`horsJeu`). */
  de?: string;
  /** Un employé de l'Entreprise du porteur émet le passif (`passifsDuPersonnel`) : aucun combattant de l'état ne porte `de`. ADE3 11 l.21 */
  horsJeu?: true;
  /** La gravure de la rune qui émet l'aura projetée (`aurasDuCombat`). DPG 34 l.271 */
  gravure?: GravureDeRune;
  /** Nom PROPRE de l'émetteur, pour une entité HORS CATALOGUE (armure forgée à la main, mutation
   *  maison) : il n'y a aucune fiche à ouvrir, mais la composante doit rester NOMMÉE — jamais repliée
   *  sur sa famille (« Passif »). Lu par `passivePartLine` quand `src` manque ou ne résout pas. */
  label?: string;
  /** Le passif se VOIT sur le porteur (lésion apparente : Vers du Reik au visage/aux mains) — posé à
   *  l'ÉMISSION, jamais deviné au rendu. Ce que la doctrine appelle « visible » est une propriété de la
   *  part émise, pas du porteur : elle s'agrège par `aPassifVisible` (engine/trauma) et se lit en
   *  Condition `visiblePassive` — une apparence qui suscite la sympathie du passant (LDB 09 l.97). */
  visible?: true;
  /** Durée de l'émetteur qui en a une (effet actif) — posée à l'ÉMISSION, comme `src`. Elle dit la durée
   *  d'un État que la réconciliation dérive de lui (`syncDerivedConditions`). */
  duration?: Duration;
  /** La source de l'affliction psychologique émettrice (`PsychAffliction.sourceId`), posée à l'ÉMISSION : lue par
   *  `incomingAttackMod.vs`. CRB 041 l.25 */
  sourceId?: string;
  /** La spécialisation du Talent émetteur, posée à l'ÉMISSION : lue par `immunitePsy` (CRB 021 l.258) et `issueDeSeance.menaceDeLInstance`. */
  spec?: string;
}

/** La perte de Blessures d'une op `wounds` ou d'une touche sans jet propre, remise au crochet `OpsCtx.onPerteHorsCoup` : ses Blessures, déjà réduites, la
 *  Localisation de ses Critiques (`OpsCtx.location`, sinon le Corps), son auteur et sa mitigation. CRB 038 l.9 ; CRB 042 l.41 */
export interface PerteHorsCoup {
  blessures: number;
  lieu: HitLocation;
  auteur: string | null;
  mitigation: MitigationDesBlessures | null;
  critiqueAZero?: boolean;
  source?: SourceDuFait;
  /** Les Types de ses Dégâts. LDB 85 l.298 ; CRB 115 l.23 */
  types?: readonly string[];
  /** L'emplacement de coque qu'elle frappe, où porte le Critique qui en naît. DPG 30 l.151 */
  emplacement?: DerivationDeTouche['emplacement'];
  /** La perte vient d'une touche sans jet propre, donc d'une attaque : son arme, ses Dégâts avant encaisse, le jet que lit
   *  l'armure ; `onHit` quand les effets de touche de l'arme suivent ; `dejaJugee` quand elle naît d'un effet de touche, le
   *  coup ayant déjà passé la sauvegarde et le Destin de la cible. LDB 63 l.30 ; AA 07 l.36 ; LDB 62 l.254 ; LDB 85 l.98 */
  touche?: { arme: Weapon; degats: number; jet: JetPourToucher; onHit?: { issue?: IssueDeTest }; dejaJugee?: true };
}

/** La source d'une Exposition corruptrice : son niveau avant tout abri de la cible, l'entité et l'auteur de l'op qui
 *  l'impose, la Puissance du Chaos dont elle vient. ADE3 70 l.47 ; HEPG 48 l.29 */
export interface SourceDExposition {
  niveau: ExposureLevel;
  /** Les Points en plus que coûte un échec. Salzenmund 24 l.28 */
  surEchec?: number;
  /** La mutation qu'impose l'échec du Test de seuil. SYL 35 l.97 */
  mutation?: Id<'mutation'>;
  entite?: EffectSource;
  auteurId: string | null;
  /** Le Sort dont le lancer expose. HEPG 40 */
  sort?: string;
  align?: ChaosAlign;
  /** Le nom de ce qui expose, celui du lot d'ops (`OpsCtx.label`). */
  origine?: string;
}

/** Une op que joue l'occupant d'un objet. ADE II 04 l.179 */
export type OpDeLOccupant = Extract<GameOp, { op: 'empriseDeLOccupant' | 'sortDeLOccupant' }>;

/** Ce qu'une op `scheduleRespawn` a tiré : son échéance, le nombre de revenants, leurs Blessures quand elle les dit. */
export interface ReconstitutionTiree { echeance: { jours: number } | { rounds: number }; nombre: number; blessures?: number }

export interface OpsCtx {
  /** Le catalogue de la partie (#5069), lu par `catalogueDu`. */
  catalogue?: Catalogue;
  /** Forge les uids des objets donnés, des armes invoquées et des enchantements (#2907). */
  idNeuf: FabriqueDId;
  /** Résout les références d'objet à la création d'un don ou d'une arme invoquée. #4257 */
  resolveTrapping?: TrappingResolver;
  /** Le trajet où les ops s'appliquent, sa route et son jour, que reçoit pour sujet et pour date l'objet donné qui déclare
   *  une source de lieux (`ContexteDeNaissanceDObjet.trajet`). EDOC 08 l.161 ; MDG 15 l.290 ; MyEdO/game#7023 */
  trajet?: ContexteDeNaissanceDObjet['trajet'];
  /** Référent des formules « (Bonus de X) » (le lanceur d'un sort) ; défaut : la cible. */
  caster?: Combatant;
  /** L'autre combattant de l'événement qui a déclenché le Flow, lu par une Condition `victime` ; la cible du Sort, à la passe
   *  de son lanceur. CRB 115 l.134 ; VDM 08 l.548 */
  victime?: Combatant;
  /** L'auteur des bascules hors de combat que ces ops causent et des États qu'elles posent : le lanceur, l'assaillant
   *  d'une Blessure critique, la source de l'État qui joue ces ops ou fait lutter ; `null` : sans auteur. #5347 */
  auteurId: string | null;
  /** Équipage d'une COQUE (`crewIds` résolus en Combattants) — pour les ops de navire : `removeShipPoste`
   *  démancipe le chef de pièce. Passé par `appliquerCritiqueDeNavire`. */
  crew?: Combatant[];
  /** COQUE dont le Critique est en cours de résolution — sa `ship.lengthM` donne la Taille
   *  (`MDG 12 l.124-131`, via `hullShipSize`) que lisent les tables indexées par bateau (op `fall` : hauteur de chute,
   *  `MDG 13 l.684`). Passée par la porte du coup à l'équipage (`applyCrewHit` en direct, `hullId` de
   *  l'étape pour la voie cascade). Absente = anomalie nommée par l'op, jamais une hauteur de 0. */
  hull?: Combatant;
  /** SORT ou PRIÈRE en cours d'incantation : tout `ActiveEffect` POSÉ par cet `applyOps` en est marqué
   *  (`ActiveEffect.spell`). LDB 46 l.119, l.158-162 ; LDB 40 l.16-19 */
  sourceSpell?: {
    spellId: string; ni?: number; casterId: string; label: string;
    /** Le Domaine où le Sort est lancé (`domaineDuLancement`). HEPG 35 l.29 */
    domaine?: string;
    /** ZONE D'EFFET du sort, DÉJÀ RÉSOLUE par ses lecteurs uniques (`magic.zdeDiameterMeters`,
     *  Surincantation comprise — la géométrie qu'une ZdE a dans le livre, LDB 47 l.28 — dont
     *  `combat/lancer.sourceDuSort` tire le rayon). Les auras de garde (Dôme, Bouclier
     *  anti-flèches) la LISENT ici au lieu de la re-déclarer : la zone d'un sort s'authore à UN endroit,
     *  sa ligne « Cible ». Absente = le sort n'a pas de ZdE chiffrable. */
    zde?: { diametreM: number; rayonM: number };
  };
  /** id STABLE du sort ou de la Prière en cours d'incantation, posé sur tout `ActiveEffect` durable de ce lancement
   *  (`ActiveEffect.sourceSpellId`). Posé par `applyCast` à CHAQUE lancement. */
  sourceSpellId?: string;
  /** Le sort que le porteur vient de dissiper (`onSortDissipe`), que vise un `castPenalty` `dissipe`. DPG 34 l.225 */
  sortDissipe?: string;
  /** Identité du LANCER en cours, sous option de Surincantation : ce que ses ops posent plusieurs fois se somme
   *  (`parLancement`). LDB 47 l.17 */
  lancement?: string;
  /** La divinité de la Prière dont la Colère des dieux pose ces ops (`diviniteDeLaPriere`), lue par `deityBan` et
   *  `deitySkillMod` ; absente, le culte du lanceur (`priestCult`). LDB 40 l.64 ; Lustria 86 l.82 ; #6733 */
  divinite?: string;
  /** Le Sort dont l'incantation a déclenché le contrecoup qui pose ces ops, lu par `oublierLeSort` et par `suppressTalents`
   *  à `talentDuSort`. CRB 070 l.193, l.208 */
  sortDuContrecoup?: string;
  /** L'aire où valent les ops marquées `dansLAire`. CRB 070 l.173 */
  aire?: AireDEffet;
  /** La forme que retient le lanceur (`formesAuChoix`), par l'id de son arme ou de sa créature ; absente : la première offerte. */
  formeChoisie?: string;
  /** EXPOSITION corruptrice (op `corruptionExposure`) de `cible` à `source`, tout abri laissé au crochet — fourni par
   *  `noyau/corruptionFlow.crochetsDeCorruption`. Sans crochet, l'op dit le Test dû (jalon `corruption`) sans le jouer. */
  onCorruptionExposure?: (cible: Combatant, source: SourceDExposition, nature: NatureDInfluence, difficulty?: Difficulty) => EntreeDuJournal[];
  /** Libellé de la source (sort/table) — ActiveEffect.label + journal ; se LIT par `nomDeSource`. */
  label?: string;
  /** ENTITÉ SOURCE des ops en cours (sort, talent, trait, objet, maladie, mutation…) — marquée sur TOUT
   *  `ActiveEffect` posé par cet `applyOps` (`ActiveEffect.source`). Ancrage de règle GÉNÉRAL : c'est
   *  elle qui donne sa fiche Codex à une pastille d'effet, quel que soit le TYPE de source (arbitrage
   *  user 2026-07-18 — « les GameOps sont rattachés à quelque chose »). `sourceSpellId` reste le canal
   *  SPÉCIFIQUE des sorts (anti-spam de buff côté IA) : les deux cohabitent, aucun n'est redondant. */
  source?: EffectSource;
  /** La cause de l'événement qui déclenche ces ops (`TriggerCtx.cause`), lue par la Condition `parCeSort`. EDOC 13 l.443 */
  causeDeLEvenement?: EffectSource;
  /** L'uid de l'objet en jeu, ou de chaque pièce d'un même lot, parmi les objets de la cible, que visent `poserDesQualites`
   *  et `taillerLObjet` ; dans une même liste d'ops, ceux que des `giveTrapping` qui se suivent viennent de donner, d'une
   *  rangée tirée comprise (`onDon`). ADE II 04 l.23-36, l.150-183, l.308-337, l.434-438 */
  objet?: string | readonly string[];
  /** Le graveur de la rune que pose `poserDesQualites`, et sa phrase. DPG 34 l.271 */
  gravure?: GravureDeRune;
  /** Reçoit le lot que donne une liste d'ops imbriquée. ADE II 04 l.23-36 */
  onDon?: (uids: readonly string[]) => void;
  /** Le tirage en cours ne donne que des objets non identifiés, et n'en dit rien d'autre. ADE II 04 l.41, l.154 */
  nonIdentifie?: true;
  /** Le tirage en cours ne rend aucune munition (`poserDesQualites.enMunitions`). ADE II 04 l.250 */
  sansMunitions?: true;
  /** id STABLE de l'effet en cours (langue-indépendant) — marqué sur TOUT `ActiveEffect` posé par cet
   *  `applyOps` (`ActiveEffect.effectId`), même mécanisme que `sourceSpell`/`sourceSpellId` ci-dessus.
   *  Sert l'identité de retrait/détection (`transform`/`endTransform`, chansons de marin…) — JAMAIS le `label`
   *  (affichage, non stable/traductible). */
  effectId?: string;
  /** Une op de la liste en cours, ou d'une liste qui l'englobe, est un `attrMod` de Blessures `auTotal` :
   *  chaque `charMod` posé ici est marqué `ActiveEffect.blessuresAuTotal` (#3060). Dérivé par `applyOps`
   *  et transmis aux descentes ; jamais posé par un site d'application. */
  blessuresAuTotal?: true;
  /** Durée (en Rounds) des `charMod` sans durée propre — celle du sort. */
  defaultDurationRounds?: number;
  /** N° du Round de combat où l'op s'applique ; absent hors combat. */
  round?: number;
  /** Les ops d'une Condition en fin de Round (`fireStatusEffects`) : une op `wounds` n'ôte que ce qui dépasse la plus forte
   *  perte déjà subie (`Combatant.perteDeFinDeRound`). CRB 042 l.11, l.13 */
  pertesDeFinDeRound?: true;
  /** Les ops s'appliquent pendant le Turn de leur auteur (`auteurId`) : la durée « jusqu'à la fin de son prochain Turn »
   *  compte alors ce Turn. CRB 021 l.63 */
  tourDeLAuteur?: boolean;
  /** Les ops s'appliquent à l'ouverture du Tour du porteur (`onTurnStart`) : le tour qu'elles font perdre (`loseTurn`) est
   *  celui qui s'ouvre, pris par `onTourPerdu` quand leur Test se joue après l'ouverture. HEPG 42 l.127 */
  tourQuiSOuvre?: true;
  /** Prend sur le Tour ouvert de `c` ce que `loseTurn` vient de lui ôter. */
  onTourPerdu?: (c: Combatant) => void;
  /** Échéance d'HORLOGE (minutes `gameTime`) des effets actifs d'un sort à durée en
   *  minutes/heures/jours (LDB 47) : devient une durée `{scale:'clock'}` (cf. `durationFromCtx`),
   *  purgée par l'horloge (`purgeClockEffects`). Exclusif de `defaultDurationRounds`. */
  defaultUntilTime?: number;
  /** Durée héritée d'une source ni en Rounds ni d'horloge (`sortDeLEffet`) : jusqu'à un Turn, à des Pénitences, ou pour l'aventure. Exclusive des deux autres. */
  defaultDuree?: Extract<Duration, { scale: 'tours' | 'adventure' | 'penitences' }>;
  /** Le Test qu'une barrière de zone oppose à un déplacement : la zone, le corps qui l'éprouve et celui qui se déplace, le trajet (départ
   *  compris), le rang du point où l'échec l'arrête, et les barrières déjà éprouvées ; ou le Test d'entrée de la zone `zone`, dont l'échec y
   *  inscrit `entrant` (`BattleZone.pris`). VDM 04 l.373-380 ; LDB 42 l.116 ; LDB 49 l.31 */
  franchissement?: { mobile: string; trajet: { x: number; y: number; z?: number }[]; arret: number; eprouvees: string[] } | { entrant: string; zone: string };
  /** Horloge de jeu (minutes) — base des `castPenalty` à durée en minutes/jours. */
  now?: number;
  /** L'issue du Test courant : son DR alimente les échelles « par +N DR » (`PerSL`) des ops, sa Maladresse la Condition
   *  `maladresse`. LDB 12 l.127 */
  issue?: IssueDeTest;
  /** DR du Test d'Incantation du lancer, lu par `PerSL.de: 'incantation'` et le terme `{ sl: 'incantation' }`. LRCC 23 l.235 */
  drDIncantation?: number;
  /** Le jet du Test que l'auteur du Flow a jeté (`FlowTest.jeteur`), dans sa branche : son DR se lit par `PerSL.de: 'auteur'`
   *  et le terme `{ sl: 'auteur' }`, et sa réussite s'oppose au Test opposé qu'elle contient. #7491 */
  jetDeLAuteur?: TestResult & { teste: CeQueTeste };
  /** Le coup d'où naît la Blessure critique dont ces ops sont les effets est magique (`vientDeMagie`). VDM 13 l.514 */
  magique?: true;
  /** Les Types des Dégâts (`damage-types.json`) du coup d'où naît la Blessure critique dont ces ops sont les effets, ou de la
   *  perte dont l'événement `onWoundLoss` se joue : lus par la Condition `typeDesDegats`. LDB 85 l.298 ; CRB 115 l.23 */
  typesDesDegats?: readonly string[];
  /** DR du surplus alloués à l'option du Sort (`pendingCast.overcast.option`), lus par `de: 'option'` ; 0 sans allocation.
   *  LDB 47 l.17 ; LDB 42 l.13 */
  drDOption?: number;
  /** PAS de Surincantation alloués à l'axe Durée (`pendingCast.overcast.duration`) — alimente
   *  `rollTable.extraRollsPerStep` (LDB 47 l.13-17, EDOC 13 l.230+270-276). */
  overcastDurationSteps?: number;
  /** DR alloués à la colonne « Dégât en plus », versés au Projectile que le Flow émet (`missileOvercastDamageBonus`). VDM 02 l.198 */
  overcastDamageSteps?: number;
  /** Jets sur le Tableau RÉELLEMENT choisis par le lanceur (EDOC 13 l.276 : « vous POUVEZ » — décidable,
   *  jamais forcé), borné à `overcastDurationSteps`. Absent = tous les pas alloués (défaut, IA). */
  chosenTableRolls?: number;
  /** Le nom d'un individu de la partie (`nomDIndividu`, `noyau/monde/sceneNpc.ts`), lu par l'`envers` d'un Trait
   *  psychologique accordé (`enversDeLaCible`). VDM 10 l.327 */
  nomDIndividu?: NomDIndividu;
  /** Confie à la cible le choix que l'op lui laisse ; faux, l'op prend le premier. EDOC 13 l.245 ;
   *  ADE II 04 l.109, l.113, l.249 */
  onChoixDOp?: (cible: Combatant, op: OpAChoix, options: readonly ChoixDOp[], ctx: OpsCtx) => boolean;
  /** Marqueur de RÉ-ENTRANCE de l'issue d'un Test (`jouerLIssueDuTest`) : posé sur le flowCtx des effets qu'elle déclenche
   *  (MSRC 16 — Crampes). Threadé jusqu'à un nœud Flow `test` (le FM de palier 2) routé en cascade : son étape est
   *  tamponnée `meta.issueTue`, sa propre issue ne se joue pas (garde qui survit à la cadence asynchrone du héros). */
  issueTue?: boolean;
  /** Blessures RÉELLEMENT infligées par le lancement courant (Projectile magique) — base du Vol de
   *  vie (op `lifeSteal`). Posé par la résolution missile avant d'appliquer les ops du lanceur. */
  woundsDealt?: number;
  /** Dégâts du coup qui cause l'effet (`AttackResult.damage`), que lit la Formula `{degatsDuCoup}`. EDOC 07 l.347 */
  degatsDuCoup?: number;
  /** Blessures que la cible de l'op `wounds` reçoit, réduites et avant le plafond de ses PB (`woundsDealt`) —
   *  lues par la Condition `compare` (`{ field: 'blessuresRecues' }`). LDB 51 l.17 */
  blessuresRecues?: number;
  /** Les défenses de la `victime` contre l'attaque dont ces ops sont les effets : les Blessures qu'un objet retranche, le Bonus
   *  d'Endurance compté une seconde fois. ADE II 04 l.481 ; LSS 42 l.65 */
  defenses?: { absorption?: number; amorti?: number };
  /** Les dés tombés à la porte pour CES ops, par clé (`cleDeDe`), tels que `demandesDeDes` les a annoncés : chaque dé posé
   *  remplace son tirage. Indexés sur le rang de l'op dans ce tableau, ils ne descendent pas aux ops imbriquées (`imbrique`).
   *  #1508 */
  des?: ReadonlyMap<string, number>;
  /** Valeur du jet courant d'une op `rollThreshold` — résout les Formula `{rolled}` des ops de palier. */
  rolled?: number;
  /** INDICE de l'attaque naturelle d'une MANŒUVRE en cours (« Morsure +10 ») — résout les Formula
   *  `{indiceOf}` (Dégâts authorés en GameOp). Posé par le résolveur de manœuvre. */
  indice?: number;
  /** Nombre de PIONS de l'État qui déclenche un `effects: onRoundEnd` — résout les Formula `{stacks:'self'}`
   *  (Empoisonné « 1 PB/pion », En Flammes « +1/pion »). Posé par le bus à la diffusion d'un effet d'État. */
  stacks?: number;
  /** Écart d'Avantage avec les adversaires Engagés — résout `{engagedAdvantageGap:true}` ET la Condition
   *  `engagedAdvantageGap` (Instable). Calculé sur la `battle` par le dispatcher de combat. */
  engagedAdvantageGap?: number;
  /** Avance d'Avantage SIGNÉE sur tous les adversaires Engagés — résout la Condition `engagedAdvantageLead`
   *  (Absorption : `> 0` = strictement supérieur à tous). Calculée sur la `battle` par le dispatcher. */
  engagedAdvantageLead?: number;
  /** Localisation de la touche courante (dé inversé) — lue par la Condition Flow `location` (Assommante). */
  location?: HitLocation;
  /** L'emplacement de coque touché (`AttackResult.emplacement`). EER 014 l.49 */
  emplacement?: string;
  /** Les ops visent un bras tiré parmi ceux de la cible (`brasPresents`) : la porte en doit le dé (`CLE_DU_MEMBRE`), et il tient
   *  lieu de `location`. CRB 038 l.160 */
  membreAleatoire?: 'bras';
  /** Ce qui fait durer la retenue qu'un gantelet verrouillé pose pendant ces ops (`lierLaRetenue`). AA 08 l.236 */
  causeDeRetenue?: ActiveEffect['tantQue'];
  /** KIND de l'attaque courante (`creatureAttackKind` : 'morsure'/'cornes'/…) — lu par la Condition Flow
   *  `attackKind` (Vampirique : Vol de vie sur Morsure seulement). */
  attackKind?: string;
  /** CRB 038 l.92 */
  origineDuCoup?: ActiveEffect['origineDuCoup'];
  critiqueId?: string;
  /** L'occurrence de la Blessure critique dont ces ops sont les effets, que le feu n'a pas causée : la Régénération ôte ce
   *  qu'elles posent (`regenererLesCritiques`). LDB 85 l.296-298 ; CRB 115 l.202 */
  regenerable?: string;
  /** Matière de l'arme qui touche le porteur (`onHitTaken`, `onAttacked`) — lue par la Condition Flow `armeAdverse`. */
  matiereAdverse?: MatiereDObjet;
  /** L'attaque qui touche le porteur est un contact du corps (`onHitTaken`, `onAttacked`) — lue par la Condition Flow `armeAdverse`. */
  contactDuCorps?: boolean;
  /** Groupe de l'arme du coup (`onHitTaken`, `onAttacked`, `onCrit`) — lu par la Condition Flow `armeDuGroupe`. */
  groupeAdverse?: string;
  /** Main de l'arme qui touche le porteur (`onHitTaken`, `onAttacked`) — lue par `wounds { apFrom: 'membreAttaquant' }`. LRCC 23 l.245 */
  mainAdverse?: Main;
  /** CAUSE de l'effarouchement courant ('noise'/'magic', LDB 85 l.197) — lue par la Condition Flow
   *  `startleCause` (exemption Dressé : Guerre ignore les bruits, Magie ignore la magie). */
  startleCause?: 'noise' | 'magic';
  /** L'instance d'affliction psychologique dont l'effet est joué — lue par `endPsych { instance }`. Posée par
   *  le dispatcher des états psy (`noyau/triggeredEffects.ts`). */
  affliction?: PsychAffliction;
  /** Verdict de cette instance sur sa Cible en vue — résout la Condition `cibleEnVue`. Précalculé par le
   *  dispatcher de combat. */
  cibleEnVue?: CibleEnVue;

  /** Les alliés au contact du porteur — résolvent la Condition `allieAuContact`. Précalculés par le dispatcher de combat. */
  alliesAuContact?: ActorView[];
  /** Le porteur, actif, a-t-il bougé ou agi pendant son tour — précalculé par le dispatcher de combat sur la `battle`.
   *  Résout la Condition `aBougeOuAgi`. */
  aBougeOuAgi?: boolean;
  /** L'effet se joue-t-il hors de tout Tour, à l'ouverture du combat ou entre deux Rounds : la réserve d'un véhicule qui sort de
   *  sa plage sûre y attend le début du Round. EW 18 l.13-15 */
  horsDuTour?: true;
  /** L'événement met-il en jeu l'élan du porteur (`onGainCondition` : `FaitsDeLaPose` ; `onToucheMalgreLaDefense`).
   *  Résout la Condition `elanEnJeu`. CRB 021 l.518 ; CRB 021 l.522 */
  elanEnJeu?: boolean;
  /** Le lancer dont ces ops sont les effets est-il une Incantation Critique : résout la Condition `incantationCritique`.
   *  LDB 46 l.26-32 ; LRCC 23 l.257 */
  incantationCritique?: boolean;
  /** Gain de Corruption de `cible` AVEC seuil → mutation (`noyau/corruptionFlow.crochetsDeCorruption`) ;
   *  sans hook, l'op `corruption` incrémente simplement le compteur. */
  onCorruption?: (cible: Combatant, n: number, suite: SuiteDeCorruption) => Applique;
  /** Perte de Blessures hors d'un coup, ou touche sans jet propre (`PerteHorsCoup.touche`) (`noyau/combat/perteHorsCoup.crochetsDeBlessure`), suivie de ses Blessures critiques ;
   *  rend les Blessures perdues. Absent, `perteSansCritique`. LDB 18 l.17 ; CRB 038 l.9 */
  onPerteHorsCoup?: (cible: Combatant, perte: PerteHorsCoup, sortie: Applique) => number;
  /** Branché par la couche state (`noyau/combat/enchainement.crochetDuProjectile`) : TOUCHE `cible` du Projectile magique d'une op `wounds`
   *  à `projectile`, à `lieu`, des Dégâts `degats` avant DR et Bonus de Force Mentale ; rend les Blessures reçues. Sans crochet (moteur
   *  pur), l'op reste inerte. LDB 46 l.101 */
  onProjectile?: (cible: Combatant, op: Extract<GameOp, { op: 'wounds' }>, touche: { degats: number; lieu: HitLocation }, ctx: OpsCtx, sortie: Applique) => number;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : qui reçoit les Dégâts à la place de `cible`, et ce
   *  qu'il ajoute à son Bonus d'Endurance contre eux ; `null` si personne. LDB 43 l.107 ; CRB 067 l.288 */
  martyrDe?: (cible: Combatant) => { pretre: Combatant; ajoutAuBE: number } | null;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : INFLIGE la Blessure critique de l'op
   *  `blessureCritique`. Sans crochet (moteur pur), l'op reste inerte. CRB 037 l.45 */
  onBlessureCritique?: (cible: Combatant, blessure: Extract<GameOp, { op: 'blessureCritique' }>, sortie: Applique, sort: SortDeLIllusion) => void;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : JOUE l'op `dissiper` sur `cible`
   *  et la fin de ce qu'elle ôte. Sans crochet (moteur pur), l'op reste inerte. RM 48 l.49-51 */
  onDissiper?: (cible: Combatant, op: Extract<GameOp, { op: 'dissiper' }>, sortie: Applique, auteur: Combatant | undefined) => void;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : OUVRE à la porte le Test que la règle
   *  `source` impose à `cible`. CRB 037 l.45 */
  onTestImpose?: (cible: Combatant, epreuve: FlowTestNode, source: EffectSource) => void;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : OUVRE le dé de la pièce d'armure de
   *  `cible` que le fait `menacee` d'une op dit. Sans crochet (moteur pur), la pièce reste intacte. ADE3 27 l.21 */
  onPieceMenacee?: (cible: Combatant, fait: FaitDObjet) => void;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : OUVRE à la porte le dé du temps d'une
   *  maladie contractée ou prolongée ; sans lui, l'op `contractDisease` lève. LDB 20 l.10-14 */
  onTempsDeMaladie?: OuvreurDeTemps;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : la chute de `metres` compte-t-elle comme
   *  délibérée ? `true` : son Test est ouvert à la porte et la joue, l'op `fall` s'arrête là. CRB 021 l.109 */
  onChute?: (cible: Combatant, metres: number) => boolean;
  /** GAIN d'Avantage de l'op `gainAdvantage`, fourni par le noyau (`noyau/combat/advantagePool.ts`
   *  `campGain` : seul point de gain en combat, AA 11 l.11-13, LDB 10 l.364). Absent : `engine/elan.gagnerLElan`. */
  onGainAdvantage?: (c: Combatant, n: number) => void;
  /** Branché par la couche state (`campAdvantageHooks`) : DÉBITE `n` (ou tout) de l'Avantage de `c` par la porte du camp
   *  (`campSpend`), la réserve sous l'Avantage de groupe. Sans crochet (moteur pur), l'élan de la fiche. AA 11 l.37 ; CRB 116 l.15 */
  onSpendAdvantage?: (c: Combatant, n: number | 'tout') => void;
  /** Branché par la couche state en combat : reçoit l'objet de l'inventaire qu'un combattant LÂCHE (op `disarm`), déjà
   *  retiré de lui (`laisserTomber`), pour le déposer au sol à sa case. Sans crochet (moteur pur, hors combat), l'arme
   *  quitte la main et reste à son porteur (`lacherLArme`). */
  onLacher?: (c: Combatant, objet: ItemInstance) => void;
  /** Branché par la couche state (`noyau/combat/coup.crochetDeZone`) : POSE la zone d'une op `zone` qui porte sa durée
   *  (`durationRounds`, déjà tirée en `rounds`) sur `cible`, ou au point `centreDeZone`. Sans crochet (moteur pur), l'op
   *  reste inerte. */
  onZone?: (op: Extract<GameOp, { op: 'zone' }>, rounds: number, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branchés par la couche state (`noyau/combat/crochets.crochetsDInvocation`) : JOUENT l'op `summon`, ou programment l'op
   *  `scheduleRespawn` à son délai, à son nombre et à ses Blessures (`ReconstitutionTiree`), pour l'invocateur, `caster` sinon `cible`. Sans
   *  crochet (moteur pur), l'op reste inerte. #5698 */
  onInvocation?: (op: Extract<GameOp, { op: 'summon' }>, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  onReconstitution?: (op: Extract<GameOp, { op: 'scheduleRespawn' }>, tirage: ReconstitutionTiree, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/crochets.crochetsDInvocation`) : fait désigner à `caster` la cible de ses invoqués, `cible`
   *  quand elle est un autre que lui (op `donnerUnOrdre`). Sans crochet (moteur pur), l'op reste inerte. LDB 49 l.85 */
  onOrdre?: (op: Extract<GameOp, { op: 'donnerUnOrdre' }>, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/enchainement.crochetDImparfaite`) : JOUE l'op `incantationImparfaite` sur `cible`. Sans crochet
   *  (moteur pur), l'op reste inerte. ADE II 04 l.162 */
  onImparfaite?: (op: Extract<GameOp, { op: 'incantationImparfaite' }>, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/passive.crochetDeLOups`) : TIRE le Tableau des Oups ! pour `cible`, au d100 `jetDuTest` du
   *  Test manqué. Sans crochet (moteur pur), l'op reste inerte. HEPG 30 l.17 */
  onOups?: (cible: Combatant, jetDuTest: number) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/crochets.crochetDeLaFrayeur`) : fait ÉPROUVER à `cible` la Peur ou la Terreur d'Indice
   *  `indice` que lui inspire le lot `ctx` de l'auteur `auteurId`, ou l'auteur lui-même à `source` (op `beginPsych`). Sans crochet
   *  (moteur pur), l'op reste inerte. LDB 21 l.25, l.54-56 ; VDM 10 l.556 */
  onFrayeur?: (cible: Combatant, frayeur: { kind: string; indice: number; source?: Extract<GameOp, { op: 'beginPsych' }>['source'] }, auteurId: string, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combatEffects.crochetDeLOccupant`) : JOUE les ops de l'occupant des objets de `cible` qui
   *  portent la Qualité `ctx.source`. Sans crochet (moteur pur), l'op reste inerte. ADE II 04 l.179 */
  onOccupant?: (op: OpDeLOccupant, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : MET LE FEU à la coque `coque`, `n` États d'une
   *  op `condition` dont l'État en devient un autre sur une coque (`EtatData.surUneCoque`). Sans crochet (moteur pur), rien.
   *  MDG 13 l.588 ; EER 014 l.68 */
  onCoqueEnFlammes?: (coque: Combatant, n: number, ctx: OpsCtx) => Applique;
  /** Branché par la couche state (`noyau/combat/perteHorsCoup.crochetsDeBlessure`) : RAMÈNE à la surface la coque en plongée `coque`
   *  (op `remonterEnSurface`). Sans crochet (moteur pur), rien. DPG 30 l.115 */
  onRemontee?: (coque: Combatant) => Applique;
  /** Branché par la couche state (`noyau/combat/enchainement.crochetDePoussee`) : REPOUSSE `cible` de `metres` (DR compris) et
   *  rend la distance parcourue en mètres et ce qu'elle heurte. Sans crochet (moteur pur), l'op reste inerte. #5698 */
  onPoussee?: (op: Extract<GameOp, { op: 'push' }>, metres: number, cible: Combatant, ctx: OpsCtx) => {
    parcourus: number; heurte: 'obstacle' | 'occupant' | null;
  };
  /** Branché par la couche state (`noyau/combat/crochets.crochetDeTeleportation`) : OUVRE le choix de la case où `cible` se
   *  téléporte, à `metres` au plus (DR compris), et rend si elle se téléporte. Sans crochet (moteur pur), l'op reste
   *  inerte. #5698 */
  onTeleportation?: (op: Extract<GameOp, { op: 'teleport' }>, metres: number, cible: Combatant, ctx: OpsCtx) => boolean;
  /** Branché par la couche state (`noyau/meteoDuLieu.crochetDuCiel`) : le ciel du lieu prend `minutes` durant la météo de l'op ; rend si
   *  elle est posée, un axe au choix la remettant à son auteur. TOS 28 l.164 */
  onMeteo?: (cible: Combatant, op: Extract<GameOp, { op: 'meteoImposee' }>, minutes: number, ctx: OpsCtx) => boolean;
  /** Branché par la couche state (`noyau/lienDeLaBete.crochetDuLien`) : LIE la bête possédée `cible`, ou lui fait perdre un
   *  Trait appris, ou crée le familier de `cible`, ou libère la bête de charge d'avant `cible`, et rend ce qui s'écrit au journal. Sans crochet (moteur pur), l'op reste inerte. #7465 */
  onBetePossedee?: (cible: Combatant, op: Extract<GameOp, { op: 'lierLaBete' | 'naitreLeFamilier' | 'desapprendreLeTrait' | 'allegeance' }>, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/revelation.crochetDeRevelation`) : rend ce que `op` révèle de `cible` au lanceur, `quantite`
   *  étant son rayon en mètres ou son nombre d'indices. Sans crochet (moteur pur), l'op ne dit rien. #6255 */
  onRevelation?: (cible: Combatant, op: RevelationAuLanceur, quantite: number, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/etatsPosesDesLieux.crochetDeLEtatDuLieu`) : pose au lieu du groupe la terre de `op`, pour `n` saisons ou
   *  années, et rend ce qui s'écrit au journal. Sans crochet (moteur pur), l'op reste inerte. #6255 */
  onEtatDuLieu?: (op: Extract<GameOp, { op: 'poserLEtatDuLieu' }>, n: number) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/enfants.crochetDeLaConception`) : l'enfant que conçoit `parent`, qui vient de consentir, avec
   *  qui a consenti au même lancer. Sans crochet (moteur pur), le consentement tient sans effet. LDB 43 l.50 */
  onConception?: (parent: Combatant) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/entreeDansLAura.crochetDuBruit`) : `emetteur` fait un bruit fort. Sans crochet (moteur pur), l'op reste
   *  inerte. LDB 48 l.219 */
  onBruit?: (emetteur: Combatant) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/feuDuDecor.crochetDuFeu`) : allume ou éteint les feux du décor, et sous `portes` ceux que l'on y tient, de `casesDeZone`, sinon de
   *  `centreDeZone` ou de la case de `cible`, et rend ce qui s'écrit au journal. Sans crochet (moteur pur), l'op reste inerte. VDM 10 l.262-270 */
  onFeuDuDecor?: (op: Extract<GameOp, { op: 'feuDuDecor' }>, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/decorAgrandi.crochetDuDecorAgrandi`) : agrandit le décor `cible`, et rend ce qui s'écrit au
   *  journal. Sans crochet (moteur pur), l'op reste inerte. VDM 06 l.347 */
  onDecorAgrandi?: (op: Extract<GameOp, { op: 'agrandirLeDecor' }>, cible: Combatant) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/porteDuDecor.crochetDeLaPorte`) : défait `nombre` verrous de la porte ou du contenant `cible`, ou
   *  referme sa porte, et rend ce qui s'écrit au journal. Sans crochet (moteur pur), l'op reste inerte. LDB 47 l.107, l.267 */
  onPorteDuDecor?: (op: Extract<GameOp, { op: 'porteDuDecor' }>, cible: Combatant, nombre: number) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/incantation.crochetDeZoneDeplacee`) : fait choisir à `cible` la case où vont les zones de son
   *  Sort, celui de la source du contexte, ou les fait entendre à `entendueAM` sur place. Sans crochet (moteur pur), l'op reste inerte. LDB 48 l.100 ; LRCC 23 l.269 ; CRB 070 l.365 */
  onZoneDeplacee?: (cible: Combatant, ctx: OpsCtx, entendueAM?: number) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/retraitDuJeu.crochetDuRetraitDuJeu`) : sort `cible` de la rencontre, que l'effet déjà posé
   *  y ramène. Sans crochet (moteur pur), seul l'effet se pose. VDM 09 l.383 */
  onRetraitDuJeu?: (cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Branché par la couche state (`noyau/combat/crochets.crochetDuCavalier`) : joue le Flow d'`aLAutreEnSelle` sur le cavalier ou la monture de `cible`, ou
   *  jette `cible` de sa monture. Sans crochet (moteur pur), l'op reste inerte. VDM 11 l.263 */
  onCavalier?: (op: Extract<GameOp, { op: 'aLAutreEnSelle' | 'desarconner' }>, cible: Combatant, ctx: OpsCtx) => EntreeDuJournal[];
  /** Point où se pose la zone d'une op `zone`, ou autour duquel arrivent les créatures d'une op `summon`, quand ce n'est pas la
   *  case de sa cible : le point d'arrivée d'une arme lancée qui manque (LDB 14 l.142 ; #4202), la zone visée du Sort
   *  (LDB 50 l.94, l.106). */
  centreDeZone?: { x: number; y: number; z?: number };
  /** Les cases que couvre la Zone d'Effet du Sort. LDB 47 l.28 */
  casesDeZone?: readonly { x: number; y: number; z?: number }[];
  /** Ids des combattants que le lancer laisse désigner (nœud `repartition`) : ceux que le Sort touche ou, sans zone ni
   *  nombre de cibles, ceux à sa portée (`noyau/combat/incantation.ciblesDesignables`). VDM 06 l.427 ; Lustria 78 l.77, l.105 */
  ciblesDesignables?: readonly string[];
  /** Ids des combattants que le lancer a atteints, que garde un geste offert (`ActiveEffect.gesteOffert.cibles`) et que compte
   *  la Condition `touches`. LDB 49 l.43 ; ADE3 64 l.21 */
  ciblesDuSort?: readonly string[];
  /** Clause d'Avantage de groupe (AA) du Trait Redoutable (`MDG 16 l.13`) : branché par le store
   *  (`noyau/combat/advantagePool.ts` `creditOpposingAdvantage`, fourni par `turnHooks.fireTurnEdgeTriggers`
   *  pour `onTurnStart`) sur l'op `topUpAdvantage{feedOpposingPool:true}` — crédite `n` (l'Indice PLEIN) à la
   *  réserve du camp OPPOSÉ. Sans contexte (moteur pur/tests, hors mode groupe), la clause est inerte. */
  onOpposingAdvantage?: (n: number) => EntreeDuJournal[];
  /** ARME du coup courant — quand un `op:'wounds' { weaponHit:true }` résout les Blessures comme un coup
   *  d'arme (`woundsFromHit` : qualités + armure à `location` + BE). Posé par le routeur d'attaque (S4) et
   *  par les effets d'AIRE d'une arme (munitions). Absent → l'op reste en mode Formula. */
  weapon?: Weapon;
  /** Le jet pour toucher de ce coup d'arme, que lit l'armure de la cible, ou le Test d'Incantation du lancer, qui place le Projectile que
   *  son Flow émet. LDB 63 l.86 ; CRB 087 l.48 ; LDB 46 l.101 */
  jet?: JetPourToucher;
  /** L'arme TENUE que vise le coup courant (l'arme de parade du désarmé, CRB 021 l.195) : l'op `disarm` la fait perdre au
   *  lieu de résoudre la main depuis `location`. */
  armeVisee?: Weapon;
  /** Uid de l'objet que `caster` vient d'utiliser (`onObjetUtilise`), porté par la cible ou pièce d'un de ses postes. DPG 34 l.431 */
  objetUtilise?: string;
}

/**
 * Durée d'un effet actif posé au cours d'une incantation, dérivée du contexte. Échelles mutuellement
 * exclusives (cf. `engine/duration.ts`) : horloge (minutes/heures/jours, LDB 47) prime ; sinon Rounds ;
 * sinon permanent (effet sans durée déclarée, retiré explicitement) — aucune sentinelle de repli.
 */
export function durationFromCtx(ctx: Pick<OpsCtx, 'defaultUntilTime' | 'defaultDurationRounds' | 'defaultDuree'>): Duration {
  if (ctx.defaultDuree) return ctx.defaultDuree;
  if (ctx.defaultUntilTime != null) return { scale: 'clock', until: ctx.defaultUntilTime };
  if (ctx.defaultDurationRounds != null) return { scale: 'rounds', left: ctx.defaultDurationRounds };
  return { scale: 'permanent' };
}

/** Ce que lit `durationFromCtx` pour rendre la durée `d`. LDB 46 l.119 */
export const ctxDeLaDuree = (d: Duration): Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime' | 'defaultDuree'> =>
  d.scale === 'rounds' ? { defaultDurationRounds: d.left } : d.scale === 'clock' ? { defaultUntilTime: d.until } : d.scale === 'permanent' ? {} : { defaultDuree: { ...d } };

/** Ce qu'une Blessure critique illusoire garde du Sort qui la donne : ses Rounds, son nom, son identité. RM 48 l.405 */
export type SortDeLIllusion = Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime' | 'sourceSpell' | 'sourceSpellId' | 'label'>;
const sortDeLIllusion = ({ defaultDurationRounds, defaultUntilTime, sourceSpell, sourceSpellId, label }: OpsCtx): SortDeLIllusion => ({
  ...(defaultDurationRounds === undefined ? {} : { defaultDurationRounds }), ...(defaultUntilTime === undefined ? {} : { defaultUntilTime }),
  ...(sourceSpell ? { sourceSpell } : {}), ...(sourceSpellId ? { sourceSpellId } : {}), ...(label ? { label } : {}),
});

/** Ce qu'un `reveler` fait dire à la partie ; ce que la cible porte se lit sur elle. */
export type RevelationAuLanceur = Omit<Extract<GameOp, { op: 'reveler' }>, 'quoi'> & { quoi: Exclude<Extract<GameOp, { op: 'reveler' }>['quoi'], 'maladies' | 'objetsMagiques'> };

/** Champs de DURÉE qu'une op peut porter — consommés à la pose par `durationFromOp`. */
interface OpDuree { durationRounds?: Formula; durationMinutes?: Formula; durationHours?: Formula; durationDays?: Formula; durationWeeks?: Formula; jusquALAube?: true; penitences?: number }

/** L'op porte-t-elle une durée d'HORLOGE intrinsèque ? */
function aUneHorloge(o: OpDuree): boolean {
  return o.durationMinutes != null || o.durationHours != null || o.durationDays != null || o.durationWeeks != null || !!o.jusquALAube;
}

/** Minutes d'HORLOGE intrinsèques de l'op, résolues UNE fois dans `ctx` ; `undefined` sans champ
 *  d'horloge. */
function minutesDHorloge(o: OpDuree, sujets: SujetsDeFormule, ctx: OpsCtx): number | undefined {
  if (!aUneHorloge(o)) return undefined;
  if (o.jusquALAube) return minutesJusquALAube(ctx.now ?? 0, catalogueDu(ctx));
  return formuleDuCtx(o.durationMinutes ?? 0, sujets, ctx) + formuleDuCtx(o.durationHours ?? 0, sujets, ctx) * 60
    + formuleDuCtx(o.durationDays ?? 0, sujets, ctx) * MINUTES_PER_DAY
    + formuleDuCtx(o.durationWeeks ?? 0, sujets, ctx) * minutesParSemaine(catalogueDu(ctx));
}

/** Résout `f` dans le contexte `ctx` de l'op qui la porte : TOUS les termes de contexte (`rolled`, `indiceOf`,
 *  `stacks`, `engagedAdvantageGap`, `woundsDealt`, `degatsDuCoup`, `sl`) y valent leur valeur courante — un terme qu'un
 *  site omettrait vaudrait 0 en silence. `ctx` est lu à l'appel : `woundsDealt` est vivant pendant la
 *  boucle d'`applyOps`. */
function formuleDuCtx(f: Formula, sujets: SujetsDeFormule, ctx: OpsCtx): number {
  const cat = catalogueDu(ctx);
  return resolveFormula(f, { ...referentDuLancer(sujets.ref, sujets.cible, cat), degatsDuCoup: () => ctx.degatsDuCoup ?? 0, ...(ctx.hull ? { reserve: caracDuCombattant(ctx.hull, cat).reserve } : {}) }, ctx.rolled, ctx.indice, ctx.stacks, ctx.engagedAdvantageGap, ctx.woundsDealt, ctx, cat);
}

/** Les sujets d'une Formule d'op : son référent (`ref`, le lanceur à défaut la cible) et la cible de l'op (`surLaCible`). */
interface SujetsDeFormule { ref: Combatant; cible: Combatant }

/** La quantité par DR `q` d'une op, dans son contexte (`quantiteParDR`). */
const quantiteDuCtx = (q: FormuleParDR | undefined, sujets: SujetsDeFormule, ctx: OpsCtx): number =>
  quantiteParDR(q, ctx, referentDuLancer(sujets.ref, sujets.cible, catalogueDu(ctx)), catalogueDu(ctx));

/** Le nombre d'une op dans son contexte : sa base et ce que ses DR y ajoutent (`quantiteDuCtx`), `max` au plus. LDB 47 l.17 ; VDM 04 l.339 */
const nombreParDR = ({ nombre = 0, perSL, max }: { nombre?: Formula; perSL?: FormuleParDR; max?: Formula }, sujets: SujetsDeFormule, ctx: OpsCtx): number =>
  Math.min(max === undefined ? Infinity : formuleDuCtx(max, sujets, ctx), formuleDuCtx(nombre, sujets, ctx) + quantiteDuCtx(perSL, sujets, ctx));

/** La distance d'une poussée ou d'une téléportation : ses mètres, plus ceux de chaque palier de DR. LDB 47 l.479, l.519 */
function distanceDuCtx(o: Extract<GameOp, { op: 'push' | 'teleport' }>, sujets: SujetsDeFormule, ctx: OpsCtx): number {
  return Math.max(0, formuleDuCtx(o.meters, sujets, ctx)) + quantiteDuCtx(o.perSL, sujets, ctx);
}

/** Durée INTRINSÈQUE portée par l'op (Rounds, Pénitences, sinon horloge depuis `ctx.now`), à défaut celle du
 *  contexte — mêmes échelles exclusives que `durationFromCtx` (LDB 47). Un minimum de durée vit dans
 *  la FORMULE de l'entrée (`{minimum, of}`), jamais au site d'appel. */
function durationFromOp(o: OpDuree, ctx: OpsCtx, sujets: SujetsDeFormule): Duration {
  if (o.durationRounds != null) return { scale: 'rounds', left: formuleDuCtx(o.durationRounds, sujets, ctx) };
  if (o.penitences != null) return { scale: 'penitences', left: o.penitences };
  const minutes = minutesDHorloge(o, sujets, ctx);
  if (minutes != null) return { scale: 'clock', until: (ctx.now ?? 0) + minutes };
  return durationFromCtx(ctx);
}

/** La durée `d` d'une rangée, tirée UNE fois pour toutes ses ops, dans les champs que lit `durationFromCtx`. CRB 070 l.177 */
export function dureeDuCtx(d: OpDuree, sujet: Combatant, ctx: OpsCtx): Pick<OpsCtx, 'defaultDurationRounds' | 'defaultUntilTime'> {
  const duree = durationFromOp(d, ctx, { ref: sujet, cible: sujet });
  return duree.scale === 'rounds' ? { defaultDurationRounds: duree.left } : duree.scale === 'clock' ? { defaultUntilTime: duree.until } : {};
}

/** La durée que l'op `o` déclare en donnée : jusqu'à la fin du prochain Tour de l'auteur des ops (`OpsCtx.tourDeLAuteur`),
 *  ses Rounds, ses heures, ses jours, ses Pénitences, sinon `sansEcheance`. CRB 047 l.89 ; CRB 021 l.63 ; CRB 021 l.199 ;
 *  CRB 021 l.592 ; LDB 40 l.85-86 */
function dureeDeclaree(o: OpDuree & { jusquALaFinDuProchainTour?: true }, ctx: OpsCtx, sujets: SujetsDeFormule, sansEcheance: Duration): Duration {
  if (o.jusquALaFinDuProchainTour) return jusquALaFinDuProchainTourDe(garanti(ctx.auteurId, 'échéance', 'auteur de l’op'), !!ctx.tourDeLAuteur);
  return o.durationRounds != null || o.penitences != null || aUneHorloge(o) ? durationFromOp(o, ctx, sujets) : sansEcheance;
}

/** L'op telle qu'elle vit en PASSIF : ses champs de durée sont consommés à la pose (l'`ActiveEffect`
 *  porteur EST la durée), comme le canal de l'État porté (`data/schemas/grammaire/mecanique/`). */
function sansDuree<T extends OpDuree>(o: T): T extends unknown ? Omit<T, keyof OpDuree> : never {
  const passif = { ...o };
  delete passif.durationRounds;
  delete passif.durationMinutes;
  delete passif.durationHours;
  delete passif.durationDays;
  delete passif.durationWeeks;
  delete passif.jusquALAube;
  delete passif.penitences;
  return passif as unknown as T extends unknown ? Omit<T, keyof OpDuree> : never;
}

/** Le Test, de Force Mentale ou de la Compétence nommée, qui ouvre à `attaquant` l'attaque de `cible` (`attackWardFM`), la plus dure de
 *  ses gardes ; `undefined` sans garde. Lu par le joueur et par l'IA. LDB 41 l.142 ; ADE II 04 l.240 ; CRB 066 l.151 */
export function gardeParFM(attaquant: Combatant, cible: Combatant, cat: Catalogue = catalogueDuProcessus()): Pick<Extract<OpPassive, { op: 'attackWardFM' }>, 'difficulty' | 'skill'> | undefined {
  return passiveMods(cible, cat)
    .flatMap(({ op }) => (op.op === 'attackWardFM' && (!op.trait || hasTrait(attaquant.traits, op.trait.id, cat)) ? [op] : []))
    .sort((a, b) => DIFFICULTY_LADDER.indexOf(b.difficulty) - DIFFICULTY_LADDER.indexOf(a.difficulty))[0];
}

/** Le rang de la plus facile des `voies` au choix. LDB 12 l.196 */
export const rangDeLaPlusFacile = (voies: readonly { difficulty: Difficulty }[]): number => Math.min(...voies.map((v) => DIFFICULTY_LADDER.indexOf(v.difficulty)));

/** Les Tests au choix dont `acteur` réussit l'un avant un acte hostile contre `cible` (`testDAgir.contre`), les plus durs ; `undefined` sans eux.
 *  TOS 28 l.13, l.190 */
export function testAvantLHostilite(acteur: Combatant, cible: Combatant): ({ effet: ActiveEffect } & TestDAgir) | undefined {
  const gardes = (porteur: Combatant, autre: Combatant, reciproque: boolean) => effetsAgissants(porteur).flatMap((effet) =>
    (effet.testDAgir?.contre === autre.id && (!reciproque || effet.testDAgir.reciproque) ? [{ effet, ...effet.testDAgir }] : []));
  return [...gardes(acteur, cible, false), ...gardes(cible, acteur, true)].sort((a, b) => rangDeLaPlusFacile(b.tests) - rangDeLaPlusFacile(a.tests))[0];
}

/** La charge d'une instance de Trait telle qu'un fait la porte : sans sa provenance, ses conférés ni son état d'instance. */
function chargeDuTrait({ src: _provenance, confere: _conferes, uid: _uid, etatDArme: _etat, usure: _usure, ...charge }: TraitInstance) {
  return charge;
}

/** Message UNIQUE du refus « récurrence à l'horloge » — rendu au PARSE (`data/schemas/grammaire/mecanique/`)
 *  et à l'application (`applyOps`), mot pour mot. */
export function messageRecurrenceHorloge(id: string): string {
  return t('op.err.recurrenceHorloge', { id });
}

/** La durée de ce que l'op `o` porte, la sienne ou celle de sa source : la grammaire en exige une (`refusSansDuree`,
 *  `data/schemas/grammaire/mecanique/regimes.ts`). #1695 ; #6723 */
function dureePortee(o: OpDuree & { op: string }, ctx: OpsCtx, sujets: SujetsDeFormule): Duration {
  const duree = durationFromOp(o, ctx, sujets);
  return garanti(duree.scale === 'permanent' ? undefined : duree, o.op, 'durée de l’op ou de sa source');
}

/** Ce que l'effet garde du lancement qui le pose, dont la dissipation et `duMemeLancement` le reconnaissent. */
const traceDuLancement = (ctx: OpsCtx): Pick<ActiveEffect, 'spell' | 'sourceSpellId' | 'lancement'> => ({
  ...(ctx.sourceSpell ? { spell: ctx.sourceSpell } : {}), ...(ctx.sourceSpellId ? { sourceSpellId: ctx.sourceSpellId } : {}), ...(ctx.lancement ? { lancement: ctx.lancement } : {}),
});

/** `e` est-il l'œuvre du lancement de `ctx` ? Une option de Surincantation s'y ajoute. LDB 47 l.17 */
const duMemeLancement = (e: ActiveEffect, ctx: OpsCtx): boolean => e.lancement === ctx.lancement && e.sourceSpellId === ctx.sourceSpellId;

/** La perte de tour `perte` une fois l'un de ses tours passé, `undefined` au dernier. VDM 04 l.361 */
export const unTourDeMoins = <P extends { tours?: number }>({ tours = 1, ...perte }: P): P | undefined =>
  (tours > 1 ? { ...perte, ...(tours > 2 ? { tours: tours - 1 } : {}) } as P : undefined);

/** La chute de `metres` que joue la fin de l'effet qui soulève. VDM 04 l.316 */
export const chuteDe = (metres: number): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'fall', hauteur: { metres } }] } });

/** Pose un effet actif PORTEUR : ops RÉCURRENTES (`opsPerRound`, re-jouées chaque fin de Round par `endOfRound`),
 *  Flow d'expiration (`flowAtExpiry`), effets déclenchés (`effects`), passifs (`passive`), geste (`gesteOffert`) ou manœuvre (`manoeuvreOfferte`) offerts au porteur. Durée : celle que l'op PORTE (`duration`), sinon celle du sort (`ctx`), Surincantation
 *  de Durée incluse. L'effet garde de ce contexte ce que le re-jeu relaie : l'origine du coup et le DR d'Incantation. VDM 10 l.518 */
function poserUnPorteur(target: Combatant, porte: Pick<ActiveEffect, 'opsPerRound' | 'flowAtExpiry' | 'objetUid' | 'surDissipation' | 'effects' | 'roundsDepuisLaPose' | 'casesDeZone' | 'gesteOffert' | 'retireDuJeu' | 'manoeuvreOfferte' | 'gardeDesCommandements' | 'effectId' | 'corruptionContenue' | 'passive' | 'spell' | 'sourceSpellId' | 'tantQueEtat'> & { label?: string }, ctx: OpsCtx, duration?: Duration): void {
  target.activeEffects = target.activeEffects ?? [];
  const { effectId } = porte;
  target.activeEffects.push({
    label: effectId === undefined ? nomDeSource(ctx) : ctx.label ?? libelleDeValeur(effetDurableSchema, effectId), bonus: 0,
    duration: duration ?? durationFromCtx(ctx),
    ...(ctx.origineDuCoup ? { origineDuCoup: ctx.origineDuCoup } : {}),
    ...(ctx.drDIncantation !== undefined ? { drDIncantation: ctx.drDIncantation } : {}),
    ...porte,
  });
}

/** Joue `reprise` sur `c` au terme de la Durée du contexte. VDM 05 l.502-506 */
const reprendreAuTerme = (c: Combatant, reprise: GameOp, ctx: OpsCtx): void =>
  poserUnPorteur(c, { flowAtExpiry: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [reprise] } } }, ctx);

/**
 * PROVENANCE d'effets déclenchés qu'une op FOND dans un objet (`augmentWeapon`/`grantWeapon` :
 * l'enchantement d'un sort, le poison d'un consommable, l'arme invoquée) — les effets gardent
 * l'ENTITÉ qui les a posés (`ctx.source`), au lieu d'hériter de celle de l'ARME porteuse au moment
 * du dispatch (`effectSourcesOf`, qui ne tague QUE ce qui n'a pas déjà de source).
 *
 * Sans elle, la Morsure de l'hiver enduite sur une épée se présente comme l'ÉPÉE : la pastille
 * d'effet ouvrirait la fiche de l'arme, et l'enjeu du Test qu'elle exige dirait « ce qui se joue :
 * Épée » au lieu du sort (#1262 V2 L6d). Immuable (clone partiel) ; sans `source`, inchangés — un
 * effet EN PROPRE de l'objet (Déchireur de sociabilité) reste, lui, attribué à l'objet, ce qui est juste.
 */
function stampSource(effects: TriggeredEffect[], source?: EffectSource): TriggeredEffect[] {
  if (!source) return effects;
  return effects.map((e) => (e.source ? e : { ...e, source }));
}

/** Ajoute une dose à l'enchant que l'origine `origine` a posé sur `item`, quand un effet à la touche de cet enchant résiste à
 *  la menace que dose le cœur de `cat` : chacun de ces Tests y gagne une dose. Rend cet enchant, rien sinon.
 *  CRB 040 l.11 */
function ajouterUneDose(item: ItemInstance, origine: CodexTarget | undefined, cat: Catalogue): WeaponEnchant | undefined {
  const menace = dosageDe(cat)?.menace;
  if (!menace || !origine) return undefined;
  for (const enchant of item.enchants ?? []) {
    let dose = false;
    const onHitEffects = enchant.onHitEffects?.map((e) => (!memeSource(effectRef(e), origine) ? e : { ...e, flow: reecrireFlow(e.flow, (n) => {
      if (n.kind !== 'test' || n.test.menace !== menace) return n;
      dose = true;
      return { ...n, test: { ...n.test, doses: (n.test.doses ?? 1) + 1 } };
    }) }));
    if (!dose) continue;
    enchant.onHitEffects = onHitEffects;
    return enchant;
  }
  return undefined;
}

/**
 * ZONE d'une AURA DE GARDE (Dôme, Bouclier anti-flèches) ou de ce que révèle un sort (LDB 43 l.28) — elle n'est PAS un paramètre de l'op : elle
 * est déclarée UNE fois, par la ligne « Cible » du sort qui la pose (ZdE en DIAMÈTRE, LDB 47 l.28), et
 * arrive ici DÉJÀ RÉSOLUE (`OpsCtx.sourceSpell.zde`). Aucune arithmétique de zone dans l'op.
 *
 * `porteur` : la cible de CET `applyOps` est le lanceur, donc celui qui ÉRIGE la zone — les autres n'y
 * sont que couverts, et leur ligne de journal le dit courtément (au lieu de répéter la zone à chacun).
 *
 * FAIL-FAST : une aura posée hors d'un sort à ZdE n'a AUCUNE zone où se mesurer ; la deviner (un rayon
 * par défaut) rendrait une protection que personne n'a déclarée.
 */
function rayonDeGarde(ctx: OpsCtx, op: string): number {
  const zde = ctx.sourceSpell?.zde;
  if (!zde) {
    throw new Error(`op « ${op} » : aucune Zone d'Effet à lire — la zone d'une aura de garde vient de la `
      + "ligne « Cible » du sort qui la pose (LDB 47 l.28), et ce contexte n'en porte pas.");
  }
  return zde.rayonM;
}

// PARTITION TOTALE des champs d'`OpsCtx` pour le canal op → applier (#1508) — quatre seaux, et un
// champ d'`OpsCtx` appartient à EXACTEMENT un.
//
// Une feuille d'ops DIFFÉRÉE (ses dés ouverts à la porte) se reprend PLUS TARD, depuis une étape
// SÉRIALISÉE : son contexte traverse une sauvegarde et le réseau. Reconstruire « les quelques champs
// dont on se souvient » en perdrait le reste (`{woundsDealt}` d'EDO 11 tomberait à 0). La totalité est
// tenue AU TYPE (`_OpsCtxPartitionTotale` ci-dessous) : ajouter un champ à `OpsCtx` sans le classer ici
// ne compile pas — aucune liste à la main ne peut dériver en silence.
/** GELÉS : primitifs/données pures, portés VERBATIM par le `meta` de l'étape (sérialisables, coop). */
export const OPS_CTX_GELES = [
  'sourceSpell', 'sourceSpellId', 'sortDissipe', 'lancement', 'divinite', 'sortDuContrecoup', 'aire', 'formeChoisie', 'label', 'source', 'objet', 'gravure', 'sansMunitions', 'nonIdentifie', 'causeDeLEvenement', 'effectId', 'blessuresAuTotal', 'auteurId',
  'defaultDurationRounds', 'defaultUntilTime', 'defaultDuree', 'now', 'round', 'issue', 'drDIncantation', 'jetDeLAuteur', 'drDOption', 'overcastDurationSteps', 'overcastDamageSteps', 'chosenTableRolls',
  'issueTue', 'woundsDealt', 'degatsDuCoup', 'blessuresRecues', 'defenses', 'rolled', 'indice', 'stacks', 'engagedAdvantageGap',
  'engagedAdvantageLead', 'location', 'emplacement', 'membreAleatoire', 'causeDeRetenue', 'attackKind', 'origineDuCoup', 'magique', 'typesDesDegats', 'critiqueId', 'regenerable', 'matiereAdverse', 'contactDuCorps', 'groupeAdverse', 'mainAdverse', 'startleCause', 'affliction', 'cibleEnVue',
  'aBougeOuAgi', 'horsDuTour', 'elanEnJeu', 'incantationCritique', 'alliesAuContact', 'weapon', 'jet', 'centreDeZone', 'casesDeZone', 'ciblesDesignables', 'ciblesDuSort', 'tourDeLAuteur', 'tourQuiSOuvre', 'armeVisee', 'objetUtilise', 'trajet', 'pertesDeFinDeRound', 'franchissement',
] as const;
/** PAR RÉFÉRENCE : des Combattants — leur ID voyage, l'état les redonne (`actorIn`/`coqueParId`). */
export const OPS_CTX_PAR_REFERENCE = ['caster', 'victime', 'hull', 'crew'] as const;
/** REBÂTIS à la reprise par un chemin NOMMÉ (`noyau/combatEffects.ctxRepris`) : la fabrique d'ids et le catalogue de la partie,
 *  le nom des individus, le résolveur d'objets et les hooks de Corruption (`noyau/corruptionFlow.crochetsDeCorruption`), de perte hors coup, d'Avantage
 *  et du sol, qui reçoivent leur cible en argument (`onOpposingAdvantage` sur le porteur `caster`), et les dés eux-mêmes (relus sur les étapes
 *  sœurs — jamais recopiés). */
export const OPS_CTX_REBATIS = ['onMeteo', 'martyrDe', 'onTourPerdu', 'idNeuf', 'catalogue', 'resolveTrapping', 'onCorruption', 'onCorruptionExposure', 'onProjectile', 'onPerteHorsCoup', 'onBlessureCritique', 'onDissiper', 'onRevelation', 'onZoneDeplacee', 'onRetraitDuJeu', 'onEtatDuLieu', 'onConception', 'onBruit', 'onFeuDuDecor', 'onDecorAgrandi', 'onPorteDuDecor', 'onTestImpose', 'onPieceMenacee', 'onChute', 'onCoqueEnFlammes', 'onRemontee', 'onTempsDeMaladie', 'onGainAdvantage', 'onSpendAdvantage', 'onOpposingAdvantage', 'onLacher', 'onZone', 'onInvocation', 'onReconstitution', 'onOrdre', 'onImparfaite', 'onOups', 'onFrayeur', 'onPoussee', 'onTeleportation', 'onChoixDOp', 'onBetePossedee', 'onCavalier', 'onDon', 'nomDIndividu', 'des', 'onOccupant'] as const;

type CleClassee =
  | (typeof OPS_CTX_GELES)[number] | (typeof OPS_CTX_PAR_REFERENCE)[number]
  | (typeof OPS_CTX_REBATIS)[number];
/** Les champs d'`OpsCtx` qu'AUCUN seau ne réclame — `never` tant que la partition est totale. */
export type CleOpsCtxNonClassee = Exclude<keyof OpsCtx, CleClassee>;
/** TOTALITÉ AU TYPE : si `CleOpsCtxNonClassee` cesse d'être `never` (champ ajouté à `OpsCtx` sans seau),
 *  ce type devient `false` et `tsc` échoue ICI, en nommant le champ. */
export type _OpsCtxPartitionTotale = [CleOpsCtxNonClassee] extends [never] ? true
  : ['CHAMP D_OpsCtx NON CLASSÉ — le classer dans OPS_CTX_GELES / _PAR_REFERENCE / _REBATIS', CleOpsCtxNonClassee];
const _partitionTotale: _OpsCtxPartitionTotale = true;
void _partitionTotale;

/** Le contexte d'ops d'un Flow, sans sa fabrique d'ids : son auteur, quand il ne le dit pas, est l'acteur
 *  du Flow qui le joue (`auteurDuFlow`). #5347 */
export type ContexteDOps = Omit<OpsCtx, 'idNeuf' | 'auteurId'> & Partial<Pick<OpsCtx, 'auteurId'>>;
/** L'auteur des ops d'un Flow joué par `acteur` : celui que son contexte nomme (`null` compris), sinon l'acteur. #5347 */
export const auteurDuFlow = (oc: ContexteDOps | undefined, acteur: Combatant | undefined): string | null =>
  oc?.auteurId !== undefined ? oc.auteurId : acteur?.id ?? null;
/** L'auteur des ops d'un effet de `porteur` : la source de l'État qui le porte, sinon le porteur. #5347 */
export const auteurDeLEffet = (porteur: Combatant, source: EffectSource | undefined): string | null =>
  source?.kind === 'etat' ? sourceDeLEtat(porteur, source.id) : porteur.id;

/** Le CONTEXTE GELÉ d'une feuille différée — la part d'`OpsCtx` qui voyage telle quelle. */
export type OpsCtxGele = Pick<OpsCtx, (typeof OPS_CTX_GELES)[number]>;

/** GÈLE la part sérialisable d'un `OpsCtx` (champs `undefined` omis — un `meta` snapshoté en JSON ne
 *  porte pas de trous). Lecture UNIQUE de `OPS_CTX_GELES` : rien à tenir à jour ailleurs. */
export function gelerOpsCtx(ctx: OpsCtx): OpsCtxGele {
  const out: Record<string, unknown> = {};
  for (const k of OPS_CTX_GELES) if (ctx[k] !== undefined) out[k] = ctx[k];
  return out as OpsCtxGele;
}

/** Rang dans `c.psychTraits` du Trait que retire `o` : l'instance visée (type et Cible), sinon le premier Trait
 *  du type nommé, sinon le premier porté ; −1 si aucun. */
function rangDuTraitARetirer(c: Combatant, o: Extract<GameOp, { op: 'removePsychTrait' }>): number {
  const traits = c.psychTraits ?? [];
  if (!o.psychType) return traits.length ? 0 : -1;
  const type = o.psychType.id;
  if (o.cible === undefined) return traits.findIndex((p) => p.type === type);
  const visee = identiteDeCiblage(type, cibleDeRef(o.cible));
  return traits.findIndex((p) => identiteDeCiblage(p.type, p.cible) === visee);
}

type OpPose = Extract<GameOp, { op: 'beginPsych' }>;

/** Rang dans `list` de l'entrée que la pose `o` met à jour : même identité de ciblage pour un Trait CIBLÉ, même
 *  `type`, `sourceId` et `cause` sinon ; −1 si elle en crée une. LDB 21 l.25 ; LDB 09 l.287 */
function rangDeLaPose(list: readonly PsychAffliction[], o: OpPose): number {
  const cible = o.cible === undefined ? undefined : cibleDeRef(o.cible);
  if (cible === undefined) return list.findIndex((p) => p.type === o.type.id && p.sourceId === o.sourceId && p.cause === o.cause?.id);
  const identite = identiteDeCiblage(o.type.id, cible);
  return list.findIndex((p) => identiteDeCiblage(p.type, p.cible) === identite);
}

/** La pose `o` est-elle NUE (aucun champ de résolution : Indice, échéance, Calme, Round du Test, issue) sur un état déjà subi
 *  par `c` (actif pour un Trait ciblé) ? Elle ne lui changerait rien. LDB 21 */
function poseSansEffet(c: Combatant, o: OpPose, cat: Catalogue): boolean {
  if (o.indice != null || o.durationRounds != null || o.jusquALaFinDuProchainTour || o.calmeDR != null || o.surmontee != null || o.lastTestRound != null || o.fromTest != null || o.active === false) return false;
  const list = c.psychState ?? [];
  const entree = list[rangDeLaPose(list, o)];
  return !!entree && (!estCibleType(entree.type, cat) || entree.active === true);
}

/** L'état psychologique que porte `c` et qui l'immunise contre les autres (`psychImmune`), quand on lui pose `type`.
 *  LDB 21 l.33 */
const etatImmunisant = (c: Combatant, type: string, cat: Catalogue): PsychAffliction | undefined =>
  (c.psychState ?? []).find((p) => p.type !== type && entreeDe('psychologies', p.type, cat)?.psychImmune);

/** `c` porte-t-il la forme `tag` (effet actif de même `effectId`) ? */
const dansLaForme = (c: Combatant, tag: string): boolean => !!effetActif(c, tag);

/** Le contexte où se juge une op de retrait : DR et source de l'application ; `avantLeJet` juge l'op avant le
 *  Test qui l'échelonne, un compte qui croît avec le DR restant alors possible. */
export type ContexteDeRetrait = Pick<OpsCtx, 'issue' | 'location' | 'drDIncantation' | 'jetDeLAuteur' | 'drDOption' | 'source' | 'attackKind' | 'affliction' | 'sourceSpell' | 'sourceSpellId' | 'divinite' | 'sortDuContrecoup' | 'objet' | 'victime' | 'now' | 'catalogue'> & { avantLeJet?: boolean };

/** Les afflictions de `c` auxquelles `o` met fin : l'instance du contexte (`instance`, par son identité de
 *  ciblage), celles du type qu'une action de la source a causées (`sourceId` et `cause`), ou celles du type ; une
 *  affliction ciblée seulement si elle est ACTIVE. LDB 09 l.204, l.287 */
function afflictionsFinies(c: Combatant, o: Extract<GameOp, { op: 'endPsych' }>, ctx: ContexteDeRetrait, cat: Catalogue): PsychAffliction[] {
  const visee = o.instance
    ? (p: PsychAffliction) => !!ctx.affliction && identiteDeCiblage(p.type, p.cible) === identiteDeCiblage(ctx.affliction.type, ctx.affliction.cible)
    : (p: PsychAffliction) => p.type === o.type?.id && (o.sourceId === undefined || (p.sourceId === o.sourceId && p.cause === o.cause?.id));
  return (c.psychState ?? []).filter((p) => visee(p) && (!estCibleType(p.type, cat) || p.active === true));
}

/** Le type d'état psy que nomme une op `endPsych` (celui de l'instance du contexte, sinon le sien). */
const typeDeFin = (o: Extract<GameOp, { op: 'endPsych' }>, ctx: ContexteDeRetrait): string | undefined =>
  o.instance ? ctx.affliction?.type : o.type?.id;

/** Un compte `base` + échelle de DR est-il positif sous `ctx` ? */
function comptePositif(base: number, perSL: PerSL | undefined, ctx: ContexteDeRetrait): boolean {
  return base + slBonus(ctx, perSL) > 0 || (!!ctx.avantLeJet && !!perSL && perSL.amount > 0 && !perSL.onFailure);
}

/** Pourquoi l'op n'a rien à changer à sa cible : son id d'op, et ce qui manque ou ce qui l'en empêche. Rendue par
 *  `humanizeSansObjet` (`noyau/codex/humanize.ts`), au journal comme aux verdicts. */
export type RaisonSansObjet =
  /** `etat` absent : la cible ne porte aucun État. */
  | { op: 'removeCondition'; etat?: ConditionId }
  /** L'État `etat` auquel la cible est immunisée (`immuniseALEtat`) ; `magieSeule` : qu'elle ne subit que de magie
   *  (`etatReserveALaMagie`). VDM 13 l.514 */
  | { op: 'condition'; etat: ConditionId; magieSeule?: true }
  | { op: 'removeTrait' | 'indiceMod'; trait: Extract<GameOp, { op: 'removeTrait' }>['trait'] }
  /** `psych` absent : l'instance du contexte est introuvable. */
  | { op: 'endPsych'; psych?: string }
  /** LDB 21 l.33 */
  | { op: 'beginPsych'; psych: string; immunisePar?: string }
  | { op: 'transform' | 'endTransform' }
  /** La journée déjà couverte, ou le Bonus d'Endurance atteint en journées d'en-cas de suite. TAV 16 l.89 */
  | { op: 'nourrir'; cause: 'journeeCouverte' | 'enCasDeSuite' }
  | { op: 'rollMutation' | 'removePsychTrait' | 'sinMod' | 'penitenceAchevee' | 'retirerLIvresse' | 'consacrerLeCorps' | 'ranimer' | 'cureDisease' | 'cureCriticalWound' | 'abregerLaFracture' | 'aideMedicale' | 'preventInfection' | 'convalescenceAbregee' | 'suppressSymptom' }
  /** `perdues` : le genre d'Exposition dont l'op ne rend que les Blessures. MSRC 04 l.213 */
  | { op: 'heal'; perdues?: ExposureKind }
  /** Le porteur n'a pas d'ouvrage en cours, ou le sien a déjà reçu son Sort, ou l'op ne le vise pas. HEPG 45 l.87 */
  | { op: 'ouvrageEnCours'; cause: 'aucun' | 'dejaAmeliore' | 'horsDeSaCible' }
  /** Le porteur garde déjà tout ce que `max` lui permet. HEPG 40 l.11 */
  | { op: 'freeReroll' }
  /** Aucune maladie active à raccourcir, `ciblee` par l'op, ou toutes `benie`s déjà. */
  | { op: 'reduceDiseaseDays'; ciblee?: true; benie?: true }
  /** Le porteur n'a ni l'effet durable `effet`, ni rien que l'op puisse lever de l'objet `origine`. CRB 047 l.89 ; ZI 13 l.520 */
  | { op: 'leverLEffetDurable'; effet: Extract<GameOp, { op: 'leverLEffetDurable'; effet: unknown }>['effet'] }
  | { op: 'leverLEffetDurable'; origine: string }
  | { op: 'leverLEffetDurable'; sort: string }
  /** Aucun exemplaire de `objet` où poser l'effet durable, ou tous le portent. TOS 20 l.9 */
  | { op: 'effetDurable'; objet: string }
  /** Aucun Test d'Exposition raté à retrancher. TOS 21 l.7 */
  | { op: 'echecDExposition'; volet: ExposureKind }
  /** Aucune armure de la matière ou de l'objet visés à user ; ou aucun Point d'Armure à perdre à `loc`, `null` sans touche. */
  | { op: 'damageArmour'; loc?: HitLocation | null }
  | { op: 'objetPerdu' | 'suspendreLObjet' | 'reparerUnObjet' | 'prixFeint' | 'horsDuMonde' | 'poserLEtatDeLObjet' | 'transformerLObjet' | 'prendreEnMain' | 'inapercu' | 'augmentWeapon' | 'taillerLObjet' | 'suppressPsych' | 'deitySkillMod' | 'interruptFocus' }
  /** Aucun Sort lancé que la cible connaisse, ou dont elle ait le Talent. CRB 070 l.193, l.208 */
  | { op: 'suppressTalents' | 'perdreUnAcquis' }
  | { op: 'oublierLeSort'; auHasard?: true }
  /** Talent au Maxi, que seul un octroi permanent rend bloquant. */
  | { op: 'grantTalent'; talent: Extract<GameOp, { op: 'grantTalent' }>['talent'] }
  /** Le porteur suit déjà la Carrière, ou aucune des listées n'est de son édition. LSS 42 l.122-128 */
  | { op: 'entrerEnCarriere' }
  /** Le porteur suit déjà la Carrière, n'a plus de Niveau à y prendre, ou tient déjà ce passage. MyEdO/game#7827 */
  | { op: 'ouvrirLePassage' }
  /** `fixee` : l'arme fixée à la main tirée, que rien ne désarme (ADE II 02 l.738) ; absente, la main était vide. */
  | { op: 'disarm'; fixee?: ObjetTenu }
  /** Aucune armure portée où ajouter des PA (`surLArmure`). */
  | { op: 'ap' }
  /** Aucune divinité à qui rattacher l'interdit (#6733) ou la garde. LDB 40 l.64 ; Lustria 86 l.82 ; LDB 41 l.76 */
  | { op: 'deityBan' | 'gardeDesCommandements' }
  /** Aucun lanceur pour recevoir les Dégâts. */
  | { op: 'martyr' }
  /** La maladie `maladie` que la cible porte déjà, dont elle est immunisée, dont elle n'est pas la cible
   *  (`neToucheQue`), ou dont elle est protégée ce jour. LDB 20 l.10-14 ; CRB 039 l.29, l.201 */
  | { op: 'contractDisease'; maladie: string; cause: 'porteur' | 'immunise' | 'horsDeSaCible' | 'protege' }
  /** Aucun autre port où porter la commission. */
  | { op: 'commission' }
  /** Le `suivi` du navire (vivres ou eau) n'est pas tenu. */
  | { op: 'provisions'; suivi: 'vivres' | 'eauDouce' }
  /** Aucune recrue embarquable (`postesRecrutables`) ; `role`, celui de la recrue refusée quand elle en a un. MDG 12 l.21, l.74-77 */
  | { op: 'equipage'; role?: string }
  /** Le facteur `facteur` de la jauge `jauge` ne la déplace pas (`compterLeFacteur`). MDG 15 l.85 */
  | { op: 'jauge'; jauge: string; facteur: string; cause: 'dejaCompte' | 'depasse' }
  /** La cible ne tient pas la jauge `jauge` (`tientLaJauge`). */
  | { op: 'jauge'; jauge: string; cause: 'nonTenue' }
  /** La route n'a aucune rencontre d'embuscade. */
  | { op: 'embuscadeDeRoute' }
  /** Le navire n'est à quai dans aucun port, ou la carte n'en montre aucun autre. MDG 15 l.252-262 */
  | { op: 'marcheDuPort'; cause: 'horsPort' | 'sansAutrePort' }
  /** Le péril `peril` évité par le modificateur du navire `evitePar` (sans id, `engine/seaVoyage.ts`). MDG 15 l.172 */
  | { op: 'perilDeMer'; peril: string; evitePar: PlayerText }
  /** Le navire hostile ne juge pas le navire de campagne vulnérable, et passe son chemin. MDG 15 l.142, l.148 */
  | { op: 'navireHostile' }
  /** Le Talent `talent` dispense du Test. CRB 021 l.530, l.562 */
  | { motif: 'dispenseDuTest'; talent: string }
  /** Le repos ne rend aucune Blessure (`refusDeRecuperation`). LDB 16 l.74, l.105 ; LDB 18 l.338 */
  | { motif: 'sansRecuperation'; cause: MotifDeRefusDeRecuperation }
  /** La Blessure critique écartée : la coque n'a pas de table de Critiques (`tableDeLaCoque`), son porteur y est immunisé
   *  (EERC 030 l.17), l'armure de la `localisation` l'ignore (LDB 60 l.50 ; ADE II 04 l.343), ou son porteur n'a pas cette
   *  `localisation` (CRB 038 l.51-53) ; `forme` absente : humanoïde. `premiereDuJour` : `eviterLePremier`. ADE II 04 l.503 */
  | { motif: 'critiqueEcartee'; cause: 'sansTable' | 'immunite' | 'premiereDuJour' }
  /** Le Critique d'Équipage que son déclencheur n'inflige pas à l'équipage. MDG 13 l.568-584 */
  | { motif: 'critiqueEcartee'; cause: 'equipageEpargne' }
  /** La rangée `rangee` d'une coque qui la relance (`relanceSi`). EW 17 l.32, l.36 */
  | { motif: 'critiqueEcartee'; cause: 'relance'; rangee: string }
  /** La rangée `rangee` qu'une visée remplace (`siVise`). EW 19 l.128-129 */
  | { motif: 'critiqueEcartee'; cause: 'visee'; rangee: string }
  /** La rangée `rangee`, ou la localisation `localisation`, sans objet sur cette coque : la rangée `par` ou la localisation
   *  `vers` joue à sa place. MDG 13 l.763-766 */
  | { motif: 'critiqueEcartee'; cause: 'inapplicable'; rangee: string; par: string }
  | { motif: 'critiqueEcartee'; cause: 'inapplicable'; localisation: string; vers: string }
  | { motif: 'critiqueEcartee'; cause: 'armure' | 'localisationAbsente'; localisation: HitLocation; forme?: BodyShape }
  /** L'État `etat` qu'écarte l'armure de la `localisation` (`attenue`). ADE II 04 l.366 */
  | { motif: 'etatEcarte'; etat: string; localisation: HitLocation; forme?: BodyShape }
  /** L'État `etat` d'une vapeur magique que perce le regard (`vapeursPercees`). MDG 06 l.261 ; DPG 34 l.183 */
  | { motif: 'vapeurPercee'; etat: string }
  /** Le composant (`par` absent, LDB 46 l.111) ou la capacité `par` (LDB 10 l.344, l.556) absorbe l'Incantation Imparfaite. */
  | { motif: 'imparfaiteAbsorbee'; par?: EffectSource }
  /** Le soin sans magie d'un porteur que seule la magie soigne (Trait `soinMagiqueSeul`). VDM 13 l.548 */
  | { motif: 'soinMagiqueSeul' }
  /** Le soin d'un porteur que son Trait réserve à d'autres voies (`guerisonReservee`). LDB 85 l.421 ; CRB 115 l.366 */
  | { motif: 'guerisonReservee' }
  /** Le Sort `sort` qu'écarte l'immunité du porteur, à son Domaine ou à toute magie. VDM 13 l.24, l.61 ; ZI 08 l.28 ; RM 06 l.119-121 */
  | { motif: 'immuniteAuxSorts'; sort: string }
  /** La Prière `sort` interdite sur ce porteur. LDB 40 l.64 */
  | { motif: 'priereInterdite'; sort: string }
  /** La cible qui remporte le Test opposé au Sort `sort`. LDB 12 l.160 */
  | { motif: 'sortResiste'; sort: string }
  /** La cible que le lanceur du Sort `sort` n'a pas touchée. LDB 46 l.105 ; CRB 070 l.35 */
  | { motif: 'contactManque'; sort: string }
  | { motif: 'sortTropCourt'; sort: string }
  /** Le Sort hostile `sort` qu'un objet porté fait échouer sur ce porteur. ADE II 04 l.479 */
  | { motif: 'sortDejoue'; sort: string }
  /** Le Sort `sort` dont le DR `dr`, réduit par la Résistance à la Magie, n'atteint plus son NI `ni`. LDB 46 l.24 ; LDB 85 l.302 */
  | { motif: 'sortSousLeNi'; sort: string; dr: number; ni: number }
  /** Le Souffle dont le lanceur n'a pas de Type de Souffle (`DomainData.arcane`). LDB 47 l.509 */
  | { motif: 'souffleSansType' }
  /** Le lanceur renonce à diriger son Sort jeté. LDB 47 l.28 */
  | { motif: 'sortRenonce' }
  /** La Zone d'Effet du Sort ne touche personne. LDB 47 l.28 */
  | { motif: 'zoneSansCible' }
  /** Un héros garanti contre le temps du `volet` (froid ou chaleur) par une protection magique. */
  | { motif: 'meteoConjuree'; volet: ExposureKind }
  /** La zone persistante n'a nulle part où se poser. */
  | { motif: 'zoneSansPlace' }
  /** Aucune case libre pour l'invocation. */
  | { motif: 'invocationSansCase'; echelle?: Echelle }
  /** Une invocation sans rencontre où entrer. #6387 */
  | { motif: 'invocationHorsRencontre' }
  /** L'invocation de `invoque` dont le nombre tombe à zéro. DSLF 060 l.23 */
  | { motif: 'invocationSansRenfort'; invoque: string }
  /** Aucune personne à désigner. */
  | { motif: 'sansPersonneADesigner' }
  /** Personne n'est pris par surprise : l'objet `objet` a donné l'alerte. ADE II 04 l.500 */
  | { motif: 'surpriseDejouee'; objet: PlayerText; phrase?: PlayerText; nombre?: number }
  /** L'objet `objet` signale qui entre dans son aura, ou le dit au loin à qui l'a gravé, sous la phrase qu'il retient. DPG 34 l.271, l.295 */
  | { motif: 'intrusSignale' | 'graveurPrevenu'; objet: PlayerText; phrase?: PlayerText }
  /** La Cible retenue pour un Trait psychologique acquis n'est pas l'une de celles offertes. ADE II 09 l.9, l.15 */
  | { motif: 'cibleAcquiseAbsente' }
  /** Aucun marin ne tient le rôle `role`. */
  | { motif: 'roleSansTitulaire'; role: string }
  /** Aucun volontaire. */
  | { motif: 'sansVolontaire' }
  /** Aucune cargaison à piller. */
  | { motif: 'pillageSansCargaison' }
  /** Le barreur qui a la Compétence de Navigation franchit le `peril` sans Test. MSRC 07 l.136 */
  | { motif: 'passageConnu'; peril: string }
  /** Le navire est déjà au pire niveau de salissures. MDG 13 l.148 */
  | { motif: 'salissuresAuPire'; niveau: number }
  /** Aucun événement ne ponctionne les bourses. */
  | { motif: 'bourseIntacte' }
  /** Le titulaire de l'Activité `activite` a souffert d'un État Exténué pendant l'Étape. EDOC 08 l.176 */
  | { motif: 'extenuePendantLEtape'; activite: string }
  /** Aucun autre marché connu, ou une rumeur déjà entendue. MSRC 13 l.180 */
  | { motif: 'sansRumeurNeuve' }
  /** Le sort tombe sur un marin sans fiche. */
  | { motif: 'marinSansFiche' }
  /** La chute ramenée à 0 m. */
  | { motif: 'chuteSansDegat' }
  /** L'événement de port tiré puis écarté : relâche refusée, ou port au-delà de la Taille `tailleMax`. */
  | { motif: 'evenementDePortEcarte'; cause: 'relacheRefusee' }
  | { motif: 'evenementDePortEcarte'; cause: 'portTropGrand'; tailleMax: number };

/** L'arme tenue du set actif de `c` que l'enchantement `o` admet (`requiresWeapon`, `matiere`) : celle qui porte la Qualité dont
 *  l'enchantement naît (`source`), sinon la première ; `undefined` sans elle, ou si `magie` la refuse. LDB 42 l.145 ; LDB 43 l.252, l.281 ; ADE II 04 l.249 ; RM 48 l.103 */
export function armeAEnchanter(c: Combatant, o: Extract<GameOp, { op: 'augmentWeapon' }>, source: EffectSource | undefined, cat: Catalogue): ItemInstance | undefined {
  if (o.objet !== undefined) return (c.items ?? []).find((i) => i.uid === o.objet);
  const lo = activeLoadout(c);
  const admises = [lo?.main, lo?.secondaire]
    .map((u) => objetDeSlot(c, u, cat))
    .filter((i): i is ItemInstance => !!i && isWeaponActive(c, i.uid) && (!o.arme || o.arme.id === i.trappingId) && deLaMatiereVisee(i, o.matiere, cat) && (!o.requiresWeapon || o.requiresWeapon.some((id) => id === i.shape?.id)));
  const arme = (source?.kind === 'qualite' ? admises.find((i) => resolveQualities(i, cat).some((q) => q.id === source.id)) : undefined) ?? admises[0];
  return arme && (o.magie === undefined || estMagique(arme, cat) === (o.magie === 'requise')) ? arme : undefined;
}

/** Les Qualités de `o.auChoix` que `arme` n'a pas, offertes au choix du porteur. ADE II 04 l.249 */
function choixDeLaQualite(arme: ItemInstance, o: Extract<GameOp, { op: 'augmentWeapon' }>, cat: Catalogue): ChoixDOp[] {
  return (o.auChoix ?? []).filter((id) => !hasQuality(arme, id, cat)).map((id) => ({ key: id, label: dataLabel(entreeDe('qualities', id, cat)?.label ?? id) }));
}

/** L'entrée de journal qui dit que l'op est restée sans objet sur `c` ; une Durée de maladie qui ne peut pas raccourcir
 *  se dit par son fait de valeur 0, comme l'application qui la tente. */
export const entreeSansObjet = (c: Combatant, raison: RaisonSansObjet | FaitDeDureeDeMaladie): EntreeDuJournal =>
  'genre' in raison ? entreeDeFait(c, raison) : entreeDeSansObjet(nomDe(c), raison);

/** L'op `wounds` inflige-t-elle des Dégâts, et non une perte de Blessures ? LDB 43 l.107, l.115 ; CRB 067 l.288 */
export const estUnDegat = (o: Extract<GameOp, { op: 'wounds' }>): boolean => o.ignoreTB === false || !!o.degats;

/** Ce que l'objet `id` a produit : tout ce qui vient de lui, ou, s'il a plusieurs préparations, de celles qui sont un
 *  poison. ZI 13 l.549 ; MSRC 04 l.77-93 */
function vientDeLObjet(id: string, cat: Catalogue): (e: Parameters<typeof effectRef>[0]) => boolean {
  const origine = effectRef({ source: { kind: 'objet', id } });
  const fiche = entreeDe('trappings', id, cat);
  const empoisonne = (preparation: PreparationId | undefined): boolean => {
    const usage = usageDe(fiche, preparation);
    return !!usage && usageDePoison(usage.consumable);
  };
  return (e) => memeSource(effectRef(e), origine) && (!fiche?.preparations || empoisonne(e.source?.preparation));
}

/** Les ops viennent-elles d'un Sort, de son effet ou de son contrecoup ? HEPG 47 l.73 */
const dUnSort = (ctx: OpsCtx): boolean => (ctx.sortDuContrecoup ?? ctx.sourceSpellId) !== undefined;
/** Le lanceur dont une op lève le Sort `id` : celui du même Sort qui la joue, celui du Sort qui a posé sur l'arme du coup l'effet
 *  à la touche qui la joue, ou quiconque. LDB 46 l.119 */
const lanceurLeve = (id: string, { sourceSpell, caster, weapon }: Pick<OpsCtx, 'sourceSpell' | 'caster' | 'weapon'>): string | undefined =>
  (sourceSpell?.spellId === id ? sourceSpell
    : weapon?.uid ? caster?.activeEffects?.find((e) => e.spell?.spellId === id && (e.enchantRef ?? e.conjuredSet)?.itemUid === weapon.uid)?.spell : undefined)?.casterId;

/** Les effets actifs que lève l'op `o` : l'effet durable qu'elle nomme, ou tout effet que son objet d'origine
 *  (`vientDeLObjet`) ou son Sort a posé sur le porteur ; l'enduit d'une arme (`enchantRef`) vise qui elle touche et reste. CRB 047 l.89 ; ZI 13 l.520 */
function effetVise(o: Extract<GameOp, { op: 'leverLEffetDurable' }>, ctx: Parameters<typeof lanceurLeve>[1], cat: Catalogue): (e: ActiveEffect) => boolean {
  if (o.effet) return (e) => estLEffet(e, o.effet, o.cible) && (!o.surLeSort || e.surLeSort === o.surLeSort.id);
  if (o.sort) return (e) => isFromSpell(e, o.sort.id, lanceurLeve(o.sort.id, ctx));
  const deLui = vientDeLObjet(o.origine.id, cat);
  return (e) => !e.enchantRef && deLui(e);
}

/** Les modificateurs d'incantation que lève l'op `o` : ceux que son objet d'origine a posés. MSRC 04 l.171 */
function contrecoupVise(o: Extract<GameOp, { op: 'leverLEffetDurable' }>, cat: Catalogue): (p: CastPenalty) => boolean {
  return o.effet || o.sort ? () => false : vientDeLObjet(o.origine.id, cat);
}

/** Un de ces `symptomes` a-t-il posé le pion `p` ? AU2 24 l.90 */
const estDesSymptomes = (p: { source?: EffectSource }, symptomes: readonly string[]): boolean => p.source?.kind === 'symptome' && symptomes.some((id) => id === p.source?.id);

/** Les pions d'État que lève l'op `o` sur `c` : ceux que son objet d'origine ou son Sort a posés, hors les États `sauf` et l'État qu'un
 *  verrou tient. CRB 040 l.5-7 ; CRB 042 l.95 */
function pionVise(o: Extract<GameOp, { op: 'leverLEffetDurable' }>, c: Combatant, ctx: Parameters<typeof lanceurLeve>[1], cat: Catalogue): Parameters<typeof retirerLesPions>[1] {
  if (o.sort) return (p, inst) => pionLeveAvecLeSort(p, inst, c, o.sort.id, lanceurLeve(o.sort.id, ctx), cat);
  if (!o.origine) return () => false;
  const deLui = vientDeLObjet(o.origine.id, cat);
  return (p, inst) => deLui(p) && !o.sauf?.some((e) => e.id === inst.id) && !isConditionLocked(inst, c, cat);
}

/** L'État que l'op `o` retire à `c` : celui qu'elle nomme, sinon le premier hors de `sauf`. CRB 066 l.183 */
const etatARetirer = (c: Combatant, o: Extract<GameOp, { op: 'removeCondition' }>): string | undefined =>
  o.id?.id ?? c.conditions.find((e) => !o.sauf?.some((id) => id === e.id))?.id;

type OpDeTaille = Extract<GameOp, { op: 'taillerLObjet' }>;
const aRetirer = (it: ItemInstance, o: OpDeTaille): boolean => it.qualities.some((q) => o.retire?.some((id) => id === q.id));
/** Les armures de `c` que `o` a à reprendre : faites pour une autre Taille, ou à une Qualité qu'elle retire. ADE II 04 l.306 */
const armuresARajuster = (c: Combatant, o: OpDeTaille): ItemInstance[] =>
  (c.items ?? []).filter((it) => it.kind === 'armor' && (!possessionASaTaille(it.sizeFor, o.pour ?? c.size) || aRetirer(it, o)));

/** La raison pour laquelle l'op de RETRAIT ou de SOIN `o` n'a rien à ôter ni à rendre à `c` sous `ctx` (État, Trait
 *  accordé, état ou Trait psychologique, maladie, Blessure critique, Péché, Blessures, Aide Médicale, pansement), ni
 *  l'op de POSE rien à poser (État auquel `c` est immunisé, état psychologique déjà subi, forme déjà prise ou déjà
 *  quittée), ni l'op qui vise une part de la fiche rien à viser (arme tenue à enchanter, cuir à user, Trait psychologique à suspendre, Indice à changer, jauge tenue où le facteur ne compte pas déjà, Compétence de
 *  la divinité), ni l'op qui nourrit aucune faim à couvrir, ni le soin sans magie d'un porteur de `soinMagiqueSeul`
 *  (VDM 13 l.548), ou `null` : l'op changerait la fiche. Prédicat UNIQUE : `applyOps` saute sans un mot l'op sans objet, les gestes délibérés disent sa
 *  raison (`entreeSansObjet`) ; les ops dont seule l'application révèle l'absence la disent elles-mêmes. */
export function opSansObjet(c: Combatant, o: GameOp, ctx: ContexteDeRetrait): RaisonSansObjet | FaitDeDureeDeMaladie | null {
  const cat = catalogueDu(ctx);
  if (estUnSoin(o) && traitCapability(c.traits, 'soinMagiqueSeul', cat) && !sourceMagique(ctx, cat)) return { motif: 'soinMagiqueSeul' };
  switch (o.op) {
    // Une pose récurrente (`perRound`) est jugée à chaque Round, par l'op littérale qu'elle rejoue.
    case 'condition': return !o.perRound && (immuniseALEtat(c, o.id.id, cat) || (!!ctx.location && etatEcarteParLArmure(c, o.id.id, ctx.location, cat))) ? { op: 'condition', etat: o.id.id } : null;
    case 'removeCondition': {
      if (o.grapple) return c.grapplingWith?.length ? null : { op: 'removeCondition' };
      if (o.desSymptomes) return c.conditions.some((x) => x.pionsLies?.some((p) => estDesSymptomes(p, o.desSymptomes!))) ? null : { op: 'removeCondition' };
      const id = etatARetirer(c, o);
      if (!id) return { op: 'removeCondition' };
      const verrouille = o.verrouCompris === true;
      const retirable = c.conditions.some((x) => (x.id === id || entreeDe('etats', x.id, cat)?.retireAvec?.some((e) => e === id)) && (verrouille || pionsRetirables(c, x.id, false, cat) > 0));
      return retirable ? null : { op: 'removeCondition', etat: id };
    }
    case 'rollMutation': return isObjet(c) ? { op: 'rollMutation' } : null;
    case 'removeTrait':
      return traitsAccordesPar(c, o.trait.id, ctx.source).length ? null : { op: 'removeTrait', trait: o.trait };
    case 'indiceMod':
      return c.traits?.some((t) => t.id === o.trait.id && t.value !== undefined && !(typeof o.amount === 'number' && o.amount < 0 && t.value <= (o.min ?? 0))) ? null : { op: 'indiceMod', trait: o.trait };
    case 'endPsych': {
      if (afflictionsFinies(c, o, ctx, cat).length) return null;
      const type = typeDeFin(o, ctx);
      return type ? { op: 'endPsych', psych: type } : { op: 'endPsych' };
    }
    case 'beginPsych': {
      const immunisant = o.active === false ? undefined : etatImmunisant(c, o.type.id, cat);
      if (immunisant) return { op: 'beginPsych', psych: o.type.id, immunisePar: immunisant.type };
      const ignoree = o.active !== false && psychologiesIgnorees(c).includes(o.type.id);
      return ignoree || poseSansEffet(c, o, cat) ? { op: 'beginPsych', psych: o.type.id } : null;
    }
    case 'transform': return dansLaForme(c, o.tag) ? { op: 'transform' } : null;
    case 'endTransform': return dansLaForme(c, o.tag) ? null : { op: 'endTransform' };
    case 'removePsychTrait': return rangDuTraitARetirer(c, o) < 0 ? { op: 'removePsychTrait' } : null;
    case 'penitenceAchevee': return effetsAPenitence(c).length ? null : { op: 'penitenceAchevee' };
    case 'sinMod': return o.amount === 0 || (o.amount < 0 && !(c.sinPoints ?? 0)) ? { op: 'sinMod' } : null;
    case 'retirerLIvresse': return porteurDIvresse(c) ? null : { op: 'retirerLIvresse' };
    case 'consacrerLeCorps': return (o.ame ? c.ameBannie : o.domaine ? c.corpsConsacre?.includes(o.domaine.id) : c.corpsPerdu) ? { op: 'consacrerLeCorps' } : null;
    case 'ranimer': return peutEtreRanime(c, o.depuis.minutes, ctx.now) ? null : { op: 'ranimer' };
    case 'cureDisease':
      return maladiesAGuerir(c, o.disease?.id, o.saufMagiques).length && comptePositif(o.count ?? 1, o.countPerSL, ctx) ? null : { op: 'cureDisease' };
    case 'remedeDeMaladie': return maladieSansRemede(c, o.disease.id, o.evite) ? null : { op: 'cureDisease' };
    case 'muerLaMaladie': return maladiesAGuerir(c, o.disease.id).length ? null : { op: 'cureDisease' };
    case 'cureCriticalWound':
      if (o.sequelle) return (c.traumas ?? []).some((tr) => tr.traumaId === o.sequelle!.id) ? null : { op: 'cureCriticalWound' };
      return (o.regeneration ? occurrenceARegenerer(c) !== undefined : (c.caracteristiquesPerdues ?? []).some((p) => p.regain.soinDeCritique) || (c.traumas ?? []).some((tr) => guerieParUnSoinDeCritique(tr, cat))) && comptePositif(o.count ?? 1, o.countPerSL, ctx) ? null : { op: 'cureCriticalWound' };
    case 'ouvrageEnCours': {
      const vise = ouvrageAAmeliorer(c, o, cat);
      return 'cause' in vise ? { op: 'ouvrageEnCours', cause: vise.cause } : null;
    }
    case 'abregerLaFracture': return fractureAAbreger(c, cat) ? null : { op: 'abregerLaFracture' };
    case 'reduceDiseaseDays': {
      const opts = { disease: o.disease?.id, once: o.oncePerDisease };
      const dz = maladieABenir(c, opts);
      if (!dz) return { op: 'reduceDiseaseDays', ...(opts.disease ? { ciblee: true } : {}), ...(opts.once ? { benie: true } : {}) };
      const raccourcit = dz.minutesLeft > MINUTES_PER_DAY && (!!o.dice || comptePositif(o.days ?? 1, o.daysPerSL, ctx));
      return o.oncePerDisease || raccourcit ? null : { genre: 'dureeDeMaladie', cible: c.id, camp: campOf(c), id: dz.id, valeur: 0 };
    }
    case 'nourrir':
      if (o.enCas ? c.hunger?.coveredDay : c.hunger?.coveredDay === true) return { op: 'nourrir', cause: 'journeeCouverte' };
      return o.enCas && (c.hunger?.enCas ?? 0) >= bonus(effectiveChar(c, 'endurance', cat)) ? { op: 'nourrir', cause: 'enCasDeSuite' } : null;
    case 'aideMedicale':
      return aideOperante(c, 'medicalAid') ? null : { op: 'aideMedicale' };
    case 'heal': {
      const rendable = soinMagiqueOperant(c, cat) && cappedHealAmount(c, 1, cat, limitesDuSoin(o, ctx)) > 0;
      if (o.perdues ? rendable && blessuresDExposition(c, o.perdues) > 0 : rendable || aideOperante(c, ctx.sourceSpellId != null ? 'magic' : 'medicalAid')) return null;
      if (c.wounds.current < c.wounds.max && guerisonReservee(c, ctx, cat)) return { motif: 'guerisonReservee' };
      return { op: 'heal', ...(o.perdues ? { perdues: o.perdues } : {}) };
    }
    case 'suppressSymptom':
      return entreeDe('symptoms', o.symptom.id, cat)?.capabilities?.infectionDePlaie && !infectionsActives(c, cat)
        ? { op: 'suppressSymptom' } : null;
    case 'convalescenceAbregee': return lesionAAbreger(c, o.lesions) ? null : { op: 'convalescenceAbregee' };
    case 'preventInfection':
      return c.plaieOuverte || plaieAPanser(c) ? null : { op: 'preventInfection' };
    case 'leverLEffetDurable':
      if ((c.activeEffects ?? []).some(effetVise(o, ctx, cat)) || (c.castPenalties ?? []).some(contrecoupVise(o, cat)) || c.conditions.some((inst) => inst.pionsLies?.some((p) => pionVise(o, c, ctx, cat)(p, inst)))) return null;
      return o.effet ? { op: 'leverLEffetDurable', effet: o.effet } : o.sort ? { op: 'leverLEffetDurable', sort: o.sort.id } : { op: 'leverLEffetDurable', origine: o.origine.id };
    case 'augmentWeapon': {
      const arme = armeAEnchanter(c, o, ctx.source, cat);
      return arme && (!o.auChoix || choixDeLaQualite(arme, o, cat).length) ? null : { op: 'augmentWeapon' };
    }
    case 'effetDurable': return !o.objet || exemplaireSansEffet(c, o.objet.id, o.effet) ? null : { op: 'effetDurable', objet: o.objet.id };
    case 'echecDExposition': return !o.retire || echecsDExpositionPoses(c, o.volet).length ? null : { op: 'echecDExposition', volet: o.volet };
    case 'damageArmour': return (o.auHasard !== undefined ? paUnParUn(c, cat).length : o.bypass ? piecesADetruire(c, ctx.location ?? 'corps', o.bypass, cat).length
      : (!o.material && !o.objet) || armureAUser(c, o, cat, ctx.source?.exemplaire)) ? null : { op: 'damageArmour' };
    case 'suspendreLObjet': return !o.auChoix || sourcesASuspendre(c, cat).length ? null : { op: 'suspendreLObjet' };
    case 'interruptFocus': return focaliseEncore(c) ? null : { op: 'interruptFocus' };
    case 'objetPerdu': return o.tirage !== 'vise' || (o.cibleObjet ? objetsDissous(c, o.cibleObjet, cat) : []).length || [ctx.objet ?? []].flat().length ? null : { op: 'objetPerdu' };
    case 'reparerUnObjet': {
      const uids = ctx.objet === undefined ? undefined : [ctx.objet].flat();
      return !uids || c.items?.some((it) => uids.includes(it.uid) && (!!o.qualite || !!it.destroyed || degatsSubis(it) > 0)) ? null : { op: 'reparerUnObjet' };
    }
    case 'prixFeint': case 'horsDuMonde':
      return (o.op === 'horsDuMonde' && o.reprendre ? c.items?.some((i) => i.horsDuMonde?.sort === ctx.sourceSpellId) : [ctx.objet ?? []].flat().length) ? null : { op: o.op };
    case 'inapercu': case 'poserLEtatDeLObjet': case 'transformerLObjet': case 'prendreEnMain':
      if (o.op === 'inapercu' && !o.cibleObjet && o.objet === undefined) return null;
      if (o.op === 'prendreEnMain' && o.de === 'sol') return null;
      return (o.cibleObjet ? objetsVisables(o.op === 'prendreEnMain' && o.de === 'cible' ? ctx.victime ?? c : c, o.cibleObjet, cat) : [o.objet ?? ctx.objet ?? []].flat()).length ? null : { op: o.op };
    case 'taillerLObjet': return !o.armures || armuresARajuster(c, o).length ? null : { op: 'taillerLObjet' };
    case 'suppressPsych':
      return c.psychTraits?.length || effectivePsychTraits(c, cat).length || isFrenzyCapable(c, cat) ? null : { op: 'suppressPsych' };
    case 'deitySkillMod': return deitySkills(ctx.divinite ?? priestCult(c, cat), cat).length ? null : { op: 'deitySkillMod' };
    case 'oublierLeSort': return sortOublie(c, o, ctx) || ecritsOublies(c, o, ctx).length ? null : { op: 'oublierLeSort', ...(o.auHasard ? { auHasard: o.auHasard } : {}) };
    case 'perdreUnAcquis': return acquisDesigne(o) || o.aDefaut || acquisAPerdre(c, o, cat).length ? null : { op: 'perdreUnAcquis' };
    case 'suppressTalents': return o.talents || talentDuContrecoup(c, ctx, cat) ? null : { op: 'suppressTalents' };
    case 'jauge': {
      const jauge = jaugeDuCatalogue(o.jauge.id, cat);
      if (!tientLaJauge(c, jauge, cat)) return { op: 'jauge', jauge: jauge.id, cause: 'nonTenue' };
      return o.facteur && dejaCompte(etatDeLaJauge(c.jauges, jauge), jauge, o.facteur.id) ? { op: 'jauge', jauge: jauge.id, facteur: o.facteur.id, cause: 'dejaCompte' } : null;
    }
    default: return null;
  }
}

type Oubli = Extract<GameOp, { op: 'oublierLeSort' }>;
/** Le Sort connu de `c` que `o` lui fait oublier : le sien, l'un des siens au rang que `lire` tire, sinon celui du contrecoup.
 *  CRB 070 l.208 ; EDOC 13 l.416 ; TT 11 l.80 */
function sortOublie(c: Combatant, o: Oubli, ctx: Pick<OpsCtx, 'sortDuContrecoup' | 'catalogue'>, lire: () => number = () => 1): string | undefined {
  if (o.auHasard) {
    const siens = sortsAOublier(c, catalogueDu(ctx));
    return siens[siens.length > 1 ? lire() - 1 : 0];
  }
  const sort = o.sort?.id ?? ctx.sortDuContrecoup;
  return c.spells?.find((id) => id === sort);
}
/** Le passif `op` tel que son effet le garde : le dé tombé de `skillMod.plus` s'ajoute à son modificateur. TT 11 l.292 */
function passifPose<O extends GameOp>(op: O, c: Combatant, cat: Catalogue): O {
  if (op.op !== 'skillMod' || op.plus === undefined) return structuredClone(op);
  const { plus, ...reste } = op;
  return { ...reste, mod: op.mod + resolveFormula(plus, c, undefined, undefined, undefined, undefined, undefined, undefined, cat) } as O;
}

/** Les écrits de `c` où ce Sort est inscrit, quand `o` les efface (`ecrits`). EDOC 13 l.416 */
function ecritsOublies(c: Combatant, o: Oubli, ctx: Pick<OpsCtx, 'sortDuContrecoup' | 'catalogue' | 'resolveTrapping'>): ItemInstance[] {
  const sort = o.sort?.id ?? ctx.sortDuContrecoup;
  const cat = catalogueDu(ctx);
  return o.ecrits ? parcheminsDe(c, ctx.resolveTrapping ?? ((id) => entreeDe('trappings', id, cat))).flatMap((p) => (p.sort === sort ? [p.item] : [])) : [];
}

/** Le Talent de `c` qui ouvre le Sort du contrecoup (`OpsCtx.sortDuContrecoup`). CRB 070 l.193 */
function talentDuContrecoup(c: Combatant, ctx: Pick<OpsCtx, 'sortDuContrecoup'>, cat: Catalogue): Id<'talent'> | undefined {
  const sort = entreeDe('spells', ctx.sortDuContrecoup, cat);
  return entreeDe('talents', sort && eligibleTalent(c, sort, cat)?.talentId, cat)?.id;
}

/** La raison pour laquelle les ops de RÉUSSITE `ops` d'un geste délibéré (Activité, consommable) n'auraient
 *  rien à changer à `c` : chacune est `opSansObjet`, et la première dit pourquoi ; `null` sinon, ou quand l'une attend encore son argument
 *  (`attendUnArgument`). */
export function reussiteSansObjet(c: Combatant, ops: readonly GameOp[], ctx: ContexteDeRetrait): RaisonSansObjet | FaitDeDureeDeMaladie | null {
  if (!ops.length) return null;
  const raisons = ops.map((o) => (attendUnArgument(o) ? null : opSansObjet(c, o, ctx)));
  return raisons.every((r) => r != null) ? raisons[0] : null;
}

/** Ce que disent les ops `ops` d'une rangée TIRÉE (Colère des dieux, Incantation Imparfaite) qui n'ont rien à changer à
 *  `c` : une entrée par op sans objet (`opSansObjet`), jugée avant l'application qui la tait. LDB 40 l.56-89 ;
 *  LDB 46 l.55-75 */
export const sansObjetDeLaRangee = (c: Combatant, ops: readonly GameOp[], ctx: ContexteDeRetrait): EntreeDuJournal[] =>
  ops.flatMap((o) => { const raison = opSansObjet(c, o, ctx); return raison ? [entreeSansObjet(c, raison)] : []; });

/** La minute de jeu où finit la durée `duree` d'une op sur un objet, comptée du contexte ; `undefined`, à demeure. */
const minuteDeFin = (duree: Duration, { now = 0 }: Pick<OpsCtx, 'now'>): number | undefined =>
  (duree.scale === 'clock' ? duree.until : duree.scale === 'rounds' ? now + duree.left * TIME_COST.combatRound : undefined);

/** L'entité qui joue les ops du contexte `ctx` : sa `source`, sinon le sort `sourceSpellId` ; aucune sans l'une ni l'autre. */
export const sourceDuCtx = (ctx: Pick<OpsCtx, 'source' | 'sourceSpellId'>): EffectSource | undefined =>
  ctx.source ?? (ctx.sourceSpellId ? { kind: 'sort', id: ctx.sourceSpellId } : undefined);

/** Attribue à l'entité du contexte `ctx` les effets actifs de `c` posés depuis `avant` : identité et NI du Sort (Dissipation,
 *  `sourceSpell`), id et lancer de tout lancement (`sourceSpellId`, `lancement`), id stable de l'effet en cours (`effectId`),
 *  Blessure critique (`critiqueId`, `regenerable`) et source. LDB 46 */
export function attribuerLesEffetsPoses(c: Combatant, avant: ReadonlySet<ActiveEffect>, ctx: Pick<OpsCtx, 'sourceSpell' | 'sourceSpellId' | 'lancement' | 'effectId' | 'critiqueId' | 'regenerable' | 'source'>): void {
  const source = structuredClone(ctx.source); // #2097
  for (const e of c.activeEffects ?? []) {
    if (avant.has(e)) continue;
    if (ctx.critiqueId && !e.critiqueId) e.critiqueId = ctx.critiqueId;
    if (ctx.regenerable && !e.regenerable) e.regenerable = ctx.regenerable;
    // CRB 071 l.87
    if (ctx.sourceSpell && !e.spell && !(e.attrMods && e.duration.scale === 'permanent')) e.spell = ctx.sourceSpell;
    if (ctx.sourceSpellId && !e.sourceSpellId) e.sourceSpellId = ctx.sourceSpellId;
    if (ctx.lancement && !e.lancement) e.lancement = ctx.lancement;
    if (ctx.effectId && !e.effectId) e.effectId = ctx.effectId;
    if (source && !e.source) e.source = source;
  }
}

const unParCle = (choix: readonly ChoixDOp[]): ChoixDOp[] => [...new Map(choix.map((x) => [x.key, x])).values()];

/** Ce que l'op `suspendreLObjet` au choix offre à son auteur chez `c` : les Sorts qu'il porte, ses objets magiques, puis les
 *  Sorts qu'il connaît. HEPG 42 l.79 */
function sourcesASuspendre(c: Combatant, cat: Catalogue): ChoixDOp[] {
  const portes = effetsAgissants(c).flatMap((e) => { const r = effectRef(e); return r?.category === 'spells' ? [r.id] : []; });
  const sorts = (ids: readonly string[]): ChoixDOp[] => ids.map((id) => ({ key: cleDeSource('spells', id), label: libelleDeRef('spells', { id }, undefined, cat) }));
  const objets = objetsMagiques(c, cat).flatMap((i): ChoixDOp[] => (i.trappingId === undefined ? [] : [{ key: cleDeSource('trappings', i.trappingId), label: dataLabel(i.label) }]));
  return unParCle([...sorts(portes), ...objets, ...sorts(c.spells ?? [])]);
}

/** Les caps qu'une poussée au choix offre à son auteur. HEPG 42 l.137 ; TOS 28 l.107 */
const capsAuChoix = (): ChoixDOp[] => DIR8_ORDER.map((key) => ({ key, label: t(`incantation.direction.${key}`) }));

/** `effects`, ce que leurs ops lisent du lancement figé à la pose : leurs Blessures au DR du Test d'Incantation, les heures des
 *  effets qu'ils posent. HEPG 42 l.107, l.139 */
const auDRDIncantation = (effects: TriggeredEffect[], sujets: Parameters<typeof formuleDuCtx>[1], ctx: OpsCtx): TriggeredEffect[] => effects.map((e) => ({ ...e, flow: reecrireLesOps(e.flow, (o) => {
  if (o.op === 'effetsDeclenches') return { ...o, ...(o.durationHours === undefined ? {} : { durationHours: formuleDuCtx(o.durationHours, sujets, ctx) }), effects: auDRDIncantation(o.effects, sujets, ctx) };
  if (o.op !== 'wounds' || o.perSL?.de !== 'incantation') return o;
  const { perSL, ...reste } = o;
  return { ...reste, amount: formuleDuCtx(o.amount, sujets, ctx) + slBonus(ctx, perSL) };
}) }));

/** Les objets que l'op `objetPerdu` `o` prend à `c`, `lire` rendant la face de son dé. CRB 047 l.69 ; LDB 22 l.107 ; Lustria 83 l.120 ; ADE II 04 l.160 */
function objetsPerdus(c: Combatant, o: Extract<GameOp, { op: 'objetPerdu' }>, lire: () => number, cat: Catalogue): ItemInstance[] {
  if (o.tirage === 'vise') return [];
  if (o.tirage === 'reclames') return objetsAuMonde(c).filter((it) => griefsDeLObjet(it, cat).some((g) => g.peuple.id === o.peuple?.id));
  if (o.tirage === 'plusLourds') return objetsADelester(c, garanti(o.encGarde, o.tirage, 'Encombrement gardé'), cat);
  const objets = objetsAPerdre(c, o, cat);
  if (o.tirage === 'moinsPrecieux') return objets.sort((a, b) => valeurDeLObjet(a, cat) - valeurDeLObjet(b, cat)).slice(0, 1);
  if (o.tirage === 'plusPrecieux') return [objetLePlusPrecieux(c, cat, objets)].filter((i) => i !== undefined);
  return objets.length > 1 ? [objets[lire() - 1]] : objets;
}

/** La face du dé `cle` que la porte a posée pour les ops de `ctx`. #7587 */
const deTombe = (ctx: Pick<OpsCtx, 'des'>, cle: string): number => garanti(ctx.des?.get(cle), cle, 'dé tombé à la porte');

/**
 * Exécute une liste d'ops sur `target`, sans dé ou aux dés tombés à la porte (`ctx.des`, #7587). Renvoie les lignes de journal et les faits appliqués (#4574) : une op posée
 * sur la cible rend un fait `effet` qui porte l'op APPLIQUÉE (`OpAppliquee`) et sa durée.
 */
export function applyOps(target: Combatant, opsRecues: GameOp[], ctx: OpsCtx): Applique {
  const ops = structuredClone(opsRecues); // #2097
  if (ctx.des) poserLesDes(ops, ctx.des);
  if (ctx.membreAleatoire) {
    ctx.location = brasVise(target, ctx.des, catalogueDu(ctx));
    delete ctx.membreAleatoire;
  }
  const source = structuredClone(ctx.source); // #2097
  const ref = ctx.caster ?? target;
  const sujets: SujetsDeFormule = { ref, cible: target };
  /** Nul n'est l'auteur de ce qu'il se fait : les ops de son propre effet n'en nomment aucun. #5347 */
  const auteur = ctx.auteurId === target.id ? null : ctx.auteurId;
  const cat = catalogueDu(ctx);
  const perdre = ctx.onPerteHorsCoup ?? perteSansCritique(cat);
  const resoudreTrapping: TrappingResolver = ctx.resolveTrapping ?? ((id) => entreeDe('trappings', id, cat));
  const lines: EntreeDuJournal[] = [];
  const sortie: Applique = lines;
  // LA seule émission d'un fait de la classe (#4574) : le fait et sa ligne, ensemble.
  const emettre = (cible: Combatant, f: FaitAvecLigne) => sortie.push(entreeDeFait(cible, f, sourceDuLot(ctx)));
  const endommager = (cible: Combatant, f: FaitDObjet) => { emettre(cible, f); if (f.issue === 'menacee') ctx.onPieceMenacee?.(cible, f); };
  const sur = (cible: Combatant) => ({ cible: cible.id, camp: campOf(cible) });
  // La durée d'une pose telle que le fait la porte : ses Rounds, ou ses minutes d'horloge depuis `ctx.now` ; une pose
  // permanente ou d'aventure n'en porte aucune (l'op dit « prochaine aventure »).
  const dureeDuFait = (d: Duration | undefined): { duree?: DureeDuFait } =>
    d?.scale === 'rounds' ? { duree: { rounds: d.left } } : d?.scale === 'penitences' ? { duree: { penitences: d.left } } : d?.scale === 'clock' && ctx.now != null ? { duree: { minutes: d.until - ctx.now } } : {};
  // LA seule émission d'une op posée sur la cible (#4574) : le fait `effet` de l'op appliquée et de sa durée.
  const appliquer = (op: OpAppliquee, d?: Duration, arme?: ObjetTenu, envers?: Designe) =>
    emettre(target, { genre: 'effet', ...sur(target), op, valeur: 1, ...dureeDuFait(d), ...(arme ? { arme } : {}), ...(envers ? { envers } : {}) });
  /** Ce que la cible subit lui vient de magie : du coup, du contexte (`vientDeMagie`), ou de la suite d'un mal magique.
   *  VDM 13 l.514, l.518 */
  const subiDeMagie = (): boolean => !!ctx.magique || vientDeMagie(target, ctx, cat) || suiteDUnMalMagique(target, ctx.source, cat);
  /** Les Blessures de cette source, ou de l'État qu'elle pose, sont-elles d'une attaque magique ? LDB 85 l.134 */
  const blesseParMagie = (): boolean =>
    !!ctx.magique || ctx.sourceSpellId != null || ctx.source?.kind === 'sort' || ctx.source?.kind === 'priere' || vientDeMagie(target, ctx, cat);
  /** Ce qui inflige les Blessures de l'op `o`. LDB 85 l.134 ; DPG 34 l.149 */
  const sourceDesBlessures = (o: Extract<GameOp, { op: 'wounds' }>): SourceDeDegats => {
    const magique = blesseParMagie();
    if (o.weaponHit && ctx.weapon) return { ...sourceDuCoup(ctx.weapon, ctx.caster, cat), magique };
    const types = typesDeLaPerte(o, ctx, cat);
    if (ctx.source?.kind === 'etat') return { types, magique: pionsQuiBlessent(target, ctx.source.id, cat) > 0, provenance: 'autre' };
    const provenance = !ctx.sourceSpellId ? 'autre' : vientDUnSort(ctx.sourceSpellId, cat) ? 'sort' : 'priere';
    return { types, magique, provenance, ...(ctx.caster ? { attaquant: ctx.caster } : {}) };
  };
  /** Les Blessures de `source` sont-elles nullifiées sur la cible (`incomingDamageNullified`) ? Le coût de son propre
   *  Trait ne l'est jamais. LDB 85 l.134, l.199 ; LDB 42 l.78 */
  const blessuresNullifiees = (source: SourceDeDegats): boolean =>
    !(ctx.source?.kind === 'trait' && (!ctx.caster || ctx.caster.id === target.id)) && incomingDamageNullified(target, source, cat);
  /** Une maladie ou un symptôme sans prise sur la cible (`etatsDeSourceMagique`). VDM 13 l.518 */
  const malSansPrise = (): boolean => traitCapability(target.traits, 'etatsDeSourceMagique', cat) && !subiDeMagie();
  /** Pose sur `c` le modificateur `n` de la réserve `attr` ; une baisse du maximum de Blessures n'emporte que les Points courants
   *  qui le dépassent. CRB 007 l.121 ; CRB 071 l.87 */
  const varierLAttribut = (c: Combatant, attr: Extract<GameOp, { op: 'attrMod' }>['attr'], n: number, duration: Duration, borne: Pick<ActiveEffect, 'finDeRencontre'> = {}): Applique => {
    const pertes: Applique = [];
    if (attr === 'wounds' && n < 0) c.wounds = { ...c.wounds, current: Math.min(c.wounds.max, c.wounds.current - n) };
    applyActiveEffect(c, { label: nomDeSource(ctx), bonus: 0, duration, attrMods: { [attr]: n }, ...borne }, pertes, cat);
    return pertes;
  };
  // Ce qu'une application imbriquée ou un socle d'États a dit : ses lignes ET ses faits.
  const absorber = (a: Applique) => sortie.push(...a);
  // `magique` : Sort ou Prière. LDB 16 l.107 ; LDB 18 l.15
  const soigner = (qui: Combatant, n: number, magique: boolean, vol?: true, o: { saufLeFeu?: true } = {}) => {
    applyHealWounds(qui, n, sortie, { limites: limitesDuSoin(o, ctx), ...(vol ? { vol } : {}), ...(magique ? { magique: true } : {}), source: sourceDuLot(ctx) }, cat);
  };
  // DISSIPATION (LDB 46) : on retient les ActiveEffect PRÉ-EXISTANTS (par référence) pour ne marquer,
  // en fin d'op, QUE ceux posés par CE sort source (robuste au dédoublonnage en place de `applyActiveEffect`).
  const preEffects = (ctx.sourceSpell || ctx.sourceSpellId || ctx.effectId || ctx.critiqueId || ctx.regenerable || ctx.causeDeRetenue || source) ? new Set(target.activeEffects ?? []) : null;
  // CONTEXTE des ops IMBRIQUÉES (rangée de table, seuil franchi, forme, échelon d'aggravation) —
  // DÉRIVATION UNIQUE, appelée à chaque descente. Fonction et non constante : le
  // ctx est vivant pendant la boucle (`ctx.woundsDealt`), un instantané pris ici le figerait.
  //  Les DÉS POSÉS n'y descendent pas non plus : leurs clés (`cleDeDe`) sont indexées sur le rang de
  //  l'op dans CE tableau, et le rang 0 d'une descente collisionnerait avec le rang 0 du parent.
  //  Le marquage des Blessures au total (`blessuresAuTotal`, #3060) y descend : la liste qui porte
  //  l'`attrMod` couvre ses descentes.
  const duCritique = ctx.regenerable ? { regenerable: ctx.regenerable } : {};
  const blessuresAuTotal = ctx.blessuresAuTotal ?? (ops.some((o) => o.op === 'attrMod' && o.attr === 'wounds' && o.auTotal) ? true : undefined);
  let uidsEnJeu: readonly string[] | undefined = ctx.objet === undefined ? undefined : [ctx.objet].flat();
  let lot: readonly string[] = [];
  const mettreEnJeu = (uids: readonly string[]): void => { uidsEnJeu = uids; ctx.onDon?.(uids); };
  const imbrique = (extra?: Partial<OpsCtx>): OpsCtx => ({ ...ctx, blessuresAuTotal, objet: uidsEnJeu, onDon: mettreEnJeu, des: undefined, ...extra, catalogue: cat });
  // LE DÉ D'UNE OP (#1508), seul point de consommation du canal : la valeur POSÉE par la porte pour le
  // champ DÉCLARÉ (`DES_DUNE_OP`) ; un dé qui n'est pas tombé lève. Le
  // `case` ne connaît ni la clé ni sa graphie : il nomme son CHAMP, comme la déclaration.
  //
  // Le lecteur se FABRIQUE à partir des déclarations (`lecteurDe(rang, declares)`), et c'est ce qui
  // ferme la faute de frappe : le type des champs vient des SEULES déclarations, le nom demandé s'y
  // vérifie. Pris dans le MÊME appel, le nom et les déclarations laissent l'inférence les unifier, et
  // `'degatss'` compile : d'où les deux temps.
  const lecteurDe = <C extends string>(rang: number, declares: DeDeclare<C>[]) => (champ: C): number => {
    const d = declares.find((x) => x.champ === champ);
    if (!d) throw new Error(`op « ${ops[rang]?.op} » : dé « ${champ} » non DÉCLARÉ (DES_DUNE_OP) — la porte ne peut pas l'ouvrir, et il tomberait en silence.`);
    return deTombe(ctx, cleDeDe(rang, champ));
  };
  const objetsEnJeu = (): ItemInstance[] => (target.items ?? []).filter((it) => uidsEnJeu?.includes(it.uid));
  /** Celui des biens de qui se sert l'op `o` : l'autre combattant sous `de: 'cible'`, la cible sinon. DSLF 018 l.23 */
  const proprietaireDe = (o: OpSurUnObjet): Combatant => (o.op === 'prendreEnMain' && o.de === 'cible' ? garanti(ctx.victime, o.op, 'celui à qui l’objet se prend (`OpsCtx.victime`)') : target);
  /** Les objets de la cible que joue l'op `o` : l'instance désignée, ceux de son `cibleObjet`, sinon ceux en jeu ; aucun quand la cible, à
   *  qui le choix revient, doit encore le faire. */
  const uidsRetenus = (o: OpSurUnObjet): readonly string[] => {
    if (o.objet !== undefined) return [o.objet];
    if (!o.cibleObjet) return uidsEnJeu ?? [];
    const encMax = o.cibleObjet.encMax === undefined ? {} : { encMax: formuleDuCtx(o.cibleObjet.encMax, sujets, ctx) };
    const objets = objetsVisables(proprietaireDe(o), o.cibleObjet, cat, encMax).filter(({ lieu }) => o.op !== 'prendreEnMain' || lieu !== 'tenu');
    if (!estOpAChoix(o)) return objets.map(({ uid }) => uid);
    if (objets.length > 1 && ctx.onChoixDOp?.(target, o, objets.map(({ uid, label }) => ({ key: uid, label })), { ...ctx, objet: uidsEnJeu })) return [];
    return objets.slice(0, 1).map(({ uid }) => uid);
  };
  const auMoinsUnObjetEnJeu = (op: string): [ItemInstance, ...ItemInstance[]] => {
    const [premier, ...autres] = objetsEnJeu();
    return [garanti(premier, uidsEnJeu?.[0] ?? op, 'objet en jeu'), ...autres];
  };
  const dejaJugee = ctx.blessuresRecues !== undefined;
  lotDOps: for (const [iOp, o] of ops.entries()) {
    if (o.op !== 'giveTrapping') lot = [];
    if (opSansObjet(target, o, ctx)) continue;
    switch (o.op) {
      case 'wounds': {
        if (!viseLeGroupe(o, target, cat)) break;
        const infligeur = sourceDesBlessures(o);
        if (blessuresNullifiees(infligeur)) {
          ctx.blessuresRecues = ctx.woundsDealt = 0;
          break;
        }
        const raw = Math.max(0, formuleDuCtx(o.amount, sujets, ctx) + slBonus(ctx, o.perSL));
        // LDB 46 l.101
        if (o.projectile) {
          const avant = target.wounds.current;
          const lieu = o.localisation ?? (tireSaLocalisation(o, ctx) ? hitLocationByShape(lecteurDe(iOp, desDeclaresDe(o, target, ctx))('localisation'), target.bodyShape, cat)
            : ctx.location ?? hitLocationByShape(reverseRoll(ctx.jet!.roll), target.bodyShape, cat));
          ctx.blessuresRecues = ctx.onProjectile?.(target, o, { degats: raw, lieu }, ctx, sortie) ?? 0;
          ctx.woundsDealt = Math.min(avant, ctx.blessuresRecues);
          break;
        }
        const coupDArme = o.weaponHit ? ctx.weapon : undefined;
        const martyr = coupDArme || estUnDegat(o) ? ctx.martyrDe?.(target) : null;
        // MODE COUP D'ARME (S1) : délègue au résolveur partagé `woundsFromHit` → qualités d'arme
        // (Perforante/Empaleuse), armure à la `ctx.location` et BE, sans dupliquer la mitigation.
        if (coupDArme) {
          // Sans auteur, aucun `hitModifiers` ne détourne la touche (`combat/enchainement.encaisserLaToucheSansJet`). LDB 43 l.107
          const detourne = auteur === null ? martyr : null;
          const touche = detourne?.pretre ?? target;
          const lieu = ctx.location ?? 'corps';
          const ignores = ctx.jet ? paIgnoresParLaTouche(touche, lieu, coupDArme, ctx.jet, cat) : 0;
          const n = woundsFromHit(coupDArme, touche, lieu, raw - (detourne?.ajoutAuBE ?? 0), (o.extraAP ?? 0) - ignores, o.min ?? 1, ctx.caster, cat, 0, ctx.issue?.sl);
          if (detourne) emettre(target, faitDeMartyr(target, detourne.pretre));
          const perdues = perdre(touche, { blessures: n, lieu, auteur, mitigation: null, source: sourceDuLot(ctx), touche: { arme: coupDArme, degats: raw, jet: ctx.jet ?? { roll: 0, critical: false }, ...(dejaJugee ? { dejaJugee } : {}) } }, sortie);
          ctx.blessuresRecues = martyr ? 0 : n;
          ctx.woundsDealt = martyr ? 0 : perdues; // PB réellement perdus (drain/Vol de vie suivant)
          break;
        }
        // Défaut : ignore BE+PA. `ignoreTB:false` → déduit le Bonus d'Endurance ; `ignoreAP:false` → déduit les PA.
        const defenses = !martyr && ctx.victime?.id === target.id ? ctx.defenses : undefined;
        const touche = martyr?.pretre ?? target;
        const tb = o.ignoreTB === false ? bonus(effectiveChar(touche, 'endurance', cat)) + (martyr?.ajoutAuBE ?? 0) : 0;
        // `apFrom:'least'` → PA de la Localisation la moins protégée (En Flammes) ; `membreAttaquant` → le membre qui a
        // porté l'attaque (LRCC 23 l.245) ; la Localisation nommée, tirée (LDB 13 l.137-145) ou une jambe (DSLF 030 l.38) ; sinon celle de la touche (LDB 46 l.101).
        const de = lecteurDe(iOp, desDeclaresDe(o, target, ctx));
        const tiree = o.localisation ?? (o.localisationAuHasard ? hitLocationByShape(de('localisation'), touche.bodyShape, cat)
          : o.apFrom === 'jambe' ? JAMBES[de('jambe') - 1] : undefined);
        const locDesPA = tiree ?? (o.apFrom === undefined ? ctx.location ?? 'corps'
          : o.apFrom === 'least'
          ? LOCALISATIONS_DE_COUP.reduce((m, l) => (effectiveArmourAt(touche, l, cat) < effectiveArmourAt(touche, m, cat) ? l : m))
          : o.apFrom === 'membreAttaquant' ? membreDeLAttaque(ctx.attackKind, ctx.mainAdverse) : 'corps');
        const totalAP = effectiveArmourAt(touche, locDesPA, cat);
        const bypass = o.bypassArmour ? bypassedAP(touche, locDesPA, o.bypassArmour, totalAP, cat) : 0; // attribut de Domaine : perce le métal/non-magique
        // PA de la Localisation (si non ignorés) + PA situationnels du coup (`extraAP` : poupe/Bélier de collision…).
        const restants = o.ignoreAP === false ? Math.max(0, totalAP - bypass) : 0;
        const types = [...(o.typeDeDegats ? [o.typeDeDegats.id] : []), ...typesDuSort(ctx.sourceSpellId, undefined, cat)];
        const ap = Math.max(0, paContreLesTypes(touche, locDesPA, { bruts: totalAP, restants }, types, cat) + (o.extraAP ?? 0)); // HEPG 09 l.82-85
        const { degats, sansBlessure } = degatsReduits(touche, degatsAttenues(touche, locDesPA, types, raw, cat), infligeur, cat, true);
        // LDB 13 l.159 ; EDO 11 l.95
        const plancher = ctx.attackKind != null && isStructure(touche) ? 0 : o.min ?? 0;
        // CRB 042 l.53
        const brut = Math.min(o.jusquAZero ? touche.wounds.current : Infinity, sansBlessure ? 0 : blessuresInfligeesPar(ctx.caster, touche, Math.max(plancher, degats - tb - ap), cat, ctx.sourceSpellId));
        const subie = ctx.pertesDeFinDeRound ? target.perteDeFinDeRound ?? 0 : 0;
        const nues = Math.max(0, brut - subie);
        const n = blessuresApresAbsorption(nues, { absorption: defenses?.absorption, amorti: o.ignoreTB === false ? defenses?.amorti : 0 });
        if (ctx.pertesDeFinDeRound) target.perteDeFinDeRound = Math.max(subie, brut);
        // `ctx.woundsDealt` = PB RÉELLEMENT perdus (clampé par loseWounds) → un drain/Vol de vie qui SUIT
        // (`lifeSteal`) soigne « le même nombre » que la victime a effectivement perdu (Absorption EDO 11 l.222).
        const mitigation = o.ignoreTB === false || o.ignoreAP === false
          ? { pa: o.ignoreAP === false ? 'touches' as const : 'ignores' as const, be: o.ignoreTB === false ? 'deduit' as const : 'ignore' as const }
          : 'sans' as const;
        if (martyr) emettre(target, faitDeMartyr(target, martyr.pretre));
        const perdues = perdre(touche, { blessures: n, lieu: tiree ?? ctx.location ?? 'corps', auteur, mitigation, critiqueAZero: o.critiqueAZero, source: sourceDuLot(ctx), types: typesDeLaPerte(o, ctx, cat) }, sortie);
        ctx.blessuresRecues = martyr ? 0 : n;
        ctx.woundsDealt = martyr ? 0 : perdues;
        if (defenses?.amorti !== undefined && nues > 0) absorber(consommerLAmorti(target));
        break;
      }
      case 'heal': {
        const tire = Math.max(0, formuleDuCtx(o.amount, sujets, ctx) + slBonus(ctx, o.perSL));
        const dues = o.perdues ? blessuresDExposition(target, o.perdues) : tire;
        const n = soinMagiqueOperant(target, cat) ? Math.min(tire, dues) : 0; // AA 10 l.134
        const avant = target.wounds.current;
        // LDB 62 l.250 ; LDB 09 l.260
        soigner(target, n, ctx.sourceSpellId != null, undefined, o);
        if (o.perdues) releverBlessuresDExposition(target, o.perdues, dues - (target.wounds.current - avant)); // MSRC 04 l.213
        absorber(receiveMedicalAid(target)); // LDB 18 l.311
        absorber(releaseConditionLocks(target, ctx.sourceSpellId != null ? 'magic' : 'medicalAid', cat)); // LDB 18 l.53, l.308-311
        break;
      }
      case 'guerisonComplete':
        if (o.releve && target.dead && !minutesDuCorpsPerdu(target, ctx.now ?? 0)) {
          releverDesMorts(target, sortie, cat);
          poserUnPorteur(target, { effectId: o.releve }, ctx);
        }
        // LDB 51 l.212 ; EDOC 08 l.198
        if (target.wounds.current < target.wounds.max) applyHealWounds(target, target.wounds.max - target.wounds.current, sortie, { wake: false, source: sourceDuLot(ctx), limites: limitesDuSoin({}, ctx) }, cat);
        break;
      case 'healCaster': {
        const who = ctx.caster ?? target;
        const n = Math.max(0, formuleDuCtx(o.amount, sujets, ctx));
        soigner(who, n, true);
        absorber(receiveMedicalAid(who)); // LDB 18 l.311
        absorber(releaseConditionLocks(who, 'magic', cat)); // LDB 18 l.53, l.308-311
        break;
      }
      case 'gainAdvantage': {
        const n = Math.max(0, formuleDuCtx(o.amount, sujets, ctx));
        const avant = elanDe(target);
        if (ctx.onGainAdvantage) ctx.onGainAdvantage(target, n);
        else gagnerLElan(target, n, 'contenu', cat);
        const gagne = elanDe(target) - avant;
        if (gagne > 0) emettre(target, faitDElan(target, gagne, elanDe(target), cat));
        if (o.tantQuAuPoste && gagne > 0) target.elanDePoste = (target.elanDePoste ?? 0) + gagne;
        break;
      }
      case 'gainFocus': {
        const n = Math.max(0, formuleDuCtx(o.amount, sujets, ctx));
        if (!crediterLaReserve(target, n, ctx.sourceSpellId, cat)) break;
        appliquer({ ...o, amount: n });
        break;
      }
      case 'topUpAdvantage': {
        // MDG 16 l.11
        const want = typeof o.amount === 'string' ? 0 : Math.max(0, formuleDuCtx(o.amount, sujets, ctx));
        const avant = elanDe(target);
        completerLElan(target, want, cat);
        const gagne = elanDe(target) - avant;
        if (gagne > 0) emettre(target, faitDElan(target, gagne, elanDe(target), cat, true));
        // Clause AA Redoutable (MDG 16 l.13) : l'op S'EXÉCUTE ⇒ le garde-fou de la donnée (empetre/
        // inconscient/surpris, dans le nœud `if` englobant) est déjà franchi — l'Indice PLEIN part EN
        // PLUS pour la réserve adverse, indépendamment de si l'élan de `target` avait déjà atteint `want`.
        // Garde HÉRITÉE par le feed de groupe : arbitrage user 2026-07-16 (#536).
        if (o.feedOpposingPool) lines.push(...(ctx.onOpposingAdvantage?.(want) ?? []));
        break;
      }
      case 'condition': {
        const id = o.id.id;
        if (!viseLeGroupe(o, target, cat)) break;
        if (o.vapeur && vapeursPercees(target, cat) === 'toutes') {
          lines.push(entreeSansObjet(target, { motif: 'vapeurPercee', etat: id }));
          break;
        }
        if (o.grapple && !peutEtreEmpoigne(target)) break; // #1595 c.6230022636
        // Une attaque sans Localisation touche au Corps, comme ses Dégâts (`wounds`). ADE II 04 l.366
        const lieu = ctx.location ?? (ctx.attackKind != null || ctx.sourceSpellId != null ? 'corps' : undefined);
        const type = entreeDe('etats', id, cat)?.typeDeDegats?.id;
        if (lieu && type && typeAttenueA(target, lieu, [type], cat)) {
          lines.push(entreeSansObjet(target, { motif: 'etatEcarte', etat: id, localisation: lieu, ...(target.bodyShape ? { forme: target.bodyShape } : {}) }));
          break;
        }
        if (o.perRound && aUneHorloge(o)) throw new Error(messageRecurrenceHorloge(id));
        // Gates d'État (Sommeil, LDB 47) : l'op ne s'applique que si la cible porte / ne porte pas
        // l'État — évalués à CHAQUE application. Sous `perRound`, l'application est le REJEU de fin
        // de Round : les gates partent AVEC l'op récurrente (ci-dessous) et sont évalués là.
        if (!o.perRound) {
          if (o.onlyIfCondition && !hasCondition(target, o.onlyIfCondition.id, cat)) break;
          if (o.unlessCondition && hasCondition(target, o.unlessCondition.id, cat)) break;
          if (o.uniqueParSource && porteUnPionDe(target, id, sourceDuCtx(ctx))) break;
        }
        const reserve = etatReserveALaMagie(target, id, cat);
        if (reserve && !subiDeMagie()) { lines.push(entreeSansObjet(target, { op: 'condition', etat: id, magieSeule: true })); break; }
        const epargne = exceptionDeLEtat(target, id, cat);
        const v = formuleDuCtx(o.value ?? 1, sujets, ctx) + slBonus(ctx, o.valuePerSL);
        if (v <= 0) break; // LDB 48 l.363
        if (!o.perRound && isVehicle(target) && entreeDe('etats', id, cat)?.surUneCoque) {
          absorber(ctx.onCoqueEnFlammes?.(target, v, ctx) ?? []);
          break;
        }
        if (o.carried) {
          // État PORTÉ (#1695, LDB 48 l.495, LDB 16 l.117) : UN effet porteur par op — deux lancers du même
          // sort font deux effets, donc deux pions (LDB 16 l.11). L'effet porteur dure ce que l'op déclare,
          // à défaut ce que le contexte déclare. L'op passive porte la valeur RÉSOLUE ; le pion, sa durée
          // et son retrait sont l'affaire de la réconciliation (`syncDerivedConditions`, fin d'`applyOps`)
          // — qui pousse AUSSI la ligne de journal et la notification de l'État.
          target.activeEffects = [...(target.activeEffects ?? []), {
            label: ctx.label ?? libelleDeRef('etats', { id }, undefined, cat), bonus: 0, duration: dureePortee(o, ctx, sujets),
            passive: [{ op: 'condition', id: o.id, value: v, ...(o.resolveWindow ? { resolveWindow: o.resolveWindow } : {}), ...(o.sansSuite ? { sansSuite: true as const } : {}) }],
          }];
          break;
        }
        // Force d'évasion (Empêtré « se libérer » — LDB 16 l.66) : résolue MAINTENANT contre le
        // référent (le lanceur pour un sort) et FIGÉE sur l'entrée d'État → le flux de récupération
        // l'opposera, même si le lanceur n'est plus en jeu.
        const escape = o.escapeStrength != null && typeof o.escapeStrength !== 'string' ? Math.max(0, formuleDuCtx(o.escapeStrength, sujets, ctx)) : undefined;
        const threshold = o.escapeThreshold != null ? Math.max(0, formuleDuCtx(o.escapeThreshold, sujets, ctx)) : undefined;
        const struggleDamage = o.struggleDamage != null ? Math.max(0, formuleDuCtx(o.struggleDamage, sujets, ctx)) : undefined;
        // Durée PORTÉE par l'op, résolue UNE fois ici : horloge (minutes/heures depuis `ctx.now`) ou
        // Rounds. Exclusives (cf. JSDoc du champ) — l'horloge prime, aucun dé n'est tiré pour l'autre.
        const sansDuree = o.durationRounds == null && !aUneHorloge(o) && !o.perRound && !o.finDeRencontre && !o.lockedUntil && !o.unlockBy && ctx.critiqueId == null;
        const heures = sansDuree ? entreeDe('etats', id, cat)?.heuresParDefaut : undefined; // CRB 042 l.135
        const clockMin = minutesDHorloge(heures != null ? { durationHours: heures } : o, sujets, ctx);
        const rounds = clockMin == null && o.durationRounds != null ? formuleDuCtx(o.durationRounds, sujets, ctx) : undefined;
        const poseDeLOp: PoseDEtat = {
          ...((reserve || blesseParMagie()) && { magique: true as const }), ...(epargne && subiDeMagie() && domaineDeLaSource(sourceDuCtx(ctx), cat) !== epargne.domaine.id && { blesse: true as const }), pionDistinct: o.pionDistinct, deverrouillerSeulement: o.deverrouillerSeulement, critiqueId: ctx.critiqueId, regenerable: ctx.regenerable,
          escapeStrength: escape, escapeThreshold: threshold, entangleOnFail: o.entangleOnFail, struggleDamage, difficulte: o.difficulte, emplacement: o.emplacement?.id,
          // LDB 62 l.258 ; CRB 086 l.238
          armeQuiEntrave: ctx.weapon && escape != null && ['qualite', 'objet'].includes(sourceDuCtx(ctx)?.kind ?? '') ? ctx.weapon.uid : undefined,
          causeDInconscience: ctx.origineDuCoup ?? (sourceDuCtx(ctx)?.kind === 'sort' ? 'sort' : undefined),
          lockedUntil: o.lockedUntil, unlockBy: o.unlockBy,
        };
        if (o.perRound) {
          // État récurrent = cas particulier de l'effet récurrent général (op `perRound`) : la
          // valeur est figée maintenant, l'op `condition` littérale est re-jouée chaque fin de Round,
          // gates compris. L'effet porteur dure ce que l'op déclare, sinon ce que le contexte déclare.
          const duree: Duration | undefined = rounds != null ? { scale: 'rounds', left: rounds } : undefined;
          poserUnPorteur(target, { opsPerRound: [{ op: 'condition', id: o.id, value: v, ...(o.onlyIfCondition ? { onlyIfCondition: o.onlyIfCondition } : {}), ...(o.unlessCondition ? { unlessCondition: o.unlessCondition } : {}), ...(escape != null ? { escapeStrength: escape } : {}), ...(threshold != null ? { escapeThreshold: threshold } : {}), ...(o.entangleOnFail ? { entangleOnFail: true } : {}), ...(struggleDamage != null ? { struggleDamage } : {}), ...(o.difficulte ? { difficulte: o.difficulte } : {}) }] }, ctx, duree);
          // L'annonce ne pose aucun État : son fait vaut 0, chaque pose de fin de Round dira le sien.
          emettre(target, { genre: 'etat', ...sur(target), id, valeur: 0, duree: { parRound: v } });
        } else if (clockMin != null) {
          // État à durée d'HORLOGE (Belladone/Fleur de lune : sommeil « 1d10+4/5 heures ») — échéance
          // résolue MAINTENANT depuis ctx.now, purgée par purgeClockEffects (patron castPenalty.minutes).
          absorber(poserLEtat(target, id, v, cat, { auteur, source: sourceDuLot(ctx), pose: poseDeLOp, duree: { depuis: ctx.now ?? 0, minutes: clockMin } }));
        } else if (rounds != null) {
          absorber(poserLEtat(target, id, v, cat, { auteur, source: sourceDuLot(ctx), pose: poseDeLOp, duree: { roundsLeft: rounds } }));
        } else {
          absorber(poserLEtat(target, id, v, cat, { auteur, source: sourceDuLot(ctx), pose: poseDeLOp, duree: o.finDeRencontre ? { finDeRencontre: true } : undefined }));
        }
        // Empoignade (LDB 14 l.159) : le flag `grapple` pose la relation symétrique entre l'attaquant
        // (`ctx.caster`) et la cible — UNE seule fois (les ré-applications perRound ne portent pas le flag).
        if (o.grapple && ctx.caster && ctx.caster.id !== target.id) empoigner(ctx.caster, target, ctx.attackKind);
        break;
      }
      case 'removeCondition': {
        if (o.grapple) { // LDB 14 l.161
          const autre = garanti(ctx.caster, o.op, 'autre partie de la prise');
          clearGrapple(target, autre);
          for (const x of [target, autre]) if (!x.grapplingWith?.length) absorber(retirerLEtat(x, garanti(o.id, o.op, 'État de la prise').id, 'tous', cat, sourceDuLot(ctx)));
          break;
        }
        if (o.desSymptomes) {
          const { desSymptomes } = o, lignes: Applique = [];
          retirerLesPions(target, (p) => estDesSymptomes(p, desSymptomes), lignes, cat);
          absorber(lignes);
          break;
        }
        const id = etatARetirer(target, o)!; // `opSansObjet` : un État retirable est porté
        // `all` : retire TOUT l'État (Potion de vitalité « tout État Exténué ») ; sinon `value` pions (défaut 1).
        const v = o.all ? 'tous' : formuleDuCtx(o.value ?? 1, sujets, ctx) + slBonus(ctx, o.valuePerSL);
        if (v !== 'tous' && v <= 0) break;
        const portes = pionsPortes(target, id);
        absorber(retirerLEtat(target, id, v, cat, sourceDuLot(ctx), o.verrouCompris ? 'verrouCompris' : 'natifs', ctx));
        const retires = portes - pionsPortes(target, id);
        if (o.devient && retires > 0) absorber(applyOps(target, [{ op: 'condition', id: o.devient, value: retires }], imbrique()));
        break;
      }
      case 'endPsych': {
        const finies = afflictionsFinies(target, o, ctx, cat); // `opSansObjet` : au moins une
        const actives = finies.filter((p) => isPsychAfflictionActive(p, cat));
        for (const p of finies) if (estCibleType(p.type, cat)) p.active = false;
        target.psychState = (target.psychState ?? []).filter((p) => estCibleType(p.type, cat) || !finies.includes(p));
        for (const p of actives) emettre(target, { genre: 'psychologie', ...sur(target), id: p.type, valeur: -1 });
        break;
      }
      case 'beginPsych': {
        // Pose/mise à jour d'un état psychologique porté (collection `psychState`, ≠ `conditions`).
        // UPSERT par identité pour un Trait CIBLÉ, par (`type` + `sourceId` + `cause`) sinon (`rangDeLaPose`). #1816
        if (!psychologieOfferte(o.type.id, cat)) break;
        const { mode } = psychResolution(o.type.id, cat);
        if (o.active === undefined && o.sourceId === undefined && (mode === 'terreur' || mode === 'etendu')) {
          if (ctx.auteurId && ctx.onFrayeur) lines.push(...ctx.onFrayeur(target, { kind: o.type.id, indice: o.indice != null ? Math.max(0, formuleDuCtx(o.indice, sujets, ctx)) : 0, source: o.source }, ctx.auteurId, ctx));
          break;
        }
        const list = [...(target.psychState ?? [])];
        const type = o.type.id;
        // LDB 21 l.25 ; TOS 27 l.40
        const sourceId = o.sourceId ?? (psychResolution(type, cat).mode === 'etendu' && ctx.auteurId ? ctx.auteurId : undefined);
        const cible = o.cible === undefined ? undefined : cibleDeRef(o.cible);
        const at = rangDeLaPose(list, { ...o, sourceId });
        const avant = at >= 0 && isPsychAfflictionActive(list[at], cat);
        const precedente: Partial<(typeof list)[number]> = at >= 0 ? list[at] : {};
        const { calmeDR: _calmeDR, surmontee: _surmontee, fromTest: _fromTest, ...gardee } = precedente;
        const active = o.active ?? (estCibleType(type, cat) ? true : undefined);
        const next = {
          ...gardee,
          type,
          ...(cible !== undefined ? { cible } : {}),
          ...(sourceId != null ? { sourceId } : {}),
          ...(o.cause != null ? { cause: o.cause.id } : {}),
          ...(o.indice != null ? { indice: Math.max(0, formuleDuCtx(o.indice, sujets, ctx)) } : {}),
          ...(o.calmeDR != null ? { calmeDR: Math.max(0, formuleDuCtx(o.calmeDR, sujets, ctx)) } : {}),
          ...(o.surmontee != null ? { surmontee: o.surmontee } : {}),
          ...(active != null ? { active } : {}),
          // LDB 21 l.39
          ...(o.lastTestRound != null ? { lastTestRound: o.lastTestRound } : cible !== undefined && precedente.active !== true && ctx.round != null ? { lastTestRound: ctx.round } : {}),
          ...(o.fromTest != null ? { fromTest: o.fromTest } : {}),
        };
        if (at >= 0) list[at] = next; else list.push(next);
        target.psychState = list;
        const apres = isPsychAfflictionActive(next, cat);
        if (avant !== apres) emettre(target, { genre: 'psychologie', ...sur(target), id: type, valeur: apres ? 1 : -1 });
        const entre = !avant && apres;
        // L'échéance que la pose déclare : l'effet porteur met fin, à son expiration, à l'entrée de même identité. LDB 09 l.204
        if (o.durationRounds != null || o.jusquALaFinDuProchainTour) {
          const fin: GameOp = { op: 'endPsych', type: o.type, ...(o.sourceId !== undefined && o.cause ? { sourceId: o.sourceId, cause: o.cause } : {}) };
          poserUnPorteur(target, { flowAtExpiry: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [fin] } } }, ctx, dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx)));
        }
        if (entre) annoncerLEtatPsychologique(target, type);
        break;
      }
      case 'grantPsychTrait': {
        // Trait PSYCHOLOGIQUE conféré (≠ état de combat) : posé dans `c.psychTraits` (la DONNÉE persistée),
        // noyau PARTAGÉ `grantPsychTrait` (`grantedTraits.ts`) — même chemin qu'`attachMutation` (permanent).
        // À durée d'horloge, l'`ActiveEffect` porteur EST la durée (patron `grantTrait`).
        if (estOpAChoix(o)) {
          const options = traitsPsyAuChoix(o, target.psychTraits, cat);
          if (options.length && !ctx.onChoixDOp?.(target, o, options, ctx)) lines.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx));
          break;
        }
        if (o.envers === 'personneChoisie') throw new Error(`grantPsychTrait « ${o.psychType?.id} » : \`envers\` non résolu — le noyau le résout en Cible d'individu avant applyOps (noyau/personneChoisie.ts).`);
        if (o.groupeAdverse) throw new Error('op `grantPsychTrait` : `groupeAdverse` non figé, seul un effet déclenché le lit à l’événement (`figerLEvenement`).');
        const { type: voulu, cible: groupe } = traitOctroye(o);
        const cible = o.envers === 'porteur' ? ciblePsy.individu(garanti(ctx.caster, o.op, 'porteur de l’effet').id) : groupe;
        if (o.remplacant && cible !== undefined && possedeLeTraitPsy(target, o.remplacant.id, cible)) break;
        const acquis = traitOuRemplacant(target, voulu, o.remplacant?.id, cible);
        if (!psychologieOfferte(acquis.type, cat)) break; // #1816
        if (o.envers === 'porteur' && target.psychTraits?.some(memeTraitPsy({ type: voulu, cible, src: source }))) break;
        const pose = remplacerParLeTraitPsy(target, acquis, cible, source);
        const duree = o.durationRounds != null || aUneHorloge(o) ? durationFromOp(o, ctx, sujets) : undefined;
        if (duree) {
          target.activeEffects = target.activeEffects ?? [];
          target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, grantedPsychTrait: pose });
        }
        const { remplacant: _remplacant, ...octroi } = sansDuree(o);
        appliquer({ ...octroi, psychType: { id: acquis.type } }, duree, undefined, enversDeLaCible(cible, ctx.nomDIndividu).envers);
        break;
      }
      case 'removePsychTrait': {
        // Convalescence « Les choses s'arrangent » (ADE II Annexe I) : retire UN Trait psy de `c.psychTraits`
        // (≠ `endPsych`, qui apaise une affliction de combat `psychState`). Sans `psychType` = le 1ᵉʳ porté.
        const rang = rangDuTraitARetirer(target, o);
        const removed = target.psychTraits![rang];
        // L'`ActiveEffect` porteur de CETTE instance tombe avec elle, et l'emporte (`removeActiveEffects`) :
        // son échéance retirerait sinon une instance accordée depuis.
        const porteur = (target.activeEffects ?? [])[dernierIndex(target.activeEffects ?? [], (e) => !!e.grantedPsychTrait && memeTraitPsy(removed)(e.grantedPsychTrait))];
        if (porteur) removeActiveEffects(target, (e) => e === porteur, sortie, cat);
        else target.psychTraits = target.psychTraits!.filter((_, i) => i !== rang);
        appliquer({ op: 'removePsychTrait', psychType: { id: removed.type } });
        break;
      }
      case 'charMod': {
        const dur: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromOp(o, ctx, sujets);
        const pertes: Applique = [];
        const { min, max, ...charge } = sansDuree(o);
        const effet: ActiveEffect = {
          label: nomDeSource(ctx), characteristic: o.characteristic, bonus: 0, duration: dur,
          ...(blessuresAuTotal ? { blessuresAuTotal } : {}),
          ...(ctx.sourceSpell ? { spell: ctx.sourceSpell } : {}),
          ...(ctx.sourceSpellId ? { sourceSpellId: ctx.sourceSpellId } : {}),
          ...(ctx.lancement ? { lancement: ctx.lancement } : {}),
          ...(source ? { source } : {}),
        };
        const mod = modEntreBornes(formuleDuCtx(o.mod, sujets, ctx), { min, max }, caracHorsDuPool(target, o.characteristic, effectPool(effet, cat), cat));
        applyActiveEffect(target, { ...effet, bonus: mod }, pertes, cat, o.sansCumul);
        appliquer({ ...charge, mod }, dur);
        absorber(pertes);
        break;
      }
      case 'ap': {
        // Signe PRÉSERVÉ : un `amount` négatif RETIRE des PA (VDM 05). Le plancher 0 est celui du TOTAL,
        // appliqué par `effectiveArmourAt` — jamais à la pose.
        // CRB 021 l.592 ; CRB 087 l.38
        const bouclier = typeof o.amount === 'object' && 'paDuBouclier' in o.amount ? bouclierQuiCompte(ref, undefined, 'melee', cat) : undefined;
        const n = bouclier?.pa ?? formuleDuCtx(o.amount, sujets, ctx);
        const { loc } = o;
        if (loc && bouclier?.localisations && !bouclier.localisations.includes(loc)) break;
        const lieux = o.surLArmure ? LOCALISATIONS_DE_COUP.filter((l) => armourPhysiqueAt(target, l, cat) > 0) : loc ? [loc] : bouclier?.localisations;
        if (lieux && !lieux.length) { lines.push(entreeSansObjet(target, { op: 'ap' })); break; }
        const dur = dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx));
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0, duration: dur, ...(lieux ? { apAt: tableTotale(lieux, () => n) } : { apAll: n }),
          ...(o.noDeviation ? { noDeviation: true } : {}), ...(o.attackType || o.matiere ? { apContre: { ...(o.attackType ? { type: o.attackType } : {}), ...(o.matiere ? { matiere: o.matiere } : {}) } } : {}),
          ...(o.nonCumules ? { apNonCumules: true } : {}),
        });
        const { loc: _loc, durationRounds: _rounds, jusquALaFinDuProchainTour: _tour, ...charge } = o;
        if (lieux) for (const lieu of lieux) appliquer({ ...charge, amount: n, loc: lieu }, dur);
        else appliquer({ ...charge, amount: n }, dur);
        break;
      }
      case 'corruption': {
        const amount = formuleDuCtx(o.amount, sujets, ctx) + slBonus(ctx, o.perSL);
        if (amount === 0) break;
        if (amount < 0) {
          // RETRAIT de Corruption (Innocence immaculée, LDB 42 — −1 de plus par +2 DR) :
          // décrément direct, jamais sous 0.
          const before = target.corruption ?? 0;
          target.corruption = Math.max(0, before + amount);
          emettre(target, { genre: 'corruption', ...sur(target), valeur: target.corruption - before, total: target.corruption });
        } else if (dUnSort(ctx) && !recoitLaCorruption(target, cat, true)) {
          break;
        } else if (ctx.onCorruption) {
          absorber(ctx.onCorruption(target, amount, {
            ...(o.align ? { align: o.align } : {}), ...(o.natureDeLaMutation ? { natureDeLaMutation: o.natureDeLaMutation } : {}), ...(source?.lancer ? { source } : {}),
          }));
        } else if (recoitLaCorruption(target, cat)) {
          // Sans contexte store (moteur pur, tests unitaires) : simple incrément — align ignoré.
          target.corruption = (target.corruption ?? 0) + amount;
          emettre(target, { genre: 'corruption', ...sur(target), valeur: amount, total: target.corruption });
        }
        break;
      }
      case 'sinMod': {
        // LDB 40 l.25, l.50 ; ACE Annexe I
        const before = target.sinPoints ?? 0;
        target.sinPoints = Math.max(0, before + o.amount);
        if (target.sinPoints > before && ctx.now !== undefined) target.dernierPeche = dayIndex(ctx.now);
        emettre(target, { genre: 'peche', ...sur(target), valeur: target.sinPoints - before, total: target.sinPoints });
        break;
      }
      case 'retirerLIvresse':
        retirerLIvresse(target, sortie, cat);
        break;
      case 'consacrerLeCorps':
        if (o.ame) target.ameBannie = true;
        else if (o.domaine) target.corpsConsacre = [...(target.corpsConsacre ?? []), o.domaine.id];
        else target.corpsPerdu = o.jours === undefined ? {} : { jusqua: garanti(ctx.now, 'consacrerLeCorps', 'heure de la partie') + o.jours * MINUTES_PER_DAY };
        appliquer(o);
        break;
      case 'corruptionExposure': {
        // VDM 05 l.269
        if (o.easeSteps != null) {
          target.activeEffects = target.activeEffects ?? [];
          const duree = durationFromCtx(ctx);
          target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, corruptionEase: o.easeSteps });
          appliquer({ op: 'corruptionExposure', easeSteps: o.easeSteps }, duree);
          break;
        }
        if (o.contenue) {
          poserUnPorteur(target, { corruptionContenue: { cibles: ctx.ciblesDuSort ?? [], difficulty: garanti(o.difficulty, 'corruptionExposure', 'contenue') } }, ctx, durationFromCtx(ctx));
          appliquer(o, durationFromCtx(ctx));
          break;
        }
        if (o.parade) {
          (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: durationFromCtx(ctx), corruptionParade: structuredClone(o.parade) });
          appliquer(o, durationFromCtx(ctx));
          break;
        }
        // LDB 19 l.29 ; VDM 05 l.269
        const niveau = garanti(o.level, 'corruptionExposure', 'niveau de l’Exposition');
        if (dUnSort(ctx) && !recoitLaCorruption(target, cat, true)) break;
        if (ctx.onCorruptionExposure) {
          lines.push(...ctx.onCorruptionExposure(target, { niveau, ...(o.surEchec === undefined ? {} : { surEchec: o.surEchec }), ...(o.mutation && { mutation: o.mutation.id }), entite: ctx.source, auteurId: ctx.auteurId, sort: ctx.sortDuContrecoup ?? ctx.sourceSpellId, ...(o.align ? { align: o.align } : {}), ...(ctx.label !== undefined && { origine: ctx.label }) }, garanti(o.nature, 'corruptionExposure', 'nature de l’Influence'), o.difficulty));
          break;
        }
        const level = easeExposure(niveau, corruptionEaseSteps(target, cat));
        if (level == null) {
          if (recoitLaCorruption(target, cat)) emettre(target, { genre: 'corruption', ...sur(target), valeur: 0, contre: 'protection' });
          break;
        }
        lines.push(entreeDeJalon({ flux: 'corruption', moment: 'ouverture', porteur: { id: target.id, nom: nomDe(target) }, test: 'exposition', niveau: level }));
        break;
      }
      case 'gainResource': {
        // `amount` négatif = RETRAIT (VDM 12 l.833). Seul le COMPTEUR porte un plancher (0) ; l'argument
        // de l'op n'en porte pas — le neutraliser rendrait un retrait indistinguable d'un no-op.
        const n = o.amount + slBonus(ctx, o.perSL);
        if ((o.jusquAuDebutDuProchainTour || o.finDeRencontre) && ctx.round === undefined) break;
        const accorde = n > 0 && (o.temporary || o.jusquAuDebutDuProchainTour || o.finDeRencontre) ? POINTS_ACCORDES[o.resource] : undefined;
        const fait = accorde ? ecrireLaReserve(target, o.resource, n, cat) : varierLaReserve(target, o.resource, n, cat);
        if (!fait) break;
        const duree: Duration | undefined = !accorde ? undefined : o.temporary ? durationFromCtx(ctx)
          : o.jusquAuDebutDuProchainTour ? jusquAuDebutDuProchainTourDe(target.id) : { scale: 'permanent' };
        if (accorde && duree) {
          target.activeEffects = target.activeEffects ?? [];
          target.activeEffects.push({
            label: nomDeSource(ctx), bonus: 0, duration: duree, [accorde]: n,
            ...(o.finDeRencontre ? { finDeRencontre: true } : {}),
          });
        }
        emettre(target, { ...fait, ...dureeDuFait(o.finDeRencontre ? undefined : duree) });
        break;
      }
      case 'castPenalty': {
        const { rounds: _rounds, minutes: _minutes, hours: _hours, days: _days, weeks: _weeks, ...charge } = o;
        const now = ctx.now ?? 0;
        const duree: Duration | undefined = o.rounds != null ? { scale: 'rounds', left: formuleDuCtx(o.rounds, sujets, ctx) }
          : o.minutes != null ? { scale: 'clock', until: now + formuleDuCtx(o.minutes, sujets, ctx) }
          : o.hours != null ? { scale: 'clock', until: now + formuleDuCtx(o.hours, sujets, ctx) * 60 }
          : o.days != null || o.weeks != null ? { scale: 'clock', until: now + (formuleDuCtx(o.days ?? 0, sujets, ctx) + formuleDuCtx(o.weeks ?? 0, sujets, ctx) * joursParSemaine(cat)) * MINUTES_PER_DAY }
          : o.pourLaProchaineAventure ? { scale: 'adventure' } : undefined;
        // LDB 46 l.160 ; VDM 11 l.467
        if (ctx.sourceSpellId || !duree) {
          poserUnPorteur(target, { label: nomDeSource(ctx, 'contrecoup'), passive: [charge] }, ctx, duree);
          appliquer(charge, duree ?? durationFromCtx(ctx));
          break;
        }
        const cp: NonNullable<Combatant['castPenalties']>[number] = {
          label: nomDeSource(ctx, 'contrecoup'),
          skill: o.skill?.id ?? ALL_MAGIC,
          ...(source ? { source } : {}),
          ...(o.mod != null ? { mod: o.mod } : {}),
          ...(o.blocked ? { blocked: true } : {}),
          ...(o.maxZeroDR ? { maxZeroDR: true } : {}),
          ...(o.dissipation ? { dissipation: true } : {}),
          ...(o.sort === 'dissipe' ? { sort: { id: garanti(ctx.sortDissipe, o.op, 'sort dissipé') } } : o.sort ? { sort: o.sort } : {}),
          ...(o.sorts ? { sorts: o.sorts } : {}),
          ...(o.doublesImparfaits ? { doublesImparfaits: o.doublesImparfaits } : {}),
          ...(o.doublesRates ? { doublesRates: o.doublesRates } : {}),
          ...(o.domaine ? { domaine: o.domaine.id } : {}),
          ...(o.pourLaProchaineAventure ? { aventure: true as const } : {}),
        };
        if (duree?.scale === 'rounds') cp.roundsLeft = duree.left;
        else if (duree?.scale === 'clock') cp.untilTime = duree.until;
        target.castPenalties = [...(target.castPenalties ?? []), cp];
        appliquer(charge, duree);
        break;
      }
      case 'objetPerdu': {
        if (o.objet !== undefined) {
          if (!target.items?.some((i) => i.uid === o.objet)) break;
          const pris = isolerDuLot(target, o.objet, ctx.idNeuf, cat);
          retirerLesUnites(target, { [pris.uid]: 1 }, sortie, sourceDuLot(ctx), cat);
          if (o.aLaTire) {
            const voleur = garanti(ctx.caster, o.op, 'auteur qui reçoit l’objet');
            recevoirLObjet(voleur, { ...pris, inside: undefined }, cat);
            emettre(voleur, faitDePossession(voleur, objetPossede(pris, cat), unitesDeLObjet(pris)));
          }
          break;
        }
        if (estOpAChoix(o)) {
          const options = objetsAPerdre(target, o, cat).map((i): ChoixDOp => ({ key: i.uid, label: dataLabel(i.label) }));
          if (o.aLaTire && !options.length) lines.push(entreeSansObjet(target, { op: o.op }));
          if (options.length && !ctx.onChoixDOp?.(target, o, options, ctx)) lines.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx));
          break;
        }
        if (o.tirage === 'vise') {
          const uids = o.cibleObjet ? objetsDissous(target, o.cibleObjet, cat) : (uidsEnJeu ?? []).filter((u) => !o.enEtat || target.items?.some((i) => i.uid === u && i.etat?.id === o.enEtat!.id));
          for (const uid of uids) {
            const fait = detruireLObjetVise(target, uid, cat);
            if (fait) emettre(target, fait);
          }
          if (o.cibleObjet) for (const objet of viderLesContenants(target, uids, !!ctx.onLacher && !!target.pos, cat)) ctx.onLacher?.(target, objet);
          break;
        }
        const perdus = objetsPerdus(target, o, () => lecteurDe(iOp, desDeclaresDe(o, target, ctx))('objet'), cat);
        if (perdus.length) retirerLesUnites(target, prisesEntieres(target, perdus), sortie, sourceDuLot(ctx), cat);
        else if (o.magiques) lines.push(entreeSansObjet(target, { op: 'objetPerdu' }));
        break;
      }
      case 'reparerUnObjet': {
        // Sans objet en jeu, l'op est celle de l'intermède (`jouerLesOpsDuMonde`).
        for (const objet of objetsEnJeu()) {
          const issue = reprendreLObjet(objet, o.qualite, cat);
          if (issue === 'reparee') emettre(target, faitDObjet(target, objetTenu(objet), 'reparee'));
          else if (issue && o.qualite) appliquer({ op: 'poserDesQualites', qualites: [o.qualite] }, undefined, objetTenu(objet));
        }
        recomputeLoadout(target, cat);
        break;
      }
      case 'prixFeint':
      case 'horsDuMonde': {
        if (o.op === 'horsDuMonde' && o.reprendre) {
          for (const it of (target.items ?? []).filter((i) => i.horsDuMonde?.sort === ctx.sourceSpellId)) {
            delete it.horsDuMonde;
            if (!it.inside) appliquer({ op: o.op, reprendre: true }, undefined, objetTenu(it));
          }
          reunirLesBourses(target);
          recomputeLoadout(target, cat);
          break;
        }
        const duree = durationFromOp(o, ctx, sujets);
        const jusquA = minuteDeFin(duree, ctx);
        const echeance = jusquA === undefined ? {} : { jusquA };
        for (const objet of objetsEnJeu()) {
          const dureeDuSort: Duration = jusquA === undefined ? duree : { scale: 'clock', until: jusquA };
          if (o.op === 'prixFeint') {
            const facteur = Math.max(0, formuleDuCtx(o.facteur, sujets, ctx));
            objet.prixFeint = { facteur, ...echeance, ...(o.reperage ? { reperage: o.reperage } : {}) };
            appliquer({ op: o.op, facteur }, dureeDuSort, objetTenu(objet));
          } else {
            const sort = garanti(ctx.sourceSpellId, o.op, 'sort qui range l’objet');
            for (const it of objetEtContenu(target, objet)) it.horsDuMonde = { sort, ...echeance, ...(o.fin ? { rendu: true } : {}), ...(o.reprise ? { parLeSort: true } : {}) };
            quitterLePort(target, objet);
            appliquer({ op: o.op }, dureeDuSort, objetTenu(objet));
          }
        }
        recomputeLoadout(target, cat);
        break;
      }
      case 'poserLEtatDeLObjet': {
        const duree = entreeDe('etatsDObjet', o.etat.id, cat)?.passager ? durationFromCtx(ctx) : undefined;
        const jusquA = duree && minuteDeFin(duree, ctx);
        const nombre = o.nombre === undefined ? Infinity : Math.round(formuleDuCtx(o.nombre, sujets, ctx));
        for (const objet of poserLEtatDeLObjet(target, uidsRetenus(o), { id: o.etat.id, ...(o.esprit ? { esprit: o.esprit.id } : {}), ...(jusquA === undefined ? {} : { jusquA }) }, nombre, ctx.idNeuf, cat)) {
          appliquer({ op: o.op, etat: o.etat }, jusquA === undefined ? undefined : { scale: 'clock', until: jusquA }, objetTenu(objet));
        }
        break;
      }
      case 'prendreEnMain': {
        if (o.de === 'sol') {
          const duree = durationFromCtx(ctx);
          poserUnPorteur(target, { passive: [o] }, ctx, duree);
          appliquer({ op: o.op, de: o.de, porteeM: formuleDuCtx(garanti(o.porteeM, o.op, 'porteeM'), sujets, ctx), encMax: formuleDuCtx(garanti(o.encMax, o.op, 'encMax'), sujets, ctx) }, duree);
          break;
        }
        const de = proprietaireDe(o);
        for (const uid of uidsRetenus(o)) {
          const pris = isolerDuLot(de, uid, ctx.idNeuf, cat);
          if (de !== target) retirerLesUnites(de, { [pris.uid]: unitesDeLObjet(pris) }, lines, sourceDuLot(ctx), cat);
          const objet = de === target ? pris : recevoirLObjet(target, { ...pris, equipped: false }, cat);
          objet.inside = undefined;
          const arme = objet.kind === 'melee' || objet.kind === 'distance';
          prendreEnMain(target, objet, arme ? mainLibrePour(target, objet, cat) ?? (casesDeMain(target, cat).main ? 'main' : undefined) : undefined, cat);
          recomputeLoadout(target, cat);
          appliquer({ op: o.op, ...(o.de ? { de: o.de } : {}) }, undefined, objetTenu(objet));
        }
        break;
      }
      case 'transformerLObjet': {
        const { en } = o;
        const quantite = o.quantite === undefined ? undefined : Math.max(1, Math.round(formuleDuCtx(o.quantite, sujets, ctx)));
        for (const uid of uidsRetenus(o)) {
          const arme = target.weapons.find((w) => w.uid === uid);
          const objet = arme ? objetSourceDeLArme(target, arme) : target.items?.find((i) => i.uid === uid);
          if ('memeObjet' in en) {
            if (!objet || quantite === undefined) continue;
            multiplierLeLot(target, uid, quantite, ctx.idNeuf, cat);
            appliquer({ op: o.op, en, quantite }, undefined, objetTenu(objet));
            continue;
          }
          if (!objet) {
            const fait = detruireLObjetVise(target, uid, cat);
            if (fait) emettre(target, fait);
            continue;
          }
          const change = isolerDuLot(target, objet.uid, ctx.idNeuf, cat);
          if ('matiere' in en) {
            const origine = champsDeLaMatiere(change);
            const enchantId = ctx.idNeuf('it');
            Object.assign(change, enVersionMetallique(change, ctx.resolveTrapping, cat), { enchants: [...(change.enchants ?? []), { id: enchantId, origine }] });
            const duree = durationFromCtx(ctx);
            target.activeEffects = [...(target.activeEffects ?? []), { label: nomDeSource(ctx), bonus: 0, duration: duree, enchantRef: { itemUid: change.uid, enchantId } }];
            recomputeLoadout(target, cat);
            mettreEnJeu([...(uidsEnJeu ?? []).filter((u) => u !== uid), change.uid]);
            appliquer({ op: o.op, en }, duree, objetTenu(change));
            continue;
          }
          const neuf = itemFromGive({ trappingId: 'objet' in en ? en.objet.id : en.matierePremiere.id, qty: quantite }, ctx.idNeuf, source, ctx.resolveTrapping, contexteDeNaissanceDObjet(target, cat), cat);
          neuf.uid = change.uid;
          if ('matierePremiere' in en) Object.assign(neuf, { enc: change.enc, valeurDeMarche: fromBrass(valeurDeLObjet(change, cat)) });
          retirerLesUnites(target, { [change.uid]: unitesDeLObjet(change) }, [], undefined, cat);
          if ('matierePremiere' in en && ctx.onLacher && target.pos) ctx.onLacher(target, neuf);
          else recevoirLObjet(target, neuf, cat);
          mettreEnJeu([...(uidsEnJeu ?? []).filter((u) => u !== uid), neuf.uid]);
          appliquer({ op: o.op, en, ...(quantite === undefined ? {} : { quantite }) }, undefined, objetTenu(change));
        }
        break;
      }
      case 'poserDesQualites': {
        if (uidsEnJeu && !uidsEnJeu.length) break;
        const enJeu = auMoinsUnObjetEnJeu(o.op);
        if (estOpAChoix(o)) {
          const options = qualitesAuChoix(o.auChoix, enJeu[0], cat).map((id) => ({ key: id, label: libelleDeRef('qualities', { id }, undefined, cat) }));
          if (options.length && !ctx.onChoixDOp?.(target, o, options, { ...ctx, objet: uidsEnJeu })) {
            lines.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], { ...ctx, objet: uidsEnJeu }));
          }
          break;
        }
        const sorte = munitionDesQualites(o, enJeu[0], ctx.resolveTrapping, cat);
        if (sorte && ctx.sansMunitions) break;
        const munitions = sorte && { ...itemFromGive({ trappingId: sorte }, ctx.idNeuf, source, ctx.resolveTrapping, undefined, cat), qty: Math.max(1, Math.round(formuleDuCtx(o.enMunitions!.nombre, sujets, ctx))), ...(enJeu[0].identified === false ? { identified: false as const } : {}) };
        const nommees = o.qualites ?? [];
        const tirees = o.cible ? ciblesTombees(tablesDuTirage(o), lecteurDe(iOp, desDeclaresDe(o, target, ctx)), cat).map((arg) => ({ ...nommees[0], arg })) : nommees;
        const jusquA = o.jours === undefined ? ctx.defaultUntilTime : garanti(ctx.now, o.op, 'heure de jeu') + formuleDuCtx(o.jours, sujets, ctx) * MINUTES_PER_DAY;
        for (const objet of munitions ? [munitions] : enJeu) {
          const posees = tirees.filter((q) => {
            const gravee = ctx.now !== undefined && entreeDe('qualities', q.id, cat)?.rune !== undefined;
            const instance: QualityInstance = Object.assign(qualityInstance(q), jusquA === undefined ? {} : { jusquA }, gravee ? { rune: { le: ctx.now, ...(o.defaut ? { defaut: o.defaut } : {}), ...ctx.gravure } } : {});
            if (qualiteSuperflue(objet, instance, cat)) return false;
            objet.qualities = avecLaQualite(objet.qualities, instance, cat);
            return true;
          });
          if (!posees.length) continue;
          if (munitions) {
            recevoirLObjet(target, munitions, cat);
            emettre(target, faitDePossession(target, objetPossede(munitions), unitesDeLObjet(munitions)));
          } else recomputeLoadout(target, cat);
          appliquer({ op: o.op, qualites: objet.identified === false ? [] : posees }, undefined, objetTenu(objet)); // ADE II 04 l.154
        }
        break;
      }
      case 'revelerLeDefaut': {
        const [objet] = auMoinsUnObjetEnJeu(o.op);
        lines.push(...revelerLeDefaut(target.items ?? [], objet, ctx.source?.id, o.issue, garanti(ctx.now, o.op, 'heure de jeu'), ctx.rolled, cat));
        break;
      }
      case 'taillerLObjet': {
        const pour = o.pour ?? effectiveSize(target.size);
        for (const objet of o.armures ? armuresARajuster(target, o) : auMoinsUnObjetEnJeu(o.op)) {
          if (objet.sizeFor === pour && !aRetirer(objet, o)) continue;
          objet.sizeFor = pour;
          objet.qualities = objet.qualities.filter((q) => !o.retire?.some((id) => id === q.id));
          recomputeLoadout(target, cat);
          appliquer({ ...o, pour }, undefined, objetTenu(objet));
        }
        break;
      }
      case 'confisquer': {
        const objets = o.tout ? objetsAuMonde(target).filter((i) => i.money === undefined && !refusDOter(i, cat)) : [objetLePlusPrecieux(target, cat)].filter((i) => i !== undefined);
        const retenus = o.magiquesParPenitence ? objets.filter((i) => i.artefact !== undefined || estUnObjetMagique(i, cat)).map((i) => ({ ...structuredClone(i), equipped: false, inside: undefined })) : [];
        const bourse = bourseBrass(target);
        if (bourse > 0) { setBourseBrass(target, 0, ctx.idNeuf, cat); emettre(target, faitDArgent(target, -bourse)); }
        retirerLesUnites(target, prisesEntieres(target, objets), sortie, sourceDuLot(ctx), cat);
        // LDB 40 l.81
        if (retenus.length) {
          applyActiveEffect(target, { label: nomDeSource(ctx), bonus: 0, duration: { scale: 'penitences', left: retenus.length }, objetsRetenus: retenus, ...(source ? { source } : {}) }, sortie, cat);
        }
        break;
      }
      // LDB 40 l.78-88
      case 'penitenceAchevee': {
        if (!effetsAPenitence(target).length) break;
        const rendus = effetsAPenitence(target).flatMap((e) => e.objetsRetenus?.splice(0, 1) ?? []);
        appliquer(o);
        const { journal } = acheverUnePenitence(target, cat);
        absorber(journal);
        for (const it of rendus) emettre(target, faitDePossession(target, objetPossede(recevoirLObjet(target, it, cat), cat), unitesDeLObjet(it)));
        break;
      }
      // LDB 40 l.88
      case 'augmentationsPerdues':
        for (const s of target.skills) if (s.id === o.skill.id) s.advances = 0;
        appliquer(o);
        break;
      case 'ecouler': {
        const objet = objetsAPrix(target, cat).find((i) => i.uid === o.objet);
        if (!objet) break;
        const prix = Math.floor((valeurDeLObjet(objet, cat) * formuleDuCtx(o.pourcent, sujets, ctx)) / 100);
        retirerLesUnites(target, { [objet.uid]: unitesDeLObjet(objet) }, sortie, sourceDuLot(ctx), cat);
        if (prix <= 0) break;
        setBourseBrass(target, bourseBrass(target) + prix, ctx.idNeuf, cat);
        emettre(target, faitDArgent(target, prix));
        break;
      }
      case 'dette': {
        const du = Math.round(formuleDuCtx(o.montant, sujets, ctx));
        if (du <= 0) break;
        const bourse = bourseBrass(target);
        const paye = Math.min(bourse, du);
        if (paye > 0) { setBourseBrass(target, bourse - paye, ctx.idNeuf, cat); emettre(target, faitDArgent(target, -paye)); }
        if (paye === du) break;
        target.activeEffects = [...(target.activeEffects ?? []), { label: nomDeSource(ctx), bonus: 0, duration: { scale: 'permanent' }, dette: du - paye }];
        appliquer({ op: 'dette', montant: du - paye });
        break;
      }
      case 'identiteDEmprunt': {
        const { statut, region } = o;
        if (!statut) throw new Error('identiteDEmprunt : le Statut de l’identité se choisit à la composition (`flowDeLActivite`).');
        const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
        target.activeEffects = [...(target.activeEffects ?? []), { label: nomDeSource(ctx), bonus: 0, duration: duree, identite: { statut, ...(region === undefined ? {} : { region }) } }];
        appliquer(o, duree);
        break;
      }
      case 'statusMod': {
        const amount = formuleDuCtx(o.amount, sujets, ctx) + slBonus(ctx, o.perSL);
        if (amount === 0 && !o.plancher) break;
        const duree: Duration = o.pourLaProchaineAventure && o.durationDays == null ? { scale: 'adventure' } : durationFromOp(o, ctx, sujets);
        const { perSL: _parDR, ...charge } = sansDuree(o);
        const { pourLaProchaineAventure: _aventure, ...passif } = { ...charge, amount };
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [structuredClone(passif)] });
        appliquer({ ...charge, amount }, duree);
        break;
      }
      case 'grantReverseToken': {
        if (o.deLaBenediction) throw new Error('grantReverseToken : la Bénédiction de l’établissement choisi se résout à la composition (`flowDeLActivite`).');
        if (o.aDesigner) throw new Error('grantReverseToken : la cible à désigner se résout à la composition (`flowDeLActivite`).');
        target.activeEffects = target.activeEffects ?? [];
        // CRB 038 l.179+181+185. Le Tour est celui de la victime, même pendant son propre Tour.
        const duree: Duration = o.jusquALaFinDuTourDuPorteur ? jusquALaFinDuTourDe(target.id)
          : o.durationRounds != null || aUneHorloge(o) || o.comptePour !== undefined ? durationFromOp(o, ctx, sujets) : { scale: 'adventure' };
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, reverseToken: {
          ...(o.movementOnly ? { movementOnly: true } : {}),
          skill: o.skill ? structuredClone(o.skill) : undefined, ...(o.characteristic ? { characteristic: o.characteristic } : {}),
          ...(o.contexte ? { contexte: o.contexte } : {}), ...(o.illimite ? { illimite: true } : {}), ...(o.sens ? { sens: o.sens } : {}), ...(o.comptePour !== undefined ? { comptePour: o.comptePour } : {}),
          ...(o.activite ? { activite: o.activite.id } : {}), ...(o.entreDeuxAventures ? { entreDeuxAventures: true } : {}),
          ...(o.sort ? { sort: o.sort.id } : {}), ...(o.competenceDeGain ? { competenceDeGain: true } : {}),
          ...(o.cessible ? { cessible: true } : {}), ...(o.coutEnChance !== undefined ? { coutEnChance: o.coutEnChance } : {}), ...(o.cible ? { cible: structuredClone(o.cible) } : {}),
        } });
        appliquer(sansDuree(o), duree.scale === 'adventure' ? undefined : duree);
        break;
      }
      // Sans `prochainTest`, passif lu par `issuesOffertes` ; avec lui, posé jusqu'au Test qui le prend (`prochainTestDOffice`). HEPG 47 l.175
      case 'reussiteDOffice': {
        if (!o.prochainTest) {
          const duree = durationFromCtx(ctx);
          poserUnPorteur(target, { passive: [o] }, ctx, duree);
          appliquer(o, duree);
          break;
        }
        const posee = { ...o, prochainTest: { ...o.prochainTest, dr: formuleDuCtx(o.prochainTest.dr, sujets, ctx) } };
        (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: { scale: 'permanent' }, passive: [structuredClone(posee)] });
        appliquer(posee);
        break;
      }
      case 'grantTrait': {
        if (!viseLeGroupe(o, target, cat)) break; // « les Mort-vivant/Démoniaque gagnent Instable » (Bannissement)
        if (estOpAChoix(o) && ctx.onChoixDOp?.(target, o, choixDuTrait(o.trait.id, target, cat), ctx)) break;
        const duree = o.pourLaProchaineAventure ? { scale: 'adventure' as const } : durationFromOp(o, ctx, sujets);
        for (const inst of traitsOctroyes(o, { lanceur: ref, porteur: target, cibles: ciblesTombees(tablesDuTirage(o), lecteurDe(iOp, desDeclaresDe(o, target, ctx)), cat), issue: ctx.issue, drDIncantation: ctx.drDIncantation, jetDeLAuteur: ctx.jetDeLAuteur, drDOption: ctx.drDOption, src: source }, cat)) {
          const accorde = grantTrait(target, inst, ctx.idNeuf, cat);
          target.activeEffects = target.activeEffects ?? [];
          target.activeEffects.push({
            label: nomDeSource(ctx), bonus: 0,
            duration: { ...duree },
            grantedTrait: structuredClone(accorde), ...(o.remplace ? { traitRemplace: true } : {}),
          });
          appliquer({ op: 'grantTrait', trait: { ...chargeDuTrait(inst), id: o.trait.id } }, duree);
        }
        break;
      }
      case 'indiceMod': {
        const duree = durationFromOp(o, ctx, sujets);
        const borne = { ...(o.max !== undefined ? { max: o.max } : {}), ...(o.min !== undefined ? { min: o.min } : {}) };
        const amount = formuleDuCtx(o.amount, sujets, ctx);
        surLesIndicesPropres(target, cat, () => {
          (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, indiceMod: { trait: o.trait.id, amount, ...borne } });
        });
        if (target.items?.length) recomputeLoadout(target, cat);
        appliquer({ op: 'indiceMod', trait: o.trait, amount, ...borne }, duree);
        break;
      }
      case 'removeTrait': {
        // Les instances que CETTE source a accordées (`traitsAccordesPar`), le natif et l'octroi d'un tiers
        // restant intacts (EDOC 12 l.217 ; LDB 226). Une instance à effet porteur part avec lui
        // (`removeActiveEffects`) ; un octroi permanent se retire seul.
        const accordes = surLesIndicesPropres(target, cat, () => {
          const siens = traitsAccordesPar(target, o.trait.id, source);
          const permanents = [...siens];
          const porteurs = (target.activeEffects ?? []).filter((e) => {
            const i = e.grantedTrait ? permanents.findIndex((g) => sameInstance(e.grantedTrait!, g)) : -1;
            if (i >= 0) permanents.splice(i, 1);
            return i >= 0;
          });
          for (const g of permanents) removeGrantedTrait(target, g, cat);
          removeActiveEffects(target, (e) => porteurs.includes(e), sortie, cat);
          return siens;
        });
        for (const g of accordes) emettre(target, { genre: 'effet', ...sur(target), op: { op: 'grantTrait', trait: { ...chargeDuTrait(g), id: o.trait.id } }, valeur: -1 });
        break;
      }
      case 'augmentWeapon': {
        if (estOpAChoix(o)) {
          const options = choixDeLaQualite(armeAEnchanter(target, o, ctx.source, cat)!, o, cat); // `opSansObjet` : une au moins
          if (!ctx.onChoixDOp?.(target, o, options, ctx)) lines.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx));
          break;
        }
        const dmg = o.damageBonus != null ? Math.max(0, formuleDuCtx(o.damageBonus, sujets, ctx)) : undefined;
        const degats = o.damage != null ? Math.max(0, formuleDuCtx(o.damage, sujets, ctx)) : undefined;
        const item = armeAEnchanter(target, o, ctx.source, cat)!; // `opSansObjet` : une arme tenue l'admet
        const severite = o.severiteDesCritiques != null ? formuleDuCtx(o.severiteDesCritiques, sujets, ctx) : undefined;
        const { damageBonus: _bonus, damage: _degats, arme: _arme, matiere: _matiere, severiteDesCritiques: _severite, jusquALaFinDuProchainTour: _tour, ...enchant } = sansDuree(o);
        const posee = { ...enchant, ...(degats != null ? { damage: degats } : {}), ...(dmg ? { damageBonus: dmg } : {}), ...(severite ? { severiteDesCritiques: severite } : {}) };
        const dosee = ajouterUneDose(item, effectRef(ctx), cat);
        if (dosee) {
          recomputeLoadout(target, cat);
          const pose = target.activeEffects?.find((e) => e.enchantRef?.enchantId === dosee.id);
          appliquer(posee, pose?.duration, objetTenu(item));
          break;
        }
        const enchantId = ctx.idNeuf('it');
        item.enchants = [
          ...(item.enchants ?? []),
          {
            id: enchantId,
            ...(o.addQualities?.length ? { addQualities: o.addQualities } : {}),
            ...(degats != null ? { damage: degats } : {}),
            ...(dmg ? { damageBonus: dmg } : {}),
            ...(severite ? { severiteDesCritiques: severite } : {}),
            ...(o.bypass != null ? { bypass: o.bypass } : {}),
            ...(o.onHitEffects?.length ? { onHitEffects: stampSource(o.onHitEffects, source) } : {}),
            ...(o.removeQualities?.length ? { removeQualities: o.removeQualities } : {}),
            ...(o.removeType != null ? { removeType: o.removeType } : {}),
            ...(o.empirerLesDefauts ? { empirerLesDefauts: true } : {}),
            ...(o.suppressEnchants ? { suppressEnchants: true } : {}),
            ...(o.fragile ? { fragile: true } : {}),
            ...(o.passive?.length ? { passive: o.passive } : {}),
          },
        ];
        const duree = dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx));
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          enchantRef: { itemUid: item.uid, enchantId },
        });
        recomputeLoadout(target, cat); // replie l'enchant dans l'arme active (visible + appliqué)
        appliquer(posee, duree, objetTenu(item));
        break;
      }
      case 'cureDisease': {
        const n = Math.max(0, (o.count ?? 1) + slBonus(ctx, o.countPerSL));
        lines.push(...cureDiseases(target, n, o.disease?.id, sourceDuLot(ctx), cat, o.saufMagiques));
        break;
      }
      case 'remedeDeMaladie':
        if (prendreLeRemede(target, o.disease.id, o.evite)) appliquer(o);
        break;
      case 'muerLaMaladie':
        absorber(muerLaMaladie(target, o.disease.id, o.into.id, cat));
        break;
      case 'reduceDiseaseDays': {
        // LDB 41 l.84 ; MSRC 04 l.186, l.241
        const declares = desDeclaresDe(o, target, ctx);
        const days = (declares.length ? lecteurDe(iOp, declares)('jours') : (o.days ?? 1)) + slBonus(ctx, o.daysPerSL);
        absorber(blessDiseaseDuration(target, maladieABenir(target, { disease: o.disease?.id, once: o.oncePerDisease })!, days, o.oncePerDisease));
        break;
      }
      case 'convalescenceAbregee': {
        absorber(abregerLaConvalescence(target, lesionAAbreger(target, o.lesions)!, o.jours));
        break;
      }
      case 'guerisonDuJour': {
        const { op: _op, ...gain } = o;
        const jour = dayIndex(garanti(ctx.now, 'guerisonDuJour', 'horloge du contexte'));
        target.guerisonDuJour = { ...(target.guerisonDuJour?.jour === jour ? target.guerisonDuJour : {}), jour, ...gain };
        appliquer(o);
        break;
      }
      case 'preventInfection': {
        absorber(panserLaPlaie(target)); // CRB 038 l.31
        target.woundDressed = true; // LDB 09 l.260
        appliquer(o);
        break;
      }
      case 'aideMedicale': {
        absorber(receiveMedicalAid(target));
        absorber(releaseConditionLocks(target, 'medicalAid', cat)); // LDB 18 l.308-311
        break;
      }
      case 'nourrir': {
        absorber(mangerUnePortion(target, !!o.enCas, cat));
        break;
      }
      case 'exposeDisease': {
        // SILENCIEUX : l'exposition se résout au bilan de fin de combat, ou hors combat par `ouvrirLesContagions`.
        if (malSansPrise()) break;
        target.diseaseExposure = exposerALaMaladie(target.diseaseExposure, o, ctx.caster && ctx.caster.id !== target.id ? { groupes: groupesDe(ctx.caster, cat), traits: (ctx.caster.traits ?? []).map((tr) => tr.id) } : undefined);
        break;
      }
      case 'contractDisease': {
        // LDB 20 l.27 ; EDOC 08 l.92, l.122
        const malade = o.parLAuteur ? ctx.caster : target;
        const maladie = o.disease?.id ?? target.diseases?.find((d) => d.phase !== 'sequelle')?.id;
        if (!malade || maladie === undefined) break;
        if (malade === target && malSansPrise()) { sortie.push(entreeSansObjet(target, { op: 'contractDisease', maladie, cause: 'immunise' })); break; }
        const deja = new Set(target.diseases);
        absorber(contractDiseaseOnce(malade, maladie, garanti(ctx.onTempsDeMaladie, maladie, 'ouvreur du temps de la maladie (`OpsCtx.onTempsDeMaladie`)'), o, cat));
        if (subiDeMagie() || ctx.source?.kind === 'sort' || ctx.source?.kind === 'priere') for (const d of target.diseases ?? []) if (d.id === maladie && !deja.has(d)) d.magique = true;
        break;
      }
      case 'kill': {
        if (isStructure(target)) { target.effondree = true; break; } // AA 10 l.127 ; VDM 09 l.301
        fateSaveOrDie(target, causeDuDecesDe(ctx.source), auteur, ctx.round != null, sortie, cat, o.survie);
        if (ctx.round != null && target.mortEnSuspens) break lotDOps;
        break;
      }
      case 'ranimer': {
        const blessures = Math.max(0, formuleDuCtx(o.blessures, sujets, ctx));
        releverDesMorts(target, sortie, cat);
        appliquer({ ...o, blessures });
        applyHealWounds(target, blessures, sortie, {}, cat);
        break;
      }
      case 'fracturer': {
        const fracture = fractureDeLOp(o, target, ctx);
        if (fracture.joursDus) echeanceTombee(fracture, lecteurDe(iOp, desDeclaresDe(o, target, ctx))('convalescence'));
        absorber(poserLesSequelles(target, [{ ...fracture, ...(ctx.origineDuCoup === 'critique' && estDeFeu(ctx.typesDesDegats ?? [], cat) ? { deFeu: true } : {}), ...duCritique }]));
        break;
      }
      case 'ouvrageEnCours': {
        const vise = ouvrageAAmeliorer(target, o, cat);
        if ('cause' in vise) break;
        target.ouvrages = target.ouvrages?.map((x) => (x.uid === vise.uid ? ouvrageAmeliore(x, o) : x));
        appliquer(o);
        break;
      }
      case 'abregerLaFracture':
        absorber(abregerLaFracture(target, lecteurDe(iOp, desDeclaresDe(o, target, ctx))('jours'), cat));
        break;
      case 'dissiper': ctx.onDissiper?.(target, o, sortie, ctx.caster); break;
      case 'remonterEnSurface': absorber(ctx.onRemontee?.(target) ?? []); break;
      case 'blessureCritique': ctx.onBlessureCritique?.(target, o, sortie, sortDeLIllusion(ctx)); break;
      case 'cureCriticalWound': {
        if (o.sequelle) { absorber(guerirLaSequelle(target, o.sequelle.id)); break; }
        const n = Math.max(0, (o.count ?? 1) + slBonus(ctx, o.countPerSL));
        const de = lecteurDe(iOp, desDeclaresDe(o, target, ctx));
        if (!o.regeneration) absorber(regagnerLesCaracteristiques(target, (regain, rang) => (regain.soinDeCritique ? de(`regain.${rang}`) : 0)));
        absorber(o.regeneration ? regenererLesCritiques(target, n, cat) : cureCriticalWounds(target, n, cat));
        break;
      }
      case 'poserLaSequelle':
        lines.push(...poserLesSequelles(target, [traumaById(o.trauma.id, ctx.location, cat)]));
        break;
      case 'amputer': {
        const loc = o.loc ?? ctx.location ?? 'corps';
        // Quantité perdue par les séquelles CUMULATIVES : dé de la ligne (« 1d10 dents ») + échelle de DR
        // (« un orteil par DR en dessous de 0 ») — le dé est une QUANTITÉ, jamais un Test.
        const units = Math.max(1, (o.unites != null ? formuleDuCtx(o.unites, sujets, ctx) : 1) + slBonus(ctx, o.unitesPerSL));
        // Une seule plaie au site du coup pour les deux jambes. CRB 038 l.171
        const membresPerdus = (o.deuxJambes ? LEG : [loc]).flatMap((membre) => permanentAmputations(o.sequels, membre, units, cat, ctx.critiqueId ? true : undefined)
          .map((t) => ({ ...t, ...(o.partieDeJambe && { partieDeJambe: o.partieDeJambe }), ...(o.partieDuBras && { partieDuBras: o.partieDuBras }) })));
        if (o.passagere) {
          absorber(poserDesSequellesPassageres(target, membresPerdus, durationFromOp({ durationDays: o.durationDays }, ctx, sujets), nomDeSource(ctx), source));
          if (target.items?.length) recomputeLoadout(target, cat);
          break;
        }
        // Une seule plaie par occurrence CRB, même pour deux membres. Hors CRB, par
        // membre, sans doubler une plaie déjà posée par l'escalade (LDB 18 l.180).
        const dejaPlaie = (target.traumas ?? []).some((t) => estPlaieAmputation(t, cat)
          && (ctx.critiqueId ? t.critiqueId === ctx.critiqueId : t.location === loc));
        const poses: SequelleNeuve[] = [
          ...(dejaPlaie ? [] : [plaieDAmputation(loc, cat)]),
          ...membresPerdus,
        ].map((t) => ({ ...t, ...duCritique }));
        // Cumuls (LDB 18 l.247/251/273/277/281) : agrégation + escalade au seuil, au MÊME point que la pose.
        lines.push(...poserLesSequelles(target, poses, ctx.critiqueId), ...consolidateAmputations(target, cat));
        for (const membre of o.deuxJambes ? LEG : [loc]) leverLesPertesLocalisees(target, membre, cat); // LDB 20 l.176
        break;
      }
      case 'grantTalent': {
        const dur: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : o.jusquALaFinDuTourDuPorteur ? jusquALaFinDuTourDe(target.id) : durationFromOp(o, ctx, sujets);
        // Octroi SANS échéance (VDM 02 l.238) : acquisition structurelle, `acquerirTalent` (engine/careerSlots.ts).
        const { enPlus: _enPlus, perSL, ...octroi } = o;
        const enPlus = o.enPlus === undefined && !perSL ? undefined : formuleDuCtx(o.enPlus ?? 0, sujets, ctx) + quantiteDuCtx(perSL, sujets, ctx);
        if (enPlus !== undefined && enPlus <= 0) break;
        const accordee = enPlus === undefined ? octroi : { ...octroi, enPlus };
        const cible = o.talent.spec === undefined ? undefined : ciblePsyLue(o.talent.spec, cat);
        if (dur.scale === 'permanent' && !enPlus) {
          const acquis = acquerirTalent(target, o.talent, cat);
          if (acquis) appliquer(sansDuree(accordee));
          else lines.push(entreeSansObjet(target, { op: 'grantTalent', talent: o.talent }));
          if (acquis && talentAltereLesArmes(o.talent.id, cat)) recomputeLoadout(target, cat);
          break;
        }
        const accorde = { talentId: o.talent.id, ...(o.talent.spec ? { spec: o.talent.spec } : {}), ...(enPlus ? { enPlus } : {}) };
        target.activeEffects = target.activeEffects ?? [];
        if (dur.scale === 'permanent' && !ctx.lancement && target.activeEffects.some((e) => e.duration.scale === 'permanent' && e.grantedTalent && refKey(e.grantedTalent.talentId, e.grantedTalent.spec) === refKey(accorde.talentId, accorde.spec) && (e.grantedTalent.enPlus ?? 0) >= (accorde.enPlus ?? 0))) {
          lines.push(entreeSansObjet(target, { op: 'grantTalent', talent: o.talent }));
          break;
        }
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: dur,
          grantedTalent: accorde,
        });
        if (talentAltereLesArmes(accorde.talentId, cat)) recomputeLoadout(target, cat);
        const envers = enversDeLaCible(cible, ctx.nomDIndividu).envers;
        const dite = cible !== undefined && individuDe(cible) !== undefined ? { ...accordee, talent: { id: o.talent.id } } : accordee;
        appliquer(sansDuree(dite), dur.scale === 'permanent' ? undefined : dur, undefined, envers);
        break;
      }
      case 'suppressTalents': {
        const duree: Duration = o.sansEcheance ? { scale: 'permanent' } : durationFromOp(o, ctx, sujets);
        if (o.talents === 'tous') { // LDB 51 l.49
          suspendSource(target, { category: 'talents' }, duree, nomDeSource(ctx));
          appliquer({ op: 'suppressTalents', talents: 'tous' }, duree);
          break;
        }
        const duSort = talentDuContrecoup(target, ctx, cat);
        const talents = o.talents ?? (duSort ? [{ id: duSort }] : []);
        if (!talents.length) break;
        for (const talent of talents) suspendSource(target, { category: 'talents', id: talent.id }, duree, nomDeSource(ctx));
        appliquer({ op: 'suppressTalents', talents }, duree);
        break;
      }
      case 'deityBan': {
        const dieu = ctx.divinite ?? priestCult(ref, cat);
        if (!dieu) {
          lines.push(entreeSansObjet(target, { op: 'deityBan' }));
          break;
        }
        const duree = durationFromOp(o, ctx, sujets);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, deityBan: dieu });
        appliquer(sansDuree(o), duree);
        break;
      }
      case 'gardeDesCommandements': {
        const dieu = ctx.divinite ?? priestCult(ref, cat);
        if (!dieu) {
          lines.push(entreeSansObjet(target, { op: 'gardeDesCommandements' }));
          break;
        }
        const duree = durationFromCtx(ctx);
        poserUnPorteur(target, { gardeDesCommandements: { dieu, flow: o.flow } }, ctx, duree);
        appliquer(o, duree, undefined, { id: dieu, nom: libelleDeRef('gods', { id: dieu }, undefined, cat) });
        break;
      }
      case 'prayerForAction': {
        const duree = durationFromOp(o, ctx, sujets);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, prayerForAction: true });
        appliquer(sansDuree(o), duree);
        break;
      }
      case 'frappeEnDernier': {
        if (!hasCondition(target, o.tantQue.id, cat)) break;
        target.activeEffects = [
          ...(target.activeEffects ?? []).filter((e) => !e.frappeEnDernier || e.tantQueEtat !== o.tantQue.id),
          { label: nomDeSource(ctx), bonus: 0, duration: { scale: 'permanent' }, tantQueEtat: o.tantQue.id, frappeEnDernier: { drAdverse: o.drAdverse } },
        ];
        appliquer(o);
        break;
      }
      case 'forbidFlee': {
        const duration = durationFromCtx(ctx);
        if (duration.scale === 'rounds' && duration.left <= 0) break;
        target.activeEffects ??= [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration, fleeForbidden: true });
        appliquer(o, duration);
        break;
      }
      case 'reduceToZero': {
        // LDB 40 l.79, l.84 ; LDB 18 l.15 ; AA 10 l.127
        if (isStructure(target)) target.effondree = true;
        loseWounds(target, target.wounds.current, auteur, sortie, null, cat, undefined, sourceDuLot(ctx));
        if (o.sol && ctx.onZone) absorber(ctx.onZone({ op: 'zone', shape: 'disc', radiusMeters: 1, sol: { terrain: o.sol, permanent: true } }, 1, target, ctx)); // Lustria 53 l.157
        break;
      }
      case 'banish': {
        if (!viseLeGroupe(o, target, cat)) break;
        // LDB 85 l.98, l.199
        constaterDeces(target, o.narration === 'unravel' ? { genre: 'dissolution' } : { genre: 'bannissement', ...(ctx.source ? { source: ctx.source } : {}) }, auteur, sortie, cat);
        break;
      }
      case 'jauge': {
        const { portees, entrees, sansObjet } = jouerLOpDeJauge(target, target.jauges, o, { now: ctx.now, lancer: () => lecteurDe(iOp, desDeclaresDe(o, target, ctx))('jauge'), valeurDe: (f) => formuleDuCtx(f, { ref: ctx.caster ?? target, cible: target }, ctx), source: sourceDuLot(ctx), cat });
        target.jauges = portees;
        lines.push(...(sansObjet ? [entreeSansObjet(target, sansObjet)] : entrees));
        break;
      }
      case 'removeShipPoste': {
        // MDG 13 l.765 ; la coque (`target`) porte les postes, l'équipage vient de `ctx.crew`.
        const candidats = postesDeLaFamille(target, o.familles, cat);
        if (candidats.length) {
          const lost = candidats[candidats.length > 1 ? lecteurDe(iOp, desDeclaresDe(o, target, ctx))('poste') - 1 : 0];
          retirerLePoste(target, lost, ctx.crew ?? [], cat);
          emettre(target, faitDObjet(target, objetTenu(lost.item), 'perdue'));
        }
        break;
      }
      case 'ignoreStatePenalties': {
        const duree = durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          // `count` (Les dames de L'Anguille, MDG 09 l.244 : « peut ignorer UN État ») → n'ignore que
          // les N pires États ; absent = TOUTES les pénalités d'État (Endurance de l'anachorète, LDB 42).
          ...(o.etats || o.pensees ? { passive: [o] } : o.count != null ? { ignoreStatesCount: o.count } : { ignoreStatePenalties: true, ...(o.toutEffet ? { sansEffetDEtat: true } : {}) }),
        });
        appliquer(o, duree);
        break;
      }
      case 'freeReroll': {
        const restantes = o.nombre === undefined ? undefined : formuleDuCtx(o.nombre, sujets, ctx);
        if (restantes !== undefined && restantes <= 0) break;
        const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        const gardees = target.activeEffects.filter((e) => e.freeReroll && e.source?.kind === source?.kind && e.source?.id === source?.id).length;
        const max = o.max === undefined ? undefined : formuleDuCtx(o.max, sujets, ctx);
        if (max !== undefined && gardees >= max) { lines.push(entreeSansObjet(target, { op: 'freeReroll' })); break; }
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          ...(o.tables ? { regimeDeRelance: { tables: o.tables } } : { freeReroll: true }),
          ...(o.competences ? { competencesDeRelance: [...o.competences] } : {}),
          ...(o.surEchecSeulement ? { relanceSurEchecSeulement: true } : {}),
          ...(o.psychologies ? { psychologiesDeRelance: [...o.psychologies] } : {}),
          ...(o.trompeuse ? { relanceTrompeuse: true } : {}),
          ...(o.attaque || o.cadence || o.cout || o.enVoyage || restantes !== undefined ? { regimeDeRelance: { attaque: o.attaque, cadence: o.cadence, cout: o.cout, enVoyage: o.enVoyage, restantes } } : {}),
          ...(o.contreLui ? { relanceContreLui: o.contreLui } : {}),
          ...(o.domaines ? { domainesDeRelance: [...o.domaines] } : {}),
          ...(o.aPorteeDeBras && target.pos ? { aPorteeDeBras: { ...target.pos } } : {}),
          ...(max !== undefined && source ? { source } : {}),
        });
        const { trompeuse: _trompeuse, max: _max, nombre: _nombre, ...montree } = o;
        appliquer({ ...montree, ...(restantes === undefined ? {} : { nombre: restantes }), ...(max === undefined ? {} : { max }) }, duree);
        break;
      }
      case 'critTwice': {
        const duree = durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          deuxJets: ['critique'],
          ...(o.auProchain ? { deuxJetsUneFois: true } : {}),
        });
        appliquer(o, duree);
        break;
      }
      case 'damageArmour': {
        if (o.loc === 'toutes') { for (const loc of armuresAUser(target, o, cat)) endommager(target, userLArmure(target, o, cat, undefined, loc)!); break; }
        if (o.bypass) { for (const fait of detruireLesPieces(target, ctx.location ?? 'corps', o.bypass, cat)) endommager(target, fait); break; }
        if (o.auHasard !== undefined) {
          const lire = lecteurDe(iOp, desDeclaresDe(o, target, ctx));
          const du = Math.min(paUnParUn(target, cat).length, formuleDuCtx(o.auHasard, sujets, ctx));
          for (let i = 0; i < du; i++) {
            const pas = paUnParUn(target, cat);
            const fait = damageArmour(target, garanti(pas[pas.length > 1 ? lire(`pa${i}`) - 1 : 0], o.op, 'PA tiré'), cat, true);
            if (fait) endommager(target, fait);
          }
          break;
        }
        if (!o.material && !o.objet) {
          const loc = o.atHitLocation ? ctx.location : o.loc;
          const fait = loc && damageArmour(target, loc, cat);
          if (fait) endommager(target, fait);
          else lines.push(entreeSansObjet(target, { op: 'damageArmour', loc: loc ?? null }));
          break;
        }
        const epargnee = o.objet && o.epargne && armureAUser(target, o, cat, source?.exemplaire)?.piece;
        if (epargnee && o.epargne && leverDeLExemplaire(epargnee, o.epargne)) emettre(target, { genre: 'effet', ...sur(target), op: { op: 'effetDurable', effet: o.epargne, objet: o.objet }, valeur: -1 });
        else endommager(target, userLArmure(target, o, cat, source?.exemplaire)!); // `opSansObjet` : une armure à user
        break;
      }
      case 'damageWornGear': {
        const { faits, uids } = endommagerLEquipementPorte(target, cat);
        for (const fait of faits) endommager(target, fait);
        mettreEnJeu(uids);
        break;
      }
      case 'echecDExposition': {
        if (o.retire) {
          sortie.push(...retirerUnEchecDExposition(target, o.volet, cat));
          break;
        }
        const declares = desDeclaresDe(o, target, ctx);
        const jet = declares.length ? lecteurDe(iOp, declares)('degats') : null;
        sortie.push(...applyExposureFailure(target, exposureFailureRank(target, o.volet), jet, o.volet, ctx.now ?? 0, cat, perdre, 0, ctx.martyrDe?.(target)).log);
        break;
      }
      case 'suppressPsych': {
        const duree = durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          suppressedPsych: suppressPsychTraits(target),
        });
        appliquer(o, duree);
        break;
      }
      case 'suffocate': {
        const duree = durationFromOp(o, ctx, sujets);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          suffocates: true,
        });
        appliquer(sansDuree(o), duree);
        break;
      }
      case 'deathWard': {
        const duree = durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, mortSuspendue: true }); // ISS 14 l.31
        appliquer(o, duree);
        break;
      }
      case 'disponibiliteAuTroc': {
        const duree = durationFromCtx(ctx);
        (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, disponibiliteAuTroc: { crans: o.crans } });
        appliquer(o, duree);
        break;
      }
      case 'reportDesBlessures': {
        const duree = durationFromCtx(ctx);
        (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, reportDesBlessures: {} });
        appliquer(o, duree);
        break;
      }
      case 'critiqueFatal': {
        const duree = durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, critiqueFatal: true, ...(ctx.sourceSpell ? { spell: ctx.sourceSpell } : {}) });
        appliquer(o, duree);
        break;
      }
      case 'soulever': {
        const deja = (target.activeEffects ?? []).find((e) => e.souleveDe !== undefined && duMemeLancement(e, ctx));
        const duree = deja?.duration ?? durationFromCtx(ctx);
        const leve = (m: number) => Math.min(m + o.metres, o.max ?? Infinity);
        const metres = leve(deja?.souleveDe ?? 0);
        const suspendu = o.attireA !== undefined && ctx.caster ? { parId: ctx.caster.id, metres: o.attireA }
          : deja?.suspendu && { ...deja.suspendu, metres: leve(deja.suspendu.metres) }; // VDM 04 l.316
        const tantQueEtat = o.tantQueEtat?.id ?? deja?.tantQueEtat;
        target.activeEffects = [...(target.activeEffects ?? []).filter((e) => e !== deja), {
          label: nomDeSource(ctx), bonus: 0, duration: duree, souleveDe: metres, ...traceDuLancement(ctx),
          ...(suspendu ? { suspendu } : {}), ...(tantQueEtat ? { tantQueEtat } : {}), flowAtExpiry: chuteDe(metres),
        }];
        appliquer(o, duree);
        break;
      }
      case 'noHunger': {
        const duree = durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          noHunger: true,
        });
        appliquer(o, duree);
        break;
      }
      case 'testMod': {
        if (o.groupesAdverses) throw new Error('op `testMod` : `groupesAdverses` non figé, seul un effet déclenché le lit à l’événement (`figerLEvenement`).');
        const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx));
        if (o.effet) removeActiveEffects(target, (e) => e.effectId === o.effet, lines, cat);
        // VDM 07 l.439
        if (o.usage === 'prochain') removeActiveEffects(target, (e) => !duMemeLancement(e, ctx) && e.source?.kind === source?.kind && e.source?.id === source?.id && !!e.passive?.some((p) => p.op === 'testMod' && p.usage === 'prochain'), lines, cat);
        const { jusquALaFinDuProchainTour: _tour, perSL: _parDR, ...portee } = sansDuree(o);
        const amount = formuleDuCtx(o.amount, sujets, ctx) + slBonus(ctx, o.perSL);
        const charge = { ...portee, amount, ...(o.quand ? { quand: figerLaCible(o.quand, ctx.victime) } : {}) };
        // Le bras de `duBras` : celui du coup, à défaut de sa main nommée. CRB 038 l.142
        const main = o.weaponHand ?? (o.duBras ? mainDuBras(ctx.location) : undefined);
        if (o.duBras && !main) break;
        if ((o.unite && o.unite !== 'dr') || (testModRestreint({ ...o, contexte: undefined }) && !(o.movementOnly && o.characteristic))) {
          const { effet, pourLaProchaineAventure: _aventure, ...passif } = charge;
          (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, ...(effet ? { effectId: effet } : {}), passive: [passif] });
          appliquer(charge, duree);
          break;
        }
        // `characteristic` présent = modificateur QUALIFIÉ (Mystracine « +10 aux Tests d'Endurance et de FM,
        // −10 Ag/I/Int », LDB 71 l.33) → `testModChar`, lu par `testValue` pour les seuls Tests de cette
        // Caractéristique ; absent = mod GLOBAL (lu par `effectGlobalTestMod`, qui EXCLUT les qualifiés).
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          ...(o.unite === 'dr' ? { testModDR: amount } : { testMod: amount }),
          ...(o.effet ? { effectId: o.effet } : {}),
          ...(o.characteristic ? { testModChar: o.characteristic } : {}),
          ...(main ? { testModHand: main } : {}),
          ...(o.movementOnly ? { testModMovementOnly: true } : {}),
          ...(o.contexte ? { testModContexte: o.contexte } : {}),
          ...(o.psych ? { testModPsych: o.psych } : {}),
          ...(o.groupes ? { testModGroupes: o.groupes } : {}),
          ...(o.menace ? { testModMenace: o.menace } : {}),
          ...(o.domains ? { testModDomains: o.domains } : {}),
          ...(o.saufContexte ? { testModSaufContexte: o.saufContexte } : {}),
          ...(o.siVise ? { testModSiVise: true as const } : {}),
          ...(o.skills ? { testModSkills: o.skills } : {}),
        });
        appliquer(charge, duree);
        break;
      }
      case 'attrMod': {
        // EXÉCUTABLE (Bonnet de fou « +4 Blessures », LDB 71 l.20) : effet actif `attrMods`, lu par le
        // calcul du max concerné (wounds → effectiveMaxWounds ; fortune → fortuneMax ;
        // resolve → resolveMax). Destin/Résilience exclus de l'union `attr` (#292, ci-dessus).
        const n = formuleDuCtx(o.mod, sujets, ctx);
        if (!n) break;
        const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
        const pertes = varierLAttribut(target, o.attr, n, duree, 'finDeRencontre' in o && o.finDeRencontre ? { finDeRencontre: true } : {});
        appliquer({ ...o, mod: n }, duree);
        absorber(pertes);
        break;
      }
      case 'diseaseTestMod': {
        const duree = durationFromCtx(ctx);
        // LDB 72 l.28 ; sommé par `diseaseTestModLines` (engine/disease).
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          diseaseTestMod: { amount: o.amount, ...(o.diseases?.length ? { diseases: o.diseases } : {}), ...(o.transmise ? { transmise: o.transmise } : {}) },
        });
        appliquer(o, duree);
        break;
      }
      case 'suppressSymptom': {
        // CRB 038 l.31 ; CRB 039 l.175+207 ; CRB 097 l.37
        if (infectionsDePlaie(target) && entreeDe('symptoms', o.symptom.id, cat)?.capabilities?.infectionDePlaie) {
          absorber(traiterUneInfectionDePlaie(target));
          break;
        }
        // LDB 72 l.28 ; lu par `symptomSuppressed`, levé à l'expiration de l'effet.
        const duree = o.durationRounds === undefined ? durationFromCtx(ctx) : dureePortee(o, ctx, sujets);
        suspendSymptom(target, o.symptom.id, duree, nomDeSource(ctx));
        if (o.retourParPalier && duree.scale === 'rounds') revenirParPalier(target, o.symptom.id, duree.left, nomDeSource(ctx));
        appliquer(sansDuree(o), duree);
        break;
      }
      case 'aggravateSymptom': {
        // EDOC 08 l.104-108
        if (aggravateDiseaseSymptom(target, o, sourceDuLot(ctx), sortie) === 'deja' && o.otherwise?.length) absorber(applyOps(target, o.otherwise, imbrique()));
        break;
      }
      case 'attenuateSymptom': {
        // LDB 20 l.159
        const duree = durationFromCtx(ctx);
        const issue = attenuateDiseaseSymptom(target, o.disease.id, o.symptom.id, duree, nomDeSource(ctx));
        const { otherwise: _echelonSuivant, ...attenuation } = o;
        if (issue === 'bouge') appliquer(attenuation, duree);
        else if (issue === 'deja' && o.otherwise?.length) absorber(applyOps(target, o.otherwise, imbrique()));
        break;
      }
      case 'grantSymptom': {
        if (o.disease) {
          absorber(grantDiseaseSymptom(target, { ...o, disease: o.disease }, sourceDuLot(ctx)));
          break;
        }
        if (malSansPrise()) break;
        // CRB 040 l.7 ; CRB 039 l.197
        const duree = dureePortee(o, ctx, sujets);
        const origine = sourceDuCtx(ctx);
        const memeOrigine = (e: ActiveEffect) => e.grantedSymptom?.symptomId === o.symptom.id && e.source?.kind === origine?.kind && e.source?.id === origine?.id;
        if ((target.activeEffects ?? []).some(memeOrigine)) break;
        target.activeEffects = [...(target.activeEffects ?? []), {
          label: nomDeSource(ctx), bonus: 0, duration: duree,
          grantedSymptom: { symptomId: o.symptom.id, ...(o.severity ? { severity: o.severity } : {}) },
        }];
        appliquer(sansDuree(o), duree);
        break;
      }
      case 'testDAgir': {
        const duree = durationFromOp(o, ctx, sujets);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          testDAgir: {
            tests: o.tests, ...(o.echec ? { echec: o.echec } : {}),
            ...(o.contre ? { contre: garanti(ctx.caster, o.op, 'auteur de la garde').id, ...(o.contre === 'lunLAutre' ? { reciproque: true as const } : {}) } : {}),
          },
        });
        appliquer(sansDuree(o), duree);
        break;
      }
      case 'noBreath': {
        const duree = durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          noBreath: true,
        });
        appliquer(o, duree);
        break;
      }
      case 'weatherWard': {
        const duree = durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          ...(o.volet ? { passive: [o] } : { weatherImmune: true }),
        });
        appliquer(o, duree);
        break;
      }
      case 'giveTrapping': {
        const n = Math.max(1, Math.floor(((o.count === undefined ? 1 : Math.round(formuleDuCtx(o.count, sujets, ctx))) + slBonus(ctx, o.perSL)) / (o.parTranche ?? 1)));
        const price = o.price && { gold: Math.round(formuleDuCtx(o.price.gold, sujets, ctx)), silver: Math.round(formuleDuCtx(o.price.silver, sujets, ctx)), brass: Math.round(formuleDuCtx(o.price.brass, sujets, ctx)) };
        const tombe = (champ: 'cible' | 'famille' | 'niveau' | 'sort' | ChampDuGrimoire): number => lecteurDe(iOp, desDeclaresDe(o, target, ctx))(champ);
        const spec = o.sortTire ? tirerLeSort(o.sortTire, tombe, cat) : o.cible ? cibleTiree(o.cible.id, tombe('cible'), cat) : o.objet?.spec;
        let unites = 0;
        for (let i = 0; i < (o.aLUnite ? 1 : n); i++) {
          const objet = ecrireLeGrimoire(itemFromGive(
            { ...o, trappingId: o.objet?.id, spec, price }, ctx.idNeuf, source, ctx.resolveTrapping, { ...contexteDeNaissanceDObjet(target, cat), trajet: ctx.trajet }, cat,
          ), tombe, cat);
          if (o.aLUnite) objet.qty = n;
          if (o.identified === false || ctx.nonIdentifie) objet.identified = false; // ADE II 04 l.41
          if (o.replique) objet.replique = true;
          if (o.provenance === 'nature') objet.sauvage = true;
          else if (o.provenance) objet.provenance = garanti(ctx.victime, o.op, 'celui de qui vient l’objet (`OpsCtx.victime`)').id; // EDOC 13 l.493
          const recu = recevoirLObjet(target, objet, cat).uid;
          if (o.jusquAuTerme) reprendreAuTerme(target, { op: 'objetPerdu', tirage: 'designe', objet: recu }, ctx);
          lot = [...lot, recu];
          mettreEnJeu(lot);
          unites += unitesDeLObjet(objet);
        }
        const nom = dataLabel(giveTrappingLabel(o, ctx.resolveTrapping, cat));
        emettre(target, faitDePossession(target, o.objet ? { trapping: o.objet.id, nom } : { custom: nom }, unites));
        break;
      }
      case 'money': {
        if (o.groupe) break;
        const n = Math.round(formuleDuCtx(o.montant.brass, sujets, ctx));
        if (n === 0) break;
        const avant = bourseBrass(target);
        const apres = setBourseBrass(target, avant + n, ctx.idNeuf, cat); // plancher 0 : on ne doit jamais d'argent
        const delta = apres - avant;
        if (delta === 0) break;
        emettre(target, faitDArgent(target, delta));
        if (o.jusquAuTerme) reprendreAuTerme(target, { op: 'money', montant: { brass: -delta } }, ctx);
        break;
      }
      case 'perRound': {
        poserUnPorteur(target, { opsPerRound: o.ops }, ctx);
        break;
      }
      case 'atExpiry': {
        if (o.effet) removeActiveEffects(target, (e) => e.effectId === o.effet, lines, cat);
        // CRB 071 l.541
        const relaye = reecrireFlow(o.flow, (n) => (n.kind === 'test' ? { ...n, test: contreLIncantation(n.test, ctx) } : n));
        // VDM 05 l.397
        const flow = ctx.location ? reecrireLesOps(relaye, (op) => {
          if (op.op !== 'damageArmour' || !op.atHitLocation) return op;
          return { op: op.op, loc: ctx.location };
        }) : relaye;
        poserUnPorteur(target, { flowAtExpiry: flow, ...(uidsEnJeu?.length === 1 ? { objetUid: uidsEnJeu[0] } : {}), ...(o.effet ? { effectId: o.effet } : {}), ...(o.surDissipation ? { surDissipation: true } : {}) }, ctx, dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx)));
        break;
      }
      case 'gesteOffert': {
        const { op: _op, sansEcheance, durationRounds: _rounds, effet, cumul, ...geste } = o;
        const duree = dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx));
        poserUnPorteur(target, { gesteOffert: { ...geste, ...(cumul ? { cumul: { cible: Math.max(1, formuleDuCtx(cumul.cible, sujets, ctx)), total: 0, atteint: cumul.atteint } } : {}), ...(viseLesCiblesDuSort(geste.flow) ? { cibles: ctx.ciblesDuSort ?? [] } : {}) }, ...(effet ? { effectId: effet } : {}) }, ctx, garanti(sansEcheance || duree.scale !== 'permanent' ? duree : undefined, 'gesteOffert', 'échéance de l’op ou durée de la source'));
        break;
      }
      case 'manoeuvreOfferte':
        poserUnPorteur(target, { manoeuvreOfferte: { manoeuvre: o.manoeuvre.id, flow: o.flow }, ...(source ? { source } : {}) }, ctx);
        break;
      case 'fermerLeGesteOffert': {
        const duree = durationFromCtx(ctx);
        const ref = effectRef(ctx);
        if (ref && duree.scale === 'clock') fermerLeGesteOffert(target, ref, duree.until);
        if (ref && ctx.issue) cumulerLeGesteOffert(target, ref, ctx.issue, cat);
        break;
      }
      case 'effetsDeclenches': {
        const modele = o.commeLEffet && target.activeEffects?.find((e) => e.effectId === o.commeLEffet);
        if (estOpAChoix(o) && ctx.onChoixDOp?.(target, o, capsAuChoix(), ctx)) break;
        // LDB 40 l.78, l.85
        if (o.effet && o.penitences === undefined) removeActiveEffects(target, (e) => e.effectId === o.effet, lines, cat);
        poserUnPorteur(target, {
          ...(modele ? { spell: modele.spell, sourceSpellId: modele.sourceSpellId } : {}),
          effects: auDRDIncantation(stampSource(o.effects, source ?? sourceDuCtx(ctx)), sujets, ctx),
          ...(o.effects.some((e) => e.trigger === 'onRoundEnd' && e.tousLes != null) ? { roundsDepuisLaPose: 0 } : {}),
          ...(ctx.casesDeZone && o.effects.some((e) => flowPorteUneOp(e.flow, (x) => x.op === 'feuDuDecor')) ? { casesDeZone: ctx.casesDeZone.map((x) => ({ ...x })) } : {}),
          ...(uidsEnJeu?.length === 1 ? { objetUid: uidsEnJeu[0] } : {}), ...(o.effet ? { effectId: o.effet } : {}),
          ...(o.degatsParRound ? { degatsParRound: o.degatsParRound } : {}),
        }, ctx, o.pourLaProchaineAventure ? { scale: 'adventure' } : o.sansEcheance ? { scale: 'permanent' }
          : o.jusquALaFinDuTourDuPorteur ? jusquALaFinDuProchainTourDe(target.id, false)
            : o.penitences !== undefined ? durationFromOp(o, ctx, sujets) : dureeDeclaree(o, ctx, sujets, modele ? { ...modele.duration } : durationFromCtx(ctx)));
        break;
      }
      case 'rollThreshold': {
        const de = lecteurDe(iOp, desDeclaresDe(o, target, ctx))('jet');
        const rolled = Math.floor(de / diviseurDuJetDeTrait(target, source, cat)); // TT 10 l.167
        for (const th of o.thresholds) {
          if (de >= valeurSansTirage(th.atLeast, target, cat)) absorber(applyOps(target, th.ops, imbrique({ rolled })));
        }
        break;
      }
      case 'rollTable': {
        const lire = (champ: string): number => deTombe(ctx, cleDeDe(iOp, champ));
        for (const { champ, rolled, rangee: r } of desDuTirage(o, ctx, lire, objetsEnJeu())) {
          if (!r) continue;
          if (o.table && o.memoriser) {
            const rangee = garanti(r.id, o.table.id, 'rangée de Destinée');
            target.destinee = { nature: 'table', rangee };
            lines.push(entreeDeDonnee({ category: 'effectTableRows', id: rangee }, { nature: 'destinee', nom: nomDe(target) }));
          }
          absorber(applyOps(target, r.ops, imbrique({ rolled, des: sousVueDesDes(ctx.des, cleDeDe(iOp, champ)), ...(o.table && o.sansMunitions ? { sansMunitions: true } : {}), ...(o.table && o.nonIdentifie ? { nonIdentifie: true } : {}) })));
        }
        break;
      }
      case 'rollMutation': {
        // EDOC 13 l.276 ; durée du ctx par défaut : l'ActiveEffect porteur la détache à l'expiration ;
        // permanente (`duration:'permanent'` ou ctx sans durée) : aucun porteur.
        const dur = o.duration === 'permanent' ? { scale: 'permanent' as const } : durationFromCtx(ctx);
        const lire = (champ: string): number => lecteurDe(iOp, desDeclaresDe(o, target, ctx))(champ);
        const table = garanti(tableDeMutationTiree(target, o.table?.id, lire, cat), o.op, 'table de la mutation');
        const tiree = garanti(tirerLaMutation(table, lire, cat), table, 'mutation tirée');
        const m = attacherLaMutation(target, { ...tiree, ...(o.horsCompte && { horsCompte: o.horsCompte }) }, ciblesTombees(tablesDeCiblesDe(tiree), lire, cat), sortie, cat,
          dur.scale === 'permanent' ? undefined : dureeDuFait(dur).duree);
        if (dur.scale !== 'permanent') {
          target.activeEffects = target.activeEffects ?? [];
          target.activeEffects.push({ label: nomDeSource(ctx, 'mutation'), bonus: 0, duration: dur, grantedMutation: m });
        }
        break;
      }
      case 'charDamage': {
        // Perte PERMANENTE de Caractéristique (Vers de carie, MSRC 16 l.94-103), jamais sous 0 au profil (`caracDeProfil`).
        absorber(perdreDeLaCaracteristique(target, { ...o, amount: Math.max(0, formuleDuCtx(o.amount, sujets, ctx)) }, sourceDuLot(ctx), cat));
        break;
      }
      case 'perdreUnAcquis': {
        if (estOpAChoix(o)) {
          const options = choixDesAcquis(acquisAPerdre(target, o, cat), cat);
          if (options.length) {
            if (!ctx.onChoixDOp?.(target, o, options, ctx)) lines.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx));
            break;
          }
          if (o.aDefaut) lines.push(...applyOps(target, [o.aDefaut], { ...ctx, des: sousVueDesDes(ctx.des, cleDeDe(iOp, 'defaut')) }));
          break;
        }
        const designe = acquisDesigne(o);
        const perdus = designe ? [designe] : acquisTires(target, o, ctx, (rang) => lecteurDe(iOp, desDeclaresDe(o, target, ctx))(`acquis${rang}`), cat);
        for (const acquis of perdus) {
          const augmentations = oterLAcquis(target, acquis, !!o.aNu);
          appliquer({ op: 'perdreUnAcquis', parmi: [acquis.sorte], ...(o.aNu ? { aNu: true } : {}), ...designation(acquis) });
          if (o.ouvreALAuteur && ctx.caster && ctx.caster !== target) recevoirLAcquis(ctx.caster, acquis, augmentations, nomDeSource(ctx), cat);
        }
        break;
      }
      case 'partagerLesTraitsPsy': {
        const duree = durationFromCtx(ctx);
        const portes = [target, ref].map((c) => ({ c, traits: effectivePsychTraits(c, cat) }));
        for (const [{ c, traits }, { traits: donnes }] of [portes, [portes[1], portes[0]]] as const) for (const { type, cible } of donnes) {
          const sorte = identiteDeCiblage(type, cible);
          if (traits.some((p) => identiteDeCiblage(p.type, p.cible) === sorte)) continue;
          c.activeEffects = [...(c.activeEffects ?? []), { label: nomDeSource(ctx), bonus: 0, duration: duree, grantedPsychTrait: grantPsychTrait(c, type, cible, source) }];
        }
        appliquer(o, duree);
        break;
      }
      case 'copierCaracteristique': {
        if (o.contre) {
          const cible = garanti(ctx.victime, o.op, 'cible du Sort (`OpsCtx.victime`)');
          absorber(applyOps(target, o.caracteristiques.map((characteristic): GameOp => ({
            op: 'testMod', characteristic, amount: effectiveChar(cible, characteristic, cat) - effectiveChar(target, characteristic, cat), quand: { kind: 'interlocuteur', cibleDuSort: true },
          })), imbrique({})));
          break;
        }
        for (const c of o.caracteristiques) target.characteristics[c] = ref.characteristics[c];
        appliquer(o);
        break;
      }
      case 'grantNaturalWeapon': {
        const duree = durationFromCtx(ctx);
        const n = Math.max(0, formuleDuCtx(o.damage, sujets, ctx));
        const accordees = (target.activeEffects ?? []).flatMap((e) => (e.naturalWeapon ? [e.naturalWeapon] : []));
        const weapon = armeNaturelleAccordee(o, n, { uid: uidDArme(`nat-sort-${norm(o.label)}`, accordees), source }); // #2907
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: ctx.label ?? o.label, bonus: 0,
          duration: duree,
          naturalWeapon: weapon,
        });
        recomputeLoadout(target, cat);
        appliquer({ ...o, damage: n }, duree);
        break;
      }
      case 'grantWeapon': {
        const uid = `conjure-${ctx.idNeuf('it')}`;
        const forme = 'chooseForm' in o && o.chooseForm ? garanti(ctx.formeChoisie ?? formeParDefaut(ref, [o], cat).formeChoisie, o.op, 'forme de l’arme invoquée') : null;
        // SET d'armes DÉDIÉ rendu actif (réutilise les loadouts) — le joueur peut rebasculer sur ses
        // armes ; à l'expiration, le set d'origine est restauré (engine/conjuredWeapons).
        // Effets « à la touche » (Épée ardente → En flammes) PORTÉS PAR L'OBJET invoqué (enchant) ;
        // equipConjuredWeapon recompose le loadout → repliés dans l'arme active. Pas d'enchantRef :
        // l'objet est retiré en bloc à l'expiration (dropExpiredGrantedWeapons).
        const tenir = (item: ItemInstance): [Duration, ObjetTenu] => {
          if (o.onHitEffects?.length) item.enchants = [{ id: ctx.idNeuf('it'), onHitEffects: stampSource(o.onHitEffects, source) }];
          const conjuredSet = equipConjuredWeapon(target, item, cat);
          const duree = durationFromCtx(ctx);
          (target.activeEffects ??= []).push({ label: ctx.label ?? o.label, bonus: 0, duration: duree, conjuredSet });
          return [duree, objetTenu(item)];
        };
        if (o.profilDeLaForme) appliquer(o, ...tenir(armeAuProfilDeLaForme(o, garanti(forme, o.op, "forme d'une arme invoquée"), uid, source, resoudreTrapping, cat)));
        else {
          const flat = Math.max(0, formuleDuCtx(o.damage, sujets, ctx) + (o.damagePlus ?? 0));
          // #2967
          const appliquee = o.range !== undefined ? { ...o, damage: flat, range: Math.max(0, formuleDuCtx(o.range, sujets, ctx)) } : { ...o, damage: flat };
          appliquer(appliquee, ...tenir(weaponItem(specDArmeInvoquee(resoudreTrapping, o, flat, appliquee.range, source, forme, uid, cat))));
        }
        break;
      }
      case 'castWard': {
        const duree = durationFromCtx(ctx);
        const radius = Math.max(0, formuleDuCtx(o.radius, sujets, ctx)) + quantiteDuCtx(o.perSL, sujets, ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          castWard: { radiusMeters: radius, mod: o.mod, ...(o.sorts ? { sorts: o.sorts } : {}) },
        });
        const { perSL: _parDR, ...charge } = o;
        appliquer({ ...charge, radius }, duree);
        break;
      }
      case 'phenomene': {
        const { op, durationRounds: _duree, pose, ...portee } = o;
        const duree = durationFromOp(o, ctx, sujets);
        const phenomene = pose ? { ...portee, pose: { ...pose, dr: pose.dr === undefined ? undefined : formuleDuCtx(pose.dr, sujets, ctx) } } : portee;
        target.activeEffects = (target.activeEffects ?? []).filter((e) => !(pose && e.phenomene?.pose?.id === pose.id && e.phenomene.auLieu === o.auLieu));
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, phenomene });
        appliquer({ op, ...phenomene }, duree);
        break;
      }
      case 'arrowWard': {
        const duree = durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          arrowWard: { radiusMeters: rayonDeGarde(ctx, 'arrowWard'), ...(o.saufGroupes ? { saufGroupes: [...o.saufGroupes] } : {}) },
        });
        appliquer(o, duree);
        break;
      }
      case 'domeWard': {
        const [ward] = traitsOctroyes(o, { lanceur: ref, porteur: target, cibles: [] }, cat);
        if (ward.value === undefined) throw new Error(`[domeWard] Trait « ${ward.id} » octroyé sans Indice (LDB 47 l.410)`);
        const duree = durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          domeWard: { radiusMeters: rayonDeGarde(ctx, 'domeWard'), ward },
        });
        appliquer({ ...o, trait: ward }, duree);
        break;
      }
      case 'attackWardFM': {
        const duree = durationFromCtx(ctx);
        poserUnPorteur(target, { passive: [o] }, ctx, duree);
        appliquer(o, duree);
        break;
      }
      case 'martyr': {
        if (!ctx.caster) {
          lines.push(entreeSansObjet(target, { op: 'martyr' }));
          break;
        }
        const duree = durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          martyrGuard: { pretre: ctx.caster.id, ajoutAuBE: o.ajoutAuBE },
        });
        appliquer({ ...o, ajoutAuBE: formuleDuCtx(o.ajoutAuBE, sujets, ctx) }, duree);
        break;
      }
      case 'fall': {
        const { hauteur, table } = hauteurDeChute(o, target, ctx);
        // Les dés de la chute (hauteur MDG 13 l.684, Dégâts `degatsDeChute`) passent par la porte quand
        // un applier les y a ouverts (`demandesDeDes` → étape à dé nu → `ctx.des`) : le dé POSÉ remplace
        // le tirage, sans consommer de rng. Sans canal (pilote headless), l'op tire aux mêmes points.
        const declares = desDeclaresDe(o, target, ctx);
        const de = lecteurDe(iOp, declares);
        // Hauteur ENTIÈRE (nid-de-pie) : aucun dé n'est DÉCLARÉ, la Formule donne le nombre telle quelle.
        const metres = declares.some((d) => d.champ === 'hauteur')
          ? de('hauteur')
          : nombreParDR('metres' in o.hauteur ? { ...o.hauteur, nombre: hauteur } : { nombre: hauteur }, sujets, ctx);
        if (ctx.onChute?.(target, metres)) break;
        const pertes: Applique = [];
        const martyr = ctx.martyrDe?.(target);
        const touche = martyr?.pretre ?? target;
        const suite = applyFall(touche, metres, declares.some((d) => d.champ === 'degats') ? de('degats') : 0, (blessures, mitigation) => {
          perdre(touche, { blessures, lieu: 'corps', auteur: null, mitigation }, pertes);
        }, cat, martyr?.ajoutAuBE);
        emettre(target, faitDeChute(target, metres, table));
        if (martyr) emettre(target, faitDeMartyr(target, martyr.pretre));
        absorber(pertes);
        if (martyr) break;
        if (suite?.ops) absorber(applyOps(target, suite.ops, imbrique({ source: SOURCE_DE_CHUTE })));
        if (suite?.test && !target.dead) garanti(ctx.onTestImpose, 'fall', 'porte du Test qu’impose la chute')(target, suite.test, SOURCE_DE_CHUTE);
        break;
      }
      case 'zone': {
        // Zone d'un sort (sans `durationRounds`) : posée par `placeSpellZone`, à la durée du sort (LDB 47 l.15).
        if (o.durationRounds === undefined || !ctx.onZone) break;
        lines.push(...ctx.onZone(o, formuleDuCtx(o.durationRounds, sujets, ctx), target, ctx));
        break;
      }
      case 'summon':
        if (ctx.onInvocation) lines.push(...ctx.onInvocation(o, target, ctx));
        break;
      case 'donnerUnOrdre':
        lines.push(...(ctx.onOrdre?.(o, target, ctx) ?? []));
        break;
      case 'oups':
        if (ctx.onOups && ctx.jetDeLAuteur) lines.push(...ctx.onOups(target, ctx.jetDeLAuteur.roll));
        break;
      case 'incantationImparfaite':
        if (ctx.onImparfaite) lines.push(...ctx.onImparfaite(o, target, ctx));
        break;
      case 'empriseDeLOccupant':
      case 'sortDeLOccupant':
        if (ctx.onOccupant) lines.push(...ctx.onOccupant(o, target, ctx));
        break;
      case 'scheduleRespawn': {
        if (!ctx.onReconstitution) break;
        const { delayDays, delayRounds, blessures, foyer } = o;
        const rounds = delayRounds === undefined ? undefined : formuleDuCtx(delayRounds, sujets, ctx);
        lines.push(...ctx.onReconstitution(o, {
          echeance: rounds !== undefined ? { rounds } : { jours: formuleDuCtx(garanti(delayDays, o.creature.id, 'délai de la reconstitution'), sujets, ctx) },
          nombre: Math.max(1, formuleDuCtx(o.count ?? 1, sujets, ctx)),
          ...(blessures ? { blessures: lecteurDe(iOp, desDeclaresDe(o, target, ctx))('blessures') } : {}),
        }, target, ctx));
        if (foyer && rounds && ctx.onZone) {
          const prendre: Flow = { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: foyer.etat }] } };
          lines.push(...ctx.onZone({ op: 'zone', shape: 'disc', radiusMeters: foyer.radiusMeters, onCross: prendre, perRound: prendre, ...(foyer.rendu ? { rendu: foyer.rendu } : {}) }, rounds, target, ctx));
        }
        break;
      }
      case 'push': {
        if (!ctx.onPoussee) break;
        if (estOpAChoix(o) && ctx.onChoixDOp?.(target, o, [...capsAuChoix(), { key: SUR_PLACE, label: t('incantation.direction.surPlace') }], ctx)) break;
        const direction = o.direction === 'auHasard' ? DIR8_ORDER[lecteurDe(iOp, desDeclaresDe(o, target, ctx))('direction') - 1] : o.direction; // VDM 11 l.273
        const poussee = ctx.onPoussee({ ...o, direction }, distanceDuCtx(o, sujets, ctx), target, ctx);
        if (poussee.parcourus > 0) appliquer({ op: 'push', meters: poussee.parcourus });
        // LDB 47 l.479 ; VDM 07 l.465 ; LDB 13 l.159
        if (o.impact && (poussee.heurte === 'obstacle' || (poussee.heurte === 'occupant' && o.impact.personnages))) {
          const degats = o.impact.degats === 'distance' ? poussee.parcourus : formuleDuCtx(o.impact.degats, sujets, ctx);
          absorber(applyOps(target, [{ op: 'wounds', amount: degats, ignoreTB: false, ignoreAP: false, min: 1 }], ctx));
        }
        break;
      }
      case 'lierLaBete':
      case 'naitreLeFamilier':
      case 'desapprendreLeTrait':
        lines.push(...(ctx.onBetePossedee?.(target, o, ctx) ?? []));
        break;
      case 'concevoir':
        target.activeEffects = [...(target.activeEffects ?? []), { label: nomDeSource(ctx), bonus: 0, duration: durationFromCtx(ctx), passive: [{ op: 'concevoir' }], ...(source ? { source } : {}), ...traceDuLancement(ctx) }];
        lines.push(...(ctx.onConception?.(target) ?? []));
        break;
      case 'poserLEtatDuLieu':
        lines.push(...(ctx.onEtatDuLieu?.(o, Math.max(0, formuleDuCtx(o.duree.n, sujets, ctx))) ?? []));
        break;
      case 'reveler': {
        const { quoi } = o;
        if (quoi === 'maladies' || quoi === 'objetsMagiques') {
          const portes = quoi === 'maladies' ? (target.diseases ?? []).map(({ id }) => ({ category: 'maladies', id }))
            : objetsMagiques(target, cat).flatMap(({ trappingId }) => (trappingId === undefined ? [] : [{ category: 'trappings', id: trappingId }]));
          for (const cible of portes) lines.push(entreeDeDonnee(cible, { nature: 'revele', nom: nomDe(target) }));
          break;
        }
        const lu = (n: NonNullable<typeof o.nombre>, perSL?: typeof o.perSL) => Math.max(0, nombreParDR({ nombre: n, perSL }, sujets, ctx));
        const deLaZone = (quoi === 'presences' || quoi === 'objets') && o.radiusMeters === undefined;
        const quantite = deLaZone ? rayonDeGarde(ctx, 'reveler') : lu(o.radiusMeters ?? o.nombre ?? 1, quoi === 'mort' ? undefined : o.perSL), nombre = o.nombre === undefined ? undefined : quoi === 'mort' ? lu(o.nombre, o.perSL) : o.radiusMeters === undefined ? quantite : lu(o.nombre);
        const duree = dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx)), { perSL: _parDR, ...permanente } = sansDuree(o);
        if ((quoi === 'presences' || quoi === 'objets' || quoi === 'passages') && duree.scale !== 'permanent') {
          target.activeEffects = [...(target.activeEffects ?? []), { label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [{ ...structuredClone(permanente), radiusMeters: quantite }], ...(source ? { source } : {}) }];
        }
        lines.push(...(ctx.onRevelation?.(target, { ...o, quoi, nombre }, quantite, ctx) ?? []));
        break;
      }
      case 'bruit':
        lines.push(...(ctx.onBruit?.(target) ?? []));
        break;
      case 'feuDuDecor':
        lines.push(...(ctx.onFeuDuDecor?.(o, target, ctx) ?? []));
        break;
      case 'agrandirLeDecor':
        lines.push(...(ctx.onDecorAgrandi?.(o, target) ?? []));
        break;
      case 'porteDuDecor':
        lines.push(...(ctx.onPorteDuDecor?.(o, target, nombreParDR({ nombre: o.nombre ?? 1, perSL: o.perSL }, sujets, ctx)) ?? []));
        break;
      case 'retirerDuJeu': {
        const prochaineIncantation = o.jusqua === 'prochaineIncantation';
        const duree: Duration = prochaineIncantation ? { scale: 'permanent' } : o.jusqua ? jusquALaFinDuTourDe(target.id) : durationFromOp(o, ctx, sujets);
        poserUnPorteur(target, {
          retireDuJeu: { ...(prochaineIncantation ? { prochaineIncantation } : {}), ...(o.siLanceurMort ? { siLanceurMort: o.siLanceurMort } : {}) },
          ...(o.retour ? { flowAtExpiry: o.retour } : {}),
        }, ctx, duree);
        lines.push(...(ctx.onRetraitDuJeu?.(target, ctx) ?? []));
        break;
      }
      case 'deplacerLaZone':
        lines.push(...(ctx.onZoneDeplacee?.(target, ctx, o.entendueAM) ?? []));
        break;
      case 'meteoImposee': {
        const minutes = minutesDHorloge({ durationMinutes: o.minutes, durationHours: o.heures, durationDays: o.jours }, sujets, ctx) ?? 0;
        const { minutes: _minutes, heures: _heures, jours: _jours, ...posee } = o;
        if (ctx.onMeteo?.(target, o, minutes, ctx)) appliquer({ ...posee, ...(minutes % 60 ? { minutes } : { heures: minutes / 60 }) }, { scale: 'clock', until: (ctx.now ?? 0) + minutes });
        break;
      }
      case 'aLAutreEnSelle':
        lines.push(...(ctx.onCavalier?.(o, target, ctx) ?? []));
        break;
      case 'teleport': {
        const metres = distanceDuCtx(o, sujets, ctx);
        if (ctx.onTeleportation?.(o, metres, target, ctx)) appliquer({ op: 'teleport', meters: metres });
        break;
      }
      case 'grantFreeAttack':
      case 'interruptFocus':
      case 'breakBlade':
      case 'avancerLaCoque':
      case 'conduire':
      case 'subirUnProbleme':
      case 'desarconner':
      case 'tenirEnSelle':
      case 'ralentirLaCharge':
      case 'quitterLaRencontre':
      case 'prendreLaSelle':
      case 'prendreLePiedDansLEtrier':
      case 'chain':
      case 'delayed':
      case 'shipCritical':
      case 'navireMod':
      case 'cargaison':
      case 'provisions':
      case 'equipage':
      case 'perilDeMer':
      case 'navireHostile':
      case 'infestation':
      case 'combatEnMer':
      case 'commission':
      case 'constructeurDEscale':
      case 'rationsDEscale':
      case 'marcheDuPort':
      case 'payerEnObjets':
      case 'apporterDuFret':
      case 'echangerDuRavitaillement':
      case 'detruireDesStructures':
      case 'ravitaillementEnPlus':
      case 'sinistreDesCoques':
      case 'annoncerLaRuine':
      case 'bloquerLePort':
      case 'renforcerLeGuet':
      case 'lotsIllicites':
      case 'jungleQuiAvance':
      case 'defricher':
      case 'tirageCommun':
      case 'rangeeDeTable':
      case 'delit':
      case 'delitSolde':
      case 'horsLaLoi':
      case 'emprisonner':
      case 'liberer':
      case 'mandat':
      case 'pister':
      case 'alliePerdu':
      case 'leverDesCompagnies':
      case 'etablirUnContact':
      case 'contactEvolue':
      case 'expertTrouve':
      case 'renseignerSurLaCible':
      case 'preterUnTalent':
      case 'accorderUneAmbition':
      case 'accomplirUneAmbition':
      case 'abandonnerLAmbition':
      case 'attaquesSubies':
      case 'perteDeBourse':
      case 'revenusDIntermede':
      case 'revenusInterdits':
      case 'depotsDIntermede':
      case 'activitesDIntermede':
      case 'planquePillee':
      case 'failliteBancaire':
      case 'coutDActivite':
      case 'activiteOfferte':
      case 'revenusObliges':
      case 'financementInterdit':
      case 'niveauProvisoire':
      case 'interetOffert':
      case 'modificateurDActivite':
      case 'depotsRestreints':
      case 'activitesDuGroupe':
      case 'meteoDuProchainJet':
      case 'etapes':
      case 'vivresGates':
      case 'activiteDeVoyageSupplementaire':
      case 'embuscadeDeRoute':
      case 'poursuiteDeRoute':
      case 'perilDuLieu':
      case 'perilDuBateau':
      case 'jourDeRetard':
      case 'montureEnFuite':
      case 'montureRetrouvee':
      case 'monturePerdue':
      case 'testDExposition':
      case 'noyade':
      case 'argentParEchelon':
      case 'faveurAcquise':
      case 'faveurAcquittee':
      case 'inversionDuJet':
      case 'devoirsDuPouvoirLeves':
      case 'financerUneExpedition':
      case 'retarderLOuvrage':
      case 'recommencerLOuvrage':
      case 'avancerLOuvrage':
      case 'commanderUnOuvrage':
      case 'rembourser':
      case 'interetMajore':
      case 'entrepriseSaisie':
      case 'faveurAuCreancier':
      case 'interetMultiplie':
      case 'niveauPerdu':
      case 'detteReduite':
      case 'entrepriseRachetee':
      case 'bienDeLEntreprise':
      case 'graceDuCulte':
      case 'competenceAuChoix':
      case 'creancierChange':
      case 'evenementDeLaSorte':
      case 'statutDeSource':
      case 'sourceInventee':
      case 'modDeGain':
      case 'suiteDEvenement':
      case 'suiteLevee':
      case 'faveurRabaissee':
      case 'marquer':
      case 'demarquer':
      case 'mettreAuTravail':
      case 'rivalite':
      case 'adherer':
      case 'quotaAcquitte':
      case 'incidentDeBete':
      case 'sequelleDeMonte':
      case 'modificateurDuMarche':
      case 'px':
      case 'entrerEnCarriere':
      case 'ouvrirLePassage':
        // Effets IMPURS (grille + initiative / reconstitution programmée / ouverture
        // d'une frappe / interruption de Focalisation / désarmement-bris de Piège-lame / poussée /
        // téléportation / rebond de Projectile / ops différées à échéance d'horloge) — résolus par la
        // couche state (combat/enchainement : applySummon / scheduleRespawn → file horloge ; les
        // hooks `freeAttack`/`focusInterrupt`/`piegeALame` appelés par `runCombatFlow` ; `applyCast` scanne
        // push/teleport/chain ; `delayed` → `scheduleDelayedOps` aux points d'application d'un EffectOp ;
        // les ops de navire → `noyau/navireOps.ts` ; l'op du marché d'un port → `noyau/portFlow.ts` ; le paiement en objets → `noyau/bourseFlow.ts` ; les ops d'intermède, de la bête, les PX et l'entrée en Carrière → `noyau/opsDuMonde.ts` ; les
        // attaques subies → l'effet de scène `ops`),
        // qui détient get/set et le combattant. `applyOps` (moteur pur) les laisse INERTES.
        break;
      case 'polymorph':
        // Métamorphose : développée en charMod différentiel + grantTrait (auto-restitués) — pure. + id de
        // la forme le temps de l'effet (morphRef, `liveMorphRef`), restitué à l'expiration.
        absorber(applyOps(target, polymorphOps(target, o, ctx.formeChoisie, cat), imbrique()));
        applyActiveEffect(target, { label: nomDeSource(ctx, 'metamorphose'), morphRef: formeDeLaMetamorphose(o, ctx.formeChoisie, cat).id, ...(o.entiere ? { formeEntiere: { competences: competencesDeLaForme(formeDeLaMetamorphose(o, ctx.formeChoisie, cat), cat) } } : {}), bonus: 0, duration: durationFromCtx(ctx) }, sortie, cat);
        appliquer({ ...o, creatures: [formeDeLaMetamorphose(o, ctx.formeChoisie, cat).id] }, durationFromCtx(ctx));
        break;
      case 'transform': {
        // Applique les deltas AUTHORÉS sous le LABEL `tag` (déterministe → retrait atomique) et une durée
        // PERMANENTE (forme durable ≠ buff de sort : on efface toute durée héritée du ctx). L'apparence
        // (morphRef) porte le MÊME tag pour être retirée avec le reste par `endTransform`.
        const inner: OpsCtx = imbrique({ label: o.tag, effectId: o.tag, defaultDurationRounds: undefined, defaultUntilTime: undefined });
        absorber(applyOps(target, o.ops, inner));
        if (o.creature) applyActiveEffect(target, { label: o.tag, effectId: o.tag, morphRef: o.creature.id, bonus: 0, duration: { scale: 'permanent' } }, sortie, cat);
        appliquer({ ...o, ops: [] });
        break;
      }
      case 'endTransform': {
        const portes: Applique = [];
        removeActiveEffects(target, (e) => e.effectId === o.tag, portes, cat);
        appliquer(o);
        absorber(portes);
        break;
      }
      case 'lifeSteal': {
        const who = ctx.caster ?? target;
        const dealt = Math.max(0, ctx.woundsDealt ?? 0);
        const healed = (o.round ?? 'floor') === 'ceil'
          ? Math.ceil((dealt * o.num) / o.den)
          : Math.floor((dealt * o.num) / o.den);
        // SOURCE UNIQUE `applyHealWounds` — même plafond de munition logée (LDB 62 l.250) que le reste ;
        // le fait ne sort que si le drain rend RÉELLEMENT des PB (post-plafond).
        const avant = who.wounds.current;
        if (healed > 0 && o.maximum) for (const [c, mod] of [[target, -healed], [who, healed]] as const) {
          const pertes = varierLAttribut(c, 'wounds', mod, { scale: 'permanent' });
          emettre(c, { genre: 'effet', ...sur(c), op: { op: 'attrMod', attr: 'wounds', mod }, valeur: 1 });
          absorber(pertes);
        }
        const rendues = healed - Math.max(0, who.wounds.current - avant);
        if (rendues > 0) soigner(who, rendues, ctx.sourceSpellId != null, true);
        break;
      }
      case 'sansDefense':
      case 'conditionWard':
      case 'assiseFerme':
      case 'localisationAbsente':
      case 'severiteSubie':
      case 'mitigateIncoming':
      case 'paliersDeCharge':
      case 'deuxJets':
      case 'offTerrainMod':
      case 'psychDevient':
      case 'gainMultiplie':
      case 'visionNocturne':
      case 'sbBonus':
      case 'grantCareerTalent':
      case 'fuiteSansRiposte':
      case 'retraitDiffere':
      case 'reserveFermee':
      case 'etatTenace':
      case 'reserveDeChance':
      case 'relanceImposee':
      case 'restriction':
      case 'tourImpose':
      case 'detourneDeLAuteur':
      case 'drDeFocalisationDouble':
      case 'relanceTenue':
      case 'fouleComptee':
      case 'avantageCompte':
      case 'jaugeSurete':
      case 'incomingAttackMod':
      case 'incomingTestMod': {
        const bornee = o.op === 'tourImpose' && o.geste !== 'errer' ? o : undefined;
        const duree: Duration = o.op === 'avantageCompte' && o.auProchainTour ? jusquALaFinDuTourDe(target.id) : o.op === 'detourneDeLAuteur' && o.sansEcheance ? { scale: 'permanent' } : dureeDeclaree(bornee ?? {}, ctx, sujets, durationFromCtx(ctx));
        const detour = o.op === 'detourneDeLAuteur' ? { ...o, permises: o.permises === undefined ? undefined : Math.max(0, formuleDuCtx(o.permises, sujets, ctx)) } : undefined;
        const pose = bornee ? sansDuree(bornee) : detour ?? (o as Exclude<typeof o, NonNullable<typeof bornee> | { op: 'detourneDeLAuteur' }>);
        const ordre = o.op === 'tourImpose' && o.geste === 'attaquer' && o.parmi === 'designee';
        target.activeEffects = (target.activeEffects ?? []).filter((e) => !ordre || e.cibleDesignee === undefined);
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [pose], ...(ordre ? { cibleDesignee: (o.op === 'tourImpose' && o.geste === 'attaquer' ? o.connu : undefined) ?? garanti(ctx.victime, o.op, 'cible désignée').id } : {}),
          ...(o.op === 'detourneDeLAuteur' ? { detournement: { de: o.connu ?? garanti(ctx.auteurId === target.id ? ctx.victime?.id : ctx.auteurId, o.op, 'auteur de l’op'), ...(o.manoeuvre ? { manoeuvre: o.manoeuvre.id } : {}), ...(detour?.permises === undefined ? {} : { permises: detour.permises }) }, ...(o.effet ? { effectId: o.effet } : {}), ...(o.finDeRencontre ? { finDeRencontre: true } : {}) } : {}) });
        if (o.op === 'psychDevient') changerLesAfflictions(target, [{ de: o.de.id, vers: o.vers.id }], cat);
        appliquer(pose, duree);
        break;
      }
      case 'competenceALaPlace': {
        const tantQueEtat = o.characteristic && o.tests[0].etat?.id; // LDB 48 l.353
        if (tantQueEtat && !hasCondition(target, tantQueEtat, cat)) break;
        const duree = tantQueEtat ? { scale: 'permanent' as const } : durationFromCtx(ctx);
        poserUnPorteur(target, { passive: [o], ...(tantQueEtat ? { tantQueEtat } : {}) }, ctx, duree);
        appliquer(o, duree);
        break;
      }
      case 'localisationVisee': {
        const passif = { ...o, cibleDuSort: garanti(ctx.victime, o.op, 'cible du Sort (`OpsCtx.victime`)').id };
        const duree = durationFromCtx(ctx);
        poserUnPorteur(target, { passive: [passif] }, ctx, duree);
        appliquer(passif, duree);
        break;
      }
      case 'issueDuTest':
      case 'testInterdit': {
        const duree = dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx));
        const passif = sansDuree(o);
        poserUnPorteur(target, { passive: [passif] }, ctx, duree);
        appliquer(passif, duree);
        break;
      }
      // LDB 47 l.61 ; LDB 48 l.68
      case 'allegeance': {
        if (!ctx.caster) break;
        const duree = durationFromCtx(ctx);
        appliquer(o, duree);
        target.activeEffects = [{
          label: nomDeSource(ctx), bonus: 0, duration: duree, effectId: 'allegeance',
          allegeance: { camp: campOf(ctx.caster), ...(o.conduite === 'lanceur' ? { conducteur: ctx.caster.id } : {}), ...(o.prudent ? { prudent: o.prudent } : {}), ...(o.portage ? { portage: maxEncumbrance(target, cat) } : {}) },
        }, ...(target.activeEffects ?? [])];
        if (o.portage) lines.push(...(ctx.onBetePossedee?.(target, o, ctx) ?? []));
        break;
      }
      // LDB 50 l.81 ; VDM 04 l.349
      case 'actionSupplementaire': {
        if (o.immediate && !o.avantDeMourir && ctx.round === undefined) break;
        const duree = o.round === undefined && !o.avantDeMourir ? jusquALaFinDuTourDe(target.id) : durationFromCtx(ctx);
        (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [o] });
        appliquer(o, duree);
        break;
      }
      // ADE II 04 l.503 ; RM 48 l.153
      case 'premierEvite': {
        const now = ctx.now ?? 0;
        const portee = durationFromCtx(ctx);
        const duree: Duration = o.periode === 'jour' && portee.scale === 'permanent' ? { scale: 'clock', until: (dayIndex(now) + 1) * MINUTES_PER_DAY } : portee;
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [o], ...(source ? { source } : {}) });
        appliquer(o, duree);
        break;
      }
      case 'vent':
      case 'inapercu':
      case 'percer':
      case 'porteeDeVoix':
      case 'porteeDuLien':
      case 'visionLointaine':
      case 'sensDeLaMagie':
      case 'regardDepuis':
      case 'revele':
      case 'immunitePsy':
      case 'peurInspiree':
      case 'traverserLesObstacles':
      case 'tempsSuspendu': {
        const duree = o.op === 'regardDepuis' && o.durationRounds !== undefined ? dureePortee(o, ctx, sujets) : durationFromCtx(ctx);
        const posee = o.op === 'regardDepuis' ? { ...o, durationRounds: undefined } : o.op === 'porteeDuLien' ? { ...o, metres: formuleDuCtx(o.metres, sujets, ctx) } : o;
        const portes = o.op === 'inapercu' && (o.cibleObjet || o.objet !== undefined) ? uidsRetenus(o).flatMap((uid) => target.items?.find((i) => i.uid === uid) ?? []) : [];
        if (o.op === 'inapercu' && (o.cibleObjet || portes.length)) {
          for (const objet of portes) {
            poserUnPorteur(target, { passive: [{ op: o.op, forme: o.forme, objet: objet.uid }] }, ctx, duree);
            appliquer({ op: o.op, forme: o.forme }, duree, objetTenu(objet));
          }
          break;
        }
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [structuredClone(posee)], ...(source ? { source } : {}),
          ...(ctx.drDIncantation !== undefined ? { drDIncantation: ctx.drDIncantation } : {}),
          ...(o.op === 'tempsSuspendu' && ctx.now !== undefined ? { suspenduJusqua: ctx.now } : {}),
        });
        appliquer(posee, duree);
        break;
      }
      case 'tantQue': {
        const duree = durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [structuredClone(o)], ...(source ? { source } : {}) }); // #2097
        appliquer(o, duree);
        break;
      }
      case 'aura': {
        const auChoix = octroiPsyAuChoix(o);
        if (auChoix) {
          const options = traitsPsyAuChoix(auChoix, undefined, cat);
          if (options.length && !ctx.onChoixDOp?.(target, o, options, ctx)) lines.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx));
          break;
        }
        const { op: _op, rangeMeters, ...reste } = o;
        const aura = { ...reste, ...(rangeMeters !== undefined ? { rangeMeters: formuleDuCtx(rangeMeters, sujets, ctx) } : {}) };
        const duree = durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, aura });
        appliquer({ op: 'aura', ...aura }, duree);
        break;
      }
      case 'skillMod': {
        const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
        const { plus: _plus, ...pose } = passifPose(o, target, cat);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          passive: [pose],
        });
        appliquer(pose, duree);
        break;
      }
      case 'deitySkillMod': {
        const associees = deitySkills(ctx.divinite ?? priestCult(target, cat), cat); // `opSansObjet` : au moins une
        const frappees = o.pick === 'all' ? associees : [associees[associees.length > 1 ? lecteurDe(iOp, desDeclaresDe(o, target, ctx))('competence') - 1 : 0]];
        const duree = durationFromOp(o, ctx, sujets);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0, duration: duree,
          ...(o.unite === 'dr'
            ? { drBonus: frappees.map((id) => ({ skill: { id }, bonus: o.mod })) }
            : { passive: frappees.map((id) => ({ op: 'skillMod' as const, skill: { id }, mod: o.mod })) }),
        });
        for (const id of frappees) appliquer(o.unite === 'dr' ? { op: 'skillDRBonus', skill: { id }, bonus: o.mod } : { op: 'skillMod', skill: { id }, mod: o.mod }, duree);
        break;
      }
      // +DR temporisé à une Compétence / une Caractéristique (chansons de marin, MDG 09 l.228/236) :
      // porté par `ActiveEffect.drBonus`, lu par `skillDRBonusLines`/`charDRBonusOf`.
      case 'skillDRBonus': {
        const duree: Duration = 'pourLaProchaineAventure' in o && o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromOp(o, ctx, sujets);
        const bonus = formuleDuCtx(o.bonus, sujets, ctx);
        target.activeEffects = target.activeEffects ?? [];
        // MDG 10 l.264
        if ('testType' in o && o.testType) target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [{ op: 'skillDRBonus', testType: o.testType, bonus }] });
        else target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0, duration: duree,
          drBonus: [{ skill: o.skill ? structuredClone(o.skill) : undefined, ...('domaine' in o && o.domaine ? { domaine: o.domaine.id } : {}), ...('chaosMagic' in o && o.chaosMagic ? { chaosMagic: true } : {}), ...('milieux' in o && o.milieux ? { milieux: [...o.milieux] } : {}), ...('contexte' in o && o.contexte ? { contexte: o.contexte } : {}), ...('surReussite' in o && o.surReussite ? { surReussite: true } : {}), bonus }],
        });
        appliquer({ ...sansDuree(o), bonus }, duree);
        break;
      }
      case 'charDRBonus': {
        const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromOp(o, ctx, sujets);
        const bonus = formuleDuCtx(o.bonus, sujets, ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0, duration: duree,
          drBonus: [{ characteristic: o.characteristic, bonus, ...(o.testBrut ? { testBrut: true } : {}), ...(o.surReussite ? { surReussite: true } : {}) }],
          ...(o.dansLAire && ctx.aire ? { aire: ctx.aire } : {}),
        });
        appliquer({ ...sansDuree(o), bonus }, duree);
        break;
      }
      // CRB 047 l.77
      case 'chanceInterdite': {
        const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, chanceInterdite: o.characteristic ?? 'toute' });
        appliquer(o, duree);
        break;
      }
      // CRB 047 l.41
      case 'rabaisDIntermede': {
        if (!effetActif(target, EFFET_DU_RABAIS_D_INTERMEDE)) {
          applyActiveEffect(target, {
            label: nomDeSource(ctx),
            effectId: EFFET_DU_RABAIS_D_INTERMEDE,
            bonus: 0,
            duration: { scale: 'permanent' },
          }, sortie, cat);
        }
        break;
      }
      // CRB 047 l.89
      case 'effetDurable': {
        if (o.objet) {
          const it = garanti(exemplaireSansEffet(target, o.objet.id, o.effet), o.objet.id, 'exemplaire'); // `opSansObjet`
          it.effetsDurables = [...(it.effetsDurables ?? []), o.effet];
          if (o.remetEnEtat && !itemCapability(it, 'irreparable')) remettreEnEtat(it, cat);
          appliquer({ op: 'effetDurable', effet: o.effet, objet: o.objet, ...(o.remetEnEtat ? { remetEnEtat: true } : {}) });
          break;
        }
        const duration: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : o.sansEcheance ? { scale: 'permanent' } : dureeDeclaree(o, ctx, sujets, durationFromCtx(ctx));
        const memeFin = (d: Duration): boolean => d.scale === duration.scale && (d.scale !== 'tours' || (duration.scale === 'tours' && d.par === duration.par));
        const pose = (target.activeEffects ?? []).filter((e) => estLEffet(e, o.effet, o.cible) && (!!o.cible || !e.cible) && e.surLeSort === o.surLeSort?.id && e.localisation === o.localisation && memeFin(e.duration));
        if (duration.scale === 'permanent' && pose.length && !o.surPlace) break;
        const remplaces: Applique = [];
        removeActiveEffects(target, (e) => pose.includes(e), remplaces, cat);
        const nommee = o.mutation && garanti(mutationById(o.mutation.id, cat), o.mutation.id, 'mutation');
        const mutation = nommee && attacherLaMutation(target, { ...nommee, ...(o.horsCompte && { horsCompte: o.horsCompte }) }, ciblesTombees(tablesDeCiblesDe(nommee), lecteurDe(iOp, desDeclaresDe(o, target, ctx)), cat), remplaces, cat,
          duration.scale === 'permanent' ? undefined : dureeDuFait(duration).duree);
        applyActiveEffect(target, {
          ...(mutation ? { grantedMutation: mutation } : {}),
          label: [libelleDeValeur(effetDurableSchema, o.effet), ...(o.cible ? [o.cible.nom] : [])].join(' : '), bonus: 0, duration, effectId: o.effet, ...(o.surLeSort ? { surLeSort: o.surLeSort.id } : {}), ...(o.localisation ? { localisation: o.localisation } : {}), ...(o.cible ? { cible: structuredClone(o.cible) } : {}), ...(o.passive ? { passive: o.passive.map((p) => passifPose(p, target, cat)) } : {}),
          ...(source ? { source } : {}), ...(o.finDeRencontre ? { finDeRencontre: true } : {}), ...(o.finDeScene ? { finDeScene: true } : {}), ...(o.surPlace && target.pos ? { surPlace: { ...target.pos } } : {}), ...(o.dansLAire && ctx.aire ? { aire: ctx.aire } : {}),
        }, remplaces, cat);
        absorber(remplaces);
        const { durationRounds: _rounds, durationMinutes: _minutes, durationHours: _heures, penitences: _penitences, sansEcheance: _sans, jusquALaFinDuProchainTour: _tour, finDeRencontre: _rencontre, ...posee } = o;
        appliquer(posee, duration.scale === 'permanent' ? undefined : duration);
        break;
      }
      // CRB 047 l.89 ; ZI 13 l.520
      case 'leverLEffetDurable': {
        if (o.sort && !o.unSeul) { dissipateSpell([target], o.sort.id, lanceurLeve(o.sort.id, ctx), sortie, cat); break; } // LDB 46 l.160
        const portes: Applique = [];
        const vise = effetVise(o, ctx, cat);
        const premier = o.sort && target.activeEffects?.find((e) => !e.enchantRef && vise(e)); // LRCC 23 l.361
        const leves = removeActiveEffects(target, o.sort ? (e) => e === premier : vise, portes, cat);
        for (const e of leves) sortie.push(o.effet
          ? entreeDeFait(target, { genre: 'effet', ...sur(target), op: { op: 'effetDurable', effet: o.effet, ...(o.surLeSort ? { surLeSort: o.surLeSort } : {}) }, valeur: -1 }, { libelle: dataLabel(e.label) })
          : finDEffet(target, e));
        const contrecoups = (target.castPenalties ?? []).filter(contrecoupVise(o, cat));
        if (contrecoups.length) {
          target.castPenalties = target.castPenalties!.filter((p) => !contrecoups.includes(p));
          for (const p of contrecoups) sortie.push(finDEffet(target, p));
        }
        retirerLesPions(target, pionVise(o, target, ctx, cat), portes, cat);
        absorber(portes);
        break;
      }
      // ZI 13 l.642
      case 'prolongerLEffet': {
        const deLui = vientDeLObjet(o.origine.id, cat);
        const durees = (target.activeEffects ?? []).flatMap((e) => (!e.enchantRef && deLui(e) && e.duration.scale === 'clock' ? [e.duration] : []));
        const heures = formuleDuCtx(o.heures, sujets, ctx);
        if (!durees.length) break;
        const fin = durees[0].until + heures * 60;
        for (const d of durees) d.until = fin;
        appliquer({ ...o, heures });
        break;
      }
      // MSRC 04 l.211
      case 'suspendreLObjet': {
        const duree = durationFromCtx(ctx);
        if (o.armure) {
          poserUnPorteur(target, { passive: [o] }, ctx, duree);
          appliquer(o, duree);
          break;
        }
        if (estOpAChoix(o)) {
          const options = sourcesASuspendre(target, cat);
          if (!ctx.onChoixDOp?.(target, o, options, ctx)) lines.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx)); // `opSansObjet` : une au moins
          break;
        }
        if (o.sort) {
          const sort = { category: 'spells', id: o.sort.id } as const;
          suspendreLesOctrois(target, sort, cat);
          suspendSource(target, sort, duree, nomDeSource(ctx), `suspension/${cleDeSource('spells', o.sort.id)}`);
          appliquer(o, duree);
          break;
        }
        for (const id of o.origine ? [o.origine.id] : new Set(objetsMagiques(target, cat).filter((it) => !o.qualites || o.qualites.some((q) => hasQuality(it, q, cat))).flatMap((it) => it.trappingId ?? []))) {
          suspendSource(target, { category: 'trappings', id }, duree, nomDeSource(ctx), `suspension/${id}`);
          appliquer({ op: 'suspendreLObjet', origine: { id: id as Id<'trapping'> } }, duree);
        }
        break;
      }
      // CRB 070 l.206 ; CRB 065 l.67
      case 'regainDeFortune': {
        const duree: Duration = { scale: o.jusqua === 'intermedeOuTrahison' ? 'adventure' : 'permanent' };
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, regainDeFortune: { plafond: o.plafond, jusqua: o.jusqua } });
        appliquer(o, duree);
        break;
      }
      // CRB 070 l.203
      case 'fortuneCorruptrice': {
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: { scale: 'permanent' }, fortuneCorruptrice: true });
        appliquer(o);
        break;
      }
      // CRB 070 l.208 ; EDOC 13 l.507
      case 'oublierLeSort': {
        const oublie = sortOublie(target, o, ctx, () => lecteurDe(iOp, desDeclaresDe(o, target, ctx))('sort'));
        const ecrits = ecritsOublies(target, o, ctx);
        if (ecrits.length) retirerLesUnites(target, prisesEntieres(target, ecrits), sortie, sourceDuLot(ctx), cat);
        if (oublie === undefined) break;
        const { durationDays: _jours, ...oubli } = o;
        const nomme = o.auHasard ? { op: 'oublierLeSort' as const, sort: { id: oublie as Id<'spell'> } } : oubli;
        if (o.durationDays !== undefined) {
          const duree = durationFromOp(o, ctx, sujets);
          target.activeEffects = [...(target.activeEffects ?? []), { label: nomDeSource(ctx), bonus: 0, duration: duree, sortOublie: oublie, ...(source ? { source } : {}), ...traceDuLancement(ctx) }];
          appliquer(nomme, duree);
          break;
        }
        oublierLeSort(target, oublie);
        appliquer(nomme);
        break;
      }
      // CRB 047 l.21
      case 'maladresseIgnoree': {
        const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, maladresseIgnoree: true });
        appliquer(o, duree);
        break;
      }
      // LSS 42 l.65
      case 'premierCoupAmorti': {
        const duree = durationFromOp(o, ctx, sujets);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, premierCoupAmorti: true });
        appliquer(sansDuree(o), duree);
        break;
      }
      // Lustria 86 l.82
      case 'competenceDeBase': {
        const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [o] });
        appliquer(o, duree);
        break;
      }
      // Lustria 86 l.82 ; EDOC 13 l.416
      case 'sortOuvert': {
        if (estOpAChoix(o)) {
          const options = sortsDeToutDomaine(ctx.sourceSpellId, cat).map((s) => ({ key: s.id, label: libelleDeRef('spells', { id: s.id }, undefined, cat) }));
          if (options.length && !ctx.onChoixDOp?.(target, o, options, ctx)) lines.push(...applyOps(target, [resoudreLeChoixDOp(o, options[0].key, cat)], ctx));
          break;
        }
        const spell = garanti(o.spell, 'sortOuvert', 'sort ouvert résolu avant la pose (`jouerLesSejours`)').id;
        const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, sortOuvert: { spell, ...(o.mod !== undefined ? { mod: o.mod } : {}), ...(o.dieu ? { dieu: o.dieu.id } : {}), ...(o.canal ? { canal: o.canal.id } : {}) } });
        appliquer(o, duree);
        break;
      }
      // Lustria 86 l.90
      case 'retraitParDetermination': {
        const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, retraitParDetermination: o.etat.id });
        appliquer(o, duree);
        break;
      }
      // ZI 13 l.408
      case 'piecesMaintenues': {
        const enc = maintenirLesPieces(target, o.enc, ctx.idNeuf, cat);
        if (enc) appliquer({ ...o, enc });
        break;
      }
      // ZI 13 l.906
      case 'sansVoix': {
        const duree = durationFromOp(o, ctx, sujets);
        applyActiveEffect(target, { label: nomDeSource(ctx), bonus: 0, duration: duree, sansVoix: true, ...(source ? { source } : {}), ...(o.finDeRencontre ? { finDeRencontre: true } : {}) }, sortie, cat);
        appliquer(sansDuree(o), duree);
        break;
      }
      // ZI 13 l.631, l.973
      case 'etatRetenu': {
        const duree = durationFromOp(o, ctx, sujets);
        (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, etatRetenu: o.etat.id, ...(source ? { source } : {}) });
        appliquer(sansDuree(o), duree);
        break;
      }
      // Lustria 88 l.68 ; LSS 36 l.15
      case 'vivresAssures': {
        const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromOp(o, ctx, sujets);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, ...(o.eauSeule ? { eauAssuree: true } : { vivresAssures: { ...(o.etapes && { etapes: o.etapes }) } }) });
        appliquer(sansDuree(o), duree);
        break;
      }
      // ADE3 17 l.33
      case 'penalitesDeStatutIgnorees': {
        const duree: Duration = o.pourLaProchaineAventure ? { scale: 'adventure' } : durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({ label: nomDeSource(ctx), bonus: 0, duration: duree, penalitesDeStatutIgnorees: true });
        appliquer(o, duree);
        break;
      }
      // Modificateur aux Tests INDIVIDUELS d'un Test d'équipage (« Naviguons tous ensemble », MDG 09 l.224).
      case 'crewTestMod': {
        const duree = durationFromCtx(ctx);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0, duration: duree,
          crewTestMod: o.mod,
        });
        appliquer(o, duree);
        break;
      }
      case 'light': {
        // Chemin SORT : pose un ActiveEffect.light TEMPORISÉ (durée du sort), lu par `combatantLights`
        // (vision) au MÊME point que la lumière d'un objet porté. (Côté OBJET le `passive` n'est jamais
        // exécuté par applyOps → l'op est naturellement inerte là-bas.)
        const radiusM = formuleDuCtx(o.radiusM, sujets, ctx);
        const lumière = { radiusM, ...(o.tone ? { tone: o.tone.id } : {}), ...(o.feu ? { feu: o.feu } : {}), ...(o.perceLesTenebres ? { perceLesTenebres: o.perceLesTenebres } : {}) };
        const duree = durationFromCtx(ctx);
        applyActiveEffect(target, { label: nomDeSource(ctx, 'lumiere'), bonus: 0, light: lumière, duration: duree }, sortie, cat);
        appliquer({ ...o, radiusM }, duree);
        break;
      }
      case 'altitude': {
        const pose = { op: o.op, m: o.m === undefined ? altitudeDe(garanti(ctx.caster, o.op, 'lanceur dont il prend la hauteur'), cat) : formuleDuCtx(o.m, sujets, ctx) }, duree = durationFromCtx(ctx);
        poserUnPorteur(target, { passive: [pose] }, ctx, duree);
        appliquer(pose, duree);
        break;
      }
      case 'moveScale': {
        const duree = o.jusquALaFinDuTourDuPorteur ? jusquALaFinDuTourDe(target.id) : durationFromOp(o, ctx, sujets);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          passive: [sansDuree(o)],
        });
        appliquer(sansDuree(o), duree);
        break;
      }
      case 'moveMod': {
        const duree = durationFromCtx(ctx);
        const brut = formuleDuCtx(o.mod, sujets, ctx) + slBonus(ctx, o.perSL);
        if (o.sansCumul) removeActiveEffects(target, (e) => e.source?.kind === source?.kind && e.source?.id === source?.id && !!e.passive?.some((p) => p.op === 'moveMod'), lines, cat);
        const mod = o.max === undefined ? brut : modEntreBornes(brut, { max: o.max }, effectiveMovement(target, cat));
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          passive: [{ op: 'moveMod', mod }],
        });
        const { perSL: _parDR, max: _plafond, sansCumul: _remplace, ...charge } = o;
        appliquer({ ...charge, mod }, duree);
        break;
      }
      case 'maxWeaponHands': {
        const main = mainDuBras(ctx.location);
        const duree = durationFromOp(o, ctx, sujets);
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: duree,
          passive: [sansDuree(o)],
          ...(main && o.membreInutilisable ? { membreInutilisable: { main, partie: o.membreInutilisable } } : {}),
        });
        if (main && o.membreInutilisable && target.loadouts?.length) recomputeLoadout(target, cat);
        appliquer(sansDuree(o), duree);
        break;
      }
      case 'detruireLObjet': {
        if (o.vise === 'armeVisee') {
          const arme = ctx.armeVisee;
          if (!arme || !armeADetruire(o, arme, cat)) break;
          const seuil = solideSaveThreshold(arme, cat); // LDB 60 l.30
          const issue = seuil === null ? 'brisee' : sauvegardeImperdable(seuil) ? 'imperdable'
            : seuilAtteint({ ...D10_AU_MOINS, indice: seuil }, lecteurDe(iOp, desDeclaresDe(o, target, ctx))('sauvegarde')) ? 'sauvee' : 'brisee';
          if (issue === 'brisee') detruireLArmeTenue(target, arme, cat);
          emettre(target, faitDObjet(target, objetTenu(arme), issue));
          break;
        }
        const objet = target.items?.find((i) => i.uid === ctx.objetUtilise);
        const poste = target.postes?.find((p) => p.item.uid === ctx.objetUtilise);
        const detruit = objet ?? poste?.item;
        if (!detruit) break;
        detruit.destroyed = true;
        if (poste) retirerLePoste(target, poste, ctx.crew ?? [], cat);
        else recomputeLoadout(target, cat);
        emettre(target, faitDObjet(target, objetTenu(detruit), 'brisee'));
        break;
      }
      case 'disarm': {
        // L'arme que vise le coup (`armeVisee`), sinon la main RÉSOLUE depuis la localisation du coup courant (convention
        // DROITIER, `handAmputated`) ; `corps`/absente : AA 07 l.144.
        const visee = ctx.armeVisee;
        const declares = desDeclaresDe(o, target, ctx);
        const tenue = visee
          ? (target.weapons ?? []).find((w) => estUneVraieArme(w) && w.derivedFromItem == null && w.uid === visee.uid)
          : armeDeLaMain(target, mainDuBras(o.loc ?? ctx.location) ?? (declares.length ? MAINS[lecteurDe(iOp, declares)('main') - 1] : 'main'));
        if (tenue && fixeeALaMain(target, tenue, resoudreTrapping)) {
          // ADE II 02 l.738.
          lines.push(entreeSansObjet(target, { op: 'disarm', fixee: objetTenu(tenue) }));
        } else if (!tenue) {
          lines.push(entreeSansObjet(target, { op: 'disarm' }));
        } else {
          const saisisseur = o.saisie ? garanti(ctx.caster, 'disarm', 'auteur qui saisit l’arme') : undefined;
          const recoit = saisisseur
            ? (_c: Combatant, objet: ItemInstance) => { recevoirEnMainLibre(saisisseur, objet, cat); emettre(saisisseur, faitDePossession(saisisseur, objetPossede(objet, cat), unitesDeLObjet(objet))); }
            : ctx.onLacher;
          if (!ganteletRetient(target, tenue, sortie, cat)) {
            const chute: Applique = [];
            emettre(target, lacherLaTenue(target, tenue, ctx.idNeuf, recoit, chute, cat));
            absorber(chute);
          }
        }
        break;
      }
      case 'handGate': {
        const hand = garanti(mainDuBras(ctx.location), String(ctx.location), 'bras du coup dont la main est gatée');
        if (o.dernierSaignement && !lierMainAuSaignement(target, hand)) break;
        target.handGates = [...(target.handGates ?? []).filter((h) => h !== hand), hand];
        appliquer(o);
        break;
      }
      case 'senseLoss': {
        if (!o.entier) { appliquer(o); break; }
        const duree = durationFromCtx(ctx);
        (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, passive: [o], ...(source ? { source } : {}) });
        appliquer(o, duree);
        break;
      }
      case 'loseTurn': {
        // `what` cible UNE des deux ressources (issue du choix du gate de Mandragore) ; absent = les deux.
        const cause = garanti(structuredClone(sourceDuCtx(ctx)), o.op, 'cause du tour perdu'); // #2097
        // Les tours à perdre et la perte de ce Round coexistent (`Combatant.loseNextMovement`) : aucune n'efface l'autre.
        const endetter = <D extends NonNullable<Combatant['loseNextMovement']>>(due: D | undefined, neuve: D): D => {
          const dus = due && due.ceRound !== 'seule' ? due.tours ?? 1 : 0;
          if (o.ceRound) return due && dus ? { ...due, ceRound: 'aussi' } : { ...neuve, ceRound: 'seule' };
          const tours = o.nombre === undefined ? Math.max(1, dus) : dus + o.nombre;
          return { ...neuve, ...(tours > 1 ? { tours } : {}), ...(due?.ceRound ? { ceRound: 'aussi' as const } : {}) };
        };
        if (o.what !== 'movement') target.loseNextAction = endetter(target.loseNextAction, { ...cause, cause: o.cause ?? 'perdue' });
        if (o.what !== 'action') target.loseNextMovement = endetter(target.loseNextMovement, cause);
        if (ctx.tourQuiSOuvre) ctx.onTourPerdu?.(target);
        appliquer(o);
        break;
      }
      case 'teamCommander':
        // Le chef passe en dernier de `commandePar` ; chaque capacité de chef revalide le sien à chaque lecture
        // (`effectiveCommander`). AA 13 l.29-35 ; CRB 021 l.720
        target.commandePar = [...(target.commandePar ?? []).filter((id) => id !== o.commanderId), o.commanderId];
        break;
      case 'weaponRollMod':
      case 'weaponDamageMod':
      case 'armourPierce':
      case 'critOnRoll':
      case 'multiplieLesBlessures':
      case 'confereDesQualites':
      case 'parerLesTirs':
      case 'marcheSousEtat':
      case 'esquiveInterdite':
      case 'jetDeTraitDivise':
      case 'issueDeSeance':
      case 'traitSuspendu':
      case 'statutAuxTests':
      case 'difficulteEnversLesFideles':
      case 'statutDouble':
      case 'disponibilite':
      case 'decalageDeMeteo':
      case 'determinationAuTestEtendu':
      case 'desertionALaRelache':
      case 'refusDeServir':
      case 'fuiteDeCargaison':
      case 'plafondDeVol':
      case 'assistance':
      case 'ralentitLAssaut':
      case 'invisibleJusquAuTir':
      case 'demasquerLeFaux':
      case 'chatieLesProfanateurs':
      case 'echecDuSortHostile':
      case 'briseALaPlaceDeLArmure':
      case 'initiativeContre':
      case 'tailleEnForceOpposee':
      case 'sentinelle':
      case 'sonEtouffe':
        // PASSIFS d'arme (Atouts/Défauts) lus PAR ID par `engine/qualities/dispatch` aux moments de combat —
        // INERTES dans le moteur d'ops (comme skillDRBonus/attackKeyword).
        // `marcheSousEtat` : lu par `partSousLesEtats` ; `esquiveInterdite` : lu par `sansEsquive`.
        // `statutDouble` : lu par `modificateursDeStatut` (`engine/skills.ts`) ; `disponibilite` : par `noyau/merchantFlow.ts`.
        // `decalageDeMeteo` : lu par `decalageDeMeteoDesVoyageurs` (`noyau/compagnies.ts`) ; `determinationAuTestEtendu` : par `noyau/determinationDuJet.ts`.
        // `statutAuxTests` : lu par `statutAuTest` (`engine/social.ts`).
        // `difficulteEnversLesFideles` : lu par `difficulteEnversLesFideles` (`engine/magic.ts`).
        // `issueDeSeance` : lu par `issuesOffertes` (`engine/issueDeSeance.ts`).
        // `jetDeTraitDivise` : lu par `rollThreshold` (`diviseurDuJetDeTrait`).
        // `traitSuspendu` : lu par `traitSuspendu` (`engine/suspension.ts`).
        // `desertionALaRelache` : passif de palier de jauge, lu à la relâche accordée (`seuilDeDesertion`, `noyau/shipCrew.ts`).
        // `refusDeServir` : passif de palier de jauge de lieu, lu par la garde du lieu (`postesRefuses`, `noyau/garde.ts`).
        // `fuiteDeCargaison`, `plafondDeVol` : passifs de Critique de coque, lus par `encPerduParRound` et `plafondEnVigueur` (`engine/shipCritical.ts`).
        // `assistance` : passif d'aura, lu par `assistantsDe` (`engine/skills.ts`).
        // `visionNocturne` : lu par `spectateurDe` (`noyau/visionState.ts`) ; `traverserLesObstacles` : par `moveEnv` ;
        // `ralentitLAssaut` : par `budgetDeCharge` ; `invisibleJusquAuTir` : par `pieceInvisible` ;
        // `demasquerLeFaux` : par `demasqueLeFaux` (`engine/fauxEtMorts.ts`) ; `chatieLesProfanateurs` : par `chatierLeProfanateur`.
        // `echecDuSortHostile` : lu par `seuilsContreLeSort` (`noyau/combat/hitModifiers.ts`).
        // `briseALaPlaceDeLArmure` : lu par `subirLeDommage` (`engine/items.ts`).
        // `tailleEnForceOpposee` : lu par `issuesSelonLaTaille` ; `initiativeContre` : par `initiativeEnCombat` ;
        // `sentinelle` : par `sentinelleQuiAlerte` (`noyau/combat/sentinelle.ts`) ;
        // `sonEtouffe` : passif d'aura, lu par `sonParvient` (`engine/voix.ts`).
        break;
      case 'spendAdvantage': {
        const avant = elanDe(target);
        if (ctx.onSpendAdvantage) ctx.onSpendAdvantage(target, o.amount ?? 'tout');
        else perdreLElan(target, o.amount ?? 'tout', 'contenu', cat);
        if (o.amount == null && avant > 0) emettre(target, faitDElan(target, -avant, elanDe(target), cat));
        break;
      }
      case 'mouvementOuAction': {
        const duree = durationFromCtx(ctx);
        (target.activeEffects ??= []).push({ label: nomDeSource(ctx), bonus: 0, duration: duree, mouvementOuAction: true }); // LDB 09 l.481 ; CRB 028 l.222
        appliquer(o, duree);
        break;
      }
      case 'ignoreAnimosity': {
        target.activeEffects = target.activeEffects ?? [];
        target.activeEffects.push({
          label: nomDeSource(ctx), bonus: 0,
          duration: durationFromCtx(ctx),
          ignoreAnimosity: o.psychologies ?? true,
        });
        break;
      }
      case 'intoxicate': {
        // LDB 09 l.475 ; CRB 028 l.212-214
        const de = lecteurDe(iOp, desDeclaresDe(o, target, ctx));
        const duree = o.ivre ? dureePortee(o, ctx, sujets) : undefined;
        const bu = boire(target, o, { sl: ctx.issue?.sl, now: ctx.now ?? 0, de: () => de('ivresse'), duree }, sortie, cat);
        if (!bu) break;
        // Les ops de la rangée tirée et `tantQuIvre`, sous l'échéance de l'effet d'ivresse et marquées comme lui.
        const sousIvresse = [...bu.ops, ...(o.tantQuIvre ?? [])];
        const echeance = bu.duree.scale === 'clock' ? { defaultUntilTime: bu.duree.until } : { defaultUntilTime: undefined };
        if (sousIvresse.length) absorber(applyOps(target, sousIvresse, imbrique({ effectId: EFFET_D_IVRESSE, defaultDurationRounds: undefined, ...echeance })));
        break;
      }
      case 'narrative': {
        if (ctx.nonIdentifie) break; // ADE II 04 l.41
        lines.push({ sorte: 'narration', texte: dataLabel(o.text), ...(o.nombre === undefined && !o.perSL ? {} : { nombre: Math.round(nombreParDR(o, sujets, ctx)) }) });
        break;
      }
    }
  }
  if (preEffects) attribuerLesEffetsPoses(target, preEffects, ctx);
  if (ctx.causeDeRetenue) lierLaRetenue(target, preEffects!, ctx.causeDeRetenue, cat);
  // Toute op qui bouge un fait SOURCE d'État dérivé passe par ici (`aggravateSymptom`/`attenuateSymptom`/
  // `grantSymptom`/`contractDisease`/`suppressSymptom`…) : la réconciliation clôt l'application, une fois,
  // au lieu d'être recopiée sur chaque case. IDEMPOTENTE — les descentes imbriquées n'écrivent rien de plus.
  absorber(syncDerivedConditions(target, cat, ctx.now));
  reconcilierLesBlessures(target, sortie, cat);
  return sortie;
}
