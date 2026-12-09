/**
 * L'élan d'un combattant de test, posé par la porte (`engine/elan`).
 */
import { ELAN_NUL, poserLElan, type Elan } from './elan';

/** L'élan `n`, pour préparer un combattant de test. */
export function elanFixe(n: number): Elan {
  const porteur = { advantage: ELAN_NUL };
  poserLElan(porteur, n);
  return porteur.advantage;
}
