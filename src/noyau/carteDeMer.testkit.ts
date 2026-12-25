/**
 * La carte de mer de fixture : deux ports, Salzenmund et Erengrad (port marchand), reliés par une route maritime de
 * 550 milles, cap à l'est.
 */
import { lieuDeTest } from '../engine/lieuDeTest.testkit';
import type { WorldMap } from './worldMap';

export const carteDeMer: WorldMap = {
  id: 'm', label: 'Mer des Griffes',
  places: [
    { id: lieuDeTest('A'), label: 'Salzenmund', pos: { x: 0, y: 0 }, scene: { id: 'port-a' } },
    { id: lieuDeTest('B'), label: 'Erengrad', pos: { x: 10, y: 0 }, scene: { id: 'port-b' }, port: { taille: 3, richesse: 3, production: ['bois-mer'] } },
  ],
  routes: [{ id: 'r1', a: { id: lieuDeTest('A') }, b: { id: lieuDeTest('B') }, km: 550, modes: ['mer'], voie: { id: 'maritime' }, seaHeading: 'est' }],
};
