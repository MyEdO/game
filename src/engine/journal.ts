import type { CielDeMer } from './ciel';
import type { IssueDuRisque } from '../data/schemas/grammaire/integrite';
import type { MetalOuGemme } from '../data/schemas/grammaire/valeurs/armure';
import type { NomDeDonnee, PlayerText } from '../i18n/playerText';
import type { SourceDUsage } from './issueDeSeance';
import type { FauteDeDonnee } from './fauteDeDonnee';
import type { Acquis, FaitApplique, FaitDeDureeDeMaladie, ObjetTenu } from './faits';
import type { Condition, EffectTrigger } from './flowCore';
import type { CodexTarget } from './ruleRefs';
import type { TestDesigne } from './skills';
import type { SeuilDeSauvegarde } from './traits/dispatch';
import {
  palierDuJet,
  seuilDeReussite,
  type CeQueTeste,
  type VainqueurOppose,
  type VerdictDuJet,
} from './tests';
import type {
  Availability,
  CauseDuDeces,
  Characteristics,
  CharKey,
  ConditionUnlock,
  Difficulty,
  EffectSource,
  FireArc,
  HitLocation,
  SommeilDeRune,
  IssueDeDefaut,
} from './types';
import type { AttackResult, IncidentDuCoup, IssueDuCoup, IssueDuCamp, SansPrise, ToucheDuCoup } from './combat';
import type { TirageDeFiasco } from './miscast';
import type { CritChoice } from './magic';
import type { CritiqueDuCombattant } from './critical';
import type { CritiqueDuNavire } from './shipCritical';
import type { CritiqueDeStructure } from './structureCritical';
import type { FavorLevel } from './favor';
import type { ConditionDeReddition } from './siegeDUnePlace';
import type { Money, Status } from './money';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Id } from '../data/schemas/grammaire/ref';
import type { RaisonSansObjet } from './ops/sansObjet';
import type { PeriodeDeDose } from './consumables';
import type { Distance, TravelMode } from './travel';
import type { ProcedureDeVoie } from './coque';
import type { Allure } from './mountTravel';
import type { FacteurDePoursuite, IssueDePoursuite } from './pursuit';
import type { NatureDEntree } from '../data/schemas/grammaire/mecanique/declencheurs';
import type { EtatPoseAuLieu, PorteeDAssaut } from '../data/schemas/grammaire/valeurs/enums';
import type { RoleDansLaPoursuite } from '../data/schemas/grammaire/valeurs/poursuite';
import type { Sexe } from '../data/schemas/grammaire/valeurs/apparence';
import type { IssueDeLaBataille } from './massBattle';
import type { PosteDuLieu } from './effectifs';
import type { MotifDuVote } from './gouvernement';
import type { BattleOutcome, BattleOutcomeTarget, BattleTestModPool, PrerequisDeBataille } from './activities';
import type { Equipe } from './relations';
import type { CampDeTaverne, TavernGameResult, TavernRoundOutcome } from './tavernGame';
import type { WindDirection } from './navigationAuVent';
import type { RiverWindDirId } from '../data/schemas/defs/voyage/river-navigation';
import type { SignalDuPort } from '../data/schemas/defs/mer/naval-ports';
import type { SequencePotOutcome } from './sequenceVocab';
import type { ExposureLevel } from './corruption';
import type { Dir8 } from '../geometry/dir8';
import type { Echelle } from '../geometry/grid';
import type { CampDeLaRencontre } from './relations';
import type { DiceSpec } from './dice';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { RegleOptionnelleId } from './policy';
import type { HealMode } from './healing';
import type { ReserveVariee } from './talentEffects';
import type { CibleDAugmentation } from './advancement';
import type { RefDesignee, RefTypee } from '../data/schemas/grammaire/ref';
import type { PreparationId } from '../data/schemas/grammaire/valeurs/enums';
import type { Coeur } from './modeleDeProgression';
import type { Geole, Gravite } from '../data/schemas/grammaire/justice';
import type { RelationDuContact, ServiceDuContact } from '../data/schemas/grammaire/contacts';

/** Le TON d'une ligne (#349) : le trio de `NightEntry.tone` (noyau/restFlow.ts) et des tons d'un hôte (`Ton`,
 *  src/hote/elements.ts), jamais un second vocabulaire. */
export type RecapTone = 'reussite' | 'echec' | 'neutre';

/** Ce qu'une observation apprend de sa cible : d'une personne, son métier ou sa nature, sa force, sa faiblesse ; d'un lieu, un
 *  établissement, une faction présente, qui le tient. */
export type FaitDeCible = 'metier' | 'nature' | 'force' | 'faiblesse' | 'etablissement' | 'faction' | 'tenant';

/** L'habit commun à toute entrée : `deFixe`, écrite pendant qu'un jet saisi par le joueur s'applique (#939), `false` si un jet tiré la cause (#4911) ;
 *  `rattache`, l'entrée détaille celle qui la précède (#4574) ; `ailleurs`, elle dit ce qui arrive loin du groupe (MyEdO/game#7574) ;
 *  `auMJ`, seul le siège MJ la lit (MyEdO/game#7472) ; `auSiegeDe`, seul le siège du porteur `auSiegeDe` la lit (MyEdO/game#6255). */
type HabitCommun = { deFixe?: boolean; rattache?: true; ailleurs?: true; auMJ?: true; auSiegeDe?: string };

/** L'intention d'un être : son camp dans la rencontre, l'attaque que son dialogue peut déclencher, le but de sa compagnie ou rien d'arrêté. */
export type IntentionRevelee =
  | { nature: 'camp'; hostile: boolean }
  | { nature: 'attaque' | 'rien' }
  | { nature: 'but'; but: (typeof BUTS_DE_CAMPAGNE)[number]; lieu: PlayerText };

/** Ce que l'op `reveler` dit de l'état. #6255 */
export type FaitRevele =
  | { quoi: 'corruption'; nom: PlayerText; points: number; /** Il porte le Trait de créature Corruption. */ trait?: true }
  | { quoi: 'motivation'; nom: PlayerText; motivation?: string }
  | { quoi: 'destinee'; nom: PlayerText; prediction?: string }
  | { quoi: 'intention'; nom: PlayerText; intention: IntentionRevelee }
  | { quoi: 'presences'; noms: readonly PlayerText[]; metres: number }
  | { quoi: 'direction'; /** Absent : le Nord. */ nom?: PlayerText; /** Le cap sur le plan ; absent, la cible n'y est pas. */ cap?: Dir8 }
  /** La mort de `nom`, ou de chacun de ceux d'un rayon, sans leur nom. */
  | { quoi: 'mort'; nom: PlayerText; mort?: MortRevelee }
  | { quoi: 'morts'; morts: readonly MortRevelee[]; metres: number }
  /** Le temps prévu : l'Étape de rang `etape` (1 la première à venir) et son temps (`weather.json`). */
  | { quoi: 'meteo'; etape: number; temps: Id<'weatherCondition'> }
  /** La tempête du lieu : son temps à terre (`weather.json`) ou son vent en mer, la minute où elle change et comment, si un Sort la tient. HEPG 46 l.111 */
  | { quoi: 'tempete'; temps?: Id<'weatherCondition'>; vent?: Id<'forceDeVent'>; jusquA: number; evolution?: 'forcit' | 'faiblit'; magique?: true }
  | { quoi: 'ambitions'; nom: PlayerText; ambitions: readonly { sorte: string; titre: PlayerText }[] }
  | { quoi: 'sante'; nom: PlayerText; blessures: number; max: number; etats: readonly string[]; critiques: number; maladies: readonly string[] }
  | { quoi: 'attributPhysique'; nom: PlayerText; attribut: CharKey }
  | { quoi: 'profil'; nom: PlayerText; mouvement: number; blessures: number; caracteristiques: Readonly<Record<CharKey, number>> }
  | { quoi: 'competences'; nom: PlayerText; competences: readonly { id: string; spec?: string; valeur: number }[] }
  | { quoi: 'talents'; nom: PlayerText; talents: readonly { id: string; spec?: string; rang: number }[] }
  | { quoi: 'traits' | 'mutations'; nom: PlayerText; ids: readonly string[] }
  | { quoi: 'sorts'; nom: PlayerText; ids: readonly string[] }
  /** Les effets durables (`effetDurableSchema`) des symboles d'Augure qui l'attendent. VDM 19 l.22 */
  | { quoi: 'presages'; nom: PlayerText; effets: readonly string[] }
  | { quoi: 'malefices'; nom: PlayerText; malefices: readonly MaleficeRevele[] }
  | { quoi: 'magie'; nom: PlayerText; vents: readonly string[]; /** Un Sort tient sur elle. */ sort?: true }
  /** Son apparence cache quelque chose. EDOC 103 l.27 */
  | { quoi: 'apparenceFardee'; nom: PlayerText }
  | { quoi: 'sorcier' | 'mensonge'; nom: PlayerText; oui: boolean }
  /** Il a résisté à la question posée, sans dire de combien. LDB 43 l.299 */
  | { quoi: 'reticence'; nom: PlayerText }
  | { quoi: 'specialisation'; nom: PlayerText; domaine?: string }
  | { quoi: 'metal'; nom: PlayerText; /** Chaque objet, et ce qui le compose (`metauxEtGemmesDe`). ISS 10 l.55 */ objets: readonly { nom: PlayerText; matieres: readonly MetalOuGemme[] }[]; pistoles: number }
  | { quoi: 'auteur'; nom: PlayerText; auteur?: PlayerText }
  /** Les DR de l'ouvrage qui le referait et ses matériaux, en sous ; sans `ouvrage`, nul artisan ne le refait. HEPG 47 l.125 */
  | { quoi: 'fabrication'; objet: PlayerText; ouvrage?: { dr: number; materiaux: number } }
  | { quoi: 'danger'; objet: PlayerText; dangers: readonly ('poison' | 'gate' | 'piege')[] }
  | { quoi: 'objets'; objets: readonly ObjetRevele[]; metres: number }
  | { quoi: 'lieux'; nature: NonNullable<Extract<GameOp, { op: 'reveler' }>['nature']>; lieux: readonly LieuRevele[]; km: number }
  | { quoi: 'passages'; nombre: number; metres: number }
  /** La réponse de `nom`, `muette` quand il n'a rien à apprendre. */
  | { quoi: 'parole'; nom: PlayerText; muette?: true }
  | { quoi: 'objetSansSecret' | 'aucunIndice' | 'aucuneMeteo' | 'aucuneTempete' };

/** Un maléfice : son Sort, ce qu'il lui reste à courir, et les événements qui le lèvent. RM 48 l.51 */
export interface MaleficeRevele { sort: string; reste?: { rounds: number } | { jusquA: number }; levee: readonly EffectTrigger[] }

/** Un objet trouvé dans un rayon : son nom, et qui le porte ou ce qui le contient ; sans lui, il est au sol. VDM 27 l.39 */
export interface ObjetRevele { nom: PlayerText; chez?: PlayerText }

/** Un lieu trouvé dans un rayon : un milieu de la carte, un phénomène de la magie ou un établissement, et le lieu nommé d'où il est proche. LDB 48 l.698 ; VDM 39 l.263 ; DSLF 018 l.33 */
export interface LieuRevele { milieu?: string; phenomene?: string; etablissement?: PlayerText; pres?: PlayerText }

/** Ce qui se dit d'une mort : sa cause et qui l'a donnée, sa minute de jeu, l'espèce du mort. ADE II 13 l.73 ; VDM 57 l.228 */
export interface MortRevelee { cause?: { genre: CauseDuDeces['genre']; auteur?: PlayerText; source?: CodexTarget }; a?: number; espece?: NomDeDonnee }

/** Un défaut de rune se révèle, au dé `jet`, use l'objet, qu'il `brise` parfois, finit avec sa rune, ou la rend à son porteur
 *  contre sa Chance (`reveil`). DPG 33 l.51-60 */
export type MomentDuDefaut = { moment: 'revele'; jet?: number } | { moment: 'usure'; brise?: true } | { moment: 'fin' | 'reveil' };

export type DetailDeDonnee =
  | { nature: 'prose' }
  /** Ce que `nom` porte, qu'un Sort fait connaître. HEPG 36 l.43 ; HEPG 42 l.35 */
  | { nature: 'revele'; nom: PlayerText }
  | { nature: 'evenementRegional' | 'rangeeCommune'; jet: number; libelle: PlayerText }
  | { nature: 'especeTiree' | 'carriereTiree'; jet: number }
  /** La mutation tirée de la variante d'espèce. LDB 85 l.245 */
  | { nature: 'mutationTiree'; jet: number }
  /** Le signe astral tiré. ADE II 18 l.9-36 */
  | { nature: 'signeTire'; jet: number }
  /** Le signe (`cible`) tiré à l'ascendant, ou à la demeure céleste `demeure` (id). ADE II 20 l.90, l.108 */
  | { nature: 'astreTire'; jet: number; demeure?: string }
  /** La Conscience professionnelle (`cible`) tirée de l'employé `nom`. AA 74 l.186-206 */
  | { nature: 'conscienceTiree'; jet: number; nom: PlayerText }
  /** L'employé payé pour l'interlude, nommé par sa carrière (`cible`), ne vient pas travailler. AA 74 l.197 */
  | { nature: 'employeDisparu' }
  /** Un Talent d'espèce tiré, à la spécialisation que fixe sa rangée. LDB 06 l.168 ; CRB 006 l.31-54 */
  | { nature: 'talentTire'; jet: number; spec?: string }
  | { nature: 'recolteSansRegion' | 'prixDesAlimentsSansRegion' }
  | { nature: 'destinee'; nom: PlayerText }
  /** Le défaut d'une rune (`cible`) de `objet`, d'issue `issue`. DPG 33 l.51-60 */
  | ({ nature: 'defautDeRune'; objet: PlayerText; issue: IssueDeDefaut } & MomentDuDefaut)
  | { nature: 'prophetieDeDestinee'; prediction: string }
  | { nature: 'causeDeDestinee'; genre: CauseDuDeces['genre']; auteur?: PlayerText; source?: CodexTarget }
  | { nature: 'disciplineApprise' | 'disciplinePerdue'; animal: PlayerText }
  /** Une bête liée à `maitre` et née en Personnage, aux Caractéristiques tirées. ADE3 68 l.5-31 ; ADE3 70 l.11-23 */
  | { nature: 'beteLiee'; animal: PlayerText; maitre: PlayerText; caracteristiques: Characteristics }
  /** Un familier (`cible` : creatures) que crée `maitre`, aux Caractéristiques tirées. VDM 83 l.61-65 */
  | { nature: 'familierCree'; animal: PlayerText; maitre: PlayerText; caracteristiques: Characteristics }
  /** Les `activites` de son espèce (`cible` : species) offertes au familier `nom` jusqu'à la clôture. VDM 13 l.19-26 */
  | { nature: 'activiteOfferteAuFamilier'; nom: PlayerText; activites: readonly string[] }
  | { nature: 'beteEnFuite'; animal: PlayerText; proprietaire: PlayerText }
  /** La bête que la rangée (`cible`) garde au lieu, ou son retour (`guerie`). LSS 41 l.45 */
  | { nature: 'beteConvalescente'; animal: PlayerText; guerie?: true }
  /** La qualité (`cible`) que gagne `objet`, porté par `nom`. LSS 41 l.113 */
  | { nature: 'objetAmeliore'; nom: PlayerText; objet: PlayerText }
  /** La faction (`cible`) qui n'accueille pas `nom` au lieu qu'elle tient, ses `exceptions` ouvertes ou non. LSS 40 l.7-9 */
  | { nature: 'accueilRefuse'; nom: PlayerText; exceptions?: true }
  /** L'Activité prise en commun (`cible`) que prend `nom`, et qui attend encore `autres`. LSS 42 l.116 */
  | { nature: 'activiteEnAttente'; nom: PlayerText; autres: readonly PlayerText[] }
  /** L'Incident de monte que subit `animal`, ou sa remise en état (`levee`). EDOC 043 l.13-39 */
  | { nature: 'sequelleDeMonte'; animal: PlayerText; levee?: true }
  /** Le Problème que subit le véhicule `vehicule`. EDOC 044 l.78-83 */
  | { nature: 'problemeDeVehicule'; vehicule: PlayerText }
  /** Le d100 `jet` d'un acte `risque` dans un lieu d'Intégrité `score`, son issue et le palier qui en reste. LSS 38 l.96-118 */
  | { nature: 'integrite'; risque: PlayerText; jet: number; score: number; issue: IssueDuRisque; palier: PlayerText }
  /** Les ensevelis d'un effondrement dégagés, ou non, à `dr` sur `cible`. LSS 38 l.104 */
  | { nature: 'degagement'; dr: number; cible: number; reussi: boolean }
  | { nature: 'diviniteTiree'; devots: readonly PlayerText[] }
  | { nature: 'fretApporte'; enc: number; lieu: PlayerText }
  /** L'occupant d'un objet en prend la main, au `bruit` de sa lutte. ADE II 21 l.177 */
  | { nature: 'occupantEnMain'; bruit: string }
  | { nature: 'etablissementBati'; lieu: PlayerText }
  | { nature: 'etablissementDetruit'; lieu: PlayerText }
  | { nature: 'ravitaillementEnPlus'; lieu: PlayerText }
  | { nature: 'coqueSinistree'; nom: PlayerText }
  /** `nom` finit dans les branches, à `hauteur` mètres du sol, jusqu'à la fin du combat, ou en `redescend`. EER 014 l.109 */
  | { nature: 'perche'; nom: PlayerText; hauteur: number; redescend: boolean }
  /** La dette d'une Entreprise remboursée de `montant` sous de cuivre par le héros `nom`, `reste` dû. ADE3 07 l.15 */
  | { nature: 'detteRemboursee'; nom: PlayerText; montant: number; reste: number }
  /** L'ouvrage que le héros `nom` attend `semaines` semaines : commandé, recommencé par son artisan, ou en retard.
   *  ADE II 21 l.83, l.111-115 */
  | { nature: 'ouvrageAuTravail'; etat: 'commande' | 'recommence' | 'enRetard'; nom: PlayerText; semaines: number }
  /** L'intérêt de `montant` sous de cuivre d'une Entreprise payé à son créancier, ou manqué (`impayes` : les intérêts
   *  manqués depuis que sa dette court). ADE3 07 l.19, l.23 */
  | { nature: 'interetPaye'; montant: number; creancier: string }
  | { nature: 'interetManque'; montant: number; creancier: string; impayes: number }
  /** L'intérêt suivant d'une Entreprise multiplié par `facteur`, exigé par son créancier. ADE3 07 l.27 */
  | { nature: 'interetMajore'; facteur: number; creancier: string }
  /** Une Entreprise saisie par son créancier. ADE3 07 l.29 */
  | { nature: 'entrepriseSaisie'; creancier: string }
  /** L'intérêt d'une Entreprise multiplié par `facteur` tant que sa dette court. ADE3 09 l.23 */
  | { nature: 'interetMultiplie'; facteur: number; creancier: string }
  /** Une Entreprise qui perd son dernier niveau, ou ses seuls avantages tant que sa dette court (`suspendu`). ADE3 09 l.11,
   *  l.79 */
  | { nature: 'niveauPerdu'; suspendu: boolean }
  /** Une marque posée sur l'établissement d'un héros, à son compte quand elle en tient un, levée, ou réduite de `perdus`
   *  unités à `reste`. DSLF 060 */
  | { nature: 'marquePosee'; marque: PlayerText; compte?: number }
  | { nature: 'marqueLevee'; marque: PlayerText; perdus?: number; reste?: number }
  /** `n` des gens d'un poste absents jusqu'à l'interlude suivant ; `n` promus à un poste. ADE3 09 l.27 ; ADE3 11 l.23 */
  | { nature: 'gensAbsents'; marque: PlayerText; n: number }
  | { nature: 'gensPromus'; marque: PlayerText; n: number }
  /** Ce que ses investisseurs consacrent au lieu de culte : son dieu, une Bénédiction ou un Miracle. ADE3 13 l.19, l.25-27 */
  | { nature: 'consacre'; quoi: 'dieu' | 'benediction' | 'miracle'; a: PlayerText }
  /** Un bien ou un des gens d'une Entreprise, abîmé ou amélioré de `par`, ou remis en état. ADE3 09 l.27, l.91 */
  | { nature: 'bienDEntreprise'; fait: 'degrade' | 'ameliore' | 'gueri'; bien: PlayerText; par?: PlayerText }
  /** `n` biens d'une Entreprise perdus en aventure, qui baissent le Statut de ses Sources. ADE3 06 l.42 */
  | { nature: 'biensPerdus'; n: number }
  /** Le concurrent d'une Entreprise au lieu `lieu`, à son niveau `niveau` : installé, agrandi, réduit ou fermé ; `n` gens d'un
   *  poste passés à l'Entreprise, partis de chez lui, ou passés chez lui. ADE3 09 l.31 */
  | { nature: 'rival'; etat: 'installe' | 'agrandi' | 'reduit' | 'ferme'; lieu: PlayerText; niveau: number }
  | { nature: 'gensDuRival'; geste: 'debaucher' | 'menacer' | 'frapper' | 'subir'; marque: PlayerText; n: number }
  /** Les comptes d'un établissement réglés au tenant : ses gains, ses charges payées, impayées, la part de profit versée, en
   *  sous de cuivre. Salzenmund 65 l.74-90 */
  | { nature: 'exploitationReglee'; gains: number; charges: number; impaye: number; part: number }
  /** Le héros `nom` gardé au lieu `lieu` : `jours`, jusqu'au paiement de son `amende` (sous de cuivre), ou sans terme ; rendu à
   *  la liberté ; condamné ; acquitté ; mis hors la loi au lieu `lieu`. DSLF 085 l.11 ; DSLF 090 */
  | { nature: 'detention'; nom: PlayerText; geole: Geole; lieu: string; jours?: number; amende?: number }
  | { nature: 'liberation' | 'horsLaLoi'; nom: PlayerText; lieu: string }
  | { nature: 'acquittement'; nom: PlayerText }
  | { nature: 'condamnation'; nom: PlayerText; gravite: Gravite }
  /** Le héros `nom` recherché contre une prime de `montant` sous de cuivre, affichée au lieu `lieu`. DSLF 102 */
  | { nature: 'mandat'; nom: PlayerText; lieu: string; montant: number }
  /** Un Contact du héros `nom` au lieu `lieu` : établi ou retrouvé, ses qualités changées, absent, parti s'établir à `lieu`,
   *  ou perdu de vue. DSLF 052 ; DSLF 053 */
  | { nature: 'contact'; fait: 'etabli' | 'change' | 'absent' | 'parti' | 'perdu' | 'mort'; nom: PlayerText; lieu: PlayerText; service: ServiceDuContact; relation: RelationDuContact }
  /** Ce que le héros `nom` apprend de la cible `cible` qu'il observe : `fait`, la donnée désignée. LDB 23 l.216 ; CRB 048 l.212 */
  | { nature: 'renseignement'; nom: PlayerText; cible: PlayerText; fait: FaitDeCible }
  /** L'expert `expert` que le héros `nom` vient de connaître, son métier (`cible`, au sexe de l'expert : `metier`).
   *  LDB 23 l.124 ; CRB 048 l.88 */
  | { nature: 'expert'; nom: PlayerText; expert: string; metier: PlayerText }
  /** Le héros `nom` rejoint un établissement, ou son quota : payé ou resté dû de `montant` sous de cuivre, ou acquitté par
   *  son travail. DSLF 061 l.11 ; MCLB 45 l.88 */
  | { nature: 'adhesion'; nom: PlayerText; lieu: PlayerText; fait: 'rejoint' | 'acquitte' }
  | { nature: 'quota'; nom: PlayerText; montant: number; paye: boolean }
  /** La dette d'une Entreprise réduite de `montant` sous de cuivre, `reste` dû. ADE3 09 l.79, l.95 */
  | { nature: 'detteReduite'; montant: number; reste: number }
  /** Une Entreprise rachetée, `montant` sous de cuivre partagés entre ses investisseurs. ADE3 09 l.139 */
  | { nature: 'entrepriseRachetee'; montant: number; nom?: PlayerText }
  /** La dette d'une Entreprise vendue par `ancien` à `creancier`. ADE3 09 l.63 */
  | { nature: 'creancierChange'; ancien: string; creancier: string }
  /** Le Standing d'une Source de l'Entreprise (`source`), ou de toutes, changé de `standing`. ADE3 09 l.43, l.107, l.127 */
  | { nature: 'statutDeSource'; source?: PlayerText; standing: number }
  /** Une Source de revenu inventée par l'Entreprise. ADE3 09 l.123 */
  | { nature: 'sourceInventee'; source: PlayerText }
  /** Le modificateur `mod` posé aux Tests de gain par les Sources d'une Entreprise. ADE3 09 l.67 */
  | { nature: 'modDeGain'; mod: number }
  /** La rangée de la Maladresse de `nom` (`cible` : oups), à son `jet`, son `libelle`. LDB 14 l.21-34 ; CRB 036 l.102-113 */
  | { nature: 'maladresse'; nom: PlayerText; jet: number; libelle: PlayerText }
  /** La rangée d'Événement tirée pour `nom`, qui est le héros `heros`, ou un Contact ou un service. LDB 22 l.5 */
  | { nature: 'evenementDuHeros'; nom: PlayerText; heros?: string }
  /** Le facteur environnemental d'une bataille de masse : il tombe (sans `suite`), relève `puissance` morts à l'ennemi, finit au
   *  bout de `rounds` Rounds de bataille, pèse sur le seul ennemi, ou finit, l'ennemi perdant la `puissance` qu'il
   *  lui avait donnée. ADE II 29 l.200-213 */
  | { nature: 'aleaDeBataille'; suite?: undefined }
  | { nature: 'aleaDeBataille'; suite: 'releve' | 'fini'; puissance: number }
  | { nature: 'aleaDeBataille'; suite: 'finira'; rounds: number }
  | { nature: 'aleaDeBataille'; suite: 'surLEnnemi' }
  /** Un modificateur de la période de `pct` pour cent, ou un gain tiré deux fois (`meilleurDeDeux`), `sur` les revenus ou l'argent placé, `rangee` la rangée d'intermède
   *  qui l'a posé quand on la connaît. LDB 22 l.5 ; LDB 23 l.162-168, l.189 */
  | { nature: 'modDeLaPeriode'; sur: 'revenus' | 'depots'; pct: number; meilleurDeDeux?: undefined; rangee?: CodexTarget }
  | { nature: 'modDeLaPeriode'; sur: 'revenus' | 'depots'; meilleurDeDeux: true; pct?: undefined; rangee?: CodexTarget }
  /** Le dé de rencontre du jour, `survenue` quand il tombe sur la face de la route. LDB 51 l.208 */
  | { nature: 'rencontreDuJour'; survenue: boolean }
  /** La météo du jour en mer (`cible` : sa table), le vent `ventDe`, le `cap`. MDG 63 l.5 */
  | { nature: 'meteoEnMer'; meteo: CielDeMer; ventDe: WindDirection; cap: WindDirection }
  /** Le vent du jour sur le fleuve (`cible` : riverNavigation), sa `force` (id de `windForces`) et sa `direction`. MSRC 28 l.5-17 */
  | { nature: 'ventDuFleuve'; force: string; direction: RiverWindDirId }
  /** La rangée de Repères (`cible` : seaNavigation) au DR `dr` du Test, signal du port compris (`phare`). MDG 64 l.3-27 */
  | { nature: 'reperes'; dr: number; phare?: { signal: SignalDuPort; dr: number }; repere: PlayerText }
  /** Le Repère de la `zone` de mer au DR `dr` de son Test (`cible` : seaNavigation). SWC 02 l.63-67 */
  | { nature: 'zoneDeMer'; dr: number; zone: PlayerText; repere: PlayerText }
  /** Le changement de cap (`cible` : seaNavigation), la dérive à `cote`, sa `rangee`. MDG 64 l.3-27 */
  | { nature: 'changementDeCap'; cote?: 'tribord' | 'babord'; dejaCompte?: true; rangee: PlayerText }
  /** Le `palier` de surcharge de la cale, à `pct` % de sa Contenance. MDG 54 l.71-76 */
  | { nature: 'caleSurchargee'; palier: PlayerText; pct: number; m: number; dr: number };

/** Les changements d'un état tenu par un lieu que dit le journal (`sorte: 'etatDuLieu'`). Lustria 87 l.15, l.75, l.91 */
export type EtatDuLieuJournalise = 'ruineAnnoncee' | 'ruineTombee' | 'ruineLevee' | 'blocus' | 'blocusLeve' | 'guetRenforce' | 'jungle' | 'defriche' | `pose.${EtatPoseAuLieu}`;

/** Ce qui fait une entrée : l'entité qui la cause (`EffectSource`), dont l'hôte compose le nom depuis la donnée sauf
 *  quand la donnée nomme la situation (`libelle`, le `label` d'un Test de donnée) ; ou le seul libellé d'une source qui
 *  n'est pas une entité (un évènement de scène, une ambition, un critique, une zone). */
export type SourceDuFait = { entite: EffectSource; libelle?: PlayerText } | { entite?: undefined; libelle: PlayerText };

/** Ce qu'un camp jette : un Test, sa Compétence, sa Caractéristique ou la Puissance d'une armée (`CeQueTeste`) à sa
 *  Difficulté, précisé de ce qui le déclenche ;
 *  ou le libellé d'un dé qui n'est pas un Test (pourcentage pur, Disponibilité, attaquant authoré). */
export type SujetDuCamp =
  | { teste: CeQueTeste; difficulte: Difficulty; precision?: SourceDuFait }
  | { libelle: PlayerText };

declare const parSaFabrique: unique symbol;

/** Un camp d'un jet, tel que le groupe le voit à sa naissance : `nom` par `nomDe`, `null` sans porteur. Seul `campDuJet`
 *  le forge, qui pose son palier ; le lint `murs/marques` refuse le cast qui nomme la marque. #5791 */
export interface CampDuJet {
  readonly [parSaFabrique]: true;
  nom: PlayerText | null;
  sujet: SujetDuCamp;
  roll: number;
  cible: number;
  /** Absent : le dé n'en porte pas (pourcentage pur, Disponibilité). */
  dr?: number;
  /** LDB 62 l.278 */
  drAccorde?: number;
  /** Le verdict du Test au palier Stupéfiant du Tableau des Résultats (`palierDuJet`), absent sous ce palier ou sans DR.
   *  LDB 12 l.104-114, l.127 */
  stupefiant?: VerdictDuJet;
  /** Réussi sans que son dé compte (`TestResult.sansDe`). */
  sansDe?: true;
}

/** Un camp d'un Test opposé : nommé, son DR toujours dit. */
type CampOppose = CampDuJet & { nom: PlayerText; dr: number };

/** Le dé d'un camp sans DR : son d100 et sa cible. */
type DeDuCamp = { roll: number; target: number; drComptes?: undefined; success?: undefined; sl?: undefined; sansDe?: undefined };
/** Le dé d'un camp de Test : son d100, sa cible et les modificateurs de DR comptés, son verdict, et son DR quand il en porte un. */
type DeDuTest = { roll: number; target: number; drComptes?: number; success: boolean; sl?: number; sansDe?: true };

/** Le camp `nom` d'un jet de `sujet` tombé `jet`, son palier Stupéfiant posé de son DR et de son dé (`palierDuJet`).
 *  LDB 12 l.104-114, l.127 */
export function campDuJet<N extends PlayerText | null>(nom: N, sujet: SujetDuCamp, jet: DeDuTest & { sl: number }): CampDuJet & { nom: N; dr: number };
export function campDuJet(nom: PlayerText | null, sujet: SujetDuCamp, jet: DeDuTest | DeDuCamp): CampDuJet;
export function campDuJet(nom: PlayerText | null, sujet: SujetDuCamp, { roll, target, drComptes, success, sl, sansDe }: DeDuTest | DeDuCamp): CampDuJet {
  const palier = sl == null ? {} : { dr: sl, ...(palierDuJet(sl, roll) === 'stupefiant' ? { stupefiant: success ? 'reussite' as const : 'echec' as const } : {}) };
  // eslint-disable-next-line murs/marques -- #5791 : l'unique cast de la marque, forger le camp EST le corps de métier de `campDuJet`.
  return { nom, sujet, roll, cible: seuilDeReussite({ target, drComptes }), ...palier, ...(sansDe ? { sansDe } : {}) } as CampDuJet;
}

/** La situation d'un jet de domaine : id fermé, charge typée. L'hôte en dérive libellé et issue selon `reussi`. */
export type ContexteDuJet =
  | { id: 'calfatage' | 'detection' }
  | { id: 'renflouage'; encombrement?: { bateau: number; cargaison: number } }
  | { id: 'contreSort'; net: number }
  | { id: 'disponibilite'; quantite: number }
  | { id: 'seuil'; verdict: PlayerText };

/** Les chiffres d'une touche : Localisation (relancée ou non) ou emplacement de coque, marque Critique, Dégâts bruts et Blessures ; une nouvelle
 *  Localisation encore à tirer tait le lieu, et ses Blessures sont celles de la touche ; absentes tant que la touche n'est pas appliquée. LDB 18 l.53, l.55 ; EER 014 l.49 */
export interface ChiffresDuCoup extends Pick<AttackResult, 'emplacement'> { lieu?: HitLocation; relance: boolean | 'aTirer'; critique: boolean; degats: number; blessures?: number }

type Incidents = { incidents?: readonly IncidentDuCoup[] };

/** L'issue d'une incantation : échouée, réussie sous le NI, lancée à son DR, lancée par la Puissance totale, ou impossible
 *  sans la Compétence d'incantation ; `rituelEchoue` : le Rituel n'aboutit pas, VDM 12 l.33. LDB 46 l.22-24, l.31 ; VDM 10 l.55 ; `critique` : LDB 46 l.28-32, CRB 070 l.13-17 ;
 *  `garanti` : #98 */
export type IssueDeLIncantation =
  | { genre: 'echec' } | { genre: 'sousLeNi'; dr: number; ni: number }
  | { genre: 'lance'; dr: number; critique?: CritChoice; garanti?: true }
  | { genre: 'puissanceTotale' }
  | { genre: 'rituelEchoue' }
  | { genre: 'nonMaitrisee'; competence: TestDesigne };

/** L'issue d'un Round de Focalisation : réussi à son DR ou raté ; ou la perte des DR de la réserve. LDB 46 l.131-135 ;
 *  `critique` : LDB 46 l.139 (`lancable`), VDM 10 l.145 (`bonus`) ; `perdue` : LDB 46 l.133, l.147 ; `evacuee` : VDM 10 l.141 */
export type IssueDeLaFocalisation =
  | { genre: 'reussie'; dr: number; critique?: 'lancable' | 'bonus' } | { genre: 'echec' }
  | { genre: 'perdue'; dr: number } | { genre: 'evacuee'; dr: number };

/** Un coup : son issue, et pour une touche ses chiffres et ce qui lui ôte prise sur sa cible. */
type Coup =
  | ({ sorte: 'coup'; issue: Exclude<IssueDuCoup, ToucheDuCoup> } & Incidents)
  | ({ sorte: 'coup'; issue: ToucheDuCoup; chiffres: ChiffresDuCoup; sansPrise?: SansPrise } & Incidents);

/** Une compagnie, un lieu d'un fait du tour ou un combattant : son id, et son nom tel que le groupe le connaît à la naissance
 *  de l'entrée. */
export interface Designe { id: string; nom: string }

/** Un camp désigné, et le `nom` que la partie lui donne, s'il en a un. */
export interface CampDesigne { camp: CampDeLaRencontre; nom?: string }

/** L'issue d'un camp d'une bataille à plus de deux camps. MyEdO/game#5210 */
export interface IssueDUnCamp extends CampDesigne { issue: IssueDuCamp }

/** Une étape du déroulé d'un Sort ou d'une Prière que ni l'issue de l'incantation ni un fait ne dit. */
export type EtapeDuSort =
  /** LDB 46 l.114 ; CRB 070 l.43 */
  | { etape: 'imparfaiteDegradee'; lanceur: Designe; deNature?: true }
  /** LDB 85 l.302 ; LDB 10 l.1022 */
  | { etape: 'resistanceALaMagie'; cible: Designe; reduction: number }
  /** LDB 47 l.338 */
  | { etape: 'rebond'; sort: { id: string }; cible: Designe }
  /** LDB 40 l.36, l.46 */
  | { etape: 'colere'; lanceur: Designe; unites: number; peche: number }
  /** LDB 47 l.17 */
  | { etape: 'prixDeSurincantation'; lanceur: Designe; source: EffectSource };

/** Où se tient une rencontre du tour au journal : son lieu, ou les deux lieux de sa route (MyEdO/game#5585). */
export type OuDuFait = { lieu: Designe } | { route: readonly [Designe, Designe] };

/** Les buts qu'une compagnie de l'IA poursuit en campagne, dans leur ordre de départage ; `replier`, celui qu'elle prend
 *  sous son seuil de repli. MyEdO/game#5956, MyEdO/game#5959, MyEdO/game#7014, MyEdO/game#7016, MyEdO/game#7018, MyEdO/game#7420, MyEdO/game#6335 */
export const BUTS_DE_CAMPAGNE = ['conquerir', 'defendre', 'chasser', 'explorer', 'commercer', 'servir', 'sevir', 'detrousser', 'patrouiller', 'replier'] as const;
/** Un but de campagne (`BUTS_DE_CAMPAGNE`). */
export type ButDeCampagne = (typeof BUTS_DE_CAMPAGNE)[number];

/** Ce qui arrive à une place assiégée (`noyau/siegesDuTour.ts`) : ses routes fermées, ou rouvertes ; ses vivres épuisés ; sa garnison retenue `jours` jours, ou dispersée ; prête à se rendre ;
 *  rendue ; la sommation de `par` refusée ; la maladie au camp de `par`, qui y perd `hommes`. AA 21 l.261-263 ; MyEdO/game#7708 */
export type SuiteDUnSiege = { suite: 'liberee' | 'affamee' } | { suite: 'enfermee' | 'dispersee'; par: Designe } | { suite: 'retenue'; jours: number } | { suite: 'consent'; condition: ConditionDeReddition }
  | { suite: 'rendue' | 'refus'; condition: ConditionDeReddition; par: Designe } | { suite: 'maladie'; par: Designe; hommes: number };
/** Ce qu'il advient d'un accord, ou de sa proposition. MyEdO/game#7712 */
export type SuiteDUnAccord = { suite: 'propose' | 'refuse' | 'conclu' | 'verse' | 'manque' | 'sansService' | 'echu' | 'denonce' | 'trahi' } | { suite: 'fief'; lieu: Designe };
/** Ce qu'il advient d'une compagnie franche. MyEdO/game#7860 */
export type SuiteDUneFranche = { suite: 'engagee'; employeur: Designe } | { suite: 'libre' } | { suite: 'capitaine' | 'tete' | 'chasse'; capitaine: string };

/** Où commande un chef : un poste d'un lieu, ou sa compagnie. MyEdO/game#7711 */
type OuCommande = { lieu: Designe; poste: PosteDuLieu } | { compagnie: Designe };
/** Ce qu'il advient d'une approche (`noyau/approches.ts`) : l'éclaireur a compté `hommes` hommes, à ce qu'il en dit, n'a rien appris, a dû s'enfuir ; un complice est dans la place, y est démasqué, en ouvre
 *  la porte à l'assaut, ou y sème le désordre. MyEdO/game#7710 */
export type ApprocheDite = { issue: 'compte'; hommes: number } | { issue: 'rien' | 'repousse' | 'complice' | 'decouvert' | 'porteOuverte' | 'sabotage' };

/** Un fait du tour qui se raconte. MyEdO/game#7917 */
export type Nouvelle = Extract<FaitDuTour, { genre: 'prise' | 'issue' | 'accord' | 'defection' | 'siege-d-une-place' | 'refugies' | 'delit' | 'embuscade'
  | 'expedition-partie' | 'expedition-rentree' | 'expedition-perdue' | 'contrat-offert' | 'chasse' | 'politique' }>;

/** Un dé d'une fouille : sa face, et le héros `par` qui l'a jeté ; absent, il est de plus. MyEdO/game#5215 */
export interface DeDeFouille { face: number; par?: string }
/** La main de dés d'une fouille : les dés gardés, et les `n` exemplaires de `objet` que vaut leur somme. MyEdO/game#5215 */
export interface MainDeFouille { des: readonly DeDeFouille[]; objet: Designe; n: number }

/** Un fait du tour de campagne `numero` (MyEdO/game#5753) : l'ordre révélé d'une compagnie (`vers` : le lieu où elle
 *  marche, `null` : elle tient ou travaille ; `travail` : elle travaille à son lieu, MyEdO/game#7147 ; `guet` : les deux bouts de la route qu'elle y guette, MyEdO/game#7467 ; `but` et `cible` : le but de l'IA qui l'a choisi et le lieu qu'il vise, MyEdO/game#5956), son départ (`mode` : son mode de voyage, MyEdO/game#5894 ; `arrivee`, minute de jeu), son arrivée, une rencontre révélée, où elle se
 *  tient (`OuDuFait`), sur une route (`idDeRoute`, son id, MyEdO/game#5982) à sa minute (`minute`, minute de jeu, MyEdO/game#6316), et ses camps, son issue (`vainqueurs` : le camp qui l'emporte, `null` : sans issue ; `vaincus`, ceux qu'elle met hors de lice quand des camps se battent encore, et `attendent`, ceux qui n'y étaient pas, MyEdO/game#5210 ; `cause` : la règle qui l'a résumée sans combat, MyEdO/game#7010 ; `engages` : les membres à gages de ses compagnies ; `fouilles` : les compagnies qu'elle laisse fouiller le site du lieu, MyEdO/game#5215), la prise d'un lieu (`tenant` : la faction
 *  qui le tient après la prise), la mort d'un membre d'une compagnie (`heros`, tel que le jeu le nomme à sa naissance ; `cause` : celle de sa mort,
 *  `CauseDuDeces`, absente d'une mort qui n'en dit aucune, MyEdO/game#7129), la
 *  dissolution d'une compagnie sans membre vivant, où elle se tenait (`OuDuFait`), la levée d'une compagnie à son lieu, la
 *  clôture du tour. MyEdO/game#5959. `origine` : rang de l'entrée du fait antérieur (`EtatDeJeu.faitsDuTour`), l'ordre
 *  d'un départ, le départ d'une arrivée, la rencontre d'une issue. MyEdO/game#7008. Le solde d'un objectif (`objectif`,
 *  son id et son texte) de son porteur (absent : la partie) : rempli, ce qu'il a reçu en sous de cuivre (`paye`) et s'il
 *  a reçu son montant au solde en entier (`enEntier`) ; ou échoué. MyEdO/game#7017. Le départ d'une compagnie en
 *  expédition vers le site `site` (origine : l'ordre du tour), sa rentrée au lieu `lieu` et sa perte (origine : le
 *  départ de l'expédition). MyEdO/game#7014. La levée d'une réponse à un grief (`grief` : l'objet et l'activité de
 *  poursuite qu'il appelle), le grief d'un objet passé d'une compagnie (`de`) à une autre (`a`), et le grief éteint, l'objet
 *  rendu à une compagnie de sa puissance lésée. MyEdO/game#6501. Le contrat (`contrat`, l'offre) que l'établissement
 *  `etablissement` du lieu `lieu` ouvre au groupe. MyEdO/game#7018. L'oubli d'une compagnie de l'IA qui ne tient plus rien,
 *  ses membres vivants au moment du fait (`membres`) et où elle se tenait (`OuDuFait`, absent hors de la carte).
 *  MyEdO/game#7022. Le bras de fer au lieu `lieu` entre les camps `camps`, l'initiateur au premier, le DR du Test de
 *  chacun (`dr`, dans leur ordre) et ceux qui l'emportent (`vainqueurs`, `null` : aucun ne cède). MyEdO/game#7191. Le délit
 *  `acte` (sa rangée de table) commis au lieu `lieu`, par la compagnie `auteur`, nommée s'il l'est au grand jour. MyEdO/game#7420.
 *  Le lieu `lieu` tenu qui rapporte à la compagnie `compagnie`. MyEdO/game#7431. La compagnie d'un joueur dont la bande
 *  quitte la partie. MyEdO/game#5325 */
export type FaitDuTour = { numero: number } & (
  | { genre: 'ordre'; compagnie: Designe; vers: Designe | null; camp?: true; travail?: true; approche?: { verbe: 'reperer' | 'infiltrer'; lieu: Designe }; assaut?: true; guet?: Designe | readonly [Designe, Designe]; but?: ButDeCampagne; cible?: Designe }
  | { genre: 'depart'; compagnie: Designe; vers: Designe; mode: Designe; arrivee: number; origine: number }
  | { genre: 'arrivee'; compagnie: Designe; lieu: Designe; origine: number }
  | ({ genre: 'rencontre'; minute: number; rixe?: true; camps: readonly (readonly Designe[])[] } & (Extract<OuDuFait, { lieu: Designe }> | (Extract<OuDuFait, { route: unknown }> & { idDeRoute: string })))
  | ({ genre: 'issue'; vainqueurs: readonly Designe[] | null; vaincus?: readonly Designe[]; attendent?: readonly Designe[]; origine: number; engages?: readonly Designe[]; fouilles?: readonly Designe[]; cause?: { entite: EffectSource & { kind: 'regle' } } } & OuDuFait)
  | { genre: 'prise'; lieu: Designe; tenant: Designe; ancien?: Designe }
  | { genre: 'mort'; compagnie: Designe; heros: Designe; cause?: CauseDuDeces['genre'] }
  | ({ genre: 'dissolution'; compagnie: Designe } & OuDuFait)
  | { genre: 'levee'; compagnie: Designe; lieu: Designe; grief?: { objet: Designe; poursuite: Designe }; pretention?: { lieu: Designe; tenante: Designe } }
  | { genre: 'cloture' }
  | { genre: 'objectif-rempli'; porteur?: Designe; objectif: Designe; paye: number; enEntier: boolean }
  | { genre: 'objectif-echoue'; porteur?: Designe; objectif: Designe }
  /** L'objectif `objectif`, secret de `porteur`, se révèle à tous. MyEdO/game#5278 */
  | { genre: 'objectif-revele'; porteur?: Designe; objectif: Designe }
  | { genre: 'expedition-partie'; compagnie: Designe; site: Designe; origine: number }
  | { genre: 'expedition-rentree'; compagnie: Designe; site: Designe; lieu: Designe; origine: number }
  | { genre: 'expedition-perdue'; compagnie: Designe; site: Designe; origine: number }
  | { genre: 'grief-deplace'; objet: Designe; de: Designe; a: Designe }
  | { genre: 'grief-eteint'; objet: Designe; compagnie: Designe }
  | { genre: 'contrat-offert'; contrat: Designe; etablissement: Designe; lieu: Designe }
  | { genre: 'bras-de-fer'; lieu: Designe; camps: readonly (readonly Designe[])[]; dr: readonly number[]; vainqueurs: readonly Designe[] | null }
  /** Les compagnies `compagnies` se croisent au lieu `lieu` sans combat, ou l'une y est seule ; `fouilles`, celles qui y
   *  fouillent, absentes : aucune (`noyau/croisement.ts`). MyEdO/game#7875 */
  | { genre: 'croisement'; lieu: Designe; compagnies: readonly Designe[]; fouilles?: readonly Designe[] }
  /** La compagnie `compagnie`, menée par `chef`, abandonne sa sortie et rentre défendre son lieu `lieu` (`noyau/tourDeCampagne/defense.ts`). MyEdO/game#5215 */
  | { genre: 'defense'; lieu: Designe; compagnie: Designe; chef?: Designe }
  /** L'éclaireur `heros` de la compagnie `compagnie` rentre du lieu `lieu` : les bandes `vues` qu'il en rapporte, le vrai ou non, `null` : rien
   *  (`noyau/eclaireurs.ts`). MyEdO/game#7875 */
  | { genre: 'eclaireur'; compagnie: Designe; heros: Designe; lieu: Designe; vues: readonly { bande: Designe; effectif: number }[] | null }
  /** La compagnie `compagnie` fouille le site du lieu `lieu`, à la rangée `rangee` (`noyau/sites.ts`) ; `main`, absente : un seul dé la tire,
   *  les dés de ses fouilleurs, les `n` exemplaires de `objet` qu'ils valent à son coffre. MyEdO/game#7875 ; MyEdO/game#5215 */
  | { genre: 'fouille'; compagnie: Designe; lieu: Designe; rangee: Designe; main?: MainDeFouille }
  /** Le coffre de la compagnie `compagnie` change de `n` exemplaires de `objet`, pour `argent` sous si elle les vend, ou emportés par la
   *  compagnie `pilleur` (`noyau/coffre.ts`). MyEdO/game#5215 */
  | { genre: 'coffre'; compagnie: Designe; objet: Designe; n: number; argent?: number; pilleur?: Designe }
  /** La compagnie `compagnie` a perdu son repaire `repaire` et vit au camp `camp` (`noyau/camps.ts`). MyEdO/game#7875 */
  | { genre: 'repli'; compagnie: Designe; repaire: Designe; camp: Designe }
  /** La compagnie `compagnie`, à l'ordre de pister la compagnie `suivie`, prend sa piste ou la perd (`noyau/pistage.ts`). MyEdO/game#7875 */
  | { genre: 'piste'; compagnie: Designe; suivie: Designe; issue: 'suivie' | 'perdue' }
  /** `hommes` membres de la compagnie `compagnie` ont progressé d'office cette semaine (`noyau/progressionDOffice.ts`), chacun avec ce
   *  qu'il a acquis (`progres`). MyEdO/game#7875 */
  | { genre: 'plans-suivis'; compagnie: Designe; hommes: number; progres: readonly { heros: Designe; acquis: readonly Acquis[] }[] }
  /** `hommes` hommes de main de la compagnie `compagnie` ont acheté et fait réparer de leur bourse, pour `depense` sous de cuivre
   *  (`sEquiper`, `noyau/tourDeCampagne/executionDesOrdres.ts`). MyEdO/game#7875 */
  | { genre: 'hommes-equipes'; compagnie: Designe; hommes: number; depense: number }
  | ({ genre: 'oubli'; compagnie: Designe; membres: readonly Designe[] } & OuDuFait)
  | { genre: 'oubli'; compagnie: Designe; membres: readonly Designe[] }
  | { genre: 'bande-partie'; compagnie: Designe }
  | { genre: 'reponse-rentree'; compagnie: Designe; lieu: Designe }
  | { genre: 'delit'; acte: Designe; lieu: Designe; auteur?: Designe }
  /** La chasse de la compagnie `chasseur` au recherché `cible` (`noyau/chasse.ts`) : sa cachette est connue ; il en est
   *  débusqué ; il est pris ; tué, la prime
   *  due ; tué quand il était dû vivant ; enfui ; ou il se battra. `justice` : pris, il en répond à la justice ; perdu, son
   *  meurtrier.
   *  DSLF 102 l.21-25 ; DSLF 104 l.7-29 */
  | { genre: 'chasse'; chasseur: Designe; cible: Designe; issue: 'piste' | 'debusque' | 'sansTrace' | 'pris' | 'mort' | 'perdu' | 'fuite' | 'refus'; justice?: true }
  /** L'embuscade de la bande `bande` à la compagnie `proie` sur la route `route` (`noyau/embuscade.ts`) : évitée, sans
   *  combat au prix de sa bourse, ou au combat, que suit le fait `rencontre`. DSLF 099 l.3-21 */
  | { genre: 'embuscade'; bande: Designe; proie: Designe; route: readonly [Designe, Designe]; issue: 'evitee' | 'detroussement' | 'combat' }
  /** Le lieu `lieu` rapporte à la compagnie `compagnie` `argent` sous de cuivre et les `objets`, chacun `n` fois (`rapporterLeLieu`, `noyau/tourDeCampagne/deroule.ts`). MyEdO/game#7431 */
  | { genre: 'rapport'; lieu: Designe; compagnie: Designe; argent: number; objets: readonly (Designe & { n: number })[] }
  /** La compagnie `compagnie` apprend une rumeur (`noyau/rumeursFlow.ts`), de la compagnie `de`, absente : d'elle-même,
   *  `contre` de l'argent ou une Faveur, absent : pour rien ; née au lieu `neeA`, absent : en chemin. MyEdO/game#7128 */
  | { genre: 'rumeur'; compagnie: Designe; de?: Designe; contre?: ContreUneRumeur; neeA?: Designe; sujet: SujetDeRumeur }
  /** Les hommes en nombre (`Compagnie.effectif`) que la compagnie `compagnie` perd dans une rencontre. MyEdO/game#7672 */
  | { genre: 'pertes'; compagnie: Designe; hommes: number }
  /** La garnison du lieu `lieu` pris, ses `hommes` survivants, absents : à l'insu du groupe, repliés au lieu `refuge`, absent : dispersés. MyEdO/game#7672 */
  | { genre: 'garnison-repliee'; lieu: Designe; hommes?: number; refuge?: Designe }
  /** La compagnie `compagnie` rejoint les hommes du lieu `lieu`, `hommes` de plus, absents : à l'insu du groupe, et s'y dissout. MyEdO/game#7672 */
  | { genre: 'garnison-rejointe'; compagnie: Designe; lieu: Designe; hommes?: number }
  /** Ce qu'il advient de l'approche du lieu `lieu` par la compagnie `compagnie`, ou de son complice. MyEdO/game#7710 */
  | ({ genre: 'approche'; compagnie: Designe; lieu: Designe } & ApprocheDite)
  /** L'équipe `compagnie` du repaire du lieu `lieu` se défait, `hommes` à leur poste, absents : à l'insu du groupe. MyEdO/game#7728 */
  | { genre: 'equipe-rentree'; compagnie: Designe; lieu: Designe; hommes?: number }
  /** Le poste `poste` du lieu `lieu` n'a plus de chef : `chef`, qui le tenait, absent sans nom. MyEdO/game#7672 */
  | { genre: 'poste-vacant'; lieu: Designe; poste: PosteDuLieu; chef?: string }
  /** Le poste `poste` du lieu `lieu` a un nouveau chef : le héros `heros`, ou `chef`, celui d'un poste moindre, absents : un homme sorti du rang. MyEdO/game#7672 */
  | { genre: 'poste-pris'; lieu: Designe; poste: PosteDuLieu; heros?: Designe; chef?: string }
  /** Le lieu `lieu` remplace `hommes` de ses morts (`remplacerLesMorts`), absents : à l'insu du groupe. MyEdO/game#7672 */
  | { genre: 'releve'; lieu: Designe; hommes?: number }
  /** La compagnie `compagnie` a `hommes` hommes en nombre qui montent d'un niveau de carrière après un combat (`aguerrirLesSurvivants`). MyEdO/game#7709 */
  | { genre: 'aguerris'; compagnie: Designe; hommes: number }
  /** Le poste `poste` du lieu `lieu` n'a plus de recrue à entraîner (`entrainerLesPostes`). MyEdO/game#7709 */
  | { genre: 'recrues-formees'; lieu: Designe; poste: PosteDuLieu }
  /** Le lieu `lieu` a fini le travail de défense `travail` (`avancerLesTravaux`). EERC 103 l.11-41 */
  | { genre: 'travail-fini'; lieu: Designe; travail: Designe }
  /** Le lieu `lieu` ouvre ou finit le chantier de la construction `construction` (`noyau/chantierDuLieu.ts`). MyEdO/game#6075 */
  | { genre: 'construction'; lieu: Designe; construction: Designe; suite: 'ouverte' | 'finie' }
  /** La garnison du lieu `lieu` n'est payée qu'à demi, est impayée depuis `jours` jours, tient `jours` jours de plus, ou part, `hommes` absents : à l'insu du groupe
   *  (`noyau/regieDesLieux.ts`). ADE II 27 l.42 */
  | ({ genre: 'solde-du-lieu'; lieu: Designe } & ({ etat: 'demie' } | { etat: 'impayee' | 'retenue'; jours: number } | { etat: 'partie'; hommes?: number }))
  /** Les habitants du lieu `lieu` passent au palier `palier` d'une jauge du lieu (`compterLHumeur`). EERC 108 l.5-29 */
  | { genre: 'humeur-du-lieu'; lieu: Designe; palier: Designe }
  /** Le pays du lieu `lieu` atteint le palier `palier`. MyEdO/game#7713 */
  | { genre: 'pays-du-lieu'; lieu: Designe; palier: Designe }
  /** `hommes` réfugiés du lieu `lieu` passent de `depuis` à `vers`, leur lieu quand ils rentrent. MyEdO/game#7713 */
  | { genre: 'refugies'; lieu: Designe; depuis: Designe; vers: Designe; hommes: number }
  /** `hommes` soldats dispersés au lieu `lieu` rejoignent la bande `compagnie`, qu'ils forment quand elle est `neuve`. AA 09 l.11 ; MyEdO/game#7713 */
  | { genre: 'deserteurs'; lieu: Designe; hommes: number; compagnie: Designe; neuve?: true }
  /** La faction `faction` passe au palier `palier` de son entente envers la faction `envers` (`noyau/ententes.ts`). MyEdO/game#7194 */
  | { genre: 'entente'; faction: Designe; envers: Designe; palier: Designe }
  /** La faction `faction` prend la politique `choix` (`noyau/politiques.ts`). MyEdO/game#8011 */
  | { genre: 'politique'; faction: Designe; choix: Designe }
  /** Ce que `par` fait de l'accord `accord` avec `envers` : `suite` ; un `fief` est le lieu `lieu`, que `par` remet (`noyau/accords.ts`). MyEdO/game#7712 */
  | ({ genre: 'accord'; accord: Designe; par: Designe; envers: Designe } & SuiteDUnAccord)
  /** Le chef `chef` du poste `poste` du lieu `lieu`, ou de la compagnie `compagnie`, passe au palier `palier` de sa loyauté (`compterLesChefs`). MyEdO/game#7711 */
  | ({ genre: 'loyaute-d-un-chef'; chef: string; palier: Designe } & OuCommande)
  /** Le chef `chef` part avec `hommes` des siens : à la faction `faction`, à qui il `livre` son lieu, ou au lieu `refuge` ; sans elle ni lui, il déserte, ou entre au service de
   *  qui le paie (`noyau/chefs.ts`). MyEdO/game#7711 */
  | ({ genre: 'defection'; chef: string; hommes: number; livre: boolean; faction?: Designe; refuge?: Designe; pour?: Designe } & OuCommande)
  /** La compagnie franche `compagnie` est `engagee` par `employeur`, `libre`, se donne un `capitaine`, le groupe en prend la `tete`, ou son `capitaine` défié le `chasse`
   *  (`noyau/compagniesFranches.ts`). AA 21 l.5 ; MyEdO/game#7860 */
  | ({ genre: 'franche'; compagnie: Designe } & SuiteDUneFranche)
  /** Le gouvernement du lieu `lieu` a tranché l'affaire `affaire` : son issue, et ce qui l'a tranchée, `sinon` sans décision
   *  (`tenirLesConseils`). MyEdO/game#7769 */
  | { genre: 'affaire-tranchee'; lieu: Designe; affaire: Designe; issue: Designe; par: MotifDuVote }
  /** L'élection du héros `heros` au siège `siege` du conseil du lieu `lieu`, `elu` ou écarté. MyEdO/game#7769 */
  | { genre: 'siege-de-ville'; lieu: Designe; heros: Designe; siege: Designe; elu: boolean }
  /** Les hommes en nombre de la compagnie `compagnie` ne sont plus payés depuis `jours` jours, ou, retenus par leur
   *  commandant, tiennent `jours` jours de plus. ADE II 27 l.41-42 */
  | { genre: 'solde'; compagnie: Designe; etat: 'impayee' | 'retenue'; jours: number }
  /** Les `hommes` impayés de la compagnie `compagnie` la quittent pour le lieu `refuge`, absent : ils se dispersent.
   *  ADE II 27 l.41-42 */
  | { genre: 'troupe-partie'; compagnie: Designe; hommes: number; refuge?: Designe }
  /** Ce qui arrive au lieu `lieu` à des prisonniers de guerre : `nom`, absent : des hommes en nombre ; `par` : la compagnie qui les garde, absente : le
   *  lieu ; `montant` : leur rançon, en sous de cuivre ; `voie` : l'Activité qui finit leur captivité (`noyau/prisonniers.ts`). MyEdO/game#7707 */
  | { genre: 'prisonniers'; sort: SortDesPrisonniers; lieu: Designe; hommes: number; nom?: string; par?: Designe; montant?: number; voie?: Id<'activity'> }
  /** Ce que le siège fait du lieu `lieu` (`SuiteDUnSiege`). MyEdO/game#7708 */
  | ({ genre: 'siege-d-une-place'; lieu: Designe } & SuiteDUnSiege)
);

/** Ce qui arrive à des prisonniers de guerre : pris ; leur rançon demandée ; rachetés ; échangés ; enrôlés ; fidèles aux leurs ; vendus ; relâchés ; évadés, faute de gardes ou de pain ;
 *  repris par les leurs ; livrés à la justice ; finis par une Activité (`factions.captifs.voies`). MyEdO/game#7707 ; MyEdO/game#5215 */
export const SORTS_DES_PRISONNIERS = ['pris', 'rancon', 'rachetes', 'echanges', 'enroles', 'fideles', 'vendus', 'relaches', 'evades', 'affames', 'delivres', 'livres', 'voie'] as const;
export type SortDesPrisonniers = (typeof SORTS_DES_PRISONNIERS)[number];

/** La raison nommée d'un refus de pose d'un navire (`RefusDePose`, `noyau/planDeNavire.ts`). */
export type RaisonDuRefusDePose = 'horsDeLaZone' | 'echouage' | 'occupee' | 'collision';

/** Ce qui ferme un verbe du cycle de jet, ou la sortie d'une fenêtre (`sortieFermee`, `noyau/modalArbiter.ts`), maintenant ;
 *  `libelleDeLaFermeture` (`noyau/codex/refus.ts`) donne son libellé. */
export type FermetureDuJet =
  | 'sansJet' | 'nonOffert' | 'sansActeur' | 'rangeeTemoin' | 'jetImpose' | 'jetFige'
  | 'jetNonLance' | 'influencesDues' | 'jetLance' | 'jetReussi' | 'jetRate' | 'dejaRelance' | 'dejaPris'
  | 'sansChance' | 'chanceInterdite' | 'sansResilience' | 'sansDestin' | 'sansBaseDeChance' | 'reserveAuxHeros'
  | 'deNonFixable' | 'desFixesInactifs' | 'usageDeSeancePris' | 'sansMalusALever' | 'sansVoieDInversion' | 'sansIssueOfferte'
  | 'choixCritiqueDu' | 'actionEngagee'
  | 'choixDu' | 'etapeHoteEnAttente' | 'horsSiege' | 'etapesDues' | 'etapesJouees' | 'soinEnCours' | 'paieDue' | 'halteDeVoyage' | 'herosADesigner'
  | 'quorumAttendu' | 'noteNonCouverte' | 'evenementsATirer' | 'revenusObliges' | 'rienARepartir' | 'choixAReprendre'
  | 'preparationDeBataille' | 'batailleEnCours' | 'batailleTerminee' | 'testSpectaculaireDu' | 'lieuOccupe';

/** Ce que nomme un refus de tentative : le Test d'une Compétence ou d'une Caractéristique, ou une action. */
export type QuoiRefuse = TestDesigne | { action: NomDeDonnee };
/** Ce qu'une étape de cascade attend, par son interaction (`stepInteraction`). */
export type AttenteDEtape = 'jet' | 'table' | 'de' | 'batch' | 'quantite' | 'choix' | 'affichage';
/** Un refus adressé à l'auteur : il cite par son `id` une désignation que la donnée ou l'état ne suit pas, sans libellé à
 *  dire. Un geste du joueur n'en rend un que s'il désigne ce que l'écran ne lui offre pas. #6853 */
type RefusPourLAuteur =
  | { motif: 'herosInconnu' | 'lanceurAbsent' | 'cibleAbsente' | 'sortAbsent' | 'medecinAbsent'
      | 'documentInconnu' | 'entiteAbsente' | 'sceneInconnue' | 'marchandAbsent'
      | 'lieuInconnu' | 'compagnieInconnue' | 'factionInconnue' | 'etablissementInconnu'
      | 'rencontreInconnue' | 'rencontreEnLice' | 'adversaireAttendu' | 'adversaireSansEmplacement' | 'regleOptionnelleInconnue' | 'ficheInconnue'
      | 'pretireInconnu' | 'jeuInconnu' | 'rangeeInconnue' | 'indiceInconnu'
      | 'carriereInconnue' | 'especeInconnue' | 'enginInconnu' | 'vehiculeInconnu'; id: string }
  | { motif: 'valeurNonConforme'; id: string; valeur: string }
  | { motif: 'gabaritsRefuses'; id: string; fautes: readonly string[] }
  | { motif: 'membreHorsReserve'; id: string; compagnie: string }
  | { motif: 'autreEtape'; vise: string; etape: PlayerText; id: string; attendu: AttenteDEtape }
  | { motif: 'pasCetteInteraction'; etape: PlayerText; id: string; attendu: AttenteDEtape; sert: AttenteDEtape }
  | { motif: 'choixInconnu'; cle: string; etape: PlayerText; voies: readonly string[] }
  | { motif: 'leveeFactionInconnue'; faction: string }
  | { motif: 'leveeProfilInconnu'; faction: string; profil: string }
  | { motif: 'politiqueInconnue'; faction: string; valeur: string }
  | { motif: 'politiqueSansRepli'; faction: string }
  | { motif: 'politiqueCondition'; faction: string; valeur: string }
  | { motif: 'politiqueButs'; faction: string; valeur: string; raison: RaisonDuRefus }
  | { motif: 'leveeRecrueRefusee'; faction: string; raison: RaisonDuRefus }
  | { motif: 'equipeSansPoste'; sorte: string; poste: string }
  | { motif: 'leveeRythmeNonEntier'; faction: string; rythme: number }
  | { motif: 'leveePlafondNonEntier'; faction: string; plafond: number }
  | { motif: 'scenarioPoidsNonEntier'; scenario: string; poids: number }
  | { motif: 'reponseActiviteInconnue'; activite: string }
  | { motif: 'reponseProfilInconnu'; activite: string; profil: string }
  | { motif: 'routeSansPlateau'; route: string }
  | { motif: 'plateauDeRouteAbsent'; route: string; scene: string }
  | { motif: 'routeSansRencontre'; route: string; scene: string; rencontre: string }
  | { motif: 'sceneDeLieuAbsente'; lieu: NomDeDonnee; scene: string }
  | { motif: 'sceneSansRencontre'; lieu: NomDeDonnee; scene: string; rencontre: string }
  | { motif: 'enceinteSansAssaut'; lieu: NomDeDonnee; scene: string }
  | { motif: 'departProfilInconnu'; lieu: NomDeDonnee; compagnie: NomDeDonnee; profil: string }
  | { motif: 'departRecrueRefusee'; lieu: NomDeDonnee; compagnie: NomDeDonnee; raison: RaisonDuRefus }
  | { motif: 'factionSansDepart' | 'factionSansEspece'; faction: { id: string } }
  | { motif: 'ambitionInconnue' | 'ambitionPersonnelle'; lieu: NomDeDonnee; compagnie: NomDeDonnee; ambition: string }
  | { motif: 'ambitionSansOrdres'; lieu: NomDeDonnee; compagnie: NomDeDonnee; ambition: string; profil: string }
  | { motif: 'especeSansCarriere'; espece: { id: string }; carriere: { id: string } }
  | { motif: 'aucuneEspeceAdmise'; faction: { id: string }; carriere: { id: string } }
  | { motif: 'profilEffectif'; recrues: number; effectif: number }
  | { motif: 'profilTroupe'; troupe: number }
  | { motif: 'profilPeriode'; periode: number }
  | { motif: 'profilRenforts'; renforts: number }
  | { motif: 'ordresPortee'; portee: number }
  | { motif: 'ordresReserve'; reserve: number }
  | { motif: 'ordresSeuilDeRepli'; seuil: number }
  | { motif: 'ordresRapportMin'; rapport: number }
  | { motif: 'ordresContratMin'; montant: number }
  | { motif: 'ordresPesentReplier' }
  | { motif: 'ordresPoids'; but: string; poids: number }
  | { motif: 'ordresAllure'; heures: number };
/** Pourquoi un geste, un Test ou une étape de flux n'a pas lieu, rédigée par `humanizeRefus`. `qui` : le sujet nommé du
 *  refus (personne, compagnie, établissement, indice, Test authoré), figé à sa naissance ; absent (`null`) : personne
 *  dans le groupe. Un champ de nom est un `NomDeDonnee`, jamais une phrase composée. `jetFerme` : ce qui ferme le verbe
 *  (`FermetureDuJet`). `reparationNonTentable` : personne dans le groupe ne peut tenter la réparation fluviale
 *  `reparation`. `raison` : le refus intérieur qu'une enveloppe emboîte (`progressionRefusee`, `careerRefused`). LDB 09 l.30 */
export type RaisonDuRefus =
  /** `source` : ce qui interdit la Compétence au porteur (`conditionGating`). LDB 48 l.35 */
  | { motif: 'nonTentable'; qui: NomDeDonnee | null; quoi: QuoiRefuse; source?: NomDeDonnee }
  | { motif: 'recuperationNonTentable'; etat: NomDeDonnee }
  | { motif: 'reparationNonTentable'; reparation: 'greement' | 'breche' }
  | { motif: 'pose'; pose: RaisonDuRefusDePose; navire: NomDeDonnee }
  | { motif: 'manoeuvreFermee'; manoeuvre: NomDeDonnee; condition: Condition }
  /** `minute` : celle de `gameTime` où elle rouvre. */
  | { motif: 'manoeuvreEnDelai'; manoeuvre: NomDeDonnee; minute: number }
  | { motif: 'attelageIncomplet' | 'vehiculeHorsDUsage' | 'vehiculeALArret' | 'vehiculeDejaAvance' | 'vehiculeSansChoc' }
  /** L'État `etat` du véhicule arrête sa marche. EW 17 l.20 */
  | { motif: 'vehiculeArrete'; etat: NomDeDonnee }
  /** L'État `etat` du véhicule en fait une épave. EW 19 l.122 */
  | { motif: 'vehiculeEpave'; etat: NomDeDonnee }
  | { motif: 'stationDejaServie'; station: NomDeDonnee }
  | { motif: 'bordFerme' | 'enPlongee' | 'cibleHorsDeLEau' }
  | { motif: 'pieceDejaTiree' | 'pieceHorsService'; arme: NomDeDonnee }
  /** EW 20 l.54 */
  | { motif: 'allongeDuBord'; arme: NomDeDonnee }
  /** Un coup coincé dans la pièce `arme` y reste encore `rounds` Rounds. DPG 30 l.165-167 */
  | { motif: 'pieceCoincee'; arme: NomDeDonnee; rounds: number }
  | { motif: 'tropGrandPourLaPlace'; qui: NomDeDonnee; vehicule: NomDeDonnee }
  | { motif: 'allieRetenu'; qui: NomDeDonnee }
  /** Le véhicule n'a que `reserve` points de `jauge`, le geste en coûte `cout`. */
  | { motif: 'reserveDuVehicule'; jauge: NomDeDonnee; cout: number; reserve: number }
  | { motif: 'horsDeLaRoute'; qui: NomDeDonnee }
  | { motif: 'bourseInsuffisante'; cout: Money }
  | { motif: 'coffreInsuffisant'; objet: { id: string }; n: number; stock: number }
  | { motif: 'gesteOffertFerme'; rouvre: number }
  | { motif: 'prixSansPayeur' | 'calePleine' | 'surcharge' | 'chantierInterrompu' }
  | { motif: 'sansSuite' | 'rienAReprendre' }
  | { motif: 'sansNavire' | 'pasAQuai' | 'gesteMaritimeIndisponible' | 'equipageABord' | 'aucunPosteAArmer' }
  | { motif: 'sansConstructeur' | 'sansReparateur' | 'sansMateriaux' | 'aucuneBlessureARestaurer' }
  | { motif: 'entretienSansNavire' | 'entretienIndisponible' }
  | { motif: 'aucuneCible' | 'sansHerosVivant' | 'aucunDialogue' | 'aucuneSceneDOrigine' | 'atterrissageImpossible'
      | 'etablissementNonDesigne' | 'interludeDejaOuvert' | 'horsDInterlude' | 'nuitARegler' | 'sansCarte' | 'niLieuNiRoute' | 'horsDesLieux'
      | 'enRoute' | 'candidatsDejaLa' | 'recruesNonAdmises' | 'recruesDejaEngagees' }
  | { motif: 'horsDuTrajet' | 'horsDuTrajetParEtapes' | 'horsDEtape' | 'horsDeLaJournee' | 'horsDeLaDescente' | 'etapeDejaOuverte' | 'lieuSansIntegrite'
      | 'sansBeteEnSelle' | 'sansBeteEnRoute' | 'sansBeteEnFuite' | 'tenantIndesigne' }
  | { motif: 'sansMarche' | 'sansPort' | 'pasUnEtablissement' | 'prerequisNonRempli' | 'sansRepos' }
  | { motif: 'jetFerme'; fermeture: FermetureDuJet }
  | { motif: 'caracteristiqueInexistante' | 'tableEpuisee' | 'pxInsuffisants' | 'talentMax' | 'unknownSkill' | 'unknownLevel'
      | 'sameLevel' | 'descenteFermee' | 'levelNotCompleted' | 'jumpNeedsGm' | 'especeFermee' | 'factionFermee' | 'niveauFerme' | 'newCareerFirstLevel' }
  | { motif: 'incompatible'; avec: RefTypee<'talent' | 'trait' | 'skill'> }
  | { motif: 'carrierePrealable'; carrieres: readonly string[] }
  | { motif: 'carriereAProlonger'; carriere: { id: string }; niveau: number }
  | { motif: 'parcoursSansTalent'; talent: { id: string } }
  | { motif: 'interditALEspece' | 'horsDuCulte' | 'secretDuMetier' | 'notCovered' | 'alreadyDesignated' | 'takenByOther' | 'darkOnlyOne' | 'darkNeedsNormal' | 'darkNeedsTeacher' }
  | { motif: 'domainCap'; cap: number }
  | { motif: 'prevDomain'; domain: { id: string }; advances: number; known: number; sorts: number; augmentations: number }
  | { motif: 'protectionInterdite'; qui: NomDeDonnee; par: { category: 'careers' | 'plansDeCarriere'; id: string } }
  | { motif: 'campSansCompagnie' | 'groupeEngage' | 'personneTropCharge' | 'chargeSansPreneur' }
  | { motif: 'sansBienDePrix' | 'sansAllie' }
  | { motif: 'reserveDeFocalisationCourte'; n: number; stock: number }
  | { motif: 'reserveInsuffisante'; qui: NomDeDonnee; reserve: ReserveVariee; n: number; stock: number }
  | { motif: 'membresTropCharges'; membres: readonly { qui: NomDeDonnee; porte: number; max: number }[] }
  | { motif: 'blessuresInsuffisantes'; qui: NomDeDonnee; n: number; max: number }
  | { motif: 'sansMise' | 'priantBeni' | 'sansCompetenceDeSoin' | 'sansActeDeSoin' | 'indiceSansNouveau' | 'testFerme'
      | 'compagnieAilleurs' | 'compagnieEnnemie' | 'compagnieSansBesoin' | 'compagnieSansPlace' | 'meceneDejaPose' | 'faveurDejaDue' | 'rumeurConnue' | 'siteFouille' | 'etablissementVacant' | 'tenantAbsent' | 'sansPlace' | 'echoppeFermee' | 'sansCommerce'
      | 'etablissementAcheve' | 'compagnieEnDouble' | 'compagnieSansMembre' | 'membreEnDouble'
      | 'rienAEnseigner' | 'membreMort' | 'rienASoigner' | 'soigneurSansActe' | 'acteNonPropose' | 'poserHorsDuTour' | 'mainsGantelees' | 'armureHorsDeSaTaille'; qui: NomDeDonnee }
  | { motif: 'factionDejaPrise'; faction: { id: string } }
  | { motif: 'especeRefusee'; faction: { id: string }; espece: { id: string } }
  | { motif: 'francTireurRefuse'; faction: { id: string }; creature: { id: string } }
  | { motif: 'effectifComplet'; faction: { id: string }; max: number }
  | RefusPourLAuteur
  | FauteDeDonnee
  | { motif: 'pointsManquants'; car: CharKey }
  | { motif: 'pointsSousLeMinimum'; car: CharKey; min: number }
  | { motif: 'pointsAuDelaDuMaximum'; car: CharKey; max: number }
  | { motif: 'totalDesPoints'; pose: number; total: number }
  | { motif: 'stateLockFlee'; qui: NomDeDonnee; etat: { id: string } }
  | { motif: 'outOfTrade' | 'repliqueReconnue'; objet: NomDeDonnee }
  | { motif: 'sortsImprimes' | 'sortsDuGabarit' | 'personnageIllisible' | 'personnageDAutreFormat' | 'talentCarriereInconnu' }
  | { motif: 'horsListes' | 'horsImprimes'; sort: { id: string } }
  | { motif: 'quota'; sort: { id: string }; liste: NomDeDonnee; n: number }
  | { motif: 'inventoryLocked' | 'backgroundInCombat' | 'xpInCombat' | 'xpEntreLesAventures' | 'breakInCombat' }
  | { motif: 'objetSansPorteur' | 'objetBrise' | 'giveNotFound' | 'loadoutNotFound' | 'loadoutConjured' | 'loadoutLast' | 'loadoutItemNotFound'
      | 'loadoutWorn' | 'mainInutilisable' | 'offHandIneligible' | 'offHandTwoHanded' | 'sangleIncompatible' | 'ramasserInconnu'
      | 'ramasserSansHeros' }
  | { motif: 'possessionIntrouvable' | 'dejaAbandonnee' | 'possessionHorsDuGroupe' | 'dejaAvecLeGroupe' | 'reprendreEmbarquee' | 'pasEmbarquee' | 'beteConvalescente'
      | 'batailleEnCours' | 'pasMontable' | 'refuseLeCavalier' | 'pasMontee' | 'rienAForcer' | 'dejaForcee' | 'pasForcee' | 'aucunNavire' | 'calesPleines' | 'lieeASonMaitre'
      | 'beteMorte' | 'pasAttelable' | 'tropPetitePourTirer' | 'dejaAttelee' | 'beteEnSelle' | 'pasAttelee' | 'aucunVehiculeAAtteler' }
  | { motif: 'vehiculeSansAttelage' | 'attelageTropCharge' | 'vehiculeTropCharge' | 'vehiculeSansPlace'; vehicule: NomDeDonnee }
  /** Le rythme qui ferait aller le véhicule à `m`, au-delà de ce que tient l'équipe présente (`rythmesDeRoute`). EW 16 l.37-39 */
  | { motif: 'rythmeIntenable'; vehicule: NomDeDonnee; m: number }
  | { motif: 'attelageAuComplet'; vehicule: NomDeDonnee; max: number }
  | { motif: 'attelageSousLeMinimum'; vehicule: NomDeDonnee; n: number; minimum: number }
  | { motif: 'beteHorsDEtat'; bete: NomDeDonnee }
  | { motif: 'pasAvecLeGroupe'; geste?: 'embarquer' }
  | { motif: 'grimoirePlein' | 'grimoireEntame' | 'apparenceNonAdmise' | 'apparenceSansCatalogue' | 'rangementNonAdmis' | 'doublureManquante' | 'inajustable' | 'mecanismeBloque' | 'mecanismeLibre' | 'objetHorsDuMonde' | 'poserConjure' | 'objetIncessible' | 'poserSansScene' | 'ramasserHorsDePortee'; objet: NomDeDonnee }
  | { motif: 'hommeDeMainSEquipe' | 'acheteDeSaSolde'; qui: NomDeDonnee }
  | { motif: 'armureNeVaPas' | 'stowTooBig' | 'bienDeLHomme'; qui: NomDeDonnee; objet: NomDeDonnee }
  | { motif: 'giveSelf' | 'poserHorsDuGroupe'; porteur: NomDeDonnee; objet: NomDeDonnee }
  | { motif: 'giveNotColocated'; porteur: NomDeDonnee; destinataire: NomDeDonnee; objet: NomDeDonnee }
  | { motif: 'possessionAilleurs' | 'possessionChargee' | 'possessionDEntreprise'; chose: NomDeDonnee }
  | { motif: 'coqueSansEaux'; navire: NomDeDonnee }
  | { motif: 'pieceSansAffut'; piece: NomDeDonnee }
  | { motif: 'embarquementNature'; enfant: NomDeDonnee; hote: NomDeDonnee }
  | { motif: 'embarquementCapacite'; used: number; capacity: number }
  | { motif: 'heroOfAnotherSeat' | 'champFerme' | 'ambitionEntamee' | 'ambitionTenace' | 'ambitionNonOfferte' | 'etapeNonDeclarable' | 'inapteALaDestinee' | 'aucunePrediction' | 'predictionEnAttente' | 'destineeFixee' }
  | { motif: 'predictionHorsLongueur'; max: number }
  | { motif: 'unknownSlot' | 'mainSansEntrainement' | 'seuilDeCorruption'; qui: NomDeDonnee }
  | { motif: 'pxInsuffisantsDuHeros'; qui: NomDeDonnee; cout: number }
  | { motif: 'charNeedsMentor'; qui: NomDeDonnee; quoi: CibleDAugmentation }
  | { motif: 'advancedSkillOutOfCareer' | 'skillNotAcquirable'; qui: NomDeDonnee; competence: RefDesignee }
  | { motif: 'talentOutOfCareer'; qui: NomDeDonnee; talent: RefDesignee }
  | { motif: 'progressionRefusee'; qui: NomDeDonnee; quoi: CibleDAugmentation | { talent: RefDesignee }; raison: RaisonDuRefus }
  | { motif: 'careerRefused' | 'designateRefused'; qui: NomDeDonnee; raison: RaisonDuRefus }
  | { motif: 'hoteSeul' | 'siegeHoteSeul' | 'rienAREpartir' | 'cotiersAvantLeJet' | 'groupeVide' | 'guestPending' | 'lancementParLHote' | 'niveauEtBudget'
      | 'sansFormat' | 'partyInCombat' | 'seatSlotsSpent' | 'herosDecede' | 'herosDamne' | 'herosALaRetraite' | 'horsDeLaReserve' | 'horsDUneReserve'
      | 'dejaDeLaCompagnie' | 'lienDePatronage' | 'retourAGages' }
  | { motif: 'horsDesPlaces' | 'sansPatron' | 'soiMeme' | 'dejaCePatron' | 'patronMort' | 'patronLie' | 'patronFrancTireur' | 'celebreMort' | 'aDesHommesDeMain'
      | 'autreCompagnie' | 'autreSiege' | 'hommeDeMainMort' }
  | { motif: 'siegeHorsDeLaTable' | 'herosAbsentDuGroupe' | 'hommeDeMainSuitSonPatron' | 'emplacementInconnu' | 'emplacementOccupe'
      | 'compagnieHorsDeLaPartie' | 'editionEnPartie' | 'compagnieDuGroupe' | 'siegeDuMonde' | 'participantInconnu' | 'siegeEnReconnexion' }
  | { motif: 'partyFull'; max: number }
  | { motif: 'partyDuplicate' | 'prosthesisNotTrainable'; qui: NomDeDonnee }
  | { motif: 'prosthesisTrained'; qui: NomDeDonnee; objet: NomDeDonnee }
  | { motif: 'tenueParLIA'; compagnie: NomDeDonnee }
  | { motif: 'decideParUnAutreSiege' | 'creationDejaOuverte' | 'bandeAuTerme'; siege: NomDeDonnee }
  | { motif: 'varianteDUnAutreSigne'; signe: NomDeDonnee }
  | { motif: 'budgetInvalide'; px: number; argent: Money }
  | { motif: 'editionHorsCoeur'; edition: Coeur; coeur: Coeur }
  | { motif: 'niveauHorsCarriere'; carriere: { id: string }; niveau: number }
  | { motif: 'planInconnu' | 'profilInconnu' }
  | { motif: 'planHorsCarriere'; plan: { id: string }; carriere: { id: string } }
  | { motif: 'aucuneEspece'; carriere: { id: string } }
  | { motif: 'maxiAtteint'; talent: RefDesignee }
  | { motif: 'repartitionDesPoints'; raison: RaisonDuRefus }
  | { motif: 'sellRefused' | 'barterRefused' | 'craftRefused' | 'orderRefused'; raison: RaisonDuRefus }
  | { motif: 'offrandeExigee' | 'achatsOuverts' | 'activiteSansCible' | 'detteEnCours' | 'financementInterdit' | 'apportInvalide'
      | 'talentInconnu' | 'sansMaisonDeBanque' | 'mecenatHorsLieu' | 'bankIndiceHorsPlacement' | 'faveurDueAuHeros'
      | 'faveurImportanteHorsActivite' }
  | { motif: 'sansExpert' | 'drawPending' | 'deEnAttente' | 'noActivityLeft' | 'activiteHorsAccueil' | 'revenusObliges' | 'revenusInterditsIci' | 'sansCompetenceDeGain'
      | 'sourceSansCompetenceDeGain' | 'sourceInconnue' | 'sansEntreprise' | 'sansDetteDEntreprise' | 'dejaInvestisseur'
      | 'craftNoSkill' | 'craftNone' | 'inventionNonPlanifiee' | 'entrainementUnknown' | 'rituelNoSelection' | 'rituelEntame' | 'noSavoirMagie'
      | 'noPsychTrait' | 'psychTraitNotTarget' | 'sansArme' | 'noWeaponToMaster' | 'weaponNotTarget' | 'noArtefact' | 'artefactNotTarget'
      | 'noArmourToRepair' | 'armourNotTarget'
      | 'noSpellToMemorize' | 'spellNotTarget' | 'aucunAnimalADresser' | 'aucunFamilierAAmeliorer' | 'aucunObjetAEcouler' | 'aucunProduitAVendreIci' | 'aucunVentARefracter' | 'aucunObjetAGraver' | 'aucunObjetARetoucher' | 'depotRestreint' | 'depositPurseKo' | 'bankTierKo'
      | 'mecenatDepotKo' | 'faveurNonDue' | 'fermeAuxDetenus' | 'repondDUnDelit' | 'tuteurAbsentDeLaGeole' | 'carriereHorsDeLaGeole' | 'passageFerme' | 'sansAmende'; qui: NomDeDonnee }
  | { motif: 'possessionRequiseManquante'; qui: NomDeDonnee; objets: readonly { id: string }[] }
  | { motif: 'sansOutils' | 'sansAtelier'; qui: NomDeDonnee; metier: RefDesignee }
  | { motif: 'ouvrageHorsDuTalent'; qui: NomDeDonnee; talent: { id: string } }
  | { motif: 'metierHorsDeLOuvrage'; qui: NomDeDonnee; objet: { id: string }; metiers: RefDesignee[] }
  | { motif: 'objetManquant'; qui: NomDeDonnee; objet: { id: string; spec?: string } }
  | { motif: 'composantManquant'; qui: NomDeDonnee; objet: { id: string }; creatures: string[]; unites: number }
  | { motif: 'qualiteInadmise' | 'qualiteDejaLa' | 'runeHorsForme'; qualite: { id: string } }
  | { motif: 'capacitesAuMaximum' | 'runesAuMaximum' | 'runesMajeuresAuMaximum'; max: number }
  | { motif: 'dejaMagique' | 'proprieteInconnue' }
  | { motif: 'sansRancuneDeSang'; qui: NomDeDonnee; qualite: { id: string } }
  /** L'objet `matiere` dont se tire une matière de l'ouvrage `objet`. HEPG 09 l.186 */
  | { motif: 'matiereManquante'; qui: NomDeDonnee; objet: { id: string }; matiere: { id: string } }
  | { motif: 'choixAFaire'; choix: 'ouvrage' | 'capacite' | 'batiment' | 'contact' | 'dieu' | 'benediction' | 'etablissement' | 'possession' | 'creancier'
      | 'competence' | 'sourceARelever' | 'depot' | 'sort' | 'groupe' | 'talent' | 'entrainement' | 'animal' | 'familier' | 'discipline' | 'ingredient' | 'objet' | 'rune' | 'atout' | 'vise' | 'sens' | 'identite' | 'arme' | 'cible' }
  | { motif: 'montantAChoisir'; min: number; max: number }
  | { motif: 'sommeAChoisir'; min: Money; max: Money }
  | { motif: 'specialisationDOuvrageAChoisir'; source: NomDeDonnee }
  | { motif: 'activiteHorsDuFamilier'; qui: NomDeDonnee; activite: NomDeDonnee }
  | { motif: 'activiteDUneBete'; qui: NomDeDonnee }
  | { motif: 'activiteFermee' | 'activiteSansVoie' | 'activiteDUnAutreLieu' | 'reserveeAuxDetenus' | 'apresLaBanque'; activite: NomDeDonnee }
  | { motif: 'changementALIntermede' | 'expertRequis'; qui: NomDeDonnee; activite: NomDeDonnee }
  | { motif: 'reussiteSansObjet'; qui: NomDeDonnee; activite: NomDeDonnee; sansObjet: RaisonSansObjet | FaitDeDureeDeMaladie }
  | { motif: 'incomeBlocked'; qui: NomDeDonnee; evenement?: CodexTarget }
  | { motif: 'sourceInterdite'; source: NomDeDonnee; evenement?: CodexTarget }
  | { motif: 'sourceEnRepos'; source: NomDeDonnee }
  | { motif: 'sourceSansPiece'; source: NomDeDonnee }
  | { motif: 'apportHorsBourse' | 'craftMaterialsKo' | 'bourseDuPayeurInsuffisante'; qui: NomDeDonnee; cout: Money }
  | { motif: 'orderTooExpensive' | 'apportHorsRichesse' | 'apportAuDela'; cout: Money }
  | { motif: 'apportMinimal'; minimum: Money }
  | { motif: 'objetAuDelaDuPlafond'; cout: Money; plafond: Money }
  | { motif: 'mecenatMin'; min: Money }
  | { motif: 'etablissementSansCredit'; sorte: { id: string } }
  | { motif: 'bankIndiceHorsBornes'; indice: number }
  | { motif: 'outilManquant'; qui: NomDeDonnee; objet: { id: string } }
  | { motif: 'equipementInconnu' | 'artefactSansTarif' | 'inventionSansRecette' | 'ouvrageHorsDuRegistre' | 'artefactSansCeGroupe'; objet: { id: string } }
  | { motif: 'ingredientsSansEmplacement' | 'ingredientsLoin'; objet: NomDeDonnee }
  | { motif: 'orderInShops'; objet: NomDeDonnee; disponibilite: Availability }
  | { motif: 'talentNonApprenable' | 'talentManquant'; qui: NomDeDonnee; talent: { id: string } }
  | { motif: 'rituelSansBete' | 'rituelSansFamilier' | 'rituelDUnFamilier' | 'rituelHorsDomaine' | 'rituelSansCreature' | 'rituelSansPortail' | 'rituelSansVies' | 'rituelPrealableManque'; sort: { id: string }; qui: NomDeDonnee }
  | { motif: 'rituelSansZone'; sort: { id: string }; zone: { id: string }; qui: NomDeDonnee }
  | { motif: 'traitContraireAuFamilier'; trait: { id: string }; creature: { id: string } }
  | { motif: 'rituelBeteDejaLiee' | 'rituelBeteSansTrait'; animal: NomDeDonnee; trait: { id: string } }
  | { motif: 'rituelBeteSansHarmonie'; animal: NomDeDonnee; qui: NomDeDonnee }
  | { motif: 'rituelNonAppris' | 'rituelNoFormula' | 'rituelNonJouable' | 'rituelEnCombat' | 'sortHorsCommande'; sort: { id: string } }
  | { motif: 'composantTropCher'; sort: { id: string }; cout: Money }
  | { motif: 'composantRequis'; qui: NomDeDonnee; sort: { id: string } }
  | { motif: 'objetHorsDesHeros' | 'rienATransferer' | 'aucunPorteurColocalise' | 'quantiteNulle' | 'transfertNonRetenu' }
  | { motif: 'enVenteAilleurs'; lieu: NomDeDonnee }
  | { motif: 'ciblePleine'; porteur: NomDeDonnee }
  | { motif: 'paiementEnObjetsRefuse'; objet: NomDeDonnee; n: number; stock: number }
  | { motif: 'horsDesAchatsDInterlude' | 'absentDesEtals' | 'panierVide' | 'panierFige' | 'rienAVendre' | 'repartitionSansMembre' | 'trocSansPrix'
      | 'trocSansStock' | 'rechercheSansDisponibilite' | 'journeeDeRecherchePassee' | 'rechercheDejaFaite' | 'commandeSansNom' | 'aucunMarcheARefuser' | 'marchandageOte'
      | 'marchandMefiant' | 'marchandageVerrouille' | 'dejaMarchande' | 'sansNegociateur' }
  | { motif: 'stockEpuise' | 'sansPrix' | 'preneurSansInteret' | 'irreparable' | 'bourseInsuffisantePourLaReparation' | 'bourseInsuffisantePourLAjustement' | 'detectionDejaTentee'; objet: NomDeDonnee }
  | { motif: 'evaluationARetenter'; objet: NomDeDonnee; jours: number }
  | { motif: 'dressageJuge' | 'factureJugee'; objet: NomDeDonnee }
  | { motif: 'commandeDejaPassee' | 'unAchatAuDessusDuStatut' | 'marchandageAuDessusDuStatut'; qui: NomDeDonnee }
  | { motif: 'trocExige'; n: number; objet: NomDeDonnee; dispo: number }
  | { motif: 'ecartDeTailleImpayable' | 'ecartDeTailleIrremboursable'; objet: NomDeDonnee; cout: Money }
  | { motif: 'contrepartieInsolvable'; compagnie: NomDeDonnee; montant: Money } | { motif: 'marchandSansFonds'; caisse: Money; montant: Money }
  | { motif: 'creationInachevee'; reste: 'race' | 'variante' | 'mutation' | 'carriere' | 'caracteristiques' | 'talents' | 'talentDeCarriere'
      | 'bourse' | 'planDeCarriere' | 'nom' | 'age' }
  | { motif: 'carriereSansNiveau1' | 'carriereHorsEspece' | 'reassignationUnique' | 'competenceDEspeceDouble' }
  | { motif: 'dotationsDuNiveauSuivant' | 'augmentationsDeCaracteristiques' | 'bonusDeCaracteristiques' | 'destinEtResilience'
      | 'augmentationsDeCarriere'; n: number; actuel: number }
  | { motif: 'sortsAChoisir'; liste: NomDeDonnee; n: number; actuel: number }
  | { motif: 'optionAChoisir'; option: NomDeDonnee }
  | { motif: 'competencesDEspece'; plus5: number; plus3: number }
  | { motif: 'specialisationAChoisir'; competence: NomDeDonnee }
  | { motif: 'maxAugmentationsParCompetence'; competence: NomDeDonnee; max: number }
  | { motif: 'augmentationsParPas'; competence: NomDeDonnee; pas: number }
  | { motif: 'competencePrise'; competence: RefDesignee; raison: RaisonDuRefus }
  | { motif: 'utilisationDuTalent' | 'utilisationDuTalentTire' | 'talentCarriereAbsent' | 'talentCarriereSansSpec'
      | 'talentCarriereNonCouvert'; talent: RefDesignee }
  | { motif: 'ordreRefuse'; compagnie: NomDeDonnee; raison: RaisonDuRefus }
  | { motif: 'budgetDeLaRecrue'; carriere: { id: string }; raison: RaisonDuRefus }
  | { motif: 'modeNonDesservi' | 'groupeNonMonte' | 'passageSansTarif' | 'groupeTropCharge' | 'sansMembreDebout' | 'prixDesAlimentsRegionInconnue' }
  | { motif: 'adversairesPlusGrands' | 'alreadyAiming' | 'aucuneArmeADesarmer' | 'frenzyOnly' | 'localGame' | 'noBattement'
      | 'noBattementTarget' | 'noCoupBas' | 'noRenversement' | 'aucunAvantageAPrendre' | 'noDesarmement' | 'aucunATromper' | 'noEntanglingWeapon' | 'runeEveillee' | 'noLoadedPostes'
      | 'pasAMainsNues' | 'noMeleeSet' | 'noVisor' | 'sansObturateurs' | 'noMoveToUndo' | 'noPushbackWeapon' | 'noRangedWeapon' | 'noShantySinger' | 'nothingToReload' | 'noTrample'
      | 'pushUndercrew' | 'shantyQuartSung' | 'singleLoadout' | 'sousLEtat' | 'spellNotFocusable' | 'stateNoRecoverTest'
      | 'unableToAct' | 'actionSpent' | 'noExtraAction' | 'actionIntacte' | 'actionDejaAchetee' | 'avantageIndividuel' | 'aucunEngageABattre' | 'movementStarted' | 'ruseInconnue' | 'noDressageEnCombat' | 'noDresserTarget' | 'noEmpriseTarget' | 'noCharmerTarget' | 'aucunEffraye' | 'influencePerdue' | 'noFrenzy'
      | 'noIntimiderTarget' | 'neCraintPlusCeRound' | 'noAimTarget' | 'noObservedTarget' | 'observationInterrompue' | 'noMomentum' | 'noPosteManned' | 'noRank' | 'noReserveToVent' | 'noShieldsman' | 'noTeamToAid' | 'notAVehicle'
      | 'notAVessel' | 'notAtHelm' | 'notEngaged' | 'notMounted' | 'notRoundStart' | 'mainTenue' | 'personneNAgit' | 'bouclierUtilise'
      | 'sansCandidat' | 'sansCandidatDuContexte' | 'sansEntree' | 'effetSansGesteOffert' | 'gesteHorsCombat' | 'gesteOffertJoue' | 'prodigeDuRoundJoue' | 'sansMalusDIvresse' | 'loadoutSwapped' | 'hullHasNoBody' | 'alreadyEngaged' | 'cannotMove'
      | 'prone' | 'cannotRun' | 'courseDejaCourue' | 'encercle' | 'grappleResolved' | 'frappeEnAttente' | 'formationBloquee' | 'sansSortDissipable' | 'horsDIssue' | 'retenuAuCombat' | 'esquiveInterdite' | 'aucunPassageBas' | 'accule' | 'aucunGouffre' }
  | { motif: 'mouvementEpuise' | 'mouvementEntrelace' | 'nonPilote' | 'montureEmportee' | 'actionDeLaMonturePrise' | 'montureASonTour' | 'approcheNonArmee' | 'cibleDeSonCamp'; qui: NomDeDonnee }
  | { motif: 'tropHaut' | 'tropBas'; qui: NomDeDonnee; metres: number }
  | { motif: 'enVol' | 'pasEnVol' | 'auSol' | 'appareilDejaManoeuvre' | 'altitudeAuPlusHaut' | 'altitudeAuPlusBas'; qui: NomDeDonnee }
  | { motif: 'frenzyMustAttack' | 'engageAilleurs' | 'structureInentamable'; qui: NomDeDonnee; cible: NomDeDonnee }
  | { motif: 'detourneDeLaCible'; qui: NomDeDonnee; cible: NomDeDonnee; averti?: true }
  | { motif: 'cibleGratuiteInterdite' | 'cibleNonVivante'; qui: NomDeDonnee; attaque: NomDeDonnee }
  | { motif: 'binomeAuBouclier'; bouclier: NomDeDonnee; tientLeBouclier: boolean }
  | { motif: 'bordeeNoArc' | 'bordeeDechargee'; navire: NomDeDonnee; cote: FireArc }
  | { motif: 'bordeeHorsPortee' | 'bordeeSansServant'; navire: NomDeDonnee }
  | { motif: 'bordeeSurPassager'; qui: NomDeDonnee; navire: NomDeDonnee }
  | { motif: 'defenseNonGagnee'; geste: 'riposte' | 'degats' | 'repousser' }
  | { motif: 'ripostesPortees'; n: number; plafond: number }
  | { motif: 'elanInsuffisant'; qui: NomDeDonnee; cout: number; avantage: number }
  | { motif: 'stanceHeroOnlyCrowd' | 'stanceHeroOnlyHold' | 'stanceNoCrowd' | 'stanceNoMovementToYield' | 'stanceSansObjet' | 'stanceNotAShot'
      | 'approcheToiPourFrapper' | 'chargeHorsPortee' | 'desengageAvantDeRejoindre' | 'cibleHorsDePortee' | 'meleeOutOfRange'
      | 'sansJeteur' | 'sansParticipant' | 'sansPartenaire' | 'ligneDeVueMasquee' }
  | { motif: 'attaqueInterdite'; qui: NomDeDonnee; portee: PorteeDAssaut; source: NomDeDonnee }
  | { motif: 'determinationInterdite' | 'actionInterdite' | 'mouvementImpose' | 'elanIntransmissible' | 'armureInterdite'; qui: NomDeDonnee; source: NomDeDonnee }
  | { motif: 'armureInterditeLa'; qui: NomDeDonnee; lieux: HitLocation[]; source: NomDeDonnee }
  | { motif: 'attaqueImposee'; qui: NomDeDonnee; cible: NomDeDonnee; source: NomDeDonnee }
  | { motif: 'equipeTropReduite' | 'armeQuiEntrave' | 'armeHorsDeSaTaille' | 'sansSpecialisationDeTir'
      | 'engageSansPistolet' | 'armeARecharger'; qui: NomDeDonnee; arme: NomDeDonnee }
  | { motif: 'tirRapideSansArme'; qui: NomDeDonnee }
  | { motif: 'attaqueDuRoundPrise'; qui: NomDeDonnee }
  | { motif: 'tirTropProche'; arme: NomDeDonnee; bande: NomDeDonnee }
  | { motif: 'tirHorsArc'; arme: NomDeDonnee; cote: FireArc }
  | { motif: 'armesADistanceBannies'; arme: NomDeDonnee }
  | { motif: 'tirEmpecheParLeTemps'; arme: NomDeDonnee }
  | { motif: 'horsDuTirEnSelle'; arme: NomDeDonnee }
  | { motif: 'sansMunition'; arme: NomDeDonnee; munition: NomDeDonnee }
  | { motif: 'fearNoApproach'; qui: NomDeDonnee; source: NomDeDonnee }
  | { motif: 'ordreTropDangereux'; qui: NomDeDonnee }
  | { motif: 'actionInconnue'; id: string }
  | { motif: 'noFocusSkill'; qui: NomDeDonnee; sort: { id: string }; canaux?: string[] }
  | { motif: 'focusBlocked'; par: NomDeDonnee }
  | { motif: 'reserveDUnAutreVent'; vent: NomDeDonnee }
  | { motif: 'offreAbsente'; action: { id: string } | NomDeDonnee | null }
  | { motif: 'componentArcaneOnly'; sort: { id: string } }
  | { motif: 'componentNotAComponent'; objet: NomDeDonnee }
  /** ZI 47 l.113-115 */
  | { motif: 'versementSansSolvant' | 'versementSansDose'; objet: NomDeDonnee }
  /** LDB 10 ; CRB 021 l.740 */
  | { motif: 'objetPrevuSansTalent' | 'objetPrevuEpuise'; qui: NomDeDonnee }
  | { motif: 'objetPrevuHorsDesPoches'; qui: NomDeDonnee; objet: NomDeDonnee }
  /** MSRC 09 l.11, l.15, l.19 */
  | { motif: 'preparationSansCompetence'; objet: NomDeDonnee; competence: RefDesignee }
  | { motif: 'domaineNonPratique'; qui: NomDeDonnee; domaine: { id: string } }
  | { motif: 'preparationPerimee'; objet: NomDeDonnee; preparation: PreparationId }
  | { motif: 'objetPerime'; objet: NomDeDonnee; jours: number }
  | { motif: 'usageTropLongEnCombat'; objet: NomDeDonnee; minutes: number }
  /** ZI 47 l.151 */
  | { motif: 'dosesInsuffisantes'; objet: NomDeDonnee; restent: number; demande: number }
  | { motif: 'componentAlreadyBound'; objet: NomDeDonnee; sort: { id: string } }
  | { motif: 'sansApprenti'; sort: { id: string } }
  | { motif: 'sortDejaConnu' | 'sortInapprenable' | 'sortInconnuDuMaitre' | 'sortOublie' | 'grimoireRefuse' | 'grimoireMainsPrises' | 'supportSansCeSort' | 'spellUnknown'; qui: NomDeDonnee; sort: { id: string } }
  | { motif: 'sortsDuMaitreAtteints'; qui: NomDeDonnee; n: number }
  | { motif: 'sourceEnMouvement' | 'sansLameAPortee'; qui: NomDeDonnee }
  | { motif: 'sansPriant' | 'poursuiteSansParticipant' }
  /** HEPG 51 l.170, l.187, l.210 ; SWC 07 l.177 */
  | { motif: 'sansIntrigue' | 'intrigueHorsContexte' | 'intrigueReponseAttendue' | 'intrigueRienASonder' | 'intrigueDejaALInterlude' }
  | { motif: 'intrigueTropTot'; a: number }
  | { motif: 'offreRetiree' }
  | { motif: 'contenance'; porteur: NomDeDonnee; libre: number; capacite: number }
  | { motif: 'enCombat' | 'horsCombat'; effet: Effect['type'] }
  | { motif: 'regleEteinte'; regle: { id: RegleOptionnelleId } }
  | { motif: 'poseurAbsent' | 'leveeAuPlafond'; faction: { id: string } }
  | { motif: 'roleSansTitulaire'; role: { id: string } }
  | { motif: 'maladieDejaPortee'; qui: NomDeDonnee; maladie: { id: string } }
  | { motif: 'sansNiveau' | 'autreSorte'; sorte: { id: string } }
  | { motif: 'contactDejaSolide'; contact: NomDeDonnee }
  /** EDO 80 l.17 */
  | { motif: 'belierSansEffet'; degats: number; bonusDEndurance: number }
  | { motif: 'accesReserve'; texte: NomDeDonnee }
  | { motif: 'conditionsManquantes'; texte: NomDeDonnee; manque: Condition[] }
  | { motif: 'plafondDeFocalisation'; domaine: { id: string }; augmentations: number }
  | { motif: 'sorteDAmbitionFermee'; sorte: { id: string } }
  | { motif: 'marqueQuiInterdit'; marque: NomDeDonnee }
  | { motif: 'adversaireTropNombreux'; engages: number; max: number }
  | { motif: 'corpsConsacre'; qui: NomDeDonnee; sort: { id: string } }
  | { motif: 'cibleInattaquable'; qui: NomDeDonnee; sort?: { id: string } }
  | { motif: 'sortDejaActif'; qui: NomDeDonnee; sort: { id: string }; uneFois?: 'parCible' | 'parDomaine' }
  | { motif: 'conditionDeLancement'; sort: { id: string }; condition: Condition }
  | { motif: 'sortDeDeuxLanceurs'; sort: { id: string } }
  | { motif: 'projectileSansCible' | 'sansLigneDeVue' | 'sansObjetVise' | 'sansPorteVisee' | 'cibleHorsDesBetes'; sort: { id: string } }
  | { motif: 'sortHorsDePortee' | 'zoneHorsDePortee'; sort: { id: string }; portee: number; echelle?: Echelle }
  | { motif: 'incantationBloquee' | 'priereBloquee'; qui: NomDeDonnee; par: NomDeDonnee }
  | { motif: 'talentDePriereManquant'; qui: NomDeDonnee; talent: 'beni' | 'invocation' }
  | { motif: 'talentSuspendu'; qui: NomDeDonnee; talent: { id: string } }
  | { motif: 'pouvoirPrete'; qui: NomDeDonnee; a: NomDeDonnee }
  | { motif: 'ventAbsent' | 'grimoireIllisible'; qui: NomDeDonnee; sort: { id: string }; domaine: { id: string } }
  | { motif: 'talentManquant'; qui: NomDeDonnee; talent: { id: string } }
  | { motif: 'talentRetireParLePeche'; qui: NomDeDonnee; talent: 'beni' | 'invocation'; culte: { id: string }; peche: number; seuil: number }
  | { motif: 'priereImposee'; qui: NomDeDonnee; source: NomDeDonnee }
  /** Un geste que retient un Test de Conscience raté, `jusqua` sa fin, ou, sans terme, le culte de qui le ferait.
   *  LDB 40 l.25-31 ; LDB 41 l.76 ; CRB 066 l.77 */
  | { motif: 'gesteFerme'; qui: NomDeDonnee; culte: { id: string }; jusqua?: 'tour' | 'jour' }
  /** Un Test raté le retient dehors jusqu'au lendemain. VDM 61 l.21 */
  | { motif: 'nEntrePas'; qui: NomDeDonnee; entree: NatureDEntree }
  | { motif: 'soinsParLaBarre' | 'personneASoigner' | 'patientIntrouvable' | 'infirmerieFermee'
      | 'operationEnCours' | 'acteAuDelaDuRound' | 'soigneursDuRoundPris' | 'aideMedicaleRequise' | 'aucunChirurgien' | 'aucunSoigneurDAnimal' }
  | { motif: 'sansFournitures' | 'poseSansTest' | 'bandageAEngager' | 'exigeSoinAuxAnimaux' | 'sansGuerison'
      | 'sansSoinAuxAnimaux' | 'pasUnAnimal' | 'soinAuxAnimauxHorsActe' | 'dexteriteSansFiche' | 'bandageHorsEtatPanse'
      | 'dexteriteHorsEtatPanse' | 'dexteriteSansBandages' | 'soinIncidentUtilise' | 'soinDejaRecu' | 'soinHorsCombat'
      | 'etatVerrouille' | 'sansDetermination' | 'etatNonPorte' | 'remedeAEngager' | 'remedeSansTest' | 'testHorsDuRemede'
      | 'sansMetierDEmpoisonneur' | 'remedeASoi' | 'soinMagiqueSeul' | 'guerisonReservee' }
  | { motif: 'rienATraiter'; acte: HealMode }
  | { motif: 'verrouParActe' | 'verrouJusquALaFinDeLaRencontre'; acte: ConditionUnlock }
  | { motif: 'verrouDeLEtat'; etat: { id: string } }
  | { motif: 'verrouDUnPassif'; etat: { id: string }; par: CodexTarget }
  | { motif: 'determinationSansFenetre'; etat: { id: string }; source: CodexTarget }
  | { motif: 'horsDeLaHalle' | 'rienAAcheter' | 'sansPorteur' | 'horsDuNavire' | 'avitaillementVide' | 'eauSansSuivi' }
  | { motif: 'pasDuVin' | 'vinEvalue'; offre: NomDeDonnee }
  | { motif: 'lotMinimal'; min: number }
  | { motif: 'bourseSousPlancher'; plancher: Money }
  | { motif: 'bradageRefuse' | 'dumpRefused' | 'carburantHorsVente' | 'cargaisonIllicite'; cargaison: { id: string } }
  | { motif: 'venteAuLieuDAchat' | 'venteSansAcheteur'; cargaison: { id: string }; jour: number }
  | { motif: 'milieuDejaCherche' }
  | { motif: 'roleSansSolde' | 'aucunABord' | 'roleHorsDuProfil'; role: { id: string } }
  | { motif: 'vivreHorsVente'; vivre: { id: string } }
  | { motif: 'sansMaterielDeBord'; objet: { id: string } }
  | { motif: 'aucunMarinAEntrainer' | 'navireSansEncLibre' | 'entretienSansUsure' | 'entretienMatATerre' | 'entretienTravauxCaducs'
      | 'entretienSansEquipage' | 'testDeReparationManque' | 'reparationEnCaleSeche' | 'avarieNonReperee' | 'aRemplacer' }
  | { motif: 'entretienSansPieces' | 'entretienSansMateriaux' | 'sansPiecesDetachees'; enc: number }
  | { motif: 'activitesDuGroupeManquantes'; total: number; n: number }
  | { motif: 'aucunNavireEnEtat' | 'immobile' | 'virageSansPropulsion' | 'virageSansBarre' | 'plafondNul' | 'navireSansCoque' | 'hullIntact' | 'hullClean' | 'sansReparateurEnMer' | 'sansCaleSeche' | 'sansAtelierDAppareil'
      | 'reparationEnCours' | 'upgradeNotFound' | 'paieHorsBourse' }
  | { motif: 'caleSurchargee'; pct: number }
  | { motif: 'equipageSousLeMinimum'; n: number; minimum: number }
  | { motif: 'autonomieTropCourte'; distance: number; autonomie: number }
  | { motif: 'upgradeRequires' | 'upgradeSupports'; amelioration: { id: string }; autre: { id: string } }
  | { motif: 'upgradeIsTrait' | 'upgradeNoPrice' | 'upgradeEmbedded' | 'upgradeNeedsShipyard'; amelioration: { id: string } }
  | { motif: 'partieDejaEnCours' | 'equipeContreLaSalle' | 'aucunCompagnon' | 'personneDansLaSalle' | 'abandonEntreDeuxManches' }
  | { motif: 'challengerAbsent' | 'adversaireAbsent' | 'equipeSansCoequipier' | 'coequipierHorsEquipe'; jeu: { id: string } }
  | { motif: 'coequipierSansProfil'; jeu: { id: string }; profil: { id: string } }
  | { motif: 'potSansMise'; qui: NomDeDonnee }
  | { motif: 'horsDuTour' | 'consommableHorsDuTour' | 'ramasserHorsDuTour' | 'siegeSansCible' | 'patientHorsDeContact'
      | 'soigneurPnj' | 'consommableHorsRencontre' | 'corpsImmobile' | 'castCancelLocked'; qui: NomDeDonnee }
  | { motif: 'largageTropHaut' | 'largageHorsDeLAppareil' }
  | { motif: 'caseHorsDAtteinte' | 'caseSansChemin' | 'courseNonArmee' | 'determinationHorsCombat' | 'determinationSansMalusPsy'
      | 'soinNonArme' | 'cannotDispel' | 'cibleRepetee' | 'cibleIneligible' | 'plusEnMain' }
  | { motif: 'frenesieDoitCharger'; qui: NomDeDonnee; cible: NomDeDonnee }
  | { motif: 'navireAmarre' | 'bordeeSansNavire'; navire: NomDeDonnee }
  | { motif: 'sansEauSousLaCoque' | 'pontOccupe' | 'coqueEnPlongee'; qui: NomDeDonnee }
  | { motif: 'plongeeHorsDeLaMer' }
  | { motif: 'tirArmeDeMelee'; arme: NomDeDonnee }
  | { motif: 'objetNonConsommable' | 'remedeSansEffet'; objet: NomDeDonnee }
  | { motif: 'ciblesAuDela'; cap: number }
  | { motif: 'plafondDElan'; n: number }
  | { motif: 'magieDuTourClose' }
  | { motif: 'sortHorsDeLActionGratuite'; ni: number }
  | { motif: 'sortSansDegats' | 'formeNonOfferte' | 'blessuresHorsBornes' | 'choixDeCiblesNonOffert' | 'optionDuSortNonOfferte' | 'capDePousseeNonOffert' | 'domaineNonOffert' | 'axeFerme' | 'aucunPasARendre'
      | 'surincantationEpuisee' | 'surincantationExclusive' | 'horsCranDOption' | 'sortNonLance' | 'aucunJetADecliner' | 'tousLesJetsFaits' }
  | { motif: 'conditionDOptionNonTenue'; condition: Condition }
  | { motif: 'poseEnDouble'; pose: 'zone' | 'chain' | 'remplace' }
  | { motif: 'bandagesConditionDeLaDexterite' | 'fournitureSansEffet' | 'fournitureHorsContact' | 'soigneurEnCombat' | 'depecageEnCombat' | 'usageHorsCombat' }
  | { motif: 'consommableSansEffet'; qui: NomDeDonnee; objet: NomDeDonnee }
  | { motif: 'doseDejaPrise'; qui: NomDeDonnee; objet: NomDeDonnee; periode: PeriodeDeDose }
  | { motif: 'objetNonPorte' | 'mainOccupee' | 'motDePouvoirInconnu'; qui: NomDeDonnee; objet: NomDeDonnee }
  | { motif: 'objetHorsDeLaMainPrincipale'; qui: NomDeDonnee; objet: NomDeDonnee }
  | { motif: 'objetReserveAuxGroupes'; objet: NomDeDonnee; groupes: readonly string[] }
  | { motif: 'objetEnRecharge'; objet: NomDeDonnee; heures: number }
  | { motif: 'objetDepensePourLAventure'; objet: NomDeDonnee }
  | { motif: 'objetSansEntretien' | 'objetSansOccupant' | 'objetSansReaction'; objet: NomDeDonnee }
  | { motif: 'magieEndormie'; objet: NomDeDonnee; raison: CodexTarget | null }
  | { motif: 'consommableSansObjet'; qui: NomDeDonnee; objet: NomDeDonnee; sansObjet: RaisonSansObjet | FaitDeDureeDeMaladie }
  | { motif: 'prepDone' | 'allActed' | 'sceneHorsSituation' | 'roundJoue' | 'sceneResolue' | 'rallyHorsPhase' | 'rallyNobody' | 'aleaHorsRound' }
  | { motif: 'preparationRequise'; prerequis: PrerequisDeBataille }
  | { motif: 'postedCannot'; qui: readonly NomDeDonnee[]; action: NomDeDonnee }
  /** Ceux d'un camp qui n'ont pas de case où entrer en bataille. MyEdO/game#6102 */
  | { motif: 'combattantsSansPlace'; qui: readonly NomDeDonnee[] }
  | { motif: 'aucunPoste'; action: NomDeDonnee }
  | { motif: 'positionDejaRompue'; scene: NomDeDonnee }
  | { motif: 'aleaDejaPose'; alea: NomDeDonnee }
  | { motif: 'bourseDuHerosInsuffisante'; qui: NomDeDonnee; cout: Money }
  | { motif: 'aucuneSequence' | 'sequenceAuBilan' | 'reglageAbsent' | 'gesteAbsent' | 'gesteHorsDeSaRangee' | 'secondCoupImpose' | 'coupEngage' | 'chargeEngagee' }
  | { motif: 'pasAidant' | 'aidantPlusFort'; qui: NomDeDonnee; jeteur: NomDeDonnee }
  | { motif: 'tropDAidants'; jeteur: NomDeDonnee; n: number }
  | { motif: 'choixNonDeclare' | 'fenetreFermee' | 'choixHorsDeSaRangee' | 'choixFerme' | 'choixHorsBornes'
      | 'fenetreSansSortie' | 'fenetreSansValidation' }
  | { motif: 'abandonDemande' | 'abandonChoixEnCours' | 'abandonEntreDeuxTests' | 'armeDEnfoncementIndisponible' }
  | { motif: 'reglesALHote' | 'reglesVerrouilleesEnCombat' }
  | { motif: 'sansScene' | 'dialogueEnCours' | 'personneNePeutAgir' | 'niExplorationNiCombat' | 'combatTermine' | 'actionArmee'
      | 'aucunActif' | 'caseNonVoisine' | 'sansReceptionDuSaut' | 'passageMure' | 'simplePas' | 'franchissementNonOffert' }
  | { motif: 'pasLaMain' | 'doitSeDesengager' | 'surLaParoi' | 'mainsPrises' | 'paroiTropDifficile' | 'sommetInaccessible' | 'arriveeOccupee' | 'sauteurPasDebout'
      | 'meneurPasDebout'; qui: NomDeDonnee }
  | { motif: 'piedATerreRequis'; action: { id: string } }
  | { motif: 'mouvementInsuffisant'; qui: NomDeDonnee; cout: number; echelle?: Echelle; geste: 'grimper' | 'enjamber' | 'sauter' | 'seSuspendre' | 'franchirLeGouffre' }
  | { motif: 'testSansAction'; qui: NomDeDonnee; test: 'escalade' | 'chute' | 'saut' }
  | { motif: 'horsDePas' | 'formationAvantLeCombat' | 'herosVivantAttendu' | 'meneurEnCombat' | 'sautHorsDeLaCaseDuGroupe'
      | 'aucunSautVersLaCase' | 'accesHorsDePortee' | 'accesDejaOuvert' | 'corpsDansLaPorte' | 'porteVerrouillee' | 'porteSansVerrou' }
  | { motif: 'autreEtage'; etage: number }
  | { motif: 'tempsEnRounds' | 'tempsParLeTour' | 'dureeNonEntiere' }
  | { motif: 'planEnCombat' | 'tirageEnAttente' | 'echoppesSansObjet' }
  | { motif: 'achatNonOffert' | 'achatSansEffet'; qui: NomDeDonnee }
  | { motif: 'pxDeLaPremiereEtape'; etape: NomDeDonnee; px: number }
  | { motif: 'actionDExploration' | 'sansPlaceLibre' | 'placeHorsDeLAbord' | 'apportsHorsBourse' | 'fouilleHorsExploration'
      | 'horsPiece' | 'testHorsExploration' }
  | { motif: 'actionHorsDePortee'; action: NomDeDonnee }
  | { motif: 'aucunChemin'; x: number; y: number; etage: number | null }
  | { motif: 'figurantMuet'; qui: NomDeDonnee }
  | { motif: 'refuseDInteragir'; qui: NomDeDonnee; psychologie?: { id: string }; source?: NomDeDonnee }
  | { motif: 'propInerte' | 'toutTrouve'; objet: NomDeDonnee | null }
  | { motif: 'modificateurDuSite' | 'poursuivantsASemer' | 'fouilleEnCours' | 'horsSite' | 'autreSite' | 'autreRangee' | 'horsPiste'
      | 'fouilleClose' | 'semaineDeVisitePassee' | 'defensesAFranchir' | 'personneAuPoste' | 'sansGarde' | 'aucunCombattant' | 'siteDejaOuvert' | 'tableDeSitesInconnue' | 'siteSansBataille' }
  | { motif: 'fouilleAbsente'; rangee: NomDeDonnee }
  | { motif: 'horsDEtat'; qui: NomDeDonnee }
  | { motif: 'ecranDuLieuFerme' | 'chambrePleine' | 'piecesDejaRecoltees' | 'equipageComplet' | 'vivresSansSuivi' }
  | { motif: 'pointSansScene'; lieu: NomDeDonnee }
  | { motif: 'fretInsuffisant'; cargo: { id: string }; n: number; stock: number }
  | { motif: 'lieuHorsCarte' | 'routeAbsente' | 'departEnCombat' | 'deplacementParOrdre' | 'routeASensUnique'
      | 'destinationInconnue' | 'portBloque' }
  | { motif: 'posteNonTenu'; poste: { id: string } }
  /** Ce qui ferme le rang de lieutenant à un membre (`noyau/lieutenantsFlow.ts`). MyEdO/game#7875 */
  | { motif: 'dejaChef' | 'dejaLieutenant' | 'sansRang'; qui: NomDeDonnee }
  | { motif: 'lieutenantsAuComplet'; max: number }
  | { motif: 'deploiementClos' }
  | { motif: 'horsDuDeploiement'; qui: NomDeDonnee }
  | { motif: 'pasAssezDeBatailles'; qui: NomDeDonnee; batailles: number }
  | { motif: 'aucunTour' | 'campagneFinie' | 'tourRevele' | 'ordreNonOffert' | 'horsDuCamp' | 'tourApresLeCombat' | 'groupeEnScene' | 'sansRencontre'
      | 'autreRencontre' | 'autresCompagnies' | 'autresMembres' | 'autrePossession'
      | 'lieuOccupe' | 'partieNonAttendue' | 'partieIllisible' | 'horsDeSaPlage' | 'lieuChange' }
  | { motif: 'compagnieEnRoute' | 'eclaireurEnRoute' | 'eclaireurSeul' | 'compagnieOccupee' | 'compagnieSansVivant' | 'compagnieHorsCarte' | 'compagnieHorsDesLieux' | 'horsAgglomeration'
      | 'compagnieVaincue' | 'sansEclaireur' | 'retenueAuTravail' | 'lieuNonCommande' | 'chefAbsent' | 'sansTroupe' | 'devantLaPlace' | 'enfermee' | 'nAssiegePas' | 'navireLoinDeLaCompagnie'; compagnie: NomDeDonnee }
  /** Ce qui ferme un geste d'un héros au conseil d'une ville (`noyau/siegerEnVille.ts`). MyEdO/game#7769 */
  | { motif: 'sansConseil' | 'sansAffaire' | 'voixSansPrise' | 'voixAcquise' | 'voixHostile' | 'voixIncorruptible' | 'salleAcquise' | 'sansVoixAuConseil' | 'dejaAuConseil' | 'siegeFerme' | 'electionOuverte' | 'propositionRecente' }
  /** Ce qui ferme un chantier au lieu que l'on tient (`noyau/chantierDuLieu.ts`). MyEdO/game#6075 */
  | { motif: 'chantierOuvert' | import('./constructions').EmpechementDeBatir }
  /** Ce qui ferme un geste sur un captif de guerre (`noyau/sortDesCaptifs.ts`). MyEdO/game#7707 */
  | { motif: 'captifHorsDePortee' | 'ranconDemandee' | 'sansRancon' | 'captifSansDelit' | 'captifFidele' | 'essaiRecent' | 'echangeInegal' | 'captifDUnJoueur' | 'captifDesAutres' | 'lieuSansGuet' | 'siensSansArgent' | 'captifARegler' }
  /** Ce qui ferme un geste envers un chef (`noyau/chefs.ts`). MyEdO/game#7711 */
  | { motif: 'sansInterlocuteur' | 'dejaParle' | 'dejaOffert' | 'estimeTropBasse' | 'campHostile' | 'sansHommesADonner' | 'sonPropreCamp' | 'chefLoyal' | 'chefRival' | 'sansCamp' | 'posteSuperieurTenu' }
  /** Ce qui ferme un geste envers une compagnie franche (`noyau/compagniesFranches.ts`). MyEdO/game#7860 */
  | { motif: 'dejaLouee' | 'contratEnCours' | 'licenceRefusee' | 'pasDesSiens' | 'capitaineEnPlace' }
  | { motif: 'serviceTropCourt'; n: number }
  /** Ce qui ferme un accord entre factions (`noyau/accords.ts`). MyEdO/game#7712 */
  | { motif: 'neTraitePas' | 'horsLaLoi' | 'dejaLies' | 'sertUnAutre' | 'tropFaible' | 'nulAMarier' | 'dejaEnPaix' | 'refusRecent' | 'dejaPropose' | 'sansProposition' | 'dejaBienVu' | 'sansAccord' | 'rienADevoir'
      | 'dejaVerse' | 'neSeDemandePas' | 'sansEnnemi' | 'tientDejaUnLieu' | 'sansFiefARemettre' | 'mariageIndissoluble' | 'accordATerme' | 'accordTropNeuf' | 'duEnRetard' | 'cadeauRecent' | 'sansRefus' | 'serviceDejaDu' | 'dejaDesSiens' }
  /** Ce qui ferme un geste du siège d'une place (`noyau/siegesDuTour.ts`). MyEdO/game#7708 */
  | { motif: 'sansFactionQuiPrenne' | 'garnisonCommandee' | 'neFaitPasDePrisonniers' | 'sommationRecente' | 'placeLibre' | 'conditionRefusee' | 'placeAffamee' }
  | { motif: 'placeFermee' | 'lieuEnVue'; lieu: NomDeDonnee }
  | { motif: 'approcheFaite'; compagnie: NomDeDonnee; lieu: NomDeDonnee }
  | { motif: 'statutTropBas'; statut: Status }
  | { motif: 'siegeDUneAutreClasse'; classes: readonly string[] }
  | { motif: 'affectationVide' | 'miliceAuLieu' | 'guetNonCommande' | 'posteTenu' | 'sansPoste' | 'travailAuLieu' | 'lieuOuvert' | 'horsDeLaColonie' | 'habitantsCalmes' | 'dejaIndemnises' }
  | { motif: 'travailFini'; travail: { id: string } }
  | { motif: 'equipeComplete'; travail: { id: string }; places: number }
  | { motif: 'posteRefuseDeServir'; poste: PosteDuLieu }
  | { motif: 'hommesManquants'; hommes: number }
  | { motif: 'compagnieDUnJoueur' }
  | { motif: 'compagnieDUnSiege'; compagnie: NomDeDonnee; siege: NomDeDonnee }
  | { motif: 'allureRefusee'; heures: number; max: number }
  | { motif: 'ordresAttendus' | 'siegeDistant'; sieges: readonly NomDeDonnee[] }
  | { motif: 'dureeDuTourNonEntiere'; duree: number }
  | { motif: 'delaiDOubliNonEntier'; oubli: number }
  | { motif: 'paliersDeVictoireNonCroissants'; rapports: readonly number[] };
/** Le refus nommé d'une ligne non tentable (`RollLineBase.refus`, `ligneSansJet`). */
export type RefusNonTentable = Extract<RaisonDuRefus, { motif: 'nonTentable' }>;

/** Un fait des lignes de grappin d'un abordage (`noyau/grappins.ts`), noms tels que le groupe les connaît à sa naissance
 *  (`nomDe`) : l'ennemi qui `tient` sa ligne, la `coque` halée de `rangees` ou `retenue` par `refus`, les coques `reunies`,
 *  la corde `rompue`, l'`echappee` du groupe. MSRC 43 l.68-70 ; EDO 80 l.17 */
export type FaitDuGrappin =
  | { genre: 'tient' | 'rompue'; nom: PlayerText }
  | { genre: 'halage'; coque: PlayerText; rangees: number }
  | { genre: 'retenue'; coque: NomDeDonnee; refus: RaisonDuRefusDePose }
  | { genre: 'reunies'; coque: PlayerText }
  | { genre: 'echappee' };

/** Un Test étendu mené par un porteur nommé. LDB 62 l.333 ; CRB 086 l.296 ; LDB 21 l.25 ; LDB 10 l.182 ; LDB 46 l.131-135 ;
 *  LDB 23 l.76, l.100 */
type EtenduMene = 'recharge' | 'rechargeEnActions' | 'peur' | 'chirurgie' | 'reeducation' | 'focalisation' | 'ouvrage';
/** Un Test étendu tenté par une équipe, un équipage ou le groupe. LDB 46 l.163 ; LDB 12 l.174 ; MDG 67 l.27, l.69, MDG 70 l.66 ;
 *  MDG 73 l.45 ; EDOC 053 l.35 ; MDG 56 l.21 */
type EtenduCollectif = 'dissipation' | 'scene' | 'degagement' | 'evasion' | 'extermination' | 'activite' | 'reparation' | 'foyer' | 'ancre';
/** Les Tests étendus dont le cumul se rompt : ceux que le cœur 5e mène, et le Test de scène à ses tentatives épuisées.
 *  CRB 076 l.113 ; CRB 038 l.88, l.142 ; CRB 086 l.296 ; CRB 048 l.98-127 ; MDG 80 l.11-23 ; MDG 67 l.27, l.69, MDG 70 l.66 ;
 *  MDG 73 l.45 ; EDOC 053 l.35 ; MDG 56 l.21, l.149 */
type EtenduRompu = 'peur' | 'reeducation' | 'dissipation' | 'ouvrage' | 'scene' | 'degagement' | 'evasion' | 'extermination' | 'activite' | 'reparation' | 'foyer' | 'ancre';
/** Les Tests étendus dont l'achèvement se dit par le fait de sa conséquence, jamais par l'entrée. LDB 21 l.25 ; LDB 23 l.100 ;
 *  MDG 67 l.27 */
export type EtenduAcheveParUnFait = 'peur' | 'ouvrage' | 'degagement';

type CumulDeLEtendu = { objet: PlayerText; cumul: number; cible: number };

/** Une entrée du journal du noyau : une donnée que chaque hôte rédige (#4574). `ligne` : texte déjà rédigé par le
 *  noyau, stock à résorber (#4574), avec le ton et l'icône AUTHORÉS de sa ligne. `fait` : ce qu'une op a fait, sans
 *  phrase ; `nom`, le nom de sa cible tel que le groupe le connaît à sa naissance (`nomDe`) ; `source`, ce qui applique son
 *  lot (`SourceDuFait`). `donnee` : une entrée de donnée désignée par son id, que l'hôte rédige depuis la donnée. `jet`,
 *  `opposition`, `de` : un dé qu'aucune fenêtre n'a montré, dont le journal est la seule surface. `dePose` : le dé `des` que
 *  le joueur a posé à `roll`, son total naturel. `testDEquipage` : le total `dr` d'un Test d'équipage qu'aucune fenêtre n'a
 *  montré, et son verdict (MDG 72 l.9). `coup` : ce qu'un coup a
 *  fait. `incantation`, `focalisation` : l'issue d'un jet de magie, `sort` désigné par son id. `fiasco` : un tirage
 *  d'Incantation Imparfaite ou de Colère des dieux. `critique` : la Blessure critique d'un combattant. `critiqueDeNavire` : un Critique de coque.
 *  `critiqueDeStructure` : un Critique de Structure. `effondrementDeStructure` : l'Effondrement d'une Structure, `structure`
 *  son nom tel que le groupe le connaît (`nomDe`). `chuteDeLaPasserelle` : un occupant perd l'appui de la passerelle effondrée,
 *  `nom` le sien (`nomDe`), `sansSurface` quand rien de praticable n'est dessous, `enVol` quand il la quitte en volant, sans
 *  chute (LDB 85 l.433-435). `pieceTombee` : une pièce tombe de sa Structure, hors service (AA 77 l.33, l.35). `tour` : un fait du tour de campagne.
 *  `etendu` : le Round d'un Test étendu `test`, son `cumul` après le Round vers sa `cible`, atteint à `cumul >= cible`,
 *  rompu sous `echoue` ; `objet` ce qu'il vise et `porteur` qui le mène, tels que le groupe les connaît à sa naissance.
 *  LDB 12 l.174 ; CRB 076 l.111-113 ; `mefiance` : le marchand qui se méfie de la monnaie du groupe, `marchand` son nom tel que
 *  le groupe le connaît. LDB 59 l.43 ; `qualiteJugee` : la qualité qu'un évaluateur
 *  juge à un lot, `evaluateur`, `lot` et `qualite` tels que le groupe les connaît à sa naissance. MSRC 40 l.93 ;
 *  `sansObjet` : une op, un Effet, un événement ou une étape resté sans objet sur son sujet `nom`, et sa `raison`.
 *  `refus` : un geste, un Test ou une étape de flux qui n'a pas lieu, et sa `raison`.
 *  `consequencePerdue` : la conséquence de `source` non appliquée parce que ce qu'elle visait, la cible ou le navire
 *  (`absent`), n'est pas en jeu. `narration` : une prose d'auteur de la donnée, dite telle quelle, `nombre` le nombre
 *  tiré qu'elle annonce. `zone` : une zone de bataille posée ou dissipée. `geste` : un geste joué (`GesteJoue`). `jalon` : la
 *  phase qu'un flux ouvre, titre ou clôt (`JalonDeFlux`). `etapeDuSort` : une étape du déroulé d'un Sort
 *  (`EtapeDuSort`). `lotDeDes` : les dés du monde tombés ensemble à l'ouverture d'un étal ou d'une transaction, titrée `libelle`, chacun ce qu'il décide. `usageDeSeance` : l'usage de séance de l'entité `source`, pris par son porteur `nom`. CRB 021 l.514, l.652, l.740 ; `piste` : une piste que le groupe suit (`Piste`). */
export type EntreeDuJournal = HabitCommun & (
  | { sorte: 'fait'; fait: FaitApplique; nom: PlayerText; source?: SourceDuFait }
  | { sorte: 'donnee'; cible: CodexTarget; detail?: DetailDeDonnee }
  | { sorte: 'jet'; camp: CampDuJet; reussi: boolean; contexte?: ContexteDuJet }
  | { sorte: 'opposition'; attaquant: CampOppose; defenseur: CampOppose; vainqueur: VainqueurOppose }
  | { sorte: 'de'; nom: PlayerText | null; libelle?: PlayerText; roll: number; total: number; unite?: string; seuil?: SeuilDeSauvegarde }
  | { sorte: 'dePose'; nom: PlayerText | null; des: Pick<DiceSpec, 'n' | 'sides'>; chacunSous?: number; roll: number }
  | { sorte: 'lotDeDes'; libelle: PlayerText; des: readonly { libelle: PlayerText; roll: number; total: number }[] }
  | { sorte: 'usageDeSeance'; nom: PlayerText; source: SourceDUsage }
  /** Les tirages `entrees` tombés d'office pour bâtir `qui`, `null` tant qu'aucun nom ne l'a désigné. MyEdO/game#7529 */
  | { sorte: 'tirages'; qui: PlayerText | null; entrees: readonly EntreeDuJournal[] }
  | { sorte: 'testDEquipage'; libelle: PlayerText; dr: number; reussi: boolean }
  | Coup
  | { sorte: 'incantation'; lanceur: PlayerText; sort: { id: string }; issue: IssueDeLIncantation }
  | { sorte: 'focalisation'; lanceur: PlayerText; sort: { id: string }; issue: IssueDeLaFocalisation }
  | { sorte: 'fiasco'; tirage: TirageDeFiasco }
  | { sorte: 'revelation'; revele: FaitRevele }
  | { sorte: 'plaie'; issue: 'infectee' | 'pansee' | 'traitee' | 'persiste' | 'nonSoignee'; nom: PlayerText }
  | { sorte: 'critique'; critique: CritiqueDuCombattant }
  | { sorte: 'critiqueDeNavire'; critique: CritiqueDuNavire }
  | { sorte: 'critiqueDeStructure'; critique: CritiqueDeStructure }
  | { sorte: 'tour'; fait: FaitDuTour }
  | { sorte: 'grappin'; fait: FaitDuGrappin }
  | { sorte: 'effondrementDeStructure'; structure: PlayerText }
  | { sorte: 'chuteDeLaPasserelle'; nom: PlayerText; sansSurface: boolean; enVol: boolean }
  | { sorte: 'pieceTombee'; nom: PlayerText }
  | ({ sorte: 'etendu'; test: EtenduMene; porteur: PlayerText; echoue?: never } & CumulDeLEtendu)
  | ({ sorte: 'etendu'; test: EtenduCollectif; echoue?: never } & CumulDeLEtendu)
  | ({ sorte: 'etendu'; test: Extract<EtenduRompu, EtenduMene>; porteur: PlayerText; echoue: true } & CumulDeLEtendu)
  | ({ sorte: 'etendu'; test: Extract<EtenduRompu, EtenduCollectif>; echoue: true } & CumulDeLEtendu)
  /** Le Test secret que `nom` a jeté : ce qu'il teste, sans dé ni issue. LDB 23 l.116 ; CRB 048 l.90 */
  | { sorte: 'jetCache'; nom: PlayerText; test: TestDesigne }
  | { sorte: 'mefiance'; marchand: PlayerText }
  | { sorte: 'recolteVide'; preneur: PlayerText }
  /** Le repas que le Talent de `porteur` donne aux `siens`, et à lui s'il en est `nourri`. LDB 10 l.860, l.911 */
  | { sorte: 'repasDuTalent'; porteur: PlayerText; nourri: boolean; siens: readonly PlayerText[] }
  /** L'allié `allie` de `nom` disparu. Lustria 83 l.116 */
  | { sorte: 'alliePerdu'; nom: PlayerText; allie: PlayerText }
  /** Le secret que `nom`, prétiré, prend à son engagement. EDOC 145 l.508 */
  | { sorte: 'secret'; nom: PlayerText; secret: PlayerText }
  | { sorte: 'ravitaillementEchange'; lieu: PlayerText; n: number }
  /** Une région que Morrslieb corrompt, de la nature `nature`, ou l'`effet` qu'elle en tire. VDM 85 l.29-35 */
  | { sorte: 'corruptionDeRegion'; region: PlayerText; nature: PlayerText; effet?: PlayerText }
  /** Un enfant que conçoivent `mere` et `pere`, ou qui leur naît, de son `sexe`. LDB 43 l.50 */
  | { sorte: 'enfant'; mere: PlayerText; pere: PlayerText; sexe?: Sexe }
  /** Un état tenu par un lieu qui change (`EtatDeJeu.ruinesAnnoncees`, `blocus`, `guetRenforce`, `jungle`) ; `n`, les Déforestations encore
   *  dues. Lustria 87 l.15, l.75, l.91 */
  | { sorte: 'etatDuLieu'; etat: EtatDuLieuJournalise; lieu: PlayerText; n?: number }
  /** Une Faveur du héros `nom` envers `owedTo`, de niveau `niveau` : contractée par lui, ou acquise et due à lui
   *  (`grantFavor`), acquittée (`acquitterLaFaveur`), rabaissée au niveau `niveau` (`rabaisserLaFaveur`), avancée à
   *  `progress` Activités consécutives sur `required`, ou rompue (`breakFavor`), `statut` le Statut où l'Échelon perdu le
   *  ramène. LDB 23 l.137-149 ; Lustria 87 l.83 ; ADE3 16 l.31 ; CRB 048 l.206 */
  | { sorte: 'faveur'; issue: 'contractee' | 'acquise' | 'acquittee' | 'rabaissee'; nom: PlayerText; niveau: FavorLevel; owedTo: PlayerText }
  | { sorte: 'faveur'; issue: 'avancee'; nom: PlayerText; niveau: FavorLevel; owedTo: PlayerText; progress: number; required: number }
  | { sorte: 'faveur'; issue: 'rompue'; nom: PlayerText; niveau: FavorLevel; owedTo: PlayerText; statut?: Status }
  | { sorte: 'qualiteJugee'; evaluateur: PlayerText; lot: PlayerText; qualite: PlayerText }
  /** Soignant et patient connus du groupe au moment de l'acte. Opération simple (CRB 038 l.88),
   *  perte du cumul (LDB 12 l.170-174). */
  | { sorte: 'chirurgie'; phase: 'operation'; soignant: PlayerText; patient: PlayerText; reussie: boolean }
  | { sorte: 'chirurgie'; phase: 'interruption'; soignant: PlayerText }
  | { sorte: 'sansObjet'; nom: PlayerText; raison: RaisonSansObjet }
  /** Le fait sur `nom` qui n'est posé qu'à son `echeance`. LDB 23 l.166-170, l.180, l.189, l.226-232 ; CRB 048 l.188 ;
   *  Middenheim 38 p.115 ; SWC 06 l.85 */
  | { sorte: 'differe'; echeance: EcheanceDuFait; fait: FaitApplique; nom: PlayerText; source?: SourceDuFait }
  | { sorte: 'refus'; raison: RaisonDuRefus }
  /** Les runes de `objet` s'endorment, ou se réveillent (`null`). DPG 33 l.37, l.43 */
  | { sorte: 'sommeilDeRune'; objet: PlayerText; sommeil: SommeilDeRune | null }
  | { sorte: 'consequencePerdue'; source: SourceDuFait; absent: 'cible' | 'navire' | 'repos' }
  /** `acteur` : celui dont l'Activité d'interlude l'a écrite. MyEdO/game#7875 */
  | { sorte: 'narration'; texte: PlayerText; nombre?: number; acteur?: Designe }
  /** Ce que `acteur` a appris du monde, rien sans `faits`. LDB 23 l.108-124 ; CRB 048 l.180-182 ; MyEdO/game#7875 */
  | { sorte: 'nouvelles'; acteur: Designe; faits: Nouvelle[] }
  /** La pose d'une zone de bataille pour `rounds` Rounds, ou sa dissipation ; `zone`, son entité et son libellé (`sourceDuLot`) ;
   *  `bloqueLaVue`, une zone qui coupe les Lignes de vue. LDB 47 l.15, l.28 ; LDB 85 l.329 */
  | { sorte: 'zone'; zone: SourceDuFait; issue: 'posee'; duree?: { rounds: number } | { minutes: number }; bloqueLaVue?: true }
  | { sorte: 'zone'; zone: SourceDuFait; issue: 'dissipee' }
  /** La chute d'une zone qui attendait. LDB 48 l.137 */
  | { sorte: 'zone'; zone: SourceDuFait; issue: 'tombee' }
  /** Le déplacement d'une zone, `null` : sur place. VDM 10 l.79-97 ; LDB 48 l.137 */
  | { sorte: 'zone'; zone: SourceDuFait; issue: 'deplacee'; deplacement: { cap: Dir8; metres: number } | null }
  /** Le geste `geste` que joue `acteur`, `null` : le groupe. */
  | { sorte: 'geste'; acteur: Designe | null; geste: GesteJoue }
  | { sorte: 'etapeDuSort'; etape: EtapeDuSort }
  /** Le jalon `jalon` d'un flux : la phase qu'il ouvre, titre ou clôt. */
  | { sorte: 'jalon'; jalon: JalonDeFlux }
  /** Le mouvement `compte` d'un compteur de séquence. */
  | { sorte: 'compte'; compte: CompteDeFlux }
  /** La piste `piste` que le groupe suit. */
  | { sorte: 'piste'; piste: Piste }
);

/** Quand un fait différé se pose : à la clôture de l'interlude, à l'ouverture du prochain, à la prochaine Scène, dans `jours` jours
 *  ou dans `rounds` Rounds. */
export type EcheanceDuFait = 'cloture' | 'prochainInterlude' | 'prochaineScene' | { jours: number } | { rounds: number };

/** Ce que coûte une rumeur qui ne se donne pas. LRC 036 l.75 ; DSLF 066 l.13 */
export type ContreUneRumeur = 'paiement' | 'faveur';

/** Ce dont parle une rumeur qui voyage : un site à fouiller, les hommes en armes d'un lieu, ou l'objet `objet` que la compagnie `detenteur` détiendrait au
 *  lieu `lieu`. MyEdO/game#7128 ; MyEdO/game#7710 */
export type SujetDeRumeur = { site: Designe } | { garnison: Designe; hommes: number } | { objet: Designe; detenteur: Designe; lieu: Designe };

/** Une piste du groupe que le journal garde. */
export type Piste =
  /** revealClue, discreditClue */
  | { genre: 'indice'; issue: 'revele' | 'precise' | 'reactive' | 'ecarte'; indice: Designe }
  /** `milieu` : ce que la contrebande y fait de ces biens. MSRC 40 l.176 ; Salzenmund 71 l.98-113 */
  | { genre: 'rumeur'; biens: readonly CodexTarget[]; lieu: Designe; milieu?: 'demande' | 'offre' }
  /** La rumeur qui voyage que le groupe apprend, née au lieu `neeA`, absent : en chemin. EDOC 053 l.23-27 ; MyEdO/game#7128 */
  | { genre: 'oui-dire'; sujet: SujetDeRumeur; neeA?: Designe }
  /** Il ne reste rien au site `site`, contre ce qu'on en disait. Lustria 84 l.11 */
  | { genre: 'rumeur-dementie'; site: Designe }
  /** setObjective, poserAmbition ; CRB 101 l.5 */
  | { genre: 'objectif'; issue: 'pose' | 'accompli' | 'echoue' | 'revele'; objectif: Designe; porteur?: Designe }
  /** Ce que le héros sorti laisse au prochain de son joueur. LDB 06 l.482 ; DPG 22 l.73 */
  | { genre: 'succession'; sortie: 'retraite' | 'mort'; heros: Designe; px: number };

/** L'entrée de la piste `piste`. */
export const entreeDePiste = (piste: Piste): EntreeDuJournal => ({ sorte: 'piste', piste });

/** Le moyen d'un départ en voyage : un mode de voyage, à son allure en selle ; ou un navire, sur le fleuve, en vol, ou en mer, `jours`
 *  la durée d'une traversée rapide. MDG 78 l.21-37 */
export type MoyenDuDepart =
  | { mode: TravelMode; allure?: Allure }
  | { navire: Designe; eaux: Extract<ProcedureDeVoie, 'fleuve' | 'air'> }
  | { navire: Designe; eaux: Extract<ProcedureDeVoie, 'mer'>; jours?: number };

/** Un jalon de flux, par flux et moment fermés ; lieux, navires, armées, joueurs et rescapés désignés, une Scène de bataille
 *  par sa donnée, les nombres bruts. Corruption : LDB 19 l.29 ; LDB 19 l.70 */
export type JalonDeFlux =
  | { flux: 'combat'; moment: 'ouverture' }
  | { flux: 'combat'; moment: 'round'; round: number }
  | { flux: 'combat'; moment: 'cloture'; issue: IssueDuCamp; camps?: readonly IssueDUnCamp[] }
  /** `camp` et `avec` s'allient, ou rompent. MyEdO/game#5275 */
  | { flux: 'combat'; moment: 'alliance' | 'rupture'; camp: CampDesigne; avec: readonly CampDesigne[] }
  /** L'évènement `nom` que la bataille connaît, et sa phrase. MyEdO/game#5215 */
  | { flux: 'combat'; moment: 'evenement'; nom: string; texte: string }
  /** L'entrée de la réserve d'un camp. MyEdO/game#5215 */
  | { flux: 'combat'; moment: 'reserve'; camp: CampDesigne; membres: readonly Designe[] }
  /** Ce que la partie garde du combat clos, hors de son journal : ses adversaires par nom, les morts et les hors de combat
   *  du camp du groupe. MyEdO/game#7558 */
  | { flux: 'combat'; moment: 'bilan'; issue: IssueDuCamp; camps?: readonly IssueDUnCamp[]; adversaires: readonly { nom: string; nombre: number }[]; morts: readonly Designe[]; horsDeCombat: readonly Designe[] }
  | { flux: 'interlude'; moment: 'ouverture'; semaines: number }
  | { flux: 'repos'; moment: 'ouverture'; jours: number }
  | { flux: 'voyage'; moment: 'depart'; vers: Designe; distance: Distance; moyen: MoyenDuDepart }
  | { flux: 'voyage'; moment: 'reprise' }
  /** LDB 51 l.215 */
  | { flux: 'voyage'; moment: 'retard' }
  | { flux: 'voyage'; moment: 'rencontreInevitable'; rencontre: Designe }
  | { flux: 'voyage'; moment: 'interruption'; vers: Designe; rapide?: true }
  | { flux: 'voyage'; moment: 'arrivee'; lieu: Designe; eaux?: Extract<ProcedureDeVoie, 'fleuve' | 'air'> }
  | { flux: 'voyage'; moment: 'arrivee'; lieu: Designe; eaux: Extract<ProcedureDeVoie, 'mer'>; jours?: number }
  /** EER 014 l.109 */
  | { flux: 'voyage'; moment: 'ecrasement'; lieu: Designe | null }
  | { flux: 'naufrage'; moment: 'ouverture' }
  | { flux: 'naufrage'; moment: 'cloture'; rescapes: readonly Designe[]; rivage: Designe }
  | { flux: 'poursuite'; moment: 'ouverture'; role: RoleDansLaPoursuite; distance: number; evasion: number }
  /** CRB 032 l.79-126 */
  | { flux: 'poursuite'; moment: 'ouverture'; role: RoleDansLaPoursuite; parObstacles: true }
  | { flux: 'poursuite'; moment: 'ouverture'; enMer: true; distance: number; evasion: number }
  | { flux: 'poursuite'; moment: 'cloture'; role: RoleDansLaPoursuite; issue: IssueDePoursuite }
  | { flux: 'poursuite'; moment: 'cloture'; enMer: true; issue: Exclude<IssueDePoursuite, 'abandon'> }
  | { flux: 'sequence'; moment: 'borne'; tours: number }
  /** VDM 21 l.154-166 */
  | { flux: 'prisme'; moment: 'pose'; de: { id: string }; vers: { id: string } }
  | { flux: 'jeuDeTaverne'; moment: 'arret'; cause: 'sousLaTable'; joueur: Designe }
  | { flux: 'jeuDeTaverne'; moment: 'arret'; cause: 'plusDeMiseur' }
  | { flux: 'jeuDeTaverne'; moment: 'potVide' }
  | { flux: 'jeuDeTaverne'; moment: 'cloture'; jeu: CodexTarget; joueur: Designe; adversaire: Designe; resultat: TavernGameResult; abandon?: true;
      partie: { forme: 'pot'; mise: number } | { forme: 'torchon' | 'equipe' | 'camps' | 'volee' | 'etendu' } | { forme: 'oppose'; departage?: { mien: number; sien: number } } }
  | { flux: 'tourbillon'; moment: 'ouverture'; tourbillon: Designe; cible: number }
  | { flux: 'detroit'; moment: 'courant'; detroit: Designe; milles: number }
  | { flux: 'sceneDeBataille'; moment: 'ouverture'; scene: CodexTarget }
  | { flux: 'sceneDeBataille'; moment: 'cloture'; scene: CodexTarget; issue: 'victoire'; touches: number; neutralises: number }
  | { flux: 'sceneDeBataille'; moment: 'cloture'; scene: CodexTarget; issue: 'defaite'; touches: number }
  | { flux: 'batailleDeMasse'; moment: 'cloture'; issue: IssueDeLaBataille; allie: Designe; ennemi: Designe; detruite: boolean }
  | { flux: 'corruption'; moment: 'ouverture'; porteur: Designe; test: 'exposition'; niveau: ExposureLevel }
  | { flux: 'corruption'; moment: 'ouverture'; porteur: Designe; test: 'seuil'; sujet: SujetDuCamp };

/** L'entrée du Test secret `test` que `nom` a jeté. LDB 23 l.116 ; CRB 048 l.90 */
export const entreeDuJetCache = (nom: PlayerText, test: TestDesigne): EntreeDuJournal => ({ sorte: 'jetCache', nom, test });

/** L'entrée du jalon de flux `jalon`. */
export const entreeDeJalon = (jalon: JalonDeFlux): EntreeDuJournal => ({ sorte: 'jalon', jalon });

/** L'effet chiffré qu'une issue de bataille a appliqué, son camp résolu. ADE II 28 l.9-54, ADE II 29 l.3-116 */
export type EffetDeBataille = Omit<BattleOutcome, 'echelle' | 'side'> & (
  | { target: Extract<BattleOutcomeTarget, 'might' | 'startMight'>; side: Equipe }
  | { target: BattleTestModPool }
);

/** Ce que dit le lancer au pot quand la clôture ne dit aucun mouvement. NADJ 55 l.7 */
export type IssueAnnoncee = Omit<SequencePotOutcome, 'wins' | 'takes'>;

type ResolueEnBataille = { scene: CodexTarget } | { activite: CodexTarget };

type EffetsDeLaResolution =
  | { effets: readonly [EffetDeBataille, ...EffetDeBataille[]] }
  | { effets: readonly []; reussie: boolean };

/** Le mouvement d'un compteur de séquence, par flux et sujet fermés ; joueurs, côtés et lanceurs désignés, scènes,
 *  activités et jeux par leur donnée, les nombres bruts, l'argent en sous de cuivre. Un total courant n'y figure que
 *  là où aucune surface ne le montre, ou là où un écran validé le montre au journal. */
export type CompteDeFlux =
  /** Les points de Mouvement `m` que l'équipage gagne pour la journée. MDG 61 l.58-68 */
  | { flux: 'voyage'; quoi: 'rythmeForce'; m: number }
  /** Les `minutes` de travaux qui passent. MDG 69 l.7 ; MDG 79 l.173 ; MSRC 31 l.11 */
  | { flux: 'voyage'; quoi: 'travaux'; minutes: number }
  /** Le bonus au prochain Test que valent à `par` ses échecs à apprendre `talent`. LDB 23 l.70 */
  | { flux: 'interlude'; quoi: 'apprentissageRate'; par: Designe; talent: RefDesignee; bonus: number }
  /** Les points de pourcentage que la recherche de `par` ajoute aux Tests de Disponibilité. LDB 59 l.50 */
  | { flux: 'marche'; quoi: 'disponibilite'; par: Designe; pct: number }
  /** L'altération du marché d'un port (`alterLeMarche`). MDG 79 l.171, l.174, l.177, l.181 */
  | { flux: 'marche'; quoi: 'penurie' | 'saturation'; port: Designe }
  | { flux: 'marche'; quoi: 'offre'; cargaison: CodexTarget; enc: number; remisePct: number }
  | { flux: 'marche'; quoi: 'demande'; cargaison: CodexTarget; port: Designe; delta: number; jours: number }
  /** L'Avantage de fin de Round du `camp` le plus nombreux, `pris` à la réserve du camp `faible` ou gagné ; `reserve` et `reste`,
   *  les leurs après lui. AA 84 l.43 */
  | { flux: 'combat'; quoi: 'domination'; camp: CampDesigne; faible: CampDesigne; pris: boolean; reserve: number; reste: number }
  /** Les marins de `navire` encore en réserve après une vague d'abordage. MDG 79 l.62, l.68 */
  | { flux: 'combat'; quoi: 'reserveDAbordage'; navire: Designe; restant: number }
  /** Le Round où le groupe inflige `degats` à `porte`, à qui il en reste `reste` ; 0, elle cède. EDO 80 l.11-17 */
  | { flux: 'enfoncement'; porte: PlayerText; degats: number; reste: number }
  /** LDB 15 l.93, l.100-102 */
  | { flux: 'poursuite'; quoi: 'manche'; manche: number; ecart: number; distance: number; evasion: number }
  | { flux: 'poursuite'; quoi: 'recalcul'; sans: Designe; ecart: number; distance: number; evasion: number }
  /** L'écart de chaque poursuivi à son poursuivant le plus proche au bout du Round `round`. AA 83 l.7, l.42 */
  | { flux: 'poursuite'; quoi: 'distances'; round: number; evasion: number; distances: readonly { qui: Designe; distance: number }[] }
  /** AA 83 l.85 */
  | { flux: 'poursuite'; quoi: 'casse'; unites: number }
  /** CRB 032 l.89-106 */
  | { flux: 'poursuite'; quoi: 'facteurs'; facteurs: readonly FacteurDePoursuite[]; requis: number; coureurs: number }
  | { flux: 'poursuite'; quoi: 'obstacles'; franchis: number; requis: number; coureurs: number }
  /** MDG 65 l.3-19 */
  | { flux: 'poursuite'; quoi: 'manche'; enMer: true; ecart: number }
  /** ADE II 26-29 */
  | ({ flux: 'batailleDeMasse'; quoi: 'resolution'; enchaine: readonly CodexTarget[] } & ResolueEnBataille & EffetsDeLaResolution)
  | { flux: 'batailleDeMasse'; quoi: 'choc'; round: number; pertes: Readonly<Record<Equipe, number>> }
  /** ADE II 29 l.52-54 */
  | { flux: 'batailleDeMasse'; quoi: 'tenue'; scene: CodexTarget; effets: readonly EffetDeBataille[] }
  | { flux: 'batailleDeMasse'; quoi: 'tenue'; scene: CodexTarget; effets: readonly EffetDeBataille[]; bonus: number }
  | { flux: 'batailleDeMasse'; quoi: 'rupture'; scene: CodexTarget; pointDeRupture: number; seuil: number }
  /** NADJ 54-69 */
  | { flux: 'jeuDeTaverne'; quoi: 'touche'; lanceur: Designe; rangee: PlayerText; points: number; dr: number }
  | { flux: 'jeuDeTaverne'; quoi: 'tour'; jeu: CodexTarget; tour: number; dr: Readonly<TavernRoundOutcome['dr']> }
  | { flux: 'jeuDeTaverne'; quoi: 'tour'; jeu: CodexTarget; tour: number; dr: Readonly<TavernRoundOutcome['dr']>; but: Extract<CampDeTaverne, 'joueur'> }
  | { flux: 'jeuDeTaverne'; quoi: 'tour'; jeu: CodexTarget; tour: number; dr: Readonly<TavernRoundOutcome['dr']>; but: Extract<CampDeTaverne, 'adversaire'>; adversaire: Designe }
  | { flux: 'jeuDeTaverne'; quoi: 'lancer'; lanceur: Designe; gain: number }
  | { flux: 'jeuDeTaverne'; quoi: 'lancer'; lanceur: Designe; depasse: number }
  | { flux: 'jeuDeTaverne'; quoi: 'prises'; jeu: CodexTarget; prises: Readonly<Record<CampDeTaverne, { cote: Designe; prises: number; critique?: true }>> }
  | { flux: 'jeuDeTaverne'; quoi: 'gorgee' | 'sansMise'; joueur: Designe }
  | { flux: 'jeuDeTaverne'; quoi: 'chouette'; joueur: Designe; dr: number }
  /** NADJ 64 l.7 */
  | { flux: 'jeuDeTaverne'; quoi: 'sanction'; jeu: CodexTarget; lanceur: Designe }
  | { flux: 'jeuDeTaverne'; quoi: 'balayage'; jeu: CodexTarget; sobres: Readonly<Record<CampDeTaverne, number>> }
  /** NADJ 55 l.7 */
  | { flux: 'jeuDeTaverne'; quoi: 'mise'; manche: number; mise: number; pot: number }
  | { flux: 'jeuDeTaverne'; quoi: 'totalDuPot'; joueur: Designe; total: number; issue: IssueAnnoncee; plage: PlayerText }
  | { flux: 'jeuDeTaverne'; quoi: 'totalDuPot'; joueur: Designe; total: number }
  | { flux: 'jeuDeTaverne'; quoi: 'pot'; mouvement: 'rafle' | 'reprise' | 'remise'; joueur: Designe; montant: number }
  | { flux: 'jeuDeTaverne'; quoi: 'rendu'; montant: number };

/** L'entrée du mouvement de compteur `compte`. */
export const entreeDeCompte = (compte: CompteDeFlux): EntreeDuJournal => ({ sorte: 'compte', compte });

/** Le geste que joue un acteur, par verbe fermé ; cibles et objets en références. `degainer` : `armes` vide, les
 *  mains nues ; `courir` : `cases` 0, il trébuche. */
export type GesteJoue =
  | { verbe: 'joue'; entite: EffectSource; cible?: Designe }
  | { verbe: 'utiliser'; objet: ObjetTenu }
  /** `traitement` : le Round joué d'un traitement qui en dure plusieurs. LDB 67 l.13 */
  | { verbe: 'administrer'; objet: ObjetTenu; a: Designe; traitement?: { n: number; sur: number } }
  | { verbe: 'degainer'; armes: readonly ObjetTenu[] }
  | { verbe: 'servirLaPiece' | 'quitterLaPiece'; piece: ObjetTenu }
  | { verbe: 'courir'; cases: number; echelle?: Echelle; court?: true }
  | { verbe: 'seDesengager'; voie: 'plusPetits' | 'couvert' }
  | { verbe: 'seDesengager'; voie: 'fuite'; cible: Designe }
  | { verbe: 'seDesengager'; voie: 'esquive'; cible: Designe; reussi: boolean }
  | { verbe: 'repousserAuBouclier' | 'entrainer' | 'surgir' | 'briserLEmpoignade' | 'empoigner' | 'lacherPrise' | 'charger' | 'poursuivre' | 'insulter' | 'toiser'; cible: Designe }
  | { verbe: 'percuter'; cible: Designe; deFront?: true }
  | { verbe: 'placerUnCritique'; cible: Designe; circonstance: 'enDefense' | 'malgreLaDefaite'; piege?: { parade: ObjetTenu; lame: ObjetTenu } }
  | { verbe: 'auContact'; cible: Designe; choix: 'contact' | 'normal' | null }
  | { verbe: 'agirEnPremier'; rapide?: true }
  | { verbe: 'agirApres'; apres: string }
  | { verbe: 'agirEnDernier' }
  /** Le déplacement qu'un effet impose (op `tourImpose`). VDM 51 l.107 */
  | { verbe: 'subirLeMouvement'; source: NomDeDonnee }
  | { verbe: 'franchir'; passage: 'escalade' | 'rebord' }
  | { verbe: 'grimper'; metres: number; reste: number }
  | { verbe: 'voler'; suite: 'enLAir' | 'pose' }
  | { verbe: 'tomberDuCiel'; metres: number }
  | { verbe: 'virerDeBord'; cap: Dir8 }
  | { verbe: 'avancer' | 'reculer' | 'secarter'; cases: number; echelle?: Echelle; cap: Dir8 }
  | { verbe: 'accepterLOffre'; offre: PlayerText; lieu?: PlayerText }
  | { verbe: 'sAsseoir' | 'seLever' | 'fouiller' | 'monterLaTente' | 'faireSaToilette' | 'seMenager' | 'continuerAPied' | 'reprendreLaSelle' | 'repasserAuPas' | 'refuserLeTribut' | 'abandonnerLaManche' | 'effacerUneChouette' | 'refuserLeMarche' | 'renierLeMarche' }
  /** `trouves` : les objets que `lieu` cachait, aucun s'il est vide. MyEdO/game#5215 */
  | { verbe: 'fouillerLeLieu'; lieu: Designe; trouves: readonly ObjetTenu[] }
  | { verbe: 'puiser'; objet: ObjetTenu }
  /** La personne qu'un scénario met en jeu. MyEdO/game#5215 */
  | { verbe: 'emmener' | 'delivrer' | 'attacher'; qui: Designe }
  | { verbe: 'prendreLeNavire' | 'laisserLeNavire'; navire: Designe }
  | { verbe: 'armerLePoste'; piece: NomDeDonnee; navire: Designe }
  /** EDOC 044 l.93, EDOC 047 l.34 ; EW 19 l.139 */
  | { verbe: 'laisserLeVehicule' | 'reprendreLeVehicule'; vehicule: Designe }
  | { verbe: 'troquer'; objet: ObjetTenu; contre: readonly [ObjetTenu, ...ObjetTenu[]] }
  | { verbe: 'ranger'; objet: ObjetTenu; dans?: ObjetTenu }
  | { verbe: 'verser'; objet: ObjetTenu; dans: ObjetTenu }
  | { verbe: 'liberer'; objet: ObjetTenu }
  | { verbe: 'inscrire'; sort: { id: string }; objet: ObjetTenu }
  | { verbe: 'sortir'; objet: ObjetTenu }
  | { verbe: 'transmettre'; objet: ObjetTenu; a: Designe }
  /** Combien d'objets changent de sac dans le groupe, et qui déborde encore, de combien. MyEdO/game#7875 */
  | { verbe: 'repartir'; objets: number; restent: readonly { qui: NomDeDonnee; de: number }[] }
  | { verbe: 'presenterLeBillet'; mode: TravelMode }
  | { verbe: 'accorderLaRelache'; accordee: boolean }
  /** `levee` : la pause au prochain Round demandée, sinon retirée. */
  | { verbe: 'demanderLaPause'; levee: boolean }
  | { verbe: 'renoncer'; dr: number }
  /** `chanson` : `{ categorie: 'seaShanties', id }`. */
  | { verbe: 'entonner'; chanson: CodexTarget }
  /** `obstacle` : `{ categorie: 'riverPerils', id }`. */
  | { verbe: 'deblayer'; obstacle: CodexTarget }
  /** `critique` : la note du Critique de navire réparé ; `pieces` et `bois`, l'Enc consommé. MDG 80 l.43 */
  | { verbe: 'reparerLeCritique'; critique: PlayerText; pieces: number; bois: number }
  /** `n` : les Augmentations que l'équipage gagne dans la `competence`. MDG 80 l.33 */
  | { verbe: 'formerLEquipage'; competence: PlayerText; n: number }
  /** `materiel` : la pièce du matériel de bord usée et ce qu'il en reste ; absent, la réparation est de fortune. EER 014 l.115 ; DPG 28 l.25 */
  | { verbe: 'remettreEnEtat'; critique: PlayerText; materiel?: { objet: { id: string }; restants: number } }
  | { verbe: 'poursuite'; choix: 'faireFace' | 'abandonner' | 'ignorer' | 'affronter'; camp: 'groupe' | 'adversaires'; retardataire: Designe }
  /** LDB 15 l.115 */
  | { verbe: 'gener'; cible: Designe; dr: number }
  /** CRB 032 l.124 */
  | { verbe: 'laisserLesSiens' }
  | { verbe: 'continuerSansLesSiens' }
  | { verbe: 'annoncerLeNombre'; nombre: number }
  | { verbe: 'viserLaRangee'; rangee: PlayerText }
  | { verbe: 'menerLeCamp'; camp: Designe }
  /** `annule` : la poussée défaite avant toute Action. ADE II 29 l.149 */
  | { verbe: 'pousser'; engin: Designe; cases: number; echelle?: Echelle }
  | { verbe: 'pousser'; engin: Designe; annule: true }
  /** La bordée de `pieces` pièces du côté `bord` ; `chef`, l'Artilleur du groupe qui la dirige. MDG 72 l.5, l.34, MDG 73 l.73 */
  | { verbe: 'lacherLaBordee'; bord: FireArc; cible: Designe; pieces: number; chef?: Designe };

/** L'entrée du geste `geste` que joue `acteur` (`null` : le groupe). */
export const entreeDeGeste = (acteur: Designe | null, geste: GesteJoue): EntreeDuJournal => ({ sorte: 'geste', acteur, geste });

/** L'entrée de l'étape `etape` du déroulé d'un Sort. */
export const entreeDEtapeDuSort = (etape: EtapeDuSort): EntreeDuJournal => ({ sorte: 'etapeDuSort', etape });

/** L'entrée qui dit qu'une op, un Effet, un événement tiré ou une étape est resté sans objet, `nom` son sujet (le
 *  porteur, sinon le libellé du navire, de l'Effet ou de l'événement), rédigée par `humanizeSansObjet`. */
export const entreeDeSansObjet = (nom: PlayerText, raison: RaisonSansObjet): EntreeDuJournal => ({ sorte: 'sansObjet', nom, raison });

/** L'entrée d'un refus dit au journal, rédigée par `humanizeRefus`. #6853 */
export const entreeDeRefus = (raison: RaisonDuRefus): EntreeDuJournal => ({ sorte: 'refus', raison });

/** Une entrée `coup` : un coup d'arme ou de Projectile que l'hôte rédige. */
export type EntreeDuCoup = Extract<EntreeDuJournal, { sorte: 'coup' }>;

/** L'entrée `narration` de la prose d'auteur `texte`, dite telle quelle. */
export const entreeDeNarration = (texte: PlayerText): Extract<EntreeDuJournal, { sorte: 'narration' }> => ({ sorte: 'narration', texte });

/** L'entrée de la conséquence de `source` non appliquée, ce qu'elle visait (`absent`) n'étant pas en jeu. */
export const entreeDeConsequencePerdue = (source: SourceDuFait, absent: 'cible' | 'navire' | 'repos'): EntreeDuJournal => ({ sorte: 'consequencePerdue', source, absent });

/** L'entrée qui désigne la donnée `cible`. */
export const entreeDeDonnee = (cible: CodexTarget, detail?: DetailDeDonnee): EntreeDuJournal =>
  ({ sorte: 'donnee', cible, ...(detail ? { detail } : {}) });
