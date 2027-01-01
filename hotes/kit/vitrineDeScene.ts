/**
 * LA VITRINE D'UN CHOIX IMPORTANT EN SCÈNE (MyEdO/game#5215, MyEdO/game#6587) : ce qu'est la chose regardée, qui s'y tient debout, le geste qui la
 * choisit, puis l'écu de chacune. La faction à mener et ce qu'engage un personnage qui se crée s'y montrent ; feuille `vitrineDeScene.css`.
 */
import type { Portrait } from '../../src/hote/elements';
import type { DessinsDeLHote } from './elements';
import { constellation } from './paysage';
import { chosesDeScene, type ChoseDeScene } from './piecesDeScene';

/** Une figure : son axe et ses pieds en centièmes du cadre, sa hauteur en centièmes du sien ; `loin`, au second rang ; son plan, du plus lointain au plus proche. */
export interface Pose { x: number; pied: number; hauteur: number; plan: number; loin?: true; versLaGauche?: true }
/** La pose d'une figure debout, tournée vers le milieu du cadre. */
export const debout = (x: number, pied: number, hauteur: number, plan: number): Pose => ({ x, pied, hauteur, plan, ...(x < 50 ? { versLaGauche: true } : {}) });
/** Les figures `figures`, chacune à la prochaine place de son plan parmi `poses`. */
export function figuresDebout(figures: readonly Pick<Portrait, 'combattant' | 'plan'>[], poses: Readonly<Record<'debout' | 'sol' | 'fond', readonly Pose[]>>, d: DessinsDeLHote): string {
  const prises = { debout: 0, sol: 0, fond: 0 };
  return figures.map(({ combattant, plan = 'debout' as const }) => {
    const pose = poses[plan][prises[plan]++] as Pose | undefined;
    return pose ? `<span${pose.loin ? ' class="loin"' : ''} style="left:${pose.x}%;bottom:${pose.pied}%;height:${pose.hauteur}%;z-index:${pose.plan}">${d.figurine?.(combattant, !!pose.versLaGauche) ?? ''}</span>` : '';
  }).join('');
}

/** Les étoiles des couches `couches` dans leur rond de nuit. */
export const astreDeScene = (couches: readonly string[], d: DessinsDeLHote): string => `<span class="gs-astre">${constellation(d.paysage([...couches]))}</span>`;

/** Les choses au plus d'un rang, chacune à son nom ; au-delà, elles en font deux. */
export const D_UN_RANG = 12;

export interface VitrineDeScene {
  /** Ce qui se lit de la chose regardée, en HTML. */
  lu: string;
  figures: string;
  appel: string;
  /** Ce qui se choisit : en rang au pied de la scène, ou étalé au milieu (`etal`) ; en HTML, ce qui en tient la place. */
  choses: readonly ChoseDeScene[] | string;
  etal?: boolean;
}

/** La charpente de tout écran où l'on choisit : ce qui se lit à gauche, qui s'y tient debout, le geste qui engage, toujours à la même place, puis ce qui se choisit. */
export const vitrineDeScene = ({ lu, figures, appel, choses, etal }: VitrineDeScene, d: DessinsDeLHote): string =>
  `<section class="gs-presentation">${lu}</section>
  <div class="gs-bande-debout" aria-hidden="true">${figures}</div>
  ${appel}
  <nav class="gs-offres">${typeof choses === 'string' ? choses : chosesDeScene(choses, d, { choisir: true, ...(etal ? {} : { parRang: choses.length > D_UN_RANG ? Math.ceil(choses.length / 2) : choses.length }) })}</nav>`;
