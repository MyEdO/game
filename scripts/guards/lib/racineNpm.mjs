// Le dépôt où `npm run <x>` se résout pendant l'évaluation d'UNE garde (#2125) : la racine npm du
// contexte (`scripts/hooks/repartition.mjs`, `construireContexte`, `racineNpmDe`), portée par la portée
// asynchrone de l'appel, jamais par une variable de module.
import { AsyncLocalStorage } from 'node:async_hooks'

const portee = new AsyncLocalStorage()

/** `fn()` évalué avec `dir` pour dépôt de résolution des scripts npm ; sa valeur (promesse comprise). */
export const sousRacineNpm = (dir, fn) => portee.run(dir || null, fn)

/** Le dépôt de résolution de la portée courante, ou `repli` hors de toute portée. */
export const racineNpmCourante = (repli = null) => portee.getStore() ?? repli

export const CONTRATS_DE_DERIVATION = [
  { fonction: racineNpmCourante, retour: { type: 'portee', nom: 'racine-npm', repli: 0 } },
  { fonction: sousRacineNpm, portee: { nom: 'racine-npm', valeur: 0, rappel: 1 } },
]
