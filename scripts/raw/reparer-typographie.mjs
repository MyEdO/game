// RÉPARATION TYPOGRAPHIQUE d'un livre extrait (#5526 #5536 #5557) : tranche AU PDF les sites que la typographie
// relève (`scripts/guards/lib/typographie.mjs`) et rend au `.md` ce que le PDF imprime, sans normaliser ce
// qu'il imprime autrement.
//  — candidats `compose-soude` : au regard des variantes du CORPUS (tous les livres du registre non VO à PDF)
//    et de celles du seul dossier (la majorité locale, celle de la garde) ; candidats `espace-ponctuation` et `espace-de-trop` ;
//    hors du français (`langue` autre que `VF`, ou absente), les seuls composés, au regard du seul dossier :
//    la règle d'espace est française, et le corpus l'est aussi ; toute variante d'un groupe y est candidate,
//    la majoritaire comprise, car la coupure perdue peut être la graphie la plus fréquente du `.md` ;
//  — hors du français, une coupure de fin de ligne soudée au `.md` dont le livre n'atteste aucune des deux
//    variantes n'est pas un candidat : elle se LISTE, `coupure sans attestation`, à trancher à la main ;
//  — page d'un site : la dernière ancre `id="page-K…"` au plus tard à sa position ; K est l'index PDF
//    0-based (pypdf, `lib/pdf-extract.py` ; `page_numbers` de pdfminer), K + 1 l'index 1-based que portent
//    `Page.numero` (`lib/pdf_geometrie.py#lire_pages`), le champ `page` de `lib/pdf-lignes.py` et le
//    `page` du rapport ;
//  — localisation : contexte du site réduit à ses lettres (NFKC, minuscules ; signes `? ! ; : « »` gardés
//    pour une espace), cherché à la page, puis à ±1, puis dans tout le PDF ; un contexte qui y tombe
//    plusieurs fois s'élargit, et reste `introuvable` s'il n'y devient pas unique : nommé à l'écran, à trancher à la main ;
//  — composé : trait d'union imprimé en milieu de ligne → forme à trait d'union ; parties contiguës sur une
//    ligne → forme soudée ; coupure en fin de ligne avec trait d'union → la variante du groupe seule
//    attestée en MILIEU de ligne au PDF du livre, sinon `indecis` ;
//  — espace (`lib/pdf-ecarts.py`) : glyphe espace ou écart ≥ 0,06 × corps → espacé ; ≤ 0,04 × corps → collé ;
//    entre les deux, ou sans voisin sur la ligne → `indecis` ;
//  — espace de trop : l'écart au même endroit, parmi les mêmes signes : ≥ 0,15 × corps → espacé, ≤ 0,14 → collé ; un
//    mot que le PDF coupe là en fin de ligne → collé ; sinon `indecis`.
// Lignes PDF exclues : mobilier de page (`anchor-fill.mjs#estMobilier`), toute ligne qui porte `@` et toute
// ligne à moins de 2 pt d'elle en hauteur : rien du pied de page n'entre au rapport.
// `--apply` n'écrit que les sites prouvés dont la forme imprimée diffère du `.md` : U+0020 inséré ou
// retiré, trait d'union inséré ou retiré ; les fins de ligne du fichier sont conservées. REFUS D'ÉCRIRE un fichier dont
// les lettres changent ou dont les espaces et traits d'union ne bougent pas exactement du plan.
//
// Usage : node scripts/raw/reparer-typographie.mjs <clé du livre> [--apply] [--sortie <rapport.json>]
// Sans `--apply`, rend ce qu'il ferait. Idempotent : rejoué sur un livre réparé, il n'écrit rien.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { blanchir, cleDuJeton, sitesComposeSoude, sitesEspaceDeTrop, sitesEspacePonctuation, variantesDe } from '../guards/lib/typographie.mjs'
import { livreExtraitDe, pdfRequisDe, readText, REGISTRE_LIVRES, estLivreExtrait } from './_lib.mjs'
import { estMobilier, pagesEnLignes } from './anchor-fill.mjs'
import { cheminDe, estTypographique, lireDossier } from './check-source-format.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'

const PDF_ECARTS_SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'lib', 'pdf-ecarts.py')

const SIGNES = new Set('?!;:«»')
const TRAITS = /[\u00ad\u2010\u2011]/g
/** Ligne PDF normalisée : NFKC, traits d'union typographiques rendus `-`. PURE. */
const normaliserLigne = (t) => t.normalize('NFKC').replace(TRAITS, '-')
/** Les caractères de flux d'un caractère de texte : ses lettres en minuscules, ou le signe lui-même. PURE. */
const enFlux = (ch, signes) => (signes && SIGNES.has(ch) ? ch : [...ch.normalize('NFKC').toLowerCase()].filter((c) => /\p{L}/u.test(c)).join(''))

/** Le FLUX d'un texte : ses lettres (et ses signes si `signes`), chacune rapportée à sa colonne. PURE. */
function fluxDe(texte, signes = false) {
  let flux = ''
  const cols = []
  for (let c = 0; c < texte.length; c += 1) {
    const f = enFlux(texte[c], signes)
    flux += f
    for (let k = 0; k < f.length; k += 1) cols.push(c)
  }
  return { flux, cols }
}

/** Le flux d'une suite de lignes PDF : `{ flux, pos: { l, c }[] }`. PURE. */
export function fluxDesLignes(lignes, signes = false) {
  let flux = ''
  const pos = []
  lignes.forEach((t, l) => {
    const f = fluxDe(t, signes)
    flux += f.flux
    for (const c of f.cols) pos.push({ l, c })
  })
  return { flux, pos }
}

/** Les lignes d'une page que le rapport peut citer : hors mobilier, hors `@`, hors de 2 pt d'une ligne à `@`. PURE.
 *  @param {{ texte: string, y0: number }[]} lignes */
function lignesCitables(lignes) {
  const arobases = lignes.filter((l) => l.texte.includes('@')).map((l) => l.y0)
  return lignes.filter((l) => !estMobilier(l) && !l.texte.includes('@') && !arobases.some((y) => Math.abs(y - l.y0) <= 2))
}

const ANCRE_DE_PAGE = /id="page-(\d+)/g
/** L'index PDF 0-based de la dernière ancre `id="page-K…"` au plus tard à (ligne 1-based, colonne), ou null. PURE. */
export function pageDuSite(texte, ligne, colonne) {
  const lignes = texte.split('\n')
  let page = null
  for (let i = 0; i < ligne && i < lignes.length; i += 1) {
    const l = i === ligne - 1 ? lignes[i].slice(0, colonne + 1) : lignes[i]
    for (const m of l.matchAll(ANCRE_DE_PAGE)) page = Number(m[1])
  }
  return page
}

/** Les occurrences de `aiguille` dans `flux`. PURE. */
function occurrences(flux, aiguille) {
  const out = []
  for (let i = flux.indexOf(aiguille); i >= 0; i = flux.indexOf(aiguille, i + 1)) out.push(i)
  return out
}

const LARGEURS = [12, 24, 40]
/**
 * La localisation d'un site : `{ page, debut }` (debut : rang du jeton dans le flux de la page), ou null.
 * Portées : la page, puis ±1, puis tout le PDF ; seule une portée où le contexte le plus court ne tombe nulle part
 * passe la main à la suivante. Un contexte trouvé plusieurs fois s'élargit (`LARGEURS`) ; s'il n'y devient pas
 * unique, le site est introuvable. PURE.
 * @param {{ gauche: string, jeton: string, droite: string }} ctx flux du contexte
 * @param {Map<number, { flux: string }>} flux flux par page (index 0-based)
 * @param {number | null} page
 */
export function localiser(ctx, flux, page) {
  const toutes = [...flux.keys()]
  const portees = page === null ? [toutes] : [[page], [page - 1, page + 1], toutes.filter((k) => Math.abs(k - page) > 1)]
  for (const portee of portees) {
    const hitsA = (n) => {
      const g = ctx.gauche.slice(-n)
      const d = ctx.droite.slice(0, n)
      return portee.flatMap((k) => (flux.has(k) ? occurrences(flux.get(k).flux, g + ctx.jeton + d).map((i) => ({ page: k, debut: i + g.length })) : []))
    }
    if (hitsA(LARGEURS[0]).length === 0) continue
    for (const n of LARGEURS) {
      const hits = hitsA(n)
      if (hits.length !== 1) continue
      return hits[0]
    }
    return null
  }
  return null
}

/** Jeton de mot, chiffres compris (`20th-century`), aux bornes de `typographie.mjs` (ni lettre, ni chiffre, ni trait d'union). */
const JETON = /(?<![\p{L}\p{N}-])[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*(?![\p{L}\p{N}-])/gu
/** Attestations EN MILIEU DE LIGNE des jetons d'une suite de lignes PDF dans l'ordre de lecture, variante en
 *  minuscules → nombre. Un jeton qui ouvre une ligne après une ligne finie par `-` est la queue d'une coupure :
 *  il n'atteste rien. PURE. @param {string[]} lignes */
export function attestationsDe(lignes) {
  const out = new Map()
  lignes.forEach((brute, i) => {
    const t = normaliserLigne(brute)
    const apresCoupure = i > 0 && normaliserLigne(lignes[i - 1]).trimEnd().endsWith('-')
    let premier = true
    for (const m of t.matchAll(JETON)) {
      const ouvre = premier && !t.slice(0, m.index).trim()
      premier = false
      if (ouvre && apresCoupure) continue
      const v = m[0].toLowerCase()
      out.set(v, (out.get(v) ?? 0) + 1)
    }
  })
  return out
}

const COMPOSE = /^\p{L}+(?:-\p{L}+)*$/u
/**
 * Le verdict d'un composé localisé. `lignes` : les lignes PDF de la page (normalisées) ; `pos` : la carte du
 * flux ; `debut`, `n` : rang et longueur du jeton au flux ; `attestees` : `attestationsDe` du livre. Une coupure
 * en fin de ligne se lit en ses deux variantes, trait d'union gardé ou retiré. PURE.
 * @returns {{ verdict: 'trait-milieu' | 'soude' | 'coupure-attestee' | 'indecis', imprime: string, preuve: string }}
 */
export function verdictCompose({ lignes, pos, debut, n, attestees }) {
  const a = pos[debut]
  const b = pos[debut + n - 1]
  if (a.l === b.l) {
    const seg = lignes[a.l].slice(a.c, b.c + 1)
    const preuve = extrait(lignes[a.l], a.c, b.c + 1)
    if (!COMPOSE.test(seg)) return { verdict: 'indecis', imprime: seg, preuve }
    return { verdict: seg.includes('-') ? 'trait-milieu' : 'soude', imprime: seg, preuve }
  }
  const tete = lignes[a.l].slice(a.c).trimEnd()
  const queue = lignes[b.l].slice(0, b.c + 1).trimStart()
  const preuve = `${extrait(lignes[a.l], a.c, lignes[a.l].length).slice(-34)} / ${lignes[b.l].slice(0, b.c + 1 + 12).trimStart().slice(0, 22)}`
  const imprime = `${tete}${queue}`
  if (b.l !== a.l + 1 || !tete.endsWith('-') || !COMPOSE.test(tete.slice(0, -1)) || !COMPOSE.test(queue)) return { verdict: 'indecis', imprime, preuve }
  const vues = [imprime, `${tete.slice(0, -1)}${queue}`].map((v) => v.toLowerCase()).filter((v) => (attestees.get(v) ?? 0) > 0)
  return vues.length === 1 ? { verdict: 'coupure-attestee', imprime: vues[0], preuve } : { verdict: 'indecis', imprime, preuve }
}

/** Extrait de ≤ 60 caractères d'une ligne autour de [de, a). PURE. */
function extrait(ligne, de, a) {
  const marge = Math.max(0, Math.floor((60 - (a - de)) / 2))
  return ligne.slice(Math.max(0, de - marge), a + marge).trim().slice(0, 60)
}

/** Le verdict d'une espace mesurée (`lib/pdf-ecarts.py`) : `{ espace, ecart }` du voisin, `corps` du signe. PURE.
 *  @param {{ espace: boolean, ecart: number } | null} voisin @param {number} corps */
export function verdictEspace(voisin, corps) {
  if (!voisin) return 'indecis'
  if (voisin.espace || voisin.ecart >= 0.06 * corps) return 'espace'
  if (voisin.ecart <= 0.04 * corps) return 'colle'
  return 'indecis'
}

/** Le verdict d'une espace de trop localisée, `md` la ligne blanchie du `.md` et `colonne` celle de l'espace. `ligne` : la
 *  ligne de `lib/pdf-ecarts.py` qui porte, aux rangs `de` et `a`, les deux lettres qui encadrent le site. L'écart à la place
 *  de l'espace décide seul, le glyphe blanc non : le crénage de `f )` ou de `( J` fait 0,13 × corps, la plus étroite des
 *  espaces imprimées 0,15. PURE. @returns {'espace' | 'colle' | 'indecis'} */
export function verdictDeTrop({ md, colonne, ligne, de, a }) {
  const signes = (t) => t.replace(/[*_\s]/g, '').replaceAll('’', "'")
  const avant = signes(/[^\p{L}]*$/u.exec(md.slice(0, colonne))[0])
  const apres = signes(/^[^\p{L}]*/u.exec(md.slice(colonne))[0])
  if (signes(ligne.texte.slice(de + 1, a)) !== avant + apres) return 'indecis'
  const pleins = [...ligne.texte].map((c, i) => (c.trim() ? i : -1)).filter((i) => i >= de)
  const [g, d] = [pleins[avant.length], pleins[avant.length + 1]]
  const signe = ligne.signes.find((s) => s.i === g && s.droite) ?? ligne.signes.find((s) => s.i === d && s.gauche)
  if (!signe) return 'indecis'
  const ecart = (signe.i === g ? signe.droite : signe.gauche).ecart / signe.corps
  return ecart >= 0.15 ? 'espace' : ecart <= 0.14 ? 'colle' : 'indecis'
}

/** La forme imprimée d'un jeton du `.md` : ses lettres telles qu'écrites, les traits d'union là où `imprime` les
 *  porte ; null si leurs lettres diffèrent. PURE. */
export function formeImprimee(jeton, imprime) {
  const lettres = [...jeton.replaceAll('-', '')]
  const cible = [...imprime.normalize('NFKC').toLowerCase()]
  if (cible.filter((c) => c !== '-').join('') !== lettres.join('').normalize('NFKC').toLowerCase()) return null
  let out = ''
  let k = 0
  for (const c of cible) out += c === '-' ? '-' : lettres[k++]
  return out
}

/** Signes devant lesquels une espace peut manquer : le DERNIER caractère d'un jeton qui la manque AVANT. */
const SIGNES_AVANT = new Set('?!;:»')
/** Les délimiteurs d'emphase `*` et `_` restés ouverts à la fin de `prefixe`, par caractère. Une suite précédée d'un
 *  non-blanc ferme d'abord les ouvertures du même caractère, de la plus récente à la plus ancienne ; son reste ouvre
 *  si un non-blanc la suit. PURE. */
function emphasesOuvertes(prefixe) {
  const ouverts = { '*': [], _: [] }
  for (const m of prefixe.matchAll(/([*_])\1*/g)) {
    const pile = ouverts[m[1]]
    let n = m[0].length
    if (!/\s/.test(prefixe[m.index - 1] ?? ' ')) {
      while (n > 0 && pile.length) {
        const k = Math.min(n, pile.at(-1))
        n -= k
        pile[pile.length - 1] -= k
        if (pile.at(-1) === 0) pile.pop()
      }
    }
    if (n > 0 && !/\s/.test(prefixe[m.index + m[0].length] ?? ' ')) pile.push(n)
  }
  return { '*': ouverts['*'].reduce((a, b) => a + b, 0), _: ouverts._.reduce((a, b) => a + b, 0) }
}

/** La longueur de la tête de `suite` (délimiteurs `*`/`_`) qui ferme des emphases ouvertes dans `prefixe`. PURE. */
function teteFermante(prefixe, suite) {
  const restants = emphasesOuvertes(prefixe)
  let n = 0
  for (const c of suite) {
    if (restants[c] === 0) break
    restants[c] -= 1
    n += 1
  }
  return n
}

/** Le côté du signe où l'espace manque, et sa colonne d'insertion, d'un site `espace-ponctuation` (`texte` : sa ligne
 *  brute). Le PREMIER caractère du jeton est le signe quand l'espace manque après lui, le DERNIER quand elle manque
 *  avant ; les délimiteurs d'emphase entre le signe et la lettre se scindent en la part qui ferme une emphase ouverte
 *  plus tôt sur la ligne, collée à ce qui la précède, et celle qui ouvre, collée à ce qui la suit : l'espace va entre
 *  les deux (`**Compétences :***C` → `**Compétences :** *C`, `«*T` → `« *T`, `**Talent**:` → `**Talent** :`). PURE. */
export function ecartDuSite(site) {
  const avant = SIGNES_AVANT.has(site.jeton.at(-1))
  const suite = site.jeton.slice(1, -1)
  const debut = avant ? site.colonne - suite.length : site.colonne + 1
  const insere = debut + (suite ? teteFermante(blanchir(site.texte).slice(0, debut), suite) : 0)
  return { cote: avant ? 'gauche' : 'droite', insere }
}

/**
 * Une ligne réécrite par ses gestes — `{ insere, texte, col, ancien }` (insertion à `insere`) ou
 * `{ col, ancien, nouveau }` (remplacement) —, appliqués de droite à gauche, un remplacement avant une insertion
 * de même colonne ; null si un geste ne lit plus son `ancien` à sa `col`. PURE.
 */
export function reecrire(ligne, gestes) {
  let l = ligne
  const cle = (g) => g.insere ?? g.col
  for (const g of [...gestes].sort((x, y) => cle(y) - cle(x) || ('insere' in x) - ('insere' in y))) {
    if (l.slice(g.col, g.col + g.ancien.length) !== g.ancien) return null
    l = 'insere' in g ? l.slice(0, g.insere) + g.texte + l.slice(g.insere) : l.slice(0, g.col) + g.nouveau + l.slice(g.col + g.ancien.length)
  }
  return l
}

/** Le verdict de fidélité d'un fichier : null, ou ce qui cloche. Hors espaces et traits d'union rien ne bouge ;
 *  les espaces gagnent `espaces`, les traits d'union `traits` (négatifs : retirés). PURE. */
export function infidelite(avant, apres, { espaces, traits }) {
  const sans = (t) => t.replace(/[ -]/g, '')
  const compte = (t, c) => t.split(c).length - 1
  if (sans(avant) !== sans(apres)) return 'des caractères hors espaces et traits d’union changent'
  const de = compte(apres, ' ') - compte(avant, ' ')
  const dt = compte(apres, '-') - compte(avant, '-')
  return de === espaces && dt === traits ? null : `espaces ${de} ≠ ${espaces} ou traits d’union ${dt} ≠ ${traits}`
}

const echapper = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
/** L'ancre d'exemption d'une ligne : son début échappé, allongé jusqu'à ne désigner qu'elle dans son fichier ; toute
 *  suite d'espaces s'y écrit ` {n}` (`no-regex-spaces`). PURE. */
export function ancreDeLigne(lignes, i) {
  for (let n = 30; ; n += 20) {
    const tete = lignes[i].slice(0, n)
    if (tete.length === lignes[i].length || lignes.filter((l) => l.startsWith(tete)).length === 1) {
      return `/^${echapper(tete).replace(/ {2,}/g, (s) => ` {${s.length}}`)}/`
    }
  }
}

/** Jour local `AAAA-MM-JJ`. */
const aujourdhui = () => {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

/** Le JSON de `lib/pdf-ecarts.py` pour des pages (index 0-based). */
function lireEcarts(id, pages) {
  if (!pages.length) return []
  const dir = mkdtempSync(join(tmpdir(), 'reparer-typographie-'))
  try {
    const sortie = join(dir, 'ecarts.json')
    execFileSync('python', [PDF_ECARTS_SCRIPT, id, pages.join(','), sortie], { stdio: ['ignore', 'ignore', 'inherit'] })
    return JSON.parse(readFileSync(sortie, 'utf8'))
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** Les livres JUGÉS par les familles typographiques de la garde (`estTypographique`), extraits. */
const livresJuges = () => REGISTRE_LIVRES.filter((b) => estLivreExtrait(b) && estTypographique(b))

/** Le livre s'écrit-il en français ? Hors registre, sa description le déclare. PURE. */
const estFrancais = (livre) => livre.langue === 'VF'

/** Les groupes de `variantesDe`, leurs variantes à égalité : `sitesComposeSoude` en relève alors chaque occurrence. PURE.
 *  @param {Map<string, Map<string, number>>} variantes */
export const sansMajoritaire = (variantes) => new Map([...variantes].map(([cle, groupe]) => [cle, new Map([...groupe.keys()].map((v) => [v, 1]))]))

/** Les sites candidats d'un livre, dédoublonnés : `{ fichier, ligne, colonne, famille, jeton, garde, texteFichier }`. */
function candidats(livre) {
  const dir = cheminDe(livre.dir)
  const juges = livresJuges()
  const juge = juges.includes(livre)
  const francais = estFrancais(livre)
  const corpus = francais ? variantesDe(juges.flatMap((b) => lireDossier(cheminDe(b.dir)).map((f) => f.texte))) : new Map()
  const fichiers = lireDossier(dir)
  const locales = francais ? variantesDe(fichiers.map((f) => f.texte)) : sansMajoritaire(variantesDe(fichiers.map((f) => f.texte)))
  const out = new Map()
  for (const { nom, texte } of fichiers) {
    const fichier = `${dir}/${nom}`
    const poser = (s, famille, garde) => {
      const k = `${fichier}:${s.ligne}:${s.colonne}:${famille}:${s.jeton}`
      const deja = out.get(k)
      out.set(k, { ...s, fichier, famille, garde: garde || Boolean(deja?.garde), texteFichier: texte })
    }
    for (const s of sitesComposeSoude(texte, corpus)) poser(s, 'compose-soude', false)
    for (const s of sitesComposeSoude(texte, locales)) poser(s, 'compose-soude', juge)
    if (!francais) continue
    for (const s of sitesEspacePonctuation(texte)) poser(s, 'espace-ponctuation', juge)
    for (const s of sitesEspaceDeTrop(texte)) poser(s, 'espace-de-trop', juge)
  }
  return [...out.values()]
}

/** Les lignes citables de chaque page du PDF, normalisées : `Map<index de page, string[]>`. PURE. */
const lignesDuLivre = (pagesL) => new Map([...pagesL].map(([k, ls]) => [k, lignesCitables(ls).map((l) => normaliserLigne(l.texte))]))
/** `attestationsDe` de tout le livre, pages dans l'ordre. PURE. */
const attestationsDuLivre = (lignesL) => attestationsDe([...lignesL.keys()].sort((a, b) => a - b).flatMap((k) => lignesL.get(k)))

/** Les COUPURES SANS ATTESTATION : un mot que le PDF coupe en fin de ligne au trait d'union, que les `.md` (`textes`)
 *  portent soudé, et dont le livre n'imprime aucune des deux variantes en milieu de ligne. PURE.
 *  @param {Map<number, { texte: string, y0: number }[]>} pagesL @param {string[]} textes
 *  @returns {{ page: number, imprime: string }[]} `page` 1-based, `imprime` avec son trait d'union */
export function coupuresSansAttestation(pagesL, textes) {
  const lignesL = lignesDuLivre(pagesL)
  const attestees = attestationsDuLivre(lignesL)
  const auMd = new Set(textes.flatMap((t) => [...blanchir(t).matchAll(JETON)].map((m) => m[0].toLowerCase())))
  return [...lignesL].flatMap(([k, lignes]) => lignes.slice(0, -1).flatMap((l, i) => {
    const tete = /[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*-$/u.exec(l.trimEnd())?.[0]
    const queue = /^[\p{L}\p{N}]+(?:-[\p{L}\p{N}]+)*/u.exec(lignes[i + 1].trimStart())?.[0]
    if (!tete || !queue) return []
    const variantes = [`${tete}${queue}`, `${tete.slice(0, -1)}${queue}`].map((v) => v.toLowerCase())
    return auMd.has(variantes[1]) && !variantes.some((v) => attestees.has(v)) ? [{ page: k + 1, imprime: `${tete}${queue}` }] : []
  }))
}

/** Le contexte en flux d'un site, dans sa ligne blanchie. */
function contexteDe(site) {
  const t = blanchir(site.texte)
  if (site.famille === 'compose-soude') {
    return { gauche: fluxDe(t.slice(0, site.colonne)).flux, jeton: fluxDe(cleDuJeton(site.jeton)).flux, droite: fluxDe(t.slice(site.colonne + site.jeton.length)).flux }
  }
  if (site.famille === 'espace-de-trop') return { gauche: fluxDe(t.slice(0, site.colonne)).flux, jeton: '', droite: fluxDe(t.slice(site.colonne)).flux }
  const s = site.colonne
  return { gauche: fluxDe(t.slice(0, s), true).flux, jeton: t[s], droite: fluxDe(t.slice(s + 1), true).flux }
}

/** Le RAPPORT d'un livre : chaque site, sa ligne brute `texte` comprise, avec le verdict que rend le PDF. Les lectures du
 *  disque et du PDF sont les défauts d'`options`.
 *  @param {string} id @param {object} livre
 *  @param {{ sites?: object[], pagesL?: Map<number, object[]>, ecartsDe?: (id: string, pages: number[]) => object[] }} [options] */
export function trancher(id, livre, { sites = candidats(livre), pagesL = pagesEnLignes(id), ecartsDe = lireEcarts } = {}) {
  const lignesL = lignesDuLivre(pagesL)
  const fluxL = new Map([...lignesL].map(([k, ls]) => [k, fluxDesLignes(ls)]))
  const attestees = attestationsDuLivre(lignesL)
  for (const s of sites) s.page = pageDuSite(s.texteFichier, s.ligne, s.colonne)
  const ecarts = new Map()
  if (sites.some((s) => s.famille !== 'compose-soude')) {
    for (const l of ecartsDe(id, [...pagesL.keys()].sort((a, b) => a - b))) ecarts.set(l.page - 1, [...(ecarts.get(l.page - 1) ?? []), l])
  }
  const fE = new Map([...ecarts].map(([k, ls]) => {
    const citables = lignesCitables(ls)
    return [k, { ...fluxDesLignes(citables.map((l) => l.texte), true), lignes: citables }]
  }))
  const fT = new Map([...fE].map(([k, f]) => [k, { ...fluxDesLignes(f.lignes.map((l) => l.texte)), lignes: f.lignes }]))
  const jugerDeTrop = (s) => {
    const ctx = contexteDe(s)
    const md = blanchir(s.texte)
    const auPdf = localiser(ctx, fluxL, s.page)
    const [avant, apres] = auPdf ? [-1, 0].map((k) => fluxL.get(auPdf.page).pos[auPdf.debut + k]) : []
    if (avant && apres.l === avant.l + 1 && /\p{L}[-'’]?$/u.test(md.slice(0, s.colonne)) && /^ +\p{L}/u.test(md.slice(s.colonne))) {
      return { page: auPdf.page + 1, verdict: 'colle', imprime: 'collé', preuve: extrait(lignesL.get(auPdf.page)[avant.l], avant.c, Infinity) }
    }
    const ou = localiser(ctx, fT, s.page)
    if (!ou || ou.debut === 0) return auPdf && { page: auPdf.page + 1, verdict: 'indecis', imprime: '?', preuve: null }
    const { pos, lignes } = fT.get(ou.page)
    const [de, a] = [pos[ou.debut - 1], pos[ou.debut]]
    const verdict = de.l === a.l ? verdictDeTrop({ md, colonne: s.colonne, ligne: lignes[de.l], de: de.c, a: a.c }) : 'indecis'
    return { page: ou.page + 1, verdict, imprime: verdict === 'espace' ? 'espacé' : verdict === 'colle' ? 'collé' : '?', preuve: extrait(lignes[de.l].texte, de.c, de.l === a.l ? a.c + 1 : Infinity) }
  }
  const juger = (s, flux) => {
    if (s.famille === 'espace-de-trop') return jugerDeTrop(s)
    const ctx = contexteDe(s)
    const ou = localiser(ctx, flux, s.page)
    if (!ou) return null
    if (s.famille === 'compose-soude') {
      const f = fluxL.get(ou.page)
      const v = verdictCompose({ lignes: lignesL.get(ou.page), pos: f.pos, debut: ou.debut, n: ctx.jeton.length, attestees })
      const forme = formeImprimee(s.jeton, v.imprime)
      return { page: ou.page + 1, verdict: forme === null && v.verdict !== 'indecis' ? 'indecis' : v.verdict, imprime: forme ?? v.imprime, preuve: v.preuve }
    }
    const f = flux.get(ou.page)
    const p = f.pos[ou.debut]
    const ligne = f.lignes[p.l]
    const signe = ligne.signes.find((x) => x.i === p.c)
    const { cote } = ecartDuSite(s)
    const verdict = verdictEspace(signe?.[cote] ?? null, signe?.corps ?? 0)
    return { page: ou.page + 1, verdict, imprime: verdict === 'espace' ? 'espacé' : verdict === 'colle' ? 'collé' : '?', preuve: extrait(ligne.texte, p.c, p.c + 1), mesure: signe?.[cote] ? { ...signe[cote], corps: signe.corps } : null }
  }
  return sites.map((s) => ({ s, j: juger(s, s.famille === 'compose-soude' ? fluxL : fE) })).map(({ s, j }) => ({
    fichier: s.fichier,
    ligne: s.ligne,
    colonne: s.colonne,
    famille: s.famille,
    jeton: s.jeton,
    texte: s.texte,
    garde: s.garde,
    page: j?.page ?? (s.page === null ? null : s.page + 1),
    verdict: j?.verdict ?? 'introuvable',
    imprime: j?.imprime ?? null,
    preuve: j?.preuve ?? null,
    ...(j?.mesure ? { mesure: j.mesure } : {}),
  }))
}

/** La liste de `typographieExemptions.mjs` de chaque famille. */
const LISTES_DEXEMPTION = { 'compose-soude': 'EXEMPTIONS_COMPOSE', 'espace-ponctuation': 'EXEMPTIONS_ESPACE', 'espace-de-trop': 'EXEMPTIONS_DE_TROP' }

const PROUVES = new Set(['trait-milieu', 'soude', 'coupure-attestee', 'espace', 'colle'])
/** Le geste d'un site au `.md`, ou null s'il est imprimé tel quel ou non prouvé. PURE. */
export function gesteDe(site) {
  if (!PROUVES.has(site.verdict)) return null
  if (site.famille === 'espace-ponctuation') return site.verdict === 'espace' ? { insere: ecartDuSite(site).insere, texte: ' ', col: site.colonne, ancien: ecartDuSite(site).cote === 'gauche' ? site.jeton.at(-1) : site.jeton[0] } : null
  if (site.famille === 'espace-de-trop') return site.verdict === 'colle' ? { col: site.colonne, ancien: / +/y.exec(site.texte.slice(site.colonne))[0], nouveau: '' } : null
  return site.imprime !== site.jeton ? { col: site.colonne, ancien: site.jeton, nouveau: site.imprime } : null
}

/** Les entrées d'exemption des sites prouvés imprimés tel quel que la garde nomme, une par ligne et famille. PURE. */
function entreesDExemption(rapport, textes, date) {
  const groupes = new Map()
  for (const s of rapport.filter((x) => x.garde && PROUVES.has(x.verdict) && !gesteDe(x))) {
    const k = `${s.famille}\u0000${s.fichier}\u0000${s.ligne}`
    groupes.set(k, [...(groupes.get(k) ?? []), s])
  }
  return [...groupes.values()].map((ss) => {
    const lignes = textes.get(ss[0].fichier).split('\n')
    return { famille: ss[0].famille, fichier: ss[0].fichier, ancre: ancreDeLigne(lignes, ss[0].ligne - 1), jetons: ss.length, raison: `PDF p.${ss[0].page} : ${ss[0].preuve}`, date }
  }).filter((e) => !lignesContiennent(e, '@'))
}
const lignesContiennent = (e, c) => e.ancre.includes(c) || e.raison.includes(c)

/** Le refus de l'outil sur le livre `id`, ou null s'il peut le trancher : livre extrait à PDF
 *  déclaré, dont le fichier existe (`pdfRequisDe`), et découpé (`lireDossier`). @param {{ registre?: object[], source?: () => string }} [options] */
export function refusDe(id, options = {}) {
  try {
    const livre = livreExtraitDe(id, options.registre)
    if (!livre?.pdf) return `reparer-typographie : « ${id} » n'est pas un livre extrait à PDF`
    pdfRequisDe(id, options)
    lireDossier(cheminDe(livre.dir))
  } catch (e) {
    return e.message
  }
  return null
}

/** Les lignes d'écran des sites que le PDF ne rend pas. PURE. @param {ReturnType<typeof trancher>} rapport */
export const lignesIntrouvables = (rapport) => rapport.filter((x) => x.verdict === 'introuvable')
  .map((s) => `introuvable au PDF : ${s.fichier}:${s.ligne} « ${s.jeton} »${s.page === null ? '' : `, page ${s.page} attendue`}`)

function main() {
  const args = process.argv.slice(2)
  const id = args.find((a, i) => !a.startsWith('--') && args[i - 1] !== '--sortie')
  const sortie = args.includes('--sortie') ? args[args.indexOf('--sortie') + 1] : null
  const usage = 'usage : node scripts/raw/reparer-typographie.mjs <clé du livre> [--apply] [--sortie <rapport.json>]'
  if (!id) { console.error(usage); process.exitCode = 2; return }
  const refus = refusDe(id)
  if (refus) { console.error(refus); process.exitCode = 2; return }
  const livre = livreExtraitDe(id)
  const pagesL = pagesEnLignes(id)
  const rapport = trancher(id, livre, { pagesL })
  if (sortie) writeFileSync(sortie, `${JSON.stringify(rapport, null, 1)}\n`)
  const comptes = new Map()
  for (const s of rapport) comptes.set(`${s.famille} ${s.verdict}`, (comptes.get(`${s.famille} ${s.verdict}`) ?? 0) + 1)
  for (const [k, n] of [...comptes].sort()) console.log(`${k} : ${n}`)
  for (const l of lignesIntrouvables(rapport)) console.log(l)
  for (const c of estFrancais(livre) ? [] : coupuresSansAttestation(pagesL, lireDossier(cheminDe(livre.dir)).map((f) => f.texte))) {
    console.log(`coupure sans attestation : PDF p.${c.page} « ${c.imprime} », soudée au .md`)
  }
  const parFichier = new Map()
  for (const s of rapport) {
    const g = gesteDe(s)
    if (g) parFichier.set(s.fichier, [...(parFichier.get(s.fichier) ?? []), { s, g }])
  }
  const textes = new Map([...new Set(rapport.map((s) => s.fichier))].map((f) => [f, readText(f)]))
  const ecrits = []
  let bloque = false
  for (const [fichier, gs] of parFichier) {
    const brut = readFileSync(fichier, 'utf8')
    const lignes = brut.split('\n')
    const parLigne = new Map()
    for (const x of gs) {
      const vu = parLigne.get(x.s.ligne) ?? []
      const meme = (y) => ('insere' in y.g) === ('insere' in x.g) && (y.g.insere ?? y.g.col) === (x.g.insere ?? x.g.col)
      if (!vu.some(meme)) parLigne.set(x.s.ligne, [...vu, x])
    }
    let espaces = 0
    let traits = 0
    for (const [l, xs] of parLigne) {
      const neuve = reecrire(lignes[l - 1], xs.map((x) => x.g))
      if (neuve === null) { console.log(`REFUS ${fichier}:${l} : la ligne ne porte plus le jeton relevé`); bloque = true; continue }
      lignes[l - 1] = neuve
      for (const { g } of xs) {
        if ('insere' in g) espaces += 1
        else {
          espaces += g.nouveau.split(' ').length - g.ancien.split(' ').length
          traits += g.nouveau.split('-').length - g.ancien.split('-').length
        }
      }
    }
    const apres = lignes.join('\n')
    const faute = infidelite(brut, apres, { espaces, traits })
    if (faute) { console.log(`REFUS ${fichier} : ${faute}`); bloque = true; continue }
    console.log(`${fichier} : ${[...parLigne.values()].flat().length} site(s)`)
    ecrits.push([fichier, apres])
  }
  const entrees = entreesDExemption(rapport, textes, aujourdhui())
  for (const [famille, liste] of Object.entries(LISTES_DEXEMPTION)) {
    const es = entrees.filter((e) => e.famille === famille)
    console.log(`${liste} — ${es.length} entrée(s) imprimée(s) telle(s) quelle(s) que la garde nomme :`)
    for (const e of es) console.log(`  { fichier: ${JSON.stringify(e.fichier)}, ancre: ${e.ancre}, jetons: ${e.jetons}, raison: ${JSON.stringify(e.raison)}, date: '${e.date}' },`)
  }
  if (bloque) { console.log('rien n’est écrit : un refus au moins.'); process.exitCode = 1; return }
  if (!args.includes('--apply')) { console.log(`${ecrits.length} fichier(s) à réparer — --apply pour écrire`); return }
  for (const [f, t] of ecrits) writeFileSync(f, t)
  console.log(`${ecrits.length} fichier(s) réparé(s)`)
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
