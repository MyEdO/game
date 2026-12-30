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
});
