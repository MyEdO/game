import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect, afterEach } from 'vitest';
import { advantageCap, advantageCapFor, gainAdvantage, avantageApresPerte } from './advantage';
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

const c = (advantage: number) => combattantDeTest({ advantage });
const ci = (advantage: number, I: number) => combattantDeTest({ advantage, characteristics: { initiative: I } });

describe('gainAdvantage — plafond « Limiter les Avantages » (LDB 14 l.198)', () => {
  it('gagne n (défaut 1) et clampe au plafond déclaré par défaut', () => {
    const cat = sous();
    expect(advantageCap(cat)).toBe(10);
    const a = c(0); gainAdvantage(a, undefined, cat); expect(a.advantage).toBe(1);
    const b = c(9); gainAdvantage(b, 2, cat); expect(b.advantage).toBe(advantageCap(cat));
    const d = c(10); gainAdvantage(d, 1, cat); expect(d.advantage).toBe(10);
  });
  it('n ≤ 0 est sans effet (jamais une perte)', () => {
    const cat = sous();
    const a = c(5); gainAdvantage(a, 0, cat); gainAdvantage(a, -3, cat); expect(a.advantage).toBe(5);
  });
  it('le plafond suit la règle choisie au catalogue (preuve « un seul edit »)', () => {
    const cat = sous({ 'combat-plafond-avantage': 5 });
    expect(advantageCap(cat)).toBe(5);
    const a = c(4); gainAdvantage(a, 10, cat); expect(a.advantage).toBe(5);
  });
});

describe('avantageApresPerte — perte d’Avantage (LDB 14 l.219)', () => {
  it('sans montant : tout est perdu ; avec montant : n retirés, plancher 0', () => {
    expect(avantageApresPerte(4)).toBe(0);
    expect(avantageApresPerte(4, 1)).toBe(3);
    expect(avantageApresPerte(1, 3)).toBe(0);
    expect(avantageApresPerte(0, 1)).toBe(0);
  });
});

describe('Plafond d’Avantage = Bonus d’Initiative (LDB 14 l.197, règle optionnelle)', () => {
  it('off (défaut) : advantageCapFor = plafond fixe', () => {
    expect(advantageCapFor(ci(0, 45), sous())).toBe(10);
  });
  it('on : advantageCapFor = Bonus d’Initiative (dizaines de l’Initiative), prime sur le plafond fixe', () => {
    const cat = sous({ 'combat-plafond-avantage-bi': true });
    expect(advantageCapFor(ci(0, 45), cat)).toBe(4);
    expect(advantageCapFor(ci(0, 38), cat)).toBe(3);
  });
  it('gainAdvantage clampe au Bonus d’Initiative quand la règle est active', () => {
    const a = ci(2, 45); gainAdvantage(a, 10, sous({ 'combat-plafond-avantage-bi': true })); expect(a.advantage).toBe(4);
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
    h.advantage = 4;
    applyOps(h, [{ op: 'topUpAdvantage', amount: 2 }], { auteurId: h.id, idNeuf: idsDeTest, rng: desDuTest, caster: h });
    expect(h.advantage).toBe(4);
  });

  it('`spendAdvantage` sans `amount` fait perdre TOUS les Avantages (LDB 14 l.219)', () => {
    const h = heros();
    h.advantage = 4;
    applyOps(h, [{ op: 'spendAdvantage' }], { auteurId: h.id, idNeuf: idsDeTest, rng: desDuTest, caster: h });
    expect(h.advantage).toBe(0);
  });
});

describe('avantageDeCampSansFiche — l’Avantage d’un camp sans fiche (#2333)', () => {
  it('lit le vocabulaire d’Avantage par les primitives : gain plafonné, perte totale ou de 1, plancher 0', () => {
    expect(avantageDeCampSansFiche(1, [{ op: 'gainAdvantage', amount: 1 }], 3, desDuTest)).toBe(2);
    expect(avantageDeCampSansFiche(2, [{ op: 'gainAdvantage', amount: 5 }], 3, desDuTest), 'plafond').toBe(3);
    expect(avantageDeCampSansFiche(3, [{ op: 'spendAdvantage' }], 3, desDuTest), 'tout').toBe(0);
    expect(avantageDeCampSansFiche(2, [{ op: 'spendAdvantage', amount: 1 }], 3, desDuTest)).toBe(1);
    expect(avantageDeCampSansFiche(0, [{ op: 'spendAdvantage', amount: 1 }], 3, desDuTest), 'plancher').toBe(0);
  });

  it('une op hors du vocabulaire d’Avantage LÈVE, nommée', () => {
    expect(() => avantageDeCampSansFiche(0, [{ op: 'topUpAdvantage', amount: 1 }], 3, desDuTest)).toThrow(/topUpAdvantage/);
  });
});
