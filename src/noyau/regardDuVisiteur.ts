/**
 * LE REGARD DU VISITEUR (MyEdO/game#7261) — préférences de confort, en valeurs pures : ce module FEUILLE porte le facteur auquel l'œil tourne et le sens
 * où il se lève, `noyau/preferences.ts` la table, l'hôte qui mène l'œil leur effet. Même partage que `vitesseDuCombat.ts`.
 */
export const VITESSES_DU_REGARD = ['0.5', '1', '2'] as const;
export type VitesseDuRegard = (typeof VITESSES_DU_REGARD)[number];
export const REGARD_DEFAUT: Readonly<RegardDuVisiteur> = { vitesse: '1', inverse: false };

export interface RegardDuVisiteur { vitesse: VitesseDuRegard; inverse: boolean }

let courant = REGARD_DEFAUT;

/** Le regard réglé. */
export const regardDuVisiteur = (): Readonly<RegardDuVisiteur> => courant;

/** Écrit ce que `neuf` change du regard — table des préférences : `noyau/preferences.ts`. */
export function reglerLeRegard(neuf: Partial<RegardDuVisiteur>): void {
  courant = { ...courant, ...neuf };
}
