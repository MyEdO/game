import { describe, expect, it } from 'vitest';
import { combattantDeTest } from './combattantDeTest.testkit';
import { idsDeTest } from './idsDeTest.testkit';
import { makeRNG } from './dice';
import { catalogueDesCritiquesHauts } from './catalogueDesCritiquesHauts.testkit';
import { activeCharTestDRParts, activeDRDuBras } from './porteeDUnTest';
import { stampCriticalEscalation } from './evolutionDesTraumas';
import { recoverDisabledLimb, recoverableTraumas, avecSequelles, type SequelleNeuve } from './trauma';
import { opsAuxDes } from './opsAuxDes.testkit';

const cat = catalogueDesCritiquesHauts('5e');

describe('Réduction directe du bras (CRB 038 l.142)', () => {
  it('propose immédiatement le Test puis ne pénalise que les Tests qui mobilisent le membre', () => {
    const c = combattantDeTest({});
    const rng = makeRNG(1);
    const poses: SequelleNeuve[] = [];
    stampCriticalEscalation(poses, { medicalAidGate: {
      label: 'Épaule', drCible: 6, disable: [{ op: 'maxWeaponHands', hands: 1 }],
      sansAidePrealable: true, recoveryPenalty: [{ op: 'testMod', amount: -1, unite: 'dr', duBras: true }],
    } }, 'brasG', c, [], undefined, cat);
    c.traumas = avecSequelles([], poses);
    expect(recoverableTraumas(c)).toHaveLength(1);
    const { penalty } = recoverDisabledLimb(c, recoverableTraumas(c)[0].uid);
    opsAuxDes(c, penalty, { catalogue: cat, auteurId: null, idNeuf: idsDeTest, now: 20, defaultUntilTime: 1460 }, rng);
    expect(c.activeEffects?.[c.activeEffects.length - 1]?.duration).toEqual({ scale: 'clock', until: 1460 });
    expect(activeCharTestDRParts(c, 'dexterite')).toHaveLength(0);
    expect(activeDRDuBras(c, { weaponHand: 'main' })).toHaveLength(0);
    expect(activeDRDuBras(c, { deuxMains: true })).toMatchObject([{ dr: -1 }]);
    expect(activeCharTestDRParts(c, 'dexterite', { weaponHand: 'secondaire' })).toMatchObject([{ dr: -1 }]);
    expect(activeCharTestDRParts(c, 'capacite-de-tir', { weaponHand: 'main' })).toHaveLength(0);
    expect(activeCharTestDRParts(c, 'capacite-de-tir', { weaponHand: 'main', deuxMains: true })).toMatchObject([{ dr: -1 }]);
  });
});
