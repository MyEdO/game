import { describe, expect, it } from 'vitest';
import { stockageEnMemoire } from '../../src/lib/stockage.testkit';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import type { pageDeCampagne } from './pageDeCampagne';

export function verifierLaPartieJoueur(demarrer: ReturnType<typeof pageDeCampagne>, projet: string, lieu: string) {
  describe('La partie joueur de la campagne', () => {
    poserLEcranDeJsdom();
    it('recrute, ouvre les activités du lieu, revient au même tour et reprend sa partie', () => {
      const page = document.createElement('main');
      page.dataset.theme = 'campagne';
      document.body.append(page);
      const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
      const clic = (sel: string) => {
        expect($(sel), sel).toBeTruthy();
        $(sel)!.click();
      };
      const stockage = stockageEnMemoire();
      const cle = 'wfrp4.save.' + projet + '-joueur.auto';
      demarrer(page, stockage);
      clic('[data-panneau=lieux]');
      const lignes = Array.from(page.querySelectorAll<HTMLElement>('[data-resultats] .ligne-de-liste'));
      lignes.find((e) => e.textContent?.includes(lieu))!.querySelector('button')!.click();
      clic('[data-jouer-ici]');
      expect($('.monde')?.hidden).toBe(true);
      expect($('.joueur-de-campagne')?.textContent).toContain('partie distincte');
      expect($('[data-geste=commencer]:disabled')).toBeTruthy();
      clic('[data-jeu*="recruterLeHeros"]:enabled');
      clic('[data-geste=commencer]:enabled');
      expect(stockage.getItem(cle)).toBeTruthy();
      clic('[data-interlude]');
      for (let i = 0; i < 10 && !$('[data-service=activites]'); i++) {
        const suite = Array.from(page.querySelectorAll<HTMLElement>('.joueur-de-campagne [data-jeu]:enabled'));
        const suivant = suite.find((x) => x.dataset.jeu?.includes('jetValider')) ?? suite.find((x) => x.dataset.jeu?.includes('jetLancer'));
        if (!suivant && $('.interlude [data-id="fenetreValider@interlude"]')) {
          clic('.interlude [data-id="fenetreValider@interlude"]');
          continue;
        }
        if (!suivant) break;
        suivant.click();
      }
      clic('[data-service=activites]');
      const fonder = Array.from(page.querySelectorAll<HTMLButtonElement>('.services button')).find((b) => b.textContent?.trim() === 'Fonder une Entreprise')!;
      expect(fonder.disabled).toBe(false);
      fonder.click();
      expect($('.services')?.textContent).toContain('Service de coursiers');
      clic('[data-observer]');
      expect($('.monde')?.hidden).toBe(false);
      expect($('.cartouche .etiquette')?.textContent).toBe('Tour 1');
      const avant = stockage.getItem(cle);
      clic('[data-jouer-ici]');
      clic('[data-nouvelle]');
      clic('[data-observer]');
      expect(stockage.getItem(cle)).toBe(avant);
      clic('[data-jouer-ici]');
      clic('[data-reprendre]');
      expect($('[data-service=activites]')).toBeTruthy();
      clic('[data-observer]');
      page.remove();
    }, 120000);
  });
}
