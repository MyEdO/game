/**
 * Portée et Cible d'un sort — données STRUCTURÉES (LDB 46/47), lues telles quelles par le moteur ;
 * l'affichage est dérivé par `spellRangeFormat.ts`. La MESURE est une `FormuleSansTirage` (engine/ops).
 */
import type { SpellData } from '../data';
import { spellOps } from './flowCore';
import type { GameOp } from './ops';

/** Portée d'un sort — d'OÙ il peut être lancé (`spellRangeSchema`, `data/schemas/grammaire/sort.ts`). */
export type SpellRange = NonNullable<SpellData['range']>;

/** Cible d'un sort — QUI/QUOI il affecte (`spellTargetSchema`, `data/schemas/grammaire/sort.ts`). Une ZONE
 *  (`area`) n'admet que le candidat dont `affects` est vraie (`target` = le candidat, `caster` = le
 *  lanceur) ; absent = LDB 47 l.28. `maison` : AGENTS.md règle 7. */
export type SpellTarget = NonNullable<SpellData['target']>;

/** Le mur que pose un Sort, dont la longueur est sa Zone d'Effet ; `undefined` : il n'en pose aucun. LDB 48 l.276-288 ; CRB 071 l.177 */
export const murDuSort = ({ effects }: { effects?: SpellData['effects'] }): Extract<GameOp, { op: 'zone' }> | undefined =>
  spellOps(effects, 'caster').find((o): o is Extract<GameOp, { op: 'zone' }> => o.op === 'zone' && o.shape === 'wall');

/** L'ancrage de la Zone d'Effet d'un Sort ; `undefined` : ni sa Cible ni un mur n'en est une. */
export function ancreDeLaZdE({ range, target, effects }: { range?: SpellRange | null | undefined; target?: SpellTarget | null | undefined; effects?: SpellData['effects'] }): 'point' | 'caster' | 'target' | undefined {
  if (murDuSort({ effects })) return 'point';
  if (target?.kind !== 'area') return undefined;
  // Une ligne part du lanceur, Portée « Vous » comprise : sa visée en donne la direction. LRCC 23 l.191, l.381
  if (target.span === 'ligne-largeur' || target.span === 'ligne-longueur') return 'point';
  return target.anchor ?? (range?.kind === 'self' ? 'caster' : 'point');
}
