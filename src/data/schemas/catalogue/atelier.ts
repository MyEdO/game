/**
 * Atelier du Codex, LECTURES PURES (#3059, #4020, #5081) : routes d'édition d'une catégorie, entrées et en-tête d'une
 * catégorie lus sur une bibliothèque, validation d'une entrée éditée et ce qui la désigne, chacune sous le catalogue
 * qu'elle reçoit. Les transactions sont dans `src/data/atelierDuCodex.ts`.
 */
import { z } from 'zod';
import { CATEGORY_DATASET_DERIVE, DATASET_FICHIER_DERIVE, DATASET_SUITE_DERIVE, OBJECT_CATEGORY_DERIVE } from '../exposition-derivee';
import { cheminLisible, fauteLisible, lieuDe, noeudsDesEntrees, schemaForFile, validateDocument } from '../validate';
import { DATASET_DE_LA_CATEGORIE, DATASET_DE_L_ESPACE, type CleDeDataset } from '../_cles-de-dataset.generated';
import { cleNichee, pasDeLaSuite, suiteAvecPas, suivreLeChemin, type PasResolu } from '../grammaire/cle-d-espace';
import { elementDeLaListe } from '../grammaire/collection-cle';
import { estFeuilleDId, reperesDuParse, TYPES, type CibleDeReference } from '../grammaire/ref';
import { coDescendre, declarationDEnfants, noeudsAuChemin } from '../grammaire/descente';
import { projetSchema } from '../defs-scenes/projet';
import { versDisque } from '../grammaire/prose';
import { ecartsDeLaRegle } from '../defs/regles/reglesOptionnelles';
import { jugerSousCatalogue } from './references';
import { bibliothequeDe, collectionDuCatalogue, documentsDe, type Catalogue } from './catalogue';
import { composerSansJuger, type CompositionDuProjet } from './composition';
import { entryKey } from './libelles';
import { auChemin, estObjet } from '../../../lib/objet.mjs';
import { memoParIdentite } from '../../../lib/memoParIdentite';

type Entry = Record<string, unknown>;

/** Une bibliothèque : fichier → racine du document (`bibliothequeDe`). */
type Bibliotheque = Readonly<Record<string, unknown>>;

/** Catégorie Codex → dataset-LISTE éditable, et catégorie Codex → dataset-OBJET : dérivés des déclarations
 *  `exposition` des defs de schéma (`exposition-derivee.ts`, #1472). */
const CATEGORY_DATASET = CATEGORY_DATASET_DERIVE as Readonly<Record<string, CleDeDataset>>;
const OBJECT_CATEGORY = OBJECT_CATEGORY_DERIVE as Readonly<Record<string, { ds: CleDeDataset }>>;
export const editableObjectDataset = (categoryKey: string): { ds: CleDeDataset } | undefined => OBJECT_CATEGORY[categoryKey];
export const editableDataset = (categoryKey: string): CleDeDataset | undefined => CATEGORY_DATASET[categoryKey];
/** Une catégorie est éditable au Codex ssi elle a un dataset tableau OU un dataset-objet. */
export const isEditableCategory = (categoryKey: string): boolean => !!CATEGORY_DATASET[categoryKey] || !!OBJECT_CATEGORY[categoryKey];

/** Le document du dataset-liste de la catégorie `categorie` et le chemin de sa collection dans sa racine de `bib`, la
 *  suite de son dataset (`DATASET_SUITE_DERIVE`) résolue pas à pas : un pas `[clé]` par la marque de sa liste
 *  (`elementDeLaListe`). */
export function cheminDeLaCategorie(categorie: string, bib: Bibliotheque): { fichier: string; chemin: readonly PasResolu[] } {
  const ds = editableDataset(categorie)!;
  const fichier = DATASET_FICHIER_DERIVE[ds];
  const chemin: PasResolu[] = [];
  let prefixe = '';
  for (const pas of pasDeLaSuite(DATASET_SUITE_DERIVE[ds] ?? '')) {
    if ('champ' in pas) chemin.push(pas);
    else if ('cle' in pas) chemin.push({ cle: pas.cle, par: elementDeLaListe(schemaForFile(fichier), bib[fichier], prefixe, pas.cle)!.par });
    prefixe = suiteAvecPas(prefixe, pas);
  }
  return { fichier, chemin };
}

/** Les entrées BRUTES du dataset-liste de la catégorie `categorie` dans `bib`, au bout de son chemin
 *  (`cheminDeLaCategorie`) ; aucune si sa collection n'y est pas. */
export function entreesDeLaCategorie(categorie: string, bib: Bibliotheque): Entry[] {
  const { fichier, chemin } = cheminDeLaCategorie(categorie, bib);
  const collection = suivreLeChemin(bib[fichier], chemin);
  return Array.isArray(collection) ? collection.filter(estObjet) : [];
}

/** La racine du dataset-objet de la catégorie `categorie` dans `bib`. */
export const objetDeLaCategorie = (categorie: string, bib: Bibliotheque): unknown => bib[DATASET_FICHIER_DERIVE[OBJECT_CATEGORY[categorie].ds]];

/** Pourquoi l'atelier, qui n'écrit sous `cat` que le livre d'un projet (`Composition.livre`), n'y écrit pas l'entrée de rang
 *  `index` de la catégorie `categorie` (`-1` : une entrée neuve) : une catégorie qui n'est pas une liste à la racine de son
 *  document, ou une entrée de la base ; `null` s'il l'écrit, ou sans livre. MyEdO/game#5218 */
export function refusHorsDuLivre(categorie: string, index: number, cat: Catalogue): string | null {
  if (!cat.composition.livre) return null;
  const ds = editableDataset(categorie);
  if (!ds || DATASET_SUITE_DERIVE[ds]) return 'Le livre d’un projet n’ajoute rien à cette catégorie.';
  return index >= 0 && index < entreesDeLaCategorie(categorie, bibliothequeDe(cat)).length
    ? 'Cette entrée est de la base, pas du livre du projet : elle s’édite au Compendium de la base.' : null;
}

/** Le nœud ancêtre `ancetre` (un préfixe de la suite de sa collection) de la catégorie `categorie` dans `bib`. */
function noeudDeLAncetre(categorie: string, ancetre: string, bib: Bibliotheque): unknown {
  const { fichier, chemin } = cheminDeLaCategorie(categorie, bib);
  return suivreLeChemin(bib[fichier], chemin.slice(0, pasDeLaSuite(ancetre).length));
}

/** L'ANCÊTRE le plus proche de la collection de la catégorie `categorie` qui porte un dé de tirage `die` dans `bib`,
 *  par sa suite ; `undefined` quand aucun n'en porte. */
export function ancetreDeSonDe(categorie: string, bib: Bibliotheque): string | undefined {
  const ds = editableDataset(categorie);
  const suite = ds && DATASET_SUITE_DERIVE[ds];
  if (!suite) return undefined;
  const prefixes = pasDeLaSuite(suite).slice(0, -1).reduce((acc, pas) => [...acc, suiteAvecPas(acc[acc.length - 1], pas)], ['']);
  return prefixes.reverse().find((a) => { const n = noeudDeLAncetre(categorie, a, bib); return estObjet(n) && estObjet(n.die); });
}

/** La valeur du champ `champ` de l'ancêtre `ancetre` de la collection de la catégorie `categorie` dans `bib`. */
export function champDeLAncetre(categorie: string, ancetre: string, champ: string, bib: Bibliotheque): unknown {
  const noeud = noeudDeLAncetre(categorie, ancetre, bib);
  return estObjet(noeud) ? noeud[champ] : undefined;
}

/** Une écriture d'EN-TÊTE : le champ `champ` du nœud ANCÊTRE de la collection d'une catégorie de niche, nommé par son
 *  préfixe de suite `ancetre` (`''`, la racine) ; `valeur` `undefined` retire le champ. */
export interface EcritureDEnTete {
  readonly ancetre: string;
  readonly champ: string;
  readonly valeur: unknown;
}

/** Références non déclarées par la grammaire, lues sous un sous-objet ou un sous-tableau (#173). */
const NESTED_REF_FIELDS: { key: string; ds: 'etats' | 'trappings'; get: (entry: Entry) => (string | undefined)[] }[] = [
  { key: 'castBonus.compte.etat', ds: 'etats', get: (e) => [(e.castBonus as { compte?: { etat?: string } } | undefined)?.compte?.etat] },
  { key: 'prosthesis[].id', ds: 'trappings', get: (e) => ((e.prosthesis as { id?: string }[] | undefined) ?? []).map((p) => p.id) },
];

/** Refus des références d'op encore à choisir, sur le schéma d'atelier de la rangée, sous `cat`. */
function refsDOpAChoisir(dataset: CleDeDataset, entree: Entry, cat: Catalogue): string[] {
  const erreurs = new Map<string, string>();
  for (const racine of noeudsDesEntrees(dataset)) coDescendre(racine, entree, ({ noeuds, valeur, chemin }) => {
    const op = noeuds.find((n): n is z.ZodType => n instanceof z.ZodType && declarationDEnfants(n)?.nature === 'payloads-op');
    if (!op) return;
    const fautes = validateDocument(op, valeur, cat);
    if (!fautes) return 'elaguer';
    const estId = (cheminDeLOp: readonly (string | number)[]) => noeudsAuChemin(op, valeur, cheminDeLOp).some(estFeuilleDId);
    for (const faute of fautes) {
      const saisie = auChemin(valeur, faute.chemin);
      if (saisie != null && saisie !== '') continue;
      if (estId(faute.chemin) || (saisie == null && estId([...faute.chemin, 'id']))) {
        erreurs.set(JSON.stringify([...chemin, ...faute.chemin]), fauteLisible(faute));
      }
    }
  });
  return [...erreurs.values()];
}

/** Valide l'entrée `entry` de la catégorie `categoryKey` AVANT persist, au rang `selfIndex` (−1 pour une création) de
 *  sa collection dans les documents de `cat` (`documentsDe`), sous `cat` : identité (id non vide + unique, libellé non vide),
 *  références nichées et références d'op à choisir. Le parse de la racine juge la mutation complète. */
export function validateEntry(categoryKey: string, entry: Entry, selfIndex: number, cat: Catalogue): string[] {
  const errors: string[] = [];
  const ds = editableDataset(categoryKey);
  const entries = ds ? entreesDeLaCategorie(categoryKey, documentsDe(cat)) : [];
  if (entries.some((e) => typeof e.id === 'string')) {
    const id = typeof entry.id === 'string' ? entry.id.trim() : '';
    if (!id) errors.push('id vide — identifiant stable requis');
    else if (entries.some((e, i) => i !== selfIndex && e.id === id)) errors.push(`id « ${id} » déjà pris par une autre entrée`);
  }
  if (!entryKey(entry, cat).trim()) errors.push('libellé vide');
  for (const { key, ds: cible, get } of NESTED_REF_FIELDS) {
    const known = new Set<string>(collectionDuCatalogue(cible, cat).map((e) => e.id));
    for (const id of get(entry)) {
      if (id == null) continue;
      if (id === '') errors.push(`${key} : réf à choisir (${cible})`);
      else if (!known.has(id)) errors.push(`${key} : réf « ${id} » introuvable (${cible})`);
    }
  }
  if (ds) errors.push(...refsDOpAChoisir(ds, entry, cat));
  if (categoryKey === 'reglesOptionnelles') errors.push(...ecartsDeLaRegle(entry));
  return errors;
}

/** Un paquet de campagne que le jeu embarque, en forme disque (`projetSchema`), sous le nom de son fichier. La
 *  couche donnée ne lit pas `src/scenes` (`COUCHES`) : l'hôte les lui passe. */
export interface PaquetLu {
  readonly fichier: string;
  readonly projet: unknown;
  /** La composition de son projet (`composition.json`) ; absente : son jeu est la base. MyEdO/game#5215 */
  readonly composition?: CompositionDuProjet;
}

/** Une occurrence d'un id dans un document : le document qui la porte, son schéma et son chemin. */
interface Designation {
  readonly fichier: string;
  readonly schema: unknown;
  readonly document: unknown;
  readonly chemin: readonly (string | number)[];
  readonly cat: Catalogue;
}

/** Les occurrences d'ids d'un document : les références typées, par `cleDeReference`, et toute autre chaîne, par sa
 *  valeur. */
interface IndexDesReferences {
  readonly typees: ReadonlyMap<string, readonly Designation[]>;
  readonly chaines: ReadonlyMap<string, readonly Designation[]>;
}

/** Les documents qui portent une clé de dataset (`DATASET_FICHIER_DERIVE`). */
const FICHIERS_DES_DATASETS: readonly string[] = [...new Set(Object.values(DATASET_FICHIER_DERIVE))];

/** La clé d'index d'une référence : sa cible et l'id désigné. */
const cleDeReference = (type: CibleDeReference, id: string): string => `${type}|${id}`;

/** `occurrence` rangée sous `cle` dans `index`. */
function ranger(index: Map<string, Designation[]>, cle: string, occurrence: Designation): void {
  const deja = index.get(cle);
  if (deja) deja.push(occurrence);
  else index.set(cle, [occurrence]);
}

/** Les entrées de chaque collection de dataset (`DATASET_DE_LA_CATEGORIE`) de `bib` : leur `id` est leur clé
 *  d'identité, jamais une occurrence. */
function entreesDesCollections(bib: Bibliotheque): ReadonlySet<unknown> {
  const entrees = new Set<unknown>();
  for (const d of Object.values(DATASET_DE_LA_CATEGORIE)) {
    const collection = suivreLeChemin(bib[d.fichier], d.chemin);
    if (Array.isArray(collection)) for (const e of collection) entrees.add(e);
  }
  return entrees;
}

/** Un document où un id se cherche, sous le nom et le schéma de son fichier et le catalogue qui le juge. */
interface DocumentLu {
  readonly fichier: string;
  readonly schema: unknown;
  readonly document: object;
  readonly cat: Catalogue;
}

/** Le catalogue de la composition de `cat` sous celle d'un projet : celui sous lequel son paquet se juge. MyEdO/game#5215 */
const sousLaCompositionDuProjet = memoParIdentite((cat: Catalogue) => memoParIdentite((composition: CompositionDuProjet): Catalogue =>
  composerSansJuger(bibliothequeDe(cat), { ...cat.composition, ...composition })));

/** Chaque document de `cat` (`documentsDe`) qui porte une clé de dataset, et chaque paquet `paquets`. */
const documentsLus = (paquets: readonly PaquetLu[], cat: Catalogue): readonly DocumentLu[] => {
  const bib = documentsDe(cat);
  return [
    ...FICHIERS_DES_DATASETS.map((fichier) => ({ fichier, schema: schemaForFile(fichier), document: bib[fichier] as object, cat })),
    ...paquets.map(({ fichier, projet, composition }) => ({ fichier, schema: projetSchema, document: projet as object, cat: composition ? sousLaCompositionDuProjet(cat)(composition) : cat })),
  ];
};

/** Les mots d'un document, chaque chaîne et chaque clé d'objet : un id qu'aucun mot n'écrit n'y est pas désigné. */
const motsDuDocument = (document: object): ReadonlySet<string> => {
  const mots = new Set<string>();
  const parcourir = (valeur: unknown): void => {
    if (typeof valeur === 'string') mots.add(valeur);
    else if (Array.isArray(valeur)) valeur.forEach(parcourir);
    else if (estObjet(valeur)) for (const [cle, v] of Object.entries(valeur)) { mots.add(cle); parcourir(v); }
  };
  parcourir(document);
  return mots;
};

/**
 * Les occurrences d'ids d'un document qui écrit l'id cherché (`motsDuDocument`), `undefined` d'un autre : le document
 * est lu une fois par catalogue `cat`, la base vivante s'écrivant en place, sur sa forme disque (`versDisque`). Chaque
 * référence typée mesurée au parse sous le catalogue du document (`reperesDuParse`, `jugerSousCatalogue`), par `cleDeReference` (la valeur
 * au chemin du repère, ou la clé de record qui la porte, `parCle`) ; et toute autre chaîne, par sa valeur (#4020,
 * `.claude/rules/donnees.md`), hors de la clé d'identité d'une entrée de collection (`entreesDesCollections`) et des
 * chemins qu'une référence typée attribue à son espace.
 */
const lecteurDesReferences = memoParIdentite((cat: Catalogue): (lu: DocumentLu, id: string) => IndexDesReferences | undefined => {
  const identites = entreesDesCollections(documentsDe(cat));
  const lire = ({ fichier, schema, document, cat: sien }: DocumentLu): IndexDesReferences => {
    const typees = new Map<string, Designation[]>();
    const chaines = new Map<string, Designation[]>();
    const cheminsTypes = new Set<string>();
    for (const r of jugerSousCatalogue(sien, () => reperesDuParse(schema as Parameters<typeof reperesDuParse>[0], versDisque(document)))) {
      const chemin = r.path as readonly (string | number)[];
      const id = r.parCle ? chemin[chemin.length - 1] : auChemin(document, chemin);
      if (!r.parCle) cheminsTypes.add(JSON.stringify(chemin));
      if (typeof id === 'string') ranger(typees, cleDeReference(r.type, id), { fichier, schema, document, chemin, cat: sien });
    }
    const parcourir = (valeur: unknown, chemin: (string | number)[]): void => {
      if (typeof valeur === 'string') {
        if (!cheminsTypes.has(JSON.stringify(chemin))) ranger(chaines, valeur, { fichier, schema, document, chemin, cat: sien });
      } else if (Array.isArray(valeur)) valeur.forEach((v, i) => parcourir(v, [...chemin, i]));
      else if (estObjet(valeur)) {
        for (const [cle, v] of Object.entries(valeur)) {
          if ((cle === 'desc' && 'descRef' in valeur) || (cle === 'id' && identites.has(valeur))) continue;
          parcourir(v, [...chemin, cle]);
        }
      }
    };
    parcourir(document, []);
    return { typees, chaines };
  };
  const motsDe = memoParIdentite(motsDuDocument);
  const lus = new WeakMap<object, IndexDesReferences>();
  return (lu, id) => {
    if (!motsDe(lu.document).has(id)) return undefined;
    const index = lus.get(lu.document) ?? lire(lu);
    lus.set(lu.document, index);
    return index;
  };
});

/** Les types de référence (`TYPES`) dont l'espace est porté par le dataset-liste de la catégorie `categoryKey`
 *  (`DATASET_DE_L_ESPACE`). */
function typesDeLaCategorie(categoryKey: string): readonly CibleDeReference[] {
  const ds = editableDataset(categoryKey);
  const espaces = Object.keys(DATASET_DE_L_ESPACE).filter((e) => DATASET_DE_L_ESPACE[e].cle === ds);
  return (Object.keys(TYPES) as (keyof typeof TYPES)[]).filter((t) => espaces.includes(TYPES[t].espace));
}

/** Le chemin `chemin` du document `document` traverse-t-il l'objet `entree` ? */
const traverse = (document: unknown, chemin: readonly (string | number)[], entree: unknown): boolean => {
  let noeud = document;
  for (const pas of chemin) {
    if (noeud === entree) return true;
    noeud = estObjet(noeud) || Array.isArray(noeud) ? (noeud as Record<string | number, unknown>)[pas] : undefined;
  }
  return noeud === entree;
};

/** La chaîne `d` est-elle l'`id` d'une rangée qu'une variante réglée du document de la rangée `hors` republie
 *  (`variants[i].entries[j].id`, `chargeDeRangees`) : la même rangée sous un autre cœur, pas une désignation. */
const rangeeRepubliee = (d: Designation, hors: unknown): boolean => {
  const [variantes, , charge, , cle] = d.chemin;
  return d.chemin.length === 5 && variantes === 'variants' && charge === 'entries' && cle === 'id'
    && estObjet(d.document) && Array.isArray(d.document.entries) && d.document.entries.includes(hors);
};

/** Les désignations de l'id `id` (`lecteurDesReferences`, sous le catalogue `cat`) : une référence typée de l'une des
 *  cibles `cibles`, ou une chaîne égale à `id` qu'aucune référence typée n'attribue à un autre espace, hors de l'objet
 *  `hors` qui le porte ; chacune dite « fichier › chemin » (`cheminLisible`). Une collision d'ids entre espaces non
 *  typés désigne. */
function designationsHors(cibles: readonly CibleDeReference[], id: string, hors: unknown, paquets: readonly PaquetLu[], cat: Catalogue, memeDocument?: (d: Designation) => boolean): string[] {
  const lire = lecteurDesReferences(cat);
  const index = documentsLus(paquets, cat).flatMap((lu) => lire(lu, id) ?? []);
  const typees = cibles.flatMap((cible) => index.flatMap((i) => i.typees.get(cleDeReference(cible, id)) ?? []).filter((d) => !cible.startsWith('local:') || memeDocument!(d)));
  const chaines = index.flatMap((i) => i.chaines.get(id) ?? []).filter((d) => !rangeeRepubliee(d, hors));
  return [...typees, ...chaines]
    .filter((d) => hors === undefined || !traverse(d.document, d.chemin, hors))
    .map((d) => `${d.fichier} › ${cheminLisible(lieuDe(d.schema, d.document, d.chemin, d.cat))}`);
}

/** Qui désigne l'entrée `id` de la catégorie `categoryKey` dans les documents de `cat` (`documentsDe`) et dans les paquets
 *  `paquets`, sous `cat` (`designationsHors`), une référence typée de son espace, hors de l'entrée elle-même : la
 *  suppression se refuse. Aucune pour un dataset-objet, qu'aucune référence ne vise. */
export function designations(categoryKey: string, id: string, paquets: readonly PaquetLu[], cat: Catalogue): string[] {
  if (!editableDataset(categoryKey)) return [];
  const hors = entreesDeLaCategorie(categoryKey, documentsDe(cat)).find((e) => e.id === id);
  return designationsHors(typesDeLaCategorie(categoryKey), id, hors, paquets, cat);
}

/** Qui désigne l'élément de clé `cle` valant `id` de la liste au chemin `liste` de l'entrée enregistrée au rang `index`
 *  de la catégorie `categoryKey` (sa configuration, d'un dataset-objet) dans les documents de `cat`, hors de
 *  l'élément lui-même (`designationsHors`) : une référence typée de l'espace de la liste (`fichier#…`, `cleNichee`), une
 *  référence locale de sa collection dans son propre document, ou une chaîne égale, sous `cat` ; aucune si l'entrée
 *  enregistrée ne porte pas cet élément. */
export function designationsDeLElement(categoryKey: string, index: number, liste: readonly (string | number)[], cle: string, id: string, paquets: readonly PaquetLu[], cat: Catalogue): string[] {
  const bib = documentsDe(cat);
  const ds = editableDataset(categoryKey);
  const entree: unknown = ds ? entreesDeLaCategorie(categoryKey, bib)[index] : objetDeLaCategorie(categoryKey, bib);
  const elements = auChemin(entree, liste);
  const element = Array.isArray(elements) ? elements.find((e) => estObjet(e) && e[cle] === id) : undefined;
  if (element === undefined) return [];
  const { fichier, chemin } = ds ? cheminDeLaCategorie(categoryKey, bib) : { fichier: DATASET_FICHIER_DERIVE[editableObjectDataset(categoryKey)!.ds], chemin: [] };
  const versLEntree = chemin.reduce((suite, pas) => suiteAvecPas(suite, pas), '');
  const suite = liste.reduce<string>((x, pas) => suiteAvecPas(x, typeof pas === 'number' ? { rang: true } : { champ: pas }), ds ? suiteAvecPas(versLEntree, { cle: String((entree as Entry).id) }) : versLEntree);
  const espace = cleNichee(fichier, suite);
  const champs = liste.filter((pas): pas is string => typeof pas === 'string');
  const collection = champs[champs.length - 1];
  const cibles: CibleDeReference[] = [...(Object.keys(TYPES) as (keyof typeof TYPES)[]).filter((t) => TYPES[t].espace === espace), `local:${collection}`];
  return designationsHors(cibles, id, element, paquets, cat, (d) => d.document === bib[fichier]);
}
