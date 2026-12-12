// Recette des cinq pages web sur leurs vraies constructions. MyEdO/game#5236
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('../../', import.meta.url))
function lancer(script) {
  console.log('▶', script)
  execFileSync(process.execPath, [script], { cwd, stdio: 'inherit' })
}

for (const projet of ['atelier-pnj', 'chroniques', 'ubersreik', 'malepierre', 'roguelite']) {
  lancer(`projets/${projet}/construire.mjs`)
}
for (const recette of ['editeur-campagne', 'impression-atelier', 'pages-de-campagne', 'malepierre']) {
  lancer(`scripts/recette/${recette}.mjs`)
}
lancer('projets/roguelite/recette/lot.mjs')
