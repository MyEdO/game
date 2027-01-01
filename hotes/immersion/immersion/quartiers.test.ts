import { Group, PerspectiveCamera, Vector3 } from 'three';
import { describe, expect, it, vi } from 'vitest';
import { reperesDuReleve } from '../../../src/noyau/index';
import type { Immersion } from './vivante';
import { montrerLesProches } from './image';
import { placerAuDepart } from './regard';
import { ouvrirLesQuartiers } from './quartiers';
import { PORTEES_M } from '../portee';
import * as dessins from '../dessins';

describe('la première sélection des quartiers', () => {
  const adresse = { x: 810, z: 920, lacet: 90, tangage: -5 };
  it.each([
    { nom: 'case', depart: { x: -120, y: 10 }, hauteur: 1.7 },
    { nom: 'adresse', depart: adresse, hauteur: 1.7 },
    { nom: 'reprise à l’étage', depart: { ...adresse, hautM: 12, oeilM: 1.5 }, hauteur: 13.5 },
  ])('reste au départ éloigné, par $nom', ({ depart, hauteur }) => {
    const origine = { x: 1050, z: 900 }, mpc = 2, porteur = new Group(), camera = new PerspectiveCamera();
    porteur.add(camera);
    const suivre = vi.fn(), semer = vi.fn(), altitudeA = vi.fn(() => 4);
    const im = {
      ...reperesDuReleve({ origineDuReleve: origine, metresPerTile: mpc }), origine, mpc, porteur, camera,
      reglages: { depart }, plateau: { oeilM: 1.7, oeilsSousPlafond: {} }, volume: { hauteurs: [] },
      altitudeA, quartiers: { suivre }, tranche: new Group(), portees: new Set(), pre: { semer },
    } as unknown as Immersion;
    const ouverture = placerAuDepart(im);
    montrerLesProches(im);
    expect(ouverture).toEqual({ x: adresse.x, y: adresse.z });
    expect(suivre.mock.calls).toEqual([[ouverture, 0]]);
    expect(altitudeA).toHaveBeenCalledWith(-240, 20, 'hautM' in depart ? depart.hautM : 0);
    expect(semer).toHaveBeenCalledWith(new Vector3(-240, hauteur + 4, 20));
    if ('lacet' in depart) expect(camera.rotation.y).toBeCloseTo(-Math.PI / 2);
  });
});

it('rend le détail refusé par les battants et garde l’ébauche jusqu’au démontage', async () => {
  const lecteur = vi.spyOn(dessins, 'lecteurDeDessins').mockReturnValue(async () => ({ lots: [], vantaux: [] }));
  const avertir = vi.spyOn(console, 'warn').mockImplementation(() => {});
  const oublier = vi.fn(), montrer = vi.fn(), monter = vi.fn().mockRejectedValue(new Error('vantail absent'));
  const im = {
    vie: new AbortController(), portes: [], porteesM: PORTEES_M, enReleve: (p: { x: number; y: number }) => p,
    dessinerLesLots: async () => ({ montrer, oublier }), battants: { monter },
  } as unknown as Immersion;
  const contour = [{ x: 0, y: 0 }, { x: 5, y: 0 }, { x: 5, y: 5 }, { x: 0, y: 5 }];
  try {
    await ouvrirLesQuartiers(im, { x: 0, y: 0 }, {
      fichiers: [{ horizon: 'horizon', ebauche: 'ebauche', detail: 'detail', dedans: 'dedans' }],
      siennesDe: [[{ id: 'nord', contour, style: { id: 'maison' }, graine: 1 }]],
    }, () => {});
    expect(monter).toHaveBeenCalledOnce();
    expect(avertir).toHaveBeenCalledOnce();
    expect(oublier).toHaveBeenCalledOnce();
    im.quartiers!.arreter();
    expect(oublier).toHaveBeenCalledTimes(4);
  } finally {
    lecteur.mockRestore();
    avertir.mockRestore();
  }
});
