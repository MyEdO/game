/**
 * « Un de plus par DR au-delà du premier » aux deux coutures du DR (`slBonus`, `recoveredStacks`), le soin refusé à 0 Blessure
 * sous un État qui le déclare, et la Caractéristique substituée d'un Test de Compétence lue par le pool des États.
 * CRB 024 l.26-27 ; CRB 041 l.43 ; CRB 042 l.43, l.103, l.105 ; LDB 16 l.74 ; LDB 16 l.13
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { recoveredStacks } from './pionsDEtat';
import { poserLEtat } from './poseDesEtats';
import { blessuresDeBase, combattantDeTest } from './combattantDeTest.testkit';
import { slBonus } from './formule';
import { applyHealWounds } from './healing';
import type { Coeur } from './modeleDeProgression';
import { testValue } from './skills';
import type { Applique } from './faits';
import { issueDeMarge } from './issueDeTest';

const APRES_LE_PREMIER = { every: 1, amount: 1, apresLePremier: true } as const;

describe('un de plus par DR au-delà du premier', () => {
  it('retire 1, 1, 3 pions à DR 0, 1, 3', () => {
    expect([0, 1, 3].map((dr) => recoveredStacks(dr, 10, true, APRES_LE_PREMIER))).toEqual([1, 1, 3]);
  });
  it('un pion de plus par DR quand l’échelle ne le dit pas', () => {
    expect([0, 1, 3].map((dr) => recoveredStacks(dr, 10, true))).toEqual([1, 2, 4]);
  });
  it('au négatif, |DR| au-delà du premier', () => {
    expect([0, -1, -3].map((sl) => slBonus({ issue: issueDeMarge(sl) }, { ...APRES_LE_PREMIER, enCasDEchec: true }))).toEqual([0, 0, 2]);
  });
});

const etat = (id: string, champs: object, coeur: Coeur = '5e') => ({ id, type: 'etats' as const, label: id, desc: id, marqueCouleur: '#606060', source: sourceDuCoeur(coeur), ...champs });

describe.each(['4e', '5e'] as const)('un État qui bloque le soin à 0 Blessure, au cœur %s', (coeur: Coeur) => {
  const cat: Catalogue = catalogueAvec({ 'etats.json': [etat('venimeux', { bloqueLeSoinAZero: true, perStack: true }, coeur)] } as never, { regles: {}, coeur });
  const soigne = (blessures: number): number => {
    const c = combattantDeTest({ wounds: blessuresDeBase(10, blessures) });
    poserLEtat(c, 'venimeux', 1, cat);
    const a: Applique = [];
    return applyHealWounds(c, 3, a, {}, cat);
  };
  it('à 0 Blessure, aucun soin ne rend de Blessure', () => {
    expect(soigne(0)).toBe(0);
  });
  it('au-dessus de 0, le soin rend ses Blessures', () => {
    expect(soigne(1)).toBe(3);
  });
});

describe('la Caractéristique substituée d’un Test de Compétence', () => {
  const cat = (regles: Record<string, string>): Catalogue => catalogueAvec({ 'etats.json': [
    etat('trouble', { passive: [{ op: 'testMod', amount: -10, characteristic: 'force-mentale' }] }),
  ] } as never, { regles, coeur: '5e' });
  const valeurSous = (c: Catalogue, etats: boolean): number => {
    const porteur = combattantDeTest();
    if (etats) poserLEtat(porteur, 'trouble', 1, c);
    return testValue(porteur, { skill: { id: 'intimidation' } }, undefined, c);
  };
  it('pèse sur le Test d’Intimidation substitué sur la Force Mentale', () => {
    const c = cat({ 'test-intimidation-carac': 'FM' });
    expect(valeurSous(c, true) - valeurSous(c, false)).toBe(-10);
  });
  it('ne pèse pas sur l’Intimidation testée sur la Force', () => {
    const c = cat({});
    expect(valeurSous(c, true) - valeurSous(c, false)).toBe(0);
  });
});
