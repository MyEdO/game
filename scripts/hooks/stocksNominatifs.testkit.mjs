/** Les diffs forgés des bancs de stocks. */
import { fileURLToPath } from 'node:url'
import { dirname, join } from 'node:path'
import { fichierNommePar } from '../guards/lib/sitesNominatifs.mjs'

export const RACINE = join(dirname(fileURLToPath(import.meta.url)), '..', '..')

/** Lecteur d'image qui rend `null` : la porte l'a, et le REPLI de ligne juge. C'est la voie que
 *  mesurent les diffs FABRIQUÉS ci-dessous, dont aucun fichier n'existe — un appel SANS lecteur,
 *  lui, est REFUSÉ (`croissanceDesStocks`, un compte sans image ment). */
export const REPLI = { lirePostImage: () => null }

export const liste = (ligne) => `export const L = [\n  ${ligne}\n]\n`

// ── #2223 : `apportDeFusion`, la fusion automatique en ENTRÉES, une branche par test ─────────────────

export const e = (texte) => ({ cle: fichierNommePar(texte), texte })
