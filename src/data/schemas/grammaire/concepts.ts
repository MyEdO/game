// CLASSEMENT DU DÉTECTEUR (#2969) : ce module voyage avec le détecteur de la porte des comptes (`scripts/guards/lib/corpusDesComptes.mts`).
import { conceptDeLaClasse, conceptDuNoeud, type IdConceptPose } from './interne/concepts';
import './interne/poses';
import { classeDeProduit } from './produits';

// PORTE de lecture des poses de concept (#3012, S1), pour qui vit hors de `grammaire/` ; les écrivains
// restent derrière le mur (`interne/concepts.ts`), la table dans `interne/poses.ts`.

/** Le concept que porte `noeud` : sa pose de nœud par identité, sinon la pose de sa classe de produit. */
export function conceptDe(noeud: unknown): IdConceptPose | undefined {
  const produit = classeDeProduit(noeud);
  return conceptDuNoeud(noeud) ?? (produit && conceptDeLaClasse(produit));
}

