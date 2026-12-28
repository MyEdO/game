/**
 * Registre du Codex — SOURCE UNIQUE des catégories consultables en jeu.
 *
 * Chaque catégorie projette la matière auteur ou le catalogue effectif, selon sa spécification, en `CodexItem` RICHE :
 * faits-clés + **sections structurées** dont les entités citées (compétences, talents, sorts,
 * traits, qualités…) sont des **liens `CodexRef`** vers leur propre fiche (cross-références).
 * **Ajouter une catégorie = sa clé déclarée au def (`exposition.codex.keys`, ou sa clé de
 * `edit.niche.categories` pour une table nichée, que `document()` pose en `codex.keys`), puis son
 * entrée dans `CODEX_SPECS`**, que `satisfies Record<CleCodex, …>` exige ; enrichir = ajouter des
 * sections (data), pas un composant.
 */
import { LIBELLE_DE_GRAVITE, type OpAuPeche } from '../../engine/miscast';
import { avecSigne } from '../../lib/avecSigne';
import { composeRollLabel } from '../rollSeam';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { CleCodex } from '../../data/schemas/_cles-de-dataset.generated';
import {
  coeurDeLaPartie,
  collectionDuCatalogue,
  entreeDuCoeurDe,
  entreeDe,
  regle,
  type Catalogue,
  type EntreeDuDataset,
} from '../../data/schemas/catalogue/catalogue';
import { rangeesNommees } from '../../data/schemas/catalogue/effectTables';
import { rangeesDesSites } from '../../data/schemas/catalogue/sites';
import { rangeesDeCritiqueDeCoque, type CrewTarget, type ShipCrewHit, type ShipCritEntry } from '../../data/schemas/catalogue/shipCriticals';
import { competencesLuesSous, poolDeSpecs, refLueSous, specCatalogOf } from '../../data/schemas/catalogue/ids';
import { groupeDeRemedeDe, libelleDuGroupeDeRemedes, sujetDeLObjet } from '../../engine/remedesDuCommerce';
import {
  advancementLabel, bookAbr, careerLabelFor, charAbr, entryKey, libelleDAuteur, libelleOuAbsence, ouListe, qualityRefLabel,
  refLabel as refLabelAuCatalogue, skillInstanceLabel, skillRefLabel, specLabel, talentRefLabel,
  testSkillLabel as testSkillLabelAuCatalogue, trappingRefLabel, weaponGroupLabel, type AdvancementRef,
} from '../../data/schemas/catalogue/libelles';
import { estMention, groupeDeLArme, groupeDeSiege, groupeLuSous, mentionsParNature } from '../../data/schemas/catalogue/objets';
import { cibleCodex, porteurDeLaManoeuvre } from '../../data/schemas/catalogue/references';
import type { FoyerDeRegle } from '../../data/schemas/grammaire/valeurs/enjeu';
import type { SourceRef } from '../../data/schemas/grammaire/valeurs/source';
import type { SpecsSource } from '../../data/schemas/grammaire/valeurs/sources';
import { availabilitySchema, drunkennessOutcomeSchema, symptomSeveritySchema, genreDArmeSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { difficultySchema } from '../../data/schemas/grammaire/valeurs/difficulte';
import { capaciteDObjetSchema } from '../../data/schemas/grammaire/valeurs/armes';
import {
  conservationSchema,
  etatDeRecolteSchema,
  harvestDangerSchema,
  harvestRaritySchema,
  harvestSizeSchema,
  trappingCategorieSchema,
} from '../../data/schemas/grammaire/valeurs/recolte';
import { saisonSchema } from '../../data/schemas/grammaire/valeurs/meteo';
import { sizeCategorySchema } from '../../data/schemas/grammaire/valeurs/profil';
import { file as fichierDisponibilite } from '../../data/schemas/defs/objets/disponibilite';
import { file as fichierRecolte } from '../../data/schemas/defs/objets/recolte';
import { file as fichierTailles } from '../../data/schemas/defs/creatures/sizes';
import { file as fichierNavigationAerienne } from '../../data/schemas/defs/voyage/air-navigation';
import { file as fichierNavigationFluviale } from '../../data/schemas/defs/voyage/river-navigation';
import { file as fichierEmpoignade } from '../../data/schemas/defs/combat/grapple';
import { file as fichierEnjeux } from '../../data/schemas/defs/regles/stakes';
import { file as fichierCompetences } from '../../data/schemas/defs/personnages/skills';
import { baseDeCoutSchema } from '../../data/schemas/grammaire/creationDArtefact';
import { porteeDeLaQualiteSchema } from '../../data/schemas/grammaire/objetMagique';
import { file as fichierGroupesDArmes } from '../../data/schemas/defs/combat/weaponGroups';
import { file as fichierMutations } from '../../data/schemas/defs/sante/mutations';
import { file as fichierManoeuvres } from '../../data/schemas/defs/creatures/maneuvers';
import { palierDuCoupSchema, surLAttaqueSchema } from '../../data/schemas/grammaire/manoeuvreDuCoup';
import { file as fichierActions } from '../../data/schemas/defs/combat/actions';
import { file as fichierOups } from '../../data/schemas/defs/combat/oups';
import { file as fichierMateriaux } from '../../data/schemas/defs/scene/materials';
import { file as fichierDoctrines } from '../../data/schemas/defs/combat/doctrines';
import { file as fichierTerrains } from '../../data/schemas/defs/scene/terrains';
import { file as fichierReglesOptionnelles } from '../../data/schemas/defs/regles/reglesOptionnelles';
import { file as fichierCargaisons } from '../../data/schemas/defs/commerce/cargoes';
import { file as fichierConstructionNavale } from '../../data/schemas/defs/mer/ship-construction';
import { file as fichierBatiments, buildingAnchorSchema } from '../../data/schemas/defs/lieux/buildings';
import { file as fichierModelesDeBatiment, architectureSchema, palierSchema } from '../../data/schemas/defs/scene/modeles-de-batiment';
import { file as fichierSemencesDeScene } from '../../data/schemas/defs/scene/semences-de-scene';
import { rigSchema } from '../../data/schemas/defs/voyage/vehicles';
import { coteDeCoqueSchema, departDuFeuSchema } from '../../data/schemas/grammaire/localisation';
import { chargementDuVehicule } from '../../engine/coque';
import { file as fichierTablesDeCoque } from '../../data/schemas/defs/mer/tables-de-coque';
import { reliefDefaultsSchema } from '../../data/schemas/defs-scenes/scene';
import type { EnveloppeDocument } from '../../data/schemas/grammaire/document';
import type { z, ZodRecord } from 'zod';
import { troupeSchema } from '../../data/schemas/grammaire/releveGeographique';
import { libelleDeValeur, metaDesChamps } from '../../data/schemas/grammaire/meta';
import { attitudeSchema } from '../../data/schemas/grammaire/faction';
import { issueDuRisqueSchema, type Integrite } from '../../data/schemas/grammaire/integrite';
import type { Passage } from '../../data/schemas/grammaire/passage';
import { familleDEnginSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { shipSizeSchema } from '../../data/schemas/grammaire/valeurs/plan';
import { file as fichierActivites } from '../../data/schemas/defs/regles/activities';
import {
  outcomeOnSchema,
  battleCondSchema,
  battleOutcomeTargetSchema,
  battleOutcomeScaleSchema,
} from '../../data/schemas/grammaire/issuesDActivite';
import { equipeSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { file as fichierPhenomenes, phenomenonKindSchema, phenomenonTestSchema, saturationTierSchema } from '../../data/schemas/defs/magie/arcane-phenomena';
import { procedureDeVoieSchema } from '../../data/schemas/defs/voyage/voies-de-deplacement';
import { progressionModeSchema } from '../../data/schemas/defs/mer/naval-progression';
import { file as fichierNavigationMaritime } from '../../data/schemas/defs/mer/sea-navigation';
import { file as fichierPerilsMaritimes } from '../../data/schemas/defs/mer/sea-perils';
import { file as fichierMeteoMaritime } from '../../data/schemas/defs/mer/sea-weather';
import { caractereDeChefSchema, constatDeJaugeSchema } from '../../data/schemas/grammaire/jauge';
import { conduiteDeChefSchema } from '../../data/schemas/grammaire/palierDeJauge';
import { file as fichierExposition, waterTableSchema } from '../../data/schemas/defs/voyage/water-exposure';
import { file as fichierCommerceTerrestre } from '../../data/schemas/defs/commerce/land-cargo';
import { file as fichierContrebande } from '../../data/schemas/defs/commerce/contrebande';
import { file as fichierMoral } from '../../data/schemas/defs/mer/crew-morale';
import { constatDuBordSchema } from '../../data/schemas/grammaire/moralDuBord';
import { file as fichierCommerceMaritime } from '../../data/schemas/defs/commerce/sea-cargo';
import { attackKindSchema, issueDuTestSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { matiereDArmureSchema } from '../../data/schemas/grammaire/valeurs/armure';
import { graviteDuTirageSchema } from '../../data/schemas/grammaire/valeurs/plages';
import type { TrappingData } from '../../data/schemas/trappings.types';
import { commandementsDe, penitencesDe } from '../../engine/magic';
import { carriereActuelle } from '../../engine/pnjDeCarriere';
import { garanti } from '../../lib/garanti';
import { rangeeDuSigne } from '../../engine/creation';
import type * as miscastDef from '../../data/schemas/defs/magie/miscast';
import * as incidentsDeMonte from '../../data/schemas/defs/voyage/incidents-monture';
import * as problemesDeVehicule from '../../data/schemas/defs/voyage/problemes-vehicule';
import type { IncidentDeMonte, ProblemeDeVehicule } from '../../engine/travelTables';
import { obsessionsDie } from '../../data/schemas/catalogue/obsessions';
import { entreesDeNiveau, isNamed, levelsForCareer, projectionsDuNiveau, tailleDuProfil, type NiveauDeCarriere } from '../../data/schemas/catalogue/porteurs';
import type { GroupeDOptions, OuvrageFixe } from '../../data/schemas/grammaire/ouvrage';
import {
  fabriqueDuCatalogue,
  nomDeLOption,
  ouvrageFixeDe,
  texteDeLOption,
} from '../../engine/ouvrages';
import { careersForSpecies, porteurDuDeDeCarrieres } from '../../data/schemas/catalogue/carrieresAleatoires';
import { bandeAuDe, deDeLaTableTiree, facesDuDe, fourchette, tableOuverte, type DeDeTable, type PorteurDeDe } from '../../engine/tables';
import { artilleryMisfireDie } from '../../data/schemas/catalogue/artilleryMisfire';
import { file as fichierIncidentsDeSalve } from '../../data/schemas/defs/combat/artillery-misfire';
import * as critiquesDeStructure from '../../data/schemas/defs/combat/structure-criticals';
import { deDeTirageDe, rangeesDe, type RangeeDe } from '../../data/schemas/rangees';
import * as accidents from '../../data/schemas/defs/voyage/driving-mishap';
import * as dispersion from '../../data/schemas/defs/combat/dispersion';
import * as capricieux from '../../data/schemas/defs/magie/tableau-capricieux';
import * as reactionAuStatut from '../../data/schemas/defs/personnages/reaction-au-statut';
import * as ivresse from '../../data/schemas/defs/sante/drunkenness';
import * as vents from '../../data/schemas/defs/magie/vents-tourbillonnants';
import * as surincantation from '../../data/schemas/defs/magie/surincantation';
import { file as fichierEvenementsMaritimes } from '../../data/schemas/defs/mer/sea-events';
import { isEchangeable } from '../../engine/cargo';
import type { EffetDuVentEnVol } from '../../engine/airNavigation';
import type { RiverWindEffect } from '../../engine/riverNavigation';
import type { Formula } from '../../engine/ops/formules';
import type { GameOp } from '../../data/schemas/grammaire/mecanique/typesDesOps';
import { libelleDesPAIgnores } from '../../engine/armourBypass';
import { HEAL_SKILL } from '../../engine/healing';
import { oupsDie, tableDIncidentDeTir, tablesDIncidentDeTir } from '../../data/schemas/catalogue/oups';
import { file as fichierBataille } from '../../data/schemas/defs/combat/mass-battle';
import { file as fichierDetails } from '../../data/schemas/defs/personnages/details';
import { deDuTableauDeCouleur, documentDeRace, documentDuTableau, type TableauDeCouleur } from '../../data/schemas/catalogue/creation';
import { file as fichierDefautsDeCompilation } from '../../data/schemas/defs/scene/defauts-de-compilation';
import { spellOps, walkFlow, type Flow, type FlowTest, type FlowTestNode } from '../../engine/flowCore';
import { critiqueDie, type CritTableKey, type JeuDeCritique } from '../../data/schemas/catalogue/criticals';
import type { RuleValue } from '../../engine/policy';
import type { ArcanePhenomenon, ArcaneTable, PhenomenonTestMod } from '../../data/arcanePhenomena';
import type { CastingNumberMod } from '../../engine/castingNumber';
import { isOptionalNote, type TraitList } from '../../engine/statEntry';
import { libelleDeLOption } from '../../engine/gabaritsDeCreature';
import type { TraitPose, TrappingRef } from '../../data/schemas/grammaire/reference';
import type { NomDIndividu } from '../../engine/psych/ciblage';
import { damageString } from '../../engine/items/arme';
import { prixDeLaFiche } from '../../engine/qualities/craftEconomy';
import { rangeSpecLabel, ammoRangeModLabel, conditionalDamageNote } from '../../engine/weaponStats';
import { formatSpellRange, formatSpellTarget, formatSpellDuration } from '../../engine/spellRangeFormat';
import { talentMaxLabel } from '../../engine/careerSlots';
import { couvertDepuisDifficulte } from '../../engine/cover';
import {
  AVAILABILITIES,
  COUVERT_DIFFICULTES,
  montantAffiche,
  type Difficulty,
  DIFFICULTY_NAMES,
} from '../../engine/types';
import { stageOutcomeSchema, type SujetDuJet } from '../../data/schemas/grammaire/mecanique/valeursDOp';
import { weatherAttackLine, type Weather } from '../../engine/travelStages';
import { rangeesEnVigueur } from '../../engine/reglesChiffrees';
import { testsDeLActivite } from '../../engine/activities';
import type { OutcomeBand } from '../../engine/activities';
import { traitArgSkeleton, traitLisible } from '../../engine/traits/dispatch';
import { encDeLObjet, resolveQualities } from '../../engine/qualities/dispatch';
import {
  CHAR_KEYS,
  CHAR_LABELS,
  HIT_LOCATION_LABELS,
  libelleDeDifficulte,
  DIFFICULTE_PAR_DEFAUT,
  LOCALISATIONS_DE_COUP,
  locationLabel,
  type Combatant,
  type CharKey,
  type HitLocation,
} from '../../engine/types';
import type { PorteurDeRangee } from './porteur';
import { SIZE_LABEL, SIZE_ORDER, effectiveSize, woundsForSize, type SizeCategory } from '../../engine/size';
import { bonus, caracDeProfil, effectiveChar } from '../../engine/characteristics';
import { effectiveMovement } from '../../engine/encumbrance';
import { armourPhysiqueAt } from '../../engine/armourBypass';
import { BASE_HUMAINE, baseDEspece } from '../../engine/character';
import { skillBaseValue } from '../../engine/skills';
import { formatDice, formatEffetSigne, type DiceSpec } from '../../engine/dice';
import { dureeEnJours } from '../../engine/clock';
import { formatDiseaseTime, sujetDeContraction } from '../../engine/disease';
import { costPerEnc } from '../../engine/harvest';
import { harvestProfileFor } from '../recolteDeLaCreature';
import { formatMoney, fromBrass, libelleDuStatut, memeStatut, priceToMoney, type Money } from '../../engine/money';
import { libelleDePeriode } from './triggerLabels';
import { passiveSection, effectsSection, careerGrantSection, degatsContreDits, spellFlowSection, surincantationSection } from './describe';
import { facesDeLaTable, opRows, tableRows } from './opRows';
import {
  humanizeCastBonus,
  humanizeCondition,
  humanizeFlowSentence,
  humanizeFormula,
  humanizeOp,
  effetDeContrecoup,
  mentionDeLObjetVise,
  humanizeDonneDuTest,
  timePhrase,
  humanizePerSL,
  humanizeNiMod,
  humanizeScopeDeMagie,
} from './humanize';
import { consecrationSchema, type AmenagementsDuNiveau, type MarqueDeSorte, type NiveauDEtablissement } from '../../data/schemas/grammaire/etablissement';
import { qualiteDeReposSchema } from '../../data/schemas/grammaire/valeurs/enums';
import { temperatureSchema } from '../../data/schemas/grammaire/temperature';
import {
  libelleDUnEnginAuCodex,
  reverseGroups,
  bookContents,
  memoDuCodex,
  paireDuCodex,
  type BibliothequeDuCodex,
  type ContexteDuCodex,
  type PaireDuCodex,
} from './relations';
import { formatManeuverMeasure } from './maneuverMeasure';
import { metaPourFichier, chargeDiscriminee, noeudDuChamp } from '../../data/schemas/validate';
import { libelleDuChamp } from './editFields';
import { equipementDuPlan, pasDuPlan } from '../monde/planDuNiveau';
// Ordre des arrêts d'une rampe de terrain : SOURCE UNIQUE partagée avec les émetteurs SVG — la fiche
// Codex lit la rampe dans l'ordre où le rendu la peint, jamais dans l'ordre des clés du Record.
import { terrainStopsOrdonnes } from '../monde/terrain';
import { pluriel, t as tr, type MsgKey } from '../../i18n'; // alias : `t` est un identifiant local très fréquent ici (traits, talents, tables)
import type { EtatDeclare } from '../../data/schemas/defs-scenes/formes-d-etat';
import { libelleDElan } from '../../engine/elan';
import { libelleDuBord } from '../monde/fireArc';
import { ligneTestsEnVigueur } from '../../engine/talentsPossedes';

/** Les états de campagne du Codex : aucun. Le Codex ne projette que `src/data`, jamais une couche de
 *  campagne (#767) — ses conditions `etat` se disent par leur id. */
const ETATS_DU_CODEX: readonly EtatDeclare[] = [];

/** Familles du Codex (onglets du haut) : id STABLE → clé de catalogue de son libellé, dans l'ordre
 *  d'affichage. Toute logique est keyée par l'id ; le libellé passe par `codexGroupLabel`. */
const LIBELLE_DE_FAMILLE = {
  personnage: 'codex.famille.personnage',
  competences: 'codex.famille.competences',
  equipement: 'codex.famille.equipement',
  effets: 'codex.famille.effets',
  magie: 'codex.famille.magie',
  monde: 'codex.famille.monde',
  tables: 'codex.famille.tables',
} as const satisfies Record<string, MsgKey>;

export type CodexGroup = keyof typeof LIBELLE_DE_FAMILLE;

/** Ordre d'affichage des familles (onglets du haut). */
export const CODEX_GROUPS = Object.keys(LIBELLE_DE_FAMILLE) as CodexGroup[];

/** Libellé d'affichage d'une famille, résolu au catalogue à la lecture. */
export const codexGroupLabel = (group: CodexGroup): string => tr(LIBELLE_DE_FAMILLE[group]);

/** Projection de `SourceRef` pour le Codex. `bookAbr` fournit l’abréviation affichée dans `book`. */
export type CodexSource = Pick<SourceRef, 'page'> & { book: string };
export interface CodexFact {
  label: string;
  value: string;
  /** L'entité du Codex que le fait référence (facultatif), même forme que `CodexRow['kv'].kref` : la bande statbloc
   *  (profil M+carac+B), le Test d'un Talent. */
  kref?: { category: string; id: string; label: string };
}
/** Une ligne d'une section. */
export type CodexRow =
  /** Prose en rangée. `porteur` (cf. `PorteurDeRangee`) = le champ d'où sort `text`, VERBATIM
   *  (notation `scripts/source/adresses.mjs`) — `CodexRowView` le complète et le passe à `<Prose>`.
   *  ABSENT = texte SYNTHÉTISÉ ou DÉCORÉ : aucune mention n'y est liée (#1392 Lot E). */
  | { t: 'text'; text: string; porteur?: PorteurDeRangee }
  | { t: 'kv'; k: string; v: string; kref?: { category: string; id: string; label: string } }
  /** Lien vers une autre fiche. `id` = identité STABLE de la cible (navigation) ; `label` reste la clé
   *  de résolution (base, affichage/repli) ; `show` = libellé affiché, qui PORTE les Indices
   *  (« 8 Tentacules +8 ») et est transmis au Codex/popover comme instance.
   *  `badge` = annotation de fin NON cliquable (rang « N2 », « facultatif », « Bénédiction »…). */
  | { t: 'ref'; category: string; id: string; label: string; show: string; badge?: string }
  /** Pastille NUE : un libellé qui ne désigne AUCUNE entité du Codex (nom d'objet authoré en clair,
   *  libellé composite « A ou B »/« au choix »). Même boîte qu'un `t:'ref'` — la borne d'objet se
   *  voit — mais ni lien, ni popover, ni auto-liage : ce n'est pas de la prose de règle (#1392 Lot E,
   *  verdict juge vision : une Possession rendue en PARAGRAPHE inversait la hiérarchie de la section
   *  et fondait « Presse à imprimer » et « Chapeau impressionnant » en un seul objet). */
  | { t: 'chip'; label: string; badge?: string }
  /** CHOIX « A ou B » / « n parmi » d'un emplacement d'avancement (`{pick, of}`), rendu par `EntityChoice` sur
   *  la STRUCTURE : une option référence = un lien cross-réf par son `id`, une option sans id = une pastille. */
  | { t: 'choice'; category: 'skills' | 'talents'; advancement: Extract<AdvancementRef, { of: unknown }> }
  /** Mini sous-en-tête à l'intérieur d'une section (« Compétences », « Talents »…). */
  | { t: 'sub'; label: string }
  /** Bloc REPLIABLE (`<details class="fold">`) : `summary` visible, `text` (Markdown) dévoilé au clic.
   *  Porte la forme TECHNIQUE d'atelier (« Détail technique ») sous la phrase humaine — cf. `describe`. */
  | { t: 'fold'; summary: string; text: string }
  /** COULEUR d'une valeur de rendu (teinte d'aperçu, arrêt de rampe) : la pastille PEINTE + le code
   *  `#rrggbb` en texte — le hex reste lisible et copiable, la couleur cesse d'être à deviner.
   *  `v` est la couleur telle que la donnée l'écrit (`#rrggbb`), jamais un nom inventé. */
  | { t: 'couleur'; k: string; v: string }
  /** Note d'atelier NON cliquable, en fin de section (« se tranchent à l'étape 5 ») — jamais un lien,
   *  jamais une règle inventée : un simple repère de parcours (#393 P2, verdict juge vision P1 item 8). */
  | { t: 'nb'; text: string };
export interface CodexSection {
  /** Vide : section sans titre (la Description d'`InspectPanel`, sous l'onglet qui la nomme). */
  title: string;
  layout?: 'list' | 'chips' | 'grid';
  rows: CodexRow[];
  /** La catégorie des entrées qui désignent celle de la fiche, quand la section les réunit (`reverseSections`). */
  inverse?: string;
  /** Ce que le titre tait (« par rang »), absent sans lui. */
  note?: string;
  /** La raison maison d'une section que nul livre n'imprime : le guide l'écarte (`scripts/docs/guide/maison.mjs`). */
  maison?: string;
}
/** Regroupement EXPLICITE de sections en UN onglet de fiche (ex. « Profil » = carac+compétences+
 *  talents). Quand une catégorie le fournit, l'onglet groupe ses sections ; sinon = un onglet/section. */
export interface CodexTab {
  title: string;
  sections: CodexSection[];
}
/** Entrée normalisée, rendue uniformément par `CodexEntry`. */
export interface CodexItem {
  /** Identité STABLE (id de l'entité source ; slug dérivé du libellé pour les datasets sans id
   *  propre — cf. `CODEX_SPECS`) — la clé de navigation/comparaison ; `label` reste l'AFFICHAGE. */
  id: string;
  label: string;
  sub?: string;
  /** Groupe pour la liste hiérarchique (famille de race, classe de carrière, dossier de créature…). */
  group?: string;
  meta?: CodexFact[];
  /** Sections riches (statbloc, niveaux de carrière, bénédictions…) avec liens cross-réf. */
  sections?: CodexSection[];
  /** Regroupement EXPLICITE des sections en onglets (sinon : un onglet par section). */
  tabs?: CodexTab[];
  /** Corps prose en **Markdown** (verbatim de la source), rendu par `<Prose>` (auto-liage des règles). */
  desc?: string;
  /** Raison MAISON de l'entrée (clé d'enveloppe `maison`, `grammaire/document.ts`) : en clair,
   *  d'où vient une valeur qu'aucun folio n'imprime. Projetée par `depuisEnveloppe` et rendue UNE fois
   *  par `CodexEntry` — c'est la provenance des documents SANS livre (AGENTS.md règle 7). */
  maison?: string;
  source?: CodexSource | null;
  /** Statbloc COMPACT (bande parchemin en tête de fiche) : profil imprimé (M + 10 caracs + Blessures)
   *  + traits en chips cross-réf. Projection data-driven (catégorie créatures). */
  statblock?: { profile: CodexFact[]; traits: CodexRow[] };
}
/** Facette de filtre d'une catégorie (chips multi-sélection au-dessus de la recherche) : lit UN
 *  champ de l'item ; ses valeurs sont DÉRIVÉES des items au rendu (jamais une liste en dur). */
export interface CodexFacet {
  key: string;
  /** Clé de catalogue de son libellé : deux catégories de même `key` et de même `nom` se filtrent ensemble. */
  nom: MsgKey;
  valueOf: (item: CodexItem) => string | undefined;
}
export interface CodexCategory {
  key: string;
  label: string;
  /** Ce qu'est une de ses entrées (« Talent »), son libellé quand il nomme une table. */
  genre: string;
  group: CodexGroup;
  /** Sous-groupe FR (dépliable dans la barre de catégories) — cf. `CodexCategorySpec.cluster`. */
  cluster?: string;
  /** Réf de source de la TABLE entière (« LDB 18 », « MDG 13 ») — affichée discrètement, JAMAIS
   *  dans le libellé joueur (une réf de livre nue n'est pas un nom de catégorie). */
  sourceRef?: string;
  /** L'ordre de ses entrées (`CodexCategorySpec.ordre`). */
  ordre?: 'livre';
  /** Projection paresseuse, construite à la première lecture du couple bibliothèque et catalogue. */
  items: CodexItem[];
  /** Facettes de filtre — DÉRIVÉES des items dans la même re-projection (livre partout, groupe là où porté). */
  facets?: CodexFacet[];
}

const src = (s: { book?: string; page?: number } | null | undefined, cat: Catalogue): CodexSource | null =>
  s && s.book ? { book: bookAbr(s.book, cat), ...(s.page === undefined ? {} : { page: s.page }) } : null;

/** Les noms des Compétences `ids`. */
const nomsDesCompetences = (ids: readonly string[], cat: Catalogue): string => ids.map((id) => refLabelAuCatalogue('skills', { id }, undefined, cat)).join(', ');

/** Un choix d'aménagements en clair : combien, et les libellés des marques de la sorte entre lesquelles choisir, ou ce que le
 *  lieu consacre. ADE3 06 l.42 */
const amenagementEnClair = ({ count: nombre = 1, parmi, consacre }: AmenagementsDuNiveau, marques: readonly MarqueDeSorte[]): string => (consacre
  ? tr('codex.fiche.consecrationDuNiveau', { quoi: libelleDeValeur(consecrationSchema, consacre) })
  : tr('codex.fiche.amenagementDuNiveau', { n: nombre, options: (parmi ?? []).map((id) => marques.find((m) => m.id === id)?.label ?? id).join(', ') }));

/** Un niveau d'une sorte d'établissement en clair : son coût (montant et objets), son prérequis, ses choix d'aménagement
 *  parmi les `marques` de la sorte, et ce qu'il apporte. */
function niveauEnClair(n: NiveauDEtablissement, marques: readonly MarqueDeSorte[], cat: Catalogue): string {
  const brass = n.price.montant.brass;
  return [
    tr('codex.fiche.coutDuNiveau', { cout: typeof brass === 'number' ? formatMoney(fromBrass(brass)) : humanizeFormula(brass, cat) }),
    ...(n.price.objets ?? []).map((o) => ('objet' in o
      ? tr('codex.fiche.objetsDuNiveau', { n: o.count, objet: entreeDe('trappings', o.objet.id, cat)?.label ?? o.objet.id })
      : tr('codex.fiche.fretDuNiveau', { enc: o.enc, cargo: entreeDe('cargoes', o.cargo.id, cat)?.label ?? o.cargo.id }))),
    ...(n.prerequis ? [tr('codex.fiche.prerequisDuNiveau', { condition: humanizeCondition(n.prerequis, [], false, cat) })] : []),
    ...(n.apporte?.rest ? [tr('codex.fiche.reposDuNiveau', { qualite: libelleDeValeur(qualiteDeReposSchema, n.apporte.rest.qualiteDuRepos) })] : []),
    ...(n.apporte?.ravitaillement !== undefined ? [tr('codex.fiche.ravitaillementDuNiveau', { n: avecSigne(n.apporte.ravitaillement) })] : []),
    ...(n.apporte?.atelier ? [tr('codex.fiche.atelierDuNiveau', { competences: nomsDesCompetences(n.apporte.atelier.skills, cat), mod: avecSigne(n.apporte.atelier.mod ?? 0) })] : []),
    ...(n.apporte?.atelier?.materiauxOfferts ? [tr('codex.fiche.materiauxDuNiveau', { competences: nomsDesCompetences(n.apporte.atelier.materiauxOfferts, cat) })] : []),
    ...(n.amenagements ?? []).map((a) => amenagementEnClair(a, marques)),
    ...(n.apporte?.avantages ?? []).flatMap((a) => (a.ops ?? []).map((op) => humanizeOp(op, cat))),
    ...(n.apporte?.sousGarde ? [tr('codex.fiche.sousGardeDuNiveau')] : []),
    ...(n.apporte?.ecurie ? [tr('codex.fiche.ecurieDuNiveau')] : []),
    ...(n.apporte?.entretien ? [tr('codex.fiche.entretienDuNiveau')] : []),
  ].join(' · ');
}

/**
 * DÉFAUT D'ENVELOPPE : l'entrée d'un document (`EnveloppeDocument`) projetée en `CodexItem`.
 * Prend UNE entrée, jamais un dataset — la spec garde son `.map`/`.filter`/tri.
 *
 * `source` passe TOUJOURS par `src()` : `d.source` brut porte l'**id** du livre, et l'imprimer
 * afficherait `livre-de-base` au lieu de l'abréviation `LDB` (cf. `CodexSource` ci-dessus).
 * `desc`, `maison` ET `source` ne sont posées que si la donnée les porte : un champ absent reste ABSENT
 * (ni `undefined`, ni `null`) — la clé même est l'observable, gelée par `registry-enveloppe.test.ts`.
 * `extras` est fusionné APRÈS le défaut — un `label`/`desc` fourni par la spec l'emporte.
 */
export function depuisEnveloppe<E extends Partial<CodexItem>>(
  d: Pick<EnveloppeDocument, 'id' | 'label' | 'desc' | 'source' | 'maison'>,
  extras: E | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): CodexItem & E {
  const base: CodexItem = { id: d.id, label: d.label };
  const s = src(d.source, cat);
  if (s) base.source = s;
  if (d.desc !== undefined) base.desc = d.desc;
  if (d.maison !== undefined) base.maison = d.maison;
  return { ...base, ...extras } as CodexItem & E;
}

const fact = (label: string, value: unknown): CodexFact | null =>
  value == null || value === '' || value === '–' ? null : { label, value: String(value) };

/** Le feu d'une coque (`tables-de-coque.json › feu`) : ce qui ne brûle pas, ce qui l'éteint sans matériel, puis, foyer par
 *  foyer, quand il prend, où il se répand et ce qu'il gâte. MDG 13 l.586-601 ; EER 014 l.68-105 */
function sectionDuFeu(feu: EntreeDuDataset<'tablesDeCoque'>['feu'], lieu: (ref: { id: string }) => string, cat: Catalogue): CodexSection | undefined {
  if (!feu) return undefined;
  const test = (jet: NonNullable<typeof feu.aMainsNues>) => join(testSkillLabelAuCatalogue(jet, cat), jet.difficulty && libelleDeDifficulte(jet.difficulty, coeurDeLaPartie(cat))) ?? '';
  return {
    title: tr('codex.feu.titre'), layout: 'list',
    rows: [
      { t: 'kv', k: tr('codex.feu.ignifuges'), v: feu.ignifuges.map(lieu).join(' · ') },
      ...(feu.aMainsNues ? [{ t: 'kv', k: tr('codex.feu.sansMateriel'), v: test(feu.aMainsNues) } as CodexRow] : []),
      ...(feu.foyers ?? []).map((f) => ({
        t: 'kv', k: lieu(f.localisation), v: [
          f.prendSi && tr('codex.feu.prendSi', { condition: libelleDeValeur(departDuFeuSchema, f.prendSi) }),
          f.acces && tr('codex.feu.acces', { test: test(f.acces) }),
          f.auDe && tr('codex.feu.auDe', { mod: avecSigne(f.auDe) }),
          f.gagne && (f.gagne.pions ? tr('codex.feu.gagneEtats', { lieu: lieu(f.gagne.localisation), n: f.gagne.pions }) : tr('codex.feu.gagne', { lieu: lieu(f.gagne.localisation) })),
          f.gate && tr('codex.feu.gate', { enc: typeof f.gate.parPion === 'number' ? f.gate.parPion : formatDice(f.gate.parPion.dice) }),
        ].filter(Boolean).join(' · '),
      } as CodexRow)),
    ],
  };
}

/** Ce qu'on répare sur une coque, en route et au chantier (`tables-de-coque.json › reparations`) : le Test, le temps, et ce que
 *  chaque geste use, coûte ou rend. EER 014 l.115 ; DPG 28 l.25 ; EDOC 07 l.351-355 */
function sectionDesReparations(reparations: EntreeDuDataset<'tablesDeCoque'>['reparations'], cat: Catalogue): CodexSection | undefined {
  if (!reparations) return undefined;
  const { critique, fortune, chantier } = reparations;
  const dit = (r: typeof fortune | NonNullable<typeof critique> | typeof chantier, suite: string) =>
    [testSkillLabelAuCatalogue(r, cat), 'difficulty' in r && r.difficulty && libelleDeDifficulte(r.difficulty, coeurDeLaPartie(cat)), tr('codex.reparations.minutes', { n: r.minutes }), suite].filter(Boolean).join(' · ');
  return {
    title: tr('codex.reparations.titre'), layout: 'list',
    rows: [
      ...(critique ? [{ t: 'kv', k: tr('codex.reparations.critique'), v: dit(critique, tr('codex.reparations.use', { objet: refLabelAuCatalogue('trappings', critique.materiel, undefined, cat) })) } as CodexRow] : []),
      { t: 'kv', k: tr('codex.reparations.fortune'), v: dit(fortune, tr('codex.reparations.rend', { degats: formatDice(fortune.blessures.dice) })) },
      { t: 'kv', k: tr('codex.reparations.chantier'), v: dit(chantier, tr('codex.reparations.permanente', { degats: formatDice(chantier.blessures.dice), valeur: chantier.artisan, tarif: chantier.tarif })) },
    ],
  };
}

/** Le souffle d'une Explosion à bord (`tables-de-coque.json › souffle`) : qui elle prend, et de quoi l'éviter selon son
 *  Indice. EER 014 l.85-93 */
function sectionDuSouffle(souffle: EntreeDuDataset<'tablesDeCoque'>['souffle'], lieu: (ref: { id: string }) => string, cat: Catalogue): CodexSection | undefined {
  if (!souffle) return undefined;
  const test = testSkillLabelAuCatalogue(souffle.test, cat) ?? '';
  return {
    title: tr('codex.souffle.titre'), layout: 'list',
    rows: [
      { t: 'kv', k: tr('codex.souffle.exposes', { lieu: lieu(souffle.localisation) }), v: refLabelAuCatalogue('stations', souffle.station, undefined, cat) },
      ...souffle.bandes.map(({ min, max, difficulty }) => (
        { t: 'kv', k: tr('codex.souffle.test', { test, indice: fourchette(min, max) }), v: libelleDeDifficulte(difficulty, coeurDeLaPartie(cat)) } as CodexRow)),
    ],
  };
}

/** Le Test associé `test` d'un Talent, lié à sa Compétence quand il n'en désigne qu'une, sans condition à juger. */
const testDuTalent = (test: EntreeDuDataset<'talents'>['test'], cat: Catalogue): CodexFact | null => {
  const f = fact(tr('codex.fiche.test'), test?.raw ?? humanizeDonneDuTest(test ?? undefined, ETATS_DU_CODEX, cat));
  const [seule, autre] = test?.matches ?? [];
  return f && seule?.skill && !autre && !seule.manual
    ? { ...f, kref: { category: 'skills', id: seule.skill.id, label: refLabelAuCatalogue('skills', { id: seule.skill.id }, undefined, cat) } } : f;
};
/** Des hommes d'armes et leur qualité. MSRC 13 l.276-282 */
const troupeEnClair = (t: z.output<typeof troupeSchema>): string => `${t.effectif} (${libelleDeValeur(troupeSchema.shape.qualite, t.qualite)})`;

const facts = (...xs: (CodexFact | null)[]): CodexFact[] => xs.filter((x): x is CodexFact => x != null);

/** Valeur d'un champ de charge rendue LISIBLE sans rien inventer : un booléen se lit « oui », une
 *  valeur simple s'imprime telle quelle. Un champ COMPOSITE (recette de détail) n'a PAS de fait :
 *  ses sous-clés (`courses`, `timber`…) sont des noms de moteur qu'aucune méta ne nomme en
 *  français — au régime `profondeur`, `libelleDuChamp` ne nomme que les sous-champs d'un nœud passé
 *  par `nommerChamps`, et rend la clé nue des autres — et le Codex est un
 *  écran de RÉFÉRENCE joueur (règle stricte 4). Le champ reste ÉDITABLE à l'atelier, sous-formulaire
 *  inféré ; c'est le FAIT de fiche qui exige un nom lisible. */
const valeurDeCharge = (v: unknown): string | null => {
  if (v == null) return null;
  if (typeof v === 'boolean') return v ? tr('codex.fiche.oui') : null;
  if (typeof v === 'object') return null;
  return String(v);
};

const join = (...parts: (string | null | undefined)[]): string | undefined => {
  const s = parts.filter(Boolean).join(' · ');
  return s || undefined;
};

/** Fait « Spécialisations » d'une Compétence/Talent : catalogue ÉNUMÉRABLE (`specCatalogOf` — registre
 *  partagé si `specsSource`, sinon TOUTES les `specs[]`, hors-pool comprises : le Codex est un écran de
 *  RÉFÉRENCE) rendu en libellés FR via `specLabel`. Null si le domaine n'a aucune spec. */
const specsFact = (dataset: 'skills' | 'talents', def: { id: string; specsSource?: SpecsSource; specs?: readonly { readonly id: string }[] }, cat: Catalogue): string | null => {
  const ids = specCatalogOf(def, cat);
  return ids.length ? ids.map((id) => specLabel(dataset, def.id, id, cat)).join(', ') : null;
};

/** Prix d'une possession → libellé monnaie canon. La MARQUE de la colonne Prix (`'ND'`, LDB 62 l.28/
 *  l.31, LDB 68 l.11) se rend TELLE QUELLE, comme la colonne Enc rend déjà la sienne (`fact('Enc',
 *  t.enc)`) — le Codex imprime ce que le livre imprime. Null si gratuit/absent. */
const priceLabel = (p: Money | 'ND' | null | undefined): string | null => {
  if (typeof p === 'string') return p;
  return p && (p.gold || p.silver || p.brass) ? formatMoney(priceToMoney(p)) : null;
};

/** Les prix d'un objet au prix de son sujet, un par sujet de ses spécialisations (`sujetDeLObjet`). CRB 097 l.15-17 */
const prixParSujetSection = (t: TrappingData, cat: Catalogue): CodexSection | null => {
  const sujets = new Map(poolDeSpecs(t, cat).flatMap((spec) => {
    const sujet = sujetDeLObjet(t, spec, cat);
    return sujet ? [[sujet.id, sujet] as const] : [];
  }));
  return sujets.size
    ? { title: tr('codex.fiche.prixParSujet'), layout: 'list', rows: [...sujets.values()].map((g): CodexRow => ({ t: 'kv', k: libelleDuGroupeDeRemedes(g, cat), v: priceLabel(g.price) ?? '' })) }
    : null;
};

/** Le groupe de remèdes d'un symptôme : son nom, le prix et la Difficulté de son remède (`groupeDeRemedeDe`).
 *  CRB 039 l.211-215 ; CRB 097 l.15-17 */
const remedeDuSymptomeSection = (symptomId: string, cat: Catalogue): CodexSection | null => {
  const g = groupeDeRemedeDe(symptomId, cat);
  return g ? {
    title: tr('codex.fiche.groupeDeRemedes'), layout: 'list',
    rows: [{ t: 'kv', k: libelleDuGroupeDeRemedes(g, cat), v: join(priceLabel(g.price) ?? undefined, libelleDeDifficulte(g.difficulty, coeurDeLaPartie(cat))) ?? '' }],
  } : null;
};

/** Fait « Dégâts » d'une arme/pièce : chaîne imprimée + note CONDITIONNELLE dérivée des capacités de qualité
 *  (Bélier `ram` / Siège `siege`, #135) — jamais un total qui suggère un dégât inconditionnel quand la
 *  donnée dit le contraire. `conditionalDamageNote` (`weaponStats.ts`) compose les `degatsConditionnels`, ceux
 *  que publie le profil d'une arme de la fiche (`profilDArme`). */
const damageFact = (t: { damage?: import('../../engine/types').WeaponDamageSpec | null; degatsSansAtout?: number; qualities: { id: string; value?: number }[]; onHitEffects?: import('../../engine/flowCore').TriggeredEffect[] }, cat: Catalogue): string | undefined =>
  join(
    t.damage ? damageString(t.damage) : null,
    t.damage && 'flat' in t.damage && t.degatsSansAtout !== undefined ? tr('codex.fiche.degatsSansAtout', { v: damageString({ ...t.damage, flat: t.damage.flat + t.degatsSansAtout }) }) : null,
    conditionalDamageNote(t, cat),
  );

const propLabel = (id: string, cat: Catalogue): string => entreeDe('props', id, cat)?.label ?? id;

const matiereLabel = (id: string, cat: Catalogue): string => entreeDe('materials', id, cat)?.label ?? id;

/** Rangées de référence d'une liste de Caractéristiques : `CharKey` EST l'id de `characteristics.json`
 *  (`charKeySchema`, `grammaire/valeurs/profil.ts`) — aucun round-trip par libellé, même patron
 *  qu'`opRows.ts` (`case 'charMod'`). */
const charRefRows = (keys: readonly CharKey[]): CodexRow[] =>
  keys.map((k) => ({ t: 'ref', category: 'characteristics', id: k, label: CHAR_LABELS[k], show: CHAR_LABELS[k] }));
/** Lien cross-réf par `id` STABLE DÉJÀ CONNU, jamais re-résolu par libellé : `label` =
 *  libellé concret (`refLabel`, spécialisation comprise), `show` = texte affiché (valeur, Indice…). */
const idRefRow = (category: string, id: string, spec: string | undefined, show: string | undefined, cat: Catalogue): CodexRow => {
  const label = category === 'siegeEngines' ? libelleDUnEnginAuCodex(id, cat) : refLabelAuCatalogue(category, { id, spec }, undefined, cat);
  return { t: 'ref', category, id, label, show: show ?? label };
};

/** Le barème de surcharge d'une cale : ses paliers, puis son plafond. MDG 12 l.72-77 ; MSRC 07 l.182 ; EER 014 l.37 */
const sectionDeSurcharge = ({ paliers, seuilInclus, pctPlafond }: Catalogue['sea-cargo.json']['surcharge']): CodexSection => ({
  title: tr('codex.fiche.surchargeDeLaCale'), layout: 'list',
  rows: [
    ...paliers.map((p): CodexRow => ({ t: 'kv', k: `${seuilInclus ? '≥' : '>'} ${p.pctDepuis} %`, v: tr('codex.fiche.palierDeSurcharge', { label: p.label, mMod: avecSigne(p.mMod), drDeManoeuvre: avecSigne(p.drDeManoeuvre) }) })),
    { t: 'kv', k: tr('codex.fiche.limiteAbsolue'), v: `${pctPlafond} %` },
  ],
});

type QualiteAuCodex = Parameters<typeof qualityRefLabel>[0];
/** Rangées de référence des Qualités `qualites`, valeur d’Indice comprise. */
const rangeesDeQualites = (qualites: readonly QualiteAuCodex[] | undefined, cat: Catalogue): CodexRow[] =>
  (qualites ?? []).map((q) => idRefRow('qualities', q.id, undefined, qualityRefLabel(q, cat), cat));
/** AA 08 l.67-77 ; Lustria 38 l.13 */
const atoutsAuChoixSection = ({ qualities, qualitesAuChoix }: { qualities: readonly QualiteAuCodex[]; qualitesAuChoix?: readonly string[] }, cat: Catalogue) =>
  chips(tr('codex.fiche.atoutsAuChoix'), rangeesDeQualites(qualities.filter((q) => qualitesAuChoix?.includes(q.id)), cat));
/** Rangée du FOYER d'une règle (`{ id, type }`) : sa fiche Codex (`cibleCodex`). */
const foyerRow = (foyer: FoyerDeRegle, cat: Catalogue): CodexRow => {
  const { category, id } = cibleCodex(foyer);
  return idRefRow(category, id, undefined, undefined, cat);
};
/** Section « Règle » d'un porteur de foyer (`rule`). */
const regleChips = (foyer: FoyerDeRegle | undefined, cat: Catalogue) => chips(tr('codex.fiche.regle'), foyer ? [foyerRow(foyer, cat)] : []);
/** Rangées d'une `TraitList` par id, libellé joueur (`traitLisible`, l'individu nommé par `nomDIndividu`). */
const traitRefRows = (traits: readonly TraitPose[] | null | undefined, nomDIndividu: NomDIndividu | undefined, cat: Catalogue): CodexRow[] =>
  (traits ?? []).map((t) => idRefRow('traits', t.id, undefined, traitLisible(t, nomDIndividu, cat), cat));
/** Un `AdvancementRef` désigné sous `cat`, chaque référence lue par `refLueSous`. Q8 (#6163, 2026-12-07) */
const avancementLu = (category: 'skills' | 'talents', a: AdvancementRef, cat: Catalogue): AdvancementRef => {
  if ('of' in a) return { ...a, of: a.of.map((x) => avancementLu(category, x, cat)) } as AdvancementRef;
  return 'id' in a ? refLueSous(category, a, cat) : a;
};
/** Rangée d'un `AdvancementRef` lu par `avancementLu` : choix en liste, référence par id, tirage en pastille. */
const advancementRow = (category: 'skills' | 'talents', brut: AdvancementRef, cat: Catalogue): CodexRow => {
  const a = avancementLu(category, brut, cat);
  if ('of' in a) return { t: 'choice', category, advancement: a };
  if ('id' in a) return idRefRow(category, a.id, a.spec, advancementLabel(category, a, cat), cat);
  return { t: 'chip', label: advancementLabel(category, a, cat) };
};
/** Section de pastilles (skip si vide). */
const chips = (title: string, rows: CodexRow[]): CodexSection | null =>
  rows.length ? { title, layout: 'chips', rows } : null;

/** Les Métiers `specs`, chacun lié à sa fiche. LDB 23 l.76 */
const metierRows = (specs: readonly string[], cat: Catalogue): CodexRow[] => specs.map((spec) => idRefRow('skills', 'metier', spec, undefined, cat));

/** Les objets qu'admettent les `supports` d'une forme de rune : ses Groupes, à leur matière, ses objets et ses engins nommés.
 *  DPG 33 l.29-33 */
const rangeesDeSupports = (supports: NonNullable<EntreeDuDataset<'artefacts'>['runique']>['supports'] | undefined, cat: Catalogue): CodexRow[] => [
  ...(supports?.groupes ?? []).map((id) => idRefRow('weaponGroups', id, undefined, supports?.matiere && tr('codex.fiche.groupeEn', { groupe: weaponGroupLabel(id, cat), matiere: libelleDeValeur(matiereDArmureSchema, supports.matiere) }), cat)),
  ...(supports?.objets ?? []).map((id) => idRefRow('trappings', id, undefined, undefined, cat)),
  ...(supports?.engins ?? []).map((id) => idRefRow('siegeEngines', id, undefined, undefined, cat)),
];

/** Ce que marque la forme de rune `a` : ses supports, ses voisins à leur malus, les pièces où son bienfait s'étend.
 *  DPG 33 l.29-33, 34 l.119 */
const supportsDeLaForme = (a: EntreeDuDataset<'artefacts'> | undefined, cat: Catalogue): (CodexSection | null)[] => {
  if (!a?.runique) return [];
  const voisins = chips(tr('codex.fiche.supportsVoisins', { forme: a.label, malus: a.runique.malusDesVoisins ?? 0 }), rangeesDeSupports(a.runique.voisins, cat));
  return [
    chips(tr('codex.fiche.supportsDeRune', { forme: a.label }), rangeesDeSupports(a.runique.supports, cat)),
    voisins && { ...voisins, ...(a.maison === undefined ? {} : { maison: a.maison }) },
    chips(tr('codex.fiche.formeEtendue', { forme: a.label }), rangeesDeSupports({ objets: a.runique.etendueA }, cat)),
  ];
};

/** Le rôle d'outillage d'une Possession (`outillage`) et les Métiers qu'elle sert, tous sans liste. LDB 23 l.76 */
const outillageSection = (o: TrappingData['outillage'], cat: Catalogue): CodexSection | null => o ? chips(
  tr(o.role === 'outils' ? 'codex.fiche.outils' : 'codex.fiche.atelier'),
  o.metiers ? metierRows(o.metiers, cat) : [{ t: 'text', text: tr('codex.fiche.toutMetier') }],
) : null;
/** Ligne cross-réf d'une `TrappingRef` STRUCTURÉE (#904) : la FORME de la référence désigne SON
 *  foyer — `id`→Possessions, `{id, type}`→Créatures, Véhicules ou Engins de siège selon `type` — jamais une
 *  re-résolution par libellé. Une somme, une mention et un `{text}` ne désignent aucune entité ;
 *  `pick`/`wildcard` restent un texte composite (pas de `t:'choice'` multi-catégorie ici). */
const trappingRefRow = (ref: TrappingRef, cat: Catalogue): CodexRow => {
  const show = trappingRefLabel(ref, cat);
  if ('type' in ref)
    switch (ref.type) {
      case 'creature':
        return idRefRow('creatures', ref.id, undefined, show, cat);
      case 'vehicle':
        return { t: 'ref', category: 'vehicles', id: ref.id, label: entreeDe('vehicles', ref.id, cat)?.label ?? ref.id, show };
      case 'engin':
        return idRefRow('siegeEngines', ref.id, undefined, show, cat);
    }
  if ('id' in ref) return idRefRow('trappings', ref.id, undefined, show, cat);
  // PASTILLE NUE, jamais de la prose : une somme, une mention ou un `{text}` est un NOM (« Grand hôtel particulier avec
  // jardins » y ferait lier « Grand »), et `pick`/`wildcard` sont des libellés composites. Aucune
  // entité du Codex n'est désignée — donc pas de `t:'ref'` non plus, et aucun porteur : le libellé
  // rendu n'est même pas toujours le champ (`trappingRefLabel` le DÉCORE du compte `ref.count` —
  // « Pamphlétaire (3) »). Même boîte que ses voisines de section.
  return { t: 'chip', label: show };
};
/** Les lignes des dotations `items` : les possessions, puis les mentions de premier niveau sous un sous-titre par nature
 *  (`mentionsParNature`). */
const trappingRefRows = (items: TrappingRef[] | null | undefined, cat: Catalogue): CodexRow[] => [
  ...(items ?? []).filter((r) => !estMention(r)).map((ref) => trappingRefRow(ref, cat)),
  ...mentionsParNature((items ?? []).filter(estMention)).flatMap(({ titre, mentions }) => [{ t: 'sub', label: titre } as CodexRow, ...mentions.map((ref) => trappingRefRow(ref, cat))]),
];
/** Les possessions requises d'un Niveau, un « 1 parmi » par choix. DPG 20 l.25 */
const possessionsRequisesDe = ({ possessionsRequises = [] }: Pick<NiveauDeCarriere, 'possessionsRequises'>): TrappingRef[] =>
  possessionsRequises.map(([id, ...autres]): TrappingRef => (autres.length ? { pick: 1, of: [id, ...autres].map((x) => ({ id: x })) } : { id }));
/** Section de pastilles de Possessions (skip si vide) — équivalent `chips` pour les `TrappingRef[]` STRUCTURÉES. */
const trappingChips = (title: string, items: TrappingRef[] | null | undefined, cat: Catalogue): CodexSection | null =>
  items && items.length ? { title, layout: 'chips', rows: trappingRefRows(items, cat) } : null;

/** Compose des sections en écartant les vides/null. */
const sections = (...xs: (CodexSection | null | undefined | false)[]): CodexSection[] =>
  xs.filter((s): s is CodexSection => !!s && s.rows.length > 0);

type GabaritDeCreature = EntreeDuDataset<'creatureTemplates'>;
/** Les Compétences d'un gabarit, sous leur bonus. CRB 113 l.19 */
const competencesDeGabaritRows = (groupes: GabaritDeCreature['skills'], cat: Catalogue): CodexRow[] =>
  (groupes ?? []).flatMap(({ plus, emplacements }) => [{ t: 'sub', label: avecSigne(plus) } as CodexRow, ...emplacements.map((e) => advancementRow('skills', e, cat))]);
/** Une option d'un gabarit : ce qu'elle donne, puis l'option qu'elle requiert et les créatures qui la prennent. TT 03 l.425, l.443 */
const optionDeGabaritRow = (o: NonNullable<GabaritDeCreature['options']>[number], options: NonNullable<GabaritDeCreature['options']>, cat: Catalogue): CodexRow => {
  const requise = options.find((x) => x.id === o.requiert);
  const conditions = [
    ...(requise ? [tr('codex.fiche.optionAvec', { option: libelleDeLOption(requise, cat) })] : []),
    ...(o.pour ?? []).map((id) => refLabelAuCatalogue('creatures', { id }, undefined, cat)),
  ];
  return { t: 'kv', k: libelleDeLOption(o, cat), v: conditions.join(', ') || '—' };
};
/** Ce qu'un gabarit de créature change au profil qui le prend. CRB 113 ; TT 03 l.365-487 ; TT 10 l.95-227 */
const gabaritDeCreatureAuCodex = (g: GabaritDeCreature, cat: Catalogue): Pick<CodexItem, 'group' | 'meta' | 'sections'> => {
  const valeurs = CHAR_KEYS.flatMap((k): [CharKey, string][] => {
    const [bonusDuGabarit, fixee] = [g.characteristics[k], g.caracteristiquesFixees?.[k]];
    if (fixee !== undefined) return [[k, tr('codex.fiche.valeurFixee', { n: fixee })]];
    if (g.moitie?.characteristics?.includes(k)) return [[k, tr('codex.fiche.valeurDeMoitie')]];
    return bonusDuGabarit === undefined ? [] : [[k, avecSigne(bonusDuGabarit)]];
  });
  const creatures = (ids: readonly string[] | undefined) => (ids ?? []).map((id) => idRefRow('creatures', id, undefined, undefined, cat));
  const memeGroupe = g.exclusif === undefined ? [] : collectionDuCatalogue('creatureTemplates', cat).filter((x) => x.exclusif === g.exclusif && x.id !== g.id);
  return {
    group: g.source && entreeDe('books', g.source.book, cat)?.label,
    meta: facts(
      fact(tr('codex.fiche.mouvement'), g.movement === undefined ? undefined : avecSigne(g.movement)),
      fact(tr('codex.fiche.gabaritRequis'), g.requiert && refLabelAuCatalogue('creatureTemplates', { id: g.requiert }, undefined, cat)),
    ),
    sections: sections(
      { title: tr('codex.fiche.caracteristiquesDuGabarit'), layout: 'grid', rows: valeurs.map(([k, v]) => ({ t: 'kv', k: charAbr(k, cat), v, kref: { category: 'characteristics', id: k, label: CHAR_LABELS[k] } })) },
      chips(tr('codex.fiche.competences'), competencesDeGabaritRows(g.skills, cat)),
      chips(tr('codex.fiche.talents'), (g.talents ?? []).map((a) => ('of' in a ? advancementRow('talents', a, cat) : idRefRow('talents', a.id, a.spec, talentRefLabel(a, cat), cat)))),
      chips(tr('codex.fiche.traitsAjoutes'), traitRefRows(g.ajouteTraits, undefined, cat)),
      chips(tr('codex.fiche.traitsRetires'), (g.retireTraits ?? []).map((id) => idRefRow('traits', id, undefined, undefined, cat))),
      chips(tr('codex.fiche.indicesDeMoitie'), (g.moitie?.traits ?? []).map((id) => idRefRow('traits', id, undefined, undefined, cat))),
      g.spells ? {
        title: tr('codex.fiche.sorts'), layout: 'list',
        rows: [
          { t: 'kv', k: tr('codex.fiche.sortsMineurs'), v: String(g.spells.mineure) },
          { t: 'kv', k: tr('codex.fiche.sortsDuDomaine'), v: String(g.spells.domain) },
          ...(g.spells.parDomaine ?? []).map(({ domain: domaine, count: nombre }): CodexRow => ({ t: 'kv', k: refLabelAuCatalogue('domains', domaine, undefined, cat), v: String(nombre) })),
        ],
      } : null,
      chips(tr('codex.fiche.sortsConnus'), (g.sortsConnus ?? []).map((id) => idRefRow('spells', id, undefined, undefined, cat))),
      trappingChips(tr('codex.fiche.possessions'), g.dotations, cat),
      { title: tr('codex.fiche.optionsDuGabarit'), layout: 'list', rows: (g.options ?? []).map((o, _i, toutes) => optionDeGabaritRow(o, toutes, cat)) },
      chips(tr('codex.fiche.creaturesAdmises'), creatures(g.seulement)),
      chips(tr('codex.fiche.creaturesExclues'), creatures(g.exclut)),
      g.admet ? {
        title: tr('codex.fiche.creaturesAdmises'), layout: 'list',
        rows: [
          { t: 'kv', k: tr('codex.fiche.traits'), v: g.admet.traits.map((id) => refLabelAuCatalogue('traits', { id }, undefined, cat)).join(', ') },
          { t: 'kv', k: tr('codex.fiche.tailleMaximale'), v: SIZE_LABEL[g.admet.tailleMax] },
        ],
      } : null,
      chips(tr('codex.fiche.gabaritsExclusifs'), memeGroupe.map((x) => idRefRow('creatureTemplates', x.id, undefined, undefined, cat))),
    ),
  };
};

/** Rubriques d'ANATOMIE D'UN RITUEL (`VDM 02 l.377-393`) portées par `ritual` : rendues
 *  dans l'ORDRE imprimé, en lignes `text` (Markdown verbatim passé à `<Prose>`). `NI`, `PX
 *  d'apprentissage` et `Description` n'y figurent pas : ils vivent dans les faits d'en-tête et la
 *  prose de la fiche. */
const ritualSection = (r: EntreeDuDataset<'spells'>['ritual']): CodexSection | null =>
  r
    ? {
        title: tr('codex.fiche.rituel'),
        layout: 'list',
        // Un sous-en-tête SYNTHÉTISÉ (nu) par rubrique, puis le CHAMP seul — le texte rendu est
        // alors le verbatim du champ, adressable (`ritual.<champ>`). Un `**Composants :** …` inline
        // mêlait libellé fabriqué et verbatim : pas un champ, donc pas un porteur.
        rows: ([
          ['type', 'codex.fiche.type'], ['components', 'codex.fiche.composants'], ['conditions', 'codex.fiche.conditions'],
          ['sacrifices', 'codex.fiche.sacrifices'], ['consequences', 'codex.fiche.consequences'],
        ] as const).flatMap(([champ, libelle]): CodexRow[] => {
          const text = r[champ];
          return text === undefined ? [] : [{ t: 'sub', label: tr(libelle) }, { t: 'text', text, porteur: { chemin: `ritual.${champ}` } }];
        }),
      }
    : null;

/** Fait de Rituel imprimé avec sa PARENTHÈSE de difficulté réduite (`VDM 02 l.398` : « **NI :** 50
 *  (25) », `l.400` : « **PX d'apprentissage :** 200 (100) ») — la rubrique **Type** du Rituel dit
 *  à qui elle s'ouvre, `ritualReduction` (`src/engine/grimoire.ts`) l'applique au lanceur. */
const withReduced = (value: unknown, reduced: number | undefined): unknown =>
  value == null || reduced == null ? value : `${value} (${reduced})`;

/** Sections INVERSES d'une entité (« Créatures ayant ce trait », « Carrières par rang », « Talents le
 *  conférant »…) dérivées de la brique relationnelle id-based (`relations.ts`). Chaque groupe = une
 *  section de chips cross-réf cliquables ; le détail (rang/facultatif/Bénédiction) = badge non cliquable.
 *  Vide si l'entité n'est référencée nulle part. À SPREAD dans `sections(...)`. */
const reverseSections = (category: string, id: string | readonly string[] | undefined, bibliotheque: BibliothequeDuCodex, cat: Catalogue): CodexSection[] =>
  id == null ? [] : reverseGroups(category, id, bibliotheque, cat).map((g) => ({
    title: g.title,
    ...(g.note === undefined ? {} : { note: g.note }),
    inverse: g.category,
    layout: 'chips' as const,
    rows: g.referrers.map((r) => ({ t: 'ref', category: r.category, id: r.id, label: r.label, show: r.label, badge: r.detail } as CodexRow)),
  }));

/** Fourchette de Statut social d'une carrière (LDB 05) : `status` du 1er échelon → celui du dernier
 *  (« Bronze 1 → Or 1 »). Un seul échelon ⇒ statut simple ; aucune donnée ⇒ null (fait omis). */
const careerStatusRange = (levels: readonly NiveauDeCarriere[]): string | null => {
  if (!levels.length) return null;
  const first = levels[0].statut;
  const last = levels[levels.length - 1].statut;
  return memeStatut(first, last) ? libelleDuStatut(first) : `${libelleDuStatut(first)} → ${libelleDuStatut(last)}`;
};

/**
 * Libellé FR d'une VALEUR d'un champ ÉNUMÉRÉ, lu SUR SON NŒUD (`enumNomme`, #1694) : les noms des
 * valeurs vivent à la déclaration du champ — le Codex les LIT, il n'en tient plus la table.
 */
const valeurFR = (fichier: string, champ: string, valeur: string): string =>
  libelleDeValeur(noeudDuChamp(fichier, champ), valeur);

/** Ce qu'une manœuvre déclarée fait à l'attaque : ce qui l'ouvre, ce qu'elle ôte à la défense et ses paliers de DR. AA 12 l.7-30 */
function sectionDuCoupDeclare(coup: EntreeDuDataset<'maneuvers'>['surLAttaque'], title: string, cat: Catalogue) {
  if (!coup) return null;
  const nom = (cle: string, noeud: unknown = surLAttaqueSchema) => libelleDuChamp(cle, { noeud, niveau: 'profondeur' }, cat);
  const gains = (p: NonNullable<typeof coup.paliers>[number]): string => [
    p.localisationAuChoix && nom('localisationAuChoix', palierDuCoupSchema), p.coupCritique && nom('coupCritique', palierDuCoupSchema),
    p.atout && qualityRefLabel(p.atout, cat),
    p.atoutSiDejaPorte && tr('codex.fiche.siDejaPorte', { gain: qualityRefLabel(p.atoutSiDejaPorte, cat) }),
    p.degatsSiDejaPorte !== undefined && tr('codex.fiche.siDejaPorte', { gain: tr('codex.fiche.degatsEnPlus', { n: avecSigne(p.degatsSiDejaPorte) }) }),
  ].filter(Boolean).join(', ');
  return { title, layout: 'list' as const, rows: [
    { t: 'kv' as const, k: nom('apres'), v: libelleDeValeur(surLAttaqueSchema.shape.apres, coup.apres) },
    ...(coup.acquisAdversesSuspendus ? [{ t: 'kv' as const, k: nom('acquisAdversesSuspendus'), v: tr('codex.fiche.niTalentNiAugmentation') }] : []),
    ...(coup.paliers ?? []).map((p) => ({ t: 'kv' as const, k: tr('codex.fiche.drAtteint', { dr: avecSigne(p.dr) }), v: gains(p) })),
  ] };
}

/** Le Test d'Exposition d'une température (`weather.json › temperatures[]`), lu par sa fiche et par la météo marine ;
 *  `null` sans Test. MDG 13 l.203-225 ; EDOC 08 l.90 ; Lustria 83 l.40 */
const testDeTemperature = (t: EntreeDuDataset<'weatherTemperatures'>, cat: Catalogue): string | null =>
  t.difficulty && t.exposure
    ? tr(t.aLOuverture ? 'codex.fiche.testALOuverture' : 'codex.fiche.testToutesLesH', { testEveryHours: String(t.testEveryHours), v: libelleDeDifficulte(t.difficulty, coeurDeLaPartie(cat)), exposure: libelleDeValeur(temperatureSchema.shape.exposure, t.exposure) })
    : null;

/** L'équipement qui protège d'une température (`equipement`) : ses capacités d'objet, l'abri, la dispense quand rien ne
 *  manque, les crans par pièce manquante ; `null` sans équipement. EDOC 08 l.90 */
const equipementDeTemperature = (t: EntreeDuDataset<'weatherTemperatures'>): string | null => {
  const e = t.equipement;
  if (!e) return null;
  const pieces = [
    ...e.capabilities.map((c) => libelleDeValeur(capaciteDObjetSchema, c)),
    ...(e.abri ? [metaDesChamps(temperatureSchema.shape.equipement.unwrap(), { exigees: true }).abri.label] : []),
  ];
  const regles = [
    ...(e.dispenseSiComplet ? [tr('codex.fiche.dispenseSiComplet')] : []),
    ...(e.cransParPieceManquante ? [tr('codex.fiche.cransParPieceManquante', { steps: e.cransParPieceManquante, s: pluriel(e.cransParPieceManquante) })] : []),
  ];
  return tr('codex.fiche.piecesEtRegles', { pieces: pieces.join(', '), regles: regles.join(' ; ') });
};

/** Les DR du Test étendu de l'Activité `a`, `null` sans Test étendu. EDOC 08 l.161 ; LDB 23 l.76-95 ; LSS 42 l.17, l.50 */
function valeurDuTestEtendu(a: EntreeDuDataset<'activities'>, cat: Catalogue): string | null {
  if (a.extended) return a.extended.drPerStage === undefined ? tr('codex.fiche.reussiteParEtape') : tr('codex.fiche.drEtape', { drPerStage: a.extended.drPerStage });
  if (fabriqueDuCatalogue(a)) return tr('codex.fiche.drDuCatalogue');
  const o = ouvrageFixeDe(a);
  if (!o) return null;
  if (o.dr === undefined) return tr('codex.fiche.unSeulTest');
  const dr = tr(o.options?.some((g) => g.valeurs.some((v) => v.dr !== undefined || v.moitie)) ? 'codex.fiche.drDeLOuvrageAuxOptions' : 'codex.fiche.drDeLOuvrage', { dr: o.dr });
  return o.prealable ? tr('codex.fiche.testPrealable', { difficulte: libelleDeDifficulte(o.prealable, coeurDeLaPartie(cat)), suite: dr }) : dr;
}

/** Les options du groupe `g` de l'ouvrage `o`, à ce que chacune demande. LSS 42 l.17-41, l.50-73 ; VDM 03 l.685-707 */
function valeurDuGroupeDOptions(o: OuvrageFixe, g: GroupeDOptions, cat: Catalogue): string {
  const options = g.valeurs.map((v) => [nomDeLOption(o, v, cat), texteDeLOption(v, cat)].filter(Boolean).join(' ')).join(' · ');
  return g.auPlus === undefined ? options : tr('codex.fiche.optionsAuPlus', { options, max: g.auPlus });
}

/** Section « Issues par Degrés de Réussite » d'une Activité (bandes `OutcomeBand[]`) : une sous-tête par
 *  bande (issue + fourchette de DR + gate de bataille) puis note verbatim, résolveur, rendu, effets et
 *  issues de bataille. Vide si l'Activité n'a pas de table d'issues. */
function outcomeBandsSection(bands: OutcomeBand[] | undefined, cat: Catalogue): CodexSection | null {
  if (!bands?.length) return null;
  const rows: CodexRow[] = [];
  for (const [i, b] of bands.entries()) {
    const head = [
      b.on ? libelleDeValeur(outcomeOnSchema, b.on) : tr('codex.fiche.touteIssue'),
      b.drMin != null || b.drMax != null ? `DR ${fourchette(b.drMin ?? null, b.drMax ?? null)}` : null,
      b.when ? libelleDeValeur(battleCondSchema, b.when) : null,
    ].filter(Boolean).join(' · ');
    rows.push({ t: 'sub', label: head });
    if (b.note) rows.push({ t: 'text', text: b.note, porteur: { chemin: `issues[${i}].note` } });
    if (b.payoutPct != null) rows.push({ t: 'kv', k: tr('codex.fiche.rendu'), v: `${b.payoutPct} %` });
    // Les ops de la bande se RENDENT (primitive `opRows` — chips codex-liées, phrase humanisée, et un
    // `rollTable` expansé en ses rangées), jamais un compte. Même projection que « Tables d'effets ».
    if (b.ops?.length) rows.push(...opRows(b.ops, undefined, cat));
    rows.push(...spellFlowSection(b.consequence, ETATS_DU_CODEX, tr('codex.fiche.issuesParDegresDeReussite'), cat)?.rows ?? []);
    for (const o of b.battle ?? [])
      rows.push({ t: 'kv', k: tr('codex.fiche.bataille'), v: `${libelleDeValeur(battleOutcomeTargetSchema, o.target)} ${libelleDeValeur(battleOutcomeScaleSchema, o.echelle)} ${avecSigne(o.amount)}${o.side ? ` (${libelleDeValeur(equipeSchema, o.side)})` : ''}` });
    if (b.chains?.length) rows.push({ t: 'kv', k: tr('codex.fiche.enchaine'), v: b.chains.join(', ') });
    if (b.stageOutcome) rows.push({ t: 'kv', k: tr('codex.fiche.issueDEtape'), v: libelleDeValeur(stageOutcomeSchema, b.stageOutcome) });
  }
  return { title: tr('codex.fiche.issuesParDegresDeReussite'), layout: 'list', rows };
}

// SOURCE UNIQUE du contenu structuré d'une fiche de race — onglets Profil / Carrières / Détails.
// Consommée par le Codex (`registry.especes`) ET l'étape Race du créateur (`SpeciesRaceScreen`) : ses
// sections Compétences/Talents, et ses Caractéristiques par `caracteristiqueDEspece` — Carrières/Détails
// restent au Codex —, pour qu'elles ne puissent pas diverger. Données tirées des MÊMES tables que le
// créateur (`careersForSpecies`, le document de la race). Les faits-clés (M/Destin/Résilience)
// restent en en-tête (méta), pas ici ; le tirage aléatoire (création) est ajouté PAR le créateur.

/** Base d'espèce d'une Caractéristique (`null` : inexistante) et son écart à la colonne Humain, signé (`undefined` sans
 *  écart, ou pour la variation propre d'une espèce hors de la création). Lue par `raceCharSection` et l'étape Race du créateur. LDB 05 l.351-369 ; LDB 77 l.109 */
export function caracteristiqueDEspece(s: Pick<EntreeDuDataset<'species'>, 'baseChar'>, k: CharKey): { base: number | null; ecart: string | undefined } {
  const base = baseDEspece(s, k);
  const diff = base === null || typeof s.baseChar[k] === 'object' ? 0 : base - BASE_HUMAINE;
  return { base, ecart: diff !== 0 ? avecSigne(diff) : undefined };
}

/** Section « Caractéristiques de base » d'une race — chaque carac affiche son écart racial (±). */
export function raceCharSection(s: Pick<EntreeDuDataset<'species'>, 'baseChar'>, cat: Catalogue = catalogueDuProcessus()): CodexSection {
  const rows: CodexRow[] = CHAR_KEYS.map((k) => {
    const { base, ecart } = caracteristiqueDEspece(s, k);
    const variation = s.baseChar[k];
    return {
      t: 'kv',
      k: charAbr(k, cat),
      v: base === null ? '–' : typeof variation === 'object' && variation ? `${formatDice({ n: variation.des, sides: 10 })} ${avecSigne(variation.fixe)}` : ecart ? `${base} (${ecart})` : String(base),
      kref: { category: 'characteristics', id: k, label: CHAR_LABELS[k] },
    };
  });
  return { title: tr('codex.fiche.caracteristiquesDeBase'), layout: 'grid', rows };
}

/** Section « Compétences de race » — chips cliquables, « A ou B » éclaté en choix. */
export function raceSkillSection(s: Pick<EntreeDuDataset<'species'>, 'skills'>, cat: Catalogue): CodexSection | null {
  const rows = s.skills.map((a) => advancementRow('skills', a, cat));
  return rows.length ? { title: tr('codex.fiche.competencesDeRace'), layout: 'chips', rows } : null;
}

/** Section « Talents de race » — chips cliquables, « A ou B » éclaté en choix. Note d'atelier finale
 *  (#393 P2, verdict juge vision P1 item 8) : les choix/tirages (« au d100 ») ne se tranchent pas ici,
 *  mais à l'étape 5 (Compétences & Talents) du créateur. */
export function raceTalentSection(s: Pick<EntreeDuDataset<'species'>, 'talents'>, cat: Catalogue = catalogueDuProcessus()): CodexSection | null {
  const rows = s.talents.map((a) => advancementRow('talents', a, cat));
  if (!rows.length) return null;
  return { title: tr('codex.fiche.talentsDeRace'), layout: 'chips', rows: [...rows, { t: 'nb', text: tr('codex.fiche.seTranchentALEtape5') }] };
}

/** Section « Carrières accessibles » d'une race — groupées par classe, cliquables (→ fiche carrière). */
export function raceCareerSection(s: EntreeDuDataset<'species'>, cat: Catalogue): CodexSection | null {
  const accessible = careersForSpecies(s, false, cat);
  const rows: CodexRow[] = [];
  for (const cl of collectionDuCatalogue('classes', cat)) {
    const list = accessible.filter((c) => c.class.id === cl.id);
    if (list.length) rows.push({ t: 'sub', label: cl.label }, ...list.map((c) => idRefRow('careers', c.id, undefined, undefined, cat)));
  }
  return rows.length ? { title: tr('codex.fiche.carrieresAccessibles'), layout: 'chips', rows } : null;
}

/** Section « Détails » d'une race — âge, taille, yeux & cheveux (document de la race), noms. */
export function raceDetailSection(s: EntreeDuDataset<'species'>, cat: Catalogue): CodexSection {
  const race = documentDeRace(s.refChar, cat);
  const ref = race.id;
  const details = cat[fichierDetails];
  const couleurs = (tableau: TableauDeCouleur) => [...new Set(race[tableau].entries.map((r) => r.label))];
  const rows: CodexRow[] = [];
  /** La rangée du texte d'aide `cle` de la race : sa surcharge, sinon le texte de toutes les races ; aucune sans texte. */
  const aide = (cle: 'age' | 'taille' | 'nom'): CodexRow[] => {
    const surcharge = details?.texts[cle].bySpecies[ref];
    const text = surcharge ?? details?.texts[cle].all;
    const chemin = surcharge ? `texts.${cle}.bySpecies.${ref}` : `texts.${cle}.all`;
    return text ? [{ t: 'text', text, porteur: { type: 'details', id: 'details', chemin } }] : [];
  };
  rows.push({ t: 'sub', label: tr('codex.fiche.age') }, { t: 'text', text: tr('codex.fiche.ans', { v: formatDice(race.age.dice) }) }, ...aide('age'));
  rows.push({ t: 'sub', label: tr('codex.fiche.taille') }, { t: 'text', text: `${formatDice(race.taille.dice)} cm` }, ...aide('taille'));
  for (const [tableau, titre] of [['yeux', tr('codex.fiche.yeux')], ['cheveux', tr('codex.fiche.cheveux')]] as const) {
    if (couleurs(tableau).length) rows.push({ t: 'sub', label: titre }, { t: 'text', text: couleurs(tableau).join(', ') });
  }
  const nom = aide('nom');
  if (nom.length) rows.push({ t: 'sub', label: tr('codex.fiche.noms') }, ...nom);
  return { title: tr('codex.fiche.ageTailleApparence'), layout: 'list', rows };
}

export function raceFicheTabs(s: EntreeDuDataset<'species'>, cat: Catalogue): CodexTab[] {
  const career = raceCareerSection(s, cat);
  return [
    { title: tr('codex.fiche.profil'), sections: sections(raceCharSection(s, cat), raceSkillSection(s, cat), raceTalentSection(s, cat)) },
    ...(career ? [{ title: tr('codex.fiche.carrieres'), sections: [career] }] : []),
    ...(s.horsDeLaCreation ? [] : [{ title: tr('codex.fiche.details'), sections: [raceDetailSection(s, cat)] }]),
  ];
}

/** LDB 76 l.22-45 ; LDB 85 l.391-401 ; CRB 115 l.262-272 */
export function creatureStatblock(c: EntreeDuDataset<'creatures'>, cat: Catalogue = catalogueDuProcessus()): NonNullable<CodexItem['statblock']> {
  const cell = (label: string, v: number | null | undefined, kref?: CodexFact['kref']): CodexFact => ({ label, value: v != null ? String(v) : '–', kref });
  const size = tailleDuProfil(c, cat);
  const wounds = typeof c.char.B === 'number'
    ? c.char.B
    : woundsForSize((k) => bonus(c.char[k] ?? 0), size, cat);
  return {
    profile: [
      cell('M', c.char.M, { category: 'characteristics', id: 'mouvement', label: tr('codex.fiche.mouvement') }),
      ...CHAR_KEYS.map((k) => cell(charAbr(k, cat), c.char[k], { category: 'characteristics', id: k, label: CHAR_LABELS[k] })),
      { label: 'B', value: String(wounds), kref: { category: 'characteristics', id: 'blessure', label: tr('codex.fiche.blessure') } },
    ],
    traits: traitRefRows(c.traits, undefined, cat),
  };
}

/** Fiche d'un Trait, projetée par DEUX catégories (`traits` et le filtre `psychologie`). */
const traitItem = (t: EntreeDuDataset<'traits'>, bibliotheque: BibliothequeDuCodex, cat: Catalogue): CodexItem => {
  const cap = t.capabilities;
  const chasse = t.disciplineDeChasse;
  return depuisEnveloppe(t, {
    sub: traitArgSkeleton(t),
    meta: facts(
      cap?.psychType ? fact(tr('codex.fiche.psychologie'), refLabelAuCatalogue('psychologies', { id: cap.psychType }, undefined, cat)) : null,
      cap?.psychIndice != null ? fact(tr('codex.fiche.indice'), cap.psychIndice) : null,
      chasse ? fact(tr('codex.fiche.difficulte'), libelleDeDifficulte(chasse.difficulty, coeurDeLaPartie(cat))) : null,
      // DSLF 126 l.61 ; DSLF 127 l.43
      chasse ? fact(tr('codex.fiche.aideALaChasse'), tr('codex.fiche.aideALaChasse.texte')) : null,
    ),
    sections: sections(
      chips(tr('codex.fiche.competence'), (chasse?.specialisations ?? []).map((spec) => idRefRow('skills', 'dressage', spec, undefined, cat))),
      chips(tr('codex.fiche.manoeuvresConferees'), (t.grantsManeuvers ?? []).map((r) => idRefRow('maneuvers', r.id, undefined, undefined, cat))),
      chips(tr('codex.fiche.especes'), (t.species ?? []).map((id) => idRefRow('especes', id, undefined, undefined, cat))),
      chips(tr('codex.fiche.traitConfere'), t.confereTrait ? [idRefRow('traits', t.confereTrait.id, undefined, undefined, cat)] : []),
      passiveSection(t.passive, undefined, cat), passiveSection(t.aura && [{ op: 'aura', ...t.aura }], tr('codex.fiche.aura'), cat), effectsSection(t.effects, ETATS_DU_CODEX, undefined, cat),
      ...reverseSections('traits', t.id, bibliotheque, cat), // Créatures ayant ce trait · Mutations le conférant
    ),
  }, cat);
};

/** Libellé de la facette hiérarchique (`group`) par catégorie. */
const GROUP_FACET_LABEL: Partial<Record<CleCodex, MsgKey>> = {
  especes: 'codex.fiche.famille', careers: 'codex.fiche.classe', mutations: 'codex.fiche.type', psychologie: 'codex.fiche.type',
  creatures: 'codex.fiche.dossier', locations: 'codex.fiche.lieuParent', books: 'codex.fiche.dossier', careerLevels: 'codex.fiche.carriere',
  arcanePhenomena: 'codex.fiche.rubrique',
};

/** Facettes d'une catégorie, DÉRIVÉES de ses items projetés : une facette n'existe que si des items
 *  PORTENT le champ (livre source partout ; hiérarchie `group` là où la catégorie en a une). */
function deriveFacets(key: CleCodex, items: CodexItem[]): CodexFacet[] | undefined {
  const facets: CodexFacet[] = [];
  if (items.some((i) => i.source?.book)) facets.push({ key: 'book', nom: 'codex.fiche.livre', valueOf: (i) => i.source?.book });
  if (items.some((i) => i.group)) facets.push({ key: 'group', nom: GROUP_FACET_LABEL[key] ?? 'codex.fiche.groupe', valueOf: (i) => i.group });
  return facets.length ? facets : undefined;
}

/** Spec d'une catégorie : projection `build` (exécutée paresseusement, re-exécutable) ; son identité
 *  est sa clé dans `CODEX_SPECS`. */
interface CodexCategorySpec {
  /** Clé de catalogue du libellé, résolue à la lecture (`makeCategory`). */
  label: MsgKey;
  /** Clé de catalogue de ce qu'est une de ses entrées, quand son libellé en dit le pluriel. */
  genre?: MsgKey;
  group: CodexGroup;
  /** Sous-groupe FR : les catégories d'un même `cluster` se replient sous UN dépliable dans la barre
   *  de catégories (anti-avalanche des groupes touffus Effets/Tables). Absent = pastille à plat. Clé de catalogue. */
  cluster?: MsgKey;
  /** Réf de source de la table (« LDB 18 ») — hors du libellé, cf. `CodexCategory.sourceRef`. */
  sourceRef?: string;
  /** `livre` : la liste du Compendium garde l'ordre imprimé de ses entrées, celui d'une table au dé ou d'une échelle
   *  (critiques, paliers, mois) ; absent, elle les range dans l'ordre alphabétique de leur libellé, celui de son rail de
   *  lettres (`entreesListees`). */
  ordre?: 'livre';
  build: (bibliotheque: BibliothequeDuCodex, cat: Catalogue) => CodexItem[];
}

interface ProjectionDeCategorie {
  items: CodexItem[];
  facets: CodexFacet[] | undefined;
  index?: Map<string, CodexItem>;
}

const projectionsDuCouple = memoDuCodex(() => new Map<CleCodex, ProjectionDeCategorie>());

/** Les facettes et le lookup relisent les mêmes fiches, par couple et catégorie. */
function projectionDeCategorie(key: CleCodex, bibliotheque: BibliothequeDuCodex, cat: Catalogue): ProjectionDeCategorie {
  const projections = projectionsDuCouple(bibliotheque, cat);
  let projection = projections.get(key);
  if (!projection) {
    const items = specsDuCodex[key].build(bibliotheque, cat);
    projection = { items, facets: deriveFacets(key, items) };
    projections.set(key, projection);
  }
  return projection;
}

function makeCategory(key: CleCodex, spec: CodexCategorySpec, lirePaire: () => PaireDuCodex): CodexCategory {
  const projection = () => projectionDeCategorie(key, ...lirePaire());
  return {
    key,
    get label() { return tr(spec.label); },
    get genre() { return tr(spec.genre ?? spec.label); },
    group: spec.group,
    get cluster() { return spec.cluster && tr(spec.cluster); },
    sourceRef: spec.sourceRef,
    ...(spec.ordre ? { ordre: spec.ordre } : {}),
    get items() { return projection().items; },
    get facets() { return projection().facets; },
  };
}

function noeudsDeTest(flow: Flow | undefined): FlowTestNode[] {
  const tests: FlowTestNode[] = [];
  if (flow) walkFlow(flow, (noeud) => {
    if (noeud.kind === 'test') tests.push(noeud);
  });
  return tests;
}

/** Les conséquences immédiates d'une branche, avec ses conditions et ses Tests suivants. */
function lignesDeConsequences(flow: Flow, afficherSuite: boolean, cat: Catalogue): CodexRow[] {
  const rows: CodexRow[] = [];
  walkFlow(flow, (noeud) => {
    switch (noeud.kind) {
      case 'sequence': return;
      case 'effet':
        rows.push(...opRows(noeud.effet.ops, undefined, cat));
        return;
      case 'si': {
        const alors = lignesDeConsequences(noeud.alors, afficherSuite, cat);
        const sinon = noeud.sinon ? lignesDeConsequences(noeud.sinon, afficherSuite, cat) : [];
        if (alors.length) rows.push({ t: 'sub', label: tr('codex.describe.si', { v: humanizeCondition(noeud.condition, ETATS_DU_CODEX, false, cat) }) }, ...alors);
        if (sinon.length) rows.push({ t: 'sub', label: tr('codex.describe.sinon') }, ...sinon);
        return 'ignorer';
      }
      case 'test':
        if (afficherSuite) rows.push({ t: 'text', text: tr('codex.fiche.suiteDuJet', { v: libelleDeJet(noeud, cat) }) });
        return 'ignorer';
      case 'choix':
      case 'repartition':
        return 'ignorer';
      case 'pourChaque':
      case 'quantite':
      case 'repeter':
        return;
    }
  });
  return rows;
}

function consequencesDeCritique(flow: Flow | undefined, title: string, afficherSuite: boolean, cat: Catalogue): CodexSection | null {
  const rows = flow ? lignesDeConsequences(flow, afficherSuite, cat) : [];
  return rows.length ? { title, layout: 'list', rows } : null;
}

/** Un Test en clair : ce qu'il teste, puis sa Difficulté. */
const epreuveDite = (sujet: SujetDuJet, difficulty: Difficulty, cat: Catalogue): string =>
  [testSkillLabelAuCatalogue(sujet, cat), libelleDeDifficulte(difficulty, coeurDeLaPartie(cat))].join(' ');

function libelleDeJet({ test }: FlowTestNode, cat: Catalogue): string {
  const sujet = testSkillLabelAuCatalogue(test, cat) ?? tr('codex.fiche.jet');
  // lecture déclarée : la fiche décrit le Test tel que la donnée l'authore
  const jet = `${sujet} ${libelleDeDifficulte(test.difficulty ?? DIFFICULTE_PAR_DEFAUT, coeurDeLaPartie(cat))}`;
  return test.label ? tr('codex.fiche.jetAvecRole', { role: test.label, jet }) : jet;
}

/** LDB 18 l.53 ; AA 07 l.32, l.40, l.79. */
function critEntryItem(e: EntreeDuDataset<'criticalsTete'>, de: DeDeTable, jeu: JeuDeCritique, cat: Catalogue): CodexItem {
  const jet = e.test;
  const amputation = e.amputation?.flow;
  const jetsAmp = noeudsDeTest(amputation);
  return depuisEnveloppe(e, {
    sub: bandeAuDe(de, e.min, e.max),
    meta: facts(
      e.lethal ? fact(tr('codex.fiche.letal'), tr('codex.fiche.oui')) : null,
      jeu !== 'crb' && !e.lethal && !(e.ops ?? []).some((o) => o.op === 'wounds') ? fact(tr('codex.fiche.type'), tr('codex.fiche.trivialeT')) : null,
      jet ? fact(tr('codex.fiche.jet'), libelleDeJet(jet, cat)) : null,
      jetsAmp.length ? fact(jetsAmp.length > 1 ? tr('codex.fiche.jetsDAmputation') : tr('codex.fiche.jetDAmputation'), jetsAmp.map((noeud) => libelleDeJet(noeud, cat)).join(' puis ')) : null,
      e.amputation?.timing === 'postEncounter' ? fact(tr('codex.fiche.quand'), tr('codex.fiche.uneFoisLaRencontreTerminee')) : null,
    ),
    sections: sections(
      passiveSection(e.ops, tr('codex.fiche.effetImmediat'), cat),
      consequencesDeCritique(jet?.echec, tr('codex.fiche.siLeJetEchoue'), false, cat),
      consequencesDeCritique(jet?.reussite, tr('codex.fiche.siLeJetReussit'), false, cat),
      consequencesDeCritique(amputation, tr('codex.fiche.amputationQuoiQueDonneLeJet'), false, cat),
      ...jetsAmp.flatMap((noeud) => {
        const v = libelleDeJet(noeud, cat);
        return [
          consequencesDeCritique(noeud.echec, tr('codex.fiche.siLeJetEchoue2', { v }), true, cat),
          consequencesDeCritique(noeud.reussite, tr('codex.fiche.siLeJetReussit2', { v }), true, cat),
        ];
      }),
      e.traumas?.length
        ? {
            title: tr('codex.fiche.traumatismesEngendres'), layout: 'chips',
            rows: e.traumas.map((id) => { const label = refLabelAuCatalogue('traumas', { id }, undefined, cat); return { t: 'ref', category: 'traumas', id, label, show: label } as CodexRow; }),
          }
        : null,
    ),
  }, cat);
}

function fichesDeCritiques(
  cle: Extract<CleCodex, `criticals${string}` | `aaCriticals${string}` | `crbCriticals${string}`>, jeu: JeuDeCritique, table: CritTableKey, cat: Catalogue,
): CodexItem[] {
  const entrees = collectionDuCatalogue(cle, cat);
  if (!entrees.length) return [];
  const de = critiqueDie(jeu, table, cat);
  return entrees.map((e) => critEntryItem(e, de, jeu, cat));
}

/** Item Codex d'une rangée de table de voyage : sa bande au dé `de` de sa table, et son texte. EDOC 07 l.150-174,
 *  l.259-264 */
function travelEntryItem(e: IncidentDeMonte | ProblemeDeVehicule, de: DeDeTable, cat: Catalogue): CodexItem {
  return depuisEnveloppe(e, { sub: e.min === undefined || e.max === undefined ? undefined : bandeAuDe(de, e.min, e.max) }, cat);
}

/** Sections Codex d'un coup aux gens d'un véhicule, titrées `titre` : qui il touche, son Test, puis ses conséquences. */
function sectionsDuCoup(titre: string, coup: ShipCrewHit, cat: Catalogue) {
  const jet: FlowTest | undefined = coup.test?.test;
  // lecture déclarée : la fiche décrit le Test tel que la donnée l'authore
  const difficulte = jet?.difficulty;
  const sujet = jet && (testSkillLabelAuCatalogue(jet, cat) ?? '');
  const rows: CodexRow[] = [
    { t: 'kv', k: tr('codex.fiche.jet'), v: jet ? `${sujet}${difficulte ? ` ${libelleDeDifficulte(difficulte, coeurDeLaPartie(cat))}` : ''}` : tr('codex.fiche.automatiqueAucunTest') },
    { t: 'kv', k: tr('codex.fiche.cible'), v: crewTargetLabel(coup.crewTarget, cat) },
  ];
  return [
    { title: titre, layout: 'list' as const, rows },
    passiveSection(coup.ops, tr('codex.fiche.consequenceCertaine'), cat),
    coup.test ? passiveSection(spellOps(coup.test.echec, 'target'), tr('codex.fiche.consequenceEchecDuTest'), cat) : null,
  ];
}

/** Item Codex d'un Problème de véhicule : la rangée de voyage, son effet sur le véhicule et sur ses gens. */
function problemeDeVehiculeItem(e: ProblemeDeVehicule, de: DeDeTable, cat: Catalogue): CodexItem {
  return {
    ...travelEntryItem(e, de, cat),
    sections: sections(passiveSection(e.vehicleOps, tr('codex.fiche.effetSurLeVehicule'), cat), ...(e.victimes ?? []).flatMap((v) => sectionsDuCoup(tr('codex.fiche.effetSurLesOccupants'), v, cat))),
  };
}


function crewTargetLabel(cible: CrewTarget, cat: Catalogue): string {
  if ('poste' in cible) {
    const { familles, horsService } = cible.poste;
    const poste = familles ? tr('codex.crewTarget.poste', { familles: familles.map((f) => libelleDeValeur(familleDEnginSchema, f)).join(', ') }) : tr('codex.crewTarget.pieceSansFamille');
    return horsService ? tr('codex.crewTarget.horsService', { poste }) : poste;
  }
  if ('role' in cible) return refLabelAuCatalogue('crewRoles', cible.role, undefined, cat);
  if ('occupants' in cible) {
    const occupants = tr(`codex.crewTarget.occupants.${cible.occupants}`);
    return cible.bord ? tr('codex.crewTarget.aBord', { occupants, bord: cible.bord }) : occupants;
  }
  return cible.stations.map((id) => refLabelAuCatalogue('stations', { id }, undefined, cat)).join(' · ');
}

/** La bande d'une rangée au dé de son tableau de Critiques ; aucune sans dé. */
const bandeDuCritique = ({ die }: EntreeDuDataset<'critiquesDeCoque'>, { min, max }: ShipCritEntry): string | undefined =>
  die && min !== undefined && max !== undefined ? bandeAuDe(deDeLaTableTiree({ die }), min, max) : undefined;

/** La ligne « Réparation » d'une rangée de Critique de coque : son repérage, ses Tests au choix, leur DR, son lieu. MDG 13 l.692-766 */
function libelleDeLaReparation(reparation: NonNullable<ShipCritEntry['reparation']>, cat: Catalogue): string {
  if (typeof reparation === 'string') return tr('codex.fiche.reparation.remplacer');
  const { reperage, essais, lieu } = reparation;
  const test = ({ crewTestType, ...jet }: typeof essais[number]['test']) =>
    [testSkillLabelAuCatalogue({ ...jet, ...(crewTestType ? { crewTestType: crewTestType.id } : {}) }, cat), libelleDeDifficulte(jet.difficulty, coeurDeLaPartie(cat))].join(' ');
  return [
    ...(reperage ? [tr('codex.fiche.reparation.reperage', { test: test(reperage) })] : []),
    ouListe(essais.map((e) => (e.dr ? tr('codex.fiche.reparation.etendu', { test: test(e.test), dr: e.dr }) : test(e.test)))),
    ...(lieu ? [tr('codex.fiche.reparation.caleSeche')] : []),
  ].join(' · ');
}

function shipCritEntryItem(document: EntreeDuDataset<'critiquesDeCoque'>, e: ShipCritEntry, cat: Catalogue): CodexItem {
  return depuisEnveloppe({ id: e.id, label: e.label, source: document.source, maison: document.maison }, {
    group: document.label,
    sub: bandeDuCritique(document, e),
    desc: e.note ?? e.desc,
    meta: facts(
      fact(tr('codex.fiche.siVise'), e.siVise?.map(({ localisation, par }) => {
        const lieu = refLabelAuCatalogue('localisationsDeCoque', localisation, undefined, cat);
        return par === undefined ? tr('codex.fiche.siVise.fois', { lieu }) : tr('codex.fiche.siVise.par', { lieu, rangee: garanti(document.entries.find((r) => r.id === par), par, 'rangée jouée à la place').label });
      }).join(' · ')),
      e.relanceSi ? fact(tr('codex.fiche.relanceSi'), humanizeCondition(e.relanceSi, ETATS_DU_CODEX, false, cat)) : null,
      typeof e.shrapnel === 'number' ? fact(tr('codex.fiche.eclatsIndice'), e.shrapnel) : null,
      e.hullCrits ? fact(tr('codex.fiche.critiquesCoqueSuppl'), formatDice(e.hullCrits.dice)) : null,
      fact(tr('codex.fiche.critiquesA'), e.critiquesA?.map((id) => refLabelAuCatalogue('localisationsDeCoque', { id }, undefined, cat)).join(', ')),
      fact(tr('codex.fiche.moteurDetruit'), e.detruitLeMoteur ? tr('codex.fiche.oui') : null),
      fact(tr('codex.fiche.critiqueExige'), e.exige?.map((id) => refLabelAuCatalogue('navalTraits', { id }, undefined, cat)).join(', ')),
      fact(tr('codex.fiche.critiquePrive'), e.prive?.map((id) => refLabelAuCatalogue('navalTraits', { id }, undefined, cat)).join(', ')),
      fact(tr('codex.fiche.reparation'), e.reparation && libelleDeLaReparation(e.reparation, cat)),
      e.problemeEnMarche ? fact(tr('codex.fiche.problemeEnMarche'), refLabelAuCatalogue('problemesVehicule', e.problemeEnMarche, undefined, cat)) : null,
    ),
    sections: sections(
      passiveSection(e.passive, undefined, cat),
      passiveSection(e.ops, tr('codex.fiche.effetImmediat'), cat),
      ...(e.crewHit ? sectionsDuCoup(tr('codex.fiche.coupALEquipage'), e.crewHit, cat) : []),
      passiveSection(e.rupture?.ops, e.rupture && tr('codex.fiche.rupture', { test: refLabelAuCatalogue('crewTestTypes', e.rupture.crewTestType, undefined, cat), dr: e.rupture.drDEchec }), cat),
      ...(e.aLaMontee ? sectionsDuCoup(tr('codex.fiche.aLaMontee', { chance: e.aLaMontee.chance }), e.aLaMontee.coup, cat) : []),
      passiveSection(typeof e.reparation === 'object' ? e.reparation.fortune : undefined, tr('codex.fiche.reparationDeFortune'), cat),
    ),
  }, cat);
}

function seaEventItem(e: EntreeDuDataset<'seaBoardEvents'>, faces: number | undefined, cat: Catalogue): CodexItem {
  return depuisEnveloppe(e, {
    sub: fourchette(e.min, e.max, faces),
    sections: sections(spellFlowSection(e.consequence, ETATS_DU_CODEX, tr('codex.fiche.consequences'), cat)),
  }, cat);
}

/** La fiche d'une jauge : sa base, chacun de ses facteurs, son effet et ceux avec qui il ne se cumule pas, puis chacun de ses
 *  paliers et ses effets passifs, par tranche d'âge s'il en a, et ses effets déclenchés. MDG 14 l.141-202 ; MDG 15 l.85 */
function jaugeItem(j: EntreeDuDataset<'jauges'>, bibliotheque: BibliothequeDuCodex, cat: Catalogue): CodexItem {
  return depuisEnveloppe(j, {
    meta: facts(
      fact(tr('codex.fiche.jaugeBase'), j.base), fact(tr('codex.fiche.jaugeUneFois'), j.once ? tr('codex.fiche.oui') : null),
      fact(tr('codex.fiche.jaugeCadence'), j.cadence ? libelleDePeriode(j.cadence) : null),
    ),
    sections: sections({
      title: tr('codex.fiche.jaugeFacteurs'), layout: 'list',
      rows: j.facteurs.map((f): CodexRow => ({ t: 'kv', k: f.label, v: `${formatEffetSigne(f.effet)}${f.groupe ? tr('codex.fiche.jaugeNonCumulatif') : ''}` })),
    }, j.circonstances ? {
      title: tr('codex.fiche.jaugeCirconstances'), layout: 'list',
      rows: j.circonstances.map((c): CodexRow => ({ t: 'kv', k: [libelleDeValeur(constatDeJaugeSchema, c.fait), ...(c.caractere ? [libelleDeValeur(caractereDeChefSchema, c.caractere)] : [])].join(' · '), v: j.facteurs.find((f) => f.id === c.facteur.id)?.label ?? c.facteur.id })),
    } : null, ...(j.paliers ?? []).map((p): CodexSection => ({
      title: tr('codex.fiche.jaugePalier', { bande: fourchette(p.min, p.max), palier: p.label }), layout: 'list',
      rows: [
        ...(p.desc ? [{ t: 'text' as const, text: p.desc }] : []), ...(p.conduite ? [{ t: 'text' as const, text: libelleDeValeur(conduiteDeChefSchema, p.conduite) }] : []), ...opRows(p.passive ?? [], undefined, cat),
        ...(p.parAge ?? []).flatMap((a): CodexRow[] => [{ t: 'sub', label: tr('codex.fiche.jaugeAge', { bande: fourchette(a.min, a.max) }) }, ...opRows(a.passive, undefined, cat)]),
        ...(p.parRole ?? []).flatMap((r): CodexRow[] => [{ t: 'sub', label: refLabelAuCatalogue('crewRoles', r.role, undefined, cat) }, ...opRows(r.passive, undefined, cat)]),
      ],
    })), effectsSection(j.effects, ETATS_DU_CODEX, tr('codex.fiche.effetsDeclenches'), cat), ...reverseSections('jauges', j.id, bibliotheque, cat)),
  }, cat);
}

/** Section « Modificateurs » d'Exposition hydrique — groupée par table (Source d'eau / Blessures et
 *  États), chaque ligne portant son contexte d'application (Ingestion/Immersion). */
function waterModifiersSection(mods: Catalogue[typeof fichierExposition]['modificateurs']): CodexSection | null {
  if (!mods.length) return null;
  const groups = [...new Set(mods.map((m) => m.table))];
  const rows: CodexRow[] = [];
  for (const g of groups) {
    rows.push({ t: 'sub', label: libelleDeValeur(waterTableSchema, g) });
    for (const m of mods.filter((x) => x.table === g))
      rows.push({ t: 'kv', k: m.label, v: `${avecSigne(m.mod)} (${m.appliesTo.join(', ')})` });
  }
  return { title: tr('codex.fiche.modificateurs'), layout: 'list', rows };
}

// ── LOT 1 #422 : famille NAVALE (MDG 12/13/15) — Ports, Progression, Navigation, Périls, Météo,
//    Construction navale. Ports & sous-tableaux de construction restent des CATÉGORIES-tableau (une
//    fiche par entité, patron `criticalsTete`) ; Navigation/Périls/Météo sont des FICHES DE RÈGLE
//    UNIQUES (dataset-objet, MÊME patron que `waterExposure`, #157 suite) — chaque config imbriquée
//    (Salissures, Orientation, Détroits, Tourbillons…) devient une section plutôt qu'une entité isolée. ──

/** Libellé FR d'une entrée de `production`/`surplus`/`demande` d'un Port (`naval-ports.json`) ou d'un Lieu relevé
 *  (`locations.json`), et sa précision, indice ou nature : le
 *  catalogue `cargoes.json` porte tout le vocabulaire de la colonne. Une MARCHANDISE ouvre un lien
 *  cross-réf vers sa fiche ; un MARQUEUR (`echangeable: false`, MDG 15 l.321) n'a pas de fiche — il
 *  s'annonce en texte simple, avec son qualificatif `hint` lu EN DONNÉE (« plaque tournante » /
 *  « rien à échanger »), jamais un suffixe codé ici ni un texte par id. */
function cargoRow(id: string, qty: number | string | undefined, cat: Catalogue): CodexRow {
  const entry = entreeDe('cargoes', id, cat);
  const label = entry?.label ?? id;
  const nom = entry && !isEchangeable(entry) && entry.hint ? `${label} (${entry.hint})` : label;
  const show = qty != null ? `${nom} (${qty})` : nom;
  // Repli : une cargaison NON échangeable n'a pas de fiche à ouvrir — pastille NUE, jamais un
  // paragraphe de prose au milieu des pastilles voisines (même classe que les Possessions).
  return entry && isEchangeable(entry) ? { t: 'ref', category: 'cargoes', id: entry.id, label, show } : { t: 'chip', label: show };
}


/** Compétence d'un marchand tiré au hasard (« 3d10 + 40 »), MDG 15 l.337 et MSRC 13 l.129. */
const competenceDuMarchand = (c: { d10: number; plus: number }): string => `${c.d10}d10 + ${c.plus}`;

/** Fait signé (« +10 % », « −20 », « 0 ») — évite de dupliquer le ternaire de signe à chaque site. */
const signedFact = (label: string, v: number | undefined, suffix = ''): CodexFact | null =>
  v == null ? null : fact(label, `${avecSigne(v)}${suffix}`);

/** Section « Propulsion & Manœuvrabilité » (MDG 12 l.133-146, `ship-construction.json::propulsion`/
 *  `::manoeuvrability`) — règle GLOBALE de construction (pas une entité par gabarit) : répétée telle
 *  quelle sur chaque fiche de coque (patron « note de règle partagée », comme `Ligne CE` sur un profil
 *  de créature). Lecture seule — les 2 sous-tables restent hors des 3 catégories-tableau (aucun id
 *  propre par ligne côté source), mais le FICHIER entier reste couvert par le schéma/la garde d'exposition. */
function shipConstructionRulesSection(cat: Catalogue): CodexSection | null {
  const shipConstruction = cat[fichierConstructionNavale];
  if (!shipConstruction) return null;
  const p = shipConstruction.propulsion;
  return {
    title: tr('codex.fiche.propulsionManoeuvrabiliteRegleDeConstruction'), layout: 'list',
    rows: [
      { t: 'kv', k: tr('codex.fiche.propulsionSecondaireMalusAuCout'), v: avecSigne(p.secondaryMalus) } as CodexRow,
      { t: 'kv', k: tr('codex.fiche.propulsionSecondaireMMinimum'), v: String(p.secondaryMinM) } as CodexRow,
      ...shipConstruction.manoeuvrability.map((m) => ({
        t: 'kv', k: tr('codex.fiche.manoeuvrabilite', { manDR: avecSigne(m.manDR) }), v: tr('codex.fiche.cout', { costPct: avecSigne(m.costPct) }),
      } as CodexRow)),
    ],
  };
}

// ── LOT 1 #422 : famille RÈGLES LDB — Coût des Augmentations (07), Disponibilité & Troc (59), Accidents
//    de Conduite d'attelage / Ivresse (09), Surchargé par palier (61). Coût des Augmentations/Surchargé
//    restent des CATÉGORIES-tableau (une bande/un palier = une entité, id/label ajoutés en donnée pour
//    l'exposition, #422) ; Disponibilité & Troc est une FICHE DE RÈGLE UNIQUE (dataset-objet, patron
//    `waterExposure`) ; Accidents de Conduite / Ivresse restent des CATÉGORIES-tableau (id/name déjà
//    en donnée, MÊME patron que `incidentsMonture`/`problemesVehicule`). ──

/** Valeur d'une règle optionnelle rendue LISIBLE (un booléen se lit « Activée »/« Désactivée », pas
 *  « true ») — `RuleValue` est une union fermée booléen | nombre | chaîne. */
function ruleValueLabel(v: RuleValue): string {
  return typeof v === 'boolean' ? (v ? tr('codex.fiche.activee') : tr('codex.fiche.desactivee')) : String(v);
}

/** Section « % de Disponibilité » (LDB 59 l.25-30, `disponibilite.json::dispoPct`) — une sous-tête par
 *  classe (Limitée/Rare), % de réussite du Test (d100 ≤ %) par taille de colonie. */
function dispoPctSection(rows: Catalogue[typeof fichierDisponibilite]['dispoPct']): CodexSection {
  const rowsOut: CodexRow[] = [];
  for (const r of rows) {
    rowsOut.push({ t: 'sub', label: libelleDeValeur(availabilitySchema, r.availability) } as CodexRow);
    rowsOut.push({ t: 'kv', k: tr('codex.fiche.village'), v: `${r.pct.village} %` } as CodexRow);
    rowsOut.push({ t: 'kv', k: tr('codex.fiche.ville'), v: `${r.pct.ville} %` } as CodexRow);
    rowsOut.push({ t: 'kv', k: tr('codex.fiche.cite'), v: `${r.pct.cite} %` } as CodexRow);
  }
  return { title: tr('codex.fiche.deDisponibiliteTestD100ParTaille'), layout: 'list', rows: rowsOut };
}

/** Section « Ratios de Troc » (LDB 59 l.68-76, `disponibilite.json::barterRatios`) — pour chaque
 *  Disponibilité de l'objet DONNÉ, le ratio `give:get` contre chaque Disponibilité de l'objet ACQUIS. */
function barterRatiosSection(rows: Catalogue[typeof fichierDisponibilite]['barterRatios']): CodexSection {
  const rowsOut: CodexRow[] = [];
  for (const r of rows) {
    rowsOut.push({ t: 'sub', label: tr('codex.fiche.donne', { give: libelleDeValeur(availabilitySchema, r.give) }) } as CodexRow);
    for (const acquired of AVAILABILITIES) {
      const ratio = r.ratios[acquired];
      rowsOut.push({ t: 'kv', k: tr('codex.fiche.acquis', { acquired: libelleDeValeur(availabilitySchema, acquired) }), v: `${ratio.give} : ${ratio.get}` } as CodexRow);
    }
  }
  return { title: tr('codex.fiche.ratiosDeTrocDonneAcquis'), layout: 'list', rows: rowsOut };
}

type MiscastRowEntry = RangeeDe<typeof miscastDef>;

/** Libellé lisible d'un montant au dialecte du Péché (nombre / dé / terme de Péché / somme —
 *  `FormuleAuPeche`, `grammaire/valeurs/formules.ts`). Le terme de Péché n'est résolu qu'à l'exécution (Points de
 *  Péché du lanceur) : ici, affichage d'AUTEUR (« 1d10 + Points de Péché »), jamais une valeur bakée. */
function miscastAmountLabel(a: unknown): string {
  if (typeof a === 'number') return String(a);
  if (a && typeof a === 'object') {
    if ('sinPoints' in a) return tr('codex.miscast.sinPoints');
    if ('sum' in a) return (a as { sum: unknown[] }).sum.map(miscastAmountLabel).join(' + ');
    if ('dice' in a) return formatDice((a as { dice: DiceSpec }).dice);
    if ('tire' in a && 'de' in a) return miscastAmountLabel(a.de);
  }
  return String(a);
}

/** Une op d'une rangée ou de son Test imbriqué ; `formuleEnMots` dit le terme de Péché de celles qu'`humanizeOp` rend. */
function miscastOpRow(o: GameOp | OpAuPeche, cat: Catalogue): CodexRow {
  switch (o.op) {
    case 'condition': {
      if (o.valueParDR) return { t: 'text', text: humanizeOp(o as GameOp, cat) };
      const { id } = o.id as { id: string };
      const label = refLabelAuCatalogue('etats', { id }, id, cat);
      const value = o.value != null ? miscastAmountLabel(o.value) : null;
      const dur = o.durationRounds != null ? tr('codex.fiche.roundS', { v: miscastAmountLabel(o.durationRounds) }) : undefined;
      const show = value && value !== '1' ? `${value} × ${label}` : label;
      return { t: 'ref', category: 'etats', id, label, show, ...(dur ? { badge: dur } : {}) };
    }
    case 'wounds': {
      // LDB 46 l.63, l.69 ; LDB 40 l.68.
      const ignore = [o.ignoreTB ? tr('codex.fiche.leBonusDEndurance') : null, o.ignoreAP ? tr('codex.fiche.lesPa') : null].filter(Boolean);
      // CRB 042 l.41, l.53
      const drapeaux = `${o.jusquAZero ? tr('codex.fiche.jusquAZero') : ''}${o.critiqueAZero ? tr('codex.fiche.critiqueAZero') : ''}`;
      return { t: 'kv', k: tr('codex.fiche.blessures'), v: `${miscastAmountLabel(o.amount)}${ignore.length ? tr('codex.fiche.ignorant', { v: ignore.join(tr('codex.fiche.et')) }) : ''}${o.localisationAuHasard ? tr('codex.op.blessures.localisationAuHasard') : ''}${drapeaux}` };
    }
    case 'corruption':
      return { t: 'kv', k: tr('codex.fiche.corruption'), v: tr('codex.fiche.pointS', { v: humanizeFormula(o.amount as Formula, cat) }) };
    case 'reduceToZero':
      return { t: 'text', text: tr('codex.fiche.pointsDeBlessureReduitsA0') };
    case 'castPenalty': {
      const skill = o.skill as { id: string } | undefined;
      const skillId = skill?.id;
      const dur = o.rounds != null ? tr('codex.fiche.roundS', { v: miscastAmountLabel(o.rounds) })
        : o.heures != null ? tr('codex.fiche.heureS', { v: miscastAmountLabel(o.heures) })
        : o.minutes != null ? tr('codex.fiche.minuteS', { v: miscastAmountLabel(o.minutes) })
        : o.jours != null ? tr('codex.fiche.jourS', { v: miscastAmountLabel(o.jours) }) : undefined;
      const eff = effetDeContrecoup({ blocked: !!o.blocked, dissipation: !!o.dissipation, maxZeroDR: !!o.maxZeroDR, mod: o.mod as number | undefined, skill }, cat);
      return skillId
        ? { t: 'ref', category: 'skills', id: skillId, label: refLabelAuCatalogue('skills', skill!, undefined, cat), show: `${eff}${dur ? ` (${dur})` : ''}` }
        : { t: 'kv', k: tr('codex.fiche.magie'), v: `${eff}${dur ? ` (${dur})` : ''}` };
    }
    case 'deitySkillMod': {
      const dur = 'durationHours' in o ? tr('codex.fiche.heureS', { v: miscastAmountLabel(o.durationHours) }) : tr('codex.fiche.jourS', { v: miscastAmountLabel(o.durationDays) });
      const qui = o.pick === 'all' ? tr('codex.fiche.toutes') : tr('codex.fiche.uneTireeAuHasard');
      return { t: 'kv', k: tr('codex.fiche.competencesAssocieesAuDieu'), v: `${o.unite === 'dr' ? montantAffiche({ dr: o.mod as number }) : (o.mod as number)} (${qui} ; ${dur})` };
    }
    case 'deityBan':
      return { t: 'kv', k: tr('codex.fiche.benedictionsEtMiraclesDuDieu'), v: tr('codex.fiche.echouentJourS', { v: miscastAmountLabel(o.durationDays) }) };
    case 'prayerForAction':
      return { t: 'kv', k: tr('codex.fiche.action'), v: tr('codex.fiche.testDePriereImposeRoundS', { v: miscastAmountLabel(o.durationRounds) }) };
    default:
      return { t: 'text', text: humanizeOp(o as GameOp, cat) };
  }
}

/** Section « Test imbriqué » d'une entrée miscast (« Résistance Accessible ou Sonné »), palier
 *  `onFailHard` inclus (« si vous échouez avec DR ≤ N → EN PLUS »). */
function miscastTestSection(t: NonNullable<MiscastRowEntry['test']>, cat: Catalogue): CodexSection {
  const who = testSkillLabelAuCatalogue(t.test, cat) ?? tr('codex.fiche.test');
  const rows: CodexRow[] = [
    { t: 'kv', k: tr('codex.fiche.test'), v: `${who} ${libelleDeDifficulte(t.test.difficulty!, coeurDeLaPartie(cat))}` },
    { t: 'sub', label: tr('codex.fiche.echec') },
    ...t.echec.map((op) => miscastOpRow(op, cat)),
  ];
  if (t.onFailHard) rows.push({ t: 'sub', label: tr(t.onFailHard.remplace ? 'codex.fiche.echecDrRemplace' : 'codex.fiche.echecDr', { dr: t.onFailHard.dr }) }, ...t.onFailHard.ops.map((op) => miscastOpRow(op, cat)));
  return { title: tr('codex.fiche.testImbrique'), layout: 'list', rows };
}

/** La durée commune des effets d'une rangée, dans son unité. CRB 070 l.177 */
function dureeDeRangee(d: NonNullable<MiscastRowEntry['duration']>): string {
  if (d.durationRounds != null) return tr('codex.fiche.roundS', { v: miscastAmountLabel(d.durationRounds) });
  if (d.durationMinutes != null) return tr('codex.fiche.minuteS', { v: miscastAmountLabel(d.durationMinutes) });
  return tr('codex.fiche.heureS', { v: miscastAmountLabel(d.durationHours) });
}

/** Item Codex d'une entrée de table miscast (Incantation Imparfaite / Colère des dieux) — plage d100 →
 *  nom, effet immédiat (`ops`, dialecte) + Test imbriqué éventuel + relance : ses jets sur la table de sa gravité, celle
 *  de la table à défaut (`gravite`) ; celle d'une rangée à table du Domaine ne se joue qu'à défaut de cette table. */
function miscastRowItem(e: MiscastRowEntry, table: EntreeDuDataset<'imparfaites'>, cat: Catalogue): CodexItem {
  const relance = e.domainTable ? undefined : e.relance;
  const visee = relance?.gravite ?? table.gravite;
  return depuisEnveloppe(e, {
    group: libelleDAuteur(table, cat),
    sub: bandeAuDe(deDeLaTableTiree(table), e.min, e.max),
    meta: facts(relance ? fact(tr('codex.fiche.relance'), `${relance.fois ?? 1} × ${tr(visee ? LIBELLE_DE_GRAVITE[visee] : 'step.incantationImparfaite')}`) : null),
    sections: sections(
      e.autour ? { title: tr('codex.fiche.autourDuLanceur'), layout: 'list', rows: [
        { t: 'text', text: tr(e.autour.centreCompris ? 'codex.fiche.rayonAutourCompris' : 'codex.fiche.rayonAutour', { m: humanizeFormula(e.autour.radiusM as Formula, cat) }) },
        ...(e.autour.onlyGroups?.length ? [{ t: 'kv', k: tr('codex.fiche.groupesConcernes'), v: e.autour.onlyGroups.map((id) => refLabelAuCatalogue('groups', { id }, undefined, cat)).join(', ') } as CodexRow] : []),
        ...(e.autour.parmi ? [{ t: 'kv', k: tr('codex.fiche.parmi'), v: humanizeCondition(e.autour.parmi, ETATS_DU_CODEX, false, cat) } as CodexRow] : []),
        ...(e.autour.auLanceur?.length ? [{ t: 'sub', label: tr('codex.fiche.auLanceur') } as CodexRow, ...e.autour.auLanceur.map((op) => miscastOpRow(op, cat))] : []),
        ...(e.autour.siPersonne?.length ? [{ t: 'sub', label: tr('codex.fiche.siPersonneAPortee') } as CodexRow, ...e.autour.siPersonne.map((op) => miscastOpRow(op, cat))] : []),
      ] } : null,
      e.sortAuHasard ? { title: tr('codex.fiche.sortAuHasard'), layout: 'list', rows: [{ t: 'text', text: tr('codex.fiche.cibleTireeAutour', { m: humanizeFormula(e.sortAuHasard.radiusM, cat) }) }] } : null,
      e.duration ? { title: tr('codex.fiche.dureeDesEffets'), layout: 'list', rows: [{ t: 'text', text: dureeDeRangee(e.duration) }] } : null,
      e.ops?.length ? { title: tr('codex.fiche.effetImmediat'), layout: 'list', rows: e.ops.map((op) => miscastOpRow(op, cat)) } : null,
      e.targetOps?.length ? { title: tr('codex.fiche.effetSurLesCibles'), layout: 'list', rows: e.targetOps.map((op) => miscastOpRow(op, cat)) } : null,
      e.test ? miscastTestSection(e.test, cat) : null,
    ),
  }, cat);
}

/** Les paliers de la table de Surincantation `tableId`. VDM 02 l.205-215 ; CRB 070 l.81-91 */
function fichesDeSurincantation(tableId: string, cat: Catalogue): CodexItem[] {
  const table = cat[surincantation.file]?.find((t) => t.id === tableId);
  if (!table) return [];
  return table.entries.map((r) => ({
    id: r.id, label: r.label, sub: tr('codex.fiche.drDepensesSurUneColonne'),
    meta: facts(
      fact(tr('codex.fiche.cibleAdditionnelle'), `+${r.targets}`),
      fact(tr('codex.fiche.degatEnPlus'), `+${r.damage}`),
      fact(tr('codex.fiche.porteeEtendue'), tr('codex.fiche.portee2', { range: r.range })),
      fact(tr('codex.fiche.zdeEtendue'), r.zone === 1 ? tr('codex.fiche.zdeListee') : `${r.zone} × ZdE`),
      fact(tr('codex.fiche.dureeProlongee'), r.duration === 1 ? tr('codex.fiche.dureeListee') : tr('codex.fiche.duree2', { duration: r.duration })),
    ),
    source: src(table.source, cat),
  }));
}

/** Une rangée de Test (`PhenomenonTestMod`) → ligne Codex (Incantation/Focalisation +N DR, portée). */
function testModRow(m: PhenomenonTestMod, cat: Catalogue): CodexRow {
  const tests = m.tests.map((t) => libelleDeValeur(phenomenonTestSchema, t)).join(' / ');
  const drText = m.drMax != null && m.drMax !== m.dr
    ? tr('difficulty.montantDR', { mod: `${avecSigne(m.dr)}…${avecSigne(m.drMax)}` })
    : montantAffiche({ dr: m.dr });
  const v = [
    drText,
    m.drDie ? `1d${m.drDie.faces}/${m.drDie.divide}${m.drDie.perRound ? tr('codex.fiche.parRound') : ''}` : undefined,
    humanizeScopeDeMagie(m.scope, cat),
    m.windRestricted ? tr('codex.fiche.ventSDuSite') : undefined,
    m.surReussite ? tr('codex.fiche.siLeTestReussit') : undefined,
  ].filter(Boolean).join(' · ');
  return { t: 'kv', k: tests, v };
}

/** Une rangée de modificateur de Niveau d'Incantation (`CastingNumberMod`) → ligne Codex. */
const niModRow = (m: CastingNumberMod, cat: Catalogue): CodexRow =>
  ({ t: 'kv', k: tr('codex.fiche.niveauDIncantation'), v: humanizeNiMod(m, cat) });

/** La section des modificateurs de Niveau d'Incantation `mods`, `null` sans aucun. */
const niModsSection = (mods: readonly CastingNumberMod[] | undefined, cat: Catalogue): CodexSection | null =>
  (mods?.length ? { title: tr('codex.fiche.modificateursDeNiveauDIncantation'), layout: 'list', rows: mods.map((m) => niModRow(m, cat)) } : null);

/** Fait « Saturation environnementale » portée par un phénomène (`ArcanePhenomenon.saturation`). */
function phenomenonSaturationFact(s: ArcanePhenomenon['saturation']): CodexFact | null {
  if (!s) return null;
  const value = [
    s.levelsPerYear ? tr('codex.fiche.niveauAn', { levelsPerYear: avecSigne(s.levelsPerYear) }) : undefined,
    s.levelsPerMonth ? tr('codex.fiche.niveauMois', { levelsPerMonth: avecSigne(s.levelsPerMonth) }) : undefined,
    s.niveaux ? tr('codex.fiche.niveauX', { levels: avecSigne(s.niveaux) }) : undefined,
    s.viaGrandVortex ? tr('codex.fiche.viaLeGrandVortex') : undefined,
    s.blocksPropagation ? tr('codex.fiche.bloqueLaPropagation') : undefined,
    s.preventsJonctionSaturee ? tr('codex.fiche.empecheLaJonctionSaturee') : undefined,
    s.whenOffLine ? tr('codex.fiche.siHorsLigneDeForce') : undefined,
  ].filter(Boolean).join(' · ');
  return fact(tr('codex.fiche.saturationEnvironnementale'), value || null);
}

/** Rangées d'une table du chapitre (`ArcaneTable.entries`, plage d100/d10 → libellé), Domaine(s) liés
 *  quand la rangée en désigne (Flux magique). */
function arcaneTableRows(t: ArcaneTable, cat: Catalogue): CodexRow[] {
  return t.entries.map((r) => ({
    t: 'kv',
    k: fourchette(r.min, r.max, facesDuDe(deDeLaTableTiree(t))),
    v: [r.label, r.domains?.length ? `(${r.domains.map((d) => refLabelAuCatalogue('domains', { id: d }, undefined, cat)).join(', ')})` : undefined].filter(Boolean).join(' '),
  } as CodexRow));
}

/**
 * CORPS AFFICHÉ d'une dépense de ressource (`characteristics.options`), sa prose matérialisée (`desc`). La DONNÉE reste
 * le VERBATIM recollable de la Source, puce de liste comprise (« - **Je te renie ! :** … », règle 5) : c'est
 * l'AFFICHAGE qui retire ce que le sous-en-tête dit DÉJÀ — la puce orpheline et le libellé répété.
 * Retrait STRUCTUREL (le préfixe est reconnu depuis le `label` de l'option, jamais réécrit) : une
 * option dont le verbatim ne commence pas par son nom est rendue telle quelle.
 */
export function optionBody(o: { label: string; desc?: string }): string {
  const sansPuce = (o.desc ?? '').replace(/^\s*[-*]\s+/, '');
  const echappe = o.label.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return sansPuce.replace(new RegExp(`^\\*\\*${echappe}\\s*:\\*\\*\\s*`), '');
}

/** La fiche d'une table tirée dont chaque rangée désigne une entrée de `category` à sa fourchette, au dé que porte `porteurDuDe`. */
function ficheDeTableDeRefs(
  t: EntreeDuDataset<'talentsAleatoires' | 'carrieresAleatoires' | 'especesAleatoires' | 'cargaisonsAleatoires' | 'mutationNature' | 'imparfaites' | 'tablesDeSites'>,
  porteurDuDe: PorteurDeDe, category: string, cat: Catalogue,
) {
  return depuisEnveloppe(t, {
    sub: tr('codex.fiche.plages', { length: t.entries.length, die: formatDice(porteurDuDe.die) }),
    sections: sections({
      title: tr('codex.fiche.tirages'), layout: 'list',
      rows: t.entries.map((r) => {
        const label = refLabelAuCatalogue(category, { id: r.id }, undefined, cat);
        return { t: 'ref', category, id: r.id, label, show: label, badge: bandeAuDe(deDeLaTableTiree(porteurDuDe), r.min, r.max) } as CodexRow;
      }),
    }),
  }, cat);
}

type SortDuCodex = EntreeDuDataset<'spells'>;
/** Les PA qu'une touche de Projectile magique ignore, à la suite de ses Dégâts. */
const mentionDesPAIgnores = (bypass: SortDuCodex['bypass']): string =>
  bypass === 'all' ? tr('codex.fiche.ignorePa') : bypass === undefined ? '' : tr('codex.fiche.ignorePaDe', { pa: libelleDesPAIgnores(bypass) });

/** Ce qui règle la touche d'un Sort : qui son Projectile frappe, où, quand, et son Souffle. LDB 47 l.509 ; LDB 48 l.147-149,
 *  l.582 ; CRB 070 l.441-453 ; CRB 071 l.65, l.87, l.127, l.207, l.237-239, l.444 */
function faitsDeLaTouche(s: SortDuCodex, cat: Catalogue): (CodexFact | null)[] {
  const { missileContre, voisins, impactDiffere: impact, breathAttack: souffle } = s;
  return [
    fact(tr('codex.fiche.projectileContre'), missileContre ? humanizeCondition(missileContre, ETATS_DU_CODEX, false, cat) : null),
    fact(tr('codex.fiche.degatsContre'), s.degatsContre ? degatsContreDits(s.degatsContre, ETATS_DU_CODEX, cat) : null),
    fact(tr('codex.fiche.autresCiblesDeLaZone'), voisins?.damage !== undefined ? tr('codex.fiche.degatsDrBfm', { v: `${voisins.damage} + `, v2: mentionDesPAIgnores(voisins.bypass), v3: '' }) : null),
    fact(tr('codex.fiche.autresCiblesTouchees'), voisins?.parmi ? humanizeCondition(voisins.parmi, ETATS_DU_CODEX, false, cat) : null),
    fact(tr('codex.fiche.localisationFrappee'), s.localisation ? locationLabel(s.localisation) : s.localisationAuChoix ? tr('codex.fiche.auChoixDuLanceur') : null),
    fact(tr('codex.fiche.objetVise'), s.cibleObjet ? mentionDeLObjetVise(s.cibleObjet, cat) : null),
    fact(tr('codex.fiche.contactDuSort'), s.contactALaMain ? tr('codex.fiche.aLaMain') : null),
    fact(tr('codex.fiche.imparfaite'), s.imparfaite ? tr('codex.fiche.imparfaite.detail', { sort: refLabelAuCatalogue('spells', s.imparfaite, undefined, cat) }) : null),
    fact(tr('codex.fiche.impactDiffere'), impact ? tr('codex.fiche.impactDiffere.detail', {
      rounds: impact.rounds,
      tests: impact.tests.map((test) => tr('codex.fiche.impactDiffere.test', { sujet: testSkillLabelAuCatalogue(test, cat) ?? tr('codex.fiche.jet'), difficulte: libelleDeDifficulte(test.difficulty ?? DIFFICULTE_PAR_DEFAUT, coeurDeLaPartie(cat)) })).join(' / '),
      choix: humanizeFormula(impact.metresParDR, cat),
      hasard: typeof impact.metresParDRNegatif === 'object' && 'sides' in impact.metresParDRNegatif ? formatDice(impact.metresParDRNegatif) : humanizeFormula(impact.metresParDRNegatif, cat),
    }) : null),
    fact(tr('codex.fiche.degatsDuSouffle'), souffle ? humanizeFormula(souffle.indice, cat) : null),
    ...(souffle?.types ?? []).map((l) => fact(refLabelAuCatalogue('breathTypes', l.type, undefined, cat), join(
      l.damage === undefined ? tr('codex.fiche.sansDegats') : avecSigne(l.damage),
      [...l.domains.map((id) => refLabelAuCatalogue('domains', { id }, undefined, cat)), ...(l.dieux ?? []).map((id) => refLabelAuCatalogue('gods', { id }, undefined, cat))].join(', '),
    ))),
  ];
}

const CODEX_SPECS = {
  arcanePhenomena: {
    ordre: 'livre', label: 'codex.fiche.magieEnvironnementale', group: 'magie', sourceRef: 'VDM 14',
    build: (_bibliotheque, cat) => {
      const d = cat[fichierPhenomenes];
      if (!d) return [];
      return [
        ...[...d.saturationLevels].sort((a, b) => a.ordre - b.ordre).map((l) => depuisEnveloppe(l, {
          group: tr('codex.fiche.paliersDeSaturation'),
          meta: facts(
            fact(tr('codex.fiche.effetsDeSaturation'), fourchette(l.effectsMin, l.effectsMax)),
            fact(tr('codex.fiche.peutSeCorrompre'), l.corrupts ? 'oui (Geheimnisnacht/Hexensnacht)' : null),
            l.gatedByRule ? { label: tr('codex.fiche.regleRequise'), value: refLabelAuCatalogue('reglesOptionnelles', l.gatedByRule, undefined, cat), kref: { category: 'reglesOptionnelles', id: l.gatedByRule.id, label: refLabelAuCatalogue('reglesOptionnelles', l.gatedByRule, undefined, cat) } } : null,
          ),
          sections: l.testMods?.length ? sections({ title: tr('codex.fiche.modificateursDeTest'), layout: 'list', rows: l.testMods.map((m) => testModRow(m, cat)) }) : undefined,
        }, cat)),
        ...d.windSaturationEffects.map((w) => depuisEnveloppe({ ...w, label: `${w.ventDeMagie} — ${refLabelAuCatalogue('domains', w.domain, undefined, cat)}` }, {
          group: tr('codex.fiche.effetsDeSaturationParVent'),
          sub: w.environments.join(', '),
          sections: sections(
            { title: tr('codex.fiche.effetsDeSaturation'), layout: 'list', rows: w.effects.map((e) => ({ t: 'kv', k: libelleDeValeur(saturationTierSchema, e.tier), v: e.label } as CodexRow)) },
            // Surnoms : des ÉTIQUETTES (un surnom par rangée), aucune entité désignée → pastille nue.
            w.surnoms.length ? { title: tr('codex.fiche.surnoms'), layout: 'chips', rows: w.surnoms.map((s) => ({ t: 'chip', label: s } as CodexRow)) } : null,
          ),
        }, cat)),
        ...d.phenomena.map((p) => depuisEnveloppe(p, {
          group: tr('codex.fiche.phenomenesArcaniques'), sub: libelleDeValeur(phenomenonKindSchema, p.kind),
          meta: facts(
            phenomenonSaturationFact(p.saturation),
            fact(tr('codex.fiche.influenceMalfaisante'), p.influenceMalveillante ? 'oui (WFJDR 236)' : null),
            fact(tr('codex.fiche.incantationCritique'), p.critOnTens ? tr('codex.fiche.deuxFoisPlusProbableDoubleOu') : null),
            fact(tr('codex.fiche.demonsInvoques'), p.daemonsDoubled ? tr('codex.fiche.nombreDouble') : null),
            fact(tr('codex.fiche.ventRefracte'), p.singleWind ? tr('codex.fiche.unSeulALaFois') : null),
            p.cancelsTraitId ? { label: tr('codex.fiche.annuleLeTrait'), value: refLabelAuCatalogue('traits', p.cancelsTraitId, undefined, cat), kref: { category: 'traits', id: p.cancelsTraitId.id, label: refLabelAuCatalogue('traits', p.cancelsTraitId, undefined, cat) } } : null,
            p.controlFlux ? fact(tr('codex.fiche.controleDuFlux'), tr('codex.fiche.testDeFocalisation', { v: libelleDeDifficulte(p.controlFlux.difficulty, coeurDeLaPartie(cat)) ?? p.controlFlux.difficulty })) : null,
            p.overcastPerSpell ? fact(tr('codex.fiche.surincantationParSort'), formatDice(p.overcastPerSpell.dice)) : null,
            p.stonePropertySlots ? fact(tr('codex.fiche.proprietesDePierreGardienne'), String(p.stonePropertySlots.max)) : null,
            p.draws ? fact(tr('codex.fiche.tirages'), String(p.draws)) : null,
            p.gatedByRule ? { label: tr('codex.fiche.regleRequise'), value: refLabelAuCatalogue('reglesOptionnelles', p.gatedByRule, undefined, cat), kref: { category: 'reglesOptionnelles', id: p.gatedByRule.id, label: refLabelAuCatalogue('reglesOptionnelles', p.gatedByRule, undefined, cat) } } : null,
          ),
          sections: sections(
            p.testMods?.length ? { title: tr('codex.fiche.modificateursDeTest'), layout: 'list', rows: p.testMods.map((m) => testModRow(m, cat)) } : null,
            niModsSection(p.niMods, cat),
            p.tableId || p.fluxTableId
              ? {
                title: tr('codex.fiche.tableAssociee'), layout: 'list',
                rows: [p.tableId, p.fluxTableId].flatMap((r) => (r ? [r.id] : [])).map((id) => {
                  const t = d.tables.find((x) => x.id === id);
                  return { t: 'ref', category: 'arcanePhenomena', id, label: t?.label ?? id, show: t?.label ?? id } as CodexRow;
                }),
              }
              : null,
          ),
        }, cat)),
        ...d.tables.map((t) => depuisEnveloppe(t, {
          group: tr('codex.fiche.rubriqueTables'), sub: tr('codex.fiche.rangeeS', { length: t.entries.length, die: formatDice(t.die) }),
          sections: sections({ title: tr('codex.fiche.tirage', { die: formatDice(t.die) }), layout: 'list', rows: arcaneTableRows(t, cat) }),
        }, cat)),
      ];
    },
  },
  advancementCosts: {
    ordre: 'livre', label: 'codex.fiche.coutDesAugmentations', group: 'tables', cluster: 'codex.fiche.creationDePersonnage', sourceRef: 'LDB 07, CRB 045',
    build: (_bibliotheque, cat) => collectionDuCatalogue('advancementCosts', cat).map((b) => depuisEnveloppe(b, {
      sub: tr('codex.fiche.augmentationsDejaAchetees'),
      meta: facts(fact(tr('codex.fiche.coutCaracteristique'), b.coutCarac), fact(tr('codex.fiche.coutCompetence'), b.coutCompetence)),
    }, cat)),
  },
  disponibilite: {
    label: 'codex.fiche.disponibiliteTroc', group: 'tables', sourceRef: 'LDB 59',
    build: (_bibliotheque, cat) => {
      const d = cat[fichierDisponibilite];
      if (!d) return [];
      return [{
        id: 'disponibilite', label: tr('codex.fiche.disponibiliteTrocFaireSonMarche'),
        source: src(d.dispoPct[0]?.source, cat),
        sections: sections(dispoPctSection(d.dispoPct), barterRatiosSection(d.barterRatios)),
      }];
    },
  },
  sizes: {
    label: 'codex.fiche.taillesBarresParCategorie', group: 'tables', sourceRef: 'LDB 85',
    build: (_bibliotheque, cat) => {
      const s = cat[fichierTailles];
      if (!s) return [];
      const cats = (Object.keys(SIZE_ORDER) as SizeCategory[]).sort((a, b) => SIZE_ORDER[a] - SIZE_ORDER[b]);
      const table = (title: string, t: Record<string, number>, fmt: (n: number) => string): CodexSection => ({
        title, layout: 'list',
        rows: cats.map((c) => ({ t: 'kv', k: SIZE_LABEL[c], v: fmt(t[c]) }) as CodexRow),
      });
      return [{
        id: 'sizes', label: tr('codex.fiche.taillesBarresParCategorie'),
        sections: sections(
          table(tr('codex.fiche.cranDeTailleCRB'), s.cranCRB, (n) => String(n)),
          table(tr('codex.fiche.encombrementOccupeABordSelonLa'), s.shipboardEnc, (n) => tr('codex.fiche.enc', { n: n })),
          table(tr('codex.fiche.encombrementSurUnVehicule'), s.vehicleEnc, (n) => tr('codex.fiche.enc', { n: n })),
          table(tr('codex.fiche.empreinteDeGrilleParDefautCote'), s.footprintSide, (n) => tr('codex.fiche.caseS', { n: n, n2: n })),
        ),
      }];
    },
  },
  recolte: {
    label: 'codex.fiche.recolteDesCreatures', group: 'tables', sourceRef: 'ZI 13',
    build: (_bibliotheque, cat) => {
      const r = cat[fichierRecolte];
      if (!r) return [];
      const table = (title: string, rows: CodexRow[]): CodexSection => ({ title, layout: 'list', rows });
      return [depuisEnveloppe(r, {
        sections: sections(
          table(tr('codex.fiche.recolteCoutParRarete'), harvestRaritySchema.options.map((x) => ({ t: 'kv', k: libelleDeValeur(harvestRaritySchema, x), v: formatMoney(r.valeurParRarete[x]) }))),
          table(tr('codex.fiche.recolteDangerosite'), harvestDangerSchema.options.map((x) => ({ t: 'kv', k: libelleDeValeur(harvestDangerSchema, x), v: tr('codex.fiche.facteur', { n: r.facteurParDangerosite[x] }) }))),
          table(tr('codex.fiche.recolteSeuils'), harvestDangerSchema.options.map((x) => ({ t: 'kv', k: libelleDeValeur(harvestDangerSchema, x), v: tr('codex.fiche.recolteSeuil', { n: r.seuilParDangerosite[x] }) }))),
          table(tr('codex.fiche.recolteQuantite'), harvestSizeSchema.options.map((x) => ({ t: 'kv', k: libelleDeValeur(harvestSizeSchema, x), v: tr('codex.fiche.enc', { n: r.quantiteParTaille[x] }) }))),
          table(tr('codex.fiche.recolteConservation'), conservationSchema.options.map((x) => ({
            t: 'kv', k: libelleDeValeur(conservationSchema, x),
            v: [tr('codex.fiche.facteur', { n: r.facteurParConservation[x] }), ...(r.raretesVendables[x] ? [r.raretesVendables[x].map((y) => libelleDeValeur(harvestRaritySchema, y)).join(', ')] : [])].join(' · '),
          }))),
          table(tr('codex.fiche.recolteEvolution'), (['nonConservees', 'conservees'] as const).flatMap((x) => r.evolution[x].map((p) => ({
            t: 'kv' as const, k: tr(`codex.fiche.recolteEvolution.${x}`, { n: p.jours }), v: libelleDeValeur(etatDeRecolteSchema, p.etat),
          })))),
          chips(tr('codex.fiche.recolteMateriel'), r.conservation.materiel.map((id) => idRefRow('trappings', id, undefined, refLabelAuCatalogue('trappings', { id }, undefined, cat), cat))),
          table(tr('codex.fiche.recolteTestsDeConservation'), r.conservation.tests.map((x) => ({
            t: 'kv', k: skillInstanceLabel(x, cat), v: [DIFFICULTY_NAMES[x.difficulty], ...(x.trait ? [refLabelAuCatalogue('traits', x.trait, undefined, cat)] : []), ...(x.sauf ? [tr('codex.fiche.recolteSauf', { trait: refLabelAuCatalogue('traits', x.sauf, undefined, cat) })] : [])].join(' · '),
          }))),
          chips(tr('codex.fiche.recolteTests'), r.tests.map((x) => idRefRow('skills', x.id, x.spec, skillInstanceLabel(x, cat), cat))),
        ),
      }, cat)];
    },
  },
  drivingMishap: {
    ordre: 'livre', label: 'codex.fiche.accidentsDeConduiteDAttelage', group: 'tables', cluster: 'codex.fiche.voyageTerrestre', sourceRef: 'LDB 09',
    build: (_bibliotheque, cat) => {
      const tableau = cat['driving-mishap.json'];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof accidents>(tableau);
      return rangeesDe<typeof accidents>(tableau).map((e) => ({
        id: e.id, label: e.label, sub: bandeAuDe(de, e.min, e.max), desc: e.desc,
        meta: facts(fact(tr('codex.fiche.type'), libelleDeValeur(accidents.drivingMishapOutcomeSchema, e.issue))),
      }));
    },
  },
  dispersion: {
    ordre: 'livre', label: 'codex.fiche.dispersion', group: 'tables', sourceRef: 'LDB 14',
    build: (_bibliotheque, cat) => {
      const tableau = cat[dispersion.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof dispersion>(tableau);
      return rangeesDe<typeof dispersion>(tableau).map((e) => ({
        id: e.id, label: tr('codex.fiche.dispersionResultat', { n: fourchette(e.min, e.max, facesDuDe(de)) }), sub: bandeAuDe(de, e.min, e.max),
        meta: facts(
          fact(tr('codex.fiche.dispersionDepuis'), libelleDeValeur(dispersion.depuisSchema, e.depuis)),
          fact(tr('codex.fiche.dispersionDecalage'), `(${e.dx}, ${e.dy})`),
        ),
      }));
    },
  },
  tableauCapricieux: {
    ordre: 'livre', label: 'codex.fiche.capricieux', group: 'tables', sourceRef: 'MSRC 15',
    build: (_bibliotheque, cat) => {
      const tableau = cat[capricieux.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof capricieux>(tableau);
      return rangeesDe<typeof capricieux>(tableau).map((e) => ({
        id: e.id, label: tr('codex.fiche.capricieuxDR', { dr: avecSigne(e.dr) }), sub: bandeAuDe(de, e.min, e.max),
      }));
    },
  },
  reactionAuStatut: {
    ordre: 'livre', label: 'codex.fiche.reactionAuStatut', group: 'tables', sourceRef: 'LDB 08',
    build: (_bibliotheque, cat) => {
      const tableau = cat[reactionAuStatut.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof reactionAuStatut>(tableau);
      return rangeesDe<typeof reactionAuStatut>(tableau).map((e) => ({
        id: e.id, label: libelleDeValeur(reactionAuStatut.issueDeReactionSchema, e.issue), sub: bandeAuDe(de, e.min, e.max),
      }));
    },
  },
  drunkenness: {
    ordre: 'livre', label: 'codex.fiche.ivresseTableau', group: 'tables', sourceRef: 'LDB 09',
    build: (_bibliotheque, cat) => {
      const tableau = cat[ivresse.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof ivresse>(tableau);
      return rangeesDe<typeof ivresse>(tableau).map((e) => ({
        id: e.id, label: e.label, sub: bandeAuDe(de, e.min, e.max), desc: e.desc,
        meta: facts(fact(tr('codex.fiche.type'), libelleDeValeur(drunkennessOutcomeSchema, e.issue))),
        sections: sections(passiveSection(e.ops, tr('codex.fiche.effet'), cat)),
      }));
    },
  },
  encumbranceTiers: {
    ordre: 'livre', label: 'codex.fiche.surchargePaliersDEncombrement', group: 'tables', sourceRef: 'LDB 61, CRB 085',
    build: (_bibliotheque, cat) => collectionDuCatalogue('encumbranceTiers', cat).map((t) => depuisEnveloppe(t, {
      meta: facts(
        fact(tr('codex.fiche.penaliteDeMouvement'), t.immobile ? tr('codex.fiche.immobilise') : (t.movePenalty ? tr('codex.fiche.plancher2', { malus: t.movePenalty, plancher: t.moveFloor }) : tr('codex.fiche.aucune'))),
        fact(tr('codex.fiche.penaliteDAgilite'), !t.agilityPenalty ? null
          : t.agilityFloor == null ? String(t.agilityPenalty) : tr('codex.fiche.plancher2', { malus: -t.agilityPenalty, plancher: t.agilityFloor })),
        fact(tr('codex.fiche.fatigueDeVoyageEtatsExtenue'), t.travelFatigue || null),
      ),
    }, cat)),
  },
  riverNavigation: {
    label: 'codex.fiche.navigationFluvialeVentChavirageEchouage', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MSRC 7',
    build: (_bibliotheque, cat) => {
      const n = cat[fichierNavigationFluviale];
      if (!n) return [];
      const effectText = (e: RiverWindEffect): string => {
        const parts: string[] = [];
        if (e.pourcentage != null) parts.push(tr('codex.riviere.vitesse', { pct: avecSigne(e.pourcentage) }));
        if (e.derive) parts.push(tr('codex.riviere.derive'));
        if (e.louvoyage) parts.push(tr('codex.riviere.louvoyer'));
        if (e.risqueDeChavirage) parts.push(tr('codex.riviere.chavirage'));
        if (e.risqueDeGreement) parts.push(tr('codex.riviere.greement'));
        return parts.join(' · ') || '—';
      };
      return [{
        id: 'riverNavigation', label: tr('codex.fiche.navigationFluviale'), source: src(n.source, cat),
        meta: facts(
          fact(tr('codex.fiche.savoirVoiesFluviales'), montantAffiche({ dr: n.savoirVoiesFluvialesDR })),
          fact(tr('codex.fiche.difficulteDeBase'), libelleDeDifficulte(n.navBaseDifficulty, coeurDeLaPartie(cat))),
          fact(tr('codex.fiche.difficulteDeLouvoyer'), libelleDeDifficulte(n.tackDifficulty, coeurDeLaPartie(cat))),
        ),
        sections: sections(
          {
            title: tr('codex.fiche.forceDuVent', { die: formatDice(deDeLaTableTiree(n.windForces)) }), layout: 'list',
            rows: n.windForces.entries.map((f) => ({ t: 'kv', k: fourchette(f.min, f.max, facesDuDe(deDeLaTableTiree(n.windForces))), v: f.label } as CodexRow)),
          },
          {
            title: tr('codex.fiche.directionDuVentRelativeAu', { die: formatDice(deDeLaTableTiree(n.windDirections)) }), layout: 'list',
            rows: n.windDirections.entries.map((d) => ({ t: 'kv', k: fourchette(d.min, d.max, facesDuDe(deDeLaTableTiree(n.windDirections))), v: d.label } as CodexRow)),
          },
          {
            title: tr('codex.fiche.effetDuVentForceDirection'), layout: 'list',
            rows: n.windForces.entries.flatMap((f) => n.windDirections.entries.map((d) => ({
              t: 'kv', k: `${f.label} · ${d.label}`, v: effectText(f.effet[d.id]),
            } as CodexRow))),
          },
          sectionDeSurcharge(n.surcharge),
          {
            title: tr('codex.fiche.chavirageTresFortDeCote'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.retirerLaVoile'), v: libelleDeDifficulte(n.capsize.removeSailDifficulty, coeurDeLaPartie(cat)) } as CodexRow,
              { t: 'kv', k: tr('codex.fiche.redresserParRound'), v: tr('codex.fiche.cumulatifParEchec', { v: libelleDeDifficulte(n.capsize.rightDifficulty, coeurDeLaPartie(cat)), v2: Math.abs(n.capsize.rightCumulativePenalty) }) } as CodexRow,
            ],
          },
          {
            title: tr('codex.fiche.autresDangers'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.horsDeControle'), v: tr('codex.fiche.navigation', { navPenalty: n.horsDeControle.navPenalty }) } as CodexRow,
              { t: 'kv', k: tr('codex.fiche.sEchouer'), v: tr('codex.fiche.degatsDeCoque', { hullDamage: n.echouage.hullDamage }) } as CodexRow,
              { t: 'kv', k: tr('codex.fiche.reparationTemporaire'), v: tr('codex.fiche.difficulteBlessures', { v: libelleDeDifficulte(regle('fleuve-reparation-temporaire-reparation-difficulte', cat), coeurDeLaPartie(cat)), v2: formatDice(n.temporaryRepair.woundsPerRepair.dice) }) } as CodexRow,
            ],
          },
        ),
      }];
    },
  },

  airNavigation: {
    label: 'codex.fiche.navigationAerienne', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'EER 014',
    build: (_bibliotheque, cat) => {
      const n = cat[fichierNavigationAerienne];
      const fleuve = cat[fichierNavigationFluviale];
      if (!n || !fleuve) return [];
      const effet = (e: EffetDuVentEnVol): string => [
        ...(e.pourcentage != null ? [tr('codex.riviere.vitesse', { pct: avecSigne(e.pourcentage) })] : []),
        ...(e.louvoyage ? [tr('codex.air.louvoyer')] : []),
        ...(e.tempete ? [tr('codex.air.tempete')] : []),
      ].join(' · ') || '—';
      const difficulte = (d: Difficulty) => libelleDeDifficulte(d, coeurDeLaPartie(cat));
      return [{
        id: 'airNavigation', label: tr('codex.fiche.navigationAerienne'), source: src(n.source, cat),
        meta: facts(
          fact(tr('codex.fiche.difficulteDeLouvoyer'), difficulte(n.louvoyage.difficulty)),
          fact(tr('codex.air.decollageEtAtterrissage'), difficulte(n.decollageEtAtterrissage.difficulty)),
          fact(tr('codex.air.tenirLAir'), difficulte(n.tenirLAir.difficulty)),
          fact(tr('codex.air.guet'), difficulte(n.guet.difficulty)),
          fact(tr('codex.air.hauteAltitude'), tr('codex.air.charbonDAltitude', { enc: n.hauteAltitude.encParHeure, tranche: n.hauteAltitude.tranche, seuil: n.hauteAltitude.audelaDe })),
        ),
        sections: sections(
          {
            title: tr('codex.fiche.effetDuVentForceDirection'), layout: 'list',
            rows: fleuve.windForces.entries.flatMap((f) => fleuve.windDirections.entries.map((d) => ({
              t: 'kv', k: `${f.label} · ${d.label}`, v: effet(n.effects[f.id]?.[d.id] ?? {}),
            } as CodexRow))),
          },
          sectionDeSurcharge(n.surcharge),
        ),
      }];
    },
  },

  grapple: {
    label: 'codex.fiche.empoignadeMecanique', group: 'tables', sourceRef: 'LDB 14',
    build: (_bibliotheque, cat) => {
      const g = cat[fichierEmpoignade];
      if (!g) return [];
      return [{
        id: 'grapple', label: tr('codex.fiche.empoignadeMecaniqueGameop'),
        source: src(g.source, cat),
        sections: sections(
          passiveSection(g.init, tr('codex.fiche.aLaToucheEmpetre'), cat),
          passiveSection(g.win.degats, tr('codex.fiche.testOpposeGagneInfligerDesDegats'), cat),
          passiveSection(g.win.empetrer, tr('codex.fiche.testOpposeGagneEmpetrerDavantage'), cat),
          passiveSection(g.win.liberer, tr('codex.fiche.testOpposeGagneSeLiberer'), cat),
        ),
      }];
    },
  },
  tablesDeSites: {
    label: 'codex.fiche.tablesDeSites', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('tablesDeSites', cat).map((t) => ficheDeTableDeRefs(t, t, 'rangeesDeSite', cat)),
  },
  rangeesDeSite: {
    ordre: 'livre', label: 'codex.fiche.rangeesDeSite', group: 'tables',
    // Vue en LECTURE des rangées (`rangeesDesSites`), groupée par table. Édition = catégorie « Tables de sites » (source unique).
    build: (_bibliotheque, cat) => rangeesDesSites(cat).map(({ table, rangee }) => depuisEnveloppe({ ...rangee, source: table.source }, {
      group: table.label,
      sub: bandeAuDe(deDeLaTableTiree(table), rangee.min, rangee.max),
      sections: sections(chips(tr('codex.fiche.fouilles'), rangee.fouilles.map((id) => idRefRow('activities', id, undefined, undefined, cat)))),
    }, cat)),
  },
  imparfaites: {
    ordre: 'livre', label: 'codex.fiche.imparfaites', group: 'magie',
    build: (_bibliotheque, cat) => collectionDuCatalogue('imparfaites', cat).map((table) => {
      const fiche = ficheDeTableDeRefs(table, table, 'imparfaiteRows', cat);
      return {
        ...fiche,
        meta: facts(fact(tr('codex.fiche.graviteDeLaTable'), table.gravite && libelleDeValeur(graviteDuTirageSchema, table.gravite))),
        sections: sections(
          table.remplace ? {
            title: tr('codex.fiche.tablesRemplacees'), layout: 'list',
            rows: [
              ...table.remplace.tables.map((id): CodexRow => {
                const remplacee = garanti(entreeDe('imparfaites', id, cat), id, 'table d’Incantation Imparfaite remplacée');
                return { t: 'ref', category: 'imparfaites', id, label: remplacee.label, show: libelleDAuteur(remplacee, cat) };
              }),
              { t: 'kv', k: tr('codex.fiche.quand'), v: humanizeCondition(table.remplace.when, ETATS_DU_CODEX, false, cat) },
            ],
          } : null,
          ...(fiche.sections ?? []),
        ),
      };
    }),
  },
  imparfaiteRows: {
    ordre: 'livre', label: 'codex.fiche.imparfaiteRows', group: 'magie',
    // Vue en LECTURE des rangées de toutes les tables, une fiche chacune, groupées par leur table. Édition = catégorie
    // « Tables d’Incantations Imparfaites » (source unique).
    build: (_bibliotheque, cat) => collectionDuCatalogue('imparfaites', cat).flatMap((table) => table.entries.map((e) => miscastRowItem(e, table, cat))),
  },
  stakes: {
    // Enjeux des jets de cascade (#1117, collection #1681), groupés par cascade.
    label: 'codex.fiche.enjeuxDeJet', genre: 'codex.genre.enjeuxDeJet', group: 'tables', sourceRef: 'LDB 09/15/16/18/19/20/21/46/47/62/85 · AA 07 · MSRC 7 · MDG 09/12/13/14',
    build: (_bibliotheque, cat) => collectionDuCatalogue('stakes', cat).map((e) => depuisEnveloppe(e, {
      group: valeurFR(fichierEnjeux, 'cascade', e.cascade), desc: e.template, sections: sections(regleChips(e.rule, cat)),
    }, cat)),
  },

  especes: {
    label: 'codex.fiche.especes', genre: 'codex.genre.especes', group: 'personnage',
    build: (_bibliotheque, cat) => collectionDuCatalogue('species', cat).map((s) => depuisEnveloppe(s, {
      group: s.horsDeLaCreation ? collectionDuCatalogue('creatures', cat).find((c) => c.especeDeNaissance?.id === s.id)?.folder ?? undefined : documentDeRace(s.refChar, cat).groupe,
      meta: facts(fact(tr('codex.fiche.mouvement'), s.movement), fact(tr('codex.fiche.destin'), s.fate?.fate), fact(tr('codex.fiche.resilience'), s.fate?.resilience)),
      tabs: raceFicheTabs(s, cat),
    }, cat)),
  },
  especesCrb: {
    label: 'codex.fiche.especesCrb', genre: 'codex.genre.especesCrb', group: 'personnage',
    build: (_bibliotheque, cat) => collectionDuCatalogue('especesCrb', cat).map((e) => depuisEnveloppe(e, {
      meta: facts(fact(tr('codex.fiche.mouvement'), e.movement), fact(tr('codex.fiche.destin'), e.fate), fact(tr('codex.fiche.fortune'), e.fortune)),
      sections: sections(
        raceCharSection(e, cat),
        { title: tr('codex.fiche.languesCourantes'), layout: 'chips', rows: e.langues.map((a) => advancementRow('skills', a, cat)) },
        raceSkillSection(e, cat),
        raceTalentSection(e, cat),
      ),
    }, cat)),
  },
  careers: {
    // Les desc de Carrière (LDB 2) suivent la convention d'épigraphe WFRP : leurs couples
    // citation+attribution se rendent en carte-parchemin, à LEUR place dans le corps.
    label: 'codex.fiche.carrieres', genre: 'codex.genre.carrieres', group: 'personnage',
    build: (bibliotheque, cat) => collectionDuCatalogue('careers', cat).map((c) => {
      const levels = levelsForCareer(c.id, cat);
      const className = libelleOuAbsence(entreeDe('classes', c.class.id, cat), 'classe', c.class.id);
      // Les échelons réunis en UN onglet « Progression », chacun suivi de ses alternatifs.
      const levelSections: CodexSection[] = entreesDeNiveau(c.id, cat).map((lv) => ({
        title: tr('codex.fiche.niveau', { level: lv.niveau, label: lv.label, status: libelleDuStatut(lv.statut) }),
        layout: 'chips' as const,
        rows: [
          // Les Caractéristiques avancées sont des IDS (`CharKey` = id de `characteristics.json`) :
          // elles sortent en rangées de référence, jamais en phrase jointe re-appariée par libellé.
          ...(lv.characteristics.length ? [{ t: 'sub', label: tr('codex.fiche.caracteristiquesAvancees') } as CodexRow, ...charRefRows(lv.characteristics)] : []),
          ...(lv.skills.length ? [{ t: 'sub', label: tr('codex.fiche.competences') } as CodexRow, ...lv.skills.map((a) => advancementRow('skills', a, cat))] : []),
          ...(lv.talents.length ? [{ t: 'sub', label: tr('codex.fiche.talents') } as CodexRow, ...lv.talents.map((a) => advancementRow('talents', a, cat))] : []),
          ...(lv.traits?.length ? [{ t: 'sub', label: tr('codex.fiche.traits') } as CodexRow, ...lv.traits.map((id) => idRefRow('traits', id, undefined, undefined, cat))] : []),
          ...(lv.trappings.length ? [{ t: 'sub', label: tr('codex.fiche.possessions') } as CodexRow, ...trappingRefRows(lv.trappings, cat)] : []),
          ...(lv.possessionsRequises ? [{ t: 'sub', label: tr('codex.fiche.possessionsRequises') } as CodexRow, ...trappingRefRows(possessionsRequisesDe(lv), cat)] : []),
        ],
      }));
      return depuisEnveloppe(c, {
        sub: className, group: className,
        // Faits-clés en en-tête (comme les Races portent M/Destin/Résilience) : Classe + fourchette de Statut social.
        meta: facts(fact(tr('codex.fiche.classe'), className), fact(tr('codex.fiche.statut'), careerStatusRange(levels))),
        tabs: [
          ...(levelSections.length ? [{ title: tr('codex.fiche.progression'), sections: levelSections }] : []),
          ...reverseSections('careers', c.id, bibliotheque, cat).map((s) => ({ title: s.title, sections: [s] })), // Races y accédant
        ],
      }, cat);
    }),
  },
  characteristics: {
    ordre: 'livre', label: 'codex.fiche.caracteristiques', genre: 'codex.genre.caracteristiques', group: 'personnage',
    build: (bibliotheque, cat) => collectionDuCatalogue('characteristics', cat).map((c) => depuisEnveloppe(c, {
      sub: c.nature === 'roll' || c.nature === 'mv' ? tr('codex.fiche.caracteristique') : undefined,
      // LDB 05 l.406
      meta: c.nature === 'roll' ? facts(fact(tr('codex.fiche.bonus'), tr('codex.fiche.chiffreDesDizaines'))) : undefined,
      sections: sections(
        c.options?.length
          ? {
            title: tr('codex.fiche.depenses'), layout: 'list' as const,
            // Les dépenses qui adressent le même passage (`descRef`) le rendent une fois, sous le dernier de leurs libellés.
            rows: c.options.flatMap((o, i, toutes) => [{ t: 'sub', label: o.label } as CodexRow,
              ...(toutes[i + 1]?.desc === o.desc ? [] : [{ t: 'text', text: optionBody(o), porteur: { chemin: `options[${i}].desc` } } as CodexRow])]),
          }
          : null,
        ...reverseSections('characteristics', c.id, bibliotheque, cat),
      ),
    }, cat)),
  },
  classes: {
    label: 'codex.fiche.classes', genre: 'codex.genre.classes', group: 'personnage',
    build: (bibliotheque, cat) => collectionDuCatalogue('classes', cat).map((c) => depuisEnveloppe(c, {
      sections: sections(trappingChips(tr('codex.fiche.possessionsDeDepart'), c.trappings, cat), ...reverseSections('classes', c.id, bibliotheque, cat)),
    }, cat)),
  },
  stars: {
    label: 'codex.fiche.etoiles', genre: 'codex.genre.etoiles', group: 'personnage',
    build: (_bibliotheque, cat) => collectionDuCatalogue('stars', cat).map((s) => {
      const r = rangeeDuSigne(s, cat);
      return depuisEnveloppe({ ...s, desc: r.desc }, {
        sub: r.signe,
        meta: facts(fact(tr('codex.fiche.dates'), r.dates), fact(tr('codex.fiche.dieu'), r.dieux), fact(tr('codex.fiche.ascendant'), r.ascendant)),
        sections: sections(passiveSection(s.ops, tr('codex.fiche.effetDuSigne'), cat)),
      }, cat);
    }),
  },
  optionsDeCreation: {
    label: 'codex.fiche.optionsDeCreation', genre: 'codex.genre.optionsDeCreation', group: 'personnage',
    build: (_bibliotheque, cat) => collectionDuCatalogue('optionsDeCreation', cat).map((o) => {
      const condition = (when: Parameters<typeof humanizeCondition>[0] | undefined) => (when ? humanizeCondition(when, ETATS_DU_CODEX, false, cat) : tr('codex.fiche.sinon'));
      const { augmentations, acces } = o;
      return depuisEnveloppe(o, {
        sub: condition(o.when),
        meta: facts(
          fact(tr('codex.fiche.regleRequise'), o.gatedByRule ? refLabelAuCatalogue('reglesOptionnelles', o.gatedByRule, undefined, cat) : null),
          fact(tr('codex.fiche.augmentationsParRangee'), augmentations ? tr('codex.fiche.augmentationsParRangee.v', augmentations) : null),
          fact(tr('codex.fiche.priseEnJeu'), o.enJeu ? tr('codex.fiche.priseEnJeu.v') : null),
        ),
        sections: sections(
          acces && {
            title: tr('codex.fiche.jetDAcces'), layout: 'list',
            rows: [
              ...acces.chances.map((c): CodexRow => ({ t: 'kv', k: condition(c.when), v: tr('codex.fiche.pourcentage', { pct: c.pct }) })),
              ...(acces.libreSous ? [{ t: 'kv', k: tr('codex.fiche.libreSous'), v: refLabelAuCatalogue('reglesOptionnelles', acces.libreSous, undefined, cat) } as CodexRow] : []),
            ],
          },
          ...o.rangees.map((r): CodexSection => ({
            title: r.label, layout: 'list',
            rows: [
              ...(r.age ? [{ t: 'kv', k: tr('codex.fiche.age'), v: join(fourchette(r.age.min, r.age.max), r.age.de ? formatDice(r.age.de) : null) } as CodexRow] : []),
              ...opRows([...(r.ops ?? [])], undefined, cat),
              ...(r.aLaCreation ?? []).flatMap((b, i): CodexRow[] => [{ t: 'sub', label: b.when || i ? condition(b.when) : tr('codex.fiche.aLaCreation') }, ...opRows([...b.ops], undefined, cat)]),
              ...(r.reserves?.supplementairesAuPlus === undefined ? [] : [{ t: 'kv', k: tr('codex.fiche.pointsSupplementairesAuPlus'), v: String(r.reserves.supplementairesAuPlus) } as CodexRow]),
              ...(r.reserves?.sansSupplementaire ? [{ t: 'sub', label: tr('codex.fiche.sansPointsSupplementaires') } as CodexRow, ...opRows([...r.reserves.sansSupplementaire], undefined, cat)] : []),
              ...(r.reserves?.plafond === undefined ? [] : [{ t: 'kv', k: tr('codex.fiche.plafondDesReserves'), v: String(r.reserves.plafond) } as CodexRow]),
            ],
          })),
        ),
      }, cat);
    }),
  },
  motivations: {
    label: 'codex.fiche.motivations', genre: 'codex.genre.motivations', group: 'personnage',
    // Les actes où le jeu la reconnaît et ce que chacun rend (la règle `motivation`), puis ce qui la nomme. LDB 17 l.79-83
    build: (bibliotheque, cat) => {
      const regle = entreeDe('regles', 'motivation', cat)?.acteReconnu;
      return collectionDuCatalogue('motivations', cat).map((m) => depuisEnveloppe(m, {
        sections: sections({
          title: tr('codex.fiche.actesReconnus'),
          rows: regle ? [
            ...m.reconnue.map((acte) => ({ t: 'kv' as const, k: acte.label, v: tr(acte.parLieu ? 'codex.fiche.acteReconnuParLieu' : 'codex.fiche.acteReconnu', { n: regle.determination }) })),
            idRefRow('regles', 'motivation', undefined, undefined, cat),
          ] : [],
        }, ...reverseSections('motivations', m.id, bibliotheque, cat)),
      }, cat));
    },
  },
  sortesDAmbition: {
    label: 'codex.fiche.sortesDAmbition', genre: 'codex.genre.sortesDAmbition', group: 'personnage',
    // Qui la porte, sa place, son Trait et ce qu'elle rapporte sous le cœur de la partie. LDB 05 l.793-841 ;
    // CRB 017 l.13-25, l.68-70 ; DPG 22 l.7-73 ; DPG 21 l.39-49
    build: (bibliotheque, cat) => collectionDuCatalogue('sortesDAmbition', cat).map((s) => {
      const c = s.coeurs[coeurDeLaPartie(cat)];
      return depuisEnveloppe(s, {
        meta: facts(
          fact(tr('codex.fiche.ambition.porteur'), c?.when && humanizeCondition(c.when, ETATS_DU_CODEX, false, cat)),
          fact(tr('codex.fiche.ambition.auDepart'), c?.places?.auDepart),
          fact(tr('codex.fiche.ambition.parSeance'), c?.places?.parSeance),
          fact(tr('codex.fiche.ambition.auDela'), c?.places?.auDela === undefined ? undefined : tr('carnet.cout.chance', { n: c.places.auDela, s: pluriel(c.places.auDela) })),
          fact(tr('codex.fiche.ambition.tenace'), c?.tenace && tr('codex.fiche.ambition.tenace.valeur')),
          fact(tr('codex.fiche.ambition.retraite'), c?.retraite && tr('codex.fiche.ambition.retraite.valeur')),
          fact(tr('codex.fiche.ambition.retenueAuDeces'), c?.retenueAuDeces === undefined ? undefined : tr('codex.fiche.ambition.retenueAuDeces.valeur', { px: c.retenueAuDeces })),
          fact(tr('codex.fiche.ambition.commune'), c?.commune && tr('codex.fiche.ambition.commune.valeur')),
          fact(tr('codex.fiche.ambition.reprise'), c?.repriseParUnParent && tr('codex.fiche.ambition.reprise.valeur')),
        ),
        sections: sections({
          title: tr('codex.fiche.rapporte'),
          rows: c ? [
            ...(c.auProgres ? [{ t: 'sub' as const, label: tr('carnet.progres') }, ...opRows(c.auProgres, undefined, cat)] : []),
            { t: 'sub' as const, label: tr('carnet.accomplissement') }, ...opRows(c.auSolde, undefined, cat),
          ] : [],
        }, {
          title: tr('codex.fiche.ambition.tantQuElleCourt'),
          rows: c ? [
            ...(c.tantQuElleCourt ? [idRefRow(entreeDe('psychologies', c.tantQuElleCourt.trait.id, cat) ? 'psychologies' : 'traits', c.tantQuElleCourt.trait.id, undefined, undefined, cat)] : []),
            ...(c.aLaPlaceDe ? [{ t: 'sub' as const, label: tr('codex.fiche.aLaPlaceDe') }, idRefRow('sortesDAmbition', c.aLaPlaceDe.id, undefined, undefined, cat)] : []),
            ...(c.deLaSorte ? [{ t: 'sub' as const, label: tr('codex.fiche.ambition.deLaSorte') }, idRefRow('sortesDAmbition', c.deLaSorte.id, undefined, undefined, cat)] : []),
            ...(c.talents ? [{ t: 'sub' as const, label: tr('codex.fiche.ambition.talents') }, ...c.talents.map(({ talent, victoire: { px, pxSurUneTribu } }) => idRefRow('talents', talent.id, undefined,
              pxSurUneTribu === undefined ? tr('codex.fiche.ambition.talents.victoire', { px }) : tr('codex.fiche.ambition.talents.victoireSurUneTribu', { px, tribu: pxSurUneTribu }), cat))] : []),
            ...(c.exclusiveDe ? [{ t: 'sub' as const, label: tr('codex.fiche.ambition.jamaisAvec') }, ...c.exclusiveDe.map((id) => idRefRow('sortesDAmbition', id, undefined, undefined, cat))] : []),
          ] : [],
        }, {
          title: tr('codex.fiche.ambition.exemples'),
          rows: (s.exemples ?? []).map((e) => ({ t: 'kv' as const, k: e.titre, v: e.etapes.map((x) => x.desc).join(' ') })),
        }, ...reverseSections('sortesDAmbition', s.id, bibliotheque, cat)),
      }, cat);
    }),
  },
  skills: {
    label: 'codex.fiche.competences', genre: 'codex.genre.competences', group: 'competences',
    build: (bibliotheque, cat) => collectionDuCatalogue('skills', cat).map((s) => depuisEnveloppe(s, {
      sub: join(CHAR_LABELS[s.characteristic], valeurFR(fichierCompetences, 'acces', s.acces)),
      meta: facts(fact(tr('codex.fiche.caracteristique'), CHAR_LABELS[s.characteristic]), fact(tr('codex.fiche.acces'), valeurFR(fichierCompetences, 'acces', s.acces)), fact(tr('codex.fiche.specialisations'), specsFact('skills', s, cat))),
      sections: sections(...reverseSections('skills', s.id, bibliotheque, cat)),
    }, cat)),
  },
  talents: {
    label: 'codex.fiche.talents', genre: 'codex.genre.talents', group: 'competences',
    build: (bibliotheque, cat) => collectionDuCatalogue('talents', cat).map((e) => depuisEnveloppe(e, {
      meta: facts(fact(tr('codex.fiche.max'), talentMaxLabel(e.max)), testDuTalent(ligneTestsEnVigueur(e, cat), cat), fact(tr('codex.fiche.specialisations'), specsFact('talents', e, cat))),
      sections: sections(
        careerGrantSection(e.passive, undefined, cat),
        // `talentPassiveMods` répète les ops par niveau ; celle qui n'a aucun paramètre n'a rien à cumuler.
        passiveSection(e.passive, e.max !== 1 && e.passive?.some((o) => Object.keys(o).length > 1) ? tr('codex.describe.modificateursPassifsParNiveau') : undefined, cat),
        ...(e.passiveParSpec ?? []).map((p) => passiveSection(p.passive, p.specs.map((s) => specLabel('talents', e.id, s, cat)).join(', '), cat)),
        passiveSection(e.aura && [{ op: 'aura', ...e.aura }], tr('codex.fiche.aura'), cat),
        effectsSection(e.effects, ETATS_DU_CODEX, tr('codex.fiche.effetsDeclenches'), cat),
        surincantationSection(e.surincantation?.groupes, ETATS_DU_CODEX, cat),
        ...reverseSections('talents', e.id, bibliotheque, cat),
      ),
    }, cat)),
  },
  axes: {
    label: 'codex.fiche.axesDeForces', genre: 'codex.genre.axesDeForces', group: 'competences',
    build: (_bibliotheque, cat) => collectionDuCatalogue('axes', cat).map((a) => depuisEnveloppe(a, {
      meta: facts(fact(tr('codex.fiche.portee'), a.core ? tr('codex.fiche.socleDeBase') : tr('codex.fiche.axeDeScenario'))),
      sections: sections(
        a.skills?.length ? { title: tr('codex.fiche.competences'), layout: 'chips', rows: a.skills.map((r) => idRefRow('skills', r.id, r.spec, undefined, cat)) } : null,
        a.talents?.length ? { title: tr('codex.fiche.talents'), layout: 'chips', rows: a.talents.map((r) => idRefRow('talents', r.id, r.spec, undefined, cat)) } : null,
      ),
    }, cat)),
  },
  trappings: {
    label: 'codex.fiche.possessions', genre: 'codex.genre.possessions', group: 'equipement',
    build: (bibliotheque, cat) => collectionDuCatalogue('trappings', cat).map((t: TrappingData) => {
      // Capacités FONCTIONNELLES (canal `capabilities`, lu PAR ID — ≠ nom FR) + arme dérivée tant qu'équipée.
      const caps = t.capabilities;
      const props = [
        caps?.weatherProtection ? tr('codex.fiche.protegeDesIntemperies') : null,
        caps?.isShelter ? tr('codex.fiche.abriDeCampement') : null,
        caps?.isRations ? tr('codex.fiche.rationDeVoyage') : null,
        caps?.isGrimoire ? tr('codex.fiche.grimoireLectureDeSorts') : null,
        t.traverse ? tr('codex.fiche.traverseUneFile') : null, // EW 19 l.58
        caps?.preventForcedDrop ? tr('codex.fiche.empecheLeLacherForceGanteletVerrouille') : null,
        t.derivedWeapon ? tr('codex.fiche.armeDerivee', { label: t.derivedWeapon.label, v: damageString(t.derivedWeapon.damage) }) : null,
      ].filter(Boolean) as string[];
      // Allonge = mêlée, Portée = distance (LDB 62). Tir/munition : « Portée 50 m » (fixe) / « BF×3 m » (jet)
      // sinon le modificateur de munition (« Portée ×½ », `ammoRangeModLabel`) ; jamais « Allonge 50 ».
      const reachFact = (t.categorie === 'distance' || t.categorie === 'ammunition')
        ? fact(tr('codex.fiche.portee'), rangeSpecLabel(t.range) ?? ammoRangeModLabel(t.ammoRangeMod))
        : fact(tr('codex.fiche.allonge'), t.reach);
      const auChoix = t.qualitesAuChoix ?? [];
      const fixes = resolveQualities({ qualities: t.qualities.filter((q) => !auChoix.includes(q.id)), removedQualities: t.removedQualities, subType: t.subType?.id }, cat);
      return depuisEnveloppe(t, {
        sub: join(libelleDeValeur(trappingCategorieSchema, t.categorie), weaponGroupLabel(groupeDeLArme(t, cat), cat) || undefined),
        meta: facts(fact(tr('codex.fiche.prix'), priceLabel(prixDeLaFiche(t, 1, cat) ?? t.price)), fact(tr('codex.fiche.enc2'), typeof t.enc === 'number' ? Math.max(0, encDeLObjet({ enc: t.enc, qualities: t.qualities }, cat)) : t.enc), fact(tr('codex.fiche.disponibilite'), t.availability && libelleDeValeur(availabilitySchema, t.availability)), fact(tr('codex.fiche.emplacement'), t.localisation), fact(tr('codex.fiche.degats'), damageFact(t, cat)), fact('PA', t.pa), reachFact,
          fact(tr('codex.fiche.clientele'), t.clientele && tr('codex.fiche.clienteleTrouvee', { difficulte: libelleDeValeur(difficultySchema, t.clientele.difficulty), partout: t.clientele.partout ? tr('codex.fiche.clientelePartout') : '' })),
          fact(tr('codex.fiche.sousLaFlottaison'), t.sousLaFlottaison && refLabelAuCatalogue('localisationsDeCoque', t.sousLaFlottaison, undefined, cat))),
        sections: sections(
          chips(tr('codex.fiche.qualites'), fixes.map((r) => idRefRow('qualities', r.id, undefined, qualityRefLabel(r.instance, cat), cat))),
          chips(tr('codex.fiche.incidentsDeTir'), (t.incidentDeTir?.table.entries ?? []).map(({ id }) => idRefRow('issuesDIncidentDeTir', id, undefined, undefined, cat))), // DPG 30 l.161-167
          atoutsAuChoixSection(t, cat),
          outillageSection(t.outillage, cat),
          chips(tr('codex.fiche.modsDOuvrage'), (t.modsDOuvrage ?? []).map(({ skill: { id }, value: valeur }) => idRefRow('skills', id, undefined, `${refLabelAuCatalogue('skills', { id }, undefined, cat)} ${avecSigne(valeur)}`, cat))),
          props.length ? { title: tr('codex.fiche.proprietes'), layout: 'list', rows: [{ t: 'text', text: props.join(' · ') }] } : null,
          prixParSujetSection(t, cat),
          passiveSection([...(t.passive ?? []), ...(t.passifDArme ?? [])], undefined, cat),
          effectsSection(t.effects, ETATS_DU_CODEX, tr('codex.fiche.effetsDeclenches'), cat),
          ...reverseSections('trappings', t.id, bibliotheque, cat),
        ),
      }, cat);
    }),
  },
  etatsDObjet: {
    label: 'codex.fiche.etatsDObjet', genre: 'codex.genre.etatsDObjet', group: 'equipement',
    build: (_bibliotheque, cat) => collectionDuCatalogue('etatsDObjet', cat).map((e) => depuisEnveloppe(e, {
      sub: join(e.passager && tr('codex.fiche.etatPassager'), e.sansMaladie && tr('codex.fiche.etatSansMaladie'), e.aLAbri && tr('codex.fiche.etatALAbri')),
      sections: sections(
        spellFlowSection(e.repas, ETATS_DU_CODEX, tr('codex.fiche.etatAuRepas'), cat),
        chips(tr('codex.fiche.etatEmpeche'), (e.empeche ?? []).map((id) => idRefRow('etatsDObjet', id, undefined, undefined, cat))),
      ),
    }, cat)),
  },
  siegeEngines: {
    label: 'codex.fiche.enginsDeSiege', genre: 'codex.genre.enginsDeSiege', group: 'equipement',
    build: (bibliotheque, cat) => collectionDuCatalogue('siegeEngines', cat).map((t) => depuisEnveloppe(t, {
      label: libelleDUnEnginAuCodex(t.id, cat),
      sub: join(libelleDeValeur(trappingCategorieSchema, t.categorie), weaponGroupLabel(t.weaponGroup?.id, cat) || undefined),
      meta: facts(
        fact(tr('codex.fiche.prix'), priceLabel(t.price)), fact(tr('codex.fiche.enc2'), t.enc), fact(tr('codex.fiche.disponibilite'), t.availability && libelleDeValeur(availabilitySchema, t.availability)),
        fact(tr('codex.fiche.degats'), damageFact(t, cat)),
        t.categorie === 'melee'
          ? fact(tr('codex.fiche.allonge'), t.reach)
          : fact(tr('codex.fiche.portee'), rangeSpecLabel(t.range)),
        fact(tr('codex.fiche.sousLEau'), t.sousLEau && tr('codex.fiche.sousLEau.oui')), // DPG 30 l.115
      ),
      sections: sections(
        chips(tr('codex.fiche.qualites'), rangeesDeQualites(t.qualities.filter((q) => !t.qualitesAuChoix?.includes(q.id)), cat)),
        atoutsAuChoixSection(t, cat),
        chips(tr('codex.fiche.manoeuvres'), t.manoeuvre ? [idRefRow('maneuvers', t.manoeuvre.id, undefined, undefined, cat)] : []),
        ...reverseSections('siegeEngines', t.id, bibliotheque, cat),
      ),
    }, cat)),
  },
  weaponGroups: {
    label: 'codex.fiche.groupesDObjet', genre: 'codex.genre.groupesDObjet', group: 'equipement',
    // CRB 086 l.73-78 ; LDB 23 l.76 ; #6163
    build: (bibliotheque, cat) => {
      const groupes = collectionDuCatalogue('weaponGroups', cat);
      return groupes.filter((g) => groupeLuSous(g.id, cat) === g.id).map((g) => depuisEnveloppe(g, {
        sub: valeurFR(fichierGroupesDArmes, 'kind', garanti(entreeDuCoeurDe('weaponGroups', g.id, cat), g.id, 'groupe d’armes').kind),
        sections: sections(chips(tr('codex.fiche.metiers'), metierRows(g.metiers ?? [], cat)), ...reverseSections('weaponGroups', groupes.filter((h) => groupeLuSous(h.id, cat) === g.id).map((h) => h.id), bibliotheque, cat)),
      }, cat));
    },
  },
  artefacts: {
    label: 'codex.fiche.artefacts', genre: 'codex.genre.artefacts', group: 'equipement',
    // ADE II 04 l.25-36
    build: (bibliotheque, cat) => collectionDuCatalogue('artefacts', cat).map((a) => depuisEnveloppe(a, {
      meta: facts(
        fact(tr('codex.fiche.coutDeFabrication'), a.cout
          ? tr(a.cout.parCapacite ? 'codex.fiche.coutMultiplieParCapacite' : 'codex.fiche.coutMultiplie', { base: libelleDeValeur(baseDeCoutSchema, a.cout.base), facteur: a.cout.facteur })
          : null),
        fact(tr('codex.fiche.tempsDeCreation'), a.semaines ? tr('codex.fiche.semainesDeCreation', { n: a.semaines, s: pluriel(a.semaines) }) : null),
        fact(tr('codex.fiche.unites'), a.unites),
        fact(tr('codex.fiche.rayonDeRune'), a.runique?.radiusM ? tr('codex.fiche.rayonDeRune.valeur', { m: a.runique.radiusM }) : null),
        fact(tr('codex.fiche.disponibilite'), a.availability && libelleDeValeur(availabilitySchema, a.availability)),
        fact(tr('codex.fiche.possessionsCouvertes'), [...(a.categories ?? []).map((c) => libelleDeValeur(trappingCategorieSchema, c)), ...(a.shield ? [tr('codex.fiche.bouclier')] : [])].join(', ') || null),
      ),
      sections: sections(
        ...supportsDeLaForme(a, cat),
        chips(tr('codex.fiche.supportsAuRayonDouble'), rangeesDeSupports({ objets: a.runique?.supportsAuRayonDouble }, cat)),
        ...reverseSections('artefacts', a.id, bibliotheque, cat),
      ),
    }, cat)),
  },
  astres: {
    label: 'codex.fiche.astres', genre: 'codex.genre.astres', group: 'equipement',
    // ADE II 04 l.167
    build: (bibliotheque, cat) => collectionDuCatalogue('astres', cat).map((a) => depuisEnveloppe(a, {
      meta: facts(fact(tr('codex.fiche.astreVisible'), tr(a.deNuit ? 'codex.fiche.astreVisible.nuit' : 'codex.fiche.astreVisible.jour'))),
      sections: sections(...reverseSections('astres', a.id, bibliotheque, cat)),
    }, cat)),
  },
  qualities: {
    label: 'codex.fiche.qualites', genre: 'codex.genre.qualites', group: 'equipement',
    build: (bibliotheque, cat) => collectionDuCatalogue('qualities', cat).map((q) => {
      const degats = conditionalDamageNote({ qualities: [{ id: q.id }] }, cat);
      return depuisEnveloppe(q, {
        sub: join(
          refLabelAuCatalogue('qualityTypes', { id: q.polarite }, undefined, cat),
          q.subType ? refLabelAuCatalogue('qualitySubtypes', { id: q.subType }, undefined, cat) : '',
          traitArgSkeleton({ specsSource: q.specsSource }) ?? '',
        ),
        meta: facts(
          fact(tr('codex.fiche.drDeGravure'), q.rune ? q.rune.dr ?? tr('codex.fiche.drDeGravure.aucun') : null),
          fact(tr('codex.fiche.runeMajeure'), q.rune?.majeure ? tr('codex.fiche.runeMajeure.une') : null),
          fact(tr('codex.fiche.agit'), q.agit ? libelleDeValeur(porteeDeLaQualiteSchema, q.agit) : null),
          fact(tr('codex.fiche.magieSi'), q.magieSi ? humanizeCondition(q.magieSi, [], false, cat) : null),
          fact(tr('codex.fiche.matiereDOuvrage'), q.matiere ? tr(q.matiere.objet ? 'codex.fiche.matiereDOuvrage.objet' : 'codex.fiche.matiereDOuvrage.valeur', {
            objet: q.matiere.objet ? refLabelAuCatalogue('trappings', q.matiere.objet, undefined, cat) : '',
            creatures: (q.matiere.creatures ?? []).map((id) => refLabelAuCatalogue('creatures', { id }, undefined, cat)).join(', '),
            prix: q.matiere.prixParEnc ? ` (${formatMoney(q.matiere.prixParEnc)})` : '',
          }) + (q.matiere.dr ? tr('codex.fiche.matiereDOuvrage.dr', { dr: avecSigne(q.matiere.dr) }) : '') : null),
          fact(tr('codex.fiche.entretien'), q.entretien ? tr('codex.fiche.entretien.blessures', { n: q.entretien.blessures, reprise: q.entretien.reprise }) : null),
          fact(tr('codex.fiche.grief'), q.grief ? tr(q.grief.sauf ? 'codex.fiche.grief.sauf' : 'codex.fiche.grief.peuple', { peuple: refLabelAuCatalogue('groups', q.grief.peuple, undefined, cat), visite: refLabelAuCatalogue('effectTables', q.grief.visite, undefined, cat), sauf: (q.grief.sauf ?? []).map((s) => refLabelAuCatalogue('qualities', { id: s }, undefined, cat)).join(', ') }) : null),
        ),
        sections: sections(
          ...(q.rune ? (q.artefacts ?? []).flatMap((id) => supportsDeLaForme(entreeDe('artefacts', id, cat), cat)) : []),
          chips(tr('codex.fiche.qualitesConferees'), rangeesDeQualites(q.confere, cat)),
          passiveSection(q.passive, undefined, cat),
          degats ? { title: tr('codex.fiche.degats'), layout: 'list', rows: [{ t: 'text', text: degats }] } : null,
          ...(q.selonLObjet ?? []).flatMap((c) => {
            const objet = [...(c.type ? [libelleDeValeur(genreDArmeSchema, c.type)] : []), ...(c.groupes ?? []).map((g) => weaponGroupLabel(g, cat)), ...(c.exemplaires ? [tr('codex.fiche.selonLObjet.exemplaires', { n: c.exemplaires })] : []), ...(c.exemplairesMax ? [tr('codex.fiche.selonLObjet.exemplairesMax', { n: c.exemplairesMax })] : [])].join(', ');
            return [
              chips(tr('codex.fiche.qualitesConfereesSelonLObjet', { objet }), rangeesDeQualites(c.confere, cat)),
              chips(tr('codex.fiche.qualitesRetireesSelonLObjet', { objet }), rangeesDeQualites(c.remove?.map((id) => ({ id })), cat)),
              passiveSection(c.passive, tr('codex.fiche.modificateurs2', { v: objet }), cat),
              effectsSection(c.effects, ETATS_DU_CODEX, tr('codex.fiche.effetsDeclenchesSelonLObjet', { objet }), cat),
            ];
          }),
          effectsSection(q.effects, ETATS_DU_CODEX, tr('codex.fiche.effetsDeclenches'), cat),
          ...reverseSections('qualities', q.id, bibliotheque, cat),
        ),
      }, cat);
    }),
  },
  etats: {
    label: 'codex.fiche.etats', genre: 'codex.genre.etats', group: 'effets',
    build: (bibliotheque, cat) => collectionDuCatalogue('etats', cat).map((e) => depuisEnveloppe(e, {
      sections: sections(...reverseSections('etats', e.id, bibliotheque, cat)),
    }, cat)),
  },
  maladies: {
    label: 'codex.fiche.maladies', genre: 'codex.genre.maladies', group: 'effets',
    build: (_bibliotheque, cat) => collectionDuCatalogue('maladies', cat).map((m) => depuisEnveloppe(m, {
      sub: m.symptoms.map((s) => refLabelAuCatalogue('symptoms', { id: s.symptom }, undefined, cat)).join(', '),
      meta: facts(
        fact(tr('codex.fiche.contraction'), m.contractDifficulty ? epreuveDite(sujetDeContraction(m.id, cat), m.contractDifficulty, cat) : null),
        fact(tr('codex.fiche.epreuveTiree'), m.epreuveTiree?.entries.map((r) => tr('codex.fiche.rangeeDEpreuve', {
          tirage: fourchette(r.min, r.max), epreuve: epreuveDite(r.test, r.test.difficulty, cat),
        })).join(' ; ') ?? null),
        fact(tr('codex.fiche.incubation'), formatDiseaseTime(m.incubation)),
        fact(tr('codex.fiche.duree'), formatDiseaseTime(m.duration)),
        fact(tr('codex.fiche.traitement'), m.traitement ? [refLabelAuCatalogue('skills', { id: HEAL_SKILL }, undefined, cat), libelleDeDifficulte(m.traitement, coeurDeLaPartie(cat))].join(' ') : null),
        fact(tr('codex.fiche.neToucheQue'), m.neToucheQue ? humanizeCondition(m.neToucheQue, [], false, cat) : null),
        fact(tr('codex.fiche.epargne'), m.epargne ? humanizeCondition(m.epargne, [], false, cat) : null),
        fact(tr('codex.fiche.prolongations'), m.prolongations?.map((p) => tr('codex.fiche.prolongation', {
          n: p.fois, ops: p.ops.map((o) => humanizeOp(o, cat)).join(', '),
        })).join(' ; ') ?? null),
        fact(tr('codex.fiche.phasesSuivantes'), m.suite?.map((p) => tr('codex.fiche.phase', {
          symptomes: p.symptoms.map((id) => refLabelAuCatalogue('symptoms', { id }, undefined, cat)).join(', '),
          duree: formatDiseaseTime(p.duration),
        })).join(' ; ') ?? null),
      ),
      sections: sections(...[
        { titre: tr('codex.fiche.symptomes'), symptoms: m.symptoms },
        ...(m.selonLePorteur ?? []).map((r) => ({
          titre: tr('codex.fiche.symptomesChez', { porteur: humanizeCondition(r.porteur, [], false, cat), contraction: libelleDeDifficulte(r.contractDifficulty, coeurDeLaPartie(cat)) }),
          symptoms: r.symptoms,
        })),
      ].map(({ titre, symptoms }) => ({
        title: titre, layout: 'list' as const,
        rows: symptoms.map((s) => ({
          // `spec` = localisation/précision imprimée de l'instance (« Gonflement (Visage et tête) », EDO 11 l.119).
          t: 'kv', k: `${refLabelAuCatalogue('symptoms', { id: s.symptom }, undefined, cat)}${s.spec ? ` (${s.spec})` : ''}`,
          v: [s.gravite ? libelleDeValeur(symptomSeveritySchema, s.gravite) : null, s.difficulty ? tr('codex.fiche.test2', { v: libelleDeDifficulte(s.difficulty, coeurDeLaPartie(cat)) }) : null, s.epargne ? tr('codex.fiche.epargneDe', { v: humanizeCondition(s.epargne, [], false, cat) }) : null].filter(Boolean).join(' · ') || '—',
        } as CodexRow)),
      }))),
    }, cat)),
  },
  symptoms: {
    label: 'codex.fiche.symptomes', genre: 'codex.genre.symptomes', group: 'effets',
    build: (_bibliotheque, cat) => collectionDuCatalogue('symptoms', cat).map((s) => depuisEnveloppe(s, {
      sections: sections(
        remedeDuSymptomeSection(s.id, cat),
        passiveSection(s.passive, undefined, cat),
        ...symptomSeveritySchema.options.map((cle) => passiveSection(s.passiveBySeverity?.[cle], tr('codex.fiche.modificateurs2', { v: libelleDeValeur(symptomSeveritySchema, cle) }), cat)),
        s.onTick
          ? {
              title: tr('codex.fiche.cycleQuotidien'), layout: 'list',
              rows: [
                { t: 'kv', k: tr('codex.fiche.difficulte'), v: s.onTick.test?.test.difficulty ? libelleDeDifficulte(s.onTick.test.test.difficulty, coeurDeLaPartie(cat)) : tr('codex.fiche.inconditionnel') } as CodexRow,
                s.onTick.afterDays ? ({ t: 'kv', k: tr('codex.fiche.declenchement'), v: tr('codex.fiche.jourDePhaseActive', { v: s.onTick.once ? tr('codex.fiche.uneFoisAu') : tr('codex.fiche.aPartirDu'), afterDays: dureeEnJours(s.onTick.afterDays) }) } as CodexRow) : null,
                ...opRows(s.onTick.test ? spellOps(s.onTick.test.echec, 'target') : (s.onTick.ops ?? []), undefined, cat),
              ].filter((r): r is CodexRow => r != null),
            }
          : null,
        s.incision
          ? {
              title: tr('codex.fiche.incision'), layout: 'list',
              rows: [
                { t: 'kv', k: tr('codex.fiche.incisionRatee'), v: refLabelAuCatalogue('maladies', s.incision.contracteSiRate, undefined, cat) } as CodexRow,
                { t: 'kv', k: tr('codex.fiche.testApresLIncision'), v: [testSkillLabelAuCatalogue(s.incision.test, cat), libelleDeDifficulte(s.incision.test.difficulty, coeurDeLaPartie(cat))].join(' ') } as CodexRow,
              ],
            }
          : null,
      ),
    }, cat)),
  },
  mutations: {
    label: 'codex.fiche.mutations', genre: 'codex.genre.mutations', group: 'effets',
    build: (bibliotheque, cat) => collectionDuCatalogue('mutations', cat).map((m) => depuisEnveloppe(m, {
      sub: valeurFR(fichierMutations, 'kind', m.kind),
      group: valeurFR(fichierMutations, 'kind', m.kind),
      sections: sections(
        passiveSection(m.passive, undefined, cat),
        ...reverseSections('mutations', m.id, bibliotheque, cat),
      ),
    }, cat)),
  },
  mutationTables: {
    label: 'codex.fiche.tablesDeCorruption', genre: 'codex.genre.tablesDeCorruption', group: 'effets',
    build: (_bibliotheque, cat) => collectionDuCatalogue('mutationTables', cat).map((t) => depuisEnveloppe(t, {
      sub: tr('codex.fiche.plages', { length: t.entries.length, die: formatDice(t.die) }),
      sections: sections({
        title: tr('codex.fiche.tirageMutation', { die: formatDice(deDeLaTableTiree(t)) }), layout: 'list',
        rows: t.entries.map((r) => {
          const label = refLabelAuCatalogue('mutations', r, undefined, cat);
          return { t: 'ref', category: 'mutations', id: r.id, label, show: label, badge: fourchette(r.min, r.max, facesDuDe(deDeLaTableTiree(t))) } as CodexRow;
        }),
      }),
    }, cat)),
  },
  effectTables: {
    label: 'codex.fiche.tablesDEffets', genre: 'codex.genre.tablesDEffets', group: 'effets',
    build: (_bibliotheque, cat) => collectionDuCatalogue('effectTables', cat).map((t) => depuisEnveloppe(t, {
      sub: t.die ? tr('codex.fiche.rangeeS', { length: t.entries.length, die: formatDice(t.die) }) : tr('codex.fiche.rangeesParValeur', { length: t.entries.length }),
      sections: sections({ title: t.die ? tr('codex.fiche.tirageEffet', { die: formatDice(t.die) }) : tr('codex.fiche.valeurEffet'), layout: 'list', rows: tableRows(t, 0, undefined, cat) }),
    }, cat)),
  },
  effectTableRows: {
    ordre: 'livre', label: 'codex.fiche.rangeesTirees', genre: 'codex.genre.rangeesTirees', group: 'effets',
    // Vue en LECTURE des rangées tirées par une étape de cascade (`rangeesNommees`) : une fiche par rangée, sa prose
    // adressée au livre, groupée par table. Édition = catégorie « Tables d'effets » (source unique).
    build: (_bibliotheque, cat) => rangeesNommees(cat).map(({ table, rangee }) => depuisEnveloppe({ id: rangee.id, label: rangee.label ?? rangee.id, desc: rangee.desc, source: table.source, maison: rangee.maison }, {
      group: table.label,
      sub: fourchette(rangee.min, rangee.max, facesDeLaTable(table)),
      sections: sections(
        { title: tr('codex.fiche.effet'), layout: 'list', rows: opRows(rangee.ops, undefined, cat) },
        spellFlowSection(rangee.consequence, ETATS_DU_CODEX, tr('codex.fiche.consequences'), cat),
      ),
    }, cat)),
  },
  maneuvers: {
    label: 'codex.fiche.manoeuvres', genre: 'codex.genre.manoeuvres', group: 'effets',
    // Une manœuvre est la PROJECTION mécanique d'un Trait de créature, d'un symptôme ou d'une pièce (#1226) : la prose affichée est le
    // VERBATIM de son porteur (`porteurDeLaManoeuvre`), jamais un résumé recopié dans la manœuvre.
    build: (bibliotheque, cat) => {
      const meta = metaPourFichier(fichierManoeuvres);
      const nom = (cle: string) => libelleDuChamp(cle, { meta }, cat);
      return collectionDuCatalogue('maneuvers', cat).map((m) => depuisEnveloppe(m, {
        sub: libelleDeValeur(attackKindSchema, m.kind), desc: porteurDeLaManoeuvre(m.id, cat)?.desc,
        meta: facts(
          fact(tr('codex.fiche.activation'), valeurFR(fichierManoeuvres, 'activation', m.activation)),
          fact(libelleDElan('enTeteDeCout', undefined, cat), m.coutEnAvantage),
          fact(tr('codex.fiche.portee'), m.range ? formatManeuverMeasure(m.range) : null),
          fact(tr('codex.fiche.cible'), valeurFR(fichierManoeuvres, 'ciblage', m.ciblage)),
          fact(nom('damage'), m.damage ? damageString(m.damage) : null),
          fact(nom('subType'), m.subType ? refLabelAuCatalogue('weaponGroups', m.subType, undefined, cat) : null),
          fact(nom('blast'), m.blast && m.ciblage === 'zone' ? formatManeuverMeasure(m.blast) : null),
          fact(nom('ouverte'), m.ouverte ? humanizeCondition(m.ouverte, ETATS_DU_CODEX, false, cat, tr('codex.qui.porteur')) : null),
          fact(nom('difficulty'), m.difficulty && m.difficulty !== DIFFICULTE_PAR_DEFAUT ? libelleDeDifficulte(m.difficulty, coeurDeLaPartie(cat)) : null),
          ...(['movement', 'modeDAvantage', 'stat', 'defense', 'entraine'] as const).map((cle) => {
            const valeur = m[cle];
            return fact(nom(cle), !valeur ? null : typeof valeur === 'object' ? refLabelAuCatalogue('skills', valeur, undefined, cat) : valeurFR(fichierManoeuvres, cle, valeur));
          }),
          ...(['delaiHeures', 'ecartDeTailleMin', 'cibleVivante', 'magic', 'fumee'] as const).map((cle) => fact(nom(cle), valeurDeCharge(m[cle]))),
        ),
        sections: sections(sectionDuCoupDeclare(m.surLAttaque, nom('surLAttaque'), cat), effectsSection(m.effects, ETATS_DU_CODEX, undefined, cat), ...reverseSections('maneuvers', m.id, bibliotheque, cat)),
      }, cat));
    },
  },
  doctrines: {
    label: 'codex.fiche.doctrines', genre: 'codex.genre.doctrines', group: 'effets',
    // Les poids d'une doctrine, nommés par leur nœud ; puis son seuil de repli. #5599
    build: (bibliotheque, cat) => {
      const grandeur = (noeudDuChamp(fichierDoctrines, 'poids') as ZodRecord).keyType;
      const meta = metaPourFichier(fichierDoctrines);
      return collectionDuCatalogue('doctrines', cat).map((d) => depuisEnveloppe(d, {
        meta: facts(
          ...Object.entries(d.poids).map(([cle, v]) => fact(libelleDeValeur(grandeur, cle), v)),
          fact(libelleDuChamp('retreatBelow', { meta }, cat), d.retreatBelow === undefined ? undefined : `${Math.round(d.retreatBelow * 100)} %`),
        ),
        sections: sections(...reverseSections('doctrines', d.id, bibliotheque, cat)),
      }, cat));
    },
  },
  psychologie: {
    label: 'codex.fiche.psychologie', group: 'effets',
    // LDB 21 l.17-19 ; LDB 21 l.75
    build: (bibliotheque, cat) => collectionDuCatalogue('traits', cat)
      .filter((t) => t.capabilities?.psychType || t.capabilities?.psychImmune)
      .map((t) => ({
        ...traitItem(t, bibliotheque, cat),
        group: t.capabilities?.psychType ? refLabelAuCatalogue('psychologies', { id: t.capabilities.psychType }, undefined, cat) : tr('codex.fiche.immunite'),
      })),
  },
  domains: {
    label: 'codex.fiche.domaines', genre: 'codex.genre.domaines', group: 'magie',
    build: (bibliotheque, cat) => collectionDuCatalogue('domains', cat).map((d) => depuisEnveloppe(d, {
      meta: facts(
        fact(tr('codex.fiche.focalisation'), d.focalisation?.map((spec) => refLabelAuCatalogue('skills', { id: 'focalisation', spec }, undefined, cat)).join(', ')),
        fact(tr('codex.fiche.armureIgnoree'), d.armureIgnoree?.map((m) => libelleDeValeur(matiereDArmureSchema, m)).join(', ')),
        fact(tr('codex.fiche.projectile'), d.missile ? tr('codex.fiche.ignoreLesPa', { v: d.missile.bypass === 'metal' ? tr('codex.fiche.metalliques') : tr('codex.fiche.nonMagiques'), v2: d.missile.bonusFromBypass ? tr('codex.fiche.degats2') : '' }) : null),
        fact(tr('codex.fiche.bonusDIncantation'), d.castBonus ? humanizeCastBonus(d.castBonus, cat) : null),
        fact(tr('codex.fiche.postIncantation'), d.casterOps?.length ? tr('codex.fiche.opSAuLanceur', { length: d.casterOps.length }) : null),
      ),
      sections: sections(
        chips(tr('codex.fiche.tableDesImparfaites'), d.contrecoup?.imparfaites ? [idRefRow('imparfaites', d.contrecoup.imparfaites.table.id, undefined, undefined, cat)] : []),
        effectsSection(d.effects, ETATS_DU_CODEX, tr('codex.fiche.ridersALaTouche'), cat),
        surincantationSection(d.surincantation, ETATS_DU_CODEX, cat),
        ...reverseSections('domains', d.id, bibliotheque, cat),
      ),
    }, cat)),
  },
  spells: {
    label: 'codex.fiche.sorts', genre: 'codex.genre.sorts', group: 'magie',
    build: (bibliotheque, cat) => collectionDuCatalogue('spells', cat).map((s) => depuisEnveloppe(s, {
      sub: join(s.ecole, s.subType),
      meta: facts(
        fact('NI', withReduced(s.cn ?? s.ritual?.cnFrom, s.ritual?.reduced?.cn)),
        fact(tr('codex.fiche.vents'), s.ventsDeMagie?.map((id) => refLabelAuCatalogue('domains', { id }, undefined, cat)).join(', ')),
        fact(tr('codex.fiche.pxDApprentissage'), withReduced(s.ritual?.xp, s.ritual?.reduced?.xp)),
        fact(tr('codex.fiche.portee'), s.range ? formatSpellRange(s.range) : null),
        fact(tr('codex.fiche.cible'), s.target ? formatSpellTarget(s.target) : null),
        fact(tr('codex.fiche.duree'), s.duration ? formatSpellDuration(s.duration, cat) : null),
        fact(tr('codex.fiche.conditionDeLancement'), s.conditionDeLancement ? humanizeCondition(s.conditionDeLancement, [], false, cat) : null),
        fact(tr('codex.fiche.usageUnique'), s.once ? tr(`codex.fiche.usageUnique.${s.once}`) : null),
        fact(tr('codex.fiche.origineVO'), s.titreVO ? join(s.titreVO, s.livreVO ? refLabelAuCatalogue('books', s.livreVO, undefined, cat) : null) : null),
        fact(tr('codex.fiche.projectile'), s.missile ? tr('codex.fiche.degatsDrBfm', { v: s.damage ? `${humanizeFormula(s.damage, cat)} + ` : '', v2: mentionDesPAIgnores(s.bypass), v3: `${s.bonusFromBypass ? tr('codex.fiche.paAjoutes') : ''}${s.ignoreBE ? tr('codex.fiche.ignoreBe') : ''}${s.damageParDR ? ` · ${humanizePerSL(s.damageParDR)}` : ''}${s.severiteDesCritiques ? ` · ${tr('codex.op.armeAugmentee.severite', { n: s.severiteDesCritiques })}` : ''}` }) : null),
        ...faitsDeLaTouche(s, cat),
      ),
      sections: sections(
        // VDM 02 l.377-393
        ritualSection(s.ritual),
        spellFlowSection(s.effects, ETATS_DU_CODEX, undefined, cat),
        effectsSection(s.declenches, ETATS_DU_CODEX, tr('codex.fiche.aLaSuiteDuSort'), cat),
        spellFlowSection(s.voisins?.effects, ETATS_DU_CODEX, tr('codex.fiche.autresCiblesDeLaZone'), cat),
        spellFlowSection(s.echec, ETATS_DU_CODEX, tr('codex.fiche.effetsDeLEchec'), cat),
        surincantationSection(s.surincantation, ETATS_DU_CODEX, cat),
        ...reverseSections('spells', s.id, bibliotheque, cat),
      ),
    }, cat)),
  },
  gods: {
    label: 'codex.fiche.dieux', genre: 'codex.genre.dieux', group: 'magie',
    build: (_bibliotheque, cat) => collectionDuCatalogue('gods', cat).map((c) => depuisEnveloppe(c, {
      sub: c.titre,
      meta: facts(
        fact(tr('codex.fiche.commandements'), commandementsDe(c.id, cat).map((k) => `${k.label} (${tr('codex.fiche.peche', { n: k.peche, s: pluriel(k.peche) })})`).join(' ; ')),
        fact(tr('codex.fiche.penitences'), penitencesDe(c.id, cat).map((p) => p.label).join(' ; ')),
      ),
      sections: sections(
        chips(tr('codex.fiche.aspectDe'), c.aspectDe ? [idRefRow('gods', c.aspectDe.id, undefined, undefined, cat)] : []),
        chips(tr('codex.fiche.serviteurDivin'), c.serviteur ? [idRefRow('creatures', c.serviteur.id, undefined, undefined, cat)] : []),
        chips(tr('codex.fiche.cadenceDesActesDeFoi'), commandementsDe(c.id, cat).length || penitencesDe(c.id, cat).length ? [idRefRow('regles', 'actes-de-foi', undefined, undefined, cat)] : []),
        chips(tr('codex.fiche.benedictions'), c.blessings.map((id) => idRefRow('spells', id, undefined, undefined, cat))),
        chips(tr('codex.fiche.benedictionsAuChoix'), c.prieresAuChoix ? [{ t: 'text', text: tr('codex.fiche.parTalentDePriere', c.prieresAuChoix) }] : []),
        chips(tr('codex.fiche.miracles'), c.miracles.map((id) => idRefRow('spells', id, undefined, undefined, cat))),
        chips(tr('codex.fiche.sortsDuChaos'), (c.chaosSpells ?? []).map((id) => idRefRow('spells', id, undefined, undefined, cat))),
        chips(tr('codex.fiche.competencesAssociees'), c.associatedSkills.map((id) => idRefRow('skills', id, undefined, undefined, cat))),
      ),
    }, cat)),
  },
  ventsTourbillonnants: {
    ordre: 'livre', label: 'codex.fiche.ventsTourbillonnants', group: 'magie',
    // LDB 46 l.179-189
    build: (_bibliotheque, cat) => {
      const tableau = cat[vents.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof vents>(tableau);
      return rangeesDe<typeof vents>(tableau).map((e) => ({
        id: e.id, label: e.label, sub: bandeAuDe(de, e.min, e.max),
        meta: facts(fact(tr('codex.fiche.modificateur'), avecSigne(e.mod))),
      }));
    },
  },
  creatures: {
    label: 'codex.fiche.creatures', genre: 'codex.genre.creatures', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('creatures', cat).map((c) => {
      const recolte = harvestProfileFor(c.id, cat);
      return depuisEnveloppe(c, {
        sub: c.titre ?? undefined, group: c.folder ?? undefined,
        statblock: creatureStatblock(c, cat),
        meta: facts(
          // pastille d'en-tête TOUJOURS visible : marque l'individu nommé (lu via `isNamed`, jamais via `title`).
          isNamed(c) ? fact(tr('codex.fiche.type'), tr('codex.fiche.individuNomme')) : null,
          recolte ? fact(tr('codex.fiche.recolte1Enc'), formatMoney(costPerEnc(recolte, cat))) : null,
        ),
        sections: sections(
          chips(tr('codex.fiche.traitsOptionnels'), (c.optionals ?? []).map((e) => (isOptionalNote(e) ? { t: 'chip', label: e.label } as CodexRow : idRefRow('traits', e.id, undefined, traitLisible(e, undefined, cat), cat)))),
          chips(tr('codex.fiche.competences'), competencesLuesSous(c.skills, cat).map((r) => idRefRow('skills', r.id, r.spec, skillRefLabel(r, cat), cat))),
          chips(tr('codex.fiche.talents'), c.talents.map((r) => idRefRow('talents', r.id, r.spec, talentRefLabel(r, cat), cat))),
          chips(tr('codex.fiche.sorts'), c.spells.map((id) => idRefRow('spells', id, undefined, undefined, cat))),
          trappingChips(tr('codex.fiche.possessions'), c.trappings, cat),
          recolte
            ? {
                title: tr('codex.fiche.recoltePrecieusesEntrailles'),
                layout: 'list',
                rows: [
                  { t: 'kv', k: tr('codex.fiche.rarete'), v: libelleDeValeur(harvestRaritySchema, recolte.rarity) },
                  { t: 'kv', k: tr('codex.fiche.dangerosite'), v: libelleDeValeur(harvestDangerSchema, recolte.danger) },
                  { t: 'kv', k: tr('codex.fiche.valeur1EncConserve'), v: formatMoney(costPerEnc(recolte, cat)) },
                  ...(c.harvest?.uses ? [{ t: 'text' as const, text: c.harvest.uses, porteur: { chemin: 'harvest.uses' } }] : []),
                ],
              }
            : null,
        ),
      }, cat);
    }),
  },
  traits: {
    label: 'codex.fiche.traits', genre: 'codex.genre.traits', group: 'monde',
    build: (bibliotheque, cat) => collectionDuCatalogue('traits', cat).map((t) => traitItem(t, bibliotheque, cat)),
  },
  locations: {
    label: 'codex.fiche.lieux', genre: 'codex.genre.lieux', group: 'monde',
    // `parent` résolu en libellé pour l'affichage ; la réf inverse « Sous-lieux » clé par id.
    build: (bibliotheque, cat) => collectionDuCatalogue('locations', cat).map((l) => {
      const parentLabel = entreeDe('locations', l.parent?.id, cat)?.label;
      return depuisEnveloppe(l, {
        sub: parentLabel, group: parentLabel,
        meta: facts(
          fact(tr('codex.fiche.taille'), l.taille), fact(tr('codex.fiche.richesse'), l.releve?.richesse),
          fact(tr('codex.fiche.dirigeant'), l.releve?.dirigeant), fact(tr('codex.fiche.population'), l.releve?.population),
          fact(tr('codex.fiche.garnison'), l.releve?.garnison && troupeEnClair(l.releve.garnison)),
          fact(tr('codex.fiche.milice'), l.releve?.milice?.map(troupeEnClair).join(', ')),
          fact(tr('codex.fiche.note'), l.releve?.note),
        ),
        sections: sections(
          l.releve?.production && { title: tr('codex.fiche.production'), layout: 'chips', rows: l.releve.production.map((p) => cargoRow(p.cargo.id, p.nature, cat)) },
          ...reverseSections('locations', l.id, bibliotheque, cat),
        ),
      }, cat);
    }),
  },
  contacts: {
    label: 'codex.fiche.contacts', genre: 'codex.genre.contacts', group: 'monde',
    // Le Statut, le profil et l'évolution, puis ce qui nomme la sorte de Contact, en références inverses. DSLF 043-053
    build: (bibliotheque, cat) => collectionDuCatalogue('contacts', cat).map((c) => depuisEnveloppe(c, {
      sub: libelleDuStatut(c.statut),
      sections: sections({
        title: tr('codex.fiche.contacts'),
        rows: [
          { t: 'kv', k: tr('codex.fiche.contactStatut'), v: libelleDuStatut(c.statut) },
          { t: 'kv', k: tr('codex.fiche.contactProfil'), v: refLabelAuCatalogue('creatures', c.profil, undefined, cat) },
          { t: 'kv', k: tr('codex.fiche.contactEvolution'), v: refLabelAuCatalogue('effectTables', c.evenementDInterlude.table, undefined, cat) },
        ],
      }, ...reverseSections('contacts', c.id, bibliotheque, cat)),
    }, cat)),
  },
  croissances: {
    label: 'codex.fiche.croissances', genre: 'codex.genre.croissances', group: 'monde',
    // Les paliers, le commerce extérieur, puis les lieux et les Conditions qui nomment la croissance, en références
    // inverses. MyEdO/game#5480
    build: (bibliotheque, cat) => collectionDuCatalogue('croissances', cat).map((c) => depuisEnveloppe(c, {
      sections: sections({
        title: tr('codex.fiche.paliers'),
        rows: c.paliers.map((p): CodexRow => ({
          t: 'kv',
          k: p.taille !== undefined ? tr('codex.fiche.palierTaille', { valeur: p.taille }) : tr('codex.fiche.palierRichesse', { valeur: garanti(p.richesse, p.id, 'richesse du palier') }),
          v: humanizeCondition(p.prerequis, [], false, cat),
        })),
      }, c.commerce && { title: tr('codex.fiche.commerce'), rows: [{ t: 'kv', k: tr('codex.fiche.commerceSi'), v: humanizeCondition(c.commerce, [], false, cat) }] },
      ...reverseSections('croissances', c.id, bibliotheque, cat)),
    }, cat)),
  },
  affairesDeVille: {
    label: 'codex.fiche.affairesDeVille', genre: 'codex.genre.affairesDeVille', group: 'monde',
    // Ce que la ville tranche, et ce que chaque issue lui coûte. MyEdO/game#7769
    build: (_bibliotheque, cat) => collectionDuCatalogue('affairesDeVille', cat).map((a) => depuisEnveloppe(a, {
      meta: facts(
        fact(tr('codex.fiche.affaireDelai'), tr('codex.fiche.affaireJours', { n: a.delai })), fact(tr('codex.fiche.affaireRepos'), tr('codex.fiche.affaireJours', { n: a.repos })),
        fact(tr('codex.fiche.affaireSinon'), a.issues.find((i) => i.id === a.sinon.id)?.label ?? null),
      ),
      sections: sections({ title: tr('codex.fiche.affaireIssues'), rows: a.issues.map((i): CodexRow => ({ t: 'kv', k: i.label, v: i.coute === undefined ? '' : tr('codex.fiche.affaireCoute', { n: i.coute }) })) }),
    }, cat)),
  },
  accords: {
    label: 'codex.fiche.accords', genre: 'codex.genre.accords', group: 'monde',
    // Ce que l'accord tient, ce que coûte sa trahison, et ce qu'il demande. MyEdO/game#7712
    build: (_bibliotheque, cat) => collectionDuCatalogue('accords', cat).map((a) => depuisEnveloppe(a, {
      meta: facts(
        fact(tr('codex.fiche.accordCran'), libelleDeValeur(attitudeSchema, a.cran)), fact(tr('codex.fiche.accordRupture'), libelleDeValeur(attitudeSchema, a.rupture)),
        fact(tr('codex.fiche.accordEntente'), String(a.entente)), fact(tr('codex.fiche.accordDuree'), a.semaines === undefined ? null : tr('codex.fiche.accordSemaines', { n: a.semaines })),
      ),
    }, cat)),
  },
  milieux: {
    label: 'codex.fiche.milieux', genre: 'codex.genre.milieux', group: 'monde',
    // Les milieux fils, les herbes, les potions et les créatures qui nomment le milieu, en références inverses. MyEdO/game#5491 ; MyEdO/game#6550
    build: (bibliotheque, cat) => collectionDuCatalogue('milieux', cat).map((m) => depuisEnveloppe(m, { sections: sections(...reverseSections('milieux', m.id, bibliotheque, cat)) }, cat)),
  },
  terrainsDElection: {
    label: 'codex.fiche.terrainsDElection', genre: 'codex.genre.terrainsDElection', group: 'monde',
    // Ses milieux, puis ce qui nomme le terrain, en références inverses. MyEdO/game#5977
    build: (bibliotheque, cat) => collectionDuCatalogue('terrainsDElection', cat).map((e) => depuisEnveloppe(e, {
      sections: sections({ title: tr('codex.fiche.milieux'), layout: 'chips', rows: e.milieux.map((m) => idRefRow('milieux', m, undefined, undefined, cat)) }, ...reverseSections('terrainsDElection', e.id, bibliotheque, cat)),
    }, cat)),
  },
  profilsDeVoyage: {
    label: 'codex.fiche.profilsDeVoyage', genre: 'codex.genre.profilsDeVoyage', group: 'monde',
    // Ce qui nomme le profil, en références inverses. MyEdO/game#6498
    build: (bibliotheque, cat) => collectionDuCatalogue('profilsDeVoyage', cat).map((p) => depuisEnveloppe(p, { sections: sections(...reverseSections('profilsDeVoyage', p.id, bibliotheque, cat)) }, cat)),
  },
  reseauRoutier: {
    label: 'codex.fiche.reseauRoutier', genre: 'codex.genre.reseauRoutier', group: 'monde',
    // Les routes et les villes qui nomment l'entrée, en références inverses. MyEdO/game#7624
    build: (bibliotheque, cat) => collectionDuCatalogue('reseauRoutier', cat).map((r) => depuisEnveloppe(r, { sections: sections(...reverseSections('reseauRoutier', r.id, bibliotheque, cat)) }, cat)),
  },
  generateurs: {
    label: 'codex.fiche.generateurs', genre: 'codex.genre.generateurs', group: 'tables',
    // Ce qui nomme le générateur, en références inverses. MyEdO/game#7489
    build: (bibliotheque, cat) => collectionDuCatalogue('generateurs', cat).map((g) => depuisEnveloppe(g, { sections: sections(...reverseSections('generateurs', g.id, bibliotheque, cat)) }, cat)),
  },
  methodesDIntrigue: {
    label: 'codex.fiche.methodesDIntrigue', genre: 'codex.genre.methodesDIntrigue', group: 'tables',
    // Ce qui nomme la méthode, en références inverses. HEPG 51
    build: (bibliotheque, cat) => collectionDuCatalogue('methodesDIntrigue', cat).map((m) => depuisEnveloppe(m, { sections: sections(...reverseSections('methodesDIntrigue', m.id, bibliotheque, cat)) }, cat)),
  },
  lisieres: {
    label: 'codex.fiche.lisieres', genre: 'codex.genre.lisieres', group: 'monde',
    // Ce qui nomme la lisière, en références inverses. MyEdO/game#6459
    build: (bibliotheque, cat) => collectionDuCatalogue('lisieres', cat).map((l) => depuisEnveloppe(l, { sections: sections(...reverseSections('lisieres', l.id, bibliotheque, cat)) }, cat)),
  },
  propulsions: {
    label: 'codex.fiche.propulsions', genre: 'codex.genre.propulsions', group: 'monde',
    // MDG 13 l.17-19, l.62, l.99-106
    build: (bibliotheque, cat) => collectionDuCatalogue('propulsions', cat).map((p) => depuisEnveloppe(p, {
      meta: facts(
        fact(tr('codex.fiche.competence'), refLabelAuCatalogue('skills', p.skill, undefined, cat)),
        fact(tr('codex.fiche.periodeDeTravail'), p.periodeDeTravail === undefined ? undefined : `${p.periodeDeTravail} h`),
        // EW 16 l.35
        fact(tr('codex.fiche.machiniste'), p.machiniste && tr('codex.fiche.testALaDifficulte', { competence: refLabelAuCatalogue('skills', p.machiniste.skill, undefined, cat), difficulte: libelleDeDifficulte(p.machiniste.difficulty, coeurDeLaPartie(cat)) })),
      ),
      sections: sections(
        ...([['codex.fiche.forcerLeRythme', p.forcerLeRythme], ['codex.fiche.forcerLeRythmeSeul', p.machiniste?.seul]] as const).map(([titre, rythmes]) =>
          rythmes && { title: tr(titre), layout: 'list' as const, rows: rythmes.map((r) => ({ t: 'kv', k: `+${r.bonusM} M`, v: libelleDeDifficulte(r.difficulty, coeurDeLaPartie(cat)) } as CodexRow)) }),
        // EW 16 l.41
        chips(tr('codex.fiche.passageLibre'), (p.passageLibre ?? []).map((m) => idRefRow('milieux', m, undefined, undefined, cat))),
        ...reverseSections('propulsions', p.id, bibliotheque, cat)),
    }, cat)),
  },
  voiesDeDeplacement: {
    label: 'codex.fiche.voiesDeDeplacement', genre: 'codex.genre.voiesDeDeplacement', group: 'monde',
    // MSRC 07 l.48-94 ; MDG 13 l.568-582, l.656-756
    build: (bibliotheque, cat) => collectionDuCatalogue('voiesDeDeplacement', cat).map((v) => depuisEnveloppe(v, {
      meta: facts(
        fact(tr('codex.fiche.procedure'), libelleDeValeur(procedureDeVoieSchema, v.procedure)),
        fact(tr('codex.fiche.metresParPoint'), `${v.metresParPoint} m`),
        fact(tr('codex.genre.tablesDeCoque'), v.tableDeCoque && refLabelAuCatalogue('tablesDeCoque', v.tableDeCoque, undefined, cat)),
        // DPG 30 l.119
        fact(tr('codex.fiche.sentirLaLimite'), v.pression && `${refLabelAuCatalogue('skills', v.pression.anticipation.machine, undefined, cat)}, ${libelleDeDifficulte(v.pression.anticipation.difficulty, coeurDeLaPartie(cat))}`),
      ),
      sections: sections(effectsSection(v.pression?.effects, ETATS_DU_CODEX, tr('codex.fiche.sousLaProfondeurSure'), cat), ...reverseSections('voiesDeDeplacement', v.id, bibliotheque, cat)),
    }, cat)),
  },
  localisationsDeCoque: {
    label: 'codex.fiche.localisationsDeCoque', genre: 'codex.genre.localisationsDeCoque', group: 'effets',
    build: (bibliotheque, cat) => collectionDuCatalogue('localisationsDeCoque', cat).map((l) => depuisEnveloppe(l, {
      meta: facts(fact(tr('codex.fiche.nonVisable'), l.nonVisable ? tr('codex.fiche.oui') : null)),
      sections: sections(...reverseSections('localisationsDeCoque', l.id, bibliotheque, cat)),
    }, cat)),
  },
  tablesDeCoque: {
    label: 'codex.fiche.tablesDeCoque', genre: 'codex.genre.tablesDeCoque', group: 'effets',
    build: (bibliotheque, cat) => {
      const lieu = (ref: { id: string }) => refLabelAuCatalogue('localisationsDeCoque', ref, undefined, cat);
      return collectionDuCatalogue('tablesDeCoque', cat).map((table) => depuisEnveloppe(table, {
        meta: facts(
          fact(tr('codex.fiche.regleACritiqueZero'), valeurFR(fichierTablesDeCoque, 'critiqueAZero', table.critiqueAZero)),
          fact(tr('codex.fiche.localisationParDefaut'), table.parDefaut && lieu(table.parDefaut)),
          fact(tr('codex.fiche.critiqueAuSeuil'), table.critiqueSurBlessures?.seuil),
          fact(tr('codex.fiche.critiqueAuMinimum'), table.critiqueSurBlessures?.minimum),
          fact(tr('codex.fiche.etatAZero'), table.etatAZero && refLabelAuCatalogue('etats', table.etatAZero, undefined, cat)),
        ),
        sections: sections(
          table.tirage && {
            title: tr('codex.fiche.tirageDeLaLocalisation'), layout: 'list',
            rows: table.tirage.selon === 'aucun'
              ? table.tirage.entries.map((r) => ({ t: 'kv', k: fourchette(r.min, r.max, 100), v: lieu(r.localisation) } as CodexRow))
              : table.tirage.selon === 'cote'
                ? table.tirage.entries.map((r) => ({ t: 'kv', k: fourchette(r.min, r.max, 100), v: coteDeCoqueSchema.options.map((cote) => `${libelleDeValeur(coteDeCoqueSchema, cote)} : ${lieu(r[cote])}`).join(' · ') } as CodexRow))
                : table.tirage.entries.map((r) => ({ t: 'kv', k: fourchette(r.min, r.max, 100), v: rigSchema.options.map((rig) => `${libelleDeValeur(rigSchema, rig)} : ${lieu(r[rig])}`).join(' · ') } as CodexRow)),
          },
          passiveSection(table.shrapnelHit, tr('codex.fiche.eclatsIndice'), cat),
          sectionDuFeu(table.feu, lieu, cat),
          sectionDuSouffle(table.souffle, lieu, cat),
          sectionDesReparations(table.reparations, cat),
          ...reverseSections('tablesDeCoque', table.id, bibliotheque, cat),
        ),
      }, cat));
    },
  },
  critiquesDeCoque: {
    label: 'codex.fiche.critiquesDeCoque', genre: 'codex.genre.critiquesDeCoque', group: 'effets',
    build: (_bibliotheque, cat) => collectionDuCatalogue('critiquesDeCoque', cat).map((d) => depuisEnveloppe(d, {
      meta: facts(
        fact(tr('codex.genre.localisationsDeCoque'), refLabelAuCatalogue('localisationsDeCoque', d.localisation, undefined, cat)),
        fact(tr('codex.fiche.tablesDeCoque'), d.tables.map((id) => refLabelAuCatalogue('tablesDeCoque', { id }, undefined, cat)).join(' · ')),
      ),
      sections: sections({
        title: tr('codex.fiche.rangeesDeCritiqueDeCoque'), layout: 'list',
        rows: d.entries.map((r) => ({ t: 'ref', category: 'rangeesDeCritiqueDeCoque', id: r.id, label: r.label, show: r.label, badge: bandeDuCritique(d, r) } as CodexRow)),
      }),
    }, cat)),
  },
  rangeesDeCritiqueDeCoque: {
    ordre: 'livre', label: 'codex.fiche.rangeesDeCritiqueDeCoque', genre: 'codex.genre.rangeesDeCritiqueDeCoque', group: 'effets',
    // Vue en LECTURE des rangées ; édition = catégorie « Tableaux de Critiques de coque » (source unique).
    build: (_bibliotheque, cat) => rangeesDeCritiqueDeCoque(cat).map(({ document, rangee }) => shipCritEntryItem(document, rangee, cat)),
  },
  factions: {
    label: 'codex.fiche.factions', genre: 'codex.genre.factions', group: 'monde',
    // Ce que la faction pense d'autres factions, puis les factions qui la nomment (références inverses). #5473
    build: (bibliotheque, cat) => collectionDuCatalogue('factions', cat).map((f) => depuisEnveloppe(f, { sections: sections(
      {
        title: tr('codex.fiche.relations'),
        rows: (f.relations ?? []).map((r) => ({ ...idRefRow('factions', r.faction.id, undefined, undefined, cat), badge: libelleDeValeur(attitudeSchema, r.attitude) } as CodexRow)),
      },
      ...reverseSections('factions', f.id, bibliotheque, cat),
    ) }, cat)),
  },
  plansDeCarriere: {
    label: 'codex.fiche.plansDeCarriere', genre: 'codex.genre.plansDeCarriere', group: 'competences',
    // Une section par niveau, les pas dans l'ordre du plan (`pasDuPlan`), chacun à sa fiche, le badge disant sa cible ;
    // puis l'équipement du niveau (`equipementDuPlan`), chaque objet à sa fiche. #5600 #5601
    build: (_bibliotheque, cat) => collectionDuCatalogue('plansDeCarriere', cat).map((p) => {
      const rangees = new Map<number, CodexRow[]>();
      const ajouter = (niveau: number, rows: CodexRow[]) => rangees.set(niveau, [...(rangees.get(niveau) ?? []), ...rows]);
      for (const { niveau, achat, cible } of pasDuPlan(p)) {
        const rangee = ((): CodexRow => {
          switch (achat.genre) {
            case 'talent': return { ...idRefRow('talents', achat.ref.id, achat.ref.spec, undefined, cat), badge: tr('codex.plan.rangVise', { rang: cible }) } as CodexRow;
            case 'sort': return idRefRow('spells', achat.id, undefined, undefined, cat);
            case 'competence': return { ...idRefRow('skills', achat.ref.id, achat.ref.spec, undefined, cat), badge: tr('codex.plan.augmentationsVisees', { avances: cible }) } as CodexRow;
            case 'carac': return { ...idRefRow('characteristics', achat.id, undefined, undefined, cat), badge: tr('codex.plan.augmentationsVisees', { avances: cible }) } as CodexRow;
          }
        })();
        ajouter(niveau, [rangee]);
      }
      const equipement = equipementDuPlan(p, undefined, cat);
      for (const niveau of new Set(equipement.map((o) => o.niveau))) {
        ajouter(niveau, [
          { t: 'sub', label: tr('codex.plan.equipement') } as CodexRow,
          ...equipement.filter((o) => o.niveau === niveau).map((o) => idRefRow('trappings', o.ref.id, o.ref.spec, undefined, cat)),
        ]);
      }
      return depuisEnveloppe(p, {
        meta: facts(fact(tr('codex.fiche.carriere'), entreeDe('careers', p.carriere.id, cat)?.label)),
        sections: sections(...[...rangees].sort(([a], [b]) => a - b).map(([niveau, rows]) => ({ title: tr('codex.plan.niveau', { niveau: String(niveau) }), rows }))),
      }, cat);
    }),
  },
  books: {
    label: 'codex.fiche.livres', genre: 'codex.genre.livres', group: 'monde',
    // `source.book` porte l'id stable du livre. Les sections lisent uniquement le libellé de leur catégorie.
    build: (bibliotheque, cat) => collectionDuCatalogue('books', cat).map((b) => ({
      id: b.id, label: b.label, sub: b.abbr ?? b.folder ?? undefined, group: b.folder ?? undefined, desc: b.desc ?? undefined,
      sections: bookContents(b.id, bibliotheque, cat).map((g) => ({
        title: categoryByKey(g.category, bibliotheque, cat)?.label ?? g.category,
        layout: 'chips' as const,
        rows: g.entries.map((e) => ({ t: 'ref', category: g.category, id: e.id, label: e.label, show: e.label } as CodexRow)),
      })),
    })),
  },
  // ── Tables & gabarits éditables (E3a) ─────────────────────────────────────────
  careerLevels: {
    label: 'codex.fiche.niveauxDeCarriere', genre: 'codex.genre.niveauxDeCarriere', group: 'tables',
    // Le `label` reste composé par `entryKey` (même composition côté éditeur `CodexEdit`) : un même
    // libellé de niveau sert plusieurs carrières, il n'identifie rien à lui seul. L'`id`, lui, est
    // celui de la DONNÉE (#1467 L1b V-P1) — le registre ne recompose plus d'identité.
    build: (_bibliotheque, cat) => collectionDuCatalogue('careerLevels', cat).map((lv) => {
      const places = projectionsDuNiveau(lv, cat);
      const caracteristiques = [...new Set(places.flatMap(({ characteristics }) => characteristics))];
      return depuisEnveloppe(lv, {
        label: entryKey(lv, cat),
        sub: libelleDuStatut(lv.statut), group: ouListe([...new Set(places.map(({ carriere: career }) => entreeDe('careers', career.id, cat)?.label ?? career.id))]),
        sections: sections(
          caracteristiques.length ? { title: tr('codex.fiche.caracteristiquesAvancees'), layout: 'chips', rows: charRefRows(caracteristiques) } : null,
          chips(tr('codex.fiche.competences'), lv.skills.map((a) => advancementRow('skills', a, cat))),
          chips(tr('codex.fiche.talents'), lv.talents.map((a) => advancementRow('talents', a, cat))),
          chips(tr('codex.fiche.traits'), (lv.traits ?? []).map((id) => idRefRow('traits', id, undefined, undefined, cat))),
          trappingChips(tr('codex.fiche.possessions'), lv.trappings, cat),
          trappingChips(tr('codex.fiche.possessionsRequises'), possessionsRequisesDe(lv), cat),
        ),
      }, cat);
    }),
  },
  eyes: {
    label: 'codex.fiche.couleurDesYeux', group: 'tables', cluster: 'codex.fiche.creationDePersonnage',
    build: (_bibliotheque, cat) => couleursDuTableau('yeux', cat),
  },
  hairs: {
    label: 'codex.fiche.couleurDesCheveux', group: 'tables', cluster: 'codex.fiche.creationDePersonnage',
    build: (_bibliotheque, cat) => couleursDuTableau('cheveux', cat),
  },
  calendarMonths: {
    ordre: 'livre', label: 'codex.fiche.calendrierMois', group: 'tables', cluster: 'codex.fiche.calendrier',
    build: (_bibliotheque, cat) => collectionDuCatalogue('calendarMonths', cat).map((m) => depuisEnveloppe(m, {
      sub: tr('codex.fiche.jours', { days: m.jours }), meta: facts(fact(tr('codex.fiche.nomNain'), m.labelNain)),
    }, cat)),
  },
  calendarIntercalary: {
    ordre: 'livre', label: 'codex.fiche.calendrierJoursIntercalaires', group: 'tables', cluster: 'codex.fiche.calendrier',
    build: (_bibliotheque, cat) => collectionDuCatalogue('calendarIntercalary', cat).map((i) => depuisEnveloppe(i, {
      sub: i.afterMonth < 0 ? tr('codex.fiche.avantLe1Mois') : tr('codex.fiche.apres', { v: libelleOuAbsence(collectionDuCatalogue('calendarMonths', cat)[i.afterMonth], 'mois', String(i.afterMonth)) }),
      meta: facts(fact(tr('codex.fiche.nomNain'), i.labelNain)),
    }, cat)),
  },
  calendarWeekdays: {
    ordre: 'livre', label: 'codex.fiche.calendrierJoursDeLaSemaine', group: 'tables', cluster: 'codex.fiche.calendrier',
    build: (_bibliotheque, cat) => collectionDuCatalogue('calendarWeekdays', cat).map((w) => depuisEnveloppe(w, undefined, cat)),
  },
  calendarPhases: {
    ordre: 'livre', label: 'codex.fiche.calendrierPhasesDuJour', group: 'tables', cluster: 'codex.fiche.calendrier',
    build: (_bibliotheque, cat) => collectionDuCatalogue('calendarPhases', cat).map((p) => ({
      id: p.id, label: p.label, // `p.icon` = id d'icône (time/*, registre src/data/schemas/icons), plus un glyphe affichable en préfixe

      sub: tr('codex.fiche.des', { v: String(Math.floor(p.seuil / 60)).padStart(2, '0'), v2: String(p.seuil % 60).padStart(2, '0') }),
    })),
  },
  weather: {
    ordre: 'livre', label: 'codex.fiche.meteoDeVoyage', group: 'tables', cluster: 'codex.fiche.voyageTerrestre',
    build: (_bibliotheque, cat) => collectionDuCatalogue('weather', cat).map((s) => depuisEnveloppe(s, { sub: tr('codex.fiche.plagesDuDe', { length: s.entries.length, die: formatDice(s.die) }) }, cat)),
  },
  weatherConditions: {
    ordre: 'livre', label: 'codex.fiche.conditionsMeteo', group: 'tables', cluster: 'codex.fiche.voyageTerrestre',
    // Effets par condition (EDOC 8) — cible Codex des chips « Météo : … » des lignes de jet
    // (`engine/weatherTestMod.ts`, `noyau/combat/`, `noyau/travelPostes.ts`).
    build: (_bibliotheque, cat) => collectionDuCatalogue('weatherConditions', cat).map((c) => {
      const auTir = weatherAttackLine(c.id as Weather, 'distance', cat);
      return depuisEnveloppe(c, {
        meta: facts(
          fact(tr('codex.fiche.visibilite'), c.visibiliteM != null ? `${c.visibiliteM} m` : null),
          fact(tr('codex.fiche.armesADistance'), c.rangedUseless ? tr('codex.fiche.inutilisables') : auTir && montantAffiche(auTir)),
          fact(tr('codex.fiche.testsPhysiques'), c.physicalTestMod != null ? String(c.physicalTestMod) : null),
          fact(tr('codex.fiche.mouvement'), c.movementWalkOnly ? tr('codex.fiche.marcheSeulement') : null),
          fact(tr('codex.fiche.poudreExposee'), c.powderUseless ? tr('codex.fiche.inutilisable') : null),
          fact(tr('codex.fiche.creneauDuTemps'), c.creneau ? timePhrase(c.creneau) : null),
          fact(tr('codex.fiche.testsDeContraction'), c.contraction ? (c.contraction.dr !== undefined ? tr('codex.fiche.drSigne', { dr: avecSigne(c.contraction.dr) }) : avecSigne(c.contraction.target!)) : null),
          fact(tr('codex.fiche.temperature'), c.temperature ? refLabelAuCatalogue('weatherTemperatures', c.temperature, undefined, cat) : null),
          fact(tr('codex.fiche.activitesSeules'), c.activitesSeules?.map((id) => refLabelAuCatalogue('activities', { id }, undefined, cat)).join(', ')),
        ),
        sections: sections(spellFlowSection(c.consequence, ETATS_DU_CODEX, tr('codex.fiche.consequences'), cat)),
      }, cat);
    }),
  },
  weatherTemperatures: {
    ordre: 'livre', label: 'codex.fiche.temperatures', genre: 'codex.genre.temperatures', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('weatherTemperatures', cat).map((t) => ({
      id: t.id, label: t.label, source: src(t.source, cat),
      meta: facts(fact(tr('codex.fiche.temperature'), testDeTemperature(t, cat)), fact(tr('codex.fiche.equipementQuiProtege'), equipementDeTemperature(t))),
      sections: sections(spellFlowSection(t.consequence, ETATS_DU_CODEX, tr('codex.fiche.consequences'), cat)),
    })),
  },
  raceAppearance: {
    label: 'codex.fiche.apparences', group: 'tables', cluster: 'codex.fiche.creationDePersonnage',
    build: (_bibliotheque, cat) => collectionDuCatalogue('raceAppearance', cat).map((r) => ({ id: r.id, label: r.label })),
  },
  pregens: {
    label: 'codex.fiche.preTires', genre: 'codex.genre.preTires', group: 'tables', cluster: 'codex.fiche.creationDePersonnage',
    build: (_bibliotheque, cat) => collectionDuCatalogue('pregens', cat).map((p) => {
      const actuelle = garanti(carriereActuelle({ carrieres: p.carrieres }), p.id, 'carrière actuelle du pré-tiré');
      return depuisEnveloppe(p, {
        sub: join(entreeDe('species', p.species.id, cat)?.label ?? p.species.id, careerLabelFor({ career: actuelle.id, appearance: { sex: p.sex } }, cat), tr('codex.fiche.niveau2', { level: actuelle.niveau })),
        meta: facts(fact(tr('codex.fiche.motivation'), refLabelAuCatalogue('motivations', { id: p.motivation }, undefined, cat))),
      }, cat);
    }),
  },
  oups: {
    ordre: 'livre', label: 'codex.fiche.oups', group: 'tables',
    build: (_bibliotheque, cat) => {
      if (!cat[fichierOups]) return [];
      const de = oupsDie(cat);
      const incidentTire = tableDIncidentDeTir(cat);
      return collectionDuCatalogue('oups', cat).filter((o) => !incidentTire || o.kind !== 'misfire').map((o) => depuisEnveloppe(o, {
        sub: o.kind !== 'misfire' ? bandeAuDe(de, o.min, o.max) : tr('codex.fiche.horsTableArmeAPoudreNoire'),
        meta: facts(fact(tr('codex.fiche.type'), valeurFR(fichierOups, 'kind', o.kind))),
      }, cat));
    },
  },
  issuesDIncidentDeTir: {
    ordre: 'livre', label: 'codex.fiche.issuesDIncidentDeTir', group: 'tables',
    // CRB 036 l.108-113 ; DPG 27 l.14-18 ; DPG 30 l.161-167
    build: (_bibliotheque, cat) => [...tablesDIncidentDeTir(cat).values()].flatMap((table) =>
      table.entries.map((o) => depuisEnveloppe(o, { sub: bandeAuDe(deDeLaTableTiree(table), o.min, o.max) }, cat))),
  },
  activities: {
    label: 'codex.fiche.activites', genre: 'codex.genre.activites', group: 'tables',
    // LDB 23, EDOC 08, MDG 15, ADE II 08
    build: (_bibliotheque, cat) => collectionDuCatalogue('activities', cat).map((a) => depuisEnveloppe(a, {
      sub: a.contexts.map((c) => valeurFR(fichierActivites, 'contexts', c)).join(', '),
      meta: facts(
        fact(tr('codex.fiche.testsAuChoix'), a.tests?.length
          ? a.tests.map((o) => [testSkillLabelAuCatalogue(o, cat), o.difficulty && libelleDeDifficulte(o.difficulty, coeurDeLaPartie(cat))].filter(Boolean).join(' ')).join(' / ')
          : null),
        fact(tr('codex.fiche.difficulte'), a.difficulty ? libelleDeDifficulte(a.difficulty, coeurDeLaPartie(cat)) : null),
        fact(tr('codex.fiche.activitesRequises'), a.endeavours && a.endeavours > 1 ? String(a.endeavours) : null),
        fact(tr('codex.fiche.testEtendu'), valeurDuTestEtendu(a, cat)),
        ...[ouvrageFixeDe(a) ?? []].flat().flatMap((o) => [
          fact(tr('codex.fiche.rendement'), o.rendement ? tr('codex.fiche.rendementParDR', { parDR: o.rendement.parDR, max: o.rendement.max }) : null),
          ...(o.options ?? []).map((g) => fact(g.label, valeurDuGroupeDOptions(o, g, cat))),
        ]),
      ),
      sections: sections(
        chips(tr('codex.fiche.testsAuChoixListe'), testsDeLActivite(a).flatMap((t) => (t.skill ? [idRefRow('skills', t.skill.id, t.skill.spec, undefined, cat)] : charRefRows([t.characteristic])))),
        chips(tr('codex.fiche.competenceLibre'), (a.freeSkill ?? []).map((s) => idRefRow('skills', s.id, s.spec, undefined, cat))),
        passiveSection(a.reussite, tr('codex.fiche.effetDeReussite'), cat),
        outcomeBandsSection(a.issues, cat),
        regleChips(a.rule, cat),
      ),
    }, cat)),
  },
  // ADE II 08
  massBattlePowerEstimate: {
    ordre: 'livre', label: 'codex.fiche.batailleDeMasseEstimationDePuissance', group: 'tables', cluster: 'codex.fiche.batailleDeMasse',
    build: (_bibliotheque, cat) => collectionDuCatalogue('massBattlePowerEstimate', cat).map((p) => depuisEnveloppe(p, {
      meta: facts(fact(tr('codex.fiche.puissanceAlliee'), p.allie), fact(tr('codex.fiche.puissanceEnnemie'), p.ennemi)),
      desc: p.example,
    }, cat)),
  },
  massBattleMightModifiers: {
    label: 'codex.fiche.batailleDeMasseModificateursDePuissance', group: 'tables', cluster: 'codex.fiche.batailleDeMasse',
    build: (_bibliotheque, cat) => collectionDuCatalogue('massBattleMightModifiers', cat).map((m) => depuisEnveloppe(m, {
      meta: facts(fact(tr('codex.fiche.modificateur'), avecSigne(m.mod))),
      desc: m.example,
    }, cat)),
  },
  massBattleWarMachines: {
    label: 'codex.fiche.batailleDeMasseMachinesDeGuerre', group: 'tables', cluster: 'codex.fiche.batailleDeMasse', sourceRef: 'ADE II 08',
    build: (_bibliotheque, cat) => {
      const bataille = cat[fichierBataille];
      if (!bataille) return [];
      return [{
        id: 'mass-battle',
        label: tr('codex.fiche.batailleDeMasseMachinesDeGuerre'),
        sections: sections(chips(tr('codex.fiche.enginsDeSiege'), bataille.warMachines.map((id) => idRefRow('siegeEngines', id, undefined, undefined, cat)))),
      }];
    },
  },
  massBattleStructures: {
    label: 'codex.fiche.batailleDeMasseStructures', group: 'tables', cluster: 'codex.fiche.batailleDeMasse',
    build: (_bibliotheque, cat) => collectionDuCatalogue('massBattleStructures', cat).map((s) => depuisEnveloppe(s, {
      meta: facts(fact('BE', s.be), fact(tr('codex.fiche.blessures'), s.blessures), fact(tr('codex.fiche.atouts'), s.traits)),
    }, cat)),
  },
  massBattleTravaux: {
    label: 'codex.fiche.batailleDeMasseTravaux', group: 'tables', cluster: 'codex.fiche.batailleDeMasse',
    build: (_bibliotheque, cat) => collectionDuCatalogue('massBattleTravaux', cat).map((w) => depuisEnveloppe(w, {
      meta: facts(
        fact(tr('codex.fiche.journeesDeTravail'), w.journees), fact(tr('codex.fiche.brasParJour'), w.parJour ?? null), fact(tr('codex.fiche.puissanceAuSiege'), avecSigne(w.puissance)),
        fact(tr('codex.fiche.mecontentement'), w.mecontente ? entreeDe('jauges', w.mecontente.jauge.id, cat)?.facteurs.find((f) => f.id === w.mecontente!.facteur.id)?.label ?? null : null),
      ),
    }, cat)),
  },
  massBattleHazards: {
    ordre: 'livre', label: 'codex.fiche.batailleDeMasseAleasDeBataille', group: 'tables', cluster: 'codex.fiche.batailleDeMasse',
    build: (_bibliotheque, cat) => {
      const bataille = cat[fichierBataille];
      if (!bataille) return [];
      const de = deDeLaTableTiree(bataille.hazards);
      return collectionDuCatalogue('massBattleHazards', cat).map((h) => depuisEnveloppe(h, { sub: bandeAuDe(de, h.min, h.max) }, cat));
    },
  },
  // ── Datasets-OBJETS uniques (E3b) : config de création (objet) + banque de noms (Record par race) ──
  details: {
    label: 'codex.fiche.detailsDeCreation', group: 'tables', cluster: 'codex.fiche.creationDePersonnage', sourceRef: 'LDB 05',
    // UNE seule entrée (objet `details.json`) — Âge/Taille de chaque document de race + textes d'aide.
    build: (_bibliotheque, cat) => {
      const details = cat[fichierDetails];
      if (!details) return [];
      return [{
        id: 'details', label: tr('codex.fiche.detailsDeCreation'),
        sections: sections({
          title: tr('codex.fiche.jetsDAgeDeTaille'), layout: 'list',
          rows: collectionDuCatalogue('races', cat).map((race) => ({
            t: 'kv', k: race.label,
            v: tr('codex.fiche.ageTailleCm', { v: formatDice(race.age.dice), v2: formatDice(race.taille.dice) }),
          } as CodexRow)),
        }),
      }];
    },
  },
  semencesDeScene: {
    label: 'codex.fiche.semencesDeScene', group: 'tables',
    // UNE seule entrée (objet `fichierSemencesDeScene`) — ce qu'une scène NEUVE reçoit à sa création
    // (`emptyScene`, `noyau/monde/scene.ts`). Les valeurs s'ÉDITENT ici (atelier, `edit.object: 'single'`).
    build: (_bibliotheque, cat) => {
      const semencesDeScene = cat[fichierSemencesDeScene];
      if (!semencesDeScene) return [];
      return [{
        id: 'semences-de-scene', label: tr('codex.fiche.semencesDeScene'),
        sections: sections({
          title: tr('codex.fiche.ceQuUneSceneNeuveRecoit'), layout: 'list',
          rows: [
            { t: 'kv', k: tr('codex.fiche.ambiance'), v: semencesDeScene.ambiance },
            { t: 'kv', k: tr('codex.fiche.metresParCase'), v: `${semencesDeScene.metresPerTile} m` },
            // Absent = `auto` : l’éclairage suit l’horloge (même convention que `Scene.ambientLight`).
            { t: 'kv', k: tr('codex.fiche.eclairage'), v: semencesDeScene.ambientLight ?? tr('codex.fiche.automatiqueSuitLHorloge') },
            { t: 'kv', k: tr('codex.fiche.solDeDepart'), v: refLabelAuCatalogue('terrains', semencesDeScene.terrain, undefined, cat) },
            { t: 'kv', k: tr('codex.fiche.matieresDeRelief'), v: Object.entries(semencesDeScene.reliefDefaults).map(([part, mat]) => `${libelleDuChamp(part, { noeud: reliefDefaultsSchema, niveau: 'profondeur' }, cat)} : ${matiereLabel(mat.id, cat)}`).join(' · ') },
            { t: 'kv', k: tr('codex.fiche.toiture'), v: tr('codex.fiche.combleEtageS', { material: matiereLabel(semencesDeScene.roofDefaults.material.id, cat), pitchDeg: semencesDeScene.roofDefaults.pitchDeg, riseMaxStoreys: semencesDeScene.roofDefaults.riseMaxStoreys }) },
          ],
        }),
      }];
    },
  },
  defautsDeCompilation: {
    label: 'codex.fiche.defautsDeCompilation', group: 'tables',
    // UNE seule entrée (objet `defauts-de-compilation.json`) — ce que le compilateur de scène pose
    // quand l'auteur laisse le terrain implicite (`noyau/mapSpec.ts`). Éditable ici (`edit.object: 'single'`).
    build: (_bibliotheque, cat) => {
      const defautsDeCompilation = cat[fichierDefautsDeCompilation];
      if (!defautsDeCompilation) return [];
      return [{
        id: 'defauts-de-compilation', label: tr('codex.fiche.defautsDeCompilation'),
        sections: sections({
          title: tr('codex.fiche.ceQueLeCompilateurPoseA'), layout: 'list',
          rows: [
            { t: 'kv', k: tr('codex.fiche.cheminDeRonde'), v: refLabelAuCatalogue('terrains', defautsDeCompilation.cheminDeRonde, undefined, cat) },
            { t: 'kv', k: tr('codex.fiche.masseDUnMurPlein'), v: refLabelAuCatalogue('terrains', defautsDeCompilation.masse, undefined, cat) },
            { t: 'kv', k: tr('codex.fiche.pontDeNavire'), v: refLabelAuCatalogue('terrains', defautsDeCompilation.pont, undefined, cat) },
            { t: 'kv', k: tr('codex.fiche.plancherDEmprise'), v: refLabelAuCatalogue('terrains', defautsDeCompilation.plancherDEmprise, undefined, cat) },
            { t: 'kv', k: tr('codex.fiche.enversDEmprise'), v: refLabelAuCatalogue('materials', defautsDeCompilation.enversDEmprise, undefined, cat) },
          ],
        }),
      }];
    },
  },
  races: {
    label: 'codex.fiche.races', group: 'tables', cluster: 'codex.fiche.creationDePersonnage',
    build: (_bibliotheque, cat) => collectionDuCatalogue('races', cat).map((pool) => depuisEnveloppe(pool, {
      sub: pool.firstNamePrefixes && pool.firstNameSuffixes
        ? tr('codex.fiche.composantesDePrenoms', { racines: pool.firstNamePrefixes.length, terminaisons: pool.firstNameSuffixes.length })
        : tr('codex.fiche.noms2', { length: pool.maleFirstNames.length, length2: pool.femaleFirstNames.length, length3: pool.lastNames.length }),
      sections: sections(
        // RESTE ASSUMÉ : une rangée porte la LISTE entière (`join(', ')`), pas un nom — en pastille
        // elle ferait une pastille géante. Éclater la donnée en une pastille par nom est un chantier
        // de DONNÉES, hors #1392 Lot E.
        pool.maleFirstNames.length ? { title: tr('codex.fiche.prenomsMasculins'), layout: 'chips', rows: [{ t: 'text', text: pool.maleFirstNames.join(', ') }] } : null,
        pool.femaleFirstNames.length ? { title: tr('codex.fiche.prenomsFeminins'), layout: 'chips', rows: [{ t: 'text', text: pool.femaleFirstNames.join(', ') }] } : null,
        pool.lastNames.length ? { title: tr('codex.fiche.nomsDeFamille'), layout: 'chips', rows: [{ t: 'text', text: pool.lastNames.join(', ') }] } : null,
        pool.firstNamePrefixes ? { title: tr('codex.fiche.racinesDePrenoms'), layout: 'chips', rows: [{ t: 'text', text: pool.firstNamePrefixes.join(', ') }] } : null,
        pool.firstNameMiddles ? { title: tr('codex.fiche.medianesDePrenoms'), layout: 'chips', rows: [{ t: 'text', text: pool.firstNameMiddles.join(', ') }] } : null,
        pool.firstNameSuffixes ? { title: tr('codex.fiche.terminaisonsDePrenoms'), layout: 'chips', rows: [{ t: 'text', text: pool.firstNameSuffixes.join(', ') }] } : null,
        pool.lastNamePrefixes ? { title: tr('codex.fiche.racinesDeNoms'), layout: 'chips', rows: [{ t: 'text', text: pool.lastNamePrefixes.join(', ') }] } : null,
        pool.lastNameEndings ? { title: tr('codex.fiche.terminaisonsDeNoms'), layout: 'chips', rows: [{ t: 'text', text: pool.lastNameEndings.join(', ') }] } : null,
      ),
    }, cat)),
  },
  // ── #157 : catalogues de CONTENU app-owned (façade ou module dédié) exposés au Codex. ──
  structures: {
    label: 'codex.fiche.structuresSiege', genre: 'codex.genre.structuresSiege', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('structures', cat).map((s) => depuisEnveloppe(s, {
      sub: s.kind === 'porte' ? tr('codex.fiche.porte') : tr('codex.fiche.mur'),
      meta: facts(
        fact('BE', s.char.BE), fact(tr('codex.fiche.blessures'), s.char.B), fact(tr('codex.fiche.fortifiee'), s.fortified ? tr('codex.fiche.oui') : null),
      ),
      sections: sections(chips(tr('codex.fiche.atouts'), traitRefRows(s.traits as unknown as TraitList, undefined, cat))),
    }, cat)),
  },
  materials: {
    // Matières du monde (#1686) : UN document à DISCRIMINANT (`domain`) — le groupe, le sous-titre et
    // les champs affichés découlent de la valeur du discriminant, par le canal registre. Aucune table
    // de libellés ni de clés ici : l'enum NOMMÉ du nœud `domain` nomme les domaines, `chargeDiscriminee` dit ce
    // que porte le domaine d'une entrée, `libelleDuChamp` nomme chaque champ.
    label: 'codex.fiche.matieres', genre: 'codex.genre.matieres', group: 'monde',
    build: (_bibliotheque, cat) => {
      const meta = metaPourFichier(fichierMateriaux);
      return collectionDuCatalogue('materials', cat).map((m) => {
        const domaine = valeurFR(fichierMateriaux, 'domain', m.domain);
        const entree = m as unknown as Record<string, unknown>;
        const charge = chargeDiscriminee(fichierMateriaux, entree)?.duCas ?? [];
        return depuisEnveloppe(m, {
          group: domaine,
          sub: domaine,
          meta: facts(...charge.map((cle) => fact(libelleDuChamp(cle, { meta }, cat), valeurDeCharge(entree[cle])))),
        }, cat);
      });
    },
  },
  terrains: {
    // Sols de la grille (#1690) : UNE forme sans discriminant — chaque entrée porte les mêmes clés de
    // RÈGLE (franchissabilité, précédence de raccord, blocage de la vue, surface bâtie, hauteur du bloc
    // plein) et les mêmes clés de RENDU (teinte, rampe, décor posé). Aucune table de libellés ici : les
    // noms FR viennent de la méta du def (`libelleDuChamp`), l'ordre des arrêts de rampe de la source
    // unique `terrainStopsOrdonnes`, et les noms des décors posés des entrées de décor qu'il référence.
    label: 'codex.fiche.terrains', genre: 'codex.genre.terrains', group: 'monde',
    build: (_bibliotheque, cat) => {
      const meta = metaPourFichier(fichierTerrains);
      const nom = (cle: string) => libelleDuChamp(cle, { meta }, cat);
      return collectionDuCatalogue('terrains', cat).map((t) => depuisEnveloppe(t, {
        meta: facts(
          // `walkable` se dit dans les DEUX sens : un sol infranchissable est le fait le plus lourd de
          // la fiche, d'où la valeur écrite ici ('oui'/'non') plutôt que `valeurDeCharge`, qui tait un
          // booléen faux.
          fact(nom('walkable'), t.walkable ? tr('codex.fiche.oui') : tr('codex.fiche.non')),
          fact(nom('priority'), t.priority),
          fact(nom('opaque'), t.opaque ? tr('codex.fiche.oui') : null),
          fact(nom('built'), t.built ? tr('codex.fiche.oui') : null),
          fact(nom('solidHeightM'), t.solidHeightM != null ? `${t.solidHeightM} m` : null),
          fact(nom('matiere'), t.matiere ? matiereLabel(t.matiere.id, cat) : null),
          fact(nom('overlayProps'), t.overlayProps ? t.overlayProps.map((id) => propLabel(id, cat)).join(' · ') : null),
        ),
        // Les DEUX porteurs de couleur du terrain (teinte d'aperçu + arrêts de la rampe) tiennent la
        // MÊME section : ce sont des couleurs, rendues par la même rangée `couleur` (pastille peinte +
        // hex). Le titre est écrit ici : la méta d'un def nomme des CHAMPS, aucune section.
        sections: sections({
          title: tr('codex.fiche.rendu'), layout: 'list',
          rows: [
            { t: 'couleur', k: nom('swatch'), v: t.swatch } as CodexRow,
            { t: 'sub', label: nom('stops') } as CodexRow,
            ...terrainStopsOrdonnes(t.stops).map(([offset, couleur]) => ({ t: 'couleur', k: offset, v: couleur } as CodexRow)),
          ],
        }),
      }, cat));
    },
  },
  buildings: {
    // Types de bâtiment (#1715) : UNE forme sans discriminant — chaque entrée porte la couverture de
    // référence du type et les ornements d'identité que le rendu émet en billboard. Aucune table de
    // libellés ici : les noms FR viennent de la méta du def
    // (`libelleDuChamp`), le nom d'une couverture de l'entrée de matière visée, celui d'un
    // ornement de l'entrée de décor qu'il référence, et l'ancrage de l'enum NOMMÉ du schéma.
    label: 'codex.fiche.batiments', genre: 'codex.genre.batiments', group: 'monde',
    build: (_bibliotheque, cat) => {
      const meta = metaPourFichier(fichierBatiments);
      const nom = (cle: string) => libelleDuChamp(cle, { meta }, cat);
      return collectionDuCatalogue('buildings', cat).map((b) => depuisEnveloppe(b, {
        meta: facts(
          fact(nom('roofMaterial'), b.roofMaterial && matiereLabel(b.roofMaterial.id, cat)),
          fact(
            nom('features'),
            b.features?.length
              ? b.features.map((f) => `${propLabel(f.id, cat)} (${libelleDeValeur(buildingAnchorSchema, f.anchor)})`).join(' · ')
              : null,
          ),
        ),
      }, cat));
    },
  },
  modelesDeBatiment: {
    label: 'codex.fiche.modelesDeBatiment', genre: 'codex.genre.modelesDeBatiment', group: 'monde',
    build: (_bibliotheque, cat) => {
      const meta = metaPourFichier(fichierModelesDeBatiment);
      const nom = (cle: string) => libelleDuChamp(cle, { meta }, cat);
      return collectionDuCatalogue('modelesDeBatiment', cat).map((m) => depuisEnveloppe(m, {
        meta: facts(
          fact(nom('palier'), libelleDeValeur(palierSchema, m.palier)),
          fact(nom('architecture'), m.architecture && libelleDeValeur(architectureSchema, m.architecture)),
          fact(nom('fonction'), refLabelAuCatalogue('buildings', m.fonction, undefined, cat)),
        ),
      }, cat));
    },
  },
  vehicles: {
    label: 'codex.fiche.vehicules', genre: 'codex.genre.vehicules', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('vehicles', cat).map((v) => depuisEnveloppe(v, {
      meta: facts(
        fact(tr('codex.fiche.prix'), priceLabel(v.purchase?.price)), fact(tr('codex.fiche.disponibilite'), v.purchase?.availability ? libelleDeValeur(availabilitySchema, v.purchase.availability) : null),
        fact(tr('codex.fiche.enc2'), v.enc), fact(tr('codex.fiche.chargement'), chargementDuVehicule(v)), fact(tr('codex.fiche.mouvementVoyage'), v.travel?.movement),
        fact(tr('codex.fiche.endurance'), v.hull?.char.endurance), fact(tr('codex.fiche.blessures'), v.hull?.char.B),
        ...(v.propulsions ?? []).map((p) => fact(tr('codex.fiche.betes'), 'betes' in p ? fourchette(p.betes.min, p.betes.max) : null)),
        fact(tr('codex.fiche.longueur'), v.ship && `${v.ship.longueurM} m`), fact(tr('codex.fiche.equipage'), v.ship?.crew),
        signedFact(tr('codex.fiche.manoeuvrabilite2'), v.manoeuvre || undefined, ' DR'), fact(tr('codex.fiche.capacite'), v.ship?.capacity),
        fact(tr('codex.fiche.effetDuCoupCritique'), v.hull?.critique && refLabelAuCatalogue('etats', v.hull.critique, undefined, cat)),
        // DPG 29 l.58
        ...(v.propulsions ?? []).map((p) => fact(tr('codex.vehicule.pointe'), 'pointe' in p && p.pointe ? tr('codex.vehicule.pointeDe', { facteur: p.pointe }) : null)),
        // EER 014 l.7
        fact(tr('codex.vehicule.savoirDuPilote'), v.ship?.savoirDuPilote && tr('codex.vehicule.sansSavoir', {
          dr: avecSigne(v.ship.savoirDuPilote.dr), competence: refLabelAuCatalogue('skills', v.ship.savoirDuPilote.skill, undefined, cat),
        })),
        // DPG 30 l.115
        fact(tr('codex.fiche.profondeurSure'), v.profondeurSure && tr('codex.vehicule.pieds', { n: v.profondeurSure })),
        fact(tr('codex.fiche.choc'), v.choc === undefined ? null : humanizeFormula(v.choc, cat)),
        // EW 18 l.7-15, l.31-35 ; EW 19 l.118
        fact(tr('codex.fiche.taille'), v.hull?.size && libelleDeValeur(sizeCategorySchema, v.hull.size)),
        fact(tr('codex.vehicule.reserve'), v.reserve && refLabelAuCatalogue('jauges', v.reserve, undefined, cat)),
        fact(tr('codex.vehicule.marche'), v.marche && tr('codex.vehicule.marcheDe', v.marche)),
      ),
      sections: sections(
        chips(tr('codex.fiche.competences'), (v.propulsions ?? []).map((p) => {
          const { id, spec } = garanti(entreeDe('propulsions', p.propulsion.id, cat), p.propulsion.id, 'propulsion').skill;
          return idRefRow('skills', id, p.spec ?? spec, undefined, cat);
        })),
        // EER 014 l.43 ; DPG 29 l.52, l.66
        {
          title: tr('codex.vehicule.carburant'), layout: 'list',
          rows: (v.propulsions ?? []).flatMap((p) => ('carburant' in p && p.carburant ? [{
            t: 'kv', k: refLabelAuCatalogue('propulsions', p.propulsion, undefined, cat),
            v: p.carburant.cargo
              ? tr('codex.vehicule.cargaisonBrulee', { enc: p.carburant.cargo.enc, cargaison: refLabelAuCatalogue('cargoes', p.carburant.cargo.cargo, undefined, cat), heures: p.carburant.heures })
              : p.carburant.vapeurDUnePiece
                ? tr('codex.vehicule.reservoirALaVapeur', { heures: p.carburant.heures, moins: p.carburant.vapeurDUnePiece.heures, piece: libelleDUnEnginAuCodex(p.carburant.vapeurDUnePiece.engin.id, cat) })
                : tr('codex.vehicule.reservoir', { heures: p.carburant.heures }),
          } as CodexRow] : [])),
        },
        chips(tr('codex.fiche.stationsABord'), (v.stations ?? []).map(({ station, count: nombre }) => ({ ...idRefRow('stations', station.id, undefined, undefined, cat), ...(nombre === undefined ? {} : { right: String(nombre) }) }))),
        {
          title: tr('codex.fiche.artillerieDeSerie'), layout: 'list',
          rows: (v.postes ?? []).map(({ engin, side, count: nombre, munitions: ammo, cout }): CodexRow => {
            const nom = libelleDUnEnginAuCodex(engin.id, cat);
            const coffre = Object.entries(ammo ?? {}).map(([id, n]) => `${n} ${refLabelAuCatalogue('trappings', { id }, undefined, cat)}`);
            return { t: 'ref', category: 'siegeEngines', id: engin.id, label: nom, show: nombre > 1 ? `${nombre} × ${nom}` : nom, badge: join(side && libelleDuBord(side), cout && tr('codex.vehicule.prixDuTir', { points: cout.points, jauge: refLabelAuCatalogue('jauges', cout.en, undefined, cat) }), ...coffre) ?? undefined };
          }),
        },
        {
          title: tr('codex.fiche.propulsions'), layout: 'list',
          rows: (v.propulsions ?? []).flatMap((p) => (p.m === undefined || p.crew === undefined ? [] : [{
            t: 'kv', k: refLabelAuCatalogue('propulsions', p.propulsion, undefined, cat), v: tr('codex.fiche.mEquipage', { m: p.m, crew: p.crew }),
          } as CodexRow])),
        },
        // EW 16 l.11-15
        { title: tr('codex.vehicule.places'), layout: 'list', rows: (v.bords ?? []).map(({ closed: ferme, places, chargement }): CodexRow => ({ t: 'kv', k: tr(ferme ? 'ecran.bord.ferme' : 'ecran.bord.ouvert'), v: chargement === undefined ? String(places) : tr('codex.vehicule.placesEtCharge', { places, enc: chargement }) })) },
        chips(tr('codex.fiche.traits'), traitRefRows(v.hull?.traits, undefined, cat)),
        chips(tr('codex.vehicule.traits'), (v.ship?.traits ?? []).map(({ id, value }) => idRefRow('navalTraits', id, undefined, [refLabelAuCatalogue('navalTraits', { id }, undefined, cat), value].filter(Boolean).join(' '), cat))),
      ),
    }, cat)),
  },
  celestialHouses: {
    ordre: 'livre', label: 'codex.fiche.demeuresAstrologiques', genre: 'codex.genre.demeuresAstrologiques', group: 'personnage',
    // ADE II 03 l.504-512, l.514
    build: (_bibliotheque, cat) => collectionDuCatalogue('celestialHouses', cat).map((h) => depuisEnveloppe(h, { sub: fourchette(h.min, h.max) }, cat)),
  },
  creatureTemplates: {
    label: 'codex.fiche.gabaritsDeCreature', genre: 'codex.genre.gabaritsDeCreature', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('creatureTemplates', cat).map((g) => depuisEnveloppe(g, gabaritDeCreatureAuCodex(g, cat), cat)),
  },
  groups: {
    label: 'codex.fiche.groupesCible', genre: 'codex.genre.groupesCible', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('groups', cat).map((g) => depuisEnveloppe(g, undefined, cat)),
  },
  psychologies: {
    label: 'codex.fiche.etatsPsychologiques', genre: 'codex.genre.etatsPsychologiques', group: 'effets',
    build: (bibliotheque, cat) => collectionDuCatalogue('psychologies', cat).map((p) => depuisEnveloppe(p, {
      sections: sections(passiveSection(p.passive, undefined, cat), effectsSection(p.effects, ETATS_DU_CODEX, undefined, cat), ...reverseSections('psychologies', p.id, bibliotheque, cat)),
    }, cat)),
  },
  seaShanties: {
    label: 'codex.fiche.chantsDeMarins', genre: 'codex.genre.chantsDeMarins', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('seaShanties', cat).map((s) => depuisEnveloppe(s, {
      sections: sections(passiveSection(s.crewOps, tr('codex.fiche.effetEquipage'), cat), passiveSection(s.captainOps, tr('codex.fiche.effetCapitaine'), cat)),
    }, cat)),
  },
  stations: {
    label: 'codex.fiche.stationsABord', genre: 'codex.genre.stationsABord', group: 'monde',
    build: (bibliotheque, cat) => collectionDuCatalogue('stations', cat).map((st) => depuisEnveloppe(st, {
      meta: facts(
        fact(tr('codex.fiche.traitNavalRequis'), st.requiresTrait ? refLabelAuCatalogue('navalTraits', st.requiresTrait, undefined, cat) : null),
        fact(tr('codex.fiche.penaliteDeCouvert'), COUVERT_DIFFICULTES.filter((d) => couvertDepuisDifficulte(d) === st.cover).map((d) => libelleDeDifficulte(d, coeurDeLaPartie(cat)))[0]),
      ),
      sections: sections(passiveSection(st.passive, undefined, cat), regleChips(st.rule && { ...st.rule, type: 'regle' }, cat), chips(tr('codex.fiche.perdueSous'), (st.perdueSous ?? []).map((id) => idRefRow('etats', id, undefined, undefined, cat))), ...reverseSections('stations', st.id, bibliotheque, cat)),
    }, cat)),
  },
  crewRoles: {
    label: 'codex.fiche.rolesDEquipage', genre: 'codex.genre.rolesDEquipage', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('crewRoles', cat).map((r) => depuisEnveloppe(r, {
      sections: sections(chips(tr('codex.fiche.competences'), r.skills.map((sk) => idRefRow('skills', sk.id, sk.spec, undefined, cat)))),
    }, cat)),
  },
  crewTestTypes: {
    label: 'codex.fiche.testsDEquipageTypes', genre: 'codex.genre.testsDEquipageTypes', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('crewTestTypes', cat).map((t) => depuisEnveloppe(t, {
      meta: facts(fact(tr('codex.fiche.roleEssentiel'), entreeDe('crewRoles', t.essential.id, cat)?.label ?? t.essential.id)),
      sections: sections(
        chips(tr('codex.fiche.rolesContributeurs'), t.roles.map((id) => idRefRow('crewRoles', id, undefined, undefined, cat))),
        regleChips(t.rule, cat),
      ),
    }, cat)),
  },
  navalTraits: {
    label: 'codex.fiche.traitsAmeliorationsNavales', genre: 'codex.genre.traitsAmeliorationsNavales', group: 'equipement',
    build: (_bibliotheque, cat) => collectionDuCatalogue('navalTraits', cat).map((t) => depuisEnveloppe(t, {
      sub: t.kind === 'trait' ? tr('codex.fiche.traitConstruction') : tr('codex.fiche.amelioration'),
      meta: facts(
        signedFact(tr('codex.fiche.capacite'), t.capacityPct, ' %'),
        signedFact(tr('codex.fiche.testDeNavigation'), t.navTestMod),
        fact(tr('codex.fiche.belier'), t.ram && tr('codex.fiche.belierValeur', { ic: avecSigne(t.ram.ic), ap: avecSigne(t.ram.ap) })),
        fact(tr('codex.fiche.choc'), t.choc ? [
          ...(t.choc.qualities ?? []).map((q) => qualityRefLabel(q, cat)),
          ...(t.choc.removeQualities?.length ? [tr('codex.fiche.choc.sans', { qualites: t.choc.removeQualities.map((id) => qualityRefLabel({ id }, cat)).join(', ') })] : []),
          ...(t.choc.drDuConducteur ? [tr('codex.fiche.choc.dr', { dr: avecSigne(t.choc.drDuConducteur) })] : []),
        ].join(', ') : null),
      ),
      sections: sections(passiveSection(t.passive, undefined, cat)),
    }, cat)),
  },
  traumas: {
    label: 'codex.fiche.traumatismesSequelles', genre: 'codex.genre.traumatismesSequelles', group: 'effets',
    build: (_bibliotheque, cat) => collectionDuCatalogue('traumas', cat).map((f) => depuisEnveloppe(f, {
      sub: f.kind ? `${f.kind === 'dechirure' ? tr('codex.fiche.dechirure') : tr('codex.fiche.fracture')}${f.gravite ? ` (${f.gravite})` : ''}` : undefined,
      sections: sections(passiveSection(f.ops, tr('codex.fiche.effetPermanent'), cat)),
    }, cat)),
  },
  criticalsTete: {
    ordre: 'livre', label: 'codex.fiche.critiquesTeteTraumatisme', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'LDB 18',
    build: (_bibliotheque, cat) => fichesDeCritiques('criticalsTete', 'ldb', 'tete', cat),
  },
  criticalsBras: {
    ordre: 'livre', label: 'codex.fiche.critiquesBrasTraumatisme', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'LDB 18',
    build: (_bibliotheque, cat) => fichesDeCritiques('criticalsBras', 'ldb', 'bras', cat),
  },
  criticalsCorps: {
    ordre: 'livre', label: 'codex.fiche.critiquesCorpsTraumatisme', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'LDB 18',
    build: (_bibliotheque, cat) => fichesDeCritiques('criticalsCorps', 'ldb', 'corps', cat),
  },
  criticalsJambe: {
    ordre: 'livre', label: 'codex.fiche.critiquesJambeTraumatisme', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'LDB 18',
    build: (_bibliotheque, cat) => fichesDeCritiques('criticalsJambe', 'ldb', 'jambe', cat),
  },
  aaCriticalsTete: {
    ordre: 'livre', label: 'codex.fiche.critiquesTeteApprocheAlternative', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'AA',
    build: (_bibliotheque, cat) => fichesDeCritiques('aaCriticalsTete', 'aa', 'tete', cat),
  },
  aaCriticalsBras: {
    ordre: 'livre', label: 'codex.fiche.critiquesBrasApprocheAlternative', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'AA',
    build: (_bibliotheque, cat) => fichesDeCritiques('aaCriticalsBras', 'aa', 'bras', cat),
  },
  aaCriticalsCorps: {
    ordre: 'livre', label: 'codex.fiche.critiquesCorpsApprocheAlternative', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'AA',
    build: (_bibliotheque, cat) => fichesDeCritiques('aaCriticalsCorps', 'aa', 'corps', cat),
  },
  aaCriticalsJambe: {
    ordre: 'livre', label: 'codex.fiche.critiquesJambeApprocheAlternative', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'AA',
    build: (_bibliotheque, cat) => fichesDeCritiques('aaCriticalsJambe', 'aa', 'jambe', cat),
  },
  crbCriticalsTete: {
    ordre: 'livre', label: 'codex.fiche.critiquesTeteCrb', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'CRB 038',
    build: (_bibliotheque, cat) => fichesDeCritiques('crbCriticalsTete', 'crb', 'tete', cat),
  },
  crbCriticalsBras: {
    ordre: 'livre', label: 'codex.fiche.critiquesBrasCrb', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'CRB 038',
    build: (_bibliotheque, cat) => fichesDeCritiques('crbCriticalsBras', 'crb', 'bras', cat),
  },
  crbCriticalsCorps: {
    ordre: 'livre', label: 'codex.fiche.critiquesCorpsCrb', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'CRB 038',
    build: (_bibliotheque, cat) => fichesDeCritiques('crbCriticalsCorps', 'crb', 'corps', cat),
  },
  crbCriticalsJambe: {
    ordre: 'livre', label: 'codex.fiche.critiquesJambeCrb', group: 'effets', cluster: 'codex.fiche.blessuresCritiques', sourceRef: 'CRB 038',
    build: (_bibliotheque, cat) => fichesDeCritiques('crbCriticalsJambe', 'crb', 'jambe', cat),
  },
  incidentsMonture: {
    ordre: 'livre', label: 'codex.fiche.incidentsDeMonte', group: 'tables', cluster: 'codex.fiche.voyageTerrestre',
    build: (_bibliotheque, cat) => {
      const tableau = cat[incidentsDeMonte.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof incidentsDeMonte>(tableau);
      return collectionDuCatalogue('incidentsMonture', cat).map((e) => travelEntryItem(e, de, cat));
    },
  },
  problemesVehicule: {
    ordre: 'livre', label: 'codex.fiche.problemesDeVehicule', group: 'tables', cluster: 'codex.fiche.voyageTerrestre',
    build: (_bibliotheque, cat) => {
      const tableau = cat[problemesDeVehicule.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof problemesDeVehicule>(tableau);
      return collectionDuCatalogue('problemesVehicule', cat).map((e) => problemeDeVehiculeItem(e, de, cat));
    },
  },
  jauges: {
    label: 'codex.fiche.jauges', genre: 'codex.genre.jauges', group: 'effets',
    build: (bibliotheque, cat) => collectionDuCatalogue('jauges', cat).map((j) => jaugeItem(j, bibliotheque, cat)),
  },
  seaBoardEvents: {
    ordre: 'livre', label: 'codex.fiche.evenementsDeBordMer', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 15',
    build: (_bibliotheque, cat) => {
      const tableau = cat[fichierEvenementsMaritimes];
      if (!tableau) return [];
      const faces = facesDuDe(deDeLaTableTiree(tableau.boardEvents));
      return collectionDuCatalogue('seaBoardEvents', cat).map((e) => seaEventItem(e, faces, cat));
    },
  },
  seaPortEvents: {
    ordre: 'livre', label: 'codex.fiche.evenementsDePortMer', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 15',
    build: (_bibliotheque, cat) => collectionDuCatalogue('seaPortEvents', cat).map((e) => seaEventItem(e, undefined, cat)),
  },
  seaFastVoyage: {
    ordre: 'livre', label: 'codex.fiche.voyageRapideMer', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 15',
    build: (_bibliotheque, cat) => {
      const tableau = cat[fichierEvenementsMaritimes];
      if (!tableau) return [];
      const faces = facesDuDe(deDeLaTableTiree(tableau.fastVoyage));
      return collectionDuCatalogue('seaFastVoyage', cat).map((e) => seaEventItem(e, faces, cat));
    },
  },
  waterExposure: {
    label: 'codex.fiche.expositionALEauMaladiesHydriques', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MSRC 16',
    build: (_bibliotheque, cat) => {
      const w = cat[fichierExposition];
      if (!w) return [];
      return [{
        id: 'waterExposure', label: w.label, desc: w.desc, source: src(w.source, cat),
        meta: facts(
          fact(tr('codex.fiche.test'), `${refLabelAuCatalogue('skills', w.test.skill, undefined, cat)} ${libelleDeDifficulte(w.test.difficulty, coeurDeLaPartie(cat))}`),
          fact(tr('codex.fiche.malusParDrNegatifJetDe'), `+${w.modDuJetParDRNegatif}`),
        ),
        sections: sections(
          waterModifiersSection(w.modificateurs),
          {
            title: tr('codex.fiche.maladiesJetApresEchecDu', { die: formatDice(deDeLaTableTiree(w.diseases)) }), layout: 'list',
            rows: w.diseases.entries.map((d) => {
              const label = entreeDe('maladies', d.disease, cat)?.label ?? d.disease;
              return { t: 'ref', category: 'maladies', id: d.disease, label, show: label, badge: `${fourchette(d.min, d.max, facesDuDe(deDeLaTableTiree(w.diseases)))}${d.rerollUnlessWounded ? tr('codex.fiche.relanceSiIndemne') : ''}` } as CodexRow;
            }),
          },
        ),
      }];
    },
  },
  lieuxServices: {
    label: 'codex.fiche.lieuxServices', genre: 'codex.genre.lieuxServices', group: 'monde',
    // `docs/plans/2026-12-01-lieu-unique.md` § 3.3
    build: (_bibliotheque, cat) => collectionDuCatalogue('lieuxServices', cat).map((e) => depuisEnveloppe(e, {
      sections: sections(
        chips(tr('codex.fiche.ateliers'), (e.ateliers ?? []).map((id) => idRefRow('trappings', id, undefined, undefined, cat))),
        e.niveaux ? {
          title: tr('codex.fiche.niveaux'),
          rows: e.niveaux.map((n, i): CodexRow => ({ t: 'kv', k: tr('codex.fiche.niveauN', { n: i + 1 }), v: niveauEnClair(n, e.marques ?? [], cat) })),
        } : null,
      ),
    }, cat)),
  },
  navalPorts: {
    label: 'codex.fiche.portsIndexDeLaMerDes', genre: 'codex.genre.portsIndexDeLaMerDes', group: 'monde', sourceRef: 'MDG 15',
    build: (_bibliotheque, cat) => collectionDuCatalogue('navalPorts', cat).map((p) => depuisEnveloppe(p, {
      group: p.region,
      meta: facts(
        fact(tr('codex.fiche.taille'), p.taille), fact(tr('codex.fiche.richesse'), p.richesse),
        fact(tr('codex.fiche.dirigeant'), p.dirigeant ?? null), fact(tr('codex.fiche.cosmopolite'), p.cosmopolite ? tr('codex.fiche.oui') : null),
      ),
      sections: sections(
        p.production?.length ? { title: tr('codex.fiche.production'), layout: 'chips', rows: p.production.map((id) => cargoRow(id, undefined, cat)) } : null,
        p.surplus && Object.keys(p.surplus).length ? { title: tr('codex.fiche.surplus'), layout: 'chips', rows: Object.entries(p.surplus).map(([id, q]) => cargoRow(id, q, cat)) } : null,
        p.demande && Object.keys(p.demande).length ? { title: tr('codex.fiche.demande'), layout: 'chips', rows: Object.entries(p.demande).map(([id, q]) => cargoRow(id, q, cat)) } : null,
      ),
    }, cat)),
  },
  navalProgression: {
    ordre: 'livre', label: 'codex.fiche.progressionDeNavireDrDeNavigation', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 13',
    build: (_bibliotheque, cat) => collectionDuCatalogue('navalProgression', cat).map((e) => ({
      id: e.id, label: libelleDeValeur(progressionModeSchema, e.mode),
      sub: `DR ${fourchette(e.min, e.max)}`, desc: e.desc, source: src(e.source, cat),
    })),
  },
  shipHullSizes: {
    ordre: 'livre', label: 'codex.fiche.gabaritsDeCoqueConstructionNavale', genre: 'codex.genre.gabaritsDeCoqueConstructionNavale', group: 'equipement', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 12',
    build: (_bibliotheque, cat) => collectionDuCatalogue('shipHullSizes', cat).map((s) => ({
      id: s.id, label: libelleDeValeur(shipSizeSchema, s.size), source: src(s.source, cat),
      meta: facts(
        fact(tr('codex.fiche.cout2'), formatMoney(priceToMoney({ gold: s.costGold, silver: 0, brass: 0 }))),
        fact(tr('codex.fiche.equipage'), s.crew),
        ...s.propulsions.map((p) => fact(refLabelAuCatalogue('propulsions', p.propulsion, undefined, cat), tr('codex.fiche.mEquipage', { m: p.m, crew: p.crew }))),
        fact(tr('codex.fiche.longueur'), `${fourchette(s.longueurM.min, s.longueurM.max)} m`), // MDG 12 l.131
        fact(tr('codex.fiche.endurance'), s.e), fact(tr('codex.fiche.blessures'), s.b), fact(tr('codex.fiche.capacite'), s.capacity),
      ),
      sections: sections(shipConstructionRulesSection(cat)),
    })),
  },
  shipSpeedTraits: {
    ordre: 'livre', label: 'codex.fiche.traitsDeVitesseConstructionNavale', genre: 'codex.genre.traitsDeVitesseConstructionNavale', group: 'equipement', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 12',
    build: (_bibliotheque, cat) => collectionDuCatalogue('shipSpeedTraits', cat).map((t) => depuisEnveloppe(t, {
      meta: facts(
        signedFact(tr('codex.fiche.mouvement'), t.mMod), signedFact(tr('codex.fiche.capacite'), t.capacityPct, ' %'),
        signedFact(tr('codex.fiche.manoeuvrabilite2'), t.manDR || undefined, ' DR'), signedFact(tr('codex.fiche.cout2'), t.costPct, ' %'),
      ),
    }, cat)),
  },
  shipConstructionTraits: {
    label: 'codex.fiche.traitsDeConstructionNavire', genre: 'codex.genre.traitsDeConstructionNavire', group: 'equipement', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 12',
    build: (_bibliotheque, cat) => collectionDuCatalogue('shipConstructionTraits', cat).map((t) => ({
      id: t.id, label: refLabelAuCatalogue('navalTraits', { id: t.id }, undefined, cat), source: src(t.source, cat),
      meta: facts(
        fact(tr('codex.fiche.niveauMax'), t.maxLevel), signedFact(tr('codex.fiche.coutNiveau'), t.costPctPerLevel, ' %'),
        signedFact(tr('codex.fiche.enduranceNiveau'), t.ePerLevel), signedFact(tr('codex.fiche.blessuresNiveau'), t.bPctPerLevel, ' %'),
        signedFact(tr('codex.fiche.capaciteNiveau'), t.capacityPctPerLevel, ' %'),
      ),
    })),
  },
  seaNavigation: {
    label: 'codex.fiche.navigationMaritimeProgressionSalissuresOrientationPhares', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 13/15',
    build: (_bibliotheque, cat) => {
      const n = cat[fichierNavigationMaritime];
      if (!n) return [];
      const derive = n.orientation.reperes.find((r) => r.issue === 'derive-majeure'); // MDG 13 l.320
      return [{
        id: 'seaNavigation', label: tr('codex.fiche.navigationMaritime'), source: src(n.epuisement.source, cat),
        sections: sections(
          {
            title: tr('codex.fiche.epuisementDeLEquipage'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.testDEpuisement'), v: libelleDeDifficulte(n.epuisement.difficulty, coeurDeLaPartie(cat)) },
              { t: 'kv', k: tr('codex.fiche.testDEpuisementRythmeForce'), v: libelleDeDifficulte(n.epuisement.forcedDifficulty, coeurDeLaPartie(cat)) },
            ],
          },
          {
            title: tr('codex.fiche.vitessesMaximumCaVaLacherCapitaine'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.sansRisque'), v: tr('codex.fiche.jusquAM', { safeBonus: n.vitesseMax.safeBonus }) } as CodexRow,
              ...n.vitesseMax.table.map((row) => ({ t: 'kv', k: tr('codex.fiche.bonusDeM', { v: fourchette(row.min, row.max) }), v: tr('codex.fiche.degats3', { v: libelleDeDifficulte(row.difficulty, coeurDeLaPartie(cat)), damage: row.damage, per: row.per }) } as CodexRow)),
            ],
          },
          {
            title: tr('codex.fiche.salissuresTestHebdomadaireDeResistanceDu'), layout: 'list',
            rows: n.salissures.niveaux.map((l) => ({ t: 'kv', k: tr('codex.fiche.niveau2', { level: l.niveau }), v: tr('codex.fiche.manMNavReparation', { manDR: l.manDR, mMod: l.mMod, navDR: l.navDR, repairPctOfBase: l.repairPctOfBase, desc: l.desc ?? '' }) } as CodexRow)),
          },
          {
            title: tr('codex.fiche.orientationReperes1TestJour'), layout: 'list',
            rows: n.orientation.reperes.map((r) => ({ t: 'kv', k: `DR ${fourchette(r.min, r.max)}`, v: r.desc } as CodexRow)),
          },
          {
            title: tr('codex.fiche.changementDeCap', { die: formatDice(deDeLaTableTiree(n.orientation.changementDeCap)), v: derive ? tr('codex.fiche.aDr', { bonusDeDeriveMajeure: n.orientation.bonusDeDeriveMajeure, v: fourchette(derive.min, derive.max) }) : '' }), layout: 'list',
            rows: n.orientation.changementDeCap.entries.map((r) => ({ t: 'kv', k: fourchette(r.min, r.max, facesDuDe(deDeLaTableTiree(n.orientation.changementDeCap))), v: r.desc } as CodexRow)),
          },
          ...n.zones.map((z) => ({
            title: tr('codex.fiche.zoneDeMer', { zone: z.label, milles: z.largeur }), layout: 'list' as const,
            rows: [
              ...z.modificateurs.map((m) => ({ t: 'kv', k: m.label, v: tr('codex.fiche.drSigne', { dr: avecSigne(m.dr) }) } as CodexRow)),
              ...z.reperes.map((r) => ({ t: 'kv', k: `DR ${fourchette(r.min, r.max)}`, v: r.label } as CodexRow)),
              { t: 'text', text: z.maison } as CodexRow,
            ],
          })),
          {
            title: composeRollLabel(undefined, tr('codex.fiche.pharesClochers'), { skill: { id: 'perception' } }, cat), layout: 'list',
            rows: n.phares.voirLaLumiere.map((r) => ({ t: 'kv', k: tr('codex.fiche.milles', { v: fourchette(r.min, r.max) }), v: libelleDeDifficulte(r.difficulty, coeurDeLaPartie(cat)) } as CodexRow)),
          },
          {
            title: tr('codex.fiche.longsVoyages'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.millesJourParPointDeM'), v: String(n.longsVoyages.millesParJourParM) } as CodexRow,
              { t: 'kv', k: tr('codex.fiche.sansVoguerDeNuit'), v: `÷${n.longsVoyages.sansVoguerDeNuitDiviseur}` } as CodexRow,
              { t: 'kv', k: tr('codex.fiche.progressionDuTestDEquipage'), v: `±${n.longsVoyages.progressionPctParDR} % / DR` } as CodexRow,
            ],
          },
          {
            title: tr('codex.fiche.coursePoursuiteDistancesDEvasion'), layout: 'list',
            rows: n.poursuite.escapeDistances.map((e) => ({ t: 'kv', k: e.label, v: tr('codex.fiche.points', { distance: e.distance }) } as CodexRow)),
          },
          {
            title: tr('codex.fiche.reparationsAuPort'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.coutAuPort'), v: tr('codex.fiche.poBlessure', { portCostGoldPerWound: n.reparation.portCostGoldPerWound }) } as CodexRow,
              { t: 'kv', k: tr('codex.fiche.tempsDeTest'), v: formatDice(n.reparation.testHours.dice) } as CodexRow,
              { t: 'kv', k: tr('codex.fiche.blessuresRepareesTest'), v: formatDice(n.reparation.woundsPerTest.dice) } as CodexRow,
            ],
          },
        ),
      }];
    },
  },
  seaPerils: {
    label: 'codex.fiche.perilsEnMerEchouageIcebergsDetroits', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 13',
    build: (_bibliotheque, cat) => {
      const p = cat[fichierPerilsMaritimes];
      if (!p) return [];
      return [{
        id: 'seaPerils', label: tr('codex.fiche.perilsEnMer'), desc: p.echouer.desc, source: src(p.echouer.source, cat),
        sections: sections(
          {
            title: tr('codex.fiche.dangersFlottants'), layout: 'list',
            rows: p.hazards.map((h) => ({ t: 'kv', k: h.label, v: `IC ${h.ic}${h.m != null ? ` · M${h.m}` : ''}${h.strandChancePct != null ? tr('codex.fiche.echouage', { strandChancePct: h.strandChancePct }) : ''}${h.entangleChancePct != null ? tr('codex.fiche.empetrement', { entangleChancePct: h.entangleChancePct }) : ''} — ${h.desc}` } as CodexRow)),
          },
          {
            title: tr('codex.fiche.detroits'), layout: 'list',
            rows: p.detroits.map((d) => ({ t: 'kv', k: d.label, v: `M${d.m} · Nav ${d.navDR}` } as CodexRow)),
          },
          {
            title: tr('codex.fiche.tourbillons'), layout: 'list',
            rows: p.tourbillons.map((w) => ({ t: 'kv', k: w.label, v: tr('codex.fiche.mRayonMSpiraleMMan', { m: w.m, zoneRadiusM: w.zoneRadiusM, zoneSpiralM: w.zoneSpiralM, manDR: w.manDR, ic: w.ic, v: libelleDeDifficulte(w.evasion.difficulty, coeurDeLaPartie(cat)), drCible: w.evasion.drCible }) } as CodexRow)),
          },
          {
            title: tr('codex.fiche.gestionDesPerilsReperageEvitementPar'), layout: 'list',
            rows: p.gestionDesPerils.map((g) => ({ t: 'kv', k: `${g.distanceM} m`, v: tr('codex.fiche.reperageEvitement', { v: libelleDeDifficulte(g.spot, coeurDeLaPartie(cat)), v2: libelleDeDifficulte(g.avoid, coeurDeLaPartie(cat)) }) } as CodexRow)),
          },
        ),
      }];
    },
  },
  seaWeather: {
    label: 'codex.fiche.meteoDeLaMerDesGriffes', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 13',
    build: (_bibliotheque, cat) => {
      const w = cat[fichierMeteoMaritime];
      if (!w) return [];
      // Les 4 aspects du tirage (`table[].precipitations`/`.temperature`/`.visibilite`/`.vent`) sont des
      // références de catalogue (`w.precipitations`/`weather.json › temperatures`/`w.visibilites`/`.vents`, CHACUN déjà porteur
      // de son `label` FR verbatim MDG) — la fiche résout id→label PAR LOOKUP (jamais l'id affiché ;
      // aucune duplication de `label` sur `table.entries[]`, la SOURCE UNIQUE du libellé reste le catalogue).
      const precipLabel = new Map(w.precipitations.map((p) => [p.id, p.label]));
      const temperatures = collectionDuCatalogue('weatherTemperatures', cat).filter((t) => w.table.entries.some((row) => row.temperature.id === t.id));
      const tempLabel = new Map(temperatures.map((t) => [t.id, t.label]));
      const visLabel = new Map(w.visibilites.map((v) => [v.id, v.label]));
      const windLabel = new Map(w.vents.map((v) => [v.id, v.label]));
      return [{
        id: 'seaWeather', label: tr('codex.fiche.meteoDeLaMerDesGriffes'), source: src(w.table.entries[0]?.source, cat),
        meta: facts(fact(tr('codex.fiche.modificateurMerChaude'), w.warmSeaMod)),
        sections: sections(
          {
            title: tr('codex.fiche.tirageQuotidienSaisonParAspect', { die: formatDice(deDeLaTableTiree(w.table)) }), layout: 'list',
            rows: w.table.entries.map((row) => ({
              t: 'kv', k: fourchette(row.min, row.max),
              v: [precipLabel.get(row.precipitations.id), tempLabel.get(row.temperature.id), visLabel.get(row.visibilite.id), windLabel.get(row.vent.id)].join(' · '),
            } as CodexRow)),
          },
          {
            title: tr('codex.fiche.modificateurSaisonnier'), layout: 'list',
            rows: saisonSchema.options.map((s) => (
              { t: 'kv', k: entreeDe('weather', s, cat)?.label ?? s, v: String(w.seasonMod.saisons[s]) } as CodexRow
            )),
          },
          {
            title: tr('codex.fiche.precipitations'), layout: 'list',
            rows: w.precipitations.map((p) => ({ t: 'kv', k: p.label, v: p.desc ?? '—' } as CodexRow)),
          },
          {
            title: tr('codex.fiche.temperature'), layout: 'list',
            rows: temperatures.map((t) => ({ t: 'kv', k: t.label, v: testDeTemperature(t, cat) ?? '—' } as CodexRow)),
          },
          {
            title: tr('codex.fiche.visibilite'), layout: 'list',
            rows: w.visibilites.map((v) => ({ t: 'kv', k: v.label, v: v.drPenalty != null ? tr('codex.fiche.drAuDelaDeM', { drPenalty: v.drPenalty, beyondM: String(v.beyondM) }) : '—' } as CodexRow)),
          },
          {
            title: tr('codex.fiche.vents'), layout: 'chips',
            // Libellés d'état de vent : des ÉTIQUETTES → pastille nue, comme leurs voisines.
            rows: w.vents.map((v) => ({ t: 'chip', label: v.label } as CodexRow)),
          },
        ),
      }];
    },
  },
  seaCargo: {
    label: 'codex.fiche.commerceMaritimeAchatVenteSurcharge', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 15',
    build: (_bibliotheque, cat) => {
      const c = cat[fichierCommerceMaritime];
      if (!c) return [];
      const { achat, vente, surcharge, opportunite } = c;
      return [{
        id: 'seaCargo', label: c.label, source: src(c.source, cat),
        sections: sections(
          {
            title: tr('codex.fiche.achat'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.multiplicateurDeDisponibilite'), v: `×${achat.multiplicateurDeDisponibilite}` },
              { t: 'kv', k: tr('codex.fiche.competenceDuMarchand'), v: competenceDuMarchand(achat.competenceDuMarchand) },
              { t: 'kv', k: tr('codex.fiche.competenceDansUnGrandPort'), v: competenceDuMarchand(achat.competenceGrandPort) },
              { t: 'kv', k: tr('codex.fiche.drDuVendeurPourAchatPartiel'), v: avecSigne(achat.drVendeurAchatPartiel) },
              { t: 'kv', k: tr('codex.fiche.drDuVendeurPourSurplus'), v: avecSigne(achat.drVendeurSurplus) },
            ],
          },
          {
            title: tr('codex.fiche.prixDOffreRichesseTailleDemande'), layout: 'list',
            rows: vente.prixDOffre.map((b) => ({ t: 'kv', k: fourchette(b.min, b.max), v: `${avecSigne(b.pct)} %` } as CodexRow)),
          },
          {
            title: tr('codex.fiche.vente'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.cibleSansProductionParTaille'), v: String(vente.cibleParTailleSansProduction) },
              { t: 'kv', k: tr('codex.fiche.bonusDeCommerce'), v: avecSigne(vente.bonusDeCommerce) },
              { t: 'kv', k: tr('codex.fiche.ragotSurLaProduction'), v: tr('codex.fiche.ragotCibleParTailleMilles', { v: libelleDeDifficulte(vente.ragotSiProduction.difficulty, coeurDeLaPartie(cat)), cibleParTaille: vente.ragotSiProduction.cibleParTaille, millesMin: vente.ragotSiProduction.millesMin }) },
              { t: 'kv', k: tr('codex.fiche.ragotSurLeSurplus'), v: tr('codex.fiche.ragotCibleParTaille', { v: libelleDeDifficulte(vente.ragotSiSurplus.difficulty, coeurDeLaPartie(cat)), cibleParTaille: vente.ragotSiSurplus.cibleParTaille }) },
              { t: 'kv', k: tr('codex.fiche.drDuVendeur'), v: tr('codex.fiche.drDuVendeurParRelation', { sansProduction: avecSigne(vente.drDuVendeur.sansProduction), demande: avecSigne(vente.drDuVendeur.demande), production: avecSigne(vente.drDuVendeur.production), surplus: avecSigne(vente.drDuVendeur.surplus) }) },
              { t: 'kv', k: tr('codex.fiche.prixDeLiquidation'), v: tr('codex.fiche.pctDuPrixDeBase', { pct: vente.pctDeBradage }) },
            ],
          },
          sectionDeSurcharge(surcharge),
          {
            title: tr('codex.fiche.commerceDOpportunite'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.test'), v: `${refLabelAuCatalogue('skills', opportunite.test.skill!, undefined, cat)} ${libelleDeDifficulte(opportunite.test.difficulty!, coeurDeLaPartie(cat))}` },
              { t: 'kv', k: tr('codex.fiche.drAAtteindre'), v: String(opportunite.drCible) },
              { t: 'kv', k: tr('codex.fiche.tentativesMaximales'), v: String(opportunite.tentativesMax) },
              ...(opportunite.encInvestiMax ? [{ t: 'kv', k: tr('codex.fiche.investissementMaximalEnc'), v: tr('codex.fiche.oui') } as CodexRow] : []),
              ...opportunite.issues.map((o) => ({
                t: 'kv',
                k: [
                  libelleDeValeur(issueDuTestSchema, o.on),
                  o.manquantMin != null ? tr('codex.fiche.manqueAuMoinsDr', { n: o.manquantMin }) : null,
                  o.drSupplementaireMin != null ? tr('codex.fiche.drEnPlusOuDavantage', { n: o.drSupplementaireMin }) : null,
                ].filter(Boolean).join(' · '),
                v: `${avecSigne(o.pct)} %`,
              } as CodexRow)),
            ],
          },
        ),
      }];
    },
  },
  landCargo: {
    label: 'codex.fiche.commerceTerrestreEtFluvialVinAchat', group: 'tables', cluster: 'codex.fiche.voyageTerrestre', sourceRef: 'MSRC 13',
    build: (_bibliotheque, cat) => {
      const c = cat[fichierCommerceTerrestre];
      if (!c) return [];
      const { achat, vente, ragot } = c;
      return [{
        id: 'landCargo', label: c.label, source: src(achat.source, cat),
        meta: facts(fact(tr('codex.fiche.ragot'), libelleDeDifficulte(ragot.difficulty, coeurDeLaPartie(cat)))),
        sections: sections(
          {
            title: tr('codex.fiche.qualiteDuVin', { die: formatDice(deDeLaTableTiree(c.qualiteDuVin)) }), layout: 'list',
            rows: c.qualiteDuVin.entries.map((q) => ({ t: 'kv', k: fourchette(q.min, q.max, facesDuDe(deDeLaTableTiree(c.qualiteDuVin))), v: tr('codex.fiche.qualitePrixCo', { label: q.label, price: q.price }) } as CodexRow)),
          },
          {
            title: tr('codex.fiche.achat'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.multiplicateurDeDisponibilite'), v: `×${achat.multiplicateurDeDisponibilite}` },
              { t: 'kv', k: tr('codex.fiche.competenceDuMarchand'), v: competenceDuMarchand(achat.competenceDuMarchand) },
              { t: 'kv', k: tr('codex.fiche.surcoutDAchatPartiel'), v: `${avecSigne(achat.pctSurcoutPartiel)} %` },
              { t: 'kv', k: tr('codex.fiche.encombrementMinimal'), v: String(achat.encMin) },
              { t: 'kv', k: tr('codex.fiche.evaluationDuVin'), v: tr('codex.fiche.evaluationDuVinSeuil', { v: libelleDeDifficulte(achat.difficulteEvaluationVin, coeurDeLaPartie(cat)), v2: libelleDeDifficulte(achat.difficulteEvaluationVinFacile, coeurDeLaPartie(cat)), seuil: achat.seuilResistanceAlcool }) },
            ],
          },
          {
            title: tr('codex.fiche.miseAPrixSelonLaRichesse'), layout: 'list',
            rows: vente.offreParRichesse.map((b) => ({ t: 'kv', k: `${fourchette(b.min, b.max)} · ${b.label}`, v: `${avecSigne(b.pct)} %` } as CodexRow)),
          },
          {
            title: tr('codex.fiche.vente'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.cibleParTaille'), v: String(vente.cibleParTaille) },
              { t: 'kv', k: tr('codex.fiche.bonusDeCommerce'), v: avecSigne(vente.bonusDeCommerce) },
              { t: 'kv', k: tr('codex.fiche.prixDeBradage'), v: tr('codex.fiche.pctDuPrixDeBase', { pct: vente.pctDeBradage }) },
            ],
          },
          {
            title: tr('codex.fiche.rumeursCommerciales', { die: formatDice(deDeLaTableTiree(c.rumeurs)) }), layout: 'list',
            rows: c.rumeurs.entries.flatMap((r) => [
              { t: 'sub', label: fourchette(r.min, r.max, facesDuDe(deDeLaTableTiree(c.rumeurs))) } as CodexRow,
              { t: 'text', text: r.desc } as CodexRow,
              ...r.biens.map((id) => cargoRow(id, undefined, cat)),
            ]),
          },
        ),
      }];
    },
  },
  contrebande: {
    label: 'codex.fiche.contrebande', group: 'tables', cluster: 'codex.fiche.voyageTerrestre', sourceRef: 'Salzenmund 71',
    build: (_bibliotheque, cat) => {
      const c = cat[fichierContrebande];
      if (!c) return [];
      const { recherche, generateur, marchandage, charme, rumeurs } = c;
      const coeur = coeurDeLaPartie(cat);
      const competence = (id: 'ragot' | 'charme') => refLabelAuCatalogue('skills', { id }, undefined, cat);
      const cargaisons = (biens: (typeof generateur.entries)[number]['cargaisons']): CodexRow[] => biens.map(({ cargo: cargaison, nature }) => ({
        ...cargoRow(cargaison.id, undefined, cat),
        badge: garanti(c.natures.find((n) => n.id === nature.id), nature.id, 'nature de contrebande').label,
      }));
      const variation = ({ pct, pctNegociateur }: typeof marchandage.vente.gagne): string => pctNegociateur === undefined
        ? `${avecSigne(pct)} %`
        : tr('codex.fiche.variationDuNegociateur', { pct: avecSigne(pct), pctNegociateur: avecSigne(pctNegociateur), talent: refLabelAuCatalogue('talents', { id: 'negociateur' }, undefined, cat) });
      return [depuisEnveloppe(c, {
        sections: sections(
          {
            title: tr('codex.fiche.naturesDeContrebande'), layout: 'list',
            rows: c.natures.map((n) => ({ t: 'kv', k: n.label, v: libelleDeDifficulte(n.difficulty, coeur) })),
          },
          {
            title: tr('codex.fiche.rechercheDeContrebande'), layout: 'list',
            rows: [
              { t: 'kv', k: competence('ragot'), v: libelleDeDifficulte(recherche.ragot, coeur) },
              { t: 'kv', k: tr('codex.fiche.multiplicateurDeDisponibilite'), v: `×${recherche.facteur}` },
              { t: 'kv', k: tr('codex.fiche.bonusDeCommerce'), v: avecSigne(recherche.bonusDeCommerce) },
            ],
          },
          {
            title: tr('codex.fiche.statutsDeContrebande', { die: formatDice(deDeLaTableTiree(generateur)) }), layout: 'list',
            rows: generateur.entries.flatMap((r): CodexRow[] => [
              { t: 'sub', label: `${fourchette(r.min, r.max, facesDuDe(deDeLaTableTiree(generateur)))} · ${r.label}` },
              { t: 'kv', k: tr('codex.fiche.cout2'), v: tr(r.sansMarchandage ? 'codex.fiche.pctSansMarchandage' : 'codex.fiche.pctDuPrixDeBase', { pct: r.coutPct }) },
              ...cargaisons(r.cargaisons),
            ]),
          },
          {
            title: tr('codex.fiche.marchandageDeContrebande'), layout: 'list',
            rows: [
              { t: 'kv', k: tr('codex.fiche.achatGagne'), v: variation(marchandage.achat.gagne) },
              { t: 'kv', k: tr('codex.fiche.achatPerdu'), v: variation(marchandage.achat.perdu) },
              { t: 'kv', k: tr('codex.fiche.venteGagnee'), v: variation(marchandage.vente.gagne) },
              { t: 'kv', k: tr('codex.fiche.ventePerdue'), v: variation(marchandage.vente.perdu) },
              { t: 'kv', k: competence('charme'), v: tr('codex.fiche.charmeDeContrebande', { v: libelleDeDifficulte(charme.difficulty, coeur), dr: charme.dr }) },
            ],
          },
          {
            title: tr('codex.fiche.rumeursDeContrebande', { die: formatDice(deDeLaTableTiree(rumeurs)) }), layout: 'list',
            rows: [
              { t: 'kv', k: competence('ragot'), v: libelleDeDifficulte(rumeurs.ragot, coeur) },
              ...rumeurs.entries.flatMap((r): CodexRow[] => [
                { t: 'sub', label: `${fourchette(r.min, r.max, facesDuDe(deDeLaTableTiree(rumeurs)))} · ${r.label}` },
                ...(r.demande ? [{ t: 'chip', label: tr('codex.fiche.demande') } as const, ...r.demande.map((id) => cargoRow(id, undefined, cat))] : []),
                ...(r.offre ? [{ t: 'kv', k: tr('codex.fiche.offreDeContrebande'), v: garanti(generateur.entries.find((s) => s.id === r.offre?.statut.id), r.offre.statut.id, 'statut de contrebande').label } as const, ...cargaisons(r.offre.cargaisons)] : []),
              ]),
            ],
          },
        ),
      }, cat)];
    },
  },
  montures: {
    label: 'codex.fiche.monturesProfilsDeVoyage', genre: 'codex.genre.monturesProfilsDeVoyage', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('montures', cat).map((p) => depuisEnveloppe(p, {
      meta: facts(fact(tr('codex.fiche.mouvement'), p.m), fact(tr('codex.fiche.endurance'), p.e), fact(tr('codex.fiche.trotte'), p.trot ? tr('codex.fiche.oui') : tr('codex.fiche.non'))),
      sections: sections(chips(tr('codex.fiche.betesLiees'), p.creatureIds.map((id) => idRefRow('creatures', id, undefined, undefined, cat)))),
    }, cat)),
  },
  // Une action de combat nomme le geste joué (l'`EffectSource` d'un geste) ; sa règle est la fiche de son foyer (`rule`).
  actions: {
    label: 'codex.fiche.actions', genre: 'codex.genre.actions', group: 'effets',
    build: (bibliotheque, cat) => collectionDuCatalogue('actions', cat).map((a) => depuisEnveloppe(a, {
      meta: facts(fact(tr('codex.fiche.coutAction'), valeurFR(fichierActions, 'coutAction', a.coutAction)), fact(tr('codex.fiche.coutDuCavalier'), a.coutDuCavalier && valeurFR(fichierActions, 'coutDuCavalier', a.coutDuCavalier))),
      sections: sections(regleChips(a.rule, cat), ...reverseSections('actions', a.id, bibliotheque, cat)),
    }, cat)),
  },
  tavernGames: {
    label: 'codex.fiche.jeuxDeTaverne', genre: 'codex.genre.jeuxDeTaverne', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('tavernGames', cat).map((g) => depuisEnveloppe(g, {
      meta: facts(
        fact(tr('codex.fiche.competence'), g.skill ? refLabelAuCatalogue('skills', g.skill, undefined, cat) : tr('codex.fiche.pariAucuneCompetence')),
        fact(tr('codex.fiche.caracteristique'), g.characteristic ? CHAR_LABELS[g.characteristic] : null),
        fact(tr('codex.fiche.difficulte'), g.difficulty ? libelleDeDifficulte(g.difficulty, coeurDeLaPartie(cat)) : null),
        fact(tr('codex.fiche.speciaux'), g.specials?.length ? g.specials.map((sp) => `${refLabelAuCatalogue('talents', { id: sp.hasTalent }, undefined, cat)} : ${
          sp.effet === 'cran' ? tr('codex.fiche.cranPlusFacile', { steps: sp.steps, v: sp.steps > 1 ? 's' : '' }) : libelleDeDifficulte(sp.difficulty, coeurDeLaPartie(cat))}`).join(' ; ') : null),
        fact(tr('codex.fiche.mode'), g.pot ? tr('codex.fiche.miseEtPotD', { die: formatDice(deDeLaTableTiree(g.pot)) })
          : g.volley ? tr('codex.fiche.voleeDeLancers', { throws: g.volley.throws })
            : g.mode === 'etendu' ? tr('codex.fiche.etenduDr', { v: g.drCible ?? '?' }) : tr('codex.fiche.opposeSimple')),
        fact(tr('codex.fiche.plafondDeDr'), g.drCap ?? null),
        fact(tr('codex.fiche.nombreCible'), g.pot?.targetRange ? fourchette(g.pot.targetRange.min, g.pot.targetRange.max) : null),
        fact(tr('codex.fiche.totalExact'), g.volley?.exact ?? null),
        fact(tr('codex.fiche.aAbattre'), g.volley?.reserve ?? null),
        fact(tr('codex.fiche.camps'), g.sides?.length ? g.sides.map((s) => tr('codex.fiche.pieces', { label: s.label, pieces: s.pieces })).join(tr('codex.fiche.contre')) : null),
        fact(tr('codex.fiche.toursMaison'), g.combined?.tours ?? null),
      ),
    }, cat)),
  },
  obsessions: {
    ordre: 'livre', label: 'codex.fiche.obsessionsTable', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('obsessions', cat).map((o) => ({
      id: o.id, label: refLabelAuCatalogue('groups', { id: o.id }, undefined, cat), sub: bandeAuDe(obsessionsDie(cat), o.min, o.max),
    })),
  },
  talentsAleatoires: {
    label: 'codex.fiche.talentsAleatoires', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('talentsAleatoires', cat).map((t) => ficheDeTableDeRefs(t, t, 'talents', cat)),
  },
  carrieresAleatoires: {
    label: 'codex.fiche.carrieresAleatoires', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('carrieresAleatoires', cat).map((t) => ficheDeTableDeRefs(t, porteurDuDeDeCarrieres(t, cat), 'careers', cat)),
  },
  especesAleatoires: {
    label: 'codex.fiche.especesAleatoires', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('especesAleatoires', cat).map((t) => ficheDeTableDeRefs(t, t, 'especes', cat)),
  },
  cargaisonsAleatoires: {
    label: 'codex.fiche.cargaisonsAleatoires', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('cargaisonsAleatoires', cat).map((t) => ficheDeTableDeRefs(t, t, 'cargoes', cat)),
  },
  mutationNature: {
    label: 'codex.fiche.mutationNature', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('mutationNature', cat).map((t) => ficheDeTableDeRefs(t, t, 'mutationTables', cat)),
  },
  reglesOptionnelles: {
    // V9 #1318 : le catalogue des règles optionnelles est une DONNÉE (`reglesOptionnelles.json`) —
    // exposé/éditable ici comme tout catalogue. Le panneau in-game reste la porte de la VALEUR jouée
    // (surcharge runtime persistée) ; cette fiche montre le catalogue lui-même.
    label: 'codex.fiche.reglesOptionnelles', genre: 'codex.genre.reglesOptionnelles', group: 'tables',
    build: (_bibliotheque, cat) => collectionDuCatalogue('reglesOptionnelles', cat).map((r) => depuisEnveloppe(r, {
      sub: r.group, desc: r.hint,
      meta: facts(
        fact(tr('codex.fiche.ref'), r.ref),
        fact(tr('codex.fiche.controle'), valeurFR(fichierReglesOptionnelles, 'kind', r.kind)),
        fact(tr('codex.fiche.defaut'), ruleValueLabel(r.default)),
        fact(tr('codex.fiche.valeurs'), r.kind === 'mode' ? r.options.join(' · ') : null),
        fact(tr('codex.fiche.bornes'), r.kind === 'param' ? tr('codex.fiche.deA', { min: r.min, max: r.max, v: r.step ? tr('codex.fiche.pasDe', { step: r.step }) : '' }) : null),
        fact(tr('codex.fiche.actionAttachee'), r.action ? tr('codex.fiche.si', { label: r.action.label, v: ruleValueLabel(r.action.when) }) : null),
      ),
      sections: sections(effectsSection(r.effects, ETATS_DU_CODEX, tr('codex.fiche.effetsDeclenches'), cat)),
    }, cat)),
  },
  surincantation: {
    label: 'codex.fiche.tableauDeSurincantationVdm', group: 'tables', sourceRef: 'VDM 02',
    build: (_bibliotheque, cat) => fichesDeSurincantation('surincantation', cat),
  },
  surincantationCrb: {
    label: 'codex.fiche.tableauDeSurincantationCrb', group: 'tables', sourceRef: 'CRB 070',
    build: (_bibliotheque, cat) => fichesDeSurincantation('surincantation-crb', cat),
  },
  structureCriticals: {
    ordre: 'livre', label: 'codex.fiche.critiquesDeStructure', genre: 'codex.genre.critiquesDeStructure', group: 'effets',
    build: (_bibliotheque, cat) => {
      const tableau = cat[critiquesDeStructure.file];
      if (!tableau) return [];
      const de = deDeTirageDe<typeof critiquesDeStructure>(tableau);
      return tableOuverte(collectionDuCatalogue('structureCriticals', cat)).map((c) => ({
        id: c.id, label: c.label, sub: bandeAuDe(de, c.min, c.max), desc: c.note,
        meta: facts(
          c.blessures != null ? fact(tr('codex.fiche.blessures'), c.blessures) : null,
          c.trivial ? fact(tr('codex.fiche.type'), tr('codex.fiche.trivialeT')) : null,
          c.destroyed ? fact(tr('codex.fiche.effondrement'), tr('codex.fiche.oui')) : null,
        ),
      }));
    },
  },
  artilleryMisfire: {
    ordre: 'livre', label: 'codex.fiche.incidentsDeTirParSalve', genre: 'codex.genre.incidentsDeTirParSalve', group: 'effets',
    build: (_bibliotheque, cat) => {
      if (!cat[fichierIncidentsDeSalve]) return [];
      const de = artilleryMisfireDie(cat);
      return collectionDuCatalogue('artilleryMisfire', cat).map((e) => ({
        id: e.id, label: e.label, sub: bandeAuDe(de, e.min, e.max), desc: e.note,
        meta: facts(
          fact(tr('codex.fiche.localisation'), e.localisation === 'brasPrincipal' ? tr('codex.fiche.brasPrincipal') : tr('codex.fiche.aleatoire')),
          e.perSalveIndex ? fact(tr('codex.fiche.repetition'), tr('codex.fiche.parIndiceDeSalveRestant')) : null,
          e.destroyed ? fact(tr('codex.fiche.pieceDetruite'), tr('codex.fiche.oui')) : null,
          e.strayFire ? fact(tr('codex.fiche.tirPerdu'), tr('codex.fiche.tirPerdu.ligne', { distance: formatDice(e.strayFire.distance), difficulte: libelleDeDifficulte(e.strayFire.esquive, coeurDeLaPartie(cat)) })) : null,
        ),
      }));
    },
  },
  // Cargaisons (#1684) : le DATASET éditable est le tableau brut du JSON (marqueurs de l'Index compris,
  // cf. `data/overrides.ts`), la VUE Compendium n'en montre que les marchandises — un marqueur n'a ni
  // prix ni disponibilité, donc aucune fiche à ouvrir. Le filtre est ICI, pas dans la donnée. Les
  // marchandises se groupent par voie, la table du livre qui les porte.
  cargoes: {
    label: 'codex.fiche.cargaisons', genre: 'codex.genre.cargaisons', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('cargoes', cat).filter(isEchangeable).map((c) => {
      const voie = valeurFR(fichierCargaisons, 'voie', c.voie);
      return depuisEnveloppe(c, { group: voie, sub: voie, meta: facts(fact(tr('codex.fiche.vin'), c.wine ? tr('codex.fiche.oui') : null)) }, cat);
    }),
  },
  riverPerils: {
    label: 'codex.fiche.perilsFluviaux', genre: 'codex.genre.perilsFluviaux', group: 'monde',
    build: (_bibliotheque, cat) => collectionDuCatalogue('riverPerils', cat).map((p) => depuisEnveloppe(p, { sub: p.kind }, cat)),
  },
  crewMorale: {
    label: 'codex.fiche.moralDEquipage', group: 'tables', cluster: 'codex.fiche.merRiviere', sourceRef: 'MDG 14',
    build: (_bibliotheque, cat) => {
      const c = cat[fichierMoral];
      if (!c) return [];
      const facteur = (id: string): string => entreeDe('jauges', c.jauge.id, cat)?.facteurs.find((f) => f.id === id)?.label ?? id;
      return [{
        id: 'crewMorale', label: c.label, source: src(c.source, cat),
        sections: sections(
          { title: tr('codex.fiche.jauge'), layout: 'chips', rows: [idRefRow('jauges', c.jauge.id, undefined, undefined, cat)] },
          { title: tr('codex.fiche.paies'), layout: 'list', rows: c.paies.map((p): CodexRow => ({ t: 'kv', k: facteur(p.facteur.id), v: `×${p.foisLaSolde}${p.recommandee ? tr('codex.fiche.paieRecommandee') : ''}` })) },
          {
            title: tr('codex.fiche.constatsDuBord'), layout: 'list',
            rows: c.circonstances.map(({ fait, facteur: f }): CodexRow => ({
              t: 'kv', v: facteur(f.id),
              k: typeof fait === 'string' ? libelleDeValeur(constatDuBordSchema, fait) : tr('codex.fiche.seulVivre', { vivre: refLabelAuCatalogue('trappings', fait.vivreSeul, undefined, cat) }),
            })),
          },
          {
            title: tr('codex.fiche.membresParOfficier'), layout: 'list',
            rows: [idRefRow('creatures', c.encadrement.officier.id, undefined, undefined, cat), ...c.encadrement.paliers.map((p): CodexRow => ({ t: 'kv', k: fourchette(p.min, p.max), v: p.facteur ? facteur(p.facteur.id) : '—' }))],
          },
        ),
      }];
    },
  },
  regles: {
    label: 'codex.fiche.reglesDeJeu', genre: 'codex.genre.reglesDeJeu', group: 'monde',
    // Une règle chiffrée montre les valeurs et les Tests que le moteur lit (`engine/reglesChiffrees.ts`, #1173).
    build: (_bibliotheque, cat) => collectionDuCatalogue('regles', cat).map((r) => {
      const enVigueur = rangeesEnVigueur(r, cat);
      const sections: CodexSection[] = [
        ...(enVigueur.length ? [{
          title: tr('codex.fiche.valeursChiffrees'), layout: 'list' as const,
          rows: enVigueur.map(({ rangee, echelle, mod }): CodexRow => {
            const k = rangee.skills ? `${rangee.skills.map((s) => refLabelAuCatalogue('skills', { id: s }, undefined, cat)).join(', ')} : ${rangee.label}` : rangee.label;
            if (rangee.palier !== undefined) return { t: 'kv', k, v: libelleDeDifficulte(rangee.palier, coeurDeLaPartie(cat)) };
            switch (echelle) {
              case 'source': return { t: 'kv', k, v: montantAffiche({ sens: rangee.sens! }) };
              case 'dr': return { t: 'kv', k, v: montantAffiche({ dr: mod }) };
              case 'valeur': return { t: 'kv', k, v: montantAffiche({ value: mod }) };
              case 'bande': return { t: 'kv', k, v: tr('codex.fiche.bandeDesLe', { n: rangee.seuil! }) };
            }
          }),
        }] : []),
        ...(r.tests?.length ? [{
          title: tr('codex.fiche.testsNommes'), layout: 'list' as const,
          rows: r.tests.map(({ label, test: t }): CodexRow => ({ t: 'kv', k: label, v: `${refLabelAuCatalogue('skills', t.skill, undefined, cat)} ${libelleDeDifficulte(t.difficulty, coeurDeLaPartie(cat))}` })),
        }] : []),
        ...(r.passage ? sectionsDuPassage(r.passage, cat) : []),
        ...(r.integrite ? sectionsDeLIntegrite(r.integrite, cat) : []),
      ];
      return depuisEnveloppe(r, sections.length ? { sections } : undefined, cat);
    }),
  },
} satisfies Record<CleCodex, CodexCategorySpec>;

const specsDuCodex: Readonly<Record<CleCodex, CodexCategorySpec>> = CODEX_SPECS;

/** Le passage d'une règle : ses Tailles, puis ce qu'y subit chaque occupant, sous sa Condition. LSS 38 l.13-27 */
function sectionsDuPassage({ debout, rampant, occupants }: Passage, cat: Catalogue): CodexSection[] {
  return [
    {
      title: tr('codex.fiche.taille'), layout: 'list',
      rows: [
        { t: 'kv', k: tr('codex.fiche.passageDebout'), v: SIZE_LABEL[debout] },
        ...(rampant ? [{ t: 'kv' as const, k: tr('codex.fiche.passageRampant'), v: SIZE_LABEL[rampant] }] : []),
      ],
    },
    ...occupants.map(({ when: si, passive, maladresse }): CodexSection => ({
      title: si ? tr('codex.describe.si', { v: humanizeCondition(si, [], false, cat) }) : tr('codex.fiche.passageTous'), layout: 'list',
      rows: [
        ...opRows(passive ?? [], undefined, cat),
        ...(maladresse ? [{ t: 'sub' as const, label: tr('codex.fiche.passageMaladresse') }, ...opRows(maladresse, undefined, cat)] : []),
      ],
    })),
  ];
}

/** L'Intégrité d'une règle : ses paliers, l'issue de chaque acte risqué par colonne du d100, l'éboulement et l'effondrement.
 *  LSS 38 l.80-118 */
function sectionsDeLIntegrite({ paliers, colonnes, risques, eboulement, effondrement }: Integrite, cat: Catalogue): CodexSection[] {
  const colonne = (i: number) => fourchette(i === 0 ? 1 : colonnes[i - 1] + 1, colonnes[i] ?? null);
  const { voies, drCible } = effondrement.degagement;
  return [
    { title: tr('codex.fiche.integrite'), layout: 'list', rows: paliers.map((p) => ({ t: 'kv', k: p.label, v: tr('codex.fiche.integriteScore', { score: p.seuil }) })) },
    {
      title: tr('codex.fiche.actesRisques'), layout: 'list',
      rows: risques.map((r) => ({ t: 'kv', k: r.label, v: r.issues.map((issue, i) => `${colonne(i)} : ${libelleDeValeur(issueDuRisqueSchema, issue)}`).join(' · ') })),
    },
    {
      title: libelleDeValeur(issueDuRisqueSchema, 'eboulement'), layout: 'list',
      rows: [{ t: 'kv', k: tr('codex.fiche.rayonDeLEboulement', { m: eboulement.radiusM }), v: humanizeFlowSentence(eboulement.flow, [], cat) }],
    },
    {
      title: libelleDeValeur(issueDuRisqueSchema, 'effondrement'), layout: 'list',
      rows: [
        { t: 'kv', k: tr('codex.fiche.passageTous'), v: humanizeFlowSentence(effondrement.flow, [], cat) },
        { t: 'kv', k: tr('codex.fiche.degagement', { dr: drCible }), v: voies.map((v) => epreuveDite(v, v.difficulty ?? DIFFICULTE_PAR_DEFAUT, cat)).join(' · ') },
      ],
    },
  ];
}

function categoriesDuCodex(lirePaire: () => PaireDuCodex): CodexCategory[] {
  return (Object.entries(specsDuCodex) as [CleCodex, CodexCategorySpec][])
    .map(([key, spec]) => makeCategory(key, spec, lirePaire));
}

/** Les catégories du processus, dans l'ordre de déclaration, lisent le couple courant à chaque accès aux fiches. */
export const CODEX: CodexCategory[] = categoriesDuCodex(() => paireDuCodex([]));

const categoriesDuCouple = memoDuCodex((bibliotheque, cat) => categoriesDuCodex(() => [bibliotheque, cat]));

function categoriesDuContexte(contexte: ContexteDuCodex): CodexCategory[] {
  return contexte.length ? categoriesDuCouple(...contexte) : CODEX;
}

function categorieConnue(key: string): key is CleCodex {
  return Object.prototype.hasOwnProperty.call(specsDuCodex, key);
}

/** Un tableau de couleur : son dé, et une section par document de race, ses rangées à leur fourchette. */
function couleursDuTableau(tableau: TableauDeCouleur, cat: Catalogue): CodexItem[] {
  const table = documentDuTableau(tableau, cat);
  if (!table) return [];
  const de = deDuTableauDeCouleur(tableau, cat);
  return [depuisEnveloppe(table, {
    sub: formatDice(de),
    sections: sections(...collectionDuCatalogue('races', cat).map((race): CodexSection => ({
      title: race.label, layout: 'list',
      rows: race[tableau].entries.map((r) => ({ t: 'kv', k: bandeAuDe(de, r.min, r.max), v: r.label })),
    }))),
  }, cat)];
}

/** Catégories d'une famille, dans l'ordre de déclaration. */
export function categoriesIn(
  group: CodexGroup,
  ...contexte: ContexteDuCodex
): CodexCategory[] {
  return categoriesDuContexte(contexte).filter((c) => c.group === group);
}

/** Sous-groupe repliable de la barre de catégories, identifié par la clé de traduction déclarée. */
export interface CodexCluster { id: string; label: string; cats: CodexCategory[] }
/** Éclate les catégories d'une famille en pastilles à plat et sous-groupes repliables, dans l'ordre de déclaration. */
export function clustersIn(
  group: CodexGroup,
  ...contexte: ContexteDuCodex
): { flat: CodexCategory[]; clusters: CodexCluster[] } {
  const flat: CodexCategory[] = [];
  const parCle = new Map<MsgKey, CodexCluster>();
  for (const c of categoriesIn(group, ...contexte)) {
    const cle = categorieConnue(c.key) ? specsDuCodex[c.key].cluster : undefined;
    if (!cle) {
      flat.push(c);
      continue;
    }
    let cluster = parCle.get(cle);
    if (!cluster) {
      cluster = { id: cle, label: tr(cle), cats: [] };
      parCle.set(cle, cluster);
    }
    cluster.cats.push(c);
  }
  return { flat, clusters: [...parCle.values()] };
}

/** Catégorie par clé. */
export function categoryByKey(
  key: string,
  ...contexte: ContexteDuCodex
): CodexCategory | undefined {
  if (!categorieConnue(key)) return undefined;
  return categoriesDuContexte(contexte).find((c) => c.key === key);
}

/** Résout une réf Codex (catégorie et id stable). L'index est construit au premier lookup, avec
 *  la première fiche de chaque id non vide. */
export function codexLookupById(
  category: string | undefined,
  id: string | undefined,
  ...contexte: ContexteDuCodex
): CodexItem | undefined {
  if (!category || !id || !categorieConnue(category)) return undefined;
  const projection = projectionDeCategorie(category, ...paireDuCodex(contexte));
  if (!projection.index) {
    const index = new Map<string, CodexItem>();
    for (const item of projection.items) {
      if (item.id && !index.has(item.id)) index.set(item.id, item);
    }
    projection.index = index;
  }
  return projection.index.get(id);
}

/** La cible d'une ouverture du Compendium : une entrée d'une catégorie, et son instance. */
export interface CibleDuCompendium { categorie: string; id: string; instance?: string }

/** La cible de l'entrée `id` de la catégorie `categorie` (`codexLookupById`), et son `instance` quand le terme qui la
 *  désigne en est une ; `null` sans `id` ou sans cette entrée au Codex. */
export function cibleDuCodex(
  categorie: string,
  id: string | undefined,
  instance: string | undefined = undefined,
  ...contexte: ContexteDuCodex
): CibleDuCompendium | null {
  const item = codexLookupById(categorie, id, ...contexte);
  return item ? { categorie, id: item.id, ...(instance === undefined ? {} : { instance }) } : null;
}

const [tete, brasG, brasD, corps, jambeG, jambeD] = LOCALISATIONS_DE_COUP;
const ARMOUR_LOCS: readonly HitLocation[] = [tete, corps, brasG, brasD, jambeG, jambeD];

/** Statbloc d'un combattant VIVANT (valeurs réelles : carac, armes/armure dérivées, états déjà à
 *  part) en sections — MÊME rendu que la fiche Codex (CodexEntry/CodexSections). Sert l'inspection
 *  d'un ennemi en combat sans recopier un panneau partiel. TOUTES les caracs (« – » si inexistante). La Cible
 *  d'individu d'un Trait psy est nommée par `nomDIndividu`. */
export function combatantSections(c: Combatant, nomDIndividu: NomDIndividu | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): CodexSection[] {
  const charRows: CodexRow[] = [
    { t: 'kv', k: 'M', v: String(effectiveMovement(c, cat)), kref: { category: 'characteristics', id: 'mouvement', label: tr('codex.fiche.mouvement') } },
    ...CHAR_KEYS.map((k) => ({ t: 'kv', k: charAbr(k, cat), v: caracDeProfil(c, k, cat) > 0 || c.kind === 'heros' ? String(effectiveChar(c, k, cat)) : '–', kref: { category: 'characteristics', id: k, label: CHAR_LABELS[k] } } as CodexRow)),
    { t: 'kv', k: tr('codex.fiche.taille'), v: SIZE_LABEL[effectiveSize(c.size)] }, // Taille : pas une caractéristique → pas de lien Codex
  ];
  const skillRows: CodexRow[] = (c.skills ?? []).map((s) =>
    idRefRow('skills', s.id, s.spec, `${skillInstanceLabel(s, cat)} ${skillBaseValue(c, { skill: s }, cat)}`, cat),
  );
  // Arme liée par son identité de catalogue (`trappingId`, sinon `builtinId`, `engine/types.ts`
  // `Weapon`) ; sans elle, pastille nue. Dégâts en badge (`damageString`).
  const weaponRows: CodexRow[] = (c.weapons ?? []).map((w) => {
    const badge = damageString(w.damage);
    const id = w.trappingId ?? w.builtinId;
    const category = groupeDeSiege(w.subType, cat) ? 'siegeEngines' : 'trappings';
    return id ? { ...idRefRow(category, id, undefined, w.label, cat), badge } : { t: 'chip', label: w.label, badge };
  });
  const worn = ARMOUR_LOCS.flatMap((loc) => {
    const pa = armourPhysiqueAt(c, loc, cat);
    return pa > 0 ? [`${HIT_LOCATION_LABELS[loc]} ${pa}`] : [];
  });
  return sections(
    { title: tr('codex.fiche.caracteristiques'), layout: 'grid', rows: charRows },
    weaponRows.length ? { title: tr('codex.fiche.armes'), layout: 'chips', rows: weaponRows } : null,
    worn.length ? { title: tr('codex.fiche.armure'), layout: 'list', rows: [{ t: 'text', text: worn.join(' · ') }] } : null,
    chips(tr('codex.fiche.traits'), traitRefRows(c.traits, nomDIndividu, cat)),
    skillRows.length ? { title: tr('codex.fiche.competences'), layout: 'chips', rows: skillRows } : null,
    chips(tr('codex.fiche.talents'), (c.talents ?? []).map((t) => idRefRow('talents', t.talentId, t.spec, undefined, cat))),
    chips(tr('codex.fiche.sorts'), (c.spells ?? []).map((id) => idRefRow('spells', id, undefined, undefined, cat))),
  );
}
