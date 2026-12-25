import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { ActiveEffect, Combatant } from './types';
import type { Applique } from './faits';
import { reconcilierLesBlessures } from './conditions';
import { objetAgissant } from './passifsDObjet';
import { magieDeFicheEndormie } from './qualities/dispatch';
import { effetChangeLesArmes, recomputeLoadout } from './items';
import { effetAgissant, effetAgit } from './suspension';

/** CRB 047 l.41 */
export const EFFET_DU_RABAIS_D_INTERMEDE = 'rabais-d-intermede';

/** L'adversaire battu par un Battement. CRB 021 l.63 */
export const EFFET_BATTU = 'battue';

/** L'adversaire distrait par un Distraire. LDB 10 l.364 ; CRB 021 l.199 */
export const EFFET_DISTRAIT = 'distrait';

/** `c` est-il distrait (`EFFET_DISTRAIT`). LDB 10 l.364 ; CRB 021 l.199 */
export const estDistrait = (c: Pick<Combatant, 'activeEffects'>): boolean => effetAgit(c, EFFET_DISTRAIT);

/** ADE II 04 l.451 */
const EFFET_VENTS_IGNORES = 'vents-defavorables-ignores';

/** `c` ignore-t-il les modificateurs négatifs des Vents : l'effet, tant que l'objet qui le lui donne agit (`objetAgissant`).
 *  ADE II 04 l.442, l.451 */
export function ignoreLesVentsDefavorables(c: Pick<Combatant, 'activeEffects' | 'items' | 'weapons'>): boolean {
  const effet = effetAgissant(c, EFFET_VENTS_IGNORES);
  const src = effet?.source;
  return !!effet && (src?.kind !== 'objet' || (c.items ?? []).some((it) => it.trappingId === src.id && objetAgissant(c, it) && !magieDeFicheEndormie(it)));
}

/** Pose `effect` sur `target` : il remplace celui du même sort et du même lanceur, et, `sansCumul`, celui de la même source,
 *  à la même Caractéristique. LDB 46 l.119 ; DPG 21 l.127 */
export function applyActiveEffect(target: Combatant, effect: ActiveEffect, a: Applique, cat: Catalogue = catalogueDuProcessus(), sansCumul = false) {
  target.activeEffects = target.activeEffects ?? [];
  const sp = effect.spell;
  const src = sansCumul ? effect.source : undefined;
  const idx = sp ? target.activeEffects.findIndex((e) => e.characteristic === effect.characteristic && e.spell?.spellId === sp.spellId && e.spell.casterId === sp.casterId)
    : src ? target.activeEffects.findIndex((e) => e.characteristic === effect.characteristic && e.source?.kind === src.kind && e.source.id === src.id) : -1;
  if (idx >= 0) target.activeEffects[idx] = effect;
  else target.activeEffects.push(effect);
  if (effetChangeLesArmes(effect, cat)) recomputeLoadout(target, cat);
  reconcilierLesBlessures(target, a, cat);
}
