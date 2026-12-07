// @vitest-environment jsdom
// MyEdO/game#5742
import { describe, expect, it } from 'vitest';
import { installerLaPage } from './page';

describe('la page de l’hôte 2D', () => {
  it('installée, elle pose les textures du kit, bois et parchemin, que ses fonds lisent', () => {
    const racine = document.documentElement.style;
    racine.removeProperty('--tex-bois');
    racine.removeProperty('--tex-parchemin');
    installerLaPage();
    expect(['--tex-bois', '--tex-parchemin'].map((v) => racine.getPropertyValue(v).startsWith('url("data:image/svg+xml,'))).toEqual([true, true]);
  });
});
