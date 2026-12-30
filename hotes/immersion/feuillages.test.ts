import { BoxGeometry, IcosahedronGeometry, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { RAMEAUX, rameauxDe } from './feuillages';

describe('rameauxDe', () => {
  const triangles = (g: ReturnType<typeof rameauxDe>) => g.getAttribute('position').count / 3;

  it('couvre la surface d’un houppier, moins de rameaux quand ils grossissent', () => {
    const houppier = new IcosahedronGeometry(4, 2), fins = triangles(rameauxDe(houppier, 'feuillage')), gros = triangles(rameauxDe(houppier, 'feuillage', 2));
    const cote = RAMEAUX.coteM * 2, aire = 4 * Math.PI * 16;
    expect(fins / 2).toBeGreaterThan(0.9 * RAMEAUX.couvert * aire / cote ** 2);
    expect(fins / gros).toBeCloseTo(4, 0);
  });

  it('serre les rameaux d’un conifère plus court que ceux d’un feuillu', () => {
    const cone = new IcosahedronGeometry(1, 2);
    expect(triangles(rameauxDe(cone, 'aiguilles')) / triangles(rameauxDe(cone, 'feuillage'))).toBeCloseTo(4, 0);
  });

  it('tient ses rameaux contre le houppier', () => {
    const p = rameauxDe(new BoxGeometry(2, 2, 2).toNonIndexed(), 'feuillage').getAttribute('position'), v = new Vector3();
    const plusLoin = Math.max(...Array.from({ length: p.count }, (_, i) => v.fromBufferAttribute(p, i).length()));
    expect(plusLoin).toBeLessThan(Math.sqrt(3) + 2 * RAMEAUX.coteM * Math.sqrt(Math.sqrt(3)));
  });
});
