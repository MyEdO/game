import { describe, expect, it } from 'vitest';
import type * as TS from 'typescript/ast';
import { analyserCorpus, typescript, type FichierSource } from '../scripts/guards/lib/dialecte.mjs';
import { porteDeTousLesProjets } from '../scripts/guards/lib/porteDesProjets.mjs';
import { RACINES_PRESENTES } from '../scripts/guards/lib/racinesPresentes.mjs';
import { readCorpus } from '../scripts/guards/lib/sourceCorpus.mjs';
import { fr } from './i18n/messages/fr';

/**
 * MESSAGES LUS (#4574) — une clé du catalogue français se lit dans le code de production.
 * PRIMITIVE : arbre syntaxique (`analyserCorpus`), littéraux et gabarits.
 * PÉRIMÈTRE : `RACINES_PRESENTES`, `scripts` et les JSON de `src/data` et des projets ; ni essai, ni kit, ni migration.
 * LECTURE : la clé est un littéral, ou un gabarit la forme : sa tête porte le domaine, chacun de ses trous un mot du code
 * ou de la donnée, que peut allonger un suffixe collé (`${geste}All`).
 * ANGLE MORT : un mot employé ailleurs suffit à un trou, donc une clé d'une famille à gabarit peut garder un lecteur qu'elle n'a plus.
 * BASELINE : aucune.
 */
type Gabarit = readonly string[];

const CATALOGUE = 'src/i18n/messages/';

/** Les littéraux, les mots (littéraux et noms de propriété) et les gabarits de `fichiers`. */
function lectures(fichiers: Iterable<FichierSource>, json: Iterable<FichierSource> = []) {
  const ts = typescript();
  const litteraux = new Set<string>(), mots = new Set<string>(), gabarits = new Map<string, Gabarit>();
  const visiter = (n: TS.Node): void => {
    if (ts.isStringLiteralLikeNode(n)) litteraux.add(n.text);
    else if (ts.isTemplateExpression(n)) {
      const g = [n.head.text, ...n.templateSpans.map((s) => s.literal.text)];
      gabarits.set(g.join('\0'), g);
    } else if (ts.isIdentifier(n)) mots.add(n.text);
    n.forEachChild(visiter);
  };
  for (const { sourceFile } of analyserCorpus(fichiers)) if (sourceFile) visiter(sourceFile);
  for (const { text } of json) for (const [, mot] of text.matchAll(/"([^"\\]+)"/g)) litteraux.add(mot);
  return { litteraux, mots, gabarits: [...gabarits.values()] };
}

/** Les clés de `cles` qu'aucune de ces lectures ne forme. */
function sansLecteur(cles: readonly string[], { litteraux, mots, gabarits }: ReturnType<typeof lectures>): string[] {
  const points = (s: string): number[] => [...s.matchAll(/\./g)].map((m) => m.index);
  const suffixes = gabarits.filter((g) => g.length === 2 && g[0] === '' && /^[A-Z]\w+$/.test(g[1])).map((g) => g[1]);
  const connu = (s: string): boolean => s === '' || litteraux.has(s) || mots.has(s) || /^\d+$/.test(s)
    || suffixes.some((x) => s.endsWith(x) && s !== x && connu(s.slice(0, -x.length)))
    || points(s).some((i) => connu(s.slice(0, i)) && connu(s.slice(i + 1)));
  const forme = (cle: string, [fixe, ...suite]: Gabarit): boolean => {
    if (!cle.startsWith(fixe)) return false;
    const reste = cle.slice(fixe.length);
    return suite.length === 0 ? reste === '' : Array.from({ length: reste.length + 1 }, (_, i) => i).some((i) => forme(reste.slice(i), suite) && connu(reste.slice(0, i)));
  };
  /** Le gabarit à tête variable lit la clé dont cette tête est un littéral à domaine. */
  const lit = (cle: string, g: Gabarit): boolean => (g[0].includes('.')
    ? forme(cle, g)
    : g[0] === '' && points(cle).some((i) => cle.slice(0, i).includes('.') && litteraux.has(cle.slice(0, i)) && forme(cle.slice(i), g.slice(1))));
  return cles.filter((cle) => !litteraux.has(cle) && !gabarits.some((g) => lit(cle, g)));
}

const vues = (cles: readonly string[], ...textes: string[]) => sansLecteur(cles, lectures(textes.map((text, i) => ({ rel: `src/sonde${i}.ts`, text }))));

describe('messages lus — aucune clé du catalogue sans lecteur', () => {
  it('le catalogue français', () => {
    const porte = porteDeTousLesProjets;
    const code = readCorpus([...RACINES_PRESENTES, 'scripts'], { porte }).filter(({ rel }) => !rel.startsWith(CATALOGUE) && !rel.startsWith('scripts/migrations/'));
    expect(sansLecteur(Object.keys(fr), lectures(code, readCorpus(['src/data', 'projets'], { exts: ['.json'], porte })))).toEqual([]);
  }, 120_000);

  it('morsure : une clé que rien ne nomme, ou dont le trou ne prend aucun mot du code', () => {
    expect(vues(['a.b'], "t('a.c')")).toEqual(['a.b']);
    expect(vues(['refus.loin'], 't(`refus.${code}`)')).toEqual(['refus.loin']);
    expect(vues(['a.nom'], 'const nom = t(`${x}.${y}`)')).toEqual(['a.nom']);
  });

  it('lue : littérale, par un gabarit dont le mot existe, ou par un suffixe à une clé nommée', () => {
    expect(vues(['a.b'], "t('a.b')")).toEqual([]);
    expect(vues(['refus.loin', 'refus.loin.bref'], "const r = { loin: 1 }; t(`refus.${code}${long ? '' : '.bref'}`)")).toEqual([]);
    expect(vues(['a.b.sansCompte'], "dire('a.b'); t(`${cle}.sansCompte`)")).toEqual([]);
    expect(vues(['a.lancerAll'], "const v = toutes ? `${g}All` : 'lancer'; t(`a.${v}`)")).toEqual([]);
  });
});
