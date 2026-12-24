/**
 * LE CATALOGUE EN IMAGES de l'Atelier des villes : chaque valeur offerte par un choix du formulaire, montrée sur l'emprise
 * choisie elle-même, puis posée d'un clic. Les images se bâtissent une à une, sans retenir la page. MyEdO/game#7264
 */
import type { Bouton, Choix, Jeu } from '../../src/hote/elements';
import type { ElementDuFormulaire } from '../../src/hote/formulaire';
import { dialogue } from '../kit/dialogues';
import { esc } from '../kit/kit';

/** Les pixels d'une image, et leur part à l'écran : dessinée deux fois plus grande, elle se lisse. */
const TAILLE = [440, 340] as const;

/** Les choix du formulaire d'éléments `elements`, chacun avec ses valeurs, « Aucun » compris. */
export const choixDuCatalogue = (elements: readonly ElementDuFormulaire[]): { id: string; libelle: string; valeurs: Bouton[] }[] =>
  elements.filter((el): el is Choix => (el.type === 'choix' || el.type === 'liste') && !el.refus).map(({ id, libelle, valeurs }) => ({
    id, libelle, valeurs: [...elements.filter((el): el is Bouton => el.type === 'bouton' && el.id === `${id}/aucune`), ...valeurs],
  })).filter((c) => c.valeurs.length > 1);

/** Ce que le catalogue demande à l'Atelier : ses `elements`, celui de l'ajout ouvert en tête, l'image d'un jeu, dont le
 *  refus se dit, et le jeu lui-même. */
export interface CatalogueDuTrace {
  elements: readonly ElementDuFormulaire[];
  peindre(jeu: Jeu, taille: readonly [number, number]): Uint8ClampedArray | string;
  jouer(jeu: Jeu): void;
}

/** Ouvre le catalogue dans `cadre`, au-dessus du plan, sur le premier choix. */
export function ouvrirLeCatalogue(cadre: HTMLElement, { elements, peindre, jouer }: CatalogueDuTrace): void {
  const choix = choixDuCatalogue(elements), precedent = document.activeElement;
  const voile = document.createElement('div');
  voile.className = 'ae-catalogue';
  voile.innerHTML = dialogue({
    titre: 'Choisir en images', fermer: 'data-fermer-le-catalogue',
    corps: choix.length ? `<label class="ae-champ-du-catalogue">Ce qui se choisit
      <select data-champ>${choix.map((c, i) => `<option value="${i}">${esc(c.libelle)}</option>`).join('')}</select></label><div class="ae-images"></div>`
      : '<p>Rien à choisir ici : ouvrez un bâtiment ou l’un de ses ajouts.</p>',
  });
  let tour = 0;
  function fermer() {
    tour++;
    voile.remove();
    if (precedent instanceof HTMLElement) precedent.focus({ preventScroll: true });
  }
  async function montrer(rang: number) {
    const ici = ++tour, images = voile.querySelector('.ae-images')!;
    images.innerHTML = choix[rang].valeurs.map((v, i) => `<button type="button" data-valeur="${i}" aria-pressed="${v.presse}"${v.refus ? ' disabled' : ''}>
      <canvas width="${TAILLE[0]}" height="${TAILLE[1]}" aria-hidden="true"></canvas><span>${esc(v.libelle)}</span></button>`).join('');
    for (const [i, v] of choix[rang].valeurs.entries()) {
      await new Promise((suite) => { setTimeout(suite); });
      if (ici !== tour) return;
      const carte = images.children[i] as HTMLButtonElement, peinte = v.refus ?? peindre(v.jeu, TAILLE);
      if (typeof peinte === 'string') {
        carte.disabled = true;
        carte.title = peinte;
        carte.dataset.refus = '';
      } else {
        const toile = carte.querySelector('canvas')!.getContext('2d');
        const pixels = toile?.createImageData(...TAILLE);
        pixels?.data.set(peinte);
        if (pixels) toile!.putImageData(pixels, 0, 0);
      }
      carte.dataset.prete = '';
    }
  }
  const champ = voile.querySelector<HTMLSelectElement>('[data-champ]');
  champ?.addEventListener('change', () => { void montrer(Number(champ.value)); });
  voile.addEventListener('click', (ev) => {
    const vise = ev.target instanceof Element ? ev.target : null, carte = vise?.closest<HTMLElement>('[data-valeur]');
    if (carte) {
      const { jeu } = choix[Number(champ!.value)].valeurs[Number(carte.dataset.valeur)];
      fermer();
      jouer(jeu);
    } else if (vise?.closest('[data-fermer-le-catalogue]')) fermer();
  });
  voile.addEventListener('keydown', (ev) => {
    ev.stopPropagation();
    if (ev.key === 'Escape') fermer();
  });
  cadre.append(voile);
  (champ ?? voile.querySelector<HTMLElement>('[data-fermer-le-catalogue]'))?.focus();
  if (champ) void montrer(0);
}
