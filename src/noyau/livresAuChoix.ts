/**
 * LES LIVRES AU CHOIX d'une partie (#4919, #5372) : ceux dont le joueur peut écarter ce qu'ils proposent (`estPropose`), et ce que
 * chacun apporte.
 */
import { collectionDuCatalogue, livreEcarte, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';

/** Ce qu'un livre propose au joueur, par collection. */
const PROPOSE = ['species', 'careers', 'talents', 'spells', 'trappings', 'creatures', 'vehicles', 'siegeEngines'] as const;
export type CollectionProposee = (typeof PROPOSE)[number];

/** Un livre au choix, et combien d'entrées de chaque collection il est le premier à publier. */
export interface LivreAuChoix {
  livre: EntreeDuDataset<'books'>;
  apports: readonly { quoi: CollectionProposee; n: number }[];
}

/** Les entrées de `quoi` que le joueur se voit proposer : une créature ou un véhicule quand il s'achète, une
 *  machine de guerre quand elle se vend sans son véhicule. */
const offertes = (quoi: CollectionProposee, cat: Catalogue): readonly { source?: { book: string }; gatedByRule?: unknown }[] => {
  if (quoi === 'siegeEngines') return collectionDuCatalogue('siegeEngines', cat).filter((e) => !e.surSonVehicule);
  if (quoi === 'creatures') return collectionDuCatalogue('creatures', cat).filter((c) => c.purchase);
  if (quoi === 'vehicles') return collectionDuCatalogue('vehicles', cat).filter((v) => v.purchase?.price && !v.purchase.horsCommerce);
  return collectionDuCatalogue(quoi, cat);
};

/** Les livres au choix de `cat`, dans l'ordre de leur donnée : ni le cœur des règles, ni un livre du jeu lui-même, ni celui dont une
 *  règle optionnelle ouvre déjà tout ce qu'il propose. */
export const livresAuChoix = memoParIdentite((cat: Catalogue): readonly LivreAuChoix[] => {
  const comptes = new Map<string, Map<CollectionProposee, number>>();
  for (const quoi of PROPOSE) for (const e of offertes(quoi, cat)) {
    if (!e.source || e.gatedByRule) continue;
    const duLivre = comptes.get(e.source.book) ?? new Map<CollectionProposee, number>();
    comptes.set(e.source.book, duLivre.set(quoi, (duLivre.get(quoi) ?? 0) + 1));
  }
  const duJeu = new Set((cat.composition.livre?.['books.json'] as readonly { id: string }[] | undefined)?.map((b) => b.id));
  return collectionDuCatalogue('books', cat).flatMap((livre) => {
    const duLivre = comptes.get(livre.id);
    return !duLivre || livre.coeur || duJeu.has(livre.id) ? [] : [{ livre, apports: [...duLivre].map(([quoi, n]) => ({ quoi, n })) }];
  });
});

/** Les livres écartés de `cat` quand le joueur y propose (`propose`) ou en écarte le livre `book`, dans l'ordre des livres au choix. */
export const livresEcartesAvec = (cat: Catalogue, book: string, propose: boolean): string[] =>
  livresAuChoix(cat).flatMap(({ livre }) => ((livre.id === book ? !propose : livreEcarte(livre.id, cat)) ? [livre.id] : []));
