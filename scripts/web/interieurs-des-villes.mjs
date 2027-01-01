// Juge les intérieurs de toutes les villes (`src/scenes/villes/*.json`), secteur par secteur, par `signalementsDesInterieurs`
// (src/scenes/villes/interieurs.ts) dans des fils de travail ; rouge, il nomme chaque secteur et ce qui y cloche, et chaque courtine
// écrite qu'une ville ne trace pas (`refusDesCourtines`, src/noyau/monde/bati/ronde.ts). Un secteur vert ne
// se rejuge que si le code du jugement, sa scène, ce qui la borde ou les données du catalogue lues changent : son verdict se
// garde sous `node_modules/.cache/interieurs-des-villes/`. MyEdO/game#5041
// Usage : npm run villes:interieurs
import { createHash } from 'node:crypto'
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { chargerAssets } from '../../hotes/godot/asset/charger.mjs'
import { tableTotale } from '../../src/lib/tableTotale.ts'
import { repartir } from './fils.mjs'
import { avecLePaquet, filsDeLaMachine, oublierLesAnciens } from './paquet-du-noyau.mjs'

const DEPOT = fileURLToPath(new URL('../..', import.meta.url))
const VILLES = join(DEPOT, 'src/scenes/villes'), CACHE = join(DEPOT, 'node_modules/.cache/interieurs-des-villes')
const FIL = new URL('./fil-des-interieurs.mjs', import.meta.url), FILS = filsDeLaMachine({ tasMo: 2500, memoire: 3.5e9 })
/** Les données du catalogue que lit le jugement ; le fil refuse qu'il en lise une autre. */
const DONNEES = ['materials.json', 'props.json', 'semences-de-scene.json']

const rouge = (nom, dits) => `${nom} :\n${dits.map((dit) => `  - ${dit}`).join('\n')}`

/** Chaque secteur de chaque ville : sa scène, ce qui la borde, et s'il est le plus grand de sa ville ; et les villes dont une courtine ne se trace pas. */
async function secteursAJuger() {
  const { autourDuSecteur, catalogueDuProcessus, lireVille, refusDesCourtines, scenarioDeVille } = await chargerAssets([
    "export { catalogueDuProcessus } from '/src/data/catalogueDuProcessus.ts';",
    "export { refusDesCourtines } from '/src/noyau/monde/bati/ronde.ts';",
    "export { autourDuSecteur, lireVille, scenarioDeVille } from '/src/scenes/villes/ville.ts';",
  ])
  const cat = catalogueDuProcessus(), taille = ({ emprises, decors }) => emprises.length + decors.length, rouges = []
  const secteurs = readdirSync(VILLES).filter((f) => f.endsWith('.json')).sort().flatMap((fichier) => {
    const ville = lireVille(JSON.parse(readFileSync(join(VILLES, fichier), 'utf8')), cat)
    const plusGrand = ville.secteurs.reduce((a, b) => (taille(b) > taille(a) ? b : a))
    let n = 0
    const refus = refusDesCourtines(scenarioDeVille(ville).construire(() => `v${n++}`, cat).scene)
    if (refus.length) rouges.push(rouge(fichier, refus))
    return ville.secteurs.map((secteur) => {
      n = 0
      const { scene } = scenarioDeVille(ville, secteur.id).construire(() => `e${n++}`, cat)
      return { nom: `${fichier}, ${secteur.id}`, taille: taille(secteur), grand: secteur === plusGrand, interieurs: { scene, autour: autourDuSecteur(ville, secteur.id, cat) } }
    })
  })
  return { secteurs, donnees: tableTotale(DONNEES, (f) => cat[f]), rouges }
}

const { secteurs, donnees, rouges } = await secteursAJuger()
const refaits = await avecLePaquet('src/scenes/villes/interieurs.ts', CACHE, async (paquet, empreinte) => {
  oublierLesAnciens(CACHE, empreinte)
  const commun = JSON.stringify(donnees) + readFileSync(FIL, 'utf8')
  const verdict = ({ grand, interieurs }) => join(CACHE, `${empreinte}-${createHash('sha256').update(commun).update(JSON.stringify([grand, interieurs])).digest('hex')}`)
  const taches = secteurs.map((s) => ({ ...s, garde: verdict(s) })).filter(({ garde }) => !existsSync(garde)).sort((a, b) => b.taille - a.taille)
  await repartir({
    module: FIL, nombre: FILS.nombre, options: { workerData: { paquet: pathToFileURL(paquet).href, donnees }, resourceLimits: FILS.resourceLimits }, taches,
    recevoir: ({ nom, garde }, dits) => {
      if (dits.length) rouges.push(rouge(nom, dits))
      else writeFileSync(garde, '')
    },
  })
  return taches.length
})
console.log(`${secteurs.length} secteurs de ville, ${refaits} jugés à neuf, ${rouges.length} rouge(s).`)
if (rouges.length) {
  console.error(rouges.sort().join('\n'))
  process.exitCode = 1
}
