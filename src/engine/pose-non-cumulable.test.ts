import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { describe, it, expect } from 'vitest';
import { stacks } from './pionsDEtat';
import { poserLEtat } from './poseDesEtats';
import { combattantDeTest, blessuresDeBase } from './combattantDeTest.testkit';
import { faitsDe } from './faits';
import { campOf } from './relations';

/** « Gunther », héros à 8 PB sur 10, sans État. */
const gunther = () => combattantDeTest({ id: 'gunther', label: 'Gunther', camp: 'groupe', wounds: blessuresDeBase(10, 8) });

describe('pose NEUVE d’un État non cumulable : un pion (LDB 16 l.37, l.115, l.137)', () => {
  it.each(['a-terre', 'inconscient', 'surpris'])('%s posé à 2 : un seul pion', (id) => {
    const c = gunther();
    poserLEtat(c, id, 2, catalogueDuProcessus(), { auteur: null });
    expect(stacks(c, id)).toBe(1);
  });

  it('la pose à durée borne aussi, et son fait dit le pion posé et sa durée', () => {
    const c = gunther();
    const pose = poserLEtat(c, 'a-terre', 3, catalogueDuProcessus(), { duree: { roundsLeft: 2 } });
    expect(stacks(c, 'a-terre')).toBe(1);
    expect(faitsDe(pose)).toEqual([{ genre: 'etat', cible: c.id, camp: campOf(c), id: 'a-terre', valeur: 1, duree: { rounds: 2 } }]);
  });

  it('un État cumulable garde ses pions', () => {
    const c = gunther();
    poserLEtat(c, 'sonne', 2, catalogueDuProcessus());
    expect(stacks(c, 'sonne')).toBe(2);
  });
});
