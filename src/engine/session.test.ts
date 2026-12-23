/** Fin de séance : la récompense de chaque case lue sur le modèle du héros. LDB 05 l.795-841 ; CRB 017 l.23 */
import { describe, it, expect } from 'vitest';
import { Combatant } from './types';
import { recompenseDeLaSeance } from './session';
import { pxDuBareme, type AxeDuGroupe, type AxeDuHerosDeLaSeance } from './modeleDeProgression';

const AXES: readonly (AxeDuGroupe | AxeDuHerosDeLaSeance)[] = [
  'ambitionCourte', 'ambitionLongue', 'ambitionPersonnelleCourte', 'ambitionPersonnelleProgres', 'ambitionPersonnelleLongue',
];
/** Chaque case ouverte au héros `hero`, et ce qu'elle rapporte (PX lus au barème). */
const cases = (hero: Pick<Combatant, 'progression'>) => Object.fromEntries(AXES.flatMap((axe) => {
  const r = recompenseDeLaSeance(hero, axe);
  if (!r) return [];
  return [[axe, 'bareme' in r ? { px: pxDuBareme(hero, r) } : r]];
}));

describe('Fin de séance : récompense de chaque case par le modèle du héros', () => {
  it('4e : Ambitions personnelles et de groupe +50 / +500 (LDB 05 l.795-841)', () => {
    expect(cases({})).toEqual({
      ambitionCourte: { px: 50 }, ambitionLongue: { px: 500 }, ambitionPersonnelleCourte: { px: 50 }, ambitionPersonnelleLongue: { px: 500 },
    });
  });

  it('5e : le progrès réel seul, +50 (CRB 017 l.23)', () => {
    expect(cases({ progression: '5e' })).toEqual({ ambitionPersonnelleProgres: { px: 50 } });
  });
});
