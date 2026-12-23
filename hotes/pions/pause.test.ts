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
  const valeurs = () => [...place.querySelectorAll<HTMLButtonElement>('[data-id="theme"] button')];
  return { valeurs, choisir: (nom: string) => { valeurs().find((b) => b.textContent === nom)!.click(); return rendu; } };
}

describe('le thème du kit aux options d’une page (#7617)', () => {
  afterEach(() => localStorage.clear());

  it('se lit sous les préférences, celui de la page tenu', () => {
    installerLaPage();
    expect(options().valeurs().map((b) => [b.textContent, b.getAttribute('aria-pressed')])).toEqual([['Clair', 'false'], ['Bois et parchemin', 'true']]);
  });

  it('se pose au clic sans tourner la page du registre, et vaut pour chaque page installée ensuite', () => {
    installerLaPage();
    const tenues = { domaine: 'combat', rangs: [0, 6] };
    expect(options(tenues).choisir('Clair')).toBe(tenues);
    expect(pose()).toBe('clair');
    installerLaPage('bois');
    expect(pose()).toBe('clair');
    expect(options().valeurs().find((b) => b.getAttribute('aria-pressed') === 'true')!.textContent).toBe('Clair');
  });

  it('une page sans choix gardé prend le sien', () => {
    installerLaPage('clair');
    expect(pose()).toBe('clair');
    installerLaPage();
    expect(pose()).toBe('bois');
  });
});
