// Test du garde `check-refs` (node --test) : une réf plantée hors borne du chapitre résolu est
// détectée, une réf valide reste silencieuse. Lancé par `npm run test:raw`. Un cas nommé lit un chapitre FORGÉ de
// 5 lignes, absent du disque, sous une racine jetable (`avecLivresForges`) ; la propriété de l'Atlas réel se juge
// dans la porte du Source (`violationsDuLecteur`, `porteDuSource.mjs`).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { regenerations, scanDeadRefs, scanEmptyLineRefs, sitesMorts, STOCK_PATH } from './check-refs.mjs'
import { avecAtlasFixture, coeurDeBanc } from './atlasFixture.mjs'
import { BOOKS, RAWDOC_META_GENERATED } from './_lib.mjs'
import { avecLivresForges } from './lib/livreForge.testkit.mjs'
import { violationsDuLecteur } from '../source/porteDuSource.mjs'
import { cleDeSite, ecartDuVolet } from '../guards/lib/stock.mjs'
import { ecartDeRegeneration, lireEntreesDeSite, texteEnPlace } from '../guards/lib/stockDeSites.mjs'

/** Le chapitre forgé `901` des deux premiers livres extraits du registre (`BOOKS`) : 5 lignes inventées. La fiche vit
 *  SOUS un cœur : l'Atlas est partitionné. */
const CHAPITRE_FORGE = ['Ligne une.', '', 'Ligne trois.', '', 'Ligne cinq.'].join('\n')
const [[LIVRE, DIR_LIVRE], [AUTRE, DIR_AUTRE]] = BOOKS
const LIVRES = { [DIR_LIVRE]: { '901 - Forge.md': CHAPITRE_FORGE }, [DIR_AUTRE]: { '901 - Forge.md': CHAPITRE_FORGE } }
/** Les réfs mortes de la fiche `content`, jugées au lecteur des livres forgés, sans catalogue rendu. */
const scruter = (scan) => (content, pages = { 'fixture.md': content }) => avecLivresForges(LIVRES, (lecteur) =>
  avecAtlasFixture(pages, (dir) => scan(dir, undefined, () => new Map(), lecteur), { prefixe: 'check-refs-' }))
const mortesDe = scruter(scanDeadRefs)
/** Les réfs de la fiche qui ne citent que du blanc. */
const videsDe = (content) => scruter(scanEmptyLineRefs)(content).map((v) => v.ref)

test('clone sans catalogue : les références du rendu sont vérifiées en mémoire', () => {
  avecLivresForges(LIVRES, (lecteur) => avecAtlasFixture({ 'fixture.md': '# Fixture\n' }, (rawDir, coeur) => {
    const catalogue = `${coeur}/catalogue-fixture.md`
    const dead = scanDeadRefs(rawDir, ['fiche', 'catalogue'], () => new Map([[catalogue, `${LIVRE} 901 l.6\n`]]), lecteur)
    assert.equal(dead.length, 1)
    assert.equal(dead[0].fichier, `${rawDir}/${catalogue}`)
  }))
})

// Chemins RELATIFS à l'Atlas, cœur pris au registre — un site de cliquet PORTE son cœur.
const FICHE = `${coeurDeBanc()}/combat.md`
const AUTRE_FICHE = `${coeurDeBanc()}/magie.md`
const NOM_GENEREE = [...RAWDOC_META_GENERATED][0]

test('réf morte (ligne hors borne du chapitre résolu) → détectée, au compte de lignes du chapitre lu', () => {
  const dead = mortesDe(`Une citation ${LIVRE} 901 l.6 hors borne.\n`)
  assert.deepEqual(dead.map(({ ref, hi, chapterLines, file }) => ({ ref, hi, chapterLines, file })), [
    { ref: `${LIVRE} 901`, hi: 6, chapterLines: 5, file: '901 - Forge.md' },
  ])
})

test('réf valide (dernière ligne du chapitre résolu) → silence', () => {
  assert.deepEqual(mortesDe(`Une citation ${LIVRE} 901 l.5 dans les bornes.\n`), [])
})

test('livre/chapitre introuvable → hors sujet, jamais compté (Sens A de reconcile.mjs)', () => {
  assert.deepEqual(mortesDe(`Une citation ${LIVRE} 9999 l.5 vers un chapitre qui n'existe pas.\n`), [])
})

test('plage l.X-Y : la borne HAUTE est vérifiée', () => {
  const dead = mortesDe(`Plage ${LIVRE} 901 l.1-6 qui déborde.\n`)
  assert.equal(dead.length, 1)
  assert.equal(dead[0].hi, 6)
})

test('réf « autre livre » en PLAGE (second livre, 901 l.5-6) : la borne HAUTE de la plage est vérifiée, pas juste la borne basse (#583 jumeau)', () => {
  const dead = mortesDe(`Plage ${AUTRE} 901 l.5-6 qui déborde par le HAUT.\n`)
  assert.equal(dead.length, 1)
  assert.equal(dead[0].ref, `${AUTRE} 901`)
  assert.equal(dead[0].hi, 6)
})

test('rapport GÉNÉRÉ de la racine de l’Atlas → jamais scanné (acceptation déclarée)', () => {
  assert.deepEqual(mortesDe(undefined, {
    'fixture.md': 'placeholder\n',
    [`/${NOM_GENEREE}`]: `${LIVRE} 901 l.6 hors borne, mais dans un rapport généré.\n`,
  }), [])
})

test('sitesMorts : un site NOMME sa fiche et la réf citée, borne HAUTE comprise — jamais sa ligne', () => {
  const sites = sitesMorts([{ fichier: `docs/raw/${FICHE}`, row: 12, ref: 'LDB 6', hi: 999 }])
  assert.deepEqual(sites, [{ fichier: `docs/raw/${FICHE}`, ref: 'LDB 6 l.999' }])
  assert.equal(/:\d+$/.test(sites[0].fichier), false, 'la fiche se nomme sans numéro de ligne')
  assert.ok(sites[0].fichier.split('/').length > 3, 'le site PORTE le cœur de sa fiche')
})

test('écart : un site hors du stock est NEUF, une entrée sans site est SOLDÉE', () => {
  const { neuves, perimees } = ecartDuVolet({
    sites: sitesMorts([{ fichier: `docs/raw/${FICHE}`, ref: 'LDB 6', hi: 999 }]),
    stock: [{ fichier: `docs/raw/${AUTRE_FICHE}`, ref: 'AA 1 l.42', occurrence: 1 }],
    ou: 'dead-refs-stock.json',
  })
  assert.equal(neuves.length, 1)
  assert.ok(neuves[0].startsWith(cleDeSite({ fichier: `docs/raw/${FICHE}`, ref: 'LDB 6 l.999', occurrence: 1 })), neuves[0])
  assert.match(neuves[0], /site NEUF/)
  assert.match(neuves[0], /CLIQUET:/)
  assert.equal(perimees.length, 1)
  assert.match(perimees[0], new RegExp(AUTRE_FICHE.replace('.', '\\.')))
  assert.match(perimees[0], /entrée SOLDÉE/)
})

test('stock ABSENT → tolérance ZÉRO : tout site mort est neuf, et l’Atlas réel n’en porte aucun', () => {
  const dead = violationsDuLecteur((lecteur) => scanDeadRefs(undefined, undefined, undefined, lecteur))
  for (const r of regenerations(dead)) assert.equal(ecartDeRegeneration(r, texteEnPlace(r.chemin)), null)
  const { neuves, perimees } = ecartDuVolet({
    sites: sitesMorts(dead), stock: lireEntreesDeSite(STOCK_PATH), ou: 'dead-refs-stock.json',
  })
  assert.deepEqual(neuves, [], `site(s) de réf morte dans docs/raw :\n${neuves.join('\n')}`)
  assert.deepEqual(perimees, [], `entrée(s) SOLDÉE(s) :\n${perimees.join('\n')}`)
})

test('réf sur ligne vide → détectée, ancre par ancre', () => {
  assert.deepEqual(videsDe(`Une citation ${LIVRE} 901 l.2 sur du blanc.\n`), [`${LIVRE} 901 l.2`])
  assert.deepEqual(videsDe(`Trois ancres ${LIVRE} 901 l.1/2/4-4.\n`), [`${LIVRE} 901 l.2`, `${LIVRE} 901 l.4`])
})

test('plage qui touche du texte, ou réf hors borne → pas une ligne vide', () => {
  assert.deepEqual(videsDe(`Une plage ${LIVRE} 901 l.2-3, une réf morte ${LIVRE} 901 l.6.\n`), [])
})

test('l’Atlas réel ne cite aucune ligne vide', () => {
  const vides = violationsDuLecteur((lecteur) => scanEmptyLineRefs(undefined, undefined, undefined, lecteur))
  assert.deepEqual(vides, [])
})
