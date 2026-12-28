/** Ce que le Trait Immunité arrête d'un coup, lu dans `damage-types.json` (`coups`, `critiques`). LDB 85 l.174 ; CRB 115 l.142 */
import type { Combatant, Weapon } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { groupeDeLArme } from '../data/schemas/catalogue/objets';
import { hasQuality } from './qualities/dispatch';
import { immunityTypes } from './traits/dispatch';

/** Le premier Type de Dégâts dont `cible` est immunisée et qui couvre un coup de `arme`, arme effective avant toute retenue ;
 *  `undefined` si le coup porte. LDB 85 l.174 ; CRB 115 l.142 ; EERC 030 l.17 */
export function immuniteAuCoup(
  cible: Pick<Combatant, 'traits'>, arme: Weapon | undefined, cat: Catalogue = catalogueDuProcessus(),
): string | undefined {
  if (!arme) return undefined;
  return immunityTypes(cible.traits, cat).find((type) => {
    const coups = entreeDe('damageTypes', type, cat)?.coups;
    return !!coups && (
      !!coups.qualities?.some((id) => hasQuality(arme, id, cat))
      || !!coups.formes?.some((id) => id === arme.shape?.id)
      || !!coups.groupes?.some((id) => id === groupeDeLArme(arme, cat)));
  });
}

/** `c` ne reçoit-il aucune Blessure critique ? EERC 030 l.17 ; EDO 11 l.226 */
export function immuniseAuxCritiques(c: Pick<Combatant, 'traits'>, cat: Catalogue = catalogueDuProcessus()): boolean {
  return immunityTypes(c.traits, cat).some((type) => !!entreeDe('damageTypes', type, cat)?.critiques);
}
