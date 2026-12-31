/**
 * Monnaie impériale (pur). RAW LDB 57 « La monnaie » p.290 : 1 couronne d'or (CO) = 20 pistoles
 * d'argent = 240 sous de cuivre ; 1 pistole = 12 sous. Le champ `brass` du store = le sou de cuivre
 * (= `price.brass` des catalogues). SOURCE UNIQUE du type `Money` : le state (`pendings/`) le
 * ré-importe d'ici (sens autorisé state→engine), pas de copie. Affichage canon (LDB 57) : CO
 * (couronne d'or), notation `/` pour les
 * pistoles d'argent (« 6/8 », « 20/– »), sc (sou de cuivre). `formatMoney` = SOURCE UNIQUE d'affichage.
 */
import { t } from '../i18n';
import { formatDice, type DiceSpec } from './dice';
/** Une somme en couronnes d'or, pistoles d'argent et sous de cuivre. */
export interface Money { gold: number; silver: number; brass: number; }
/** Le nombre de sous de cuivre d'une pistole d'argent. */
export const PA_PER_SC = 12;
/** Le nombre de sous de cuivre d'une couronne d'or. */
export const PA_PER_CO = 240; // 20 × 12

/** La somme `m` en sous de cuivre. */
export function toBrass(m: Money): number {
  return m.gold * PA_PER_CO + m.silver * PA_PER_SC + m.brass;
}
/** La somme de `pa` sous de cuivre, au plus gros des pièces, jamais négative. */
export function fromBrass(pa: number): Money {
  let r = Math.max(0, Math.round(pa));
  const gold = Math.floor(r / PA_PER_CO);
  r -= gold * PA_PER_CO;
  const silver = Math.floor(r / PA_PER_SC);
  r -= silver * PA_PER_SC;
  return { gold, silver, brass: r };
}
/** Le montant `gold`, en couronnes, fractions comprises, en monnaie (`fromBrass`). */
export const enCo = (gold: number): Money => fromBrass(gold * PA_PER_CO);
/** Les montants `montants`, en sous de cuivre par clé, en monnaie (`fromBrass`). */
export function fromBrassParCle(montants: Readonly<Record<string, number>>): Record<string, Money> {
  return Object.fromEntries(Object.entries(montants).map(([cle, brass]) => [cle, fromBrass(brass)]));
}
/** Le montant `brass`, en sous de cuivre, à la variation signée `pct` pour cent, arrondi au sou et jamais négatif. */
export function montantAuPct(brass: number, pct: number): number {
  return Math.max(0, Math.round(brass * (1 + pct / 100)));
}
/** La somme de `a` et de `b`. */
export function add(a: Money, b: Money): Money {
  return fromBrass(toBrass(a) + toBrass(b));
}
/** a − b, ou null si insuffisant. */
export function subtract(a: Money, b: Money): Money | null {
  const d = toBrass(a) - toBrass(b);
  return d < 0 ? null : fromBrass(d);
}
/** La bourse `purse` couvre-t-elle le prix `cost` ? */
export function canAfford(purse: Money, cost: Money): boolean {
  return toBrass(purse) >= toBrass(cost);
}
/** Prix de donnée → `Money`. SOURCE UNIQUE de la conversion : elle admet les formes NON chiffrées de
 *  la colonne Prix (`TrappingData.price` : la marque `'ND'`, ou `null`) et les rend à zéro sou —
 *  aucun appelant n'a de garde à recopier, aucun ne devine un montant. Les objets concernés sont hors
 *  du commerce ordinaire (`isTradable`, engine/disponibilite), qui les refuse sur la Disponibilité. */
export function priceToMoney(p: Partial<Money> | 'ND' | null): Money {
  return p === 'ND' || p === null ? { gold: 0, silver: 0, brass: 0 } : toMoney(p);
}
/** Normalise un montant partiel `{gold?,silver?,brass?}` en `Money` plein (champs manquants = 0).
 *  `toBrass`/`canAfford` n'admettent pas les champs undefined → passer par ici pour un coût authored. */
export function toMoney(p: { gold?: number; silver?: number; brass?: number }): Money {
  return { gold: p.gold ?? 0, silver: p.silver ?? 0, brass: p.brass ?? 0 };
}
/** Les Échelons de Statut, du plus bas au plus haut. LDB 08 l.9 */
export const ECHELONS_DE_STATUT = ['bronze', 'argent', 'or'] as const;
/** Échelon de Statut, et de prix (`artisanat.gammes`, `regles.json`). LDB 08 l.9 */
export type StatusTier = (typeof ECHELONS_DE_STATUT)[number];
/** Un Statut : son Échelon et son Standing. */
export interface Status { tier: StatusTier; standing: number }

/** Un Statut comparé à celui d'un autre ; `auDessus` : d'un Échelon au moins au-dessus du sien, même au plus haut.
 *  CRB 021 l.440 */
export type StatutCompare = Status & { auDessus?: true };

/** Le libellé joueur d'un Échelon (« Argent »). */
export const libelleDEchelon = (tier: StatusTier): string => t(`statut.echelon.${tier}`);

/** Le libellé joueur d'un Statut (« Argent 2 »). LDB 08 l.9 */
export const libelleDuStatut = (statut: Status): string => `${libelleDEchelon(statut.tier)} ${statut.standing}`;

/** Deux Statuts sont-ils le même ? */
export const memeStatut = (a: Status, b: Status): boolean => a.tier === b.tier && a.standing === b.standing;

/**
 * « Tenir les comptes » (LDB 59 l.9-11) : seuil, en sous de cuivre, en deçà duquel un objet est réputé
 * toujours abordable — `standing` pièces de la monnaie de l'Échelon.
 */
export function statusBudgetBrass(tier: StatusTier, standing: number): number {
  return toBrass(enPieces(GAIN_PAR_STANDING[tier].unite, Math.max(0, standing)));
}

/** Un objet est-il « toujours abordable » sous « Tenir les comptes » : prix ≤ seuil de Statut (LDB 59) ? */
export function withinStatusBudget(priceBrass: number, tier: StatusTier, standing: number): boolean {
  return priceBrass <= statusBudgetBrass(tier, standing);
}

/** Somme par Standing de chaque Échelon : ses dés (`n` à 0 = somme fixe `plus`) et sa pièce.
 *  LDB 08 l.115-119, LDB 06 l.260-262 */
const GAIN_PAR_STANDING: Record<StatusTier, { de: DiceSpec; unite: keyof Money }> = {
  bronze: { de: { n: 2, sides: 10 }, unite: 'brass' },
  argent: { de: { n: 1, sides: 10 }, unite: 'silver' },
  or: { de: { n: 0, sides: 0, plus: 1 }, unite: 'gold' },
};

/** Le gain de Statut d'un `standing` (plancher 0) : les dés de TOUS ses Standings réunis et la pièce
 *  qu'ils comptent. SOURCE UNIQUE de la grille, que lisent Revenus, leur plafond et la richesse
 *  initiale. LDB 08 l.115-119, LDB 06 l.260-262 */
export function gainDeStatut(tier: StatusTier, standing: number): { de: DiceSpec; unite: keyof Money } {
  const { de, unite } = GAIN_PAR_STANDING[tier];
  return { de: desReunis(de, Math.max(0, standing)), unite };
}

/** Les dés de `k` tirages de `de` réunis en un seul. */
export const desReunis = (de: DiceSpec, k: number): DiceSpec => ({ n: de.n * k, sides: de.sides, plus: (de.plus ?? 0) * k });

/** `valeur` pièces de `unite`, sans conversion. */
export const enPieces = (unite: keyof Money, valeur: number): Money => ({ gold: 0, silver: 0, brass: 0, [unite]: valeur });

/** La formule joueur du gain de Statut (« 4d10 sous de cuivre », « 3 couronnes d'or ») ; sans
 *  `standing`, celle d'UN Standing. LDB 08 l.115-119, LDB 06 l.260-262 */
export function formuleDeRevenus(tier: StatusTier, standing = 1): string {
  const { de, unite } = gainDeStatut(tier, standing);
  return formuleDeMonnaie(de, unite);
}

/** La formule joueur d'une somme en dés `de` de pièces `unite` (« 4d10 sous de cuivre », « 3 couronnes d'or »). */
export function formuleDeMonnaie(de: DiceSpec, unite: keyof Money): string {
  const fixe = de.plus ?? 0;
  if (de.n === 0 && fixe === 0) return t('money.none');
  return t(`money.${unite}`, de.n > 0 ? { n: formatDice(de), s: 's' } : { n: fixe, s: fixe > 1 ? 's' : '' });
}

/** Affichage canon de la monnaie (LDB 57 « La monnaie », LDB 57 l.7/11/13). Abréviations canon : couronne
 *  d'or = `CO`, sou de cuivre = `sc`, pistole d'argent = la notation `/` (PAS « pa »). Les pistoles
 *  et les sous se combinent en `S/C` — « 6/8 » = 6 pistoles 8 sous, « 20/– » = 20 pistoles sans sou
 *  (le livre écrit « si la monnaie est un peu mélangée : 6/8 »). Sous seuls = `N sc` ; or = `N CO`.
 *  Zéros omis (sauf « 0 sc » si tout est nul). SOURCE UNIQUE d'affichage de la monnaie. */
export function formatMoney(m: Money): string {
  const parts: string[] = [];
  if (m.gold) parts.push(`${m.gold} CO`);
  if (m.silver) parts.push(`${m.silver}/${m.brass || '–'}`); // pistoles (+ sous) : notation canon « S/C »
  else if (m.brass) parts.push(`${m.brass} sc`); // sous seuls (LDB 57 « 240sc »)
  return parts.length ? parts.join(' ') : '0 sc';
}

/** Un libellé suivi du montant qu'il coûte (`formatMoney`), s'il en coûte un : la forme de tout prix à l'écran. */
export const avecLeMontant = (libelle: string, montant?: Money): string => (montant ? `${libelle} ${formatMoney(montant)}` : libelle);

/** Épellation française COMPLÈTE d'un montant (#354 : la notation canon « 10/– » n'est pas
 *  auto-explicative — « 10 pistoles d'argent » l'est). SOURCE UNIQUE pour le `title` de `<Coins>`,
 *  jamais dupliquée par écran. */
export const spellMoney = (m: Money): string => epeler(m, 'money').join(', ') || t('money.none');

/** Un montant en toutes lettres, sans le métal de ses pièces : « 5 pistoles 9 sous ». */
export const argentEnMots = (m: Money): string => epeler(m, 'money.court').join(' ') || t('money.none');

const epeler = (m: Money, forme: 'money' | 'money.court'): string[] =>
  (['gold', 'silver', 'brass'] as const).filter((piece) => m[piece]).map((piece) => t(`${forme}.${piece}`, { n: m[piece], s: m[piece] > 1 ? 's' : '' }));
