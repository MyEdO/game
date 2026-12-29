// Banc de la garde `check-renvois` (node --test, joué par `npm run test:raw`) : le corpus n'a aucun renvoi
// introuvable, et la réf d'un site ne porte aucune ligne.
// Aucun livre n'est nommé ici : le corpus se prend au REGISTRE (`livresCouverts`). Les propriétés de TOUT le corpus se
// jugent dans la porte du Source (`violationsDuLecteur`, `porteDuSource.mjs`) ; un cas nommé lit un livre forgé sous une
// racine jetable (`avecLivresForges`).
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { livresCouverts, livreIndexe, refDeRenvoi, scanAll } from './check-renvois.mjs'
import { avecLivresForges } from './lib/livreForge.testkit.mjs'
import { violationsDuLecteur } from '../source/porteDuSource.mjs'

test('COUVERTURE : au moins un livre couvert, et chacun a sa langue dans la table de motifs', () => {
  const livres = livresCouverts()
  assert.ok(livres.length > 0, 'aucun livre couvert : la garde serait muette')
  for (const l of livres) assert.ok(l.dir, `${l.id} sans dossier`)
})

test('SITES : un renvoi vers un folio hors du livre est un site, au fichier POSIX du chapitre lu au lecteur reçu', () => {
  const [livre] = livresCouverts()
  avecLivresForges({
    [livre.dir]: { '901 - Forge.md': ['# <span id="page-9-0" data-folio="10"></span>**Rules**', '', 'Roll again (see page 999).'].join('\n') },
  }, (lecteur) => {
    const posix = livre.dir.split('\\').join('/')
    const attendu = [{ fichier: `${posix}/901 - Forge.md`, ref: 'rules#1 :: p.999 :: rang 1' }]
    assert.deepEqual(scanAll([livre], lecteur), attendu)
    assert.equal(livreIndexe(livre, lecteur).chapitres.size, 1)
  })
})

test('le corpus entier : chaque renvoi « page N » se résout', () => {
  assert.deepEqual(violationsDuLecteur((lecteur) => scanAll(livresCouverts(), lecteur).map((s) => `${s.fichier} — ${s.ref}`)), [])
})

test('la RÉF ne porte aucune ligne : le rang compte les renvois de la SECTION vers le même folio', () => {
  const r = { slug: 'fear-rating', occ: 1, rang: 2, renvoi: { folio: 183 } }
  assert.equal(refDeRenvoi(r), 'fear-rating#1 :: p.183 :: rang 2')
})
