// Test de la garde `check-folio-continuity` (node --test) : une séquence data-folio non
// consécutive est détectée, une séquence consécutive reste silencieuse, et les frontières de
// fichier (jonction, doublon, ligne 1) ne passent plus entre les mailles (#833, #5451). Lancé par `npm run test:raw`.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import {
  folioGapsInText, ancreOuvreUnContenu, scanBookDir, scanAllBooks, regressionsDeFolios, reportGaps,
  emptyFolioAnchorsInText, scanEmptyFoliosInBook, scanAllEmptyFolios, entreesDAncresVides,
  assertEmptyFoliosAgainstStock, lireStocksAncresVides, EMPTY_PERDUES_PATH, EMPTY_BENIGNES_PATH,
  chapterTexts, SEUIL_UTILE,
} from './check-folio-continuity.mjs'
import { cleDeSite } from '../guards/lib/stock.mjs'
import { mesurerLivre, regenerations as regenerationsDesAncres, trier } from './lib/empty-folios-stock.mjs'
import { ecartDeRegeneration, entreesRegenerees, texteEnPlace } from '../guards/lib/stockDeSites.mjs'
import { BOOKS, livreDuSigle } from './_lib.mjs'
import { parUnitesDeCode } from '../guards/lib/lister.mjs'

/** Un dossier de livre en chemin POSIX — la graphie que le stock des ancres sans contenu et la porte de plage partagent. */
const posixDe = (dir) => String(dir).split('\\').join('/').replace(/\/$/, '')

function span(folio) { return `<span id="page-x-0" data-folio="${folio}"></span>` }

function withTempBookDir(files, fn) {
  const dir = mkdtempSync(join(tmpdir(), 'folio-continuity-'))
  try {
    for (const [name, content] of Object.entries(files)) writeFileSync(join(dir, name), content, 'utf8')
    fn(dir)
  } finally {
    rmSync(dir, { recursive: true, force: true })
  }
}

test('folioGapsInText : séquence consécutive → aucun saut', () => {
  const text = `a ${span(10)} b\nc ${span(11)} d\ne ${span(12)} f\n`
  assert.deepEqual(folioGapsInText(text), [])
})

test('folioGapsInText : saut (page manquante) → détecté', () => {
  const text = `a ${span(10)} b\nc ${span(13)} d\n`
  const gaps = folioGapsInText(text)
  assert.equal(gaps.length, 1)
  assert.deepEqual(gaps[0], { from: 10, to: 13, delta: 3 })
})

test('folioGapsInText : plusieurs sauts dans le même fichier → tous détectés', () => {
  const text = `${span(1)} ${span(2)} ${span(5)} ${span(6)} ${span(9)}`
  const gaps = folioGapsInText(text)
  assert.equal(gaps.length, 2)
  assert.deepEqual(gaps[0], { from: 2, to: 5, delta: 3 })
  assert.deepEqual(gaps[1], { from: 6, to: 9, delta: 3 })
})

test('folioGapsInText : aucune ancre → aucun saut (hors sujet)', () => {
  assert.deepEqual(folioGapsInText('rien ici.\n'), [])
})

test('scanBookDir : ne scanne que les fichiers chapitre `NN - *.md`, ignore le reste', () => {
  withTempBookDir({
    '01 - Chapitre.md': `${span(1)} ${span(4)}`,
    'notes.md': `${span(1)} ${span(99)}`, // pas un fichier chapitre → ignoré
  }, (dir) => {
    const gaps = scanBookDir('TEST', dir)
    assert.equal(gaps.length, 1)
    assert.equal(gaps[0].file, '01 - Chapitre.md')
    assert.equal(gaps[0].ref, 'TEST 1')
    assert.equal(gaps[0].abbr, 'TEST')
    assert.equal(gaps[0].nn, 1)
  })
})

test('scanBookDir : dossier introuvable → aucun saut (hors sujet)', () => {
  assert.deepEqual(scanBookDir('TEST', join(tmpdir(), 'dossier-inexistant-xyz')), [])
})

test('scanAllBooks : agrège plusieurs livres', () => {
  const parent = mkdtempSync(join(tmpdir(), 'folio-continuity-books-'))
  const dirA = join(parent, 'A'); mkdirSync(dirA)
  const dirB = join(parent, 'B'); mkdirSync(dirB)
  try {
    writeFileSync(join(dirA, '01 - X.md'), `${span(1)} ${span(3)}`, 'utf8')
    writeFileSync(join(dirB, '02 - Y.md'), `${span(1)} ${span(2)}`, 'utf8')
    const gaps = scanAllBooks([['A', dirA], ['B', dirB]])
    assert.equal(gaps.length, 1)
    assert.equal(gaps[0].ref, 'A 1')
  } finally {
    rmSync(parent, { recursive: true, force: true })
  }
})

// ---------- volets ENTRE fichiers-chapitre (#5451) ----------

/** Un chapitre extrait : ligne 1 `*Pages PDF lo-hi*`, puis une ancre (`page-K-0`, page K + 1 = folio + 1)
 *  ouvrant de la prose par folio. */
function chapter(pdfLo, pdfHi, folios) {
  const body = folios.map((f) => `<span id="page-${f}-0" data-folio="${f}"></span>prose du folio ${f}`).join('\n')
  return `*Pages PDF ${pdfLo}-${pdfHi}*\n\n${body}\n`
}
const deFamille = (dir, kind) => scanBookDir('TEST', dir).filter((g) => g.kind === kind)

test('ligne1 : l’en-tête vaut la plus petite et la plus grande page ancrée → aucun site', () => {
  withTempBookDir({
    '01 - A.md': chapter(24, 26, [23, 24, 25]),
    '02 - B.md': `*Pages PDF 27*\n\n# <span id="page-26-0" data-folio="26"></span>Titre\n`,
  }, (dir) => assert.deepEqual(deFamille(dir, 'ligne1'), []))
})

test('ligne1 : une page ancrée hors de l’en-tête, d’un côté ou de l’autre → site nommé avec la ligne à écrire', () => {
  withTempBookDir({
    '15 - Fin.md': chapter(217, 228, [215, 216, 217]),
    '16 - Tete.md': chapter(220, 222, [218, 219, 220, 221]),
  }, (dir) => {
    assert.deepEqual(deFamille(dir, 'ligne1').map((g) => [g.ref, g.ligne1, g.attendue]), [
      ['TEST 15', '*Pages PDF 217-228*', '*Pages PDF 216-218*'],
      ['TEST 16', '*Pages PDF 220-222*', '*Pages PDF 219-222*'],
    ])
    assert.deepEqual(folioGapsInText(chapter(217, 228, [215, 216, 217])), [], 'la séquence seule est aveugle à l’en-tête')
  })
})

test('ligne1 : sans en-tête ou sans ancre → hors sujet', () => {
  withTempBookDir({
    '01 - A.md': `prose\n<span id="page-9-0" data-folio="9"></span>prose\n`,
    '02 - B.md': '*Pages PDF 25-36*\n\nprose sans ancre\n',
  }, (dir) => assert.deepEqual(deFamille(dir, 'ligne1'), []))
})

test('jonction : un folio manquant à la frontière de deux chapitres → site', () => {
  withTempBookDir({
    '01 - A.md': chapter(9, 11, [8, 9, 10]),
    '02 - B.md': chapter(13, 14, [12, 13]),
  }, (dir) => {
    assert.deepEqual(deFamille(dir, 'jonction').map((g) => [g.ref, g.from, g.to]), [['TEST 2', 10, 12]])
  })
})

test('jonction : le plus grand folio de TOUS les chapitres précédents fait foi, l’index est exclu', () => {
  withTempBookDir({
    '00 - Index.md': `<span id="page-0-0" data-folio="-2"></span>sommaire\n`,
    '01 - A.md': chapter(9, 21, [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20]),
    '02 - B.md': chapter(11, 12, [10, 11]),
    '03 - C.md': chapter(22, 23, [21, 22]),
    '04 - D.md': chapter(23, 24, [22, 23]),
  }, (dir) => assert.deepEqual(deFamille(dir, 'jonction'), []))
})

test('doublon : folio ancré dans deux chapitres, l’ancre de l’ANTÉRIEUR n’ouvre aucun contenu → site', () => {
  withTempBookDir({
    '01 - A.md': `*Pages PDF 10-11*\n\n<span id="page-9-0" data-folio="9"></span>prose du 9 <span id="page-10-0" data-folio="10"></span>\n\n`,
    '02 - B.md': chapter(11, 12, [10, 11]),
  }, (dir) => {
    assert.deepEqual(deFamille(dir, 'doublon').map((g) => [g.ref, g.folio, g.line, g.suivant, g.bouchon]), [['TEST 1', 10, 3, 'TEST 2', false]])
  })
})

test('doublon : page réellement partagée (texte ou titre des deux côtés) → légitime', () => {
  withTempBookDir({
    '01 - A.md': chapter(10, 11, [9, 10]),
    '02 - B.md': `*Pages PDF 11*\n\n# <span id="page-10-0" data-folio="10"></span>• TITRE •\n`,
    '03 - C.md': chapter(11, 12, [10, 11]),
  }, (dir) => assert.deepEqual(deFamille(dir, 'doublon'), []))
})

test('doublon : un BOUCHON de page partagée n’ouvre aucun contenu, même sous un titre', () => {
  const bouchon = '*Pages PDF 11*\n\n# <span id="page-10-0" data-folio="10"></span>_GoBack\n\n*(Page 11 partagée avec un chapitre voisin — le contenu de cette section figure dans le chapitre adjacent de l\'extraction Marker.)*\n'
  assert.equal(ancreOuvreUnContenu(bouchon, { fin: bouchon.indexOf('</span>') + '</span>'.length }), false)
  withTempBookDir({ '01 - A.md': bouchon, '02 - B.md': chapter(11, 12, [10, 11]) }, (dir) => {
    assert.deepEqual(deFamille(dir, 'doublon').map((g) => [g.ref, g.folio, g.bouchon]), [['TEST 1', 10, true]])
    assert.deepEqual(regressionsDeFolios(deFamille(dir, 'doublon')), [
      `${posixDe(dir)}/01 - A.md :: TEST 1 folio 10 l.3 — aussi ancré en TEST 2, et l'ancre n'ouvre ici aucun contenu : la page vit en TEST 2, supprimer ce bouchon de page partagée`,
    ])
  })
})

test('doublon : l’index n’est pas un chapitre', () => {
  withTempBookDir({
    '00 - Index.md': `<span id="page-1-0" data-folio="1"></span>\n`,
    '01 - A.md': chapter(2, 3, [1, 2]),
  }, (dir) => assert.deepEqual(deFamille(dir, 'doublon'), []))
})

// ---------- passe 1 : tout site est une régression, sans stock (#4397, #5451) ----------

test('regressionsDeFolios : une régression par saut, nommée par le chapitre extrait (POSIX), le saut et le geste', () => {
  withTempBookDir({ '01 - Chapitre.md': `${span(1)} ${span(4)} ${span(8)}` }, (dir) => {
    const gaps = scanBookDir('TEST', dir)
    assert.equal(gaps.length, 2, 'deux sauts dans le MÊME chapitre')
    const fichier = `${posixDe(dir)}/01 - Chapitre.md`
    for (const g of gaps) assert.equal(g.fichier, fichier, 'le CHEMIN du chapitre, séparateurs POSIX')
    assert.doesNotMatch(fichier, /\\/)
    assert.deepEqual(regressionsDeFolios(gaps), [
      `${fichier} :: TEST 1 1→4 — folio 1 → 4 (Δ3) : ré-extraire les folios 2–3`,
      `${fichier} :: TEST 1 4→8 — folio 4 → 8 (Δ4) : ré-extraire les folios 5–7`,
    ])
  })
})

test('regressionsDeFolios : jonction, doublon et ligne 1 nomment leur site et leur geste', () => {
  withTempBookDir({
    '01 - A.md': `*Pages PDF 10-11*\n\n<span id="page-9-0" data-folio="9"></span>prose du 9 <span id="page-10-0" data-folio="10"></span>\n`,
    '02 - B.md': chapter(11, 11, [10]),
    '03 - C.md': chapter(13, 13, [12]),
    '04 - D.md': chapter(14, 15, [13]),
  }, (dir) => {
    const racine = posixDe(dir)
    assert.deepEqual(regressionsDeFolios(scanBookDir('TEST', dir)), [
      `${racine}/01 - A.md :: TEST 1 folio 10 l.3 — aussi ancré en TEST 2, et l'ancre n'ouvre ici aucun contenu : la page vit en TEST 2, retirer l'ancre de ce chapitre`,
      `${racine}/03 - C.md :: TEST 3 10→12 — 1er folio 12, quand les chapitres précédents s'arrêtent au folio 10 : ré-extraire le folio 11`,
      `${racine}/04 - D.md :: TEST 4 ligne 1 — « *Pages PDF 14-15* » ne borne pas les pages ancrées : écrire « *Pages PDF 14* », et la même plage à la liste de découpe du livre s'il en a une`,
    ])
  })
})

test('reportGaps : un saut dans un livre est REFUSÉ et nommé ; un livre sans saut passe', (t) => {
  const log = t.mock.method(console, 'log', () => {})
  withTempBookDir({ '01 - Chapitre.md': `${span(1)} ${span(4)}`, '02 - Suite.md': `${span(5)} ${span(6)}` }, (dir) => {
    assert.equal(reportGaps([['TEST', dir]]), true, 'un saut mesuré refuse')
    const sortie = log.mock.calls.map((c) => c.arguments.join(' ')).join('\n')
    assert.ok(sortie.includes(`${posixDe(dir)}/01 - Chapitre.md :: TEST 1 1→4`), `le refus NOMME le saut :\n${sortie}`)
  })
  withTempBookDir({ '01 - Chapitre.md': `${span(1)} ${span(2)} ${span(3)}` }, (dir) => {
    assert.equal(reportGaps([['TEST', dir]]), false, 'une séquence consécutive passe')
  })
})

test('corpus `Source/` : folios continus (saut, jonction, doublon, ligne 1)', () => {
  const ancres = BOOKS.filter(([, dir]) => [...chapterTexts(dir).values()].some((t) => t.includes('data-folio="'))).length
  assert.ok(ancres > 0, 'aucun livre ancré lu : le banc serait vert par vacuité')
  assert.deepEqual(regressionsDeFolios(scanAllBooks()), [], 'chaque site porte son geste')
})

// ---------- passe 2 : ancre SANS CONTENU (#1457) ----------

test('emptyFolioAnchorsInText : ancres COLLÉES (0 octet) → page sans contenu détectée', () => {
  const text = `prose ${span(87)}page 87\n${span(88)}${span(89)}page 89\n`
  assert.deepEqual(emptyFolioAnchorsInText(text).map((e) => e.folio), [88])
})

test('emptyFolioAnchorsInText : ancres séparées par des BLANCS SEULS → détectée aussi', () => {
  const text = `${span(10)}\n\n   \n\t\n${span(11)}prose du 11\n`
  const vides = emptyFolioAnchorsInText(text)
  assert.equal(vides.length, 1)
  assert.equal(vides[0].folio, 10)
})

test('emptyFolioAnchorsInText : le moindre contenu utile entre deux ancres → rien à signaler', () => {
  assert.deepEqual(emptyFolioAnchorsInText(`${span(10)}\n\n#\n\n${span(11)}`), [])
  assert.deepEqual(emptyFolioAnchorsInText(`${span(10)} prose ${span(11)} prose ${span(12)}`), [])
})

test('emptyFolioAnchorsInText : la DERNIÈRE ancre du fichier est hors de cette passe (le doublon entre chapitres est jugé par la passe 1)', () => {
  assert.deepEqual(emptyFolioAnchorsInText(`${span(10)}prose\n${span(11)}\n\n`), [])
})

test('emptyFolioAnchorsInText : la séquence est CONSÉCUTIVE et pourtant la page est perdue — la passe 1 est aveugle', () => {
  const text = `${span(87)}prose du 87\n${span(88)}${span(89)}prose du 89\n`
  assert.deepEqual(folioGapsInText(text), [], 'delta 1 partout : aucun saut')
  assert.deepEqual(emptyFolioAnchorsInText(text).map((e) => e.folio), [88])
})

test('scanEmptyFoliosInBook : nomme livre, chapitre, CHEMIN du chapitre, folio et ligne', () => {
  withTempBookDir({ '08 - Statut.md': `intro\n${span(87)}prose\n${span(88)}${span(89)}suite\n` }, (dir) => {
    const vides = scanEmptyFoliosInBook('TEST', dir)
    assert.equal(vides.length, 1)
    assert.deepEqual(
      { ref: vides[0].ref, file: vides[0].file, folio: vides[0].folio, line: vides[0].line },
      { ref: 'TEST 8', file: '08 - Statut.md', folio: 88, line: 3 },
    )
    assert.equal(vides[0].fichier, `${posixDe(dir)}/08 - Statut.md`, 'le CHEMIN complet du chapitre, le seul nom que le stock et la porte de plage partagent')
  })
})

// Couverture à plat (Rat Cornu p.1, #5330) : la 4e de couverture est dessinée hors de la page, que
// le texte brut d'une page compte et que ses lignes AFFICHÉES (`lignesAffichees`) taisent.
test('mesurerLivre : seules les lignes AFFICHÉES d’une page comptent — la couverture à plat sans ligne affichée est BÉNIGNE', () => {
  const ancre = (k, folio) => `<span id="page-${k}-0" data-folio="${folio}"></span>`
  withTempBookDir({ '01 - Couverture.md': `${ancre(0, -3)}${ancre(1, -2)}texte\n${ancre(2, -1)}${ancre(3, 0)}fin\n` }, (dir) => {
    const lues = []
    const AFFICHEES = new Map([[0, []], [2, ['12', 'WARHAMMER', 'Une page de prose affichée, tout entière dans la page']]])
    const lire = (pdf, indices) => { lues.push([pdf, indices]); return AFFICHEES }
    const r = mesurerLivre('TEST', dir, { pdf: () => 'livre-factice', lire })
    assert.deepEqual(lues, [['livre-factice', [0, 2]]], 'une lecture, aux index PDF des folios vides (folio + offset)')
    assert.deepEqual(r.mesures.map((m) => [m.folio, m.pdfChars]), [[-3, 0], [-1, 'Unepagedeproseaffichée,toutentièredanslapage'.length]])
    const { perdues, benignes } = trier(r.mesures, 10)
    assert.deepEqual([perdues.map((s) => s.ref), benignes.map((s) => s.ref)], [['TEST 1 folio -1'], ['TEST 1 folio -3']])
  })
})

const CHAP = 'Source/WH - V4 - Le zoo imperial/05 - Amibe.md'
const MESURE_PERDUE = { abbr: 'ZI', fichier: CHAP, ref: 'ZI 5', folio: 62, line: 10 }
const MESURE_BENIGNE = { abbr: 'ZI', fichier: CHAP, ref: 'ZI 5', folio: 58, line: 5 }
const PERDUE = { fichier: CHAP, ref: 'ZI 5 folio 62', occurrence: 1, pdfChars: 2136 }
const BENIGNE = { fichier: CHAP, ref: 'ZI 5 folio 58', occurrence: 1, pdfChars: 12 }

test('entreesDAncresVides : une mesure devient une entrée `{ fichier, ref, occurrence }`, et la clé se CALCULE', () => {
  assert.deepEqual(entreesDAncresVides([MESURE_PERDUE]), [{ fichier: CHAP, ref: 'ZI 5 folio 62', occurrence: 1, line: 10 }])
  assert.equal(cleDeSite(entreesDAncresVides([MESURE_PERDUE])[0]), cleDeSite(PERDUE), 'mesure et entrée de stock rendent la MÊME clé')
})

test('assertEmptyFoliosAgainstStock : stock aligné → aucune anomalie', () => {
  const stock = { perdues: [PERDUE], benignes: [BENIGNE] }
  assert.deepEqual(assertEmptyFoliosAgainstStock([MESURE_PERDUE, MESURE_BENIGNE], stock), { inconnues: [], restituees: [], benignesDisparues: [], malClassees: [] })
})

test('assertEmptyFoliosAgainstStock : ancre sans contenu ABSENTE du stock → régression nominative', () => {
  const r = assertEmptyFoliosAgainstStock([MESURE_PERDUE], { perdues: [], benignes: [] })
  assert.deepEqual(r.inconnues.map(cleDeSite), [cleDeSite(PERDUE)])
})

test('assertEmptyFoliosAgainstStock : page RESTITUÉE → entrée périmée, le stock doit décroître', () => {
  const r = assertEmptyFoliosAgainstStock([], { perdues: [PERDUE], benignes: [] })
  assert.deepEqual(r.restituees, [PERDUE])
  assert.deepEqual(r.inconnues, [])
  assert.deepEqual(r.malClassees, [])
})

test('assertEmptyFoliosAgainstStock : entrée bénigne sans mesure → périmée elle aussi', () => {
  const r = assertEmptyFoliosAgainstStock([], { perdues: [], benignes: [BENIGNE] })
  assert.deepEqual(r.benignesDisparues, [BENIGNE])
})

// ---------- le SEUIL vit dans le CODE, et il est opposé au stock (#1457 grief G1, #1727 T2) ----------

test('assertEmptyFoliosAgainstStock : perdue reclassée bénigne → MAL CLASSÉE nominative (le blanchiment est REFUSÉ)', () => {
  const r = assertEmptyFoliosAgainstStock([MESURE_PERDUE], { perdues: [], benignes: [PERDUE] })
  assert.deepEqual(r.malClassees.map((e) => [cleDeSite(e), e.cls, e.pdfChars]), [[cleDeSite(PERDUE), 'benignes', 2136]])
  assert.deepEqual([r.inconnues, r.restituees, r.benignesDisparues], [[], [], []], 'les trois autres volets restent muets : seul le classement ment')
})

test('assertEmptyFoliosAgainstStock : bénigne promue perdue → MAL CLASSÉE elle aussi (la règle est une équivalence)', () => {
  const r = assertEmptyFoliosAgainstStock([MESURE_BENIGNE], { perdues: [BENIGNE], benignes: [] })
  assert.deepEqual(r.malClassees.map((e) => [cleDeSite(e), e.cls]), [[cleDeSite(BENIGNE), 'perdues']])
})

test('aucun stock ne porte de champ `seuil` : le seul critère est SEUIL_UTILE', () => {
  for (const chemin of [EMPTY_PERDUES_PATH, EMPTY_BENIGNES_PATH]) {
    const json = JSON.parse(readFileSync(chemin, 'utf8'))
    assert.deepEqual(Object.keys(json), ['quoi', 'entrees'], `${chemin} : la forme nominative, et RIEN d’autre — une copie du seuil en donnée se relèverait dans le MÊME geste que le reclassement qu’elle doit dénoncer`)
  }
  assert.equal(SEUIL_UTILE, 200, 'le seuil COMMITTÉ, en UN endroit : check-folio-continuity.mjs, chez la garde qui l’oppose au stock')
  const r = assertEmptyFoliosAgainstStock([MESURE_PERDUE], { perdues: [], benignes: [PERDUE] })
  assert.equal(r.malClassees[0]?.seuil, SEUIL_UTILE, 'la garde nomme le seuil au nom duquel elle refuse, et c’est celui du code')
})

test('un `--seuil` complaisant ne vit que dans l’INSTRUMENT : le stock qu’il rend est DÉMENTI par la garde', () => {
  const mesures = [{ ...MESURE_PERDUE, pdfChars: PERDUE.pdfChars }, { ...MESURE_BENIGNE, pdfChars: BENIGNE.pdfChars }]
  const large = trier(mesures, 5000)
  assert.deepEqual(large.perdues, [], 'régénérer avec `--seuil 5000` vide la classe PERDUES…')
  assert.equal(large.benignes.length, 2)
  const stockLarge = { perdues: entreesRegenerees(large.perdues), benignes: entreesRegenerees(large.benignes) }
  const r = assertEmptyFoliosAgainstStock([MESURE_PERDUE, MESURE_BENIGNE], stockLarge)
  assert.deepEqual(r.malClassees.map(cleDeSite), [cleDeSite(PERDUE)], '… et la garde, qui ne connaît que SEUIL_UTILE, nomme l’entrée blanchie')
  assert.deepEqual(entreesRegenerees(trier(mesures, SEUIL_UTILE).perdues).map(cleDeSite), [cleDeSite(PERDUE)], 'au seuil du code, elle est PERDUE')
})

test('assertEmptyFoliosAgainstStock : entrée sans `pdfChars` → INAUDITABLE, donc mal classée', () => {
  const nue = { fichier: CHAP, ref: 'ZI 5 folio 62', occurrence: 1 }
  const r = assertEmptyFoliosAgainstStock([MESURE_PERDUE], { perdues: [nue], benignes: [] })
  assert.deepEqual(r.malClassees.map((e) => [cleDeSite(e), e.pdfChars]), [[cleDeSite(PERDUE), undefined]], 'une entrée sans mesure ne s’oppose à aucun seuil : c’est le même contournement par une autre porte')
  assert.equal(assertEmptyFoliosAgainstStock([MESURE_PERDUE], { perdues: [PERDUE], benignes: [] }).malClassees.length, 0, 'la même entrée, mesure à l’appui, passe')
})

// ---------- les stocks COMMITTÉS, confrontés au corpus réel ----------

const STOCK = lireStocksAncresVides()

test('stock : le folio 88 du LDB (carrière de Juriste) est RESTITUÉ — porteur au corpus, absent de la mesure comme du stock', () => {
  const dir = livreDuSigle('LDB').dir
  const cle = cleDeSite({ fichier: `${posixDe(dir)}/08 - Statut.md`, ref: 'LDB 8 folio 88', occurrence: 1 })
  const md = readFileSync(join(dir, '08 - Statut.md'), 'utf8')
  const page = md.split('data-folio="88"')[1].split('data-folio="89"')[0]
  assert.match(page, /\*\*JURISTE\*\* Halfling, Haut Elfe, Humain, Nain/, 'titre et espèces de la page')
  assert.match(page, /Schéma de Progression du Juriste/, 'schéma de progression')
  for (const niveau of ['Étudiant en Droit – Bronze 4', 'Juriste – Argent 3', 'Maître du Barreau – Or 1', 'Juge – Or 2']) {
    assert.ok(page.includes(niveau), `niveau « ${niveau} » au corpus`)
  }
  assert.ok(!entreesDAncresVides(scanEmptyFoliosInBook('LDB', dir)).some((e) => cleDeSite(e) === cle), 'le détecteur ne voit plus de page 88 sans contenu')
  assert.ok(!STOCK.perdues.some((e) => cleDeSite(e) === cle), 'et le stock ne la porte plus')
})

test('stock : chaque ancre sans contenu du corpus est triée, et aucune entrée périmée', () => {
  const r = assertEmptyFoliosAgainstStock(scanAllEmptyFolios(), STOCK)
  assert.deepEqual(r.inconnues.map(cleDeSite), [], 'ancre sans contenu non triée (relancer npx tsx scripts/guards/lib/regenStock.mts scripts/raw/lib/empty-folios-stock.mjs)')
  assert.deepEqual(r.restituees.map(cleDeSite), [], 'page restituée : supprimer l’entrée du stock')
  assert.deepEqual(r.benignesDisparues.map(cleDeSite), [], 'entrée bénigne périmée : la supprimer du stock')
  assert.deepEqual(r.malClassees.map(cleDeSite), [], 'classement démenti par le pdfChars mesuré')
})

test('stock : les DEUX fichiers committés SONT ce que la fonction d’ÉCRITURE du générateur rend, à l’octet', () => {
  // Les mesures telles que le générateur les tenait : le PDF n'est pas suivi, `pdfChars` se RELIT
  // au stock, il ne se re-mesure pas.
  const mesures = [...STOCK.perdues, ...STOCK.benignes]
    .map((e) => {
      const m = /^(.+) folio (-?\d+)$/.exec(e.ref)
      assert.ok(m, `réf non conforme : ${e.ref}`)
      return { fichier: e.fichier, ref: m[1], folio: Number(m[2]), pdfChars: e.pdfChars }
    })
    .sort((a, b) => parUnitesDeCode(a.ref, b.ref) || a.folio - b.folio)
  const declarations = regenerationsDesAncres({ mesures, manque: [] }, SEUIL_UTILE)
  assert.deepEqual(declarations.map((r) => r.chemin), [EMPTY_PERDUES_PATH, EMPTY_BENIGNES_PATH])
  for (const r of declarations) {
    assert.equal(ecartDeRegeneration(r, texteEnPlace(r.chemin)), null, `${r.chemin} : le fichier committé et le rendu du générateur divergent — régénérer, jamais éditer à la main`)
  }
  const { perdues, benignes } = trier(mesures, SEUIL_UTILE)
  assert.deepEqual([perdues.length, benignes.length], [STOCK.perdues.length, STOCK.benignes.length], 'le tri au seuil du code redonne les deux classes committées')
})

test('le stock committé est un point fixe de sa régénération', (t) => {
  for (const r of regenerationsDesAncres()) {
    if (r.manque.length > 0) {
      t.skip(r.manque.join(' ; '))
      return
    }
    assert.equal(ecartDeRegeneration(r, texteEnPlace(r.chemin)), null)
  }
})

test('une mesure incomplète refuse, rien n’est écrit', () => {
  const phrase = 'ZI — NON TRIABLE (PDF absent) : 3 candidat(s)'
  const declarations = regenerationsDesAncres({ mesures: [], manque: [phrase] }, SEUIL_UTILE)
  assert.equal(declarations.length, 2)
  for (const r of declarations) {
    const ecart = ecartDeRegeneration(r, texteEnPlace(r.chemin))
    assert.ok(ecart?.includes('mesure incomplète') && ecart.includes(phrase), `${r.chemin} : ${ecart}`)
  }
})

test('stock COMMITTÉ truqué : déplacer une PERDUE vers `benignes` → rouge NOMINATIF (le compte baissait sans un mot)', () => {
  const deplacee = STOCK.perdues[0]
  const truque = { perdues: STOCK.perdues.slice(1), benignes: [...STOCK.benignes, deplacee] }
  const r = assertEmptyFoliosAgainstStock(scanAllEmptyFolios(), truque)
  assert.deepEqual(r.malClassees.map(cleDeSite), [cleDeSite(deplacee)], 'l’entrée déplacée est nommée')
  assert.equal(r.malClassees[0].cls, 'benignes')
  assert.ok(r.malClassees[0].pdfChars > SEUIL_UTILE, 'et c’est son pdfChars mesuré qui la dément')
  assert.deepEqual([r.inconnues, r.restituees, r.benignesDisparues].map((a) => a.length), [0, 0, 0], 'aucun autre volet ne bronche : ce volet est le seul qui voie le reclassement')
})

// ---------- frontière de COUVERTURE : les fins de LIVRE (angle mort déclaré, #1457 grief G2) ----------

test('couverture : la DERNIÈRE ancre de chaque LIVRE est hors mesure — aucun chapitre suivant ne la reprend', () => {
  const mesure = scanAllEmptyFolios()
  // Le périmètre est le REGISTRE (`BOOKS`), jamais une liste de livres recopiée : un livre de plus
  // entre ici par `books.json`, avec sa propre dernière ancre lue au disque (#1825).
  // Un livre SANS aucune ancre de folio n'est pas un saut muet : c'est un cas NOMMÉ et COMPTÉ
  // (l'extraction Marker ne bake pas le folio imprimé de tous les livres). Les deux populations
  // recouvrent le registre entier — aucun livre ne disparaît entre les deux.
  const vus = []
  const sansAncre = []
  for (const [abbr, dir] of BOOKS) {
    const texts = chapterTexts(dir)
    const dernier = [...texts.keys()].pop()
    const ancres = dernier === undefined
      ? []
      : [...texts.get(dernier).matchAll(/data-folio="(-?\d+)"/g)].map((m) => Number(m[1]))
    const folio = ancres.pop()
    if (folio === undefined) { sansAncre.push(abbr); continue }
    vus.push(abbr)
    assert.ok(!mesure.some((e) => e.abbr === abbr && e.folio === folio), `${abbr} ${folio} (${dernier}) : hors mesure, faute de paire d’ancres`)
  }
  assert.equal(vus.length + sansAncre.length, BOOKS.length, `livres du registre non classés : vus [${vus}] / sans ancre [${sansAncre}] contre ${BOOKS.length} livres`)
  assert.ok(vus.length > 0, `aucune dernière ancre lue : le banc serait vert par vacuité (sans ancre : ${sansAncre})`)
})

// ---------- MORSURE sur le CAS D'OR réel : la page 88 du LDB, re-vidée EN MÉMOIRE (#1457, grief G4) ----------

test('détecteur : re-vider le folio 88 du VRAI `08 - Statut.md` le fait ressortir, et le stock le dénonce comme INCONNU', () => {
  const dir = livreDuSigle('LDB').dir
  const md = readFileSync(join(dir, '08 - Statut.md'), 'utf8')
  const finAncre88 = md.indexOf('</span>', md.indexOf('data-folio="88"')) + '</span>'.length
  const debutAncre89 = md.lastIndexOf('<span', md.indexOf('data-folio="89"'))
  assert.ok(finAncre88 > 0 && debutAncre89 > finAncre88, 'les ancres 88 puis 89 se suivent bien dans le chapitre')
  const revide = `${md.slice(0, finAncre88)}\n\n${md.slice(debutAncre89)}`

  assert.deepEqual(emptyFolioAnchorsInText(md), [], 'au corpus COMMITTÉ, le chapitre ne porte aucune ancre sans contenu')
  const vides = emptyFolioAnchorsInText(revide)
  assert.equal(vides.length, 1)
  assert.equal(vides[0].folio, 88, 'la page 88 vidée de son contenu utile est celle que le détecteur nomme')

  const fichier = `${posixDe(dir)}/08 - Statut.md`
  const mesure = [...scanAllEmptyFolios(), { abbr: 'LDB', fichier, ref: 'LDB 8', folio: 88, line: vides[0].line }]
  const r = assertEmptyFoliosAgainstStock(mesure, STOCK)
  assert.deepEqual(r.inconnues.map(cleDeSite), [cleDeSite({ fichier, ref: 'LDB 8 folio 88', occurrence: 1 })], 'perte NON triée → nommée par la garde')
  assert.deepEqual([r.restituees, r.benignesDisparues, r.malClassees].map((a) => a.length), [0, 0, 0], 'aucun autre volet ne bronche : la perte n’entrait que par celui-là')
})
