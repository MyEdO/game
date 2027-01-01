/**
 * LE COFFRE D'UNE COMPAGNIE (`Compagnie.coffre`, MyEdO/game#5215) : les exemplaires d'un objet qu'elle garde à son camp, que nul des
 * siens ne porte : ils n'encombrent et n'exposent personne. Ce que sa fouille ramasse y entre (`noyau/sites.ts`), un Effet l'en change.
 */
import type { Id } from '../data/schemas/grammaire/ref';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { catalogueDu } from '../engine/catalogueDu';
import type { Designe} from '../engine/journal';
import { changerLaCompagnie, compagnieParId, designeLaCompagnie, type EtatDesCompagnies } from './compagnies';
import type { IdDeCompagnie } from './designations';
import type { Compagnie } from './etat';
import type { Get, Set } from './flowTypes';
import { journaliser } from './tourDeCampagne/journal';
import type { RaisonDuRefus } from '../engine/raisonsDuRefus';

/** Les exemplaires de `objet` au coffre de la compagnie `c`. PUR. */
export const auCoffre = (c: Pick<Compagnie, 'coffre'> | undefined, objet: Id<'trapping'>): number => c?.coffre?.[objet] ?? 0;

/** Ce qui refuse de sortir `n` exemplaires de `objet` du coffre de la compagnie `id` ; `null` : ils y sont. PUR. */
export const refusDePuiserAuCoffre = (s: EtatDesCompagnies, id: IdDeCompagnie, objet: Id<'trapping'>, n: number): RaisonDuRefus | null =>
  refusDeTirerDuCoffre(compagnieParId(s, id), objet, n);

/** Ce qui refuse de sortir `n` exemplaires de `objet` du coffre de la compagnie `c` ; `null` : ils y sont. PUR. */
export function refusDeTirerDuCoffre(c: Pick<Compagnie, 'coffre'> | undefined, objet: Id<'trapping'>, n: number): RaisonDuRefus | null {
  const stock = auCoffre(c, objet);
  return stock >= n ? null : { motif: 'coffreInsuffisant', objet: { id: objet }, n, stock };
}

/** Le coffre de la compagnie `id` change de `n` exemplaires de `objet`. */
export function changerLeCoffre(set: Set, id: IdDeCompagnie, objet: Id<'trapping'>, n: number): void {
  changerLaCompagnie(set, id, ({ coffre: { [objet]: avant = 0, ...reste } = {}, ...c }) => {
    const coffre = avant + n > 0 ? { ...reste, [objet]: avant + n } : reste;
    return Object.keys(coffre).length ? { ...c, coffre } : c;
  });
}

/** Dit au journal les `n` exemplaires de `objet` entrés au coffre de la compagnie `id`, ou sortis : vendus pour `argent` sous, ou emportés par `pilleur`. */
export function direLeCoffre(get: Get, id: IdDeCompagnie, objet: Id<'trapping'>, n: number, comment: { argent?: number; pilleur?: Designe } = {}): void {
  const s = get();
  journaliser(get, {
    genre: 'coffre', numero: s.tourDeCampagne?.numero ?? 1, compagnie: designeLaCompagnie(s, id), objet: { id: objet, nom: refLabel('trappings', { id: objet }, undefined, catalogueDu(s)) }, n, ...comment,
  });
}
