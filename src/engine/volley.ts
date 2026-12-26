/**
 * VOLÉE DE BORDÉE — « Tir de batterie » (MDG 14 l.128), résolution PURE : ne mute RIEN. Le Test d'équipage
 * (`dr`, `success`, MDG 14 l.13) tient lieu du jet pour toucher de chaque pièce : la volée rend le JET de chaque
 * pièce, et l'appelant fait naître chaque coup (`toucheAuJetPose`, MDG 12 l.377, EDOC 07 l.332) sur la cible
 * vivante, juste avant de l'appliquer par la couture du coup (`applyAttackResult`).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { d100, type RNG } from './dice';
import type { JetDePiece } from './combat';
import { issueAgregee } from './tests';
import { attackDRAdjust, crewedTeamIndice } from './qualities/dispatch';
import { mannedPosteWeapon, loadedAmmo, weaponWithAmmo } from './items';
import { crewedFireWeapon } from './crewedWeapon';
import { armeSousLaConsequence, sansEquipe } from './weaponDamage';
import { exposedCrew } from './shipCritical';
import type { Combatant, ShipPoste, Weapon, ItemInstance } from './types';

export interface VolleyShot {
  /** Chef de pièce, ou représentant de l'équipage abstrait (MDG 14 l.39) : l'attaquant du coup. */
  tireur: Combatant;
  /** Arme EFFECTIVE de la pièce (munition + sous-effectif). */
  weapon: Weapon;
  /** Le jet de la pièce (MDG 14 l.128). */
  jet: JetDePiece;
  /** uid de la pièce (`item.uid`) — pour la décharger après le tir. */
  posteUid: string;
  /** Munition TIRÉE — consommée par l'appelant (MDG 12 l.412-426). */
  ammo?: ItemInstance;
  /** Recharge effective de la pièce. */
  reload: number;
}

/**
 * Résout la volée d'une bordée. `firingShip` = navire tireur ; `postes` = pièces du bord qui porte ;
 * `dr` = DR partagé du Test d'équipage ; `success` = ce Test est-il réussi (`crewTestSuccess`, MDG 14 l.13) ;
 * `crew` = équipage tireur. PUR (RNG injecté).
 *
 * `opts.merScale` (MDG 14 l.39) : une pièce sans servant est servie par l'équipage abstrait, à l'Indice plein.
 */
export function resolveVolley(
  firingShip: Combatant, postes: ShipPoste[], dr: number, success: boolean,
  crew: Combatant[], rng: RNG,
  opts: { merScale?: boolean } = {},
  cat: Catalogue = catalogueDuProcessus(),
): VolleyShot[] {
  const byId = new Map(crew.map((c) => [c.id, c] as const));
  const shipCrew = exposedCrew(crew);
  const shots: VolleyShot[] = [];
  for (const poste of postes) {
    const servants = exposedCrew((poste.crewIds ?? []).map((id) => byId.get(id)).filter((c): c is Combatant => !!c));
    const abstract = !!opts.merScale && !servants.length && shipCrew.length > 0; // MDG 14 l.39
    if (!servants.length && !abstract) continue;
    let weapon = mannedPosteWeapon(firingShip, poste, cat);
    if (!weapon) continue;
    const tireur = byId.get((poste.crewIds ?? [])[0]) ?? (abstract ? shipCrew[0] : servants[0]);
    const ammo = loadedAmmo((id) => entreeDe('trappings', id, cat), tireur, weapon, cat);
    if (ammo) weapon = weaponWithAmmo(weapon, ammo, cat);
    const presents = abstract ? crewedTeamIndice(weapon, cat) : servants.length;
    weapon = crewedFireWeapon(weapon, presents, cat);
    if (sansEquipe(presents)) weapon = armeSousLaConsequence(weapon, weapon.perteSansEquipe); // AA 10 l.148
    const gunDR = dr + attackDRAdjust(weapon, success, cat); // LDB 62 l.288, l.323
    const jet: JetDePiece = { piece: true, label: 'Tir de batterie', base: 0, modifier: 0, target: 0, roll: d100(rng), ...issueAgregee(gunDR, success) };
    shots.push({ tireur, weapon, ammo, jet, posteUid: poste.item.uid, reload: weapon.reload ?? 0 });
  }
  return shots;
}
