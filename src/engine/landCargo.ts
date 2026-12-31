/**
 * COMMERCE TERRESTRE & FLUVIAL — couche PURE de Mort sur le Reik Compagnon ch.11 « Règles du commerce »
 * (p.70-78), données verbatim `land-cargo.json` et voie `terre` de `cargoes.json`. PARENT terrestre du commerce maritime (MDG 81) : il
 * réutilise le TRONC COMMUN `cargo.ts` (modèle de lot, tirage saisonnier, prix de base, Marchandage) et
 * n'ajoute QUE ce que le RAW MSRC diffère du maritime :
 *  - Disponibilité en DEUX temps (l.22-38) : d'abord une CHANCE de trouver un marchand ((Taille + Richesse)
 *    × 10 %, doublée pour un Emplacement « Commerce »), PUIS la Taille de la cargaison ((Taille + Richesse)
 *    × [1d100 arrondi à la dizaine sup.] ; centre de Commerce → on inverse le d100 et on garde le plus grand).
 *  - Qualité SECRÈTE du Vin (l.93-104) : d10 → échelon de qualité → prix (Kemperbad : +2 échelons) ; Test
 *    d'Évaluation Intermédiaire (Accessible si Résistance à l'alcool ≥ 50).
 *  - Vente (l.133-160) : Demande = Taille × 10 (+30 si Commerce) ; Mise à prix par Richesse ; bradage à la
 *    MOITIÉ du prix de base (l.160, ≠ quart maritime).
 *  - Rumeurs commerciales (l.176-303) : Test de Ragot Complexe (−10) → Emplacement aléatoire → rumeur → un
 *    bien correspondant s'y vend le DOUBLE de son prix de base.
 */
import type { IdDeLieu } from '../lib/idDeLieu';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';
import type { Trafic } from './contrebande';
import {
  moyenneDuDe,
  DE_CENT,
  type LancerUnDe,
} from './dice';
import { deDeLaTableTiree, findTableEntryIndex } from './tables';
import type { Difficulty } from './types';
import type { Season } from './travelStages';
import { type CargoDef, type Voie, isTradeHubColumn, rollSeasonalCargo, cargoBasePrice, prixDeBaseAttendu, prixParPointDEnc } from './cargo';

/** La voie du catalogue que porte la table de ce livre (MSRC 40 l.69-76). */
export const VOIE_TERRESTRE: Voie = 'terre';

/** Les tables de rumeurs commerciales, chacune à son document : celle du commerce (MSRC 40 l.273-295), celle du milieu
 *  (Salzenmund 71 l.98-113). */
export const TABLES_DE_RUMEURS = ['land-cargo.json', 'contrebande.json'] as const;
/** L'id d'une table de rumeurs commerciales, parmi `TABLES_DE_RUMEURS`. */
export type TableDeRumeurs = (typeof TABLES_DE_RUMEURS)[number];
/** Ce qu'une rumeur annonce de ses biens : on les y demande, ou on les y offre. */
export const SENS_DE_RUMEUR = ['demande', 'offre'] as const;
/** Le sens d'une rumeur commerciale, parmi `SENS_DE_RUMEUR`. */
export type SensDeRumeur = (typeof SENS_DE_RUMEUR)[number];

/** Une rangée d'une table de rumeurs. */
type RangeeDeRumeur<T extends TableDeRumeurs = TableDeRumeurs> = Catalogue[T]['rumeurs']['entries'][number];

/** Profil COMMERCIAL d'un Lieu terrestre/fluvial (Index géographique, l.183-278) — composé du LIEU de la carte du monde
 *  (`marcheDuLieu` : son marché d'auteur à sa Taille et à sa Richesse). Reproduit les colonnes de l'Index. */
export interface LandMarketProfile {
  /** Indice de Taille de la communauté (1 Hameau … 4 Grande ville, l.44-50). */
  taille: number;
  /** Indice de Richesse, l.52-60 : 1 Pauvre … 5 Florissant. « Misérable » y porte « - » — il n'a AUCUN
   *  indice, donc rien à authorer sous 1 (le schéma de scène borne la saisie à 1..5,
   *  `src/data/schemas/defs-scenes/worldmap.ts`). */
  richesse: number;
  /** Colonne Produits : ids d'entrées de la voie `terre` de `cargoes.json` — marchandises et/ou MARQUEURS
   *  (`echangeable: false`), le catalogue porte les deux (l.24-28, l.119). */
  produits: string[];
  /** Biens en Demande (facultatif) — informatif / futur ; la Demande RAW dépend surtout de Taille+Commerce. */
  demande?: string[];
  /** Ce que le lieu taxe ou interdit (`market.trafic`), lu par `natureAuLieu` (`engine/contrebande.ts`). Salzenmund 71 l.47 */
  trafic?: readonly Trafic[];
  /** Le Lieu tire sa Richesse du COMMERCE (colonne Produits « Commerce ») → centre de commerce : on inverse
   *  le d100 de quantité et on garde le plus grand (l.40-42). Champ AUTHORÉ, distinct de la qualité de
   *  plaque tournante (`isTradeHubColumn`) : l'inversion ne vise que les Lieux qui en TIRENT leur Richesse. */
  commerceRichesse?: boolean;
  /** Régions à Vin/Eau-de-vie supérieurs (Kemperbad, Brandenburg…) : +N échelons de qualité (l.95). */
  wineBonusEchelons?: number;
  /** Réplique de halle (saveur maison, pas de RAW) de l'hôte du marché — surcharge PAR LIEU du défaut
   *  partagé (`lieux-services.json` id `marche`). Résolue par l'UI, jamais lue par une règle. */
  hostLine?: string;
  /** Bande d'ambiance du marché — surcharge PAR LIEU du défaut partagé. Résolue par l'UI (slot
   *  `backdrop` de `ScreenShell`), jamais lue par une règle. */
  backdrop?: { id: string };
}

/** Le Lieu est-il une plaque tournante du Commerce (colonne Produits « Commerce », l.28) ? PUR. */
export function hasCommerce(place: LandMarketProfile, cat: Catalogue = catalogueDuProcessus()): boolean {
  return isTradeHubColumn(place.produits, cat);
}

/** Le barème d'une recherche : ce que vaut chaque point de Taille et de Richesse, et ce qu'ajoute le Commerce en Produits. */
interface BaremeDeRecherche { facteur: number; bonusDeCommerce: number }

/** % de CHANCE qu'une recherche aboutisse à ce Lieu au barème `bareme` : (Taille + Richesse) × multiplicateur, plus le bonus
 *  de Commerce ; à défaut du barème, celui d'un marchand ayant une cargaison à vendre. PUR. MSRC 40 l.23-25 ;
 *  Salzenmund 71 l.43, l.57 */
export function availabilityPct(
  place: LandMarketProfile, cat: Catalogue = catalogueDuProcessus(),
  bareme: BaremeDeRecherche = { facteur: cat['land-cargo.json'].achat.multiplicateurDeDisponibilite, bonusDeCommerce: 0 },
): number {
  return (place.taille + place.richesse) * bareme.facteur + (hasCommerce(place, cat) ? bareme.bonusDeCommerce : 0);
}

const roundUpToTens = (n: number): number => Math.ceil(n / 10) * 10;

/** Inverse d'un d100 (36 → 63, l.42) — inversion des deux chiffres ; 100 et « 00 » restent 100. */
function invertD100(v: number): number {
  if (v >= 100) return 100;
  const inv = (v % 10) * 10 + Math.floor(v / 10);
  return inv === 0 ? 100 : inv;
}

/** TAILLE de la cargaison disponible en points d'Encombrement (l.36-42) : (Taille + Richesse) × [1d100
 *  arrondi à la dizaine SUPÉRIEURE]. Centre de Commerce → on inverse aussi le d100 et on garde le plus
 *  grand des deux arrondis (l.40-42). PUR. */
export function rollCargoQuantity(place: LandMarketProfile, lancer: LancerUnDe): { d100: number; enc: number } {
  const r = lancer(DE_CENT);
  return { d100: r, enc: quantiteDeCargaison(place, r) };
}

/** La taille de la cargaison au d100 `r`. L'inversion (l.40-42) ne concerne que les Lieux « tirant leur Richesse du
 *  Commerce » (`commerceRichesse`), pas tout Lieu ayant « Commerce » en Produits : Grünburg, 46 → 50. PUR. MSRC 40 l.35-41 */
function quantiteDeCargaison(place: LandMarketProfile, r: number): number {
  const tens = place.commerceRichesse ? Math.max(roundUpToTens(r), roundUpToTens(invertD100(r))) : roundUpToTens(r);
  return (place.taille + place.richesse) * tens;
}

/** Cargaison ALÉATOIRE de la saison (Tableau des cargaisons aléatoires, MSRC 40 l.69-76) — table TERRESTRE. PUR. */
export function rollRandomLandCargo(season: Season, lancer: LancerUnDe, cat: Catalogue = catalogueDuProcessus()): CargoDef {
  return rollSeasonalCargo(VOIE_TERRESTRE, season, lancer, cat);
}

/** Rang et libellés du barème au tirage de l’offre. MSRC 40 l.91-102 */
export interface QualiteSecreteDuVin {
  rang: number;
  libelles: readonly string[];
}

/** MSRC 40 l.89, l.93-102, l.162 */
export const rollWineQuality = (lancer: LancerUnDe, bonusEchelons = 0, cat: Catalogue = catalogueDuProcessus()): QualiteTireeDuVin =>
  qualiteDuVinAuDe(lancer(deDeLaTableTiree(cat['land-cargo.json'].qualiteDuVin)), bonusEchelons, cat);

/** Une qualité du vin tirée : son dé, son nom, son prix en CO par point d'Enc, et le secret qu'elle fait. */
interface QualiteTireeDuVin { roll: number; label: string; price: number; qualite: QualiteSecreteDuVin }

/** La qualité du vin au dé `tirage`. PUR. MSRC 40 l.91-102 */
function qualiteDuVinAuDe(tirage: number, bonusEchelons: number, cat: Catalogue): QualiteTireeDuVin {
  const { entries } = cat['land-cargo.json'].qualiteDuVin;
  const rangTire = Math.max(0, findTableEntryIndex(entries, tirage));
  const rang = Math.min(entries.length - 1, rangTire + Math.max(0, bonusEchelons));
  const tier = entries[rang];
  return {
    roll: tirage,
    label: tier.label,
    price: prixParPointDEnc(tier.price, VOIE_TERRESTRE, cat),
    qualite: { rang, libelles: entries.map((e) => e.label) },
  };
}

/** Prix en CO par point d'Enc et qualité secrète issue du même tirage. MSRC 40 l.78-102, l.162 */
export function landCargoBasePrice(cargo: CargoDef, season: Season, place: LandMarketProfile | undefined, lancer: LancerUnDe, cat: Catalogue = catalogueDuProcessus()): {
  basePrice: number;
  qualiteSecreteDuVin?: QualiteSecreteDuVin;
} {
  if (!cargo.wine) return { basePrice: cargoBasePrice(cargo, season, lancer, cat) };
  const { price, qualite } = rollWineQuality(lancer, place?.wineBonusEchelons ?? 0, cat);
  return { basePrice: price, qualiteSecreteDuVin: qualite };
}

/** Ce que l'offre de `cargo` à la halle `place` vaut au dé moyen, avant de s'y rendre : sa taille (`quantiteDeCargaison`) et
 *  son prix de base. PUR. MSRC 40 l.23-49, l.78-102 */
export function offreAttendue(cargo: CargoDef, season: Season, place: LandMarketProfile, cat: Catalogue): { enc: number; basePrice: number } {
  const enc = quantiteDeCargaison(place, 50);
  if (!cargo.wine) return { enc, basePrice: prixDeBaseAttendu(cargo, season, cat) };
  const milieu = Math.floor(moyenneDuDe(deDeLaTableTiree(cat['land-cargo.json'].qualiteDuVin)));
  return { enc, basePrice: qualiteDuVinAuDe(milieu, place.wineBonusEchelons ?? 0, cat).price };
}

/** Difficulté du Test d'Évaluation de la qualité du Vin (MSRC 40 l.93) : Intermédiaire, ou Accessible si le
 *  personnage a une Compétence Résistance à l'alcool ≥ 50. PUR. */
export function wineEvalDifficulty(alcoholResist: number, cat: Catalogue = catalogueDuProcessus()): Difficulty {
  const { seuilResistanceAlcool, difficulteEvaluationVinFacile, difficulteEvaluationVin } = cat['land-cargo.json'].achat;
  return alcoholResist >= seuilResistanceAlcool ? difficulteEvaluationVinFacile : difficulteEvaluationVin;
}

/** MSRC 40 l.93 */
export function wineEvalReveal({ rang, libelles }: QualiteSecreteDuVin, success: boolean, sl: number): number {
  if (success) return rang;
  const last = libelles.length - 1;
  const step = Math.max(1, Math.abs(sl));
  return rang + step <= last ? rang + step : Math.max(0, rang - step);
}

/** Surcoût d'un LOT PARTIEL à l'achat (MSRC 40 l.128) : « le prix de base par 10 Points d'Encombrement doit être
 *  augmenté de 10 % ». Les marchands ne vendent pas moins de `encMin` (MSRC 40 l.128). */
export const partialSurchargePct = (cat: Catalogue = catalogueDuProcessus()): number => cat['land-cargo.json'].achat.pctSurcoutPartiel;
/** L'Encombrement minimal d'un achat de cargaison terrestre. */
export const minCargoEnc = (cat: Catalogue = catalogueDuProcessus()): number => cat['land-cargo.json'].achat.encMin;

/** Compétence Marchandage d'un petit marchand pris au hasard (MSRC 40 l.126) : 2d10 + 30 (≈ 32-50). PUR. */
export function rollMerchantSkill(lancer: LancerUnDe, cat: Catalogue = catalogueDuProcessus()): number {
  const { d10, plus } = cat['land-cargo.json'].achat.competenceDuMarchand;
  return lancer({ n: d10, sides: 10, plus });
}

/** Nombre visé du d100 « trouver un acheteur » à la VENTE (MSRC 40 l.142) : Taille × 10, +30 si le Lieu a le
 *  Commerce en Produits. Un échec autorise une 2ᵉ tentative sur la moitié de la cargaison (couche flux). PUR. */
export function sellDemandTarget(place: LandMarketProfile, cat: Catalogue = catalogueDuProcessus()): number {
  const { cibleParTaille, bonusDeCommerce } = cat['land-cargo.json'].vente;
  return place.taille * cibleParTaille + (hasCommerce(place, cat) ? bonusDeCommerce : 0);
}

/** Mise à prix d'un acheteur (MSRC 40 l.144-152) : % du prix de base selon l'Indice de richesse du Lieu. PUR.
 *  Renvoie le POURCENTAGE (ex. 80, 100). Le tableau donne une ligne par indice de 1 à 5 et rien
 *  au-delà : un indice hors de ce domaine est NOMMÉ, jamais rabattu en silence sur une bande. MSRC 40 l.146-152 */
export function sellOfferPct(place: LandMarketProfile, cat: Catalogue = catalogueDuProcessus()): number {
  const { offreParRichesse } = cat['land-cargo.json'].vente;
  const i = findTableEntryIndex(offreParRichesse, place.richesse);
  if (i < 0) {
    throw new Error(
      `Mise à prix : Indice de richesse ${place.richesse} hors du tableau (MSRC 40 l.146-152, une ligne par indice de 1 à 5) — aucune ligne d'offre ne le couvre.`,
    );
  }
  return 100 + offreParRichesse[i].pct;
}

/** BRADER une cargaison invendable (MSRC 40 l.156) : « pour la moitié de son prix de base » à tout Lieu ayant le
 *  Commerce en Produits. `null` si le Lieu ne s'y prête pas. PUR. */
export function landDumpingPct(place: LandMarketProfile, cat: Catalogue = catalogueDuProcessus()): number | null {
  return hasCommerce(place, cat) ? cat['land-cargo.json'].vente.pctDeBradage : null;
}

/** Difficulté du Test de Ragot pour dénicher une rumeur commerciale. MSRC 40 l.176 */
export const gossipRule = (cat: Catalogue = catalogueDuProcessus()) => cat['land-cargo.json'].ragot;

/** La rangée `id` de la table de rumeurs `table` de `cat`, sinon `undefined`. MSRC 40 l.275 ; Salzenmund 71 l.100 */
export function rangeeDeRumeur<T extends TableDeRumeurs>(id: string, table: T, cat: Catalogue = catalogueDuProcessus()): RangeeDeRumeur<T> | undefined {
  const entries: readonly RangeeDeRumeur<T>[] = cat[table].rumeurs.entries;
  return entries.find((r) => r.id === id);
}

/** Les biens que la rangée `rangee` annonce dans le sens `sens` ; `undefined` si elle n'en dit rien. PUR. */
export function biensDeLaRumeur(rangee: RangeeDeRumeur, sens: SensDeRumeur): readonly string[] | undefined {
  if ('biens' in rangee) return sens === 'demande' ? rangee.biens : undefined;
  return sens === 'demande' ? rangee.demande : rangee.offre?.cargaisons.map((c) => c.cargo.id);
}

/** Le multiplicateur du prix de base que paie l'acheteur d'une rumeur de chaque table. MSRC 40 l.176 ; Salzenmund 71 l.81 */
export const MULT_DES_RUMEURS: Readonly<Record<TableDeRumeurs, number>> = { 'land-cargo.json': 2, 'contrebande.json': 1 };

/** Rumeur commerciale PERSISTANTE, entendue par la compagnie `porteur` (l'id d'une compagnie de la partie,
 *  `IdDeCompagnie` du noyau) : à l'Emplacement `placeId` (un AUTRE Lieu, tiré via l'index géographique = un Lieu à
 *  `market` de la carte du monde), les `biens` sont demandés et s'y vendent au `mult` du prix de base, ou offerts (`sens`).
 *  MSRC 40 l.176 ; Salzenmund 71 l.98-113 ; MyEdO/game#7023 */
export interface RumeurDePrix {
  genre: 'prix';
  porteur: string;
  placeId: IdDeLieu;
  biens: string[];
  mult: number;
  /** La table dont la rumeur est tirée, et l'id de sa rangée, que relit le carnet (`rangeeDeRumeur`). MSRC 40 l.275 */
  table: TableDeRumeurs;
  rangee: string;
  sens: SensDeRumeur;
  /** Jour de campagne (`dayIndex`) où la rumeur a été entendue, relu au carnet (`carnetEnVue`). */
  jour: number;
}

/** Une rumeur de la table `table`, entendue par la compagnie `porteur`, demande-t-elle `cargoId` au Lieu `placeId` ? PUR.
 *  MSRC 40 l.176 ; Salzenmund 71 l.55 */
export function tradeRumourApplies(r: RumeurDePrix, porteur: string, placeId: IdDeLieu, cargoId: string, table: TableDeRumeurs): boolean {
  return r.table === table && r.sens === 'demande' && r.porteur === porteur && r.placeId === placeId && r.biens.includes(cargoId);
}

/** Multiplicateur de prix d'une vente licite de `cargoId` à `placeId` pour la compagnie `porteur` d'après le board (l.180 : ×2 si
 *  une de ses rumeurs correspond, 1 sinon). PUR. */
export function tradeRumourMult(board: readonly RumeurDePrix[], porteur: string, placeId: IdDeLieu, cargoId: string): number {
  const hit = board.find((r) => tradeRumourApplies(r, porteur, placeId, cargoId, 'land-cargo.json'));
  return hit ? hit.mult : 1;
}
