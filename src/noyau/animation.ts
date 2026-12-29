/**
 * LE VOCABULAIRE D'ANIMATION (#2972) : les rôles qu'un corps joue et le maniement d'une arme. Les corps 3D
 * (`hotes/godot/asset/clips.ts`) lisent ce seul type.
 *
 * Le MANIEMENT est l'axe d'animation (prise physique : une main, deux mains, lame, hampe, arc…), distinct du GROUPE
 * de règles (`src/engine/weaponGroup.ts`) : son vocabulaire est `maniementSchema` (`src/data/schemas/grammaire/valeurs/enums.ts`) ;
 * il se lit sur la FORME dessinée (racine de `apparences.json`), qui encode la prise (`maniementDeLaForme`).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Maniement } from '../data/schemas/grammaire/valeurs/enums';
import { maniementSchema, roleAmbiantSchema } from '../data/schemas/grammaire/valeurs/enums';

/** Rôles de combat : un clip chacun. */
export const ROLES_DE_COMBAT = Object.freeze(['melee', 'tir', 'incantation', 'esquive', 'parade', 'coup', 'marche', 'repos'] as const);

/** Styles d'incantation. */
export const STYLES_DE_SORT = Object.freeze(['trait', 'benediction'] as const);

export const ROLES_D_ANIMATION = Object.freeze([...ROLES_DE_COMBAT, 'mort', ...roleAmbiantSchema.options, ...STYLES_DE_SORT] as const);
export type RoleDAnimation = (typeof ROLES_D_ANIMATION)[number];

/** Les maniements, dans l'ordre de leur déclaration (`maniementSchema`). */
export const MANIEMENTS: readonly Maniement[] = maniementSchema.options;

/** Le maniement que déclare la racine de la forme `forme` (`apparences.json`), elle-même ou celle dont elle est une
 *  variante (`forme`), aucun sans déclaration. */
export function maniementDeLaForme(forme: string, cat: Catalogue = catalogueDuProcessus()): Maniement | undefined {
  const apparence = entreeDe('apparences', forme, cat);
  return (apparence?.shape ? entreeDe('apparences', apparence.shape.id, cat) : apparence)?.maniement;
}
