import assert from 'node:assert/strict'
import { test } from 'node:test'
import SOMMAIRE from './sommaire.json' with { type: 'json' }
import { chapitresDe, pageDuGuide, passagesDe } from './construire.mjs'
import { familiesDuCatalogue, sansSonTitre } from './catalogue.mjs'
import { blocsDeRegle, pourHumain, sectionsDe, sectionsDeLAtlas } from './fiches.mjs'
import { jetDe, tableATirer } from './html.mjs'
import { blocsDuSujet, chapitreDe } from './regles.mjs'
import { convertiEn5e, enFrancais, motsAnglais } from './traduction.mjs'

test("un bloc de l'agent ne passe pas, une citation annoncée passe", () => {
  const blocs = blocsDeRegle([
    'La règle dit :', '> « On lance 1d10. » — `LDB 18 l.53`', '', '> « Preuve. » — `LDB 18 l.54`', '',
    '**Sources RAW** :', '- `LDB 18 l.53`', '', '### Silence RAW', 'Rien.', '', '### Suite', '- une puce <!-- redite -->',
  ].join('\n'))
  assert.deepEqual(blocs.map(({ genre, marque }) => [genre, marque]), [['texte', null], ['citation', null], ['titre', null], ['puce', 'redite']])
})

test('une réf devient une page, sa glose reste, un renvoi à une fiche disparaît', () => {
  assert.equal(pourHumain('Il recule (de 2 mètres au plus, `LDB 14 l.137`) — aire `combat`.'), 'Il recule (de 2 mètres au plus) ⟦4e p. 163⟧.')
  assert.equal(pourHumain('On frappe (`LDB 14 l.137`, voir [Taille](combat.md#taille)).'), 'On frappe ⟦4e p. 163⟧.')
  assert.equal(pourHumain('On frappe. Le reste vit au topic [Taille](combat.md#taille).'), 'On frappe.')
})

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

test('une section citée au sommaire et absente de l’Atlas arrête la construction', () => {
  assert.throws(() => chapitresDe([], [{ titre: 'A', sujets: [{ titre: 'B', sections: ['4e/combat#rien'] }] }]), /4e\/combat#rien/)
})

test('la page ne porte aucune balise ouverte par ses données', () => {
  const sections = sectionsDe({ coeur: '4e', domaine: 'x', texte: '# Atlas RAW — X\n\n## Règle\n\nUn </script> dans le texte.' })
  assert.doesNotMatch(pageDuGuide('__DONNEES__', { chapitres: chapitresDe(sections, []), familles: [], jour: '2026-01-01' }), /</)
})

test('les parties se rangent par rubrique, et un titre ne vit que sous une seule', () => {
  const sous = (titre, id) => ({ id, regle: `#### ${titre}\n\nA. (LDB 14 l.179)` })
  const blocs = blocsDuSujet([sous('Un › A', 'a'), sous('Deux › B', 'b'), sous('Un › C', 'c')], (t) => t)
  assert.deepEqual(blocs.map(({ g, t }) => [g, t]), [['Un', 'A'], ['Un', 'C'], ['Deux', 'B']])
  assert.throws(() => blocsDuSujet([sous('Un › A', 'a'), sous('Deux › A', 'b')], (t) => t), /deux rubriques/)
})

test("chaque passage du sommaire se lit seul et en français, sur l'Atlas du dépôt", () => {
  const sections = sectionsDeLAtlas()
  assert.ok(chapitresDe(sections, SOMMAIRE).length > SOMMAIRE.length)
  const parId = new Map(sections.map((s) => [s.id, s]))
  const fautes = SOMMAIRE.flatMap(({ sujets }) => sujets).flatMap(({ sections: ids }) => ids.flatMap((entree) => {
    const id = [entree].flat()[0]
    return parId.get(id).regle ? [] : passagesDe(parId.get(id)).filter(({ texte }) => motsAnglais(texte) > 1
      || /`|\]\(|\bSL\b|\baire `|\btopics?\b|\(\s*\)|porté par\.|(?<!\p{L})(?:de|à) les? \**\p{Lu}/u.test(texte)).map(({ texte }) => `${id} : ${texte.slice(0, 200)}`)
  }))
  assert.deepEqual(fautes, [])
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

test('une section qui a sa partie « Règle » ne donne qu’elle', () => {
  const [s] = sectionsDe({ coeur: '4e', domaine: 'x', texte: '# Atlas RAW — X\n\n## Sujet\n\n### Règle\n\n#### Partie\n\nA. (LDB 14 l.179)\n\n### Preuves\n\nPour l’outil.' })
  assert.match(s.regle, /^\s*#### Partie\n\nA\. \(LDB 14 l\.179\)\s*$/)
  assert.deepEqual(s.blocs, [])
})

test('chaque partie « Règle » de l’Atlas se lit, et le sommaire la cite', () => {
  const ecrites = sectionsDeLAtlas().filter((s) => s.regle)
  for (const s of ecrites) assert.ok(chapitreDe(s.regle, s.id).every(({ passages }) => passages.length), s.id)
  const cites = new Set(SOMMAIRE.flatMap(({ sujets }) => sujets).flatMap(({ sections: ids }) => ids.map((e) => [e].flat()[0])))
  assert.deepEqual(ecrites.map((s) => s.id).filter((id) => !cites.has(id)), [])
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

test('un chapitre est écrit en entier : une section sans « Règle » arrête la construction, sauf si le chapitre la dit déjà', () => {
  const sections = sectionsDe({ coeur: '4e', domaine: 'x', texte: '# Atlas RAW — X\n\n## Écrite\n\n### Règle\n\n#### Partie\n\nA. (LDB 14 l.179)\n\n### Preuves\n\nB.\n\n## Résumé\n\nLe résumé.' })
  const [ecrite, resume] = sections.map((s) => s.id)
  const sommaire = (sujet) => [{ titre: 'A', sujets: [{ titre: 'B', ...sujet }] }]
  assert.throws(() => chapitresDe(sections, sommaire({ sections: [ecrite, resume] })), /n'ont pas leur « ### Règle »/)
  const lus = chapitresDe(sections, sommaire({ sections: [ecrite], dites: [resume] }))
  assert.equal(lus.length, 1)
  assert.deepEqual(lus[0][1][0][1], [])
})

test('un renvoi mène à une partie qui existe, une seule fois', () => {
  const sections = sectionsDe({ coeur: '4e', domaine: 'x', texte: '# Atlas RAW — X\n\n## Écrite\n\n### Règle\n\n#### Partie\n\nA. (LDB 14 l.179)\n\n### Preuves\n\nB.' })
  const sommaire = (partie) => [{ titre: 'A', sujets: [{ titre: 'B', sections: [sections[0].id] }] }, { titre: 'C', renvois: { Nom: partie }, sujets: [] }]
  assert.deepEqual(chapitresDe(sections, sommaire('B~Partie'))[1][2].renvois, [['Nom', 'B', 'Partie']])
  assert.throws(() => chapitresDe(sections, sommaire('B~Absente')), /B~Absente/)
})

test('les livres de base se lisent avant les suppléments et le renvoi à une liste, qui doit exister', () => {
  const chapitre = blocsDuSujet([section('A. (LDB 14 l.179)\n\nB. (AA 09 l.34)\n\nListe : Races'), section('C. (CRB 036 l.239)', '5e/x#y')], telle)
  assert.deepEqual(chapitre[0].r.map((r) => r.v ?? r.h[5] ?? r.h[4]), ['A.', 'C.', 'B.', 'Races'])
  assert.throws(() => pageDuGuide('', { chapitres: [['A', [['B', [], chapitre]]]], familles: [], jour: '' }), /liste absente du catalogue, Races/)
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
