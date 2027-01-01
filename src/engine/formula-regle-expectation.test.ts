/**
 * Terme `{rule}` d'une `Formula` : il est PUR et DÉTERMINISTE (une lecture du registre des règles
 * optionnelles, aucun dé), donc il se SCORE comme il se RÉSOUT. Les deux lecteurs du vocabulaire
 * doivent rendre la MÊME valeur — `resolveFormula` (runtime) et `formulaExpectation` (planning IA,
 * `engine/ops/formules.ts`), sans quoi une magnitude authorée en règle vaudrait 0 au scoring et l'IA
 * ignorerait un effet qu'elle applique ensuite pour de bon.
 */
import { idDeFixture } from '../data/idDeFixture.testkit';
import { describe, it, expect, afterEach } from 'vitest';
import { resolveFormula } from './formule';
import { formulaExpectation, type Formula } from './ops/formules';
import { OPTIONAL_RULES, rule, setRule, resetRule } from './policy';
import { t } from '../i18n';
import { combattantDeTest } from './combattantDeTest.testkit';

/** Référent MINIMAL : aucune branche de `{rule}` ne lit le porteur (ni carac, ni dé). */
const ref = combattantDeTest({});

/** Règle `param` NUMÉRIQUE réellement authorée (LDB 20 l.164, `reglesOptionnelles.json`). */
const REGLE = 'maladie-conscience-determination-minutes';

afterEach(() => { resetRule(REGLE); });

describe('Formula `{rule}` — le SCORING lit la même valeur que la RÉSOLUTION', () => {
  it('la valeur de la règle, à l’identique dans les deux lecteurs', () => {
    const attendu = rule(REGLE);
    expect(typeof attendu, 'la règle témoin n’est plus numérique').toBe('number');
    expect(resolveFormula({ rule: REGLE }, ref)).toBe(attendu);
    expect(formulaExpectation({ rule: REGLE }, ref)).toBe(attendu);
  });

  it('une SURCHARGE de la règle bouge les deux ensemble (jamais une constante figée)', () => {
    setRule(REGLE, 17);
    expect(resolveFormula({ rule: REGLE }, ref)).toBe(17);
    expect(formulaExpectation({ rule: REGLE }, ref)).toBe(17);
  });

  it('sous un `sum`, le terme compte pareil des deux côtés', () => {
    setRule(REGLE, 4);
    const f: Formula = { sum: [{ rule: REGLE }, 6] };
    expect(resolveFormula(f, ref)).toBe(10);
    expect(formulaExpectation(f, ref)).toBe(10);
  });

  it('une règle NON NUMÉRIQUE vaut 0 des deux côtés — jamais NaN', () => {
    const drapeau = OPTIONAL_RULES.find((r) => r.kind === 'flag')!;
    expect(resolveFormula({ rule: drapeau.id }, ref)).toBe(0);
    expect(formulaExpectation({ rule: drapeau.id }, ref)).toBe(0);
  });

  it('une règle hors du registre LÈVE des deux côtés (#1463 LD.1)', () => {
    expect(() => resolveFormula({ rule: idDeFixture('regleOptionnelle', 'regle-hors-registre') }, ref)).toThrow(t('refus.regleOptionnelleInconnue', { id: 'regle-hors-registre' }));
    expect(() => formulaExpectation({ rule: idDeFixture('regleOptionnelle', 'regle-hors-registre') }, ref)).toThrow(t('refus.regleOptionnelleInconnue', { id: 'regle-hors-registre' }));
  });
});
