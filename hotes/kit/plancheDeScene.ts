/**
 * La planche en scène (MyEdO/game#7875) : une page qui montre des dessins en nombre, une galerie ou les pages du site. Son titre, ce qu'on y cherche,
 * puis ses sections en panneaux, chaque groupe sous son nom et son compte, ses cartes en grille. Chaînes HTML que dessine `plancheDeScene.css`.
 */
import { esc } from './kit';
import { rechercheDeScene } from './piecesDeScene';
import { motsDuFiltre, pourLeFiltre } from './saisies';

/** Des cartes en grille, sous un nom et leur compte. */
export interface GroupeDeLaPlanche { titre?: string; cartes: readonly string[] }

/** La carte d'un dessin : son `dessin` et sa `legende` en HTML, sa `classe`, les mots par lesquels elle se `cherche`. */
export const carteDeLaPlanche = ({ classe, attrs = '', cherche = '', dessin, legende }: { classe: string; attrs?: string; cherche?: string; dessin: string; legende: string }): string =>
  `<figure class="${classe}" ${attrs} data-cherche="${esc(pourLeFiltre(cherche))}">${dessin}<figcaption>${legende}</figcaption></figure>`;

/** La légende d'une carte : son `nom`, puis son `id`. */
export const legendeDeLaPlanche = (nom: string, id: string): string => `${esc(nom)}<code>${esc(id)}</code>`;

/** La section `titre` : ses `groupes` de cartes sous son liseré. */
export const sectionDeLaPlanche = ({ titre, attrs = '', groupes }: { titre: string; attrs?: string; groupes: readonly GroupeDeLaPlanche[] }): string =>
  `<section class="gs-panneau" ${attrs}><i class="gs-lisere"></i><h2>${esc(titre)}</h2>${groupes.map((g) =>
    `<div class="groupe">${g.titre === undefined ? '' : `<h3>${esc(g.titre)} <small>${g.cartes.length}</small></h3>`}<div class="cartes">${g.cartes.join('')}</div></div>`).join('')}</section>`;

/** Le champ qui filtre les cartes d'une planche, ce qu'il attend, et ce qui se lit quand rien ne répond. */
export const chercherSurLaPlanche = (attente: string, aucun: string): string =>
  `${rechercheDeScene({ nom: attente, valeur: '', attrs: 'data-recherche' })}<p data-aucun hidden>${esc(aucun)}</p>`;

/** La page d'une planche : son `titre`, ce qu'elle dit d'elle-même, ce qu'on y fait, puis son `corps` en HTML. */
export const plancheDeScene = ({ titre, dit, outils = '', corps }: { titre: string; dit?: string; outils?: string; corps: string }): string =>
  `<div class="gs-planche en-scene gs-devant gs-chrome"><header><h1>${esc(titre)}</h1>${dit ? `<p>${esc(dit)}</p>` : ''}${outils}</header>${corps}</div>`;

/** Filtre les cartes de `racine` à ce qui se tape dans son champ : un groupe et une section sans carte se cachent, le compte est celui des cartes montrées. */
export function brancherLaRecherche(racine: HTMLElement): void {
  const cartesMontrees = (el: Element): number => el.querySelectorAll('[data-cherche]:not([hidden])').length;
  racine.querySelector<HTMLInputElement>('[data-recherche]')!.addEventListener('input', (ev) => {
    const mots = motsDuFiltre((ev.target as HTMLInputElement).value);
    for (const el of racine.querySelectorAll<HTMLElement>('[data-cherche]')) el.hidden = !mots.every((m) => el.dataset.cherche!.includes(m));
    for (const g of racine.querySelectorAll<HTMLElement>('.groupe, .gs-panneau')) {
      const n = cartesMontrees(g);
      g.hidden = !n;
      g.querySelector(':scope > h3 > small')?.replaceChildren(String(n));
    }
    racine.querySelector<HTMLElement>('[data-aucun]')!.hidden = cartesMontrees(racine) > 0;
  });
}
