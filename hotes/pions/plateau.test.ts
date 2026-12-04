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
