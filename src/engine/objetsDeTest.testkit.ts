import { idsDeTest } from './idsDeTest.testkit';
import { hydratePoste } from './items/postes';
import { itemFromTrappingById } from './items/gabarit';
import { weaponFromItem } from './items/lots';
import type { ItemInstance, Weapon } from './types';

type EtatDObjetDeTest = Partial<Pick<ItemInstance, 'uid' | 'equipped' | 'sortLie' | 'sortsEcrits'>>;
type EtatDArmeDeTest = EtatDObjetDeTest & Pick<Partial<Weapon>, 'hand'>;

export function objetDeTest(id: string, etat: EtatDObjetDeTest = {}): ItemInstance {
  const objet = itemFromTrappingById(id, idsDeTest);
  if (!objet) throw new Error(`Objet de test inconnu : ${id}`);
  return Object.assign(objet, etat);
}

export function armeDeTest(id: string, { hand, ...etat }: EtatDArmeDeTest = {}): Weapon {
  return weaponFromItem(objetDeTest(id, etat), hand);
}

export function armeDePosteDeTest(id: string): Weapon {
  return weaponFromItem(hydratePoste({ engin: { id: id } }, idsDeTest('it')).item);
}
