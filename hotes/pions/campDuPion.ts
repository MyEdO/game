import type { CombattantProjete } from '../../src/hote/formesDeLaProjection';

/** Les camps qu'un pion a pris (`poserLeCamp`). */
const CLASSES_DU_CAMP = /^(?:camp-(?:groupe|ennemis|neutre)|du-.+)$/;
/** Pose sur le pion `el` le camp de `c` et sa bannière, à la place de ceux qu'il portait. MyEdO/game#5275 */
export function poserLeCamp(el: HTMLElement, c: CombattantProjete): void {
  el.classList.remove(...[...el.classList].filter((x) => CLASSES_DU_CAMP.test(x)));
  el.classList.add(`camp-${c.camp}`, ...(c.banniere ? [`du-${c.banniere.camp}`] : []));
}
