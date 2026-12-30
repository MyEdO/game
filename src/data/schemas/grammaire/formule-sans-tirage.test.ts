import { describe, it, expect } from 'vitest';
import { formuleAuDRSchema, formuleSansTirageSchema } from './valeurs/formules';
import { gameOpSchema } from './mecanique/declarationsRecursives';
import { versDisque } from './prose';
import { entree as sortSchema } from '../defs/magie/spells';
import { spells } from '../../index';
import type { FormuleSansTirage } from '../../../engine/ops/formules';
import { parserSousCatalogue } from '../catalogue/references';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';

/** CONTRAT (#2817) : une quantité lue AVANT tout jet — portée, cibles et zone d'un Sort, bonus de DR,
 *  modificateur de Test affiché — n'admet aucun terme de jet (`{dice}`, `{rolled}`, `{dr}`), à quelque
 *  profondeur que ce soit, et le parse NOMME le terme refusé. */
const DE = { dice: { n: 1, sides: 10 } };
const messages = (r: { success: boolean; error?: { issues: { message: string }[] } }): string =>
  (r.error?.issues ?? []).map((i) => i.message).join('\n');

describe('formuleSansTirageSchema — aucune quantité lue avant le jet ne porte de terme de jet', () => {
  it.each([
    ['{dice}', DE, '{dice}'],
    ['{rolled}', { rolled: true }, '{rolled}'],
    ['{dr}', { dr: true }, '{dr}'],
    ['un dé niché sous `sum`', { sum: [2, DE] }, '{dice}'],
    ['un dé niché sous `times`', { times: { of: { bonusOf: 'force-mentale' }, facteur: DE } }, '{dice}'],
    ['un dé niché sous `minimum`', { minimum: 1, of: DE }, '{dice}'],
  ])('%s est refusé, et le message nomme le terme', (_nom, formule, terme) => {
    const r = formuleSansTirageSchema.safeParse(formule);
    expect(r.success).toBe(false);
    expect(messages(r)).toContain(terme);
  });

  it.each([
    ['un littéral', 6],
    ['un bonus de caractéristique', { bonusOf: 'force-mentale' }],
    ['une règle optionnelle', { rule: 'mendier-discours' }],
    ['une composition sans jet', { times: { of: { bonusOf: 'force-mentale' }, facteur: 2 } }],
  ])('%s passe', (_nom, formule) => {
    expect(parserSousCatalogue(formuleSansTirageSchema, formule, catalogueDuProcessus()).success).toBe(true);
  });
});

describe('formuleAuDRSchema — la quantité lue une fois le Test joué admet le DR, jamais un dé (#7587)', () => {
  it.each([
    ['{dice}', DE, '{dice}'],
    ['{rolled}', { rolled: true }, '{rolled}'],
    ['un dé niché à côté du DR', { sum: [{ dr: true }, DE] }, '{dice}'],
  ])('%s est refusé, et le message nomme le terme', (_nom, formule, terme) => {
    const r = formuleAuDRSchema.safeParse(formule);
    expect(r.success).toBe(false);
    expect(messages(r)).toContain(terme);
  });

  it.each([
    ['le DR', { dr: true }],
    ['une composition du DR', { sum: [{ dr: true }, { bonusOf: 'force-mentale' }] }],
  ])('%s passe', (_nom, formule) => {
    expect(formuleAuDRSchema.safeParse(formule).success).toBe(true);
  });
});

describe('les champs de requête prennent la grammaire sans tirage', () => {
  it('le TYPE exclut les termes de jet : un dé ne s’écrit pas dans une `FormuleSansTirage`', () => {
    // @ts-expect-error — `{dice}` n'est pas une `FormuleSansTirage`.
    const de: FormuleSansTirage = DE;
    // @ts-expect-error — un dé niché ne l'est pas davantage.
    const niche: FormuleSansTirage = { sum: [1, { rolled: true }] };
    expect([de, niche]).toHaveLength(2);
  });

  it.each([
    ['skillDRBonus.bonus', { op: 'skillDRBonus', skill: { id: 'orientation' }, bonus: DE }],
    ['charDRBonus.bonus', { op: 'charDRBonus', characteristic: 'sociabilite', bonus: DE }],
    ['incomingSpellDRMod.amount', { op: 'incomingSpellDRMod', amount: DE }],
  ])('`%s` à dés est refusé au parse', (_champ, op) => {
    const r = parserSousCatalogue(gameOpSchema, op, catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('{dice}');
  });

  const sortDeBase = versDisque(spells[0]);
  const sortDope = (champ: Record<string, unknown>): Record<string, unknown> => ({ ...sortDeBase, ...champ });

  it('le sort de base des fixtures passe tel quel', () => {
    expect(parserSousCatalogue(sortSchema, sortDeBase, catalogueDuProcessus()).success).toBe(true);
  });

  it.each([
    ['range.value', { range: { kind: 'distance', value: DE, unite: 'm' } }],
    ['target.n', { target: { kind: 'count', n: DE } }],
    ['target.metres', { target: { kind: 'area', span: 'radius', metres: DE } }],
  ])('`%s` à dés est refusé au parse d’un Sort', (_champ, champ) => {
    const r = parserSousCatalogue(sortSchema, sortDope(champ), catalogueDuProcessus());
    expect(r.success).toBe(false);
    expect(messages(r)).toContain('{dice}');
  });
});
