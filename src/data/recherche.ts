/** La recherche dans le catalogue : tirages, entrées de catégorie et libellés. */
import type { NomDeDonnee, PlayerText } from '../i18n/playerText';
import { dataLabel } from './schemas/dataLabel';
import type { TrappingData } from './schemas/trappings.types';
import type { CreatureData } from './schemas/creatures.types';
import type { SpecsSource } from './schemas/grammaire/valeurs/sources';
import { type FeuilleDeSpec, type FeuilleDId, type RefASpecialisation, type TypeEntite } from './schemas/grammaire/ref';
import { lireCleDEspace, retenuParFiltre, suivreLeChemin } from './schemas/grammaire/cle-d-espace';
import { DATASET_DE_LA_CATEGORIE, DATASET_DE_L_ESPACE, type DatasetDeCategorie } from './schemas/_cles-de-dataset.generated';
import { RACINES_VIVANTES } from './_racines-vivantes.generated';
import { premierOffert } from './schemas/catalogue/semences';
import * as objetsSousCatalogue from './schemas/catalogue/objets';
import { type PorteurDeManoeuvre, porteurDeLaManoeuvre as porteurDeLaManoeuvreSousCatalogue } from './schemas/catalogue/references';
import * as porteursSousCatalogue from './schemas/catalogue/porteurs';
import type { SkillRef, TalentRef } from './schemas/catalogue/refFormatLivre';
import { resoutEnEntree, sourceAuCatalogue, SOURCES_DE_SPECS, type SourceDeCatalogue } from './schemas/grammaire/sourcesDeSpecs';
import { slugId } from './schemas/slug';
import { memoParIdentite } from '../lib/memoParIdentite';
import { norm } from '../lib/normalize';
import { tableTotale } from '../lib/tableTotale';
import psychologyJson from './psychology.json';
import type * as psychologyDef from './schemas/defs/sante/psychology';
import structureCriticalsJson from './structure-criticals.json';
import { type Catalogue, coeurDeLaPartie, collectionDuCatalogue, entreeDe, entreeDeLEdition } from './schemas/catalogue/catalogue';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import {
  careerLabelFor as careerLabelForSousCatalogue,
  entryKey as entryKeySousCatalogue,
  libelleDeSpecSource,
  refLabel as refLabelSousCatalogue,
  skillRefLabel as skillRefLabelSousCatalogue,
  specLabel as specLabelSousCatalogue,
  talentRefLabel as talentRefLabelSousCatalogue,
  type CategorieLue,
  type PorteurDeSexe,
  groupLabel as groupLabelSousCatalogue,
  groupesLabel as groupesLabelSousCatalogue,
} from './schemas/catalogue/libelles';
import { choixDeLaFeuilleDId as choixDeLaFeuilleDIdSousCatalogue, choixDeLaSpec as choixDeLaSpecSousCatalogue } from './schemas/catalogue/choix';
import { idsDeLEspaceSous, poolDeSpecs, specAuCatalogue, specCatalogOf as specCatalogOfSousCatalogue } from './schemas/catalogue/ids';
import type * as breathTypesDef from './schemas/defs/creatures/breath-types';
import type * as damageTypesDef from './schemas/defs/combat/damage-types';
import type * as etatsDObjetDef from './schemas/defs/objets/etats-d-objet';
import { datasetDe, type EntreeDe } from './schemas/datasets';
import * as carrieresSousCatalogue from './schemas/catalogue/carrieresAleatoires';
import type * as especesCrbDef from './schemas/defs/personnages/especesCrb';
import type * as tableauDesCargaisons from './schemas/defs/commerce/cargaisons-aleatoires';
import type * as sitesDef from './schemas/defs/lieux/sites';
import { findSiegeEngineById } from './apparencesObjets';
import etatsDObjetJson from './etats-d-objet.json';
import breathTypesJson from './breath-types.json';
import damageTypesJson from './damage-types.json';
import especesCrbJson from './especesCrb.json';
import cargaisonsAleatoiresJson from './cargaisons-aleatoires.json';
import sitesJson from './sites.json';
import { indexParId, memoParVersion } from './versionDataset';
import {
  type CareerData,
  creatures,
  type EtatData,
  etats,
  findVehicleById,
  type GodData,
  gods,
  type GroupData,
  groups,
  type ManeuverDef,
  type PsychologyData,
  type QualityData,
  type SpecEntry,
  species,
  type SpeciesData,
  type SpellData,
  type TalentData,
  trappingsInstanciables,
  vehicles,
  type WeaponGroupData,
} from './collections';

/** Les documents du Tableau des cargaisons, un par voie et colonne saisonnière (MDG 81 l.96-110 ;
 *  MSRC 40 l.67-76) — app-owned éditable au Codex (`setDataset`), même référence. */
export const cargaisonsAleatoires = datasetDe<typeof tableauDesCargaisons>(cargaisonsAleatoiresJson);
/** Les tables de sites à fouiller (`sites.json`, Lustria 84 l.21-51), app-owned éditables au Codex (`setDataset`), même
 *  référence. */
export const tablesDeSites = datasetDe<typeof sitesDef>(sitesJson);

/** Résout un État par son `id` STABLE (`ConditionId`). */
export function findConditionById(id: string): EtatData | undefined {
  return entreeDe('etats', id, catalogueDuProcessus());
}

/** États PSYCHOLOGIQUES (LDB 21) — base app-owned éditable au Codex, prose ADRESSÉE au `Source/`
 *  (`descRef`, #1389 : première famille migrée). */
export const psychologies = datasetDe<typeof psychologyDef>(psychologyJson);
/** Résout un état psychologique par son `id` STABLE. Absent → undefined (folding inerte). */
export function findPsychologyById(id: string): PsychologyData | undefined {
  return entreeDe('psychologies', id, catalogueDuProcessus());
}
/** Libellé d'affichage d'un État par son id. SOURCE UNIQUE du nom d'État affiché. */
export function conditionLabel(id: string): PlayerText {
  return refLabel('etats', { id });
}
/** Libellé d'affichage de la table des Critiques de Structure (rangée de tirage `TableRollLine`), lu VIVANT à l'appel. */
export const structureCriticalsLabel = (): PlayerText => dataLabel(structureCriticalsJson.label);
/** Libellé d'affichage d'un état psychologique par son `id`. */
export function psychologyLabel(id: string): PlayerText {
  return refLabel('psychologies', { id });
}
/** ids d'États du catalogue, dans l'ordre du dataset — vue VIVANTE (`memoParVersion`), reconstruite
 *  après une édition au Codex. */
export const conditionIds = memoParVersion('etats', () => etats.map((e) => e.id));
/** Résout une Espèce par son `id` STABLE (slug du libellé) — réf runtime/données (Combatant.species,
 *  pregens, draft). Le libellé ne sert qu'à l'affichage. */
export function findSpeciesById(id: string | undefined): SpeciesData | undefined {
  return id === undefined ? undefined : entreeDe('species', id, catalogueDuProcessus());
}
/** La création du livre de base 5e de chaque espèce du CRB, keyée par l'id de son espèce (`especesCrb.json`). CRB 008-012 */
export const especesCrb = datasetDe<typeof especesCrbDef>(especesCrbJson);
/** Les profils standard (`profilsStandardDe`) de `species.json`. */
export const profilsStandard = (): string[] => porteursSousCatalogue.profilsStandardDe(species);
/** La fiche spawnable non créature que désigne `id` : coque de `vehicles.json` (facette `hull`, MDG 59-70) ou engin du
 *  catalogue des engins de siège (AA 75-83, ADE II 08), réduite à son libellé et sa source ; la clé `definition` d'un élément 3D
 *  `vehicule` la nomme (#2987). */
export function findFicheDeVehicule(id: string): { readonly label: string; readonly source: { readonly book: string } | undefined } | undefined {
  const coque = findVehicleById(id);
  const fiche = (coque?.hull ? coque : undefined) ?? findSiegeEngineById(id);
  return fiche && { label: fiche.label, source: fiche.source };
}
/** Ce qu'un effet NEUF sème avant tout choix d'auteur (`givePossession`, `startPursuit`, `setVessel`, `payerEnObjets`,
 *  Conditions `hasItem`, `tenant`, `presente` et `attitude`). */
export const creatureSemee = (): string => premierOffert(creatures, 'Créature semée par un effet neuf');
export const vehiculeSeme = (): string => premierOffert(vehicles, 'Véhicule semé par un effet neuf');
export const navireSeme = (): string => premierOffert(vehicles.filter((v) => v.ship), 'Navire semé par un effet neuf');
export const objetSeme = (): string => premierOffert(trappingsInstanciables(), 'Objet semé par un effet neuf');

/** Taille CONFÉRÉE par les talents d'espèce FIXES (une référence ARRÊTÉE, sans sélection, tirage ni choix résiduels — chip décoratif du créateur avant résolution complète, #572) :
 *  `sizeFromTalents` (engine/size.ts), sinon Moyenne. */
export function speciesSize(sp: SpeciesData): import('../engine/size').SizeCategory {
  return porteursSousCatalogue.speciesSize(sp, catalogueDuProcessus());
}
/** Tailles DISTINCTES (`speciesSize`) des espèces d'une race d'apparence, jointes par `species.refChar`
 *  (`races-keyspaces.test.ts`) : une seule est la Taille de la race ; aucune ou plusieurs, elle est indéterminée. */
export function taillesDeLaRace(race: string): import('../engine/size').SizeCategory[] {
  return [...new Set(species.filter((sp) => sp.refChar.id === race).map(speciesSize))];
}

/** LDB 05 l.208-214, l.314-316 ; MDG 39 l.9 */
export function careersForSpecies(sp: SpeciesData, ignoreRestrictions = false): CareerData[] {
  return carrieresSousCatalogue.careersForSpecies(sp, ignoreRestrictions, catalogueDuProcessus());
}
/** Résout une Carrière par son `id` STABLE. Le libellé ne sert qu'à l'affichage. */
export function findCareerById(id: string | undefined): CareerData | undefined {
  return id === undefined ? undefined : entreeDe('careers', id, catalogueDuProcessus());
}
export function entryKey(e: Record<string, unknown>): PlayerText {
  return entryKeySousCatalogue(e, catalogueDuProcessus());
}
export function careerLabelFor(c: { career?: string } & PorteurDeSexe): PlayerText {
  return careerLabelForSousCatalogue(c, catalogueDuProcessus());
}
export function levelsForCareer(careerId: string): readonly porteursSousCatalogue.NiveauDeCarriere[] {
  return porteursSousCatalogue.levelsForCareer(careerId, catalogueDuProcessus());
}
export function skillIdByLabel(label: string, cat: Catalogue): string {
  const skills = collectionDuCatalogue('skills', cat);
  const skill = skills.find((s) => s.label === label) ?? skills.find((s) => s.label.toLowerCase() === label.toLowerCase());
  return skill?.id ?? slugId(label);
}
/** REGISTRE de la porte `byId` : type d'entité de la grammaire → index de son dataset par `id`
 *  STABLE. Un type y entre AVEC le lot qui migre son concept (patron `TYPES`,
 *  `schemas/grammaire/ref.ts`) — ce qui n'y est pas déclaré ne se résout pas par la porte. */
const PAR_ID = {
  skill: (id: string) => entreeDe('skills', id, catalogueDuProcessus()),
} satisfies Partial<Record<TypeEntite, (id: string) => unknown>>;
/** Types d'entité que la porte résout — sous-ensemble DÉCLARÉ de `TypeEntite`. */
export type TypeResolu = keyof typeof PAR_ID;
type EntiteDe<T extends TypeResolu> = NonNullable<ReturnType<(typeof PAR_ID)[T]>>;
/**
 * PORTE UNIQUE de résolution d'une entité par son `id` STABLE (#1463 L2) : le type d'entité
 * paramètre le lookup ET le type rendu ; `undefined` si l'id est absent de son dataset.
 * L'`id` est un `string` NU — l'id fermé `Id<'skill'>` se frappe à la porte zod, côté DONNÉE
 * (`idDe`, `schemas/grammaire/ref.ts`) ; le moteur, lui, porte des ids nus (`SkillInstance.id`).
 */
export function byId<T extends TypeResolu>(type: T, id: string): EntiteDe<T> | undefined {
  return PAR_ID[type](id) as EntiteDe<T> | undefined;
}
/** Libellé d'affichage d'une `SkillRef` : « Langue (Magick) 63 », « Savoir (Au choix) 65 »,
 *  « Métier (Armurier ou Forgeron) 50 ». */
export function skillRefLabel(ref: SkillRef): PlayerText {
  return skillRefLabelSousCatalogue(ref, catalogueDuProcessus());
}
export function talentIdByLabel(label: string, cat: Catalogue): string {
  const collection = collectionDuCatalogue('talents', cat);
  const homonymes = collection.filter((t) => t.label === label);
  return (homonymes.find((t) => entreeDeLEdition(t, collection, coeurDeLaPartie(cat), cat)) ?? homonymes[0])?.id ?? slugId(label);
}
/** Le Talent `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findSpellById`. */
export function findTalentById(id: string): TalentData | undefined {
  return entreeDe('talents', id, catalogueDuProcessus());
}
/** Libellé d'affichage d'une `TalentRef` : « Magie des Arcanes (Ghur) », « Maîtrise du combat 2 »
 *  (base+spec via `refLabel`, + niveau si ≥2). */
export function talentRefLabel(ref: TalentRef): PlayerText {
  return talentRefLabelSousCatalogue(ref, catalogueDuProcessus());
}
/** Les états d'un vivre ou d'un objet (`etats-d-objet.json`). LDB 47 l.97 ; RM 48 l.179 */
export const etatsDObjet = datasetDe<typeof etatsDObjetDef>(etatsDObjetJson);
/** Résout un Groupe d'objet par son `id` STABLE (`subType` d'un Weapon/ItemInstance, `subType.id` d'un trapping). */
export function findWeaponGroupById(id: string | null | undefined): WeaponGroupData | undefined {
  return entreeDe('weaponGroups', id, catalogueDuProcessus());
}
const groupeParId = indexParId('groups', groups);
/** Résout un Groupe d'APPARTENANCE par son `id` STABLE (cible de Trait psy, filtre onlyGroups/exceptGroups). */
export function findGroupById(id: string | null | undefined): GroupData | undefined {
  return groupeParId(id);
}
/** Libellé d'affichage d'un Groupe d'appartenance par son id. SOURCE UNIQUE du nom de Groupe. */
export function groupLabel(id: string | null | undefined): PlayerText {
  return groupLabelSousCatalogue(id, catalogueDuProcessus());
}
/** Libellés d'une liste de Groupes, joints comme le Test les décrit (`FlowTest.vsGroups`). */
export function groupesLabel(ids: readonly string[]): PlayerText {
  return groupesLabelSousCatalogue(ids, catalogueDuProcessus());
}
/** Type de Souffle — argument du Trait Souffle et règle du Type, composée par `souffleDuType`
 *  (`engine/creatureAttacks.ts`). Registre SSOT (`breath-types.json`). LDB 85 l.322-329 ; EDOC 100 l.12 */
export type BreathTypeData = EntreeDe<typeof breathTypesDef>;
export const breathTypes = datasetDe<typeof breathTypesDef>(breathTypesJson);
/** Le Type de Souffle `id` (id STABLE) du catalogue du processus, sous sa forme effective (`composer`). */
export function findBreathTypeById(id: string | null | undefined): BreathTypeData | undefined {
  return entreeDe('breathTypes', id, catalogueDuProcessus());
}
/** Type de Dégâts ignoré par le Trait Immunité (LDB 85 : « poison, magiques ou électriques ») — argument du
 *  Trait Immunité (multi-valeurs) ET valeur de la Condition `has … what:'immunity'` (Venin (Poison)…). Registre SSOT
 *  (`damage-types.json`, éditable). */
export type DamageTypeData = EntreeDe<typeof damageTypesDef>;
export const damageTypes = datasetDe<typeof damageTypesDef>(damageTypesJson);
const typeDegatsParId = indexParId('damageTypes', damageTypes);
/** Résout un Type de Dégâts par son `id` STABLE. */
export function findDamageTypeById(id: string | null | undefined): DamageTypeData | undefined {
  return typeDegatsParId(id);
}
/** Résout une créature par son `id` STABLE, sous sa forme EFFECTIVE (`composer`), comme `findSpellById` — référence
 *  runtime/données (scènes, encounters). */
export function findCreatureById(id: string | undefined): CreatureData | undefined {
  return entreeDe('creatures', id, catalogueDuProcessus());
}
export function trappingDesObjetsPuisDuCatalogue(objets: ReadonlyMap<string, TrappingData>, id: string): TrappingData | undefined {
  return objetsSousCatalogue.trappingDesObjetsPuisDuCatalogue(objets, id, catalogueDuProcessus);
}

export const armesChoisissables = () => objetsSousCatalogue.armesChoisissables(catalogueDuProcessus());
/** La Qualité `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findSpellById`. */
export function findQualityById(id: string): QualityData | undefined {
  return entreeDe('qualities', id, catalogueDuProcessus());
}
const qualiteParLabelMinuscule = memoParIdentite((cat: Catalogue) =>
  new Map(collectionDuCatalogue('qualities', cat).map((q) => [q.label.toLowerCase(), q])));
const qualiteParSlugDeLabel = memoParIdentite((cat: Catalogue) =>
  new Map(collectionDuCatalogue('qualities', cat).map((q) => [slugId(q.label), q])));

export const qualityIdByLabel = (label: string, cat: Catalogue): string | undefined => {
  const q = qualiteParLabelMinuscule(cat).get(label.toLowerCase()) ?? qualiteParSlugDeLabel(cat).get(slugId(label));
  if (!q) return undefined;
  const canonique = slugId(q.label);
  return entreeDe('qualities', canonique, cat) ? canonique : q.id;
};

/** Le Sort `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`) : POINT UNIQUE de lecture
 *  d'un sort par id pour le moteur, le store et l'UI. Une variante active (`variantWhenSchema`) y republie ses champs de
 *  `VARIANT_RESOLVED_FIELDS` (`src/data/schemas/defs/magie/spells.ts`) ; sans elle, l'entrée de base est rendue telle quelle. */
export function findSpellById(id: string): SpellData | undefined {
  return entreeDe('spells', id, catalogueDuProcessus());
}
/** La Manœuvre `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findSpellById`. */
export function findManeuverById(id: string): ManeuverDef | undefined {
  return entreeDe('maneuvers', id, catalogueDuProcessus());
}
export function porteurDeLaManoeuvre(id: string): PorteurDeManoeuvre | undefined {
  return porteurDeLaManoeuvreSousCatalogue(id, catalogueDuProcessus());
}
/** Le Culte/Dieu `id` (id STABLE, « sigmar ») du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findSpellById`. */
export function findGodById(id: string): GodData | undefined {
  return entreeDe('gods', id, catalogueDuProcessus());
}
/** Ids des cultes À BÉNÉDICTIONS, triés — DÉRIVÉ de la donnée (choix de culte du joker
 *  « Béni (Au choix) » à la création/avancement). Les fiches de SAVEUR (dieux nains/elfes/halflings,
 *  provinciaux, Puissances de la Ruine) n'accordent ni Bénédictions ni Miracles (LDB 37 l.17,
 *  LDB 36 l.9, LDB 38 l.9) → exclues de tout choix de Prière. */
export const cultIds = memoParVersion('gods', (): string[] => gods.filter((g) => g.blessings.length > 0).map((g) => g.id).sort());
/** Les six Bénédictions d'un culte, IDS de sort (le runtime/grimoire compare par id ; l'UI résout en
 *  libellé). Culte inconnu → []. */
export function blessingsOf(cult: string): string[] {
  return findGodById(cult)?.blessings ?? [];
}
/** Les Miracles d'un culte, IDS de sort. Culte inconnu → []. */
export function miraclesOf(cult: string): string[] {
  return findGodById(cult)?.miracles ?? [];
}
/** Les Sorts du Chaos accordés par un Dieu Sombre, IDS de sort (le grimoire compare par id). Dieu inconnu → []. */
export function chaosSpellsOf(god: string): string[] {
  return findGodById(god)?.chaosSpells ?? [];
}
/** ENTRÉE d'une catégorie Codex par `id`, lue sur la collection vivante de son dataset — au bout de son
 *  chemin dans la racine vivante de son fichier (`DATASET_DE_LA_CATEGORIE`, `RACINES_VIVANTES`) — par
 *  l'index vivant du dataset (`indexParId`) ; `undefined` hors de ces catégories (clés du prototype
 *  comprises) ou pour un id absent. Porte générique de `findById`. */
export function entreeDeCategorie(category: string, id: string): { id: string; label: string } | undefined {
  if (!Object.prototype.hasOwnProperty.call(DATASET_DE_LA_CATEGORIE, category)) return undefined;
  const d = DATASET_DE_LA_CATEGORIE[category];
  const entrees = suivreLeChemin(RACINES_VIVANTES[d.fichier], d.chemin) as readonly { id: string; label: string }[] | undefined;
  return entrees && indexParId(d.cle, entrees)(id);
}
/** Résout une entrée de dataset par (catégorie, `id`) — rendu/lookup des refs structurées. Une catégorie
 *  sans `case` se lit par la porte générique `entreeDeCategorie`. */
export function findById(category: string, id: string): { label: string } | undefined {
  switch (category) {
    case 'breathTypes': return findBreathTypeById(id);
    case 'damageTypes': return findDamageTypeById(id);
    case 'spells': return findSpellById(id);
    default: return entreeDeCategorie(category, id);
  }
}
/** La collection VIVANTE d'un dataset, au bout de son chemin dans la racine de son fichier. */
const collectionDeRacine = (d: DatasetDeCategorie): readonly { id: string; label: string }[] =>
  suivreLeChemin(RACINES_VIVANTES[d.fichier], d.chemin) as readonly { id: string; label: string }[];
/** L'entrée `id` de la collection de RACINE de `fichier`, lue sur sa racine vivante par l'index du dataset
 *  qui la porte (`DATASET_DE_L_ESPACE`). */
function entreeDeRacine(fichier: string, id: string): Readonly<Record<string, unknown>> | undefined {
  if (!Object.prototype.hasOwnProperty.call(DATASET_DE_L_ESPACE, fichier)) throw new Error(`entreeDeRacine : « ${fichier} » ne porte aucun dataset de racine.`);
  const d = DATASET_DE_L_ESPACE[fichier];
  return indexParId(d.cle, collectionDeRacine(d))(id) as Readonly<Record<string, unknown>> | undefined;
}
/** Les choix d'une feuille d'id sous le catalogue du processus. */
export function choixDeLaFeuilleDId(feuille: Pick<FeuilleDId, 'type' | 'sousListe'>): { id: string; label: string }[] {
  return choixDeLaFeuilleDIdSousCatalogue(feuille, catalogueDuProcessus());
}
/** Les spécialisations d'une feuille sous le catalogue du processus. */
export function choixDeLaSpec(feuille: FeuilleDeSpec): { id: string; label: string }[] {
  return choixDeLaSpecSousCatalogue(feuille, catalogueDuProcessus());
}
/** UNE source de spéc, lue sur sa déclaration (`SOURCES_DE_SPECS`) : `pool()` = ids CHOISISSABLES par un
 *  joueur ; `label()` = affichage ; `entree()` = l'entrée de l'univers qu'un id nomme, lue sur la racine
 *  vivante de son document (`entreeDeRacine`) ; aucune hors d'une source `resoutEnEntree` (vocabulaire, niche). `admetEntree()` juge
 *  une entrée résolue par le filtre déclaré de l'univers, campagne comprise. Une source de lieux n'a ni pool, ni entrée :
 *  son sujet se pose en jeu. Le pool borne le CHOIX joueur ;
 *  l'univers (⊇ pool) est le catalogue de l'entrée qui la déclare (`catalogueSpecs`, `grammaire/ref.ts`), le
 *  Triton compris (MDG 91 l.24). */
export const SPEC_SOURCES = tableTotale(
  Object.keys(SOURCES_DE_SPECS) as SpecsSource[],
  (src): { pool(): string[]; label(id: string): string; entree(id: string): Readonly<Record<string, unknown>> | undefined; admetEntree(entree: { readonly id: string }): boolean } => {
    if (!sourceAuCatalogue(src)) return { pool: () => [], label: (id) => libelleDeSpecSource(src, id, catalogueDuProcessus()), entree: () => undefined, admetEntree: () => false };
    const decl: SourceDeCatalogue = SOURCES_DE_SPECS[src];
    const { fichier, filtre } = lireCleDEspace(decl.univers);
    const entree = resoutEnEntree(src) ? (id: string) => entreeDeRacine(fichier, id) : () => undefined;
    return {
      pool: () => poolDeSpecs({ specsSource: src }, catalogueDuProcessus()),
      label: (id) => libelleDeSpecSource(src, id, catalogueDuProcessus()),
      entree,
      admetEntree: (entree) => filtre ? retenuParFiltre(filtre, entree as Readonly<Record<string, unknown>>) : (idsDeLEspaceSous(decl.univers, catalogueDuProcessus('bibliotheque'))?.has(entree.id) ?? false),
    };
  },
);
export function specIdByLabel(label: string, source: SpecsSource, cat: Catalogue): string | undefined {
  if (!sourceAuCatalogue(source)) return undefined;
  const cle = norm(label);
  return [...(idsDeLEspaceSous(SOURCES_DE_SPECS[source].univers, cat) ?? [])]
    .find((id) => norm(libelleDeSpecSource(source, id, cat)) === cle);
}

/** LDB 09 l.40 */
export function specDeRefByLabel(label: string, ds: 'skills' | 'talents', refId: string, cat: Catalogue): string {
  const def = entreeDe(ds, refId, cat);
  if (!def) return label;
  const auCatalogue = specCatalogOfSousCatalogue(def, cat).find((id) => specLabelSousCatalogue(ds, refId, id, cat) === label);
  if (auCatalogue) return auCatalogue;
  const candidat = slugId(label);
  return specAuCatalogue(ds === 'skills' ? 'skill' : 'talent', refId, candidat, cat) ? candidat : label;
}

/** POOL d'une def (Compétence/Talent) — ce qu'un choix joueur PROPOSE d'office (`LDB 09 l.40`) :
 *  `poolDeSpecs` (`schemas/catalogue/ids.ts`) sous `catalogueDuProcessus()` (#5070, fossile 3).
 *  Ne JAMAIS l'utiliser pour juger de la VALIDITÉ d'une spec (`refusDeSpec`, `grammaire/ref.ts`). */
export function specPoolOf(def: { specsSource?: SpecsSource; specs?: SpecEntry[] }): string[] {
  return poolDeSpecs(def, catalogueDuProcessus());
}
/** CATALOGUE ÉNUMÉRABLE d'une def : toutes les entrées `specs[]` (y compris `pool: false`), sinon le
 *  pool du registre partagé. C'est la liste qu'un écran de RÉFÉRENCE imprime (Codex/éditeur) et la
 *  base des round-trips libellé→id. Le catalogue d'une `specsSource` va AU-DELÀ de cet énumérable
 *  (univers entier, `specAuCatalogue`, `grammaire/ref.ts`) : ce qui est énumérable ⊆ ce qui est désigné. */
export function specCatalogOf(def: { specsSource?: SpecsSource; specs?: SpecEntry[] }): string[] {
  return specCatalogOfSousCatalogue(def, catalogueDuProcessus());
}
/** Libellé d'affichage d'une spéc (`RefDesignee.spec`) : si la def désigne une `specsSource`, résout via le
 *  catalogue `SPEC_SOURCES` (registre partagé d'ids : Groupe d'arme → libellé, Vent, Lore, dieu, chanson) ;
 *  sinon cherche l'id dans `def.specs` (`SpecEntry[]`, résolu en label FR) ; sinon verbatim (texte
 *  libre / id inconnu — jamais d'erreur d'affichage). SOURCE UNIQUE de résolution de spéc. */
export function specLabel(category: string, refId: string, specId: string): PlayerText {
  return specLabelSousCatalogue(category, refId, specId, catalogueDuProcessus());
}
/** Libellé d'affichage d'une `RefDesignee` : « Magie des Arcanes (Ghur) » — base + spec —,
 *  ou d'un emplacement `choix` par `choixLabel`. Aucun site ne s'en sert de clé : une identité de
 *  référence est `refKey(id, spec)`. */
export function refLabel<C extends string>(category: C & CategorieLue<C>, ref: RefASpecialisation, repli?: string): NomDeDonnee {
  return refLabelSousCatalogue<string>(category, ref, repli, catalogueDuProcessus());
}
