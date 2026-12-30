/** Les entrées partielles, les poses et les mécaniques que les objets d'un document portent. */
import { z } from 'zod';
import { famillesConstruites } from '../../../src/data/schemas/grammaire/mecanique/familles';
import { conceptDe } from '../../../src/data/schemas/grammaire/concepts';
import { auPlusProcheAncetre, coDescendre, declarationDEnfants, defDe, descendre, enfantsDe } from '../../../src/data/schemas/grammaire/descente';
import { documentDeLEntreePartielle } from '../../../src/data/schemas/grammaire/document';
import { sourceHeritee } from '../../../src/data/schemas/grammaire/prose';
import type { SchemaDef } from '../../../src/data/schemas/types';
import { declarationDeRefTypee, type TypeEntite } from '../../../src/data/schemas/grammaire/ref';
import { parserSousCatalogue } from '../../../src/data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { CLES_IDENTITE, type IdConceptPose } from './structures-lexique.mjs';
import { estObjet } from '../../../src/lib/objet.mjs';

export type RefusDOp = 'op inconnue' | 'charge refusée';
type MecaniqueDuSite = 'op' | RefusDOp | 'condition' | 'condition refusée';

export type Obj = Record<string, unknown>;

/** Valeur d'identité d'un objet (première clé d'identité portant une chaîne non vide). */
export const identiteDe = (o: Obj): { cle: string; valeur: string } | null => {
  for (const k of CLES_IDENTITE) {
    const v = o[k];
    if (typeof v === 'string' && v.trim()) return { cle: k, valeur: v };
  }
  return null;
};

/**
 * Parcours de tout objet sous `racine`, avec le CHAMP porteur (clé du parent) et son chemin. Un objet
 * que `saute` retient n'est ni visité ni descendu — sauf `racine` elle-même. Le `of` d'un choix
 * `{pick, of}` (`parmi`, `grammaire/ref.ts`) est transparent : ses options gardent le champ du choix.
 */
export function parcourir(
  racine: unknown,
  visite: (o: Obj, champ: string, chemin: string, dansTableau: boolean) => void,
  saute: (o: Obj) => boolean = () => false,
) {
  const marche = (n: unknown, champ: string, chemin: string, dansTableau: boolean): void => {
    if (Array.isArray(n)) return void n.forEach((x) => marche(x, champ, chemin, true));
    if (!estObjet(n) || (n !== racine && saute(n))) return;
    visite(n, champ, chemin, dansTableau);
    for (const [k, v] of Object.entries(n)) marche(v, k === 'of' && 'pick' in n ? champ : k, chemin ? `${chemin}.${k}` : k, false);
  };
  marche(racine, '', '', false);
}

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
  bruts: ReadonlyMap<string, unknown>,
  defs: readonly { readonly file: string; readonly schema: unknown }[],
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
  for (const d of defs) {
    if (!bruts.has(d.file) || !embarqueUneEntreePartielle(d.schema)) continue;
    coDescendre(d.schema, bruts.get(d.file), (p) => {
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

/**
 * Le TYPE que nomme chaque valeur de `type` d'une référence TYPÉE déclarée par un schéma des defs (`branches` de
 * `declarationDeRefTypee`, `grammaire/ref.ts`) : une valeur hors `TYPES` y nomme le type de sa sous-liste. Une valeur qui
 * nommerait deux types LÈVE.
 */
export function typesDesRefsTypees(defs: readonly { readonly file: string; readonly schema: unknown }[]): Map<string, TypeEntite> {
  const types = new Map<string, TypeEntite>();
  for (const d of defs)
    descendre([d.schema], ({ noeud }) => {
      for (const [valeur, { type }] of Object.entries(declarationDeRefTypee(noeud)?.branches ?? {})) {
        const deja = types.get(valeur);
        if (deja !== undefined && deja !== type) throw new Error(`${d.file} — la valeur de type « ${valeur} » nomme deux types : ${deja}, ${type}.`);
        types.set(valeur, type);
      }
    });
  return types;
}

/**
 * Clés de niveau 1 PORTÉES par la donnée de chaque document, keyées par nom : celles de ses entrées de
 * racine (`clesNiveau1`) et celles de ses entrées partielles embarquées (`entreesPartiellesEmbarquees`).
 */
export function clesPortees(
  documents: readonly { readonly nom: string; readonly clesNiveau1: readonly { readonly cle: string }[] }[],
  reperes: ReadonlyMap<object, EntreePartielleEmbarquee>,
): Map<string, Set<string>> {
  const portees = new Map(documents.map((d) => [d.nom, new Set(d.clesNiveau1.map((k) => k.cle))]));
  for (const [objet, { document: cible }] of reperes) {
    if (!portees.has(cible)) portees.set(cible, new Set());
    for (const k of Object.keys(objet)) portees.get(cible)!.add(k);
  }
  return portees;
}

/** Les types de nœud dont l'enfant est une clé FACULTATIVE d'un objet. */
const CLES_FACULTATIVES: ReadonlySet<string> = new Set(['optional', 'default']);

/**
 * La valeur `valeur` tient-elle dans les CLÉS du nœud objet `noeud` : clés de la valeur ⊆ clés
 * déclarées, et clés requises ⊆ clés de la valeur. `ouverts` garde toutes les branches d'une union
 * non discriminée (`coDescendre`) : sans ce filtre, `{bonusOf}` recevrait les poses de `formule`.
 */
const clesCompatibles = (noeud: unknown, valeur: Obj): boolean => {
  if (defDe(noeud)?.type !== 'object') return true;
  const declarees = enfantsDe(noeud).flatMap((e) => (e.cle === undefined ? [] : [{ cle: e.cle, noeud: e.noeud }]));
  const noms = new Set(declarees.map((e) => e.cle));
  return Object.keys(valeur).every((k) => noms.has(k)) && declarees.every((e) => CLES_FACULTATIVES.has(defDe(e.noeud)?.type ?? '') || e.cle in valeur);
};

/**
 * Les POSES de grammaire de chaque objet de la donnée (`conceptDe`), lues sur les nœuds que la
 * co-descente de son document lui ouvre et dont il tient les clés (`clesCompatibles`). L'entrée
 * partielle embarquée est co-descendue par son hôte.
 */
export function posesDesObjets(defs: readonly SchemaDef[], brutParNom: ReadonlyMap<string, unknown>): WeakMap<object, Set<IdConceptPose>> {
  const poses = new WeakMap<object, Set<IdConceptPose>>();
  for (const d of defs) {
    if (!brutParNom.has(d.file)) continue;
    coDescendre(d.schema, brutParNom.get(d.file), ({ noeuds, valeur }) => {
      if (!estObjet(valeur)) return;
      const siennes = poses.get(valeur) ?? new Set<IdConceptPose>();
      for (const n of noeuds) {
        const id = conceptDe(n);
        if (id && clesCompatibles(n, valeur)) siennes.add(id);
      }
      poses.set(valeur, siennes);
    });
  }
  return poses;
}

/** Le nœud local ouvert par coDescendre porte la famille et juge son propre régime. */
export function mecaniquesDesObjets(defs: readonly SchemaDef[], brutParNom: ReadonlyMap<string, unknown>) {
  const mecaniques = new WeakMap<object, MecaniqueDuSite>();
  const corpsDesConditions = new Set(
    famillesConstruites().flatMap(({ condition }) => enfantsDe(condition).map(({ noeud }) => noeud)),
  );
  for (const { file, schema } of defs) {
    if (!brutParNom.has(file)) continue;
    coDescendre(schema, brutParNom.get(file), ({ noeuds, valeur }) => {
      if (!estObjet(valeur)) return;
      let refus: RefusDOp | undefined;
      let condition: 'condition' | 'condition refusée' | undefined;
      for (const noeud of noeuds) {
        if (!(noeud instanceof z.ZodType)) continue;
        const declaration = declarationDEnfants(noeud);
        if (declaration?.nature === 'payloads-op') {
          if (parserSousCatalogue(noeud, valeur, catalogueDuProcessus()).success) {
            mecaniques.set(valeur, 'op');
            return;
          }
          if (typeof valeur.op !== 'string' || declaration.choisir(valeur).length) refus = 'charge refusée';
          else refus ??= 'op inconnue';
        } else if (defDe(noeud)?.type === 'lazy' && enfantsDe(noeud).some((enfant) => corpsDesConditions.has(enfant.noeud))) {
          if (parserSousCatalogue(noeud, valeur, catalogueDuProcessus()).success) condition = 'condition';
          else condition ??= 'condition refusée';
        }
      }
      const mecanique = condition === 'condition' ? condition : refus ?? condition;
      if (mecanique) mecaniques.set(valeur, mecanique);
    });
  }
  return mecaniques;
}
