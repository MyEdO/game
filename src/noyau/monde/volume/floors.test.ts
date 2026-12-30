import { describe, it, expect } from 'vitest';
import { buildFloors, edgeBlends, isOverhang, capsSolid, capsSolidDirect, fogFloorZ, montantsDeLaCouche } from './floors';
import type { Face, FloorEl } from './types';
import { heightAt, isWalkable, setTileCollapsed, type Scene } from '../scene';
import { walkNeighbors } from '../path';
import { volumeDepuis } from './volume';
import { gradeBetween, STEP_MAX_M } from '../relief';
import { terrainMatiere } from '../terrain';
import { CONTREMARCHE_M } from '../relief';
import { dessusDe, hauteurDuDessus } from './pente';
import { perimeterWallSegs, type PlanRect } from '../../sceneEdit.testkit';
import { collectionDuCatalogue } from '../../../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../../../data/schemas/catalogue/catalogueDeTest.testkit';
import { decorBoiteDeTest, LIVRE_DE_SCENE, terrainDeTest } from '../sceneCatalogue.testkit';
import { emptyScene } from '../sceneNeuve';

const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'terrains.json': [
    ...LIVRE_DE_SCENE['terrains.json'].filter((t) => t.id !== 'herbe' && t.id !== 'mur'),
    terrainDeTest('herbe', { priority: 1 }),
    terrainDeTest('mur', { walkable: false, opaque: true, built: true, bordDuMonde: true, solidHeightM: 4, matiere: { id: 'pilier' } }),
    terrainDeTest('pave', { built: true, priority: 5, kitDEscalier: 'pierre' }),
    terrainDeTest('planches', { built: true, kitDEscalier: 'bois' }),
    terrainDeTest('eau', { walkable: false }),
  ],
  'props.json': [{ ...decorBoiteDeTest('tonneau'), solid: true }],
});

// Builder de sols du PIVOT : le franchissement vertical S'AUTO-DÉRIVE du delta de hauteur MÉTRIQUE
// entre cases voisines (`heightAt`/`gradeBetween`). On teste ici la sortie MONDE (camera-free) :
// faces de relief (falaise/rampe/tablier/piliers), raccords d'arêtes (`edgeBlends` → wedges),
// surplombs (`isOverhang`, fantôme vs surplomb PLEIN) et clés stables.

/** Scène 4×4 du terrain `terrain` (« plancher », bâti, par défaut) avec un tableau de hauteurs métriques à 0 partout
 *  (édité par test). */
function withHeight(terrain = 'plancher'): Scene {
  const s = emptyScene('scene-test', 4, 4, CAT);
  s.layers[0].tiles = new Array(16).fill(terrain);
  s.layers[0].height = new Array(16).fill(0);
  return s;
}
const setH = (s: Scene, x: number, y: number, h: number) => { s.layers[0].height![y * 4 + x] = h; };

const elAt = (els: FloorEl[], x: number, y: number, z = 0) => els.find((e) => e.key === `floor:${x},${y},${z}`);
/** Faces de RELIEF (parois) d'un élément — exclut base, wedges et piliers. */
const reliefParts = (el: FloorEl | undefined) => (el?.faces ?? []).filter((f) => f.material.domain === 'relief' && f.material.part !== 'pilier');
/** Face de BASE (losange de sol) : domaine terrain, sans `part` (≠ wedge). L'orientation « sol » n'est
 *  pas un champ → les backends la dérivent de `domain`+`part`, les tests aussi. */
const isBaseFace = (f: Face) => f.material.domain === 'terrain' && !f.material.part;
const estVerticale = (f: Face) => f.poly.every((p) => p.x === f.poly[0].x) || f.poly.every((p) => p.y === f.poly[0].y);
const etendue = (f: Face) => Math.max(...f.poly.map((p) => p.h)) - Math.min(...f.poly.map((p) => p.h));
/** Hauteur de la face horizontale de l'élément qui couvre le point (x,y). */
function hauteurAuPoint(el: FloorEl, x: number, y: number): number | undefined {
  const dessus = el.faces.filter((f) => !estVerticale(f) && f.poly.every((p) => p.h === f.poly[0].h));
  return dessus.find((f) => {
    const xs = f.poly.map((p) => p.x), ys = f.poly.map((p) => p.y);
    return x >= Math.min(...xs) && x <= Math.max(...xs) && y >= Math.min(...ys) && y <= Math.max(...ys);
  })?.poly[0].h;
}

it('le même sol est retenu par catalogue et disparaît seulement sous le catalogue qui le déclare absent', () => {
  const s = withHeight();
  const sansPlancher = catalogueDeTest({
    ...livreDe(CAT),
    'terrains.json': collectionDuCatalogue('terrains', CAT).map((t) => t.id === 'plancher' ? { ...t, absence: true } : t),
  });
  const sol = buildFloors(s, undefined, undefined, CAT);
  expect(sol).toHaveLength(16);
  expect(buildFloors(s, undefined, undefined, sansPlancher)).toEqual([]);
  expect(buildFloors(s, undefined, undefined, CAT)).toBe(sol);
});

describe('edgeBlends (raccord d’arêtes de terrain)', () => {
  it('un voisin de priorité plus haute déborde ; même priorité ne déborde pas', () => {
    const s = emptyScene('scene-test', 3, 3, CAT); // tout herbe (priorité 1)
    s.layers[0].tiles[1 * 3 + 2] = 'pave'; // E (x=2,y=1) = pavé (priorité 5)
    const blends = edgeBlends(s, 1, 1, undefined, CAT);
    expect(blends).toContainEqual({ dir: 'E', terrain: 'pave' });
    expect(blends.find((b) => b.terrain === 'herbe')).toBeUndefined();
  });
  it('aucun débordement si tous les voisins ≤ priorité du centre', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers[0].tiles[1 * 3 + 1] = 'pave'; // centre = pavé (haute priorité)
    expect(edgeBlends(s, 1, 1, undefined, CAT)).toEqual([]); // voisins herbe (basse)
  });
  it('au bord de la grille, seuls les voisins de la grille débordent (#4392)', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers[0].tiles[0 * 3 + 1] = 'pave';
    expect(edgeBlends(s, 0, 0, undefined, CAT)).toEqual([{ dir: 'E', terrain: 'pave' }]);
  });
  it('opère sur le NIVEAU demandé (z) — chaque couche a ses propres raccords', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers.push({ z: 1, tiles: new Array(9).fill('herbe') });
    s.layers[1].tiles[1 * 3 + 2] = 'pave'; // voisin E au niveau 1
    expect(edgeBlends(s, 1, 1, 1, CAT)).toContainEqual({ dir: 'E', terrain: 'pave' });
    expect(edgeBlends(s, 1, 1, 0, CAT)).toEqual([]); // niveau 0 inchangé (tout herbe)
  });
});

describe('gradeBetween — rampe (≤ STEP_MAX) vs falaise (>STEP_MAX)', () => {
  it('classe le lien vertical par |Δhauteur| (mètres)', () => {
    expect(gradeBetween(2, 2)).toBe('flat');
    expect(gradeBetween(0, STEP_MAX_M)).toBe('ramp');       // exactement le pas max → franchissable
    expect(gradeBetween(0, STEP_MAX_M + 0.5)).toBe('cliff'); // au-delà → falaise
  });
});

describe('buildFloors — parois de relief auto-dérivées du dénivelé métrique', () => {
  it('un plateau de terre surélevé de +4 m porte 4 FALAISES verticales (terre en z0), en unités de grille+mètres', () => {
    const s = withHeight('terre');
    setH(s, 1, 1, 4);
    const faces = reliefParts(elAt(buildFloors(s, undefined, undefined, CAT), 1, 1));
    expect(faces).toHaveLength(4);
    expect(faces.every((f) => f.material.part === 'cliff')).toBe(true);
    expect(faces.every((f) => f.material.id === 'terre')).toBe(true); // talus de terrain (couche de base)
    // Quad d'arête [haut-A, haut-B, bas-B, bas-A] : haut à la hauteur de la case, bas à celle du voisin.
    const n = faces.find((f) => f.side === 'N')!;
    expect(n.poly.map((p) => p.h)).toEqual([4, 4, 0, 0]);
    expect(n.poly[0]).toEqual({ x: 0.5, y: 0.5, h: 4 }); // coin NO de (1,1) en coordonnées de grille
  });

  it('une estrade de +0.5 m (≤ STEP_MAX) sur sol BÂTI, hors de toute volée : plate, une contremarche pleine de son terrain sur ses arêtes', () => {
    const s = withHeight(); // plancher : terrain bâti
    setH(s, 1, 1, 0.5);
    const els = buildFloors(s, undefined, undefined, CAT);
    expect(els.flatMap((e) => reliefParts(e))).toEqual([]); // ni falaise ni talus : on rejoint chaque voisine à pied
    const estrade = elAt(els, 1, 1)!;
    expect(estrade.faces.filter((f) => isBaseFace(f) && !estVerticale(f)).map((f) => f.poly.map((p) => p.h))).toEqual([[0.5, 0.5, 0.5, 0.5]]);
    const contremarches = estrade.faces.filter(estVerticale);
    expect(contremarches.map((f) => f.side).sort()).toEqual(['E', 'N', 'O', 'S']);
    expect(contremarches.every((f) => etendue(f) === 0.5 && f.material.id === 'plancher')).toBe(true);
    expect(hauteurAuPoint(elAt(els, 0, 1)!, 0.45, 1)).toBeCloseTo(0); // la voisine reste plate jusqu’à l’arête
  });

  it('une volée de pavé entre deux sols : des marches droites le long de son axe, le sol à son flanc plat', () => {
    const s = emptyScene('scene-test', 5, 3, CAT);
    s.layers[0].tiles = new Array(15).fill('pave');
    s.layers[0].height = [0, 0, 0, 0, 0, 0, 0.5, 1, 1.5, 2, 0, 0, 0, 0, 0]; // la volée (1..3, 1), du sol (0, 1) au palier (4, 1)
    const els = buildFloors(s, undefined, undefined, CAT);
    for (const x of [1, 2, 3]) {
      const d = dessusDe(s, x, 1, 0, CAT);
      for (const u of [-0.45, -0.2, 0.2, 0.45]) expect(hauteurDuDessus(d, u, -0.45), `marche droite en (${x}, 1)`).toBeCloseTo(hauteurDuDessus(d, u, 0.45));
    }
    for (const x of [1, 2, 3]) for (const y of [0, 2]) expect(dessusDe(s, x, y, 0, CAT).pente, `le flanc (${x}, ${y}) reste plat`).toBe(false);
    for (const e of els.filter((e) => e.cell.y === 1)) for (const f of e.faces.filter((f) => estVerticale(f) && (f.side === 'E' || f.side === 'O')))
      expect(etendue(f)).toBeLessThanOrEqual(CONTREMARCHE_M + 1e-9);
  });

  it('la dernière marche d’une volée monte jusqu’au tablier qu’elle rejoint à l’étage, sauf mur entre eux', () => {
    const s = emptyScene('scene-test', 5, 1, CAT);
    s.layers[0].tiles = new Array(5).fill('pave');
    s.layers[0].height = [0, 1, 2, 3, 0]; // la volée (1..3), et le tablier de 4 m au-dessus de (4, 0)
    s.layers.push({ z: 1, tiles: ['vide', 'vide', 'vide', 'vide', 'planches'], height: [0, 0, 0, 0, 4] });
    const bord = (scene: typeof s) => hauteurDuDessus(dessusDe(scene, 3, 0, 0, CAT), 0.45, 0);
    expect(4 - bord(s)).toBeLessThanOrEqual(CONTREMARCHE_M + 1e-9);
    expect(dessusDe(s, 4, 0, 1, CAT).pente, 'le tablier reste plat').toBe(false);
    expect(bord({ ...s, walls: [{ x: 3, y: 0, side: 'E', z: 1 }] })).toBeCloseTo(3);
  });

  it('un mur sur l’arête commune sépare deux cases : le sol ne se raccorde pas sous lui', () => {
    const s = withHeight();
    s.layers[0].tiles.fill('herbe');
    setH(s, 1, 1, 0.5);
    s.walls = [{ x: 0, y: 1, side: 'E' }];
    const dehors = dessusDe(s, 0, 1, 0, CAT);
    expect(hauteurDuDessus(dehors, 0.45, 0)).toBe(0); // contre le mur, le sol du dehors reste à sa hauteur
    expect(hauteurDuDessus(dessusDe(s, 1, 2, 0, CAT), 0, -0.45)).toBeGreaterThan(0); // sans mur, la pente naturelle demeure
  });

  it('un ressaut de +0.5 m sur sol NATUREL : une pente d’un centre à l’autre, sans aucune face verticale', () => {
    const s = withHeight();
    s.layers[0].tiles.fill('herbe');
    setH(s, 1, 1, 0.5);
    const els = buildFloors(s, undefined, undefined, CAT);
    expect(els.flatMap((e) => e.faces.filter(estVerticale))).toEqual([]);
    const sommets = elAt(els, 1, 1)!.faces.flatMap((f) => f.poly);
    expect(sommets.find((p) => p.x === 1 && p.y === 1)?.h).toBeCloseTo(0.5); // centre : la hauteur de jeu
    expect(sommets.find((p) => p.x === 1.5 && p.y === 1)?.h).toBeCloseTo(0.25); // milieu d'arête : à mi-pente
  });

  it('une volée d’escalier de 2 m sur quatre cases de pavé : des marches d’au plus une contremarche, chaque case à sa hauteur', () => {
    const s = emptyScene('scene-test', 5, 1, CAT);
    s.layers[0].tiles = new Array(5).fill('pave');
    s.layers[0].height = [0, 0.5, 1, 1.5, 2];
    const els = buildFloors(s, undefined, undefined, CAT);
    for (const e of els) {
      expect(reliefParts(e).filter((f) => f.side === 'E' || f.side === 'O')).toEqual([]);
      for (const f of e.faces.filter(estVerticale)) expect(etendue(f)).toBeLessThanOrEqual(CONTREMARCHE_M + 1e-9);
      expect(hauteurAuPoint(e, e.cell.x, 0)).toBeCloseTo(s.layers[0].height![e.cell.x]);
    }
  });

  it('de niveau avec tous ses voisins → seule la face de BASE (matériau = id du terrain)', () => {
    const el = elAt(buildFloors(withHeight(), undefined, undefined, CAT), 1, 1)!;
    expect(el.faces).toHaveLength(1);
    expect(el.faces[0].material).toEqual({ domain: 'terrain', id: 'plancher' });
    expect(el.faces[0].poly.map((p) => ({ x: p.x, y: p.y }))).toEqual([
      { x: 0.5, y: 0.5 }, { x: 1.5, y: 0.5 }, { x: 1.5, y: 1.5 }, { x: 0.5, y: 1.5 }, // NO→NE→SE→SO
    ]);
  });

  it('plateau (2 cases à même hauteur) → pas de paroi sur l’arête PARTAGÉE, mais bien sur les bords', () => {
    const s = withHeight('terre');
    setH(s, 1, 1, 4);
    setH(s, 2, 1, 4); // voisin E à la même hauteur
    const dirs = reliefParts(elAt(buildFloors(s, undefined, undefined, CAT), 1, 1)).map((f) => f.side);
    expect(dirs).not.toContain('E'); // arête partagée : de niveau
    expect(dirs).toContain('S');     // bord du plateau : chute
  });

  it('la case BASSE ne porte pas la paroi : c’est le RIM (haut) qui descend vers la fosse', () => {
    const s = withHeight('terre');
    setH(s, 1, 2, -2); // fosse en (1,2), Δ2 m = falaise
    const els = buildFloors(s, undefined, undefined, CAT);
    expect(reliefParts(elAt(els, 1, 2))).toEqual([]);                       // la fosse (plus basse) ne dessine rien
    expect(reliefParts(elAt(els, 1, 1)).some((f) => f.side === 'S')).toBe(true); // le rim (1,1) descend au sud
  });

  it('les tuiles « vide » d’un étage ne produisent AUCUN élément (on voit le dessous)', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers.push({ z: 1, tiles: new Array(9).fill('vide') });
    s.layers[1].tiles[1 * 3 + 1] = 'plancher';
    const els = buildFloors(s, undefined, { activeZ: 1 }, CAT);
    expect(els.filter((e) => e.cell.z === 1)).toHaveLength(1); // seule la tuile construite
    expect(els.filter((e) => e.cell.z === 0)).toHaveLength(9);
  });
});

describe('buildFloors — bloc PLEIN d’un terrain (solidHeightM, ex. mur) : RENDU seul, combat intouché', () => {
  it('une tuile mur cernée d’herbe s’affiche comme un bloc : 4 FALAISES + dessus à solidHeightM, heightAt=0', () => {
    const s = emptyScene('scene-test', 3, 3, CAT); // tout herbe, hauteur COMBAT 0 partout
    s.layers[0].tiles[1 * 3 + 1] = 'mur'; // centre = mur (solidHeightM = 4 m)
    const el = elAt(buildFloors(s, undefined, undefined, CAT), 1, 1)!;
    const cliffs = reliefParts(el);
    expect(cliffs).toHaveLength(4); // le bloc domine ses 4 voisins herbe
    expect(cliffs.every((f) => f.material.part === 'cliff')).toBe(true);
    // Dessus (losange de base) à la hauteur d’AFFICHAGE (= solidHeightM du mur), matériau = swatch du mur.
    const base = el.faces.find(isBaseFace)!;
    const H = base.poly[0].h;
    expect(H).toBeGreaterThan(STEP_MAX_M); // > pas franchissable → falaise (bloc plein), pas rampe
    expect(base.material).toEqual({ domain: 'terrain', id: 'mur' });
    expect(cliffs[0].poly.map((p) => p.h)).toEqual([H, H, 0, 0]); // haut au sommet du bloc, bas au sol
    // INVARIANT COMBAT : heightAt (vérité) reste 0 — la hauteur d’affichage ne le touche pas.
    expect(heightAt(s, 1, 1)).toBe(0);
  });

  it('deux tuiles mur adjacentes : pas de paroi sur l’arête PARTAGÉE (bloc continu), falaise vers l’herbe', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers[0].tiles[1 * 3 + 1] = 'mur';
    s.layers[0].tiles[1 * 3 + 2] = 'mur'; // voisin E, même bloc
    const dirs = reliefParts(elAt(buildFloors(s, undefined, undefined, CAT), 1, 1)).map((f) => f.side);
    expect(dirs).not.toContain('E'); // arête partagée entre deux murs : de niveau
    expect(dirs).toContain('O');     // bord du bloc vers l’herbe : falaise
  });

  it('le bloc s’AJOUTE à la hauteur propre de la tuile (mur posé sur un étage surélevé)', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers[0].height = new Array(9).fill(0);
    s.layers[0].tiles[1 * 3 + 1] = 'mur';
    s.layers[0].height[1 * 3 + 1] = 4; // étage surélevé de 4 m SOUS le mur
    const base = buildFloors(s, undefined, undefined, CAT).find((e) => e.key === 'floor:1,1,0')!.faces.find(isBaseFace)!;
    expect(base.poly[0].h).toBeGreaterThan(4 + STEP_MAX_M); // dessus = 4 m (étage) + solidHeightM (bloc)
  });
});

/**
 * #1691 — la MATIÈRE d'une face de relief vient de la DONNÉE, jamais du builder. Deux sources, deux
 * contrats : la SCÈNE pour les parois de relief (`reliefDefaults`, une par partie émise), le TERRAIN
 * pour le flanc d'un bloc plein (`terrains.json › matiere`). Chaque cas pose une valeur DIFFÉRENTE du
 * défaut : un id réécrit en dur dans `floors.ts` rendrait ces cas rouges.
 */
describe('buildFloors — la matière de relief est LUE dans la donnée (#1691)', () => {
  it('falaise d’un sol naturel : la matière est celle que la SCÈNE pose pour `cliff`', () => {
    const s = withHeight('terre');
    s.reliefDefaults = { ...s.reliefDefaults, cliff: { id: 'pierre' } }; // ≠ le défaut `terre` d'une scène neuve
    setH(s, 1, 1, 4);
    const faces = reliefParts(elAt(buildFloors(s, undefined, undefined, CAT), 1, 1));
    expect(faces.length).toBeGreaterThan(0);
    expect(faces.every((f) => f.material.part === 'cliff')).toBe(true);
    expect(faces.every((f) => f.material.id === s.reliefDefaults.cliff.id)).toBe(true);
  });

  it('talus : là où deux pentes naturelles ne se rejoignent pas, la paroi prend la matière que la SCÈNE pose pour `ramp`', () => {
    const s = emptyScene('scene-test', 2, 2, CAT); // herbe : sol naturel
    s.layers[0].height = [0, 1, -1, 1.5]; // (1,0) rejoint (0,0) et (1,1) ; (0,1) rejoint (0,0) mais pas (1,1)
    s.reliefDefaults = { ...s.reliefDefaults, ramp: { id: 'pierre' } };
    const talus = buildFloors(s, undefined, undefined, CAT).flatMap((e) => reliefParts(e)).filter((f) => f.material.part === 'ramp');
    expect(talus.length).toBeGreaterThan(0);
    expect(talus.every((f) => f.material.id === s.reliefDefaults.ramp.id)).toBe(true);
  });

  it('dalle de tablier et pilier : les matières que la SCÈNE pose pour `deck` et `pilier`', () => {
    const s = emptyScene('scene-test', 4, 4, CAT);
    s.layers[0].tiles = new Array(16).fill('plancher');
    s.layers[0].height = new Array(16).fill(0);
    s.layers.push({ z: 1, tiles: new Array(16).fill('vide'), height: new Array(16).fill(0) });
    s.layers[1].tiles[1 * 4 + 1] = 'terre';
    s.layers[1].height![1 * 4 + 1] = 4;
    s.reliefDefaults = { ...s.reliefDefaults, deck: { id: 'terre' }, pilier: { id: 'terre' } }; // ≠ défauts `pierre`/`pilier`
    const el = elAt(buildFloors(s, undefined, { activeZ: 1 }, CAT), 1, 1, 1)!;
    const decks = el.faces.filter((f) => f.material.part === 'deck');
    const piliers = el.faces.filter((f) => f.material.part === 'pilier');
    expect(decks.length).toBeGreaterThan(0);
    expect(piliers.length).toBeGreaterThan(0);
    expect(decks.every((f) => f.material.id === s.reliefDefaults.deck.id)).toBe(true);
    expect(piliers.every((f) => f.material.id === s.reliefDefaults.pilier.id)).toBe(true);
  });

  it('falaise d’un sol bâti : un plancher surélevé à côté d’un vide est un coffrage de son terrain, une terre surélevée garde la falaise de la scène (#4471)', () => {
    const paroisDe = (terrain: string) => {
      const s = withHeight(terrain);
      setH(s, 1, 1, 4);
      return elAt(buildFloors(s, undefined, undefined, CAT), 1, 1)!.faces.filter(estVerticale).map((f) => f.material);
    };
    expect(paroisDe('plancher')).toEqual(new Array(4).fill({ domain: 'terrain', id: 'plancher' }));
    expect(paroisDe('terre')).toEqual(new Array(4).fill({ domain: 'relief', id: emptyScene('t', 1, 1, CAT).reliefDefaults.cliff.id, part: 'cliff' }));
  });

  it('flanc d’un BLOC PLEIN : la matière est celle de son TERRAIN, pas celle de la scène', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers[0].height = new Array(9).fill(0);
    s.layers[0].tiles[1 * 3 + 1] = 'mur';
    const attendue = terrainMatiere('mur', CAT);
    expect(attendue, '`mur` n’est plus un terrain à bloc plein porté par sa matière').toBeDefined();
    expect(s.reliefDefaults.cliff).not.toBe(attendue); // la scène dit AUTRE CHOSE : le terrain gagne
    const faces = reliefParts(elAt(buildFloors(s, undefined, undefined, CAT), 1, 1));
    expect(faces.length).toBeGreaterThan(0);
    expect(faces.every((f) => f.material.id === attendue)).toBe(true);
  });
});

describe('buildFloors — TOIT d’un bloc plein (chemin de ronde sur le mur), vu d’un étage inférieur', () => {
  /** Bloc `mur` en (1,1) à z0 (dessus 4 m) COIFFÉ d’un sol `pierre` en (1,1) à z1, hauteur 4 m coïncidente. */
  function cappedWall(): Scene {
    const s = emptyScene('scene-test', 3, 3, CAT); // z0 tout herbe (hauteur combat 0)
    s.layers[0].tiles[1 * 3 + 1] = 'mur'; // masse pleine (solidHeightM) → dessus à 4 m
    s.layers.push({ z: 1, tiles: new Array(9).fill('vide'), height: new Array(9).fill(0) });
    s.layers[1].tiles[1 * 3 + 1] = 'pierre'; // chemin de ronde
    s.layers[1].height![1 * 3 + 1] = 4;      // coïncide avec le dessus du bloc
    return s;
  }

  it('capsSolid : vrai pour le sol qui coiffe le bloc plein ; faux pour z0 et pour un surplomb sur du marchable', () => {
    const s = cappedWall();
    expect(capsSolid(s, 1, 1, 1, CAT)).toBe(true);
    expect(capsSolid(s, 1, 1, 0, CAT)).toBe(false); // z0 jamais
    // un tablier au-dessus d’une surface MARCHABLE (plancher, pas un bloc plein) n’est PAS un toit de bloc
    const deck = emptyScene('scene-test', 3, 3, CAT);
    deck.layers[0].tiles = new Array(9).fill('plancher');
    deck.layers.push({ z: 1, tiles: new Array(9).fill('vide'), height: new Array(9).fill(0) });
    deck.layers[1].tiles[1 * 3 + 1] = 'planches';
    deck.layers[1].height![1 * 3 + 1] = 4;
    expect(capsSolid(deck, 1, 1, 1, CAT)).toBe(false);
  });

  it('vu du SOL (activeZ=0) le chemin de ronde est ÉMIS, OPAQUE (pas fantôme) et PERÇU — le dessus du mur n’est plus à nu', () => {
    const el = elAt(buildFloors(cappedWall(), undefined, { activeZ: 0 }, CAT), 1, 1, 1);
    expect(el).toBeDefined();                 // pas culé comme un fantôme non-surplomb
    expect(el!.states.ghost).toBe(false);     // opaque (toit de structure solide), pas translucide
    expect(el!.states.visible).toBe(true);    // perçu au-dessus du voile, comme le bloc qu’il coiffe
  });

  it('non-régression : un vrai surplomb (tablier sur route marchable) reste FANTÔME vu d’en bas', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers[0].tiles = new Array(9).fill('plancher');
    s.layers.push({ z: 1, tiles: new Array(9).fill('vide'), height: new Array(9).fill(0) });
    s.layers[1].tiles[1 * 3 + 1] = 'planches';
    s.layers[1].height![1 * 3 + 1] = 4;
    const el = elAt(buildFloors(s, undefined, { activeZ: 0 }, CAT), 1, 1, 1)!;
    expect(el.states.ghost).toBe(true); // surplomb flottant → fantôme (comportement inchangé)
  });

  it('le DESSUS d’un bloc coiffé n’est PAS dessiné (le chemin de ronde EST la surface — pas de « double dalle »)', () => {
    const mur = elAt(buildFloors(cappedWall(), undefined, { activeZ: 0 }, CAT), 1, 1, 0)!;
    expect(mur.faces.filter(isBaseFace)).toHaveLength(0);                       // dessus du bloc supprimé
    expect(reliefParts(mur).length).toBeGreaterThan(0);                         // MAIS les flancs (mur) restent
    const walkway = elAt(buildFloors(cappedWall(), undefined, { activeZ: 0 }, CAT), 1, 1, 1)!;
    expect(walkway.faces.some(isBaseFace)).toBe(true);                          // le chemin de ronde fournit LA surface
  });

  it('un sol posé DIRECTEMENT sur un bloc plein ne dessine AUCUNE paroi (le bloc s’en charge) → pas de falaise fantôme qui recouvre une rampe DEVANT', () => {
    // (1,0) = mur (bloc 4 m) coiffé par un chemin de ronde `pierre` z1 4 m. Les parois de ce toit seraient
    // REDONDANTES avec celles du bloc et, à base égale, la couche z1 gagne le tri → elles recouvriraient une
    // rampe z0 de même hauteur posée devant. Donc : ZÉRO paroi sur le toit ; le bloc `mur` en dessous les porte.
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers[0].tiles[0 * 3 + 1] = 'mur';
    s.layers.push({ z: 1, tiles: new Array(9).fill('vide'), height: new Array(9).fill(0) });
    s.layers[1].tiles[0 * 3 + 1] = 'pierre'; s.layers[1].height![0 * 3 + 1] = 4;
    expect(capsSolidDirect(s, 1, 0, 1, CAT)).toBe(true);
    const walkway = elAt(buildFloors(s, undefined, { activeZ: 0 }, CAT), 1, 0, 1)!;
    expect(reliefParts(walkway)).toHaveLength(0);          // AUCUNE paroi sur le toit du bloc
    expect(walkway.faces.some(isBaseFace)).toBe(true);     // mais bien le dessus (chemin de ronde)
    const mur = elAt(buildFloors(s, undefined, { activeZ: 0 }, CAT), 1, 0, 0)!;
    expect(reliefParts(mur).length).toBeGreaterThan(0);    // c'est le BLOC qui porte les parois (vers l'herbe basse)
  });

  it('TOIT DE GATEHOUSE : chemin de ronde sur un TUNNEL passable bordé de bloc plein → caps, ZÉRO piloti', () => {
    // (1,1) z0 = tunnel passable (plancher) BORDÉ par deux murs (0,1)/(2,1) montant à 4 m ; coiffé z1 à 4 m.
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers[0].tiles[1 * 3 + 0] = 'mur';
    s.layers[0].tiles[1 * 3 + 2] = 'mur';
    s.layers.push({ z: 1, tiles: new Array(9).fill('vide'), height: new Array(9).fill(0) });
    s.layers[1].tiles[1 * 3 + 1] = 'pierre';
    s.layers[1].height![1 * 3 + 1] = 4;
    expect(capsSolid(s, 1, 1, 1, CAT)).toBe(true); // tunnel bordé de bloc plein = toit solide
    const roof = elAt(buildFloors(s, undefined, { activeZ: 0 }, CAT), 1, 1, 1)!;
    expect(roof.faces.filter((f) => f.material.part === 'pilier')).toHaveLength(0); // aucun montant dans le tunnel
    expect(roof.states.ghost).toBe(false); // toit solide, opaque
  });

  /** Une file de `portee` cases du terrain `terrain` à z1, à 4 m, entre deux blocs `mur` à z0 ; et, s'il est dit, un
   *  corps d'architecture dont l'étage 1 a une partie sur chaque case x de la file que `voute` retient, et l'étage 0 une
   *  partie sur chaque case x que `dessous` retient. */
  function fileEntreDeuxBlocs(portee: number, terrain: string, corps?: { voute: (x: number) => boolean; dessous: (x: number) => boolean }): Scene {
    const W = portee + 2;
    const s = emptyScene('scene-test', W, 3, CAT);
    s.layers[0].tiles[W] = 'mur';
    s.layers[0].tiles[2 * W - 1] = 'mur';
    const file = (i: number) => i > W && i < 2 * W - 1;
    s.layers.push({ z: 1, tiles: s.layers[0].tiles.map((_, i) => (file(i) ? terrain : 'vide')), height: s.layers[0].tiles.map((_, i) => (file(i) ? 4 : 0)) });
    if (!corps) return s;
    const parties = (retenue: (x: number) => boolean) => Array.from({ length: portee }, (_, k) => k + 1).filter(retenue).map((x) => ({ id: `partie-${x}`, foot: { x, y: 1, w: 1, h: 1 } }));
    return { ...s, architecture: [{ id: 'ouvrage', storeys: [{ id: 'z0', z: 0, parts: parties(corps.dessous), roomZoneIds: [] }, { id: 'z1', z: 1, parts: parties(corps.voute), roomZoneIds: [] }], facades: [], masses: [] }] };
  }

  it('VOÛTE : l’étage d’un corps qui enjambe un passage large d’un bloc plein à l’autre, sans partie dessous, le coiffe, sans montant (#6529)', () => {
    const s = fileEntreDeuxBlocs(4, 'pierre', { voute: () => true, dessous: () => false });
    expect([1, 2, 3, 4].map((x) => capsSolid(s, x, 1, 1, CAT))).toEqual([true, true, true, true]);
    expect(montantsDeLaCouche(s, 1, CAT).size).toBe(0);
  });

  it('un tablier hors de tout corps d’un bloc plein à l’autre reste un tablier : seuls ses bouts coiffent, ses montants le portent', () => {
    const s = fileEntreDeuxBlocs(12, 'plancher');
    expect(Array.from({ length: 12 }, (_, k) => capsSolid(s, k + 1, 1, 1, CAT))).toEqual([true, ...Array(10).fill(false), true]);
    expect(montantsDeLaCouche(s, 1, CAT).size).toBeGreaterThan(0);
  });

  it('un mur debout porte l’angle d’un plancher haut, un mur abattu le laisse à un montant', () => {
    const s = emptyScene('scene-test', 3, 3, CAT);
    s.layers.push({ z: 1, tiles: s.layers[0].tiles.map((_, i) => (i === 4 ? 'plancher' : 'vide')), height: s.layers[0].tiles.map((_, i) => (i === 4 ? 4 : 0)) });
    const nus = montantsDeLaCouche(s, 1, CAT).size, murs: NonNullable<Scene['walls']> = [{ x: 1, y: 1, side: 'N' }, { x: 1, y: 1, side: 'E' }, { x: 1, y: 2, side: 'N' }, { x: 0, y: 1, side: 'E' }].map((m) => ({ ...m, structure: 'mur-en-pierre' }) as NonNullable<Scene['walls']>[number]);
    const murs1 = { ...s, walls: murs };
    expect(nus).toBeGreaterThan(0);
    expect(montantsDeLaCouche(murs1, 1, CAT).size).toBeLessThan(nus);
    expect(montantsDeLaCouche({ ...murs1, flags: Object.fromEntries(murs.map((m) => [`__struct_down_${m.x}_${m.y}_${m.side}_0`, true])) }, 1, CAT).size).toBe(nus);
  });

  it('ne fait pas voûte la case hors des parties de l’étage, ni celle qu’une partie d’un étage inférieur du corps porte', () => {
    const s = fileEntreDeuxBlocs(6, 'pierre', { voute: (x) => x !== 2, dessous: (x) => x === 4 });
    expect([2, 3, 4, 5].map((x) => capsSolid(s, x, 1, 1, CAT))).toEqual([false, true, false, true]);
  });
});

describe('buildFloors — wedges de raccord de terrain', () => {
  it('un voisin de plus haute précédence pose un wedge sur l’arête qui lui fait face (inset 0.4)', () => {
    const s = emptyScene('scene-test', 3, 3, CAT); // tout herbe
    s.layers[0].tiles[1 * 3 + 2] = 'pave'; // voisin E
    const el = elAt(buildFloors(s, undefined, undefined, CAT), 1, 1)!;
    const wedges = el.faces.filter((f) => f.material.part === 'wedge');
    expect(wedges).toHaveLength(1);
    expect(wedges[0].side).toBe('E');
    expect(wedges[0].material).toEqual({ domain: 'terrain', id: 'pave', part: 'wedge' });
    // Trapèze : arête E pleine (x=1.5) + points inset de 0.4 vers le centre (1,1) → x = 1.3.
    expect(wedges[0].poly.map((p) => p.x)).toEqual([1.5, 1.5, 1.3, 1.3]);
    // Le wedge se peint APRÈS la base (ordre de peinture du builder).
    expect(el.faces.indexOf(wedges[0])).toBeGreaterThan(el.faces.findIndex(isBaseFace));
  });
});

describe('buildFloors — surplomb (tablier au-dessus d’une surface marchable)', () => {
  /** z0 praticable partout ; tablier 1×1 du terrain `terrain` en (1,1) à z1, 4 m, cerné de vide. */
  function deckScene(terrain = 'terre'): Scene {
    const s = emptyScene('scene-test', 4, 4, CAT);
    s.layers[0].tiles = new Array(16).fill('plancher');
    s.layers[0].height = new Array(16).fill(0);
    s.layers.push({ z: 1, tiles: new Array(16).fill('vide'), height: new Array(16).fill(0) });
    s.layers[1].tiles[1 * 4 + 1] = terrain;
    s.layers[1].height![1 * 4 + 1] = 4;
    return s;
  }

  it('isOverhang : marchable dessous → surplomb ; rien dessous → pas de surplomb ; z0 jamais', () => {
    const s = deckScene();
    expect(isOverhang(s, 1, 1, 1, CAT)).toBe(true);
    expect(isOverhang(s, 1, 1, 0, CAT)).toBe(false);
    const noFloor = deckScene();
    noFloor.layers[0].tiles = new Array(16).fill('vide');
    expect(isOverhang(noFloor, 1, 1, 1, CAT)).toBe(false);
  });

  describe('#3833 — le terrain sous le tablier', () => {
    const index = 1 * 4 + 1;
    const avecTonneau = (s: Scene, z: number): Scene => ({
      ...s,
      entities: [{ id: 'tonneau-1', kind: 'prop', decor: { id: 'tonneau' }, pos: { x: 1, y: 1 }, z }],
    });
    const faces = (s: Scene, z: number) => volumeDepuis(s, null, undefined, CAT).etat.sols.get(z)![index]!;
    const pieds = (fs: readonly Face[]) => fs.filter((f) => f.material.part === 'pilier').map((f) => f.poly[1].h);

    it('un tonneau au rez laisse les mêmes tranches au tablier et barre le pas au rez', () => {
      const s = deckScene();
      s.layers[0].height!.fill(1);
      const occupe = avecTonneau(s, 0);
      const libre = volumeDepuis(s, null, undefined, CAT);
      const pose = volumeDepuis(occupe, null, undefined, CAT);
      const tranches = (fs: readonly Face[]) => fs.filter((f) => f.material.part === 'deck').map((f) => f.poly.map((p) => p.h));
      const sansDecor = libre.etat.sols.get(1)![index]!;
      const avecDecor = pose.etat.sols.get(1)![index]!;

      expect(walkNeighbors(s, { x: 0, y: 1 }, CAT)).toContainEqual({ x: 1, y: 1 });
      expect(walkNeighbors(occupe, { x: 0, y: 1 }, CAT)).not.toContainEqual({ x: 1, y: 1 });
      expect(tranches(sansDecor)).toEqual(Array.from({ length: 4 }, () => [4, 4, 3.7, 3.7]));
      expect(tranches(avecDecor)).toEqual(tranches(sansDecor));
      expect(avecDecor).toEqual(sansDecor);
      expect(isOverhang(occupe, 1, 1, 1, CAT)).toBe(true);

      const repris = volumeDepuis(occupe, libre.etat, undefined, CAT);
      expect(repris.volume).toEqual(pose.volume);
      expect(repris.etat.sols.get(1)![index]).toBe(sansDecor);
    });

    it('les montants s’arrêtent au premier sol inférieur, avec ou sans tonneau', () => {
      const s = deckScene();
      s.layers[0].height!.fill(1);
      s.layers.push({ z: 2, tiles: [...s.layers[1].tiles], height: new Array(16).fill(7) });

      const effondree = setTileCollapsed(s, 1, 1, 1);
      expect(isWalkable(effondree, 1, 1, 1, undefined, CAT)).toBe(false);
      expect(faces(effondree, 1)).toBeNull();
      expect(pieds(faces(effondree, 2))).toEqual([1, 1, 1, 1]);
      const solAuDessus = elAt(buildFloors(effondree, undefined, { activeZ: 2 }, CAT), 1, 1, 2)!;
      expect(pieds(solAuDessus.faces)).toEqual([1, 1, 1, 1]);

      expect(pieds(faces(s, 2))).toEqual([4, 4, 4, 4]);
      expect(pieds(faces(avecTonneau(s, 1), 2))).toEqual([4, 4, 4, 4]);
    });

    it('une couche manquante ne masque pas le sol réel immédiatement en dessous', () => {
      const s = deckScene();
      s.layers[0].height!.fill(1);
      s.layers.push({ z: 3, tiles: [...s.layers[1].tiles], height: new Array(16).fill(7) });

      expect(pieds(faces(s, 3))).toEqual([4, 4, 4, 4]);
    });

    it('un mur à la hauteur de l’étage lui sert de bloc plein', () => {
      const s = deckScene();
      s.layers[0].tiles[index] = 'mur';

      expect(isOverhang(s, 1, 1, 1, CAT)).toBe(false);
      expect(capsSolidDirect(s, 1, 1, 1, CAT)).toBe(true);
      expect(faces(s, 1).map((f) => f.material)).toEqual([{ domain: 'terrain', id: 'terre' }]);
      expect(reliefParts(elAt(buildFloors(s, undefined, undefined, CAT), 1, 1)).length).toBeGreaterThan(0);
    });
  });

  it('bords sur le vide = DALLE FINE (deck, pierre) + PILIERS aux coins (dédupliqués), pas des falaises', () => {
    const el = elAt(buildFloors(deckScene(), undefined, { activeZ: 1 }, CAT), 1, 1, 1)!;
    expect(el.states.overhang).toBe(true);
    const decks = el.faces.filter((f) => f.material.part === 'deck');
    expect(decks).toHaveLength(4); // 4 arêtes sur le vide
    expect(decks.every((f) => f.material.id === 'pierre')).toBe(true);
    // Dalle fine : descend de l'épaisseur du tablier (0.3 m), pas jusqu'au sol.
    expect(decks[0].poly.map((p) => p.h)).toEqual([4, 4, 4 - 0.3, 4 - 0.3]);
    const pillars = el.faces.filter((f) => f.material.part === 'pilier');
    expect(pillars).toHaveLength(4); // 4 coins uniques (coins d'arêtes adjacentes dédupliqués)
    expect(pillars.every((f) => f.poly.length === 2 && f.poly[1].h === 0)).toBe(true); // jusqu'à la surface inférieure
    // Ordre de peinture : piliers (les plus en arrière) AVANT les parois, base ensuite, wedges à la fin.
    expect(el.faces.findIndex((f) => f.material.part === 'pilier')).toBe(0);
  });

  it('tranche d’un tablier bâti : la matière de son terrain, en dalle fine (#4471)', () => {
    const el = elAt(buildFloors(deckScene('planches'), undefined, { activeZ: 1 }, CAT), 1, 1, 1)!;
    const tranches = el.faces.filter((f) => f.poly.length > 2 && estVerticale(f));
    expect(tranches.map((f) => f.material)).toEqual(new Array(4).fill({ domain: 'terrain', id: 'planches' }));
    expect(tranches[0].poly.map((p) => p.h)).toEqual([4, 4, 4 - 0.3, 4 - 0.3]);
  });

  it('fantôme au-dessus de la zone active : SEULS les surplombs sont émis', () => {
    const s = deckScene();
    const els = buildFloors(s, undefined, { activeZ: 0 }, CAT);
    const z1 = els.filter((e) => e.cell.z === 1);
    expect(z1).toHaveLength(1); // le tablier seulement (les vides ne rendent rien de toute façon)
    expect(z1[0].states.ghost).toBe(true);
  });

  it('surplomb FANTÔME si la surface du dessous est VISIBLE ; PLEIN (et au-dessus du voile) sinon', () => {
    const s = deckScene();
    const seen = new Set(['1,1,0']); // le sol sous le tablier est en vue
    const ghost = elAt(buildFloors(s, seen, { activeZ: 0 }, CAT), 1, 1, 1)!;
    expect(ghost.states).toMatchObject({ ghost: true, solidOverhang: false, visible: false });
    const solid = elAt(buildFloors(s, new Set<string>(), { activeZ: 0 }, CAT), 1, 1, 1)!;
    expect(solid.states).toMatchObject({ ghost: true, solidOverhang: true, visible: true });
  });

  it('à SON étage (activeZ = 1), le tablier n’est pas un fantôme', () => {
    const el = elAt(buildFloors(deckScene(), new Set<string>(), { activeZ: 1 }, CAT), 1, 1, 1)!;
    expect(el.states.ghost).toBe(false);
    expect(el.states.solidOverhang).toBe(false);
  });
});

describe('buildFloors — sélection des couches et clés', () => {
  it('viewZ isole une seule couche (debug viewLevel)', () => {
    const s = emptyScene('scene-test', 2, 2, CAT);
    s.layers.push({ z: 1, tiles: new Array(4).fill('plancher') });
    const els = buildFloors(s, undefined, { activeZ: 1, viewZ: 1 }, CAT);
    expect(els.every((e) => e.cell.z === 1)).toBe(true);
    expect(els).toHaveLength(4);
  });

  it('clés STABLES d’identité monde (floor:x,y,z), identiques d’un appel à l’autre', () => {
    const s = emptyScene('scene-test', 2, 2, CAT);
    const a = buildFloors(s, undefined, undefined, CAT).map((e) => e.key);
    const b = buildFloors(s, undefined, undefined, CAT).map((e) => e.key);
    expect(a).toEqual(b);
    expect(a).toContain('floor:1,0,0');
    expect(new Set(a).size).toBe(a.length); // aucune collision
  });
});

describe('fogFloorZ — étage de sol effectif sous un trou', () => {
  it('retombe sur le premier sol construit sous l’étage actif ; sans trou, rend activeZ', () => {
    const s = emptyScene('scene-test', 2, 2, CAT);
    s.layers.push({ z: 1, tiles: new Array(4).fill('vide') });
    s.layers[1].tiles[0] = 'plancher'; // (0,0) construit à z1
    expect(fogFloorZ(s, 0, 0, 1, CAT)).toBe(1); // construit à l'étage actif
    expect(fogFloorZ(s, 1, 1, 1, CAT)).toBe(0); // trou à z1 → sol de z0
    expect(fogFloorZ(s, 1, 1, 0, CAT)).toBe(0); // mono-niveau : activeZ
  });
});

/** #3732 — un étage de `plancher` à 4 m sur les cases `etage`, au-dessus d'un rez de `plancher` de 10×7 cases, et les murs
 *  du rez qui ceinturent `murs`. */
function etageSur(etage: PlanRect, murs: PlanRect | null): Scene {
  const s = emptyScene('scene-test', 10, 7, CAT);
  s.layers[0].tiles = new Array(70).fill('plancher');
  s.layers[0].height = new Array(70).fill(0);
  s.layers.push({ z: 1, tiles: new Array(70).fill('vide'), height: new Array(70).fill(0) });
  for (let y = etage.y; y < etage.y + etage.h; y++)
    for (let x = etage.x; x < etage.x + etage.w; x++) { s.layers[1].tiles[y * 10 + x] = 'plancher'; s.layers[1].height![y * 10 + x] = 4; }
  if (murs) s.walls = perimeterWallSegs([murs]);
  return s;
}
const montants = (s: Scene) => buildFloors(s, undefined, { activeZ: 1 }, CAT).flatMap((el) => el.faces.filter((f) => f.material.part === 'pilier'));

describe('montants des tabliers (#3732)', () => {
  it('un étage posé sur les murs du rez : aucun montant', () => {
    expect(montants(etageSur({ x: 2, y: 1, w: 5, h: 4 }, { x: 2, y: 1, w: 5, h: 4 }))).toEqual([]);
  });

  it('un encorbellement d’une case hors du mur du rez : aucun montant', () => {
    expect(montants(etageSur({ x: 1, y: 1, w: 7, h: 5 }, { x: 2, y: 2, w: 5, h: 3 }))).toEqual([]);
  });

  it('une trémie loin des murs : ses angles rentrants se reprennent sur la dalle, aucun montant', () => {
    const s = etageSur({ x: 1, y: 1, w: 8, h: 5 }, { x: 1, y: 1, w: 8, h: 5 });
    for (const x of [4, 5]) s.layers[1].tiles[3 * 10 + x] = 'vide';
    expect(montants(s)).toEqual([]);
  });

  it('un tablier posé sur ses culées : aucun montant à ses bouts, un au milieu de ses rives de 8 m', () => {
    const s = etageSur({ x: 3, y: 3, w: 4, h: 1 }, null);
    for (const x of [2, 7]) s.layers[0].height![3 * 10 + x] = 4;
    expect(montants(s).map((f) => `${f.poly[0].x},${f.poly[0].y}`).sort()).toEqual(['4.5,2.5', '4.5,3.5']);
  });

  it('un tablier entre deux cases pleines de l’étage : aucun montant à ses bouts', () => {
    const s = etageSur({ x: 2, y: 3, w: 6, h: 1 }, null);
    for (const x of [2, 7]) s.layers[0].tiles[3 * 10 + x] = 'eau'; // rien de marchable dessous : sa paroi descend pleine
    expect(montants(s).map((f) => `${f.poly[0].x},${f.poly[0].y}`).sort()).toEqual(['4.5,2.5', '4.5,3.5']);
  });

  it('un tablier sans appui : un montant à chaque coin et au pas de la portée sur ses rives, aucun en double', () => {
    const ms = montants(etageSur({ x: 2, y: 2, w: 6, h: 3 }, null));
    const coins = ms.map((f) => `${f.poly[0].x},${f.poly[0].y}`);
    expect(new Set(coins).size).toBe(coins.length);
    for (const coin of ['1.5,1.5', '7.5,1.5', '7.5,4.5', '1.5,4.5']) expect(coins).toContain(coin);
    // rives de 12 m (N, S) : trois travées de 4 m ; rives de 6 m (E, O) : deux travées.
    expect(ms).toHaveLength(10);
    for (const y of [1.5, 4.5]) expect(coins.filter((c) => c.endsWith(`,${y}`)).map((c) => Number(c.split(',')[0])).sort((a, b) => a - b)).toEqual([1.5, 3.5, 5.5, 7.5]);
    expect(ms.every((f) => f.poly[0].h === 4 - 0.3 && f.poly[1].h === 0)).toBe(true);
  });
});
