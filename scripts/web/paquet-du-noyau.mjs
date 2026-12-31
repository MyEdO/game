// Un module du noyau empaqueté seul, avec ce qu'il importe, pour des fils de travail, et l'empreinte de son code : un calcul
// gardé à son nom ne se refait que si ce code change. MyEdO/game#7374
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { availableParallelism, totalmem } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'
import { optionsDeVite, SORTIE_DE_VITE } from './options-de-vite.mjs'

const DEPOT = fileURLToPath(new URL('../..', import.meta.url))

/** Combien de fils la machine porte, et leurs limites, quand chacun prend un tas de `tasMo` et `memoire` octets avec ses tableaux. */
export const filsDeLaMachine = ({ tasMo, memoire }) => ({
  nombre: Math.min(availableParallelism(), Math.max(1, Math.floor(totalmem() / memoire))),
  resourceLimits: { maxOldGenerationSizeMb: tasMo },
})

/** Un paquet ne porte pas les données du jeu : son code les reçoit. */
const SANS_CATALOGUE = {
  name: 'sans-catalogue-du-processus',
  load: (id) => (id.endsWith('/src/data/catalogueDuProcessus.ts')
    ? "export function catalogueDuProcessus() { throw new Error('un paquet du noyau reçoit son catalogue') }"
    : null),
}

/** Le paquet du module `entree` (chemin du dépôt), sous le dossier `cache`, le temps de `faire`, qui en reçoit le chemin et l'empreinte. */
export async function avecLePaquet(entree, cache, faire) {
  mkdirSync(cache, { recursive: true })
  const dossier = join(cache, `paquet-${process.pid}`)
  try {
    await build({
      ...optionsDeVite(DEPOT),
      plugins: [SANS_CATALOGUE],
      build: {
        lib: { entry: join(DEPOT, entree), formats: ['es'], fileName: () => 'paquet.mjs' },
        outDir: dossier, ...SORTIE_DE_VITE, target: 'node24', rolldownOptions: { treeshake: { moduleSideEffects: false } },
      },
    })
    const paquet = join(dossier, 'paquet.mjs')
    return await faire(paquet, createHash('sha256').update(readFileSync(paquet)).digest('hex').slice(0, 16))
  } finally {
    rmSync(dossier, { recursive: true, force: true })
  }
}

/** Ôte de `cache` ce qu'une autre `empreinte` y a gardé, hors de ce qu'un autre processus y écrit. */
export function oublierLesAnciens(cache, empreinte) {
  if (existsSync(cache)) for (const f of readdirSync(cache)) if (!f.startsWith(empreinte) && !/^paquet-|\.\d+$/.test(f)) rmSync(join(cache, f), { force: true })
}
