import type { Weapon } from '../types';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { TrappingResolver } from '../../data/schemas/trappings.types';
import { memoParIdentite } from '../../lib/memoParIdentite';
import { gabaritDObjet } from './gabarit';
import { buildWeapon, copierIntrinseques } from './arme';
import type { WeaponSpec } from './arme';

/** Id de catalogue des Mains nues, qui est aussi l'uid de leur arme (`unarmedWeapon`). LDB 62 l.28 */
const MAINS_NUES = 'mains-nues';

function construireMainsNues(resolveTrapping: TrappingResolver | undefined, cat: Catalogue): Weapon {
  const it = gabaritDObjet(MAINS_NUES, resolveTrapping, undefined, cat);
  if (!it?.damage) throw new Error('unarmedWeapon : entrée de catalogue « mains-nues » absente ou sans profil d’arme (src/data/trappings.json).');
  return buildWeapon({
    ...copierIntrinseques(it, true), label: it.label, damage: it.damage, qualities: it.qualities,
    subType: it.subType, weaponGroup: it.weaponGroup, defaultAmmo: it.defaultAmmo, builtinId: MAINS_NUES, uid: MAINS_NUES,
  });
}

const mainsNuesDuCatalogue = memoParIdentite((cat: Catalogue) => construireMainsNues(undefined, cat));

/** LDB 62 l.28 */
export function unarmedWeapon(resolveTrapping: TrappingResolver | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): Weapon {
  const arme = resolveTrapping ? construireMainsNues(resolveTrapping, cat) : mainsNuesDuCatalogue(cat);
  return { ...arme, hand: 'main' };
}

/** L'arme NATURELLE (`Weapon.natural`) d'un op `grantNaturalWeapon`, pour ses deux sources : passive
 *  (trait, mutation : `recomputeLoadout`) et Sort (`ops/objets.ts`, effet actif). Les attaques naturelles des
 *  Traits de créature ont leur propre construction (`creatureEquip.weaponFromTrait`, `LDB 85 l.35`). */
export function armeNaturelleAccordee(
  op: { label: string; attackKind?: string; subType?: { id: string }; plusBF?: boolean; bare?: boolean; qualities?: string[]; value?: number },
  flat: number,
  extra: Pick<WeaponSpec, 'uid' | 'source'>,
): Weapon {
  const arme = buildWeapon({
    label: op.label, attackKind: op.attackKind, subType: op.subType?.id, natural: true,
    damage: { plusBF: op.plusBF !== false, flat, bare: op.bare ? true : undefined },
    qualities: (op.qualities ?? []).map((id) => ({ id })), ...extra,
  });
  if (op.value !== undefined) arme.valeurAuMoins = op.value;
  return arme;
}
