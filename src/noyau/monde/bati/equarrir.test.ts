/** Le bois équarri à la hache d'une maison délabrée. MyEdO/game#7949 */
import { describe, expect, it } from 'vitest';
import { atelierDeBati, type PieceDeBati, type PointDeBati } from './atelier';
import { equarrir } from './equarrir';

const piece = (long: number, epais: number, matiere = 'oak') => {
  const a = atelierDeBati();
  a.box(0, long / 2, 0, epais, long, epais, matiere, 0xffffff);
  return a.pieces[0];
};
const ecarts = (points: readonly PointDeBati[], epais: number) => points.map(([x, , z]) => Math.max(Math.abs(Math.abs(x) - epais / 2), Math.abs(Math.abs(z) - epais / 2)));
/** Le nombre d'arêtes de `p` qu'une seule de ses faces porte. */
const aretesNues = (p: PieceDeBati) => {
  const cle = (q: PointDeBati) => q.map((c) => Math.round(1e6 * c)).join(' '), comptes = new Map<string, number>();
  for (const { pts } of p.faces) pts.forEach((q, i) => {
    const arete = [cle(q), cle(pts[(i + 1) % pts.length])].sort().join('|');
    comptes.set(arete, (comptes.get(arete) ?? 0) + 1);
  });
  return [...comptes.values()].filter((n) => n === 1).length;
};

describe('equarrir', () => {
  it('gauchit une longue pièce de bois par tronçons jointifs, sans l’amincir de plus d’un doigt', () => {
    const poteau = piece(3, 0.2), taille = equarrir(poteau), points = taille.faces.flatMap((f) => f.pts);
    expect(taille.faces.length).toBeGreaterThan(poteau.faces.length);
    expect(Math.max(...ecarts(points, 0.2))).toBeGreaterThan(0.004);
    expect(Math.max(...ecarts(points, 0.2))).toBeLessThan(0.03);
    // Aucune fente entre deux tronçons ni entre deux faces : seul le dessous, que la boîte n'a pas, garde ses quatre arêtes nues.
    expect(aretesNues(poteau)).toBe(4);
    expect(aretesNues(taille)).toBe(4);
  });

  it('laisse telles une pièce courte, une planche mince et une pierre', () => {
    for (const p of [piece(0.6, 0.2), piece(3, 0.04), piece(3, 0.2, 'stone')]) expect(equarrir(p)).toBe(p);
  });
});
