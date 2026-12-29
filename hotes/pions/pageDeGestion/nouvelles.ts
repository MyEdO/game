/** Ce que l'écran du lieu dit du carnet et du tableau d'annonces. */
import type { Entite } from '../../../src/hote/elements';
import { annoncesDuService, offresDe } from '../../kit/carnet';
import type { DessinsDeLHote } from '../../kit/elements';
import { esc, plaque } from '../../kit/kit';
import { sceau } from '../../kit/marques';
import { etiquette, nom } from '../../kit/textes';
import type { ZonesDuPanneau } from './vue';

/** Le tableau d'annonces du service `service` aux zones `z`, aux zones du carnet (`annoncesDuService`), le lieu nommé par
 *  le titre de sa fenêtre ; `undefined` sans offre. MyEdO/game#7025 */
export function annoncesDe(z: ZonesDuPanneau, service: string) {
  const svc = z['fenetre.corps'].find((e): e is Entite => e.type === 'entite' && e.id === service && offresDe(e).length > 0);
  return svc && annoncesDuService(svc, z['fenetre.titre']?.[0]?.texte ?? '');
}

/** Une nouvelle de l'écran du lieu, à son sceau : ce qui arrive (`arrive`), ce que c'est (`corps`), et le geste qui la suit. */
export const noteDuLieu = (d: DessinsDeLHote, arrive: string, corps: string, geste = ''): string =>
  `<div class="avis pris" role="status">${sceau(d.icone('interface/fait'))}<div>${etiquette({ texte: arrive, teinte: 'or' })}${corps}</div>${geste}</div>`;

/** Une nouvelle du carnet, à sa clé : ce qui arrive, son nom et l'entrée `page` où elle se lit. */
export interface NouvelleDuCarnet { cle: string; arrive: string; nom: string; page: string }

const porteLaPuce = (e: Entite, id: string): boolean => e.elements.some((x) => x.type === 'puce' && x.id === id);

/** Ce que dit le carnet `entrees` (`carnet.affaires`) : chaque entrée inscrite, puis son Ambition accomplie ou chacune de
 *  ses étapes franchies. MyEdO/game#7459 */
export const nouvellesDuCarnet = (entrees: readonly Entite[]): NouvelleDuCarnet[] => entrees.flatMap((e) => {
  const dire = (cle: string, arrive: string, nom: string): NouvelleDuCarnet => ({ cle, arrive, nom, page: e.id });
  return [
    dire(e.id, 'Inscrit au carnet', e.nom),
    ...(porteLaPuce(e, 'accomplie') ? [dire(`${e.id}/accomplie`, 'Ambition accomplie', e.nom)]
      : e.elements.flatMap((x) => (x.type === 'entite' && porteLaPuce(x, 'franchie') ? [dire(`${e.id}/${x.id}`, 'Étape franchie', x.nom)] : []))),
  ];
});

export const noteDuCarnet = (nouvelles: readonly NouvelleDuCarnet[], d: DessinsDeLHote) =>
  nouvelles.map((n) => noteDuLieu(d, n.arrive, nom({ texte: esc(n.nom), taille: 'petit' }), plaque('Lire', `data-a="carnet" data-id="${esc(n.page)}"`, { taille: 'petite' }))).join('');
