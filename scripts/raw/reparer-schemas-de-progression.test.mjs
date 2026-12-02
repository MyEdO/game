// Banc de la RÉPARATION des schémas de progression (`reparer-schemas-de-progression.mjs`, #5362) : sur un
// relevé littéral, chaque sorte de site du corpus avant réparation (VDM `03` marqueurs au-dessus de
// l'en-tête, AA `04` bannière décalée et en-tête soudé en `<br>`, AA `06` rangée vide et `h` hors table,
// LDB `07` glyphes de prose du folio 47, CRB `018` `h` de prose du folio 43) prend sa forme canonique ;
// idempotence ; refus d'écrire — appariement ambigu ou manquant, folio d'ancre ≠ folio relevé (le témoin
// de `--check`), titre du `.md` au glyphe de niveau sans titre relevé (statut, ou familier ADE III `72`),
// glyphe de prose d'un autre niveau, mot ajouté ou retiré ; relevé sans sortie (PDF introuvable) nommé, jamais une exception de parse.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { apparierBandes, infidelite, lireReleve, reparerLivre } from './reparer-schemas-de-progression.mjs'

const vide = { CC: null, CT: null, F: null, E: null, I: null, Ag: null, Dex: null, Int: null, FM: null, Soc: null }
const ancre = (folio) => `<span id="page-${folio + 2}-0" data-folio="${folio}"></span>`
const releve = ({ bandes = [], titresDeNiveau = [], prose = [], echecs = [] }) => ({ bandes, titresDeNiveau, prose, echecs })
const titres = (folio, ...textes) => textes.map((texte, i) => ({ page: folio + 2, folio, texte, niveau: i + 1, glyphe: i === 0 ? 'h' : null }))
const un = (texte, r) => reparerLivre([{ nom: '01 - X.md', texte }], r)

const VDM = [
  `${ancre(38)}Rompus aux propriétés de la matière, les Alchimistes sont des experts.`,
  '',
  "#### SCHÉMA DE PROGRESSION DE L'ALCHIMISTE ORDINAIRE",
  '',
  '|    |    |   | h |   |    | h   | h   |    |     |',
  '|----|----|---|---|---|----|-----|-----|----|-----|',
  '| CC | CT | F | E | I | Ag | Dex | Int | FM | Soc |',
  '',
  '# **Évolution de Carrière**',
  '',
  '#### h **Apprenti Alchimiste – Argent 1**',
  '',
  '#### **Alchimiste ordinaire– Argent 2**',
  '',
  '#### **Maître Alchimiste ordinaire – Argent 3**',
  '',
  '#### **Transmutateur – Or 1**',
].join('\n')
const RELEVE_VDM = releve({
  bandes: [{ page: 40, folio: 38, titre: 'ALCHIMISTE ORDINAIRE', colonnes: { ...vide, E: 'h', I: 2, Ag: 4, Dex: 'h', Int: 'h', FM: 3 } }],
  titresDeNiveau: titres(38, 'Apprenti Alchimiste – Argent 1', 'Alchimiste ordinaire – Argent 2', 'Maître Alchimiste ordinaire – Argent 3', 'Transmutateur – Or 1'),
})

test('VDM 03 : marqueurs imprimés au-dessus de l’en-tête — la table se réécrit en forme canonique, chaque titre prend son glyphe', () => {
  const { ecrits, refus, notes } = un(VDM, RELEVE_VDM)
  assert.deepEqual(refus, [])
  assert.deepEqual(notes, [])
  assert.deepEqual(ecrits.map((e) => e.sites), [[5, 7, 13, 15, 17]])
  assert.deepEqual(ecrits[0].texte.split('\n').slice(4, 7), [
    '| CC | CT | F | E | I | Ag | Dex | Int | FM | Soc |',
    '|----|----|---|---|---|----|-----|-----|----|-----|',
    '|    |    |   | h | ② | ④  | h   | h   | ③  |     |',
  ])
  assert.deepEqual(ecrits[0].texte.split('\n').filter((l) => l.startsWith('#### ') && l.includes('–')), [
    '#### h **Apprenti Alchimiste – Argent 1**',
    '#### ② **Alchimiste ordinaire– Argent 2**',
    '#### ③ **Maître Alchimiste ordinaire – Argent 3**',
    '#### ④ **Transmutateur – Or 1**',
  ])
})

test('idempotente : rejouée sur le texte réparé, elle n’écrit rien', () => {
  const [{ texte }] = un(VDM, RELEVE_VDM).ecrits
  assert.deepEqual(un(texte, RELEVE_VDM), { ecrits: [], refus: [], notes: [], comptes: { bandes: 1, tables: 1, titres: 4, prose: 0 } })
})

test('AA 04 Piquier : bannière décalée d’une colonne et en-tête soudé en `<br>` — dix colonnes, bannière en tête', () => {
  const texte = [
    `${ancre(19)}– Entendu au Vieux Cochon flûtier, à Marienburg`,
    '',
    '|    | SCHÉMA DE PROGRESSION DU PIQUIER            |   |   |  |  |  |  |     |  |  |  |',
    '|----|---------------------------------------------|---|---|--|--|--|--|-----|--|--|--|',
    '| CC | CT<br>F<br>E<br>I<br>Ag<br>Dex<br>Int<br>FM |   |   |  |  |  |  | Soc |  |  |  |',
    '| h  |                                             | h | h |  |  |  |  |     |  |  |  |',
  ].join('\n')
  const { ecrits, refus } = un(texte, releve({ bandes: [{ page: 21, folio: 19, titre: 'PIQUIER', colonnes: { ...vide, CC: 'h', F: 'h', E: 'h', I: 2, FM: 3, Soc: 4 } }] }))
  assert.deepEqual(refus, [])
  assert.deepEqual(ecrits[0].texte.split('\n').slice(2), [
    '| SCHÉMA DE PROGRESSION DU PIQUIER |    |   |   |   |    |     |     |    |     |',
    '|----------------------------------|----|---|---|---|----|-----|-----|----|-----|',
    '| CC                               | CT | F | E | I | Ag | Dex | Int | FM | Soc |',
    '| h                                |    | h | h | ② |    |     |     | ③  | ④   |',
  ])
})

test('AA 06 Prêtre de Myrmidia à `5170b8afbb^` : rangée de marqueurs vide, `h` hors table — la table se réécrit, la ligne des `h` se vide', () => {
  const texte = [
    `${ancre(78)}*Vous prisez l'honneur, l'obéissance et l'excellence martiale et tactique.*`,
    '',
    '| SCHÉMA DE PROGRESSION DU PRÊTRE DE MYRMIDIA |    |   |   |   |    |     |     |    |     |',
    '|---------------------------------------------|----|---|---|---|----|-----|-----|----|-----|',
    '| CC                                          | CT | F | E | I | Ag | Dex | Int | FM | Soc |',
    '|                                             |    |   |   |   |    |     |     |    |     |',
    '',
    'h h h',
    '',
    '## **Évolution de Carrière**',
  ].join('\n')
  const bande = { page: 81, folio: 78, titre: 'PRÊTRE DE MYRMIDIA', colonnes: { ...vide, CC: 'h', F: 4, I: 2, Ag: 3, Int: 'h', Soc: 'h' } }
  const { ecrits, refus } = un(texte, releve({ bandes: [bande] }))
  assert.deepEqual(refus, [])
  assert.deepEqual(ecrits.map((e) => e.sites), [[6, 8]])
  assert.deepEqual(ecrits[0].texte.split('\n').slice(2), [
    '| SCHÉMA DE PROGRESSION DU PRÊTRE DE MYRMIDIA |    |   |   |   |    |     |     |    |     |',
    '|---------------------------------------------|----|---|---|---|----|-----|-----|----|-----|',
    '| CC                                          | CT | F | E | I | Ag | Dex | Int | FM | Soc |',
    '| h                                           |    | ④ |   | ② | ③  |     | h   |    | h   |',
    '',
    '',
    '',
    '## **Évolution de Carrière**',
  ])
})

const LDB = [
  `${ancre(47)}Le Schéma de Progression indique les 10 Caractéristiques de votre Personnage, 3 marquées d'une h, 1 marquée de sur un fond cuivré, 1 marquée avec un sur un fond argenté et la dernière d'un sur un fond or.`,
].join('\n')
const RELEVE_LDB = releve({
  prose: [
    { page: 49, folio: 47, niveau: 1, glyphe: 'h', avant: 'd’une', apres: ',' },
    { page: 49, folio: 47, niveau: 2, glyphe: null, avant: 'de', apres: 'sur' },
    { page: 49, folio: 47, niveau: 3, glyphe: null, avant: 'un', apres: 'sur' },
    { page: 49, folio: 47, niveau: 4, glyphe: null, avant: 'd’un', apres: 'sur' },
  ],
})

test('LDB 07 folio 47 : chaque glyphe de prose se pose entre ses mots ; le `h` déjà posé se vérifie', () => {
  const { ecrits, refus } = un(LDB, RELEVE_LDB)
  assert.deepEqual(refus, [])
  assert.deepEqual(ecrits[0].texte.split('\n'), [
    `${ancre(47)}Le Schéma de Progression indique les 10 Caractéristiques de votre Personnage, 3 marquées d'une h, 1 marquée de ② sur un fond cuivré, 1 marquée avec un ③ sur un fond argenté et la dernière d'un ④ sur un fond or.`,
  ])
})

// CRB `018` l.41, folio 43 : le `h` de prose du Niveau 1, tel que le relevé le rend.
const CRB_PROSE = `${ancre(43)}The Advance Scheme shows your character's ten Characteristics, three marked with h, one marked with ② on a green background.`
const RELEVE_CRB_PROSE = releve({ prose: [{ page: 43, folio: 43, niveau: 1, glyphe: 'h', avant: 'with', apres: ',' }] })

test('CRB 018 folio 43 : le `h` de prose perdu se pose à son mot ; un autre glyphe à sa place est un REFUS nommé', () => {
  const perdu = un(CRB_PROSE.replace('with h,', 'with,'), RELEVE_CRB_PROSE)
  assert.deepEqual([perdu.refus, perdu.ecrits.map((e) => e.texte)], [[], [CRB_PROSE]])
  assert.deepEqual(un(CRB_PROSE, RELEVE_CRB_PROSE).ecrits, [])
  assert.deepEqual(un(CRB_PROSE.replace('with h,', 'with ③,'), RELEVE_CRB_PROSE).refus, ['prose : 01 - X.md:1 porte ③ où le PDF imprime le niveau 1'])
})

// ADE III `72`, les familiers : titres de niveau SANS statut imprimé, lus par `lireTitreEnGras`.
const FAMILIERS = [
  `${ancre(72)}#### **POWER FAMILIAR ADVANCE SCHEME**`,
  '',
  '#### h **Newly Bonded**',
  '',
  '#### ② **Animal Familiar**',
  '',
  '#### ③ **Spirit Companion**',
  '',
  '#### ④ **Witchling**',
].join('\n')
const RELEVE_FAMILIERS = releve({ titresDeNiveau: titres(72, 'Newly Bonded', 'Animal Familiar', 'Spirit Companion', 'Witchling') })
const sans = (r, texte) => ({ ...r, titresDeNiveau: r.titresDeNiveau.filter((t) => t.texte !== texte) })

test('titre du .md au glyphe de niveau que le relevé ne rend pas : REFUS nommé, titre à statut comme titre de familier', () => {
  assert.deepEqual(un(VDM, RELEVE_VDM).refus, [])
  assert.deepEqual(un(VDM, sans(RELEVE_VDM, 'Apprenti Alchimiste – Argent 1')).refus, ['01 - X.md:11 : titre « Apprenti Alchimiste – Argent 1 » au glyphe h sans titre relevé'])
  assert.deepEqual(un(FAMILIERS, RELEVE_FAMILIERS).refus, [])
  assert.deepEqual(un(FAMILIERS, sans(RELEVE_FAMILIERS, 'Spirit Companion')).refus, ['01 - X.md:7 : titre « Spirit Companion » au glyphe ③ sans titre relevé'])
})

test('--check : une bande relevée au folio 39 pour une table ancrée au folio 38 est un REFUS nommé des deux côtés', () => {
  const decale = { ...RELEVE_VDM, bandes: RELEVE_VDM.bandes.map((b) => ({ ...b, folio: 39 })) }
  const { ecrits, refus } = un(VDM, decale)
  assert.ok(ecrits.every((e) => !e.texte.includes('| ② |')))
  assert.deepEqual(refus, [
    'folio 39 : 1 bande(s) relevée(s) [ALCHIMISTE ORDINAIRE] pour 0 table(s) au .md []',
    'folio 38 : 0 bande(s) relevée(s) [] pour 1 table(s) au .md [01 - X.md:5]',
  ])
})

test('appariement : deux bandes pour une table au même folio — refus nommé, aucune paire', () => {
  const schema = { folio: 38, debut: 4, avant: [] }
  const bande = { folio: 38, titre: 'A', colonnes: vide }
  assert.deepEqual(apparierBandes([bande, { ...bande, titre: 'B' }], [{ fichier: '03 - X.md', f: 0, schema }]), {
    paires: [],
    refus: ['folio 38 : 2 bande(s) relevée(s) [A, B] pour 1 table(s) au .md [03 - X.md:5]'],
  })
})

test('fidélité : un mot ajouté, un mot retiré, une ligne hors site changée refusent ; les glyphes de niveau sont libres', () => {
  const avant = 'marquée de sur un fond\nligne voisine'
  assert.equal(infidelite(avant, ['marquée de ② sur un fond', 'ligne voisine'], new Set([1])), null)
  assert.match(infidelite(avant, ['marquée de ② sur un fond cuivré', 'ligne voisine'], new Set([1])), /^mots AJOUTÉS : cuivré×1$/)
  assert.match(infidelite(avant, ['marquée ② sur un fond', 'ligne voisine'], new Set([1])), /^mots RETIRÉS : de×1$/)
  assert.match(infidelite(avant, ['marquée de sur un fond', 'voisine ligne'], new Set([1])), /^l\.2 hors site changée/)
})

test('relevé sans sortie (PDF introuvable) : échec nommé du livre et de ce que le relevé dit, jamais une exception de parse', () => {
  const stderr = "pdf-de : _lib: PDF du livre « livre-sans-pdf » introuvable — chemin tenté : Source/Livre.pdf"
  assert.throws(() => lireReleve('livre-sans-pdf', { status: 1, stdout: '', stderr }), {
    message: `relevé livre-sans-pdf : exit 1, aucun relevé rendu — ${stderr}`,
  })
  assert.deepEqual(lireReleve('x', { status: 1, stdout: '[{"livre":"x","echecs":[1]}]', stderr: '' }), { livre: 'x', echecs: [1] })
})
