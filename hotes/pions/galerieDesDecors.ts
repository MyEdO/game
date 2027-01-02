/**
 * La page de la galerie des décors (#6457, `decors/index.html`, construite par `decors/construire.mjs`) : chaque vignette
 * des sections de la galerie (`sectionsDesDecors`), ses plateaux dessinés à l'approche par le plateau des pions (`dessinerLePlateau`),
 * son libellé et son id, et l'avertissement de ce qui n'a pas encore de dessin ; une recherche filtre par libellé ou id.
 */
import { sectionsDesDecors, type SectionDesDecors, type VignetteDeLaGalerie } from '../../src/hote/galerieDesDecors';
import { aDessiner, dessinerALApproche } from '../kit/aLApproche';
import { brancherLaRecherche, carteDeLaPlanche, chercherSurLaPlanche, legendeDeLaPlanche, plancheDeScene, sectionDeLaPlanche } from '../kit/plancheDeScene';
import type { TerrainEnVue } from '../../src/hote/formesDeLaProjection';
import { auxIdsPropres, dessinerLePlateau, plateauCadre } from './plateau';

/** Le grossissement d'un plateau de la galerie sur sa taille en jeu. */
const LOUPE = 1.5;

/** Le `<svg>` du plateau de `terrain`, à la loupe (`plateauCadre`), aux ids propres à `cle` (`auxIdsPropres`). */
const plateauALaLoupe = (terrain: TerrainEnVue, cle: string): string => auxIdsPropres(plateauCadre(dessinerLePlateau(terrain), LOUPE), cle);

const vignette = ({ id, libelle, plateaux, sansDessin }: VignetteDeLaGalerie) => carteDeLaPlanche({
  classe: 'decor-de-galerie', cherche: `${libelle} ${id}`, legende: legendeDeLaPlanche(libelle, id),
  dessin: `<div class="plateaux" ${aDessiner(() => plateaux.map((p, i) => plateauALaLoupe(p, `${id}-${i}`)).join(''))}></div>${sansDessin ? '<p class="gs-refus">Sans dessin</p>' : ''}`,
});

/** La galerie des `sections`. */
const galerie = (sections: readonly SectionDesDecors[]): string => plancheDeScene({
  titre: 'Galerie des décors', outils: chercherSurLaPlanche('Chercher un décor', 'Aucun décor ne porte ces mots.'),
  corps: sections.map((s) => sectionDeLaPlanche({ titre: s.titre, attrs: `data-section="${s.id}"`, groupes: s.groupes.map((g) => ({ titre: g.titre, cartes: g.vignettes.map(vignette) })) })).join(''),
});

/** Monte la galerie dans `racine`, et sa recherche. */
export function monterLaGalerie(racine: HTMLElement, sections: readonly SectionDesDecors[]): void {
  racine.innerHTML = galerie(sections);
  dessinerALApproche(racine);
  brancherLaRecherche(racine);
}

if (import.meta.main) {
  monterLaGalerie(document.getElementById('galerie')!, sectionsDesDecors());
}
