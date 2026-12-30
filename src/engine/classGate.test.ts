/**
 * Gate de Classe GÉNÉRIQUE des Activités — deux SOURCES distinctes (juge 2026-07-17, écart réel) :
 * LDB 23 l.195 « Activités de Classe » gate sur la Classe COURANTE (« si vous n'appartenez pas à la
 * Classe spécifiée ») ; AA 85 l.5 « Activités de Guerrier » gate sur l'HISTORIQUE (« s'il n'a jamais
 * appartenu à la Classe des Guerriers »). `classGate.scope` distingue les deux (défaut `'current'`).
 */
import { describe, it, expect } from 'vitest';
import { classGatedDifficulty } from './equipageDEtape';
import { statusIncomeMax } from './activities';
import { classesDeCarriere } from './groups';
import { toBrass } from './money';
import type { Combatant } from './types';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../data/schemas/catalogue/catalogueDeTest.testkit';

const source = { book: 'livre-de-base', page: 1 } as const;
const VIDE = catalogueDeTest({});
const classe = (id: string) => ({ id, type: 'classes' as const, label: id, desc: 'Classe de test.', source, trappings: [] });
const carriere = (id: string, classeId: string) => ({
  id, type: 'careers' as const, label: id, desc: 'Carrière de test.', source, class: { id: idDeFixtureSousCatalogue('classe', classeId, undefined, VIDE) },
});
const cat = catalogueDeTest({
  'classes.json': ['guerriers', 'lettres', 'itinerants', 'roublards'].map(classe),
  'careers.json': [carriere('soldat', 'guerriers'), carriere('erudit', 'lettres'), carriere('colporteur', 'itinerants'), carriere('charlatan', 'roublards')],
});

const hero = (career: string, careerHistory?: Record<string, number>): Pick<Combatant, 'career' | 'careerLevel' | 'careerHistory'> =>
  ({ career, careerLevel: 1, ...(careerHistory ? { careerHistory } : {}) });

describe('classGatedDifficulty — scope « current » (LDB 23 l.195, défaut)', () => {
  it('sans classGate : la Difficulté déclarée est inchangée', () => {
    expect(classGatedDifficulty({ difficulty: 'intermediaire' }, hero('soldat'), cat)).toBe('intermediaire');
  });

  it('Classe COUVERTE (Carrière COURANTE) : la Difficulté déclarée est inchangée', () => {
    const def = { difficulty: 'complexe' as const, classGate: { classes: ['guerriers'], outsidePenalty: 1 } };
    expect(classGatedDifficulty(def, hero('soldat'), cat)).toBe('complexe');
  });

  it("hors Classe COURANTE : « plus dur d'un Niveau » (Complexe → Difficile, exemple LDB 23 l.195)", () => {
    const def = { difficulty: 'complexe' as const, classGate: { classes: ['guerriers'], outsidePenalty: 1 } };
    expect(classGatedDifficulty(def, hero('erudit'), cat)).toBe('difficile');
  });

  it('hors Classe, plusieurs Classes couvertes (Entraînement au Combat : Guerriers, Itinérants)', () => {
    const def = { difficulty: 'intermediaire' as const, classGate: { classes: ['guerriers', 'itinerants'], outsidePenalty: 1 } };
    expect(classGatedDifficulty(def, hero('colporteur'), cat)).toBe('intermediaire');
    expect(classGatedDifficulty(def, hero('charlatan'), cat)).toBe('complexe');
  });

  it('difficulty absente : repli Intermédiaire, durci d’un cran hors Classe', () => {
    const def = { classGate: { classes: ['roublards'], outsidePenalty: 1 } };
    expect(classGatedDifficulty(def, hero('charlatan'), cat)).toBe('intermediaire');
    expect(classGatedDifficulty(def, hero('soldat'), cat)).toBe('complexe');
  });

  it('un ex-guerrier RECONVERTI (Classe courante ≠ Guerriers) reste hors gate `current` MÊME avec un passé de Guerrier', () => {
    const def = { difficulty: 'complexe' as const, classGate: { classes: ['guerriers'], outsidePenalty: 1 } };
    expect(classGatedDifficulty(def, hero('erudit', { soldat: 2, erudit: 1 }), cat)).toBe('difficile');
  });
});

describe('classGatedDifficulty — scope « ever » (AA 85 l.5 « n\'a jamais appartenu »)', () => {
  it('jamais-guerrier (aucune Carrière Guerriers dans l’historique) : majoré, comme `current`', () => {
    const def = { difficulty: 'complexe' as const, classGate: { classes: ['guerriers'], outsidePenalty: 1, scope: 'ever' as const } };
    expect(classGatedDifficulty(def, hero('erudit'), cat)).toBe('difficile');
  });

  it('Guerrier ACTUEL (Classe courante = Guerriers) : couvert', () => {
    const def = { difficulty: 'complexe' as const, classGate: { classes: ['guerriers'], outsidePenalty: 1, scope: 'ever' as const } };
    expect(classGatedDifficulty(def, hero('soldat'), cat)).toBe('complexe');
  });

  it("un EX-guerrier reconverti (careerHistory contient une Carrière Guerriers) : PAS de majoration `ever`, alors que `current` majore", () => {
    const gateCurrent = { difficulty: 'complexe' as const, classGate: { classes: ['guerriers'], outsidePenalty: 1 } };
    const gateEver = { difficulty: 'complexe' as const, classGate: { classes: ['guerriers'], outsidePenalty: 1, scope: 'ever' as const } };
    const exGuerrier = hero('erudit', { soldat: 2, erudit: 1 });
    expect(classGatedDifficulty(gateCurrent, exGuerrier, cat)).toBe('difficile'); // LDB 23 : Classe courante ≠ Guerriers
    expect(classGatedDifficulty(gateEver, exGuerrier, cat)).toBe('complexe'); // AA 85 : a un jour appartenu → couvert
  });

  it('careerHistory ABSENT : replie sur la carrière courante (héros jamais reclassé)', () => {
    const def = { difficulty: 'complexe' as const, classGate: { classes: ['guerriers'], outsidePenalty: 1, scope: 'ever' as const } };
    expect(classGatedDifficulty(def, hero('soldat'), cat)).toBe('complexe');
    expect(classGatedDifficulty(def, hero('erudit'), cat)).toBe('difficile');
  });
});

describe('classesDeCarriere — la Classe courante, ou toutes depuis toujours (LDB 23 l.195 ; AA 85 l.5)', () => {
  it('sans `depuis` : la seule Classe de la Carrière COURANTE, même avec un historique', () => {
    expect([...classesDeCarriere(hero('erudit', { soldat: 1, erudit: 1 }), undefined, cat)]).toEqual(['lettres']);
  });
  it('`toujours` sans careerHistory : la seule Classe COURANTE', () => {
    expect([...classesDeCarriere(hero('soldat'), 'toujours', cat)]).toEqual(['guerriers']);
  });
  it('`toujours` avec careerHistory : toutes les Classes CUMULÉES, sans doublon', () => {
    expect([...classesDeCarriere(hero('erudit', { soldat: 1, colporteur: 3, erudit: 1 }), 'toujours', cat)].sort()).toEqual(['guerriers', 'itinerants', 'lettres']);
  });
});

describe('statusIncomeMax (Réputation, LDB 23 l.226-232 — « le maximum de vos revenus standards »)', () => {
  it('Bronze : 2d10 sous de cuivre par Standing → max 20 × Standing', () => {
    expect(toBrass(statusIncomeMax('bronze', 4))).toBe(80);
  });
  it('Argent : 1d10 pistoles par Standing → max 10 pa × Standing', () => {
    expect(toBrass(statusIncomeMax('argent', 2))).toBe(20 * 12);
  });
  it('Or : 1 couronne d’or FIXE par Standing (pas de dé)', () => {
    expect(statusIncomeMax('or', 3).gold).toBe(3);
  });
});
