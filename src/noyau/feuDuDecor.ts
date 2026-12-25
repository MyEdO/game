/**
 * LES FEUX DU DÉCOR qu'un sort allume ou éteint (op `feuDuDecor`) : son état vit dans les drapeaux de la scène
 * (`poserLesFeux`), que lit sa lumière (`placerLesLumieres`, `monde/vision.ts`).
 */
import type { OpsCtx } from '../engine/ops';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Get, Set } from './flowTypes';
import { poserLesFeux } from './monde/scene';
import { casesContiennent } from './monde/zones';
import { caseDuRegard } from './visionState';

/** Le crochet d'`applyOps` qui JOUE l'op `feuDuDecor` (`OpsCtx.onFeuDuDecor`). VDM 10 l.262-270 ; ISS 12 l.10-28 */
export function crochetDuFeu(get: Get, set: Set): Required<Pick<OpsCtx, 'onFeuDuDecor'>> {
  return {
    onFeuDuDecor: (op, cible, ctx) => {
      const { scene, catalogue } = get();
      const point = ctx.centreDeZone ?? caseDuRegard(get(), cible);
      if (!scene || !point) return;
      const cases = ctx.casesDeZone ?? [point];
      const feux = scene.entities.filter((e) => {
        const light = e.kind === 'prop' ? entreeDe('props', e.decor?.id, catalogue)?.light : undefined;
        return !!light?.feu && (op.max === undefined || (e.light?.radiusM ?? light.radiusM) <= op.max) && casesContiennent(cases, { ...e.pos, z: e.z }, scene, catalogue);
      });
      const apres = poserLesFeux(scene, feux.map((e) => e.id), op.geste === 'allumer');
      if (apres !== scene) set({ scene: apres });
    },
  };
}
