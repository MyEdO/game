// @vitest-environment jsdom
// MyEdO/game#7981
import { afterEach, describe, expect, it, vi } from 'vitest';
import { toileEnregistree } from '../toileEnregistree.testkit';
import type { Scene } from './scene';
import { monterLaScene } from './lecteur';

afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); document.body.replaceChildren(); });

const montee = () => {
  vi.stubGlobal('matchMedia', () => ({ matches: false }));
  let images: FrameRequestCallback[] = [], ms = 0;
  vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => images.push(f));
  vi.stubGlobal('ResizeObserver', class { constructor(private readonly f: () => void) {} observe() { this.f(); } disconnect() {} });
  vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(toileEnregistree().ctx as never);
  const racine = document.body.appendChild(document.createElement('main')), scene: Scene = { dureeMs: 4000, fixe: 0, mots: [], peindre: () => {} };
  const jouee = monterLaScene(racine, scene), nom = (ou: string) => racine.querySelector(`[data-${ou}] button`)?.textContent ?? '';
  const touche = (key: string) => document.body.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  /** Laisse se peindre l'image due, seize millisecondes après la précédente. */
  const image = () => { const dues = images; images = []; ms += 16; dues.forEach((f) => f(ms)); };
  image();
  return { racine, jouee, nom, touche, image };
};

describe('une scène dans sa page', () => {
  it('attend qu’on l’appelle, joue, et se suspend d’une pression sur l’image ou d’une touche', () => {
    const { racine, jouee, nom, touche, image } = montee();
    expect([jouee.enPause, nom('appel')]).toEqual([true, expect.stringContaining('Voir la scène')]);
    racine.querySelector<HTMLElement>('[data-appel] button')!.click();
    image();
    expect([jouee.enPause, nom('appel'), nom('lecture')]).toEqual([false, '', expect.stringContaining('Pause')]);
    racine.querySelector<HTMLElement>('canvas')!.click();
    expect(jouee.enPause).toBe(true);
    touche(' ');
    expect(jouee.enPause).toBe(false);
  });

  it('se mène au curseur jusqu’à sa fin, d’où elle se revoit', () => {
    const { racine, jouee, nom, image } = montee(), curseur = racine.querySelector<HTMLInputElement>('[data-temps] input')!;
    curseur.value = '4000';
    curseur.dispatchEvent(new Event('input', { bubbles: true }));
    image();
    expect([jouee.ms, nom('appel'), racine.querySelector('[data-temps] output')!.textContent]).toEqual([4000, expect.stringContaining('Revoir'), '0:04']);
  });
});
