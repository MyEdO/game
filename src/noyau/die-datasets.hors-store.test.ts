import { describe, expect, it, vi } from 'vitest';
import { artilleryMisfireDie } from '../data/schemas/catalogue/artilleryMisfire';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { deDeTirageDe } from '../data/schemas/rangees';
import { RIVER_CRIT_SET } from '../data/shipCriticals';
import { sousLeDe } from '../data/deDeLaTable.testkit';
import { rollShipCritical } from '../engine/shipCritical';
import { catalogueDuBanc } from './banc.testkit';

const base = catalogueDuBanc();
const salve = base['artillery-misfire.json']!;

describe('dés authorés des tables — câblage aux lecteurs', () => {
  it('la Salve refuse un dé multiple à sa porte', () => {
    const cat = catalogueDeTest({ 'artillery-misfire.json': { ...salve, die: { n: 2, sides: 10 } } });
    expect(() => artilleryMisfireDie(cat)).toThrow('exige un dé unique : 2d10');
  });
  it('la Salve expose le dé authoré à sa porte', () => {
    expect(artilleryMisfireDie(base)).toEqual(deDeTirageDe(salve));
  });
  it('le critique de navire tire le dé authoré', () => {
    sousLeDe('shipCriticalsAvirons', { n: 1, sides: 6 }, () => {
      const int = vi.fn(() => 3);
      rollShipCritical('avirons', { int });
      expect(int).toHaveBeenCalledExactlyOnceWith(1, 6);
    });
  });
  it('le critique fluvial certain ne consomme aucun tirage', () => {
    const int = vi.fn(() => 3);
    expect(rollShipCritical('avirons', { int }, undefined, RIVER_CRIT_SET).critique.rangee.id).toBe('rames-fluvial');
    expect(int).not.toHaveBeenCalled();
  });
});
