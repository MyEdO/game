import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { castingValue, counterspellValue, incantationArcane } from './magic';
import { COND, testStatePenalty } from './conditions';
import { effectiveSkillCharKey, testValue } from './skills';
import type { Combatant, CharKey } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';

/** Combatant minimal : Int 30 ≠ E 40 → la valeur de Test révèle quelle Caractéristique a servi. */
function mk(opts: Partial<Combatant> = {}): Combatant {
  return blessuresSurLeProfil({
    id: 'c', label: 'c', kind: 'ennemi', advantage: elanFixe(0), conditions: [],
    characteristics: { intelligence: 30, endurance: 40, sociabilite: 20, 'force-mentale': 25 } as never,
    psychState: [], psychTraits: [], groups: [], weapons: [], armour: {} as never,
    skills: [], talents: [], movement: 4, wounds: blessuresDeBase(10), ...opts,
  }) as Combatant;
}

const langue = (characteristic: CharKey) => ({ id: 'langue', spec: 'magick', characteristic, advances: 0 });

describe('caractéristique d’incantation — DATA-DRIVEN (point unique, zéro valeur en dur)', () => {
  it('défaut : Langue (Magick) sur la carac de la compétence (Intelligence)', () => {
    expect(castingValue(mk({ skills: [langue('intelligence')] }), incantationArcane())).toBe(30);
  });

  it('carac alternative PORTÉE PAR LA DONNÉE : l’instance sur Endurance → Endurance (ex. lanceur ogre, ADE II 2 l.771)', () => {
    // Aucun sniff d'espèce, aucune règle en dur : le moteur lit SkillInstance.characteristic.
    expect(castingValue(mk({ skills: [langue('endurance')] }), incantationArcane())).toBe(40);
  });

  it('sans instance possédée : repli sur la carac de la compétence (défaut LDB)', () => {
    expect(effectiveSkillCharKey(mk(), { skill: { id: 'langue', spec: 'magick' } }, 'intelligence')).toBe('intelligence');
  });

  it('testValue et castingValue partagent LE MÊME point (carac d’instance respectée des deux côtés)', () => {
    const c = mk({ skills: [langue('endurance')] });
    expect(testValue(c, { skill: { id: 'langue', spec: 'magick' } })).toBe(castingValue(c, incantationArcane()));
    expect(testValue(c, { skill: { id: 'langue', spec: 'magick' } })).toBe(40);
  });

  it('lanceur ogre, hors du Domaine de la Gueule : Langue (Magick) sur Endurance (ADE II 2 l.771)', () => {
    const ogre = mk({ skills: [langue('intelligence')], traits: [{ id: 'ogre' }], talents: [{ talentId: 'magie-des-arcanes', spec: 'feu', times: 1 }] });
    expect(castingValue(ogre, incantationArcane())).toBe(40);
    expect(castingValue(mk({ skills: [langue('intelligence')], talents: [{ talentId: 'magie-des-arcanes', spec: 'gueule', times: 1 }] }), incantationArcane())).toBe(30);
  });
});

describe('États au Test d’incantation (LDB 16 l.13)', () => {
  it('la valeur testée de Langue (Magick), Contre-sort compris, porte la pénalité d’État comme tout Test', () => {
    const sain = mk({ skills: [langue('intelligence')] });
    const extenue = mk({ skills: [langue('intelligence')], conditions: [{ id: COND.extenue, value: 2 }] });
    const etats = testStatePenalty(extenue, 'langue');
    expect(etats).toBeLessThan(0);
    expect(castingValue(extenue, incantationArcane())).toBe(castingValue(sain, incantationArcane()) + etats);
    expect(counterspellValue(extenue)).toBe(counterspellValue(sain) + etats);
  });
});
