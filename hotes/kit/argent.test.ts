// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { argentEnMots, formatMoney, spellMoney } from '../../src/engine/money';
import { argentEnPieces, enPieces, SOMME } from './argent';
import { mettreEnForme } from './survols';

/** Ce que montre `html` une fois mis en forme : chaque somme, ses pièces montrées. */
function sommes(html: string): string[][] {
  const racine = document.createElement('div');
  racine.innerHTML = html;
  mettreEnForme(racine);
  mettreEnForme(racine);
  return [...racine.querySelectorAll('.en-pieces')].map((s) => [...s.querySelectorAll('.piece:not(:empty)')].map((p) => `${p.className.slice(6)} ${p.textContent}`));
}

describe('l’argent en pièces (LDB 57 ; MyEdO/game#5215)', () => {
  it('chaque nombre porte le métal de sa pièce, une somme nulle son zéro', () => {
    expect(sommes(argentEnPieces({ gold: 33, silver: 1, brass: 3 }))).toEqual([['or 33 couronnes', 'argent 1 pistole', 'cuivre 3 sous']]);
    expect(sommes(argentEnPieces({ gold: 0, silver: 0, brass: 0 }))).toEqual([['cuivre 0 sou']]);
    expect(sommes(argentEnPieces({ signe: '−', silver: 4, brass: 2 })), 'le signe, à la première pièce').toEqual([['argent −4 pistoles', 'cuivre 2 sous']]);
    expect(sommes(argentEnPieces({ silver: '2d10' }))).toEqual([['argent 2d10 pistoles']]);
  });

  it.each([formatMoney, argentEnMots, spellMoney])('toute somme écrite par %o se lit en pièces', (ecrire) => {
    for (const gold of [0, 1, 33]) for (const silver of [0, 1, 15]) for (const brass of [0, 1, 11]) {
      if (!gold && !silver && !brass && ecrire === spellMoney) continue;
      const lues = [...ecrire({ gold, silver, brass }).matchAll(SOMME)].map(enPieces);
      expect(lues.map((a) => [Number(a.gold ?? 0), Number(a.silver ?? 0), Number(a.brass ?? 0)]), ecrire({ gold, silver, brass })).toEqual([[gold, silver, brass]]);
    }
  });

  it.each([
    ['Prendre 2d10 pistoles à un marchand', [['argent 2d10 pistoles']]],
    ['10 à 20 couronnes par semaine', [['or 20 couronnes']]],
    ['Bourse : 0 sou, 1 couronne', [['cuivre 0 sou'], ['or 1 couronne']]],
    ['Gages : 1 200 CO', [['or 1 200 couronnes']]],
    ['−4 pistoles 2 sous, +12/–', [['argent −4 pistoles', 'cuivre 2 sous'], ['argent +12 pistoles']]],
    ['Blessures 6/8, 3 sous l’effet du poison, 4 COMBATS, au 1/12 du 3/4/2512', []],
  ])('dans « %s »', (texte, dites) => {
    expect(sommes(`<p>${texte}</p>`)).toEqual(dites);
  });

  it('une saisie et une liste à choisir gardent leur texte', () => {
    expect(sommes('<textarea>3 CO</textarea><select><option>3 CO</option></select>')).toEqual([]);
  });
});
