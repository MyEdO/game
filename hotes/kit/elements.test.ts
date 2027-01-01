// @vitest-environment jsdom
// MyEdO/game#5205, MyEdO/game#5236, MyEdO/game#5742
import { expect, it, vi } from 'vitest';
import { brancherLesElements } from './elements';

it('un bouton qui fait perdre quelque chose le dit d’abord à sa bulle, un second clic le joue, quel que soit le geste qu’il porte (#7827)', () => {
  const racine = document.createElement('div');
  const prendre = Object.assign(document.createElement('button'), { type: 'button' });
  prendre.dataset.confirme = 'Votre personnage est perdu.';
  racine.append(prendre);
  const geste = vi.fn();
  brancherLesElements(racine, vi.fn());
  racine.addEventListener('click', geste);
  prendre.click();
  expect([geste.mock.calls.length, prendre.dataset.bulle]).toEqual([0, 'Votre personnage est perdu.']);
  prendre.click();
  expect(geste).toHaveBeenCalledTimes(1);
});
