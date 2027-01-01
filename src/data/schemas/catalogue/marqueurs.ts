/**
 * MARQUEURS d'une entrée sous un catalogue (#5070, `docs/plans/2026-11-25-composition-d-un-jeu.md` § 5.1, point 2) : le
 * champ qu'un def déclare marqueur (paramètre `espace.marqueurs`) se lit sur l'entrée de `cat` (`porteLeChampMarqueur`).
 */
import { entreeDe, type Catalogue, type CleDeListe } from './catalogue';
import { DATASET_DE_L_ESPACE } from '../_cles-de-dataset.generated';
import type { IdsParEspace } from '../_ids.generated';
import { porteLeChampMarqueur } from '../grammaire/cle-d-espace';
import { competenceDeLaSource, sourceDeLieux } from '../grammaire/sourcesDeSpecs';
import { espaceDe, type TYPES, type TypeEntite } from '../grammaire/ref';
import type { RefASpecialisation } from '../grammaire/ref';
import { garanti } from '../../../lib/garanti';
import type { GroupeDeSpecs } from '../grammaire/valeurs/specs';

/** Un marqueur que le def de `T` déclare : une clé `<espace>?<marqueur>` de l'index généré (`IdsParEspace`). */
export type MarqueurDe<T extends TypeEntite> = keyof IdsParEspace extends infer K
  ? K extends `${(typeof TYPES)[T]['espace']}?${infer M}` ? (M extends `${string}=${string}` | `!${string}` | `${string}&${string}` ? never : M) : never
  : never;

/** L'entrée `id` de `type` dans `cat` ; `undefined` quand l'espace de `type` n'a aucun dataset (`DATASET_DE_L_ESPACE`)
 *  ou que `cat` ne la porte pas. */
function entreeDuType(type: TypeEntite, id: string, cat: Catalogue): Readonly<Record<string, unknown>> | undefined {
  const espace = espaceDe(type);
  if (!Object.prototype.hasOwnProperty.call(DATASET_DE_L_ESPACE, espace)) return undefined;
  return entreeDe(DATASET_DE_L_ESPACE[espace].cle as CleDeListe, id, cat) as Readonly<Record<string, unknown>> | undefined;
}

/** L'entrée `id` de `type` dans `cat` porte-t-elle le champ marqueur `champ` ? */
const porteLeChamp = (type: TypeEntite, champ: string, id: string, cat: Catalogue): boolean => {
  const entree = entreeDuType(type, id, cat);
  return entree !== undefined && porteLeChampMarqueur(entree, champ);
};

/**
 * Appartenance à la SOUS-LISTE MARQUÉE `marqueur` de l'espace de `type` sous `cat`. SŒUR d'`idDe` et non `idDe`
 * lui-même : une entrée sans marqueur est une référence valide, l'appartenance CONDITIONNE une autre règle
 * (`defs-scenes/scene.ts`, cap d'un décor).
 */
export function porteLeMarqueur<T extends TypeEntite>(type: T, marqueur: MarqueurDe<T>, id: string, cat: Catalogue): boolean {
  return porteLeChamp(type, marqueur, id, cat);
}

/** L'entrée `id` de `type` sous `cat` admet-elle une spécialisation en TEXTE LIBRE hors de son catalogue : porte-t-elle
 *  le marqueur `specsOpen` ? `LDB 09 l.40` */
export const entreeOuverte = (type: TypeEntite, id: string, cat: Catalogue): boolean => porteLeChamp(type, 'specsOpen', id, cat);

/** L'entrée `id` de `type` sous `cat`, spécialisable, se tient-elle aussi sans Spécialisation ? LDB 09 l.250 */
export const admiseSansSpecialisation = (type: TypeEntite, id: string, cat: Catalogue): boolean => porteLeChamp(type, 'sansSpecialisation', id, cat);

/** L'entrée `id` de `type` sous `cat` tire-t-elle sa spécialisation d'une source de lieux de la carte du monde, que le jeu
 *  pose à la naissance de l'objet (`SourceDeLieux`, `grammaire/sourcesDeSpecs.ts`) ? EDOC 053 l.35 ; MDG 80 l.27 */
export const specPoseeEnJeu = (type: TypeEntite, id: string, cat: Catalogue): boolean => sourceDeLieux(entreeDuType(type, id, cat)?.specsSource);

/** Les groupes de spécialisations que l'entrée `id` de `type` sous `cat` laisse à choisir : les siens, ou ceux de la
 *  Compétence dont sa `specsSource` tire la liste. LDB 08 l.140 ; LDB 09 l.502 ; LDB 10 l.739 */
export function groupesDeSpecsDe(type: TypeEntite, id: string, cat: Catalogue): readonly GroupeDeSpecs[] {
  const source = type === 'talent' ? entreeDe('talents', id, cat)?.specsSource : undefined;
  const competence = type === 'skill' ? id : source && competenceDeLaSource(source);
  return (competence === undefined ? undefined : entreeDe('skills', competence, cat)?.groupesDeSpecs) ?? [];
}

/** Le groupe `groupe` des spécialisations de l'entrée `id` (`groupesDeSpecsDe`). LDB 08 l.140 ; LDB 09 l.502 */
export const groupeDeSpecs = (dataset: 'skills' | 'talents', id: string, groupe: string, cat: Catalogue): GroupeDeSpecs =>
  garanti(groupesDeSpecsDe(dataset === 'skills' ? 'skill' : 'talent', id, cat).find((g) => g.id === groupe), groupe, `groupe de spécialisations de ${id}`);

/** Le groupe où choisit l'emplacement `ref`, s'il en nomme un. LDB 08 l.140 */
export const groupeDuChoix = ({ choix }: Pick<RefASpecialisation, 'choix'>): string | undefined => (typeof choix === 'object' && 'groupe' in choix ? choix.groupe : undefined);

/**
 * Ce que la valeur d'un champ que la def d'une entrée DÉCLARE par un marqueur a pour FORME : un Indice s'écrit en
 * `value`, une Portée en `range` (`LDB 85 l.94`, `l.209`).
 */
const FORMES_DE_MARQUEUR = [
  { marqueur: 'indice', forme: /^\+?\d+\+?$/, nature: 'un Indice', champ: 'value' },
  { marqueur: 'range', forme: /^\d+(?:[.,]\d+)?\s*(?:m|mètres?)$/i, nature: 'une Portée', champ: 'range' },
] as const;

/** Une forme de marqueur. */
export type FormeDeMarqueur = (typeof FORMES_DE_MARQUEUR)[number];

/** La forme de marqueur que `valeur` porte quand l'entrée `id` de `type` sous `cat` DÉCLARE ce marqueur, `undefined`
 *  sinon. */
export function marqueurDeLaForme(type: TypeEntite, id: string, valeur: string, cat: Catalogue): FormeDeMarqueur | undefined {
  return FORMES_DE_MARQUEUR.find((f) => f.forme.test(valeur.trim()) && porteLeChamp(type, f.marqueur, id, cat));
}
