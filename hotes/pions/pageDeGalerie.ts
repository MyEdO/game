/** La page d'une galerie de cartes, que la galerie des pions (#6435) et celle des décors (#6457) montent. */
import { dessinerALApproche } from '../kit/aLApproche';
import { cadre, esc } from '../kit/kit';
import { poserLeDessin } from '../kit/pose';
import { champ } from '../kit/saisies';
import { rubrique, titre } from '../kit/textes';

/** Une section de galerie : ses groupes sous leur rubrique, leurs cartes déjà dessinées. */
export interface SectionDePage {
  readonly id: string;
  readonly titre: string;
  readonly groupes: readonly { readonly titre: string; readonly cartes: readonly string[] }[];
}

/** La page `nom` : sa recherche, `defs`, puis chaque section dans son cadre, chaque groupe sous sa rubrique et son compte. */
export const pageDeGalerie = (nom: string, defs: string, sections: readonly SectionDePage[], classe: string): string =>
  `${titre({ texte: nom, ecran: true })}${champ('Chercher', 'data-recherche', { attente: 'libellé ou id' })}${defs}`
  + sections.map((s) => cadre(s.groupes.map((g) => `${rubrique({ texte: esc(g.titre), note: String(g.cartes.length) })}<div class="${classe}">${g.cartes.join('')}</div>`).join(''),
    { ruban: s.titre, classe: 'section-de-galerie', attrs: `data-section="${s.id}"` })).join('');

/** Ce que la recherche lit d'une carte de libellé `libelle` et d'id `id`. */
export const attributDeRecherche = (libelle: string, id: string): string => `data-cherche="${esc(`${libelle} ${id}`.toLowerCase())}"`;

/** Monte la page `html` dans `racine`, et sa recherche. */
export function monterLaPage(racine: HTMLElement, html: string): void {
  poserLeDessin(racine, html);
  dessinerALApproche(racine);
  racine.querySelector<HTMLInputElement>('[data-recherche]')!.addEventListener('input', (ev) => {
    const cherche = (ev.target as HTMLInputElement).value.trim().toLowerCase();
    racine.querySelectorAll<HTMLElement>('[data-cherche]').forEach((el) => { el.hidden = !el.dataset.cherche!.includes(cherche); });
  });
}
