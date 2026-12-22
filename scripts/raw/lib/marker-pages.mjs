// Lecture d'une extraction Marker PAGINÉE — source UNIQUE du parseur de pages `{N}----` et de la
// COUPE à la ligne d'un titre pour les découpeurs de `Source/` (#1739, Lot H du #1388). Le texte
// d'un titre et le prédicat d'ouverture vivent au feuillet PUR `lib/titres.mjs`. Deux consommateurs :
// `scripts/raw/split-livre.mjs` (livre neuf) et `scripts/raw/marker-split.mjs` (ré-extraction
// alignée sur une structure ancienne).
//
// Marker est lancé d'un tenant (`<pdf>/<pdf>.md`) ou PAR TRANCHES (`--page_range a-b`, une
// sous-arborescence `slices/<a>-<b>/<pdf>/<pdf>.md` par run : un gros livre d'un tenant est tué
// faute de mémoire).
// Le séparateur `{N}----` porte l'index ABSOLU 0-based de la page quelle que soit la tranche
// (mesuré : tranche 40-79 → séparateurs {40}…{79}), donc page PDF 1-based = N + 1.
import { statSync } from 'node:fs'
import { join } from 'node:path'
import { listerDossier } from '../../guards/lib/lister.mjs'
import { readText } from '../_lib.mjs'
import { caracteresAffiches, lignesAffichees } from './pdf-extract.mjs'
import { estLigneDeTitre, ouvreSur } from './titres.mjs'

/** Séparateur de page de la sortie paginée de Marker : `{N}----` seul sur sa ligne.
 *  Mesuré sur le CRB 5e : 378/378 séparateurs portent 48 tirets — aucun cas à 4. */
const SEP_PAGE = /^\{(\d+)\}-{5,}\s*$/m

/** Racine de l'extraction Marker d'un livre, à passer à `mdsDeMarker`, `mdsDeRestitutions` et
 *  `commandeRestitution` : `<sortie>/slices` pour une extraction par tranches, la sortie elle-même
 *  pour une extraction d'un tenant.
 *  @param {string} sortie dossier de sortie du livre (`sortieMarkerDe`) @returns {string} */
export function racineDExtraction(sortie) {
  const tranches = join(sortie, 'slices')
  return estDossier(tranches) ? tranches : sortie
}

/** Les `.md` d'une arborescence de sortie Marker, dans l'ordre des pages.
 *  @param {string} chemin fichier `.md`, dossier de TRANCHES (`<a>-<b>/<pdf>/<pdf>.md`), ou dossier
 *    de sortie marker_single d'un tenant (`<pdf>/<pdf>.md`).
 *  @returns {string[]} chemins des `.md`, tranches ordonnées par borne basse. */
export function mdsDeMarker(chemin) {
  const st = statSync(chemin)
  if (!st.isDirectory()) {
    if (!chemin.endsWith('.md')) throw new Error(`MARKER : « ${chemin} » n'est pas un .md`)
    return [chemin]
  }
  // `restitutions/` (ré-extractions CIBLÉES d'une page perdue, `mdsDeRestitutions`) est frère des
  // tranches et ne matche pas `^\d+-\d+$` : il n'entre JAMAIS dans l'union des tranches.
  const tranches = listerDossier(chemin).filter((d) => /^\d+-\d+$/.test(d))
    .sort((a, b) => Number(a.split('-')[0]) - Number(b.split('-')[0]))
  if (!tranches.length) {
    const mds = mdsDeSortie(chemin)
    if (mds.length !== 1) throw new Error(`MARKER : « ${chemin} »/*/*.md → ${mds.length} fichiers .md (attendu : 1)`)
    return [mds[0]]
  }
  const out = []
  for (const tranche of tranches) {
    const dir = join(chemin, tranche)
    // Marker écrit le sous-dossier du PDF à la FIN de son run : une tranche qui n'en porte aucun
    // (seul son `marker.log` existe) n'a aucune sortie sur le disque, donc aucune page à fournir.
    if (!listerDossier(dir).some((s) => estDossier(join(dir, s)))) continue
    const mds = mdsDeSortie(dir)
    if (mds.length !== 1) throw new Error(`MARKER : tranche ${tranche} → ${mds.length} fichiers .md (attendu : 1)`)
    out.push(mds[0])
  }
  return out
}

const estDossier = (p) => { try { return statSync(p).isDirectory() } catch { return false } }

/** Les `.md` directement sous `<dir>/<sous-dossier>/` (forme de sortie marker_single), ordre total. */
function mdsDeSortie(dir) {
  const out = []
  for (const sub of listerDossier(dir)) {
    if (!estDossier(join(dir, sub))) continue
    for (const f of listerDossier(join(dir, sub))) if (f.endsWith('.md')) out.push(join(dir, sub, f))
  }
  return out
}

/** Les `.md` des RÉ-EXTRACTIONS CIBLÉES d'un dossier de tranches : `<chemin>/restitutions/<k>/…`,
 *  une sous-arborescence par page restituée (`--force_layout_block Text --page_range <k>`). On accepte les deux
 *  formes que marker_single peut laisser sous `<k>` : son sous-dossier de PDF (`<k>/<pdf>/<pdf>.md`)
 *  ou un `.md` posé directement. Ordre total (`listerDossier`).
 *  @param {string} chemin dossier de tranches @returns {string[]} `[]` si `restitutions/` n'existe pas. */
export function mdsDeRestitutions(chemin) {
  const racine = join(chemin, 'restitutions')
  if (!estDossier(racine)) return []
  const out = []
  for (const k of listerDossier(racine)) {
    const dir = join(racine, k)
    if (!estDossier(dir)) continue
    for (const f of listerDossier(dir)) if (f.endsWith('.md')) out.push(join(dir, f))
    out.push(...mdsDeSortie(dir))
  }
  return out
}

/** Texte PAR PAGE PDF (1-based) d'une liste de `.md` paginés. Ne réécrit RIEN du texte.
 *  @param {string[]} mds
 *  @param {(chemin: string) => string} [lire] lecteur de texte — `readText` (seam CRLF-robuste) par
 *    défaut ; les tests injectent des fixtures inline.
 *  @returns {Map<number, string>} */
export function pagesDeMarker(mds, lire = readText) {
  const pages = new Map()
  for (const md of mds) {
    const segs = lire(md).split(SEP_PAGE) // [pre, num, contenu, num, contenu, …]
    if (segs[0].trim()) throw new Error(`MARKER : texte avant le premier séparateur de page (${md}) : ${segs[0].trim().slice(0, 200)}`)
    for (let i = 1; i < segs.length; i += 2) {
      const pg = Number(segs[i]) + 1
      if (pages.has(pg)) throw new Error(`MARKER : page ${pg} extraite deux fois (${md}) — tranches qui se chevauchent`)
      pages.set(pg, segs[i + 1])
    }
  }
  return pages
}

/** Pages 1..max absentes de la Map (information : planches sans texte).
 *  @param {Map<number, string>} pages @returns {number[]} */
export function pagesManquantes(pages) {
  if (!pages.size) return []
  const max = Math.max(...pages.keys())
  const out = []
  for (let pg = 1; pg <= max; pg++) if (!pages.has(pg)) out.push(pg)
  return out
}

/** Ancre de page de Marker : substrat de `anchor-fill`/`folio-bootstrap` (qui y posent `data-folio`)
 *  — elle RESTE dans le texte livré, elle ne compte donc pas comme du contenu de page. */
const ANCRE_PAGE = /<span id="page-\d+-\d+"><\/span>/g

/** Pages dont Marker n'a rendu AUCUN contenu : texte privé des ancres `<span id="page-N-0"></span>`
 *  et des blancs = chaîne VIDE (longueur 0 — aucun seuil deviné). Une page présente dans la Map mais
 *  vide est invisible pour `pagesManquantes` : c'est la classe des « pages perdues » (#1622).
 *  @param {Map<number, string>} pages @returns {number[]} trié croissant. */
export function pagesVides(pages) {
  const out = []
  for (const [pg, texte] of pages) if (!texte.replace(ANCRE_PAGE, '').trim().length) out.push(pg)
  return out.sort((a, b) => a - b)
}

/** Pages PERDUES : pages VIDES ou ABSENTES de l'extraction Marker alors que la page du PDF AFFICHE
 *  plus de `seuil` caractères (`caracteresAffiches`, un seul process python, indices 0-based =
 *  page − 1). Mesuré sur le CRB 5e : pages 17/19/126 rendues `'\n'` par Marker `--disable_ocr` —
 *  planches et encadrés gatés par la mise en page ; Rat Cornu p.1 (#5330). Les tests INJECTENT la
 *  mesure par `mesurer`, comme `lire` de `pagesDeMarker`.
 *  @param {Map<number, string>} pages @param {string} pdfPath
 *  @param {{ seuil?: number, mesurer?: (pdf: string, indices: number[]) => Map<number, number|null> }} [options]
 *  @returns {{ page: number, affiches: number }[]} trié par page. */
export function pagesPerdues(pages, pdfPath, { seuil = 200, mesurer = caracteresAffiches } = {}) {
  const suspectes = [...new Set([...pagesVides(pages), ...pagesManquantes(pages)])].sort((a, b) => a - b)
  if (!suspectes.length) return []
  const comptes = mesurer(pdfPath, suspectes.map((pg) => pg - 1))
  const out = []
  for (const pg of suspectes) {
    const n = comptes.get(pg - 1) ?? 0
    if (n > seuil) out.push({ page: pg, affiches: n })
  }
  return out
}

/** Mots d'un texte, pour comparer le PDF à Marker : ligatures dépliées (NFKC), casse et accents
 *  retirés, balises HTML ôtées sans blanc (Marker coupe un mot d'un `<sup>` : `<sup>g</sup>énéralement`,
 *  Rat Cornu p.12) ; un mot est une suite d'au moins deux lettres — les lettres isolées sont celles
 *  des titres courants espacés (`C H A P I T R E`) et ne départagent rien. */
const motsCompares = (texte) => texte.normalize('NFKC').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()
  .replace(/<[^>]*>/g, '').match(/\p{L}{2,}/gu) ?? []

/** Pages à partir desquelles une ligne affichée est un TITRE COURANT (ou un filigrane) et non du
 *  contenu : mesuré LRCC, le titre du livre ne court que sur les pages paires (61/126) et un titre
 *  de chapitre sur les seules pages de son chapitre (3 à 9) — un seuil à la majorité les rate. */
const REPETEE = 3

/** Clé de répétition d'une ligne affichée : chiffres neutralisés (le folio suit le titre courant). */
const cleDeRepetition = (l) => l.normalize('NFKC').toLowerCase().replace(/\d+/g, '#').replace(/\s+/g, ' ').trim()

/** BLOCS PERDUS : sur une page que Marker a rendue NON vide, les RUNS de lignes AFFICHÉES par le PDF
 *  (`lignesAffichees`, un seul process python) qui manquent à la page Marker — encadré ou table que
 *  la mise en page a jeté (Rat Cornu Compagnon p.27, p.33, p.90, #5330). Une ligne est ABSENTE si
 *  ses mots (`motsCompares`), mis bout à bout, ne sont pas une sous-chaîne des mots mis bout à bout
 *  de la page Marker ou de ses deux voisines (Marker range un paragraphe à cheval sur une page d'un
 *  seul côté) : la comparaison ignore les blancs, donc la césure de fin de ligne, le mot composé
 *  recollé par Marker et le blanc de crénage du PDF (« interf ère »), et l'ordre des lignes entre
 *  elles. Le sac de mots ne suffit pas (mesuré LRCC 18 l.102-103 : les puces « … le clan Moulder » ont tous
 *  leurs mots ailleurs sur la page). Une ligne de moins de deux mots est NEUTRE (elle n'ouvre ni ne
 *  coupe un run, et compte dans celui qu'elle traverse) : une cellule de table d'un mot se retrouve
 *  presque toujours ailleurs. Écartés : le nombre nu (folio) et la ligne répétée sur `REPETEE` pages
 *  mesurées ou plus (titre courant, filigrane). Les tests INJECTENT la mesure par `mesurer`, comme
 *  `pagesPerdues`.
 *  @param {Map<number, string>} pages @param {string} pdfPath
 *  @param {{ mesurer?: (pdf: string, indices: number[]) => Map<number, string[]|null> }} [options]
 *  @returns {{ page: number, lignes: number, mots: number, texte: string[] }[]} par page puis ordre de
 *    lecture ; `texte` = les lignes affichées du run, pour la réparation au `.md` (§ 7). */
export function blocsPerdus(pages, pdfPath, { mesurer = lignesAffichees } = {}) {
  const vides = new Set(pagesVides(pages))
  const pleines = [...pages.keys()].filter((pg) => !vides.has(pg)).sort((a, b) => a - b)
  if (!pleines.length) return []
  const mesure = mesurer(pdfPath, pleines.map((pg) => pg - 1))
  const repetitions = new Map()
  for (const pg of pleines) {
    for (const cle of new Set((mesure.get(pg - 1) ?? []).map(cleDeRepetition))) repetitions.set(cle, (repetitions.get(cle) ?? 0) + 1)
  }
  const ecartee = (l) => /^\d+$/.test(l.trim()) || repetitions.get(cleDeRepetition(l)) >= REPETEE
  const out = []
  for (const pg of pleines) {
    const flux = [pg - 1, pg, pg + 1].map((p) => motsCompares(pages.get(p) ?? '').join('')).join(' ')
    const lignes = (mesure.get(pg - 1) ?? []).filter((l) => !ecartee(l))
    const mots = lignes.map(motsCompares)
    let run = null
    let neutres = []
    const clore = () => { if (run) out.push({ page: pg, lignes: run.texte.length, mots: run.mots, texte: run.texte }); run = null; neutres = [] }
    for (let i = 0; i < lignes.length; i++) {
      if (mots[i].length < 2) { if (run) neutres.push(i); continue }
      if (flux.includes(mots[i].join(''))) { clore(); continue }
      run ??= { texte: [], mots: 0 }
      for (const j of [...neutres, i]) { run.texte.push(lignes[j]); run.mots += mots[j].length }
      neutres = []
    }
    clore()
  }
  return out
}

/** Commande de RÉ-EXTRACTION CIBLÉE d'une page perdue — forme UNIQUE, imprimée telle quelle par les
 *  deux découpeurs. C'est la MISE EN PAGE qui gate, pas le PDF : Marker classe la page entière en
 *  `Figure` (mesuré CRB 5e p.17 : `block_counts` = 18 `Line` + 1 `Figure`, sortie `'\n'`) et
 *  `--force_ocr` rend la même page vide (60 octets) ; `--force_layout_block Text` saute la mise en page
 *  et rend la couche texte (1852 octets pour 1806 chez pypdf), à plat — titres et paragraphes non
 *  séparés, à recoller au PDF si la page est citée.
 *  @param {string} pdfPath @param {string} racine dossier de tranches (parent de `restitutions/`)
 *  @param {number} page page PDF 1-based @returns {string} */
export function commandeRestitution(pdfPath, racine, page) {
  const k = page - 1
  return `marker_single "${pdfPath}" --output_format markdown --config_json scripts/raw/marker-paginate.json`
    + ` --disable_ocr --disable_image_extraction --force_layout_block Text --page_range ${k} --output_dir "${racine}/restitutions/${k}"`
}

/** Fusionne des pages RESTITUÉES dans une extraction de base. Une restitution ne remplace qu'un TROU :
 *  page absente ou VIDE (au sens de `pagesVides`). Une page de base PLEINE fait LEVER, nommée — une
 *  ré-extraction OCR ne se substitue jamais à une page que `--disable_ocr` a rendue fidèlement.
 *  @param {Map<number, string>} pages @param {Map<number, string>} restitutions
 *  @returns {Map<number, string>} nouvelle Map (l'entrée n'est pas mutée), pages croissantes. */
export function restituerPages(pages, restitutions) {
  const vides = new Set(pagesVides(pages))
  const out = new Map(pages)
  for (const [pg, texte] of restitutions) {
    if (out.has(pg) && !vides.has(pg)) throw new Error(`MARKER : page ${pg} déjà pleine, restitution refusée`)
    out.set(pg, texte)
  }
  return new Map([...out].sort((a, b) => a[0] - b[0]))
}

/** VÉRIFICATIONS d'une extraction — bloc PARTAGÉ par les deux découpeurs (même vigilance pour un
 *  parseur unique) : fusionne les restitutions, puis rend les pages manquantes, les pages perdues et
 *  les blocs perdus. L'AFFICHAGE et le code de sortie restent au consommateur.
 *  @param {Map<number, string>} pages @param {{ pdfPath: string, restitutions?: Map<number, string>,
 *    seuil?: number, mesurer?: { affiches: (pdf: string, indices: number[]) => Map<number, number|null>,
 *    lignes: (pdf: string, indices: number[]) => Map<number, string[]|null> } }} options `mesurer` = les
 *    DEUX mesures du PDF, injectées ensemble par les tests (`pagesPerdues`, `blocsPerdus`).
 *  @returns {{ pages: Map<number, string>, manquantes: number[], perdues: {page: number, affiches: number}[],
 *    blocs: ReturnType<typeof blocsPerdus> }}
 *    `pages` = la Map FUSIONNÉE (les restitutions y sont déjà posées : l'appelant découpe celle-là). */
export function verifierExtraction(pages, { pdfPath, restitutions, seuil, mesurer } = {}) {
  const fusion = restitutions && restitutions.size ? restituerPages(pages, restitutions) : pages
  return {
    pages: fusion,
    manquantes: pagesManquantes(fusion),
    perdues: pagesPerdues(fusion, pdfPath, { ...(seuil == null ? {} : { seuil }), ...(mesurer ? { mesurer: mesurer.affiches } : {}) }),
    blocs: blocsPerdus(fusion, pdfPath, mesurer ? { mesurer: mesurer.lignes } : {}),
  }
}

/** Ligne d'affichage d'un bloc perdu — forme UNIQUE, imprimée telle quelle par les deux découpeurs
 *  (jamais le texte du bloc : la réparation le copie du PDF, § 7 de `docs/ajouter-un-livre-source.md`).
 *  @param {{ page: number, lignes: number, mots: number }} bloc @returns {string} */
export const ligneDeBlocPerdu = ({ page, lignes, mots }) => `BLOCS PERDUS : page ${page}, ${lignes} ligne(s), ${mots} mot(s)`


/**
 * COUPE un flux de lignes aux lignes de ses titres d'OUVERTURE, en SÉQUENCE : chaque entrée se
 * cherche APRÈS la coupe précédente, jamais dans tout le flux. C'est ce qui tient les HOMONYMES
 * (CRB 5e : `SKILLS` ×52 et `ARMOUR` ×45 sont les étiquettes du gabarit de profil du Bestiaire ;
 * `POISONS` ouvre DEUX fichiers) — mesuré sur les 120 titres du CRB : dans l'ordre du flux, le
 * PREMIER homonyme rencontré après la coupe précédente est toujours le bon.
 *
 * Une entrée SANS titre (`ouverture` absente) coupe à son `depuis` : un fichier peut n'avoir aucun
 * titre imprimé (couverture, feuille de personnage). Une entrée dont le titre est INTROUVABLE dans
 * sa fenêtre est NOMMÉE et n'ouvre aucun fichier — aucune coupe n'est devinée à sa place.
 *
 * @param {string[]} lignes flux entier, déjà découpé en lignes
 * @template K
 * @param {{ cle: K, ouverture?: string | null, depuis?: number, avant?: number }[]} entrees
 *   `cle` est rendue telle quelle, jamais comparée ; `depuis`/`avant` bornent la fenêtre de
 *   recherche (bornes de la PAGE déclarée, pour un flux paginé) ; absentes, la recherche court
 *   jusqu'à la fin du flux.
 * @returns {{ coupes: { cle: K, ouverture: string | null, ligne: number }[],
 *   introuvables: { cle: K, ouverture: string, depuis: number, avant: number }[] }}
 */
export function couperAuxTitres(lignes, entrees) {
  const titres = []
  for (let i = 0; i < lignes.length; i++) if (estLigneDeTitre(lignes[i])) titres.push(i)
  const coupes = []
  const introuvables = []
  let curseur = 0
  for (const e of entrees) {
    const depuis = Math.max(curseur, e.depuis ?? 0)
    const avant = Math.min(lignes.length, e.avant ?? lignes.length)
    if (e.ouverture == null) {
      coupes.push({ cle: e.cle, ouverture: null, ligne: depuis })
      curseur = depuis
      continue
    }
    const hit = titres.find((i) => i >= depuis && i < avant && ouvreSur(lignes[i], e.ouverture))
    if (hit == null) {
      introuvables.push({ cle: e.cle, ouverture: e.ouverture, depuis, avant })
      continue
    }
    coupes.push({ cle: e.cle, ouverture: e.ouverture, ligne: hit })
    curseur = hit + 1
  }
  return { coupes, introuvables }
}

/**
 * TRANCHES d'un flux paginé selon une LISTE DE DÉCOUPE : chaque entrée se cherche DANS sa page
 * déclarée (`couperAuxTitres`) et se retrouve par son RANG dans la liste, jamais par son titre —
 * une liste porte des titres homonymes (« Récompenses » ×13 au Rat Cornu). `horsFichier` : les index des lignes
 * non blanches d'avant la première coupe, qu'aucune tranche ne porte.
 * @template {{ page: number, ouverture?: string | null }} E
 * @param {string[]} lignes flux entier
 * @param {Map<number, [number, number]>} bornes page PDF → [première ligne, ligne d'après]
 * @param {E[]} liste
 * @returns {{ tranches: { entree: E, de: number, a: number }[], introuvables: { entree: E, ouverture: string }[],
 *   horsFichier: number[] }}
 */
export function tranchesDeListe(lignes, bornes, liste) {
  const { coupes, introuvables } = couperAuxTitres(lignes, liste.map((e, rang) => ({
    cle: rang,
    ouverture: e.ouverture ?? null,
    depuis: bornes.get(e.page)?.[0] ?? 0,
    avant: bornes.get(e.page)?.[1] ?? lignes.length,
  })))
  const premiere = coupes[0]?.ligne ?? lignes.length
  return {
    horsFichier: [...lignes.keys()].filter((i) => i < premiere && lignes[i].trim()),
    tranches: coupes.map((c, k) => ({
      entree: liste[c.cle],
      de: c.ligne,
      a: k + 1 < coupes.length ? coupes[k + 1].ligne : lignes.length,
    })),
    introuvables: introuvables.map((i) => ({ entree: liste[i.cle], ouverture: i.ouverture })),
  }
}
