import { describe, expect, it } from 'vitest';
import { avecLaLisiere, type Lisiere } from './lisiere';
import { terrainDuPourtour } from './lumiereDeLaScene';
import { arena } from './mapSpec';
import { dansLaZoneJouable, isWalkable, startOf, tileAt } from './monde/scene';

/** Une arène de 6 × 4 cases, le départ du groupe en (2, 3). */
const ARENE = arena({ id: 'arene-de-la-lisiere', label: 'Arène', w: 6, h: 4, heroStart: { x: 2, y: 3 } });

/** Les décors de la bande proche : l'un sans poids. */
const DECORS = [{ decor: 'decor-a', poids: 1 }, { decor: 'decor-sans-poids', poids: 0 }];

/** Une lisière de 3 cases, semée au nord et à l'ouest d'une bande sur toute sa profondeur, un repère au nord-est. */
const LISIERE: Lisiere = {
  largeur: 3,
  bords: ['nord', 'ouest'],
  bandes: [{ de: 1, a: 3, densite: 0.5, decors: DECORS }],
  reperes: [{ decor: 'decor-repere', x: 7, y: -2 }],
};

/** `LISIERE` d'une seule bande à la densité `densite`. */
const aDensite = (densite: number): Lisiere => ({ ...LISIERE, bandes: [{ de: 1, a: 3, densite, decors: DECORS }] });

const decorsDe = (scene: ReturnType<typeof avecLaLisiere>) => scene.entities.filter((e) => e.kind === 'prop');

describe('la lisière d’une scène générée (#6441)', () => {
  const entouree = avecLaLisiere(ARENE, LISIERE);

  it('agrandit la grille de la largeur de la lisière de chaque côté, l’arène gardée en zone jouable avec ce qu’elle pose', () => {
    expect(entouree.dimensions).toEqual({ w: 12, h: 10 });
    expect(entouree.zoneJouable).toEqual({ x: 3, y: 3, w: 6, h: 4 });
    for (let y = 0; y < 4; y++) for (let x = 0; x < 6; x++) expect(tileAt(entouree, x + 3, y + 3)).toBe(tileAt(ARENE, x, y));
    expect(startOf(entouree)).toEqual({ x: 5, y: 6 });
  });

  it('couvre la lisière du terrain du pourtour de l’arène, et n’y laisse pas marcher', () => {
    const pourtour = terrainDuPourtour(ARENE);
    for (const [x, y] of [[0, 0], [11, 9], [2, 5], [9, 4]]) {
      expect(tileAt(entouree, x, y)).toBe(pourtour);
      expect(dansLaZoneJouable(entouree, x, y)).toBe(false);
      expect(isWalkable(entouree, x, y)).toBe(false);
    }
    expect(isWalkable(entouree, 3, 3)).toBe(true);
  });

  it('pose le repère à sa case comptée depuis le coin de l’arène, et ne sème que hors de l’arène, sur les bords déclarés', () => {
    const decors = decorsDe(entouree);
    expect(decors.filter((e) => e.decor?.id === 'decor-repere').map((e) => e.pos)).toEqual([{ x: 10, y: 1 }]);
    const semes = decors.filter((e) => e.decor?.id !== 'decor-repere');
    expect(semes.length).toBeGreaterThan(0);
    for (const { pos: { x, y } } of semes) {
      expect(dansLaZoneJouable(entouree, x, y)).toBe(false);
      expect(y < 3 || x < 3, `(${x}, ${y}) n’est ni au nord ni à l’ouest`).toBe(true);
    }
    expect(new Set(decors.map((e) => `${e.pos.x},${e.pos.y}`)).size).toBe(decors.length);
  });

  it('ne tire jamais un décor sans poids', () => {
    expect(decorsDe(avecLaLisiere(ARENE, aDensite(1))).filter((e) => e.decor?.id === 'decor-sans-poids')).toEqual([]);
  });

  it('sème chaque case des bords déclarés à pleine densité, aucune à densité nulle', () => {
    const cases = (densite: number) => decorsDe(avecLaLisiere(ARENE, { ...aDensite(densite), reperes: [] })).length;
    expect(cases(1)).toBe(12 * 3 + 7 * 3);
    expect(cases(0)).toBe(0);
  });

  it('sème chaque bande à sa profondeur au-delà de l’arène, rien où aucune bande ne va', () => {
    const bandes: Lisiere = { ...LISIERE, reperes: [], bandes: [{ de: 3, a: 3, densite: 1, decors: [{ decor: 'decor-loin', poids: 1 }] }, { de: 1, a: 1, densite: 1, decors: DECORS }] };
    const decors = decorsDe(avecLaLisiere(ARENE, bandes));
    const profondeur = ({ x, y }: { x: number; y: number }) => Math.max(3 - x, 3 - y, x - 8, y - 6);
    expect(new Set(decors.filter((e) => e.decor?.id === 'decor-loin').map((e) => profondeur(e.pos)))).toEqual(new Set([3]));
    expect(new Set(decors.filter((e) => e.decor?.id === 'decor-a').map((e) => profondeur(e.pos)))).toEqual(new Set([1]));
    expect(decors.length).toBe(25 + 13);
  });

  it('sème la même lisière à la même scène, une autre à une autre scène', () => {
    const poses = (scene: typeof ARENE) => decorsDe(avecLaLisiere(scene, LISIERE)).map((e) => [e.decor?.id, e.pos]);
    expect(poses(ARENE)).toEqual(poses(ARENE));
    expect(poses(ARENE)).not.toEqual(poses({ ...ARENE, id: 'autre-arene' }));
  });
});
