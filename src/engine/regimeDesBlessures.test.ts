/** AA 41 l.5 ; CRB 116 l.7 ; #6164 */
import { describe, expect, it } from 'vitest';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { remplacerLesEntrees, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import { composer } from '../data/schemas/catalogue/catalogue';
import { AUX_ARMES_DE_TEST, REGLES_DES_FLUX, testNommeDeTest, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest, combattantDeTest, FICHE_DE_TEST } from './combattantDeTest.testkit';
import { critiquesDuCoup, jeuDeCritique, REGIMES_DE_CRITIQUE } from './critical';
import type { Coeur } from './modeleDeProgression';
import { blessuresAuxArmesOffertes, momentDeLaRecuperation, regimeDesBlessures } from './regimeDesBlessures';
import { nuitDuDormeur } from './rest';

const option = 'combat-aa-blessures';
const avecOption = { 'reglesOptionnelles.json': REGLES_DES_FLUX };
const complet = { ...AUX_ARMES_DE_TEST, ...avecOption };
const choix = { [option]: 'aa' };

describe.each([
  { edition: '4e', tables: 'ldb', autre: '5e' },
  { edition: '5e', tables: 'crb', autre: '4e' },
] as const)('Blessures sous le cœur $edition', ({ edition, tables, autre }) => {
  it('le défaut et le choix enregistré « ldb » suivent les tables du cœur de la partie', () => {
    const selections: Record<string, string>[] = [{}, { [option]: 'ldb' }];
    for (const regles of selections) {
      const cat = composer(complet, { coeur: edition, regles });
      expect(blessuresAuxArmesOffertes(cat)).toBe(true);
      expect(regimeDesBlessures(cat)).toEqual({ regime: tables, tablesDuCoeur: tables });
    }
  });

  it('le choix Aux Armes remplace le régime et conserve les tables du cœur', () => {
    const cat = composer(complet, { coeur: edition, regles: choix });
    expect(regimeDesBlessures(cat)).toEqual({ regime: 'aa', tablesDuCoeur: tables });
  });

  it('un choix enregistré sans livre, sans règle ou hors du cœur offert revient aux tables du cœur', () => {
    const autreCoeur = {
      ...AUX_ARMES_DE_TEST,
      'reglesOptionnelles.json': REGLES_DES_FLUX.map((r) => r.id === option ? { ...r, coeur: autre } : r),
    } satisfies LivreDeTest;
    for (const livre of [avecOption, AUX_ARMES_DE_TEST, autreCoeur]) {
      const cat = composer(livre, { coeur: edition, regles: choix });
      expect(blessuresAuxArmesOffertes(cat)).toBe(false);
      expect(regimeDesBlessures(cat)).toEqual({ regime: tables, tablesDuCoeur: tables });
    }
  });

  it('un défaut AA du catalogue ne suffit pas à activer le supplément', () => {
    const livre = {
      ...AUX_ARMES_DE_TEST,
      'reglesOptionnelles.json': REGLES_DES_FLUX.map((r) => r.id === option ? { ...r, default: 'aa' } : r),
    } satisfies LivreDeTest;
    expect(regimeDesBlessures(composer(livre, { coeur: edition, regles: {} }))).toEqual({ regime: tables, tablesDuCoeur: tables });
  });
});

// LDB 18 l.15 ; CRB 038 l.9 ; LDB 41 l.170 ; AA 41 l.5
it.each([
  { coeur: '4e', mode: 'ldb', regime: 'ldb', aZero: 'aTerreEtDecompte' },
  { coeur: '4e', mode: 'aa', regime: 'aa', aZero: 'aTerreEtDecompte' },
  { coeur: '5e', mode: 'ldb', regime: 'crb', aZero: 'critiquesSeules' },
  { coeur: '5e', mode: 'aa', regime: 'aa', aZero: 'critiquesSeules' },
] as const)('sous $coeur, choix $mode : le passage à zéro et l’Atout se lisent sur les tables du cœur', ({ coeur, mode, regime, aZero }) => {
  const cat = composer(complet, { coeur, regles: { [option]: mode } });
  const { tablesDuCoeur } = regimeDesBlessures(cat);
  expect(REGIMES_DE_CRITIQUE[tablesDuCoeur].aZero).toBe(aZero);
  expect(jeuDeCritique(false, cat)).toBe(regime);
  expect(jeuDeCritique(true, cat)).toBe(tablesDuCoeur);
});

// LDB 18 l.46 ; CRB 038 l.96-98 ; AA 45 l.43-45 ; #1595 c.6219992594
it.each([
  { coeur: '4e', mode: 'ldb', exact: false, exces: true },
  { coeur: '5e', mode: 'ldb', exact: true, exces: true },
  { coeur: '4e', mode: 'aa', exact: false, exces: false },
  { coeur: '5e', mode: 'aa', exact: false, exces: false },
] as const)('Mort subite portée par le coup du figurant sous $coeur, choix $mode', ({ coeur, mode, exact, exces }) => {
  const cat = composer(complet, { coeur, regles: { [option]: mode } });
  const figurant = combattantDeTest({ camp: 'ennemis', porteurDeFiche: FICHE_DE_TEST, important: false });
  const compte = (current: number, blessures: number) => critiquesDuCoup(figurant, {
    current, blessures, prise: true, touche: true, coupCritique: null, relance: false,
  }, undefined, cat);
  expect(compte(3, 3)).toMatchObject({ mortSubite: exact, critiques: [] });
  expect(compte(3, 4)).toMatchObject({ mortSubite: exces, critiques: [] });
  expect(compte(3, 2).mortSubite).toBe(false);
  expect(compte(0, 0).mortSubite).toBe(false);
});

type Moment = ReturnType<typeof momentDeLaRecuperation>;

/** La base vivante, sa Guérison des Blessures remplacée par une fixture qui déclare le moment de chaque côté. */
const guerison = (coeur: Coeur, base: Moment, variante: Moment) => {
  const fixture = {
    id: 'guerison-des-blessures', type: 'regles', label: 'Guérison de fixture', desc: 'fixture', source: sourceDuCoeur('4e'),
    momentDeLaRecuperation: base, tests: [testNommeDeTest('recuperer', 'resistance', 'accessible')],
    variants: [{ when: { coeur: '5e' }, source: sourceDuCoeur('5e'), momentDeLaRecuperation: variante }],
  };
  return composer({ ...BIBLIOTHEQUE, ...remplacerLesEntrees(BIBLIOTHEQUE, 'regles', [fixture]) }, { coeur, regles: {} });
};

/** Les Tests que la nuit d'un dormeur blessé et en proie aux cauchemars confie à sa cascade, dans leur ordre. */
const testsDeLaNuit = (cat: ReturnType<typeof guerison>) => {
  const dormeur = { ...blesseDeTest(1, { id: 'h', camp: 'groupe' }), nightmares: true };
  const kinds: string[] = [];
  nuitDuDormeur(dormeur, (spec) => { kinds.push(spec.kind); }, { jour: 0 }, cat);
  return { kinds, blessures: dormeur.wounds.current };
};

// LDB 18 l.294 ; CRB 038 l.13 ; LDB 21 l.95
describe('Moment de la récupération', () => {
  it.each([
    { coeur: '4e', moment: 'apresLeSommeil', kinds: ['recuperation', 'cauchemar'] },
    { coeur: '5e', moment: 'finDuJour', kinds: ['cauchemar'] },
  ] as const)('sous $coeur, la récupération se joue $moment', ({ coeur, moment, kinds }) => {
    const cat = guerison(coeur, 'apresLeSommeil', 'finDuJour');
    expect(momentDeLaRecuperation(cat)).toBe(moment);
    expect(testsDeLaNuit(cat)).toEqual({ kinds, blessures: 1 });
  });

  it('le moment déclaré décide, pas le cœur de la partie', () => {
    expect(testsDeLaNuit(guerison('4e', 'finDuJour', 'apresLeSommeil')).kinds).toEqual(['cauchemar']);
    expect(testsDeLaNuit(guerison('5e', 'finDuJour', 'apresLeSommeil')).kinds).toEqual(['recuperation', 'cauchemar']);
  });
});
