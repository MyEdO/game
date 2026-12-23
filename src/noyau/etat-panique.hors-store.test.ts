/** L'État Paniqué, joué depuis le catalogue réel. EER 084 l.77-85 */
import { describe, expect, it } from 'vitest';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition, poserLEtat, stacks, testStatePenalty } from '../engine/conditions';
import { TIME_COST } from '../engine/timeCost';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { sourcesDEtats } from './triggeredEffects';

const cat = catalogueDuBanc();

function panique() {
  const banc = ouvrirLeBanc({ catalogue: cat });
  const c = combattantDeTest({ id: 'porteur', kind: 'heros', wounds: blessuresDeBase(12) });
  poserLEtat(c, 'panique', 1, cat);
  banc.setState({ party: [c], battle: null });
  return { banc, c };
}

describe('Paniqué (EER 084 l.77-85)', () => {
  it('+10 en Perception, −10 à tout autre Test, un seul pion', () => {
    const { c } = panique();
    poserLEtat(c, 'panique', 1, cat);
    expect([stacks(c, 'panique', cat), testStatePenalty(c, 'perception', {}, cat), testStatePenalty(c, 'athletisme', {}, cat), testStatePenalty(c, 'calme', {}, cat)]).toEqual([1, 10, -10, -10]);
  });
  it('un État Brisé reçu le retire', () => {
    const { c } = panique();
    poserLEtat(c, 'brise', 1, cat);
    expect([hasCondition(c, 'panique', cat), hasCondition(c, 'brise', cat)]).toEqual([false, true]);
  });
  it('le Test de Calme s’offre à la demi-heure d’horloge, pas une minute avant', () => {
    const { banc } = panique();
    const porteur = () => banc.getState().party.find((h) => h.id === 'porteur')!;
    banc.getState().avancerLeTemps(29 * TIME_COST.combatRound);
    expect([banc.getState().pendingCascade, hasCondition(porteur(), 'panique', cat)]).toEqual([null, true]);
    expect(sourcesDEtats(porteur(), cat).flatMap((s) => s.effects).map((e) => e.trigger)).toEqual(['onGainCondition']);
    banc.getState().avancerLeTemps(TIME_COST.combatRound);
    expect(JSON.stringify(banc.getState().pendingCascade)).toContain('calme');
  });
});
