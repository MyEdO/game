// @vitest-environment jsdom
/** L'accueil de la colonie de Lustrie : le choix des règles avant la fondation. MyEdO/game#7000 */
import { afterEach, describe, expect, it } from 'vitest';
import { entreeDeLAccueil, quitterLAccueil } from '../../../hotes/pions/accueil.testkit';
import { AUTO_SLOT, cleDEmplacement } from '../../../src/hote/sauvegardes';
import { t } from '../../../src/i18n';
import { stockageEnMemoire } from '../../../src/lib/stockage.testkit';
import { pageDeColonie } from '../../../hotes/pions/partieDeGestion';
import { flowFromEffects } from '../../../src/noyau';
import { apres, cycle } from '../cycle';
import { demarrer } from '../page';
import { reprendre } from '../garde.testkit';
import { JEU, recharger, sauver } from '../partie';
import { coucherUnMarcheur } from '../../../src/noyau/marcheurTombe.testkit';
import { immobilises, premierePartie } from '../pilote.testkit';

const regles = () => [...document.querySelectorAll<HTMLElement>('[data-colonie="coeur"]')].map((b) => [b.dataset.coeur, b.classList.contains('armee')]);
const presser = (selecteur: string) => document.querySelector<HTMLElement>(selecteur)!.click();

afterEach(() => { document.body.innerHTML = ''; });

describe('la colonie qui ne s’ouvre pas (MyEdO/game#7810)', () => {
  it('le démarrage échoue, que la page construite dit au joueur', async () => {
    const ouvrirEnEchec = () => { throw new Error('coupure'); };
    const page = pageDeColonie({ titre: 'Lustrie', jeu: JEU, accueil: { sur: '', nom: 'Lustrie', campagne: '' }, introduction: '', ouvrir: ouvrirEnEchec, sauver, recharger, cycle, apres });
    await expect(page(document.createElement('main'), stockageEnMemoire(), 9)).rejects.toThrow('coupure');
  });
});

describe('l’écran titre de Lustrie (MyEdO/game#7160)', () => {
  const ouvrir = (stockage = stockageEnMemoire()) => {
    document.body.innerHTML = '<main id="jeu" data-theme="gestion"></main>';
    demarrer(document.querySelector<HTMLElement>('#jeu')!, stockage, 7);
    return stockage;
  };
  const entrees = () => [...document.querySelectorAll<HTMLButtonElement>('.gs-accueil .gs-au-menu > button')].map((b) => b.dataset.id);
  const principale = () => document.querySelector<HTMLElement>('.gs-accueil .gs-appel')!.dataset.id;

  it('la page s’ouvre sur le titre du jeu, « Jouer » armé, « Options » à la barre ; « Jouer » ouvre la fondation', () => {
    ouvrir();
    const titre = document.querySelector('.gs-accueil > header')!;
    expect(['small', 'h1', 'p'].map((sel) => titre.querySelector(sel)!.lastChild!.textContent)).toEqual(['Warhammer Fantasy', 'Lustrie', 'La colonie']);
    expect(entrees(), 'aucune sauvegarde à continuer').toEqual(['jouer']);
    expect(principale(), '« Jouer » est l’entrée principale').toBe('jouer');
    expect(entreeDeLAccueil(document, 'reglages'), 'les options à la barre').not.toBeNull();
    expect(document.querySelector('.tableau-colonie [data-colonie="fonder"]'), 'la fondation attend derrière le titre').toBeNull();
    entreeDeLAccueil(document, 'jouer')!.click();
    expect(document.querySelector('.gs-accueil'), 'le titre quitté').toBeNull();
    expect(document.querySelector('.tableau-colonie [data-colonie="fonder"]')).not.toBeNull();
  });

  it('une colonie fondée, la page rouverte offre « Continuer » sur sa sauvegarde, qui la charge ; « Options » ouvre les options', () => {
    const stockage = ouvrir();
    quitterLAccueil(document);
    presser('[data-colonie="fonder"]');
    ouvrir(stockage);
    expect(entrees()).toEqual(['continuer', 'jouer']);
    expect(principale(), '« Continuer » est l’entrée principale').toBe('continuer');
    expect(document.querySelector('.gs-accueil .gs-appel small')!.textContent, 'l’instant de la sauvegarde sous « Continuer »').not.toBe('');
    entreeDeLAccueil(document, 'reglages')!.click();
    expect(document.querySelector('.gs-pause .gs-options'), 'les options en scène').not.toBeNull();
    presser('.gs-options [data-touche="Échap"]');
    expect(document.querySelector('.gs-pause .gs-options')).toBeNull();
    entreeDeLAccueil(document, 'continuer')!.click();
    expect(document.querySelector('.gs-accueil'), 'la colonie chargée quitte le titre').toBeNull();
    expect(document.querySelector('.navigation-colonie .de-titre .sous-titre')!.textContent).not.toBe('Fondation de la colonie');
  });

  it('une colonie gardée, « Jouer » avertit que la fondation la remplacera ; « Annuler » rend le titre, la sauvegarde intacte', () => {
    const stockage = ouvrir();
    quitterLAccueil(document);
    presser('[data-colonie="fonder"]');
    const gardee = () => stockage.getItem(cleDEmplacement(JEU, AUTO_SLOT));
    const colonie = gardee();
    ouvrir(stockage);
    entreeDeLAccueil(document, 'jouer')!.click();
    expect(document.querySelector('.tableau-colonie .but-colonie')!.textContent).toContain(t('saveload.slot.auto.remplacee'));
    presser('.tableau-colonie [data-colonie="jeu"]');
    expect(entreeDeLAccueil(document, 'continuer'), 'le titre revenu').not.toBeNull();
    expect(gardee()).toBe(colonie);
  });
});

describe('l’accueil de la colonie de Lustrie', () => {
  it.each([['4e', [['4e', true], ['5e', false]]], ['5e', [['4e', false], ['5e', true]]]] as const)(
    'les règles pressées à %s se tiennent, et la colonie se fonde sous elles',
    (coeur, tenues) => {
      document.body.innerHTML = '<main id="jeu" data-theme="aventure"></main>';
      const stockage = stockageEnMemoire();
      demarrer(document.querySelector<HTMLElement>('#jeu')!, stockage, 7);
      quitterLAccueil(document);
      expect(regles(), 'la 5e du jeu tenue avant tout choix').toEqual([['4e', false], ['5e', true]]);
      presser(`[data-colonie="coeur"][data-coeur="${coeur}"]`);
      expect(regles()).toEqual(tenues);
      presser('[data-colonie="fonder"]');
      const fondee = reprendre(stockage)!;
      try {
        expect(fondee.partie.etat().catalogue.composition.coeur).toBe(coeur);
      } finally { fondee.partie.fermer(); }
    },
  );

  it('le titre est le cartouche du kit : le nom, la fondation en sous-titre, le choix des règles à son bout, puis l’objectif', () => {
    document.body.innerHTML = '<main id="jeu" data-theme="gestion"></main>';
    demarrer(document.querySelector<HTMLElement>('#jeu')!, stockageEnMemoire(), 7);
    quitterLAccueil(document);
    const titre = () => document.querySelector('.navigation-colonie > .cadre.de-titre')!;
    const textes = () => [titre().querySelector('.cartouche .n')!.textContent, titre().querySelector('.cartouche .sous-titre')!.textContent];
    expect(document.querySelector('.navigation-colonie h1'), 'aucun titre nu').toBeNull();
    expect(textes()).toEqual(['Lustrie', 'Fondation de la colonie']);
    expect(titre().querySelector('.cartouche .medaillon'), 'son médaillon').not.toBeNull();
    expect(titre().querySelectorAll('.fond > [data-primitive="choixDesRegles"] [data-colonie="coeur"]')).toHaveLength(2);
    expect(document.querySelector('.tableau-colonie [data-primitive="choixDesRegles"]'), 'plus au parchemin').toBeNull();
    expect(document.querySelector('.tableau-colonie [data-graine]'), 'la graine y reste').not.toBeNull();
    expect(document.querySelector('.tableau-colonie')!.textContent, 'la fondation dite une fois, au cartouche').not.toContain('Fondation de la colonie');
    presser('[data-colonie="fonder"]');
    expect(textes()[0]).toBe('Lustrie');
    expect(textes()[1], 'l’objectif de la semaine').not.toBe('Fondation de la colonie');
    expect(textes()[1]).not.toBe('');
    expect(titre().querySelector('[data-primitive="choixDesRegles"]'), 'le choix ne vaut qu’à la fondation').toBeNull();
    expect(document.querySelector('.navigation-colonie .glose'), 'aucune aide flottante sous le cartouche').toBeNull();
    expect(document.querySelector('.etape-comptoir .decision > .glose:first-child')!.textContent, 'l’aide en tête des décisions').not.toBe('');
    expect(document.querySelector('.navigation-colonie .coin-de-partie [data-geste="menu"]'), 'le rond du menu de la partie').not.toBeNull();
  });

  it('pendant une étape, les pages du comptoir sont des ronds à côté du menu ; sur l’écran plein du lieu, le menu de la partie descend au coin de la scène et les porte', () => {
    document.body.innerHTML = '<main id="jeu" data-theme="gestion"></main>';
    demarrer(document.querySelector<HTMLElement>('#jeu')!, stockageEnMemoire(), 8);
    quitterLAccueil(document);
    presser('[data-colonie="fonder"]');
    const pages = () => [...document.querySelectorAll<HTMLElement>('.navigation-colonie .coin-de-partie [data-colonie]')].map((b) => b.dataset.colonie);
    const sousTitre = () => document.querySelector('.navigation-colonie .de-titre .sous-titre')!.textContent;
    expect(pages()).toEqual(['colonie', 'carte', 'journal']);
    expect(document.querySelector('.outils-colonie'), 'plus de liens flottants sous la page').toBeNull();
    const objectif = sousTitre();
    presser('.navigation-colonie [data-colonie="journal"]');
    expect(sousTitre()).toBe('Journal');
    expect(document.querySelector('.tableau-colonie .gestes [data-colonie="jeu"]'), 'le retour dans ses gestes, au-dessus du journal').not.toBeNull();
    presser('[data-colonie="jeu"]');
    expect(sousTitre()).toBe(objectif);
    for (let i = 0; i < 40 && !document.querySelector('.interlude'); i++) presser('.etape-comptoir .decision button:not(:disabled)');
    expect(document.querySelector('.interlude .ecran-plein'), 'le lieu de l’interlude, en écran plein').not.toBeNull();
    expect(document.querySelector('.navigation-colonie')!.children, 'l’en-tête couvert ne se dessine pas').toHaveLength(0);
    expect(document.querySelectorAll('[data-geste="menu"]'), 'un seul rond du menu de la partie').toHaveLength(1);
    presser('.interlude .scene-fixe > [data-primitive="coins"] > .coin-de-partie [data-geste="menu"]');
    const entrees = () => [...document.querySelectorAll<HTMLElement>('.pause .gs-au-menu > button')].map((b) => b.dataset.pause ?? b.dataset.geste ?? b.dataset.id ?? b.dataset.jeu);
    expect(entrees(), 'reprendre, sauvegarder, les options, les pages du comptoir, le signalement, puis quitter la partie').toEqual(['fermer', 'garder', 'options', 'colonie', 'carte', 'journal', 'signaler', '{"quitter":true}']);
    presser('.pause [data-geste="carte"]');
    expect(document.querySelector('.tableau-colonie .carte-de-la-partie [data-lieu]'), 'la carte s’ouvre depuis le menu').not.toBeNull();
    expect(entrees(), 'le menu se referme').toEqual([]);
    presser('.navigation-colonie .coin-de-partie [data-geste="menu"]');
    expect(entrees(), 'hors de l’écran plein, l’en-tête porte les pages').toEqual(['fermer', 'garder', 'options', 'signaler', '{"quitter":true}']);
    presser(`.pause [data-jeu='{"quitter":true}']`);
    expect(document.querySelector('.gs-accueil h1')!.lastChild!.textContent, 'quitter la partie ramène à l’écran titre').toBe('Lustrie');
    expect(document.querySelector('.navigation-colonie')!.children, 'l’écran titre couvre l’en-tête').toHaveLength(0);
    entreeDeLAccueil(document, 'jouer')!.click();
    expect(document.querySelector('.navigation-colonie .de-titre .sous-titre')!.textContent, '« Jouer » ouvre la fondation d’une colonie neuve').toBe('Fondation de la colonie');
    expect(document.querySelector('.tableau-colonie [data-colonie="jeu"]'), 'que l’on annule').not.toBeNull();
  });

  it('une compagnie à terre sur la route : la fenêtre dit la déroute et sa suite, « Continuer » la ramène au comptoir', () => {
    const { o: partie } = premierePartie(immobilises(coucherUnMarcheur));
    partie.partie.jouerLeFlowDeScene({ flow: flowFromEffects([
      { type: 'ops', on: 'groupe', ops: [{ op: 'condition', id: { id: 'inconscient' }, value: 1 }] },
      { type: 'setTime', heure: (Math.floor(partie.partie.etat().gameTime / 60) + 1) % 24 },
    ]) });
    expect(partie.partie.etat().partyWiped).toBe(true);
    document.body.innerHTML = '<main id="jeu" data-theme="gestion"></main>';
    pageDeColonie({ titre: 'Lustrie', jeu: JEU, accueil: { sur: '', nom: 'Lustrie', campagne: '' }, introduction: '', ouvrir: () => partie, sauver, recharger, cycle, apres })(document.querySelector<HTMLElement>('#jeu')!, stockageEnMemoire(), 9);
    quitterLAccueil(document);
    presser('[data-colonie="fonder"]');
    const etape = () => document.querySelector('.etape-comptoir')?.textContent ?? '';
    expect(etape()).toContain('Déroute sur la route');
    expect(etape()).toContain('rapatrier les colons');
    expect(etape()).not.toMatch(/a péri|Retour au menu/);
    [...document.querySelectorAll<HTMLElement>('.etape-comptoir button')].find((b) => b.textContent!.trim() === 'Continuer')!.click();
    expect(document.querySelector('.tableau-colonie .paysage-colonie'), 'le comptoir retrouvé').not.toBeNull();
  }, 60_000);
});
