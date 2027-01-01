// Le lecteur de chapitres résout le `dir` d'un livre à sa racine, d'où que le processus soit lancé (#3120), et une
// racine de corpus de fixture est un PARAMÈTRE, jamais une passe (#5573, D8). Chaque cas se joue dans un enfant
// ARMÉ (`ARMEMENT_DU_SOURCE`) lancé depuis un cwd hors du dépôt, sur un corpus forgé sous `tmpdir`. Lancé par `npm run test:raw`.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { ARMEMENT_DU_SOURCE } from '../guards/lib/serrureDesProjets.mjs'
import { REGISTRE_LIVRES, estLivreExtrait } from '../raw/_lib.mjs'

const url = (rel) => JSON.stringify(new URL(rel, import.meta.url).href)
const PSYCHOLOGIE = fileURLToPath(new URL('../../src/data/psychology.json', import.meta.url))
const DEPOT = fileURLToPath(new URL('../../', import.meta.url))
const LIVRE = REGISTRE_LIVRES.find(estLivreExtrait)
const TEXTE = '# **Titre forgé**\n\nUn paragraphe forgé pour le banc.\n'

/** Un corpus de fixture sous `tmpdir` : le dossier du livre `LIVRE` y porte un seul chapitre, `01`. */
function corpus() {
  const racine = mkdtempSync(join(tmpdir(), 'lecteur-fs-'))
  mkdirSync(join(racine, LIVRE.dir), { recursive: true })
  writeFileSync(join(racine, LIVRE.dir, '01 - Fixture.md'), TEXTE)
  return racine
}

/** Joue `corps` (module ESM) dans un enfant armé, cwd hors du dépôt ; rend sa sortie JSON. */
function armé(racine, corps) {
  const r = spawnSync(process.execPath, ['--input-type=module', '-e', `
    const lecteur = await import(${url('./lecteur-fs.mjs')})
    const RACINE = ${JSON.stringify(racine)}
    const BOOK = ${JSON.stringify(LIVRE.id)}
    const refus = (appel) => { try { appel(); return null } catch (e) { return String(e.message) } }
    ${corps}`], { cwd: tmpdir(), encoding: 'utf8', env: { ...process.env, [ARMEMENT_DU_SOURCE]: '1' } })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)
}

test('#3120 — un chapitre se liste, se lit et se résout à sa racine depuis un cwd hors du dépôt, sans déplacer le cwd', () => {
  const racine = corpus()
  try {
    const vu = armé(racine, `
      const { adresseDe } = await import(${url('../../src/data/schemas/source/decoupe/chapitre.ts')})
      const { resoudreProse } = await import(${url('./resoudre.mjs')})
      const parse = lecteur.lireChapitre(BOOK, '01', undefined, RACINE)
      const descRef = adresseDe({ book: BOOK, ch: '01' }, parse, { section: parse.sections.find((s) => s.blocks.length) })
      const prose = resoudreProse({ descRef }, (b, c) => lecteur.lireChapitre(b, c, undefined, RACINE))
      console.log(JSON.stringify({ cwd: process.cwd(), chapitres: lecteur.chapitresDe(BOOK, undefined, RACINE),
        chemin: lecteur.cheminChapitre(BOOK, '01', undefined, RACINE), prose: prose.etat, md: prose.md,
        depot: refus(() => lecteur.cheminChapitre(BOOK, '01')) }))`)
    assert.deepEqual(vu.chapitres, ['01'])
    assert.equal(vu.chemin, join(LIVRE.dir, '01 - Fixture.md'), 'chemin de chapitre relatif à sa racine')
    assert.equal(vu.prose, 'resolue')
    assert.match(vu.md, /Un paragraphe forgé pour le banc\./)
    assert.match(vu.depot, /cheminChapitre : .* couvre Source\/ sans passe/, 'sans racine, le livre se juge à la racine du DÉPÔT, pas au cwd')
    assert.equal(realpathSync(vu.cwd), realpathSync(tmpdir()), 'le lecteur ne déplace pas le cwd de son appelant')
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})

test('#5573 — une racine n’est pas une passe : la racine du dépôt reste refusée à chaque lecteur', () => {
  const vu = armé(DEPOT, `
    console.log(JSON.stringify([refus(() => lecteur.lireChapitre(BOOK, '01', undefined, RACINE)),
      refus(() => lecteur.cheminChapitre(BOOK, '01', undefined, RACINE)), refus(() => lecteur.chapitresDe(BOOK, undefined, RACINE))]))`)
  for (const refus of vu) assert.match(refus ?? 'lu', /couvre Source\/ sans passe/)
})

test('#5573 — le mémo est indexé par sa racine : un chapitre que la porte a lu au dépôt ne se sert pas sous une racine de fixture', () => {
  const racine = corpus()
  try {
    const vu = armé(racine, `
      const { readFileSync } = await import('node:fs')
      const porte = await import(${url('./porteDuSource.mjs')})
      porte.materialiserLeDocument(${JSON.stringify(PSYCHOLOGIE)})
      const { book, ch } = JSON.parse(readFileSync(${JSON.stringify(PSYCHOLOGIE)}, 'utf8')).find((e) => e.descRef).descRef
      const { mkdirSync, writeFileSync } = await import('node:fs')
      const { join } = await import('node:path')
      const { livreExtraitDe } = await import(${url('./registre-livres.mjs')})
      const dir = join(RACINE, livreExtraitDe(book).dir)
      mkdirSync(dir, { recursive: true })
      writeFileSync(join(dir, String(ch).padStart(2, '0') + ' - Fixture.md'), ${JSON.stringify(TEXTE)})
      const parse = lecteur.lireChapitre(book, ch, undefined, RACINE)
      console.log(JSON.stringify(parse.sections.flatMap((s) => s.blocks.map((b) => b.md))))`)
    assert.deepEqual(vu, ['Un paragraphe forgé pour le banc.'])
  } finally {
    rmSync(racine, { recursive: true, force: true })
  }
})
