import { enJours, auxDes, maladieAuxDes, ecouler, tickDisease } from './maladie.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDu } from './catalogueDu';
import { catalogueDeTest, idDeFixtureSousCatalogue, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { Combatant } from './types';
import { RNG, makeRNG } from './dice';
import { MINUTES_PER_DAY } from './clock';
import {
  applyContraction,
  contagiousDiseases,
  contractDisease,
  contractionDue,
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
const pneumonie = idDeFixtureSousCatalogue('maladie', 'pneumonie-de-test', undefined, vide);
const symptome = (id: string) => idDeFixtureSousCatalogue('symptome', id, undefined, vide);
const symptomes = (...ids: string[]) => ids.map((id) => ({ symptom: symptome(id) }));
const ldb = { book: 'livre-de-base', page: 188 };
const mdg = { book: 'mer-des-griffes', page: 125 };
const edoc = { book: 'ennemi-dans-l-ombre-compagnon', page: 33 };
const zeroHeure = { dice: { n: 0, sides: 0 }, unite: 'hours' } as const;
const unDixJours = { dice: { n: 1, sides: 10 }, unite: 'days' } as const;
const navigation = catalogueDu({})['sea-navigation.json']!;

const catalogue = catalogueDeTest({
  'maladies.json': [
    {
      id: 'mal-du-bord-de-test', type: 'maladies', label: 'Mal de mer', source: mdg,
      contractDifficulty: 'complexe', incubation: zeroHeure, duration: { dice: { n: 0, sides: 0, plus: 1 }, unite: 'days' },
      symptoms: symptomes('malaise', 'nausee'), endTestDifficulty: 'intermediaire', apresGuerison: 'accoutumance',
    },
    {
      id: 'carence-de-test', type: 'maladies', label: 'Scorbut', source: mdg,
      contractDifficulty: 'intermediaire', incubation: zeroHeure, duration: unDixJours,
      symptoms: symptomes('blesse', 'intoxication', 'malaise', 'nausee'), dureeAuFrais: true,
    },
    {
      id: 'verole-de-test', type: 'maladies', label: 'Vérole Urticante', source: ldb,
      contractDifficulty: 'accessible', incubation: unDixJours, duration: { dice: { n: 1, sides: 10, plus: 7 }, unite: 'days' },
      symptoms: symptomes('demangeaisons', 'touxEternuements'), apresGuerison: 'immunite',
    },
    {
      id: 'rhume-de-test', type: 'maladies', label: 'Rhume commun', source: edoc,
      contractDifficulty: 'intermediaire', incubation: { dice: { n: 4, sides: 10, plus: 20 }, unite: 'hours' }, duration: unDixJours,
      symptoms: symptomes('touxEternuements', 'malaise'), mutation: { afterDays: 14, into: pneumonie },
    },
    {
      id: pneumonie, type: 'maladies', label: 'Pneumonie', source: edoc,
      contractDifficulty: 'intermediaire', incubation: zeroHeure, duration: { dice: { n: 3, sides: 10 }, unite: 'days' },
      symptoms: symptomes('touxEternuements', 'fievre', 'malaise'),
    },
  ],
  'symptoms.json': [
    { type: 'symptoms', id: symptome('persistant'), label: 'Persistant', source: ldb, persistance: { kind: 'sequence', etapes: [] } },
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
    group: 'Voyage', kind: 'param', default: 7, min: 1, max: 30, citation: 'MDG 76 l.5',
  }],
});

describe('Mal de mer (MDG 75) — cycle de maladie réutilisé', () => {
  it('guérison (Test de fin réussi) → immunité « ne souffrira plus jamais de cette forme » (apresGuerison)', () => {
    const c = sick({ diseases: [maladieAuxDes('mal-du-bord-de-test', seq([]), undefined, catalogue)!] });
    // Fin de durée → le Test de fin part à la porte ; issue INJECTÉE : réussite → guérison.
    const { specs, defer } = porteEntretien();
    tickDisease(c, MINUTES_PER_DAY, auxDes(seq([]), catalogue), defer, undefined, catalogue);
    for (const s of specs) applique(c, s, { success: true }, desDuTest, catalogue);
    expect(c.diseases).toHaveLength(0);
    expect(c.maladiesSurvecues).toContain('mal-du-bord-de-test');
  });
});

describe('Scorbut (MDG 75 l.31) — la Durée ne décroît qu’aux jours de vivres frais', () => {
  const scorbutDe = (jours: number) => contractDisease('carence-de-test', { incubation: 'instant', duration: enJours(jours) }, catalogue)!;

  it('sans vivre frais : la Durée reste entière, la maladie persiste', () => {
    const c = sick({ diseases: [scorbutDe(2)], regimeDeBord: { joursSansVivreFrais: 12, joursDeSoupe: 0 } });
    tickDisease(c, 5 * MINUTES_PER_DAY, auxDes(seq([]), catalogue), () => {}, undefined, catalogue);
    expect(c.diseases!.map((d) => [d.id, d.minutesLeft])).toEqual([['carence-de-test', 2 * MINUTES_PER_DAY]]);
  });

  it('aux jours de vivres frais : −1 jour par jour, puis guérison', () => {
    const c = sick({ diseases: [scorbutDe(2)] });
    noterLeRepas(c, FRAIS, catalogue);
    tickDisease(c, MINUTES_PER_DAY, auxDes(seq([]), catalogue), () => {}, undefined, catalogue);
    expect(c.diseases![0].minutesLeft).toBe(MINUTES_PER_DAY);
    noterLeRepas(c, FRAIS, catalogue);
    const log = tickDisease(c, MINUTES_PER_DAY, auxDes(seq([]), catalogue), () => {}, undefined, catalogue);
    expect(c.diseases).toEqual([]);
    expect(faitsDe(log).filter((f) => f.genre === 'maladie')).toEqual([
      { genre: 'maladie', cible: c.id, camp: campOf(c), id: 'carence-de-test', issue: 'guerie', valeur: -1 },
    ]);
  });

  it('une maladie sans `dureeAuFrais` décroît sans vivre frais', () => {
    const c = sick({ diseases: [contractDisease('mal-du-bord-de-test', { incubation: 'instant', duration: enJours(3) }, catalogue)!], regimeDeBord: { joursSansVivreFrais: 12, joursDeSoupe: 0 } });
    tickDisease(c, MINUTES_PER_DAY, auxDes(seq([]), catalogue), () => {}, undefined, catalogue);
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
    const equipage: PorteurDeMaladies = { id: 'equipage', label: fixtureText('L’équipage'), camp: 'groupe', diseases: [] };
    expect(contractionDue(equipage, 'verole-de-test', catalogue)).toBe(true);
    applyContraction(equipage, 'verole-de-test', false, auxDes(makeRNG(1), catalogue), 0, undefined, catalogue);
    expect(equipage.diseases!.map((d) => d.phase)).toEqual(['incubation']);
    const dz = equipage.diseases![0];
    const log = ecouler(equipage, dz.minutesLeft, auxDes(makeRNG(1), catalogue), catalogue);
    expect(dz.phase).toBe('active');
    expect(log).toHaveLength(1);
    expect(contagiousDiseases(equipage, catalogue).map((d) => d.id)).toEqual(['verole-de-test']);
    const cure = ecouler(equipage, dz.minutesLeft, auxDes(makeRNG(1), catalogue), catalogue);
    expect(equipage.diseases).toEqual([]);
    expect(cure).toHaveLength(1);
    expect(equipage.maladiesSurvecues).toEqual(['verole-de-test']);
    expect(contractionDue(equipage, 'verole-de-test', catalogue)).toBe(false);
  });

  it('le Rhume commun mue en Pneumonie au même jour en pas d’une journée ou d’une heure (EDOC 052 l.73)', () => {
    const apres = (pas: number) => {
      const equipage: PorteurDeMaladies = {
        id: 'equipage', label: fixtureText('L’équipage'), camp: 'groupe',
        diseases: [contractDisease('rhume-de-test', { incubation: 'instant', duration: enJours(20) }, catalogue)!],
      };
      for (let minute = 0; minute < 14 * MINUTES_PER_DAY; minute += pas) {
        ecouler(equipage, pas, auxDes(seq([]), catalogue), catalogue);
      }
      expect(equipage.diseases).toMatchObject([{ id: 'rhume-de-test', activeDaysElapsed: 14 }]);
      const rng = seq([1, 1, 1]);
      for (let minute = 0; minute < MINUTES_PER_DAY; minute += pas) {
        ecouler(equipage, pas, auxDes(rng, catalogue), catalogue);
      }
      return equipage.diseases;
    };

    const aLaJournee = apres(MINUTES_PER_DAY);
    expect(aLaJournee).toMatchObject([{ id: 'pneumonie-de-test', phase: 'active' }]);
    expect(apres(60)).toEqual(aLaJournee);
  });

  it('scorbut du porteur sans fiche : ne décroît qu’aux jours de vivres frais', () => {
    const equipage: PorteurDeMaladies = { id: 'equipage', label: fixtureText('L’équipage'), camp: 'groupe', diseases: [contractDisease('carence-de-test', { incubation: 'instant', duration: enJours(1) }, catalogue)!], regimeDeBord: { joursSansVivreFrais: 3, joursDeSoupe: 0 } };
    ecouler(equipage, 4 * MINUTES_PER_DAY, auxDes(makeRNG(1), catalogue), catalogue);
    expect(equipage.diseases!.map((d) => d.id)).toEqual(['carence-de-test']);
    noterLeRepas(equipage, FRAIS, catalogue);
    ecouler(equipage, MINUTES_PER_DAY, auxDes(makeRNG(1), catalogue), catalogue);
    expect(equipage.diseases).toEqual([]);
  });

  /** Jours de Durée que décompte l'horloge après `jours` repas de la cale `lots`, en pas de `pas` jours. */
  const decompte = (lots: LotDeVivres[], jours: number, pas: number): number => {
    const equipage: PorteurDeMaladies = { id: 'equipage', label: fixtureText('L’équipage'), camp: 'groupe', diseases: [contractDisease('carence-de-test', { incubation: 'instant', duration: enJours(10) }, catalogue)!] };
    for (const repas of mangerLaCale(lots, 1, jours, 0, catalogue).repas) noterLeRepas(equipage, repas, catalogue);
    for (let k = 0; k < jours / pas; k++) ecouler(equipage, pas * MINUTES_PER_DAY, auxDes(makeRNG(1), catalogue), catalogue);
    return 10 - equipage.diseases![0].minutesLeft / MINUTES_PER_DAY;
  };

  it('la Durée décompte un jour par jour de vivre frais mangé, quel que soit le découpage de l’horloge (MDG 75 l.31)', () => {
    const fraisPuisBiscuits = [{ vivre: FRAIS, entre: 0, rations: 3 }, { vivre: BISCUITS, entre: 0, rations: 10 }];
    expect(decompte(fraisPuisBiscuits, 4, 4)).toBe(3);
    expect(decompte(fraisPuisBiscuits, 4, 1)).toBe(3);
    expect(decompte([{ vivre: FRAIS, entre: 0, rations: 10 }], 4, 4)).toBe(4);
  });
});
