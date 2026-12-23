/** L'INCLUSION DES MILIEUX (`milieux.json`) : un milieu demandé se trouve dans un milieu qu'il contient. PUR. */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';

/** Un des milieux `demandes` se trouve-t-il dans les milieux `presents` : un milieu présent l'est, ou l'un de ses
 *  parents (`milieux.json`). VDM 12 l.147 ; MSRC 04 l.17 */
export function trouveDans(presents: readonly string[], demandes: readonly string[], cat: Catalogue = catalogueDuProcessus()): boolean {
  const englobes = (id: string | undefined): string[] => (id === undefined ? [] : [id, ...englobes(entreeDe('milieux', id, cat)?.parent?.id)]);
  const trouves = new Set(presents.flatMap((m) => englobes(m)));
  return demandes.some((m) => trouves.has(m));
}
