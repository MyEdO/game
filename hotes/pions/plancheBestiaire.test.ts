// @vitest-environment jsdom
import { expect, it, vi } from 'vitest';
import * as scenarios from '../../src/hote/partieDeScenario';
import { combattantEnVue } from '../../src/noyau/index';
import * as immersion from '../immersion/immersion';
import { ouvrirLaScene } from './immersion';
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
      expect(ouvrir).toHaveBeenCalledExactlyOnceWith(id, autre);
      expect(vue.battle).toBe(etat.battle);
      expect(combattantEnVue(vue, chien)).toBe(true);
      expect(etat.party.map(c => c.id)).toEqual(groupe);
      expect(combattantEnVue(etat, chien)).toBe(false);
    } finally {
      ouvrir.mockRestore();
    }
  }
});

it('garde le groupe de la rencontre jouable en l’absence de profil', async () => {
  expect((await projection()).party.length).toBeGreaterThan(0);
});
