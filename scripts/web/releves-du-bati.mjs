// Le relevé du bâti des villes d'une page construite (`src/noyau/monde/bati/releve.ts`), déposé en `releve/bati.json` à côté de
// chacune : la page l'y lit au lieu de calculer toute la ville avant de l'ouvrir. Chaque morceau garde le sien sous
// `node_modules/.cache/releves-du-bati/`, au nom de ce dont il dépend : l'atelier du bâti et lui-même. MyEdO/game#7374
// Usage : node scripts/web/releves-du-bati.mjs dist/<page> [projets/<projet>], sans projet pour toutes les villes
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, totalmem } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { Worker } from 'node:worker_threads'
import { build } from 'vite'
import { chargerAssets } from '../../hotes/godot/asset/charger.mjs'
import { villesDImmersion } from './construire-une-page.mjs'
import { optionsDeVite, SORTIE_DE_VITE } from './options-de-vite.mjs'

const DEPOT = fileURLToPath(new URL('../..', import.meta.url))
const CACHE = join(DEPOT, 'node_modules/.cache/releves-du-bati')
/** Le tas (Mo) d'un fil, et la mémoire (octets) qu'il prend avec ses tableaux. */
const TAS_D_UN_FIL_MO = 2000, MEMOIRE_D_UN_FIL = 5e9
const FIL = new URL('./fil-du-releve.mjs', import.meta.url)

/** Le paquet du seul atelier du bâti, et son empreinte. */
async function paqueterLAtelier() {
  const atelier = join(CACHE, `atelier-${process.pid}`)
  await build({
    ...optionsDeVite(DEPOT),
    build: {
      lib: { entry: join(DEPOT, 'src/noyau/monde/bati/releve.ts'), formats: ['es'], fileName: () => 'atelier.mjs' },
      outDir: atelier, ...SORTIE_DE_VITE, target: 'node24', rolldownOptions: { treeshake: { moduleSideEffects: false } },
    },
  })
  const paquet = join(atelier, 'atelier.mjs')
  return { atelier, paquet, empreinte: createHash('sha256').update(readFileSync(paquet)).digest('hex').slice(0, 16) }
}

/** Le relevé de chacun des `morceaux`, en JSON, ceux du cache relus. */
async function relever(morceaux) {
  mkdirSync(CACHE, { recursive: true })
  const { atelier, paquet, empreinte } = await paqueterLAtelier()
  for (const f of readdirSync(CACHE)) if (f.endsWith('.json') && !f.startsWith(empreinte)) rmSync(join(CACHE, f), { force: true })
  const ranges = morceaux.map((morceau) => join(CACHE, `${empreinte}-${createHash('sha256')
    .update(JSON.stringify(morceau, (_, v) => (v instanceof Set ? [...v] : v))).digest('hex')}.json`))
  const aFaire = morceaux.map((_, i) => i).filter((i) => !existsSync(ranges[i]))
    .sort((i, j) => (morceaux[j][0].emprises?.length ?? 0) - (morceaux[i][0].emprises?.length ?? 0))
  const nombre = Math.min(aFaire.length, availableParallelism(), Math.max(1, Math.floor(totalmem() / MEMOIRE_D_UN_FIL)))
  const fils = Array.from({ length: nombre }, () => new Worker(FIL, { workerData: pathToFileURL(paquet).href, resourceLimits: { maxOldGenerationSizeMb: TAS_D_UN_FIL_MO } }))
  try {
    await Promise.all(fils.map((fil) => new Promise((finir, refuser) => {
      let i
      const suivant = () => {
        i = aFaire.shift()
        if (i === undefined) finir()
        else fil.postMessage(morceaux[i])
      }
      fil.on('error', refuser)
      fil.on('message', (releve) => {
        writeFileSync(`${ranges[i]}.${process.pid}`, releve)
        renameSync(`${ranges[i]}.${process.pid}`, ranges[i])
        suivant()
      })
      suivant()
    })))
  } finally {
    await Promise.all(fils.map((fil) => fil.terminate()))
    rmSync(atelier, { recursive: true, force: true })
  }
  return ranges.map((fichier) => readFileSync(fichier, 'utf8'))
}

/** Dépose sous `sortie` le relevé du bâti de chacune des `villes` à relevé (`villesDImmersion`). */
async function deposerLesRelevesDuBati(sortie, villes) {
  const { preparerVilleDuCommun, decorsDuBati, empreinteDuBati, morceauxDuBati } = await chargerAssets([
    "export { preparerVilleDuCommun } from '/src/hote/partieDuCommun.ts';",
    "export { decorsDuBati, empreinteDuBati, morceauxDuBati } from '/src/noyau/index.ts';",
  ])
  for (const { source, base, geometrie } of villes) {
    if (!source) continue
    const { scene, catalogue } = preparerVilleDuCommun(JSON.parse(readFileSync(geometrie, 'utf8'))).ouvrir().etat()
    const decors = decorsDuBati(scene, catalogue), morceaux = await relever(morceauxDuBati(scene, decors))
    writeFileSync(join(sortie, base, 'releve/bati.json'), `{"empreinte":${empreinteDuBati(scene, decors)},"morceaux":[${morceaux.join(',')}]}`)
  }
}

if (import.meta.main) {
  const [sortie, projet] = process.argv.slice(2)
  await deposerLesRelevesDuBati(resolve(sortie), villesDImmersion(projet && resolve(projet)))
}
