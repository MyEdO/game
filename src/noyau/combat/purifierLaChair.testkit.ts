/**
 * Pilote du chemin RÉEL de la rangée 81-87 de la Colère des dieux (« Purifier la chair », `LDB 40 l.72`) :
 * `applyMiscast` → `finishMiscast` → `runCombatFlow`, palier `onFailHard` atteint par un Test de Résistance raté sur 99.
 */
import type { Banc } from '../banc.testkit';
import { applyMiscast } from './contrecoupDuSort';
import { avanceJusquAuGenre, draineEtapes } from '../cascade.testkit';
import type { Combatant } from '../../engine/types';

/** Joue la Colère des dieux sur `porteur`, la rangée posée, jusqu'au palier `onFailHard` ; rend le héros vivant du combat. */
export function jouerPurifierLaChair(banc: Banc, porteur: Combatant): Combatant {
  applyMiscast(banc.getState, banc.setState, porteur, 'colere');
  avanceJusquAuGenre(banc.getState, 'testDeclenche', (e) => (e.table && !e.table.result ? 81 : undefined));
  draineEtapes(banc.getState, 50, (e) => (e.target != null ? 99 : undefined));
  return banc.getState().battle!.combatants.find((x) => x.id === porteur.id)!;
}
