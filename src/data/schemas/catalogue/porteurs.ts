import { sizeFromProfile, sizeFromTalents, type SizeCategory } from '../../../engine/size';
import type { RefDesignee } from '../grammaire/ref';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from './catalogue';
import { memoParIdentiteEtDeps } from '../../../lib/memoParIdentite';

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

/** L'index des Niveaux par carrière, chacun trié par rang, mémoïsé par l'identité de la collection et par celle du catalogue. */
const niveauxParCarriere = memoParIdentiteEtDeps<readonly EntreeDuDataset<'careerLevels'>[], ReadonlyMap<string, readonly EntreeDuDataset<'careerLevels'>[]>>();

/** LDB 05 l.572 */
export function levelsForCareer(careerId: string, cat: Catalogue): readonly EntreeDuDataset<'careerLevels'>[] {
  const collection = collectionDuCatalogue('careerLevels', cat);
  return niveauxParCarriere(collection, [cat], () => {
    const index = new Map<string, EntreeDuDataset<'careerLevels'>[]>();
    for (const c of [...collection].sort((a, b) => a.level - b.level)) index.set(c.career.id, [...(index.get(c.career.id) ?? []), c]);
    return index;
  }).get(careerId) ?? [];
}

/** Les genres de `creature`, de genre en genre. */
export function genresDeLaCreature(creature: Pick<EntreeDuDataset<'creatures'>, 'genre'>, cat: Catalogue): EntreeDuDataset<'creatures'>[] {
  const genres: EntreeDuDataset<'creatures'>[] = [];
  for (let e = entreeDe('creatures', creature.genre?.id, cat); e && !genres.includes(e); e = entreeDe('creatures', e.genre?.id, cat)) genres.push(e);
  return genres;
}

export function isNamed(c: EntreeDuDataset<'creatures'>): boolean {
  return c.named === true;
}

/** LDB 77 l.7 */
export const profilsStandardDe = (especes: readonly Pick<EntreeDuDataset<'species'>, 'profilStandard'>[]): string[] =>
  [...new Set(especes.flatMap((s) => (s.profilStandard ? [s.profilStandard.id] : [])))];
