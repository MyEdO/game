import type { Flow } from './flowCore';

/** `suite` jouée après `avant`, seule sans lui. PUR. */
export const flowALaSuite = <E, T, C, D>(avant: Flow<E, T, C, D> | undefined, suite: Flow<E, T, C, D>): Flow<E, T, C, D> =>
  (avant ? { kind: 'sequence', etapes: [avant, suite] } : suite);
