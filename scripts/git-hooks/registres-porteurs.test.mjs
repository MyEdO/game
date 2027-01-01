/** Les registres qui portent des tickets. */
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { join } from 'node:path'
import { readFileSync, existsSync } from 'node:fs'
import { ticketsDuRegistre, evaluateRegistresPorteurs } from './registres-porteurs.mjs'
import { RACINE } from './porteDuCommit.testkit.mjs'

// ── registres PORTEURS de ticket (prévention #434/#487, généralisée #1825) ────────────────────────
// Les chemins de registre sont INVENTÉS ici : recopier un chemin réel ferait de ce banc un second
// porteur de la liste, alors que la liste est de la DONNÉE (`registres-porteurs.json`, dont le banc
// de forme plus bas mesure qu'elle désigne des fichiers existants).
const REGISTRES_DE_FIXTURE = [
  { chemin: 'fixture/premier-registre.json', apres: 'npm run regenere-la-fixture' },
  { chemin: 'fixture/second-registre.json' },
]
const registreAvec = (...tickets) =>
  JSON.stringify(tickets.map((n) => ({ id: `dom#t${n}`, ticket: `#${n}` })), null, 2)
/** Le chemin de la LISTE elle-même : elle se lit par la MÊME couture que les registres qu'elle
 *  désigne — dans le contenu que le commit EMPORTE, pas sur le disque du script. */
const CHEMIN_DE_LA_LISTE = 'scripts/hooks/registres-porteurs.json'
/** Lit la fixture : la LISTE d'abord, puis `contenus[chemin]`, sinon `null` (aucun contenu emporté).
 *  `liste` accepte un TEXTE brut (pour jouer une liste cassée) ou `null` (liste absente du commit). */
const lecteurDe = (contenus, liste = REGISTRES_DE_FIXTURE) => (chemin) => {
  if (chemin === CHEMIN_DE_LA_LISTE) return typeof liste === 'string' || liste === null ? liste : JSON.stringify(liste, null, 2)
  return contenus[chemin] ?? null
}

test('ticketsDuRegistre : extrait les #N (ticket et bloque), dédupliqués', () => {
  const content = JSON.stringify([
    { id: 'a', ticket: '#508' },
    { id: 'b', ticket: '#508' },
    { id: 'c', bloque: 'attend #490 avant câblage' },
  ])
  assert.deepEqual([...ticketsDuRegistre(content)].sort((a, b) => a - b), [490, 508])
})

test('ticketsDuRegistre : null/vide → ensemble vide', () => {
  assert.equal(ticketsDuRegistre(null).size, 0)
  assert.equal(ticketsDuRegistre('').size, 0)
})

test('evaluateRegistresPorteurs : fermeture avec entrée encore présente → bloqué, et le refus NOMME le fichier', () => {
  const d = evaluateRegistresPorteurs({
    message: 'corrige #508',
    lireRegistreEmporte: lecteurDe({ 'fixture/premier-registre.json': registreAvec(508) }),
  })
  assert.ok(d)
  assert.match(d.reason, /#508/)
  assert.match(d.reason, /fixture\/premier-registre\.json/)
  assert.match(d.reason, /npm run regenere-la-fixture/)
})

test('evaluateRegistresPorteurs : TOUT registre de la liste mord, pas seulement le premier', () => {
  const d = evaluateRegistresPorteurs({
    message: 'corrige #508',
    lireRegistreEmporte: lecteurDe({ 'fixture/second-registre.json': registreAvec(508) }),
  })
  assert.ok(d)
  assert.match(d.reason, /fixture\/second-registre\.json/)
  // Aucune commande de régénération déclarée pour celui-ci : le refus n'en invente pas.
  assert.doesNotMatch(d.reason, /npm run/)
})

test('evaluateRegistresPorteurs : marque retirée dans le MÊME commit (contenu emporté sans #N) → passe', () => {
  const d = evaluateRegistresPorteurs({
    message: 'corrige #508',
    lireRegistreEmporte: lecteurDe({ 'fixture/premier-registre.json': registreAvec(490) }), // #508 retiré
  })
  assert.equal(d, null)
})

// Un registre ABSENT du lot se lit quand même : `commit.contenu` rend alors le contenu de l'index, celui
// de HEAD. La porte ne se tait donc pas parce qu'un registre n'est pas dans le lot — c'est exactement
// ce qui laisserait fermer un ticket que HEAD porte encore.
test('evaluateRegistresPorteurs : registre hors du lot — le contenu lu (HEAD) mord comme avant', () => {
  const d = evaluateRegistresPorteurs({
    message: 'git commit -m "corrige #508" -- src/ailleurs.ts',
    lireRegistreEmporte: lecteurDe({ 'fixture/premier-registre.json': registreAvec(508) }),
  })
  assert.ok(d)
  assert.match(d.reason, /fixture\/premier-registre\.json/)
})

test('evaluateRegistresPorteurs : commit sans fermeture → intact (silence)', () => {
  const d = evaluateRegistresPorteurs({
    message: 'wip sur #508',
    lireRegistreEmporte: lecteurDe({ 'fixture/premier-registre.json': registreAvec(508) }),
  })
  assert.equal(d, null)
})

test('evaluateRegistresPorteurs : #N porté par aucun registre → intact (silence)', () => {
  const d = evaluateRegistresPorteurs({
    message: 'corrige #999',
    lireRegistreEmporte: lecteurDe({ 'fixture/premier-registre.json': registreAvec(508) }),
  })
  assert.equal(d, null)
})

test('evaluateRegistresPorteurs : multi-fermeture — seuls les tickets encore portés listés', () => {
  const d = evaluateRegistresPorteurs({
    message: 'corrige #508, ferme #999',
    lireRegistreEmporte: lecteurDe({ 'fixture/premier-registre.json': registreAvec(508) }),
  })
  assert.ok(d)
  assert.match(d.reason, /#508/)
  assert.doesNotMatch(d.reason, /#999/)
})

// LA LISTE SE LIT DANS LE COMMIT, AU MOMENT DE L'ÉVALUATION. Lue à l'import et sans garde, une
// liste absente ou cassée faisait LEVER le module — le garde ENTIER muet, `exit 1`, stdout vide ;
// lue sous la racine du script, un commit de worktree était jugé avec la liste d'un autre arbre.
test('evaluateRegistresPorteurs : liste ABSENTE du commit → la FERMETURE refuse en nommant la cause', () => {
  const d = evaluateRegistresPorteurs({
    message: 'corrige #508',
    lireRegistreEmporte: lecteurDe({ 'fixture/premier-registre.json': registreAvec(508) }, null),
  })
  assert.ok(d, 'une liste absente ne doit pas laisser fermer en silence')
  assert.match(d.reason, /#508/)
  assert.match(d.reason, new RegExp(CHEMIN_DE_LA_LISTE.replace(/[./]/g, '\\$&')))
  assert.match(d.reason, /absente du contenu emporté/)
})

test('evaluateRegistresPorteurs : liste au JSON CASSÉ → refus de fermeture, jamais une levée', () => {
  const d = evaluateRegistresPorteurs({
    message: 'corrige #508',
    lireRegistreEmporte: lecteurDe({}, '[ { "chemin": '),
  })
  assert.ok(d)
  assert.match(d.reason, /JSON illisible/)
  // Une liste qui n'est pas un tableau est la même classe de panne, et se dit pareil.
  assert.match(
    evaluateRegistresPorteurs({ message: 'corrige #508', lireRegistreEmporte: lecteurDe({}, '{}') }).reason,
    /n’est pas un tableau/,
  )
  // Et un commit qui ne FERME rien reste intact : la liste ne le concerne pas.
  assert.equal(
    evaluateRegistresPorteurs({ message: 'wip sur #508', lireRegistreEmporte: lecteurDe({}, null) }),
    null,
  )
})

test('evaluateRegistresPorteurs : la liste NEUVE du commit jugé fait foi — pas celle d’un autre arbre', () => {
  // Le commit AJOUTE un registre porteur que la liste d'à côté ne connaît pas : c'est la sienne qui
  // juge. Lue hors du commit, cette entrée n'existerait pas et la fermeture passerait.
  const d = evaluateRegistresPorteurs({
    message: 'corrige #508',
    lireRegistreEmporte: lecteurDe(
      { 'fixture/registre-tout-neuf.json': registreAvec(508) },
      [...REGISTRES_DE_FIXTURE, { chemin: 'fixture/registre-tout-neuf.json' }],
    ),
  })
  assert.ok(d)
  assert.match(d.reason, /fixture\/registre-tout-neuf\.json/)
})

// FORME de la liste elle-même : un chemin qui ne désigne rien rendrait la garde muette sur ce
// registre, en silence. CE QUE CE BANC NE PROUVE PAS, et que rien hors réseau ne peut prouver :
// qu'un `#N` porté par un registre désigne une issue OUVERTE — un numéro inventé passe la garde.
test('#1825 : chaque chemin de `registres-porteurs.json` désigne un fichier qui EXISTE', () => {
  const liste = JSON.parse(readFileSync(join(RACINE, 'scripts', 'hooks', 'registres-porteurs.json'), 'utf8'))
  assert.ok(Array.isArray(liste) && liste.length, 'la liste des registres porteurs est vide')
  const fautes = liste
    .filter((r) => !r || typeof r.chemin !== 'string' || !r.chemin || !existsSync(join(RACINE, r.chemin)))
    .map((r) => JSON.stringify(r))
  assert.deepEqual(fautes, [], `registre porteur introuvable :\n${fautes.join('\n')}`)
  const enTrop = liste.flatMap((r) => Object.keys(r).filter((k) => !['chemin', 'apres'].includes(k)))
  assert.deepEqual(enTrop, [], 'jeu de clés fermé : `chemin` (obligatoire), `apres` (facultatif)')
})
