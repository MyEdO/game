import { sizeFromProfile, sizeFromTalents, type SizeCategory } from '../../../engine/size';
import type { RefDesignee } from '../grammaire/ref';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from './catalogue';

/** LDB 10 l.943 */
export const tailleDuTalent = (id: string, cat: Catalogue): SizeCategory | undefined => entreeDe('talents', id, cat)?.size;

/** LDB 10 l.943 */
export function tailleDuProfil(p: {
  readonly size?: SizeCategory;
  readonly traits?: Parameters<typeof sizeFromProfile>[0];
  readonly talents?: Parameters<typeof sizeFromProfile>[1];
}, cat: Catalogue): SizeCategory {
  return p.size ?? sizeFromProfile(p.traits, p.talents, (id) => tailleDuTalent(id, cat)) ?? 'moyenne';
}

/** LDB 10 l.943, #572 */
export function speciesSize(sp: EntreeDuDataset<'species'>, cat: Catalogue): SizeCategory {
  const ids = sp.talents.filter((t): t is RefDesignee => 'id' in t && t.choix == null).map((t) => t.id);
  return sizeFromTalents(ids, (id) => tailleDuTalent(id, cat)) ?? 'moyenne';
}

/** LDB 05 l.572 */
export function levelsForCareer(careerId: string, cat: Catalogue): EntreeDuDataset<'careerLevels'>[] {
  return collectionDuCatalogue('careerLevels', cat).filter((c) => c.career.id === careerId).sort((a, b) => a.level - b.level);
}

export function isNamed(c: EntreeDuDataset<'creatures'>): boolean {
  return c.named === true;
}

/** LDB 77 l.7 */
export const profilsStandardDe = (especes: readonly Pick<EntreeDuDataset<'species'>, 'profilStandard'>[]): string[] =>
  [...new Set(especes.flatMap((s) => (s.profilStandard ? [s.profilStandard.id] : [])))];
