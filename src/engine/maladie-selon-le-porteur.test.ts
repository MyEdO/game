/** Une maladie qui varie selon son porteur, ce que valent ses prolongations, les remèdes qui les évitent, sa mue en une autre
 *  et le symptôme suspendu qui revient degré par degré. FOH 48 l.7-33 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { combattantDeTest } from './combattantDeTest.testkit';
import { desDuTest } from './dice.testkit';
import { applyDiseasePersist } from './cycleDesMaladies';
import { contractDisease, difficulteDeContraction } from './disease';
import { idsDeTest } from './idsDeTest.testkit';
import { issueDeMarge } from './issueDeTest';
import { auxDes, enJours, persistanceDeTest } from './maladie.testkit';
import { applyOps } from './ops';
import { opSansObjet } from './ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { diseasePassiveOps } from './passifsDeMaladie';
import { tickDurations } from './conditions';
import type { Combatant } from './types';

const source = { book: 'livre-de-base', page: 1 };
const jours = (plus: number) => ({ dice: { n: 0, sides: 0, plus }, unite: 'days' });
const aveugle = (value: number) => [{ op: 'condition', id: { id: 'aveugle' }, value }];
const est = (id: string) => ({ kind: 'has', who: 'target', what: 'group', ref: { id } });
const LARMES = 'larmes-fx';
const TENACE = 'tenace-fx';
const larmesTenaces = [{ symptom: LARMES, gravite: 'moderee' }, { symptom: TENACE, difficulty: 'accessible' }];
const maladie = (id: string, champs: object) => ({ id, type: 'maladies', label: id, desc: 'Maladie du banc.', source, contractDifficulty: 'accessible', incubation: jours(0), duration: jours(3), symptoms: [{ symptom: LARMES, gravite: 'moderee' }], ...champs });
const cat = catalogueAvec({
  'groups.json': [{ id: 'trapus-fx', type: 'groups', label: 'Trapus' }, { id: 'sveltes-fx', type: 'groups', label: 'Sveltes' }] as never,
  'symptoms.json': [
    { id: LARMES, type: 'symptoms', label: 'Larmes', desc: 'Symptôme du banc.', source, passive: aveugle(1), passiveBySeverity: { moderee: aveugle(2), grave: aveugle(3) } },
    { id: 'rancune-fx', type: 'symptoms', label: 'Rancune', desc: 'Symptôme du banc.', source },
    { id: TENACE, type: 'symptoms', label: 'Tenace', desc: 'Symptôme du banc.', source, persistance: persistanceDeTest('bilieuse-fx' as never, 'bilieuse-fx' as never) },
  ] as never,
  'maladies.json': [
    maladie('larmoyante-fx', {
      symptoms: larmesTenaces,
      selonLePorteur: [
        { porteur: est('trapus-fx'), contractDifficulty: 'intermediaire', symptoms: [{ symptom: LARMES, gravite: 'grave' }, { symptom: 'rancune-fx' }] },
        { porteur: est('sveltes-fx'), contractDifficulty: 'facile', symptoms: [{ symptom: LARMES }] },
      ],
      prolongations: [{ fois: 2, evitable: true, ops: [{ op: 'charDamage', characteristic: 'endurance', amount: 5 }] }],
    }),
    maladie('bilieuse-fx', { endTestDifficulty: 'accessible', symptoms: [{ symptom: LARMES, gravite: 'moderee' }, { symptom: 'rancune-fx' }],
      prolongations: [{ fois: 1, ops: [{ op: 'aggravateSymptom', symptom: { id: 'rancune-fx' }, gravite: 'moderee' }] },
        { fois: 2, evitable: true, ops: [{ op: 'charDamage', characteristic: 'endurance', amount: 5 }] },
        { fois: 2, ops: [{ op: 'aggravateSymptom', symptom: { id: 'rancune-fx' }, gravite: 'grave' }] }] }),
  ] as never,
}, { regles: {}, coeur: '4e' }); // ids de fixture hors de l'index des ids (`catalogueAvec`)

const PEUPLES = [['ordinaire', []], ['trapu', ['trapus-fx']], ['svelte', ['sveltes-fx']]] as const;
function malade(groups: readonly string[] = [], id = 'larmoyante-fx'): Combatant {
  const c = combattantDeTest({ groups: [...groups] });
  c.diseases = [contractDisease(id, { incubation: 'instant', duration: enJours(3), porteur: c }, cat)!];
  return c;
}
const jouer = (c: Combatant, ops: GameOp[], ctx: Partial<OpsCtx> = {}) => applyOps(c, ops, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Remède du banc', ...ctx });
const prolonger = (c: Combatant, marge = -1) => { c.diseases![0].endTestPending = true; applyDiseasePersist(c, c.diseases![0].id, issueDeMarge(marge), auxDes(desDuTest, cat), cat); };
const rancune = (c: Combatant) => c.diseases![0].symptoms.find((s) => s.symptom === 'rancune-fx')?.gravite;
const cecite = (c: Combatant): number => diseasePassiveOps(c, cat).reduce((n, { op }) => (op.op === 'condition' ? Math.max(n, Number(op.value)) : n), 0);

it.each(PEUPLES.map(([nom, groups], i) => [nom, groups, (['accessible', 'intermediaire', 'facile'] as const)[i], ([2, 3, 1] as const)[i]] as const))(
  'chez un porteur %s : sa Difficulté de contraction et ses symptômes (l.7, l.15)', (_nom, groups, difficulte, pions) => {
    const c = malade(groups);
    expect([difficulteDeContraction('larmoyante-fx', c, cat), cecite(c)]).toEqual([difficulte, pions]);
  });

describe('les prolongations (l.17)', () => {
  it('au-delà de deux cycles, et pas avant, la perte est permanente', () => {
    const c = malade();
    const depart = c.characteristics.endurance;
    const pertes = [1, 2, 3].map(() => { prolonger(c); return depart - c.characteristics.endurance; });
    expect(pertes).toEqual([0, 5, 5]);
  });
  it('un échec qui change la maladie en une autre n’est pas une prolongation', () => {
    const c = malade();
    const depart = c.characteristics.endurance;
    prolonger(c);
    prolonger(c, -3);
    expect([depart - c.characteristics.endurance, c.diseases]).toEqual([0, []]);
  });
  it('le remède aux suites évite la perte, sans abréger la maladie (l.29)', () => {
    const c = malade();
    const depart = c.characteristics.endurance;
    jouer(c, [{ op: 'remedeDeMaladie', disease: { id: 'larmoyante-fx' }, evite: 'suites' } as never]);
    prolonger(c); prolonger(c);
    expect([depart - c.characteristics.endurance, c.diseases?.length]).toEqual([0, 1]);
  });
  it('le remède aux suites n’épargne que les évitables : la rancune monte (l.29, l.33)', () => {
    const c = malade([], 'bilieuse-fx');
    const depart = c.characteristics.endurance;
    jouer(c, [{ op: 'remedeDeMaladie', disease: { id: 'bilieuse-fx' }, evite: 'suites' } as never]);
    prolonger(c); prolonger(c);
    expect([depart - c.characteristics.endurance, rancune(c)]).toEqual([0, 'grave']);
  });
  it('un remède déjà pris, ou sans la maladie, est sans objet', () => {
    const remede = { op: 'remedeDeMaladie', disease: { id: 'larmoyante-fx' }, evite: 'prolongation' } as never;
    const c = malade();
    expect(opSansObjet(c, remede, { catalogue: cat })).toBeNull();
    jouer(c, [remede]);
    expect([c, combattantDeTest()].map((x) => opSansObjet(x, remede, { catalogue: cat }))).toEqual([{ op: 'cureDisease' }, { op: 'cureDisease' }]);
  });
});

it.each([[1, 'moderee', 0], [2, 'grave', 5]] as const)('muée après %i prolongation(s), la maladie garde son temps et prend les symptômes de l’autre à leur cycle, sans rejouer la perte (l.33)', (fois, severity, perte) => {
  const c = malade();
  const depart = c.characteristics.endurance;
  for (let i = 0; i < fois; i++) prolonger(c);
  const reste = c.diseases![0].minutesLeft;
  jouer(c, [{ op: 'muerLaMaladie', disease: { id: 'larmoyante-fx' }, into: { id: 'bilieuse-fx' } } as never]);
  expect(c.diseases).toMatchObject([{ id: 'bilieuse-fx', minutesLeft: reste, prolongee: fois, symptoms: [{ symptom: LARMES }, { symptom: 'rancune-fx', gravite: severity }] }]);
  expect(depart - c.characteristics.endurance).toBe(perte);
});

it('la mue garde la gravité et l’atténuation des symptômes déjà portés (l.33)', () => {
  const c = malade(['trapus-fx']);
  jouer(c, [{ op: 'attenuateSymptom', disease: { id: 'larmoyante-fx' }, symptom: { id: LARMES }, durationHours: 24 } as never]);
  const avant = cecite(c);
  jouer(c, [{ op: 'muerLaMaladie', disease: { id: 'larmoyante-fx' }, into: { id: 'bilieuse-fx' } } as never]);
  expect([avant, cecite(c), c.diseases![0].symptoms[0].gravite]).toEqual([2, 2, 'grave']);
});

it.each([[[], [0, 0, 0, 1, 2, 2]], [['trapus-fx'], [0, 0, 0, 1, 2, 3]]] as const)('l’écoulement essuyé revient trois Rounds plus tard, un pion par Round (l.23) — groupes %s', (groups, attendu) => {
  const c = malade(groups);
  jouer(c, [{ op: 'suppressSymptom', symptom: { id: LARMES }, durationRounds: 3, retourParPalier: true } as never]);
  const vus = attendu.map(() => { const vu = cecite(c); tickDurations(c, cat); return vu; });
  expect(vus).toEqual(attendu);
});
