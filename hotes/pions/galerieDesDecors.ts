/**
 * La page de la galerie des décors (#6457, `decors/index.html`, construite par `decors/construire.mjs`) : chaque vignette
 * des sections de la galerie (`sectionsDesDecors`), ses plateaux dessinés par le plateau des pions (`dessinerLePlateau`),
 * son libellé et son id, et l'avertissement de ce qui n'a pas encore de dessin ; une recherche filtre par libellé ou id.
 */
import { sectionsDesDecors, type SectionDesDecors, type VignetteDeLaGalerie } from '../../src/hote/galerieDesDecors';
import { cadre, esc, poserLesTextures } from '../kit/kit';
import { champ } from '../kit/saisies';
import { glose, rubrique, titre } from '../kit/textes';
import type { TerrainEnVue } from '../../src/hote/projection';
import { auxIdsPropres, dessinerLePlateau } from './plateau';

/** Le grossissement d'un plateau de la galerie sur sa taille en jeu. */
const LOUPE = 1.5;

/** Le `<svg>` du plateau de `terrain`, cadré sur sa fenêtre à montrer (`cadrage`) au lieu du hors-carte qui l'entoure, à la
 *  loupe, aux ids propres à `cle` (`auxIdsPropres`). */
function plateauCadre(terrain: TerrainEnVue, cle: string): string {
  const { svg, cadrage: { x, y, largeur, hauteur } } = dessinerLePlateau(terrain);
  return auxIdsPropres(svg, cle).replace(/^<svg class="plateau-sol" viewBox="[^"]*" width="[^"]*" height="[^"]*" style="[^"]*"/, `<svg class="plateau-sol" viewBox="${x} ${y} ${largeur} ${hauteur}" width="${LOUPE * largeur}" height="${LOUPE * hauteur}"`);
}

const vignette = ({ id, libelle, plateaux, sansDessin }: VignetteDeLaGalerie) =>
  `<figure class="decor-de-galerie" data-cherche="${esc(`${libelle} ${id}`.toLowerCase())}"><div class="plateaux">${plateaux.map((p, i) => plateauCadre(p, `${id}-${i}`)).join('')}</div>`
  + `${sansDessin ? glose({ texte: 'Sans dessin', variante: 'avertissement' }) : ''}<figcaption>${esc(libelle)}<code>${esc(id)}</code></figcaption></figure>`;

/** La galerie des `sections` : chaque section dans son cadre, chaque groupe sous sa rubrique et son compte. */
export const galerie = (sections: readonly SectionDesDecors[]): string =>
  `${titre({ texte: 'Galerie des décors', ecran: true })}${champ('Chercher', 'data-recherche', { attente: 'libellé ou id' })}`
  + sections.map((s) => cadre(s.groupes.map((g) => `${rubrique({ texte: esc(g.titre), note: String(g.vignettes.length) })}<div class="decors-de-galerie">${g.vignettes.map(vignette).join('')}</div>`).join(''),
    { ruban: s.titre, classe: 'section-de-galerie', attrs: `data-section="${s.id}"` })).join('');

/** Monte la galerie dans `racine`, et sa recherche. */
export function monterLaGalerie(racine: HTMLElement, sections: readonly SectionDesDecors[]): void {
  racine.innerHTML = galerie(sections);
  racine.querySelector<HTMLInputElement>('[data-recherche]')!.addEventListener('input', (ev) => {
    const cherche = (ev.target as HTMLInputElement).value.trim().toLowerCase();
    racine.querySelectorAll<HTMLElement>('[data-cherche]').forEach((el) => { el.hidden = !el.dataset.cherche!.includes(cherche); });
  });
}

if (import.meta.main) {
  poserLesTextures();
  monterLaGalerie(document.getElementById('galerie')!, sectionsDesDecors());
}
