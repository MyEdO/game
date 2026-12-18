// LA PASSE DES MAQUETTES (#4585) : chaque état de chaque écran (`rendre.mjs --ecrans`) rendu par `rendre.mjs` au
// format 16:9, sous un `RELEVE_CONTENUS` neuf, puis l'agrégat de `contenus.mjs` sur ce dossier, et chaque planche du kit
// (`kit/planche-*.html`) rendue en page. Sort en code 1 si un écran ou une planche sort en erreur (code de `rendre.mjs` :
// erreur de page, relevé bloquant non vide, défilement de la page), si un état validé (`MAQUETTES_VALIDEES`) n'a plus son
// empreinte, ou si l'agrégat sort en 1 ; rend le bilan (écrans,
// états, planches, rouges) et laisse sous `<dossier>` les captures (`png/`, les planches sous `png/kit/`), le journal de
// chaque écran et de chaque planche (`log/`), le relevé (`contenus/`) et l'agrégat (`contenus.txt`) :
//   node passe.mjs [<dossier>]     `<dossier>` absent ou vide ; par défaut `dist/maquettes-passe`, vidé avant la passe
// Chaque `rendre.mjs` tourne sous les options de node de la passe (`process.execArgv`).
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { MAQUETTES_VALIDEES, ecartsAuxValidees, empreinte } from '../../hotes/godot/planches.mjs'

const ICI = fileURLToPath(new URL('.', import.meta.url))
/** Les planches du kit des maquettes (`kit/planche-*.html`). */
const KIT = fileURLToPath(new URL('../../hotes/godot/cibles/propositions/sources/kit/', import.meta.url))
const DEFAUT = fileURLToPath(new URL('../../dist/maquettes-passe', import.meta.url))

const dossier = resolve(process.argv[2] ?? DEFAUT)
if (dossier === DEFAUT) rmSync(dossier, { recursive: true, force: true })
else if (existsSync(dossier) && readdirSync(dossier).length) throw new Error(`${dossier} : le dossier d'une passe est neuf`)
const contenus = join(dossier, 'contenus')
for (const d of ['png', 'png/kit', 'log', 'contenus']) mkdirSync(join(dossier, d), { recursive: true })

/** Les écrans : ceux que `rendre.mjs --ecrans` liste, chaque module d'écran qui porte des états (`ecransDesMaquettes`). */
const liste = spawnSync(process.execPath, [...process.execArgv, join(ICI, 'rendre.mjs'), '--ecrans'], { encoding: 'utf8' })
if (liste.status !== 0) throw new Error(`rendre.mjs --ecrans : code ${liste.status}\n${liste.stderr}`)
const ecrans = liste.stdout.split('\n').filter(Boolean)

let etats = 0
const rouges = []
for (const ecran of ecrans) {
  const r = spawnSync(process.execPath, [...process.execArgv, join(ICI, 'rendre.mjs'), ecran, join(dossier, 'png', `${ecran}.png`), '--format', '16:9'],
    { env: { ...process.env, RELEVE_CONTENUS: contenus }, encoding: 'utf8', timeout: 200_000 })
  writeFileSync(join(dossier, 'log', `${ecran}.log`), `${r.stdout ?? ''}${r.stderr ?? ''}`)
  etats += (r.stdout ?? '').split('\n').filter((l) => l.startsWith('{')).length
  if (r.status !== 0) rouges.push(`${ecran} (code ${r.status ?? r.signal})`)
}
/** Les planches du kit, rendues en page : une planche rouge rend la passe rouge. */
const planches = readdirSync(KIT).filter((f) => /^planche-.*\.html$/.test(f)).sort()
for (const f of planches) {
  const nom = f.slice(0, -'.html'.length)
  const r = spawnSync(process.execPath, [...process.execArgv, join(ICI, 'rendre.mjs'), join(KIT, f), join(dossier, 'png', 'kit', `${nom}.png`)], { encoding: 'utf8', timeout: 200_000 })
  writeFileSync(join(dossier, 'log', `kit-${nom}.log`), `${r.stdout ?? ''}${r.stderr ?? ''}`)
  if (r.status !== 0) rouges.push(`kit/${nom} (code ${r.status ?? r.signal})`)
}
const validees = JSON.parse(readFileSync(MAQUETTES_VALIDEES, 'utf8'))
const rendu = (nom) => {
  const png = join(dossier, 'png', `${nom}.png`)
  return existsSync(png) ? empreinte(readFileSync(png)) : undefined
}
const ecartes = ecartsAuxValidees(validees, rendu)
if (ecartes.length) rouges.push(`écart aux maquettes validées (${ecartes.length}) : ${ecartes.join(', ')}`)
const agregat = spawnSync(process.execPath, [join(ICI, 'contenus.mjs'), contenus], { encoding: 'utf8' })
writeFileSync(join(dossier, 'contenus.txt'), `${agregat.stdout}${agregat.stderr}`)
console.log(`passe : ${ecrans.length} écrans, ${etats} états, ${planches.length} planches, ${rouges.length} rouges${rouges.length ? ` : ${rouges.join(', ')}` : ''}`)
console.log(`agrégat des contenus : code ${agregat.status}, ${join(dossier, 'contenus.txt')}`)
process.exitCode = rouges.length || agregat.status !== 0 ? 1 : 0
