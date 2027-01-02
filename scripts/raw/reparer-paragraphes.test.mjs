// scripts/raw/reparer-paragraphes.test.mjs — PARAGRAPHES COUPÉS (#5395) : le prédicat, la preuve au PDF, la réparation.
import test from 'node:test'
import assert from 'node:assert/strict'
import { lettresDesPages } from './lib/lettres.mjs'
import { coupuresDeParagraphe } from './lib/paragraphes.mjs'
import { reparer, seSuivent } from './reparer-paragraphes.mjs'

const A = (n) => `<span id="page-${n}-0" data-folio="${n}"></span>`
const md = (...blocs) => `*Pages PDF 1-2*\n\n${blocs.join('\n\n')}\n`
const compte = (...blocs) => coupuresDeParagraphe(md(...blocs).split('\n')).length

test('une phrase sans ponctuation finale, puis une ligne en minuscule : une coupure', () => {
  assert.equal(compte('Le marchand ouvre la porte', 'et salue les aventuriers.'), 1)
  assert.equal(compte('Le marchand ouvre la porte', `${A(4)}et salue les aventuriers.`), 1)
  assert.equal(compte('**Trappings:** Riding Horse', 'with Saddle and Tack'), 1)
})

test('titre, table, item, sommaire, mot seul, phrase finie : aucune coupure', () => {
  assert.equal(compte('Le marchand salue.', 'et il sort de la pièce.'), 0)
  assert.equal(compte('# Le marché', 'ouvert tous les jours'), 0)
  assert.equal(compte('| a | b |', 'ouvert tous les jours'), 0)
  assert.equal(compte('- une pomme', 'ouvert tous les jours'), 0)
  assert.equal(compte('Le marché . . . . . . 12', 'ouvert tous les jours'), 0)
  assert.equal(compte('Une chope', 'sc'), 0)
  assert.equal(compte('Moral des troupes', 'c — troupe mal entraînée'), 0)
})

test('la preuve au PDF : contiguës sur la page, ou de part et d’autre du tournant', () => {
  const pages = (...textes) => lettresDesPages(new Map(textes.map((texte, i) => [i + 1, [{ texte }]])))
  const [fin, debut] = ['Le vieux marchand de tapis ouvre la porte', 'et salue poliment tous les aventuriers.']
  assert.equal(seSuivent(fin, debut, pages(`${fin}\n${debut}`)), true)
  assert.equal(seSuivent(fin, debut, pages(`${fin}\n12`, `CHAPITRE 2\n${debut}`)), true)
  assert.equal(seSuivent(fin, debut, pages(`${fin}\n${'Une autre phrase. '.repeat(20)}\n${debut}`)), false)
  assert.equal(seSuivent(fin, debut, pages(debut, fin)), false)
})

test('la réparation recolle, et l’ancre passe au bloc suivant', () => {
  const r = reparer(md('Le marchand ouvre la porte', `${A(4)}et salue.`, '### **Le marché**', 'Fin.'), () => true)
  assert.equal(r.texte, md('Le marchand ouvre la porte et salue.', `### ${A(4)}**Le marché**`, 'Fin.'))
  assert.deepEqual([r.recolles, r.refus], [[3], []])
  assert.equal(reparer(r.texte, () => true).texte, r.texte)
})

test('l’ancre reste au tournant de la page quand le bloc suivant a la sienne, ou qu’il n’y en a pas', () => {
  assert.equal(reparer(md('Il ouvre la porte', `${A(4)}et salue.`, `${A(5)}Fin.`), () => true).texte, md(`Il ouvre la porte ${A(4)}et salue.`, `${A(5)}Fin.`))
  assert.equal(reparer(md('Ils sont partis', `${A(4)}ou cachés là.`), () => true).texte, md(`Ils sont partis ${A(4)}ou cachés là.`))
})

test('trois morceaux d’une phrase se recollent d’un passage', () => {
  assert.equal(reparer(md('Il ouvre la porte', 'et salue les gens', 'qui sont là.'), () => true).texte, md('Il ouvre la porte et salue les gens qui sont là.'))
})

test('une coupure non admise est nommée, et le texte ne change pas', () => {
  const texte = md('Il ouvre la porte', 'et salue les gens.')
  assert.deepEqual(reparer(texte, () => false), { texte, recolles: [], refus: [3] })
})
