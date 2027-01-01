/** L'escalade d'une arête et l'atterrissage sur une surface. */
import type { z } from 'zod';
import type { wallClimbSchema } from '../../data/schemas/grammaire/arete';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { pointDeCase, type Pt } from './path';
import { estAbsent } from './terrain';
import { gradeBetween, STEP_MAX_M } from './relief';
import type { Grade } from '../../data/schemas/materials.types';
import { aretesA } from './wallIndex';
import { chebyshev } from '../../engine/grid';
import {
  casesDeFace,
  edgeOf,
  heightAt,
  isWalkable,
  plancherPresent,
  type Scene,
  type SceneDuVolume,
  solSepare,
  tileAt,
  wallIsOpen,
  type WallSeg,
  type WallSide,
} from './scene';

/** La hauteur (m) d'où le segment `seg` de `scene` se dresse : la plus basse des deux cases qu'il sépare qui portent un
 *  sol sur sa couche ; sans sol de part et d'autre, le plus bas sol de sa couche ; sur une couche sans sol, sa case. Un
 *  mur contre une volée reste debout sur le sol d'en bas ; le mur du pourtour d'un étage, sur son plancher, non sur le
 *  vide d'à côté ; celui qui borde une trémie, au niveau de son étage. */
export function piedDeLArete(scene: Pick<Scene, 'dimensions' | 'layers'>, seg: Pick<WallSeg, 'x' | 'y' | 'side' | 'z'>, cat: Catalogue = catalogueDuProcessus()): number {
  const z = seg.z ?? 0;
  const solsDe = (cases: readonly Pt[]) => cases
    .filter(({ x, y }) => x >= 0 && y >= 0 && x < scene.dimensions.w && y < scene.dimensions.h && !estAbsent(tileAt(scene, x, y, z, cat), cat))
    .map(({ x, y }) => heightAt(scene, x, y, z));
  const bords = solsDe(casesDeFace(seg, 'les-deux'));
  if (bords.length) return Math.min(...bords);
  const { w, h } = scene.dimensions;
  const couche = solsDe(Array.from({ length: w * h }, (_, i) => ({ x: i % w, y: Math.floor(i / w) })));
  return couche.length ? Math.min(...couche) : heightAt(scene, seg.x, seg.y, z);
}

/** Lien vertical entre deux cases ADJACENTES (Chebyshev : cardinale OU diagonale, grille 8-connexe cf.
 *  `path.ts` NEIGHBORS ; couches possiblement différentes) : compare leurs hauteurs métriques et classe
 *  le franchissement à pied — `flat`/`ramp` marchable, `cliff` infranchissable horizontalement (on y
 *  descend en chutant, on y monte par Escalade). SOURCE UNIQUE de l'auto-connexion du relief : remplace
 *  les escaliers explicites ET la machinerie de rempart. `drop` = hauteur de `b` moins celle de `a`
 *  (>0 = `b` plus haut). Renvoie null si `a` et `b` ne sont pas adjacentes en (x,y) (distance Chebyshev ≠ 1
 *  → même case ou ≥ 2). La marchabilité du terrain/des murs reste séparée (`isWalkable`/`wallBetween`). */
export function surfaceLink(
  scene: Scene,
  a: { x: number; y: number; z?: number },
  b: { x: number; y: number; z?: number },
): { grade: Grade; drop: number } | null {
  if (chebyshev(a, b) !== 1) return null; // adjacent (cardinal ou diagonal)
  const ha = heightAt(scene, a.x, a.y, a.z ?? 0);
  const hb = heightAt(scene, b.x, b.y, b.z ?? 0);
  return { grade: gradeBetween(ha, hb), drop: hb - ha };
}

/** OÙ l'on atterrit en quittant une surface : la case d'arrivée AVEC sa couche, ou le refus nommé. */
export type Atterrissage =
  | { kind: 'surface'; to: Pt; hauteur: number }
  | { kind: 'aucune-surface' };

/**
 * SURFACE D'ATTERRISSAGE en (x,y) pour qui part de `hauteurDepart` (m) : la surface du premier plancher présent
 * (`plancherPresent`) sous le départ, si on peut s'y tenir (`isWalkable`), sinon aucune — on ne tombe pas à travers un
 * plancher (#4576). « Sous le départ » : hauteur qui ne dépasse pas le départ d'un pas (`STEP_MAX_M`), sur TOUTES les
 * couches, par hauteur MÉTRIQUE — l'index de couche ne départage qu'une égalité (cf. `hauteurDe`). Calque de la boucle
 * de couches de `path.ts::neighborsOf`. Seule réponse à « où atterrit-on ? » : chute volontaire, croisée franchie
 * (`noyau/fallMove.ts`), effondrement d'une passerelle (`collapseStructure`). Le mode `chute` exige un appui strictement
 * sous le départ. `appuiAdmissible` écarte une case avant le classement des appuis. `LDB 15 l.82`. PUR.
 */
export function surfaceDAtterrissage(
  scene: Scene, x: number, y: number, hauteurDepart: number, mode: 'pas-ou-chute' | 'chute' = 'pas-ou-chute',
  appuiAdmissible: ((appui: Pt) => boolean) | undefined = undefined,
  cat: Catalogue = catalogueDuProcessus(),
): Atterrissage {
  let best: { z: number; h: number } | null = null;
  for (const layer of scene.layers) {
    if (!plancherPresent(scene, x, y, layer.z, cat)) continue;
    const h = heightAt(scene, x, y, layer.z);
    if (mode === 'chute' ? h >= hauteurDepart : h > hauteurDepart + STEP_MAX_M) continue;
    if (appuiAdmissible && !appuiAdmissible({ x, y, z: layer.z })) continue;
    if (!best || h > best.h || (h === best.h && layer.z > best.z)) best = { z: layer.z, h };
  }
  return best && isWalkable(scene, x, y, best.z, undefined, cat) ? { kind: 'surface', to: { x, y, z: best.z }, hauteur: best.h } : { kind: 'aucune-surface' };
}

export type WallClimb = z.infer<typeof wallClimbSchema>;

/** Le segment ESCALADABLE sur l'arête (x,y,side,z), ou undefined. */
export function climbAt(scene: Pick<Scene, 'walls'>, x: number, y: number, side: WallSide, z = 0): WallSeg | undefined {
  return aretesA(scene, x, y, side, z).find((w) => !!w.climb);
}

/**
 * OÙ MÈNE L'ESCALADE du pas de `de` vers la case cardinale voisine `vers` : le segment grimpable (`climb`) de leur arête
 * (`edgeOf`) dont `de` est un bout, et l'autre bout, la case d'arrivée ; `undefined` sans un tel segment. Seule réponse
 * à cette question : l'offre (`noyau/aretes.ts`), le geste, le dessin de l'échelle et le Grimpant la lisent.
 *
 * Les deux bouts d'un segment de la couche z sont ses deux cases à sa couche ; quand l'une s'y tient (`isWalkable`) et
 * que l'autre ne s'y tient pas, celle-ci est remplacée par la case de sa colonne, à une autre couche, la plus proche du
 * sol de la première, où l'on se tient, en falaise (`gradeBetween`), sans segment fermé, ni franchissable ni grimpable,
 * sur l'arête aux couches que l'escalade gagne, sans plancher qui sépare (`solSepare`) ni sol entre les deux
 * (`plancherPresent`). Chaque sens lit le segment de la couche de son départ : le retour d'une escalade entre couches
 * peut donc mener à une autre case que celle d'où l'on vient. #6633 ; LDB 15 l.53-57 ; CRB 032 l.13. PUR.
 */
export function escaladeDuPas(
  scene: SceneDuVolume & Pick<Scene, 'zoneJouable'>,
  de: { x: number; y: number; z?: number },
  vers: { x: number; y: number },
  cat: Catalogue = catalogueDuProcessus(),
): { seg: WallSeg; arrivee: Pt } | undefined {
  const e = edgeOf(de.x, de.y, vers.x, vers.y);
  if (!e) return undefined;
  const zDe = de.z ?? 0;
  const tient = (x: number, y: number, z: number) => isWalkable(scene, x, y, z, undefined, cat);
  /** Le bout du segment de la couche `z` du côté `cible`, vu de son bout `pied` (case de l'autre côté, à la couche `z`). */
  const boutEnFace = (pied: { x: number; y: number }, cible: { x: number; y: number }, z: number): Pt => {
    const enFace = pointDeCase(cible.x, cible.y, z);
    if (!tient(pied.x, pied.y, z) || tient(cible.x, cible.y, z)) return enFace;
    const hPied = heightAt(scene, pied.x, pied.y, z);
    const arrivee = scene.layers
      .filter((l) => l.z !== z && tient(cible.x, cible.y, l.z))
      .map((l) => ({ z: l.z, h: heightAt(scene, cible.x, cible.y, l.z) }))
      .filter(({ z: zA, h }) => {
        if (gradeBetween(hPied, h) !== 'cliff') return false;
        const [bas, hBas, hHaut] = hPied < h ? [{ ...pied, z }, hPied, h] : [{ ...cible, z: zA }, h, hPied];
        if (solSepare(scene, bas, hHaut, cat)) return false;
        const gagnees = scene.layers.filter((l) => l.z !== z && (l.z - z) * (zA - l.z) >= 0);
        if (gagnees.some((l) => aretesA(scene, e.x, e.y, e.side, l.z).some((w) => !wallIsOpen(scene, w) && !w.crossable && !w.climb))) return false;
        return !scene.layers.some((l) => l.z !== z && l.z !== zA && plancherPresent(scene, cible.x, cible.y, l.z, cat)
          && heightAt(scene, cible.x, cible.y, l.z) > hBas && heightAt(scene, cible.x, cible.y, l.z) < hHaut);
      })
      .sort((a, b) => Math.abs(a.h - hPied) - Math.abs(b.h - hPied))[0];
    return arrivee ? pointDeCase(cible.x, cible.y, arrivee.z) : enFace;
  };
  const couches = [zDe, ...scene.layers.map((l) => l.z).filter((z) => z !== zDe)];
  for (const z of couches) {
    const seg = climbAt(scene, e.x, e.y, e.side, z);
    if (!seg) continue;
    if (z === zDe) return { seg, arrivee: boutEnFace(de, vers, z) };
    if ((boutEnFace(vers, de, z).z ?? 0) === zDe) return { seg, arrivee: pointDeCase(vers.x, vers.y, z) };
  }
  return undefined;
}

/** Segment ESCALADABLE du pas de `a` à la case cardinale voisine `b` qui mène à `b`, à sa couche (`escaladeDuPas`), ou
 *  undefined. PUR. */
export function climbEdgeBetween(
  scene: SceneDuVolume & Pick<Scene, 'zoneJouable'>,
  a: { x: number; y: number; z?: number },
  b: { x: number; y: number; z?: number },
  cat: Catalogue = catalogueDuProcessus(),
): WallSeg | undefined {
  const escalade = escaladeDuPas(scene, a, b, cat);
  return escalade && (escalade.arrivee.z ?? 0) === (b.z ?? 0) ? escalade.seg : undefined;
}

/** Les mètres que franchit l'escalade de `from` à `to` à travers leur arête (`climbEdgeBetween`) : l'écart de leurs sols
 *  (`heightAt`), dans les deux sens. PUR. */
export function metresDEscalade(scene: Pick<Scene, 'dimensions' | 'layers'>, from: { x: number; y: number; z?: number }, to: { x: number; y: number; z?: number }): number {
  return Math.abs(heightAt(scene, to.x, to.y, to.z ?? 0) - heightAt(scene, from.x, from.y, from.z ?? 0));
}

/** Le pied de l'escalade de `from` à `to` à travers leur arête (`climbEdgeBetween`) : celle des deux cases dont le sol
 *  (`heightAt`) est le plus bas, `from` à égalité. PUR. */
export function piedDEscalade<P extends { x: number; y: number; z?: number }>(scene: Pick<Scene, 'dimensions' | 'layers'>, from: P, to: P): P {
  return heightAt(scene, to.x, to.y, to.z ?? 0) < heightAt(scene, from.x, from.y, from.z ?? 0) ? to : from;
}
