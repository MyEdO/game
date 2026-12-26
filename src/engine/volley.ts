/**
 * VOLÉE DE BORDÉE — « Tir de batterie » (MDG 14 l.128), résolution PURE : ne mute RIEN. Le Test d'équipage
 * (`dr`, `success`, MDG 14 l.13) tient lieu du jet pour toucher de chaque pièce : la volée rend le JET de chaque
 * pièce, et l'appelant fait naître chaque coup (`toucheAuJetPose`, MDG 12 l.377, EDOC 07 l.332) sur la cible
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
  /** Munition TIRÉE — consommée par l'appelant (MDG 12 l.412-426). */
  ammo?: ItemInstance;
  /** Recharge effective de la pièce. */
  reload: number;
}

/** Qui sert la pièce `poste` parmi l'équipage `crew` : son tireur (`VolleyShot.tireur`), ses servants, et si l'équipage
 *  abstrait la sert ; `null` d'une pièce que nul ne sert. MDG 14 l.39 */
function servantsDuPoste(poste: ShipPoste, crew: Combatant[], merScale: boolean | undefined, cat: Catalogue): { tireur: Combatant; servants: Combatant[]; abstract: boolean } | null {
  const parId = (id: string | undefined): Combatant | undefined => crew.find((c) => c.id === id);
  const servants = exposedCrew((poste.crewIds ?? []).map(parId).filter((c): c is Combatant => !!c));
  const abstraits = merScale && !servants.length ? occupantsExposes(crew, cat) : [];
  if (!servants.length && !abstraits.length) return null;
  return { tireur: parId(poste.crewIds?.[0]) ?? [...servants, ...abstraits][0], servants, abstract: abstraits.length > 0 };
}

/** La portée (m) de la pièce `poste` de `ship` : celle de la munition qu'elle porte (`porteeDeTir`), aux mains de qui la
 *  sert (`servantsDuPoste`), à défaut du navire. `null` pour une pièce sans portée. LDB 62 l.198-206 ; MDG 12 l.412-426 */
export function porteeDeLaPiece(ship: Combatant, poste: ShipPoste, crew: Combatant[], opts: { merScale?: boolean }, cat: Catalogue): number | null {
  const weapon = mannedPosteWeapon(ship, poste, cat);
  const tireur: Combatant = { ...(servantsDuPoste(poste, crew, opts.merScale, cat)?.tireur ?? ship), mannedPoste: poste };
  return weapon ? porteeDeTir((id) => entreeDe('trappings', id, cat), tireur, weapon, cat) : null;
}

/** Chaque pièce de `postes` que l'équipage `crew` du navire `firingShip` peut servir : son tireur et l'arme qu'il tire,
 *  munition, sous-effectif et pièce sans équipe compris. MDG 14 l.39 ; AA 10 l.148 */
export function piecesServies(firingShip: Combatant, postes: readonly ShipPoste[], crew: Combatant[], merScale: boolean | undefined, cat: Catalogue): Pick<VolleyShot, 'tireur' | 'weapon' | 'ammo' | 'posteUid'>[] {
  return postes.flatMap((poste) => {
    const servie = servantsDuPoste(poste, crew, merScale, cat);
    const nue = servie && mannedPosteWeapon(firingShip, poste, cat);
    if (!servie || !nue) return [];
    const { tireur, servants, abstract } = servie;
    const ammo = loadedAmmo((id) => entreeDe('trappings', id, cat), tireur.id === poste.crewIds?.[0] ? { ...tireur, mannedPoste: poste } : tireur, nue, cat);
    const chargee = ammo ? weaponWithAmmo(nue, ammo, cat) : nue;
    const plein = equipeDeLaPiece(chargee, cat);
    const service = abstract ? { aptes: plein, qualifies: plein } : serviceDeLaPiece(poste, tireur, servants, cat);
    const armee = armeServie(chargee, service, cat);
    return [{ tireur, weapon: sansEquipe(service.qualifies) ? armeSousLaConsequence(armee, armee.perteSansEquipe) : armee, ammo, posteUid: poste.item.uid }];
  });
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
  return piecesServies(firingShip, postes, crew, opts.merScale, cat).map((piece) => {
    const gunDR = dr + attackDRAdjust(piece.weapon, success, cat) + sommeDesModificateursDR(lignesDuService(piece.weapon, cat).map(ligneAuDR)); // LDB 62 l.288, l.323
    const jet: JetDePiece = { piece: true, label: 'Tir de batterie', base: 0, modifier: 0, target: 0, roll: d100(rng), ...issueAgregee(gunDR, success) };
    return { ...piece, jet, reload: piece.weapon.reload ?? 0 };
  });
}
