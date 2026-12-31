/**
 * LE PRÉTIRÉ DE TEST : une fiche imprimée DÉCLARÉE (`PregenDef`), posée au registre `pregens` par sa couture d'écriture (`setDataset`), jamais une entrée de `pregens.json`, et retiré à la fin du test.
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import { collectionDuCatalogue } from '../../data/schemas/catalogue/catalogue';
import { onTestFinished } from 'vitest';
import { setDataset } from '../../data/overrides';
import { type EntreeDuDataset } from '../../data/schemas/catalogue/catalogue';
import type { EntreeVivante } from '../../data/schemas/datasets';
import { adresseDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';

/** Un prétiré halfling herboriste au Niveau 1, dont la Richesse imprimée est 4d10 sous de cuivre. */
export const PRETIRE_DE_TEST: EntreeVivante<EntreeDuDataset<'pregens'>> = {
  id: 'pretire-de-test',
  type: 'pregens',
  label: 'Prétiré de test',
  descRef: adresseDeTest('livre-de-test'),
  source: { book: 'livre-de-test', page: 1 },
  species: { id: 'halflings' },
  carrieres: { herboriste: 1 },
  initiales: { 'capacite-de-combat': 23, 'capacite-de-tir': 43, force: 21, endurance: 22, initiative: 25, agilite: 32, dexterite: 42, intelligence: 30, 'force-mentale': 54, sociabilite: 40 },
  charAdvances: { initiative: 5 },
  skills: [{ id: 'perception', advances: 10 }, { id: 'metier', spec: 'herboriste', advances: 10 }],
  talents: [{ id: 'petit' }, { id: 'vision-nocturne' }],
  trappings: [{ id: 'dague' }],
  spells: [],
  fate: 2,
  resilience: 3,
  xp: 0,
  motivation: { id: 'curieux' },
  age: 30,
  sex: 'M',
  richesse: { monnaie: 'brass', count: { roll: { n: 4, sides: 10 } } },
};

/** Pose `defs` pour seuls prétirés du registre `pregens`, jusqu'à la fin du test courant. */
export function poserLesPretires(defs: readonly EntreeVivante<EntreeDuDataset<'pregens'>>[] = [PRETIRE_DE_TEST]): void {
  const avant = [...collectionDuCatalogue('pregens', catalogueDuProcessus())];
  setDataset('pregens', defs);
  onTestFinished(() => setDataset('pregens', avant));
}
