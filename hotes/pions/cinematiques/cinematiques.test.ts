// @vitest-environment jsdom
// MyEdO/game#7981
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { PAGES } from '../../../scripts/web/accueil/accueil';
import type { Scene } from '../../kit/animation/scene';
import { toileEnregistree } from '../../kit/toileEnregistree.testkit';
import { SCENES } from '../cinematiques';

/** Un chemin qui retient ses tracés, pour les lire dans ce que peint la scène. */
class Chemin {
  readonly #pas: string[];
  constructor(d = '') { this.#pas = [d]; return new Proxy(this, { get: (_, nom) => (nom === Symbol.toPrimitive || nom === 'toString' ? () => this.#pas.join(' ') : (...a: unknown[]) => void this.#pas.push(`${String(nom)} ${a.join(' ')}`)) }); }
}
beforeAll(() => { vi.stubGlobal('Path2D', Chemin); });

/** Ce que peint la scène à `ms`, chaque dégradé rendu sans peindre. */
const peinture = (scene: Scene, ms: number) => {
  const { ctx, appels } = toileEnregistree(), degrade = { addColorStop: () => {} };
  Object.assign(ctx, { getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createLinearGradient: () => degrade, createRadialGradient: () => degrade });
  appels.length = 0;
  scene.peindre(ctx, ms, { largeur: 1280, hauteur: 720 });
  return appels;
};

describe.each(Object.entries(SCENES))('la cinématique « %s »', (_, scene) => {
  it('se peint à chaque demi-seconde en nombres finis, à l’identique d’une fois sur l’autre', () => {
    for (let ms = 0; ms <= scene.dureeMs; ms += 500) expect(peinture(scene, ms).filter((a) => /NaN|Infinity|undefined/.test(a)), `${ms} ms`).toEqual([]);
    expect(peinture(scene, 24_300)).toEqual(peinture(scene, 24_300));
  });

  it('ne dit rien au-delà de sa fin', () => {
    expect([...scene.mots.map((m) => m.a), scene.fixe].filter((ms) => ms > scene.dureeMs)).toEqual([]);
  });
});

it('les cinématiques se publient au site des pages', () => {
  expect(PAGES.map((p) => p.dossier)).toContain('cinematiques');
});
