// @vitest-environment jsdom
/** Un départ qui se prépare, à la page de Chroniques : ses préparatifs validés, la journée se joue. MyEdO/game#8014 */
import { expect, it } from 'vitest';
import { EN_SCENE, partieJoueurA, recruterUnPretire } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { demarrer } from '../page';
import { partie } from '../partie';

poserLEcranDeJsdom();
it('« Partir », les préparatifs vus, met la compagnie en route et joue sa journée', async () => {
  const { page, $, clic } = partieJoueurA({ demarrer, partie }, 'Altdorf');
  recruterUnPretire(page);
  clic('[data-geste=commencer]');
  clic(`${EN_SCENE} [data-ouvrir="carte"]`);
  Array.from(page.querySelectorAll<HTMLElement>('.gs-quartier.offert')).find((e) => e.textContent!.includes('Grand Hospice'))!.click();
  clic('.gs-cite [data-partir]');
  const attendre = async (sel: string) => {
    for (const fin = Date.now() + 60_000; Date.now() < fin && !$(sel);) await new Promise((suite) => { setTimeout(suite, 20); });
    return $(sel)?.textContent;
  };
  expect(await attendre('.gs-preparatifs h1'), 'le départ se prépare').toBe('Partir pour Grand Hospice');
  clic('.gs-preparatifs [data-jeu*="fenetreValider"]');
  expect(await attendre('.gs-bilan:not(.gs-preparatifs) h1, .carte-du-tour:not([hidden]) .cartouche .n'), 'la journée se joue').toMatch(/Vers Grand Hospice|La journée a passé/);
  page.remove();
}, 120_000);
