/** Un sous-univers d’un vocabulaire nommé se lit à sa déclaration. */
import { describe, it, expect } from 'vitest';
import { readCorpus } from '../../../../scripts/guards/lib/sourceCorpus.mjs';

export type Fichier = { readonly chemin: string; readonly source: string };

const sourcesDeSrc = (): Fichier[] =>
  readCorpus(['src']).map(({ rel, text }) => ({ chemin: rel, source: text }));

const RX_DECLARATION_NOMMEE = /(?:const|let|var)\s+([A-Za-z_$][\w$]*)[^=\n]*=\s*enumNomme\s*\(/g;
/** Récepteur nommé, éventuellement CLONÉ en chemin (`X.describe(…).extract(…)`) — c'est justement le
 *  clone qui échappe au refus posé sur l'instance. */
const RX_SELECTION =
  /([A-Za-z_$][\w$]*)((?:\s*\.\s*[A-Za-z_$][\w$]*\s*\([^()]*\))*)\s*\.\s*(extract|exclude)\s*\(/g;
const RX_SELECTION_INLINE = /enumNomme\s*\(\s*\{[^{}]*\}\s*\)\s*\.\s*(extract|exclude)\s*\(/g;

/**
 * GARDE STRUCTURELLE (#1694) : `.extract(`/`.exclude(` posé sur un enum NOMMÉ. Le refus posé par
 * `enumNomme` sur l'instance ne survit pas à un clone (`.describe(…)`, `.meta(…)` rendent un nœud
 * neuf dont les méthodes zod sont intactes) — un sous-enum naîtrait alors SANS libellés, en silence.
 * Le récepteur se reconnaît par sa DÉCLARATION `const X = enumNomme(` où qu'elle vive dans `src/**`
 * (les deux sélections réelles, `defs/objets/disponibilite.ts` et `grammaire/valeurs/enums.ts`, portent sur
 * `availabilitySchema`/`difficultySchema`, deux `z.enum` NUS : elles restent légitimes).
 * Fonction PURE des sources — jouable sur une COPIE (contrôle positif).
 */
export function selectionsSurEnumNomme(fichiers: readonly Fichier[]): string[] {
  const nommes = new Set<string>();
  for (const { source } of fichiers) {
    RX_DECLARATION_NOMMEE.lastIndex = 0;
    let d: RegExpExecArray | null;
    while ((d = RX_DECLARATION_NOMMEE.exec(source))) nommes.add(d[1]);
  }
  const fautes: string[] = [];
  for (const { chemin, source } of fichiers) {
    for (const rx of [RX_SELECTION, RX_SELECTION_INLINE]) {
      rx.lastIndex = 0;
      let m: RegExpExecArray | null;
      while ((m = rx.exec(source))) {
        const inline = rx === RX_SELECTION_INLINE;
        if (!inline && !nommes.has(m[1])) continue;
        const ligne = source.slice(0, m.index).split('\n').length;
        fautes.push(`${chemin}:${ligne} .${inline ? m[1] : m[3]}()`);
      }
    }
  }
  return fautes.sort();
}

describe('un sous-univers se déclare par son propre enumNomme, jamais par .extract/.exclude', () => {
  it('aucune sélection posée sur un enum NOMMÉ dans src/**', () => {
    expect(
      selectionsSurEnumNomme(sourcesDeSrc()),
      'zod rend un sous-enum SANS les libellés du parent : déclarer le sous-univers par son propre enumNomme',
    ).toEqual([]);
  });

  it('contrôle positif : une sélection injectée dans une COPIE de source est VUE', () => {
    const copie: Fichier[] = [
      { chemin: 'a.ts', source: "export const nature = enumNomme({ physique: 'Physique', mentale: 'Mentale' });\n" },
      { chemin: 'b.ts', source: 'const sous = nature.extract([\n  ‘physique’,\n]);\n' },
      { chemin: 'c.ts', source: "const direct = enumNomme({ a: 'A', b: 'B' }).exclude(['b']);\n" },
      { chemin: 'd.ts', source: "const clone = nature.describe('x').extract(['physique']);\n" },
    ];
    expect(selectionsSurEnumNomme(copie)).toEqual([
      'b.ts:1 .extract()',
      'c.ts:1 .exclude()',
      'd.ts:1 .extract()',
    ]);
  });

  it('une sélection sur un enum NU (jamais nommé) reste légitime', () => {
    const copie: Fichier[] = [{ chemin: 'a.ts', source: "const s = nuSchema.extract(['a']);\n" }];
    expect(selectionsSurEnumNomme(copie)).toEqual([]);
  });
});
