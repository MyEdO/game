// Le relevé du bâti des villes d'une page construite (`src/noyau/monde/bati/releve.ts`), déposé, compressé, en `releve/bati.json.gz` à côté de
// chacune, et ses dessins de loin et de près (`dessinsServis.ts`), compressés sous `releve/dessins/` au nom de leur contenu : la
// page les lit au lieu de calculer la ville. Chaque morceau garde les siens sous `node_modules/.cache/releves-du-bati/`, au nom de
// ce dont il dépend : l'atelier du bâti et lui-même. MyEdO/game#7374
// Usage : node scripts/web/releves-du-bati.mjs dist/<page> [projets/<projet>], sans projet pour toutes les villes
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { availableParallelism, totalmem } from 'node:os'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import { Worker } from 'node:worker_threads'
import { build } from 'vite'
import { chargerAssets } from '../../hotes/godot/asset/charger.mjs'
import { tableTotale } from '../../src/lib/tableTotale.ts'
import { villesDImmersion } from './construire-une-page.mjs'
import { optionsDeVite, SORTIE_DE_VITE } from './options-de-vite.mjs'

const DEPOT = fileURLToPath(new URL('../..', import.meta.url))
const CACHE = join(DEPOT, 'node_modules/.cache/releves-du-bati')
/** Le tas (Mo) d'un fil, et la mémoire (octets) qu'il prend avec ses tableaux. */
const TAS_D_UN_FIL_MO = 3000, MEMOIRE_D_UN_FIL = 5e9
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

/** Ce que le cache garde d'un morceau : ses dessins, puis son relevé, dont la présence dit le morceau complet. */
const PARTS = ['ebauche', 'detail', 'releve']

/** Le fichier de chaque part (`PARTS`) de chacun des `morceaux`, ceux qui manquent au cache calculés. */
async function relever(morceaux) {
  mkdirSync(CACHE, { recursive: true })
  const { atelier, paquet, empreinte } = await paqueterLAtelier()
  for (const f of readdirSync(CACHE)) if (!f.startsWith(empreinte) && !/^atelier-|\.\d+$/.test(f)) rmSync(join(CACHE, f), { force: true })
  const ranges = morceaux.map((morceau) => join(CACHE, `${empreinte}-${createHash('sha256')
    .update(JSON.stringify(morceau, (_, v) => (v instanceof Set ? [...v] : v))).digest('hex')}`))
  const aFaire = morceaux.map((_, i) => i).filter((i) => !existsSync(`${ranges[i]}.releve`))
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
      fil.on('message', (parts) => {
        for (const part of PARTS) {
          writeFileSync(`${ranges[i]}.${process.pid}`, parts[part])
          renameSync(`${ranges[i]}.${process.pid}`, `${ranges[i]}.${part}`)
        }
        suivant()
      })
      suivant()
    })))
  } finally {
    await Promise.all(fils.map((fil) => fil.terminate()))
    rmSync(atelier, { recursive: true, force: true })
  }
  return ranges.map((range) => tableTotale(PARTS, (part) => `${range}.${part}`))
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
    const releve = join(sortie, base, 'releve'), dessins = join(releve, 'dessins')
    rmSync(dessins, { recursive: true, force: true })
    mkdirSync(dessins, { recursive: true })
    const deposer = (fichier) => {
      const octets = readFileSync(fichier), nom = `${createHash('sha256').update(octets).digest('hex').slice(0, 16)}.bin`
      writeFileSync(join(dessins, nom), octets)
      return nom
    }
    const noms = morceaux.map(({ ebauche, detail }) => ({ ebauche: deposer(ebauche), detail: deposer(detail) }))
    writeFileSync(join(releve, 'bati.json.gz'), gzipSync(`{"empreinte":${empreinteDuBati(scene, decors)},"dessins":${JSON.stringify(noms)},"morceaux":[${morceaux.map((m) => readFileSync(m.releve, 'utf8')).join(',')}]}`, { level: 9 }))
  }
}

if (import.meta.main) {
  const [sortie, projet] = process.argv.slice(2)
  await deposerLesRelevesDuBati(resolve(sortie), villesDImmersion(projet && resolve(projet)))
}
