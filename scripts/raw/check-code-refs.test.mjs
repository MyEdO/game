// Test du garde `check-code-refs` (node --test) : une réf plantée hors borne du chapitre résolu OU
// vers un chapitre introuvable est détectée dans le CODE, une réf valide reste silencieuse. Le PLAFOND
// des stocks vit ici, jamais dans la garde : les deux sont soldés, ce test exige leur ABSENCE et un VRAI
// src/ sans aucun site, mesuré aussi par la gate `npm run raw:check-code-refs` (`main()` de
// check-code-refs.mjs). Lancé par `npm run test:raw`.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { scanDeadCodeRefs, scanEmptyLineCodeRefs, regenerations, sitesDeCode } from './check-code-refs.mjs'
import { ecartDeRegeneration, texteEnPlace } from '../guards/lib/stockDeSites.mjs'

// LDB 06 (Source/…/06 - Classes.md) fait 6 lignes (split('\n').length) — chapitre réel, court, stable :
// sert d'ancrage pour planter une réf hors borne sans toucher au vrai src/.
function withTempSrcDir(name, content, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'check-code-refs-'))
  writeFileSync(join(dir, name), content, 'utf8')
  try { fn(dir) } finally { rmSync(dir, { recursive: true, force: true }) }
}

test('réf morte de code (ligne hors borne du chapitre résolu) → détectée', () => {
  withTempSrcDir('x.ts', '// règle LDB 6 l.999 hors borne\n', (dir) => {
    const dead = scanDeadCodeRefs(dir)
    assert.equal(dead.length, 1)
    assert.equal(dead[0].kind, 'out-of-bounds')
    assert.equal(dead[0].hi, 999)
    assert.ok(dead[0].chapterLines < 999)
  })
})

test('réf valide (ligne dans les bornes du chapitre résolu) → silence', () => {
  withTempSrcDir('x.ts', '// règle LDB 6 l.2 dans les bornes\n', (dir) => {
    assert.equal(scanDeadCodeRefs(dir).length, 0)
  })
})

test('chapitre INTROUVABLE → détecté (kind chapter-not-found) — la garde du code échoue dessus', () => {
  withTempSrcDir('x.ts', '// règle LDB 9999 l.5 vers un chapitre inexistant\n', (dir) => {
    const dead = scanDeadCodeRefs(dir)
    assert.equal(dead.length, 1)
    assert.equal(dead[0].kind, 'chapter-not-found')
  })
})

test('plage l.X-Y : la borne HAUTE est vérifiée', () => {
  withTempSrcDir('x.ts', '// plage LDB 6 l.1-999 qui déborde\n', (dir) => {
    const dead = scanDeadCodeRefs(dir)
    assert.equal(dead.length, 1)
    assert.equal(dead[0].hi, 999)
  })
})

test('réf « autre livre » (MSRC 16 l.99999) hors borne → détectée via refRe', () => {
  withTempSrcDir('x.ts', '// MSRC 16 l.99999 déborde franchement\n', (dir) => {
    const dead = scanDeadCodeRefs(dir)
    assert.equal(dead.length, 1)
    assert.equal(dead[0].abbr, 'MSRC')
  })
})

test('réf « autre livre » en PLAGE (MSRC 13 l.5-9999) : la borne HAUTE de la plage est vérifiée, pas juste la borne basse', () => {
  withTempSrcDir('x.ts', '// MSRC 13 l.5-9999 plage qui déborde par le HAUT\n', (dir) => {
    const dead = scanDeadCodeRefs(dir)
    assert.equal(dead.length, 1)
    assert.equal(dead[0].abbr, 'MSRC')
    assert.equal(dead[0].hi, 9999)
  })
})

test('.json scanné comme .ts/.tsx', () => {
  withTempSrcDir('data.json', '{ "note": "LDB 6 l.999" }\n', (dir) => {
    assert.equal(scanDeadCodeRefs(dir).length, 1)
  })
})

test('non-régression : les VRAIS citants n’ont aucune réf morte ni aucune réf sur ligne VIDE', () => {
  const mortes = scanDeadCodeRefs()
  assert.deepEqual(mortes.map((d) => `${d.fichier}:${d.row} — ${d.ref}`), [], 'réf(s) de code MORTE(S)')
  const vides = scanEmptyLineCodeRefs()
  assert.deepEqual(vides.map((v) => `${v.fichier}:${v.row} — ${v.ref}`), [], 'réf(s) de code sur ligne VIDE')
})

// LDB 06 l.1 porte `*Pages PDF 48*`, LDB 06 l.2 est BLANCHE — ancrage réel du contrôle « ligne non vide ».
test('réf dans les bornes mais sur une ligne VIDE → détectée', () => {
  withTempSrcDir('x.ts', '// règle LDB 6 l.2 tombe sur du blanc\n', (dir) => {
    const vides = scanEmptyLineCodeRefs(dir)
    assert.equal(vides.length, 1)
    assert.equal(vides[0].lo, 2)
    assert.equal(vides[0].hi, 2)
    assert.equal(scanDeadCodeRefs(dir).length, 0, 'la ligne est dans les bornes : le contrôle de bornes doit rester muet')
  })
})

test('réf sur une ligne NON vide → silence du contrôle « ligne non vide »', () => {
  withTempSrcDir('x.ts', '// règle LDB 6 l.1 porte du texte\n', (dir) => {
    assert.equal(scanEmptyLineCodeRefs(dir).length, 0)
  })
})

test('réf HORS BORNE : affaire du contrôle de bornes, jamais comptée deux fois par « ligne vide »', () => {
  withTempSrcDir('x.ts', '// règle LDB 6 l.999 hors borne\n', (dir) => {
    assert.equal(scanDeadCodeRefs(dir).length, 1)
    assert.equal(scanEmptyLineCodeRefs(dir).length, 0)
  })
})

test('plage l.X-Y : vide seulement si TOUTE la plage est blanche', () => {
  withTempSrcDir('a.ts', '// plage LDB 6 l.1-2 dont une ligne porte du texte\n', (dir) => {
    assert.equal(scanEmptyLineCodeRefs(dir).length, 0)
  })
})

test('liste l.X+Y ou l.X/Y : chaque ANCRE se juge seule, la boîte englobante ne couvre pas l’ancre blanche', () => {
  for (const sep of ['+', '/']) {
    withTempSrcDir('a.ts', `// liste LDB 6 l.1${sep}2 dont l'ancre 2 est blanche\n`, (dir) => {
      assert.deepEqual(scanEmptyLineCodeRefs(dir).map((v) => [v.ref, v.lo, v.hi]), [['LDB 6 l.2', 2, 2]])
    })
  }
})

test('sitesDeCode : le site d’une réf du code est son fichier et sa réf, rien d’autre de la mesure', () => {
  const mesure = { fichier: 'src/a.ts', row: 3, ref: 'LDB 6 l.2', abbr: 'LDB', nn: '06', hi: 2, chapterFile: 'x.md' }
  assert.deepEqual(sitesDeCode([mesure]), [{ fichier: 'src/a.ts', ref: 'LDB 6 l.2' }])
})

test('régime ZÉRO-TOLÉRANCE (#583, #1898) : les deux stocks restent ABSENTS', () => {
  for (const r of regenerations()) assert.equal(ecartDeRegeneration(r, texteEnPlace(r.chemin)), null)
})
