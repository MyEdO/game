/**
 * Génération de noms de personnage — pur, RNG injecté. Pools : les documents de race (`src/data/races.json`).
 * LDB 05 l.621-633 ; NADJ 15 l.55-72 ; ADE II 02 l.325-382
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Sexe } from '../data/schemas/grammaire/valeurs';
import type { RNG } from './dice';

/** Le document de la race `refChar`, l'id que porte `species.refChar`. */
const poolOf = (refChar: string, cat: Catalogue) => entreeDe('races', refChar, cat);

const pick = <T>(arr: T[], rng: RNG): T => arr[rng.int(0, arr.length - 1)];

/**
 * Nom aléatoire pour l'espèce et le sexe — null si l'espèce n'a pas de banque.
 * `refChar` : l'id de race que porte `species.refChar`.
 */
export function generateName(refChar: string, sex: Sexe, rng: RNG, style: 'humain' | undefined = undefined, cat: Catalogue = catalogueDuProcessus()): string | null {
  const pool = poolOf(refChar === 'ogre' && style === 'humain' ? 'humain' : refChar, cat);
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
