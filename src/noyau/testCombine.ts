import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { testValue, type TestDesigne } from '../engine/skills';
import type { Combatant, Difficulty } from '../engine/types';
import { effectiveTarget, libelleDuTeste } from './rollSeam';
import type { CascadeSecondRead } from './pendings/cascade';

/** La seconde lecture, par `acteur`, du dé d'un Test combiné à la Difficulté `difficulty` : ce que teste `teste`. LDB 12 l.202-208 */
export function secondeLecture(acteur: Combatant, teste: TestDesigne, difficulty: Difficulty, cat: Catalogue): CascadeSecondRead {
  const base = testValue(acteur, teste, undefined, cat);
  return { label: libelleDuTeste(teste, cat), teste: structuredClone(teste), base, ...effectiveTarget(acteur, teste, difficulty, base, cat), difficulty };
}
