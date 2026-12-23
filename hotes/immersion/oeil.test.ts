import { Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { glisserLePas, hauteurDeLOeil, poseDeLaVue, type VueDeLOeil } from './oeil';

/** Une couche de 3 × 2 cases : le sol monte d'un mètre par colonne. */
const hauteurs = [{ z: 0, rangees: [[0, 1, 2], [0, 1, 2]] }];

describe('hauteur de l’œil', () => {
  it('lit le sol de la case qui contient le point continu, à la hauteur d’œil donnée', () => {
    const plateau = { oeilM: 1.66, oeilsSousPlafond: {} };
    expect(hauteurDeLOeil(hauteurs, plateau, 1.4, 0.6, 0)).toBeCloseTo(2.66);
    expect(hauteurDeLOeil(hauteurs, plateau, 1.6, 0.4, 0)).toBeCloseTo(3.66);
    expect(hauteurDeLOeil(hauteurs, plateau, 2.6, 0, 0), 'hors des cases de la couche').toBeNull();
  });

  it('prend l’œil abaissé sous le plafond de la case qui contient le point', () => {
    expect(hauteurDeLOeil(hauteurs, { oeilM: 1.7, oeilsSousPlafond: { '1,1,0': 0.9 } }, 0.8, 1.3, 0)).toBeCloseTo(1.9);
  });
});

describe('pose de la vue', () => {
  const vue = (lacet: number, tangage: number): VueDeLOeil => ({ nom: 'v', regard: 'immersion', case: { x: 35.4, y: 37.25 }, lacet, tangage });
  const avant = (v: VueDeLOeil) => new Vector3(0, 0, -1).applyEuler(poseDeLaVue(v, 2, 1.66).rotation);

  it('pose l’œil au point continu de la vue, en mètres, à la hauteur donnée', () => {
    expect(poseDeLaVue(vue(0, 0), 2, 3.1).position.toArray()).toEqual([70.8, 3.1, 74.5]);
  });

  it('regarde au compas de son lacet (0 au nord, 90 à l’est) et lève l’œil de son tangage', () => {
    expect(avant(vue(0, 0)).distanceTo(new Vector3(0, 0, -1))).toBeLessThan(1e-9);
    expect(avant(vue(90, 0)).distanceTo(new Vector3(1, 0, 0))).toBeLessThan(1e-9);
    const t = (30 * Math.PI) / 180;
    expect(avant(vue(180, 30)).distanceTo(new Vector3(0, Math.sin(t), Math.cos(t)))).toBeLessThan(1e-9);
  });
});

describe('le pas qui glisse', () => {
  /** Un mur de biais : le corps reste du côté où `x * nx + y * ny` est positif. */
  const lelong = (angle: number, dx: number, dy: number) => {
    const n = { x: Math.sin(angle), y: Math.cos(angle) }, p = { x: 0, y: 0 };
    for (let i = 0; i < 40; i++) glisserLePas(dx, dy, (x, y) => {
      if ((p.x + x) * n.x + (p.y + y) * n.y < 0) return false;
      p.x += x;
      p.y += y;
      return true;
    });
    return p;
  };

  it('longe un mur, droit ou de biais, vers où il allait', () => {
    for (const angle of [0, 0.26, -0.26, 0.78]) {
      const long = { x: Math.cos(angle), y: -Math.sin(angle) }, cap = angle + Math.PI / 4;
      const p = lelong(angle, 0.1 * Math.cos(cap), -0.1 * Math.sin(cap));
      expect(p.x * long.x + p.y * long.y, `mur à ${angle} rad`).toBeGreaterThan(1.5);
    }
  });

  it('s’arrête face au mur', () => {
    const p = lelong(0.26, -0.1 * Math.sin(0.26), -0.1 * Math.cos(0.26));
    expect(Math.hypot(p.x, p.y)).toBeLessThan(1e-9);
  });
});
