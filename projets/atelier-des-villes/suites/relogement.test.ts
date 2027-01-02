// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { pageDAtelierDeVille } from '../../../hotes/pions/pageDAtelierDeVille';
import type { EtatDeLEcriture } from '../../../hotes/pions/pageDAtelierDeVille';
import { documentDeVille, maison } from '../../../src/scenes/fixtures/villeDEssai.testkit';
import { enTexte } from '../../../src/lib/enTexte';
import { formulaire, trace } from '../atelier';

const $ = <T extends HTMLElement>(sel: string) => document.querySelector<T>(sel)!;
const bandeau = () => $('footer [role=status]').textContent;
type Fiche = { id: string; nom: string } & Record<string, unknown>;
const fiches = (): Fiche[] => [
  { id: 'margot', nom: 'Margot', logis: { local: 'a|logement-1' }, habitudes: { jeu: [{ local: 'a|logement-2' }, { adresse: 'pont' }] } },
  { id: 'hugo', nom: 'Hugo', logis: { local: 'b' }, emploi: { ou: [{ local: 'a|logement-2' }] } },
  { id: 'odile', nom: 'Odile', logis: { local: 'b' } },
];
const local = (id: string, chez: string) => ({ id, maison: chez, label: chez === 'b' ? 'Logis du Pont' : chez, quartier: 'rive', niveau: 0, personnes: 4, postes: 0 });
const publies = {
  locaux: [local('a|logement-1', 'a'), local('a|logement-2', 'a'), local('b', 'b')],
  gens: [{ id: 'margot', logis: { local: 'b' } }, { id: 'rive/rentier/0', logis: { local: 'a|logement-2' } }, { id: 'rive/rentier/1', logis: { local: 'b' } }],
};

/** La page sur une ville de deux maisons et trois fiches ; la ville s'écrit quand le test appelle `ecrite`. */
async function ouvrir(raison?: string) {
  const releve = { habitants: fiches(), empreinte: 1 }, ecrits: string[] = [], suiveurs: ((etat: EtatDeLEcriture) => void)[] = [];
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.stubGlobal('confirm', () => true);
  const refus = { raison };
  vi.stubGlobal('fetch', vi.fn(async (chemin: string, init?: RequestInit) => {
    if (chemin === 'vues/villes.json') return Response.json({ essai: { base: 'port', label: 'Le Port', releve: true, document: 'port' } });
    if (chemin === 'port/releve/atelier.json') return Response.json({ pixelVersMonde: [[1, 0, 0], [0, 1, 0]], centre: { x: 15, z: 8 }, largeur: 60 });
    if (chemin !== 'villes/port/habitants') return new Response(null, { status: 404 });
    if (init?.method !== 'PUT') return Response.json({ ...releve, places: [], publies });
    if (refus.raison) return Response.json({ raison: refus.raison }, { status: 409 });
    const { habitant, empreinte } = JSON.parse(enTexte(init.body));
    expect(empreinte).toBe(releve.empreinte);
    ecrits.push(habitant.id);
    releve.habitants = releve.habitants.map((h) => (h.id === habitant.id ? habitant : h));
    return Response.json({ empreinte: ++releve.empreinte });
  }));
  document.body.innerHTML = '<main data-theme="atelier-de-ville"></main>';
  const dire = (ecriture: EtatDeLEcriture['ecriture']) => suiveurs.forEach((f) => f({ ecriture, texte: '' }));
  const ecriture = { ouvrir() {}, geste: () => dire('en-cours'), envoyer() {}, suivre: (f: (etat: EtatDeLEcriture) => void) => { suiveurs.push(f); } };
  await pageDAtelierDeVille({ trace, formulaire, ville: 'port', selection: 'a', depot: async () => ({ ville: documentDeVille([{ ...maison('a', [4, 4, 12, 10]), label: 'Auberge' }, maison('b', [20, 4, 28, 10])]), ecriture }) });
  expect(document.querySelector('[role=alert]')?.textContent).toBeUndefined();
  return { releve, ecrits, refus, ecrite: () => dire('a-jour') };
}
afterEach(() => vi.unstubAllGlobals());

it('une maison retirée fait perdre leurs liens à ses fiches une fois la ville écrite, et Annuler les rend', async () => {
  const { releve, ecrits, ecrite } = await ouvrir();
  $('[data-supprimer]').click();
  expect(ecrits).toEqual([]);
  ecrite();
  await vi.waitFor(() => expect(bandeau()).toBe('Maison « Auberge » retirée. 2 personnes à reloger à la prochaine publication, dont Margot. 1 personne y perd son ouvrage : Hugo (loge toujours à « Logis du Pont »).'));
  expect(ecrits).toEqual(['margot', 'hugo']);
  expect(releve.habitants).toEqual([{ id: 'margot', nom: 'Margot', habitudes: { jeu: [{ adresse: 'pont' }] } }, { id: 'hugo', nom: 'Hugo', logis: { local: 'b' } }, fiches()[2]]);
  $('[data-annuler]').click();
  ecrite();
  await vi.waitFor(() => expect(bandeau()).toBe('Maison « Auberge » rétablie. 2 fiches y retrouvent leurs liens : Margot et Hugo.'));
  expect(releve.habitants).toEqual(fiches());
});

it('une maison renommée emmène ses fiches, et ses gens restent comptés sous son nouveau nom', async () => {
  const { releve, ecrite } = await ouvrir();
  const id = [...document.querySelectorAll<HTMLInputElement>('[data-formulaire] input')].find((c) => c.value === 'a')!;
  id.value = 'hotel';
  id.closest('form')!.querySelector<HTMLButtonElement>('[data-a="formulaire"]')!.click();
  ecrite();
  await vi.waitFor(() => expect(bandeau()).toBe('Maison « a » devenue « hotel ». 2 personnes y logent désormais, dont Margot. 1 personne y travaille désormais : Hugo.'));
  expect(releve.habitants.slice(0, 2)).toEqual([
    { id: 'margot', nom: 'Margot', logis: { local: 'hotel|logement-1' }, habitudes: { jeu: [{ local: 'hotel|logement-2' }, { adresse: 'pont' }] } },
    { id: 'hugo', nom: 'Hugo', logis: { local: 'b' }, emploi: { ou: [{ local: 'hotel|logement-2' }] } },
  ]);
  $('[data-supprimer]').click();
  ecrite();
  await vi.waitFor(() => expect(bandeau()).toContain('retirée. 2 personnes à reloger à la prochaine publication, dont Margot.'));
});

it('un refus d’écrire une fiche se dit, et la suivante écriture de la ville recommence', async () => {
  const { releve, refus, ecrite } = await ouvrir('Habitants modifiés ailleurs');
  $('[data-supprimer]').click();
  ecrite();
  await vi.waitFor(() => expect(bandeau()).toBe('Les fiches n’ont pas suivi leurs maisons, nouvel essai à la prochaine écriture. Habitants modifiés ailleurs'));
  refus.raison = undefined;
  ecrite();
  await vi.waitFor(() => expect(bandeau()).toContain('Maison « Auberge » retirée.'));
  expect(releve.habitants[0]).not.toHaveProperty('logis');
});
