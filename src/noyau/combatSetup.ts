/**
 * Mise en place d'un combat — MODULE FEUILLE (n'importe RIEN de combatFlow ; combatFlow le ré-exporte) : l'Initiative
 * d'ouverture et l'ordre qu'elle donne.
 */
import type { Combatant } from '../engine/types';
import type { RNG } from '../engine/dice';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { baseWithTraits, bonus, effectiveChar } from '../engine/characteristics';
import { talentInitiativeBonus } from '../engine/combatFeatures/dispatch';
import { rule } from '../engine/policy';
import { initiativeOrder } from '../engine/combat';
import { strikesLast } from '../engine/qualities/dispatch';
import { isPassengerInBattle } from './monde/shipPostes';
import { isControlledMount } from './mount';

/** Initiative d'un combattant à l'ouverture d'un combat au cœur 4e, selon `combat-methode-initiative`, Combat instinctif
 *  compris (`talentInitiativeBonus`). LDB 13 l.29, l.40 ; LDB 10 (Combat instinctif) */
export function rollInitiative(c: Combatant, rng: RNG): number {
  const talent = talentInitiativeBonus(c);
  switch (rule('combat-methode-initiative')) {
    case 'fixed-i':
      return baseWithTraits(c, 'initiative') + talent;
    case 'roll-bi':
      return rng.int(1, 10) + bonus(baseWithTraits(c, 'initiative')) + bonus(effectiveChar(c, 'agilite')) + talent;
    default: // 'roll-i'
      return baseWithTraits(c, 'initiative') + rng.int(1, 10) + talent;
  }
}

/** Le départage d'un ordre d'Initiative : les combattants, Initiative déjà fixée, dans l'ordre où ils agissent. */
export type Departage = (all: readonly Combatant[]) => Combatant[];

/** Le départage du cœur 4e (`initiativeOrder`) : Initiative, puis Agilité, puis un Test d'Agilité tiré par `rng`.
 *  LDB 13 l.31 */
export const departageEn4e = (rng: RNG): Departage => (all) => initiativeOrder([...all], rng);

/** L'ordre de deux combattants au cœur 5e : Initiative de combat décroissante, puis Initiative décroissante ; `0` pour une
 *  égalité exacte, que tranche un Test d'Initiative opposé. CRB 033 l.29 */
export const comparerEn5e = (a: Combatant, b: Combatant): number =>
  (b.initiative ?? 0) - (a.initiative ?? 0) || baseWithTraits(b, 'initiative') - baseWithTraits(a, 'initiative');

/** Le départage du cœur 5e (`comparerEn5e`) : une égalité exacte garde l'ordre d'entrée. CRB 033 l.29 */
export const departageEn5e: Departage = (all) => [...all].sort(comparerEn5e);

/**
 * Ordre d'Initiative (`battle.order`) des combattants triés par `departage` (celui du cœur 4e par défaut, tiré par `rng`), les porteurs d'arme Lente en dernier, sans les
 * PASSAGERS de coque à l'échelle MER (`isPassengerInBattle`) ni les montures sans tour propre (`isControlledMount`), qui
 * restent dans `battle.combatants`. LDB 62 l.331 ; MDG 14 ; LDB 14 l.182 ; CRB 115 l.274
 */
export function combatOrder(all: Combatant[], merScale: boolean, rng: RNG, cat: Catalogue, departage: Departage = departageEn4e(rng)): string[] {
  const ordered = departage(all).filter((c) => !isPassengerInBattle(c, all, merScale) && !isControlledMount(c, cat));
  return [...ordered.filter((c) => !strikesLast(c.weapons)), ...ordered.filter((c) => strikesLast(c.weapons))].map((c) => c.id);
}
