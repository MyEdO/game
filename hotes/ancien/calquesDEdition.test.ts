// @vitest-environment jsdom
import { afterEach, expect, it, vi } from 'vitest';
import { emptyNarratif, emptyScene, ouvrirLEdition } from '../../src/noyau/index';
import type { ProjetDEdition } from '../../src/noyau/sceneEditLecture';
import { jouerDansLEdition } from '../../src/hote/editeur/gestes';
import { calquesDEdition } from './calquesDEdition';

function ouvrir(document: string, scene = 'cour') {
  const calques = calquesDEdition(document);
  const projet = { id: 'atelier', scenes: [emptyScene(scene, 4, 4)], narratif: emptyNarratif() } as ProjetDEdition;
  let session = ouvrirLEdition(projet, { duDepot: false, gardes: calques.gardes(projet.id) });
  const jouer = (jeu: object) => {
    const avant = session;
    session = jouerDansLEdition(avant, jeu);
    calques.actualiser(avant, session, jouer);
  };
  calques.actualiser(null, session, jouer);
  return { jouer, url: () => calques.url(session), session: () => session, avertissement: calques.avertissement, fermer: calques.fermer };
}

const champ = () => document.querySelector<HTMLInputElement>('input[data-fichier]')!;
async function charger(editeur: ReturnType<typeof ouvrir>, renommer?: string) {
  vi.stubGlobal('Image', class {
    naturalWidth = 120;
    naturalHeight = 75;
    onload!: () => void;
    set src(_url: string) { this.onload(); }
  });
  editeur.jouer({ edition: { geste: 'planche' } });
  const el = champ();
  if (renommer) editeur.jouer({ type: 'identifier', args: [renommer] });
  expect(document.querySelectorAll('input[data-fichier]')).toHaveLength(1);
  Object.defineProperty(el, 'files', { value: [new File(['abc'], 'plan.png', { type: 'image/png' })] });
  el.dispatchEvent(new Event('change'));
  await vi.waitFor(() => expect(editeur.url()).toBe('data:image/png;base64,YWJj'));
}

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  champ()?.remove();
});

it('les dimensions et la planche suivent les renommages, sans contaminer une autre rencontre', async () => {
  const cour = ouvrir('première');
  await charger(cour, 'berge');
  expect(cour.session().calques.scenes.berge[0]).toMatchObject({ largeur: 120, hauteur: 75 });
  cour.jouer({ type: 'identifier', args: ['jardin'] });
  const image = cour.url();
  expect(image).toBe('data:image/png;base64,YWJj');
  cour.fermer();
  expect(ouvrir('seconde', 'jardin').url()).toBeUndefined();
  const reprise = ouvrir('première', 'jardin');
  expect(reprise.url()).toBe(image);
  reprise.jouer({ edition: { geste: 'planche' } });
  champ().dispatchEvent(new Event('cancel'));
  expect(reprise.session().chargement).toBeNull();
  expect(reprise.url()).toBe(image);
  reprise.jouer({ edition: { geste: 'retirerCalque' } });
  expect(reprise.url()).toBeUndefined();
  expect(ouvrir('première', 'jardin').url()).toBeUndefined();
  expect(localStorage.getItem(localStorage.key(0)!)).not.toContain(image);
});

it('si le quota est épuisé, la planche reste disponible dans la session et un avertissement le dit', async () => {
  vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota'); });
  const cour = ouvrir('première');
  await charger(cour);
  expect(cour.avertissement()).toMatch(/n’a pas enregistré/);
  expect(ouvrir('première').url()).toBeUndefined();
});

it('un stockage illisible est écarté à l’ouverture, une URL externe n’est jamais réaffichée', async () => {
  const cour = ouvrir('première');
  await charger(cour);
  const cle = localStorage.key(0)!;
  const lu = JSON.parse(localStorage.getItem(cle)!);
  for (const chemin of Object.keys(lu.planches)) lu.planches[chemin] = 'https://exemple.org/plan.png';
  localStorage.setItem(cle, JSON.stringify(lu));
  expect(ouvrir('première').url()).toBeUndefined();
  localStorage.setItem(cle, '{');
  expect(ouvrir('première').session().ecartes).toBe(true);
  expect(ouvrir('première').session().ecartes).toBe(false);
});
