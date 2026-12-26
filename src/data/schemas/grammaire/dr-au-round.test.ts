/** Une op rejouée chaque Round ne lit que le DR d'Incantation ; une traversée aussi ; une expiration, un filtre de cibles et une zone de scène n'en lisent aucun. VDM 10 l.518 ; LDB 46 l.101 ; #6277 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../catalogueDuProcessus';
import { parserSousCatalogue } from '../catalogue/references';
import { sceneEffectZoneSchema } from '../defs-scenes/scene';
import { validateDataset } from '../validate';

const ID = 'sort-de-la-fixture-6277';
const blesse = (amount: unknown, perSL?: object) => ({ op: 'wounds', amount, ...(perSL ? { perSL } : {}) });
const PAR_DR = { every: 1, amount: 1 };
const INCANTATION = { ...PAR_DR, de: 'incantation' };
const OPTION = { ...PAR_DR, de: 'option' };
const feuille = (op: object) => ({ kind: 'effet', effet: { type: 'ops', on: 'target', ops: [op] } });
const aLExpiration = (flow: object) => ({ op: 'atExpiry', flow });
const sousUnTest = (op: object) => ({ kind: 'test', test: { characteristic: 'endurance', difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] }, echec: feuille(op) });
const TEST_IMBRIQUE = aLExpiration(sousUnTest(blesse(1, PAR_DR)));
/** Un Flow que l'effet porte avec le DR d'Incantation. VDM 10 l.518 */
const declenche = (flow: object) => ({ op: 'effetsDeclenches', effects: [{ trigger: 'onTurnEnd', on: 'soi', flow }] });
const PALIER = { kind: 'slThreshold', op: '>=', value: 2 };
const PORTEURS = [
  ['perRound', 'target', (op: object) => ({ op: 'perRound', ops: [op] })],
  ['zone.perRound', 'caster', (op: object) => ({ op: 'zone', shape: 'disc', perRound: feuille(op) })],
] as const;

const document = (on: string, op: object, champs: object = {}) => [{
  id: ID, type: 'spells', label: 'S', ecole: 'sort', subType: null, family: 'arcane', cn: 0, range: null, target: null,
  duration: { kind: 'rounds', value: 2 }, desc: 'Prose de test.', source: { book: 'guide-frenchy', page: 1 },
  effects: { kind: 'effet', effet: { type: 'ops', on, ops: [op] } }, ...champs,
}];
const juger = (on: string, op: object, champs?: object) => validateDataset('spells.json', document(on, op, champs), catalogueDuProcessus());

describe.each(PORTEURS)('sous « %s » d’un Sort', (_nom, on, porter) => {
  const rapport = (op: object) => validateDataset('spells.json', document(on, porter(op)), catalogueDuProcessus());

  it.each([
    ['une échelle sans `de`', blesse(10, PAR_DR), 'de: incantation'],
    ['le terme « + DR » du Test', blesse({ sum: [10, { sl: true }] }), 'sl: incantation'],
    ['une échelle de l’option du Sort', blesse(10, { ...PAR_DR, de: 'option' }), 'de: incantation'],
  ])('refuse %s, l’entrée et la correction nommées', (_cas, op, correction) => {
    expect(rapport(op)).toContain(ID);
    expect(rapport(op)).toContain(`écrire « ${correction} »`);
  });

  it.each([['option', OPTION], ['incantation', INCANTATION]])('refuse « de: %s » à l’expiration, un Test l’y précédât-il', (_de, perSL) => {
    for (const op of [aLExpiration(sousUnTest(blesse(1, perSL))), aLExpiration(feuille(blesse(1, perSL)))]) expect(rapport(op)).toContain('écrire une valeur fixe');
  });

  it('un Flow déclenché lit le DR de l’Incantation, jamais celui de l’option', () => {
    for (const porter of [(op: object) => declenche(feuille(op)), (op: object) => declenche(sousUnTest(op))]) {
      expect(rapport(porter(blesse(1, INCANTATION)))).toBeNull();
      expect(rapport(porter(blesse(1, OPTION)))).toContain('écrire « de: incantation »');
    }
  });

  it.each([
    ['l’échelle et le terme d’Incantation', blesse({ sum: [10, { sl: 'incantation' }] }, INCANTATION)],
    ['l’échelle qui lit le DR d’un Test imbriqué', TEST_IMBRIQUE],
  ])('admet %s', (_cas, op) => {
    expect(rapport(op)).toBeNull();
  });
});

it('ce qu’une zone joue sur qui la voit lit le DR de l’Incantation et de l’option, jamais celui d’aucun Test (VDM 08 l.374)', () => {
  const vue = (perSL: object) => juger('caster', { op: 'zone', shape: 'disc', quiLaVoit: feuille(blesse(1, perSL)) });
  for (const perSL of [INCANTATION, OPTION]) expect(vue(perSL)).toBeNull();
  expect(vue(PAR_DR)).toContain('écrire « de: incantation »');
});

it('admet un État récurrent dont les pions se comptent à la pose', () => {
  expect(validateDataset('spells.json', document('target', { op: 'condition', id: { id: 'aveugle' }, perRound: true, valuePerSL: PAR_DR }), catalogueDuProcessus())).toBeNull();
});

const traversee = (op: object, champs: object = {}) => ({ op: 'zone', shape: 'disc', onCross: [op], ...champs });
const CROSS_TEST = { crossTest: { characteristic: 'agilite', difficulty: 'difficile' } };

describe('à l’expiration et à la traversée d’un Sort', () => {
  it.each([
    ['atExpiry, hors d’un Test', 'target', (perSL: object) => aLExpiration(feuille(blesse(1, perSL))), [PAR_DR, INCANTATION, OPTION], []],
    ['atExpiry, sous un Test', 'target', (perSL: object) => aLExpiration(sousUnTest(blesse(1, perSL))), [INCANTATION, OPTION], [PAR_DR]],
    ['onCross', 'caster', (perSL: object) => traversee(blesse(1, perSL)), [PAR_DR, OPTION], [INCANTATION]],
    ['onCross sous crossTest', 'caster', (perSL: object) => traversee(blesse(1, perSL), CROSS_TEST), [OPTION], [PAR_DR, INCANTATION]],
  ] as const)('%s ne lit que le DR d’un Test', (_cas, on, porter, refuses, admis) => {
    for (const perSL of refuses) expect(juger(on, porter(perSL))).toContain('aucun Test ne donne ce DR ici');
    for (const perSL of admis) expect(juger(on, porter(perSL))).toBeNull();
  });

  it('un palier sans Test est une lecture', () => {
    const si = (condition: object) => aLExpiration({ kind: 'si', condition, alors: feuille(blesse(1)) });
    expect(juger('target', si(PALIER))).toContain('aucun Test ne donne ce DR ici');
    expect(juger('target', si({ kind: 'relation', who: 'target', is: 'allie' }))).toBeNull();
  });

  it.each(['option', 'incantation'])('le filtre des cibles d’une Zone refuse un palier « de: %s »', (de) => {
    const zone = (affects: object) => ({ target: { kind: 'area', span: 'radius', meters: 2, affects } });
    expect(juger('target', blesse(1), zone({ ...PALIER, de }))).toContain('« affects »');
    expect(juger('target', blesse(1), zone(PALIER))).toBeNull();
  });
});

it.each([
  ['perSL', 'target', (every: number) => blesse(1, { every, amount: 1 })],
  ['lengthPerSL', 'caster', (every: number) => ({ op: 'zone', shape: 'wall', lengthMeters: 2, lengthPerSL: { every, formule: 2 } })],
  ['castWard.perSL', 'target', (every: number) => ({ op: 'castWard', radius: 4, mod: -20, perSL: { every, formule: 4 } })],
])('« %s » : l’intervalle est d’au moins 1 DR', (_champ, on, porter) => {
  expect(juger(on, porter(0))).toContain('› intervalle');
  expect(juger(on, porter(1))).toBeNull();
});

describe('zone de scène', () => {
  const zone = { id: 'z', label: 'Z', area: { kind: 'disc', cx: 1, cy: 1, radius: 1 } };
  const fautes = (champs: object) => parserSousCatalogue(sceneEffectZoneSchema, { ...zone, ...champs }, catalogueDuProcessus()).error?.issues.map((i) => i.message) ?? [];

  it.each(['onCross', 'perRound'])('%s refuse toute lecture d’un DR, celui de l’Incantation compris', (champ) => {
    for (const op of [blesse(1, PAR_DR), blesse(1, INCANTATION), blesse({ sl: true })]) {
      expect(fautes({ [champ]: [op] })).toEqual([expect.stringContaining('zone de scène « z »')]);
    }
    expect(fautes({ [champ]: [blesse(1)] })).toEqual([]);
  });

  it('la traversée gardée par un Test lit le DR de ce Test', () => {
    expect(fautes({ ...CROSS_TEST, onCross: [blesse(1, PAR_DR)] })).toEqual([]);
    for (const op of [blesse(1, INCANTATION), blesse(1, OPTION), blesse({ sl: 'incantation' })]) {
      expect(fautes({ ...CROSS_TEST, onCross: [op] })).toEqual([expect.stringContaining('zone de scène « z »')]);
    }
  });
});
