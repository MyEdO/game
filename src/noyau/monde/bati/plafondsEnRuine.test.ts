import { describe, expect, it } from 'vitest';
import { carreDeLaDistanceAuSegment, dansLeContour } from '../../../geometry/contour';
import { atelierDeBati } from './atelier';
import { soliver } from './plafondsEnRuine';

describe('les solives d’un plancher', () => {
  it('posent sur chant et s’arrêtent en deçà du nu extérieur de leurs murs, droits ou de biais', () => {
    const plans = { droit: [[0, 0], [9, 0], [9, 6], [0, 6]], biais: [[0, 0], [9, 0], [7, 5], [1, 8]] };
    for (const [nom, plan] of Object.entries(plans)) {
      const atelier = atelierDeBati(), contour = plan.map(([x, y]) => ({ x, y }));
      atelier.rattacher('logis', null, 'masse');
      soliver(atelier, contour, 3, []);
      const cotes = atelier.pieces.flatMap((p) => p.faces.flatMap((f) => f.pts.map(([, y]) => y)));
      expect(Math.max(...cotes) - Math.min(...cotes), nom).toBeCloseTo(0.15);
      const points = atelier.pieces.flatMap((p) => p.faces.flatMap((f) => f.pts.map(([x, , z]) => ({ x, y: z }))));
      expect(points.length, nom).toBeGreaterThan(0);
      const jeux = points.map((p) => (dansLeContour(p, contour) ? 1 : -1) * Math.sqrt(Math.min(...contour.map((a, i) => carreDeLaDistanceAuSegment(p, a, contour[(i + 1) % contour.length])))));
      expect(Math.min(...jeux), nom).toBeGreaterThan(0.004);
    }
  });
});
