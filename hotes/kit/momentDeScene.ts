/**
 * UN MOMENT EN PLEIN ÉCRAN (MyEdO/game#7875) : sa gravure, ceux des siens qui s'y tiennent, puis au pied ce qu'il est, ce qu'il en reste et le
 * geste qui le ferme ; une fouille, un mort, une mutation, un quartier perdu ou pris. Chaîne HTML que dessine `devantLaScene.css`.
 */
import type { MomentDeLaSemaine } from '../../src/hote/momentsDeLaSemaine';
import type { GroupeDePastilles } from '../../src/hote/pastille';
import type { DessinsDeLHote } from './elements';
import { esc } from './kit';
import { appelDeScene, gravureDeScene, groupesDePastilles, panneauDeScene, troupeDeScene, type OutilDeScene } from './piecesDeScene';

/** `corps` : du HTML, sous ce que le moment dit et apporte (`atouts`) ; `gisants` : ses morts, que veillent `membres` ; sans `suite`, il passe de lui-même. */
export interface VueDuMoment { gravure: string | null; titre: string; sousTitre?: string; dits: readonly string[]; atouts?: readonly GroupeDePastilles[]; membres?: readonly string[]; gisants?: readonly string[]; corps?: string; suite: OutilDeScene | null }

/** La gravure de chaque moment de la semaine. */
export const GRAVURE_DU_MOMENT = { mort: 'moment-mort', mutation: 'moment-mutation', perte: 'moment-defaite', prise: 'moment-prise' } as const satisfies Record<MomentDeLaSemaine['genre'], string>;

/** Les morts `gisants` étendus au milieu des leurs, `membres`, tournés vers eux de part et d'autre. */
const veillee = (gisants: readonly string[], membres: readonly string[], d: DessinsDeLHote): string => {
  const milieu = Math.ceil(membres.length / 2);
  return `<div class="gs-veillee">${troupeDeScene(membres.slice(0, milieu), d)}<div class="gs-gisants" style="--n:${gisants.length}" aria-hidden="true">${gisants.map((id) => `<span>${d.figurine?.(id) ?? ''}</span>`).join('')}</div>${troupeDeScene(membres.slice(milieu), d, { versLaGauche: true })}</div>`;
};

/** La gravure de ce que la bande fait de sa semaine : la ville, ou son camp ; sans camp, la route, ou l'auberge. */
export const GRAVURE_DU_CHOIX = { cite: 'moment-cite', camp: 'moment-camp' } as const;

export const momentDeScene = ({ gravure, titre, sousTitre, dits, atouts = [], membres = [], gisants = [], corps = '', suite }: VueDuMoment, d: DessinsDeLHote): string =>
  `<div class="gs-chrome gs-devant gs-fenetre gs-moment${gravure ? ' a-gravure' : ''}">${gravure ? gravureDeScene(gravure, d) : ''}${gisants.length ? veillee(gisants, membres, d) : membres.length ? troupeDeScene(membres, d) : ''}${
    panneauDeScene({ titre, sousTitre, pied: suite ? appelDeScene(suite) : '', corps: dits.map((x) => `<p>${esc(x)}</p>`).join('') + groupesDePastilles(atouts, d) + corps }, d)}</div>`;
