// @vitest-environment jsdom
// MyEdO/game#7981
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PAGES } from '../../scripts/web/accueil/accueil';
import { ESSAIS, monterLesEssais } from '../kit/animation/essais';
import type { Allure } from '../kit/animation/pose';
import { magieDEssai, troupesDEssai } from './animation';

const troupes = troupesDEssai(), acteurs = troupes.flatMap((s) => s.groupes.flatMap((g) => g.acteurs));

describe('la page du studio d’animation', () => {
  beforeEach(() => {
    vi.stubGlobal('matchMedia', () => ({ matches: true }));
    vi.stubGlobal('IntersectionObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('requestAnimationFrame', () => 0);
  });
  afterEach(() => void vi.unstubAllGlobals());

  it('pose une toile par figurine de la galerie, un onglet à toucher par autre essai, et filtre ses figurines', () => {
    const page = document.createElement('main');
    monterLesEssais(page, troupes, magieDEssai());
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

  it('compare les domaines de la galerie au même instant, sans perdre la figurine recherchée', () => {
    const page = document.createElement('main'), magie = magieDEssai();
    monterLesEssais(page, troupes, magie);
    const saisir = (champ: string, valeur: string) => {
      const entree = page.querySelector<HTMLInputElement>(champ)!;
      entree.value = valeur;
      entree.dispatchEvent(new Event('input'));
    };
    saisir('[data-recherche]', 'Loup');
    page.querySelector<HTMLElement>('[data-a="domaines"]')!.click();
    expect([...page.querySelectorAll<HTMLElement>('[data-domaine]')].map((t) => t.dataset.domaine)).toEqual(magie.domaines.map((d) => d.id));
    expect(page.querySelector('[data-a="lecture"]')!.textContent).toBe('Lecture');
    saisir('[data-recherche]', 'Haute magie');
    expect(page.querySelectorAll('[data-cherche]:not([hidden])')).toHaveLength(1);
    expect(page.querySelector('[data-domaine="haute-magie"]')!.closest('[hidden]')).toBeNull();
    saisir('[data-temps] input', '800');
    expect(page.querySelector('output')!.textContent).toBe('800 ms');
    page.querySelector<HTMLElement>('[data-a="gestes"]')!.click();
    expect(page.querySelector<HTMLInputElement>('[data-recherche]')!.value).toBe('Loup');
  });

  it('joue chaque essai sur un humanoïde, un orc de trois quarts et une bête, ses mains à une place finie', () => {
    for (const id of ['humain-homme', 'orc', 'loup']) for (const [nom, { allure }] of Object.entries(ESSAIS)) for (const ms of [0, 700, 1900]) {
      const { mains, marche }: Allure = allure(acteurs.find((a) => a.id === id)!.corps(), ms);
      expect([...(mains ?? []).flatMap((m) => m.ou), marche?.chemin ?? 0].every(Number.isFinite), `${id} ${nom} ${ms}`).toBe(true);
    }
  });

  it('le loup prend son élan, referme sa gueule à la frappe et replie ses pattes à terre', () => {
    const corps = acteurs.find((a) => a.id === 'loup')!.corps();
    const [elan, bond, choc, repos] = [500, 680, 760, 1750].map((t) => ESSAIS.frappe.allure(corps, t));
    expect(elan.bassin![0]).toBeLessThan(0);
    expect(bond.visage!.ouvre).toBeGreaterThan(0.9);
    expect(choc.visage!.ouvre).toBe(0);
    expect(choc.bassin![0]).toBeGreaterThan(0);
    expect(repos.bassin![0]).toBe(0);
    expect(ESSAIS.tombe.allure(corps, 2100).plie).toBe(1);
  });

  it('se publie au site des pages', () => {
    expect(PAGES).toContainEqual(expect.objectContaining({ dossier: 'animation', construire: 'hotes/pions/animation/construire.mjs' }));
  });
});
