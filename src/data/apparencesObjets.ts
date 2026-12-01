import { BIBLIOTHEQUE } from './_racines-vivantes.generated';
import { indexParId } from './versionDataset';
import type { TrappingData, TrappingResolver } from './schemas/trappings.types';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import * as coeur from './schemas/catalogue/apparences';
import { entreeDe, type Catalogue } from './schemas/catalogue/catalogue';
import { datasetDe, type EntreeDe } from './schemas/datasets';
import type * as apparencesDef from './schemas/defs/apparences';
import type * as trappingsDef from './schemas/defs/trappings';
import type * as siegeEnginesDef from './schemas/defs/siege-engines';

export type { TrappingResolver };

/** Catalogues et lecteurs partagés par le parse et la résolution d’apparence (#2948). */
export const trappings: TrappingData[] = datasetDe<typeof trappingsDef>(BIBLIOTHEQUE['trappings.json'] as object);
type SiegeEngineData = EntreeDe<typeof siegeEnginesDef>;
export const catalogueDesEngins: SiegeEngineData[] = datasetDe<typeof siegeEnginesDef>(BIBLIOTHEQUE['siege-engines.json'] as object);
export const findSiegeEngineById = indexParId('siegeEngines', catalogueDesEngins);
export type ApparenceData = EntreeDe<typeof apparencesDef>;
export const apparences = datasetDe<typeof apparencesDef>(BIBLIOTHEQUE['apparences.json'] as object);
export const findTrappingById = indexParId('trappings', trappings);
export const findApparenceById = (id: string | null | undefined, cat: Catalogue = catalogueDuProcessus()): ApparenceData | undefined =>
  entreeDe('apparences', id, cat);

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
