/** Les avertissements de l'auteur, et le projet où ils se cherchent. */
import type { NarratifBlock } from '../../data/schemas/defs-scenes/narratif';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import type { Combatant } from '../../engine/types';
import type { Scene, SceneEntity } from '../monde/scene';
import { nomDEntite, sceneNpc } from '../monde/sceneNpc';
import { objetInstanciableDuNarratif, presetDuNarratif } from '../monde/resolveursDuNarratif';
import type { PlanDefectAt, PlanDefectFamily } from '../planDefects';
import { sourceDeLaGraine } from '../rollSeam';
import { placeServices, type WorldMap } from '../worldMap';

export interface Warning {
  level: 'error' | 'warn';
  sceneId: string;
  scope: 'architecture' | 'entity' | 'trigger' | 'dialogue' | 'encounter' | 'scene' | 'worldMap' | 'narratif' | 'plan';
  /** Id du fautif (pour clic → sélection dans l'éditeur). */
  refId?: string;
  architectureRef?: ArchitectureWarningRef;
  /** Défaut de PLAN (`scope: 'plan'`) : famille + endroit à corriger, pour que l'éditeur y emmène. */
  plan?: { family: PlanDefectFamily; at: PlanDefectAt };
  /** Le point d'entrée fautif (son id), où l'éditeur emmène. */
  fautif?: { entree: string };
  message: string;
}

export type ArchitectureWarningRef =
  | { type: 'architectureBody'; id: string }
  | { type: 'architectureStorey'; bodyId: string; id: string }
  | { type: 'architecturePart'; bodyId: string; storeyId: string; id: string }
  | { type: 'facadeSection'; bodyId: string; id: string }
  | { type: 'roofSection'; bodyId: string; id: string };

/** Le projet validé, ses références résolues sous le catalogue `cat`, et les avertissements qui s'y trouvent. */
export interface ProjetValide {
  readonly scenes: readonly Scene[];
  readonly worldMap: WorldMap | null | undefined;
  readonly narratif: NarratifBlock | undefined;
  readonly cat: Catalogue;
  readonly sceneIds: ReadonlySet<string>;
  readonly presetDe: ReturnType<typeof presetDuNarratif>;
  readonly avis: Warning[];
  /** Les offres de l'établissement `id` de la carte ; `undefined` s'il n'y est pas. */
  offresDe(id: string): ReadonlySet<string> | undefined;
  /** Le personnage `id` de la scène `s`, à sa fiche. */
  pnj(s: Scene, id: string): Combatant | undefined;
  nomDe(e: SceneEntity): string;
}

export function projetValide(scenes: readonly Scene[], worldMap: WorldMap | null | undefined, narratif: NarratifBlock | undefined, cat: Catalogue): ProjetValide {
  const presetDe = presetDuNarratif(narratif), resolveTrapping = objetInstanciableDuNarratif(narratif, cat);
  let offres: ReadonlyMap<string, ReadonlySet<string>> | undefined;
  return {
    offresDe: (id) => (offres ??= new Map((worldMap?.places ?? []).flatMap((lieu) =>
      placeServices(lieu, scenes.find((s) => s.id === lieu.scene.id), cat).map((e) => [e.id, new Set(e.offres.map((o) => o.id))] as const)))).get(id),
    scenes, worldMap, narratif, cat, presetDe, avis: [], sceneIds: new Set(scenes.map((s) => s.id)),
    pnj: (s, id) => sceneNpc(s, id, presetDe, sourceDeLaGraine, resolveTrapping, cat),
    nomDe: (e) => nomDEntite(e, presetDe, sourceDeLaGraine, cat) ?? e.id,
  };
}
