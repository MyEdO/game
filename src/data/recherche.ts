/** La recherche dans le catalogue : tirages, entrées de catégorie et libellés. */
import type { NomDeDonnee, PlayerText } from '../i18n/playerText';
import type { SpecsSource } from './schemas/grammaire/valeurs/sources';
import { type RefASpecialisation } from './schemas/grammaire/ref';
import * as porteursSousCatalogue from './schemas/catalogue/porteurs';
import { slugId } from './schemas/slug';
import psychologyJson from './psychology.json';
import type * as psychologyDef from './schemas/defs/sante/psychology';
import { type Catalogue, coeurDeLaPartie, collectionDuCatalogue, entreeDe, entreeDeLEdition } from './schemas/catalogue/catalogue';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { sourceAuCatalogue, SOURCES_DE_SPECS } from './schemas/grammaire/sourcesDeSpecs';
import { norm } from '../lib/normalize';
import {
  careerLabelFor as careerLabelForSousCatalogue,
  libelleDeSpecSource,
  refLabel as refLabelSousCatalogue,
  specLabel as specLabelSousCatalogue,
  type CategorieLue,
  type PorteurDeSexe,
} from './schemas/catalogue/libelles';
import { idsDeLEspaceSous, poolDeSpecs, specAuCatalogue, specCatalogOf as specCatalogOfSousCatalogue } from './schemas/catalogue/ids';
import type * as breathTypesDef from './schemas/defs/creatures/breath-types';
import type * as damageTypesDef from './schemas/defs/combat/damage-types';
import type * as etatsDObjetDef from './schemas/defs/objets/etats-d-objet';
import { datasetDe } from './schemas/datasets';
import type * as especesCrbDef from './schemas/defs/personnages/especesCrb';
import type * as tableauDesCargaisons from './schemas/defs/commerce/cargaisons-aleatoires';
import type * as sitesDef from './schemas/defs/lieux/sites';
import etatsDObjetJson from './etats-d-objet.json';
import breathTypesJson from './breath-types.json';
import damageTypesJson from './damage-types.json';
import especesCrbJson from './especesCrb.json';
import cargaisonsAleatoiresJson from './cargaisons-aleatoires.json';
import sitesJson from './sites.json';
import { type QualityData, type SpecEntry, species, type SpeciesData, type SpellData, type TalentData } from './collections';

/** Les documents du Tableau des cargaisons, un par voie et colonne saisonnière (MDG 81 l.96-110 ;
 *  MSRC 40 l.67-76) — app-owned éditable au Codex (`setDataset`), même référence. */
export const cargaisonsAleatoires = datasetDe<typeof tableauDesCargaisons>(cargaisonsAleatoiresJson);
/** Les tables de sites à fouiller (`sites.json`, Lustria 84 l.21-51), app-owned éditables au Codex (`setDataset`), même
 *  référence. */
export const tablesDeSites = datasetDe<typeof sitesDef>(sitesJson);

/** États PSYCHOLOGIQUES (LDB 21) — base app-owned éditable au Codex, prose ADRESSÉE au `Source/`
 *  (`descRef`, #1389 : première famille migrée). */
export const psychologies = datasetDe<typeof psychologyDef>(psychologyJson);
/** Libellé d'affichage d'un État par son id. SOURCE UNIQUE du nom d'État affiché. */
export function conditionLabel(id: string): PlayerText {
  return refLabel('etats', { id });
}
/** La création du livre de base 5e de chaque espèce du CRB, keyée par l'id de son espèce (`especesCrb.json`). CRB 008-012 */
export const especesCrb = datasetDe<typeof especesCrbDef>(especesCrbJson);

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

export function careerLabelFor(c: { career?: string } & PorteurDeSexe): PlayerText {
  return careerLabelForSousCatalogue(c, catalogueDuProcessus());
}
export function skillIdByLabel(label: string, cat: Catalogue): string {
  const skills = collectionDuCatalogue('skills', cat);
  const skill = skills.find((s) => s.label === label) ?? skills.find((s) => s.label.toLowerCase() === label.toLowerCase());
  return skill?.id ?? slugId(label);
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
/** Les états d'un vivre ou d'un objet (`etats-d-objet.json`). LDB 47 l.97 ; RM 48 l.179 */
export const etatsDObjet = datasetDe<typeof etatsDObjetDef>(etatsDObjetJson);
export const breathTypes = datasetDe<typeof breathTypesDef>(breathTypesJson);
export const damageTypes = datasetDe<typeof damageTypesDef>(damageTypesJson);

/** La Qualité `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findSpellById`. */
export function findQualityById(id: string): QualityData | undefined {
  return entreeDe('qualities', id, catalogueDuProcessus());
}
/** Le Sort `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`) : POINT UNIQUE de lecture
 *  d'un sort par id pour le moteur, le store et l'UI. Une variante active (`variantWhenSchema`) y republie les champs que
 *  son document admet (`options.variantes`) ; sans elle, l'entrée de base est rendue telle quelle. */
export function findSpellById(id: string): SpellData | undefined {
  return entreeDe('spells', id, catalogueDuProcessus());
}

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
/** Libellé d'affichage d'une `RefDesignee` : « Magie des Arcanes (Ghur) » — base + spec —,
 *  ou d'un emplacement `choix` par `choixLabel`. Aucun site ne s'en sert de clé : une identité de
 *  référence est `refKey(id, spec)`. */
export function refLabel<C extends string>(category: C & CategorieLue<C>, ref: RefASpecialisation, repli?: string): NomDeDonnee {
  return refLabelSousCatalogue<string>(category, ref, repli, catalogueDuProcessus());
}
