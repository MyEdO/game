/**
 * La page de la galerie des décors (#6457, `decors/index.html`, construite par `decors/construire.mjs`) : chaque vignette
 * des sections de la galerie (`sectionsDesDecors`), ses plateaux dessinés à l'approche par le plateau des pions (`dessinerLePlateau`),
 * son libellé et son id, et l'avertissement de ce qui n'a pas encore de dessin ; une recherche filtre par libellé ou id.
 */
import { attributDeRecherche, monterLaPage, pageDeGalerie } from './pageDeGalerie';
import { sectionsDesDecors, type SectionDesDecors, type VignetteDeLaGalerie } from '../../src/hote/galerieDesDecors';
import { aDessiner } from '../kit/aLApproche';
import { esc, poserLesTextures } from '../kit/kit';
import { glose } from '../kit/textes';
import type { TerrainEnVue } from '../../src/hote/projection';
import { auxIdsPropres, dessinerLePlateau, plateauCadre } from './plateau';

/** Le grossissement d'un plateau de la galerie sur sa taille en jeu. */
const LOUPE = 1.5;

/** Le `<svg>` du plateau de `terrain`, à la loupe (`plateauCadre`), aux ids propres à `cle` (`auxIdsPropres`). */
const plateauALaLoupe = (terrain: TerrainEnVue, cle: string): string => auxIdsPropres(plateauCadre(dessinerLePlateau(terrain), LOUPE), cle);

const vignette = ({ id, libelle, plateaux, sansDessin }: VignetteDeLaGalerie) =>
  `<figure class="decor-de-galerie" ${attributDeRecherche(libelle, id)}><div class="plateaux" ${aDessiner(() => plateaux.map((p, i) => plateauALaLoupe(p, `${id}-${i}`)).join(''))}></div>`
  + `${sansDessin ? glose({ texte: 'Sans dessin', variante: 'avertissement' }) : ''}<figcaption>${esc(libelle)}<code>${esc(id)}</code></figcaption></figure>`;

/** La galerie des `sections` et sa recherche. */
export const galerie = (sections: readonly SectionDesDecors[]): string =>
  pageDeGalerie('Galerie des décors', '', sections.map((s) => ({
    id: s.id, titre: s.titre, groupes: s.groupes.map((g) => ({ titre: g.titre, cartes: g.vignettes.map(vignette) })),
  })), 'decors-de-galerie');

if (import.meta.main) {
  poserLesTextures();
  monterLaPage(document.getElementById('galerie')!, galerie(sectionsDesDecors()));
}
