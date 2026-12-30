/**
 * LE PONT DE COMBAT — le combattant que la console d'un hôte porte à l'ouverture d'un combat (pause de Round,
 * personne n'agit encore). Lecteur PUR, partagé par tout hôte qui lit la partie.
 */
import type { Combatant } from '../engine/types';
import type { Jeu } from './etat';
import { isOutOfAction } from '../engine/poseDesEtats';
import { controlsCombatant } from './netOwnership';
import { inBattleId } from './monde/combatants';

/** Le combattant du pont à l'ouverture : un combattant vivant que le siège local pilote, à défaut un héros vivant
 *  (partie conduite par l'IA), à défaut un combattant piloté, et seulement en dernier recours la tête de
 *  l'initiative — qui, sur une embuscade, est un ennemi. */
export function pontDOuverture(s: Jeu): Combatant | undefined {
  const battle = s.battle;
  if (!battle) return undefined;
  const ordonnes = battle.order.map((id) => inBattleId(battle, id)).filter((c): c is Combatant => !!c);
  const debout = ordonnes.filter((c) => !isOutOfAction(c));
  return debout.find((c) => controlsCombatant(s, c))
    ?? debout.find((c) => c.camp === 'groupe')
    ?? ordonnes.find((c) => controlsCombatant(s, c))
    ?? inBattleId(battle, battle.order[0]);
}
