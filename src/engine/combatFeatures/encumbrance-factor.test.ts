/**
 * `encumbranceFactor` (ADE II 12 l.104-108) — capacité de race/créature MULTIPLIANT (Bonus de Force +
 * Bonus d'Endurance) avant l'ajout additif de Costaud (`talentFormule`). Le porteur DONNÉE est le
 * Trait racial `ogre` (`traits.json`, capabilities.encumbranceFactor:2, lu par `traitEncumbranceFactor`,
 * `talentEffects.ts`) — le talent optionnel « Massif » (`archives-de-l-empire-2` ADE II 08 l.140-156) est un mécanisme
 * DISTINCT (choix de Taille), pas le porteur de la règle inconditionnelle ADE II 12 l.106. `maxEncumbrance`
 * (`items/charge.ts`) compose le PLUS GRAND facteur des Traits portés (`traitEncumbranceFactor`) — ce test
 * prouve le cœur PUR `maxEncumbranceFactor` ET l'intégration
 * bout-en-bout sur une créature réelle du registre (`ogre`).
 */
import { describe, it, expect } from 'vitest';
import { maxEncumbranceFactor } from './dispatch';
import { maxEncumbrance } from '../items/charge';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import { bonus } from '../characteristics';
import { combattantDeTest } from '../combattantDeTest.testkit';
import { traitsSansTirage, type PorteurDeTraits } from '../statEntry';

const SANS_INDICE: PorteurDeTraits = { id: 'c', indice: () => 0 };

describe('encumbranceFactor (ADE II 12 l.106) — facteur MULTIPLICATIF sur BF+BE', () => {
  it('0 excédent : sans capacité, facteur = 1 (aucun effet)', () => {
    expect(maxEncumbranceFactor([])).toBe(1);
    expect(maxEncumbranceFactor([{}])).toBe(1);
  });

  it('cas nominal : le facteur porté (×2) l’emporte', () => {
    expect(maxEncumbranceFactor([{ encumbranceFactor: 2 }])).toBe(2);
  });

  it('non cumulatif : le plus grand facteur l’emporte, jamais la somme', () => {
    expect(maxEncumbranceFactor([{ encumbranceFactor: 2 }, { encumbranceFactor: 2 }])).toBe(2);
  });

  it("maxEncumbrance compose le facteur AVANT l'ajout additif de Costaud (LDB 10) : sans capacité, la formule est INCHANGÉE", () => {
    const c = combattantDeTest({ characteristics: { force: 35, endurance: 42 }, talents: [] });
    expect(maxEncumbrance(c)).toBe(3 + 4); // (BF+BE) × 1 + 0 — parité avec le comportement pré-#513
  });

  it('#513 — un ogre RÉEL du registre (bestiaire) porte le Trait racial `ogre` : maxEnc = (BF+BE) × 2', () => {
    const ogre = entreeDe('creatures', 'ogre', catalogueDuProcessus())!;
    expect(ogre.traits.some((t) => t.id === 'ogre')).toBe(true);
    const c = combattantDeTest({ characteristics: { force: ogre.char.force!, endurance: ogre.char.endurance! }, traits: traitsSansTirage(ogre.traits, SANS_INDICE, catalogueDuProcessus()) });
    const bf = bonus(ogre.char.force ?? 0);
    const be = bonus(ogre.char.endurance ?? 0);
    expect(maxEncumbrance(c)).toBe((bf + be) * 2);
  });

  it('#513 — un NON-ogre (Trait racial absent) reste au facteur ×1', () => {
    const humain = entreeDe('creatures', 'humain', catalogueDuProcessus())!;
    expect(humain.traits.some((t) => t.id === 'ogre')).toBe(false);
    const c = combattantDeTest({ characteristics: { force: humain.char.force!, endurance: humain.char.endurance! }, traits: traitsSansTirage(humain.traits, SANS_INDICE, catalogueDuProcessus()) });
    const bf = bonus(humain.char.force ?? 0);
    const be = bonus(humain.char.endurance ?? 0);
    expect(maxEncumbrance(c)).toBe(bf + be);
  });

  it('#513 — le PLUS GRAND facteur l’emporte, jamais le cumul (deux Traits porteurs ×2 et ×3 → ×3)', () => {
    // Cœur PUR : deux capacités porteuses ×2 et ×3 composent au PLUS GRAND (×3), jamais ×5 (somme).
    expect(maxEncumbranceFactor([{ encumbranceFactor: 2 }, { encumbranceFactor: 3 }])).toBe(3);
  });
});
