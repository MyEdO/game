/** Garde-fou commentaires : la JSDoc orpheline, le renvoi de ligne vers du code. */
import { describe, it, expect } from 'vitest';
import { corpusDesGardes } from '../scripts/guards/lib/commentPoison.mjs';
import { scanJsdocOrphelines, scanRenvoisDeLigne } from '../scripts/guards/lib/jsdocOrphelines.mjs';

const CORPUS = corpusDesGardes();

// ---------------------------------------------------------------------------------------------
// JSDOC ORPHELINE (#5177, #2955) et RENVOI DE LIGNE vers du code (#2962). Tolérance ZÉRO, sans stock.
// Formes couvertes et faux positifs : LITTÉRAUX ci-dessous (#828).
// ---------------------------------------------------------------------------------------------

describe('garde-fou commentaires — JSDoc orpheline (#5177, #2955)', () => {
  const lignes = (rel: string, src: string) => scanJsdocOrphelines(rel, src).map((x) => x.line);

  it('cas plantés : une JSDoc suivie, après des blancs seulement, d’une autre JSDoc ne documente rien', () => {
    expect(lignes('src/x.ts', 'const a = 1;\n/** Doc perdue. */\n/** Doc de f. */\nfunction f() {}')).toEqual([2]);
    // Un tag qui documente le symbole SUIVANT fait d'un bloc à `@typedef` une JSDoc ordinaire.
    expect(lignes('src/x.ts', 'const a = 1;\n/** @typedef {number} T @type {T} */\n/** Doc de f. */\nfunction f() {}')).toEqual([2]);
    expect(lignes('src/x.ts', 'const a = 1;\n/** Doc. @param {number} x @typedef {number} T */\n/** Doc de f. */\nfunction f() {}')).toEqual([2]);
    expect(lignes('src/x.ts', 'const a = 1;\n/** @property {number} x */\n/** Doc de f. */\nfunction f() {}')).toEqual([2]);
    expect(lignes('scripts/x.mjs', 'import a from "a";\n/** Un. */\n/** Deux. */\n/** Trois. */\nexport const t = 1;')).toEqual([2, 3]);
    expect(lignes('src/x.ts', '// tête de ligne\n/** Perdue. */\n/** Doc. */\nexport const t = 1;')).toEqual([2]);
  });

  it('faux positifs écartés : le bloc d’EN-TÊTE du fichier, le code ou le commentaire de ligne entre deux, le bloc simple', () => {
    // Le bloc de DÉCLARATION déclare lui-même son symbole : `@typedef` (et ses `@property`), `@callback` (et sa signature), `@import`.
    expect(lignes('src/x.ts', 'const a = 1;\n/**\n * @typedef {{ x: number }} T\n */\n\n\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('scripts/x.mjs', 'const a = 1;\n/**\n * Résultat d’une mesure.\n * @typedef {object} T\n * @property {number} x\n */\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('scripts/x.mjs', 'const a = 1;\n/** @callback C @param {string} x @returns {void} */\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('scripts/x.mjs', "const a = 1;\n/** @import { X } from './x.mjs' */\n/** @typedef {X} Y */\n/** Doc de f. */\nfunction f() {}")).toEqual([]);
    expect(lignes('src/x.ts', '/** En-tête du module. */\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('scripts/x.mjs', '#!/usr/bin/env node\n\n/** En-tête. */\n/** Doc. */\nexport const t = 1;')).toEqual([]);
    expect(lignes('src/x.ts', 'const a = 1;\n/** Doc de b. */\nconst b = 2;\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('src/x.ts', 'const a = 1;\n/** Doc. */\n// note de ligne\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('src/x.ts', 'const a = 1;\n/* bloc simple */\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
    expect(lignes('src/x.ts', 'const a = 1;\nconst s = "/** pas un commentaire */";\n/** Doc de f. */\nfunction f() {}')).toEqual([]);
  });

  it('aucune JSDoc orpheline dans src/** ni scripts/** (tolérance ZÉRO)', () => {
    const offenders: string[] = [];
    for (const { rel, text } of CORPUS) for (const x of scanJsdocOrphelines(rel, text)) offenders.push(`${rel}:${x.line} ${x.detail}`);
    expect(offenders, `JSDoc orpheline(s) — la rattacher à son symbole ou la supprimer :\n${offenders.join('\n')}`).toEqual([]);
  });
});

describe('garde-fou commentaires — renvoi de ligne vers du code (#2962)', () => {
  const nb = (rel: string, src: string) => scanRenvoisDeLigne(rel, src).length;

  it('cas plantés : fichier de code + numéro de ligne, plage comprise, quel que soit le fichier visé', () => {
    expect(nb('src/x.ts', '// voir src/noyau/partyFlow.ts:767')).toBe(1);
    expect(nb('src/x.ts', '// voir `combatFlow.ts:521-540` puis store.ts:12')).toBe(2);
    expect(nb('src/x.ts', '/** cf. scripts/guards/lib/stock.mjs:40,\n *  et vendor/three/OrbitControls.js:9 */')).toBe(2);
    expect(nb('src/x.ts', '// fichier disparu : src/gameIso/IsoStage.tsx:257')).toBe(1);
    expect(nb('src/x.mts', '// a.mts:1 b.cts:2 c.mjs:3 d.cjs:4 e.jsx:5 f.js:6')).toBe(6);
    // Toute notation du numéro après un fichier de code : back-tick, espace, ancre d'URL, abréviation ou mot de ligne.
    for (const site of [
      '// voir `src/noyau/combatFlow.ts`:3870',
      '// voir combatFlow.ts :3870',
      '// voir src/noyau/combatFlow.ts l.3870',
      '// voir `src/noyau/creation/brouillon.ts` l.284-308',
      '// voir combatFlow.ts, l. 3870',
      '// voir combatFlow.ts (l.3870)',
      '// voir ~combatFlow.ts l.4048',
      '// voir combatFlow.ts ligne 3870',
      '// voir combatFlow.ts lignes 3870-3875',
      '// https://github.com/o/r/blob/main/src/noyau/combatFlow.ts#L3870',
      '/** `nightBands.ts` l.104/115/116 et\n *  `cascade.ts` l.57 */',
    ]) expect(nb('src/x.ts', site), site).toBeGreaterThan(0);
    expect(nb('src/x.ts', '/** `nightBands.ts` l.104/115/116 et\n *  `cascade.ts` l.57 */')).toBe(2);
  });

  it('faux positifs écartés : la réf de RÈGLE, le document, le symbole, l’extension plus longue et la chaîne', () => {
    expect(nb('src/x.ts', '// LDB 41 l.142, MDG 81 l.71')).toBe(0);
    expect(nb('src/x.ts', '// Amphibie (LDB 85 l.21, VERBATIM du desc), `magic.ts` lit sa ligne de règle EDOC 103 l.9')).toBe(0);
    expect(nb('src/x.ts', '// voir docs/raw/4e/combat.md EDOC 086 l.3 et donnees.json ligne 3')).toBe(0);
    expect(nb('src/x.ts', '// `src/geometry/iso.ts` : 0 au sud-est, `formule.ts` : 3044 arêtes')).toBe(0);
    expect(nb('src/x.ts', '// `combatFlow.ts` lignes de code, `a.ts`#ancre')).toBe(0);
    expect(nb('src/x.ts', '// voir docs/architecture.md:12 et donnees.json:3')).toBe(0);
    expect(nb('src/x.ts', '// `remplacerLeHeros` (`src/noyau/compositionDuGroupe.ts`)')).toBe(0);
    expect(nb('src/x.ts', '// le type x.tsxy:3 et x.tsxy EDOC 085 l.3')).toBe(0);
    expect(nb('src/x.ts', 'const s = "src/noyau/partyFlow.ts:767";')).toBe(0);
  });

  it('aucun renvoi de ligne vers du code dans src/** ni scripts/** (tolérance ZÉRO)', () => {
    const offenders: string[] = [];
    for (const { rel, text } of CORPUS) for (const x of scanRenvoisDeLigne(rel, text)) offenders.push(`${rel}:${x.line} ${x.detail}`);
    expect(offenders, `Renvoi(s) de ligne — renvoyer au SYMBOLE, une ligne dérive :\n${offenders.join('\n')}`).toEqual([]);
  });
});
