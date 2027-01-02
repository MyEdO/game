// @vitest-environment jsdom
import * as immersion from '../../../hotes/immersion/immersion';
import { trace } from '../atelier';
import { afterEach, expect, it, vi } from 'vitest';
import { monterAtelierHabitants } from '../../../hotes/pions/atelierHabitants';
import { catalogueDuProcessus } from '../../../src/data/catalogueDuProcessus';
import { enTexte } from '../../../src/lib/enTexte';

const etal = { id: 'etal', adresse: 'pont', x: 8, z: 7, lacet: 10, solM: 4, assise: { sur: 'siege', hautM: 0.6 } }, foire = { ...etal, id: 'foire', z: 5 }, ronde = { id: 'ronde', x: 1, z: 2, lacet: 3 };
const original = {
  id: 'margot', nom: 'Margot', metier: 'Tisserande', modele: 'adulte', repliques: ['Bonjour.'], pieces: ['robe'],
  vie: 'tisserand', quartier: 'rive', emploi: { armes: { lieu: 'rive', poste: 'guet' }, tournee: [{ adresse: 'pont' }, { place: 'etal' }] }, habitudes: { taverne: [{ place: 'etal' }] },
  evenements: [{ id: 'foire', tournee: [{ place: 'foire' }] }, { id: 'ronde' }],
};
const hugo = { ...original, id: 'hugo', nom: 'Hugo', emploi: { ou: [{ place: 'foire' }] }, habitudes: undefined, evenements: undefined };
const peuplement = { vies: [{ id: 'tisserand', label: 'Tisserand', famille: 'Étoffe' }, { id: 'rentier', label: 'Rentier' }], quartiers: [{ id: 'rive', label: 'La Rive' }, { id: 'butte', label: 'La Butte' }] };
const champ = (sel: string) => document.querySelector<HTMLInputElement>(sel)!;
const menus = (cle: string) => [...document.querySelectorAll<HTMLSelectElement>(`[data-${cle}]`)];
function choisir(menu: HTMLSelectElement, valeur: string) {
  menu.value = valeur;
  menu.dispatchEvent(new Event('change'));
}
const statut = () => document.querySelector('[role="status"]')!.textContent;
const enregistrer = () => champ('[data-enregistrer-habitant]').click();

async function monter({ conflit = false, servi = {} }: { conflit?: boolean; servi?: object } = {}) {
  vi.spyOn(immersion, 'gardeRobeDuModele').mockResolvedValue({
    coiffures: ['moustache'], pieces: ['robe', 'chemise', 'tablier', 'tablier-de-cuir'],
  });
  const recu = vi.fn();
  let habitant = original, empreinte = 17, places: { id: string }[] = [etal, foire, ronde];
  vi.stubGlobal('fetch', vi.fn(async (url: string, init?: RequestInit) => {
    if (url === 'bourg/adresses.json') return Response.json([{ id: 'pont', nom: 'Le pont', arrivee: { x: 1, z: 3 } }]);
    if (url === 'bourg/releve/habitants/index.json') return Response.json({ modeles: [{
      id: 'adulte', fichier: 'adulte.glb', formesDeTete: ['nez_fort'], groupesDePieces: [{ pieces: ['robe', 'chemise'], obligatoire: true }],
    }] });
    if (url === 'bourg/releve/evenements.json') return Response.json([{ id: 'foire', nom: 'La foire', adresse: 'pont', debut: 720, fin: 780 }, { id: 'ronde', nom: 'La ronde', adresse: 'pont', debut: 800, fin: 820, tournee: [{ place: 'ronde' }] }]);
    if (url !== 'villes/ville-test/habitants') throw new Error(url);
    if (init?.method !== 'PUT') return Response.json({ habitants: [habitant, hugo], places, empreinte, ...servi });
    const corps = JSON.parse(enTexte(init.body));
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
  await vi.waitFor(() => expect([statut(), !!champ('[data-nom-habitant]')]).toEqual(['', true]));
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
  expect(document.body.textContent).toContain('Place · Ouvrage, Taverne');
  expect(document.body.textContent).toContain('Place · Événement « La foire » · aussi à Hugo');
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

it('montre les liens de la fiche, les change dans les listes de la ville, et retire de la fiche ce que la ville attribue', async () => {
  const recu = await monter({ servi: { peuplement } });
  const valeurs = (cle: string) => menus(cle).map((m) => m.value), libelles = (cle: string) => [...menus(cle)[0].options].map((o) => o.text);
  expect([valeurs('vie'), valeurs('quartier'), valeurs('emploi'), valeurs('ouvrage'), valeurs('journee'), valeurs('taverne'), valeurs('temple')])
    .toEqual([['tisserand'], ['rive'], ['tournee'], ['adresse/pont', 'place/etal', ''], [''], ['place/etal', ''], ['']]);
  expect([...menus('vie')[0].querySelectorAll('optgroup')].map((g) => g.label)).toEqual(['Étoffe', 'Sans métier']);
  expect(libelles('quartier')).toEqual(['La Rive', 'La Butte']);
  expect(libelles('temple')).toEqual(['Attribué par la ville', 'Le pont', 'Le pont · etal', 'Le pont · foire', 'ronde']);
  expect(libelles('journee')).toEqual(['Attribué par la ville', ...catalogueDuProcessus()['journees-types.json'].map((j) => j.label)]);
  choisir(menus('vie')[0], 'rentier');
  choisir(menus('quartier')[0], 'butte');
  choisir(menus('logis')[0], 'adresse/pont');
  champ('[data-metier-habitant]').value = 'Rentière';
  choisir(menus('ouvrage')[0], 'place/ronde');
  choisir(menus('ouvrage')[1], '');
  choisir(menus('journee')[0], 'nuit');
  choisir(menus('taverne')[0], '');
  choisir(menus('temple')[0], 'adresse/pont');
  choisir(menus('temple')[1], 'place/foire');
  expect(menus('temple')).toHaveLength(3);
  enregistrer();
  await vi.waitFor(() => expect(statut()).toContain('enregistrée et relue'));
  const ecrite = recu.mock.calls[0][0].habitant;
  expect(ecrite).toEqual({ ...original, metier: 'Rentière', vie: 'rentier', quartier: 'butte', logis: { adresse: 'pont' }, emploi: { armes: original.emploi.armes, tournee: [{ place: 'ronde' }] }, journees: ['nuit'], habitudes: { temple: [{ adresse: 'pont' }, { place: 'foire' }] } });
  choisir(menus('ouvrage')[0], '');
  enregistrer();
  await vi.waitFor(() => expect(statut()).toContain('au moins un lieu d’ouvrage'));
  choisir(menus('emploi')[0], '');
  expect(menus('ouvrage')[0].closest<HTMLElement>('.ae-acces')!.hidden).toBe(true);
  choisir(menus('journee')[0], '');
  choisir(menus('logis')[0], '');
  for (const menu of menus('temple')) choisir(menu, '');
  enregistrer();
  await vi.waitFor(() => expect(recu).toHaveBeenCalledTimes(2));
  for (const lien of ['logis', 'emploi', 'journees', 'habitudes']) expect(recu.mock.calls[1][0].habitant).not.toHaveProperty(lien);
  await vi.waitFor(() => expect(statut()).toContain('enregistrée et relue'));
  expect(menus('emploi')[0].value).toBe('');
  choisir(menus('emploi')[0], 'hors');
  enregistrer();
  await vi.waitFor(() => expect(recu).toHaveBeenCalledTimes(3));
  expect(recu.mock.calls[2][0].habitant.emploi).toEqual({ hors: true });
});

it('garde son panneau sans peuplement, moins la vie et le quartier', async () => {
  await monter();
  expect([menus('vie'), menus('quartier')]).toEqual([[], []]);
  expect([menus('emploi'), menus('journee')].map((m) => m.length)).toEqual([1, 1]);
});

it('montre un lien hors des listes sans le perdre', async () => {
  const recu = await monter({ servi: { peuplement: { ...peuplement, vies: peuplement.vies.slice(1) } } });
  expect(menus('vie')[0].selectedOptions[0].text).toBe('tisserand (hors des listes)');
  enregistrer();
  await vi.waitFor(() => expect(recu).toHaveBeenCalledWith({ empreinte: 17, habitant: original, places: [] }));
});

it('refuse une association et un poids invalides avant envoi, garde le brouillon en cas de conflit', async () => {
  const recu = await monter({ conflit: true });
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

it('propose les locaux de la ville publiée, ceux du quartier d’abord, avec ce qu’il y reste, et y cherche par texte', async () => {
  const local = (id: string, label: string, quartier: string, niveau: number, personnes: number, postes = 0) => ({ id, maison: id.split('|')[0], label, quartier, niveau, personnes, postes });
  const publies = {
    locaux: [
      ...Array.from({ length: 41 }, (_, i) => local(`m${i}`, `Maison ${i}`, 'rive', 0, 1)),
      local('tour|logement-1', 'Tour de l’Étang', 'butte', 1, 3), local('tour|logement-2', 'Tour de l’Étang', 'butte', 1, 2), local('forge', 'Forge', 'rive', 0, 0, 2),
    ],
    gens: [{ id: 'butte/rentier/0', logis: { local: 'tour|logement-1' } }, { id: 'margot', logis: { local: 'tour|logement-2' } }, { id: 'hugo', logis: { local: 'tour|logement-2' } }, { id: 'rive/rentier/0', logis: { local: 'm0' }, emploi: { ou: [{ local: 'forge' }] } }],
  };
  const recu = await monter({ servi: { peuplement, publies } }), logis = () => menus('logis')[0], groupes = () => [...logis().querySelectorAll('optgroup')].map((g) => g.label);
  expect(groupes()).toEqual(['Logements · La Rive', 'Logements · La Butte', 'Adresses', 'Places']);
  expect([...logis().options].slice(1, 3).map((o) => o.text)).toEqual(['Maison 0 · Rez-de-chaussée · complet', 'Maison 1 · Rez-de-chaussée · 1 place libre sur 1']);
  expect([...menus('ouvrage')[0].options][1].text).toBe('Forge · Rez-de-chaussée · 1 poste libre sur 2');
  choisir(menus('quartier')[0], 'butte');
  expect(groupes()[0]).toBe('Logements · La Butte');
  const cherche = champ('[data-chercher-logis]');
  cherche.value = 'etang';
  cherche.dispatchEvent(new Event('input'));
  expect([...logis().options].map((o) => o.text)).toEqual(['Attribué par la ville', 'Tour de l’Étang · Étage 1 · 2 places libres sur 3', 'Tour de l’Étang · Étage 1 (2) · 1 place libre sur 2']);
  choisir(logis(), 'local/tour|logement-2');
  cherche.value = 'maison 7';
  cherche.dispatchEvent(new Event('input'));
  expect([logis().value, logis().options.length]).toEqual(['local/tour|logement-2', 6]);
  enregistrer();
  await vi.waitFor(() => expect(recu).toHaveBeenCalledOnce());
  expect(recu.mock.calls[0][0].habitant.logis).toEqual({ local: 'tour|logement-2' });
});
