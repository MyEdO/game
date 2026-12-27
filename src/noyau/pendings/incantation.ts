import type { HitLocation } from '../../engine/types';
import type { Pt } from '../monde/path';
import type { CapDePoussee } from '../reglagesDIncantation';
import type { PoseDeZone } from '../monde/zones';
import type { GameOp } from '../../engine/ops';
import type { TestResult } from '../../engine/tests';
import type { IssueDeTest } from '../../engine/issueDeTest';
import type { CleDOption } from '../../engine/optionsDuLancement';
import type { CastResult, CritChoice, MissileResult } from '../../engine/magic';
import type { AllocationDeSurincantation } from '../../engine/overcast';
import type { CastingNumberMod } from '../../engine/castingNumber';
import type { SuiteDeCorruption } from '../../engine/corruption';
import type { RollLineParts } from '../ligneDeJet';
import type { RollParticipant, MultiPending } from '../rollFlowFactory';
import type { SupportDetail, TestDesigne } from '../../engine/skills';
import type { Id } from '../../data/schemas/grammaire/ref';
import type { ChoixDeNaissance, CreationDuFamilier } from '../../engine/naissanceDuFamilier';
import type { WindsRoll } from '../../engine/windsOfMagic';
import type { IdDeChoixDeCibles, IdDOptionDuSort } from '../designations';
import type { SupportDuSort, DesDuSort } from './coup';

/** L'issue du contact d'un Sort sur une cible : touchée ou non, et le dé du lanceur, dont se tire la Localisation d'un
 *  Projectile. LDB 46 l.105 ; VDM 02 l.99-101 */
export interface ContactDuSort { touche: boolean; jet: number }

/** Incantation en attente : flux par modale (sélection → « Lancer » jet figé → Chance → appliquer),
 *  comme l'attaque. Tous les jets méritent leur modale. */
export interface PendingCast {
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
  /** Relance par Chance déjà effectuée (1 max/Test, LDB 12 l.40). */
  rerolled?: boolean;
  /** Incantation forcée par Résilience (LDB 17 l.68) → le joueur peut CHOISIR la valeur du dé. */
  forcee?: true;
  /** Dé FIXÉ par le joueur (option « Dés fixés », `PendingBase.fixed`). */
  fixed?: boolean;
  /** « Prêchez, ma sœur ! » (LDB 40 l.40-42, option `priere-conviction`) : Prière entonnée
   *  DISCRÈTEMENT / sans conviction (murmurée) → Difficulté d'un cran plus dure (`discreetPrayerDifficulty`).
   *  Ne concerne que les Prières ; absent/faux = à voix haute (Intermédiaire, RAW). */
  discreet?: boolean;
  /** Incantation CRITIQUE (LDB 46 l.26-32) : choix du lanceur — Blessure Critique
   *  (Sort à Dégâts, `sortInfligeDesDegats`) / Puissance totale (lancé quel que soit le NI, dissipable) /
   *  Force inéluctable (indissipable). ÉCRIT avant toute application : par le lanceur (modale) ou par
   *  le moteur pour un lanceur qu'il conduit (`jetLancer('incantation')`) — les gardes ne lisent QUE ce champ. */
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
  /** Le cap des poussées au choix du Sort (`effectiveSpellOf`) ; absent ou `loin` : à l'opposé du lanceur. VDM 06 l.427 */
  directionDePoussee?: CapDePoussee;
  /** Surincantation : nombre de PAS alloués à chaque axe (chaque pas = +2 DR du surplus). L'effet
   *  d'UN pas est SOURCE-AWARE (`engine/overcast.ts`) — Sort/Miracle : +valeur initiale (×initial,
   *  LDB 47 l.13-17 / 42 l.7-13) ; Bénédiction : +6 m Portée / +1 Cible / +6 Rounds (FIXE,
   *  LDB 41 l.21-27, pas de ZdE). `range`/`zone`/`duration` étendent Portée/gabarit/durée ; `targets` débloque
   *  des cibles SUPPLÉMENTAIRES (`extraTargetIds`, capacité = `extraTargetCapacity`). `damage` regagne
   *  des Dégâts au Projectile magique sous un Tableau de Surincantation (`VDM 02 l.198` ; `CRB 070 l.77`) ; `option`
   *  compte des DR, non des pas : ceux du surplus alloués à l'option du Sort (`cransDOption`). LDB 47 l.17 ; CRB 070 l.77.
   *  Axes offerts : `castOvercastAxes`. */
  overcast?: AllocationDeSurincantation;
  /** Les options de Surincantation prises (`optionsDuLancement`), une clé par prise. LDB 47 l.17 */
  optionsDeSurincantation?: readonly CleDOption[];
  /** Jets sur le Tableau CHOISIS par le lanceur, borné aux pas alloués à `overcast.duration`
   *  (EDOC 13 l.276 : « vous POUVEZ » — le jet sur le Tableau est déclinable, jamais forcé). Absent = tous les pas
   *  (le paquet complet reste le geste zéro-clic) — clampé par le réglage `incantation.surincantationDuree` si la Durée redescend. */
  chosenTableRolls?: number;
  extraTargetIds?: string[];
  /** Choix des cibles supplémentaires EN COURS sur le champ de bataille : la modale s'efface
   *  (bandeau TargetPrompt + clic carte → réglage `incantation.ciblesSupplementaires`), « Valider » la restaure. */
  pickingTargets?: boolean;
  /** Sort à Zone d'Effet (LDB 47 l.28) — flux « jet PUIS pose » : la modale s'ouvre SANS cible
   *  (`center: null`, `targetId` = ancre lanceur), le jet et la Surincantation (+Zone, +Portée d'une ligne) précèdent
   *  la pose ; `placing` = choix de la case en cours sur la carte (la modale s'efface). La forme se dérive du lancement
   *  (`formeDuLancer`) ; à la pose, tous les combattants de ses cases sont visés par le MÊME jet. */
  zone?: { center: { x: number; y: number } | null; placing?: boolean;
    /** ZdE d'un lanceur IA : CENTRE auto-choisi par l'IA pure (sur un paquet de héros, `ai.ts`
     *  `castArea.center`), MÉMORISÉ tant que `center` reste null. C'est l'ÉQUIVALENT du curseur souris
     *  d'un héros : `jetValider('incantation')` (chemin PARTAGÉ) le lit pour poser la zone tout seul quand le lanceur
     *  est `aiDriven` — exactement comme l'auto-combat fournit `jetLancer('incantation')`/`jetValider('incantation')`. La pose vit ainsi
     *  dans le `jetValider('incantation')` UNIQUE (gardée par `aiDriven`), pas dans un chemin spécial de Contre-sort.
     *  Absent = pose joueur classique (attend le clic réel). Sans altitude : au sol. */
    autoCenter?: PoseDeZone['centre'] };
  /** Les Vents tirés pour ce seul lancement, près d'un objet qui les attire (`exposeAuxVents`). ADE II 04 l.181 */
  vents?: WindsRoll;
  /** L'objet porté où le Sort est lu (`effectiveSpellOf`) ; absent : le Sort est lancé de mémoire. */
  support?: SupportDuSort;
  /** L'issue du Test qu'exige chaque occupant de la zone avant un acte hostile contre lui, par occupant : manqué, il n'est pas visé.
   *  TOS 28 l.13, l.190 */
  gardes?: Readonly<Record<string, boolean>>;
  /** Les contacts déjà tranchés du Sort, par cible (`noyau/contactDuSort.ts`). LDB 46 l.105 ; CRB 070 l.35-37 */
  contacts?: Readonly<Record<string, ContactDuSort>>;
  /** OPPOSITION de la cible RÉSOLUE (issue figée du flux `castOpposition`) : par cible, son issue
   *  (`issueDeLaCible`), réussie quand elle a RÉSISTÉ au Sort. Lu par `applyCast`, qui saute les ops d'une cible
   *  résistante et passe l'issue des autres en `ctx.issue`. */
  opposedOutcome?: Record<string, IssueDeTest>;
  /** La Localisation que le lanceur choisit sur chaque cible (`SpellData.localisationAuChoix`). CRB 071 l.65 */
  localisations?: Record<string, HitLocation>;
  /** L'objet que le lanceur vise sur chaque cible (`SpellData.cibleObjet`), par sa clé (`ObjetVise.uid`). CRB 071 l.444 */
  objetsVises?: Record<string, string>;
  /** Le Rituel que cette incantation conclut (`rituelFlow.ts`). VDM 02 l.391-393 */
  rituel?: RituelEnCours;
  /** Le moment du Contre-sort de cette incantation est passé : l'hôte lui a cédé la main à son « Valider »
   *  (`jetValider('incantation')`, `contreSortAttendu`), que les candidats contrent ou passent, et le jet du lanceur est
   *  figé (`RollFlowSpec.jetFige`). LDB 46 l.156 */
  counterspellRouted?: boolean;
  /** L'issue du Test de chaque option prise qui en demande un (`epreuveDOption`), sous sa clé (`CleDOption`). HEPG 42 l.247 */
  epreuvesDesOptions?: Record<string, boolean>;
  desDuSort?: DesDuSort;
}

/** Un Rituel commencé (`rituelFlow.ts`) : son lanceur, son Sort, sa cible, s'il se lit au grimoire, les modificateurs de son
 *  NI, l'Activité (`activities.json`) qui l'accomplit entre deux aventures, le Domaine choisi pour ce qu'il crée et le
 *  `familier` qu'il crée. VDM 02 l.361-393, l.777 ; VDM 12 l.48 */
export interface RituelEnCours {
  lanceurId: string;
  sort: string;
  cibleId: string;
  grimoire?: true;
  niMods: CastingNumberMod[];
  activite?: string;
  domaine?: CreationDuRituel['domaine']['id'];
  familier?: FamilierDuRituel;
}

/** Ce qu'un Rituel écrit sur l'op qui crée son familier. VDM 02 l.507-533 */
type CreationDuRituel = NonNullable<Extract<GameOp, { op: 'naitreLeFamilier' }>['creation']>;

/** Les choix du familier que crée un Rituel : sa fiche (`creatures.json`), son `receptacle` (l'uid d'un objet du lanceur,
 *  `null` pour une idée) et ses Traits. VDM 02 l.497-533 */
export interface FamilierDuRituel {
  creature?: CreationDuRituel['creature']['id'];
  receptacle?: string | null;
  traits: CreationDuRituel['traits'];
}

/** La naissance en cours d'une bête en Personnage (`lienDeLaBete.ts`) : la bête, les choix déjà pris, dans l'ordre de ses
 *  emplacements ; pour un animal, le Trait du lien qu'il apprendra ; pour un familier créé, ce que lui impose sa `creation` et
 *  les Points `recus` de son maître. ADE3 68 l.33-41 ; VDM 13 l.384-386, l.420 */
export interface NaissanceEnCours {
  bete: string;
  pris: string[];
  trait?: string;
  creation?: CreationDuFamilier;
  recus?: ChoixDeNaissance['recus'];
}

/** DÉCLARATION d'un candidat au Contre-sort : contrer SEUL, seul au dé que son objet impose (`imposeLeDe`), seul
 *  en inversant son Test au lieu de celui du lanceur (`incantationAdverse`), s'UNIR au Test Soutenu, ou PASSER. LDB 46 l.162 ;
 *  DPG 34 l.219, l.237 */
export type CounterDeclaration = 'solo' | 'imposer' | 'inverser' | 'soutenu' | 'passer';

/** Un candidat au Contre-sort d'une incantation et sa déclaration, absente tant qu'il n'a pas déclaré ; `soutient` : le
 *  jeteur que cet aidant assiste (`assiste`), sans pouvoir contrer lui-même. LDB 46 l.156, l.162 ; ADE3 71 l.11 */
export interface DeclarationDeContreSort { id: string; choix?: CounterDeclaration; soutient?: string }

/** Un gain de Corruption en suspens de sa parade : ses Points, sa suite, la mutation qu'il impose ; `aggravee`, l'échec y ajoute ses DR. HEPG 48 l.33 */
export interface GainPare extends SuiteDeCorruption { n: number; mutation?: Id<'mutation'>; aggravee?: true }

/** Une chute volontaire en cours de déclaration, posée par `franchirLArete` : la case `to` et la hauteur `metres` du
 *  saut (`planFranchissement`), la hauteur `suspendu` de qui se suspend d'abord, l'allège franchie, qui l'a ouverte, et
 *  chaque tombant avec sa déclaration, absente tant qu'il n'a pas déclaré. LDB 15 l.82 ; EDO 01 l.231 */
export interface ChuteVolontaire {
  to: Pt;
  metres: number;
  suspendu?: number;
  allege?: number;
  initiateurId: string;
  tombants: readonly { id: string; tenter?: boolean; suspendre?: boolean }[];
}


/** Issue du Test d'OPPOSITION d'UNE cible contre l'incantation figée (résist FM/Int ou contact Bagarre). */
export interface OppositionOutcome {
  /** Le Test opposé de la cible (FM / Intelligence / Corps à corps (Bagarre)). */
  oppose: TestResult;
  /** La cible l'emporte → le Sort est RÉSISTÉ. */
  resisted: boolean;
  /** Marge de DR (incantation − opposition) quand le LANCEUR l'emporte (échelle `perSL` des ops). */
  margin: number;
}
/** Une cible qui OPPOSE son Test à l'incantation : participant du flux MULTI (son jet + influence). */
export interface OppositionParticipant extends RollParticipant {
  /** Ligne du Test de la cible montée à l'ouverture (`rollLine` du `test` de la fenêtre), lue par la fenêtre. */
  ligne: RollLineParts;
  result: OppositionOutcome | null;
}
/** Le Sort déclare une OPPOSITION (`spec.opposed`) : chaque cible oppose son Test (FM/Int/Bagarre) à
 *  l'incantation FIGÉE (`pendingCast.result`), avec son propre cycle Chance/Pacte/Résilience. L'agrégat
 *  (`jetValider('opposition')`) écrit `pendingCast.opposedOutcome` par cible, puis `jetValider('incantation')` applique
 *  (cible résistante → aucune op ; sinon ops à la marge). « Réaction type défense » : cible IA = rangée
 *  témoin (jet auto + révélée dans la modale) ; cible héros = rangée interactive. */
export interface PendingCastOpposition extends MultiPending<OppositionParticipant> {
  /** Le Test que chaque cible oppose (`testDOppositionDeSort`). */
  test: TestDesigne;
}
