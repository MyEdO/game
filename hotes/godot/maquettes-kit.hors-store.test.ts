/**
 * LA MARQUE DES PRIMITIVES DES MAQUETTES (#4585, règle 2 de `docs/plans/2026-11-21-maquettes-en-donnees.md`) : seule
 * une primitive du kit écrit `data-primitive` (la racine qu'elle émet) ou `data-emplacement` (ce qu'elle laisse remplir),
 * que le relevé `brut` de `rendre.mjs` lit. Le kit (`KIT`, #5236) : le kit commun `hotes/kit`, et les fichiers de
 * `cibles/propositions/sources/` qui écrivent une primitive. Toute écriture
 * de l'une de ces marques ailleurs sous `sources/` ou `hotes/kit` est refusée. Toute page qui charge `gestes.js` charge
 * le paquet du kit commun juste avant. La tête du kit (polices, jetons `:root`, matières) n'a qu'une source, `hotes/kit/jetons.css`,
 * que `kit.css` et `gestes.css` importent : aucune autre feuille de `sources/` ou `hotes/kit` ne déclare `:root` ni
 * `@font-face` ; `gestes.css` importe les feuilles que `kit.css` importe. Une primitive que le kit commun exporte ne se
 * définit dans aucun fichier du kit des maquettes.
 */
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import * as Kit from './cibles/propositions/sources/paquet-du-kit';
import { listerEntrees } from '../../scripts/guards/lib/lister.mjs';

const RACINE = fileURLToPath(new URL('../../', import.meta.url));
const SOURCES = 'hotes/godot/cibles/propositions/sources/';
/** Le kit, depuis la racine : un dossier (fini par `/`) et tout ce qu'il contient, ou un fichier. */
const KIT = ['hotes/kit/', ...['gestes.js', 'lieux-et-nuit/commun.js', 'outils/outils.js'].map((f) => `${SOURCES}${f}`)];
/** Une marque écrite : en attribut, par `dataset` ou par `setAttribute`. */
const ECRITURE = /data-(?:primitive|emplacement)\s*=|dataset\.(?:primitive|emplacement)\s*=(?!=)|setAttribute\(\s*['"`]data-(?:primitive|emplacement)/;

/** Le chemin `chemin` est-il l'entrée `k` du kit, ou sous elle ? */
const sous = (k: string, chemin: string) => (k.endsWith('/') ? chemin.startsWith(k) : chemin === k);
const dansLeKit = (chemin: string) => KIT.some((k) => sous(k, chemin));
/** Les lignes de `fichiers` qui écrivent une marque, `chemin:ligne`. PURE. */
const ecritures = (fichiers: { chemin: string; texte: string }[]) => fichiers
  .flatMap(({ chemin, texte }) => texte.split('\n').flatMap((l, k) => (ECRITURE.test(l) ? [`${chemin}:${k + 1}`] : [])));
/** Les lignes de `fichiers` (chemin depuis la racine, texte) hors du kit qui écrivent une marque. PURE. */
const ecrituresHorsDuKit = (fichiers: { chemin: string; texte: string }[]) => ecritures(fichiers.filter(({ chemin }) => !dansLeKit(chemin)));

/** Les fichiers de code de `dossier` (depuis la racine), récursivement. */
const fichiersDe = (dossier: string): string[] => listerEntrees(join(RACINE, dossier)).entrees.flatMap(({ nom, nature }) => (nature === 'directory'
  ? fichiersDe(`${dossier}${nom}/`)
  : /\.(?:js|mjs|ts|html|css)$/.test(nom) ? [`${dossier}${nom}`] : []));

describe('data-primitive', () => {
  it('ne s’écrit que dans le kit, que chaque entrée du kit écrit', () => {
    const fichiers = [...fichiersDe(SOURCES), ...fichiersDe('hotes/kit/')].map((chemin) => ({ chemin, texte: readFileSync(join(RACINE, chemin), 'utf8') }));
    expect(KIT.filter((k) => !ecritures(fichiers.filter(({ chemin }) => sous(k, chemin))).length)).toEqual([]);
    expect(ecrituresHorsDuKit(fichiers)).toEqual([]);
  });

  it('refuse chaque forme d’écriture hors du kit, et la laisse au kit', () => {
    const texte = '<div data-primitive="x">\ne.dataset.emplacement = "y"\ne.setAttribute(\'data-primitive\', "z")\ne.matches("[data-primitive]")\ne.dataset.primitive === "x"';
    expect(ecrituresHorsDuKit([{ chemin: `${SOURCES}rendu.js`, texte }, { chemin: `${SOURCES}gestes.js`, texte }, { chemin: 'hotes/kit/kit.ts', texte }]))
      .toEqual([`${SOURCES}rendu.js:1`, `${SOURCES}rendu.js:2`, `${SOURCES}rendu.js:3`]);
  });
});

/** Les classes que seule leur primitive du kit écrit : la classe, la primitive. */
const CLASSES_DU_KIT = [['cadre', 'cadre'], ['action-de-coin', 'actionDeCoin']];
/** Les lignes de `fichiers` hors de `hotes/kit/` qui écrivent la classe `classe` à la main, `chemin:ligne`. PURE. */
const ecriteALaMain = (classe: string, fichiers: { chemin: string; texte: string }[]) => fichiers
  .filter(({ chemin }) => !chemin.startsWith('hotes/kit/'))
  .flatMap(({ chemin, texte }) => texte.split('\n').flatMap((l, k) => (new RegExp(`class="[^"]*(?<![\\w-])${classe}(?![\\w-])`).test(l) ? [`${chemin}:${k + 1}`] : [])));

describe('les classes du kit', () => {
  it.each(CLASSES_DU_KIT)('%s ne s’écrit que par `Kit.%s`', (classe) => {
    expect(ecriteALaMain(classe, fichiersDe(SOURCES).map((chemin) => ({ chemin, texte: readFileSync(join(RACINE, chemin), 'utf8') })))).toEqual([]);
  });
});

describe('les pages des maquettes', () => {
  it('chargent le paquet du kit commun juste avant gestes.js ; rendu.html, puis rendu.js', () => {
    const scripts = (chemin: string) => [...readFileSync(join(RACINE, chemin), 'utf8').matchAll(/<script src="([^"]+)"/g)]
      .map(([, src]) => relative(RACINE, join(RACINE, chemin, '..', src ?? '')).split('\\').join('/'));
    const pages = fichiersDe(SOURCES).filter((chemin) => chemin.endsWith('.html') && scripts(chemin).includes(`${SOURCES}gestes.js`));
    expect(pages).toContain(`${SOURCES}rendu.html`);
    for (const page of pages) {
      const s = scripts(page);
      expect(s[s.indexOf(`${SOURCES}gestes.js`) - 1], page).toBe('dist/maquettes-kit/kit.js');
    }
    expect(scripts(`${SOURCES}rendu.html`)).toEqual(['dist/maquettes-kit/kit.js', `${SOURCES}gestes.js`, `${SOURCES}rendu.js`]);
  });
});

/** La source unique de la tête du kit, depuis la racine. */
const JETONS = 'hotes/kit/jetons.css';
/** Les lignes de `fichiers` hors de `JETONS` qui déclarent `:root` ou `@font-face`, `chemin:ligne`. PURE. */
const tetesHorsDesJetons = (fichiers: { chemin: string; texte: string }[]) => fichiers
  .filter(({ chemin }) => chemin !== JETONS)
  .flatMap(({ chemin, texte }) => texte.split('\n').flatMap((l, k) => (/:root\b|@font-face/.test(l) ? [`${chemin}:${k + 1}`] : [])));

describe('la tête du kit', () => {
  it('ne vit que dans jetons.css, que kit.css et gestes.css importent avec les mêmes feuilles', () => {
    const feuilles = [...fichiersDe(SOURCES), ...fichiersDe('hotes/kit/')].filter((chemin) => chemin.endsWith('.css'))
      .map((chemin) => ({ chemin, texte: readFileSync(join(RACINE, chemin), 'utf8') }));
    expect(tetesHorsDesJetons(feuilles)).toEqual([]);
    expect(feuilles.find(({ chemin }) => chemin === JETONS)?.texte).toMatch(/:root\{/);
    const importe = (chemin: string) => [...readFileSync(join(RACINE, chemin), 'utf8').matchAll(/@import url\(([^)]+)\)/g)]
      .map(([, url]) => relative(RACINE, join(RACINE, chemin, '..', url ?? '')).split('\\').join('/'));
    expect(importe('hotes/kit/kit.css')).toEqual([JETONS, 'hotes/kit/ronds.css', 'hotes/kit/plaques.css', 'hotes/kit/titres.css', 'hotes/kit/cadres.css', 'hotes/kit/lignes.css',
      'hotes/kit/jauges.css', 'hotes/kit/portraits.css', 'hotes/kit/pages.css', 'hotes/kit/onglets.css', 'hotes/kit/bourses.css', 'hotes/kit/saisies.css', 'hotes/kit/bulles.css', 'hotes/kit/recit.css', 'hotes/kit/jet.css', 'hotes/kit/etapes.css', 'hotes/kit/pieces.css', 'hotes/kit/bandeau.css']);
    expect(importe(`${SOURCES}gestes.css`)).toEqual(importe('hotes/kit/kit.css'));
  });
});

/** Les noms d'export de `exports` que `fichiers` définissent (`const`, `let`, `function`), triés. PURE. */
const redefinis = (fichiers: { texte: string }[], exports: string[]) => [...new Set(fichiers
  .flatMap(({ texte }) => [...texte.matchAll(/\b(?:const|let|function)\s+(\w+)/g)].map(([, n]) => n ?? '')))]
  .filter((n) => exports.includes(n)).sort();

describe('une primitive du kit commun', () => {
  it('ne se définit pas dans le kit des maquettes, qui la lit sous `Kit`', () => {
    const fichiers = KIT.filter((k) => k.startsWith(SOURCES)).map((chemin) => ({ texte: readFileSync(join(RACINE, chemin), 'utf8') }));
    expect(redefinis(fichiers, Object.keys(Kit))).toEqual([]);
  });
});
