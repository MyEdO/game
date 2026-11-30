// Un chemin PRODUIT par un générateur du dépôt, jamais une source manuscrite : cible d'un générateur de
// docs (`estCiblePure`, scripts/docs/lib/cibles-generees.mjs) ou chemin sous une destination des miroirs
// d'agents (`DESTINATIONS`, scripts/agents/compat-core.mjs). Lu par le lien fiche ↔ porteur
// (`defautsDeLien`, scripts/guards/memoire-forme.mjs).
import { estCiblePure } from '../../docs/lib/cibles-generees.mjs'
import { DESTINATIONS } from '../../agents/compat-core.mjs'

/** `true` si `chemin` (relatif à la racine, `/`) est généré. PURE. @param {string} chemin */
export const estCheminGenere = (chemin) =>
  estCiblePure(chemin) || DESTINATIONS.some((racine) => chemin === racine || chemin.startsWith(`${racine}/`))
