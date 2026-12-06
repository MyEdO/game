/** EDOC 07 l.150-174/259-264 ; EDOC 08 l.182-233 */
import { deDeLaTableTiree, findTableEntry, type DeDeTable, type PorteurDeDe } from './tables';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';
import type * as mecanique from '../data/schemas/grammaire/mecanique';
import type { z } from 'zod';

/** Entrée d'une table de voyage (EDOC 07, EDOC 08) : sa fourchette d100, et ses suites (`mount`, `stageOutcome`,
 *  `vehicleWounds`, `occupantOps`). */
export type TravelTableEntry = z.output<(typeof mecanique)['travelTableEntrySchema']>;
/** Suite MÉCANIQUE d'un Incident de MONTE (EDOC 07 l.157-174), lue par `engine/mountTravel.ts`. */
export type MountIncidentEffects = NonNullable<TravelTableEntry['mount']>;

/** Dé AUTHORÉ des Incidents de monte (`incidents-monture.json`, `die`), lu VIVANT à l'appel. */
export const mountIncidentDie = (cat: Catalogue = catalogueDuProcessus()): DeDeTable => deDeLaTableTiree(incidentsDeMonteDe(cat));
/** Dé AUTHORÉ des Problèmes de véhicule (`problemes-vehicule.json`, `die`), lu VIVANT à l'appel. */
export const vehicleProblemDie = (cat: Catalogue = catalogueDuProcessus()): DeDeTable => deDeLaTableTiree(problemesDeVehiculeDe(cat));

const incidentsDeMonteDe = (cat: Catalogue) => {
  const document: PorteurDeDe & { readonly entries: TravelTableEntry[] } = cat['incidents-monture.json'];
  return garanti(document, 'incidents-monture.json', 'document incidents-monture.json');
};

const problemesDeVehiculeDe = (cat: Catalogue) => {
  const document: PorteurDeDe & { readonly entries: TravelTableEntry[] } = cat['problemes-vehicule.json'];
  return garanti(document, 'problemes-vehicule.json', 'document problemes-vehicule.json');
};

/** EDOC 07 l.150-174 */
export function rollMountIncident(roll: number, cat: Catalogue = catalogueDuProcessus()): TravelTableEntry {
  return findTableEntry(incidentsDeMonteDe(cat).entries, roll);
}
/** SÉQUELLE déclarée par l'Incident de monte d'id `injuryId` (l'état persistant `mountInjury` d'une
 *  Possession EST l'id de son incident) — lookup par id STABLE, jamais un branchement. */
export function mountIncidentEffects(injuryId: string | undefined, cat: Catalogue = catalogueDuProcessus()): MountIncidentEffects | undefined {
  return entreeDe('incidentsMonture', injuryId, cat)?.mount;
}
export function rollVehicleProblem(roll: number, cat: Catalogue = catalogueDuProcessus()): TravelTableEntry {
  return findTableEntry(problemesDeVehiculeDe(cat).entries, roll);
}

/** EDOC 08 l.182-233 */
export type EncounterCategory = keyof Catalogue['rencontres-edoc.json']['tables'];

const rencontresDe = (cat: Catalogue) => {
  const document: PorteurDeDe & { readonly tables: Record<EncounterCategory, TravelTableEntry[]> } = cat['rencontres-edoc.json'];
  return garanti(document, 'rencontres-edoc.json', 'document rencontres-edoc.json');
};

/** EDOC 08 l.190-233 */
export const encounterDie = (cat: Catalogue): DeDeTable => deDeLaTableTiree(rencontresDe(cat));

/** EDOC 08 l.182-233 */
export function encounterTable(category: EncounterCategory, cat: Catalogue): TravelTableEntry[] {
  return rencontresDe(cat).tables[category];
}

/** EDOC 08 l.190-233 */
export function rollEncounter(category: EncounterCategory, roll: number, cat: Catalogue): TravelTableEntry {
  return findTableEntry(encounterTable(category, cat), roll);
}
