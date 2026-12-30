// Outil de TRIAGE d'un ré-ancrage de chapitre (#1318 axe E3) — jamais une garde.
//
// `check-refs`/`check-code-refs` bornent la ligne, `raw-ref-integrity` rougit la ligne VIDE sans
// recouvrement : aucun des trois ne voit la réf qui tombe sur une ligne PLEINE mais ÉTRANGÈRE au
// passage (angle mort asserté dans `src/raw-ref-integrity.test.ts`). Une dérive de ligne post-
// ré-extraction Marker en produit en masse — mesure du lot E3-L11 : 13 sites survivants de règles
// pourtant remappées ailleurs dans le même geste, tous invisibles aux trois gardes.
//
// Cet outil confronte TOUTE réf d'un chapitre au TEXTE de sa ligne, triée par ligne citée, pour que
// le verdict se rende À L'ŒIL, une règle à la fois. Il n'assère rien et sort toujours 0 : la lecture
// du `Source/` reste humaine.
//
// Usage : node scripts/raw/audit-refs-chapitre.mjs LDB 85
//         node scripts/raw/audit-refs-chapitre.mjs EDOC 52 --largeur 200
//         node scripts/raw/audit-refs-chapitre.mjs "ADE II" 4
//
// Vocabulaire RÉUTILISÉ de `_lib.mjs` (source unique) : `refRe`/`ancresDuSuffixe`/
// `chapterFile`/`texteDuChapitre`/`bookOf`, et la COUTURE d'énumération de l'Atlas. Périmètre de
// balayage = les citants (`fichiersCitants(RACINES_CITANTES)`, lib/fichiersCitants.mjs) puis les pages de
// `docs/raw/` que la couture rend pour l'ACCEPTATION déclarée ci-dessous — ce qui sépare une page d'un
// rapport ré-généré ou d'une épreuve ne se redit pas ici.
import { readFileSync } from 'node:fs'
import { parUnitesDeCode } from '../guards/lib/lister.mjs'
import { refRe, ancresDuSuffixe, chapterFile, texteDuChapitre, bookOf, pagesDeLAtlas } from './_lib.mjs'
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs'
import { RACINES_CITANTES, fichiersCitants } from './lib/fichiersCitants.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'

const RAWDIR = 'docs/raw'
/** ACCEPTATION déclarée à la couture : les pages qui portent des réfs d'AUTEUR — ni rapport
 *  ré-généré (bornes de ligne, pas des citations), ni épreuve datée. */
export const CLASSES = ['fiche', 'catalogue', 'auteur']

/** Les fichiers balayés : les citants, puis les pages de l'Atlas acceptées (`CLASSES`). */
const fichiersScannes = () => [
  ...fichiersCitants(RACINES_CITANTES),
  ...pagesDeLAtlas(RAWDIR, { classes: CLASSES, absent: 'vide' }).map((p) => p.chemin),
]

/** Réfs d'une ligne visant `(abbr, nn)` — `{ ref, anchors }`. */
export function* refsInLine(ln, abbr, nn) {
  const wanted = Number(nn)
  const re = refRe()
  let m
  while ((m = re.exec(ln))) {
    if (m[2] == null || Number(m[2]) !== wanted) continue
    if (bookOf(m[1].replace(/\s+/g, ' ').trim()) !== abbr) continue
    yield { ref: `${abbr} ${wanted} l.${m[3]}${m[4]}`, anchors: ancresDuSuffixe(m[3], m[4]) }
  }
}

/** Balaye le dépôt et rend `Map(ref → { anchors, sites:[{file,row,cite}] })` pour un chapitre. */
export function auditChapter(abbr, nn) {
  const byRef = new Map()
  for (const f of fichiersScannes()) {
    const rel = f.split('\\').join('/')
    readFileSync(f, 'utf8').split('\n').forEach((ln, i) => {
      const vues = new Set()
      for (const { ref, anchors } of refsInLine(ln, abbr, nn)) {
        if (vues.has(ref)) continue
        vues.add(ref)
        const cur = byRef.get(ref) ?? { anchors, sites: [] }
        cur.sites.push({ file: rel, row: i + 1, cite: ln.trim() })
        byRef.set(ref, cur)
      }
    })
  }
  return byRef
}

/**
 * Les lignes du triage d'un chapitre lu au lecteur `lecteur` (celui du disque par défaut), ses réfs rendues par
 * `audit` ; `null` si le chapitre est introuvable.
 * @param {string} abbr @param {string} nn
 * @param {(abbr: string, nn: string) => Map<string, { anchors: number[][], sites: { file: string, row: number, cite: string }[] }>} audit
 * @param {{ largeur?: number, lecteur?: import('../source/lieux.mjs').LecteurDesFolios }} [options]
 * @returns {string[] | null}
 */
export function triageDuChapitre(abbr, nn, audit, { largeur = 150, lecteur = LECTEUR_DU_DISQUE } = {}) {
  const cf = chapterFile(abbr, nn, undefined, lecteur)
  if (!cf) return null
  const L = /** @type {{ texte: string }} */ (texteDuChapitre(abbr, nn, lecteur)).texte.split('\n')
  const byRef = audit(abbr, nn)
  const first = (ref) => Number(/l\.(\d+)/.exec(ref)[1])
  const refs = [...byRef.keys()].sort((a, b) => first(a) - first(b) || parUnitesDeCode(a, b))

  const lignes = [
    `# ${abbr} ${nn} — ${cf.path} (${L.length} lignes)`,
    `# ${refs.length} réf(s) distincte(s), ${[...byRef.values()].reduce((n, v) => n + v.sites.length, 0)} site(s)`,
    '# VIDE!! = la ligne citée ne porte RIEN · HORS BORNE!! = au-delà du chapitre',
    '# Le reste se juge À L\'ŒIL : une ligne PLEINE mais étrangère au sujet est une dérive, aucune garde ne la voit.',
  ]
  let vides = 0
  for (const ref of refs) {
    const { anchors, sites } = /** @type {{ anchors: number[][], sites: { file: string, row: number, cite: string }[] }} */ (byRef.get(ref))
    lignes.push(`\n=== ${ref}   (${sites.length} site(s))`)
    for (const [lo, hi] of anchors) {
      for (const n of lo === hi ? [lo] : [lo, hi]) {
        if (n < 1 || n > L.length) { lignes.push(`  L${n}: HORS BORNE!!`); vides++; continue }
        const txt = L[n - 1].trim()
        if (txt === '') { lignes.push(`  L${n}: VIDE!!`); vides++ }
        else lignes.push(`  L${n}: ${txt.slice(0, largeur)}`)
      }
    }
    for (const s of sites) lignes.push(`   @ ${s.file}:${s.row}  ${s.cite.slice(0, largeur)}`)
  }
  lignes.push(`\n${vides} ancre(s) VIDE!!/HORS BORNE!! — triage, pas un verdict.`)
  return lignes
}

/** Le triage du chapitre nommé par la ligne de commande. */
function main() {
  const argv = process.argv.slice(2)
  const wIdx = argv.indexOf('--largeur')
  const largeur = wIdx >= 0 ? Number(argv[wIdx + 1]) : 150
  const [abbr, nn] = wIdx >= 0 ? [...argv.slice(0, wIdx), ...argv.slice(wIdx + 2)] : argv
  if (!abbr || !nn) {
    console.error('usage : node scripts/raw/audit-refs-chapitre.mjs <ABRÉV> <NN> [--largeur N]')
    process.exit(2)
  }
  const lignes = triageDuChapitre(abbr, nn, auditChapter, { largeur })
  if (!lignes) {
    console.error(`chapitre introuvable : ${abbr} ${nn}`)
    process.exit(2)
  }
  for (const ligne of lignes) console.log(ligne)
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
