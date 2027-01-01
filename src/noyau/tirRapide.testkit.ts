import type { Get } from './flowTypes';

/** `tireurId` se déclare au Tir rapide à la pause, le Round se lance et, son rang venu, il prend `cibleId` pour cible :
 *  l'attaque attend son dé. LDB 11 l.97-103 */
export function tirerEnPremier(get: Get, tireurId: string, cibleId: string): void {
  get().fenetreChoisir('debutDuRound', 'viser', tireurId);
  get().fenetreValider('debutDuRound');
  get().declencherLeTirPreventif(tireurId, cibleId);
}
