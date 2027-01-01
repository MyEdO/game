// @vitest-environment jsdom
/** Le choix d'une campagne à l'écran titre du kit. MyEdO/game#5004 */
import { expect, it, vi } from 'vitest';
import { choixDeCampagne } from './choixDeCampagne';

it('chaque campagne est une entrée de l’écran titre ; le clic ouvre la sienne, à la place du choix', () => {
  const page = document.createElement('div'), ouvrir = vi.fn();
  document.body.append(page);
  const campagnes = [{ id: 'une', titre: 'La première' }, { id: 'deux', titre: 'La seconde' }];
  choixDeCampagne('Le jeu', campagnes, ouvrir)(page);
  const entrees = [...page.querySelectorAll<HTMLElement>('[data-geste]')];
  expect(entrees.map((b) => [b.dataset.geste, b.querySelector('b, span')!.textContent, b.matches('.gs-appel')])).toEqual([['une', 'La première', true], ['deux', 'La seconde', false]]);
  expect(page.textContent).toContain('Le jeu');
  entrees[1].click();
  expect(ouvrir).toHaveBeenCalledExactlyOnceWith(campagnes[1], page);
  expect(page.querySelector('[data-geste]')).toBeNull();
});
