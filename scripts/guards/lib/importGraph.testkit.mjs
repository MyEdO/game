/** Les images du graphe d'imports. */
import { tmpdir } from 'node:os'
import { resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

export const RACINE = fileURLToPath(new URL('../../..', import.meta.url))

/** Un ensemble de fichiers en mémoire, sous une racine qui n'existe pas sur le disque. */
export function ensembleEnMemoire(textes) {
  const racine = resolve(tmpdir(), 'import-graph-ensemble-absent').split('\\').join('/')
  const abs = (rel) => `${racine}/${rel}`
  const parAbs = new Map(Object.entries(textes).map(([rel, texte]) => [abs(rel), texte]))
  return {
    racine,
    abs,
    arbre: { existe: (a) => parAbs.has(a), lire: (abss) => new Map(abss.map((a) => [a, parAbs.get(a) ?? null])), fichiers: [...parAbs.keys()] },
  }
}
