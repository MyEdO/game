// MyEdO/game#7981
import { describe, expect, it } from 'vitest';
import { dureeDeLaMarche, fileDesEffets, type DuDeplacement, type Effet, type Joues } from './tempsDesEffets';

const jouesParLeStudio: Joues = { joue: () => true, sElance: () => false, avantLeTir: () => 500 }, figes: Joues = { joue: () => false, sElance: () => false, avantLeTir: () => 0 };
const cases = [0, 8].map((metres, x) => ({ x, y: 0, metres }));
const marche = (allure: DuDeplacement['allure'], qui = 'a'): DuDeplacement => ({ quoi: 'deplacement', qui, cases, allure, trainee: null, emportePar: null });
const geste = (de: string) => ({ quoi: 'geste', de, entite: { family: 'actions', id: 'charge' }, couleur: '#fff', rendu: null }) as unknown as Effet;
const coup = { quoi: 'coup', de: 'a', vers: 'b', issue: 'touche', trajet: null, depart: null, arrivee: null, couleur: '#fff', flottants: [] } as unknown as Effet;

describe('la file des effets d’un pas', () => {
  it('dit le geste de qui se déplace à son départ, et le coup part quand il arrive', () => {
    const { debuts } = fileDesEffets([marche('charge'), geste('a'), coup], false, jouesParLeStudio);
    expect(debuts).toEqual([0, 0, dureeDeLaMarche(marche('charge'), jouesParLeStudio)]);
  });

  it('fait attendre son tour au geste d’un autre', () => {
    const { debuts } = fileDesEffets([marche('charge'), geste('b')], false, jouesParLeStudio);
    expect(debuts[1]).toBe(dureeDeLaMarche(marche('charge'), jouesParLeStudio));
  });

  it('ne prend un créneau pour un déplacement que si l’écran le mène point par point', () => {
    expect(fileDesEffets([marche('course'), coup], false, figes).debuts).toEqual([0, 0]);
    expect(fileDesEffets([marche('course'), coup], true, figes).debuts[1]).toBeGreaterThan(0);
  });

  it('fait charger plus vite que courir', () => {
    expect(dureeDeLaMarche(marche('charge'), jouesParLeStudio)).toBeLessThan(dureeDeLaMarche(marche('course'), jouesParLeStudio));
  });
});
