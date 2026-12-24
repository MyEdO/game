import assert from 'node:assert/strict'
import { test } from 'node:test'
import SOMMAIRE from './sommaire.json' with { type: 'json' }
import { chapitresDe, pageDuGuide } from './page.mjs'
import { listesDuCatalogue, sansSonTitre } from './catalogue.mjs'
import { lecteurDesDonnees } from './donnees.mjs'
import { sectionsDe, sectionsDeLAtlas } from './fiches.mjs'
import { jetDe, tableATirer } from './html.mjs'
import { blocsDuSujet, chapitreDe } from './regles.mjs'
import { convertiEn5e, traducteurDe } from './traduction.mjs'
import { violationsDuLecteur } from '../../source/porteDuSource.mjs'
import { livreDuSigle } from '../../raw/_lib.mjs'

/** Trois chapitres forgés, réduits à l'ancre de leur page. */
const CHAPITRES = Object.entries({ LDB: ['14 - X.md', 163], CRB: ['036 - X.md', 168], AA: ['09 - X.md', 128] })
  .map(([sigle, [fichier, folio]]) => [livreDuSigle(sigle).id, [{ fichier, texte: `<span data-folio="${folio}"></span>` }]])
const LIVRES = { textes: (id) => new Map(CHAPITRES).get(id) ?? [] }
const DONNEES = { table: (rangees) => rangees, noms: (texte) => texte }
const blocsLus = (sections, phrase, donnees = DONNEES) => blocsDuSujet(sections, phrase, LIVRES, donnees)
const chapitresLus = (sections, sommaire) => chapitresDe(sections, sommaire, LIVRES, DONNEES)

test('les termes de la 5e passent en français, élisions et contractions comprises', () => {
  const enFrancais = traducteurDe({ Stunned: 'Sonné' })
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
  const blocs = blocsLus([sous('Un › A', 'a'), sous('Deux › B', 'b'), sous('Un › C', 'c')], (t) => t)
  assert.deepEqual(blocs.map(({ g, t }) => [g, t]), [['Un', 'A'], ['Un', 'C'], ['Deux', 'B']])
  assert.throws(() => blocsLus([sous('Un › A', 'a'), sous('Deux › A', 'b')], (t) => t), /deux rubriques/)
})

const telle = (t) => t
const section = (regle, id = '4e/x#y', titre = 'Partie') => ({ id, regle: `#### ${titre}\n\n${regle}` })

test('une règle mal écrite est refusée : hors d’une partie, sans réf, sans page, de deux livres, en anglais, ou en remplaçant une absente', () => {
  const refus = (regle, motif) => assert.throws(() => blocsLus([section(regle)], telle), motif)
  assert.throws(() => chapitreDe('Sans titre. (LDB 14 l.180)', 'x', LIVRES), /commence par un titre/)
  assert.throws(() => chapitreDe('#### A\n\n- Une puce. (LDB 14 l.180)\nLe texte. (LDB 14 l.180)', 'x', LIVRES), /une ligne vide sépare/)
  refus('Sans réf.', /ne finit pas par ses réfs/)
  refus('| a | b |\n|---|---|\n| 1 | 2 |', /finit sans ses réfs/)
  refus('B. (LDB 999 l.1)', /n'a pas de page/)
  refus('B. (LDB 14 l.180, AA 09 l.34)', /pas des deux/)
  refus('You must roll with the dice. (LDB 14 l.180)', /en anglais/)
  refus('B. (AA 09 l.34) <!-- remplace: rien -->', /passage absent, rien/)
  refus('B. (AA 09 l.34) <!-- note -->', /balise inconnue/)
})

test('les réfs donnent les éditions et les pages ; un supplément se convertit en 5e', () => {
  const [{ r: [commune, malus, jet] }] = blocsLus([section(`A. (LDB 14 l.179, CRB 036 l.239)

- **−10** : viser. (AA 09 l.36)

Test de Chevaucher Facile (+40). (AA 09 l.128) <!-- 5e -->`)], telle)
  assert.deepEqual([Object.keys(commune.h), commune.l, commune.p], [['4', '5'], undefined, [['4e', 163], ['5e', 168]]])
  assert.deepEqual([malus.l, malus.h[4], malus.h[5]], ['AA', '**−10** : viser.', '**−1 DR** : viser.'])
  assert.deepEqual(Object.keys(jet.h), ['5'])
  assert.match(jet.h[5], /Facile \(\+4 DR\)/)
})

test('les parties de même titre se réunissent, et un passage dit les rangées de table qu’il réécrit', () => {
  const blocs = blocsLus([section('Table : effectTables/oups'), section('B. (AA 09 l.34) <!-- jet: 21-23 98-100 -->', '4e/x#z')], telle)
  assert.equal(blocs.length, 1)
  assert.deepEqual(blocs[0].r[1].j, [[21, 23], [98, 100]])
  assert.throws(() => blocsLus([section('B. (AA 09 l.34) <!-- jet: 21-23 -->')], telle), /donne un jet sans la table/)
})

test('une cellule de jet donne sa fourchette, une cellule de texte aucune', () => {
  assert.deepEqual(['11–20', '1d100 11-20', '96 et plus', '05 ou moins', '00', '≤0', 'tête'].map((c) => { const j = jetDe(c); return j && [j.min, j.max] }), [[11, 20], [11, 20], [96, 9999], [-9999, 5], [100, 100], [-9999, 0], null])
})

test("la 5e lit la règle réécrite et son livre, la 4e garde les siens", () => {
  const morsure = { id: 'morsure', label: 'Morsure', desc: 'Dépense un Avantage.', source: { book: 'LDB', page: 341 } }
  const compendium = { '4e': { traits: [morsure] }, '5e': { traits: [morsure] } }
  const declaration = [{ titre: 'Traits', de: ['traits'], nom: 'Trait' }]
  const [[, , [fiche]]] = listesDuCatalogue(compendium, declaration, { traits: { morsure: ['', "Perd l'Élan.", 356] } })
  assert.deepEqual([fiche[3], fiche[4], fiche[8], fiche[9]], ['LDB', 341, 'CRB', 356])
  assert.match(fiche[5], /Avantage/)
  assert.match(fiche[6], /Élan/)
  assert.throws(() => listesDuCatalogue(compendium, declaration, { traits: { absent: 'X' } }), /traits\/absent/)
})

const fiche = ['# Atlas RAW — X', '## Écrite', '### Règle', '#### Partie', 'A. (LDB 14 l.179)', '### Preuves', 'B.', '## Résumé', 'Le résumé.', '## Sommaire', 'C.'].join('\n\n')
const sections = sectionsDe({ coeur: '4e', domaine: 'x', texte: fiche })
const [ecrite, resume] = sections.map((s) => s.id)
const sommaireDe = (sujet, suite = []) => [{ titre: 'A', sujets: [{ titre: 'B', ...sujet }] }, ...suite]

test('une section de l’Atlas donne sa partie « Règle » seule, et celles de l’outil ne passent pas', () => {
  assert.deepEqual(sections.map((s) => s.regle?.trim()), ['#### Partie\n\nA. (LDB 14 l.179)', undefined])
})

test('chaque section de l’Atlas se lit dans un sujet, ou est dite par lui', () => {
  assert.throws(() => chapitresLus(sections, sommaireDe({ sections: [ecrite, '4e/combat#rien'], dites: [resume] })), /absente de l’Atlas, 4e\/combat#rien/)
  assert.throws(() => chapitresLus(sections, sommaireDe({ sections: [ecrite, resume] })), /sans sa « ### Règle », 4e\/x#résumé/)
  assert.throws(() => chapitresLus(sections, sommaireDe({ sections: [ecrite] })), /ne range pas .*4e\/x#résumé/)
  const [[, [[titre, blocs]]]] = chapitresLus(sections, sommaireDe({ sections: [ecrite], dites: [resume] }))
  assert.deepEqual([titre, blocs.map(({ t }) => t)], ['B', ['Partie']])
  assert.deepEqual(violationsDuLecteur((lecteur) => (chapitresDe(sectionsDeLAtlas(), SOMMAIRE, lecteur, DONNEES), [])), [])
})

test('une section se partage entre deux sujets par ses rubriques, et aucune ne se perd', () => {
  const double = sectionsDe({ coeur: '4e', domaine: 'x', texte: ['# Atlas', '## Double', '### Règle', '#### Un › Partie', 'A. (LDB 14 l.179)', '#### Deux › Autre', 'B. (LDB 14 l.179)'].join('\n\n') })
  const lus = (...refs) => chapitresLus(double, [{ titre: 'A', sujets: refs.map((ou, i) => ({ titre: `S${i}`, sections: [ou] })) }])[0][1].map(([, blocs]) => blocs.map(({ t }) => t))
  assert.deepEqual(lus('4e/x#double~Un', '4e/x#double~Deux'), [['Partie'], ['Autre']])
  assert.throws(() => lus('4e/x#double~Un'), /ne range pas, 4e\/x#double~Deux/)
  assert.throws(() => lus('4e/x#double', '4e/x#double~Trois'), /rubrique absente .*~Trois/)
})

test('un renvoi mène à un sujet ou à une partie qui existe, et à chacun une seule fois', () => {
  const lus = (...ou) => chapitresLus(sections, sommaireDe({ sections: [ecrite], dites: [resume] }, [{ titre: 'C', sujets: [{ titre: 'D', sections: [], renvois: { Rubrique: Object.fromEntries(ou.map((o, i) => [`Nom ${i}`, o])) } }] }]))
  assert.deepEqual(lus('B~Partie', 'B')[1][1][0][2], [['Rubrique', [['Nom 0', 'B', 'Partie'], ['Nom 1', 'B']]]])
  assert.throws(() => lus('B~Absente'), /B~Absente/)
  assert.throws(() => lus('B', 'B'), /au même endroit, B/)
})

test('une section n’est rangée que dans un sujet, et « voir » y mène', () => {
  const autour = (sujet) => sommaireDe({ sections: [ecrite], dites: [resume] }, [{ titre: 'C', sujets: [{ titre: 'D', sections: [], ...sujet }] }])
  assert.throws(() => chapitresLus(sections, autour({ sections: [ecrite] })), /deux sujets .*4e\/x#écrite/)
  assert.deepEqual(chapitresLus(sections, autour({ voir: ['B', 'B~Partie'] }))[1][1][0][2], [['Voir aussi', [['B', 'B'], ['Partie', 'B', 'Partie']]]])
  assert.throws(() => chapitresLus(sections, autour({ voir: ['B~Absente'] })), /B~Absente/)
})

test('« = » lit nos données, et une valeur qu’elles savent ne se recopie pas', () => {
  const masse = { id: 'masse', label: 'Masse', source: { book: 'LDB', page: 1 }, meta: [{ label: 'Enc', value: '3' }], sections: [{ title: 'Atouts', rows: [{ t: 'ref', category: 'qualities', id: 'solide', show: 'Solide' }] }] }
  const donnees = lecteurDesDonnees({ '4e': { trappings: [masse] }, '5e': { trappings: [masse] } })
  const lue = (enc, atouts) => blocsLus([section(`| Arme | Enc. | Atouts | Note |\n|---|---|---|---|\n| Masse | ${enc} | ${atouts} | b |\n\n(LDB 14 l.179)`)], (t) => t, donnees)[0].r[0].h[4]
  assert.match(lue('=', '= et lourde'), /<td>\*Masse\*<\/td><td>3<\/td><td>Solide et lourde<\/td><td>b<\/td>/)
  assert.throws(() => lue('3', '='), /« Masse », « Enc\. » est dans nos données \(3\)/)
  assert.throws(() => blocsLus([section('| Arme | Prix |\n|---|---|\n| Masse | = |\n\n(LDB 14 l.179)')], (t) => t, donnees), /n'a pas de « Prix »/)
})

test('« **Miracles :** = » lit les noms que le livre cité donne à cette entrée', () => {
  const miracle = (id, book) => ({ id, label: id, source: { book } })
  const morr = { id: 'morr', label: 'Morr', source: { book: 'LDB' }, sections: [{ title: 'Miracles', rows: ['A', 'B'].map((id) => ({ t: 'ref', category: 'spells', id, show: id })) }] }
  const compendium = { gods: [morr], spells: [miracle('A', 'LDB'), miracle('B', 'AA')] }
  const donnees = lecteurDesDonnees({ '4e': compendium, '5e': compendium })
  const lus = (texte) => blocsLus([section(texte, '4e/x#y', 'Morr, dieu des morts')], (t) => t, donnees)[0].r.map((r) => r.h[4])
  assert.deepEqual(lus('**Miracles :** =. (LDB 14 l.179)\n\n**Autres Miracles :** =, chers. (AA 09 l.34)'), ['**Miracles :** *A*.', '**Autres Miracles :** *B*, chers.'])
  assert.throws(() => lus('**Miracles :** *A*. (LDB 14 l.179)'), /est dans nos données \(\*A\*\)/)
  assert.throws(() => lus('**Domaines :** =. (LDB 14 l.179)'), /n'est pas dans nos données/)
})

test('la page ne porte aucune balise ouverte par ses données', () => {
  assert.doesNotMatch(pageDuGuide('__DONNEES__', { chapitres: [['</script>', [], []]], listes: [], jour: '2026-01-01' }), /</)
})

test('les livres de base se lisent avant les suppléments', () => {
  const chapitre = blocsLus([section('A. (LDB 14 l.179)\n\nB. (AA 09 l.34)'), section('C. (CRB 036 l.239)', '5e/x#y')], telle)
  assert.deepEqual(chapitre[0].r.map((r) => r.h[5] ?? r.h[4]), ['A.', 'C.', 'B.'])
})

test('chaque chose n’a qu’une place', () => {
  const refus = (chapitres, listes, motif) => assert.throws(() => pageDuGuide('', { chapitres, listes, jour: '' }), motif)
  const dieux = ['Dieux', 'Dieu', [], false], lue = ['États', 'État', [], true]
  const ouvre = ['Tous', [['Morr', [], [], 'Dieux']], []]
  pageDuGuide('', { chapitres: [['Les prières', [], ['Dieux']], ['Les États', [], []]], listes: [dieux, lue], jour: '' })
  pageDuGuide('', { chapitres: [ouvre], listes: [dieux], jour: '' })
  refus([['Les prières', [], []]], [dieux], /que rien n’ouvre, Dieux/)
  refus([ouvre], [], /absente du catalogue.*Dieux/)
  refus([['Les prières', [], ['États']]], [lue], /déjà lue, États/)
  refus([ouvre, ['Les prières', [], ['Dieux']]], [dieux], /ouverte deux fois, Dieux/)
  refus([['Les Races', [], []], ['Le personnage', [['Races', [], []]], []]], [], /même nom, Les Races/)
})

test('une table à tirer garde ses titres', () => {
  const rangees = Array.from({ length: 10 }, (_, i) => [String(i + 1), 'a', 'b'])
  assert.match(tableATirer(rangees, ['1d10', 'Début', 'Fin']), /<tr><th>1d10<\/th>/)
  assert.match(tableATirer(rangees.map((r) => r.slice(0, 2)), ['1d10', 'Début']), /<th>Début<\/th>/)
})

test('une table ne se tire que si son premier titre est celui d’un jet', () => {
  const page = (titre) => blocsLus([section(`| ${titre} | Effet |\n|---|---|\n${Array.from({ length: 10 }, (_, i) => `| ${i + 1} | a |`).join('\n')}\n\n(LDB 14 l.179-184)`)], telle)[0].r[0].h[4]
  assert.match(page('1d10'), /class="tirage"/)
  assert.doesNotMatch(page('Mouvement'), /class="tirage"/)
})

test('en 5e, la version de la 5e remplace l’entrée, et une Race se lit sans note de l’atelier', () => {
  const race = (id, book, extra) => ({ id, label: id, source: { book, page: 24 }, meta: [{ label: 'Destin', value: '2' }], sections: [{ title: 'Talents', layout: 'chips', rows: [{ t: 'chip', label: 'Petit' }, { t: 'nb', text: 'plus tard' }] }], ...extra })
  const especes = [race('nains', 'LDB'), race('gnomes', 'NADJ')]
  const compendium = { '4e': { especes, especesCrb: [] }, '5e': { especes, especesCrb: [race('nains', 'CRB')] } }
  const [[, , lues]] = listesDuCatalogue(compendium, [{ titre: 'Races', de: ['especes'], en5e: 'especesCrb', sans5e: ['Destin'], nom: 'Race' }])
  assert.deepEqual(lues.map(([cle, , , , , en4e, en5e]) => [cle, Boolean(en4e), Boolean(en5e)]), [['especes/nains', true, false], ['especes/gnomes', true, true], ['especesCrb/nains', false, true]])
  assert.match(lues[1][5], /Destin/)
  assert.doesNotMatch(lues[1][6], /Destin/)
  assert.doesNotMatch(lues[0][5], /plus tard/)
})

test('un livre sans pages, que l’atelier a dérivé, n’entre pas au guide', () => {
  const morr = (id, book) => ({ id, label: id, source: { book }, desc: 'Un dieu.' })
  const compendium = { '4e': { gods: [morr('morr', 'LDB'), morr('gork', 'PDB')] }, '5e': { gods: [] } }
  const [[, , fiches]] = listesDuCatalogue(compendium, [{ titre: 'Dieux', de: ['gods'], nom: 'Dieu' }])
  assert.deepEqual(fiches.map(([cle]) => cle), ['gods/morr'])
})

test('une rangée de table ne redit pas son titre', () => {
  assert.equal(sansSonTitre('<p>Voleurs ! : les Personnages perdent un bien.</p>', 'Voleurs !'), '<p>Les Personnages perdent un bien.</p>')
  assert.equal(sansSonTitre('<p><b>Morr</b> — Mort, Rêves.</p>', 'Morr'), '<p>Mort, Rêves.</p>')
  assert.equal(sansSonTitre('<p>Tempête sur le port.</p>', 'Tempête'), '<p>Tempête sur le port.</p>')
})
