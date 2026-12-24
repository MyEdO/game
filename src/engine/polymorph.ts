/**
 * Métamorphose en créature. LDB 48 l.23, l.25, l.27
 *
 * RÉUTILISE la machinerie d'effets existante plutôt qu'un sous-système dédié : le remplacement de
 * Caractéristique = un `charMod` DIFFÉRENTIEL (la cible atteint la valeur de la créature ; les PB
 * sont recalés par `blessuresReconciliees` au passage, et le bonus est RETIRÉ à l'expiration) ; chaque Trait = un
 * `grantTrait` (retiré à l'expiration aussi). Tout est donc auto-restitué à la fin du Sort par `endOfRound` / la purge
 * d'horloge — aucun handler de restauration custom.
 */
import { CHAR_KEYS, type Combatant, type SkillInstance } from './types';
import type { GameOp } from './ops';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { caracDeProfil } from './characteristics';
import { skillCharKeyById } from './skills';
import { garanti } from '../lib/garanti';

/** id de créature de la forme actuelle (op `polymorph` ou `transform` en cours), sinon `undefined`
 *  (forme de base). Le DERNIER effet `morphRef` actif l'emporte ; restitué seul à l'expiration de l'effet. */
export function liveMorphRef(c: Combatant): string | undefined {
  let ref: string | undefined;
  for (const e of c.activeEffects ?? []) if (e.morphRef) ref = e.morphRef;
  return ref;
}

const CARACTERISTIQUES_DE_LA_FORME = ['force', 'endurance', 'agilite', 'dexterite'] as const;
/** VDM 11 l.459 */
const CARACTERISTIQUES_DE_LA_FORME_ENTIERE = CHAR_KEYS.filter((k) => k !== 'intelligence' && k !== 'force-mentale');

/** Les Compétences que la créature `ref` imprime, leurs Augmentations comptées sur ses propres Caractéristiques. VDM 11 l.459 */
export function competencesDeLaForme(ref: string, cat: Catalogue): SkillInstance[] {
  const cr = garanti(entreeDe('creatures', ref, cat), ref, 'créature de la métamorphose');
  return (cr.skills ?? []).flatMap((s) => {
    if (!('id' in s) || typeof s.value !== 'number') return [];
    const characteristic = garanti(skillCharKeyById(s.id, cat), s.id, 'Caractéristique de la Compétence');
    return [{ id: s.id, ...(s.spec ? { spec: s.spec } : {}), characteristic, advances: s.value - (cr.char[characteristic] ?? 0) }];
  });
}

/** Les ops qui donnent à `target` la forme de la créature `ref` : F, E, Ag et Dex (LDB 48 l.23), ou, `entiere`, toutes les
 *  Caractéristiques sauf Intelligence et Force Mentale, nulles quand elle ne les a pas (VDM 11 l.459) ; et ses Traits. */
export function polymorphOps(target: Combatant, ref: string, cat: Catalogue, entiere?: true): GameOp[] {
  const cr = garanti(entreeDe('creatures', ref, cat), ref, 'créature de la métamorphose');
  const ops: GameOp[] = [];
  // Par DIFFÉRENCE (effectiveChar = base + bonus = valeur de la créature).
  for (const k of entiere ? CARACTERISTIQUES_DE_LA_FORME_ENTIERE : CARACTERISTIQUES_DE_LA_FORME) {
    const v = cr.char[k] ?? (entiere ? 0 : null);
    if (typeof v === 'number') {
      const diff = v - caracDeProfil(target, k, cat);
      if (diff !== 0) ops.push({ op: 'charMod', characteristic: k, mod: diff });
    }
  }
  // `TraitData.nonTransferable` (LDB 48 l.23). L'op accorde le Trait posé de la créature, résolu pour la cible.
  for (const trait of cr.traits ?? []) {
    if (entreeDe('traits', trait.id, cat)?.nonTransferable) continue;
    ops.push({ op: 'grantTrait', trait });
  }
  return ops;
}
