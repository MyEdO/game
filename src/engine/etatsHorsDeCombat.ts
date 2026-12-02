/** Les États qui mettent leur porteur hors de combat (`isOutOfAction`) : Inconscient pour une personne, Naufrage pour un
 *  véhicule. Sans import : `scripts/gen-etats-a-auteur.mjs` en part pour dériver les États à auteur. LDB 16 l.113 ;
 *  MDG 13 l.674. #5347 */
export const ETATS_HORS_DE_COMBAT = { personne: 'inconscient', vehicule: 'naufrage' } as const;
