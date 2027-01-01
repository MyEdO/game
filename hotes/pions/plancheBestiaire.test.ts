// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import * as scenarios from '../../src/hote/partieDeScenario';
import { coeurDeLaPartie, combattantEnVue, entreeDe } from '../../src/noyau/index';
import * as immersion from '../immersion/immersion';
import { monterLaPlanche, ouvrirLaScene } from './immersion';
import { poserLaPageDeLImmersion } from './immersion.testkit';

const page = poserLaPageDeLImmersion();

/** Observer la projection transmise au moteur de rendu, sans requérir de fichier GLB. */
async function projection(profil?: string, comparer?: string) {
  page.servir({ 'vues/bestiaire.json': '[{"nom":"face","case":{"x":18,"y":15.7}}]' });
  const arret = new Error('Projection reçue');
  const monter = vi.spyOn(immersion, 'monterLImmersion').mockRejectedValueOnce(arret);
  try {
    await expect(ouvrirLaScene(document.createElement('div'), { scenario: 'bestiaire', vue: 'face', profil, comparer },
      'aucune', false, new AbortController().signal, true)).rejects.toBe(arret);
    return monter.mock.calls[0][1];
  } finally {
    monter.mockRestore();
  }
}

it('permet d’examiner un sujet invisible sur la planche seule ou en comparaison', async () => {
  const id = 'chien-d-ombre';
  for (const autre of [undefined, 'chien']) {
    const partie = scenarios.partieDuBestiaire(id, autre);
    const etat = partie.etat();
    const chien = etat.battle!.combatants.find(c => c.creatureId === id)!;
    const groupe = etat.party.map(c => c.id);
    // La page emprunte cette même partie et la ferme à la sortie du montage.
    const ouvrir = vi.spyOn(scenarios, 'partieDuBestiaire').mockReturnValueOnce(partie);
    try {
      expect(combattantEnVue(etat, chien)).toBe(false);
      const vue = await projection(id, autre);
      expect(ouvrir).toHaveBeenCalledExactlyOnceWith(id, autre, undefined);
      expect(vue.battle).toBe(etat.battle);
      expect(combattantEnVue(vue, chien)).toBe(true);
      expect(etat.party.map(c => c.id)).toEqual(groupe);
      expect(combattantEnVue(etat, chien)).toBe(false);
    } finally {
      ouvrir.mockRestore();
    }
  }
});

it('compose le même profil sous le cœur de l’URL, en 4e par défaut', async () => {
  for (const coeur of ['4e', '5e'] as const) {
    const partie = scenarios.partieDuBestiaire('hydre', undefined, coeur);
    try {
      const etat = partie.etat();
      expect(coeurDeLaPartie(etat.catalogue)).toBe(coeur);
      expect(etat.party.length).toBeGreaterThan(0);
      expect(etat.battle!.combatants.some(c => c.creatureId === 'hydre')).toBe(true);
    } finally {
      partie.fermer();
    }
  }
  page.servir({ 'vues/villes.json': '{}', 'vues/bestiaire.json': '[{"nom":"face","case":{"x":18,"y":15.7}}]' });
  const arret = new Error('Projection reçue');
  const monter = vi.spyOn(immersion, 'monterLImmersion').mockRejectedValue(arret);
  const ouvrir = (suffixe: string) => monterLaPlanche(document.createElement('div'),
    new URLSearchParams('scenario=bestiaire&profil=hydre&vue=face' + suffixe));
  try {
    for (const [suffixe, coeur, nombre] of [['', '4e', undefined], ['&coeur=5e', '5e', 5], ['&coeur=4e', '4e', undefined]] as const) {
      monter.mockClear();
      await expect(ouvrir(suffixe)).rejects.toBe(arret);
      const vue = monter.mock.calls[0][1];
      expect(vue.battle!.combatants.some(c => c.creatureId === 'hydre')).toBe(true);
      expect(coeurDeLaPartie(vue.catalogue)).toBe(coeur);
      const fiche = entreeDe('creatures', 'hydre', vue.catalogue)!;
      expect(fiche.traits.find(t => t.id === 'tetes-multiples')?.value).toBe(nombre);
    }
    await expect(ouvrir('&coeur=inconnu')).rejects.toThrow('Cœur de règles inconnu');
  } finally {
    monter.mockRestore();
  }
});

it('garde le groupe de la rencontre jouable en l’absence de profil', async () => {
  expect((await projection()).party.length).toBeGreaterThan(0);
});

it('transmet au même montage les corps du bestiaire et les moyennes des textures compressées', async () => {
  const porteur = { espece: 'chien', taille: 'petite', echelleDArt: 1 };
  const manifestes = { chien: { base: 'chien', porteur, glb: { sha256: 'abc' } } };
  page.servir({
    'vues/bestiaire.json': '[{"nom":"face","case":{"x":18,"y":15.7}}]',
    'textures/provenance.json': JSON.stringify({ 'prairie.jpg.ktx2': { moyenne: '#827a38' } }),
    'modeles/listage.json': JSON.stringify({ manifestes }),
  });
  const arret = new Error('Ressources reçues');
  const monter = vi.spyOn(immersion, 'monterLImmersion').mockRejectedValueOnce(arret);
  try {
    await expect(ouvrirLaScene(document.createElement('div'), { scenario: 'bestiaire', vue: 'face', profil: 'chien' },
      'aucune', false, new AbortController().signal, true)).rejects.toBe(arret);
    const servis = monter.mock.calls[0][2];
    expect(servis.compressees.get('prairie.jpg')).toBe('#827a38');
    expect(servis.corps.get('chien')).toMatchObject({ porteur, fichier: 'modeles/chien.glb?v=abc' });
  } finally {
    monter.mockRestore();
  }
});
