import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildFieldConsumersMd } from '../../scripts/docs/build-field-consumers.mjs';
import { listProdFiles, scanFieldReads, fieldOwnership, groupByField, libererCache } from '../../scripts/guards/lib/fieldConsumers.mjs';
import { virtualProgram, VIRTUAL_ROOT } from '../../scripts/guards/lib/tsProgram.mjs';
import { ciblesDeCatalogue } from '../../scripts/guards/lib/schemaFieldConsumers.mjs';
import { z } from 'zod';

/**
 * Le détecteur du rapport « consommateurs par champ » (#903 — `scripts/docs/build-field-consumers.mts`,
 * `docs/consommateurs-de-champs.md`), joué sur des sources EN MÉMOIRE : la DÉRIVATION des cibles de catalogue
 * (`ciblesDeCatalogue`), le DÉTERMINISME cross-OS du rapport, et la MORSURE du détecteur au `TypeChecker` (#1620), où
 * chaque verdict REFUSÉ est asserté autant que chaque verdict accordé. Le dépôt entier se mesure au rapport, à la demande.
 */
const ROOT = fileURLToPath(new URL('../../', import.meta.url));

/**
 * L'ÉCART entre DEUX rendus du rapport, en une phrase — vide = identiques. Trois cas NOMMÉS, mordus
 * ci-dessous sur des textes forgés : première ligne qui DIVERGE (cherchée sur le PRÉFIXE COMMUN seul
 * — un `findIndex` sur tout le régénéré rendrait « committé : undefined » dès qu'un texte est plus
 * court que l'autre) ; et, quand un texte est le préfixe de l'autre, la première ligne en SURPLUS
 * avec son côté. Les deux textes sont produits EN MÉMOIRE par l'unique appelant (le bloc
 * DÉTERMINISME) : aucun n'est lu du disque, aucun ne peut manquer.
 */
export function ecartDoc(regenere: string, committe: string): string {
  const attendues = regenere.split('\n');
  const lues = committe.split('\n');
  const commun = Math.min(attendues.length, lues.length);
  for (let k = 0; k < commun; k++) {
    if (attendues[k] !== lues[k]) {
      return `ligne ${k + 1} — committé : ${JSON.stringify(lues[k])} / régénéré : ${JSON.stringify(attendues[k])}`;
    }
  }
  if (attendues.length === lues.length) return '';
  return attendues.length > lues.length
    ? `ligne ${lues.length + 1} MANQUE au committé : ${JSON.stringify(attendues[lues.length])}`
    : `ligne ${attendues.length + 1} EN TROP au committé : ${JSON.stringify(lues[attendues.length])}`;
}

describe('MORSURE du diagnostic d’écart — chaque écart se dit en clair', () => {
  const A = 'a\nb\nc';
  it('textes IDENTIQUES : aucun écart', () => {
    expect(ecartDoc(A, A)).toBe('');
  });
  it('ligne qui DIVERGE : la première, des deux côtés', () => {
    expect(ecartDoc(A, 'a\nX\nc')).toBe('ligne 2 — committé : "X" / régénéré : "b"');
  });
  it('committé PRÉFIXE du régénéré : la première ligne MANQUANTE, jamais « undefined »', () => {
    expect(ecartDoc(A, 'a\nb')).toBe('ligne 3 MANQUE au committé : "c"');
  });
  it('régénéré PRÉFIXE du committé : la première ligne EN TROP, jamais « ligne 0 »', () => {
    expect(ecartDoc('a\nb', A)).toBe('ligne 3 EN TROP au committé : "c"');
  });
});

/**
 * DÉRIVATION des cibles de catalogue (`ciblesDeCatalogue`) sur des sources EN MÉMOIRE : un def chargé
 * sous un type nommé ENTRE sans qu'aucune liste change, le même def sans chargement typé SORT avec sa
 * raison, et chaque forme de type non nommé dit SA raison.
 */
describe('DÉRIVATION des cibles de catalogue — entrée par la jointure, sortie par raison émise', () => {
  const schema = z.array(z.object({ id: z.string(), poids: z.number() }));
  const deriver = (lecteur: string, definitions: { file: string; schema: unknown }[] = [{ file: 'a.json', schema }]) => {
    const sources = { 'src/data/a.json': '[{"id":"a","poids":1}]', 'src/data/types.ts': 'export interface AData { id: string; poids: number }', 'src/lecteur.ts': lecteur };
    const session = virtualProgram(sources, { resolveJsonModule: true, allowSyntheticDefaultImports: true });
    try {
      return ciblesDeCatalogue(VIRTUAL_ROOT, session, Object.keys(sources).map((p) => join(VIRTUAL_ROOT, p)), definitions);
    } finally { session.dispose(); }
  };

  it('un chargement TYPÉ fait entrer le type de l’entrée, domicilié à sa déclaration, aux clés du schéma', () => {
    expect(deriver(`import a from './data/a.json'; import type { AData } from './data/types'; export const tout = a as AData[];`)).toEqual({
      cibles: [{ type: 'AData', home: 'src/data/types.ts', cles: ['id', 'poids'], files: ['a.json'] }],
      sorties: [],
    });
  });

  it('le MÊME def sans chargement typé SORT, avec la raison mesurée', () => {
    expect(deriver(`import a from './data/a.json'; export const n = a.length;`)).toEqual({
      cibles: [],
      sorties: [{ file: 'a.json', raison: 'aucun chargement typé (cast, annotation ou porte `datasetDe`/`rangeesDe`)' }],
    });
  });

  it('un littéral inline, une intersection et `unknown` disent chacun leur raison', () => {
    const raison = (lecteur: string) => deriver(`import a from './data/a.json'; import type { AData } from './data/types'; ${lecteur}`).sorties.map((x) => x.raison);
    expect(raison('export const v = a as { id: string; poids: number }[];')).toEqual(['littéral anonyme `{…}` au chargement src/lecteur.ts:1']);
    expect(raison('export const v = a as (AData & { x?: 1 })[];')).toEqual(['intersection anonyme au chargement src/lecteur.ts:1']);
    expect(raison('export const v = a as unknown[];')).toEqual(['type `unknown` au chargement src/lecteur.ts:1']);
  });

  it('une vue de sous-chemin seule ne nomme pas l’entrée : sortie, chemin et site nommés', () => {
    const objet = z.object({ table: z.array(z.object({ id: z.string() })) });
    const sources = `import a from './data/a.json'; export const t = a.table as { id: string }[];`;
    expect(deriver(sources, [{ file: 'a.json', schema: objet }]).sorties).toEqual([
      { file: 'a.json', raison: "aucune vue typée de l'entrée — vues de sous-chemins seulement : `table` (src/lecteur.ts:1)" },
    ]);
  });

  it('`zeros` et `absents` taisent les clés d’enveloppe et nomment un champ hors enveloppe jamais lu', () => {
    const sources = {
      'src/data/a.json': '[]',
      'src/data/types.ts': 'export interface AData { id: string; poids: number; neuf?: string }',
      'src/lecteur.ts': `import a from './data/a.json'; import type { AData } from './data/types';
export const tout = a as AData[]; export const poids = (x: AData) => x.poids;`,
    };
    const fichiers = Object.keys(sources).map((p) => join(VIRTUAL_ROOT, p));
    const session = virtualProgram(sources, { resolveJsonModule: true, allowSyntheticDefaultImports: true });
    try {
      const releve = (entree: z.ZodRawShape) => {
        const r = buildFieldConsumersMd(fichiers, { racine: VIRTUAL_ROOT, programme: session, definitions: [{ file: 'a.json', schema: z.array(z.object(entree)) }], grammaire: [] });
        return { cibles: r.cibles.map((c) => c.type), zeros: r.zeros, absents: r.absents };
      };
      // `id` jamais lu, `type`/`label`/`source` absents de `AData` : toutes clés d'ENVELOPPE.
      const enveloppe = { id: z.string(), type: z.string(), label: z.string(), source: z.string(), poids: z.number() };
      expect(releve(enveloppe)).toEqual({ cibles: ['AData'], zeros: [], absents: [] });
      expect(releve({ ...enveloppe, neuf: z.string(), extra: z.string() })).toEqual({ cibles: ['AData'], zeros: ['AData.neuf'], absents: ['AData.extra'] });
    } finally { session.dispose(); }
  });

  it('un type atteint par DEUX defs est UNE cible, à l’union de leurs clés', () => {
    const b = z.array(z.object({ id: z.string(), teinte: z.string() }));
    const lecteur = `import a from './data/a.json'; import b from './data/b.json'; import type { AData } from './data/types';
export const x = a as AData[]; export const y = b as unknown as AData[];`;
    const sources = { 'src/data/a.json': '[]', 'src/data/b.json': '[]', 'src/data/types.ts': 'export interface AData { id: string; poids: number }', 'src/lecteur.ts': lecteur };
    const session = virtualProgram(sources, { resolveJsonModule: true, allowSyntheticDefaultImports: true });
    try {
      expect(ciblesDeCatalogue(VIRTUAL_ROOT, session, Object.keys(sources).map((p) => join(VIRTUAL_ROOT, p)), [{ file: 'a.json', schema }, { file: 'b.json', schema: b }]).cibles).toEqual([
        { type: 'AData', home: 'src/data/types.ts', cles: ['id', 'poids', 'teinte'], files: ['a.json', 'b.json'] },
      ]);
    } finally { session.dispose(); }
  });
});

describe('le lecteur mesuré porte sa fonction englobante', () => {
  it('deux propriétés homonymes gardent chacune la fonction qui porte la lecture', () => {
    const home = 'src/lecteurs.ts';
    const programme = virtualProgram({ [home]: `
interface Ref { spec?: string }
function resoudre(ref: Ref) { return { spec: ref.spec }; }
function recopier(ref: Ref) { return { spec: ref.spec }; }
` });
    try {
      const hits = scanFieldReads({ type: 'Ref', home }, ['spec'], [join(VIRTUAL_ROOT, home)], VIRTUAL_ROOT, undefined, programme);
      expect(hits.map(({ symbole, englobante }) => ({ symbole, englobante }))).toEqual([
        { symbole: 'spec', englobante: 'resoudre' },
        { symbole: 'spec', englobante: 'recopier' },
      ]);
    } finally { programme.dispose(); }
  });
});

/**
 * DÉTERMINISME du rapport à travers les MACHINES : il est committé depuis un poste Windows (NTFS,
 * `readdirSync` trie sans tenir compte de la casse) et rejoué par la CI sous Linux (ext4 rend l'ordre
 * d'un hash). Tout ce que le rapport publie doit donc naître d'un ORDRE TOTAL calculé, jamais de
 * l'ordre du système de fichiers : la liste des racines (`listProdFiles`) et les sites d'un champ
 * (`scanFieldReads`, triés par fichier puis ligne). Les deux `it` prennent les deux bouts : la
 * PROPRIÉTÉ (la liste est triée) et l'EFFET (le même `.md`, corpus à l'envers).
 */
describe('DÉTERMINISME cross-OS — le rapport ne dépend pas du système de fichiers', () => {
  const corpus = () => listProdFiles(join(ROOT, 'src')).map((p: string) => p.replace(/\\/g, '/'));

  it('`listProdFiles` rend un ORDRE TOTAL, chemins strictement croissants en unités de code', () => {
    const fichiers = corpus();
    expect(fichiers.length, 'corpus vide : la sonde ne mesurerait rien').toBeGreaterThan(1000);
    expect(
      fichiers.filter((p, i) => i > 0 && !(fichiers[i - 1] < p)),
      'chemins non strictement croissants — l’ordre du système de fichiers a fui dans la liste',
    ).toEqual([]);
  });

  it('le `.md` bâti sur le corpus en ordre INVERSÉ est BYTE-IDENTIQUE', () => {
    const entree = z.object({ id: z.string(), poids: z.number(), teinte: z.string() });
    const definitions = [{ file: 'a.json', schema: z.array(entree) }, { file: 'b.json', schema: z.array(entree) }];
    const lecteur = (json: string, type: string) => `import tout from './data/${json}.json'; import type { AData, BData } from './data/types';
export const lignes = tout as ${type}[]; export const lire = (x: AData | BData) => [x.poids, x.teinte];`;
    const sources = Object.entries({
      'src/data/a.json': '[]',
      'src/data/b.json': '[]',
      'src/data/types.ts': 'export interface AData { id: string; poids: number; teinte: string } export interface BData { id: string; poids: number; teinte: string }',
      'src/lecteurA.ts': lecteur('a', 'AData'),
      'src/lecteurB.ts': lecteur('b', 'BData'),
      'src/lecteurC.ts': lecteur('a', 'AData'),
    });
    const rendu = (dansLOrdre: typeof sources) => {
      const session = virtualProgram(Object.fromEntries(dansLOrdre), { resolveJsonModule: true, allowSyntheticDefaultImports: true });
      try {
        return buildFieldConsumersMd(dansLOrdre.map(([p]) => join(VIRTUAL_ROOT, p)), { racine: VIRTUAL_ROOT, programme: session, definitions, grammaire: [] }).md;
      } finally { session.dispose(); }
    };
    const direct = rendu(sources);
    expect(direct, 'plusieurs lecteurs par champ, sinon l’ordre ne se verrait pas').toContain('| `poids` | 3 | `src/lecteurA.ts:2` |');
    const ecart = ecartDoc(rendu([...sources].reverse()), direct);
    if (ecart !== '') expect.fail(`l'ordre des racines a fui dans le rendu — ${ecart}`);
  });
});

/**
 * MORSURE du détecteur, sur des sources EN MÉMOIRE (`virtualProgram`, `scripts/guards/lib/
 * tsProgram.mjs` — le patron de la garde #841). Le rapport du dépôt ne PROUVE rien tout seul : il
 * dit ce que le code contient aujourd'hui, jamais ce que le détecteur REFUSE. Ici, chaque site est
 * écrit pour un verdict, et le verdict est asserté.
 *
 * `virtualProgram` ne sert que ses propres sources plus le répertoire `lib` de TypeScript : `zod`
 * n'y est pas résoluble : un `import { z } from 'zod'` y rend le diagnostic
 * « Cannot find module 'zod' or its corresponding type declarations », le porteur se résout à
 * `z.infer<any>` et la propriété lue n'a AUCUN symbole. Le triplet zod est donc reproduit par un module
 * `src/z.ts` qui porte le SEUL trait qui compte pour le détecteur : un alias
 * `type X = Infer<typeof S>` dont les propriétés pointent les `PropertyAssignment` du shape. Le cas
 * zod RÉEL est couvert par la mesure du dépôt (`SourceRef` ← `sourceRefSchema`, `docs/
 * consommateurs-de-champs.md`).
 */
describe('MORSURE du détecteur — fixtures en mémoire', () => {
  const FIXTURES: Record<string, string> = {
    'src/types.ts': `export interface Ref { id: string; spec?: string }
export type TrappingRef = Ref & { qty?: number };
export type U = Ref & { x?: number };
`,
    'src/lecteurs.ts': `import type { Ref, TrappingRef, U } from './types';
// OUI l.3 — porteur ANNOTÉ du type cible
export const direct = (r: TrappingRef) => r.spec;
// OUI l.5 — variable au type INFÉRÉ depuis un porteur du type cible
export function parVariable(r: TrappingRef) { const s = r; return s.spec; }
// NON l.7 — \`U\` compose \`Ref\` comme \`TrappingRef\`, sans être \`TrappingRef\`
export const surU = (u: U) => u.spec;
// NON l.9 — porteur déclaré \`Ref\` : la lecture compte sous le DÉCLARANT
export const surRef = (r: Ref) => r.spec;
// OUI l.11 — opérateur de type appliqué à la cible (l'alias est PERDU, l'annotation le nomme)
export const parExtract = (r: Extract<TrappingRef, { id: string }>) => r.spec;
// OUI l.13 — élément inféré d'un tableau annoté du type cible
export const parTableau = (rs: TrappingRef[]) => rs.map((r) => r.spec);
// OUI l.15 — déstructuration directe
export const parDestructuration = ({ spec }: TrappingRef) => spec;
`,
    'src/autre.ts': `// Homonyme STRICT : même nom \`Ref\`, autre module, autre DÉCLARATION.
export interface Ref { id: string; spec?: string }
export const surAutreRef = (r: Ref) => r.spec;
`,
    'src/z.ts': `export interface Schema<T> { readonly _sortie: T }
export declare function objet<T extends object>(shape: T): Schema<T>;
export declare function texte(): string;
export type Infer<S> = S extends Schema<infer T> ? T : never;
`,
    'src/a.ts': `import { objet, texte } from './z';
export const boxSchema = objet({ note: texte(), taille: texte() });
`,
    'src/c.ts': `import type { Infer } from './z';
import { boxSchema } from './a';
export type Carton = Infer<typeof boxSchema>;
export const surCarton = (c: Carton) => c.note;
`,
    'src/d.ts': `import type { Carton } from './c';
export interface Box extends Carton {}
export const surBoxPure = (b: Box) => b.note;
`,
    'src/anon.ts': `import type { Ref } from './types';
// NON l.3 — type ANONYME de MÊME FORME que \`Ref\` : il porte SES propres déclarations
export const surAnonyme = (r: { id: string; spec?: string }) => r.spec;
// OUI l.5 — témoin : le MÊME fichier crédite bien quand le porteur est annoté \`Ref\`
export const surRefIci = (r: Ref) => r.spec;
`,
  };
  const FICHIERS = Object.keys(FIXTURES).map((rel) => join(VIRTUAL_ROOT, rel));

  /** Sites mesurés d'un champ sur une cible, sur le programme des fixtures. */
  const sites = (type: string, home: string, champ: string): string[] => {
    const programme = virtualProgram(FIXTURES);
    try {
      const hits = scanFieldReads({ type, home }, [champ], FICHIERS, VIRTUAL_ROOT, new Map(), programme);
      return [...new Set(groupByField([champ], hits).get(champ)!.map((h) => `${h.file}:${h.line}`))];

    } finally { programme.dispose(); }
  };

  it('CONJONCTION (1)∧(2) — le porteur doit être du type, la propriété doit être la sienne', () => {
    expect(sites('TrappingRef', 'src/types.ts', 'spec')).toEqual([
      'src/lecteurs.ts:3',
      'src/lecteurs.ts:5',
      'src/lecteurs.ts:11',
      'src/lecteurs.ts:13',
      'src/lecteurs.ts:15',
    ]);
  });

  it('le DÉCLARANT compte toutes les lectures de la propriété qu’il déclare (c’est son renommage qui les casse)', () => {
    expect(sites('Ref', 'src/types.ts', 'spec')).toEqual([
      'src/anon.ts:5',
      'src/lecteurs.ts:3',
      'src/lecteurs.ts:5',
      'src/lecteurs.ts:7',
      'src/lecteurs.ts:9',
      'src/lecteurs.ts:11',
      'src/lecteurs.ts:13',
      'src/lecteurs.ts:15',
    ]);
  });

  it('FORME identique, DÉCLARATIONS distinctes : un type ANONYME ne crédite RIEN (pas de faux positif structurel)', () => {
    // `src/anon.ts` porte les deux versants dans le MÊME fichier : le paramètre annoté d'un littéral
    // de même forme que `Ref` (l.3) et un porteur annoté `Ref` (l.5). Le second est crédité — donc le
    // fichier EST scanné et l'absence du premier n'est pas une non-mesure.
    const declarant = sites('Ref', 'src/types.ts', 'spec');
    expect(declarant).toContain('src/anon.ts:5');
    expect(declarant).not.toContain('src/anon.ts:3');
    expect(sites('TrappingRef', 'src/types.ts', 'spec')).not.toContain('src/anon.ts:3');
  });

  it('un `home` qui ne DÉCLARE pas le type est une ERREUR nommée, jamais une table muette', () => {
    // `src/autre.ts` déclare son propre `Ref`, jamais `TrappingRef` : une cible mal domiciliée
    // rendrait zéro lecteur EN SILENCE, et le rapport publierait une absence fabriquée.
    expect(() => sites('TrappingRef', 'src/autre.ts', 'spec')).toThrowError(
      'fieldConsumers : type `TrappingRef` introuvable dans src/autre.ts — cible non résoluble',
    );
  });

  it('un même `cache` porté par DEUX Programs rend DEUX contextes — le premier ne se rejoue pas', () => {
    // Le contexte (Program, index des accès) est clé par SON Program : sans cela, le second appel
    // relirait l'index du premier corpus et rendrait ses sites sous le nom du second.
    const AUTRE: Record<string, string> = {
      'src/types.ts': FIXTURES['src/types.ts'],
      'src/second.ts': `import type { Ref } from './types';
export const ici = (r: Ref) => r.spec;
`,
    };
    const partage = new Map();
    const mesure = (fixtures: Record<string, string>) => {
      const fichiers = Object.keys(fixtures).map((rel) => join(VIRTUAL_ROOT, rel));
      const session = virtualProgram(fixtures);
      try {
        const hits = scanFieldReads({ type: 'Ref', home: 'src/types.ts' }, ['spec'], fichiers, VIRTUAL_ROOT, partage, session);
        return [...new Set(hits.map((h) => `${h.file}:${h.line}`))];
      } finally { session.dispose(); }
    };
    expect(mesure(FIXTURES)).toContain('src/lecteurs.ts:3');
    expect(mesure(AUTRE)).toEqual(['src/second.ts:2']);
  });

  it('HOMONYMIE : deux `Ref` de modules différents ne se croisent jamais', () => {
    expect(sites('Ref', 'src/types.ts', 'spec')).not.toContain('src/autre.ts:3');
    expect(sites('Ref', 'src/autre.ts', 'spec')).toEqual(['src/autre.ts:3']);
  });

  it('la fermeture tente tous les propriétaires après une erreur et préserve les sessions empruntées', () => {
    const premier = virtualProgram({ 'a.ts': 'export const a = 1' });
    const second = virtualProgram({ 'b.ts': 'export const b = 2' });
    const emprunt = virtualProgram({ 'c.ts': 'export const c = 3' });
    const erreur = new Error('fermeture interrompue');
    let fermeturesDuSecond = 0;
    const cache = new Map<unknown, unknown>([
      ['premier', { sessionPropre: { ...premier, dispose: () => { premier.dispose(); throw erreur; } } }],
      ['second', { sessionPropre: { ...second, dispose: () => { second.dispose(); fermeturesDuSecond++; } } }],
      ['emprunt', { sessionPropre: null, program: emprunt.program }],
    ]);
    try {
      expect(() => libererCache(cache)).toThrow(erreur);
      expect(fermeturesDuSecond).toBe(1);
      expect(cache.size).toBe(0);
      const sf = emprunt.program.getSourceFile(join(VIRTUAL_ROOT, 'c.ts'))!;
      expect(emprunt.checker.getTypeAtLocation(sf)).toBeDefined();
    } finally { premier.dispose(); second.dispose(); emprunt.dispose(); }
  });

  it('Partial, Pick et mapping gardent les déclarations de la cible, les homonymes gardent les leurs', () => {
    const fixtures = {
      'src/types.ts': 'export interface Ref { spec: string }',
      'src/autre.ts': 'export interface Ref { spec: string }',
      'src/lecteurs.ts': `import type { Ref } from './types';
import type { Ref as Autre } from './autre';
type Champs<T> = { [K in keyof T]?: T[K] };
export const partiel = (r: Partial<Ref>) => r.spec;
export const choisi = (r: Pick<Ref, 'spec'>) => r.spec;
export const mappe = (r: Champs<Ref>) => r.spec;
export const etranger = (r: Pick<Autre, 'spec'>) => r.spec;
`,
    };
    const session = virtualProgram(fixtures);
    const cache = new Map();
    const fichiers = Object.keys(fixtures).map((rel) => join(VIRTUAL_ROOT, rel));
    try {
      expect(scanFieldReads({ type: 'Ref', home: 'src/types.ts' }, ['spec'], fichiers, VIRTUAL_ROOT, cache, session)
        .map((h) => `${h.file}:${h.line}`)).toEqual(['src/lecteurs.ts:4', 'src/lecteurs.ts:5', 'src/lecteurs.ts:6']);
      expect(scanFieldReads({ type: 'Ref', home: 'src/autre.ts' }, ['spec'], fichiers, VIRTUAL_ROOT, cache, session)
        .map((h) => `${h.file}:${h.line}`)).toEqual(['src/lecteurs.ts:7']);
      libererCache(cache);
      expect(cache.size).toBe(0);
      expect(session.program.getSourceFile(join(VIRTUAL_ROOT, 'src/types.ts'))).toBeDefined();
    } finally { session.dispose(); }
  });

  it('shape → type inféré : le DÉCLARANT est reconnu par SYMBOLE du schéma, pas par son nom', () => {
    // `Carton` DÉCLARE `note` (par le shape de `boxSchema`, dont son `typeof` donne le symbole) :
    // ses deux lectures lui reviennent. Un lien par NOM fabriqué (`boxSchema` → « Box ») ne le
    // reconnaîtrait PAS et lui retirerait la lecture faite sur un porteur `Box`.
    expect(sites('Carton', 'src/c.ts', 'note')).toEqual(['src/c.ts:4', 'src/d.ts:3']);
  });

  it('shape → type inféré : un type qui COMPOSE le corps inféré ne capte pas les lecteurs du déclarant', () => {
    // `Box` compose `Carton` sans rien déclarer : il ne compte QUE ses propres porteurs. Un lien par
    // NOM (`boxSchema` → « Box » = la cible) lui attribuerait la lecture de `src/c.ts`, dont le porteur est un
    // `Carton` — l'exacte confusion `Ref`/`TrappingRef` que la condition (2) interdit.
    expect(sites('Box', 'src/d.ts', 'note')).toEqual(['src/d.ts:3']);
    expect(sites('Box', 'src/d.ts', 'note')).not.toContain('src/c.ts:4');
  });

  it('ÉTATS d’un champ : propre / hérité / absent du type TS', () => {
    const programme = virtualProgram(FIXTURES);
    try {
      const etats = fieldOwnership(
        { type: 'TrappingRef', home: 'src/types.ts' },
        ['spec', 'qty', 'fantome'],
        FICHIERS,
        VIRTUAL_ROOT,
        new Map(),
        programme,
      );
      expect(etats.get('spec')).toEqual({ etat: 'herite', declarant: 'Ref' });
      expect(etats.get('qty')?.etat).toBe('propre');
      expect(etats.get('fantome')).toEqual({ etat: 'absent' });

    } finally { programme.dispose(); }
  });

  it('DÉCLARANT d’un champ à DEUX déclarations : le premier en (fichier, position), quel que soit l’ordre du type', () => {
    // `Zeta` est le PREMIER constituant de l'union, `Alpha` le premier en ordre de fichier : le déclarant
    // imprimé suit l'ordre total (`premiereDeclaration`), jamais l'ordre que le `TypeChecker` rend.
    const fixtures = {
      'src/a-alpha.ts': 'export interface Alpha { note?: string }',
      'src/b-zeta.ts': 'export interface Zeta { note?: string }',
      'src/u.ts': `import type { Alpha } from './a-alpha';
import type { Zeta } from './b-zeta';
export type Les2 = Zeta | Alpha;
export type Les2Inverse = Alpha | Zeta;
`,
    };
    const programme = virtualProgram(fixtures);
    const fichiers = Object.keys(fixtures).map((rel) => join(VIRTUAL_ROOT, rel));
    try {
      for (const type of ['Les2', 'Les2Inverse']) {
        expect(fieldOwnership({ type, home: 'src/u.ts' }, ['note'], fichiers, VIRTUAL_ROOT, new Map(), programme).get('note')).toEqual({ etat: 'herite', declarant: 'Alpha' });
      }
    } finally { programme.dispose(); }
  });

  it('la CASSE du `home` n’est pas repliée : un chemin de casse divergente est une cible non résoluble', () => {
    // Les deux côtés de la comparaison viennent du MÊME Program : une casse divergente est une erreur
    // d'écriture de la cible, levée, jamais un fichier trouvé par repli sur un système insensible.
    expect(() => sites('TrappingRef', 'src/Types.ts', 'spec')).toThrowError(
      'fieldConsumers : type `TrappingRef` introuvable dans src/Types.ts — cible non résoluble',
    );
  });
});
