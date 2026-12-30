// @vitest-environment jsdom
// MyEdO/game#7617
import { afterEach, describe, expect, it } from 'vitest';
import { partieDuScenario } from './partie.testkit';
import { dessinsDeLaPage, installerLaPage } from './page';
import { clicAuxOptions, menuDeLaPage, poserLesOptions, type OptionsTenues } from './pause';

const dessins = dessinsDeLaPage(() => partieDuScenario('salle-et-reduit', 7, 'auto').partie.etat());
const menu = menuDeLaPage(null, null, null, () => false);
const pose = () => document.documentElement.dataset.themeDuKit;

function options(tenues: OptionsTenues = { rangs: [0] }) {
  const place = document.createElement('div');
  document.body.replaceChildren(place);
  let rendu = tenues;
  place.addEventListener('click', (ev) => { rendu = clicAuxOptions(tenues, ev) ?? { rangs: [] }; });
  poserLesOptions(place, menu, tenues, dessins, () => undefined);
  const pas = (sens: 0 | 1) => place.querySelectorAll<HTMLButtonElement>('[data-id="theme"] button')[sens];
  const lu = () => [pas(0).ariaLabel, place.querySelector('[data-id="theme"] .choix b')!.textContent, pas(1).ariaLabel];
  return { pas, lu, passer: (sens: 0 | 1) => { pas(sens).click(); return rendu; } };
}

describe('le thème du kit aux options d’une page (#7617)', () => {
  afterEach(() => localStorage.clear());

  it('se lit sous les préférences, celui de la page tenu', () => {
    installerLaPage();
    const { lu, pas } = options();
    expect(lu()).toEqual(['Malepierre', 'Bois', null]);
    expect(pas(1).disabled).toBe(true);
  });

  it('se pose au clic sans tourner la page du registre, et vaut pour chaque page installée ensuite', () => {
    installerLaPage();
    const tenues = { domaine: 'combat', rangs: [0, 6] };
    expect(options(tenues).passer(0)).toBe(tenues);
    expect(pose()).toBe('malepierre');
    installerLaPage('bois');
    expect(pose()).toBe('malepierre');
    expect(options().lu()).toEqual(['Lustrie', 'Malepierre', 'Bois']);
  });

  it('une page sans choix gardé prend le sien', () => {
    installerLaPage('clair');
    expect(pose()).toBe('clair');
    installerLaPage('empire');
    expect(options().lu()).not.toContain('Bois');
    localStorage.setItem('wfrp4.theme', 'bois');
    installerLaPage('empire');
    expect(pose(), 'le bois, choisi ailleurs, cède à celui de la page').toBe('empire');
    localStorage.clear();
    installerLaPage();
    expect(pose()).toBeUndefined();
  });
});
