import { expect, it } from 'vitest';
import { catalogueDeTest, MAINS_NUES_DE_TEST, LIVRE_DE_TEST } from '../data/schemas/catalogue/catalogueDeTest.testkit';
import type { ItemInstance } from '../engine/types';
import { nomDeLaPanoplie } from './libelles';
import { combattantDeTest } from '../engine/combattantDeTest.testkit';

const cat = catalogueDeTest({ ...LIVRE_DE_TEST, 'trappings.json': [MAINS_NUES_DE_TEST] });
const arme = (uid: string, label: string): ItemInstance => ({ uid, label, kind: 'melee', qualities: [], enc: 1, equipped: true, hands: 1 });

it('une panoplie se nomme de ses armes : la paire, la seule, ou les mains nues (#6999)', () => {
  const c = combattantDeTest({ id: 'c', label: 'C', items: [arme('e', 'Épée'), arme('b', 'Targe')] });
  const nom = (main?: string, secondaire?: string) => nomDeLaPanoplie(c, { id: 'l', main, secondaire }, cat);
  expect([nom('e', 'b'), nom('e'), nom(undefined, 'b'), nom()]).toEqual(['Épée + Targe', 'Épée', 'Targe', 'Mains nues']);
});
