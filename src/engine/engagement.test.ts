import { projeterLesEtats } from './conditions';
import { describe, it, expect } from 'vitest';
import { Combatant } from './types';
import { engagesDe, isEngaged, isEngagedWith, engage, disengageFrom, decayEngagement, chargeAdvantage, cibleDeMeleeOuverte } from './engagement';
import { chargeReach } from './movement';
import { FICHE_DE_TEST, combattantDeTest, blessuresDeBase } from './combattantDeTest.testkit';
import { AUX_ARMES_DE_TEST, catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { bibliothequeDe, composer } from '../data/schemas/catalogue/catalogue';

/** Les règles de la sortie du combat (`isOutOfAction`), et la fiche « Attaquer » qui verrouille la cible de mêlée sous
 *  chaque cœur. LDB 18 l.46 ; AA 45 l.43 ; LDB 13 l.114 ; CRB 036 l.5 */
const cat = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'regles.json': [{
    id: 'attaquer', type: 'regles', label: 'Attaquer', desc: '', source: { book: 'livre-de-base', page: 158 }, cibleEngageeExigee: true,
    variants: [{ when: { coeur: '5e' }, source: { book: 'core-rulebook-5e', page: 164 }, cibleEngageeExigee: false }],
  }],
});

const mk = (id: string, wounds = 10): Combatant =>
  combattantDeTest({ id, label: id, camp: 'ennemis', wounds: blessuresDeBase(10, wounds), conditions: [] });

describe('Engagé — pose / levée (LDB 13 l.169-171)', () => {
  it('engage() pose le lien des DEUX côtés + marque le coup ce Round ; idempotent', () => {
    const a = mk('a');
    const b = mk('b');
    engage(a, b);
    expect(isEngaged(a, [a, b], cat)).toBe(true);
    expect(isEngaged(b, [a, b], cat)).toBe(true);
    expect(isEngagedWith(a, b, cat)).toBe(true);
    expect(isEngagedWith(b, a, cat)).toBe(true);
    engage(a, b); // idempotent
    expect(a.engagedWith).toEqual(['b']);
    expect(a.meleeThisRound).toEqual(['b']);
  });
  it('disengageFrom() retire des deux côtés', () => {
    const a = mk('a');
    const b = mk('b');
    engage(a, b);
    disengageFrom(a, b);
    expect(isEngaged(a, [a, b], cat)).toBe(false);
    expect(isEngaged(b, [a, b], cat)).toBe(false);
  });
  it('un lien vers un adversaire hors de combat ne se lit pas, quel que soit le chemin qui l\'y a mis (LDB 13 l.169-171)', () => {
    const a = mk('a');
    const b = mk('b');
    const c = mk('c');
    engage(a, b);
    engage(a, c);
    projeterLesEtats(c, [{ id: 'inconscient', value: 1 }]);
    expect(engagesDe(a, [a, b, c], cat).map((x) => x.id)).toEqual(['b']);
    expect([isEngagedWith(a, b, cat), isEngagedWith(a, c, cat)]).toEqual([true, false]);
    b.dead = true;
    expect(isEngaged(a, [a, b, c], cat)).toBe(false);
  });
  it('la sortie du combat se lit sous le catalogue reçu : un figurant à 0 Blessure sous la Mort Subite d’Aux Armes (AA 45 l.43)', () => {
    const mortSubite = catalogueDeTest({
      ...AUX_ARMES_DE_TEST,
      'reglesOptionnelles.json': REGLES_DES_FLUX, regles: { 'combat-aa-blessures': 'aa', 'combat-mort-subite': 'tous' },
    });
    const a = mk('a');
    const b = mk('b');
    const c = { ...mk('c', 0), porteurDeFiche: FICHE_DE_TEST };
    engage(a, b);
    engage(a, c);
    expect(engagesDe(a, [a, b, c], mortSubite).map((x) => x.id)).toEqual(['b']);
    expect(isEngagedWith(a, c, mortSubite)).toBe(false);
    expect(engagesDe(a, [a, b, c], cat).map((x) => x.id), 'LDB 18 l.46 : 0 Blessure ne met pas hors de combat').toEqual(['b', 'c']);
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

describe('cibleDeMeleeOuverte — verrou de l’Engagement sous chaque cœur (LDB 13 l.114 ; CRB 036 l.5)', () => {
  const cat5e = composer(bibliothequeDe(cat), { regles: cat.composition.regles, coeur: '5e' });
  it('Engagé avec b, a ne frappe pas c au 4e ; au 5e, c est ouverte', () => {
    const [a, b, c] = [mk('a'), mk('b'), mk('c')];
    engage(a, b);
    expect(cibleDeMeleeOuverte(a, c, [a, b, c], cat)).toBe(false);
    expect(cibleDeMeleeOuverte(a, b, [a, b, c], cat)).toBe(true);
    expect(cibleDeMeleeOuverte(a, c, [a, b, c], cat5e)).toBe(true);
  });
});

describe('chargeAdvantage — +1 si la cible est à ≥ M mètres, dans la portée de Charge (LDB 15 l.37)', () => {
  const MPT = 2;
  const budget = (M: number) => chargeReach(M, 1, MPT, cat);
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
    expect(chargeAdvantage(4, 17, chargeReach(4, 2, MPT, cat), MPT)).toBe(1); // Course ×2 : 16 cases + l’arrivée adjacente
    expect(chargeAdvantage(4, 18, chargeReach(4, 2, MPT, cat), MPT)).toBe(0);
  });
  it('à 10 m par case : M4 → seuil 1 case (≥ 4 m), portée 1 case (16 m), cible jusqu’à 2', () => {
    expect(chargeAdvantage(4, 1, chargeReach(4, 1, 10, cat), 10)).toBe(1);
    expect(chargeAdvantage(4, 2, chargeReach(4, 1, 10, cat), 10)).toBe(1);
    expect(chargeAdvantage(4, 3, chargeReach(4, 1, 10, cat), 10)).toBe(0);
  });
});
