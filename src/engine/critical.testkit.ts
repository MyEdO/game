/** Ce qu'un test lit d'une ligne de table de Blessure critique. */
import type { GameOp } from './ops';
import { hitLocationByShape } from './localisationDuCoup';
import type { BodyShape, HitLocation } from './types';

/** Les PB que retirent les ops `wounds` chiffrées d'une ligne, ignorant BE et PA (LDB 18). */
export const blessuresDeLaLigne = (ops: readonly GameOp[] = []): number =>
  ops.reduce((n, o) => n + (o.op === 'wounds' && typeof o.amount === 'number' && o.ignoreTB !== false && o.ignoreAP !== false ? o.amount : 0), 0);

/** Le d100 qui tire `lieu` sur la table de Localisation de la forme `forme`. LDB 18 l.53 */
export function deDeLaLocalisation(lieu: HitLocation, forme: BodyShape = 'humanoide'): number {
  for (let de = 1; de <= 100; de++) if (hitLocationByShape(de, forme) === lieu) return de;
  throw new Error(`${lieu} : hors de la table de Localisation « ${forme} »`);
}
