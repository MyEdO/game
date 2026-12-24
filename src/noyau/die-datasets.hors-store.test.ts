import { describe, expect, it } from 'vitest';
import { artilleryMisfireDie } from '../data/schemas/catalogue/artilleryMisfire';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { deDeTirageDe } from '../data/schemas/rangees';
import { documentDeCritiques } from '../engine/shipCritical.testkit';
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
  /** Le dé de la table des Critiques du document `document` ; `undefined` : aucune table à tirer. */
  const deDuDocument = (document: string, cat = catalogueDuProcessus()) =>
    TABLES.famillesTirables.map((famille) => famille(cat).get(`critique-de-coque-${document}`)?.die).find((die) => die);
  it('le Critique de coque tire le dé authoré de son document', () => {
    const cat = catalogueDeTest({ 'critiques-de-coque.json': [documentDeCritiques('navire', 'avirons', [{ id: 'rangee-de-test', label: 'Rangée de test', min: 1, max: 6, note: 'Fixture.' }], 6)] });
    expect(deDuDocument('navire-avirons', cat)).toEqual({ n: 1, sides: 6 });
  });
  it('le critique fluvial certain n’a aucune table à tirer (MSRC 07 l.72-94)', () => {
    expect(deDuDocument('navire-fluvial-avirons')).toBeUndefined();
  });
});
