/** Les vues servies d'un morceau du bâti, de la plus lointaine à la plus proche : ses grandes faces, ses murs et ses toits, son dehors en
 *  détail, puis son dedans, qui s'y ajoute. MyEdO/game#7374 */
export const VUES_DU_BATI = ['horizon', 'ebauche', 'detail', 'dedans'] as const;
export type VueDuBati = (typeof VUES_DU_BATI)[number];
