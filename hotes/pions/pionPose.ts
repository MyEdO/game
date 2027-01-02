/** La figurine posée sur un plateau, de l'éditeur de rencontre au fond des aventures. MyEdO/game#6789 */
import type { Banniere, CampEnVue } from '../../src/hote/campDuCombattant';

import { figurine, hauteurDeLaFigurine } from './figures';
import { esc } from '../kit/kit';
import { JAUGE_AU_DESSUS, placeDuPion } from './plateau';

/** Une figurine posée à sa `place` sur un plateau, au socle de son camp ; `id` la désigne, son `nom` se lit au survol et,
 *  `choisi`, au-dessus d'elle. */
export function pionPose(place: ReturnType<typeof placeDuPion>, { apparence, camp, sien, gisant = false, choisi = false, id, nom }: {
  apparence: Parameters<typeof figurine>[0]; camp: CampEnVue; sien?: Banniere['camp']; gisant?: boolean; choisi?: boolean; id?: string; nom?: string;
}): string {
  return `<div class="pion camp-${camp}${sien ? ` du-${sien}` : ''}${gisant ? ' gisant' : ''}${choisi ? ' actif' : ''}"${id === undefined ? '' : ` data-id="${esc(id)}"`}${nom === undefined || choisi ? '' : ` data-bulle="${esc(nom)}"`} style="left:${place.gauche}px;top:${place.haut}px;z-index:${place.rang};--s:${place.echelle};--haut:${hauteurDeLaFigurine(apparence) + JAUGE_AU_DESSUS}px">${figurine(apparence, camp)}${choisi && nom ? `<b class="nom-du-pion">${esc(nom)}</b>` : ''}</div>`;
}
