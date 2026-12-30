import { describe, it, expect } from 'vitest';
import { findTableEntry } from './tables';
import { palierDeLaJauge } from './jauges';
import { jaugeDuMoral } from './crewMorale';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { progressionMovement } from './shipNavigation';
import { orientationOutcome, overspeedRow, pursuitDistanceGain } from './seaNavigation';
import { evenementsDeBord, paliersDeVoyageRapide } from './seaVoyage';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { effectTableDie, findEffectTableById } from '../data/schemas/catalogue/effectTables';

/**
 * Bandes OUVERTES de la donnée (`null`, `tableOuverte`, `src/engine/tables.ts`) : les bornes infinies
 * couvrent les valeurs extrêmes dans les appels du jeu.
 */
describe('bandes ouvertes — la valeur extrême tombe dans la bande extrême', () => {
  it('Moral d’équipage (MDG 74 l.57, l.68) : 150 → « Mené de main de maître ! », −1000 → « Des canailles… »', () => {
    const moral = jaugeDuMoral(catalogueDuProcessus());
    expect(palierDeLaJauge(moral, 150)!.label).toBe('Mené de main de maître !');
    expect(palierDeLaJauge(moral, -1000)!.id).toBe('canailles');
  });

  it('Progression de navire (MDG 61 l.35, l.39) : DR −12 → moitié de M, DR 10 → M+2', () => {
    expect(progressionMovement(9, -12)).toBe(4);
    expect(progressionMovement(9, 10)).toBe(11);
  });

  it('Navigation (MDG 59-70) : Repères, Poursuite et Vitesse maximum ouvertes aux deux bouts écrits', () => {
    expect(orientationOutcome(-1000, false).outcome).toBe('derive-majeure');
    expect(orientationOutcome(1000, false).outcome).toBe('exact');
    expect(pursuitDistanceGain(0, -1000, 2)).toBe(pursuitDistanceGain(0, -4, 2));
    expect(pursuitDistanceGain(0, 1000, 2)).toBe(pursuitDistanceGain(0, 4, 2));
    expect(overspeedRow(0, 1000)?.difficulty).toBe(overspeedRow(0, 9)?.difficulty);
  });

  it('Événements de bord et Voyage rapide (MDG 78-81) : « –65 ou moins », « 150 ou plus », « 0 ou moins », « 10 ou plus »', () => {
    expect(findTableEntry(evenementsDeBord(), -1000).id).toBe('triton');
    expect(findTableEntry(evenementsDeBord(), 1000).id).toBe('manne-de-manann');
    expect(findTableEntry(paliersDeVoyageRapide(catalogueDuProcessus()), -1000).id).toBe('desastreux');
    expect(findTableEntry(paliersDeVoyageRapide(catalogueDuProcessus()), 1000).id).toBe('parfait');
  });

  it('Table d’effets (VDM 75 l.326) : dé déclaré et borne haute ouverte', () => {
    const id = 'catastrophes-de-test';
    const cat = catalogueDeTest({ 'tables.json': [{
      id, type: 'tables', kind: 'tiree', label: 'Catastrophes de test', die: { n: 2, sides: 10 }, borneHauteOuverte: true,
      entries: [{ min: 2, max: 10, ops: [] }, { min: 11, max: null, label: 'Explosion de test', ops: [] }],
    }] });
    expect(effectTableDie(id, cat)).toEqual({ n: 2, sides: 10 });
    expect(findTableEntry(findEffectTableById(id, cat).entries, 50).label).toBe('Explosion de test');
  });

  it('Table d’effets (RM 48 l.439) : borne basse ouverte, « –5 or worse »', () => {
    const id = 'invocations-de-test';
    const cat = catalogueDeTest({ 'tables.json': [{
      id, type: 'tables', kind: 'tiree', label: 'Invocations de test', die: { n: 1, sides: 10 }, borneHauteOuverte: true, borneBasseOuverte: true,
      entries: [{ min: null, max: -5, label: 'Prise', ops: [] }, { min: -4, max: 9, ops: [] }, { min: 10, max: null, label: 'Venue', ops: [] }],
    }] });
    expect(findTableEntry(findEffectTableById(id, cat).entries, -50).label).toBe('Prise');
    expect(findTableEntry(findEffectTableById(id, cat).entries, 50).label).toBe('Venue');
  });
});
