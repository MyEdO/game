/**
 * GARDE — un fichier de code tient en `LIMITE` lignes (#6639). Périmètre des gardes (`corpusDesGardes`), tests compris.
 * Hors mesure : le code généré, les listes de mots (`src/i18n/messages/`, `src/noyau/lexique.ts`) et les stocks de gardes, qui sont des listes ;
 * les migrations et les sondes datées, que personne ne reprend.
 */
import { describe, expect, it } from 'vitest';
import { corpusDesGardes } from '../scripts/guards/lib/commentPoison.mjs';
import type { CorpusFile } from '../scripts/guards/lib/sourceCorpus.mjs';

const LIMITE = 1000;
const HORS_MESURE = /\.generated\.|^src\/noyau\/lexique\.ts$|^src\/i18n\/messages\/|Stock\.mjs$|^scripts\/migrations\/|^scripts\/ops\/sondes\//;

type Fichier = Pick<CorpusFile, 'rel' | 'text'>;
const lignesDe = (texte: string) => (texte.match(/\n/g) ?? []).length + (/[^\n]$/.test(texte) ? 1 : 0);

/** Les fichiers trop longs de `corpus`. */
function defauts(corpus: Iterable<Fichier>): string[] {
  return [...corpus].filter(({ rel }) => !HORS_MESURE.test(rel)).map(({ rel, text }) => ({ rel, n: lignesDe(text) }))
    .filter(({ n }) => n > LIMITE).map(({ rel, n }) => `${rel} : ${n} lignes, la limite est ${LIMITE} — couper le fichier par sujet`);
}

describe('taille des fichiers de code', () => {
  const de = (rel: string, n: number) => ({ rel, text: 'x\n'.repeat(n) });

  it('un fichier au-dessus de la limite est refusé, à la limite il passe', () => {
    expect(defauts([de('src/a.ts', LIMITE + 1)])).toHaveLength(1);
    expect(defauts([de('src/a.ts', LIMITE)])).toEqual([]);
  });

  it('une liste, un fichier généré et une migration ne sont pas mesurés', () => {
    expect(defauts(['src/i18n/messages/fr/codex.ts', 'src/x.generated.ts', 'scripts/guards/lib/xStock.mjs', 'scripts/migrations/2026/x.mjs'].map((rel) => de(rel, 5000)))).toEqual([]);
  });

  it('le dépôt', () => {
    expect(defauts(corpusDesGardes())).toEqual([]);
  });
});
