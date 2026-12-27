/** LES TOUCHES D'UN ÉCRAN EN SCÈNE (MyEdO/game#7875) : la touche d'un appui, dite comme la porte un bouton (`data-touche`), et la fenêtre
 *  posée devant la scène qui la joue. */

/** La touche de l'appui `e` : un chiffre à sa place du clavier, quelle qu'en soit la langue. */
export const toucheDe = (e: KeyboardEvent): string =>
  /^(?:Digit|Numpad)(\d)$/.exec(e.code)?.[1] ?? (e.key === 'Enter' ? 'Entrée' : e.key === 'Escape' ? 'Échap' : e.key.toUpperCase());

/** Presse dans la fenêtre que `dans` pose devant la scène (`.gs-devant`) le bouton qui porte la touche de `e` ; Entrée, à défaut, la ligne déjà
 *  choisie. `false` : aucune fenêtre, ou aucun bouton à elle. */
export function presserDevant(dans: Element, e: KeyboardEvent): boolean {
  const fenetre = dans.querySelector('.gs-devant');
  if (!fenetre || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element | null)?.closest?.('input, textarea, select, dialog, .pause')) return false;
  const touche = toucheDe(e);
  // Le bouton qui tient le focus répond lui-même à Entrée.
  if (touche === 'Entrée' && fenetre.contains(document.activeElement)) return false;
  const bouton = [...fenetre.querySelectorAll<HTMLElement>('[data-touche]')].find((b) => b.dataset.touche === touche)
    ?? (touche === 'Entrée' ? fenetre.querySelector<HTMLElement>('footer > .gs-ligne.tenu, footer > .gs-ligne:only-child') : null);
  if (!bouton || bouton.matches('[aria-disabled="true"]')) return false;
  e.preventDefault();
  bouton.click();
  return true;
}
