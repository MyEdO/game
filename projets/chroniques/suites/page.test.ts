// @vitest-environment jsdom
/** La page du projet chroniques jouée au clic (MyEdO/game#5585) : « Tour suivant » joue le tour, la date et le numéro du
 *  tour avancent ; la chronique garde les faits de chaque tour joué, le dernier en tête, que le journal plafonné de l'état
 *  a déjà perdus ; la dernière rencontre jouée se revoit, les deux camps sur le plateau de son premier pas (plan
 *  `docs/plans/2026-12-03-tour-de-campagne.md` § 3.16), le rejeu ouvert puis refermé sans animation en vol. */
import { describe, expect, it, vi } from 'vitest';
import { redigerLEntree } from '../../../src/hote/journal';
import { demarrer } from '../page';
import { jouerLeTour, ouvrir } from '../partie';

/** Les faits rédigés de chacun des `n` premiers tours de la partie à la graine 1, et le journal de son état après eux. */
function temoin(n: number) {
  const o = ouvrir(1);
  try {
    const tours = Array.from({ length: n }, () => jouerLeTour(o).journal.flatMap((e) => (e.sorte === 'tour' ? redigerLEntree(e) ?? [] : [])));
    return { tours, journal: o.partie.etat().journal };
  } finally {
    o.partie.fermer();
  }
}

const page = document.createElement('main');
const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
const date = () => $('.date')!.textContent!;
const chronique = () => [...page.querySelectorAll('.chronique .tour-de-la-chronique')].map((s) => ({
  numero: s.querySelector('.numero')!.textContent, faits: [...s.querySelectorAll('li')].map((li) => li.textContent),
}));

describe('la page du projet chroniques jouée au clic (MyEdO/game#5585)', () => {
  it('trois tours : la date et le tour avancent, la chronique garde chaque tour, le dernier en tête', () => {
    document.body.replaceChildren(page);
    demarrer(page);
    expect(date()).toMatch(/Tour 1$/);
    expect(chronique(), 'aucun tour joué').toEqual([]);
    const avant = date();
    for (let n = 0; n < 3; n++) $('[data-tour]')!.click();
    expect($('.refus'), 'aucun refus').toBeNull();
    expect(date()).toMatch(/Tour 4$/);
    expect(date().replace(/ · Tour \d+$/, ''), 'la date a avancé').not.toBe(avant.replace(/ · Tour \d+$/, ''));

    const { tours, journal } = temoin(3);
    expect(journal.some((e) => e.sorte === 'tour' && e.fait.numero === 1), 'témoin : le journal plafonné de l’état a perdu le tour 1').toBe(false);
    expect(tours.every((faits) => faits.length > 0), 'témoin : chaque tour écrit ses faits').toBe(true);
    expect(chronique(), 'la chronique des trois tours, le dernier en tête').toEqual(tours.map((faits, i) => ({ numero: `Tour ${i + 1}`, faits })).reverse());
  });

  it('deux tours de plus : la dernière rencontre se revoit, les deux camps au plateau de son premier pas', () => {
    for (let n = 0; n < 2; n++) $('[data-tour]')!.click();
    expect($('.refus'), 'aucun refus').toBeNull();
    expect(chronique().map((t) => t.numero), 'cinq tours, le dernier en tête').toEqual(['Tour 5', 'Tour 4', 'Tour 3', 'Tour 2', 'Tour 1']);
    const combat = $('.combat')!;
    const revoir = page.querySelectorAll<HTMLElement>('[data-revoir]');
    expect(revoir.length, 'une rencontre jouée').toBeGreaterThan(0);
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    revoir[0].click();
    expect(combat.hidden, 'le rejeu de la dernière rencontre ouvert').toBe(false);
    const camps = (camp: string) => combat.querySelectorAll(`.plateau .pion.camp-${camp}`).length;
    expect([camps('heros') > 0, camps('ennemi') > 0], 'les deux camps au premier pas').toEqual([true, true]);
    combat.querySelector<HTMLElement>('[data-v="0"]')!.click();
    combat.querySelector<HTMLElement>('#combat-fin')!.click();
    expect(combat.hidden, 'le rejeu fermé').toBe(true);
    expect(vi.getTimerCount(), 'le rejeu fermé ne laisse aucune animation en vol').toBe(0);
    vi.useRealTimers();
  });
});
