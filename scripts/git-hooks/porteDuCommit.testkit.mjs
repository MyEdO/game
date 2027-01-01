/** Les soldes forgés des bancs de la porte du commit. */
import { fileURLToPath } from 'node:url'

export const TODAY = '2026-07-14'
/** La racine du dépôt, ancrée sur l'emplacement de ce banc. */
export const RACINE = fileURLToPath(new URL('../../', import.meta.url))
export const VERIFIE_OK = 'VERIFIE: relu le diff complet, lancé npm test et vérifié les 3 fichiers touchés à la main.'
export const REFUTATION_OK = 'Un juge adversarial a rejoué le diff contre le DoD du ticket, tenté 2 contournements, aucun ne passe.'

export const solde = ({ restes = 'RAS', verdict = 'CONFIRMÉ', date = TODAY } = {}) =>
  `${VERIFIE_OK}\n\n## Restes\n${restes}\n\n## Réfutation\nverdict: ${verdict}\n${REFUTATION_OK}\n\n(${date})\n`

/** Le lecteur de soldes d'`evaluate` (`readSoldes`) qui lit chacun par `lire(n)`. */
export const parTicket = (lire) => (ns) => ns.map(lire)

// ── validateRefFile ──────────────────────────────────────────────────────────────────────────────
export const refFile = ({ verdict = 'CONFIRMÉ', desc = REFUTATION_OK } = {}) => `## Réfutation\nverdict: ${verdict}\n${desc}\n`

// ── analyzeDiffDuCommit ────────────────────────────────────────────────────────────────────────────
export const entree = (plus, moins, chemin) => ({ plus, moins, chemins: [chemin] })

// ── Diagnostic git intégral (#2285) ───────────────────────────────────────────────────────────
export const stderr2285 = `${'ligne diagnostique longue\n'.repeat(45)}CAUSE TARDIVE 2285`

// ── #2328 : une FUSION EN COURS se juge sur son APPORT PROPRE, sans trailers de livraison ──────────
/** Un écran de `lignes` lignes numérotées. */
export const ecranDe = (lignes, marque = 'l') => `${Array.from({ length: lignes }, (_, i) => `export const ${marque}${i} = ${i}`).join('\n')}\n`
