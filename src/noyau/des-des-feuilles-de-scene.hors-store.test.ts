/** #7587 : les dés d'une feuille de scène tombent à la porte des dés de monde ; la feuille ne se joue qu'à leur chute. */
import { describe, expect, it } from 'vitest';
import { avanceEtapeCascade, poseSurDeNonTombe } from './cascade.testkit';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { ecrireActeur } from './monde/combatants';
import { bourseBrass, withBourseMoney } from '../engine/bourse';
import { fromBrass } from '../engine/money';
import { MINUTES_PER_DAY } from '../engine/clock';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import { idsDeTest } from '../engine/idsDeTest.testkit';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';

const D10 = { dice: { n: 1, sides: 10 } };
const T0 = 8 * 60;

const decor = (): Banc => {
  const banc = ouvrirLeBanc({ etat: { party: ['a', 'b'].map((id) => combattantDeTest({ id, label: id.toUpperCase(), camp: 'groupe', xp: 0 })), gameTime: T0 } });
  banc.setState((s) => ecrireActeur(s, ['a', 'b'], (h) => withBourseMoney(h, fromBrass(100), idsDeTest)));
  return banc;
};
const jouer = (banc: Banc, effet: Partial<Extract<Effect, { type: 'ops' }>> & { ops: GameOp[] }) =>
  applyEffects(banc.getState, banc.setState, [{ type: 'ops', ...effet } as Effect]);
const enAttente = (banc: Banc) => (banc.getState().pendingCascade?.participants ?? []).filter((e) => e.de && !e.de.result).map((e) => ({ kind: e.kind, monde: e.worldOwner, spec: e.de!.spec }));
const poser = (banc: Banc, valeur: number) => avanceEtapeCascade(banc.getState, poseSurDeNonTombe(valeur));
const lus = <T,>(banc: Banc, lire: (h: ReturnType<Banc['getState']>['party'][number]) => T): T[] => banc.getState().party.map(lire);

describe('la durée tirée d’une feuille (`pendantJours`)', () => {
  it('attend son dé, puis court autant de jours chez chaque héros visé', () => {
    const banc = decor();
    jouer(banc, { on: 'groupe', pendantJours: D10, ops: [{ op: 'skillDRBonus', skill: { id: 'ragot' }, bonus: 2 }] });
    expect([enAttente(banc), lus(banc, (h) => h.activeEffects ?? [])]).toEqual([[{ kind: 'effetDe', monde: true, spec: D10.dice }], [[], []]]);
    expect(poser(banc, 4)).toBe('effetDe');
    expect(lus(banc, (h) => h.activeEffects?.map((e) => e.duration))).toEqual(['a', 'b'].map(() => [{ scale: 'clock', until: T0 + 4 * MINUTES_PER_DAY }]));
    expect(banc.getState().pendingCascade).toBeNull();
  });
});

describe('les dés d’une op du monde', () => {
  it('les PX tirés : un dé par héros visé, chacun crédité du sien', () => {
    const banc = decor();
    jouer(banc, { on: 'groupe', ops: [{ op: 'px', amount: D10 }] });
    expect([enAttente(banc).map((e) => [e.kind, e.spec]), lus(banc, (h) => h.xp)]).toEqual([[['operationsDuMondeDe', D10.dice], ['operationsDuMondeDe', D10.dice]], [0, 0]]);
    poser(banc, 3);
    poser(banc, 8);
    expect(lus(banc, (h) => h.xp)).toEqual([3, 8]);
  });

  it('l’argent tiré du groupe : un seul dé, versé une fois', () => {
    const banc = decor();
    jouer(banc, { ops: [{ op: 'money', montant: { brass: D10 }, groupe: true }] });
    expect(enAttente(banc)).toHaveLength(1);
    poser(banc, 7);
    expect(lus(banc, bourseBrass).reduce((n, x) => n + x, 0)).toBe(207);
    expect(banc.getState().pendingCascade).toBeNull();
  });

  it('la cotisation tirée d’une compagnie se prend sur ses bourses à la chute du dé, le groupe laissé entier', () => {
    const banc = decor();
    const [compagnie] = banc.getState().compagnies;
    const autre = combattantDeTest({ id: 'c', label: 'C', camp: 'groupe' });
    banc.setState((s) => ({ compagnies: [...s.compagnies, { ...compagnie, id: 'autre', label: 'Autre', reserve: [{ heros: withBourseMoney(autre, fromBrass(50), idsDeTest), lieu: null }] }] } as never));
    applyEffects(banc.getState, banc.setState, [{ type: 'ops', ops: [{ op: 'money', montant: { brass: { times: { of: D10, facteur: -1 } } }, groupe: true }] } as Effect], undefined, undefined, { heroId: 'c' });
    poser(banc, 6);
    const reserve = banc.getState().compagnies.find((c) => (c.id as string) === 'autre')!.reserve;
    expect([lus(banc, bourseBrass), reserve.map((r) => bourseBrass(r.heros))]).toEqual([[100, 100], [44]]);
  });
});
