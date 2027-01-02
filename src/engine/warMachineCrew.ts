/**
 * ÉQUIPE des machines de guerre (ADE II 26-29 « Le théâtre de la guerre » l.233) ; la pénalité d'Équipe
 * incomplète est une rangée de la règle `equipe-incomplete-machine-de-guerre`. 3ᵉ courbe de sous-effectif, DISTINCTE de
 * `crewedPenalty` (AA/MDG 58, `engine/crewedWeapon.ts` : recharge ×2 + Défauts escaladés) et
 * `undercrewPenalty` (MDG 71-77, `engine/crewMorale.ts` : tranches de 10 % → DR navire plafonné) — PAS de
 * réutilisation de leur mécanique, ni de la Qualité `arme-d-equipe` (qui porterait leur courbe à elles).
 * L'Équipe requise vit en DONNÉE sur l'arme via la Qualité `equipe` (Indice = effectif requis).
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Combatant, ShipPoste, Weapon } from './types';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import { hasWeaponGroupSkill } from './modeDeCombat';
import { crewedFireWeapon } from './crewedWeapon';
import { mannedPosteWeapon } from './items/postes';
import { crewedTeamIndice, qualiteACapacite, type QualityCarrier } from './qualities/dispatch';
import { exposedCrew } from './shipCritical';

/** Dégradation d'une machine de guerre ADE II en sous-effectif. */
export interface WarMachineCrewPenalty {
  /** Équipe incomplète : la pénalité de la règle `equipe-incomplete-machine-de-guerre` s'applique. */
  incomplete: boolean;
  /** Inutilisable : moins de la moitié de l'Équipe requise est présente. */
  unusable: boolean;
}

/** Pénalité de sous-effectif d'une machine de guerre (ADE II 29 l.124). `present` = effectif présent
 *  (headcount brut — le RAW ne pose ICI aucune exigence de Compétence, à la différence d'AA 79 l.5/MDG 58 l.7),
 *  `required` = Équipe requise (Indice de la Qualité `equipe`). PUR. */
export function warMachineCrewPenalty(present: number, required: number): WarMachineCrewPenalty {
  if (required <= 0) return { incomplete: false, unusable: false };
  const p = Math.max(0, present);
  return { incomplete: p < required, unusable: p < required / 2 };
}

/** ADE II 29 l.124 */
export function warMachineCrewRequired(w: Pick<Weapon, 'qualities'> | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return qualiteACapacite(w, 'posteServi', cat)?.indice ?? 0;
}

/** ADE II 29 l.124 */
export function warMachineFireWeapon(weapon: Weapon, present: number, cat: Catalogue = catalogueDuProcessus()): Weapon {
  const required = warMachineCrewRequired(weapon, cat);
  if (required <= 0) return weapon;
  return warMachineCrewPenalty(present, required).incomplete ? { ...weapon, crewTeamIncomplete: true } : weapon;
}

/** L'équipe que demande une pièce, au moins un homme. ADE II 29 l.124 ; AA 79 l.5 */
export const equipeDeLaPiece = (piece: QualityCarrier, cat: Catalogue): number => Math.max(1, warMachineCrewRequired(piece, cat), crewedTeamIndice(piece, cat));

/** Les servants d'une pièce en état d'agir (`exposedCrew`), et parmi eux ceux qui ont la Compétence de son Groupe.
 *  AA 78 l.13, AA 79 l.5 ; MDG 58 l.7 */
export interface ServiceDeLaPiece {
  aptes: number;
  qualifies: number;
  /** La nacelle qui porte la pièce est instable (`ShipPoste.instable`). DPG 29 l.38 */
  instable?: true;
}

/** Le service de `poste`, que `chef` commande, parmi `combatants` ; une pièce sans Groupe n'exige aucune Compétence. PUR. */
export function serviceDeLaPiece(poste: ShipPoste, chef: Combatant, combatants: readonly Combatant[], cat: Catalogue): ServiceDeLaPiece {
  const aptes = exposedCrew((poste.crewIds ?? []).flatMap((id) => combatants.find((c) => c.id === id) ?? []));
  const engin = poste.item.weaponGroup ? mannedPosteWeapon(chef, poste, cat) : undefined;
  return { aptes: aptes.length, qualifies: engin ? aptes.filter((c) => hasWeaponGroupSkill(c, engin, 'distance', cat)).length : aptes.length, ...(poste.instable ? { instable: true } : {}) };
}

/** `weapon` telle que la tire ce service : l'Arme d'équipe, la machine de guerre, les servants manquants et la nacelle instable. Partagé par le
 *  tir d'une pièce et la bordée. MDG 58 l.13-25 ; ADE II 29 l.124 ; DPG 27 l.7 ; DPG 29 l.38 */
export function armeServie(weapon: Weapon, { aptes, qualifies, instable }: ServiceDeLaPiece, cat: Catalogue): Weapon {
  const manquants = entreeDe('siegeEngines', weapon.trappingId, cat)?.malusParServant ? equipeDeLaPiece(weapon, cat) - qualifies : 0;
  const servie = warMachineFireWeapon(crewedFireWeapon(weapon, qualifies, cat), aptes, cat);
  return { ...servie, ...(manquants > 0 ? { servantsManquants: manquants } : {}), ...(instable ? { nacelleInstable: true } : {}) };
}
