/** La plate-forme de pavois : deux porteurs qui valent une monture de Taille Grande. DPG 26 l.17-23 */
import { describe, expect, it } from 'vitest';
import { createHero } from '../engine/character';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { accepteUnCavalier } from '../engine/traits/dispatch';
import { testValue } from '../engine/skills';
import { testScene } from '../scenes/test-fixture';
import { montureNonDressee } from './mount';
import { inBattleId } from './monde/combatants';
import { refusSansCourse } from './refusDuTour';
import { aurasDuCombat } from './monde/auras';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';

const PAVOIS = 'porteurs-de-pavois';

/** Un seigneur nain au combat, sa plate-forme et ses porteurs avec lui. */
function monter(regles: Parameters<typeof catalogueDuBanc>[0] = {}) {
  const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(regles) });
  const seigneur = createHero({ idNeuf: idsDeTest, speciesId: 'nains', careerId: 'soldat', label: 'Thorek', seed: 1 });
  banc.setState({ party: [seigneur], battle: null });
  banc.getState().lancerLaScene(testScene());
  banc.setState({ possessions: [{ uid: 'pavois', ownerId: seigneur.id, nature: 'bete', ref: { id: PAVOIS }, location: { kind: 'avec-son-proprietaire' }, items: [] }] });
  banc.getState().lancerLeCombat('enc-mutants');
  const { battle, scene, catalogue } = banc.getState();
  return { scene, catalogue, battle: battle!, cavalier: inBattleId(battle!, seigneur.id)!, pavois: inBattleId(battle!, 'pavois')! };
}

describe('la plate-forme de pavois au combat (DPG 26 l.21)', () => {
  it('le Nain y monte : une monture Grande, dressée à la guerre, qui garde son tour', () => {
    const { battle, catalogue, cavalier, pavois } = monter();
    expect([cavalier.mountId, pavois.riderId, pavois.size]).toEqual(['pavois', cavalier.id, 'grande']);
    expect(montureNonDressee(pavois, catalogue)).toBe(false);
    expect(battle.order).toContain('pavois');
    expect(accepteUnCavalier({ ...pavois, traits: pavois.traits!.filter((t) => t.id !== 'pavois-porte') }, cavalier, catalogue)).toBe(false);
  });

  it('Chevaucher ne fait pas courir ses porteurs ; à pied, le Nain court', () => {
    const { battle, catalogue, cavalier } = monter();
    expect(refusSansCourse(battle.combatants, cavalier, catalogue)).toEqual({ motif: 'cannotRun' });
    expect(refusSansCourse(battle.combatants, { ...cavalier, mountId: undefined }, catalogue)).toBeNull();
  });

  it('la règle « Prestige du pavois » donne +10 en Perception et en Commandement au seul cavalier (DPG 26 l.23)', () => {
    const bonus = (regles?: Parameters<typeof monter>[0]) => {
      const { scene, battle, catalogue, cavalier } = monter(regles);
      const projetes = aurasDuCombat(scene, battle.combatants, [], [], [], catalogue);
      const avec = { ...cavalier, passifsProjetes: projetes.get(cavalier.id) };
      const sans = { ...cavalier, passifsProjetes: undefined };
      return [projetes.size, ...['perception', 'commandement', 'calme'].map((id) => testValue(avec, { skill: { id } }, undefined, catalogue) - testValue(sans, { skill: { id } }, undefined, catalogue))];
    };
    expect(bonus()).toEqual([0, 0, 0, 0]);
    expect(bonus({ 'prestige-du-pavois': true })).toEqual([1, 10, 10, 0]);
  });
});
