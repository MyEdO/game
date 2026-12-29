// @vitest-environment jsdom
// MyEdO/game#7981
import { beforeAll, describe, expect, it, vi } from 'vitest';
import { PAGES } from '../../../scripts/web/accueil/accueil';
import { toileEnregistree } from '../../kit/toileEnregistree.testkit';
import { SAUVETAGE_DU_ROI as scene } from './sauvetageDuRoi';

/** Un chemin qui retient ses tracés, pour les lire dans ce que peint la scène. */
class Chemin {
  readonly #pas: string[];
  constructor(d = '') { this.#pas = [d]; return new Proxy(this, { get: (_, nom) => (nom === Symbol.toPrimitive || nom === 'toString' ? () => this.#pas.join(' ') : (...a: unknown[]) => void this.#pas.push(`${String(nom)} ${a.join(' ')}`)) }); }
}
beforeAll(() => { vi.stubGlobal('Path2D', Chemin); });

/** Ce que peint la scène à `ms`, chaque dégradé rendu sans peindre. */
const peinture = (ms: number, largeur = 1280, hauteur = 720) => {
  const { ctx, appels } = toileEnregistree(), degrade = { addColorStop: () => {} };
  Object.assign(ctx, { getTransform: () => ({ a: 1, b: 0, c: 0, d: 1, e: 0, f: 0 }), createLinearGradient: () => degrade, createRadialGradient: () => degrade });
  appels.length = 0;
  scene.peindre(ctx, ms, { largeur, hauteur });
  return appels;
};

describe('« Le sauvetage du roi nain »', () => {
  it('se peint à chaque demi-seconde en nombres finis, à l’identique d’une fois sur l’autre', () => {
    for (let ms = 0; ms <= scene.dureeMs; ms += 500) expect(peinture(ms).filter((a) => /NaN|Infinity|undefined/.test(a)), `${ms} ms`).toEqual([]);
    expect(peinture(24_300)).toEqual(peinture(24_300));
  });

  it('ne dit rien au-delà de sa fin', () => {
    expect([...scene.mots.map((m) => m.a), scene.fixe].filter((ms) => ms > scene.dureeMs)).toEqual([]);
  });

  it('se publie au site des pages', () => {
    expect(PAGES.map((p) => p.dossier)).toContain('cinematiques');
  });
});
