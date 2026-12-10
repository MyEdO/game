/** Fin de séance : la récompense de chaque case lue sur le modèle du héros. LDB 05 l.795-841 ; LDB 17 l.81 ;
 *  CRB 017 l.23-25, l.70 ; CRB 116 l.35 */
import { describe, it, expect } from 'vitest';
import { Combatant } from './types';
import { recompenseDeLaSeance, regainDetermination } from './session';
import { pxDuBareme, type AxeDuGroupe, type AxeDuHerosDeLaSeance } from './modeleDeProgression';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const AXES: readonly (AxeDuGroupe | AxeDuHerosDeLaSeance)[] = [
  'ambitionCourte', 'ambitionLongue', 'ambitionPersonnelleCourte', 'ambitionPersonnelleProgres', 'ambitionPersonnelleLongue', 'motivation',
];
/** Chaque case ouverte au héros `hero`, et ce qu'elle rapporte (PX lus au barème). */
const cases = (hero: Pick<Combatant, 'progression'>) => Object.fromEntries(AXES.flatMap((axe) => {
  const r = recompenseDeLaSeance(hero, axe);
  if (!r) return [];
  return [[axe, 'bareme' in r ? { px: pxDuBareme(hero, r) } : r]];
}));

describe('Fin de séance : récompense de chaque case par le modèle du héros', () => {
  it('4e : Ambitions personnelles et de groupe +50 / +500, Motivation +1 Détermination (LDB 05 l.795-841 ; LDB 17 l.81)', () => {
    expect(cases({})).toEqual({
      ambitionCourte: { px: 50 }, ambitionLongue: { px: 500 }, ambitionPersonnelleCourte: { px: 50 }, ambitionPersonnelleLongue: { px: 500 },
      motivation: { determination: 1 },
    });
  });

  it('5e : progrès réel +50, Ambition accomplie +250, Ambition de groupe accomplie +1 Destin ; ni court terme ni Motivation (CRB 017 l.23-25, l.70 ; CRB 116 l.35)', () => {
    expect(cases({ progression: '5e' })).toEqual({ ambitionPersonnelleProgres: { px: 50 }, ambitionPersonnelleLongue: { px: 250 }, ambitionLongue: { destin: 1 } });
  });

  it('regainDetermination : +1 plafonné au max du héros (resolveMax)', () => {
    const hero = { kind: 'heros', resolve: 0, resilience: 2, talents: [], skills: [], activeEffects: [] } as unknown as Combatant;
    const cat = catalogueDeTest({});
    expect(regainDetermination(hero, 1, cat)).toBe(1);
    hero.resolve = 2;
    expect(regainDetermination(hero, 1, cat)).toBe(2);
  });
});
