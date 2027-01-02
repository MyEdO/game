// Le relevé du bâti des villes d'une page construite (`src/noyau/monde/bati/releve.ts`), déposé en `releve/bati.bin` à côté de
// chacune, et les vues de ses morceaux (`dessinsServis.ts`) sous `releve/dessins/` au nom de leur contenu, tous compressés : la
// page les lit au lieu de calculer la ville. Une ville à peuplement (`src/scenes/peuplements/`) y dépose aussi ses gens, `releve/gens.bin`
// (`src/noyau/monde/ville/publication.ts`, #8166). Chaque morceau garde les siens sous `node_modules/.cache/releves-du-bati/`, au nom de
// ce dont il dépend : l'atelier du bâti et lui-même. MyEdO/game#7374
// Usage : node scripts/web/releves-du-bati.mjs dist/<page> [projets/<projet>], sans projet pour toutes les villes
import { createHash } from 'node:crypto'
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'
import { gzipSync } from 'node:zlib'
import { chargerAssets } from '../../hotes/godot/asset/charger.mjs'
import { tableTotale } from '../../src/lib/tableTotale.ts'
import { VUES_DU_BATI } from '../../src/noyau/monde/bati/vues.ts'
import { villesDImmersion } from './construire-une-page.mjs'
import { repartir } from './fils.mjs'
import { avecLePaquet, filsDeLaMachine, oublierLesAnciens } from './paquet-du-noyau.mjs'

const DEPOT = fileURLToPath(new URL('../..', import.meta.url))
const CACHE = join(DEPOT, 'node_modules/.cache/releves-du-bati')
const FIL = new URL('./fil-du-releve.mjs', import.meta.url), FILS = filsDeLaMachine({ tasMo: 3000, memoire: 5e9 })

/** Ce que le cache garde d'un morceau : ses vues, puis son relevé, dont la présence dit le morceau complet. */
const PARTS = [...VUES_DU_BATI, 'releve']

/** Le fichier de chaque part (`PARTS`) de chacun des `morceaux`, ceux qui manquent au cache calculés. */
const relever = (morceaux) => avecLePaquet('src/noyau/monde/bati/releve.ts', CACHE, async (paquet, empreinte) => {
  oublierLesAnciens(CACHE, empreinte)
  const ranges = morceaux.map((morceau) => join(CACHE, `${empreinte}-${createHash('sha256')
    .update(JSON.stringify(morceau, (_, v) => (v instanceof Set ? [...v] : v))).digest('hex')}`))
  const aFaire = morceaux.map((_, i) => i).filter((i) => !existsSync(`${ranges[i]}.releve`))
    .sort((i, j) => (morceaux[j][0].emprises?.length ?? 0) - (morceaux[i][0].emprises?.length ?? 0))
  await repartir({
    module: FIL, nombre: FILS.nombre, options: { workerData: pathToFileURL(paquet).href, resourceLimits: FILS.resourceLimits },
    taches: aFaire.map((i) => ({ i, morceau: morceaux[i] })),
    recevoir: ({ i }, parts) => {
      for (const part of PARTS) {
        writeFileSync(`${ranges[i]}.${process.pid}`, parts[part])
        renameSync(`${ranges[i]}.${process.pid}`, `${ranges[i]}.${part}`)
      }
    },
  })
  return ranges.map((range) => tableTotale(PARTS, (part) => `${range}.${part}`))
})

/** Les gens de la ville `document` du projet `source`, leurs fiches, leurs adresses et les hommes en armes de sa carte lus chez lui ; rien sans peuplement. */
function gensDe({ source, document, geometrie }, { scene, bati, catalogue }, { publierLesGens, nombreDHommes, POSTES_DU_LIEU }) {
  const lire = (chemin) => JSON.parse(readFileSync(chemin, 'utf8')), peuplement = join(DEPOT, 'src/scenes/peuplements', `${document}.json`)
  if (!existsSync(peuplement)) return
  const places = readdirSync(source).filter((nom) => nom.endsWith('-projet.json')).flatMap((nom) => lire(join(source, nom)).worldMap?.places ?? [])
  const { sansToit, sansAtelier, ...gens } = publierLesGens({
    scene, bati, cat: catalogue, secteurs: lire(geometrie).secteurs, peuplement: lire(peuplement), fiches: lire(join(source, 'releve/habitants.json')), adresses: lire(join(source, 'adresses.json')),
    effectifs: places.flatMap(({ id: lieu, effectif }) => POSTES_DU_LIEU.flatMap((poste) => { const count = nombreDHommes(effectif, poste); return count ? [{ lieu, poste, count }] : [] })),
  })
  console.log(`${document} : ${gens.gens.length} habitants, ${gens.locaux.length} locaux ; sans toit : ${sansToit.join(', ') || 'personne'} ; sans atelier : ${sansAtelier.join(', ') || 'personne'}`)
  return gens
}

/** Dépose sous `sortie` le relevé du bâti de chacune des `villes` à relevé (`villesDImmersion`). */
async function deposerLesRelevesDuBati(sortie, villes) {
  const { preparerVilleDuCommun, decorsDuBati, preparerEmpreinteDuBati, lireLeReleve, morceauxDuBati, ecrireLeReleveServi, ...desGens } = await chargerAssets([
    "export { preparerVilleDuCommun } from '/src/hote/partieDuCommun.ts';",
    "export { decorsDuBati, preparerEmpreinteDuBati, lireLeReleve, morceauxDuBati, publierLesGens } from '/src/noyau/index.ts';",
    "export { ecrireLeReleveServi } from '/src/noyau/monde/bati/releve.ts';",
    "export { nombreDHommes, POSTES_DU_LIEU } from '/src/engine/effectifs.ts';",
  ])
  for (const ville of villes) {
    const { source, base, geometrie } = ville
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
    const noms = morceaux.map((parts) => tableTotale(VUES_DU_BATI, (vue) => deposer(parts[vue])))
    const empreinte = preparerEmpreinteDuBati(scene, decors).lire(), lignes = morceaux.map((m) => readFileSync(m.releve, 'utf8'))
    writeFileSync(join(releve, 'bati.bin'), gzipSync(ecrireLeReleveServi(empreinte, lignes, noms), { level: 9 }))
    const gens = gensDe(ville, { scene, bati: lireLeReleve({ morceaux: lignes.map((m) => JSON.parse(m)) }), catalogue }, desGens)
    if (gens) writeFileSync(join(releve, 'gens.bin'), gzipSync(JSON.stringify({ empreinte, ...gens }), { level: 9 }))
  }
}

if (import.meta.main) {
  const [sortie, projet] = process.argv.slice(2)
  await deposerLesRelevesDuBati(resolve(sortie), villesDImmersion(projet && resolve(projet)))
}
