// LIGNE DE CORPS PRISE POUR UN TITRE (#5382) : une extraction pose une marque `#` sur la suite d'une phrase ou sur
// l'étiquette d'un champ de carrière, qui ouvre alors une section au parseur (`src/data/schemas/source/decoupe/chapitre.ts`).
// Feuillet PUR ; consommateur : la famille `corps-en-titre` de `scripts/raw/check-source-format.mjs`.

/** Un titre ATX, ses ancres, son glyphe de niveau et son gras de tête écartés. */
const TITRE = /^#{1,6}\s+(?:<span [^>]*>\s*<\/span>)*(?:[hH②-⑤]\s+)?\**(\S.*)$/u
/** L'étiquette d'un champ de niveau de carrière, VF et VO. */
const CHAMP = /^(?:Additional\s+)?(?:Comp[ée]tences|Talents|Possessions|Skills|Trappings)(?:\s+suppl[ée]mentaires)?\s*:/iu
/** Une initiale minuscule : la suite de la ligne d'avant. */
const SUITE = /^\p{Ll}/u
/** La date d'une chronologie : « c. 300 CI » (EDO 71), « v. -50 CI » (ADE I 33). */
const DATE = /^[cv]\.?\s+[-–]?\d/u

/**
 * Les lignes d'un texte qui portent une marque de titre sur du corps. Une VO n'est jugée que sur ses champs : son titre
 * peut s'ouvrir en minuscule (« d100 Results »). PURE.
 * @param {string} texte @param {{ vo?: boolean }} [options]
 * @returns {{ ligne: number, classe: 'champ' | 'suite', texte: string }[]}
 */
export function corpsEnTitre(texte, { vo = false } = {}) {
  return texte.split('\n').flatMap((l, i) => {
    const titre = TITRE.exec(l)?.[1]
    if (titre === undefined) return []
    if (CHAMP.test(titre)) return [{ ligne: i + 1, classe: 'champ', texte: l }]
    return !vo && SUITE.test(titre) && !DATE.test(titre) ? [{ ligne: i + 1, classe: 'suite', texte: l }] : []
  })
}
