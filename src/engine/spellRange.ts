/**
 * Portée et Cible d'un sort — données STRUCTURÉES (LDB 46/47), lues telles quelles par le moteur ;
 * l'affichage est dérivé par `spellRangeFormat.ts`. La MESURE est une `FormuleSansTirage` (engine/ops).
 */
import type { SpellData } from '../data';
import { opsRetenues } from './flowCore';
import type { GameOp } from './ops';

/** Portée d'un sort — d'OÙ il peut être lancé (`spellRangeSchema`, `data/schemas/grammaire/sort.ts`). */
export type SpellRange = NonNullable<SpellData['range']>;

/** Cible d'un sort — QUI/QUOI il affecte (`spellTargetSchema`, `data/schemas/grammaire/sort.ts`). Une ZONE
 *  (`area`) n'admet que le candidat dont `affects` est vraie (`target` = le candidat, `caster` = le
 *  lanceur) ; absent = LDB 47 l.28. `maison` : AGENTS.md règle 7. */
export type SpellTarget = NonNullable<SpellData['target']>;

/** Le mouvement déclaré d'une zone (op `zone`). VDM 02 l.70-97 */
export type VortexDeclare = NonNullable<Extract<GameOp, { op: 'zone' }>['vortex']>;

/** Le vortex que posent les effets `effects` d'un Sort, s'il en pose un. VDM 02 l.70-97 */
export function vortexDuSort(effects: unknown): VortexDeclare | undefined {
  for (const o of opsRetenues(effects, (n) => n.op === 'zone' && n.vortex !== undefined)) return o.vortex as VortexDeclare;
  return undefined;
}

/** L'ancrage de la Zone d'Effet d'un Sort ; `undefined` : sa Cible n'est pas une zone. Un vortex naît au contact du
 *  lanceur. VDM 02 l.80 */
export function ancreDeLaZdE({ range, target, effects }: { range?: SpellRange | null | undefined; target?: SpellTarget | null | undefined; effects?: unknown }): 'point' | 'caster' | 'target' | undefined {
  if (target?.kind !== 'area') return undefined;
  if (vortexDuSort(effects)) return 'caster';
  // Une ligne part du lanceur, Portée « Vous » comprise : sa visée en donne la direction. LRCC 23 l.191, l.381
  if (target.span === 'ligne-largeur' || target.span === 'ligne-longueur') return 'point';
  return target.anchor ?? (range?.kind === 'self' ? 'caster' : 'point');
}
