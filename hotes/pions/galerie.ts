/**
 * La page de la galerie des pions (#6435, `galerie/index.html`, construite par `galerie/construire.mjs`) : chaque pion
 * des sections de la galerie (`sectionsDeLaGalerie`), sa figurine à sa taille sur le plateau (`ECHELLE_DES_FIGURINES`)
 * et au triple, chacune dans une case à son emprise (`empriseDeLaFigurine`), son buste, son libellé et son id, sur un
 * aplat sombre du kit ; une recherche filtre par libellé ou id.
 */
import { sectionsDeLaGalerie, type PionDeLaGalerie, type SectionDeLaGalerie } from '../../src/hote/galerieDesPions';
import { aDessiner, dessinerALApproche } from '../kit/aLApproche';
import { brancherLaRecherche, carteDeLaPlanche, chercherSurLaPlanche, legendeDeLaPlanche, plancheDeScene, sectionDeLaPlanche } from '../kit/plancheDeScene';
import { buste, DEGRADES_DES_FIGURINES, empriseDeLaFigurine, figurine } from './figures';
import { ECHELLE_DES_FIGURINES } from './piecesDuPlateau';

/** Les échelles d'une figurine dans la galerie : sa taille sur le plateau, et le triple. */
const ECHELLES = [ECHELLE_DES_FIGURINES, 3 * ECHELLE_DES_FIGURINES];

/** La figurine de `apparence` à chaque échelle, chacune dans une case à son emprise, puis son buste, dessinés à l'approche. */
const poses = (apparence: NonNullable<PionDeLaGalerie['apparence']>, camp: SectionDeLaGalerie['camp']) => {
  const { largeur, hauteur } = empriseDeLaFigurine(apparence);
  return `<div class="poses">${ECHELLES.map((s) => `<div class="pose" style="--s:${s};--l:${largeur};--h:${hauteur}" ${aDessiner(() => figurine(apparence, camp))}></div>`).join('')}<div class="buste" ${aDessiner(() => buste(apparence, camp))}></div></div>`;
};

const carte = ({ id, libelle, apparence }: PionDeLaGalerie, camp: SectionDeLaGalerie['camp']) => carteDeLaPlanche({
  classe: 'pion-de-galerie', cherche: `${libelle} ${id}`, legende: legendeDeLaPlanche(libelle, id),
  dessin: apparence ? poses(apparence, camp) : '<p class="gs-refus">Aucun pion</p>',
});

/** La galerie des `sections`. */
export const galerie = (sections: readonly SectionDeLaGalerie[]): string => plancheDeScene({
  titre: 'Galerie des pions', outils: chercherSurLaPlanche('Chercher un pion', 'Aucun pion ne porte ces mots.'),
  corps: DEGRADES_DES_FIGURINES + sections.map((s) => sectionDeLaPlanche({ titre: s.titre, attrs: `data-section="${s.id}"`, groupes: s.groupes.map((g) => ({ titre: g.titre, cartes: g.pions.map((p) => carte(p, s.camp)) })) })).join(''),
});

/** Monte la galerie dans `racine`, et sa recherche. */
export function monterLaGalerie(racine: HTMLElement, sections: readonly SectionDeLaGalerie[]): void {
  racine.innerHTML = galerie(sections);
  dessinerALApproche(racine);
  brancherLaRecherche(racine);
}

if (import.meta.main) {
  monterLaGalerie(document.getElementById('galerie')!, sectionsDeLaGalerie());
}
