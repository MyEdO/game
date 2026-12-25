/**
 * VOLÉE DE BORDÉE — « Tir de batterie » (MDG 14 l.128), résolution PURE : ne mute RIEN. Le Test d'équipage
 * (`dr`, `success`, MDG 14 l.13) tient lieu du jet pour toucher de chaque pièce : la volée rend le JET de chaque
 * pièce, et l'appelant fait naître chaque coup (`toucheAuJetPose`, MDG 12 l.375, EDOC 07 l.332) sur la cible
 * vivante, juste avant de l'appliquer par la couture du coup (`applyAttackResult`).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { d100, type RNG } from './dice';
import { lignesDuService, type JetDePiece } from './combat';
import { issueAgregee } from './tests';
import { attackDRAdjust } from './qualities/dispatch';
import { mannedPosteWeapon, loadedAmmo, porteeDeTir, weaponWithAmmo } from './items';
import { ligneAuDR } from './reglesChiffrees';
import { armeServie, equipeDeLaPiece, serviceDeLaPiece } from './warMachineCrew';
import { armeSousLaConsequence, sansEquipe } from './weaponDamage';
import { exposedCrew, occupantsExposes } from './shipCritical';
import { sommeDesModificateursDR } from './types';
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
  /** Munition TIRÉE — consommée par l'appelant (MDG 12 l.410-424). */
  ammo?: ItemInstance;
  /** Recharge effective de la pièce. */
  reload: number;
}

/** Qui sert `poste` : ses servants exposés, à défaut l'équipage abstrait à l'échelle de la mer, et celui qui tire. */
function quiSertLaPiece(poste: ShipPoste, crew: Combatant[], merScale: boolean | undefined, cat: Catalogue): { tireur: Combatant; servants: Combatant[]; abstract: boolean } | undefined {
  const servants = exposedCrew((poste.crewIds ?? []).map((id) => crew.find((c) => c.id === id)).filter((c): c is Combatant => !!c));
  const abstract = !!merScale && !servants.length; // MDG 14 l.39
  const tireur = servants[0] ?? (abstract ? occupantsExposes(crew, cat)[0] : undefined);
  return tireur && { tireur, servants, abstract };
}

/** La portée (m) de la pièce `poste` de `ship` : celle de la munition qu'elle porte (`porteeDeTir`), aux mains de qui la
 *  sert (`quiSertLaPiece`), à défaut du navire. `null` pour une pièce sans portée. LDB 62 l.198-206 ; MDG 12 l.410-424 */
export function porteeDeLaPiece(ship: Combatant, poste: ShipPoste, crew: Combatant[], opts: { merScale?: boolean }, cat: Catalogue): number | null {
  const weapon = mannedPosteWeapon(ship, poste, cat);
  const tireur: Combatant = { ...(quiSertLaPiece(poste, crew, opts.merScale, cat)?.tireur ?? ship), mannedPoste: poste };
  return weapon ? porteeDeTir((id) => entreeDe('trappings', id, cat), tireur, weapon, cat) : null;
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
  const shots: VolleyShot[] = [];
  for (const poste of postes) {
    const servie = quiSertLaPiece(poste, crew, opts.merScale, cat);
    if (!servie) continue;
    const { tireur, servants, abstract } = servie;
    let weapon = mannedPosteWeapon(firingShip, poste, cat);
    if (!weapon) continue;
    const servant = tireur.id === poste.crewIds?.[0] ? { ...tireur, mannedPoste: poste } : tireur;
    const ammo = loadedAmmo((id) => entreeDe('trappings', id, cat), servant, weapon, cat);
    if (ammo) weapon = weaponWithAmmo(weapon, ammo, cat);
    const plein = equipeDeLaPiece(weapon, cat);
    const service = abstract ? { aptes: plein, qualifies: plein } : serviceDeLaPiece(poste, tireur, servants, cat);
    weapon = armeServie(weapon, service, cat);
    if (sansEquipe(service.qualifies)) weapon = armeSousLaConsequence(weapon, weapon.perteSansEquipe); // AA 10 l.148
    const gunDR = dr + attackDRAdjust(weapon, success, cat) + sommeDesModificateursDR(lignesDuService(weapon, cat).map(ligneAuDR)); // LDB 62 l.288, l.323
    const jet: JetDePiece = { piece: true, label: 'Tir de batterie', base: 0, modifier: 0, target: 0, roll: d100(rng), ...issueAgregee(gunDR, success) };
    shots.push({ tireur, weapon, ammo, jet, posteUid: poste.item.uid, reload: weapon.reload ?? 0 });
  }
  return shots;
}
