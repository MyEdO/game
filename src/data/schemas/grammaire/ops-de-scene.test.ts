/**
 * #5663 — une op de NAVIRE (`FAMILLES_DU_NAVIRE`, `engine/famillesDOps.ts`) n'est exprimable que là où `appliquerAuNavire`
 * (`noyau/navireOps.ts`) la joue : une feuille de scène à `on: 'navire'`, ses rangées en ligne de `rollTable` et ses
 * `delayed`, récursivement. L'op `attaquesSubies` n'est exprimable que seule dans une feuille de scène à cible unique.
 * Les deux classes sont ouvertes par `REGIMES_DE_SCENE` ; tout autre conteneur les refuse au parse. Un témoin par
 * conteneur, avec son contrôle positif.
 */
import { describe, expect, it } from 'vitest';
import type { z } from 'zod';
import { flowSchema, mecaniqueDe, passifsDe, triggeredEffectSchema } from './mecanique/declarationsRecursives';
import { OP_DEFS } from './mecanique/opsRecursives';
import { REGIMES_DE_SCENE } from './mecanique/regimes';
import { effectSchema, sceneFlowSchema } from '../defs-scenes/effets';
import { zoneBlastSchema } from '../defs-scenes/variantesDEffet';
import { rangee, schema as tablesSchema } from '../defs/regles/tables';
import { schema as lieuxServicesSchema } from '../defs/lieux/lieux-services';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDeTest, livreDe } from '../catalogue/catalogueDeTest.testkit';
import { catalogueAvec } from '../../catalogueAvec.testkit';
import { idDeFixture } from '../../idDeFixture.testkit';
import { opsExecutees } from './mecanique/opsExecutees';

const SOURCE = { book: idDeFixture('book', 'livre-de-la-fixture-5663'), page: 1 };
const COMPETENCE = idDeFixture('skill', 'fixture-competence-5663');
const CAT = catalogueAvec({
  'skills.json': [{ id: COMPETENCE, type: 'skills', label: 'Compétence de la fixture', characteristic: 'dexterite', acces: 'base', source: SOURCE }],
} as never);

type Schema = Parameters<typeof parserSousCatalogue>[0];

/** Les fautes du parse de `valeur` par `schema`, sous le catalogue de la suite, chacune `chemin message`. */
const fautes = (schema: Schema, valeur: unknown): string[] => {
  const r = parserSousCatalogue(schema, valeur, CAT);
  return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
};
const parse = (schema: Schema, valeur: unknown): boolean => fautes(schema, valeur).length === 0;

/** Une op de navire, et une op que tout conteneur admet (le témoin qu'il est bien formé hors de l'op restreinte). */
const NAVIRE = { op: 'equipage', delta: 1 };
const JOUEE = { op: 'heal', amount: 1 };
const ATTAQUES = { op: 'attaquesSubies', assaillant: { statblock: { type: 'statblock', label: 'Rats', char: { 'capacite-de-combat': 35 } } }, count: { dice: { n: 1, sides: 10 } } };

const feuille = (ops: readonly unknown[], on?: unknown) => ({ type: 'ops', ops, ...(on === undefined ? {} : { on }) });
const effet = (ops: readonly unknown[], on?: unknown) => ({ kind: 'effet', effet: feuille(ops, on) });
const reussite = (ops: readonly unknown[], on?: unknown) => ({ kind: 'test', test: { skill: { id: COMPETENCE }, difficulty: 'intermediaire' }, reussite: effet(ops, on), echec: effet([]) });
const enLigne = (o: unknown) => ({ op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [o] }] });
const differee = (o: unknown) => ({ op: 'delayed', afterMinutes: 10, ops: [o] });

/** Le champ `cle` du payload de l'op `op`, dans la famille FERMÉE. */
const champ = (op: 'tirageDeDivinite' | 'infestation' | 'combatEnMer', cle: string) => (OP_DEFS[op] as unknown as z.ZodObject).shape[cle] as Schema;
const DE_SCENE = mecaniqueDe(REGIMES_DE_SCENE);

describe('#5663 — une op de navire n’est exprimable que là où `appliquerAuNavire` la joue', () => {
  const FERMES: { conteneur: string; parse: (o: unknown) => boolean }[] = [
    { conteneur: 'feuille d’un Flow de catalogue', parse: (o) => parse(flowSchema, effet([o])) },
    { conteneur: 'branche de Test d’un effet déclenché', parse: (o) => parse(triggeredEffectSchema, { trigger: 'onRoundStart', on: 'soi', flow: reussite([o]) }) },
    { conteneur: 'liste exécutée (`executeesDe`)', parse: (o) => parse(opsExecutees(), [o]) },
    { conteneur: 'souffle de zone d’une scène', parse: (o) => parse(zoneBlastSchema, { type: 'zoneBlast', center: { x: 0, y: 0 }, radius: 1, ops: [o] }) },
    { conteneur: 'rangée `ops` de `tables.json`', parse: (o) => parse(rangee, { min: 1, max: 10, ops: [o] }) },
    { conteneur: '`consequence` d’une rangée de `tables.json` (jouée une fois par héros)', parse: (o) => parse(tablesSchema, [{ id: idDeFixture('table', 'table-a-consequence-de-la-fixture-5663'), type: 'tables', kind: 'tiree', label: 'Table', source: { book: 'livre-de-base', page: 1 }, die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [JOUEE], consequence: effet([o], 'navire') }] }]) },
    { conteneur: '`consequence` d’un Événement de sorte de `lieux-services.json` (jouée par héros)', parse: (o) => parse(lieuxServicesSchema, [{ id: idDeFixture('serviceDeLieu', 'sorte-a-evenement-de-la-fixture-5663'), type: 'lieux-services', label: 'Sorte', source: { book: 'livre-de-base', page: 1 }, evenements: [{ min: 1, max: 10, ops: [JOUEE], consequence: effet([o], 'navire') }] }]) },
    { conteneur: '`tirageDeDivinite.ops`', parse: (o) => parse(champ('tirageDeDivinite', 'ops'), [o]) },
    { conteneur: '`rollTable` en ligne d’un Flow de catalogue', parse: (o) => parse(flowSchema, effet([enLigne(o)])) },
    { conteneur: '`delayed` d’un consommable', parse: (o) => parse(mecaniqueDe({ opsDifferees: 'admis' }).flow, effet([differee(o)])) },
    { conteneur: 'feuille de scène sans cible (le groupe)', parse: (o) => parse(effectSchema, feuille([o])) },
    { conteneur: 'feuille de scène d’un héros', parse: (o) => parse(effectSchema, feuille([o], 'heros')) },
    { conteneur: 'feuille de scène d’un membre du bord au hasard', parse: (o) => parse(effectSchema, feuille([o], 'membreAuHasard')) },
    { conteneur: '`rollTable` en ligne d’une feuille de scène du groupe', parse: (o) => parse(effectSchema, feuille([enLigne(o)], 'groupe')) },
    { conteneur: '`delayed` d’une feuille de scène du groupe', parse: (o) => parse(effectSchema, feuille([differee(o)], 'groupe')) },
    { conteneur: '`rollTable` d’un `delayed` d’une feuille de scène du groupe', parse: (o) => parse(effectSchema, feuille([differee(enLigne(o))], 'groupe')) },
    { conteneur: 'liste passive de la famille de scène', parse: (o) => parse(passifsDe(DE_SCENE.gameOp), [o]) },
  ];

  const OUVERTS: { conteneur: string; parse: (o: unknown) => boolean }[] = [
    { conteneur: 'feuille de scène du navire', parse: (o) => parse(effectSchema, feuille([o], 'navire')) },
    { conteneur: '`rollTable` en ligne d’une feuille du navire', parse: (o) => parse(effectSchema, feuille([enLigne(o)], 'navire')) },
    { conteneur: '`rollTable` imbriqué d’une feuille du navire', parse: (o) => parse(effectSchema, feuille([enLigne(enLigne(o))], 'navire')) },
    { conteneur: '`delayed` d’une feuille du navire', parse: (o) => parse(effectSchema, feuille([differee(o)], 'navire')) },
    { conteneur: '`rollTable` d’un `delayed` d’une feuille du navire', parse: (o) => parse(effectSchema, feuille([differee(enLigne(o))], 'navire')) },
    { conteneur: 'branche de Test d’un Flow de scène', parse: (o) => parse(sceneFlowSchema, reussite([o], 'navire')) },
    { conteneur: 'Flow joué par `runFlow` (conséquence d’événement de mer, de rangée de table)', parse: (o) => parse(DE_SCENE.flow, effet([o], 'navire')) },
    { conteneur: '`infestation.chaqueNuit`', parse: (o) => parse(champ('infestation', 'chaqueNuit'), effet([o], 'navire')) },
  ];

  it.each(FERMES)('$conteneur : admet une op jouée, refuse l’op de navire', ({ parse }) => {
    expect(parse(JOUEE)).toBe(true);
    expect(parse(NAVIRE)).toBe(false);
  });

  it.each(OUVERTS)('$conteneur : admet l’op de navire', ({ parse }) => {
    expect(parse(NAVIRE)).toBe(true);
  });

  it('hors d’une famille au régime `opsDuNavire`, le refus se dit à son `op`', () => {
    expect(fautes(flowSchema, effet([NAVIRE]))).toContain('effet.ops.0.op « equipage » est une op de navire : ce conteneur ne la joue pas.');
  });

  it('dans une feuille de scène, le refus se dit à l’op que la cible ne joue pas, à toute profondeur jouée en place', () => {
    const message = '« equipage » ne se joue que sur le navire : sa feuille vise « on: navire ».';
    expect(fautes(effectSchema, feuille([JOUEE, NAVIRE], 'heros'))).toEqual([`ops.1.op ${message}`]);
    expect(fautes(effectSchema, feuille([differee(enLigne(NAVIRE))], 'groupe'))).toEqual([`ops.0.ops.0.entries.0.ops.0.op ${message}`]);
  });
});

describe('`aLaVictoireEnRoute` attend la bande de l’Effet qui la précède — DSLF 114 l.7-75', () => {
  const suite = (flow: unknown) => ({ op: 'aLaVictoireEnRoute', flow });
  it('seule dans sa feuille, sur un Flow sans Test : admise', () => {
    expect(fautes(effectSchema, feuille([suite(effet([JOUEE], 'heros'))], 'groupe'))).toEqual([]);
  });

  it('accompagnée dans sa feuille : refusée à ses `ops`', () => {
    expect(fautes(effectSchema, feuille([JOUEE, suite(effet([JOUEE], 'heros'))], 'groupe'))).toEqual(['ops « aLaVictoireEnRoute » est seule dans sa feuille : la bande qu’elle attend s’écrit en Effet précédent.']);
  });

  it('un Test dans son Flow, que la victoire joue à plat : refusé', () => {
    expect(fautes(effectSchema, feuille([suite(reussite([JOUEE], 'heros'))], 'groupe'))).toEqual([expect.stringMatching(/^ops\.0\.flow .*nœud interactif/)]);
  });
});

describe('#5663 — `attaquesSubies` n’est exprimable que seule dans une feuille de scène à cible unique', () => {
  it.each(['heros', 'membreAuHasard'])('feuille de scène à « on: %s » : admise seule', (on) => {
    expect(fautes(effectSchema, feuille([ATTAQUES], on))).toEqual([]);
  });

  it('`infestation.surDRNegatif` d’un membre du bord au hasard : admise', () => {
    expect(parse(champ('infestation', 'surDRNegatif'), effet([ATTAQUES], 'membreAuHasard'))).toBe(true);
  });

  it('`onVictory` d’une rencontre et `combatEnMer.victoire`, jouées à la sortie de la victoire : admise', () => {
    expect(parse(sceneFlowSchema, effet([ATTAQUES], 'heros'))).toBe(true);
    expect(parse(champ('combatEnMer', 'victoire'), effet([ATTAQUES], 'membreAuHasard'))).toBe(true);
  });

  it('accompagnée dans sa feuille : refusée à ses `ops`', () => {
    expect(fautes(effectSchema, feuille([ATTAQUES, JOUEE], 'heros'))).toEqual(['ops « attaquesSubies » est seule dans sa feuille : ce qui la suit s’écrit en Effet suivant.']);
  });

  it.each([undefined, 'groupe', 'navire'])('feuille de scène à « on: %s » : refusée à sa cible', (on) => {
    expect(fautes(effectSchema, feuille([ATTAQUES], on))).toEqual(['on « attaquesSubies » vise une cible unique : « on: heros » ou « on: membreAuHasard ».']);
  });

  it.each([
    { conteneur: 'feuille d’un Flow de catalogue', schema: flowSchema, valeur: (o: unknown) => effet([o], 'heros') },
    { conteneur: 'liste exécutée (`executeesDe`)', schema: opsExecutees(), valeur: (o: unknown) => [o] },
    { conteneur: 'rangée `ops` de `tables.json`', schema: rangee, valeur: (o: unknown) => ({ min: 1, max: 10, ops: [o] }) },
    { conteneur: '`tirageDeDivinite.ops`', schema: champ('tirageDeDivinite', 'ops'), valeur: (o: unknown) => [o] },
    { conteneur: '`delayed` d’une feuille de scène d’un héros', schema: effectSchema, valeur: (o: unknown) => feuille([differee(o)], 'heros') },
    { conteneur: '`rollTable` en ligne d’une feuille de scène d’un héros', schema: effectSchema, valeur: (o: unknown) => feuille([enLigne(o)], 'heros') },
  ])('$conteneur : admet une op jouée, refuse `attaquesSubies` à son `op`', ({ schema, valeur }) => {
    expect(fautes(schema, valeur(JOUEE))).toEqual([]);
    expect(fautes(schema, valeur(ATTAQUES)).some((f) => /^(\S+\.)?op /.test(f) && f.endsWith('« attaquesSubies » est une op de feuille de scène : ce conteneur ne la joue pas.'))).toBe(true);
  });
});

describe('#7079 — l’op `infestation` vise un type de Test d’équipage qui déclare ses heures par Test (MDG 73 l.45)', () => {
  const ROLE = 'role-de-l-equipage-de-la-fixture-7079';
  const AVEC = 'type-a-heures-de-la-fixture-7079';
  const SANS = 'type-sans-heures-de-la-fixture-7079';
  const CAT_DES_TYPES = (() => {
    const base = livreDe(CAT);
    const types = base['crew-test-types.json']!;
    const type = (id: string) => ({ id, label: id, roles: [ROLE], essential: { id: ROLE }, source: SOURCE });
    return catalogueDeTest({
      ...base,
      'crew-roles.json': [...(base['crew-roles.json'] ?? []), { id: ROLE, type: 'crew-roles', label: 'Rôle de la fixture', skills: [{ id: COMPETENCE }], desc: 'Texte.' }] as never,
      'crew-test-types.json': { ...types, types: [...types.types, { ...type(AVEC), heuresParTest: { dice: { n: 1, sides: 10 } } }, type(SANS)] } as never,
    });
  })();
  const infestation = (crewTestType: string) => ({ op: 'infestation', test: { crewTestType, difficulty: 'intermediaire' }, drCible: 10, chaqueNuit: effet([JOUEE], 'heros') });
  const fautesDuType = (crewTestType: string): string[] => {
    const r = parserSousCatalogue(OP_DEFS.infestation as Schema, infestation(crewTestType), CAT_DES_TYPES);
    return r.success ? [] : r.error.issues.map((i) => `${i.path.join('.')} ${i.message}`);
  };

  it('un type qui déclare ses heures par Test : admise', () => {
    expect(fautesDuType(AVEC)).toEqual([]);
  });

  /** MUTATION : typer le `crewTestType` du Test fixe d'équipage par l'espace entier (`testFixeDEquipageSchema`). */
  it('un type sans heures par Test : refusée au parse, à son `crewTestType`', () => {
    expect(fautesDuType(SANS)).toEqual([`test.crewTestType « ${SANS} » est hors de la sous-liste « heuresParTest » du catalogue des types de Test d’équipage (crew-test-types.json#types).`]);
  });
});
