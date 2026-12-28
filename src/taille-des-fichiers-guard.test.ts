/**
 * GARDE — un fichier de code neuf tient en `LIMITE` lignes (#6639). Un fichier plus long que la limite est au stock
 * `scripts/guards/taille-des-fichiers-stock.json` avec le nombre de lignes qu'il ne dépasse plus, compté à la centaine
 * supérieure : une ligne de plus ne se paie pas d'un cran, une centaine si. Périmètre des gardes (`corpusDesGardes`), tests compris.
 * Hors mesure : le code généré, les listes de mots (`src/i18n/messages/`, `src/noyau/lexique.ts`) et les stocks de gardes, qui sont des listes ;
 * les migrations et les sondes datées, que personne ne reprend.
 */
import { describe, expect, it } from 'vitest';
import { corpusDesGardes } from '../scripts/guards/lib/commentPoison.mjs';
import type { CorpusFile } from '../scripts/guards/lib/sourceCorpus.mjs';
import stock from '../scripts/guards/taille-des-fichiers-stock.json';

const STOCK: Readonly<Record<string, number>> = stock;

const LIMITE = 1000;
const HORS_MESURE = /\.generated\.|^src\/noyau\/lexique\.ts$|^src\/i18n\/messages\/|Stock\.mjs$|^scripts\/migrations\/|^scripts\/ops\/sondes\//;

type Fichier = Pick<CorpusFile, 'rel' | 'text'>;
const lignesDe = (texte: string) => (texte.match(/\n/g) ?? []).length + (/[^\n]$/.test(texte) ? 1 : 0);

/** Les défauts de `corpus` contre `stock` : fichiers trop longs, et lignes du stock sans objet. */
function defauts(corpus: Iterable<Fichier>, stock: Readonly<Record<string, number>>): string[] {
  const vus = new Map<string, number>();
  for (const { rel, text } of corpus) if (!HORS_MESURE.test(rel)) vus.set(rel, lignesDe(text));
  const longs = [...vus].flatMap(([rel, n]) => {
    if (n <= LIMITE) return [];
    const admis = stock[rel] as number | undefined;
    if (admis === undefined) return [`${rel} : ${n} lignes, la limite est ${LIMITE} — couper le fichier par sujet`];
    return n > admis ? [`${rel} : ${n} lignes, ${admis} au stock — ce fichier ne s'allonge plus, écrire dans un module à côté`] : [];
  });
  const perimees = Object.keys(stock).filter((rel) => (vus.get(rel) ?? 0) <= LIMITE)
    .map((rel) => `${rel} : au stock, et absent ou sous la limite — retirer la ligne du stock`);
  return [...longs, ...perimees];
}

describe('taille des fichiers de code', () => {
  const de = (rel: string, n: number) => ({ rel, text: 'x\n'.repeat(n) });

  it('un fichier neuf au-dessus de la limite est refusé, à la limite il passe', () => {
    expect(defauts([de('src/a.ts', LIMITE + 1)], {})).toHaveLength(1);
    expect(defauts([de('src/a.ts', LIMITE)], {})).toEqual([]);
  });

  it('un fichier du stock raccourcit, il n’allonge pas ; revenu sous la limite ou disparu, il quitte le stock', () => {
    const stock = { 'src/a.ts': 1500 };
    expect(defauts([de('src/a.ts', 1501)], stock)).toHaveLength(1);
    expect(defauts([de('src/a.ts', 1400)], stock)).toEqual([]);
    expect(defauts([de('src/a.ts', 900)], stock)).toHaveLength(1);
    expect(defauts([], stock)).toHaveLength(1);
  });

  it('une liste, un fichier généré et une migration ne sont pas mesurés', () => {
    expect(defauts(['src/i18n/messages/fr/codex.ts', 'src/x.generated.ts', 'scripts/guards/lib/xStock.mjs', 'scripts/migrations/2026/x.mjs'].map((rel) => de(rel, 5000)), {})).toEqual([]);
  });

  it('le dépôt', () => {
    expect(defauts(corpusDesGardes(), STOCK)).toEqual([]);
  });
});
