import test from 'node:test'
import assert from 'node:assert/strict'
import { pageDuManuel } from './manuel.mjs'

const CHAPITRES = [
  { id: 'lieux', partie: 'joueur', titre: 'Les lieux', corps: 'Un port.\n\n## La plage\n\n*Du sable*\net <du vent>.\n\n- un\n- deux' },
  { id: 'solution-port', partie: 'solution', titre: 'Le port', corps: '### Ana\n\n- Après l’orage : commencez au **2**\n- Sinon : allez au **1**\n\n**1**\n\n« Bonjour. »\n\n**2**\n\n« Encore ? »\n\n### Bob\n\n1. Parler\n2. Partir : allez au **1**\n\n**1**\n\n« Adieu. »' },
]
const corps = (html) => html.slice(html.indexOf('<main>'), html.indexOf('</main>'))

test('la partie du joueur se lit d’abord, la solution derrière son avertissement', () => {
  const html = corps(pageDuManuel('Manuel d’essai', CHAPITRES))
  assert.match(html, /<h1>Manuel d’essai<\/h1>/)
  assert.ok(html.indexOf('id="lieux"') < html.indexOf('id="solution"') && html.indexOf('id="solution"') < html.indexOf('id="solution-port"'))
  assert.match(html, /<details class="choix" id="solution">/)
  assert.doesNotMatch(corps(pageDuManuel('Sans', CHAPITRES.slice(0, 1))), /id="solution"/)
})

test('le Markdown d’un chapitre : titres, paragraphes, listes, texte échappé', () => {
  const html = corps(pageDuManuel('M', CHAPITRES))
  assert.match(html, /<p>Un port\.<\/p><h4 id="lieux-1">La plage<\/h4><p><i>Du sable<\/i> et &lt;du vent&gt;\.<\/p><ul><li>un<\/li><li>deux<\/li><\/ul>/)
  assert.match(html, /<details class="pli" id="solution-port-1"><summary>Ana<\/summary>/)
  assert.match(html, /<ol><li>Parler<\/li>/)
})

test('un renvoi mène au paragraphe de sa section, jamais à celui d’une autre', () => {
  const html = corps(pageDuManuel('M', CHAPITRES))
  assert.match(html, /commencez au <a href="#solution-port-1-2"><b>2<\/b><\/a>/)
  assert.match(html, /Partir : allez au <a href="#solution-port-2-1"><b>1<\/b><\/a>/)
  for (const [, cible] of html.matchAll(/href="#([^"]+)"/g)) assert.ok(html.includes(`id="${cible}"`), cible)
})

test('un renvoi sans paragraphe et une partie inconnue arrêtent la construction', () => {
  assert.throws(() => pageDuManuel('M', [{ id: 'x', partie: 'joueur', titre: 'X', corps: 'allez au **9**' }]), /« x ».* aucun paragraphe 9/)
  assert.throws(() => pageDuManuel('M', [{ id: 'x', partie: 'mj', titre: 'X', corps: '' }]), /partie « mj » inconnue/)
})
