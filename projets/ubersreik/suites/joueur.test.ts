// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { verifierLaPartieJoueur } from '../../../hotes/pions/joueurDeCampagne.testkit';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { demarrer } from '../page';

verifierLaPartieJoueur(demarrer, 'ubersreik', 'Roche Noire');

describe('La promenade de la partie joueur', () => {
  poserLEcranDeJsdom();
  it('à l’écran du lieu, le groupe parti peut parcourir la ville à pied (#7142)', () => {
    const page = document.createElement('main');
    page.dataset.theme = 'campagne';
    document.body.append(page);
    demarrer(page, stockageEnMemoire());
    const clic = (sel: string) => page.querySelector<HTMLElement>(sel)!.click();
    clic('[data-panneau=lieux]');
    Array.from(page.querySelectorAll<HTMLElement>('[data-resultats] .ligne-de-liste')).find((e) => e.textContent?.includes('Roche Noire'))!.querySelector('button')!.click();
    clic('[data-jouer-ici]');
    expect(page.querySelector('[data-parcourir]'), 'fermée tant que le groupe se compose').toBeNull();
    clic('[data-jeu*="recruterLeHeros"]:enabled');
    clic('[data-geste=commencer]:enabled');
    expect(page.querySelector('.lieu-ouvert [data-parcourir]')).not.toBeNull();
    page.remove();
  }, 60000);
});
