// @vitest-environment jsdom
/** La page de l'Atelier des villes s'ouvre sur la ville que nomme l'id de son document, sans défaut : sans ville
 *  demandée, elle liste les villes servies ; une ville qui n'est pas servie ouvre une alerte qui ramène à la liste. Un
 *  problème signalé emporte la ville telle que l'Atelier la tient. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pageDAtelierDeVille } from '../../../hotes/pions/pageDAtelierDeVille';
import { SIGNALER } from '../../../hotes/pions/signalement';
import { preparerVilleDuCommun } from '../../../src/hote/partieDuCommun';
import { lireLeSignalement } from '../../../src/hote/signalement';
import { documentDeVille, maison } from '../../../src/scenes/fixtures/villeDEssai.testkit';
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
  afterEach(() => {
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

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

  it('un problème signalé emporte la ville telle qu’elle est tracée, que l’Atelier rouvre à l’identique', async () => {
    const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('confirm', () => true);
    const depot = () => Promise.resolve({ ville: documentDeVille([maison('a', [4, 4, 12, 10]), maison('b', [20, 4, 28, 10])]) as unknown, ecriture: { ouvrir() {}, geste() {}, envoyer() {}, suivre() {} } });
    await pageDAtelierDeVille({ trace, formulaire, ville: 'bourg', selection: 'b', depot });
    $('[data-supprimer]').click();
    let enregistre: Blob | undefined;
    vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    vi.spyOn(URL, 'createObjectURL').mockImplementation((b) => { enregistre = b as Blob; return 'blob:'; });
    $(`[data-geste="${SIGNALER}"]`).click();
    expect($('.avis-du-signalement').textContent).toContain('votre travail');
    $('[data-signalement="enregistrer"]').click();
    $('[data-signalement="fermer"]').click();
    const { ouvrage, parties } = lireLeSignalement(await enregistre!.text());
    expect([ouvrage!.nom, parties]).toEqual(['bourg', []]);
    const { ville } = preparerVilleDuCommun(JSON.parse(ouvrage!.contenu));
    expect(ville.secteurs.map((s) => s.emprises.map((e) => e.id))).toEqual([['a']]);
  });
});
