/**
 * Atelier du Codex, moitié DONNÉE : routes d'édition d'une catégorie, validation d'une entrée éditée, ce qui la
 * désigne, et ses TRANSACTIONS d'enregistrement et de suppression (#3059, #4020). Tout hôte les appelle ; l'écriture
 * disque reste à l'hôte.
 */
import {
  entreesDuDataset,
  setDataset,
  datasetObject,
  datasetObjectSerializeRoot,
  setObjectDataset,
  repriseDuDatasetObjet,
  renvoiDeLEspaceVivant,
  datasetFile,
  datasetSerializeRoot,
  datasetObjectFile,
  champDEnTete,
  setEnTete,
  type DatasetKey,
  type EcritureDEnTete,
  type ObjectDatasetKey,
} from './overrides';
import { z } from 'zod';
import { CATEGORY_DATASET_DERIVE, OBJECT_CATEGORY_DERIVE } from './schemas/exposition-derivee';
import { cheminLisible, fichiersLisantLeCatalogue, lieuDe, noeudsDesEntrees, schemaForFile, validateDataset, validateDocument } from './schemas/validate';
import { RACINES_VIVANTES } from './_racines-vivantes.generated';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { DATASET_DE_LA_CATEGORIE, DATASET_DE_L_ESPACE } from './schemas/_cles-de-dataset.generated';
import { cleNichee, suiteAvecPas, suivreLeChemin } from './schemas/grammaire/cle-d-espace';
import { estFeuilleDId, reperesDuParse, TYPES, type CibleDeReference } from './schemas/grammaire/ref';
import { jugerSousCatalogue } from './schemas/catalogue/references';
import type { Catalogue } from './schemas/catalogue/catalogue';
import { coDescendre, declarationDEnfants, noeudsAuChemin } from './schemas/grammaire/descente';
import { projetSchema } from './schemas/defs-scenes/projet';
import { versDisque } from './schemas/grammaire/prose';
import { publierSiAcceptee, versionDesDatasets } from './versionDataset';
import { serializeDataset } from './schemas/serialize';
import { entryKey } from './index';
import { ecartsDeLaRegle } from './schemas/defs/reglesOptionnelles';
import { auChemin, estObjet } from '../lib/objet.mjs';

type Entry = Record<string, unknown>;

/** Catégorie Codex → dataset-LISTE éditable, et catégorie Codex → dataset-OBJET : DÉRIVÉS des
 *  déclarations `exposition` des defs de schéma (`src/data/schemas/exposition-derivee.ts`, #1472).
 *  Le cast aux clés d'`overrides` est tenu par `exposition-contrats.test.ts` (routes ⊆ bindings). */
const CATEGORY_DATASET = CATEGORY_DATASET_DERIVE as Record<string, DatasetKey>;
const OBJECT_CATEGORY = OBJECT_CATEGORY_DERIVE as Record<string, { ds: ObjectDatasetKey }>;
export const editableObjectDataset = (categoryKey: string): { ds: ObjectDatasetKey } | undefined => OBJECT_CATEGORY[categoryKey];
/** Une catégorie est éditable au Codex ssi elle a un dataset tableau OU un dataset-objet. */
export const editableDataset = (categoryKey: string): DatasetKey | undefined => CATEGORY_DATASET[categoryKey];
export const isEditableCategory = (categoryKey: string): boolean => !!CATEGORY_DATASET[categoryKey] || !!OBJECT_CATEGORY[categoryKey];

/** Références non déclarées par la grammaire, lues sous un sous-objet ou un sous-tableau (#173). */
const NESTED_REF_FIELDS: { key: string; ds: DatasetKey; get: (entry: Entry) => (string | undefined)[] }[] = [
  { key: 'castBonus.perCondition', ds: 'etats', get: (e) => [(e.castBonus as { perCondition?: string } | undefined)?.perCondition] },
  { key: 'prosthesis[].id', ds: 'trappings', get: (e) => ((e.prosthesis as { id?: string }[] | undefined) ?? []).map((p) => p.id) },
];

/** Refus des références d'op encore à choisir, sur le schéma d'atelier de la rangée. */
function refsDOpAChoisir(dataset: DatasetKey, entree: Entry): string[] {
  const erreurs = new Map<string, string>();
  for (const racine of noeudsDesEntrees(dataset)) coDescendre(racine, entree, ({ noeuds, valeur, chemin }) => {
    const op = noeuds.find((n): n is z.ZodType => n instanceof z.ZodType && declarationDEnfants(n)?.nature === 'payloads-op');
    if (!op) return;
    const fautes = validateDocument(op, valeur, catalogueDuProcessus());
    if (!fautes) return 'elaguer';
    const estId = (cheminDeLOp: readonly (string | number)[]) => noeudsAuChemin(op, valeur, cheminDeLOp).some(estFeuilleDId);
    for (const faute of fautes) {
      const saisie = auChemin(valeur, faute.chemin);
      if (saisie != null && saisie !== '') continue;
      if (estId(faute.chemin) || (saisie == null && estId([...faute.chemin, 'id']))) {
        erreurs.set(JSON.stringify([...chemin, ...faute.chemin]), `${cheminLisible(faute.lieu)} : ${faute.message}`);
      }
    }
  });
  return [...erreurs.values()];
}

/** Valide une entrée AVANT persist (bouton Enregistrer bloqué tant que non vide) : identité
 *  (id non vide + unique, libellé non vide), références nichées et références d'op à choisir.
 *  Le parse de la racine juge la mutation complète. `selfIndex` vaut −1 pour une création. */
export function validateEntry(categoryKey: string, entry: Entry, entries: Entry[], selfIndex: number): string[] {
  const errors: string[] = [];
  // id : requis + unique là où le dataset est id-based (toutes les entités migrées par-id).
  if (entries.some((e) => typeof e.id === 'string')) {
    const id = typeof entry.id === 'string' ? entry.id.trim() : '';
    if (!id) errors.push('id vide — identifiant stable requis');
    else if (entries.some((e, i) => i !== selfIndex && e.id === id)) errors.push(`id « ${id} » déjà pris par une autre entrée`);
  }
  // Libellé : la clé d'identité générique (label/name/key/id) ne peut pas être vide — c'est elle
  // que le navigateur du Codex et l'éditeur utilisent pour retrouver l'entrée.
  if (!entryKey(entry).trim()) errors.push('libellé vide');
  // Refs NICHÉES (#173) : même garantie, pour les champs-réf sous un sous-objet/sous-tableau.
  for (const { key, ds, get } of NESTED_REF_FIELDS) {
    const known = new Set(entreesDuDataset(ds).map((e) => e.id).filter(Boolean));
    for (const id of get(entry)) {
      if (id == null) continue;
      if (id === '') errors.push(`${key} : réf à choisir (${ds})`);
      else if (!known.has(id)) errors.push(`${key} : réf « ${id} » introuvable (${ds})`);
    }
  }
  const ds = editableDataset(categoryKey);
  if (ds) errors.push(...refsDOpAChoisir(ds, entry));
  if (categoryKey === 'reglesOptionnelles') errors.push(...ecartsDeLaRegle(entry));
  return errors;
}


/** Échantillons pour `inferFields` d'une catégorie éditable (tableau d'entités, ou objet unique). SOURCE UNIQUE des champs inférés — utilisée par `CodexEdit` ET le
 *  garde-fou no-json-fields.test (pas de duplication de la logique de projection). */
export function editableEntries(categoryKey: string): Entry[] {
  const obj = editableObjectDataset(categoryKey);
  if (obj) return [datasetObject(obj.ds)].filter(estObjet);
  return entreesDuDataset(editableDataset(categoryKey)!);
}

/** Issue d'un enregistrement : le fichier du dataset, sa source entière sérialisée après lui et avant lui, et la reprise
 *  qui remet la donnée en mémoire telle qu'avant lui (l'écriture au disque refusée) ; ou les refus. */
export type Enregistrement = { ok: true; fichier: string; texte: string; avant: string; reprendre: () => void } | { ok: false; erreurs: string[] };

/**
 * Enregistre `entry` dans le dataset de `categoryKey` (#176, #1530) : à la position `index` d'un
 * dataset-liste (`-1` l'ajoute), en fusion d'un dataset-objet ; `enTete`, posé, écrit des champs de
 * l'EN-TÊTE de sa collection (`setEnTete`, #1667) dans la MÊME transaction. Refuse sans rien poser une
 * entrée que `validateEntry` refuse ; sinon valide la racine candidate et les schémas qui lisent son
 * catalogue. Un refus restaure l'entrée et l'en-tête sans les publier aux abonnés. Le texte rendu est
 * la forme disque de la source entière.
 */
export function enregistrerEntree(categoryKey: string, entry: Entry, index: number, enTete: readonly EcritureDEnTete[] = []): Enregistrement {
  const obj = editableObjectDataset(categoryKey);
  if (obj) {
    const reprendre = repriseDuDatasetObjet(obj.ds);
    const texteAvant = serializeDataset(datasetObjectSerializeRoot(obj.ds));
    return enregistrerMutation(datasetObjectFile(obj.ds), () => datasetObjectSerializeRoot(obj.ds), texteAvant,
      () => setObjectDataset(obj.ds, entry as never), reprendre);
  }
  const ds = editableDataset(categoryKey)!;
  const entries = entreesDuDataset(ds);
  const erreurs = validateEntry(categoryKey, entry, entries, index);
  if (erreurs.length) return { ok: false, erreurs };
  const avant = entries.slice();
  const texteAvant = serializeDataset(datasetSerializeRoot(ds));
  const enTeteAvant = enTete.map((e) => ({ ...e, valeur: champDEnTete(ds, e.ancetre, e.champ) }));
  const apres = index < 0 ? [...entries, entry] : entries.map((x, i) => (i === index ? entry : x));
  return enregistrerMutation(datasetFile(ds), () => datasetSerializeRoot(ds), texteAvant, () => {
    setEnTete(ds, enTete);
    setDataset(ds, apres as never);
  }, () => {
    setDataset(ds, avant as never);
    setEnTete(ds, enTeteAvant);
  });
}

/** Un paquet de campagne que le jeu embarque, en forme disque (`projetSchema`), sous le nom de son fichier. La
 *  couche donnée ne lit pas `src/scenes` (`COUCHES`) : l'hôte les lui passe. */
export interface PaquetLu {
  readonly fichier: string;
  readonly projet: unknown;
}

/** Une occurrence d'un id dans un document : le document qui la porte, son schéma et son chemin. */
interface Designation {
  readonly fichier: string;
  readonly schema: unknown;
  readonly document: unknown;
  readonly chemin: readonly (string | number)[];
}

/** Les occurrences d'ids de `src/data` et des paquets : les références typées, par `cleDeReference`, et toute autre
 *  chaîne, par sa valeur. */
interface IndexDesReferences {
  readonly typees: ReadonlyMap<string, readonly Designation[]>;
  readonly chaines: ReadonlyMap<string, readonly Designation[]>;
}

/** Le dernier index des références (`indexDesReferences`), avec la version des datasets, les paquets qu'il a lus et le
 *  catalogue qui l'a jugé. */
let dernierIndex: { generation: number; paquets: readonly PaquetLu[]; cat: Catalogue; index: IndexDesReferences } | undefined;

/** La clé d'index d'une référence : sa cible et l'id désigné. */
const cleDeReference = (type: CibleDeReference, id: string): string => `${type}|${id}`;

/** `occurrence` rangée sous `cle` dans `index`. */
function ranger(index: Map<string, Designation[]>, cle: string, occurrence: Designation): void {
  const deja = index.get(cle);
  if (deja) deja.push(occurrence);
  else index.set(cle, [occurrence]);
}

/** Les entrées vivantes de chaque collection de dataset (`DATASET_DE_LA_CATEGORIE`) : leur `id` est leur clé
 *  d'identité, jamais une occurrence. */
function entreesDesCollections(): ReadonlySet<unknown> {
  const entrees = new Set<unknown>();
  for (const d of Object.values(DATASET_DE_LA_CATEGORIE)) {
    const collection = suivreLeChemin(RACINES_VIVANTES[d.fichier], d.chemin);
    if (Array.isArray(collection)) for (const e of collection) entrees.add(e);
  }
  return entrees;
}

/**
 * Les occurrences d'ids de chaque racine vivante (`RACINES_VIVANTES`) et de chaque paquet `paquets`, sur leur forme
 * disque (`versDisque`) : chaque référence typée mesurée au parse sous le catalogue `cat` (`reperesDuParse`,
 * `jugerSousCatalogue`), par `cleDeReference` (la valeur
 * au chemin du repère, ou la clé de record qui la porte, `parCle`) ; et toute autre chaîne, par sa valeur (#4020,
 * `.claude/rules/donnees.md`), hors de la clé d'identité d'une entrée de collection (`entreesDesCollections`) et des
 * chemins qu'une référence typée attribue à son espace. Relu après toute écriture au seam (`versionDesDatasets`) ou
 * d'autres paquets, ou sous un autre catalogue.
 */
function indexDesReferences(paquets: readonly PaquetLu[], cat: Catalogue): IndexDesReferences {
  const version = versionDesDatasets();
  if (dernierIndex?.generation === version && dernierIndex.paquets === paquets && dernierIndex.cat === cat) return dernierIndex.index;
  const typees = new Map<string, Designation[]>();
  const chaines = new Map<string, Designation[]>();
  const identites = entreesDesCollections();
  const lire = (fichier: string, schema: unknown, document: unknown) => {
    const cheminsTypes = new Set<string>();
    for (const r of jugerSousCatalogue(cat, () => reperesDuParse(schema as Parameters<typeof reperesDuParse>[0], versDisque(document)))) {
      const chemin = r.path as readonly (string | number)[];
      const id = r.parCle ? chemin[chemin.length - 1] : auChemin(document, chemin);
      if (!r.parCle) cheminsTypes.add(JSON.stringify(chemin));
      if (typeof id === 'string') ranger(typees, cleDeReference(r.type, id), { fichier, schema, document, chemin });
    }
    const parcourir = (valeur: unknown, chemin: (string | number)[]): void => {
      if (typeof valeur === 'string') {
        if (!cheminsTypes.has(JSON.stringify(chemin))) ranger(chaines, valeur, { fichier, schema, document, chemin });
      } else if (Array.isArray(valeur)) valeur.forEach((v, i) => parcourir(v, [...chemin, i]));
      else if (estObjet(valeur)) {
        for (const [cle, v] of Object.entries(valeur)) {
          if ((cle === 'desc' && 'descRef' in valeur) || (cle === 'id' && identites.has(valeur))) continue;
          parcourir(v, [...chemin, cle]);
        }
      }
    };
    parcourir(document, []);
  };
  for (const [fichier, racine] of Object.entries(RACINES_VIVANTES)) lire(fichier, schemaForFile(fichier), racine);
  for (const { fichier, projet } of paquets) lire(fichier, projetSchema, projet);
  const index = { typees, chaines };
  dernierIndex = { generation: version, paquets, cat, index };
  return index;
}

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

/** Les désignations de l'id `id` (`indexDesReferences`, sous le catalogue `cat`) : une référence typée de l'une des
 *  cibles `cibles`, ou une chaîne égale à `id` qu'aucune référence typée n'attribue à un autre espace, hors de l'objet
 *  `hors` qui le porte ; chacune dite « fichier › chemin » (`cheminLisible`). Une collision d'ids entre espaces non
 *  typés désigne. */
function designationsHors(cibles: readonly CibleDeReference[], id: string, hors: unknown, paquets: readonly PaquetLu[], cat: Catalogue, memeDocument?: (d: Designation) => boolean): string[] {
  const { typees, chaines } = indexDesReferences(paquets, cat);
  return [...cibles.flatMap((cible) => (typees.get(cleDeReference(cible, id)) ?? []).filter((d) => !cible.startsWith('local:') || memeDocument!(d))), ...(chaines.get(id) ?? [])]
    .filter((d) => hors === undefined || !traverse(d.document, d.chemin, hors))
    .map((d) => `${d.fichier} › ${cheminLisible(lieuDe(d.schema, d.document, d.chemin, cat))}`);
}

/** Qui désigne l'entrée `id` de la catégorie `categoryKey` dans `src/data` et dans les paquets `paquets`, sous le
 *  catalogue `cat` (`designationsHors`), une référence typée de son espace, hors de l'entrée elle-même : la suppression
 *  se refuse. Aucune pour un dataset-objet, qu'aucune référence ne vise. */
export function designations(categoryKey: string, id: string, paquets: readonly PaquetLu[], cat: Catalogue): string[] {
  const ds = editableDataset(categoryKey);
  if (!ds) return [];
  return designationsHors(typesDeLaCategorie(categoryKey), id, entreesDuDataset(ds).find((e) => e.id === id), paquets, cat);
}

/** Qui désigne l'élément de clé `cle` valant `id` de la liste au chemin `liste` de l'entrée enregistrée au rang `index`
 *  de la catégorie `categoryKey` (sa configuration, d'un dataset-objet), hors de l'élément lui-même
 *  (`designationsHors`) : une référence typée de l'espace de la liste (`fichier#…`, `cleNichee`), une référence locale
 *  de sa collection dans son propre document, ou une chaîne égale, sous le catalogue `cat` ; aucune si l'entrée
 *  enregistrée ne porte pas cet élément. */
export function designationsDeLElement(categoryKey: string, index: number, liste: readonly (string | number)[], cle: string, id: string, paquets: readonly PaquetLu[], cat: Catalogue): string[] {
  const ds = editableDataset(categoryKey);
  const objet = editableObjectDataset(categoryKey)?.ds;
  const entree: unknown = ds ? entreesDuDataset(ds)[index] : datasetObject(objet!);
  const elements = auChemin(entree, liste);
  const element = Array.isArray(elements) ? elements.find((e) => estObjet(e) && e[cle] === id) : undefined;
  if (element === undefined) return [];
  const { fichier, chemin } = ds ? DATASET_DE_LA_CATEGORIE[categoryKey] : { fichier: datasetObjectFile(objet!), chemin: [] };
  const versLEntree = chemin.reduce((suite, pas) => suiteAvecPas(suite, pas), '');
  const suite = liste.reduce<string>((x, pas) => suiteAvecPas(x, typeof pas === 'number' ? { rang: true } : { champ: pas }), ds ? suiteAvecPas(versLEntree, { cle: String((entree as Entry).id) }) : versLEntree);
  const espace = cleNichee(fichier, suite);
  const champs = liste.filter((pas): pas is string => typeof pas === 'string');
  const collection = champs[champs.length - 1];
  const cibles: CibleDeReference[] = [...(Object.keys(TYPES) as (keyof typeof TYPES)[]).filter((t) => TYPES[t].espace === espace), `local:${collection}`];
  return designationsHors(cibles, id, element, paquets, cat, (d) => d.document === RACINES_VIVANTES[fichier]);
}

/**
 * Retire l'entrée au rang `index` du dataset-liste de `categoryKey` (#4020), même transaction qu'`enregistrerEntree` :
 * refuse sans rien poser une entrée que d'autres désignent (`designations`, sur les paquets `paquets`, sous le catalogue du processus), ou une
 * catégorie qui n'est pas un dataset-liste ; sinon la retire, valide la racine sérialisée contre son schéma et, au
 * refus, REPREND l'état d'avant. Le texte rendu est la forme disque de la source entière.
 */
export function supprimerEntree(categoryKey: string, index: number, paquets: readonly PaquetLu[]): Enregistrement {
  const ds = editableDataset(categoryKey);
  if (!ds) return { ok: false, erreurs: [`« ${categoryKey} » n’est pas une liste d’entrées : rien ne s’y supprime`] };
  const entries = entreesDuDataset(ds);
  const entree = entries[index];
  if (!entree) return { ok: false, erreurs: [`aucune entrée au rang ${index}`] };
  const designee = typeof entree.id === 'string' ? designations(categoryKey, entree.id, paquets, catalogueDuProcessus()) : [];
  if (designee.length) return { ok: false, erreurs: designee.map((d) => `désignée par ${d}`) };
  const avant = entries.slice();
  const texteAvant = serializeDataset(datasetSerializeRoot(ds));
  const apres = entries.filter((_, i) => i !== index);
  return enregistrerMutation(datasetFile(ds), () => datasetSerializeRoot(ds), texteAvant,
    () => setDataset(ds, apres as never),
    () => setDataset(ds, avant as never));
}

/** Valide la racine écrite, puis les racines des schémas qui lisent son catalogue, sous le catalogue de la bibliothèque
 *  CANDIDATE : la pose précède ce jugement, si bien que le document de `fichier` est déjà muté en place dans la base
 *  vivante et que l'écriture au seam a bumpé la version, d'où le catalogue du processus recomposé
 *  (`catalogueDuProcessus`). */
function validerMutation(fichier: string, racine: unknown): string | null {
  const cat = catalogueDuProcessus();
  const refus = validateDataset(fichier, racine, cat);
  if (refus) return refus;
  for (const lecteur of fichiersLisantLeCatalogue(fichier, renvoiDeLEspaceVivant, cat) ?? []) {
    const refusDuLecteur = validateDataset(lecteur, versDisque(RACINES_VIVANTES[lecteur]), cat);
    if (refusDuLecteur) return refusDuLecteur;
  }
  return null;
}

/** La pose rend les références candidates visibles au parse. Une transaction achevée publie son état
 *  et donne à l'hôte la reprise en cas de refus du disque. */
function enregistrerMutation(
  fichier: string,
  lireRacine: () => unknown,
  avant: string,
  poser: () => void,
  restaurer: () => void,
): Enregistrement {
  const reprendre = () => {
    publierSiAcceptee(() => {
      restaurer();
      return { ok: true };
    });
  };
  return publierSiAcceptee(() => {
    let acceptee = false;
    try {
      poser();
      const racine = lireRacine();
      const refus = validerMutation(fichier, racine);
      if (refus) return { ok: false, erreurs: refus.split('\n') };
      const texte = serializeDataset(racine);
      acceptee = true;
      return { ok: true, fichier, texte, avant, reprendre };
    } finally {
      if (!acceptee) restaurer();
    }
  });
}
