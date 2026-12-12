/**
 * L'ÉLAN d'un combattant (`Combatant.advantage`) : sa seule porte. LDB 14 l.193-219 ; AA 11.
 */
import type { Combatant } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { coeurDeLaPartie, regleActive, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { bonus, effectiveChar } from './characteristics';
import type { Coeur } from './modeleDeProgression';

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

/** Les règles de combat réglées par le cœur qui touchent l'élan : celles qui le font gagner, perdre ou valoir, celles qui
 *  le dépensent ou s'en ouvrent, et les cœurs sous lesquels chacune joue. */
const REGLES_DE_L_ELAN = {
  opposeDeMeleeGagne: ['4e', '5e'], // LDB 13 l.123 ; CRB 037 l.11
  opposeGagneParEsquive: ['4e'], // LDB 13 l.123 ; CRB 037 l.11
  toucheSansOpposition: ['4e'], // LDB 13 l.125 ; LDB 15 l.66 ; LDB 14 l.209
  charge: ['4e', '5e'], // LDB 15 l.37 ; CRB 035 l.41
  fuiteAdverse: ['4e'], // LDB 15 l.63
  fuiteAdversesEngages: ['5e'], // CRB 035 l.57
  desengagementAdverseRate: ['4e'], // LDB 15 l.49
  desengagementAdversesRate: ['5e'], // CRB 035 l.51
  desengagementReussi: ['4e'], // LDB 15 l.49
  sortDuMemeDomaine: ['4e'], // LDB 46 l.125
  empoignadeGagnee: ['4e'], // LDB 14 l.208
  contenu: ['4e', '5e'], // CRB 116 l.15
  completeSansPlafond: ['4e'], // MDG 16 l.11
  opposeDeMeleePerdu: ['4e'], // LDB 14 l.219
  meleeRate: ['5e'], // CRB 037 l.17
  degats: ['4e', '5e'], // LDB 14 l.219 ; CRB 037 l.17
  etat: ['4e', '5e'], // LDB 16 l.7 ; CRB 037 l.17 ; CRB 042 l.7
  finDeRencontre: ['4e', '5e'], // LDB 14 l.219 ; CRB 037 l.17
  finDeRound: ['4e'], // LDB 14 l.219
  surnombre: ['4e'], // LDB 14 l.110
  pauseDuCombat: ['5e'], // CRB 037 l.17 ; CRB 035 l.31
  momentumAuCorpsACorps: ['5e'], // CRB 037 l.13
  uneAttaqueAcheteeParTour: ['5e'], // CRB 037 l.21
  secondeArmeParMomentum: ['5e'], // CRB 036 l.214
  desengagementParMomentum: ['5e'], // CRB 035 l.47
  desengagementParAvantageSuperieur: ['4e'], // LDB 15 l.47
  brisDEmpoignadeParAvantageSuperieur: ['4e'], // LDB 14 l.161 ; CRB 036 l.225
  desengagementParAcrobaties: ['5e'], // CRB 035 l.49
  fuiteDuLDB: ['4e'], // LDB 15 l.59-68
  fuiteDuCRB: ['5e'], // CRB 035 l.57
  leadership: ['5e'], // CRB 037 l.29
  porteBouclierDegats: ['4e'], // AA 13 l.84
  porteBouclierApresOpposeGagne: ['5e'], // CRB 021 l.592
  porteBouclierPreteSesPa: ['5e'], // CRB 021 l.592
} as const satisfies Record<string, readonly Coeur[]>;

/** Une règle de combat réglée par le cœur qui touche l'élan (`REGLES_DE_L_ELAN`). */
export type RegleDElan = keyof typeof REGLES_DE_L_ELAN;

/** La règle `r` joue-t-elle sous le cœur de la partie de `cat`. */
export const regleDElanJoue = (r: RegleDElan, cat: Catalogue): boolean =>
  (REGLES_DE_L_ELAN[r] as readonly Coeur[]).includes(coeurDeLaPartie(cat));

/** Le plafond de l'élan sans règle de plafond offerte. CRB 037 l.11 */
const PLAFOND_SANS_REGLE = 1;

/** Le plafond d'élan de `c` ; sans porteur à fiche, le plafond fixe. LDB 14 l.197-198 ; CRB 037 l.11 */
export function plafondDElan(c: Combatant | undefined, cat: Catalogue = catalogueDuProcessus()): number {
  return c && regleActive('combat-plafond-avantage-bi', cat) ? bonus(effectiveChar(c, 'initiative', cat)) : regleActive('combat-plafond-avantage', cat) ?? PLAFOND_SANS_REGLE;
}

/** L'élan `avant` après un gain de `n` par la règle `regle`, sous `plafond` ; `avant` si la règle ne joue pas. LDB 14 l.198 */
export function elanApresGain<T extends Elan | number>(avant: T, n: number, plafond: number, regle: RegleDElan, cat: Catalogue = catalogueDuProcessus()): T {
  const de = valeur(avant);
  return memeForme(n > 0 && regleDElanJoue(regle, cat) ? Math.min(plafond, de + n) : de);
}

/** L'élan `avant` après une perte de `n`, ou de tout, par la règle `regle`, plancher 0 ; `avant` si la règle ne joue
 *  pas. LDB 14 l.219 */
export function elanApresPerte<T extends Elan | number>(avant: T, n: number | 'tout', regle: RegleDElan, cat: Catalogue = catalogueDuProcessus()): T {
  const de = valeur(avant);
  return memeForme(regleDElanJoue(regle, cat) ? Math.max(0, de - (n === 'tout' ? de : n)) : de);
}

/** `c` gagne `n` d'élan par la règle `regle`, sous son plafond (`plafondDElan`). LDB 14 l.198 */
export function gagnerLElan(c: Combatant, n: number, regle: RegleDElan, cat: Catalogue = catalogueDuProcessus()): void {
  inscrire(c, elanApresGain(elanDe(c), n, plafondDElan(c, cat), regle, cat));
}

/** `c` perd `n` d'élan, ou tout, par la règle `regle`. LDB 14 l.219 */
export function perdreLElan(c: Combatant, n: number | 'tout', regle: RegleDElan, cat: Catalogue = catalogueDuProcessus()): void {
  inscrire(c, elanApresPerte(elanDe(c), n, regle, cat));
}

/** `c` porte au moins `n` d'élan : sans plafond si `completeSansPlafond` joue, sous son plafond (`plafondDElan`) sinon.
 *  MDG 16 l.11 ; CRB 116 l.15 ; CRB 037 l.11 */
export function completerLElan(c: Combatant, n: number, cat: Catalogue = catalogueDuProcessus()): void {
  const voulu = regleDElanJoue('completeSansPlafond', cat) ? n : Math.min(n, plafondDElan(c, cat));
  if (elanDe(c) < voulu) inscrire(c, voulu);
}

/** L'issue d'un Test opposé pour l'un de ses deux auteurs. */
export type IssueDOppose = 'gagne' | 'perdu' | 'egalite';

/** Le Test de Corps à corps est-il raté, pour la perte `meleeRate` : l'Opposé perdu, ou, hors Opposé (`null`), le jet
 *  échoué. CRB 024 l.81 ; CRB 037 l.11, l.17 ; #6163 (arbitrage 2026-12-07) */
export const testDeCorpsACorpsRate = (jetReussi: boolean, oppose: IssueDOppose | null): boolean => (oppose === null ? !jetReussi : oppose === 'perdu');

/** `c` porte l'élan `n`, déjà résolu : la projection d'une réserve de camp (`mirrorPools`), un fait d'Avantage appliqué,
 *  une simulation. AA 11 l.11-13 */
export function poserLElan(c: Inscriptible, n: number): void {
  inscrire(c, n);
}
