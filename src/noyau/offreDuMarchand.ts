import type { TrappingData } from '../data';
import type { Catalogue } from '../data/schemas/_catalogue.generated';
import { entreeDe } from '../data/schemas/catalogue/catalogue';
import type { Id } from '../data/schemas/grammaire/ref';
import type { QualityRef } from '../data/schemas/grammaire/reference';
import type { MerchantArchetypeDef } from '../data/schemas/merchants.types';
import { parseRefKey } from '../engine/careerSlots';
import type { Money } from '../engine/money';
import type { Availability, ItemInstance } from '../engine/types';
import type { IdDArticle } from './designations';
import type { SceneEntity } from './monde/scene';
import { ficheDeLArticle } from './etalDuMarchand';
import { type LotAPrendre } from './lieutenants';

/** Ce qu'un marchand change à la fiche des objets qu'il vend. HEPG 09 l.5, l.101-118 */
export type OffreDuMarchand = Pick<NonNullable<SceneEntity['merchant']>, 'qualitesMinimales' | 'tarifs'>;

/** Les conditions de vente en vigueur : la surcharge de l'entité `ent`, sinon l'archétype `arch`. */
export const offreDuMarchand = (ent: SceneEntity | undefined, arch: MerchantArchetypeDef): OffreDuMarchand => ({
  qualitesMinimales: structuredClone(ent?.merchant?.qualitesMinimales ?? arch.qualitesMinimales),
  tarifs: structuredClone(ent?.merchant?.tarifs ?? arch.tarifs),
});

/** Les qualités que l'objet `t` prend de l'offre `offre` : celles qu'il ne porte pas. HEPG 09 l.5 */
export const qualitesDeLOffre = (t: TrappingData | undefined, offre: OffreDuMarchand | undefined, cat: Catalogue): QualityRef[] => {
  const q = offre?.qualitesMinimales;
  if (!t || !q || t.service) return [];
  if (q.saufCategories?.includes(t.categorie) || q.saufSubTypes?.some((id) => id === t.subType?.id) || q.saufObjets?.some((id) => id === t.id)) return [];
  return q.qualities.flatMap((m) => {
    const id = entreeDe('qualities', m.id, cat)?.id;
    return id === undefined || t.qualities?.some((x) => x.id === id) ? [] : [{ ...m, id }];
  });
};

/** La fiche ou l'entrée de catalogue `f` de l'article `cle` sous l'offre `offre` : son tarif propre et ses qualités
 *  minimales. HEPG 09 l.5, l.101-118 */
export function sousLOffre<F extends { price: Partial<Money> | 'ND' | null; availability: Availability | 'ND' | null; qualities?: QualityRef[] }>(
  cle: IdDArticle, f: F, offre: OffreDuMarchand | undefined, cat: Catalogue,
): F {
  if (!offre) return f;
  const { id } = parseRefKey(cle);
  const tarif = offre.tarifs?.find((x) => x.objet.id === id);
  const qualites = qualitesDeLOffre(ficheDeLArticle(id, cat), offre, cat);
  return { ...f, ...(tarif ? { price: tarif.price, availability: tarif.availability } : {}), ...(qualites.length ? { qualities: [...(f.qualities ?? []), ...qualites] } : {}) };
}

/** Ce que la réserve de la bande donne pour l'article `cle` sous l'offre `offre` (`tarifSchema.coffre`) ; `undefined` : rien. MyEdO/game#5215 */
export interface PrixAuCoffre { objet: { id: Id<'trapping'> }; count: number }
export const prixAuCoffre = (cle: IdDArticle, offre: OffreDuMarchand | undefined): PrixAuCoffre | undefined =>
  offre?.tarifs?.find((x) => x.objet.id === parseRefKey(cle).id)?.coffre as PrixAuCoffre | undefined;

/** L'article `cle` se vend-il « magique, non identifié » sous l'offre `offre`. ADE II 21 l.43-52 */
export const venduNonIdentifie = (cle: IdDArticle, offre: OffreDuMarchand | undefined): boolean =>
  !!offre?.tarifs?.some((x) => x.objet.id === parseRefKey(cle).id && x.nonIdentifie);

/** Le lot que juge la remise de l'achat `d` (`refusDEquiperLHomme`) sous l'offre `offre` : la réserve de la bande l'a payé, ou non. MyEdO/game#5215 */
export const lotDeLAchat = ({ item }: { item: ItemInstance }, offre: OffreDuMarchand | undefined): LotAPrendre =>
  [{ kind: item.kind, ...(item.trappingId !== undefined && prixAuCoffre(item.trappingId, offre) ? { duCoffre: true as const } : {}) }];
