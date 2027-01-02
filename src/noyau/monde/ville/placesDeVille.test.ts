/** Les places d'une ville, telles que sa donnée les sert. MyEdO/game#8163 */
import { expect, it } from 'vitest';
import { lireLesPlacesDeVille, type PlaceDeVille } from './placesDeVille';

const ETAL: PlaceDeVille = { id: 'etal', adresse: 'halle', x: 1, z: 2, lacet: 90, solM: 3, assise: { sur: 'siege', hautM: 0.5 } };
const lire = (...places: object[]) => lireLesPlacesDeVille(places as PlaceDeVille[], new Map([['halle', {}]]));

it('chaque place se lit à son id', () => {
  const guet = { id: 'guet', x: 0, z: 0, lacet: 0 };
  expect([...lire(ETAL, guet)]).toEqual([['etal', ETAL], ['guet', guet]]);
});

it.each([
  ['sans id', { id: '' }], ['à l’adresse inconnue', { adresse: 'quai' }], ['sans cap', { lacet: undefined }], ['sans lieu', { x: NaN }],
  ['au plancher illisible', { solM: 'haut' }], ['à l’assise inconnue', { assise: { sur: 'sol', hautM: 0 } }], ['au champ inconnu', { poste: true }],
])('une place %s est refusée', (_, faute) => {
  expect(() => lire({ ...ETAL, ...faute })).toThrow('Place invalide');
});

it('deux places de même id sont refusées', () => {
  expect(() => lire(ETAL, ETAL)).toThrow('Place invalide');
});
