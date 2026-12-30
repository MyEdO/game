/** Une prière qui dure des Rounds et ce qui l'interrompt, par un Miracle de fixture. LDB 43 l.97 ; #5336 */
import { describe, expect, it } from 'vitest';
import { applyOps } from '../engine/ops';
import type { Combatant } from '../engine/types';
import { blessuresDeBase } from '../engine/combattantDeTest.testkit';
import type { SpellData } from '../data';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Banc } from './banc.testkit';
import { advanceTurn } from './combat/passageDuTour';
import { verserLesReserves } from './combatDeTest.testkit';
import { sourcesDesSoinsTenus } from './effets/soins';
import { reglerLaPartie } from './reglesDeLaPartie.testkit';
import { poserLesSorts, sortDeTest } from './sortDeTest.testkit';
import { cat, finDuRound, jouer, lancer, loin, lu, mage, ouvrir, pion, tourDe } from './sortsJoues.testkit';

const PRIERE = sortDeTest('priere-longue', {
  famille: 'invocation', cn: undefined, range: { kind: 'touch' }, target: { kind: 'count', n: 1 },
  effects: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{
    op: 'delayed', interruptible: 'priere', afterRounds: { minimum: 1, of: { sum: [10, { times: { of: { bonusOf: 'sociabilite' }, facteur: -1 } }] } },
    ops: [{ op: 'heal', amount: 5, parDR: { every: 2, amount: 1, de: 'option' } }],
  }] } },
} as unknown as Partial<SpellData>);
const AUTRE = sortDeTest('autre-miracle', { famille: 'invocation', cn: undefined, range: { kind: 'touch' }, target: { kind: 'count', n: 1 } } as unknown as Partial<SpellData>);
poserLesSorts(PRIERE, AUTRE);

/** Bonus de Sociabilité du mage : 4 ; de sa cible : 1. */
const ROUNDS = 6;
const enPriere = (enCombat = true, option = 0, lanceur: Partial<Combatant> = {}): Banc => {
  const cible = pion('e', 'groupe', 6, { wounds: { ...blessuresDeBase(60), current: 40 }, characteristics: { 'force-mentale': 40, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 10 } } as Partial<Combatant>);
  const b = ouvrir('4e', [mage(lanceur), cible, loin()], enCombat);
  if (enCombat) tourDe(b, 'mage');
  lancer(b, PRIERE.id, { sur: ['e'], option });
  return b;
};
const porteur = (op: GameOp): Partial<Combatant> => ({ activeEffects: [{ label: 'élan', bonus: 0, duration: { scale: 'rounds', left: 9 }, passive: [op] }] } as unknown as Partial<Combatant>);
const rounds = (b: Banc, n: number): void => { for (let i = 0; i < n; i++) finDuRound(b, { de: 50 }); };
const soigne = (b: Banc): number => lu(b, 'e').wounds.current - 40;
const blesser = (b: Banc, id: string): void => {
  applyOps(lu(b, id), [{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }], { catalogue: cat(b), auteurId: null, idNeuf: b.getState().forgerUnId });
};
const finirLeTour = (b: Banc, acted: boolean): void => {
  tourDe(b, 'mage');
  b.setState((s) => ({ battle: { ...s.battle!, acted } }));
  advanceTurn(b.getState, b.setState);
  jouer(b, { de: 50 });
};

describe('la prière dure 10 Rounds moins le Bonus de Sociabilité du lanceur', () => {
  it.each([[0, 5], [2, 6]])('à %i DR d’option, elle rend %i Blessures à la fin du dernier Round, pas avant', (option, rendues) => {
    const b = enPriere(true, option);
    rounds(b, ROUNDS - 1);
    expect(soigne(b)).toBe(0);
    rounds(b, 1);
    expect(soigne(b)).toBe(rendues);
  });
  it('hors combat, le temps de la prière passe et elle agit', () => {
    const b = enPriere(false);
    expect([b.getState().gameTime, soigne(b), b.getState().scheduledEffects]).toEqual([720 + ROUNDS, 5, []]);
  });
  it.each([true, false])('elle garde le Round de son Action quel que soit le Bonus, en combat %s', (enCombat) => {
    const b = enPriere(enCombat, 0, { characteristics: { 'force-mentale': 40, intelligence: 40, endurance: 30, initiative: 40, sociabilite: 110 } } as Partial<Combatant>);
    if (enCombat) rounds(b, 1);
    expect([b.getState().gameTime, soigne(b)]).toEqual([721, 5]);
  });
  it('son lanceur la montre tant qu’elle dure, sa cible non', () => {
    const b = enPriere();
    const tenus = (id: string) => sourcesDesSoinsTenus(b.getState(), id).map((s) => s.id);
    expect([tenus('mage'), tenus('e')]).toEqual([[PRIERE.id], []]);
    blesser(b, 'mage');
    expect(tenus('mage')).toEqual([]);
  });
});

describe('ce qui interrompt la prière', () => {
  const issue = (geste: (b: Banc) => void): number => {
    const b = enPriere();
    advanceTurn(b.getState, b.setState);
    jouer(b, { de: 50 });
    rounds(b, 1);
    geste(b);
    rounds(b, ROUNDS);
    return soigne(b);
  };
  it('une Blessure du lanceur, pas celle de la cible', () => {
    expect([issue((b) => blesser(b, 'mage')), issue((b) => blesser(b, 'e'))]).toEqual([0, 4]);
  });
  it('une autre Action du lanceur, pas un Tour sans Action', () => {
    expect([issue((b) => finirLeTour(b, true)), issue((b) => finirLeTour(b, false))]).toEqual([0, 5]);
  });
  it('un autre Miracle du lanceur', () => {
    expect(issue((b) => lancer(b, AUTRE.id, { sur: ['e'] }))).toBe(0);
  });
  it.each<[string, GameOp]>([
    ['Sonné', { op: 'condition', id: { id: 'sonne' }, value: 1 }], ['Brisé', { op: 'condition', id: { id: 'brise' }, value: 3 }], ['sans voix', { op: 'sansVoix', durationRounds: 20 }],
  ])('ce qui l’empêche de prier : %s (LDB 40 l.17 ; LDB 16 l.52, l.125)', (_quoi, op) => {
    const subi = (id: string) => issue((b) => { applyOps(lu(b, id), [op], { catalogue: cat(b), auteurId: null, idNeuf: b.getState().forgerUnId }); });
    expect([subi('mage'), subi('e')]).toEqual([0, 5]);
  });
  it.each(['mage', 'e'])('le départ de « %s »', (id) => {
    expect(issue((b) => {
      tourDe(b, id);
      lu(b, id).pos = { x: 0, y: 5 };
      b.getState().quitterLeCombat();
      jouer(b, { de: 50 });
      expect(lu(b, id).outOfRencontre, 'prémisse : sorti').toBeTruthy();
    })).toBe(0);
  });
  it('une Action de plus, au tour même où il la commence', () => {
    const b = enPriere(true, 0, porteur({ op: 'actionSupplementaire' }));
    b.getState().prendreLActionDePlus();
    expect([b.getState().battle!.acted, b.getState().scheduledEffects]).toEqual([false, []]);
  });
  it('une Action achetée à la réserve d’Avantage (AA 84 l.37)', () => {
    const b = enPriere();
    reglerLaPartie('combat-aa-avantage-groupe', true);
    verserLesReserves(b, 9, 0);
    b.setState((s) => ({ battle: { ...s.battle!, acted: true } }));
    b.getState().acheterUneAction();
    expect([b.getState().battle!.acted, b.getState().scheduledEffects]).toEqual([false, []]);
  });
  it.each([true, false])('une Action immédiate hors de son tour, dans le même Round, prise : %s', (acted) => {
    const b = enPriere(true, 0, porteur({ op: 'actionSupplementaire', immediate: true }));
    advanceTurn(b.getState, b.setState);
    expect(b.getState().battle!.actionsImmediates, 'prémisse : offerte').toBeTruthy();
    b.setState((s) => ({ battle: { ...s.battle!, acted } }));
    advanceTurn(b.getState, b.setState);
    expect(b.getState().scheduledEffects).toHaveLength(acted ? 0 : 1);
  });
  it('l’Action qui la lance ne l’interrompt pas', () => {
    const b = enPriere();
    advanceTurn(b.getState, b.setState);
    expect(b.getState().scheduledEffects).toHaveLength(1);
  });
  it('finir le Tour en priant ne demande aucune confirmation', () => {
    const b = enPriere();
    rounds(b, 1);
    tourDe(b, 'mage');
    b.getState().terminerLeTour();
    expect(b.getState().battle!.order[b.getState().battle!.turn]).not.toBe('mage');
  });
});
