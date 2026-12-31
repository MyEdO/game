/**
 * CONTRAT DE L'INDEX DES IDS (#1463) — `IDS_PAR_ESPACE` (`src/data/_ids.generated.ts`, phase 2 de `npm run gen`,
 * `scripts/gen-espaces.mts`), keyé par CLÉ D'ESPACE (`grammaire/cle-d-espace.ts`).
 *
 * La construction d'un schéma ne lit aucun catalogue (`grammaire/ref.ts`, doc d'`idDe`) : ce qui
 * s'y attrapait s'attrape ici — chaque espace DÉSIGNÉ (`idDe`, `lire.catalogue(…).porteLeMarqueur`) a sa cible, ou reste
 * vide sous une valeur que son discriminant admet, chaque
 * document `entite`/`record` a son espace de racine, chaque source de spécialisations ses espaces, chaque
 * référence LOCALE l'objet qui ouvre sa portée.
 */
import { cleDeLaLecture } from './grammaire/cle-d-espace.testkit';
import { describe, it, expect } from 'vitest';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { listerDossier } from '../../../scripts/guards/lib/lister.mjs';
import { entreeDe } from '../../../scripts/guards/lib/sourceCorpus.mjs';
import { AMORCAGE_EN_DEUX_TEMPS, amorceDesRacines, indexChargeable, moduleChargeable, TABLE_VIDE } from '../../../scripts/gen-espaces.mjs';
import { z } from 'zod';
import { IDS_PAR_ESPACE } from '../_ids.generated';
import { catalogueDuProcessus } from '../catalogueDuProcessus';
import { jugerSousCatalogue, lecteurDe, parserSousCatalogue } from './catalogue/references';
import { SCHEMA_DEFS } from './_registry.generated';
import { SCHEMA_DEFS_SCENES } from './_registry-scenes.generated';
import '../index';
import { dansLaSousListe, espacesDesignes } from './grammaire/lectures-d-ids';
import { idDe, mesureDuParse, porteeDeLaFeuille, refOuSpec, TYPES } from './grammaire/ref';
import { collectionsDuDocument, listeCle, porteesOuvertes } from './grammaire/collection-cle';
import { descendre, noeudsAuChemin } from './grammaire/descente';
import {
  HORS_DE_LA_GRAPHIE,
  baseDe,
  cleFiltree,
  cleDesLibelles,
  cleDesSpecs,
  estPrefixeDeSuite,
  filtresSimples,
  lireCleDEspace,
  pasDeLaSuite,
  porteLeChampMarqueur,
  retenuParFiltre,
  suiteAvecPas,
  vocabulaireDuFichier,
  type PasDeSuite,
  type SousListeMarquee,
} from './grammaire/cle-d-espace';
import { VOCABULAIRES } from './grammaire/vocabulaires';
import { SOURCES_AU_CATALOGUE } from './grammaire/sourcesDeSpecs';

const CLES = Object.keys(IDS_PAR_ESPACE);
const DOCUMENTS: readonly string[] = listerDossier('src/data').filter((x: string) => x.endsWith('.json'));

describe('INDEX DES IDS — chaque cible a son espace', () => {
  it('chaque document `entite`/`record` de `src/data` a son espace de racine, NON VIDE ; aucun document `config` n’en a', () => {
    const racines = new Set(CLES.filter((c) => !/[#?]/.test(c) && vocabulaireDuFichier(c) === undefined));
    const attendues = SCHEMA_DEFS.filter((d) => d.famille !== 'config').map((d) => d.file);
    expect([...racines].sort()).toEqual([...attendues].sort());
    expect(attendues.filter((f) => !IDS_PAR_ESPACE[f]?.length), 'document `entite`/`record` à 0 id').toEqual([]);
  });

  it('chaque spécialisation désignée `{ id, spec }` sur une entrée FERMÉE et spécialisable (`estSpecialisable`) a sa cible à l’espace des `specs` de l’entrée', () => {
    const racine = (f: string) => new Set(IDS_PAR_ESPACE[f]);
    const [competences, talents, traits] = [racine('skills.json'), racine('talents.json'), racine('traits.json')];
    const ouvertes = new Set([...(IDS_PAR_ESPACE['skills.json?specsOpen'] ?? []), ...(IDS_PAR_ESPACE['talents.json?specsOpen'] ?? [])]);
    const fautes: string[] = [];
    let designees = 0;
    const visiter = (v: unknown): void => {
      if (Array.isArray(v)) return v.forEach(visiter);
      if (!v || typeof v !== 'object') return;
      const o = v as { id?: unknown; spec?: unknown };
      if (typeof o.id === 'string' && typeof o.spec === 'string' && !traits.has(o.id) && competences.has(o.id) !== talents.has(o.id) && !ouvertes.has(o.id)) {
        const cle = cleDesSpecs(competences.has(o.id) ? 'skills.json' : 'talents.json', o.id);
        const cible = IDS_PAR_ESPACE[cle];
        if (!cible?.length) return Object.values(v).forEach(visiter);
        designees++;
        if (!cible.includes(o.spec)) fautes.push(`${cle} ∌ « ${o.spec} »`);
      }
      Object.values(v).forEach(visiter);
    };
    for (const f of DOCUMENTS) visiter(JSON.parse(readFileSync(`src/data/${f}`, 'utf8')));
    expect(designees, 'aucune spécialisation désignée : la preuve serait vacante').toBeGreaterThan(50);
    expect([...new Set(fautes)]).toEqual([]);
  });

  it('chaque espace DÉSIGNÉ par une feuille `idDe` ou un `lire.catalogue(…).porteLeMarqueur` construit est une clé de l’index, ou l’espace vide d’une valeur que son discriminant admet', () => {
    const designes = espacesDesignes(lecteurDe(catalogueDuProcessus()));
    expect(designes.length, 'aucune désignation construite : la preuve serait vacante').toBeGreaterThan(20);
    expect(designes).toContain('materials.json?domain=roof');
    expect(designes).toContain('trappings.json?service');
    const vide = (cle: string): boolean => {
      const { fichier, niche, filtre } = lireCleDEspace(cle);
      const document = SCHEMA_DEFS.find((d) => d.file === fichier)?.schema;
      if (niche !== undefined || filtre?.vaut === undefined || !document) return false;
      return noeudsAuChemin(document, undefined, [0, filtre.champ]).some((n) => n instanceof z.ZodEnum && n.options.includes(filtre.vaut!));
    };
    expect(designes.filter((c) => !(c in IDS_PAR_ESPACE) && !vide(c))).toEqual([]);
  });

  it('chaque référence LOCALE (`ref(portee)`) des documents est sous un objet qui OUVRE sa portée (`ouvrirPortees`)', () => {
    const locales = new Set<object>();
    const jugees = new Set<object>();
    descendre([...SCHEMA_DEFS, ...SCHEMA_DEFS_SCENES].map((d) => d.schema), ({ noeud }) => {
      if (porteeDeLaFeuille(noeud) !== undefined) locales.add(noeud);
      const ouvertes = porteesOuvertes(noeud);
      if (ouvertes.length)
        descendre([noeud], ({ noeud: n }) => {
          const portee = porteeDeLaFeuille(n);
          if (portee !== undefined && ouvertes.includes(portee)) jugees.add(n);
        });
    });
    expect(locales.size, 'aucune référence locale : la preuve serait vacante').toBeGreaterThan(0);
    expect([...locales].filter((n) => !jugees.has(n)).map((n) => porteeDeLaFeuille(n)?.collection)).toEqual([]);
  });

  it('chaque source de spécialisations au catalogue a son univers et son pool à l’index, le pool ⊆ l’univers', () => {
    const fautes = SOURCES_AU_CATALOGUE.flatMap(([nom, s]) => {
      const univers = IDS_PAR_ESPACE[s.univers];
      const pool = IDS_PAR_ESPACE[s.pool ?? s.univers];
      if (!univers?.length || !pool?.length) return [`${nom} : espace absent ou vide`];
      return pool.filter((id) => !univers.includes(id)).map((id) => `${nom} : « ${id} » au pool, hors univers`);
    });
    expect(fautes).toEqual([]);
  });

  it('la GRAPHIE est univoque : une clé se relit à l’identique, aucun pas `[clé]` ni filtre ne porte `[`, `]`, `#`, `?`, `=` ou `&`', () => {
    const fautes = CLES.flatMap((cle) => {
      const lue = lireCleDEspace(cle);
      const pas = pasDeLaSuite(lue.niche ?? '').flatMap((p) => ('cle' in p ? [p.cle] : []));
      const filtre = lue.filtre ? filtresSimples(lue.filtre).flatMap((f) => f.horsMarqueurs ?? f.unDesMarqueurs ?? [f.champ, f.vaut ?? '']) : [];
      const ennemis = [...pas, ...filtre, ...(lue.libelles ?? [])].filter((p) => HORS_DE_LA_GRAPHIE.test(p) || /[[\],]/.test(p));
      return cleDeLaLecture(lue) !== cle || ennemis.length ? [cle] : [];
    });
    expect(fautes).toEqual([]);
  });

  it('une CONJONCTION (`?a&b`) rend les éléments que retient chacun de ses filtres, un marqueur niché lu à son chemin', () => {
    const cles = CLES.filter((c) => lireCleDEspace(c).filtre?.tous);
    expect(cles.length, 'aucune conjonction à l’index : la preuve serait vacante').toBeGreaterThan(0);
    for (const cle of cles) {
      const lue = lireCleDEspace(cle);
      const retenus = filtresSimples(lue.filtre!).map((f) => new Set(f.horsMarqueurs
        ? IDS_PAR_ESPACE[baseDe(lue)].filter((id) => !f.horsMarqueurs.some((champ) => IDS_PAR_ESPACE[cleFiltree(baseDe(lue), { champ })].includes(id)))
        : IDS_PAR_ESPACE[cleFiltree(baseDe(lue), f)]));
      expect(IDS_PAR_ESPACE[cle], cle).toEqual(IDS_PAR_ESPACE[baseDe(lue)].filter((id) => retenus.every((r) => r.has(id))));
    }
    const { filtre } = lireCleDEspace('x.json?a.b&!a.c&d=e');
    expect(filtre).toEqual({ tous: [{ champ: 'a.b' }, { horsMarqueurs: ['a.c'] }, { champ: 'd', vaut: 'e' }] });
    const entrees = [{ a: { b: 1 }, d: 'e' }, { a: { b: 1, c: true }, d: 'e' }, { a: { b: 1 }, d: 'f' }, { a: {}, d: 'e' }, { d: 'e' }];
    expect(entrees.map((e) => retenuParFiltre(filtre!, e))).toEqual([true, false, false, false, false]);
  });

  it('une SOUS-LISTE MARQUÉE (`?!champ,…`) rend l’espace privé des éléments de chacun de ses marqueurs, dans l’ordre de la donnée', () => {
    const sousListes = CLES.filter((c) => lireCleDEspace(c).filtre?.horsMarqueurs);
    expect(sousListes.length, 'aucune sous-liste à l’index : la preuve serait vacante').toBeGreaterThan(0);
    for (const cle of sousListes) {
      const lue = lireCleDEspace(cle);
      const marques = new Set(lue.filtre!.horsMarqueurs!.flatMap((champ) => IDS_PAR_ESPACE[cleFiltree(baseDe(lue), { champ })]));
      expect(marques.size, cle).toBeGreaterThan(0);
      expect(IDS_PAR_ESPACE[cle], cle).toEqual(IDS_PAR_ESPACE[baseDe(lue)].filter((id) => !marques.has(id)));
    }
    expect(lireCleDEspace('groups.json?!matchesAll,relatif').filtre).toEqual({ horsMarqueurs: ['matchesAll', 'relatif'] });
    expect(() => lireCleDEspace('groups.json?!relatif=x')).toThrow(/sous-liste/);
    for (const vide of ['groups.json?!', 'groups.json?!relatif,,inclut', 'groups.json?!relatif,']) expect(() => lireCleDEspace(vide), vide).toThrow(/non vide/);
  });

  it('une UNION de marqueurs (`?champ|champ`) rend les éléments qui en portent un, dans l’ordre de la donnée', () => {
    const unions = CLES.filter((c) => lireCleDEspace(c).filtre?.unDesMarqueurs);
    expect(unions.length, 'aucune union à l’index : la preuve serait vacante').toBeGreaterThan(0);
    for (const cle of unions) {
      const lue = lireCleDEspace(cle);
      const parMarqueur = lue.filtre!.unDesMarqueurs!.map((champ) => IDS_PAR_ESPACE[cleFiltree(baseDe(lue), { champ })]);
      expect(IDS_PAR_ESPACE[cle], cle).toEqual(IDS_PAR_ESPACE[baseDe(lue)].filter((id) => parMarqueur.some((ids) => ids.includes(id))));
      for (const ids of parMarqueur) expect(IDS_PAR_ESPACE[cle].length, cle).toBeGreaterThan(ids.length);
    }
    expect(() => lireCleDEspace('gods.json?miracles|')).toThrow(/non vide/);
  });

  it('une SOUS-LISTE MARQUÉE indexée (`?!champ,…`) a pour ids les entrées du document qu’admet `dansLaSousListe`, dans l’ordre de la donnée', () => {
    const sousListes = CLES.filter((c) => lireCleDEspace(c).filtre?.horsMarqueurs);
    expect(sousListes.length, 'aucune sous-liste à l’index : la preuve serait vacante').toBeGreaterThan(0);
    const vues = new Set<string>();
    for (const f of DOCUMENTS) {
      const desSousListes = sousListes.filter((cle) => lireCleDEspace(cle).fichier === f);
      if (!desSousListes.length) continue;
      const entrees: unknown = JSON.parse(readFileSync(`src/data/${f}`, 'utf8'));
      expect(Array.isArray(entrees), f).toBe(true);
      for (const cle of desSousListes) {
        const lue = lireCleDEspace(cle);
        expect(lue.niche, cle).toBeUndefined();
        const admises = (entrees as readonly { readonly id: string }[]).filter((e) => dansLaSousListe(lue.filtre as SousListeMarquee, e)).map((e) => e.id);
        expect(IDS_PAR_ESPACE[cle], cle).toEqual(admises);
        vues.add(cle);
      }
    }
    expect(vues, 'une sous-liste dont le fichier n’est pas un document de src/data').toEqual(new Set(sousListes));
  });

  it('un vocabulaire (`VOCABULAIRES`) est un espace indexé ssi une source le prend pour univers ou pool ou un type de `TYPES` pour espace, ses ids dans l’ordre de sa table', () => {
    const sources = SOURCES_AU_CATALOGUE.map(([, s]) => s);
    const designes = new Set([...sources.flatMap((s) => [s.univers, s.pool ?? s.univers]), ...Object.values(TYPES).map((t) => t.espace)].filter((c) => vocabulaireDuFichier(c) !== undefined));
    expect(designes, 'un registre TS d’art déclaré espace d’un type (#2968 P-art)').toContain('vocabulaire:fonds');
    expect(CLES.filter((c) => vocabulaireDuFichier(c) !== undefined).sort()).toEqual([...designes].sort());
    for (const cle of designes) expect(IDS_PAR_ESPACE[cle], cle).toEqual(Object.keys(VOCABULAIRES[vocabulaireDuFichier(cle) as keyof typeof VOCABULAIRES]));
  });

  it('un vocabulaire qui donne ses LIBELLÉS à une source porte exactement les ids de son univers', () => {
    const fautes = SOURCES_AU_CATALOGUE.flatMap(([nom, s]) => {
      if (!('vocabulaire' in s.libelle)) return [];
      const univers = [...IDS_PAR_ESPACE[s.univers]].sort();
      const libelles = Object.keys(VOCABULAIRES[s.libelle.vocabulaire]).sort();
      return JSON.stringify(univers) === JSON.stringify(libelles) ? [] : [`${nom} : ${s.univers} ≠ vocabulaire:${s.libelle.vocabulaire}`];
    });
    expect(fautes).toEqual([]);
  });

  it('chaque entrée OUVERTE (`?specsOpen`) dont les `specs` sont un espace a l’espace de leurs libellés, NON VIDE', () => {
    const fautes: string[] = [];
    let mesurees = 0;
    for (const cle of CLES.filter((c) => c.endsWith('?specsOpen'))) {
      const { fichier } = lireCleDEspace(cle);
      for (const id of IDS_PAR_ESPACE[cle]) {
        const specs = cleDesSpecs(fichier, id);
        if (!(specs in IDS_PAR_ESPACE)) continue;
        mesurees++;
        if (!IDS_PAR_ESPACE[cleDesLibelles(specs)]?.length) fautes.push(cleDesLibelles(specs));
      }
    }
    expect(mesurees, 'aucune entrée ouverte à catalogue : la preuve serait vacante').toBeGreaterThan(10);
    expect(fautes).toEqual([]);
  });

  it('les racines s’écrivent `\'fichier.json\': [` — la graphie que lisent les migrations datées (`scripts/migrations/2026-09-01-1463-*.mjs`)', () => {
    const texte = entreeDe(resolve(__dirname, '../_ids.generated.ts')).text;
    expect(texte).toMatch(/'careers\.json':\s*\[/);
  });
});

describe('AMORÇAGE — la co-descente relève les collections sans lire l’index', () => {
  const NEUVE = 'competence-neuve-du-meme-commit';
  const schema = z.strictObject({
    lignes: listeCle(z.strictObject({ id: z.string(), competence: idDe('skill'), designee: refOuSpec('skill').optional() }), 'id', { espace: {} }),
  });
  const donnee = { lignes: [{ id: 'a', competence: NEUVE, designee: { id: 'art', spec: 'spec-neuve-du-meme-commit' } }] };

  it('un espace neuf et ses désignateurs se mesurent avant d’être à l’index', () => {
    expect(collectionsDuDocument(schema, donnee).map((c) => [c.suite, c.marque.forme, c.ids])).toEqual([['lignes', 'liste', ['a']]]);
  });

  it('au parse, la même donnée est refusée contre l’index', () => {
    expect(parserSousCatalogue(schema, donnee, catalogueDuProcessus()).success).toBe(false);
    expect(() => jugerSousCatalogue(catalogueDuProcessus(), () => mesureDuParse(schema, donnee))).toThrow(/invalide au parse normal/);
  });
});

describe('AMORÇAGE — `npm run gen` répare un index illisible', () => {
  it('un index en conflit, vide ou sans `IDS_PAR_ESPACE` n’est pas chargeable ; la table vide et l’index courant le sont', () => {
    const courant = entreeDe(resolve(__dirname, '../_ids.generated.ts')).text;
    const conflit = `<<<<<<< HEAD\n${courant}=======\n${courant}>>>>>>> autre\n`;
    expect([conflit, '', 'export const IDS_PAR_DATASET = {};\n', TABLE_VIDE, courant].map(indexChargeable)).toEqual([false, false, false, true, true]);
  });

  it('la phase 2 exige chaque singleton de la bibliothèque dès l’amorce des racines', () => {
    const courant = entreeDe(resolve(__dirname, '../_racines-vivantes.generated.ts')).text;
    const amorce = amorceDesRacines();
    const surDisque = (relatif: string) => existsSync(resolve(__dirname, '..', relatif));
    const chargeable = (texte: string) => moduleChargeable(texte, amorce, surDisque);
    const vide = 'export const BIBLIOTHEQUE = {};\nexport const RACINES_VIVANTES = {};\n';
    const mauvaisSingleton = amorce.texte.replace(/('siege-engines\.json': )r\d+,/, '$1r0,');
    const sansExport = courant.replace('export const RACINES_VIVANTES', 'export const AUTRE');
    expect(mauvaisSingleton).not.toBe(amorce.texte);
    expect([courant, amorce.texte, vide, mauvaisSingleton, sansExport].map(chargeable)).toEqual([true, true, false, false, false]);
    expect(moduleChargeable(courant, amorce, (relatif) => relatif !== './stakes.json' && surDisque(relatif))).toBe(false);
  });

  it('la phase 2 sur une table VIDE rend le même index que sur la table courante', () => {
    const table = 'export const IDS_PAR_ESPACE = {};';
    const crochets = `export async function resolve(s, c, n) { return /_ids\\.generated(\\.ts)?$/.test(s) ? { url: 'data:text/javascript,' + encodeURIComponent(${JSON.stringify(table)}), shortCircuit: true } : n(s, c); }`;
    const code = [
      "import { register } from 'node:module';",
      `register('data:text/javascript,' + encodeURIComponent(${JSON.stringify(crochets)}));`,
      "const { IDS_PAR_ESPACE } = await import('./src/data/_ids.generated.ts');",
      "const { indexDesIds } = await import('./scripts/gen-espaces.mts');",
      'console.log(JSON.stringify({ vue: Object.keys(IDS_PAR_ESPACE).length, index: Object.fromEntries((await indexDesIds()).table) }));',
    ].join('\n');
    const r = spawnSync(process.execPath, ['--import', 'tsx', '--input-type=module', '-e', code], { encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
    expect(r.status, r.stderr).toBe(0);
    const { vue, index } = JSON.parse(r.stdout.trim().split('\n').pop()!) as { vue: number; index: Record<string, string[]> };
    expect(vue, 'la table vue par l’enfant n’est pas la table vide').toBe(0);
    expect(index).toEqual(IDS_PAR_ESPACE);
  }, 60_000);

  it('`rendre()` sans index sur disque LÈVE en nommant `AMORCAGE_EN_DEUX_TEMPS`, l’exception au contrat pur (#2203 A2)', () => {
    const vide = mkdtempSync(join(tmpdir(), 'a2-amorcage-'));
    try {
      const tsx = pathToFileURL(createRequire(import.meta.url).resolve('tsx')).href;
      const module = pathToFileURL(fileURLToPath(new URL('../../../scripts/gen-espaces.mts', import.meta.url))).href;
      const code = `const { rendre } = await import(${JSON.stringify(module)}); try { await rendre(); console.log('RENDU'); } catch (e) { console.log(e.message); }`;
      const r = spawnSync(process.execPath, ['--import', tsx, '--input-type=module', '-e', code], { cwd: vide, encoding: 'utf8', maxBuffer: 64 * 1024 * 1024 });
      expect(r.status, r.stderr).toBe(0);
      expect(r.stdout).toContain(AMORCAGE_EN_DEUX_TEMPS);
    } finally {
      rmSync(vide, { recursive: true, force: true });
    }
  }, 60_000);
});

describe('GRAPHIE DES SUITES — `suiteAvecPas` écrit, `pasDeLaSuite` et `estPrefixeDeSuite` lisent', () => {
  const PAS: readonly PasDeSuite[] = [{ champ: 'specs' }, { cle: 'art' }, { rang: true }];

  it('aller-retour `pasDeLaSuite(suiteAvecPas(…))` sur chaque forme de pas, en premier pas et après chacune', () => {
    for (const premier of PAS) {
      expect(pasDeLaSuite(suiteAvecPas('', premier))).toEqual([premier]);
      for (const second of PAS) expect(pasDeLaSuite(suiteAvecPas(suiteAvecPas('', premier), second))).toEqual([premier, second]);
    }
    expect(pasDeLaSuite('')).toEqual([]);
  });

  it('`estPrefixeDeSuite` : la racine, la suite elle-même, un point suivi de `.champ` ou `[…]` ; pas un préfixe de nom', () => {
    const cas: [string, string, boolean][] = [
      ['', '[art].specs', true],
      ['[art].specs', '[art].specs', true],
      ['[art]', '[art].specs', true],
      ['lots', 'lots[].items', true],
      ['cran', 'cranCRB', false],
      ['[art].spec', '[art].specs', false],
    ];
    for (const [prefixe, suite, attendu] of cas) expect([prefixe, suite, estPrefixeDeSuite(prefixe, suite)]).toEqual([prefixe, suite, attendu]);
  });
});

describe('MARQUEUR — un seul prédicat', () => {
  it('une entrée PORTE le marqueur quand le champ est présent, ni `false` (décochage au Codex), ni vide', () => {
    const racine = [{ id: 'coche', m: true }, { id: 'decoche', m: false }, { id: 'absent' }, { id: 'objet', m: { h: 1 } }, { id: 'liste-vide', m: [] }, { id: 'liste', m: ['x'] }, { id: 'texte', m: 'Aqshy' }];
    expect(racine.filter((e) => porteLeChampMarqueur(e, 'm')).map((e) => e.id)).toEqual(['coche', 'objet', 'liste', 'texte']);
  });
});
