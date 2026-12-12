// @vitest-environment jsdom
// MyEdO/game#5742
import { describe, expect, it } from 'vitest';
import { installerLaPage, racineDeLaPage } from './page';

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
});
