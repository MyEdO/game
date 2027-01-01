/** Les discriminants du catalogue donnent tous une Condition que sa famille peut parser. */
import { CONDITION_TOUJOURS, recastSousCatalogue } from '../catalogue/valeursNeuves';
import { describe, expect, expectTypeOf, it } from 'vitest';
import type { z } from 'zod';
import type { Condition } from '../../../engine/flowCore';
import { CONDITIONS_RESERVEES } from './mecanique/regimes';
import { conditionSchema, hasConditionSchema, hasWhatSchema } from './mecanique/conditions';
import { mecaniqueDe } from './mecanique/declarationsRecursives';
import { defDe, enfantsDe, ouverts, valeursAdmises } from './descente';
import { idsDe, idsDeLaSousListe } from '../catalogue/ids';
import { effetDurableSchema } from './valeurs/enums';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { CIBLE_D_APPARTENANCE } from './sousListes';
import { jugerSousCatalogue, parserSousCatalogue } from '../catalogue/references';

const tousLesRegimes = Object.fromEntries(CONDITIONS_RESERVEES.map((kind) => [`condition.${kind}`, 'admis'] as const));
const famille = mecaniqueDe(tousLesRegimes);
const reservees = new Set<string>(CONDITIONS_RESERVEES);

const branches = (union: unknown) => enfantsDe(union).filter((e) => e.segment.startsWith('|')).map((e) => e.noeud);

/** Le discriminant du parse traverse aussi bien l'union de `has` que le refus d'une réservée. */
function kindDeLOption(noeud: unknown): string {
  const valeurs = [...(valeursAdmises(noeud).kind ?? [])];
  if (valeurs.length !== 1 || typeof valeurs[0] !== 'string')
    throw new Error('Discriminant kind absent ou non littéral de chaîne unique');
  return valeurs[0];
}

function kindsDuSchema(schema: unknown): string[] {
  const union = ouverts([schema]).find((n) => defDe(n)?.type === 'union');
  return branches(union).map(kindDeLOption);
}

function temoinsDe(kind: Condition['kind']): Condition[] {
  const condition = recastSousCatalogue(CONDITION_TOUJOURS, kind, catalogueDuProcessus())!;
  switch (condition.kind) {
    case 'flag': return [{ ...condition, expr: 'sonde' }];
    case 'etat': return [{ ...condition, etat: 'sonde' }];
    case 'skill':
    case 'talent':
    case 'career':
    case 'species':
    case 'race':
    case 'motivation': return [{ ...condition, id: [...idsDe(condition.kind, catalogueDuProcessus())][0] }];
    case 'domaineDeLObjet': return [jugerSousCatalogue(catalogueDuProcessus(), () => famille.condition.parse({ ...condition, parmi: [[...idsDe('domain', catalogueDuProcessus())][0]] }))];
    case 'objetVise': return [jugerSousCatalogue(catalogueDuProcessus(), () => famille.condition.parse({ ...condition, est: [[...idsDe('quality', catalogueDuProcessus())][0]] }))];
    case 'terrain': return [jugerSousCatalogue(catalogueDuProcessus(), () => famille.condition.parse({ ...condition, est: [[...idsDe('terrain', catalogueDuProcessus())][0]] }))];
    case 'has': {
      const ids = {
        group: idsDeLaSousListe('groupe', CIBLE_D_APPARTENANCE, catalogueDuProcessus()),
        talent: [...idsDe('talent', catalogueDuProcessus())],
        trait: [...idsDe('trait', catalogueDuProcessus())],
        psych: [...idsDe('psychology', catalogueDuProcessus())],
        immunity: [...idsDe('damageType', catalogueDuProcessus())],
        arme: [...idsDe('trapping', catalogueDuProcessus())],
        skill: [...idsDe('skill', catalogueDuProcessus())],
        objet: [...idsDe('trapping', catalogueDuProcessus())],
        sort: [...idsDe('spell', catalogueDuProcessus())],
        possession: [...idsDe('trapping', catalogueDuProcessus())],
        sequelle: [...idsDe('trauma', catalogueDuProcessus())],
        maladie: [...idsDe('maladie', catalogueDuProcessus())],
        effet: effetDurableSchema.options,
      } satisfies Record<typeof hasWhatSchema.options[number], readonly string[]>;
      return hasWhatSchema.options.map((what) => jugerSousCatalogue(catalogueDuProcessus(), () => hasConditionSchema.parse({ kind: 'has', who: condition.who, what, ...(what === 'effet' ? { effet: ids[what][0] } : { ref: { id: ids[what][0] } }) })));
    }
    case 'interlocuteur': return [{ ...condition, groupes: [...idsDeLaSousListe('groupe', CIBLE_D_APPARTENANCE, catalogueDuProcessus())].slice(0, 1) as typeof condition.groupes }];
    default: return [condition];
  }
}

describe('les discriminants de Condition et leur régime', () => {
  it('la famille qui admet les réservées a le type du moteur et le même catalogue de discriminants', () => {
    expectTypeOf<z.output<typeof famille.condition>>().toEqualTypeOf<Condition>();
    expectTypeOf<z.output<typeof conditionSchema>['kind']>()
      .toEqualTypeOf<Exclude<Condition['kind'], typeof CONDITIONS_RESERVEES[number]>>();
    const kinds = kindsDuSchema(famille.condition);
    expect(kinds.length).toBeGreaterThan(20);
    expect(kinds.length).toBe(new Set(kinds).size);
    expect(kindsDuSchema(conditionSchema)).toEqual(kinds);
  });

  it('les témoins de chaque variante passent le parse dans son régime, les réservées sont refusées nommément ailleurs', () => {
    for (const kind of kindsDuSchema(famille.condition)) {
      for (const condition of temoinsDe(kind as Condition['kind'])) {
        expect(condition.kind).toBe(kind);
        expect(jugerSousCatalogue(catalogueDuProcessus(), () => famille.condition.parse(condition))).toEqual(condition);
        const fermee = parserSousCatalogue(conditionSchema, condition, catalogueDuProcessus());
        if (reservees.has(kind)) {
          expect(fermee.error?.issues).toMatchObject([
            { path: [], message: expect.stringContaining(`Condition « ${kind} » : réservée`) },
          ]);
        } else {
          expect(fermee.data, kind).toEqual(condition);
        }
      }
    }
    expect(conditionSchema.safeParse({ kind: 'condition-inconnue' }).success).toBe(false);
  });

  it('une Condition de drapeaux n’admet que des noms séparés par des virgules, « ! » devant un absent : `&&` et `||`, que rien ne lit, se refusent', () => {
    const admise = (expr: string) => conditionSchema.safeParse({ kind: 'flag', expr }).success;
    expect(['vu', '!vu', 'vu, !pris', ' vu ,pris '].map(admise)).toEqual([true, true, true, true]);
    expect(['', 'vu && pris', 'vu || pris', '(vu)', 'vu pris', '!!vu', 'vu,'].map(admise)).toEqual(Array(7).fill(false));
  });
});
