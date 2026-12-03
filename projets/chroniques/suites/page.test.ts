// @vitest-environment jsdom
/** La page du projet chroniques jouée au clic (MyEdO/game#5585) : « Tour suivant » joue le tour, la date et le numéro du
 *  tour avancent ; chaque rencontre jouée se revoit, le rejeu ouvert sur ses pas, puis refermé. */
import { describe, expect, it } from 'vitest';
import { demarrer } from '../page';

describe('la page du projet chroniques jouée au clic (MyEdO/game#5585)', () => {
  it('trois tours : la date et le tour avancent, une rencontre jouée se revoit sur ses pas', () => {
    const page = document.createElement('main');
    document.body.replaceChildren(page);
    demarrer(page);
    const $ = (sel: string) => page.querySelector<HTMLElement>(sel);
    const date = () => $('.date')!.textContent!;
    expect(date()).toMatch(/Tour 1$/);
    const avant = date();
    for (let n = 0; n < 3; n++) $('[data-tour]')!.click();
    expect($('.refus'), 'aucun refus').toBeNull();
    expect(date()).toMatch(/Tour 4$/);
    expect(date().replace(/ · Tour \d+$/, ''), 'la date a avancé').not.toBe(avant.replace(/ · Tour \d+$/, ''));
    const revoir = page.querySelectorAll<HTMLElement>('[data-revoir]');
    expect(revoir.length, 'une rencontre jouée').toBeGreaterThan(0);
    revoir[0].click();
    const combat = $('.combat')!;
    expect(combat.hidden, 'le rejeu ouvert').toBe(false);
    expect(combat.querySelectorAll('.plateau .pion').length, 'les pions du premier pas').toBeGreaterThan(0);
    combat.querySelector<HTMLElement>('[data-v="0"]')!.click();
    combat.querySelector<HTMLElement>('#combat-fin')!.click();
    expect(combat.hidden, 'le rejeu fermé').toBe(true);
  });
});
