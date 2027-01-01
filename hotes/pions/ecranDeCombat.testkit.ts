/** L'écran de combat des pions en source vivante (`ouvrirLeCombat`) joué au clic comme le joueur (MyEdO/game#5209, #6036), sous des
 *  minuteurs factices (`vi.useFakeTimers`) : après chaque clic, la file des pas se pose jusqu'à la main. */
import { expect, vi } from 'vitest';
import type { Entete } from '../../src/hote/partieDeTest';

/** Le geste qui ferme le récit de la fin du combat : l'appel de sa scène ; en panneaux, le rond de la fin ou la plaque sous la bannière d'issue. */
export const GESTE_DU_RECIT = ':is(.gs-recit .gs-appel, .ecran-plein :is(#fin, [data-piece="issue"]) *)[data-jeu]';
/** Ce qu'une fenêtre ou un récit en scène met en avant, sinon les choix qu'elle laisse à trancher (`fenetreDeScene`, `recitDeScene`). */
const EN_AVANT = ':is(.gs-devant .gs-appel, .gs-fenetre:not(:has(.gs-appel[data-jeu])) .gs-ligne.tenu, .gs-fenetre:not(:has(.gs-appel, .gs-ligne.tenu)) .gs-ligne)[data-jeu]';

/** Le plafond des clics d'une rencontre jouée par l'automate. */
const PLAFOND = 800;

/** Clique `el` comme le joueur : un clic qui remonte. */
export const cliquer = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

/** La distance en cases de `a` à `b` (`x,y`). */
const distance = (a: string, b: string, directe = false) => {
  const [ax, ay] = a.split(',').map(Number);
  const [bx, by] = b.split(',').map(Number);
  return directe ? Math.hypot(ax - bx, ay - by) : Math.max(Math.abs(ax - bx), Math.abs(ay - by));
};

/** La case `x,y` d'un pion désigné : celle que porte son clic (`data-jeu`, `clicDuCombattant`). */
const caseDu = (pion: HTMLElement) => {
  const { x, y } = (JSON.parse(pion.dataset.jeu!) as { args: [{ x: number; y: number }] }).args[0];
  return `${x},${y}`;
};

/** La case au milieu du plateau `plateau`. */
const milieuDuPlateau = (plateau: HTMLElement): string => {
  const cases = [...plateau.querySelectorAll('.case[data-cle]')].map((c) => c.getAttribute('data-cle')!.split(',').map(Number));
  return [0, 1].map((axe) => Math.round((Math.min(...cases.map((c) => c[axe])) + Math.max(...cases.map((c) => c[axe]))) / 2)).join();
};

/** Les clics de l'automate, par genre. */
export type ClicsParGenre = Record<'fenetre' | 'cible' | 'case' | 'offre' | 'fin', number>;

/** Ce que l'automate retient du tour en cours : sa clé (le round et l'actif), son étape, la case visée et les clics
 *  joués sur une cible ou une case ; et, sur toute la rencontre, les clics par genre. */
export interface Memoire { cle: string; etape: number; vers: string | null; essais: number; compte: ClicsParGenre }

/** Rien n'est encore joué. */
export const memoireNeuve = (): Memoire => ({ cle: '', etape: 0, vers: null, essais: 0, compte: { fenetre: 0, cible: 0, case: 0, offre: 0, fin: 0 } });

/** L'enfant de classe `classe` de `parent`. */
const enfant = (parent: Element, classe: string) => [...parent.children].find((e) => e.classList.contains(classe)) as HTMLElement;

/** Les zones de l'écran de combat `racine` (`.combat-ecran`) où l'automate cherche : la main, le plateau et son calque
 *  de pions. */
const zonesDuJeu = (racine: HTMLElement) => {
  const plateau = racine.querySelector<HTMLElement>('.plateau')!;
  return { main: enfant(racine, 'main'), plateau, pions: enfant(plateau, 'pions') };
};

/**
 * Le prochain élément que le joueur presse parmi ceux que l'écran montre : le geste mis en avant d'une fenêtre (jets
 * compris) ou celui qui ferme le récit de la fin du combat (`GESTE_DU_RECIT`), sinon son premier geste, sinon la première carte d'un choix qu'elle laisse à trancher (Dévier ou Subir, qui ouvre sa
 * validation) ; à son tour, une cible désignée (`cible`), un ennemi d'abord, l'attaque armée puis désarmée, une
 * case atteignable qui rapproche l'actif de l'ennemi le plus proche, ou du milieu du plateau sans ennemi en vue, l'attaque encore, puis la fin du tour. `null` :
 * rien à presser.
 */
export function prochainClic(racine: HTMLElement, m: Memoire): Element | null {
  const { main, plateau, pions } = zonesDuJeu(racine);
  const jouables = (zone: Element, sel: string) => [...zone.querySelectorAll(sel)].filter((e) => !e.hasAttribute('disabled'));
  const fenetre = jouables(main, `[data-zone^="fenetre."] .plaque.armee[data-jeu], ${GESTE_DU_RECIT}, ${EN_AVANT}`)[0] ?? jouables(main, '[data-zone="fenetre.gestes"] [data-jeu]')[0]
    ?? jouables(main, '#jet :is([data-place^="fenetre/carte-"], [data-element="choix"]) [data-jeu]:not([aria-pressed="true"])')[0];
  if (fenetre) return (m.compte.fenetre++, fenetre);
  const actif = pions.querySelector<HTMLElement>('.pion.actif.camp-groupe');
  const fin = jouables(main, '[data-id="fin-de-tour"]')[0];
  const cible = jouables(pions, '.pion.ciblable:not(.camp-groupe)[data-jeu]')[0] ?? jouables(pions, '.pion.ciblable[data-jeu]')[0];
  if (!actif || !(fin ?? cible)) return null;
  const cle = `${racine.querySelector('#round')?.textContent}/${actif.dataset.id}`;
  if (m.cle !== cle) Object.assign(m, { cle, etape: 0, vers: null, essais: 0 });
  if (cible && m.essais < 4) return (m.essais++, m.compte.cible++, cible);
  if (!fin) return null;
  const attaque = jouables(main, ':is(#gestes, .gs-attaque) [data-id="attaque"]')[0];
  for (;;) {
    switch (m.etape++) {
      case 0: case 3:
        if (attaque?.getAttribute('aria-pressed') === 'false') return (m.essais = 0, m.compte.offre++, attaque);
        break;
      case 1: case 4:
        if (attaque?.getAttribute('aria-pressed') === 'true') return (m.compte.offre++, attaque);
        break;
      case 2: {
        if (!actif.dataset.jeu) break;
        const ennemis = [...pions.querySelectorAll<HTMLElement>('.pion:not(.camp-groupe):not(.gisant)[data-jeu]')].map(caseDu);
        const buts = ennemis.length ? ennemis : [milieuDuPlateau(plateau)];
        // À égalité de cases, viser au plus droit pour couper la route d'un ennemi qui fuit.
        const proche = (c: string, directe = false) => Math.min(...buts.map((e) => distance(c, e, directe)));
        const vers = m.vers ?? jouables(plateau, '.case.jouable[data-jeu]').map((c) => c.getAttribute('data-cle')!)
          .filter((c) => proche(c) < proche(caseDu(actif))).sort((a, b) => proche(a) - proche(b) || proche(a, true) - proche(b, true))[0] ?? null;
        const la = vers && plateau.querySelector(`.case.jouable[data-cle="${vers}"]`);
        if (la && caseDu(actif) !== vers && m.essais < 3) return (m.etape--, m.vers = vers, m.essais++, m.compte.case++, la);
        m.essais = 0;
        break;
      }
      default: return (m.compte.fin++, fin);
    }
  }
}

/** Joue au clic l'écran de combat en source vivante ouvert dans `ecran` jusqu'à ce que `fini` le dise, au plus `PLAFOND` clics, chaque file
 *  posée jusqu'à la main avant le clic suivant (`poser`), aucun geste refusé ; rend les clics par genre. */
export function jouerAuClic(ecran: HTMLElement, fini: () => boolean, poser: () => void = () => { vi.runAllTimers(); }): ClicsParGenre {
  const m = memoireNeuve();
  poser();
  for (let n = 0; n < PLAFOND && !fini(); n++) {
    const el = prochainClic(ecran.firstElementChild as HTMLElement, m);
    expect(el, `rien à presser après ${n} clics`).toBeTruthy();
    cliquer(el!);
    poser();
    expect(zonesDuJeu(ecran.firstElementChild as HTMLElement).main.querySelector(':scope > .refus')?.textContent ?? null, 'un geste refusé').toBeNull();
  }
  return m.compte;
}

/** La main du joueur est-elle posée : ses zones dessinées, ou un jeu sur le plateau. */
export const mainPosee = (racine: HTMLElement) => !!racine.querySelector('.main')!.innerHTML || !!racine.querySelector('.plateau [data-jeu]');

/** Ce que montre le pas posé : son round, son actif, son journal et la case de chaque pion. */
const signature = (racine: HTMLElement) => [
  racine.querySelector('#round')?.textContent, racine.querySelector('.pion.actif')?.getAttribute('data-id'), racine.querySelectorAll('.chrome-du-combat [data-piece="journal"] p').length,
  ...[...racine.querySelectorAll<HTMLElement>('.pion')].map((p) => `${p.dataset.id}@${p.style.left},${p.style.top}`),
].join('|');

/** Avance les minuteurs un à un jusqu'à ce que la main se pose ou que l'écran se cache, la main absente entre-temps ;
 *  rend le nombre de pas distincts montrés en chemin. */
export function avancerJusquALaMain(ecran: HTMLElement, racine: HTMLElement): number {
  const vus = new Set<string>([signature(racine)]);
  for (let n = 0; n < 2000 && !ecran.hidden && !mainPosee(racine); n++) {
    vi.advanceTimersToNextTimer();
    vus.add(signature(racine));
  }
  return vus.size - 1;
}

/** La plaque armée de la fenêtre que la main montre, ou le geste qui ferme son récit de la fin du combat. */
export const PLAQUE_DE_LA_FENETRE = `.main [data-zone^="fenetre."] .plaque.armee[data-jeu], .main ${GESTE_DU_RECIT}, .main ${EN_AVANT}`;

/** Presse la plaque de la fenêtre que la main montre (`PLAQUE_DE_LA_FENETRE`). */
export const presserLaFenetre = (racine: HTMLElement) => {
  const plaque = racine.querySelector(PLAQUE_DE_LA_FENETRE);
  expect(plaque, 'aucune fenêtre dans la main').toBeTruthy();
  cliquer(plaque!);
};

/** Ouvre le menu de la partie du combat par son rond, puis ses options ; rend la pause posée sur l'écran. */
export function ouvrirLesOptions(racine: Element) {
  cliquer(racine.querySelector('.combat-tete [data-geste="menu"]')!);
  const pause = racine.querySelector<HTMLElement>('.pause')!;
  cliquer(pause.querySelector('.gs-menu [data-pause="options"]')!);
  return pause;
}

/** Referme les options posées sur l'écran de combat. */
export const fermerLesOptions = (racine: Element) => cliquer(racine.querySelector('.gs-options [data-pause="fermer"]')!);

/** « Passer », au rond de la fin du tour tant que le combat se déroule : au chrome d'une issue figée, à la barre
 *  d'attente d'une rencontre vivante. */
export const PASSER = ':is(.chrome-du-combat, .attente-du-tour) #fin [data-jeu]';

/** Presse « Passer » (`PASSER`) ; rend s'il y était. */
export function passer(racine: Element): boolean {
  const rond = racine.querySelector(PASSER);
  if (rond) cliquer(rond);
  return !!rond;
}

/** Où le champ de l'écran de combat `ecran` montre le pied du pion `id`, en pixels depuis son coin. */
export function piedAuChamp(ecran: Element, id: string): [number, number] {
  const [champ, cadre, pion] = ['.champ-de-bataille', '.plateau-cadre', `.pion[data-id="${CSS.escape(id)}"]`].map((s) => ecran.querySelector<HTMLElement>(s)!);
  const k = Number(cadre.style.getPropertyValue('--k'));
  const [, x, y] = /translate\((\S+)px, (\S+)px\)/.exec(cadre.querySelector<HTMLElement>('.plateau')!.style.transform)!.map(Number);
  return [(Number(pion.dataset.px) + x) * k - champ.scrollLeft, (Number(pion.dataset.py) + y) * k - champ.scrollTop];
}

/** Règle la réglette du curseur `id` des options posées à la valeur `valeur`. */
export function reglerLaReglette(racine: Element, id: string, valeur: number) {
  const prise = racine.querySelector<HTMLInputElement>(`.pause [data-id="${id}"] .reglette > input`)!;
  prise.value = String(valeur);
  for (const type of ['input', 'change']) prise.dispatchEvent(new Event(type, { bubbles: true }));
}

/** Règle la cadence de combat à `cadence` dans les options du combat, puis les referme. */
export const basculer = (racine: HTMLElement, cadence: Entete['cadence']) => {
  cliquer(ouvrirLesOptions(racine).querySelector(`[data-id="preference/combat-cadence/${cadence}"]`)!);
  fermerLesOptions(racine);
};
