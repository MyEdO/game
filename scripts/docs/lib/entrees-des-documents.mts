/** Les entrées des documents de donnée : leurs clés déclarées et portées, les entrées partielles qu'un autre document
 *  embarque, et la grammaire que chaque objet pose. */
import type { z } from 'zod';
import { conceptDe } from '../../../src/data/schemas/grammaire/concepts';
import { auPlusProcheAncetre, coDescendre, defDe, descendre, enfantsDe } from '../../../src/data/schemas/grammaire/descente';
import { CLES_ENVELOPPE, documentDeLEntreePartielle } from '../../../src/data/schemas/grammaire/document';
import { sourceHeritee } from '../../../src/data/schemas/grammaire/prose';
import type { SchemaDef } from '../../../src/data/schemas/types';
import { parserSousCatalogue } from '../../../src/data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { parUnitesDeCode } from '../../guards/lib/lister.mjs';
import { estObjet } from '../../../src/lib/objet.mjs';
import type { IdConceptPose } from './lexique-des-formes.mjs';

type Def = { readonly file: string; readonly schema: unknown };
/** Des données lues, chacune sous le nom de son document : deux jeux peuvent en porter un même. */
type Corpus = Iterable<readonly [file: string, donnee: unknown]>;

/** Fiche d'une ENTRÉE PARTIELLE embarquée (`entreesPartiellesEmbarquees`). */
export type EntreePartielleEmbarquee = {
  /** Nom du document dont l'objet est l'entrée partielle (`documentDeLEntreePartielle`). */
  readonly document: string;
  /** Nom du document hôte. */
  readonly hote: string;
  /** Plus proche ANCÊTRE (l'objet exclu) portant un `id` chaîne (`auPlusProcheAncetre`,
   *  `grammaire/descente.ts`), resp. la `source` héritée (`sourceHeritee`, `grammaire/prose.ts`). */
  readonly id?: string;
  readonly source?: Readonly<Record<string, unknown>>;
};

/**
 * ENTRÉES PARTIELLES EMBARQUÉES : chaque objet d'un document du corpus qui est une entrée PARTIELLE
 * d'un document D, → sa fiche (`EntreePartielleEmbarquee`). Repéré par la co-descente (`coDescendre`) :
 * un point dont un nœud porte la marque `documentDeLEntreePartielle` (`grammaire/document.ts`) ET dont
 * la valeur en est une INSTANCE (le nœud la parse : `ouverts` garde toutes les branches d'une union
 * simple, `grammaire/descente.ts`), D retrouvé par l'identité de `schema`. Seuls les documents dont le
 * schéma atteint une entrée partielle (`descendre`) sont co-descendus.
 */
export function entreesPartiellesEmbarquees(
  corpus: Corpus,
  defs: readonly Def[],
): Map<object, EntreePartielleEmbarquee> {
  const reperes = new Map<object, EntreePartielleEmbarquee>();
  const fichierDuSchema = new Map<unknown, string>(defs.map((d) => [d.schema, d.file]));
  const embarqueUneEntreePartielle = (schema: unknown): boolean => {
    let oui = false;
    descendre([schema], ({ noeud }) => {
      if (!documentDeLEntreePartielle(noeud)) return;
      oui = true;
      return 'arreter';
    });
    return oui;
  };
  const porteurs = new Map(defs.filter((d) => embarqueUneEntreePartielle(d.schema)).map((d) => [d.file, d]));
  for (const [file, donnee] of corpus) {
    const d = porteurs.get(file);
    if (!d) continue;
    coDescendre(d.schema, donnee, (p) => {
      if (!estObjet(p.valeur)) return;
      for (const n of p.noeuds) {
        const schemaCible = documentDeLEntreePartielle(n);
        if (!schemaCible || !parserSousCatalogue(n as z.ZodType, p.valeur, catalogueDuProcessus()).success) continue;
        const cible = fichierDuSchema.get(schemaCible);
        const lieu = `${d.file} › ${p.chemin.join('.')}`;
        if (cible === undefined) throw new Error(`${lieu} — entrée partielle d'un document absent des defs.`);
        const deja = reperes.get(p.valeur)?.document;
        if (deja !== undefined && deja !== cible) throw new Error(`${lieu} — entrée partielle de DEUX documents : ${deja}, ${cible}.`);
        const id = auPlusProcheAncetre(p, (o) => (typeof o.id === 'string' ? o.id : undefined));
        const source = sourceHeritee(p);
        reperes.set(p.valeur, { document: cible, hote: d.file, ...(id !== undefined ? { id } : {}), ...(source !== undefined ? { source } : {}) });
      }
    });
  }
  return reperes;
}

/** Les nœuds objet qu'un nœud porte, sous les enveloppes, les listes, les records et les unions. */
function objetsSous(noeud: unknown, chemin: ReadonlySet<unknown> = new Set()): unknown[] {
  if (chemin.has(noeud)) return [];
  if (defDe(noeud)?.type === 'object') return [noeud];
  const suite = new Set(chemin).add(noeud);
  return enfantsDe(noeud).filter((e) => e.segment !== '{clé}').flatMap((e) => objetsSous(e.noeud, suite));
}

/** Les nœuds objet d'une entrée du document : ceux de la carte `entries` quand le document en est un record. */
function objetsDeLEntree(schema: unknown): unknown[] {
  const objets = objetsSous(schema);
  const cartes = objets.flatMap((o) => enfantsDe(o).filter((e) => e.cle === 'entries' && defDe(e.noeud)?.type === 'record'));
  return cartes.length ? cartes.flatMap((e) => objetsSous(e.noeud)) : objets;
}

/** Les clés qu'une entrée du document déclare. */
export const clesDeLEntree = (schema: unknown): string[] =>
  [...new Set(objetsDeLEntree(schema).flatMap((o) => enfantsDe(o).flatMap((e) => (e.cle === undefined ? [] : [e.cle]))))].sort(parUnitesDeCode);

/** Les clés que la fabrique pose sur tout document sans qu'il les demande. */
const POSEES_D_OFFICE: ReadonlySet<string> = new Set(CLES_ENVELOPPE.filter((k) => k !== 'variants'));

/** Les clés d'entrée que chaque document déclare et que rien ne porte : ni ses entrées, ni leurs variantes, ni une
 *  entrée partielle qu'un document embarque. */
export function clesJamaisPortees(defs: readonly Def[], corpus: Corpus): { file: string; cles: string[] }[] {
  const lus = [...corpus];
  const portees = new Map(defs.map((d) => [d.file, new Set<string>()]));
  const porter = (file: string, entree: object) => { for (const k of Object.keys(entree)) portees.get(file)?.add(k); };
  const schemas = new Map(defs.map((d) => [d.file, { schema: d.schema, entrees: new Set(objetsDeLEntree(d.schema)) }]));
  for (const [file, donnee] of lus) {
    const def = schemas.get(file);
    if (!def) continue;
    coDescendre(def.schema, donnee, ({ noeuds, valeur }) => {
      if (!estObjet(valeur) || !noeuds.some((n) => def.entrees.has(n))) return;
      porter(file, valeur);
      if (Array.isArray(valeur.variants)) for (const v of valeur.variants) if (estObjet(v)) porter(file, v);
      return 'elaguer';
    });
  }
  for (const [objet, { document }] of entreesPartiellesEmbarquees(lus, defs)) porter(document, objet);
  return defs.flatMap(({ file, schema }) => {
    const cles = clesDeLEntree(schema).filter((k) => !portees.get(file)!.has(k) && !POSEES_D_OFFICE.has(k));
    return cles.length ? [{ file, cles }] : [];
  });
}

/** Les types de nœud dont l'enfant est une clé FACULTATIVE d'un objet. */
const CLES_FACULTATIVES: ReadonlySet<string> = new Set(['optional', 'default']);

/**
 * La valeur `valeur` tient-elle dans les CLÉS du nœud objet `noeud` : clés de la valeur ⊆ clés
 * déclarées, et clés requises ⊆ clés de la valeur. `ouverts` garde toutes les branches d'une union
 * non discriminée (`coDescendre`) : sans ce filtre, `{bonusOf}` recevrait les poses de `formule`.
 */
const clesCompatibles = (noeud: unknown, valeur: Record<string, unknown>): boolean => {
  if (defDe(noeud)?.type !== 'object') return true;
  const declarees = enfantsDe(noeud).flatMap((e) => (e.cle === undefined ? [] : [{ cle: e.cle, noeud: e.noeud }]));
  const noms = new Set(declarees.map((e) => e.cle));
  return Object.keys(valeur).every((k) => noms.has(k)) && declarees.every((e) => CLES_FACULTATIVES.has(defDe(e.noeud)?.type ?? '') || e.cle in valeur);
};

/** Une forme de la grammaire posée dans la donnée : son concept, son document, son path et ses clés. */
export type FormePosee = { readonly concept: IdConceptPose; readonly dataset: string; readonly path: string; readonly cles: readonly string[] };

/** Les formes que la grammaire pose (`conceptDe`) sur les objets de chaque document : celles des nœuds que la co-descente
 *  lui ouvre et dont il tient les clés (`clesCompatibles`). */
export function formesPosees(defs: readonly SchemaDef[], brutParNom: ReadonlyMap<string, unknown>): FormePosee[] {
  const out: FormePosee[] = [];
  for (const { file, schema } of defs) {
    if (!brutParNom.has(file)) continue;
    coDescendre(schema, brutParNom.get(file), ({ noeuds, valeur, chemin }) => {
      if (!estObjet(valeur)) return;
      const concepts = new Set(noeuds.flatMap((n) => { const id = conceptDe(n); return id && clesCompatibles(n, valeur) ? [id] : []; }));
      if (!concepts.size) return;
      const path = chemin.map((k) => (typeof k === 'number' ? '[]' : `.${k}`)).join('').replace(/^\./, '');
      const cles = Object.keys(valeur).sort(parUnitesDeCode);
      for (const concept of concepts) out.push({ concept, dataset: file, path, cles });
    });
  }
  return out;
}
