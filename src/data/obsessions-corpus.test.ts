import { catalogueDuProcessus } from './catalogueDuProcessus';
import { obsessionsDie } from './schemas/catalogue/obsessions';
import { describe, it, expect } from 'vitest';
import { totalDuDe } from '../engine/dice';
import { facesDuDe } from '../engine/tables';
import { OBSESSIONS } from './obsessions';

describe('Tableau livré des Obsessions (EDOC 084 l.119)', () => {
  it('couvre son dé sans trou ni chevauchement', () => {
    const de = obsessionsDie(catalogueDuProcessus());
    for (let jet = totalDuDe(de, de.n); jet <= facesDuDe(de); jet++) {
      expect(OBSESSIONS.filter((e) => e.min <= jet && jet <= e.max)).toHaveLength(1);
    }
  });
});
