import type { Ciel } from '../../engine/ciel';
import type { AttaqueDue } from './attaque';
import type { IdDeLieu } from '../../lib/idDeLieu';
import type { IdDeCompagnie, IdDeVoie } from '../designations';
import type { IconId } from '../../data/schemas/icons';
import type { ExposureLevel } from '../../engine/corruption';
import type { ContractionEntry } from '../combat/finDeCombat';
import type { PairedSense } from '../../engine/ops/contexte';
import type { Difficulty, EchecDuTestDAgir, EffectSource, ContexteDeTest, HitLocation, Main, LigneDeDR, TestedAvailability } from '../../engine/types';
import type { Status } from '../../engine/money';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type { ActeReconnu } from '../../engine/flowCore';
import type { SaisonDeMeteo, Weather } from '../../engine/travelStages';
import type { RefusNonTentable, RaisonDuRefus } from '../../engine/journal';
import type { AttackComposition, RollBreakdown } from '../../engine/combat';
import type { Scene } from '../monde/scene';
import type { Effect, Flow } from '../../data/schemas/defs-scenes/effets';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { EchecSansJet, CeQueTeste } from '../../engine/tests';
import type { ModLine } from '../../engine/combat';
import type { IssueDeTest } from '../../engine/issueDeTest';
import type { StakeRef } from '../../data';
import type { CiblesAcquises, TypeAcquis } from '../../engine/psychology';
import type { CiblePsy } from '../../engine/psych/ciblage';
import type { RecapLine } from '../recapLine';
import type { FaitApplique } from '../../engine/faits';
import type { RollParticipant } from '../fluxDeJet/contrat';
import type { PlayerText } from '../../i18n/playerText';
import type { SupportDetail } from '../../engine/skills';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { GenreDeCascade, RegleDeSucces } from '../tablesPosees';
import type { PosteDuBord } from '../etat';
import type { ArriveeDuDecor, CibleARenommer, DeDeNaissance, DesignationEnCours, EperonnageEnRoute, OptionAuJet, SortGaranti } from './designation';
import type {
  BladeTrapFreeze,
  CoupRetenu,
  FreeAttackFreeze,
  ManeuverDefenseFreeze,
  ToucheDuJet,
  OpposedFreeze,
  LancerRetenu,
  SouffleDeSort,
  FrappesDeManoeuvre,
} from './gels';
import type { ChargeDeChoc, FileDeFrappes } from './fuite';
import type { ChuteVolontaire, DeclarationDeContreSort, GainPare, NaissanceEnCours, IncantationDue, RituelEnCours } from './incantation';
import type {
  Cloture,
  DesarmementEnSuspens,
  DispersionDifferee,
  GesteRetenu,
  IdentitesDuChoix,
  MunitionPerdue,
  OpsCtxPorte,
  SoupconDObjet,
  ClotureALier,
  Suite,
} from './cloture';
import type { ColonnesDeMutation, PendingMutationStep, PendingMiscastStep, PendingBladeTrap, PendingDeuxJets } from './incident';
import type { CorruptionDue, CoupALocaliser, CritiqueSansTouche, IllusionDeCritique, RevealEntry, PendingDeviation, PendingCritSeverity } from './critique';
import type { BordeeAJouer, CritiqueDeStructureDu, DebrisDus, TirAuHasardDu, TirsDeBordee } from './coup';
import type { EtapeDeVortex, PendingAmorti, QueueDuCoup, RenvoiDuCoup, PendingWardSave, PendingAbsorption, PendingCasseDArme } from './suiteDuCoup';
import type { SoinDeclare, SoinJoue } from './soin';
import type { DefenseDue } from './defense';
import type { LotDeDes } from './lotDeDes';
import type { PorteurDuFlow } from './dialogue';
import type { RepartitionEnCours } from './butin';
import type { SeuilVerdict, CascadeRoll, CascadeTableDecl, CascadeDeDecl, CascadeStep, CascadeSecondRead, BatchParticipant, CascadeAggregate } from './cascade';
import type { CandidatDuTest } from './test';

/** Le jet `detail` que `qui` a déjà fait. */
export interface JetSubi { qui: string; detail: RollBreakdown }

/** La Compétence enseignée à l'équipage, et les DR du Commandement une fois tombés. MDG 80 l.33 */
export interface FormationDEquipage { competence: { id: string; spec?: string }; dr?: number }

/** Paramètres SÉRIALISABLES de la conséquence d'une étape (jamais de closure — coop : le pending est
 *  snapshoté/transmis). Chaque clé est déclarée et se lit sous son type ;
 *  deux Flows OPTIONNELS pour l'étape GÉNÉRIQUE `testDeclenche` (la conséquence `onSuccess`/`onFail`
 *  voyage dans le `meta`, exécutée par l'applier — un Flow est pur-donnée, donc sérialisable). */
export interface CascadeStepMeta {
  /** Le lancer garanti qui attend le dé de la durée de son Sort. */
  sortGaranti?: SortGaranti;
  /** Le Test ne coûte aucune Action à qui le tente. HEPG 42 l.151 */
  sansAction?: true;
  /** La clé du dé que tire l'étape `deDuSort` (`DesDuSort`). */
  cleDuDe?: string;
  /** La jauge (id) et son facteur (id) que tire l'étape `echeance-de-jauge`, ou celle d'un facteur du bord. MDG 74 l.13 ; SWC 03 l.410 */
  jaugeRecalculee?: string;
  facteurDeJauge?: string;
  /** L'échéance de ce recalcul, et la somme de ses facteurs sans dé. MDG 74 l.13 */
  echeanceDuRecalcul?: number;
  acquisDuRecalcul?: number;
  /** Le temps d'une maladie que tire l'étape `temps-de-maladie`. LDB 20 l.10-14 */
  tempsDe?: import('../../engine/disease').TempsDu['sur'];
  /** Ce que la règle qui impose la Blessure critique ajoute au jet de son tableau. AA 85 l.56 */
  severite?: number;
  /** La Blessure critique que la règle nomme, sans jet. AA 83 l.89 */
  entree?: string;
  /** La Blessure critique ne brise aucun os. PDTC 27 l.113 */
  sansFracture?: true;
  /** La Blessure critique n'est qu'une illusion. RM 48 l.403-405 */
  illusion?: IllusionDeCritique;
  /** La mise de chaque payeur du Commerce d'opportunité, sous de cuivre. MDG 80 l.13 */
  mises?: Readonly<Record<string, number>>;
  /** DÉCLARE que cette étape fait ATTENDRE sa conséquence à un jet ou à un choix (#1508, #4011) : le lot, la pile,
   *  le coup ou l'étape dont l'application l'a poussée lui confie SA SUITE (`apresSuite`) au lieu de continuer
   *  par-dessus. Posé par les mints (`operationsDe`, les dés de monde de `pousserUnDeDuMonde`, `chuteDe`, `nombreDAttaquesSubies`, `ciblesDeLEffet`, `testDeclenche`,
   *  `choixDeclenche`, `personneChoisie`, `cibleRepartie`, `piegeALame`, `crochetDeLaFrayeur`) ; lu par les walkers de Flow, `combat/toucheDuCoup.applyAttackResult`
   *  et `cascade.commitStep` (`effets/suites.comptePorteursDeSuite`), qui n'ont ainsi aucune liste de `kind` à tenir —
   *  un kind de plus déclare le même champ et il est servi. */
  differeLaSuite?: boolean;
  /** La saison d'Étape (`weather.json › saisons[]`) dont l'étape `etape-meteo` tire la table, relue par son applier. EDOC 052 l.5, l.45 */
  saison?: SaisonDeMeteo['id'];
  /** Le temps de l'Étape dont l'étape joue l'épreuve (`etapeEpreuve`). EDOC 052 l.39 */
  temps?: Weather;
  /** Le ciel que subissent les testeurs d'une bande d'Exposition en vagues (`nextExposureWave`). MDG 63 l.26 */
  ciel?: Ciel;
  /** Le facteur environnemental de la bataille que joue l'étape. ADE II 29 l.206-207 */
  alea?: string;
  /** La température (`weather.json › temperatures[]`) qui impose le Test d'Exposition de l'étape, dont un échec joue la
   *  suite (`appliquerLEchecDExposition`). EDOC 052 l.43, l.45 ; LDB 18 l.326 */
  temperature?: Id<'temperature'>;
  /** Le Rituel dont l'étape pose un choix (`rituelFlow.ts`). VDM 10 l.129-141 */
  rituel?: RituelEnCours;
  /** La naissance dont l'étape pose un choix (`lienDeLaBete.ts`). ADE3 68 l.33-41 */
  naissance?: NaissanceEnCours;
  /** Le volet de l'échec d'Exposition que joue le dé de l'étape `expositionDe` (`appliquerLeDeDExposition`), et les
   *  minutes déjà écoulées depuis cet échec. LDB 18 l.328, l.332 */
  volet?: import('../../engine/exposure').ExposureKind;
  minutesEcoulees?: number;
  /** La privation que joue le dé de l'étape `privationDe` (`appliquerLeDeDePrivation`) : le besoin, les jours imposés
   *  restants, celui-ci compris (0 pour un Test raté), et l'Endurance que l'affamé tombé à zéro perd. LDB 18 l.338, l.340 ;
   *  CRB 037 l.65-67 */
  besoin?: import('../../engine/provisions').Besoin;
  joursImposes?: number;
  enduranceEnJeu?: true;
  /** CRB 021 l.203 */
  defuntId?: string;
  /** Les Ambitions accomplies dont l'étape `choixDeRetraite` tranche la paie. LDB 06 l.479-482, l.521-524 */
  ambitionIds?: string[];
  /** LDB 14 l.140-149 ; CRB 021 l.195 */
  dispersion?: DispersionDifferee;
  /** L'uid de l'arme dont le dé jette les tirs du chargeur. LRCC 21 l.288 */
  armeDuChargeur?: string;
  /** VDM 10 l.78-97 */
  vortex?: EtapeDeVortex;
  /** La zone du tourbillon où est le navire `hullId`. MDG 67 l.55-78 */
  zoneId?: string;
  /** CRB 021 l.195 */
  desarmement?: DesarmementEnSuspens;
  /** Le décor ou le bâtiment qui surgit ailleurs hors combat, les écarts en cases où il tient, celui d'Est en Ouest une fois retenu. VDM 51 l.165 */
  arriveeDuDecor?: ArriveeDuDecor;
  /** La Qualité dont l'étape renomme la Cible. DPG 34 l.53 */
  cibleARenommer?: CibleARenommer;
  /** La zone dont l'étape guide l'impact (`BattleZone.id`). CRB 071 l.237-239 */
  zoneDImpact?: string;
  /** La queue du coup dont l'étape tire le nombre de projectiles de la volée, ou choisit la cible du suivant. ADE II 21 l.285 */
  volee?: QueueDuCoup;
  /** Ce qu'enseigne l'étape à l'équipage. MDG 80 l.33 */
  formation?: FormationDEquipage;
  /** La queue du coup dont l'étape tire le jet de la 2ᵉ frappe. LDB 10 l.769 */
  secondeFrappe?: QueueDuCoup;
  /** La bordée dont l'étape tire le dé de la première pièce. MDG 73 l.73 */
  bordee?: TirsDeBordee;
  /** La bordée dont l'étape joue le Test d'équipage. MDG 73 l.73 */
  tirDeBatterie?: BordeeAJouer;
  /** Le Critique que l'étape tire sur la Structure. AA 77 l.20-35 */
  critiqueDeStructure?: CritiqueDeStructureDu;
  /** Le coup de la rangée `rangee` que l'étape `debrisDeStructure` inflige à l'un des `candidats`. AA 77 l.28 */
  debris?: DebrisDus;
  /** Le tir dont le dé `victimeDuTir` désigne la victime. LDB 14 l.104, l.114 ; CRB 036 l.203 */
  tirAuHasard?: TirAuHasardDu;
  /** La Charge que l'étape fait attendre : renverser ou écarter, la réponse d'une créature, la cible au bout. AA 68 l.23-27 */
  chargeDeChoc?: ChargeDeChoc;
  /** La munition magique qui a manqué sa cible, et la case où elle tombe si l'étape la retrouve. ADE II 21 l.276 */
  munitionPerdue?: MunitionPerdue;
  /** LDB 18 l.53 ; AA 45 l.11 */
  coupALocaliser?: CoupALocaliser;
  /** LDB 14 l.3 ; LDB 46 l.30 */
  critiqueSansTouche?: CritiqueSansTouche;
  /** La file dont l'étape tire un dé. MDG 70 l.13 */
  critiquesDeNavire?: import('../critiqueDeNavire').FileDeCritiques;
  /** Le Critique, par sa clé, dont l'étape tire le risque de la montée. MDG 70 l.57 */
  critiqueDeLaMontee?: string;
  /** Le feu dont l'étape tire un dé. MDG 68 l.26-37 */
  incendie?: import('../incendieDeCoque').Incendie;
  /** Ce que répare le Test de l'étape. EER 014 l.115 ; DPG 28 l.25 */
  reparation?: import('../reparationEnRoute').GesteDeReparation;
  /** Le choix de réparer se tient avant la Progression du jour en mer, qui le suit. MDG 70 l.41 */
  duJour?: true;
  /** Le jet d'un Round écoulé hors bataille : le Round suivant suit de lui-même (`secourirAuRound`). MDG 70 l.19-41 */
  auRound?: true;
  /** Combien de membres du bord la rangée du monde représente : ce que leur Test ôte se compte pour chacun. MDG 72 l.34 */
  hommes?: number;
  /** Le repérage réussi répare à l'heure, sans Test étendu. MDG 70 l.41, l.57 */
  aLHeure?: true;
  /** L'Explosion que les Tests de l'étape évitent. EER 014 l.85 */
  souffleDeCoque?: import('../combatArea').SouffleDeCoque;
  /** L'exposition que le d100 de l'étape décide. LDB 66 l.5 ; ACE 23 l.56 */
  expositionDue?: import('../contagion').ContagionSpec;
  /** LDB 47 l.505 ; LDB 51 l.17 */
  souffleDeSort?: SouffleDeSort;
  /** VDM 69 l.50 */
  amortiDuCoup?: PendingAmorti;
  renvoiDuCoup?: RenvoiDuCoup;
  /** Le coup que l'étape retient, et la main gatée qu'elle teste : ce qui suit le coup attend son issue, comme sous
   *  `differeLaSuite`. LDB 41 l.76, l.142 ; AA 46 l.49 */
  coupRetenu?: CoupRetenu;
  /** Le Sort que le Test de l'étape `protection` retient, repris réussi ; `enZone`, l'incantation figée qui couvre `adversaire`, que
   *  l'issue y compte ou non (`IncantationDue.gardes`). TOS 28 l.13, l.190 */
  sortRetenu?: { spellId: string; supportUid?: string; libre?: true; enZone?: true };
  /** Ce que l'échec de l'étape `protection` ou `testDAgir` applique à qui se teste, et l'entité qui l'exige. TOS 28 l.13, l.89 */
  echec?: EchecDuTestDAgir;
  /** L'option de Surincantation que tranche le Test de l'étape `epreuveDOption` (`CleDOption`). HEPG 42 l.247 */
  optionDuSort?: string;
  /** L'incantation qui se jouera derrière l'étape `ventsDuLancement`, ses Vents tirés. ADE II 21 l.179 */
  incantationRetenue?: IncantationDue;
  /** L'incantation que retient l'étape (`noyau/contactDuSort.ts`), et la cible qu'elle tranche. LDB 46 l.108 ; CRB 071 l.65, l.444 */
  lancerRetenu?: LancerRetenu;
  cibleDuSort?: string;
  /** L'arme (`Weapon.uid`) qui prolonge ce contact ; absente : la main. VDM 10 l.103 */
  armeDuContact?: string;
  mainGatee?: Main;
  /** L'arme que le Test de l'étape pointe, et ce que chaque DR d'échec retire à son tir. DPG 27 l.133 */
  armePointee?: string;
  malusParDR?: number;
  /** L'uid de la séquelle dont l'étape tire l'échéance (`Trauma.joursDus`). LDB 18 l.180, l.200 */
  sequelleUid?: string;
  /** Le rang, dans les jets de carrière du brouillon, du jet dont l'étape tire le second lancer. AA 10 l.5-9 */
  jetDeCarriere?: number;
  optionDeCreation?: OptionAuJet;
  /** La demeure céleste (`id`) dont l'étape tire le signe. ADE II 20 l.108 */
  demeure?: string;
  /** Le jet du Tableau des Signes astrologiques dont l'étape tire le sous-tirage. ADE II 18 l.36 */
  jetDuSigne?: number;
  /** Le tirage de Talent d'espèce dont l'étape tombe le jet. LDB 06 l.168 */
  tirageDeTalent?: import('../../engine/adresseDeCreation').AdresseDeCreation;
  /** Le Talent du brouillon dont l'étape tire la spécialisation. LDB 10 l.17 */
  specialisationDe?: 'talentDeCarriere' | import('../../engine/adresseDeCreation').AdresseDeCreation;
  /** La dotation du brouillon dont l'étape tire les dés. LDB 06 l.236 */
  jetDeDotation?: import('../../engine/adresseDeCreation').AdresseDeCreation;
  /** La dotation du héros engagé dont l'étape jette un dé (`partyFlow.ts`). LDB 06 l.236, l.258 */
  dotationDeLEngage?: [import('../../data/schemas/grammaire/reference').TrappingRef];
  /** La levée dont l'étape tire le lieu où elle se cache (`tourDeCampagne/levees.ts`). MyEdO/game#7467 */
  leveeCachee?: [Extract<Cloture, { verbe: 'leverDesCompagnies' }>];
  /** Le plan de carrière que l'étape reprend à la chute de son dé, dont `opsDeCle` est la clé (`delegationDuPlan.ts`).
   *  #7589 */
  planSuivi?: [Extract<Cloture, { verbe: 'suivreLePlan' }>];
  /** Le jet du plan de carrière du brouillon que l'étape tire (`CreatorDraft.desDuPlan`). #7589 */
  jetDuPlan?: string;
  /** Le dé de naissance que l'étape tire (`naissances.ts`). #7589 */
  deDeNaissance?: DeDeNaissance;
  /** Le trait du physique du brouillon dont l'étape tire les dés. LDB 06 l.385-452 */
  traitDuPhysique?: keyof import('../../engine/creation').JetsDuPhysique;
  /** L'op dont l'étape choisit l'objet. LSS 41 l.113 */
  reparerUnObjet?: [Extract<GameOp, { op: 'reparerUnObjet' }>];
  /** La table et le jet d'intermède tombés dont l'étape offre l'inversion. Lustria 86 l.100 */
  tableDInterlude?: string;
  jetDInterlude?: number;
  /** La colonne de la table de chaque nature que désigne le dé de la mutation à l'entrée d'un Niveau. EDOC 095 l.13 */
  colonnes?: ColonnesDeMutation;
  /** L'effondrement en cours (`noyau/integrite.ts`) : la règle du lieu, ceux dont la fuite reste à offrir (ou le Destin d'une
   *  chute, `noyau/ecrasement.ts`), ceux que leur
   *  Destin a mis à l'abri, les ensevelis. LSS 38 l.102-106 ; EER 014 l.109 */
  regleDuLieu?: string;
  restants?: string[];
  epargnes?: string[];
  ensevelis?: string[];
  /** La bande, par son camp, dont l'étape de déroute teste le chef. MSRC 43 l.72-74 */
  bande?: import('../../engine/relations').Camp;
  /** Ce qui a admis le geste dont l'étape jette le Test ou choisit l'issue. LDB 40 l.25-31 */
  passe?: LaissezPasser;
  /** Le geste que retient l'étape `infraction`, et ce que persister consent (`cleDuConsentement`). LDB 40 l.25-31 */
  geste?: GesteRetenu;
  consentements?: string[];
  /** Ce que le Test raté de la garde ferme à son auteur, par clé (`cleDuConsentement`). LDB 41 l.76 */
  gestesFermes?: string[];
  /** Le lieu de la carte que vise l'étape : le rivage d'un naufrage (MDG 70 l.23), le Lieu d'une rumeur commerciale
   *  (MSRC 40 l.176). */
  lieu?: IdDeLieu;
  /** Le héros dont l'étape avance ou achève l'artefact, et l'uid de cet ouvrage (`Combatant.ouvrages`). ADE II 21 l.94-104 */
  ouvrageDe?: string;
  chantier?: string;
  /** L'uid de l'artefact commandé dont l'étape jette le produit fini (`EtatDeJeu.pendingOrders`) ; absent, celui que le
   *  héros fabrique. ADE II 21 l.102 */
  objetCommande?: string;
  /** L'établissement d'un héros dont l'étape tire l'Événement (`evenementDInterlude`), et la rangée d'une autre table
   *  jouée à la suite de la tirée. DSLF 060 l.5, l.51 */
  bien?: import('../../data/schemas/grammaire/lieu').RefDeLieu;
  /** Le choix d'aménagement que fait l'étape à l'établissement `bien` (`noyau/amenagements.ts`). ADE3 06 l.42 */
  amenagement?: import('../../engine/croissances').OrigineDAmenagement;
  rangeeDeSuite?: string;
  /** Le travail payé dont l'étape tire la Conscience professionnelle de l'employé, ou teste l'ordre que l'employeur lui
   *  donne (`interlude/activiteConfiee.ouvrirLeTravailPaye`), et le modificateur de l'employé qui le bâcle faute d'ordre.
   *  AA 74 l.186-206 */
  travail?: Extract<Effect, { type: 'confierUneActivite' | 'seFaireAider' }>;
  /** Ce que joue le Test de scène de l'étape (`openSkillTest`), une fois validé. */
  testDeScene?: import('./test').TestDeScene;
  /** Le Test étendu dont l'étape `testEtendu` joue un Round (`testsDeScene.ts`). LDB 12 l.170-185 */
  testEtendu?: import('./testEtendu').TestEtendu;
  /** Le Test étendu de chacun dont l'issue `testDeChacun` joue la suite. LRC 093 l.61 */
  testDeChacun?: import('./testEtendu').TestDeChacun;
  /** La porte dont l'étape `enfoncerLaPorte` joue un Round. EDO 80 l.11-17 */
  porte?: import('./testEtendu').PorteAEnfoncer;
  /** Ce que porte le Test d'une Activité (`openCatalogActivity`). LDB 23 l.5 */
  activiteEnCours?: import('../interlude/activite').ActiviteEnCours;
  malus?: number;
  /** Le compte de l'exploitation du bien que l'étape chiffre (`deDeLExploitation`). Salzenmund 65 l.76 */
  compte?: number;
  /** Le Contact d'un héros dont l'étape tire l'évolution (`evolutionDuContact`). DSLF 053 l.9 */
  contact?: import('../../engine/contacts').RefDeContact;
  /** Les compagnies du camp dont l'étape jette le Test : un camp d'un bras de fer du tour (`tourDeCampagne/`).
   *  MyEdO/game#7191 ; ou la bande qui choisit à un croisement (`noyau/croisement.ts`), et celles qui viennent d'y vaincre côte à côte. MyEdO/game#7875 */
  compagnies?: string[];
  allies?: string[];
  /** Le Round de bataille dont l'étape jette le Test de Puissance (`ouvrirLeRound`, `tourDeCampagne/bataille.ts`). ADE II 29 l.15 */
  roundDeBataille?: number;
  /** L'acte de la chasse à l'homme que juge la paire de l'étape (`noyau/chasse.ts`). MyEdO/game#7467 */
  traque?: import('../chasse').ActeDeTraque;
  /** Le captif de guerre que l'étape tente d'enrôler (`noyau/sortDesCaptifs.ts`). MyEdO/game#7707 */
  captif?: string;
  /** Le chef à qui parle la compagnie de l'étape (`noyau/chefs.ts`). MyEdO/game#7711 */
  chef?: string;
  /** La condition à laquelle l'étape somme une place de se rendre (`noyau/siegesDuTour.ts`). MyEdO/game#7708 */
  reddition?: import('../../engine/siegeDUnePlace').ConditionDeReddition;
  /** L'accord que propose la compagnie de l'étape, à qui, et si elle en devrait le dû (`noyau/accords.ts`). MyEdO/game#7712 */
  accord?: Id<'accord'>;
  faction?: Id<'faction'>;
  doit?: boolean;
  /** L'acte de l'embuscade que juge la paire de l'étape (`noyau/embuscade.ts`). MyEdO/game#7467 */
  embuscade?: import('../embuscade').ActeDEmbuscade;
  /** La compagnie qui piste et sa proie (`noyau/pistage.ts`). MyEdO/game#7875 */
  pistage?: { compagnie: IdDeCompagnie; proie: IdDeCompagnie };
  /** La créature qui transmet la maladie que juge l'étape. MSRC 10 l.127 */
  transmetteur?: import('../../engine/types').TransmetteurDeMaladie;
  /** La journée dont l'étape joue la récupération (`journeesDeRepos`). CRB 038 l.13 */
  journee?: import('../../engine/rest').JourneeVecue;
  repriseDuRepos?: import('../restFlow').RepriseDuRepos;
  /** La dépense en cours d'une récolte. MSRC 08 l.13 */
  recolte?: import('../recolte').EtatDeRecolte;
  /** La chasse dont l'étape choisit le gibier du prochain Test. DSLF 121 l.17 */
  chasse?: import('../recolte').Chasse;
  /** La visite d'une compagnie de l'IA que l'étape de sa fouille porte d'un jour au suivant ; `sitesVisites` ne la
   *  reçoit qu'à sa fin (`sites.finirLaVisite`). Lustria 84 l.50 ; MyEdO/game#7129 */
  visite?: Pick<import('../sites').EtatDuSite, 'closes' | 'vague' | 'voieLibre' | 'jour'>;
  /** Les candidats au Contre-sort de l'incantation figée, déclarés ou non, que la chaîne des déclarations transmet
   *  jusqu'à la bande des jeteurs. LDB 46 l.159, l.165 */
  contreSort?: readonly DeclarationDeContreSort[];
  /** La chute volontaire que la chaîne des déclarations transmet jusqu'à la bande des tombants qui tentent le Test.
   *  LDB 15 l.82 ; EDO 09 l.153 */
  chute?: ChuteVolontaire;
  /** Donnée de la rangée de l'incident de bête (LDB 22 l.24, l.103). */
  incidentDeBete?: [Extract<GameOp, { op: 'incidentDeBete' }>];
  /** UID de la possession de la bête liée à l'étape : celle que vise le Test d'incident, celle dont la table des suites
   *  de la négligence tire le sort (AA 66 l.9). */
  beteLiee?: string;
  /** L'autre Test qui retire l'État (`recover.autrement`). EDOC 043 l.47 */
  autrement?: boolean;
  rangeeDeLIncident?: string;
  /** LDB 85 l.106 ; CRB 115 l.338 */
  apprentissageDeDressage?: import('../verdictsDInterlude/confirmation').CibleDeDressage;
  /** Le soin ou la passe dont le Test est validé, et dont la conséquence attend son d10. CRB 038 l.19 ; LDB 10 l.182 */
  soinEnAttente?: SoinJoue;
  /** Le soin que joue l'étape (`etapeDuSoin.ts`). */
  soin?: SoinDeclare;
  /** L'étude d'un objet dont l'étape `qualiteDObjet` désigne `parmi` la prochaine Particularité soupçonnée à tort.
   *  ADE II 21 l.51-52 */
  etude?: SoupconDObjet & { parmi: string[] };
  /** La suite dont l'étape `valeurLieeDe` tire un dé de valeur liée (`effets/ops.lierLaSuite`), NON liée, jouée liée
   *  à la chute du dernier dé de sa grappe par `jouerLesClotures`. MDG 79 l.164 */
  valeursALier?: [ClotureALier];
  /** L'effet déclenché dont l'étape `ciblesDeLEffet` tire un dé de ciblage (`triggeredEffects.ouvrirLeDeDuCiblage`), et les
   *  ids que départage celui de sa cible au hasard. */
  effetDeclenche?: [import('../../engine/flowCore').TriggeredEffect];
  candidats?: string[];
  /** Le don dont l'étape `possessionDe` tire la chance, l'espèce ou l'âge (`EFFECT_HANDLERS.givePossession`). ADE3 69 l.5-11 */
  possessionATirer?: Flow;
  /** Les Revenus dont l'étape `gainDesRevenus` tire le dé. LDB 08 l.105-120 */
  revenusATirer?: import('../gainDesRevenus').GainATirer;
  /** La rumeur dont les étapes `rumeurLieu` et `rumeurRangee` tirent le lieu et la rangée. MSRC 40 l.176 */
  rumeurATirer?: import('../rumeursDeCommerce').RumeurATirer;
  /** La compagnie qui cotise pour l'op du monde dont l'étape `operationsDuMondeDe` tire le dé (`ContexteDuMonde.cotisation`).
   *  MyEdO/game#5251 */
  mondeCompagnie?: IdDeCompagnie;
  /** L'effet de scène que l'étape `effetDe` rejoue, son dé tombé (`effets/feuille.ouvrirLeDeDeLEffet`). MDG 79 l.65, l.84 ; LDB 25 l.22 */
  effetATirer?: [import('../effets/equipage').EffetATirer];
  /** L'op `attaquesSubies` dont l'étape `nombreDAttaquesSubies` tire le dé `nombre` (`combat/attaque.ouvrirLeNombreDAttaquesSubies`),
   *  relue par son applier pour ouvrir la série. */
  attaquesSubies?: [Extract<GameOp, { op: 'attaquesSubies' }>];
  /** Le membre du bord sans fiche que vise l'étape (`shipCrew.posteDuMembre`). */
  posteDuMembre?: PosteDuBord;
  /** SUITE confiée à cette étape (#2689, `effets/suites.confierLaSuite`), rejouée APRÈS sa conséquence
   *  à la DERNIÈRE étape de la grappe : si un maillon rouvre un dé, les maillons restants repartent avec
   *  lui. */
  apresSuite?: Suite;
  /** CONTEXTE PORTÉ de la feuille d'ops ou de la branche différée (`effets/ops.porterOpsCtx`) — étapes
   *  `operationsDe`, `testDeclenche`, `choixDeclenche`, `personneChoisie`. Sans lui, une reprise appliquait la feuille avec un
   *  contexte AMPUTÉ — `{woundsDealt}` (EDO 82 l.53) y tombait à 0. */
  opsDeCtx?: OpsCtxPorte;
  /** Modificateur PLAT au total d'une étape batch sommée — NEUTRE : le flux propriétaire y verse ses
   *  paramètres DÉJÀ chiffrés (le naval : bande de Moral + Manque de bras + sabotage, MDG 71-77). */
  aggregateFlatDR?: number;
  /** MDG 62 l.38 */
  foulingDay?: number;
  /** Lignes nommées appliquées en DR au total de la bande avant plafond. */
  aggregateDRMods?: LigneDeDR[];
  /** Plafond CHIFFRÉ du total sommé, versé par le flux propriétaire (naval : « jamais mieux qu'un
   *  Succès Minime », Manque de bras MDG 72 l.50 — `capToSuccesMinime`). Absent = aucun plafond. */
  aggregateCapTo?: number;
  /** Id du prédicat de SUCCÈS du total sommé (table `reglesDeSucces`, naval : `crew-test` →
   *  `crewTestSuccess`, MDG 72 l.9). Chaîne, jamais une closure : le pending est snapshoté en JSON. */
  aggregateSuccessRule?: RegleDeSucces;
  /** Type de Test d'équipage (`crew-test-types.json`) d'une étape de voyage à participants (`buildVoyageCrewStep`) : ce
   *  que sa résolution lit de son type (`moraleOnNegativeDR`). */
  crewTestType?: string;
  /** Marge adverse soustraite du total (`aggregate:'opposed'` — contresort). */
  aggregateOpposeSl?: number;
  /** Branche de réussite d'une étape `testDeclenche` (exécutée via `applyTriggeredTestBranch`). */
  onSuccess?: Flow;
  /** Branche d'échec d'une étape `testDeclenche`. */
  onFail?: Flow;
  /** Ops d'échec d'un Test de cycle de maladie (`maladie-test-quotidien`, `engine/disease.ts`), appliquées à plat par
   *  `applyOps` dans l'applier de leur genre. */
  opsEchec?: GameOp[];
  /** Les options d'une étape `choixDeclenche`, `choixDeFlux` ou `volontaireDeFlux`, par la clé de `options` : leurs effets,
   *  leur coût d'Avantage et leur prix, débités avant eux (`offreDesOptions`, `noyau/noeudDeChoix.ts`). */
  optionsDuChoix?: readonly import('../noeudDeChoix').OptionPortee[];
  /** Libellé et issue du Test du Flow de SCÈNE qu'une étape `choixDeFlux` reprend (`effets/branches.ouvrirLeChoixDuFlow`). */
  flowLabel?: string;
  issue?: IssueDeTest;
  /** Le porteur du Flow que l'étape reprend. */
  flowPorteur?: PorteurDuFlow;
  /** Le vote d'une série `volontaireDeFlux` est unanime : sa dernière étape joue l'option que tous ont prise, sinon la
   *  dernière ; absent, la feuille de la première option se joue sur chacun de ceux qui l'ont prise. ADE3 09 l.139 */
  flowUnanime?: true;
  /** Ce que la source impose au Test de Corruption de l'étape, et à sa suite. LDB 19 l.29-70 */
  corruption?: CorruptionDue;
  /** Le gain que pare une étape `paradeDeLaCorruption`. HEPG 48 l.33 */
  gainPare?: GainPare;
  /** Chaque votant d'une série `volontaireDeFlux` décide pour lui seul et porte l'option qu'il a prise. HEPG 49 l.45 */
  flowDeChacun?: true;
  /** L'Effet dont l'étape `etapeDuTirage` tire une étape, celle que nomme `opsDeCle` (`engendrer.ts`). MyEdO/game#7489 */
  engendrer?: Extract<Effect, { type: 'engendrer' }>;
  /** L'acte d'intrigue que l'étape joue (`intrigueFlow.ts`). MyEdO/game#7489 */
  intrigue?: import('../intrigueFlow').ActeEnJeu;
  /** Trait psy qu'acquiert le porteur d'une étape `cibleAcquise` (ADE II 31 l.5, ADE II 32 l.5), envers la Cible choisie
   *  (`noyau/cibleAcquise.ts`). */
  psychAcquis?: TypeAcquis;
  /** Les Cibles de l'Animosité qu'un Calme raté fait acquérir (étape `calmeDAnimosite`). ADE II 32 l.5 */
  ciblesAcquises?: CiblesAcquises;
  /** Le total jusqu'où le dé d'une étape `agonie` tue. LDB 16 l.105 ; CRB 042 l.55 */
  seuilDAgonie?: number;
  /** Le Test social qu'attend le dé `cle` d'une étape `deDuTestSocial`, ses testeurs et ses dés déjà tombés
   *  (`effets/branches.ouvrirLeTestDuFlow`). LDB 08 l.38-46 ; MSRC 52 l.19-29 */
  testSocial?: import('../effets/testDuFlux').TestSocialEnAttente;
  /** Semaine du train de vie (`SemaineJugee.semaine`) qu'une étape `reglementDuTrainDeVie` offre de régler
   *  (`noyau/trainDeVie.ts`). LDB 08 l.97-99 */
  semaineARegler?: number;
  /** Feuille d'ops SUSPENDUE d'une étape `personneChoisie` (VDM 63 l.78) : jouée, Traits psy `envers` la
   *  personne désignée (`noyau/personneChoisie.fluxDEnvers`), quand le décideur a choisi. */
  feuilleEnvers?: Flow;
  /** La répartition que désigne l'étape `cibleRepartie` : son nœud, la désignation en cours et ce qui reste désignable
   *  (`combat/triggeredTest.jouerLaRepartition`). VDM 39 l.186 */
  repartition?: RepartitionEnCours;
  /** Ids des personnes indexés par rang d'option et scène d'origine du choix (VDM 63 l.78, #4017). */
  personnesEnOption?: IdentitesDuChoix;
  /** Le nœud dont une étape `quantiteDeclenchee` pose le nombre. #7491 */
  quantite?: Extract<Flow, { kind: 'quantite' }>;
  /** CIBLE de la branche d'un `choixDeclenche`, ou des ops d'un `operationsDe`, quand elle DIFFÈRE du porteur de
   *  l'étape (`on:'victime'` : le décideur est le porteur/attaquant `caster`, mais la branche `yes` vise la VICTIME —
   *  Déstabilisante : Test opposé contre la cible touchée ; un dé posé par l'auteur, `DemandeDe.posee`). Id
   *  sérialisable, restauré en `ctx.target` par l'applier. Absent ⇒ la cible = le porteur (Frappe réactive : Test sur
   *  soi, le tiers voyage dans `freeAttack`). */
  choiceTargetId?: string;
  /** Le dé que vaut l'étape, sans jet (`FlowTest.deImpose`). SWC 05 l.125 */
  deImpose?: 100;
  /** CONTINUATION reprise APRÈS la branche d'un `testDeclenche`/`choixDeclenche` enfoui dans un Flow (le
   *  reste du `seq` qui suivait le nœud). Pur-donnée (voyage en coop) ; rejouée par l'applier via
   *  `runCombatFlow`. Absent (= EMPTY_FLOW) pour un nœud top-level (Mâchoires) → aucune suite. */
  after?: Flow;
  /** Jet ATTAQUANT FIGÉ d'un `testDeclenche` OPPOSÉ — présent ⇒ l'issue du défenseur vient de
   *  `resolveOpposed(jetDéfenseur, aT)` au lieu de `roll ≤ target` (Assommante). Absent ⇒ Test simple. */
  opposed?: OpposedFreeze;
  /** Le coup auquel l'étape oppose la défense de son porteur (applier `jetDeDefense`). LDB 13 l.123 */
  defense?: DefenseDue;
  /** L'attaque que joue l'étape `jetDAttaque` ; absente, l'étape offre la frappe suivante d'un enchaînement
   *  (`etapeDAttaque.ts`). LDB 13 l.118 */
  coup?: AttaqueDue;
  /** L'incantation que joue l'étape `incantation` (`etapeDIncantation.ts`). LDB 46 l.20 */
  incantation?: IncantationDue;
  /** Le jet déjà tranché qui impose ce Test à son jeteur, lu en face du sien : le coup reçu dans le dos d'une Fuite. LDB 15 l.63-66 */
  jetSubi?: JetSubi;
  /** Le jet de l'étape est celui d'un coup, que l'entrée de ce coup dit au journal : l'étape ne le trace pas. #1291 */
  jetAuCoup?: true;
  /** Ce qui a fait la cible du coup `coupDansLeDos`, tel que son jet l'a compté. LDB 15 l.63 ; LDB 12 l.40 */
  compoDuCoup?: AttackComposition;
  /** Contexte d'attaque gratuite (Frappe réactive : la branche success porte `grantFreeAttack`) — la frappe
   *  vise le tiers `targetId` ; sans lui, elle entre en file à sa seule clé (`FileDeFrappes`). Reconstruit l'`exec` impur
   *  de l'applier. Absent ⇒ branche purement data. */
  freeAttack?: FreeAttackFreeze | FrappesDeManoeuvre;
  /** Ce que porte une étape `cibleChoisie`. */
  designation?: DesignationEnCours;
  /** La frappe dont l'étape `corpsAFrapper` choisit le corps. #7491 */
  frappe?: FileDeFrappes['frappes'][number];
  /** L'acte reconnu que paie le OUI d'un `choixDeclenche` (`prendreLActe`). LDB 40 l.95 */
  acteOffert?: ActeReconnu;
  /** Contexte de Piège-lame GAGNÉ (la branche success porte `breakBlade`) — désarme/brise la lame de
   *  l'attaquant ciblé. Reconstruit l'`exec` impur de l'applier. Absent ⇒ branche purement data. */
  piegeALame?: BladeTrapFreeze;
  /** Le Domaine et le risque, en %, du dé de `surmenage` (`risquerLeSurmenage`). HEPG 39 l.13 */
  domaineDuSurmenage?: string;
  chanceDeSurmenage?: number;
  /** Le jet de surmenage que le lanceur peut relancer (`surmenageARelancer`). HEPG 40 l.13 */
  jetDuSurmenage?: number;
  /** L'intimidation que le Test de l'opposant attend (applier `defenseDIntimidation`). LDB 09 l.273 ; CRB 037 l.33 */
  intimidation?: import('../combatManeuvers').IntimidationEngagee;
  /** Contexte d'une DÉFENSE de manœuvre de zone (applier `defenseDeManoeuvre`) : l'attaquant + la manœuvre +
   *  l'indice/l'Avantage. Le jet d'attaquant FIGÉ voyage à côté dans `opposed.aT`. */
  defenseDeManoeuvre?: ManeuverDefenseFreeze;
  /** Ce que prend chaque rangée qui n'esquive pas un jet (applier `esquiveDuJet`) ; le jet d'attaque voyage dans `opposed.aT`. */
  esquiveDuJet?: ToucheDuJet;
  /** L'éperonnage que joue ce Test de Conduite. */
  eperonnage?: EperonnageEnRoute;
  /** RÉFÉRENT des Formules de la branche (« votre Force Mentale » — Forêt d'épines LDB 48 l.745) quand
   *  il DIFFÈRE du combattant qui jette (`hero`) — le LANCEUR d'un effet posé par un tiers (zone de
   *  Sort, Trait déclenché d'un attaquant). Id sérialisable : la bande (`testDeclencheEnBande`) le résout
   *  (`actorIn`, combat OU groupe) → `applyTriggeredTestBranch` ; l'étape mono le porte dans `opsDeCtx`
   *  seulement. Lu par `referentDeLEtape`. Absent ⇒ référent = `hero` lui-même (Mâchoires/Contrôle de
   *  la Frénésie : effet auto-porté). */
  casterId?: string;
  /** COQUE dont le Critique a ouvert cette bande (coup à l'ÉQUIPAGE, `MDG 70`) : les ops de la branche
   *  la lisent (`OpsCtx.hull` — la Taille du bateau donne la hauteur de chute, `MDG 70 l.33`). Id
   *  sérialisable, jumeau de `casterId`, résolu par l'applier (`coqueParId` : file de combat OU véhicule
   *  du trajet). Absent ⇒ la bande n'est pas née d'une coque, et une op qui l'exige le NOMME. */
  hullId?: string;
  /** L'entité qui applique le lot d'ops de la bande (`OpsCtx.source`) : l'applier la rend à chaque rangée, dont les
   *  lignes nomment le geste. */
  source?: EffectSource;
  /** « Sans Peur (Ennemi) » (LDB 10 l.1047) sur CETTE rangée : son Test est allégé (Accessible +20) et
   *  une réussite ignore la Peur d'emblée. Divergence PAR HÉROS d'une bande, jamais de l'étape. */
  sansPeur?: boolean;
  /** RANGÉE RÉSOLUE D'OFFICE (#1281) : aucune fenêtre ne s'ouvrira sur elle. POSÉE par le seul pilote
   *  qui roule sans surface — `cascade.runCascadeImmediate` (moitié auto d'une bande scindée par
   *  pilote, cadence rapide, reprise commandée). Le socle (`cascade.commitStep`) en émet la ligne de
   *  trace — porteur, libellé, dé/cible, issue — le journal étant SA SEULE surface. Étampe de RANGÉE
   *  (`BatchParticipant.meta`), jamais d'étape. */
  autoResolved?: boolean;
  /** Les héros et bêtes que l'étape nomme : son sujet (`heroId`), qui a jeté (`porteur`), l'autre partie du geste (`adversaire`, `cibleId`). */
  heroId?: string;
  porteur?: string;
  adversaire?: string;
  cibleId?: string;
  /** La cible du geste, par son id, ou la valeur que vise le lancer d'un jeu de taverne. */
  cible?: string | number;
  /** Ceux qu'Intimider vise encore. */
  cibles?: string[];
  /** La compagnie dont l'étape joue le trajet ou l'affaire ; absente, le groupe. */
  compagnie?: IdDeCompagnie;
  /** Le jour calendaire (`dayIndex`) où le Test de l'étape est dû. */
  day?: number;
  /** La clé du dé que tire l'étape, et la grappe des dés dont il est (`desDeLaGrappe`). */
  opsDeCle?: string;
  opsDeGroupe?: string;
  /** Les ops que l'étape joue une fois son dé tombé ou son choix fait. */
  operationsDe?: GameOp[];
  /** Le contexte de l'op du monde dont l'étape tire le dé (`ContexteDuMonde`) : héros visés, libellé, porteur, rangée source. CRB 046 l.9 */
  mondeHeros?: string[];
  mondeLabel?: string;
  mondePorteur?: string;
  mondeSource?: string;
  /** L'issue du Test se tait au journal. */
  issueTue?: boolean;
  /** L'étape se joue hors des ordres de la traversée. */
  horsOrdres?: boolean;
  /** Ce que les circonstances ajoutent au DR du Test. */
  modificateurDR?: number;
  /** L'intention du clic que l'étape a fait attendre, et la case qu'il visait. LDB 21 l.27 */
  intentionId?: string;
  x?: number;
  y?: number;
  z?: number;
  /** La source de Peur que l'étape fait approcher. LDB 21 l.27 */
  sourcePsy?: string;
  /** Les cases (`tileKey`) de la Course. LDB 15 l.41 */
  chemin?: string[];
  /** L'arme (`Weapon.uid`) ou la pièce que sert l'étape. */
  arme?: string;
  /** L'objet (`ItemInstance.uid`) dont traite l'étape. */
  itemUid?: string;
  /** L'objet que la Maladresse a touché. */
  objetMaladroit?: string;
  /** La Localisation de la pièce d'armure usée. */
  localisation?: HitLocation;
  /** La manœuvre de l'attaquant (`attaqueDeCle`), et l'Avantage qu'il y engage. */
  attaque?: string;
  avantage?: number;
  /** Le membre qui saisit, par sa clé, ou le rang du membre qu'affronte un départage d'Initiative (`Departage`). */
  membre?: string | number;
  /** Le jet qui a gagné l'Empoignade. */
  jetDeForce?: number;
  /** L'État dont l'étape joue la récupération. */
  etat?: string;
  /** Celui dont le porteur esquive le coup. */
  esquiveContreId?: string;
  /** La cible est surprise dans la voie choisie, ou l'étape naît des ténèbres. */
  surprend?: boolean;
  tenebres?: boolean;
  /** La hauteur de la chute, en mètres. */
  chuteMetres?: number;
  /** Le départage d'Initiative (`Departage`) : membres placés, entrants, groupes suivants, renforts, groupes à égalité, vainqueur du duel. M2 de #6968 */
  places?: string[];
  attente?: string[];
  suivants?: string[];
  renforts?: string[];
  groupes?: readonly (readonly string[])[];
  vainqueur?: string;
  /** Le rang de l'étape dans sa suite. */
  rang?: number;
  /** Le Sort (id) que joue l'étape ; `sourceSpellId`, celui qu'elle prolonge. */
  sort?: string;
  sourceSpellId?: string;
  /** Le Domaine et le Vent où l'étape focalise. HEPG 35 l.29 ; EDOC 104 l.25 */
  domaine?: string;
  canal?: string;
  /** La Focalisation emploie un composant. */
  composant?: boolean;
  /** Le Sort que l'étape dissipe : qui le dissipe, qui l'a lancé, son libellé, son NI. */
  lanceur?: string;
  lanceurDuSort?: string;
  libelle?: string;
  ni?: number;
  /** Le navire dont l'étape joue la chanson ou le naufrage, et cette chanson. */
  navire?: string;
  chanson?: string;
  /** La manœuvre du navire `hullId` : la distance déclarée, et les crans de virage pris. */
  distance?: number;
  turnSteps?: number;
  /** Les manches qui restent à l'équipage, et l'urgence qui les ouvre. */
  rounds?: number;
  urgence?: boolean;
  /** L'altitude, en pieds, que vise le pilote. */
  altitude?: number;
  /** Ce qui fait atterrir l'aéronef. */
  motifDAtterrissage?: 'arrivee' | 'enRoute' | 'dansLaTempete';
  /** La maladie que l'étape met en jeu ou suit. */
  disease?: string;
  diseaseId?: string;
  diseaseName?: string;
  /** Ce qui fait contracter la maladie, et si elle se déclare aussitôt. */
  entry?: ContractionEntry;
  instant?: boolean;
  /** Les crans de Difficulté qu'ajoute la contagion, et la maladie contractée plutôt que retardée par le Destin. */
  crans?: number;
  contraction?: boolean;
  /** Le symptôme dont l'étape joue le Test, et le Bonus d'Endurance de la perte localisée. */
  symptom?: string;
  be?: number;
  /** La vague de contagion, les porteurs qui restent à exposer, leur jour, et l'exposé retenu. */
  vagueContagion?: number;
  contagionRestante?: number;
  jour?: number;
  retenue?: true;
  /** Le jour où cesse le Test de l'infection. */
  dernierJour?: number;
  /** La protection du soignant : les maladies du patient `patientId`, et ceux qui étaient là. LDB 09 l.265 ; CRB 039 l.201 */
  maladies?: string[];
  presents?: string[];
  patientId?: string;
  /** La fracture qui se consolide : sa gravité, sa Localisation, sa règle du CRB. */
  severity?: string;
  location?: string;
  crb?: boolean;
  /** Les bêtes privées de soins. AA 66 l.7, l.9 */
  betes?: string[];
  /** La soupe servie à bord allège le Test du scorbut. */
  soup?: boolean;
  /** Le degré de l'exposition à la Corruption. */
  niveau?: ExposureLevel;
  /** La bande d'Exposition en vagues (`exposureWaveBand`) : son id, son volet (ou ce que fait une infection de plaie), la vague jouée, leur nombre, la Difficulté, l'abri, le repos. LDB 18 l.326, l.330 */
  id?: string;
  kind?: import('../../engine/exposure').ExposureKind | 'plaie' | 'aggravation';
  wave?: number;
  waves?: number;
  difficulte?: Difficulty;
  abri?: boolean;
  auRepos?: boolean;
  /** La bande d'Exposition dont l'étape ouvre la vague suivante. */
  nextWaveOf?: string;
  /** Le tirage de la maladie tenue de l'eau : son id, son modificateur ; l'exposition au fleuve : son mode, sa source. MSRC 54 l.41-55 */
  exposition?: string;
  mod?: number;
  exposureMode?: import('../effets/contratDesEffets').WaterExposureMode;
  exposureSource?: string;
  /** La chaîne du camp (`ChaineDuCamp`) : ses milieux, sa nuit d'Exposition, ses campeurs, les pourvus, ceux qui ont tenté. LDB 09 l.552 */
  milieux?: string[];
  expose?: true;
  campeurs?: string[];
  pourvus?: string[];
  testes?: string[];
  /** L'Activité (id) que joue l'étape. */
  activite?: string;
  activityId?: string;
  /** La Compétence libre de l'Activité, et le gibier qu'elle vise. DSLF 121 l.17 */
  freeSkillId?: string;
  freeSkillSpec?: string;
  gibier?: string;
  /** L'Activité supplémentaire offerte : ses héros, le rang de celui qui choisit, les choix faits. */
  herosDuSupplement?: string[];
  indexDuSupplement?: number;
  choixDuSupplement?: string[];
  /** Le camp qui répartit ses DR : son rang, ce qu'il lui en reste, les soignés. */
  indexCamp?: number;
  drDuCamp?: number;
  soignesAuCamp?: string[];
  /** L'Étape du trajet, par son rang, ou l'étape de cascade dont la manche se relance. */
  etape?: number | string;
  /** Les km parcourus au soir, et le nombre d'Étapes du trajet. */
  kmFin?: number;
  etapes?: number;
  /** Combien de résultats l'Étape portait à l'ouverture, ou le lieu d'où part le billet. */
  depuis?: number | string;
  /** Le temps du trajet qui reste à jouer : son moyen, ses minutes, sa phase (`phaseDeTrajet`). */
  trajet?: 'terrestre' | 'fleuve' | 'air' | 'naufrage' | 'plongee';
  minutes?: number;
  phaseDuTrajet?: 'rounds' | 'horloge' | 'jour' | 'reprise';
  /** L'allure forcée : km à faire, km galopés, km et heures du jour. EDOC 044 l.48, l.72 */
  kmLeft?: number;
  galloped?: number;
  km?: number;
  hours?: number;
  /** La rangée des Problèmes de véhicule subie faute de le maîtriser. EDOC 044 l.103 */
  nonMaitrise?: string;
  /** Les bêtes que leurs cavaliers forcent à l'allure. */
  betesObligees?: string[];
  /** Le véhicule (uid) que répare ou qu'équipe l'étape, et l'amélioration posée. */
  vesselUid?: string;
  vehicule?: string;
  amelioration?: string;
  /** La réparation permanente : l'escale, l'artisan et sa spécialité, la valeur de son constructeur, le plafond et le tarif du devis. */
  escale?: string;
  artisanId?: string;
  specialiteReparation?: string;
  constructeur?: number;
  plafondReparation?: number;
  tarifReparation?: number;
  /** La réparation d'objet ajuste aussi la pièce. */
  ajuster?: boolean;
  /** La rencontre : l'enjeu et la rangée qui la font survenir, les tables, l'id du tirage, son dé inversé, les rangées déjà tirées et leurs jets. LSS 35 l.35 ; Lustria 83 l.80 */
  enjeu?: string;
  survenue?: string;
  table?: string;
  tablesDuJour?: string[];
  tablesDuTerrain?: string[];
  tirageDeRencontre?: string;
  deInverse?: boolean;
  rangees?: string[];
  jets?: { naturel: number; effectif: number }[];
  /** La rangée (id) que joue l'étape, ou l'Obstacle qu'elle pose. */
  rangee?: string;
  /** La poursuite à étapes : le coureur, son Obstacle, la rangée subie, les coureurs du siège, ceux qui ont fait leur geste. AA 83 l.62-69 */
  coureur?: string;
  obstacle?: number;
  subie?: string;
  siens?: string[];
  faits?: string[];
  /** La manche de la poursuite ou du jeu de taverne. */
  round?: number;
  /** Le péril de la route, par son rang, et l'interruption qu'il porte. */
  perilIndex?: number;
  interruptId?: import('../tablesPosees').InterruptionDePeril;
  /** Le péril du fleuve (id), et sa chance en %. */
  perilId?: string;
  chancePct?: number;
  /** Le barrage du fleuve : son id, son Endurance, ses Blessures. */
  idDuBarrage?: string;
  endurance?: number;
  blessures?: number;
  /** Ce qui vient de se jouer avant la journée du fleuve. MSRC 30 l.11 */
  apres?: 'secours' | 'reparation';
  /** Le redressement du bateau : le Round joué, et combien de Rounds. MSRC 28 l.24 */
  rightRound?: number;
  rightRounds?: number;
  /** L'écluse : le DR du choc, les travaux faits du dehors, leur Test réussi, les Blessures rendues à la porte. */
  dr?: number;
  dehors?: boolean;
  reussi?: boolean;
  rendues?: number;
  /** Ceux que le naufrage laisse inconscients. */
  inconscients?: string[];
  /** Les dégâts de l'allure forcée du navire. */
  overspeedDamage?: number;
  /** Le DR de l'équipage à la manche de Poursuite, ou celui du palier rapide. */
  drDeLEquipage?: number;
  crewDR?: number;
  /** Le modificateur (id) de la zone maritime que joue l'étape. */
  modificateurDeZone?: string;
  /** L'événement de port tiré, et le navire en relâche. */
  evenementId?: string;
  relache?: boolean;
  /** Le tirage que l'Humeur de Manann décale, et les héros à qui un Miracle a été offert. MDG 50 l.55 ; MDG 78 l.28 */
  tirage?: 'mer-evenement-de-bord' | 'mer-evenement-de-port' | 'mer-voyage-rapide';
  sollicites?: string[];
  /** La journée de mer reprend derrière l'étape : sa Progression, ou ce qui la suit. */
  construireLaProgression?: boolean;
  suiteDuJour?: boolean;
  /** L'entretien du navire : ce qui en est tenté ou fait, ses Critiques, celui que vise l'étape, ses pièces. */
  usureTentee?: boolean;
  blessuresTraitees?: boolean;
  critiques?: string[];
  critiquesTentes?: string[];
  cibleCritique?: string;
  indexCritique?: number;
  piecesCritique?: number;
  /** L'or de la cachette. */
  stashGold?: number;
  /** Le jeu de taverne : son id, l'adversaire et la mise de la partie, le siège du lanceur, le jet du pot, la rangée visée, le camp servi, le lanceur et son camp. NADJ 64 l.7 */
  gameId?: string;
  opponentName?: string;
  stakeBrass?: number;
  seat?: number;
  potRoll?: number;
  row?: number;
  side?: string;
  who?: string;
  camp?: import('../../engine/tavernGame').CampDeTaverne;
  /** L'échoppe ou le marchand (id de l'entité), la bête et l'objet qu'on y juge, et le geste. */
  entityId?: string;
  bete?: string;
  aEvaluer?: string;
  mode?: import('../merchantFlow').ModeDeMarche | 'troc' | 'detection' | 'evaluation';
  /** La recherche d'un article : son id, sa Disponibilité, le seuil relancé, la minute du tirage, la période du réassort. */
  articleId?: string;
  availability?: TestedAvailability;
  seuilDeRelance?: number;
  rolledAt?: number;
  restockPeriod?: number;
  /** Le négoce de cargaison : la cargaison ou l'offre achetée, qui la porte, l'Encombrement voulu, son prix. */
  cargoId?: string;
  offreId?: string;
  porteurId?: string;
  want?: number;
  basePrice?: number;
  /** La vente de cargaison : le lot, l'Encombrement vendu, l'offre en %, la moitié permise, le rang de l'essai. */
  lotId?: string;
  sellEnc?: number;
  offerPct?: number;
  retryHalf?: boolean;
  attempt?: number;
  /** Le marchandage : qui négocie, le DR du vendeur, le jet de l'acheteur, l'issue figée en %, l'absence de Marchandeur. */
  merchantNegotiator?: boolean;
  drDuVendeur?: number;
  acheteur?: OpposedFreeze;
  pct?: number;
  sansMarchandeur?: boolean;
  /** La route dont l'étape négocie le billet. */
  routeId?: string;
  /** L'offre d'un établissement que l'étape conclut. */
  etablissement?: string;
  offre?: string;
  /** La banque : le montant placé, le dépôt, et ce que son dé décide. */
  montant?: number;
  depotId?: string;
  pour?: 'retrait' | 'faillite';
  /** La Source d'où viennent les Revenus. */
  sourceDeRevenu?: string;
  /** Le choix de l'Entreprise (`appliquerLeChoixDeLEntreprise`). ADE3 09 l.107, l.123, l.127, l.131 ; ADE3 16 l.31 ; ADE3 17 l.37 ; ADE3 18 l.19 ; ADE3 13 l.31 */
  standing?: number;
  jusqua?: Extract<GameOp, { op: 'statutDeSource' }>['jusqua'];
  inventee?: boolean;
  niveauSuivant?: boolean;
  acquis?: boolean;
  effet?: Extract<GameOp, { op: 'competenceAuChoix' }>['effet'];
  miracle?: boolean;
  faveur?: boolean;
  /** L'aménagement (sa marque) dont l'étape est le choix. ADE3 06 l.42 */
  marque?: string;
  /** La persuasion d'un conseil : la délibération, l'issue défendue, la façon de peser, la voix visée, son revenu à dire. */
  deliberation?: string;
  decision?: string;
  facon?: import('../siegerEnVille').FaconDePeser | 'discours';
  voix?: string;
  prixDit?: boolean;
  /** Le héros tenu à la geôle. */
  detenu?: boolean;
  /** Le site que l'étape fait découvrir est sur une piste. Lustria 84 l.44 */
  surPiste?: boolean;
  /** La porte ou le contenant (sa clé) que l'étape ouvre, et le moyen joué. LDB 09 l.168-176 */
  cle?: string;
  moyen?: import('../monde/moyensDOuverture').MoyenDOuverture;
  /** Le prisme de Pouvoir : le Vent réfracté, celui qu'il devient, l'échange des deux. VDM 21 l.160, l.164 */
  de?: string;
  vers?: string;
  echange?: boolean;
  /** L'écriture d'un parchemin : le support, le Sort, l'objet écrit. VDM 74 l.26 */
  uid?: string;
  spellId?: string;
  ecrit?: string;
  /** L'objet et la rune dont l'étape tire le défaut. */
  objet?: string;
  rune?: string;
  /** Le Talent prêté, et ce qu'il en reste. */
  talent?: string;
  reste?: number;
}

/**
 * COMMENT le dé d'une étape se LIT (#1426). Absente = `'test'` : la lecture WFRP complète (LDB 12 l.28).
 *
 * `'seuil'` = POURCENTAGE PUR (`dé ≤ nombre visé`, MSRC 40 l.142, MDG 81 l.55) : aucune bande, aucun
 * DR, aucun écrêtage, aucune Difficulté — et un VERDICT exigé ici (#2389), que la rangée rend tel quel.
 */
export type LectureDuDe =
  | { evaluation?: 'test'; verdict?: undefined }
  | { evaluation: 'seuil'; verdict: SeuilVerdict; difficulty?: undefined };

/**
 * Une ÉTAPE influençable d'une CASCADE séquentielle (bilan de nuit, journée de voyage…). Le `kind`
 * détermine la CONSÉQUENCE (appliée à la validation par `applierDe(kind)`, cf. noyau/cascade.ts) ;
 * le jet lui-même est kind-agnostique (Test de `base`+difficulté sur `target`). `meta` porte les
 * paramètres sérialisables de la conséquence (ex. `days`, `count`) — PAS de closure (coop : le pending
 * est snapshoté/transmis). Une étape SANS `target` est un simple passage (rare).
 *
 * Étend `RollParticipant` : une étape MONO est le jet d'un porteur, avec les mêmes drapeaux d'influence
 * qu'une rangée, SAUF `interactive` (#1262 V2 L4) : un slot d'étape est passif quand son jet est POSÉ et que
 * son porteur n'est pas SURFACÉ (`rollSeam.surfaceOf`), définition DÉRIVÉE que nul producteur ne déclare. La
 * surface d'une étape se décide par sa POSSESSION (`modalArbiter`) et son INTERACTION (`stepInteraction`).
 * Les RANGÉES gardent le leur (`BatchParticipant`, homonyme mais autre champ : il dit qui JOUE, et
 * c'est `surfaceRow` qui le pose).
 */
interface CascadeStepCore extends Omit<RollParticipant, 'interactive'> {
  /** Sous-titre de l'étape — CHAMP PILOTE du murage du texte joueur (#1318 V8a₀). RESSERRÉ ici et non
   *  sur `RollParticipant` : la marque entre par l'ÉTAPE de cascade, pas par toutes les rangées de tous
   *  les flux multi d'un coup.
   *
   *  LE MURAGE EST AUX PORTES : la voie canonique passe par les 6 constructeurs du seam (`rollSeam` :
   *  `monoStep`/`tableStep`/`choiceStep`/`quantityStep`/`displayStep`/`bandStep`), dont le
   *  `label` des SPECS est marqué lui aussi : la marque est exigée EN AMONT, au paramètre, et le cast
   *  interne `as BuiltCascadeStep` ne blanchit aucun libellé. Restent murés par le lint les deux voies de
   *  CONTENEUR (`Object.assign` sur une étape, `x as CascadeStep`).
   *
   *  `PlayerText` ne sort que de ses minteurs (leur liste : en-tête de `i18n/playerText.ts`) — un
   *  littéral ne s'y pose pas ; le cliquet `player-text-ratchet.test.ts` reste en tripwire. */
  label?: PlayerText;
  /** Genre de l'étape : clé de la table `appliers` (`GenreDEtape`), ou genre que l'hôte ou le jet traite
   *  (`GenreHote`). */
  kind: GenreDeCascade;
  /** Héros qui lance (résolu via `actorIn`). Absent → étape de groupe (rare). */
  actorId?: string;
  icon?: IconId;
  /** Étape de GROUPE (action collective : enfoncer une porte à plusieurs) — l'arbitre coop lui donne
   *  l'owner '*' (chacun pilote ses héros) au lieu de `actorId`. Absent sur les autres `kind` → repli sur `actorId` (identique à aujourd'hui). */
  groupOwner?: boolean;
  /** Le combattant dont le siège joue l'étape, quand personne ne tient ses porteurs : le patient d'un PNJ soigneur, le barreur
   *  d'un équipage de PNJ. */
  decideur?: string;
  /** L'étape garde sa fenêtre en cadence rapide, ses réglages au joueur : le soin de l'infirmerie. */
  aLaMain?: true;
  /** La scène où la conséquence de l'étape se joue (`worldStep`) : la séquence parquée derrière elle ne reprend pas hors
   *  de cette scène, ses étapes restantes tombent (`resumeSuspendedCascade`). #4115 */
  sceneDeLEtape?: Scene['id'];
  /** Étape tenue par le siège MONDE (#275 Décision 3 — désertion, Moral, périls sans acteur unique, Test
   *  d'un navire ; posée par `worldStep`, `monoStep` porteur `monde`, `displayStep`, `tableStep`) : aucun `actorId`, l'arbitre route l'owner au siège du monde
   *  (`sieges.seatOwns` via le sentinel `WORLD_STEP_OWNER`). */
  worldOwner?: boolean;
  /** Le nom de ce qui jette au siège MONDE sans fiche : un navire (MDG 54 l.59), une armée (ADE II 29 l.11), un artisan. */
  porteurDuMonde?: string;
  /** Étape de COUTURE (`rollSeam.coutureStep`) : aucun appel de la partie ne rend la main dessus
   *  (`cascade.franchirLesEtapesSansSiege`). MyEdO/game#7557 */
  couture?: true;
  /** Les membres qui peuvent jeter le Test de groupe de l'étape, quand plus d'un peut y participer, le porteur `actorId`
   *  étant l'un d'eux : les joueurs retiennent les participants par le réglage `participants`. Absent d'un Test à
   *  `voies`, dont les candidats sont ceux de sa voie retenue (`candidatsDeLEtape`). #6561 */
  candidats?: CandidatDuTest[];
  /** La voie retenue du Test de groupe à `voies` de l'étape : les joueurs la règlent (réglage `voie`). LDB 12 l.195 ;
   *  EDOC 050 l.9 */
  voie?: IdDeVoie;
  /** Chaque voie du Test de groupe de l'étape qu'au moins un membre peut tenter, quand plus d'une le peut : ses candidats
   *  sur cette seule voie et l'équipe que la porte y propose (`candidatsDuTest`). LDB 12 l.195 ; EDOC 050 l.9 */
  voies?: Record<IdDeVoie, { candidats: CandidatDuTest[]; equipe: string[] }>;
  /** Le Soutien que reçoit le porteur d'un Test de groupe, ses aidants nommés : les participants retenus le remplacent avec la ligne.
   *  LDB 12 l.187-200 ; #6561 */
  support?: SupportDetail;
  /** Libellé du Test affiché (« Résistance », « Calme », « Survie en extérieur »…) — la COMPÉTENCE
   *  lancée, pas la situation. LIÉ À `target` par le TYPE (cf. `CascadeStep` en fin d'interface) : une
   *  étape qui lance en porte un, une étape sans jet n'en porte pas. */
  rollLabel?: string;
  /** CONTEXTE du Test de l'étape (LDB 12 l.42), déclaré par son producteur (Psychologie, péril des eaux)
   *  — lu par l'inversion, qui n'offre une source qu'au Test que son passage vise. */
  contexte?: ContexteDeTest;
  /** Le Trait Psychologique que le Test de l'étape résiste (`rollStep`). CRB 028 l.220 */
  psych?: string;
  /** Le Statut de qui jette le Test adverse, et la Compétence de ce Test (`JetDeTest`). DSLF 024 l.27 */
  vsStatus?: Status;
  competenceAdverse?: string;
  /** L'autre partie du Test (`JetDeTest.autrePartie`). LDB 43 l.200 */
  autrePartie?: string;
  /** Les Groupes de l'interlocuteur, et l'État que la réussite retire (`JetDeTest`). DPG 34 l.249 ; LDB 48 l.351 */
  vsGroups?: readonly string[];
  etat?: string;
  /** Le sens que le Test sollicite, et les Groupes de la source du Trait Psychologique qu'il résiste (`JetDeTest`). LDB 10 l.1045, l.1073 */
  sense?: PairedSense;
  psychGroups?: readonly string[];
  /** Le Test de l'étape défend son porteur (`JetDeTest.enDefense`). CRB 036 l.175 */
  enDefense?: true;
  /** Le DR exigé du Test de l'étape (`FlowTest.requireSL`), lu par la suite (`auDRRequis`) ; le verdict du d100 reste
   *  l'issue du jet. LDB 12 l.92-94 ; ZI 13 l.51 */
  requireSL?: number;
  /** L'outil du jeteur (uid), qu'une Maladresse peut casser, et les lignes de DR qu'il ajoute au Test raté au DR exigé
   *  (`drDuJetDeCascade`). LDB 60 l.22, l.50, l.58 */
  itemUid?: string;
  drSiRate?: LigneDeDR[];
  /** ENJEU de l'étape (#331/#1117) : ce que le jet met en jeu — une RÉFÉRENCE de donnée (`StakeRef` :
   *  clé de dataset + valeurs calculées), JAMAIS un texte. Le résolveur UNIQUE (`resolveStake`) rend
   *  le texte ET la fiche de règle au moment de l'affichage : un producteur ne peut ni écrire l'enjeu
   *  ni nommer sa règle (arbitrage Z5 appliqué à sa propre zone). */
  stake?: StakeRef;
  /** Fiche de RÈGLE d'une étape SANS enjeu (choix de voie : la règle encadre le choix, aucun jet n'est
   *  encore mis en jeu). Une étape POURVUE d'un `stake` dérive sa règle du dataset — jamais ici. */
  stakeRule?: { category: string; id: string };
  /** Niveau de Compétence NU du Test (`skillBaseValue`, `LDB 09 l.17`) — affichage ET grandeur du
   *  départage à DR égal (`LDB 12 l.160`, `engine/tests.openValues`). CONTRAT UNIQUE : tout producteur
   *  d'étape (porte du seam `rollSeam.buildMonoStep` comme flux qui bâtit ses étapes à la main) y pose
   *  la NUE par l'accesseur, jamais une valeur fondue ni une soustraction ; les modificateurs — États,
   *  Encombrement, passifs, SOUTIEN (`soutienMod`) — vivent en lignes NOMMÉES de `mods`, et la
   *  Difficulté dans `difficulty`. La CIBLE (`target`), elle, dérive de la valeur fondue. */
  base?: number;
  /** La Difficulté que les circonstances composent quand elle n'est aucun cran de l'échelle, et ce qui la compose
   *  (`RollLineParts`). LDB 14 l.89-94 */
  difficultyCombined?: number;
  difficultyParts?: ModLine[];
  /** Modificateurs circonstanciels NOMMÉS de la ligne (compris dans `target`) — un malus RAW qui n'est
   *  PAS une Difficulté (dérive MSRC 28 l.22, hors de contrôle l.25, −5 cumulatif du redressement l.24)
   *  se nomme ICI : aucun +N anonyme dans la cible. La Difficulté, elle, voyage dans `difficulty`. */
  mods?: ModLine[];
  modsDR?: LigneDeDR[];
  /** Cible EFFECTIVE (difficulté déjà appliquée → Test « +0 » sur `target`). Absent → étape sans jet. */
  target?: number;
  /** ÉCRÊTAGE réellement subi par `target` aux bornes de `TestPolicy` (`engine/tests.clampTarget`) —
   *  une base SOUTENUE peut dépasser le plafond, et l'écart doit se NOMMER (« plafond 99 ») au lieu
   *  d'être avoué « autres » par le réconciliateur de `RollLine`. Mesuré à la construction. */
  clamped?: number;
  /** Le dé de l'étape, ou l'issue CONSTANTE d'une ligne que son porteur ne peut pas tenter (`EchecSansJet`,
   *  posée par `monoStep` depuis `rollStep` avec `refus`) : l'étape mono est le cas N=0 d'une bande. */
  result?: CascadeRoll | EchecSansJet | null;
  /** Refus NOMMÉ d'une ligne non tentable (LDB 09 l.30) — présent ssi `result` est `EchecSansJet`. */
  refus?: RefusNonTentable;
  /** Étape à TABLE (#942 L2) : un TIRAGE SUR TABLEAU est l'interaction `'table'` — le dé de l'étape se
   *  jette sur `table.tableId` (lecteur `tableStepDef`), `rollTableStep` pose `table.result` (dé
   *  naturel + dé effectif + id de ligne + lignes). Résolue → l'étape s'affiche comme les autres
   *  (rangée `TableRollLine` + lignes de l'entrée). Une étape peut porter `table` ET `reveal` (charge
   *  riche du Critique) : la déclaration du tirage et son rendu détaillé sont deux choses. */
  table?: CascadeTableDecl;
  /** Étape à DÉ NU (#1508) : un TIRAGE dont le TOTAL est la conséquence (hauteur d'une chute, unités
   *  d'une amputation, magnitude d'un effet, distance d'une dispersion) est l'interaction `'de'` —
   *  MÊME dé, MÊME pose, MÊME rangée qu'une table, sans lecture en table. `roulerDe` pose `de.result`
   *  (dé naturel + total). Le porteur du dé est UNIQUE sur l'étape : `de` et `table` sont deux
   *  LECTURES du même geste, jamais deux dés à jeter dans la même fenêtre. */
  de?: CascadeDeDecl;
  /** PROVENANCE du dé de cette étape : SAISI par le joueur (option de confort « Dés fixés »,
   *  `engine/fixedDie.ts`) et non tiré. Écrit par la fabrique de flux (`commit(..,{fixed:true})`) pour une
   *  étape-JET (flux `cascade`) comme pour une étape à TABLE ou à dé nu (flux `cascadeTirage`). Lu par la
   *  rangée (`RollRow.fixedMark`) et par le marquage du journal (`fixedDieMark.slotFixed`, qui parcourt
   *  les `participants` des slots ouverts). */
  fixed?: boolean;
  /** Paramètres sérialisables de la conséquence (jamais de closure — coop) ; cf. `CascadeStepMeta`
   *  (primitives + Flows `onSuccess`/`onFail` de l'étape générique `testDeclenche`). */
  meta?: CascadeStepMeta;
  /** Étape déjà validée (conséquence appliquée). */
  committed?: boolean;
  /** L'étape reste due quand on quitte le combat où elle s'est ouverte (`dropBattleSequences`). */
  survitAuCombat?: true;
  /** L'étape se joue quand rien d'autre n'attend dans sa séquence : ce qui y entre passe devant, et une troncature la garde
   *  (`cascade.enFinDeSequence`). LDB 17 l.32 : ce qu'un coup laisse se tranche avant elle. */
  attendLaFin?: true;
  /** L'étape s'annule avant son dé (`annulerLEtapeCourante`) : elle se valide sans jet, ce que son applier lit,
   *  et les étapes de `remplacement` prennent sa place. `par` : qui a déclaré la bande ; son siège seul l'annule et la règle,
   *  quels que soient ses porteurs. */
  annulable?: { remplacement?: readonly CascadeStep[]; par?: string };
  /** L'étape d'affichage attend qu'un réglage engage ce dont elle vit (`acteDeSoin.soinAEngager`) : elle ne se valide pas,
   *  elle se règle ou s'annule. */
  aEngager?: true;
  /** Les dés du monde tombés ensemble (`etalLotFlow`), chacun reposable (flux `lotDeDes`) tant que l'étape est courante. */
  lot?: LotDeDes;
  /** Conséquence appliquée à la validation (journal) — gardée pour rester lisible dans la pile.
   *  Ligne STRUCTURÉE (#349) : `RecapLine[]`. */
  outcome?: RecapLine[];
  /** Les faits appliqués dont `outcome` est la lecture (#4574), posés avec lui à la validation. */
  faits?: FaitApplique[];
  /** Charge RICHE d'une étape d'affichage (Coup Critique, entretien de Round, mutation, effet
   *  d'auteur, entrée de zone) — rendue par un panneau partagé, routé par `kind`. */
  reveal?: RevealEntry;
  /** Étape de CHOIX « déviation » (folding P3a) : porte le Critique pré-tiré + le contexte d'attaque
   *  (JSON-sérialisable) ; l'applier appelle `resolveDeviation(step.deviation, chosen)`. */
  deviation?: PendingDeviation;
  /** Étape à TABLE « sévérité du Critique » (#942 L4) : le d100 de la table de Blessures est resté à
   *  poser ; l'applier construit le Critique sur le dé posé et rejoue `applyAttackResult`. */
  critSeverity?: PendingCritSeverity;
  /** Étape de SAUVEGARDE « 1d10 ≥ Indice » (#1508) : les seuils restants + la suite du coup suspendu.
   *  L'applier lit le dé (`seuilAtteint`) puis RÉ-ENTRE dans le site d'origine — patron de
   *  `critSeverity`, dont la charge rejoue `applyAttackResult` avec le Critique construit. */
  wardSave?: PendingWardSave;
  /** Étape d'ABSORPTION : l'objet qui retranche son dé des Blessures du coup, et la suite de ce coup, que l'applier
   *  ré-entre. ADE II 21 l.479 */
  absorption?: PendingAbsorption;
  /** Étape de la GRAPPE de dés d'une CASSE D'ARME (#1508 T3b-4) — Sauvegarde Solide (étape à DÉ lu en
   *  SEUIL) ou table des Incidents par Salve (étape à TABLE) : même charge pour les deux lectures, et
   *  l'applier ré-entre dans `applyOups`/`applyBladeTrap` avec le dé tombé — patron `wardSave`. */
  casse?: PendingCasseDArme;
  /** Étapes à TABLE de la MUTATION de Corruption (#942 L5) : les d100 des tirages chaînés (nature →
   *  Tableau → sous-table) sont restés à poser ; l'applier de chaque étape lit le dé posé, INSÈRE
   *  l'étape suivante s'il en reste une, et applique la mutation au dernier niveau. */
  mutation?: PendingMutationStep;
  /** Étape à TABLE de l'INCANTATION IMPARFAITE / Colère des dieux (#942 L6) : le d100 de la table est
   *  resté à poser ; l'applier lit le dé posé, INSÈRE l'étape de la relance prescrite s'il y en a une
   *  (LDB 46 l.56-57), et applique le contrecoup sur une ligne terminale. */
  incantationImparfaite?: PendingMiscastStep;
  /** Étape de CHOIX « piège-lame » (folding P3b) : contexte du Test opposé ; l'applier appelle
   *  `resolveBladeTrap(step.piegeLame, chosen === 'piege')`. */
  piegeLame?: PendingBladeTrap;
  /** Étape de CHOIX « deux jets, en garder un » (`rollSeam.gardeDeDeuxJets`) : l'étape doublée et ses deux jets
   *  tirés au montage ; l'applier insère l'étape doublée au jet gardé (`chosen`). MSRC 61 l.181 */
  deuxJets?: PendingDeuxJets;
  /** Étape de REPRISE « fuite » (LDB 15 l.68) : le coup dans le dos a SUSPENDU son application (choix
   *  de Déviation Critique du fuyard) ; une fois le Critique tranché, l'applier `mouvementDeFuite` complète la
   *  fuite (États Brisés + libération des Engagements + budget de Course) — jamais avant. */
  fuite?: { moverId: string; foeId: string; broken: number };
  /** DÉCLARATION d'une BANDE de Psychologie À LA RENCONTRE (LDB 21) : l'entrée de règle mise en jeu
   *  — type psy + source + cible + Indice — face à laquelle les héros appelés à l'entrée de scène sont
   *  les RANGÉES (`participants`, `aggregate:'none'`). L'applier 'psychologieDeRencontre' pose le `psychState`
   *  RANGÉE PAR RANGÉE ; Détermination (LDB 17 l.59) jouée par rangée (`BatchParticipant.immune`). */
  psychologieDeRencontre?: { kind: string; sourceId: string; sourceName: PlayerText; indice: number; cible?: CiblePsy };
  /** DÉCLARATION d'une BANDE de Psychologie EN COMBAT (LDB 21) : l'entrée de règle mise en jeu — type
   *  psy + source + cause + cible + Indice — face à laquelle les héros appelés sont les RANGÉES
   *  (`participants`, `aggregate:'none'`), et le Round que sa passe concerne (`round`, repère de
   *  `lastTestRound`). Moments : LDB 21 l.9, l.19, l.25, l.39, l.48. Le DR déjà cumulé (`extendedDrDone`)
   *  et l'allègement Sans Peur (`meta.sansPeur`) vivent PAR RANGÉE.
   *  Distinct d'`psychologieDeRencontre` (simple) car la Peur de combat est ÉTENDUE. Détermination = immunité
   *  (LDB 17 l.59), jouée par rangée (`BatchParticipant.immune`). */
  psychologieDeCombat?: { kind: string; sourceId: string; cause?: Id<'action'>; sourceName: PlayerText; indice: number; cible?: CiblePsy; round: number };
  /** Étape « choix » : options présentées au joueur (l'option retenue pilote la conséquence). Leur
   *  `label` est du TEXTE JOUEUR marqué (#1318 V8a₁), comme celui de l'étape qui les porte. `refus` =
   *  la CAUSE d'indisponibilité de CETTE option (coût d'Avantage hors de portée…), rendue au survol/
   *  focus/tap par `OptionChooser`/`GatedAction` — jamais en texte inline (arbitrage 2026-08-24). `exige` = le Test que l'option coûte. */
  options?: { key: string; label: PlayerText; detail?: string; exige?: string; refus?: RaisonDuRefus }[];
  /** Option retenue (clé) — analogue de `result` pour une étape « choix ». */
  chosen?: string;
  /** Clé consommée par `runCascadeImmediate` (résolution immédiate) SEUL — SANS elle, une cascade
   *  immédiate s'arrête PENDANTE sur ce choix (#351) ; « Tout résoudre » (`resolveRemainingCascade`)
   *  s'arrête TOUJOURS sur un choix depuis 249e931f, ignore ce champ. */
  defaultChoice?: string;
  /** Étape « quantité » (6ᵉ interaction, #1279 Sf) : SAISIE NUMÉRIQUE BORNÉE — le joueur pose un
   *  NOMBRE entre `min` et `max` (pas `step`, défaut 1). Elle existe parce qu'une décision à plage
   *  large n'est pas une décision à options : « autant de points que vous le souhaitez, entre 1 et
   *  100 » (`NADJ 62 l.7`) sort en 100 boutons, complet et illisible. GÉNÉRIQUE : la plage est
   *  DÉCLARÉE par l'étape, aucun domaine n'est nommé ici. `unit` (pluriel, affichage) nomme ce qui se
   *  compte quand ce n'est pas évident. */
  quantity?: { min: number; max: number; step?: number; unit?: string };
  /** Nombre posé — analogue de `chosen` pour une étape « quantité ». Le mint (`rollSeam.quantityStep`)
   *  le pose À LA CONSTRUCTION à sa valeur d'ouverture : un compteur n'a pas d'état « vide », et une
   *  étape prête d'emblée reste jouable en résolution immédiate sans second champ de défaut. */
  amount?: number;
  /** SECONDE LECTURE du MÊME dé (Test combiné, `LDB 12 l.202-208`) — cf. `CascadeSecondRead`. */
  second?: CascadeSecondRead;
  /** Étape À PARTICIPANTS (batch multi, seam de jet #275 Décision 4 cran 1) : UNE rangée par
   *  contributeur GÉNÉRIQUE (`BatchParticipant`, résolu via le flux `cascadeEnBande`), influençable
   *  INDÉPENDAMMENT. Prête quand tous les participants INTERACTIFS ont `result` (`stepReady`) ;
   *  `commitStep` agrège alors (`aggregate`, défaut `summed-dr` ; `'none'` = jets INDÉPENDANTS, RIEN
   *  d'agrégé, #351) dans `step.result` avant d'invoquer l'applier — l'applier lit `step.result` comme
   *  une étape mono, kind-agnostique (sauf `'none'` : chaque `participants[i].result`). `target`/`base` de
   *  l'ÉTAPE restent absents (le jet vit sur chaque participant). Les paramètres de la formule d'agrégat
   *  (`aggregateFlatDR`/`aggregateCapTo`/`aggregateOpposeSl`) sont posés en `meta` NEUTRE à la
   *  construction par le flux propriétaire (le naval y verse Moral/Manque de bras/sabotage déjà chiffrés). */
  participants?: BatchParticipant[];
  /** Agrégation de `participants` (défaut `summed-dr`, Test d'équipage MDG 72 l.9 ; `'none'` = jets
   *  indépendants, #351). */
  aggregate?: CascadeAggregate;
  /** MÉMO du PLI post-dé de CETTE étape, keyé par la valeur du dé (`cascade.tableStepResolved`) : ce que
   *  le `kind` a dérivé la PREMIÈRE fois que ce dé est tombé sur cette étape. Existe parce qu'un pli peut
   *  être IMPUR (la sévérité d'un Critique consomme du RNG) : sans mémo, re-poser le MÊME dé rendrait une
   *  AUTRE conséquence. Porté par l'ÉTAPE (jamais un cache global) — il naît et meurt avec elle, et
   *  survit au snapshot JSON (sauvegarde, coop) comme le reste de l'étape. */
  foldMemo?: Record<string, CascadeStep>;
}

export type CascadeStepBase = CascadeStepCore & LectureDuDe;

/** Étape qui LANCE un dé : `target` (cible effective) et `rollLabel` (compétence lancée) vont
 *  ENSEMBLE — la ligne de jet a besoin des deux (`RollLine`, contrat d'affichage `docs/ajouter-un-flux-de-jet.md`). */
export type CascadeRollStep = CascadeStepCore & { target: number; rollLabel: string } & (
  /** CE QUE TESTE l'étape, Compétence, Caractéristique ou Puissance d'une armée (`CeQueTeste`, #4848), et à quelle Difficulté : son jet le nomme, l'inversion
   *  (Talent, jeton) le lit, comme `BatchParticipant.teste`. Un pourcentage pur (`'seuil'`) n'est pas un Test : son
   *  libellé nomme ce qui se joue. */
  | (Extract<LectureDuDe, { evaluation?: 'test' }> & { teste: CeQueTeste; difficulty: Difficulty })
  | (Extract<LectureDuDe, { evaluation: 'seuil' }> & { teste?: undefined; label: PlayerText }));

/** Étape qui lance un dé LU EN TEST (`LectureDuDe` `'test'`, LDB 12 l.28). */
export type CascadeTestStep = Extract<CascadeRollStep, { evaluation?: 'test' }>;
