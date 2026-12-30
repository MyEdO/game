// @vitest-environment jsdom
/** La page du projet chroniques jouée au clic (MyEdO/game#5585, MyEdO/game#5858) : « Tour suivant » joue le tour, la date
 *  et le numéro du tour du cartouche avancent ; le panneau de la chronique garde les faits de chaque tour joué, le dernier
 *  en tête, que le journal plafonné de l'état a déjà perdus ; les compagnies de la partie sont chacune un pion de la
 *  carte et une carte du socle ; les rencontres, résumées sans combat, se lisent au panneau des rencontres
 *  (MyEdO/game#5982). La chronique de la page doit rendre les faits du journal que chaque tour rend (`partie.jouerLeTour`) ; les
 *  tests se suivent dans l'ordre, un tour par test, chacun continuant la partie du précédent. */
import { describe, expect, it } from 'vitest';
import { poserLEcranDeJsdom } from '../../../hotes/pions/ecranDeJsdom.testkit';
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
/** La date et l'heure que dit la carte, et son tour. */
const date = () => $('.gs-lieu p > span')!.textContent!;
const tour = () => $('.gs-lieu p > b')!.textContent!;
/** Ouvre le panneau `id` de la page s'il ne l'est pas. */
const ouvrirLePanneau = (id: string) => {
  if ($(`[data-panneau="${id}"]`)!.getAttribute('aria-pressed') !== 'true') $(`[data-panneau="${id}"]`)!.click();
};
const chronique = () => {
  ouvrirLePanneau('chronique');
  const tours: { numero: string; faits: string[] }[] = [];
  for (const el of page.querySelectorAll('.panneau-de-la-carte .gs-corps > :is(h3, h3 ~ p)')) {
    if (el.tagName === 'H3') tours.push({ numero: el.textContent!, faits: [] });
    else tours[tours.length - 1].faits.push(el.textContent!);
  }
  return tours;
};

describe('la page du projet chroniques jouée au clic (MyEdO/game#5585)', () => {
  poserLEcranDeJsdom();
  let avant = '';
  it('« Observer le monde » ouvre la partie au tour 1, sa chronique vide', () => {
    document.body.replaceChildren(page);
    demarrer(page, undefined, () => 1);
    $('[data-id="observer"]')!.click();
    expect($('.gs-lieu h1')?.textContent).toBe('Le Reikland');
    expect(tour()).toBe('Tour 1');
    expect(chronique(), 'aucun tour joué').toEqual([]);
    avant = date();
  }, 60_000);

  it('un tour : le tour avance, la chronique garde le tour joué', () => {
    $('[data-tour]')!.click();
    expect($('.gs-refus'), 'aucun refus').toBeNull();
    expect(tour()).toBe('Tour 2');
    expect(tours.map((faits) => faits.length > 0), 'le tour 1 écrit ses faits').toEqual([true]);
    expect(chronique(), 'la chronique du premier tour').toEqual([{ numero: 'Tour 1', faits: tours[0] }]);
  }, 120_000);

  it('deux tours : la date avance, la chronique garde chaque tour, le dernier en tête', () => {
    $('[data-tour]')!.click();
    expect($('.gs-refus'), 'aucun refus').toBeNull();
    expect(tour()).toBe('Tour 3');
    expect(date(), 'la date a avancé').not.toBe(avant);
    const pions = [...page.querySelectorAll<SVGGElement>('svg.carte-du-monde .pion-de-compagnie')].map((g) => g.dataset.compagnie);
    expect(pions.length, 'les compagnies de la partie en pions').toBeGreaterThan(0);
    page.querySelector<HTMLElement>('.gs-barre [data-panneau="compagnies"]')!.click();
    expect([...page.querySelectorAll<HTMLElement>('.panneau-de-la-carte [data-choisir-compagnie]')].map((b) => b.dataset.choisirCompagnie), 'une ligne de liste par pion').toEqual(pions);
    page.querySelector<HTMLElement>('.panneau-de-la-carte [data-lacher]')!.click();
    expect(tours.map((faits) => faits.length > 0), 'le tour 2 écrit ses faits').toEqual([true, true]);
    expect(chronique(), 'la chronique des deux tours, le dernier en tête').toEqual(tours.map((faits, i) => ({ numero: `Tour ${i + 1}`, faits })).reverse());
  }, 60_000);

  it('un tour de plus : ses rencontres, résumées sans combat, se lisent au panneau et se marquent à la carte, sans rien à revoir', () => {
    $('[data-tour]')!.click();
    expect($('.gs-refus'), 'aucun refus').toBeNull();
    expect(chronique().map((t) => t.numero), 'trois tours, le dernier en tête').toEqual(['Tour 3', 'Tour 2', 'Tour 1']);
    ouvrirLePanneau('rencontres');
    const lues = [...page.querySelectorAll('.panneau-de-la-carte .gs-ligne')].map((l) => l.textContent!);
    expect(lues.some((l) => l.includes('Tour 3') && l.includes(' contre ')), 'une rencontre du dernier tour, ses camps').toBe(true);
    expect(page.querySelectorAll('svg.carte-du-monde g.rencontre').length, 'celles du dernier tour à la carte').toBe(lues.filter((l) => l.includes('Tour 3')).length);
    expect(page.querySelectorAll('[data-revoir]').length, 'aucun combat à revoir').toBe(0);
  }, 60_000);
});
