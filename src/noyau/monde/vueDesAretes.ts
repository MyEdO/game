/** Ce qu'une arête cache au regard, et ce qui la surplombe. */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { type Pt } from './path';
import { terrainWalkable } from './terrain';
import { chebyshev, pasDuTrajet } from '../../engine/grid';
import {
  areteEntre,
  casesDeFace,
  estUneEchelle,
  plafondDe,
  porteAuteur,
  type Scene,
  type SceneDuVolume,
  tileAt,
  wallIsOpen,
  type WallSeg,
  type WallSide,
} from './scene';

/** Une arête coupe-t-elle la LIGNE DE VUE ? Frère de `wallIsOpen`, et SEUL prédicat d'opacité d'arête :
 *  une arête OUVERTE (porte ouverte, structure abattue) laisse voir, et parmi celles qui TIENNENT, seules
 *  les Structures déclarées `occulte: false` (herse à barreaux, clôture d'enclos), la croisée sans
 *  `shuttered` (arbitrage #1712, 2026-09-08) et l'arête qui ne porte qu'une échelle (`estUneEchelle`), sans porte, croisée ni Structure, à ciel ouvert sur ses cases (`casesDeFace`, `plafondDe`)
 *  — sous un plancher, l'échelle de trappe reste un mur (#4106), et la paroi (`climb.kind` `surface`) en est un —, dont la falaise se voit par le relief (`lineOfSight.ts`, `footprint.ts` ; #6523), laissent voir.
 *  L’opacité n’est PAS la franchissabilité : une arête non occultante reste infranchissable
 *  (`wallBetween` ne lit jamais ce prédicat — on voit à travers une herse, on ne la traverse pas). */
export function areteOcculte(scene: Pick<Scene, 'flags'> & SceneDuVolume, seg: WallSeg, cat: Catalogue = catalogueDuProcessus()): boolean {
  return !wallIsOpen(scene, seg) && !croiseeOuverte(seg) && !(estUneEchelle(seg) && !porteAuteur(seg) && !seg.window && !seg.structure && casesDeFace(seg, 'les-deux').every((c) => plafondDe(scene, { ...c, z: seg.z ?? 0 }, cat) === Infinity)) && entreeDe('structures', seg.structure, cat)?.occulte !== false;
}

/** Une arête sépare-t-elle deux combattants pour le CORPS À CORPS ? Celle qui coupe la vue (`areteOcculte`), ou celle
 *  qui tient et dont la Structure déclare `arreteLeCoup` : on la regarde à travers sans frapper par-dessus.
 *  LDB 13 l.114 ; #4105. */
export function areteSepareLeCoup(scene: Pick<Scene, 'flags'> & SceneDuVolume, seg: WallSeg, cat: Catalogue = catalogueDuProcessus()): boolean {
  return areteOcculte(scene, seg, cat) || (!wallIsOpen(scene, seg) && entreeDe('structures', seg.structure, cat)?.arreteLeCoup === true);
}

/** Croisée sans `shuttered` (arbitrage #1712, 2026-09-08) ; aux volets clos, l'arête est son mur. */
export const croiseeOuverte = (seg: WallSeg): boolean => !!seg.window && !seg.shuttered;

/** Une arête coupe-t-elle la LIGNE DE VUE entre deux cases adjacentes du même étage ? Pendant exact de
 *  `wallBetween` pour la VUE — même arête, même géométrie, prédicat `areteOcculte`. Les deux verdicts
 *  divergent sur une Structure déclarée `occulte: false` : elle barre le pas sans couper la vue. */
export function areteOcculteEntre(scene: Scene, ax: number, ay: number, bx: number, by: number, z = 0, cat: Catalogue = catalogueDuProcessus()): boolean {
  return areteEntre(scene, ax, ay, bx, by, z, (w) => areteOcculte(scene, w, cat));
}

/** Une arête sépare-t-elle pour le CORPS À CORPS deux cases adjacentes du même étage ? Même arête, même géométrie que
 *  `areteOcculteEntre`, prédicat `areteSepareLeCoup`. */
export function areteSepareLeCoupEntre(scene: Scene, ax: number, ay: number, bx: number, by: number, z = 0, cat: Catalogue = catalogueDuProcessus()): boolean {
  return areteEntre(scene, ax, ay, bx, by, z, (w) => areteSepareLeCoup(scene, w, cat));
}

/** Un mur d'arête (`Scene.walls`) est-il franchi par la ligne `from`→`to` ? Bloque la vue
 *  (« pas à travers les murs ») et le contact (`distanceDeContact`). Le test PAR ARÊTE est injectable
 *  (`edgeBlocks`) : le défaut interroge l'OPACITÉ de l'arête (`areteOcculte` sur l'index d'arêtes
 *  `noyau/monde/wallIndex`, O(1) par pas) — jamais sa franchissabilité : une Ligne de Vue n'a pas à savoir si
 *  l'on PASSE, et une herse à barreaux se regarde à travers sans s'ouvrir. La grille d'opacité (`regardSurLaGrille`) injecte un prédicat dont
 *  le verdict est déjà CUIT (arêtes de l'`Occ`, cuites en tableau dans la grille, même verdict). Les diagonales ne croisent pas d'arête
 *  cardinale. */
export function wallOnSight(scene: Scene, from: Pt, to: Pt, z = 0, edgeBlocks: ((ax: number, ay: number, bx: number, by: number) => boolean) | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!scene.walls?.length) return false;
  const blk = edgeBlocks ?? ((ax, ay, bx, by) => areteOcculteEntre(scene, ax, ay, bx, by, z, cat));
  // Supercover de `from` à `to`, extrémités incluses, parcouru EN PLACE : ce chemin est le plus chaud du
  // brouillard — un rayon par case vue, une case par pas — et n'a besoin d'aucun tableau ni point
  // intermédiaire matérialisé.
  const steps = chebyshev(to, from);
  let ax = from.x, ay = from.y;
  for (let i = 1; i <= steps; i++) {
    const bx = pasDuTrajet(from.x, to.x, i, steps);
    const by = pasDuTrajet(from.y, to.y, i, steps);
    const px = ax, py = ay;
    ax = bx; ay = by;
    if (px !== bx && py !== by) {
      // Pas DIAGONAL : le rayon franchit le coin partagé. Bloqué si les DEUX contournements
      // orthogonaux du coin (via (bx,py) et via (px,by)) sont murés — un mur droit bloque, mais
      // on peut « jeter un œil » au-delà de l'EXTRÉMITÉ d'un mur (un seul côté muré).
      const blocked1 = blk(px, py, bx, py) || blk(bx, py, bx, by);
      const blocked2 = blk(px, py, px, by) || blk(px, by, bx, by);
      if (blocked1 && blocked2) return true;
    } else if (blk(px, py, bx, by)) {
      return true;
    }
  }
  return false;
}

/** Tuiles de PASSERELLE marchables de la couche AU-DESSUS de l'arête (`seg.z + 1`) — la case
 *  porteuse `(seg.x,seg.y)` et sa voisine à travers l'arête (`casesDeFace` `les-deux`), prises à cette couche
 *  et filtrées sur la marchabilité du terrain (`terrainWalkable`/`tileAt`). Quand la structure portant la
 *  passerelle est abattue, ces tuiles s'effondrent (cf. `collapseStructure`). Ne renvoie QUE celles
 *  réellement praticables (la passerelle réelle) ; les arêtes obliques (`\\`,`/`) n'ont pas de voisine. */
export function parapetTilesAbove(scene: Scene, seg: { x: number; y: number; side: WallSide; z?: number }, cat: Catalogue = catalogueDuProcessus()): { x: number; y: number; z: number }[] {
  const z = (seg.z ?? 0) + 1;
  return casesDeFace(seg, 'les-deux')
    .filter((c) => terrainWalkable(tileAt(scene, c.x, c.y, z, cat), cat))
    .map((c) => ({ x: c.x, y: c.y, z }));
}
