import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { describe, it, expect } from 'vitest';
import {
  encounterTable, rollMountIncident, mountIncidentEffects, rollVehicleProblem, rollEncounter,
  encounterDie, mountIncidentDie, vehicleProblemDie,
} from './travelTables';

describe('tables de voyage EDOC (data-driven, JSON)', () => {
  it('Incidents de monte : la rangée tirée et sa séquelle suivent le catalogue reçu (EDOC 07 l.150-174)', () => {
    const cat = catalogueDeTest({
      'incidents-monture.json': {
        id: 'incidents-monte', type: 'incidents-monture', label: 'Incidents du témoin', die: { n: 1, sides: 20 },
        source: { book: 'ennemi-dans-l-ombre-compagnon', page: 26 },
        entries: [
          { id: 'faux-pas', label: 'Faux pas du témoin', desc: 'La bête du témoin trébuche.', min: 1, max: 12, mount: { ridingPenalty: -10 } },
          { id: 'boiterie', label: 'Boiterie du témoin', desc: 'La bête du témoin boite.', min: 13, max: 20, mount: { preventsMount: true } },
        ],
      },
    });
    expect(mountIncidentDie(cat)).toEqual({ n: 1, sides: 20 });
    expect([1, 12, 13, 20].map((jet) => rollMountIncident(jet, cat).id)).toEqual(['faux-pas', 'faux-pas', 'boiterie', 'boiterie']);
    expect(mountIncidentEffects('boiterie', cat)).toEqual({ preventsMount: true });
    expect(mountIncidentEffects(undefined, cat)).toBeUndefined();
  });

  it('le dé et la conséquence d’un problème suivent le catalogue de la partie', () => {
    const catalogueDuProbleme = (faces: number, blessures: number) => catalogueDeTest({
      'problemes-vehicule.json': {
        id: 'problemes-vehicule', type: 'problemes-vehicule', label: 'Problèmes de véhicule du témoin',
        die: { n: 1, sides: faces },
        source: { book: 'ennemi-dans-l-ombre-compagnon', page: 28 },
        entries: [{
          id: 'accident', label: 'Accident du témoin', desc: 'La roue du témoin se brise.',
          min: 1, max: faces, vehicleWounds: { dice: { n: blessures, sides: 10 } },
        }],
      },
    });
    const a = catalogueDuProbleme(10, 1);
    const b = catalogueDuProbleme(20, 2);
    for (const [cat, faces, blessures] of [[a, 10, 1], [b, 20, 2], [a, 10, 1]] as const) {
      expect(vehicleProblemDie(cat)).toEqual({ n: 1, sides: faces });
      expect(rollVehicleProblem(faces, cat).vehicleWounds).toEqual({ dice: { n: blessures, sides: 10 } });
    }
  });

  it('les lecteurs requis nomment le document de Rencontres absent', () => {
    const cat = catalogueDeTest({});
    expect(() => encounterDie(cat)).toThrow('rencontres-edoc.json');
    expect(() => encounterTable('fortuites', cat)).toThrow('rencontres-edoc.json');
    expect(() => rollEncounter('dangereuses', 1, cat)).toThrow('rencontres-edoc.json');
  });
});
