import { describe, it, expect } from 'vitest';
import { catalogueDu } from './catalogueDu';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { Combatant } from './types';
import { RNG, makeRNG } from './dice';
import { MINUTES_PER_DAY } from './clock';
import {
  avancerLesMaladies,
  applyContraction,
  contagiousDiseases,
  contractDisease,
  contractionDue,
  prolongDisease,
  tickDisease,
  type PorteurDeMaladies,
} from './disease';
import { mangerLaCale, noterLeRepas, type LotDeVivres } from './provisions';
import { porteEntretien, applique } from './upkeepPorte.testkit';
import { desDuTest, desEnSuite } from './dice.testkit';
import { fixtureText } from '../i18n/fixtureText';
import { faitsDe } from './faits';
import { campOf } from './relations';

/** RNG scripté : renvoie les valeurs dans l'ordre. */
const seq = (values: number[]): RNG => desEnSuite(values);
const sick = (over: Partial<Combatant> = {}): Combatant => ({ label: 'Marin', diseases: [], conditions: [], skills: [], ...over }) as Combatant;
const vide = catalogueDeTest({});
const FRAIS = idDeFixtureSousCatalogue('trapping', 'nourriture-courses-journee', undefined, vide);
const BISCUITS = idDeFixtureSousCatalogue('trapping', 'ration-biscuits-de-mer', undefined, vide);
const pneumonie = idDeFixtureSousCatalogue('maladie', 'pneumonie', undefined, vide);
const symptome = (id: string) => idDeFixtureSousCatalogue('symptome', id, undefined, vide);
const symptomes = (...ids: string[]) => ids.map((id) => ({ symptomId: symptome(id) }));
const ldb = { book: 'livre-de-base', page: 188 };
const mdg = { book: 'mer-des-griffes', page: 125 };
const edoc = { book: 'ennemi-dans-l-ombre-compagnon', page: 33 };
const zeroHeure = { dice: { n: 0, sides: 0 }, unit: 'hours' } as const;
const unDixJours = { dice: { n: 1, sides: 10 }, unit: 'days' } as const;
const navigation = catalogueDu({})['sea-navigation.json']!;

const catalogue = catalogueDeTest({
  'maladies.json': [
    {
      id: 'mal-de-mer', type: 'maladies', label: 'Mal de mer', source: mdg,
      contractDifficulty: 'complexe', incubation: zeroHeure, duration: { dice: { n: 0, sides: 0, plus: 1 }, unit: 'days' },
      symptoms: symptomes('malaise', 'nausee'), endTestDifficulty: 'intermediaire', immuneAfterCure: true,
    },
    {
      id: 'scorbut', type: 'maladies', label: 'Scorbut', source: mdg,
      contractDifficulty: 'intermediaire', incubation: zeroHeure, duration: unDixJours,
      symptoms: symptomes('blesse', 'intoxication', 'malaise', 'nausee'), dureeAuFrais: true,
    },
    {
      id: 'verole-urticante', type: 'maladies', label: 'Vérole Urticante', source: ldb,
      contractDifficulty: 'accessible', incubation: unDixJours, duration: { dice: { n: 1, sides: 10, plus: 7 }, unit: 'days' },
      symptoms: symptomes('demangeaisons', 'touxEternuements'), immuneAfterCure: true,
    },
    {
      id: 'rhume-commun', type: 'maladies', label: 'Rhume commun', source: edoc,
      contractDifficulty: 'intermediaire', incubation: { dice: { n: 4, sides: 10, plus: 20 }, unit: 'hours' }, duration: unDixJours,
      symptoms: symptomes('touxEternuements', 'malaise'), mutation: { afterDays: 14, into: pneumonie },
    },
    {
      id: pneumonie, type: 'maladies', label: 'Pneumonie', source: edoc,
      contractDifficulty: 'intermediaire', incubation: zeroHeure, duration: { dice: { n: 3, sides: 10 }, unit: 'days' },
      symptoms: symptomes('touxEternuements', 'fievre', 'malaise'),
    },
  ],
  'symptoms.json': [
    { type: 'symptoms', id: symptome('persistant'), label: 'Persistant', source: ldb, capabilities: { endTest: true } },
    { type: 'symptoms', id: symptome('touxEternuements'), label: 'Toux et éternuements', source: ldb, capabilities: { contagious: true } },
  ],
  'trappings.json': [
    { id: FRAIS, type: 'trappings', label: 'Vivres frais', accord: 'masculinPluriel', categorie: 'trapping', subType: null, availability: null, price: null, qualities: [], source: mdg },
    { id: BISCUITS, type: 'trappings', label: 'Biscuits de mer', accord: 'masculinPluriel', categorie: 'trapping', subType: null, availability: null, price: null, qualities: [], source: mdg, capabilities: { isRations: true } },
  ],
  'sea-navigation.json': {
    ...navigation,
    longsVoyages: { ...navigation.longsVoyages, vivresDeCale: [{ id: FRAIS }, { id: BISCUITS }] },
  },
  'reglesOptionnelles.json': [...REGLES_DES_FLUX, {
    id: 'mer-vivres-frais-peremption-jours', type: 'reglesOptionnelles', label: 'Péremption des vivres',
    group: 'Voyage', kind: 'param', default: 7, min: 1, max: 30, ref: 'MDG 14 l.238',
  }],
});

/**
 * Maladies marines (MDG 14) — réutilisent le CYCLE de maladie EXISTANT (`disease.ts` + `maladies.json`),
 * pas de mécanique parallèle : mêmes incubation/durée/symptômes/Test de fin que les maladies du LDB 20.
 */
describe('Maladies marines — corpus livré (MDG 14)', () => {
  const corpusLivre = catalogueDu({});

  it.each([
    ['mal-de-mer', MINUTES_PER_DAY, true],
    ['mal-de-mer-temporaire', 60, false],
  ] as const)('%s : incubation 0, malaise et nausée, Test de fin Intermédiaire après %i minutes, immunité %s (MDG 14 l.220-222)', (id, duree, immunise) => {
    const dz = contractDisease(id, seq([]), undefined, corpusLivre)!;
    expect(dz.phase).toBe('active');
    expect(dz.symptoms.map((s) => s.symptomId).sort()).toEqual(['malaise', 'nausee']);
    expect([dz.minutesLeft, dz.persistDifficulty]).toEqual([duree, 'intermediaire']);
    expect(corpusLivre['maladies.json']!.find((m) => m.id === id)!.immuneAfterCure === true).toBe(immunise);
  });

  it('scorbut : symptômes blessé/intoxication/malaise/nausée ; durée 1d10 (après reprise de nourriture fraîche)', () => {
    const dz = contractDisease('scorbut', makeRNG(1), { incubation: 0 }, corpusLivre)!;
    expect(dz.phase).toBe('active');
    expect(dz.symptoms.map((s) => s.symptomId).sort()).toEqual(['blesse', 'intoxication', 'malaise', 'nausee']);
    expect(dz.durationMinutes).toBeGreaterThanOrEqual(1 * MINUTES_PER_DAY);
    expect(dz.durationMinutes).toBeLessThanOrEqual(10 * MINUTES_PER_DAY);
  });
});

describe('Mal de mer (MDG 14) — cycle de maladie réutilisé', () => {
  it('guérison (Test de fin réussi) → immunité « ne souffrira plus jamais de cette forme » (immuneAfterCure)', () => {
    const c = sick({ diseases: [contractDisease('mal-de-mer', seq([]), undefined, catalogue)!] });
    // Fin de durée → le Test de fin part à la porte ; issue INJECTÉE : réussite → guérison.
    const { specs, defer } = porteEntretien();
    tickDisease(c, MINUTES_PER_DAY, seq([]), defer, undefined, undefined, catalogue);
    for (const s of specs) applique(c, s, { success: true }, desDuTest, catalogue);
    expect(c.diseases).toHaveLength(0);
    expect(c.diseaseImmunities).toContain('mal-de-mer');
  });
});

describe('Scorbut (MDG 14 l.232) — la Durée ne décroît qu’aux jours de vivres frais', () => {
  const scorbutDe = (jours: number) => contractDisease('scorbut', seq([]), { incubation: 0, duration: jours }, catalogue)!;

  it('sans vivre frais : la Durée reste entière, la maladie persiste', () => {
    const c = sick({ diseases: [scorbutDe(2)], regimeDeBord: { joursSansVivreFrais: 12, joursDeSoupe: 0 } });
    tickDisease(c, 5 * MINUTES_PER_DAY, seq([]), () => {}, undefined, undefined, catalogue);
    expect(c.diseases!.map((d) => [d.id, d.minutesLeft])).toEqual([['scorbut', 2 * MINUTES_PER_DAY]]);
  });

  it('aux jours de vivres frais : −1 jour par jour, puis guérison', () => {
    const c = sick({ diseases: [scorbutDe(2)] });
    noterLeRepas(c, FRAIS, catalogue);
    tickDisease(c, MINUTES_PER_DAY, seq([]), () => {}, undefined, undefined, catalogue);
    expect(c.diseases![0].minutesLeft).toBe(MINUTES_PER_DAY);
    noterLeRepas(c, FRAIS, catalogue);
    const log = tickDisease(c, MINUTES_PER_DAY, seq([]), () => {}, undefined, undefined, catalogue);
    expect(c.diseases).toEqual([]);
    expect(faitsDe(log).filter((f) => f.genre === 'maladie')).toEqual([
      { genre: 'maladie', cible: c.id, camp: campOf(c), id: 'scorbut', issue: 'guerie', valeur: -1 },
    ]);
  });

  it('une maladie sans `dureeAuFrais` décroît sans vivre frais', () => {
    const c = sick({ diseases: [contractDisease('mal-de-mer', seq([]), { incubation: 0, duration: 3 }, catalogue)!], regimeDeBord: { joursSansVivreFrais: 12, joursDeSoupe: 0 } });
    tickDisease(c, MINUTES_PER_DAY, seq([]), () => {}, undefined, undefined, catalogue);
    expect(c.diseases![0].minutesLeft).toBe(2 * MINUTES_PER_DAY);
  });
});

describe('Porteur sans fiche (`PorteurDeMaladies`) — même cycle qu’un PJ', () => {
  it('un porteur se nomme et se range par son id et son camp, l’équipage collectif compris', () => {
    // @ts-expect-error un porteur sans `id` ni `kind` ne se nomme pas (`nomDe`) et n'a pas de camp (`campOf`)
    const sansIdentite: PorteurDeMaladies = { label: fixtureText('L’équipage'), diseases: [] };
    expect(sansIdentite.diseases).toEqual([]);
  });

  it('contraction, contagion, déclaration et guérison sur un équipage sans fiche', () => {
    const equipage: PorteurDeMaladies = { id: 'equipage', label: fixtureText('L’équipage'), kind: 'heros', diseases: [] };
    expect(contractionDue(equipage, 'verole-urticante', catalogue)).toBe(true);
    applyContraction(equipage, 'verole-urticante', false, makeRNG(1), undefined, catalogue);
    expect(equipage.diseases!.map((d) => d.phase)).toEqual(['incubation']);
    const dz = equipage.diseases![0];
    const log = avancerLesMaladies(equipage, dz.minutesLeft, makeRNG(1), undefined, catalogue);
    expect(dz.phase).toBe('active');
    expect(log).toHaveLength(1);
    expect(contagiousDiseases(equipage, catalogue).map((d) => d.id)).toEqual(['verole-urticante']);
    const cure = avancerLesMaladies(equipage, dz.minutesLeft, makeRNG(1), undefined, catalogue);
    expect(equipage.diseases).toEqual([]);
    expect(cure).toHaveLength(1);
    expect(equipage.diseaseImmunities).toEqual(['verole-urticante']);
    expect(contractionDue(equipage, 'verole-urticante', catalogue)).toBe(false);
  });

  it('le Rhume commun mue en Pneumonie au même jour en pas d’une journée ou d’une heure (EDOC 08 l.122)', () => {
    const apres = (pas: number) => {
      const equipage: PorteurDeMaladies = {
        id: 'equipage', label: fixtureText('L’équipage'), kind: 'heros',
        diseases: [contractDisease('rhume-commun', seq([]), { incubation: 0, duration: 10 }, catalogue)!],
      };
      prolongDisease(equipage, 'rhume-commun', 10);
      for (let minute = 0; minute < 14 * MINUTES_PER_DAY; minute += pas) {
        avancerLesMaladies(equipage, pas, seq([]), undefined, catalogue);
      }
      expect(equipage.diseases).toMatchObject([{ id: 'rhume-commun', activeDaysElapsed: 14 }]);
      const rng = seq([1, 1, 1]);
      for (let minute = 0; minute < MINUTES_PER_DAY; minute += pas) {
        avancerLesMaladies(equipage, pas, rng, undefined, catalogue);
      }
      return equipage.diseases;
    };

    const enJours = apres(MINUTES_PER_DAY);
    expect(enJours).toMatchObject([{ id: 'pneumonie', phase: 'active' }]);
    expect(apres(60)).toEqual(enJours);
  });

  it('scorbut du porteur sans fiche : ne décroît qu’aux jours de vivres frais', () => {
    const equipage: PorteurDeMaladies = { id: 'equipage', label: fixtureText('L’équipage'), kind: 'heros', diseases: [contractDisease('scorbut', seq([]), { incubation: 0, duration: 1 }, catalogue)!], regimeDeBord: { joursSansVivreFrais: 3, joursDeSoupe: 0 } };
    avancerLesMaladies(equipage, 4 * MINUTES_PER_DAY, makeRNG(1), undefined, catalogue);
    expect(equipage.diseases!.map((d) => d.id)).toEqual(['scorbut']);
    noterLeRepas(equipage, FRAIS, catalogue);
    avancerLesMaladies(equipage, MINUTES_PER_DAY, makeRNG(1), undefined, catalogue);
    expect(equipage.diseases).toEqual([]);
  });

  /** Jours de Durée que décompte l'horloge après `jours` repas de la cale `lots`, en pas de `pas` jours. */
  const decompte = (lots: LotDeVivres[], jours: number, pas: number): number => {
    const equipage: PorteurDeMaladies = { id: 'equipage', label: fixtureText('L’équipage'), kind: 'heros', diseases: [contractDisease('scorbut', seq([]), { incubation: 0, duration: 10 }, catalogue)!] };
    for (const repas of mangerLaCale(lots, 1, jours, 0, catalogue).repas) noterLeRepas(equipage, repas, catalogue);
    for (let k = 0; k < jours / pas; k++) avancerLesMaladies(equipage, pas * MINUTES_PER_DAY, makeRNG(1), undefined, catalogue);
    return 10 - equipage.diseases![0].minutesLeft / MINUTES_PER_DAY;
  };

  it('la Durée décompte un jour par jour de vivre frais mangé, quel que soit le découpage de l’horloge (MDG 14 l.232)', () => {
    const fraisPuisBiscuits = [{ vivre: FRAIS, entre: 0, rations: 3 }, { vivre: BISCUITS, entre: 0, rations: 10 }];
    expect(decompte(fraisPuisBiscuits, 4, 4)).toBe(3);
    expect(decompte(fraisPuisBiscuits, 4, 1)).toBe(3);
    expect(decompte([{ vivre: FRAIS, entre: 0, rations: 10 }], 4, 4)).toBe(4);
  });
});
