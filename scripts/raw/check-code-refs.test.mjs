// Test du garde `check-code-refs` (node --test) : une réf plantée hors borne du chapitre résolu OU
// vers un chapitre introuvable est détectée dans le CODE, comme une phrase du livre citée contre une autre ligne ; une
// réf valide reste silencieuse. Le PLAFOND
// des stocks vit ici, jamais dans la garde : les deux sont soldés, ce test exige leur ABSENCE et un VRAI
// src/ sans aucun site, mesuré aussi par la gate `npm run raw:check-code-refs` (`main()` de
// check-code-refs.mjs). Lancé par `npm run test:raw`. Un cas nommé lit un chapitre FORGÉ, absent du disque, sous une
// racine jetable (`avecLivresForges`) ; la propriété des vrais citants se juge dans la porte du Source
// (`violationsDuLecteur`, `porteDuSource.mjs`).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { scanDeadCodeRefs, scanEmptyLineCodeRefs, scanPhrasesMalAncrees, regenerations, sitesDeCode } from './check-code-refs.mjs'
import { BOOKS } from './_lib.mjs'
import { avecLivresForges } from './lib/livreForge.testkit.mjs'
import { violationsDuLecteur } from '../source/porteDuSource.mjs'
import { ecartDeRegeneration, texteEnPlace } from '../guards/lib/stockDeSites.mjs'

/** Le chapitre forgé `901` des deux premiers livres extraits du registre (`BOOKS`) : 5 lignes inventées, l.1, l.3 et
 *  l.5 pleines, l.2 et l.4 BLANCHES. */
const CHAPITRE_FORGE = ['Ligne une.', '', 'Ligne trois.', '', 'Ligne cinq.'].join('\n')
const [[LIVRE, DIR_LIVRE], [AUTRE, DIR_AUTRE]] = BOOKS
/** Le chapitre forgé `902` du premier livre : trois sections titrées, leur texte à l.3, l.7 et l.11. */
const CHAPITRE_A_TITRES = ['# **La forge du nain**', '', 'Le marteau tombe sur l’enclume.', '', '**Le puits sans fond**', '',
  'Le seau remonte *toujours* vide, dit-on au village.', '', '### La cave aux rats', '', 'Trois rats gris y dorment.', 'Un quatrième veille encore.'].join('\n')
const LIVRES = { [DIR_LIVRE]: { '901 - Forge.md': CHAPITRE_FORGE, '902 - Titres.md': CHAPITRE_A_TITRES }, [DIR_AUTRE]: { '901 - Forge.md': CHAPITRE_FORGE } }

/** Joue `fn(dir, lecteur)` sur un citant `name` de contenu `content` sous un `src/` jetable, au lecteur des livres forgés. */
function withTempSrcDir(name, content, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'check-code-refs-'))
  writeFileSync(join(dir, name), content, 'utf8')
  try { avecLivresForges(LIVRES, (lecteur) => fn(dir, lecteur)) } finally { rmSync(dir, { recursive: true, force: true }) }
}

/** Les réfs mortes, sur ligne vide et les phrases mal ancrées des VRAIS citants, jugées une fois dans la porte du Source. */
let reel
const reelDuDepot = () => (reel ??= violationsDuLecteur((lecteur) => [scanDeadCodeRefs(undefined, lecteur), scanEmptyLineCodeRefs(undefined, lecteur), scanPhrasesMalAncrees(undefined, lecteur)]))

test('réf morte de code (ligne hors borne du chapitre résolu) → détectée, au compte de lignes du chapitre lu', () => {
  withTempSrcDir('x.ts', `// règle ${LIVRE} 901 l.6 hors borne\n`, (dir, lecteur) => {
    const dead = scanDeadCodeRefs(dir, lecteur)
    assert.deepEqual(dead.map(({ kind, hi, chapterLines, chapterFile }) => ({ kind, hi, chapterLines, chapterFile })), [
      { kind: 'out-of-bounds', hi: 6, chapterLines: 5, chapterFile: '901 - Forge.md' },
    ])
  })
})

test('réf valide (dernière ligne du chapitre résolu) → silence', () => {
  withTempSrcDir('x.ts', `// règle ${LIVRE} 901 l.5 dans les bornes\n`, (dir, lecteur) => {
    assert.equal(scanDeadCodeRefs(dir, lecteur).length, 0)
  })
})

test('chapitre INTROUVABLE → détecté (kind chapter-not-found) — la garde du code échoue dessus', () => {
  withTempSrcDir('x.ts', `// règle ${LIVRE} 9999 l.5 vers un chapitre inexistant\n`, (dir, lecteur) => {
    const dead = scanDeadCodeRefs(dir, lecteur)
    assert.equal(dead.length, 1)
    assert.equal(dead[0].kind, 'chapter-not-found')
  })
})

test('plage l.X-Y : la borne HAUTE est vérifiée', () => {
  withTempSrcDir('x.ts', `// plage ${LIVRE} 901 l.1-6 qui déborde\n`, (dir, lecteur) => {
    const dead = scanDeadCodeRefs(dir, lecteur)
    assert.equal(dead.length, 1)
    assert.equal(dead[0].hi, 6)
  })
})

test('réf « autre livre » (second livre, 901 l.6) hors borne → détectée via refRe', () => {
  withTempSrcDir('x.ts', `// ${AUTRE} 901 l.6 déborde\n`, (dir, lecteur) => {
    const dead = scanDeadCodeRefs(dir, lecteur)
    assert.deepEqual(dead.map(({ abbr, kind }) => [abbr, kind]), [[AUTRE, 'out-of-bounds']])
  })
})

test('réf « autre livre » en PLAGE (second livre, 901 l.5-9999) : la borne HAUTE de la plage est vérifiée, pas juste la borne basse', () => {
  withTempSrcDir('x.ts', `// ${AUTRE} 901 l.5-9999 plage qui déborde par le HAUT\n`, (dir, lecteur) => {
    const dead = scanDeadCodeRefs(dir, lecteur)
    assert.equal(dead.length, 1)
    assert.equal(dead[0].abbr, AUTRE)
    assert.equal(dead[0].hi, 9999)
  })
})

test('.json scanné comme .ts/.tsx', () => {
  withTempSrcDir('data.json', `{ "note": "${LIVRE} 901 l.6" }\n`, (dir, lecteur) => {
    assert.equal(scanDeadCodeRefs(dir, lecteur).length, 1)
  })
})

test('non-régression : les VRAIS citants n’ont ni réf morte, ni réf sur ligne VIDE, ni phrase citée contre une autre ligne', () => {
  const [mortes, vides, mal] = reelDuDepot()
  assert.deepEqual(mortes.map((d) => `${d.fichier}:${d.row} — ${d.ref}`), [], 'réf(s) de code MORTE(S)')
  assert.deepEqual(vides.map((v) => `${v.fichier}:${v.row} — ${v.ref}`), [], 'réf(s) de code sur ligne VIDE')
  assert.deepEqual(mal.map((p) => `${p.fichier}:${p.row} — ${p.ref} : « ${p.phrase} » se lit l.${p.trouvees.join(', l.')}`), [], 'phrase(s) citée(s) contre une autre ligne')
})

test('réf dans les bornes mais sur une ligne VIDE → détectée', () => {
  withTempSrcDir('x.ts', `// règle ${LIVRE} 901 l.2 tombe sur du blanc\n`, (dir, lecteur) => {
    const vides = scanEmptyLineCodeRefs(dir, lecteur)
    assert.equal(vides.length, 1)
    assert.equal(vides[0].lo, 2)
    assert.equal(vides[0].hi, 2)
    assert.equal(scanDeadCodeRefs(dir, lecteur).length, 0, 'la ligne est dans les bornes : le contrôle de bornes doit rester muet')
  })
})

test('réf sur une ligne NON vide → silence du contrôle « ligne non vide »', () => {
  withTempSrcDir('x.ts', `// règle ${LIVRE} 901 l.1 porte du texte\n`, (dir, lecteur) => {
    assert.equal(scanEmptyLineCodeRefs(dir, lecteur).length, 0)
  })
})

test('réf HORS BORNE : affaire du contrôle de bornes, jamais comptée deux fois par « ligne vide »', () => {
  withTempSrcDir('x.ts', `// règle ${LIVRE} 901 l.6 hors borne\n`, (dir, lecteur) => {
    assert.equal(scanDeadCodeRefs(dir, lecteur).length, 1)
    assert.equal(scanEmptyLineCodeRefs(dir, lecteur).length, 0)
  })
})

test('plage l.X-Y : vide seulement si TOUTE la plage est blanche', () => {
  withTempSrcDir('a.ts', `// plage ${LIVRE} 901 l.1-2 dont une ligne porte du texte\n`, (dir, lecteur) => {
    assert.equal(scanEmptyLineCodeRefs(dir, lecteur).length, 0)
  })
})

test('liste l.X+Y ou l.X/Y : chaque ANCRE se juge seule, la boîte englobante ne couvre pas l’ancre blanche', () => {
  for (const sep of ['+', '/']) {
    withTempSrcDir('a.ts', `// liste ${LIVRE} 901 l.1${sep}2 dont l'ancre 2 est blanche\n`, (dir, lecteur) => {
      assert.deepEqual(scanEmptyLineCodeRefs(dir, lecteur).map((v) => [v.ref, v.lo, v.hi]), [[`${LIVRE} 901 l.2`, 2, 2]])
    })
  }
})

/** Les phrases mal ancrées de la ligne de code `ligne`, en `[réf, lignes trouvées]`. */
const malAncrees = (ligne) => {
  let vues
  withTempSrcDir('x.ts', `${ligne}\n`, (dir, lecteur) => { vues = scanPhrasesMalAncrees(dir, lecteur).map((p) => [p.ref, p.trouvees]) })
  return vues
}

test('phrase citée contre une ligne qui ne la porte pas → refusée, avec la ligne où elle se lit, sous chaque graphie', () => {
  for (const ligne of [
    `// « remonte toujours vide » (${LIVRE} 902 l.3)`,
    `// « remonte toujours vide », ${LIVRE} 902 l.3`,
    `// « remonte toujours vide » — ${LIVRE} 902 l.3`,
    `// « remonte toujours vide » (cf. ${LIVRE} 902 l.3)`,
    `// « remonte toujours vide », voir ${LIVRE} 902 l.3`,
    `// ${LIVRE} 902 l.3 : « remonte toujours vide »`,
    `// ${LIVRE} 902 l.3 « remonte toujours vide »`,
    `// ${LIVRE} 902 l.3 — « remonte toujours vide »`,
    `// (${LIVRE} 902 l.3) : « remonte toujours vide »`,
    `/**\n * « remonte toujours\n * vide » (${LIVRE} 902 l.3)\n */`,
    `// « remonte toujours vide »\n  // (${LIVRE} 902 l.3)`,
  ]) assert.deepEqual(malAncrees(ligne), [[`${LIVRE} 902 l.3`, [7]]], ligne)
})

test('phrase mal ancrée en deuxième ligne d’un bloc : la mesure porte la ligne où la citation s’ouvre', () => {
  withTempSrcDir('x.ts', `const a = 1\n// Le puits.\n// « remonte toujours\n// vide » (${LIVRE} 902 l.3)\n`, (dir, lecteur) => {
    assert.deepEqual(scanPhrasesMalAncrees(dir, lecteur).map((p) => p.row), [3])
  })
})

test('phrase citée contre un groupe de réfs : une seule la porte suffit, aucune ne la porte se refuse', () => {
  assert.deepEqual(malAncrees(`// « remonte toujours vide » (${LIVRE} 901 l.1 ; ${LIVRE} 902 l.7)`), [])
  assert.deepEqual(malAncrees(`// « remonte toujours vide » (${LIVRE} 901 l.1 ; ${LIVRE} 902 l.3)`), [[`${LIVRE} 902 l.3`, [7]]])
  assert.deepEqual(malAncrees(`// (${LIVRE} 902 l.7, l.3) : « remonte toujours vide »`), [])
})

test('phrase citée à sa ligne, dans sa plage, à une continuation de la réf ou d’une ligne à l’autre → silence', () => {
  for (const ligne of [
    `// « remonte toujours vide » (${LIVRE} 902 l.7)`,
    `// « remonte toujours vide » (${LIVRE} 902 l.3-8)`,
    `// « remonte toujours vide » (${LIVRE} 902 l.3, l.7)`,
    `// « remonte toujours vide » (${LIVRE} 902 l.3/7)`,
    `// « y dorment. Un quatrième veille » (${LIVRE} 902 l.12)`,
    `// « Le seau remonte […] dit-on au village » (${LIVRE} 902 l.7)`,
    `// ${LIVRE} 902 l.7 : « remonte toujours vide », ${LIVRE} 902 l.3`,
  ]) assert.deepEqual(malAncrees(ligne), [], ligne)
})

test('phrase citée depuis un titre : ceux qui coiffent la ligne citée, du plus proche au plus haut, jamais celui d’une section voisine', () => {
  const titre = { forge: 'La forge du nain', puits: 'Le puits sans fond', cave: 'La cave aux rats' }
  const lue = (nom, l) => malAncrees(`// « ${titre[nom]} » (${LIVRE} 902 l.${l})`).length === 0
  // `**Le puits sans fond**`, titre en gras de l.5, coiffe l.7 et pas la section « ### » qui le suit.
  assert.deepEqual([lue('puits', 7), lue('forge', 7), lue('cave', 7)], [true, true, false])
  assert.deepEqual([lue('cave', 11), lue('forge', 11), lue('puits', 11)], [true, true, false])
  assert.deepEqual([lue('forge', 9), lue('puits', 9)], [true, false])
})
test('angles morts déclarés : phrase absente du chapitre, mot isolé, phrase et réf que d’autres mots séparent', () => {
  for (const ligne of [
    `// « le seau remonte plein » (${LIVRE} 902 l.3)`,
    `// « enclume » (${LIVRE} 902 l.7)`,
    `// « remonte toujours vide » se dit au puits, le marteau à la forge (${LIVRE} 902 l.3)`,
  ]) assert.deepEqual(malAncrees(ligne), [], ligne)
})

test('sitesDeCode : le site d’une réf du code est son fichier et sa réf, rien d’autre de la mesure', () => {
  const mesure = { fichier: 'src/a.ts', row: 3, ref: 'LDB 6 l.2', abbr: 'LDB', nn: '06', hi: 2, chapterFile: 'x.md' }
  assert.deepEqual(sitesDeCode([mesure]), [{ fichier: 'src/a.ts', ref: 'LDB 6 l.2' }])
})

test('régime ZÉRO-TOLÉRANCE (#583, #1898) : les deux stocks restent ABSENTS', () => {
  const [mortes, vides] = reelDuDepot()
  for (const r of regenerations(mortes, vides)) assert.equal(ecartDeRegeneration(r, texteEnPlace(r.chemin)), null)
})
