/**
 * Coop — transport des RÈGLES MAISON et du CŒUR DE RÈGLES dans le snapshot (parité hôte/invité). Le snapshot réseau
 * n'a qu'un champ `data` opaque : les surcharges de `policy.ts` et le cœur de la partie voyagent sous des clés
 * réservées (`packHouseRules`/`unpackHouseRules`, pures). Sans ça, l'invité calculerait sur SES propres
 * surcharges localStorage et SON cœur, et divergerait de l'hôte. #6167
 */
import { describe, it, expect } from 'vitest';
import { packHouseRules, unpackHouseRules } from './save';

describe('coop — règles maison et cœur dans le snapshot (pack/unpack purs)', () => {
  it('pack joint les règles et le cœur sous leurs clés réservées, sans toucher au reste', () => {
    const data = { gameTime: 7, flags: { a: true } };
    const packed = packHouseRules(data, { 'test-x': true, 'p': 2 }, '5e');
    expect(packed).toMatchObject(data);
    expect(Object.keys(packed)).toHaveLength(Object.keys(data).length + 2);
  });

  it('unpack sépare l’état des règles et du cœur ET retire les clés réservées de `game`', () => {
    const { game, rules, coeur } = unpackHouseRules(packHouseRules({ gameTime: 7 }, { 'test-x': true }, '5e'));
    expect(game).toEqual({ gameTime: 7 }); // pas de pollution de GameState
    expect(rules).toEqual({ 'test-x': true });
    expect(coeur).toBe('5e');
  });

  it('un snapshot sans cœur, ou d’un cœur que `coeurSchema` refuse, est refusé', () => {
    expect(() => unpackHouseRules({ gameTime: 9 })).toThrow();
    expect(() => unpackHouseRules({ ...packHouseRules({ gameTime: 9 }, {}, '4e'), __coeur: '6e' })).toThrow();
  });

  it('round-trip : unpack(pack(data, rules, coeur)) restitue état, règles et cœur', () => {
    const data = { gameTime: 3, party: [{ id: 'h1' }] };
    const rules = { 'test-critiques-doubles': true };
    const { game, rules: out, coeur } = unpackHouseRules(packHouseRules(data, rules, '4e'));
    expect(game).toEqual(data);
    expect(out).toEqual(rules);
    expect(coeur).toBe('4e');
  });
});
