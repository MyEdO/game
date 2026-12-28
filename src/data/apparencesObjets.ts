import { BIBLIOTHEQUE } from './_racines-vivantes.generated';
import type { TrappingData, TrappingResolver } from './schemas/trappings.types';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe } from './schemas/catalogue/catalogue';
import * as coeur from './schemas/catalogue/apparences';
import { datasetDe, type EntreeDe } from './schemas/datasets';
import type * as apparencesDef from './schemas/defs/apparence/apparences';
import type * as trappingsDef from './schemas/defs/objets/trappings';
import type * as siegeEnginesDef from './schemas/defs/combat/siege-engines';

export type { TrappingResolver };

/** Catalogues et lecteurs partagés par le parse et la résolution d’apparence (#2948). */
export const trappings: TrappingData[] = datasetDe<typeof trappingsDef>(BIBLIOTHEQUE['trappings.json'] as object);
type SiegeEngineData = EntreeDe<typeof siegeEnginesDef>;
export const catalogueDesEngins: SiegeEngineData[] = datasetDe<typeof siegeEnginesDef>(BIBLIOTHEQUE['siege-engines.json'] as object);
/** L'engin `id` du catalogue du processus, sous sa forme EFFECTIVE (`composer`). */
export function findSiegeEngineById(id: string | null | undefined): SiegeEngineData | undefined {
  return entreeDe('siegeEngines', id, catalogueDuProcessus());
}
export type ApparenceData = EntreeDe<typeof apparencesDef>;
export const apparences = datasetDe<typeof apparencesDef>(BIBLIOTHEQUE['apparences.json'] as object);
/** L'objet `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findSpellById`. */
export function findTrappingById(id: string | null | undefined): TrappingData | undefined {
  return entreeDe('trappings', id, catalogueDuProcessus());
}

// Admission d'apparence (`schemas/catalogue/apparences`) sous `catalogueDuProcessus()` : fossile 3 (#5070).
export function apparencesAdmissiblesDObjet(objet: { trappingId?: string }, resolveTrapping: TrappingResolver = findTrappingById): ApparenceData[] {
  return coeur.apparencesAdmissiblesDObjet(objet, resolveTrapping, catalogueDuProcessus());
}

export function apparencesChoisissablesDObjet(trappingId: string | undefined, resolveTrapping: TrappingResolver = findTrappingById): ApparenceData[] {
  return coeur.apparencesChoisissablesDObjet(trappingId, resolveTrapping, catalogueDuProcessus());
}

export function objetsAApparenceChoisie(armes: readonly { trappingId?: string }[], resolveTrapping: TrappingResolver = findTrappingById): string[] {
  return coeur.objetsAApparenceChoisie(armes, resolveTrapping, catalogueDuProcessus());
}
