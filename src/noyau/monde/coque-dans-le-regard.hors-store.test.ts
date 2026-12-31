import { describe, expect, it } from 'vitest';
import { catalogueDuBanc } from '../banc.testkit';
import { bassinDeLaCaraque } from '../planDeNavire.testkit';
import { losClear } from './lineOfSight';
import { heightAt, plancherPresent, tileAt } from './scene';
import { estDeLaCoque } from './terrain';

/** #5854 : un rayon qui passe dans le volume d'une coque, sous son premier pont, s'arrête ; au-dessus de lui, il passe. */
describe('la coque d’un navire posé arrête le regard sous son premier pont', () => {
  const cat = catalogueDuBanc();
  const scene = bassinDeLaCaraque('E', [], cat);
  const etages = (x: number, y: number) => scene.layers.map((l) => l.z).filter((z) => plancherPresent(scene, x, y, z, cat));
  /** Les colonnes de coque pleine : de la coque, et rien au-dessus d'elle qu'un pont à `h` mètres au moins. */
  const coquesPleines = (h: number) => {
    const out: { x: number; y: number }[] = [];
    for (let y = 0; y < scene.dimensions.h; y++) for (let x = 0; x < scene.dimensions.w; x++) {
      const zs = etages(x, y), ponts = zs.filter((z) => !estDeLaCoque(tileAt(scene, x, y, z, cat), cat));
      if (ponts.length < zs.length && ponts.length && ponts.every((z) => heightAt(scene, x, y, z) >= h)) out.push({ x, y });
    }
    return out;
  };

  it('un rayon d’un bord à l’autre sous le château s’arrête', () => {
    const chateau = coquesPleines(3);
    expect(chateau.length).toBeGreaterThan(0);
    for (const { x } of chateau) expect(losClear(scene, { x, y: 0, z: 0 }, { x, y: 9, z: 0 }, undefined, cat), `colonne ${x}`).toBe(false);
  });

  it('un rayon qui passe au-dessus du premier pont n’est pas arrêté par la coque', () => {
    const { x, y } = coquesPleines(0).find((c) => etages(c.x, c.y).length === 2 && heightAt(scene, c.x, c.y, 1) < 1)!;
    expect(losClear(scene, { x, y, z: 1 }, { x, y: 0, z: 0 }, undefined, cat)).toBe(true);
    expect(losClear(scene, { x, y: 0, z: 0 }, { x, y, z: 1 }, undefined, cat)).toBe(true);
  });
});
