/** L'écart de Statut entre deux acteurs, et entre le testeur et l'interlocuteur d'un Test. LDB 08 l.9-11, l.57-83 */
import { describe, expect, it } from 'vitest';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { conditionSchema, conditionSurLaVue } from '../data/schemas/grammaire/mecanique/conditions';
import type { EcartDeStatut } from '../data/schemas/grammaire/valeurs/recolte';
import { flowTestDeSceneSchema } from '../data/schemas/grammaire/mecanique/tests';
import { buildActorView } from './actorView';
import { auStatut, testeur } from './auStatut.testkit';
import { evalCondition, type CompareOp } from './conditionsDuFlux';
import { type Condition, type FlowTest } from './flowCore';
import type { MondeEnLecture } from './factions';
import { ECHELONS_DE_STATUT, type Status, type StatusTier } from './money';
import { testValue, testValueParts } from './skills';
import type { Combatant } from './types';
import { catalogueAvec } from '../data/catalogueAvec.testkit';
import { idDeFixture } from '../data/idDeFixture.testkit';
import { gagesHebdo } from './gages';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import { actorStatus } from './social';

const S = (tier: Status['tier'], standing: number): Status => ({ tier, standing });
const BARBE = idDeFixture('talent', 'longue-barbe-du-banc');
const DEVANT_LES_NAINS = { op: 'statusMod', amount: 1, plancher: S('or', 1), groupes: ['nain'] } as const;
const NOBLESSES = { statut: idDeFixture('talent', 'noblesse-de-statut'), echelon: idDeFixture('talent', 'noblesse-d-echelon') } as const;
const noblesses = (['statut', 'echelon'] as const).map((mesure) => ({ id: NOBLESSES[mesure], type: 'talents', label: mesure, source: { book: 'guide-des-nains', page: 50 }, combat: { auDessusDesAutres: { mesure, sauf: ['noble'] } } }));
const cat = catalogueAvec({ 'talents.json': [...noblesses as never[], { id: BARBE, type: 'talents', label: 'Longue Barbe du banc', source: { book: 'guide-des-nains', page: 50 }, passive: [DEVANT_LES_NAINS] } as never] });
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
    const [c, autre] = [auStatut(de, cat), auStatut(avec, cat)];
    expect([entreActeurs(c, autre, 'echelon'), entreActeurs(c, autre, 'statut')]).toEqual([[echelon], [statut]]);
    expect([faceA(c, avec, 'echelon'), faceA(c, avec, 'statut')]).toEqual([[echelon], [statut]]);
  });

  it('un Statut inconnu, d’un côté ou de l’autre, rend toute comparaison fausse', () => {
    const c = auStatut(S('or', 1), cat);
    for (const op of ['==', '>=', '<='] as const) {
      expect(entreActeurs(testeur(), c, 'echelon', op)).toEqual([]);
      expect(entreActeurs(c, testeur(), 'echelon', op)).toEqual([]);
      expect(faceA(testeur(), S('or', 1), 'echelon', op)).toEqual([]);
      expect(faceA(c, undefined, 'echelon', op)).toEqual([]);
    }
  });

  it('avec le lieu, à l’Échelon seul ; fausse sans Échelon au lieu ou sans carrière', () => {
    const auLieu = (c: Combatant, echelon: StatusTier | undefined, value: number) => evalCondition(
      { kind: 'compare', subject: { who: 'target', ecartAvecLeLieu: 'echelon' }, op: '==', value },
      { flags: {}, gameTime: 0, target: buildActorView(c, cat), monde: { echelonDuLieu: echelon } as MondeEnLecture }, cat);
    const ecarts = (c: Combatant, echelon: StatusTier | undefined) => [-2, -1, 0, 1, 2].filter((n) => auLieu(c, echelon, n));
    expect(ECHELONS_DE_STATUT.map((tier) => ecarts(auStatut(S(tier, 3), cat), 'or'))).toEqual([[-2], [-1], [0]]);
    expect(ecarts(auStatut(S('or', 1), cat), 'bronze')).toEqual([2]);
    expect(ecarts(auStatut(S('or', 1), cat), undefined)).toEqual([]);
    expect(ecarts(testeur(), 'or')).toEqual([]);
  });

  it('« noble » se lit sur l’interlocuteur, jamais sur le testeur ; la ligne porte son nom', () => {
    const noble: Condition = { kind: 'interlocuteur', groupes: ['noble'] };
    const c = { ...testeur(), groups: ['noble'] };
    expect(joue(c, test(noble, { vsGroups: ['nain'] }))).toBe(false);
    expect(joue(testeur(), test(noble, { vsGroups: ['noble', 'nain'] }))).toBe(true);
    expect(testValueParts(testeur(), test(noble, { vsGroups: ['noble'] }), undefined, cat)).toMatchObject([{ label: 'sonde', value: 10 }]);
  });
});

describe('un Talent qui tient son porteur au-dessus de qui n’est pas des siens (LDB 10 l.824 ; CRB 021 l.440)', () => {
  const noble = (mesure: EcartDeStatut, tier: StatusTier): Combatant => ({ ...auStatut(S(tier, 1), cat), groups: ['noble'], talents: [{ talentId: NOBLESSES[mesure], times: 1 }] });
  const gueuxDOr = () => auStatut(S('or', 5), cat);

  it.each([['statut', 'bronze', [1], [-1]], ['echelon', 'or', [1], [-1]]] as const)('en %s, entre deux acteurs, dans les deux sens', (mesure, tier, dessus, dessous) => {
    expect(entreActeurs(noble(mesure, tier), gueuxDOr(), mesure)).toEqual(dessus);
    expect(entreActeurs(gueuxDOr(), noble(mesure, tier), mesure)).toEqual(dessous);
  });

  it('face à l’interlocuteur d’un Test, et pas s’il est noble', () => {
    expect(faceA(noble('statut', 'bronze'), S('or', 5), 'statut')).toEqual([1]);
    const faceAUnNoble = ecartLu((value) => joue(noble('statut', 'bronze'), test({ kind: 'ecartAvecLInterlocuteur', ecart: 'statut', op: '==', value }, { vsStatus: S('or', 5), vsGroups: ['noble'] })));
    expect(faceAUnNoble).toEqual([-1]);
  });

  it('entre nobles, les Statuts se comparent normalement', () => {
    const grand = { ...noble('statut', 'or') };
    expect([entreActeurs(noble('statut', 'bronze'), grand, 'statut'), entreActeurs(grand, noble('statut', 'bronze'), 'statut')]).toEqual([[-1], [1]]);
  });
});

describe('les refus au parse', () => {
  const messages = (schema: Parameters<typeof parserSousCatalogue>[0], v: unknown): string[] => parserSousCatalogue(schema, v, cat).error?.issues.map((i) => i.message) ?? [];
  const parLEcart = { kind: 'ecartAvecLInterlocuteur', ecart: 'echelon', op: '>=', value: 1 };
  const parLeGroupe = { kind: 'interlocuteur', groupes: ['noble'] };
  const deTest = (when: unknown, plus = {}) => ({ skill: { id: 'charme' }, difficulty: 'intermediaire', modificateurs: [{ when, mod: 10, label: 'sonde' }], ...plus });

  it('l’Échelon d’un interlocuteur exige son Statut, ses Groupes les leurs, les deux ensemble les deux (VDM 67 l.25)', () => {
    const [groupes, echelon] = [['noble'], 'or'];
    const manque = (when: object, plus = {}) => messages(flowTestDeSceneSchema, deTest({ kind: 'any', of: [when] }, plus)).flatMap((m) => /`(vs\w+)`/.exec(m)?.[1] ?? []);
    expect(manque({ kind: 'interlocuteur', echelon })).toEqual(['vsStatus']);
    expect(manque({ kind: 'interlocuteur', echelon }, { vsStatus: S('or', 1) })).toEqual([]);
    expect(manque({ kind: 'interlocuteur', groupes, echelon })).toEqual(['vsGroups', 'vsStatus']);
  });

  it('le Test déclare ce que sa Condition d’interlocuteur lit', () => {
    expect(messages(flowTestDeSceneSchema, deTest(parLEcart, { vsStatus: S('or', 1) }))).toEqual([]);
    expect(messages(flowTestDeSceneSchema, deTest(parLeGroupe, { vsGroups: ['noble'] }))).toEqual([]);
    expect(messages(flowTestDeSceneSchema, deTest({ kind: 'not', of: parLEcart }, { vsGroups: ['noble'] }))).toEqual([expect.stringContaining('`vsStatus`')]);
    expect(messages(flowTestDeSceneSchema, deTest(parLeGroupe, { vsStatus: S('or', 1) }))).toEqual([expect.stringContaining('`vsGroups`')]);
  });

  it('hors des modificateurs d’un Test, la Condition d’interlocuteur est refusée nommément', () => {
    const { modificateurs: _m, ...sans } = deTest(parLEcart, { vsStatus: S('or', 1) });
    expect(messages(flowTestDeSceneSchema, { ...sans, when: parLEcart })).toEqual([expect.stringContaining('réservée')]);
    expect(messages(conditionSchema, parLeGroupe)).toEqual([expect.stringContaining('réservée')]);
  });

  it('un écart entre acteurs se compare à un nombre, et jamais sur la vue d’un seul acteur', () => {
    const sujet = { who: 'target', ecart: 'echelon' };
    expect(messages(conditionSchema, { kind: 'compare', subject: sujet, op: '>=', value: 1 })).toEqual([]);
    expect(messages(conditionSchema, { kind: 'compare', subject: sujet, op: '>=', value: { who: 'caster', field: 'advantage' } })).toEqual([expect.stringContaining('écart de Statut')]);
    expect(messages(conditionSurLaVue('Verrou'), { kind: 'compare', subject: sujet, op: '>=', value: 1 })).toEqual([expect.stringContaining('ecart')]);
    expect(messages(conditionSurLaVue('Verrou'), { kind: 'compare', subject: { who: 'target', ecartAvecLeLieu: 'echelon' }, op: '==', value: 0 })).toEqual([expect.stringContaining('ecartAvecLeLieu')]);
  });
});

describe('un Statut devant un seul public (DPG 19 l.101)', () => {
  const nain = (c: Combatant): Combatant => ({ ...c, groups: ['nain'] });
  const poses: [string, (c: Combatant) => Combatant][] = [
    ['posé par une op', (c) => { applyOps(c, [structuredClone(DEVANT_LES_NAINS) as never], { auteurId: null, idNeuf: idsDeTest, label: 'Longue Barbe', catalogue: cat }); return c; }],
    ['passif d’un Talent', (c) => ({ ...c, talents: [{ talentId: BARBE, times: 1 }] })],
  ];

  describe.each(poses)('%s', (_, poser) => {
    it.each([
      [S('bronze', 3), S('or', 1)],
      [S('argent', 5), S('or', 1)],
      [S('or', 2), S('or', 3)],
    ])('%o devient %o devant un Nain, et lui seul', (tenu, devantUnNain) => {
      const c = poser(auStatut(tenu, cat));
      expect([actorStatus(c, cat, ['nain']), actorStatus(c, cat, ['humain']), actorStatus(c, cat)]).toEqual([devantUnNain, tenu, tenu]);
      expect(gagesHebdo(actorStatus(c, cat))).toEqual(gagesHebdo(tenu));
    });

    it('l’écart se lit devant chacun : interlocuteur d’un Test, acteur d’une comparaison, seuil de Statut', () => {
      const c = poser(auStatut(S('argent', 1), cat));
      const [autre, frere] = [auStatut(S('argent', 1), cat), nain(auStatut(S('argent', 1), cat))];
      expect([entreActeurs(c, autre, 'echelon'), entreActeurs(c, frere, 'echelon'), entreActeurs(frere, c, 'echelon')]).toEqual([[0], [1], [-1]]);
      const face = (when: Condition, vsGroups: NonNullable<FlowTest['vsGroups']>) => joue(c, test(when, { vsGroups, vsStatus: S('argent', 1) }));
      const auDessus: Condition = { kind: 'ecartAvecLInterlocuteur', ecart: 'echelon', op: '==', value: 1 };
      const estOr: Condition = { kind: 'status', atLeast: S('or', 1) };
      expect([auDessus, estOr].map((when) => [face(when, ['nain']), face(when, ['humain'])])).toEqual([[true, false], [true, false]]);
    });
  });

  it('un Échelon perdu se compte avant le plancher, et deux planchers rendent le plus haut', () => {
    const c = poses[1][1](auStatut(S('or', 2), cat));
    c.activeEffects = [...(c.activeEffects ?? []), { label: 'déchu', bonus: 0, duration: { scale: 'permanent' }, echelonMod: -1 }, { label: 'fêté', bonus: 0, duration: { scale: 'permanent' }, passive: [{ op: 'statusMod', amount: 0, plancher: S('argent', 1) }] }];
    expect([actorStatus(c, cat, ['nain']), actorStatus(c, cat)]).toEqual([S('or', 1), S('argent', 2)]);
  });
});
