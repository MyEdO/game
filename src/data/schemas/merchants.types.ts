import type { z } from 'zod';
import type { EntreeDe } from './datasets';
import type * as merchantsDef from './defs/commerce/merchants';
import type { uniteAchetableSchema } from './grammaire/offreDuMarchand';

/** Catégorie d'unité ACHETABLE chez un marchand. #619 ; #7899 */
export type UniteAchetable = z.infer<typeof uniteAchetableSchema>;

/** Archétype de marchand (#2). */
export type MerchantArchetypeDef = EntreeDe<typeof merchantsDef>;
