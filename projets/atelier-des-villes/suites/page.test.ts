// @vitest-environment jsdom
/** La page de l'Atelier des villes s'ouvre sur la ville que nomme l'id de son document, sans défaut : sans ville
 *  demandée, elle liste les villes servies ; une ville qui n'est pas servie ouvre une alerte qui ramène à la liste. Un
 *  problème signalé emporte la ville telle que l'Atelier la tient. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { pageDAtelierDeVille } from '../../../hotes/pions/pageDAtelierDeVille';
import * as immersion from '../../../hotes/pions/immersion';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { mapLights } from '../../../src/noyau/monde/vision';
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

  it.each([404, 500])('lecture des habitants en HTTP %i lors de l’ouverture de l’aperçu', async (status) => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('fetch', vi.fn(async (chemin: string) => {
      if (chemin === 'vues/villes.json') return Response.json(SERVIES);
      if (chemin === 'port/releve/atelier.json') return Response.json({ pixelVersMonde: [[1, 0, 0], [0, 1, 0]], centre: { x: 0, z: 0 }, largeur: 10 });
      if (chemin === 'villes/port/habitants') return new Response(null, { status });
      throw new Error(chemin);
    }));
    const ville = documentDeVille([maison('a', [4, 4, 12, 10])]);
    const depot = async () => ({ ville, ecriture: { ouvrir() {}, geste() {}, envoyer() {}, suivre() {} } });
    const ouverture = vi.spyOn(immersion, 'ouvrirLaScene').mockRejectedValue(new Error('Arrêt avant rendu'));
    await pageDAtelierDeVille({ trace, formulaire, ville: 'port', selection: 'a', depot });
    document.querySelector<HTMLButtonElement>('[data-voir]')!.click();
    const volet = document.querySelector<HTMLDetailsElement>('[data-habitants]')!;
    if (status === 404) {
      await vi.waitFor(() => expect(ouverture).toHaveBeenCalledOnce());
      expect(ouverture.mock.calls[0][6]!.population).toBeUndefined();
      expect(volet.hidden).toBe(true);
    } else {
      await vi.waitFor(() => expect(document.querySelector('.apercu-du-trace [role="alert"]')?.textContent).toContain('HTTP 500'));
      expect(ouverture).not.toHaveBeenCalled();
      expect(volet.hidden).toBe(false);
    }
  });

  it('l’aperçu éclaire avec le ton choisi dans le volet et le rayon du modèle', async () => {
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    const ville = documentDeVille([maison('a', [4, 4, 12, 10])]);
    ville.secteurs[0].decors.push({ id: 'lampe', kind: 'prop', decor: { id: 'chandelier' }, pos: { x: 4, y: 3 } });
    const depot = async () => ({ ville, ecriture: { ouvrir() {}, geste() {}, envoyer() {}, suivre() {} } });
    const ouverture = vi.spyOn(immersion, 'ouvrirLaScene').mockRejectedValue(new Error('Arrêt avant rendu'));
    await pageDAtelierDeVille({ trace, formulaire, ville: 'bourg', selection: 'a', depot });
    const volet = document.querySelector<HTMLDetailsElement>('[data-interieur]')!;
    volet.open = true;
    volet.dispatchEvent(new Event('toggle'));
    volet.querySelector<HTMLButtonElement>('[data-dedans-id="lampe"]')!.click();
    const ton = volet.querySelector<HTMLSelectElement>('[data-ton-du-meuble]')!;
    ton.value = 'flamme-argentee';
    ton.dispatchEvent(new Event('change'));
    document.querySelector<HTMLButtonElement>('[data-voir]')!.click();
    const apercu = ouverture.mock.calls[0][6]!.ville;
    expect(apercu.ville.secteurs[0].decors[0].light).toEqual({ tone: { id: 'flamme-argentee' } });
    const partie = apercu.ouvrir();
    try {
      const { scene, catalogue } = partie.etat();
      expect(mapLights(scene!, catalogue)).toMatchObject([{ srcId: 'lampe', tone: 'flamme-argentee', radiusTiles: 5 }]);
    } finally { partie.fermer(); }
  });

  it.each(['supprimer', 'vers-secteur'])('retirer la fixation avant de toucher à son mur (%s)', async (geste) => {
    const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    vi.stubGlobal('confirm', () => true);
    const ville = documentDeVille([maison('a', [4, 4, 12, 10])]);
    const ecriture = { ouvrir() {}, geste: vi.fn(), envoyer() {}, suivre() {} };
    await pageDAtelierDeVille({ trace, formulaire, ville: 'bourg', selection: 'a', depot: async () => ({ ville, ecriture }) });
    const volet = $<HTMLDetailsElement>('[data-interieur]');
    volet.open = true;
    volet.dispatchEvent(new Event('toggle'));
    $<HTMLSelectElement>('[data-meuble-a-poser]').value = 'tete-de-loup-de-pierre';
    $('[data-fixer-facade]').click();
    expect(ecriture.geste).toHaveBeenCalledOnce();
    const cible = $<HTMLInputElement>('[data-secteur-ouvert]');
    cible.value = 'voisin';
    cible.dispatchEvent(new Event('change'));
    const bouton = $(`[data-${geste}]`);
    bouton.click();
    expect($('.ae-erreur').textContent).toContain('Retirez d’abord le décor fixé en façade de « a »');
    expect(ecriture.geste).toHaveBeenCalledOnce();
    $('[data-retirer-du-dedans]').click();
    expect(ecriture.geste).toHaveBeenCalledTimes(2);
    bouton.click();
    expect(ecriture.geste).toHaveBeenCalledTimes(3);
    expect(ecriture.geste.mock.calls[2][0]).toMatchObject(geste === 'supprimer' ? [] : [{ id: 'voisin', emprises: [{ id: 'a' }], decors: [] }]);
  });

  it('« Habiller les maisons du secteur ouvert » donne à chacune son métier, une fois, et s’annule d’un geste', async () => {
    const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    const ville = documentDeVille([{ ...maison('a', [4, 4, 12, 10]), label: 'Forgeron Holz' }]);
    const ecriture = { ouvrir() {}, geste: vi.fn(), envoyer() {}, suivre() {} };
    await pageDAtelierDeVille({ trace, formulaire, ville: 'bourg', selection: 'a', depot: async () => ({ ville, ecriture }) });
    const cible = $<HTMLInputElement>('[data-secteur-ouvert]'), bouton = $<HTMLButtonElement>('[data-habiller]');
    cible.value = ville.secteurs[0].id;
    cible.dispatchEvent(new Event('change'));
    bouton.click();
    expect($('footer [role=status]').textContent).toContain('Maisons habillées dans « ' + ville.secteurs[0].id + ' » : 1');
    expect(ecriture.geste.mock.calls[0][0]).toMatchObject([{ emprises: [{ id: 'a', batisseur: { metier: 'forgeron' } }] }]);
    bouton.click();
    expect(ecriture.geste).toHaveBeenCalledOnce();
    $('[data-annuler]').click();
    expect(ecriture.geste.mock.lastCall![0]).toMatchObject([{ emprises: [{ id: 'a', label: 'Forgeron Holz' }], decors: [] }]);
    expect(ecriture.geste.mock.lastCall![0][0].emprises[0].batisseur).not.toHaveProperty('metier');
  });

  it('« Mettre les toits du secteur ouvert de niveau » refait le toit de biais, une fois', async () => {
    const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    const a = { ...maison('a', [4, 4, 12, 10]), contour: [{ x: 4, y: 4 }, { x: 9, y: 4 }, { x: 7.5, y: 10 }, { x: 4, y: 10 }] };
    const ville = documentDeVille([trace.tracerToit(a, { x: 5.8, y: 4 }, { x: 5.8, y: 10 }, { origineDuReleve: { x: 0, z: 0 }, metresPerTile: 2 }, 'pignon')]);
    const ecriture = { ouvrir() {}, geste: vi.fn(), envoyer() {}, suivre() {} };
    await pageDAtelierDeVille({ trace, formulaire, ville: 'bourg', selection: 'a', depot: async () => ({ ville, ecriture }) });
    const cible = $<HTMLInputElement>('[data-secteur-ouvert]'), bouton = $<HTMLButtonElement>('[data-niveler]');
    cible.value = ville.secteurs[0].id;
    cible.dispatchEvent(new Event('change'));
    bouton.click();
    expect($('footer [role=status]').textContent).toContain('Toits remis de niveau dans « ' + ville.secteurs[0].id + ' » : 1');
    bouton.click();
    expect(ecriture.geste).toHaveBeenCalledOnce();
  });

  it('« Renforcer les maisons de pierre du secteur ouvert » leur donne contreforts, une fois', async () => {
    const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    const a = maison('a', [4, 4, 18, 12]), { ossatureBois: _, ...murs } = a.batisseur as Extract<NonNullable<typeof a.batisseur>, { type: 'maisonMarchande' }>;
    const ville = documentDeVille([{ ...a, batisseur: { ...murs, genre: 'roc' } }]);
    const ecriture = { ouvrir() {}, geste: vi.fn(), envoyer() {}, suivre() {} };
    await pageDAtelierDeVille({ trace, formulaire, ville: 'bourg', selection: 'a', depot: async () => ({ ville, ecriture }) });
    const cible = $<HTMLInputElement>('[data-secteur-ouvert]'), bouton = $<HTMLButtonElement>('[data-maconner]');
    cible.value = ville.secteurs[0].id;
    cible.dispatchEvent(new Event('change'));
    bouton.click();
    expect($('footer [role=status]').textContent).toContain('Maisons de pierre renforcées dans « ' + ville.secteurs[0].id + ' » : 1');
    expect(ecriture.geste.mock.calls[0][0][0].emprises[0].ajouts).toContainEqual(expect.objectContaining({ type: 'applique', modele: 'contrefort' }));
    bouton.click();
    expect(ecriture.geste).toHaveBeenCalledOnce();
  });

  it('« Dégager des murs les décors du secteur ouvert » retire du pied d’une maison ce que son métier n’y tient pas, une fois', async () => {
    const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
    vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
    const a = maison('a', [4, 4, 12, 10]), batisseur = { ...a.batisseur as Extract<NonNullable<typeof a.batisseur>, { type: 'maisonMarchande' }>, genre: 'artisan' as const, metier: 'logis' as const };
    const ville = documentDeVille([{ ...a, batisseur }]), secteur = ville.secteurs[0], auPied = (id: string, prop: 'tonneau' | 'banc', x: number) => trace.poserLeMeuble([], id, prop, { x, z: 10.6, lacet: 180, niveau: 0 }, { origineDuReleve: { x: 0, z: 0 }, metresPerTile: 2 }, catalogueDuProcessus())[0];
    const ecriture = { ouvrir() {}, geste: vi.fn(), envoyer() {}, suivre() {} };
    await pageDAtelierDeVille({ trace, formulaire, ville: 'bourg', selection: 'a', depot: async () => ({ ville: { ...ville, secteurs: [{ ...secteur, decors: [auPied('a-tonneau-1', 'tonneau', 6), auPied('a-banc-1', 'banc', 10)] }] }, ecriture }) });
    const cible = $<HTMLInputElement>('[data-secteur-ouvert]'), bouton = $<HTMLButtonElement>('[data-degager]');
    cible.value = secteur.id;
    cible.dispatchEvent(new Event('change'));
    bouton.click();
    expect($('footer [role=status]').textContent).toContain('Retirés du pied d’une maison, sans raison d’y être : 1.');
    expect(ecriture.geste.mock.calls[0][0][0].decors.map((d: { id: string }) => d.id)).toEqual(['a-banc-1']);
    bouton.click();
    expect(ecriture.geste).toHaveBeenCalledOnce();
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
    expect($('.gs-signalement [data-zone-posee="avis"]').textContent).toContain('votre travail');
    $('[data-signalement="enregistrer"]').click();
    $('[data-signalement="fermer"]').click();
    const { ouvrage } = await lireLeSignalement(await enregistre!.text());
    expect(ouvrage!.nom).toBe('bourg');
    const { ville } = preparerVilleDuCommun(JSON.parse(ouvrage!.contenu));
    expect(ville.secteurs.map((s) => s.emprises.map((e) => e.id))).toEqual([['a']]);
  });
});
