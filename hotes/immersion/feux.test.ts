import { type PointLight, Scene, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { allumerLesFeux, feuxUtiles, selonLeursFlammes, type Feu } from './feux';

const feu = (x: number, abrite = true, y = 1.5, solM = 0): Feu => ({ place: new Vector3(x, y, 0), couleur: '#ffbf66', energie: 1, porteeM: 10, abrite, solM: () => solM });
const oeil = new Vector3(0, 1.6, 0);

describe('les feux autour de l’œil', () => {
  it('éclairent d’abord les plus proches, de l’étage où l’œil se tient : le lustre d’une salle haute, pas la chandelle du dessus', () => {
    const feux = [feu(9), feu(2, true, 6), feu(4), feu(1, true, 4, 3), feu(6), feu(40)];
    expect(feuxUtiles(feux, oeil, 0, true, 0).map((f) => f.feu.place.x)).toEqual([4, 2, 6, 9]);
  });

  it('éclairent d’abord ceux dont la portée couvre le mieux l’œil : la grande flamme d’un temple passe avant un brasero plus proche', () => {
    const feux = [{ ...feu(4), porteeM: 8 }, { ...feu(7), porteeM: 18 }];
    expect(feuxUtiles(feux, oeil, 0, true, 0).map((f) => f.feu.place.x)).toEqual([7, 4]);
  });

  it('dehors, attendent la nuit ; ceux d’une maison n’en passent que les fenêtres', () => {
    const feux = [feu(2, false), feu(3)];
    expect(feuxUtiles(feux, oeil, 0, false, 0)).toEqual([]);
    expect(feuxUtiles(feux, oeil, 0, false, 1).map((f) => f.part)).toEqual([1, 0.4]);
  });

  it('une lanterne que nul n’allume laisse la rue à la suivante', () => {
    const feux = [{ ...feu(2, false), brule: () => false }, { ...feu(5, false), brule: () => true }];
    expect(feuxUtiles(feux, oeil, 0, false, 1).map((f) => f.feu.place.x)).toEqual([5]);
  });

  it('dehors, passent les fenêtres à tout étage, après la lanterne qui pend plus loin dans la rue', () => {
    const feux = [feu(3, true, 5, 3.5), feu(5, false)];
    expect(feuxUtiles(feux, oeil, 0, false, 1).map((f) => f.feu.place.x)).toEqual([5, 3]);
  });

  it('un lustre à neuf bougies éclaire trois fois plus qu’une chandelle', () => {
    const autour = Array.from({ length: 9 }, (_, i) => ({ place: new Vector3(0.1 * i, 1.5, 0) }));
    expect([feu(0), feu(5)].map(selonLeursFlammes(autour)).map((f) => f.energie)).toEqual([3, 1]);
  });

  it('une lampe s’éteint avant de passer à un autre feu', () => {
    const scene = new Scene(), instant = vi.spyOn(performance, 'now').mockReturnValue(0);
    const feux = allumerLesFeux(scene, [feu(0), feu(60)]), lampes = () => scene.children.map((l) => [l.position.x, (l as unknown as { intensity: number }).intensity]);
    const passer = (ms: number, x: number) => { instant.mockReturnValue(ms); feux.actualiser(new Vector3(x, 1.6, 0), new Vector3(0, 0, -1), 0, true, 0); };
    passer(10, 0);
    passer(1010, 0);
    expect(lampes()[0]).toEqual([0, 3.4]);
    passer(1050, 60);
    expect(lampes()[0][0]).toBe(0);
    expect(lampes()[0][1]).toBeLessThan(3.4);
    passer(3000, 60);
    passer(5000, 60);
    expect(lampes().some(([x, force]) => x === 60 && force === 3.4)).toBe(true);
    instant.mockRestore();
  });

  it('mène aussi ses lampes aux feux qui paraissent autour de l’œil', () => {
    const scene = new Scene(), autour: Feu[] = [], feux = allumerLesFeux(scene, [], () => autour);
    const passer = () => { feux.actualiser(new Vector3(0, 1.6, 0), new Vector3(0, 0, -1), 0, true, 0); return scene.children.some((l) => l.position.x === 2); };
    expect(passer()).toBe(false);
    autour.push(feu(2));
    expect(passer()).toBe(true);
  });

  it('la lampe qui porte ombre prend le plus vif des feux, et dit de la refaire quand elle s’installe', () => {
    const scene = new Scene(), feux = allumerLesFeux(scene, [feu(0), { ...feu(3), energie: 4 }]);
    const passer = () => feux.actualiser(new Vector3(0, 1.6, 0), new Vector3(0, 0, -1), 0, true, 0);
    expect([passer(), passer()]).toEqual([true, false]);
    expect(scene.children.filter((l) => l.castShadow).map((l) => l.position.x)).toEqual([3]);
  });

  it('la lampe éteinte ne redessine pas son ombre quand le monde change autour d’elle ; celle d’un feu, si', () => {
    const ombree = (nuit: number) => {
      const scene = new Scene(), feux = allumerLesFeux(scene, [feu(0, false)]), { shadow } = scene.children[0] as PointLight;
      shadow.needsUpdate = false;
      feux.actualiser(new Vector3(0, 1.6, 0), new Vector3(0, 0, -1), 0, false, nuit);
      feux.ombrer();
      return [shadow.autoUpdate, shadow.needsUpdate];
    };
    expect([ombree(0), ombree(1)]).toEqual([[false, false], [false, true]]);
  });
});
