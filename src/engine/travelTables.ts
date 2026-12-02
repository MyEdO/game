/** EDOC 07 l.150-174/259-264 ; EDOC 08 l.182-233 */
import { deDeLaTableTiree, findTableEntry, type DeDeTable, type PorteurDeDe } from './tables';
import incidentsMonteJson from '../data/incidents-monture.json';
import problemesVehiculeJson from '../data/problemes-vehicule.json';
import { deDeTirageDe, rangeesDe } from '../data/schemas/rangees';
import type * as incidentsDeMonte from '../data/schemas/defs/incidents-monture';
import type * as problemesDeVehicule from '../data/schemas/defs/problemes-vehicule';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import type * as mecanique from '../data/schemas/grammaire/mecanique';
import type { z } from 'zod';

/** Entrée d'une table de voyage (EDOC 07, EDOC 08) : sa fourchette d100, et ses suites (`mount`, `stageOutcome`,
 *  `vehicleWounds`, `occupantOps`). */
export type TravelTableEntry = z.output<(typeof mecanique)['travelTableEntrySchema']>;
/** Suite MÉCANIQUE d'un Incident de MONTE (EDOC 07 l.157-174), lue par `engine/mountTravel.ts`. */
export type MountIncidentEffects = NonNullable<TravelTableEntry['mount']>;

/** Incidents de monte (EDOC 07 l.150-155). */
export const MOUNT_INCIDENTS: TravelTableEntry[] = rangeesDe<typeof incidentsDeMonte>(incidentsMonteJson);
/** Problèmes de véhicule (EDOC 07 l.259-264). */
export const VEHICLE_PROBLEMS: TravelTableEntry[] = rangeesDe<typeof problemesDeVehicule>(problemesVehiculeJson);

/** Dé AUTHORÉ des Incidents de monte (`incidents-monture.json`, `die`), lu VIVANT à l'appel. */
export const mountIncidentDie = (): DeDeTable => deDeTirageDe<typeof incidentsDeMonte>(incidentsMonteJson);
/** Dé AUTHORÉ des Problèmes de véhicule (`problemes-vehicule.json`, `die`), lu VIVANT à l'appel. */
export const vehicleProblemDie = (): DeDeTable => deDeTirageDe<typeof problemesDeVehicule>(problemesVehiculeJson);

export function rollMountIncident(roll: number): TravelTableEntry {
  return findTableEntry(MOUNT_INCIDENTS, roll);
}
/** SÉQUELLE déclarée par l'Incident de monte d'id `injuryId` (l'état persistant `mountInjury` d'une
 *  Possession EST l'id de son incident) — lookup par id STABLE, jamais un branchement. */
export function mountIncidentEffects(injuryId: string | undefined): MountIncidentEffects | undefined {
  return injuryId ? MOUNT_INCIDENTS.find((e) => e.id === injuryId)?.mount : undefined;
}
export function rollVehicleProblem(roll: number): TravelTableEntry {
  return findTableEntry(VEHICLE_PROBLEMS, roll);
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
