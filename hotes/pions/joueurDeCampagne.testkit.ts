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
      clic('[data-id=sauvegardes]');
      clic('[data-id="sauvegarder/1"]');
      const manuelle = 'wfrp4.save.' + projet + '-joueur.1';
      expect(stockage.getItem(manuelle)).toBeTruthy();
      clic('[data-id=fermer]');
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
      clic('[data-registres-joueur]');
      const registre = $('.registre-du-joueur')!;
      expect(registre.textContent).toContain(lieu);
      const champ = registre.querySelector<HTMLInputElement>('[data-recherche-domaine]')!;
      champ.value = lieu;
      champ.dispatchEvent(new Event('input', { bubbles: true }));
      clic('.registre-du-joueur [data-resultats] > :not([hidden]) [data-domaine]');
      expect(registre.querySelector('[data-fiche-domaine]')?.textContent).toContain(lieu);
      expect(registre.querySelector('[data-jouer-ici]')).toBeNull();
      clic('.registre-du-joueur [data-registre]');
      expect(registre.querySelector<HTMLInputElement>('[data-recherche-domaine]')?.value).toBe(lieu);
      clic('[data-livre][data-k=etablissements]');
      expect(registre.querySelector('[data-etablissement]')).toBeTruthy();
      clic('[data-fermer-registre]');
      expect($('[data-service=activites]')?.getAttribute('aria-pressed')).toBe('true');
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
      clic('[data-id=sauvegardes]');
      clic('[data-id="charger/1"]');
      expect($('[data-service=activites]')).toBeNull();
      expect($('[data-interlude]')).toBeTruthy();
      clic('[data-observer]');
      page.remove();
    }, 120000);
  });
}
