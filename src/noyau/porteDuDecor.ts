/** LA PORTE OU LE CONTENANT qu'un sort déverrouille ou referme (op `porteDuDecor`), à son état dans les drapeaux de la scène
 *  (`defaireLesVerrous`, `setDoorOpen`, `basculerLaPorteBatie`). LDB 42 l.179 ; LDB 47 l.107, l.265 */
import type { OpsCtx } from '../engine/ops/contexte';
import { DIFFICULTY_LADDER } from '../engine/tests';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { bus, EVT } from './bus';
import type { Get, Set } from './flowTypes';
import { corpsDuMonde } from './marcheDuGroupe';
import { fermetureDe } from './monde/decorVise';
import { espaceDeLaScene } from './monde/espaceDeLaScene';
import { serrureDe } from './monde/moyensDOuverture';
import { basculerLaPorteBatie, setDoorOpen } from './monde/gestesDePorte';
import { defaireLesVerrous, verrousMis, type Verrou } from './monde/scene';

/** Le crochet d'`applyOps` qui JOUE l'op `porteDuDecor` (`OpsCtx.onPorteDuDecor`) ; une porte du bâti dont un corps tient la course
 *  reste ouverte. */
export function crochetDeLaPorte(get: Get, set: Set): Required<Pick<OpsCtx, 'onPorteDuDecor'>> {
  return {
    onPorteDuDecor: (op, cible, nombre) => {
      const { scene, catalogue } = get();
      const visee = scene && fermetureDe(scene, cible.id, catalogue);
      if (!visee) return [];
      const jouer = (suite: typeof scene, texte: PlayerText, n?: number) => {
        set({ scene: suite });
        bus.emit(EVT.SCENE_DIRTY);
        return [{ sorte: 'narration' as const, texte, ...(n === undefined ? {} : { nombre: n }) }];
      };
      if (op.geste === 'fermer') {
        if (!visee.ouvert) return [];
        if ('arete' in visee) return jouer(setDoorOpen(scene, visee.arete.x, visee.arete.y, visee.arete.side, visee.arete.z ?? 0, false), t('op.porteRefermee'));
        return 'batie' in visee && espaceDeLaScene(scene, catalogue).courseLibre(visee.batie, corpsDuMonde(get(), scene, catalogue))
          ? jouer(basculerLaPorteBatie(scene, visee.batie), t('op.porteRefermee')) : [];
      }
      const durete = (v: Verrou): number => (v.genre === 'corde' ? -1 : DIFFICULTY_LADDER.indexOf(serrureDe(v, catalogue).difficulty));
      const rangs = (visee.ouvert ? [] : verrousMis(scene, visee.p))
        .filter(({ verrou: v }) => (!op.genres || op.genres.includes(v.genre)) && !(op.saufMagique && v.magique))
        .sort((a, b) => durete(b.verrou) - durete(a.verrou)).slice(0, nombre).map(({ rang }) => rang);
      return rangs.length ? jouer(defaireLesVerrous(scene, visee.p, rangs), t('op.porteDeverrouillee'), rangs.length) : [];
    },
  };
}
