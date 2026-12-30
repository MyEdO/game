/** MDG 12 l.442-462 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Weapon, QualityInstance } from './types';
import { crewedTeamIndice, crewedTeamRedoublePenalty, reloadDRTarget } from './qualities/dispatch';

/** Dégradation d'une Arme d'équipe en sous-effectif (cumulatif). */
export interface CrewedPenalty {
  /** Facteur du temps de recharge : 1 = normal, 2 = doublé (ne se cumule pas au-delà). */
  reloadFactor: 1 | 2;
  /** Défauts AJOUTÉS par le sous-effectif (ids de qualité), dans l'ordre d'aggravation. */
  addFlaws: ('imprecise' | 'dangereuse')[];
}

/** MDG 12 l.450-462 */
export function crewedPenalty(present: number, indice: number): CrewedPenalty {
  const deficit = Math.max(0, indice - Math.max(0, present));
  const addFlaws: ('imprecise' | 'dangereuse')[] = [];
  if (deficit >= 2) addFlaws.push('imprecise');
  if (deficit >= 3) addFlaws.push('dangereuse');
  return { reloadFactor: deficit >= 1 ? 2 : 1, addFlaws };
}

/** MDG 12 l.450-462 */
export function crewedFireWeapon(weapon: Weapon, present: number, cat: Catalogue = catalogueDuProcessus()): Weapon {
  const indice = crewedTeamIndice(weapon, cat);
  if (indice <= 0) return weapon;
  const pen = crewedPenalty(present, indice);
  const has = (id: string) => weapon.qualities.some((q) => q.id === id);
  const added = pen.addFlaws.filter((f) => !has(f)).map((id) => ({ id }));
  const redoubled = pen.addFlaws.filter(has).length;
  const qualities: QualityInstance[] = [...weapon.qualities.filter((q) => q.id !== 'arme-d-equipe'), ...added];
  return {
    ...weapon,
    qualities,
    servieEnEquipe: true,
    reload: (weapon.reload ?? 0) * pen.reloadFactor,
    ...(redoubled ? { crewedTohitPenalty: (weapon.crewedTohitPenalty ?? 0) + crewedTeamRedoublePenalty(weapon, cat)! * redoubled } : null),
  };
}

/** L'indice de recharge de `arme` servie par `present` membres d'équipage (`crewedFireWeapon`), `reloadDRTarget`.
 *  LDB 62 l.335 ; CRB 086 l.296 ; MDG 12 l.450-462 ; AA 10 l.236-241 */
export function indiceDeRecharge(arme: Weapon, present: number | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return reloadDRTarget(present != null ? crewedFireWeapon(arme, present, cat) : arme, cat);
}
