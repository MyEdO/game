/** LA MANŒUVRE QUE DÉCLARE UN COUP D'ARME (`ManeuverDef.surLAttaque`) : ce que son Test y gagne par paliers de DR, la peine
 *  de son jet et la défense qu'elle prive de ses acquis. AA 85 l.7-30 */
import type { Catalogue, EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { hasQuality } from './qualities/dispatch';
import type { QualityId } from './qualities/ids';
import { effetsAgissants } from './suspension';
import type { ActiveEffect, Combatant, Weapon } from './types';
import { armeSousLaConsequence } from './weaponDamage';

type ManeuverDef = EntreeDuDataset<'maneuvers'>;
type SurLAttaque = NonNullable<ManeuverDef['surLAttaque']>;
type PalierDuCoup = NonNullable<SurLAttaque['paliers']>[number];

/** La manœuvre portée par l'arme du coup qui la déclare (`Weapon.manoeuvre`). */
export type ManoeuvreDuCoup = Pick<ManeuverDef, 'id' | 'label' | 'difficulty'> & Pick<SurLAttaque, 'acquisAdversesSuspendus' | 'paliers'>;

/** Les manœuvres déclarables sur une attaque d'arme de `c`, chacune avec l'effet qui l'accorde et qu'elle use. AA 85 l.9, l.28 */
export const manoeuvresAccordees = (c: Combatant, cat: Catalogue): { effet: ActiveEffect; def: ManeuverDef }[] =>
  effetsAgissants(c).flatMap((effet) => (effet.grantedTrait ? entreeDe('traits', effet.grantedTrait.id, cat)?.grantsManeuvers ?? [] : []).flatMap(({ id }) => {
    const def = entreeDe('maneuvers', id, cat);
    return def?.surLAttaque ? [{ effet, def }] : [];
  }));

/** `arme`, dont le coup déclare la manœuvre `def`. */
export function armeDeLaManoeuvre(arme: Weapon, def: ManeuverDef): Weapon {
  const { paliers, acquisAdversesSuspendus } = def.surLAttaque ?? {};
  return { ...arme, manoeuvre: { id: def.id, label: def.label, ...(def.difficulty ? { difficulty: def.difficulty } : {}), ...(paliers ? { paliers: structuredClone(paliers) } : {}), ...(acquisAdversesSuspendus ? { acquisAdversesSuspendus } : {}) } };
}

/** Les paliers que `dr`, le DR du Test d'attaque, atteint : ils se cumulent. AA 85 l.9 */
const paliersAtteints = (arme: Pick<Weapon, 'manoeuvre'>, dr: number): readonly PalierDuCoup[] => (arme.manoeuvre?.paliers ?? []).filter((p) => p.dr <= dr);

/** Le tireur choisit-il la Localisation des Dégâts de ce coup ? AA 85 l.13 */
export const localisationAuPalier = (arme: Pick<Weapon, 'manoeuvre'>, dr: number): boolean => paliersAtteints(arme, dr).some((p) => p.localisationAuChoix);

/** Ce coup est-il un Coup Critique d'office ? AA 85 l.15 */
export const critiqueAuPalier = (arme: Pick<Weapon, 'manoeuvre'>, dr: number): boolean => paliersAtteints(arme, dr).some((p) => p.coupCritique);

/** L'arme d'un coup au DR `dr`, les Atouts et les Dégâts de ses paliers comptés une fois pour toutes. AA 85 l.11-16 */
export function armeAuPalier(arme: Weapon, dr: number, cat: Catalogue): Weapon {
  if (!arme.manoeuvre?.paliers) return arme;
  const { paliers: _comptes, ...manoeuvre } = arme.manoeuvre;
  return paliersAtteints(arme, dr).reduce<Weapon>((w, p) => {
    if (!p.atout) return w;
    if (!hasQuality(w, p.atout.id as QualityId, cat)) return armeSousLaConsequence(w, { qualities: [p.atout] });
    return armeSousLaConsequence(w, { ...(p.atoutSiDejaPorte ? { qualities: [p.atoutSiDejaPorte] } : {}), ...(p.degatsSiDejaPorte ? { damageBonus: p.degatsSiDejaPorte } : {}) });
  }, { ...arme, manoeuvre });
}
