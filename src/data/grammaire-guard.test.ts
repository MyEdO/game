/**
 * GARDE DE GRAMMAIRE (#1466 L1a) — les formes de la grammaire ne se re-tapent pas, et les portes
 * ne s'étendent pas.
 *
 * Une forme écrite dans `schemas/grammaire/` (référence, source, dé, quantité, apparence…) est la
 * SEULE graphie de son concept. Un littéral `z.object`/`z.strictObject`/`z.looseObject` qui en
 * recouvre la signature ailleurs peut constituer une seconde graphie. `src/data/redeclarations.test.ts`
 * refuse les recopies dans l’AST des defs. Un `.extend(` posé sur une porte de la grammaire lui fait
 * perdre son registre et sa `.meta()` (zod, cf. en-tête de
 * `grammaire/ref.ts`) : la porte étendue n'est plus la porte.
 *
 * Le VOCABULAIRE n'est pas recopié ici : il est DÉRIVÉ par introspection des schémas eux-mêmes
 * (`valeurs/`, `reference.ts`, fabriques de `ref.ts`) — une signature qui change change la garde.
 *
 * En-tête structuré `GARDE` (#1475) : la garde se déclare elle-même, et un test tient cette
 * déclaration — angles morts compris.
 */
import { describe, it, expect } from 'vitest';
import { API } from 'typescript/sync';
import { espionner } from '../../scripts/guards/lib/apiTypeScript.testkit.mjs';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { envDeDepotForge } from '../../scripts/guards/lib/depotGabarit.mjs';
import { readCorpus, type CorpusFile } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { porteeDeGarde } from '../../scripts/guards/lib/couches.mjs';
import { neufsDe } from '../../scripts/migrations/replay.mjs';
import { scan } from '../../scripts/guards/lib/grammaireGuard.mjs';
import { analyserCorpus } from '../../scripts/guards/lib/dialecte.mjs';
import { defDe, descendre, enfantsDe } from './schemas/grammaire/descente';
import { typeDeFoyerSchema } from './schemas/grammaire/valeurs/enjeu';
import * as reference from './schemas/grammaire/reference';
import { ref, specRef, refTypee } from './schemas/grammaire/ref';
import { pick } from './schemas/grammaire/formes';
import { qualityRefSchema } from './schemas/grammaire/reference';
import { parserSousCatalogue } from './schemas/catalogue/references';
import { catalogueDuProcessus } from './catalogueDuProcessus';

const VALEURS = import.meta.glob<Record<string, unknown>>('./schemas/grammaire/valeurs/*.ts', { eager: true });

const GARDE = {
  question:
    'A — quelles FORMES de la grammaire sont re-tapées ailleurs (littéral zod dont le jeu de clés EST ' +
    'une signature déjà écrite, ou qui porte une graphie historique de référence) ? B — quelle PORTE de ' +
    'la grammaire est ÉTENDUE (`.extend` : zod perd registre et `.meta()`) ? Aucune, sans stock.',
  primitive:
    'AST TypeScript (`scripts/guards/lib/grammaireGuard.mjs`, `scan(rel, contenu, regles)`) sur le corpus ' +
    'de `readCorpus` (`sourceCorpus.mjs`) — jamais une regex de ligne. Les RÈGLES (signatures, alias) sont ' +
    'DÉRIVÉES par introspection des schémas de la grammaire, jamais recopiées.',
  perimetre:
    'les `*.ts` de PRODUCTION de `src/data/schemas/defs/`, `src/data/schemas/defs-scenes/` et des zones de `porteeDeGarde` (`PERIMETRE`) ' +
    '(redéclarations + `.extend`), plus `src/data/schemas/grammaire/` pour le seul `.extend` — les littéraux ' +
    'de la grammaire SONT le canon, ils ne le redéclarent pas.',
  angleMort: [
    'le volet `redeclaration` exige l’ÉGALITÉ des jeux de clés : un littéral qui ne recopie qu’une PARTIE ' +
      'd’une forme (`{n, sides}` sans `plus`), ou qui la recopie CHARGÉE d’une charge utile (un document ' +
      'porteur de `id` + `type`), n’est pas vu. `src/data/redeclarations.test.ts` le refuse ' +
      'par le lexique, dans l’AST des defs.',
    'les signatures à UNE seule clé (`{fixed}`, `{roll}`, `{dice}`, `{wildcard}`) sont écartées du volet ' +
      '`redeclaration` : elles collisionneraient avec tout champ homonyme. Les graphies de référence à une ' +
      'clé sont tenues par le volet `alias` à la place.',
    'un littéral portant un SPREAD (`...scheduleShape`) est HORS du volet `redeclaration` : son jeu de clés ' +
      'réel n’est pas lisible à l’AST, l’égalité y serait fausse dans les deux sens. Le volet `alias`, lui, ' +
      'reste rendu sur les clés ÉCRITES.',
    'une VARIANTE de discriminée (un littéral portant un `z.literal(…)`) est hors du volet `redeclaration` : ' +
      'son `type`/`kind` nomme la variante, pas le type d’une entité — une référence re-tapée DANS une variante ' +
      'reste vue par le volet `alias`.',
    'un schéma construit DYNAMIQUEMENT (fabrique qui reçoit sa `shape` en paramètre, `z.object(shape)` sans ' +
      'littéral) est invisible : le scan lit une FORME écrite, pas un objet calculé au chargement.',
    'le récepteur d’un `.extend` n’est reconnu que s’il est un IDENTIFIANT lié lexicalement à un import nommé ' +
      'd’un module de grammaire (alias et import type compris ; défaut et namespace exclus) ' +
      '(ou une const locale en `…Schema` d’un module de grammaire) : `picked.partial().extend(…)` dans une ' +
      'fabrique générique (`variantOf`, `valeurs/variantes.ts`) échappe au scan, son récepteur étant un paramètre.',
    'le périmètre est celui de l’invariant (defs, defs-scenes, les zones de `porteeDeGarde`, + grammaire pour `.extend`) : une ' +
      'redéclaration posée dans `src/engine/**` est HORS garde.',
    'un symbole de `src/data/schemas/grammaire/` n’a pas de trouvaille `alias` : la graphie de la grammaire EST ' +
      'le canon (`PERIMETRE_FABRIQUES`, scanné `sansRedeclaration`). Celles que `scan(…, sansRedeclaration: false)` ' +
      'y relève sont ÉNUMÉRÉES par le test « les graphies de la grammaire », qui rougit si l’une naît ou meurt.',
  ],
  ticket: '#1466',
} as const;

/** Périmètre des DEUX volets (redéclaration + `.extend`). */
const PERIMETRE = ['src/data/schemas/defs', 'src/data/schemas/defs-scenes', ...porteeDeGarde(['noyau'])];
/** Périmètre du seul volet `.extend` — les littéraux de la grammaire SONT le canon. */
const PERIMETRE_FABRIQUES = ['src/data/schemas/grammaire'];

/**
 * Signatures d'objet DÉCLARÉES par la grammaire, dérivées par la descente de chaque schéma (`descendre`,
 * `grammaire/descente.ts`) : chaque nœud `object` rencontré donne le jeu de ses clés, nommé par les symboles
 * exportés qui le portent. Aucune liste de clés n'est écrite à la main.
 *
 * Un même jeu de clés est porté par PLUSIEURS schémas (`{fois,n,plus,sides}` → 7 candidats,
 * `{id,spec}` → 2) : le `nom` d'une signature est donc la liste TRIÉE de TOUS ses porteurs, jointe
 * par `|`. Retenir un seul candidat rendrait le `detail` du stock tributaire de l'ordre des exports
 * (un `Map` premier-arrivé), et retenir le premier ALPHABÉTIQUE désignerait un canon FAUX
 * (`{book,note,page}` s'annoncerait `castingNumberModSchema` plutôt que `sourceRefSchema`). La
 * liste complète est à la fois déterministe et vraie ; la raison de chaque entrée du stock nomme,
 * elle, le schéma COMMUN visé par l'adoption.
 *
 * @param melanger permet de rejouer la dérivation dans un AUTRE ordre d'exports (preuve de stabilité).
 */
function signaturesDeLaGrammaire(
  melanger: (entrees: [string, unknown][]) => [string, unknown][] = (entrees) => entrees,
): { nom: string; cles: string[] }[] {
  const out = new Map<string, { noms: Set<string>; cles: string[] }>();
  const marcher = (racines: readonly [string, unknown][]): void => {
    for (const [nom, v] of racines)
      descendre([v], ({ noeud, def }) => {
        if (def.type !== 'object') return;
        const cles = enfantsDe(noeud).flatMap((e) => (e.cle === undefined ? [] : [e.cle]));
        if (cles.length < 2) return;
        const cle = cles.slice().sort().join(',');
        const porteurs = out.get(cle) ?? { noms: new Set<string>(), cles };
        porteurs.noms.add(nom);
        out.set(cle, porteurs);
      });
  };
  const sources: Record<string, unknown> = Object.assign({}, ...Object.values(VALEURS), reference);
  marcher(melanger(Object.entries(sources)).filter(([, v]) => defDe(v)));
  // Les fabriques FERMÉES de `ref.ts` ne rendent leur forme qu'APPELÉES : la signature cible
  // (`{id, spec, choix}`, `{pick, of}`…) est le canon que toute réf re-tapée recouvre.
  const fabriques: [string, unknown][] = [
    ['ref()', ref('skill')],
    ['specRef()', specRef('skill')],
    ['pick()', pick('skill')],
    ['refTypee()', refTypee(typeDeFoyerSchema)],
  ];
  marcher(melanger(fabriques));
  return [...out.values()].map(({ noms, cles }) => ({ nom: [...noms].sort().join('|'), cles }));
}

/** GRAPHIES HISTORIQUES de référence (invariant #1466, corps du ticket) : une clé qui désigne une
 *  entité sous son ancien nom, là où la grammaire écrit `ref(type)`. */
const ALIAS = ['skillId', 'talentId', 'trappingId', 'traitId', 'creatureId', 'gameId', 'ref', 'wildcard', 'specOptions'];

describe('liaison lexicale des extensions de grammaire', () => {
  const regles = { signatures: [], alias: [] };
  it.each([
    ["import { porteSchema } from '../grammaire/reference';", 'porteSchema', true],
    ["import { porteSchema as porte } from '../grammaire/reference';", 'porte', true],
    ["import type { porteSchema as porte } from '../grammaire/reference';", 'porte', true],
    ["import { type porteSchema as porte } from '../grammaire/reference';", 'porte', true],
    ["import { default as porte } from '../grammaire/reference';", 'porte', true],
    ["import porte from '../grammaire/reference';", 'porte', false],
    ["import * as porte from '../grammaire/reference';", 'porte', false],
    ["import { porte } from '../autre/reference';", 'porte', false],
  ] as const)('%s conserve sa famille syntaxique', (entete, recepteur, attendue) => {
    expect(scan('src/data/schemas/defs/sonde.ts', `${entete}\nconst x = ${recepteur}.partial().extend({});`, regles)
      .map((t) => t.motif)).toEqual(attendue ? ['extend'] : []);
  });

  it('les paramètres et blocs homonymes ne sont pas des occurrences importées', () => {
    const text = [
      "import { porteSchema as porte } from '../grammaire/reference';",
      'const vrai = porte.extend({});',
      'function masque(porte) { return porte.extend({}); }',
      '{ const porte = local; const autre = porte.extend({}); }',
    ].join('\n');
    expect(scan('src/data/schemas/defs/sonde.ts', text, regles)).toEqual([
      { ligne: 2, symbole: 'vrai', champ: '', motif: 'extend', detail: 'porte.extend(…)' },
    ]);
  });

  it('plusieurs scans empruntent une même session ouverte et conservent les ombres', () => {
    const close = espionner(API.prototype, 'close');
    const snapshot = espionner(API.prototype, 'createSnapshot');
    try {
      const fichiers = ['premiere', 'seconde'].map(nom => ({
        rel: `src/data/schemas/defs/${nom}.ts`,
        text: "import { porteSchema as porte } from '../grammaire/reference';\nconst vrai = porte.extend({});\nfunction masque(porte) { return porte.extend({}); }",
      }));
      const vues: string[] = [];
      for (const { fichier, sourceFile, checker } of analyserCorpus(fichiers)) {
        expect(close.mock.callCount()).toBe(0);
        expect(scan(fichier.rel, fichier.text, regles, sourceFile!, checker)).toEqual([
          { ligne: 2, symbole: 'vrai', champ: '', motif: 'extend', detail: 'porte.extend(…)' },
        ]);
        vues.push(fichier.rel);
      }
      expect(vues).toEqual(fichiers.map(f => f.rel));
      expect(snapshot.mock.callCount()).toBe(1);
      expect(close.mock.callCount()).toBe(1);
    } finally { snapshot.mock.restore(); close.mock.restore(); }
  });

  it('les schémas locaux du module de grammaire gardent leur règle syntaxique', () => {
    const text = 'const porteSchema = local; const vrai = porteSchema.extend({}); const non = local.extend({});';
    expect(scan('src/data/schemas/grammaire/sonde.ts', text, regles).map((t) => t.symbole)).toEqual(['vrai']);
    expect(scan('src/data/schemas/defs/sonde.ts', text, regles)).toEqual([]);
  });
});

/** Toutes les trouvailles du périmètre, clé `<fichier>:<symbole>[.<champ>]|<motif>|<detail>`. */
function trouvailles(): { cle: string; ligne: number }[] {
  const regles = { signatures: signaturesDeLaGrammaire(), alias: ALIAS };
  const out: { cle: string; ligne: number }[] = [];
  const relever = (fichiers: readonly Pick<CorpusFile, 'rel' | 'text'>[], sansRedeclaration: boolean) => {
    for (const { fichier: f, sourceFile, checker } of analyserCorpus(fichiers))
      for (const t of scan(f.rel, f.text, { ...regles, sansRedeclaration }, sourceFile!, checker))
        out.push({ cle: `${f.rel}:${t.symbole}${t.champ ? '.' + t.champ : ''}|${t.motif}|${t.detail}`, ligne: t.ligne });
  };
  relever(readCorpus(PERIMETRE), false);
  relever(readCorpus(PERIMETRE_FABRIQUES), true);
  return out;
}

describe('garde de grammaire — en-tête structuré (#1475)', () => {
  it('la garde se déclare : question A→B, primitive, périmètre, angles morts, ticket', () => {
    expect(GARDE.question).toMatch(/A —.*B —/s);
    expect(GARDE.primitive).toContain('grammaireGuard.mjs');
    expect(GARDE.perimetre).toContain('defs-scenes');
    expect(GARDE.angleMort.length).toBeGreaterThanOrEqual(6);
    expect(
      GARDE.angleMort.some((a) => /SPREAD/.test(a)),
      'l’angle mort du SPREAD doit être déclaré nommément.',
    ).toBe(true);
    expect(GARDE.ticket).toBe('#1466');
  });
});

describe('vocabulaire de la grammaire — DÉRIVÉ des schémas, jamais recopié', () => {
  const signatures = signaturesDeLaGrammaire();

  it('l’introspection VOIT les formes canoniques (une dérivation muette rendrait la garde vacueuse)', () => {
    expect(signatures.length).toBeGreaterThan(10);
    const parCles = new Set(signatures.map((s) => s.cles.slice().sort().join(',')));
    for (const attendue of ['id,spec', 'book,note,page', 'fois,minimum,n,plus,relanceAuMax,sides', 'x,y'])
      expect(parCles, `signature canonique « ${attendue} » perdue par l’introspection.`).toContain(attendue);
  });

  it('le detail d’une signature à 2 candidats est STABLE quel que soit l’ordre des exports', () => {
    const detailParCles = (l: { nom: string; cles: string[] }[]) =>
      new Map(l.map((s) => [s.cles.slice().sort().join(','), s.nom]));
    const direct = detailParCles(signaturesDeLaGrammaire());
    const inverse = detailParCles(signaturesDeLaGrammaire((e) => [...e].reverse()));
    expect(inverse, 'le `detail` du stock dépendrait de l’ordre des exports — une entrée rougirait sans qu’aucune forme n’ait changé.').toEqual(direct);

    // Sans signature HOMONYME, l’assertion ci-dessus serait vacueuse : on mesure qu’il y en a.
    const homonymes = [...direct.values()].filter((nom) => nom.includes('|'));
    expect(homonymes.length, 'aucune signature à 2+ porteurs : le test de stabilité ne mesure plus rien.').toBeGreaterThanOrEqual(3);
  });
});

describe('rejeu des migrations — le verdict VOIT le fichier NEUF (#1466 T3bis-a)', () => {
  it('`neufsDe` rend les `??` d’un VRAI dépôt, et ni le suivi ni le modifié', () => {
    const tmp = mkdtempSync(join(tmpdir(), 'replay-neufs-'));
    const git = (...args: string[]) => execFileSync('git', args, { cwd: tmp, env: envDeDepotForge(), stdio: 'pipe' });
    git('init', '-q');
    writeFileSync(join(tmp, 'suivi.json'), '{}');
    git('add', 'suivi.json');
    git('-c', 'user.email=g@g', '-c', 'user.name=g', 'commit', '-qm', 'base');

    expect(neufsDe(tmp, ['.']), 'un arbre propre n’a aucun fichier neuf.').toEqual([]);

    writeFileSync(join(tmp, 'suivi.json'), '{"a":1}');
    expect(neufsDe(tmp, ['.']), 'un fichier MODIFIÉ est vu par `git diff`, pas par ce volet.').toEqual([]);

    writeFileSync(join(tmp, 'neuf.json'), '{}');
    expect(neufsDe(tmp, ['.']), 'un fichier CRÉÉ est invisible à `git diff` : c’est CE volet qui le nomme.').toEqual(['neuf.json']);
  });
});

/**
 * `qualityRefSchema` — une référence d'Atout/Défaut est `{id, value?}` et RIEN d'autre. Ce que le livre
 * imprime entre parenthèses est une MAGNITUDE (`AA 49 l.11` « Taillade (XA) », AA 51 l.28 « Taillade (1A) »),
 * pas une spécialisation : elle vit en `value`, et sa FORME d'affichage est déclarée par la qualité
 * (`QualityData.indice.unite`). La clé `spec` était une seconde graphie de la même chose ; le verrou est
 * ICI, au parse, pour qu'aucune donnée ne puisse la reposer en silence.
 */
describe('`qualityRefSchema` — `{id, value?}` : la MAGNITUDE est une valeur, jamais une `spec`', () => {
  it('`spec` est REFUSÉE au parse, et le refus NOMME la clé', () => {
    const r = parserSousCatalogue(qualityRefSchema, { id: 'taillade', spec: '1A' }, catalogueDuProcessus());
    expect(r.success, 'une réf de qualité à `spec` passe encore : la graphie parallèle peut revenir en donnée.').toBe(false);
    expect(
      r.success ? '' : JSON.stringify(r.error.issues),
      'le refus ne nomme pas `spec` — un auteur ne saurait pas quoi corriger.',
    ).toContain('spec');
    expect(parserSousCatalogue(qualityRefSchema, { id: 'taillade', spec: '1A', value: 1 }, catalogueDuProcessus()).success, '`spec` reste refusée même accompagnée de `value`.').toBe(false);
  });

  it('les formes LÉGITIMES passent — id seul, id + Indice', () => {
    expect(parserSousCatalogue(qualityRefSchema, { id: 'assommante' }, catalogueDuProcessus()).success, 'une qualité sans Indice doit passer.').toBe(true);
    expect(parserSousCatalogue(qualityRefSchema, { id: 'taillade', value: 2 }, catalogueDuProcessus()).success, 'la forme PLEINE `{id, value}` doit passer.').toBe(true);
  });

  it('les 3 refus STRUCTURELS tiennent — `strictObject` n’est pas perdu', () => {
    expect(parserSousCatalogue(qualityRefSchema, { id: 'a', extra: 1 }, catalogueDuProcessus()).success, 'clé EN TROP acceptée : le `strict` est tombé.').toBe(false);
    expect(qualityRefSchema.safeParse({ value: 3 }).success, '`id` MANQUANT accepté.').toBe(false);
    expect(parserSousCatalogue(qualityRefSchema, { id: 'a', value: 'x' }, catalogueDuProcessus()).success, '`value` NON NUMÉRIQUE accepté.').toBe(false);
  });
});

describe('formes re-tapées et portes étendues', () => {
  it('aucune : chaque site compose la forme de la grammaire (`ref(type)`, `specRef(type)`…) sous une clé qui dit ce qu’il désigne', () => {
    expect(trouvailles().map((s) => `${s.cle} (ligne ${s.ligne})`)).toEqual([]);
  });

  // La grammaire n'est scannée que pour `.extend` : ses graphies de référence sont le CANON, et ce test les
  // nomme : un symbole déplacé vers la grammaire n'y échappe pas en silence.
  it('les graphies de la grammaire : la liste est NOMMÉE', () => {
    const regles = { signatures: signaturesDeLaGrammaire(), alias: ALIAS };
    const dansLaGrammaire = readCorpus(PERIMETRE_FABRIQUES)
      .flatMap((f) => scan(f.rel, f.text, { ...regles, sansRedeclaration: false }).map((t) => ({ f, t })))
      .filter(({ t }) => t.motif === 'alias')
      .map(({ f, t }) => `${f.rel}:${t.symbole}${t.champ ? '.' + t.champ : ''}|${t.detail}`)
      .sort();
    expect(dansLaGrammaire).toEqual([
      'src/data/schemas/grammaire/mecanique/conditions.ts:hasConditionDe|ref',
      'src/data/schemas/grammaire/mecanique/conditions.ts:variantesDeHas.arme|ref',
      'src/data/schemas/grammaire/mecanique/conditions.ts:variantesDeHas.group|ref',
      'src/data/schemas/grammaire/mecanique/conditions.ts:variantesDeHas.immunity|ref',
      'src/data/schemas/grammaire/mecanique/conditions.ts:variantesDeHas.maladie|ref',
      'src/data/schemas/grammaire/mecanique/conditions.ts:variantesDeHas.objet|ref',
      'src/data/schemas/grammaire/mecanique/conditions.ts:variantesDeHas.possession|ref',
      'src/data/schemas/grammaire/mecanique/conditions.ts:variantesDeHas.psych|ref',
      'src/data/schemas/grammaire/mecanique/conditions.ts:variantesDeHas.sequelle|ref',
      'src/data/schemas/grammaire/mecanique/conditions.ts:variantesDeHas.skill|ref',
      'src/data/schemas/grammaire/mecanique/conditions.ts:variantesDeHas.sort|ref',
      'src/data/schemas/grammaire/mecanique/conditions.ts:variantesDeHas.trait|ref',
      'src/data/schemas/grammaire/reference.ts:jokerDObjetMagiqueSchema|wildcard',
      'src/data/schemas/grammaire/reference.ts:jokerDeDotationSchema|wildcard',
      // Les douze variantes de `has` partagent la clé canonique `ref`, chacune avec son catalogue.
    ]);
  });
});

describe('la garde elle-même — jouée sur un fichier-jouet (preuve de câblage)', () => {
  const regles = { signatures: signaturesDeLaGrammaire(), alias: ALIAS };

  it('une redéclaration de `{id, spec}`, une graphie `skillId` et un `.extend` de porte SORTENT', () => {
    const jouet = [
      "import { z } from 'zod';",
      "import { porteSchema } from '../grammaire/reference';",
      'export const aSchema = z.strictObject({ id: z.string(), spec: z.string().optional() });',
      'export const bSchema = z.strictObject({ skillId: z.string(), niveau: z.number() });',
      'export const cSchema = porteSchema.extend({ value: z.number() });',
    ].join('\n');
    const motifs = scan('src/data/schemas/defs/jouet.ts', jouet, regles).map((t) => `${t.symbole}|${t.motif}`);
    expect(motifs).toContain('aSchema|redeclaration');
    expect(motifs).toContain('bSchema|alias');
    expect(motifs).toContain('cSchema|extend');
  });

  // #1467 L1b V-FLIP-ENTITE-b
  it('les CHAMPS passés à `document()` sont scannés — littéral INLINE', () => {
    const jouet = [
      "import { z } from 'zod';",
      "import { document } from '../grammaire/document';",
      "const doc = document('jouet', 'entite', { skillId: z.string(), niveau: z.number() }, { skillId: { label: 'X' }, niveau: { label: 'Y' } }, EXPO);",
      '',
    ].join('\n');
    const motifs = scan('src/data/schemas/defs/jouet.ts', jouet, regles).map((t) => `${t.symbole}|${t.motif}|${t.detail}`);
    expect(motifs).toEqual(['doc|alias|skillId']);
  });

  it('les CHAMPS passés à `document()` sont scannés — const NOMMÉE référencée', () => {
    const jouet = [
      "import { z } from 'zod';",
      "import { document } from '../grammaire/document';",
      'const champs = { skillId: z.string(), niveau: z.number() };',
      "const doc = document('jouet', 'entite', champs, { skillId: { label: 'X' }, niveau: { label: 'Y' } }, EXPO);",
      '',
    ].join('\n');
    const motifs = scan('src/data/schemas/defs/jouet.ts', jouet, regles).map((t) => `${t.symbole}|${t.motif}|${t.detail}`);
    expect(motifs).toEqual(['champs|alias|skillId']);
  });

  it('les autres arguments de `document()` ne sont PAS scannés — seule la 3ᵉ position porte les champs', () => {
    // `meta` (4ᵉ) porte des libellés, pas des schémas : une clé y nommant une graphie historique
    // n'est pas une forme re-tapée. Le scan ne doit pas la relever.
    const jouet = [
      "import { z } from 'zod';",
      "import { document } from '../grammaire/document';",
      "const doc = document('jouet', 'entite', { niveau: z.number() }, { niveau: { label: 'skillId' } }, EXPO);",
      '',
    ].join('\n');
    expect(scan('src/data/schemas/defs/jouet.ts', jouet, regles)).toEqual([]);
  });

  it('un littéral SANS forme de la grammaire ne sort pas (le scan ne rougit pas au hasard)', () => {
    const sain = "import { z } from 'zod';\nexport const dSchema = z.strictObject({ titre: z.string(), poids: z.number() });\n";
    expect(scan('src/data/schemas/defs/sain.ts', sain, regles)).toEqual([]);
  });
});
