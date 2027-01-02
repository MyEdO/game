import { expect, it } from 'vitest';
import { basculerLaPorteBatie, porteBatieOuverte, sceneAuteurDuRegistre, sceneDuRegistre, snapshotSave } from '../noyau/index';
import { baieDeLaPorte, documentDeVille, maison, villeDe } from '../scenes/fixtures/villeDEssai.testkit';
import { bibliothequeDeLHote, remplacerLaBibliotheque } from './catalogue';
import { preparerVilleDuCommun, reprendreLaVisite, transporterLaVisite, visiteTransportable } from './partieDuCommun';

it('la visite transférée retrouve le groupe, la scène et la porte de la visite directe', () => {
  const maisons = [maison('a', [18, 18, 26, 26], [0])];
  const brut = documentDeVille(maisons), scene = villeDe(maisons);
  const { porte } = baieDeLaPorte(scene);
  const { flags } = basculerLaPorteBatie(scene, porte);
  const directe = preparerVilleDuCommun(brut).ouvrir(flags);
  let reference, auteur, entree;
  try {
    expect(visiteTransportable()).toBe(false);
    reference = snapshotSave(directe.etat(), '');
    auteur = sceneAuteurDuRegistre(scene.id);
    entree = sceneDuRegistre(scene.id);
  } finally {
    directe.fermer();
  }

  const visite = structuredClone(transporterLaVisite(brut, flags));
  expect(visite.label).toBe(brut.label);
  expect(visite.depart).toEqual(brut.scene.heroStart);
  expect(visite.auteur).toEqual(auteur);
  expect(visiteTransportable()).toBe(true);
  const reprise = reprendreLaVisite(visite);
  try {
    const etat = reprise.etat();
    expect(sceneAuteurDuRegistre(scene.id)).toBe(visite.auteur);
    expect(sceneDuRegistre(scene.id)).toEqual(entree);
    expect(porteBatieOuverte(etat.scene!, porte)).toBe(!porteBatieOuverte(scene, porte));
    const { data, tirage } = snapshotSave(etat, '');
    expect(data.scene).toEqual(reference.data.scene);
    expect(data.party).toEqual(reference.data.party);
    expect(data.prochainId).toBe(reference.data.prochainId);
    expect(tirage).toBe(reference.tirage);
  } finally {
    reprise.fermer();
  }
});

it('refuse une ville dont le départ est hors du plan', () => {
  const ville = documentDeVille([]);
  ville.scene.heroStart.x = ville.scene.dimensions.w;
  expect(() => transporterLaVisite(ville)).toThrow('hors du plan');
});

it('garde la visite sur place sous une autre bibliothèque', () => {
  const bibliotheque = bibliothequeDeLHote();
  try {
    remplacerLaBibliotheque({ ...bibliotheque });
    expect(visiteTransportable()).toBe(false);
  } finally {
    remplacerLaBibliotheque(bibliotheque);
  }
  expect(visiteTransportable()).toBe(true);
});
