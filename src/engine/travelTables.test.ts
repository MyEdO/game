import { catalogueDeTest } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import { describe, it, expect } from 'vitest';
import {
  interditsDesSequelles,
  sequellesDeLaBete,
  mountIncidentDie,
  vehicleProblemDie,
} from './travelTables';
import { collectionDuCatalogue, entreeDe } from '../data/schemas/catalogue/catalogue';
import { findTableEntry } from './tables';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { schema as incidentsMontureSchema } from '../data/schemas/defs/voyage/incidents-monture';
import { schema as problemesVehiculeSchema } from '../data/schemas/defs/voyage/problemes-vehicule';

describe('tables de voyage EDOC (data-driven, JSON)', () => {
  it('Incidents de monte : la rangée tirée et sa séquelle suivent le catalogue reçu (EDOC 043 l.15-39)', () => {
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
    expect([1, 12, 13, 20].map((jet) => findTableEntry(collectionDuCatalogue('incidentsMonture', cat), jet).id)).toEqual(['faux-pas', 'faux-pas', 'boiterie', 'boiterie']);
    const portees = ['boiterie', 'faux-pas'] as never[];
    expect(sequellesDeLaBete({ mountInjuries: portees }, cat).map((i) => i.id)).toEqual(portees);
    expect(interditsDesSequelles({ mountInjuries: portees }, cat)).toEqual({ cavalier: true, charge: false, moitieDeLaMarche: false, allures: [] });
    expect(interditsDesSequelles({}, cat).cavalier).toBe(false);
  });

  it('le dé et la conséquence d’un problème suivent le catalogue de la partie', () => {
    const catalogueDuProbleme = (faces: number, blessures: number) => catalogueDeTest({
      'problemes-vehicule.json': {
        id: 'problemes-vehicule', type: 'problemes-vehicule', label: 'Problèmes de véhicule du témoin',
        die: { n: 1, sides: faces },
        source: { book: 'ennemi-dans-l-ombre-compagnon', page: 28 },
        entries: [{
          id: 'accident', label: 'Accident du témoin', desc: 'La roue du témoin se brise.',
          min: 1, max: faces, vehicleOps: [{ op: 'wounds', amount: { dice: { n: blessures, sides: 10 } } }],
        }],
      },
    });
    const a = catalogueDuProbleme(10, 1);
    const b = catalogueDuProbleme(20, 2);
    for (const [cat, faces, blessures] of [[a, 10, 1], [b, 20, 2], [a, 10, 1]] as const) {
      expect(vehicleProblemDie(cat)).toEqual({ n: 1, sides: faces });
      expect(entreeDe('problemesVehicule', 'accident', cat)?.vehicleOps).toEqual([{ op: 'wounds', amount: { dice: { n: blessures, sides: 10 } } }]);
    }
  });
});

describe('chaque table de voyage a sa rangée (EDOC 043 l.15-39, EDOC 044 l.78-83)', () => {
  const SOURCE = { book: 'ennemi-dans-l-ombre-compagnon', page: 1 };
  const DE = { n: 1, sides: 100 };
  const rangee = (champs: object) => ({ min: 1, max: 100, id: 'rangee-fixture', label: 'Rangée fixture', desc: 'Fixture.', ...champs });
  const incidents = (champs: object) => ({ id: 'incidents-monture', type: 'incidents-monture', label: 'Incidents fixture', die: DE, source: SOURCE, entries: [rangee(champs)] });
  const problemes = (champs: object) => ({ id: 'problemes-vehicule', type: 'problemes-vehicule', label: 'Problèmes fixture', die: DE, source: SOURCE, entries: [rangee(champs)] });
  const MOUNT = { mount: { preventsMount: true } };
  const VEHICULE = { vehicleOps: [{ op: 'wounds', amount: { dice: { n: 1, sides: 10 } } }] };
  const cas = [
    { table: 'incidents-monture', schema: incidentsMontureSchema, document: incidents, propre: MOUNT, etrangers: [VEHICULE] },
    { table: 'problemes-vehicule', schema: problemesVehiculeSchema, document: problemes, propre: VEHICULE, etrangers: [MOUNT] },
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

describe('un Problème de véhicule nomme la rangée qu’il devient (EDOC 044 l.87, l.103)', () => {
  const rangee = (id: string, min: number, max: number, champs: object = {}) => ({ id, min, max, label: id, desc: 'Fixture.', ...champs });
  const table = (...entries: object[]) => parserSousCatalogue(problemesVehiculeSchema, {
    id: 'problemes-vehicule', type: 'problemes-vehicule', label: 'Problèmes fixture', die: { n: 1, sides: 100 },
    source: { book: 'ennemi-dans-l-ombre-compagnon', page: 1 }, entries,
  }, catalogueDuProcessus()).success;

  it.each(['nonMaitrise', 'nonMaitriseAuPas', 'plusViteQueLaMarche'])('%s : une rangée finale de la table, ni une inconnue ni une qui renvoie ailleurs', (champ) => {
    expect(table(rangee('depart', 1, 50, { [champ]: 'finale' }), rangee('finale', 51, 100))).toBe(true);
    expect(table(rangee('depart', 1, 50, { [champ]: 'inconnue' }), rangee('finale', 51, 100))).toBe(false);
    expect(table(rangee('depart', 1, 50, { [champ]: 'relais' }), rangee('relais', 51, 90, { [champ]: 'finale' }), rangee('finale', 91, 100))).toBe(false);
  });
});
