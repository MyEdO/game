import { describe, it, expect } from 'vitest';
import type * as TS from 'typescript/ast';
import { analyserCorpus, typescript } from '../../scripts/guards/lib/dialecte.mjs';
import { readCorpus } from '../../scripts/guards/lib/sourceCorpus.mjs';
import { initialFields } from './stateFields';

/**
 * Une remise à plat de l'état se lit au manifeste (`resetFields(scope)`, `stateFields.ts`, #321) : aucun `set({…})` du
 * noyau ne remet à la main, champ par champ, au moins trois champs transitoires à leur valeur initiale. Un flux qui
 * ferme SA modale en remet un ou deux : ce n'est pas une remise à plat.
 */
const ts = typescript();
const INITIAUX = new Map(Object.entries(initialFields()));
const REMISE_A_PLAT = 3;

/** `valeur` est-elle l'écriture littérale de l'`init` du champ ? */
const estInitiale = (valeur: TS.Node, init: unknown): boolean =>
  (init === null ? valeur.kind === ts.SyntaxKind.NullKeyword
    : Array.isArray(init) ? ts.isArrayLiteralExpression(valeur) && valeur.elements.length === init.length
      : ts.isObjectLiteralExpression(valeur) && valeur.properties.length === 0);

/** Les `set({…})` et `set((s) => ({…}))` de `sf` qui remettent au moins `REMISE_A_PLAT` champs du manifeste à leur `init`. */
function remisesAPlat(sf: TS.SourceFile, rel: string): string[] {
  const sites: string[] = [];
  const corps = (n: TS.Node): TS.Node => (ts.isParenthesizedExpression(n) ? corps(n.expression) : ts.isArrowFunction(n) ? corps(n.body) : n);
  const visiter = (n: TS.Node): void => {
    if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'set' && n.arguments.length) {
      const pose = corps(n.arguments[0]!);
      const champs = ts.isObjectLiteralExpression(pose)
        ? pose.properties.flatMap((p) => (ts.isPropertyAssignment(p) && ts.isIdentifier(p.name) && INITIAUX.has(p.name.text)
          && estInitiale(p.initializer, INITIAUX.get(p.name.text)) ? [p.name.text] : [])) : [];
      if (champs.length >= REMISE_A_PLAT) sites.push(`${rel}:${sf.text.slice(0, n.expression.end).split('\n').length} ${champs.join(', ')}`);
    }
    n.forEachChild(visiter);
  };
  visiter(sf);
  return sites;
}

function mesurer(fichiers: readonly { rel: string; text: string }[]): string[] {
  const sites: string[] = [];
  for (const { fichier, sourceFile } of analyserCorpus(fichiers)) if (sourceFile) sites.push(...remisesAPlat(sourceFile, fichier.rel));
  return sites;
}

describe('remise à plat de l’état : par le manifeste, jamais à la main', () => {
  it('aucun `set({…})` du noyau ne relit la liste des champs transitoires', () => {
    expect(mesurer(readCorpus(['src/noyau'])), 'déclare un contexte (`ResetScope`, stateFields.ts) et pose `...resetFields(scope)`').toEqual([]);
  });

  it('MORSURE : trois champs remis à la main sont vus, deux ne le sont pas', () => {
    const [a, b, c] = [...INITIAUX].filter(([, v]) => v === null).map(([k]) => k);
    expect(mesurer([{ rel: 'x.ts', text: `set({ ${a}: null, ${b}: null, ${c}: null });` }])).toEqual([`x.ts:1 ${a}, ${b}, ${c}`]);
    expect(mesurer([{ rel: 'x.ts', text: `set((s) => ({ ${a}: null, ${b}: null, ${c}: s.${c} }));` }])).toEqual([]);
  });
});
