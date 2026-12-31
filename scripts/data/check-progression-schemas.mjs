// Étape de `npm run docs:check` : le SCHÉMA DE PROGRESSION de chaque niveau de Carrière est-il celui
// que le `Source/` imprime ? Consomme le comparateur PARTAGÉ `scripts/guards/lib/progressionSchemas.mjs`
// (le test `src/data/progression-schemas.test.ts` consomme le MÊME — un seul comparateur), qui lit les
// tables de schéma des chapitres du `Source/`.
//
// `--careers <chemin>` / `--careerLevels <chemin>` confrontent d'AUTRES fichiers que ceux de `src/data`
// au `Source/`, et `--racine <dossier>` lit les livres sous une AUTRE racine que celle du dépôt, où se résout le
// `dir` de chaque livre du registre (`lecteurDuDisque`, `scripts/source/lieux.mjs`) : un corpus forgé, un paramètre,
// jamais une passe (#5573). C'est ce qui rend le chemin d'ÉCHEC de ce CLI (message + code 1) éprouvable de bout en
// bout par `src/data/progression-schemas.test.ts` sur un livre forgé, et pas seulement son vert.
import { readFileSync } from 'node:fs'
import { auditProgressionSchemas, formatViolation } from '../guards/lib/progressionSchemas.mjs'
import { lecteurDuDisque } from '../source/lieux.mjs'

/** Le chemin que porte l'option `--nom`, ou `undefined`. @param {string} nom @returns {string | undefined} */
function chemin(nom) {
  const i = process.argv.indexOf(`--${nom}`)
  if (i < 0) return undefined
  const valeur = process.argv[i + 1]
  if (!valeur) {
    console.error(`--${nom} attend un chemin`)
    process.exit(2)
  }
  return valeur
}

/** Le JSON du fichier que nomme l'option `--nom`, ou `undefined`. @param {string} nom @returns {any} */
function json(nom) {
  const c = chemin(nom)
  return c === undefined ? undefined : JSON.parse(readFileSync(c, 'utf8'))
}

const racine = chemin('racine')
const a = auditProgressionSchemas({
  lecteur: racine === undefined ? undefined : lecteurDuDisque(racine),
  careers: json('careers'),
  careerLevels: json('careerLevels'),
})

/** @param {{ book: string, page: number | null, fichier: string, ligne: number }} t */
const lieu = (t) => `${t.book} folio ${t.page} (${t.fichier}:${t.ligne})`

console.log(
  `progression : ${a.couvertes}/${a.totalCarrieres} Carrières appariées à une table du Source/ ` +
    `(${a.totalTables} tables, livres : ${a.livres.join(', ')})`,
)
console.log(`  ${a.adaptees} Carrière(s) adaptée(s) de celle qu'elles remplacent`)
for (const x of a.ajustements) console.log(`  AJUSTEMENT ${x.career} niveau ${x.level} (${x.base}) : ${x.ote.join(', ')} → ${x.mis.join(', ')}`)
for (const [book, n] of Object.entries(a.parLivre).sort()) console.log(`  ${book} : ${n}`)
for (const [book, ids] of Object.entries(a.nonCouvertes).sort()) {
  console.log(`  ANGLE MORT ${book} : ${ids.length} Carrière(s) non couverte(s) — ${ids.join(', ')}`)
}
// Une table sans Carrière est NOMMÉE ici, à sa place, jamais comptée en `ko` (exemples,
// Carrières sans donnée) : `src/data/progression-schemas.test.ts` exige que chacune y soit rendue.
for (const b of a.bandesHorsDonnee) {
  console.log(`  TABLE HORS DONNÉE ${lieu(b)} : aucune Carrière de la donnée ne la réclame — titres ${JSON.stringify(b.titres)}`)
}

let ko = 0
// Le folio DÉCLARÉ par `careers.json` contre le folio de la table au `Source/` (#1640).
for (const e of a.folioEcarts) {
  console.error(`FOLIO ${e.career} (${e.book}) : careers.json déclare p.${e.declare}, la table est au folio ${e.imprime}`)
  ko++
}
for (const s of a.sansTitre) {
  console.error(`SANS TITRE ${s.career} : ${s.book} ch.${s.ch} l.${s.ligne}, sa prose n'est sous aucun titre à son nom — titres ${JSON.stringify(s.titres)}`)
  ko++
}
for (const v of a.violations) {
  console.error(`DÉSACCORD ${formatViolation(v)}`)
  ko++
}
for (const x of a.ambigus) {
  console.error(
    `AMBIGU ${lieu(x)} : titres ${JSON.stringify(x.titres)} rapprochent ${x.candidats.length} Carrières — ${x.candidats.join(', ')}`,
  )
  ko++
}
for (const d of a.doublons) {
  console.error(`DOUBLON ${d.career} : ${d.tables.length} tables la réclament — ${d.tables.join(', ')}`)
  ko++
}
for (const h of a.horsForme) {
  console.error(`HORS FORME ${lieu(h)} : ${h.defaut}`)
  ko++
}
if (ko > 0) {
  console.error(`\n${ko} désaccord(s) entre src/data (careers.json, careerLevels.json) et le Source/.`)
  process.exit(1)
}
console.log('progression : OK')
