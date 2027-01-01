import type { Plage } from './classementDeTrait';
import { hashSeed, makeRNG } from './dice';

/**
 * Valeur d'une fourchette pour son porteur, tirée entre ses bornes incluses sur une graine stable (le porteur,
 * l'id du Trait, son rang parmi ses homonymes). LDB 76 l.45 ; LDB 77 l.107 ; ZI 41 l.31 ; ZI 19 l.97 ; #1463.
 */
export function tirerLaFourchette(plage: Plage, graine: string): number {
  return makeRNG(hashSeed(`fourchette:${graine}`)).int(plage.min, plage.max);
}
