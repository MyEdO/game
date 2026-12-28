import { expect, it } from 'vitest';
import { catalogueDeTest, documentDeRaceDeTest } from '../../data/schemas/catalogue/catalogueDeTest.testkit';
import { compendium, ouvrirLeCompendium } from './session';

it.each(['race-du-quai', 'race-du-relais'])('la création d’une espèce amorce sa référence de race avec %s du catalogue de la session', (id) => {
  const cat = catalogueDeTest({ 'races.json': [documentDeRaceDeTest(id, { book: 'livre-de-test', page: 1 })] });
  const session = ouvrirLeCompendium(null, [], undefined, cat, null);
  const especes = compendium(session, { geste: 'categorie', categorie: 'especes' });
  const brouillon = compendium(especes, { geste: 'creer' });

  expect(brouillon.refus).toBeNull();
  expect(brouillon.atelier?.entree.refChar).toEqual({ id });
});
