// @vitest-environment jsdom
/** Les touches d'un écran en scène. MyEdO/game#7875 */
import { expect, it } from 'vitest';
import { lacherALaSouris, repondAEntree } from './touches';

it('un bouton pressé à la souris laisse Entrée à l’écran ; pressé au clavier, il la garde', () => {
  const racine = document.createElement('div');
  racine.innerHTML = '<button>Tirer</button>';
  document.body.replaceChildren(racine);
  lacherALaSouris(racine);
  const bouton = racine.querySelector('button')!;
  const apres = (detail: number) => {
    bouton.focus();
    bouton.dispatchEvent(new MouseEvent('click', { bubbles: true, detail }));
    return repondAEntree(racine);
  };
  expect([apres(1), apres(0)]).toEqual([false, true]);
});
