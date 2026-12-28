/** LE DÉCOR qu'un sort agrandit (op `agrandirLeDecor`), à son échelle dans la scène (`SceneEntity.echelle`). VDM 06 l.339-349 */
import type { OpsCtx } from '../engine/ops/contexte';
import { t } from '../i18n';
import { bus, EVT } from './bus';
import type { Get, Set } from './flowTypes';
import { decorDeLaScene } from './monde/decorVise';

/** Le crochet d'`applyOps` qui JOUE l'op `agrandirLeDecor` (`OpsCtx.onDecorAgrandi`), sur le décor visé. */
export function crochetDuDecorAgrandi(get: Get, set: Set): Required<Pick<OpsCtx, 'onDecorAgrandi'>> {
  return {
    onDecorAgrandi: ({ facteur }, cible) => {
      const { scene } = get();
      const decor = decorDeLaScene(scene, cible.id);
      if (!scene || !decor || (decor.echelle ?? 1) >= facteur) return [];
      set({ scene: { ...scene, entities: scene.entities.map((e) => (e.id === decor.id ? { ...e, echelle: facteur } : e)) } });
      bus.emit(EVT.SCENE_DIRTY);
      return [{ sorte: 'narration', texte: t('op.decorAgrandi') }];
    },
  };
}
