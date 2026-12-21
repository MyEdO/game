/** L'écran titre d'une page de gestion, dans les suites : ses entrées et le geste qui le quitte. MyEdO/game#7160 */

/** L'entrée `id` de l'écran titre posé sous `racine` (une entrée de jeu ou un outil), `null` si elle n'y est pas. */
export const entreeDeLAccueil = (racine: ParentNode, id: string): HTMLButtonElement | null =>
  racine.querySelector<HTMLButtonElement>(`:is([data-piece="entrees"], [data-piece="outils"]) [data-id="${id}"]`);

/** Quitte l'écran titre posé sous `racine` : « Continuer » sur la sauvegarde la plus récente, sinon « Jouer ». */
export const quitterLAccueil = (racine: ParentNode): void => (entreeDeLAccueil(racine, 'continuer') ?? entreeDeLAccueil(racine, 'jouer'))!.click();
