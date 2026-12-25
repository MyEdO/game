/**
 * Génération de noms de personnage — pur, RNG injecté. Pools : les documents de race (`src/data/races.json`).
 * LDB 05 l.621-633 ; NADJ 15 l.55-72 ; ADE II 02 l.325-382
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Sexe } from '../data/schemas/grammaire/valeurs';
import type { SourceDeDes } from './dice';
import { t } from '../i18n';

/** La banque de noms de la race `race` au sexe `sex` : ses réservoirs dans l'ordre de leurs tirages, et le nom que
 *  composent les rangs tombés, un par réservoir, à compter de 1 ; `null` si la race n'a pas de document. LDB 05 l.621-633 ;
 *  NADJ 15 l.55-72 ; ADE II 02 l.325-382 */
export function banqueDeNoms(race: string, sex: Sexe, cat: Catalogue = catalogueDuProcessus()): {
  reservoirs: readonly (readonly string[])[];
  nomAuxRangs: (rangs: readonly number[]) => string;
} | null {
  const pool = entreeDe('races', race, cat);
  if (!pool) return null;
  const banque = (liaison: '' | ' ', ...reservoirs: readonly (readonly string[])[]) => ({
    reservoirs,
    nomAuxRangs: (rangs: readonly number[]) => {
      const [premier, ...suite] = reservoirs.map((r, i) => r[rangs[i] - 1]);
      return `${premier}${liaison}${suite.join('')}`;
    },
  });
  if (pool.firstNamePrefixes && pool.firstNameSuffixes) return banque('', pool.firstNamePrefixes, pool.firstNameSuffixes);
  const prenoms = sex === 'F' ? pool.femaleFirstNames : pool.maleFirstNames;
  const suffixes = pool.lastNameSuffixes?.[sex];
  if (!pool.lastNames.length && suffixes?.length) {
    // LDB 05 l.627-633
    const parents = [...pool.maleFirstNames, ...pool.femaleFirstNames].filter((p) => !p.includes(' '));
    return banque(' ', prenoms, parents, suffixes);
  }
  return banque(' ', prenoms, pool.lastNames);
}

/** Nom aléatoire de l'individu `id`, tiré à la banque de la race `race` (`banqueDeNoms`) pour le sexe `sex`, sur le flux
 *  `nom:<id>` de `des`, un dé par réservoir ; `null` si la race n'a pas de document. */
export function generateName(race: string, sex: Sexe, id: string, des: SourceDeDes, cat: Catalogue = catalogueDuProcessus()): string | null {
  const banque = banqueDeNoms(race, sex, cat);
  if (!banque) return null;
  const flux = des(`nom:${id}`);
  const { reservoirs } = banque;
  return banque.nomAuxRangs(reservoirs.map((r, i) => flux({ n: 1, sides: r.length }, t('crea.etape.nom', { rang: i + 1, n: reservoirs.length }))));
}
