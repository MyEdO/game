import { isDeepStrictEqual } from 'node:util'
import { ForksPoolWorker } from 'vitest/node'

/** Worker `forks` de Vitest que `Pool.schedule` ne réemploie que pour un fichier de même environnement, tant que son
 *  tas, relevé à la fin de son dernier fichier, reste sous `tasMo`. */
class OuvrierRenouvele extends ForksPoolWorker {
  name = 'forks-renouveles'
  reportMemory = true
  #environnement
  #tasMaxOctets
  #tasOctets = 0

  constructor(options, tasMo) {
    super(options)
    this.#environnement = options.environment
    this.#tasMaxOctets = tasMo * 2 ** 20
  }

  deserialize(donnees) {
    const message = super.deserialize(donnees)
    this.#tasOctets = message?.usedMemory ?? this.#tasOctets
    return message
  }

  canReuse({ context: { environment } }) {
    return this.#tasOctets < this.#tasMaxOctets
      && environment.name === this.#environnement.name
      && isDeepStrictEqual(environment.options, this.#environnement.options)
  }
}

/** Valeur de `test.pool` : des workers `forks` renouvelés dès que leur tas atteint `tasMo` (#5041). */
export function forksRenouveles(tasMo) {
  return { name: 'forks-renouveles', createPoolWorker: (options) => new OuvrierRenouvele(options, tasMo) }
}
