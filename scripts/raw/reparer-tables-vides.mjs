// RÉPARATION des COLONNES et RANGÉES VIDES d'un livre extrait (#6140) : une colonne vide jusque dans son en-tête, une
// rangée de données sans une seule cellule pleine quittent la table (`check-source-tables.mjs`, familles `colonne-vide`
// et `rangee-vide`). L'ancre de page posée devant une rangée vide passe à la rangée suivante, ou sous la table si la
// rangée la ferme : la page coupe au même endroit.
// EXCLUS : le fichier dont un site de ces familles porte sa `preuve` au stock, un formulaire imprimé vide.
// NON VU : la colonne à l'en-tête plein et aux cellules vides, qui se lit au PDF.
// Une rangée retirée déplace les lignes qui la suivent : `reanchor.mjs --remap` puis `reparer-adresses.mjs` les suivent.
//
// Usage : node scripts/raw/reparer-tables-vides.mjs <clé du livre> [--apply]
// Sans `--apply`, rend le compte de chaque fichier. Idempotent : rejoué sur un livre réparé, il n'écrit rien.
import { writeFileSync } from 'node:fs'
import { estLigneDeTable, stripSpans } from '../../src/data/schemas/source/decoupe/bloc.ts'
import { estSeparateur } from '../../src/data/schemas/source/decoupe/table.ts'
import { lireEntreesDeSite } from '../guards/lib/stockDeSites.mjs'
import { livreExtraitDe } from './_lib.mjs'
import { cheminDe, lireDossier } from './check-source-format.mjs'
import { STOCK_PATH } from './check-source-tables.mjs'
import { exigerRacineAtlas } from './lib/entree-atlas.mjs'

const FAMILLES = ['colonne-vide', 'rangee-vide']
/** Les cellules d'une ligne de table entre ses barres de bord ; la barre échappée reste dans sa cellule. */
const cellules = (ligne) => ligne.split(/(?<!\\)\|/)
const estVide = (cellule) => !(cellule ?? '').trim()

/** Une table sans ses colonnes ni ses rangées vides. PURE. @param {string[]} lignes
 *  @returns {{ lignes: string[], colonnes: number, rangees: number }} */
function sansVide(lignes) {
  const separateurs = lignes.map(estSeparateur)
  const corps = lignes.map((l) => cellules(stripSpans(l)))
  const largeur = Math.max(...corps.map((r) => r.length))
  const vides = new Set()
  for (let c = 1; c < largeur - 1; c++) if (corps.every((r, i) => separateurs[i] || estVide(r[c]))) vides.add(c)
  if (vides.size === largeur - 2) return { lignes, colonnes: 0, rangees: 0 }
  const sorties = []
  let rangees = 0
  let ancres = ''
  lignes.forEach((ligne, i) => {
    if (i > 1 && !separateurs[i] && corps[i].every(estVide)) {
      rangees++
      ancres += ligne.slice(0, ligne.indexOf('|'))
      return
    }
    sorties.push(ancres + (vides.size ? cellules(ligne).filter((_, c) => !vides.has(c)).join('|') : ligne))
    ancres = ''
  })
  if (ancres) sorties.push(ancres)
  return { lignes: sorties, colonnes: vides.size, rangees }
}

/** Le texte d'un fichier, ses tables sans colonne ni rangée vide. PURE.
 *  @returns {{ texte: string, colonnes: number, rangees: number }} */
export function reparer(texte) {
  const lignes = texte.split('\n')
  const sorties = []
  let colonnes = 0
  let rangees = 0
  for (let i = 0; i < lignes.length;) {
    let fin = i
    while (fin < lignes.length && estLigneDeTable(lignes[fin])) fin++
    if (fin - i < 2) { sorties.push(...lignes.slice(i, fin + 1)); i = fin + 1; continue }
    const table = sansVide(lignes.slice(i, fin))
    sorties.push(...table.lignes)
    colonnes += table.colonnes
    rangees += table.rangees
    i = fin
  }
  return { texte: sorties.join('\n'), colonnes, rangees }
}

function main() {
  const args = process.argv.slice(2)
  const id = args.find((a) => !a.startsWith('--'))
  const livre = id && livreExtraitDe(id)
  if (!livre) {
    console.error(id ? `reparer-tables-vides : « ${id} » n'est pas un livre extrait` : 'usage : node scripts/raw/reparer-tables-vides.mjs <clé du livre> [--apply]')
    process.exitCode = 2
    return
  }
  const dir = cheminDe(livre.dir)
  const formulaires = new Set(lireEntreesDeSite(STOCK_PATH).filter((e) => e.preuve && FAMILLES.includes(e.famille)).map((e) => e.fichier))
  const apply = args.includes('--apply')
  let touches = 0
  for (const { nom, texte } of lireDossier(dir)) {
    const r = formulaires.has(`${dir}/${nom}`) ? null : reparer(texte)
    if (!r || r.texte === texte) continue
    touches++
    console.log(`${nom} : ${r.colonnes} colonne(s), ${r.rangees} rangée(s)`)
    if (apply) writeFileSync(`${dir}/${nom}`, r.texte)
  }
  console.log(`${id} : ${touches} fichier(s) ${apply ? 'réparé(s)' : 'à réparer — --apply pour écrire'}`)
}

if (import.meta.main) {
  exigerRacineAtlas()
  main()
}
