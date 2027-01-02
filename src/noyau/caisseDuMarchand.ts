/** La caisse d'une échoppe, dont elle paie ce qu'on lui vend : pleine au réassort, vide jusqu'au suivant. LDB 59 l.54 */
import { regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';
import { fromBrass, toBrass, type Money } from '../engine/money';
import type { Get, Set } from './flowTypes';
import type { IdDArticle } from './designations';
import type { LigneDeStock, MerchantState } from './etalDuMarchand';

/** Ce que tient en caisse, en sous de cuivre, l'étal garni de `stock`, où l'article d'id `id` vaut `valeurDe(id)` : la part
 *  (`marche-fonds-part`) de ce que vaut son rayon ; `undefined`, sans limite, à la part nulle et à l'étal sans rayon. PUR. */
export function caisseAuReassort(stock: readonly LigneDeStock[], valeurDe: (id: IdDArticle) => number, cat: Catalogue): number | undefined {
  const part = regle('marche-fonds-part', cat) as number;
  return part && stock.length ? Math.round((stock.reduce((n, l) => n + l.qty * valeurDe(l.id), 0) * part) / 100) : undefined;
}

/** Pourquoi l'étal `m` ne paie pas `montant` : sa caisse n'y suffit pas ; `null` sinon. PUR. */
export const refusDeLaCaisse = ({ caisse }: Pick<MerchantState, 'caisse'>, montant: Money): RaisonDuRefus | null =>
  (caisse !== undefined && toBrass(montant) > caisse ? { motif: 'marchandSansFonds', caisse: fromBrass(caisse), montant } : null);

/** Porte `brass` sous de cuivre, signés, à la caisse de l'échoppe ouverte, tant qu'elle a une limite. */
export function mouvoirLaCaisse(get: Get, set: Set, brass: number): void {
  const m = get().merchant;
  if (m?.caisse === undefined || !brass) return;
  const caisse = Math.max(0, m.caisse + brass);
  set((s) => ({
    merchant: { ...m, caisse },
    merchantStocks: { ...s.merchantStocks, [m.entityId]: { ...s.merchantStocks[m.entityId], caisse } },
  }));
}
