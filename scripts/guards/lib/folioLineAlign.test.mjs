// Mécanique de mesure (PURE) de `folioLineAlign.mjs` (#1318 E8) : la découpe d'une citation à la
// ligne, le folio qui gouverne une ligne, la sélection des entrées citées et le verdict d'alignement,
// prouvés sur des chapitres NUS en mémoire — aucun disque. La garde sur le vrai `src/data/` vit
// dans `src/data/folio-line-align.test.ts`.
// Patron des voisins de `scripts/guards/lib/` : `node:test` + `node:assert/strict`, exécutable par
// `node --test` nu.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  auditAlignment, citedEntries, folioGoverning, folioGoverningWhy, plageALaLigne, parseLineCitation, recopierLesFolios,
} from './folioLineAlign.mjs'

test('parseLineCitation reconnaît les formes réelles du dépôt, et refuse le reste', () => {
  assert.deepEqual(parseLineCitation('LDB 12 l.28/32'), { abbr: 'LDB', chapter: 12, line: 28 })
  assert.deepEqual(parseLineCitation('ADE II 09 l.3'), { abbr: 'ADE II', chapter: 9, line: 3 })
  assert.deepEqual(parseLineCitation('AA 07 l.1-185'), { abbr: 'AA', chapter: 7, line: 1 })
  assert.deepEqual(parseLineCitation('ADE3 33 l.31'), { abbr: 'ADE3', chapter: 33, line: 31 }) // sigle à chiffre
  assert.equal(parseLineCitation('MDG 15 p.131'), null) // citation au FOLIO, pas à la ligne
  assert.equal(parseLineCitation('EDOC 12'), null) // chapitre seul
  assert.equal(parseLineCitation(42), null)
})

test('folioGoverning REPORTE le folio ouvert au chapitre précédent quand la ligne le précède', () => {
  const ch = (n) =>
    ({
      1: ['a', '<span data-folio="9"></span>', 'b'],
      2: ['déborde du folio 9', '<span data-folio="10"></span>', 'c'],
    })[n] ?? null
  assert.equal(folioGoverning(ch, 2, 1), 9) // avant la 1re ancre du ch.2 → report du ch.1
  assert.equal(folioGoverning(ch, 2, 3), 10)
})

test('folioGoverning REFUSE de trancher au-delà de la dernière ancre quand le voisin ne la CONTINUE pas', () => {
  // Le ch.1 s'arrête au folio 9, le ch.2 ouvre au folio 20 : les folios 10-19 n'ont pas d'ancre.
  const troue = (n) =>
    ({
      1: ['a', '<span data-folio="9"></span>', 'zone non bornée'],
      2: ['<span data-folio="20"></span>', 'c'],
    })[n] ?? null
  assert.deepEqual(folioGoverningWhy(troue, 1, 3), { folio: null, reason: 'queue-trouee' })
  assert.deepEqual(folioGoverningWhy(troue, 2, 1), { folio: 20, reason: 'ok' }) // bornée à gauche par sa propre ancre
})

test('folioGoverning REFUSE de trancher dans un trou INTÉRIEUR (ancre 150 puis 153 : 151/152 sans ancre)', () => {
  // Sonde du juge E8 : la version « refus en queue seulement » répondait 150 pour la ligne 5,
  // alors que le span 150→153 porte TROIS folios imprimés et que rien ne dit lequel.
  const interieur = (n) =>
    ({
      1: [
        'préambule',
        '<span data-folio="150"></span>', // l.2
        'a',
        'b',
        'la ligne citée — sur 150, 151 ou 152 ? indécidable', // l.5
        'c',
        'd',
        'e',
        'f',
        '<span data-folio="153"></span>', // l.10
        'après',
      ],
      2: ['<span data-folio="154"></span>'],
    })[n] ?? null
  assert.deepEqual(folioGoverningWhy(interieur, 1, 5), { folio: null, reason: 'span-a-trou' })
  // Le span qui ENCHAÎNE (153 → 154) reste jugeable : le refus ne mange pas les cas sains.
  assert.deepEqual(folioGoverningWhy(interieur, 1, 11), { folio: 153, reason: 'ok' })
})

test('folioGoverning tranche un span borné des deux côtés par des ancres CONTIGUËS', () => {
  const sain = (n) =>
    ({
      1: ['<span data-folio="150"></span>', 'la règle', '<span data-folio="151"></span>', 'suite'],
      2: ['<span data-folio="152"></span>'],
    })[n] ?? null
  assert.deepEqual(folioGoverningWhy(sain, 1, 2), { folio: 150, reason: 'ok' })
  assert.deepEqual(folioGoverningWhy(sain, 1, 4), { folio: 151, reason: 'ok' })
})

test('folioGoverning rend à la ligne SUIVANTE l\'ancre posée en queue d\'un texte', () => {
  // Forme de `ADE II 08` l.322 : la dernière rangée d'une table, puis l'ancre de la page d'après.
  const enQueue = (n) =>
    ({
      1: ['<span data-folio="90"></span>', '| 10 | la rangée |<span id="page-92-0" data-folio="91"></span>', 'suite'],
      2: ['<span data-folio="92"></span>'],
    })[n] ?? null
  assert.deepEqual(folioGoverningWhy(enQueue, 1, 2), { folio: 90, reason: 'ok' })
  assert.deepEqual(folioGoverningWhy(enQueue, 1, 3), { folio: 91, reason: 'ok' })
})

test('folioGoverning lit TOUTES les ancres d\'une ligne : une page vide (7 puis 8 sur la même ligne) ne fait pas de trou', () => {
  const pageVide = (n) =>
    ({
      1: ['<span data-folio="7"></span><span data-folio="8"></span>**Titre**', 'la règle', '<span data-folio="9"></span>'],
    })[n] ?? null
  assert.deepEqual(folioGoverningWhy(pageVide, 1, 2), { folio: 8, reason: 'ok' })
})

test('folioGoverning MESURE la ligne qui porte son ancre unique, même quand le span qu\'elle ouvre est troué', () => {
  // Forme de `ADE II 09` : l.3 porte l'ancre 92, la suivante vaut 95 (93 et 94 sans ancre).
  const ouvreUnTrou = (n) =>
    ({
      1: [
        'préambule',
        '',
        '## <span data-folio="92"></span>ANNEXE', // l.3
        'corps — sur 92, 93 ou 94 ? indécidable', // l.4
        '<span data-folio="95"></span>| table', // l.5
      ],
      2: ['<span data-folio="200"></span>'],
    })[n] ?? null
  assert.deepEqual(folioGoverningWhy(ouvreUnTrou, 1, 3), { folio: 92, reason: 'ok' })
  assert.deepEqual(folioGoverningWhy(ouvreUnTrou, 1, 4), { folio: null, reason: 'span-a-trou' })
  // En queue trouée aussi : la ligne de la dernière ancre est mesurée, la suite ne l'est pas.
  assert.deepEqual(folioGoverningWhy(ouvreUnTrou, 1, 5), { folio: 95, reason: 'ok' })
  // Deux ancres sur la même ligne : laquelle ouvre son texte ? indécidable, la ligne reste refusée.
  const doubleAncre = (n) =>
    ({ 1: ['<span data-folio="126"></span><span data-folio="127"></span>texte', 'suite', '<span data-folio="130"></span>'] })[n] ?? null
  assert.deepEqual(folioGoverningWhy(doubleAncre, 1, 1), { folio: null, reason: 'span-a-trou' })
})

test('citedEntries ne retient que les entrées portant À LA FOIS `source` et une citation', () => {
  const data = [
    { id: 'avec-note', source: { book: 'livre-de-base', page: 1, note: 'LDB 12 l.28' } },
    { id: 'avec-citation', citation: 'LDB 12 l.28', source: { book: 'livre-de-base', page: 1 } },
    { id: 'sans-citation', source: { book: 'livre-de-base', page: 1 } },
    { id: 'sans-source', citation: 'LDB 12 l.28' },
  ]
  assert.deepEqual(citedEntries(data, 'fixture.json').map((e) => e.id), ['avec-note', 'avec-citation'])
})

test('citedEntries nomme une sous-entrée sans id depuis l\'id de son ancêtre, jamais par un index (MyEdO/game#6550)', () => {
  const data = [{ id: 'vouivre', provenanceDesMilieux: { source: { book: 'livre-de-base', page: 325, note: 'LDB 80 l.5' } } }]
  assert.deepEqual(citedEntries(data, 'fixture.json').map((e) => e.id), ['vouivre.provenanceDesMilieux'])
})

test('MORSURE : un folio faux fait rouge, le folio mesuré fait vert (même entrée)', () => {
  const chapitre = ['# titre', '<span data-folio="150"></span>', 'la règle', '<span data-folio="151"></span>']
  const lines = (abbr, ch) => (abbr === 'LDB' && ch === 12 ? chapitre : null)
  const abbrOf = () => 'LDB'
  const entry = (page) => [
    { file: 'fixture.json', id: 'r', book: 'livre-de-base', page, cite: 'LDB 12 l.3' },
  ]
  assert.deepEqual(auditAlignment(entry(150), abbrOf, lines).violations, [])
  const rouge = auditAlignment(entry(149), abbrOf, lines).violations
  assert.equal(rouge.length, 1)
  const { key, page, folio } = rouge[0]
  assert.deepEqual({ key, page, folio }, { key: 'fixture.json#r', page: 149, folio: 150 })
})

test('folioGoverning tranche la queue d\'un chapitre dont la dernière ancre porte la dernière page du PDF', () => {
  // `page-41-0` est la page 42 du PDF : la plage de la première ligne dit que le chapitre finit là.
  const clos = (premiere) => (n) =>
    ({
      1: [premiere, '<span id="page-41-0" data-folio="40"></span>', 'la dernière page'],
      2: ['<span id="page-60-0" data-folio="59"></span>'],
    })[n] ?? null
  assert.deepEqual(folioGoverningWhy(clos('*Pages PDF 40-42*'), 1, 3), { folio: 40, reason: 'ok' })
  assert.deepEqual(folioGoverningWhy(clos('*Pages PDF 40-45*'), 1, 3), { folio: null, reason: 'queue-trouee' })
})

test('un chapitre sans aucune ancre se juge à la plage de pages de sa première ligne', () => {
  const lines = (abbr, ch) => (ch === 1 ? ['*Pages PDF 12-14*', '', 'la règle'] : null)
  const juger = (page) => auditAlignment([{ file: 'fixture.json', id: 'r', book: 'livre-de-base', page, cite: 'LDB 01 l.3' }], () => 'LDB', lines)
  assert.deepEqual([juger(12).violations, juger(14).violations], [[], []])
  assert.deepEqual(juger(14).ignored, [])
  assert.deepEqual(juger(15).violations.map((v) => v.key), ['fixture.json#r'])
})

test('la plage d\'une ligne se resserre entre les ancres de page du PDF qui l\'encadrent ; dans le désordre, elle reste entière', () => {
  const chapitre = ['*Pages PDF 12-20*', 'avant', '<span id="page-13-0"></span>la page 14', 'suite', '<span id="page-15-0"></span>la page 16', 'fin']
  const plage = { page: 12, pageFin: 20 }
  const a = (ligne, lignes = chapitre) => Object.values(plageALaLigne(lignes, plage, ligne))
  assert.deepEqual([a(2), a(3), a(4), a(6)], [[12, 14], [14, 16], [14, 16], [16, 20]])
  assert.deepEqual(a(3, [...chapitre].reverse()), [12, 20])
  const juger = (page) => auditAlignment([{ file: 'fixture.json', id: 'r', book: 'livre-de-base', page, cite: 'LDB 01 l.4' }], () => 'LDB', (abbr, ch) => (ch === 1 ? chapitre : null))
  assert.deepEqual([juger(15).violations, juger(19).violations.map((v) => v.key)], [[], ['fixture.json#r']])
})

test('la citation jugée est la première du livre déclaré, où qu\'elle soit dans la note', () => {
  const chapitre = ['# titre', '<span data-folio="150"></span>', 'la règle', '<span data-folio="151"></span>']
  const lines = (abbr, ch) => (abbr === 'LDB' && ch === 12 ? chapitre : null)
  const juger = (cite) => auditAlignment([{ file: 'fixture.json', id: 'r', book: 'livre-de-base', page: 149, cite }], () => 'LDB', lines)
  assert.deepEqual(juger('« La règle » ; AA 07 l.1 ; LDB 12 l.3').violations.map((v) => v.folio), [150])
  assert.deepEqual(juger('AA 07 l.1').ignored.map((i) => i.reason), ['hors-forme'])
})

test('recopierLesFolios pose la page mesurée sur l\'entrée, sa sous-entrée et son `alsoIn`, et laisse les autres', () => {
  const chapitre = ['<span data-folio="150"></span>', 'la règle', '<span data-folio="151"></span>', 'sa suite']
  const lines = (abbr, ch) => (ch === 12 ? chapitre : null)
  const source = (page, note) => ({ book: 'livre-de-base', page, ...(note ? { note } : {}) })
  const data = [
    { id: 'a', source: source(149, 'LDB 12 l.2'), alsoIn: [source(150, 'LDB 12 l.4')], rangs: [{ source: source(150), citation: 'LDB 12 l.4' }] },
    { id: 'juste', source: source(150, 'LDB 12 l.2') }, { id: 'muette', source: source(9) },
  ]
  const juger = () => auditAlignment(citedEntries(data, 'f.json'), () => 'LDB', lines).violations
  const mesures = juger()
  assert.equal(mesures.length, 3)
  assert.equal(recopierLesFolios(data, 'f.json', (e) => mesures.find((v) => v.id === e.id && v.cite === e.cite)?.folio), 3)
  assert.deepEqual(juger(), [])
  assert.deepEqual([data[1].source.page, data[2].source.page], [150, 9])
})
