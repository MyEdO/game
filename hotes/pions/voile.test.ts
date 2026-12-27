// @vitest-environment jsdom
/** Le voile d'un passage (`monterLeVoile`, MyEdO/game#7827) : le noir tombe, le geste se joue dessous, puis il se lève. */
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { monterLeVoile } from './voile';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const monter = () => {
  const page = document.createElement('main');
  return { voile: monterLeVoile(page), noir: page.querySelector<HTMLElement>('.gs-voile')! };
};

it('le geste attend le noir, qui le couvre, puis se lève sur la page', () => {
  vi.stubGlobal('Worker', class {});
  const { voile, noir } = monter();
  const joues: string[] = [];
  voile.passer(() => { joues.push(noir.style.opacity); voile.lever({ titre: 'Le Port', sous: 'à l’aube' }); });
  expect([joues, voile.tenu(), noir.hidden]).toEqual([[], true, false]);
  vi.advanceTimersByTime(400);
  expect([joues, voile.tenu(), noir.textContent]).toEqual([['1'], true, 'Le Portà l’aube']);
  vi.advanceTimersByTime(5000);
  expect([voile.tenu(), noir.hidden]).toEqual([false, true]);
});

it('un geste qui ne le lève pas lui-même le voit se lever sans carton ; un autre passage remplace celui en cours', () => {
  vi.stubGlobal('Worker', class {});
  const { voile, noir } = monter();
  voile.couvrir(() => {});
  expect([voile.tenu(), noir.textContent]).toEqual([true, '']);
  let joue = 0;
  voile.passer(() => { joue += 1; });
  vi.advanceTimersByTime(5000);
  expect([joue, voile.tenu(), noir.hidden]).toEqual([1, false, true]);
});

it('un passage qui fait attendre le dit sur le noir, jusqu’à ce que son geste soit joué', () => {
  vi.stubGlobal('Worker', class {});
  const { voile, noir } = monter();
  let dit = '';
  voile.passer(() => { dit = noir.textContent!; }, { titre: 'La Côte', sous: 'Ouverture…' });
  expect(noir.textContent).toBe('La CôteOuverture…');
  vi.advanceTimersByTime(400);
  expect([dit, noir.textContent]).toEqual(['La CôteOuverture…', '']);
});

it('sans Worker, le geste se joue sur-le-champ', () => {
  const { voile, noir } = monter();
  let joue = false;
  voile.passer(() => { joue = true; });
  expect([joue, voile.tenu(), noir.hidden]).toEqual([true, false, true]);
});
