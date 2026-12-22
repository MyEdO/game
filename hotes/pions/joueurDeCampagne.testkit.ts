import { describe, expect, it } from 'vitest';
import { stockageEnMemoire } from '../../src/lib/stockage.testkit';
import { t } from '../../src/i18n';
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
      clic('[data-id=jouer]');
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

    it('au groupe à composer, le choix des règles au bout du cartouche : l’autre cœur rouvre la partie joueur sous lui, ses pré-tirés de la 4e fermés ; un membre recruté, chaque valeur fermée, la raison dite, et refusée au clic (#7000)', () => {
      const page = document.createElement('main');
      page.dataset.theme = 'campagne';
      document.body.append(page);
      const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
      const clic = (sel: string) => {
        expect($(sel), sel).toBeTruthy();
        $(sel)!.click();
        expect($('.joueur-de-campagne .refus')?.textContent ?? null, 'un refus s’affiche').toBeNull();
      };
      demarrer(page, stockageEnMemoire());
      clic('[data-id=jouer]');
      clic('[data-panneau=lieux]');
      Array.from(page.querySelectorAll<HTMLElement>('[data-resultats] .ligne-de-liste')).find((e) => e.textContent?.includes(lieu))!.querySelector('button')!.click();
      clic('[data-jouer-ici]');
      const regles = () => Array.from(page.querySelectorAll<HTMLButtonElement>('.joueur-de-campagne .cadre.de-titre [data-primitive="choixDesRegles"] .plaque'));
      const tenues = () => regles().map((b) => [b.textContent, b.classList.contains('armee')]);
      expect(tenues(), 'la partie joueur sous le cœur du jeu').toEqual([['4e', true], ['5e', false]]);
      clic('.joueur-de-campagne .cadre.de-titre [data-jeu*="5e"]');
      expect(tenues(), 'rouverte sous la 5e').toEqual([['4e', false], ['5e', true]]);
      const pretires = Array.from(page.querySelectorAll<HTMLButtonElement>('.joueur-de-campagne [data-jeu*="recruterLeHeros"]'));
      expect(pretires.length, 'témoin : les pré-tirés de la 4e offerts').toBeGreaterThan(0);
      expect(new Set(pretires.map((b) => [b.disabled, b.dataset.bulle].join())), 'sous la 5e, chaque pré-tiré de la 4e fermé, la raison dite')
        .toEqual(new Set([[true, t('refus.editionHorsCoeur', { edition: '4e', coeur: '5e' })].join()]));
      clic('[data-observer]');
      clic('[data-jouer-ici]');
      expect(tenues(), 'une partie joueur neuve, sous le cœur du jeu').toEqual([['4e', true], ['5e', false]]);
      clic('.joueur-de-campagne [data-jeu*="recruterLeHeros"]:enabled');
      const raison = t('ecran.groupe.coeur.refus.groupe');
      expect(regles().map((b) => [b.disabled, b.dataset.bulle]), 'un membre recruté, chaque valeur fermée, la raison dite').toEqual([[true, raison], [true, raison]]);
      const cinq = regles()[1];
      cinq.disabled = false;
      cinq.click();
      expect([$('.joueur-de-campagne .refus')?.textContent, tenues()], 'la valeur reçue malgré tout, refusée au clic, la partie sous la 4e').toEqual([raison, [['4e', true], ['5e', false]]]);
      page.remove();
    }, 120000);
  });
}
