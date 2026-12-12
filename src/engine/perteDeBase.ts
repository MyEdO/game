import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { reconcilierLesBlessures } from './conditions';
import type { Applique } from './faits';
import type { CharKey, Combatant } from './types';

/** CRB 037 l.67 et 038 l.210 : la fiche inclut les Avances. La perte porte d'abord sur la base.
 *  Si elle tombe à zéro, les Avances sont perdues aussi. */
export function perdreLaBase(c: Combatant, cle: CharKey, montant: number, log: Applique, cat: Catalogue): number {
  const avant = c.characteristics[cle];
  const avances = c.charAdvances?.[cle] ?? 0;
  const base = Math.max(0, avant - avances - montant);
  if (!base && c.charAdvances) c.charAdvances[cle] = 0;
  c.characteristics[cle] = base ? base + avances : 0;
  reconcilierLesBlessures(c, log, cat);
  return avant - c.characteristics[cle];
}
