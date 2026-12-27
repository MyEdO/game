/** LES TOUCHES D'UN ÉCRAN EN SCÈNE (MyEdO/game#7875) : le nom qu'un geste donne à la sienne (`data-touche`), et si Entrée revient au bouton
 *  qui tient le focus. */
const NOMS: Readonly<Record<string, string>> = { Enter: 'Entrée', Escape: 'Échap', Delete: 'Suppr' };

/** Le nom de la touche pressée, celui que montrent les gestes du kit. */
export const nomDeLaTouche = (ev: KeyboardEvent): string => NOMS[ev.key] ?? ev.key.toUpperCase();

/** Vrai quand le bouton de `racine` qui tient le focus répond lui-même à Entrée, hors un choix déjà fait. */
export const repondAEntree = (racine: Element): boolean => {
  const tenu = document.activeElement;
  return !!tenu && tenu !== racine && racine.contains(tenu) && tenu.getAttribute('aria-pressed') !== 'true';
};

/** Le geste de `racine` à la touche `touche`. */
export const gesteALaTouche = (racine: ParentNode, touche: string): HTMLElement | undefined =>
  [...racine.querySelectorAll<HTMLElement>('[data-touche]')].find((b) => b.dataset.touche === touche);
