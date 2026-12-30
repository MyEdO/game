import { describe, expect, it } from 'vitest';
import { placerLaBulle } from './guide';

const FENETRE = { largeur: 390, hauteur: 844 }, BULLE = { largeur: 300, hauteur: 160 };
const boite = (left: number, top: number, width: number, height: number) => ({ left, top, width, height, right: left + width, bottom: top + height });

describe('où se pose une bulle du guide (MyEdO/game#5215)', () => {
  it('du côté où la place est la plus grande, sans couvrir sa cible ni sortir de la fenêtre, la pointe au bord de la cible', () => {
    for (const cible of [boite(10, 20, 120, 40), boite(250, 780, 130, 50), boite(150, 400, 60, 60), boite(330, 10, 50, 50)]) {
      const { x, y, pointe } = placerLaBulle(cible, BULLE, FENETRE);
      expect([x >= 0, y >= 0, x + BULLE.largeur <= FENETRE.largeur, y + BULLE.hauteur <= FENETRE.hauteur], JSON.stringify(cible)).toEqual([true, true, true, true]);
      expect(y >= cible.bottom || y + BULLE.hauteur <= cible.top, JSON.stringify(cible)).toBe(true);
      expect(pointe.x).toBe(cible.left + cible.width / 2);
    }
  });

  it('à côté d’une cible aussi haute que la fenêtre', () => {
    const cible = boite(700, 0, 500, 720), { x, y } = placerLaBulle(cible, BULLE, { largeur: 1280, hauteur: 720 });
    expect([x + BULLE.largeur <= cible.left, y >= 0, y + BULLE.hauteur <= 720]).toEqual([true, true, true]);
  });
});
