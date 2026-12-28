/**
 * Métamorphose en créature. LDB 48 l.23, l.25, l.27
 *
 * RÉUTILISE la machinerie d'effets existante plutôt qu'un sous-système dédié : le remplacement de
 * Caractéristique = un `charMod` DIFFÉRENTIEL (la cible atteint la valeur de la créature ; les PB
 * sont recalés par `blessuresReconciliees` au passage, et le bonus est RETIRÉ à l'expiration) ; chaque Trait = un
 * `grantTrait` (retiré à l'expiration aussi). Tout est donc auto-restitué à la fin du Sort par `endOfRound` / la purge
 * d'horloge — aucun handler de restauration custom.
 */
import type { Combatant, SkillInstance } from './types';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { caracDeProfil } from './characteristics';
import { skillCharKeyById } from './skills';
import { garanti } from '../lib/garanti';
import { facultatifsOfferts } from './statEntry';
import type { TraitPose } from '../data/schemas/grammaire/reference';

/** id de créature de la forme actuelle (op `polymorph` ou `transform` en cours), sinon `undefined`
 *  (forme de base). Le DERNIER effet `morphRef` actif l'emporte ; restitué seul à l'expiration de l'effet. */
export function liveMorphRef(c: Combatant): string | undefined {
  let ref: string | undefined;
  for (const e of c.activeEffects ?? []) if (e.morphRef) ref = e.morphRef;
  return ref;
}

type OpDeMetamorphose = Extract<GameOp, { op: 'polymorph' }>;

/** Les Compétences que la créature `cr` imprime, leurs Augmentations comptées sur ses propres Caractéristiques. VDM 11 l.459 */
export function competencesDeLaForme(cr: EntreeDuDataset<'creatures'>, cat: Catalogue): SkillInstance[] {
  return (cr.skills ?? []).flatMap((s) => {
    if (!('id' in s) || typeof s.value !== 'number') return [];
    const characteristic = garanti(skillCharKeyById(s.id, cat), s.id, 'Caractéristique de la Compétence');
    return [{ id: s.id, ...(s.spec ? { spec: s.spec } : {}), characteristic, advances: s.value - (cr.char[characteristic] ?? 0) }];
  });
}

/** La créature dont `op` donne la forme : `choisie` si l'op l'offre, sinon la première. CRB 071 l.27 */
export function formeDeLaMetamorphose(op: Pick<OpDeMetamorphose, 'creatures'>, choisie: string | undefined, cat: Catalogue) {
  const ref = op.creatures.find((c) => c === choisie) ?? op.creatures[0];
  return garanti(entreeDe('creatures', ref, cat), ref, 'créature de la métamorphose');
}

/** `trait` hors des exclus : un exclu sans argument écarte toutes ses poses. */
const garde = (exclus: OpDeMetamorphose['sansTraits']) => (trait: Pick<TraitPose, 'id' | 'arg'>): boolean =>
  !exclus?.some((e) => e.id === trait.id && (e.arg === undefined || e.arg === trait.arg));

/** Les ops qui donnent à `target` la forme que `op` retient (`formeDeLaMetamorphose`) : les Caractéristiques qu'elle remplace, nulles
 *  sous `entiere` quand la créature ne les a pas (VDM 11 l.459), son Mouvement et ses Traits. LDB 48 l.23 */
export function polymorphOps(target: Combatant, op: OpDeMetamorphose, choisie: string | undefined, cat: Catalogue): GameOp[] {
  const cr = formeDeLaMetamorphose(op, choisie, cat);
  const difference = (imprimee: number | null | undefined, actuelle: number): number => {
    const valeur = imprimee ?? (op.entiere ? 0 : undefined);
    return valeur === undefined ? 0 : valeur - actuelle;
  };
  const mouvement = op.movement ? difference(cr.char.M, target.movement) : 0;
  return [
    ...op.remplace.flatMap((k): GameOp[] => {
      const mod = difference(cr.char[k], caracDeProfil(target, k, cat));
      return mod ? [{ op: 'charMod', characteristic: k, mod }] : [];
    }),
    ...(mouvement ? [{ op: 'moveMod' as const, mod: mouvement }] : []),
    ...(cr.traits ?? []).filter(garde(op.sansTraits)).map((trait): GameOp => ({ op: 'grantTrait', trait })),
  ];
}

/** Les Traits facultatifs de la forme que la Surincantation ouvre, chacun à son prix. LDB 48 l.23 ; VDM 11 l.466 ; CRB 071 l.27 */
export function traitsFacultatifsDeLaForme(op: OpDeMetamorphose, choisie: string | undefined, cat: Catalogue): { dr: number; trait: TraitPose }[] {
  if (!op.facultatifs) return [];
  const { dr, sansTraits } = op.facultatifs;
  const cr = formeDeLaMetamorphose(op, choisie, cat);
  return facultatifsOfferts(cr.optionals ?? [], cr.traits ?? []).filter(garde(op.sansTraits)).filter(garde(sansTraits)).map((trait) => ({ dr, trait }));
}
