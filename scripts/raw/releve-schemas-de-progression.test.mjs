// RELEVÉ des marqueurs du schéma de progression (#5362) : `releve-schemas-de-progression.py` joué sur
// LDB pages PDF 48-55 (le schéma du folio 46, peint sous l'illustration pleine page, n'est pas imprimé ;
// la prose du folio 47, `h` compris, l'Agitateur du folio 53), CRB folio 43 (titre au numéro d'appel),
// Lustria folio 198 (aplat argent peint sous un aplat
// cuivre, folio en CaslonAntique), ADE II folios 35-37 (illustration détourée), Aux Armes folio 10 (aplats
// rendus plus sombres que leur teinte de dessin) et ADE III folios 14 et 46 (fonds de rangée teints
// comme l'argent, en-tête `Agi`). Le PDF n'est pas suivi : sans lui (CI), ou sans un paquet Python du relevé, le
// test se saute en le disant ; toute autre erreur Python est un échec.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { pdfDe } from './_lib.mjs'

const SCRIPT = fileURLToPath(new URL('./releve-schemas-de-progression.py', import.meta.url))
const PYTHON = process.platform === 'win32' ? 'python' : 'python3'

/** Le paquet Python qui manque à l'interpréteur parmi `paquets`, dit en clair, ou `null`. */
const paquetAbsent = (...paquets) => {
  const r = spawnSync(PYTHON, ['-B', '-c', `import ${paquets.join(', ')}`], { encoding: 'utf8', timeout: 60000 })
  if (r.error?.code === 'ENOENT') return `interpréteur ${PYTHON} absent`
  const nom = /^ModuleNotFoundError: No module named '([^']+)'/m.exec(r.stderr)?.[1]
  return paquets.includes(nom) ? `paquet Python absent : ${nom}` : null
}

/** Ce qui manque pour relever le livre `id`, PDF ou paquet Python, ou `null`. */
const releveImpossible = (id = 'livre-de-base') => {
  try {
    return pdfDe(id) ? paquetAbsent('pdfminer', 'fitz') : `PDF absent : ${id} sans PDF déclaré`
  } catch (e) {
    return `PDF absent : ${e.message}`
  }
}

const vide = { CC: null, CT: null, F: null, E: null, I: null, Ag: null, Dex: null, Int: null, FM: null, Soc: null }

test('LDB pages PDF 48-55 : la bande du folio 46, recouverte, n’est pas relevée ; bandes, titres de niveau et prose, sans échec', (t) => {
  const absent = releveImpossible()
  if (absent) {
    t.skip(absent)
    return
  }
  const r = spawnSync(PYTHON, ['-B', SCRIPT, 'livre-de-base', '--pages', '48-55'], { encoding: 'utf8', timeout: 120000 })
  assert.equal(r.status, 0, r.stderr)
  assert.deepEqual(JSON.parse(r.stdout), [
    {
      livre: 'livre-de-base',
      bandes: [
        { page: 55, folio: 53, titre: 'AGITATEUR', colonnes: { ...vide, CC: 3, CT: 'h', I: 4, Ag: 2, Int: 'h', Soc: 'h' } },
      ],
      titresDeNiveau: [
        { page: 55, folio: 53, texte: 'Pamphlétaire – Bronze 1', niveau: 1, glyphe: 'h' },
        { page: 55, folio: 53, texte: 'Agitateur – Bronze 2', niveau: 2, glyphe: null },
        { page: 55, folio: 53, texte: 'Fauteur de Troubles – Bronze 3', niveau: 3, glyphe: null },
        { page: 55, folio: 53, texte: 'Démagogue – Bronze 5', niveau: 4, glyphe: null },
      ],
      prose: [
        { page: 49, folio: 47, niveau: 1, glyphe: 'h', avant: 'd’une', apres: ',' },
        { page: 49, folio: 47, niveau: 2, glyphe: null, avant: 'de', apres: 'sur' },
        { page: 49, folio: 47, niveau: 3, glyphe: null, avant: 'un', apres: 'sur' },
        { page: 49, folio: 47, niveau: 4, glyphe: null, avant: 'd’un', apres: 'sur' },
        { page: 49, folio: 47, niveau: 1, glyphe: 'h', avant: 'd’une', apres: 'sont' },
        { page: 49, folio: 47, niveau: 2, glyphe: null, avant: 'de', apres: '.' },
        { page: 49, folio: 47, niveau: 3, glyphe: null, avant: 'd’un', apres: 'devient' },
        { page: 49, folio: 47, niveau: 4, glyphe: null, avant: 'd’un', apres: 'peut' },
      ],
      echecs: [],
    },
  ])
})

const releve = (t, id, pages) => {
  const absent = releveImpossible(id)
  if (absent) {
    t.skip(absent)
    return null
  }
  const r = spawnSync(PYTHON, ['-B', SCRIPT, id, '--pages', pages], { encoding: 'utf8', timeout: 120000 })
  assert.equal(r.status, 0, r.stderr)
  return JSON.parse(r.stdout)[0]
}

test('Lustria folio 198 : l’aplat d’argent repeint par le cuivre est caché, le folio se lit en CaslonAntique', (t) => {
  const r = releve(t, 'lustria', '198-198')
  if (!r) return
  assert.deepEqual(r.bandes, [{ page: 198, folio: 198, titre: 'SURVIVALIST', colonnes: { ...vide, F: 3, E: 'h', I: 2, Ag: 4, Int: 'h', FM: 'h' } }])
  assert.deepEqual(r.titresDeNiveau.map((x) => [x.texte, x.niveau, x.glyphe]), [
    ['Subsister — Brass 1', 1, 'h'], ['Survivalist — Brass 4', 2, null], ['Wild Whisperer — Brass 5', 3, null], ['Wilderness Instructor — Silver 3', 4, null],
  ])
  assert.deepEqual(r.echecs, [])
})

test('CRB folio 43 : le `h` qui suit le numéro d’appel `1` ouvre un titre, arrêté avant le `6` d’une autre police ; les `h` de prose sont relevés', (t) => {
  const r = releve(t, 'core-rulebook-5e', '43-43')
  if (!r) return
  assert.deepEqual(r.titresDeNiveau, [{ page: 43, folio: 43, texte: 'Recruit — Brass 5', niveau: 1, glyphe: 'h' }])
  assert.deepEqual(r.prose.filter((p) => p.niveau === 1).map((p) => [p.glyphe, p.avant, p.apres]), [['h', 'with', ','], ['h', 'marked', 'are']])
  assert.deepEqual(r.echecs, [])
})

test('ADE II folios 35-37 : une illustration peinte après les bandes mais détourée ne les recouvre pas', (t) => {
  const r = releve(t, 'archives-de-l-empire-2', '37-39')
  if (!r) return
  assert.deepEqual(r.bandes, [
    { page: 37, folio: 35, titre: 'MANGEUR D’HOMMES', colonnes: { ...vide, CC: 'h', CT: 2, F: 'h', E: 'h', FM: 3, Soc: 4 } },
    { page: 38, folio: 36, titre: 'GARDIEN DE TROUPEAUX DE RHINOX', colonnes: { ...vide, CC: 3, CT: 'h', F: 'h', E: 'h', Ag: 4, Soc: 2 } },
    { page: 39, folio: 37, titre: 'BOUCHER OGRE', colonnes: { ...vide, CC: 'h', E: 'h', I: 4, Dex: 2, FM: 'h', Soc: 3 } },
  ])
  assert.deepEqual(r.echecs, [])
})

test('Aux Armes folio 10 : un aplat rendu plus sombre que sa teinte de dessin reste imprimé', (t) => {
  const r = releve(t, 'aux-armes', '13-13')
  if (!r) return
  assert.deepEqual(r.bandes, [{ page: 13, folio: 10, titre: 'ARCHER', colonnes: { ...vide, CT: 'h', F: 2, E: 3, I: 'h', Ag: 'h', Int: 4 } }])
  assert.deepEqual(r.echecs, [])
})

test('ADE III : les fonds de rangée du folio 14 ne sont pas une bande ; l’en-tête `Agi` du folio 46 se calibre', (t) => {
  const r14 = releve(t, 'archives-de-l-empire-3', '14-14')
  if (!r14) return
  assert.deepEqual([r14.bandes, r14.echecs], [[], []])
  const r46 = releve(t, 'archives-de-l-empire-3', '46-46')
  assert.deepEqual(r46.bandes, [{ page: 46, folio: 46, titre: 'PRIEST OF HANDRICH', colonnes: { ...vide, E: 'h', I: 3, Ag: 2, Int: 'h', FM: 4, Soc: 'h' } }])
  assert.deepEqual(r46.echecs, [])
})

// Objets de page FABRIQUÉS aux mesures des icônes du guide des Hauts Elfes et de Salzenmund (points,
// taille, noir enrichi 0,126), sans PDF.
const SONDE_DES_FORMES = `
import sys, json, importlib
from types import SimpleNamespace as O
sys.path.insert(0, sys.argv[1])
m = importlib.import_module("releve-schemas-de-progression")
f = lambda n, w, h, gris=0.0: O(pts=[0] * n, width=w, height=h, fill=True, non_stroking_color=gris)
lu = lambda *a: [m.forme_level(f(*a)), bool(m.est_forme(f(*a)))]
print(json.dumps([[lu(*a) for a in json.loads(sys.argv[2])], m.mark_level(0.938)]))
`

test('icônes à cinq niveaux : le nombre de points classe à toute échelle imprimée, le gris 0,938 n’entre pas au nuancier', (t) => {
  const absent = paquetAbsent('pdfminer')
  if (absent) {
    t.skip(absent)
    return
  }
  const formes = [[40, 6.5, 9.0], [40, 5.6, 7.8], [54, 9.7, 9.8], [54, 8.1, 8.1], [46, 5.9, 9.4], [61, 9.4, 10.7], [61, 7.7, 8.8], [78, 11.0, 10.2], [78, 9.6, 8.9], [57, 9.1, 8.4], [57, 7.6, 7.0], [40, 9.0, 6.5], [33, 5.6, 7.8], [57, 9.1, 8.4, 0.126], [33, 9.1, 8.4, 0.126]]
  const r = spawnSync(PYTHON, ['-B', '-c', SONDE_DES_FORMES, fileURLToPath(new URL('.', import.meta.url)), JSON.stringify(formes)], { encoding: 'utf8', timeout: 60000 })
  assert.equal(r.status, 0, r.stderr)
  const oui = (n) => [n, true]
  assert.deepEqual(JSON.parse(r.stdout), [[oui(1), oui(1), oui(2), oui(2), oui(3), oui(4), oui(4), oui(5), oui(5), oui(2), [null, true], [null, true], [null, false], oui(2), [null, false]], null])
})
