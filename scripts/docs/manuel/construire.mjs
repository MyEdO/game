// Le manuel de Lustrie : une page tirée de sa campagne, à la charte du guide des règles.
//   npm run manuel:construire [-- <dossier>] → dist/manuel-de-lustrie/index.html
import { mkdirSync, writeFileSync } from 'node:fs'
import { chargerLHote } from '../../charger-l-hote.mjs'
import { entreeDHote } from '../../entree-d-hote.mjs'
import { pageDuManuel } from '../guide/manuel.mjs'

const DOSSIER = process.argv[2] ?? 'dist/manuel-de-lustrie'
const CIBLE = `${DOSSIER}/index.html`

const m = await chargerLHote(entreeDHote('manuel-de-lustrie', [
  "export { chapitresDuJeu } from '/scripts/docs/manuel/chapitres.ts';",
  "export { contenu } from '/projets/lustrie/skeggi.ts';",
]))
const chapitres = m.chapitresDuJeu(m.contenu)
mkdirSync(DOSSIER, { recursive: true })
writeFileSync(CIBLE, pageDuManuel('Manuel de Lustrie', chapitres))
console.log(`${CIBLE} : ${chapitres.length} chapitres`)
