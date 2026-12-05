import { describe, it, expect } from 'vitest';
import { Combatant } from './types';
import { engagesDe, isEngaged, isEngagedWith, engage, disengageFrom, decayEngagement, chargeAdvantage } from './engagement';
import { chargeReach } from './movement';

const mk = (id: string, wounds = 10): Combatant =>
  ({ id, name: id, kind: 'ennemi', wounds: { current: wounds, max: 10 }, conditions: [] }) as unknown as Combatant;

describe('Engagé — pose / levée (LDB 13 l.169-171)', () => {
  it('engage() pose le lien des DEUX côtés + marque le coup ce Round ; idempotent', () => {
    const a = mk('a');
    const b = mk('b');
    engage(a, b);
    expect(isEngaged(a, [a, b])).toBe(true);
    expect(isEngaged(b, [a, b])).toBe(true);
    expect(isEngagedWith(a, b)).toBe(true);
    expect(isEngagedWith(b, a)).toBe(true);
    engage(a, b); // idempotent
    expect(a.engagedWith).toEqual(['b']);
    expect(a.meleeThisRound).toEqual(['b']);
  });
  it('disengageFrom() retire des deux côtés', () => {
    const a = mk('a');
    const b = mk('b');
    engage(a, b);
    disengageFrom(a, b);
    expect(isEngaged(a, [a, b])).toBe(false);
    expect(isEngaged(b, [a, b])).toBe(false);
  });
  it('un lien vers un adversaire hors de combat ne se lit pas, quel que soit le chemin qui l\'y a mis (LDB 13 l.169-171)', () => {
    const a = mk('a');
    const b = mk('b');
    const c = mk('c');
    engage(a, b);
    engage(a, c);
    c.conditions = [{ id: 'inconscient', value: 1 }];
    expect(engagesDe(a, [a, b, c]).map((x) => x.id)).toEqual(['b']);
    expect([isEngagedWith(a, b), isEngagedWith(a, c)]).toEqual([true, false]);
    b.dead = true;
    expect(isEngaged(a, [a, b, c])).toBe(false);
  });
  it('decayEngagement : un lien rafraîchi ce Round SURVIT, un lien non rafraîchi TOMBE', () => {
    const a = mk('a');
    const b = mk('b');
    const c = mk('c');
    engage(a, b); // rafraîchi (meleeThisRound contient le lien)
    a.engagedWith = ['b', 'c']; // c = lien hérité non rafraîchi
    b.engagedWith = ['a'];
    c.engagedWith = ['a'];
    decayEngagement([a, b, c]);
    expect(a.engagedWith).toEqual(['b']); // b survit, c tombe
    expect(c.engagedWith).toEqual([]); // côté c aussi
    expect(a.meleeThisRound).toEqual([]); // vidé après decay
  });
  it('decayEngagement : symétrie croisée — A a frappé B (mais pas B→A) → la paire SURVIT des deux côtés', () => {
    const a = mk('a');
    const b = mk('b');
    a.engagedWith = ['b'];
    b.engagedWith = ['a'];
    a.meleeThisRound = ['b']; // seul A a frappé
    b.meleeThisRound = [];
    decayEngagement([a, b]);
    expect(a.engagedWith).toEqual(['b']);
    expect(b.engagedWith).toEqual(['a']); // survit grâce au snapshot croisé
  });
  it('decayEngagement : un lien vers un combattant hors d’action (Blessures ≤ 0) tombe', () => {
    const a = mk('a');
    const dead = mk('d', 0);
    a.engagedWith = ['d'];
    a.meleeThisRound = ['d'];
    dead.engagedWith = ['a'];
    decayEngagement([a, dead]);
    expect(a.engagedWith).toEqual([]); // d mort → lien purgé
  });
});

describe('chargeAdvantage — +1 si la cible est à ≥ M mètres, dans la portée de Charge (LDB 15 l.37)', () => {
  const MPT = 2;
  const budget = (M: number) => chargeReach(M, 1, MPT);
  it('M=4 à 2 m par case : seuil 2 cases (4 m), portée 8 cases (16 m), arrivée adjacente → cible jusqu’à 9', () => {
    expect(chargeAdvantage(4, 0, budget(4), MPT)).toBe(0); // déjà au contact
    expect(chargeAdvantage(4, 1, budget(4), MPT)).toBe(0); // 2 m < 4 m
    expect(chargeAdvantage(4, 2, budget(4), MPT)).toBe(1);
    expect(chargeAdvantage(4, 8, budget(4), MPT)).toBe(1);
    expect(chargeAdvantage(4, 9, budget(4), MPT)).toBe(1);
    expect(chargeAdvantage(4, 10, budget(4), MPT)).toBe(0);
  });
  it('M impair / autres valeurs à 2 m par case', () => {
    expect(chargeAdvantage(3, 1, budget(3), MPT)).toBe(0);
    expect(chargeAdvantage(3, 2, budget(3), MPT)).toBe(1); // 4 m ≥ 3 m
    expect(chargeAdvantage(3, 7, budget(3), MPT)).toBe(1);
    expect(chargeAdvantage(3, 8, budget(3), MPT)).toBe(0);
    expect(chargeAdvantage(5, 2, budget(5), MPT)).toBe(0); // 4 m < 5 m
    expect(chargeAdvantage(5, 3, budget(5), MPT)).toBe(1);
  });
  it('la borne est la portée de Charge reçue, multiplicateur de Course compris', () => {
    expect(chargeAdvantage(4, 17, chargeReach(4, 2, MPT), MPT)).toBe(1); // Course ×2 : 16 cases + l’arrivée adjacente
    expect(chargeAdvantage(4, 18, chargeReach(4, 2, MPT), MPT)).toBe(0);
  });
  it('à 10 m par case : M4 → seuil 1 case (≥ 4 m), portée 1 case (16 m), cible jusqu’à 2', () => {
    expect(chargeAdvantage(4, 1, chargeReach(4, 1, 10), 10)).toBe(1);
    expect(chargeAdvantage(4, 2, chargeReach(4, 1, 10), 10)).toBe(1);
    expect(chargeAdvantage(4, 3, chargeReach(4, 1, 10), 10)).toBe(0);
  });
});
