/** LE TUTORIEL d'un jeu qui a un guide (MyEdO/game#5215), préférence de confort en valeur pure : joué par défaut ; sa table est `noyau/preferences.ts`. */
export const TUTORIEL_DEFAUT = true;

let joue = TUTORIEL_DEFAUT;

/** Le joueur veut-il du tutoriel ? */
export const tutorielJoue = (): boolean => joue;

/** Écrit le choix du joueur. */
export function reglerLeTutoriel(oui: boolean): void {
  joue = oui;
}
