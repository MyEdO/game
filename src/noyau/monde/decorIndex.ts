/**
 * INDEX case → ENTITÉS d'une scène — les seules lectures de « qu'y a-t-il sur cette case ? », en TROIS
 * questions distinctes : « quel DÉCOR la COUVRE ? » (empreinte), « quelles entités y sont ANCRÉES ? » et « quelles
 * entités, décors ou personnages, la TIENNENT ? ».
 *
 * Les cases viennent de `entiteFootTiles` (`noyau/monde/footprint.ts`), la couture UNIQUE de l'empreinte
 * d'une entité (pour un décor, le corps tourné de sa recette) : aucun
 * consommateur ne rebâtit de cases pour répondre à cette question, et un décor de plus d'une case
 * répond donc sur TOUTES les siennes, pas seulement sur celle de son ancre.
 *
 * DEUX VUES, UNE construction. Le couvert de tir lit les décors de la colonne ; le picking
 * interroge à l'étage affiché. Les deux index sont remplis dans la même passe d'empreintes.
 *
 * PLUSIEURS DÉCORS sur une même case (un coffre calé contre le mur et un tonneau dans le coin, une lettre sur la table) :
 * chaque vue les rend TOUS, dans l'ordre du document ; c'est au lecteur de dire lequel compte (l'opacité de l'un
 * suffit, le pire couvert l'emporte, le plus proche du point visé se désigne).
 *
 * POURQUOI CET INDEX N'EST PAS CELUI DE LA MARCHABILITÉ (`sceneRules.ts`, `buildEntityBlockIndex`) :
 * le blocage est l'UNION des cases des décors qui passent la PORTE (`interact || solid`), une question fermée qu'un
 * ensemble de clés tranche sans relire les décors.
 *
 * Mémoïsé par identité de `scene.entities` (patron `noyau/monde/sceneMemo.ts`), avec l'échelle (#1509)
 * et le catalogue en dépendances : une autre échelle ou une autre recette peut changer les cases couvertes.
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';
import { entiteFootTiles } from './footprint';
import { memoByRefDeps } from './sceneMemo';
import { type Scene, type SceneEntity } from './scene';
import { sceneMetresPerTile } from '../../geometry/grid';

interface IndexDecor {
  /** Clé `x,y` — la vue COUVERTURE, SANS étage. */
  parCase: ReadonlyMap<string, readonly SceneEntity[]>;
  /** Clé `x,y,z` — la vue COUVERTURE, PAR étage. */
  parCaseEtage: ReadonlyMap<string, readonly SceneEntity[]>;
  /** Clé `x,y,z` — la vue ANCRAGE : TOUTES les entités dont la POSE tombe sur la case, dans l'ordre
   *  du document. */
  ancrees: ReadonlyMap<string, readonly SceneEntity[]>;
  /** Clé `x,y,z` : TOUTES les entités dont l'empreinte (`entiteFootTiles`) couvre la case, dans l'ordre du document. */
  tenantes: ReadonlyMap<string, readonly SceneEntity[]>;
}

const AUCUNE: readonly SceneEntity[] = Object.freeze([]); // #2097

function bati(entities: readonly SceneEntity[], mpt: number, cat: Catalogue): IndexDecor {
  const parCase = new Map<string, SceneEntity[]>();
  const parCaseEtage = new Map<string, SceneEntity[]>();
  const ancrees = new Map<string, SceneEntity[]>();
  const tenantes = new Map<string, SceneEntity[]>();
  const ranger = (index: Map<string, SceneEntity[]>, cle: string, e: SceneEntity) => {
    const deja = index.get(cle);
    if (deja) deja.push(e);
    else index.set(cle, [e]);
  };
  for (const e of entities) {
    const z = e.z ?? 0;
    ranger(ancrees, `${e.pos.x},${e.pos.y},${z}`, e);
    for (const t of entiteFootTiles(e, mpt, cat)) {
      ranger(tenantes, `${t.x},${t.y},${z}`, e);
      if (e.kind !== 'prop') continue;
      ranger(parCase, `${t.x},${t.y}`, e);
      ranger(parCaseEtage, `${t.x},${t.y},${z}`, e);
    }
  }
  return { parCase, parCaseEtage, ancrees, tenantes };
}

const index = memoByRefDeps<readonly SceneEntity[], IndexDecor>();

const indexDe = (scene: Scene, cat: Catalogue): IndexDecor => {
  const mpt = sceneMetresPerTile(scene);
  return index(scene.entities, [mpt, cat], () => bati(scene.entities, mpt, cat));
};

/** Les décors dont l'empreinte couvre la case (x, y), TOUS étages confondus, dans l'ordre du document. */
export const decorsEnCase = (scene: Scene, x: number, y: number, cat: Catalogue = catalogueDuProcessus()): readonly SceneEntity[] =>
  indexDe(scene, cat).parCase.get(`${x},${y}`) ?? AUCUNE;

/** Les décors dont l'empreinte couvre la case (x, y) À l'étage `z`, dans l'ordre du document. */
export const decorsEnCaseEtage = (scene: Scene, x: number, y: number, z: number, cat: Catalogue = catalogueDuProcessus()): readonly SceneEntity[] =>
  indexDe(scene, cat).parCaseEtage.get(`${x},${y},${z}`) ?? AUCUNE;

/** TOUTES les entités ANCRÉES sur la case (x, y, z) — toutes natures, dans l'ordre du document. C'est
 *  la lecture PAR POSITION du picking : le rayon nomme ce
 *  qu'il a frappé, et quand c'est la CASE qui est la question (survol « y a-t-il de l'interactif ici ? »,
 *  clic sur une case qu'aucun rayon n'a nommée), on lit ICI — en O(1), là où un balayage de
 *  `scene.entities` à chaque `pointermove` coûte la scène entière. Vue d'ANCRAGE et non de
 *  COUVERTURE : le picking rend déjà la case d'ANCRAGE d'un meuble (`meubleDessine`), et une entité
 *  sans empreinte authorée (PNJ, conteneur, déclencheur) n'en a pas d'autre. */
export const entitesEnCaseEtage = (scene: Scene, x: number, y: number, z: number, cat: Catalogue = catalogueDuProcessus()): readonly SceneEntity[] =>
  indexDe(scene, cat).ancrees.get(`${x},${y},${z}`) ?? AUCUNE;

/** TOUTES les entités dont l'empreinte couvre la case (x, y, z), dans l'ordre du document : ce qu'un clic d'exploration désigne. */
export const entitesSurLaCase = (scene: Scene, x: number, y: number, z: number, cat: Catalogue = catalogueDuProcessus()): readonly SceneEntity[] =>
  indexDe(scene, cat).tenantes.get(`${x},${y},${z}`) ?? AUCUNE;

/** Les cases de l'empreinte du décor `e` (`entiteFootTiles`), en clés `x,y`. */
export const casesDuDecor = (scene: Scene, e: SceneEntity, cat: Catalogue = catalogueDuProcessus()): ReadonlySet<string> =>
  new Set(entiteFootTiles(e, sceneMetresPerTile(scene), cat).map((t) => `${t.x},${t.y}`));
