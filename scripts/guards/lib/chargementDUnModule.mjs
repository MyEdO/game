// Le TRAVAILLEUR de la garde de chargement (#3058, `scripts/guards/chargement-en-premier.mjs`) :
// `node chargementDUnModule.mjs <racine> <module relatif>…`. Chaque module se charge EN PREMIER par le module runner
// de Vite, celui de `runnerImport` (`scripts/hote-texte.mjs`), avec le greffon `proseSource()` des hôtes
// (`scripts/entree-d-hote.mjs`) : un ModuleRunner neuf par module, donc un graphe de modules neuf ; le serveur, et
// avec lui le cache des transformations, est partagé par le lot. Les piles se ramènent au source par l'intercepteur
// de Vite (`sourcemapInterceptor: 'prepareStackTrace'`), à la demande : celui de Node (`'node'`, le défaut) scrute le
// code de chaque module évalué, à chaque graphe neuf (#5037).
// `--ensemble <racine> <fichier>` : charge les modules de la liste JSON dans UN graphe, chaque cycle d'import par chacun
// de ses membres, et nomme ceux qui échouent (`aChargerSeuls`, #5041).
// Rend sur stdout une ligne `@@chargement <JSON>` par module : son échec, ou `null` — l'erreur et ses premières
// lignes de pile dans le code chargé. Code 0, sauf panne du travailleur, ou erreur hors de tout chargement
// (minuteur échu d'un module chargé).
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { createServer, createServerModuleRunner } from 'vite'
import { proseSource } from '../../source/prose-source-plugin.mjs'

/** Préfixe d'une ligne de verdict sur stdout. */
export const MARQUE_DE_VERDICT = '@@chargement '

/** Préfixe de la ligne qui nomme les modules à charger seuls (`--ensemble`). */
export const MARQUE_DES_SEULS = '@@seuls '

/** Lignes de pile retenues par échec. */
const LIGNES_DE_PILE = 4

/** L'échec d'un chargement : `Nom: message` (première ligne) et les premières frames de pile dans le code chargé —
 *  sous `racine`, hors de `node_modules/` et de `scripts/` —, en chemins relatifs. */
export function echecDe(racine, e) {
  const tete = `${e?.name ?? 'Error'}: ${String(e?.message ?? e).split('\n')[0]}`
  const prefixe = `${racine.replace(/\\/g, '/').replace(/\/$/, '')}/`
  const url = pathToFileURL(prefixe).href
  const pile = String(e?.stack ?? '').split('\n')
    .map((l) => l.replace(/\\/g, '/'))
    .filter((l) => /^\s+at /.test(l) && (l.includes(url) || l.includes(prefixe)))
    .map((l) => l.replaceAll(url, '').replaceAll(prefixe, '').replace(/\?[^:)\s]*/g, '').trim())
    .filter((l) => !/(\(|at (async )?)(node_modules|scripts)\//.test(l))
    .slice(0, LIGNES_DE_PILE)
  return { erreur: tete, pile }
}

/** `faire(serveur)` sous le serveur Vite de `racine`, clos ensuite. */
async function sousServeur(racine, faire) {
  const serveur = await createServer({
    root: racine, configFile: false, logLevel: 'silent', plugins: [proseSource()], appType: 'custom',
    server: { middlewareMode: true, hmr: false, ws: false, fs: { strict: false } },
    optimizeDeps: { noDiscovery: true, include: [] },
  })
  try {
    return await faire(serveur)
  } finally {
    await serveur.close()
  }
}

/** `faire(runner, charger)` sous un graphe de modules neuf de `serveur` ; `charger(chemin absolu)` rend l'échec, ou `null`. */
async function sousRunnerNeuf(racine, serveur, faire) {
  const runner = createServerModuleRunner(serveur.environments.ssr, { hmr: false, sourcemapInterceptor: 'prepareStackTrace' })
  try {
    return await faire(runner, (chemin) => runner.import(chemin).then(() => null, (e) => echecDe(racine, e)))
  } finally {
    await runner.close()
  }
}

/** Charge chaque module de `modules` EN PREMIER, un ModuleRunner neuf par module, et rend son verdict par `rendre(module, échec | null)`. */
export const chargerChacun = (racine, modules, rendre) => sousServeur(racine, async (serveur) => {
  for (const rel of modules) rendre(rel, await sousRunnerNeuf(racine, serveur, (_runner, charger) => charger(join(racine, rel))))
})

/** Les composantes de `noeuds` qui portent un cycle de `voisinsDe`, un nœud voisin de lui-même compris (Tarjan). */
export function composantesCycliques(noeuds, voisinsDe) {
  const rang = new Map()
  const pile = []
  const ouverts = new Set()
  const cycliques = []
  const visiter = (n) => {
    const mien = rang.size
    rang.set(n, mien)
    pile.push(n)
    ouverts.add(n)
    let bas = mien
    for (const v of voisinsDe(n)) {
      if (!rang.has(v)) bas = Math.min(bas, visiter(v))
      else if (ouverts.has(v)) bas = Math.min(bas, rang.get(v))
    }
    if (bas === mien) {
      const composante = pile.splice(pile.indexOf(n))
      for (const c of composante) ouverts.delete(c)
      if (composante.length > 1 || [...voisinsDe(n)].includes(n)) cycliques.push(composante)
    }
    return bas
  }
  for (const n of noeuds) if (!rang.has(n)) visiter(n)
  return cycliques
}

/** Les modules qui échouent quand `modules` se chargent tous dans un même graphe, puis chaque cycle d'import par chacun
 *  de ses membres, le cycle remis à zéro. Hors d'un cycle, les dépendances d'un module sont évaluées avant lui, d'où
 *  qu'on vienne ; dans un cycle, l'ordre ne dépend que du membre par où on y entre. Le graphe est celui de Vite, imports
 *  dynamiques compris. Un échec peut tenir à l'état laissé par les chargements d'avant : il se rejuge seul. */
export const aChargerSeuls = (racine, modules) => sousServeur(racine, (serveur) => sousRunnerNeuf(racine, serveur, async (runner, charger) => {
  const suspects = new Set()
  for (const rel of modules) if (await charger(join(racine, rel))) suspects.add(rel)
  const prefixe = `${racine.replace(/\\/g, '/').replace(/\/$/, '')}/`
  for (const cycle of composantesCycliques(serveur.environments.ssr.moduleGraph.idToModuleMap.values(), (n) => n.importedModules)) {
    for (const { id } of cycle) {
      for (const membre of cycle) {
        const evalue = runner.evaluatedModules.getModuleById(membre.id)
        if (evalue) runner.evaluatedModules.invalidateModule(evalue)
      }
      if (await charger(id)) suspects.add(id.replace(prefixe, ''))
    }
  }
  return [...suspects].sort()
}))

if (import.meta.main) {
  const args = process.argv.slice(2)
  if (args[0] === '--ensemble') {
    const seuls = await aChargerSeuls(args[1], JSON.parse(readFileSync(args[2], 'utf8')))
    process.stdout.write(`${MARQUE_DES_SEULS}${JSON.stringify(seuls)}\n`)
  } else {
    const [racine, ...modules] = args
    await chargerChacun(racine, modules, (module, echec) => process.stdout.write(`${MARQUE_DE_VERDICT}${JSON.stringify({ module, echec })}\n`))
  }
  // Un tour de minuteurs avant la sortie : l'erreur d'un minuteur échu d'un module chargé fait tomber le travailleur.
  await new Promise((fin) => setTimeout(fin, 0))
  process.exit(0)
}
