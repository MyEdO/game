/**
 * La règle optionnelle « Prêchez ma sœur ! ». LDB 40 l.40-42
 */
import { Difficulty } from './types';

/** Ordre des Difficultés du plus FACILE au plus DIFFICILE (LDB 12) — base d'un décalage d'un cran. */
const DIFF_ORDER: Difficulty[] = [
  'tresFacile', 'facile', 'accessible', 'intermediaire', 'complexe', 'difficile', 'tresDifficile', 'presqueImpossible', 'impossible',
];

/** La Difficulté d'une Prière `base`, un cran plus dure quand elle est murmurée (`discreet`), bornée au barème. LDB 40 l.42 */
export function discreetPrayerDifficulty(base: Difficulty, discreet: boolean): Difficulty {
  if (!discreet) return base;
  const i = DIFF_ORDER.indexOf(base);
  return i >= 0 && i < DIFF_ORDER.length - 1 ? DIFF_ORDER[i + 1] : base;
}
