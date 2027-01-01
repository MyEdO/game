/**
 * Les articles vendus : l'entrée de catalogue d'une clé d'article (`refKey`), objet ou unité, lue par l'étal
 * (`noyau/merchantFlow.ts`) et par la commande d'interlude (`orderCatalog`, `engine/activities.ts`).
 */
import type { TrappingData } from '../data/schemas/trappings.types';
import type { QualityRef } from '../data/schemas/grammaire/reference';
import type { UniteAchetable } from '../data/schemas/merchants.types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, estPropose, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { sourceDeLieux } from '../data/schemas/grammaire/sourcesDeSpecs';
import { poolDeSpecs } from '../data/schemas/catalogue/ids';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { t } from '../i18n';
import { parseRefKey, refKey } from './careerSlots';
import { isTradable } from './disponibilite';
import { estLieAUnDomaine, prixDeFicheDeLObjet } from './items/gabarit';
import type { Money } from './money';
import { sujetDeLObjet } from './remedesDuCommerce';
import type { Availability } from './types';

/** Ligne de catalogue GÉNÉRALISÉE (#619 Lot A) — trapping OU UNITÉ vendue par archétype (`unitKinds`,
 *  véhicule `vehicles.json` / créature-monture `creatures.json`, facette `purchase`).
 *  SOURCE UNIQUE du triplet label/prix/Disponibilité, réutilisée par le STOCK (`tirerLeReassort`),
 *  le PAIEMENT (`payerLesAchats`) et la COMMANDE (`orderCatalog`) — jamais un lookup de prix dupliqué par site.
 *  `unit` absent = trapping ordinaire (achat → objet de sac) ; présent = achat → POSSESSION (`kind`/id du catalogue). */
export interface CatalogEntry {
  label: string;
  price: Partial<Money> | null;
  availability: Availability | null;
  qualities?: QualityRef[];
  unit?: UniteVendue;
}

/** Unité vendue : sa catégorie ACHETABLE (`unitKinds`), son id de catalogue, et `jeune`, une bête qui n'est pas mature.
 *  ADE3 69 l.13 */
export interface UniteVendue { kind: UniteAchetable; id: string; jeune?: true }

/** La spécialisation de la clé d'article d'une bête jeune (`refKey`), vendue au prix `purchase.jeune`. ADE3 69 l.13 */
const JEUNE = 'jeune';

/** La clé d'article de l'unité `u`. */
export const cleDeLUnite = (u: UniteVendue): string => refKey(u.id, u.jeune ? JEUNE : undefined);

/** Les clés d'article sous lesquelles se vend l'objet de fiche `t` : une par spécialisation quand elle fixe son prix
 *  (`sujetDeLObjet`) ou le Domaine auquel il se lie (`estLieAUnDomaine`), une par région de `regions` quand il décrit un lieu
 *  de la carte (`sourceDeLieux`), sinon la sienne. CRB 097 l.15-17 ; VDM 72 l.19, VDM 73 l.11 ; EDOC 053 l.37 */
export function clesDeLObjet(t: Pick<TrappingData, 'id' | 'specsSource'>, cat: Catalogue, regions: readonly string[] = []): string[] {
  if (regions.length && sourceDeLieux(t.specsSource)) return regions.map((region) => refKey(t.id, region));
  const lie = estLieAUnDomaine({ trappingId: t.id }, cat);
  const specs = poolDeSpecs(t, cat).filter((spec) => lie || t.specsSource === 'potions' || sujetDeLObjet(t, spec, cat)?.price);
  return specs.length ? specs.map((spec) => refKey(t.id, spec)) : [t.id];
}

/** L'entrée de catalogue de l'article `cle` (`refKey`) : un objet, à sa spécialisation et au prix qu'elle lui fixe
 *  (`sujetDeLObjet`), ou une unité, une bête jeune à son prix propre. CRB 097 l.15-17 ; ADE3 69 l.13 */
export function catalogEntryOf(cle: string, cat: Catalogue = catalogueDuProcessus()): CatalogEntry | undefined {
  const { id, spec } = parseRefKey(cle);
  // La donnée porte AUSSI les marques du livre hors des 4 classes (`'ND'`) : `isTradable` est la SEULE
  // conversion vers la classe jouable — jamais un `as Availability` qui ferait passer une marque pour
  // une classe. Non-classe → `null` : le stock l'exclut (sauf `curated`), le commerce la refuse.
  const classOf = (av: unknown): Availability | null => (isTradable(av) ? av : null);
  // Même couture pour le PRIX : la colonne Prix porte aussi une marque (`'ND'`, LDB 62 l.28/l.31,
  // LDB 68 l.11) — elle n'est pas un montant, donc elle n'entre pas dans une ligne de commerce.
  const moneyOf = (p: TrappingData['price']): CatalogEntry['price'] => (typeof p === 'object' ? p : null);
  const fiche = entreeDe('trappings', id, cat);
  if (fiche) {
    return { label: spec ? refLabel('trappings', { id, spec }, undefined, cat) : fiche.label, price: moneyOf(prixDeFicheDeLObjet({ spec }, fiche, cat)), availability: classOf(fiche.availability), qualities: fiche.qualities };
  }
  const veh = entreeDe('vehicles', id, cat);
  if (veh?.purchase?.price && enCommerce(veh)) return { label: veh.label, price: veh.purchase.price, availability: classOf(veh.purchase.availability), unit: { kind: uniteDuVehicule(veh), id } };
  const cre = entreeDe('creatures', id, cat);
  const achat = cre?.purchase;
  if (cre && achat?.jeune && spec === JEUNE) return { label: t('article.jeune', { nom: cre.label }), price: achat.jeune.price, availability: classOf(achat.availability), unit: { kind: 'bete', id, jeune: true } };
  if (cre && achat && !spec) return { label: cre.label, price: achat.price, availability: classOf(achat.availability), unit: { kind: 'bete', id } };
  const engin = entreeDe('siegeEngines', id, cat);
  if (engin && !engin.surSonVehicule) return { label: engin.label, price: moneyOf(engin.price), availability: classOf(engin.availability), qualities: engin.qualities, unit: { kind: 'engin', id } };
  return undefined;
}

type Vehicule = EntreeDuDataset<'vehicles'>;
/** Le véhicule `v` a-t-il un prix, sans être hors du commerce. */
const enCommerce = (v: Vehicule): boolean => !!v.purchase?.price && !v.purchase.horsCommerce;
/** L'unité que vend un véhicule : un navire s'il a une coque de navire (`ship`). */
const uniteDuVehicule = (v: Vehicule): 'navire' | 'vehicule-terrestre' => (v.ship ? 'navire' : 'vehicule-terrestre');

/** Les clés d'article vendues pour UNE catégorie d'unité (#619 Lot A) — DÉRIVÉS du dataset (`purchase`
 *  chiffré), jamais une liste en dur : une monture/un véhicule neuf à facette `purchase` apparaît
 *  AUTOMATIQUEMENT chez tout archétype portant sa catégorie, si son livre se propose (`estPropose`). SOURCE UNIQUE de cette dérivation. */
export function unitIdsOfKind(kind: UniteAchetable, cat: Catalogue): string[] {
  if (kind === 'bete') return collectionDuCatalogue('creatures', cat).filter((c) => c.purchase && estPropose(c, cat)).flatMap((c) => [c.id, ...(c.purchase?.jeune ? [refKey(c.id, JEUNE)] : [])]);
  if (kind === 'engin') return collectionDuCatalogue('siegeEngines', cat).filter((e) => !e.surSonVehicule && estPropose(e, cat)).map((e) => e.id);
  return collectionDuCatalogue('vehicles', cat).filter((v) => enCommerce(v) && uniteDuVehicule(v) === kind && estPropose(v, cat)).map((v) => v.id);
}
