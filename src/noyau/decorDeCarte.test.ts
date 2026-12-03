import { describe, expect, it } from 'vitest';
import { DESSINS_DES_MOTIFS } from '../data/schemas/motifs';
import { DECOR_DU_PLAN_VIDE, decorDuPlan, semerLaZone, type ZoneSemee } from './decorDeCarte';
import { CADRE } from './worldMap';

/** Une forêt de sapins sur un losange du plan, de sommets haut (20, 10), droit (60, 40), bas (20, 70) et gauche (5, 40). */
const FORET: ZoneSemee = { id: 'foret', motif: 'vegetation/sapin', contour: [{ x: 20, y: 10 }, { x: 60, y: 40 }, { x: 20, y: 70 }, { x: 5, y: 40 }], graine: 1234 };
/** Le point `(x, y)` du plan est-il dans le losange de `FORET` : sous chacun de ses quatre côtés, en unités du plan ? */
const dansLeLosange = (x: number, y: number) => Math.abs(y - 40) / 30 + (x >= 20 ? (x - 20) / 40 : (20 - x) / 15) <= 1 + 1e-9;
/** Ce qu'une pose garde d'un motif à l'autre : sa position, son échelle, son miroir, le rang de sa variante. */
const tenue = (p: { x: number; y: number; symbole: string; echelle: number; miroir: boolean }) => ({ x: p.x, y: p.y, echelle: p.echelle, miroir: p.miroir, rang: p.symbole.split('/').pop() });

describe('le semis d’une zone du décor (`semerLaZone`)', () => {
  it('sème dans le contour des poses aux variantes du motif', () => {
    const poses = semerLaZone(FORET);
    expect(poses.length).toBeGreaterThan(10);
    for (const p of poses) {
      expect(p.symbole in DESSINS_DES_MOTIFS && p.symbole.startsWith('vegetation/sapin/'), p.symbole).toBe(true);
      expect(dansLeLosange(p.x * 100, p.y * 100), `${p.x * 100} ${p.y * 100}`).toBe(true);
    }
  });

  it('change de motif sans changer de graine : chaque pose garde sa position, son échelle, son miroir et le rang de sa variante', () => {
    const feuillus = semerLaZone({ ...FORET, motif: 'vegetation/feuillu' });
    expect(feuillus.map(tenue)).toEqual(semerLaZone(FORET).map(tenue));
    expect(feuillus.every((p) => p.symbole.startsWith('vegetation/feuillu/'))).toBe(true);
  });

  it('une autre graine sème autrement ; la même zone redonne le même semis', () => {
    expect(semerLaZone({ ...FORET, graine: 99 }).map(tenue)).not.toEqual(semerLaZone(FORET).map(tenue));
    expect(semerLaZone({ ...FORET })).toEqual(semerLaZone(FORET));
  });

  it('sème plus serré à une densité plus forte', () => {
    expect(semerLaZone({ ...FORET, densite: 40 }).length).toBeGreaterThan(semerLaZone(FORET).length * 2);
  });
});

describe('le décor sur le plan (`decorDuPlan`)', () => {
  it('compose un aplat par zone d’aplat, un tracé par tracé, aux attributs de leur motif, au cadre de la carte ; une pose posée au centre de sa position', () => {
    const decor = decorDuPlan({
      decor: {
        poses: [{ id: 'chene', motif: 'vegetation/feuillu', pos: { x: 50, y: 50 } }],
        zones: [{ id: 'lac', motif: 'eau/lac', contour: [{ x: 0, y: 0 }, { x: 10, y: 0 }, { x: 10, y: 10 }], graine: 1 }],
        traces: [{ id: 'riviere', motif: 'eau/riviere', points: [{ x: 0, y: 0 }, { x: 100, y: 100 }], largeur: 1.2 }],
      },
    });
    expect(decor.fragments).toEqual([
      `<path d="M5 3.2Q0 0 5 0Q10 0 10 3.2Q10 6.4 5 3.2Z" fill="var(--carte-eau-clair)" stroke="var(--carte-encre)" stroke-width="0.3" stroke-linejoin="round"/>`,
      `<path d="M0 0L${CADRE.w} ${CADRE.h}" fill="none" stroke="var(--carte-eau-sombre)" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.2"/>`,
    ]);
    expect(decor.poses).toEqual([{ x: 0.5, y: 0.5, symbole: expect.stringMatching(/^vegetation\/feuillu\/\d$/), echelle: 1, miroir: false }]);
  });

  it('range ses poses du haut vers le bas du plan, posées et semées ensemble ; sans décor, rien', () => {
    const { poses } = decorDuPlan({ decor: { poses: [{ id: 'p', motif: 'relief/colline', pos: { x: 30, y: 40 } }], zones: [FORET], traces: [] } });
    expect(poses.map((p) => p.y)).toEqual(poses.map((p) => p.y).sort((a, b) => a - b));
    expect(poses.filter((p) => p.symbole.startsWith('relief/colline/'))).toHaveLength(1);
    expect(decorDuPlan({})).toEqual(DECOR_DU_PLAN_VIDE);
  });
});
