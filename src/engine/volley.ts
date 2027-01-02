/**
 * VOLÉE DE BORDÉE — « Tir de batterie » (MDG 73 l.73), résolution PURE : ne mute RIEN. Le Test d'équipage
 * (`dr`, `success`, MDG 72 l.9) tient lieu du jet pour toucher de chaque pièce : la volée rend l'ISSUE de chaque
 * pièce, et l'appelant fait tomber son dé, puis naître chaque coup (`toucheAuJetPose`, MDG 57 l.11, EDOC 047 l.23) sur la
 * cible vivante, juste avant de l'appliquer par la couture du coup (`applyAttackResult`).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { lignesDuService } from './modificateursDAttaque';
import { issueAgregee, type TestResult } from './tests';
import { attackDRAdjust } from './qualities/dispatch';
import { auService, mannedPosteWeapon } from './items/postes';
import { loadedAmmo, porteeDeTir, weaponWithAmmo } from './items/munitions';
import { ligneAuDR } from './reglesChiffrees';
import { armeServie, equipeDeLaPiece, serviceDeLaPiece } from './warMachineCrew';
import { armeSousLaConsequence, sansEquipe } from './weaponDamage';
import { exposedCrew } from './shipCritical';
import { sommeDesModificateursDR } from './types';
import type { Combatant, ShipPoste, Weapon, ItemInstance } from './types';

/** Le tir d'une pièce dans une salve : son tireur, son arme et son issue. */
export interface VolleyShot {
  /** Chef de pièce, ou représentant de l'équipage abstrait (MDG 72 l.32) : l'attaquant du coup. */
  tireur: Combatant;
  /** Arme EFFECTIVE de la pièce (munition + sous-effectif). */
  weapon: Weapon;
  /** L'issue du tir de la pièce, avant son dé (MDG 73 l.73). */
  issue: Pick<TestResult, 'sl' | 'success'>;
  /** uid de la pièce (`item.uid`) — pour la décharger après le tir. */
  posteUid: string;
  /** Munition TIRÉE — consommée par l'appelant (MDG 57 l.45-59). */
  ammo?: ItemInstance;
  /** Recharge effective de la pièce. */
  reload: number;
}

/** Ceux du bord qui servent à l'échelle de la mer une pièce sans servant nommé, son tireur en tête ; absents à toute autre
 *  échelle. MDG 72 l.32 */
export type EquipageAbstrait = readonly Combatant[] | undefined;

/** Qui sert la pièce `poste` parmi l'équipage `crew` : son tireur (`VolleyShot.tireur`), ses servants, et si l'équipage
 *  `abstrait` la sert ; `null` d'une pièce que nul ne sert. MDG 72 l.32 */
function servantsDuPoste(poste: ShipPoste, crew: Combatant[], abstrait: EquipageAbstrait): { tireur: Combatant; servants: Combatant[]; abstract: boolean } | null {
  const parId = (id: string | undefined): Combatant | undefined => crew.find((c) => c.id === id);
  const servants = exposedCrew((poste.crewIds ?? []).map(parId).filter((c): c is Combatant => !!c));
  const abstraits = servants.length ? [] : abstrait ?? [];
  if (!servants.length && !abstraits.length) return null;
  return { tireur: parId(poste.crewIds?.[0]) ?? [...servants, ...abstraits][0], servants, abstract: abstraits.length > 0 };
}

/** La portée (m) de la pièce `poste` de `ship` : celle de la munition qu'elle porte (`porteeDeTir`), aux mains de qui la
 *  sert (`servantsDuPoste`), à défaut du navire. `null` pour une pièce sans portée. LDB 62 l.196-204 ; MDG 57 l.45-59 */
export function porteeDeLaPiece(ship: Combatant, poste: ShipPoste, crew: Combatant[], abstrait: EquipageAbstrait, cat: Catalogue): number | null {
  const weapon = mannedPosteWeapon(ship, poste, cat);
  const tireur = auService(servantsDuPoste(poste, crew, abstrait)?.tireur ?? ship, poste);
  return weapon ? porteeDeTir((id) => entreeDe('trappings', id, cat), tireur, weapon, cat) : null;
}

/** Chaque pièce de `postes` que l'équipage `crew` du navire `firingShip` peut servir : son tireur et l'arme qu'il tire,
 *  munition, sous-effectif et pièce sans équipe compris. MDG 72 l.32 ; AA 78 l.15 */
export function piecesServies(firingShip: Combatant, postes: readonly ShipPoste[], crew: Combatant[], abstrait: EquipageAbstrait, cat: Catalogue): Pick<VolleyShot, 'tireur' | 'weapon' | 'ammo' | 'posteUid'>[] {
  return postes.flatMap((poste) => {
    const servie = servantsDuPoste(poste, crew, abstrait);
    const nue = servie && mannedPosteWeapon(firingShip, poste, cat);
    if (!servie || !nue) return [];
    const { tireur, servants, abstract } = servie;
    const ammo = loadedAmmo((id) => entreeDe('trappings', id, cat), auService(tireur, poste), nue, cat);
    const chargee = ammo ? weaponWithAmmo(nue, ammo, cat) : nue;
    const plein = equipeDeLaPiece(chargee, cat);
    const service = abstract ? { aptes: plein, qualifies: plein, ...(poste.instable ? { instable: true as const } : {}) } : serviceDeLaPiece(poste, tireur, servants, cat);
    const armee = armeServie(chargee, service, cat);
    return [{ tireur, weapon: sansEquipe(service.qualifies) ? armeSousLaConsequence(armee, armee.perteSansEquipe) : armee, ammo, posteUid: poste.item.uid }];
  });
}

/**
 * Résout la volée d'une bordée. `firingShip` = navire tireur ; `postes` = pièces du bord qui porte ;
 * `dr` = DR partagé du Test d'équipage ; `success` = ce Test est-il réussi (`crewTestSuccess`, MDG 72 l.9) ;
 * `crew` = équipage tireur. PUR, sans dé.
 *
 * L'équipage `abstrait` sert à l'Indice plein une pièce sans servant. MDG 72 l.32
 */
export function resolveVolley(
  firingShip: Combatant, postes: ShipPoste[], dr: number, success: boolean,
  crew: Combatant[],
  abstrait?: EquipageAbstrait,
  cat: Catalogue = catalogueDuProcessus(),
): VolleyShot[] {
  return piecesServies(firingShip, postes, crew, abstrait, cat).map((piece) => {
    const gunDR = dr + sommeDesModificateursDR([...attackDRAdjust(piece.weapon, success, cat), ...lignesDuService(piece.weapon, cat).map(ligneAuDR)]); // LDB 62 l.286, l.321
    return { ...piece, issue: issueAgregee(gunDR, success), reload: piece.weapon.reload ?? 0 };
  });
}
