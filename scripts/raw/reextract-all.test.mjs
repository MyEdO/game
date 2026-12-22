// Banc de `reextract-all.sh --tranches` (#7482) sur un livre hors registre forgé : `marker_single` et `pdfinfo` sont
// des doublures posées en tête du PATH, dans un dossier jetable. Aucun PDF n'est lu, rien n'est écrit au dépôt.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { nomPdf } from '../guards/lib/pdfHorsCouture.mjs'
import { listerDossier } from '../guards/lib/lister.mjs'

const SCRIPT = fileURLToPath(new URL('./reextract-all.sh', import.meta.url))
const BASH = process.platform === 'win32' ? 'sh' : 'bash'

// La doublure de Marker note sa plage et écrit son `.md`, sauf pour la plage que nomme le fichier `panne`.
const MARKER = `#!/usr/bin/env bash
ici="$(dirname "$0")"
while [ "$#" -gt 0 ]; do case "$1" in --page_range) plage="$2" ;; --output_dir) sortie="$2" ;; esac; shift; done
echo "$plage" >> "$ici/joues"
if [ -f "$ici/panne" ] && [ "$(cat "$ici/panne")" = "$plage" ]; then exit 1; fi
mkdir -p "$sortie/livre"; echo "texte" > "$sortie/livre/livre.md"
`

function avecLivre(fn) {
  const racine = mkdtempSync(join(tmpdir(), 'reextract-'))
  try {
    const bin = join(racine, 'bin')
    mkdirSync(bin)
    writeFileSync(join(bin, 'marker_single'), MARKER, { mode: 0o755 })
    writeFileSync(join(bin, 'pdfinfo'), '#!/usr/bin/env bash\necho "Pages:           90"\n', { mode: 0o755 })
    writeFileSync(join(racine, nomPdf('livre')), 'PDF factice')
    writeFileSync(join(racine, 'livre.json'), JSON.stringify({ id: 'hors-registre', titre: 'Forgé', pdf: nomPdf('livre'), marker: 'marker', decoupe: 'liste.json', dir: 'livre' }))
    const lancer = (...args) => spawnSync(BASH, [SCRIPT, ...args], { cwd: racine, encoding: 'utf8', timeout: 60_000, env: { ...process.env, PATH: `${bin}${delimiter}${process.env.PATH}` } })
    const joues = () => (existsSync(join(bin, 'joues')) ? readFileSync(join(bin, 'joues'), 'utf8').trim().split('\n') : [])
    return fn({ racine, bin, lancer, joues })
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
}

test('`--tranches` : morceaux de 40 pages ; un morceau manquant sort en erreur, la relance ne refait que lui', () => avecLivre(({ racine, bin, lancer, joues }) => {
  writeFileSync(join(bin, 'panne'), '40-79')
  const premier = lancer('--tranches', 'livre.json')
  assert.equal(premier.status, 1, premier.stdout + premier.stderr)
  assert.match(premier.stdout, /MORCEAU MANQUANT : 40-79/)
  assert.deepEqual(joues(), ['0-39', '40-79', '80-89'])
  rmSync(join(bin, 'panne'))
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
