/** CRB 038 l.19, l.27, l.31 ; LDB 09 l.521-528 ; #6899 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { remplacerLesEntrees, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { composer } from '../data/schemas/catalogue/catalogue';
import { combattantDeTest } from './combattantDeTest.testkit';
import { exigeLeDeDeMaladresse, refusDuTestDeSoin } from './healing';
import type { Coeur } from './modeleDeProgression';
import { plaiesOuvertesActives } from './plaiesOuvertes';

/** Les champs de soin que la Guérison des Blessures déclare d'un côté. */
type Soins = { soinDesAnimauxParSoinAuxAnimaux: boolean; maladresseDuSoin: boolean; plaiesOuvertes: boolean };
const tous = (v: boolean): Soins => ({ soinDesAnimauxParSoinAuxAnimaux: v, maladresseDuSoin: v, plaiesOuvertes: v });

/** La base vivante, sa Guérison des Blessures remplacée par une fixture qui déclare ses soins de chaque côté. */
const catalogue = (coeur: Coeur, base: Soins, variante: Soins) => {
  const fixture = {
    id: 'guerison-des-blessures', type: 'regles', label: 'Guérison de fixture', desc: 'fixture', source: sourceDuCoeur('4e'),
    ...base, variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), ...variante }],
  };
  return composer({ ...BIBLIOTHEQUE, ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', [fixture]) }, { coeur, regles: {} });
};

/** Le refus de la Guérison sur un animal, quand Soin aux animaux le soigne. */
const EXIGE = { motif: 'exigeSoinAuxAnimaux' } as const;

/** Ce que les trois soins décident sous `cat` : refus de la Guérison sur un animal, dé de maladresse d'une chirurgie, plaies. */
const soinsDe = (cat: ReturnType<typeof catalogue>) => {
  const animal = combattantDeTest({ groups: ['bete'], traits: [{ id: 'bestial' }] });
  return {
    refusDeLaGuerisonALAnimal: refusDuTestDeSoin(null, 'blessures', { test: 'guerison', bandages: false }, animal, cat),
    maladresseDeLaChirurgie: exigeLeDeDeMaladresse({ test: 'guerison', roll: 66, success: false }, 'chirurgie', cat),
    plaiesOuvertes: plaiesOuvertesActives(cat),
  };
};

describe('Soins de la Guérison des Blessures', () => {
  it.each([
    { coeur: '4e', attendu: false },
    { coeur: '5e', attendu: true },
  ] as const)('sous $coeur, chaque soin suit sa déclaration', ({ coeur, attendu }) => {
    expect(soinsDe(catalogue(coeur, tous(false), tous(true)))).toEqual({
      refusDeLaGuerisonALAnimal: attendu ? EXIGE : null, maladresseDeLaChirurgie: attendu, plaiesOuvertes: attendu,
    });
  });

  it('le champ déclaré décide, pas le cœur de la partie', () => {
    expect(soinsDe(catalogue('4e', tous(true), tous(false)))).toEqual({
      refusDeLaGuerisonALAnimal: EXIGE, maladresseDeLaChirurgie: true, plaiesOuvertes: true,
    });
    expect(soinsDe(catalogue('5e', tous(true), tous(false)))).toEqual({
      refusDeLaGuerisonALAnimal: null, maladresseDeLaChirurgie: false, plaiesOuvertes: false,
    });
  });
});
