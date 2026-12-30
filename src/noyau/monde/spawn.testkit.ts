/** Les documents des essais d'apparition. */
import { catalogueDuBanc } from '../banc.testkit';
import { catalogueDeTest, livreDe } from '../../data/schemas/catalogue/catalogueDeTest.testkit';

export const documents = livreDe(catalogueDuBanc());
export const cat = catalogueDeTest(documents);
