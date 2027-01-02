// MOBILIER DE PAGE d'un livre extrait (#1739) : le chiffre romain de l'ONGLET de chapitre et le FOLIO
// ne sont pas du texte du livre — l'extraction les a MÊLÉS au flux. Feuillet PUR : aucun accès disque
// hors de la donnée d'outillage importée ; ses consommateurs partagent UNE définition — la sonde
// (`scripts/raw/sonde-mobilier.mjs`), la réparation (`scripts/raw/reparer-mobilier.mjs`) et la famille
// `mobilier` de la garde de format (`scripts/raw/check-source-format.mjs`).
//
// Règle utilisateur, verbatim (2026-09-20) : « Il est interdit de réécrire le texte. On peut réparer
// le texte s'il est tronqué/mélangé car l'extraction n'est pas parfaite. »
//
// O, l'ensemble des chiffres d'onglet d'un fichier, se tire de la DONNÉE `onglets` de sa liste de
// découpe (`scripts/raw/decoupes/<id>.json`), jamais d'une devinette.
import characteristics from '../../../src/data/characteristics.json' with { type: 'json' }
import { cellulesDe, estSeparateur } from '../../../src/data/schemas/source/decoupe/table.ts'
import { estLigneDeTable, stripSpans } from '../../../src/data/schemas/source/decoupe/bloc.ts'
import { nomsDeLaListe } from '../_lib.mjs'
import { EXEMPTIONS_MOBILIER } from '../../guards/lib/mobilierExemptions.mjs'
import { exempter } from '../../guards/lib/exemptionsAuSite.mjs'

/** La fenêtre de pages d'un fichier `{ page, pageFin }` d'où O se tire (#1739). */
export const fenetreDe = (e) => [e.page, e.pageFin + 1]

/** Chiffres d'onglet des pages `[lo, hi]` : ceux dont l'étendue rencontre la fenêtre. PURE. */
export const chiffresDes = (onglets, [lo, hi]) =>
  new Set((onglets ?? []).filter((o) => o.pages[0] <= hi && o.pages[1] >= lo).map((o) => o.chiffre))

/** Abréviations de Caractéristique (`src/data/characteristics.json`, champ `abr`). */
export const ABREVIATIONS = new Set(characteristics.map((c) => c.abr).filter(Boolean))

/** Le mot qui commence en `debut` de la ligne `i` est-il dans l'EN-TÊTE d'un PROFIL ? En TEXTE plat : c'est
 *  une abréviation de Caractéristique, que seuls des blancs séparent d'une autre de chaque côté (`E I Ag`).
 *  En TABLE : sa ligne porte au moins 3 abréviations, suivie de son séparateur, ou posée sous le séparateur
 *  d'un BANDEAU (le nom du profil en rangée d'en-tête). PURE. */
export function estEnTeteDeProfil(lignes, i, debut, abreviations = ABREVIATIONS) {
  const avant = /([^\s|]+)[ \t]+$/.exec(lignes[i].slice(0, debut))?.[1]
  const [, mot, apres] = /^([^\s|]+)[ \t]+([^\s|]+)/.exec(lignes[i].slice(debut)) ?? []
  if ([avant, mot, apres].every((m) => abreviations.has(m))) return true
  if (!estLigneDeTable(lignes[i]) || cellulesDe(lignes[i]).filter((c) => abreviations.has(c)).length < 3) return false
  return estSeparateur(lignes[i + 1] ?? '') || (estSeparateur(lignes[i - 1] ?? '') && estLigneDeTable(lignes[i - 2] ?? ''))
}

/** Le jeton qui commence en `debut` suit-il le mot `CHAPITRE` (casse indifférente, gras admis) : la
 *  numérotation IMPRIMÉE d'un chapitre, jamais son onglet ? PURE. */
const estNumeroDeChapitre = (ligne, debut) => /(?:^|[^\p{L}])chapitre(?:\*\*)?[ \t]+$/iu.test(ligne.slice(0, debut))

/** La ligne, ses runs GRAS `**…**` et ses balises `<span>` blanchis À LONGUEUR ÉGALE (les positions
 *  restent celles de la ligne) : un jeton collé derrière une ancre (`<span …></span>I`) est un mot. PURE. */
const horsGras = (ligne) => ligne.replace(/\*\*[^*]*\*\*/g, (m) => ' '.repeat(m.length)).replace(/<[^>]*>/g, (m) => (stripSpans(m) === '' ? ' '.repeat(m.length) : m))

/** Une ligne réduite à un nombre, sous ses ancres et son gras : `**98**`, `<span …></span>50`. */
const NOMBRE_SEUL = /^\s*(?:<span[^>]*><\/span>)*((?:\*\*)?(\d{1,3})(?:\*\*)?)\s*$/

/** Le nombre seul de la ligne `i` tient-il à trois nombres seuls d'affilée, blancs sautés : une COLONNE de chiffres d'un sommaire, jamais un folio ? PURE. */
const dansUneColonne = (lignes, i) => {
  const suite = (pas) => {
    let n = 0
    for (let j = i + pas; lignes[j]?.trim() === '' || NOMBRE_SEUL.test(lignes[j] ?? ''); j += pas) if (lignes[j].trim()) n++
    return n
  }
  return suite(-1) + suite(1) >= 2
}

/** L'étendue `[lo, hi]` des folios qu'un fichier peut porter : ses pages, et les folios de ses ancres, élargis d'une page. PURE. */
const foliosDe = (texte, entree) => {
  const lus = [...texte.matchAll(/data-folio="(\d+)"/g)].map((m) => +m[1])
  return [Math.min(entree.page, ...lus) - 1, Math.max(entree.pageFin, ...lus) + 1]
}

/**
 * Sites de mobilier d'un texte — PUR. `O` = chiffres d'onglet du fichier ; `folios` = `[lo, hi]`
 * des nombres qu'une tête de ligne peut porter comme folio.
 *  (a) une ligne réduite à un élément de O (`romain-seul`) ;
 *  (b) une tête de ligne (après ses `#`) faite de 1 à 3 nombres, TOUS de `folios` (le folio seul, la
 *      paire d'une double page ; seul, son gras et ses ancres admis, hors d'une colonne de chiffres) : un site par nombre, à sa position `debut` — `folio-nu` si rien ne
 *      les suit, `folio-tete` s'ils précèdent du texte ;
 *  (c) un élément de O comme MOT ISOLÉ hors gras (`mot`, avec sa position `debut`) — mot = suite
 *      sans blanc, `|` ni balise `<span>` ; l'en-tête d'un PROFIL (`estEnTeteDeProfil`) et le numéro qui
 *      suit le mot `CHAPITRE` sont exclus.
 * @returns {{ ligne: number, classe: 'romain-seul'|'folio-nu'|'folio-tete'|'mot', jeton: string, debut?: number, texte: string }[]}
 */
export function sitesDeMobilier(texte, { O, folios, abreviations = ABREVIATIONS }) {
  const out = []
  const lignes = texte.split('\n')
  lignes.forEach((l, i) => {
    const t = l.trim()
    const site = { ligne: i + 1, texte: l }
    const nu = NOMBRE_SEUL.exec(l)
    if (nu) {
      if (+nu[2] >= folios[0] && +nu[2] <= folios[1] && !dansUneColonne(lignes, i)) out.push({ ...site, classe: 'folio-nu', jeton: nu[1], debut: l.indexOf(nu[1], l.lastIndexOf('>') + 1) })
      return
    }
    if (O.has(t)) { out.push({ ...site, classe: 'romain-seul', jeton: t }); return }
    const tete = /^(\s*(?:#{1,6} +)?)((?:\d{1,3} +){0,2}\d{1,3})(?=\s|$)/.exec(l)
    const seul = tete && !l.slice(tete[0].length).trim()
    if (tete) {
      const nombres = [...tete[2].matchAll(/\d+/g)]
      if (nombres.every((n) => +n[0] >= folios[0] && +n[0] <= folios[1])) {
        for (const n of nombres) out.push({ ...site, classe: seul ? 'folio-nu' : 'folio-tete', jeton: n[0], debut: tete[1].length + n.index })
      }
      if (seul) return
    }
    for (const m of horsGras(l).matchAll(/[^\s|]+/g)) {
      if (O.has(m[0]) && !estNumeroDeChapitre(l, m.index) && !estEnTeteDeProfil(lignes, i, m.index, abreviations)) out.push({ ...site, classe: 'mot', jeton: m[0], debut: m.index })
    }
  })
  return out
}

/** Sites d'UN fichier de la liste de découpe, O tiré de `onglets` sur sa fenêtre, ses folios de `foliosDe`.
 *  Un livre sans onglet (`onglets` null) ne rend que ses folios nus. PURE. */
export const sitesDuFichier = (texte, entree, onglets) => {
  const sites = sitesDeMobilier(texte, { O: chiffresDes(onglets, fenetreDe(entree)), folios: foliosDe(texte, entree) })
  return onglets == null ? sites.filter((s) => s.classe === 'folio-nu') : sites
}

/**
 * Sites de mobilier d'un DOSSIER de livre, fichier par fichier dans l'ordre de sa liste de découpe,
 * chacun avec son `fichier` POSIX, son `nnn` (préfixe du nom) et son exemption éventuelle — PUR :
 * `texteDe(nom)` rend le texte d'un fichier.
 * @param {string} dir chemin POSIX du dossier @param {(nom: string) => string} texteDe
 * @param {{ page: number, pageFin: number }[]} liste @param {object[] | null} onglets
 */
export function mobilierDuDossier(dir, texteDe, liste, onglets, { exemptions = EXEMPTIONS_MOBILIER } = {}) {
  return nomsDeLaListe(liste).flatMap((nom, i) => {
    const fichier = `${dir}/${nom}`
    const texte = texteDe(nom)
    const sites = sitesDuFichier(texte, liste[i], onglets).map((s) => ({ ...s, fichier, nnn: nom.slice(0, nom.indexOf(' ')) }))
    return exempter(sites, fichier, texte, exemptions)
  })
}

/**
 * La ligne, le jeton `[debut, debut + jeton.length)` retiré — PUR. Seules les espaces se
 * normalisent, et au seul point de coupe : dans une cellule de table, le jeton devient autant
 * d'espaces (la cellule reste, les colonnes aussi) ; ailleurs, les blancs qui le bordent se
 * réduisent à UNE espace entre deux textes, à RIEN en bord de ligne ou contre une ancre `<span>`.
 */
export function sansJeton(ligne, debut, jeton) {
  if (ligne.slice(debut, debut + jeton.length) !== jeton) throw new Error(`mobilier : « ${jeton} » absent à ${debut} de « ${ligne} »`)
  if (estLigneDeTable(ligne)) return ligne.slice(0, debut) + ' '.repeat(jeton.length) + ligne.slice(debut + jeton.length)
  const gauche = ligne.slice(0, debut).replace(/[ \t]+$/, '')
  const droite = ligne.slice(debut + jeton.length).replace(/^[ \t]+/, '')
  return gauche && droite && !gauche.endsWith('</span>') ? `${gauche} ${droite}` : gauche + droite
}
