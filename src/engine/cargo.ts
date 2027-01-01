/** MSRC 40 ; MDG 15 */
import type { FabriqueDId } from './fabriqueDId';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { SansMarqueNonAffichable } from '../i18n/playerText';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, type Catalogue, type EntreeDuDataset } from '../data/schemas/catalogue/catalogue';
import { garanti } from '../lib/garanti';
import { memoParIdentite } from '../lib/memoParIdentite';
import type { LancerUnDe } from './dice';
import { moyenneDuDe } from './dice';
import { deDeLaTableTiree, findTableEntry } from './tables';
import type { Season } from './travelStages';
import type { PossessionLocation } from './possession';
import { PA_PER_CO } from './money';

/** Une entrée de catalogue de cargaison, au type de son schéma (`schemas/defs/commerce/cargoes.ts`) : une marchandise, ou un
 *  MARQUEUR de la colonne Production/Produits de l'Index (« Commerce », « Minimum vital », « Subsistance »,
 *  `echangeable: false`), qui partage le vocabulaire des cargaisons sans disponibilité ni prix. MSRC 40 l.23-27 ;
 *  MSRC 40 l.78-89 ; MDG 81 l.15 ; MDG 81 l.112-128 */
export type CargoEntry = EntreeDuDataset<'cargoes'>;

/** Un type de cargaison (bien volumineux) : prix du livre par saison, ou un jet de dés (`{dice}`), dans l'unité
 *  de sa voie (`prixParPointDEnc`). */
export type CargoDef = Exclude<CargoEntry, { echangeable: false }>;

/** La VOIE d'une cargaison : la table du livre qui la porte — maritime (MDG 81), terrestre et fluviale
 *  (MSRC 40). */
export type Voie = CargoEntry['voie'];

/** L'entrée est-elle une marchandise (achetable/vendable) ? Lit le CHAMP d'exclusion. PUR. */
export function isEchangeable(entry: CargoEntry): entry is CargoDef {
  return entry.echangeable !== false;
}

/** Résout une entrée QUELCONQUE du catalogue, marqueur compris (libellé d'affichage) : un id y est
 *  unique, quelle que soit sa voie. */
export const findCargoEntryById = (id: string, cat: Catalogue = catalogueDuProcessus()): CargoEntry | undefined =>
  entreeDe('cargoes', id, cat);

/** Les MARCHANDISES de chaque voie, filtrées À LA SOURCE sur le champ d'exclusion : négoce, éditeur et
 *  Compendium n'y voient jamais un marqueur. */
const marchandisesParVoie = memoParIdentite((cat: Catalogue): Readonly<Record<Voie, readonly CargoDef[]>> => {
  const marchandises = collectionDuCatalogue('cargoes', cat).filter(isEchangeable);
  return { mer: marchandises.filter((c) => c.voie === 'mer'), terre: marchandises.filter((c) => c.voie === 'terre') };
});

/** Les marchandises d'une voie, dans l'ordre du catalogue. */
export const marchandisesDe = (voie: Voie, cat: Catalogue = catalogueDuProcessus()): readonly CargoDef[] =>
  marchandisesParVoie(cat)[voie];

/** Résout une MARCHANDISE, quelle que soit sa voie (les marqueurs ne sont ni achetables ni vendables). */
export function findCargoById(id: string, cat: Catalogue = catalogueDuProcessus()): CargoDef | undefined {
  const entree = findCargoEntryById(id, cat);
  return entree && isEchangeable(entree) ? entree : undefined;
}

export const nomDeLaCargaison = (id: string, cat: Catalogue): string => garanti(findCargoEntryById(id, cat), id, 'cargaison au catalogue').label;

/** L'entrée désigne-t-elle une PLAQUE TOURNANTE du commerce ? Lit le CHAMP `tradeHub` du marqueur
 *  (MSRC 40 l.23-27, MDG 81 l.15) — SOURCE UNIQUE du concept pour les deux commerces : aucun site ne
 *  teste l'id d'une entrée de la colonne Production/Produits. Une entrée absente du catalogue (id
 *  inconnu) n'en est pas une. PUR. */
export function isTradeHubEntry(entry: CargoEntry | undefined): boolean {
  return !!entry && !isEchangeable(entry) && entry.tradeHub === true;
}

/** La colonne Production/Produits d'un Lieu, terrestre ou maritime, le désigne-t-elle comme plaque
 *  tournante ? PUR. */
export function isTradeHubColumn(produits: readonly string[] | undefined, cat: Catalogue = catalogueDuProcessus()): boolean {
  return (produits ?? []).some((id) => isTradeHubEntry(findCargoEntryById(id, cat)));
}

/** Le document de `cargaisons-aleatoires.json` qui tire la colonne `saison` de la table de `voie`, lu à l'appel.
 *  MDG 81 l.96-110 ; MSRC 40 l.67-76 */
export function tableDesCargaisons(
  voie: Voie,
  saison: Season,
  cat: Catalogue = catalogueDuProcessus(),
): EntreeDuDataset<'cargaisonsAleatoires'> {
  const table = collectionDuCatalogue('cargaisonsAleatoires', cat).find((t) => t.voie === voie && t.saison === saison);
  return garanti(table, `${voie} › ${saison}`, 'colonne du Tableau des cargaisons');
}

/** Cargaison ALÉATOIRE de la saison : au dé du document de la colonne (`tableDesCargaisons`), dont les rangées
 *  couvrent ce dé au parse (`defs/commerce/cargaisons-aleatoires.ts`). PUR. MDG 81 l.96 ; MSRC 40 l.67 */
export function rollSeasonalCargo(voie: Voie, saison: Season, lancer: LancerUnDe, cat: Catalogue = catalogueDuProcessus()): CargoDef {
  const table = tableDesCargaisons(voie, saison, cat);
  const { id } = findTableEntry(table.entries, lancer(deDeLaTableTiree(table)));
  return garanti(findCargoById(id, cat), id, 'marchandise du Tableau des cargaisons');
}

const fichierParVoie = { mer: 'sea-cargo.json', terre: 'land-cargo.json' } as const;

/** SEULE conversion d'un prix du livre de la voie en CO par point d'Enc, l'unité de `CargoLot.basePriceGold`.
 *  PUR. MSRC 40 l.89, MDG 81 l.128 */
export function prixParPointDEnc(prixDuLivre: number, voie: Voie, cat: Catalogue = catalogueDuProcessus()): number {
  return prixDuLivre / cat[fichierParVoie[voie]].prixDuLivre.encParPrix;
}

/** Le prix de base au dé moyen, là où un dé le fixe. PUR. MSRC 40 l.78-89 ; MDG 81 l.112-128 */
export const prixDeBaseAttendu = (cargo: CargoDef, season: Season, cat: Catalogue): number =>
  prixParPointDEnc('dice' in cargo.price ? moyenneDuDe(cargo.price.dice) : cargo.price[season], cargo.voie, cat);

/** MSRC 40 l.78-89 ; MDG 81 l.112-128 */
export function cargoBasePrice(cargo: CargoDef, season: Season, lancer: LancerUnDe, cat: Catalogue = catalogueDuProcessus()): number {
  return prixParPointDEnc('dice' in cargo.price ? lancer(cargo.price.dice) : cargo.price[season], cargo.voie, cat);
}

/** Un LOT de cargaison en cale/soute (`basePriceGold` = prix de base NOTÉ à l'achat, CO par point d'Enc —
 *  le Vin fige sa qualité/son 3d10 à ce moment). Modèle commun aux deux commerces. `uid` : son identité, posée à
 *  sa naissance (achat, repêchage, part séparée d'un transfert) ; deux lots du même `cargoId` restent distincts. */
export interface CargoLot {
  uid: string;
  cargoId: string;
  enc: number;
  basePriceGold: number;
  /** La nature sous laquelle le lot fut acheté sous le manteau (`contrebande.json › natures`). Salzenmund 71 l.71-81 */
  nature?: string;
  /** La nature que ses papiers régularisent, et les moindres (`natureIllicite`). Salzenmund 69 l.46 */
  papiers?: string;
  /** Son achat à une halle : le lieu, le jour de campagne, et le prix payé en CO par point d'Enc. MSRC 40 l.140 ; Salzenmund 71 l.59 */
  achat?: { lieu: IdDeLieu; jour: number; prixGold: number };
  /** La halle où sa vente s'est close sans acheteur, et le jour. MSRC 40 l.142 */
  refus?: { lieu: IdDeLieu; jour: number };
  /** Le dernier lieu où il est entré. MyEdO/game#7473 */
  passe?: IdDeLieu;
}

/** VALEUR de la cargaison au prix de base noté de chaque lot, en sous de cuivre. PUR. MDG 81 l.29, l.128 */
export function valeurDeLaCargaison(lots: CargoLot[]): number {
  return Math.round(lots.reduce((s, l) => s + Math.max(0, l.enc) * l.basePriceGold, 0) * PA_PER_CO);
}

/** Les `lots` dont `enc` sort du lot `uid`, retiré quand il s'y épuise. */
export const sansLaPart = (lots: readonly CargoLot[], uid: string, enc: number): CargoLot[] =>
  lots.flatMap((l) => (l.uid !== uid ? l : enc >= l.enc ? [] : { ...l, enc: l.enc - enc }));

/** Enc embarqué sur l'ensemble des lots ou pour une marchandise donnée. PUR. */
export function cargoTotalEnc(lots: readonly CargoLot[], cargoId?: string): number {
  return lots.reduce((enc, lot) => {
    if (cargoId !== undefined && lot.cargoId !== cargoId) return enc;
    return enc + Math.max(0, lot.enc);
  }, 0);
}

/** SÉPARE jusqu'à `enc` points d'une cargaison (au fil des lots de cet id) en deux parts qui conservent
 *  chacune leur `basePriceGold` et leur `uid` : `remaining` (ce qui reste) et `taken` (ce qui a été prélevé,
 *  splitté au besoin sur le dernier lot). PUR (nouvelles listes) — brique commune du retrait et du transfert. */
export function splitCargo(lots: CargoLot[], cargoId: string, enc: number): { remaining: CargoLot[]; taken: CargoLot[] } {
  let left = Math.max(0, enc);
  const remaining: CargoLot[] = [];
  const taken: CargoLot[] = [];
  for (const l of lots) {
    if (l.cargoId !== cargoId || left <= 0) { remaining.push(l); continue; }
    const take = Math.min(l.enc, left);
    left -= take;
    if (take > 0) taken.push({ ...l, enc: take });
    if (l.enc - take > 0) remaining.push({ ...l, enc: l.enc - take });
  }
  return { remaining, taken };
}

/** RETIRE `enc` points d'une cargaison (avarie, vol, vente partielle) — au fil des lots de cet id ; les
 *  lots vidés disparaissent. PUR (nouvelle liste). */
export function removeCargo(lots: CargoLot[], cargoId: string, enc: number): { lots: CargoLot[]; removed: number } {
  const { remaining, taken } = splitCargo(lots, cargoId, enc);
  return { lots: remaining, removed: taken.reduce((s, l) => s + l.enc, 0) };
}

// ── RISQUE sur la marchandise (lot D #327) — avaries, voie d'eau, pillage ─────────────────────────

/** RETIRE un MONTANT d'Enc au fil des lots que `prend` admet, tous sans lui (pillage partiel, vol gradué, feu) — arrondi à
 *  l'entier, lots vidés éliminés ; rend la perte de chaque lot touché, dans l'ordre des lots. MDG 68 l.28. PUR (nouvelle
 *  liste). */
export function spoilCargoByEnc(lots: CargoLot[], enc: number, prend: (l: CargoLot) => boolean = () => true): { lots: CargoLot[]; pertes: { cargoId: string; enc: number }[] } {
  let left = Math.max(0, Math.round(enc));
  const remaining: CargoLot[] = [];
  const pertes: { cargoId: string; enc: number }[] = [];
  for (const l of lots) {
    if (left <= 0 || !prend(l)) { remaining.push(l); continue; }
    const take = Math.min(Math.max(0, l.enc), left);
    left -= take;
    if (take > 0) pertes.push({ cargoId: l.cargoId, enc: take });
    if (l.enc - take > 0) remaining.push({ ...l, enc: l.enc - take });
  }
  return { lots: remaining, pertes };
}

/** Les lots qui ne sont pas étanches perdent toute leur valeur quand le bateau prend l'eau : ceux qui restent, et la perte
 *  de chaque lot gâté. MDG 70 l.21 ; MSRC 29 l.61 */
export function gaterLesLotsNonEtanches(lots: readonly CargoLot[], cat: Catalogue): { lots: CargoLot[]; pertes: { cargoId: string; enc: number }[] } {
  const etanche = (l: CargoLot) => findCargoById(l.cargoId, cat)?.etanche === true;
  return { lots: lots.filter(etanche), pertes: lots.filter((l) => !etanche(l) && l.enc > 0).map(({ cargoId, enc }) => ({ cargoId, enc })) };
}

/** Le feu prend-il le lot `l` : il ne lui résiste pas. MDG 68 l.28 ; EER 014 l.68. PUR. */
export const lotQuiBrule = (l: CargoLot, cat: Catalogue): boolean => findCargoById(l.cargoId, cat)?.resisteAuFeu !== true;

/** RETIRE un POURCENTAGE de l'Enc TOTAL (pillage/vol gradué) — arrondi à l'entier le plus proche, réparti
 *  au fil des lots (`spoilCargoByEnc`). `pct` borné 0..100. PUR (nouvelle liste). */
export function spoilCargoByPct(lots: CargoLot[], pct: number): { lots: CargoLot[]; pertes: { cargoId: string; enc: number }[] } {
  const p = Math.max(0, Math.min(100, pct));
  return spoilCargoByEnc(lots, Math.round(cargoTotalEnc(lots) * p / 100));
}

/** Issue d'une péripétie dangereuse terrestre pour la cargaison du convoi. https://github.com/MyEdO/game/issues/327#issuecomment-4945245936
 *  Combat gagné = le convoi est sauf ; fuite = perte partielle ; défaite = pillage lourd.
 *  Les taux sont des paramètres MAISON (`vol-terrestre-fuite-pct`/`vol-terrestre-defaite-pct`). */
export type CargoRaidOutcome = 'victoire' | 'fuite' | 'defaite';

/** Pourcentage d'Enc perdu selon l'issue du combat de vol terrestre (victoire = 0 ; fuite = `fleePct` ;
 *  défaite = `lossPct`). Taux bornés 0..100. PUR. */
export function cargoRaidLossPct(outcome: CargoRaidOutcome, fleePct: number, lossPct: number): number {
  if (outcome === 'victoire') return 0;
  return Math.max(0, Math.min(100, outcome === 'fuite' ? fleePct : lossPct));
}

/** Où se trouve un porteur, résolu : avec une compagnie (par son id), laissé à un Lieu, ou embarqué sur un hôte. */
export type LieuDuPorteur = { kind: 'avec'; compagnie: string } | Exclude<PossessionLocation, { kind: 'avec-son-proprietaire' }>;

/** Ce qui SITUE un porteur (décision 5) : son id STABLE — id de Combattant, uid de Possession, ou id du
 *  navire de campagne — et son lieu résolu (`LieuDuPorteur`), `null` s'il n'est nulle part. */
export interface PorteurLocalise {
  id: string;
  location: LieuDuPorteur | null;
}

// ── LE PORTEUR DE CHARGE (« CargoCarrier ») — tronc générique #327 ─────────────────────────────────
// Décision 1 (conception 2026-07-11) : UN concept pour héros, bête de bât, véhicule terrestre, barge et
// navire — ils diffèrent par leur SOURCE de capacité et leur modèle de contenu, pas par leur nature. Ce
// tronc est PUR : il fait l'arithmétique d'Enc + le transfert co-localisé ; la RÉSOLUTION de la capacité
// depuis les objets réels (héros/monture/véhicule/navire) vit dans la couture d'état `noyau/carriers.ts`,
// qui assemble ces structures via les constructeurs ci-dessous.

/** Un PORTEUR DE CHARGE générique. `capacity`/`discreteEnc` sont des Enc déjà RÉSOLUS par la couture d'état
 *  (héros : `maxEncumbrance`/`totalEncumbrance` ; bête : `encPortee` ; véhicule : `chargement` ; navire :
 *  `ship.capacity`). L'Enc occupé se DÉRIVE (`carrierUsedEnc`) — jamais un 2ᵉ compteur à maintenir. */
export interface CargoCarrier extends PorteurLocalise {
  label: SansMarqueNonAffichable;
  /** Capacité en Points d'Enc (source de la donnée du maillon). `Infinity` = non plafonné (convoi abstrait
   *  sans véhicule matérialisé : « information, pas plafond », landMarketFlow). */
  capacity: number;
  /** Enc déjà occupé HORS vrac, résolu par la couture d'état : héros, ses objets discrets (`totalEncumbrance`) ; navire de
   *  campagne, le surnombre et la charge de ce qui embarque avec le groupe (MDG 54 l.21-37) ; bateau à soi, ce que ses gens et ses biens y prennent (`chargeHorsVrac`) ; autres porteurs, 0. */
  discreteEnc: number;
  /** Cargaison en VRAC (cale/convoi/bât) — canal `CargoLot`. Vide, pas absent, pour l'uniformité. */
  cargo: CargoLot[];
}

/** Enc TOTAL occupé par un porteur = objets discrets + cargaison en vrac (décision 2). PUR. */
export function carrierUsedEnc(c: Pick<CargoCarrier, 'discreteEnc' | 'cargo'>): number {
  return c.discreteEnc + cargoTotalEnc(c.cargo);
}

/** Enc RESTANT avant le plafond de capacité (jamais négatif ; `Infinity` pour un porteur non plafonné). PUR. */
export function carrierFreeEnc(c: Pick<CargoCarrier, 'capacity' | 'discreteEnc' | 'cargo'>): number {
  return Math.max(0, c.capacity - carrierUsedEnc(c));
}

/** Peut-on encore charger `enc` points sur ce porteur ? Plafond DUR v1 (arbitrage A5.6) : on REFUSE
 *  au-delà de la capacité — aucun palier Surchargé côté tronc. PUR. */
export function carrierCanLoad(c: CargoCarrier, enc: number): boolean {
  return enc <= carrierFreeEnc(c);
}

/** CHARGE un lot de vrac sur le porteur, dans la limite du plafond dur (v1). Le lot est TRONQUÉ à la place
 *  restante (jamais au-delà) ; `loaded` = Enc effectivement embarqué. PUR (nouveau porteur). */
export function loadCargo(c: CargoCarrier, lot: CargoLot): { carrier: CargoCarrier; loaded: number } {
  const loaded = Math.min(Math.max(0, lot.enc), carrierFreeEnc(c));
  if (loaded <= 0) return { carrier: c, loaded: 0 };
  return { carrier: { ...c, cargo: [...c.cargo, { ...lot, enc: loaded }] }, loaded };
}

/** DÉCHARGE `enc` points d'une cargaison du porteur (au fil des lots de cet id). PUR (nouveau porteur). */
export function unloadCargo(c: CargoCarrier, cargoId: string, enc: number): { carrier: CargoCarrier; removed: number } {
  const { lots, removed } = removeCargo(c.cargo, cargoId, enc);
  return { carrier: { ...c, cargo: lots }, removed };
}

/** Deux porteurs sont-ils CO-LOCALISÉS (décision 5) ? L'un est embarqué sur l'autre, ou ils partagent le
 *  MÊME lieu : avec la même compagnie, au même Lieu, embarqués sur le même hôte. Un porteur n'est jamais
 *  co-localisé avec lui-même, ni un porteur qui n'est nulle part. Verdict UNIQUE du transfert d'objet
 *  (`noyau/partyFlow.ts`) et de cargaison (`transferCargo`). PUR. */
export function carriersColocated(a: PorteurLocalise, b: PorteurLocalise): boolean {
  const la = a.location;
  const lb = b.location;
  if (a.id === b.id || !la || !lb) return false;
  if ((la.kind === 'embarquee' && la.hostUid === b.id) || (lb.kind === 'embarquee' && lb.hostUid === a.id)) return true;
  switch (la.kind) {
    case 'avec': return lb.kind === 'avec' && lb.compagnie === la.compagnie;
    case 'au-lieu': return lb.kind === 'au-lieu' && lb.ref.lieu === la.ref.lieu;
    case 'embarquee': return lb.kind === 'embarquee' && lb.hostUid === la.hostUid;
  }
}

/** TRANSFÈRE jusqu'à `enc` points du lot `lotId` d'un porteur vers un autre CO-LOCALISÉ (décision 8).
 *  Refuse (moved = 0) si les porteurs ne sont pas au même endroit. Le montant déplacé est plafonné par la
 *  place LIBRE de la cible (plafond dur v1) et par le lot ; son prix est préservé, et la part séparée d'un lot
 *  qui reste chez la source naît avec son propre `uid`. Nouveaux porteurs. */
export function transferCargo(
  from: CargoCarrier, to: CargoCarrier, lotId: string, enc: number, idNeuf: FabriqueDId,
): { from: CargoCarrier; to: CargoCarrier; moved: number } {
  return carriersColocated(from, to) ? passerLeLot(from, to, lotId, enc, idNeuf) : { from, to, moved: 0 };
}

/** Passe jusqu'à `enc` points du lot `lotId` d'un porteur à un autre, où qu'ils soient : `transferCargo` sans sa co-localisation, ce que
 *  fait qui prend la cargaison d'un navire abordé. Nouveaux porteurs. */
export function passerLeLot(
  from: CargoCarrier, to: CargoCarrier, lotId: string, enc: number, idNeuf: FabriqueDId,
): { from: CargoCarrier; to: CargoCarrier; moved: number } {
  const lot = from.cargo.find((l) => l.uid === lotId);
  if (!lot) return { from, to, moved: 0 };
  const { remaining, taken } = splitCargo([lot], lot.cargoId, Math.min(Math.max(0, enc), carrierFreeEnc(to)));
  const [part] = taken;
  if (!part) return { from, to, moved: 0 };
  return {
    from: { ...from, cargo: from.cargo.flatMap((l) => (l.uid === lotId ? remaining : [l])) },
    to: { ...to, cargo: [...to.cargo, remaining.length ? { ...part, uid: idNeuf('it') } : part] },
    moved: part.enc,
  };
}
