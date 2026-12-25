// @vitest-environment jsdom
/** La page du projet chroniques jouée au clic (MyEdO/game#5585, MyEdO/game#5858) : « Tour suivant » joue le tour, la date
 *  et le numéro du tour du cartouche avancent ; le panneau de la chronique garde les faits de chaque tour joué, le dernier
 *  en tête, que le journal plafonné de l'état a déjà perdus ; les compagnies de la partie sont chacune un pion de la
 *  carte et une carte du socle ; la dernière rencontre jouée se revoit depuis le panneau des rencontres, les deux camps
 *  sur le plateau de son premier pas (plan `docs/plans/2026-12-03-tour-de-campagne.md` § 3.16), le rejeu ouvert puis
 *  refermé. La chronique de la page doit rendre les faits du journal que chaque tour rend (`partie.jouerLeTour`) ; les
 *  tests se suivent dans l'ordre, un tour par test, chacun continuant la partie du précédent. */
import { describe, expect, it } from 'vitest';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
import { passer, GESTE_DU_RECIT } from '../../../hotes/pions/ecranDeCombat.testkit';
import { redigerLEntree } from '../../../src/hote/journal';
import { dansLaChronique } from '../../../src/hote/partieDeCampagne';
import { demarrer } from '../page';
import { partie } from '../partie';

/** Les faits rédigés de chaque tour que la page joue, lus au journal qu'il rend. */
const tours: string[][] = [];
const { jouerLeTour } = partie;
partie.jouerLeTour = (o) => {
  const joue = jouerLeTour(o);
  tours.push(joue.journal.flatMap((e) => (dansLaChronique(e) ? redigerLEntree(e) ?? [] : [])));
  return joue;
};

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
  let avant = '';
  it('« Observer le monde » ouvre la partie au tour 1, sa chronique vide', () => {
    document.body.replaceChildren(page);
    demarrer(page, undefined, () => 1);
    $('[data-id="observer"]')!.click();
    expect($('.hud .cartouche')?.textContent).toContain('Le Reikland');
    expect(tour()).toBe('Tour 1');
    expect(chronique(), 'aucun tour joué').toEqual([]);
    avant = date();
  }, 60_000);

  it('un tour : le tour avance, la chronique garde le tour joué', () => {
    $('[data-tour]')!.click();
    expect($('.avertissement-de-la-carte'), 'aucun refus').toBeNull();
    expect(tour()).toBe('Tour 2');
    expect(tours.map((faits) => faits.length > 0), 'le tour 1 écrit ses faits').toEqual([true]);
    expect(chronique(), 'la chronique du premier tour').toEqual([{ numero: 'Tour 1', faits: tours[0] }]);
  }, 120_000);

  it('deux tours : la date avance, la chronique garde chaque tour, le dernier en tête', () => {
    $('[data-tour]')!.click();
    expect($('.avertissement-de-la-carte'), 'aucun refus').toBeNull();
    expect(tour()).toBe('Tour 3');
    expect(date(), 'la date a avancé').not.toBe(avant);
    const pions = [...page.querySelectorAll<SVGGElement>('svg.carte-du-monde .pion-de-compagnie')].map((g) => g.dataset.compagnie);
    expect(pions.length, 'les compagnies de la partie en pions').toBeGreaterThan(0);
    expect([...page.querySelectorAll<HTMLElement>('.socle-compagnie [data-choisir-compagnie]')].map((b) => b.dataset.choisirCompagnie), 'une carte du socle par pion').toEqual(pions);
    expect(tours.map((faits) => faits.length > 0), 'le tour 2 écrit ses faits').toEqual([true, true]);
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
    passer(combat);
    combat.querySelector<HTMLElement>(GESTE_DU_RECIT)!.click();
    expect(combat.hidden, 'le rejeu fermé').toBe(true);
  }, 60_000);
});
