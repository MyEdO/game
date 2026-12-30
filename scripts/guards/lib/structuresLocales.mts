/**
 * STRUCTURES LOCALES (#1463) : la dette de STRUCTURE mesurée sur le SCHÉMA. Un site est un
 * nœud de schéma d'un document authoré, énuméré sans la donnée : ajouter une donnée conforme n'en crée
 * aucun (#2995). Seuls les defs (`SCHEMA_DEFS`, `SCHEMA_DEFS_SCENES`), la grammaire et `OP_DEFS` sont lus.
 *
 * Énumération : chaque schéma DISTINCT, sous le nom de son DOCUMENT (`nomDuDocument`), chaque nœud à son plus court
 * chemin de schéma (`cheminsDeSchema`). Sont des sites les nœuds
 * objets, les records et les nœuds non validants (`unknown`, `any`, `custom`) ; ne le sont pas la racine, l'entrée d'un
 * document `entite`, la rangée d'un document `config` à rangées (mono-table : la ligne d'un tableau racine sous une
 * autre enveloppe, #3012) et les objets d'enveloppe (`CLES_ENVELOPPE`) qu'y pose `document()`. Les sous-objets
 * d'une rangée restent des sites.
 *
 * Classes, jugées dans cet ordre (`classeDuNoeud`) :
 *   D5  nœud non validant ;
 *   A   STRUCTURE DU DOMAINE (`structureDuDomaine`, `grammaire/interne/domaine.ts`) : nœud de la grammaire admis au
 *       nœud, composé par un seul def par construction, avec sa raison et son ticket (#5630) ;
 *   G   nœud DE LA GRAMMAIRE (atteint par identité depuis un export de `grammaire/*` ou `OP_DEFS`, ou
 *       produit de fabrique) PARTAGÉ : composé par au moins deux schémas de def ou par une déclaration
 *       d'op ; un produit se juge sur sa CLASSE (fabrique, rôle, clés d'extra et leur empreinte) ;
 *   C   record ;
 *   G1  nœud de la grammaire composé par un seul def ;
 *   L   tout autre nœud objet.
 * Le STOCK (`STRUCTURES_LOCALES`, `horsStrateStock.mjs`) porte D5, G1 et L. G et C sont hors stock ; A, hors stock,
 * reste un site mesuré (`sitesDeStructure`), que la porte des comptes admet à la tête sauf s'il est au stock à la base
 * (`STRUCTURES_LOCALES.admis`, `occurrencesStock.mjs`).
 * La valeur d'un record se classe à son propre chemin (`{}`).
 *
 * CLÉ d'un site : `(nom du document, chemin de schéma normalisé)`. Une branche d'union se nomme par
 * les valeurs de son discriminant, les clés déclarées et les littéraux d'un objet, l'empreinte d'un record
 * ou le type des autres options. Une union imbriquée se replie dans sa mère, sauf sous une option `z.lazy`, nommée
 * `|<lazy>`. Deux nœuds d'un même type à la même clé LÈVENT (injectivité).
 *
 * POINT CONJOINT (`pointsConjoints`) : les nœuds qui jugent ensemble la MÊME valeur, comme la co-descente les
 * ferme (`ouverts`) — côtés d'une intersection (`&0`/`&1` ne sont pas des positions de la donnée, `segmentDeCle`),
 * enveloppes, côtés d'un pipe —, puis, de proche en proche, les enfants de même segment de nœuds conjoints
 * (intersection implicite). Un point est UN site, de la classe la plus lourde de ses nœuds objets ou non validants
 * (`D5` > `L` > `G1` > `A` > `G`), d'empreinte les champs fusionnés de ses objets. Quand le point ne porte que des
 * records, il prend leur classe la plus lourde (`G` > `C`). Le reste (`.*`) d'un objet conjoint
 * n'est pas un site quand son point est déjà `D5`, qu'un autre objet y ferme le reste (`catchall` `never`), ou que son
 * point est `G` : le reste d’un nœud partagé se compte dans le schéma de grammaire qui le déclare.
 * La porte `DETTE_OPS` mesure les écarts des opérations à leur déclaration.
 *
 * L'EMPREINTE d'un site (ses clés déclarées et le type zod de chaque enfant) vit dans la mesure, hors du
 * stock : la porte des comptes (`occurrencesStock.mjs`, `renommagesDeStructure`) apparie par elle un site
 * disparu et un site né d'un même document (`nomDuDocument`).
 *
 * CHEMINS DE DOCUMENT (`cheminsDeDocument`, plancher `FEUILLES_D_ID` de `occurrencesStock.mjs`) : chaque chemin de
 * schéma d'un document avec son ÉTAT (`admisDe`). Une branche de record y garde le nom stable `|<record>`, ce qui
 * permet de constater un relâchement à ce chemin quand son schéma change. Le chemin est `idDe`
 * quand il porte une référence (`estFeuilleDId`, `grammaire/ref.ts`) et qu'aucune alternative n'y admet une valeur
 * libre, `ferme` quand il n'admet que des valeurs closes (enum, littéral, nombre…), `libre` sinon. Le plancher cède sur
 * tout chemin `idDe` qui ne l'est plus à la tête, `ferme` compris.
 */
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SCHEMA_DEFS } from '../../../src/data/schemas/_registry.generated';
import { SCHEMA_DEFS_SCENES } from '../../../src/data/schemas/_registry-scenes.generated';
import type { SchemaDef } from '../../../src/data/schemas/types';
import { declarationDEnfants, defDe, descendre, enfantsDe, ouverts, valeursAdmises } from '../../../src/data/schemas/grammaire/descente';
import { CLES_ENVELOPPE } from '../../../src/data/schemas/grammaire/document';
import { famillesConstruites } from '../../../src/data/schemas/grammaire/mecanique/familles';
import { OP_DEFS } from '../../../src/data/schemas/grammaire/mecanique/opsRecursives';
import { classeDeProduit, empreinteDeNoeud } from '../../../src/data/schemas/grammaire/produits';
import { admissionAuDomaine } from '../../../src/data/schemas/grammaire/structuresDuDomaine';
import { estDocumentARangees } from './documentARangees.mts';
import { estFeuilleDId } from '../../../src/data/schemas/grammaire/ref';
import { estFichierVitest, estKitDeTest } from './fichierVitest.mjs';
import { estModule } from './importGraph.mjs';
import { listerArbre, parUnitesDeCode } from './lister.mjs';
import { empreinteDeChamps, STRUCTURES_LOCALES } from './occurrencesStock.mjs';
import { PORTEURS } from './porteursDesComptes.mjs';
import type { Site } from './stock.mjs';
import { DECROISSANT, type RegenerationDeStock } from './stockDeSites.mjs';

/** Les classes d'un nœud de site ; `D5`, `G1` et `L` sont au stock, `A` est un site admis hors stock. */
export type ClasseDeStructure = 'D5' | 'A' | 'G' | 'C' | 'G1' | 'L';

/** Un nœud de site, classé : le nom de son document (`nomDuDocument`), sa clé de schéma, sa classe et son empreinte. */
export interface NoeudDeStructure extends Readonly<Site>, ChampsDeStructure {
  readonly noeud: object;
}

/** Ce qu'un site de structure porte HORS de sa clé : sa classe et son empreinte. */
export type ChampsDeStructure = { readonly classe: ClasseDeStructure; readonly empreinte: string };
/** Un site du stock, tel que la mesure le rend : la forme de `sitesEnEntrees`, sa classe et son empreinte hors clé. */
export type SiteDeStructure = Site & ChampsDeStructure;

/** Les types de nœud non validants (D5). */
const NON_VALIDANTS: ReadonlySet<string> = new Set(['unknown', 'any', 'custom']);
/** Le POIDS d'une classe dans un point conjoint : la plus lourde fait la classe du site. */
const POIDS: Readonly<Record<ClasseDeStructure, number>> = { C: 0, G: 1, A: 2, G1: 3, L: 4, D5: 5 };
/** Les classes des sites mesurés : celles du stock, et `A`. */
const DE_SITE: ReadonlySet<ClasseDeStructure> = new Set(['D5', 'A', 'G1', 'L']);

const estNoeud = (x: unknown): x is object => typeof x === 'object' && x !== null && defDe(x) !== undefined;

/** Les nœuds atteints depuis `racines` (`descendre`), racines comprises. */
function atteints(racines: readonly unknown[]): Set<object> {
  const vus = new Set<object>();
  descendre(racines, ({ noeud }) => {
    vus.add(noeud);
  });
  return vus;
}

/** `noeud` ouvert de ses enveloppes à un enfant (`optional`, `default`, `lazy`…) jusqu'à un objet, une
 *  union, un record ou une liste. */
function ouvert(noeud: unknown): unknown {
  const vus = new Set<unknown>();
  for (let x = noeud; ; ) {
    if (vus.has(x)) return x;
    vus.add(x);
    const def = defDe(x);
    if (!def || ['object', 'union', 'record', 'array'].includes(def.type)) return x;
    const dedans = enfantsDe(x).filter((e) => e.segment === '');
    if (dedans.length !== 1) return x;
    x = dedans[0].noeud;
  }
}

type NomDuRecord = (noeud: unknown) => string;
const nomDuRecordDeStructure: NomDuRecord = (n) => `|<${encodeURIComponent(JSON.stringify(empreinteDeNoeud(n)))}>`;
const nomDuRecordDeDocument: NomDuRecord = () => '|<record>';

/** Le SEGMENT d'une option d'union dans une clé : `''` pour une union imbriquée (repliée), `|<lazy>` pour
 *  une option `z.lazy`, `|disc=v1,v2` sous un discriminant, `|{a,b=v}` pour un objet, le nom du record
 *  pour un record et `|<type>` pour les autres options. */
export function nomDeBranche(union: unknown, option: unknown, nomDuRecord: NomDuRecord = nomDuRecordDeStructure): string {
  if (defDe(option)?.type === 'lazy') return '|<lazy>';
  const o = ouvert(option);
  const def = defDe(o);
  if (def?.type === 'union') return '';
  const discriminant = defDe(union)?.discriminator as string | undefined;
  if (discriminant) {
    const v = valeursAdmises(option)[discriminant];
    return `|${discriminant}=${v ? [...v].map(String).sort().join(',') : '?'}`;
  }
  if (def?.type === 'object') {
    const pv = valeursAdmises(o);
    const cles = enfantsDe(o).flatMap((e) => (e.cle === undefined ? [] : [e.cle])).sort();
    return `|{${cles.map((k) => (pv[k] ? `${k}=${[...pv[k]].map(String).sort().join('/')}` : k)).join(',')}}`;
  }
  if (def?.type === 'record') return nomDuRecord(o);
  return `|<${def?.type ?? '?'}>`;
}

/** Le segment de CLÉ d'un enfant de `parent` : le nom de branche d'une option d'union (`nomDeBranche`), `''` pour un
 *  côté d'intersection, nommé au chemin de l'intersection ; le segment de descente sinon. */
const segmentDeCle = (parent: unknown, e: { readonly noeud: unknown; readonly segment: string }, nomDuRecord: NomDuRecord): string =>
  e.segment.startsWith('|') ? nomDeBranche(parent, e.noeud, nomDuRecord) : e.segment.startsWith('&') ? '' : e.segment;

type Chemin = { readonly path: string; readonly cout: number };
const avant = (a: Chemin, b: Chemin): boolean => a.cout < b.cout || (a.cout === b.cout && a.path < b.path);

/** Le plus court chemin de chaque nœud de `schema` : segments NON vides comptés, puis ordre lexical. Un
 *  nœud déjà nommé ne se renomme pas, ce qui replie la récursion au premier `z.lazy`. */
export function cheminsDeSchema(schema: unknown, nomDuRecord: NomDuRecord = nomDuRecordDeStructure): Map<object, Chemin> {
  const meilleurs = new Map<object, Chemin>();
  const tas: (Chemin & { readonly n: unknown })[] = [];
  const echanger = (i: number, j: number): void => { [tas[i], tas[j]] = [tas[j], tas[i]]; };
  const pousser = (x: (typeof tas)[number]): void => {
    tas.push(x);
    for (let i = tas.length - 1; i > 0; ) {
      const p = (i - 1) >> 1;
      if (!avant(tas[i], tas[p])) break;
      echanger(i, p);
      i = p;
    }
  };
  const tirer = (): (typeof tas)[number] => {
    const haut = tas[0];
    const dernier = tas.pop()!;
    if (tas.length) {
      tas[0] = dernier;
      for (let i = 0; ; ) {
        const [g, d] = [2 * i + 1, 2 * i + 2];
        let m = i;
        if (g < tas.length && avant(tas[g], tas[m])) m = g;
        if (d < tas.length && avant(tas[d], tas[m])) m = d;
        if (m === i) break;
        echanger(i, m);
        i = m;
      }
    }
    return haut;
  };
  pousser({ n: schema, path: '', cout: 0 });
  while (tas.length) {
    const p = tirer();
    if (!estNoeud(p.n) || meilleurs.has(p.n)) continue;
    meilleurs.set(p.n, { path: p.path, cout: p.cout });
    for (const e of enfantsDe(p.n)) {
      if (meilleurs.has(e.noeud as object)) continue;
      const s = segmentDeCle(p.n, e, nomDuRecord);
      pousser({ n: e.noeud, path: p.path + s, cout: p.cout + (s === '' ? 0 : 1) });
    }
  }
  return meilleurs;
}

/**
 * Les POINTS CONJOINTS des nœuds de `chemins` : le représentant du point de chaque nœud. Un point part de la
 * fermeture d'une intersection ou d'un pipe par la co-descente (`ouverts`), restreinte à son chemin (une branche d'union
 * est une alternative, à son propre chemin) ; puis les enfants de même segment de nœuds d'un même point y forment un
 * point, fermé de même. Les autres nœuds restent seuls à leur point. PURE.
 */
export function pointsConjoints(chemins: ReadonlyMap<object, Chemin>, nomDuRecord: NomDuRecord = nomDuRecordDeStructure): (n: object) => object {
  const parent = new Map<object, object>();
  const rep = (n: object): object => {
    let r = n;
    while (parent.has(r)) r = parent.get(r)!;
    return r;
  };
  const unir = (a: object, b: object): boolean => {
    const [ra, rb] = [rep(a), rep(b)];
    if (ra !== rb) parent.set(rb, ra);
    return ra !== rb;
  };
  const fermer = (racines: readonly object[], path: string): boolean =>
    ouverts(racines)
      .filter((m): m is object => estNoeud(m) && chemins.get(m)?.path === path)
      .concat(racines.slice(1))
      .reduce((change, m) => unir(racines[0], m) || change, false);
  for (const [n, { path }] of chemins) {
    const type = defDe(n)!.type;
    if (type === 'intersection' || type === 'pipe') fermer([n], path);
  }
  for (let change = true; change; ) {
    change = false;
    const membres = new Map<object, object[]>();
    for (const n of chemins.keys()) membres.set(rep(n), [...(membres.get(rep(n)) ?? []), n]);
    for (const [r, point] of membres) {
      if (point.length < 2) continue;
      const path = chemins.get(r)!.path;
      const parSegment = new Map<string, object[]>();
      for (const m of point)
        for (const e of enfantsDe(m)) {
          const s = segmentDeCle(m, e, nomDuRecord);
          if (s === '' || s.startsWith('|') || !estNoeud(e.noeud) || chemins.get(e.noeud)?.path !== path + s) continue;
          parSegment.set(s, [...(parSegment.get(s) ?? []), e.noeud]);
        }
      for (const [s, enfants] of parSegment) if (new Set(enfants.map(rep)).size > 1) change = fermer(enfants, path + s) || change;
    }
  }
  return rep;
}

/** L'EMPREINTE d'un site : `clé:type` de chaque enfant d'un objet, triés ; le type d'un nœud non validant. */
export function empreinteDeSite(noeud: unknown): string {
  const def = defDe(noeud);
  if (def?.type !== 'object') return def?.type ?? '';
  return empreinteDeChamps(enfantsDe(noeud).map((e) => [e.segment.slice(1), defDe(e.noeud)?.type ?? '']));
}

/** L'EMPREINTE d'un point conjoint (`empreinteDeChamps`) : les champs fusionnés de ses objets, une clé portée par
 *  plusieurs au type `intersection` ; sans objet, celle de son premier nœud (`empreinteDeSite`). */
function empreinteConjointe(noeuds: readonly object[]): string {
  const objets = noeuds.filter((n) => defDe(n)?.type === 'object');
  if (!objets.length) return empreinteDeSite(noeuds[0]);
  const types = new Map<string, Set<string>>();
  for (const o of objets) for (const e of enfantsDe(o)) types.set(e.segment.slice(1), (types.get(e.segment.slice(1)) ?? new Set()).add(defDe(e.noeud)?.type ?? ''));
  return empreinteDeChamps([...types].map(([cle, t]) => [cle, t.size === 1 ? [...t][0] : 'intersection']));
}

/** Les exports zod des modules exécutables de `grammaire/`, hors déclarations et instruments de test. Un module à la fois :
 *  demandé de front sous deux adresses, `file://` ici et `/src/` chez son voisin, Vite l'exécute deux fois (`fetchModule`
 *  rend `invalidate` aux deux, `getModuleInformation` du lanceur) et ses poses de concept lèvent (#7999). */
const GRAMMAIRE = fileURLToPath(new URL('../../../src/data/schemas/grammaire/', import.meta.url));
const CHARGEURS_DE_GRAMMAIRE = listerArbre(GRAMMAIRE, { filtre: (f) => estModule(f) && !/\.d\.[cm]?ts$/.test(f) && !estFichierVitest(f) && !estKitDeTest(f) })
  .map((f) => async () => Object.values(await import(pathToFileURL(join(GRAMMAIRE, f)).href) as Record<string, unknown>));
const EXPORTS_DE_GRAMMAIRE: unknown[] = [];
for (const charger of CHARGEURS_DE_GRAMMAIRE) EXPORTS_DE_GRAMMAIRE.push(...(await charger()).filter(estNoeud));

/** Le chemin de schéma où `document()` pose l'enveloppe : l'entrée d'un document `entite`, sinon la racine. */
const cheminDEnveloppe = (famille: SchemaDef['famille']): string => (famille === 'entite' ? '[]' : '');

/** Le chemin de schéma des RANGÉES d'un document `config` à rangées (`options.rangee`, corps `corps.rangees` de
 *  `document()`), `null` pour tout autre schéma : la rangée d'un document mono-table est son ENTRÉE, comme la ligne
 *  d'un tableau racine (#3012). PURE. */
const cheminDesRangees = (schema: unknown, famille: SchemaDef['famille']): string | null =>
  estDocumentARangees(schema, famille) ? '.entries[]' : null;

/** La position d'un chemin qui n'est pas un site : racine, entrée d'un document `entite`, rangée d'un document
 *  mono-table (`cheminDesRangees`), objet d'enveloppe. */
function horsSite(path: string, famille: SchemaDef['famille'], rangees: string | null): boolean {
  const entree = cheminDEnveloppe(famille);
  if (path === '' || path === entree || path === rangees) return true;
  const m = /^\.([A-Za-z]+)(\[\])?$/.exec(path.slice(entree.length));
  return path.startsWith(entree) && m !== null && (CLES_ENVELOPPE as readonly string[]).includes(m[1]);
}

/** La CLASSE d'un produit de fabrique, clé de son partage. */
const classeDeFabrique = (noeud: unknown): string | undefined => {
  const p = classeDeProduit(noeud);
  return p && `${p.fabrique}:${p.role}:${JSON.stringify(p.clesDExtra)}`;
};

/** Le NOM d'un schéma de document, `‹racine›#‹type›` : la racine et la famille, communes à ses documents, et la
 *  valeur unique du littéral `type` de son enveloppe (`cheminDEnveloppe`). Il ne dépend ni du nombre de ses documents
 *  ni de leurs fichiers ; un schéma sans racine ou famille commune, ou sans `type` unique, LÈVE. PURE. */
function nomDuDocument(documents: readonly SchemaDef[], chemins: ReadonlyMap<object, Chemin>): string {
  const fichiers = documents.map((x) => x.file).join(', ');
  const [racines, familles] = [new Set(documents.map((x) => x.root)), new Set(documents.map((x) => x.famille))];
  if (racines.size !== 1) throw new Error(`structures locales : schéma de ${fichiers} sous plusieurs racines`);
  if (familles.size !== 1) throw new Error(`structures locales : schéma de ${fichiers} sous plusieurs familles`);
  const enveloppe = cheminDEnveloppe([...familles][0]);
  const types = new Set([...chemins].flatMap(([n, { path }]) => (path === enveloppe ? [...(valeursAdmises(n).type ?? [])] : [])));
  if (types.size !== 1 || typeof [...types][0] !== 'string') throw new Error(`structures locales : schéma de ${fichiers} sans \`type\` unique`);
  return `${[...racines][0]}#${[...types][0]}`;
}

/** Un schéma DISTINCT des `defs` : le nom de son document (`nomDuDocument`), sa famille et le plus court chemin de chacun
 *  de ses nœuds (`cheminsDeSchema`). */
type SchemaNomme = { readonly fichier: string; readonly schema: unknown; readonly famille: SchemaDef['famille']; readonly rangees: string | null; readonly chemins: Map<object, Chemin> };

/** Les schémas DISTINCTS des `defs`, chacun sous le nom de son document. PURE sur les defs. Lève sur deux schémas d'un
 *  même nom. */
function schemasNommes(defs: readonly SchemaDef[], nomDuRecord: NomDuRecord = nomDuRecordDeStructure): SchemaNomme[] {
  const types = new Map<unknown, SchemaDef[]>();
  for (const d of defs) types.set(d.schema, [...(types.get(d.schema) ?? []), d]);
  const noms = new Map<string, readonly SchemaDef[]>();
  return [...types].map(([schema, documents]) => {
    const chemins = cheminsDeSchema(schema, nomDuRecord);
    const fichier = nomDuDocument(documents, chemins);
    const homonyme = noms.get(fichier);
    if (homonyme) throw new Error(`structures locales : ${fichier} nomme deux schémas (${[...homonyme, ...documents].map((x) => x.file).join(', ')})`);
    noms.set(fichier, documents);
    return { fichier, schema, famille: documents[0].famille, rangees: cheminDesRangees(schema, documents[0].famille), chemins };
  });
}

/**
 * Les nœuds de site des `defs`, classés, dans l'ordre des defs puis des clés. PURE sur les defs : aucune
 * donnée n'est lue. Lève sur deux nœuds d'un même type à la même clé.
 */
export function noeudsDeStructure(defs: readonly SchemaDef[] = [...SCHEMA_DEFS, ...SCHEMA_DEFS_SCENES]): NoeudDeStructure[] {
  const nommes = schemasNommes(defs);
  const grammaire = atteints([...EXPORTS_DE_GRAMMAIRE, ...Object.values(OP_DEFS)]);
  const payloads = atteints(famillesConstruites().flatMap((f) => Object.values(f.opDefs)));
  const composeurs = new Map<object, Set<unknown>>();
  for (const { schema } of nommes) for (const n of atteints([schema])) composeurs.set(n, (composeurs.get(n) ?? new Set()).add(schema));
  const parClasse = new Map<string, Set<unknown>>();
  for (const [n, c] of composeurs) {
    const k = classeDeFabrique(n);
    if (k !== undefined) parClasse.set(k, new Set([...(parClasse.get(k) ?? []), ...c]));
  }
  const classesDOp = new Set([...payloads].map(classeDeFabrique).filter((k) => k !== undefined));
  const classe = (n: object): ClasseDeStructure => {
    const type = defDe(n)!.type;
    if (NON_VALIDANTS.has(type)) return 'D5';
    if (admissionAuDomaine(n)) return 'A';
    const fabrique = classeDeFabrique(n);
    const deGrammaire = fabrique !== undefined || grammaire.has(n);
    if (deGrammaire) {
      const partage = fabrique !== undefined
        ? (parClasse.get(fabrique)?.size ?? 0) >= 2 || classesDOp.has(fabrique)
        : (composeurs.get(n)?.size ?? 0) >= 2 || payloads.has(n);
      if (partage) return 'G';
    }
    if (type === 'record') return 'C';
    return deGrammaire ? 'G1' : 'L';
  };
  /** La classe d'un point : la plus lourde de ses nœuds (`POIDS`). */
  const classeDuPoint = (noeuds: readonly object[]): ClasseDeStructure => noeuds.map(classe).reduce((a, b) => (POIDS[b] > POIDS[a] ? b : a));
  const estDeSite = (n: object): boolean => {
    const type = defDe(n)!.type;
    return type === 'object' || type === 'record' || NON_VALIDANTS.has(type);
  };
  const out: NoeudDeStructure[] = [];
  for (const { fichier, famille, rangees, chemins } of nommes) {
    const point = pointsConjoints(chemins);
    const membres = new Map<object, object[]>();
    /** Les objets dont chaque nœud est le reste : une fabrique en partage un entre ses produits. */
    const parentsDuReste = new Map<object, object[]>();
    for (const n of chemins.keys()) {
      if (estDeSite(n)) membres.set(point(n), [...(membres.get(point(n)) ?? []), n]);
      for (const e of enfantsDe(n)) if (e.segment === '.*' && estNoeud(e.noeud)) parentsDuReste.set(e.noeud, [...(parentsDuReste.get(e.noeud) ?? []), n]);
    }
    /** Le point est-il D5 ou G, ou un de ses objets ferme-t-il le reste (`catchall` `never`) ? */
    const resteJuge = (p: readonly object[]): boolean =>
      ['D5', 'G'].includes(classeDuPoint(p)) || p.some((m) => defDe(enfantsDe(m).find((e) => e.segment === '.*')?.noeud)?.type === 'never');
    const parCle = new Map<string, object>();
    for (const [r, membresDuPoint] of membres) {
      const objetsOuNonValidants = membresDuPoint.filter((n) => defDe(n)!.type !== 'record');
      const noeuds = objetsOuNonValidants.length > 0 ? objetsOuNonValidants : membresDuPoint;
      const { path } = chemins.get(noeuds[0])!;
      if (horsSite(path, famille, rangees)) continue;
      const porteur = noeuds.flatMap((n) => parentsDuReste.get(n) ?? []).find((p) => `${chemins.get(p)?.path}.*` === path);
      if (porteur !== undefined && resteJuge(membres.get(point(porteur)) ?? [])) continue;
      const deja = parCle.get(path);
      if (deja !== undefined && deja !== r) throw new Error(`structures locales : deux nœuds à la même clé ${fichier} :: ${path}`);
      parCle.set(path, r);
      out.push(noeuds.length === 1
        ? { fichier, ref: path, noeud: noeuds[0], classe: classe(noeuds[0]), empreinte: empreinteDeSite(noeuds[0]) }
        : { fichier, ref: path, noeud: noeuds[0], classe: classeDuPoint(noeuds), empreinte: empreinteConjointe(noeuds) });
    }
  }
  return out.sort((a, b) => parUnitesDeCode(a.fichier, b.fichier) || parUnitesDeCode(a.ref, b.ref));
}

/** L'ÉTAT d'un chemin de schéma de document (`classeDuNoeud`) : `idDe` quand il porte une référence et qu'aucune de ses
 *  alternatives n'admet une valeur libre ; `ferme` quand il n'admet que des valeurs closes ; `libre` sinon. */
export type EtatDeChemin = 'idDe' | 'ferme' | 'libre';
/** Un CHEMIN de schéma de document : le nom du document, son chemin de schéma, et son état. */
export type CheminDeDocument = Site & { readonly etat: EtatDeChemin };

/** Ce qu'un nœud admet : une RÉFÉRENCE (`ref`), des valeurs CLOSES seules (`clos`), ou une valeur LIBRE (`libre`). */
type Admis = 'ref' | 'clos' | 'libre';
/** Les types zod d'une valeur CLOSE : aucune chaîne libre ni structure n'y entre. */
const FERMES: ReadonlySet<string> = new Set(['enum', 'literal', 'number', 'int', 'boolean', 'null', 'undefined', 'nan', 'bigint', 'date', 'void', 'never']);
/** Les enveloppes qui admettent ce qu'admet leur nœud intérieur. */
const ENVELOPPES: ReadonlySet<string> = new Set(['optional', 'nullable', 'default', 'prefault', 'readonly', 'nonoptional', 'lazy']);
const RANG: Readonly<Record<Admis, number>> = { clos: 0, ref: 1, libre: 2 };
/** Des ALTERNATIVES : la plus large l'emporte (`libre` > `ref` > `clos`), `clos` sans alternative. */
const auMoins = (admis: readonly Admis[]): Admis => admis.reduce<Admis>((a, b) => (RANG[b] > RANG[a] ? b : a), 'clos');
/** Des contraintes CONJOINTES (pipe, intersection) : une référence suffit, puis une valeur close. */
const auPlus = (admis: readonly Admis[]): Admis => (admis.includes('ref') ? 'ref' : admis.includes('clos') ? 'clos' : 'libre');

const enfantsAuSegment = (n: unknown, garde: (segment: string) => boolean): unknown[] =>
  enfantsDe(n).filter((e) => garde(e.segment)).map((e) => e.noeud);

/**
 * Ce qu'admet `n` (`Admis`). LIBRE : chaîne hors feuille `idDe`, nœud non validant, `transform` hors d'un pipe, `catch`,
 * record, objet dont l'`id` n'est pas une référence, ou est une référence emboîtée (porteur), objet sans `id` dont un
 * champ n'est pas clos (hors tirage `pick`, `grammaire/ref.ts`), liste ou ensemble dont un élément admet une valeur
 * libre, pipe dont l'ENTRÉE est un `transform` (`z.preprocess`). Un pipe dont la SORTIE est un `transform` admet ce qu'admet son entrée. Une récursion
 * (`z.lazy`) se résout par composante fortement connexe (`resoudre`).
 */
function admisDe(n: unknown): Admis {
  if (!defDe(n)) return 'libre';
  if (estFeuilleDId(n)) return 'ref';
  return ADMIS.get(n as object) ?? resoudre(n as object);
}

/** `admisDe` des nœuds résolus. */
const ADMIS = new WeakMap<object, Admis>();

/** Un nœud qu'`admisDe` n'a pas encore résolu. */
const aResoudre = (n: unknown): n is object => defDe(n) !== undefined && !estFeuilleDId(n) && !ADMIS.has(n as object);

/**
 * Résout `racine` et les nœuds non résolus qu'elle lit (`admisSansMemoire`), par composante fortement connexe (Tarjan),
 * chaque composante après celles qu'elle lit, en un passage par nœud hors cycle. Une composante cyclique part de `clos`
 * pour chacun de ses nœuds (un nœud en cours de descente n'ajoute rien) et se réévalue jusqu'au point fixe ; une
 * composante qui n'en atteint pas LÈVE.
 */
function resoudre(racine: object): Admis {
  const lus = new Map<object, readonly unknown[]>();
  const lusPar = (n: object): readonly unknown[] => {
    const connus = lus.get(n);
    if (connus) return connus;
    const vus: unknown[] = [];
    admisSansMemoire(n, defDe(n)!, (m) => (vus.push(m), 'clos'));
    lus.set(n, vus);
    return vus;
  };
  const evaluer = (composante: readonly object[]): void => {
    const [seul] = composante;
    if (composante.length === 1 && !lusPar(seul).includes(seul)) {
      ADMIS.set(seul, admisSansMemoire(seul, defDe(seul)!, admisDe));
      return;
    }
    const valeurs = new Map<unknown, Admis>(composante.map((n) => [n, 'clos']));
    const de = (m: unknown): Admis => valeurs.get(m) ?? admisDe(m);
    for (let tour = 0, change = true; change; tour += 1) {
      if (tour > 2 * composante.length + 1) throw new Error(`structures locales : ${composante.length} nœuds récursifs sans point fixe`);
      change = false;
      for (const n of composante) {
        const v = admisSansMemoire(n, defDe(n)!, de);
        if (v === valeurs.get(n)) continue;
        valeurs.set(n, v);
        change = true;
      }
    }
    for (const [n, v] of valeurs) ADMIS.set(n as object, v);
  };
  const rang = new Map<object, number>();
  const bas = new Map<object, number>();
  const pile: object[] = [];
  const surPile = new Set<object>();
  const visiter = (n: object): void => {
    rang.set(n, rang.size);
    bas.set(n, rang.get(n)!);
    pile.push(n);
    surPile.add(n);
    for (const m of lusPar(n)) {
      if (!aResoudre(m)) continue;
      if (!rang.has(m)) {
        visiter(m);
        bas.set(n, Math.min(bas.get(n)!, bas.get(m)!));
      } else if (surPile.has(m)) bas.set(n, Math.min(bas.get(n)!, rang.get(m)!));
    }
    if (bas.get(n) !== rang.get(n)) return;
    const composante: object[] = [];
    for (let m: object | undefined; m !== n; ) {
      m = pile.pop()!;
      surPile.delete(m);
      composante.push(m);
    }
    evaluer(composante);
  };
  visiter(racine);
  return ADMIS.get(racine)!;
}

/** Si `n`, à travers enveloppes, alternatives et entrée de pipe, admet un objet : un `id` qui l'atteint est une
 *  référence EMBOÎTÉE, son objet la porte. */
function atteintObjet(n: unknown): boolean {
  const type = defDe(n)?.type;
  if (type === 'object') return true;
  if (type !== undefined && ENVELOPPES.has(type)) return enfantsAuSegment(n, (s) => s === '').some(atteintObjet);
  if (type === 'union') return enfantsAuSegment(n, (s) => s.startsWith('|')).some(atteintObjet);
  if (type === 'pipe') return enfantsAuSegment(n, (s) => s === '').slice(0, 1).some(atteintObjet);
  return false;
}

/** Ce qu'admet `n` selon son type, ses enfants lus par `de`. */
function admisSansMemoire(n: unknown, def: NonNullable<ReturnType<typeof defDe>>, de: (m: unknown) => Admis): Admis {
  const declares = declarationDEnfants(n);
  if (declares) return auMoins(declares.enfants.map((e) => de(e.noeud)));
  const type = def.type;
  if (FERMES.has(type)) return 'clos';
  if (ENVELOPPES.has(type)) return auMoins(enfantsAuSegment(n, (s) => s === '').map(de));
  if (type === 'union') return auMoins(enfantsAuSegment(n, (s) => s.startsWith('|')).map(de));
  if (type === 'intersection') return auPlus(enfantsAuSegment(n, (s) => s.startsWith('&')).map(de));
  if (type === 'pipe') {
    const [entree, sortie] = enfantsAuSegment(n, (s) => s === '');
    if (defDe(entree)?.type === 'transform') return 'libre';
    return defDe(sortie)?.type === 'transform' ? de(entree) : auPlus([de(entree), de(sortie)]);
  }
  if (type === 'object') {
    const id = enfantsDe(n).find((e) => e.cle === 'id');
    if (id !== undefined) return de(id.noeud) === 'ref' && !atteintObjet(id.noeud) ? 'ref' : 'libre';
    const champs = enfantsAuSegment(n, (s) => s.startsWith('.')).map(de);
    if (classeDeProduit(n)?.fabrique === 'pick') return auMoins(champs);
    return champs.every((a) => a === 'clos') ? 'clos' : 'libre';
  }
  if (type === 'array' || type === 'tuple') return auMoins(enfantsAuSegment(n, (s) => s.startsWith('[')).map(de));
  if (type === 'set') return auMoins(enfantsAuSegment(n, (s) => s === '{}').map(de));
  return 'libre';
}

const ETAT_DE: Readonly<Record<Admis, EtatDeChemin>> = { ref: 'idDe', clos: 'ferme', libre: 'libre' };
/** L'état (`EtatDeChemin`) des nœuds d'un chemin, par point conjoint de leur parent : conjoints dans un point
 *  (`auPlus`), alternatives d'un point à l'autre (`auMoins`). */
const etatDuChemin = (parPoint: Iterable<readonly unknown[]>): EtatDeChemin =>
  ETAT_DE[auMoins([...parPoint].map((noeuds) => auPlus(noeuds.map((n) => admisDe(n)))))];

/**
 * Les CHEMINS de schéma de document des `defs` (#3021) : chaque chemin qu'une arête d'un nœud nommé (`cheminsDeSchema`)
 * ouvre, sous le nom de son document, avec son état (`etatDuChemin`). La branche d'un record conserve le nom stable
 * `|<record>`. PURE sur les defs, triés par document puis chemin.
 */
export function cheminsDeDocument(defs: readonly SchemaDef[] = [...SCHEMA_DEFS, ...SCHEMA_DEFS_SCENES]): CheminDeDocument[] {
  const out: CheminDeDocument[] = [];
  for (const { fichier, chemins } of schemasNommes(defs, nomDuRecordDeDocument)) {
    const point = pointsConjoints(chemins, nomDuRecordDeDocument);
    const parChemin = new Map<string, Map<object, unknown[]>>();
    for (const [n, { path }] of chemins)
      for (const e of enfantsDe(n)) {
        const s = segmentDeCle(n, e, nomDuRecordDeDocument);
        if (s === '') continue;
        const ref = path + s;
        const parPoint = parChemin.get(ref) ?? new Map<object, unknown[]>();
        parPoint.set(point(n), [...(parPoint.get(point(n)) ?? []), e.noeud]);
        parChemin.set(ref, parPoint);
      }
    for (const [ref, parPoint] of parChemin) out.push({ fichier, ref, etat: etatDuChemin(parPoint.values()) });
  }
  return out.sort((a, b) => parUnitesDeCode(a.fichier, b.fichier) || parUnitesDeCode(a.ref, b.ref));
}

/** Les sites des structures locales : D5, G1 et L, ceux du stock, et A, admis hors stock (`STRUCTURES_LOCALES.admis`),
 *  avec classe et empreinte. */
export const sitesDeStructure = (noeuds: readonly NoeudDeStructure[] = noeudsDeStructure()): SiteDeStructure[] =>
  noeuds.filter((n) => DE_SITE.has(n.classe)).map(({ fichier, ref, classe, empreinte }) => ({ fichier, ref, classe, empreinte }));

/** Le MOTIF du stock, dernière phrase du refus de sa régénération. */
export const MOTIF_STRUCTURES_LOCALES =
  'Une structure neuve compose un nœud PARTAGÉ de la grammaire (`src/data/schemas/grammaire/`) : elle ne s’inscrit pas ici.';

/** La RÉGÉNÉRATION du stock (`PORTEURS.STRUCTURES_LOCALES`), sites non admis sans classe ni empreinte. Commande :
 *  `npx tsx scripts/guards/lib/regenStock.mts scripts/guards/lib/structuresLocales.mts [--check]`. */
export const regenerations = (noeuds: readonly NoeudDeStructure[] = noeudsDeStructure()): RegenerationDeStock[] => [{
  chemin: fileURLToPath(new URL(`../../../${PORTEURS.STRUCTURES_LOCALES}`, import.meta.url)),
  politique: DECROISSANT,
  collections: [{ nom: 'STRUCTURES_LOCALES', sites: sitesDeStructure(noeuds).filter((s) => !STRUCTURES_LOCALES.admis(s)).map(({ fichier, ref }) => ({ fichier, ref })), motif: MOTIF_STRUCTURES_LOCALES }],
}];
