import type { CharKey, Combatant } from './types';
import { d10, type RNG } from './dice';
import type { ExposureKind } from './exposure';

/** LDB 18 l.330, l.334, l.340, l.342 ; CRB 037 l.57-67 */
export const PREMIER_ECHEC: Record<ExposureKind | 'faim' | 'soif', CharKey[]> = {
  froid: ['capacite-de-tir', 'agilite', 'dexterite'],
  chaleur: ['intelligence', 'force-mentale'],
  faim: ['force', 'endurance'],
  soif: ['intelligence', 'force-mentale', 'sociabilite'],
};

export const EFFET_D_EXPOSITION: Record<ExposureKind, string> = { froid: 'exposition-froid', chaleur: 'exposition-chaleur' };

function touche(cause: keyof typeof PREMIER_ECHEC, echecs: number, key?: CharKey): boolean {
  return echecs >= 2 || (echecs === 1 && !!key && PREMIER_ECHEC[cause].includes(key));
}

/** LDB 18 l.342 */
export function hungerCharPenalties(c: Combatant, key: CharKey): number[] {
  return touche('faim', c.hunger?.failures ?? 0, key) ? [-10] : [];
}

/** LDB 18 l.340 */
export function thirstCharPenalties(c: Combatant, key: CharKey): number[] {
  return touche('soif', c.thirst?.failures ?? 0, key) ? [-10] : [];
}

/** Un Désavantage par cause, dont le second échec étend la portée. CRB 037 l.57-67 */
export function desavantagesDePrivation(c: Combatant, key?: CharKey): number {
  const echecs = (kind: ExposureKind) => c.activeEffects?.filter((e) => e.effectId === EFFET_D_EXPOSITION[kind]).length ?? 0;
  return [
    touche('faim', c.hunger?.failures ?? 0, key), touche('soif', c.thirst?.failures ?? 0, key),
    touche('froid', echecs('froid'), key), touche('chaleur', echecs('chaleur'), key),
  ].filter(Boolean).length;
}

/** LDB 18 l.330-342 ; CRB 037 l.57-67 */
export function degatsDePrivation(be: number, rng: RNG): number {
  return Math.max(1, d10(rng) - be);
}
