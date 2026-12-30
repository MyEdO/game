import { Box3, BoxGeometry, BufferAttribute, IcosahedronGeometry, Vector3 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { describe, expect, it } from 'vitest';
import { massesSousLesRameaux, RAMEAUX, rameauxDe } from './feuillages';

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

describe('massesSousLesRameaux', () => {
  it('retire chaque masse sous ses rameaux, sans jamais la retourner', () => {
    const boules = [[0, 4], [6, 0.5]].map(([x, r]) => new IcosahedronGeometry(r, 2).translate(x, 0, 0)), masses = massesSousLesRameaux(mergeGeometries(boules), 'feuillage');
    const p = masses.getAttribute('position') as BufferAttribute, un = boules[0].getAttribute('position').count;
    const boite = (de: number, a: number) => new Box3().setFromPoints(Array.from({ length: a - de }, (_, i) => new Vector3().fromBufferAttribute(p, de + i)));
    expect(boite(0, un).max.y).toBeLessThan(4);
    expect(boite(0, un).max.y).toBeGreaterThan(1);
    expect(boite(un, p.count).getSize(new Vector3()).length()).toBeCloseTo(0, 5);
    expect(boite(un, p.count).min.x).toBeCloseTo(6, 5);
  });
});
