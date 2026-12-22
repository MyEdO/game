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

type EntreeDeNiveau = EntreeDuDataset<'careerLevels'>;

/** Un Niveau à SA place : la carrière, le rang et les Caractéristiques qu'une entrée propre porte, qu'un alternatif tient du
 *  niveau qu'il remplace. */
export type NiveauDeCarriere = Omit<EntreeDeNiveau, 'career' | 'level' | 'characteristics'> & Required<Pick<EntreeDeNiveau, 'career' | 'level' | 'characteristics'>>;

const estPropre = (n: EntreeDeNiveau): n is EntreeDeNiveau & NiveauDeCarriere => n.alternatifA === undefined;

/** Les places de l'entrée `n` sous `cat` : elle-même si elle est propre, une par niveau remplacé sinon. */
export function projectionsDuNiveau(n: EntreeDeNiveau, cat: Catalogue): readonly NiveauDeCarriere[] {
  if (estPropre(n)) return [n];
  return (n.alternatifA ?? []).flatMap((id) => {
    const remplace = entreeDe('careerLevels', id, cat);
    return remplace && estPropre(remplace)
      ? [{ ...n, career: remplace.career, level: remplace.level, characteristics: n.characteristics ?? remplace.characteristics }]
      : [];
  });
}

/** Les Niveaux d'une carrière, triés par rang : ceux de sa ligne d'origine, et leurs alternatifs. */
type NiveauxDUneCarriere = { readonly origine: NiveauDeCarriere[]; readonly alternatifs: NiveauDeCarriere[] };
/** L'index des Niveaux par carrière, mémoïsé par l'identité de la collection et par celle du catalogue. */
const niveauxParCarriere = memoParIdentiteEtDeps<readonly EntreeDeNiveau[], ReadonlyMap<string, NiveauxDUneCarriere>>();

function niveauxDe(careerId: string, cat: Catalogue): NiveauxDUneCarriere | undefined {
  const collection = collectionDuCatalogue('careerLevels', cat);
  return niveauxParCarriere(collection, [cat], () => {
    const index = new Map<string, NiveauxDUneCarriere>();
    for (const n of collection.flatMap((e) => projectionsDuNiveau(e, cat)).sort((a, b) => a.level - b.level)) {
      const niveaux = index.get(n.career.id) ?? { origine: [], alternatifs: [] };
      index.set(n.career.id, niveaux);
      (estPropre(n) ? niveaux.origine : niveaux.alternatifs).push(n);
    }
    return index;
  }).get(careerId);
}

const AUCUN_NIVEAU: readonly NiveauDeCarriere[] = [];

/** La ligne d'ORIGINE de la carrière, triée par rang, sans ses alternatifs. LDB 05 l.572 */
export const levelsForCareer = (careerId: string, cat: Catalogue): readonly NiveauDeCarriere[] => niveauxDe(careerId, cat)?.origine ?? AUCUN_NIVEAU;

/** Les alternatifs des niveaux de la carrière, triés par rang, chacun à la place du niveau qu'il remplace.
 *  #7492 */
export const alternatifsDe = (careerId: string, cat: Catalogue): readonly NiveauDeCarriere[] => niveauxDe(careerId, cat)?.alternatifs ?? AUCUN_NIVEAU;

/** Le premier niveau de la ligne d'origine de la carrière. */
export const premierNiveau = (careerId: string, cat: Catalogue): NiveauDeCarriere | undefined => levelsForCareer(careerId, cat)[0];

export function isNamed(c: EntreeDuDataset<'creatures'>): boolean {
  return c.named === true;
}

/** LDB 77 l.7 */
export const profilsStandardDe = (especes: readonly Pick<EntreeDuDataset<'species'>, 'profilStandard'>[]): string[] =>
  [...new Set(especes.flatMap((s) => (s.profilStandard ? [s.profilStandard.id] : [])))];
