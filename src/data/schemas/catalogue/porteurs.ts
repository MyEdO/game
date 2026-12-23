import { sizeFromProfile, sizeFromTalents, type SizeCategory } from '../../../engine/size';
import type { z } from 'zod';
import type { RefDesignee } from '../grammaire/ref';
import type { harvestRaritySchema } from '../grammaire/valeurs';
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

/** La fiche `id` est-elle une des `creatures`, ou une créature de leur genre ? ZI 13 l.761 */
export function estUneDesCreatures(id: string | undefined, creatures: readonly string[], cat: Catalogue): boolean {
  const creature = entreeDe('creatures', id, cat);
  return !!creature && [creature, ...genresDeLaCreature(creature, cat)].some((e) => creatures.includes(e.id));
}

export function isNamed(c: Pick<EntreeDuDataset<'creatures'>, 'named'>): boolean {
  return c.named === true;
}

/** Ce que `rareteDeLaCreature` lit d'un profil. */
type ProfilARecolter = Pick<EntreeDuDataset<'creatures'>, 'genre' | 'named' | 'harvest' | 'sansRecolte' | 'grantGroups' | 'followsCharacterRules'>;

/** La rareté de récolte de `creature` : la sienne, sinon celle du plus proche de ses genres qui en dit une, « Unique » pour
 *  un individu nommé ; `null` quand elle, ou ce genre, ne se récolte pas ; `undefined` quand rien ne le dit.
 *  ZI 13 l.286, l.319-385 ; MyEdO/game#738 */
export function rareteDeLaCreature(creature: ProfilARecolter, cat: Catalogue): z.infer<typeof harvestRaritySchema> | null | undefined {
  if (creature.harvest) return creature.harvest.rarity;
  for (const e of [creature, ...genresDeLaCreature(creature, cat)]) {
    if (e.harvest) return isNamed(creature) ? 'unique' : e.harvest.rarity;
    if (e.sansRecolte || e.followsCharacterRules || e.grantGroups?.some((g) => entreeDe('groups', g, cat)?.sansRecolte)) return null;
  }
  return undefined;
}

/** LDB 77 l.7 */
export const profilsStandardDe = (especes: readonly Pick<EntreeDuDataset<'species'>, 'profilStandard'>[]): string[] =>
  [...new Set(especes.flatMap((s) => (s.profilStandard ? [s.profilStandard.id] : [])))];
