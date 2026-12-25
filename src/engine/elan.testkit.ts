/**
 * L'élan d'un combattant de test, posé par la porte (`engine/elan`).
 */
import { elanLu, type Elan } from './elan';

/** L'élan `n`, pour préparer un combattant de test. */
export const elanFixe = (n: number): Elan => elanLu(n);
