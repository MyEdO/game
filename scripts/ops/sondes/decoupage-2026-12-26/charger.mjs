// Charge chaque module donné SEUL, dans un processus neuf, avec les vrais modules natifs de Node : une constante lue
// avant son initialisation y casse, ce que ni tsc ni un import groupé ne montrent. Sortie 1 au premier échec.
// node charger.mjs <module.ts>…
import { createRequire, registerHooks } from 'node:module'
import { execFile } from 'node:child_process'
import { existsSync, readFileSync, statSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

const racine = process.cwd()
const cibles = process.argv.slice(2)

if (process.env.CHARGER_UN_SEUL) {
  const { transformSync } = createRequire(`${racine}/package.json`)('esbuild')
  const trouver = (p) => [p, `${p}.ts`, `${p}.tsx`, `${p}.mjs`, `${p}/index.ts`].find((x) => existsSync(x) && statSync(x).isFile())
  registerHooks({
    resolve(de, contexte, suite) {
      const parent = contexte.parentURL?.startsWith('file:') ? fileURLToPath(contexte.parentURL) : null
      if (parent && !parent.includes('/node_modules/') && /^(\.|@\/)/.test(de)) {
        const nu = de.split('?')[0]
        const trouve = trouver(nu.startsWith('@/') ? `${racine}/src/${nu.slice(2)}` : resolve(dirname(parent), nu))
        if (trouve) return { url: pathToFileURL(trouve).href, shortCircuit: true }
      }
      return suite(de, contexte)
    },
    load(url, contexte, suite) {
      if (!url.startsWith('file:') || url.includes('/node_modules/')) return suite(url, contexte)
      const chemin = fileURLToPath(url)
      if (chemin.endsWith('.json')) return { format: 'module', source: `export default ${readFileSync(chemin, 'utf8')}`, shortCircuit: true }
      if (!/\.tsx?$/.test(chemin)) return suite(url, contexte)
      const { code } = transformSync(readFileSync(chemin, 'utf8'), {
        loader: chemin.endsWith('x') ? 'tsx' : 'ts', format: 'esm', target: 'es2022', sourcefile: chemin,
        define: { 'import.meta.env': '{"DEV":true}' },
      })
      return { format: 'module', source: code, shortCircuit: true }
    },
  })
  await import(pathToFileURL(resolve(racine, cibles[0])).href)
} else {
  const charger = (cible) => new Promise((fini) => {
    execFile(process.execPath, [fileURLToPath(import.meta.url), cible], { env: { ...process.env, CHARGER_UN_SEUL: '1' } }, (erreur, _, dit) => {
      console.log(erreur ? `KO ${cible} : ${dit.split('\n').find((l) => /Error/.test(l)) ?? dit.slice(0, 200)}` : `OK ${cible}`)
      fini(!erreur)
    })
  })
  const file = [...cibles]
  const verdicts = []
  await Promise.all(Array.from({ length: 4 }, async () => { while (file.length) verdicts.push(await charger(file.shift())) }))
  const ko = verdicts.filter((v) => !v).length
  console.log(`${verdicts.length} modules chargés seuls, ${ko} en échec`)
  process.exit(ko || !verdicts.length ? 1 : 0)
}
