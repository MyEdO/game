/**
 * La donnée de la création d'un artefact (#738) : table des Particularités et Malédictions, et genres d'artefact.
 * Le Tableau de créature aléatoire et les porteurs de ses Groupes. ADE II 21 l.25-36, l.118-133, l.150-181
 */
import { describe, expect, it } from 'vitest';
import { groupesDe, groupsFor } from '../engine/groups';
import { walkFlow } from '../engine/flowCore';
import { issueDeTest } from '../engine/issueDeTest';
import { feuillesDeLaResolution, flowDeLOuvrage } from '../engine/resolutionDActivite';
import { ECHEC_SANS_JET } from '../engine/tests';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import type { GameOp } from './schemas/grammaire/mecanique/typesDesOps';
import {
  ACTIVITIES,
  artefacts,
  effectTables,
  qualities,
  trappings,
  creatures,
  talents,
} from './index';

type Rangee = (typeof effectTables)[number]['entries'][number];
const poseesPar = (ops: readonly GameOp[]): string[] => ops.flatMap((o) => (o.op === 'poserDesQualites' ? (o.qualities ?? []).map((q) => q.id)
  : o.op === 'rollTable' && o.entries ? [...new Set(o.entries.flatMap((r) => poseesPar(r.ops)))] : []));
const posees = (r: Rangee) => poseesPar(r.ops);
const table = effectTables.find((t) => t.id === 'particularites-et-maledictions')!;

describe('Particularités et Malédictions (ADE II 21 l.150-181)', () => {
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
  it('chaque Particularité d’artefact du catalogue est posée par une rangée de table', () => {
    const toutes = new Set(effectTables.flatMap((t) => t.entries.flatMap(posees)));
    expect(qualities.filter((q) => q.subType === 'particularite' && !q.propreA && !toutes.has(q.id)).map((q) => q.id)).toEqual([]);
  });
});

describe('le produit fini (ADE II 21 l.102-115)', () => {
  const cat = catalogueDuProcessus();
  const produitFini = ACTIVITIES.find((a) => a.id === 'produit-fini')!;
  /** Les ops que joue le DR total `net` des deux Tests. */
  const opsDuDR = (net: number, gagne = net > 0): string[] => {
    const joues: string[] = [];
    const flow = flowDeLOuvrage(produitFini, { issue: issueDeTest(ECHEC_SANS_JET, { gagne, net }, cat), roll: null }, ['h'], cat);
    if (flow) walkFlow(flow, (n) => { if (n.kind === 'effet' && n.effet.type === 'ops') joues.push(...n.effet.ops.map((o) => o.op)); });
    return joues;
  };
  it.each([
    [[7, 6, 5, 4], ['poserDesQualites']], [[3, 2], []], [[1], ['retarderLOuvrage']], [[-1], ['rollTable']],
    [[-2, -3], ['rollTable', 'rollTable', 'poserDesQualites']], [[-4, -5], ['recommencerLOuvrage']], [[-6, -9], ['recommencerLOuvrage', 'wounds']],
  ])('un DR total de %j joue %j', (drs, ops) => {
    expect(drs.map((dr) => opsDuDR(dr))).toEqual(drs.map(() => ops));
  });
  it('un DR total de 0 suit la réussite des deux Tests (ADE II 21 l.111-112)', () => {
    expect([opsDuDR(0, true), opsDuDR(0, false)]).toEqual([['retarderLOuvrage'], ['rollTable']]);
  });
  it('l’explosion inflige les Dégâts de la Bombe (LDB 62 l.78)', () => {
    expect(trappings.find((t) => t.id === 'bombe')!.damage).toMatchObject({ plusBF: false, flat: 12 });
    expect(feuillesDeLaResolution(produitFini.resolution).flatMap(({ effet }) => (effet.type === 'surLesCreateurs' ? effet.ops : []))).toEqual([{ op: 'wounds', amount: 12, ignoreTB: false, ignoreAP: false, localisationAuHasard: true }]);
  });
});

describe('les genres d’artefact (ADE II 21 l.25-36)', () => {
  it('les coûts, délais en semaines et unités du livre, ceux du talisman et de l’objet insolite en valeur maison (ADE II 21 l.71)', () => {
    expect(artefacts.filter((a) => !a.runique).map((a) => [a.id, a.cout?.base, a.cout?.facteur, a.cout?.parCapacite, a.semaines, a.unites])).toEqual([
      ['arme', 'prix', 50, true, 8, undefined], ['fleche', 'prix', 30, undefined, 2, 6],
      ['armure', 'prix', 50, true, 16, undefined], ['bouclier', 'prix', 50, true, 16, undefined],
      ['parchemin', 'ni', 10, undefined, 1, undefined], ['baguette', 'ni', 50, undefined, 3, undefined],
      ['baton', undefined, undefined, undefined, 4, undefined], ['anneau', 'ni', 200, undefined, 4, undefined],
      ['talisman', 'ni', 200, undefined, 8, undefined], ['objet-insolite', 'ni', 200, undefined, 8, undefined],
    ]);
  });
});

describe('Tableau de créature aléatoire (ADE II 21 l.118-133)', () => {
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
    ['nuee-d-araignees-infantiles', ['araignees', 'araignees-geantes'], ['dragons']],
    ['chevalier-des-tombes', ['mort-vivant', 'squelettes-et-zombies'], ['morts-vivants-etheres']],
    ['banshee', ['morts-vivants-etheres'], ['squelettes-et-zombies']],
    ['demigriffon-adulte', ['griffons-hippogriffes-et-demigriffons'], ['dragons']],
  ])('%s porte %j, pas %j', (id, portes, absents) => {
    const siens = groupesDeLa(id);
    expect(siens).toEqual(expect.arrayContaining(portes));
    expect(absents.filter((g) => siens.includes(g))).toEqual([]);
  });
  it.each([['beni', 'veritables-fideles'], ['invocation', 'veritables-fideles'], ['magie-des-arcanes', 'lanceurs-de-sorts'], ['magie-mineure', 'lanceurs-de-sorts'], ['sorcier', 'lanceurs-de-sorts']])('le Talent %s donne %s (ADE II 21 l.133)', (talentId, groupe) => {
    expect(groupesDe({ talents: [{ talentId }] })).toContain(groupe);
  });
  it('la Magie du Chaos ne fait pas un lanceur de sorts du tableau (ADE II 21 l.133)', () => {
    expect(groupesDe({ talents: [{ talentId: 'magie-du-chaos' }] })).not.toContain('lanceurs-de-sorts');
  });
});
