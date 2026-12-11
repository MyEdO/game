/**
 * Mise en place d'un combat — MODULE FEUILLE (n'importe RIEN de combatFlow ; combatFlow le ré-exporte).
 * Extrait du corps de `store.lancerLeCombat` les points NOMMÉS surchargeables, pour ouvrir des coutures
 * d'extension (cf. refonte par hooks, plan transient-dancing-shamir.md) sans éditer le monolithe.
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

/**
 * Initiative d'un combattant au début du combat — POINT NOMMÉ, seam de la règle optionnelle « méthode
 * d'Initiative » (`combat-methode-initiative`). Combat instinctif (LDB 10 : +10 × niveau) toujours ajouté via
 * `talentInitiativeBonus`. Le `rng` est passé par l'appelant (un `rng.int(1,10)` par combattant dans
 * `roll-i`/`roll-bi`) → l'ordre de tirage est préservé par la boucle appelante.
 *  - `fixed-i` (DÉFAUT) : tri par Initiative, SANS dé (LDB 13 l.29 ; ne consomme pas le RNG).
 *  - `roll-i` : 1d10 + Initiative (méthode aléatoire optionnelle, LDB 13 l.40).
 *  - `roll-bi` : 1d10 + Bonus d'Initiative + Bonus d'Agilité (méthode aléatoire optionnelle).
 */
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

/**
 * Ordre d'initiative (`battle.order`) à partir des combattants (Initiative DÉJÀ fixée) : trie par Initiative
 * (`initiativeOrder`), puis place les porteurs d'arme « Lente » en dernier (LDB 62 l.331). À l'échelle MER, EXCLUT
 * les PASSAGERS (`isPassengerInBattle` : équipage d'une coque — le NAVIRE agit en unité, MDG 14), et les montures sans
 * tour propre sous `cat` (`isControlledMount`). Les exclus RESTENT dans `battle.combatants` ; seul leur slot d'`order`
 * est retiré. LDB 14 l.182 ; CRB 115 l.274. PUR.
 * `rng` : départage RAW des égalités EXACTES d'Initiative+Agilité par Test d'Agilité (LDB 13 l.31),
 * propagé à `initiativeOrder`.
 */
export function combatOrder(all: Combatant[], merScale: boolean, rng: RNG, cat: Catalogue): string[] {
  // Exclus de l'ordre, restés dans `combatants` : PASSAGERS de coque (MDG 14) et montures sans tour propre
  // (`isControlledMount`, LDB 14 l.182 ; CRB 115 l.274).
  const ordered = initiativeOrder(all, rng).filter((c) => !isPassengerInBattle(c, all, merScale) && !isControlledMount(c, cat));
  return [...ordered.filter((c) => !strikesLast(c.weapons)), ...ordered.filter((c) => strikesLast(c.weapons))].map((c) => c.id);
}
