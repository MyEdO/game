// @vitest-environment jsdom
import { afterAll, describe, expect, it } from 'vitest';
import { terrainEnVue } from '../../src/hote/projection';
import { partieDuScenario } from './partie.testkit';
import { dessinerLePlateau } from './plateau';

/**
 * Le plateau de « La salle et le réduit » à l'ouverture du combat, écrit depuis le plan du scénario :
 *
 * ```
 *        0 1 2 3 4 5 6 7
 *          ‾ ‾ ⌒ ‾ ‾
 *     0  . |t . . b . |r r
 *     1  . |. . . . . ]r c
 *     2  . |. . . . . |r r
 *     3  . |. . . . T |r r
 *          ‾ ‾ ‾ ‾ ‾   ‾ ‾
 *     4  . . . . . . . .
 * ```
 */
const o = partieDuScenario('salle-et-reduit', 7, 'auto');
afterAll(() => o.partie.fermer());
const terrain = terrainEnVue(o.partie.etat());
const racine = document.createElement('div');
racine.innerHTML = dessinerLePlateau(terrain).svg;
const cles = (selecteur: string) => [...racine.querySelectorAll<SVGElement>(selecteur)].map((e) => e.dataset.cle).sort();

describe('le plateau des pions d’une salle murée (#5200)', () => {
  it('contient exactement les vingt cases de la salle, x 1 à 5 et y 0 à 3 ; le réduit et le dehors n’y sont pas', () => {
    const salle = [1, 2, 3, 4, 5].flatMap((x) => [0, 1, 2, 3].map((y) => `${x},${y}`));
    expect(cles('.case')).toEqual(salle.sort());
  });

  it('contient exactement les arêtes de la salle : la porte ouverte au nord, la porte fermée à l’est, seize pans de mur', () => {
    const aretes = [...racine.querySelectorAll<SVGElement>('.arete')].map((e) => [e.dataset.cle, e.dataset.piece]);
    expect(aretes.filter(([, piece]) => piece !== 'mur').sort()).toEqual([['3,0,N,0', 'porte-ouverte'], ['5,1,E,0', 'porte-fermee']]);
    expect(aretes.filter(([, piece]) => piece === 'mur')).toHaveLength(16);
    expect(aretes).toHaveLength(18);
  });

  it('contient exactement le tonneau, la table et la bourse posée, chacun à sa case ; pas le coffre du réduit', () => {
    expect(terrain.decors.map((e) => [e.id, e.pos]).sort()).toEqual([
      ['bourse-posee', [4, 0, 0]],
      ['table-de-la-salle', [5, 3, 0]],
      ['tonneau-de-la-salle', [1, 0, 0]],
    ]);
    expect(cles('.decor')).toEqual(['bourse-posee', 'table-de-la-salle', 'tonneau-de-la-salle']);
  });
});

describe('le sol du plateau (#6426)', () => {
  /** Une rangée de vingt cases d'un même terrain, bâti ou non, de tons `teintes`. */
  const sol = (teintes: [string, string], bati: boolean) => {
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau({ w: 20, h: 1, metresParCase: 2, aretes: [], decors: [], cases: Array.from({ length: 20 }, () => ({ terrain: 'sol', teintes, bati, hauteurM: 0, vue: 2 as const })) }).svg;
    return el;
  };
  const canal = (hex: string, k: number) => parseInt(hex.slice(1 + 2 * k, 3 + 2 * k), 16);

  it('teint chaque case entre les deux tons de son terrain, et pas toutes du même', () => {
    const fonds = [...sol(['#4a7536', '#3a5c28'], false).querySelectorAll('.case')].map((c) => c.getAttribute('fill')!);
    for (const f of fonds) for (const k of [0, 1, 2]) expect(canal(f, k)).toSatisfy((v: number) => v <= canal('#4a7536', k) && v >= canal('#3a5c28', k));
    expect(new Set(fonds).size).toBeGreaterThan(10);
  });

  it('couvre d’herbe un sol vert plus qu’un sol de terre, et ne fend en dalles qu’un sol bâti', () => {
    const touffes = (el: Element) => el.querySelectorAll('svg > path[stroke-linecap="round"]').length;
    expect(touffes(sol(['#4a7536', '#3a5c28'], false))).toBeGreaterThan(touffes(sol(['#7a5f3c', '#57452b'], false)));
    const joints = (el: Element) => [...el.querySelectorAll('path[fill="none"][opacity="0.8"]')].length;
    expect(joints(sol(['#a7a39d', '#7c7872'], true))).toBeGreaterThan(0);
    expect(joints(sol(['#4a7536', '#3a5c28'], false))).toBe(0);
  });

  it('voile une case explorée hors de vue avec ses marques', () => {
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau({ w: 20, h: 1, metresParCase: 2, aretes: [], decors: [], cases: Array.from({ length: 20 }, () => ({ terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM: 0, vue: 1 as const })) }).svg;
    const marques = [...el.querySelectorAll('path[fill="none"][opacity="0.8"]')];
    expect(marques.length).toBeGreaterThan(0);
    expect(marques.every((m) => m.closest('g[opacity=".45"]'))).toBe(true);
  });

  it('pose la lumière de l’habillage sur le sol des cases, sous ce qui s’y dresse', () => {
    const el = document.createElement('div');
    el.innerHTML = dessinerLePlateau({ w: 2, h: 1, metresParCase: 2, aretes: [], cases: [0, 2].map((hauteurM) => ({ terrain: 'sol', teintes: ['#a7a39d', '#7c7872'] as [string, string], bati: true, hauteurM, vue: 2 as const })),
      decors: [{ id: 'caisse', genre: 'prop', nom: null, pos: [0, 0, 0], faces: null }] }, { lumiere: () => '<ellipse class="lumiere-d-epreuve"/>' }).svg;
    const ordre = [...el.querySelectorAll('.case, .lumiere-d-epreuve, .bloc, .decor')].map((e) => e.getAttribute('class'));
    expect(ordre.slice(0, 3)).toEqual(['case', 'case', 'lumiere-d-epreuve']);
    expect(ordre.slice(3).sort()).toEqual(['bloc', 'decor']);
  });

  it('borde les cases jouables d’un liseré', () => {
    expect(sol(['#4a7536', '#3a5c28'], false).querySelectorAll('.lisere')).toHaveLength(1);
  });
});
