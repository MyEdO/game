import type { RNG } from './dice';
import { rollDice } from './dice';
import { tablesDeCiblesDe, type Mutation } from './corruption';
import { garanti } from '../lib/garanti';
import { cibleTiree, deDeCible } from '../data/schemas/catalogue/obsessions';
import { tirerLaMutation } from '../data/schemas/catalogue/mutations';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** La mutation que `rng` tire sur la table `table` et ses sous-tables. */
export const mutationAuxDes = (table: string, rng: RNG, cat: Catalogue = catalogueDuProcessus()): Mutation =>
  garanti(tirerLaMutation(table, (_table, de) => rollDice(de, rng), cat), table, 'mutation tirée');

/** Les Cibles que `rng` tire à la mutation `m`. EDOC 084 l.166, l.183 */
export const ciblesAuxDes = (m: Mutation, rng: RNG, cat: Catalogue = catalogueDuProcessus()): string[] =>
  tablesDeCiblesDe(m).map((table) => cibleTiree(table, rollDice(deDeCible(table, cat), rng), cat));
