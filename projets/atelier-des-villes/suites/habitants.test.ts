// @vitest-environment jsdom
import * as immersion from '../../../hotes/immersion/immersion';
import { trace } from '../atelier';
import { afterEach, expect, it, vi } from 'vitest';
import { monterAtelierHabitants } from '../../../hotes/pions/atelierHabitants';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';

const etal = { id: 'etal', adresse: 'pont', x: 8, z: 7, lacet: 10, solM: 4, assise: { sur: 'siege', hautM: 0.6 } }, foire = { ...etal, id: 'foire', z: 5 }, ronde = { id: 'ronde', x: 1, z: 2, lacet: 3 };
const original = {
  id: 'margot', nom: 'Margot', metier: 'Tisserande', modele: 'adulte', repliques: ['Bonjour.'], pieces: ['robe'],
  horaires: [{ debut: 360, fin: 600, tournee: ['pont', { place: 'etal' }] }, { evenement: 'foire', tournee: [{ place: 'foire' }] }, { evenement: 'ronde' }],
};
const hugo = { ...original, id: 'hugo', nom: 'Hugo', horaires: [{ debut: 0, fin: 60, tournee: [{ place: 'foire' }] }] };
const champ = (sel: string) => document.querySelector<HTMLInputElement>(sel)!;
const statut = () => document.querySelector('[role="status"]')!.textContent;
const enregistrer = () => champ('[data-enregistrer-habitant]').click();

async function monter(conflit = false) {
  vi.spyOn(immersion, 'gardeRobeDuModele').mockResolvedValue({
    coiffures: ['moustache'], pieces: ['robe', 'chemise', 'tablier', 'tablier-de-cuir'],
  });
  const recu = vi.fn();
  let habitant = original, empreinte = 17, places: { id: string }[] = [etal, foire, ronde];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === 'bourg/adresses.json') return Response.json([{ id: 'pont', arrivee: { x: 1, z: 3 } }]);
    if (url === 'bourg/releve/habitants/index.json') return Response.json({ modeles: [{
      id: 'adulte', fichier: 'adulte.glb', formesDeTete: ['nez_fort'], groupesDePieces: [{ pieces: ['robe', 'chemise'], obligatoire: true }],
    }] });
    if (url === 'bourg/releve/evenements.json') return Response.json([{ id: 'foire', nom: 'La foire', adresse: 'pont', debut: 720, fin: 780 }, { id: 'ronde', nom: 'La ronde', adresse: 'pont', debut: 800, fin: 820, tournee: [{ place: 'ronde' }] }]);
    if (url !== 'villes/ville-test/habitants') throw new Error(url);
    if (init?.method !== 'PUT') return Response.json({ habitants: [habitant, hugo], places, empreinte });
    const corps = JSON.parse(String(init.body));
    recu(corps);
    if (conflit) return Response.json({ raison: 'Modifié ailleurs' }, { status: 409 });
    habitant = corps.habitant;
    places = places.map((p) => corps.places.find(({ id }: { id: string }) => id === p.id) ?? p);
    return Response.json({ empreinte: ++empreinte });
  }));
  document.body.innerHTML = '<details data-habitants hidden><summary>Habitants</summary></details>';
  monterAtelierHabitants(document.body, 'ville-test', 'bourg', catalogueDuProcessus(), trace);
  expect(fetch).not.toHaveBeenCalled();
  const volet = document.querySelector('details')!;
  volet.open = true;
  volet.dispatchEvent(new Event('toggle'));
  await vi.waitFor(() => expect(volet.textContent).toContain('Margot · Tisserande (margot)'));
  const liste = document.querySelector('select')!;
  liste.value = original.id;
  liste.dispatchEvent(new Event('change'));
  await vi.waitFor(() => expect(champ('[data-nom-habitant]')).toBeTruthy());
  return recu;
}

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it('masque le volet sans lire les modèles ni les adresses si le relevé manque', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => new Response(null, { status: 404 })));
  document.body.innerHTML = '<details data-habitants hidden><summary>Habitants</summary></details>';
  monterAtelierHabitants(document.body, 'ville-test', 'bourg', catalogueDuProcessus(), trace);
  const volet = document.querySelector('details')!;
  expect(volet.hidden).toBe(false);
  volet.open = true;
  volet.dispatchEvent(new Event('toggle'));
  await vi.waitFor(() => expect(volet.hidden).toBe(true));
  expect(fetch).toHaveBeenCalledOnce();
});

it('signale un relevé vide sans demander les modèles ni les adresses', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ habitants: [], places: [], empreinte: 17 })));
  document.body.innerHTML = '<details data-habitants hidden><summary>Habitants</summary></details>';
  monterAtelierHabitants(document.body, 'ville-test', 'bourg', catalogueDuProcessus(), trace);
  const volet = document.querySelector('details')!;
  volet.open = true;
  volet.dispatchEvent(new Event('toggle'));
  await vi.waitFor(() => expect(statut()).toBe('Aucun habitant dans ce relevé.'));
  expect(volet.hidden).toBe(false);
  expect(fetch).toHaveBeenCalledOnce();
  expect(fetch).toHaveBeenCalledWith('villes/ville-test/habitants', expect.objectContaining({ cache: 'no-cache' }));
});

it('relit la posture debout et retrouve la fiche d’origine en revenant à la posture par défaut', async () => {
  const recu = await monter();
  const posture = () => champ('[data-posture]');
  expect(posture().value).toBe('detendue');
  expect([...posture().querySelectorAll('option')].map((o) => o.text)).toEqual(['Détendue', 'Attentive']);
  posture().value = 'attentive';
  enregistrer();
  await vi.waitFor(() => expect(statut()).toContain('enregistrée et relue'));
  expect(recu).toHaveBeenLastCalledWith({ empreinte: 17, habitant: { ...original, posture: 'attentive' }, places: [] });
  expect(posture().value).toBe('attentive');
  posture().value = 'detendue';
  enregistrer();
  await vi.waitFor(() => expect(statut()).toContain('enregistrée et relue'));
  expect(recu).toHaveBeenLastCalledWith({ empreinte: 18, habitant: original, places: [] });
  expect(posture().value).toBe('detendue');
});

it('relit la fiche écrite sous empreinte, et déplace ses places à leur id, sans toucher leurs autres propriétés', async () => {
  const recu = await monter();
  expect(document.body.textContent).toContain('Place · 6 h 00 – 10 h 00');
  expect(document.body.textContent).toContain('Place · 12 h 00 – 13 h 00 · aussi à Hugo');
  expect(document.body.textContent).toContain('Nez fort');
  champ('[data-nom-habitant]').value = 'Marguerite';
  champ('[data-repliques]').value = 'Salut !\nÀ demain.';
  champ('[data-appel]').value = '« Du lin ! »';
  champ('[data-coiffure]').value = 'moustache';
  champ('[value="robe"]').click();
  champ('[value="chemise"]').click();
  champ('[value="tablier-de-cuir"]').click();
  champ('[data-forme="nez_fort"]').value = '0.32';
  champ('[data-place="etal/x"]').value = '4.3';
  champ('[data-place="foire/lacet"]').value = '-15';
  enregistrer();
  await vi.waitFor(() => expect(statut()).toContain('enregistrée et relue'));
  expect(recu).toHaveBeenCalledWith({ empreinte: 17, habitant: {
    ...original, nom: 'Marguerite', repliques: ['Salut !', 'À demain.'], appel: '« Du lin ! »', coiffure: { id: 'moustache' },
    pieces: ['chemise', 'tablier'], variantesPieces: { tablier: { id: 'tablier-de-cuir' } }, formesDeTete: { nez_fort: 0.32 },
  }, places: [{ ...etal, x: 4.3 }, { ...foire, lacet: -15 }] });
  expect(champ('[data-place="etal/x"]').value).toBe('4.3');
  expect(document.querySelector('select')!.textContent).toContain('Marguerite');
  expect(champ('[value="tablier-de-cuir"]').checked).toBe(true);
  expect(champ('[value="tablier"]').checked).toBe(false);
  champ('[value="tablier-de-cuir"]').click();
  champ('[value="tablier"]').click();
  champ('[data-appel]').value = '';
  enregistrer();
  await vi.waitFor(() => expect(recu).toHaveBeenCalledTimes(2));
  expect(recu.mock.calls[1][0].habitant).not.toHaveProperty('appel');
  expect(recu.mock.calls[1][0].empreinte).toBe(18);
  expect(recu.mock.calls[1][0].habitant.variantesPieces).toBeUndefined();
  await vi.waitFor(() => expect(statut()).toContain('enregistrée et relue'));
  expect(champ('[value="tablier"]').checked).toBe(true);
});

it('refuse une association et un poids invalides avant envoi, garde le brouillon en cas de conflit', async () => {
  const recu = await monter(true);
  champ('[data-nom-habitant]').value = 'Marge';
  champ('[data-repliques]').value = '  \n ';
  enregistrer();
  await vi.waitFor(() => expect(statut()).toContain('au moins une réplique'));
  champ('[data-repliques]').value = 'Bonjour.';
  champ('[value="tablier"]').click();
  champ('[value="tablier-de-cuir"]').click();
  enregistrer();
  await vi.waitFor(() => expect(statut()).toContain('une seule version'));
  champ('[value="tablier"]').click();
  champ('[value="tablier-de-cuir"]').click();
  champ('[value="chemise"]').click();
  enregistrer();
  await vi.waitFor(() => expect(statut()).toContain('exactement une pièce'));
  champ('[value="chemise"]').click();
  champ('[data-forme="nez_fort"]').value = '1.2';
  enregistrer();
  await vi.waitFor(() => expect(statut()).toContain('Formes de tête invalides'));
  expect(recu).not.toHaveBeenCalled();
  champ('[data-forme="nez_fort"]').value = '0.74';
  enregistrer();
  await vi.waitFor(() => expect(statut()).toContain('Modifié ailleurs'));
  expect(champ('[data-nom-habitant]').value).toBe('Marge');
  expect(champ('[data-forme="nez_fort"]').value).toBe('0.74');
  expect(champ('[data-enregistrer-habitant]').matches(':disabled')).toBe(false);
});
