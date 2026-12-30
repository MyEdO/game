/** Le héros que vise un Effet de scène, un seul résolveur pour tous (`herosVise`). MyEdO/game#5176 */
import { beforeEach, describe, expect, it } from 'vitest';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Flow } from '../data/schemas/defs-scenes/effets';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { applyEffects, refusDOuvrirLeFlow } from './effets/effets';

type EffetAuHeros = Extract<Flow, { kind: 'effet' }>['effet'];

const EFFETS: readonly [string, (heroId?: string) => EffetAuHeros][] = [
  ['ops', (heroId) => ({ type: 'ops', on: 'heros', heroId, ops: [{ op: 'wounds', amount: 1 }] })],
  ['giveTrapping', (heroId) => ({ type: 'giveTrapping', objet: { id: 'corde' }, heroId })],
  ['givePossession', (heroId) => ({ type: 'givePossession', nature: 'bete', possession: { id: 'mule', type: 'creature' }, heroId })],
  ['inflictTrauma', (heroId) => ({ type: 'inflictTrauma', trauma: { id: 'dechirure-jambe-mineure' }, localisation: 'jambeG', heroId })],
  ['inflictHunger', (heroId) => ({ type: 'inflictHunger', jours: 3, target: 'heros', heroId })],
];

describe('le héros visé par un Effet de scène', () => {
  let banc: Banc;
  const flowDe = (effet: EffetAuHeros): Flow => ({ kind: 'effet', effet });
  const heros = (id: string) => {
    const { party, possessions } = banc.getState();
    return JSON.stringify([party.find((h) => h.id === id), possessions.filter((p) => p.ownerId === id)]);
  };
  beforeEach(() => {
    banc = ouvrirLeBanc();
    banc.setState({ party: [combattantDeTest({ id: 'mort', camp: 'groupe', dead: true }), combattantDeTest({ id: 'vivant', camp: 'groupe' })] });
  });

  it.each(EFFETS)('%s sans héros nommé, le premier du groupe mort : le premier vivant', (_, effet) => {
    const avant = [heros('mort'), heros('vivant')];
    expect(refusDOuvrirLeFlow(banc.getState(), flowDe(effet()))).toBeNull();
    applyEffects(banc.getState, banc.setState, [effet()]);
    expect([heros('mort') === avant[0], heros('vivant') === avant[1]]).toEqual([true, false]);
  });

  it.each(EFFETS)('%s sur un héros nommé mort : aucune cible, refusé, et rien ne change', (_, effet) => {
    const avant = [heros('mort'), heros('vivant')];
    expect(refusDOuvrirLeFlow(banc.getState(), flowDe(effet('mort')))).toEqual({ motif: 'aucuneCible' });
    applyEffects(banc.getState, banc.setState, [effet('mort')]);
    expect([heros('mort'), heros('vivant')]).toEqual(avant);
  });
});
