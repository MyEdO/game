import type { Combatant, ItemInstance, Weapon, WeaponLoadout } from '../types';
import { maniementRetenu } from '../weaponGroup';
import type { ManiementRetenu } from '../weaponGroup';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDuCoeurDe, entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { groupeDeLArme } from '../../data/schemas/catalogue/objets';
import { porteLeMarqueur } from '../../data/schemas/catalogue/marqueurs';
import type { Maniement } from '../../data/schemas/grammaire/valeurs/enums';
import { secondaireAvecSangle, qualiteACapacite } from '../qualities/dispatch';
import { maniementDuProfil } from './profilEffectif';

/** Contexte de MANIEMENT d'une arme : son porteur est-il monté (LDB 62 l.141), et le maniement alternatif
 *  retenu (`maniementRetenu`), qui peut la tenir à une main (AA 59 l.7) — lus par `weaponHands`. */
export interface ContexteDeManiement { mounted?: boolean; maniement?: ManiementRetenu }

/** Mains qu'occupe une arme : une à un porteur monté pour une arme à deux mains d'un Groupe `uneMainMonte`, celles du
 *  maniement retenu, sinon sa latéralité typée (`hands`, née de `TrappingData.hands` sur l'instance), sinon son Groupe
 *  (`groupeDeLArme`, marqueur `deuxMains`) pour une arme sans `hands` (statbloc, arme synthétique). LDB 62 ; LDB 62 l.141 ;
 *  CRB 086 l.23 ; AA 59 l.7 */
export function weaponHands(
  it: Pick<Weapon, 'hands' | 'subType' | 'weaponGroup'>, ctx: ContexteDeManiement | undefined, cat: Catalogue,
): 1 | 2 {
  const groupe = groupeDeLArme(it, cat);
  if (ctx?.mounted && it.hands === 2 && !!groupe && porteLeMarqueur('weaponGroup', 'uneMainMonte', groupe, cat)) return 1;
  if (ctx?.maniement?.mains) return ctx.maniement.mains; // AA 59 l.7
  if (it.hands === 1 || it.hands === 2) return it.hands;
  return !!groupe && porteLeMarqueur('weaponGroup', 'deuxMains', groupe, cat) ? 2 : 1;
}

/** Arme portée par `c` : ses mains (`hands`), ses Groupes (`manieAussi`, `weaponGroup`, `subType`), ses Atouts et
 *  Défauts (`qualities`). */
type ArmePortee = Pick<ItemInstance, 'trappingId' | 'hands' | 'subType' | 'manieAussi' | 'weaponGroup' | 'qualities'>;

/** Contexte de maniement de l'arme `it` tenue par `c` : son fait monté (`c.mountId`) et le maniement
 *  retenu ; `uneSeuleMain` : une seule main peut la tenir (l'autre occupée ou perdue). */
export function contexteDuPorteur(c: Combatant, it: ArmePortee, uneSeuleMain: boolean, cat: Catalogue): ContexteDeManiement {
  const duCoeur = entreeDuCoeurDe('trappings', it.trappingId, cat);
  const arme = { ...it, manieAussi: maniementDuProfil(it, duCoeur, entreeDe('trappings', duCoeur?.id, cat)) };
  return { mounted: !!c.mountId, maniement: maniementRetenu(c, arme, uneSeuleMain ? 1 : undefined, cat) };
}

/** Mains qu'occupe l'arme `it` tenue par `c` (`contexteDuPorteur`). LDB 62 l.141 ; AA 59 l.7 */
export function mainsDuPorteur(c: Combatant, it: ArmePortee, uneSeuleMain = false, cat: Catalogue = catalogueDuProcessus()): 1 | 2 {
  return weaponHands(it, contexteDuPorteur(c, it, uneSeuleMain, cat), cat);
}

/** La main principale du set `lo` tient, pour son porteur `c`, une arme qu'aucun maniement ne tient à une
 *  main (plus de main secondaire). */
export function setADeuxMains(c: Combatant, lo: WeaponLoadout, cat: Catalogue = catalogueDuProcessus()): boolean {
  const main = lo.main ? (c.items ?? []).find((i) => i.uid === lo.main) : undefined;
  return !!main && mainsDuPorteur(c, main, true, cat) === 2;
}

/** L'arme à distance `it` frappe-t-elle aussi au contact (`derivedWeapon`) ? CRB 086 l.64 */
const frappeAuContact = ({ derivedWeapon: d }: Pick<ItemInstance, 'derivedWeapon'>, cat: Catalogue): boolean =>
  !!d && ('id' in d ? entreeDe('trappings', d.id, cat)?.categorie : d.type) === 'melee';

/** LDB 14 l.136 ; CRB 036 l.209 */
export function isOffHandEligible(it: ItemInstance, cat: Catalogue = catalogueDuProcessus(), sangle?: ItemInstance): boolean {
  if (it.kind !== 'melee' && it.kind !== 'distance') return false;
  if (weaponHands(it, undefined, cat) !== 1) return false;
  if (sangle) return secondaireAvecSangle(sangle, it, cat);
  if (it.kind === 'melee' || frappeAuContact(it, cat)) return true;
  return qualiteACapacite(it, 'canFireWhileEngaged', cat) !== undefined;
}

/** Le maniement que déclare la racine de la forme `forme` (`apparences.json`), elle-même ou celle dont elle est une
 *  variante (`forme`), aucun sans déclaration. */
export function maniementDeLaForme(forme: string, cat: Catalogue = catalogueDuProcessus()): Maniement | undefined {
  const apparence = entreeDe('apparences', forme, cat);
  return (apparence?.shape ? entreeDe('apparences', apparence.shape.id, cat) : apparence)?.maniement;
}
