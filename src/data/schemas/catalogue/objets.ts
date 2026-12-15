import type { QualityInstance } from '../../../engine/types';
import { memoParIdentite } from '../../../lib/memoParIdentite';
import { parLibelle } from '../../../lib/ordre.mjs';
import { idDe, type Id } from '../grammaire/ref';
import type { DotationDeMention, QualiteDObjetRef, QualityRef, Somme, TrappingRef } from '../grammaire/reference';
import { libelleDeValeur } from '../grammaire/meta';
import { natureDeMentionSchema, type MatiereDArmure, type NatureDeMention } from '../grammaire/valeurs';
import type { TrappingData } from '../trappings.types';
import {
  collectionDuCatalogue, entreeDuCoeurDe, entreeDe, entreeDeLaCollection, ouvertParSaRegle,
  type Catalogue, type EntreeDuDataset,
} from './catalogue';
import { porteLeMarqueur } from './marqueurs';
import { parserSousCatalogue } from './references';
import { trappingsInstanciables } from './trappingsInstanciables';

type QualityData = EntreeDuDataset<'qualities'>;

export function qualityInstance(q: QualiteDObjetRef): QualityInstance {
  if ('majoration' in q) return { id: q.id, majoration: q.majoration };
  return {
    id: q.id,
    ...(q.value != null ? { value: q.value } : {}),
  };
}

/** Qualité d'OBJET magique : `capabilities.objetMagique`. ADE II 04 l.214 ; VDM 12 l.788 */
const estQualiteMagique = (q: QualityData | undefined): boolean => q?.capabilities?.objetMagique === true;

/** LDB 60 l.9-32 ; VDM 12 l.786-788 */
export const fabricationAtouts = memoParIdentite((cat: Catalogue): QualityData['id'][] =>
  collectionDuCatalogue('qualities', cat)
    .filter((q) => q.polarite === 'atout' && q.subType === 'objet' && !estQualiteMagique(q))
    .map((q) => q.id),
);

/** LDB 60 l.11, l.26 */
export const DEFAULT_FABRICATION_ATOUT = 'raffine';

/** LDB 60 l.30-32 */
export function fabricationAtoutQuality(id: string, prises: number, cat: Catalogue): QualityRef[] {
  const q = entreeDe('qualities', id, cat);
  if (!q) return [];
  return q.indice ? [{ id: q.id, value: prises }] : Array.from({ length: prises }, () => ({ id: q.id }));
}

/** AA 10 l.136 */
export const groupeDeSiege = (id: string | null | undefined, cat: Catalogue): boolean =>
  !!id && porteLeMarqueur('weaponGroup', 'siege', id, cat);

/** LDB 63 l.41-58 */
export function matiereDuGroupe(id: string | null | undefined, cat: Catalogue): MatiereDArmure | undefined {
  const groupe = entreeDe('weaponGroups', id, cat);
  return groupe?.kind === 'armour' ? groupe.matiere : undefined;
}

/** Le Groupe sous lequel se lit le Groupe `id` sous `cat` : celui que désigne son `luComme`, sinon lui-même.
 *  CRB 020 l.169 ; CRB 086 l.73-78 ; #6163 */
export function groupeLuSous(id: string, cat: Catalogue): string {
  const groupe = entreeDe('weaponGroups', id, cat);
  return (groupe?.kind === 'weapon' ? groupe.luComme?.id : undefined) ?? id;
}

/** Une référence de Groupe : l'id d'un objet du moteur, ou la référence `{ id }` d'une entrée de catalogue. */
type RefDeGroupe = string | { readonly id: string };

/** Le Groupe d'une arme sous `cat` (`groupeLuSous`) : celui qui la régit (`weaponGroup`), sinon son `subType`. AA 10 l.178-193 */
export function groupeDeLArme(arme: { readonly weaponGroup?: RefDeGroupe | null; readonly subType?: RefDeGroupe | null }, cat: Catalogue): string | undefined {
  const ref = arme.weaponGroup ?? arme.subType;
  return ref == null ? undefined : groupeLuSous(typeof ref === 'string' ? ref : ref.id, cat);
}

const bandesActives = memoParIdentite((cat: Catalogue) =>
  trappingsInstanciables(cat).filter((t) => t.remplace && ouvertParSaRegle(t, cat)));

/** LDB 63 l.97 ; #4208 */
export function bandeDe(trappingId: string, cat: Catalogue): TrappingData | undefined {
  const piece = entreeDe('trappings', trappingId, cat);
  if (!piece || piece.categorie !== 'armor' || piece.remplace || piece.capabilities?.armureDeMonture) return undefined;
  const type = piece.subType?.id;
  return type === undefined ? undefined : bandesActives(cat).find((b) => b.remplace!.some((r) => r === type));
}

const qualitesDesPiecesParLivre = memoParIdentite((cat: Catalogue) => {
  const parLivreEtType = new Map<string, Set<string>>();
  for (const entree of collectionDuCatalogue('trappings', cat)) {
    const piece = entreeDuCoeurDe('trappings', entree.id, cat);
    if (piece?.categorie !== 'armor' || piece.remplace || !piece.subType) continue;
    const cle = `${piece.source.book}:${piece.subType.id}`;
    const qualites = parLivreEtType.get(cle) ?? new Set<string>();
    for (const q of piece.qualities ?? []) qualites.add(q.id);
    parLivreEtType.set(cle, qualites);
  }
  return parLivreEtType;
});

/** #4208 */
export const qualitesDesPiecesDuLivre = (livre: string, type: string | undefined, cat: Catalogue): ReadonlySet<string> =>
  (type === undefined ? undefined : qualitesDesPiecesParLivre(cat).get(`${livre}:${type}`)) ?? new Set();

/** #4208 */
export const trappingsEnVente = memoParIdentite((cat: Catalogue): TrappingData[] =>
  trappingsInstanciables(cat).filter((t) => ouvertParSaRegle(t, cat) && !bandeDe(t.id, cat)));

/** #4208 */
export const findTrappingEnVente = (id: string, cat: Catalogue): TrappingData | undefined =>
  entreeDeLaCollection(trappingsEnVente(cat), id, cat);

/** #767 */
export function trappingDesObjetsPuisDuCatalogue(
  objets: ReadonlyMap<string, TrappingData>, id: string, cat: Catalogue | (() => Catalogue),
): TrappingData | undefined {
  return objets.get(id) ?? entreeDe('trappings', id, typeof cat === 'function' ? cat() : cat);
}

/** ZI 13 l.862 ; VDM 12 l.3 */
export const armesChoisissables = memoParIdentite((cat: Catalogue) => trappingsInstanciables(cat)
  .filter((t) => (t.categorie === 'melee' || t.categorie === 'distance') && t.damage != null && !t.unarmed)
  .filter((t) => !t.qualities.some((r) => estQualiteMagique(entreeDe('qualities', r.id, cat))))
  .map((t: TrappingData) => ({ id: t.id, label: t.label, groupe: groupeDeLArme(t, cat), sizeFor: t.sizeFor, reserveeA: t.reserveeA?.id }))
  .sort((a, b) => parLibelle(a.label, b.label)));

export type BrancheDeDotation = Extract<TrappingRef, { pick: 1 }>['of'][number];
export type JokerDArme = Extract<TrappingRef, { wildcard: 'arme' }>;

export const estDotationDObjet = (ref: TrappingRef): ref is Extract<TrappingRef, { id: string; type?: never }> =>
  'id' in ref && !('type' in ref);
export const estDotationDArgent = (ref: TrappingRef): ref is Somme => 'monnaie' in ref;
export const estMention = (ref: TrappingRef): ref is DotationDeMention => 'nature' in ref;

/** Les mentions `xs` groupées par nature, dans l'ordre de `natureDeMentionSchema`, chaque groupe sous son libellé
 *  (« Personnes ») ; une nature sans mention n'a pas de groupe. */
export function mentionsParNature<M extends { nature: NatureDeMention }>(xs: readonly M[]): { nature: NatureDeMention; titre: string; mentions: M[] }[] {
  return natureDeMentionSchema.options.flatMap((nature) => {
    const mentions = xs.filter((m) => m.nature === nature);
    return mentions.length ? [{ nature, titre: libelleDeValeur(natureDeMentionSchema, nature), mentions }] : [];
  });
}

const idDObjetSchema = idDe('trapping');

export function idDObjet(v: string | undefined, cat: Catalogue): Id<'trapping'> | undefined {
  const lu = parserSousCatalogue(idDObjetSchema, v, cat);
  return lu.success ? lu.data : undefined;
}
