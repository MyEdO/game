/** Le combat tenu des pions (`ouvrirLeCombatTenu`) joué au clic comme le joueur (MyEdO/game#5209). */
import { expect } from 'vitest';

/** Le plafond des clics d'une rencontre jouée par l'automate. */
const PLAFOND = 800;

/** Clique `el` comme le joueur : un clic qui remonte. */
export const cliquer = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

/** La distance en cases de `a` à `b` (`x,y`). */
const distance = (a: string, b: string) => {
  const [ax, ay] = a.split(',').map(Number);
  const [bx, by] = b.split(',').map(Number);
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
};

/** La case `x,y` d'un pion désigné : celle que porte son clic (`data-jeu`, `clicDuCombattant`). */
const caseDu = (pion: HTMLElement) => {
  const { x, y } = (JSON.parse(pion.dataset.jeu!) as { args: [{ x: number; y: number }] }).args[0];
  return `${x},${y}`;
};

/** Les clics de l'automate, par genre. */
export type ClicsParGenre = Record<'fenetre' | 'cible' | 'case' | 'offre' | 'fin', number>;

/** Ce que l'automate retient du tour en cours : sa clé (le round et l'actif), son étape, la case visée et les clics
 *  joués sur une cible ou une case ; et, sur toute la rencontre, les clics par genre. */
interface Memoire { cle: string; etape: number; vers: string | null; essais: number; compte: ClicsParGenre }

/**
 * Le prochain élément que le joueur presse parmi ceux que l'écran montre : le geste mis en avant d'une fenêtre (jets
 * compris), sinon son premier geste, sinon la première valeur d'un réglage qu'elle laisse à trancher (le choix d'une
 * étape, Dévier ou Subir, qui ouvre sa validation) ; à son tour, une cible désignée (`cible`), l'attaque armée puis désarmée, une
 * case atteignable qui rapproche l'actif de l'ennemi le plus proche, l'attaque encore, puis la fin du tour. `null` :
 * rien à presser.
 */
function prochainClic(racine: HTMLElement, m: Memoire): Element | null {
  const jouables = (sel: string) => [...racine.querySelectorAll(sel)].filter((e) => !e.hasAttribute('disabled'));
  const fenetre = jouables('[data-zone^="fenetre."] .plaque.armee[data-jeu]')[0] ?? jouables('[data-zone="fenetre.gestes"] [data-jeu]')[0]
    ?? jouables('[data-zone="fenetre.reglages"] [data-jeu]:not([aria-pressed="true"])')[0];
  if (fenetre) return (m.compte.fenetre++, fenetre);
  const fin = jouables('[data-zone="combat.offres"] [data-id="fin-de-tour"]')[0];
  const actif = racine.querySelector<HTMLElement>('.pion.actif.camp-heros');
  if (!fin || !actif) return null;
  const cle = `${racine.querySelector('[data-zone="combat.tour"]')?.textContent}/${actif.dataset.id}`;
  if (m.cle !== cle) Object.assign(m, { cle, etape: 0, vers: null, essais: 0 });
  const cible = jouables('.pion.cible:not(.camp-heros)[data-jeu]')[0];
  if (cible && m.essais < 4) return (m.essais++, m.compte.cible++, cible);
  const attaque = jouables('[data-zone="combat.offres"] [data-id="attaque"]')[0];
  for (;;) {
    switch (m.etape++) {
      case 0: case 3:
        if (attaque?.getAttribute('aria-pressed') === 'false') return (m.essais = 0, m.compte.offre++, attaque);
        break;
      case 1: case 4:
        if (attaque?.getAttribute('aria-pressed') === 'true') return (m.compte.offre++, attaque);
        break;
      case 2: {
        const ennemis = [...racine.querySelectorAll<HTMLElement>('.pion:not(.camp-heros):not(.gisant)[data-jeu]')].map(caseDu);
        const proche = (c: string) => Math.min(...ennemis.map((e) => distance(c, e)));
        const vers = m.vers ?? jouables('.case.jouable[data-jeu]').map((c) => c.getAttribute('data-cle')!)
          .filter((c) => proche(c) < proche(caseDu(actif))).sort((a, b) => proche(a) - proche(b))[0] ?? null;
        const la = vers && racine.querySelector(`.case.jouable[data-cle="${vers}"]`);
        if (la && caseDu(actif) !== vers && m.essais < 3) return (m.etape--, m.vers = vers, m.essais++, m.compte.case++, la);
        m.essais = 0;
        break;
      }
      default: return (m.compte.fin++, fin);
    }
  }
}

/** Joue au clic le combat tenu ouvert dans `ecran` jusqu'à ce que `fini` le dise, au plus `PLAFOND` clics, aucun geste
 *  refusé ; rend les clics par genre. */
export function jouerAuClic(ecran: HTMLElement, fini: () => boolean): ClicsParGenre {
  const m: Memoire = { cle: '', etape: 0, vers: null, essais: 0, compte: { fenetre: 0, cible: 0, case: 0, offre: 0, fin: 0 } };
  for (let n = 0; n < PLAFOND && !fini(); n++) {
    const el = prochainClic(ecran.firstElementChild as HTMLElement, m);
    expect(el, `rien à presser après ${n} clics`).toBeTruthy();
    cliquer(el!);
    expect(ecran.querySelector('.zones-tenues > .refus')?.textContent ?? null, 'un geste refusé').toBeNull();
  }
  return m.compte;
}
