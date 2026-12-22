// Banc de `reextract-all.sh --tranches` (#7482) sur un livre hors registre forgé : `marker_single` et `pdfinfo` sont
// des fonctions du shell qui joue le script, leur trace dans un dossier jetable. Aucun PDF n'est lu, rien n'est écrit au dépôt.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { nomPdf } from '../guards/lib/pdfHorsCouture.mjs'
import { listerDossier } from '../guards/lib/lister.mjs'

const SCRIPT = fileURLToPath(new URL('./reextract-all.sh', import.meta.url))
const BASH = process.platform === 'win32' ? 'sh' : 'bash'

// La doublure de Marker note sa plage et écrit son `.md`, sauf pour la plage que nomme le fichier `panne`.
// `$0` reste le chemin du script : il en déduit la racine du dépôt.
const DOUBLURES = `
marker_single() {
  local plage sortie
  while [ "$#" -gt 0 ]; do case "$1" in --page_range) plage="$2" ;; --output_dir) sortie="$2" ;; esac; shift; done
  echo "$plage" >> "$TRACE_DU_BANC/joues"
  if [ -f "$TRACE_DU_BANC/panne" ] && [ "$(cat "$TRACE_DU_BANC/panne")" = "$plage" ]; then return 1; fi
  mkdir -p "$sortie/livre"; echo "texte" > "$sortie/livre/livre.md"
}
pdfinfo() { echo "Pages:           90"; }
. "$0"
`

function avecLivre(fn) {
  const racine = mkdtempSync(join(tmpdir(), 'reextract-'))
  try {
    const trace = join(racine, 'trace')
    mkdirSync(trace)
    writeFileSync(join(racine, nomPdf('livre')), 'PDF factice')
    writeFileSync(join(racine, 'livre.json'), JSON.stringify({ id: 'hors-registre', titre: 'Forgé', pdf: nomPdf('livre'), marker: 'marker', decoupe: 'liste.json', dir: 'livre' }))
    const lancer = (...args) => spawnSync(BASH, ['-c', DOUBLURES, SCRIPT, ...args], { cwd: racine, encoding: 'utf8', timeout: 60_000, env: { ...process.env, TRACE_DU_BANC: trace } })
    const joues = () => (existsSync(join(trace, 'joues')) ? readFileSync(join(trace, 'joues'), 'utf8').trim().split('\n') : [])
    return fn({ racine, trace, lancer, joues })
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
}

test('`--tranches` : morceaux de 40 pages ; un morceau manquant sort en erreur, la relance ne refait que lui', () => avecLivre(({ racine, trace, lancer, joues }) => {
  writeFileSync(join(trace, 'panne'), '40-79')
  const premier = lancer('--tranches', 'livre.json')
  assert.equal(premier.status, 1, premier.stdout + premier.stderr)
  assert.match(premier.stdout, /MORCEAU MANQUANT : 40-79/)
  assert.deepEqual(joues(), ['0-39', '40-79', '80-89'])
  rmSync(join(trace, 'panne'))
  const second = lancer('--tranches', 'livre.json')
  assert.equal(second.status, 0, second.stdout + second.stderr)
  assert.deepEqual(joues().slice(3), ['40-79'])
  assert.deepEqual(listerDossier(join(racine, 'marker', 'slices')), ['0-39', '40-79', '80-89'])
}))

test('un livre hors registre sans `--tranches` se refuse avant tout effacement', () => avecLivre(({ racine, lancer, joues }) => {
  mkdirSync(join(racine, 'marker'))
  const vu = lancer('livre.json')
  assert.equal(vu.status, 1)
  assert.match(vu.stdout, /LIVRE HORS REGISTRE sans --tranches/)
  assert.ok(existsSync(join(racine, 'marker')))
  assert.deepEqual(joues(), [])
}))
