/** LA RÉSERVE EN SCÈNE (MyEdO/game#5215) : ce que la bande a mis de côté sur ce qu'il lui faut, la course des bandes, puis à droite ce qu'elle peut en faire et
 *  le geste qui le fait. Chaînes HTML que dessinent `piecesDeScene.css` et `grandeScene.css`. */
import type { ReserveEnScene } from '../../src/hote/reserveEnScene';
import type { DessinsDeLHote } from './elements';
import { esc } from './kit';
import {
  appelDeScene,
  bourseDeScene,
  gesteDuBoutonDeScene,
  jaugeDeScene,
  ligneDeScene,
  pageDeScene,
  panneauDeScene,
  peinture,
  signeDeScene,
  type OutilDeScene,
} from './piecesDeScene';

export interface VueDeLaReserve {
  reserve: ReserveEnScene;
  bourse: Parameters<typeof bourseDeScene>[0];
  outils: readonly OutilDeScene[];
  refus: string | null;
  /** Ce que le dernier geste de la page a fait. */
  dit: string | null;
}

export function reserveDeScene({ reserve: { titre, objet, icone, n, but, bandes, gestes }, bourse, outils, refus, dit }: VueDeLaReserve, d: DessinsDeLHote): string {
  const plein = Math.max(1, but ?? Math.max(...bandes.map((b) => b.n)));
  // Ce qui ferme le geste tenu se lit sur son bouton.
  const lignes = gestes.valeurs.map((b) => ligneDeScene({
    tete: b.dessin ? peinture(b.dessin, d) : '', nom: b.libelle, fermee: b.refus, marques: b.prix ? `<em>${esc(b.prix)}</em>` : '', precision: (b.id === gestes.tenu.id ? null : b.refus) ?? b.exige, tenue: b.id === gestes.tenu.id, attrs: `data-geste-de-reserve="${esc(b.id)}"`,
  })).join('');
  return pageDeScene({
    classe: 'gs-compagnie gs-reserve', titre, sous: bourseDeScene(bourse, d), outils, refus, dit,
    corps: `<div class="gs-tas"><div class="gs-tas-nous"><i>${peinture(icone, d)}</i><b>${n}</b>${but === null ? '' : `<span>sur ${but}</span>`}<em>${esc(objet)}</em></div>
      <ul class="gs-course">${bandes.map((b) => `<li${b.nous ? ' class="nous"' : ''}>${signeDeScene(b.ecu, d)}<b>${esc(b.nom)}</b>${jaugeDeScene(b.n, plein)}<em>${b.n}</em></li>`).join('')}</ul></div>`
      + panneauDeScene({
        titre: gestes.titre, cle: 'reserve', corps: lignes, pied: appelDeScene({ ...gesteDuBoutonDeScene(gestes.tenu), touche: 'Entrée' }),
      }, d),
  });
}
