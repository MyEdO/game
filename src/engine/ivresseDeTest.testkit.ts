import type { ActiveEffect } from './types';
import { EFFET_D_IVRESSE } from './drunkenness';

/** L'effet d'ivresse d'un buveur de fixture au cœur 4e : `echecs` Tests de Résistance à l'alcool ratés, la rangée `rangee`
 *  tirée, sans échéance tant que le dessoûlage ne l'a pas fixée. LDB 09 l.475-485 */
export function effetDIvresseDeTest(echecs: number, rangee?: string): ActiveEffect {
  return { label: 'Ivresse', bonus: 0, duration: { scale: 'permanent' }, effectId: EFFET_D_IVRESSE, ivre: { echecs, ...(rangee ? { rangee } : {}) } };
}
