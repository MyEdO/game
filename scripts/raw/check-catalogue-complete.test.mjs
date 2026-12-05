// Test de `check-catalogue-complete.mjs` (#604, fragilité identifiée par un juge ciblé) : `catalogueBlocksOf`
// (découpe pure des blocs `## [ABBR NN]` d'un catalogue) et `scanIncompleteChapters` (recoupement
// section↔bloc, tolérance zéro, au lecteur du Source reçu). Un cas nommé lit un chapitre FORGÉ, absent du disque, sous
// une racine jetable (`avecLivresForges`) ; la propriété des chapitres réellement crédités se juge dans la porte du
// Source (`violationsDuLecteur`, `porteDuSource.mjs`). Lancé par `npm run test:raw`.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { catalogueBlocksOf, scanIncompleteChapters } from './check-catalogue-complete.mjs'
import { cleanTitle, catalogChaptersOf, pagesLues } from './coverage.mjs'
import { livreDuSigle } from './_lib.mjs'
import { normalizeLoose } from './check-entity-in-chapter.mjs'
import { avecLivresForges } from './lib/livreForge.testkit.mjs'
import { violationsDuLecteur } from '../source/porteDuSource.mjs'

test('catalogueBlocksOf : un bloc `## [ABBR NN]` collecte tous ses headings jusqu\'au PROCHAIN bloc, jamais au-delà', () => {
  const docs = [{
    file: 'catalogue-x.md',
    classe: 'catalogue',
    text: [
      '## [AA 3] Un chapitre',
      '### Premier talent',
      'texte.',
      '### Second talent',
      'texte.',
      '## [AA 4] Un autre chapitre',
      '### Ne doit PAS être collecté dans AA 3',
    ].join('\n'),
  }]
  const blocks = catalogueBlocksOf(docs)
  const aa3 = blocks.get('AA 3')
  assert.ok(aa3.some((h) => h.includes('premier talent')))
  assert.ok(aa3.some((h) => h.includes('second talent')))
  assert.ok(!aa3.some((h) => h.includes('ne doit pas')))
})

test('catalogueBlocksOf : les headings sont NORMALISÉS (markdown/casse/accents dépouillés), même nettoyage des deux côtés', () => {
  const docs = [{
    file: 'catalogue-x.md',
    classe: 'catalogue',
    text: ['## [LDB 9] Compétences', '### **Empreint de la Magie**'].join('\n'),
  }]
  const blocks = catalogueBlocksOf(docs)
  assert.ok(blocks.get('LDB 9').includes('empreint de la magie'))
})

test('catalogChaptersOf : seul l\'en-tête `## [ABBR NN]` d\'un bloc crédite son chapitre, jamais le nom du livre dans le verbatim (#5931)', () => {
  const docs = [{
    file: 'catalogue-x.md',
    classe: 'catalogue',
    text: ['## [Lustria 73] Profils', '**Skills:** Lore (Dark Magic 87, Lustria 82, Magic 97)'].join('\n'),
  }]
  assert.deepEqual([...catalogChaptersOf(docs)], ['Lustria 73'])
})

/** Le chapitre forgé `NADJ 901` : un titre, une intro, puis trois sections H2 inventées. */
const CLE = 'NADJ 901'
const TITRES = ['Alpha forgée', 'Beta forgée', 'Gamma forgée']
const LIVRES = {
  [livreDuSigle('NADJ').dir]: {
    '901 - Forge.md': ['# Chapitre forgé', '', 'Intro inventée.', ...TITRES.flatMap((t) => [`## ${t}`, '', `Texte de ${t}.`])].join('\n'),
  },
}
const normalise = (titre) => normalizeLoose(cleanTitle(titre))
/** Les violations de `blocs` pour le chapitre forgé, sous `plages` (aucune par défaut), au lecteur des livres forgés. */
const violationsDe = (blocs, plages = new Map()) =>
  avecLivresForges(LIVRES, (lecteur) => scanIncompleteChapters(new Set([CLE]), new Map(blocs ? [[CLE, blocs]] : []), plages, lecteur))

test('scanIncompleteChapters : chapitre crédité SANS bloc résolu → TOUTES ses sections sont des violations (aucune preuve structurelle du 📖)', () => {
  assert.deepEqual(violationsDe(undefined).map((v) => [v.ab, v.nn, v.title]), TITRES.map((t) => ['NADJ', 901, t]))
})

test('scanIncompleteChapters : chapitre crédité ET transcrit EN ENTIER → 0 violation', () => {
  assert.deepEqual(violationsDe(TITRES.map(normalise)), [])
})

test('scanIncompleteChapters : chapitre crédité mais UNE section absente du bloc catalogue → détectée (fragilité du juge ciblé)', () => {
  // Omet délibérément la DERNIÈRE section (transcription partielle du catalogue — le scénario du ticket).
  const violations = violationsDe(TITRES.slice(0, -1).map(normalise))
  assert.deepEqual(violations.map((v) => v.title), [TITRES[2]])
})

test('#604 stock réel (tolérance zéro) : 0 violation sur les chapitres réellement crédités', () => {
  // Les pages JUGÉES viennent de la couture de la garde (`pagesLues`) — jamais un listing recopié
  // ici : un banc qui compose son propre périmètre mesure autre chose que la garde.
  const { violations, credites } = violationsDuLecteur((lecteur) => {
    const docs = pagesLues(undefined, lecteur)
    const catalogCh = catalogChaptersOf(docs)
    return [{ violations: scanIncompleteChapters(catalogCh, catalogueBlocksOf(docs), undefined, lecteur), credites: catalogCh.size }]
  })[0]
  assert.deepEqual(violations, [], `stock mesuré : ${violations.length} violation(s) — attendu 0 (tolérance zéro, pas de baseline)`)
  assert.ok(credites > 0, 'aucun chapitre crédité : la garde serait muette')
})

// Plage `from`/`to` d'une entrée `enCatalogue` (seam `plages`, fixture) : la section Beta seule, bornée par la Gamma.
// Le bloc ne porte que la plage, mesurée par la découpe de `build-catalogs`.
const PLAGE_BETA = new Map([[CLE, [{ from: TITRES[1], to: TITRES[2] }]]])

test('scanIncompleteChapters : entrée à PLAGE → seules les sections ouvertes dans la plage sont dues', () => {
  assert.deepEqual(violationsDe([normalise(TITRES[1])], PLAGE_BETA), [])
})

test('scanIncompleteChapters : entrée à PLAGE dont la section de plage manque au bloc → détectée', () => {
  assert.deepEqual(violationsDe([normalise(TITRES[0])], PLAGE_BETA).map((v) => v.title), [TITRES[1]])
})

test('scanIncompleteChapters : une entrée SANS plage à côté d\'une plage → le chapitre est dû EN ENTIER', () => {
  const plages = new Map([[CLE, [...PLAGE_BETA.get(CLE), {}]]])
  assert.deepEqual(violationsDe([normalise(TITRES[1])], plages).map((v) => v.title), [TITRES[0], TITRES[2]])
})
