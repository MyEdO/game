/**
 * Génération de noms de personnage — pur, RNG injecté. Pools : les documents de race (`src/data/races.json`).
 * LDB 05 l.621-645 ; NADJ 15 l.55-72 ; ADE II 02 l.325-382
 */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Sexe } from '../data/schemas/grammaire/valeurs/apparence';
import type { SourceDeDes } from './dice';
import { t } from '../i18n';

/** La banque de noms d'usage de la race `race` au sexe `sex` : ses réservoirs dans l'ordre de leurs tirages, et le nom que
 *  composent les rangs tombés, un par réservoir, à compter de 1 ; `null` si la race n'a pas de document. LDB 05 l.621-633 ;
 *  NADJ 15 l.55-72 ; ADE II 02 l.325-382 ; TOS 41 l.9-28 */
function banqueDUsage(race: string, sex: Sexe, cat: Catalogue = catalogueDuProcessus()): {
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
  if (pool.firstNamePrefixes && pool.firstNameSuffixes) {
    // [maison] TOS 41 l.9-13 : le livre dit la composante médiane facultative sans fréquence ; un rang sur deux n'en pose aucune.
    const mediane = pool.firstNameMiddles && [...pool.firstNameMiddles, ...pool.firstNameMiddles.map(() => '')];
    const prenom = [pool.firstNamePrefixes, ...(mediane ? [mediane] : []), pool.firstNameSuffixes];
    if (!pool.lastNamePrefixes || !pool.lastNameEndings) return banque('', ...prenom);
    return banque('', ...prenom, pool.lastNamePrefixes.map((r) => ` ${r}`), pool.lastNameEndings);
  }
  const prenoms = sex === 'F' ? pool.femaleFirstNames : pool.maleFirstNames;
  const suffixes = pool.lastNameSuffixes?.[sex];
  if (!pool.lastNames.length && suffixes?.length) {
    // LDB 05 l.627-633
    const parents = [...pool.maleFirstNames, ...pool.femaleFirstNames].filter((p) => !p.includes(' '));
    return banque(' ', prenoms, parents, suffixes);
  }
  return banque(' ', prenoms, pool.lastNames);
}

/** La banque du nom complet de la race `race` au sexe `sex` : celle d'usage, puis ses noms de clan. LDB 05 l.641-645 ;
 *  GMI 01 l.3-26 */
export function banqueDeNoms(race: string, sex: Sexe, cat: Catalogue = catalogueDuProcessus()): ReturnType<typeof banqueDUsage> {
  const usage = banqueDUsage(race, sex, cat);
  const clans = entreeDe('races', race, cat)?.clanNames;
  if (!usage || !clans) return usage;
  return {
    reservoirs: [...usage.reservoirs, clans],
    nomAuxRangs: (rangs) => `${usage.nomAuxRangs(rangs.slice(0, -1))} ${clans[rangs[rangs.length - 1] - 1]}`,
  };
}

/** Nom d'usage aléatoire de l'individu `id`, tiré à la banque de la race `race` (`banqueDUsage`) pour le sexe `sex`, sur le flux
 *  `nom:<id>` de `des`, un dé par réservoir ; `null` si la race n'a pas de document. */
export function generateName(race: string, sex: Sexe, id: string, des: SourceDeDes, cat: Catalogue = catalogueDuProcessus()): string | null {
  const banque = banqueDUsage(race, sex, cat);
  if (!banque) return null;
  const flux = des(`nom:${id}`);
  const { reservoirs } = banque;
  return banque.nomAuxRangs(reservoirs.map((r, i) => flux({ n: 1, sides: r.length }, t('crea.etape.nom', { rang: i + 1, n: reservoirs.length }))));
}
