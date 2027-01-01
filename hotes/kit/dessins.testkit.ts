/** Les dessins et la lecture des essais d'un écran en scène. MyEdO/game#7801 */
import type { DessinsDeLHote } from './elements';

/** Des dessins qui nomment ce qu'ils peignent. */
export const DESSINS_DE_TEST: DessinsDeLHote = {
  icone: () => ({ trace: '' }), fond: () => '', paysage: (ids) => ids.map((id) => `<g data-couche="${id}"/>`).join(''), portrait: (id) => `<i data-qui="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};
/** L'écran `html` posé dans une page. */
export const poserPourLire = (html: string): HTMLElement => {
  const page = document.createElement('main');
  page.innerHTML = html;
  return page;
};
/** Le texte de chaque élément `selecteur` de `page`, ses blancs réduits. */
export const textes = (page: ParentNode, selecteur: string): string[] => [...page.querySelectorAll(selecteur)].map((e) => e.textContent!.replace(/\s+/g, ' ').trim());
