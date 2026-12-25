// Les noms français des entrées du catalogue que le livre de cœur en VO décrit, lus à leur titre imprimé.
import { readText } from '../../raw/_lib.mjs'
import { LECTEUR_DU_DISQUE } from '../../source/lieux.mjs'
import { LIVRE_VO } from './traduction.mjs'

const DONNEES = 'src/data'
const CATALOGUES = ['etats', 'talents', 'qualities', 'psychology', 'traits', 'skills', 'symptoms', 'maladies']

const sansParenthese = (nom) => nom.replace(/\*/g, '').replace(/ \(.*$/, '').trim()

/** Le titre imprimé d'une adresse du livre de cœur en VO. */
function titreVO({ ch, parts }) {
  const { sec, secOcc = 1 } = parts?.[0] ?? {}
  return LECTEUR_DU_DISQUE.lire(LIVRE_VO.id, ch)?.sections.find((s) => s.slug === sec && s.occ === secOcc)?.title
}

/** Titre VO → nom français, pour chaque entrée du catalogue que le cœur en VO décrit. */
export function termesDuCatalogue() {
  const termes = {}
  for (const nom of CATALOGUES) {
    for (const { label, descRef, variants = [] } of JSON.parse(readText(`${DONNEES}/${nom}.json`))) {
      const vo = [descRef, variants.find((v) => v.when?.coeur === LIVRE_VO.coeur)?.descRef].find((d) => d?.book === LIVRE_VO.id)
      const titre = vo && titreVO(vo)
      if (titre) termes[sansParenthese(titre)] ??= sansParenthese(label)
    }
  }
  return termes
}
