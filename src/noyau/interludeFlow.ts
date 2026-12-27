/**
 * « Entre deux aventures » (LDB 22-23 — Jalon 5) : flux d'interlude.
 *
 * Séquence : Événements, dénouement, achats, Activités, clôture. LDB 22 l.5 ; LDB 23 l.5, l.15, l.191 ;
 * CRB 044 l.21-25
 */
import type { CibleNommee } from '../data/schemas/grammaire/cibleDesignee';
import type { EffetDurableId } from '../data/schemas/grammaire/valeurs';
import { nommerLaCible } from './cibleDesignee';
import { metierDeLaPersonne, porteurDeLExecutant } from './creation/engagement';
import { drDesMatieres } from '../engine/qualities/craftEconomy';
import {
  estDetenu,
  herosDeLInterlude,
  herosPlaces,
  membreParId,
  membresDeLaCompagnieDuGroupe,
  positionDuGroupe,
  type EtatDesParticipants,
  placeDuHeros,
  detentionDe,
} from './compagnies';
import type { ModLine } from '../engine/combat';
import { touchActors } from './combatOrParty';
import { activitesDeLaBete } from '../engine/traits/dispatch';
import { ecrireActeur, ecrireLePorteur, porteurParId } from './monde/combatants';
import type { Jeu } from './etat';
import type { GesteDuNoyau } from './actionsDuNoyau';
import type { CloturesDuJet } from './rollFlowSpecs';
import {
  entreeDeFait,
  faitDAcquis,
  faitDArgent,
  faitDeConnaissance,
  faitDePossession,
  objetPossede,
  type Applique,
  type ConnaissanceDObjet,
  faitDObjet,
} from '../engine/faits';
import { garanti } from '../lib/garanti';
import { type SourceDeDes } from '../engine/dice';
import {
  isImpressiveSuccess,
  isImpressiveFailure,
  isAstoundingSuccess,
  isAstoundingFailure,
  ECHEC_SANS_JET,
  ISSUE_AVANT_LE_JET,
  contexteDuJet,
  type CibleMesuree,
  type DR,
  type Verdict,
  cibleDe,
} from '../engine/tests';
import { engagerLUsage } from './usagesDeSeanceDuJet';
import { aggregateBatchRolls, pushStep, startCascade } from './cascade';
import { appliquerLeChoixDeLEntreprise, jouerLesOpsDuMonde } from './opsDuMonde';
import { appliquerLeChoixDuPret } from './pretDeTalent';
import { estOpDuMonde } from '../engine/faitsDOp';
import {
  cloturer,
  comptePorteursDeSuite,
  drainPendingLog,
  jouerDesOps,
  jouerFlowEntier,
  jouerLesClotures,
  lierLaSuite,
  MAIN_RENDUE,
  runFlow,
} from './combatEffects';
import { appliquerLeBonusDeDressage, ciblesDeDressage, resoudreLeDressage } from './dressageDInterlude';
import { appliquerLeChoixDeBete, appliquerLeTestDeBete } from './incidentsDeBetes';
import { jouerLaRangee } from './rangeesDeTable';
import { rendreLesBetesGueries } from './incidentsDeBetes';
import { ouvrirLEvasion } from './evasionFlow';
import { payerLAmende } from './justiceFlow';
import {
  appliquerLeChoixDUnObjet,
  chantierDe,
  coutDesMateriaux,
  cumulerLOuvrage,
  depenserDesActivites,
  differerALaCloture,
  ecrireLOuvrage,
  garderLesArtisans,
  idDeLArtisan,
  type ModificateurDIntermede,
  regionOuSeTientLeGroupe,
  jouerLOpDIntermede,
  poserLaRune,
  mettreEnAttente,
} from './opsDIntermede';
import { tirerEnSecret } from './testSansFenetre';
import { type RollLineParts, designeGaranti, rollLine } from './ligneDeJet';
import { prendreLeGain } from './gainDesRevenus';
import type { CascadeStep, CascadeStepMeta, Cloture, CommandeDOuvrage, SoupconDObjet } from './pendings';
import { pnjSansCase } from './monde/spawn';
import { ouvrirLesNaissancesPuis } from './naissances';
import type { ConfierUneActivite, Flow, SeFaireAider } from '../data/schemas/defs-scenes/effets';
import type { CascadeApplier, TableStepDef } from './cascade';
import { fromBrass, fromBrassParCle, formatMoney, PA_PER_SC, type Money } from '../engine/money';
import {
  payWithAllocation,
  soloPayer,
  creditBourse,
  debitBourse,
  faitsDuMouvement,
  metaDuPrix,
  payerLePrix,
  prixDeLEtape,
  refusDuPrix,
  resoudreLePrix,
  type MetaDuPrix,
  type PrixResolu,
  conditionCtxDe,
  ccDuTesteur,
} from './bourseFlow';
import { lieuDuGroupe, lieuDuHeros, nomDuLieu, tailleDuLieu, villeDuLieu } from './worldMap';
import {
  avecLEntreprise,
  ecrireLesEntreprises,
  entrepriseApresLInteret,
  entrepriseDe,
  entrepriseDuHeros,
  entrepriseQuiRefuse,
  entrepriseSansSuites,
  entreprisesALaCloture,
  etablissementsDEntreprise,
  entreprisesPurgees,
  porteurDuPalier,
  modDeLAtelier,
  sorteDeLEntreprise,
  seuilDeLaPlanque,
  sourceDuHeros,
  TABLE_DES_IMPAYES,
  type IdDeSource,
  type RefusDeLaDette,
} from './entreprises';
import { visitesDesGriefs } from './griefs';
import { cleDuNoeud, type RefDeLieu } from '../data/schemas/grammaire/lieu';
import {
  EMPTY_FLOW,
  evalCondition,
  lierLesTirages,
  reecrireFlow,
  tableQuiRemplace,
} from '../engine/flowCore';
import {
  apportAtteint,
  avecLaBenediction,
  compteDeLaMarque,
  etablissementsBatis,
  marqueDeLaSorte,
  marquesActives,
  niveauEnVue,
  structuresVacantes,
} from '../engine/croissances';
import {
  contexteDeNaissanceDObjet,
  objetTenu,
  recevoirLObjet,
  isolerDuLot,
  retirerLesUnites,
  revelerLObjet,
  unitesDeLObjet,
  itemLabel,
  recomputeLoadout,
} from '../engine/items';
import { paARendre, remettreEnEtat } from '../engine/repair';
import type {
  IdDArticle,
  IdDeDepot,
  IdDeNiveauDeCarriere,
  IdDeQualiteDArtisanat,
  IdDeTalent,
  IdDeTalentAApprendre,
} from './designations';
import type { IdDeLieu } from '../lib/idDeLieu';
import { parseRefKey } from '../engine/careerSlots';
import { sleepParty } from './restFlow';
import { COMMANDEMENT, reglerLesGages } from './gages';
import { conscienceEnSilence, conscienceTiree } from './conscience';
import { CONSCIENCE_PROFESSIONNELLE, conscienceDe } from '../engine/gages';
import { dayIndex, joursParSemaine } from '../engine/clock';
import { etapeDuRecalcul } from './jaugesALaPorte';
import { purgeAdventureEffects, reglerLesJaugesDe } from './upkeep';
import { biensDesHeros, dechoir, noterLeCout, tomberLesRuines } from './developpement';
import { contactsATirer, cleDuContact, ecrireLeContact, sorteDuContact } from './contacts';
import { contactPresent, contactSuivi, memeContact, type Contact, type RefDeContact } from '../engine/contacts';
import { ecrireLEtablissement, userLesMarques } from './marques';
import { chiffrerLExploitation, deDeLExploitation, reglerLExploitation } from './exploitations';
import { reglerLesQuotas } from './adhesions';
import { etablissementDe, memeVille } from '../engine/factions';
import { effetActif } from '../engine/conditions';
import { EFFET_DU_RABAIS_D_INTERMEDE } from '../engine/effetsActifs';
import { livrerLUnite, objetDeLArticle, sansRabaisDIntermede } from './merchantFlow';
import { catalogEntryOf, cleDeLUnite, type UniteVendue } from '../engine/articles';
import { refuseSi } from './verrousDeFiche';
import { progresDActivite, progresDeLaSeance } from './progresEtendu';
import { ouvrirLeRituel } from './rituelFlow';
import {
  accueilliAuLieu,
  activitesHorsAccueil,
  activiteDeMecenat,
  activiteDeLEdition,
  activiteDOuvrage,
  activiteDuVerbe,
  inventionsPlanifiees,
  avecLOption,
  chantierVise,
  cibleDeLaComposition,
  objetDuChantier,
  optionsDuChantier,
  sansLOption,
  type Chantier,
  prixDeLaCommande,
  brouillonDe,
  ciblesDActivite,
  devisDeDepot,
  poserDansLeBrouillon,
  optionDEntrainement,
  refusDeCommande,
  refusDeConfirmerLActivite,
  testDeGain,
  refusDeRetrait,
  benedictionDeLaComposition,
  etablissementDeLaComposition,
  sorteARejoindre,
  fautesDeLActiviteConfiee,
  testConfie,
  flowDeLActivite,
  prixDeLaComposition,
  etablissementADevelopper,
  niveauAFinancer,
  apportsDeLaComposition,
  objetAComposer,
  objetsAuNoir,
  objetCompose,
  specialisationChoisie,
  opsDeReussite,
  viseDuTrait,
  preJetDActivite,
  devisDeCloture,
  type DevisDeCloture,
  type InteretDeCloture,
  pertesDArgentDuTirage,
  depotsDeLaPeriode,
  revenusDeLaPeriode,
  refusDeRevenus,
  interditsIci,
  sansLeTirageDesRevenus,
  activitesDeLaPeriode,
  activitesNettes,
  coutDeLActivite,
  verificationDeFaillite,
  modificateursDeLActivite,
  periodeDeLInterlude,
  prixDuTuteurALaPeriode,
  refusDeLaGeole,
  rangeeEnGeole,
  type EvenementSubi,
  revenusAPrendre,
  evenementDuJet,
  enjeuDuTirage,
  tableDIntermede,
  tablesOffertes,
  inversionOfferte,
  coutDeReputation,
  libelleDuModificateur,
  entreeDuModificateur,
  tablesDIntermedeDe,
  tablesDuGroupe,
  attendusEnCommun,
  type AxeDuBrouillon,
  type CibleDeDressage,
  type CiblesChoisies,
  type CompositionDActivite,
  type RolesDArtefact,
  difficulteDuSavoir,
  ouvrageACommander,
  activiteALaPeriode,
  activiteDeLAssocie,
  creeUnArtefact,
  modsDeLaPeriode,
  periodeDuFlow,
  rolesDeLArtefact,
  sortDeLOuvrage,
  groupeDeLOuvrage,
  savoirDeLaMagie,
  competenceDeLaComposition,
  materiauxOfferts,
  metierDeLOuvrage,
  bonusDesEchecs,
  soutienDInterlude,
  demandeUnePhrase,
  carriereDesRevenus,
  dansLaCarriere,
  type PriseDesRevenus,
  clienteleVisee,
} from './verdictsDInterlude';
import { oublierLInterlude } from './intrigueFlow';
import { resetInterruptedFavorProgress } from './favorFlow';
import { engagerLaBataille, battlePrepEntries } from './massBattleFlow';
import { dosesEnPlusDeLOuvrage } from '../engine/combatFeatures/dispatch';
import {
  objetDeLOuvrage,
  craftSpecOf,
  articleACommander,
  composantsACommander,
  composantsDeLOuvrage,
  creationDArtefact,
  prisesDesComposants,
  type ComposantEssentiel,
  ouvrageDArtisanat,
  bankWithdrawOutcome,
  seuilDePerteBancaire,
  bankPayout,
  activitiesFor,
  activityById,
  activityRolls,
  learnOptionOf,
  matchOutcomes,
  activityAvailableAt,
  RESOLVER_OWNER,
  type ActivityDef,
  type ActivityResolver,
  type GenreDeDepot,
  type OutcomeBand,
  type ResolverOf,
} from '../engine/activities';
import {
  drDeLaGamme,
  coteDeLOuvrage,
  coteDeLaRune,
  nomDeLOuvrage,
  activitesDeLOuvrage,
  materiauxDeLOuvrage,
  objetDeLOuvrageEnCours,
  optionsRetenues,
  ouvrageFixeDe,
  seJoueDUnTest,
  unitesRendues,
  ouvrageDeRuneDe,
} from '../engine/ouvrages';
import type { OuvrageDeRune, OuvrageFixe } from '../data/schemas/grammaire/ouvrage';
import { actorStatus } from '../engine/social';
import { dettesPayees } from '../engine/dettes';
import { campOf } from '../engine/relations';
import { applyOps, entreeSansObjet, gelerOpsCtx, reussiteSansObjet, type GameOp, type OpsCtxGele } from '../engine/ops';
import { issueDeMarge, issueDeTest, type IssueDeTest } from '../engine/issueDeTest';
import { ecrireLeGrimoire, jetsDeLIdentite, ecrireLesGrimoires } from '../engine/grimoire';
import { accomplirLActe, jouerLAugmentation, jouerLIssueDuTest } from './triggeredEffects';
import { franchirLaPorte } from './infraction';
import type { FaitAccompli } from '../engine/actesReconnus';
import { subirLEnergieEtrangere } from './combatFlow';
import { energieDe } from '../engine/energieEtrangere';
import { cleDuSortAApprendre } from './depenseDePx';
import { depenserPx, jouerAchatDeProgression } from './partyFlow';
import { cleDuTeste, peutTenter, refusNePeutTenter, type TestDesigne } from '../engine/skills';
import { resoudreFlowTest } from '../engine/decisionDuTest';
import { surLeDRDuJeteur } from './combat/triggeredTest';
import { terminerLaSeance } from './paieDesAmbitions';
import { remplacer, remplacerLePersonnel } from './personnel';
import { jouerLesSuitesDuGain } from './gainsDEntreprise';
import { amenager } from './amenagements';
import { compterLesBiens, compterLesPertes, entretenirLesBiens } from './biensDEntreprise';
import { groupsFor } from '../engine/groups';
import { buyTalent as engineBuyTalent, buySkillAdvance as engineBuySkillAdvance, buyCharAdvance as engineBuyCharAdvance } from '../engine/advancement';
import { skillCharacteristicById } from '../engine/character';
import { applyTalentAcquisition, maximaDesReserves, reporterLaHausseDesMaxima } from '../engine/talentEffects';
import { collectionDuCatalogue, entreeDe, offertASonEdition, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refKey } from '../engine/careerSlots';
import { ciblePsyLue, libelleDeCible } from '../engine/psych/ciblage';
import { ciblesDeRancune } from '../engine/psychology';
import { nomDIndividu } from './monde/sceneNpc';
import { getTestPolicy } from '../engine/testPolicy';
import { catalogueDu } from '../engine/catalogueDu';
import { refLabel, testSkillLabel } from '../data/schemas/catalogue/libelles';
import { libelleDeValeur } from '../data/schemas/grammaire/meta';
import { effetDurableSchema } from '../data/schemas/grammaire/valeurs';
import { combatStakeRef, stakeRef } from '../data/schemas/catalogue/enjeuDeCascade';
import { testDeRegle, type TestNomme } from '../engine/reglesChiffrees';
import { effectTableDie, findEffectTableById, rangeesNommees } from '../data/schemas/catalogue/effectTables';
import { conservationSchema } from '../data/schemas/grammaire/valeurs';
import { idDObjet, objetOuvre, qualitesALaNaissance, qualitesDArtisanat } from '../data/schemas/catalogue/objets';
import { findTableEntry } from '../engine/tables';
import type { Combatant, ContexteDeTest, Difficulty, ItemInstance, ObjetOuvre, OuvrageEnCours, SkillInstance } from '../engine/types';
import { sourceDuCodex } from '../engine/types';
import { passiveMods, sommeAttrMods } from '../engine/trauma';
import { exemplairesDuHeros } from './monde/carrier';
import { qualitesDeLObjet } from '../engine/qualities/dispatch';
import type { PendingBase } from './rollFlowFactory';
import { cleDeProgression, modeleDe } from '../engine/modeleDeProgression';
import { applyHealWounds } from '../engine/healing';
import { t, t as msg } from '../i18n'; // `msg` : alias local — `t` est aussi le nom d'un trapping résolu dans plusieurs flux

import type { Get, Set } from './flowTypes';
import type { EffectSource } from '../engine/types';
import type { PlayerText } from '../i18n/playerText';
import { dataLabel } from '../data/schemas/dataLabel';
import {
  bandRowOfStep,
  choiceStep,
  idDansLaSequence,
  monoStep,
  openSequence,
  pushDie,
  sourceAuxFaces,
  sourceDeLaGraine,
  stepDetail,
  worldStep,
  type DieStepSpec,
  openRoll,
  pousseSi,
} from './rollSeam';
import type { BuiltCascadeStep } from './stepBrand';
import { perdreUnStanding, regagnerUnStanding } from '../engine/social';
import {
  memeSpecialisation,
  type Id,
  type RefDesignee,
  refCouvre,
} from '../data/schemas/grammaire/ref';
import type { CatalogueDeLaPartie, FabriqueDuNoyau } from './machinerieDuNoyau';
import type { ValidationsDeFenetre } from './validationDeFenetre';
import type { CorpsDesChoix } from './choixDesFenetres';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';
import { nomDe, nomOuAbsence } from '../engine/nom';
import { echoppesAchetables, offresDInterlude, refusDeLaPrise } from './lieuFlow';
import { libelleDAction } from './monde/usable';
import { conclureLaPrise, offresDeCommerceDeScene, refusDAccesDuPreneur } from './interactionsDExploration';
import {
  entreeDeConsequencePerdue,
  entreeDeDonnee,
  entreeDeJalon,
  entreeDeNarration,
  entreeDeRefus,
  entreeDeSansObjet,
  type EntreeDuJournal,
  type RaisonDuRefus,
  type SourceDuFait,
  entreeDeCompte,
  entreeDuJetCache,
} from '../engine/journal';
import { refuserGeste } from './refusVisible';

export interface InterludeHeroState {
  /** L'Événement tiré : la table de l'étape (`tableDuHeros` à l'ouverture) et le jet d100 (LDB 22 ; Lustria 87 l.7).
   *  ABSENT tant que le dé n'est pas tombé (phase `'tirage'`, #942 L7) ; tout lecteur résout la rangée par
   *  `evenementDuJet` sur cette table, jamais re-dérivée. */
  evenement?: { tableId: string; roll: number };
  /** Modificateurs de la période propres au héros, posés par les ops d'intermède (`opsDIntermede.ts`). */
  modificateurs?: ModificateurDIntermede[];
  /** Activités restantes (min(3, semaines) − pertes d'événement/devoir elfique). */
  left: number;
  /** Activités OCTROYÉES à ce héros pour l'interlude (même calcul, AVANT toute dépense) — `left`
   *  ne dit plus, une fois dépensé, s'il en a jamais eu. Lu par `resetInterruptedFavorProgress`
   *  (noyau/favorFlow) : sans emplacement possible, aucune chaîne de Faveur ne casse. */
  granted: number;
  /** Le plafond de ses Activités (`plafondDesActivites`) ; aucun gain de la période ne le dépasse. HEPG 20 l.24 */
  plafond?: number;
  /** Les Activités ouvertes au héros que le lieu de l'intermède n'accueille pas (`activitesHorsAccueil`), lues à
   *  l'ouverture ; absent : toutes. LSS 40 l.9 */
  activitesPermises?: ActivityDef['id'][];
  /** Devoir elfique APPLIQUÉ (elfe, et `devoirElfique` du modèle de progression satisfait) —
   *  source UNIQUE de la conséquence : l'UI rend ce drapeau, elle ne re-dérive jamais la règle. */
  elfDuty?: boolean;
  /** A entrepris Revenus — maintient les Niveaux 3-4 (« Avec le pouvoir », LDB 23 l.33). */
  didRevenus?: boolean;
  /** Gains de Revenus, crédités APRÈS le gaspillage (LDB 23 l.191) — en sous de cuivre. */
  revenueBrass: number;
  /** Les Sources de revenu par lesquelles le héros a pris ses Revenus cet interlude, lues à la clôture pour le repos de
   *  celles d'un interlude sur deux (`entreprisesAuRepos`). ADE3 18 l.27 ; ADE3 19 l.25 */
  sourcesDeRevenus?: IdDeSource[];
  /** Les Activités que le héros a prises cet interlude, dans l'ordre (`depenserDesActivites`), lues à la clôture pour
   *  l'entretien de ses établissements (`entretiensManques`). DSLF 058 l.7 */
  activitesPrises?: ActivityDef['id'][];
  /** Fonds retirés d'un dépôt pendant l'interlude, remis APRÈS le gaspillage — en sous de cuivre. LDB 23 l.172 ;
   *  CRB 048 l.64 */
  retraitsBrass?: number;
  /** Issues d'Activité DIFFÉRÉES à la clôture (États « le premier jour de votre prochaine aventure »,
   *  ACE 12 l.15 ; Standing de Réputation, LDB 23 l.234) — appliquées par `cloreLInterlude` APRÈS le repos de
   *  clôture (un État posé avant serait dissipé par la récupération des nuits écoulées). */
  closeOps?: LotDeCloture[];
  /** Semer la dissension (LDB 23 l.236-248) : le Test de Ragot (1ʳᵉ des DEUX Activités requises) a
   *  identifié les personnalités influentes du coin — débloque la 2ᵉ Activité (Test de Charme) DANS
   *  CET interlude. Consommé (remis à `false`) à l'issue de la 2ᵉ Activité, succès ou échec. */
  dissensionReady?: boolean;
  /** Faveurs (LDB 23 l.139-151, #509) déjà créditées d'une Activité CET interlude — trace la
   *  « consécutivité » (`Favor.progress`) pour `resetInterruptedFavorProgress` (noyau/favorFlow). */
  favorProgress?: string[];
  /** L'Activité que le héros compose (`fenetreChoisir('interlude', …)`), que le choix `pratiquer` conclut. */
  composition?: CompositionDActivite;
  /** A fait une Opération bancaire pendant l'interlude. DSLF 040 l.17 */
  aBanque?: true;
}

/** Un lot d'issues différées à la clôture, et le contexte gelé de l'Activité qui l'a produit (libellé,
 *  source, DR) : la clôture l'applique sous ce contexte. */
export interface LotDeCloture {
  ops: GameOp[];
  ctx: OpsCtxGele;
}

/** Ce qui se joue après le repos de la clôture : les lots différés, les Tests de gain, et le palier de chaque intérêt
 *  manqué, porté par un investisseur de l'Entreprise (clé de son nœud, `cleDuNoeud`). LDB 23 l.15-17 ; CRB 048 l.19 ;
 *  ADE3 07 l.27-29 */
export interface SuiteDuReposDInterlude {
  lots: { heroId: string; lots: LotDeCloture[] }[];
  testsDeGain: string[];
  impayes: { heroId: string; entreprise: string }[];
}

export interface InterludeState {
  weeks: number;
  /** Le temps de l'interlude, des Événements aux Activités en passant par les échoppes du lieu. LDB 23 l.15 ; CRB 044 l.23 */
  phase: 'tirage' | 'achats' | 'activities';
  /** Reconstruit à neuf à chaque ouverture d'interlude (`ouvrirLInterlude`) : aucun état de progression
   *  LONGUE (ouvrage en cours) n'y vit — celle-ci est portée par `Combatant.ouvrages` (`engine/types.ts`), qui survit à la
   *  clôture. */
  perHero: Record<string, InterludeHeroState>;
  /** Modificateurs de la période valant pour tout le groupe, posés par les ops d'intermède (`opsDIntermede.ts`). */
  modificateurs?: ModificateurDIntermede[];
  /** L'événement régional (CRB 046 l.5) : la table tirée, les héros que ses effets visent (ceux dont le modèle la porte)
   *  et son jet, ABSENT tant que le dé n'est pas tombé ; absent sans héros dont le modèle porte une table régionale. */
  regional?: { tableId: string; heros: string[]; roll?: number };
  /** Les tables du groupe tirées cet interlude (`tablesDuGroupe`). LSS 48 l.39 */
  tablesTirees?: string[];
  /** L'établissement dont l'Événement se joue (`evenementDuBien`) : les ops et les Conditions du bien d'un héros le
   *  visent, où que soit le groupe (`bienDuHeros`). DSLF 060 l.5 */
  bienEnJeu?: RefDeLieu;
  /** Les établissements dont l'Événement est tiré cet interlude, par clé de nœud (`cleDuNoeud`). DSLF 060 l.5 */
  biensTires?: string[];
  /** Le Contact dont l'évolution se joue (`evolutionDuContact`), que l'op `contactEvolue` et la Condition `contact` visent.
   *  DSLF 053 l.9 */
  contactEnJeu?: RefDeContact;
  /** Les Contacts dont l'évolution est tirée cet interlude, par clé (`cleDuContact`). DSLF 053 l.9 */
  contactsTires?: string[];
  /** Le héros qui a inversé son jet d'intermède cet interlude (`inversionOfferte`) ; un seul le peut. Lustria 86 l.100 */
  inversion?: string;
}

/** Dépôt bancaire (Opérations bancaires, LDB 23 l.164-176 ; `mecenat` = variante d'ACE 12 l.45-49,
 *  retrait résolu par un Test d'Évaluation Intermédiaire) — survit aux interludes et aventures. */
export interface BankDeposit {
  /** Son identité, posée au dépôt. */
  uid: string;
  heroId: string;
  kind: GenreDeDepot;
  /** Montant déposé, en sous de cuivre. */
  brass: number;
  /** Indice d'intérêts (1-10) — taux % ET risque de faillite (invest seulement). */
  rate: number;
  /** Planque liée à une Carte marine (MDG 15 l.292) : sûre tant que le dépositaire GARDE la carte
   *  (sinon découverte sur un jet ≤ `rate`). Absent = planque ordinaire (LDB 23 l.170). */
  chartSecured?: boolean;
}

// ---------------------------------------------------------------------------
// Les d100 d'ÉVÉNEMENT « Entre deux aventures » en étapes à TABLE (#942 L7) : l'événement régional une fois pour le
// groupe (CRB 044 l.21 ; CRB 046 l.5), puis un tirage PAR héros sur la table de son modèle (LDB 22 l.5 ; CRB 047 l.5),
// puis le dénouement de GROUPE (les bourses) une fois tous les dés tombés.
// ---------------------------------------------------------------------------

/** Les Activités d'un héros par semaine d'interlude, et leur plafond. LDB 23 l.5 ; CRB 048 l.5 */
export const RYTHME_DES_ACTIVITES = { parSemaine: 1, plafond: 3 } as const;

/** Les Activités de plus que chaque passif de `h` lui donne à chaque interlude (`attrMod` d'Activités). DPG 34 l.243 */
const activitesPassives = (h: Combatant, cat: Catalogue): { delta: number; entite: EffectSource | undefined }[] =>
  passiveMods(h, cat).flatMap((m) => {
    const delta = sommeAttrMods([m], 'activites', h, cat);
    return delta ? [{ delta, entite: m.src && sourceDuCodex(m.src) }] : [];
  });

/** Le plus bas plafond d'Activités des passifs de `h`, hors Activités dues ; aucun sans lui. HEPG 20 l.24 */
function plafondDesActivites(h: Combatant, cat: Catalogue): number | undefined {
  const plafonds = passiveMods(h, cat).flatMap(({ op }) => (op.op === 'plafondDActivites' ? [op.n] : []));
  return plafonds.length ? Math.min(...plafonds) : undefined;
}

/** Le budget d'Activités du héros `h` pour une période de `semaines` semaines : une par semaine, au plus le plafond
 *  (`RYTHME_DES_ACTIVITES`), une de moins quand il doit le devoir elfique de son modèle de progression
 *  (`devoirElfique`), plus celles que donnent ses passifs (`activitesPassives`), au-delà du
 *  plafond. PUR. Sans aucune Activité qui lui soit permise (`permises`, `activitesHorsAccueil`), il n'en a
 *  pas. LDB 23 l.5, l.54-56 ; CRB 048 l.5, l.35-37 ; LSS 40 l.9 ; HEPG 20 l.24 ; DPG 34 l.243 */
function budgetDActivites(h: Combatant, semaines: number, permises: readonly string[] | undefined, cat: Catalogue): { budget: number; devoirElfique: boolean; plafond?: number } {
  if (permises?.length === 0) return { budget: 0, devoirElfique: false };
  const { groupe, sousRegle, saufSousRegle, semainesMin = 0 } = modeleDe(h).intermede.devoirElfique;
  const devoirElfique = groupsFor({ speciesId: h.species }, cat).includes(groupe)
    && semaines >= semainesMin && (!sousRegle || !!regle(sousRegle, cat)) && !(saufSousRegle && regle(saufSousRegle, cat));
  const net = Math.min(RYTHME_DES_ACTIVITES.plafond, RYTHME_DES_ACTIVITES.parSemaine * semaines) - (devoirElfique ? 1 : 0)
    + activitesPassives(h, cat).reduce((s, { delta }) => s + delta, 0);
  const plafond = plafondDesActivites(h, cat);
  return { budget: Math.min(net, plafond ?? net), devoirElfique, ...(plafond !== undefined && { plafond }) };
}

/** La séquence des tirages est SA propre séquence (`purpose:'interlude'`, doctrine du slot #942 L1) :
 *  l'interlude ne s'ouvre jamais en combat, et aucun autre `purpose` hors-combat ne doit y fusionner. */
const INTERLUDE_PURPOSE = 'interlude' as const;

/** Étape à TABLE de l'Événement d'UN héros (dé à poser), sur la table `tableId`. Le dé NATUREL est celui du lookup : c'est
 *  ce que `perHero.evenement` persiste, avec la table. */
function eventStep(hero: Combatant, tableId: string, cat: Catalogue | undefined): CascadeStep {
  return {
    id: `interlude-event-${hero.id}`,
    kind: 'evenementDInterlude', actorId: hero.id, icon: 'navigation/des',
    label: t('step.evenement'),
    table: { tableId },
    stake: enjeuDuTirage(tableId, cat),
  };
}

/** L'étape de l'Événement de `hero` dans l'état `s`, jugée à son rang : le choix de sa table quand plus d'une s'offre
 *  (`tablesOffertes`, la sienne par défaut), sinon le tirage sur la sienne. ADE3 09 l.5 */
function etapeDeLEvenement(hero: Combatant, s: Jeu & Partial<CatalogueDeLaPartie>): CascadeStep {
  const [sienne, ...autres] = tablesOffertes(hero, s);
  const choix = autres.length ? choiceStep({
    id: `interlude-table-${hero.id}`, kind: 'tableDEvenement', actorId: hero.id, icon: 'navigation/des',
    label: t('entreprise.tableDEvenement'),
    options: [sienne, ...autres].map((tableId) => ({ key: tableId, label: dataLabel(tableDIntermede(tableId, catalogueDu(s)).label) })),
    defaultChoice: sienne,
  }) : undefined;
  return choix ?? eventStep(hero, sienne, s.catalogue);
}

/** Pousse, derrière ce que le dénouement d'un Événement a poussé, l'étape de l'Événement du premier participant qui n'en a
 *  pas tiré, dans l'ordre du groupe puis des détenus (`etapeDeLEvenement`), jugée au lieu du groupe et non à celui du bien en
 *  jeu (`InterludeState.bienEnJeu`) ; après le dernier, la première table du groupe à tirer (`tablesDuGroupe`). ADE3 09 l.5 ;
 *  DSLF 060 l.5 ; LSS 48 l.39 */
function pousserLeHerosSuivant(get: Get, set: Set): void {
  const etat = get();
  if (!etat.interlude) return;
  const { bienEnJeu: _, ...interlude } = etat.interlude;
  const suivant = herosDeLInterlude(etat).find((h) => !h.dead && interlude.perHero[h.id] && !interlude.perHero[h.id].evenement);
  const [table] = suivant ? [] : tablesDuGroupe({ ...etat, interlude });
  if (suivant) pushStep(set, etapeDeLEvenement(suivant, { ...etat, interlude }), INTERLUDE_PURPOSE);
  else if (table) pushStep(set, etapeDuGroupe(table, etat.catalogue), INTERLUDE_PURPOSE);
}

/** Étape à TABLE du groupe après les Événements (`tablesDuGroupe`), sans acteur. LSS 48 l.39-48 */
function etapeDuGroupe({ tableId, mod }: ReturnType<typeof tablesDuGroupe>[number], cat: Catalogue): CascadeStep {
  return {
    id: `interlude-groupe-${tableId}`,
    kind: 'tableDuGroupe', icon: 'navigation/des',
    label: dataLabel(tableDIntermede(tableId, cat).label),
    table: { tableId, mod, clamp: 'plage' },
    stake: enjeuDuTirage(tableId, cat),
  };
}

/** DÉNOUEMENT de l'étape `step` du groupe : la rangée tirée, jouée pour chacun des héros vivants, puis l'étape suivante.
 *  LSS 48 l.39-48 */
function denouerLaTableDuGroupe(get: Get, set: Set, { tableId }: { tableId: string }, tire: { id: string; die: number }): Applique {
  const itl = get().interlude;
  if (!itl) return [];
  set({ interlude: { ...itl, tablesTirees: [...(itl.tablesTirees ?? []), tableId] } });
  const rangee = garanti(tableDIntermede(tableId, get().catalogue).entries.find((r) => r.id === tire.id), tire.id, 'rangée de la table du groupe');
  const lignes = jouerLEvenement(get, set, rangee, herosDeLInterlude(get()).filter((h) => !h.dead));
  pousserLeHerosSuivant(get, set);
  return [entreeDeDonnee({ category: 'effectTableRows', id: tire.id }, { nature: 'rangeeCommune', jet: tire.die, libelle: dataLabel(rangee.label) }), ...lignes];
}

/** L'étape de l'Événement de l'établissement `bien` que tient `hero` : la rangée que rejoue une de ses marques
 *  (`MarqueDeSorte.suite`), sinon le tirage sur la table de sa sorte (`evenementDInterlude`). DSLF 060 l.5, l.51 */
function etapeDuBien(hero: Combatant, { ref, service }: ReturnType<typeof biensATirer>[number], cat: Catalogue): CascadeStep {
  const { table } = garanti(entreeDe('lieuxServices', service.kind.id, cat)?.evenementDInterlude, service.kind.id, 'Événement de la sorte');
  const suite = marquesActives(service).map((m) => marqueDeLaSorte(service.kind.id, m.id, cat)?.suite).find((x) => x !== undefined);
  return {
    id: ['interlude-bien', cleDuNoeud(ref), ...(service.tiragesDus ? [service.tiragesDus] : [])].join('-'),
    kind: 'evenementDuBien', actorId: hero.id, icon: 'navigation/des',
    label: t('step.evenementDuBien', { sorte: refLabel('lieuxServices', service.kind, undefined, cat) }),
    ...(suite === undefined ? { table: { tableId: table.id } } : {}),
    stake: enjeuDuTirage(table.id, cat),
    meta: { bien: ref, ...(suite === undefined ? {} : { rangeeDeSuite: suite }) },
  };
}

/** Les établissements que tient le héros `heroId` et dont un Événement reste à tirer : celui de l'interlude, ou, à échéances
 *  (`evenementDInterlude.tousLes`), chacun de ceux dus. DSLF 060 l.5 ; Salzenmund 65 l.95 */
const biensATirer = (s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string) => biensDesHeros(s).filter(({ ref, service, heroId: tenant }) => {
  const evenement = tenant === heroId ? entreeDe('lieuxServices', service.kind.id, catalogueDu(s))?.evenementDInterlude : undefined;
  return !!evenement && (evenement.tousLes ? (service.tiragesDus ?? 0) > 0 : !s.interlude?.biensTires?.includes(cleDuNoeud(ref)));
});

/** Pousse l'étape de l'exploitation du bien `bien` de `hero` : le dé d'un de ses comptes, sinon son règlement. Salzenmund 65 l.74-90 */
function pousserLExploitation(set: Set, hero: Combatant, { ref, service }: ReturnType<typeof biensDesHeros>[number], cat: Catalogue): void {
  const de = deDeLExploitation(service, cat);
  const commun = { kind: EXPLOITATION, actorId: hero.id, icon: 'ressource/bourse', label: t('step.exploitationDuBien', { sorte: refLabel('lieuxServices', service.kind, undefined, cat) }) } as const;
  if (!de) return pushStep(set, { ...commun, id: `interlude-exploitation-${cleDuNoeud(ref)}`, meta: { bien: ref } }, INTERLUDE_PURPOSE);
  pushDie(set, { ...commun, id: `interlude-exploitation-${cleDuNoeud(ref)}-${de.rang}`, spec: de.spec, worldOwner: true, meta: { bien: ref, compte: de.rang, heroId: hero.id } }, INTERLUDE_PURPOSE);
}

/** L'étape de l'évolution du Contact `c` de `hero`, tirée sur la table de sa sorte. DSLF 053 l.9 */
function etapeDuContact(hero: Combatant, c: Contact, s: Jeu & Partial<CatalogueDeLaPartie>): CascadeStep {
  const { evenementDInterlude: { table }, id } = sorteDuContact(s, c);
  return {
    id: `interlude-contact-${cleDuContact(hero.id, c)}-${c.suiviJusqua}`,
    kind: 'evolutionDuContact', actorId: hero.id, icon: 'navigation/des',
    label: t('step.evolutionDuContact', { sorte: refLabel('contacts', { id }, undefined, catalogueDu(s)), lieu: nomDuLieu(s.worldMap, c.lieu) }),
    table: { tableId: table.id },
    stake: enjeuDuTirage(table.id, catalogueDu(s)),
    meta: { contact: { sorte: c.sorte, lieu: c.lieu } },
  };
}

/** Dénoue l'évolution du Contact `ref` de `hero` : la rangée `rangee` se joue pour lui, telle que la geôle la laisse
 *  à un détenu (`rangeeEnGeole`), le Contact mis en jeu (`InterludeState.contactEnJeu`) jusqu'à la suivante ; sans effet sur
 *  un Contact que l'évolution précédente a éloigné ou perdu. DSLF 053 l.9 */
function denouerLEvolutionDuContact(get: Get, set: Set, hero: Combatant, ref: RefDeContact, rangee: ReturnType<typeof rangeesNommees>[number]['rangee']): Applique {
  if (!get().interlude) return [];
  if (!membreParId(get(), hero.id)?.contacts?.some((c) => memeContact(c, ref) && contactPresent(c, get().gameTime))) {
    pousserLEvenementSuivant(get, set, hero);
    return [];
  }
  const { bienEnJeu: _, ...itl } = get().interlude!;
  set({ interlude: { ...itl, contactEnJeu: ref, contactsTires: [...(itl.contactsTires ?? []), cleDuContact(hero.id, ref)] } });
  ecrireLeContact(get, set, hero.id, ref, (c) => contactSuivi(c, get().gameTime));
  const lignes = jouerLEvenement(get, set, rangee, [hero]);
  pousserLEvenementSuivant(get, set, hero);
  return [entreeDeDonnee({ category: 'effectTableRows', id: rangee.id }, { nature: 'evenementDuHeros', nom: refLabel('contacts', { id: ref.sorte }, undefined, get().catalogue) }), ...lignes];
}

/** Pousse, derrière ce qu'un Événement de `hero` a poussé, les comptes du premier de ses établissements qui en a à régler
 *  (`pousserLExploitation`), sinon l'Événement du premier à qui il en reste un (`etapeDuBien`), sinon l'évolution du premier
 *  de ses Contacts qui ne l'a pas tirée (`etapeDuContact`), sinon l'Événement du héros suivant (`pousserLeHerosSuivant`).
 *  DSLF 053 l.9 ; DSLF 060 l.5 ; Salzenmund 65 l.74-95 */
function pousserLEvenementSuivant(get: Get, set: Set, hero: Combatant): void {
  const aRegler = biensDesHeros(get()).find((b) => b.heroId === hero.id && b.service.exploitation);
  if (aRegler) return pousserLExploitation(set, hero, aRegler, get().catalogue);
  const [bien] = biensATirer(get(), hero.id);
  const contact = bien ? undefined : contactsATirer(get(), garanti(membreParId(get(), hero.id), hero.id, 'héros de l’interlude'))[0];
  if (bien) pushStep(set, etapeDuBien(hero, bien, get().catalogue), INTERLUDE_PURPOSE);
  else if (contact) pushStep(set, etapeDuContact(hero, contact, get()), INTERLUDE_PURPOSE);
  else pousserLeHerosSuivant(get, set);
}

/** Dénoue l'Événement de l'établissement `bien` de `hero` : la rangée `rangee` se joue pour lui, l'établissement mis en jeu
 *  (`InterludeState.bienEnJeu`) jusqu'à l'Événement suivant. DSLF 060 l.5 */
function denouerLEvenementDuBien(get: Get, set: Set, hero: Combatant, bien: RefDeLieu, rangee: ReturnType<typeof rangeesNommees>[number]['rangee']): Applique {
  const itl = get().interlude;
  const service = etablissementDe(get().worldMap, bien);
  if (!itl) return [];
  set({ interlude: { ...itl, bienEnJeu: bien, biensTires: [...(itl.biensTires ?? []), cleDuNoeud(bien)] } });
  if (service?.tiragesDus) ecrireLEtablissement(get, set, bien, ({ tiragesDus = 1, ...sans }) => (tiragesDus > 1 ? { ...sans, tiragesDus: tiragesDus - 1 } : sans));
  const lignes = service ? jouerLaRangee(get, set, rangee, [hero], 'chaqueHeros') : [];
  pousserLEvenementSuivant(get, set, hero);
  return service ? [entreeDeDonnee({ category: 'effectTableRows', id: rangee.id }, { nature: 'evenementDuHeros', nom: refLabel('lieuxServices', service.kind, undefined, get().catalogue) }), ...lignes] : [];
}

/** Étape à TABLE de l'événement RÉGIONAL, sans acteur (résolue d'office, comme `purseStep`), avant celles des héros.
 *  CRB 044 l.21-22 ; CRB 046 l.5 */
function regionalStep(tableId: string, cat: Catalogue): CascadeStep {
  return {
    id: 'interlude-regional',
    kind: 'evenementRegional', icon: 'navigation/des',
    label: t('step.evenementRegional'),
    table: { tableId },
    stake: enjeuDuTirage(tableId, cat),
  };
}

/** L'événement régional à tirer pour les héros vivants `party` dans l'état `s` : la table régionale du premier modèle qui
 *  en porte une, et les héros dont le modèle la porte ; `undefined` si aucun n'en porte, ou si une table la remplace
 *  (`tableQuiRemplace`), tirée une fois par héros, ou si le jeu n'en tire aucun (`ReglageDuTour.sansEvenements`). CRB 046 l.5 ; Lustria 86 l.5 ; Lustria 87 l.7 */
function regionalDe(party: readonly Combatant[], s: Jeu & Partial<CatalogueDeLaPartie>): { tableId: string; heros: string[] } | undefined {
  const tableId = party.map((h) => modeleDe(h).intermede.tableRegionale).find((x) => x !== undefined);
  const cat = catalogueDu(s);
  if (!tableId || s.reglageDuTour?.sansEvenements || tableQuiRemplace(collectionDuCatalogue('effectTables', cat), tableId, conditionCtxDe(s), cat)) return undefined;
  return { tableId, heros: party.filter((h) => modeleDe(h).intermede.tableRegionale === tableId).map((h) => h.id) };
}

/** Étape à TABLE de l'expédition `o` que `hero` a financée : 1d100 + sa mise, le total au-delà de la table lu sur sa
 *  dernière rangée. Lustria 88 l.78-87 */
function etapeDeLExpedition(hero: Combatant, o: { table: string; mise: number }): CascadeStep {
  return {
    id: `interlude-expedition-${hero.id}`,
    kind: 'expeditionFinancee', actorId: hero.id, icon: 'navigation/des',
    label: t('step.expeditionFinancee'),
    table: { tableId: o.table, mod: o.mise, clamp: 'plage' },
  };
}

/** Étape de l'effet différé `o` que porte `hero`, `rang` son rang dans la file : son Flow est la suite de l'étape, joué
 *  sous lui et sous le libellé de son lot. MyEdO/game#7489 */
function etapeDeLEffetDiffere(hero: Combatant, { flow, label }: Extract<Jeu['pendingOrders'][number], { genre: 'differe' }>, rang: number): CascadeStep {
  return {
    id: `interlude-differe-${hero.id}-${rang}`,
    kind: 'effetDiffere', actorId: hero.id, icon: 'interface/attendre',
    label: dataLabel(label),
    meta: { apresSuite: [{ verbe: 'reprendreFlow', flow, label, porteur: { heroId: hero.id } }] },
  };
}

/** Le PNJ `id` d'un exécutant payé, aux dés de `des`, à sa carrière sous l'édition de la partie, qui le nomme. MyEdO/game#7489 */
const executantDe = (executant: ConfierUneActivite['executant'], id: string, des: SourceDeDes, cat: Catalogue): Combatant =>
  pnjSansCase(porteurDeLExecutant(executant, cat), id, metierDeLaPersonne(executant, undefined, cat), des, cat);

/** Pourquoi l'employeur `heroId` ne confie pas l'Activité de `e` : absent du groupe, Activité hors de l'interlude ou de son
 *  édition (`offertASonEdition`), qui ne se confie pas (`fautesDeLActiviteConfiee`) ou qui lui est réservée, Test que l'exécutant ne peut tenter.
 *  PUR. CRB 116 l.3-35 ; LDB 09 l.30 ; MyEdO/game#7489 */
export function refusDeConfier(s: Jeu & Partial<CatalogueDeLaPartie>, heroId: string | undefined, e: ConfierUneActivite): RaisonDuRefus | null {
  const cat = catalogueDu(s);
  const h = s.party.find((x) => x.id === heroId);
  if (!h) return { motif: 'aucuneCible' };
  const def = garanti(activityById(e.activite.id, cat), e.activite.id, 'Activité confiée');
  const ouverte = activitiesFor('interlude', cat).some((a) => a.id === def.id) && offertASonEdition(def, cleDeProgression(h), cat);
  const confie = def.flow && testConfie(def.flow);
  if (!ouverte || !confie || fautesDeLActiviteConfiee(e, cat).length) return { motif: 'activiteFermee', activite: dataLabel(def.label) };
  const acces = refusDAccesDuPreneur(s, def, h);
  if (acces) return acces;
  const executant = executantDe(e.executant, def.id, sourceDeLaGraine, cat);
  const { skill } = confie.test;
  return skill && !peutTenter(executant, { skill }, cat) ? refusNePeutTenter(executant, { skill }) : null;
}

/** Le travail qu'un héros paie à un employé : mener une Activité à sa place, ou l'y aider. HOW 02 l.17 */
type TravailPaye = ConfierUneActivite | SeFaireAider;

/** Ouvre le travail `travail` que `heroId` paie, `label` le libellé du Flow qui le porte : la Conscience professionnelle de
 *  l'employé se tire d'abord, en silence ou par le dé du MJ (`conscienceEnSilence`), sous sa règle optionnelle, puis il le
 *  fait (`travaillerSelonSaConscience`).
 *  HOW 02 l.17 ; AA 09 l.454 ; MyEdO/game#7489 */
export function ouvrirLeTravailPaye(get: Get, set: Set, travail: TravailPaye, heroId: string, label: string): void {
  const cat = get().catalogue;
  if (!regle(CONSCIENCE_PROFESSIONNELLE, cat)) return faireLeTravailPaye(get, set, { travail, flowLabel: label, flowPorteur: { heroId } });
  const meta: CascadeStepMeta = { differeLaSuite: true, travail, flowLabel: label, flowPorteur: { heroId } };
  const jet = conscienceEnSilence(get);
  if (jet !== undefined) return travaillerSelonSaConscience(get, set, meta, jet);
  pushDie(set, {
    id: 'interlude-conscience', kind: CONSCIENCE_DE_L_EXECUTANT, actorId: heroId, icon: 'navigation/des', worldOwner: true, auMJ: true,
    label: t('gages.conscience.de', { name: nomDeLEmploye(travail, cat) }),
    spec: effectTableDie(CONSCIENCE_PROFESSIONNELLE, cat), meta,
  }, INTERLUDE_PURPOSE);
}

/** La carrière de l'employé du travail `travail`, qui le nomme. */
const carriereDeLEmploye = (travail: TravailPaye) => (travail.type === 'seFaireAider' ? travail.carriere : travail.executant.carriere);
const nomDeLEmploye = (travail: TravailPaye, cat: Catalogue): PlayerText => refLabel('careers', carriereDeLEmploye(travail), undefined, cat);

/** La Conscience professionnelle tirée au dé `jet` pour l'employé du travail payé que porte `meta` : absent, il a disparu ;
 *  bâclé sans l'ordre de l'employeur, celui-ci teste son Commandement ; bâclé sans sa présence, il l'est quand l'employeur le confie ;
 *  sinon l'employé le fait. AA 09 l.450-471 */
function travaillerSelonSaConscience(get: Get, set: Set, meta: CascadeStepMeta, jet: number): void {
  const cat = get().catalogue;
  const travail = garanti(meta.travail, 'travail', 'travail payé');
  const nom = nomDeLEmploye(travail, cat);
  const { rangee, dite } = conscienceTiree(cat, jet, nom);
  const conscience = conscienceDe(rangee, cat);
  const bacle = conscience?.bacle;
  get().ecrireAuJournal([dite, ...(conscience?.absent ? [entreeDeDonnee({ category: 'careers', id: carriereDeLEmploye(travail).id }, { nature: 'employeDisparu' })] : [])]);
  if (bacle?.ordre) {
    openRoll(get, set, {
      side: { actorId: garanti(meta.flowPorteur?.heroId, travail.type, 'employeur') }, actionLabel: t('gages.ordre', { name: nom }), test: COMMANDEMENT, difficulty: bacle.ordre,
      stake: combatStakeRef('travail-bacle', undefined, cat),
    }, ORDRE_A_L_EXECUTANT, { ...meta, malus: bacle.mod });
  } else if (!conscience?.absent) faireLeTravailPaye(get, set, meta, travail.type === 'seFaireAider' ? undefined : bacle?.mod);
}

/** L'employé fait le travail payé que porte `meta`, au modificateur `malus` quand il le bâcle : il mène l'Activité
 *  (`jouerLActiviteConfiee`), ou son aide se joue, perdue s'il la bâcle. HOW 02 l.17 ; AA 09 l.467-470 */
function faireLeTravailPaye(get: Get, set: Set, { travail, flowLabel, flowPorteur }: CascadeStepMeta, malus?: number): void {
  const e = garanti(travail, 'travail', 'travail payé');
  const heroId = garanti(flowPorteur?.heroId, e.type, 'employeur');
  if (e.type === 'confierUneActivite') jouerLActiviteConfiee(get, set, e, heroId, garanti(flowLabel, e.type, 'libellé du Flow'), malus);
  else if (malus === undefined) jouerFlowEntier(runFlow(get, set, e.aide, flowLabel, flowPorteur));
}

/** Fait naître l'exécutant de l'Effet `effet`, puis en ouvre le Test (`jeterLActiviteConfiee`), au modificateur `malus` du
 *  travail qu'il bâcle. HOW 02 l.17 ; AA 09 l.467-470 ; MyEdO/game#7489 */
function jouerLActiviteConfiee(get: Get, set: Set, effet: ConfierUneActivite, heroId: string, label: string, malus?: number): void {
  const id = idDansLaSequence(get, 'activiteConfiee', INTERLUDE_PURPOSE);
  ouvrirLesNaissancesPuis(get, set, { individus: [{ id: `${id}-executant`, porteur: porteurDeLExecutant(effet.executant, get().catalogue), sansBourse: true }] },
    { verbe: 'jeterLActiviteConfiee', id, effet, heroId, label, ...(malus ? { malus } : {}) });
}

/** Pose le Test de l'Activité confiée `c`, l'exécutant né aux faces tombées (`Cloture`) : une étape de l'interlude, jetée
 *  par l'exécutant, sa Difficulté jugée sur lui, porteuse de la suite (`differeLaSuite`), ou, secret, le tire et joue sa
 *  suite (`tirerEnSecret`). MyEdO/game#7489 */
function jeterLActiviteConfiee(get: Get, set: Set, { id, effet: { activite, executant, cible, revers }, heroId, label, malus, faces }: Extract<Cloture, { verbe: 'jeterLActiviteConfiee' }>): void {
  const cat = get().catalogue;
  const def = garanti(activityById(activite.id, cat), activite.id, 'Activité confiée');
  const cc = conditionCtxDe(get());
  const ici = lieuDuGroupe(get());
  const flow = garanti(testConfie(flowDeLActivite({ ...def, flow: garanti(def.flow, def.id, 'Flow de l’Activité confiée') }, undefined, undefined, { ...(ici ? { taille: tailleDuLieu(ici, cc) } : {}), ...(cible ? { designee: nommerLaCible(get(), cible) } : {}) })), def.id, 'Test de l’Activité confiée');
  const { test } = flow;
  const actor = executantDe(executant, `${id}-executant`, sourceAuxFaces(new Map(Object.entries(faces))).des, cat);
  const sien = ccDuTesteur(cc, actor, cat);
  const decision = resoudreFlowTest(test, { cc: sien, sujet: actor, catalogue: cat });
  const suite = (branche: Flow): Flow => structuredClone({ kind: 'sequence', etapes: [branche, ...(revers ? [revers] : [])] });
  if (!decision.joue) return;
  const ligne = {
    test: { ...decision.sujet, sense: test.sense, modificateurs: test.modificateurs, monde: cc.monde }, ...surLeDRDuJeteur(test, sien, cat),
    ...(malus ? { surLaCible: [{ label: libelleDeValeur(effetDurableSchema, 'travail-bacle'), value: malus, famille: 'jet' as const, ref: { category: 'reglesOptionnelles', id: CONSCIENCE_PROFESSIONNELLE } }] } : {}),
  };
  if (test.secret) {
    const teste = designeGaranti(decision.sujet, actor.id);
    get().ecrireAuJournal(entreeDuJetCache(nomDe(actor), teste));
    const reussi = tirerEnSecret({ porteur: actor.id, teste, ...contexteDuJet(test) }, cibleDe(rollLine({ ...ligne, actor, difficulty: decision.difficulty }, cat)), test.requireSL ?? 0, cat);
    return jouerFlowEntier(runFlow(get, set, suite(reussi ? flow.reussite : flow.echec), label, { heroId }));
  }
  const etape = monoStep({
    id, kind: 'activiteConfiee', label: stepDetail(dataLabel(def.label), dataLabel(actor.label)), icon: def.icon, actor, difficulty: decision.difficulty,
    ligne,
    stake: test.stake, ...(test.requireSL ? { requireSL: test.requireSL } : {}),
    meta: {
      differeLaSuite: true, source: { kind: 'activite', id: def.id }, onSuccess: suite(flow.reussite), onFail: suite(flow.echec), flowLabel: label, flowPorteur: { heroId },
    },
  }, cat);
  if (etape) pushStep(set, etape, INTERLUDE_PURPOSE);
}

/** Joue pour l'employeur la branche du verdict de l'exécutant, puis le revers, au DR et à la Maladresse de son jet.
 *  HOW 09 l.7-11 ; LDB 12 l.92-112 */
const appliquerLActiviteConfiee: CascadeApplier = (get, set, { result, requireSL, meta }) => {
  if (!result) return;
  const issue = issueDeTest(result, { requis: requireSL ?? 0 }, get().catalogue);
  jouerFlowEntier(runFlow(get, set, (issue.reussi ? meta?.onSuccess : meta?.onFail) ?? EMPTY_FLOW, meta?.flowLabel, meta?.flowPorteur, issue));
  return { applique: [] };
};

/** L'issue de l'expédition de l'étape `step` pour `hero` : la rangée tirée, sa mise liée (`{tire:'mise'}`), jouée sur
 *  lui. Lustria 88 l.78-87 */
function appliquerLExpedition(get: Get, set: Set, step: CascadeStep, hero: Combatant | undefined): Applique | undefined {
  const tire = step.table?.result;
  if (!tire || !hero || !step.table) return undefined;
  const mise = garanti(step.table.mod, step.id, 'mise de l’expédition');
  const rangee = garanti(findEffectTableById(step.table.tableId, get().catalogue).entries.find((r) => r.id === tire.id), tire.id, 'rangée d’expédition');
  const { ops } = lierLesTirages({ mise: { tire: 'mise', de: mise }, ops: rangee.ops }, () => mise);
  return jouerLaRangee(get, set, { ...rangee, ops }, [hero], 'chaqueHeros');
}

/** Étape de la suite d'un Événement d'Entreprise (`Entreprise.suites`) : la rangée `rangee` jouée pour `hero` à son
 *  rang (`suiteDEvenement`). ADE3 11 l.27 ; ADE3 12 l.39 ; ADE3 15 l.27 ; ADE3 16 l.29 ; ADE3 18 l.31 ; ADE3 19 l.33 */
function etapeDeLaSuite(hero: Combatant, rangee: string, label = t('step.suiteDEvenement')): CascadeStep {
  return {
    id: `interlude-suite-${hero.id}-${rangee}`,
    kind: 'suiteDEvenement', actorId: hero.id, icon: 'navigation/des',
    label,
    meta: { rangeeDeSuite: rangee },
  };
}

/** Les étapes des visites que valent aux `participants` les griefs de leurs objets (`visitesDesGriefs`) : la première rangée
 *  de la table de la visite, jouée comme une suite. ADE II 04 l.160, l.361 */
const etapesDesVisites = (participants: readonly Combatant[], cat: Catalogue): CascadeStep[] =>
  visitesDesGriefs(participants, cat).map(({ hero, visite }) => {
    const table = findEffectTableById(visite, cat);
    return etapeDeLaSuite(hero, garanti(table.entries[0]?.id, visite, 'première rangée de la visite'), dataLabel(table.label));
  });

/** Les étapes où chaque participant renomme la Cible des Qualités `cibleRenommable` de ses objets, tous les exemplaires de
 *  l'une ensemble, parmi ses Rancunes de sang (`ciblesDeRancune`), quand il n'en tient plus contre elle ; la garder est le
 *  choix par défaut. DPG 34 l.53 */
const etapesDesCiblesARenommer = (get: Get, participants: readonly Combatant[], cat: Catalogue): CascadeStep[] =>
  participants.flatMap((h) => (h.items ?? []).flatMap((it) => {
    const cibles = new Map((it.qualities ?? []).flatMap((q) => (q.arg !== undefined && entreeDe('qualities', q.id, cat)?.capabilities?.cibleRenommable ? [[refKey(q.id, q.arg), { id: q.id, arg: q.arg }] as const] : [])));
    return [...cibles].flatMap(([cle, { id, arg }]) => {
      const actuelle = garanti(ciblePsyLue(arg, cat), arg, 'Cible de la Qualité'), rancunes = ciblesDeRancune(h, cat);
      if (!rancunes.length || rancunes.includes(actuelle)) return [];
      return choiceStep({
        id: `interlude-cible-${it.uid}-${cle}`,
        kind: 'cibleRenommee', actorId: h.id, icon: 'mecanique/psychologie',
        label: t('step.cibleRenommee', { name: nomDe(h), objet: itemLabel(it, cat) }),
        options: [actuelle, ...rancunes].map((cible) => ({ key: cible, label: libelleDeCible(cible, nomDIndividu(get()), cat) })),
        defaultChoice: actuelle,
        meta: { cibleARenommer: { uid: it.uid, id, arg } },
      }) ?? [];
    });
  }));

/** Les étapes des suites que les Entreprises gardent pour l'interlude qui s'ouvre (`quand`), chacune retirée de son
 *  Entreprise, hors `chaqueInterlude` : jouée pour son tireur s'il est des `participants`, sinon, hors `duTireur`, pour
 *  l'investisseur que désigne `porteurDuPalier` ; sans porteur, elle ne se joue pas. ADE3 09 l.31 ; ADE3 11 l.27 ; ADE3 12 l.39 ; ADE3 15 l.27 ;
 *  ADE3 16 l.29 ; ADE3 19 l.33 */
function etapesDesSuites(get: Get, set: Set, participants: readonly Combatant[]): CascadeStep[] {
  return etablissementsDEntreprise(get()).flatMap((ref) => {
    const suites = (entrepriseDe(get(), ref)?.suites ?? []).flatMap((x) => ('quand' in x ? [x] : []));
    if (!suites.length) return [];
    const palier = participants.find((h) => h.id === porteurDuPalier(get(), ref, participants));
    ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, ref, (e) => entrepriseSansSuites(e, (x) => 'quand' in x && x.quand === 'interludeSuivant')));
    return suites.flatMap((x) => {
      const porteur = participants.find((h) => h.id === x.heroId) ?? ('duTireur' in x ? undefined : palier);
      return porteur ? [etapeDeLaSuite(porteur, x.rangee)] : [];
    });
  });
}

/** Étape FINALE de la séquence : le dénouement de GROUPE (bourses), après TOUS les dénouements par
 *  héros (`pertesDArgentDuTirage`). */
function purseStep(): CascadeStep {
  return {
    id: 'interlude-purse',
    kind: 'bourseDInterlude', icon: 'ressource/bourse',
    label: t('step.bourseDInterlude'),
  };
}

/** Une commande passée au comptoir : un article, ou un ouvrage. */
type CommandeASolder = Extract<Jeu['pendingOrders'][number], { genre: 'commande' | 'ouvrage' }>;

/** Les `commandes` passées au comptoir prennent à l'interlude ouvert les Activités qu'elles doivent (`aSolder`) à qui les a passées, autant qu'il lui en reste ; les
 *  autres attendent le prochain. Rend celles qui n'en doivent plus. MyEdO/game#7875 */
function solderLesCommandes(get: Get, set: Set, commandes: readonly CommandeASolder[]): CommandeASolder[] {
  const cat = get().catalogue;
  return commandes.flatMap((o): CommandeASolder[] => {
    const h = garanti(herosDeLInterlude(get()).find((x) => x.id === o.heroId), o.heroId, 'commanditaire');
    const { id } = o.genre === 'commande' ? activiteDeLEdition(h, 'commande', cat) : garanti(activiteDOuvrage(h, cat), h.id, 'Activité de l’ouvrage commandé');
    let du = o.aSolder ?? 0;
    for (; du > 0 && activitesNettes(get(), h.id) >= coutDeLActivite(get(), h.id, { id }); du--) depenserDesActivites(get, set, h.id, { id });
    const { aSolder: _, ...soldee } = o;
    mettreEnAttente(set, du ? { ...o, aSolder: du } : soldee);
    return du ? [] : [soldee];
  });
}

/** Pourquoi l'interlude ne s'ouvre pas : option éteinte (LDB 21 l.108), en combat, déjà ouvert, ou aucun héros vivant ;
 *  `null` s'il s'ouvre. Le verdict de l'effet `interlude`. PUR. */
export function refusDeLInterlude(s: Pick<Jeu, 'battle' | 'interlude'> & EtatDesParticipants & Partial<CatalogueDeLaPartie>): RaisonDuRefus | null {
  if (!regle('interlude-actif', catalogueDu(s))) return { motif: 'regleEteinte', regle: { id: 'interlude-actif' } };
  if (s.battle) return { motif: 'enCombat', effet: 'interlude' };
  if (s.interlude) return { motif: 'interludeDejaOuvert' };
  return herosDeLInterlude(s).some((h) => !h.dead) ? null : { motif: 'sansHerosVivant' };
}

/** Ouvre l'interlude : événements tirés et appliqués, commandes livrées, écran dédié ; refusé (`refusDeLInterlude`),
 *  il ne dit au journal que le combat. */
export function ouvrirLInterlude(get: Get, set: Set, weeks = 1): void {
  const etat = get();
  const cat = etat.catalogue;
  const refus = refusDeLInterlude(etat);
  if (refus) return void (refus.motif === 'enCombat' && get().ecrireAuJournal(entreeDeRefus(refus)));
  terminerLaSeance(get, set); // CRB 076 l.73 (maison, `moment-de-seance`)
  const w = Math.max(1, Math.floor(weeks));
  get().ecrireAuJournal(entreeDeJalon({ flux: 'interlude', moment: 'ouverture', semaines: w }));
  // CRB 044 l.25 ; CRB 101 l.13
  for (const { entree, compagnie } of reglerLesGages(get, set, dayIndex(periodeDeLInterlude(etat.gameTime, w, cat).reprise))) get().ecrireAuJournal(entree, compagnie);
  const lines: EntreeDuJournal[] = [];
  const party = herosDeLInterlude(get()).filter((h) => !h.dead);
  // L'aventure qui vient de s'achever purge ses effets « pour la prochaine aventure »
  // (LDB 23 l.209/218/234 — statusMod de Réputation, jetons d'inversion) : cet interlude EST la borne de fin.
  // (Journalise ses propres lignes — pas de double comptage dans `lines`.)
  purgeAdventureEffects(get, set);
  // ADE3 09 l.15, l.115
  ecrireLesEntreprises(get, set, (es) => entreprisesPurgees(es, 'aventure'));
  lines.push(...rendreLesBetesGueries(get, set)); // LSS 41 l.45
  // DSLF 060
  userLesMarques(get, set, 'aventure');
  // ADE3 06 l.42 ; ADE3 10 l.25
  for (const ref of etablissementsDEntreprise(get())) lines.push(...compterLesPertes(get, set, ref), ...amenager(get, set, ref), ...entretenirLesBiens(get, set, ref));
  // HEPG 16 l.15
  const recalculs: BuiltCascadeStep[] = [];
  for (const h of herosPlaces(get())) {
    if (!h.dead) lines.push(...reglerLesJaugesDe(h, etat.gameTime, (de) => pousseSi(recalculs, etapeDuRecalcul(`${de.kind}-${h.id}-${recalculs.length}`, h.id, de)), cat, 'aventure'));
  }
  for (const h of herosPlaces(get())) lines.push(...perdreLesConcoctions(h, cat));
  // Lustria 87 l.15
  lines.push(...tomberLesRuines(get, set));
  const blesses = membresDeLaCompagnieDuGroupe(get()).filter((h) => !h.dead && modeleDe(h).intermede.soinComplet && h.wounds.current < h.wounds.max);
  for (const h of blesses) applyHealWounds(h, h.wounds.max - h.wounds.current, lines, {}, cat); // CRB 044 l.19 ; CRB 101 l.17
  // Passer commande (LDB 23 l.182) : « L'objet sera achevé après votre prochaine aventure » —
  // les commandes du cycle précédent sont livrées à l'ouverture de CET interlude.
  const livraisons: CascadeStep[] = [];
  const expeditions: CascadeStep[] = [];
  const enAttente: Jeu['pendingOrders'] = [];
  const aSolder: CommandeASolder[] = [];
  const estEchu = (o: Extract<CommandeASolder, { genre: 'ouvrage' }>) => o.pretLe <= dayIndex(etat.gameTime);
  const achever = ({ heroId, objet, commande }: Extract<CommandeASolder, { genre: 'ouvrage' }>) =>
    commande && livraisons.push(...etapesDeLaCommande(heroId, objet, commande.artisans, sourceAuxFaces(new Map(Object.entries(commande.faces))).des, cat));
  const unitesLivrees: { hero: Combatant; unit: UniteVendue; source: SourceDuFait }[] = [];
  const differes: CascadeStep[] = [];
  for (const [rang, o] of (get().pendingOrders ?? []).entries()) {
    const hero = party.find((h) => h.id === o.heroId);
    if (o.genre === 'differe') { // MyEdO/game#7489
      const place = placeDuHeros(get(), o.heroId);
      if (place?.ou === 'reserve' && !place.heros.dead) enAttente.push(o);
      else if (o.cancelFlag && etat.flags[o.cancelFlag]) continue;
      else if (hero) differes.push(etapeDeLEffetDiffere(hero, o, rang));
      else lines.push(entreeDeConsequencePerdue({ libelle: dataLabel(o.label) }, 'cible'));
      continue;
    }
    if (o.genre === 'ouvrage') { // ADE II 04 l.102, l.111
      if (hero && o.aSolder) { aSolder.push(o); continue; }
      const echu = hero && estEchu(o);
      if (echu && !o.commande) lines.push(recevoirLOuvrage(hero, o.objet, { kind: 'activite', id: creationDArtefact(cat).produitFini.id }, cat));
      else enAttente.push(o);
      if (echu) achever(o);
      continue;
    }
    if (o.genre === 'expedition') {
      if (hero) expeditions.push(etapeDeLExpedition(hero, o));
      continue;
    }
    if (!hero) continue;
    if (o.aSolder) { aSolder.push(o); continue; }
    const source = { entite: { kind: 'activite', id: activiteDeLEdition(hero, 'commande', cat).id } } as const;
    const unit = catalogEntryOf(o.articleId, cat)?.unit;
    if (unit) { unitesLivrees.push({ hero, unit, source }); continue; }
    const ne = objetDeLArticle(o.articleId, get().forgerUnId, contexteDeNaissanceDObjet(hero, cat), undefined, cat);
    if (ne) {
      const it = ecrireLeGrimoire(ne, jetsDeLIdentite(ne.uid), cat);
      recevoirLObjet(hero, it, cat);
      lines.push(entreeDeFait(hero, faitDePossession(hero, objetPossede(it, cat), unitesDeLObjet(it)), source));
    }
  }
  const perHero: Record<string, InterludeHeroState> = {};
  for (const h of party) {
    const refus = activitesHorsAccueil(h, get());
    const permises = refus?.activites;
    const { budget: left, devoirElfique: elfDuty, plafond } = budgetDActivites(h, w, permises, cat);
    if (refus) lines.push(entreeDeDonnee({ category: 'factions', id: refus.faction }, { nature: 'accueilRefuse', nom: nomDe(h), ...(refus.activites.length && { exceptions: true }) }));
    perHero[h.id] = { left, granted: left, revenueBrass: 0, ...(permises && { activitesPermises: permises }), ...(elfDuty && { elfDuty }), ...(plafond !== undefined && { plafond }) };
    if (elfDuty) lines.push(entreeDeFait(h, { genre: 'activites', cible: h.id, camp: campOf(h), valeur: -1 }, { entite: modeleDe(h).intermede.devoirElfique.source })); // LDB 23 l.54-56 ; CRB 048 l.35
    for (const { delta, entite } of activitesPassives(h, cat)) lines.push(entreeDeFait(h, { genre: 'activites', cible: h.id, camp: campOf(h), valeur: delta }, entite && { entite })); // DPG 34 l.243
  }
  const regional = regionalDe(party, get());
  set({ interlude: { weeks: w, phase: 'tirage', perHero, ...(regional ? { regional } : {}) }, bank: get().bank ?? [], pendingOrders: enAttente, screen: 'interlude', compagnies: ecrireActeur(get(), blesses.map((h) => h.id), (h) => h).compagnies });
  for (const o of solderLesCommandes(get, set, aSolder)) if (o.genre === 'ouvrage' && estEchu(o)) achever(o);
  lines.push(...jouerLesSejours(get, set));
  for (const l of lines) get().ecrireAuJournal(l);
  // Le dé d'Événement de CHAQUE héros est une étape à TABLE, poussée NON RÉSOLUE (#1426) : aucun
  // effet ne lui est appliqué avant que SON dé ne tombe, et il tombe au RANG de l'étape (jamais à
  // l'appel). Ce qu'il advient de l'étape appartient au socle (`cascade.poserLeCurseur`) : une
  // fenêtre pour le siège qui tient le héros, une résolution d'office si nul siège ne le tient — et
  // l'option « Dés fixés » n'y ajoute que la POSE. L'événement régional ouvre la séquence (CRB 044 l.21-22), le
  // dénouement de GROUPE la ferme. Seule l'étape du premier héros s'ouvre ici : celle de chaque suivant se juge à son
  // rang, poussée par le dénouement du précédent (`pousserLeHerosSuivant`, ADE3 09 l.5).
  const [premier] = party;
  const suites = [...etapesDesSuites(get, set, party), ...etapesDesVisites(party, cat), ...etapesDesCiblesARenommer(get, party, cat)];
  const steps: CascadeStep[] = [...recalculs, ...livraisons, ...expeditions, ...differes, ...(regional ? [regionalStep(regional.tableId, cat)] : []), ...suites, ...(premier && !get().reglageDuTour?.sansEvenements ? [etapeDeLEvenement(premier, get())] : [])];
  // Une période où rien ne se tire n'ouvre aucune fenêtre. MyEdO/game#7875
  if (steps.length || unitesLivrees.length) startCascade(get, set, { title: msg('if.drawTitle'), icon: 'navigation/des', purpose: INTERLUDE_PURPOSE, steps: [...steps, purseStep()] });
  else get().ecrireAuJournal(finishInterludeDraw(get, set));
  // Le dé de ce que la vente a appris à l'animal s'ajoute à la séquence ouverte (`resoudreLeDressage`). ADE3 69 l.13
  for (const { hero, unit, source } of unitesLivrees) {
    const { uid, appris } = livrerLUnite(get, set, unit, hero.id, INTERLUDE_PURPOSE);
    const nom = dataLabel(garanti(catalogEntryOf(cleDeLUnite(unit), cat), unit.id, 'unité livrée').label);
    for (const e of [entreeDeFait(hero, faitDePossession(hero, { possession: { id: uid, nom } }, 1), source), ...appris]) get().ecrireAuJournal(e);
  }
  set(touchActors(get()));
}

/** Les séjours que vaut l'interlude ouvert au lieu où se tient le groupe : pour chaque établissement bâti en fonction du
 *  lieu, la rangée `auSejour` de son niveau atteint (`apportAtteint`), la Bénédiction de l'établissement nommée dans ses ops
 *  (`avecLaBenediction`), jouée une fois par `jouerLaRangee` sur les participants quand son `when` est vrai au lieu, toutes
 *  évaluées avant d'en jouer aucune. Rend les lignes du journal. Lustria 86 l.82, l.90, l.100 */
function jouerLesSejours(get: Get, set: Set): EntreeDuJournal[] {
  const ici = lieuDuGroupe(get());
  const ctx = conditionCtxDe(get());
  if (!ici || !ctx.monde) return [];
  const cat = ctx.monde.cat;
  const vacants = structuresVacantes(ici, ctx.monde);
  const dus = etablissementsBatis(ici, (ici.services ?? []).map((sv) => sv.kind.id), cat).flatMap((sv) => {
    const sorte = entreeDe('lieuxServices', sv.kind.id, cat);
    const sejour = vacants.has(sv.id) ? undefined : apportAtteint(sorte?.niveaux, niveauEnVue(ctx.monde!, ici.id, sv), 'auSejour');
    const ops = sv.benediction ? avecLaBenediction(sejour?.ops ?? [], sv.benediction.id, sv.dieu?.id) : sejour?.ops ?? [];
    return sejour && (!sejour.when || evalCondition(sejour.when, ctx, cat)) ? [{ label: sv.label ?? sorte?.label, ops }] : [];
  });
  const heros = get().party.filter((h) => !h.dead && get().interlude?.perHero[h.id]);
  return dus.flatMap((rangee) => jouerLaRangee(get, set, rangee, heros, 'chaqueHeros'));
}

/** Joue l'Événement `ev` pour chacun des héros `heros` : tel quel pour les libres, tel que la geôle le laisse pour les
 *  détenus (`rangeeEnGeole`). DSLF 093 l.5 */
function jouerLEvenement(get: Get, set: Set, ev: EvenementSubi, heros: readonly Combatant[]): Applique {
  const detenus = heros.filter((h) => estDetenu(get(), h.id));
  return [
    ...jouerLaRangee(get, set, ev, heros.filter((h) => !detenus.includes(h)), 'chaqueHeros'),
    ...jouerLaRangee(get, set, rangeeEnGeole(ev), detenus, 'chaqueHeros'),
  ];
}

/** DÉNOUEMENT d'un Événement pour UN héros, appelé par l'applier de son étape. Le dé et la table de l'étape sont
 *  l'autorité : ils sont persistés (`evenement`) et la rangée se résout sur cette table ; `inverse`, le jet est celui que
 *  le héros a inversé, et nul autre ne l'inversera cet interlude ; les suites que son Entreprise garde après chaque tirage
 *  de cette table, lues avant la rangée, se jouent derrière elle pour lui. Renvoie les lignes de journal.
 *  LDB 22 l.5 ; CRB 047 l.5 ; Lustria 87 l.7 ; Lustria 86 l.100 ; ADE3 18 l.31 */
function finishInterludeEvent(get: Get, set: Set, hero: Combatant, evenement: { tableId: string; roll: number }, inverse = false): Applique {
  const itl = get().interlude;
  const st = itl?.perHero[hero.id];
  if (!itl || !st) return [];
  const ev = evenementDuJet(evenement.tableId, evenement.roll, get().catalogue);
  itl.perHero[hero.id] = { ...st, evenement };
  const { bienEnJeu: _, ...sansBien } = itl;
  set({ interlude: { ...sansBien, ...(inverse ? { inversion: hero.id } : {}) }, ...touchActors(get()) });
  const ref = entrepriseDuHeros(get(), hero.id);
  const suites = (ref ? entrepriseDe(get(), ref)?.suites ?? [] : []).filter((x) => 'apres' in x && x.apres === evenement.tableId);
  const rangee = jouerLEvenementTire(get, set, ev, hero);
  for (const x of suites) pushStep(set, etapeDeLaSuite(hero, x.rangee), INTERLUDE_PURPOSE);
  pousserLEvenementSuivant(get, set, hero);
  return [
    entreeDeDonnee({ category: 'effectTableRows', id: ev.id }, { nature: 'evenementDuHeros', nom: nomDe(hero) }),
    ...rangee,
  ];
}

/** La rangée `ev` que tire `hero`, jouée pour lui ; hors de l'accueil du lieu (`accueilliAuLieu`), seules ses ops de tout le
 *  groupe et du marché se jouent. Une conséquence `pourTous` se joue pour chaque participant que le lieu accueille, au
 *  premier tirage de la rangée. LSS 40 l.11 ; LSS 41 l.41 */
function jouerLEvenementTire(get: Get, set: Set, ev: ReturnType<typeof evenementDuJet>, hero: Combatant): Applique {
  const accueilli = accueilliAuLieu(hero, get());
  const { consequence, ops, ...rangee } = ev;
  const sesOps = accueilli ? ops : ops.filter((o) => o.op === 'modificateurDuMarche' || ('groupe' in o && o.groupe));
  if (!ev.pourTous) return jouerLEvenement(get, set, { ...rangee, ops: sesOps, ...(accueilli && consequence ? { consequence } : {}) }, [hero]);
  const lignes = jouerLEvenement(get, set, { ...rangee, ops: sesOps }, [hero]);
  const { rangeesTirees = [] } = conditionCtxDe(get()).monde ?? {};
  const participants = rangeesTirees.filter((id) => id === ev.id).length > 1 ? []
    : get().party.filter((h) => !h.dead && get().interlude?.perHero[h.id] && accueilliAuLieu(h, get()));
  return [...lignes, ...jouerLaRangee(get, set, { ...rangee, ops: [], consequence }, participants, 'chaqueHeros')];
}

/** Le choix du héros `hero` dont le jet d'intermède `evenement` est tombé, quand l'inverser lui est offert (`inverse`) :
 *  garder ou inverser, le garder par défaut ; l'étape porte le jet tombé. Lustria 86 l.100 */
function choixDInverser(hero: Combatant, evenement: { tableId: string; roll: number }, inverse: number): ReturnType<typeof choiceStep> {
  return choiceStep({
    id: `interlude-inversion-${hero.id}`, kind: 'inversionDEvenement', actorId: hero.id, icon: 'navigation/des',
    label: t('step.inversionDEvenement'),
    options: [
      { key: 'garder', label: t('if.inversion.garder', { roll: evenement.roll }) },
      { key: 'inverser', label: t('if.inversion.inverser', { roll: inverse }) },
    ],
    defaultChoice: 'garder',
    meta: { tableDInterlude: evenement.tableId, jetDInterlude: evenement.roll },
  });
}

/** DÉNOUEMENT de l'événement régional, appelé par l'applier de son étape : le dé persisté (`regional.roll`), la rangée
 *  jouée pour les seuls héros vivants dont le modèle porte la table. CRB 046 l.5 */
function finishRegionalEvent(get: Get, set: Set, roll: number): Applique {
  const itl = get().interlude;
  const regional = itl?.regional;
  if (!itl || !regional) return [];
  set({ interlude: { ...itl, regional: { ...regional, roll } } });
  const ev = evenementDuJet(regional.tableId, roll, get().catalogue);
  const heros = herosDeLInterlude(get()).filter((h) => !h.dead && regional.heros.includes(h.id));
  return [
    entreeDeDonnee({ category: 'effectTableRows', id: ev.id }, { nature: 'evenementRegional', jet: roll, libelle: dataLabel(ev.label) }),
    ...jouerLEvenement(get, set, ev, heros),
  ];
}

/** Le DÉNOUEMENT de GROUPE du tirage, lu sur l'état une fois TOUS les dés tombés : les pertes d'argent, les
 *  modificateurs du budget d'Activités, et si les placements en banque vérifient leur faillite. Lu par l'annonce de
 *  l'étape et par son application. LDB 22 l.36, l.52, l.87, l.111, l.115, l.123 */
function denouementDuTirage(s: Jeu) {
  const heros = Object.keys(s.interlude?.perHero ?? {});
  return {
    pertes: pertesDArgentDuTirage(s),
    activites: heros.map((heroId) => ({ heroId, effets: activitesDeLaPeriode(s, heroId) })).filter((p) => p.effets.length),
    faillite: heros.some((heroId) => verificationDeFaillite(s, heroId)) && (s.bank ?? []).some((d) => d.kind === 'investir'),
  };
}

/** Les entrées des pertes du dénouement `d` : les faits d'argent, puis les Activités ôtées. LDB 22 l.36 */
function entreesDesPertes(s: Jeu, d: ReturnType<typeof denouementDuTirage>): EntreeDuJournal[] {
  const heros = (heroId: string) => garanti(herosDeLInterlude(s).find((h) => h.id === heroId), heroId, 'héros de l’interlude');
  return [
    ...d.pertes.map(({ heroId, pct, brass }) => entreeDeFait(heros(heroId), { ...faitDArgent(heros(heroId), -brass), pct }, { libelle: t('bourse.source.coupDuSort') })),
    ...d.activites.flatMap(({ heroId, effets }) => effets.map((m) => entreeDeFait(heros(heroId), { genre: 'activites', cible: heroId, camp: campOf(heros(heroId)), valeur: m.delta }, { libelle: libelleDuModificateur(m) }))),
  ];
}

export interface EchoppeDInterlude {
  id: string;
  libelle: string;
  geste: GesteDuNoyau;
  refus: RaisonDuRefus | null;
}

/** L'accès marchand du groupe, utilisé aussi pour décider si la phase des achats a lieu : l'offre d'achat de chaque
 *  échoppe du lieu qui en a une (`echoppesAchetables`) et les offres d'interlude des établissements du lieu
 *  (`offresDInterlude`), prises par `prendreLOffre` sous le refus de la prise (`refusDeLaPrise`), et les capacités
 *  de commerce des PNJ de la scène. #5477 ; Lustria 86 l.34-40 */
export function echoppesDInterlude(s: Jeu): EchoppeDInterlude[] {
  const boutiques = echoppesAchetables(s).map(({ echoppe, offre }): EchoppeDInterlude => ({
    id: echoppe.id, libelle: echoppe.label, geste: { verbe: 'prendreLOffre', args: [echoppe.id, offre.id] }, refus: refusDeLaPrise(s, echoppe.id, offre.id),
  }));
  const offres = offresDInterlude(s).map(({ etablissement, offre }): EchoppeDInterlude => ({
    id: `${etablissement.id}/${offre.id}`, libelle: libelleDAction(offre), geste: { verbe: 'prendreLOffre', args: [etablissement.id, offre.id] },
    refus: refusDeLaPrise(s, etablissement.id, offre.id),
  }));
  const marchands = offresDeCommerceDeScene(s).map((o): EchoppeDInterlude => ({
    id: `scene/${o.id}`, libelle: o.libelle, geste: { verbe: 'jouerAction', args: [o.id, o.actionId] }, refus: null,
  }));
  return [...boutiques, ...offres, ...marchands];
}

/** Applique le dénouement des Événements et ouvre les achats s'il y a une échoppe accessible sur place.
 *  LDB 23 l.15 ; CRB 044 l.21-24 */
function finishInterludeDraw(get: Get, set: Set): Applique {
  const tire = get().interlude;
  const sortie: Applique = [];
  if (!tire) return sortie;
  const { bienEnJeu: _, ...itl } = tire;
  set({ interlude: itl });
  const d = denouementDuTirage(get());
  const lines = sortie;
  lines.push(...entreesDesPertes(get(), d));
  for (const { heroId, brass } of d.pertes) debitBourse(get, set, heroId, fromBrass(brass), { motif: 'interlude' });
  const perHero = { ...itl.perHero };
  const etatDuBudget = { interlude: itl };
  for (const { heroId } of d.activites) {
    const left = activitesNettes(etatDuBudget, heroId);
    perHero[heroId] = { ...perHero[heroId], left, granted: left };
  }
  if (d.faillite) {
    for (const dep of get().bank ?? []) {
      if (dep.kind === 'investir') pushStep(set, () => etapeDuDeBancaire(get, dep, 'faillite'), INTERLUDE_PURPOSE);
    }
  }
  const etat = get();
  const achats = echoppesDInterlude({ ...etat, interlude: { ...etat.interlude!, perHero } }).some((echoppe) => echoppe.refus === null);
  sortie.push(...fixerLaPhaseDInterlude(set, achats ? 'achats' : 'activities', perHero));
  return sortie;
}

/** Fixe la phase de l'intermède ; rend ce que dit le retrait des rabais qu'elle clôt. CRB 044 l.23 ; CRB 047 l.41 */
function fixerLaPhaseDInterlude(set: Set, phase: 'achats' | 'activities', perHero?: InterludeState['perHero']): Applique {
  const rabais: Applique = [];
  set((s: Jeu & Partial<CatalogueDeLaPartie>) => {
    const courant = s.interlude!;
    const interlude = { ...courant, phase, perHero: perHero ?? courant.perHero };
    if (phase === 'achats') return { interlude };
    const titulaires = herosDeLInterlude(s).filter((h) => effetActif(h, EFFET_DU_RABAIS_D_INTERMEDE)).map((h) => h.id);
    return { ...sansRabaisDIntermede(s, titulaires, rabais, catalogueDu(s)), interlude };
  });
  return rabais;
}

// ── Activités (LDB 23) — flux de jet par modale (fabrique rollFlow) ────────────────────────────

/** Jet d'Activité en attente (modale) : Revenus / lancer d'Artisanat (Test étendu) / Apprentissage /
 *  Identification d'artefact (ADE II 4) / Activité du CATALOGUE data-driven (`activities.json` —
 *  Convalescence ADE II, Activités d'Altdorf ACE Annexe I). */
export interface PendingActivity extends PendingBase, CibleMesuree, MetaDuPrix {
  heroId: string;
  /** TOUTES les Activités à jet passent par le CATALOGUE data-driven (`activities.json` + `resolver`). */
  kind: 'catalog';
  label: string;
  skillLabel: string;
  skillValue: number;
  difficulty: Difficulty;
  /** Ligne du Test montée à l'ouverture (`rollLine` : pré-jet d'Activité, Test de bataille) — lue par la fenêtre. */
  ligne: RollLineParts;
  roll: number | null;
  target: number;
  sl: DR;
  success: Verdict;
  /** DR que les modificateurs de la période ajoutent au Test (`modificateursDeLActivite`). CRB 046 l.29 */
  dr?: number;
  /** L'ouvrage que le Test avance, et le héros qui l'a engagé (`Chantier`). */
  chantier?: { heroId: string; uid: string };
  /** La cible que l'Activité désigne. LDB 23 l.240 ; CRB 048 l.129 */
  designee?: CibleNommee;
  /** L'invention dont le Test tranche le Plan. CRB 048 l.165 */
  invention?: Id<'trapping'>;
  /** Son Test étendu : progression (avant ce jet) et cible. */
  drBefore?: number;
  drTarget?: number;
  /** Le héros y ignore ses pénalités de Critique (`testEtenduSansCritiques`). HEPG 45 l.73 */
  critiquesIgnorees?: true;
  /** Apprentissage particulier (LDB 23 l.66-72) : clé du Talent visé (`cleDuTalentAApprendre`) + coûts (débités MÊME sur échec), le prix
   *  du tuteur porté en `MetaDuPrix`. */
  talent?: IdDeTalentAApprendre;
  xpCost?: number;
  /** Identifier un artefact (ADE II) / Tester un objet magique / Entraînement d'arme (ACE) : objet visé
   *  dans l'inventaire du héros. */
  itemUid?: string;
  /** Activité du CATALOGUE (`kind:'catalog'`) : id de l'`ActivityDef` (`activities.json`). */
  activityId?: string;
  /** Recherche universitaire (ACE 12 l.55) : sort à mémoriser IMMÉDIATEMENT (remise = DR × 100 PX). */
  spellId?: string;
  /** Retrait de Mécénat (ACE 12 l.49) : le dépôt `bank` soldé par le Test d'Évaluation. */
  depotId?: IdDeDepot;
  /** Revenus par une Source de revenu de l'Entreprise du héros, à son Statut quand il passe le sien. ADE3 06 l.40 */
  sourceId?: IdDeSource;
  /** Revenus sous une identité d'emprunt, à son Statut (`identitesDuTalent`). CRB 021 l.576 */
  identite?: IdDeNiveauDeCarriere;
  /** Revenus par la voie d'un Talent (`voiesDeGainParTalent`). CRB 021 l.236 */
  parTalent?: IdDeTalent;
  /** Le Talent qui mène sans atelier l'ouvrage poursuivi (`OuvrageEnCours.objet`). CRB 021 l.149 */
  concoction?: string;
  /** Le contexte du Test (`PreJetDActivite.contexte`). CRB 021 l.460 */
  contexte?: ContexteDeTest;
  /** Modificateurs NOMMÉS du pré-jet (`preJetDActivite`), fondus en UNE ligne de mod de la fenêtre. */
  mod?: number;
  modLabel?: string;
  /** Coût en sous de cuivre engagé par CETTE Activité (Réputation, LDB 23 l.228-234 : « le maximum de
   *  vos revenus standards », dépensé MÊME sur échec — calculé à l'ouverture, débité à la résolution). */
  costBrass?: number;
  /** L'animal possédé et la discipline arrêtés au pré-jet. LDB 23 l.130 ; CRB 048 l.49 */
  dressage?: CibleDeDressage;
  /** Ce que teste le jet, retenu par le pré-jet (`preJetDActivite`) ou par l'ouverture d'un Test de
   *  bataille : l'Entraînement au Combat (LDB 23 l.205-209) en SCOPE son jeton d'inversion, l'inversion
   *  (LDB 12 l.42) la lit, la modale en décompose la valeur. */
  teste: TestDesigne;
}

const heroState = (s: Jeu, heroId: string) => s.interlude?.perHero[heroId];

/** Ancrage de regle des effets d'une Activite d'interlude — l'`ActivityDef` du catalogue
 *  (`activities.json`), par id STABLE. Absent quand la demande n'en porte pas : on n'en fabrique pas. */
const activitySource = (pa: PendingActivity): EffectSource | undefined =>
  (pa.activityId ? { kind: 'activite', id: pa.activityId } : undefined);

/** Engage un Artisanat : la Compétence Métier du héros (`metierDeLOuvrage`), ou des créateurs d'un artefact
 *  (`rolesDeLArtefact`), matériaux payés avant l'Activité, sauf offerts (`materiauxOfferts`), composants versés (`verserLesComposants`) ; l'engagement n'en consomme aucune (verdict `refusDArtisanat`, que juge le choix `pratiquer`).
 *  Par le Talent `parTalent`, une Activité lui est offerte (`offrirLaConcoction`).
 *  LDB 23 l.76 ; ADE II 04 l.94-98 ; ADE3 11 l.19 ; ZI 13 l.762 ; CRB 021 l.149 */
function engagerLOuvrage(get: Get, set: Set, heroId: string, def: ActivityDef, c: CompositionDActivite, source: SourceDuFait): void {
  const { atouts, defauts, cibles: { parTalent } } = c;
  const trappingId = garanti(c.ouvrage, heroId, 'ouvrage composé');
  const st = heroState(get(), heroId);
  const h = herosDeLInterlude(get()).find((x) => x.id === heroId);
  const cat = get().catalogue;
  const roles = h && creeUnArtefact(objetDuChantier(undefined, c), cat) ? rolesDeLArtefact(get(), h, herosDeLInterlude(get()).find((x) => x.id === c.associe), def, trappingId) : undefined;
  const artisan = roles ? 'artisan' in roles ? roles.artisan : undefined : h;
  const lu = artisan && metierDeLOuvrage(get(), artisan, def, trappingId, parTalent);
  const id = idDObjet(trappingId, cat);
  const t = entreeDe('trappings', trappingId, cat);
  // Cotation PARTAGÉE avec le catalogue de l'écran (`ouvrageDArtisanat`).
  const sort = sortDeLOuvrage(c, cat);
  const spec = sort ?? groupeDeLOuvrage(c, cat);
  const cote = t && h && ouvrageDArtisanat(t, { atouts, defauts, sort, offerts: materiauxOfferts(get(), h, def, trappingId) }, h.size, cat);
  if (!st || !h || !lu || 'refus' in lu || !id || !cote) return;
  const { materialsBrass: materials, dr, difficulty } = cote;
  const debits = payerLesMateriaux(get, set, heroId, garanti(materials, id, 'coût de l’ouvrage'));
  const { faits: verses, pieces } = verserLesComposants(get, set, heroId, composantsDeLOuvrage(t, [...atouts, ...defauts], cat), source);
  // `payWithAllocation` remplace l'entrée `party` du héros débité : la relire avant d'y écrire l'ouvrage.
  const h2 = garanti(herosDeLInterlude(get()).find((x) => x.id === heroId), heroId, 'héros de l’ouvrage');
  const uid = get().forgerUnId('it');
  ecrireLOuvrage(h2, uid, { uid, activite: def.id, fait: 0, cible: dr, objet: { id, ...(spec === undefined ? {} : { spec }), atouts, defauts, difficulty, ...composantVerse(pieces), ...(parTalent === undefined ? {} : { concoction: parTalent }) } });
  set(touchActors(get()));
  viserLOuvrageEngage(set, heroId, c, uid);
  if (parTalent !== undefined) offrirLaConcoction(get, set, heroId, def, parTalent);
  for (const e of [...verses, ...faitsDuMouvement(get(), debits, -1, source), ouvrageInstalle(h2, { id }, dr, lu.metier, source)]) get().ecrireAuJournal(e);
}

/** L'interlude de `s` où le héros `heroId` compose `composition`. */
function compositionEcrite(s: Pick<Jeu, 'interlude'>, heroId: string, composition: CompositionDActivite): Pick<Jeu, 'interlude'> {
  const itl = garanti(s.interlude, heroId, 'interlude ouvert');
  return { interlude: { ...itl, perHero: { ...itl.perHero, [heroId]: { ...garanti(itl.perHero[heroId], heroId, 'héros de l’interlude'), composition } } } };
}

/** Le héros `heroId` compose `c`. */
const composerLActivite = (set: Set, heroId: string, c: CompositionDActivite): void => set((s) => compositionEcrite(s, heroId, c));

/** L'ouvrage `uid` que le héros `heroId` vient d'engager prend ce que composait `c` : son brouillon ne garde que lui à
 *  poursuivre, et ce qui sert sa séance. */
function viserLOuvrageEngage(set: Set, heroId: string, c: CompositionDActivite, uid: string): void {
  const { ouvrage: _, options: __, phrase: ___, ...seance } = c;
  composerLActivite(set, heroId, { ...seance, atouts: [], defauts: [], cibles: { chantier: uid } });
}

/** Paie de la bourse de `heroId` les matériaux d'un ouvrage au coût `brass` (`coutDesMateriaux`) ; rend ce qu'elle verse.
 *  LDB 23 l.76 ; LSS 42 l.50 */
function payerLesMateriaux(get: Get, set: Set, heroId: string, brass: number): Record<string, Money> {
  const cout = coutDesMateriaux(get(), brass);
  const debits = cout ? soloPayer(heroId, fromBrass(cout)) : {};
  payWithAllocation(get, set, { debits, motif: 'interlude' });
  return debits;
}

/** Engage par `def` l'ouvrage à DR fixe `o` de `h`, aux options que compose `c` : ses matériaux payés, les Activités que son
 *  premier Test prend en plus dépensées, ses DR comptés option par option (`coteDeLOuvrage`), le lieu noté de celui qui se mène
 *  sur place ; rend l'ouvrage. LSS 42 l.15-73 ; VDM 03 l.665-707 */
function commencerLOuvrageFixe(get: Get, set: Set, h: Combatant, def: ActivityDef, o: OuvrageFixe, c: CompositionDActivite): OuvrageEnCours {
  const source = { entite: { kind: 'activite', id: def.id } } as const;
  const prises = optionsDuChantier(get(), h, o, c);
  const valeursPrises = prises.flatMap(({ valeurs }) => valeurs);
  const debits = payerLesMateriaux(get, set, h.id, materiauxDeLOuvrage(o, valeursPrises));
  const enPlus = activitesDeLOuvrage(valeursPrises) - 1;
  if (enPlus) depenserDesActivites(get, set, h.id, enPlus);
  const options = Object.fromEntries(prises.flatMap(({ groupe, valeurs }) => (valeurs.length ? [[groupe, valeurs.map((v) => v.id)]] : [])));
  const lieu = o.surPlace ? garanti(lieuDuHeros(get(), h.id), h.id, 'lieu de l’ouvrage').id : undefined;
  const ouvrage: OuvrageEnCours = {
    uid: get().forgerUnId('it'), activite: def.id, fait: 0, cible: o.dr === undefined ? 0 : coteDeLOuvrage(o.dr, valeursPrises), ...(o.prealable ? { aPreparer: true as const } : {}),
    ...(Object.keys(options).length ? { options } : {}), ...(lieu === undefined ? {} : { lieu }),
  };
  const h2 = garanti(herosDeLInterlude(get()).find((x) => x.id === h.id), h.id, 'héros de l’ouvrage');
  ecrireLOuvrage(h2, ouvrage.uid, ouvrage);
  set(touchActors(get()));
  viserLOuvrageEngage(set, h.id, c, ouvrage.uid);
  const commence = entreeDeFait(h2, { genre: 'ouvrage', cible: h.id, camp: campOf(h2), activite: { id: def.id }, etape: 'commence', valeur: 1, dr: ouvrage.cible }, source);
  for (const e of [...faitsDuMouvement(get(), debits, -1, source), commence]) get().ecrireAuJournal(e);
  return ouvrage;
}

/** Engage la gravure que compose `c`, que le choix `pratiquer` a jugée (`refusDeGraver`) : l'ouvrage vise l'exemplaire choisi,
 *  un objet du sac seul de son lot (`isolerDuLot`), ou un engin du héros, aux DR de la rune (`coteDeLaRune`) ; l'engagement ne
 *  consomme aucune Activité, et doit la Faveur de l'atelier d'autrui (`metierDeLOuvrage`). DPG 33 l.7-9 */
function graver(get: Get, set: Set, heroId: string, def: ActivityDef, o: OuvrageDeRune, c: CompositionDActivite, source: SourceDuFait): void {
  const { catalogue: cat, forgerUnId } = get();
  const h = structuredClone(garanti(porteurParId(get(), heroId), heroId, 'héros qui grave'));
  const lu = metierDeLOuvrage(get(), h, def, undefined);
  if ('refus' in lu) throw new Error(`Gravure de ${heroId} engagée sans Compétence`);
  const choisi = garanti(c.cibles.itemUid, heroId, 'objet à graver');
  const vise = h.items?.some((i) => i.uid === choisi) ? isolerDuLot(h, choisi, forgerUnId, cat) : garanti(exemplairesDuHeros(get(), h).find((i) => i.uid === choisi), choisi, 'engin à graver');
  const objet = { uid: vise.uid, ...garanti(objetOuvre(vise, cat), vise.uid, 'objet du catalogue') };
  const id = garanti(entreeDe('qualities', c.atouts[0], cat), heroId, 'rune à graver').id;
  const { dr } = coteDeLaRune(o, id, cat);
  const { groupId: spec } = c.cibles;
  const phrase = demandeUnePhrase(def, c, cat) ? c.phrase : undefined;
  const uid = forgerUnId('it');
  const rune = { id, ...(spec === undefined ? {} : { spec }) };
  ecrireLOuvrage(h, uid, { uid, activite: def.id, fait: 0, cible: dr, rune: { ...rune, objet, ...(phrase ? { phrase } : {}) } });
  set(ecrireActeur(get(), heroId, () => h));
  viserLOuvrageEngage(set, heroId, c, uid);
  get().ecrireAuJournal(ouvrageInstalle(h, { ...objet, rune }, dr, lu.metier, source));
  if (lu.faveur) jouerLOpDIntermede(get, set, { op: 'faveurAcquise', level: lu.faveur, sens: 'due' }, [heroId], { label: def.label });
}

/** Le Talent `parTalent` du héros prend son usage de la séance et lui offre l'Activité `def`. CRB 021 l.149 */
function offrirLaConcoction(get: Get, set: Set, heroId: string, def: ActivityDef, parTalent: IdDeTalent): void {
  engagerLUsage(get, set, heroId, { category: 'talents', id: parTalent });
  jouerLOpDIntermede(get, set, { op: 'activiteOfferte', activites: [def.id as Id<'activity'>], parTalent: true }, [heroId], { label: refLabel('talents', { id: parTalent }, undefined, get().catalogue) });
}

/** Les ouvrages que les Talents de `h` lui ont fait mener à la hâte (`concoction`), achevés ou non, se perdent ; rend ce
 *  qui le dit. Mute `h`. CRB 021 l.149 */
function perdreLesConcoctions(h: Combatant, cat: Catalogue): Applique {
  const faits: Applique = [];
  for (const { uid, objet } of [...(h.ouvrages ?? [])]) {
    if (objet?.concoction === undefined) continue;
    ecrireLOuvrage(h, uid, undefined);
    faits.push(entreeDeFait(h, { genre: 'ouvrage', cible: h.id, camp: campOf(h), ouvrage: { id: objet.id }, etape: 'perdu', valeur: -1 }, { entite: { kind: 'talent', id: objet.concoction } }));
  }
  for (const it of [...(h.items ?? [])])
    if (it.concoction !== undefined) retirerLesUnites(h, { [it.uid]: unitesDeLObjet(it) }, faits, { entite: { kind: 'talent', id: it.concoction } }, cat);
  return faits;
}

/** Ce que l'ouvrage retient des `pieces` versées : l'état de la moins bien gardée, et si l'une vient d'une dépouille. Une
 *  pièce qu'aucune récolte ne date est conservée. ZI 13 l.389-401, l.448-467, l.805 */
function composantVerse(pieces: readonly ItemInstance[]): Pick<NonNullable<OuvrageEnCours['objet']>, 'composant'> {
  if (!pieces.length) return {};
  const etats = pieces.map((p) => p.recolte?.etat ?? 'conserve');
  const etat = conservationSchema.options.filter((e) => etats.includes(e)).slice(-1)[0];
  return etat ? { composant: { etat, ...(pieces.some((p) => p.recolte) ? { prisDeForce: true as const } : {}) } } : {};
}

/** Verse les `composants` d'un ouvrage, des pièces que porte `heroId` (`prisesDesComposants`), sous `source` ; rend ces
 *  pièces et ce qui le dit. ZI 13 l.762 */
function verserLesComposants(get: Get, set: Set, heroId: string, composants: readonly ComposantEssentiel[], source: SourceDuFait): { faits: Applique; pieces: ItemInstance[] } {
  const cat = get().catalogue;
  const faits: Applique = [];
  if (!composants.length) return { faits, pieces: [] };
  const verse = structuredClone(garanti(herosDeLInterlude(get()).find((x) => x.id === heroId), heroId, 'héros de l’ouvrage'));
  const lu = prisesDesComposants(verse, composants, cat);
  if ('manque' in lu) throw new Error(`Ouvrage de ${heroId} engagé sans ses composants`);
  const pieces = (verse.items ?? []).filter((i) => i.uid in lu.prises);
  retirerLesUnites(verse, lu.prises, faits, source, cat);
  set((s) => ecrireActeur(s, heroId, () => verse));
  return { faits, pieces };
}

/** L'ouvrage de `h` sur l'objet `objet`, ou la `rune` qu'il y grave, à `dr` DR, installé sous `source` à la Compétence `metier`. LDB 23 l.76 ; DPG 33 l.7 */
const ouvrageInstalle = (h: Combatant, { type, id, rune }: Partial<ObjetOuvre> & Pick<ObjetOuvre, 'id'> & { rune?: RefDesignee }, dr: number, metier: RefDesignee, source: SourceDuFait): EntreeDuJournal =>
  entreeDeFait(h, { genre: 'ouvrage', cible: h.id, camp: campOf(h), ouvrage: { ...(type ? { type } : {}), id, ...(rune ? { rune } : {}) }, etape: 'engage', valeur: 1, dr, metier }, source);

/** L'invention `id` de `def`, son Plan réussi : `h` la porte parmi ses ouvrages, à la Difficulté imposée de sa Construction et aux
 *  `drDuPlan` que le Plan lui ajoute. CRB 048 l.165-169 */
function porterLePlan(get: Get, h: Combatant, def: ActivityDef, id: Id<'trapping'>, drDuPlan: number): void {
  const cat = get().catalogue;
  const { tier } = garanti(craftSpecOf(garanti(entreeDe('trappings', id, cat), id, 'invention'), 1, cat), id, 'invention fabricable');
  const uid = get().forgerUnId('it');
  ecrireLOuvrage(h, uid, {
    uid, activite: def.id, fait: 0, cible: drDeLaGamme(tier, cat),
    objet: { id, atouts: [], defauts: [], difficulty: garanti(def.difficulteDeConstruction, def.id, 'Difficulté de la Construction'), aConstruire: true, drDuPlan },
  });
}

/** Engage la Construction par l'Artisanat `def` de l'invention planifiée `uid` de `heroId` : les matériaux payés, elle devient
 *  un ouvrage ordinaire. Le choix `pratiquer` l'a jugée (`refusDeConstruction`). CRB 048 l.169 */
function construireLInvention(get: Get, set: Set, heroId: string, def: ActivityDef, uid: string, source: SourceDuFait): void {
  const { proprietaire } = chantierDe(get, { heroId, uid });
  const { materiaux } = garanti(inventionsPlanifiees(proprietaire, get().catalogue).find((x) => x.uid === uid), heroId, 'invention planifiée');
  const debits = payerLesMateriaux(get, set, heroId, materiaux);
  const { proprietaire: h, ouvrage } = chantierDe(get, { heroId, uid });
  const { aConstruire: _, ...objet } = garanti(ouvrage.objet, uid, 'invention planifiée');
  ecrireLOuvrage(h, uid, { ...ouvrage, activite: def.id, objet });
  set(touchActors(get()));
  const lu = metierDeLOuvrage(get(), h, def, objet.id);
  if ('refus' in lu) throw new Error(`Construction de ${heroId} engagée sans Métier`);
  for (const e of [...faitsDuMouvement(get(), debits, -1, source), ouvrageInstalle(h, { id: objet.id }, ouvrage.cible, lu.metier, source)]) get().ecrireAuJournal(e);
}

/** Le héros `h` reçoit l'ouvrage `objet`, sous l'Activité `activite` ; rend la ligne qui le dit. */
function recevoirLOuvrage(h: Combatant, objet: ItemInstance, activite: EffectSource | undefined, cat: Catalogue): EntreeDuJournal {
  recevoirLObjet(h, objet, cat);
  return entreeDeFait(h, faitDePossession(h, objetPossede(objet, cat), unitesDeLObjet(objet)), activite ? { entite: activite } : undefined);
}

/** L'artefact `uid` que `h` a commandé quitte l'attente (`pendingOrders`) et lui est remis, sous l'Activité `activite` ; rend
 *  l'objet, ses termes, et la ligne qui le dit. ADE II 04 l.83, l.102 */
function livrerLOuvrage(get: Get, set: Set, h: Combatant, uid: string, activite: EffectSource): { objet: ItemInstance; commande?: CommandeDOuvrage; ligne: EntreeDuJournal } {
  const attendu = (o: Jeu['pendingOrders'][number]) => o.genre === 'ouvrage' && o.objet.uid === uid;
  const { pendingOrders, catalogue } = get();
  const o = pendingOrders.find(attendu);
  if (o?.genre !== 'ouvrage') throw new Error(`Ouvrage commandé ${uid} de ${h.id} hors de l’attente`);
  set({ pendingOrders: pendingOrders.filter((x) => !attendu(x)) });
  return { objet: o.objet, commande: o.commande, ligne: recevoirLOuvrage(h, o.objet, activite, catalogue) };
}

/** L'objet de l'ouvrage achevé `ouvrage` de `h` naît chez lui, à ses Atouts et Défauts et à ce que lui laisse son composant, sous l'Activité `activite`, et
 *  l'ouvrage s'éteint ; de son Métier `metier`, aux doses que ses Talents y ajoutent (`dosesEnPlusDeLOuvrage`) ; rend l'objet et la ligne qui le dit.
 *  LDB 23 l.78 ; ADE II 04 l.102 ; ZI 13 l.448-467, l.805 ; CRB 021 l.149, l.482 */
function naitreLOuvrage(get: Get, { proprietaire: h, ouvrage }: Chantier, activite: EffectSource | undefined, metier: RefDesignee | undefined): { objet: ItemInstance; ligne: EntreeDuJournal } | undefined {
  const cat = get().catalogue;
  const { id, spec, atouts, defauts, composant, concoction, enc } = garanti(ouvrage.objet, h.id, 'objet de l’ouvrage');
  const t = entreeDe('trappings', id, cat);
  const deForce = composant?.prisDeForce ? t?.fabrication?.composant?.prisDeForce ?? [] : [];
  const ne = objetDeLOuvrage({ id, spec, qualities: qualitesALaNaissance([...atouts, ...defauts, ...deForce], cat) }, h, get().forgerUnId, cat);
  ecrireLOuvrage(h, ouvrage.uid, undefined);
  if (!ne) return undefined;
  const objet = ecrireLeGrimoire(ne, jetsDeLIdentite(ne.uid), cat);
  if (enc) objet.enc = Math.max(0, (objet.enc ?? 0) + enc);
  const doses = t && metier ? dosesEnPlusDeLOuvrage(h, metier, t, cat) : 0;
  if (doses) objet.qty = unitesDeLObjet(objet) + doses;
  if (concoction !== undefined) objet.concoction = concoction;
  if (t?.preparation && composant) objet.preparee = { le: get().gameTime, etat: composant.etat };
  return { objet, ligne: recevoirLOuvrage(h, objet, activite, cat) };
}

/** Le travail à DR fixe `ouvrage` de `h` s'achève, sous l'Activité `activite` : l'objet qu'il donne naît chez `h`, aux Qualités
 *  et à la spécialisation de ses options, ou la ligne dit l'achèvement ; rend ces lignes, et ce que jouent l'ouvrage puis ses
 *  options (`acheve`) ; `sl`, les DR du Test qui l'achève (`unitesRendues`). LSS 42 l.15-73 ; VDM 03 l.665-671 */
function acheverLOuvrageFixe(get: Get, { proprietaire: h, ouvrage }: Chantier, def: ActivityDef, o: OuvrageFixe, sl: number): { lines: EntreeDuJournal[]; flows: Flow[] } {
  const cat = get().catalogue;
  const activite: EffectSource = { kind: 'activite', id: def.id };
  const prises = optionsRetenues(o, ouvrage);
  ecrireLOuvrage(h, ouvrage.uid, undefined);
  const flows = [o, ...prises].flatMap(({ acheve }) => acheve ?? []);
  const don = prises.find((v) => v.donne)?.donne ?? o.donne;
  if (!don) return { lines: [{ sorte: 'etendu', test: 'activite', objet: dataLabel(def.label), cible: ouvrage.cible, cumul: ouvrage.cible }], flows };
  const { objet: modele } = don;
  const unites = don.unites === undefined ? undefined : unitesRendues(don.unites, o.rendement, sl);
  const spec = prises.flatMap((v) => v.specialisation ?? [])[0];
  const qualities = qualitesALaNaissance(prises.flatMap((v) => v.qualite?.id ?? []), cat);
  const objet = garanti(objetDeLOuvrage({ id: modele.id, spec, qualities }, h, get().forgerUnId, cat), modele.id, 'objet du travail');
  return { lines: [recevoirLOuvrage(h, unites === undefined ? objet : { ...objet, qty: unites }, activite, cat)], flows };
}

/** Le Test de `h` avance ou achève l'ouvrage que vise `pa`, engagé par `def` : rend ce qui se dit, puis ce que joue son
 *  achèvement. D'une équipe, `h` compte parmi ceux qui le poursuivent, et tient seul le Test qu'un seul tente
 *  (`equipe.voie`) s'il l'a passé. Un ouvrage qui se joue d'un seul Test (`seJoueDUnTest`) attend sa réussite.
 *  LDB 23 l.78, l.102 ; LDB 12 l.174 ; LSS 42 l.17 ; DPG 33 l.9 ; VDM 03 l.665-681, l.736 ; #897 */
function seanceDeLOuvrage(get: Get, set: Set, pa: PendingActivity, h: Combatant, def: ActivityDef): { lines: EntreeDuJournal[]; flows: Flow[] } {
  const cat = get().catalogue;
  const { proprietaire, ouvrage } = chantierDe(get, garanti(pa.chantier, h.id, 'ouvrage du Test'));
  const fixe = ouvrageFixeDe(def);
  if (fixe && seJoueDUnTest(ouvrage)) {
    if (!pa.success) return { lines: [], flows: [] };
    const { aPreparer, ...prepare } = ouvrage;
    return aPreparer ? { lines: [cumulerLOuvrage({ proprietaire, ouvrage: prepare }, 0, false, cat)], flows: [] } : acheverLOuvrageFixe(get, { proprietaire, ouvrage }, def, fixe, pa.sl);
  }
  const { total, done, echoue } = garanti(progresDActivite(pa, cat), h.id, 'cible de l’ouvrage');
  const voie = fixe?.equipe?.voie;
  const suivi: OuvrageEnCours = fixe?.equipe ? {
    ...ouvrage, oeuvre: true, equipiers: [...new Set([...(ouvrage.equipiers ?? []), h.id])],
    ...(voie && cleDuTeste({ skill: voie.skill }) === cleDuTeste(pa.teste) ? { specialiste: h.id } : {}),
  } : ouvrage;
  if (!done) return { lines: [cumulerLOuvrage({ proprietaire, ouvrage: suivi }, total, echoue, cat)], flows: [] };
  if (fixe) return acheverLOuvrageFixe(get, { proprietaire, ouvrage: suivi }, def, fixe, pa.sl);
  if (ouvrage.rune) return { lines: poserLaRune(get, set, { proprietaire, ouvrage }), flows: [] };
  const ne = naitreLOuvrage(get, { proprietaire, ouvrage }, activitySource(pa), 'skill' in pa.teste ? pa.teste.skill : undefined);
  return { lines: ne ? [ne.ligne] : [], flows: [] };
}

/** Verse l'ingrédient exotique `ingredient` (uid) à la séance d'artefact de `h` : ses unités le quittent, sous
 *  l'Activité `def`, et sa composition ne le garde pas. ADE II 04 l.98 */
function verserLIngredient(get: Get, set: Set, h: Combatant, c: CompositionDActivite, ingredient: string, def: ActivityDef): void {
  const cat = get().catalogue;
  const faits: Applique = [];
  const verse = structuredClone(garanti(herosDeLInterlude(get()).find((x) => x.id === h.id), h.id, 'héros de la séance'));
  retirerLesUnites(verse, { [ingredient]: creationDArtefact(cat).ingredient.parSeance }, faits, { entite: { kind: 'activite', id: def.id } }, cat);
  set((s) => {
    const { ingredient: _, ...sansIngredient } = c;
    return { ...ecrireActeur(s, h.id, () => verse), ...compositionEcrite(s, h.id, sansIngredient) };
  });
  get().ecrireAuJournal(faits);
}

/** Une séance de l'artefact `ouvrage` de `h`, seul ou avec l'associé de `c` : chacun y dépense son Activité, l'ingrédient
 *  exotique choisi se verse (`verserLIngredient`) et allège le Savoir, puis le Savoir et le Métier se jettent, chacun par
 *  qui le tient (`rolesDeLArtefact`), en une séquence. ADE II 04 l.94-98 */
function ouvrirLaSeance(get: Get, set: Set, h: Combatant, def: ActivityDef, ouvrage: OuvrageEnCours, c: CompositionDActivite): void {
  const cat = get().catalogue;
  const { difficulty, id: trappingId } = garanti(ouvrage.objet, h.id, 'artefact en cours');
  const roles = rolesDeLArtefact(get(), h, herosDeLInterlude(get()).find((x) => x.id === c.associe), def, trappingId);
  const lu = 'refus' in roles ? roles : metierDeLOuvrage(get(), roles.artisan, def, trappingId);
  if ('refus' in roles || 'refus' in lu) throw new Error(`Séance d’artefact de ${h.id} ouverte sans rôles`);
  const activiteDe = (x: Combatant) => (x.id === h.id ? def : activiteDeLAssocie(x, def, cat));
  const titre = (label: string) => stepDetail(dataLabel(label), dataLabel(nomDeLOuvrage(ouvrage, cat)));
  const etape = (role: keyof RolesDArtefact, label: string, test: TestDesigne, difficulte: Difficulty, mods: readonly ModLine[]) => {
    const actor = roles[role];
    const { id } = activiteDe(actor);
    const { dr } = periodeDuFlow(get(), actor.id, id);
    return monoStep({
      id: `seance-d-artefact-${h.id}-${role}`, kind: 'seanceDArtefact', label: titre(label), icon: def.icon, actor, difficulty: difficulte,
      ligne: { test, surLaCible: [...modsDeLaPeriode(get(), actor.id, id), ...mods, ...soutienDInterlude(get(), actor, test)] },
      stake: combatStakeRef('seance-d-artefact', undefined, cat),
      meta: { source: { kind: 'activite', id }, ouvrageDe: h.id, chantier: ouvrage.uid, ...(dr ? { modificateurDR: dr } : {}) },
    }, cat);
  };
  const enchanter = testDeRegle('creation-d-artefact', 'enchanter', cat);
  const savoir = competenceTenue(garanti(savoirDeLaMagie(roles.savant, cat), roles.savant.id, 'Savoir du créateur'));
  const atelierDuSavant = modDeLAtelier(get(), roles.savant.id, savoir);
  const steps = [
    etape('savant', enchanter.label, savoir, difficulteDuSavoir(h, c.ingredient, cat), atelierDuSavant ? [atelierDuSavant] : []),
    etape('artisan', def.label, { skill: lu.metier }, difficulty, lu.mods),
  ].flatMap((x) => (x ? [x] : []));
  for (const x of c.associe === undefined || c.associe === h.id ? [h] : [h, roles.savant.id === h.id ? roles.artisan : roles.savant]) depenserDesActivites(get, set, x.id, activiteDe(x));
  if (c.ingredient !== undefined) verserLIngredient(get, set, h, c, c.ingredient, def);
  openSequence(get, set, { title: titre(def.label), icon: def.icon, purpose: INTERLUDE_PURPOSE, steps });
}

/** Le Test du produit fini que tient chaque rôle, dans l'ordre où ils se jettent. ADE II 04 l.104 */
const TESTS_DU_PRODUIT_FINI = [['savant', 'achever-la-magie'], ['artisan', 'achever-l-ouvrage']] as const;

/** Les deux Tests du produit fini d'un artefact, chacun par l'auteur de son rôle : `ouvrage` les lie au héros qui le reçoit,
 *  et à l'objet s'il l'a commandé, sous ses modificateurs `mods`. ADE II 04 l.102-104 ; ADE3 11 l.19 */
function etapesDuProduitFini(ouvrage: Pick<CascadeStepMeta, 'ouvrageDe' | 'chantier' | 'objetCommande'>, icon: CascadeStep['icon'], auteur: (role: keyof RolesDArtefact, test: TestNomme) => { actor: Combatant; test: NonNullable<CascadeStep['teste']>; titre: PlayerText; mods?: ModLine[] }, cat: Catalogue): BuiltCascadeStep[] {
  const { produitFini } = creationDArtefact(cat);
  return TESTS_DU_PRODUIT_FINI.flatMap(([role, cle]) => {
    const regleDuTest = testDeRegle('creation-d-artefact', cle, cat);
    const { actor, test, titre, mods = [] } = auteur(role, regleDuTest);
    const etape = monoStep({
      id: `${cle}-${ouvrage.objetCommande ?? ouvrage.chantier}`, kind: 'produitFini', label: titre, icon, actor, difficulty: regleDuTest.difficulty,
      ligne: { test, surLaCible: mods }, stake: stakeRef('activite', produitFini.id, undefined, cat), meta: { source: { kind: 'activite', id: produitFini.id }, ...ouvrage },
    }, cat);
    return etape ? [etape] : [];
  });
}

/** Le produit fini de l'artefact `objet` que le héros `heroId` a commandé, jeté par les `artisans`, chacun un PNJ de carrière
 *  nommé par la sienne, né aux dés de `des`. ADE II 04 l.58, l.83, l.102 */
export function etapesDeLaCommande(heroId: string, objet: Pick<ItemInstance, 'uid'>, artisans: CommandeDOuvrage['artisans'], des: SourceDeDes, cat: Catalogue): BuiltCascadeStep[] {
  const { icon } = garanti(activityById(creationDArtefact(cat).produitFini.id, cat), heroId, 'Activité du produit fini');
  return etapesDuProduitFini({ ouvrageDe: heroId, objetCommande: objet.uid }, icon, (role, { skill, label }) => {
    const actor = executantDe(artisans[role], idDeLArtisan(objet, role), des, cat);
    const tenue = garanti(actor.skills.find((k) => (k.advances ?? 0) > 0 && !!skill && refCouvre(skill, k)), actor.id, 'Compétence de l’artisan');
    return { actor, test: competenceTenue(tenue), titre: stepDetail(dataLabel(label), dataLabel(actor.label)) };
  }, cat);
}

/** Le Test de la Compétence tenue `id`, à sa Spécialisation. */
const competenceTenue = ({ id, spec }: SkillInstance): TestDesigne => ({ skill: spec === undefined ? { id } : { id, spec } });

/** Le Savoir et le Métier d'un même artefact, dans cet ordre, quand `step` est le second à se jeter ; sinon `undefined`. */
function paireDeLArtefact(step: CascadeStep, { steps, index }: { steps: readonly CascadeStep[]; index: number }): [CascadeStep, CascadeStep] | undefined {
  const premier = steps.slice(0, index).reverse().find((s) => s.kind === step.kind && s.meta?.chantier === step.meta?.chantier && s.meta?.objetCommande === step.meta?.objetCommande);
  return premier && [premier, step];
}

/** Verse à l'artefact le DR le plus faible des deux Tests de sa séance, puis joue la conséquence de la bande de son Activité ;
 *  à sa cible, les deux Tests du produit fini la suivent, au Savoir et au Métier des mêmes créateurs. ADE II 04 l.94-104 ;
 *  DPG 33 l.49 */
const appliquerLaSeance: CascadeApplier = (get, set, step, _hero, sctx) => {
  const paire = paireDeLArtefact(step, sctx);
  if (!paire) return {};
  const cat = get().catalogue;
  const vise = { ouvrageDe: garanti(step.meta?.ouvrageDe, step.id, 'héros de l’artefact'), chantier: garanti(step.meta?.chantier, step.id, 'artefact en cours') };
  const chantier = chantierDe(get, { heroId: vise.ouvrageDe, uid: vise.chantier });
  const { fait, cible } = chantier.ouvrage;
  const jet = aggregateBatchRolls(paire.map(bandRowOfStep), 'tous');
  const { total, done, echoue } = progresDeLaSeance(jet, paire.map(({ result }) => result), fait, cible, cat);
  const applique = [cumulerLOuvrage(chantier, total, echoue, cat)];
  set(touchActors(get()));
  if (!done) {
    const def = garanti(activityById(chantier.ouvrage.activite, cat), chantier.ouvrage.activite, 'Activité de l’artefact');
    const issue = issueDeTest(ECHEC_SANS_JET, { gagne: jet.success, net: jet.sl }, cat);
    const suites = matchOutcomes(def, { issue, roll: null }, cat).flatMap(({ consequence }) => consequence ?? []);
    if (!suites.length) return { applique };
    get().ecrireAuJournal(applique);
    jouerLesSuitesDIssue(get, set, suites, def, vise.ouvrageDe, issue, vise.chantier);
    return { applique, dejaDites: true };
  }
  const insert = etapesDuProduitFini(vise, step.icon, (role, { label }) => {
    const jete = garanti(paire[role === 'savant' ? 0 : 1], role, 'Test du créateur');
    const actor = garanti(herosDeLInterlude(get()).find((x) => x.id === jete.actorId), role, 'créateur de l’artefact');
    const test = garanti(jete.teste, role, 'Test du créateur');
    return { actor, test, titre: dataLabel(label), mods: [...[modDeLAtelier(get(), actor.id, test) ?? []].flat(), ...soutienDInterlude(get(), actor, test)] };
  }, cat);
  return { applique, insert };
};

/** La feuille `n` sans les ops qui tirent une Particularité ou une Malédiction, ou posent un Défaut. HEPG 45 l.195 */
const sansLesAleas = (n: Flow): Flow => (n.kind === 'effet' && n.effet.type === 'ops'
  ? { ...n, effet: { ...n.effet, ops: n.effet.ops.filter((o) => o.op !== 'rollTable' && !(o.op === 'poserDesQualites' && o.auChoix === 'defaut')) } } : n);

/** Le total des deux Tests du produit fini dit ce que devient l'artefact, né chez le héros du projet ou livré à qui l'a
 *  commandé : la conséquence de sa bande sur l'objet, puis ses ops sur chacun des créateurs. ADE II 04 l.102-115 */
const appliquerLeProduitFini: CascadeApplier = (get, set, step, _hero, sctx) => {
  const paire = paireDeLArtefact(step, sctx);
  if (!paire) return {};
  const cat = get().catalogue;
  const ouvrageDe = garanti(step.meta?.ouvrageDe, step.id, 'héros de l’artefact');
  const h = garanti(herosDeLInterlude(get()).find((x) => x.id === ouvrageDe), ouvrageDe, 'héros de l’artefact');
  const { produitFini } = creationDArtefact(cat);
  const def = garanti(activityById(produitFini.id, cat), produitFini.id, 'Activité du produit fini');
  const activite = { kind: 'activite', id: def.id } as const;
  const commandeDe = step.meta?.objetCommande;
  const chantier = commandeDe === undefined ? chantierDe(get, { heroId: h.id, uid: garanti(step.meta?.chantier, step.id, 'artefact achevé') }) : undefined;
  const sansAleas = chantier?.ouvrage.objet?.sansAleas;
  const ne = chantier ? { commande: undefined, ...garanti(naitreLOuvrage(get, chantier, activite, undefined), h.id, 'artefact achevé') } : livrerLOuvrage(get, set, h, garanti(commandeDe, step.id, 'artefact commandé'), activite);
  set(touchActors(get()));
  const applique = [ne.ligne];
  get().ecrireAuJournal(applique);
  const rangs = paire.map(bandRowOfStep);
  const { sl } = aggregateBatchRolls(rangs, 'summed-dr');
  const { success } = aggregateBatchRolls(rangs, 'tous');
  const createurs = [...new Set(paire.map((s) => garanti(s.actorId, s.id, 'créateur de l’artefact')))];
  const issue = issueDeTest(ECHEC_SANS_JET, { gagne: success, net: sl }, cat);
  const etapes = matchOutcomes(def, { issue, roll: null }, cat).flatMap(({ consequence, ops }): Flow[] => [
    ...(consequence ? [consequence] : []),
    ...(ops?.length ? createurs.map((heroId): Flow => ({ kind: 'effet', effet: { type: 'ops', on: 'heros', heroId, ops } })) : []),
  ]);
  const voulues = sansAleas ? etapes.map((e) => reecrireFlow(e, sansLesAleas)) : etapes;
  jouerFlowEntier(runFlow(get, set, { kind: 'sequence', etapes: voulues }, def.label, { heroId: h.id, objet: { uid: ne.objet.uid, ...(ne.commande ? { commande: ne.commande } : {}) } }, issue));
  return { applique, dejaDites: true };
};

// ── Catalogue d'Activités data-driven (`activities.json`, contexte 'interlude') ────────────────

/** Activités du catalogue proposables ICI au héros `hero` (contexte 'interlude', gate géographique `where`, livre de
 *  l'édition du héros `offertASonEdition`, geôle `refusDeLaGeole`, celles d'une bête `activitesDeLaBete`). Quand une bataille de masse est en attente de préparation
 *  (`massBattle.phase === 'prep'`), les Activités de PRÉPARATION (contexte 'bataille' + Discours) sont AJOUTÉES au
 *  catalogue : « Interlude c'est interlude », la préparation de bataille se joue DANS le menu d'Activités, pas sur un
 *  écran à part (ADE II 8 l.65 : budget d'Activités UNIQUE). Le rendu gate les prérequis (Infiltration ⇐ Planification,
 *  Sabotage ⇐ Repérage) et l'anti-répétition — cf. `battlePrepEntries`. Sans bataille pendante, catalogue inchangé.
 *  CRB 116 l.3-35 */
export function interludeCatalog(s: Pick<Jeu, 'compagnies' | 'massBattle'> & EtatDesParticipants & Partial<CatalogueDeLaPartie>, hero: Pick<Combatant, 'id' | 'progression' | 'career' | 'traits'>): ActivityDef[] {
  const cat = catalogueDu(s);
  const ouvertes = activitesDeLaBete(hero, cat);
  const place = positionDuGroupe(s)?.lieu ?? null;
  const edition = cleDeProgression(hero);
  const base = activitiesFor('interlude', cat).filter((d) => activityAvailableAt(d, place) && offertASonEdition(d, edition, cat) && refusDeLaGeole(s, hero.id, d) === null && (!ouvertes || ouvertes.includes(d.id)));
  if (s.massBattle?.phase !== 'prep' || estDetenu(s, hero.id) || ouvertes) return base;
  return [...base, ...battlePrepEntries(s.massBattle, cat).map((e) => e.def)];
}

/** Une Activité que `refusDOuvertureDActivite` a ouverte porte sa cible et sa compétence : leur absence ici
 *  est une faute du verdict, jamais un refus à taire. */
function ouverteSansCible(def: ActivityDef): never {
  throw new Error(`Activité « ${def.id} » ouverte par refusDOuvertureDActivite sans la cible ou la compétence que son ouverture lit.`);
}

/** Ouvre la modale d'une Activité du CATALOGUE (TOUTES les Activités à jet d'interlude passent ici), que le verdict
 *  `refusDOuvertureDActivite` ouvre : le choix `pratiquer` et le retrait de Mécénat le jugent.
 *  Le Test (voie, valeur, Difficulté, modificateurs) est le PRÉ-JET de l'Activité (`preJetDActivite`),
 *  celui qu'affiche son volet ; le résolveur n'annexe que ses champs propres : Test étendu en cours
 *  (`Chantier`), Talent et prix lié du tuteur `tuteur` (`learnTalent`), coût (`reputation`), objet
 *  étudié (`identify`). Cibles éventuelles : objet (`itemUid`), sort (`spellId` — achat immédiat), dépôt
 *  (`depotId`), Talent (`talentId`). */
function openCatalogActivity(get: Get, set: Set, heroId: string, def: ActivityDef, opts: CiblesChoisies, tuteur?: PrixResolu): void {
  const cat = get().catalogue;
  const activityId = def.id;
  const st = heroState(get(), heroId);
  const h = porteurParId(get(), heroId);
  if (!st || !h) return ouverteSansCible(def);
  // Champs de pending propres au résolveur (Test étendu, Talent, item…) — annexés à la fin.
  const extra: Partial<PendingActivity> = {};
  const chantier = def.ouvrage && chantierVise(get(), h, def, opts);
  if (def.ouvrage) {
    // LDB 23 l.74-102 ; LSS 42 l.17, l.50
    if (!chantier) return ouverteSansCible(def);
    const { proprietaire, ouvrage } = chantier;
    extra.chantier = { heroId: proprietaire.id, uid: ouvrage.uid };
    if (!seJoueDUnTest(ouvrage)) Object.assign(extra, { drBefore: ouvrage.fait, drTarget: ouvrage.cible });
    if (ouvrage.objet?.concoction !== undefined) extra.concoction = ouvrage.objet.concoction;
    if (objetDeLOuvrageEnCours(ouvrage, cat) !== undefined) extra.label = stepDetail(dataLabel(def.label), dataLabel(nomDeLOuvrage(ouvrage, cat)));
  } else if (def.resolver === 'invention') {
    extra.invention = garanti(idDObjet(st.composition?.ouvrage, cat), heroId, 'invention composée');
  } else if (def.resolver === 'dressageAnimal') {
    const { animalUid, disciplineId } = opts;
    if (animalUid === undefined || disciplineId === undefined) return ouverteSansCible(def);
    extra.dressage = { animalUid, disciplineId };
  } else if (def.resolver === 'learnTalent') {
    // LDB 23 l.66-72
    const opt = opts.talentId === undefined ? undefined : learnOptionOf(h, opts.talentId, cat);
    if (!opt || !tuteur) return ouverteSansCible(def);
    extra.talent = opts.talentId;
    extra.xpCost = opt.xpCost;
    Object.assign(extra, metaDuPrix(tuteur));
    extra.label = stepDetail(dataLabel(def.label), dataLabel(opt.label));
  } else if (def.resolver === 'identify' || def.resolver === 'reparationDArmure') {
    const { artefacts, armures } = ciblesDActivite(get(), h, def);
    const travail = armures.find((x) => x.cle === opts.itemUid);
    const item = travail?.item ?? artefacts.find((i) => i.uid === opts.itemUid);
    if (!item) return ouverteSansCible(def);
    extra.label = stepDetail(dataLabel(def.label), travail?.pour ? t('ajustement.titre', { objet: item.label }) : dataLabel(item.label));
  } else if (def.resolver === 'reputation') {
    // Réputation (LDB 23 l.228-234) : coût = « le maximum de vos revenus standards », dépensé DANS TOUS
    // LES CAS (même sur échec).
    const cost = coutDeReputation(get(), h, def.id);
    extra.costBrass = cost;
    extra.label = stepDetail(dataLabel(def.label), dataLabel(formatMoney(fromBrass(cost))));
  }
  if (def.designe) extra.designee = cibleDeLaComposition(get(), heroId, def, { cibles: opts }) ?? ouverteSansCible(def);
  const preJet = preJetDActivite(get(), heroId, def, opts) ?? ouverteSansCible(def);
  // Modificateurs NOMMÉS du pré-jet, fondus en UNE ligne de mod (`pa.mod`/`modLabel`), comme la Menace.
  const mod = preJet.mods.reduce((n, m) => n + m.value, 0);
  const ligneDeMod = mod ? { mod, modLabel: preJet.mods.map((m) => m.label).join(' + ') } : {};
  const dr = modificateursDeLActivite(get(), heroId, def.id).reduce((n, m) => n + (m.dr ?? 0), 0)
    + (chantier?.ouvrage.objet ? (chantier.ouvrage.objet.drDuPlan ?? 0) + drDesMatieres(chantier.ouvrage.objet.atouts, cat) : 0);
  set({
    pendingActivity: {
      heroId, kind: 'catalog', activityId, label: def.label,
      skillLabel: testSkillLabel(preJet.test, cat), skillValue: preJet.value, ligne: preJet.ligne,
      roll: null, target: preJet.ligne.target, ...ISSUE_AVANT_LE_JET,
      ...ligneDeMod,
      ...(dr ? { dr } : {}),
      teste: structuredClone(preJet.test), // #2097
      ...(opts.itemUid ? { itemUid: opts.itemUid } : {}),
      ...(opts.spellId ? { spellId: opts.spellId } : {}),
      ...(opts.depotId ? { depotId: opts.depotId } : {}),
      ...(opts.sourceId === undefined ? {} : { sourceId: opts.sourceId }),
      ...(opts.identite === undefined ? {} : { identite: opts.identite }),
      ...(opts.parTalent === undefined ? {} : { parTalent: opts.parTalent }),
      ...(preJet.contexte ? { contexte: preJet.contexte } : {}),
      ...extra,
      difficulty: preJet.difficulty,
    },
  });
}

/** Retrait d'un dépôt de Mécénat (ACE 12 l.57-65) : le dépôt est SOLDÉ, le rendu suit la bande du Test
 *  d'Évaluation (« profit de 20 % » / investissement / moitié / perte). */
function mecenatPayout(get: Get, set: Set, h: Combatant, depotId: IdDeDepot, payoutPct: number, source: SourceDuFait): EntreeDuJournal[] {
  const dep = (get().bank ?? []).find((d) => d.uid === depotId);
  if (dep?.kind !== 'mecenat') return [];
  set({ bank: (get().bank ?? []).filter((d) => d.uid !== depotId) });
  const payout = Math.floor((dep.brass * payoutPct) / 100);
  const depot = { genre: 'depot', cible: h.id, camp: campOf(h), depot: 'mecenat', montant: dep.brass } as const;
  if (payout <= 0) return [entreeDeFait(h, { ...depot, valeur: -1 }, source)];
  const credit = soloPayer(dep.heroId, fromBrass(payout));
  creditBourse(get, set, dep.heroId, credit[dep.heroId]);
  return [entreeDeFait(h, { ...depot, valeur: 0 }, source), ...faitsDuMouvement(get(), credit, 1, source)];
}

/** Issue d'un résolveur d'Activité : les lignes de journal + un `patch` de l'état d'interlude du
 *  héros (deltas NON exprimables en `GameOp` : DR du Test étendu, crédit différé des Revenus,
 *  compteur d'acharnement — fusionnés dans l'écriture finale de `jetValider('activite')`). */
interface ResolverResult { lines: EntreeDuJournal[]; patch?: Partial<InterludeHeroState>; closeOps?: GameOp[] }

/** Prend le gain des Revenus de `h`, comme le dit `prise` (`revenusAPrendre`), crédité après le gaspillage (`prendreLeGain`), et
 *  dit les modificateurs de la période qui y pèsent. LDB 08 l.110-118 ; LDB 22 ; LDB 23 l.191 ; CRB 048 l.143-155 ;
 *  Lustria 88 l.52 ; ADE3 09 l.31 */
function gagnerLesRevenus(get: Get, set: Set, h: Combatant, pct: number, prise: PriseDesRevenus): ResolverResult {
  const revenus = revenusAPrendre(get(), h, pct, prise);
  return { lines: [
    ...revenus.effets.flatMap(({ pct: part, meilleurDeDeux, ...m }) => [
      ...(part === undefined ? [] : [entreeDuModificateur({ ...m, pct: part }, 'revenus', get().catalogue)]),
      ...(meilleurDeDeux ? [entreeDuModificateur({ ...m, meilleurDeDeux }, 'revenus', get().catalogue)] : []),
    ]),
    ...prendreLeGain(get, set, h, revenus, 'cloture', (etape) => pushStep(set, etape, INTERLUDE_PURPOSE)),
  ] };
}

/** `h` regagne aux Revenus un des Standings perdus aux devoirs du rang (`regagnerUnStanding`) ; rend l'entrée du journal
 *  qui le dit, ou rien. Mute `h`. CRB 048 l.19 */
function regagnerUnStandingAuxRevenus(h: Combatant, cat: Catalogue): EntreeDuJournal[] {
  return regagnerUnStanding(h)
    ? [entreeDeFait(h, { genre: 'standing', cible: h.id, camp: campOf(h), valeur: 1, statut: actorStatus(h, cat), raison: 'revenus' })]
    : [];
}

/** Les Revenus de `h` (`gagnerLesRevenus`) : ils maintiennent le rang
 *  (`didRevenus`), rendent un Standing perdu aux devoirs du rang, lèvent l'interdit d'une autre ville
 *  (`Combatant.revenusInterditsAux`), et acquièrent les Activités que la période leur fait
 *  valoir. LDB 23 l.191-193 ; CRB 048 l.19 ;
 *  CRB 046 l.49 ; ADE3 06 l.40 ; ADE3 09 l.31 ; Salzenmund 71 l.96 */
function prendreLesRevenus(get: Get, set: Set, h: Combatant, pct: number, prise: PriseDesRevenus): ResolverResult {
  const cat = get().catalogue;
  const { lines } = gagnerLesRevenus(get, set, h, pct, prise);
  const parEvenement = revenusDeLaPeriode(get(), dansLaCarriere(h, prise.gain?.carriere), prise.sourceId);
  lines.push(...regagnerUnStandingAuxRevenus(h, cat));
  if (h.revenusInterditsAux && lieuDuGroupe(get())) h.revenusInterditsAux = interditsIci(get(), h);
  // Les Activités que la période fait valoir aux Revenus : leur réussite est acquise. CRB 046 l.49
  for (const id of parEvenement.effets.flatMap((m) => m.activitesComptees ?? [])) {
    const comptee = garanti(activityById(id, get().catalogue), id, 'Activité comptée aux Revenus');
    lines.push(...jouerLesOpsDIssue(get, set, h, opsDeReussite(comptee) ?? [], comptee, issueDeMarge(0)));
  }
  return { lines, patch: { didRevenus: true } };
}

/** L'Activité `def` compte-t-elle comme les Revenus pour `h` : sa carrière en est, ou toutes. CRB 048 l.131 ; LSS 41 l.9 */
const compteCommeLesRevenus = (def: ActivityDef | undefined, h: Combatant): boolean =>
  def?.compteCommeRevenus === 'toutes' || (!!h.career && !!def?.compteCommeRevenus?.some((c) => c === h.career));

/** Les Revenus que vaut l'Activité `pa` pour le héros dont la carrière la compte comme telle (`compteCommeRevenus`) :
 *  toute la part sur une réussite de l'Activité, la moitié sur son échec ; rien pour un autre héros. CRB 048 l.131, l.153 */
function revenusDeLActivite(get: Get, set: Set, pa: PendingActivity, h: Combatant, reussie: boolean): ResolverResult {
  const def = pa.activityId === undefined ? undefined : activityById(pa.activityId, get().catalogue);
  return compteCommeLesRevenus(def, h) ? prendreLesRevenus(get, set, h, reussie ? 100 : 50, { gain: { carriere: h.career, reussi: reussie } }) : { lines: [] };
}

/** Ce que gagne qui sème la dissension avec succès : la foule contre sa cible, et l'oreille d'une foule contre une autre.
 *  LDB 23 l.244, l.248 ; CRB 048 l.133, l.137 */
const FOULE_ACQUISE = ['foule-acquise', 'oreille-d-une-foule'] as const satisfies readonly EffetDurableId[];

/** Réputation : `costBrass` dépensé dans tous les cas ; le `statusMod` de `delta` vaut « pour la prochaine aventure », il se
 *  pose à la clôture (`closeOps`, appliqués par `cloreLInterlude`). LDB 23 l.228-234 ; CRB 048 l.188 */
function depenserPourLaReputation(get: Get, set: Set, h: Combatant, costBrass: number, delta: number, source: SourceDuFait | undefined): ResolverResult {
  const lines: EntreeDuJournal[] = [entreeDeFait(h, faitDArgent(h, -costBrass), source)];
  payWithAllocation(get, set, { debits: soloPayer(h.id, fromBrass(costBrass)), motif: 'interlude' });
  if (delta === 0) return { lines };
  const op = { op: 'statusMod', amount: delta, pourLaProchaineAventure: 'pendant' } as const;
  lines.push({ sorte: 'differe', echeance: 'cloture', fait: { genre: 'effet', cible: h.id, camp: campOf(h), op, valeur: 1 }, nom: nomDe(h) });
  return { lines, closeOps: [op] };
}

/** Réputation SANS Test d'une entrée qui n'en déclare pas (`activityRolls`) : le coût dépensé, +1 de Standing posé à la
 *  clôture ; le choix `pratiquer` l'a jugée (`refusDeLaComposition`). CRB 048 l.188 */
function reputationSansTest(get: Get, set: Set, heroId: string, def: ActivityDef): void {
  const h = garanti(herosDeLInterlude(get()).find((x) => x.id === heroId), heroId, 'héros de l’interlude');
  const source: EffectSource = { kind: 'activite', id: def.id };
  const r = depenserPourLaReputation(get, set, h, coutDeReputation(get(), h, def.id), 1, { entite: source });
  differerALaCloture(get, set, heroId, { ops: r.closeOps ?? [], ctx: gelerOpsCtx({ idNeuf: get().forgerUnId, auteurId: null, label: def.label, source }) });
  depenserDesActivites(get, set, heroId, def);
  set(touchActors(get()));
  for (const l of r.lines) get().ecrireAuJournal(l);
}

/** Dressage que le Talent du héros `h` réussit d'office (`voiesParGroupe`) : l'Activité dépensée, aucun dé de Test, l'effet
 *  d'une réussite ; le choix `pratiquer` l'a jugé (`refusDeLaComposition`). ADE3 70 l.5 */
function dressageSansTest(get: Get, set: Set, h: Combatant, def: ActivityDef, { animalUid, disciplineId }: CiblesChoisies): void {
  if (animalUid === undefined || disciplineId === undefined) return ouverteSansCible(def);
  const lines = resoudreLeDressage(get, set, h, { animalUid, disciplineId }, 'interlude', joursParSemaine(get().catalogue));
  depenserDesActivites(get, set, h.id, def);
  for (const l of lines) get().ecrireAuJournal(l);
}

/** Ce résolveur appartient-il à la famille INTERLUDE (`RESOLVER_OWNER`) ? */
const ownedByInterlude = (r: ActivityResolver): r is ResolverOf<'interlude'> => RESOLVER_OWNER[r] === 'interlude';

/** Dispatch des résolveurs BESPOKE d'issue d'Activité (`ActivityDef.resolver` + bandes `resolver`) —
 *  chacun RÉUTILISE une logique PURE existante et implémente la règle RAW vérifiée. Le `patch` porte
 *  les deltas d'état d'interlude (le `set` final est fait par `jetValider('activite')`). FERMÉ sur le
 *  sous-ensemble POSSÉDÉ par l'interlude (`RESOLVER_OWNER`) : un résolveur d'une autre famille qui
 *  arriverait ici est une erreur de routage, elle CRIE. */
function runActivityResolver(get: Get, set: Set, resolver: ActivityResolver, pa: PendingActivity, h: Combatant, st: InterludeHeroState, bande?: Pick<OutcomeBand, 'payoutPct'>): ResolverResult {
  if (!ownedByInterlude(resolver)) {
    throw new Error(`résolveur ${resolver} (famille ${RESOLVER_OWNER[resolver]}) invoqué par le dispatch d'INTERLUDE`);
  }
  const cat = get().catalogue;
  switch (resolver) {
    case 'dressageAnimal': {
      if (!pa.success || !pa.dressage) return { lines: [] };
      return { lines: resoudreLeDressage(get, set, h, pa.dressage, 'interlude', joursParSemaine(cat)) };
    }
    case 'income': {
      // Revenus : le gain du Statut à la part de la bande (`payoutPct`), crédité après le gaspillage ; une autre Activité
      // à `income` qui compte son propre Statut (`statut`) n'en a que le gain, sauf à compter comme les Revenus ; les Revenus par une Source de
      // l'Entreprise du héros, au Statut de la Source, la Source notée pour son repos. LDB 08 l.110-118 ; LDB 23 l.191 ;
      // CRB 048 l.143-155 ; Lustria 88 l.49-52 ; ADE3 06 l.40 ; ADE3 18 l.27 ; ADE3 19 l.25
      const def = pa.activityId === undefined ? undefined : activityById(pa.activityId, cat);
      const pct = bande?.payoutPct ?? 100;
      const gain = { carriere: carriereDesRevenus(h, pa.identite, cat), reussi: pa.success, parTalent: pa.parTalent };
      if (def?.statut) return compteCommeLesRevenus(def, h) ? prendreLesRevenus(get, set, h, pct, { statut: def.statut, gain }) : gagnerLesRevenus(get, set, h, pct, { statut: def.statut });
      const source = sourceDuHeros(get(), h.id, pa.sourceId);
      const emprunt = pa.identite === undefined ? undefined : { ...garanti(entreeDe('careerLevels', pa.identite, cat), pa.identite, 'identité').status, impose: true } as const;
      const revenus = prendreLesRevenus(get, set, h, pct, source ? { statut: source.statut, sourceId: source.id } : { statut: emprunt, gain });
      if (!source) return revenus;
      return { ...revenus, lines: [...revenus.lines, ...jouerLesSuitesDuGain(get, set, h, source.id)], patch: { ...revenus.patch, sourcesDeRevenus: [...st.sourcesDeRevenus ?? [], source.id] } };
    }
    case 'learnTalent': {
      // Apprentissage particulier (LDB 23 l.66-72) : « Sur un succès, vous avez appris le Talent. Sinon,
      // vous avez échoué […] et gagnez un modificateur de +10 pour chaque tentative ratée » ; « dépensant
      // en vain des PX et de l'argent » → argent du tuteur ET PX consommés MÊME sur échec.
      const cle = pa.talent;
      if (!cle) return { lines: [] };
      // Tuteur payé dans TOUS les cas — débité APRÈS l'écriture des PX (`depenserPx`) : la Bourse se lit
      // sur l'acteur écrit (`actorIn`).
      const tuteur = garanti(prixDeLEtape(get(), pa, h.id), cle, 'prix du tuteur');
      const activite = activitySource(pa);
      const sourceDuTuteur = activite ? { entite: activite } : undefined;
      if (pa.success) {
        // Achat jugé avant la confirmation (`refusDeConfirmerLActivite`) : sans Talent acquis, rien n'est débité.
        const ligne = apprendreLeTalent(get, set, h, cle, tuteur, sourceDuTuteur);
        if (ligne && h.echecsDApprentissage?.[cle]) set((s) => ecrireLePorteur(s, h.id, ({ echecsDApprentissage: { [cle]: _, ...autres } = {}, ...c }) => ({ ...c, echecsDApprentissage: autres })));
        return { lines: ligne ? [ligne] : [] };
      }
      depenserPx(get, set, h.id, (lu) => ({ ...lu, xp: Math.max(0, (lu.xp ?? 0) - (pa.xpCost ?? 0)) }), sourceDuTuteur); // PX perdus en vain (échec)
      const echecs = (h.echecsDApprentissage?.[cle] ?? 0) + 1;
      set((s) => ecrireLePorteur(s, h.id, (c) => ({ ...c, echecsDApprentissage: { ...c.echecsDApprentissage, [cle]: echecs } })));
      payerLeTuteur(get, set, h.id, tuteur, sourceDuTuteur);
      return { lines: [entreeDeCompte({ flux: 'interlude', quoi: 'apprentissageRate', par: { id: h.id, nom: nomDe(h) }, talent: parseRefKey(cle), bonus: bonusDesEchecs(echecs) })] };
    }
    case 'reparationDArmure': {
      // ADE3 24 l.26-30 ; ADE3 22 l.27
      const def = garanti(activityById(garanti(pa.activityId, resolver, 'Activité du catalogue'), cat), resolver, 'Activité du catalogue');
      const travail = ciblesDActivite(get(), h, def).armures.find((x) => x.cle === pa.itemUid);
      if (!travail || !pa.success || pa.sl <= 0) return { lines: [] };
      const { item, pour } = travail;
      const total = paARendre(item, cat, pour);
      const pointsRendus = Math.min(total, pa.sl);
      remettreEnEtat(item, cat, pointsRendus, pour);
      recomputeLoadout(h, cat);
      const activite = activitySource(pa);
      const fait = pour
        ? faitDObjet(h, objetTenu(item), 'ajustee', pointsRendus, pointsRendus < total ? { reste: total - pointsRendus } : {})
        : faitDObjet(h, objetTenu(item), 'reparee', pointsRendus);
      return { lines: [entreeDeFait(h, fait, activite ? { entite: activite } : undefined)] };
    }
    case 'identify': {
      // ADE II 04 l.43-52 ; paliers du cœur, CRB 024 l.97-108
      const { paliers } = getTestPolicy(cat);
      const it = (h.items ?? []).find((i) => i.uid === pa.itemUid);
      if (!it) return { lines: [] };
      const activite = activitySource(pa);
      const apprend = (x: ConnaissanceDObjet) => ({ lines: [entreeDeFait(h, faitDeConnaissance(h, objetTenu(it), x), activite ? { entite: activite } : undefined)] });
      if (pa.success) {
        if (isImpressiveSuccess(pa.success, pa.sl, paliers) || pa.sl < paliers.normal) { // ADE II 04 l.45-46, l.48
          revelerLObjet(it);
          it.magicKnown = true;
          return apprend({ issue: 'identifiee', valeur: 1, magie: true });
        }
        delete it.identified; // ADE II 04 l.47
        return apprend({ issue: 'identifiee', valeur: 1 });
      }
      if (isImpressiveFailure(pa.success, pa.sl, paliers)) { // ADE II 04 l.51-52
        return { lines: seMeprendre(get, set, h, { objet: it.uid, ...(activite ? { activite } : {}), nombre: isAstoundingFailure(pa.success, pa.sl, paliers) ? 2 : 1, soupcons: [] }) };
      }
      if (pa.sl <= -2) return apprend({ issue: 'meprise', valeur: 0 }); // ADE II 04 l.50-52
      return { lines: [] }; // ADE II 04 l.49
    }
    case 'masterWeapon': {
      const it = (h.items ?? []).find((i) => i.uid === pa.itemUid);
      if (!it?.trappingId) return { lines: [] };
      const maitrisee = it.trappingId;
      set((s) => ecrireLePorteur(s, h.id, (c) => ({ ...c, masteredWeapons: [...new Set([...(c.masteredWeapons ?? []), maitrisee])] })));
      const activite = activitySource(pa);
      return { lines: [entreeDeFait(h, faitDAcquis(h, { quoi: 'maitrise', objet: objetTenu(it) }, false), activite ? { entite: activite } : undefined)] };
    }
    case 'identifyByResearch': {
      // ACE 12 l.33-42 ; paliers du cœur, CRB 024 l.97-108
      const def = garanti(activityById(pa.activityId ?? '', cat), h.id, 'Activité du jet');
      const it = ciblesDActivite(get(), h, def).artefacts.find((i) => i.uid === pa.itemUid);
      if (!it) return { lines: [] };
      const activite = activitySource(pa);
      const apprend = (x: ConnaissanceDObjet) => ({ lines: [entreeDeFait(h, faitDeConnaissance(h, objetTenu(it), x), activite ? { entite: activite } : undefined)] });
      if (pa.sl >= getTestPolicy(cat).paliers.impressionnant) {
        revelerLObjet(it);
        it.magicKnown = true;
        return apprend({ issue: 'identifiee', valeur: 1, magie: true });
      }
      if (pa.success) {
        it.magicKnown = true;
        return apprend({ issue: 'magique', valeur: 1 });
      }
      return { lines: [] };
    }
    case 'memorizeDiscount': {
      if (!pa.spellId) return { lines: [] };
      // ACE 12 l.55
      jouerAchatDeProgression(get, set, { verbe: 'acheterLeSort', args: [h.id, pa.spellId] }, { discountXp: Math.max(0, pa.sl) * 100 });
      return { lines: [] };
    }
    case 'combatTraining': {
      // Entraînement au Combat (LDB 23 l.205-209) : « sur un succès, vous pouvez inverser un Test de
      // la Compétence associée une fois pendant votre prochaine aventure » — jeton d'inversion SCOPÉ
      // (op existant, MÊME canal que « Observer une cible »).
      const competence = pa.teste.skill;
      if (!competence || !pa.success) return { lines: [] };
      return { lines: applyOps(h, [{ op: 'grantReverseToken', skill: competence }], { idNeuf: get().forgerUnId, auteurId: null, label: pa.label, source: activitySource(pa), catalogue: cat }) };
    }
    case 'punchausen': {
      // AA 12 l.45-49
      const competence = pa.teste.skill;
      if (!pa.success || !competence) return { lines: [] };
      const ops: GameOp[] = [{ op: 'grantReverseToken', skill: competence }, { op: 'money', montant: { brass: { times: { of: { dice: { n: 2, sides: 10 } }, factor: PA_PER_SC } } } }];
      return { lines: jouerDesOps(get, set, h, ops, { idNeuf: get().forgerUnId, auteurId: null, label: pa.label, source: activitySource(pa), catalogue: cat }) };
    }
    case 'reputation': {
      const entite = activitySource(pa);
      return depenserPourLaReputation(get, set, h, pa.costBrass ?? 0,
        isAstoundingSuccess(pa.success, pa.sl, getTestPolicy(cat).paliers) ? 2 : pa.success ? 1 : isAstoundingFailure(pa.success, pa.sl, getTestPolicy(cat).paliers) ? -1 : 0,
        entite && { entite });
    }
    case 'dissensionScout': {
      // Semer la dissension (LDB 23 l.236-248), 1ʳᵉ des DEUX Activités requises : Ragot Accessible
      // pour repérer les personnalités influentes du coin — débloque la 2ᵉ Activité (Charme) CETTE
      // interlude ; aucun effet mécanique en soi (pas de GameOp : la 2ᵉ Activité seule agit).
      if (!pa.success) {
        const revenus = revenusDeLActivite(get, set, pa, h, false);
        return { lines: revenus.lines, patch: { ...revenus.patch } };
      }
      return { lines: [], patch: { dissensionReady: true } };
    }
    case 'dissensionEmeute': {
      // LDB 23 l.242-248 ; CRB 048 l.133-137
      const revenus = revenusDeLActivite(get, set, pa, h, pa.success);
      const cible = pa.designee;
      const gagnes = pa.success && cible ? applyOps(h, FOULE_ACQUISE.map((effet) => ({ op: 'effetDurable', effet, cible, pourLaProchaineAventure: 'pendant' })), { idNeuf: get().forgerUnId, auteurId: null, label: pa.label, source: activitySource(pa), catalogue: cat }) : [];
      return { lines: [...revenus.lines, ...gagnes], patch: { ...revenus.patch, dissensionReady: false } };
    }
    case 'invention': {
      // Plan d'une invention : CRB 048 l.165, l.169
      const id = garanti(pa.invention, h.id, 'invention du Plan');
      const bonus = Math.max(0, pa.sl);
      if (pa.success) porterLePlan(get, h, garanti(activityById(pa.activityId ?? '', cat), h.id, 'Activité du Plan'), id, bonus);
      const plan = { genre: 'ouvrage', cible: h.id, camp: campOf(h), ouvrage: { id }, etape: 'planifie' } as const;
      return { lines: [entreeDeFait(h, pa.success ? { ...plan, valeur: 1, bonus } : { ...plan, valeur: -1 })] };
    }
    // Résolveurs d'interlude SANS branche ici : leur issue est produite en amont (`entrainement` par
    // `entrainementStart`, `mecenat` par `bankDeposit`/`bankWithdraw` ; `knowledgeResearch` est gaté à
    // l'ouverture, son issue vient de ses bandes `outcomes` ; les Activités que joue un verbe hors du catalogue :
    // `changerDeCarriere`, `commanderLObjet`, `solderLaFaveur`, `ouvrirLeRituel` ; `evasion`, son Test étendu par `ouvrirLEvasion` ; `amende`, par `payerLAmende`). Cas ÉNUMÉRÉS, jamais un `default` qui avale.
    case 'entrainement':
    case 'mecenat':
    case 'knowledgeResearch':
    case 'passageDeNiveau':
    case 'changementDeCarriere':
    case 'commande':
    case 'rachatDeFaveur':
    case 'ritualFocus':
    case 'evasion':
    case 'amende':
      return { lines: [] };
    default: {
      const jamais: never = resolver;
      throw new Error(`résolveur d'interlude non dispatché : ${String(jamais)}`);
    }
  }
}

/** Les Particularités du catalogue (sous-type `particularite`) que `item` ne porte pas, ni en propre ni de famille, hors
 *  `deja`. ADE II 04 l.51-52 */
function particularitesASoupconner(item: ItemInstance, deja: readonly string[], cat: Catalogue): string[] {
  const exclues = new Set([...qualitesDeLObjet(item, cat).map((r) => r.id), ...deja]);
  return collectionDuCatalogue('qualities', cat).filter((q) => q.subType === 'particularite' && !exclues.has(q.id)).map((q) => q.id);
}

/** `h` se méprend sur l'objet étudié (`etude`) : un dé désigne chaque Particularité qu'il lui prête à tort, la seule
 *  candidate sans dé ; toutes désignées, l'objet les porte et l'entrée rendue le dit. ADE II 04 l.51-52 */
function seMeprendre(get: Get, set: Set, h: Combatant, etude: SoupconDObjet): EntreeDuJournal[] {
  const item = garanti(h.items?.find((i) => i.uid === etude.objet), etude.objet, 'objet étudié');
  const { activite, soupcons } = etude;
  const parmi = soupcons.length < etude.nombre ? particularitesASoupconner(item, soupcons, get().catalogue) : [];
  if (parmi.length === 1) return seMeprendre(get, set, h, { ...etude, soupcons: [...soupcons, parmi[0]] });
  if (parmi.length) {
    pushDie(set, {
      id: `qualiteDObjet-${h.id}`, kind: 'qualiteDObjet', actorId: h.id, icon: 'navigation/des',
      label: stepDetail(t('step.qualiteDObjet'), dataLabel(item.label)), spec: { n: 1, sides: parmi.length },
      meta: { etude: { ...etude, parmi } },
    }, INTERLUDE_PURPOSE);
    return [];
  }
  const [premier, ...autres] = soupcons.map((id) => ({ id }));
  if (premier) item.suspectedQualities = [...new Set([...(item.suspectedQualities ?? []), ...soupcons])];
  return [entreeDeFait(h, faitDeConnaissance(h, objetTenu(item), { issue: 'meprise', valeur: 0, ...(premier ? { soupcons: [premier, ...autres] } : {}) }), activite ? { entite: activite } : undefined)];
}

/** Passer commande (LDB 23 l.178-184 ; CRB 048 l.78-84) : marchandise chiffrée hors du stock ordinaire (`orderBlockOf`,
 *  porte d'entrée PARTAGÉE avec `orderCatalog`) payée MAINTENANT, « achevé après votre prochaine
 *  aventure » (livré à l'ouverture du prochain interlude). 1 article par Activité, bêtes et véhicules vendus compris, celle de l'édition du héros
 *  (`activiteDeLEdition`). ADE3 69 l.13 */
export function orderItem(get: Get, set: Set, heroId: string, articleId: IdDArticle): void {
  const st = heroState(get(), heroId);
  const h = herosDeLInterlude(get()).find((x) => x.id === heroId);
  if (refuseSi(get, set, (s) => refusDeCommande(s, heroId, articleId))) return;
  const cat = get().catalogue;
  const article = catalogEntryOf(articleId, cat);
  if (!st || !h || !article) return;
  const price = prixDeLaCommande(h, articleId, cat);
  const planifiee = inventionsPlanifiees(h, cat).find((x) => x.resultat === articleId);
  const debits = soloPayer(heroId, fromBrass(price));
  payWithAllocation(get, set, { debits, motif: 'interlude' });
  if (planifiee) ecrireLOuvrage(chantierDe(get, { heroId, uid: planifiee.uid }).proprietaire, planifiee.uid, undefined);
  const commande = activiteDeLEdition(h, 'commande', cat);
  const source = { entite: { kind: 'activite', id: commande.id } } as const;
  const verses = planifiee ? [] : verserLesComposants(get, set, heroId, composantsACommander(garanti(articleACommander(articleId, cat), articleId, 'article commandé')), source).faits;
  set(touchActors(get()));
  mettreEnAttente(set, { genre: 'commande', heroId, articleId });
  depenserDesActivites(get, set, heroId, commande);
  const differe: EntreeDuJournal = { sorte: 'differe', echeance: 'prochainInterlude', fait: faitDePossession(h, article.unit ? { custom: dataLabel(article.label) } : { trapping: parseRefKey(articleId).id, nom: dataLabel(article.label) }, 1), nom: nomDe(h) };
  for (const e of [...faitsDuMouvement(get(), debits, -1, source), ...verses, differe]) get().ecrireAuJournal(e);
}

/** Paie le tuteur de l'Activité `source` : son prix `tuteur`, ou la Faveur que lui doit un détenu (`enGeole.faveur`).
 *  DSLF 094 l.9-11 */
function payerLeTuteur(get: Get, set: Set, heroId: string, tuteur: PrixResolu, source: SourceDuFait | undefined): void {
  const detenu = detentionDe(get(), heroId);
  if (!detenu) return void payerLePrix(get, set, tuteur, source);
  const faveur = source?.entite ? activityById(source.entite.id, get().catalogue)?.enGeole?.faveur : undefined;
  if (faveur) get().accorderLaFaveur(heroId, faveur, t('favor.tuteurDeGeole.owedTo', { lieu: nomDuLieu(get().worldMap, detenu.lieu.lieu) }), t('favor.tuteurDeGeole.desc'), 'due');
}

/** Acquiert le Talent de clé `cle` (`cleDuTalentAApprendre`) hors carrière pour `h` (PX du Talent, effets d'acquisition), puis paie le tuteur
 *  `tuteur` ; débité APRÈS l'écriture des PX (`depenserPx`) : la Bourse se lit sur l'acteur écrit. Rend l'entrée du
 *  Talent acquis, ou `null` sans Talent acquis (rien n'est débité). LDB 23 l.66-72 ; CRB 048 l.224-226 */
function apprendreLeTalent(get: Get, set: Set, h: Combatant, cle: IdDeTalentAApprendre, tuteur: PrixResolu, source: SourceDuFait | undefined): EntreeDuJournal | null {
  const cat = get().catalogue;
  const talent = parseRefKey(cle);
  let r: ReturnType<typeof engineBuyTalent> | undefined;
  depenserPx(get, set, h.id, (lu) => {
    const appris = structuredClone(lu);
    const maximaAvant = maximaDesReserves(appris, cat);
    r = engineBuyTalent(appris, talent.id, talent.spec, cat); // débite les PX + acquiert le Talent
    if (!r.ok) return lu;
    applyTalentAcquisition(appris, talent.id, talent.spec, cat);
    ecrireLesGrimoires(appris, cat);
    reporterLaHausseDesMaxima(appris, maximaAvant, cat);
    return appris;
  }, source);
  if (!r?.ok) return null;
  payerLeTuteur(get, set, h.id, tuteur, source);
  return entreeDeFait(h, faitDAcquis(h, { quoi: 'talent', talent }, true), source);
}

/** Apprentissage SANS Test d'un modèle qui n'en demande pas (`ModeleDeProgression.apprentissage`) : Talent acquis, tuteur
 *  `tuteur` payé ; l'Activité est consommée. CRB 048 l.224-226 */
function apprentissageSansTest(get: Get, set: Set, heroId: string, def: ActivityDef, cle: IdDeTalentAApprendre, tuteur: PrixResolu): void {
  const h = porteurParId(get(), heroId);
  if (!h) return;
  const ligne = apprendreLeTalent(get, set, h, cle, tuteur, { entite: { kind: 'activite', id: def.id } });
  if (!ligne) return;
  depenserDesActivites(get, set, heroId, def);
  get().ecrireAuJournal(ligne);
}

/** Entraînement hors carrière, sans Test (achat direct comme Passer commande/Banque) : coût en PX hors carrière
 *  (`coutDeLAugmentation`) et tuteur `tuteur`, lié (`prixDuTuteur`). `opt` recalculée ICI depuis les données du héros
 *  (`optionDEntrainement`).
 *  Une Compétence de Base hors carrière encore inconnue est ACQUISE à 0 Augmentation puis augmentée
 *  (même geste qu'`acheterLaCompetence`, LDB 09 l.42). LDB 23 l.132-136 ; CRB 048 l.216 */
function entrainementStart(get: Get, set: Set, heroId: string, def: ActivityDef, cle: string, tuteur: PrixResolu): void {
  const st = heroState(get(), heroId);
  const h = porteurParId(get(), heroId);
  const opt = h && optionDEntrainement(h, cle, get().catalogue);
  if (!st || !h || !opt) return;
  const { kind, id, spec } = opt;
  const cat = get().catalogue;
  const source: SourceDuFait = { entite: { kind: 'activite', id: def.id } };
  let r: ReturnType<typeof engineBuyCharAdvance> | undefined;
  const accepte = depenserPx(get, set, heroId, (lu) => {
    const entraine = structuredClone(lu);
    const maximaAvant = maximaDesReserves(entraine, cat);
    if (kind === 'caracteristique') r = engineBuyCharAdvance(entraine, id, false, cat);
    else {
      if (!entraine.skills.some((k) => k.id === id && memeSpecialisation(k.spec, spec))) {
        entraine.skills.push({ id: id, spec, characteristic: skillCharacteristicById(id, cat, entraine.species), advances: 0 });
      }
      r = engineBuySkillAdvance(entraine, { id, spec }, false, undefined, cat);
    }
    if (!r.ok) return lu;
    reporterLaHausseDesMaxima(entraine, maximaAvant, cat);
    return entraine;
  }, source);
  if (!accepte) return;
  if (r?.ok === false) {
    refuserGeste(get, set, { motif: 'progressionRefusee', qui: nomDe(h), quoi: kind === 'caracteristique' ? { kind, char: id } : { kind, competence: { id, spec } }, raison: r.reason });
    return;
  }
  // Tuteur débité APRÈS les Augmentations : la Bourse se lit sur l'acteur écrit (`actorIn`).
  payerLeTuteur(get, set, h.id, tuteur, source);
  depenserDesActivites(get, set, heroId, def);
  get().ecrireAuJournal(entreeDeFait(h, faitDAcquis(h, opt.kind === 'caracteristique' ? { quoi: 'caracteristique', caracteristique: { id: opt.id } } : { quoi: 'competence', competence: { id: opt.id, ...(opt.spec === undefined ? {} : { spec: opt.spec }) } }, true), source));
  if (opt.kind === 'caracteristique') accomplirLActe(get, set, heroId, (c) => jouerLAugmentation(get, set, c, opt.id));
}

/** Ce que le tuteur d'une Activité enseigne : un Talent, ou l'option d'Entraînement (`cleDEntrainement`). */
type CibleDuTuteur = Extract<Cloture, { verbe: 'reprendreAvecLeTuteur' }>['cible'];

/** Prend l'Activité à tuteur `def` du héros `heroId` sur `cible`, que le choix `pratiquer` a jugée (`refusDApprentissage`,
 *  `refusDEntrainement`) : le prix de son tuteur à la période (`prixDuTuteurALaPeriode`) se lie à la porte, puis
 *  l'Activité reprend (`reprendreAvecLeTuteur`). LDB 23 l.66-72, l.132-136 ; CRB 048 l.214-226 */
function prendreLeTuteur(get: Get, set: Set, heroId: string, def: ActivityDef, cible: CibleDuTuteur): void {
  const h = garanti(porteurParId(get(), heroId), heroId, 'participant de l’interlude');
  const cat = get().catalogue;
  const opt = 'talent' in cible ? learnOptionOf(h, cible.talent, cat) : optionDEntrainement(h, cible.entrainement, cat);
  const prix = prixDuTuteurALaPeriode(get(), heroId, def.id, garanti(opt, heroId, 'option du tuteur'));
  const lie = lierLaSuite(get, set, { verbe: 'reprendreAvecLeTuteur', heroId, activite: def.id, cible, prix, label: def.label });
  if (lie !== MAIN_RENDUE) jouerLesClotures(get, set, [lie]);
}

/** Reprend l'Activité de `c` sur sa cible, le prix de son tuteur lié : hors de la bourse de son héros, refusée sans être
 *  consommée ; sinon l'Apprentissage à Test ouvre son jet, qui paie à sa clôture, l'Apprentissage sans Test et
 *  l'Entraînement s'achètent et paient aussitôt. LDB 23 l.66-72, l.132-136 ; CRB 048 l.214-226 */
function reprendreAvecLeTuteur(get: Get, set: Set, c: Extract<Cloture, { verbe: 'reprendreAvecLeTuteur' }>): void {
  const tuteur = resoudreLePrix(get(), c.prix, c.heroId);
  if (refuseSi(get, set, (s) => refusDuPrix(s, tuteur))) return;
  const def = garanti(activityById(c.activite, get().catalogue), c.activite, 'Activité du tuteur');
  const h = garanti(porteurParId(get(), c.heroId), c.heroId, 'participant de l’interlude');
  if ('entrainement' in c.cible) entrainementStart(get, set, c.heroId, def, c.cible.entrainement, tuteur);
  else if (modeleDe(h).apprentissage.test) openCatalogActivity(get, set, c.heroId, def, { talentId: c.cible.talent }, tuteur);
  else apprentissageSansTest(get, set, c.heroId, def, c.cible.talent, tuteur);
}

/** Les Revenus `def` du héros `heroId`, que le choix `pratiquer` a jugés, après ce que sa carrière place avant eux
 *  (`careers.avantLesRevenus`), joué une fois par Activité : ils reprennent (`reprendreLesRevenus`) une fois ses dés, ses
 *  Tests et ses choix clos. Salzenmund 71 l.69 */
function prendreApresLeTirage(get: Get, set: Set, heroId: string, def: ActivityDef, avant: Flow): void {
  cloturer(get, set, runFlow(get, set, avant, def.label, { heroId, activite: def.id }), [{ verbe: 'reprendreLesRevenus', heroId, activite: def.id }]);
}

/** Reprend les Revenus de `c` : rejugés (`refusDeRevenus`) sans l'interdit de ville que leur tirage vient de poser, qui ne
 *  vaut que pour les suivants, puis ouverts. Salzenmund 71 l.69, l.96 */
function reprendreLesRevenus(get: Get, set: Set, c: Extract<Cloture, { verbe: 'reprendreLesRevenus' }>): void {
  const def = garanti(activityById(c.activite, get().catalogue), c.activite, 'Activité de Revenus');
  if (refuseSi(get, set, (s) => refusDeRevenus({ ...s, ...ecrireActeur(s, c.heroId, (h) => ({ ...h, revenusInterditsAux: undefined })) }, c.heroId, def))) return;
  openCatalogActivity(get, set, c.heroId, def, {});
}

/** Le patch qui retire à `h` les modificateurs du tirage de ses Revenus une fois ceux-ci pris (`sansLeTirageDesRevenus`).
 *  Salzenmund 71 l.69 */
function leverLeTirage(s: Jeu, h: Combatant, cat: Catalogue): Pick<Jeu, 'interlude'> {
  const st = s.interlude?.perHero[h.id];
  return { interlude: s.interlude && st?.modificateurs
    ? { ...s.interlude, perHero: { ...s.interlude.perHero, [h.id]: { ...st, modificateurs: sansLeTirageDesRevenus(st.modificateurs, h, cat) } } }
    : s.interlude };
}

/** Joue sur `h` les ops d'issue `ops` de l'Activité `def` sous l'issue `issue` : une issue sans objet se DIT (`applyOps` la tait),
 *  le reste suit le chemin d'une feuille (`jouerDesOps`). Rend les lignes du journal. ACE 12 l.15 */
function jouerLesOpsDIssue(get: Get, set: Set, h: Combatant, ops: GameOp[], def: ActivityDef, issue: IssueDeTest): EntreeDuJournal[] {
  const source: EffectSource = { kind: 'activite', id: def.id };
  const lines: EntreeDuJournal[] = [];
  const sansObjet = reussiteSansObjet(h, ops, { issue, source });
  if (sansObjet) lines.push(entreeSansObjet(h, sansObjet));
  lines.push(...jouerDesOps(get, set, h, ops, { idNeuf: get().forgerUnId, auteurId: null, label: def.label, source, issue, catalogue: get().catalogue }));
  return lines;
}

/** Joue les `suites` de l'issue `issue` de l'Activité `def`, portées par le héros `heroId` et l'ouvrage `ouvrage` de la séance. DPG 33 l.49 */
function jouerLesSuitesDIssue(get: Get, set: Set, suites: Flow[], def: ActivityDef, heroId: string, issue: IssueDeTest, ouvrage?: string): void {
  if (suites.length) jouerFlowEntier(runFlow(get, set, { kind: 'sequence', etapes: suites }, def.label, { heroId, activite: def.id, ...(ouvrage === undefined ? {} : { ouvrage }) }, issue));
}

/** Applique le jet d'une Activité à résolveur confirmé (consomme l'Activité) ; une entrée d'offre se joue par son Flow
 *  (`pratiquer`), et un ouvrage avance ou s'achève (`seanceDeLOuvrage`). L'issue vient de la DONNÉE de l'`ActivityDef` — bandes `outcomes` (GameOp, `resolver` et `consequence` de bande) OU
 *  `resolver` DIRECT (Revenus/Artisanat/Apprentissage/Identification, sans table). Les `patch` des résolveurs sont
 *  ACCUMULÉS puis fusionnés dans l'unique écriture finale. */
function appliquerLActivite(get: Get, set: Set): void {
  const pa = get().pendingActivity;
  if (!pa || !pa.activityId) return;
  const itl = get().interlude;
  const st = itl?.perHero[pa.heroId];
  const h = porteurParId(get(), pa.heroId);
  const peche = h?.sinPoints ?? 0; // LDB 40 l.36, l.46
  const def = activityById(pa.activityId, get().catalogue);
  set({ pendingActivity: null });
  if (refuseSi(get, set, (s) => refusDeConfirmerLActivite(s, pa))) return;
  if (!itl || !st || !h || !def) return;
  const lines: EntreeDuJournal[] = [];
  const closeOps: GameOp[] = [];
  const opsDuMonde: GameOp[] = [];
  let patch: Partial<InterludeHeroState> = {};
  const suites: Flow[] = [];
  const source: EffectSource = { kind: 'activite', id: def.id };
  // La Maladresse choisit les bandes `on:'maladresse'` (`matchOutcomes`). LDB 12 l.127 ; ACE 12 l.15
  const roll = garanti(pa.roll, pa.heroId, 'jet de l’Activité');
  const issue = issueDeTest({ ...pa, roll }, { requis: 0 }, get().catalogue);
  // TT 11 l.114-120
  if (!pa.success) {
    const { artefacts, sorts } = ciblesDActivite(get(), h, def);
    const etudie = artefacts.find((i) => i.uid === pa.itemUid);
    const appris = sorts.find((x) => cleDuSortAApprendre(x) === pa.spellId);
    lines.push(...subirLEnergieEtrangere(get, set, h, [etudie && energieDe(etudie, get().catalogue), appris?.domaine ?? appris?.spell.domainId?.id]));
  }
  // Sans bandes propres, l'Activité à résolveur lit celles de l'Activité du verbe (`activiteDuVerbe`). Lustria 88 l.49
  const seance = pa.chantier && def.ouvrage ? seanceDeLOuvrage(get, set, pa, h, def) : undefined;
  if (seance) lines.push(...seance.lines);
  const outcomes = def.outcomes?.length || !def.resolver || !ownedByInterlude(def.resolver) ? def.outcomes : activiteDuVerbe(h, def.resolver, get().catalogue)?.outcomes;
  // Résolveur DIRECT (pas de table d'issues) : Revenus/Apprentissage/Identification —
  // ils agissent/consomment MÊME sur échec (RAW). Les résolveurs de BANDE restent dans la boucle.
  if (def.resolver && !outcomes?.length) {
    const r = runActivityResolver(get, set, def.resolver, pa, h, st);
    lines.push(...r.lines);
    closeOps.push(...(r.closeOps ?? []));
    if (r.patch) patch = { ...patch, ...r.patch };
  } else {
    // Défs à TABLE d'issues (bandes de DR).
    const bands = matchOutcomes({ ...def, outcomes }, { issue, roll }, get().catalogue);
    for (const band of bands) {
      if (band.note) lines.push(entreeDeNarration(dataLabel(band.note)));
      opsDuMonde.push(...(band.ops ?? []).filter(estOpDuMonde));
      lines.push(...jouerLesOpsDIssue(get, set, h, (band.ops ?? []).filter((o) => !estOpDuMonde(o)), def, issue));
      if (band.consequence) suites.push(band.consequence);
      if (band.payoutPct != null && pa.depotId) lines.push(...mecenatPayout(get, set, h, pa.depotId, band.payoutPct, { entite: source }));
      if (band.resolver) {
        const r = runActivityResolver(get, set, band.resolver, pa, h, st, band);
        lines.push(...r.lines);
        closeOps.push(...(r.closeOps ?? []));
        if (r.patch) patch = { ...patch, ...r.patch };
      }
    }
  }
  // L'issue d'un Test d'Activité (chemin JOUEUR hors combat ; Crampes abdominales : rate l'Artisanat → Sonné,
  // MSRC 16 l.152 ; LDB 17 l.81) se joue AVANT l'écriture UNIQUE, qui capte ses mutations. CADENCE-AWARE : `set` threadé → le
  // sous-Test de FM (palier 2) d'un héros s'ouvre en MODALE de jet scène (`routeTriggeredTest` hors combat), qui SURVIT à
  // l'écriture interlude/party finale (clés disjointes).
  lines.push(...jouerLIssueDuTest(get, pa.heroId, { issue, de: pa.roll, jet: { porteur: pa.heroId, teste: pa.teste }, peche, set }));
  lines.push(...drainPendingLog(get, set).map((e) => e.entree));
  // Écriture UNIQUE : diffère les issues de clôture, consomme l'Activité, fusionne le patch des résolveurs.
  differerALaCloture(get, set, pa.heroId, { ops: closeOps, ctx: gelerOpsCtx({ idNeuf: get().forgerUnId, auteurId: null, label: def.label, source, issue }) });
  depenserDesActivites(get, set, pa.heroId, def, def.resolver === 'mecenat' ? { ...patch, aBanque: true } : patch, pa);
  if (patch.didRevenus) set(leverLeTirage(get(), h, get().catalogue));
  set(touchActors(get()));
  for (const l of lines) get().ecrireAuJournal(l);
  // Après l'écriture du héros : une op du monde réécrit l'état qu'elle lit. LSS 41 l.33
  const { lignes } = jouerLesOpsDuMonde(get, set, opsDuMonde, { label: def.label, issue, referent: () => h, heros: () => [h.id] });
  for (const l of lignes) get().ecrireAuJournal(l);
  for (const flow of seance?.flows ?? []) jouerFlowEntier(runFlow(get, set, flow, def.label, { heroId: garanti(pa.chantier, h.id, 'ouvrage du Test').heroId, activite: def.id }));
  // DSLF 099 l.23-41
  const revenus = patch.didRevenus && pa.sourceId === undefined && h.career ? entreeDe('careers', h.career, get().catalogue)?.suiteDesRevenus : undefined;
  if (revenus) suites.push(revenus);
  jouerLesSuitesDIssue(get, set, suites, def, h.id, issue, pa.chantier?.uid);
}

/** Refus de l'Indice d'intérêts `indice` d'un dépôt `kind` : seul un placement en porte un, entier de 1 à 10. LDB 23 l.168 */
export function refusDIndice(kind: GenreDeDepot, indice: number | undefined): RaisonDuRefus | null {
  if (indice === undefined) return null;
  if (kind !== 'investir') return { motif: 'bankIndiceHorsPlacement' };
  return Number.isInteger(indice) && indice >= 1 && indice <= 10 ? null : { motif: 'bankIndiceHorsBornes', indice };
}

/** Opérations bancaires (LDB 23 l.164-170) — dépôt (1 Activité). Invest : Statut Or/Argent ; l'Indice non choisi se tire
 *  au d10 de monde (`etapeDeLIndice`), le dépôt se constituant à sa chute.
 *  `mecenat` (ACE 12 l.49) : variante d'Opération bancaire — « au moins 5 CO » (minInvest de
 *  la donnée), gate géographique de l'Activité ; le retrait se résout par un Test d'Évaluation. */
export function bankDeposit(get: Get, set: Set, heroId: string, kind: GenreDeDepot, amountBrass: number, indice?: number): void {
  const h = herosDeLInterlude(get()).find((x) => x.id === heroId);
  if (refuseSi(get, set, (s) => (kind ? devisDeDepot(s, heroId, kind, amountBrass).refus : { motif: 'choixAFaire', choix: 'depot' }))) return;
  if (refuseSi(get, set, () => refusDIndice(kind, indice))) return;
  if (!heroState(get(), heroId) || !h) return;
  if (kind === 'investir' && indice === undefined) {
    pushDie(set, etapeDeLIndice(h, amountBrass), INTERLUDE_PURPOSE);
    return;
  }
  for (const l of constituerLeDepot(get, set, h, kind, amountBrass, indice ?? 0)) get().ecrireAuJournal(l);
}

/** Le d10 de monde de l'Indice d'intérêts du placement de `amountBrass` que `h` n'a pas choisi. LDB 23 l.168 */
function etapeDeLIndice(h: Combatant, amountBrass: number): DieStepSpec {
  return {
    id: `indice-bancaire-${h.id}`, kind: INTERET_BANCAIRE, label: msg('if.deBancaireIndice', { name: nomDe(h) }), icon: 'ressource/bourse',
    spec: { n: 1, sides: 10 }, worldOwner: true, meta: { heroId: h.id, montant: amountBrass },
  };
}

/** Constitue le dépôt `kind` de `amountBrass` de `h` à l'Indice `r` (0 hors placement), une planque au seuil que lui donne
 *  son Entreprise (`seuilDeLaPlanque`) : le débit, le dépôt, l'Activité
 *  dépensée, puis la vérification de faillite que la période exige. Rend ce qui s'écrit. LDB 23 l.164-170 ; LDB 22 l.111 */
function constituerLeDepot(get: Get, set: Set, h: Combatant, kind: GenreDeDepot, amountBrass: number, r: number): EntreeDuJournal[] {
  const heroId = h.id;
  const decouverte = kind === 'planque' ? seuilDeLaPlanque(get(), heroId) : undefined;
  const { debite: amount, depose: deposited } = devisDeDepot(get(), heroId, kind, amountBrass);
  const lines: EntreeDuJournal[] = [];
  for (const m of depotsDeLaPeriode(get(), heroId).effets) lines.push(entreeDuModificateur(m, 'depots', get().catalogue));
  const debits = soloPayer(heroId, fromBrass(amount));
  payWithAllocation(get, set, { debits, motif: 'depot' });
  const uid = get().forgerUnId('it');
  set({ bank: [...(get().bank ?? []), { uid, heroId, kind, brass: deposited, rate: decouverte ?? r }] });
  depenserDesActivites(get, set, heroId, 1, { aBanque: true });
  const source = { libelle: msg('if.deBancaireTitre') };
  lines.push(...faitsDuMouvement(get(), debits, -1, source), entreeDeFait(h, {
    genre: 'depot', cible: h.id, camp: campOf(h), montant: deposited, valeur: 1, ...(kind === 'investir' ? { depot: kind, indice: r } : kind === 'planque' && decouverte !== undefined ? { depot: kind, decouverte } : { depot: kind }),
  }, source));
  // Un dépôt en banque réputée vérifie la faillite sous la période qui l'exige. LDB 22 l.111
  const depot = (get().bank ?? []).find((b) => b.uid === uid);
  if (depot && kind === 'investir' && verificationDeFaillite(get(), heroId)) ouvrirLeDeBancaire(get, set, depot, 'faillite');
  return lines;
}

/** Le d10 de l'Indice est tombé : le placement se constitue à cet Indice. LDB 23 l.168 */
function appliquerLIndiceBancaire(get: Get, set: Set, step: CascadeStep): EntreeDuJournal[] {
  const h = herosDeLInterlude(get()).find((x) => x.id === step.meta?.heroId);
  const indice = step.de?.result?.total;
  if (!h || indice == null) return [];
  return constituerLeDepot(get, set, h, 'investir', Number(step.meta?.montant), indice);
}

/** Retrait d'un dépôt, refusé par `refusDeRetrait` (investissement : une Activité, LDB 23 l.168 ; planque : aucune,
 *  l.170). Le d100 du retrait passe par la porte des jets (`etapeDuDeBancaire`) ; une planque liée à une Carte marine que
 *  le dépositaire garde se récupère sans dé (MDG 15 l.292). LDB 23 l.168-172 ; CRB 048 l.59, l.64 */
export function bankWithdraw(get: Get, set: Set, depotId: IdDeDepot): void {
  if (refuseSi(get, set, (s) => refusDeRetrait(s, depotId))) return;
  const dep = (get().bank ?? []).find((d) => d.uid === depotId);
  if (!dep) return;
  if (dep.kind === 'mecenat') {
    // Retrait de Mécénat (ACE 12 l.49) = 1 Activité résolue par un Test d'Évaluation Intermédiaire :
    // la modale d'Activité applique la bande (payoutPct) et consomme l'Activité à la validation.
    const def = activiteDeMecenat(get().catalogue);
    if (def) openCatalogActivity(get, set, dep.heroId, def, { depotId });
    return;
  }
  if (dep.kind === 'investir') depenserDesActivites(get, set, dep.heroId, 1, { aBanque: true });
  const h = membreParId(get(), dep.heroId);
  if (dep.chartSecured && h?.items?.some((it) => it.trappingId === 'carte-marine')) {
    for (const l of solderLeDepot(get, set, dep, null)) get().ecrireAuJournal(l);
    return;
  }
  ouvrirLeDeBancaire(get, set, dep, 'retrait');
}

/** Ce que le d100 d'un dépôt décide : son retrait, ou la vérification de faillite que la période exige (LDB 22 l.111). */
type DeBancaire = 'retrait' | 'faillite';

/** Le d100 du dépôt `dep` en dé de MONDE : il le perd à `seuilDePerteBancaire` ou moins. LDB 23 l.168-170 ;
 *  CRB 048 l.59, l.64 */
function etapeDuDeBancaire(get: Get, dep: BankDeposit, pour: DeBancaire): CascadeStep {
  const h = membreParId(get(), dep.heroId);
  return worldStep({
    id: idDansLaSequence(get, `de-bancaire-${dep.uid}`, INTERLUDE_PURPOSE),
    kind: DE_BANCAIRE, worldOwner: true,
    label: msg(dep.kind === 'investir' ? 'if.deBancaireInvest' : 'if.deBancairePlanque', { name: nomOuAbsence(h, 'heros', dep.heroId) }),
    icon: 'ressource/bourse',
    cible: seuilDePerteBancaire(dep.kind === 'investir' ? 'investir' : 'planque', dep.rate),
    verdict: { reussite: msg(dep.kind === 'investir' ? 'if.bankFailBank' : 'if.bankFailStash'), echec: msg('if.deBancaireTient') },
    meta: { depotId: dep.uid, pour },
  });
}

/** Ouvre le d100 du dépôt `dep` (`etapeDuDeBancaire`). */
function ouvrirLeDeBancaire(get: Get, set: Set, dep: BankDeposit, pour: DeBancaire): void {
  startCascade(get, set, { title: msg('if.deBancaireTitre'), icon: 'ressource/bourse', purpose: INTERLUDE_PURPOSE, steps: [etapeDuDeBancaire(get, dep, pour)] });
}

/** Solde le dépôt `dep` sur le d100 `roll` (`null` : récupéré sans dé) : perdu sous son seuil, sinon rendu avec ses intérêts
 *  au déposant (`membreParId`) — après le gaspillage quand il participe à l'interlude ouvert, à sa place sinon.
 *  LDB 23 l.168-172 ; CRB 048 l.59, l.64 ; MyEdO/game#7101 */
function solderLeDepot(get: Get, set: Set, dep: BankDeposit, roll: number | null): EntreeDuJournal[] {
  if (dep.kind === 'mecenat') return [];
  const { bank, interlude } = get();
  const h = garanti(membreParId(get(), dep.heroId), dep.heroId, 'déposant');
  const perdu = roll !== null && bankWithdrawOutcome(dep.kind, dep.rate, roll) === 'perdu';
  const payout = perdu ? 0 : bankPayout(dep.kind, dep.brass, dep.rate);
  const st = herosDeLInterlude(get()).some((x) => x.id === dep.heroId) ? interlude?.perHero[dep.heroId] : undefined;
  const retrait = interlude && st && !perdu
    ? { ...interlude, perHero: { ...interlude.perHero, [dep.heroId]: { ...st, retraitsBrass: (st.retraitsBrass ?? 0) + payout } } }
    : undefined;
  set({ bank: (bank ?? []).filter((d) => d.uid !== dep.uid), ...(retrait ? { interlude: retrait } : {}) });
  const source = { libelle: msg('if.deBancaireTitre') };
  const depot = entreeDeFait(h, {
    genre: 'depot', cible: h.id, camp: campOf(h), montant: dep.brass, valeur: perdu ? -1 : 0, ...(dep.kind === 'investir' ? { depot: dep.kind, indice: dep.rate } : { depot: dep.kind }),
  }, source);
  if (perdu) return [depot];
  if (retrait) return [depot, { sorte: 'differe', echeance: 'cloture', fait: faitDArgent(h, payout), nom: nomDe(h) }];
  const credit = soloPayer(dep.heroId, fromBrass(payout));
  creditBourse(get, set, dep.heroId, credit[dep.heroId]);
  return [depot, ...faitsDuMouvement(get(), credit, 1, source)];
}

/** L'issue du d100 d'un dépôt : la faillite vérifiée le perd ou le laisse en banque, le retrait le solde. */
function appliquerLeDeBancaire(get: Get, set: Set, step: CascadeStep): EntreeDuJournal[] {
  const dep = (get().bank ?? []).find((d) => d.uid === String(step.meta?.depotId ?? ''));
  const roll = step.result?.roll;
  if (!dep || roll == null) return [];
  if (step.meta?.pour === 'faillite' && !step.result!.success) return [];
  return solderLeDepot(get, set, dep, roll);
}

/** Le Test de gain des devoirs du rang de `h` (`testDeGain`). CRB 048 l.19, l.143 */
function etapeDesChargesDuPouvoir(s: Jeu & CatalogueDeLaPartie, h: Combatant): BuiltCascadeStep | undefined {
  const cat = catalogueDu(s);
  const gain = testDeGain(s, h);
  if (!gain) return undefined;
  return monoStep({
    id: `charges-du-pouvoir-${h.id}`, kind: 'chargesDuPouvoir', label: dataLabel(refLabel('regles', { id: 'charges-du-pouvoir' }, undefined, cat)),
    icon: 'caracteristique/soc', actor: h, ligne: { test: gain.test }, ...contexteDuJet(gain), difficulty: gain.difficulty,
    stake: combatStakeRef('charges-du-pouvoir', undefined, cat),
  }, cat);
}

/** CRB 048 l.19-25 */
function appliquerLesChargesDuPouvoir(get: Get, set: Set, step: CascadeStep, hero: Combatant | undefined): EntreeDuJournal[] {
  if (!hero || !step.result || step.result.success) return [];
  const cat = get().catalogue;
  const lu = { ...hero };
  const niveau = perdreUnStanding(lu, refLabel('regles', { id: 'charges-du-pouvoir' }, undefined, cat), cat);
  set((s: Jeu) => ecrireActeur(s, hero.id, (h) => ({ ...h, activeEffects: lu.activeEffects, careerLevel: lu.careerLevel })));
  return [niveau === null
    ? entreeDeFait(lu, { genre: 'standing', cible: lu.id, camp: campOf(lu), valeur: -1, statut: actorStatus(lu, cat), raison: 'chargesDuPouvoir' })
    : entreeDeFait(lu, { genre: 'niveauDeCarriere', cible: lu.id, camp: campOf(lu), valeur: -1, niveau, raison: 'chargesDuPouvoir' })];
}

/** Les investisseurs de l'Entreprise du héros `heroId` (`entrepriseDuHeros`) refusent son intérêt ou renient sa dette
 *  (`refus`), ou paient (`undefined`) à la clôture (`interetsDeCloture`) ; sans Entreprise, rien. ADE3 07 l.23, l.29 */
function refuserLaDette(get: Get, set: Set, heroId: string, refus: RefusDeLaDette | undefined): void {
  const ref = entrepriseDuHeros(get(), heroId);
  if (ref) ecrireLesEntreprises(get, set, (es) => avecLEntreprise(es, ref, (e) => entrepriseQuiRefuse(e, refus)));
}

/** Les intérêts du devis (`interetsDeCloture`) : chacun payé, débité de ses investisseurs et investi, ou manqué, un impayé
 *  de plus ; le refus levé sur l'Entreprise de chaque héros du groupe (`entrepriseDuHeros`). Rend les entrées du journal qui
 *  les disent, et le porteur du palier de chaque intérêt manqué (`porteurDuPalier`). ADE3 07 l.19, l.23, l.27-29 ;
 *  ADE3 12 l.19 */
function reglerLesInterets(get: Get, set: Set, interets: readonly InteretDeCloture[]): { lignes: EntreeDuJournal[]; impayes: SuiteDuReposDInterlude['impayes'] } {
  const regles = interets.map((i) => ({
    ...i, debits: i.debits && payWithAllocation(get, set, { debits: fromBrassParCle(i.debits), motif: 'interlude' }) ? i.debits : null,
  }));
  const siennes = herosDeLInterlude(get()).flatMap((h) => entrepriseDuHeros(get(), h.id) ?? []);
  const leves = (es: Jeu['entreprises']) => siennes.reduce((acc, ref) => avecLEntreprise(acc, ref, (e) => entrepriseQuiRefuse(e, undefined)), es);
  ecrireLesEntreprises(get, set, (es) => leves(regles.reduce((acc, i) => avecLEntreprise(acc, i.entreprise, (e) => entrepriseApresLInteret(e, i.debits)), es)));
  const lignes = regles.map((i) => {
    return entreeDeDonnee({ category: 'lieuxServices', id: sorteDeLEntreprise(get(), i.entreprise) }, i.debits
      ? { nature: 'interetPaye', montant: i.montant, creancier: i.creancier }
      : { nature: 'interetManque', montant: i.montant, creancier: i.creancier, impayes: entrepriseDe(get(), i.entreprise)?.dette?.impayes ?? 0 });
  });
  const impayes = regles.flatMap((i) => {
    const heroId = i.debits ? undefined : porteurDuPalier(get(), i.entreprise, herosDeLInterlude(get()));
    return heroId === undefined ? [] : [{ heroId, entreprise: cleDuNoeud(i.entreprise) }];
  });
  return { lignes, impayes };
}

/** Chaque Entreprise garde les Sources que ses investisseurs ont prises cet interlude (`entreprisesALaCloture`), puis ce
 *  que ses Événements ont posé jusqu'à la clôture meurt (`entreprisesPurgees`), et les marques des établissements s'usent
 *  (`userLesMarques`), ses aménagements accordés au niveau qui lui reste (`amenager`) et ses biens comptés (`compterLesBiens`). ADE3 06 l.42 ; ADE3 09 l.15, l.35 ; ADE3 18 l.27 ; ADE3 19 l.25 ; DSLF 060 */
function cloreLesEntreprises(get: Get, set: Set): void {
  const prises = Object.fromEntries(Object.entries(get().interlude?.perHero ?? {}).map(([id, st]) => [id, st.sourcesDeRevenus ?? []]));
  ecrireLesEntreprises(get, set, () => entreprisesPurgees(entreprisesALaCloture(get(), prises), 'cloture'));
  userLesMarques(get, set, 'cloture');
  for (const ref of etablissementsDEntreprise(get())) for (const l of amenager(get, set, ref)) get().ecrireAuJournal(l);
  compterLesBiens(get, set);
}

/** Applique au groupe le devis `devis` de la clôture de son interlude : les rétrogradations, à chaque copie du héros
 *  (`ecrireActeur`), le niveau perdu des établissements sans entretien (`dechoir`), les gens qui manquent aux autres engagés pour l'interlude suivant (`remplacer`), les intérêts de ses Entreprises et les quotas de ses
 *  membres (`reglerLesInterets`, `reglerLesQuotas`) avant le gaspillage, le gaspillage, puis les
 *  sommes remises. Rend les entrées du journal qui le disent et les impayés des intérêts manqués. LDB 23 l.15, l.33,
 *  l.191 ; CRB 044 l.25 ; CRB 048 l.53, l.176 ; ADE3 07 l.19 ; DSLF 058 l.7 */
function appliquerLeDevis(get: Get, set: Set, devis: DevisDeCloture): { lignes: EntreeDuJournal[]; impayes: SuiteDuReposDInterlude['impayes'] } {
  const lines: EntreeDuJournal[] = [];
  for (const { heroId, niveau } of devis.retrogradations) {
    set((s: Jeu) => ecrireActeur(s, heroId, (h) => ({ ...h, careerLevel: niveau })));
    const h = garanti(membreParId(get(), heroId), heroId, 'membre rétrogradé');
    lines.push(entreeDeFait(h, { genre: 'niveauDeCarriere', cible: h.id, camp: campOf(h), valeur: -1, niveau, raison: 'sansRevenus' }));
  }
  for (const ref of devis.entretiensManques) lines.push(...dechoir(get, set, ref));
  const delaisses = new Set(devis.entretiensManques.map(cleDuNoeud));
  for (const { ref, service } of biensDesHeros(get())) {
    if (entreeDe('lieuxServices', service.kind.id, get().catalogue)?.entretien && !delaisses.has(cleDuNoeud(ref))) lines.push(...remplacer(get, set, ref, true));
  }
  const interets = reglerLesInterets(get, set, devis.interets);
  lines.push(...interets.lignes, ...reglerLesQuotas(get, set, devis.quotas));
  for (const g of devis.gaspillages) debitBourse(get, set, g.heroId, fromBrass(g.brass), { motif: 'gaspillage' });
  lines.push(...faitsDuMouvement(get(), Object.fromEntries(devis.gaspillages.map((g) => [g.heroId, fromBrass(g.brass)])), -1, { libelle: msg('if.gaspillage') }));
  for (const r of devis.revenus) creditBourse(get, set, r.heroId, fromBrass(r.brass));
  lines.push(...faitsDuMouvement(get(), Object.fromEntries(devis.revenus.map((r) => [r.heroId, fromBrass(r.brass)])), 1, { entite: { kind: 'activite', id: 'revenus' } }));
  const versees = devis.dettes.filter((d) => d.payee > 0);
  for (const { heroId, payee } of versees) {
    debitBourse(get, set, heroId, fromBrass(payee), { motif: 'interlude' });
    set((s: Jeu) => ecrireActeur(s, heroId, (h) => ({ ...h, activeEffects: dettesPayees(h, payee) })));
  }
  lines.push(...faitsDuMouvement(get(), Object.fromEntries(versees.map((d) => [d.heroId, fromBrass(d.payee)])), -1, { libelle: msg('if.dette') }));
  return { lignes: lines, impayes: interets.impayes };
}

/** Les gens qui aident l'équipe d'un ouvrage (`equipe.aide`) où une séance s'est faite cet interlude y ajoutent chacun 1 DR, de
 *  l'établissement d'un héros du groupe dans la ville où il se mène ; chacun n'en sert qu'un, le premier à qui il manque des DR ; il
 *  peut s'achever. LSS 42 l.44 */
function aiderLesOuvrages(get: Get, set: Set): void {
  const cat = get().catalogue;
  const monde = { villeDuLieu: (l: IdDeLieu) => villeDuLieu(get().worldMap, l) };
  const biens = biensDesHeros(get());
  const occupes = new Map<string, number>();
  for (const proprietaire of get().party) for (const { oeuvre, ...ouvrage } of proprietaire.ouvrages ?? []) {
    if (!oeuvre) continue;
    const def = garanti(activityById(ouvrage.activite, cat), ouvrage.activite, 'Activité de l’ouvrage');
    const fixe = garanti(ouvrageFixeDe(def), def.id, 'travail d’une équipe');
    const { lieu } = ouvrage;
    const aide = fixe.equipe?.aide;
    const gens = aide && lieu !== undefined
      ? biens.filter(({ ref, service }) => service.kind.id === aide.sorte.id && memeVille(monde, ref.lieu, lieu)).reduce((n, { ref, service }) => {
        const cle = `${cleDuNoeud(ref)}#${aide.marque}`;
        const pris = occupes.get(cle) ?? 0;
        const venus = Math.min(compteDeLaMarque(marquesActives(service), aide.marque) - pris, ouvrage.cible - ouvrage.fait - n);
        occupes.set(cle, pris + venus);
        return n + venus;
      }, 0) : 0;
    ecrireLOuvrage(proprietaire, ouvrage.uid, ouvrage);
    if (!gens) continue;
    const total = ouvrage.fait + gens;
    const { lines, flows } = total >= ouvrage.cible ? acheverLOuvrageFixe(get, { proprietaire, ouvrage }, def, fixe, 0) : { lines: [cumulerLOuvrage({ proprietaire, ouvrage }, total, false, cat)], flows: [] };
    set(touchActors(get()));
    get().ecrireAuJournal(lines);
    for (const flow of flows) jouerFlowEntier(runFlow(get, set, flow, def.label, { heroId: proprietaire.id, activite: def.id }));
  }
}

/** Clôture : applique le devis (`devisDeCloture`, `appliquerLeDevis`) que le récap affiche, puis le temps passe (repos
 *  standard, nourri sous la règle `argent-a-gaspiller`, payé chaque jour sans elle), puis les Tests de gain des
 *  devoirs du rang. Touche toutes les bourses : geste du groupe, la validation de l'interlude
 *  (`fenetreValider('interlude')`). LDB 23 l.15-17, l.33, l.191 ; CRB 047 l.93 ; CRB 048 l.19, l.176 ; ADE3 07 l.19 ;
 *  MyEdO/game#7129 */
function cloreLInterlude(get: Get, set: Set): void {
  const itl = get().interlude;
  if (!itl) return;
  const devis = devisDeCloture({ ...get(), interlude: itl });
  const { lignes: lines, impayes } = appliquerLeDevis(get, set, devis);
  cloreLesEntreprises(get, set);
  aiderLesOuvrages(get, set);
  oublierLInterlude(set);
  // LDB 23 l.149 ; #509
  resetInterruptedFavorProgress(get, set);
  set({ interlude: null, ambitionsSoldees: [], screen: 'campaign', ...touchActors(get()) });
  for (const l of lines) get().ecrireAuJournal(l);
  const suite: SuiteDuReposDInterlude = structuredClone({ lots: devis.lots, testsDeGain: devis.testsDeGain, impayes });
  sleepParty(get, set, devis.jours, { fedDaily: regle('argent-a-gaspiller', get().catalogue) ? 'offert' : 'paye', travail: true, suite: [{ verbe: 'terminerLInterlude', suite }] });
}

/** Les suites de la clôture de l'interlude, sur ses héros vivants (`membreParId`) : le palier de la table des impayés
 *  (`TABLE_DES_IMPAYES`) de chaque intérêt manqué, le personnel parti remplacé (`remplacerLePersonnel`), puis les Tests de gain
 *  des devoirs du rang (`etapeDesChargesDuPouvoir`) par la porte des jets (`openSequence`). ADE3 07 l.27-29 ; ADE3 09 l.59 ;
 *  CRB 048 l.19 */
function jouerLesSuitesDeCloture(get: Get, set: Set, suites: Pick<SuiteDuReposDInterlude, 'impayes' | 'testsDeGain'>): void {
  for (const { heroId, entreprise } of suites.impayes) {
    const h = membreParId(get(), heroId);
    const impayes = get().entreprises[entreprise]?.dette?.impayes;
    if (!h || h.dead || impayes === undefined) continue;
    const rangee = findTableEntry(findEffectTableById(TABLE_DES_IMPAYES, get().catalogue).entries, impayes);
    for (const l of jouerLaRangee(get, set, rangee, [h], 'chaqueHeros')) get().ecrireAuJournal(l);
  }
  remplacerLePersonnel(get, set);
  const etapes = suites.testsDeGain.flatMap((id) => {
    const h = membreParId(get(), id);
    const etape = h && !h.dead ? etapeDesChargesDuPouvoir(get(), h) : undefined;
    return etape ? [etape] : [];
  });
  openSequence(get, set, { title: msg('if.chargesDuPouvoirTitre'), icon: 'caracteristique/soc', purpose: INTERLUDE_PURPOSE, steps: etapes });
}

/** ACE 12 l.15 ; CRB 048 l.19 ; ADE II 8 ; ADE3 07 l.27-29 */
function terminerLInterludeApresLeRepos(get: Get, set: Set, suite: SuiteDuReposDInterlude): void {
  if (suite.lots.length) {
    const avant = comptePorteursDeSuite(get());
    const after: EntreeDuJournal[] = [];
    for (const { heroId, lots } of suite.lots) {
      const h = membreParId(get(), heroId);
      if (!h || h.dead) continue;
      for (const lot of lots) after.push(...jouerDesOps(get, set, h, lot.ops, { idNeuf: get().forgerUnId, ...lot.ctx, catalogue: get().catalogue }));
    }
    set(touchActors(get()));
    for (const l of after) get().ecrireAuJournal(l);
    return cloturer(get, set, comptePorteursDeSuite(get()) > avant ? MAIN_RENDUE : undefined, [{ verbe: 'terminerLInterlude', suite: { ...suite, lots: [] } }]);
  }
  // La séquence ouverte la dernière tient la main : la bataille s'ouvre d'abord, sous les Tests de clôture. ADE II 08 l.65
  if (get().massBattle?.phase === 'prep') {
    engagerLaBataille(get, set);
    set({ screen: 'massBattle' });
  }
  jouerLesSuitesDeCloture(get, set, suite);
}

export function creerActionsDInterlude(get: Get, set: Set) {
  return {
    ouvrirLInterlude: (weeks) => ouvrirLInterlude(get, set, weeks),
    deposerALaBanque: (heroId, kind, amountBrass, indice) => bankDeposit(get, set, heroId, kind, amountBrass, indice),
    retirerDeLaBanque: (depotId) => bankWithdraw(get, set, depotId),
    commanderLObjet: (heroId, articleId) => orderItem(get, set, heroId, articleId),
  } satisfies FabriqueDuNoyau;
}

/** Ce qu'accomplirait `heros` à pratiquer l'Activité composée `c` : elle, et l'Augmentation qu'elle lui donne. LDB 40 l.25-31 */
export function faitsDeLaPratique(heros: Combatant, c: CompositionDActivite, cat: Catalogue): FaitAccompli[] {
  const augmente = c.entrainement === undefined ? undefined : optionDEntrainement(heros, c.entrainement, cat);
  return [{ trigger: 'onActivite', activite: c.activite }, ...(augmente?.kind === 'caracteristique' ? [{ trigger: 'onAugmentation', caracteristique: augmente.id } as const] : [])];
}

/** Pratique l'Activité `c` que compose le héros `heroId`, que le choix `pratiquer` a jugée (`refusDeLaComposition`) :
 *  la dépense seule d'une Activité prise en commun qui en attend d'autres (`attendusEnCommun`), engage ou poursuit un ouvrage (`pratiquerLOuvrage`), suit l'Entraînement, accomplit le Rituel (VDM 02 l.777), sinon ouvre l'Activité sur ses cibles.
 *  LDB 23 l.5 */
function pratiquer(get: Get, set: Set, heroId: string, c: CompositionDActivite): void {
  const def = activiteALaPeriode(get(), heroId, garanti(activityById(c.activite, get().catalogue), c.activite, 'Activité composée'));
  const heros = garanti(porteurParId(get(), heroId), heroId, 'participant de l’interlude');
  const attendus = attendusEnCommun(get(), heroId, def);
  if (attendus.length) {
    depenserDesActivites(get, set, heroId, def);
    get().ecrireAuJournal(entreeDeDonnee({ category: 'activities', id: def.id }, { nature: 'activiteEnAttente', nom: nomDe(heros), autres: attendus.map((h) => nomDe(h)) }));
    return;
  }
  if (!franchirLaPorte(get, set, heros, faitsDeLaPratique(heros, c, get().catalogue), { verbe: 'fenetreChoisir', args: ['interlude', 'pratiquer', true, heroId] })) return;
  if (def.flow) {
    // L'entrée d'offre se prend par le cœur de l'offre, qui paie le prix de la composition, portée par le héros qui la
    // pratique ; puis elle se décompte de son budget. LDB 23 l.5, l.197 ; `docs/plans/2026-12-01-lieu-unique.md` § 7.4
    const cat = get().catalogue;
    const ici = lieuDuGroupe(get());
    const taille = ici && tailleDuLieu(ici, conditionCtxDe(get()));
    const benediction = benedictionDeLaComposition(get(), heroId, def, c);
    const rejoint = sorteARejoindre(def) === undefined ? undefined : etablissementDeLaComposition(get(), heroId, def, c)?.ref;
    const ouvrage = ouvrageACommander(def, c, cat);
    const designee = def.designe && garanti(cibleDeLaComposition(get(), heroId, def, c), def.id, 'cible désignée');
    const prix = prixDeLaComposition(get(), heroId, def, c);
    if (ouvrage) get().ecrireAuJournal(verserLesComposants(get, set, heroId, composantsACommander(garanti(entreeDe('trappings', ouvrage.id, cat), ouvrage.id, 'ouvrage commandé')), { entite: { kind: 'activite', id: def.id } }).faits);
    const finance = niveauAFinancer(get(), heroId, def, c);
    const competence = finance?.atelier && competenceDeLaComposition(c);
    const developpe = etablissementADevelopper(get(), heroId, def);
    const aComposer = objetAComposer(def);
    const auNoir = objetsAuNoir(aComposer, cat).find((o) => o.id === c.ouvrage);
    const objet = aComposer && !auNoir && c.ouvrage !== undefined ? garanti(objetCompose(heros, c.ouvrage, c.atouts, cat), c.ouvrage, 'objet composé') : undefined;
    const clientele = clienteleVisee(heros, def, c, cat);
    const region = regionOuSeTientLeGroupe(get())?.id;
    if (developpe && prix && 'montant' in prix) noterLeCout(get, set, developpe, garanti(typeof prix.montant.brass === 'number' ? prix.montant.brass : undefined, def.id, 'coût littéral d’un niveau'));
    conclureLaPrise(get, set, {
      offre: { ...def, prix: prix && !('debits' in prix) ? prix : undefined },
      ...(prix && 'debits' in prix ? { debits: prix.debits } : {}),
      flow: flowDeLActivite(def, viseDuTrait(heros, c.cibles.traitPsy), specialisationChoisie(def, c.ouvrage, cat), {
        ...(c.batiment === undefined ? {} : { batiment: c.batiment }),
        ...(c.contact === undefined ? {} : { contact: c.contact }),
        ...(designee ? { designee } : {}),
        ...(c.possession === undefined ? {} : { possession: c.possession }),
        ...(ouvrage ? { ouvrage } : {}),
        ...(c.montant === undefined ? {} : { montant: c.montant }),
        ...benediction,
        ...(taille === undefined ? {} : { taille }),
        ...(finance ? { entreprise: { apports: apportsDeLaComposition(heroId, c), ...(c.creancier === undefined ? {} : { creancier: c.creancier }), ...(competence ? { competence } : {}) } } : {}),
        ...(developpe ? { cible: developpe } : {}),
        ...(rejoint ? { rejoint } : {}),
        ...(objet ? { objet } : {}),
        ...(auNoir ? { auNoir } : {}),
        ...(c.cibles.itemUid === undefined ? {} : { ecoule: c.cibles.itemUid }),
        ...(clientele ? { clientele: clientele.difficulty } : {}),
        ...(c.vise === undefined ? {} : { vise: c.vise }),
        ...(c.sens === undefined ? {} : { sens: c.sens }),
        ...(c.cibles.identite === undefined ? {} : { identite: { statut: garanti(entreeDe('careerLevels', c.cibles.identite, cat), c.cibles.identite, 'identité').status, ...(region === undefined ? {} : { region }) } }),
        ...(finance?.entreprise && c.cibles.sourceId !== undefined ? { releve: c.cibles.sourceId } : {}),
        periode: periodeDuFlow(get(), heroId, def.id),
      }),
      nom: undefined, libelle: def.label, clotures: [],
      preneur: { heroId, activite: def.id, ...(def.armeAuChoix ? { objet: { uid: garanti(c.cibles.itemUid, def.id, 'arme choisie') } } : {}) },
    }, 0);
    depenserDesActivites(get, set, heroId, def);
  } else if (def.resolver === 'evasion') {
    ouvrirLEvasion(get, heroId, def);
  } else if (def.resolver === 'amende') {
    depenserDesActivites(get, set, heroId, def);
    payerLAmende(get, set, heroId);
  } else if (def.ouvrage) {
    pratiquerLOuvrage(get, set, heros, def, c);
  } else if (def.resolver === 'entrainement') {
    prendreLeTuteur(get, set, heroId, def, { entrainement: garanti(c.entrainement, heroId, 'Entraînement composé') });
  } else if (def.resolver === 'learnTalent') {
    prendreLeTuteur(get, set, heroId, def, { talent: garanti(c.cibles.talentId, heroId, 'Talent composé') });
  } else if (def.resolver === 'reputation' && !activityRolls(def)) {
    reputationSansTest(get, set, heroId, def);
  } else if (def.resolver === 'dressageAnimal' && ciblesDeDressage(get(), heros, def).some((x) => x.dOffice && x.bete.uid === c.cibles.animalUid && x.voie?.discipline.id === c.cibles.disciplineId)) {
    dressageSansTest(get, set, heros, def, c.cibles);
  } else if (def.resolver === 'ritualFocus') {
    ouvrirLeRituel(get, set, heros, garanti(entreeDe('spells', c.cibles.spellId, get().catalogue), heroId, 'Rituel composé'), { activite: def.id, cibleId: c.cibles.animalUid });
  } else {
    const avant = def.resolver === 'income' && !def.tests?.length && c.cibles.sourceId === undefined && heros.career
      ? entreeDe('careers', heros.career, get().catalogue)?.avantLesRevenus : undefined;
    if (avant) prendreApresLeTirage(get, set, heroId, def, avant);
    else openCatalogActivity(get, set, heroId, def, c.cibles);
  }
}

/** Engage ou poursuit l'ouvrage de `def` que compose `c` (`chantierVise`) : un objet du catalogue ou une rune s'engage avant ses Tests, sans
 *  en jeter ; un travail à DR fixe se commence avec le premier ; un artefact se travaille à deux Tests (`ouvrirLaSeance`), et une
 *  invention planifiée se construit d'abord. LDB 23 l.76, l.102 ; CRB 048 l.169 ; ADE II 04 l.98 ; LSS 42 l.17, l.50 */
function pratiquerLOuvrage(get: Get, set: Set, h: Combatant, def: ActivityDef, c: CompositionDActivite): void {
  const source = { entite: { kind: 'activite', id: def.id } } as const;
  const chantier = chantierVise(get(), h, def, c.cibles);
  const fixe = ouvrageFixeDe(def);
  const objet = chantier?.ouvrage.objet;
  const rune = ouvrageDeRuneDe(def);
  if (!chantier && rune) return graver(get, set, h.id, def, rune, c, source);
  if (!chantier && !fixe) return engagerLOuvrage(get, set, h.id, def, c, source);
  if (chantier && objet && !objet.aConstruire && creeUnArtefact(objet, get().catalogue)) return ouvrirLaSeance(get, set, h, def, chantier.ouvrage, c);
  if (chantier && objet?.aConstruire) construireLInvention(get, set, h.id, def, chantier.ouvrage.uid, source);
  const { uid } = chantier?.ouvrage ?? commencerLOuvrageFixe(get, set, h, def, garanti(fixe, def.id, 'travail à DR fixe'), c);
  openCatalogActivity(get, set, h.id, def, { ...c.cibles, chantier: uid });
}

/** Le héros `pid` abandonne son ouvrage `uid` : ses matériaux sont perdus. LDB 23 l.102 */
function abandonnerLOuvrage(get: Get, set: Set, pid: string, uid: string): void {
  const { proprietaire: h, ouvrage } = chantierDe(get, { heroId: pid, uid });
  ecrireLOuvrage(h, uid, undefined);
  set(touchActors(get()));
  const { rune } = ouvrage;
  get().ecrireAuJournal(entreeDeFait(h, {
    genre: 'ouvrage', cible: h.id, camp: campOf(h), ...(rune ? { ouvrage: { type: rune.objet.type, id: rune.objet.id, rune: { id: rune.id, ...(rune.spec === undefined ? {} : { spec: rune.spec }) } } } : ouvrage.objet ? { ouvrage: { id: ouvrage.objet.id } } : { activite: { id: ouvrage.activite } }), etape: 'abandonne', valeur: -1,
  }));
}

/** Le corps des choix de l'interlude (`fenetreChoisir('interlude', …)`) : le héros `pid` compose son Activité — une autre
 *  Activité recommence la composition —, puis la pratique. */
export function choixDInterlude(get: Get, set: Set) {
  const composer = (pid: string, c: CompositionDActivite) => composerLActivite(set, pid, c);
  const composee = (pid: string): CompositionDActivite => garanti(get().interlude?.perHero[pid]?.composition, pid, 'Activité composée');
  const poser = (axe: AxeDuBrouillon) => (valeur: string, pid: string) => composer(pid, poserDansLeBrouillon(composee(pid), axe, valeur, get().catalogue));
  return {
    interlude: {
      activite: (activite, pid) => composer(pid, brouillonDe(get().interlude?.perHero[pid]?.composition, activite)),
      talent: poser('talent'),
      entrainement: poser('entrainement'),
      ouvrage: poser('ouvrage'),
      ajouterLaQualite: (q, pid) => {
        const c = composee(pid);
        composer(pid, qualitesDArtisanat(get().catalogue).defauts.some((d) => d === q) ? { ...c, defauts: [...c.defauts, q] } : { ...c, atouts: [...c.atouts, q] });
      },
      retirerLaQualite: (q, pid) => {
        const c = composee(pid);
        const sansUne = (ids: IdDeQualiteDArtisanat[]) => ids.filter((_, i) => i !== ids.lastIndexOf(q));
        const cibles = { ...c.cibles };
        if (entreeDe('qualities', q, get().catalogue)?.specsSource) delete cibles.groupId; // DPG 34 l.53
        composer(pid, { ...c, cibles, atouts: sansUne(c.atouts), defauts: sansUne(c.defauts) });
      },
      chantier: poser('chantier'),
      abandonner: (uid, pid) => abandonnerLOuvrage(get, set, pid, uid),
      ajouterLOption: (cle, pid) => composer(pid, avecLOption(composee(pid), cle, get().catalogue)),
      retirerLOption: (cle, pid) => composer(pid, sansLOption(composee(pid), cle)),
      objet: poser('objet'),
      sort: poser('sort'),
      groupe: poser('groupe'),
      phrase: (phrase, pid) => composer(pid, { ...composee(pid), phrase: phrase.trim() }),
      traitPsychologique: poser('traitPsychologique'),
      animal: poser('animal'),
      discipline: poser('discipline'),
      batiment: poser('batiment'),
      contact: poser('contact'),
      cible: poser('cible'),
      vise: poser('vise'),
      sens: poser('sens'),
      identite: (identite, pid) => {
        const c = composee(pid);
        const { identite: _, ...cibles } = c.cibles;
        composer(pid, identite === null ? { ...c, cibles } : poserDansLeBrouillon(c, 'identite', identite, get().catalogue));
      },
      parTalent: (parTalent, pid) => {
        const c = composee(pid);
        const { parTalent: _, ...cibles } = c.cibles;
        composer(pid, parTalent === null ? { ...c, cibles } : poserDansLeBrouillon(c, 'parTalent', parTalent, get().catalogue));
      },
      dieu: poser('dieu'),
      benediction: poser('benediction'),
      etablissement: poser('etablissement'),
      possession: poser('possession'),
      montant: (montant, pid) => composer(pid, { ...composee(pid), montant }),
      associe: poser('associe'),
      ingredient: (ingredient, pid) => {
        const c = composee(pid);
        const { ingredient: _, ...sansIngredient } = c;
        composer(pid, ingredient === null ? sansIngredient : poserDansLeBrouillon(c, 'ingredient', ingredient, get().catalogue));
      },
      apport: (apport, pid) => {
        const c = composee(pid);
        composer(pid, { ...c, apports: { ...c.apports, [c.associe ?? pid]: apport } });
      },
      creancier: poser('creancier'),
      competence: poser('competence'),
      source: (source, pid) => {
        const c = composee(pid);
        const { sourceId: _, ...cibles } = c.cibles;
        composer(pid, source === null ? { ...c, cibles } : poserDansLeBrouillon(c, 'source', source, get().catalogue));
      },
      refus: (refus, pid) => refuserLaDette(get, set, pid, refus === 'aucun' ? undefined : refus),
      pratiquer: (_vrai, pid) => pratiquer(get, set, pid, composee(pid)),
    },
  } satisfies Partial<CorpsDesChoix>;
}

export function validationsDInterlude(get: Get, set: Set) {
  return {
    interlude: () => {
      const interlude = get().interlude;
      if (interlude?.phase === 'achats') {
        const rabais = fixerLaPhaseDInterlude(set, 'activities');
        if (rabais.length) get().ecrireAuJournal(rabais);
      }
      else cloreLInterlude(get, set);
    },
  } satisfies Partial<ValidationsDeFenetre>;
}

export function cloturesDInterlude(get: Get, set: Set) {
  return { activite: () => appliquerLActivite(get, set) } satisfies Partial<CloturesDuJet>;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['evenementRegional', 'tableDuGroupe', 'tableDEvenement', 'choixDeLEntreprise', 'choixDuPret', 'suiteDEvenement', 'evenementDuBien', 'exploitationDuBien', 'evolutionDuContact', 'evenementDInterlude', 'inversionDEvenement', 'bourseDInterlude', 'deBancaire', 'interetBancaire', 'chargesDuPouvoir', 'choixDeBete', 'testDeBete', 'choixDUnObjet', 'bonusDeDressage', 'expeditionFinancee', 'effetDiffere', 'conscienceDeLExecutant', 'ordreALExecutant', 'activiteConfiee', 'seanceDArtefact', 'produitFini', 'qualiteDObjet', 'cibleRenommee'] as const;
/** Le d100 d'un dépôt (`etapeDuDeBancaire`). */
const DE_BANCAIRE = 'deBancaire' satisfies (typeof GENRES_D_ETAPE)[number];
/** Le d10 de l'Indice d'un placement (`etapeDeLIndice`). */
const INTERET_BANCAIRE = 'interetBancaire' satisfies (typeof GENRES_D_ETAPE)[number];
/** Le d100 de la Conscience professionnelle d'un employé payé à l'interlude (`travaillerSelonSaConscience`), et le Test de l'ordre qu'il attend. */
const CONSCIENCE_DE_L_EXECUTANT = 'conscienceDeLExecutant' satisfies (typeof GENRES_D_ETAPE)[number];
const ORDRE_A_L_EXECUTANT = 'ordreALExecutant' satisfies (typeof GENRES_D_ETAPE)[number];
/** Les comptes d'un établissement de héros (`pousserLExploitation`). */
const EXPLOITATION = 'exploitationDuBien' satisfies (typeof GENRES_D_ETAPE)[number];
/** La FAMILLE des tables tirables d'intermède (`famillesTirables`) : les tables d'événements des modèles de progression et
 *  celles qui les remplacent (`tablesDIntermedeDe`), rangées et libellés lus dans la donnée à chaque lecture. LDB 22 l.5 ;
 *  CRB 046 l.5 ; CRB 047 l.5 ; Lustria 87 l.7 */
const tablesDIntermede = (cat: Catalogue): ReadonlyMap<string, TableStepDef> => new Map(
  tablesDIntermedeDe(cat).filter((tableId) => entreeDe('effectTables', tableId, cat) !== undefined).map((tableId) => {
    const table = tableDIntermede(tableId, cat);
    return [tableId, {
      label: table.label,
      die: effectTableDie(tableId, cat),
      rows: table.entries.map((r) => ({ ...r, id: garanti(r.id, tableId, 'id de rangée') })),
      lines: (die: number) => [evenementDuJet(tableId, die, cat).label],
      entryCategory: 'effectTableRows',
    }];
  }),
);

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  clotures: {
    terminerLInterlude: (get, set, { suite }) => terminerLInterludeApresLeRepos(get, set, suite),
    reprendreAvecLeTuteur,
    garderLesArtisans,
    jeterLActiviteConfiee,
    reprendreLesRevenus,
  },
  appliers: {
    /** La Particularité que désigne le dé, puis la suivante (`seMeprendre`). ADE II 04 l.51-52 */
    qualiteDObjet: (get, set, step, hero) => {
      const total = step.de?.result?.total;
      const tenue = step.meta?.etude;
      if (!hero || !tenue || total === undefined) return;
      const { parmi, ...etude } = tenue;
      return { applique: seMeprendre(get, set, hero, { ...etude, soupcons: [...etude.soupcons, parmi[total - 1]] }) };
    },
    /** La LIGNE tirée résout l'événement régional. */
    evenementRegional: (get, set, step) => {
      const rolled = step.table?.result;
      if (!rolled) return;
      return { applique: finishRegionalEvent(get, set, rolled.roll) };
    },
    /** La LIGNE tirée résout la table du groupe (`denouerLaTableDuGroupe`). LSS 48 l.39 */
    tableDuGroupe: (get, set, step) => (step.table?.result ? { applique: denouerLaTableDuGroupe(get, set, step.table, step.table.result) } : undefined),
    /** La table choisie par le héros de l'étape ouvre le tirage de son Événement (`eventStep`). ADE3 09 l.5 */
    tableDEvenement: (get, set, step, hero) => {
      if (!hero || step.chosen === undefined) return;
      pushStep(set, eventStep(hero, step.chosen, get().catalogue), INTERLUDE_PURPOSE);
      return { applique: [] };
    },
    /** La Cible choisie s'écrit sur chaque exemplaire de la Qualité (`etapesDesCiblesARenommer`). DPG 34 l.53 */
    cibleRenommee: (get, _set, step, hero) => {
      const { cibleARenommer: vise } = step.meta ?? {};
      const it = hero?.items?.find((x) => x.uid === vise?.uid);
      if (!hero || !it || !vise || step.chosen === undefined) return;
      it.qualities = it.qualities?.map((q) => (q.id === vise.id && q.arg === vise.arg ? { ...q, arg: step.chosen } : q));
      recomputeLoadout(hero, get().catalogue);
      return { applique: [] };
    },
    /** Ce que choisit le héros de l'étape pour une op de son Entreprise (`appliquerLeChoixDeLEntreprise`).
     *  ADE3 09 l.107, l.123, l.127 ; ADE3 16 l.31 ; ADE3 17 l.37 */
    choixDeLEntreprise: (get, set, step, hero) => (hero ? { applique: appliquerLeChoixDeLEntreprise(get, set, step, hero.id) } : undefined),
    /** Le Personnage à qui l'enseignant prête un rang de Talent (`appliquerLeChoixDuPret`). AA 12 l.41 */
    choixDuPret: (get, set, step, hero) => (hero ? { applique: appliquerLeChoixDuPret(get, set, step, hero.id) } : undefined),
    /** La rangée de la suite jouée pour le héros de l'étape (`etapeDeLaSuite`). ADE3 18 l.31 */
    suiteDEvenement: (get, set, step, hero) => {
      const id = step.meta?.rangeeDeSuite;
      if (!hero || typeof id !== 'string') return;
      const { rangee } = garanti(rangeesNommees(get().catalogue).find((r) => r.rangee.id === id), id, 'rangée de la suite');
      return { applique: jouerLaRangee(get, set, rangee, [hero], 'chaqueHeros') };
    },
    /** La rangée tirée, ou rejouée par une marque, résout l'Événement de l'établissement (`denouerLEvenementDuBien`).
     *  DSLF 060 l.5, l.51 */
    evenementDuBien: (get, set, step, hero) => {
      const { bien, rangeeDeSuite } = step.meta ?? {};
      const id = step.table?.result?.id ?? rangeeDeSuite;
      if (!hero || !bien || id === undefined) return;
      const { rangee } = garanti(rangeesNommees(get().catalogue).find((r) => r.rangee.id === id), id, 'rangée de l’Événement');
      return { applique: denouerLEvenementDuBien(get, set, hero, bien, rangee) };
    },
    /** Le dé tombé chiffre un compte de l'exploitation du bien, l'étape sans dé la règle (`pousserLExploitation`).
     *  Salzenmund 65 l.74-90 */
    exploitationDuBien: (get, set, step, acteur) => {
      const { bien, compte, heroId } = step.meta ?? {};
      const hero = acteur ?? get().party.find((h) => h.id === heroId);
      const total = step.de?.result?.total;
      if (!hero || !bien) return;
      const applique = compte === undefined ? reglerLExploitation(get, set, bien, hero) : [];
      if (compte !== undefined && total !== undefined) chiffrerLExploitation(get, set, bien, compte, total);
      pousserLEvenementSuivant(get, set, hero);
      return { applique };
    },
    /** La rangée tirée résout l'évolution du Contact (`denouerLEvolutionDuContact`). DSLF 053 l.9 */
    evolutionDuContact: (get, set, step, hero) => {
      const { contact } = step.meta ?? {};
      const id = step.table?.result?.id;
      if (!hero || !contact || id === undefined) return;
      const { rangee } = garanti(rangeesNommees(get().catalogue).find((r) => r.rangee.id === id), id, 'rangée de l’évolution');
      return { applique: denouerLEvolutionDuContact(get, set, hero, contact, rangee) };
    },
    /** La LIGNE tirée résout l'Événement du héros de l'étape, sauf si l'inversion de son jet lui est offerte : le choix
     *  d'inverser la suit (`inversionDEvenement`). Lustria 86 l.100 */
    evenementDInterlude: (get, set, step, hero) => {
      const rolled = step.table?.result;
      if (!rolled || !hero || !step.table) return;
      const evenement = { tableId: step.table.tableId, roll: rolled.roll };
      const inverse = inversionOfferte(get(), hero.id, evenement.tableId, evenement.roll);
      const choix = inverse !== undefined && choixDInverser(hero, evenement, inverse);
      return choix ? { insert: [choix] } : { applique: finishInterludeEvent(get, set, hero, evenement) };
    },
    /** Le héros garde son jet ou l'inverse ; inversé, nul autre ne l'inversera cet interlude. Lustria 86 l.100 */
    inversionDEvenement: (get, set, step, hero) => {
      const tableId = step.meta?.tableDInterlude;
      const roll = step.meta?.jetDInterlude;
      if (!hero || tableId === undefined || roll === undefined) return;
      const evenement = { tableId, roll };
      const inverse = step.chosen === 'inverser' ? inversionOfferte(get(), hero.id, evenement.tableId, evenement.roll) : undefined;
      if (inverse === undefined) return { applique: finishInterludeEvent(get, set, hero, evenement) };
      return { applique: finishInterludeEvent(get, set, hero, { ...evenement, roll: inverse }, true) };
    },
    bourseDInterlude: (get, set) => {
      const applique = finishInterludeDraw(get, set);
      return { applique: applique.length ? applique : [entreeDeSansObjet(msg('step.bourseDInterlude'), { motif: 'bourseIntacte' })] };
    },
    choixDeBete: appliquerLeChoixDeBete,
    testDeBete: appliquerLeTestDeBete,
    choixDUnObjet: appliquerLeChoixDUnObjet,
    bonusDeDressage: (...args) => appliquerLeBonusDeDressage(...args),
    deBancaire: (get, set, step) => ({ applique: appliquerLeDeBancaire(get, set, step) }),
    interetBancaire: (get, set, step) => ({ applique: appliquerLIndiceBancaire(get, set, step) }),
    chargesDuPouvoir: (get, set, step, hero) => ({ applique: appliquerLesChargesDuPouvoir(get, set, step, hero) }),
    expeditionFinancee: (get, set, step, hero) => {
      const applique = appliquerLExpedition(get, set, step, hero);
      return applique && { applique };
    },
    /** Son Flow est sa suite (`apresSuite`). MyEdO/game#7489 */
    effetDiffere: () => ({ applique: [] }),
    conscienceDeLExecutant: (get, set, { id, de, meta }) => {
      travaillerSelonSaConscience(get, set, garanti(meta, id, 'travail payé'), garanti(de?.result, id, 'dé tombé').total);
      return { applique: [] };
    },
    /** L'ordre donné ou non, l'employé fait son travail, bâclé sur un échec. AA 09 l.467 */
    ordreALExecutant: (get, set, step) => {
      const meta = garanti(step.meta, step.id, 'travail payé');
      faireLeTravailPaye(get, set, meta, step.result?.success ? undefined : meta.malus);
      return { applique: [] };
    },
    activiteConfiee: appliquerLActiviteConfiee,
    seanceDArtefact: appliquerLaSeance,
    produitFini: appliquerLeProduitFini,
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  annonces: {
    /** Ce que les bourses vont perdre. */
    bourseDInterlude: (s) => {
      const entrees = entreesDesPertes(s, denouementDuTirage(s));
      return entrees.length ? entrees : [entreeDeSansObjet(msg('step.bourseDInterlude'), { motif: 'bourseIntacte' })];
    },
  } satisfies PartDeTable<'annonces', readonly ['bourseDInterlude']>,
  famillesTirables: [tablesDIntermede],
} satisfies FragmentDeTables;
