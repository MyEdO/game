// Garde de complétude CATALOGUE↔CHAPITRE (#604, fragilité identifiée par un juge ciblé après la refonte
// de la mesure de couverture).
// `holesOf` (coverage.mjs) marque une section 'catalogue' — et `classify` marque un chapitre `📖` —
// dès que le CHAPITRE est crédité par un `catalogue-*.md` (`cat`, `catalogChaptersOf`) ou que la section
// s'ouvre dans la plage de son entrée `enCatalogue`, SANS vérifier
// que le TITRE de la section figure vraiment dans le bloc `## [ABBR NN]` correspondant. La fiabilité du
// mark repose ENTIÈREMENT sur la convention « un catalogue transcrit le chapitre en entier, ou dans sa
// plage » : sans verrou, un catalogue qui transcrirait un chapitre MIXTE partiellement (ex. juste le
// statblock d'une créature) tout en citant `ABBR NN` laisserait les sections de règles omises marquées
// `📖` à tort.
// Ici : verrou STRUCTUREL de cette convention — pour chaque chapitre crédité, chaque section
// (`sectionsOf` au niveau adaptatif du livre, #604) doit avoir son titre (normalisé comme
// `check-entity-in-chapter.mjs` : markdown/casse/accents dépouillés, `normalizeLoose`) présent parmi
// les headings du bloc catalogue. Absence = violation : le `📖` mentirait. Tolérance ZÉRO — pas de
// baseline (à la différence de `check-entity-in-chapter`, dont le stock historique justifiait un
// cliquet) : toute régression future doit échouer immédiatement, jamais se glisser sous un seuil.
// Une entrée `enCatalogue` à PLAGE (`from`/`to`, `docs/ajouter-un-livre-source.md` § registre de
// chapitres) ne transcrit que sa plage : seules les sections qui s'ouvrent DANS la plage sont dues, la
// plage mesurée par la découpe même de `build-catalogs.mjs` (`chapterFile(…, { from, to })`, `lo`/`hi`),
// bornes et appartenance (`bornesDues`, `sectionDue`) partagées avec `holesOf` de coverage.mjs (#5330).
// Re-run : node scripts/raw/check-catalogue-complete.mjs (npm run raw:check-catalogue-complete).
import { sectionsOf, catalogChaptersOf, cleanTitle, pagesLues, plagesCataloguees, bornesDues, sectionDue } from './coverage.mjs'
import { niveauDeSectionDe, texteDuChapitre } from './_lib.mjs'
import { LECTEUR_DU_DISQUE } from '../source/lieux.mjs'
import { normalizeLoose } from './check-entity-in-chapter.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'
// `## [ABBR NN] Titre` — patron STRUCTUREL des blocs catalogue (vérifié #604 : coïncide exactement,
// chapitre pour chapitre, avec `catalogChaptersOf` — 112/112 des deux côtés sur le stock mesuré).
const BLOCK_RE = /^## \[([^\]]+)\]/

/** Découpe TOUS les `catalogue-*.md` de `docs` en blocs `Map("ABBR NN" -> string[])` — un bloc par
 *  heading `## [ABBR NN]`, jusqu'au PROCHAIN bloc (dans le MÊME fichier) ou EOF. `headings` = tous les
 *  titres `#{2,6}` du bloc (le heading de bloc lui-même compris), normalisés (`cleanTitle` +
 *  `normalizeLoose` — même nettoyage des deux côtés de la comparaison, jamais une resaisie). PURE. */
export function catalogueBlocksOf(docs) {
  const blocks = new Map()
  for (const d of docs) {
    if (d.classe !== 'catalogue') continue
    const lines = d.text.split('\n')
    const starts = []
    lines.forEach((l, i) => {
      const m = BLOCK_RE.exec(l)
      if (m) starts.push({ line: i, key: m[1].trim() })
    })
    for (let k = 0; k < starts.length; k++) {
      const lo = starts[k].line
      const hi = k + 1 < starts.length ? starts[k + 1].line : lines.length
      const headings = []
      for (let i = lo; i < hi; i++) {
        const m = /^#{2,6}\s*(.*)$/.exec(lines[i])
        if (m) headings.push(normalizeLoose(cleanTitle(m[1])))
      }
      blocks.set(starts[k].key, (blocks.get(starts[k].key) || []).concat(headings))
    }
  }
  return blocks
}

function splitKey(key) {
  const m = /^(.+) (\d+)$/.exec(key)
  return m ? [m[1], m[2]] : [null, null]
}

/** Pour chaque chapitre crédité (`catalogCh`), chaque section NON-intro dont le titre normalisé est
 *  ABSENT des headings de son bloc catalogue (`blocks`) → violation `{ ab, nn, title, lo, hi }`. Un
 *  chapitre crédité SANS bloc structurel résolu (`blocks` ne le connaît pas) est LUI-MÊME une violation
 *  (toutes SES sections) — la convention qui justifie `📖` n'a alors aucune preuve structurelle du tout.
 *  Un chapitre dont TOUTES les entrées `enCatalogue` (`plages`) sont à plage ne doit que les sections qui
 *  s'ouvrent dans l'une d'elles ; une entrée sans `from`, ou aucune entrée, le doit en entier.
 *  Le Source se lit au lecteur `lecteur` (`texteDuChapitre`, `bornesDues`) : celui du disque par défaut, celui de
 *  la porte sous test — pas autrement pur. */
export function scanIncompleteChapters(catalogCh, blocks, plages = plagesCataloguees(), lecteur = LECTEUR_DU_DISQUE) {
  const violations = []
  for (const key of catalogCh) {
    const [ab, nn] = splitKey(key)
    if (!ab) continue
    const lu = texteDuChapitre(ab, nn, lecteur)
    if (!lu) continue
    const text = lu.texte
    const bornes = bornesDues(ab, nn, plages.get(key), lecteur)
    // Exclut les sections `enfoui` (titre de chapitre VOISIN bavé par l'extraction, #454/H1 orné) :
    // ce n'est pas du contenu du chapitre crédité, un catalogue n'a pas à le transcrire (miroir du
    // `.filter(!enfoui)` de `classify` dans coverage.mjs — même artefact, même exclusion).
    const sections = sectionsOf(text, niveauDeSectionDe(ab))
      .filter((s) => !s.isIntro && !s.enfoui)
      .filter((s) => sectionDue(s, bornes))
    const headings = blocks.get(key) || []
    for (const s of sections) {
      const needle = normalizeLoose(cleanTitle(s.title))
      if (!needle) continue
      if (!headings.includes(needle)) {
        violations.push({ ab, nn: Number(nn), title: s.title, lo: s.lo, hi: s.hi - 1 })
      }
    }
  }
  return violations
}

function main() {
  const docs = pagesLues()
  const catalogCh = catalogChaptersOf(docs)
  const blocks = catalogueBlocksOf(docs)
  const violations = scanIncompleteChapters(catalogCh, blocks)

  console.log(`check-catalogue-complete : ${violations.length} section(s) de chapitre(s) catalogué(s) ABSENTE(s) de leur bloc \`catalogue-*.md\`, sur ${catalogCh.size} chapitre(s) crédités`)
  if (violations.length) {
    console.log('Le mark 📖 MENT sur ces chapitres (transcription partielle, pas entière) :')
    for (const v of violations) console.log(`  ${v.ab} ${v.nn} l.${v.lo}-${v.hi} « ${v.title} » — absente du bloc catalogue`)
    process.exitCode = 1
    return
  }
  console.log('OK — chaque chapitre crédité par un catalogue y est transcrit en entier, ou dans sa plage (tolérance zéro, aucune baseline).')
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
