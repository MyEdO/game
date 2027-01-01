/**
 * #5927 manque 5 — l'op `condition` ne pose rien pour une valeur résolue ≤ 0 (LDB 48 l.361), `removeCondition` ne
 * retire rien ; un « par niveau d'échec » garde 1 État à −0 (LDB 12 l.94) ; l'espérance d'une valeur liée est celle
 * de sa définition ; la Condition `compare` admet une valeur liée.
 */
import { describe, it, expect } from 'vitest';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import { formulaExpectation, type Formula } from './ops/formules';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { combattantDeTest, profilDeTest } from './combattantDeTest.testkit';
import { faitsDe } from './faits';
import { evalCondition } from './conditionsDuFlux';
import { conditionSchema } from '../data/schemas/grammaire/mecanique/conditions';
import { catalogueDeTest, REGLES_DES_FLUX } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { Combatant } from './types';
import { issueDeMarge } from './issueDeTest';

const cat = catalogueDeTest({
  'reglesOptionnelles.json': REGLES_DES_FLUX,
  'etats.json': ['aveugle', 'sonne'].map((id) => ({
    id, type: 'etats', label: id, source: { book: 'livre-de-base', page: 1 }, marqueCouleur: '#ffffff',
  })),
});
const jouer = (c: Combatant, op: GameOp, sl: number) => faitsDe(applyOps(c, [op], { catalogue: cat, auteurId: null, idNeuf: idsDeTest, label: 'Fixture', issue: issueDeMarge(sl) }));
const pions = (c: Combatant, id: string) => c.conditions.find((x) => x.id === id)?.value ?? 0;

describe('plancher de l’op `condition` : une valeur ≤ 0 ne pose rien', () => {
  it('« +DR État » à DR 0 : aucun pion, aucun fait ; à DR 2 : 2 pions', () => {
    const op: GameOp = { op: 'condition', id: { id: 'aveugle' }, value: 0, valueParDR: { every: 1, amount: 1 } };
    const zero = combattantDeTest();
    expect(jouer(zero, op, 0)).toEqual([]);
    expect(pions(zero, 'aveugle')).toBe(0);
    const deux = combattantDeTest();
    jouer(deux, op, 2);
    expect(pions(deux, 'aveugle')).toBe(2);
  });

  it('valeur négative, État porté compris : rien', () => {
    const c = combattantDeTest();
    expect(jouer(c, { op: 'condition', id: { id: 'sonne' }, value: -2 }, 0)).toEqual([]);
    expect(jouer(c, { op: 'condition', id: { id: 'sonne' }, value: -1, carried: true, durationRounds: 2 }, 0)).toEqual([]);
    expect([c.conditions, c.activeEffects ?? []]).toEqual([[], []]);
  });

  it('`removeCondition` à valeur 0 : le pion reste, aucun fait', () => {
    const c = combattantDeTest();
    jouer(c, { op: 'condition', id: { id: 'sonne' }, value: 2 }, 0);
    expect(jouer(c, { op: 'removeCondition', id: { id: 'sonne' }, value: 0 }, 0)).toEqual([]);
    expect(pions(c, 'sonne')).toBe(2);
  });
});

describe('« un État pour chaque niveau d’échec » : 1 à −0 (LDB 12 l.94), puis un par niveau', () => {
  const parNiveauDEchec: GameOp = { op: 'condition', id: { id: 'sonne' }, value: { minimum: 1, of: { times: { of: { dr: true }, facteur: -1 } } } };
  it.each([[0, 1], [-1, 1], [-2, 2], [-4, 4]])('DR %i → %i État(s)', (sl, attendu) => {
    const c = combattantDeTest();
    jouer(c, parNiveauDEchec, sl);
    expect(pions(c, 'sonne')).toBe(attendu);
  });
});

describe('espérance d’une valeur liée (`formulaExpectation`)', () => {
  const lanceur = combattantDeTest({ id: 'l', characteristics: profilDeTest({ 'force-mentale': 60 }) });
  const cible = combattantDeTest({ id: 'c', characteristics: profilDeTest({ 'force-mentale': 30 }) });
  it('une définition vaut l’espérance de sa formule : d10 − BFM de la cible = 5,5 − 3', () => {
    const n: Formula = { tire: 'n', de: { sum: [{ dice: { n: 1, sides: 10 } }, { times: { of: { surLaCible: { bonusOf: 'force-mentale' } }, facteur: -1 } }] } };
    expect(formulaExpectation(n, lanceur, cat, cible)).toBe(2.5);
  });
});

describe('Condition `compare` contre une valeur liée', () => {
  const compare = { kind: 'compare', subject: { who: 'target', characteristic: 'force-mentale', bonus: true }, op: '<', value: { tire: 'n' } } as const;
  it('le schéma l’admet', () => {
    expect(conditionSchema.safeParse(compare).success).toBe(true);
  });
  it('évaluée non liée, elle lève', () => {
    expect(() => evalCondition(compare, { target: { chars: profilDeTest(), conditions: {} } } as never, cat)).toThrow(/valeur liée « n »/);
  });
});
