import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { applyExposureFailure, expireOnRespite } from './exposure';
import { catalogueDExposition } from './expositionDeTest.testkit';
import { makeRNG } from './dice';
import { regle } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from './types';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';

const cat = catalogueDExposition();

function hero(): Combatant {
  return blessuresSurLeProfil({
    id: 'h1', label: 'Transi', kind: 'heros',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12),
    advantage: elanFixe(0), conditions: [], weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4,
  }) as Combatant;
}

describe('dissipation au répit — politique de durée DÉCLARÉE sur l’effet (LDB 18 l.330/334)', () => {
  it('PARITÉ : les pénalités d’Exposition (froid ET chaleur) sont les SEULES à déclarer `expiresOnRespite`', () => {
    for (const kind of ['froid', 'chaleur'] as const) {
      const c = hero();
      applyExposureFailure(c, 1, makeRNG(1), kind, cat);
      applyExposureFailure(c, 2, makeRNG(1), kind, cat);
      const posed = c.activeEffects ?? [];
      expect(posed.length, kind).toBeGreaterThan(0);
      expect(posed.every((e) => e.expiresOnRespite === true), kind).toBe(true);
    }
  });

  const echeance = (debut: number) => ({ scale: 'clock', until: debut + Number(regle('exposition-dissipation-heures', cat)) * 60 });

  it('un répit arme toutes les pénalités à la même échéance ; un répit suivant ne la repousse pas', () => {
    const c = hero();
    applyExposureFailure(c, 1, makeRNG(1), 'froid', cat);
    expect(c.activeEffects!.every((e) => e.duration.scale === 'permanent')).toBe(true);
    expireOnRespite(c, 5000, cat);
    expireOnRespite(c, 6000, cat);
    expect(c.activeEffects!.map((e) => e.duration)).toEqual(c.activeEffects!.map(() => echeance(5000)));
  });

  it('un Test d’Exposition remet toutes les pénalités sans échéance, et le répit suivant les arme d’un bloc', () => {
    const c = hero();
    applyExposureFailure(c, 1, makeRNG(1), 'froid', cat);
    expireOnRespite(c, 5000, cat);
    expireOnRespite(c, null, cat);
    applyExposureFailure(c, 2, makeRNG(1), 'froid', cat);
    expect(c.activeEffects!.map((e) => e.duration.scale)).toEqual(c.activeEffects!.map(() => 'permanent'));
    expireOnRespite(c, 7000, cat);
    expect(c.activeEffects!.map((e) => e.duration)).toEqual(c.activeEffects!.map(() => echeance(7000)));
  });

  it('un effet permanent qui ne la déclare PAS reste permanent', () => {
    const c = hero();
    c.activeEffects = [{ label: 'Bénédiction', bonus: 10, characteristic: 'force', duration: { scale: 'permanent' } }];
    expireOnRespite(c, 5000, cat);
    expireOnRespite(c, null, cat);
    expect(c.activeEffects[0].duration).toEqual({ scale: 'permanent' });
  });
});
