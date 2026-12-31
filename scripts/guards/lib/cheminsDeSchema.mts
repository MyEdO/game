/**
 * CHEMINS DE SCHÉMA : les nœuds d'un schéma, chacun à son plus court chemin (`cheminsDeSchema`), et les chemins des
 * DOCUMENTS authorés avec ce qu'ils admettent (`cheminsDeDocument`). Seuls les defs (`SCHEMA_DEFS`,
 * `SCHEMA_DEFS_SCENES`) et la grammaire sont lus : ajouter une donnée conforme n'y change rien (#2995).
 *
 * POINTS CONJOINTS : les nœuds conjoints d'un même chemin, et d'eux seuls, sont UN point : ceux que la co-descente
 * ferme (`ouverts`) — côtés d'une intersection (`&0`/`&1` ne sont pas des positions de la donnée, `segmentDeCle`),
 * enveloppes, côtés d'un pipe —, puis, de proche en proche, les enfants de même segment de nœuds conjoints
 * (intersection implicite).
 *
 * CHEMINS DE DOCUMENT (`cheminsDeDocument`, plancher `FEUILLES_D_ID` de `occurrencesStock.mjs`) : chaque chemin de
 * schéma d'un document avec son ÉTAT (`admisDe`). Le chemin est `idDe` quand il porte une référence (`estFeuilleDId`,
 * `grammaire/ref.ts`) et qu'aucune alternative n'y admet une valeur libre, `ferme` quand il n'admet que des valeurs
 * closes (enum, littéral, nombre…), `libre` sinon. Le plancher cède sur tout chemin `idDe` qui ne l'est plus à la
 * tête, `ferme` compris.
 */
import { SCHEMA_DEFS } from '../../../src/data/schemas/_registry.generated';
import { SCHEMA_DEFS_SCENES } from '../../../src/data/schemas/_registry-scenes.generated';
import type { SchemaDef } from '../../../src/data/schemas/types';
import { declarationDEnfants, defDe, enfantsDe, ouverts, valeursAdmises } from '../../../src/data/schemas/grammaire/descente';
import { classeDeProduit } from '../../../src/data/schemas/grammaire/produits';
import { estFeuilleDId } from '../../../src/data/schemas/grammaire/ref';
import { parUnitesDeCode } from './lister.mjs';
import type { Site } from './stock.mjs';

const estNoeud = (x: unknown): x is object => typeof x === 'object' && x !== null && defDe(x) !== undefined;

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

/** Le SEGMENT d'une option d'union dans une clé : `''` pour une union imbriquée (repliée), `|<lazy>` pour
 *  une option `z.lazy`, `|disc=v1,v2` sous un discriminant, `|{a,b=v}` pour un objet et
 *  `|<type>` pour les autres options. */
export function nomDeBranche(union: unknown, option: unknown): string {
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
  return `|<${def?.type ?? '?'}>`;
}

/** Le segment de CLÉ d'un enfant de `parent` : le nom de branche d'une option d'union (`nomDeBranche`), `''` pour un
 *  côté d'intersection, nommé au chemin de l'intersection ; le segment de descente sinon. */
const segmentDeCle = (parent: unknown, e: { readonly noeud: unknown; readonly segment: string }): string =>
  e.segment.startsWith('|') ? nomDeBranche(parent, e.noeud) : e.segment.startsWith('&') ? '' : e.segment;

type Chemin = { readonly path: string; readonly cout: number };
const avant = (a: Chemin, b: Chemin): boolean => a.cout < b.cout || (a.cout === b.cout && a.path < b.path);

/** Le plus court chemin de chaque nœud de `schema` : segments NON vides comptés, puis ordre lexical. Un
 *  nœud déjà nommé ne se renomme pas, ce qui replie la récursion au premier `z.lazy`. */
export function cheminsDeSchema(schema: unknown): Map<object, Chemin> {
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
      const s = segmentDeCle(p.n, e);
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
export function pointsConjoints(chemins: ReadonlyMap<object, Chemin>): (n: object) => object {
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
          const s = segmentDeCle(m, e);
          if (s === '' || s.startsWith('|') || !estNoeud(e.noeud) || chemins.get(e.noeud)?.path !== path + s) continue;
          parSegment.set(s, [...(parSegment.get(s) ?? []), e.noeud]);
        }
      for (const [s, enfants] of parSegment) if (new Set(enfants.map(rep)).size > 1) change = fermer(enfants, path + s) || change;
    }
  }
  return rep;
}

/** Le chemin de schéma où `document()` pose l'enveloppe : l'entrée d'un document `entite`, sinon la racine. */
export const cheminDEnveloppe = (famille: SchemaDef['famille']): string => (famille === 'entite' ? '[]' : '');

/** Le NOM d'un schéma de document, `‹racine›#‹type›` : la racine et la famille, communes à ses documents, et la
 *  valeur unique du littéral `type` de son enveloppe (`cheminDEnveloppe`). Il ne dépend ni du nombre de ses documents
 *  ni de leurs fichiers ; un schéma sans racine ou famille commune, ou sans `type` unique, LÈVE. PURE. */
function nomDuDocument(documents: readonly SchemaDef[], chemins: ReadonlyMap<object, Chemin>): string {
  const fichiers = documents.map((x) => x.file).join(', ');
  const [racines, familles] = [new Set(documents.map((x) => x.root)), new Set(documents.map((x) => x.famille))];
  if (racines.size !== 1) throw new Error(`chemins de document : schéma de ${fichiers} sous plusieurs racines`);
  if (familles.size !== 1) throw new Error(`chemins de document : schéma de ${fichiers} sous plusieurs familles`);
  const enveloppe = cheminDEnveloppe([...familles][0]);
  const types = new Set([...chemins].flatMap(([n, { path }]) => (path === enveloppe ? [...(valeursAdmises(n).type ?? [])] : [])));
  if (types.size !== 1 || typeof [...types][0] !== 'string') throw new Error(`chemins de document : schéma de ${fichiers} sans \`type\` unique`);
  return `${[...racines][0]}#${[...types][0]}`;
}

/** Un schéma DISTINCT des `defs` : le nom de son document (`nomDuDocument`), sa famille et le plus court chemin de chacun
 *  de ses nœuds (`cheminsDeSchema`). */
export type SchemaNomme = { readonly fichier: string; readonly famille: SchemaDef['famille']; readonly chemins: Map<object, Chemin> };

/** Les schémas DISTINCTS des `defs`, chacun sous le nom de son document. PURE sur les defs. Lève sur deux schémas d'un
 *  même nom. */
export function schemasNommes(defs: readonly SchemaDef[]): SchemaNomme[] {
  const types = new Map<unknown, SchemaDef[]>();
  for (const d of defs) types.set(d.schema, [...(types.get(d.schema) ?? []), d]);
  const noms = new Map<string, readonly SchemaDef[]>();
  return [...types].map(([schema, documents]) => {
    const chemins = cheminsDeSchema(schema);
    const fichier = nomDuDocument(documents, chemins);
    const homonyme = noms.get(fichier);
    if (homonyme) throw new Error(`chemins de document : ${fichier} nomme deux schémas (${[...homonyme, ...documents].map((x) => x.file).join(', ')})`);
    noms.set(fichier, documents);
    return { fichier, famille: documents[0].famille, chemins };
  });
}

/** L'ÉTAT d'un chemin de schéma de document : `idDe` quand il porte une référence et qu'aucune de ses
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
      if (tour > 2 * composante.length + 1) throw new Error(`chemins de document : ${composante.length} nœuds récursifs sans point fixe`);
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
 * ouvre, sous le nom de son document, avec son état (`etatDuChemin`). PURE sur les defs, triés par document puis chemin.
 */
export function cheminsDeDocument(defs: readonly SchemaDef[] = [...SCHEMA_DEFS, ...SCHEMA_DEFS_SCENES]): CheminDeDocument[] {
  const out: CheminDeDocument[] = [];
  for (const { fichier, chemins } of schemasNommes(defs)) {
    const point = pointsConjoints(chemins);
    const parChemin = new Map<string, Map<object, unknown[]>>();
    for (const [n, { path }] of chemins)
      for (const e of enfantsDe(n)) {
        const s = segmentDeCle(n, e);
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
