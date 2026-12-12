// @vitest-environment jsdom
/** La page du projet chroniques jouée au clic (MyEdO/game#5585, MyEdO/game#5858) : « Tour suivant » joue le tour, la date
 *  et le numéro du tour du cartouche avancent ; le panneau de la chronique garde les faits de chaque tour joué, le dernier
 *  en tête, que le journal plafonné de l'état a déjà perdus ; les compagnies de la partie sont chacune un pion de la
 *  carte et une carte du socle ; la dernière rencontre jouée se revoit depuis le panneau des rencontres, les deux camps
 *  sur le plateau de son premier pas (plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.16), le rejeu ouvert puis
 *  refermé. Un témoin joue d'abord les deux mêmes tours dans une partie à part, de même graine, un tour par test, dont la
 *  chronique de la page doit rendre les faits ; les tests de la page suivent dans l'ordre, un tour par test, chacun
 *  continuant la partie du précédent. */
import { describe, expect, it } from 'vitest';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { ouvrirLesOptions, GESTE_DU_RECIT } from '../../../hotes/pions/ecranDeCombat.testkit';
import { redigerLEntree } from '../../../src/hote/journal';
import { dansLaChronique } from '../../../src/hote/partieDeCampagne';
import { demarrer } from '../page';
import { jouerLeTour, ouvrir } from '../partie';

/** La partie témoin à la graine 1, ouverte par le premier test du témoin et fermée par le second. */
let temoin: ReturnType<typeof ouvrir>;
/** Les faits rédigés d'un tour de la partie `o`. */
const faitsDuTour = (o: ReturnType<typeof ouvrir>) => jouerLeTour(o).journal.flatMap((e) => (dansLaChronique(e) ? redigerLEntree(e) ?? [] : []));

/** Les faits du témoin, tour par tour : posés par ses tests, lus par ceux des tours de la page. */
const tours: string[][] = [];

const page = document.createElement('main');
const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
/** La date et l'heure du cartouche, et son tour. */
const date = () => $('.cartouche .sous-titre')!.textContent!;
const tour = () => $('.cartouche .etiquette')!.textContent!;
/** Ouvre le panneau `id` de la page s'il ne l'est pas. */
const ouvrirLePanneau = (id: string) => {
  if ($(`[data-panneau="${id}"]`)!.getAttribute('aria-pressed') !== 'true') $(`[data-panneau="${id}"]`)!.click();
};
const chronique = () => {
  ouvrirLePanneau('chronique');
  return [...page.querySelectorAll('.panneau-de-la-carte .tour-de-la-chronique')].map((s) => ({
    numero: s.querySelector('.numero')!.textContent, faits: [...s.querySelectorAll('li')].map((li) => li.textContent),
  }));
};

describe('la page du projet chroniques jouée au clic (MyEdO/game#5585)', () => {
  poserLEcranDeJsdom();
  it('témoin : le premier tour d’une partie à part écrit ses faits', () => {
    temoin = ouvrir(1);
    tours.push(faitsDuTour(temoin));
    expect(tours[0].length, 'témoin : le tour 1 écrit ses faits').toBeGreaterThan(0);
  }, 60_000);

  it('témoin : au deuxième tour, le journal plafonné a perdu le tour 1, le tour 2 écrit ses faits', () => {
    try {
      tours.push(faitsDuTour(temoin));
      expect(temoin.partie.etat().journal.some((e) => e.sorte === 'tour' && e.fait.numero === 1), 'témoin : le journal plafonné de l’état a perdu le tour 1').toBe(false);
      expect(tours[1].length, 'témoin : le tour 2 écrit ses faits').toBeGreaterThan(0);
    } finally {
      temoin.partie.fermer();
    }
  }, 60_000);

  let avant = '';
  it('un tour : le tour avance, la chronique garde le tour joué', () => {
    document.body.replaceChildren(page);
    demarrer(page);
    expect($('.hud .cartouche')?.textContent).toContain('Le Reikland');
    expect(tour()).toBe('Tour 1');
    expect(chronique(), 'aucun tour joué').toEqual([]);
    avant = date();
    $('[data-tour]')!.click();
    expect($('.avertissement-de-la-carte'), 'aucun refus').toBeNull();
    expect(tour()).toBe('Tour 2');
    expect(chronique(), 'la chronique du premier tour').toEqual([{ numero: 'Tour 1', faits: tours[0] }]);
  }, 60_000);

  it('deux tours : la date avance, la chronique garde chaque tour, le dernier en tête', () => {
    $('[data-tour]')!.click();
    expect($('.avertissement-de-la-carte'), 'aucun refus').toBeNull();
    expect(tour()).toBe('Tour 3');
    expect(date(), 'la date a avancé').not.toBe(avant);
    const pions = [...page.querySelectorAll<SVGGElement>('svg.carte-du-monde .pion-de-compagnie')].map((g) => g.dataset.compagnie);
    expect(pions.length, 'les compagnies de la partie en pions').toBeGreaterThan(0);
    expect([...page.querySelectorAll<HTMLElement>('.socle-compagnie [data-choisir-compagnie]')].map((b) => b.dataset.choisirCompagnie), 'une carte du socle par pion').toEqual(pions);
    expect(chronique(), 'la chronique des deux tours, le dernier en tête').toEqual(tours.map((faits, i) => ({ numero: `Tour ${i + 1}`, faits })).reverse());
  }, 60_000);

  it('un tour de plus : la dernière rencontre se revoit, les deux camps au plateau de son premier pas', () => {
    $('[data-tour]')!.click();
    expect($('.avertissement-de-la-carte'), 'aucun refus').toBeNull();
    expect(chronique().map((t) => t.numero), 'trois tours, le dernier en tête').toEqual(['Tour 3', 'Tour 2', 'Tour 1']);
    const combat = $('.combat')!;
    ouvrirLePanneau('rencontres');
    const revoir = page.querySelectorAll<HTMLElement>('.panneau-de-la-carte [data-revoir]');
    expect(revoir.length, 'une rencontre jouée').toBeGreaterThan(0);
    revoir[0].click();
    expect(combat.hidden, 'le rejeu de la dernière rencontre ouvert').toBe(false);
    const camps = (camp: string) => combat.querySelectorAll(`.plateau .pion.camp-${camp}`).length;
    expect([camps('heros') > 0, camps('ennemi') > 0], 'les deux camps au premier pas').toEqual([true, true]);
    ouvrirLesOptions(combat).querySelector<HTMLElement>('[data-v="0"]')!.click();
    combat.querySelector<HTMLElement>(GESTE_DU_RECIT)!.click();
    expect(combat.hidden, 'le rejeu fermé').toBe(true);
  }, 60_000);
});
