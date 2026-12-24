/**
 * Portée et Cible d'un sort — données STRUCTURÉES (LDB 46/47), lues telles quelles par le moteur ;
 * l'affichage est dérivé par `spellRangeFormat.ts`. La MESURE est une `FormuleSansTirage` (engine/ops).
 */
import type { SpellData } from '../data';
import { opsRetenues, type Flow, type NoeudDeRepartition } from './flowCore';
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

/** La chute déclarée d'une zone (op `zone`). LDB 48 l.137 */
export type ChuteDeclaree = NonNullable<Extract<GameOp, { op: 'zone' }>['chute']>;

/** La chute que posent les effets `effects` d'un Sort, s'il en pose une. LDB 48 l.137 ; VDM 07 l.285 */
export function chuteDuSort(effects: unknown): ChuteDeclaree | undefined {
  for (const o of opsRetenues(effects, (n) => n.op === 'zone' && n.chute !== undefined)) return o.chute as ChuteDeclaree;
  return undefined;
}

/** La répartition des effets `effects` d'un Sort qui désigne les cibles de ses Zones d'Effet : celle sans effets propres.
 *  VDM 07 l.465 */
export function groupesDuSort(effects: unknown): NoeudDeRepartition | undefined {
  for (const n of opsRetenues(effects, (o) => o.kind === 'repartition' && o.effets === undefined)) return n as NoeudDeRepartition;
  return undefined;
}

/** Les effets `effects` d'un Sort touchent-ils ce que couvrent des zones posées une fois le Sort lancé : ses vortex, ses
 *  groupes ou sa chute ? VDM 02 l.80 ; VDM 07 l.465 ; LDB 48 l.137 */
export const toucheApresSaPose = (effects: unknown): boolean => !!(vortexDuSort(effects) ?? groupesDuSort(effects) ?? chuteDuSort(effects));

/** Le `choix` que le lanceur tranche une fois, au lancement : la racine de ses effets, ou l'étape de cette racine dont une
 *  option pose les zones du Sort ; `sous` : les effets du Sort sous l'option de Flow `flow`. VDM 09 l.311 ; VDM 07 l.465 */
export function choixDuLancement<E>(effects: Flow<E> | null | undefined): { noeud: Extract<Flow<E>, { kind: 'choix' }>; sous: (flow: Flow<E> | undefined) => Flow<E> | undefined } | undefined {
  if (effects?.kind === 'choix') return { noeud: effects, sous: (flow) => flow };
  if (effects?.kind !== 'sequence') return undefined;
  for (const [i, noeud] of effects.etapes.entries()) {
    if (noeud.kind === 'choix' && toucheApresSaPose(noeud)) return { noeud, sous: (flow) => ({ kind: 'sequence', etapes: effects.etapes.flatMap((n, k) => (k !== i ? [n] : flow ? [flow] : [])) }) };
  }
  return undefined;
}

/** L'ancrage de la Zone d'Effet d'un Sort ; `undefined` : sa Cible n'est pas une zone. Un vortex naît au contact du
 *  lanceur, et des groupes se désignent une fois le Sort lancé. VDM 02 l.80 ; VDM 07 l.465 */
export function ancreDeLaZdE({ range, target, effects }: { range?: SpellRange | null | undefined; target?: SpellTarget | null | undefined; effects?: unknown }): 'point' | 'caster' | 'target' | undefined {
  if (target?.kind !== 'area') return undefined;
  if (vortexDuSort(effects) ?? groupesDuSort(effects)) return 'caster';
  // Une ligne part du lanceur, Portée « Vous » comprise : sa visée en donne la direction. LRCC 23 l.191, l.381
  if (target.span === 'ligne-largeur' || target.span === 'ligne-longueur') return 'point';
  return target.anchor ?? (range?.kind === 'self' ? 'caster' : 'point');
}
