// Garde des RENVOIS « page N » du texte des livres de `Source/` (#1393, épique #1388). Le résolveur
// PUR `src/data/schemas/source/renvoi.ts` rend chaque renvoi en ADRESSE avec son niveau de preuve ; ce script
// l'applique à tout livre EXTRAIT dont la `langue` (`src/data/books.json`) a sa table de motifs
// (`MOTIFS_DE_RENVOI`) — aucun livre n'est nommé ici.
//
// VERDICT : un renvoi `introuvable` — un folio hors du livre sans autre ouvrage nommé, ou un ouvrage que le
// registre ne connaît pas — est refusé, nommé par `slug#occ :: p.N :: rang R` : la SECTION porteuse, le folio
// visé, et le rang du renvoi parmi ceux de la section vers ce folio, jamais une ligne. Geste : le titre du livre
// visé se déclare au champ `titresCites` de `src/data/books.json`.
//
// Re-run : node scripts/raw/check-renvois.mjs
import { REGISTRE_LIVRES, livreExtraitDe } from './_lib.mjs'
import { LECTEUR_DU_DISQUE, chapitresDuLecteur } from '../source/lieux.mjs'
import { MOTIFS_DE_RENVOI, indexerLivre, renvoisDuLivre, titresCitesPar } from '../../src/data/schemas/source/renvoi.ts'

/** Livres couverts : extraits, et dont la langue a ses motifs de renvoi. */
export const livresCouverts = (registre = REGISTRE_LIVRES) =>
  registre.filter((b) => livreExtraitDe(b.id, registre) && MOTIFS_DE_RENVOI[b.langue])

/** Livre indexé au lecteur `lecteur` (`chapitresDuLecteur`, `lieux.mjs`).
 *  @param {{ id: string, langue: string }} livre @param {import('../source/lieux.mjs').LecteurDesFolios} [lecteur] */
export const livreIndexe = (livre, lecteur = LECTEUR_DU_DISQUE) => indexerLivre(livre.id, livre.langue, chapitresDuLecteur(livre.id, lecteur), titresCitesPar(livre.id, REGISTRE_LIVRES))

/** RÉF d'un renvoi : section porteuse, folio visé, rang dans la section vers ce folio. */
export const refDeRenvoi = (r) => `${r.slug}#${r.occ} :: p.${r.renvoi.folio} :: rang ${r.rang}`

/** Sites d'UN livre indexé (PUR) : ses renvois introuvables. @returns {{ fichier: string, ref: string }[]} */
export const sitesDuLivre = (dir, livre) =>
  renvoisDuLivre(livre)
    .filter((r) => r.resolution.niveau === 'introuvable')
    .map((r) => ({ fichier: `${dir}/${r.fichier}`, ref: refDeRenvoi(r) }))

/** Sites de tous les livres couverts, lus au lecteur `lecteur`. */
export const scanAll = (livres = livresCouverts(), lecteur = LECTEUR_DU_DISQUE) => livres.flatMap((l) => sitesDuLivre(l.dir, livreIndexe(l, lecteur)))

function main() {
  const sites = scanAll()
  for (const s of sites) console.error(`${s.fichier} — ${s.ref} : folio hors du livre, ou ouvrage hors du registre`)
  console.log(`renvois introuvables : ${sites.length} (${livresCouverts().map((l) => l.abbr).join(', ')})`)
  if (sites.length) process.exitCode = 1
}

if (import.meta.main) main()
