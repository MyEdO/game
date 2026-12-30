/** L'INCLUSION DES MILIEUX (`milieux.json`) : un milieu demandé se trouve dans un milieu qu'il contient ; et le terrain de voyage
 *  qu'ils font. PUR. */
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { maxBy } from './pick';

/** Le milieu `id` et ses parents, du plus étroit au plus large (`milieux.json`). */
const lignee = (id: string | undefined, cat: Catalogue): string[] => (id === undefined ? [] : [id, ...lignee(entreeDe('milieux', id, cat)?.parent?.id, cat)]);

/** Un des milieux `demandes` se trouve-t-il dans les milieux `presents` : un milieu présent l'est, ou l'un de ses
 *  parents (`milieux.json`). VDM 12 l.147 ; MSRC 04 l.17 */
export function trouveDans(presents: readonly string[], demandes: readonly string[], cat: Catalogue = catalogueDuProcessus()): boolean {
  const trouves = new Set(presents.flatMap((m) => lignee(m, cat)));
  return demandes.some((m) => trouves.has(m));
}

/** Le milieu qui dit ce que `id` fait à qui le traverse hors des routes : lui, sinon le plus proche de ses parents à
 *  `vitesseHorsPiste` ; aucun sans eux. DSLF 108 l.10 ; DSLF 117 l.20 */
export const terrainDuMilieu = (id: string | undefined, cat: Catalogue): (EntreeDuDataset<'milieux'> & { vitesseHorsPiste: number }) | undefined =>
  lignee(id, cat).map((m) => entreeDe('milieux', m, cat)).find((x): x is EntreeDuDataset<'milieux'> & { vitesseHorsPiste: number } => x?.vitesseHorsPiste !== undefined);

/** Celui des milieux `presents` d'un même point qui en fait le terrain : le plus lent de ceux qui en ont un, valeur maison,
 *  le premier dans l'ordre de `milieux.json` à égalité ; `undefined` : aucun. DSLF 108 l.10 */
export function milieuDuTerrain(presents: readonly string[], cat: Catalogue): string | undefined {
  const terrains = new Set(presents.map((m) => terrainDuMilieu(m, cat)?.id));
  return maxBy(collectionDuCatalogue('milieux', cat).filter((m) => terrains.has(m.id)), (m) => -(m.vitesseHorsPiste ?? 1))?.item.id;
}
