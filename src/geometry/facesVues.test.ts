import { describe, expect, it } from 'vitest';
import { facesVues, type FaceDressee, type SommetVu } from './facesVues';

/** Un carré de côté `c` en (x, y), à l'approche `t` au bord gauche et `t2` au bord droit. */
const carre = (x: number, y: number, c: number, t: number, t2 = t, corps = `${x},${y},${t}`): FaceDressee =>
  ({ sommets: [[x, y, t], [x + c, y, t2], [x + c, y + c, t2], [x, y + c, t]] as SommetVu[], corps });
const aire = (part: readonly (readonly [number, number])[]) => Math.abs(part.reduce((s, [x, y], i) => { const [u, v] = part[(i + 1) % part.length]; return s + x * v - u * y; }, 0) / 2);
const aires = (faces: FaceDressee[]) => { const vues = facesVues(faces); return faces.map((_, rang) => (vues.find((v) => v.rang === rang)?.parts ?? []).reduce((s, p) => s + aire(p), 0)); };
const longueur = (faces: FaceDressee[], rang: number) => (facesVues(faces).find((v) => v.rang === rang)?.traits ?? []).reduce((s, [[x, y], [u, v]]) => s + Math.hypot(u - x, v - y), 0);

describe('ce qui se voit de faces dressées (`facesVues`) (MyEdO/game#5217)', () => {
  it('montre entière une face que rien ne cache, et tait celle qu’une autre cache toute, quel que soit leur ordre', () => {
    const [devant, derriere] = [carre(0, 0, 40, 5), carre(10, 10, 20, 1)];
    expect(aires([devant, derriere])).toEqual([1600, 0]);
    expect(aires([derriere, devant])).toEqual([0, 1600]);
  });

  it('ôte à une face ce qu’une plus proche en couvre, et à ses côtés aussi', () => {
    const faces = [carre(0, 0, 40, 1), carre(20, 20, 40, 5)];
    expect(aires(faces)[0]).toBeCloseTo(1200, 3);
    expect(aires(faces)[1]).toBeCloseTo(1600, 3);
    expect(longueur(faces, 0)).toBeCloseTo(120, 0);
  });

  it('coupe deux faces qui se traversent où elles se croisent', () => {
    const [penchee, droite] = aires([carre(0, 0, 40, 0, 4), carre(0, 0, 40, 2, 2, 'droite')]);
    expect(penchee).toBeCloseTo(800, -1);
    expect(droite).toBeCloseTo(800, -1);
  });

  it('ne trace pas le côté que deux faces d’un même corps partagent', () => {
    const deux = (corps: string) => [carre(0, 0, 20, 1, 1, 'mur'), carre(20, 0, 20, 1, 1, corps)];
    expect(longueur(deux('mur'), 0)).toBeCloseTo(60, 0);
    expect(longueur(deux('autre'), 0)).toBeCloseTo(80, 0);
  });
});
