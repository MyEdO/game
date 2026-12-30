/**
 * FLOW CORE — le NOYAU PUR (engine) de la couche de LOGIQUE authorée du jeu : conditions → effets →
 * branches, façon liste de blocs imbriqués (RPG Maker / ink), pas de graphe à fils. UNE structure
 * récursive, sérialisation STABLE (c'est le contrat édité dans l'éditeur ET sauvegardé dans les
 * scènes/sorts). Elle subsume, à terme, `Effect[]` (la séquence), les branches `test`/dialogue, et les
 * conditions de trigger — source UNIQUE de la logique de contenu (triggers, dialogues, interactions,
 * pièges, sorts custom).
 *
 * POURQUOI EN `engine/` (règle 3 — le moteur reste PUR) : la feuille `effet` est GÉNÉRIQUE (`Flow<E>`).
 * Le défaut `EffectOp` (appliquer des `GameOp`) ne dépend QUE du moteur ; la couche `state` instancie
 * `Flow<Effect>` (la feuille devient l'union `Effect` complète : transition/dialogue/combat…, qui EST
 * state). Le moteur (ops/miscast/domainAttributes/types/magic/weaponDamage) ne référence que ce noyau.
 *
 * Discipline (briques stables, pas de DSL ouvert) :
 *  - ENSEMBLE CLOS de Conditions et de nœuds — la puissance vient de la COMPOSITION, pas de la
 *    croissance de l'ensemble. Ajouter un nœud « juste pour un sort » = échec.
 *  - PAS de boucle (arbre, jamais cyclique) : ni `while`, ni saut arrière → contenu raisonnable,
 *    pas de risque de boucle infinie.
 *  - Les Conditions sont PURES (lisent l'état, ne le mutent pas) ; les effets sont les feuilles `effet`.
 *
 * Ce module porte le MODÈLE, l'évaluation PURE des Conditions et la MARCHE d'exécution (`executerFlow` :
 * `sequence` et `si`). Ce que la marche
 * délègue (appliquer une feuille, ouvrir une modale de Test, suspendre, reprendre) vit chez ses hôtes
 * du noyau (`runFlow`, `runCombatFlow`…).
 */
import { valeurDeLExemplaire } from './dice';
import { casierPorte, rangDeGravite } from './justice';
import { contactPorte, contactPresent, memeContact, type Contact } from './contacts';
import {
  ARG_TEMPLATE,
  INDICE_TEMPLATE,
} from './indiceDeLInstance';
import type { z } from 'zod';
import type { ArbreDeFlow, FormesDeFlow, NoeudsCommuns } from '../data/schemas/grammaire/mecanique/fabrique';
import type { CoutDuChoix } from '../data/schemas/grammaire/mecanique/valeursDOp';
import type { EffetDeclencheMoteur, GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { EcartDeStatut, Condition, partyWhoSchema } from '../data/schemas/grammaire/mecanique/conditions';
import type {
  JetDecidable,
  Opposition,
  flowTestSchema,
  flowTestDeSceneSchema,
  testFixeSchema,
  testDeSceneSchema,
} from '../data/schemas/grammaire/mecanique/tests';
import type { effectTargetingSchema, effectTriggerSchema } from '../data/schemas/grammaire/mecanique/declencheurs';
import { metalOuGemmeSchema, type MatiereDObjet } from '../data/schemas/grammaire/valeurs/armure';
import type { PeriodeDHorloge } from '../data/schemas/grammaire/valeurs/durees';
import type { Offre } from '../data/schemas/grammaire/offre';
import type { acteReconnuSchema } from '../data/schemas/grammaire/motivation';
import { dataLabel } from '../data/schemas/dataLabel';
import { garanti } from '../lib/garanti';
import type { IdDeLieu } from '../lib/idDeLieu';
import { idDeLieuSchema } from '../data/schemas/grammaire/lieu';
import { catalogueDu } from './catalogueDu';
import { isOutOfAction } from './conditions';
import type { RaisonDuRefus } from './journal';
import {
  dansLeCreneau,
  rangDuMois,
  isNight,
} from './clock';
import type { StageOutcome } from './activities';
import type { Status } from './money';
import {
  memeLancer,
  type BodyShape,
  type CharKey,
  type Combatant,
  type ContexteDeTest,
  type Cuvee,
  type Difficulty,
  type EffectSource,
  type HitLocation,
} from './types';
import { relationBetween, type Camp, type CampDeLaRencontre } from './relations';
import { abattusVises, type Abattu } from './abattus';
import { classesDeCarriere, groupMatch } from './groups';
import { estOpAChoix } from './opAChoix';
import { presenceDuGuet } from './effectifs';
import { cibleDeRef, ciblePsy } from './psych/ciblage';
import { estNomDAttaqueGratuite, estNomDOpACrochet } from './famillesDOps';
import { opDemandeUnDe } from './faitsDOp';
import { drLu, estAuDR, valeurNonLiee, type DrsDuCtx } from './formule';
import { trouveDans } from './milieux';
import { t } from '../i18n';
import type { Formula } from './ops/formules';
import type { IssueDeTest } from './issueDeTest';
import type { CibleEnVue } from './psychology';
import type { GroupeEnRoute, SaisonDeMeteo } from './travelStages';
import { refCouvre, type Id, type RefDesignee } from '../data/schemas/grammaire/ref';
import type { StakeRef } from '../data';
import { actorStatus, ecartDeStatuts, statusMeets, statutTenu } from './social';
import { gelerLaConstante } from '../lib/gelerProfond';
import { estObjet } from '../lib/objet.mjs';
import { unitesDuTrapping } from './items/inventaire';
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
  tenuParLeGroupe,
  tenantDesigne,
  type CarteTenue,
  type MondeEnLecture,
  type TrajetEnLecture,
  etablissementsDesHeros,
  etablissementsDeLAdhesion,
  etablissementsDesSiens,
  memeVille,
  rivalDe,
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
} from './croissances';
import { faveursDe } from './favor';
import { intrigueRepond } from './intrigues';
import { etatDeLaJauge, jaugeDuCatalogue, palierDeLaJauge } from './jauges';
import { cleDuNoeud, refDeLieuDe, type RefDeLieuEcrite } from '../data/schemas/grammaire/lieu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { competenceCouverte } from '../data/schemas/catalogue/ids';
import { porteLeMarqueur } from '../data/schemas/catalogue/marqueurs';
import { collectionDuCatalogue, entreeDe, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { isSpellActive } from './dispel';
import { effetAgit } from './suspension';
import { getTestPolicy } from './testPolicy';
import { seuilDuPalier } from './tests';
// Type SEUL (effacé à la compilation — aucun cycle runtime) : `StakeRef` est la forme canonique de la
// zone d'enjeu, et la redéclarer ici serait la 2ᵉ source du même vocabulaire que #1117 combat.

export { poserEnjeu } from './enjeuDuTest';

/** Fenêtre horaire d'un trigger/Condition (heure-du-jour, `before` EXCLUSIF). Champs absents = borne
 *  ouverte ; objet vide = toujours vrai. Aucune dépendance — type structurel pur. */
export interface TemporalCondition {
  afterHour?: number;
  afterMinute?: number;
  beforeHour?: number;
  beforeMinute?: number;
}

/** EFFECTOP — la feuille PURE (engine) d'un `Flow` : applique des `GameOp` (Blessures/soin/État/charMod/
 *  Corruption/buffs… — vocabulaire PARTAGÉ avec les sorts, `engine/ops`) à une cible. C'est le DÉFAUT de
 *  la feuille générique `Flow<E>` ; la couche `state` élargit `E` à son union `Effect` (transition/
 *  dialogue/combat…). `on` = qui : `party`/`hero`/`navire` (scène, défaut `party` ; `navire` = le navire de
 *  campagne, `noyau/navireOps.ts`), `participants` (scène, branche d'un Test : cuit par `avecLesParticipants`),
 *  `compagnonsTemoins` (effet déclenché : cuit par `figerLEvenement`), `ciblesDuSort` (geste offert par un Sort : la cible du Sort
 *  contre qui il se joue, `ciblesDuGesteOffert`) ou `caster`/`target` (contexte d'incantation, résolu par le
 *  flux de sort). */
export interface EffectOp {
  type: 'ops';
  ops: GameOp[];
  on?: 'groupe' | 'porteurs' | 'heros' | 'navire' | 'membreAuHasard' | 'participants' | 'compagnonsTemoins' | 'ciblesDuSort' | 'caster' | 'target' | CibleDeRole | CibleDeVolontaires;
  heroId?: string;
  /** Cible de scène explicite portant sur les membres hors scène. */
  portee?: 'compagnie';
  /** Échéance d'HORLOGE (minute `gameTime`) des effets DURABLES posés par ces ops — BAKÉE sur la feuille
   *  (durée d'un consommable résolue AU BOIRE, `bakeConsumableFlow`) pour SURVIVRE aux suspensions (une
   *  branche de `test` voyage sérialisée dans un pending/meta, jamais une closure). Lue par `leafOpsCtx`
   *  à CHAQUE point d'application d'un EffectOp → `ctx.defaultUntilTime`. Absente = durée du contexte. */
  untilTime?: number;
  /** Libellé de SOURCE des ActiveEffect posés (nom du consommable) — baké avec `untilTime` (même raison). */
  label?: string;
  /** Entité SOURCE des ActiveEffect posés (le consommable, l'origine d'une op `delayed`), bakée avec `label` (même raison). */
  source?: EffectSource;
  /** DURÉE en jours des effets durables, TIRÉE une fois à l'application de la feuille puis bakée en
   *  `untilTime` (exclusive de lui) par l'exécuteur qui la résout (handler de scène `ops`). MDG 15 l.163, l.173 */
  pendantJours?: Formula;
}

/** Cible d'une feuille de SCÈNE : le ou les marins ÉPINGLÉS au rôle d'équipage `role` (`Combatant.shipRole`),
 *  forme de `crewTargetSchema`. MDG 15 l.173 */
export interface CibleDeRole { role: { id: Id<'crewRole'> } }

/** Cible d'une feuille de SCÈNE : les héros qui choisissent d'en être, chacun à son siège, sous `volontaires`
 *  (la question posée). MDG 15 l.154 */
export interface CibleDeVolontaires { volontaires: string }

/** OpsCtx d'une FEUILLE EffectOp : le contexte de l'appelant SURCHARGÉ par les champs bakés de la feuille
 *  (`untilTime` → durée d'horloge, `label` et `source` → provenance). SOURCE UNIQUE — tous les exécuteurs d'EffectOp
 *  (handler de scène `ops`, `runCombatFlow`, `runPureFlowLines`, runner de consommable) DOIVENT l'appliquer,
 *  sinon une branche suspendue perdrait sa durée (charMod permanent au lieu de « 2d10 minutes »). */
export function leafOpsCtx<C extends { defaultUntilTime?: number; label?: string; source?: EffectSource }>(base: C, e: EffectOp): C {
  if (e.pendantJours != null) throw new Error(`EffectOp${e.label ? ` « ${e.label} »` : ''} : \`pendantJours\` non résolu — seul le handler de scène \`ops\` le tire et le bake en \`untilTime\`.`);
  if (e.untilTime == null && e.label == null && e.source == null) return base;
  return {
    ...base,
    ...(e.untilTime != null ? { defaultUntilTime: e.untilTime } : {}),
    ...(e.label != null ? { label: e.label } : {}),
    ...(e.source != null ? { source: e.source } : {}),
  };
}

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
export type ActorField = 'woundsCurrent' | 'woundsMax' | 'altitude' | 'size' | 'cranDeTaille' | 'advantage' | 'blessuresRecues' | 'armureDuCorps' | 'armureDeLaTete' | 'armureTouchee' | 'armureDeLObjet' | 'armureDeMetal' | 'enCourse' | 'meilleureArme' | 'armesAPoudre' | 'piecesEnEtat' | 'allonge' | 'joursSansManger' | 'initiativeDeCombat' | 'age' | 'blessuresCritiques' | 'destin' | 'mouvement' | 'altitudeEnPieds' | 'excesDeProfondeur' | 'mats' | 'chance' | 'focalisation' | 'minutesDepuisCorruption' | 'heuresDepuisLaMort' | 'corruption' | 'peche' | 'echelonDeStatut';
/** Référence à UNE Caractéristique EFFECTIVE d'un acteur (`bonus:true` → son Bonus). Toutes les
 *  Caractéristiques sont exposées (pas de champ ad hoc) — lues par les seuils relatifs, ex. Voie d'eau
 *  « coule à Endurance » ⇔ `{who:'target', characteristic:'endurance'}` (MDG 13). */
export type CharRef = { who: ActorRef; characteristic: CharKey; bonus?: boolean };
/** SUJET d'une comparaison `compare` : `who` (cible/lanceur) × (une donnée fixe, la valeur/stacks d'un
 *  État nommé, une Caractéristique, les doses d'un objet prises ce jour, son écart de Statut avec l'autre acteur ou avec le lieu, ou la valeur d'une Compétence — 0 si absent → « la cible a l'État X » ⇔
 *  `{who:'target', condition:X} >= 1`). */
export type CompareSubject = { who: ActorRef; field: ActorField } | { who: ActorRef; etat: string | string[] } | CharRef | { who: ActorRef; skill: { id: string } } | { who: ActorRef; dosesDuJour: { id: string } } | { who: ActorRef; ecart: EcartDeStatut } | { who: ActorRef; ecartAvecLeLieu: 'echelon' } | { who: ActorRef; jauge: { id: string } };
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
  /** Armes tenues, par leur identité (`weaponIdentity`), lues par `has what:'arme'`. */
  armes?: string[];
  /** Les objets de l'acteur (`Combatant.items`), lus par `has what:'possession'` et par `hasItem` sous `provenance`. HEPG 40 l.5 ; EDOC 13 l.493 */
  objets?: Combatant['items'];
  /** Ceux qu'il porte ou tient (`isHeld`), lus par `has what:'possession'` sous `porte`. VDM 06 l.146 */
  objetsPortes?: Combatant['items'];
  /** Objets dont un effet agit sur l'acteur (`effetsAgissants`), lus par `has what:'objet'`. Absent : aucun. ZI 13 l.674 */
  objetsAgissants?: string[];
  /** Les Sorts connus (`sortsConnus`), lus par `has`. VDM 06 l.391 ; EDOC 13 l.493 */
  sorts?: string[];
  /** Effets durables qui agissent sur l'acteur (`effetsAgissants`), lus par `has what:'effet'`. HEPG 45 l.55 */
  effetsDurables?: { effet: string; surLeSort?: string; localisation?: HitLocation; groupe?: string }[];
  /** Séquelles durables de l'acteur (`Combatant.traumas`), lues par `has what:'sequelle'`. HEPG 45 l.55 */
  sequelles?: string[];
  /** Maladies que porte l'acteur, incubation comprise, guéries exclues, lues par `has what:'maladie'`. VDM 12 l.538 */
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
  /** Domaine du Chaos de l'acteur (`chaosDomainOf` — spec du Talent Magie du Chaos, EDOC 13) — lu par la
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
  /** L'acteur est-il profane (`isProfane`) ? Lu par la Condition `profane`. LDB 48 l.393 */
  profane?: boolean;
  /** L'acteur est-il hors de son terrain d'élection (`Combatant.offTerrain`) ? Lu par la Condition `horsDeSonTerrain`. */
  horsDeSonTerrain?: boolean;
  /** La forme de l'acteur, structure ou engin compris. Lue par la Condition `ouvrage`. */
  forme?: BodyShape;
  /** Valeur de chaque Compétence du catalogue (`skillBaseValue`, meilleure spécialisation possédée au sens de
   *  `possesses`, 0 sinon), lue par `compare` via `{who, skill}`. LDB 09 l.17, l.25, l.30 */
  competences?: Record<string, number>;
  /** L'acteur possède-t-il la Compétence désignée, l'une de ses spécialisations quand elle n'en nomme aucune (`possesses`) ?
   *  Lu par `has`. ADE II 04 l.162 */
  possede?: (ref: RefDesignee) => boolean;
  /** Points d'Armure PORTÉE au corps (`sourcesDArmureA`, hors Armure de Trait). LDB 63 l.13 */
  armureDuCorps?: number;
  /** Points d'Armure PORTÉE à la tête. VDM 12 l.837 */
  armureDeLaTete?: number;
  /** Points d'Armure PORTÉE à la Localisation `loc`, ou de la seule pièce `uid`, lus aux champs `armureTouchee` et `armureDeLObjet`. VDM 12 l.817, l.853 */
  armureA?: (loc: HitLocation, uid?: string) => number;
  /** Points d'Armure PORTÉE de métal, toutes Localisations (`sourcesDArmureA`). VDM 05 l.410 */
  armureDeMetal?: number;
  /** 1 si l'acteur court encore de son dernier Tour (`Combatant.aCouru`), 0 sinon. LDB 49 l.45 */
  enCourse?: number;
  /** Mètres au-dessus du sol (`altitudeDe`, `Combatant.altitude`), 0 au sol. VDM 04 l.329 */
  altitude?: number;
  /** Dégâts de la meilleure arme, hors Bonus de Force (`effectiveWeaponDamage`), 0 sans arme. LDB 62 l.135 */
  meilleureArme?: number;
  /** Nombre d'armes à poudre portées (`armeAPoudre`). LDB 14 l.34 */
  armesAPoudre?: number;
  /** Pièces du véhicule qui ne sont ni hors service (`ShipPoste.horsService`) ni détruites, 0 sans pièce. EW 17 l.32 */
  piecesEnEtat?: number;
  /** LDB 62 l.158 */
  allonge?: number;
  /** Valeur d'Initiative qui range l'acteur dans le combat (`Combatant.initiative`). SWC 05 */
  initiativeDeCombat?: number;
  /** Points de Corruption (`Combatant.corruption`). ADE3 47 l.21 */
  corruption?: number;
  /** Points de Péché (`Combatant.sinPoints`). ADE3 47 l.21 */
  peche?: number;
  /** Rang de l'Échelon de Statut (`ECHELONS_DE_STATUT`), absent sans Carrière. DSLF 024 l.13, l.37 */
  echelonDeStatut?: number;
  /** Jours consécutifs sans manger (`HungerState.days`), 0 nourri. CRB 039 l.191 */
  joursSansManger?: number;
  /** Doses prises ce jour, par objet (`Combatant.dosesDuJour`), lues par `compare` via `{who, dosesDuJour}`. MSRC 04 l.148 */
  dosesDuJour?: Readonly<Record<string, number>>;
  /** Blessures critiques portées (`Combatant.criticalWounds`). LDB 48 l.546 */
  blessuresCritiques?: number;
  /** Points de Chance (`Combatant.fortune`). LDB 42 l.187 */
  chance?: number;
  /** DR de la Focalisation en cours (`Combatant.focus`), 0 sans elle. VDM 02 l.326 */
  focalisation?: number;
  /** Minute de son dernier gain de Corruption (`Combatant.derniereCorruption`), absente s'il n'en a gagné aucun. LDB 43 l.91 */
  derniereCorruption?: number;
  /** Minute de sa mort (`Combatant.deces`) ; `Infinity` du mort qui vient de tomber. LDB 48 l.522 */
  mortA?: number;
  /** Âge en années (`HeroDetails.age`), absent d'une fiche qui n'en dit pas. LDB 05 l.711 */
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
  /** Statut effectif devant un public, les ids de ses Groupes (`actorStatus`), lu par `compare` via `{who, ecart}`. Absent sans
   *  carrière. LDB 08 l.9-11 ; DPG 19 l.101 */
  statut?: (devant: readonly string[]) => Status;
}

/** Le quantificateur d'une liste de membres (`partyWhoSchema`). */
export type Quantificateur = z.output<typeof partyWhoSchema>;

/** SÉLECTEUR de héros d'une Condition de groupe : le quantificateur du groupe (`auQuantificateur`), ou
 *  le héros que DÉSIGNE l'état de campagne `etat` (forme `heros`, `GameState.etats`) — EDO 02 l.91.
 *  Référence non désignée → le prédicat sélectionné est faux. */
export type PartySelector = Quantificateur | { etat: string };

export type { Condition } from '../data/schemas/grammaire/mecanique/conditions';

/** Ce que lisent d'un objet et de son porteur les Conditions de sa magie. ADE II 04 l.159-167 */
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
/** L'Activité dont un Test est celui, le gibier qu'il vise, un id d'objet, petit gibier sans, et les milieux du site où elle
 *  se joue. DSLF 118 l.17 ; DSLF 121 l.13-15 */
export interface ActiviteDuTest { id: string; gibier?: string; milieux: readonly string[] }

/** Ce qu'un corps trouve là où il se tient, lu par les Conditions du lieu et de l'arène, chacune son fait. */
export interface FaitsDuLieu {
  /** L'éclairage de sa case, quel que soit le regard, et l'id de son terrain (`terrains.json`) : aucun sans scène ni case. */
  readonly eclairage: Extract<Condition, { kind: 'eclairage' }>['est'][number] | undefined;
  readonly terrain: string | undefined;
  /** L'éclairage de chaque case du décor `id` de la scène, ou de l'objet au sol qu'il montre ; aucun s'il n'y est pas. VDM 08 l.530-534 */
  readonly eclairagesDuDecor: (id: string) => readonly NonNullable<FaitsDuLieu['eclairage']>[];
  /** Aucun intérieur ne l'abrite du ciel. */
  readonly pleinAir: boolean;
  /** Une vapeur baigne sa case, ou la brume le lieu. VDM 08 l.141 */
  readonly dansLaBrume: boolean;
  /** Le navire de campagne calcule l'Humeur de Manann. MDG 10 l.284 */
  readonly calculDHumeur: boolean;
  /** Les milieux du site (`milieux.json`). */
  readonly milieux: readonly string[];
  /** Les phénomènes de la magie du lieu (`arcane-phenomena.json`), et ceux des lieux à `kmALaRonde` de lui ; `enJeu` : les seuls que le jeu y a posés. HEPG 47 l.228 ; Lustria 53 l.136 */
  readonly phenomenes: (kmALaRonde?: Extract<Condition, { kind: 'phenomene' }>['kmALaRonde'], enJeu?: true) => readonly string[];
  /** Le palier de Saturation que déclare le lieu (`arcane-phenomena.json`). VDM 02 l.644 */
  readonly saturation: string | undefined;
  readonly enEspaceClos: boolean;
  /** Un adversaire vivant est dans sa Ligne de Vue ; aucun ne le voit, d'un au moins ; il est Engagé. */
  readonly foeInLoS: boolean;
  readonly hiddenFromFoes: boolean;
  readonly engaged: boolean;
  /** Distance (cases) à l'adversaire vivant le plus proche, +∞ sans aucun. */
  readonly nearestFoeDist: number;
  /** Il voit le lanceur, le point visé, ou un feu qui brûle (`feuMaxM`, la largeur de sa flamme au plus), et ne lui tourne pas le dos ; `auContact` : un feu du décor à portée de sa main, ou lui à portée de celle du lanceur ;
   *  `qui: 'adversaire'` : un adversaire du lanceur, quel qu'il soit. LDB 48 l.355-365 ; VDM 10 l.406 ; LDB 42 l.215 */
  readonly regarde: (cond: Omit<Extract<Condition, { kind: 'regarde' }>, 'kind'>) => boolean;
  /** Le score des jauges du navire de campagne à son bord, par id ; aucune hors de lui. MDG 15 l.85 */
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
   *  `devoirDIntermede`. Absent hors intermède. LDB 23 l.54-56 */
  devoirs?: Readonly<Record<string, true>>;
  /** La gravure inachevée du Flow, lue par la Condition `ouvrageSansDefaut`. DPG 33 l.49 */
  ouvrage?: { defaut?: true };
  /** La cuvée que brasse le Flow, lue par la Condition `brassageSansAtelier`. VDM 12 l.389 */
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
   *  ouvertes, lues par `issueDEtape`, les Activités qu'on y a tentées, lues par `activiteDEtape`, et `derniere`, l'Étape qui finit le trajet, lue par `derniereEtape`. Absents → elles sont fausses. EDOC 08 l.25, l.50, l.92, l.157 ; Lustria 83 l.72 ;
   *  LSS 36 l.21 ; MyEdO/game#6498 */
  enRoute?: { groupe?: GroupeEnRoute; etape?: { saison: SaisonDeMeteo['id']; issues: readonly StageOutcome[]; activites: readonly string[]; derniere: boolean }; betes?: Readonly<Record<string, readonly string[]>> };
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
  /** Le lancer dont le Flow se joue est-il une Incantation Critique : lu par `incantationCritique`. LDB 46 l.26-32 */
  incantationCritique?: boolean;
  /** Combien de cibles le lancer a atteintes : lu par `touches`. ADE3 64 l.21 */
  touches?: number;
  /** Le sort dont vient l'effet, et la cause de l'événement qui le déclenche — lus par la Condition `parCeSort`. EDOC 13 l.443 */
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
  /** Les Qualités des objets que vise l'effet, par id — lues par `objetVise`. VDM 02 l.300 */
  qualitesDeLObjetVise?: readonly string[];
  /** Le Sort dont l'effet se joue : à durée, de protection — lu par `sortEnJeu`. */
  sortEnJeu?: { durable: boolean; protecteur: boolean };
  /** Les alliés au contact du porteur — lus par `allieAuContact`, dont `tel` s'évalue avec l'allié pour `target`.
   *  Précalculés sur la `battle` par l'appelant. */
  alliesAuContact?: ActorView[];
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

/** Les `membres` satisfont-ils `pred` au quantificateur `who` : l'un d'eux (`any`), plus de la moitié (`majorite`), ou tous
 *  (`all`) ; faux sans membre. DPG 22 l.7, l.59 */
export function auQuantificateur<T>(who: Quantificateur, membres: readonly T[], pred: (m: T) => boolean): boolean {
  if (who === 'any') return membres.some(pred);
  if (who === 'all') return membres.length > 0 && membres.every(pred);
  return 2 * membres.filter(pred).length > membres.length;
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

/** Termes d'une Condition `flag` — « v1,!v2 », espaces tolérés : chaque drapeau NOMMÉ et sa négation.
 *  SOURCE UNIQUE du parse de `expr`, lue par `evalCondition` et par tout lecteur des drapeaux d'un paquet. */
export function flagTerms(expr: string): { flag: string; negated: boolean }[] {
  return expr.split(',').map((c) => c.trim()).filter(Boolean)
    .map((c) => (c.startsWith('!') ? { flag: c.slice(1), negated: true } : { flag: c, negated: false }));
}

/** Le lieu de la carte de l'état que désigne une Condition de lieu : son `lieu`, sinon le lieu évalué du monde
 *  (`MondeEnLecture.lieuEvalue`) ; `undefined` sans l'un ni l'autre, ou hors de la carte. MyEdO/game#5480 */
function lieuDeLaCondition(lieu: RefDeLieuEcrite | undefined, monde: MondeEnLecture | undefined): CarteTenue['places'][number] | undefined {
  const id = (lieu && refDeLieuDe(lieu).lieu) ?? monde?.lieuEvalue;
  return id === undefined ? undefined : monde?.worldMap?.places.find((p) => p.id === id);
}

/** Les `porteurs`, chacun réduit aux objets dont le sujet (`ItemInstance.spec`) couvre l'endroit `endroit` : l'une de ses
 *  routes ou l'une des régions de sa lignée. Seule relation entre un sujet et la carte, lue pour le trajet en cours
 *  (`objetsDuTrajet`) et pour un lieu du brouillard (`visiblePlaces`, `noyau/worldMap.ts`). EDOC 08 l.163 ; MDG 15 l.289 ;
 *  MyEdO/game#7023 */
export function objetsQuiCouvrent<I extends { spec?: string }>(
  porteurs: readonly { items?: readonly I[] }[], endroit: { routes: readonly string[]; regions: readonly string[] },
): { items: I[] }[] {
  const sujets = [...endroit.routes, ...endroit.regions];
  return porteurs.map((p) => ({ items: (p.items ?? []).filter((i) => i.spec !== undefined && sujets.includes(i.spec)) }));
}

/** Les `porteurs`, chacun réduit aux objets qui couvrent le trajet `trajet` (`objetsQuiCouvrent`) ; aucun hors trajet.
 *  EDOC 08 l.163 ; MDG 15 l.289 */
function objetsDuTrajet<I extends { spec?: string }>(porteurs: readonly { items?: readonly I[] }[], trajet: TrajetEnLecture | undefined): { items: I[] }[] {
  return trajet ? objetsQuiCouvrent(porteurs, { routes: [trajet.route], regions: trajet.regions }) : [];
}

/** Un côté d'une comparaison lu sur son acteur : valeur d'un État (par nom), Caractéristique (+Bonus), Compétence ou champ
 *  fixe ; `undefined` sans l'acteur. */
function lireLeSujet(sel: CompareSubject, ctx: ConditionCtx): number | undefined {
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
    return a.statut && autre?.statut && ecartDeStatuts(sel.ecart, a.statut(autre.groups), autre.statut(a.groups));
  }
  if (sel.field === 'armureTouchee') return ctx.location && a.armureA?.(ctx.location);
  if (sel.field === 'armureDeLObjet') return ctx.location && ctx.source?.exemplaire !== undefined ? a.armureA?.(ctx.location, ctx.source.exemplaire) : undefined;
  if (sel.field === 'minutesDepuisCorruption') return a.derniereCorruption === undefined ? undefined : ctx.gameTime - a.derniereCorruption;
  if (sel.field === 'heuresDepuisLaMort') return a.mortA === undefined ? undefined : Math.max(0, ctx.gameTime - a.mortA) / 60;
  return a[sel.field];
}

/** La valeur de droite d'une comparaison : un nombre, ou un sujet lu sur son acteur à son `facteur`. */
function valeurComparee(v: number | (CompareSubject & { facteur?: number }), ctx: ConditionCtx): number | undefined {
  if (typeof v === 'number') return v;
  const lue = lireLeSujet(v, ctx);
  return lue == null ? lue : lue * (v.facteur ?? 1);
}

/** L'id que désigne `r` : l'argument de l'objet jugé, ou le sien. */
const designation = (r: { readonly id: string }, magie: MagieEnLecture | undefined): string | undefined => (designeLArgument(r) ? magie?.arg : r.id);

/** Le fait `fait` du lieu de `qui` pour la Condition `kind`. Un contexte sans lui LÈVE : la Condition y serait fausse en silence. */
function faitLu<K extends keyof FaitsDuLieu>(ctx: ConditionCtx, kind: Condition['kind'], fait: K, qui: ActorRef = 'target'): FaitsDuLieu[K] | undefined {
  if (!ctx.faitsDuLieu) throw new Error(`Condition « ${kind} » : aucun fait du lieu dans le contexte — seuls les contextes du combat, des sorts, des consommables et des Tests (\`faitsDuLieu\`, src/noyau/faitsDuLieu.ts) la résolvent.`);
  const faits = ctx.faitsDuLieu(qui);
  if (faits && !(fait in faits)) throw new Error(`Condition « ${kind} » : fait du lieu « ${fait} » absent du contexte`);
  return faits?.[fait];
}

export function evalCondition(cond: Condition, ctx: ConditionCtx, cat: Catalogue = catalogueDuProcessus()): boolean {
  switch (cond.kind) {
    case 'always': return true;
    case 'flag':
      return flagTerms(cond.expr).every((t) => (t.negated ? !ctx.flags[t.flag] : !!ctx.flags[t.flag]));
    case 'time': return dansLeCreneau(ctx.gameTime, cond.window, cat);
    case 'hasItem': {
      const need = Math.max(1, cond.count ?? 1);
      const id = cond.objet?.id;
      const { target, caster } = ctx;
      const porteurs = cond.provenance ? (target ? [{ items: caster?.objets?.filter((i) => i.provenance === target.id) }] : [])
        : cond.portee === 'compagnie' ? ctx.compagnie?.porteurs : ctx.party;
      return unitesDuTrapping(cond.duTrajet ? objetsDuTrajet(porteurs ?? [], ctx.monde?.trajet) : porteurs ?? [], id, cat) >= need;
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
      const designe = tenantDesigne(cond.tenant, { etats: ctx.etats, compagnies: ctx.monde.compagnies, compagnieDuGroupe: ctx.monde.compagnieDuGroupe });
      const lieu = cond.lieu ? refDeLieuDe(cond.lieu) : ctx.monde.lieuEvalue && { lieu: ctx.monde.lieuEvalue };
      return designe !== undefined && lieu !== undefined && memeTenant(tenantDe(ctx.monde, lieu), designe);
    }
    case 'dirigeant': {
      const monde = ctx.monde;
      const lieu = lieuDeLaCondition(cond.lieu, monde);
      if (!lieu || !monde) return false;
      const auLieu: ConditionCtx = { ...ctx, monde: { ...monde, lieuEvalue: lieu.id } };
      const sieges = collectionDuCatalogue('lieuxServices', monde.cat).filter((s) => s.siege && evalCondition(s.siege.tenueSi, auLieu, cat)).map((s) => s.id);
      const vacants = structuresVacantes(lieu, monde);
      return etablissementsBatis(lieu, sieges, monde.cat).some((sv) => !vacants.has(sv.id) && tenuParLeGroupe(monde, tenantDe(monde, { lieu: lieu.id, etablissement: sv.id })));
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
        return etablissementsBatis(l, cond.sortes, monde.cat).filter((s) => !vacants.has(s.id)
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
    case 'blocus': {
      const lieu = lieuDeLaCondition(cond.lieu, ctx.monde);
      return !!lieu && ctx.monde!.blocus[lieu.id] === true;
    }
    case 'jungle': {
      const lieu = lieuDeLaCondition(cond.lieu, ctx.monde);
      return !!lieu && (ctx.monde!.jungle[lieu.id] ?? 0) > 0;
    }
    case 'terreTenue': { // Hors de tout monde, l'Empire. ADE3 17 l.51
      if (!ctx.monde) return true;
      const lieu = lieuDeLaCondition(cond.lieu, ctx.monde);
      return !!lieu && ctx.monde.terreTenue(lieu.id);
    }
    case 'presenceDuGuet': return presenceDuGuet(lieuDeLaCondition(cond.lieu, ctx.monde)) !== undefined;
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
    case 'factionDuGroupe': return !!ctx.monde && factionDuGroupe(ctx.monde) === cond.faction.id;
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
    case 'regle': return regleActive(cond.rule.id, ctx.monde?.cat ?? cat) === cond.value;
    case 'etat': {
      const v = ctx.etats?.[cond.etat];
      return v !== undefined && (cond.value === undefined || v === cond.value);
    }
    case 'compare': {
      const lhs = lireLeSujet(cond.subject, ctx);
      if (typeof cond.value === 'object' && 'tire' in cond.value) return valeurNonLiee(cond.value);
      const rhs = valeurComparee(cond.value, ctx);
      if (lhs == null || rhs == null) return false; // acteur absent → false
      return applyCompareOp(lhs, cond.op, rhs);
    }
    case 'interlocuteur': return cond.echelon !== undefined ? cond.echelon === ctx.interlocuteur?.statut?.tier : cond.cibleDuSort !== undefined ? cond.cibleDuSort === ctx.interlocuteur?.id : !!ctx.interlocuteur && (cond.groupes ?? []).some((g) => groupMatch(g, ctx.interlocuteur!.groups, cat));
    case 'ecartAvecLInterlocuteur': {
      const testeur = ctx.target?.statut;
      const autre = ctx.interlocuteur?.statut;
      return !!testeur && !!autre && applyCompareOp(ecartDeStatuts(cond.ecart, testeur(ctx.interlocuteur!.groups), autre), cond.op, cond.value);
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
    case 'maladresse': return ctx.issue?.maladresse === true;
    case 'double': return ctx.issue?.double === true;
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
    case 'engaged': return cond.auDebutDuTour ? !!ctx.engageAuDebutDuTour : !!faitLu(ctx, cond.kind, 'engaged');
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
    case 'pleinAir': return !!faitLu(ctx, cond.kind, 'pleinAir');
    case 'dansLaBrume': return !!faitLu(ctx, cond.kind, 'dansLaBrume');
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
    case 'activiteDEtape': return ctx.enRoute?.etape?.activites.includes(cond.activite.id) === true;
    case 'allieAuContact': {
      if (!ctx.alliesAuContact) throw new Error('Condition « allieAuContact » : aucun relevé des alliés au contact dans le contexte — seul le dispatcher de combat (`applyTriggeredEffects`) la résout.');
      return ctx.alliesAuContact.some((allie) => evalCondition(cond.tel, { ...ctx, target: allie }, cat));
    }
    case 'testDAction': return ctx.actionDuTest === cond.action.id;
    case 'testDActivite': return ctx.activiteDuTest?.id === cond.activite.id
      && (cond.gibier === undefined || ctx.activiteDuTest.gibier === cond.gibier?.id)
      && (cond.milieux === undefined || trouveDans(ctx.activiteDuTest.milieux, cond.milieux, cat));
    case 'roundDeCombat': return !!ctx.roundDeCombat;
    case 'forceDuCamp': return ctx.camps?.force(cond.camp) !== undefined && ctx.camps.force(cond.camp)! <= cond.atOrBelowPercent;
    case 'lieuTenu': return (ctx.camps?.tenue(cond.camp, cond.zone.id) ?? 0) >= cond.rounds;
    case 'surLesEaux': {
      const eaux = ctx.eaux?.();
      return !!eaux && (!cond.voie || eaux.voie === cond.voie.id) && (!cond.connues || eaux.connues);
    }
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
      if (cond.what === 'effet') return (a.effetsDurables ?? []).some((e) => e.effet === cond.effet && (!cond.surLeSort || e.surLeSort === cond.surLeSort.id) && (!cond.localisation || e.localisation === cond.localisation) && (!cond.groupe || e.groupe === cond.groupe.id));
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
    case 'skill':
      return matchParty(ctx, cond.who ?? 'any', (m) => (m.skills ?? []).some((s) =>
        competenceCouverte({ id: cond.id, spec: cond.spec }, s, cat) && (s.advances ?? 0) >= (cond.advances ?? 0)));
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
      if (cond.nombre === undefined) return matchParty(cadre, cond.who ?? 'any', porte);
      return (cadre.party ?? []).filter((m) => m.id !== ctx.caster?.id && !m.dead && !isOutOfAction(m, cat) && porte(m)).length >= cond.nombre;
    }
    case 'sorts': return matchParty(ctx, cond.who ?? 'any', (m) => (cond.domain ? domainSpellsKnown({ ...m, spells: m.spells?.filter((id) => !cond.hors?.some((x) => x === id)) }, cond.domain.id, cat) : (m.spells ?? []).filter((id) => cond.spells?.some((x) => x === id)).length) >= cond.min);
    case 'species': return matchParty(ctx, cond.who ?? 'any', (m) => m.species === cond.id);
    case 'race': return matchParty(ctx, cond.who ?? 'any', (m) => entreeDe('species', m.species, cat)?.refChar.id === cond.id);
    case 'motivation': return matchParty(ctx, cond.who ?? 'any', (m) => m.motivation === cond.id);
    case 'status': return matchParty(ctx, cond.who ?? 'any', (m) => statusMeets(cond.carriere === 'entree' ? statutTenu({ career: m.career }, cat) : ctx.interlocuteur?.prete?.(ctx.interlocuteur.groups) ?? actorStatus(m, cat, ctx.interlocuteur?.groups), cond.atLeast));
    case 'all': return cond.of.every((c) => evalCondition(c, ctx, cat));
    case 'any': return cond.of.some((c) => evalCondition(c, ctx, cat));
    case 'not': return !evalCondition(cond.of, ctx, cat);
  }
}

/** Les Conditions vraies d'un monde ou d'un site entiers, quel que soit le corps jugé. */
const KINDS_SANS_CORPS: ReadonlySet<Condition['kind']> = new Set<Condition['kind']>(['always', 'time', 'pleinAir', 'calculDHumeur', 'milieu', 'phenomene', 'astreVisible', 'environnement', 'casterChaosDomain']);

/** Le côté `c` d'une comparaison se lit-il sur le lanceur, sans l'autre acteur ? */
const luDuLanceurSeul = (c: object): boolean => 'who' in c && c.who === 'caster' && !('ecart' in c);

/** Ce que `cond` lit de la cible : son corps, à défaut sa case seule, ou rien, quand le lanceur et le lieu suffisent à la juger. */
export function cibleLue(cond: Condition): 'corps' | 'case' | undefined {
  switch (cond.kind) {
    case 'all': case 'any': {
      const lues = cond.of.map(cibleLue);
      return lues.includes('corps') ? 'corps' : lues.find((l) => l !== undefined);
    }
    case 'not': return cibleLue(cond.of);
    case 'eclairage': case 'terrain': return cond.who === 'caster' ? undefined : 'case';
    case 'regarde': return cond.who ? undefined : 'corps';
    case 'hasItem': return cond.portee === 'compagnie' && !cond.provenance ? undefined : 'corps'; // VDM 02 l.571
    case 'compare': return luDuLanceurSeul(cond.subject) && (typeof cond.value === 'number' || luDuLanceurSeul(cond.value)) ? undefined : 'corps';
    case 'capability': case 'has': case 'visiblePassive': case 'personnageJoueur': case 'navire': case 'ouvrage': case 'immunitePsychologique': case 'profane': return cond.who === 'caster' ? undefined : 'corps';
    default: return KINDS_SANS_CORPS.has(cond.kind) ? undefined : 'corps';
  }
}

/** La table de `tables` qui se joue à la place de `tableId`, `undefined` si aucune : la remplaçante dont la Condition est
 *  vraie sous `ctx` (`remplace`), puis celle qui la remplace, jusqu'à épuisement, chacune une fois. Les tables `levees` ne remplacent rien.
 *  Lustria 87 l.7 ; Lustria 86 l.5 ; VDM 02 l.218, l.243 */
export function tableQuiRemplace(
  tables: readonly { readonly id: string; readonly remplace?: { readonly tables: readonly string[]; readonly when: Condition } }[],
  tableId: string, ctx: ConditionCtx, cat: Catalogue, levees: readonly string[] = [],
): string | undefined {
  const remplacante = tables.find(({ id, remplace }) => !levees.includes(id) && remplace?.tables.includes(tableId) && evalCondition(remplace.when, ctx, cat));
  return remplacante && (tableQuiRemplace(tables, remplacante.id, ctx, cat, [...levees, remplacante.id]) ?? remplacante.id);
}

/** Les Conditions fausses sous `ctx` qui tiennent `cond` fermée : chacune de ses conjointes, ou `cond` elle-même. HEPG 35 l.37 */
export function conditionsManquantes(cond: Condition, ctx: ConditionCtx, cat: Catalogue): Condition[] {
  if (cond.kind === 'all') return cond.of.flatMap((c) => conditionsManquantes(c, ctx, cat));
  return evalCondition(cond, ctx, cat) ? [] : [cond];
}

/** La raison de la fermeture de l'accès `acces` sous `ctx`, ou `null` : il est ouvert. Source unique du verdict d'un
 *  accès réservé (`Acces`), route, établissement, offre et Activité de voyage ; `when` posé exige `refus` (`refuserLAccesMuet`). PUR. */
export function refusDAcces(acces: Pick<Offre, 'when' | 'refus'>, ctx: ConditionCtx, cat: Catalogue = catalogueDu({ catalogue: ctx.monde?.cat })): Extract<RaisonDuRefus, { motif: 'accesReserve' }> | null {
  if (acces.when === undefined || evalCondition(acces.when, ctx, cat)) return null;
  const refus = garanti(acces.refus, 'refus', 'accès réservé');
  return { motif: 'accesReserve', texte: dataLabel((refus.cas?.find((c) => evalCondition(c.when, ctx, cat)) ?? refus).texte) };
}

/** Ce que la faction du groupe décide seule de la condition `cond` sous `ctx`, tout le reste pouvant changer ; `undefined` : elle n'en décide pas. */
function verdictDeLaFaction(cond: Condition, ctx: ConditionCtx): boolean | undefined {
  if (cond.kind === 'factionDuGroupe') return evalCondition(cond, ctx);
  if (cond.kind === 'not') { const v = verdictDeLaFaction(cond.of, ctx); return v === undefined ? undefined : !v; }
  if (cond.kind !== 'all' && cond.kind !== 'any') return undefined;
  const verdicts = cond.of.map((c) => verdictDeLaFaction(c, ctx)), decisif = cond.kind === 'any';
  return verdicts.includes(decisif) ? decisif : verdicts.includes(undefined) ? undefined : !decisif;
}

/** L'accès `acces` est-il fermé à la faction du groupe, quoi qu'elle fasse ? PUR. MyEdO/game#7875 */
export const fermeALaFaction = ({ when }: Pick<Offre, 'when'>, ctx: ConditionCtx): boolean => when !== undefined && verdictDeLaFaction(when, ctx) === false;

/** Construit le contexte d'évaluation depuis l'état de jeu (drapeaux/horloge/groupe/bourse) — source
 *  UNIQUE pour que tous les sites (triggers, `si`, choix de dialogue) lisent le MÊME état. */
export function conditionCtx(s: { flags: Record<string, boolean>; gameTime: number; party?: ConditionCtx['party']; money?: Purse; etats?: Record<string, string>; activites?: Readonly<Record<string, number>>; devoirs?: Readonly<Record<string, true>> }): ConditionCtx {
  return { flags: s.flags, gameTime: s.gameTime, party: s.party, money: s.money, etats: s.etats, ...(s.activites !== undefined ? { activites: s.activites } : {}), ...(s.devoirs !== undefined ? { devoirs: s.devoirs } : {}) };
}

/** Spécification d'un jet de compétence/caractéristique différé (→ modale) : la sortie de `flowTestSchema`
 *  (`data/schemas/grammaire/mecanique/tests.ts`), sans les branches (portées par le nœud Flow `test`), dont l'enjeu
 *  s'élargit aux formes du MOTEUR (`StakeRef` : valeurs calculées, enjeu dérivé du porteur). Sa décision
 *  comporte les Conditions que le moteur évalue (`JetDecidable`). */
export interface FlowTest extends Omit<z.output<typeof flowTestSchema>, 'stake' | 'opposed' | keyof JetDecidable>, JetDecidable {
  stake?: StakeRef;
  opposed?: Opposition;
  /** L'identifiant du héros choisi pour une action de scène. MyEdO/game#5251 */
  testeur?: z.output<typeof testDeSceneSchema>['testeur'];
  /** L'id de l'autre partie du Test, que nomme son émetteur (`JetDeTest.autrePartie`). LDB 43 l.200 */
  autrePartie?: string;
  /** Chaque héros vivant admis fait le Test (`runFlow`). EDOC 08 l.227 */
  chacun?: z.output<typeof flowTestDeSceneSchema>['chacun'];
  /** Les voies au choix : le Test se jette sur celle que les joueurs retiennent, la meilleure présélectionnée.
   *  EDOC 08 l.27 ; ZI 13 l.314 ; LDB 12 l.195 */
  ou?: z.output<typeof flowTestDeSceneSchema>['ou'];
  /** L'auteur du Flow jette le Test, dont les branches visent la cible ; sans lui, sa cible. CRB 071 l.408 ; HEPG 36 l.29 ; #7491 */
  jeteur?: 'auteur';
  /** Le dé que le Test vaut, sans jet ni relance, quand sa Condition est vraie. SWC 05 l.125 */
  deImpose?: { when: Condition; de: 100 };
  /** La cible montée peut faire jeter sa monture à sa place, ses branches visant la cible. VDM 06 l.403 */
  parLaMonture?: true;
  /** L'un des gens à bord du véhicule visé jette à sa place, ses branches visant le véhicule. MDG 04 l.150 */
  parLeBord?: true;
  /** La valeur que l'auteur qui jette le Test compte au moins (`skillBaseValue`). TT 11 l.248 */
  value?: number;
  /** Le Test se refait pour chacun des pions de cet État que la cible porte quand il s'ouvre, aucun sans pion. TOS 28 l.107 */
  parPion?: { id: Id<'etat'> };
  /** Tiré par le noyau sans fenêtre ni influence. LDB 23 l.118 ; CRB 048 l.90 */
  secret?: z.output<typeof testDeSceneSchema>['secret'];
  /** Les cases que le Test examine à la vue, dont l'éclairage pour chaque testeur pose ses sources. CRB 024 l.31 */
  regarde?: z.output<typeof testDeSceneSchema>['regarde'];
  /** Le Trait Psychologique auquel le Test résiste sous le contexte `psych`, et les Groupes de sa source : le moteur les
   *  pose. LDB 21 l.27 ; GMB 23 l.23 */
  psych?: string;
  psychGroups?: readonly string[];
  /** L'État que sa réussite retire au testeur : le moteur le pose (`avecLeContexteDEtat`). LDB 48 l.353 */
  etat?: string;
  /** L'interlocuteur du dialogue fait le Test. ADE II 04 l.498 */
  interlocuteur?: z.output<typeof testDeSceneSchema>['interlocuteur'];
}

/** Les champs de la DÉCISION d'un `FlowTest`, lus par `resoudreFlowTest` (`engine/decisionDuTest.ts`) seul. */
export const CHAMPS_DE_DECISION = ['when', 'onlyGroups', 'exceptGroups', 'difficultyBy', 'easierIf'] satisfies readonly (keyof FlowTest)[];
/** Un champ de `CHAMPS_DE_DECISION`. */
export type ChampDeDecision = (typeof CHAMPS_DE_DECISION)[number];

/** Le Test que son PORTEUR fixe (`testFixeSchema`, `porteurDeTestFixe`, `grammaire/mecanique/tests.ts`) : les champs `K`
 *  exigés, aucune décision. */
export type JetFixe<K extends 'skill' | 'difficulty' = never> = z.output<typeof testFixeSchema> & Required<Pick<z.output<typeof testFixeSchema>, K>>;

/**
 * Un nœud de Flow, GÉNÉRIQUE sur le type de sa FEUILLE `E` (défaut `EffectOp` — engine pur ; la couche
 * `state` instancie `Flow<Effect>`), du Test `T` de ses nœuds `test` et du coût d'Avantage `C` de ses
 * `choix`, et de la Condition `D` des nœuds `si`. `arbreDeFlow` (`grammaire/mecanique/fabrique.ts`) compose les
 * sorties de ces schémas dans chaque arbre (par exemple le Flow de scène, `FlowDeScene`). Huit formes, RÉCURSIVES, jamais cycliques :
 *  - `sequence` : exécute `etapes` dans l'ordre (forme Flow d'une liste d'effets) ;
 *  - `effet`    : une feuille — applique un effet `E` (action) ;
 *  - `si`       : évalue `condition` (PUR) → `alors` / `sinon` ;
 *  - `test`     : jet ALÉATOIRE interactif → `reussite` / `echec` (forme Flow d'`Effect.test`) ;
 *  - `choix`    : DÉCISION du joueur (≠ `test` aléatoire, ≠ `si` état) → le `flow` de l'une de ses `options`,
 *    nommées par id, son coût payé. Primitive FONDAMENTALE des réactions de combat
 *    (Frappe Réactive « vous POUVEZ tenter », Déstabilisante « vous POUVEZ dépenser 2 Av ») et, à
 *    terme, des choix de dialogue/pièges. Son exécuteur (`resolveFlowChoice`) pousse une étape-choix
 *    GÉNÉRIQUE `choixDeclenche` (`pushCombatStep` + applier unique) — il n'invente pas de mécanisme ;
 *  - `repartition` : l'auteur du Flow désigne une cible, `count` + `parDR` fois, et `effects` se joue sur elle, ou, sans
 *    eux, les effets du sort sur sa Zone d'Effet autour d'elle ; seul un sort en porte, joué une fois par lancer. VDM 06 l.427 ; VDM 07 l.478 ;
 *  - `pourChaque` : un sous-Flow contre chaque adversaire Engagé, d'une manœuvre (`parAdversaireEngage`) ;
 *  - `repeter`  : `faire` joué `fois` fois, en passages ordinaires (`passagesDuFlow`), d'un Sort (`repetitions`).
 */
export type Flow<E = EffectOp, T = FlowTest, C = CoutDuChoix, D = Condition> = ArbreDeFlow<E, T, C, D>;

/** Mot RÉSERVÉ de `scheduleRespawn.creature`, la créature DÉFUNTE elle-même (`noyau/combat/crochets › programmerLaReconstitution`). */
export const SELF_REF = 'self';
/** Une donnée (effets, passifs, variantes) lit-elle l'argument de son instance quelque part : par le gabarit `ARG_TEMPLATE`,
 *  ou par un Test `argGroup` ? Une option à source d'entrées (`parmi`) remplit le sien. */
export function litLArgumentDeLInstance(donnee: unknown): boolean {
  const texte = JSON.stringify(donnee ?? null, (_cle, v: unknown) => (v !== null && typeof v === 'object' && 'parmi' in v && 'flow' in v && 'id' in v ? null : v));
  return texte.includes(`"${ARG_TEMPLATE}"`) || texte.includes('"argGroup":true');
}

/** Le NŒUD `test` seul — la forme UNIQUE du jet en donnée (jet + conséquence des deux branches), telle
 *  qu'un porteur l'épingle hors d'un Flow complet (rangée de Critique, cycle de maladie). */
export type FlowTestNode<E = EffectOp, T = FlowTest, C = CoutDuChoix, D = Condition> = Extract<Flow<E, T, C, D>, { kind: 'test' }>;

/** Une option d'un nœud `choix`. */
export type OptionDeChoix<E = EffectOp, T = FlowTest, C = CoutDuChoix, D = Condition> = Extract<Flow<E, T, C, D>, { kind: 'choix' }>['options'][number];

/** Le nœud qui laisse l'auteur du Flow désigner une cible par effet. VDM 06 l.427 */
export type NoeudDeRepartition<E = EffectOp, T = FlowTest, C = CoutDuChoix, D = Condition> = Extract<Flow<E, T, C, D>, { kind: 'repartition' }>;

/** L'option qui se joue sans décision quand les autres se ferment ou se refusent : la dernière, toujours ouverte
 *  (`refuserLesOptions`, `grammaire/mecanique/fabrique.ts`). */
export const optionDOffice = <O>(options: readonly O[]): O => options[options.length - 1];

/** Le même `choix`, le `flow` de chaque option réécrit par `f`. */
export const parOption = <E, T, C, D>(noeud: Extract<ArbreDeFlow<E, T, C, D>, { kind: 'choix' }>, f: (flow: ArbreDeFlow<E, T, C, D>) => ArbreDeFlow<E, T, C, D>): ArbreDeFlow<E, T, C, D> =>
  ({ ...noeud, options: noeud.options.map((o) => (o.flow ? { ...o, flow: f(o.flow) } : o)) });

/** Flow vide (séquence sans étape) — neutre, sûr comme valeur par défaut d'un consommateur. Partagé
 *  par la donnée comme par l'état : gelé à sa définition (#2097). */
export const EMPTY_FLOW = gelerLaConstante<{ kind: 'sequence'; etapes: [] }>({ kind: 'sequence', etapes: [] });

/** DÉCLENCHEUR d'un effet déclenché : la sortie d'`effectTriggerSchema` (`data/schemas/grammaire/mecanique/declencheurs.ts`). */
export type EffectTrigger = z.output<typeof effectTriggerSchema>;

/** Les déclencheurs où `resolveFreeAttacks`, `jouerLesAttaquesDuDebutDeRound` au début du Round, ou `jouerLesAttaquesDeFin` à la fin du combat (`noyau/combat/finDeCombat.ts`), joue
 *  l'attaque gratuite d'un effet déclenché, dont le `trigger` les lit : à tout autre, le bus (`applyTriggeredEffects`) saute le Flow qui en porte une. #5676 */
export const DECLENCHEURS_D_ATTAQUE_GRATUITE = ['onHit', 'onCharged', 'onGainCondition', 'onRoundStart', 'onCombatEnd'] as const satisfies readonly EffectTrigger[];
export type DeclencheurDAttaqueGratuite = (typeof DECLENCHEURS_D_ATTAQUE_GRATUITE)[number];

/** Les déclencheurs de l'issue d'un Test du porteur (`jouerLIssueDuTest`), les seuls à porter le Test joué. */
export const DECLENCHEURS_DE_L_ISSUE_D_UN_TEST = ['onOwnTestFailed', 'onOwnTestPassed'] as const satisfies readonly EffectTrigger[];

/** Les déclencheurs qui se tirent hors du combat : l'horloge (`noyau/clockHooks.ts`), le déplacement (`emettreLeDeplacement`), le voyage, la chasse, le gain de Corruption
 *  (`jouerLeGainDeCorruption`), le délit (`jouerLeDelit`), l'acte accompli (`jouerLAgression`, `jouerLePort`, `jouerLActivite`, `jouerLAugmentation`),
 *  l'issue d'un Test (`jouerLIssueDuTest`), l'issue décidée (`jouerLIssueChoisie`) et le champ de bataille traversé
 *  (`traverserLeChamp`). La grammaire y refuse l'op à dé et l'op à crochet. #5676 */
export const DECLENCHEURS_HORS_COMBAT = ['onHorloge', 'onWake', 'onDeplacement', 'onRencontre', 'onFinDuVoyage', 'onAvantDEntrer', 'onProieTrouvee', 'onGainDeCorruption', 'onDelit', 'onEtatPsychologique', 'onAgression', 'onPort', 'onActivite', 'onAugmentation', ...DECLENCHEURS_DE_L_ISSUE_D_UN_TEST, 'onIssueChoisie', 'onDeplacement'] as const satisfies readonly EffectTrigger[];

/** Ceux d'entre eux dont les ops n'ouvrent aucun dé : l'échéance d'horloge, elle, attend le sien (`clockHooks.jouerLEcheance`,
 *  clôture `echeancesDHorloge`). #7587 */
export const DECLENCHEURS_SANS_DE = ['onWake', 'onOwnTestFailed', 'onAgression', 'onPort', 'onActivite', 'onAugmentation'] as const satisfies readonly (typeof DECLENCHEURS_HORS_COMBAT)[number][];

/** CIBLE(S) d'un effet déclenché : la sortie d'`effectTargetingSchema` (`data/schemas/grammaire/mecanique/declencheurs.ts`). */
export type EffectTargeting = z.output<typeof effectTargetingSchema>;

/** Effet DÉCLENCHÉ : la sortie de `triggeredEffectSchema` (`data/schemas/grammaire/mecanique/opsRecursives.ts`), plus ce que le
 *  jeu lui pose. */
export type TriggeredEffect = EffetDeclencheMoteur & {
  /** ENTITÉ SOURCE — JAMAIS authorée : posée à l'ÉNUMÉRATION par `effectSourcesOf`
   *  (`src/noyau/triggeredEffects.ts`), qui seule sait de quelle entité l'effet est tiré. Voyage jusqu'à
   *  l'`OpsCtx` du dispatch → ancre les `ActiveEffect` posés sur leur fiche de règle. */
  source?: EffectSource;
  /** L'acte où le jeu reconnaît la Motivation du porteur, ou l'infraction à un commandement de son dieu
   *  (`effectSourcesOf`). LDB 17 l.81-83 ; LDB 40 l.25-31 */
  acte?: ActeReconnu;
  /** Le lanceur du Sort dont l'effet actif porte celui-ci (`sourcesDesEffetsActifs`). */
  lanceurId?: string;
};

/** Un acte reconnu : ce qu'il vise (`acteReconnuSchema`), sa clé dans `Combatant.actesReconnus`, la période où il ne paie
 *  qu'une fois, et `consenti` : il ne paie que si le porteur y a consenti (`Combatant.infractionsConsenties`).
 *  LDB 17 l.81-83 ; LDB 40 l.25-31 */
export type ActeReconnu = Omit<z.output<typeof acteReconnuSchema>, 'id' | 'label' | 'maison'> & { cle: string; uneFoisPar: PeriodeDHorloge; consenti?: true };

/** Enveloppe une liste d'effets-feuilles (`Effect[]`) en un Flow `sequence` de `effet` — pont de
 *  migration des consommateurs (`Trigger.effects`, `DialogueChoice.effects`) vers le Flow, sans réécrire
 *  la donnée. GÉNÉRIQUE sur la feuille (défaut `EffectOp`). */
export function flowFromEffects<E = EffectOp, T = FlowTest, C = CoutDuChoix>(effects: E[] | undefined): ArbreDeFlow<E, T, C, never, NoeudsCommuns> {
  return { kind: 'sequence', etapes: (effects ?? []).map((effet) => ({ kind: 'effet', effet })) };
}

/**
 * Aplatit un Flow SANS Test ni `si` non résolu en une liste d'effets-feuilles (les `si` sont évalués
 * contre `ctx`). Couvre `sequence`/`effet`/`si`. Un nœud `test`/`choix` lève — son exécution est interactive
 * (store). Utile pour les consommateurs purement séquentiels et pour tester la résolution des branches `si`. */
export function flattenFlow<E = EffectOp>(flow: Flow<E>, ctx: ConditionCtx, cat: Catalogue = catalogueDuProcessus()): E[] {
  switch (flow.kind) {
    case 'effet': return [flow.effet];
    case 'sequence': return flow.etapes.flatMap((s) => flattenFlow(s, ctx, cat));
    case 'si': {
      const branch = evalCondition(flow.condition, ctx, cat) ? flow.alors : flow.sinon;
      return branch ? flattenFlow(branch, ctx, cat) : [];
    }
    case 'test':
      throw new Error('flattenFlow: un nœud `test` est interactif — utiliser runFlow (store).');
    case 'choix':
    case 'repartition':
      throw new Error(`flattenFlow: un nœud \`${flow.kind}\` est interactif — utiliser runFlow (store).`);
    case 'pourChaque':
    case 'repeter':
      throw new Error(`flattenFlow: un nœud \`${flow.kind}\` ne se joue qu’au walker de combat — utiliser runCombatFlow.`);
    case 'quantite':
      throw new Error('flattenFlow: un nœud `quantite` est interactif — utiliser runCombatFlow.');
  }
}

/** Effets `effet` de PREMIER niveau d'un Flow (`sequence` plate) — édition en liste + assertions (≡ ancien `effects`). */
export function flowEffects<E = EffectOp>(flow: Flow<E>): E[] {
  return flow.kind === 'effet' ? [flow.effet] : flow.kind === 'sequence' ? flow.etapes.flatMap((s) => (s.kind === 'effet' ? [s.effet] : [])) : [];
}

/** La feuille est-elle un `EffectOp` (`{type:'ops'}`) ? Garde STRUCTURELLE — un `Flow<E>` générique peut
 *  porter d'autres feuilles (l'`Effect` complet côté state : transition/dialogue…), mais l'extraction
 *  d'ops ne concerne que les feuilles EffectOp. Source unique du narrowing pour les walkers ci-dessous. */
export function isEffectOp(e: unknown): e is EffectOp {
  return typeof e === 'object' && e !== null && (e as { type?: unknown }).type === 'ops';
}

/** GameOps des feuilles EffectOp d'un Flow de sort, filtrées par cible (`target`/`caster`). SOURCE
 *  UNIQUE de l'extraction des effets d'un sort depuis `SpellData.effects` : le cast flow applique un
 *  sous-Flow (target vs caster) via `runCombatFlow`, mais les badges UI (`spellSupport`) ont besoin de
 *  la liste d'ops. Visite récursive (les feuilles peuvent vivre sous si/test). `on` absent ⇒ `target`. */
export function spellOps<E = EffectOp>(flow: Flow<E> | undefined, on: 'target' | 'caster'): GameOp[] {
  return opsDuSort(flow, on, false);
}

/** Le Flow d'un sort a-t-il quelque chose à jouer dans la passe du lanceur (`spellFlowFor`) : une op de sa cible `caster`, ou une
 *  répartition à effets propres ? */
export function aUnePasseDuLanceur<E = EffectOp>(flow: Flow<E> | undefined): boolean {
  const passe = spellFlowFor(flow, 'caster');
  return spellOps(passe, 'caster').length > 0 || !walkFlow(passe, (n) => (n.kind === 'repartition' ? 'stop' : undefined));
}

/** OPS VISÉES d'un Flow de sort : celles de `spellOps`, sauf qu'un `test` joué dans la passe de cible
 *  (`passeDuNoeud`, la règle de `spellFlowFor`) n'apporte que sa branche `echec`, l'effet que la cible n'a pas
 *  résisté ; un `test` jeté par le lanceur garde ses deux branches. SOURCE UNIQUE de la POLARITÉ d'un sort
 *  (IA, ciblage joueur). #6035 */
export function spellOpsVisees<E = EffectOp>(flow: Flow<E> | undefined, on: 'target' | 'caster'): GameOp[] {
  return opsDuSort(flow, on, true);
}

/** La Condition refuse-t-elle tout adversaire du lanceur. */
const refuseLAdversaire = (c: Condition): boolean =>
  c.kind === 'relation' ? c.who === 'target' && (c.is === 'allie' || c.is === 'soi')
    : c.kind === 'not' ? c.of.kind === 'relation' && c.of.who === 'target' && c.of.is === 'adversaire'
      : c.kind === 'all' && c.of.some(refuseLAdversaire);

/** Celles de `spellOpsVisees` à la cible, hors des branches qu'aucun adversaire n'ouvre : une op hostile n'y rend pas le
 *  sort offensif. LDB 42 l.94 ; CRB 067 l.107. Celles que ses zones jouent sur qui les voit (`quiLaVoit`) en sont, sauf d'une zone qui
 *  trie qui elle gêne (`barriere`, `qui`). VDM 08 l.374 ; EDOC 13 l.325 */
export function opsContreUnAdversaire(flow: Flow | undefined): GameOp[] {
  if (!flow) return [];
  const ouvert = reecrireFlow(flow, (n) => (n.kind === 'si' && refuseLAdversaire(n.condition) ? n.sinon ?? EMPTY_FLOW : n));
  return [...spellOpsVisees(ouvert, 'target'), ...spellOps(ouvert, 'caster').flatMap((o) => (o.op === 'zone' && !o.barriere && !o.who ? opsContreUnAdversaire(o.quiLaVoit) : []))];
}

function opsDuSort<E>(flow: Flow<E> | undefined, on: 'target' | 'caster' | 'navire', visees: boolean): GameOp[] {
  const out: GameOp[] = [];
  const visiter = (f: Flow<E>): void => {
    walkFlow(f, (n) => {
      if (visees && n.kind === 'test' && n.test.jeteur === undefined && passeDuNoeud(n) === 'target') {
        visiter(n.echec);
        return 'ignorer';
      }
      if (n.kind !== 'effet') return;
      const e = n.effet;
      if (isEffectOp(e) && ((e.on ?? 'target') === on || (visees && e.on === 'navire' && on === 'target'))) out.push(...e.ops);
    });
  };
  if (flow) visiter(flow);
  return out;
}

/** Les ops d'un sort au navire (feuilles `on: navire`), hors celles d'une option à source (`parmi`), que l'absence de navire ferme seule.
 *  MDG 10 l.284 ; HEPG 46 l.123 ; ISS 14 l.19 */
export const opsDuSortAuNavire = (flow: Flow | undefined): GameOp[] =>
  opsDuSort(flow && reecrireFlow(flow, (n) => (n.kind === 'choix' ? { ...n, options: n.options.filter((o) => !o.parmi) } : n)), 'navire', false);

/** TOUTES les ops EffectOp d'un Flow de sort (target + caster + navire) — pour qualifier la mécanisation d'un
 *  sort (`spellSupport`) sans privilégier une cible : un effet de lanceur (invocation, zone, vol de
 *  vie) compte autant qu'un effet de cible. */
export function spellEffectOps<E = EffectOp>(flow: Flow<E> | undefined): GameOp[] {
  return [...spellOps(flow, 'target'), ...spellOps(flow, 'caster'), ...opsDuSort(flow, 'navire', false)];
}

/**
 * OPS CERTAINES d'un Flow (#1117) — la liste des `GameOp` qu'il appliquera À COUP SÛR, lue par le lancer d'un sort
 * pour dire un effet certain sans objet sur sa cible (`reussiteSansObjet`).
 *
 * FAIL-CLOSED : rend `undefined` dès qu'un nœud rend l'issue INCERTAINE — un `si` (la branche dépend d'une
 * Condition), un `test` imbriqué (un second jet), un `choix` (une décision à venir), ou une feuille qui n'est pas une
 * liste d'ops (transition, dialogue). Un Flow vide rend `[]` (« rien ne se produit »), qui est une réponse. PURE.
 *
 * PORTÉE de la certitude : elle est STRUCTURELLE — elle porte sur la FORME du Flow, jamais sur le contenu d'une op.
 * Une feuille du navire (`on: 'navire'`) n'y entre pas : la cible du sort n'est pas sa coque.
 * Une op dont l'effet est conditionné EN INTERNE (garde dans son propre payload) est rendue comme certaine : sa
 * certitude relève de son exécuteur, `applyOps`.
 */
export function certainFlowOps<E = EffectOp>(flow: Flow<E> | undefined): GameOp[] | undefined {
  if (!flow) return undefined;
  const out: GameOp[] = [];
  const complet = walkFlow(flow, (noeud) => {
    switch (noeud.kind) {
      case 'sequence': return;
      case 'effet':
        if (!isEffectOp(noeud.effet) || noeud.effet.on === 'navire') return 'stop';
        out.push(...noeud.effet.ops);
        return;
      case 'si':
      case 'test':
      case 'choix':
      case 'repartition':
      case 'pourChaque':
      case 'quantite':
      case 'repeter':
        return 'stop';
      default:
        noeud satisfies never;
        return 'stop';
    }
  });
  return complet ? out : undefined;
}

/** Sous-Flow d'un Flow de sort ne gardant que les nœuds adressant `on` (target/caster) — pour appliquer
 *  SÉPARÉMENT les effets de cible (par cible, missile/soutien) et ceux du lanceur (une fois). Un `effet` ops
 *  d'un AUTRE `on` devient un `sequence` vide (neutre) ; un `effet` non-ops est rattaché à la cible. Un nœud
 *  INTERACTIF (`test`, `choix`) se joue dans UNE seule passe, ENTIER (ses feuilles des deux `on`, que
 *  `runCombatFlow` adresse chacune à son porteur) : celle de la cible dès qu'il porte une feuille de
 *  cible ou n'en porte aucune, celle du lanceur sinon ; un `si` dont la Condition lit la cible (`litLaCible`), entier dans
 *  celle de la cible. Une `repartition` est de la passe du lanceur, jouée une fois ;
 *  sans effets propres, elle n'est d'aucune (`groupesDuSort`). Une décision ou un jet n'est ainsi jamais joué deux
 *  fois pour une même cible : la passe de cible se rejoue, elle, à chaque cible du lancement. */
export function spellFlowFor<E = EffectOp>(flow: Flow<E> | undefined, on: 'target' | 'caster'): Flow<E> {
  if (!flow) return { kind: 'sequence', etapes: [] };
  const vide: Flow<E> = { kind: 'sequence', etapes: [] };
  const keep = (f: Flow<E>): Flow<E> => {
    switch (f.kind) {
      case 'effet': return porteurDeFeuille(f) === on ? f : vide;
      case 'sequence': return { kind: 'sequence', etapes: f.etapes.map(keep) };
      case 'si':
        if (litLaCible(f.condition)) return on === 'target' ? f : vide;
        return { kind: 'si', condition: f.condition, alors: keep(f.alors), ...(f.sinon ? { sinon: keep(f.sinon) } : {}) };
      case 'test':
      case 'choix':
      case 'pourChaque':
      case 'quantite':
      case 'repeter':
        return passeDuNoeud(f) === on ? f : vide;
      case 'repartition': return on === 'caster' && f.effects ? f : vide;
    }
  };
  return keep(flow);
}

/** Passe qui joue une feuille de sort : celle du lanceur pour `on: caster`, celle de la cible sinon, navire compris (`coqueEnBataille`,
 *  `noyau/navireOps.ts`). HEPG 46 l.123, l.137 */
function porteurDeFeuille<E>(f: Extract<Flow<E>, { kind: 'effet' }>): 'target' | 'caster' {
  return isEffectOp(f.effet) && f.effet.on === 'caster' ? 'caster' : 'target';
}

/** Passe où se joue un nœud INTERACTIF d'un sort : celle de la cible dès qu'il porte une feuille de cible ou
 *  n'en porte aucune, celle du lanceur sinon (`spellFlowFor`). */
function passeDuNoeud<E>(f: Flow<E>): 'target' | 'caster' {
  let cible = false;
  let lanceur = false;
  walkFlow(f, (n) => {
    if (n.kind !== 'effet') return;
    if (porteurDeFeuille(n) === 'caster') lanceur = true;
    else cible = true;
  });
  return cible || !lanceur ? 'target' : 'caster';
}

/** Visite les feuilles d'une Condition, sous ses `all`, `any` et `not`. */
export function walkConditionLeaves(cond: Condition, cb: (feuille: Condition) => void): void {
  switch (cond.kind) {
    case 'all': case 'any': cond.of.forEach((c) => walkConditionLeaves(c, cb)); break;
    case 'not': walkConditionLeaves(cond.of, cb); break;
    default: cb(cond);
  }
}

/** La Condition nomme-t-elle la cible, ou l'objet visé sur elle, parmi ce qu'elle lit ? */
function litLaCible(condition: Condition): boolean {
  let lue = false;
  walkConditionLeaves(condition, (c) => {
    const acteurs = c.kind === 'compare' ? [c.subject, c.value] : c.kind === 'slThreshold' ? [c.value] : [c];
    lue ||= c.kind === 'objetVise' || acteurs.some((a) => typeof a === 'object' && 'who' in a && a.who === 'target');
  });
  return lue;
}

/** Un `si`, une option de `choix` ou une `repartition` du Flow lit-il, à quelque profondeur, la Condition de `kind` ? */
export function flowLitLaCondition<E = EffectOp>(flow: Flow<E>, kind: Condition['kind']): boolean {
  let lu = false;
  walkFlow(flow, (n) => {
    for (const condition of conditionsDuNoeud(n))
      walkConditionLeaves(condition, (c) => { lu ||= c.kind === kind; });
    return lu ? 'stop' : undefined;
  });
  return lu;
}

/** Le Flow ne joue-t-il qu'aux Rounds de combat : un `si` sous la Condition `roundDeCombat`, sans autre branche, ou un Test que garde cette
 *  Condition ? */
export const seJoueAuxRoundsDeCombat = <E = EffectOp>(flow: Flow<E>): boolean =>
  (flow.kind === 'si' ? flow.condition.kind === 'roundDeCombat' && !flow.sinon
    // lecture déclarée : la garde dit la cadence de l'effet, avant tout sujet du Test
    : flow.kind === 'test' && flow.test.when?.kind === 'roundDeCombat');

/** Un nœud à branches d'un Flow. */
export type NoeudABranches = Extract<Flow, { kind: 'si' | 'test' | 'choix' | 'repartition' | 'pourChaque' | 'quantite' | 'repeter' }>;
/** Une branche ouverte d'un nœud, à son poids ; `defavorable` : elle dessert l'auteur. */
export interface BrancheOuverte { flow: Flow | undefined; poids: number; defavorable?: boolean }
/** Une issue d'un Flow : son poids et les feuilles d'ops qu'elle joue, dans l'ordre. */
export interface IssueDeFlow { poids: number; feuilles: readonly { effet: EffectOp; defavorable: boolean }[] }

/** Les issues de `flow`, chaque nœud à branches ouvrant celles que `ouvrir` lui rend (au moins une) : sans contexte, tous
 *  ses chemins ; à la chance d'un combat, ce que l'IA en attend. PURE. #7491 */
export function issuesDuFlow(flow: Flow | undefined, ouvrir: (noeud: NoeudABranches) => readonly BrancheOuverte[], defavorable = false): IssueDeFlow[] {
  if (!flow) return [{ poids: 1, feuilles: [] }];
  if (flow.kind === 'effet') return [{ poids: 1, feuilles: isEffectOp(flow.effet) ? [{ effet: flow.effet, defavorable }] : [] }];
  if (flow.kind === 'sequence') {
    return flow.etapes.reduce<IssueDeFlow[]>((debuts, etape) => {
      const suites = issuesDuFlow(etape, ouvrir, defavorable);
      return debuts.flatMap((d) => suites.map((s) => ({ poids: d.poids * s.poids, feuilles: [...d.feuilles, ...s.feuilles] })));
    }, [{ poids: 1, feuilles: [] }]);
  }
  return ouvrir(flow).filter((b) => b.poids > 0)
    .flatMap((b) => issuesDuFlow(b.flow, ouvrir, b.defavorable ?? defavorable).map((i) => ({ ...i, poids: i.poids * b.poids })));
}

/** Le premier Test de `flow` que jette son auteur (`FlowTest.jeteur`). #7491 */
export function testDeLAuteur<E = EffectOp>(flow: Flow<E>): FlowTest | undefined {
  let test: FlowTest | undefined;
  walkFlow(flow, (n) => (n.kind === 'test' && n.test.jeteur ? (test = n.test, 'stop') : undefined));
  return test;
}

/** Le Flow porte-t-il un Test où son auteur jette, à la place de la cible ou contre elle ? TOS 28 l.107 */
export const flowOuJetteLAuteur = <E = EffectOp>(flow: Flow<E>): boolean =>
  !walkFlow(flow, (n) => (n.kind === 'test' && (n.test.jeteur || n.test.opposed) ? 'stop' : undefined));

/** Le Flow porte-t-il un Test que jette son auteur ? #7491 */
export const flowJeteParLAuteur = <E = EffectOp>(flow: Flow<E>): boolean => !!testDeLAuteur(flow);

/** Le Flow contient-il un nœud INTERACTIF — `test` (jet), `choix`, `repartition` (décision joueur) ou `quantite` (nombre choisi) ? Si oui, son
 *  exécution doit passer par l'exécuteur interactif (`runFlow`/`runCombatFlow`), pas un aplatissage. */
export function flowHasTest<E = EffectOp>(flow: Flow<E>): boolean {
  switch (flow.kind) {
    case 'effet': return false;
    case 'sequence': return flow.etapes.some((s) => flowHasTest(s));
    case 'si': return flowHasTest(flow.alors) || (flow.sinon ? flowHasTest(flow.sinon) : false);
    case 'test': return true;
    case 'choix': return true;
    case 'repartition': return true;
    case 'pourChaque':
    case 'repeter': return flowHasTest(flow.faire);
    case 'quantite': return true;
  }
}

/** Le Flow porte-t-il, à quelque profondeur, une op qui satisfait `pred` ? */
export function flowPorteUneOp<E = EffectOp>(flow: Flow<E>, pred: (o: GameOp) => boolean): boolean {
  switch (flow.kind) {
    case 'effet': { const e = flow.effet; return isEffectOp(e) && e.ops.some(pred); }
    case 'sequence': return flow.etapes.some((s) => flowPorteUneOp(s, pred));
    case 'si': return flowPorteUneOp(flow.alors, pred) || (flow.sinon ? flowPorteUneOp(flow.sinon, pred) : false);
    case 'test': return flowPorteUneOp(flow.reussite, pred) || flowPorteUneOp(flow.echec, pred);
    case 'choix': return flow.options.some((o) => o.flow && flowPorteUneOp(o.flow, pred));
    case 'repartition': return !!flow.effects && flowPorteUneOp(flow.effects, pred);
    case 'pourChaque':
    case 'repeter': return flowPorteUneOp(flow.faire, pred);
    case 'quantite': return flowPorteUneOp(flow.puis, pred);
  }
}

/** Le Flow porte-t-il une op À CROCHET (`estNomDOpACrochet`, `engine/famillesDOps.ts`) ? Si oui, son exécution ne passe
 *  jamais par `runPureFlowLines`, qui l'avalerait : seul le walker de combat (`runCombatFlow` → `applyLeafOps`) a les
 *  crochets, rangées d'une table écrite sur place comprises (`joueUneOpACrochet`). Une famille n'admet ces ops qu'au
 *  régime de leur classe (`data/schemas/grammaire/mecanique/typesDesOps.ts`) ; `sauf` : celles que l'émetteur joue. #5676 */
export const flowHasImpureOp = <E = EffectOp>(flow: Flow<E>, sauf: readonly GameOp['op'][] = []): boolean => flowSeRejoue(flow) || flowPorteUneOp(flow, (o) => !sauf.includes(o.op) && joueUneOpACrochet(o));
const joueUneOpACrochet = (o: GameOp): boolean =>
  estNomDOpACrochet(o.op) || (o.op === 'rollTable' && !!o.entries?.some((r) => r.ops.some(joueUneOpACrochet)));

/** Le Flow se rejoue-t-il, à quelque profondeur, contre chaque adversaire Engagé ou un nombre de fois ? Seul le walker de
 *  combat a la grille qui dit les premiers et le contexte du lancer qui chiffre le second. #7491 #6231 */
function flowSeRejoue<E>(flow: Flow<E>): boolean {
  return !walkFlow(flow, (n) => (n.kind === 'pourChaque' || n.kind === 'repeter' ? 'stop' : undefined));
}

/** Le Flow porte-t-il une op qui laisse un choix à sa cible (`estOpAChoix`), que seul un crochet du combat lui confie ? */
export const flowOffreUnChoixDOp = <E = EffectOp>(flow: Flow<E>): boolean => flowPorteUneOp(flow, estOpAChoix);

/**
 * Le Flow porte-t-il une op qui DEMANDE UN DÉ À LA PORTE (#1508, `opDemandeUnDe`) ?
 *
 * Ce que ça décide : une branche de Test qui en porte une NE PEUT PAS se jouer par le chemin PUR
 * (`runPureFlowLines` → `applyOps`), qui tirerait ses dés en silence — elle passe par le walker de
 * combat, dont le point d'application ANNONCE ses dés (`applyLeafOps`).
 */
export const flowHasOpADe = <E = EffectOp>(flow: Flow<E>, cat?: Catalogue): boolean => flowPorteUneOp(flow, (o) => opDemandeUnDe(o, cat));

/** Le Flow accorde-t-il une ATTAQUE GRATUITE (op `grantFreeAttack`, à quelque profondeur) ? Un tel Flow
 *  cible un TIERS (le chargeur/la victime) et exige le contexte `freeAttack` → il est joué par le
 *  résolveur d'attaques gratuites (`resolveFreeAttacks`), ou par la manœuvre qui l'accorde ; le dispatcher générique le
 *  saute sinon. `horsDeLaBrique` : ne lit que les frappes hors de tout `pourChaque`, contre la cible de l'effet. #7491 */
export function flowHasFreeAttack<E = EffectOp>(flow: Flow<E>, horsDeLaBrique = false): boolean {
  return !walkFlow(flow, (n) => (horsDeLaBrique && n.kind === 'pourChaque' ? 'ignorer'
    : n.kind === 'effet' && flowPorteUneOp(n, (o) => estNomDAttaqueGratuite(o.op)) ? 'stop' : undefined));
}

/** Constructeur d'un nœud `test` (jet → réussite/échec). Sucre pour les PRODUCTEURS de Flow (récolte,
 *  saut…) : un jet se POSE en nœud de Flow, jamais poussé dans une liste d'effets. */
export function testFlow<E = EffectOp, T = FlowTest, C = CoutDuChoix, D = Condition>(
  test: T, success: Flow<E, T, C, D>, fail: Flow<E, T, C, D>,
): FlowTestNode<E, T, C, D> {
  return { kind: 'test', test, reussite: success, echec: fail };
}

/** Champ COMPAGNON obligatoire de chaque forme de nœud (`Flow`) — le second critère de reconnaissance :
 *  un `kind` seul ne suffit pas (l'algèbre des `Condition` en porte un aussi, et rien n'interdit à une
 *  donnée future de nommer un champ `kind`). Un objet qui a LES DEUX est un nœud de Flow. */
const FLOW_SHAPE: { readonly [K in Flow['kind']]: Exclude<keyof Extract<Flow, { kind: K }>, 'kind'> } = { sequence: 'etapes', effet: 'effet', si: 'alors', test: 'reussite', choix: 'options', repartition: 'parDR', pourChaque: 'faire', quantite: 'puis', repeter: 'faire' };

/** Cette valeur EST-elle un nœud de Flow ? Reconnaissance par la FORME (kind + champ compagnon), jamais
 *  par l'endroit où on l'a trouvée. PURE. */
export function isFlowNode(v: unknown): v is Flow<unknown> {
  if (typeof v !== 'object' || v === null) return false;
  const kind = (v as { kind?: unknown }).kind;
  return typeof kind === 'string' && kind in FLOW_SHAPE && FLOW_SHAPE[kind as Flow['kind']] in (v as object);
}

/**
 * Flows PORTÉS par une feuille d'effet, trouvés PAR LA FORME — un effet peut en embarquer (l'échéance
 * d'un `delayedEffect`, la récompense d'une `petitePriere`), et rien dans le vocabulaire des effets ne
 * les DÉCLARE : ce sont des champs `Flow` ordinaires, sur n'importe quel type, à n'importe quelle
 * profondeur. Une liste nominative de types porteurs serait donc périmée au prochain effet écrit — et
 * ce qui échappe à ce parcours échappe à TOUTE validation d'arbre (jets muets compris).
 *
 * Le parcours descend dans les objets et tableaux de la feuille, s'arrête au PREMIER nœud rencontré
 * (l'arbre sous lui est celui de `walkFlow`, qui le reprendra), et se protège des cycles. PURE.
 */
export function carriedFlows<E>(effect: E): { flow: Flow<E>; chemin: CheminDeFlow }[] {
  const out: { flow: Flow<E>; chemin: CheminDeFlow }[] = [];
  const seen = new Set<object>();
  const walk = (v: unknown, chemin: CheminDeFlow) => {
    if (v == null || typeof v !== 'object' || seen.has(v as object)) return;
    seen.add(v as object);
    if (Array.isArray(v)) { v.forEach((x, i) => walk(x, [...chemin, i])); return; }
    if (isFlowNode(v)) { out.push({ flow: v as Flow<E>, chemin }); return; }
    for (const [k, x] of Object.entries(v as Record<string, unknown>)) walk(x, [...chemin, k]);
  };
  walk(effect, []);
  return out;
}
/** Chemin d'un nœud depuis la racine qu'on parcourt (clés et rangs), ex. `['etapes', 1, 'alors']`. */
export type CheminDeFlow = readonly (string | number)[];

/** Genre du porteur d'une racine de Flow de scène — les portées de `Warning` de `validateScene`. */
export type GenreDeRacineDeFlow = 'trigger' | 'entity' | 'dialogue' | 'encounter';

/** Une racine de Flow d'une scène : l'arbre (non vérifié), son chemin depuis la scène, son porteur. */
export interface RacineDeFlow {
  readonly flow: unknown;
  readonly chemin: CheminDeFlow;
  readonly porteur: { readonly genre: GenreDeRacineDeFlow; readonly id: string };
}

const listeDe = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);
const objetDe = (v: unknown): Record<string, unknown> =>
  estObjet(v) ? v : {};
const idDe = (v: Record<string, unknown>): string => (typeof v.id === 'string' ? v.id : '?');

/**
 * Les RACINES de Flow authoré d'une scène, dans l'ordre du document : déclencheurs, actions d'entité
 * (`usable.actions`), choix de dialogue, `onVictory` et évènements de Round (`auRound`) de rencontre. Une racine absente n'est pas rendue.
 * Tolère un document brut (avant `normalizeScene`, collections optionnelles) ; la FORME de chaque
 * `flow` rendu n'est pas vérifiée. Les Flows PORTÉS par une feuille sont ceux de `carriedFlows`. PURE.
 */
export function racinesDeFlow(scene: unknown): RacineDeFlow[] {
  const sc = objetDe(scene);
  const out: RacineDeFlow[] = [];
  const pousse = (flow: unknown, chemin: CheminDeFlow, genre: GenreDeRacineDeFlow, id: string) => {
    if (flow !== undefined) out.push({ flow, chemin, porteur: { genre, id } });
  };
  listeDe(sc.triggers).forEach((t, i) => pousse(objetDe(t).flow, ['triggers', i, 'flow'], 'trigger', idDe(objetDe(t))));
  listeDe(sc.entities).forEach((e, i) =>
    listeDe(objetDe(objetDe(e).usable).actions).forEach((a, j) =>
      pousse(objetDe(a).flow, ['entities', i, 'usable', 'actions', j, 'flow'], 'entity', `${idDe(objetDe(e))}›${idDe(objetDe(a))}`),
    ),
  );
  listeDe(sc.dialogues).forEach((d, i) =>
    listeDe(objetDe(d).nodes).forEach((n, j) =>
      listeDe(objetDe(n).choix).forEach((c, k) =>
        pousse(objetDe(c).flow, ['dialogues', i, 'nodes', j, 'choix', k, 'flow'], 'dialogue', idDe(objetDe(d))),
      ),
    ),
  );
  listeDe(sc.encounters).forEach((e, i) => {
    pousse(objetDe(e).onVictory, ['encounters', i, 'onVictory'], 'encounter', idDe(objetDe(e)));
    listeDe(objetDe(e).auRound).forEach((x, j) => pousse(objetDe(x).flow, ['encounters', i, 'auRound', j, 'flow'], 'encounter', idDe(objetDe(e))));
  });
  return out;
}
/** La branche `flow` d'un Test que les héros `participants` ont jeté, chaque feuille `on:'participants'` cuite en une
 *  `sequence` d'une feuille `on:'heros'` par participant ; les branches d'un `test` imbriqué cuisent à leur propre
 *  résolution, sur leurs participants. Immuable. LDB 12 l.189, l.199 ; #4834 ; #6561 */
export function avecLesParticipants<E, T, C, D>(flow: ArbreDeFlow<E, T, C, D>, participants: readonly string[]): ArbreDeFlow<E, T, C, D> {
  switch (flow.kind) {
    case 'sequence': return { ...flow, etapes: flow.etapes.map((s) => avecLesParticipants(s, participants)) };
    case 'si': return { ...flow, alors: avecLesParticipants(flow.alors, participants), ...(flow.sinon ? { sinon: avecLesParticipants(flow.sinon, participants) } : {}) };
    case 'choix': return parOption(flow, (f) => avecLesParticipants(f, participants));
    case 'repartition': return flow.effects ? { ...flow, effects: avecLesParticipants(flow.effects, participants) } : flow;
    case 'pourChaque':
    case 'repeter': return { ...flow, faire: avecLesParticipants(flow.faire, participants) };
    case 'quantite': return { ...flow, puis: avecLesParticipants(flow.puis, participants) };
    case 'test': return flow;
    case 'effet': {
      const { effet } = flow;
      return isEffectOp(effet) && effet.on === 'participants'
        ? { kind: 'sequence', etapes: participants.map((heroId) => ({ ...flow, effet: { ...effet, on: 'heros', heroId } })) }
        : flow;
    }
  }
}

/** Les chemins des feuilles `on:'participants'` de `flow` qu'aucun Test à jeteur unique ne porte : le nœud `test` le
 *  plus proche au-dessus d'elles manque, ou c'est un Test d'équipage (`crewTestType`, N marins) ou un Test que chaque
 *  héros fait (`chacun`, N héros). #4834 ; EDOC 08 l.227 */
export function participantsHorsDeLeurTest<E, T extends { crewTestType?: unknown; chacun?: unknown }, C, D>(
  flow: ArbreDeFlow<E, T, C, D>,
  chemin: CheminDeFlow = [],
  sousSonTest = false,
): CheminDeFlow[] {
  const dans = (f: ArbreDeFlow<E, T, C, D> | undefined, cle: string | CheminDeFlow, sous = sousSonTest): CheminDeFlow[] =>
    f ? participantsHorsDeLeurTest(f, chemin.concat(cle), sous) : [];
  switch (flow.kind) {
    case 'sequence': return flow.etapes.flatMap((s, i) => participantsHorsDeLeurTest(s, [...chemin, 'etapes', i], sousSonTest));
    case 'si': return [...dans(flow.alors, 'alors'), ...dans(flow.sinon, 'sinon')];
    case 'choix': return flow.options.flatMap((o, i) => dans(o.flow, ['options', i, 'flow']));
    case 'repartition': return dans(flow.effects, 'effects');
    case 'pourChaque':
    case 'repeter': return dans(flow.faire, 'faire');
    case 'quantite': return dans(flow.puis, 'puis');
    case 'test': {
      const unique = flow.test.crewTestType === undefined && !flow.test.chacun;
      return [...dans(flow.reussite, 'reussite', unique), ...dans(flow.echec, 'echec', unique)];
    }
    case 'effet': return !sousSonTest && isEffectOp(flow.effet) && flow.effet.on === 'participants' ? [chemin] : [];
  }
}

/** RÉÉCRITURE d'un Flow, des feuilles vers la racine : `f` reçoit chaque nœud, ses branches déjà réécrites.
 *  Immuable (copie). */
export function reecrireFlow<E, T, C, D, N extends FormesDeFlow>(
  flow: ArbreDeFlow<E, T, C, D, N>,
  f: (node: ArbreDeFlow<E, T, C, D, N>) => ArbreDeFlow<E, T, C, D, N>,
): ArbreDeFlow<E, T, C, D, N>;
/** RÉÉCRITURE d'un Flow aux formes de nœud communes. */
export function reecrireFlow<E, T, C, D>(
  flow: ArbreDeFlow<E, T, C, D>,
  f: (node: ArbreDeFlow<E, T, C, D>) => ArbreDeFlow<E, T, C, D>,
): ArbreDeFlow<E, T, C, D> {
  switch (flow.kind) {
    case 'sequence': return f({ ...flow, etapes: flow.etapes.map((s) => reecrireFlow(s, f)) });
    case 'si': return f({ ...flow, alors: reecrireFlow(flow.alors, f), ...(flow.sinon ? { sinon: reecrireFlow(flow.sinon, f) } : {}) });
    case 'test': return f({ ...flow, reussite: reecrireFlow(flow.reussite, f), echec: reecrireFlow(flow.echec, f) });
    case 'choix': return f(parOption(flow, (n) => reecrireFlow(n, f)));
    case 'repartition': return f(flow.effects ? { ...flow, effects: reecrireFlow(flow.effects, f) } : flow);
    case 'pourChaque':
    case 'repeter': return f({ ...flow, faire: reecrireFlow(flow.faire, f) });
    case 'quantite': return f({ ...flow, puis: reecrireFlow(flow.puis, f) });
    case 'effet': return f(flow);
  }
}

/** Les ops des feuilles EffectOp d'un Flow, réécrites par `f` ; une op rendue `null` tombe, une liste prend
 *  sa place. Immuable. */
export function reecrireLesOps<E = EffectOp>(flow: Flow<E>, f: (op: GameOp) => GameOp | GameOp[] | null): Flow<E> {
  return reecrireFlow(flow, (n) => (n.kind === 'effet' && isEffectOp(n.effet)
    ? { ...n, effet: { ...n.effet, ops: n.effet.ops.flatMap((o) => f(o) ?? []) } }
    : n));
}

/** Le paramètre d'INSTANCE d'une entité porteuse que lisent ses gabarits : son argument (`ARG_TEMPLATE`), son Indice
 *  (`INDICE_TEMPLATE`), le Trait posé que son option propose et la Difficulté que son porteur résout pour son argument (`argDifficulty`). */
export interface ArgumentDInstance {
  readonly arg?: string;
  readonly valeur?: number;
  readonly difficulty?: Difficulty;
  /** Le Domaine de Magie que désigne l'argument (Condition `domaineDeLObjet`), `undefined` sans Domaine. */
  readonly domaine?: string;
  /** L'objet porteur (`uid`), dont un dé tiré une fois pour toutes garde sa valeur (`fouleComptee.count`). TT 11 l.112 */
  readonly exemplaire?: string;
}

/** La référence `r` porte-t-elle le gabarit d'argument au lieu d'une entrée ? */
export const designeLArgument = (r: { readonly id: string }): boolean => r.id === ARG_TEMPLATE;

/** L'op `op` paramétrée par l'instance : chaque gabarit reçoit l'argument ou l'Indice, un État `argDifficulty` la
 *  Difficulté résolue ; `null` quand un gabarit requis reste sans valeur. Immuable. LDB 85 l.423-425 ; VDM 12 l.48 */
export function opAvecLArgument<O extends GameOp>(op: O, instance: ArgumentDInstance): O | null;
export function opAvecLArgument(op: GameOp, instance: ArgumentDInstance): GameOp | null {
  const { arg, valeur, difficulty: difficulte } = instance;
  const remplir = <I extends string>(ids: readonly I[]): I[] => ids.flatMap((id) => (id !== ARG_TEMPLATE ? [id] : arg === undefined ? [] : [arg as I]));
  if (op.op === 'condition' && Object.is(op.escapeStrength, INDICE_TEMPLATE)) {
    return valeur === undefined ? null : opAvecLArgument({ ...op, escapeStrength: valeur }, instance);
  }
  if (op.op === 'condition' && op.argDifficulty) {
    const pose = { ...op };
    delete pose.argDifficulty;
    return difficulte ? { ...pose, difficulty: difficulte } : pose;
  }
  if (op.op === 'grantTrait' && op.indice) {
    if (valeur === undefined) return null;
    const { indice: _gabarit, ...octroi } = op;
    return { ...octroi, trait: { ...op.trait, value: valeur } };
  }
  if (op.op === 'exposeDisease' && 'id' in op.disease && designeLArgument(op.disease)) {
    return arg === undefined ? null : { ...op, disease: { id: arg } };
  }
  if ((op.op === 'multiplieLesBlessures' || op.op === 'confereDesQualites' || op.op === 'avantageCompte' || op.op === 'weaponDamageMod' || op.op === 'weaponRollMod') && typeof op.envers === 'object' && designeLArgument(op.envers)) {
    return arg === undefined ? null : { ...op, envers: { id: arg } };
  }
  if (op.op === 'suppressSymptom' && designeLArgument(op.symptom)) {
    return arg === undefined ? null : { ...op, symptom: { id: arg } };
  }
  if (op.op === 'summon' && designeLArgument(op.creature)) return arg === undefined ? null : { ...op, creature: { id: arg as Id<'creature'> } }; // VDM 02 l.620
  if ((op.op === 'effetDurable' || (op.op === 'leverLEffetDurable' && op.effet)) && op.groupe && designeLArgument(op.groupe)) {
    return arg === undefined ? null : { ...op, groupe: { id: arg } };
  }
  if (op.op === 'leverLEffetDurable' && op.origine && designeLArgument(op.origine)) {
    return arg === undefined ? null : { ...op, origine: { id: arg } };
  }
  if (op.op === 'mitigateIncoming' && op.mode === 'diviser' && designeLArgument(op.groupe)) {
    return arg === undefined ? null : { ...op, groupe: { id: arg } };
  }
  if ('when' in op && typeof op.when === 'object' && attendSonArgument(op.when)) return arg === undefined ? null : { ...op, when: conditionRemplie(op.when, arg) } as GameOp;
  if (op.op === 'castingNumberMod' && op.modificateur.scope?.domains?.includes(ARG_TEMPLATE)) {
    if (arg === undefined) return null;
    return { ...op, modificateur: { ...op.modificateur, scope: { ...op.modificateur.scope, domains: op.modificateur.scope.domains.map((d) => (d === ARG_TEMPLATE ? arg : d)) } } };
  }
  if (op.op === 'fouleComptee' && instance.exemplaire !== undefined && typeof op.count === 'object' && 'dice' in op.count && !estAuDR(op.count.dice)) {
    return { ...op, count: valeurDeLExemplaire(op.count.dice, instance.exemplaire) };
  }
  if (op.op === 'aura' && op.groupes?.includes(ARG_TEMPLATE)) {
    return arg === undefined ? null : { ...op, groupes: op.groupes.map((g) => (g === ARG_TEMPLATE ? arg as Id<'groupe'> : g)) };
  }
  if (op.op === 'sentinelle' && op.metalOuGemme === ARG_TEMPLATE) return arg === undefined ? null : { ...op, metalOuGemme: metalOuGemmeSchema.parse(arg) };
  if (op.op === 'aura' && op.passive.some((p) => p.op === 'sentinelle' && p.metalOuGemme === ARG_TEMPLATE)) {
    return arg === undefined ? null : { ...op, passive: op.passive.map((p) => (p.op === 'sentinelle' ? opAvecLArgument(p, instance) as typeof p : p)) };
  }
  if (op.op === 'phenomene' && op.pose?.ventsDeMagie?.includes(ARG_TEMPLATE)) return arg === undefined ? null : { ...op, pose: { ...op.pose, ventsDeMagie: remplir(op.pose.ventsDeMagie) } };
  if (op.op === 'freeReroll' && op.skills?.includes(ARG_TEMPLATE)) return arg === undefined ? null : { ...op, skills: remplir(op.skills) };
  if (op.op === 'deplacerCompagnie' && op.vers === ARG_TEMPLATE) return arg === undefined ? op : { ...op, vers: { lieu: { id: idDeLieuSchema.parse(arg) } } };
  if (op.op === 'aura' && op.objet === ARG_TEMPLATE && arg !== undefined) {
    return { ...op, objet: arg, passive: op.passive.map((p) => (p.op === 'effetsDeclenches' ? opAvecLArgument(p, instance) as typeof p : p)) };
  }
  if (op.op === 'rollTable' && op.table && op.rangee === ARG_TEMPLATE) return arg === undefined ? op : { ...op, rangee: arg };
  if ('objet' in op && op.objet === ARG_TEMPLATE) return arg === undefined ? op : { ...op, objet: arg } as GameOp;
  if (op.op === 'poserLEtatDeLObjet' && op.esprit && designeLArgument(op.esprit)) return arg === undefined ? null : { ...op, esprit: { id: arg } } as GameOp;
  if (op.op === 'effetsDeclenches' && (arg !== undefined || instance.domaine !== undefined)) return { ...op, effects: op.effects.map((e) => ({ ...e, flow: avecLArgument(e.flow, instance) })) } as GameOp;
  if (op.op === 'giveTrapping' && op.aChoisir && arg !== undefined) {
    const { aChoisir: _choisi, ...don } = op;
    return { ...don, objet: { id: arg } };
  }
  if ((op.op === 'reveler' || op.op === 'detourneDeLAuteur' || (op.op === 'tourImpose' && op.geste === 'attaquer')) && op.connu === ARG_TEMPLATE) return arg === undefined ? op : { ...op, connu: arg };
  if (op.op === 'augmentWeapon' && attendUnArgument(op)) {
    return { ...op, ...(op.addQualities ? { addQualities: remplir(op.addQualities) } : {}), ...(op.removeQualities ? { removeQualities: remplir(op.removeQualities) } : {}) };
  }
  if (op.op === 'testMod' && attendUnArgument(op)) {
    if (arg === undefined) return null;
    return { ...op, ...(op.skills ? { skills: remplir(op.skills.map((r) => r.id)).map((id) => ({ id })) } : {}), ...(op.domains ? { domains: remplir(op.domains) } : {}) };
  }
  if (op.op === 'grantTalent' && op.talent.choix === true && arg !== undefined) {
    const { envers, ...octroi } = op;
    return { ...octroi, talent: { id: op.talent.id, spec: envers ? ciblePsy.individu(arg) : arg } };
  }
  if (op.op === 'weaponRollMod' && op.flatMod === INDICE_TEMPLATE) {
    return valeur === undefined ? null : { ...op, flatMod: valeur };
  }
  if (op.op === 'topUpAdvantage' && Object.is(op.amount, INDICE_TEMPLATE)) {
    return valeur === undefined ? null : { ...op, amount: valeur };
  }
  return op;
}

/** La Condition `cond`, ses `domaineDeLObjet` tranchées sur le Domaine de l'instance. Immuable. */
function conditionAvecLeDomaine(cond: Condition, domaine: string | undefined): Condition {
  switch (cond.kind) {
    case 'all': case 'any': return { ...cond, of: cond.of.map((c) => conditionAvecLeDomaine(c, domaine)) };
    case 'not': return { ...cond, of: conditionAvecLeDomaine(cond.of, domaine) };
    case 'domaineDeLObjet': return domaine !== undefined && cond.parmi.some((d) => d === domaine) ? { kind: 'always' } : { kind: 'not', of: { kind: 'always' } };
    default: return cond;
  }
}

/** La Condition `cond` attend-elle l'argument d'une option : le Talent de `has` à la spécialisation au choix, le Groupe d'un effet durable, l'interlocuteur ou l'objet posé que désigne `ARG_TEMPLATE` ? LDB 43 l.200 ; VDM 08 l.534 */
function attendSonArgument(cond: Condition): boolean {
  let attend = false;
  walkConditionLeaves(cond, (c) => { attend ||= (c.kind === 'has' && c.what === 'talent' && c.ref.choix !== undefined) || (c.kind === 'interlocuteur' && c.cibleDuSort === ARG_TEMPLATE) || (c.kind === 'has' && c.what === 'effet' && !!c.groupe && designeLArgument(c.groupe)) || (c.kind === 'eclairage' && c.objet === ARG_TEMPLATE); });
  return attend;
}

/** L'op attend-elle l'argument d'une option : le gabarit `ARG_TEMPLATE`, ou la spécialisation au choix d'un Talent ? */
export const attendUnArgument = (op: GameOp): boolean =>
  ('when' in op && typeof op.when === 'object' && attendSonArgument(op.when)) || ('objet' in op && op.objet === ARG_TEMPLATE) || (op.op === 'freeReroll' ? !!op.skills?.includes(ARG_TEMPLATE)
      : op.op === 'augmentWeapon' ? [op.addQualities, op.removeQualities].some((ids) => ids?.includes(ARG_TEMPLATE))
      : op.op === 'reveler' || op.op === 'detourneDeLAuteur' || (op.op === 'tourImpose' && op.geste === 'attaquer') ? op.connu === ARG_TEMPLATE
      : op.op === 'testMod' ? !!op.skills?.some(designeLArgument) || !!op.domains?.includes(ARG_TEMPLATE)
      : op.op === 'giveTrapping' ? op.aChoisir === true
        : op.op === 'grantTalent' && op.talent.choix === true);

/** Les Conditions que le nœud `n` juge lui-même : celle d'un `si`, celle de chaque option sans source, celle d'une répartition. */
const conditionsDuNoeud = <E>(n: Flow<E>): Condition[] =>
  n.kind === 'si' ? [n.condition] : n.kind === 'choix' ? n.options.flatMap((o) => (o.parmi ? [] : o.when ?? [])) : n.kind === 'repartition' && n.parmi ? [n.parmi] : [];

/** Une Condition du nœud `n` attend-elle l'argument d'une option (`attendSonArgument`) ? */
export const conditionAttendUnArgument = <E>(n: Flow<E>): boolean => conditionsDuNoeud(n).some(attendSonArgument);

/** La Condition `c`, son argument (`attendSonArgument`) rempli par `arg`. Immuable. */
export function conditionRemplie(c: Condition, arg: string): Condition {
  switch (c.kind) {
    case 'all': case 'any': return { ...c, of: c.of.map((x) => conditionRemplie(x, arg)) };
    case 'not': return { ...c, of: conditionRemplie(c.of, arg) };
    case 'has':
      if (c.what === 'effet' && c.groupe && designeLArgument(c.groupe)) return { ...c, groupe: { id: arg } };
      return c.what === 'talent' && c.ref.choix === true ? { ...c, ref: { id: c.ref.id, spec: arg } } : c;
    case 'interlocuteur': return c.cibleDuSort === ARG_TEMPLATE ? { ...c, cibleDuSort: arg } : c;
    case 'eclairage': return c.objet === ARG_TEMPLATE ? { ...c, objet: arg } : c;
    default: return c;
  }
}

/** Le Flow `flow` paramétré par l'instance `p` : chaque gabarit d'op ou de Condition reçoit l'argument ou l'Indice de l'instance, chaque
 *  Test et État `argDifficulty` la Difficulté résolue, chaque Test `argGroup` le Groupe qui le tente ; un gabarit de champ requis sans sa valeur omet son op. Immuable.
 *  LDB 85 l.423-425 ; AA 08 l.87 ; CRB 097 l.37 ; ADE II 04 l.245, l.267 */
export function avecLArgument<E = EffectOp>(flow: Flow<E>, instance: ArgumentDInstance): Flow<E> {
  const { arg, valeur, difficulty: difficulte, domaine } = instance;
  const visit = (f: Flow<E>): Flow<E> => {
    if (f.kind === 'test') {
      const parDifficulte = f.test.argDifficulty && difficulte ? { difficulty: difficulte } : undefined;
      const parGroupe = f.test.argGroup && arg !== undefined ? { onlyGroups: [arg as Id<'groupe'>] } : undefined;
      return parDifficulte || parGroupe ? { ...f, test: { ...f.test, ...parDifficulte, ...parGroupe } } : f;
    }
    if (f.kind === 'si') return { ...f, condition: conditionAvecLeDomaine(arg === undefined ? f.condition : conditionRemplie(f.condition, arg), domaine) };
    if (f.kind === 'repartition') return arg === undefined || !f.parmi ? f : { ...f, parmi: conditionRemplie(f.parmi, arg) };
    if (f.kind === 'choix') return { ...f, options: f.options.map((o) => ({
      ...o,
      ...(valeur !== undefined && o.cout?.points === INDICE_TEMPLATE ? { cout: { ...o.cout, points: valeur } } : {}),
      ...(arg !== undefined && o.when ? { when: conditionRemplie(o.when, arg) } : {}),
    })) };
    return f;
  };
  return reecrireLesOps(reecrireFlow(flow, visit), (op) => opAvecLArgument(op, instance));
}

/** `v` est-il un nœud `quantite`, dont `tire` nomme la valeur choisie ? */
const estUneQuantite = (v: object): v is Extract<Flow, { kind: 'quantite' }> => 'kind' in v && v.kind === 'quantite' && isFlowNode(v);

/** Le corps d'un nœud `repeter`, qui tire ses valeurs liées à chaque passage (`passagesDuFlow`) ; `undefined` ailleurs. */
const corpsRepete = (o: unknown): unknown => (isFlowNode(o) && o.kind === 'repeter' ? o.faire : undefined);

/** Les valeurs LIÉES d'un Flow (`TermeLie`, `engine/ops/formules.ts`) : leurs définitions `{tire, de}` par nom, et les
 *  noms relus `{tire}` sans définition ; un nœud `quantite` définit son nom dans son `puis`, lié quand le Flow l'atteint. Une
 *  définition en double lève ; celles du corps d'un `repeter` sont à ses passages. PUR. */
export function tiragesDuFlow(flow: unknown): { definitions: Map<string, Formula>; nonLies: string[] } {
  const definitions = new Map<string, Formula>();
  const lus = new Set<string>();
  const desPassages = new Set<string>();
  const enDouble = (nom: string): never => { throw new Error(`#1652 — valeur liée « ${nom} » définie deux fois dans le même Flow.`); };
  const visiter = (v: unknown, choisies: readonly string[]): void => {
    if (Array.isArray(v)) { v.forEach((x) => visiter(x, choisies)); return; }
    if (!v || typeof v !== 'object') return;
    if (estUneQuantite(v)) {
      if (choisies.includes(v.tire)) enDouble(v.tire);
      [v.min, v.max, v.defaut].forEach((x) => visiter(x, choisies));
      visiter(v.puis, [...choisies, v.tire]);
      return;
    }
    const o = v as Record<string, unknown>;
    if (typeof o.tire === 'string') {
      if (o.de === undefined) { if (!choisies.includes(o.tire)) lus.add(o.tire); return; }
      if (definitions.has(o.tire) || choisies.includes(o.tire)) enDouble(o.tire);
      definitions.set(o.tire, o.de as Formula);
      return;
    }
    const corps = corpsRepete(o);
    if (corps !== undefined) {
      const passage = tiragesDuFlow(corps);
      passage.nonLies.forEach((n) => lus.add(n));
      passage.definitions.forEach((_de, n) => desPassages.add(n));
      return;
    }
    Object.values(o).forEach((x) => visiter(x, choisies));
  };
  visiter(flow, []);
  for (const n of desPassages) if (definitions.has(n)) throw new Error(`#1652 — valeur liée « ${n} » définie deux fois dans le même Flow.`);
  return { definitions, nonLies: [...lus].filter((n) => !definitions.has(n)) };
}

/** LIE les valeurs tirées d'un Flow : chaque définition `{tire, de}` vaut `valeurDe(de, nom)`, demandée UNE fois et
 *  dans l'ordre du document, puis chaque `{tire}` (définition ou relecture) devient sa valeur.
 *  Un Flow sans valeur liée ressort tel quel ; une relecture sans définition lève. Immuable. MDG 15 l.244 */
export function lierLesTirages<F>(flow: F, valeurDe: (de: Formula, nom: string) => Formula): F {
  const { definitions, nonLies } = tiragesDuFlow(flow);
  if (nonLies.length) throw new Error(`#1652 — valeur(s) liée(s) relue(s) sans définition dans le Flow : ${nonLies.join(', ')}.`);
  if (!definitions.size) return flow;
  const valeurs = new Map([...definitions].map(([nom, de]) => [nom, valeurDe(de, nom)]));
  const lier = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(lier);
    if (!v || typeof v !== 'object') return v;
    const o = v as Record<string, unknown>;
    if (typeof o.tire === 'string' && !estUneQuantite(v)) {
      const valeur = valeurs.get(o.tire);
      return typeof valeur === 'number' ? valeur * (typeof o.facteur === 'number' ? o.facteur : 1) : valeur ?? v;
    }
    return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, lier(x)]));
  };
  return lier(flow) as F;
}

/** Les passages d'un nœud `repeter`, au plus : ceux qu'il écrit en nombre comme ceux que sa formule rend. #6231 */
export const PASSAGES_AU_PLUS = 20;

/** Les `fois` passages du nœud `repeter`, en Flows ordinaires joués l'un après l'autre : chacun tire ses valeurs liées sous
 *  un nom à lui, et l'invite de ses choix dit son rang. PURE. #6231 */
export function passagesDuFlow<E, T, C, D, N extends FormesDeFlow>({ faire }: { faire: ArbreDeFlow<E, T, C, D, N> }, fois: number): ArbreDeFlow<E, T, C, D, N>[] {
  const total = Math.min(PASSAGES_AU_PLUS, Math.max(0, Math.trunc(fois)));
  const { definitions } = tiragesDuFlow(faire);
  return Array.from({ length: total }, (_, i) => {
    const renommer = (v: unknown): unknown => {
      if (Array.isArray(v)) return v.map(renommer);
      if (!v || typeof v !== 'object') return v;
      const o = v as Record<string, unknown>;
      return Object.fromEntries(Object.entries(o).map(([k, x]) => [k, k === 'tire' && typeof x === 'string' && definitions.has(x) ? `${x}#${i + 1}` : renommer(x)]));
    };
    const passage = renommer(faire) as ArbreDeFlow<E, T, C, D, N>;
    return total === 1 ? passage : reecrireFlow(passage, (n) => (n.kind === 'choix' ? { ...n, invite: t('flow.passage', { invite: (n as unknown as { invite: string }).invite, n: i + 1, total }) } : n));
  });
}

/** Tout nœud de donnée (op, échelle, Condition) de l'arbre `noeud` que `retenue` retient, hors des sous-arbres que `ferme` ferme. */
export function* opsRetenues(noeud: unknown, retenue: (n: Record<string, unknown>) => boolean, ferme?: (n: Record<string, unknown>) => boolean): Generator<Record<string, unknown>> {
  if (Array.isArray(noeud)) { for (const e of noeud) yield* opsRetenues(e, retenue, ferme); return; }
  if (noeud == null || typeof noeud !== 'object') return;
  const n = noeud as Record<string, unknown>;
  if (ferme?.(n)) return;
  if (retenue(n)) yield n;
  for (const v of Object.values(n)) yield* opsRetenues(v, retenue, ferme);
}

/** Une feuille d'ops de `branche`, Tests imbriqués exclus, porte-t-elle sur le testeur l'op `op`, d'un État que `admis` retient ? */
function branchePorteSurLeTesteur(branche: unknown, op: 'condition' | 'removeCondition', horsDe: 'caster' | undefined, admis: (etat: string | undefined) => boolean = () => true): boolean {
  return !opsRetenues(branche, (n) => n.op === op && admis((n.id as { id?: string } | undefined)?.id), (n) => n.kind === 'test' || (horsDe !== undefined && n.type === 'ops' && n.on === horsDe)).next().done;
}

/** Le nœud `test` à l'État que sa réussite retire au testeur (`etat`) et à son contexte : celui que sa donnée déclare, sinon `empetre` quand son échec pose au testeur un État dont
 *  on se libère contre sa source (`recover.opposedBy`), `etat` quand il en pose un autre ou que sa réussite en retire un.
 *  DPG 19 l.103 ; VDM 11 l.475 ; LDB 16 l.66 ; LDB 48 l.353 */
export function avecLeContexteDEtat<N extends { test: { contexte?: ContexteDeTest; etat?: string }; reussite: unknown; echec: unknown }>(declare: N, cat: Catalogue = catalogueDuProcessus()): N {
  let etat: string | undefined;
  const retire = branchePorteSurLeTesteur(declare.reussite, 'removeCondition', undefined, (id) => { etat = id; return true; });
  const noeud = etat === undefined ? declare : { ...declare, test: { ...declare.test, etat } };
  if (noeud.test.contexte !== undefined) return noeud;
  if (branchePorteSurLeTesteur(noeud.echec, 'condition', 'caster', (id) => entreeDe('etats', id, cat)?.recover?.opposedBy === 'source')) return { ...noeud, test: { ...noeud.test, contexte: 'empetre' } };
  const vise = branchePorteSurLeTesteur(noeud.echec, 'condition', 'caster') || retire;
  return vise ? { ...noeud, test: { ...noeud.test, contexte: 'etat' } } : noeud;
}

/** Le DR qui bat un Test d'Incantation à `dr` DR. CRB 071 l.527, l.565-571 */
export const drQuiBatLIncantation = (dr: number): number => dr + 1;

/** Le Test `ft` au DR qui bat l'Incantation de `drDIncantation` DR quand il s'y oppose (`contre`). CRB 071 l.527 */
export const contreLIncantation = (ft: FlowTest, { drDIncantation: dr }: Pick<DrsDuCtx, 'drDIncantation'> = {}): FlowTest =>
  (ft.contre && dr !== undefined ? { ...ft, drRequis: drQuiBatLIncantation(dr) } : ft);

/** Visite RÉCURSIVE de tous les nœuds d'un Flow (branches `si`/`test` comprises) — pour la validation
 *  (effets référencés, bornes des conditions horaires) sur l'arbre ENTIER, pas seulement le 1er niveau.
 *  `visit` reçoit aussi le CHEMIN du nœud depuis `flow`, pour qui doit nommer un nœud fautif.
 *  Le visiteur peut ignorer les enfants, arrêter tout le parcours, ou retenir une branche d'un `si`.
 *  Le résultat dit si le parcours est allé au bout. */
export function walkFlow<E = EffectOp, T = FlowTest, C = CoutDuChoix, D = Condition>(
  flow: ArbreDeFlow<E, T, C, D>,
  visit: (node: ArbreDeFlow<E, T, C, D>, chemin: CheminDeFlow) => void | 'ignorer' | 'stop' | 'alors' | 'sinon',
  chemin: CheminDeFlow = [],
): boolean {
  const suite = visit(flow, chemin);
  if (suite === 'stop') return false;
  if (suite === 'ignorer') return true;
  switch (flow.kind) {
    case 'sequence':
      for (const [i, etape] of flow.etapes.entries()) {
        if (!walkFlow(etape, visit, [...chemin, 'etapes', i])) return false;
      }
      return true;
    case 'si':
      if (suite !== 'sinon' && !walkFlow(flow.alors, visit, [...chemin, 'alors'])) return false;
      return suite === 'alors' || !flow.sinon || walkFlow(flow.sinon, visit, [...chemin, 'sinon']);
    case 'test':
      return walkFlow(flow.reussite, visit, [...chemin, 'reussite']) && walkFlow(flow.echec, visit, [...chemin, 'echec']);
    case 'choix':
      return flow.options.every((o, i) => !o.flow || walkFlow(o.flow, visit, [...chemin, 'options', i, 'flow']));
    case 'repartition': return !flow.effects || walkFlow(flow.effects, visit, [...chemin, 'effects']);
    case 'pourChaque':
    case 'repeter':
      return walkFlow(flow.faire, visit, [...chemin, 'faire']);
    case 'quantite':
      return walkFlow(flow.puis, visit, [...chemin, 'puis']);
    case 'effet': return true;
    default:
      flow satisfies never;
      return true;
  }
}

/** Arrêt d'une exécution de Flow : `executerFlow` rend `arret` sans jouer le reste de sa pile. */
export interface ArretDeFlow<R> { readonly arret: R }

/** Ce qu'un hôte fait d'un nœud : rien (la marche poursuit), un Flow joué en TÊTE de la pile, ou l'arrêt. */
export type PasDeFlow<E, R> = Flow<E> | ArretDeFlow<R> | undefined;

/** Le reste de la pile, retiré d'elle : la CONTINUATION qu'un hôte qui suspend confie à sa reprise. */
export type ResteDuFlow<E> = () => Extract<Flow<E>, { kind: 'sequence' }>;

/** Ce qu'`executerFlow` délègue à son HÔTE ; la marche décide seule `sequence` et `si`. */
export interface HoteDeFlow<E, R> {
  /** Contexte des Conditions d'un `si`, lu au nœud : l'état vivant peut avoir bougé depuis le départ. */
  conditions(): ConditionCtx;
  feuille(noeud: Extract<Flow<E>, { kind: 'effet' }>, reste: ResteDuFlow<E>): PasDeFlow<E, R>;
  test(noeud: FlowTestNode<E>, reste: ResteDuFlow<E>): PasDeFlow<E, R>;
  choix(noeud: Extract<Flow<E>, { kind: 'choix' }>, reste: ResteDuFlow<E>): PasDeFlow<E, R>;
  repartition(noeud: NoeudDeRepartition<E>, reste: ResteDuFlow<E>): PasDeFlow<E, R>;
  /** Contre chaque adversaire Engagé : le seul combat le joue ; ailleurs, le nœud lève. #7491 */
  pourChaque?(noeud: Extract<Flow<E>, { kind: 'pourChaque' }>, reste: ResteDuFlow<E>): PasDeFlow<E, R>;
  /** La quantité que choisit l'auteur : le seul combat la joue ; ailleurs, le nœud lève. #7491 */
  quantite?(noeud: Extract<Flow<E>, { kind: 'quantite' }>, reste: ResteDuFlow<E>): PasDeFlow<E, R>;
  /** Les passages d'un corps répété : le seul walker de combat les compte ; ailleurs, le nœud lève. #6231 */
  repeter?(noeud: Extract<Flow<E>, { kind: 'repeter' }>, reste: ResteDuFlow<E>): PasDeFlow<E, R>;
  /** Avant chaque DÉCISION (`si`, `test`, `choix`, `repartition`) ; le nœud, non consommé, n'est pas dans `reste()`. */
  avantDecision?(noeud: Flow<E>, reste: ResteDuFlow<E>): ArretDeFlow<R> | undefined;
  /** Valeur rendue quand la pile est épuisée. */
  fin(): R;
}

/** Le `repartition` d'un hôte qui ne joue pas le lancer d'un sort : la grammaire n'y admet pas ce nœud, il lève.
 *  `noyau/combat/triggeredTest.runCombatFlow` le joue. VDM 06 l.427 */
export const repartitionHorsDuLancer = (): never => {
  throw new Error('executerFlow: un nœud `repartition` ne se joue qu’au lancer d’un sort (runCombatFlow).');
};

/** EXÉCUTION d'un Flow, à PILE : `sequence` empile ses étapes, `si` sa branche ; le reste va à l'hôte. */
export function executerFlow<E, R>(flow: Flow<E>, hote: HoteDeFlow<E, R>, cat: Catalogue = catalogueDuProcessus()): R {
  const pile: Flow<E>[] = [flow];
  const reste: ResteDuFlow<E> = () => ({ kind: 'sequence', etapes: pile.splice(0) });
  for (let noeud = pile.shift(); noeud; noeud = pile.shift()) {
    let pas: PasDeFlow<E, R>;
    switch (noeud.kind) {
      case 'sequence': pile.unshift(...noeud.etapes); continue;
      case 'effet': pas = hote.feuille(noeud, reste); break;
      case 'si': pas = hote.avantDecision?.(noeud, reste) ?? (evalCondition(noeud.condition, hote.conditions(), cat) ? noeud.alors : noeud.sinon); break;
      case 'test': pas = hote.avantDecision?.(noeud, reste) ?? hote.test(avecLeContexteDEtat(noeud), reste); break;
      case 'choix': pas = hote.avantDecision?.(noeud, reste) ?? hote.choix(noeud, reste); break;
      case 'repartition': pas = hote.avantDecision?.(noeud, reste) ?? hote.repartition(noeud, reste); break;
      case 'pourChaque':
        if (!hote.pourChaque) throw new Error('executerFlow : « pourChaque » ne se joue qu’en combat.');
        pas = hote.pourChaque(noeud, reste);
        break;
      case 'quantite':
        if (!hote.quantite) throw new Error('executerFlow : « quantite » ne se joue qu’en combat.');
        pas = hote.quantite(noeud, reste);
        break;
      case 'repeter':
        if (!hote.repeter) throw new Error('executerFlow : « repeter » ne se joue qu’au walker de combat.');
        pas = hote.repeter(noeud, reste);
        break;
      default: return noeud satisfies never;
    }
    if (pas && 'arret' in pas) return pas.arret;
    if (pas) pile.unshift(pas);
  }
  return hote.fin();
}
