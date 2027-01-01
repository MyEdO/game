// @vitest-environment jsdom
// MyEdO/game#7981
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGES } from '../../scripts/web/accueil/accueil';
import { ESSAIS, monterLesEssais } from '../kit/animation/essais';
import type { Allure } from '../kit/animation/pose';
import { troupesDEssai } from './animation';

const troupes = troupesDEssai(), acteurs = troupes.flatMap((s) => s.groupes.flatMap((g) => g.acteurs));

describe('la page du studio d’animation', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.stubGlobal('IntersectionObserver', class { observe() {} });
    vi.stubGlobal('requestAnimationFrame', () => 0);
  });
  afterEach(() => void vi.unstubAllGlobals());

  it('pose une toile par figurine de la galerie, un onglet à toucher par autre essai, et filtre ses figurines', () => {
    const page = document.createElement('main');
    monterLesEssais(page, troupes);
    const onglets = (etat = '') => [...page.querySelectorAll<HTMLElement>(`[data-a="essai"]${etat}`)].map((t) => t.dataset.k);
    expect([...page.querySelectorAll<HTMLElement>('[data-acteur]')].map((t) => t.dataset.acteur)).toEqual(acteurs.map((a) => a.id));
    expect(onglets()).toEqual(Object.keys(ESSAIS));
    expect(onglets('[aria-pressed="true"]')).toEqual(['marche']);
    page.querySelector<HTMLElement>('[data-k="charge"]')!.click();
    expect(onglets('[aria-pressed="true"]')).toEqual(['charge']);
    const recherche = page.querySelector<HTMLInputElement>('[data-recherche]')!;
    recherche.value = 'Loup';
    recherche.dispatchEvent(new Event('input'));
    expect(page.querySelectorAll('[data-cherche]:not([hidden])').length).toBeLessThan(acteurs.length);
    expect(page.querySelector('[data-acteur="loup"]')!.closest('[hidden]')).toBeNull();
  });

  it('joue chaque essai sur un humanoïde, un orc de trois quarts et une bête, ses mains à une place finie', () => {
    for (const id of ['humain-homme', 'orc', 'loup']) for (const [nom, { allure }] of Object.entries(ESSAIS)) for (const ms of [0, 700, 1900]) {
      const { mains, marche }: Allure = allure(acteurs.find((a) => a.id === id)!.corps(), ms);
      expect([...(mains ?? []).flatMap((m) => m.ou), marche?.chemin ?? 0].every(Number.isFinite), `${id} ${nom} ${ms}`).toBe(true);
    }
  });

  it('se publie au site des pages', () => {
    expect(PAGES).toContainEqual(expect.objectContaining({ dossier: 'animation', construire: 'hotes/pions/animation/construire.mjs' }));
  });
});
