import { describe, expect, it } from 'vitest';
import { artilleryMisfireDie } from '../data/schemas/catalogue/artilleryMisfire';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { deDeTirageDe } from '../data/schemas/rangees';
import { sousLeDe } from '../data/deDeLaTable.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { TABLES } from './critiqueDeNavire';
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
  /** Le dé de la table des Critiques des avirons du jeu `jeu` ; `undefined` : aucune table à tirer. */
  const deDesAvirons = (jeu: string) =>
    TABLES.famillesTirables.map((famille) => famille(catalogueDuProcessus()).get(`critique-de-navire-${jeu}-avirons`)?.die).find((die) => die);
  it('le critique de navire tire le dé authoré', () => {
    sousLeDe('shipCriticalsAvirons', { n: 1, sides: 6 }, () => expect(deDesAvirons('ship-criticals')).toEqual({ n: 1, sides: 6 }));
  });
  it('le critique fluvial certain n’a aucune table à tirer (MSRC 07 l.72-94)', () => {
    expect(deDesAvirons('river-criticals')).toBeUndefined();
  });
});
