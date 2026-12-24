/**
 * Aura à distance fixe, à Groupes, qui suspend un Trait ou change un Test : TNP 23 l.25-33, sur des Traits de fixture.
 */
import { describe, it, expect } from 'vitest';
import { ouvrirLeBanc, catalogueDuBanc } from './banc.testkit';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { actorIn } from './monde/combatants';
import { fireTriggers } from './triggeredEffects';
import { castTestTarget } from '../engine/magic';
import { testValue } from '../engine/skills';
import { elanFixe } from '../engine/elan.testkit';
import { desDuTest } from '../engine/dice.testkit';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import type { Combatant } from '../engine/types';

const documents = livreDe(catalogueDuBanc());
const source = { book: 'night-parade', page: 19 } as const;
const aura = (id: string, passive: object[], groupes?: string[]) => ({ id, type: 'traits', label: id, source, aura: { rangeMeters: 8, ...(groupes ? { groupes } : {}), passive } });
const CAT = catalogueDeTest({
  ...documents,
  'traits.json': [...(documents['traits.json'] ?? []),
    aura('vigueur-de-test', [{ op: 'traitSuspendu', trait: { id: 'instable' } }], ['mort-vivant']),
    aura('glas-de-test', [{ op: 'testMod', amount: 20, contexte: 'incantation', domains: ['necromancie'] }]),
    aura('brasero-de-test', [{ op: 'skillMod', skill: { id: 'savoir', spec: 'magie' }, mod: -20 }]),
  ] as never,
  'spells.json': [...(documents['spells.json'] ?? []), ...['necromancie', 'feu'].map((id) => ({ ...(documents['spells.json'] ?? []).find((x) => x.domainId?.id === id)!, id: `sort-de-test-${id}` }))] as never,
});

const porteur = (id: string, x: number, over: Partial<Combatant> = {}): Combatant =>
  combattantDeTest({ id, label: id, kind: 'ennemi', wounds: blessuresDeBase(8), pos: { x, y: 5 }, engagedWith: [], ...over });
/** Le combat écrit : la transition du jeu y projette les auras. */
const auCombat = (combattants: Combatant[]) => {
  const banc = ouvrirLeBanc({ catalogue: CAT });
  banc.setState({ scene: null, battle: { combatants: combattants, order: combattants.map((c) => c.id), turn: 0, round: 1, log: [], over: null } as never });
  return { banc, lu: (id: string) => actorIn(banc.getState(), id)! };
};
const necromant = (x: number): Combatant => porteur('n', x, {
  skills: [{ id: 'langue', spec: 'magick', characteristic: 'intelligence', advances: 10 }, { id: 'savoir', spec: 'magie', characteristic: 'intelligence', advances: 10 }] as never,
  talents: [{ talentId: 'magie-des-arcanes', spec: 'necromancie', times: 1 }] as never,
});

describe('Vigor Mortis (TNP 23 l.25)', () => {
  const finDeRound = (x: number, groups: string[]) => {
    const { banc, lu } = auCombat([
      porteur('charrette', 5, { traits: [{ id: 'vigueur-de-test' }, { id: 'instable' }] as never, groups: ['mort-vivant'] as never, engagedWith: ['h'] as never }),
      porteur('z', x, { traits: [{ id: 'instable' }] as never, groups: groups as never, engagedWith: ['h'] as never }),
      porteur('h', x + 1, { kind: 'heros', advantage: elanFixe(2), engagedWith: ['z', 'charrette'] as never }),
    ]);
    for (const id of ['z', 'charrette']) fireTriggers(banc.getState as never, lu(id), 'onRoundEnd', { rng: desDuTest });
    return { z: lu('z').wounds.current, charrette: lu('charrette').wounds.current };
  };
  it('un mort-vivant à 8 mètres n’est plus Instable ; la charrette le reste', () => {
    expect(finDeRound(9, ['mort-vivant'])).toEqual({ z: 8, charrette: 6 });
  });
  it('au-delà de 8 mètres, ou hors des morts-vivants, Instable joue', () => {
    expect(finDeRound(10, ['mort-vivant']).z).toBe(6);
    expect(finDeRound(9, ['demon']).z).toBe(6);
  });
});

describe('glas et brasero (TNP 23 l.27-33)', () => {
  const cible = (traits: string[], x: number, domaine: string) => {
    const { lu } = auCombat([...traits.map((id, i) => porteur(`c${i}`, 5, { traits: [{ id }] as never })), necromant(x)]);
    return castTestTarget(lu('n'), entreeDe('spells', `sort-de-test-${domaine}`, CAT)!, 'intermediaire', 0, CAT)!.valeur;
  };
  it('+20 aux seules incantations de Nécromancie, à 8 mètres', () => {
    const nue = cible([], 9, 'necromancie');
    expect(cible(['glas-de-test'], 9, 'necromancie')).toBe(nue + 20);
    expect(cible(['glas-de-test'], 10, 'necromancie')).toBe(nue);
    expect(cible(['glas-de-test'], 9, 'feu')).toBe(cible([], 9, 'feu'));
  });
  it('−20 au Savoir (Magie), une seule fois sous deux braseros', () => {
    const savoir = (n: number) => {
      const { lu } = auCombat([...Array.from({ length: n }, (_, i) => porteur(`c${i}`, 5, { traits: [{ id: 'brasero-de-test' }] as never })), necromant(9)]);
      return testValue(lu('n'), { skill: { id: 'savoir', spec: 'magie' } }, undefined, CAT);
    };
    expect([savoir(1), savoir(2)]).toEqual([savoir(0) - 20, savoir(0) - 20]);
  });
});
