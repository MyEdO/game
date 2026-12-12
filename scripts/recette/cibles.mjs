// Plan #5236. Vérifie la matrice des écrans sur les états effectivement exportés par les maquettes.
// Avec un dossier de PNG de godot:maquettes, compare aussi ses images aux décisions enregistrées.
import assert from 'node:assert/strict'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { DOSSIER_DES_ETALONS, MAQUETTES_VALIDEES, VALIDES, ecartsAuxValidees, empreinte } from '../../hotes/godot/planches.mjs'
import { listerEntrees } from '../guards/lib/lister.mjs'

const racine = fileURLToPath(new URL('../../', import.meta.url))
const matrice = join(racine, 'docs/plans/5236/cibles.md')
const sources = join(dirname(MAQUETTES_VALIDEES), 'propositions/sources/maquettes')
const lire = (fichier) => readFileSync(fichier, 'utf8')
const registre = JSON.parse(lire(MAQUETTES_VALIDEES))
const etalonsValides = JSON.parse(lire(VALIDES))
const lignes = new Map()
const etalonsLies = new Set()
const qualifications = { Vue: 0, Partiel: 0, Flux: 0 }
const liens = (texte) => Array.from(texte.matchAll(/\[([^\]]+)\]\(([^)]+)\)/g), ([, label, href]) => {
  const fichier = resolve(dirname(matrice), href)
  assert.ok(statSync(fichier).isFile(), href)
  return { label, fichier }
})

// Les liens et les associations viennent de la revue humaine, les noms et empreintes des registres.
for (const ligne of lire(matrice).split('\n')) {
  if (!ligne.startsWith('| [')) continue
  const [, cible, etats, preuve, jeu, captures] = ligne.split('|').map((part) => part.trim())
  const [{ label: ecran, fichier }] = liens(cible)
  assert.equal(fichier, join(sources, ecran + '.ts'))
  assert.ok(!lignes.has(ecran), ecran + ' dupliqué dans la matrice')
  assert.ok(Object.hasOwn(qualifications, preuve), ecran + ' sans qualification')
  qualifications[preuve]++
  const correspondances = liens(jeu)
  assert.ok(correspondances.length, ecran + ' sans source applicative')
  if (preuve === 'Flux') assert.ok(correspondances.some((lien) => lien.fichier.endsWith('.test.ts')), ecran + ' sans test du flux')
  for (const lien of correspondances) {
    assert.match(relative(racine, lien.fichier), /^(?:src[/\\](?:noyau|hote|engine)|hotes[/\\](?:godot[/\\](?:projet|pont)|pions|kit)|scripts[/\\]recette)[/\\]/)
  }
  const images = liens(captures)
  assert.ok(images.length || captures === '—', ecran + ' sans image ni tiret')
  for (const lien of images) {
    assert.equal(lien.fichier, join(DOSSIER_DES_ETALONS, lien.label + '.png'))
    etalonsLies.add(lien.label)
  }
  lignes.set(ecran, etats.split(', '))
}

const ecrans = []
const etats = new Set()
for (const { nom } of listerEntrees(sources).entrees.filter((f) => f.nom.endsWith('.ts'))) {
  const definition = (await import(pathToFileURL(join(sources, nom)).href)).default
  if (!definition?.etats) continue
  const ecran = nom.slice(0, -3)
  ecrans.push(ecran)
  const noms = []
  for (const etat of definition.etats) {
    const id = ecran + '-' + etat.nom
    assert.ok(!etats.has(id), id + ' dupliqué dans les données')
    etats.add(id)
    noms.push(etat.nom + (Object.hasOwn(registre, id) ? '' : '*'))
  }
  assert.deepEqual(lignes.get(ecran)?.toSorted(), noms.toSorted(), 'États de ' + ecran)
}
assert.deepEqual([...lignes.keys()].sort(), ecrans.sort(), 'Écrans de la matrice')
for (const id of Object.keys(registre)) assert.ok(etats.has(id), id + ' validé sans état source')

const captures = listerEntrees(DOSSIER_DES_ETALONS).entrees.filter((f) => f.nom.endsWith('.png')).map((f) => f.nom.slice(0, -4))
assert.deepEqual([...etalonsLies].sort(), captures.sort(), 'Étalons du jeu à rattacher aux écrans')
function verifier(dossier, attendus) {
  const ecarts = ecartsAuxValidees(attendus, (id) => {
    const chemin = join(dossier, id + '.png')
    return existsSync(chemin) ? empreinte(readFileSync(chemin)) : undefined
  })
  assert.deepEqual(ecarts, [], 'Images absentes ou différentes des décisions dans ' + dossier)
}
verifier(DOSSIER_DES_ETALONS, etalonsValides)
const nombre = Object.keys(registre).length
console.log(`${lignes.size} écrans de maquette, ${etats.size} états dont ${nombre} validés. ${captures.length} étalons du jeu, ${Object.keys(etalonsValides).length} validés.`)
console.log('Familles par type de correspondance', qualifications)
if (process.argv[2]) {
  verifier(process.argv[2], registre)
  console.log(`${nombre} empreintes de maquettes vérifiées dans ${process.argv[2]}.`)
}
