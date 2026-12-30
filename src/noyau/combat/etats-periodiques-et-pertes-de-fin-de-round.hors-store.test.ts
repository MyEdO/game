/**
 * Les effets d'État de fin de Round : la période comptée depuis la pose (`tousLes`), et, entre Conditions, la seule plus forte
 * perte de Blessures ; la portée d'attaque qu'un État interdit, refusée à la porte du tir.
 * CRB 042 l.11, l.13, l.61, l.73 ; LDB 16 l.13
 */
import { beforeEach, describe, expect, it } from 'vitest';
import { ouvrirLeBanc, type Banc } from '../banc.testkit';
import { catalogueAvec, sourceDuCoeur } from '../../data/catalogueAvec.testkit';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { blessuresDeBase, combattantDeTest } from '../../engine/combattantDeTest.testkit';
import { poserLEtat } from '../../engine/poseDesEtats';
import type { Coeur } from '../../engine/modeleDeProgression';
import type { Combatant, Weapon } from '../../engine/types';
import { fireConditionEffects } from '../declenchement';
import { advanceTurn } from './passageDuTour';
import { etatDeTourNeuf } from './tour';
import { firedAttackBlock } from './environnement';
import { avanceEtapeCascade, draineCascade } from '../cascade.testkit';
import { TIME_COST } from '../../engine/timeCost';
import { nomDe } from '../../engine/nom';
import { fixtureText } from '../../i18n/fixtureText';
import { emptyScene } from '../monde/sceneNeuve';

const perte = (n: number, champs: object = {}) => ({
  trigger: 'onRoundEnd', on: 'soi', ...champs,
  flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount: n, ignoreTB: true, ignoreAP: true }] } },
});
const etat = (id: string, champs: object, coeur: Coeur = '5e') => ({ id, type: 'etats' as const, label: id, desc: id, marqueCouleur: '#606060', source: sourceDuCoeur(coeur), ...champs });

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

function porteur(cat: Catalogue, ...etats: string[]): Combatant {
  banc.recomposer(cat);
  const c = combattantDeTest({ id: 'porteur', camp: 'groupe', wounds: blessuresDeBase(30) });
  for (const id of etats) poserLEtat(c, id, 1, cat, { auteur: null });
  return c;
}

describe('un effet de fin de Round tous les 6 Rounds', () => {
  const cat = catalogueAvec({ 'etats.json': [etat('sourd', { effects: [perte(1, { tousLes: 6 })] })] } as never, { regles: {}, coeur: '5e' });
  it('joue aux Rounds 6 et 12 après la pose, et à eux seuls', () => {
    const c = porteur(cat, 'sourd');
    banc.setState({ party: [c], battle: null });
    const perdues: number[] = [];
    for (let round = 1; round <= 12; round++) {
      banc.getState().avancerLeTemps(1);
      perdues.push(30 - banc.getState().party.find((h) => h.id === 'porteur')!.wounds.current);
    }
    expect(perdues).toEqual([0, 0, 0, 0, 0, 1, 1, 1, 1, 1, 1, 2]);
  });
});

describe.each([
  ['5e', true, 3],
  ['4e', false, 5],
] as const)('deux pertes de fin de Round, 2 et 3, au cœur %s', (coeur: Coeur, condition: boolean, attendu: number) => {
  const marque = condition ? { condition: true } : {};
  const cat = catalogueAvec({ 'etats.json': [
    etat('brulant', { ...marque, effects: [perte(2)] }, coeur),
    etat('saignant', { ...marque, effects: [perte(3)] }, coeur),
  ] } as never, { regles: {}, coeur });
  it(`en combat, le porteur perd ${attendu} Blessures`, () => {
    const c = porteur(cat, 'brulant', 'saignant');
    fireConditionEffects(banc.getState, c, 'onRoundEnd', { set: banc.setState });
    expect(30 - c.wounds.current).toBe(attendu);
  });
  it(`hors combat, le porteur perd ${attendu} Blessures par Round`, () => {
    const c = porteur(cat, 'brulant', 'saignant');
    banc.setState({ party: [c], battle: null });
    banc.getState().avancerLeTemps(1);
    expect(30 - banc.getState().party.find((h) => h.id === 'porteur')!.wounds.current).toBe(attendu);
  });
});

it('au cœur 5e, trois pertes de 3, 1 et 3 : la plus forte seule, même suivie d’une plus faible', () => {
  const cat = catalogueAvec({ 'etats.json': [['brulant', 3], ['saignant', 1], ['ardent', 3]].map(([id, n]) => etat(String(id), { condition: true, effects: [perte(Number(n))] })) } as never, { regles: {}, coeur: '5e' });
  const c = porteur(cat, 'brulant', 'saignant', 'ardent');
  fireConditionEffects(banc.getState, c, 'onRoundEnd', { set: banc.setState });
  expect(30 - c.wounds.current).toBe(3);
});

describe('le dé d’une perte de fin de Round tombe à la porte des jets (#7587)', () => {
  const op = (amount: object | number, champs: object = {}) => ({ trigger: 'onRoundEnd', on: 'soi',
    flow: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'wounds', amount, ignoreTB: true, ignoreAP: true, ...champs }] } } });
  const D10 = { sum: [{ dice: { n: 1, sides: 10 } }, { stacks: 'self' }, -1] };
  const marque = (coeur: Coeur) => (coeur === '5e' ? { condition: true } : {});
  const catalogue = (coeur: Coeur) => catalogueAvec({ 'etats.json': [
    etat('ardent', { ...marque(coeur), effects: [op(D10)] }, coeur),
    etat('saignant', { ...marque(coeur), effects: [op(3)] }, coeur),
    etat('rongeant-les-morts', { effects: [op(D10, { onlyGroups: ['mort-vivant'] })] }, coeur),
  ] } as never, { regles: {}, coeur });
  /** Le combat du porteur des États `etats`, au dernier tour du Round 1. */
  const enCombat = (coeur: Coeur, ...etats: string[]) => {
    const c = porteur(catalogue(coeur), ...etats);
    const e = combattantDeTest({ id: 'adverse', camp: 'ennemis', wounds: blessuresDeBase(30) });
    const order = [e.id, c.id];
    banc.setState({
      party: [c], mode: 'battle', scene: emptyScene('fin-de-round'),
      battle: { ...etatDeTourNeuf(), combatants: [c, e], order, baseOrder: [...order], turn: 1, round: 1, log: [], over: null },
    });
    const perdues = () => 30 - banc.getState().battle!.combatants.find((x) => x.id === 'porteur')!.wounds.current;
    return { perdues, finir: () => advanceTurn(banc.getState, banc.setState) };
  };

  it('en combat, le Round attend le dé, puis la perte le lit et le Round suivant s’ouvre une fois', () => {
    const { perdues, finir } = enCombat('4e', 'ardent');
    finir();
    const p = banc.getState().pendingCascade!;
    expect(p.participants.map((s) => [s.kind, s.actorId, s.de?.spec])).toEqual([['operationsDe', 'porteur', { n: 1, sides: 10 }]]);
    expect([perdues(), banc.getState().battle!.round]).toEqual([0, 1]);
    expect(draineCascade(banc.getState, 200, () => 7)[0]).toBe('operationsDe');
    expect([perdues(), banc.getState().battle!.round, banc.getState().battle!.log.filter((l) => l.kind === 'round').length]).toEqual([7, 2, 1]);
  });

  describe.each([[['ardent', 'saignant']], [['saignant', 'ardent']]])('%j', (ordre) => {
    it.each<[Coeur, number, number]>([['5e', 7, 7], ['5e', 2, 3], ['4e', 7, 10]])('au cœur %s, un dé de %i avec une perte fixe de 3 : %i Blessures', (coeur, de, attendu) => {
      const { perdues, finir } = enCombat(coeur, ...ordre);
      finir();
      draineCascade(banc.getState, 200, () => de);
      expect(perdues()).toBe(attendu);
    });
  });

  it('hors combat, chaque Round attend son dé', () => {
    const c = porteur(catalogue('4e'), 'ardent');
    banc.setState({ party: [c], battle: null });
    banc.getState().avancerLeTemps(2 * TIME_COST.combatRound);
    const perdues = () => 30 - banc.getState().party[0].wounds.current;
    expect(perdues()).toBe(0);
    expect(avanceEtapeCascade(banc.getState, () => 4)).toBe('operationsDe');
    expect(perdues()).toBe(4);
    expect(draineCascade(banc.getState, 200, () => 5)).toEqual(['operationsDe']);
    expect(perdues()).toBe(9);
  });

  it('une perte réservée à un Groupe dont le porteur n’est pas ne demande aucun dé', () => {
    const { perdues, finir } = enCombat('4e', 'rongeant-les-morts');
    finir();
    expect(draineCascade(banc.getState)).not.toContain('operationsDe');
    expect(perdues()).toBe(0);
  });
});

describe('une attaque d’une portée qu’un État interdit', () => {
  const cat = catalogueAvec({ 'etats.json': [
    etat('aveugle-melee', { gating: { interdit: ['melee'] } }),
    etat('aveugle-tir', { gating: { interdit: ['distance'] } }),
  ] } as never, { regles: {}, coeur: '5e' });
  const epee = { uid: 'epee', label: 'Épée', type: 'melee', damage: { plusBF: true, flat: 0, bare: true }, qualities: [] } as unknown as Weapon;
  it('est refusée à la porte du tir, et seulement à sa portée', () => {
    const frappe = (id: string) => {
      const c = porteur(cat, id);
      c.weapons = [epee];
      return firedAttackBlock(banc.getState, c, combattantDeTest({ id: 'cible' }), 'epee');
    };
    expect(frappe('aveugle-melee')).toEqual({ motif: 'attaqueInterdite', qui: nomDe(porteur(cat)), portee: 'melee', source: fixtureText('aveugle-melee') });
    expect(frappe('aveugle-tir')).toBeNull();
  });
});
