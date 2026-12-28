/** Les États qui mettent leur porteur hors de combat (`isOutOfAction`) : Inconscient pour une personne, Naufrage ou
 *  Écrasé pour un véhicule. Sans import : `scripts/gen-etats-a-auteur.mjs` en part pour dériver les États à auteur. LDB 16 l.113 ;
 *  MDG 13 l.674 ; EER 014 l.109. #5347 */
export const ETATS_HORS_DE_COMBAT = { personne: 'inconscient', vehicule: ['naufrage', 'ecrase'] } as const;

/** L'État `id` met-il son porteur hors de combat ? */
export const metHorsDeCombat = (id: string): boolean => id === ETATS_HORS_DE_COMBAT.personne || (ETATS_HORS_DE_COMBAT.vehicule as readonly string[]).includes(id);
