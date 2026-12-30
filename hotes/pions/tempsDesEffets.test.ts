// MyEdO/game#7981
import { describe, expect, it } from 'vitest';
import { dureeDeLaMarche, fileDesEffets, impactsDe, type DuDeplacement, type Effet, type Joues } from './tempsDesEffets';

const jouesParLeStudio: Joues = { joue: () => true, sElance: () => false, avantLeTir: () => 500 }, figes: Joues = { joue: () => false, sElance: () => false, avantLeTir: () => 0 };
const cases = [0, 8].map((metres, x) => ({ x, y: 0, metres }));
const marche = (allure: DuDeplacement['allure'], qui = 'a'): DuDeplacement => ({ quoi: 'deplacement', qui, cases, allure, trainee: null, emportePar: null });
const geste = (de: string, kind = 'action') => ({ quoi: 'geste', de, entite: { kind, id: 'x' }, couleur: '#fff', rendu: null }) as unknown as Effet;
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

  it('prend tous ceux qu’un même mal frappe presque ensemble, l’un gagnant l’autre, et le suivant attend', () => {
    const { debuts, duree } = fileDesEffets([geste('a'), geste('b'), geste('c'), coup], false, figes);
    expect(debuts[0]).toBe(0);
    expect(debuts[1]).toBeGreaterThan(0);
    expect(debuts[2] - debuts[1]).toBe(debuts[1]);
    expect(debuts[3]).toBeGreaterThan(2 * debuts[2]);
    expect(duree).toBeGreaterThan(debuts[3]);
  });

  it('retient jusqu’à son geste les marques de qui prend un État ou une Psychologie, pas celles de qui agit', () => {
    const arrive = dureeDeLaMarche(marche('charge'), jouesParLeStudio);
    const impacts = impactsDe([marche('charge'), geste('a'), geste('b', 'etat'), geste('c', 'etat')], false, jouesParLeStudio);
    expect([...impacts.keys()]).toEqual(['b', 'c']);
    expect(impacts.get('b')).toBeGreaterThan(arrive);
    expect(impacts.get('c')).toBeGreaterThan(impacts.get('b')!);
    expect(impactsDe([marche('charge'), geste('b', 'psychologie')], false, jouesParLeStudio).get('b')).toBeGreaterThan(arrive);
  });

  it('ne prend un créneau pour un déplacement que si l’écran le mène point par point', () => {
    expect(fileDesEffets([marche('course'), coup], false, figes).debuts).toEqual([0, 0]);
    expect(fileDesEffets([marche('course'), coup], true, figes).debuts[1]).toBeGreaterThan(0);
  });

  it('fait charger plus vite que courir', () => {
    expect(dureeDeLaMarche(marche('charge'), jouesParLeStudio)).toBeLessThan(dureeDeLaMarche(marche('course'), jouesParLeStudio));
  });
});
