import assert from 'node:assert/strict'
import { test } from 'node:test'
import SOMMAIRE from './sommaire.json' with { type: 'json' }
import { chapitresDe, pageDuGuide } from './page.mjs'
import { familiesDuCatalogue, sansSonTitre } from './catalogue.mjs'
import { sectionsDe, sectionsDeLAtlas } from './fiches.mjs'
import { jetDe, tableATirer } from './html.mjs'
import { blocsDuSujet, chapitreDe } from './regles.mjs'
import { convertiEn5e, enFrancais } from './traduction.mjs'

test('les termes de la 5e passent en français, élisions et contractions comprises', () => {
  assert.equal(enFrancais('un **Challenging (+0 SL) Endurance Test** retire 1 *Stunned*'), 'un **Test de Résistance Intermédiaire (+0 DR)** retire 1 *Sonné*')
  assert.equal(enFrancais("l'effet de la Condition"), "l'effet de l’État")
})

test('une règle de supplément convertie en 5e compte en DR', () => {
  assert.equal(convertiEn5e('un malus de −20 au Test'), 'un malus de −2 DR au Test')
  assert.equal(convertiEn5e('−10 en Perception, (+20), puis +20 au Test'), '−1 DR en Perception, (+2 DR), puis +2 DR au Test')
  for (const compte of ['+10 Dégâts', "+10 d'Endurance", 'gagne +10 en Capacité de Combat', '+20 au lancer sur le Tableau']) assert.equal(convertiEn5e(compte), compte)
  assert.equal(convertiEn5e('Vu.\n\n| Arme | Dégâts | Modificateur |\n|---|---|---|\n| Canon | +10 | +10 |'), 'Vu.\n\n| Arme | Dégâts | Modificateur |\n|---|---|---|\n| Canon | +10 | +1 DR |')
  assert.equal(convertiEn5e('| Encombrement | Barque |\n|---|---|\n| Allégement | −10 |'), '| Encombrement | Barque |\n|---|---|\n| Allégement | −10 |')
  assert.equal(convertiEn5e('Sacrifie 1 Point de Blessure, de Destin ou de Résilience. Dépense un Point de Détermination.'), 'Sacrifie 1 Point de Blessure, de Destin. Dépense un Point de Chance.')
})

test('les parties se rangent par rubrique, et un titre ne vit que sous une seule', () => {
  const sous = (titre, id) => ({ id, regle: `#### ${titre}\n\nA. (LDB 14 l.179)` })
  const blocs = blocsDuSujet([sous('Un › A', 'a'), sous('Deux › B', 'b'), sous('Un › C', 'c')], (t) => t)
  assert.deepEqual(blocs.map(({ g, t }) => [g, t]), [['Un', 'A'], ['Un', 'C'], ['Deux', 'B']])
  assert.throws(() => blocsDuSujet([sous('Un › A', 'a'), sous('Deux › A', 'b')], (t) => t), /deux rubriques/)
})

const telle = (t) => t
const section = (regle, id = '4e/x#y') => ({ id, regle: `#### Partie\n\n${regle}` })

test('une règle mal écrite est refusée : hors d’une partie, sans réf, sans page, de deux livres, en anglais, ou en remplaçant une absente', () => {
  const refus = (regle, motif) => assert.throws(() => blocsDuSujet([section(regle)], telle), motif)
  assert.throws(() => chapitreDe('Sans titre. (LDB 14 l.180)', 'x'), /commence par un titre/)
  assert.throws(() => chapitreDe('#### A\n\n- Une puce. (LDB 14 l.180)\nLe texte. (LDB 14 l.180)', 'x'), /une ligne vide sépare/)
  refus('Sans réf.', /ne finit pas par ses réfs/)
  refus('| a | b |\n|---|---|\n| 1 | 2 |', /finit sans ses réfs/)
  refus('B. (LDB 999 l.1)', /n'a pas de page/)
  refus('B. (LDB 14 l.180, AA 09 l.34)', /pas des deux/)
  refus('You must roll with the dice. (LDB 14 l.180)', /en anglais/)
  refus('B. (AA 09 l.34) <!-- remplace: rien -->', /passage absent, rien/)
  refus('B. (AA 09 l.34) <!-- note -->', /balise inconnue/)
})

test('les réfs donnent les éditions et les pages ; un supplément se convertit en 5e', () => {
  const [{ r: [commune, malus, jet] }] = blocsDuSujet([section(`A. (LDB 14 l.179, CRB 036 l.239)

- **−10** : viser. (AA 09 l.36)

Test de Chevaucher Facile (+40). (AA 09 l.128) <!-- 5e -->`)], telle)
  assert.deepEqual([Object.keys(commune.h), commune.l, commune.p], [['4', '5'], undefined, [['4e', 163], ['5e', 168]]])
  assert.deepEqual([malus.l, malus.h[4], malus.h[5]], ['AA', '**−10** : viser.', '**−1 DR** : viser.'])
  assert.deepEqual(Object.keys(jet.h), ['5'])
  assert.match(jet.h[5], /Facile \(\+4 DR\)/)
})

test('les parties de même titre se réunissent, et un passage dit les rangées de table qu’il réécrit', () => {
  const blocs = blocsDuSujet([section('Table : effectTables/oups'), section('B. (AA 09 l.34) <!-- jet: 21-23 98-100 -->', '4e/x#z')], telle)
  assert.equal(blocs.length, 1)
  assert.deepEqual(blocs[0].r[1].j, [[21, 23], [98, 100]])
  assert.throws(() => blocsDuSujet([section('B. (AA 09 l.34) <!-- jet: 21-23 -->')], telle), /donne un jet sans la table/)
})

test('une cellule de jet donne sa fourchette, une cellule de texte aucune', () => {
  assert.deepEqual(['11–20', '1d100 11-20', '96 et plus', '05 ou moins', '00', '≤0', 'tête'].map((c) => { const j = jetDe(c); return j && [j.min, j.max] }), [[11, 20], [11, 20], [96, 9999], [-9999, 5], [100, 100], [-9999, 0], null])
})

test("la 5e lit la règle réécrite et son livre, la 4e garde les siens", () => {
  const morsure = { id: 'morsure', label: 'Morsure', desc: 'Dépense un Avantage.', source: { book: 'LDB', page: 341 } }
  const compendium = { '4e': { traits: [morsure] }, '5e': { traits: [morsure] } }
  const declaration = [{ titre: 'Noms', listes: [{ titre: 'Traits', de: ['traits'], nom: 'Trait' }] }]
  const [[, [[, , [fiche]]]]] = familiesDuCatalogue(compendium, declaration, { traits: { morsure: ['', "Perd l'Élan.", 356] } })
  assert.deepEqual([fiche[3], fiche[4], fiche[8], fiche[9]], ['LDB', 341, 'CRB', 356])
  assert.match(fiche[5], /Avantage/)
  assert.match(fiche[6], /Élan/)
  assert.throws(() => familiesDuCatalogue(compendium, declaration, { traits: { absent: 'X' } }), /traits\/absent/)
})

const fiche = ['# Atlas RAW — X', '## Écrite', '### Règle', '#### Partie', 'A. (LDB 14 l.179)', '### Preuves', 'B.', '## Résumé', 'Le résumé.', '## Sommaire', 'C.'].join('\n\n')
const sections = sectionsDe({ coeur: '4e', domaine: 'x', texte: fiche })
const [ecrite, resume] = sections.map((s) => s.id)
const sommaireDe = (sujet, suite = []) => [{ titre: 'A', moment: 'Avant', sujets: [{ titre: 'B', ...sujet }] }, ...suite]

test('une section de l’Atlas donne sa partie « Règle » seule, et celles de l’outil ne passent pas', () => {
  assert.deepEqual(sections.map((s) => s.regle?.trim()), ['#### Partie\n\nA. (LDB 14 l.179)', undefined])
})

test('chaque section de l’Atlas se lit dans un sujet, ou est dite par lui', () => {
  assert.throws(() => chapitresDe(sections, sommaireDe({ sections: [ecrite, '4e/combat#rien'], dites: [resume] })), /absente de l’Atlas, 4e\/combat#rien/)
  assert.throws(() => chapitresDe(sections, sommaireDe({ sections: [ecrite, resume] })), /sans sa « ### Règle », 4e\/x#résumé/)
  assert.throws(() => chapitresDe(sections, sommaireDe({ sections: [ecrite] })), /ne range pas .*4e\/x#résumé/)
  const [[, [[titre, blocs]]]] = chapitresDe(sections, sommaireDe({ sections: [ecrite], dites: [resume] }))
  assert.deepEqual([titre, blocs.map(({ t }) => t)], ['B', ['Partie']])
  assert.doesNotThrow(() => chapitresDe(sectionsDeLAtlas(), SOMMAIRE))
  assert.throws(() => chapitresDe(sections, [{ titre: 'Perdu', sujets: [] }]), /sans son « moment ».*Perdu/)
})

test('une section se partage entre deux sujets par ses rubriques, et aucune ne se perd', () => {
  const double = sectionsDe({ coeur: '4e', domaine: 'x', texte: ['# Atlas', '## Double', '### Règle', '#### Un › Partie', 'A. (LDB 14 l.179)', '#### Deux › Autre', 'B. (LDB 14 l.179)'].join('\n\n') })
  const lus = (...refs) => chapitresDe(double, [{ titre: 'A', moment: 'Avant', sujets: refs.map((ou, i) => ({ titre: `S${i}`, sections: [ou] })) }])[0][1].map(([, blocs]) => blocs.map(({ t }) => t))
  assert.deepEqual(lus('4e/x#double~Un', '4e/x#double~Deux'), [['Partie'], ['Autre']])
  assert.throws(() => lus('4e/x#double~Un'), /ne range pas, 4e\/x#double~Deux/)
  assert.throws(() => lus('4e/x#double', '4e/x#double~Trois'), /rubrique absente .*~Trois/)
})

test('un renvoi mène à une partie qui existe, une seule fois', () => {
  const lus = (partie) => chapitresDe(sections, sommaireDe({ sections: [ecrite], dites: [resume] }, [{ titre: 'C', moment: 'Avant', renvois: { Nom: partie }, sujets: [] }]))
  assert.deepEqual(lus('B~Partie')[1][2].renvois, [['Nom', 'B', 'Partie']])
  assert.throws(() => lus('B~Absente'), /B~Absente/)
})

test('la page ne porte aucune balise ouverte par ses données', () => {
  assert.doesNotMatch(pageDuGuide('__DONNEES__', { chapitres: [['</script>', [], {}]], familles: [], jour: '2026-01-01' }), /</)
})

test('les livres de base se lisent avant les suppléments et le renvoi à une liste, qui doit exister', () => {
  const chapitre = blocsDuSujet([section('A. (LDB 14 l.179)\n\nB. (AA 09 l.34)\n\nListe : Races'), section('C. (CRB 036 l.239)', '5e/x#y')], telle)
  assert.deepEqual(chapitre[0].r.map((r) => r.v ?? r.h[5] ?? r.h[4]), ['A.', 'C.', 'B.', 'Races'])
  assert.throws(() => pageDuGuide('', { chapitres: [['A', [['B', chapitre]]]], familles: [], jour: '' }), /liste absente du catalogue, Races/)
})

test('une table à tirer garde ses titres', () => {
  const rangees = Array.from({ length: 10 }, (_, i) => [String(i + 1), 'a', 'b'])
  assert.match(tableATirer(rangees, ['1d10', 'Début', 'Fin']), /<tr><th>1d10<\/th>/)
  assert.match(tableATirer(rangees.map((r) => r.slice(0, 2)), ['1d10', 'Début']), /<th>Début<\/th>/)
})

test('une table ne se tire que si son premier titre est celui d’un jet', () => {
  const page = (titre) => blocsDuSujet([section(`| ${titre} | Effet |\n|---|---|\n${Array.from({ length: 10 }, (_, i) => `| ${i + 1} | a |`).join('\n')}\n\n(LDB 14 l.179-184)`)], telle)[0].r[0].h[4]
  assert.match(page('1d10'), /class="tirage"/)
  assert.doesNotMatch(page('Mouvement'), /class="tirage"/)
})

test('en 5e, la version de la 5e remplace l’entrée, et une Race se lit sans note de l’atelier', () => {
  const race = (id, book, extra) => ({ id, label: id, source: { book, page: 24 }, meta: [{ label: 'Destin', value: '2' }], sections: [{ title: 'Talents', layout: 'chips', rows: [{ t: 'chip', label: 'Petit' }, { t: 'nb', text: 'plus tard' }] }], ...extra })
  const especes = [race('nains', 'LDB'), race('gnomes', 'NADJ')]
  const compendium = { '4e': { especes, especesCrb: [] }, '5e': { especes, especesCrb: [race('nains', 'CRB')] } }
  const [[, [[, , lues]]]] = familiesDuCatalogue(compendium, [{ titre: 'Noms', listes: [{ titre: 'Races', de: ['especes'], en5e: 'especesCrb', sans5e: ['Destin'], nom: 'Race' }] }])
  assert.deepEqual(lues.map(([cle, , , , , en4e, en5e]) => [cle, Boolean(en4e), Boolean(en5e)]), [['especes/nains', true, false], ['especes/gnomes', true, true], ['especesCrb/nains', false, true]])
  assert.match(lues[1][5], /Destin/)
  assert.doesNotMatch(lues[1][6], /Destin/)
  assert.doesNotMatch(lues[0][5], /plus tard/)
})

test('une rangée de table ne redit pas son titre', () => {
  assert.equal(sansSonTitre('<p>Voleurs ! : les Personnages perdent un bien.</p>', 'Voleurs !'), '<p>Les Personnages perdent un bien.</p>')
  assert.equal(sansSonTitre('<p><b>Morr</b> — Mort, Rêves.</p>', 'Morr'), '<p>Mort, Rêves.</p>')
  assert.equal(sansSonTitre('<p>Tempête sur le port.</p>', 'Tempête'), '<p>Tempête sur le port.</p>')
})
