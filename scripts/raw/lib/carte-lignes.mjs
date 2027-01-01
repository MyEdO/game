// CARTE DE LIGNES EXACTE d'un fichier : ancienne ligne (`git HEAD`) → son DESTIN dans l'arbre de
// travail, lue au diff `git diff -U0`, jamais interpolée (#1739). Deux consommateurs : les réfs à
// ligne de l'Atlas (`reanchor.mjs --remap`) et les clés de stock `slug#occ` (`recouper-source.mjs
// --suivre-diff`, par `carteDesSlugs`).
//
// Le destin d'une ancienne ligne :
//   { ligne: N }                     inchangée, éditée EN PLACE (hunk à compte égal dont chaque paire
//                                    de même rang CORRESPOND, appariée 1:1),
//                                    RÉUNIE à d'autres en une seule ligne (`reunion`),
//                                    ou APPARIÉE sinon (`appariement`) ;
//   { supprimee: true }              disparue (suppression pure, ou non appariée d'un hunk dont
//                                    toutes les nouvelles lignes sont appariées) ;
//   { ambigue: true, candidates }    tout autre cas — la décision revient au consommateur.
import { readFileSync } from 'node:fs'
import { SUIVI } from '../../guards/lib/git/reperes.mjs'
import { ceQuiChange } from '../../guards/lib/git/changements.mjs'
import { depotDe } from '../../guards/lib/gitPorte.mjs'
import { imageDeHead } from '../../guards/lib/git/histoire.mjs'
import { lireEnLot } from '../../guards/lib/git/images.mjs'
import { hunksDe } from '../../guards/lib/hunks.mjs'
import { normalize } from '../_lib.mjs'
import { cellulesDe, estSeparateur } from '../../../src/data/schemas/source/decoupe/table.ts'
import { estLigneDeTable, stripSpans } from '../../../src/data/schemas/source/decoupe/bloc.ts'

/** @typedef {import('../../guards/lib/hunks.mjs').Hunk} Hunk */
/** @typedef {{ ligne: number } | { supprimee: true } | { ambigue: true, candidates: number[] }} Destin */

/** Texte comparé d'une ligne : ses ancres `<span>` ôtées (`stripSpans`), une rangée de table réduite à ses cellules
 *  pleines, puis `normalize` — une ancre posée dans une ligne, une colonne vide retirée ne la changent pas. */
function norme(s) {
  if (estSeparateur(s)) return '|-|'
  return normalize(estLigneDeTable(s) ? `| ${cellulesDe(stripSpans(s)).filter(Boolean).join(' | ')}` : stripSpans(s))
}
const jetons = (s) => norme(s).split(' ').filter(Boolean)
const NON_TRIVIAL = /\p{L}{3}/u

/** `petite` est-elle `grande` MOINS des jetons (sous-suite), avec un jeton commun non trivial ? */
function estAmputee(petite, grande) {
  if (!petite.some((t) => NON_TRIVIAL.test(t))) return false
  let k = 0
  for (const t of grande) if (k < petite.length && t === petite[k]) k++
  return k === petite.length
}

/** La nouvelle ligne CORRESPOND-elle à l'ancienne : (a) égale après `norme`, ou (b) son amputée ? */
const correspond = (nouvelle, ancienne) =>
  norme(nouvelle) === norme(ancienne) || estAmputee(jetons(nouvelle), jetons(ancienne))

/**
 * APPARIEMENT d'un hunk à compte inégal : pour chaque nouvelle ligne, l'ancienne qui lui est
 * (a) égale après `norme`, sinon (b) dont elle est l'amputée (`estAmputee`). L'appariement est
 * CROISSANT, et vaut s'il est le seul : pris au plus tôt ou au plus tard, il est le même ; sinon `null`. PUR.
 * @param {string[]} retirees @param {string[]} ajoutees
 * @returns {(number | null)[] | null} indice de l'ancienne ligne de chaque nouvelle (null = aucune)
 */
export function appariement(retirees, ajoutees) {
  const vieux = retirees.map(jetons)
  const egales = retirees.map(norme)
  const candidates = ajoutees.map((l) => {
    const n = norme(l)
    const a = egales.flatMap((e, i) => (e === n ? [i] : []))
    if (a.length) return a
    const j = jetons(l)
    return vieux.flatMap((v, i) => (estAmputee(j, v) ? [i] : []))
  })
  const tot = []
  let borne = -1
  for (const c of candidates) {
    const i = c.length ? c.find((k) => k > borne) : null
    if (i === undefined) return null
    tot.push(i)
    borne = i ?? borne
  }
  borne = retirees.length
  for (let k = candidates.length - 1; k >= 0; k--) {
    const i = candidates[k].length ? candidates[k].findLast((c) => c < borne) : null
    if (i !== tot[k]) return null
    borne = i ?? borne
  }
  return tot
}

/**
 * RÉUNION d'un hunk : chaque nouvelle ligne est une ancienne, ou plusieurs anciennes qui se suivent, mises bout à bout
 * (un paragraphe coupé recollé, une cellule réunie). Vaut si le hunk entier s'y lit dans l'ordre, sans un mot perdu ni
 * ajouté ; sinon `null`. PUR.
 * @param {string[]} retirees @param {string[]} ajoutees
 * @returns {(number | null)[] | null} indice de la nouvelle ligne de chaque ancienne (null = une ligne vide)
 */
export function reunion(retirees, ajoutees) {
  const destin = retirees.map(() => null)
  let i = 0
  for (const [j, ligne] of ajoutees.entries()) {
    const attendue = norme(ligne)
    if (!attendue) continue
    let lue = ''
    while (i < retirees.length && lue !== attendue) {
      const morceau = norme(retirees[i])
      if (morceau) { lue = lue ? `${lue} ${morceau}` : morceau; destin[i] = j }
      i += 1
    }
    if (lue !== attendue) return null
  }
  return retirees.slice(i).some((l) => norme(l)) ? null : destin
}

/** Destins des anciennes lignes d'un hunk qui en retire (`b > 0`), dans l'ordre. Un hunk à compte
 *  égal ne s'apparie 1:1 que si CHAQUE paire de même rang correspond ; sinon il suit l'appariement. */
function destinsDuHunk(h) {
  const nouvelles = Array.from({ length: h.d }, (_, k) => h.c + k)
  if (h.d === 0) return Array.from({ length: h.b }, () => ({ supprimee: true }))
  const lu = h.retirees.length === h.b && h.ajoutees.length === h.d
  if (lu && h.d === h.b && h.ajoutees.every((l, k) => correspond(l, h.retirees[k]))) return nouvelles.map((ligne) => ({ ligne }))
  const ambigue = { ambigue: true, candidates: nouvelles }
  const reunies = lu ? reunion(h.retirees, h.ajoutees) : null
  if (reunies) return reunies.map((j) => (j == null ? { supprimee: true } : { ligne: h.c + j }))
  const paires = lu ? appariement(h.retirees, h.ajoutees) : null
  if (!paires) return Array.from({ length: h.b }, () => ambigue)
  const complet = !paires.includes(null)
  return Array.from({ length: h.b }, (_, i) => {
    const j = paires.indexOf(i)
    return j >= 0 ? { ligne: h.c + j } : complet ? { supprimee: true } : ambigue
  })
}

/**
 * La CARTE d'un fichier depuis ses hunks. PUR. Aucun hunk = identité.
 * Un hunk d'insertion pure (`b = 0`) insère APRÈS l'ancienne ligne `a` (git, format `-U0`).
 * @param {Hunk[]} hunks @returns {(n: number) => Destin}
 */
export function carteDeLignes(hunks) {
  const tries = [...hunks].sort((x, y) => x.a - y.a).map((h) => ({ h, destins: h.b > 0 ? destinsDuHunk(h) : [] }))
  return (x) => {
    if (!Number.isInteger(x) || x < 1) throw new TypeError(`carteDeLignes : « ${x} » n'est pas un numéro de ligne (entier ≥ 1)`)
    let decalage = 0
    for (const { h, destins } of tries) {
      const fin = h.b === 0 ? h.a : h.a + h.b - 1
      if (h.b > 0 && x >= h.a && x <= fin) return destins[x - h.a]
      if (fin >= x) break
      decalage += h.d - h.b
    }
    return { ligne: x + decalage }
  }
}

/**
 * Les hunks d'un fichier, ceux que git a séparés d'une seule ligne VIDE inchangée soudés quand leur ensemble est une
 * RÉUNION (`reunion`) : la ligne vide qui séparait deux moitiés recollées devient celle qui suit la phrase. PUR.
 * @param {Hunk[]} hunks @param {string[]} lignes le texte d'avant, ligne à ligne @returns {Hunk[]}
 */
export function souderLesReunions(hunks, lignes) {
  const out = []
  for (const h of [...hunks].sort((x, y) => x.a - y.a)) {
    const p = out.at(-1)
    const voisins = p && p.b > 0 && h.b > 0 && p.a + p.b + 1 === h.a && !lignes[h.a - 2].trim()
    const soude = voisins && { ...p, b: h.a + h.b - p.a, d: h.c + h.d - p.c, retirees: [...p.retirees, '', ...h.retirees], ajoutees: [...p.ajoutees, '', ...h.ajoutees] }
    if (soude && reunion(soude.retirees, soude.ajoutees)) out[out.length - 1] = soude
    else out.push(h)
  }
  return out
}

/** Le destin en TEXTE, pour un rapport. @param {Destin} d @returns {string} */
export const destinEnTexte = (d) =>
  'ligne' in d ? `l.${d.ligne}` : d.supprimee ? 'ligne supprimée' : `hunk ambigu, candidates l.${d.candidates.join('/')}`

/**
 * ENROBAGE git : la version `HEAD` d'un fichier et sa carte vers l'arbre de travail — ou `null` si
 * le fichier est absent de `HEAD` (aucune ancienne ligne à porter). LÈVE si le fichier de l'arbre
 * porte un CR isolé (#604) : git n'y voit pas de fin de ligne, `readText` si — les deux
 * numérotations divergeraient.
 * @param {string} chemin depuis la racine du dépôt
 * @returns {{ texteHead: string, carte: (n: number) => Destin, hunks: Hunk[] } | null}
 */
export function carteDuFichier(chemin) {
  const posix = String(chemin).split('\\').join('/')
  if (/\r(?!\n)/.test(readFileSync(posix, 'utf8'))) {
    throw new Error(`carteDuFichier : « ${posix} » porte un CR isolé (#604) — la numérotation de git diverge de celle de readText ; corriger les fins de ligne d'abord`)
  }
  const depot = depotDe(process.cwd())
  const head = imageDeHead(depot)
  const texteHead = lireEnLot(depot, head, [posix]).get(posix) ?? null
  if (texteHead === null) return null
  const hunks = hunksDe(ceQuiChange(depot, head, SUIVI).diff([posix]))
  return { texteHead, carte: carteDeLignes(souderLesReunions(hunks, texteHead.split('\n'))), hunks }
}
