/** La recharge d'un pouvoir d'objet : tant d'usages par période glissante, comptés sur l'exemplaire. ADE II 04 l.465-468 */
import { describe, expect, it } from 'vitest';
import { decharger, estCharge, rechargeA, rechargerPourLAventure, type PouvoirRechargeable } from './recharge';
import type { ItemInstance } from './types';

const HEURE = 60;
const pouvoir = (usages?: number, id = 'anneau'): PouvoirRechargeable => ({ src: { kind: 'objet', id }, recharge: { heures: 24, ...(usages ? { usages } : {}) } });
const neuf = (): Pick<ItemInstance, 'usagesDePouvoir'> => ({});

describe('recharge d’un pouvoir d’objet', () => {
  it('un usage, puis la période entière avant le suivant', () => {
    const it = neuf();
    expect(estCharge(it, pouvoir(), 0)).toBe(true);
    decharger(it, pouvoir(), 0);
    expect(estCharge(it, pouvoir(), 24 * HEURE - 1)).toBe(false);
    expect(estCharge(it, pouvoir(), 24 * HEURE)).toBe(true);
  });

  it('trois usages par période : chacun se récupère à son heure', () => {
    const it = neuf();
    for (const h of [0, 5, 10]) decharger(it, pouvoir(3), h * HEURE);
    expect(rechargeA(it, pouvoir(3), 11 * HEURE)).toBe(24 * HEURE);
    decharger(it, pouvoir(3), 24 * HEURE);
    expect(rechargeA(it, pouvoir(3), 24 * HEURE)).toBe(29 * HEURE);
  });

  it('deux pouvoirs d’un même exemplaire se comptent à part', () => {
    const it = neuf();
    decharger(it, pouvoir(), 0);
    expect(estCharge(it, pouvoir(undefined, 'autre'), 0)).toBe(true);
  });

  it('dépenser un pouvoir qui se recharge est une faute', () => {
    const it = neuf();
    decharger(it, pouvoir(), 0);
    expect(() => decharger(it, pouvoir(), 1)).toThrow();
  });

  it('par aventure : aucune heure ne le rend, seule la fin de l’aventure, qui laisse les périodes courir (DPG 34 l.219)', () => {
    const it = neuf();
    const parAventure: PouvoirRechargeable = { src: { kind: 'qualite', id: 'rune' }, recharge: { aventure: true, usages: 2 } };
    decharger(it, pouvoir(), 0);
    decharger(it, parAventure, 0);
    expect(estCharge(it, parAventure, 0)).toBe(true);
    decharger(it, parAventure, 0);
    expect(rechargeA(it, parAventure, 1e9)).toBe(Infinity);
    rechargerPourLAventure(it);
    expect([estCharge(it, parAventure, 0), estCharge(it, pouvoir(), 0)]).toEqual([true, false]);
  });
});
