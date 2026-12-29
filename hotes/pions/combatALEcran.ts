/** L'écran où un combat se tient : posé par l'écran de combat (`ecranDeCombat.ts`), lu par les pages qu'il couvre sans qu'elles
 *  le chargent. #7810 */
let tenu: HTMLElement | null = null;

/** Un combat se tient sur `ecran`, ou sur aucun. */
export function tenirLeCombat(ecran: HTMLElement | null): void {
  tenu = ecran;
}

/** Un écran de combat est-il ouvert : un combat en cours sur un écran encore au document ? */
export const combatOuvert = (): boolean => tenu?.isConnected === true;
