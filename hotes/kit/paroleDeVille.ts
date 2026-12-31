/**
 * LA PAROLE DANS LA RUE (MyEdO/game#7262) : l'habitant que le visiteur aborde, ce qu'il dit et les réponses, au pied de l'écran, la rue vivante
 * au-dessus. Chaîne HTML que dessinent `piecesDeScene.css`, `devantLaScene.css` et la conversation de `grandeScene.css`.
 */
import type { ReponseEnScene } from '../../src/hote/enScene';
import type { DessinsDeLHote } from './elements';
import { repliqueDeScene, reponsesDeScene } from './grandeScene';
import { panneauDeScene } from './piecesDeScene';

export const PAROLE_DE_VILLE = { cadres: [], socle: [], classe: 'gs-devant' } as const;

/** Qui parle, à défaut de nom ce qui se raconte, son métier, sa réplique et ce qu'on peut lui répondre. */
export interface VueDeLaParole { nom?: string; metier?: string; replique: string; reponses: readonly ReponseEnScene[] }
export const paroleDeVille = ({ nom, metier, replique, reponses }: VueDeLaParole, d: DessinsDeLHote): string =>
  `<div class="gs-chrome gs-devant parle"><div class="gs-conversation sans-visage" role="dialog"${nom ? '' : ' aria-label="Récit"'}>${
    panneauDeScene({ titre: nom, sousTitre: metier, corps: repliqueDeScene(replique), pied: reponsesDeScene(reponses) }, d)}</div></div>`;
