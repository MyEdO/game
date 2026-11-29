import apparencesJson from './apparences.json';
import trappingsJson from './trappings.json';
import siegeEnginesJson from './siege-engines.json';
import { indexParId, memoParVersion } from './versionDataset';
import type { TrappingData, TrappingResolver } from './schemas/trappings.types';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import * as coeur from './schemas/catalogue/apparences';
import { datasetDe, type EntreeDe } from './schemas/datasets';
import type * as apparencesDef from './schemas/defs/apparences';
import type * as trappingsDef from './schemas/defs/trappings';
import type * as siegeEnginesDef from './schemas/defs/siege-engines';

export type { TrappingResolver };

/** Catalogues et lecteurs partagés par le parse et la résolution d’apparence (#2948). */
export const trappings: TrappingData[] = datasetDe<typeof trappingsDef>(trappingsJson);
type SiegeEngineData = EntreeDe<typeof siegeEnginesDef>;
export const catalogueDesEngins: SiegeEngineData[] = datasetDe<typeof siegeEnginesDef>(siegeEnginesJson);
export const findSiegeEngineById = indexParId('siegeEngines', catalogueDesEngins);
export type ApparenceData = EntreeDe<typeof apparencesDef>;
export const apparences = datasetDe<typeof apparencesDef>(apparencesJson);
export const findTrappingById = indexParId('trappings', trappings);
/** Munitions qu’une arme nomme (`munitions`) : réservées aux armes qui les nomment (`chargeLArme`). #4360 */
export const munitionsReservees = memoParVersion(['trappings', 'siegeEngines'], () =>
  new Set([...trappings, ...catalogueDesEngins].flatMap((arme) => arme.munitions ?? [])));
export const findApparenceById = indexParId('apparences', apparences);

// Admission d'apparence (`schemas/catalogue/apparences`) sous `catalogueDuProcessus()` : fossile 3 (#5070).
export function candidatsDApparenceDObjet(trappingId?: string, id?: string, resolveTrapping: TrappingResolver = findTrappingById): string[] {
  return coeur.candidatsDApparenceDObjet(trappingId, id, resolveTrapping, catalogueDuProcessus());
}

export function apparencesAdmissiblesDObjet(objet: { trappingId?: string }, resolveTrapping: TrappingResolver = findTrappingById): ApparenceData[] {
  return coeur.apparencesAdmissiblesDObjet(objet, resolveTrapping, catalogueDuProcessus());
}

export function apparencesChoisissablesDObjet(trappingId: string | undefined, resolveTrapping: TrappingResolver = findTrappingById): ApparenceData[] {
  return coeur.apparencesChoisissablesDObjet(trappingId, resolveTrapping, catalogueDuProcessus());
}

export function objetsAApparenceChoisie(armes: readonly { trappingId?: string }[], resolveTrapping: TrappingResolver = findTrappingById): string[] {
  return coeur.objetsAApparenceChoisie(armes, resolveTrapping, catalogueDuProcessus());
}

export function referenceDApparenceDObjet(trappingId: string | undefined, id: string | undefined, resolveTrapping: TrappingResolver = findTrappingById): { id: string } | undefined {
  return coeur.referenceDApparenceDObjet(trappingId, id, resolveTrapping, catalogueDuProcessus());
}

export function messageDApparenceDObjet(trappingId: string | undefined, id: string, resolveTrapping: TrappingResolver = findTrappingById): string | undefined {
  return coeur.messageDApparenceDObjet(trappingId, id, resolveTrapping, catalogueDuProcessus());
}
