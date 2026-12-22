/**
 * La donnée de la création d'un artefact (#738) : table des Particularités et Malédictions, et genres d'artefact.
 * ADE II 04 l.25-36, l.150-183
 */
import { describe, expect, it } from 'vitest';
import { artefacts, effectTables, qualities } from './index';

type Rangee = (typeof effectTables)[number]['entries'][number];
const posees = (r: Rangee) => r.ops.flatMap((o) => (o.op === 'poserDesQualites' ? o.qualites.map((q) => q.id) : []));
const table = effectTables.find((t) => t.id === 'particularites-et-maledictions')!;

describe('Particularités et Malédictions (ADE II 04 l.150-183)', () => {
  it('chaque résultat de 1 à 140 et au-delà tombe dans une rangée et une seule', () => {
    for (let jet = 1; jet <= 180; jet++)
      expect(table.entries.filter((r) => jet >= r.min! && (r.max === null || jet <= r.max)), String(jet)).toHaveLength(1);
  });
  it.each([
    [20, []], [21, ['rites-miraculeux']], [38, ['solide', 'raffine', 'runes-naines']], [70, ['laid']], [93, ['peu-fiable']],
    [100, ['farfadet-captif']], [140, ['morceau-de-malepierre']], [160, ['morceau-de-malepierre']],
  ])('un résultat de %i pose %j', (jet, ids) => {
    expect(posees(table.entries.find((r) => jet >= r.min! && (r.max === null || jet <= r.max))!)).toEqual(ids);
  });
  it('chaque Particularité du catalogue est posée par une rangée', () => {
    const toutes = new Set(table.entries.flatMap(posees));
    expect(qualities.filter((q) => q.subType === 'particularite' && !toutes.has(q.id)).map((q) => q.id)).toEqual([]);
  });
});

describe('les genres d’artefact (ADE II 04 l.25-36)', () => {
  it('les coûts, délais en semaines et unités du livre', () => {
    expect(artefacts.map((a) => [a.id, a.cout?.base, a.cout?.facteur, a.cout?.parCapacite, a.semaines, a.unites])).toEqual([
      ['arme', 'prix', 50, true, 8, undefined], ['fleche', 'prix', 30, undefined, 2, 6],
      ['armure', 'prix', 50, true, 16, undefined], ['bouclier', 'prix', 50, true, 16, undefined],
      ['parchemin', 'ni', 10, undefined, 1, undefined], ['baguette', 'ni', 50, undefined, 3, undefined],
      ['baton', undefined, undefined, undefined, 4, undefined], ['anneau', 'ni', 200, undefined, 4, undefined],
      ['talisman', undefined, undefined, undefined, 8, undefined], ['objet-insolite', undefined, undefined, undefined, undefined, undefined],
    ]);
  });
});
