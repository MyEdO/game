import { BoxGeometry, SphereGeometry } from 'three';
import { describe, expect, it } from 'vitest';
import { ebaucheDe } from './ebauche';

describe('ebaucheDe', () => {
  it('réduit un modèle à peu de triangles, dans les mêmes sommets et la même boîte', async () => {
    const chene = new SphereGeometry(3, 64, 48), ebauche = (await ebaucheDe(chene))!;
    expect(ebauche.getIndex()!.count).toBeGreaterThan(0);
    expect(ebauche.getIndex()!.count).toBeLessThan(chene.getIndex()!.count / 8);
    expect(ebauche.getAttribute('position')).toBe(chene.getAttribute('position'));
    const [petit, grand] = [ebauche, chene].map((g) => {
      const p = g.getAttribute('position'), ys = Array.from(g.getIndex()!.array, (i) => p.getY(i));
      return Math.max(...ys) - Math.min(...ys);
    });
    expect(petit).toBeGreaterThan(0.75 * grand);
  });

  it('laisse tel quel un modèle déjà léger', async () => {
    expect(await ebaucheDe(new BoxGeometry(1, 1, 1))).toBeNull();
  });
});
