/**
 * La porte rend le Maxi d'un Talent pour un porteur, sous un catalogue passé (MyEdO/game#5763).
 */
import { type PorteurDeTalents } from '../engine/acquisitionTalents';
import { describe, expect, it } from 'vitest';
import { talentMaxById } from './index';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { profilDeTest } from '../engine/combattantDeTest.testkit';

const TALENT = 'talent-a-maxi-de-la-fixture';
const source = { book: 'livre-de-base', page: 1 } as const;
const livre = (max: { bonusOf: 'force' } | number) => catalogueDeTest({ 'talents.json': [{ id: TALENT, type: 'talents', label: 'Talent à Maxi', source, max, test: null }] });
const porteur = (force: number): PorteurDeTalents => ({ characteristics: profilDeTest({ force }) });

describe('le Maxi d’un Talent à la porte', () => {
  it('suit la Caractéristique du porteur', () => {
    const cat = livre({ bonusOf: 'force' });
    expect([talentMaxById(porteur(29), TALENT, undefined, cat), talentMaxById(porteur(45), TALENT, undefined, cat)]).toEqual([2, 4]);
  });

  it('suit le catalogue passé, et non celui du processus', () => {
    expect(talentMaxById(porteur(45), TALENT, undefined, livre(1))).toBe(1);
    expect(talentMaxById(porteur(45), TALENT, undefined, catalogueDuProcessus())).toBeNull();
  });
});
