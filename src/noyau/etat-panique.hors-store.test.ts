/** L'État Paniqué, joué depuis le catalogue réel. EER 084 l.77-85 */
import { describe, expect, it } from 'vitest';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { hasCondition } from '../engine/conditions';
import { poserLEtat } from '../engine/poseDesEtats';
import { stacks } from '../engine/pionsDEtat';
import { testStatePenalty } from '../engine/porteeDUnTest';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import { applyOps } from '../engine/ops';
import { opSansObjet } from '../engine/ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { TIME_COST } from '../engine/timeCost';
import { catalogueDuBanc, ouvrirLeBanc } from './banc.testkit';
import { sourcesDEtats } from './triggeredEffects';

const cat = catalogueDuBanc();

function panique() {
  const banc = ouvrirLeBanc({ catalogue: cat });
  const c = combattantDeTest({ id: 'porteur', camp: 'groupe', wounds: blessuresDeBase(12) });
  poserLEtat(c, 'panique', 1, cat);
  banc.setState({ party: [c], battle: null });
  return { banc, c };
}

describe('Paniqué (EER 084 l.77-85)', () => {
  it('+10 en Perception, −10 à tout autre Test, un seul pion', () => {
    const { c } = panique();
    poserLEtat(c, 'panique', 1, cat);
    expect([stacks(c, 'panique', cat), testStatePenalty(c, { id: 'perception' }, {}, cat), testStatePenalty(c, { id: 'athletisme' }, {}, cat), testStatePenalty(c, { id: 'calme' }, {}, cat)]).toEqual([1, 10, -10, -10]);
  });
  it('un État Brisé reçu le retire', () => {
    const { c } = panique();
    poserLEtat(c, 'brise', 1, cat);
    expect([hasCondition(c, 'panique', cat), hasCondition(c, 'brise', cat)]).toEqual([false, true]);
  });
  it('ce qui retire Brisé le retire, sans Brisé porté comme avec lui, et le journal dit sa fin', () => {
    const retrait: GameOp = { op: 'removeCondition', id: { id: 'brise' } };
    const perdu = (id: string, x: object) => ({ sorte: 'fait', fait: { genre: 'etat', id, valeur: -1, ...x } });
    const jouer = (c: ReturnType<typeof panique>['c']) => applyOps(c, [retrait], { auteurId: null, idNeuf: idsDeTest, catalogue: cat });
    const { c: seul } = panique();
    expect(opSansObjet(seul, retrait, { catalogue: cat })).toBeNull();
    expect(jouer(seul)).toMatchObject([perdu('panique', { tous: true })]);
    expect(seul.conditions).toEqual([]);
    expect(opSansObjet(seul, retrait, { catalogue: cat })).toEqual({ op: 'removeCondition', etat: 'brise' });
    const lesDeux = combattantDeTest({ id: 'deux', camp: 'groupe', wounds: blessuresDeBase(12) });
    poserLEtat(lesDeux, 'brise', 2, cat);
    poserLEtat(lesDeux, 'panique', 1, cat);
    expect(jouer(lesDeux)).toMatchObject([perdu('brise', {}), perdu('panique', { tous: true })]);
    expect([stacks(lesDeux, 'brise', cat), hasCondition(lesDeux, 'panique', cat)]).toEqual([1, false]);
  });
  it('retirer un autre État le laisse', () => {
    const { c } = panique();
    poserLEtat(c, 'assourdi', 1, cat);
    applyOps(c, [{ op: 'removeCondition', id: { id: 'assourdi' } }], { auteurId: null, idNeuf: idsDeTest, catalogue: cat });
    expect([hasCondition(c, 'assourdi', cat), hasCondition(c, 'panique', cat)]).toEqual([false, true]);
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
