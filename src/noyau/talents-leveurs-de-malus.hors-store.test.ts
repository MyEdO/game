/**
 * Ce qu'une ligne « Tests » de Talent lève au Test : les malus de sa situation, ceux du temps qu'il fait, ou qui s'y oppose.
 * LDB 10 l.526, l.663, l.777, l.792 ; #1012
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { ModLine } from '../engine/types';
import { EMPTY_FLOW } from '../engine/flowCore';
import { ouvrirLeBanc } from './banc.testkit';
import { runFlow } from './effets/effets';
import { rollLine, type RollLineSpec } from './ligneDeJet';
import { testFlow } from './monde/flow';

const source = { book: 'livre-de-base', page: 1 };
const LEVEUR = 'leveur-de-fixture';
type Leve = 'sansMalus' | 'sansMalusDuTemps' | 'sansOpposition';
const avec = (donne: Leve) => catalogueAvec({
  'talents.json': [{ id: LEVEUR, type: 'talents', label: 'Leveur', source, max: 1, test: { raw: 'X', matches: [{ skill: { id: 'escalade' }, donne }] } }],
} as never, { regles: {} });
const heros = (talents: { talentId: string; times: number }[] = [{ talentId: LEVEUR, times: 1 }]) => combattantDeTest({ id: 'h', camp: 'groupe', characteristics: { force: 40, agilite: 40 }, talents });
const PENTE: ModLine = { label: 'Pente', value: -20, famille: 'circonstance' };
const CORDE: ModLine = { label: 'Corde', value: 10, famille: 'circonstance' };
const MAUVAIS = avec('sansMalusDuTemps')['weather.json']!.conditions.find((d) => d.mods?.some((m) => m.physiques && m.mod < 0))!;
const cible = (donne: Leve, spec: Partial<RollLineSpec>) => {
  const l = rollLine({ actor: heros(), test: { skill: { id: 'escalade' } }, difficulty: 'intermediaire', ...spec } as RollLineSpec, avec(donne));
  return { target: l.target, leve: (l.sources ?? []).filter((s) => s.sens === 'sansMalus').map((s) => s.label) };
};

describe('sansMalus', () => {
  it('lève la Difficulté et les circonstances défavorables, garde les favorables', () => {
    expect(cible('sansMalus', { surLaCible: [PENTE, CORDE] })).toEqual({ target: 50, leve: ['Leveur'] });
    expect(cible('sansMalus', { difficulty: 'difficile' })).toEqual({ target: 40, leve: ['Leveur'] });
  });
  it('rien à lever : la ligne ne le dit pas ; une autre Compétence garde ses malus', () => {
    expect(cible('sansMalus', { surLaCible: [CORDE] })).toEqual({ target: 50, leve: [] });
    expect(cible('sansMalus', { test: { skill: { id: 'athletisme' } }, surLaCible: [PENTE] })).toEqual({ target: 20, leve: [] });
  });
  it('les États du porteur lui restent', () => {
    const fatigue = { ...heros(), conditions: [{ id: 'extenue', value: 1 }] };
    expect(cible('sansMalus', { actor: fatigue as never, surLaCible: [PENTE] }).target).toBe(30);
  });
  it('le cran de Difficulté que lui vaut son propre effet lui reste', () => {
    const gene = { ...heros(), activeEffects: [{ label: 'Gêne', bonus: 0, duration: { scale: 'rounds', left: 2 }, passive: [{ op: 'testMod', unite: 'cran', amount: -1, skills: [{ id: 'escalade' }] }] }] };
    expect(cible('sansMalus', { actor: gene as never, surLaCible: [PENTE] })).toEqual({ target: 30, leve: ['Leveur'] });
  });
});

describe('sansMalusDuTemps', () => {
  it('ôte les malus du ciel, et rien d’autre', () => {
    const ciel = { temps: MAUVAIS.id };
    expect([cible('sansOpposition', { ciel }).target, cible('sansMalusDuTemps', { ciel }).target]).toEqual([40 + MAUVAIS.mods!.find((m) => m.physiques)!.mod, 40]);
    expect(cible('sansMalusDuTemps', { ciel, surLaCible: [PENTE] }).target).toBe(20);
  });
  it('garde les malus qui ne viennent pas du ciel', () => {
    expect(cible('sansMalusDuTemps', { surLaCible: [PENTE] })).toEqual({ target: 20, leve: [] });
  });
});

describe('sansOpposition', () => {
  const ouvrir = (talents?: Parameters<typeof heros>[0]) => {
    const banc = ouvrirLeBanc({ catalogue: avec('sansOpposition') });
    banc.setState({ battle: null, party: [heros(talents)] });
    runFlow(banc.getState, banc.setState, testFlow({ skill: { id: 'escalade' }, difficulty: 'intermediaire', opposed: { attacker: 'force', value: 40, adversaire: { id: 'humain' } } } as never, EMPTY_FLOW, EMPTY_FLOW));
    return banc.getState().pendingCascade!.participants[0];
  };
  it('le Test opposé d’une Scène se jette seul, pour le porteur du Talent', () => {
    expect([ouvrir().meta?.opposed, !!ouvrir([]).meta?.opposed]).toEqual([undefined, true]);
  });
});
