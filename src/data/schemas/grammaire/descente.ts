// CLASSEMENT DU DÉTECTEUR (#2969) : ce module voyage avec le détecteur de la porte des comptes (`scripts/guards/lib/corpusDesComptes.mts`).
// DESCENTE d'un schéma zod composé — la seule lecture de la forme d'un nœud (`defDe`), de ses
// enfants (`enfantsDe`, par les champs de `CHAMPS_D_ENFANTS`), du parcours de son arbre (`descendre`)
// et de la CO-DESCENTE d'une donnée avec son schéma (`ouverts`, `pasDeDonnee`, `coDescendre`, #1463).
//
// Invariant : `enfantsDe` rend chaque enfant que le parse EXÉCUTE, et un `z.lazy` y descend
// par l'instance que le parse exécute (`_zod.innerType`, `$ZodLazy` de `zod/v4/core`).
// Hors de ce module, un `_zod.def` ou un champ de `CHAMPS_D_ENFANTS` ne se lit pas à la main : garde
// `scripts/guards/lib/lectureDefZod.mjs`.

/** Forme d'un nœud zod telle qu'elle se lit sur `_zod.def`. */
export type DefZod = {
  type: string;
  shape?: Record<string, unknown>;
  catchall?: unknown;
  element?: unknown;
  options?: unknown[];
  innerType?: unknown;
  in?: unknown;
  out?: unknown;
  left?: unknown;
  right?: unknown;
  values?: unknown;
  entries?: Record<string, unknown>;
  items?: unknown[];
  rest?: unknown;
  keyType?: unknown;
  valueType?: unknown;
  /** D'un record de `z.partialRecord`. */
  partial?: boolean;
  checks?: readonly unknown[];
  /** Champ discriminant d'une `z.discriminatedUnion`. */
  discriminator?: string;
  /** D'un contrôle de `checks` : son genre (`greater_than`, `less_than`…) et, d'une borne, si elle est incluse. */
  check?: string;
  inclusive?: boolean;
};

type Noeud = {
  _zod?: { def?: DefZod; innerType?: unknown };
  def?: DefZod;
  meta?: () => { readonly retientBrancheDeLUnion?: (branche: unknown, valeur: unknown) => boolean } | undefined;
};

/** Définition zod d'un nœud, ou `undefined` si ce n'en est pas un. */
export const defDe = (s: unknown): DefZod | undefined => (s as Noeud | null)?._zod?.def ?? (s as Noeud | null)?.def;

/** Un enfant d'un nœud, avec le SEGMENT de path qu'il ajoute (`''` pour une enveloppe transparente). */
export interface EnfantZod {
  readonly noeud: unknown;
  /** Clé d'objet quand l'enfant en est une (le doc en tire les clés déclarées). */
  readonly cle?: string;
  readonly segment: string;
}

export interface DeclarationDEnfants {
  readonly nature: 'payloads-op';
  readonly enfants: readonly EnfantZod[];
  /** Les charges à segment `^op` sont ouvertes par `choisir` au point de donnée. */
  readonly sansChargesNommees: readonly EnfantZod[];
  readonly choisir: (valeur: unknown) => readonly unknown[];
}
const ENFANTS_DECLARES = new WeakMap<object, DeclarationDEnfants>();

export function declarerEnfants<N extends object>(noeud: N, enfants: readonly EnfantZod[], choisir: (valeur: unknown) => readonly unknown[], nature: DeclarationDEnfants['nature']): N {
  ENFANTS_DECLARES.set(noeud, { enfants, sansChargesNommees: enfants.filter((e) => !e.segment.startsWith('^')), choisir, nature });
  return noeud;
}

export function declarationDEnfants(noeud: unknown): DeclarationDEnfants | undefined {
  return noeud !== null && typeof noeud === 'object' ? ENFANTS_DECLARES.get(noeud) : undefined;
}

/** L'instance qu'exécute le parse d'un `z.lazy`, `undefined` si son getter lève. */
function cibleDuLazy(noeud: unknown): unknown {
  try {
    return (noeud as Noeud)._zod?.innerType;
  } catch {
    return undefined;
  }
}

const unEnfant =
  (segment: string) =>
  (noeud: unknown): EnfantZod[] => [{ noeud, segment }];

/** Les enfants que porte chaque champ de `def`, avec leur segment, dans l'ORDRE de descente. */
const ENFANTS_PAR_CHAMP = {
  shape: (v: unknown): EnfantZod[] => Object.entries(v as Record<string, unknown>).map(([cle, noeud]) => ({ noeud, cle, segment: '.' + cle })),
  catchall: unEnfant('.*'),
  element: unEnfant('[]'),
  innerType: unEnfant(''),
  keyType: unEnfant('{clé}'),
  valueType: unEnfant('{}'),
  in: unEnfant(''),
  out: unEnfant(''),
  options: (v: unknown): EnfantZod[] => (v as unknown[]).map((noeud, i) => ({ noeud, segment: '|' + i })),
  left: unEnfant('&0'),
  right: unEnfant('&1'),
  items: (v: unknown): EnfantZod[] => (v as unknown[]).map((noeud, i) => ({ noeud, segment: '[' + i + ']' })),
  rest: unEnfant('[...]'),
} as const satisfies { readonly [K in keyof DefZod]?: (v: unknown) => EnfantZod[] };

/** Les champs de `def` qui portent des ENFANTS — la liste que lit `enfantsDe`, et la garde
 *  `scripts/guards/lib/lectureDefZod.mjs`. */
export const CHAMPS_D_ENFANTS = Object.keys(ENFANTS_PAR_CHAMP) as readonly (keyof typeof ENFANTS_PAR_CHAMP)[];

/**
 * Enfants d'un nœud, dans l'ORDRE de descente : clés d'objet, clés hors `shape` d'un objet (`catchall`),
 * élément de liste, enveloppes (`innerType`/`in`/`out`), clé et valeur de record, branches d'union,
 * côtés d'intersection, éléments et reste de tuple, cible d'un `lazy`.
 * Syntaxe des segments : `.clé` clé d'objet, `.*` clé hors `shape`, `[]` élément de liste, `{clé}` clé
 * de record, `{}` valeur de record, `|N` branche d'union, `&0`/`&1` côté gauche/droit d'intersection,
 * `[N]` élément de tuple, `[...]` reste de tuple, `''` enveloppe et cible d'un `lazy`.
 */
export function enfantsDe(noeud: unknown): readonly EnfantZod[] {
  return enfantsAvec(noeud, declarationDEnfants(noeud)?.enfants);
}

const SANS_DECLARES: readonly EnfantZod[] = [];
/** Les enfants de chaque nœud, par liste d'enfants déclarés : un schéma construit ne change plus. */
const ENFANTS_CALCULES = new WeakMap<object, Map<readonly EnfantZod[], readonly EnfantZod[]>>();

/** Les enfants Zod puis les enfants déclarés retenus pour ce parcours. Un `lazy` dont le getter lève encore (module en
 *  cours d'évaluation) n'est pas retenu, pour être relu au pas suivant. */
function enfantsAvec(noeud: unknown, declares: readonly EnfantZod[] = SANS_DECLARES): readonly EnfantZod[] {
  const def = defDe(noeud);
  if (!def) return SANS_DECLARES;
  const parDeclares = ENFANTS_CALCULES.get(noeud as object);
  const connus = parDeclares?.get(declares);
  if (connus) return connus;
  const enfants: EnfantZod[] = [];
  for (const champ of CHAMPS_D_ENFANTS) {
    const v = def[champ];
    if (v !== undefined && v !== null) enfants.push(...ENFANTS_PAR_CHAMP[champ](v));
  }
  const cible = def.type === 'lazy' ? cibleDuLazy(noeud) : undefined;
  if (cible !== undefined) enfants.push({ noeud: cible, segment: '' });
  enfants.push(...declares);
  if (def.type !== 'lazy' || cible !== undefined) {
    if (parDeclares) parDeclares.set(declares, enfants);
    else ENFANTS_CALCULES.set(noeud as object, new Map([[declares, enfants]]));
  }
  return enfants;
}

/** Ce que la descente présente à chaque nœud visité. */
export interface Visite {
  readonly noeud: object;
  readonly def: DefZod;
  /** Path de SCHÉMA depuis la racine : la suite des segments d'`enfantsDe` (`.a[]{}`), `''` à la racine. */
  readonly path: string;
  readonly profondeur: number;
  /** Rang de la racine d'où part le chemin. */
  readonly racine: number;
}

/** `elaguer` : ne pas descendre sous ce point ; `arreter` : finir la descente. */
export type DecisionDeVisite = void | 'elaguer' | 'arreter';

type Pas = { readonly noeud: unknown; readonly path: string; readonly profondeur: number; readonly racine: number };

/**
 * Descente LARGEUR D'ABORD de schémas racines, par `enfantsDe`. Chaque nœud zod est visité UNE fois
 * par appel (identité), sous le premier chemin qui l'atteint, donc le plus court : un cycle (`z.lazy`)
 * s'arrête sur lui-même, sans borne de profondeur.
 */
export function descendre(racines: readonly unknown[], visite: (v: Visite) => DecisionDeVisite): void {
  const vus = new Set<unknown>();
  const file: Pas[] = racines.map((noeud, racine) => ({ noeud, path: '', profondeur: 0, racine }));
  for (let i = 0; i < file.length; i++) {
    const pas = file[i];
    const { noeud } = pas;
    if (!noeud || typeof noeud !== 'object' || vus.has(noeud)) continue;
    const def = defDe(noeud);
    if (!def) continue;
    vus.add(noeud);
    const suite = visite({ noeud, def, path: pas.path, profondeur: pas.profondeur, racine: pas.racine });
    if (suite === 'arreter') return;
    if (suite === 'elaguer') continue;
    for (const e of enfantsDe(noeud)) file.push({ noeud: e.noeud, path: pas.path + e.segment, profondeur: pas.profondeur + 1, racine: pas.racine });
  }
}

/** `v` a-t-il des enfants : un objet ou un tableau, non nul ? La co-descente entre dans l'un comme dans l'autre ; le
 *  prédicat d'un objet seul est `estObjet` (`src/lib/objet.mjs`). */
export const estConteneur = (v: unknown): v is Record<string | number, unknown> => v !== null && typeof v === 'object';

/** Les valeurs LITTÉRALES que `noeud` admet à chacune de ses clés (`_zod.propValues`), vide sans elles. */
export function valeursAdmises(noeud: unknown): Readonly<Record<string, ReadonlySet<unknown>>> {
  return (noeud as { _zod?: { propValues?: Record<string, ReadonlySet<unknown>> } })._zod?.propValues ?? {};
}

/** D'une liste d'enfants (`enfantsAvec`) : ses enfants transparents (`''`, `&0`/`&1`), ses branches d'union (`|N`), et
 *  celles que chaque valeur de discriminant déjà lue y retient (`branchesAdmises`). */
interface Parts {
  readonly transparents: readonly unknown[];
  readonly branches: readonly unknown[];
  readonly admises: Map<unknown, readonly unknown[]>;
}
const PARTS = new WeakMap<readonly EnfantZod[], Parts>();

function partsDe(enfants: readonly EnfantZod[]): Parts {
  const connues = PARTS.get(enfants);
  if (connues) return connues;
  const parts: Parts = {
    transparents: enfants.filter((e) => e.segment === '' || e.segment.startsWith('&')).map((e) => e.noeud),
    branches: enfants.filter((e) => e.segment.startsWith('|')).map((e) => e.noeud),
    admises: new Map(),
  };
  PARTS.set(enfants, parts);
  return parts;
}

/** Les branches d'une union DISCRIMINÉE qui admettent la valeur `v` de son discriminant ; toutes si aucune ne l'admet. */
function branchesAdmises({ branches, admises }: Parts, discriminant: string, v: unknown): readonly unknown[] {
  const connues = admises.get(v);
  if (connues) return connues;
  const retenues = branches.filter((branche) => valeursAdmises(branche)[discriminant]?.has(v));
  if (!retenues.length) return branches;
  admises.set(v, retenues);
  return retenues;
}

/**
 * Fermeture de `noeuds` par leurs enfants TRANSPARENTS pour un même pas de donnée : `''` (optionnel,
 * nullable, défaut, lecture seule, `lazy`, côtés d'un `pipe`), `&0`/`&1`, `|N` ; départs compris. Une
 * union DISCRIMINÉE ne garde que les branches dont le discriminant admet celui de `valeur` — un
 * discriminant ABSENT d'un objet y vaut `undefined` quand une branche l'admet (`$ZodDiscriminatedUnion` de `zod/v4/core`) —,
 * TOUTES sans valeur lisible : la co-descente ne valide pas (zod ne se replie pas). Une union simple garde toutes ses branches, sauf celles que sa métadonnée `retientBrancheDeLUnion` écarte.
 * Sans `valeur`, la fermeture est celle du schéma seul, retenue par nœud quand elle part d'un seul (`FERMETURES`) ; elle
 * vaut pour toute valeur quand elle ne traverse aucune union ni enfant déclaré (`INDEPENDANTES`).
 */
export function ouverts(noeuds: readonly unknown[], valeur?: unknown): readonly unknown[] {
  const seul = noeuds.length === 1 && estConteneur(noeuds[0]) ? noeuds[0] : undefined;
  const retenue = seul && (valeur === undefined || INDEPENDANTES.has(seul)) ? FERMETURES.get(seul) : undefined;
  if (retenue) return retenue;
  let complete = true;
  let independante = true;
  const vus = new Set<unknown>();
  const file = [...noeuds];
  for (let i = 0; i < file.length; i++) {
    const n = file[i];
    if (!estConteneur(n) || vus.has(n)) continue;
    vus.add(n);
    const def = defDe(n);
    const discriminant = def?.discriminator;
    const declares = declarationDEnfants(n);
    const enfants = enfantsAvec(n, declares?.sansChargesNommees);
    if (def?.type === 'lazy' && !enfants.some((e) => e.segment === '')) complete = false;
    if (def?.type === 'union' || declares) independante = false;
    const retient = def?.type === 'union' && valeur !== undefined ? (n as Noeud).meta?.()?.retientBrancheDeLUnion : undefined;
    if (declares) file.push(...(valeur === undefined ? declares.enfants.map(e => e.noeud) : declares.choisir(valeur)));
    const parts = partsDe(enfants);
    file.push(...parts.transparents);
    if (!parts.branches.length) continue;
    const branches = discriminant === undefined ? parts.branches : branchesAdmises(parts, discriminant, estConteneur(valeur) ? valeur[discriminant] : undefined);
    file.push(...(retient ? branches.filter((branche) => retient(branche, valeur) !== false) : branches));
  }
  const fermeture = [...vus];
  if (seul && complete && (valeur === undefined || independante)) {
    FERMETURES.set(seul, fermeture);
    if (independante) INDEPENDANTES.add(seul);
  }
  return fermeture;
}

/** La fermeture sans valeur de chaque nœud (`ouverts`) : un schéma construit ne change plus. Celle d'un `lazy` dont le
 *  getter lève encore (`enfantsAvec`) n'est pas retenue. */
const FERMETURES = new WeakMap<object, readonly unknown[]>();
/** Les nœuds dont la fermeture retenue ne dépend pas de la valeur (`ouverts`). */
const INDEPENDANTES = new WeakSet<object>();

/** Les nœuds de chaque pas de donnée déjà lu (`pasDeDonnee`), par liste d'enfants (`enfantsAvec`) : sous la clé d'un champ
 *  du `shape`, sous le rang d'un élément de tuple, ou sous le segment commun à toute autre clé (`{}`) et à tout autre rang (`[]`). */
const PAS = new WeakMap<readonly EnfantZod[], Map<string | number, readonly unknown[]>>();

/** Les nœuds de l'enfant de donnée `cle` de `noeuds` : une clé de propriété passe par `.clé`, `{}` ou
 *  `.*` (clé hors `shape`) ; un rang `i` par `[]`, `[i]` ou `[...]` (rang hors des éléments du tuple). */
export function pasDeDonnee(noeuds: readonly unknown[], cle: string | number): readonly unknown[] {
  const trouves: unknown[] = [];
  for (const noeud of noeuds) {
    const enfants = enfantsAvec(noeud, declarationDEnfants(noeud)?.sansChargesNommees);
    if (enfants.length) trouves.push(...pasDuNoeud(defDe(noeud), enfants, cle));
  }
  return trouves;
}

/** Les nœuds de l'enfant de donnée `cle` d'un nœud de définition `def` et d'enfants `enfants`. */
function pasDuNoeud(def: DefZod | undefined, enfants: readonly EnfantZod[], cle: string | number): readonly unknown[] {
  const lus = PAS.get(enfants) ?? PAS.set(enfants, new Map()).get(enfants)!;
  const rang = typeof cle === 'number';
  const propre = rang ? cle < (def?.items?.length ?? 0) : Object.prototype.hasOwnProperty.call(def?.shape ?? {}, cle);
  const sous = propre ? cle : rang ? '[]' : '{}';
  const lu = lus.get(sous);
  if (lu) return lu;
  const segments = rang ? [propre ? `[${cle}]` : '[...]', '[]'] : [propre ? `.${cle}` : '.*', '{}'];
  const pas = enfants.filter((e) => segments.includes(e.segment)).map((e) => e.noeud);
  lus.set(sous, pas);
  return pas;
}

/** Un point d'une donnée sous son schéma : ses nœuds, `ouverts` par sa valeur, et sa valeur. */
export interface PointDuChemin {
  readonly noeuds: readonly unknown[];
  readonly valeur: unknown;
}

/** Le point de l'enfant de donnée `pas` du point `p` : les nœuds de cet enfant (`pasDeDonnee`), `ouverts` par sa valeur,
 *  absente comprise. */
function pasDuPoint(p: PointDuChemin, pas: string | number): PointDuChemin {
  const valeur = estConteneur(p.valeur) ? p.valeur[pas] : undefined;
  return { noeuds: ouverts(pasDeDonnee(p.noeuds, pas), valeur), valeur };
}

/** Les nœuds de schéma au chemin de DONNÉE `chemin` de `donnee` sous `schema`, pas à pas (`pasDuPoint`). */
export function noeudsAuChemin(
  schema: unknown,
  donnee: unknown,
  chemin: readonly (string | number)[],
  visiter?: (noeuds: readonly unknown[], valeur: unknown) => void,
): readonly unknown[] {
  let point: PointDuChemin = { noeuds: ouverts([schema], donnee), valeur: donnee };
  for (const pas of chemin) {
    visiter?.(point.noeuds, point.valeur);
    point = pasDuPoint(point, pas);
  }
  return point.noeuds;
}

/** Le point de chaque chemin de DONNÉE de `donnee` sous `schema` (`noeudsAuChemin`), chaque préfixe lu une fois pour
 *  tous les chemins qui le portent : `donnee` ne change pas tant que le lecteur sert. */
export function lecteurDesPoints(schema: unknown, donnee: unknown): (chemin: readonly (string | number)[]) => PointDuChemin {
  type Lu = PointDuChemin & { readonly suite: Map<string | number, Lu> };
  const racine: Lu = { noeuds: ouverts([schema], donnee), valeur: donnee, suite: new Map() };
  return (chemin) => {
    let lu = racine;
    for (const pas of chemin) {
      const connu = lu.suite.get(pas);
      if (connu) lu = connu;
      else {
        const neuf: Lu = { ...pasDuPoint(lu, pas), suite: new Map() };
        lu.suite.set(pas, neuf);
        lu = neuf;
      }
    }
    return lu;
  };
}

/** Ce que la co-descente présente à chaque point de la DONNÉE. */
export interface PointDeDonnee {
  /** Les nœuds de schéma du point, déjà `ouverts` par sa valeur. */
  readonly noeuds: readonly unknown[];
  readonly valeur: unknown;
  /** Chemin de DONNÉE depuis la racine (`[]` à la racine). */
  readonly chemin: readonly (string | number)[];
  readonly parent: PointDeDonnee | undefined;
}

/**
 * CO-DESCENTE — parcours en profondeur, dans l'ordre de la DONNÉE, qui présente à chaque point ses
 * nœuds de schéma, sa valeur et son chemin. Elle ne VALIDE PAS : une clé que le schéma ignore donne un
 * ensemble vide, et la descente ne s'y engage pas ; `null` et `undefined` n'ont pas d'enfant. Elle
 * termine parce que la donnée est finie. Un enfant de donnée dont `mene` n'admet aucun nœud, avant ouverture, n'est
 * ni ouvert ni visité.
 */
export function coDescendre(schema: unknown, donnee: unknown, visite: (p: PointDeDonnee) => DecisionDeVisite, mene: (noeud: unknown) => boolean = () => true): void {
  let fini = false;
  const parcourir = (point: PointDeDonnee): void => {
    const decision = visite(point);
    if (decision === 'arreter') fini = true;
    if (decision || !estConteneur(point.valeur)) return;
    const cles: (string | number)[] = Array.isArray(point.valeur) ? point.valeur.map((_, i) => i) : Object.keys(point.valeur);
    for (const cle of cles) {
      if (fini) return;
      const noeuds = pasDeDonnee(point.noeuds, cle);
      if (!noeuds.some(mene)) continue;
      const valeur = point.valeur[cle];
      parcourir({ noeuds: ouverts(noeuds, valeur), valeur, chemin: [...point.chemin, cle], parent: point });
    }
  };
  parcourir({ noeuds: ouverts([schema], donnee), valeur: donnee, chemin: [], parent: undefined });
}

/** Plus proche ANCÊTRE de `p` (lui exclu) dont la valeur objet rend `lit(valeur)` défini — la
 *  PROVENANCE d'un point de donnée (`id`, `source` de l'entrée qui le porte). */
export function auPlusProcheAncetre<T>(p: PointDeDonnee, lit: (o: Record<string | number, unknown>) => T | undefined): T | undefined {
  for (let a = p.parent; a; a = a.parent) {
    const v = estConteneur(a.valeur) ? lit(a.valeur) : undefined;
    if (v !== undefined) return v;
  }
  return undefined;
}
