// @vitest-environment jsdom
/** Le premier lancement de Grisefosse : le choix des règles avant toute partie écrite, puis « Recommencer ». MyEdO/game#7000 */
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest';
import { tenirLeCombat } from '../../../hotes/pions/combatALEcran';
import { preferenceDef } from '../../../src/noyau/index';
import { demarrer } from './main';
import { charger, CLE_DE_LA_SAUVEGARDE } from './sauvegarde';

const carton = () => document.querySelector('.carton');
const regles = () => [...document.querySelectorAll<HTMLElement>('.carton [data-a="reset"][data-k]')].map((b) => [b.dataset.k, b.classList.contains('armee')]);
const presser = (selecteur: string) => document.querySelector<HTMLElement>(selecteur)!.click();

describe('le premier lancement de Grisefosse, avant que sa partie s’ouvre (MyEdO/game#7810)', () => {
  afterEach(() => { vi.unstubAllGlobals(); });

  /** Ouvre la page sans partie gardée ; rend ce que sa première image peinte déclenche. */
  const ouvrir = () => {
    localStorage.clear();
    document.body.innerHTML = '<main id="jeu" data-theme="aventure"></main><div id="toast"></div>';
    const images: FrameRequestCallback[] = [];
    vi.stubGlobal('Worker', class {});
    vi.stubGlobal('requestAnimationFrame', (f: FrameRequestCallback) => images.push(f));
    demarrer();
    return async () => {
      images.splice(0).forEach((f) => f(0));
      await new Promise((suite) => { setTimeout(suite, 0); });
    };
  };
  const hameau = () => document.querySelector('.panorama')!.innerHTML;
  const compagnie = () => document.querySelectorAll('.socle-compagnie .carte').length;

  it('le carton des règles se montre sur le hameau en ruine, puis la partie s’ouvre derrière lui, au même hameau', async () => {
    const peindre = ouvrir();
    expect([regles(), compagnie()]).toEqual([[['4e', false], ['5e', true]], 0]);
    const avant = hameau();
    document.querySelector<HTMLElement>('.carton [data-a="reset-ok"]')!.focus();
    await peindre();
    expect((document.activeElement as HTMLElement).dataset.a, 'le clavier reste où il était').toBe('reset-ok');
    expect([regles(), compagnie()]).toEqual([[['4e', false], ['5e', true]], 4]);
    expect(hameau()).toBe(avant);
  });

  it('« Commencer » avant la première image ouvre la partie choisie, qu’elle ne remplace pas', async () => {
    const peindre = ouvrir();
    presser('.carton [data-a="reset"][data-k="4e"]');
    presser('.carton [data-a="reset-ok"]');
    const choisie = document.querySelector('.socle-compagnie')!.innerHTML;
    await peindre();
    expect([carton(), compagnie()]).toEqual([null, 4]);
    expect(document.querySelector('.socle-compagnie')!.innerHTML).toBe(choisie);
    expect(charger()!.etat.catalogue.composition.coeur).toBe('4e');
  });
});

describe('le premier lancement de Grisefosse', () => {
  beforeAll(() => {
    localStorage.clear();
    document.body.innerHTML = '<main id="jeu" data-theme="aventure"></main>';
    demarrer();
  });

  it('sans partie gardée, le carton des règles s’ouvre, la 5e tenue, sans « Garder ma partie » ; Échap ne le ferme pas, et rien n’est écrit', () => {
    expect(regles()).toEqual([['4e', false], ['5e', true]]);
    expect(carton()!.querySelector('[data-a="fermer"]')).toBeNull();
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(carton()).not.toBeNull();
    expect(localStorage.getItem(CLE_DE_LA_SAUVEGARDE)).toBeNull();
  });

  it('la 4e pressée se tient sans rien écrire ; « Commencer » ouvre la partie sous la 4e et l’écrit', () => {
    presser('.carton [data-a="reset"][data-k="4e"]');
    expect(regles()).toEqual([['4e', true], ['5e', false]]);
    expect(localStorage.getItem(CLE_DE_LA_SAUVEGARDE)).toBeNull();
    presser('.carton [data-a="reset-ok"]');
    expect(carton()).toBeNull();
    expect(charger()?.etat.catalogue.composition.coeur).toBe('4e');
  });

  it('« Recommencer » des réglages d’une partie gardée offre de la garder, la 4e de la partie tenue', () => {
    presser('[data-a="reglages"]');
    presser('.pause [data-geste="reset"]');
    expect(regles()).toEqual([['4e', true], ['5e', false]]);
    expect(carton()!.querySelector('[data-a="fermer"]')).not.toBeNull();
  });

  it('les options du hameau montrent et gardent la cadence du joueur, que le hameau joue en automatique une fois la pause fermée', () => {
    const cadence = preferenceDef('combat-cadence')!;
    const pressee = () => document.querySelector('.pause [data-id^="preference/combat-cadence/"][aria-pressed="true"]')?.textContent;
    presser('.carton [data-a="fermer"]');
    presser('[data-a="reglages"]');
    presser('.pause [data-pause="options"]');
    expect(pressee()).toBe('Manuel');
    presser('.pause [data-id="preference/son-coupe/true"]');
    expect(JSON.parse(localStorage.getItem('wfrp4.prefs')!)).toEqual({ 'son-coupe': true });
    document.body.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }));
    expect(cadence.get()).toBe('auto');
  });

  it('sous un combat, la page ne joue aucun de ses gestes ; le combat fermé, elle les rejoue (MyEdO/game#5826)', () => {
    const ecran = document.createElement('div');
    document.body.append(ecran);
    tenirLeCombat(ecran);
    presser('[data-a="reglages"]');
    expect(document.querySelector<HTMLElement>('.pause')!.hidden).toBe(true);
    ecran.remove();
    presser('[data-a="reglages"]');
    expect(document.querySelector<HTMLElement>('.pause')!.hidden).toBe(false);
  });

  it('retirée, la page laisse son échelle à celle qui la remplace (MyEdO/game#5041)', () => {
    document.body.replaceChildren();
    document.documentElement.style.setProperty('--echelle', '2');
    window.dispatchEvent(new Event('resize'));
    expect(document.documentElement.style.getPropertyValue('--echelle')).toBe('2');
  });
});
