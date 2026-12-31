import { findTableEntry } from './tables';
import { collectionDuCatalogue, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';

/** id de la table dans les tables tirables (`tablesTirables`, `noyau/combat/`) — ÉCRITURE
 *  UNIQUE, lue par la déclaration comme par la demande de dé de la grappe d'Oups ! (`desDOups`). */
export const TABLE_SALVE_MISFIRE = 'artillerie-salve-incident';

/** L'incident de tir d'une salve, résolu : sa rangée et ce qu'elle applique. */
export interface ArtillerySalveMisfireResolved {
  entry: EntreeDuDataset<'artilleryMisfire'>;
  /** id STABLE de l'entrée (slug) — pour toute logique/réf ; `label` reste l'affichage. */
  id: string;
  label: string;
  /** Jet d10 effectif. */
  roll: number;
  /** Nombre de fois où l'effet de Dégâts à l'équipe se répète (0 pour le tir perdu, ligne 10). */
  hits: number;
  /** La pièce d'artillerie est-elle détruite (lignes 1-9) ? */
  destroyed: boolean;
  note: string;
}

/** AA 79 l.38, l.44-51 */
export function lireSalveMisfire(roll: number, salveRemaining: number, cat: Catalogue): ArtillerySalveMisfireResolved {
  const entry = findTableEntry(collectionDuCatalogue('artilleryMisfire', cat), roll);
  const hits = entry.strayFire ? 0 : entry.perSalveIndex ? Math.max(0, salveRemaining) : 1;
  return { entry, id: entry.id, label: entry.label, roll, hits, destroyed: entry.destroyed, note: entry.note };
}
