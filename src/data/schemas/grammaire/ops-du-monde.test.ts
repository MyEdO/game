/**
 * #5650 — une op du MONDE (`estOpDuMonde`, `engine/famillesDOps.ts`) n'est exprimable que dans un conteneur qu'un chemin qui
 * la joue (`jouerLesOpsDuMonde`, `noyau/opsDuMonde.ts`) parcourt : la feuille `ops` du Flow de scène, les conteneurs
 * imbriqués que cette feuille joue (`combatEnMer`, `infestation`) et la rangée de table d'intermède (ses `ops` et sa
 * `consequence`), ouverts par `REGIMES_DU_MONDE`. Une liste jouée une fois par héros visé (`delayed`,
 * `tirageDeDivinite.ops`, conséquence d'une rangée régionale) n'admet que les ops des héros visés (#5676) : l'op du
 * groupe y serait payée N fois. Tout autre conteneur refuse l'op du monde au parse. Un témoin par conteneur.
 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { flowSchema, gameOpSchema, mecaniqueDe, triggeredEffectSchema } from './mecanique/declarationsRecursives';
import { OP_DEFS } from './mecanique/opsRecursives';
import { REGIMES_DU_MONDE } from './mecanique/regimes';
import { effectSchema, sceneFlowSchema } from '../defs-scenes/effets';
import { zoneBlastSchema } from '../defs-scenes/variantesDEffet';
import { rangee, schema as tablesSchema } from '../defs/regles/tables';
import { temperatureSchema } from './temperature';
import { MODELES_DE_PROGRESSION } from '../../../engine/modeleDeProgression';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueAvec } from '../../catalogueAvec.testkit';
import { idDeFixture } from '../../idDeFixture.testkit';
import { opsExecutees } from './mecanique/opsExecutees';

/** Les ops jouées sur les héros visés : les PX et une op d'intermède. */
const OPS_DES_HEROS_VISES = [
  { op: 'px', amount: 10 },
  { op: 'perteDeBourse', pct: 10 },
] as const;

/** Les ops jouées une fois pour le groupe : une op nommée, la dépense d'Activités du groupe, la bourse du groupe
 *  (champ réservé `money.groupe`) et la jauge du groupe (`jauge.groupe`). */
const OPS_DU_GROUPE = [
  { op: 'marcheDuPort', colonnes: 'penurie' },
  { op: 'activitesDuGroupe', n: 1 },
  { op: 'money', montant: { brass: 10 }, groupe: true },
  { op: 'jauge', jauge: { id: 'allegeance' }, groupe: true, delta: 1 },
] as const;

const OPS_DU_MONDE = [...OPS_DES_HEROS_VISES, ...OPS_DU_GROUPE];

/** Une op que tout conteneur admet : le témoin que le conteneur est bien formé hors de l'op du monde. */
const OP_JOUEE = { op: 'heal', amount: 1 };

const SOURCE = { book: idDeFixture('book', 'livre-de-la-fixture-5650'), page: 1 };
const COMPETENCE = idDeFixture('skill', 'fixture-competence-5650');

const feuille = (ops: readonly unknown[]) => ({ type: 'ops', ops });
const effet = (ops: readonly unknown[]) => ({ kind: 'effet', effet: feuille(ops) });
const reussite = (ops: readonly unknown[]) => ({ kind: 'test', test: { skill: { id: COMPETENCE }, difficulty: 'intermediaire' }, reussite: effet(ops), echec: effet([]) });
const relance = (id: string) => ({ op: 'rollTable', table: { id } });
const table = (id: string, rangees: readonly object[]) => ({ id, type: 'tables', kind: 'tiree', label: id, source: SOURCE, die: { n: 1, sides: 10 }, entries: rangees });

const CAT = catalogueAvec({
  'books.json': [{ id: SOURCE.book, type: 'books', label: 'Livre de la fixture', abbr: 'F.+', langue: 'VF', folder: null }],
  'skills.json': [{ id: COMPETENCE, type: 'skills', label: 'Compétence de la fixture', characteristic: 'dexterite', acces: 'base', source: SOURCE }],
  'tables.json': [
    table('fixture-table-jouee', [{ min: 1, max: 10, ops: [{ op: 'heal', amount: 1 }] }]),
    table('fixture-table-du-monde', [{ min: 1, max: 10, ops: [{ op: 'px', amount: 10 }] }]),
    table('fixture-table-a-consequence', [{ min: 1, max: 10, ops: [], consequence: effet([{ op: 'heal', amount: 1 }]) }]),
    table('fixture-table-relancee', [{ min: 1, max: 5, ops: [{ op: 'heal', amount: 1 }] }, { min: 6, max: 10, ops: [relance('fixture-table-relancee')] }]),
    table('fixture-table-sans-fin', [{ min: 1, max: 10, ops: [relance('fixture-table-sans-fin-bis')] }]),
    table('fixture-table-sans-fin-bis', [{ min: 1, max: 5, ops: [relance('fixture-table-sans-fin')] }, { min: 6, max: 10, ops: [relance('fixture-table-sans-fin-bis')] }]),
  ],
} as never);

/** Le parse de `valeur` par `schema` réussit-il, sous le catalogue de la suite ? */
const parse = (schema: Parameters<typeof parserSousCatalogue>[0], valeur: unknown): boolean =>
  parserSousCatalogue(schema, valeur, CAT).success;

/** Le champ `cle` du payload de l'op `op`, dans la famille FERMÉE : un lien récursif, le même dans toute famille. */
const champ = (op: 'tirageDeDivinite' | 'combatEnMer' | 'infestation', cle: string) =>
  (OP_DEFS[op] as unknown as z.ZodObject).shape[cle] as Parameters<typeof parserSousCatalogue>[0];

const CONTENEURS_FERMES: { conteneur: string; parse: (o: unknown) => boolean }[] = [
  { conteneur: 'feuille d’un Flow de catalogue (consommable, critique, maladie)', parse: (o) => parse(flowSchema, effet([o])) },
  { conteneur: 'branche de Test d’un effet déclenché', parse: (o) => parse(triggeredEffectSchema, { trigger: 'onRoundStart', on: 'soi', flow: reussite([o]) }) },
  { conteneur: 'liste exécutée (`executeesDe`)', parse: (o) => parse(opsExecutees(), [o]) },
  { conteneur: 'souffle de zone d’une scène', parse: (o) => parse(zoneBlastSchema, { type: 'zoneBlast', center: { x: 0, y: 0 }, radius: 1, ops: [o] }) },
  { conteneur: 'rangée en ligne d’un `rollTable` de scène', parse: (o) => parse(effectSchema, feuille([{ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [o] }] }])) },
];

const CONTENEURS_OUVERTS: { conteneur: string; parse: (o: unknown) => boolean }[] = [
  { conteneur: 'feuille `ops` de scène', parse: (o) => parse(effectSchema, { ...feuille([o]), on: 'groupe' }) },
  { conteneur: 'branche de Test d’un Flow de scène', parse: (o) => parse(sceneFlowSchema, reussite([o])) },
  { conteneur: 'rangée de table (`ops`)', parse: (o) => parse(rangee, { min: 1, max: 10, ops: [o] }) },
  { conteneur: 'rangée de table (`consequence`)', parse: (o) => parse(rangee, { min: 1, max: 10, ops: [], consequence: effet([o]) }) },
  { conteneur: '`combatEnMer.victoire`', parse: (o) => parse(champ('combatEnMer', 'victoire'), effet([o])) },
  { conteneur: '`infestation.chaqueNuit`', parse: (o) => parse(champ('infestation', 'chaqueNuit'), effet([o])) },
  { conteneur: '`infestation.surDRNegatif`', parse: (o) => parse(champ('infestation', 'surDRNegatif'), effet([o])) },
];

const differee = (o: unknown) => ({ op: 'delayed', afterMinutes: 10, ops: [o] });

/** Le parse d'une table `id` à une rangée de conséquence `consequence`, sous le catalogue de la suite. */
const tableAConsequence = (id: string, o: unknown) => parse(tablesSchema, [table(id, [{ min: 1, max: 10, ops: [], consequence: effet([o]) }])]);
const TABLE_REGIONALE = MODELES_DE_PROGRESSION['5e'].intermede.tableRegionale!;
const TABLE_DU_PERSONNAGE = MODELES_DE_PROGRESSION['5e'].intermede.tableDuPersonnage;

const CONTENEURS_DES_HEROS_VISES: { conteneur: string; parse: (o: unknown) => boolean }[] = [
  { conteneur: 'conséquence d’une rangée de table régionale', parse: (o) => tableAConsequence(TABLE_REGIONALE, o) },
  { conteneur: '`delayed` d’un consommable (programmé en feuille de scène)', parse: (o) => parse(mecaniqueDe({ opsDifferees: 'admis' }).flow, effet([differee(o)])) },
  { conteneur: '`delayed` d’une feuille de scène', parse: (o) => parse(effectSchema, feuille([differee(o)])) },
  { conteneur: '`tirageDeDivinite.ops`', parse: (o) => parse(champ('tirageDeDivinite', 'ops'), [o]) },
  { conteneur: '`consequence` d’une température', parse: (o) => parse(temperatureSchema, { id: 'fixture-temperature-6655', label: 'Température de la fixture', exposure: 'froid', consequence: effet([o]), source: SOURCE }) },
];

describe('#5650 — une op du monde n’est exprimable que là où un chemin la joue', () => {
  it.each(CONTENEURS_FERMES)('$conteneur : admet une op jouée, refuse chaque op du monde', ({ parse }) => {
    expect(parse(OP_JOUEE)).toBe(true);
    expect(OPS_DU_MONDE.filter((o) => parse(o))).toEqual([]);
  });

  it.each(CONTENEURS_OUVERTS)('$conteneur : admet chaque op du monde', ({ parse }) => {
    expect(OPS_DU_MONDE.filter((o) => !parse(o))).toEqual([]);
  });

  it.each(CONTENEURS_DES_HEROS_VISES)('$conteneur : admet chaque op des héros visés, refuse chaque op du groupe (#5676)', ({ parse }) => {
    expect(OPS_DES_HEROS_VISES.filter((o) => !parse(o))).toEqual([]);
    expect(OPS_DU_GROUPE.filter((o) => parse(o))).toEqual([]);
  });

  it('la conséquence d’une rangée de la table du personnage, jouée pour lui seul, admet chaque op du monde', () => {
    expect(OPS_DU_MONDE.filter((o) => !tableAConsequence(TABLE_DU_PERSONNAGE, o))).toEqual([]);
  });

  it('le refus de l’op du groupe d’une rangée régionale se dit à sa conséquence', () => {
    const r = parserSousCatalogue(tablesSchema, [table(TABLE_REGIONALE, [{ min: 1, max: 10, ops: [], consequence: effet([{ op: 'activitesDuGroupe', n: 1 }]) }])], CAT);
    expect(r.error?.issues).toContainEqual(expect.objectContaining({
      path: [0, 'entries', 0, 'consequence'],
      message: 'La conséquence d’une rangée régionale se joue pour chaque héros : elle ne porte aucune op jouée pour le groupe.',
    }));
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
  const REFUS = 'table.id GameOp « rollTable » : « rollTable » ne joue que les opérations de ses rangées : cette table porte une op du monde ou une conséquence autre que le Test d’une Marque.';

  it('une table aux seules ops que `applyOps` joue se tire', () => {
    expect(refus('fixture-table-jouee')).toEqual([]);
  });

  it.each(['fixture-table-du-monde', 'fixture-table-a-consequence'])('%s : refusée à sa référence', (id) => {
    expect(refus(id)).toContain(REFUS);
  });
});

describe('#6551 — `rollTable` ne vise qu’une table dont le tirage finit', () => {
  const refus = (id: string) => {
    const r = parserSousCatalogue(gameOpSchema, relance(id), CAT);
    return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
  };
  const SANS_FIN = 'table.id GameOp « rollTable » : « rollTable » renvoie à une table dont aucune rangée n’arrête les renvois : le tirage ne finirait pas.';

  it('une table dont une rangée relance la table elle-même finit par son autre rangée', () => {
    expect(refus('fixture-table-relancee')).toEqual([]);
  });

  it.each(['fixture-table-sans-fin', 'fixture-table-sans-fin-bis'])('%s : chaque rangée renvoie dans le cercle, refusée à sa référence', (id) => {
    expect(refus(id)).toContain(SANS_FIN);
  });
});
