import { garanti } from '../../../lib/garanti';
import { deDeLaTableTiree } from '../../../engine/tables';
import type { Catalogue } from './catalogue';

/** Le dé du seuil quotidien des Péripéties. LDB 51 l.208 */
export const deDuSeuilDesPeripeties = (cat: Catalogue) =>
  deDeLaTableTiree(garanti(cat['peripeties.json'], 'peripeties.json', 'table des Péripéties').tirageQuotidien);
