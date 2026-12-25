/**
 * LES DESSINS POSÉS À L'APPROCHE (#7810) : une galerie en porte trop pour les tenir tous à la page. Chaque place reste
 * vide (`aDessiner`) jusqu'à ce qu'elle approche de l'écran, et se vide quand elle s'en éloigne, à sa taille
 * (`dessinerALApproche`).
 */

/** Ce que dessine chaque place, à son rang (`data-a-dessiner`). */
const DESSINS: (() => string)[] = [];

/** À quelle distance de l'écran une place se dessine : le temps d'un geste de défilement. */
const APPROCHE = '600px';

/** L'attribut de la place où se posera `dessin`. */
export const aDessiner = (dessin: () => string): string => `data-a-dessiner="${DESSINS.push(dessin) - 1}"`;

const poser = (place: HTMLElement): void => { place.innerHTML = DESSINS[Number(place.dataset.aDessiner)](); };

/** Dessine les places de `racine` à leur approche ; sans guet (jsdom), sur-le-champ. */
export function dessinerALApproche(racine: ParentNode): void {
  const places = racine.querySelectorAll<HTMLElement>('[data-a-dessiner]');
  if (typeof IntersectionObserver === 'undefined') return places.forEach(poser);
  const guet = new IntersectionObserver((vues) => {
    const [proches, loin] = [vues.filter((v) => v.isIntersecting), vues.filter((v) => !v.isIntersecting)];
    for (const { target } of loin) target.replaceChildren();
    for (const { target } of proches) poser(target as HTMLElement);
    const tailles = proches.map(({ target }) => [target as HTMLElement, target.getBoundingClientRect()] as const);
    for (const [place, { width, height }] of tailles) Object.assign(place.style, { minWidth: `${width}px`, minHeight: `${height}px` });
  }, { rootMargin: APPROCHE });
  places.forEach((place) => guet.observe(place));
}
