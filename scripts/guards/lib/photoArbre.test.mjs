// La photo de l'arbre (#2603, #5573). Les zones gardées sont celles du dépôt RÉEL, qu'aucun dépôt forgé ne porte : la
// passe privée (`sceauDeLaPhoto`) s'éprouve par une photo prise DANS la zone `Source/`, armée par le banc (collant),
// que la serrure refuse à toute passe qui ne l'admet pas. Limite de portée : l'exclusion d'une zone de l'état
// (`etatDeLArbre`) ne rougit qu'avec une zone sale dans l'arbre réel ; `projets/` n'a pas de banc.
import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { rmSync, writeFileSync } from 'node:fs'
import { syncBuiltinESMExports } from 'node:module'
import { join, resolve } from 'node:path'
import { ARMEMENT_DU_SOURCE, DEPOT } from './serrureDesProjets.mjs'
import { instanceDeDepot } from './depotGabarit.mjs'
import { photoArbre } from './photoArbre.mjs'

test('photoArbre : un chemin au nom impossible (ENAMETOOLONG, #2603) est absent', (t) => {
  const { racine } = instanceDeDepot({ fichiers: { 'garde.txt': 'commité' }, message: 'banc' })
  t.after(() => rmSync(racine, { recursive: true, force: true }))
  writeFileSync(join(racine, 'present.txt'), 'présent')
  writeFileSync(join(racine, 'impossible.txt'), 'impossible')
  const cible = resolve(racine, 'impossible.txt')
  const original = fs.lstatSync
  fs.lstatSync = (chemin, ...reste) => {
    if (resolve(String(chemin)) === cible) throw Object.assign(new Error('banc'), { code: 'ENAMETOOLONG' })
    return original(chemin, ...reste)
  }
  syncBuiltinESMExports()
  let photo
  try { photo = photoArbre(racine) } finally {
    fs.lstatSync = original
    syncBuiltinESMExports()
  }
  assert.equal(photo.erreur, null)
  const { empreintes } = JSON.parse(photo.texte)
  assert.deepEqual(Object.keys(empreintes), ['present.txt'])
})

test('photoArbre : la passe de la photo admet la zone Source/ armée', () => {
  process.env[ARMEMENT_DU_SOURCE] = '1'
  assert.equal(photoArbre(join(DEPOT, 'Source')).erreur, null)
})
