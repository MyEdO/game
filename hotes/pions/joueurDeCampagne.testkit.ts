import { afterAll, beforeAll, describe, expect, it, onTestFinished, vi } from 'vitest';
import { AUTO_SLOT, cleDEmplacement, lireLaSauvegarde, type JeuQuiRelitSesSauvegardes } from '../../src/hote/sauvegardes';
import { ouvrirAuDepartRetenu } from '../../src/hote/departsRetenus.testkit';
import type { PartieDeCampagne } from '../../src/hote/partieDeCampagne';
import type { Stockage } from '../../src/lib/stockage';
import { stockageEnMemoire } from '../../src/lib/stockage.testkit';
import { t } from '../../src/i18n';
import { quitterLAccueil } from './accueil.testkit';
import { combatOuvert } from './combatALEcran';
import { jouerAuClic } from './ecranDeCombat.testkit';
import { poserLEcranDeJsdom } from './ecranDeJsdom.testkit';
import { vecue } from './guide';
import type { pageDeCampagne } from './pageDeCampagne';

type Demarrer = ReturnType<typeof pageDeCampagne>;
/** La page d'un jeu de campagne, et la campagne qu'elle ouvre. */
interface PageDUnJeu { demarrer: Demarrer; partie: PartieDeCampagne }
/** Jusqu'à la fin de l'essai, `partie` s'ouvre sur ses départs retenus. */
function retenirLesDeparts(partie: PartieDeCampagne): void {
  const auDepart = ouvrirAuDepartRetenu(partie);
  vi.spyOn(partie, 'ouvrir').mockImplementation(auDepart);
}
/** La scène montrée au joueur, et son geste qui ouvre, du camp, la carte où choisir la semaine. MyEdO/game#7875 */
export const EN_SCENE = '.grande-scene:not([hidden]) .gs-chrome';
export const AUX_ORDRES = `${EN_SCENE} .gs-de-la-semaine [data-ouvrir="carte"]:not([data-quartier])`;
/** Une prédiction de Destinée à trancher, posée par-dessus la scène (`noyau/instructionDeDestinee.ts`). */
export const PREDICTION = '.vue [data-jeu*="ecartee"]:enabled';
/** Le geste qui ramène au camp la bande passée dans un quartier qu'elle tient. */
export const REVENIR = '.gs-de-la-semaine [data-jeu*="passerChezSoi"]';
/** Ce que la page attend du groupe hors de sa scène, dans l'ordre où elle l'offre : passer la semaine, lire son bilan, mener la fenêtre qui tient la main, attaquer
 *  la bande qu'il croise, lire sa fouille. MyEdO/game#7875 */
export const SUITES: readonly string[] = [
  '[data-semaine-passer]:not([aria-disabled="true"])', '[data-moment-lu]', REVENIR, '[data-bilan-lu]',
  '.vue .plaque.armee[data-jeu*="jetValider"]:enabled', '.vue :is([data-zone], [data-place]) .plaque.armee[data-jeu]:enabled',
  '.vue .gs-fenetre:has([data-jeu*="ecartee"][aria-pressed="true"]) .gs-appel:enabled', PREDICTION, ...['jetValider', 'jetLancer', 'fenetreValider', '"attaquer"'].map((v) => `.vue [data-jeu*='${v}']:enabled`),
  '.vue .gs-fenetre footer [data-jeu]:enabled', '[data-fouille-lue]', '.vue [data-jeu*="fenetreFermer"]:enabled',
];

/** La vie d'une page de l'essai en cours, qui finit avec lui : ses écoutes au document retiendraient la page, et sa partie, d'un essai
 *  au suivant. #8108 */
export const vieDeLEssai = (): AbortSignal => {
  const vie = new AbortController();
  onTestFinished(() => vie.abort());
  return vie.signal;
};

/** Recrute le premier pré-tiré offert à la page `page`, et joue à leur fenêtre les dés de sa dotation, jusqu'au groupe à
 *  composer. #7589 */
export function recruterUnPretire(page: HTMLElement): void {
  const presser = (sel: string) => page.querySelector<HTMLElement>(sel)?.click();
  presser('.gs-panneau [data-jeu*="recruterLeHeros"]');
  expect(page.querySelector('[data-geste=commencer]'), 'la fenêtre des dés, devant le groupe à composer').toBeNull();
  expect(page.querySelector('.vue :is([data-id^="renvoyer/"], [data-id^="modifier/"])'), 'la fenêtre des dés ne compose pas le groupe').toBeNull();
  for (let i = 0; i < 80 && !page.querySelector('[data-geste=commencer]'); i++) {
    presser(['jetValider', 'jetLancer', 'fenetreValider', 'fenetreFermer'].map((v) => `.vue [data-jeu*="${v}"]:enabled`).find((sel) => page.querySelector(sel)) ?? 'rien');
  }
  expect(page.querySelector('[data-geste=commencer]'), 'les dés tombés, le groupe à composer').not.toBeNull();
}

/** La page de la campagne ouverte sur `stockage`, sa partie joueur demandée au lieu `lieu` ; `clic` presse un élément qui
 *  doit être là, sans refus à l'écran. */
export function partieJoueurA({ demarrer, partie }: PageDUnJeu, lieu: string, stockage = stockageEnMemoire(), vie = vieDeLEssai()) {
  retenirLesDeparts(partie);
  const page = document.createElement('main');
  page.dataset.theme = 'campagne';
  document.body.append(page);
  const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
  const clic = (sel: string) => {
    expect($(sel), sel).toBeTruthy();
    $(sel)!.click();
    expect($('.joueur-de-campagne :is(.refus, .gs-refus)')?.textContent ?? null, `refus après ${sel}`).toBeNull();
  };
  demarrer(page, stockage, () => 1, undefined, vie);
  clic('[data-id=observer]');
  clic('[data-panneau=lieux]');
  Array.from(page.querySelectorAll<HTMLElement>('[data-resultats] .gs-ligne')).find((e) => e.textContent?.includes(lieu))!.click();
  clic('[data-jouer-ici]');
  return { page, $, clic };
}

/** Le lieu où la scène montre le groupe. */
const AU_LIEU = '.joueur-de-campagne .gs-au-pied .gs-lieu h1';
/** Le lieu où la carte montre le groupe. */
const SUR_LA_CARTE = '.gs-quartier.camp b';
/** Quitte la partie par le menu de sa scène. */
const quitterParLeMenu = (clic: (sel: string) => void): void => {
  clic(`${EN_SCENE} [data-geste=menu]`);
  clic('.pause [data-jeu*="quitter"]');
};

/** Un trajet d'une journée de `lieu` à `voisin`, joué à la partie joueur, l'image de la page rendue à la main. MyEdO/game#7392 */
export function verifierLeVoyage(jeu: PageDUnJeu, lieu: string, voisin: string) {
  describe('Le voyage à la partie joueur', () => {
    poserLEcranDeJsdom();
    const vie = new AbortController();
    afterAll(() => vie.abort());
    let enRoute: ReturnType<typeof partieJoueurA>;
    beforeAll(() => {
      enRoute = partieJoueurA(jeu, lieu, undefined, vie.signal);
      recruterUnPretire(enRoute.page);
      enRoute.clic('[data-geste=commencer]');
      enRoute.clic(`${EN_SCENE} [data-ouvrir="carte"]`);
      const offert = Array.from(enRoute.page.querySelectorAll<HTMLElement>('.gs-quartier.offert')).find((e) => e.textContent!.includes(voisin));
      expect(offert, 'le lieu voisin').toBeTruthy();
      offert!.click();
    });

    it('« Partir » montre la carte et la journée qui passe avant de calculer, aucun geste ne part avant l’image, puis le tour se joue une fois jusqu’au lieu voisin (MyEdO/game#7392)', async () => {
      const { page, $, clic } = enRoute;
      const images: FrameRequestCallback[] = [];
      vi.stubGlobal('Worker', class {});
      vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => images.push(f));
      const passe = () => [$('.gs-cite .gs-panneau h2')?.textContent, page.querySelectorAll('.gs-cite :is([data-partir], [data-tour], [data-interlude])').length];
      const enCalcul = [t('ecran.cite.passe', { temps: 'journée' }), 0];
      const attendre = (ms: number) => new Promise((suite) => { setTimeout(suite, ms); });
      expect($(SUR_LA_CARTE)?.textContent, 'vu de son lieu').toBe(lieu);
      clic('.gs-cite [data-partir]');
      // Le noir tombe d'abord.
      for (let i = 0; i < 100 && $('.gs-cite [data-partir]'); i++) {
        await attendre(20);
        if ($('.gs-cite [data-partir]')) images.splice(0).forEach((f) => f(0));
      }
      expect([passe(), $(SUR_LA_CARTE)?.textContent], 'la carte, avant le calcul').toEqual([enCalcul, lieu]);
      let calculs = 0, aCoups = 0;
      for (const fin = Date.now() + 90_000; Date.now() < fin && !$('.gs-bilan');) {
        if (images.length) {
          calculs += JSON.stringify(passe()) === JSON.stringify(enCalcul) ? 1 : 0;
          images.splice(0).forEach((f) => f(0));
        } else {
          const suite = ['jetValider', 'jetLancer', 'fenetreValider', 'fenetreFermer'].map((v) => `.joueur-de-campagne .vue [data-jeu*="${v}"]:enabled`).find((sel) => $(sel));
          if (suite) clic(suite);
          else if (JSON.stringify(passe()) === JSON.stringify(enCalcul)) aCoups++;
        }
        await attendre(5);
      }
      expect($('.gs-bilan h1')?.textContent, 'le tour joué une fois, son bilan').toBe(t('ecran.bilan.journee'));
      clic('[data-bilan-lu]');
      expect($(AU_LIEU)?.textContent, 'arrivé').toBe(voisin);
      expect(calculs, 'témoin : le tour, puis une rencontre aux dés du monde').toBeGreaterThan(1);
      expect(aCoups, 'la page reprend la main pendant la rencontre de l’IA (#7689)').toBeGreaterThan(0);
      page.remove();
    });
  });
}

/** La partie du groupe, de l'écran titre à son lieu de départ `depart`. */
export function verifierLEcranTitre(jeu: PageDUnJeu, depart: string) {
  describe('La partie joueur depuis l’écran titre', () => {
    poserLEcranDeJsdom();
    it('de l’écran titre, « Jouer » compose le groupe au lieu de départ ; sa sortie rend le titre, où « Continuer » reprend et « Jouer » avertit (#7541)', () => {
      const page = document.createElement('main');
      document.body.append(page);
      const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
      const clic = (sel: string) => { expect($(sel), sel).not.toBeNull(); $(sel)!.click(); };
      jeu.demarrer(page, stockageEnMemoire(), () => 1, undefined, vieDeLEssai());
      expect($('[data-id=continuer]'), 'rien à reprendre').toBeNull();
      clic('[data-id=jouer]');
      expect($('.gs-fondation .gs-devise')?.textContent).toContain(depart);
      recruterUnPretire(page);
      clic('[data-geste=commencer]');
      expect($(AU_LIEU)?.textContent, 'au lieu de départ').toBe(depart);
      quitterParLeMenu(clic);
      expect($('.joueur-de-campagne')).toBeNull();
      clic('[data-id=continuer]');
      expect($(AU_LIEU)?.textContent, 'reprise').toBe(depart);
      quitterParLeMenu(clic);
      clic('[data-id=jouer]');
      expect($('.joueur-de-campagne'), 'l’avis avant la partie neuve').toBeNull();
      clic('[data-remplacer]');
      expect([$('.gs-fondation .gs-devise')?.textContent, $('.gs-fondation [data-id=commencer]')], 'un groupe neuf à composer').toEqual([expect.stringMatching(/ 0 sur /), null]);
      page.remove();
    });
  });
}

/** La partie du groupe, ouverte au lieu `lieu` de la carte observée. */
export function verifierLaPartieJoueur(jeu: PageDUnJeu, projet: string, lieu: string) {
  describe('La partie joueur de la campagne', () => {
    poserLEcranDeJsdom();
    it('recrute, ouvre la semaine du lieu, revient au même tour et reprend sa partie', () => {
      const stockage = stockageEnMemoire();
      const cle = 'wfrp4.save.' + projet + '-joueur.auto';
      const { page, $, clic } = partieJoueurA(jeu, lieu, stockage);
      const fonder = () => Array.from(page.querySelectorAll<HTMLElement>('.gs-semaine .gs-ligne')).find((b) => b.querySelector('b')?.textContent === 'Fonder une Entreprise')!;
      expect($('.monde')?.hidden).toBe(true);
      expect($('.gs-fondation .gs-devise')?.textContent).toContain(lieu);
      expect($('.gs-fondation [data-id=commencer]'), 'personne ne part encore').toBeNull();
      recruterUnPretire(page);
      clic('[data-geste=commencer]');
      expect(stockage.getItem(cle)).toBeTruthy();
      clic(`${EN_SCENE} [data-interlude]`);
      fonder().click();
      expect($('.gs-semaine .gs-panneau')?.textContent).toContain('Service de coursiers');
      clic('[data-semaine-rester]');
      expect($(AU_LIEU)?.textContent).toBe(lieu);
      quitterParLeMenu(clic);
      expect($('.monde')?.hidden).toBe(false);
      expect($('.monde .gs-lieu p > b')?.textContent).toBe('Tour 1');
      const avant = stockage.getItem(cle);
      clic('[data-jouer-ici]');
      clic('[data-nouvelle]');
      recruterUnPretire(page);
      clic('[data-geste=laisser]');
      expect($('.gs-demande'), 'un groupe entamé : quitter attend une réponse').not.toBeNull();
      clic('[data-geste=continuer]');
      expect([$('.gs-demande'), $('.gs-fondation [data-geste=commencer]')?.textContent], 'la composition reprend').toEqual([null, expect.stringContaining(t('ecran.groupe.partir'))]);
      clic('[data-geste=laisser]');
      clic('[data-geste=abandonner]');
      expect(stockage.getItem(cle)).toBe(avant);
      clic('[data-jouer-ici]');
      clic('[data-reprendre]');
      expect($(AU_LIEU)?.textContent, 'reprise à son lieu').toBe(lieu);
      clic(`${EN_SCENE} [data-interlude]`);
      expect(fonder(), 'sa semaine relue de la sauvegarde').toBeTruthy();
      page.remove();
    });

    it('au groupe à composer, le choix des règles : l’autre cœur rouvre la partie joueur sous lui, ses pré-tirés de la 4e fermés, la raison dite ; un membre recruté, il ne se choisit plus (#7000)', () => {
      const { page, $, clic } = partieJoueurA(jeu, lieu);
      const regles = () => Array.from(page.querySelectorAll<HTMLElement>('.gs-fondation .gs-modes [data-jeu]')).map((b) => [b.textContent!.trim().slice(-2), b.getAttribute('aria-pressed')]);
      expect(regles(), 'la partie joueur sous le cœur du jeu').toEqual([['4e', 'true'], ['5e', 'false']]);
      clic('.gs-fondation .gs-modes [data-jeu*="5e"]');
      expect(regles(), 'rouverte sous la 5e').toEqual([['4e', 'false'], ['5e', 'true']]);
      const recrues = Array.from(page.querySelectorAll<HTMLElement>('.gs-fondation [data-regarde^="pretire/"]')).map((e) => e.dataset.regarde!);
      expect(recrues.length, 'témoin : les pré-tirés de la 4e offerts').toBeGreaterThan(0);
      for (const id of recrues) {
        clic(`.gs-fondation [data-regarde="${id}"]`);
        const prendre = $('.gs-fondation .gs-panneau .gs-appel')!;
        expect([prendre.getAttribute('aria-disabled'), prendre.querySelector('small')?.textContent?.replace(/\u00a0/g, ' ')], 'sous la 5e, le pré-tiré visé de la 4e fermé, la raison dite')
          .toEqual(['true', t('refus.editionHorsCoeur', { edition: '4e', coeur: '5e' }).replace(/\u00a0/g, ' ')]);
      }
      clic('[data-geste=laisser]');
      clic('[data-jouer-ici]');
      expect(regles(), 'une partie joueur neuve, sous le cœur du jeu').toEqual([['4e', 'true'], ['5e', 'false']]);
      recruterUnPretire(page);
      expect(regles(), 'un membre recruté, les règles sont prises').toEqual([]);
      page.remove();
    });
  });
}

type PageDuGroupe = ReturnType<typeof pageDeLaFaction>;
/** Presse à la page `p` ce qu'elle attend du groupe (`SUITES`). */
export const avancer = (p: PageDuGroupe): void => p.clic(SUITES.map((sel) => `.joueur-de-campagne ${sel}`).find((sel) => p.$(sel)) ?? 'une suite');

/** Mène la page `p` et les batailles de son groupe jusqu'à ce que sa scène se montre. */
export function menerALaScene(p: PageDuGroupe): void {
  for (let n = 0; n < 200 && !p.$(AUX_ORDRES); n++) {
    if (combatOuvert()) jouerAuClic(p.$('.joueur-de-campagne .combat')!, () => !combatOuvert());
    else avancer(p);
  }
  expect(p.$(AUX_ORDRES), 'la scène, et les ordres à donner').not.toBeNull();
}

/** La page de la campagne, à groupe qui choisit sa faction, jouée au clic sous jsdom sur `stockage` : chaque partie neuve à
 *  la graine que rend `graine`, relue de son départ retenu (`ouvrirAuDepartRetenu`), son écran titre quitté par « Continuer » sur une partie gardée, sinon par « Jouer », sa semaine 0 déjà vécue, ou `semaineZero` due.
 *  MyEdO/game#5215 */
export function pageDeLaFaction({ demarrer, jeu, partie }: PageDUnJeu & { jeu: JeuQuiRelitSesSauvegardes }, stockage: Stockage = stockageEnMemoire(), graine: () => number = () => 1, semaineZero: 'due' | 'faite' = 'faite') {
  vecue.choisir(semaineZero);
  retenirLesDeparts(partie);
  const duGroupe = { ...jeu, id: jeu.id + '-joueur' };
  const racine = document.createElement('main');
  racine.dataset.theme = 'campagne';
  document.body.replaceChildren(racine);
  demarrer(racine, stockage, graine, undefined, vieDeLEssai());
  quitterLAccueil(racine);
  const $ = (sel: string) => racine.querySelector<HTMLElement>(sel);
  const tous = (sel: string) => [...racine.querySelectorAll<HTMLElement>(sel)];
  /** Clique `cible`, puis exige qu'aucun refus ne s'affiche. */
  const cliquer = (cible: HTMLElement | null) => {
    expect(cible, 'élément rendu').toBeTruthy();
    cible!.click();
    expect($('.joueur-de-campagne .refus')?.textContent ?? null, 'un refus s’affiche').toBeNull();
  };
  /** Regarde la faction par son écu. */
  const regarder = (faction: string) => cliquer($(`.joueur-de-campagne .gs-faction [data-regarde="faction/${faction}"]`));
  return {
    racine, stockage, $, tous, cliquer, regarder,
    clic: (sel: string) => cliquer($(sel)),
    /** L'emplacement où la page garde la partie du groupe. */
    cle: cleDEmplacement(duGroupe, AUTO_SLOT),
    /** La partie du groupe telle que la page la garde, `null` sans sauvegarde. */
    gardee() {
      const save = lireLaSauvegarde(stockage, duGroupe, AUTO_SLOT);
      if (!save) return null;
      const o = partie.recharger(save);
      const etat = o.partie.etat();
      o.partie.fermer();
      return etat;
    },
    /** Regarde la faction, puis fonde sa bande, au niveau conseillé d'un jeu qui en offre. */
    choisir(faction: string) {
      regarder(faction);
      cliquer($(`.joueur-de-campagne .gs-faction [data-id="choisir/${faction}"]:not([aria-disabled="true"])`));
      if ($('[data-geste="jouer-au-niveau"]')) cliquer($('[data-geste="jouer-au-niveau"]'));
    },
    /** Engage le premier chef prêt de la faction choisie. */
    prendreUnChef() { cliquer($('.joueur-de-campagne [data-id^="recruter/chef-pret/"]:enabled')); },
    /** Engage des recrues jusqu'à `n` membres de plus, les moins chères d'abord ou du seul métier `metier`,
     *  celle qui part avec son avance remplacée, sa fuite dite. AA 74 l.201 */
    engager(n: number, metier = '') {
      const membres = () => Number(/(\d+) sur \d+/.exec($('.joueur-de-campagne .gs-fondation .gs-devise')!.textContent!)![1]);
      for (const but = membres() + n; membres() < but;) {
        const avant = membres();
        $(`.joueur-de-campagne .gs-fondation [data-regarde^="recrue/${metier}"]`)?.click();
        const geste = $('.joueur-de-campagne [data-id^="engager/"]:not([aria-disabled="true"])');
        geste!.click();
        expect($('.joueur-de-campagne .gs-refus')?.textContent ?? null).toEqual(membres() === avant ? expect.stringMatching(/ a disparu avec l’argent reçu\.$/) : null);
      }
    },
  };
}
