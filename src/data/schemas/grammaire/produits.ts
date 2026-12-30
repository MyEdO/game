// CLASSEMENT DU DÉTECTEUR (#2969) : ce module voyage avec le détecteur de la porte des comptes (`scripts/guards/lib/corpusDesComptes.mts`).
import { produitDe, type ProduitDeFabrique } from './interne/produits';

// PORTE de lecture des produits de fabrique (#3012), pour qui vit hors de `grammaire/` : les mesures de
// `scripts/` lisent la classe d'un produit ; l'écrivain `marquerProduit` reste derrière le mur (`interne/produits.ts`).

/** La classe du produit de fabrique `noeud` (fabrique, rôle, clés apportées), ou `undefined` hors produit. */
export function classeDeProduit(noeud: unknown): ProduitDeFabrique | undefined {
  return produitDe(noeud);
}
