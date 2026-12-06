import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { describe, it, expect } from 'vitest';
import {
  MOUNT_INCIDENTS, VEHICLE_PROBLEMS, encounterTable,
  rollMountIncident, rollVehicleProblem, rollEncounter,
  encounterDie, vehicleProblemDie, type RangeeDeVoyage,
} from './travelTables';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { schema as incidentsMontureSchema } from '../data/schemas/defs/incidents-monture';
import { schema as problemesVehiculeSchema } from '../data/schemas/defs/problemes-vehicule';
import { schema as rencontresSchema } from '../data/schemas/defs/rencontres-edoc';

/** Une table d100 bien formée couvre 1..100 de façon CONTIGUË (pas de trou ni de chevauchement). */
function expectContiguous(entries: RangeeDeVoyage[]) {
  const sorted = [...entries].sort((a, b) => a.min - b.min);
  expect(sorted[0].min).toBe(1);
  expect(sorted[sorted.length - 1].max).toBe(100);
  for (let i = 1; i < sorted.length; i++) expect(sorted[i].min).toBe(sorted[i - 1].max + 1);
  for (const e of entries) expect(e.id && e.label && e.desc).toBeTruthy();
}

describe('tables de voyage EDOC (data-driven, JSON)', () => {
  it('Incidents de monte : table d100 contiguë (EDOC 07 l.150-155)', () => {
    expectContiguous(MOUNT_INCIDENTS);
    expect(rollMountIncident(1).id).toBe('sangle-cassee');
    expect(rollMountIncident(40).id).toBe('sangle-cassee');
    expect(rollMountIncident(41).id).toBe('perte-d-un-fer');
    expect(rollMountIncident(86).id).toBe('boiteux');
    expect(rollMountIncident(99).id).toBe('patte-brisee');
    expect(rollMountIncident(100).id).toBe('patte-brisee');
  });

  it('Problèmes de véhicule : table d100 contiguë + Dégâts au véhicule (EDOC 07 l.259-264)', () => {
    expectContiguous(VEHICLE_PROBLEMS);
    expect(rollVehicleProblem(50).id).toBe('incontrolable');
    expect(rollVehicleProblem(51).id).toBe('endommage');
    expect(rollVehicleProblem(80).id).toBe('casse');
    expect(rollVehicleProblem(96).id).toBe('accident');
    // Le crochet véhicule-à-PV : Cassé inflige 1d10, Accident 2d10 ; Incontrôlable/Endommagé n'endommagent pas.
    expect(rollVehicleProblem(80).vehicleWounds).toEqual({ dice: { n: 1, sides: 10 } });
    expect(rollVehicleProblem(96).vehicleWounds).toEqual({ dice: { n: 2, sides: 10 } });
    expect(rollVehicleProblem(1).vehicleWounds).toBeNull();
    // Dégâts aux OCCUPANTS en GameOp : Cassé = 1 Blessure ignorant BE et PA (EDOC 07 l.259-264) ;
    // Accident = 2d10 modifiées par BE et PA, min 1 (verbatim EDOC 7). Mitigation DÉCLARÉE des deux côtés.
    expect(rollVehicleProblem(80).occupantOps).toEqual([{ op: 'wounds', amount: 1, ignoreTB: true, ignoreAP: true }]);
    expect(rollVehicleProblem(96).occupantOps).toEqual([{ op: 'wounds', amount: { dice: { n: 2, sides: 10 } }, ignoreTB: false, ignoreAP: false, min: 1 }]);
    expect(rollVehicleProblem(1).occupantOps).toBeUndefined();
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
