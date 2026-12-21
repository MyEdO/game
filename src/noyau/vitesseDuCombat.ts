/**
 * La VITESSE DU COMBAT (MyEdO/game#7160) — préférence de confort, en valeur pure : ce module FEUILLE porte le facteur
 * auquel un hôte déroule les pas d'un combat qu'il montre, `noyau/preferences.ts` la table, `hote/preferences.ts` la
 * persistance, chaque hôte l'effet qu'il déclare. Même partage que `engine/cadence.ts`.
 */
export const VITESSES_DU_COMBAT = ['1', '2', '4'] as const;
export type VitesseDuCombat = (typeof VITESSES_DU_COMBAT)[number];
export const VITESSE_DU_COMBAT_DEFAUT: VitesseDuCombat = '1';

let courante: VitesseDuCombat = VITESSE_DU_COMBAT_DEFAUT;

/** La vitesse courante. */
export const vitesseDuCombat = (): VitesseDuCombat => courante;

/** Écrit la vitesse — table des préférences : `noyau/preferences.ts`. */
export function reglerLaVitesseDuCombat(vitesse: VitesseDuCombat): void {
  courante = vitesse;
}
