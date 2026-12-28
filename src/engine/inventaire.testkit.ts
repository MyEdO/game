import type { TrappingRef } from '../data/schemas/grammaire/reference';
import { estDotationDObjet } from '../data/schemas/catalogue/objets';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { rollDice, type RNG } from './dice';
import type { FabriqueDId } from './fabriqueDId';
import { inventaireDesDotations } from './items/armesDuPorteur';
import { resoudreLesDotations } from './items/dotations';

/** L'inventaire des dotations d'objet de `refs`, leurs dés tirés sur `rng` (`resoudreLesDotations`,
 *  `inventaireDesDotations`). */
export const inventaireTire = (refs: readonly TrappingRef[], rng: RNG, idNeuf: FabriqueDId, cat: Catalogue) =>
  inventaireDesDotations(resoudreLesDotations(refs.filter(estDotationDObjet), (de) => rollDice(de, rng)).objets, idNeuf, undefined, undefined, cat);
