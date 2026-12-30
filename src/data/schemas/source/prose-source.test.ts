/**
 * Tests du plugin Vite `wfrp:prose-source` (`scripts/source/prose-source-plugin.mjs`) — la prose
 * ADRESSÉE est matérialisée dans le module JSON servi à l'application.
 *
 * Le corpus est une FIXTURE hors dépôt (`os.tmpdir()`) : le plugin reçoit un accès au corpus par
 * injection, ce qui laisse ces tests indépendants de l'état du `Source/` réel — l'invariant testé est
 * le CÂBLAGE du plugin (filtre d'id, injection, fail-closed, rechargement), pas le corpus. Les chemins
 * de chapitre y prennent la FORME DE PRODUCTION : relatifs à la racine, séparateurs Windows.
 */
import { describe, it, expect, afterAll, vi } from 'vitest';
import { mkdtempSync, mkdirSync, writeFileSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { createServer } from 'vite';
import paquetDeTest from '../../../scenes/fixtures/paquet-de-test.json';
import { fichierDuChapitre, parseChapitre, prefixesDeChapitres } from './decoupe/chapitre.ts';
import { CH, CHAPITRE, CRLF, FICHIER, LIVRE, adresseForgee, corpusDe, forgerLeChapitre } from './corpusForge.testkit';
// @ts-expect-error - plugin ESM JS (pas de types) — même convention que `vitest.config.ts`
import { manifesteDe, proseSource, texteDuChapitre, titreDeChapitre } from '../../../../scripts/source/prose-source-plugin.mjs';
// @ts-expect-error - résolveur ESM JS (pas de types) — même convention que `vitest.config.ts`
import { materialiser, resoudreProse } from '../../../../scripts/source/resoudre.mjs';
import { violationsDesAdresses, violationsDesLivres } from '../../../../scripts/source/porteDuSource.mjs';
// Inventaire des adresses du dépôt : la DÉFINITION unique du walk (`adresses.mjs`, qui liste par la
// primitive d'ORDRE TOTAL `listerArbre`) — jamais un second balayage ici.
import { RACINE_DEPOT, fichiersAdresses, type Adresse } from '../../../../scripts/source/adresses.mjs';

const racines: string[] = [];
/**
 * Deux dossiers DISJOINTS : la racine servie par Vite, et le corpus forgé (`forgerLeChapitre`). C'est la disposition
 * réelle (`Source/` n'est pas dans le graphe de modules) — et sans elle, le corpus serait surveillé par la seule
 * surveillance de racine, ce qui rendrait la mise sous surveillance du plugin indémontrable.
 */
function fixture(): { racine: string; chapitre: string } {
  const racine = mkdtempSync(join(tmpdir(), 'prose-racine-'));
  racines.push(racine);
  mkdirSync(join(racine, 'src', 'data'), { recursive: true });
  return { racine, chapitre: forgerLeChapitre() };
}
afterAll(() => { for (const r of racines) rmSync(r, { recursive: true, force: true }); });

/** Le `this` que Rollup donne à un hook : `error` LÈVE (c'est ce qui rend le module rouge). */
function contexte() {
  const erreurs: string[] = [];
  return {
    erreurs,
    hook: {
      error(message: unknown) {
        erreurs.push(String(message));
        throw new Error(String(message));
      },
    },
  };
}

const ID = '/depot/src/data/psychology.json';

describe('plugin `wfrp:prose-source` — transform', () => {
  it('injecte le `desc` que l’adresse résout, et laisse `descRef` en place', () => {
    const { chapitre } = fixture();
    const plugin = proseSource({ corpus: corpusDe(chapitre) });
    const code = JSON.stringify([{ id: 'terreur', descRef: adresseForgee('Terreur') }]);
    const out = plugin.transform.call(contexte().hook, code, ID);
    const entree = JSON.parse(out.code)[0];
    expect(entree.desc).toContain('La Terreur est une réaction à quelque chose d\'horrible');
    expect(entree.descRef.parts).toHaveLength(1);
  });

  it('laisse INTACT un module sans adresse (aucune matérialisation = module byte-identique)', () => {
    const { chapitre } = fixture();
    const plugin = proseSource({ corpus: corpusDe(chapitre) });
    const code = JSON.stringify([{ id: 'peur', desc: 'prose écrite dans l’entrée' }]);
    expect(plugin.transform.call(contexte().hook, code, ID)).toBeNull();
  });

  it('ne touche pas un id à QUERY : `?raw` sert la FORME DISQUE', () => {
    const { chapitre } = fixture();
    const plugin = proseSource({ corpus: corpusDe(chapitre) });
    const code = JSON.stringify([{ id: 'terreur', descRef: adresseForgee('Terreur') }]);
    expect(plugin.transform.call(contexte().hook, code, `${ID}?raw`)).toBeNull();
  });

  it('FAIL-CLOSED : une empreinte divergente fait échouer le module, nommément', () => {
    const { chapitre } = fixture();
    const plugin = proseSource({ corpus: corpusDe(chapitre) });
    const adresse = adresseForgee('Terreur');
    adresse.parts[0].sum = '0000000000000000';
    const ctx = contexte();
    expect(() => plugin.transform.call(ctx.hook, JSON.stringify([{ id: 'terreur', descRef: adresse }]), ID)).toThrow();
    expect(ctx.erreurs.join('\n')).toContain('empreinte-divergente');
    expect(ctx.erreurs.join('\n')).toContain('prose-source');
  });

  it('est BYTE-STABLE : deux passes rendent le même module', () => {
    const { chapitre } = fixture();
    const plugin = proseSource({ corpus: corpusDe(chapitre) });
    const code = JSON.stringify([{ id: 'terreur', descRef: adresseForgee('Terreur') }]);
    const a = plugin.transform.call(contexte().hook, code, ID);
    const b = plugin.transform.call(contexte().hook, code, ID);
    expect(a.code).toBe(b.code);
  });
});

describe('plugin `wfrp:prose-source` — projets de campagne LIVRÉS (#680)', () => {
  /** Un projet dont un preset ADRESSE sa prose — `desc` en plus si donné (la paire interdite). */
  const projetAdresse = (desc?: string): string =>
    JSON.stringify({
      narratif: { presetsPnj: [{ id: 'p', profil: { ...(desc === undefined ? {} : { desc }), descRef: adresseForgee('Terreur') } }] },
    });

  it('un `<x>-projet.json` de `projets`, à toute profondeur, est matérialisé', () => {
    const { chapitre } = fixture();
    const plugin = proseSource({ corpus: corpusDe(chapitre) });
    const out = plugin.transform.call(contexte().hook, projetAdresse(), '/depot/projets/a/b/x-projet.json');
    expect(JSON.parse(out.code).narratif.presetsPnj[0].profil.desc).toContain('La Terreur est une réaction');
  });

  it('`desc` ET `descRef` sur un nœud de projet : le module échoue en NOMMANT le chemin JSON du nœud', () => {
    const { chapitre } = fixture();
    const plugin = proseSource({ corpus: corpusDe(chapitre) });
    const ctx = contexte();
    expect(() => plugin.transform.call(ctx.hook, projetAdresse('copie'), '/depot/projets/x/x-projet.json')).toThrow();
    expect(ctx.erreurs.join('\n')).toContain('desc-et-descRef : narratif.presetsPnj[0].profil');
  });

  it('hors des documents de prose (`?raw`, JSON de scène qui n’est pas un projet, sous-dossier de `src/data`) : rien n’est transformé', () => {
    const { chapitre } = fixture();
    const plugin = proseSource({ corpus: corpusDe(chapitre) });
    const code = projetAdresse();
    for (const id of ['/depot/projets/x/x-projet.json?raw', '/depot/projets/x/foo.json', '/depot/src/data/sous/x.json']) {
      expect(plugin.transform.call(contexte().hook, code, id), id).toBeNull();
    }
  });

  it('serveur Vite RÉEL : le preset d’un projet sort avec la prose de son adresse, à l’octet du chapitre', async () => {
    const racine = mkdtempSync(join(tmpdir(), 'prose-vite-'));
    const rel = 'projets/un-jeu/un-jeu-projet.json';
    const corpus = corpusDe(fixture().chapitre);
    // Une adresse dont la prose est un passage CONTIGU du chapitre (une table se matérialise normalisée) : le contrat lu ici.
    const ref = adresseForgee('Terreur');
    const [pnj, ...autres] = paquetDeTest.narratif.presetsPnj;
    const doc = { ...paquetDeTest, narratif: { ...paquetDeTest.narratif, presetsPnj: [{ ...pnj, profil: { ...pnj.profil, descRef: ref } }, ...autres] } };
    mkdirSync(join(racine, dirname(rel)), { recursive: true });
    writeFileSync(join(racine, rel), JSON.stringify(doc));
    const attendu = (resoudreProse({ descRef: ref }, corpus.lire) as { md: string }).md;
    expect(CHAPITRE, 'le texte est celui du chapitre').toContain(attendu);

    const server = await createServer({
      configFile: false,
      root: racine,
      logLevel: 'silent',
      server: { middlewareMode: true, watch: null },
      optimizeDeps: { noDiscovery: true },
      plugins: [proseSource({ corpus })],
    });
    try {
      const module = await server.ssrLoadModule(`/${rel}`);
      expect(module.default.narratif.presetsPnj[0].profil.desc).toBe(attendu);
    } finally {
      await server.close();
      rmSync(racine, { recursive: true, force: true });
    }
  });
});

describe('plugin `wfrp:prose-source` — chapitres SERVIS EN DEV', () => {
  it('sert un chapitre par adresse à nom STABLE, plus le manifeste à chapitres ORDONNÉS', () => {
    const { chapitre } = fixture();
    const emis = servisDe(corpusDe(chapitre));
    const noms = emis.map((f) => f.fileName);
    expect(noms).toContain(`source/${LIVRE}/${CH}.md`);
    expect(noms).toContain('source/manifest.json');
    expect(emis.find((f) => f.fileName === `source/${LIVRE}/${CH}.md`)!.source).toBe(CHAPITRE);
    const manifeste = JSON.parse(emis.find((f) => f.fileName === 'source/manifest.json')!.source);
    expect(manifeste[LIVRE].abbr).toBe('LDB');
    // TABLEAU, jamais un objet à clés de chiffres : `JSON.parse` réordonne celles-ci et l'ordre des
    // chapitres du livre serait perdu au chargement.
    expect(Array.isArray(manifeste[LIVRE].chapitres)).toBe(true);
    expect(manifeste[LIVRE].chapitres[0].ch).toBe(CH);
    expect(manifeste[LIVRE].chapitres[0].fichier).toBe(FICHIER);
    // Le TITRE nomme le chapitre à l'écran, pas le nom de fichier de la découpe (`FICHIER`).
    expect(manifeste[LIVRE].chapitres[0].titre).toBe('Peur');
    expect(manifeste[LIVRE].chapitres[0].octets).toBeGreaterThan(0);
  });

  it('le TITRE d’un chapitre : ancre écartée sur la LIGNE BRUTE, HTML retiré, longueur bornée', () => {
    // L'ancre se reconnaît sur le heading SOURCE (`# _GoBack`), pas sur le titre nettoyé : `cleanTitle`
    // a déjà mangé le `_`, et deviner à partir de la forme du mot écartait de VRAIS titres.
    const titre = (md: string) => titreDeChapitre(parseChapitre(md), md);
    expect(titre('# _GoBack\n\n# Peur\n\ntexte\n')).toBe('Peur');
    expect(titre('# _gjdgxs\n\n# Terreur\n')).toBe('Terreur');
    expect(titre('# <sup>A</sup>b\n')).toBe('Ab');
    expect(titre('# _GoBack\n')).toBe('');
    // AUCUN vrai titre n'est écarté : un mot minuscule, un horodatage, un nombre restent des titres.
    expect(titre('# nains\n')).toBe('nains');
    expect(titre('# 22h00\n')).toBe('22h00');
    expect(titreDeChapitre(null)).toBe('');
    const md = `# ${'Titre interminable '.repeat(8)}\n`;
    const long = titreDeChapitre(parseChapitre(md), md);
    expect(long.length).toBeLessThanOrEqual(60);
    expect(long.endsWith('…')).toBe(true);
    const tient = 'Les Répurgateurs et la Chasse aux Sorcières dans le Reikland';
    expect(tient.length).toBe(60);
    expect(titre(`# ${tient}\n`), 'un titre de 60 caractères se rend entier').toBe(tient);
  });
});

/** Le middleware que `configureServer` pose, isolé : un serveur factice suffit — l'invariant est ce
 *  que la ROUTE rend, pas Connect. Corpus omis = celui du DÉPÔT. */
function middlewareDe(corpus?: unknown) {
  const poses: ((req: { url: string }, res: unknown, next: () => void) => void)[] = [];
  proseSource(corpus ? { corpus } : {}).configureServer({
    middlewares: { use: (fn: (typeof poses)[number]) => poses.push(fn) },
    watcher: { add: () => {}, on: () => {} },
    moduleGraph: { getModuleById: () => null, invalidateModule: () => {} },
    ws: { send: () => {} },
  });
  return (url: string) => {
    let corps = '';
    let type = '';
    let code = 200;
    let suivant = false;
    const res = {
      set statusCode(v: number) { code = v; },
      get statusCode() { return code; },
      setHeader: (k: string, v: string) => { if (k === 'Content-Type') type = v; },
      end: (t: string) => { corps = t ?? ''; },
    };
    for (const fn of poses) fn({ url }, res, () => { suivant = true; });
    return { corps, type, code, suivant };
  };
}

/**
 * Ce que le DEV SERT, dans la forme d'une liste de fichiers — l'UNIQUE voie par laquelle un chapitre
 * du `Source/` sort du dépôt. Le build de production n'émet rien (garde ci-dessous) : mesurer les
 * chapitres « émis » reviendrait à mesurer une liste vide, et la garde de FORME (ordre, octets,
 * titres) perdrait son sujet. Corpus omis = celui du DÉPÔT.
 */
function servisDe(corpus?: unknown): { fileName: string; source: string }[] {
  const servir = middlewareDe(corpus);
  const manifeste = servir('/source/manifest.json').corps;
  const out = [{ fileName: 'source/manifest.json', source: manifeste }];
  const index = JSON.parse(manifeste) as Record<string, { chapitres: { ch: string }[] }>;
  for (const [book, livre] of Object.entries(index)) {
    for (const c of livre.chapitres) {
      out.push({ fileName: `source/${book}/${c.ch}.md`, source: servir(`/source/${book}/${c.ch}.md`).corps });
    }
  }
  return out;
}

describe('plugin `wfrp:prose-source` — le `Source/` ne sort du dépôt QU’EN DEV', () => {
  it('un build de PRODUCTION n’émet aucun asset `source/**` — les livres VF ne partent pas sur le web', () => {
    // `pages.yml` publie les constructions sur GitHub Pages : un seul appel à `emitFile` publierait le corpus
    // intégral (11,0 Mo). La garde est STRUCTURELLE — elle lit le plugin, pas une sortie de build.
    //
    // DEUX volets, parce qu'aucun ne suffit :
    //  - le premier ÉNUMÈRE les hooks RÉELLEMENT déclarés (les clés de l'objet plugin), jamais une
    //    liste de noms attendus : `this.emitFile` est appelable depuis N'IMPORTE quel hook de build
    //    (`transform` et `buildStart` compris), donc une liste laisserait passer le hook qu'on n'y
    //    aurait pas pensé. Ceux qui restent sont NOMMÉS et justifiés ci-dessous ;
    //  - le second lit la SOURCE du fichier, hors commentaires : `emitFile` n'y apparaît pas.
    //
    // ANGLE MORT DÉCLARÉ : le scan textuel ne voit QUE ce fichier. Un `emitFile` atteint par un
    // module IMPORTÉ (un helper de `scripts/source/` qui recevrait le contexte Rollup) y échapperait.
    // Ce que la garde tient réellement : le plugin lui-même n'émet rien, et sa surface de hooks est
    // celle qu'on a lue. La preuve de bout en bout reste `npm run build` → `dist/source` absent.
    const plugin = proseSource({ corpus: corpusDe(fixture().chapitre) }) as Record<string, unknown>;
    // Hooks qui ne participent PAS à l'émission d'assets, chacun pour sa raison : `transform` réécrit
    // un module JSON (il rend du code, il n'émet pas de fichier) et `configureServer` ne vit qu'en
    // dev. `name`/`enforce` sont des métadonnées, pas des hooks.
    const CONNUS = new Set(['name', 'enforce', 'transform', 'configureServer']);
    const inattendus = Object.keys(plugin).filter((k) => !CONNUS.has(k));
    expect(inattendus, `hook(s) NON REVUS sur le plugin (chacun peut appeler \`this.emitFile\`) : ${inattendus.join(', ')}`).toEqual([]);
    const src = readFileSync(new URL('../../../../scripts/source/prose-source-plugin.mjs', import.meta.url), 'utf8')
      .replace(/\/\*[\s\S]*?\*\//g, ' ')
      .replace(/(^|[^:])\/\/.*$/gm, (_m, p) => p);
    expect(src.includes('emitFile'), '`emitFile` dans le plugin : le corpus repartirait en asset').toBe(false);
  });

  it('`/source/manifest.json` est servi en DEV, et son index nomme les chapitres du corpus', () => {
    const { chapitre } = fixture();
    const corpus = corpusDe(chapitre);
    const servi = middlewareDe(corpus)('/source/manifest.json');
    const liste = servisDe(corpus).find((f) => f.fileName === 'source/manifest.json')!;
    expect(servi.type).toBe('application/json; charset=utf-8');
    expect(servi.corps, 'deux lectures du même index divergent').toBe(liste.source);
    expect(JSON.parse(servi.corps)[LIVRE].chapitres[0].ch).toBe(CH);
  });

  it('`/source/<livre>/<NN>.md` rend le chapitre, et une adresse morte un 404 NOMMÉ', () => {
    const { chapitre } = fixture();
    const servir = middlewareDe(corpusDe(chapitre));
    expect(servir(`/source/${LIVRE}/${CH}.md`).corps).toBe(CHAPITRE);
    const mort = servir('/source/mer-des-griffes/99.md');
    expect(mort.code).toBe(404);
    expect(mort.corps).toContain('chapitre-introuvable : mer-des-griffes ch.99');
  });

  it('une route étrangère passe la main au serveur (aucun détournement)', () => {
    const { chapitre } = fixture();
    expect(middlewareDe(corpusDe(chapitre))('/src/data/psychology.json').suivant).toBe(true);
  });
});

describe('plugin `wfrp:prose-source` — manifeste du corpus servi', () => {
  it('l’ordre des chapitres est celui du corpus, et chaque chapitre servi porte `octets` octets du texte servi', () => {
    const corpus = corpusDe(fixture().chapitre);
    const emis = servisDe(corpus);
    const manifeste = JSON.parse(emis.find((f) => f.fileName === 'source/manifest.json')!.source) as
      Record<string, { chapitres: { ch: string; octets: number }[] }>;
    expect(Object.keys(manifeste)).toEqual(corpus.livres());
    for (const [bookId, livre] of Object.entries(manifeste)) {
      expect(livre.chapitres.map((c) => c.ch), bookId).toEqual(corpus.chapitres(bookId));
      for (const c of livre.chapitres) {
        const servi = emis.find((f) => f.fileName === `source/${bookId}/${c.ch}.md`)!.source;
        expect([c.octets, servi], `${bookId} ch.${c.ch}`).toEqual([Buffer.byteLength(servi, 'utf8'), readFileSync(corpus.chemin(bookId, c.ch)!, 'utf8').replace(/\r\n/g, '\n')]);
      }
    }
  });

  it('un chapitre écrit aux fins de ligne CRLF est servi, et compté dans `octets`, au LF', () => {
    const emis = servisDe(corpusDe(fixture().chapitre));
    const lf = '# Annexe\n\nUn chapitre écrit aux fins de ligne CRLF, que le corpus sert ramenées au LF.\n';
    expect(CRLF.texte).toBe(lf.replace(/\n/g, '\r\n'));
    const manifeste = JSON.parse(emis.find((f) => f.fileName === 'source/manifest.json')!.source) as
      Record<string, { chapitres: { ch: string; titre: string; octets: number }[] }>;
    expect(manifeste[CRLF.book].chapitres.find((c) => c.ch === CRLF.ch)).toMatchObject({ titre: 'Annexe', octets: Buffer.byteLength(lf, 'utf8') });
    expect(emis.find((f) => f.fileName === `source/${CRLF.book}/${CRLF.ch}.md`)!.source).toBe(lf);
  });
});

describe('plugin `wfrp:prose-source` — manifeste du corpus RÉEL du dépôt', () => {
  it('chaque livre extrait : manifeste et route servent chaque chapitre que la porte lit, dans son ordre, titré, à l’octet', () => {
    // Le corpus EN MÉMOIRE d'un livre, bâti des chapitres que la porte lui passe ; le livre a l'id `livre`, la porte
    // attache le vrai à chaque violation.
    const violations = violationsDesLivres((chapitres) => {
      if (chapitres.length === 0) return ['livre sans chapitre'];
      const fichiers = chapitres.map((c) => c.fichier);
      const parFichier = new Map(chapitres.map((c) => [c.fichier, c]));
      const chapitreDe = (ch: string) => parFichier.get(fichierDuChapitre(fichiers, ch) ?? '') ?? null;
      const corpus = {
        livres: () => ['livre'],
        abbr: () => '',
        chapitres: () => prefixesDeChapitres(fichiers),
        chemin: (_: string, ch: string) => chapitreDe(ch)?.fichier ?? null,
        lire: (_: string, ch: string) => chapitreDe(ch)?.parse ?? null,
        texte: (_: string, ch: string) => chapitreDe(ch)?.texte ?? null,
      };
      const servis = (manifesteDe(corpus) as Record<string, { chapitres: { ch: string; fichier: string; titre: string; octets: number }[] }>).livre.chapitres;
      const faux: string[] = [];
      if (servis.map((c) => c.fichier).join('|') !== fichiers.join('|')) faux.push('manifeste : chapitres hors de l’ordre de la porte');
      if (!servis.some((c) => c.titre)) faux.push('manifeste : aucun chapitre titré');
      for (const c of servis) {
        const { texte } = parFichier.get(c.fichier)!;
        if (texte.includes('\r')) faux.push(`${c.fichier} : texte reçu hors LF`);
        if (c.octets !== Buffer.byteLength(texte, 'utf8')) faux.push(`${c.fichier} : octets du manifeste ≠ texte`);
        if (texteDuChapitre('livre', c.ch, corpus) !== texte) faux.push(`${c.fichier} : texte servi ≠ texte`);
      }
      return faux;
    }) as { livre: string; violation: string }[];
    expect(violations.map((v) => `${v.livre} — ${v.violation}`)).toEqual([]);
  });
});

/**
 * Ce que le TRANSFORM fait des modules RÉELS du dépôt. Les cas ci-dessus éprouvent le CÂBLAGE sur une
 * fixture ; celui-ci éprouve la MATÉRIALISATION sur la donnée livrée et le `Source/` livré : hors Vite la
 * forme est celle du disque (l'adresse, sans prose), dans le module chargé la prose est là. Aucun cardinal en dur : la population est IMPRIMÉE, et ce qui
 * est asserté est l'IDENTITÉ texte-résolu ⇄ texte-injecté, entrée par entrée.
 */
describe('plugin `wfrp:prose-source` — modules RÉELS du dépôt', () => {
  /** Les `.json` des deux racines qui portent au moins une adresse, sur le DISQUE — DÉRIVÉS de
   *  l'inventaire unique (`scripts/source/adresses.mjs`, groupé par fichier), jamais d'un second
   *  balayage : ce que cette sonde voit est exactement ce que la garde de re-résolution voit. */
  function modulesAdresses(): { id: string; code: string; adresses: Adresse[] }[] {
    return fichiersAdresses().map(({ fichier, adresses }) => {
      const p = join(RACINE_DEPOT, fichier);
      return { id: p, code: readFileSync(p, 'utf8'), adresses };
    });
  }

  /** Nœud désigné par un `chemin` de l'inventaire (`[3].effects[0]`), à toute profondeur — la racine
   *  d'un document n'est pas forcément un tableau d'entrées, et le chemin le sait. */
  function noeudAu(racine: unknown, chemin: string): Record<string, unknown> | undefined {
    let cible: unknown = racine;
    for (const [, indice, cle] of chemin.matchAll(/\[(\d+)\]|\.?([^.[\]]+)/g)) {
      if (cible === null || typeof cible !== 'object') return undefined;
      cible = (cible as Record<string, unknown>)[indice ?? cle];
    }
    return cible === null || typeof cible !== 'object' ? undefined : (cible as Record<string, unknown>);
  }

  it('chaque `desc` du module SERVI est le texte que l’adresse résout — et le DISQUE n’en porte aucune', () => {
    const plugin = proseSource();
    const modules = modulesAdresses();
    const servis = new Map<string, unknown>();
    const cle = (fichier: string, chemin: string) => `${fichier} ${chemin}`;
    const surLeDisque: string[] = [];
    let adresses = 0;
    for (const { id, code, adresses: vues } of modules) {
      const servi = JSON.parse((plugin.transform.call(contexte().hook, code, id) as { code: string }).code) as unknown;
      for (const a of vues) {
        adresses += 1;
        // Une entrée ADRESSÉE ne porte pas sa prose sur le disque : les deux ensemble sont refusés au
        // parse (V1), et la copie serait la duplication que l'adressage existe pour supprimer.
        if (a.noeud.desc !== undefined) surLeDisque.push(`${id} ${a.id}`);
        servis.set(cle(a.fichier, a.chemin), noeudAu(servi, a.chemin)?.desc);
      }
    }
    // Le texte que l'adresse résout, la porte le juge (#5573) : il ne sort jamais du lecteur.
    const divergentes = violationsDesAdresses(({ adresse, prose }) =>
      (prose && servis.get(cle(adresse.fichier, adresse.chemin)) === ('md' in prose ? prose.md : undefined) ? [] : ['le module servi ne porte pas le texte de son adresse']))
      .map((v) => `${v.fichier} ${v.id} (${v.chemin}) — ${v.violation}`);
    console.log(`PROSE MATÉRIALISÉE — ${modules.length} module(s) adressé(s), ${adresses} adresse(s) sur le disque.`);
    expect(surLeDisque, `entrée(s) portant À LA FOIS l’adresse et sa copie :\n${surLeDisque.join('\n')}`).toEqual([]);
    expect(divergentes, `entrée(s) dont la prose SERVIE diverge de son adresse :\n${divergentes.join('\n')}`).toEqual([]);
  });
});

describe('plugin `wfrp:prose-source` — serveur de dev', () => {
  /**
   * Serveur Vite RÉEL (transform réel, `moduleGraph` réel, `ws` réel) sur la fixture. Le `change` est
   * ÉMIS sur le watcher réel plutôt qu'attendu du système de fichiers : sous un worker vitest, un
   * chokidar créé par Vite n'émet RIEN (mesuré — même code, même fixture : sous Node nu le `change`
   * arrive et le `full-reload` part ; sous vitest, ni en natif ni en scrutation, alors que
   * `fs.watch`/`fs.watchFile` bruts fonctionnent dans le worker). Tout ce que le PLUGIN fait est donc
   * vérifié ici ; l'unique maillon laissé à Vite est la remontée chokidar, dont la condition — le
   * dossier du livre mis sous surveillance par le plugin — est vérifiée juste en dessous.
   */
  it.each(['relatif', 'absolu'] as const)('un chapitre RÉÉCRIT, événement %s, invalide ses modules JSON et recharge la page', async (forme) => {
    const { racine, chapitre } = fixture();
    const fichierJson = join(racine, 'src', 'data', 'psychology.json');
    writeFileSync(fichierJson, JSON.stringify([{ id: 'terreur', descRef: adresseForgee('Terreur') }]), 'utf8');

    const server = await createServer({
      configFile: false,
      root: racine,
      logLevel: 'silent',
      server: { middlewareMode: true },
      plugins: [proseSource({ corpus: corpusDe(chapitre) })],
    });
    const messages: { type?: string }[] = [];
    const ws = server.ws as unknown as { send: (...a: unknown[]) => void };
    const envoi = ws.send.bind(server.ws);
    ws.send = (...a: unknown[]) => { messages.push(a[0] as { type?: string }); envoi(...a); };
    try {
      const avant = await server.transformRequest('/src/data/psychology.json');
      expect(avant?.code).toContain('La Terreur est une réaction');
      const module = [...server.moduleGraph.idToModuleMap.values()]
        .find((m) => String(m.id).includes('src/data/psychology.json'));
      expect(module?.transformResult, 'le module JSON doit être en cache avant la modification').toBeTruthy();

      // Le dossier du chapitre est SOUS SURVEILLANCE : sans ce `add`, aucun `change` ne viendrait.
      // (chokidar prend ses répertoires de façon asynchrone — d'où l'attente bornée ; la comparaison
      // passe par `resolve` parce que chokidar rend ses clés dans la forme qu'on lui a donnée.)
      const dossier = resolve(dirname(chapitre));
      const surveille = () => Object.keys(server.watcher.getWatched()).map((d) => resolve(d));
      await vi.waitFor(
        () =>
          expect(
            surveille(),
            `le plugin n’a pas mis le dossier du livre sous surveillance — surveillés : ${surveille().join(', ')}`,
          ).toContain(dossier),
        { timeout: 8_000, interval: 50 },
      );

      writeFileSync(chapitre, CHAPITRE.replace('quelque chose d\'horrible', 'quelque chose de RÉÉCRIT'), 'utf8');
      server.watcher.emit('change', forme === 'absolu' ? resolve(chapitre) : chapitre);

      expect(messages.map((m) => m?.type), 'aucun `full-reload` envoyé au navigateur').toContain('full-reload');
      expect(module?.transformResult, 'le module JSON est resté en cache : il servirait l’ancien texte').toBeNull();
      // Le chapitre est RELU (le cache du corpus a été oublié) : le texte a bougé sous l'adresse, donc
      // l'empreinte diverge et le module est ROUGE NOMMÉ — une dérive de source est bruyante, jamais
      // un texte approchant servi en silence. Sans l'oubli, l'ancien chapitre resservirait, muet.
      await expect(server.transformRequest('/src/data/psychology.json'))
        .rejects.toThrow('empreinte-divergente');
    } finally {
      await server.close();
    }
  });
});

describe('`materialiser` — pendant Node du transform', () => {
  it('une racine sans adresse traverse à l’IDENTIQUE (copie profonde, zéro matérialisation)', () => {
    const racine = { id: 'psychology', entries: [{ id: 'peur', desc: 'inline', tags: ['a', 'b'] }] };
    const res = materialiser(racine);
    expect(res.materialises).toBe(0);
    expect(JSON.stringify(res.racine)).toBe(JSON.stringify(racine));
  });

  it('la prose d’un nœud ADRESSÉ vient de l’adresse, quelle que soit la clé `desc` de la donnée', () => {
    // Un `desc` NON-CHAÎNE échappe au refus de `resoudreProse` (qui ne mord que sur la paire de
    // chaînes) : s'il était recopié, il écraserait la prose matérialisée — en silence, et seulement
    // quand il SUIT `descRef` dans l'ordre des clés.
    const { chapitre } = fixture();
    const racine = [{ id: 'terreur', descRef: adresseForgee('Terreur'), desc: null }];
    const res = materialiser(racine, { lecteur: corpusDe(chapitre).lire, chemin: () => null });
    expect(res.materialises).toBe(1);
    expect(res.racine[0].desc).toContain('La Terreur est une réaction à quelque chose d\'horrible');
  });
});
