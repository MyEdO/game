/** La force des Vents Tourbillonnants et qui la repère. LDB 46 l.182-192 */
import { findTableEntry } from './tables';
import type { Combatant } from './types';
import type { ModLine } from './combat';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { effectiveTalents } from './talentEffects';

/** Modificateur (LDB 46 l.186-192) pour un jet donné — lecture LIVE de la donnée éditable. */
export function windsModFromRoll(roll: number, cat: Catalogue = catalogueDuProcessus()): number {
  return findTableEntry(collectionDuCatalogue('ventsTourbillonnants', cat), roll).mod;
}

/** Le jet des Vents de magie et le modificateur qu'il donne. */
export interface WindsRoll { roll: number; mod: number }

/** LIGNE DE JET des Vents — MAISON UNIQUE des deux couches (aperçu d'Incantation `previewCast`,
 *  modale de Focalisation) : le libellé EST celui de la ligne tirée du Tableau (« Vents forts »), sa
 *  `ref` la fiche Codex de cette ligne — label et référence dérivent de la MÊME donnée. `null` quand
 *  aucun Vent n'est tiré ou que la force est neutre (rien à afficher). */
export function windsModLine(winds: WindsRoll | null | undefined, cat: Catalogue = catalogueDuProcessus()): ModLine | null {
  if (!winds?.mod) return null;
  const e = findTableEntry(collectionDuCatalogue('ventsTourbillonnants', cat), winds.roll);
  return { label: e.label, value: winds.mod, famille: 'jet', ref: { category: 'ventsTourbillonnants', id: e.id } };
}

/** Le personnage possède-t-il le Talent Seconde vue (id direct, pas de `hasTalent()` littéral) ? */
export function hasSecondeVue(c: Combatant, cat: Catalogue = catalogueDuProcessus()): boolean {
  return effectiveTalents(c, cat).some((t) => t.talentId === 'seconde-vue' && (t.times ?? 1) >= 1);
}
