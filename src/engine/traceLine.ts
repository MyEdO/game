/**
 * LIGNE DE DÉ du coup dans le dos d'une fuite (#1262 V3 Lj), dérivée de la structure du jet : porteur — libellé :
 * dé/cible, issue (DR). Seul site resté hors de l'entrée `jet` d'`EntreeDuJournal` (#4574) : la Difficulté du jet
 * d'attaque (`RollBreakdown.difficulty`) n'y est pas une donnée garantie.
 */
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';

/** Structure LUE par le dériveur : celle que porte le détail du jet d'attaque. */
export interface TraceRow {
  /** Porteur du jet, nommé par `nomDe` (#4017). */
  who: PlayerText;
  label: string;
  roll: number;
  target: number;
  sl: number;
  success: boolean;
}

/** LA ligne de dé d'un jet, au patron unique. */
export function traceLineOf(row: TraceRow): string {
  return t('casc.autoRowTrace', {
    who: row.who,
    label: row.label,
    roll: row.roll,
    target: row.target,
    issue: t(row.success ? 'casc.autoRowHit' : 'casc.autoRowMiss'),
    dr: `${row.sl >= 0 ? '+' : ''}${row.sl}`,
  });
}
