/** Un Sort qui réanime des corps n'en lève pas plus qu'il n'en trouve dans son aire (`summon.corps`, `corpsALever`). LDB 50 l.90-94 */
import { describe, expect, it } from 'vitest';
import { chebyshev } from '../engine/grid';
import { itemFromTrappingById } from '../engine/items/gabarit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Combatant } from '../engine/types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import type { Banc } from './banc.testkit';
import type { SceneEntity } from './monde/scene';
import { opValue } from './monde/aiSpellValue';
import { corpsALever } from './summonFlow';
import { surincantationDuMoteur } from './combat/incantation';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { cat, jet, lancer, loin, lu, mage, ouvrir, pion, type Coeur } from './sortsJoues.testkit';

const SORT = 'reanimation';
const COEURS: Coeur[] = ['4e', '5e'];
const mort = (id: string, x: number, plus: Partial<Combatant> = {}): Combatant => pion(id, 'ennemis', x, { dead: true, ...plus });
const leves = (b: Banc): Combatant[] => b.getState().battle!.combatants.filter((c) => c.summon);
const places = (b: Banc): number[] => leves(b).map((c) => c.pos!.x).sort((a, z) => a - z);
/** Le mage, Bonus de Force Mentale 4, réanime à `dr` DR autour de x = 9, sur deux mètres. */
const reanimer = (b: Banc, dr: number, choix?: string): void => lancer(b, SORT, { centre: { x: 9, y: 5 }, rayon: 2, dr, ...(choix ? { choix } : {}) });

describe.each(COEURS)('Réanimation, cœur %s', (coeur) => {
  it('deux corps dans l’aire et un hors d’elle, pour huit appelés : deux zombies, à leurs places ; relancé, aucun de plus', () => {
    const dague = { ...itemFromTrappingById('dague', idsDeTest)!, uid: 'dague' };
    const b = ouvrir(coeur, [mage(), mort('a', 8, { items: [dague] }), mort('b', 10), mort('hors', 14), loin()]);
    reanimer(b, 4);
    expect([places(b), leves(b).map((c) => c.creatureId)]).toEqual([[8, 10], ['zombie', 'zombie']]);
    reanimer(b, 4);
    expect(places(b)).toEqual([8, 10]);
    expect([lu(b, 'a').items!.map((i) => i.uid), lu(b, 'hors').corpsPerdu]).toEqual([['dague'], undefined]);
  });
  it('plus de corps que d’appelés : le compte du Sort, les plus proches du centre, puis le reste au lancer suivant', () => {
    const b = ouvrir(coeur, [mage(), ...[7, 8, 9, 10, 11].map((x) => mort(`m${x}`, x)), loin()]);
    reanimer(b, 0);
    expect([leves(b).length, places(b).slice(1, 3)]).toEqual([4, expect.arrayContaining([9])]);
    reanimer(b, 0);
    expect(places(b)).toEqual([7, 8, 9, 10, 11]);
  });
  it('aucun corps : aucun zombie, et le journal le dit', () => {
    const b = ouvrir(coeur, [mage(), mort('hors', 14), loin()]);
    reanimer(b, 4);
    expect(leves(b)).toEqual([]);
    expect(JSON.stringify([b.getState().journal, b.getState().battle!.log])).toContain('invocationSansRenfort');
  });
  it('ni un vivant, ni un corps consacré contre la Nécromancie (LDB 42 l.110), ni un zombie retombé', () => {
    const b = ouvrir(coeur, [mage(), pion('debout', 'ennemis', 8), mort('consacre', 9, { corpsConsacre: ['necromancie'] }), mort('retombe', 10, { summon: { byId: 'mage' } }), loin()]);
    reanimer(b, 4);
    expect(leves(b).map((c) => c.id)).toEqual(['retombe']);
  });
  const decor = (id: string, ref: string, x: number, plus: Partial<SceneEntity> = {}) => ({ id, kind: 'prop', decor: { id: ref }, pos: { x, y: 5 }, ...plus }) as unknown as SceneEntity;
  it('un décor de cadavre se lève une fois, à sa place ; un autre décor, jamais', () => {
    const b = ouvrir(coeur, [mage(), loin()], true, { entities: [decor('gisant', 'cadavre', 9), decor('caisse', 'caisse', 8)] });
    reanimer(b, 4);
    reanimer(b, 4);
    expect(leves(b).map((c) => [c.pos!.x, c.pos!.y])).toEqual([[9, 5]]);
  });
  it('des squelettes ne se lèvent que d’ossements, ni d’un mort ni d’un cadavre ; des zombies, jamais d’ossements', () => {
    const debout = (choix: string) => {
      const b = ouvrir(coeur, [mage(), mort('a', 8), loin()], true, { entities: [decor('os', 'ossements', 9), decor('etude', 'squelette-d-etude', 10)] });
      reanimer(b, 4, choix);
      return leves(b).map((c) => c.creatureId);
    };
    expect([debout('squelettes'), debout('zombies')]).toEqual([['squelette', 'squelette'], ['zombie']]);
  });
  it('un cadavre qui se fouille se lève à côté de lui, sa case étant tenue, et garde sa fouille', () => {
    const usable = { actions: [{ id: 'fouiller', unique: true, flow: { kind: 'sequence', etapes: [] } }] } as unknown as SceneEntity['usable'];
    const b = ouvrir(coeur, [mage(), loin()], true, { entities: [decor('gisant', 'cadavre', 9, { usable })] });
    reanimer(b, 4);
    expect(leves(b).map((c) => chebyshev(c.pos!, { x: 9, y: 5 }))).toEqual([1]);
    expect(b.getState().scene!.entities.find((e) => e.id === 'gisant')?.usable).toEqual(usable);
  });
});

describe('l’IA compte les corps', () => {
  const op = { op: 'summon', creature: { id: 'zombie' }, count: 4, camp: 'lanceur', corps: ['cadavre'] } as unknown as Extract<GameOp, { op: 'summon' }>;
  it('l’invocation vaut par corps, et rien sans corps', () => {
    const b = ouvrir('4e', [mage(), mort('a', 5), mort('hors', 14), loin()]);
    const qui = lu(b, 'mage');
    const vaut = (corps?: number) => opValue(op, qui, qui, { refEnemy: lu(b, 'loin'), horizon: 3, catalogue: cat(b), ...(corps === undefined ? {} : { corps: new Map([['cadavre', corps]]) }) });
    expect([vaut(0), vaut(2) * 2]).toEqual([0, vaut()]);
    expect(corpsALever(b.getState, qui, op, { spellId: SORT }).map((c) => c.id)).toEqual(['a']);
  });
  it('la Surincantation ne paie pas un appel de plus que les corps à relever', () => {
    const prises = (morts: number) => {
      const b = ouvrir('5e', [mage({ camp: 'ennemis', aiControlled: true }), ...Array.from({ length: morts }, (_, i) => mort(`m${i}`, 4 + (i % 3), { pos: { x: 4 + (i % 3), y: 4 + Math.floor(i / 3) } })), pion('cible', 'groupe', 20)]);
      const pc = { casterId: 'mage', targetId: 'mage', spellId: SORT } as Parameters<typeof surincantationDuMoteur>[1];
      return surincantationDuMoteur(b.getState(), pc, lu(b, 'mage'), entreeDe('spells', SORT, cat(b))!, { ...jet(4) }, undefined).optionsDeSurincantation?.length ?? 0;
    };
    expect([prises(1), prises(9) > 0]).toEqual([0, true]);
  });
});
