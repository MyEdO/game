/** CRB 036 l.72-74 ; CRB 038 l.45-53 ; CRB 070 l.15+31 ; #6164 c.7652331641 */
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { compteDuCoup } from './toucheResolue';
import { type AttackResult, naitreLaTouche } from './modeDeCombat';
import { critiquesDuCoup, jeuDeCritique, REGIMES_DE_CRITIQUE, relanceLaLocalisation } from './critical';
import { TOUCHE_DE_TEST } from './journal.testkit';
import type { Weapon } from './types';

const livre = { ...AUX_ARMES_DE_TEST, 'reglesOptionnelles.json': REGLES_DES_FLUX };
const cat = composer(livre, { coeur: '5e', regles: {} });
const victime = combattantDeTest({ camp: 'groupe' });

describe('Blessures critiques du coup', () => {
  it.each([
    { coeur: '4e', normal: 'ldb' },
    { coeur: '5e', normal: 'crb' },
  ] as const)('le régime de critique se lit au catalogue sous $coeur', ({ coeur, normal }) => {
    const base = composer(livre, { coeur, regles: {} });
    const aa = composer(livre, { coeur, regles: { 'combat-aa-blessures': 'aa' } });
    expect(jeuDeCritique(false, base)).toBe(normal);
    expect(jeuDeCritique(false, aa)).toBe('aa');
    expect(jeuDeCritique(true, aa)).toBe(normal);
  });

  it('un dépassement strict, même depuis zéro, sans critique à zéro exact', () => {
    const perte = (current: number, blessures: number) => critiquesDuCoup(victime, {
      coupCritique: null, prise: true, touche: true, relance: false, current, blessures,
    }, undefined, cat).critiques;
    expect(perte(3, 3)).toEqual([]);
    expect(perte(0, 0)).toEqual([]);
    expect(perte(0, 2)).toEqual([{ origine: 'depassement', overkill: 2 }]);
  });

  it('le double ne déplace ni les dégâts ordinaires ni le bonus du dépassement', () => {
    const arme: Weapon = { label: 'Lame', type: 'melee', damage: { plusBF: false, flat: 6 }, qualities: [] };
    const res: AttackResult = naitreLaTouche({
      attackerRoll: 44, netSL: 1, critical: true, location: 'corps', 
      woundsLost: victime.wounds.current + 2, advantageTo: 'attaquant', defenderDefeated: true, issue: TOUCHE_DE_TEST,
    }, 'tete');
    const c = compteDuCoup(res, arme, combattantDeTest({ id: 'a' }), victime, 0, cat);
    expect(c).toMatchObject({ lieu: 'corps', lieuDuDouble: 'tete', compte: { blessures: res.woundsLost, relance: true } });
    expect(c.compte.critiques).toEqual([{ origine: 'depassement', overkill: 2 }, { origine: 'coup-critique', overkill: 0 }]);
    expect(c.compte.critiques.map((e) => REGIMES_DE_CRITIQUE.crb.severite(victime, e.overkill, cat))).toEqual([20, 0]);
  });

  it('la localisation se relance pour le double de combat, pas pour les Dégâts critiques de magie', () => {
    const coup = { prise: true, current: 3 };
    expect(relanceLaLocalisation(victime, { ...coup, coupCritique: 'double' }, undefined, cat)).toBe(true);
    expect(relanceLaLocalisation(victime, { ...coup, coupCritique: 'incantation-critique' }, undefined, cat)).toBe(false);
  });
});
