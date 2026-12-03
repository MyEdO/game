/**
 * #5650 — une op du MONDE (`estOpDuMonde`, `engine/faitsDOp.ts`) n'est exprimable que dans un conteneur qu'un chemin qui
 * la joue (`jouerLesOpsDuMonde`, `noyau/opsDuMonde.ts`) parcourt : la feuille `ops` du Flow de scène, les conteneurs
 * imbriqués que cette feuille joue (`delayed`, `tirageDeDivinite`, `combatEnMer`, `infestation`) et la rangée de table
 * d'intermède, ouverts par `REGIMES_DU_MONDE`. Tout autre conteneur la refuse au parse. Un témoin par conteneur.
 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { executeesDe, flowSchema, gameOpSchema, mecaniqueDe, OP_DEFS, REGIMES_DU_MONDE, triggeredEffectSchema } from './mecanique';
import { effectSchema, sceneFlowSchema, zoneBlastSchema } from '../defs-scenes/effets';
import { rangee } from '../defs/tables';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueAvec } from '../../catalogueAvec.testkit';
import { idDeFixture } from '../../idDeFixture.testkit';

/** Une op du monde nommée, une de l'intermède, et la bourse du groupe (champ réservé `money.groupe`). */
const OPS_DU_MONDE = [
  { op: 'px', amount: 10 },
  { op: 'perteDeBourse', pct: 10 },
  { op: 'money', montant: { brass: 10 }, groupe: true },
] as const;

/** Une op que tout conteneur admet : le témoin que le conteneur est bien formé hors de l'op du monde. */
const OP_JOUEE = { op: 'heal', amount: 1 };

const SOURCE = { book: idDeFixture('book', 'livre-de-la-fixture-5650'), page: 1 };
const COMPETENCE = idDeFixture('skill', 'fixture-competence-5650');

const feuille = (ops: readonly unknown[]) => ({ type: 'ops', ops });
const effet = (ops: readonly unknown[]) => ({ kind: 'effet', effet: feuille(ops) });
const reussite = (ops: readonly unknown[]) => ({ kind: 'test', test: { skill: { id: COMPETENCE }, difficulty: 'intermediaire' }, reussite: effet(ops), echec: effet([]) });
const table = (id: string, rangees: readonly object[]) => ({ id, type: 'tables', label: id, source: SOURCE, die: { n: 1, sides: 10 }, entries: rangees });

const CAT = catalogueAvec({
  'skills.json': [{ id: COMPETENCE, type: 'skills', label: 'Compétence de la fixture', characteristic: 'dexterite', acces: 'base', source: SOURCE }],
  'tables.json': [
    table('fixture-table-jouee', [{ min: 1, max: 10, ops: [{ op: 'heal', amount: 1 }] }]),
    table('fixture-table-du-monde', [{ min: 1, max: 10, ops: [{ op: 'px', amount: 10 }] }]),
    table('fixture-table-a-consequence', [{ min: 1, max: 10, ops: [], consequence: effet([{ op: 'heal', amount: 1 }]) }]),
  ],
} as never);

/** Le parse de `valeur` par `schema` réussit-il, sous le catalogue de la suite ? */
const parse = (schema: Parameters<typeof parserSousCatalogue>[0], valeur: unknown): boolean =>
  parserSousCatalogue(schema, valeur, CAT).success;

/** Le champ `cle` du payload de l'op `op`, dans la famille FERMÉE : un lien récursif, le même dans toute famille. */
const champ = (op: 'delayed' | 'tirageDeDivinite' | 'combatEnMer' | 'infestation', cle: string) =>
  (OP_DEFS[op] as unknown as z.ZodObject).shape[cle] as Parameters<typeof parserSousCatalogue>[0];

const CONTENEURS_FERMES: { conteneur: string; parse: (o: unknown) => boolean }[] = [
  { conteneur: 'feuille d’un Flow de catalogue (consommable, critique, maladie)', parse: (o) => parse(flowSchema, effet([o])) },
  { conteneur: 'branche de Test d’un effet déclenché', parse: (o) => parse(triggeredEffectSchema, { trigger: 'onRoundStart', on: 'soi', flow: reussite([o]) }) },
  { conteneur: 'liste exécutée (`executeesDe`)', parse: (o) => parse(executeesDe(), [o]) },
  { conteneur: 'souffle de zone d’une scène', parse: (o) => parse(zoneBlastSchema, { type: 'zoneBlast', center: { x: 0, y: 0 }, radius: 1, ops: [o] }) },
  { conteneur: 'rangée en ligne d’un `rollTable` de scène', parse: (o) => parse(effectSchema, feuille([{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [o] }] }])) },
];

const CONTENEURS_OUVERTS: { conteneur: string; parse: (o: unknown) => boolean }[] = [
  { conteneur: 'feuille `ops` de scène', parse: (o) => parse(effectSchema, { ...feuille([o]), on: 'groupe' }) },
  { conteneur: 'branche de Test d’un Flow de scène', parse: (o) => parse(sceneFlowSchema, reussite([o])) },
  { conteneur: 'rangée de table (`ops`)', parse: (o) => parse(rangee, { min: 1, max: 10, ops: [o] }) },
  { conteneur: 'rangée de table (`consequence`)', parse: (o) => parse(rangee, { min: 1, max: 10, ops: [], consequence: effet([o]) }) },
  { conteneur: '`delayed` d’un Flow de catalogue (programmé en feuille de scène)', parse: (o) => parse(flowSchema, effet([{ op: 'delayed', afterMinutes: 10, ops: [o] }])) },
  { conteneur: '`delayed` d’une feuille de scène', parse: (o) => parse(effectSchema, feuille([{ op: 'delayed', afterMinutes: 10, ops: [o] }])) },
  { conteneur: '`tirageDeDivinite.ops`', parse: (o) => parse(champ('tirageDeDivinite', 'ops'), [o]) },
  { conteneur: '`combatEnMer.victoire`', parse: (o) => parse(champ('combatEnMer', 'victoire'), effet([o])) },
  { conteneur: '`infestation.chaqueNuit`', parse: (o) => parse(champ('infestation', 'chaqueNuit'), effet([o])) },
  { conteneur: '`infestation.surDRNegatif`', parse: (o) => parse(champ('infestation', 'surDRNegatif'), effet([o])) },
];

describe('#5650 — une op du monde n’est exprimable que là où un chemin la joue', () => {
  it.each(CONTENEURS_FERMES)('$conteneur : admet une op jouée, refuse chaque op du monde', ({ parse }) => {
    expect(parse(OP_JOUEE)).toBe(true);
    expect(OPS_DU_MONDE.filter((o) => parse(o))).toEqual([]);
  });

  it.each(CONTENEURS_OUVERTS)('$conteneur : admet chaque op du monde', ({ parse }) => {
    expect(OPS_DU_MONDE.filter((o) => !parse(o))).toEqual([]);
  });

  it('le refus d’une op du monde nommée se dit à son `op`', () => {
    expect(gameOpSchema.safeParse({ op: 'px', amount: 10 }).error?.issues).toContainEqual(expect.objectContaining({
      path: ['op'], message: '« px » est une op du monde : ce conteneur ne la joue pas.',
    }));
    expect(mecaniqueDe(REGIMES_DU_MONDE).gameOp.safeParse({ op: 'px', amount: 10 }).success).toBe(true);
  });
});

describe('#5650 — `rollTable` ne vise qu’une table dont il joue toutes les rangées', () => {
  const refus = (id: string) => {
    const r = parserSousCatalogue(gameOpSchema, { op: 'rollTable', table: { id } }, CAT);
    return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
  };
  const REFUS = 'table.id GameOp « rollTable » : « rollTable » ne joue que les opérations de ses rangées : cette table porte une op du monde ou une conséquence.';

  it('une table aux seules ops que `applyOps` joue se tire', () => {
    expect(refus('fixture-table-jouee')).toEqual([]);
  });

  it.each(['fixture-table-du-monde', 'fixture-table-a-consequence'])('%s : refusée à sa référence', (id) => {
    expect(refus(id)).toContain(REFUS);
  });
});
