/**
 * Portée et Cible d'un sort — données STRUCTURÉES (LDB 46/47), lues telles quelles par le moteur ;
 * l'affichage est dérivé par `spellRangeFormat.ts`. La MESURE est une `FormuleSansTirage` (engine/ops).
 */
import type { SpellData } from '../data';
import {
  opsRetenues,
  type Flow,
  type NoeudDeRepartition,
  spellOps,
} from './flowCore';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';

/** Portée d'un sort — d'OÙ il peut être lancé (`spellRangeSchema`, `data/schemas/grammaire/sort.ts`). */
export type SpellRange = NonNullable<SpellData['range']>;

/** Cible d'un sort — QUI/QUOI il affecte (`spellTargetSchema`, `data/schemas/grammaire/sort.ts`). Une ZONE
 *  (`area`) n'admet que le candidat dont `affects` est vraie (`target` = le candidat, `caster` = le
 *  lanceur) ; absent = LDB 47 l.28. `maison` : AGENTS.md règle 7. */
export type SpellTarget = NonNullable<SpellData['target']>;

/** Le mouvement déclaré d'une zone (op `zone`). VDM 02 l.70-97 */
export type VortexDeclare = NonNullable<Extract<GameOp, { op: 'zone' }>['vortex']>;

/** Un mouvement dont le hasard d'un Tableau décide. VDM 02 l.82-97 */
export type VortexAleatoire = VortexDeclare & Required<Pick<VortexDeclare, 'mouvements'>>;
const estAleatoire = (v: unknown): v is VortexAleatoire => (v as VortexDeclare | undefined)?.mouvements !== undefined;

/** Le vortex que posent les effets `effects` d'un Sort, s'il en pose un, qu'un Tableau déplace. VDM 02 l.70-97 */
export function vortexDuSort(effects: unknown): VortexAleatoire | undefined {
  for (const o of opsRetenues(effects, (n) => n.op === 'zone')) if (estAleatoire(o.vortex)) return o.vortex;
  return undefined;
}

/** La répartition des effets `effects` d'un Sort qui désigne les cibles de ses Zones d'Effet : celle sans effets propres.
 *  VDM 07 l.465 */
export function groupesDuSort(effects: unknown): NoeudDeRepartition | undefined {
  for (const n of opsRetenues(effects, (o) => o.kind === 'repartition' && o.effects === undefined)) return n as NoeudDeRepartition;
  return undefined;
}

/** Les effets `effects` d'un Sort touchent-ils ce que couvrent des zones posées une fois le Sort lancé : ses vortex ou
 *  ses groupes ? VDM 02 l.78 ; VDM 07 l.465 */
export const toucheApresSaPose = (effects: unknown): boolean => !!(vortexDuSort(effects) ?? groupesDuSort(effects));

/** Le `choix` que le lanceur tranche une fois, au lancement : la racine de ses effets, ou l'étape de cette racine dont une
 *  option pose les zones du Sort, celui que tranche la cible (`par`) mis à part ; `sous` : les effets du Sort sous l'option de Flow `flow`. VDM 09 l.310 ; VDM 07 l.465 */
export function choixDuLancement<E>(effects: Flow<E> | null | undefined): { noeud: Extract<Flow<E>, { kind: 'choix' }>; sous: (flow: Flow<E> | undefined) => Flow<E> | undefined } | undefined {
  if (effects?.kind === 'choix') return effects.par ? undefined : { noeud: effects, sous: (flow) => flow };
  if (effects?.kind !== 'sequence') return undefined;
  for (const [i, noeud] of effects.etapes.entries()) {
    if (noeud.kind === 'choix' && !noeud.par && toucheApresSaPose(noeud)) return { noeud, sous: (flow) => ({ kind: 'sequence', etapes: effects.etapes.flatMap((n, k) => (k !== i ? [n] : flow ? [flow] : [])) }) };
  }
  return undefined;
}

/** Le mur que pose un Sort, dont la longueur est sa Zone d'Effet ; `undefined` : il n'en pose aucun. LDB 48 l.276-288 ; CRB 071 l.177 */
export const murDuSort = ({ effects }: { effects?: SpellData['effects'] }): Extract<GameOp, { op: 'zone' }> | undefined =>
  spellOps(effects, 'caster').find((o): o is Extract<GameOp, { op: 'zone' }> => o.op === 'zone' && o.shape === 'wall');

/** L'ancrage de la Zone d'Effet d'un Sort ; `undefined` : ni sa Cible ni un mur n'en est une. Un vortex naît au contact du
 *  lanceur, sauf `auPoint`, et des groupes se désignent une fois le Sort lancé. VDM 02 l.78 ; VDM 07 l.465 ; HEPG 42 l.225 */
export function ancreDeLaZdE({ range, target, effects }: { range?: SpellRange | null | undefined; target?: SpellTarget | null | undefined; effects?: SpellData['effects'] }): 'point' | 'caster' | 'target' | undefined {
  if (murDuSort({ effects })) return 'point';
  if (target?.kind !== 'area') return undefined;
  const vortex = vortexDuSort(effects);
  if (vortex ? !vortex.auPoint : groupesDuSort(effects)) return 'caster';
  // Une ligne part du lanceur, Portée « Vous » comprise : sa visée en donne la direction. LRCC 23 l.191, l.381
  if (target.span === 'ligne-largeur' || target.span === 'ligne-longueur') return 'point';
  return target.anchor ?? (range?.kind === 'self' ? 'caster' : 'point');
}

/** Le sort peut-il viser un cadavre. LDB 42 l.110 ; CRB 067 l.93 ; VDM 06 l.268-270 */
export const viseLesMorts = (spell: Pick<SpellData, 'target'>): boolean => (spell.target?.kind === 'count' || spell.target?.kind === 'area') && spell.target.morts === true;
