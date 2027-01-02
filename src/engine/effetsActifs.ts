import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { ActiveEffect, Combatant } from './types';
import type { Applique } from './faits';
import { reconcilierLesBlessures, removeActiveEffects } from './conditions';
import { objetAgissant } from './passifsDObjet';
import { magieDeFicheEndormie } from './qualities/dispatch';
import { effetChangeLesArmes, recomputeLoadout } from './items/armesDuPorteur';
import { effetAgissant, effetAgit } from './suspension';

/** CRB 047 l.41 */
export const EFFET_DU_RABAIS_D_INTERMEDE = 'rabais-d-intermede';

/** L'adversaire battu par un Battement. CRB 021 l.63 */
export const EFFET_BATTU = 'battue';

/** L'animal que Bête indomptée fait fuir. VDM 69 l.31 */
export const EFFET_BETE_EN_FUITE = 'bete-en-fuite';
/** L'effet, sans échéance, de la bête que le tirage de l'op `maladieDeBete` a déjà désignée : soignée, guérie ou non, le second la tue. DSLF 113 l.22 */
export const EFFET_ANIMAL_SOUFFRANT = 'animal-souffrant';

/** L'adversaire distrait par un Distraire. LDB 10 l.362 ; CRB 021 l.199 */
export const EFFET_DISTRAIT = 'distrait';

/** `c` est-il distrait (`EFFET_DISTRAIT`). LDB 10 l.362 ; CRB 021 l.199 */
export const estDistrait = (c: Pick<Combatant, 'activeEffects'>): boolean => effetAgit(c, EFFET_DISTRAIT);

/** ADE II 21 l.449 */
const EFFET_VENTS_IGNORES = 'vents-defavorables-ignores';

/** `c` ignore-t-il les modificateurs négatifs des Vents : l'effet, tant que l'objet qui le lui donne agit (`objetAgissant`).
 *  ADE II 21 l.440, l.449 */
export function ignoreLesVentsDefavorables(c: Pick<Combatant, 'activeEffects' | 'items' | 'weapons'>): boolean {
  const effet = effetAgissant(c, EFFET_VENTS_IGNORES);
  const src = effet?.source;
  return !!effet && (src?.kind !== 'objet' || (c.items ?? []).some((it) => it.trappingId === src.id && objetAgissant(c, it) && !magieDeFicheEndormie(it)));
}

/** `target` perd l'effet où `source` lui a déjà posé un passif `op` : une pose `sansCumul` le remplace. LRCC 23 l.465 ; VDM 32 l.77 */
export const leverLaPosePrecedente = (target: Combatant, op: 'moveMod' | 'incomingAttackMod', source: ActiveEffect['source'], a: Applique, cat: Catalogue): void =>
  void removeActiveEffects(target, (e) => e.source?.kind === source?.kind && e.source?.id === source?.id && !!e.passive?.some((p) => p.op === op), a, cat);

/** Pose `effect`, à la place de ceux qu'un autre lancer du même sort par le même lanceur a posés, et, `sansCumul`, de celui de
 *  la même source, sur la même Caractéristique. LDB 46 l.122 ; LDB 47 l.17 ; DPG 21 l.127 */
export function applyActiveEffect(target: Combatant, effect: ActiveEffect, a: Applique, cat: Catalogue = catalogueDuProcessus(), sansCumul = false) {
  const { spell: sp, lancement, source: src } = effect;
  const remplace = (e: ActiveEffect): boolean => e.characteristic === effect.characteristic && (sp
    ? e.spell?.spellId === sp.spellId && e.spell.casterId === sp.casterId && (lancement === undefined || e.lancement !== lancement)
    : sansCumul && !!src && e.source?.kind === src.kind && e.source.id === src.id);
  target.activeEffects = [...(target.activeEffects ?? []).filter((e) => !remplace(e)), effect];
  if (effetChangeLesArmes(effect, cat)) recomputeLoadout(target, cat);
  reconcilierLesBlessures(target, a, cat);
}
