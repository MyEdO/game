import { describe, expect, it } from 'vitest';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { type Emprise } from '../scene';
import { EMPRISES_DU_TEMOIN } from './emprises.testkit';
import { partsDesCases, type PartsDesCases } from './partsDesCases';
import { passageDeLOeil } from './passagesDuCorps';
import { emptyScene } from '../sceneNeuve';

/** La taille de la part principale de la case (`x`, `y`) : `parCote²` hors de la boîte. */
const tailleDe = (r: PartsDesCases, x: number, y: number): number => {
  const [i, j] = [x - r.x0, y - r.y0];
  return i < 0 || j < 0 || i >= r.largeur || j >= r.hauteur ? r.parCote ** 2 : r.taille[j * r.largeur + i];
};

const carre = (x0: number, y0: number, x1: number, y1: number) => ({ contour: [{ x: x0, y: y0 }, { x: x1, y: y0 }, { x: x1, y: y1 }, { x: x0, y: y1 }] });

/** La taille de la part principale de chaque case de la fenêtre de 20 × 20 cases, rangée par rangée, rejouée par le
 *  raster de la sonde sur les emprises de son témoin (`EMPRISES_DU_TEMOIN`). */
const TAILLES_DU_TEMOIN = [
  64, 59, 44, 31, 17, 46, 64, 64, 32, 0, 0, 0, 0, 32, 56, 40, 59, 64, 64, 64,
  64, 16, 0, 0, 0, 0, 0, 0, 11, 0, 0, 0, 0, 16, 40, 0, 48, 64, 64, 64,
  64, 16, 0, 0, 0, 0, 0, 0, 9, 2, 0, 8, 24, 40, 15, 0, 48, 64, 64, 64,
  64, 35, 0, 1, 7, 3, 0, 0, 0, 23, 56, 64, 64, 56, 0, 0, 48, 64, 64, 64,
  64, 64, 21, 0, 0, 0, 0, 0, 0, 1, 17, 64, 64, 56, 0, 0, 48, 64, 64, 64,
  64, 64, 24, 0, 0, 0, 0, 0, 0, 0, 8, 57, 64, 56, 0, 0, 48, 64, 64, 64,
  64, 64, 21, 0, 0, 0, 0, 0, 0, 0, 0, 32, 64, 64, 36, 3, 55, 63, 19, 34,
  64, 42, 0, 0, 0, 0, 0, 0, 0, 0, 0, 32, 64, 64, 55, 0, 40, 64, 4, 0,
  64, 5, 0, 0, 0, 8, 0, 0, 3, 0, 0, 36, 64, 64, 26, 0, 39, 64, 14, 0,
  64, 14, 0, 9, 27, 27, 1, 2, 0, 0, 0, 62, 64, 55, 1, 0, 32, 64, 58, 13,
  37, 0, 0, 32, 40, 0, 0, 0, 0, 0, 6, 64, 64, 56, 0, 0, 9, 52, 64, 61,
  11, 0, 0, 21, 17, 0, 0, 0, 0, 0, 16, 64, 64, 56, 0, 0, 0, 32, 64, 64,
  39, 17, 1, 0, 0, 0, 0, 8, 0, 0, 36, 64, 64, 50, 0, 0, 0, 32, 64, 64,
  64, 64, 61, 18, 0, 0, 0, 3, 0, 8, 62, 64, 34, 1, 0, 0, 0, 18, 58, 64,
  64, 64, 64, 24, 0, 0, 0, 0, 0, 56, 64, 64, 16, 0, 0, 0, 0, 0, 2, 44,
  64, 64, 64, 29, 8, 8, 3, 2, 40, 61, 64, 64, 16, 0, 0, 0, 0, 0, 21, 63,
  64, 64, 64, 64, 64, 64, 44, 34, 64, 64, 64, 64, 16, 0, 0, 0, 0, 21, 63, 64,
  64, 64, 64, 64, 64, 64, 54, 48, 48, 51, 64, 64, 64, 64, 64, 64, 64, 64, 64, 64,
  64, 64, 64, 64, 64, 64, 3, 0, 0, 8, 64, 64, 64, 64, 64, 64, 64, 64, 64, 64,
  64, 64, 64, 64, 64, 64, 40, 9, 0, 8, 64, 64, 64, 64, 64, 64, 64, 64, 64, 64,
];

describe('partsDesCases', () => {
  it('rend le pas local de la sonde sur ses emprises', () => {
    const r = partsDesCases({ emprises: EMPRISES_DU_TEMOIN, metresPerTile: 2 });
    const tailles: number[] = [];
    let [marchables, nonMarchables] = [0, 0];
    for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) {
      tailles.push(tailleDe(r, x, y));
      if (Math.hypot(2 * x + 1 - 20, 2 * y + 1 - 20) >= 20) continue;
      if (tailleDe(r, x, y) >= 4) marchables++;
      else nonMarchables++;
    }
    expect(tailles).toEqual(TAILLES_DU_TEMOIN);
    expect({ marchables, nonMarchables, camera: tailleDe(r, 9, 14) }).toEqual({ marchables: 169, nonMarchables: 147, camera: 56 });
  });

  it('dilate une emprise du rayon de l’œil, sur 64 points par case calés sur ses coins', () => {
    const r = partsDesCases({ emprises: [carre(-0.5, -0.5, 0.5, 0.5)] });
    expect([tailleDe(r, 0, 0), tailleDe(r, 1, 0), tailleDe(r, 1, 1), tailleDe(r, 2, 0)]).toEqual([0, 56, 63, 64]);
  });

  it('garde la première des plus grandes composantes d’une case coupée, seule dans la part', () => {
    const r = partsDesCases({ emprises: [carre(-0.05, -2, 0.05, 2)] });
    const k = -r.y0 * r.largeur - r.x0;
    const ligne = (v: number) => Array.from({ length: 8 }, (_, u) => r.part[(-r.y0 * 8 + v) * r.largeur * 8 - r.x0 * 8 + u] === k);
    expect(tailleDe(r, 0, 0)).toBe(16);
    expect(ligne(3)).toEqual([true, true, false, false, false, false, false, false]);
  });

  it('retient le raster par liste d’emprises', () => {
    const scene = { emprises: [carre(0, 0, 2, 2)] };
    expect(partsDesCases(scene)).toBe(partsDesCases({ ...scene }));
  });
});

describe('passageDeLOeil', () => {
  const cat = catalogueDuProcessus();
  const maison = (id: string, x0: number): Emprise => ({ id, style: { id: 'maison' }, graine: 0, ...carre(x0, 0, x0 + 4, 4) });
  const scene = { ...emptyScene('essai', 12, 8, cat), metresPerTile: 1, emprises: [maison('boutique', 0), maison('reserve', 4)] };
  const porte = { id: 'rue', emprise: 'boutique', cote: 2, x: 2, z: 4, nx: 0, nz: -1, largeur: 1, hauteur: 2 };
  const passe = passageDeLOeil(scene, cat, 0, 1.7, [porte], () => false);

  it('laisse au plan de deux maisons réunies le mur qu’elles partagent, sans ouvrir leur porte fermée', () => {
    const [boutique, reserve, rue] = [{ x: 3, y: 2 }, { x: 5, y: 2 }, { x: 2, y: 5 }], murs = new Set(['boutique', 'reserve']);
    expect(passe(boutique, reserve)).toBe(false);
    expect(passe(boutique, reserve, { murs: new Set(['boutique']) })).toBe(false);
    expect(passe(boutique, reserve, { murs })).toBe(true);
    expect(passe({ x: 2, y: 3 }, rue, { murs })).toBe(false);
  });
});
