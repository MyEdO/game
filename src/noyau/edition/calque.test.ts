/**
 * Le calque de référence d'un plan (#3508, #5630) : son plan, la hauteur la plus fréquente de sa couche ; neuf, l'image
 * entière dans le cadre du repère de son plan (`REPERES_DU_CALQUE`), la couche d'une scène ou la carte du monde ; calé
 * dans ce repère, isotrope ; les calques que l'hôte garde, relus seulement du format courant.
 */
import { describe, expect, it } from 'vitest';
import { addLayer } from '../sceneEdit/terrain';
import { CADRE, UNITES_DU_PLAN_DE_CARTE } from '../routesDuPlan';
import type { CalibProgress } from './calage';
import {
  caler,
  calqueNeuf,
  calquesAStocker,
  calquesLus,
  coinsDuCalque,
  planDuCalque,
  repereDu,
  SANS_CALQUE,
  type CalqueDeReference,
  type EmplacementDuCalque,
} from './calque';
import { emptyScene } from '../monde/sceneNeuve';

/** Le calque neuf d'une image de `largeur` × `hauteur` pixels à l'emplacement `e` d'un projet aux scènes `scenes`. */
const neuf = (e: EmplacementDuCalque, largeur: number, hauteur: number, scenes = [emptyScene('calque', 10, 4)]) => {
  const repere = repereDu(e);
  return calqueNeuf(repere.cadre(scenes, e)!, repere.origine, largeur, hauteur);
};

/** Le calque `c` calé à l'emplacement `e` par les appuis `appuis` du pointeur, du premier point de l'image au second nœud. */
const cale = (e: EmplacementDuCalque, c: CalqueDeReference, appuis: { x: number; y: number }[]) => {
  let calage: CalibProgress = { step: 'image1' };
  let calque = c;
  for (const f of appuis) {
    const pas = caler(calage, calque, repereDu(e), f);
    calage = pas.progress;
    if (pas.transform) calque = { ...calque, calage: pas.transform };
  }
  return calque;
};

describe('le calque de référence', () => {
  it('son plan est la hauteur la plus fréquente de sa couche, la plus basse à égalité', () => {
    const scene = addLayer(emptyScene('calque', 4, 2), 1);
    const etage = scene.layers.find((l) => l.z === 1)!;
    const etagee = { ...scene, layers: [scene.layers[0], { ...etage, height: [4, 4, 4, 0, 0, 2, 4, 0] }] };
    expect([planDuCalque(etagee, 0), planDuCalque(etagee, 1)]).toEqual([0, 4]);
    const egalite = { ...scene, layers: [scene.layers[0], { ...etage, height: [3, 3, 1, 1, 5, 6, 7, 8] }] };
    expect(planDuCalque(egalite, 1)).toBe(1);
  });

  it('neuf sur une couche, l’image entière sur sa scène, son coin haut-gauche au coin de la case 0, 0, sans déformation', () => {
    expect(coinsDuCalque(neuf({ sur: 'scene', sceneId: 'calque', z: 0 }, 200, 100))).toEqual([
      { x: -0.5, y: -0.5 }, { x: 7.5, y: -0.5 }, { x: 7.5, y: 3.5 }, { x: -0.5, y: 3.5 },
    ]);
  });

  it('neuf sur la carte du monde, l’image entière dans son cadre, son coin haut-gauche au coin du cadre, sans déformation', () => {
    expect(CADRE).toEqual({ w: 100, h: 64 });
    expect(coinsDuCalque(neuf({ sur: 'carte' }, 200, 100))).toEqual([{ x: 0, y: 0 }, { x: 100, y: 0 }, { x: 100, y: 50 }, { x: 0, y: 50 }]);
    expect(coinsDuCalque(neuf({ sur: 'carte' }, 100, 100)), 'une image carrée, carrée dans le cadre').toEqual([{ x: 0, y: 0 }, { x: 64, y: 0 }, { x: 64, y: 64 }, { x: 0, y: 64 }]);
  });

  it('calé sur la carte, chaque point de l’image sur le point du pointeur qu’on a cliqué, porté au cadre : un carré de l’image reste carré', () => {
    const carte: EmplacementDuCalque = { sur: 'carte' };
    const c = neuf(carte, 100, 100);
    /** Le point du pointeur (`UNITES_DU_PLAN_DE_CARTE` sur chaque axe du cadre) qui désigne le point `p` du cadre. */
    const auPointeur = (p: { x: number; y: number }) => ({ x: (p.x * UNITES_DU_PLAN_DE_CARTE) / CADRE.w, y: (p.y * UNITES_DU_PLAN_DE_CARTE) / CADRE.h });
    const pixel = (px: number, py: number) => auPointeur({ x: (px * 64) / 100, y: (py * 64) / 100 });
    const calee = cale(carte, c, [pixel(0, 0), { x: 10, y: 10 }, pixel(100, 0), { x: 50, y: 10 }]);
    const [hg, hd, bd, bg] = coinsDuCalque(calee);
    expect(hg, 'le pixel 0, 0 sur le point cliqué, sans nœud de grille').toEqual({ x: 10, y: 6.4 });
    expect(hd.x - hg.x, 'cent pixels sur la largeur cliquée, au cadre').toBeCloseTo(40);
    expect(bd.x - hd.x, 'droit').toBe(0);
    expect(bg.y - hg.y, 'aussi haut que large dans le cadre').toBeCloseTo(hd.x - hg.x);
  });

  it('calé sur une couche, le point cliqué va au coin de case le plus proche', () => {
    const couche: EmplacementDuCalque = { sur: 'scene', sceneId: 'calque', z: 0 };
    const c = neuf(couche, 100, 100);
    const calee = cale(couche, c, [{ x: -0.5, y: -0.5 }, { x: 2.2, y: 3.1 }, { x: 3.5, y: -0.5 }, { x: 7.3, y: 3.2 }]);
    const [hg] = coinsDuCalque(calee);
    expect([hg.x, hg.y].map((v) => Math.round(v * 1e9) / 1e9), 'le pixel 0, 0 sur le nœud 2,5 · 3,5').toEqual([2.5, 3.5]);
  });

  it('les calques gardés, des scènes et de la carte, se relisent du format courant seulement, entiers', () => {
    const calques = { scenes: { scene: { 1: neuf({ sur: 'scene', sceneId: 'calque', z: 0 }, 200, 100) } }, carte: neuf({ sur: 'carte' }, 200, 100) };
    const gardes = JSON.parse(JSON.stringify(calquesAStocker(calques)));
    expect(calquesLus(gardes)).toEqual(calques);
    expect(calquesLus(JSON.parse(JSON.stringify(calquesAStocker(SANS_CALQUE))))).toEqual(SANS_CALQUE);
    expect(calquesLus({ ...gardes, version: 'ancien' })).toBeNull();
    expect(calquesLus({ version: gardes.version, calques: gardes.scenes }), 'la forme d’avant la carte').toBeNull();
    expect(calquesLus({ ...gardes, scenes: { scene: { haut: calques.scenes.scene[1] } } }), 'une couche qui n’est pas un entier').toBeNull();
    expect(calquesLus({ ...gardes, carte: { ...calques.carte, opacite: 2 } })).toBeNull();
  });
});
