/**
 * La page de la galerie des pions (#6435, `galerie/index.html`, construite par `galerie/construire.mjs`) : chaque pion
 * des sections de la galerie (`sectionsDeLaGalerie`), sa figurine à sa taille sur le plateau (`ECHELLE_DES_FIGURINES`)
 * et au triple, chacune dans une case à son emprise (`empriseDeLaFigurine`), son buste, son libellé et son id, sur un
 * aplat sombre du kit ; une recherche filtre par libellé ou id.
 */
import { attributDeRecherche, monterLaPage, pageDeGalerie } from './pageDeGalerie';
import { sectionsDeLaGalerie, type PionDeLaGalerie, type SectionDeLaGalerie } from '../../src/hote/galerieDesPions';
import { aDessiner } from '../kit/aLApproche';
import { esc, poserLesTextures } from '../kit/kit';
import { glose } from '../kit/textes';
import { buste, DEGRADES_DES_FIGURINES, empriseDeLaFigurine, figurine } from './figures';
import { ECHELLE_DES_FIGURINES } from './plateau';

/** Les échelles d'une figurine dans la galerie : sa taille sur le plateau, et le triple. */
const ECHELLES = [ECHELLE_DES_FIGURINES, 3 * ECHELLE_DES_FIGURINES];

/** La figurine de `apparence` à chaque échelle, chacune dans une case à son emprise, puis son buste, dessinés à l'approche. */
const poses = (apparence: NonNullable<PionDeLaGalerie['apparence']>, camp: SectionDeLaGalerie['camp']) => {
  const { largeur, hauteur } = empriseDeLaFigurine(apparence);
  return `<div class="poses">${ECHELLES.map((s) => `<div class="pose" style="--s:${s};--l:${largeur};--h:${hauteur}" ${aDessiner(() => figurine(apparence, camp))}></div>`).join('')}<div class="buste" ${aDessiner(() => buste(apparence, camp))}></div></div>`;
};

const carte = ({ id, libelle, apparence }: PionDeLaGalerie, camp: SectionDeLaGalerie['camp']) =>
  `<figure class="pion-de-galerie" ${attributDeRecherche(libelle, id)}>${apparence
    ? poses(apparence, camp)
    : glose({ texte: 'Aucun pion', variante: 'avertissement' })}<figcaption>${esc(libelle)}<code>${esc(id)}</code></figcaption></figure>`;

/** La galerie des `sections` et sa recherche. */
export const galerie = (sections: readonly SectionDeLaGalerie[]): string =>
  pageDeGalerie('Galerie des pions', DEGRADES_DES_FIGURINES, sections.map((s) => ({
    id: s.id, titre: s.titre, groupes: s.groupes.map((g) => ({ titre: g.titre, cartes: g.pions.map((p) => carte(p, s.camp)) })),
  })), 'pions-de-galerie');

if (import.meta.main) {
  poserLesTextures();
  monterLaPage(document.getElementById('galerie')!, galerie(sectionsDeLaGalerie()));
}
