import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { TestDesigne } from '../engine/skills';
import { cibleMesuree } from '../engine/tests';
import type { Combatant, ContexteDeTest, Difficulty, ModLine } from '../engine/types';
import { libelleDuTeste } from './rollSeam';
import { rollStep } from './jetMonte';
import type { CascadeSecondRead } from './pendings/cascade';

/** La seconde lecture, par `actor`, du dé d'un Test combiné à la Difficulté `difficulty` : ce que teste `teste`, dans son
 *  `contexte` et sous les modificateurs `surLaCible` du Test. LDB 12 l.202-208 */
export function secondeLecture(
  { actor, teste, difficulty, contexte, surLaCible }: { actor: Combatant; teste: TestDesigne; difficulty: Difficulty; contexte?: ContexteDeTest; surLaCible?: ModLine[] }, cat: Catalogue,
): CascadeSecondRead {
  const ligne = rollStep({ actor, test: { ...teste, ...(contexte ? { contexte } : {}) }, difficulty, surLaCible }, cat);
  return { label: libelleDuTeste(teste, cat), teste: structuredClone(teste), base: ligne.base, difficulty, ...cibleMesuree(ligne) };
}
