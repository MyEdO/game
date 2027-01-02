import type { HitLocation } from '../../engine/types';
import type { Pt } from '../monde/path';
import type { CapDePoussee } from '../reglagesDIncantation';
import type { PoseDeZone } from '../monde/zones';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import type { IssueDeTest } from '../../engine/issueDeTest';
import type { CleDOption } from '../../engine/optionsDuLancement';
import type { CastResult, CritChoice } from '../../engine/magic';
import type { MissileResult } from '../../engine/testDeMagie';
import type { AllocationDeSurincantation, AxeDeLaTempete } from '../../engine/overcast';
import type { CastingNumberMod } from '../../engine/castingNumber';
import type { SuiteDeCorruption } from '../../engine/corruption';
import type { SupportDetail } from '../../engine/skills';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { ChoixDeNaissance, CreationDuFamilier } from '../../engine/naissanceDuFamilier';
import type { WindsRoll } from '../../engine/windsOfMagic';
import type { IdDeChoixDeCibles, IdDOptionDuSort } from '../designations';
import type { SupportDuSort, DesDuSort } from './coup';
import type { PendingBase } from '../fluxDeJet/contrat';
import type { NomDeDonnee } from '../../i18n/playerText';
import type { Suite } from './cloture';

/** L'issue du contact d'un Sort sur une cible : touchée ou non, et le dé du lanceur, dont se tire la Localisation d'un
 *  Projectile. LDB 46 l.108 ; VDM 10 l.99-101 */
export interface ContactDuSort { touche: boolean; jet: number }

/** Incantation en attente : flux par modale (sélection → « Lancer » jet figé → Chance → appliquer),
 *  comme l'attaque. Tous les jets méritent leur modale. */
export interface IncantationDue {
  casterId: string;
  targetId: string;
  spellId: string;
  /** Projectile magique (résolution façon attaque) vs autre sort / prière. */
  missile: boolean;
  /** Résultat figé du jet d'incantation (null = pas encore lancé). */
  result: (CastResult & Partial<MissileResult>) | null;
  /** Le Soutien du lanceur, de ceux qui l'assistent (`assiste`), que règle `participants` avant le jet. ADE3 71 l.11 ;
   *  LDB 12 l.189-198 */
  soutien?: SupportDetail;
  /** Incantation en Action gratuite, contre 1 Momentum. CRB 021 l.728 */
  libre?: true;
  /** « Prêchez, ma sœur ! » (LDB 40 l.40-42, option `priere-conviction`) : Prière entonnée
   *  DISCRÈTEMENT / sans conviction (murmurée) → Difficulté d'un cran plus dure (`discreetPrayerDifficulty`).
   *  Ne concerne que les Prières ; absent/faux = à voix haute (Intermédiaire, RAW). */
  discreet?: boolean;
  /** Incantation CRITIQUE (LDB 46 l.26-32) : choix du lanceur — Blessure Critique
   *  (Sort à Dégâts, `sortInfligeDesDegats`) / Puissance totale (lancé quel que soit le NI, dissipable) /
   *  Force inéluctable (indissipable). ÉCRIT avant toute application : par le lanceur (modale) ou par
   *  le moteur pour un lanceur qu'il conduit (`lancerLIncantation`) — les gardes ne lisent QUE ce champ. */
  critChoice?: CritChoice;
  /** La forme que retient le lanceur (`formesAuChoix`), par l'id de son arme ou de sa créature : posée à l'ouverture du
   *  lancement (`formeParDefaut`) ; absente d'un Sort sans forme au choix, ou la première offerte. */
  formeChoisie?: string;
  /** Option de ciblage retenue pour toute la Zone d'Effet. */
  choixDeCibles?: IdDeChoixDeCibles;
  /** La branche de l'effet racine `choix` du Sort retenue pour tout le lancer (`effectiveSpellOf`) ; absente : la première offerte. */
  effetAuChoix?: IdDOptionDuSort;
  /** Le Domaine où le Sort est lancé (`effectiveSpellOf`) ; absent : `domaineDuLancement`. HEPG 35 l.29 ; HEPG 37 l.11 */
  domaine?: string;
  /** Le cap des poussées au choix du Sort (`effectiveSpellOf`) ; absent ou `loin` : à l'opposé du lanceur. VDM 39 l.186 */
  directionDePoussee?: CapDePoussee;
  /** Surincantation : nombre de PAS alloués à chaque axe (chaque pas = +2 DR du surplus). L'effet
   *  d'UN pas est SOURCE-AWARE (`engine/overcast.ts`) — Sort/Miracle : +valeur initiale (×initial,
   *  LDB 47 l.13-17 / LDB 42 l.7-13) ; Bénédiction : +6 m Portée / +1 Cible / +6 Rounds (FIXE,
   *  LDB 41 l.21-27, pas de ZdE). `range`/`zone`/`duration` étendent Portée/gabarit/durée ; `targets` débloque
   *  des cibles SUPPLÉMENTAIRES (`extraTargetIds`, capacité = `extraTargetCapacity`). `damage` regagne
   *  des Dégâts au Projectile magique sous un Tableau de Surincantation (`VDM 10 l.198` ; `CRB 070 l.77`) ; `option`
   *  compte des DR, non des pas : ceux du surplus alloués à l'option du Sort (`cransDOption`). LDB 47 l.17 ; CRB 070 l.77.
   *  Axes offerts : `castOvercastAxes`. */
  overcast?: AllocationDeSurincantation;
  /** Les options de Surincantation prises (`optionsDuLancement`), une clé par prise. LDB 47 l.17 */
  optionsDeSurincantation?: readonly CleDOption[];
  /** Jets sur le Tableau CHOISIS par le lanceur, borné aux pas alloués à `overcast.duration`
   *  (EDOC 103 l.15 : « vous POUVEZ » — le jet sur le Tableau est déclinable, jamais forcé). Absent = tous les pas
   *  (le paquet complet reste le geste zéro-clic) — clampé par le réglage `surincantationDuree` si la Durée redescend. */
  chosenTableRolls?: number;
  extraTargetIds?: string[];
  /** Choix des cibles supplémentaires EN COURS sur le champ de bataille : la modale s'efface
   *  (bandeau TargetPrompt + clic carte → réglage `ciblesSupplementaires`), « Valider » la restaure. */
  pickingTargets?: boolean;
  /** Sort à Zone d'Effet (LDB 47 l.28) — flux « jet PUIS pose » : la modale s'ouvre SANS cible
   *  (`center: null`, `targetId` = ancre lanceur), le jet et la Surincantation (+Zone, +Portée d'une ligne) précèdent
   *  la pose ; `placing` = choix de la case en cours sur la carte (la modale s'efface). La forme se dérive du lancement
   *  (`formeDuLancer`) ; à la pose, tous les combattants de ses cases sont visés par le MÊME jet. */
  zone?: { center: { x: number; y: number } | null; placing?: boolean;
    /** ZdE d'un lanceur IA : CENTRE auto-choisi par l'IA pure (sur un paquet de héros, `ai.ts`
     *  `castArea.center`), MÉMORISÉ tant que `center` reste null. La validation de l'incantation y pose la
     *  zone toute seule quand le lanceur est `aiDriven`.
     *  Absent = pose joueur classique (attend le clic réel). Sans altitude : au sol. */
    autoCenter?: PoseDeZone['centre'] };
  /** Les Vents tirés pour ce seul lancement, près d'un objet qui les attire (`exposeAuxVents`). ADE II 21 l.179 */
  vents?: WindsRoll;
  /** Les dés des phénomènes du lieu tirés pour ce seul lancement, par id : ceux que le Round n'a pas tirés. VDM 87 l.63, l.69 */
  desDuLieu?: Readonly<Record<string, number>>;
  /** La Surincantation dont une Tempête de Magie gonfle le Sort lancé : l'axe tiré, puis les `dr` qu'elle y verse, déjà comptés dans
   *  `overcast`. VDM 85 l.103 */
  tempete?: { axe: AxeDeLaTempete; dr?: number };
  /** L'objet porté où le Sort est lu (`effectiveSpellOf`) ; absent : le Sort est lancé de mémoire. */
  support?: SupportDuSort;
  /** L'issue du Test qu'exige chaque occupant de la zone avant un acte hostile contre lui, par occupant : manqué, il n'est pas visé.
   *  TOS 28 l.13, l.190 */
  gardes?: Readonly<Record<string, boolean>>;
  /** Les contacts déjà tranchés du Sort, par cible (`noyau/contactDuSort.ts`). LDB 46 l.108 ; CRB 070 l.35-37 */
  contacts?: Readonly<Record<string, ContactDuSort>>;
  /** Ce que chaque cible a OPPOSÉ au Sort (étape `oppositionAuSort`) : par cible, son issue
   *  (`issueDeLaCible`), réussie quand elle a RÉSISTÉ au Sort. Lu par `applyCast`, qui saute les ops d'une cible
   *  résistante et passe l'issue des autres en `ctx.issue`. */
  opposedOutcome?: Record<string, IssueDeTest>;
  /** La Localisation que le lanceur choisit sur chaque cible (`SpellData.localisationAuChoix`). CRB 071 l.65 */
  localisations?: Record<string, HitLocation>;
  /** L'objet que le lanceur vise sur chaque cible (`SpellData.cibleObjet`), par sa clé (`ObjetVise.uid`). CRB 071 l.444 */
  objetsVises?: Record<string, string>;
  /** Le Rituel que cette incantation conclut (`rituelFlow.ts`). VDM 12 l.33-35 */
  rituel?: RituelEnCours;
  /** Le moment du Contre-sort de cette incantation est passé : à son « Valider », il est passé devant elle
   *  (`cascade.passerDevant`, `contreSortAttendu`), que les candidats contrent ou passent, et le jet du lanceur est
   *  figé (`RollFlowSpec.jetFige`). LDB 46 l.159 */
  counterspellRouted?: boolean;
  /** Les adversaires que ce Sort acquis a déjà fait réagir (`eprouverLeSortAcquis`). VDM 96 l.101 */
  adversairesEprouves?: string[];
  /** Lancé sans jet (`lancerLeSortGaranti`, `crochetDuSortDetourne`) : ni Action, ni composant, ni Focalisation, ni contrecoup. LDB 46 l.104 ;
   *  VDM 96 l.108 */
  garanti?: true;
  /** L'occupant d'un objet de `casterId`, qui a réussi ce Sort à la Force Mentale `valeur`. ADE II 21 l.177 */
  occupant?: { nom: NomDeDonnee; valeur: number };
  /** Ce qui se joue une fois ce Sort parti ou perdu (`finirLIncantation`). VDM 96 l.112 */
  apresLeSort?: Suite;
  /** L'issue du Test de chaque option prise qui en demande un (`epreuveDOption`), sous sa clé (`CleDOption`). HEPG 42 l.247 */
  epreuvesDesOptions?: Record<string, boolean>;
  desDuSort?: DesDuSort;
  /** Les dés qu'a fait lancer son jet par une ligne du lieu (`MagicEnvironment.desDuTest`). EDO 21 l.25 */
  desDuTest?: { roll: number; dr: number };
}

/** L'incantation que joue une étape, avec ce que ses influences y ont fait : DÉRIVÉE de l'étape
 *  (`etapeDIncantation.incantationDeLEtape`), jamais rangée. */
export type IncantationEnCours = IncantationDue & PendingBase;

/** Un Rituel commencé (`rituelFlow.ts`) : son lanceur, son Sort, sa cible, s'il se lit au grimoire, les modificateurs de son
 *  NI, l'Activité (`activities.json`) qui l'accomplit entre deux aventures et son `site`, la scène qu'il ne peut quitter (`lieu`,
 *  absente entre deux aventures), la `sorte` de ce qu'il appelle (`ritual.sortes`), le Domaine choisi pour ce qu'il crée, les `traits` qu'il lui donne, le `familier` qu'il crée, l'`objet` du lanceur qu'il vise, sa
 *  `creature` (une présente, qu'il prend pour cible, ou la fiche qu'il nomme), le NI imprimé `cn` qu'elle lui donne, les DR des `recherches`
 *  qui l'ont préparé et le nombre de ses Tests `prealables` réussis, et les bêtes promises à la mort (`victimes`, `ritual.carnage`) ; `averti` : son lanceur sait qu'une créature hostile l'attendra à la scène suivante. VDM 12 l.3-35, VDM 13 l.13 ; VDM 73 l.11 */
export interface RituelEnCours {
  lanceurId: string;
  sort: string;
  cibleId: string;
  grimoire?: true;
  niMods: CastingNumberMod[];
  activite?: string;
  site?: string;
  lieu?: string;
  domaine?: CreationDuRituel['domain']['id'];
  sorte?: string;
  traits?: CreationDuRituel['traits'];
  familier?: FamilierDuRituel;
  objet?: string;
  creature?: string;
  cn?: number;
  /** L'accès choisi (`ritual.portail`), et le seuil qui reçoit les zones du Rituel. VDM 12 l.211 */
  portail?: { id: string; seuil: PoseDeZone };
  recherches?: number;
  victimes?: string[];
  averti?: true;
  prealables?: number;
  /** L'identité de son lancer (`OpsCtx.lancement`), qui lie ses effets à ce qu'il invoque (`Combatant.summon.lancement`). LSS 55 l.47-49 */
  lancement?: string;
}

/** Ce qu'un Rituel écrit sur l'op qui crée son familier. VDM 12 l.147-173 */
type CreationDuRituel = NonNullable<Extract<GameOp, { op: 'naitreLeFamilier' }>['creation']>;

/** Les choix du familier que crée un Rituel : sa fiche (`creatures.json`) et son `receptacle` (l'uid d'un objet du lanceur,
 *  `null` pour une idée). VDM 12 l.137-173 */
export interface FamilierDuRituel {
  creature?: CreationDuRituel['creature']['id'];
  receptacle?: string | null;
}

/** La naissance en cours d'une bête en Personnage (`lienDeLaBete.ts`) : la bête, les choix déjà pris, dans l'ordre de ses
 *  emplacements ; pour un animal, le Trait du lien qu'il apprendra ; pour un familier créé, ce que lui impose sa `creation` et
 *  les Points `recus` de son maître. ADE3 68 l.33-41 ; VDM 83 l.25-27, l.61 */
export interface NaissanceEnCours {
  bete: string;
  pris: string[];
  trait?: string;
  creation?: CreationDuFamilier;
  recus?: ChoixDeNaissance['recus'];
}

/** DÉCLARATION d'un candidat au Contre-sort : contrer SEUL, seul au dé que son objet impose (`imposeLeDe`), seul
 *  en inversant son Test au lieu de celui du lanceur (`incantationAdverse`), s'UNIR au Test Soutenu, ou PASSER. LDB 46 l.165 ;
 *  DPG 34 l.219, l.237 */
export type CounterDeclaration = 'solo' | 'imposer' | 'inverser' | 'soutenu' | 'passer';

/** Un candidat au Contre-sort d'une incantation et sa déclaration, absente tant qu'il n'a pas déclaré ; `soutient` : le
 *  jeteur que cet aidant assiste (`assiste`), sans pouvoir contrer lui-même. LDB 46 l.159, l.165 ; ADE3 71 l.11 */
export interface DeclarationDeContreSort { id: string; choix?: CounterDeclaration; soutient?: string }

/** Un gain de Corruption en suspens de sa parade : ses Points, sa suite, la mutation qu'il impose ; `aggravee`, l'échec y ajoute ses DR. HEPG 48 l.33 */
export interface GainPare extends SuiteDeCorruption { n: number; mutation?: Id<'mutation'>; aggravee?: true }

/** Une chute volontaire en cours de déclaration, posée par `franchirLArete` : la case `to` et la hauteur `metres` du
 *  saut (`planFranchissement`), la hauteur `suspendu` de qui se suspend d'abord, l'allège franchie, qui l'a ouverte, et
 *  chaque tombant avec sa déclaration, absente tant qu'il n'a pas déclaré. LDB 15 l.82 ; EDO 09 l.151 */
export interface ChuteVolontaire {
  to: Pt;
  metres: number;
  suspendu?: number;
  allege?: number;
  initiateurId: string;
  tombants: readonly { id: string; tenter?: boolean; suspendre?: boolean }[];
}
