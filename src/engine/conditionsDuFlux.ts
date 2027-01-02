/** Les conditions d’un flux : comparer, compter, juger. */
import { isOutOfAction } from './poseDesEtats';
import type { Cuvee } from './brassage';
import { factureDe } from './qualities/craftEconomy';
import { casierPorte, rangDeGravite } from './justice';
import { contactPorte, contactPresent, memeContact, type Contact } from './contacts';
import { ARG_TEMPLATE } from './indiceDeLInstance';
import type { z } from 'zod';
import type { Condition } from '../data/schemas/grammaire/mecanique/conditions';
import { type MatiereDObjet } from '../data/schemas/grammaire/valeurs/armure';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { dansLeCreneau, rangDuMois, isNight } from './clock';
import type { Status, StatutCompare } from './money';
import { memeLancer, type BodyShape, type CharKey, type Combatant, type EffectSource, type HitLocation } from './types';
import { relationBetween, type Camp, type CampDeLaRencontre } from './relations';
import { abattusVises, type Abattu } from './abattus';
import { classesDeCarriere, groupMatch } from './groups';
import { presenceDuGuet } from './effectifs';
import { cibleDeRef } from './psych/ciblage';
import { drLu, valeurNonLiee, type DrsDuCtx } from './formule';
import { trouveDans } from './milieux';
import type { IssueDeTest } from './issueDeTest';
import type { CibleEnVue } from './psychology';
import type { GroupeEnRoute, SaisonDeMeteo, BateauDesVoyageurs } from './travelStages';
import { refCouvre, type RefDesignee } from '../data/schemas/grammaire/ref';
import { actorStatus, ecartDeStatuts, statusMeets, statutTenu } from './social';
import { unitesDuTrapping, deLaNatureVisee } from './items/inventaire';
import { domainSpellsKnown } from './grimoire';
import { rangAcheve } from './advancement';
import {
  attitudeEnvers,
  enTeteDesLieux,
  factionsPresentes,
  factionDuGroupe,
  factionsRivales,
  lieuxTenusParFaction,
  memeTenant,
  entrepriseGeree,
  etablissementDe,
  tenantDe,
  tenantDesigne,
  type CarteTenue,
  type MondeEnLecture,
  type TrajetEnLecture,
  etablissementsDesHeros,
  etablissementsDeLAdhesion,
  etablissementsDesSiens,
  memeVille,
  rivalDe,
  etablissementDuGroupe,
} from './factions';
import { culteDe, penitenceAFaire, souche } from './magic';
import { rangDeLaNature } from './contrebande';
import {
  aDesGens,
  croissanceDuLieu,
  etablissementsBatis,
  compteDeLaMarque,
  marquesActives,
  niveauDeLEtablissement,
  niveauPour,
  ravitaillementDuLieu,
  structuresVacantes,
  tailleEcrite,
  siegesDuLieu,
} from './croissances';
import { faveursDe } from './favor';
import { intrigueRepond } from './intrigues';
import { etatDeLaJauge, jaugeDuCatalogue, palierDeLaJauge } from './jauges';
import { cleDuNoeud, refDeLieuDe, type RefDeLieuEcrite } from '../data/schemas/grammaire/lieu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { competenceCouverte } from '../data/schemas/catalogue/ids';
import { porteLeMarqueur } from '../data/schemas/catalogue/marqueurs';
import { entreeDe, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { sexeDuPorteur } from '../data/schemas/catalogue/libelles';
import { isSpellActive } from './dispel';
import { effetAgit } from './suspension';
import { getTestPolicy } from './testPolicy';
import { seuilDuPalier } from './paliersDeTest';
import type { Formula } from './ops/formules';
import { currentSeason } from './saisons';
import { natureSchema, type FaitDeBataille } from '../data/schemas/grammaire/valeurs/enums';
import { type Quantificateur, auQuantificateur } from './quantificateurDuGroupe';
import { termesDuDrapeau } from './termesDuDrapeau';
import { type StageOutcome } from './resolutionDActivite';
import type { EcartDeStatut } from '../data/schemas/grammaire/valeurs/recolte';

/** Bourse (sous-ensemble de `Money`) — comparée en sous de cuivre (1 CO = 240 sc, 1 pistole = 12 sc). */
export interface Purse { gold?: number; silver?: number; brass?: number }

const brassValue = (m: Purse): number => (m.gold ?? 0) * 240 + (m.silver ?? 0) * 12 + (m.brass ?? 0);

/** Applique un opérateur de comparaison — SOURCE UNIQUE pour les Conditions `compare` et `woundsDealt`. */
const applyCompareOp = (a: number, op: CompareOp, b: number): boolean =>
  op === '>=' ? a >= b : op === '<=' ? a <= b : op === '==' ? a === b : op === '<' ? a < b : a > b;

/** Acteur d'un Flow visé par une Condition : la CIBLE (l'unité affectée), le LANCEUR/porteur, ou la VICTIME de l'événement
 *  qui a déclenché le Flow (`OpsCtx.victime`). */
export type ActorRef = 'target' | 'caster' | 'victime';
/** Donnée numérique d'un acteur (`size` = ordinal de Taille SIZE_ORDER, lu contre un littéral ; `cranDeTaille` = cran
 *  de Taille sur l'échelle du cœur, lu contre le cran d'un autre acteur ; `advantage` = Avantage ; `blessuresRecues` =
 *  les Blessures qu'il reçoit de la touche courante, LDB 51 l.17). */
export type ActorField = 'woundsCurrent' | 'woundsMax' | 'altitude' | 'size' | 'cranDeTaille' | 'advantage' | 'blessuresRecues' | 'armureDuCorps' | 'armureDeLaTete' | 'armureTouchee' | 'armureDeLObjet' | 'armureDeMetal' | 'enCourse' | 'meilleureArme' | 'armesAPoudre' | 'armesADistance' | 'sortsConnus' | 'piecesEnEtat' | 'allonge' | 'joursSansManger' | 'initiativeDeCombat' | 'age' | 'blessuresCritiques' | 'destin' | 'mouvement' | 'altitudeEnPieds' | 'excesDeProfondeur' | 'mats' | 'chance' | 'focalisation' | 'minutesDepuisCorruption' | 'heuresDepuisLaMort' | 'corruption' | 'peche' | 'cauchemars' | 'echelonDeStatut';
/** Référence à UNE Caractéristique EFFECTIVE d'un acteur (`bonus:true` → son Bonus). Toutes les
 *  Caractéristiques sont exposées (pas de champ ad hoc) — lues par les seuils relatifs, ex. Voie d'eau
 *  « coule à Endurance » ⇔ `{who:'target', characteristic:'endurance'}` (MDG 59-70). */
export type CharRef = { who: ActorRef; characteristic: CharKey; bonus?: boolean };
/** SUJET d'une comparaison `compare` : `who` (cible/lanceur) × (une donnée fixe, la valeur/stacks d'un
 *  État nommé, une Caractéristique, les doses d'un objet prises ce jour, son écart de Statut avec l'autre acteur ou avec le lieu, ou la valeur d'une Compétence — 0 si absent → « la cible a l'État X » ⇔
 *  `{who:'target', condition:X} >= 1`). */
export type CompareSubject = { who: ActorRef; field: ActorField } | { who: ActorRef; etat: string | string[] } | CharRef | { who: ActorRef; skill: { id: string } } | { who: ActorRef; dosesDuJour: { id: string } } | { who: ActorRef; ecart: EcartDeStatut } | { who: ActorRef; ecartAvecLeLieu: 'echelon' } | { who: ActorRef; jauge: { id: string } } | { tire: string; de?: Formula; auMJ?: true } | number;
/** Opérateur de comparaison (Condition `compare`). */
export type CompareOp = '>=' | '<=' | '==' | '<' | '>';
/** Vue d'un acteur lue par les Conditions d'acteur (`compare`/`relation`/`has`) : id + PB + Taille/
 *  Avantage + camp + appartenances (Groupes/Talents/Traits) + valeur d'États par nom. */
export interface ActorView {
  id: string; woundsCurrent: number; woundsMax: number; size: number; advantage: number; camp: Camp;
  /** Cran de la Taille sur l'échelle que compare le cœur de la partie (`cranDeTaille`, `engine/size.ts`). */
  cranDeTaille: number;
  groups: string[]; talents: { id: string; spec?: string }[]; traits: string[];
  /** Types de Dégâts dont l'acteur est immunisé (`immunityTypes` — Immunité (Type), LDB 85 l.174), lus par
   *  `has what:'immunity'`. Absent → aucune Immunité. */
  immunities?: string[];
  /** Ceux qui l'ont blessé dans la rencontre (`Combatant.blessePar`). ADE3 81 l.11 */
  blessePar?: readonly string[];
  /** Armes tenues, par leur identité (`weaponIdentity`), lues par `has what:'arme'`. */
  armes?: string[];
  /** Les objets de l'acteur (`Combatant.items`), lus par `has what:'possession'` et par `hasItem` sous `provenance`. HEPG 40 l.5 ; EDOC 104 l.102 */
  objets?: Combatant['items'];
  /** Ceux qu'il porte ou tient (`isHeld`), lus par `has what:'possession'` sous `porte`. VDM 37 l.22 */
  objetsPortes?: Combatant['items'];
  /** Objets dont un effet agit sur l'acteur (`effetsAgissants`), lus par `has what:'objet'`. Absent : aucun. ZI 47 l.229 */
  objetsAgissants?: string[];
  /** Les Sorts connus (`sortsConnus`), lus par `has`. VDM 39 l.150 ; EDOC 104 l.102 */
  sorts?: string[];
  /** Effets durables qui agissent sur l'acteur (`effetsAgissants`), lus par `has what:'effet'`. HEPG 45 l.55 */
  effetsDurables?: { effet: string; surLeSort?: string; localisation?: HitLocation; groupe?: string; auteurId?: string }[];
  /** Séquelles durables de l'acteur (`Combatant.traumas`), lues par `has what:'sequelle'`. HEPG 45 l.55 */
  sequelles?: string[];
  /** Maladies que porte l'acteur, incubation comprise, guéries exclues, lues par `has what:'maladie'`. VDM 75 l.431 */
  maladies?: string[];
  conditions: Record<string, number>;
  /** États PSYCHOLOGIQUES actifs portés (`psychState` — types dont l'affliction n'est pas résistée) —
   *  lus par `has what:'psych'` (gate « porteur en Frénésie » du Contrôle de la Frénésie, LDB 10). */
  psych?: string[];
  /** Blessures que l'acteur reçoit de la touche courante (`OpsCtx.blessuresRecues`). Absent hors touche. LDB 51 l.17 */
  blessuresRecues?: number;
  /** Caractéristiques EFFECTIVES (toutes), lues par la Condition `compare` via `{who, characteristic}` (+ `bonus`). */
  chars: Record<CharKey, number>;
  /** Niveau des CAPACITÉS de combat (`CombatFeature` agrégées) — lu par la Condition `capability`
   *  (Cœur vaillant `braveheart`…). Absent → toute capacité vaut 0. */
  capabilities?: Record<string, number>;
  /** Domaine du Chaos de l'acteur (`chaosDomainOf` — spec du Talent Magie du Chaos, EDOC 085-106) — lu par la
   *  Condition `casterChaosDomain`. Absent = non porteur du Talent Magie du Chaos. */
  chaosDomain?: string;
  /** Les sorts lancés qui tiennent des pions de chaque État porté (`pionsLies`), par id d'État — lus par `parCeSort`. */
  sortsDesEtats?: Readonly<Record<string, readonly EffectSource[]>>;
  /** L'acteur porte-t-il un passif VISIBLE (`aPassifVisible` — lésion apparente d'une maladie active) ?
   *  Lu par la Condition `visiblePassive`. */
  visiblePassive?: boolean;
  /** L'acteur est-il un NAVIRE (`estNavire`) ? Lu par la Condition `navire`. */
  navire?: boolean;
  /** L'acteur est-il un navire dont la conception porte des voiles (`rigDuNavire`) ? Lu par la Condition `navire`. LDB 42 l.17, l.51 */
  voiles?: boolean;
  /** L'acteur est-il une structure de siège (`isStructure`) ? Lu par la Condition `structure`. */
  structure?: boolean;
  /** L'acteur est-il un héros (`estUnHeros`), hors d'un figurant (`Combatant.important`) ? Lu par la Condition `personnageJoueur`. */
  personnageJoueur?: boolean;
  /** L'acteur ignore-t-il la Psychologie (`isPsychImmune`) ? Lu par la Condition `immunitePsychologique`. CRB 115 l.136 */
  immunitePsychologique?: boolean;
  /** L'acteur est-il profane (`isProfane`) ? Lu par la Condition `profane`. LDB 48 l.391 */
  profane?: boolean;
  /** L'acteur est-il hors de son terrain d'élection (`Combatant.offTerrain`) ? Lu par la Condition `horsDeSonTerrain`. */
  horsDeSonTerrain?: boolean;
  /** La forme de l'acteur, structure ou engin compris. Lue par la Condition `ouvrage`. */
  forme?: BodyShape;
  /** Valeur de chaque Compétence du catalogue (`skillBaseValue`, meilleure spécialisation possédée au sens de
   *  `possesses`, 0 sinon), lue par `compare` via `{who, skill}`. LDB 09 l.17, l.25, l.30 */
  competences?: Record<string, number>;
  /** L'acteur possède-t-il la Compétence désignée, l'une de ses spécialisations quand elle n'en nomme aucune (`possesses`) ?
   *  Lu par `has`. ADE II 21 l.162 */
  possede?: (ref: RefDesignee) => boolean;
  /** Points d'Armure PORTÉE au corps (`sourcesDArmureA`, hors Armure de Trait). LDB 63 l.13 */
  armureDuCorps?: number;
  /** Points d'Armure PORTÉE à la tête. VDM 78 l.62 */
  armureDeLaTete?: number;
  /** Points d'Armure PORTÉE à la Localisation `loc`, ou de la seule pièce `uid`, lus aux champs `armureTouchee` et `armureDeLObjet`. VDM 78 l.44, l.76 */
  armureA?: (loc: HitLocation, uid?: string) => number;
  /** Points d'Armure PORTÉE de métal, toutes Localisations (`sourcesDArmureA`). VDM 33 l.165 */
  armureDeMetal?: number;
  /** 1 si l'acteur court encore de son dernier Tour (`Combatant.aCouru`), 0 sinon. LDB 49 l.45 */
  enCourse?: number;
  /** Mètres au-dessus du sol (`altitudeDe`, `Combatant.altitude`), 0 au sol. VDM 27 l.65 */
  altitude?: number;
  /** Dégâts de la meilleure arme, hors Bonus de Force (`effectiveWeaponDamage`), 0 sans arme. LDB 62 l.133 */
  meilleureArme?: number;
  /** Nombre d'armes à poudre portées (`armeAPoudre`). LDB 14 l.34 */
  armesAPoudre?: number;
  /** Le nombre de ses armes à distance, lu par `compare`. */
  armesADistance?: number;
  /** Le nombre de ses Sorts connus (`sorts`), lu par `compare`. */
  sortsConnus?: number;
  /** Les natures que ses Traits lui donnent (`traitCapability`), lues par la Condition `nature`. LDB 85 l.106 */
  natures?: readonly z.output<typeof natureSchema>[];
  /** Pièces du véhicule qui ne sont ni hors service (`ShipPoste.horsService`) ni détruites, 0 sans pièce. EW 17 l.32 */
  piecesEnEtat?: number;
  /** LDB 62 l.156 */
  allonge?: number;
  /** Valeur d'Initiative qui range l'acteur dans le combat (`Combatant.initiative`). SWC 05 */
  initiativeDeCombat?: number;
  /** Points de Corruption (`Combatant.corruption`). ADE3 47 l.21 */
  corruption?: number;
  /** Points de Péché (`Combatant.sinPoints`). ADE3 47 l.21 */
  peche?: number;
  /** Rang de l'Échelon de Statut (`ECHELONS_DE_STATUT`), absent sans Carrière. DSLF 024 l.13, l.37 */
  echelonDeStatut?: number;
  /** Est-il en proie aux cauchemars (`Combatant.nightmares`) ? LDB 21 l.95 */
  cauchemars?: 1;
  /** Jours consécutifs sans manger (`HungerState.days`), 0 nourri. CRB 039 l.191 */
  joursSansManger?: number;
  /** Doses prises ce jour, par objet (`Combatant.dosesDuJour`), lues par `compare` via `{who, dosesDuJour}`. MSRC 10 l.55 */
  dosesDuJour?: Readonly<Record<string, number>>;
  /** Blessures critiques portées (`Combatant.criticalWounds`). LDB 48 l.544 */
  blessuresCritiques?: number;
  /** Points de Chance (`Combatant.fortune`). LDB 42 l.185 */
  chance?: number;
  /** DR de la Focalisation en cours (`Combatant.focus`), 0 sans elle. VDM 11 l.63 */
  focalisation?: number;
  /** Minute de son dernier gain de Corruption (`Combatant.derniereCorruption`), absente s'il n'en a gagné aucun. LDB 43 l.91 */
  derniereCorruption?: number;
  /** Minute de sa mort (`Combatant.deces`) ; `Infinity` du mort qui vient de tomber. LDB 48 l.520 */
  mortA?: number;
  /** Âge en années (`HeroDetails.age`), absent d'une fiche qui n'en dit pas. LDB 06 l.395 */
  age?: number;
  /** Points de Destin (`Combatant.fate`), absents d'un porteur qui n'en a pas. LDB 17 l.9 */
  destin?: number;
  /** Mouvement effectif (`effectiveMovement`). SWC 05 l.125 */
  mouvement?: number;
  /** `Combatant.altitude`, 0 au sol et à la surface de l'eau. DPG 30 l.115 */
  altitudeEnPieds?: number;
  /** `excesDeProfondeur`. DPG 30 l.119 */
  excesDeProfondeur?: number;
  /** Les mâts du navire (`matsDuNavire`), 0 de tout autre corps. HEPG 46 l.149 */
  mats?: number;
  /** Score de chaque jauge que tient l'acteur, personnage ou véhicule (`jauges.json`), sa base sans état, lu par `compare` via `{who, jauge}`. */
  jauges?: Readonly<Record<string, number>>;
  /** Statut effectif devant un public, les ids de ses Groupes (`actorStatus`), et face à qui a le Statut `sien` (`statutFaceA`), lu par
   *  `compare` via `{who, ecart}`. Absent sans carrière. LDB 08 l.9-11 ; DPG 19 l.101 ; LDB 10 l.824 */
  statut?: (devant: readonly string[], sien?: Status) => StatutCompare;
}

/** SÉLECTEUR de héros d'une Condition de groupe : le quantificateur du groupe (`auQuantificateur`), ou
 *  le héros que DÉSIGNE l'état de campagne `etat` (forme `heros`, `GameState.etats`) — EDO 16 l.17.
 *  Référence non désignée → le prédicat sélectionné est faux. */
export type PartySelector = Quantificateur | { etat: string };

/** Ce que lisent d'un objet et de son porteur les Conditions de sa magie. ADE II 21 l.159-167 */
export interface MagieEnLecture {
  /** L'argument de la Qualité qui porte la Condition. */
  arg?: string;
  /** Le porteur est hors de tout intérieur. */
  pleinAir: boolean;
  /** Le groupe connaît le mot de l'objet et son porteur peut parler. */
  motPrononce: boolean;
  /** Les jours pleins de respect des exigences du dieu `dieu`. */
  joursDeRespect: (dieu: string) => number;
}
/** L'Activité dont un Test est celui, le gibier qu'il vise, un id d'objet, petit gibier sans, les milieux du site où elle
 *  se joue, et si son auteur la mène de front avec une autre (`StagePosting.jumeau`). DSLF 116 l.13 ; DSLF 118 l.17 ; DSLF 121 l.13-15 */
export interface ActiviteDuTest { id: string; gibier?: string; milieux: readonly string[]; jumelee?: true }

/** Ce qu'un corps trouve là où il se tient, lu par les Conditions du lieu et de l'arène, chacune son fait. */
export interface FaitsDuLieu {
  /** L'éclairage de sa case, quel que soit le regard, et l'id de son terrain (`terrains.json`) : aucun sans scène ni case. */
  readonly eclairage: Extract<Condition, { kind: 'eclairage' }>['est'][number] | undefined;
  readonly terrain: string | undefined;
  /** L'éclairage de chaque case du décor `id` de la scène, ou de l'objet au sol qu'il montre ; aucun s'il n'y est pas. VDM 51 l.292-296 */
  readonly eclairagesDuDecor: (id: string) => readonly NonNullable<FaitsDuLieu['eclairage']>[];
  /** Aucun intérieur ne l'abrite du ciel. */
  readonly pleinAir: boolean;
  /** Une vapeur baigne sa case, ou la brume le lieu. VDM 49 l.22 */
  readonly dansLaBrume: boolean;
  /** Aucun des siens n'est avec lui : debout dans la rencontre en combat, vivant à sa place hors combat. LDB 19 l.155 ; EDOC 084 l.174-176 */
  readonly seul: boolean;
  /** Le navire de campagne calcule l'Humeur de Manann. MDG 50 l.55 */
  readonly calculDHumeur: boolean;
  /** Les milieux du site (`milieux.json`). */
  readonly milieux: readonly string[];
  /** Les phénomènes de la magie du lieu (`arcane-phenomena.json`), et ceux des lieux à `kmALaRonde` de lui ; `enJeu` : les seuls que le jeu y a posés. HEPG 47 l.228 ; Lustria 53 l.136 */
  readonly phenomenes: (kmALaRonde?: Extract<Condition, { kind: 'phenomene' }>['kmALaRonde'], enJeu?: true) => readonly string[];
  /** Le palier de Saturation que déclare le lieu (`arcane-phenomena.json`). VDM 12 l.284 */
  readonly saturation: string | undefined;
  readonly enEspaceClos: boolean;
  /** Un adversaire vivant est dans sa Ligne de Vue ; aucun ne le voit, d'un au moins ; il est Engagé. */
  readonly foeInLoS: boolean;
  readonly hiddenFromFoes: boolean;
  readonly engaged: boolean;
  /** Un autre de son camp l'est. CRB 027 l.33 */
  readonly allieEngage: boolean;
  /** Distance (cases) à l'adversaire vivant le plus proche, +∞ sans aucun. */
  readonly nearestFoeDist: number;
  /** Le nombre d'adversaires qui l'Engagent, et la distance d'un autre de son camp encore debout. MyEdO/game#5215 */
  readonly engagePar: number;
  readonly nearestAllyDist: number;
  /** Il voit le lanceur, le point visé, ou un feu qui brûle (`feuMaxM`, la largeur de sa flamme au plus), et ne lui tourne pas le dos ; `auContact` : un feu du décor à portée de sa main, ou lui à portée de celle du lanceur ;
   *  `qui: 'adversaire'` : un adversaire du lanceur, quel qu'il soit. LDB 48 l.353-363 ; VDM 63 l.164 ; LDB 42 l.213 */
  readonly regarde: (cond: Omit<Extract<Condition, { kind: 'regarde' }>, 'kind'>) => boolean;
  /** Le score des jauges du navire de campagne à son bord, par id ; aucune hors de lui. MDG 79 l.7 */
  readonly jaugesDuBord: Readonly<Record<string, number>>;
}

/** Contexte d'évaluation d'une Condition (lecture seule) — ensemble CLOS : drapeaux, horloge, et état
 *  VIVANT du groupe (mort/inventaire/bourse). `party`/`money` absents → les conditions d'état sont false. */
export interface ConditionCtx {
  flags: Record<string, boolean>;
  gameTime: number;
  party?: readonly Combatant[];
  money?: Purse;
  /** Budget d'Activités NET de chaque participant de l'intermède ouvert, par id de héros — lu par la Condition
   *  `activitesDuGroupe`. Absent hors intermède. */
  activites?: Readonly<Record<string, number>>;
  /** Les participants de l'intermède ouvert qui y doivent un devoir, par id de héros — lu par la Condition
   *  `devoirDIntermede`. Absent hors intermède. LDB 23 l.52-54 */
  devoirs?: Readonly<Record<string, true>>;
  /** La pose inachevée du Flow, lue par la Condition `ouvrageSansDefaut`. DPG 33 l.49 */
  ouvrage?: { defaut?: true };
  /** La cuvée que brasse le Flow, lue par la Condition `brassageSansAtelier`. VDM 75 l.282 */
  cuvee?: Pick<Cuvee, 'sansAtelier'>;
  /** La compagnie pour les Conditions qui la déclarent (MyEdO/game#5251), et les lieux que ses rumeurs lui font connaître,
   *  lus par son brouillard (`visiblePlaces`). MyEdO/game#7128 */
  compagnie?: { porteurs: NonNullable<ConditionCtx['party']>; bourse: Purse; lieuxDits: readonly IdDeLieu[] };
  /** ÉTATS DE CAMPAGNE posés (`GameState.etats` : id d'état → id de héros ou de valeur) — lus par la
   *  Condition `etat` et le sélecteur `{etat}`. Absent → aucun état n'est défini. */
  etats?: Record<string, string>;
  /** La vue du monde (carte, compagnies, tenants et attitudes de l'état, catalogue de la partie, compagnie du groupe et sa position), lue
   *  par les Conditions `tenant`, `dirigeant`, `presente`, `attitude`, `position`, `etablissements`, `croissance`, `ravitaillement`,
   *  `contenanceAFlot`, `interlude`, `mecene`, `blocus`, `terreTenue`, `jungle`, `presenceDuGuet`, `agglomeration`, `lotsIllicites`, `grief`, `factionDuGroupe`, `lieuxTenus`, `membresVivants`, `faveurDue`, `gereUneEntreprise`, `contact` et `soutien`.
   *  Absente → elles sont fausses. #5473 ; #5474 ; MyEdO/game#5480 */
  monde?: MondeEnLecture;
  /** Le voyage en cours : le groupe en route (`GroupeEnRoute`, posé par `stageCount`), lu par les Conditions
   *  `mouvementDuGroupe` et `groupeEnSelle`, et l'Étape ouverte des voyageurs (`StageContext`, posée par `conditionCtxDe`),
   *  dont la saison est celle de sa table tirée, lue par `etapeEnSaisonFroide`, et les issues celles que ses Activités ont
   *  ouvertes, lues par `issueDEtape`, les Activités qu'on y a tentées, lues par `activiteDEtape`, et `derniere`, l'Étape qui finit le trajet, lue par `derniereEtape`. Absents → elles sont fausses. EDOC 050 l.7, EDOC 052 l.5, l.43, EDOC 053 l.31 ; Lustria 83 l.72 ;
   *  LSS 36 l.21 ; MyEdO/game#6498 */
  enRoute?: { groupe?: GroupeEnRoute; etape?: { saison: SaisonDeMeteo['id']; issues: readonly StageOutcome[]; activites: readonly string[]; derniere: boolean }; betes?: Readonly<Record<string, readonly string[]>> };
  /** Le bateau du groupe en route (`stageCount`), ou de la compagnie, en route ou à quai (`conditionCtxDe`) ; lu par la Condition
   *  `bateau`, fausse sans lui. Lustria 83 l.15-16, l.96, l.131-146 */
  bateau?: BateauDesVoyageurs;
  /** Acteurs du Flow lus par la Condition `compare` (`conditions` = stacks par nom d'État, 0 si absent).
   *  `target` = l'unité affectée (la « cible » du sous-Flow) ; `caster` = le lanceur/porteur. */
  target?: ActorView;
  caster?: ActorView;
  victime?: ActorView;
  /** L'interlocuteur du Test, que ses champs `vsGroups` et `vsStatus` décrivent ; lu par les Conditions `interlocuteur` et
   *  `ecartAvecLInterlocuteur`, celle-ci depuis la cible, le testeur ; `prete`, le Statut que le testeur se donne devant ces
   *  Groupes. LDB 08 l.57-83 ; CRB 021 l.440 */
  interlocuteur?: { id?: string; groups: readonly string[]; statut?: Status; prete?: (devant: readonly string[]) => Status };
  /** Le personnage à qui le groupe parle, lu par la Condition `effetDurable` de l'interlocuteur. LDB 48 l.53 */
  enDialogue?: Combatant;
  /** Les abattus du combat en cours (`abattusParLeGroupe`), et chaque personnage que le groupe a abattu depuis le début de la
   *  partie (`Jeu.abattus`), sans Groupe — lus par la Condition `abattu`. Absents → elle est fausse. DPG 22 l.11, l.53 */
  abattus?: readonly (readonly Abattu[])[];
  /** L'issue du Test dont ce Flow est la branche, ou la marge du contexte (jet d'incantation, opposition de manœuvre) : son
   *  DR est lu par `slThreshold`, sa Maladresse par la Condition `maladresse`. LDB 12 l.127 */
  issue?: IssueDeTest;
  /** Le jet que lit la résolution d'une Activité : son d100, `null` sans dé, et les faits de sa Scène de bataille — lus par les
   *  Conditions `deDuTest` et `faitDeBataille`. */
  jetDActivite?: { roll: number | null; faits: readonly FaitDeBataille[] };
  /** Le lancer dont le Flow se joue est-il une Incantation Critique : lu par `incantationCritique`. LDB 46 l.26-32 */
  incantationCritique?: boolean;
  /** Combien de cibles le lancer a atteintes : lu par `touches`. ADE3 64 l.21 */
  touches?: number;
  /** Le sort dont vient l'effet, et la cause de l'événement qui le déclenche — lus par la Condition `parCeSort`. EDOC 104 l.52 */
  source?: EffectSource;
  causeDeLEvenement?: EffectSource;
  /** DR du lancer que lit un `slThreshold` par son `de`. LRCC 23 l.235 ; LDB 47 l.17 */
  drDIncantation?: DrsDuCtx['drDIncantation'];
  drDOption?: DrsDuCtx['drDOption'];
  /** Localisation de la touche courante (dé inversé) — lue par la Condition `location`. */
  location?: HitLocation;
  /** Blessures infligées par l'attaque courante — lue par la Condition `woundsDealt`. */
  woundsDealt?: number;
  /** Écart d'Avantage avec les adversaires Engagés — lu par la Condition `engagedAdvantageGap` (Instable). */
  engagedAdvantageGap?: number;
  /** Avance d'Avantage SIGNÉE sur tous les adversaires Engagés (son Avantage − le meilleur ennemi engagé) —
   *  lue par la Condition `engagedAdvantageLead` (Absorption : `> 0` = strictement supérieur à tous). */
  engagedAdvantageLead?: number;
  /** KIND de l'attaque courante (`creatureAttackKind` : 'morsure'/'cornes'/…) — lu par la Condition `attackKind`. */
  attackKind?: string;
  /** Matière de l'arme qui touche le porteur (`onHitTaken`, `onAttacked`) — lue par la Condition `armeAdverse`. */
  matiereAdverse?: MatiereDObjet;
  /** L'attaque qui touche le porteur est un contact du corps (`onHitTaken`, `onAttacked`) — lue par la Condition `armeAdverse`. */
  contactDuCorps?: boolean;
  /** Groupe de l'arme du coup (`groupeDeLArme` ; `onHitTaken`, `onAttacked`, `onCrit`) — lu par la Condition `armeDuGroupe`. */
  groupeAdverse?: string;
  /** CAUSE de l'effarouchement courant ('noise'/'magic') — lue par la Condition `startleCause` (exemption Dressé). */
  startleCause?: 'noise' | 'magic';
  /** Verdict de l'affliction ou du Sort qui porte l'effet sur sa Cible en vue — lu par `cibleEnVue`. Absent = rien en vue. */
  cibleEnVue?: CibleEnVue;
  /** Les faits du lieu de la cible ou du lanceur (`faitsDuLieu`, `src/noyau/faitsDuLieu.ts`), `undefined` sans cet acteur.
   *  Absent → la Condition qui les lit lève. */
  faitsDuLieu?: (qui: ActorRef) => Partial<FaitsDuLieu> | undefined;
  /** L'acteur l'était-il au début de son Tour — lu par `engaged { auDebutDuTour }`. CRB 115 l.374 */
  engageAuDebutDuTour?: boolean;
  /** L'acteur, actif, a-t-il bougé ou agi pendant son tour — lu par `aBougeOuAgi`. */
  aBougeOuAgi?: boolean;
  /** L'événement met-il en jeu l'élan du porteur : la pose de l'État qu'il gagne (`FaitsDeLaPose`), la touche malgré sa
   *  défense réussie — lu par `elanEnJeu`. */
  elanEnJeu?: boolean;
  /** Les Types des Dégâts de l'événement — lus par `typeDesDegats`. */
  typesDesDegats?: readonly string[];
  /** Les Qualités des objets que vise l'effet, par id — lues par `objetVise`. VDM 11 l.37 */
  qualitesDeLObjetVise?: readonly string[];
  /** Le Sort dont l'effet se joue : à durée, de protection, piège du grimoire où il se lit — lu par `sortEnJeu`. VDM 76 l.76 */
  sortEnJeu?: { durable: boolean; protecteur: boolean; piege?: boolean };
  /** Les alliés au contact du porteur — lus par `allieAuContact`, dont `tel` s'évalue avec l'allié pour `target`.
   *  Précalculés sur la `battle` par l'appelant. */
  alliesAuContact?: ActorView[];
  /** Les adversaires du porteur, lus par `unAdversaire`, dont `tel` s'évalue avec l'adversaire pour `target`. */
  adversaires?: readonly ActorView[];
  actionDuTest?: string;
  /** L'objet dont on juge la magie et son porteur (`synchroniserLaMagieDesObjets`) : lu par `astreVisible`,
   *  `objetIdentifie` et `respectDesExigences`. */
  magie?: MagieEnLecture;
  /** L'Activité dont le Test courant est celui — lue par la Condition `testDActivite`. */
  activiteDuTest?: ActiviteDuTest;
  /** Le Test courant se joue-t-il pendant un Round de combat — lu par la Condition `roundDeCombat`. */
  roundDeCombat?: boolean;
  /** La bataille en cours : la part, en pour cent, de l'effectif d'un camp encore au combat, et les Rounds de suite où il tient une
   *  zone — lues par `forceDuCamp` et `lieuTenu`. MyEdO/game#5210 ; MyEdO/game#5275 */
  camps?: { force: (camp: CampDeLaRencontre) => number | undefined; tenue: (camp: CampDeLaRencontre, zone: string) => number };
  /** La voie d'eau où navigue le porteur du Test, et s'il en a le Savoir — lues par la Condition `surLesEaux` ; `undefined` :
   *  il n'est sur aucune. */
  eaux?: () => { voie: string; connues: boolean } | undefined;
}

/** Évalue une Condition — SOURCE UNIQUE de l'évaluation des conditions (triggers, choix de dialogue,
 *  nœuds `si`). PURE. `flag` : ET de drapeaux avec négation (« v1,!v2 », tolère les espaces) ; `time` :
 *  fenêtre horaire (heure-du-jour, `before` EXCLUSIF). */
type MembreDuGroupe = NonNullable<ConditionCtx['party']>[number];

/** Le membre du groupe que désigne l'état `etat`, mort ou vif — `undefined` si la référence n'est pas
 *  désignée ou ne résout aucun membre. */
function membreDesigne(ctx: ConditionCtx, etat: string): MembreDuGroupe | undefined {
  const id = ctx.etats?.[etat];
  return id === undefined ? undefined : (ctx.party ?? []).find((m) => m.id === id);
}

/** Les membres VIVANTS du groupe, à son quantificateur (`auQuantificateur`), ou le héros VIVANT
 *  que désigne l'état `{etat}` satisfont `pred` — helper commun des Conditions party-level (#711 :
 *  `skill`/`career`/`species`/`status`). Un héros TOMBÉ ne prête pas sa compétence/carrière/espèce/statut
 *  à un choix (gate sur les vivants) ; la majorité se compte sans les Hommes de main (DPG 22 l.59 ; LDB 75 l.11). */
function matchParty(ctx: ConditionCtx, who: PartySelector, pred: (m: MembreDuGroupe) => boolean): boolean {
  if (typeof who === 'object') {
    const m = membreDesigne(ctx, who.etat);
    return !!m && !m.dead && pred(m);
  }
  return auQuantificateur(who, (ctx.party ?? []).filter((m) => !m.dead && (who !== 'majorite' || m.patron === undefined)), pred);
}

/** Le lieu de la carte de l'état que désigne une Condition de lieu : son `lieu`, sinon le lieu évalué du monde
 *  (`MondeEnLecture.lieuEvalue`) ; `undefined` sans l'un ni l'autre, ou hors de la carte. MyEdO/game#5480 */
function lieuDeLaCondition(lieu: RefDeLieuEcrite | undefined, monde: MondeEnLecture | undefined): CarteTenue['places'][number] | undefined {
  const id = (lieu && refDeLieuDe(lieu).lieu) ?? monde?.lieuEvalue;
  return id === undefined ? undefined : monde?.worldMap?.places.find((p) => p.id === id);
}

/** Ce qui pèse sur un lieu, tenu au monde par lieu, lu par la Condition de même nom : son blocus, sa ruine annoncée, la jungle qui lui reste. Lustria 87 l.15, l.75, l.91 */
const PESE_SUR_LE_LIEU = { blocus: 'blocus', ruineAnnoncee: 'ruinesAnnoncees', jungle: 'jungle' } as const;

/** Les `porteurs`, chacun réduit aux objets dont le sujet (`ItemInstance.spec`) couvre l'endroit `endroit` : l'une de ses
 *  routes ou l'une des régions de sa lignée. Seule relation entre un sujet et la carte, lue pour le trajet en cours
 *  (`objetsDuTrajet`) et pour un lieu du brouillard (`visiblePlaces`, `noyau/routesDuPlan.ts`). EDOC 053 l.37 ; MDG 80 l.27 ;
 *  MyEdO/game#7023 */
export function objetsQuiCouvrent<I extends { spec?: string }>(
  porteurs: readonly { items?: readonly I[] }[], endroit: { routes: readonly string[]; regions: readonly string[] },
): { items: I[] }[] {
  const sujets = [...endroit.routes, ...endroit.regions];
  return porteurs.map((p) => ({ items: (p.items ?? []).filter((i) => i.spec !== undefined && sujets.includes(i.spec)) }));
}

/** Ce qui vise l'Activité `visee` vaut-il pour l'Activité `jouee` : elle-même, ou celle dont elle tient lieu (`tientLieuDe`) ? DSLF 116 l.5 */
const vautPourLActivite = (jouee: string, visee: string, cat: Catalogue): boolean =>
  jouee === visee || entreeDe('activities', jouee, cat)?.tientLieuDe?.id === visee;

/** Les `porteurs`, chacun réduit aux objets qui couvrent le trajet `trajet` (`objetsQuiCouvrent`) ; aucun hors trajet.
 *  EDOC 053 l.37 ; MDG 80 l.27 */
function objetsDuTrajet<I extends { spec?: string }>(porteurs: readonly { items?: readonly I[] }[], trajet: TrajetEnLecture | undefined): { items: I[] }[] {
  return trajet ? objetsQuiCouvrent(porteurs, { routes: [trajet.route], regions: trajet.regions }) : [];
}

/** Un côté d'une comparaison lu sur son acteur : valeur d'un État (par nom), Caractéristique (+Bonus), Compétence ou champ
 *  fixe ; `undefined` sans l'acteur. Une valeur liée (`lierLesTirages`) est un nombre. */
function lireLeSujet(sel: CompareSubject, ctx: ConditionCtx): number | undefined {
  if (typeof sel === 'number') return sel;
  if ('tire' in sel) return valeurNonLiee(sel);
  const a = ctx[sel.who];
  if (!a) return undefined;
  if ('etat' in sel) {
    const { etat: condition } = sel;
    if (typeof condition === 'string') return a.conditions[condition] ?? 0;
    return (condition.length ? condition : Object.keys(a.conditions)).reduce((n, id) => n + (a.conditions[id] ?? 0), 0);
  }
  if ('characteristic' in sel) { const v = a.chars[sel.characteristic]; return sel.bonus ? Math.floor(v / 10) : v; }
  if ('skill' in sel) return a.competences?.[sel.skill.id];
  if ('dosesDuJour' in sel) return a.dosesDuJour?.[sel.dosesDuJour.id] ?? 0;
  if ('jauge' in sel) return a.jauges?.[sel.jauge.id] ?? ctx.faitsDuLieu?.(sel.who)?.jaugesDuBord?.[sel.jauge.id];
  if ('ecartAvecLeLieu' in sel) {
    const lieu = ctx.monde?.echelonDuLieu;
    return a.statut && lieu && ecartDeStatuts(sel.ecartAvecLeLieu, a.statut([]), { tier: lieu, standing: 0 });
  }
  if ('ecart' in sel) {
    const autre = sel.who === 'caster' ? ctx.target : ctx.caster;
    return a.statut && autre?.statut && ecartDeStatuts(sel.ecart, a.statut(autre.groups, autre.statut(a.groups)), autre.statut(a.groups, a.statut(autre.groups)));
  }
  if (sel.field === 'armureTouchee') return ctx.location && a.armureA?.(ctx.location);
  if (sel.field === 'armureDeLObjet') return ctx.location && ctx.source?.exemplaire !== undefined ? a.armureA?.(ctx.location, ctx.source.exemplaire) : undefined;
  if (sel.field === 'minutesDepuisCorruption') return a.derniereCorruption === undefined ? undefined : ctx.gameTime - a.derniereCorruption;
  if (sel.field === 'heuresDepuisLaMort') return a.mortA === undefined ? undefined : Math.max(0, ctx.gameTime - a.mortA) / 60;
  return a[sel.field];
}

/** La valeur de droite d'une comparaison : un nombre, ou un sujet lu sur son acteur à son `facteur`. */
function valeurComparee(v: number | (CompareSubject & { facteur?: number }), ctx: ConditionCtx): number | undefined {
  const lue = lireLeSujet(v, ctx);
  return lue == null || typeof v === 'number' ? lue : lue * (v.facteur ?? 1);
}

/** L'id que désigne `r` : l'argument de l'objet jugé, ou le sien. */
const designation = (r: { readonly id: string }, magie: MagieEnLecture | undefined): string | undefined => (designeLArgument(r) ? magie?.arg : r.id);

/** Le fait `fait` du lieu de `qui` pour la Condition `kind`. Un contexte sans lui LÈVE : la Condition y serait fausse en silence. */
function faitLu<K extends keyof FaitsDuLieu>(ctx: ConditionCtx, kind: Condition['kind'], fait: K, qui: ActorRef = 'target'): FaitsDuLieu[K] | undefined {
  if (!ctx.faitsDuLieu) throw new Error(`Condition « ${kind} » : aucun fait du lieu dans le contexte — seuls les contextes du combat, des sorts, des consommables, des Tests et du Flow d’un héros (\`faitsDuLieu\`, src/noyau/faitsDuLieu.ts) la résolvent.`);
  const faits = ctx.faitsDuLieu(qui);
  if (faits && !(fait in faits)) throw new Error(`Condition « ${kind} » : fait du lieu « ${fait} » absent du contexte`);
  return faits?.[fait];
}

/** La condition `cond` d'un flux est-elle vraie dans le contexte `ctx` ? */
export function evalCondition(cond: Condition, ctx: ConditionCtx, cat: Catalogue = catalogueDuProcessus()): boolean {
  switch (cond.kind) {
    case 'always': return true;
    case 'flag':
      return termesDuDrapeau(cond.expr).every((t) => (t.negated ? !ctx.flags[t.flag] : !!ctx.flags[t.flag]));
    case 'time': return dansLeCreneau(ctx.gameTime, cond.window, cat);
    case 'hasItem': {
      const need = Math.max(1, cond.count ?? 1);
      const id = cond.objet?.id;
      const { target, caster } = ctx;
      const porteurs = cond.provenance ? (target ? [{ items: caster?.objets?.filter((i) => i.provenance === target.id) }] : [])
        : cond.portee === 'compagnie' ? ctx.compagnie?.porteurs : ctx.party;
      const couvrants = cond.duTrajet ? objetsDuTrajet(porteurs ?? [], ctx.monde?.trajet) : porteurs ?? [];
      const { facture, natureDObjet: nature } = cond;
      const retenus = facture === undefined && nature === undefined ? couvrants
        : couvrants.map((p) => ({ items: p.items?.filter((i) => (facture === undefined || factureDe(i, cat) === facture) && (nature === undefined || deLaNatureVisee(i, nature, cat))) }));
      return unitesDuTrapping(retenus, id, cat) >= need;
    }
    case 'money': {
      const bourse = cond.portee === 'compagnie' ? ctx.compagnie?.bourse : ctx.money;
      return bourse !== undefined && brassValue(bourse) >= brassValue(cond.atLeast);
    }
    case 'activitesDuGroupe': {
      const budget = ctx.activites ?? {};
      if (cond.who) return matchParty(ctx, cond.who, (m) => m.id !== undefined && (budget[m.id] ?? 0) >= cond.atLeast);
      return Object.values(budget).reduce((n, k) => n + k, 0) >= cond.atLeast;
    }
    case 'partyDead': {
      if (typeof cond.who === 'object') return membreDesigne(ctx, cond.who.etat)?.dead === true;
      return auQuantificateur(cond.who, ctx.party ?? [], (h) => h.dead === true);
    }
    case 'tenant': {
      if (!ctx.monde) return false;
      const lieu = cond.lieu ? refDeLieuDe(cond.lieu) : ctx.monde.lieuEvalue && { lieu: ctx.monde.lieuEvalue };
      if (!lieu || cond.tenant === null) return lieu !== undefined && tenantDe(ctx.monde, lieu) === null;
      const designe = tenantDesigne(cond.tenant, { etats: ctx.etats, compagnies: ctx.monde.compagnies, compagnieDuGroupe: ctx.monde.compagnieDuGroupe });
      return designe !== undefined && memeTenant(tenantDe(ctx.monde, lieu), designe);
    }
    case 'dirigeant': {
      const monde = ctx.monde;
      const lieu = lieuDeLaCondition(cond.lieu, monde);
      if (!lieu || !monde) return false;
      const auLieu: ConditionCtx = { ...ctx, monde: { ...monde, lieuEvalue: lieu.id } };
      const vacants = structuresVacantes(lieu, monde);
      return siegesDuLieu(lieu, monde.cat).some(({ etablissement: { id }, tenueSi }) => !vacants.has(id) && evalCondition(tenueSi, auLieu, cat)
        && etablissementDuGroupe(monde, lieu.id, id));
    }
    case 'presente': return !!ctx.monde && factionsPresentes(ctx.monde, refDeLieuDe(cond.lieu)).includes(cond.faction.id);
    case 'attitude': return !!ctx.monde && attitudeEnvers(ctx.monde, cond.faction.id, cond.relation.faction.id) === cond.relation.attitude;
    case 'position': {
      const ici = ctx.monde?.positionDuGroupe;
      if (!ici) return false;
      const voulu = refDeLieuDe(cond.lieu);
      return voulu.etablissement === undefined ? ici.lieu === voulu.lieu : cleDuNoeud(ici) === cleDuNoeud(voulu);
    }
    case 'etablissements': {
      const monde = ctx.monde;
      const lieu = lieuDeLaCondition(cond.lieu, monde);
      if (!monde) return false;
      const { adhesion, sortes } = cond;
      const cultes = cond.deSonDieu && new Set((ctx.party ?? []).flatMap((m) => (m.dead ? [] : souche(culteDe(m, cat), cat) ?? [])));
      const heros = (ctx.party ?? []).flatMap((m) => (m.id === undefined || m.dead ? [] : [m.id]));
      const siens = (cond.partout ? etablissementsDesHeros(monde, heros, sortes)
        : !lieu ? []
          : cond.duHeros ? etablissementsDesHeros(monde, heros, sortes, lieu.id)
            : adhesion && heros.flatMap((id) => etablissementsDeLAdhesion(monde, id, sortes, lieu.id, adhesion, rangDuMois(ctx.gameTime, monde.cat))))?.map(cleDuNoeud);
      const lieux = siens || !lieu ? (monde.worldMap?.places ?? []) : [lieu];
      return lieux.flatMap((l) => {
        const vacants = cond.enFonction ? structuresVacantes(l, monde) : new Set<string>();
        return etablissementsBatis(l, cond.sortes, monde.cat).filter((s) => !vacants.has(s.id) && (!cond.duGroupe || etablissementDuGroupe(monde, l.id, s.id))
          && (!siens || siens.includes(cleDuNoeud({ lieu: l.id, etablissement: s.id })))
          && (!cultes || cultes.has(souche(s.dieu?.id, cat) ?? ''))
          && (cond.niveau === undefined || niveauPour(monde, l.id, s, cond.pour?.id) >= cond.niveau)
          && (!cond.marque || compteDeLaMarque(marquesActives(s), cond.marque.id) >= (cond.marque.min ?? 1)));
      }).length >= cond.min;
    }
    case 'croissance': {
      const monde = ctx.monde;
      const lieu = lieuDeLaCondition(cond.lieu, monde);
      const croissance = lieu && monde && croissanceDuLieu(lieu, monde.cat);
      if (!lieu || !monde || croissance?.id !== cond.croissance.id) return false;
      if (cond.palier === undefined) return true;
      const palier = croissance.paliers.find((p) => p.id === cond.palier);
      return !!palier && evalCondition(palier.prerequis, { ...ctx, monde: { ...monde, lieuEvalue: lieu.id } }, cat);
    }
    case 'ravitaillement': {
      const lieu = lieuDeLaCondition(cond.lieu, ctx.monde);
      return !!lieu && ravitaillementDuLieu(lieu, ctx.monde!) >= cond.min;
    }
    case 'jaugeDeCampagne': {
      const jauge = jaugeDuCatalogue(cond.jauge.id, cat);
      const palier = ctx.monde && palierDeLaJauge(jauge, etatDeLaJauge(ctx.monde.jauges, jauge).score);
      return !!palier && cond.paliers.includes(palier.id);
    }
    case 'contenanceAFlot': return (ctx.monde?.contenanceAFlot ?? 0) >= cond.min;
    case 'interlude': return ctx.monde?.enInterlude === true && (cond.rangee === undefined || ctx.monde.rangeesTirees.includes(cond.rangee));
    case 'mecene': {
      const lieu = lieuDeLaCondition(cond.lieu, ctx.monde);
      return !!lieu && ctx.monde!.mecenes[lieu.id] !== undefined;
    }
    case 'mouvementDuGroupe': return !!ctx.enRoute?.groupe && applyCompareOp(ctx.enRoute.groupe.mouvementMin, cond.op, cond.value);
    case 'groupeEnSelle': return ctx.enRoute?.groupe?.enSelle === true;
    case 'bateau': return !!ctx.bateau && (!cond.possede || ctx.bateau.possede) && (!cond.voile || ctx.bateau.voile) && (!cond.abime || ctx.bateau[cond.abime]);
    case 'beteAuTrait': return (ctx.party ?? []).some((m) => m.id !== undefined && !m.dead && ctx.enRoute?.betes?.[m.id]?.includes(cond.trait.id));
    case 'abattu': return (ctx.abattus ?? []).some((combat) => abattusVises(combat, cibleDeRef(cond.target), cat).length >= (cond.min ?? 1));
    case 'faveurDue': {
      const heros = (ctx.party ?? []).flatMap((m) => (m.id === undefined || m.dead ? [] : [m.id]));
      return !!ctx.monde && faveursDe(ctx.monde, cond.auHeros ? 'acquise' : 'due', heros, cond.niveaux, cond.continent).length > 0;
    }
    case 'gereUneEntreprise': {
      const heros = (ctx.party ?? []).flatMap((m) => (m.id === undefined || m.dead ? [] : [m.id]));
      if (!ctx.monde) return false;
      const ref = entrepriseGeree(ctx.monde, heros);
      const geree = ref && etablissementDe(ctx.monde.worldMap, ref);
      const e = ref && ctx.monde.entreprises[cleDuNoeud(ref)];
      const enFace = cond.rival && ref && rivalDe(ctx.monde, ref);
      const rival = enFace && etablissementDe(ctx.monde.worldMap, enFace);
      if (cond.rival && (!rival || (cond.rival === 'peuple' && (!geree?.niveau || !aDesGens(rival, ctx.monde.cat))))) return false;
      return !!ref && geree !== undefined && (!cond.employes || aDesGens(geree, ctx.monde.cat)) && (!cond.niveau || (ctx.monde.niveauxEffectifs?.[cleDuNoeud(ref)] ?? 0) >= cond.niveau) && (!cond.developpee || (geree.niveau ?? 0) - (e?.dette?.niveauSuspendu ? 1 : 0) >= 2)
        && (!cond.investi || heros.some((id) => (e?.investi[id] ?? 0) >= cond.investi!)) && (!cond.gagnant || (e?.dernieresPrises ?? []).some((x) => x.source === cond.gagnant && heros.includes(x.heroId))) && (!cond.marque || compteDeLaMarque(marquesActives(geree), cond.marque.id) >= (cond.marque.min ?? 1)) && (!cond.sorte || geree.kind.id === cond.sorte.id);
    }
    case 'penitenceAFaire': return matchParty(ctx, 'any', (m) => penitenceAFaire(m, ctx.gameTime, cat));
    case 'intrigue': return !!ctx.monde && intrigueRepond(ctx.monde.intrigues, cond, { maintenant: ctx.gameTime, contexte: ctx.monde.enInterlude ? 'interlude' : 'jeu' }, ctx.monde.cat);
    case 'devoirDIntermede': return (ctx.party ?? []).some((m) => m.id !== undefined && !m.dead && ctx.devoirs?.[m.id] === true);
    case 'brassageSansAtelier': return ctx.cuvee?.sansAtelier === true;
    case 'ouvrageSansDefaut': return ctx.ouvrage !== undefined && !ctx.ouvrage.defaut;
    case 'blocus': case 'ruineAnnoncee': case 'jungle': {
      const lieu = lieuDeLaCondition(cond.lieu, ctx.monde);
      return !!lieu && !!ctx.monde![PESE_SUR_LE_LIEU[cond.kind]][lieu.id];
    }
    case 'terreTenue': { // Hors de tout monde, l'Empire. ADE3 17 l.51
      if (!ctx.monde) return true;
      const lieu = lieuDeLaCondition(cond.lieu, ctx.monde);
      return !!lieu && ctx.monde.terreTenue(lieu.id);
    }
    case 'presenceDuGuet': return presenceDuGuet(lieuDeLaCondition(cond.lieu, ctx.monde), cat) !== undefined;
    case 'lotsIllicites': {
      if (!ctx.monde || (cond.couverts && !ctx.monde.cargaisonCouverte())) return false;
      const seuil = cond.nature ? rangDeLaNature(cond.nature.id, ctx.monde.cat) : 0;
      return ctx.monde.naturesIllicites().some((nature) => rangDeLaNature(nature, ctx.monde!.cat) >= seuil);
    }
    case 'agglomeration': {
      const lieu = lieuDeLaCondition(cond.lieu, ctx.monde);
      return !!lieu && (tailleEcrite(lieu) ?? 0) >= (cond.tailleMin ?? 1) && !cond.saufLieux?.includes(lieu.id);
    }
    case 'grief': {
      const detenteurs = ctx.monde?.detenteursDuGrief(cond.lese.id) ?? [];
      return cond.detenu ? detenteurs.includes(ctx.monde!.compagnieDuGroupe) : detenteurs.length > 0;
    }
    case 'factionDuGroupe': return !!ctx.monde && factionDuGroupe(ctx.monde) === cond.faction?.id;
    case 'lieuxTenus': {
      const faction = ctx.monde && (cond.faction?.id ?? factionDuGroupe(ctx.monde));
      if (!ctx.monde || faction === undefined) return false;
      return cond.min === undefined ? enTeteDesLieux(ctx.monde, faction) : (lieuxTenusParFaction(ctx.monde).get(faction) ?? 0) >= cond.min;
    }
    case 'membresVivants': {
      const { monde } = ctx;
      if (!monde) return false;
      const sienne = cond.faction?.id ?? factionDuGroupe(monde);
      const factions = cond.rivales ? factionsRivales(monde) : sienne === undefined ? [] : [sienne];
      return factions.reduce((n, f) => n + monde.membresVivants(f), 0) >= cond.min;
    }
    case 'coffre': return !!ctx.monde && ctx.monde.auCoffre(cond.objet.id, cond.faction?.id) >= cond.min;
    case 'regle': return regleActive(cond.rule.id, ctx.monde?.cat ?? cat) === cond.value;
    case 'etat': {
      const v = ctx.etats?.[cond.etat];
      return v !== undefined && (cond.value === undefined || v === cond.value);
    }
    case 'compare': {
      const lhs = lireLeSujet(cond.subject, ctx);
      const rhs = valeurComparee(cond.value, ctx);
      if (lhs == null || rhs == null) return false; // acteur absent → false
      return applyCompareOp(lhs, cond.op, rhs);
    }
    case 'interlocuteur': return cond.echelon !== undefined ? cond.echelon === ctx.interlocuteur?.statut?.tier : cond.cibleDuSort !== undefined ? cond.cibleDuSort === ctx.interlocuteur?.id : !!ctx.interlocuteur && (cond.groupes ?? []).some((g) => groupMatch(g, ctx.interlocuteur!.groups, cat));
    case 'ecartAvecLInterlocuteur': {
      const testeur = ctx.target?.statut;
      const autre = ctx.interlocuteur?.statut;
      return !!testeur && !!autre && applyCompareOp(ecartDeStatuts(cond.ecart, testeur(ctx.interlocuteur!.groups, autre), autre), cond.op, cond.value);
    }
    case 'slThreshold': {
      const dr = drLu(ctx, cond.de) ?? 0;
      if (typeof cond.value === 'string') {
        const { paliers } = getTestPolicy(cat);
        const signe = cond.op.startsWith('<') ? -1 : 1;
        const auDouble = cond.de === undefined && ctx.issue?.stupefiant === (signe < 0 ? 'echec' : 'reussite');
        return applyCompareOp(auDouble ? signe * Math.max(signe * dr, paliers.stupefiant) : dr, cond.op, signe * seuilDuPalier(cond.value, paliers));
      }
      const seuil = valeurComparee(cond.value, ctx);
      return seuil != null && applyCompareOp(dr, cond.op, seuil);
    }
    case 'testReussi': return ctx.issue?.reussi === true && (!cond.critique || ctx.issue.critique === true);
    case 'maladresse': return ctx.issue?.maladresse === true;
    case 'double': return ctx.issue?.double === true;
    case 'deDuTest': return ctx.jetDActivite?.roll === cond.value;
    case 'faitDeBataille': return !!ctx.jetDActivite?.faits.includes(cond.fait);
    case 'incantationCritique': return ctx.incantationCritique === true;
    case 'touches': return applyCompareOp(ctx.touches ?? 0, cond.op, cond.value);
    case 'location': return ctx.location != null && ctx.location === cond.is;
    case 'attackKind': return ctx.attackKind != null && ctx.attackKind === cond.is;
    case 'typeDesDegats': return ctx.typesDesDegats?.includes(cond.is.id) === true;
    case 'armeAdverse': return cond.is === 'corps' ? ctx.contactDuCorps === true : ctx.matiereAdverse === cond.is;
    case 'armeDuGroupe': return ctx.groupeAdverse != null && (cond.marqueur === undefined ? cond.groupe?.id === ctx.groupeAdverse : porteLeMarqueur('weaponGroup', cond.marqueur, ctx.groupeAdverse, cat));
    case 'startleCause': return ctx.startleCause != null && ctx.startleCause === cond.is;
    case 'woundsDealt': return applyCompareOp(ctx.woundsDealt ?? 0, cond.op, cond.value);
    case 'engagedAdvantageGap': return applyCompareOp(ctx.engagedAdvantageGap ?? 0, cond.op, cond.value);
    case 'engagedAdvantageLead': return applyCompareOp(ctx.engagedAdvantageLead ?? 0, cond.op, cond.value);
    case 'foeInLoS': return !!faitLu(ctx, cond.kind, 'foeInLoS');
    case 'cibleEnVue': return !!(cond.hostiles ? ctx.cibleEnVue?.hostile : ctx.cibleEnVue?.present);
    case 'hiddenFromFoes': return !!faitLu(ctx, cond.kind, 'hiddenFromFoes');
    case 'regarde': return !!faitLu(ctx, cond.kind, 'regarde')?.(cond);
    case 'enEspaceClos': return !!faitLu(ctx, cond.kind, 'enEspaceClos');
    case 'engaged': return cond.auDebutDuTour ? !!ctx.engageAuDebutDuTour : cond.parAuMoins ? (faitLu(ctx, cond.kind, 'engagePar') ?? 0) >= cond.parAuMoins : !!faitLu(ctx, cond.kind, cond.allie ? 'allieEngage' : 'engaged');
    case 'eclairage': {
      if (cond.objet !== undefined) {
        const eclairages = faitLu(ctx, cond.kind, 'eclairagesDuDecor', cond.who)?.(cond.objet) ?? [];
        return eclairages.length > 0 && eclairages.every((e) => cond.est.includes(e));
      }
      const eclairage = faitLu(ctx, cond.kind, 'eclairage', cond.who);
      return eclairage !== undefined && cond.est.includes(eclairage);
    }
    case 'terrain': {
      const terrain = faitLu(ctx, cond.kind, 'terrain', cond.who);
      return cond.est.some((t) => t === terrain);
    }
    case 'saison': return cond.parmi.includes(currentSeason(ctx.gameTime, cat));
    case 'pleinAir': return !!faitLu(ctx, cond.kind, 'pleinAir');
    case 'dansLaBrume': return !!faitLu(ctx, cond.kind, 'dansLaBrume');
    case 'seul': return !!faitLu(ctx, cond.kind, 'seul');
    case 'calculDHumeur': return !!faitLu(ctx, cond.kind, 'calculDHumeur');
    case 'milieu': return trouveDans(faitLu(ctx, cond.kind, 'milieux') ?? [], cond.est, cat);
    case 'phenomene': {
      const palier = faitLu(ctx, cond.kind, 'saturation');
      return !!cond.saturation?.some((id) => id === palier) || !!cond.est?.some((id) => faitLu(ctx, cond.kind, 'phenomenes')?.(cond.kmALaRonde, cond.enJeu).includes(id));
    }
    case 'aBougeOuAgi': return !!ctx.aBougeOuAgi;
    case 'elanEnJeu': return !!ctx.elanEnJeu;
    case 'parCeSort': {
      if (!cond.etat) return memeLancer(ctx.source, ctx.causeDeLEvenement);
      return !!ctx.target?.sortsDesEtats?.[cond.etat.id]?.some((s) => memeLancer(ctx.source, s));
    }
    case 'sortEnJeu': return ctx.sortEnJeu?.[cond.est] === true;
    case 'astreVisible': {
      const astre = entreeDe('astres', designation(cond.astre, ctx.magie), cat);
      return !!(ctx.magie ? ctx.magie.pleinAir : faitLu(ctx, cond.kind, 'pleinAir')) && !!astre && astre.deNuit === isNight(ctx.gameTime);
    }
    case 'objetIdentifie': return ctx.magie?.motPrononce === true;
    case 'respectDesExigences': {
      const dieu = ctx.magie && designation(cond.dieu, ctx.magie);
      return dieu !== undefined && ctx.magie!.joursDeRespect(dieu) >= cond.jours;
    }
    case 'environnement': return ctx.monde?.environnement === cond.est;
    case 'horsDeSonTerrain': return ctx.target?.horsDeSonTerrain === true;
    case 'legitimeDefense': return evalCondition(garanti(entreeDe('regles', 'legitime-defense', cat)?.condition, 'legitime-defense', 'Condition définie par la règle'), ctx, cat);
    case 'etapeEnSaisonFroide': {
      const saison = ctx.enRoute?.etape?.saison;
      return !!saison && entreeDe('weather', saison, cat)?.froide === true;
    }
    case 'issueDEtape': return ctx.enRoute?.etape?.issues.includes(cond.issue) === true;
    case 'derniereEtape': return ctx.enRoute?.etape?.derniere === true;
    case 'activiteDEtape': return ctx.enRoute?.etape?.activites.some((id) => vautPourLActivite(id, cond.activite.id, cat)) === true;
    case 'allieAuContact': {
      if (!ctx.alliesAuContact) throw new Error('Condition « allieAuContact » : aucun relevé des alliés au contact dans le contexte — seul le dispatcher de combat (`applyTriggeredEffects`) la résout.');
      return ctx.alliesAuContact.some((allie) => evalCondition(cond.tel, { ...ctx, target: allie }, cat));
    }
    case 'unAdversaire': {
      if (!ctx.adversaires) throw new Error('Condition « unAdversaire » : aucun adversaire dans le contexte — seul le choix d’une doctrine de l’IA (`pickDoctrine`) la résout.');
      return ctx.adversaires.some((adversaire) => evalCondition(cond.tel, { ...ctx, target: adversaire }, cat));
    }
    case 'testDAction': return ctx.actionDuTest === cond.action.id;
    case 'testDActivite': return ctx.activiteDuTest !== undefined
      && (cond.activite === undefined ? !!cond.jumelee && !!ctx.activiteDuTest.jumelee : vautPourLActivite(ctx.activiteDuTest.id, cond.activite.id, cat))
      && (cond.gibier === undefined || ctx.activiteDuTest.gibier === cond.gibier?.id)
      && (cond.milieux === undefined || trouveDans(ctx.activiteDuTest.milieux, cond.milieux, cat));
    case 'roundDeCombat': return !!ctx.roundDeCombat;
    case 'forceDuCamp': return ctx.camps?.force(cond.camp) !== undefined && ctx.camps.force(cond.camp)! <= cond.atOrBelowPercent;
    case 'lieuTenu': return (ctx.camps?.tenue(cond.camp, cond.zone.id) ?? 0) >= cond.rounds;
    case 'surLesEaux': {
      const eaux = ctx.eaux?.();
      return !!eaux && (!cond.voie || eaux.voie === cond.voie.id) && (!cond.connues || eaux.connues);
    }
    case 'nearestAlly': return applyCompareOp(faitLu(ctx, cond.kind, 'nearestAllyDist') ?? Infinity, cond.op, cond.value);
    case 'nearestFoe': return applyCompareOp(faitLu(ctx, cond.kind, 'nearestFoeDist') ?? Infinity, cond.op, cond.value);
    case 'capability': {
      const a = ctx[cond.who];
      return a ? applyCompareOp(a.capabilities?.[cond.id] ?? 0, cond.op ?? '>=', cond.value ?? 1) : false;
    }
    case 'relation': {
      const a = ctx[cond.who];
      if (!a) return false;
      if (cond.is === 'groupe' || cond.is === 'neutre' || cond.is === 'ennemis') return a.camp === cond.is; // camp ABSOLU
      const other = cond.who === 'caster' ? ctx.target : ctx.caster; // RELATIF à l'autre acteur
      if (cond.is === 'blesse') return !!other && !!a.blessePar?.includes(other.id);
      return !!other && relationBetween(a, other) === cond.is;
    }
    case 'has': {
      const a = ctx[cond.who];
      if (!a) return false;
      if (cond.what === 'group') return groupMatch(cond.ref.id, a.groups, cat);
      if (cond.what === 'talent') return a.talents.some((t) => refCouvre(cond.ref, t));
      if (cond.what === 'psych') return (a.psych ?? []).includes(cond.ref.id);
      if (cond.what === 'immunity') return (a.immunities ?? []).includes(cond.ref.id);
      if (cond.what === 'possession') return ((cond.porte ? a.objetsPortes : a.objets) ?? []).some((i) => i.trappingId === cond.ref.id && !i.destroyed);
      if (cond.what === 'arme') return (a.armes ?? []).includes(cond.ref.id);
      if (cond.what === 'skill') return a.possede?.(cond.ref) === true;
      if (cond.what === 'sort') return (a.sorts ?? []).includes(cond.ref.id);
      if (cond.what === 'objet') return (a.objetsAgissants ?? []).includes(cond.ref.id);
      if (cond.what === 'sequelle') return (a.sequelles ?? []).includes(cond.ref.id);
      if (cond.what === 'maladie') return (a.maladies ?? []).includes(cond.ref.id);
      if (cond.what === 'effet') return (a.effetsDurables ?? []).some((e) => e.effet === cond.effet && (!cond.surLeSort || e.surLeSort === cond.surLeSort.id) && (!cond.localisation || e.localisation === cond.localisation) && (!cond.groupe || e.groupe === cond.groupe.id) && (!cond.parLAuteur || (e.auteurId !== undefined && e.auteurId === ctx.caster?.id)));
      return a.traits.includes(cond.ref.id);
    }
    case 'casterChaosDomain': return ctx.caster?.chaosDomain === cond.is;
    // Résolue par `avecLArgument` ; hors d'un objet, fausse.
    case 'domaineDeLObjet': return false;
    case 'objetVise': return cond.est.some((id) => ctx.qualitesDeLObjetVise?.includes(id));
    case 'visiblePassive': return ctx[cond.who]?.visiblePassive === true;
    case 'personnageJoueur': return ctx[cond.who]?.personnageJoueur === true;
    case 'navire': return ctx[cond.who]?.navire === true && (!cond.voiles || ctx[cond.who]?.voiles === true);
    case 'ouvrage': return cond.sortes.some((s) => s === ctx[cond.who]?.forme);
    case 'immunitePsychologique': return ctx[cond.who]?.immunitePsychologique === true;
    case 'profane': return ctx[cond.who]?.profane === true;
    case 'nature': return ctx[cond.who]?.natures?.includes(cond.est) === true;
    case 'skill':
      return matchParty(ctx, cond.who ?? 'any', (m) => (m.skills ?? []).some((s) =>
        competenceCouverte({ id: cond.id, spec: cond.spec }, s, cat) && (s.advances ?? 0) >= (cond.advances ?? 0)
        && (!cond.duTrajet || (s.spec !== undefined && !!ctx.monde?.savoirs().includes(s.spec)))));
    case 'career': return matchParty(ctx, cond.who ?? 'any', (m) => (cond.acheve === undefined ? m.career === cond.id : rangAcheve(m, cond.id, cond.acheve, cat)));
    case 'classeDeCarriere': return matchParty(ctx, 'any', (m) => {
      const siennes = classesDeCarriere(m, cond.depuis, cat);
      return cond.classes.some((c) => siennes.has(c));
    });
    case 'casier': return matchParty(ctx, 'any', (m) => casierPorte(m.casier, cond));
    case 'contact': {
      const { monde } = ctx;
      const ici = (c: Contact) => contactPresent(c, ctx.gameTime) && monde?.lieuEvalue !== undefined && memeVille(monde, c.lieu, monde.lieuEvalue);
      return matchParty(ctx, 'any', (m) => (m.contacts ?? []).some((c) => (cond.sortes ? cond.sortes.some((x) => x === c.sorte) : !!monde?.contactEnJeu && memeContact(c, monde.contactEnJeu))
        && contactPorte(c, cond) && (!!cond.partout || ici(c))));
    }
    case 'soutien': {
      const { monde } = ctx;
      if (!monde) return false;
      const { contacts } = cond;
      const mois = rangDuMois(ctx.gameTime, monde.cat);
      return matchParty(ctx, 'any', (m) => m.id !== undefined && etablissementsDesSiens(monde, m.id, mois, contacts && monde.lieuEvalue).some(({ ref, service }) => {
        const niveau = niveauDeLEtablissement(monde, ref.lieu, service);
        return contacts ? !!niveau?.contacts?.some((c) => contacts.includes(c)) && monde.lieuEvalue !== undefined
          : !!niveau?.avocat && !!m.casier?.gravite && rangDeGravite(m.casier.gravite) <= rangDeGravite(niveau.avocat);
      }));
    }
    case 'expertConnu': return matchParty(ctx, 'any', (m) => m.expertConnu !== undefined && (!cond.trompeur || !!m.expertConnu.trompeur));
    case 'effetDurable': {
      const { id, spell: sort, who, surLeSort } = cond;
      const pnj = ctx.enDialogue;
      if (who) return !!pnj && (sort ? isSpellActive(sort.id, undefined, [pnj], [], cat) : id !== undefined && effetAgit(pnj, id, surLeSort?.id));
      return matchParty(ctx, 'any', (m) => (sort ? isSpellActive(sort.id, undefined, [m], [], cat) : id !== undefined && effetAgit(m, id, surLeSort?.id)));
    }
    case 'talent': {
      const cadre = cond.portee === 'compagnie' ? { ...ctx, party: ctx.compagnie?.porteurs } : ctx;
      const porte = (m: MembreDuGroupe): boolean => (m.talents ?? []).some((t) => refCouvre({ id: cond.id, spec: cond.spec }, { id: t.talentId, spec: t.spec }) && (t.times ?? 1) >= (cond.rang ?? 1));
      if (cond.count === undefined) return matchParty(cadre, cond.who ?? 'any', porte);
      return (cadre.party ?? []).filter((m) => m.id !== ctx.caster?.id && !m.dead && !isOutOfAction(m, cat) && porte(m)).length >= cond.count;
    }
    case 'sorts': return matchParty(ctx, cond.who ?? 'any', (m) => (cond.domain ? domainSpellsKnown({ ...m, spells: m.spells?.filter((id) => !cond.hors?.some((x) => x === id)) }, cond.domain.id, cat) : (m.spells ?? []).filter((id) => cond.spells?.some((x) => x === id)).length) >= cond.min);
    case 'species': return matchParty(ctx, cond.who ?? 'any', (m) => m.species === cond.id);
    case 'race': return matchParty(ctx, cond.who ?? 'any', (m) => entreeDe('species', m.species, cat)?.refChar.id === cond.id);
    case 'sexe': return matchParty(ctx, cond.who ?? 'any', (m) => sexeDuPorteur(m, cat) === cond.sex);
    case 'motivation': return matchParty(ctx, cond.who ?? 'any', (m) => m.motivation === cond.id);
    case 'status': return matchParty(ctx, cond.who ?? 'any', (m) => statusMeets(cond.carriere === 'entree' ? statutTenu({ career: m.career }, cat) : ctx.interlocuteur?.prete?.(ctx.interlocuteur.groups) ?? actorStatus(m, cat, ctx.interlocuteur?.groups), cond.atLeast));
    case 'all': return cond.of.every((c) => evalCondition(c, ctx, cat));
    case 'any': return cond.of.some((c) => evalCondition(c, ctx, cat));
    case 'not': return !evalCondition(cond.of, ctx, cat);
  }
}

/** La référence `r` porte-t-elle le gabarit d'argument au lieu d'une entrée ? */
export const designeLArgument = (r: { readonly id: string }): boolean => r.id === ARG_TEMPLATE;
