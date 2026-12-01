// Lectures page à page de ce qu'un PDF AFFICHE, un process python par appel (`pdf-affiche.py`,
// pdfminer) : CARACTÈRES affichés (lus par `marker-pages.mjs`) et LIGNES affichées (lues par
// `marker-pages.mjs` et `empty-folios-stock.mjs`).
import { mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { tmpdir } from 'node:os'
import { fileURLToPath } from 'node:url'
import { execFileSync } from 'node:child_process'

const PDF_AFFICHE_SCRIPT = join(dirname(fileURLToPath(import.meta.url)), 'pdf-affiche.py')

/** `Map(index -> valeur)` du JSON `{K: valeur}` que `pdf-affiche.py` écrit pour les pages `indices`
 *  (0-based) ; `options` = arguments passés au script après la sortie. */
function parPage(pdfPath, indices, ...options) {
  if (!indices.length) return new Map()
  const dir = mkdtempSync(join(tmpdir(), 'pdf-extract-'))
  const outPath = join(dir, 'pages.json')
  try {
    execFileSync('python', [PDF_AFFICHE_SCRIPT, pdfPath, indices.join(','), outPath, ...options], { maxBuffer: 128 * 1024 * 1024 })
    const raw = JSON.parse(readFileSync(outPath, 'utf8'))
    const map = new Map()
    for (const [k, v] of Object.entries(raw)) map.set(Number(k), v)
    return map
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

/** Caractères affichés des pages `indices` (0-based) de `pdfPath` : `Map(index -> n | null)`. */
export const caracteresAffiches = (pdfPath, indices) => parPage(pdfPath, indices)

/** Lignes affichées des pages `indices` (0-based) de `pdfPath`, dans l'ordre de la mise en page :
 *  `Map(index -> string[] | null)`. */
export const lignesAffichees = (pdfPath, indices) => parPage(pdfPath, indices, '--lignes')
