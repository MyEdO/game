/**
 * Ce que la Haute Magie change à un coup : bouclier sans effet, Localisation au choix, PA qui ne se cumulent pas.
 * HEPG 42 l.49, l.69 ; #7492
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { bouclierDeFixture, HAST_FX, QUALITE_SANGLE_FX } from './bouclierDuCrb.testkit';
import { effectiveArmourAt } from './characteristics';
import { finishMelee } from './combat';
import { ligneDeLocalisationVisee } from './modificateursDAttaque';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { cibleDuTest, evaluateTest } from './tests';
import type { Combatant, Weapon } from './types';

const CAT = catalogueAvec({ 'weaponGroups.json': [HAST_FX], 'qualities.json': [QUALITE_SANGLE_FX] } as never, { regles: {} });
const arme = (type: Weapon['type']): Weapon => ({ label: type, type, damage: { plusBF: false, flat: 12 }, qualities: [], hand: 'main', uid: type });
const tireur = combattantDeTest({ id: 'a', label: 'a' });
const maudire = (c: Combatant, ...liste: object[]): Combatant => {
  applyOps(c, liste as GameOp[], { auteurId: 'a', idNeuf: idsDeTest, label: 'Sort', source: { kind: 'sort', id: 'protection' }, defaultDurationRounds: 3, catalogue: CAT });
  return c;
};
const assaut = (champ: object, mode = 'distance') => ({ op: 'incomingAttackMod', mode, amount: 0, ...champ });

describe('un bouclier sans effet contre les tirs (HEPG 42 l.69)', () => {
  const coup = (d: Combatant, type: Weapon['type']) => {
    const res = finishMelee(tireur, d, arme(type), evaluateTest(11, cibleDuTest(90), 50), evaluateTest(96, cibleDuTest(30), 30), 'parade', { catalogue: CAT }, 'corps', [], undefined, undefined, d.weapons[0], false, undefined, undefined, undefined, CAT);
    return [res.netSL, res.woundsLost];
  };
  const porteur = () => combattantDeTest({ id: 'd', label: 'd', weapons: [bouclierDeFixture(2)] });
  it('perd son DR et ses PA contre un tir, les garde au corps à corps', () => {
    const nu = combattantDeTest({ id: 'd', label: 'd', weapons: [arme('melee')] });
    const maudit = maudire(porteur(), assaut({ bouclierSansEffet: true }));
    expect(coup(porteur(), 'distance')).not.toEqual(coup(nu, 'distance'));
    expect(coup(maudit, 'distance')).toEqual(coup(nu, 'distance'));
    expect(coup(maudit, 'melee')).toEqual(coup(porteur(), 'melee'));
  });
});

describe('la Localisation d’un tir au choix, sans pénalité (HEPG 42 l.69)', () => {
  it('pour un tir seul', () => {
    const cible = () => combattantDeTest({ id: 'd', label: 'd' });
    const ligne = (d: Combatant, type: Weapon['type']) => ligneDeLocalisationVisee(tireur, d, arme(type), 'tete', undefined, CAT);
    const maudit = maudire(cible(), assaut({ localisationAuChoix: true }));
    expect([ligne(cible(), 'distance') !== null, ligne(maudit, 'distance'), ligne(maudit, 'melee') !== null]).toEqual([true, null, true]);
  });
});

describe('des PA qui ne se cumulent pas (HEPG 42 l.49)', () => {
  it.each([[0, 5], [3, 5], [7, 7]])('%i PA portés : %i, le plus haut des deux', (portes, dus) => {
    const c = combattantDeTest({ id: 'd', label: 'd', armour: { tete: 0, brasG: 0, brasD: 0, corps: portes, jambeG: 0, jambeD: 0 } });
    maudire(c, { op: 'ap', amount: 5, nonCumules: true });
    expect(effectiveArmourAt(c, 'corps', CAT)).toBe(dus);
  });
});
