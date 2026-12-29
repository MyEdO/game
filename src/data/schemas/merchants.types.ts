import type { EntreeDe } from './datasets';
import type * as merchantsDef from './defs/commerce/merchants';

/** Catégorie d'unité ACHETABLE chez un marchand. #619 ; #7899 */
export type UniteAchetable = 'bete' | 'vehicule-terrestre' | 'navire' | 'engin';

/** Archétype de marchand (#2). */
export type MerchantArchetypeDef = EntreeDe<typeof merchantsDef>;
