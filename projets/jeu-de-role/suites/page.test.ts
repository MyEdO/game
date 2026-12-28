// @vitest-environment jsdom
/** La page du jeu de rôle jouée au clic (MyEdO/game#5004) : le choix d'une campagne, son groupe, puis son premier lieu en
 *  scène. */
import { describe, expect, it } from 'vitest';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { EN_SCENE } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { demarrer } from '../page';
import { JEUX } from '../partie';

/** La page neuve, et ce qu'un clic y presse ou y lit. */
function ouvrir() {
  const page = document.createElement('main');
  document.body.replaceChildren(page);
  demarrer(page);
  const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
  const clic = (sel: string) => { expect($(sel), sel).not.toBeNull(); $(sel)!.click(); };
  return { page, $, clic };
}

describe('la page du jeu de rôle jouée au clic (MyEdO/game#5004)', () => {
  poserLEcranDeJsdom();
  it('offre chaque campagne, puis en ouvre une : son titre, sans monde à observer', () => {
    const { page, $, clic } = ouvrir();
    expect([...page.querySelectorAll<HTMLElement>('[data-campagne]')].map((b) => b.dataset.campagne)).toEqual(JEUX.map((j) => j.id));
    clic('[data-campagne="barge-du-sel"]');
    expect($('[data-campagne]'), 'le choix fait').toBeNull();
    expect(page.textContent).toContain(JEUX.find((j) => j.id === 'barge-du-sel')!.titre);
    expect($('[data-id="observer"]')).toBeNull();
  }, 60_000);

  it('un héros recruté, le groupe commence au premier lieu de sa campagne, en scène', () => {
    const { $, clic } = ouvrir();
    clic('[data-campagne="barge-du-sel"]');
    clic('[data-id="jouer"]');
    clic('[data-id^="recruter/"]');
    for (const geste of ['jetLancer', 'fenetreFermer']) if ($(`[data-jeu*='"${geste}","args":["cascade"]']:enabled`)) clic(`[data-jeu*='"${geste}","args":["cascade"]']:enabled`);
    clic('[data-geste="commencer"]:enabled');
    expect($(`${EN_SCENE} .gs-lieu h1`)?.textContent).toBe('Le quai de départ');
  }, 120_000);
});
