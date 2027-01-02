// @vitest-environment jsdom
import type { CombattantProjete } from '../../src/hote/formesDeLaProjection';
import { describe, expect, it } from 'vitest';
import { poserCeQuiCache, retirerCeQuiCache } from './devantLesPions';
import type { SolDuCombat } from './plateau';

describe('ce qui cache un pion, repassé sur lui (`poserCeQuiCache`) (MyEdO/game#5217)', () => {
  const calque = document.createElement('div'), el = document.createElement('div');
  Object.assign(el.dataset, { px: '0', py: '0' });
  const pion = { id: 'heros', pos: [0, 0, 0], empreinte: 1, figure: {}, camp: 'heros' } as unknown as CombattantProjete;
  const poser = (dessin: string, actif: boolean) => poserCeQuiCache(calque, { devant: () => dessin } as unknown as SolDuCombat, el, pion, 1, 'essai', actif);

  it('s’efface davantage devant l’actif, dans le même cadre, et part avec ce qui cachait', () => {
    poser('<path d="M0,0"/>', false);
    const cadre = calque.querySelector('.devant')!;
    expect(cadre.classList.contains('de-l-actif')).toBe(false);
    poser('<path d="M0,0"/>', true);
    expect([...calque.querySelectorAll('.devant')]).toEqual([cadre]);
    expect(cadre.classList.contains('de-l-actif')).toBe(true);
    poser('', true);
    expect(calque.children).toHaveLength(0);
    retirerCeQuiCache(el);
  });

  it('dégage le pied du mur jusqu’au passage du dernier pion, même sous le cadre de la figure', () => {
    const champ = document.createElement('div'), pions = document.createElement('div');
    champ.innerHTML = '<svg class="plateau-sol" viewBox="-200 -200 400 400"><defs></defs><g id="plateau-essai-mur"></g></svg>';
    champ.append(pions);
    const mur = champ.querySelector('g')!;
    const devant: NonNullable<SolDuCombat['devant']> = (_x, _y, _n, _z, _boite, appui) => {
      expect(appui!.y + appui!.hauteur).toBeGreaterThan(64);
      appui!.degager('plateau-mur');
      return '';
    };
    const a = el.cloneNode() as HTMLElement, b = el.cloneNode() as HTMLElement;
    for (const q of [a, b]) poserCeQuiCache(pions, { devant } as SolDuCombat, q, pion, 1, 'essai', true);
    expect(champ.querySelectorAll('mask ellipse')).toHaveLength(2);
    retirerCeQuiCache(a);
    expect(mur.hasAttribute('mask')).toBe(true);
    expect(champ.querySelectorAll('mask ellipse')).toHaveLength(1);
    retirerCeQuiCache(b);
    expect(champ.querySelector('mask')).toBeNull();
    expect(mur.hasAttribute('mask')).toBe(false);
  });
});
