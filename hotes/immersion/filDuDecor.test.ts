import { BoxGeometry, BufferAttribute, BufferGeometry, CylinderGeometry, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import { estSansMotif, geometrieAuFil } from './filDuDecor';

/** Par triangle, ses arêtes : leur direction et le déplacement du motif qui va avec. */
const aretes = (g: BufferGeometry) => {
  const p = g.getAttribute('position'), uv = g.getAttribute('uv'), i = g.index!.array;
  return Array.from({ length: i.length }, (_, k) => {
    const a = i[k], b = i[k % 3 === 2 ? k - 2 : k + 1];
    return { trajet: new Vector3().fromBufferAttribute(p, b).sub(new Vector3().fromBufferAttribute(p, a)), u: uv.getX(b) - uv.getX(a), v: uv.getY(b) - uv.getY(a) };
  });
};
const penchee = new Quaternion().setFromAxisAngle(new Vector3(1, 0.4, 0.2).normalize(), 0.9);

describe('le fil d’un décor (`geometrieAuFil`)', () => {
  it('le motif court le long de la pièce, debout ou penchée, un mètre pour un motif', () => {
    for (const g of [new BoxGeometry(0.06, 1.2, 0.05), new BoxGeometry(0.06, 1.2, 0.05).applyQuaternion(penchee)]) {
      const long = aretes(geometrieAuFil(g)).filter(({ trajet }) => trajet.length() > 1.19 && trajet.length() < 1.2001);
      expect(long.length).toBeGreaterThan(0);
      for (const { u, v } of long) expect([Math.abs(u), Math.abs(v)].map((x) => +x.toFixed(4))).toEqual([2.4, 0]);
    }
  });

  it('aucune face ne l’étire de plus de la diagonale d’un carré, un fût rond compris', () => {
    for (const { trajet, u, v } of aretes(geometrieAuFil(new CylinderGeometry(0.2, 0.2, 1, 24, 1, true))))
      expect(Math.hypot(u, v) / 2 / trajet.length()).toBeGreaterThan(Math.SQRT1_2 - 1e-3);
  });

  it('deux pièces voisines du même maillage prennent chacune sa place du motif', () => {
    const une = new BoxGeometry(1, 0.1, 0.02), autre = new BoxGeometry(1, 0.1, 0.02).translate(0, 0.2, 0);
    const deux = new BufferGeometry();
    for (const nom of ['position', 'normal'] as const) deux.setAttribute(nom, une.getAttribute(nom).clone());
    const joint = (nom: 'position' | 'normal') => Float32Array.from([...une.getAttribute(nom).array, ...autre.getAttribute(nom).array]);
    for (const nom of ['position', 'normal'] as const) deux.setAttribute(nom, new (une.getAttribute(nom).constructor as new (a: Float32Array, n: number) => ReturnType<BufferGeometry['getAttribute']>)(joint(nom), 3));
    deux.setIndex([...une.index!.array, ...[...autre.index!.array].map((i) => i + une.getAttribute('position').count)]);
    const g = geometrieAuFil(deux), uv = g.getAttribute('uv'), p = g.getAttribute('position');
    const minU = (haut: boolean) => Math.min(...Array.from({ length: p.count }, (_, i) => i).filter((i) => p.getY(i) > 0.12 === haut).map((i) => uv.getX(i)));
    expect(Math.abs(minU(true) - minU(false))).toBeGreaterThan(0.1);
  });

  it('garde à chaque sommet la teinte dont il est peint, lue d’entiers normalisés', () => {
    const g = new BoxGeometry(), p = g.getAttribute('position');
    g.setAttribute('color', new BufferAttribute(Uint8Array.from({ length: 3 * p.count }, (_, i) => (p.array[i] > 0 ? 255 : 0)), 3, true));
    const fil = geometrieAuFil(g), teintes = fil.getAttribute('color'), lieux = fil.getAttribute('position');
    expect(teintes.count).toBe(lieux.count);
    for (let i = 0; i < lieux.count; i++) expect([teintes.getX(i), teintes.getY(i), teintes.getZ(i)]).toEqual([lieux.getX(i), lieux.getY(i), lieux.getZ(i)].map((v) => +(v > 0)));
  });

  it('des UV toutes au même point ne disent pas de motif', () => {
    const boite = new BoxGeometry(), sans = new BoxGeometry(), point = new BoxGeometry();
    sans.deleteAttribute('uv');
    point.setAttribute('uv', new BufferAttribute(new Float32Array(2 * point.getAttribute('position').count).fill(1), 2));
    expect([boite, sans, point].map(estSansMotif)).toEqual([false, true, true]);
  });

  it('une même géométrie se déroule une fois', () => {
    const g = new BoxGeometry();
    g.deleteAttribute('uv');
    expect(geometrieAuFil(g)).toBe(geometrieAuFil(g));
  });
});
