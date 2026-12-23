import assert from 'node:assert/strict'
import { test } from 'node:test'
import SOMMAIRE from './sommaire.json' with { type: 'json' }
import { chapitresDe, pageDuGuide, passagesDe } from './construire.mjs'
import { familiesDuCatalogue } from './catalogue.mjs'
import { blocsDeRegle, pourHumain, sectionsDe, sectionsDeLAtlas } from './fiches.mjs'
import { jetDe } from './html.mjs'
import { blocsDuSujet, FICHIER, presentationDe, sujetsDeRegles } from './regles.mjs'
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
})

test('une section citée au sommaire et absente de l’Atlas arrête la construction', () => {
  assert.throws(() => chapitresDe([], [{ titre: 'A', sujets: [{ titre: 'B', sections: ['4e/combat#rien'] }] }]), /4e\/combat#rien/)
})

test('la page ne porte aucune balise ouverte par ses données', () => {
  const sections = sectionsDe({ coeur: '4e', domaine: 'x', texte: '# Atlas RAW — X\n\n## Règle\n\nUn </script> dans le texte.' })
  assert.doesNotMatch(pageDuGuide('__DONNEES__', { chapitres: chapitresDe(sections, []), familles: [], jour: '2026-01-01' }), /</)
})

test("chaque passage du sommaire se lit seul et en français, sur l'Atlas du dépôt", () => {
  const sections = sectionsDeLAtlas()
  assert.ok(chapitresDe(sections, SOMMAIRE, sujetsDeRegles()).length > SOMMAIRE.length)
  const parId = new Map(sections.map((s) => [s.id, s]))
  const fautes = SOMMAIRE.flatMap(({ sujets }) => sujets).flatMap(({ sections: ids }) => ids.flatMap((entree) => {
    const id = [entree].flat()[0]
    return passagesDe(parId.get(id)).filter(({ texte }) => motsAnglais(texte) > 1
      || /`|\]\(|\bSL\b|\baire `|\btopics?\b|\(\s*\)|porté par\.|(?<!\p{L})(?:de|à) les? \**\p{Lu}/u.test(texte)).map(({ texte }) => `${id} : ${texte.slice(0, 200)}`)
  }))
  assert.deepEqual(fautes, [])
})

const telle = (t) => t
const unBloc = (...regles) => ({ x: FICHIER.parse({ blocs: [{ titre: 'Bloc', regles }] }) })

test('une règle mal remplie est refusée : sans réf, sans page, de deux livres, ou en remplaçant une absente', () => {
  assert.throws(() => unBloc({ quand: 'A', effet: 'B' }))
  assert.throws(() => unBloc({ quand: 'A', effet: 'B', valeur: 10, refs: ['LDB 14 l.180'] }))
  assert.throws(() => blocsDuSujet(unBloc({ effet: 'B', refs: ['LDB 999 l.1'] }), 'x', telle), /n'a pas de page/)
  assert.throws(() => blocsDuSujet(unBloc({ effet: 'B', refs: ['LDB 14 l.180', 'AA 09 l.34'] }), 'x', telle), /pas des deux/)
  assert.throws(() => blocsDuSujet(unBloc({ effet: 'B', refs: ['AA 09 l.34'], remplace: ['rien'] }), 'x', telle), /règle absente, rien/)
})

test('les réfs donnent les éditions et les pages ; un supplément se convertit en 5e', () => {
  const [{ r: [commune, malus, jet] }] = blocsDuSujet(unBloc(
    { quand: 'A', effet: 'B', refs: ['LDB 14 l.179', 'CRB 036 l.239'] },
    { quand: 'viser', valeur: -10, refs: ['AA 09 l.36'] },
    { quand: 'Surpris', jet: 'Test de Chevaucher Facile (+40)', effet: 'Raté, il tombe.', refs: ['AA 09 l.128'], seulement: '5e' },
  ), 'x', telle)
  assert.deepEqual([Object.keys(commune.h), commune.l, commune.p], [['4', '5'], undefined, [['4e', 163], ['5e', 168]]])
  assert.deepEqual([malus.l, malus.v], ['AA', { 4: -10, 5: -1 }])
  assert.deepEqual(Object.keys(jet.h), ['5'])
  assert.match(jet.h[5], /Facile \(\+4 DR\)/)
})

test('chaque sujet au format se rend, et le sommaire le cite', () => {
  const sujets = sujetsDeRegles()
  for (const nom of Object.keys(sujets)) assert.ok(blocsDuSujet(sujets, nom, telle).every(({ r }) => r.length), nom)
  const repris = Object.values(sujets).flatMap(({ blocs }) => blocs.flatMap(({ de }) => de ?? []))
  assert.deepEqual([...new Set([...SOMMAIRE.flatMap(({ sujets: s }) => s).flatMap(({ regles }) => regles ?? []), ...repris])].sort(), Object.keys(sujets).sort())
})

test("un sujet reprend les blocs d'un autre ; un fichier absent arrête la construction", () => {
  const commun = unBloc({ effet: 'B', refs: ['LDB 14 l.180'] }).x
  assert.equal(blocsDuSujet({ x: { blocs: [{ de: 'commun' }] }, commun }, 'x', telle)[0].t, 'Bloc')
  assert.throws(() => blocsDuSujet({ x: { blocs: [{ de: 'commun' }] } }, 'x', telle), /commun\.json n'existe pas/)
})

test("la présentation joue l'exemple de chaque édition", () => {
  const { h } = presentationDe({ idee: 'I', joueurs: 'J', mj: 'M', commencer: ['C'], exemple: { '4e': ['+10'], '5e': ['+1 DR'] } }, telle)
  assert.match(h[4], /\+10/)
  assert.match(h[5], /\+1 DR/)
  assert.doesNotMatch(h[4], /Prends-le si/)
})

test('une cellule de jet donne sa fourchette, une cellule de texte aucune', () => {
  assert.deepEqual(['11–20', '1d100 11-20', '96 et plus', '05 ou moins', '00', 'tête'].map((c) => { const j = jetDe(c); return j && [j.min, j.max] }), [[11, 20], [11, 20], [96, 9999], [-9999, 5], [100, 100], null])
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
