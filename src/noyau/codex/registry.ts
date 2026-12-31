/**
 * Registre du Codex — SOURCE UNIQUE des catégories consultables en jeu.
 *
 * Chaque catégorie projette la matière auteur ou le catalogue effectif, selon sa spécification, en `CodexItem` RICHE :
 * faits-clés + **sections structurées** dont les entités citées (compétences, talents, sorts,
 * traits, qualités…) sont des **liens `CodexRef`** vers leur propre fiche (cross-références).
 * **Ajouter une catégorie = sa clé déclarée au def (`exposition.codex.keys`, ou sa clé de
 * `edit.niche.categories` pour une table nichée, que `document()` pose en `codex.keys`), puis son
 * entrée dans sa famille (`categories/`)**, que `satisfies Record<CleCodex, …>` exige ; enrichir = ajouter des
 * sections (data), pas un composant.
 */
import { type MsgKey, t as tr } from '../../i18n';
import { type CodexCategorySpec, type CodexGroup, type CodexItem, aLaLecture } from './fiche';
import type { CleCodex } from '../../data/schemas/_cles-de-dataset.generated';
import { type BibliothequeDuCodex, type ContexteDuCodex, type PaireDuCodex, memoDuCodex, paireDuCodex } from './relations';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { CATEGORIES_MAGIE } from './categories/magie';
import { CATEGORIES_TABLES } from './categories/tables';
import { CATEGORIES_VOYAGE } from './categories/voyage';
import { CATEGORIES_PERSONNAGE } from './categories/personnage';
import { CATEGORIES_EQUIPEMENT } from './categories/equipement';
import { CATEGORIES_EFFETS } from './categories/effets';
import { CATEGORIES_MONDE } from './categories/monde';

/** Familles du Codex (onglets du haut) : id STABLE → clé de catalogue de son libellé, dans l'ordre
 *  d'affichage. Toute logique est keyée par l'id ; le libellé passe par `codexGroupLabel`. */
export const LIBELLE_DE_FAMILLE = {
  personnage: 'codex.famille.personnage',
  competences: 'codex.famille.competences',
  equipement: 'codex.famille.equipement',
  effets: 'codex.famille.effets',
  magie: 'codex.famille.magie',
  monde: 'codex.famille.monde',
  tables: 'codex.famille.tables',
} as const satisfies Record<string, MsgKey>;

/** Ordre d'affichage des familles (onglets du haut). */
export const CODEX_GROUPS = Object.keys(LIBELLE_DE_FAMILLE) as CodexGroup[];

/** Libellé d'affichage d'une famille, résolu au catalogue à la lecture. */
export const codexGroupLabel = (group: CodexGroup): string => tr(LIBELLE_DE_FAMILLE[group]);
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
  /** Réf de source de la TABLE entière (« LDB 18 », « MDG 59-70 ») — affichée discrètement, JAMAIS
   *  dans le libellé joueur (une réf de livre nue n'est pas un nom de catégorie). */
  sourceRef?: string;
  /** L'ordre de ses entrées (`CodexCategorySpec.ordre`). */
  ordre?: 'livre';
  /** Projection paresseuse, construite à la première lecture du couple bibliothèque et catalogue. */
  items: CodexItem[];
  /** Facettes de filtre — DÉRIVÉES des items dans la même re-projection (livre partout, groupe là où porté). */
  facets?: CodexFacet[];
}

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
    const items = specsDuCodex[key].build(bibliotheque, cat, libelleDeCategorie).map(aLaLecture);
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

const CODEX_SPECS = {
  ...CATEGORIES_MAGIE,
  ...CATEGORIES_TABLES,
  ...CATEGORIES_VOYAGE,
  ...CATEGORIES_PERSONNAGE,
  ...CATEGORIES_EQUIPEMENT,
  ...CATEGORIES_EFFETS,
  ...CATEGORIES_MONDE,
} satisfies Record<CleCodex, CodexCategorySpec>;

const specsDuCodex: Readonly<Record<CleCodex, CodexCategorySpec>> = CODEX_SPECS;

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

const libelleDeCategorie = (cle: string): string => (categorieConnue(cle) ? tr(specsDuCodex[cle].label) : cle);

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

