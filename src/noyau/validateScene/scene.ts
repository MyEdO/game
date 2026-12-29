/** La scène en cours de validation, vue comme au jeu, et ce qui s'y signale. */
import { PERSONNAGES_DE_LA_SCENE } from '../../data/schemas/defs-scenes/communs';
import { sceneSchema } from '../../data/schemas/defs-scenes/scene';
import { idsDeLaPortee } from '../../data/schemas/grammaire/collection-cle';
import type { EffectRefCtx } from '../effets/contratDesEffets';
import { sceneEnJeu } from '../lisiere';
import { groupePosable } from '../monde/exploreNav';
import { isMerScene, type Scene } from '../monde/scene';
import type { ArchitectureWarningRef, ProjetValide, Warning } from './avis';

export interface SceneValidee {
  readonly p: ProjetValide;
  readonly s: Scene;
  /** Le monde où l'on marche et où l'on pose : la scène comme au jeu (`sceneEnJeu`). */
  readonly vue: Scene;
  /** Les couches écrites, où tient un étage d'architecture. */
  readonly etages: ReadonlySet<number>;
  /** Le départ, la connectivité et l'empreinte au sol n'ont de sujet qu'à l'échelle du pas : à celle de la mer, tout le monde flotte à bord. */
  readonly echelleDuPas: boolean;
  /** Ce que les `refs` des effets lisent (`contratDesEffets`). */
  readonly refs: EffectRefCtx;
  dedans(x: number, y: number): boolean;
  signaler(level: Warning['level'], scope: Warning['scope'], refId: string | undefined, message: string, architectureRef?: ArchitectureWarningRef): void;
}

export function sceneValidee(p: ProjetValide, s: Scene): SceneValidee {
  const { w, h } = s.dimensions, vue = sceneEnJeu(s, p.cat);
  const dedans = (x: number, y: number) => x >= 0 && y >= 0 && x < w && y < h;
  return {
    p, s, vue, dedans, etages: new Set(s.layers.map((l) => l.z)), echelleDuPas: !isMerScene(s),
    refs: {
      catalogue: p.cat, sceneIds: p.sceneIds, entityIds: new Set(idsDeLaPortee(sceneSchema, s, PERSONNAGES_DE_LA_SCENE)),
      npcSheet: (id) => p.pnj(s, id), within: dedans, walkable: (x, y, z) => groupePosable(vue, { x, y, z }, p.cat),
    },
    signaler: (level, scope, refId, message, architectureRef) => { p.avis.push({ level, sceneId: s.id, scope, refId, message, architectureRef }); },
  };
}
