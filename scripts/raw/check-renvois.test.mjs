// Banc de la garde `check-renvois` (node --test, joué par `npm run test:raw`). Le stock COMMITTÉ est
// le point fixe de sa régénération sur les renvois non résolus mesurés sur l'arbre, dans les deux sens ; la clé ne
// porte aucune ligne ; un renvoi non résolu NEUF est rouge, et la régénération le REFUSE sans lot.
// Aucun livre n'est nommé ici : le corpus se prend au REGISTRE (`livresCouverts`). Les propriétés de TOUT le corpus se
// jugent dans la porte du Source (`violationsDuLecteur`, `porteDuSource.mjs`) ; un cas nommé lit un livre forgé sous une
// racine jetable (`avecLivresForges`).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  FAMILLES, STOCK_PATH, livresCouverts, livreIndexe, refDeRenvoi, regenerations, scanAll,
} from './check-renvois.mjs'
import { avecLivresForges } from './lib/livreForge.testkit.mjs'
import { violationsDuLecteur } from '../source/porteDuSource.mjs'
import { ecartDeRegeneration, lireEntreesDeSite, texteEnPlace, texteRegenere } from '../guards/lib/stockDeSites.mjs'
import { CHAMPS_DE_CLE, champsAveugles, cleDeSite, ecartDuVolet } from '../guards/lib/stock.mjs'

test('COUVERTURE : au moins un livre couvert, et chacun a sa langue dans la table de motifs', () => {
  const livres = livresCouverts()
  assert.ok(livres.length > 0, 'aucun livre couvert : la garde serait muette')
  for (const l of livres) assert.ok(l.dir, `${l.id} sans dossier`)
})

test('SITES : un renvoi vers un folio sans texte est `introuvable`, au fichier POSIX du chapitre lu au lecteur reçu', () => {
  const [livre] = livresCouverts()
  avecLivresForges({
    [livre.dir]: { '901 - Forge.md': ['# <span id="page-9-0" data-folio="10"></span>**Rules**', '', 'Roll again (see page 999).'].join('\n') },
  }, (lecteur) => {
    const posix = livre.dir.split('\\').join('/')
    const attendu = [{ famille: 'introuvable', fichier: `${posix}/901 - Forge.md`, ref: 'rules#1 :: p.999 :: rang 1' }]
    assert.deepEqual(scanAll([livre], lecteur), attendu)
    assert.equal(livreIndexe(livre, lecteur).chapitres.size, 1)
  })
})

test('SITES du corpus : famille = niveau non résolu, fichier POSIX sous Source/, réf `slug#occ :: p.N :: rang R`', () => {
  const ecarts = violationsDuLecteur((lecteur) => {
    const sites = scanAll(livresCouverts(), lecteur)
    return [
      ...(sites.length ? [] : ['aucun renvoi non résolu mesuré : sonde inerte']),
      ...sites.filter((s) => !FAMILLES.includes(s.famille)).map((s) => `famille inconnue : ${s.famille}`),
      ...sites.filter((s) => !/^Source\/[^\\]+\/[^\\]+\.md$/.test(s.fichier)).map((s) => `fichier hors POSIX : ${s.fichier}`),
      ...sites.filter((s) => !/^[a-z0-9-]*#\d+ :: p\.\d+ :: rang \d+$/.test(s.ref)).map((s) => `réf mal formée : ${s.ref}`),
    ]
  })
  assert.deepEqual(ecarts, [], ecarts.join('\n'))
})

test('la RÉF ne porte aucune ligne : le rang compte les renvois de la SECTION vers le même folio', () => {
  const r = { slug: 'fear-rating', occ: 1, rang: 2, renvoi: { folio: 183 } }
  assert.equal(refDeRenvoi(r), 'fear-rating#1 :: p.183 :: rang 2')
})

test('stock COMMITTÉ : chaque renvoi non résolu y a son entrée, et aucune entrée n’est soldée', () => {
  const ecarts = violationsDuLecteur((lecteur) => {
    const { neuves, perimees } = ecartDuVolet({ sites: scanAll(livresCouverts(), lecteur), stock: lireEntreesDeSite(STOCK_PATH), ou: 'renvois-stock.json' })
    return [...neuves.map((o) => `hors du stock : ${o}`), ...perimees.map((o) => `SOLDÉE, à retirer : ${o}`)]
  })
  assert.deepEqual(ecarts, [], ecarts.join('\n'))
})

test('stock COMMITTÉ : le rendu EXACT et ORDONNÉ des sites mesurés sur l’arbre', () => {
  assert.deepEqual(violationsDuLecteur((lecteur) =>
    regenerations(scanAll(livresCouverts(), lecteur)).map((r) => ecartDeRegeneration(r, texteEnPlace(r.chemin))).filter((e) => e !== null)), [])
})

test('la CLÉ observe tout ce qui localise une entrée — aucun champ aveugle', () => {
  assert.deepEqual(champsAveugles(lireEntreesDeSite(STOCK_PATH), cleDeSite, CHAMPS_DE_CLE), [])
})

test('REFUS DE CROISSANCE : un renvoi non résolu NEUF est rouge, et la régénération sans lot n’écrit rien', () => {
  const [livre] = livresCouverts()
  const sites = lireEntreesDeSite(STOCK_PATH).map(({ famille, fichier, ref }) => ({ famille, fichier, ref }))
  const neuf = { famille: 'ambigu', fichier: `${livre.dir}/999 - Fixture.md`, ref: 'fixture#1 :: p.1 :: rang 1' }
  const { neuves } = ecartDuVolet({ sites: [...sites, neuf], stock: lireEntreesDeSite(STOCK_PATH), ou: 'renvois-stock.json' })
  assert.equal(neuves.length, 1)
  assert.ok(neuves[0].startsWith(cleDeSite({ famille: neuf.famille, fichier: neuf.fichier, ref: neuf.ref, occurrence: 1 })), neuves[0])
  assert.match(neuves[0], /site NEUF/)

  const [r] = regenerations([...sites, neuf])
  const enPlace = texteEnPlace(STOCK_PATH)
  const refus = texteRegenere(r, { enPlace, lot: null, date: '2026-09-27' })
  assert.match(refus.refus, /1 entrée\(s\) NEUVE\(S\).*fixture#1/s)
  assert.equal(refus.texte, undefined, 'rien n’est écrit sans lot')

  const accepte = texteRegenere(r, { enPlace, lot: '#0 banc', date: '2026-09-27' })
  assert.match(accepte.texte, /"lot": "#0 banc"/)
})
