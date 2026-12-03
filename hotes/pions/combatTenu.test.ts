// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import type { IssueDuCombat } from '../../src/hote/combat';
import { reglerUnePreference } from '../../src/hote/preferences';
import { preferenceDef } from '../../src/noyau/preferences';
import type { Entete } from '../../src/hote/partieDeTest';
import { ouvrirLeCombatTenu } from './combatTenu';
import type { DessinsDeLHote } from './elements';
import { partieDuScenario } from './partie.testkit';

/** Les dessins de l'hôte de test : aucun tracé, un portrait par id. */
const DESSINS: DessinsDeLHote = {
  icone: () => '', fond: () => '', paysage: () => '', portrait: (id) => `<i data-combattant="${id}"></i>`,
  motifs: { largeur: 100, hauteur: 100, dessins: {} }, decor: { largeur: 100, hauteur: 64 },
};

/** Le plafond des clics d'une rencontre jouée par l'automate. */
const PLAFOND = 800;

/** « La salle et le réduit » à la graine 3, en cadence `cadence`, ouverte au combat tenu dans un écran du document. */
function tenir(cadence: Entete['cadence']) {
  const ouverte = partieDuScenario('salle-et-reduit', 3, cadence);
  const ecran = document.createElement('div');
  document.body.replaceChildren(ecran);
  let issue: IssueDuCombat | null = null;
  ouvrirLeCombatTenu(ecran, { ...ouverte, lignes: 0, jour: null }, [ouverte.lancement], { habillage: {}, dessins: DESSINS, stockage: null, fin: (i) => { issue = i; } });
  return { ecran, issue: () => issue, fermer: () => ouverte.partie.fermer() };
}

/** Clique `el` comme le joueur : un clic qui remonte. */
const cliquer = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));

/** La distance en cases de `a` à `b` (`x,y`). */
const distance = (a: string, b: string) => {
  const [ax, ay] = a.split(',').map(Number);
  const [bx, by] = b.split(',').map(Number);
  return Math.max(Math.abs(ax - bx), Math.abs(ay - by));
};

/** Ce que l'automate retient du tour en cours : sa clé (le round et l'actif), son étape, la case visée et les clics
 *  joués sur une cible ou une case ; et, sur toute la rencontre, les clics par genre. */
interface Memoire { cle: string; etape: number; vers: string | null; essais: number; compte: Record<'fenetre' | 'cible' | 'case' | 'offre' | 'fin', number> }

/**
 * Le prochain élément que le joueur presse parmi ceux que l'écran montre : le geste mis en avant d'une fenêtre (jets
 * compris), sinon son premier geste ; à son tour, une cible désignée (`visable`), l'attaque armée puis désarmée, une
 * case atteignable qui rapproche l'actif de l'ennemi le plus proche, l'attaque encore, puis la fin du tour. `null` :
 * rien à presser.
 */
function prochainClic(racine: HTMLElement, m: Memoire): Element | null {
  const jouables = (sel: string) => [...racine.querySelectorAll(sel)].filter((e) => !e.hasAttribute('disabled'));
  const fenetre = jouables('[data-zone^="fenetre."] .plaque.armee[data-jeu]')[0] ?? jouables('[data-zone="fenetre.gestes"] [data-jeu]')[0];
  if (fenetre) return (m.compte.fenetre++, fenetre);
  const fin = jouables('[data-zone="combat.offres"] [data-id="fin-de-tour"]')[0];
  const actif = racine.querySelector<HTMLElement>('.pion.actif.camp-heros');
  if (!fin || !actif) return null;
  const cle = `${racine.querySelector('[data-zone="combat.tour"]')?.textContent}/${actif.dataset.id}`;
  if (m.cle !== cle) Object.assign(m, { cle, etape: 0, vers: null, essais: 0 });
  const cible = jouables('.pion.visable:not(.camp-heros)[data-jeu]')[0];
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
        const ennemis = [...racine.querySelectorAll<HTMLElement>('.pion:not(.camp-heros):not(.gisant)')].map((p) => p.dataset.case!);
        const proche = (c: string) => Math.min(...ennemis.map((e) => distance(c, e)));
        const vers = m.vers ?? jouables('.case.jouable[data-jeu]').map((c) => c.getAttribute('data-cle')!)
          .filter((c) => proche(c) < proche(actif.dataset.case!)).sort((a, b) => proche(a) - proche(b))[0] ?? null;
        const la = vers && racine.querySelector(`.case.jouable[data-cle="${vers}"]`);
        if (la && actif.dataset.case !== vers && m.essais < 3) return (m.etape--, m.vers = vers, m.essais++, m.compte.case++, la);
        m.essais = 0;
        break;
      }
      default: return (m.compte.fin++, fin);
    }
  }
}

/** Joue au clic la rencontre de `t` jusqu'à son issue, au plus `PLAFOND` clics ; rend l'issue et les clics par genre. */
function jouerAuClic(t: ReturnType<typeof tenir>) {
  const m: Memoire = { cle: '', etape: 0, vers: null, essais: 0, compte: { fenetre: 0, cible: 0, case: 0, offre: 0, fin: 0 } };
  for (let n = 0; n < PLAFOND && !t.issue(); n++) {
    const el = prochainClic(t.ecran.firstElementChild as HTMLElement, m);
    expect(el, `rien à presser après ${n} clics`).toBeTruthy();
    cliquer(el!);
    expect(t.ecran.querySelector('.zones-tenues > .refus')?.textContent ?? null, 'un geste refusé').toBeNull();
  }
  return { issue: t.issue(), compte: m.compte };
}

describe('le combat tenu de « La salle et le réduit » joué au clic dans les pions (#5209)', () => {
  const cadence = preferenceDef('combat-cadence')!.get();
  afterEach(() => { reglerUnePreference(null, 'combat-cadence', cadence); });

  for (const mode of ['manuel', 'rapide'] as const) {
    it(`en cadence ${mode}, chaque geste pressé à l'écran (fenêtre, cible, case, fin du tour) mène la rencontre à son issue, rendue au projet`, () => {
      const t = tenir(mode);
      try {
        const { issue, compte } = jouerAuClic(t);
        expect(issue?.issue, JSON.stringify(compte)).toMatch(/^(victoire|defaite)$/);
        expect(compte.case, 'aucune case atteignable pressée').toBeGreaterThan(0);
        expect(compte.cible, 'aucune cible pressée').toBeGreaterThan(0);
        expect(issue!.pas.some((p) => p.coups.length > 0), 'aucun coup relevé').toBe(true);
        expect(t.ecran.hidden, 'l’écran reste ouvert après l’issue').toBe(true);
      } finally {
        t.fermer();
      }
    });
  }

  it('basculée de manuel à auto au tour d’un héros, la rencontre avance seule jusqu’à son écran de fin, puis rend son issue', () => {
    const t = tenir('manuel');
    try {
      const racine = t.ecran.firstElementChild as HTMLElement;
      for (let n = 0; n < 5 && !racine.querySelector('.pion.actif.camp-heros'); n++) cliquer(racine.querySelector('[data-zone^="fenetre."] .plaque.armee[data-jeu]')!);
      expect(racine.querySelector('[data-zone="combat.offres"] [data-id="fin-de-tour"]:not([disabled])'), 'le tour n’est pas celui d’un héros').toBeTruthy();
      cliquer(racine.querySelector('.cadence [data-id="preference/combat-cadence/auto"]')!);
      for (let n = 0; n < 5 && !t.issue(); n++) {
        const fin = racine.querySelector('[data-zone^="fenetre."] .plaque.armee[data-jeu]');
        expect(fin, 'la rencontre ne va pas seule à son écran de fin').toBeTruthy();
        cliquer(fin!);
      }
      expect(t.issue()?.issue).toMatch(/^(victoire|defaite)$/);
    } finally {
      t.fermer();
    }
  });
});
