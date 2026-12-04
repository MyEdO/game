import type * as capricieux from '../defs/tableau-capricieux';
import type * as reactionAuStatut from '../defs/reaction-au-statut';
import { deDeTirageDe } from '../rangees';
import type { Catalogue } from './catalogue';

/** MSRC 15 l.151-159. */
export const deDuCapricieux = (cat: Catalogue) => deDeTirageDe<typeof capricieux>(cat['tableau-capricieux.json'] ?? []);

/** LDB 08 l.40-46. */
export const deDeReactionAuStatut = (cat: Catalogue) => deDeTirageDe<typeof reactionAuStatut>(cat['reaction-au-statut.json'] ?? []);
