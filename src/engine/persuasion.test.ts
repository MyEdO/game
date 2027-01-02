import { describe, expect, it } from 'vitest';
import { combattantDeTest } from './combattantDeTest.testkit';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { composer } from '../data/schemas/catalogue/catalogue';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { findEffectTableById } from '../data/schemas/catalogue/effectTables';
import type { Gravite } from '../data/schemas/grammaire/justice';
import { auditoireGagne, foisLeRevenu, INTEGRITE, integriteDe, potDeVinNegocie } from './persuasion';
import { findTableEntry } from './tables';

const cat = catalogueDuProcessus(), CAT_5E = composer(BIBLIOTHEQUE, { regles: {}, coeur: '5e' });
const portant = (talentId?: string, times = 1) => combattantDeTest({ characteristics: { sociabilite: 40 }, ...(talentId ? { talents: [{ id: talentId, times }] } : {}) });

describe('persuader', () => {
  it('l’intégrité au d10, et ce qu’elle multiplie du revenu à chaque gravité (DSLF 096 l.13-18)', () => {
    const { entries } = findEffectTableById(INTEGRITE, cat);
    expect([1, 2, 3, 8, 9, 10].map((n) => findTableEntry(entries, n).id)).toEqual(['incorruptible', 'incorruptible', 'pliable', 'pliable', 'venal', 'venal']);
    const fois = (rangee: string, ...gravites: Gravite[]) => gravites.map((g) => foisLeRevenu(rangee, g, cat));
    expect(fois('pliable', 'mineur', 'modere', 'grave')).toEqual([1, 3, 5]);
    expect(fois('venal', 'mineur', 'modere', 'grave', 'odieux')).toEqual([1, 2, 4, 10]);
    expect([integriteDe('incorruptible', cat).foisLeRevenu, integriteDe('pliable', cat).foisLeRevenu?.odieux]).toEqual([undefined, undefined]);
  });

  it('le Suborneur rabat 10 % par niveau, jamais sous le dixième, au cœur 4e (LDB 11 l.63 ; CRB 021 l.93)', () => {
    expect([portant(), portant('suborneur'), portant('suborneur', 3), portant('suborneur', 12)].map((c) => potDeVinNegocie(1000, c, cat))).toEqual([1000, 900, 700, 100]);
    expect(potDeVinNegocie(1000, portant('suborneur'), CAT_5E)).toBe(1000);
  });

  it('un discours gagne le Bonus de Sociabilité et ses DR, que l’Orateur multiplie au cœur 4e (LDB 09 l.91 ; LDB 10 l.862-880 ; CRB 021 l.490)', () => {
    expect([portant(), portant('orateur'), portant('orateur', 3), portant('orateur', 8), portant('orateur', 9)].map((c) => auditoireGagne(c, 2, cat))).toEqual([6, 30, 120, 6000, Infinity]);
    expect(auditoireGagne(portant('orateur'), 0, CAT_5E)).toBe(4);
  });
});
