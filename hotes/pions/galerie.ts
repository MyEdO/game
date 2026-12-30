/**
 * La page de la galerie des pions (#6435, `galerie/index.html`, construite par `galerie/construire.mjs`) : chaque pion
 * des sections de la galerie (`sectionsDeLaGalerie`), sa figurine à sa taille sur le plateau (`ECHELLE_DES_FIGURINES`)
 * et au triple, chacune dans une case à son emprise (`empriseDeLaFigurine`), son buste, son libellé et son id, sur un
 * aplat sombre du kit ; une recherche filtre par libellé ou id.
 */
import { sectionsDeLaGalerie, type PionDeLaGalerie, type SectionDeLaGalerie } from '../../src/hote/galerieDesPions';
import { aDessiner, dessinerALApproche } from '../kit/aLApproche';
import { cadre, esc, poserLesTextures } from '../kit/kit';
import { champ } from '../kit/saisies';
import { glose, rubrique, titre } from '../kit/textes';
import { buste, DEGRADES_DES_FIGURINES, empriseDeLaFigurine, figurine } from './figures';
import { ECHELLE_DES_FIGURINES } from './piecesDuPlateau';

/** Les échelles d'une figurine dans la galerie : sa taille sur le plateau, et le triple. */
const ECHELLES = [ECHELLE_DES_FIGURINES, 3 * ECHELLE_DES_FIGURINES];

/** La figurine de `apparence` à chaque échelle, chacune dans une case à son emprise, puis son buste, dessinés à l'approche. */
const poses = (apparence: NonNullable<PionDeLaGalerie['apparence']>, camp: SectionDeLaGalerie['camp']) => {
  const { largeur, hauteur } = empriseDeLaFigurine(apparence);
  return `<div class="poses">${ECHELLES.map((s) => `<div class="pose" style="--s:${s};--l:${largeur};--h:${hauteur}" ${aDessiner(() => figurine(apparence, camp))}></div>`).join('')}<div class="buste" ${aDessiner(() => buste(apparence, camp))}></div></div>`;
};

const carte = ({ id, libelle, apparence }: PionDeLaGalerie, camp: SectionDeLaGalerie['camp']) =>
  `<figure class="pion-de-galerie" data-cherche="${esc(`${libelle} ${id}`.toLowerCase())}">${apparence
    ? poses(apparence, camp)
    : glose({ texte: 'Aucun pion', variante: 'avertissement' })}<figcaption>${esc(libelle)}<code>${esc(id)}</code></figcaption></figure>`;

/** La galerie des `sections` : chaque section dans son cadre, chaque groupe sous sa rubrique et son compte. */
export const galerie = (sections: readonly SectionDeLaGalerie[]): string =>
  `${titre({ texte: 'Galerie des pions', ecran: true })}${champ('Chercher', 'data-recherche', { attente: 'libellé ou id' })}${DEGRADES_DES_FIGURINES}`
  + sections.map((s) => cadre(s.groupes.map((g) => `${rubrique({ texte: esc(g.titre), note: String(g.pions.length) })}<div class="pions-de-galerie">${g.pions.map((p) => carte(p, s.camp)).join('')}</div>`).join(''),
    { ruban: s.titre, classe: 'section-de-galerie', attrs: `data-section="${s.id}"` })).join('');

/** Monte la galerie dans `racine`, et sa recherche. */
export function monterLaGalerie(racine: HTMLElement, sections: readonly SectionDeLaGalerie[]): void {
  racine.innerHTML = galerie(sections);
  dessinerALApproche(racine);
  racine.querySelector<HTMLInputElement>('[data-recherche]')!.addEventListener('input', (ev) => {
    const cherche = (ev.target as HTMLInputElement).value.trim().toLowerCase();
    racine.querySelectorAll<HTMLElement>('[data-cherche]').forEach((el) => { el.hidden = !el.dataset.cherche!.includes(cherche); });
  });
}

if (import.meta.main) {
  poserLesTextures();
  monterLaGalerie(document.getElementById('galerie')!, sectionsDeLaGalerie());
}
