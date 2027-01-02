import type { DeclarationsDOps } from '../declarationsRecursives';
import type { ConstanteDOp } from './constanteDOp';
import { CONSTANTES_DE_LA_DETTE } from './constantesDeLaDette';
import { CONSTANTES_DES_AUTRES_OPS } from './constantesDesAutresOps';
import { CONSTANTES_DES_BLESSURES } from './constantesDesBlessures';
import { CONSTANTES_DES_ETATS_ET_DES_TRAITS } from './constantesDesEtatsEtDesTraits';
import { CONSTANTES_DES_OPS_RECURSIVES } from './constantesDesOpsRecursives';
import { CONSTANTES_DU_CORPS_ET_DES_BIENS } from './constantesDuCorpsEtDesBiens';
import { CONSTANTES_DU_COUP } from './constantesDuCoup';
import { CONSTANTES_DU_VOYAGE_ET_DES_AFFAIRES } from './constantesDuVoyageEtDesAffaires';
import { CONSTANTES_EN_ROUTE } from './constantesEnRoute';

/** Les constantes de chaque op du catalogue. Totale : une op sans constantes ne compile pas. */
export const CONSTANTES_DES_OPS = {
  ...CONSTANTES_DE_LA_DETTE,
  ...CONSTANTES_DES_AUTRES_OPS,
  ...CONSTANTES_DES_BLESSURES,
  ...CONSTANTES_DES_ETATS_ET_DES_TRAITS,
  ...CONSTANTES_DES_OPS_RECURSIVES,
  ...CONSTANTES_DU_CORPS_ET_DES_BIENS,
  ...CONSTANTES_DU_COUP,
  ...CONSTANTES_DU_VOYAGE_ET_DES_AFFAIRES,
  ...CONSTANTES_EN_ROUTE,
} satisfies { readonly [K in keyof DeclarationsDOps]: ConstanteDOp };
type Constantes = typeof CONSTANTES_DES_OPS;

/** Les noms d'op dont les constantes portent `C`. */
export type NomDOpAvec<C> = { [K in keyof Constantes]: Constantes[K] extends C ? K : never }[keyof Constantes];
