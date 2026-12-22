/** L'écart de Statut entre deux acteurs, et entre le testeur et l'interlocuteur d'un Test. LDB 08 l.9-11, l.57-83 */
import { describe, expect, it } from 'vitest';
import { careers, levelsForCareer } from '../data';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { conditionSchema, conditionSurLaVue, flowTestDeSceneSchema, type EcartDeStatut } from '../data/schemas/grammaire/mecanique';
import { buildActorView } from './actorView';
import { combattantDeTest } from './combattantDeTest.testkit';
import { evalCondition, type CompareOp, type Condition, type FlowTest } from './flowCore';
import type { Status } from './money';
import { testValue, testValueParts } from './skills';
import { actorStatus, statutTenu } from './social';
import type { Combatant } from './types';

const cat = catalogueDuProcessus();
const S = (tier: Status['tier'], standing: number): Status => ({ tier, standing });
const testeur = (career?: string, careerLevel = 1): Combatant => combattantDeTest({ id: 't', label: 't', kind: 'heros', characteristics: { sociabilite: 40 } as never, conditions: [], talents: [], skills: [], ...(career ? { career, careerLevel } : {}) });
/** Un héros d'une carrière à l'Échelon `tier`, porté au Standing `standing`. */
function auStatut({ tier, standing }: Status): Combatant {
  for (const { id } of careers) for (const i of levelsForCareer(id).keys()) {
    const tenu = statutTenu({ career: id, careerLevel: i + 1 }, cat);
    if (tenu.tier !== tier || tenu.standing > standing) continue;
    const c = { ...testeur(id, i + 1), activeEffects: [{ label: 'banc', bonus: 0, duration: { scale: 'permanent' as const }, statusMod: standing - tenu.standing }] };
    expect(actorStatus(c, cat)).toEqual({ tier, standing });
    return c;
  }
  throw new Error(`aucune carrière à ${tier} ${standing}`);
}

/** Les valeurs de −2 à 2 qu'égale l'écart lu par la Condition que bâtit `cond`. */
const ecartLu = (tient: (value: number) => boolean): number[] => [-2, -1, 0, 1, 2].filter(tient);
const entreActeurs = (de: Combatant, avec: Combatant, ecart: EcartDeStatut, op: CompareOp = '=='): number[] => ecartLu((value) =>
  evalCondition({ kind: 'compare', subject: { who: 'target', ecart }, op, value }, { flags: {}, gameTime: 0, target: buildActorView(de, cat), caster: buildActorView(avec, cat) }, cat));
const test = (when: Condition, plus: Partial<FlowTest>): FlowTest => ({ skill: { id: 'charme' }, difficulty: 'intermediaire', modificateurs: [{ when, mod: 10, label: 'sonde' }], ...plus }) as FlowTest;
const joue = (c: Combatant, t: FlowTest): boolean => testValue(c, t, undefined, cat) - testValue(c, { skill: t.skill }, undefined, cat) === 10;
const faceA = (de: Combatant, vsStatus: Status | undefined, ecart: EcartDeStatut, op: CompareOp = '=='): number[] => ecartLu((value) => joue(de, test({ kind: 'ecartAvecLInterlocuteur', ecart, op, value }, { vsStatus })));

describe('l’écart de Statut', () => {
  it.each([
    ['bronze 1 face à or 1', S('bronze', 1), S('or', 1), -2, -1],
    ['argent 1 face à or 1', S('argent', 1), S('or', 1), -1, -1],
    ['or 1 face à or 1', S('or', 1), S('or', 1), 0, 0],
    ['argent 5 face à argent 1', S('argent', 5), S('argent', 1), 0, 1],
    ['or 1 face à bronze 5', S('or', 1), S('bronze', 5), 2, 1],
  ])('%s, entre deux acteurs comme face à un interlocuteur', (_, de, avec, echelon, statut) => {
    const [c, autre] = [auStatut(de), auStatut(avec)];
    expect([entreActeurs(c, autre, 'echelon'), entreActeurs(c, autre, 'statut')]).toEqual([[echelon], [statut]]);
    expect([faceA(c, avec, 'echelon'), faceA(c, avec, 'statut')]).toEqual([[echelon], [statut]]);
  });

  it('un Statut inconnu, d’un côté ou de l’autre, rend toute comparaison fausse', () => {
    const c = auStatut(S('or', 1));
    for (const op of ['==', '>=', '<='] as const) {
      expect(entreActeurs(testeur(), c, 'echelon', op)).toEqual([]);
      expect(entreActeurs(c, testeur(), 'echelon', op)).toEqual([]);
      expect(faceA(testeur(), S('or', 1), 'echelon', op)).toEqual([]);
      expect(faceA(c, undefined, 'echelon', op)).toEqual([]);
    }
  });

  it('« noble » se lit sur l’interlocuteur, jamais sur le testeur ; la ligne porte son nom', () => {
    const noble: Condition = { kind: 'interlocuteur', groupes: ['noble'] };
    const c = { ...testeur(), groups: ['noble'] };
    expect(joue(c, test(noble, { vsGroups: ['nain'] }))).toBe(false);
    expect(joue(testeur(), test(noble, { vsGroups: ['noble', 'nain'] }))).toBe(true);
    expect(testValueParts(testeur(), test(noble, { vsGroups: ['noble'] }), undefined, cat)).toMatchObject([{ label: 'sonde', value: 10 }]);
  });
});

describe('les refus au parse', () => {
  const messages = (schema: Parameters<typeof parserSousCatalogue>[0], v: unknown): string[] => parserSousCatalogue(schema, v, cat).error?.issues.map((i) => i.message) ?? [];
  const parLEcart = { kind: 'ecartAvecLInterlocuteur', ecart: 'echelon', op: '>=', value: 1 };
  const parLeGroupe = { kind: 'interlocuteur', groupes: ['noble'] };
  const deTest = (when: unknown, plus = {}) => ({ skill: { id: 'charme' }, difficulty: 'intermediaire', modificateurs: [{ when, mod: 10, label: 'sonde' }], ...plus });

  it('le Test déclare ce que sa Condition d’interlocuteur lit', () => {
    expect(messages(flowTestDeSceneSchema, deTest(parLEcart, { vsStatus: S('or', 1) }))).toEqual([]);
    expect(messages(flowTestDeSceneSchema, deTest(parLeGroupe, { vsGroups: ['noble'] }))).toEqual([]);
    expect(messages(flowTestDeSceneSchema, deTest({ kind: 'not', of: parLEcart }, { vsGroups: ['noble'] }))).toEqual([expect.stringContaining('`vsStatus`')]);
    expect(messages(flowTestDeSceneSchema, deTest(parLeGroupe, { vsStatus: S('or', 1) }))).toEqual([expect.stringContaining('`vsGroups`')]);
  });

  it('hors des modificateurs d’un Test, la Condition d’interlocuteur est refusée nommément', () => {
    const { modificateurs: _m, ...sans } = deTest(parLEcart, { vsStatus: S('or', 1) });
    expect(messages(flowTestDeSceneSchema, { ...sans, gate: parLEcart })).toEqual([expect.stringContaining('réservée')]);
    expect(messages(conditionSchema, parLeGroupe)).toEqual([expect.stringContaining('réservée')]);
  });

  it('un écart entre acteurs se compare à un nombre, et jamais sur la vue d’un seul acteur', () => {
    const sujet = { who: 'target', ecart: 'echelon' };
    expect(messages(conditionSchema, { kind: 'compare', subject: sujet, op: '>=', value: 1 })).toEqual([]);
    expect(messages(conditionSchema, { kind: 'compare', subject: sujet, op: '>=', value: { who: 'caster', field: 'advantage' } })).toEqual([expect.stringContaining('écart de Statut')]);
    expect(messages(conditionSurLaVue('Verrou'), { kind: 'compare', subject: sujet, op: '>=', value: 1 })).toEqual([expect.stringContaining('ecart')]);
  });
});
