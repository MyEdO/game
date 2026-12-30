import { z } from 'zod';
import { auChemin } from '../../lib/objet.mjs';
import { tableTotale } from '../../lib/tableTotale';
import { defDe, enfantsDe, ouverts } from '../../data/schemas/grammaire/descente';
import { metaDesChamps, type MetaChamp } from '../../data/schemas/grammaire/meta';
import { versDisque } from '../../data/schemas/grammaire/prose';
import { reperesDuParse, type TypeEntite } from '../../data/schemas/grammaire/ref';
import { jugerSousCatalogue } from '../../data/schemas/catalogue/references';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

type ChampInverse = NonNullable<MetaChamp['inverseCodex']>;
type Cible = { type: TypeEntite; id: string; detail?: string };

interface Projection {
  readonly schema: z.ZodType;
  readonly champs: ReadonlyMap<string, ChampInverse>;
  readonly listes: readonly string[];
}

const projections = new WeakMap<z.ZodType, Projection | undefined>();

function compilerProjection(schema: z.ZodType): Projection | undefined {
  const source = ouverts([schema]).find((noeud) =>
    Object.values(metaDesChamps(noeud) ?? {}).some((meta) => meta.inverseCodex),
  );
  if (!source) return undefined;
  const metas = metaDesChamps(source)!;
  const champs = new Map<string, ChampInverse>();
  const forme: Record<string, z.ZodType> = {};
  const listes: string[] = [];
  for (const { cle, noeud } of enfantsDe(source)) {
    if (cle === undefined) continue;
    const publication = metas[cle]?.inverseCodex;
    if (!publication) continue;
    champs.set(cle, publication);
    forme[cle] = noeud as z.ZodType;
    const def = defDe(noeud);
    if (def?.type === 'array' && !def.checks?.length && (publication === true || !('cle' in publication))) listes.push(cle);
  }
  return { schema: z.array(z.object(forme)), champs, listes };
}

function projectionDe(schema: z.ZodType): Projection | undefined {
  if (!projections.has(schema)) projections.set(schema, compilerProjection(schema));
  return projections.get(schema);
}

/** Une référence directe a au plus un rang de liste et la clef d'une ref enveloppée. */
function estDirecte(path: readonly PropertyKey[]): boolean {
  const profondeur = typeof path[1] === 'number' ? 2 : 1;
  return path.length === profondeur || (path.length === profondeur + 1 && path[profondeur] === 'id');
}

/** L'opération dont la charge, ou un élément de sa charge, est la réf au chemin `path` ; aucune pour une opération qu'une autre porte. */
function operationDe(donnees: unknown, path: readonly PropertyKey[]): string | undefined {
  const charge = path.length - (typeof path[path.length - 2] === 'number' ? 3 : 2);
  if (path[path.length - 1] !== 'id' || typeof path[charge] !== 'string' || typeof path[charge - 1] !== 'number') return undefined;
  const portees = path.slice(0, charge).flatMap((_, i) => {
    const op = auChemin(donnees, [...path.slice(0, i + 1), 'op']);
    return typeof op === 'string' ? [op] : [];
  });
  return portees.length === 1 && auChemin(donnees, [...path.slice(0, charge), 'op']) === portees[0] ? portees[0] : undefined;
}

// Sur la forme disque, la clé garde l'ordre des propriétés et distingue les valeurs lues par le parse.
function estFideleAuJson(valeur: unknown): boolean {
  if (valeur === null) return true;
  if (Array.isArray(valeur)) {
    for (const element of valeur) if (!estFideleAuJson(element)) return false;
    return true;
  }
  switch (typeof valeur) {
    case 'string':
    case 'boolean': return true;
    case 'number': return Number.isFinite(valeur) && !Object.is(valeur, -0);
    case 'object': return Object.getPrototypeOf(valeur) === Object.prototype && Object.values(valeur).every(estFideleAuJson);
    default: return false;
  }
}

interface ListeCompactee {
  readonly rangs: readonly (readonly number[])[];
  readonly cibles: Cible[][];
}

/** Mutualise les éléments de tableaux sans contrôle propre avant le parse, en gardant leur rang par entrée. */
function compacterListes(donnees: Record<string, unknown>[], listes: readonly string[]): ReadonlyMap<string, ListeCompactee> {
  const compactees = new Map<string, ListeCompactee>();
  if (!donnees.length) return compactees;
  for (const champ of listes) {
    const valeurs = donnees.map((entree) => entree[champ]);
    if (!valeurs.every(Array.isArray)) continue;
    const uniques: unknown[] = [];
    const rangParCle = new Map<string, number>();
    const rangs = valeurs.map((liste: readonly unknown[]) => Array.from(liste, (valeur) => {
      const cle = estFideleAuJson(valeur) ? JSON.stringify(valeur) : undefined;
      const connu = cle === undefined ? undefined : rangParCle.get(cle);
      if (connu !== undefined) return connu;
      const rang = uniques.length;
      uniques.push(valeur);
      if (cle !== undefined) rangParCle.set(cle, rang);
      return rang;
    }));
    for (const entree of donnees) entree[champ] = [];
    donnees[0][champ] = uniques;
    compactees.set(champ, { rangs, cibles: uniques.map(() => []) });
  }
  return compactees;
}

/** Slots globaux publiés par la méta de l'entrée, dans l'ordre des champs du schéma, mesurés sous le catalogue `cat`
 *  (`jugerSousCatalogue`). */
export function projeterInversesCodex(schema: z.ZodType, entrees: readonly unknown[], cat: Catalogue): Cible[][] {
  const projection = projectionDe(schema);
  if (!projection) return entrees.map(() => []);
  const { champs } = projection;
  const cles = [...champs.keys()];
  const donnees = versDisque(entrees.map((entree) =>
    tableTotale(cles, (champ) => auChemin(entree, [champ])),
  ));
  const listes = compacterListes(donnees, projection.listes);
  const ciblesParEntree = donnees.map(() => new Map<string, Cible[]>());
  for (const { path, type, parCle } of jugerSousCatalogue(cat, () => reperesDuParse(projection.schema, donnees))) {
    if (type.startsWith('local:')) continue;
    const [rang, champ, element] = path;
    if (typeof rang !== 'number' || typeof champ !== 'string') continue;
    const publication = champs.get(champ);
    if (!publication || (publication !== true && 'cle' in publication)) continue;
    const id = parCle ? path[path.length - 1] : auChemin(donnees, path);
    if (typeof id !== 'string') continue;
    const cible: Cible = { type: type as TypeEntite, id };
    if (publication !== true) {
      const op = publication.operations && !parCle ? operationDe(donnees, path) : undefined;
      if (op === undefined || publication.operations?.[op] !== type) {
        if (publication.type ? publication.type !== type : publication.operations) continue;
        if ('portee' in publication && publication.portee === 'directe' && !estDirecte(path.slice(1))) continue;
        if (publication.detail) cible.detail = publication.detail;
      }
    }
    const compacte = listes.get(champ);
    if (compacte && typeof element === 'number') {
      compacte.cibles[element].push(cible);
      continue;
    }
    const cibles = ciblesParEntree[rang];
    const liste = cibles.get(champ) ?? [];
    liste.push(cible);
    cibles.set(champ, liste);
  }
  return donnees.map((entree, rang) => [...champs].flatMap(([champ, publication]) => {
    const compacte = listes.get(champ);
    if (compacte) return compacte.rangs[rang].flatMap((element) => compacte.cibles[element]);
    if (publication === true || !('cle' in publication)) return ciblesParEntree[rang].get(champ) ?? [];
    const valeur = entree[champ];
    const ids = Array.isArray(valeur) ? valeur : [valeur];
    return ids.flatMap((id) => typeof id === 'string' ? [{ type: publication.cle, id }] : []);
  }));
}
