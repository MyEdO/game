// Les fiches de l'Atlas lues pour le guide : une section `## ` par sujet et sa partie « ### Règle ».
import { REGISTRE_LIVRES, pagesDeLAtlas, readText, refRe, texteDuChapitre } from '../../raw/_lib.mjs'
import { ancresDePage } from '../../raw/lib/ancres.mjs'

const ATLAS = 'docs/raw'

/** Le livre de base de chaque édition. */
export const LIVRE_DE_COEUR = Object.fromEntries(REGISTRE_LIVRES.filter((b) => b.coeur).map((b) => [b.coeur, b]))

const TITRE_D_AGENT = /^(silence raw|écart raw|bilan|hors-taxonomie|sommaire|note raw|lecture|termes non|schéma|implémente|voir aussi|section d\b|appendix iv|note de lecture|laissé au mj|le code|hors couverture)/i
/** La partie écrite pour un lecteur, au format de `regles.mjs`. */
const PARTIE_REGLE = /^### Règle\n(.*?)(?=^#{2,3} |^---$|(?![^]))/ms

/** Les sections de règle d'une fiche, chacune avec sa partie « Règle » si elle en a une. PURE. @param {{ coeur: string, domaine: string, texte: string }} fiche */
export function sectionsDe({ coeur, domaine, texte }) {
  const lignes = texte.split('\n')
  return ancresDePage(texte).filter((a) => a.niveau === 2).flatMap(({ ancre, titre, ligne }, i, titres) => (TITRE_D_AGENT.test(titre) ? [] : [{
    id: `${coeur}/${domaine}#${ancre}`,
    regle: PARTIE_REGLE.exec(lignes.slice(ligne, (titres[i + 1]?.ligne ?? lignes.length + 1) - 1).join('\n'))?.[1],
  }]))
}

/** Toutes les sections de règle de l'Atlas, fiche par fiche. */
export const sectionsDeLAtlas = () => pagesDeLAtlas(ATLAS, { classes: ['fiche'] })
  .flatMap(({ coeur, nom, chemin }) => sectionsDe({ coeur, domaine: nom.replace(/\.md$/, ''), texte: readText(chemin) }))

/** @typedef {import('../../source/lieux.mjs').LecteurDesFolios} Lecteur */
/** Mémo par lecteur : un chapitre lu par l'un ne sert jamais à l'autre. */
const ancresDesPages = new WeakMap()
/** Les pages imprimées d'un chapitre : `[ligne de l'ancre, folio]`, dans l'ordre. */
function pagesDuChapitre(sigle, ch, lecteur) {
  const cle = `${sigle} ${ch}`
  if (!ancresDesPages.has(lecteur)) ancresDesPages.set(lecteur, new Map())
  const memo = ancresDesPages.get(lecteur)
  if (!memo.has(cle)) {
    const texte = texteDuChapitre(sigle, ch, lecteur)?.texte ?? ''
    memo.set(cle, texte.split('\n').flatMap((l, i) => [...l.matchAll(/data-folio="(\d+)"/g)].map((m) => [i + 1, Number(m[1])])))
  }
  return memo.get(cle)
}

/** La page imprimée d'une ligne du Source, ou `null` : avant la première ancre du chapitre, la page précédente.
 *  @param {string} sigle @param {string} ch @param {number} ligne @param {Lecteur} lecteur */
export function pageDe(sigle, ch, ligne, lecteur) {
  const pages = pagesDuChapitre(sigle, ch, lecteur)
  if (!pages.length) return null
  return pages.findLast(([l]) => l <= ligne)?.[1] ?? pages[0][1] - 1
}

/** Les réfs d'un texte, `{ sigle, ch, ligne }`. */
export const refsDe = (texte) => [...texte.matchAll(refRe())].map(([, sigle, ch, ligne]) => ({ sigle, ch, ligne: Number(ligne) }))
