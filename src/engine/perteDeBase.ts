import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { caracDeProfil } from './characteristics';
import { reconcilierLesBlessures } from './conditions';
import type { Applique } from './faits';
import type { CharKey, Combatant } from './types';

/** Retire `montant` à la Caractéristique `cle` du profil de `c` (`caracDeProfil`) et rend la perte. CRB 037 l.67 et
 *  CRB 038 l.210 : la fiche inclut les Avances, la perte porte d'abord sur la base ; si elle tombe à zéro, les Avances sont
 *  perdues aussi. */
export function perdreLaBase(c: Combatant, cle: CharKey, montant: number, log: Applique, cat: Catalogue): number {
  const avant = caracDeProfil(c, cle, cat);
  const avances = c.charAdvances?.[cle] ?? 0;
  const base = Math.max(0, avant - avances - montant);
  if (!base && c.charAdvances) c.charAdvances[cle] = 0;
  const perte = Math.max(0, avant - (base ? base + avances : 0));
  c.characteristics[cle] -= perte;
  reconcilierLesBlessures(c, log, cat);
  return perte;
}
