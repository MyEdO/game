/** L'habillage d'un mur. */
import type { WallSeg } from './scene';

/** Les propriétés d'un `WallSeg` qu'un char de LÉGENDE d'arête peut ÉCRIRE (`MapSpec.wallLegend`) :
 *  la MATIÈRE mécanique (`structure`, id de `structures.json`) et/ou le LOOK pur (`appearance`, id de
 *  `structureAppearance.json`). Liste UNIQUE — parse (`noyau/monde/asciiMap`), recopie (`noyau/mapSpec`) et
 *  clé d'export (`noyau/monde/sceneToAscii`) itèrent dessus, jamais sur une énumération locale.
 *  N+1 propriété = DEUX lignes : ici, et dans `wallSegSchema` (`data/schemas/defs-scenes/scene.ts`). */
export const WALL_OVERLAY_KEYS = ['structure', 'appearance'] as const;

/** Ce qu'un char de légende d'arête écrit sur une arête — cf. `WALL_OVERLAY_KEYS`. */
export type WallOverlay = Pick<WallSeg, (typeof WALL_OVERLAY_KEYS)[number]>;

/** Les clés DÉFINIES d'un overlay, jamais une clé posée à `undefined` : `wallSegSchema` est un
 *  `z.strictObject` et une clé explicite à `undefined` ferait diverger toute comparaison structurelle. */
export function wallOverlayOf(src: WallOverlay): WallOverlay {
  const out: WallOverlay = {};
  for (const k of WALL_OVERLAY_KEYS) if (src[k] !== undefined) out[k] = src[k];
  return out;
}
