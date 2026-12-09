/**
 * Le Test que chaque héros fait (`chacun`) n'est exprimable que dans un Flow que `runFlow` joue (famille
 * `REGIMES_DE_SCENE`) ; toute autre famille le refuse au parse. Sous lui, aucune feuille ne vise « les participants » : il en a
 * N. EDOC 08 l.227
 */
import { describe, expect, it } from 'vitest';
import { flowDeConsommableSchema, flowSchema, mecaniqueDe, REGIMES_DE_SCENE, REGIMES_DU_MONDE, triggeredEffectSchema } from './mecanique';
import { rangeeDeRencontreSchema } from './tablesDeVoyage';
import { parserSousCatalogue } from '../catalogue/references';
import { CATALOGUE_DES_SPECS as CAT, SANS as COMPETENCE } from '../../specs.testkit';

const parse = (schema: Parameters<typeof parserSousCatalogue>[0], valeur: unknown) => parserSousCatalogue(schema, valeur, CAT);
const feuille = (on: string) => ({ kind: 'effet', effet: { type: 'ops', on, ops: [{ op: 'heal', amount: 1 }] } });
const test = (chacun: boolean, echec: object = feuille('groupe')) => ({
  kind: 'test', test: { skill: { id: COMPETENCE }, difficulty: 'intermediaire', ...(chacun ? { chacun: true } : {}) },
  reussite: { kind: 'sequence', etapes: [] }, echec,
});
const rangee = (consequence: object) => ({ min: 1, max: 10, id: 'fixture-rangee', label: 'Rangée', desc: 'Rangée.', consequence });

describe('Test `chacun` : la famille que `runFlow` joue seule l’admet', () => {
  it('admis à la conséquence d’une rangée de Rencontre (`REGIMES_DE_SCENE`)', () => {
    expect(parse(rangeeDeRencontreSchema, rangee(test(true))).success).toBe(true);
    expect(parse(mecaniqueDe(REGIMES_DE_SCENE).flow, test(true)).success).toBe(true);
  });

  it.each([
    ['famille fermée (Traits, talents)', flowSchema, test(true)],
    ['consommable', flowDeConsommableSchema, test(true)],
    ['effet déclenché', triggeredEffectSchema, { trigger: 'onRoundEnd', on: 'soi', flow: test(true) }],
    ['tables du monde (`REGIMES_DU_MONDE`)', mecaniqueDe(REGIMES_DU_MONDE).flow, test(true)],
  ] as const)('refusé hors d’elle : %s', (_famille, schema, valeur) => {
    expect(parse(schema as never, valeur).success).toBe(false);
  });

  it('témoin : le même Test sans `chacun` passe partout', () => {
    expect(parse(flowSchema, test(false)).success).toBe(true);
    expect(parse(flowDeConsommableSchema, test(false)).success).toBe(true);
  });
});

describe('Test `chacun` : aucune feuille ne vise « les participants » dans ses branches', () => {
  it('une feuille `on:participants` sous `chacun` est refusée à son chemin', () => {
    const r = parse(rangeeDeRencontreSchema, rangee(test(true, feuille('participants'))));
    expect(r.success).toBe(false);
    expect(r.success ? [] : r.error.issues.map((i) => i.path.join('.'))).toContain('consequence.echec.effet.on');
  });

  it('sous un Test à testeur unique imbriqué dans la branche, elle vise ses participants', () => {
    expect(parse(rangeeDeRencontreSchema, rangee(test(true, test(false, feuille('participants'))))).success).toBe(true);
  });
});
