/**
 * La page de la galerie des décors (#6457, `decors/index.html`, construite par `decors/construire.mjs`) : chaque vignette
 * des sections de la galerie (`sectionsDesDecors`), ses plateaux dessinés à l'approche par le plateau des pions (`dessinerLePlateau`),
 * son libellé et son id, et l'avertissement de ce qui n'a pas encore de dessin ; une recherche filtre par libellé ou id.
 */
import { sectionsDesDecors, type SectionDesDecors, type VignetteDeLaGalerie } from '../../src/hote/galerieDesDecors';
import { aDessiner, dessinerALApproche } from '../kit/aLApproche';
import { cadre, esc, poserLesTextures } from '../kit/kit';
import { champ } from '../kit/saisies';
import { glose, rubrique, titre } from '../kit/textes';
import type { TerrainEnVue } from '../../src/hote/formesDeLaProjection';
import { auxIdsPropres, dessinerLePlateau, plateauCadre } from './plateau';

/** Le grossissement d'un plateau de la galerie sur sa taille en jeu. */
const LOUPE = 1.5;

/** Le `<svg>` du plateau de `terrain`, à la loupe (`plateauCadre`), aux ids propres à `cle` (`auxIdsPropres`). */
const plateauALaLoupe = (terrain: TerrainEnVue, cle: string): string => auxIdsPropres(plateauCadre(dessinerLePlateau(terrain), LOUPE), cle);

const vignette = ({ id, libelle, plateaux, sansDessin }: VignetteDeLaGalerie) =>
  `<figure class="decor-de-galerie" data-cherche="${esc(`${libelle} ${id}`.toLowerCase())}"><div class="plateaux" ${aDessiner(() => plateaux.map((p, i) => plateauALaLoupe(p, `${id}-${i}`)).join(''))}></div>`
  + `${sansDessin ? glose({ texte: 'Sans dessin', variante: 'avertissement' }) : ''}<figcaption>${esc(libelle)}<code>${esc(id)}</code></figcaption></figure>`;

/** La galerie des `sections` : chaque section dans son cadre, chaque groupe sous sa rubrique et son compte. */
const galerie = (sections: readonly SectionDesDecors[]): string =>
  `${titre({ texte: 'Galerie des décors', ecran: true })}${champ('Chercher', 'data-recherche', { attente: 'libellé ou id' })}`
  + sections.map((s) => cadre(s.groupes.map((g) => `${rubrique({ texte: esc(g.titre), note: String(g.vignettes.length) })}<div class="decors-de-galerie">${g.vignettes.map(vignette).join('')}</div>`).join(''),
    { ruban: s.titre, classe: 'section-de-galerie', attrs: `data-section="${s.id}"` })).join('');

/** Monte la galerie dans `racine`, et sa recherche. */
export function monterLaGalerie(racine: HTMLElement, sections: readonly SectionDesDecors[]): void {
  racine.innerHTML = galerie(sections);
  dessinerALApproche(racine);
  racine.querySelector<HTMLInputElement>('[data-recherche]')!.addEventListener('input', (ev) => {
    const cherche = (ev.target as HTMLInputElement).value.trim().toLowerCase();
    racine.querySelectorAll<HTMLElement>('[data-cherche]').forEach((el) => { el.hidden = !el.dataset.cherche!.includes(cherche); });
  });
}

if (import.meta.main) {
  poserLesTextures();
  monterLaGalerie(document.getElementById('galerie')!, sectionsDesDecors());
}
