// EXEMPTION AU SITE des gardes de forme de `Source/` (#1739 #5526 #5536) : une exemption
// `{ fichier, ancre, jetons, raison, date }` couvre, sur la ligne que son ancre désigne, ses `jetons`
// premiers sites dans l'ordre de la ligne, et PAS UN DE PLUS. Consommateurs : les familles `mobilier`,
// `compose-soude` et `espace-ponctuation` de `scripts/raw/check-source-format.mjs`. Module ESM pur.
import { stripSpans } from '../../../src/data/schemas/source/decoupe/bloc.ts'
import { positionsDesAncres } from './stock.mjs'

/**
 * Pose les exemptions sur les sites `{ ligne, … }` d'UN fichier, dans l'ordre de la ligne — PUR. L'ancre
 * se cherche sur le texte débarrassé de ses ancres de page (`stripSpans`) ; un site au-delà des `jetons`
 * de son exemption reste un site.
 */
export function exempter(sites, fichier, texte, exemptions) {
  const entrees = exemptions.filter((e) => e.fichier === fichier)
  if (!entrees.length) return sites.map((s) => ({ ...s, exemption: null }))
  const contenu = texte.split('\n').map(stripSpans).join('\n')
  const ancres = positionsDesAncres(fichier, contenu, entrees.map((e) => e.ancre))
  const parAncre = new Map(entrees.map((e) => [e.ancre, e]))
  const vus = new Map()
  return sites.map((s) => {
    const exemption = parAncre.get(ancres.get(s.ligne))
    if (!exemption) return { ...s, exemption: null }
    const n = (vus.get(s.ligne) ?? 0) + 1
    vus.set(s.ligne, n)
    return { ...s, exemption: n <= exemption.jetons ? exemption : null }
  })
}

/** Les exemptions qui ne couvrent pas EXACTEMENT leurs `jetons` sites : `{ exemption, couverts }`. PURE. */
export const exemptionsFausses = (sites, exemptions) =>
  exemptions
    .map((e) => ({ exemption: e, couverts: sites.filter((s) => s.exemption === e).length }))
    .filter(({ exemption, couverts }) => couverts !== exemption.jetons)
