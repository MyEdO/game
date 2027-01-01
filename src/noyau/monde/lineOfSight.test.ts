import { describe, it, expect } from 'vitest';
import { tilesBetween } from './path';
import { lineOfSightCover, makeLosMemo, couvertDArete, couvertDuTir, smokeZone } from './lineOfSight';
import type { Pt } from './path';
import { cranDeCouvertEnMoins } from '../../engine/cover';
import { Scene, SceneEntity, WallSeg, wallBetween, doorKey, setStructureDown, tileAt } from './scene';
import { grilleDesPlanchers } from './opacite';
import { METRES_PER_LEVEL } from './relief';
import { addLayer, paintTiles } from '../sceneEdit/terrain';
import { paintHeight } from '../sceneEdit/murs';
import { catalogueDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { LIVRE_DE_SCENE, MUR_DE_CHATEAU_DU_BANC, decorBoiteDeTest, structureDeTest, terrainDeTest } from './sceneCatalogue.testkit';
import { emptyScene } from './sceneNeuve';

const CAT = catalogueDeTest({
  ...LIVRE_DE_SCENE,
  'terrains.json': [...LIVRE_DE_SCENE['terrains.json'], terrainDeTest('bois', { walkable: false, cover: 'imparfaite' })],
  'props.json': [
    { ...decorBoiteDeTest('cloture'), cover: 'imparfaite' },
    { ...decorBoiteDeTest('charrette', 3), cover: 'moyenne' },
    { ...decorBoiteDeTest('tonneau'), cover: 'moyenne' },
  ],
  'structures.json': [
    MUR_DE_CHATEAU_DU_BANC,
    { ...structureDeTest('cloture-en-clayonnage', 'mur'), occulte: false, couvertPenalty: 'intermediaire' },
    { ...structureDeTest('mur-a-ossature-en-bois', 'mur'), couvertPenalty: 'complexe' },
    structureDeTest('mur-en-pierre', 'mur'),
    structureDeTest('solide-porte-en-bois', 'porte'),
  ],
});

function scene(w: number, h: number, tiles?: Record<string, string>, entities: SceneEntity[] = []): Scene {
  const grid = new Array(w * h).fill('herbe');
  if (tiles)
    for (const [k, v] of Object.entries(tiles)) {
      const [x, y] = k.split(',').map(Number);
      grid[y * w + x] = v;
    }
  return {
    id: 's',
    name: 's',
    dimensions: { w, h },
    ambiance: 'jour',
    layers: [{ z: 0, tiles: grid }],
    entities,
   
    dialogues: [],
    triggers: [],
    encounters: [],
  } as unknown as Scene;
}

const prop = (id: string, x: number, y: number): SceneEntity =>
  ({ id, kind: 'prop', pos: { x, y }, decor: { id: id }}) as SceneEntity;

describe('tilesBetween — cases strictement entre deux points', () => {
  it('horizontal', () => {
    expect(tilesBetween({ x: 0, y: 0 }, { x: 3, y: 0 })).toEqual([{ x: 1, y: 0 }, { x: 2, y: 0 }]);
  });
  it('diagonal', () => {
    expect(tilesBetween({ x: 0, y: 0 }, { x: 2, y: 2 })).toEqual([{ x: 1, y: 1 }]);
  });
  it('garde l’étage du départ', () => {
    expect(tilesBetween({ x: 0, y: 0, z: 1 }, { x: 3, y: 0, z: 1 })).toEqual([{ x: 1, y: 0, z: 1 }, { x: 2, y: 0, z: 1 }]);
  });
  it('adjacent → aucune case intermédiaire', () => {
    expect(tilesBetween({ x: 0, y: 0 }, { x: 1, y: 0 })).toEqual([]);
  });
});

describe('lineOfSightCover', () => {
  it('ligne dégagée → aucun couvert, non bloquée', () => {
    expect(lineOfSightCover(scene(5, 1), { x: 0, y: 0 }, { x: 4, y: 0 }, [], undefined, CAT)).toEqual({ blocked: false, cover: 'none' });
  });
  it('sous-bois (bois) sur la ligne → imparfaite', () => {
    const s = scene(5, 1, { '2,0': 'bois' });
    expect(lineOfSightCover(s, { x: 0, y: 0 }, { x: 4, y: 0 }, [], undefined, CAT)).toEqual({ blocked: false, cover: 'imparfaite' });
  });
  it('mur à distance de la cible → pas de Ligne de Vue (bloqué)', () => {
    const s = scene(6, 1, { '2,0': 'mur' });
    expect(lineOfSightCover(s, { x: 0, y: 0 }, { x: 5, y: 0 }, [], undefined, CAT).blocked).toBe(true);
  });
  it('mur ADJACENT à la cible → couverture totale -30, non bloqué', () => {
    const s = scene(5, 1, { '3,0': 'mur' });
    expect(lineOfSightCover(s, { x: 0, y: 0 }, { x: 4, y: 0 }, [], undefined, CAT)).toEqual({ blocked: false, cover: 'totale' });
  });
  it('clôture à claire-voie sur la ligne → imparfaite -10 (étalon de la haie, LDB 14 l.72)', () => {
    const s = scene(5, 1, {}, [prop('cloture', 2, 0)]);
    expect(lineOfSightCover(s, { x: 0, y: 0 }, { x: 4, y: 0 }, [], undefined, CAT)).toEqual({ blocked: false, cover: 'imparfaite' });
  });
  it('empreinte de charrette (2×1) → couvre ses deux cases', () => {
    const s = scene(6, 1, {}, [prop('charrette', 3, 0)]); // empreinte 2×1 DÉRIVÉE de sa recette volumique (`props.json`), cap par défaut
    // la case 4,0 fait partie de l'empreinte → couvert moyen sur la ligne 0,0 → 5,0
    expect(lineOfSightCover(s, { x: 0, y: 0 }, { x: 5, y: 0 }, [], undefined, CAT)).toEqual({ blocked: false, cover: 'moyenne' });
  });
  it('créature intercalée → couvert imparfait (extrapolation LDB 14 l.72)', () => {
    const occ = [{ x: 2, y: 0 }];
    expect(lineOfSightCover(scene(5, 1), { x: 0, y: 0 }, { x: 4, y: 0 }, occ, undefined, CAT)).toEqual({ blocked: false, cover: 'imparfaite' });
  });
  it('retient la PIRE classe de couvert sur la ligne', () => {
    const s = scene(6, 1, { '1,0': 'bois' }, [prop('tonneau', 3, 0)]);
    // bois (imparfaite) + tonneau (moyenne) → pire = moyenne
    expect(lineOfSightCover(s, { x: 0, y: 0 }, { x: 5, y: 0 }, [], undefined, CAT)).toEqual({ blocked: false, cover: 'moyenne' });
  });
});

describe('portes dynamiques (ouvert / fermé) — vue ET passage', () => {
  const doorScene = (closed?: boolean, flagOpen?: boolean): Scene => {
    const s = scene(3, 1) as Scene & { walls: WallSeg[]; flags: Record<string, boolean> };
    s.walls = [{ x: 1, y: 0, side: 'E', door: true, ...(closed ? { closed: true } : {}) }];
    s.flags = flagOpen === undefined ? {} : { [doorKey(1, 0, 'E', 0)]: flagOpen };
    return s;
  };
  it('porte OUVERTE (défaut) → ne bloque NI la vue NI le passage', () => {
    const s = doorScene();
    expect(wallBetween(s, 1, 0, 2, 0)).toBe(false);
    expect(lineOfSightCover(s, { x: 0, y: 0 }, { x: 2, y: 0 }, [], undefined, CAT).blocked).toBe(false);
  });
  it('porte FERMÉE (authored) → bloque la vue ET le passage', () => {
    const s = doorScene(true);
    expect(wallBetween(s, 1, 0, 2, 0)).toBe(true);
    expect(lineOfSightCover(s, { x: 0, y: 0 }, { x: 2, y: 0 }, [], undefined, CAT).blocked).toBe(true);
  });
  it('flag runtime ouvre une porte fermée / ferme une porte ouverte', () => {
    expect(wallBetween(doorScene(true, true), 1, 0, 2, 0)).toBe(false); // fermée+flag ouvert → ouverte
    expect(wallBetween(doorScene(false, false), 1, 0, 2, 0)).toBe(true); // ouverte+flag fermé → fermée
  });
});

describe('lineOfSightCover — Fumée (Souffle (Fumée)) bloque la vue', () => {
  it('fumée INTERCALÉE sur la ligne → bloquée (totale)', () => {
    const smoke = [{ x: 2, y: 0 }];
    expect(lineOfSightCover(scene(5, 1), { x: 0, y: 0 }, { x: 4, y: 0 }, [], { fumee: smoke }, CAT)).toEqual({ blocked: true, cover: 'totale' });
  });
  it('le mémo de vue tient deux altitudes de la même case pour deux regards (LDB 85 l.437)', () => {
    const { clear } = makeLosMemo(scene(5, 1), { fumee: [{ x: 2, y: 0 }] }, CAT);
    const vers = (altitude: number) => clear({ x: 0, y: 0, altitude }, { x: 4, y: 0, altitude });
    expect([vers(0), vers(30), vers(0)]).toEqual([false, true, false]);
  });
  it('cible DANS la fumée (extrémité) → bloquée', () => {
    const smoke = [{ x: 4, y: 0 }];
    expect(lineOfSightCover(scene(5, 1), { x: 0, y: 0 }, { x: 4, y: 0 }, [], { fumee: smoke }, CAT).blocked).toBe(true);
  });
  it('tireur DANS la fumée (extrémité source) → bloqué (aveuglé)', () => {
    const smoke = [{ x: 0, y: 0 }];
    expect(lineOfSightCover(scene(5, 1), { x: 0, y: 0 }, { x: 4, y: 0 }, [], { fumee: smoke }, CAT).blocked).toBe(true);
  });
  it('fumée HORS de la ligne → aucun effet', () => {
    const smoke = [{ x: 2, y: 3 }];
    expect(lineOfSightCover(scene(5, 5), { x: 0, y: 0 }, { x: 4, y: 0 }, [], { fumee: smoke }, CAT)).toEqual({ blocked: false, cover: 'none' });
  });
  it('sans argument fumée → comportement inchangé (rétro-compatible)', () => {
    expect(lineOfSightCover(scene(5, 1), { x: 0, y: 0 }, { x: 4, y: 0 }, [], undefined, CAT)).toEqual({ blocked: false, cover: 'none' });
  });
});

describe('lineOfSightCover — murs d\'arête (Scene.walls) bloquent la vue', () => {
  const withWalls = (s: Scene, walls: WallSeg[]): Scene => ({ ...s, walls });

  it('mur d\'arête sur le trajet → vue bloquée (on ne voit pas à travers les murs)', () => {
    const s = withWalls(scene(5, 1), [{ x: 2, y: 0, side: 'E' }]); // arête entre (2,0) et (3,0)
    expect(lineOfSightCover(s, { x: 0, y: 0 }, { x: 4, y: 0 }, [], undefined, CAT).blocked).toBe(true);
  });
  it('mur d\'arête entre deux cases ADJACENTES → vue bloquée', () => {
    const s = withWalls(scene(2, 1), [{ x: 0, y: 0, side: 'E' }]); // arête entre (0,0) et (1,0)
    expect(lineOfSightCover(s, { x: 0, y: 0 }, { x: 1, y: 0 }, [], undefined, CAT).blocked).toBe(true);
  });
  it('porte (door) sur le trajet → vue NON bloquée (ouverture, V1)', () => {
    const s = withWalls(scene(5, 1), [{ x: 2, y: 0, side: 'E', door: true }]);
    expect(lineOfSightCover(s, { x: 0, y: 0 }, { x: 4, y: 0 }, [], undefined, CAT).blocked).toBe(false);
  });
  it('mur d\'arête HORS du trajet → aucun effet', () => {
    const s = withWalls(scene(5, 2), [{ x: 2, y: 1, side: 'E' }]); // sur la ligne y=1, pas y=0
    expect(lineOfSightCover(s, { x: 0, y: 0 }, { x: 4, y: 0 }, [], undefined, CAT)).toEqual({ blocked: false, cover: 'none' });
  });
  it.each([[4, false], [0, true]])('mur d\'arête sur un AUTRE étage (z), au sol de %i m → coupe la vue de z=0 : %s', (sol, coupe) => {
    const pont = paintHeight(paintTiles(addLayer(scene(5, 1), 1, CAT), { x: 2, y: 0 }, 'herbe', 1, 1), { x: 2, y: 0 }, sol, 1, 1);
    const s = withWalls(pont, [{ x: 2, y: 0, side: 'E', z: 1 }]);
    expect(lineOfSightCover(s, { x: 0, y: 0 }, { x: 4, y: 0 }, [], undefined, CAT).blocked).toBe(coupe);
  });
  it('un mur droit bloque AUSSI une ligne de vue DIAGONALE (pas de coin qui fuit)', () => {
    // mur horizontal sur l'arête N de (1,1) et (2,1) → sépare la rangée 0 de la rangée 1
    const s = withWalls(scene(4, 4), [{ x: 1, y: 1, side: 'N' }, { x: 2, y: 1, side: 'N' }]);
    expect(lineOfSightCover(s, { x: 1, y: 0 }, { x: 2, y: 2 }, [], undefined, CAT).blocked).toBe(true);
  });
  it('une diagonale SANS mur reste dégagée (pas de sur-blocage)', () => {
    const s = withWalls(scene(4, 4), [{ x: 0, y: 1, side: 'N' }]); // mur ailleurs, hors du trajet
    expect(lineOfSightCover(s, { x: 1, y: 0 }, { x: 2, y: 2 }, [], undefined, CAT).blocked).toBe(false);
  });
});

describe('lineOfSightCover — la portée du voile (EDOC 052 l.31, l.35 ; Lustria 83 l.48)', () => {
  const vu = (porteeM: number, x: number) => !lineOfSightCover({ ...scene(9, 1), metresPerTile: 2 }, { x: 0, y: 0 }, { x, y: 0 }, [], { fumee: [], porteeM }, CAT).blocked;
  it('rien ne se voit au-delà de la portée, en mètres à l’échelle de la scène', () => {
    expect([3, 4].map((x) => vu(7, x))).toEqual([true, false]);
  });
  it('la case au contact se voit sous le voile le plus court', () => {
    expect([1, 2].map((x) => vu(1, x))).toEqual([true, false]);
  });
});

describe('smokeZone — emprise d\'un nuage de Souffle (Fumée)', () => {
  it('disque de Chebyshev `radius` autour du centre', () => {
    const z = smokeZone({ x: 0, y: 5 }, { x: 5, y: 5 }, 1, true);
    // 3×3 autour de (5,5) = 9 cases ; le trajet 0,5→5,5 (cases 1..4) en ajoute 4 hors disque
    expect(z).toContainEqual({ x: 5, y: 5 });
    expect(z).toContainEqual({ x: 4, y: 4 });
    expect(z).toContainEqual({ x: 6, y: 6 });
    expect(z.filter((t) => t.y === 5 && t.x >= 4 && t.x <= 6).length).toBe(3); // ligne centrale du disque
  });
  it('inclut le trajet tireur→centre mais PAS la case source', () => {
    const z = smokeZone({ x: 0, y: 0 }, { x: 5, y: 0 }, 0, true);
    expect(z).toContainEqual({ x: 3, y: 0 }); // trajet
    expect(z).toContainEqual({ x: 5, y: 0 }); // centre (radius 0)
    expect(z).not.toContainEqual({ x: 0, y: 0 }); // la créature souffle DEPUIS sa case (non enfumée)
  });
  it('sans trajet, le disque seul s’enfume : CRB 115 l.48', () => {
    const z = smokeZone({ x: 0, y: 0 }, { x: 5, y: 0 }, 1, false);
    expect(z).toContainEqual({ x: 4, y: 0 });
    expect(z).not.toContainEqual({ x: 3, y: 0 });
  });
  it('souffle à bout portant : la case source reste hors fumée même DANS le disque (immunité)', () => {
    // attaquant en (4,5) adjacent à la cible (5,5), rayon 2 → la source est dans le disque
    const z = smokeZone({ x: 4, y: 5 }, { x: 5, y: 5 }, 2, true);
    expect(z).toContainEqual({ x: 5, y: 5 }); // cible enfumée
    expect(z).not.toContainEqual({ x: 4, y: 5 }); // la créature ne s'aveugle pas (immunisée à son propre Souffle)
  });
  it('souffle sur un étage → cases stampées `z` (#805)', () => {
    const z = smokeZone({ x: 0, y: 5, z: 1 } as never, { x: 5, y: 5, z: 1 } as never, 1, true);
    expect(z).toContainEqual({ x: 5, y: 5, z: 1 });
  });
});

describe('lineOfSightCover — fumée Z-AWARE (#805)', () => {
  it('une fumée à l’étage 1 ne bloque PAS un tir au sol (étage 0)', () => {
    const s = scene(6, 6);
    const smoke = smokeZone({ x: 3, y: 0, z: 1 } as never, { x: 3, y: 5, z: 1 } as never, 0, true); // étage 1, sur le trajet
    expect(lineOfSightCover(s, { x: 0, y: 5 }, { x: 5, y: 5 }, [], { fumee: smoke }, CAT).blocked).toBe(false);
  });
  it('une fumée au sol (étage 0) bloque bien un tir au sol (non-régression)', () => {
    const s = scene(6, 6);
    const smoke = smokeZone({ x: 3, y: 0 }, { x: 3, y: 5 }, 0, true); // sur le trajet du tir, même étage
    expect(lineOfSightCover(s, { x: 0, y: 5 }, { x: 5, y: 5 }, [], { fumee: smoke }, CAT).blocked).toBe(true);
  });
});

/**
 * COUVERT D'ARÊTE (`AA 76 l.15`) — la Pénalité de Couvert d'une Structure EST la Difficulté par défaut
 * d'un assaillant qui tire sur qui s'y abrite. La situation où le tir atteint une cible qu'une arête
 * INTACTE abrite est le contournement d'EXTRÉMITÉ (« jeter un œil au-delà de l'extrémité d'un mur »,
 * `wallOnSight`) — MÊME ÉTAGE. Le tir INTER-ÉTAGES n'en reçoit aucun : `couvertDArete` le refuse, et
 * son JSDoc dit pourquoi (aucune donnée ne porte le défenseur posté SUR une Structure).
 */
describe('couvert des STRUCTURES d’arête au tir (AA 76 l.15)', () => {
  /** Le tir d'un corps 1×1 sur un autre : la LdV et le couvert du trajet, puis celui des arêtes (`couvertDuTir`). */
  const tir = (s: Scene, f: Pt, t: Pt) => {
    const r = lineOfSightCover(s, f, t, [], undefined, CAT);
    return { blocked: r.blocked, cover: couvertDuTir(s, r.cover, { pos: f }, { pos: t }, CAT) };
  };
  /** Tireur en (0,0), cible en (2,2) : le dernier pas est DIAGONAL et un seul de ses deux
   *  contournements est muré → la vue passe par l'extrémité, et l'arête N de la cible l'abrite. */
  const from = { x: 0, y: 0 };
  const to = { x: 2, y: 2 };
  const abriteePar = (seg: Partial<WallSeg>, s: Scene = scene(4, 4)): Scene =>
    ({ ...s, walls: [{ x: 2, y: 2, side: 'N', ...seg } as WallSeg] });

  it('la vue PASSE par l’extrémité (sinon il n’y aurait pas de couvert à donner)', () => {
    expect(tir(abriteePar({ structure: 'mur-de-chateau' }), from, to).blocked).toBe(false);
  });

  it('mur de château (Très Difficile) → couverture TOTALE', () => {
    const r = tir(abriteePar({ structure: 'mur-de-chateau' }), from, to);
    expect(r).toEqual({ blocked: false, cover: 'totale' });
  });

  it('clôture en clayonnage (Intermédiaire) → AUCUN couvert : le canon lui donne +0', () => {
    expect(tir(abriteePar({ structure: 'cloture-en-clayonnage' }), from, to).cover).toBe('none');
  });

  it('Structure ADE II (table sans colonne de Couvert, ADE II 29 l.173-179) → aucun couvert supposé', () => {
    expect(tir(abriteePar({ structure: 'mur-en-pierre' }), from, to).cover).toBe('none');
  });

  it('Structure dont la colonne d’AA est N/A (Solide porte en bois, AA 76 l.41) → aucun couvert', () => {
    expect(tir(abriteePar({ structure: 'solide-porte-en-bois' }), from, to).cover).toBe('none');
  });

  it('arête SANS structure → aucun couvert : le couvert est une propriété de la Structure', () => {
    expect(tir(abriteePar({}), from, to).cover).toBe('none');
  });

  it('arête ABATTUE → 0 couvert (AA 77 l.35, Effondrement)', () => {
    const s = abriteePar({ structure: 'mur-de-chateau' });
    const down = setStructureDown(s, 2, 2, 'N', 0, true);
    expect(tir(down, from, to).cover).toBe('none');
  });

  it('FENÊTRE : un cran de moins — mur à ossature en bois (Complexe, imparfaite) descend à aucun couvert', () => {
    const nue = abriteePar({ structure: 'mur-a-ossature-en-bois' });
    expect(tir(nue, from, to).cover).toBe('imparfaite');
    const fenetree = abriteePar({ structure: 'mur-a-ossature-en-bois', window: true });
    expect(tir(fenetree, from, to).cover).toBe('none');
  });

  it('FENÊTRE sur un mur de château : totale → moyenne, la croisée ne l’efface pas', () => {
    expect(tir(abriteePar({ structure: 'mur-de-chateau', window: true }), from, to).cover).toBe('moyenne');
  });

  it('tir INTER-ÉTAGES → AUCUN couvert d’arête, même contre un mur de château', () => {
    const s = scene(4, 4);
    const perchee = { ...s, layers: [...s.layers, { z: 1, tiles: s.layers[0].tiles }], walls: [{ x: 2, y: 2, side: 'N', z: 1, structure: 'mur-de-chateau' } as WallSeg] } as Scene;
    const haut = { x: 2, y: 2, z: 1 };
    expect(couvertDArete(perchee, { pos: from }, { pos: haut }, cranDeCouvertEnMoins, CAT)).toBe('none');
    expect(tir(perchee, from, haut)).toEqual({ blocked: false, cover: 'none' });
  });

  it('l’arête qui abrite est celle du côté du TIREUR : la même arête ne couvre pas un tir venu d’en face', () => {
    const s = abriteePar({ structure: 'mur-de-chateau' });
    // Depuis le SUD-est, l'arête N de (2,2) ne regarde plus le tireur → elle n'abrite pas.
    expect(tir(s, { x: 0, y: 3 }, to).cover).toBe('none');
  });

  it('même étage, les DEUX arêtes du coin intactes → il n’y a plus d’extrémité à contourner : vue BLOQUÉE', () => {
    const s: Scene = { ...scene(4, 4), walls: [
      { x: 2, y: 2, side: 'N', structure: 'mur-de-chateau' } as WallSeg,
      { x: 1, y: 2, side: 'E', structure: 'mur-de-chateau' } as WallSeg,
    ] };
    expect(tir(s, from, to).blocked).toBe(true);
  });

  /** Deux arêtes abritantes ne se rencontrent PAS au tir (l'`it` ci-dessus le montre :
   *  intactes toutes deux, elles bloquent le coin). La fusion se contracte donc sur `couvertDArete`
   *  lui-même, seule porte de la règle. */
  it('deux arêtes abritantes : le plus protecteur des deux l’emporte (fusion `couvertLePlusProtecteur`)', () => {
    const s: Scene = { ...scene(4, 4), walls: [
      { x: 2, y: 2, side: 'N', structure: 'cloture-en-clayonnage' } as WallSeg,
      { x: 1, y: 2, side: 'E', structure: 'mur-a-ossature-en-bois' } as WallSeg,
    ] };
    expect(couvertDArete(s, { pos: from }, { pos: to }, cranDeCouvertEnMoins, CAT)).toBe('imparfaite');
  });
});

describe('planchers qui séparent des couches', () => {
  it('seuls comptent les planchers qui ont un dessous : le relief d’une scène à une couche n’en est pas un', () => {
    const relief = paintHeight(emptyScene('relief', 3, 1, CAT), { x: 1, y: 0 }, 2, 1);
    expect(grilleDesPlanchers(relief, CAT).hauteurs.filter((hs) => hs !== undefined)).toEqual([]);
    const rez = emptyScene('balcon', 3, 1, CAT);
    const balcon = paintHeight(paintTiles(addLayer(rez, 1, CAT), { x: 1, y: 0 }, tileAt(rez, 1, 0, 0, CAT), 1, 1), { x: 1, y: 0 }, 2, 1, 1);
    expect(grilleDesPlanchers(balcon, CAT).hauteurs).toEqual([undefined, [2], undefined]);
  });
});

describe('un décor couvre et cache à son étage', () => {
  const cat = catalogueDeTest({ ...LIVRE_DE_SCENE, 'props.json': [{ ...decorBoiteDeTest('statue'), opaque: true }, { ...decorBoiteDeTest('tonneau'), cover: 'moyenne' }] });
  const vues = (decor: string, z: number) => {
    const rez = emptyScene('deux-etages', 7, 1, cat);
    const s: Scene = { ...addLayer(rez, 1, cat), entities: [{ id: 'd', kind: 'prop', pos: { x: 3, y: 0 }, z, decor: { id: decor } }] };
    const deuxEtages: Scene = { ...s, layers: [s.layers[0], { ...s.layers[0], z: 1, height: new Array(7).fill(METRES_PER_LEVEL) }] };
    return [0, 1].map((etage) => lineOfSightCover(deuxEtages, { x: 0, y: 0, z: etage }, { x: 6, y: 0, z: etage }, [], undefined, cat));
  };
  const degage = { blocked: false, cover: 'none' }, bouche = { blocked: true, cover: 'totale' }, abrite = { blocked: false, cover: 'moyenne' };

  it.each([
    ['statue', 0, [bouche, degage]], ['statue', 1, [degage, bouche]],
    ['tonneau', 0, [abrite, degage]], ['tonneau', 1, [degage, abrite]],
  ])('%s à l’étage %i', (decor, z, attendu) => {
    expect(vues(decor, z)).toEqual(attendu);
  });
});
