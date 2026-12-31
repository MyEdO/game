/**
 * LA MAIN DE DÉS D'UNE FOUILLE (`main` d'une table de sites, MyEdO/game#5215) : un dé par chef et lieutenant debout, plus ceux de la bataille gagnée et des
 * siens qui savent chercher. Les faces égales disent ce qu'on trouve, la somme ce qu'on ramasse.
 */
import type { EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import type { DeDeFouille } from '../engine/journal';

type MainDeLaTable = NonNullable<EntreeDuDataset<'tablesDeSites'>['main']>;

/** Des dés `des`, les `max` gardés : les faces les plus répétées d'abord, puis les plus hautes. PUR. */
export function desGardes(des: readonly DeDeFouille[], max: number): DeDeFouille[] {
  const fois = ({ face }: DeDeFouille) => des.filter((d) => d.face === face).length;
  return [...des].sort((a, b) => fois(b) - fois(a) || b.face - a.face).slice(0, max);
}

/** Les dés égaux que lit la main `gardes` (`desGardes`), un seul sans paire. PUR. */
export const desEgaux = (gardes: readonly DeDeFouille[]): number => gardes.filter((d) => d.face === gardes[0].face).length;

/** Le rang où la main `gardes` (`desGardes`) lit sa table : dix fois le nombre de ses faces égales, plus leur face ; 1 sans paire. PUR. */
export function rangDeLaMain(gardes: readonly DeDeFouille[]): number {
  const egaux = desEgaux(gardes);
  return egaux > 1 ? 10 * egaux + gardes[0].face : 1;
}

/** Les exemplaires que vaut la main `gardes` à un site de richesse `richesse` : autant que de seuils atteints par sa somme. PUR. */
export function recolteDeLaMain(gardes: readonly DeDeFouille[], { seuils }: Pick<MainDeLaTable, 'seuils'>, richesse = 0): number {
  const somme = gardes.reduce((n, { face }) => n + face, 0);
  return seuils.filter((seuil) => seuil <= somme).length + (gardes.length ? richesse : 0);
}
