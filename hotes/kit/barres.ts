/** Les commandes posées sur une visite 3D. MyEdO/game#5236 */
import { esc } from './kit';
import { jaugeDeScene, outilDeScene } from './piecesDeScene';

/** La barre d'un film : le geste `passer`. */
export const barreDuFilm = ({ passer }: { passer: string }): string => outilDeScene({ nom: passer, attrs: 'data-passer data-id="passer-le-film"' });

/** Ce que la barre d'une visite montre : son `retour`, et ce qu'elle dit (`null`, rien) : l'`alerte` d'un échec, la
 *  `part` chargée, ou les commandes. */
export interface VueDeLaVisite { retour: string; dit: { texte: string; alerte?: true; part?: number } | null }

export const barreDeLaVisite = ({ retour, dit }: VueDeLaVisite): string => outilDeScene({ nom: retour, attrs: 'data-retour-carte data-id="retour-carte"' })
  + (dit ? `<div role="${dit.alerte ? 'alert' : 'status'}" class="${dit.alerte ? 'gs-refus' : 'gs-dit'}" data-zone-posee="dit">${esc(dit.texte)}${dit.part === undefined ? '' : jaugeDeScene(dit.part, 1)}</div>` : '');
