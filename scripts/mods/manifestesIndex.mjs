import { INDEX } from '../guards/lib/git/reperes.mjs'
import { ceQuEmporteLIndex } from '../guards/lib/git/changements.mjs'
import { entreesDe, listerImage } from '../guards/lib/git/images.mjs'
import { MANIFESTE, SKILLS, racinesDeModsParmi } from './racines.mjs'

/** Les manifestes réguliers que le commit emporte, parmi les chemins candidats de l'index.
 *  @param {import('../guards/lib/gitPorte.mjs').Depot} depot @param {Iterable<string>} chemins */
export function manifestesReguliersDeLIndex(depot, chemins) {
  const candidats = racinesDeModsParmi(chemins).map((racine) => racine + MANIFESTE)
  if (!candidats.length) return []
  const apport = ceQuEmporteLIndex(depot)
  const emportes = new Set([...listerImage(depot, apport.base, SKILLS), ...apport.chemins('ACMRT', [SKILLS])])
  const entrees = entreesDe(depot, INDEX, candidats)
  return candidats.filter((rel) => emportes.has(rel) && ['100644', '100755'].includes(entrees.get(rel)?.mode))
}
