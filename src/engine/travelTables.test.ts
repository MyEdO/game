import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { describe, it, expect } from 'vitest';
import {
  encounterTable,
  rollMountIncident,
  mountIncidentEffects,
  rollVehicleProblem,
  rollEncounter,
  encounterDie,
  mountIncidentDie,
  vehicleProblemDie,
} from './travelTables';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { schema as incidentsMontureSchema } from '../data/schemas/defs/incidents-monture';
import { schema as problemesVehiculeSchema } from '../data/schemas/defs/problemes-vehicule';
import { schema as rencontresSchema } from '../data/schemas/defs/rencontres-edoc';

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

describe('chaque table de voyage a sa rangée (EDOC 07 l.150-174, l.259-264 ; EDOC 08 l.182-233)', () => {
  const SOURCE = { book: 'ennemi-dans-l-ombre-compagnon', page: 1 };
  const DE = { n: 1, sides: 100 };
  const rangee = (champs: object) => ({ min: 1, max: 100, id: 'rangee-fixture', label: 'Rangée fixture', desc: 'Fixture.', ...champs });
  const incidents = (champs: object) => ({ id: 'incidents-monture', type: 'incidents-monture', label: 'Incidents fixture', die: DE, source: SOURCE, entries: [rangee(champs)] });
  const problemes = (champs: object) => ({ id: 'problemes-vehicule', type: 'problemes-vehicule', label: 'Problèmes fixture', die: DE, source: SOURCE, entries: [rangee(champs)] });
  const rencontres = (champs: object) => ({ id: 'rencontres-edoc', type: 'rencontres-edoc', label: 'Rencontres fixture', die: DE, source: SOURCE,
    tables: { positives: [rangee(champs)], fortuites: [rangee({})], dangereuses: [rangee({})] } });
  const MOUNT = { mount: { preventsMount: true } };
  const VEHICULE = { vehicleWounds: { dice: { n: 1, sides: 10 } } };
  const cas = [
    { table: 'incidents-monture', schema: incidentsMontureSchema, document: incidents, propre: MOUNT, etrangers: [VEHICULE, { stageOutcome: 'fullRecovery' }] },
    { table: 'problemes-vehicule', schema: problemesVehiculeSchema, document: problemes, propre: VEHICULE, etrangers: [MOUNT, { stageOutcome: 'fullRecovery' }] },
    { table: 'rencontres-edoc', schema: rencontresSchema, document: rencontres, propre: { stageOutcome: 'fullRecovery' }, etrangers: [MOUNT, VEHICULE, { stageOutcome: 'skipStage' }] },
  ];

  for (const { table, schema, document, propre, etrangers } of cas) {
    it(`${table} : sa rangée admet ses champs et refuse ceux d’une autre table`, () => {
      const admis = parserSousCatalogue(schema, document(propre), catalogueDuProcessus());
      expect(admis.success, JSON.stringify(admis.error?.issues)).toBe(true);
      for (const etranger of etrangers) {
        expect(parserSousCatalogue(schema, document(etranger), catalogueDuProcessus()).success, JSON.stringify(etranger)).toBe(false);
      }
    });
  }
});
