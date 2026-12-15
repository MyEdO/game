// Recette des six pages web et, avec --godot, du jeu de rôle natif. MyEdO/game#5236
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const cwd = fileURLToPath(new URL('../../', import.meta.url))
function lancer(script, ...args) {
  console.log('▶', script)
  execFileSync(process.execPath, [script, ...args], { cwd, stdio: 'inherit' })
}

lancer('scripts/recette/cibles.mjs')
for (const projet of ['atelier-pnj', 'chroniques', 'ubersreik', 'malepierre', 'roguelite', 'lustrie']) {
  lancer(`projets/${projet}/construire.mjs`)
}
for (const recette of ['demarrage', 'editeur-campagne', 'impression-atelier', 'pages-de-campagne', 'malepierre', 'gestion-domaines']) {
  lancer(`scripts/recette/${recette}.mjs`)
}
lancer('projets/roguelite/recette/lot.mjs')
lancer('projets/lustrie/recette/lot.mjs')

if (process.argv.includes('--godot')) {
  lancer('hotes/godot/construire.mjs', '--sonde')
  lancer('projets/jeu-de-role/recettes/lot.mjs')
}
