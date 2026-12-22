/**
 * Nuit de la SCÈNE sans niveau de lumière posé, et empreinte des décors. Vit au noyau (lit la Scène).
 */
import type { Scene, SceneDuVolume, SceneEntity } from './scene';
import { isIndoor } from './scene';
import { sceneMetresPerTile } from '../../geometry/grid';
import { isNight } from '../../engine/clock';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { entiteFootTiles, estCoqueTerrestrePosee } from './footprint';
import { memoByRefDeps } from './sceneMemo';
import { actionsAuthorees } from './usable';

/** La scène sans niveau de lumière posé est-elle de nuit : extérieur dans la fenêtre de nuit de l'HORLOGE (`gameTime`),
 *  l'intérieur restant éclairé (#T1c). Lue par le niveau de lumière de la scène (`levelOf`, `vision.ts`), dont l'éclairage
 *  de la case (`eclairageDeLaCase`) dérive la pénombre et le noir. */
export function sceneIsDark(scene: Pick<Scene, 'ambiance'>, gameTime: number): boolean {
  return !isIndoor(scene) && isNight(gameTime);
}

/** Un décor est SOLIDE (objet plein infranchissable : on ne se tient pas DESSUS) si son TYPE le déclare
 *  dans le dataset `props.json` (`solid`). Physique éditable au Codex ; un `ref` ABSENT du dataset =
 *  passable. Couvre combat ET exploration (via `isWalkable`). */
export const propIsSolid = (ref: string | undefined, cat: Catalogue = catalogueDuProcessus()): boolean => !!entreeDe('props', ref, cat)?.solid;

/** L'entité a-t-elle un CORPS SOLIDE, dont toutes les cases (`entiteFootTiles`) bloquent ? Un décor interactif ou solide
 *  par son type, ou une coque terrestre que la scène porte (`estCoqueTerrestrePosee`). Une créature n'en a pas, ni une coque de mer ou de rivière (#4471).
 *  Décor : la porte est l'interaction ou la solidité, l'empreinte dérivée ne fournit que l'ÉTENDUE des cases (une
 *  cheminée, une enseigne NON solides ne murent pas leur case). « Interactif » = les actions AUTHORÉES de l'instance,
 *  sans drapeau d'épuisement : un coffre vidé bloque toujours sa case. */
export function aUnCorpsSolide(scene: Pick<Scene, 'metresPerTile' | 'dimensions'>, e: SceneEntity, cat: Catalogue): boolean {
  if (e.kind === 'prop') return actionsAuthorees(e).length > 0 || propIsSolid(e.decor?.id, cat);
  return estCoqueTerrestrePosee(scene, e, cat);
}

/** Index O(1) des cases des entités à corps solide (`aUnCorpsSolide`, `entityBlockedAt`), bâti UNE fois par identité de
 *  `scene.entities`. */
function buildEntityBlockIndex(scene: SceneDuVolume, mpt: number, cat: Catalogue): Set<string> {
  const blocked = new Set<string>();
  for (const e of scene.entities) {
    if (!aUnCorpsSolide(scene, e, cat)) continue;
    const z = e.z ?? 0;
    for (const t of entiteFootTiles(e, mpt, cat)) blocked.add(`${t.x},${t.y},${z}`);
  }
  return blocked;
}
/** Mémoïsé par IDENTITÉ de `scene.entities` — PAS `scene` : `scene` reste souvent la MÊME réf entre
 *  deux rendus (aucun champ ne change), tandis que `entities` est TOUJOURS une NOUVELLE réf à chaque
 *  ajout/retrait en production (`.filter`/`.map`/spread — jamais `.push`/`.splice` hors fixtures de
 *  test) : la clé la plus fine est le tableau lui-même. L'ÉCHELLE et les DIMENSIONS entrent en DÉPENDANCE
 *  (`memoByRefDeps`) : l'empreinte dérivée d'un décor dépend de l'échelle (#1509), la pose des ponts d'une coque de
 *  l'échelle et de la carte (`rectangleDesPontsPoses`). Le catalogue est une dépendance du mémo :
 *  solidité et empreinte se lisent aux catalogues (`propIsSolid`, `entiteFootTiles`). */
const entityBlockIndex = memoByRefDeps<SceneEntity[], Set<string>>();

/** La case (x,y) est-elle tenue par le corps solide d'une entité (`aUnCorpsSolide`) ? Pour la walkability.
 *  Une coque terrestre hors de ses ponts bloque toutes ses cases. Un décor ne bloque PAS — SAUF s'il est :
 *   • INTERACTIF (coffre, stèle, dépouille fouillable…) : on ne se tient pas SUR lui, on l'aborde en
 *     case adjacente (exploration P5 comme combat « Ramasser », `ramassage` de `actions.json`) ; ou
 *   • SOLIDE par son TYPE (`props.json` `solid` : feu de camp, brasero, statue, tonneau…) : objet
 *     plein infranchissable. */
export function entityBlockedAt(scene: SceneDuVolume, x: number, y: number, z: number, cat: Catalogue = catalogueDuProcessus()): boolean {
  const mpt = sceneMetresPerTile(scene);
  return entityBlockIndex(scene.entities, [mpt, scene.dimensions, cat], () => buildEntityBlockIndex(scene, mpt, cat)).has(`${x},${y},${z}`);
}
