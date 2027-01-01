/** LES TOUCHES D'UN ÉCRAN EN SCÈNE (MyEdO/game#7875) : le nom qu'un geste donne à la sienne (`data-touche`), si Entrée revient au bouton qui tient
 *  le focus, et la fenêtre posée devant la scène qui joue la touche. */
const NOMS: Readonly<Record<string, string>> = { Enter: 'Entrée', Escape: 'Échap', Delete: 'Suppr' };

/** Le nom de la touche pressée, celui que montrent les gestes du kit ; un chiffre à sa place du clavier, quelle qu'en soit la langue. */
export const nomDeLaTouche = (ev: KeyboardEvent): string =>
  /^(?:Digit|Numpad)(\d)$/.exec(ev.code)?.[1] ?? NOMS[ev.key] ?? ev.key.toUpperCase();

/** Vrai quand le bouton de `racine` qui tient le focus répond lui-même à Entrée, hors un choix déjà fait. */
export const repondAEntree = (racine: Element): boolean => {
  const tenu = document.activeElement?.closest('button, summary, a, input, textarea, select');
  return !!tenu && tenu !== racine && racine.contains(tenu) && tenu.getAttribute('aria-pressed') !== 'true';
};

/** Un bouton de `racine` pressé à la souris lâche le focus : Entrée y joue le geste de l'écran, pas le dernier cliqué. */
export const lacherALaSouris = (racine: HTMLElement): void =>
  racine.addEventListener('click', (e) => { if (e.detail > 0) (e.target as Element).closest('button')?.blur(); }, { capture: true });

/** Le geste de `racine` à la touche `touche`. */
export const gesteALaTouche = (racine: ParentNode, touche: string): HTMLElement | undefined =>
  [...racine.querySelectorAll<HTMLElement>('[data-touche]')].find((b) => b.dataset.touche === touche);

/** Presse dans l'écran hors de la partie que montre `dans`, ou dans la fenêtre qu'il pose devant la scène (`.gs-devant`), le bouton qui porte la touche de `e` ; Entrée, à défaut, la ligne déjà
 *  choisie. `false` : aucune fenêtre, ou aucun bouton à elle. */
export function presserDevant(dans: Element, e: KeyboardEvent): boolean {
  const fenetre = dans.querySelector('.gs-devant, .gs-hors-partie');
  if (!fenetre || !dans.isConnected || e.defaultPrevented || e.repeat || e.ctrlKey || e.metaKey || e.altKey || (e.target as Element | null)?.closest?.('input, textarea, select, dialog, .pause')) return false;
  const touche = nomDeLaTouche(e);
  if (touche === 'Entrée' && repondAEntree(fenetre)) return false;
  const bouton = gesteALaTouche(fenetre, touche)
    ?? (touche === 'Entrée' ? fenetre.querySelector<HTMLElement>('footer > .gs-ligne.tenu, footer > .gs-ligne:only-child') : null);
  if (!bouton || bouton.matches('[aria-disabled="true"]')) return false;
  e.preventDefault();
  bouton.click();
  return true;
}
