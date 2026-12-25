import { describe, it, expect } from 'vitest';
import { cargoOverload, overloadMaxEnc, overloadHardCapPct } from './seaVoyage';

/**
 * SURCHARGE de la cale (MDG 12 l.72-77, Contenance) : paliers d'assiette au-delà de la Contenance —
 * >100 % : −1 M / −1 DR Manœuvre ; >120 % : −2 ; >140 % : −3 ; >150 % : « Impossible de prendre la mer ».
 */
describe('cargoOverload — paliers d’assiette (MDG 12 l.72-77)', () => {
  const CAP = 300;

  it('charge ≤ Contenance : aucun palier, aucun effet, navigable', () => {
    for (const enc of [0, 150, 300]) {
      const o = cargoOverload(enc, CAP, 'mer');
      expect(o.palierId).toBeNull();
      expect(o.mMod).toBe(0);
      expect(o.drDeManoeuvre).toBe(0);
      expect(o.canSail).toBe(true);
    }
  });

  it('> 100 % (seuil strict) → palier 1 : −1 M, −1 DR Manœuvre', () => {
    expect(cargoOverload(300, CAP, 'mer').palierId).toBeNull(); // exactement 100 % : PAS surchargé
    const o = cargoOverload(301, CAP, 'mer');
    expect(o.palierId).toBe('surcharge-1');
    expect(o.mMod).toBe(-1);
    expect(o.drDeManoeuvre).toBe(-1);
    expect(o.canSail).toBe(true);
  });

  it('> 120 % → palier 2 (−2) ; exactement 120 % reste palier 1', () => {
    expect(cargoOverload(360, CAP, 'mer').palierId).toBe('surcharge-1'); // 120 % pile
    const o = cargoOverload(361, CAP, 'mer');
    expect(o.palierId).toBe('surcharge-2');
    expect(o.mMod).toBe(-2);
    expect(o.drDeManoeuvre).toBe(-2);
  });

  it('> 140 % → palier 3 (−3)', () => {
    const o = cargoOverload(421, CAP, 'mer'); // 140,3 %
    expect(o.palierId).toBe('surcharge-3');
    expect(o.mMod).toBe(-3);
    expect(o.drDeManoeuvre).toBe(-3);
    expect(o.canSail).toBe(true);
  });

  it('> 150 % → « Impossible de prendre la mer » (canSail false), effets plafonnés à −3', () => {
    expect(cargoOverload(450, CAP, 'mer').canSail).toBe(true); // 150 % pile : encore navigable
    const o = cargoOverload(451, CAP, 'mer');
    expect(o.canSail).toBe(false);
    expect(o.mMod).toBe(-3); // reste au palier 3
    expect(o.ratioPct).toBe(150);
  });

  it('overloadMaxEnc = Contenance × plafond dur (150 %)', () => {
    expect(overloadHardCapPct('mer')).toBe(150);
    expect(overloadMaxEnc(CAP, 'mer')).toBe(450);
    expect(overloadMaxEnc(0, 'mer')).toBe(0);
  });

  it('Contenance nulle → aucun effet (pas de division par zéro)', () => {
    expect(cargoOverload(100, 0, 'mer')).toMatchObject({ palierId: null, mMod: 0, canSail: true });
  });
});

/** MSRC 07 l.182 */
describe('cargoOverload — bateau de rivière (MSRC 07 l.182)', () => {
  const CAP = 300;

  it('−1 DR par tranche pleine de 10 % au-dessus de la capacité, sans perte de Mouvement', () => {
    const drA = (pct: number) => {
      const { drDeManoeuvre, mMod, canSail } = cargoOverload(CAP * pct / 100, CAP, 'fleuve');
      return [drDeManoeuvre, mMod, canSail];
    };
    expect([100, 109, 110, 119, 120, 130, 140, 150].map(drA)).toEqual(
      [0, 0, -1, -1, -2, -3, -4, -5].map((dr) => [dr, 0, true]),
    );
    expect(drA(151)[2]).toBe(false);
  });
});
