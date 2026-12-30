/** La colonie gardée et reprise au stockage d'une suite. MyEdO/game#6506 */
import type { PartieDeLHote } from '../../src/hote/jouerLeJeu';
import { AUTO_SLOT, ecrireLaSauvegarde, lireLaSauvegarde, type AnySlot } from '../../src/hote/sauvegardes';
import type { Stockage } from '../../src/lib/stockage';
import { JEU, recharger, sauver } from './partie';

export const garder = (o: PartieDeLHote, stockage: Stockage, date: string, slot: AnySlot = AUTO_SLOT): boolean => ecrireLaSauvegarde(stockage, JEU, slot, sauver(o, date));

export function reprendre(stockage: Stockage, slot: AnySlot = AUTO_SLOT): PartieDeLHote | null {
  const save = lireLaSauvegarde(stockage, JEU, slot);
  return save && recharger(save);
}
