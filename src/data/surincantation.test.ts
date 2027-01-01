import { describe, expect, it } from 'vitest';
import {
  effectiveRangeMetres, extraTargetCapacity, missileOvercastDamageBonus, overcastDurationParts, multiplicateurDeZone,
} from '../engine/overcast';
import { LIVRE_D_INCANTATION } from '../engine/catalogueIncantation.testkit';
import { catalogueDeTest } from './schemas/catalogue/catalogueDeTest.testkit';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { SURINCANTATION_CRB, SURINCANTATION_VDM } from './surincantation';

const PALIERS_VDM = [
  [1, 1, 1, 2, 1, 1],
  [2, 1, 2, 2, 1, 2],
  [3, 1, 3, 2, 2, 2],
  [5, 2, 4, 3, 2, 2],
  [8, 2, 5, 3, 2, 3],
  [13, 2, 6, 3, 2, 3],
  [21, 3, 7, 4, 3, 3],
] as const;
/** CRB 070 l.81-91 */
const PALIERS_CRB = [...PALIERS_VDM.slice(0, -1), [18, 3, 7, 4, 3, 3]] as const;
const lignes = (table: typeof SURINCANTATION_VDM) => table.map((r) => [r.seuil, r.targets, r.damage, r.range, r.zone, r.duration]);

describe('Tableaux de Surincantation livrés (VDM 10 l.207-215 ; CRB 070 l.81-91)', () => {
  it('conservent les sept paliers imprimés et leur provenance', () => {
    expect(lignes(SURINCANTATION_VDM)).toEqual(PALIERS_VDM);
    expect(lignes(SURINCANTATION_CRB)).toEqual(PALIERS_CRB);
    expect(catalogueDuProcessus()['surincantation.json'].map((t) => [t.id, t.source?.book, t.source?.page])).toEqual(expect.arrayContaining([
      ['surincantation', 'vents-de-la-magie', 23], ['surincantation-crb', 'core-rulebook-5e', 236],
    ]));
  });

  it.each([
    ['surincantation', { regles: { 'magie-vdm-incantation': true } }, PALIERS_VDM],
    ['surincantation-crb', { regles: {}, coeur: '5e' }, PALIERS_CRB],
  ] as const)('les cinq lecteurs appliquent la table « %s » à chaque seuil', (_table, composition, paliers) => {
    const cat = catalogueDeTest({ ...LIVRE_D_INCANTATION, ...composition, 'surincantation.json': catalogueDuProcessus()['surincantation.json'] });
    for (const [dr, cibles, degat, portee, zone, duree] of paliers) {
      expect(extraTargetCapacity('arcane', dr, 1, cat), `${dr} DR · cibles`).toBe(cibles);
      expect(missileOvercastDamageBonus('arcane', dr, cat), `${dr} DR · dégâts`).toBe(degat);
      expect(effectiveRangeMetres('arcane', 10, dr, cat), `${dr} DR · portée`).toBe(10 * portee);
      expect(multiplicateurDeZone('arcane', dr, cat), `${dr} DR · zone`).toBe(zone);
      expect(overcastDurationParts('arcane', dr, cat).mult, `${dr} DR · durée`).toBe(duree);
    }
  });
});
