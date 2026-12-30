import { combattantDeTest } from './engine/combattantDeTest.testkit';

/** Le héros sans fiche dont les essais du journal parlent. */
export const heros = () => combattantDeTest({ id: 'h', label: 'Cobaye', camp: 'groupe', items: [] });
