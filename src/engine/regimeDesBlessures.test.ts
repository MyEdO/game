/** AA 06 l.556 ; CRB 116 l.7 ; #6164 */
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, REGLES_DES_FLUX, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { combattantDeTest, FICHE_DE_TEST } from './combattantDeTest.testkit';
import { critiquesDuCoup } from './critical';
import { blessuresAuxArmesOffertes, regimeDesBlessures } from './regimeDesBlessures';

const option = 'combat-aa-blessures';
const avecOption = { 'reglesOptionnelles.json': REGLES_DES_FLUX };
const complet = { ...AUX_ARMES_DE_TEST, ...avecOption };
const choix = { [option]: 'aa' };

describe.each([
  { edition: '4e', coeur: 'ldb', autre: '5e' },
  { edition: '5e', coeur: 'crb', autre: '4e' },
] as const)('Blessures sous le cœur $edition', ({ edition, coeur, autre }) => {
  it('le défaut et le choix enregistré « ldb » suivent le cœur de la partie', () => {
    const selections: Record<string, string>[] = [{}, { [option]: 'ldb' }];
    for (const regles of selections) {
      const cat = composer(complet, { coeur: edition, regles });
      expect(blessuresAuxArmesOffertes(cat)).toBe(true);
      expect(regimeDesBlessures(cat)).toEqual({ coeur, regime: coeur });
    }
  });

  it('le choix Aux Armes remplace le régime et conserve le cœur', () => {
    const cat = composer(complet, { coeur: edition, regles: choix });
    expect(regimeDesBlessures(cat)).toEqual({ coeur, regime: 'aa' });
  });

  it('un choix enregistré sans livre, sans règle ou hors du cœur offert revient au cœur', () => {
    const autreCoeur = {
      ...AUX_ARMES_DE_TEST,
      'reglesOptionnelles.json': REGLES_DES_FLUX.map((r) => r.id === option ? { ...r, coeur: autre } : r),
    } satisfies LivreDeTest;
    for (const livre of [avecOption, AUX_ARMES_DE_TEST, autreCoeur]) {
      const cat = composer(livre, { coeur: edition, regles: choix });
      expect(blessuresAuxArmesOffertes(cat)).toBe(false);
      expect(regimeDesBlessures(cat)).toEqual({ coeur, regime: coeur });
    }
  });

  it('un défaut AA du catalogue ne suffit pas à activer le supplément', () => {
    const livre = {
      ...AUX_ARMES_DE_TEST,
      'reglesOptionnelles.json': REGLES_DES_FLUX.map((r) => r.id === option ? { ...r, default: 'aa' } : r),
    } satisfies LivreDeTest;
    expect(regimeDesBlessures(composer(livre, { coeur: edition, regles: {} }))).toEqual({ coeur, regime: coeur });
  });
});

// LDB 18 l.46 ; CRB 038 l.96-98 ; AA 07 l.65-67 ; #1595 c.6219992594
it.each([
  { coeur: '4e', mode: 'ldb', exact: false, exces: true },
  { coeur: '5e', mode: 'ldb', exact: true, exces: true },
  { coeur: '4e', mode: 'aa', exact: false, exces: false },
  { coeur: '5e', mode: 'aa', exact: false, exces: false },
] as const)('Mort subite portée par le coup du figurant sous $coeur, choix $mode', ({ coeur, mode, exact, exces }) => {
  const cat = composer(complet, { coeur, regles: { [option]: mode } });
  const figurant = combattantDeTest({ kind: 'ennemi', porteurDeFiche: FICHE_DE_TEST, important: false });
  const compte = (current: number, blessures: number) => critiquesDuCoup(figurant, {
    current, blessures, prise: true, touche: true, coupCritique: null, relance: false,
  }, undefined, cat);
  expect(compte(3, 3)).toMatchObject({ mortSubite: exact, critiques: [] });
  expect(compte(3, 4)).toMatchObject({ mortSubite: exces, critiques: [] });
  expect(compte(3, 2).mortSubite).toBe(false);
  expect(compte(0, 0).mortSubite).toBe(false);
});
