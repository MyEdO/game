/** Les registres qui portent des tickets, et ce qu'un commit doit à chacun. */
import { motifRattachement, numerosDeLaChaine, numerosFermes, numerosNusEnumeres } from '../guards/lib/fermetures.mjs'
import { lectureDuMessage } from '../guards/lib/sujetDeCommit.mjs'

/** Des numéros canoniques (`fermetures.mjs`) en nombres, dédupliqués et triés. PURE. */
const enNombres = (numeros) => [...new Set(numeros.map(Number))].sort((a, b) => a - b)

/** Les numéros que les chaînes de rattachement (`motifRattachement`) de `texte` citent. PURE. */
const numerosRattaches = (texte) => enNombres([...texte.matchAll(motifRattachement())].flatMap((m) => numerosDeLaChaine(m[0])))

/**
 * Ce que lit une décision de la porte dans le `message` que git enregistre (`lectureDuMessage`, sous le
 * caractère de commentaire `commentaire`) : ses fermetures sur ses `exigences`, ses rattachements et ses
 * trailers sur ses `satisfactions`. PURE.
 * @param {{ message: string, commentaire?: string }} entree
 * @returns {{ satisfactions: string, fermes: () => number[], nus: () => number[], refs: () => number[] }}
 */
export function lectureDeLaPorte({ message, commentaire = '#' }) {
  const { exigences, satisfactions } = lectureDuMessage(message, { commentaire })
  return {
    satisfactions,
    fermes: () => enNombres(numerosFermes(exigences)),
    nus: () => enNombres(numerosNusEnumeres(exigences)),
    refs: () => numerosRattaches(satisfactions),
  }
}


// ── Registres PORTEURS de ticket (prévention #434/#487, généralisée #1825) ────────────────────────
// Certains registres du dépôt portent, entrée par entrée, la DETTE que doit un ticket : le manifeste
// éditorial porte la dette d'IMPLÉMENTATION d'un topic (`ticket: "#N"` / `bloque: "…#N…"`), le
// registre des domaines de l'Atlas porte la dette d'EXTRACTION d'une aire. Fermer #N en le laissant
// dans l'un d'eux laisse une marque « dette : #N » dans ce que ces registres alimentent, et l'issue
// fermée à tort : la marque se retire dans le MÊME commit que la fermeture.
//
// La LISTE de ces registres est de la DONNÉE (`scripts/hooks/registres-porteurs.json`) : ce hook n'en
// NOMME aucun, il boucle et cherche `#N` dans le contenu EMPORTÉ de chacun. Un registre porteur de
// plus = une ligne de donnée, zéro ligne ici. Chaque entrée porte son `chemin` et, quand le registre
// alimente un artefact généré, la commande `apres` qui le régénère.
// Pourquoi un SCANNER D'OCTETS et pas les lecteurs typés de chaque registre : ce qui se juge est le
// contenu que le commit EMPORTE (`commit.contenu`, l'index du commit), pas le
// disque de travail que ces lecteurs lisent — deux sources différentes, deux verdicts différents.
// La LISTE se lit par CETTE MÊME couture, et AU MOMENT de l'évaluation — jamais à l'import : un
// hook ne lève jamais (une lecture à l'import rendrait la porte ENTIÈRE muette sur une liste cassée), et
// la liste jugée est celle du COMMIT, comme les registres qu'elle nomme — pas celle d'un autre arbre.
// Liste illisible ou absente : seule l'évaluation de FERMETURE refuse, en nommant la cause (on ne
// peut pas prouver qu'aucun registre ne porte le ticket) ; toutes les autres portes restent intactes.
const LISTE_DES_PORTEURS = 'scripts/hooks/registres-porteurs.json'
const TICKET_RE = /#(\d+)/g

/** La liste des registres porteurs telle que le commit l'EMPORTE. LÈVE en nommant la cause —
 *  `evaluateRegistresPorteurs` la rattrape et la transforme en refus de FERMETURE. */
export function registresPorteursDuCommit(lireRegistreEmporte) {
  const brut = lireRegistreEmporte(LISTE_DES_PORTEURS)
  if (typeof brut !== 'string' || !brut.trim()) throw new Error('absente du contenu emporté par le commit')
  let liste
  try {
    liste = JSON.parse(brut)
  } catch (e) {
    throw new Error(`JSON illisible — ${String(e.message ?? e)}`, { cause: e })
  }
  if (!Array.isArray(liste)) throw new Error('la liste n’est pas un tableau')
  const fautives = liste.filter((r) => !r || typeof r.chemin !== 'string' || !r.chemin)
  if (fautives.length) throw new Error(`${fautives.length} entrée(s) sans \`chemin\``)
  return liste
}

/** Tickets `#N` référencés par le CONTENU d'un registre porteur. `null`/vide → ensemble vide. */
export function ticketsDuRegistre(contenu) {
  const nums = new Set()
  if (!contenu) return nums
  for (const m of contenu.matchAll(TICKET_RE)) nums.add(Number(m[1]))
  return nums
}

/**
 * Décision « fermeture d'un ticket encore porté par un registre » (PURE, testable).
 * `lireRegistreEmporte(chemin)` renvoie la version que le commit EMPORTE (ou `null`) — la LISTE des
 * registres porteurs se lit par cette même couture, ici, jamais à l'import.
 * Le refus NOMME le fichier qui porte encore `#N` — sans quoi il faudrait deviner lequel.
 * @param {{ message: string, commentaire?: string, lireRegistreEmporte?: (chemin: string) => string|null }} entree
 * @returns {{ reason: string } | null}
 */
export function evaluateRegistresPorteurs({ message, commentaire, lireRegistreEmporte = () => null }) {
  const issues = lectureDeLaPorte({ message, commentaire }).fermes()
  if (issues.length === 0) return null
  let registres
  try {
    registres = registresPorteursDuCommit(lireRegistreEmporte)
  } catch (e) {
    // On ne peut pas PROUVER qu'aucun registre ne porte ces tickets : la fermeture se refuse, en
    // nommant la cause. Le reste de la porte ne dépend pas de cette liste et reste intact.
    return {
      reason:
        `⚠ Fermeture de ${issues.map((n) => `#${n}`).join(', ')} impossible à juger : la liste des `
        + `registres PORTEURS de ticket (\`${LISTE_DES_PORTEURS}\`) est inexploitable — ${String(e.message ?? e)}. `
        + `Sans elle, rien ne prouve qu'aucun registre ne porte encore ce(s) ticket(s) : rétablir la `
        + `liste dans le commit, puis re-committer.`,
    }
  }
  const retenus = []
  for (const registre of registres) {
    const tickets = ticketsDuRegistre(lireRegistreEmporte(registre.chemin))
    const stuck = issues.filter((n) => tickets.has(n))
    if (stuck.length) retenus.push({ registre, stuck })
  }
  if (!retenus.length) return null
  const detail = retenus
    .map(({ registre, stuck }) =>
      `${stuck.map((n) => `#${n}`).join(', ')} dans ${registre.chemin}`
      + (registre.apres ? ` (puis \`${registre.apres}\`)` : ''))
    .join(' ; ')
  return {
    reason:
      `⚠ Fermeture de ${[...new Set(retenus.flatMap((r) => r.stuck))].sort((a, b) => a - b).map((n) => `#${n}`).join(', ')} `
      + `alors que ce(s) ticket(s) figure(nt) encore dans un registre PORTEUR (contenu emporté par le `
      + `commit) : ${detail}. La marque se retire dans le MÊME commit que la fermeture — retirer `
      + `l'entrée, rejouer la régénération quand il y en a une, puis re-committer.`,
  }
}
