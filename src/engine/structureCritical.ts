import { findTableEntry } from './tables';
import type { GameOp } from './ops';
import type { Catalogue, EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { tableDesCritiquesDeStructure } from '../data/schemas/catalogue/structureCriticals';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';

export interface StructureCriticalResolved {
  entry: EntreeDuDataset<'structureCriticals'>;
  /** id STABLE du Critique (slug) — pour toute logique/réf ; `label` reste l'affichage. */
  id: string;
  label: string;
  /** Jet d100 effectif. */
  roll: number;
  /** Blessures SUPPLÉMENTAIRES perdues par la Structure, en langue unique `GameOp` (`wounds`, ignore BE/PA).
   *  Vide pour une Blessure Triviale (« T », 0 Blessure) ou un Effondrement (la destruction passe par `destroyed`). */
  ops: GameOp[];
  /** « Effondrement » (96+) : la Structure entière s'écroule → destruction (BRÈCHE côté appelant). */
  destroyed: boolean;
  /** Effets verbatim sur les PERSONNES (débris, Tests d'Athlétisme, couvert) — journalisés, non simulés ici. */
  note: string;
  log: string[];
}

/** AA 10 l.116-127 */
export function lireCritiqueDeStructure(roll: number, cat: Catalogue): StructureCriticalResolved {
  const entry = findTableEntry(tableDesCritiquesDeStructure(cat), roll);
  const extra = entry.wounds ?? 0;
  const ops: GameOp[] = !entry.destroyed && extra > 0 ? [{ op: 'wounds', amount: extra }] : [];
  const log = [
    t('structCrit.line', {
      label: entry.label,
      suite: entry.trivial ? t('structCrit.fragTrivial') : extra ? t('structCrit.fragWounds', { n: extra }) : '',
      collapse: entry.destroyed ? t('structCrit.fragCollapse') : '',
    }),
  ];
  return { entry, id: entry.id, label: entry.label, roll, ops, destroyed: !!entry.destroyed, note: entry.note, log };
}

/** Ligne de journal de l'Effondrement d'une Structure (AA 10 l.127) → BRÈCHE franchissable. Construite dans la
 *  couche MOTEUR (comme les `log` de `shipCritical`) pour que la narration ne soit pas un littéral FR brut
 *  dans `noyau/combatFlow` (garde-fou i18n). */
export function structureCollapseLog(name: PlayerText): string {
  return t('structCrit.collapse', { name });
}
