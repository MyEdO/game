import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lettresDesPages } from './lib/lettres.mjs'
import { ecartsDAncre, remonterLesAncres } from './sonde-ancres.mjs'

const ancre = (k) => `<span id="page-${k}-0" data-folio="${k - 1}"></span>`
const PAGE_4 = ['Le garde dort debout devant la porte de la ville basse.', 'Il ronfle si fort que les badauds se retournent.']
const PAGE_5 = ['La Veilleuse', 'Elle surveille le pont depuis la tour du péage nord.', 'Son frère tient l’auberge du Pont, deux rues plus loin.']
const TABLE = ['Tarifs du péage', 'Passager Prix', 'Un cavalier et sa monture 6 sous de cuivre']
const pages = (...ls) => lettresDesPages(new Map(ls.map((l, i) => [i + 4, l.map((texte) => ({ texte }))])))

test('une ancre posée après l’ouverture de sa page remonte à son premier titre, derrière son `#`', () => {
  const md = ['*Pages PDF 5-6*', '', `# ${ancre(4)}Le garde`, '', PAGE_4[0], '', PAGE_4[1], '', '## **La Veilleuse**', '', PAGE_5[1], '', `${ancre(5)}Son frère tient l'auberge du Pont, deux rues plus loin.`].join('\n')
  const vues = pages(['Le garde', ...PAGE_4], PAGE_5)
  assert.deepEqual(ecartsDAncre(md, vues).map((e) => [e.classe, e.ligne, e.ancre, e.page, e.lignes]), [['ancre-tardive', 11, 4, 5, 1]])
  const { texte, poses } = remonterLesAncres(md, vues)
  assert.equal(poses, 1)
  assert.equal(texte.split('\n')[8], `## ${ancre(5)}**La Veilleuse**`)
  assert.equal(texte.split('\n')[12], "Son frère tient l'auberge du Pont, deux rues plus loin.")
  assert.deepEqual(ecartsDAncre(texte, vues), [])
})

test('devant une table, l’ancre ouvre le titre de la table s’il est de la page ; sinon son en-tête', () => {
  const md = (titre) => ['*Pages PDF 5-6*', '', `${ancre(4)}${PAGE_4[0]}`, '', titre, '', '| Passager | Prix |', '|---|---|', '| Un cavalier et sa monture | 6 sous de cuivre |', '', `${ancre(5)}${PAGE_5[1]}`].join('\n')
  const vues = pages(PAGE_4, [...TABLE, PAGE_5[1]])
  const pose = remonterLesAncres(md('# Tarifs du péage'), vues)
  assert.equal(pose.texte.split('\n')[4], `# ${ancre(5)}Tarifs du péage`)
  const sansTitre = remonterLesAncres(md('# Une autre page'), vues).texte.split('\n')
  assert.deepEqual([sansTitre[4], sansTitre[6]], ['# Une autre page', `${ancre(5)}| Passager | Prix |`])
})

test('une ligne d’une page que nulle ancre ne suit est `hors-page` ; une ligne courte ou imprimée deux fois ne dit rien', () => {
  const md = ['*Pages PDF 5*', '', `${ancre(4)}${PAGE_4[0]}`, '', PAGE_5[1], '', 'La Veilleuse', '', PAGE_4[1]].join('\n')
  const vues = pages(PAGE_4, [...PAGE_5, PAGE_4[1]])
  assert.deepEqual(ecartsDAncre(md, vues).map((e) => [e.classe, e.ligne]), [['hors-page', 5]])
  assert.equal(remonterLesAncres(md, vues).texte, md)
})
