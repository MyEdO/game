import type { Combatant, ItemInstance, Weapon, ShipPoste, AuthoredShipPoste } from '../types';
import { cannotWieldTwoHanded } from '../trauma';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe } from '../../data/schemas/catalogue/catalogue';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { weaponHands } from './maniement';
import { weaponFromItem } from './lots';
import { instanceDuGabarit, gabaritDuCatalogue, itemFromTrappingById } from './gabarit';

/** `c` à la pièce `poste` : lui-même quand il la sert, sinon pour le temps d'un tir ou d'une recharge de l'équipage abstrait. MDG 72 l.34 */
export const auService = (c: Combatant, poste: ShipPoste): Combatant => (c.mannedPoste?.item.uid === poste.item.uid ? c : { ...c, mannedPoste: poste });

/**
 * Arme dérivée d'un poste d'artillerie SERVI (`mannedPoste`, MDG 54-70) — taguée `mountSide = poste.side`,
 * profil et altérations de l'instance repliés par la projection UNIQUE `weaponFromItem`. Builder PARTAGÉ par
 * `recomputeLoadout` (chefs héros) ET `applyShipPostes` (octroi DIRECT aux chefs à statbloc qui ne recomputent
 * pas) → le canon apparaît de la MÊME façon quel que soit le `kind`. PUR.
 */
export function mannedPosteWeapon(c: Combatant, poste: ShipPoste, cat: Catalogue = catalogueDuProcessus()): Weapon | undefined {
  const it: ItemInstance = { ...poste.item, mountSide: poste.side };
  if (it.destroyed) return undefined;
  if (weaponHands(it, undefined, cat) === 2 && cannotWieldTwoHanded(c, cat)) return undefined;
  return weaponFromItem(it, 'main', undefined, undefined, cat);
}

/**
 * Hydrate un poste de scène au spawn (#222) : profil du catalogue des engins et munitions du catalogue des objets.
 * La pièce reçoit `uidDeLaPlace` et chaque munition `<uidDeLaPlace>-<id>` (#2907).
 */
export function hydratePoste(a: AuthoredShipPoste, uidDeLaPlace: string, cat: Catalogue = catalogueDuProcessus()): ShipPoste {
  const { engin: { id: trappingId }, munitions: ammo, selectedAmmo, servants: _servants, ...etat } = a;
  const fiche = entreeDe('siegeEngines', trappingId, cat);
  if (!fiche) throw new Error(`[poste] Engin de siège inconnu « ${trappingId} » (#222)`);
  const poste: ShipPoste = { ...etat, item: instanceDuGabarit(gabaritDuCatalogue(fiche), uidDeLaPlace) };
  const uidDeLaMunition = (id: string) => `${uidDeLaPlace}-${id}`;
  if (ammo) {
    poste.ammo = Object.entries(ammo).map(([id, qty]) => {
      const munition = itemFromTrappingById(id, () => uidDeLaMunition(id), undefined, undefined, cat);
      if (!munition) throw new Error(`[poste] munition inconnue « ${id} » au coffre de « ${trappingId} » (#222)`);
      return { ...munition, qty };
    });
  }
  return selectedAmmo ? { ...poste, ammoUid: uidDeLaMunition(selectedAmmo.id) } : poste;
}

/** Les `pieces` de la coque `idDeLaCoque`, chacune hydratée à son rang (`hydratePoste`). #222 */
export const hydraterLesPostes = (pieces: readonly AuthoredShipPoste[], idDeLaCoque: string, cat: Catalogue): ShipPoste[] =>
  pieces.map((a, i) => hydratePoste(a, `${idDeLaCoque}-poste-${i}`, cat));
