/**
 * Garde unique de reprise du combat — « une modale / une pause empêche-t-elle l'IA d'avancer ? ».
 *
 * Les quatre sites de reprise (`resumeEnemyTurn`, `resumeSuspendedAI`, `advanceTurn`,
 * `maybeRunEnemyTurn`) lisent UNE définition de la liste des `pending*` bloquants ; ce que chacun
 * surveille en propre (`pendingCast` ? `pendingRoundStart` ?) est explicite via `opts`.
 *
 * Module FEUILLE : n'importe RIEN de `combatFlow`.
 */
import type { ArbiterState } from './modalArbiter';
import { enAttenteDUnRetour } from './sieges';

/**
 * Une modale de combat (ou la pause de Round), ou l'attente du retour d'un joueur (`enAttenteDUnRetour`), bloque-t-elle
 * l'avancée/reprise de l'IA ?
 * `opts` dit ce que chaque site surveille en propre :
 *  - `cast`       (défaut `true`)  : `resumeSuspendedAI` ne teste PAS `pendingCast`.
 *  - `roundStart` (défaut `false`) : `maybeRunEnemyTurn` teste `pendingRoundStart` ici
 *    (`advanceTurn` le fait par un `return` séparé en amont).
 */
export function combatAdvanceBlocked(
  s: ArbiterState,
  opts?: { cast?: boolean; roundStart?: boolean },
): boolean {
  if (!s.battle || s.battle.over || enAttenteDUnRetour(s)) return true;
  if ((opts?.roundStart ?? false) && s.pendingRoundStart) return true;
  if ((opts?.cast ?? true) && s.pendingCast) return true;
  // NB : la Maladresse et la révélation sont des ÉTAPES de `pendingCascade` (#942 L8), déjà couvertes. Les lister
  // à part créait une 2ᵉ source de vérité désynchronisable → soft-lock.
  // Une défense vivante attend SA fenêtre (#1765) : le combat n'avance pas par-dessus.
  if (s.pendingFateSave || s.pendingCascade || s.pendingDefense) return true;
  return false;
}
