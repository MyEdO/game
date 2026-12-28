import { describe, it, expect } from 'vitest';
import { lireSalveMisfire, TABLE_SALVE_MISFIRE } from './artilleryMisfire';
import { artilleryMisfireDie } from '../data/schemas/catalogue/artilleryMisfire';
import { collectionDuCatalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuBanc } from '../noyau/banc.testkit';

const cat = catalogueDuBanc();
const rows = collectionDuCatalogue('artilleryMisfire', cat);

describe('lireSalveMisfire (AA 10 l.270-277)', () => {
  it('1-4 : Bras principal, 1 hit, pièce détruite', () => {
    const r = lireSalveMisfire(2, 5, cat);
    expect(r.id).toBe('bras-principal');
    expect(r.entry.localisation).toBe('brasPrincipal');
    expect(r.hits).toBe(1);
    expect(r.destroyed).toBe(true);
  });

  it('5-7 : Localisation aléatoire, 1 hit, pièce détruite', () => {
    const r = lireSalveMisfire(6, 5, cat);
    expect(r.id).toBe('localisation-aleatoire');
    expect(r.entry.localisation).toBe('random');
    expect(r.hits).toBe(1);
    expect(r.destroyed).toBe(true);
  });

  it('8-9 : « Pour chaque Indice de Salve restant » → hits = salveRemaining, pièce détruite', () => {
    const r = lireSalveMisfire(9, 3, cat);
    expect(r.id).toBe('rafale-par-indice');
    expect(r.hits).toBe(3);
    expect(r.destroyed).toBe(true);
  });

  it('8-9 avec 0 Indice de Salve restant → 0 hit (pas de servant touché), toujours détruite', () => {
    const r = lireSalveMisfire(8, 0, cat);
    expect(r.hits).toBe(0);
    expect(r.destroyed).toBe(true);
  });

  it('10 : Tir perdu — 0 hit direct à l’équipe, pièce NON détruite', () => {
    const r = lireSalveMisfire(10, 4, cat);
    expect(r.id).toBe('tir-perdu');
    expect(r.entry.strayFire).toEqual({ distance: { n: 1, sides: 100 }, esquive: 'tresDifficile' });
    expect(r.hits).toBe(0);
    expect(r.destroyed).toBe(false);
    expect(r.note).toContain('Esquive Très Difficile');
  });

  it('le dé lu est rendu tel quel — c’est lui que la fenêtre a montré', () => {
    expect(lireSalveMisfire(7, 2, cat).roll).toBe(7);
  });

  it('table contiguë 1..10, chaque entrée nommée + id + note', () => {
    const e = [...rows].sort((a, b) => a.min - b.min);
    expect(e[0].min).toBe(1);
    expect(e[e.length - 1].max).toBe(10);
    for (let i = 1; i < e.length; i++) expect(e[i].min).toBe(e[i - 1].max + 1);
    for (const x of e) expect(x.id && x.label && x.note).toBeTruthy();
  });

  it('chaque face du d10 DÉCLARÉ tombe sur une entrée de la table', () => {
    const de = artilleryMisfireDie(cat);
    expect(de).toEqual({ n: 1, sides: 10 });
    expect(TABLE_SALVE_MISFIRE).toBe('artillerie-salve-incident');
    for (let roll = 1; roll <= de.sides; roll++) {
      expect(rows.some((e) => e.id === lireSalveMisfire(roll, 1, cat).id), `dé ${roll}`).toBe(true);
    }
  });
});
