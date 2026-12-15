// @vitest-environment jsdom
// MyEdO/game#5742
import { describe, expect, it } from 'vitest';
import { dessinsDeLaPage, installerLaPage, racineDeLaPage } from './page';
import { partieDuScenario } from './partie.testkit';

describe('la page de l’hôte 2D', () => {
  it('trouve le conteneur du thème sans connaître le nom du projet (#5236)', () => {
    const racine = document.createElement('main');
    racine.dataset.theme = 'campagne';
    const jeu = document.createElement('div');
    jeu.id = 'jeu';
    for (const conteneur of [racine, jeu]) {
      document.body.replaceChildren(conteneur);
      expect(racineDeLaPage()).toBe(conteneur);
    }
    document.body.replaceChildren();
    expect(racineDeLaPage).toThrow('racine de la page');
  });

  it('installée, elle pose les textures du kit, bois et parchemin, que ses fonds lisent', () => {
    const racine = document.documentElement.style;
    racine.removeProperty('--tex-bois');
    racine.removeProperty('--tex-parchemin');
    installerLaPage();
    expect(['--tex-bois', '--tex-parchemin'].map((v) => racine.getPropertyValue(v).startsWith('url("data:image/svg+xml,'))).toEqual([true, true]);
  });

  it('dessine le portrait d’un combattant à la taille que le gabarit demande, au défaut sans elle (#6916)', () => {
    const o = partieDuScenario('salle-et-reduit', 7, 'auto');
    const d = dessinsDeLaPage(() => o.partie.etat());
    const id = o.partie.etat().party[0].id;
    const taille = (html: string) => new DOMParser().parseFromString(html, 'text/html').querySelector('[data-primitive="portrait"]')?.classList;
    o.partie.fermer();
    expect((['menu', 'petit', 'affiche'] as const).map((x) => taille(d.portrait(id, x))?.contains(x))).toEqual([true, true, true]);
    expect(taille(d.portrait(id))?.contains('moyen')).toBe(true);
  });
});
