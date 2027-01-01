/**
 * LA CHARGE D'UNE ÉTAPE : le jet qu'une étape joue sous `CascadeStepMeta` (l'attaque due `coup`, l'incantation due `incantation`),
 * ce que ses influences y ont fait vivant sur l'étape elle-même (`PendingBase`). Lue et réécrite sans l'état.
 */
import { tableTotale } from '../lib/tableTotale';
import type { CascadeStep } from './pendings/cascade';
import type { CascadeStepMeta } from './pendings/metaDEtape';
import type { PendingBase } from './fluxDeJet/contrat';

type CleDeCharge = 'coup' | 'incantation';
/** La charge que porte la clé `C`. */
type Charge<C extends CleDeCharge> = NonNullable<CascadeStepMeta[C]>;

/** Ce qu'une influence range sur l'étape, table TOTALE sur `PendingBase`. */
const INFLUENCES: Record<keyof PendingBase, true> = {
  rerolled: true, relanceImposee: true, relanceTenue: true, avantageAchete: true, sansMalus: true, modificateurJoue: true, effort: true, deImpose: true,
  chefDeGuerrePris: true, forcee: true, decidee: true, menace: true, sansDe: true, fixed: true,
};
const estUneInfluence = (cle: string): boolean => Object.prototype.hasOwnProperty.call(INFLUENCES, cle);

/** Les influences que porte `o`. */
const influencesDe = (o: PendingBase): PendingBase =>
  Object.fromEntries(Object.entries(o).filter(([cle, valeur]) => estUneInfluence(cle) && valeur !== undefined));

/** Le jet que l'étape `step` porte sous `cle`, avec ses influences ; `null` : elle n'en porte pas. PUR. */
export function chargeDeLEtape<C extends CleDeCharge>(step: Pick<CascadeStep, 'meta'> & PendingBase | null | undefined, cle: C): (Charge<C> & PendingBase) | null {
  const due = step?.meta?.[cle];
  return step && due ? { ...due, ...influencesDe(step) } : null;
}

/** L'étape `step` portant `jet` sous `cle` : le dû dans sa charge, ses influences sur l'étape. PUR. */
export function avecLaCharge<C extends CleDeCharge>(step: CascadeStep, cle: C, jet: Charge<C> & PendingBase): CascadeStep {
  const sansInfluence = tableTotale(Object.keys(influencesDe(step)), () => undefined);
  const due = Object.fromEntries(Object.entries(jet).filter(([champ, valeur]) => !estUneInfluence(champ) && valeur !== undefined));
  return { ...step, ...sansInfluence, ...influencesDe(jet), meta: { ...step.meta, [cle]: due } };
}
