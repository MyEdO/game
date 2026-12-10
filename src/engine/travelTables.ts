/** EDOC 07 l.150-174/259-264 */
import { deDeLaTableTiree, findTableEntry, type DeDeTable, type PorteurDeDe } from './tables';
import { type RangeeDe } from '../data/schemas/rangees';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';
import type * as incidentsDeMonte from '../data/schemas/defs/incidents-monture';
import type * as problemesDeVehicule from '../data/schemas/defs/problemes-vehicule';
import type { champsDeRangeeDeVoyage, sequelleDeMonteSchema } from '../data/schemas/grammaire/tablesDeVoyage';
import type { z } from 'zod';

/** Les champs communs d'une rangée de table de voyage (`champsDeRangeeDeVoyage`). */
export type RangeeDeVoyage = z.output<z.ZodObject<typeof champsDeRangeeDeVoyage>>;
/** Rangée des Incidents de monte. EDOC 07 l.150-174 */
export type IncidentDeMonte = RangeeDe<typeof incidentsDeMonte>;
/** Rangée des Problèmes de véhicule. EDOC 07 l.259-264 */
export type ProblemeDeVehicule = RangeeDe<typeof problemesDeVehicule>;
/** Séquelle d'un Incident de monte, lue par `engine/mountTravel.ts`. EDOC 07 l.157-174 */
export type MountIncidentEffects = z.output<typeof sequelleDeMonteSchema>;

/** Dé AUTHORÉ des Incidents de monte (`incidents-monture.json`, `die`), lu VIVANT à l'appel. */
export const mountIncidentDie = (cat: Catalogue = catalogueDuProcessus()): DeDeTable => deDeLaTableTiree(incidentsDeMonteDe(cat));
/** Dé AUTHORÉ des Problèmes de véhicule (`problemes-vehicule.json`, `die`), lu VIVANT à l'appel. */
export const vehicleProblemDie = (cat: Catalogue = catalogueDuProcessus()): DeDeTable => deDeLaTableTiree(problemesDeVehiculeDe(cat));

const incidentsDeMonteDe = (cat: Catalogue) => {
  const document: PorteurDeDe & { readonly entries: IncidentDeMonte[] } = cat['incidents-monture.json'];
  return garanti(document, 'incidents-monture.json', 'document incidents-monture.json');
};

const problemesDeVehiculeDe = (cat: Catalogue) => {
  const document: PorteurDeDe & { readonly entries: ProblemeDeVehicule[] } = cat['problemes-vehicule.json'];
  return garanti(document, 'problemes-vehicule.json', 'document problemes-vehicule.json');
};

/** EDOC 07 l.150-174 */
export function rollMountIncident(roll: number, cat: Catalogue = catalogueDuProcessus()): IncidentDeMonte {
  return findTableEntry(incidentsDeMonteDe(cat).entries, roll);
}
/** SÉQUELLE déclarée par l'Incident de monte d'id `injuryId` (l'état persistant `mountInjury` d'une
 *  Possession EST l'id de son incident) — lookup par id STABLE, jamais un branchement. */
export function mountIncidentEffects(injuryId: string | undefined, cat: Catalogue = catalogueDuProcessus()): MountIncidentEffects | undefined {
  return entreeDe('incidentsMonture', injuryId, cat)?.mount;
}
export function rollVehicleProblem(roll: number, cat: Catalogue = catalogueDuProcessus()): ProblemeDeVehicule {
  return findTableEntry(problemesDeVehiculeDe(cat).entries, roll);
}
