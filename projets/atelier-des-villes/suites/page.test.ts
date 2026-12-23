// @vitest-environment jsdom
/** La page de l'Atelier des villes s'ouvre sur la ville que nomme l'id de son document, sans défaut : sans ville
 *  demandée, elle liste les villes servies ; une ville qui n'est pas servie ouvre une alerte qui ramène à la liste. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pageDAtelierDeVille } from '../../../hotes/pions/pageDAtelierDeVille';
import { formulaire, trace } from '../atelier';

const SERVIES = {
  'scenario-du-bourg': { base: 'villes/bourg', label: 'Le Bourg', releve: false, document: 'bourg' },
  'scenario-du-port': { base: 'port', label: 'Le Port', releve: true, document: 'port' },
};

describe('page de l’Atelier des villes', () => {
  beforeEach(() => {
    document.body.innerHTML = '<main data-theme="atelier-de-ville"></main>';
    vi.stubGlobal('fetch', vi.fn(async (chemin: string) => {
      if (chemin !== 'vues/villes.json') return new Response(null, { status: 404 });
      return new Response(JSON.stringify(SERVIES));
    }));
  });
  afterEach(() => vi.unstubAllGlobals());

  it('sans ville demandée, liste les villes servies, chacune par l’id de son document', async () => {
    await pageDAtelierDeVille({ trace, formulaire });
    const liens = [...document.querySelectorAll<HTMLAnchorElement>('main a')];
    expect(liens.map((a) => [a.textContent, a.getAttribute('href')])).toEqual([['Le Bourg', '?ville=bourg'], ['Le Port', '?ville=port']]);
  });

  it('une ville qui n’est pas servie ouvre une alerte qui ramène à la liste, sans rien lire d’autre', async () => {
    await pageDAtelierDeVille({ trace, formulaire, ville: 'scenario-du-port' });
    const alerte = document.querySelector('main [role="alert"]');
    expect(alerte?.textContent).toContain('Ville inconnue : scenario-du-port');
    expect(alerte?.querySelector('a')?.getAttribute('href')).toBe('?');
    expect(vi.mocked(fetch).mock.calls.map(([chemin]) => chemin)).toEqual(['vues/villes.json']);
  });
});
