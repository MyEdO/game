/**
 * La donnée de la création d'un artefact (#738) : table des Particularités et Malédictions, et genres d'artefact.
 * Le Tableau de créature aléatoire et les porteurs de ses Groupes. ADE II 04 l.25-36, l.118-133, l.150-183
 */
import { describe, expect, it } from 'vitest';
import { groupesDe, groupsFor } from '../engine/groups';
import type { GameOp } from '../engine/ops';
import { artefacts, creatures, effectTables, qualities, talents } from './index';

type Rangee = (typeof effectTables)[number]['entries'][number];
const poseesPar = (ops: readonly GameOp[]): string[] => ops.flatMap((o) => (o.op === 'poserDesQualites' ? o.qualites.map((q) => q.id)
  : o.op === 'rollTable' && o.entries ? [...new Set(o.entries.flatMap((r) => poseesPar(r.ops)))] : []));
const posees = (r: Rangee) => poseesPar(r.ops);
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

describe('Tableau de créature aléatoire (ADE II 04 l.118-133)', () => {
  const tableau = effectTables.find((t) => t.id === 'creature-aleatoire')!;
  const groupesDeLa = (id: string) => { const creature = creatures.find((c) => c.id === id)!; return groupesDe({ groups: groupsFor({ creature }), traits: creature.traits as never }); };
  it('chaque Groupe du tableau est porté par une créature du bestiaire, un Talent ou une mutation', () => {
    const portes = new Set([...creatures.flatMap((c) => groupesDeLa(c.id)), ...talents.flatMap((t) => t.grantGroups ?? []), ...groupesDe({ mutations: [{}] })]);
    expect(tableau.entries.filter((r) => !portes.has(r.id!)).map((r) => r.id)).toEqual([]);
  });
  it.each([
    ['chamane-gobelin-des-forets', ['gobelins-et-snotlings'], ['orcs']],
    ['chef-orc-sauvage', ['orcs'], ['gobelins-et-snotlings']],
    ['horreur-rose', ['demon', 'demons-de-tzeentch'], ['demons-de-khorne']],
    ['tzaangors', ['tzeentch'], ['demons-de-tzeentch']],
    ['araignee-geante', ['araignees', 'araignees-geantes', 'sans-raison'], []],
    ['nuee-d-araignees-infantiles', ['araignees'], ['araignees-geantes']],
    ['banshee', ['morts-vivants-etheres'], ['squelettes-et-zombies']],
    ['demigriffon-adulte', ['griffons-hippogriffes-et-demigriffons'], ['dragons']],
  ])('%s porte %j, pas %j', (id, portes, absents) => {
    const siens = groupesDeLa(id);
    expect(siens).toEqual(expect.arrayContaining(portes));
    expect(absents.filter((g) => siens.includes(g))).toEqual([]);
  });
  it.each([['beni', 'veritables-fideles'], ['invocation', 'veritables-fideles'], ['magie-des-arcanes', 'lanceurs-de-sorts'], ['magie-mineure', 'lanceurs-de-sorts'], ['sorcier', 'lanceurs-de-sorts']])('le Talent %s donne %s (l.133)', (talentId, groupe) => {
    expect(groupesDe({ talents: [{ talentId }] })).toContain(groupe);
  });
  it('la Magie du Chaos ne fait pas un lanceur de sorts du tableau (l.133)', () => {
    expect(groupesDe({ talents: [{ talentId: 'magie-du-chaos' }] })).not.toContain('lanceurs-de-sorts');
  });
});
