/**
 * Génération de noms de personnage — pur, RNG injecté. Pools : les documents de race (`src/data/races.json`).
 * LDB 05 l.621-633 ; NADJ 15 l.55-72 ; ADE II 02 l.325-382
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Sexe } from '../data/schemas/grammaire/valeurs';
import type { RNG } from './dice';

const pick = <T>(arr: T[], rng: RNG): T => arr[rng.int(0, arr.length - 1)];

/** Nom aléatoire tiré à la banque de la race `race`, pour le sexe `sex` — null si la race n'a pas de document. */
export function generateName(race: string, sex: Sexe, rng: RNG, cat: Catalogue = catalogueDuProcessus()): string | null {
  const pool = entreeDe('races', race, cat);
  if (!pool) return null;
  if (pool.firstNamePrefixes && pool.firstNameSuffixes) {
    return `${pick(pool.firstNamePrefixes, rng)}${pick(pool.firstNameSuffixes, rng)}`;
  }
  const first = pick(sex === 'F' ? pool.femaleFirstNames : pool.maleFirstNames, rng);
  const suffixes = pool.lastNameSuffixes?.[sex];
  if (!pool.lastNames.length && suffixes?.length) {
    // LDB 05 l.627-633
    const parents = [...pool.maleFirstNames, ...pool.femaleFirstNames].filter((p) => !p.includes(' '));
    return `${first} ${pick(parents, rng)}${pick(suffixes, rng)}`;
  }
  return `${first} ${pick(pool.lastNames, rng)}`;
}
