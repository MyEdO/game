import { BIBLIOTHEQUE } from './_racines-vivantes.generated';
import type { TrappingData } from './schemas/trappings.types';
import { catalogueDuProcessus } from './catalogueDuProcessus';
import { entreeDe } from './schemas/catalogue/catalogue';
import { datasetDe, type EntreeDe } from './schemas/datasets';
import type * as apparencesDef from './schemas/defs/apparence/apparences';
import type * as trappingsDef from './schemas/defs/objets/trappings';
import type * as siegeEnginesDef from './schemas/defs/combat/siege-engines';

/** Catalogues et lecteurs partagés par le parse et la résolution d’apparence (#2948). */
export const trappings: TrappingData[] = datasetDe<typeof trappingsDef>(BIBLIOTHEQUE['trappings.json'] as object);
type SiegeEngineData = EntreeDe<typeof siegeEnginesDef>;
export const catalogueDesEngins: SiegeEngineData[] = datasetDe<typeof siegeEnginesDef>(BIBLIOTHEQUE['siege-engines.json'] as object);
export const apparences = datasetDe<typeof apparencesDef>(BIBLIOTHEQUE['apparences.json'] as object);
/** L'objet `id` (id STABLE) du catalogue du processus, sous sa forme EFFECTIVE (`composer`), comme `findSpellById`. */
export function findTrappingById(id: string | null | undefined): TrappingData | undefined {
  return entreeDe('trappings', id, catalogueDuProcessus());
}

