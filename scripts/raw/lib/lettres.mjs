// Un texte réduit à ses LETTRES : la clé qui rapproche une ligne du `.md` de la page du PDF, quels que soient les blancs, la
// ponctuation, les césures et les ligatures. Lu par `scripts/raw/sonde-ancres.mjs` et `scripts/raw/reparer-paragraphes.mjs`.
import { stripSpans } from '../../../src/data/schemas/source/decoupe/bloc.ts'

/** Les lettres et chiffres d'un texte, sans accent ni casse ni balise. PURE. */
export const lettresDe = (t) => stripSpans(t).replace(/\]\([^)]*\)/g, '').normalize('NFKD').toLowerCase().replaceAll('œ', 'oe').replaceAll('æ', 'ae').replace(/[^\p{L}\p{N}]/gu, '')

/** Le texte cherchable de chaque page : `Map<K, lettres>`. PURE. @param {Map<number, { texte: string }[]>} pagesL */
export const lettresDesPages = (pagesL) => new Map([...pagesL].map(([k, ls]) => [k, lettresDe(ls.map((l) => l.texte).join('\n'))]))
