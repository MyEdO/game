import { elanFixe } from './elan.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { describe, it, expect } from 'vitest';
import { catalogueDeTest, idDeFixtureSousCatalogue, type LivreDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { applyOps } from './ops';
import { opSansObjet } from './ops/sansObjet';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { opsAuxDes } from './opsAuxDes.testkit';
import { cureDiseases } from './rest';
import { avecSequelles } from './trauma';
import { contractDisease } from './disease';
import { auxDes, enJours, tickDisease, vivreUnJour, idDeMaladie } from './maladie.testkit';
import { gameOpSchema } from '../data/schemas/grammaire/mecanique/declarationsRecursives';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { MINUTES_PER_DAY } from './clock';
import { stacks } from './pionsDEtat';
import { syncDerivedConditions } from './conditions';
import type { Combatant } from './types';
import { blessuresSurLeProfil, blessuresDeBase } from './combattantDeTest.testkit';
import { issueDeMarge } from './issueDeTest';
import { desDuTest } from './dice.testkit';

const vide = catalogueDeTest({});
const source = { book: 'livre-de-base', page: 188 };
const malaise = idDeFixtureSousCatalogue('symptome', 'malaise', undefined, vide);
const extenue = idDeFixtureSousCatalogue('etat', 'extenue', undefined, vide);
const couveur = idDeFixtureSousCatalogue('symptome', 'couveur-du-banc', undefined, vide);
const couveurInstantane = idDeFixtureSousCatalogue('symptome', 'couveur-instantane-du-banc', undefined, vide);
const tanneur = idDeFixtureSousCatalogue('maladie', 'verole-seche-de-test', undefined, vide);
const unDixJours = { dice: { n: 1, sides: 10 }, unite: 'days' } as const;
const maladie = (
  id: string, label: string, details: Partial<NonNullable<LivreDeTest['maladies.json']>[number]> = {},
): NonNullable<LivreDeTest['maladies.json']>[number] => ({
  type: 'maladies', id, label, source, contractDifficulty: 'intermediaire',
  incubation: unDixJours, duration: unDixJours, symptoms: [], ...details,
});
const catalogue = catalogueDeTest({
  'maladies.json': [
    maladie('infection-de-test', 'Infection Mineure', { symptoms: [{ symptom: malaise }] }),
    maladie('purulence-de-test', 'Blessure Purulente', { symptoms: [{ symptom: malaise }] }),
    maladie('verole-de-test', 'Vérole Urticante', { apresGuerison: 'immunite' }),
    maladie(tanneur, 'Vérole du Tanneur'),
    maladie('couvee-du-banc', 'Couvée du banc', { symptoms: [{ symptom: couveur }] }),
    maladie('couvee-instantanee-du-banc', 'Couvée instantanée du banc', { symptoms: [{ symptom: couveurInstantane }] }),
  ],
  'symptoms.json': [{
    type: 'symptoms', id: malaise, label: 'Malaise', source,
    passive: [{ op: 'condition', id: { id: extenue }, resolveWindow: 'none' }],
  }, {
    type: 'symptoms', id: couveur, label: 'Couveur du banc', source,
    onTick: { ops: [{ op: 'contractDisease', disease: { id: tanneur }, incubation: enJours(2), duration: enJours(1) }] },
  }, {
    type: 'symptoms', id: couveurInstantane, label: 'Couveur instantané du banc', source,
    onTick: { ops: [{ op: 'contractDisease', disease: { id: tanneur }, incubation: 'instant' }] },
  }],
  'etats.json': [{ type: 'etats', id: extenue, label: 'Exténué', marqueCouleur: '#8a8aa0', source: { ...source, page: 169 } }],
});
const contexte = { idNeuf: idsDeTest, auteurId: null, catalogue };

/**
 * Jalon 2.6 — Ops maladies/soins : Amère catharsis (cureDisease + échelle DR), Bénédiction de
 * Convalescence (reduceDiseaseDays, 1×/maladie), Cautériser (preventInfection → woundDressed),
 * Larmes de Shallya (cureCriticalWound — jamais une amputation). Consomment directement les
 * moteurs maladies (LDB 20) et convalescence (LDB 18) du Jalon 2.5/5.
 */
const dummy = (p: Partial<Combatant> = {}): Combatant =>
  (blessuresSurLeProfil({
    id: 'x', label: 'X', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 40, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(20), advantage: elanFixe(0), conditions: [], skills: [], talents: [],
    weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    ...p,
  }) as Combatant);

const sick = (name: string, days = 5) => contractDisease(name, { incubation: 'instant', duration: enJours(days) }, catalogue)!;

describe('contractDisease — les temps de la maladie, sauf ceux que porte l’op (LDB 20 l.10-14, l.27)', () => {
  const contexteOuvert = { ...contexte, onTempsDeMaladie: () => {} };
  const contracte = (champs: Partial<Extract<GameOp, { op: 'contractDisease' }>>, c = dummy()) => {
    applyOps(c, [{ op: 'contractDisease', disease: { id: tanneur }, ...champs }], contexteOuvert);
    return c.diseases?.map(({ phase, minutesLeft, durationMinutes, tempsDus }) => ({ phase, minutesLeft, durationMinutes, dus: tempsDus?.map((du) => du.sur) }));
  };

  it('sans temps, elle incube et dure ce que dit la maladie', () => {
    expect(contracte({})).toEqual([{ phase: 'incubation', minutesLeft: 0, durationMinutes: 0, dus: ['incubation', 'duree'] }]);
  });

  it('instantanée, elle se déclare', () => {
    expect(contracte({ incubation: 'instant' })).toEqual([{ phase: 'active', minutesLeft: 0, durationMinutes: 0, dus: ['duree'] }]);
  });

  it('un temps propre remplace celui de la maladie, incubation et Durée chacune', () => {
    expect(contracte({ incubation: enJours(2) })).toEqual([{ phase: 'incubation', minutesLeft: 2 * MINUTES_PER_DAY, durationMinutes: 0, dus: ['duree'] }]);
    expect(contracte({ incubation: 'instant', duration: enJours(1) })).toEqual([{ phase: 'active', minutesLeft: MINUTES_PER_DAY, durationMinutes: MINUTES_PER_DAY, dus: undefined }]);
  });

  it('sans contraction, elle prolonge de sa durée la maladie portée, et ne donne rien à qui ne la porte pas', () => {
    expect(contracte({ contraction: false, duration: enJours(3) }, dummy({ diseases: [sick(tanneur, 5)] })))
      .toEqual([{ phase: 'active', minutesLeft: 8 * MINUTES_PER_DAY, durationMinutes: 8 * MINUTES_PER_DAY, dus: undefined }]);
    expect(contracte({ contraction: false, duration: enJours(3) })).toBeUndefined();
  });

  it('instantanée, elle déclare la même maladie portée en incubation, par l’op ou par un cycle certain (LDB 20 l.27, l.194)', () => {
    const couvee = () => contractDisease(tanneur, { incubation: enJours(5), duration: enJours(4) }, catalogue)!;
    const declaree = { phase: 'active', minutesLeft: 4 * MINUTES_PER_DAY, durationMinutes: 4 * MINUTES_PER_DAY, dus: undefined };
    expect(contracte({ incubation: 'instant' }, dummy({ diseases: [couvee()] }))).toEqual([declaree]);
    expect(contracte({}, dummy({ diseases: [couvee()] }))).toMatchObject([{ phase: 'incubation' }]);
    const malade = dummy({ diseases: [sick('couvee-instantanee-du-banc', 5), couvee()] });
    tickDisease(malade, MINUTES_PER_DAY, auxDes(desDuTest, catalogue), () => {}, undefined, catalogue);
    expect(malade.diseases?.map((d) => [d.id, d.phase])).toEqual([['couvee-instantanee-du-banc', 'active'], [tanneur, 'active']]);
  });

  it('le cycle certain d’un symptôme suit les temps de son op, porté par une maladie ou octroyé par un effet', () => {
    // Née au cycle de minuit, elle a vécu jusqu’à midi. LDB 20 l.12
    const attendue = expect.objectContaining({ id: tanneur, phase: 'incubation', minutesLeft: 2 * MINUTES_PER_DAY - MINUTES_PER_DAY / 2, durationMinutes: MINUTES_PER_DAY });
    const ouvrir = auxDes(desDuTest, catalogue);
    const malade = dummy({ diseases: [sick('couvee-du-banc', 5)] });
    tickDisease(malade, MINUTES_PER_DAY, ouvrir, () => {}, undefined, catalogue);
    expect(malade.diseases).toContainEqual(attendue);
    const empoisonne = dummy({ activeEffects: [{ label: 'Effet du banc', bonus: 0, duration: { scale: 'permanent' }, grantedSymptom: { symptom: couveur } }] });
    vivreUnJour(empoisonne, ouvrir, () => {}, false, undefined, catalogue);
    expect(empoisonne.diseases).toEqual([attendue]);
  });

  it.each([
    ['une contraction sans maladie', { op: 'contractDisease' }, 'disease'],
    ['une prolongation sans maladie, hors d’un symptôme', { op: 'contractDisease', contraction: false, duration: enJours(2) }, 'disease'],
    ['une incubation sans contraction', { op: 'contractDisease', disease: { id: tanneur }, contraction: false, incubation: 'instant' }, 'incubation'],
    ['une incubation tirée de la maladie, qui se tait', { op: 'contractDisease', disease: { id: tanneur }, incubation: 'raw' }, 'incubation'],
  ])('le schéma refuse %s', (_cas, op, champ) => {
    expect(parserSousCatalogue(gameOpSchema, op, catalogue).error?.issues.map((i) => i.path)).toEqual([[champ]]);
  });
});

describe('cureDisease — Amère catharsis (LDB 42)', () => {
  it('purge 1 + ⌊DR/2⌋ maladies (actives d’abord) et rend l’Exténué du malaise', () => {
    const c = dummy({ diseases: [sick('infection-de-test'), sick('purulence-de-test')] });
    // Les deux Malaises PORTENT chacun leur État *Exténué* (LDB 20 l.182) : la réconciliation les pose.
    syncDerivedConditions(c, catalogue);
    expect(stacks(c, 'extenue', catalogue)).toBe(2);
    applyOps(c, [{ op: 'cureDisease', count: 1, countParDR: { every: 2, amount: 1 } }], { ...contexte, issue: issueDeMarge(2) });
    expect(c.diseases).toHaveLength(0); // 1 + ⌊2/2⌋ = 2 purges
    expect(stacks(c, 'extenue', catalogue)).toBe(0); // malaise levé → Exténué rendu
  });

  it('immunité post-guérison préservée (Vérole Urticante)', () => {
    const c = dummy({ diseases: [sick('verole-de-test')] });
    cureDiseases(c, 1, undefined, undefined, catalogue);
    expect(c.maladiesSurvecues).toContain('verole-de-test');
  });
});

describe('reduceDiseaseDays — Bénédiction de Convalescence (LDB 41) + extensions #46 (dice/disease)', () => {
  it('−1 jour (min 1), UNE seule fois par maladie (verrou `oncePerDisease` — porté par la donnée du Miracle)', () => {
    const c = dummy({ diseases: [sick('infection-de-test', 5)] });
    applyOps(c, [{ op: 'reduceDiseaseDays', jours: 1, oncePerDisease: true }], contexte);
    expect(c.diseases![0].minutesLeft).toBe(4 * MINUTES_PER_DAY);
    const log = applyOps(c, [{ op: 'reduceDiseaseDays', jours: 1, oncePerDisease: true }], contexte); // 2e tentative : sans objet
    expect(c.diseases![0].minutesLeft).toBe(4 * MINUTES_PER_DAY);
    expect(log, 'une op sans objet ne produit rien').toEqual([]);
  });
  it('sans verrou (herbes « 1 dose/jour ») : reprise possible ; `disease` SCOPE la maladie ciblée', () => {
    const c = dummy({ diseases: [sick('infection-de-test', 5), sick('verole-seche-de-test', 9)] });
    applyOps(c, [{ op: 'reduceDiseaseDays', jours: 1, disease: { id: idDeMaladie('verole-seche-de-test') } }], contexte);
    applyOps(c, [{ op: 'reduceDiseaseDays', jours: 1, disease: { id: idDeMaladie('verole-seche-de-test') } }], contexte);
    expect(c.diseases![0].minutesLeft).toBe(5 * MINUTES_PER_DAY); // non ciblée : intacte
    expect(c.diseases![1].minutesLeft).toBe(7 * MINUTES_PER_DAY);
  });
  it("`dice` tire les jours à l'application (Rouille mouchetée : « 1d10 jours », MSRC 10 l.141)", () => {
    const c = dummy({ diseases: [sick('verole-seche-de-test', 15)] });
    opsAuxDes(c, [{ op: 'reduceDiseaseDays', dice: { n: 1, sides: 10 }, disease: { id: idDeMaladie('verole-seche-de-test') } }], contexte, desDuTest);
    const reduced = 15 - c.diseases![0].minutesLeft / MINUTES_PER_DAY;
    expect(reduced).toBeGreaterThanOrEqual(1);
    expect(reduced).toBeLessThanOrEqual(10);
  });
  it("`joursParDR` échelle sur `ctx.issue` (Gesundheit : « un jour par DR obtenu », MSRC 10 l.89-91)", () => {
    const c = dummy({ diseases: [sick('purulence-de-test', 5)] });
    applyOps(c, [{ op: 'reduceDiseaseDays', jours: 0, joursParDR: { every: 1, amount: 1 }, disease: { id: idDeMaladie('purulence-de-test') } }], { ...contexte, issue: issueDeMarge(3) });
    expect(c.diseases![0].minutesLeft).toBe(2 * MINUTES_PER_DAY); // 5 − 3 DR
  });
  it('`joursParDR` sans `ctx.issue` (Test non joué) → aucune réduction', () => {
    const c = dummy({ diseases: [sick('purulence-de-test', 5)] });
    applyOps(c, [{ op: 'reduceDiseaseDays', jours: 0, joursParDR: { every: 1, amount: 1 }, disease: { id: idDeMaladie('purulence-de-test') } }], contexte);
    expect(c.diseases![0].minutesLeft).toBe(5 * MINUTES_PER_DAY);
  });
});

describe('preventInfection — Cautériser (LDB 47) & cureCriticalWound — Larmes de Shallya (LDB 42)', () => {
  it('preventInfection panse la Blessure Critique de la rencontre : woundDressed (pas d’Infection post-critique, LDB 18 l.296, LDB 72 l.20)', () => {
    const c = dummy({ tookCriticalThisFight: true });
    applyOps(c, [{ op: 'preventInfection' }], { ...contexte, label: 'Cautériser' });
    expect(c.woundDressed).toBe(true);
  });

  it('cureCriticalWound guérit déchirures/fractures mais JAMAIS une amputation', () => {
    const c = dummy({
      criticalWounds: 3,
      traumas: avecSequelles([], [
        { label: 'Déchirure mineure', traumaId: 'dechirure-jambe-mineure', location: 'jambeD', kind: 'dechirure', severity: 'mineur' },
        { label: 'Fracture majeure', traumaId: 'fracture-bras-majeure', location: 'brasG', kind: 'fracture', severity: 'majeur', needsSurgery: true },
        { label: 'Main/bras amputé (brasD)', location: 'brasD', ops: [{ op: 'maxWeaponHands', hands: 1 }] },
      ]),
    });
    applyOps(c, [{ op: 'cureCriticalWound', count: 1, countParDR: { every: 2, amount: 1 } }], { ...contexte, issue: issueDeMarge(4) }); // 1 + 2 = 3 tentées
    expect(c.traumas).toHaveLength(1); // l'amputation reste
    expect(c.traumas![0].label).toMatch(/amputé/);
    expect(c.criticalWounds).toBe(1); // 3 − 2 guéris
  });

  it('cureCriticalWound sur une amputation seule : sans objet (sa raison le dit), l’op ne produit rien', () => {
    const c = dummy({ traumas: [{ uid: 't2', label: 'Main/bras amputé (brasD)', location: 'brasD' }] });
    expect(opSansObjet(c, { op: 'cureCriticalWound' }, contexte)).toEqual({ op: 'cureCriticalWound' });
    const log = applyOps(c, [{ op: 'cureCriticalWound' }], contexte);
    expect(log).toEqual([]);
    expect(c.traumas).toHaveLength(1);
  });
});
