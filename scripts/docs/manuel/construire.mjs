// Le manuel de Lustrie : une page tirée de sa campagne, à la charte du guide des règles.
//   npm run manuel:construire [-- <dossier>] → dist/manuel-de-lustrie/index.html
import { mkdirSync, writeFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { runnerImport } from 'vite'
import { entreeDHote } from '../../entree-d-hote.mjs'
import { pageDuManuel } from '../guide/manuel.mjs'

const DOSSIER = process.argv[2] ?? 'dist/manuel-de-lustrie'
const CIBLE = `${DOSSIER}/index.html`

const entree = entreeDHote('manuel-de-lustrie', [
  "export { chapitresDuJeu } from '/scripts/docs/manuel/chapitres.ts';",
  "export { contenu } from '/projets/lustrie/skeggi.ts';",
])
const { module: m } = await runnerImport(entree.id, {
  root: fileURLToPath(new URL('../../..', import.meta.url)), configFile: false, logLevel: 'silent', plugins: entree.greffons, server: { fs: { strict: false } },
})
const chapitres = m.chapitresDuJeu(m.contenu)
mkdirSync(DOSSIER, { recursive: true })
writeFileSync(CIBLE, pageDuManuel('Manuel de Lustrie', chapitres))
console.log(`${CIBLE} : ${chapitres.length} chapitres`)
process.exit(0) // le chargeur de Vite garde le processus ouvert
