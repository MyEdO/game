import { readFileSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import booksData from '../../src/data/books.json' with { type: 'json' }
import { estLivreExtrait } from '../../src/data/schemas/source/livre-extrait.ts'
import { canoniser, relatifSousRacine } from '../docs/lib/chemin-mesure.mjs'
import { depotDe, worktreesDe } from '../guards/lib/gitPorte.mjs'
import { RACINE_DEPOT } from './adresses.mjs'

// Registre BRUT des livres, tel que `books.json` le porte — la lecture du fichier vit ICI et nulle
// part ailleurs, pour que tout consommateur puisse recevoir un registre FIXTURE par injection.
export const REGISTRE_LIVRES = booksData

/** Champs REQUIS de la DESCRIPTION d'un livre au texte privé (#7482), et ce que chacun porte : un nom, ou un chemin
 *  relatif au dossier de la description, que l'outillage lit (`entree`) ou écrit (`sortie`) — `marker` la sortie
 *  Marker, `decoupe` la liste de découpe, `dir` le dossier découpé. */
const CHAMPS_DE_DESCRIPTION = { id: 'nom', titre: 'nom', pdf: 'entree', marker: 'sortie', decoupe: 'sortie', dir: 'sortie' }

/** Cette clé de livre est-elle le chemin d'une description, et non un id du registre ? */
export const estUneDescription = (cle) => String(cle).endsWith('.json')

/** LÈVE si un des chemins qu'une description fait écrire, `[ce que c'est, chemin]`, est sous un arbre du dépôt : le
 *  texte d'un livre décrit est privé. */
export function exigerHorsDepot(ecrits) {
  const arbres = [RACINE_DEPOT, ...(worktreesDe(depotDe(RACINE_DEPOT)) ?? []).map((w) => w.chemin)].map((a) => canoniser(a))
  for (const [quoi, chemin] of ecrits)
    if (arbres.some((a) => relatifSousRacine(a, chemin) !== null)) throw new Error(`${quoi} est sous le dépôt (${chemin})`)
}

/** L'entrée d'un livre au TEXTE PRIVÉ, hors registre ou au registre sans être extrait, lue de sa description : chemins
 *  absolus, et le chemin de la description pour `id` comme pour `abbr`, afin que chaque résolution en aval la retrouve.
 *  LÈVE, nommée : fichier illisible, champ manquant, id d'un livre extrait du registre, description ou sortie sous un
 *  arbre du dépôt. */
function livreDecrit(cle, registre) {
  const chemin = resolve(cle)
  const lieu = `description de livre ${chemin}`
  const refus = (raison) => new Error(`${lieu} : ${raison}`)
  let brut
  try { brut = JSON.parse(readFileSync(chemin, 'utf8')) } catch (e) { throw refus(`illisible — ${e.message}`) }
  const manquants = Object.keys(CHAMPS_DE_DESCRIPTION).filter((c) => typeof brut?.[c] !== 'string' || !brut[c].trim())
  if (manquants.length) throw refus(`champ(s) manquant(s) : ${manquants.join(', ')}`)
  if (registre.some((b) => b.id === brut.id && estLivreExtrait(b))) throw refus(`l'id « ${brut.id} » est celui d'un livre extrait du registre src/data/books.json — passer l'id`)
  const chemins = Object.entries(CHAMPS_DE_DESCRIPTION).filter(([, porte]) => porte !== 'nom').map(([champ]) => [champ, resolve(dirname(chemin), brut[champ])])
  const sorties = chemins.filter(([champ]) => CHAMPS_DE_DESCRIPTION[champ] === 'sortie').map(([champ, c]) => [`${lieu} : \`${champ}\``, c])
  exigerHorsDepot([[`${lieu} : la description`, chemin], ...sorties])
  return { ...brut, ...Object.fromEntries(chemins), id: chemin, abbr: chemin }
}

/** L'entrée d'un livre EXTRAIT (porteur d'un `dir`) par sa CLÉ — son id STABLE au registre, ou le chemin `.json` de
 *  sa description hors du dépôt (`livreDecrit`, qui LÈVE sur une description refusée) — ou `null`.
 *  SEULE résolution clé → livre de l'outillage : un outil reçoit une clé, il ne compare rien lui-même. */
export const livreExtraitDe = (cle, registre = REGISTRE_LIVRES) =>
  estUneDescription(cle) ? livreDecrit(cle, registre) : registre.find((b) => b.id === cle && estLivreExtrait(b)) ?? null
