import { elanFixe } from './elan.testkit';
import { describe, it, expect } from 'vitest';
import { applyExposureFailure, fixerLEcheanceDExposition } from './exposure';
import { catalogueDExposition } from './expositionDeTest.testkit';
import { makeRNG } from './dice';
import { echuAHorloge, perteSansCritique } from './conditions';
import { regle } from '../data/schemas/catalogue/catalogue';
import type { Combatant } from './types';
import { blessuresDeBase, blessuresSurLeProfil } from './combattantDeTest.testkit';

const cat = catalogueDExposition();

function hero(): Combatant {
  return blessuresSurLeProfil({
    id: 'h1', label: 'Transi', camp: 'groupe',
    characteristics: { 'capacite-de-combat': 30, 'capacite-de-tir': 30, force: 30, endurance: 30, initiative: 30, agilite: 30, dexterite: 30, intelligence: 30, 'force-mentale': 30, sociabilite: 30 },
    wounds: blessuresDeBase(12),
    advantage: elanFixe(0), conditions: [], weapons: [], armour: { tete: 0, brasG: 0, brasD: 0, corps: 0, jambeG: 0, jambeD: 0 },
    skills: [], talents: [], movement: 4,
  }) as Combatant;
}

describe('dissipation comptée depuis le dernier Test — politique de durée DÉCLARÉE sur l’effet (LDB 18 l.328/332)', () => {
  it('PARITÉ : les pénalités d’Exposition (froid ET chaleur) sont les SEULES à déclarer `expiresOnRespite`', () => {
    for (const kind of ['froid', 'chaleur'] as const) {
      const c = hero();
      applyExposureFailure(c, 1, makeRNG(1).int(1, 10), kind, 0, cat, perteSansCritique(cat));
      applyExposureFailure(c, 2, makeRNG(1).int(1, 10), kind, 0, cat, perteSansCritique(cat));
      const posed = c.activeEffects ?? [];
      expect(posed.length, kind).toBeGreaterThan(0);
      expect(posed.every((e) => e.expiresOnRespite === true), kind).toBe(true);
    }
  });

  const heures = () => Number(regle('exposition-dissipation-heures', cat)) * 60;

  it('VERROU : toute pénalité que pose `applyExposureFailure` porte l’échéance de la minute de son Test', () => {
    for (const kind of ['froid', 'chaleur'] as const) {
      for (const rang of [1, 2]) {
        const c = hero();
        applyExposureFailure(c, rang, makeRNG(1).int(1, 10), kind, 5000, cat, perteSansCritique(cat));
        const posed = (c.activeEffects ?? []).filter((e) => e.expiresOnRespite);
        expect(posed.length, `${kind} ${rang}`).toBeGreaterThan(0);
        expect(posed.map((e) => e.duration), `${kind} ${rang}`).toEqual(posed.map(() => ({ scale: 'clock', until: 5000 + heures() + 1 })));
      }
    }
  });

  it('le Test fixe une échéance unique : les pénalités tiennent N heures pile, tombent passé N heures', () => {
    const c = hero();
    applyExposureFailure(c, 1, makeRNG(1).int(1, 10), 'froid', 5000, cat, perteSansCritique(cat));
    expect(c.activeEffects!.some(echuAHorloge(5000 + heures()))).toBe(false);
    expect(c.activeEffects!.every(echuAHorloge(5000 + heures() + 1))).toBe(true);
  });

  it('un Test suivant refixe d’un bloc l’échéance de toutes, celles qu’il pose comprises', () => {
    const c = hero();
    applyExposureFailure(c, 1, makeRNG(1).int(1, 10), 'froid', 5000, cat, perteSansCritique(cat));
    applyExposureFailure(c, 2, makeRNG(1).int(1, 10), 'froid', 7000, cat, perteSansCritique(cat));
    expect(new Set(c.activeEffects!.map((e) => JSON.stringify(e.duration))).size).toBe(1);
    expect(c.activeEffects!.some(echuAHorloge(7000 + heures()))).toBe(false);
    expect(c.activeEffects!.every(echuAHorloge(7000 + heures() + 1))).toBe(true);
  });

  it('un effet permanent qui ne la déclare PAS reste permanent', () => {
    const c = hero();
    c.activeEffects = [{ label: 'Bénédiction', bonus: 10, characteristic: 'force', duration: { scale: 'permanent' } }];
    fixerLEcheanceDExposition(c, 5000, cat);
    expect(c.activeEffects[0].duration).toEqual({ scale: 'permanent' });
  });
});
