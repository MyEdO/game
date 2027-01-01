/** LDB 18 l.324-340 ; CRB 037 l.55-67 ; LDB 10 l.137 ; #6899 */
import { describe, expect, it } from 'vitest';
import { composer } from '../data/schemas/catalogue/catalogue';
import { REGLES_DE_FAIM_ET_SOIF, REGLES_DE_GUERISON, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { blesseDeTest, combattantDeTest } from './combattantDeTest.testkit';
import { d10, makeRNG } from './dice';
import { applyExposureFailure, perilDExposition } from './exposure';
import { perteSansCritique } from './conditions';
import { LIVRE_D_EXPOSITION } from './expositionDeTest.testkit';
import { faitsDe } from './faits';
import type { Coeur } from './modeleDeProgression';
import { desavantagesDePrivation } from './passifsDePrivation';
import { jourDeVivres, testDePrivation } from './privation.testkit';
import { dailyFoodUpkeep, dailyWaterUpkeep, vivresDuGroupe } from './provisions';
import { passiveMods } from './trauma';
import type { UpkeepDeferTest } from './types';

type Regles = NonNullable<LivreDeTest['regles.json']>;
const source = { book: 'livre-de-base', page: 1 } as const;
const crb = { book: 'core-rulebook-5e', page: 170 } as const;

/** Les deux privations déclarées à rebours du livre : la base dit le Désavantage et la chute sans Coup critique, la
 *  variante du cœur 5e les Caractéristiques. */
const PRIVATIONS_INVERSEES: Regles = [
  { id: 'faim-et-soif', type: 'regles', label: 'Faim et Soif', desc: 'Privation inversée.', source,
    premierEchec: { faim: ['force', 'endurance'], soif: ['intelligence', 'force-mentale', 'sociabilite'] }, malusDEchec: -10,
    penaliteDEchec: 'desavantage', chuteSansCritique: true, rangees: [{ id: 'test-suivant', label: 'Tests déjà subis', dr: -1, famille: 'jet' }],
    variants: [{ when: { coeur: '5e' }, source: crb, penaliteDEchec: 'caracteristiques', chuteSansCritique: false,
      rangees: [{ id: 'test-suivant', label: 'Tests déjà subis', value: -10, famille: 'jet' }] }] },
  { id: 'exposition', type: 'regles', label: 'Exposition', desc: 'Exposition inversée.', source,
    premierEchec: { froid: ['capacite-de-tir', 'agilite', 'dexterite'], chaleur: ['intelligence', 'force-mentale'] }, malusDEchec: -10,
    penaliteDEchec: 'desavantage', chuteSansCritique: true,
    variants: [{ when: { coeur: '5e' }, source: crb, penaliteDEchec: 'caracteristiques', chuteSansCritique: false }] },
];

const FRUGAL = 'frugal-du-banc';

/** Le catalogue des privations sous `coeur`, ses deux règles déclarées par `regles` (celles du livre par défaut). */
const catalogue = (coeur: Coeur, regles: Regles = [...LIVRE_D_EXPOSITION['regles.json'], ...REGLES_DE_FAIM_ET_SOIF]) => composer({
  ...LIVRE_D_EXPOSITION,
  'regles.json': [...regles, ...REGLES_DE_GUERISON],
  'talents.json': [{ id: FRUGAL, type: 'talents', label: 'Frugal du banc', source, max: 1, test: null, specs: [], passive: [{ op: 'subsisterAvecPeu' }] }],
}, { coeur, regles: {} });

type Cat = ReturnType<typeof catalogue>;
const heros = () => combattantDeTest({ camp: 'groupe' });
const rng = () => makeRNG(1);

/** Ce que font, sous `cat`, un échec de froid, un échec de faim, une chute à 0 Blessure de froid et de soif, et la ligne
 *  du Test suivant de soif. */
function privations(cat: Cat) {
  const gele = heros();
  applyExposureFailure(gele, 1, d10(rng()), 'froid', 0, cat, perteSansCritique(cat));
  const affame = heros();
  const faim = faitsDe(testDePrivation(affame, 'faim', false, rng(), cat).log).find((f) => f.genre === 'privation');
  const transi = blesseDeTest(1, { camp: 'groupe' });
  applyExposureFailure(transi, 3, d10(rng()), 'froid', 0, cat, perteSansCritique(cat));
  const assoiffe = blesseDeTest(1, { camp: 'groupe', thirst: { days: 1, tests: 1, failures: 1 } });
  testDePrivation(assoiffe, 'soif', false, rng(), cat);
  return {
    froid: (gele.activeEffects ?? []).map((e) => e.characteristic ?? null),
    desavantagesDuFroid: desavantagesDePrivation(gele, 'agilite', cat),
    faim: { desavantage: faim && 'desavantage' in faim ? faim.desavantage : undefined, charMods: passiveMods(affame, cat).filter((m) => m.op.op === 'charMod').length },
    perilDuFroid: (transi.activeEffects ?? []).some(perilDExposition),
    joursAvantMort: assoiffe.thirst?.joursAvantMort ?? null,
  };
}

const LIVRE = {
  froid: ['capacite-de-tir', 'agilite', 'dexterite'], desavantagesDuFroid: 0,
  faim: { desavantage: undefined, charMods: 2 }, perilDuFroid: false, joursAvantMort: null,
};
const CRB = {
  froid: [null], desavantagesDuFroid: 1,
  faim: { desavantage: true, charMods: 0 }, perilDuFroid: true, joursAvantMort: 3,
};

/** Les modificateurs que la soif met sur son Test différé au rang `tests`. */
function testSuivant(cat: Cat, tests: number) {
  const c = heros();
  c.thirst = { days: 1, tests, failures: 0 };
  const specs: Parameters<UpkeepDeferTest>[0][] = [];
  dailyWaterUpkeep(c, false, 30, (spec) => { specs.push(spec); }, cat);
  return { mods: specs[0].mods, modsDR: specs[0].modsDR };
}
const ligne = { label: 'Tests déjà subis', famille: 'jet', ref: { category: 'regles', id: 'faim-et-soif' } } as const;

describe('Privations : la règle déclarée décide, sous chaque cœur', () => {
  it.each([
    { coeur: '4e', attendu: LIVRE },
    { coeur: '5e', attendu: CRB },
  ] as const)('règles du livre sous $coeur', ({ coeur, attendu }) => {
    expect(privations(catalogue(coeur))).toEqual(attendu);
  });

  it.each([
    { coeur: '4e', attendu: CRB },
    { coeur: '5e', attendu: LIVRE },
  ] as const)('règles inversées sous $coeur : le champ décide, pas le cœur', ({ coeur, attendu }) => {
    expect(privations(catalogue(coeur, PRIVATIONS_INVERSEES))).toEqual(attendu);
  });

  it('le Test suivant de Faim et Soif : −10 par Test subi au livre, ligne nulle au premier ; −1 DR au CRB, aucune au premier', () => {
    const [premier4e, second4e] = [0, 1].map((n) => testSuivant(catalogue('4e'), n));
    expect(premier4e).toEqual({ mods: [{ ...ligne, value: 0 }], modsDR: undefined });
    expect(Object.is(premier4e.mods![0].value, 0)).toBe(true);
    expect(second4e).toEqual({ mods: [{ ...ligne, value: -10 }], modsDR: undefined });
    expect([0, 2].map((n) => testSuivant(catalogue('5e'), n))).toEqual([
      { mods: undefined, modsDR: [] },
      { mods: undefined, modsDR: [{ ...ligne, dr: -2 }] },
    ]);
  });

  it('la rangée déclarée décide de l’échelle, pas le cœur', () => {
    expect(testSuivant(catalogue('4e', PRIVATIONS_INVERSEES), 1)).toEqual({ mods: undefined, modsDR: [{ ...ligne, dr: -1 }] });
  });
});

describe('subsisterAvecPeu, op passive du porteur (LDB 10 l.137)', () => {
  /** Les jours, sur `jours`, où un héros sans vivres confie un Test de Faim. */
  const joursDeTest = (talents: { talentId: string; times: number }[], jours: number) => {
    const c = combattantDeTest({ camp: 'groupe', talents });
    const tests: number[] = [];
    for (let j = 1; j <= jours; j++) dailyFoodUpkeep(c, () => null, 30, () => { tests.push(j); }, catalogue('4e'));
    return tests;
  };

  it('un porteur de l’op ne teste la faim que tous les 3 jours ; sans elle, tous les 2', () => {
    expect(joursDeTest([{ talentId: FRUGAL, times: 1 }], 6)).toEqual([3, 6]);
    expect(joursDeTest([], 6)).toEqual([2, 4, 6]);
  });

  it('un repas couvre aussi le jour suivant du porteur', () => {
    const c = combattantDeTest({ camp: 'groupe', talents: [{ talentId: FRUGAL, times: 1 }] });
    const cat = catalogue('4e');
    expect(jourDeVivres(c, vivresDuGroupe, 30, rng(), cat).rationConsumed).toBe(true);
    expect(jourDeVivres(c, () => null, 30, rng(), cat)).toMatchObject({ ate: true, rationConsumed: false });
  });
});
