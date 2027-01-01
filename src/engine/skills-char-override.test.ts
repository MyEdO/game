import { tableTotale } from '../lib/tableTotale';
import { describe, it, expect } from 'vitest';
import { testValue } from './skills';
import { entreeDe, type Composition } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DES_COMPETENCES } from './competencesDeTest.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';

const sous = (regles: Composition['regles'] = {}) => catalogueDeTest({ ...LIVRE_DES_COMPETENCES, regles });
const parDefaut = sous();

/** Combattant nu : seules les caractéristiques comptent (pas d'avances, états, passifs). */
const c = () =>
  combattantDeTest({
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 35, intelligence: 50, 'force-mentale': 60, sociabilite: 30 },
    skills: [], conditions: [], items: [], activeEffects: [], liveTraits: [],
  });

describe('testValue — Métier (Savoir) à l’Intelligence (LDB 09 l.356, règle optionnelle)', () => {
  it('défaut : Métier utilise la Dextérité', () => {
    expect(testValue(c(), { skill: { id: 'metier' } }, undefined, parDefaut)).toBe(35);
  });
  it('règle ON : Métier utilise l’Intelligence', () => {
    expect(testValue(c(), { skill: { id: 'metier' } }, undefined, sous({ 'test-metier-int': true }))).toBe(50);
  });
  it('règle ON : n’affecte PAS les autres compétences (Intimidation reste Force)', () => {
    expect(testValue(c(), { skill: { id: 'intimidation' } }, undefined, sous({ 'test-metier-int': true }))).toBe(30);
  });
});

describe('testValue — Intimidation : caractéristique alternative (LDB 09 l.294, règle optionnelle)', () => {
  // Les valeurs jouées ici sont les `options` de la règle déclarée `test-intimidation-carac`.
  it('défaut F : Intimidation utilise la Force', () => {
    expect(testValue(c(), { skill: { id: 'intimidation' } }, undefined, parDefaut)).toBe(30);
  });
  it('FM : Force Mentale', () => {
    expect(testValue(c(), { skill: { id: 'intimidation' } }, undefined, sous({ 'test-intimidation-carac': 'FM' }))).toBe(60);
  });
  it('Int : Intelligence', () => {
    expect(testValue(c(), { skill: { id: 'intimidation' } }, undefined, sous({ 'test-intimidation-carac': 'Int' }))).toBe(50);
  });
  it('max : la meilleure des trois (F/FM/Int) → FM ici', () => {
    expect(testValue(c(), { skill: { id: 'intimidation' } }, undefined, sous({ 'test-intimidation-carac': 'max' }))).toBe(60);
  });
  it('AUCUNE option du panneau n’est MORTE : chaque option réglée change réellement le Test', () => {
    // Le stock d'options vient de la règle déclarée, jamais d'une liste recopiée : une option sans
    // Caractéristique sur la Compétence déclarée rougit ICI.
    const regle = entreeDe('reglesOptionnelles', 'test-intimidation-carac', parDefaut)!;
    if (regle.kind !== 'mode') throw new Error('test-intimidation-carac : une règle `mode`');
    const rendu = tableTotale(regle.options, (o) => {
      return testValue(c(), { skill: { id: 'intimidation' } }, undefined, sous({ 'test-intimidation-carac': o }));
    });
    expect(rendu).toEqual({ F: 30, max: 60, FM: 60, Int: 50 });
  });
});
