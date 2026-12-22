// Banc de la RÉPARATION des schémas de progression (`reparer-schemas-de-progression.mjs`, #5362) : sur un
// relevé littéral, chaque sorte de site du corpus avant réparation (VDM `03` marqueurs au-dessus de
// l'en-tête, AA `04` bannière décalée et en-tête soudé en `<br>`, AA `06` rangée vide et `h` hors table,
// LDB `07` glyphes de prose du folio 47, CRB `018` `h` de prose du folio 43) prend sa forme canonique ;
// idempotence ; refus d'écrire — appariement ambigu ou manquant, folio d'ancre ≠ folio relevé (le témoin
// de `--check`), titre du `.md` au glyphe de niveau sans titre relevé (statut, ou familier ADE III `72`),
// glyphe de prose d'un autre niveau, mot ajouté ou retiré ; relevé sans sortie (PDF introuvable) nommé, jamais une exception de parse.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { defautDeSchema, tablesDeSchema } from './lib/schema-de-progression.mjs'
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
  assert.deepEqual(apparierBandes([bande, { ...bande, titre: 'B' }], [{ fichier: '03 - X.md', f: 0, schema }], new Map()), {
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
  const stderr = "pdf-de : _lib: PDF du livre « livre-sans-pdf » introuvable"
  assert.throws(() => lireReleve('livre-sans-pdf', { status: 1, stdout: '', stderr }), {
    message: `relevé livre-sans-pdf : exit 1, aucun relevé rendu — ${stderr}`,
  })
  assert.deepEqual(lireReleve('x', { status: 1, stdout: '[{"livre":"x","echecs":[1]}]', stderr: '' }), { livre: 'x', echecs: [1] })
})

/** Un texte fabriqué : un schéma VO aux marqueurs perdus, puis deux titres sans glyphe. */
const VO = [
  `${ancre(12)}**ARPENTEUR ADVANCE SCHEME**`, '',
  '| WS | BS | S | T | I | Ag | Dex | Int | WP | Fel |', '|----|----|---|---|---|----|-----|-----|----|-----|', '|    |    |   |   |   |    |     |     |    |     |', '',
  '#### **Géomètre — Gold 2**', '', '#### **Grand Géomètre — Gold 5**',
].join('\n')

test('cinq échelons : une Carrière ouverte au niveau 3 s’écrit avec `⑤`, table et titre, et sa table est canonique', () => {
  const { ecrits, refus } = un(VO, releve({
    bandes: [{ page: 14, folio: 12, titre: 'ARPENTEUR', colonnes: { ...vide, CC: 3, I: 4, Ag: 5, Dex: 3, Int: 3, FM: 3, Soc: 3 } }],
    titresDeNiveau: [{ folio: 12, texte: 'Géomètre — Gold 2', niveau: 3, glyphe: null }, { folio: 12, texte: 'Grand Géomètre — Gold 5', niveau: 5, glyphe: null }],
  }))
  assert.deepEqual(refus, [])
  const lignes = ecrits[0].texte.split('\n')
  assert.deepEqual([lignes[4], lignes[6], lignes[8]], ['| ③  |    |   |   | ④ | ⑤  | ③   | ③   | ③  | ③   |', '#### ③ **Géomètre — Gold 2**', '#### ⑤ **Grand Géomètre — Gold 5**'])
  assert.deepEqual(tablesDeSchema(ecrits[0].texte).map((t) => defautDeSchema(t.table)), [null])
})

test('compositions : quatre niveaux, cinq, ou ouverte au niveau 3 ; toute autre est un défaut nommé', () => {
  const defaut = (rangee) => defautDeSchema(tablesDeSchema([...VO.split('\n').slice(2, 4), rangee].join('\n'))[0].table)
  assert.equal(defaut('| h | h | h | ② | ③ | ④ | | | | |'), null)
  assert.equal(defaut('| h | h | h | ② | ③ | ④ | ⑤ | | | |'), null)
  assert.match(defaut('| h | h | h | ② | ③ | ⑤ | | | | |'), /^marqueurs N1×3 ②×1 ③×1 ④×0 ⑤×1 hors des compositions/)
  assert.match(defaut('| ③ | ③ | ③ | ③ | ④ | ⑤ | | | | |'), /③×4/)
})

// TRACES (#7482) : ce que l'extraction laisse d'un schéma sans table, sur des Carrières FABRIQUÉES.
const EN_TETES_VO = 'WS BS S T I Ag Dex Int WP Fel'
const TABLE_VO = ['| WS | BS | S | T | I | Ag | Dex | Int | WP | Fel |', '|----|----|---|---|---|----|-----|-----|----|-----|', '| h  | ③  | ② | h | ④ |    |     |     | h  |     |']
const bandeVo = (titre, page = 14) => ({ page, folio: page, titre, colonnes: { ...vide, CC: 'h', CT: 3, F: 2, E: 'h', I: 4, FM: 'h' } })

/** Le texte où la bande d'ARPENTEUR est posée, sans refus, et que la réparation rejouée ne change plus. */
function pose(lignes, r = releve({ bandes: [bandeVo('ARPENTEUR')] })) {
  const { ecrits, refus } = un(['## **ARPENTEUR**', '', ...lignes].join('\n'), r)
  assert.deepEqual(refus, [])
  assert.deepEqual([un(ecrits[0].texte, r).ecrits, un(ecrits[0].texte, r).refus], [[], []])
  return ecrits[0].texte.split('\n').slice(2)
}

test('trace à plat : en-têtes seuls, légende sur la même ligne, `h` à la suite ou à la ligne, intertitre soudé', () => {
  const LEGENDE = '#### **ARPENTEUR ADVANCE SCHEME**'
  assert.deepEqual(pose([LEGENDE, '', `#### **${EN_TETES_VO}**`, '', 'Suite.']), [LEGENDE, '', ...TABLE_VO, '', 'Suite.'])
  assert.deepEqual(pose([`#### **ARPENTEUR ADVANCE SCHEME ${EN_TETES_VO}** h h h **Career Path**`]), [LEGENDE, '', ...TABLE_VO, '', '**Career Path**'])
  assert.deepEqual(pose([`**${EN_TETES_VO}**`, '', 'h h h', '', 'Suite.']), [...TABLE_VO, '', 'Suite.'])
})

test('trace en table : en-têtes répartis sur deux rangées ; Carrière entière versée dans la table, dépliée en paragraphes', () => {
  assert.deepEqual(pose(['| WS BS | S | T | I | Ag | Dex | Int | WP |  |', '|---|---|---|---|---|---|---|---|---|', '|  |  |  |  |  |  |  |  | Fel |', '| h |  | h |  |  |  |  | h |  |']), TABLE_VO)
  const entiere = pose([
    '|  | ARPENTEUR ADVANCE SCHEME |  |', '|---|---|---|', '|  | WS BS | S T I Ag Dex Int WP Fel |', '|  | h | h h |', '| Career Path |  |  |',
    '| h Apprenti — Brass 1 |  |  |', '| Skills: Calme, Marche |  |  |', '| (Rapide) Trappings: Corde |  |  |',
  ], releve({ bandes: [bandeVo('ARPENTEUR')], titresDeNiveau: [{ page: 14, folio: 14, texte: 'Apprenti — Brass 1', niveau: 1, glyphe: 'h' }] }))
  assert.deepEqual(entiere, ['#### **ARPENTEUR ADVANCE SCHEME**', '', ...TABLE_VO, '', '#### **Career Path**', '', '#### h **Apprenti — Brass 1**', '', '**Skills:** Calme, Marche (Rapide)', '', '**Trappings:** Corde'])
})

test('trace : la Carrière décide, jamais l’ordre ; titre introuvable, deux candidates, autre folio, profil chiffré → refus, texte intact', () => {
  const carriere = (nom) => [`## **${nom}**`, '', `**${EN_TETES_VO}**`, '']
  const autre = { ...bandeVo('SCRIBE', 15), colonnes: { ...vide, CC: 2, CT: 'h', F: 3, E: 'h', I: 4, FM: 'h' } }
  const { ecrits } = un([...carriere('SCRIBE'), ...carriere('ARPENTEUR')].join('\n'), releve({ bandes: [bandeVo('ARPENTEUR'), autre] }))
  assert.deepEqual(ecrits[0].texte.split('\n').filter((l) => /[②③④]/.test(l)), ['| ②  | h  | ③ | h | ④ |    |     |     | h  |     |', TABLE_VO[2]])
  const refuse = (texte) => {
    const r = un(texte, releve({ bandes: [bandeVo('ARPENTEUR')] }))
    assert.deepEqual(r.ecrits, [])
    return r.refus[0]
  }
  assert.match(refuse(carriere('SCRIBE').join('\n')), /^folio 14 : 1 bande\(s\) relevée\(s\) \[ARPENTEUR\] pour 0 table/)
  assert.match(refuse([...carriere('ARPENTEUR'), ...carriere('ARPENTEUR')].join('\n')), /^trace de schéma « ARPENTEUR » \(folio 14\) : 2 candidate\(s\) pour 1 bande\(s\) \[01 - X\.md:3, 01 - X\.md:7\]$/)
  assert.match(refuse(`${ancre(9)}Prose.\n\n${carriere('ARPENTEUR').join('\n')}`), /01 - X\.md:5 est au folio 9$/)
  assert.match(refuse(`## **ARPENTEUR**\n\n**${EN_TETES_VO}** 30 31 32 33 34 35 36 37 38 39`), /pour 0 table/)
})

test('`.md` sans ancre : une Carrière sans titre peut être la vraie → refus nommé ; légende, bannière, folio ou titre l’écartent', () => {
  const scribe = { ...bandeVo('SCRIBE', 15), colonnes: { ...vide, CC: 2, CT: 'h', F: 3, E: 'h', I: 4, FM: 'h' } }
  const r = releve({ bandes: [bandeVo('ARPENTEUR'), scribe] })
  const vide10 = [TABLE_VO[0], TABLE_VO[1], '|    |    |   |   |   |    |     |     |    |     |']
  const joue = (...lignes) => {
    const { ecrits, refus } = un(['## **ARPENTEUR**', '', ...lignes].join('\n'), r)
    return { marques: ecrits.flatMap((e) => e.texte.split('\n').filter((l) => /[②③④]/.test(l))), refus }
  }
  const sansTable = 'folio 15 : 1 bande(s) relevée(s) [SCRIBE] pour 0 table(s) au .md []'
  const trace = joue(`**${EN_TETES_VO}**`)
  assert.deepEqual(trace.marques, [])
  assert.equal(trace.refus[0], 'schéma « ARPENTEUR » (folio 14) : 01 - X.md:3 peut être celui de [SCRIBE], sans titre au .md')
  assert.deepEqual(joue(...vide10), { marques: [], refus: ['schéma « ARPENTEUR » (folio 14) : 01 - X.md:3 peut être celui de [SCRIBE], sans titre au .md', sansTable] })
  const banniere = ['| ARPENTEUR ADVANCE SCHEME |  |  |  |  |  |  |  |  |  |', TABLE_VO[1], TABLE_VO[0], vide10[2]]
  for (const lignes of [[`#### **ARPENTEUR ADVANCE SCHEME ${EN_TETES_VO}**`], ['#### **ARPENTEUR ADVANCE SCHEME**', '', ...vide10], banniere, [`${ancre(14)}**${EN_TETES_VO}**`], [`**${EN_TETES_VO}**`, '', '## **SCRIBE**'], [...vide10, '', '## **SCRIBE**']])
    assert.deepEqual([joue(...lignes).marques.length, joue(...lignes).refus], [1, [sansTable]], lignes[0])
  // GARDE, titrée entre les deux, borne le doute : lui seul peut porter la trace de SCRIBE.
  const trois = un(['ARPENTEUR', 'GARDE'].flatMap((nom) => [`## **${nom}**`, '', `**${EN_TETES_VO}**`, '']).join('\n'), releve({ bandes: [bandeVo('ARPENTEUR'), bandeVo('GARDE', 15), { ...scribe, page: 16, folio: 16 }] }))
  assert.deepEqual(trois.ecrits[0].texte.split('\n').filter((l) => /[②③④]/.test(l)), [TABLE_VO[2]])
  assert.match(trois.refus[0], /^schéma « GARDE » \(folio 15\) : 01 - X\.md:7 peut être celui de \[SCRIBE\]/)
})

test('titre relevé absent du `.md` : un homonyme d’un autre folio ne prend pas son glyphe', () => {
  const t = (niveau, folio) => ({ page: folio, folio, texte: 'Prêtre — Silver 1', niveau, glyphe: niveau === 1 ? 'h' : null })
  const { ecrits, refus } = un(`${ancre(10)}Prose.\n\n${ancre(50)}Prose.\n\n#### **Prêtre — Silver 1**`, releve({ titresDeNiveau: [t(2, 10), t(1, 50)] }))
  assert.equal(ecrits[0].texte.split('\n').at(-1), '#### h **Prêtre — Silver 1**')
  assert.deepEqual(refus, ['titre relevé « Prêtre — Silver 1 » (niveau 2, folio 10) introuvable au .md après le début du livre'])
})

test('un refus laisse son site et n’en retient pas d’autre ; un échec du relevé retient sa page', () => {
  const texte = ['## **ARPENTEUR**', '', `**${EN_TETES_VO}**`, '', '#### **Apprenti — Brass 1**'].join('\n')
  const t = (titre, niveau) => ({ page: 14, folio: 14, texte: titre, niveau, glyphe: niveau === 1 ? 'h' : null })
  const r = releve({ bandes: [bandeVo('ARPENTEUR')], titresDeNiveau: [t('Perdu — Brass 0', 1), t('Apprenti — Brass 1', 1)] })
  const vu = un(texte, r)
  assert.match(vu.refus.join(), /^titre relevé « Perdu — Brass 0 » [^,]*, folio 14\) introuvable/)
  assert.deepEqual(vu.ecrits[0].texte.split('\n').slice(2), [...TABLE_VO, '', '#### h **Apprenti — Brass 1**'])
  assert.deepEqual(un(texte, { ...r, echecs: [{ page: 14, folio: 14, y: 0, motif: 'x', candidats: [] }] }).ecrits, [])
})
