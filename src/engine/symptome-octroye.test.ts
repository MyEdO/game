import { auxDes, vivreUnJour } from './maladie.testkit';
/**
 * Un symptôme octroyé sans maladie (op `grantSymptom` sans `disease`) vit le temps de son effet porteur et se lit par la
 * porte unique des symptômes actifs (`activeSymptoms`) : passifs, capacités, `blocksHealing`, aggravation, cycle quotidien.
 * Ses refus de forme se jugent au parse. CRB 040 l.7 ; CRB 031 l.92-96 ; CRB 039 l.195 ; #7294
 */
import { describe, expect, it } from 'vitest';
import { catalogueAvec, sourceDuCoeur } from '../data/catalogueAvec.testkit';
import type { LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { jugerSousCatalogue } from '../data/schemas/catalogue/references';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { schema as schemaDesSymptomes } from '../data/schemas/defs/sante/symptoms';
import { buildActorView } from './actorView';
import { removeActiveEffects } from './conditions';
import { combattantDeTest } from './combattantDeTest.testkit';
import { aucunDe } from './dice.testkit';
import { diseaseBlesseCount, hasActiveCapability, symptomeALaCapacite } from './disease';
import { faitsDe } from './faits';
import { evalCondition } from './conditionsDuFlux';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { OpsCtx } from './ops/contexte';
import { activeSymptoms, diseasePassiveOps } from './passifsDeMaladie';
import type { Combatant, EffectSource } from './types';
import { porteEntretien } from './upkeepPorte.testkit';
import { issueDeMarge } from './issueDeTest';

type Symptome = NonNullable<LivreDeTest['symptoms.json']>[number];
type Maladie = NonNullable<LivreDeTest['maladies.json']>[number];

const POISON: EffectSource = { kind: 'objet', id: 'poison-de-fixture' };
const TEST_AU_CYCLE = {
  kind: 'test', test: { skill: { id: 'resistance' }, difficulty: 'accessible' },
  reussite: { kind: 'sequence', etapes: [] },
  echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'condition', id: { id: 'extenue' } }] } },
};
const symptome = (id: string, champs: Record<string, unknown>): Symptome =>
  ({ id, type: 'symptoms', label: id, desc: 'Symptôme de fixture.', source: sourceDuCoeur('4e'), ...champs }) as unknown as Symptome;
const OCTROYE = symptome('octroye-de-fixture', {
  passive: [{ op: 'testMod', amount: -10, characteristic: 'sociabilite' }],
  passiveBySeverity: { grave: [{ op: 'testMod', amount: -30, characteristic: 'sociabilite' }] },
  capabilities: { nausea: true, blocksHealing: true },
  onTick: { test: TEST_AU_CYCLE },
});
const CERTAIN = symptome('certain-de-fixture', { onTick: { ops: [{ op: 'condition', id: { id: 'sonne' } }] } });
const CONTAGIEUX = symptome('contagieux-de-fixture', { capabilities: { contagious: true } });
const VISIBLE = symptome('visible-de-fixture', { visiblePassive: [{ op: 'testMod', amount: -10, characteristic: 'sociabilite' }], visibleLocations: ['tete'] });
const TARDIF = symptome('tardif-de-fixture', { onTick: { afterDays: 7, ops: [{ op: 'kill' }] } });
const PROLONGEANT = symptome('prolongeant-de-fixture', { onTick: { test: { ...TEST_AU_CYCLE, echec: { kind: 'effet', effet: { type: 'ops', on: 'target', ops: [{ op: 'contractDisease', contraction: false }] } } } } });

const jours = (plus: number) => ({ dice: { n: 0, sides: 0, plus }, unite: 'days' });
const MALADIE = {
  id: 'maladie-de-fixture', type: 'maladies', label: 'Maladie de fixture', desc: 'Maladie de fixture.', source: sourceDuCoeur('4e'),
  contractDifficulty: 'accessible', incubation: jours(0), duration: jours(5), symptoms: [{ symptom: 'octroye-de-fixture' }],
} as unknown as Maladie;

const cat = catalogueAvec({ 'symptoms.json': [OCTROYE, CERTAIN, CONTAGIEUX, VISIBLE, TARDIF, PROLONGEANT], 'maladies.json': [MALADIE] });

const ctx = (champs: Partial<OpsCtx> = {}): OpsCtx =>
  ({ auteurId: null, idNeuf: idsDeTest, now: 0, source: POISON, label: 'Poison de fixture', catalogue: cat, ...champs });
const octroi = (id: string, champs: Record<string, unknown> = { durationHours: 2 }): GameOp =>
  ({ op: 'grantSymptom', symptom: { id }, ...champs }) as GameOp;
const empoisonne = (id = OCTROYE.id): Combatant => {
  const c = combattantDeTest();
  applyOps(c, [octroi(id)], ctx());
  return c;
};
const passifs = (c: Combatant) => diseasePassiveOps(c, cat).map(({ op }) => op);

describe('porte des symptômes actifs : l’octroi sans maladie', () => {
  it('pose un effet à durée qui porte le symptôme, lu par chaque lecteur de la porte, puis retiré avec lui', () => {
    const c = empoisonne();
    expect(c.activeEffects?.map((e) => [e.grantedSymptom, e.duration, e.source])).toEqual([[{ symptom: OCTROYE.id }, { scale: 'clock', until: 120 }, POISON]]);
    expect(activeSymptoms(c).map((s) => s.inst.symptom)).toEqual([OCTROYE.id]);
    expect(passifs(c)).toEqual([{ op: 'testMod', amount: -10, characteristic: 'sociabilite' }]);
    expect(hasActiveCapability(c, 'nausea', cat)).toBe(true);
    expect(symptomeALaCapacite(c, 'nausea', cat)).toEqual({ kind: 'symptome', id: OCTROYE.id });
    expect(diseaseBlesseCount(c, cat)).toBe(1);

    removeActiveEffects(c, (e) => !!e.grantedSymptom, [], cat);
    expect(activeSymptoms(c)).toEqual([]);
    expect(passifs(c)).toEqual([]);
    expect(hasActiveCapability(c, 'nausea', cat)).toBe(false);
    expect(diseaseBlesseCount(c, cat)).toBe(0);
  });

  it('suspendu par `suppressSymptom`, il ne porte plus rien tant que dure la suspension', () => {
    const c = empoisonne();
    applyOps(c, [{ op: 'suppressSymptom', symptom: { id: OCTROYE.id } } as GameOp], ctx({ source: undefined, defaultUntilTime: 60 }));
    expect(activeSymptoms(c)).toEqual([]);
    expect(passifs(c)).toEqual([]);
  });

  it('s’aggrave sans maladie : l’effet porte la sévérité, ses passifs la suivent', () => {
    const c = empoisonne();
    const faits = faitsDe(applyOps(c, [{ op: 'aggravateSymptom', symptom: { id: OCTROYE.id }, gravite: 'grave' } as GameOp], ctx()));
    expect(c.activeEffects?.[0].grantedSymptom).toEqual({ symptom: OCTROYE.id, gravite: 'grave' });
    expect(passifs(c)).toEqual([{ op: 'testMod', amount: -30, characteristic: 'sociabilite' }]);
    expect(faits.some((f) => f.genre === 'effet' && 'op' in f && f.op.op === 'aggravateSymptom')).toBe(true);
  });

  it('une même origine ne le pose qu’une fois ; une durée formulée se lit au DR du jet', () => {
    const c = empoisonne();
    applyOps(c, [octroi(OCTROYE.id)], ctx());
    expect(c.activeEffects).toHaveLength(1);
    const juck = combattantDeTest();
    applyOps(juck, [octroi(OCTROYE.id, { durationMinutes: { sum: [40, { times: { of: { dr: true }, facteur: -10 } }] } })], ctx({ issue: issueDeMarge(-3) }));
    expect(juck.activeEffects?.[0].duration).toEqual({ scale: 'clock', until: 70 });
  });

  it('sans durée, ni propre ni du contexte : erreur nommée, rien n’est posé (#6723)', () => {
    const c = combattantDeTest();
    expect(() => applyOps(c, [octroi(OCTROYE.id, {})], ctx())).toThrow(/durée de l’op.*grantSymptom/);
    expect(c.activeEffects).toEqual([]);
  });
});

describe('cycle quotidien d’un symptôme octroyé', () => {
  it('un héros sans maladie doit le Test du cycle au nom de l’objet qui l’octroie', () => {
    const c = empoisonne();
    const { specs, defer } = porteEntretien();
    vivreUnJour(c, auxDes(aucunDe, cat), defer, false, undefined, cat);
    expect(specs.map((s) => [s.kind, s.difficulty, s.test, s.meta])).toEqual([[
      'maladie-test-quotidien', 'accessible', { skill: { id: 'resistance' }, contexte: 'etat' },
      { source: POISON, symptom: OCTROYE.id, opsEchec: [{ op: 'condition', id: { id: 'extenue' } }] },
    ]]);
  });

  it('sa conséquence certaine s’applique au nom de l’objet', () => {
    const c = empoisonne(CERTAIN.id);
    const journal = vivreUnJour(c, auxDes(aucunDe, cat), porteEntretien().defer, false, undefined, cat);
    expect(c.conditions.map((e) => e.id)).toEqual(['sonne']);
    expect(journal.filter((e) => e.sorte === 'fait' && e.fait.genre === 'etat').map((e) => e.sorte === 'fait' && e.source)).toEqual([{ entite: POISON, libelle: 'Poison de fixture' }]);
  });
});

describe('forme de l’octroi, jugée au parse', () => {
  const juge = (op: unknown) => jugerSousCatalogue(cat, () => gameOpSchema.safeParse(op)).success;

  it('refuse sans maladie un symptôme qui porte ce que seule une maladie compte', () => {
    expect(juge(octroi(OCTROYE.id))).toBe(true);
    expect(juge(octroi(CONTAGIEUX.id))).toBe(false);
    expect(juge(octroi(VISIBLE.id))).toBe(false);
    expect(juge(octroi(TARDIF.id))).toBe(false);
    expect(juge(octroi(PROLONGEANT.id))).toBe(false);
  });

  it('la conséquence certaine d’un cycle n’admet que les ops appliquées sans jet, `otherwise` compris', () => {
    const cycle = (ops: unknown[]) => parserSousCatalogue(schemaDesSymptomes, [{ ...CERTAIN, onTick: { ops } }], cat).success;
    const aggravation = (otherwise: unknown[]) => ({ op: 'aggravateSymptom', symptom: { id: OCTROYE.id }, gravite: 'grave', sinon: otherwise });
    const des = { dice: { n: 1, sides: 10 } };
    const admises = [
      { op: 'grantSymptom', disease: { id: MALADIE.id }, symptom: { id: OCTROYE.id } },
      { op: 'contractDisease', disease: { id: MALADIE.id } },
      { op: 'kill' },
      { op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true },
      { op: 'charDamage', characteristic: 'sociabilite', amount: 1 },
      { op: 'condition', id: { id: 'sonne' } },
      { op: 'condition', id: { id: 'sonne' }, value: 2 },
    ];
    const refusees = [
      octroi(OCTROYE.id),
      { op: 'rollTable', die: { n: 1, sides: 10 }, entries: [{ min: 1, max: 10, ops: [{ op: 'kill' }] }] },
      { op: 'charDamage', characteristic: 'sociabilite', amount: des },
      { op: 'wounds', amount: des, ignoreTB: true, ignoreAP: true },
      { op: 'wounds', amount: 1 },
      { op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true, parDR: { every: 1, amount: 1 } },
      { op: 'contractDisease', disease: { id: MALADIE.id }, contraction: false },
      { op: 'condition', id: { id: 'sonne' }, valueParDR: { every: 1, amount: 1 } },
      { op: 'condition', id: { id: 'sonne' }, value: des },
    ];
    for (const op of admises) expect([op, cycle([op]), cycle([aggravation([op])])]).toEqual([op, true, true]);
    for (const op of refusees) expect([op, cycle([op]), cycle([aggravation([op])])]).toEqual([op, false, false]);
  });

  it('refuse une durée propre au symptôme d’une maladie', () => {
    expect(juge({ op: 'grantSymptom', disease: { id: MALADIE.id }, symptom: { id: OCTROYE.id }, durationHours: 2 })).toBe(false);
  });
});

describe('seuil de DR lu sur une Caractéristique', () => {
  const seuil = { kind: 'slThreshold', op: '<=', value: { who: 'target', characteristic: 'endurance', bonus: true, facteur: -1 } } as const;
  const cible = buildActorView(combattantDeTest({ characteristics: { endurance: 35 } }), cat);

  it('DR ≤ –BE : vrai à –BE, faux à –BE + 1', () => {
    expect(evalCondition(seuil, { flags: {}, gameTime: 0, issue: issueDeMarge(-3), target: cible }, cat)).toBe(true);
    expect(evalCondition(seuil, { flags: {}, gameTime: 0, issue: issueDeMarge(-2), target: cible }, cat)).toBe(false);
    expect(evalCondition(seuil, { flags: {}, gameTime: 0, issue: issueDeMarge(-3) }, cat)).toBe(false);
  });
});
