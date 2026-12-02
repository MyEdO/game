import { entreeDeLaCollection, type Catalogue } from './catalogue';
import { garanti } from '../../../lib/garanti';

/** MSRC 07 l.72-94 */
export function jeuDesCritiquesFluviales(cat: Catalogue) {
  const fichier = 'river-criticals.json' as const;
  const { id, replisSansExpose, tables } = garanti(cat['river-criticals.json'], fichier, 'document de critiques fluviales');
  return { id, fichier, die: null, replisSansExpose, tables };
}

type FallHeightTable = Catalogue['ship-criticals.json']['tablesDeChute'][number];

/** MDG 13 l.678-688 */
export function findFallTable(id: string, cat: Catalogue): FallHeightTable | undefined {
  return entreeDeLaCollection(cat['ship-criticals.json']?.tablesDeChute ?? [], id, cat);
}
