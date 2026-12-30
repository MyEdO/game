/** Les lots d'un atelier, dessinés pièce à pièce. MyEdO/game#8032 */
import { describe, expect, it } from 'vitest';
import { atelierDeBati, flush, type PieceDeBati } from './atelier';
import { leverLesPieces } from './etager';

const ORIGINE = { x: 0, z: 0 };
const poteaux = () => {
  const a = atelierDeBati();
  for (const [i, mat] of ['oak', 'iron', 'street', 'linge', 'oak'].entries()) {
    a.rattacher(`m${i}`, null, 'masse');
    a.box(i, 1, 0, 0.3, 2, 0.3, mat, 0x806040);
  }
  a.pieces[1].usure = { suie: 1, mousse: 0, delabrement: 1, h: 2 };
  return a.pieces;
};
/** Les `pieces` une à une, chacune vidée dès que la suivante est demandée. */
function* videes(pieces: Iterable<PieceDeBati>) {
  for (const p of pieces) {
    yield p;
    for (const f of p.faces) f.pts.length = f.uv.length = 0;
    p.faces.length = 0;
  }
}

describe('flush', () => {
  it('ne garde aucune pièce lue : le dessin d’un îlot tient dans la mémoire d’un fil', () => {
    const lots = flush(poteaux(), ORIGINE);
    expect(lots.map((l) => [l.mat, l.positions.length / 3, !!l.usures])).toEqual([['oak', 40, false], ['iron', 20, true], ['street', 20, false], ['linge', 20, false]]);
    expect(flush(videes(poteaux()), ORIGINE)).toEqual(lots);
  });
});

describe('leverLesPieces', () => {
  it('ne finit une pièce qu’à sa lecture', () => {
    const finies: string[] = [], altitude = { a: () => 0, rue: () => 0, etendue: { x0: 0, y0: 0, x1: 0, y1: 0 }, maisons: [], deLEmprise: () => 1 } as unknown as Parameters<typeof leverLesPieces>[2];
    const levees = leverLesPieces(poteaux(), (p) => { finies.push(p.emprise); return p; }, altitude, { emprises: [] } as unknown as Parameters<typeof leverLesPieces>[3]);
    levees.next();
    expect(finies).toEqual(['m0']);
    levees.next();
    expect(finies).toEqual(['m0', 'm1']);
  });
});
