/**
 * Les dés de la Faim et de la Soif à la porte : ceux d'un Test raté la nuit comme ceux d'échecs imposés par l'aventure.
 * LDB 18 l.336-340 ; CRB 037 l.63-67
 */
import { describe, expect, it } from 'vitest';
import type { Combatant } from '../engine/types';
import { blessuresDeBase, combattantDeTest } from '../engine/combattantDeTest.testkit';
import { faitsDe } from '../engine/faits';
import { catalogueDuBanc, catalogueDuJeu5e, ouvrirLeBanc } from './banc.testkit';
import { applyEffects } from './effets/effets';
import { draineEtapes } from './cascade.testkit';
import { combatReduit, heroDuDuel } from './combatDeTest.testkit';
import { touchActors } from './combatOrParty';
import { testScene } from '../scenes/scene.testkit';

const heros = (pb: number, reste: Partial<Combatant> = {}): Combatant => combattantDeTest({ id: 'h', label: 'H', camp: 'groupe', fate: 0, wounds: blessuresDeBase(20, pb), characteristics: { endurance: 30 }, ...reste } as never);
const bancDe = (c: Combatant, catalogue = catalogueDuBanc()) => ouvrirLeBanc({ catalogue, cadence: 'manuel', desFixes: true, etat: { party: [c] } });
const h = (banc: ReturnType<typeof bancDe>) => banc.getState().party[0];
/** Impose `days` jours de `besoin` au groupe, chaque dé posé à son tour sur `des`, et rend les étapes jouées. */
const imposer = (banc: ReturnType<typeof bancDe>, besoin: 'faim' | 'soif', days: number, ...des: number[]) => {
  applyEffects(banc.getState, banc.setState, [{ type: besoin === 'faim' ? 'inflictHunger' : 'inflictThirst', jours: days, target: 'groupe' }]);
  return draineEtapes(banc.getState, 20, () => des.shift()!).map((e) => [e.kind, e.de?.spec]);
};
const D10 = { n: 1, sides: 10 };
const pertesMitigees = (banc: ReturnType<typeof bancDe>) => faitsDe(banc.getState().journal).flatMap((f) => (f.genre === 'blessures' && f.mitigation ? [f.valeur] : []));

describe('chaque échec après le premier ouvre son d10 (LDB 18 l.338, l.340)', () => {
  it('le premier échec imposé ne demande aucun dé', () => {
    const banc = bancDe(heros(20));
    expect(imposer(banc, 'soif', 1)).toEqual([]);
    expect(h(banc).thirst).toMatchObject({ days: 1, tests: 1, failures: 1 });
  });

  it('trois jours de soif imposés : deux dés, l’un après l’autre, le BE déduit de chacun', () => {
    const banc = bancDe(heros(20));
    expect(imposer(banc, 'soif', 3, 9, 6)).toEqual([['privationDe', D10], ['privationDe', D10]]);
    expect(h(banc).thirst).toMatchObject({ days: 3, tests: 3, failures: 3 });
    expect(pertesMitigees(banc), 'BE 3, puis 2 quand la soif a gagné l’Endurance').toEqual([-6, -4]);
  });

  it('en combat, le combattant encaisse son dé', () => {
    const banc = ouvrirLeBanc({ catalogue: catalogueDuBanc(), cadence: 'manuel', desFixes: true });
    const { H: [H] } = combatReduit(banc, testScene(), [heroDuDuel()], 1);
    Object.assign(H, { hunger: { days: 2, tests: 1, failures: 1 } });
    banc.setState(touchActors(banc.getState()));
    const pb = () => banc.getState().battle!.combatants.find((c) => c.id === H.id)!.wounds.current;
    const avant = pb();
    expect(imposer(banc, 'faim', 1, 5)).toEqual([['privationDe', D10]]);
    expect(pb()).toBeLessThan(avant);
    expect(banc.getState().battle!.combatants.find((c) => c.id === H.id)!.hunger).toMatchObject({ failures: 2 });
  });
});

describe('au cœur 5e, la chute à zéro de l’affamé a son propre dé (CRB 037 l.67)', () => {
  it('un d10 de Dégâts, puis un d10 d’Endurance perdue', () => {
    const banc = bancDe(heros(4), catalogueDuJeu5e());
    expect(imposer(banc, 'faim', 2, 9, 7)).toEqual([['privationDe', D10], ['privationDe', D10]]);
    expect([h(banc).wounds.current, h(banc).characteristics.endurance]).toEqual([0, 23]);
    expect(faitsDe(banc.getState().journal).filter((f) => f.genre === 'privation')).toEqual([
      expect.objectContaining({ besoin: 'faim', valeur: 1, desavantage: true }),
      expect.objectContaining({ besoin: 'faim', aggrave: true, desavantage: true }),
      expect.objectContaining({ besoin: 'faim', endurancePerdue: 7 }),
    ]);
  });

  it('sans chute à zéro, un seul dé ; à zéro par soif, le délai de mort sans second dé (CRB 037 l.65)', () => {
    const banc = bancDe(heros(20), catalogueDuJeu5e());
    expect(imposer(banc, 'faim', 2, 9)).toHaveLength(1);
    const assoiffe = bancDe(heros(4), catalogueDuJeu5e());
    expect(imposer(assoiffe, 'soif', 2, 9)).toHaveLength(1);
    expect(h(assoiffe).thirst?.joursAvantMort).toBe(3);
  });
});
