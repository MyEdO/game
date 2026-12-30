/** Ce qu'un corps aperçoit d'un autre (`apercoit`, `reperagesOuverts`). LDB 48 l.625-637 ; VDM 04 l.447 ; VDM 08 l.259-272 ; VDM 12 l.554 */
import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { combattantDeTest } from './combattantDeTest.testkit';
import { peutPrendrePourCible } from './conditions';
import { idsDeTest } from './idsDeTest.testkit';
import { applyOps } from './ops';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { apercoit, reperagesOuverts } from './perception';
import type { Combatant } from './types';

const cat = catalogueDuProcessus();
const sous = (c: Combatant, ...ops: GameOp[]): Combatant => {
  applyOps(c, ops, { idNeuf: idsDeTest, auteurId: null, label: 'effet de fixture', source: { kind: 'sort', id: 'alerte' }, defaultDurationRounds: 5, drDIncantation: 2 });
  return c;
};
const heros = (id = 'h') => combattantDeTest({ id, camp: 'groupe' });
const ennemi = (id = 'e', champs: Partial<Combatant> = {}) => combattantDeTest({ id, camp: 'ennemis', ...champs });
const INVISIBLE: GameOp = { op: 'inapercu', forme: 'invisible' };
const LEURRE: GameOp = { op: 'inapercu', forme: 'leurre' };
const REPERAGE = { characteristic: 'intelligence', difficulty: 'complexe' } as const;
/** Son corps, l'adversaire à viser, et la vue nette que `observateur` a de `cible`. */
const vues = (observateur: Combatant, cible: Combatant) => (['corps', 'adversaire', 'net'] as const).map((comme) => apercoit(observateur, cible, cat, comme));

describe('op `inapercu`', () => {
  it('un corps que rien ne cache s’aperçoit', () => { expect(vues(ennemi(), heros())).toEqual([true, true, true]); });
  it('l’invisible n’est ni vu ni visable, sauf des siens et de lui-même', () => {
    const h = sous(heros(), INVISIBLE);
    expect(vues(ennemi(), h)).toEqual([false, false, false]);
    expect(peutPrendrePourCible(ennemi(), h, cat)).toBe(false);
    expect([vues(heros('allie'), h), vues(h, h)]).toEqual([[true, true, true], [true, true, true]]);
  });
  it('le leurre se voit sans être visé', () => { expect(vues(ennemi(), sous(heros(), LEURRE))).toEqual([true, false, false]); });
  it('un corps démasqué (op `revele`) s’aperçoit', () => { expect(vues(ennemi(), sous(heros(), INVISIBLE, LEURRE, { op: 'revele' }))).toEqual([true, true, true]); });
  it('une aura cache et démasque comme un effet', () => {
    const projete = (...ops: GameOp[]) => ops.map((op) => ({ op, kind: 'magique' })) as unknown as Combatant['passifsProjetes'];
    expect(vues(ennemi(), { ...heros(), passifsProjetes: projete(INVISIBLE) })).toEqual([false, false, false]);
    expect(vues(ennemi(), { ...sous(heros(), INVISIBLE), passifsProjetes: projete({ op: 'revele' }) })).toEqual([true, true, true]);
  });
});

describe('op `percer`', () => {
  it('perce ce qu’elle nomme, et lui seul', () => {
    expect(vues(sous(ennemi(), { op: 'percer', quoi: ['invisible'] }), sous(heros(), INVISIBLE))).toEqual([true, true, true]);
    expect(vues(sous(ennemi(), { op: 'percer', quoi: ['illusion', 'fumee'] }), sous(heros(), INVISIBLE))).toEqual([false, false, false]);
    expect(vues(sous(ennemi(), { op: 'percer', quoi: ['illusion'] }), sous(heros(), LEURRE))).toEqual([true, true, true]);
  });
  it('ne vaut que pour ses Groupes', () => {
    const h = heros();
    const perceur = (groupe: string) => sous(ennemi(), { op: 'percer', quoi: ['invisible'], groupes: [groupe] } as GameOp);
    expect([vues(perceur('demons-de-khorne'), sous(h, INVISIBLE))[0], vues(perceur('tout'), h)[0]]).toEqual([false, true]);
  });
  it('au prix d’un Test, elle ne perce qu’une fois le Test réussi', () => {
    const e = sous(ennemi(), { op: 'percer', quoi: ['invisible'], test: REPERAGE }), h = sous(heros(), INVISIBLE);
    expect(vues(e, h)).toEqual([false, false, false]);
    expect(reperagesOuverts(e, h, cat).map((r) => r.tests)).toEqual([[REPERAGE]]);
  });
});

describe('`ActiveEffect.repereePar`', () => {
  it('l’invisible repéré se vise sans se voir nettement, de son seul observateur', () => {
    const h = sous(heros(), { ...INVISIBLE, reperage: REPERAGE });
    const e = ennemi();
    const ouverts = reperagesOuverts(e, h, cat);
    expect(ouverts.map((r) => r.tests)).toEqual([[REPERAGE]]);
    expect(ouverts[0].effet!.drDIncantation).toBe(2);
    ouverts[0].effet!.repereePar = [e.id];
    expect(vues(e, h)).toEqual([true, true, false]);
    expect(vues(ennemi('autre'), h)).toEqual([false, false, false]);
    expect(reperagesOuverts(e, h, cat)).toEqual([]);
  });
  it('un leurre repéré se voit nettement', () => {
    const h = sous(heros(), LEURRE);
    h.activeEffects![0].repereePar = ['e'];
    expect(vues(ennemi(), h)).toEqual([true, true, true]);
  });
  it('deux sorts cachent encore tant que l’un des deux n’est pas percé', () => {
    const h = sous(sous(heros(), INVISIBLE), { ...INVISIBLE, reperage: REPERAGE });
    h.activeEffects![1].repereePar = ['e'];
    expect(vues(ennemi(), h)).toEqual([false, false, false]);
  });
  it('un Test réservé à un Talent ne s’ouvre qu’à qui le possède', () => {
    const h = sous(heros(), { ...INVISIBLE, reperage: { ...REPERAGE, talent: { id: 'seconde-vue' } } });
    const voyant = ennemi('v', { talents: [{ talentId: 'seconde-vue', times: 1 }] } as never);
    expect([ennemi(), voyant].map((o) => reperagesOuverts(o, h, cat)[0].tests.length)).toEqual([0, 1]);
  });
});
