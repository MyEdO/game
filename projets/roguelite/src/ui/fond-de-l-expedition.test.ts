import { describe, expect, it } from 'vitest';
import { poserLeDataset } from '../../../../src/data/datasetDeTest.testkit';
import { catalogueDeTest, idDeFixtureSousCatalogue } from '../../../../src/data/schemas/catalogue/catalogueDeTest.testkit';
import type { PropData } from '../../../../src/data/schemas/props.types';
import type * as J from '../jeu';
import { fondDuVoyage } from '../../../../hotes/ancien/lieuxDAventure';

const VIDE = catalogueDeTest({});
/** Un arbre d'un mètre, le décor que la lisière de la fixture sème. */
const ARBRE: PropData = {
  id: idDeFixtureSousCatalogue('prop', 'arbre-du-fond', undefined, VIDE), type: 'props', label: 'Arbre d’épreuve', maison: 'décor d’épreuve',
  volume: { capIdentite: 'S', primitives: [{ kind: 'box', center: { xM: 0, yM: 0, hM: 0.5 }, size: { xM: 1, yM: 1, hM: 1 }, material: 'bois-chene' }] },
};
const FORET = idDeFixtureSousCatalogue('lisiere', 'foret-du-fond', undefined, VIDE);
poserLeDataset('props', (livre) => [...livre, ARBRE]);
poserLeDataset('lisieres', (livre) => [...livre, {
  id: FORET, type: 'lisieres', label: 'Forêt d’épreuve',
  bords: ['nord', 'ouest'], bandes: [{ min: 1, max: 5, densite: 1, decors: [{ decor: { id: ARBRE.id }, poids: 1 }] }],
}]);

/** Une destination de la fixture, sa lisière de 5 cases. */
const DESTINATION: J.Destination = {
  id: 'destination-de-la-fixture', nom: 'Fixture', recit: '', palier: 0, salles: 1, meutes: [], elites: [], boss: [], or: 0,
  lumiere: 'jour', terrain: 'herbe', lisiere: { lisiere: FORET, largeur: 5 },
};

describe('le fond de l’expédition (#6459)', () => {
  it('dessine la lisière de sa destination semée sur chaque case au-delà du nord et de l’ouest de son arène', () => {
    const semes = [...fondDuVoyage({ destination: DESTINATION, groupe: [] }).matchAll(/data-cle="lisiere-\d+-\d+"/g)];
    expect(semes).toHaveLength(17 * 5 + 9 * 5);
  });
});
