/**
 * L'ÉLAN d'un combattant (`Combatant.advantage`) : sa seule porte. LDB 14 l.193-219 ; AA 11.
 */
import type { Combatant } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { bonus, effectiveChar } from './characteristics';

declare const MARQUE_ELAN: unique symbol;

/** L'élan d'un porteur : un entier naturel au runtime, opaque au type. Seules les portes de ce module en fabriquent ;
 *  il se lit par `elanDe`. */
export interface Elan {
  readonly [MARQUE_ELAN]: true;
}

/** Le porteur d'un élan qu'une porte de ce module écrit. */
type Inscriptible = { advantage: Elan };

// eslint-disable-next-line murs/marques -- #6163 : l'unique cast de `Elan` — les portes de ce module (cf. JSDoc de `Elan`) le frappent ici.
const enElan = (n: number): Elan => n as unknown as Elan;
const valeur = (e: Elan | number): number => e as unknown as number;
/** `total` sous la forme de `avant` : au runtime, un élan est son nombre. */
const memeForme = <T extends Elan | number>(total: number): T => total as unknown as T;
const inscrire = (c: Inscriptible, n: number): void => {
  c.advantage = enElan(n);
};

export const ELAN_NUL: Elan = enElan(0);

/** L'élan que porte `c`. */
export const elanDe = (c: Pick<Combatant, 'advantage'>): number => valeur(c.advantage);

/** L'élan relu d'une sauvegarde ou d'un JSON chargé : un entier naturel, sinon nul. */
export const elanLu = (v: unknown): Elan => (Number.isInteger(v) && (v as number) >= 0 ? enElan(v as number) : ELAN_NUL);

/** Le plafond d'élan de `c` ; sans porteur à fiche, le plafond fixe. LDB 14 l.197-198 */
export function plafondDElan(c: Combatant | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return c && regle('combat-plafond-avantage-bi', cat) ? bonus(effectiveChar(c, 'initiative', cat)) : regle('combat-plafond-avantage', cat);
}

/** L'élan `avant` après un gain de `n`, sous `plafond`. LDB 14 l.198 */
export function elanApresGain<T extends Elan | number>(avant: T, n: number, plafond: number): T {
  const de = valeur(avant);
  return memeForme(n > 0 ? Math.min(plafond, de + n) : de);
}

/** L'élan `avant` après une perte de `n`, ou de tout, plancher 0. LDB 14 l.219 */
export function elanApresPerte<T extends Elan | number>(avant: T, n: number | 'tout'): T {
  const de = valeur(avant);
  return memeForme(Math.max(0, de - (n === 'tout' ? de : n)));
}

/** `c` gagne `n` d'élan, sous son plafond (`plafondDElan`). LDB 14 l.198 */
export function gagnerLElan(c: Combatant, n: number, cat: Catalogue = catalogueDuProcessus()): void {
  inscrire(c, elanApresGain(elanDe(c), n, plafondDElan(c, cat)));
}

/** `c` perd `n` d'élan, ou tout. LDB 14 l.219 */
export function perdreLElan(c: Combatant, n: number | 'tout'): void {
  inscrire(c, elanApresPerte(elanDe(c), n));
}

/** `c` porte au moins `n` d'élan, sans plafond. MDG 16 l.11 ; AA 11 l.30 */
export function completerLElan(c: Combatant, n: number): void {
  if (elanDe(c) < n) inscrire(c, n);
}

/** `c` porte l'élan `n`, déjà résolu : la projection d'une réserve de camp (`mirrorPools`), un fait d'Avantage appliqué,
 *  une simulation. AA 11 l.11-13 */
export function poserLElan(c: Inscriptible, n: number): void {
  inscrire(c, n);
}
