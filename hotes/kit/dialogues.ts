/**
 * Le dialogue du kit (MyEdO/game#5817) : une fenêtre modale au-dessus de la page voilée, son titre, son corps, ses gestes au pied et la croix, qui
 * porte `fermer`, les attributs du geste qui la ferme, que la page écoute comme ses autres gestes. Chaîne HTML que dessine `piecesDeScene.css`.
 */
import { esc } from './kit';

/** Un dialogue : son `titre` (son nom accessible), son `corps` et son `pied` (HTML rendu), `fermer` les attributs du
 *  geste qui le ferme. */
export const dialogue = ({ titre, corps, pied = '', fermer }: { titre: string; corps: string; pied?: string; fermer: string }) =>
  `<div class="voile-du-dialogue en-scene gs-devant gs-chrome" data-primitive="dialogue"><div class="dialogue gs-panneau" role="dialog" aria-modal="true" aria-label="${esc(titre)}"><i class="gs-lisere"></i><div class="tete"><h2>${esc(titre)}</h2><button type="button" class="fermer" ${fermer} aria-label="Fermer">×</button></div><div class="corps">${corps}</div>${
    pied ? `<div class="pied gs-outils">${pied}</div>` : ''}</div></div>`;
