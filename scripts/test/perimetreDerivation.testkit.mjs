/** Les dépôts des bancs de la dérivation. */
import { mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

export const dossierDe = (t) => {
  const d = mkdtempSync(join(tmpdir(), 'derivation-contrat-'))
  t.after(() => rmSync(d, { recursive: true, force: true }))
  return d
}
export const fichiersMemos = (d, nom) => readdirSync(d).filter((f) => f.startsWith(nom + '.') && f.endsWith('.json')).map((f) => join(d, f))
export const images = { base: 'sha', tete: null, touches: [], post: [], avant: [] }
/** Une dérivation qui retient le seul test touché `fichier`. */
export const deriveDe = (fichier) => ({ retenus: new Map([[fichier, { nature: 'touché', distance: 0, rang: 0, touche: fichier }]]), signaux: new Map(), toolchain: [], vitest: [], node: [fichier], nonResolus: [], setup: [], modules: 1 })
