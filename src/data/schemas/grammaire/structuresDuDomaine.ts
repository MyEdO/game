// CLASSEMENT DU DÉTECTEUR (#2969) : ce module voyage avec le détecteur de la porte des comptes (`scripts/guards/lib/corpusDesComptes.mts`).
import { admissionDe, type AdmissionAuDomaine } from './interne/domaine';

/**
 * PORTE de lecture des structures du domaine (MyEdO/game#5630), pour qui vit hors de `grammaire/` : la mesure des
 * structures locales (`scripts/`) classe `A` un nœud admis ; l'écrivain `structureDuDomaine` reste derrière le mur
 * (`interne/domaine.ts`).
 */

/** L'admission de `noeud` au domaine (raison, ticket), ou `undefined` hors structure du domaine. */
export function admissionAuDomaine(noeud: unknown): AdmissionAuDomaine | undefined {
  return admissionDe(noeud);
}
