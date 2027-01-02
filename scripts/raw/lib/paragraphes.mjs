// PARAGRAPHE COUPÉ (#5395) : une phrase du livre que l'extraction a laissée en deux paragraphes. Il se voit à une ligne de
// prose sans ponctuation finale, une ligne vide, puis une ligne de prose qui s'ouvre en minuscule. Prédicat commun de la
// garde (`scripts/raw/check-source-format.mjs`, famille `paragraphe-coupe`) et de la réparation
// (`scripts/raw/reparer-paragraphes.mjs`).
import { stripSpans } from '../../../src/data/schemas/source/decoupe/bloc.ts'

/** Titre, table, citation, item, balise : pas de la prose. */
const HORS_PROSE = /^(?:#|\||>|[-+*] |\d+[.)] |<)/
/** Points de conduite d'un sommaire, d'un index ou d'un formulaire. */
const CONDUITE = /(?:\.\s?){5}/
/** Item à clé d'une légende (`c — troupe mal entraînée`). */
const ITEM_A_CLE = /^\p{Ll} [—–-] /u

const texteNu = (ligne) => stripSpans(ligne).replace(/[*_]/g, '').trim()

/** Une ligne de prose : ni bloc ni ligne de sommaire. PURE. */
const estProse = (ligne) => {
  const nu = stripSpans(ligne).trim()
  return nu !== '' && !HORS_PROSE.test(nu) && !CONDUITE.test(nu)
}

/** Les coupures d'un `.md` : l'indice (0-based) de la 1re moitié ; la 2e est deux lignes plus bas. Une 2e moitié d'un seul
 *  mot (« sc » d'un tableau de prix, une adresse) n'en est pas une. PURE. @param {string[]} lignes */
export function coupuresDeParagraphe(lignes) {
  return lignes.flatMap((ligne, i) => {
    const suite = lignes[i + 2] ?? ''
    if (i === 0 || lignes[i + 1]?.trim() !== '' || !estProse(ligne) || !estProse(suite)) return []
    const [avant, apres] = [texteNu(ligne), texteNu(suite)]
    if (/[.!?:;…]["'’”)\]]*$/.test(avant) || !/^\p{Ll}/u.test(apres)) return []
    return !/\s/.test(apres) || ITEM_A_CLE.test(apres) ? [] : [i]
  })
}
