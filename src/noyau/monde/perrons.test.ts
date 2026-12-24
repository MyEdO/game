import { describe, expect, it } from 'vitest';
import { perronsDe, type Seuil } from './perrons';
import { surLesSolsBatis } from './terrasses';

/** La rue monte d'un mètre pour dix vers l'est ; la façade court le long de z = 0, la rue devant elle. */
const rue = ({ x }: { x: number }) => x / 10;
const seuil = (x: number, haut: number): Seuil => ({ x, z: 0, nx: 0, nz: 1, largeur: 1, niveau: x / 10 + haut });
const dansLaFacade = ({ y }: { y: number }) => y < 0;

describe('perronsDe', () => {
  it('pose un palier de plain-pied avec le seuil et une volée qui rejoint la rue, vers le côté où elle monte', () => {
    const porte = seuil(20, 1), { sols, servis } = perronsDe([porte], rue, dansLaFacade), a = surLesSolsBatis(sols);
    expect(servis.has(porte)).toBe(true);
    expect([a({ x: 20, y: 0.5 })?.altitude(20, 0.5), sols.every((s) => s.marches)]).toEqual([3, true]);
    const pied = Math.max(...sols.flatMap((s) => s.contour.map((p) => p.x)));
    expect(pied, 'la volée la plus courte').toBeGreaterThan(21);
    expect(a({ x: pied - 0.01, y: 0.5 })!.altitude(pied - 0.01, 0.5)).toBeCloseTo(rue({ x: pied }), 1);
  });

  it('n’en pose pas à une porte que la rue rejoint, ni à celle où passe une charrette', () => {
    expect(perronsDe([seuil(20, 0.2), seuil(40, -1), { ...seuil(60, 1), largeur: 2.4 }], rue, dansLaFacade)).toEqual({ sols: [], servis: new Set() });
  });

  it('passe de l’autre côté quand une maison ou une porte voisine barre le premier, et renonce entre les deux', () => {
    const versLOuest = (contours: ReturnType<typeof perronsDe>['sols']) => Math.min(...contours.flatMap((s) => s.contour.map((p) => p.x))) < 19;
    const barree = (p: { x: number; y: number }) => p.y < 0 || p.x > 22;
    expect(versLOuest(perronsDe([seuil(20, 1)], rue, barree).sols)).toBe(true);
    expect(versLOuest(perronsDe([seuil(20, 1), seuil(22, 0)], rue, dansLaFacade).sols)).toBe(true);
    expect(perronsDe([seuil(20, 1)], rue, (p) => barree(p) || p.x < 18).sols).toEqual([]);
  });
});
