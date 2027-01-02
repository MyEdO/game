import { describe, it, expect } from 'vitest';
import type { z } from 'zod';
import type { Characteristics, CharKey } from './types';
import type { MountIncidentEffects } from './travelTables';
import { charKeySchema } from '../data/schemas/grammaire/valeurs/profil';
import type { CreatureData } from '../data';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { RangeeDe } from '../data/schemas/rangees';
import { schema as creaturesSchema } from '../data/schemas/defs/creatures/creatures';
import { schema as activitiesSchema } from '../data/schemas/defs/regles/activities';
import type * as miscastDef from '../data/schemas/defs/magie/miscast';
import { schema as miscastSchema } from '../data/schemas/defs/magie/miscast';
import { schema as weatherSchema } from '../data/schemas/defs/voyage/weather';
import { schema as tablesSchema } from '../data/schemas/defs/regles/tables';
import { versDisque } from '../data/schemas/grammaire/prose';
import { parserSousCatalogue } from '../data/schemas/catalogue/references';
import { BIBLIOTHEQUE } from '../data/_racines-vivantes.generated';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { rangeesDeVoyage } from './travelTables.testkit';
import { saisonsDuCalendrierDeFixture } from './profilsDeVoyageDeTest.testkit';

/**
 * `CharKey` est une union FERMÉE de slugs (#311) : un token court (`CC`, `FM`…) ne compile pas en
 * valeur de Caractéristique, et la donnée JSON le refuse au chargement (`charKeySchema`). #2724
 */
describe('CharKey fermé — les tokens courts ne s’écrivent pas (#311, #2724)', () => {
  const base = { capacite: 0 } as unknown as Characteristics;

  it('le compilateur refuse les quatre formes', () => {
    // @ts-expect-error TS2353
    const cle: Characteristics = { ...base, CC: 40 };
    // @ts-expect-error TS2339
    const acces = base.FM;
    // @ts-expect-error TS7053
    const index = base['Soc'];
    // @ts-expect-error TS2322
    const champ: { characteristic: CharKey } = { characteristic: 'Ag' };
    expect([cle, acces, index, champ]).toHaveLength(4);
  });

  it('la donnée refuse le token court au chargement', () => {
    for (const court of ['CC', 'CT', 'F', 'E', 'I', 'Ag', 'Dex', 'Int', 'FM', 'Soc']) {
      expect(charKeySchema.safeParse(court).success, court).toBe(false);
    }
    expect(charKeySchema.safeParse('capacite-de-combat').success).toBe(true);
  });

  it('les champs de donnée typés le refusent aussi', () => {
    const profil: CreatureData['char'] = { 'capacite-de-combat': 40, M: 4, B: null };
    // @ts-expect-error TS2353
    const profilCourt: CreatureData['char'] = { CC: 40 };
    const test: NonNullable<RangeeDe<typeof miscastDef>['test']> = { test: { characteristic: 'force-mentale', difficulty: 'intermediaire' }, echec: [] };
    // @ts-expect-error TS2322
    const testCourt: NonNullable<RangeeDe<typeof miscastDef>['test']> = { test: { characteristic: 'FM', difficulty: 'intermediaire' }, echec: [] };
    const cavalier: NonNullable<MountIncidentEffects['riderTest']> = { test: { skill: { id: 'chevaucher' }, characteristic: 'agilite', difficulty: 'complexe' }, fallM: 2 };
    // @ts-expect-error TS2322
    const cavalierCourt: NonNullable<MountIncidentEffects['riderTest']> = { test: { skill: { id: 'chevaucher' }, characteristic: 'Ag', difficulty: 'complexe' }, fallM: 2 };
    const physique: Catalogue['weather.json']['physicalTestChars'][number] = 'agilite';
    // @ts-expect-error TS2322
    const physiqueCourt: Catalogue['weather.json']['physicalTestChars'][number] = 'Ag';
    expect([profil, profilCourt, test, testCourt, cavalier, cavalierCourt, physique, physiqueCourt]).toHaveLength(8);
  });
});

const SOURCE = { book: 'livre-de-base', page: 1 };

/** Une créature minimale ; `champs` y pose la clé de Caractéristique sous test. */
const creature = (champs: Record<string, unknown>) => [{
  id: 'creature-fixture', type: 'creatures', label: 'Créature fixture', titre: null, folder: null,
  char: {}, traits: [], optionals: [], skills: [], talents: [], trappings: [], spells: [], appearance: { species: 'humain' }, sansRecolte: 'Créature de banc.', source: SOURCE, ...champs,
}];

describe('les champs de donnée qui nomment une Caractéristique refusent le token court (#2724)', () => {
  const cas: { nom: string; schema: z.ZodType; fixture: (carac: string) => unknown }[] = [
    { nom: 'creatures.char', schema: creaturesSchema, fixture: (carac) => creature({ char: { [carac]: 30 } }) },
    { nom: 'creatures.optionals[].grant[].characteristic', schema: creaturesSchema,
      fixture: (carac) => creature({ optionals: [{ note: 'swap', label: 'Octroi fixture', remove: [], grant: [{ characteristic: carac, value: 15 }] }] }) },
    { nom: 'activities.resolution.test.characteristic', schema: activitiesSchema,
      fixture: (carac) => [{ id: 'activite-fixture', type: 'activities', label: 'Activité fixture', icon: 'navigation/repos', contexts: ['voyage'], resolution: { kind: 'test', test: { characteristic: carac, difficulty: 'intermediaire' }, reussite: { kind: 'sequence', etapes: [] }, echec: { kind: 'sequence', etapes: [] } }, source: SOURCE }] },
    { nom: 'miscast.entries[].test.test.characteristic', schema: miscastSchema,
      fixture: (carac) => (versDisque(BIBLIOTHEQUE['miscast.json']) as readonly { entries: readonly { id: string; min: number; max: number; label: string }[] }[]).map((table, t) => (t ? table : {
        ...table, entries: table.entries.map((r, i) => (i ? r : { id: r.id, min: r.min, max: r.max, label: r.label, test: { test: { characteristic: carac, difficulty: 'accessible' }, echec: [] } })),
      })) },
    { nom: 'weather.physicalTestChars', schema: weatherSchema,
      fixture: (carac) => ({ id: 'weather', type: 'weather', label: 'Météo fixture', saisons: saisonsDuCalendrierDeFixture([{ min: 1, max: null, temps: { id: 'beau' } }]), physicalTestChars: [carac], precipitations: [], visibilites: [], vents: [],
        conditions: [], temperatures: [] }) },
    { nom: 'tables.entries[].mount.riderTest.test.characteristic', schema: tablesSchema,
      fixture: (carac) => ([{ id: 'incidents-fixture', type: 'tables', kind: 'voyage', moment: 'monte', stake: { key: { dataset: 'voyage', kind: 'route-incident-de-monte' } }, label: 'Incidents fixture', die: { n: 1, sides: 100 }, source: SOURCE,
        entries: [{ min: 1, max: 100, id: 'incident-fixture', label: 'Incident fixture', descRef: rangeesDeVoyage('monte', catalogueDuProcessus())[0].descRef, ops: [],
          mount: { riderTest: { test: { skill: { id: 'chevaucher' }, characteristic: carac, difficulty: 'complexe' }, fallM: 2 } } }] }]) },
  ];

  for (const { nom, schema, fixture } of cas) {
    it(nom, () => {
      for (const carac of ['agilite', 'intelligence']) {
        const { success, error } = parserSousCatalogue(schema, fixture(carac), catalogueDuProcessus());
        expect(success, JSON.stringify(error?.issues)).toBe(true);
      }
      expect(parserSousCatalogue(schema, fixture('Int'), catalogueDuProcessus()).success).toBe(false);
    });
  }
});
