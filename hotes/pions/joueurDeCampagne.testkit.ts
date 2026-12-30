import { describe, expect, it, vi } from 'vitest';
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
import { vecue } from './joueurDeCampagne/semaineZero';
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

/** Recrute le premier pré-tiré offert à la page `page`, et joue à leur fenêtre les dés de sa dotation, jusqu'au groupe à
 *  composer. #7589 */
export function recruterUnPretire(page: HTMLElement): void {
  const presser = (sel: string) => page.querySelector<HTMLElement>(sel)?.click();
  presser('[data-jeu*="recruterLeHeros"]:enabled');
  expect(page.querySelector('[data-geste=commencer]'), 'la fenêtre des dés, devant le groupe à composer').toBeNull();
  for (let i = 0; i < 80 && !page.querySelector('[data-geste=commencer]'); i++) {
    presser(['jetValider', 'jetLancer', 'fenetreValider'].map((v) => `.vue [data-jeu*="${v}"]:enabled`).find((sel) => page.querySelector(sel)) ?? 'rien');
  }
  expect(page.querySelector('[data-geste=commencer]'), 'les dés tombés, le groupe à composer').not.toBeNull();
}

/** La page de la campagne ouverte sur `stockage`, sa partie joueur demandée au lieu `lieu` ; `clic` presse un élément qui
 *  doit être là, sans refus à l'écran. */
export function partieJoueurA({ demarrer, partie }: PageDUnJeu, lieu: string, stockage = stockageEnMemoire()) {
  retenirLesDeparts(partie);
  const page = document.createElement('main');
  page.dataset.theme = 'campagne';
  document.body.append(page);
  const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
  const clic = (sel: string) => {
    expect($(sel), sel).toBeTruthy();
    $(sel)!.click();
    expect($('.joueur-de-campagne .refus')?.textContent ?? null, `refus après ${sel}`).toBeNull();
  };
  demarrer(page, stockage, () => 1);
  clic('[data-id=observer]');
  clic('[data-panneau=lieux]');
  Array.from(page.querySelectorAll<HTMLElement>('[data-resultats] .ligne-de-liste')).find((e) => e.textContent?.includes(lieu))!.querySelector('button')!.click();
  clic('[data-jouer-ici]');
  return { page, $, clic };
}

/** Un trajet d'une journée de `lieu` à `voisin`, joué à la partie joueur, l'image de la page rendue à la main. MyEdO/game#7392 */
export function verifierLeVoyage(jeu: PageDUnJeu, lieu: string, voisin: string) {
  describe('Le voyage à la partie joueur', () => {
    poserLEcranDeJsdom();
    it('« Tour suivant » montre la carte du tour et son appel fermé avant de calculer, aucun geste ne part avant l’image, puis le tour se joue une fois jusqu’au lieu voisin (MyEdO/game#7392)', async () => {
      const { page, $, clic } = partieJoueurA(jeu, lieu);
      recruterUnPretire(page);
      clic('[data-geste=commencer]:enabled');
      const images: FrameRequestCallback[] = [];
      let aCoups = 0;
      vi.stubGlobal('Worker', class {});
      vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => images.push(f));
      const peindre = async () => {
        images.splice(0).forEach((f) => f(0));
        for (;;) {
          await new Promise((suite) => { setTimeout(suite, 0); });
          if (images.length || $('.carte-du-tour')!.hidden || JSON.stringify(carte()) !== JSON.stringify(enCalcul)) return;
          aCoups++;
        }
      };
      const depart = () => Array.from(page.querySelectorAll<HTMLElement>('.lieu-ouvert [data-id^="trajet/"]')).find((e) => e.textContent!.includes(voisin))!.querySelector<HTMLElement>('button:enabled')!;
      depart().click();
      expect(depart().getAttribute('aria-pressed'), 'le départ ordonné, pressé').toBe('true');
      clic('.joueur-de-campagne [data-tour]');
      const carte = () => [$('.carte-du-tour')!.hidden, $('.carte-du-tour .cartouche .etiquette')!.textContent, $('.carte-du-tour .appel-de-la-carte button')!.textContent, $('.carte-du-tour .appel-de-la-carte button:enabled'), $('.carte-du-tour [data-observer]:enabled')];
      const enCalcul = [false, 'Tour 1', 'Le tour se joue…', null, null];
      expect(carte(), 'la carte, avant le calcul').toEqual(enCalcul);
      expect($('.joueur-de-campagne .lieu-ouvert'), 'sans le lieu par-dessus').toBeNull();
      $('.carte-du-tour [data-tour]')!.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      expect([images.length, carte()], 'un second clic ne joue rien').toEqual([1, enCalcul]);
      let calculs = 0;
      for (let i = 0; i < 40 && !$('.lieu-ouvert'); i++) {
        if (images.length) {
          expect(carte(), 'la carte tient d’un calcul à l’autre').toEqual(enCalcul);
          calculs++;
          await peindre();
          continue;
        }
        expect($('.carte-du-tour .appel-de-la-carte button')!.textContent, 'le calcul rendu').toBe('Tour suivant');
        expect([$('.joueur-de-campagne .vue :is(.decision-en-scene, [data-piece=fenetre])') !== null, $('.joueur-de-campagne .vue .decor-d-ecran')], 'la fenêtre du tour, sans paysage sur la carte').toEqual([true, null]);
        clic(['jetValider', 'jetLancer', 'fenetreValider'].map((v) => `.joueur-de-campagne .vue [data-jeu*="${v}"]:enabled`).find((sel) => $(sel))!);
      }
      expect($('.lieu-ouvert .de-titre')?.textContent, 'arrivé').toContain(voisin);
      expect(calculs, 'témoin : le tour, puis une rencontre aux dés du monde').toBeGreaterThan(1);
      expect(aCoups, 'la page reprend la main pendant la rencontre de l’IA (#7689)').toBeGreaterThan(0);
      clic('.joueur-de-campagne [data-tour]');
      expect(carte()[1], 'le tour joué une fois').toBe('Tour 2');
      await peindre();
      page.remove();
    }, 120000);
  });
}

/** La partie du groupe, ouverte au lieu `lieu` de la carte observée, et de l'écran titre à son lieu de départ `depart` ;
 *  les dés de l'interlude tombent sous `sousLesDes`. */
export function verifierLaPartieJoueur(jeu: PageDUnJeu, projet: string, lieu: string, depart: string, sousLesDes: (geste: () => void) => void) {
  describe('La partie joueur de la campagne', () => {
    poserLEcranDeJsdom();
    it('recrute, ouvre les activités du lieu, revient au même tour et reprend sa partie', () => {
      const stockage = stockageEnMemoire();
      const cle = 'wfrp4.save.' + projet + '-joueur.auto';
      const { page, $, clic } = partieJoueurA(jeu, lieu, stockage);
      expect($('.monde')?.hidden).toBe(true);
      expect($('.joueur-de-campagne')?.textContent).toContain('partie distincte');
      expect($('[data-geste=commencer]:disabled')).toBeTruthy();
      recruterUnPretire(page);
      clic('[data-geste=commencer]:enabled');
      expect(stockage.getItem(cle)).toBeTruthy();
      clic('[data-interlude]');
      for (let i = 0; i < 10 && !$('[data-service=administration]'); i++) {
        const suite = Array.from(page.querySelectorAll<HTMLElement>('.joueur-de-campagne [data-jeu]:enabled'));
        const suivant = suite.find((x) => x.dataset.jeu?.includes('jetValider')) ?? suite.find((x) => x.dataset.jeu?.includes('jetLancer'));
        if (!suivant && $('.interlude [data-id="fenetreValider@interlude"]')) {
          clic('.interlude [data-id="fenetreValider@interlude"]');
          continue;
        }
        if (!suivant) break;
        sousLesDes(() => suivant.click());
      }
      clic('[data-service=administration]');
      const fonder = Array.from(page.querySelectorAll<HTMLButtonElement>('.services button')).find((b) => b.querySelector('.nom-propre')?.textContent === 'Fonder une Entreprise')!;
      expect(fonder.disabled).toBe(false);
      fonder.click();
      expect($('.services')?.textContent).toContain('Service de coursiers');
      clic('[data-observer]');
      expect($('.monde')?.hidden).toBe(false);
      expect($('.cartouche .etiquette')?.textContent).toBe('Tour 1');
      const avant = stockage.getItem(cle);
      clic('[data-jouer-ici]');
      clic('[data-nouvelle]');
      recruterUnPretire(page);
      clic('[data-a="fermer-panneau"]');
      expect($('.salle-des-recrues'), 'un groupe entamé : quitter attend une réponse').toBeNull();
      clic('[data-geste=continuer]');
      expect($('.salle-des-recrues'), 'la composition reprend').not.toBeNull();
      clic('[data-a="fermer-panneau"]');
      clic('[data-geste=abandonner]');
      expect(stockage.getItem(cle)).toBe(avant);
      clic('[data-jouer-ici]');
      clic('[data-reprendre]');
      expect($('[data-service=administration]')).toBeTruthy();
      expect($('[data-service=journal]'), 'la chronique relue de la sauvegarde').toBeTruthy();
      clic('[data-observer]');
      page.remove();
    }, 120000);

    it('de l’écran titre, « Jouer » compose le groupe au lieu de départ ; sa sortie rend le titre, où « Continuer » reprend et « Jouer » avertit (#7541)', () => {
      const page = document.createElement('main');
      document.body.append(page);
      const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
      const clic = (sel: string) => { expect($(sel), sel).not.toBeNull(); $(sel)!.click(); };
      jeu.demarrer(page, stockageEnMemoire(), () => 1);
      expect($('[data-id=continuer]'), 'rien à reprendre').toBeNull();
      clic('[data-id=jouer]');
      expect($('.affiche-de-campagne .titre')?.textContent).toBe(depart);
      recruterUnPretire(page);
      clic('[data-geste=commencer]:enabled');
      const auLieu = () => $('.joueur-de-campagne .lieu-ouvert .de-titre')?.textContent ?? '';
      expect(auLieu(), 'au lieu de départ').toContain(depart);
      clic('.joueur-de-campagne [data-observer]');
      expect($('.joueur-de-campagne')).toBeNull();
      clic('[data-id=continuer]');
      expect(auLieu(), 'reprise').toContain(depart);
      clic('.joueur-de-campagne [data-observer]');
      clic('[data-id=jouer]');
      expect($('.joueur-de-campagne'), 'l’avis avant la partie neuve').toBeNull();
      clic('[data-remplacer]');
      expect($('[data-geste=commencer]:disabled'), 'un groupe neuf à composer').not.toBeNull();
      page.remove();
    }, 120000);

    it('au groupe à composer, le choix des règles au bout du cartouche : l’autre cœur rouvre la partie joueur sous lui, ses pré-tirés de la 4e fermés ; un membre recruté, chaque valeur fermée sans geste, la raison dite (#7000)', () => {
      const { page, clic } = partieJoueurA(jeu, lieu);
      const regles = () => Array.from(page.querySelectorAll<HTMLButtonElement>('.joueur-de-campagne .cadre.de-titre [data-primitive="choixDesRegles"] .plaque'));
      const tenues = () => regles().map((b) => [b.textContent, b.classList.contains('armee')]);
      expect(tenues(), 'la partie joueur sous le cœur du jeu').toEqual([['4e', true], ['5e', false]]);
      clic('.joueur-de-campagne .cadre.de-titre [data-jeu*="5e"]');
      expect(tenues(), 'rouverte sous la 5e').toEqual([['4e', false], ['5e', true]]);
      const pretires = Array.from(page.querySelectorAll<HTMLButtonElement>('.joueur-de-campagne .gestes-de-la-recrue [data-id^="recruter/"]'));
      expect(pretires.length, 'témoin : les pré-tirés de la 4e offerts').toBeGreaterThan(0);
      expect(new Set(pretires.map((b) => [b.disabled, b.dataset.bulle].join())), 'sous la 5e, le pré-tiré visé de la 4e fermé, la raison dite')
        .toEqual(new Set([[true, t('refus.editionHorsCoeur', { edition: '4e', coeur: '5e' })].join()]));
      clic('[data-a="fermer-panneau"]');
      clic('[data-jouer-ici]');
      expect(tenues(), 'une partie joueur neuve, sous le cœur du jeu').toEqual([['4e', true], ['5e', false]]);
      recruterUnPretire(page);
      const raison = t('ecran.groupe.coeur.refus.groupe');
      expect(regles().map((b) => [b.disabled, b.dataset.bulle, b.dataset.jeu]), 'un membre recruté, chaque valeur fermée sans geste, la raison dite')
        .toEqual([[true, raison, undefined], [true, raison, undefined]]);
      page.remove();
    }, 120000);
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
  demarrer(racine, stockage, graine);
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
  const regarder = (faction: string) => cliquer($(`.joueur-de-campagne .rang-des-ecus [data-id="faction/${faction}"]:enabled`));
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
      cliquer($(`.joueur-de-campagne .fonder [data-id="choisir/${faction}"]:enabled`));
      if ($('[data-geste="jouer-au-niveau"]')) cliquer($('[data-geste="jouer-au-niveau"]'));
    },
    /** Engage le premier chef prêt de la faction choisie. */
    prendreUnChef() { cliquer($('.joueur-de-campagne [data-id^="recruter/chef-pret/"]:enabled')); },
    /** Engage des recrues jusqu'à `n` membres de plus, ou `tout` ce que la bourse paie, les moins chères d'abord ou du seul métier `metier`,
     *  celle qui part avec son avance remplacée, sa fuite dite. AA 09 l.465 */
    engager(n: number | 'tout', metier = '') {
      const membres = () => Number(/(\d+) sur \d+$/.exec($('.joueur-de-campagne .gs-fondation .gs-devise')!.textContent!)![1]);
      for (const but = n === 'tout' ? Infinity : membres() + n; membres() < but;) {
        const avant = membres();
        $(`.joueur-de-campagne .gs-fondation [data-regarde^="recrue/${metier}"]`)?.click();
        const geste = $('.joueur-de-campagne [data-id^="engager/"]:not([aria-disabled="true"])');
        if (!geste && n === 'tout') return;
        geste!.click();
        expect($('.joueur-de-campagne .gs-refus')?.textContent ?? null).toEqual(membres() === avant ? expect.stringMatching(/ a disparu avec l’argent reçu\.$/) : null);
      }
    },
  };
}
