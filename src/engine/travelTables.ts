/** EDOC 07 l.150-174/259-264 */
import { deDeLaTableTiree, type DeDeTable, type PorteurDeDe } from './tables';
import { type RangeeDe } from '../data/schemas/rangees';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { garanti } from '../lib/garanti';
import type * as incidentsDeMonte from '../data/schemas/defs/incidents-monture';
import type * as problemesDeVehicule from '../data/schemas/defs/problemes-vehicule';
import type { champsDeRangeeDeVoyage, sequelleDeMonteSchema } from '../data/schemas/grammaire/tablesDeVoyage';
import type { z } from 'zod';
import type { Allure } from './mountTravel';
import type { Possession } from './possession';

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

/** Ce que les séquelles d'une bête lisent d'elle : leurs ids et l'ordre de son maître. */
type BeteAuxSequelles = Pick<Extract<Possession, { nature: 'bete' }>, 'mountInjuries' | 'forcage'>;

/** Les Incidents de monte dont la bête `p` porte la séquelle, dans l'ordre où ils sont venus. EDOC 07 l.157-174 */
export const sequellesDeLaBete = (p: BeteAuxSequelles, cat: Catalogue = catalogueDuProcessus()): IncidentDeMonte[] =>
  (p.mountInjuries ?? []).flatMap((id) => entreeDe('incidentsMonture', id, cat) ?? []);

/** Ce que les séquelles de la bête `p` lui interdisent ensemble : un cavalier, une charge, plus que la moitié de la marche,
 *  plus que chacune des `allures` imposées. Une séquelle à prix ou à suite (`siForcee`) n'interdit rien à la bête forcée.
 *  EDOC 07 l.157-174 */
export function interditsDesSequelles(p: BeteAuxSequelles, cat: Catalogue = catalogueDuProcessus()): { cavalier: boolean; charge: boolean; moitieDeLaMarche: boolean; allures: Allure[] } {
  const pesent = sequellesDeLaBete(p, cat).flatMap(({ mount }) => (mount && !(p.forcage?.ordre && mount.siForcee) ? [mount] : []));
  return {
    cavalier: pesent.some((m) => m.preventsMount), charge: pesent.some((m) => m.preventsLoad),
    moitieDeLaMarche: pesent.some((m) => m.halfWalkPace), allures: pesent.flatMap((m) => m.forcedAllure ?? []),
  };
}
