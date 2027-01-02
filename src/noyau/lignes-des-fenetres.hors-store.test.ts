import { describe, it, expect, beforeEach } from 'vitest';
import { ouvrirLeBanc, type Banc } from './banc.testkit';
import { combattantDeTest, blessuresDeBase } from '../engine/combattantDeTest.testkit';
import { unarmedWeapon } from '../engine/items/mainsNues';
import type { Combatant, SkillInstance, Weapon } from '../engine/types';
import { bilanDuRound } from './enfoncerUnePorte';
import { degatsDEnfoncement } from '../engine/woundsCalc';
import { dureeDeChanson } from './shipCrew';
import { drFixe, verdictFixe } from '../engine/tests.testkit';
import type { BatchParticipant } from './pendings/cascade';
import { porteFrappee } from './porteAEnfoncer.testkit';

let banc: Banc;
beforeEach(() => { banc = ouvrirLeBanc(); });

const cc = (spec: string, advances: number) => ({ id: 'corps-a-corps', spec, characteristic: 'capacite-de-combat', advances } as SkillInstance);
const heros = (over: Partial<Combatant> = {}): Combatant => combattantDeTest({
  id: 'h', label: 'Gerhardt', camp: 'groupe', wounds: blessuresDeBase(12), fortune: 0, resilience: 0,
  characteristics: { 'capacite-de-combat': 40, 'capacite-de-tir': 40 } as Combatant['characteristics'],
  weapons: [unarmedWeapon()], ...over,
});

describe('Enfoncer une porte (EDO 80 l.11-17)', () => {
  it('le Test roulé est Corps à corps (Bagarre) : Escrime +20, Bagarre +0 → cible 40 (EDO 80 l.15)', () => {
    const h = heros({ skills: [cc('escrime', 20), cc('bagarre', 0)] });
    banc.setState({ battle: null, party: [h], pendingCascade: null, suspendedCascades: [], flags: {} } as never);
    banc.getState().enfoncerLaPorte({ label: 'Porte de la cave', doorBE: 4, doorB: 10, heroIds: [h.id] });
    banc.getState().jetLancer('cascadeEnBande', h.id);
    expect(porteFrappee(banc.getState())!.rangees[0].target).toBe(40);
  });

  const hache = (): Weapon => ({ ...unarmedWeapon(), unarmed: undefined, builtinId: undefined, qualities: [], uid: 'hache', label: 'Hache', subType: 'base', damage: { plusBF: true, flat: 4 } } as Weapon);

  it('avec une arme choisie, le Test suit sa Spécialisation : Base +10, Escrime +20 → cible 50 (EDO 80 l.15)', () => {
    const h = heros({ skills: [cc('base', 10), cc('escrime', 20)], weapons: [hache(), unarmedWeapon()] });
    banc.setState({ battle: null, party: [h], pendingCascade: null, suspendedCascades: [], flags: {} } as never);
    banc.getState().enfoncerLaPorte({ label: 'Porte', doorBE: 0, doorB: 10, heroIds: [h.id] });
    banc.getState().jetRegler('cascadeEnBande', 'arme', 'hache', h.id);
    banc.getState().jetLancer('cascadeEnBande', h.id);
    expect(porteFrappee(banc.getState())!.rangees[0].target).toBe(50);
  });

  it('dégâts : hache +BF+4, BF 4, DR 2 → 2 + ⌊8/2⌋ = 6 ; mains nues, DR 2, BF 4 → 6 ; BE retranché', () => {
    const h = heros({ characteristics: { force: 40 } as Combatant['characteristics'] });
    expect(degatsDEnfoncement(h, hache(), 2, 0, 99, banc.getState().catalogue)).toBe(6);
    expect(degatsDEnfoncement(h, undefined, 2, 0, 99, banc.getState().catalogue)).toBe(6);
    expect(degatsDEnfoncement(h, { ...hache(), damage: { plusBF: true, flat: 5 } } as Weapon, 2, 4, 99, banc.getState().catalogue)).toBe(2);
  });

  it('la porte cède quand la somme du Round atteint ses Blessures restantes, et tient sinon', () => {
    const h = heros({ characteristics: { force: 40 } as Combatant['characteristics'] });
    const porte = { doorBE: 4, doorB: 5, armes: {} };
    const coups = (...drs: number[]): BatchParticipant[] => drs.map((dr, i) => ({ id: `h${i}`, interactive: true, teste: { characteristic: 'force' }, base: 40, target: 40, difficulty: 'intermediaire', result: { roll: 10, target: 40, sl: drFixe(dr), success: verdictFixe(true) } }));
    expect(bilanDuRound(porte, coups(3, 2), () => h, banc.getState().catalogue)).toEqual({ degats: 5, reste: 0 });
    expect(bilanDuRound(porte, coups(3, 1), () => h, banc.getState().catalogue)).toEqual({ degats: 4, reste: 1 });
  });
});

describe('Chanson de marin (MDG 39 l.38)', () => {
  it('trois minutes plus le DR', () => {
    expect(dureeDeChanson(0)).toBe(3);
    expect(dureeDeChanson(4)).toBe(7);
  });
});
