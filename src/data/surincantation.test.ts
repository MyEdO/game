import { describe, expect, it } from 'vitest';
import {
  effectiveRangeMetres, extraTargetCapacity, missileOvercastDamageBonus, overcastDurationParts, zoneDiameterMultiplier,
} from '../engine/overcast';
import { LIVRE_D_INCANTATION } from '../engine/catalogueIncantation.testkit';
import { catalogueDeTest } from './schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { VDM_OVERCAST } from './surincantation';

const PALIERS = [
  [1, 1, 1, 2, 1, 1],
  [2, 1, 2, 2, 1, 2],
  [3, 1, 3, 2, 2, 2],
  [5, 2, 4, 3, 2, 2],
  [8, 2, 5, 3, 2, 3],
  [13, 2, 6, 3, 2, 3],
  [21, 3, 7, 4, 3, 3],
] as const;

describe('Tableau de Surincantation livré (VDM 02 l.207-215)', () => {
  it('conserve les sept paliers imprimés et leur provenance, dans la racine de composition', () => {
    const table = catalogueDuProcessus()['surincantation.json'];
    expect(table.entries).toBe(VDM_OVERCAST);
    expect(table.entries.map((r) => [r.seuil, r.targets, r.damage, r.range, r.zone, r.duration])).toEqual(PALIERS);
    expect(table.source).toMatchObject({ book: 'vents-de-la-magie', page: 23 });
    expect(table.source?.note).toMatch(/VDM 02 /);
  });

  it('les cinq lecteurs appliquent la donnée imprimée à chaque seuil', () => {
    const cat = catalogueDeTest({
      ...LIVRE_D_INCANTATION,
      regles: { 'magie-vdm-incantation': true },
      'surincantation.json': catalogueDuProcessus()['surincantation.json'],
    });
    for (const [dr, cibles, degat, portee, zone, duree] of PALIERS) {
      expect(extraTargetCapacity('arcane', dr, 1, cat), `${dr} DR · cibles`).toBe(cibles);
      expect(missileOvercastDamageBonus('arcane', dr, cat), `${dr} DR · dégâts`).toBe(degat);
      expect(effectiveRangeMetres('arcane', 10, dr, cat), `${dr} DR · portée`).toBe(10 * portee);
      expect(zoneDiameterMultiplier('arcane', dr, cat), `${dr} DR · zone`).toBe(zone);
      expect(overcastDurationParts('arcane', dr, cat).mult, `${dr} DR · durée`).toBe(duree);
    }
  });
});
