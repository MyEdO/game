import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect, afterEach } from 'vitest';
import { elanApresPerte, gagnerLElan, plafondDElan, poserLElan } from './elan';
import { elanFixe } from './elan.testkit';
import { setRule, resetRule } from './policy';
import { applyOps, avantageDeCampSansFiche } from './ops';
import { combattantDeTest } from './combattantDeTest.testkit';
import { desDuTest } from './dice.testkit';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Composition } from '../data/schemas/catalogue/catalogue';

/** Les deux règles du plafond d'Avantage (LDB 14 l.197-198), sous les choix `regles`. */
const sous = (regles: Composition['regles'] = {}) => catalogueDeTest({
  'reglesOptionnelles.json': [
    { type: 'reglesOptionnelles', id: 'combat-plafond-avantage', label: 'Plafond d’Avantage', ref: 'LDB 14 l.198',
      group: 'Combat', kind: 'param', default: 10, min: 1, max: 20 },
    { type: 'reglesOptionnelles', id: 'combat-plafond-avantage-bi', label: 'Plafond = Bonus d’Initiative', ref: 'LDB 14 l.197',
      group: 'Combat', kind: 'flag', default: false },
  ],
  regles,
});

const c = (advantage: number) => combattantDeTest({ advantage: elanFixe(advantage) });
const ci = (advantage: number, I: number) => combattantDeTest({ advantage: elanFixe(advantage), characteristics: { initiative: I } });

describe('gagnerLElan — plafond « Limiter les Avantages » (LDB 14 l.198)', () => {
  it('gagne n et clampe au plafond déclaré par défaut', () => {
    const cat = sous();
    expect(plafondDElan(undefined, cat)).toBe(10);
    const a = c(0); gagnerLElan(a, 1, 'contenu', cat); expect(a.advantage).toBe(1);
    const b = c(9); gagnerLElan(b, 2, 'contenu', cat); expect(b.advantage).toBe(plafondDElan(undefined, cat));
    const d = c(10); gagnerLElan(d, 1, 'contenu', cat); expect(d.advantage).toBe(10);
  });
  it('n ≤ 0 est sans effet (jamais une perte)', () => {
    const cat = sous();
    const a = c(5); gagnerLElan(a, 0, 'contenu', cat); gagnerLElan(a, -3, 'contenu', cat); expect(a.advantage).toBe(5);
  });
  it('le plafond suit la règle choisie au catalogue (preuve « un seul edit »)', () => {
    const cat = sous({ 'combat-plafond-avantage': 5 });
    expect(plafondDElan(undefined, cat)).toBe(5);
    const a = c(4); gagnerLElan(a, 10, 'contenu', cat); expect(a.advantage).toBe(5);
  });
});

describe('elanApresPerte — perte d’Avantage (LDB 14 l.219)', () => {
  it('sans montant : tout est perdu ; avec montant : n retirés, plancher 0', () => {
    expect(elanApresPerte(4, 'tout', 'contenu', undefined)).toBe(0);
    expect(elanApresPerte(4, 1, 'contenu', undefined)).toBe(3);
    expect(elanApresPerte(1, 3, 'contenu', undefined)).toBe(0);
    expect(elanApresPerte(0, 1, 'contenu', undefined)).toBe(0);
  });
});

describe('Plafond d’Avantage = Bonus d’Initiative (LDB 14 l.197, règle optionnelle)', () => {
  it('off (défaut) : plafondDElan = plafond fixe', () => {
    expect(plafondDElan(ci(0, 45), sous())).toBe(10);
  });
  it('on : plafondDElan = Bonus d’Initiative (dizaines de l’Initiative), prime sur le plafond fixe', () => {
    const cat = sous({ 'combat-plafond-avantage-bi': true });
    expect(plafondDElan(ci(0, 45), cat)).toBe(4);
    expect(plafondDElan(ci(0, 38), cat)).toBe(3);
  });
  it('gagnerLElan clampe au Bonus d’Initiative quand la règle est active', () => {
    const a = ci(2, 45); gagnerLElan(a, 10, 'contenu', sous({ 'combat-plafond-avantage-bi': true })); expect(a.advantage).toBe(4);
  });
});

/** Les verbes d'Avantage du vocabulaire d'ops (`engine/ops.ts`), joués SANS couche state (aucun hook). */
describe('ops d’Avantage — gain additif, complétion, perte totale', () => {
  afterEach(() => resetRule('combat-plafond-avantage'));
  const heros = () => combattantDeTest({ id: 'h', label: 'Lutteur', kind: 'heros' });

  it('`gainAdvantage` S’ADDITIONNE (NADJ 16 l.34, LDB 14 l.204-209) et s’arrête au plafond (l.198)', () => {
    setRule('combat-plafond-avantage', 3);
    const h = heros();
    for (let i = 0; i < 2; i++) applyOps(h, [{ op: 'gainAdvantage', amount: 1 }], { auteurId: h.id, idNeuf: idsDeTest, rng: desDuTest, caster: h });
    expect(h.advantage).toBe(2);
    applyOps(h, [{ op: 'gainAdvantage', amount: 5 }], { auteurId: h.id, idNeuf: idsDeTest, rng: desDuTest, caster: h });
    expect(h.advantage).toBe(3);
  });

  it('`topUpAdvantage` COMPLÈTE jusqu’à `amount`, sans jamais retirer (MDG 16 l.11)', () => {
    const h = heros();
    applyOps(h, [{ op: 'topUpAdvantage', amount: 2 }], { auteurId: h.id, idNeuf: idsDeTest, rng: desDuTest, caster: h });
    applyOps(h, [{ op: 'topUpAdvantage', amount: 2 }], { auteurId: h.id, idNeuf: idsDeTest, rng: desDuTest, caster: h });
    expect(h.advantage).toBe(2);
    poserLElan(h, 4);
    applyOps(h, [{ op: 'topUpAdvantage', amount: 2 }], { auteurId: h.id, idNeuf: idsDeTest, rng: desDuTest, caster: h });
    expect(h.advantage).toBe(4);
  });

  it('`spendAdvantage` sans `amount` fait perdre TOUS les Avantages (LDB 14 l.219)', () => {
    const h = heros();
    poserLElan(h, 4);
    applyOps(h, [{ op: 'spendAdvantage' }], { auteurId: h.id, idNeuf: idsDeTest, rng: desDuTest, caster: h });
    expect(h.advantage).toBe(0);
  });
});

describe('avantageDeCampSansFiche — l’Avantage d’un camp sans fiche (#2333)', () => {
  it('lit le vocabulaire d’Avantage par les primitives : gain plafonné, perte totale ou de 1, plancher 0', () => {
    expect(avantageDeCampSansFiche(elanFixe(1), [{ op: 'gainAdvantage', amount: 1 }], 3, desDuTest)).toBe(2);
    expect(avantageDeCampSansFiche(elanFixe(2), [{ op: 'gainAdvantage', amount: 5 }], 3, desDuTest), 'plafond').toBe(3);
    expect(avantageDeCampSansFiche(elanFixe(3), [{ op: 'spendAdvantage' }], 3, desDuTest), 'tout').toBe(0);
    expect(avantageDeCampSansFiche(elanFixe(2), [{ op: 'spendAdvantage', amount: 1 }], 3, desDuTest)).toBe(1);
    expect(avantageDeCampSansFiche(elanFixe(0), [{ op: 'spendAdvantage', amount: 1 }], 3, desDuTest), 'plancher').toBe(0);
  });

  it('une op hors du vocabulaire d’Avantage LÈVE, nommée', () => {
    expect(() => avantageDeCampSansFiche(elanFixe(0), [{ op: 'topUpAdvantage', amount: 1 }], 3, desDuTest)).toThrow(/topUpAdvantage/);
  });
});
