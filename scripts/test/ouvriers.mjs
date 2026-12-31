import { isDeepStrictEqual } from 'node:util'
import { ForksPoolWorker } from 'vitest/node'

/** Worker `forks` de Vitest que `Pool.schedule` ne réemploie que pour un fichier de même environnement, tant que son
 *  tas, relevé à la fin de son dernier fichier, reste sous `tasMo`. Un fichier que `prendre` refuse est rendu sans être joué. */
class OuvrierRenouvele extends ForksPoolWorker {
  name = 'forks-renouveles'
  reportMemory = true
  #environnement
  #tasMaxOctets
  #tasOctets = 0
  #prendre

  constructor(options, tasMo, prendre) {
    super(options)
    this.#prendre = prendre
    this.#environnement = options.environment
    this.#tasMaxOctets = tasMo * 2 ** 20
  }

  send(message) {
    if (message.type !== 'run' || !this.#prendre) return super.send(message)
    return this.#envoyerCeQuiEstPris(message)
  }

  async #envoyerCeQuiEstPris(message) {
    const pris = await Promise.all(message.context.files.map(({ filepath }) => this.#prendre(filepath)))
    const files = message.context.files.filter((_, rang) => pris[rang])
    if (files.length) super.send({ ...message, context: { ...message.context, files } })
    else this.fork.emit('message', { __vitest_worker_response__: true, type: 'testfileFinished' })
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

/** Valeur de `test.pool` : des workers `forks` renouvelés dès que leur tas atteint `tasMo` (#5041), qui ne jouent que les
 *  fichiers dont `prendre(chemin absolu)` rend `true` (`reglagesDeLaFile`, scripts/test/fileCommune.mjs), tous sans lui. */
export function forksRenouveles(tasMo, prendre) {
  return { name: 'forks-renouveles', createPoolWorker: (options) => new OuvrierRenouvele(options, tasMo, prendre) }
}
