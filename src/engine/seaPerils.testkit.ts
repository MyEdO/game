import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDeTest, livreDe } from '../data/schemas/catalogue/catalogueDeTest.testkit';

/** `cat` où nul n'a de chance de repérer un péril : le navire le heurte. MDG 66 l.7-17 */
export const sansReperage = (cat: Catalogue): Catalogue =>
  catalogueDeTest({ ...livreDe(cat), 'sea-perils.json': { ...cat['sea-perils.json'], gestionDesPerils: [] } });
