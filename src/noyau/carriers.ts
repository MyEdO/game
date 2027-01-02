/**
 * COUTURE D'ÉTAT du PORTEUR DE CHARGE (#327) — expose les porteurs RÉELS du groupe comme des
 * `CargoCarrier` (tronc PUR `engine/cargo.ts`). Ce module RÉSOUT la capacité depuis les objets réels
 * (héros → `maxEncumbrance` ; bête de bât → `MountProfile.encPortee` ; véhicule terrestre →
 * `VehicleData.chargement` ; navire de campagne → `ship.capacity`) que le tronc, pur, ne connaît pas.
 *
 * SOURCE UNIQUE PAR PORTEUR (verrou 1 de la conception) : le carrier LIT le stock réel, il ne le double
 * pas — la cale du navire reste `CampaignVessel.cargo`, la cargaison en bât/véhicule reste
 * `ItemInstance.cargo`. Aucun 2ᵉ silo (le convoi abstrait `caravanCargo` a été matérialisé, lot C). Les
 * mutations passent par le tronc (`loadCargo`/`unloadCargo`/`transferCargo`) puis sont RE-PERSISTÉES sur
 * ces mêmes champs par `persistCarriersCargo` (patron `shipDamage.ts`).
 */
import { membreParId, navireAmarreAilleurs, positionDuGroupe, vueDeLaCompagnie } from './compagnies';
import { bateauxAQuai, chargeHorsVrac } from './bateauDuVoyage';
import { porteurLocalise } from './monde/carrier';
import { ficheDuVivant } from './monde/spawn';
import type { Combatant } from '../engine/types';
import type { NavirePossede, Possession } from '../engine/possession';
import { estLeNavireDeCampagne } from './monde/coqueDeCampagne';
import { surpoidsDesPieces } from '../engine/piecesDuBord';
import { estVivante, ownEnc, possessionCapacity, possessionLabel, possessionLoadEnc, possessionTotalEnc } from '../engine/possession';
import { sizeShipboardEnc, tailleCourante } from '../engine/size';
import { maxEncumbrance, totalEncumbrance } from '../engine/items/charge';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { libelleOuAbsence } from '../data/schemas/catalogue/libelles';
import { dataLabel } from '../data/schemas/dataLabel';
import type { PlayerText } from '../i18n/playerText';
import {
  type CargoCarrier,
  type LieuDuPorteur,
  type CargoLot,
  cargoTotalEnc,
  carrierFreeEnc,
  carrierUsedEnc,
  carriersColocated,
  nomDeLaCargaison,
  spoilCargoByPct,
  cargoRaidLossPct,
  type CargoRaidOutcome,
} from '../engine/cargo';
import type { CampaignVessel, Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { Get, PatchDeFlux, Set } from './flowTypes';
import {
  accosteEnToutLieu,
  placeById,
} from './worldMap';
import { premiereVoie, procedureDeLaVoie } from '../engine/coque';
import { tireLaCoque } from '../engine/shipCritical';
import { cargoOverload, overloadMaxEnc, overloadNominalMaxEnc, type CargoOverload } from '../engine/seaVoyage';
import { nomDe } from '../engine/nom';
import { garanti } from '../lib/garanti';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDeFait, faitDeChargement } from '../engine/faits';
import { contenanceDuNavire } from '../engine/navalTraits';
import { natureIllicite } from '../engine/contrebande';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { campOf } from '../engine/relations';
import { entreeDeSansObjet, type EntreeDuJournal, type SourceDuFait, type RaisonDuRefus } from '../engine/journal';
import { t } from '../i18n';
import { navireVise } from './navireOps';
import { effectifNominal } from './shipCrew';
import { shipboardSouls } from './registresDuBord';

/** Tranche d'état lue pour dresser les porteurs — évite de dépendre du store entier (testable à plat). */
export type CarrierStateSlice = Pick<Jeu, 'party' | 'vessel' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'>;

/** Le lieu d'un porteur qui suit le groupe (héros engagé, navire de campagne) : avec la compagnie du groupe. */
const avecLeGroupe = (s: Pick<CarrierStateSlice, 'compagnieDuGroupe'>): LieuDuPorteur => ({ kind: 'avec', compagnie: s.compagnieDuGroupe });

const heroInParty = (h: Combatant): boolean => !h.dead && !h.outOfRencontre;

/** Construit le porteur `CargoCarrier` d'une Possession de bât/véhicule (capacité déjà résolue), situé par
 *  `porteurLocalise`. */
function possessionCarrier(s: Pick<CarrierStateSlice, 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'>, p: Possession, capacity: number, cat: Catalogue, discreteEnc: number): CargoCarrier {
  return { ...porteurLocalise(s, { nature: 'possession', possession: p }), label: possessionLabel(p, cat), capacity, discreteEnc, cargo: p.cargo ?? [] };
}

/** Possessions terrestres intactes qui suivent un propriétaire engagé au groupe (`avec-son-proprietaire`). */
export function partyLandPossessions(s: Pick<CarrierStateSlice, 'party' | 'possessions'>): Possession[] {
  const ownerIds = new Set(s.party.filter(heroInParty).map((h) => h.id));
  return s.possessions.filter((p) =>
    (p.nature === 'vehicule' || p.nature === 'bete') && !p.destroyed && ownerIds.has(p.ownerId) && p.location.kind === 'avec-son-proprietaire');
}

/** Porteurs de bât/chargement possédés par le groupe, SÉPARÉS véhicules/bêtes (pour la priorité d'achat), chacun sous ce qu'il porte hors du vrac. LDB 61 l.17 */
function landCarriers(s: Pick<CarrierStateSlice, 'party' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'>, cat: Catalogue): { vehicles: CargoCarrier[]; beasts: CargoCarrier[] } {
  const vehicles: CargoCarrier[] = [];
  const beasts: CargoCarrier[] = [];
  for (const p of partyLandPossessions(s)) {
    const cap = possessionCapacity(p, cat);
    if (cap == null) continue;
    (p.nature === 'vehicule' ? vehicles : beasts).push(possessionCarrier(s, p, cap, cat, possessionLoadEnc({ ...p, cargo: [] }, s.possessions, cat)));
  }
  return { vehicles, beasts };
}

/** Les bateaux de la compagnie du groupe, au registre, là où elle se tient (`bateauxAQuai`) : leur cale moins ce qu'y prennent ses gens et ses
 *  biens (`chargeHorsVrac`). MDG 54 l.21-37 ; MyEdO/game#8024 */
const porteursAQuai = (s: CarrierStateSlice, cat: Catalogue): CargoCarrier[] => bateauxAQuai(s, s.compagnieDuGroupe).map((p) => porteurAQuai(s, p, cat));

/** Le porteur qu'est le bateau `p` de la compagnie du groupe, sa cale moins ce qu'y prennent ses gens et ses biens (`chargeHorsVrac`). PUR. */
export const porteurAQuai = (s: CarrierStateSlice, p: NavirePossede, cat: Catalogue): CargoCarrier =>
  possessionCarrier(s, p, possessionCapacity(p, cat) ?? 0, cat, chargeHorsVrac({ ...s, catalogue: cat }, s.compagnieDuGroupe, p));

/** Un navire du groupe qui commerce au port : celui de campagne, ou l'un de ceux qu'il possède. */
export type NavireAuPort = CampaignVessel | NavirePossede;

/** Les navires du groupe qui commercent là où il se tient : celui de campagne, puis ceux qu'il a à quai (`bateauxAQuai`). PUR.
 *  MDG 81 l.13 ; MyEdO/game#8024 */
export const naviresAuPort = (s: CarrierStateSlice): NavireAuPort[] => [...(s.vessel ? [s.vessel] : []), ...bateauxAQuai(s, s.compagnieDuGroupe)];

/** L'écriture du navire du groupe `uid` (`naviresAuPort`), changé par `changer`, là où l'état le tient. PUR. */
export const leNavireChange = (s: Pick<Jeu, 'vessel' | 'possessions'>, uid: string, changer: <N extends NavireAuPort>(n: N) => N): PatchDeFlux =>
  (s.vessel?.uid === uid ? { vessel: changer(s.vessel) } : { possessions: s.possessions.map((p) => (p.uid === uid && p.nature === 'navire' ? changer(p) : p)) });

/** Le nom du navire de campagne : celui de l'instance (#230), sinon celui de sa fiche de véhicule — SOURCE UNIQUE (#1906). */
export function nomDuNavire(vessel: { label?: string; vehicleId: string }, cat: Catalogue = catalogueDuProcessus()): PlayerText {
  return vessel.label != null ? dataLabel(vessel.label) : libelleOuAbsence(entreeDe('vehicles', vessel.vehicleId, cat), 'navire', vessel.vehicleId);
}

/** Ce qui embarque sur le navire de campagne `vessel`, en Enc : `occupants`, les héros à bord, les bêtes et serviteurs
 *  qui les suivent hors celles qui le tirent (`tireLaCoque`), les inscrits aux registres du bord et la troupe du groupe (`shipboardSouls`), chacun à sa Taille ; `portee`, ce que portent ces bêtes et
 *  serviteurs, et les véhicules et engins qui les suivent. MDG 54 l.21-37, l.78 */
function aBordDuNavire(s: Pick<CarrierStateSlice, 'party' | 'possessions' | 'compagnies' | 'compagnieDuGroupe'>, vessel: NonNullable<CarrierStateSlice['vessel']>, cat: Catalogue): { occupants: number; portee: number } {
  const aBord = s.party.filter(heroInParty);
  const proprietaires = new Set(aBord.map((h) => h.id));
  const enc = sizeShipboardEnc(cat);
  const { crew, troupe } = shipboardSouls({ ...s, vessel });
  let occupants = aBord.reduce((somme, h) => somme + enc[tailleCourante(h)], (crew + troupe) * enc.moyenne);
  let portee = 0;
  for (const p of s.possessions) {
    if (p.destroyed || p.location.kind !== 'avec-son-proprietaire' || !proprietaires.has(p.ownerId)) continue;
    if (p.nature === 'bete' && tireLaCoque({ station: p.corps?.station }, cat)) continue;
    if (estVivante(p)) occupants += ownEnc(p, cat);
    if (p.nature === 'bete') portee += possessionLoadEnc(p, s.possessions, cat);
    else if (p.nature === 'serviteur') portee += cargoTotalEnc(p.cargo ?? []);
    else if (p.nature === 'vehicule' || p.nature === 'engin') portee += possessionTotalEnc(p, s.possessions, cat);
  }
  return { occupants, portee };
}

/** Les occupants du navire de campagne : les héros à bord et les serviteurs qui les suivent, chacun à sa fiche. SWC 03 l.410 */
export function occupantsDuNavire(s: Pick<CarrierStateSlice, 'party' | 'possessions'>, cat: Catalogue): Combatant[] {
  const aBord = s.party.filter(heroInParty);
  const proprietaires = new Set(aBord.map((h) => h.id));
  return [...aBord, ...s.possessions.flatMap((p) =>
    (p.nature === 'serviteur' && !p.destroyed && p.location.kind === 'avec-son-proprietaire' && proprietaires.has(p.ownerId) ? [ficheDuVivant(p.ref, p.uid, cat)] : []))];
}

/** Les espaces d'Équipage qu'occupent les occupants du navire de campagne `vessel` (`aBordDuNavire`), un par Enc de
 *  Taille Moyenne, l'espace entamé compté entier. MDG 54 l.21-37 */
export function espacesDEquipageOccupes(s: Pick<CarrierStateSlice, 'party' | 'possessions' | 'compagnies' | 'compagnieDuGroupe'>, vessel: NonNullable<CarrierStateSlice['vessel']>, cat: Catalogue): number {
  return Math.ceil(aBordDuNavire(s, vessel, cat).occupants / sizeShipboardEnc(cat).moyenne);
}

/** L'Enc hors cale du navire de campagne `vessel` : le surnombre de ses occupants (`aBordDuNavire`) au-delà de sa
 *  Caractéristique Équipage, plus ce qu'ils portent, et le surpoids de ses pièces échangées (`surpoidsDesPieces`). MDG 54 l.21-37, l.78 */
function chargeHorsCale(s: Pick<CarrierStateSlice, 'party' | 'possessions' | 'compagnies' | 'compagnieDuGroupe'>, vessel: NonNullable<CarrierStateSlice['vessel']>, cat: Catalogue): number {
  const { occupants, portee } = aBordDuNavire(s, vessel, cat);
  return Math.max(0, occupants - effectifNominal(vessel, cat) * sizeShipboardEnc(cat).moyenne) + portee + surpoidsDesPieces(vessel, cat);
}

/** Porteur « navire de campagne » : la cale (`vessel.cargo`) EST la source unique (verrou 1) ; hors cale, ce qui embarque
 *  avec le groupe (`chargeHorsCale`). */
function vesselCarrier(s: CarrierStateSlice, cat: Catalogue): CargoCarrier | undefined {
  const { vessel } = s;
  if (!vessel || (navireAmarreAilleurs(s) && accosteEnToutLieu(vessel, cat))) return undefined;
  return { id: vessel.uid, label: nomDuNavire(vessel, cat), capacity: contenanceDuNavire(vessel.vehicleId, vessel.upgrades, cat), discreteEnc: chargeHorsCale(s, vessel, cat), cargo: vessel.cargo ?? [], location: avecLeGroupe(s) };
}

/** La charge du navire de campagne (`carrierUsedEnc` de son porteur), sa cale seule quand le groupe n'est pas avec lui ;
 *  0 sans navire. MDG 54 l.21-37, l.69-78 ; MDG 67 l.9 */
export function chargeDuNavireDeCampagne(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus()): number {
  const porteur = vesselCarrier(s, cat);
  return porteur ? carrierUsedEnc(porteur) : cargoTotalEnc(s.vessel?.cargo ?? []);
}

/** La procédure de la première voie du navire de campagne, celle dont il lit le barème de surcharge. */
const procedureDuNavire = (s: Pick<CarrierStateSlice, 'vessel'>, cat: Catalogue) => procedureDeLaVoie(premiereVoie(s.vessel?.vehicleId, cat), cat);

/** La surcharge de `coque`, bateau d'une descente, quand elle est le navire de campagne ; `undefined` pour toute autre.
 *  MSRC 32 l.31 ; CRB 032 l.69 */
export const surchargeDuBateau = (s: CarrierStateSlice, coque: Combatant, cat: Catalogue): CargoOverload | undefined =>
  s.vessel && estLeNavireDeCampagne(coque, s.vessel) ? cargoOverload(chargeDuNavireDeCampagne(s, cat), contenanceDuNavire(s.vessel.vehicleId, s.vessel.upgrades, cat), 'fleuve', cat) : undefined;

/** Le palier de surcharge (`cargoOverload`) du navire de campagne sous sa charge (`chargeDuNavireDeCampagne`) et `embarque`
 *  Enc de plus. MDG 54 l.69-78 */
export function surchargeDuNavireDeCampagne(s: CarrierStateSlice, cat: Catalogue, embarque = 0): CargoOverload {
  return cargoOverload(chargeDuNavireDeCampagne(s, cat) + embarque, s.vessel ? contenanceDuNavire(s.vessel.vehicleId, s.vessel.upgrades, cat) : 0, procedureDuNavire(s, cat), cat);
}

/** Enc EMBARQUABLE sur le navire `navire` : celui de campagne avant le plafond DUR de surcharge (`overloadMaxEnc`) sous sa charge
 *  (`chargeDuNavireDeCampagne`), au-delà de la Contenance, la surcharge (`cargoOverload`, #243) ; un navire possédé, sa place libre
 *  (`porteurAQuai`), qu'il ne passe pas (`refusDeNaviguer`). MDG 54 l.69-78 */
export function encEmbarquable(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus(), navire: NavireAuPort | null | undefined = s.vessel): number {
  if (navire && 'nature' in navire) return Math.floor(carrierFreeEnc(porteurAQuai(s, navire, cat)));
  if (!s.vessel) return 0;
  return Math.max(0, overloadMaxEnc(contenanceDuNavire(s.vessel.vehicleId, s.vessel.upgrades, cat), procedureDuNavire(s, cat), cat) - chargeDuNavireDeCampagne(s, cat));
}

/** Enc embarquable SANS surcharge sur le navire `navire` : celui de campagne (`overloadNominalMaxEnc`) sous sa charge
 *  (`chargeDuNavireDeCampagne`), min 0 ; un navire possédé, `encEmbarquable`. MDG 54 l.71-76. PUR. */
export function encLibreNominale(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus(), navire: NavireAuPort | null | undefined = s.vessel): number {
  if (navire && 'nature' in navire) return encEmbarquable(s, cat, navire);
  if (!s.vessel) return 0;
  return Math.max(0, overloadNominalMaxEnc(contenanceDuNavire(s.vessel.vehicleId, s.vessel.upgrades, cat), procedureDuNavire(s, cat), cat) - chargeDuNavireDeCampagne(s, cat));
}

/** L'Enc des places d'Équipage libres du navire de campagne `vessel`, à la Taille Moyenne. MDG 54 l.21-37 */
function placesDEquipageLibres(s: CarrierStateSlice, vessel: NonNullable<CarrierStateSlice['vessel']>, cat: Catalogue): number {
  return Math.max(0, effectifNominal(vessel, cat) * sizeShipboardEnc(cat).moyenne - aBordDuNavire(s, vessel, cat).occupants);
}

/** Les inscrits que le navire de campagne peut encore prendre : les gens de Taille Moyenne que portent ensemble ses places
 *  d'Équipage libres et sa cale jusqu'au plafond dur (`encEmbarquable`). MDG 54 l.21-37, l.73-76 ; MDG 77 l.11-20 */
export function postesRecrutables(s: CarrierStateSlice, cat: Catalogue): number {
  const { vessel } = s;
  if (!vessel) return 0;
  return Math.floor((placesDEquipageLibres(s, vessel, cat) + encEmbarquable(s, cat)) / sizeShipboardEnc(cat).moyenne);
}

/** Les recrues de Taille Moyenne que le navire de campagne prend SANS surcharge : ses places d'Équipage libres et son Enc
 *  embarquable sans surcharge (`encLibreNominale`). MDG 54 l.21-37, l.71-76 */
export function recruesSansSurcharge(s: CarrierStateSlice, cat: Catalogue): number {
  const { vessel } = s;
  if (!vessel) return 0;
  return Math.floor((placesDEquipageLibres(s, vessel, cat) + encLibreNominale(s, cat)) / sizeShipboardEnc(cat).moyenne);
}

/** Une coque à flot au lieu : le navire de campagne à quai, ou un navire possédé laissé au lieu. */
export type CoqueAQuai = { vessel: NonNullable<CarrierStateSlice['vessel']> } | { possession: NavirePossede };

/** Les coques à flot au lieu `lieu` : le navire de campagne à quai (`escale`) et les navires possédés intacts laissés au
 *  lieu (`au-lieu`). Lustria 86 l.40 ; Lustria 87 l.35 */
export const coquesAQuai = (s: Pick<CarrierStateSlice, 'vessel' | 'possessions'>, lieu: IdDeLieu): CoqueAQuai[] => [
  ...(s.vessel?.escale === lieu ? [{ vessel: s.vessel }] : []),
  ...s.possessions.filter((p): p is NavirePossede => p.nature === 'navire' && !p.destroyed
    && p.location.kind === 'au-lieu' && p.location.ref.lieu === lieu).map((possession) => ({ possession })),
];

/** L'Encombrement libre des coques à flot au lieu `lieu` (`coquesAQuai`, `carrierFreeEnc`), chacune à sa
 *  `contenanceDuNavire` sous sa charge : le navire de campagne `chargeDuNavireDeCampagne`, un navire possédé
 *  `possessionLoadEnc`. Lustria 86 l.40 */
export function contenanceAFlot(s: CarrierStateSlice, lieu: IdDeLieu, cat: Catalogue): number {
  return coquesAQuai(s, lieu).reduce((libre, c) => {
    const [coque, charge] = 'vessel' in c
      ? [c.vessel, chargeDuNavireDeCampagne(s, cat)]
      : [c.possession, possessionLoadEnc(c.possession, s.possessions, cat)];
    return libre + carrierFreeEnc({ capacity: contenanceDuNavire(coque.vehicleId, coque.upgrades, cat), discreteEnc: charge, cargo: [] });
  }, 0);
}

/** TOUS les porteurs de charge réels du groupe (héros → bêtes/véhicules → bateaux à quai → navire). Chaque carrier LIT sa
 *  source unique (aucune copie persistée). */
export function partyCarriers(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus()): CargoCarrier[] {
  const out: CargoCarrier[] = [];
  for (const h of s.party) {
    if (!heroInParty(h)) continue;
    // Le héros lui-même : contenu = objets DISCRETS (transfert d'objet = giveTrapping, hors canal vrac).
    out.push({ id: h.id, label: nomDe(h), capacity: maxEncumbrance(h, cat), discreteEnc: totalEncumbrance(h, cat), cargo: [], location: avecLeGroupe(s) });
  }
  const { vehicles, beasts } = landCarriers(s, cat);
  out.push(...vehicles, ...beasts, ...porteursAQuai(s, cat));
  const v = vesselCarrier(s, cat);
  if (v) out.push(v);
  return out;
}

/** Porteurs qui HÉBERGENT du vrac (`CargoLot`) : bêtes de bât, véhicules terrestres, bateaux à quai, navire — hors héros
 *  (canal discret). Cible du commerce de cargaison et du transfert. */
export function bulkCarriers(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus()): CargoCarrier[] {
  const { vehicles, beasts } = landCarriers(s, cat);
  const out = [...vehicles, ...beasts, ...porteursAQuai(s, cat)];
  const v = vesselCarrier(s, cat);
  if (v) out.push(v);
  return out;
}

const mostFree = (list: CargoCarrier[]): CargoCarrier | undefined =>
  list.reduce<CargoCarrier | undefined>((best, c) => (!best || carrierFreeEnc(c) > carrierFreeEnc(best) ? c : best), undefined);

/** L'état tel que le lit la compagnie qui se tient à la halle ouverte (`LandMarketState.compagnie`), celle du groupe à
 *  défaut (`vueDeLaCompagnie`). PUR. MyEdO/game#7625 */
export const vueDuMarche = (s: Jeu): Jeu => vueDeLaCompagnie(s, s.landMarket?.compagnie ?? s.compagnieDuGroupe);

/** Porteur DE DÉFAUT d'un achat de cargaison (verrou 4 / décision 7) : navire de campagne s'il est accessible,
 *  sinon le bateau à quai le plus libre, sinon le véhicule terrestre le plus libre, sinon la bête de bât la plus libre. `undefined` = le groupe
 *  n'a AUCUN porteur → le commerce de cargaison refuse (Contenance = plafond réel). */
export function primaryCargoCarrier(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus()): CargoCarrier | undefined {
  const v = vesselCarrier(s, cat);
  if (v) return v;
  const { vehicles, beasts } = landCarriers(s, cat);
  return mostFree(porteursAQuai(s, cat)) ?? mostFree(vehicles) ?? mostFree(beasts);
}

/** Un lot de vrac et son porteur — pour lister/vendre/brader à travers tous les porteurs. */
export interface CargoRef { carrierId: string; carrierLabel: string; lot: CargoLot; }

/** Tous les lots de vrac du groupe, à plat (avec leur porteur) — surface de vente/bradage du marché. */
export function bulkCargoRefs(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus()): CargoRef[] {
  return bulkCarriers(s, cat).flatMap((c) => c.cargo.map((lot) => ({ carrierId: c.id, carrierLabel: c.label, lot })));
}

/** L'état dont se lit ce qu'un lot du groupe a d'illicite : ses porteurs et la carte. */
type EtatDesLotsIllicites = CarrierStateSlice & Pick<Jeu, 'worldMap'>;

/** La lecture de la nature dont répond un lot du groupe là où il se tient (`natureIllicite`, `market.trafic` du lieu) : hors
 *  de tout lieu ou sans marché, la sienne seule. Salzenmund 69 l.35-46 */
function natureAuLieuDuGroupe(s: EtatDesLotsIllicites, cat: Catalogue): (lot: CargoLot) => string | undefined {
  const lieu = positionDuGroupe(s)?.lieu;
  const trafic = lieu === undefined || !s.worldMap ? undefined : placeById(s.worldMap, lieu)?.market?.trafic;
  return (lot) => natureIllicite(lot, trafic, cat);
}

/** Les lots illicites que le groupe transporte (`bulkCargoRefs`), chacun avec son porteur, à la nature dont il répond là où il se tient. PUR.
 *  Salzenmund 69 l.35-46 ; MyEdO/game#7473 */
export function lotsIllicites(s: EtatDesLotsIllicites, cat: Catalogue): { carrierId: string; lot: CargoLot; nature: string }[] {
  const natureDe = natureAuLieuDuGroupe(s, cat);
  return bulkCargoRefs(s, cat).flatMap(({ carrierId, lot }) => {
    const nature = natureDe(lot);
    return nature === undefined ? [] : [{ carrierId, lot, nature }];
  });
}

/** L'Enc des lots illicites (`natureDe`) et celui des licites d'un porteur chargé de `cargo`. Salzenmund 71 l.49 */
export function couvertureDe(cargo: readonly CargoLot[], natureDe: (lot: CargoLot) => string | undefined): { illicite: number; licite: number } {
  const illicite = cargoTotalEnc(cargo.filter(natureDe));
  return { illicite, licite: cargoTotalEnc(cargo) - illicite };
}

/** Une cargaison illicite cachée : sous autant d'Enc licites, le même porteur portant les deux. Valeur maison. Salzenmund 71 l.49 */
export const estCouverte = ({ illicite, licite }: ReturnType<typeof couvertureDe>): boolean => licite >= illicite;

/** Les lots illicites du groupe sont-ils cachés (`estCouverte`) sur chacun de leurs porteurs. PUR. Salzenmund 71 l.49 */
export const cargaisonCouverte = (s: EtatDesLotsIllicites, cat: Catalogue): boolean =>
  bulkCarriers(s, cat).every((c) => estCouverte(couvertureDe(c.cargo, natureAuLieuDuGroupe(s, cat))));

/** Le lot de vrac `uid` et le porteur qui le tient, `undefined` hors des porteurs du groupe. */
export function lotDeCargaison(s: CarrierStateSlice, uid: string, cat: Catalogue = catalogueDuProcessus()): { porteur: CargoCarrier; lot: CargoLot } | undefined {
  for (const porteur of bulkCarriers(s, cat)) {
    const lot = porteur.cargo.find((l) => l.uid === uid);
    if (lot) return { porteur, lot };
  }
  return undefined;
}

/** Enc TOTAL de vrac transporté par le groupe (tous porteurs de vrac) — malus de renflouage (l.99), tuile Cale. */
export function partyCargoTotalEnc(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus()): number {
  return bulkCarriers(s, cat).reduce((sum, c) => sum + cargoTotalEnc(c.cargo), 0);
}

/** Choix d'un transfert de vrac : ids absents = premier choix offert ; `enc` absent = tout ce qui passe. */
export interface ChoixDeTransfert { fromId?: string; toId?: string; lotId?: string; enc?: number | null }

/** Plan d'un transfert de vrac entre porteurs CO-LOCALISÉS (#327, décisions 5 et 8) : choix offerts,
 *  choix retenus, plafond (lot ∩ place libre de la cible) et refus (`null` : le transfert passe).
 *  SOURCE UNIQUE de `deplacerLaCargaison` et de la surface de transfert. PUR. */
export type PlanDeTransfert = { sources: CargoCarrier[]; dests: CargoCarrier[]; maxEnc: number; enc: number } & (
  | { refus: null; from: CargoCarrier; to: CargoCarrier; lot: CargoLot }
  | { refus: RaisonDuRefus; from?: CargoCarrier; to?: CargoCarrier; lot?: CargoLot }
);

export function planDeTransfert(carriers: CargoCarrier[], choix: ChoixDeTransfert): PlanDeTransfert {
  const sources = carriers.filter((c) => c.cargo.length > 0);
  const from = sources.find((c) => c.id === choix.fromId) ?? sources[0];
  const dests = from ? carriers.filter((c) => c.id !== from.id && carriersColocated(from, c)) : [];
  const to = dests.find((c) => c.id === choix.toId) ?? dests[0];
  const lot = from?.cargo.find((l) => l.uid === choix.lotId) ?? from?.cargo[0];
  const maxEnc = lot && to ? Math.min(lot.enc, carrierFreeEnc(to)) : 0;
  const enc = choix.enc == null ? maxEnc : Math.max(0, Math.min(Math.floor(choix.enc), maxEnc));
  const commun = { sources, dests, maxEnc, enc };
  if (!from || !lot) return { ...commun, from, to, lot, refus: { motif: 'rienATransferer' } };
  if (!to) return { ...commun, from, lot, refus: { motif: 'aucunPorteurColocalise' } };
  if (maxEnc <= 0) return { ...commun, from, to, lot, refus: { motif: 'ciblePleine', porteur: dataLabel(to.label) } };
  if (enc <= 0) return { ...commun, from, to, lot, refus: { motif: 'quantiteNulle' } };
  return { ...commun, from, to, lot, refus: null };
}

/** Plan du transfert DEMANDÉ (le lot et la cible) : la source est le porteur du lot, et son refus porte aussi un
 *  choix que le plan n'a pas retenu (lot absent, cible absente ou éloignée). */
export function planDuTransfertDemande(carriers: CargoCarrier[], lotId: string, toId: string, enc: number): PlanDeTransfert {
  const fromId = carriers.find((c) => c.cargo.some((l) => l.uid === lotId))?.id;
  const plan = planDeTransfert(carriers, { fromId, toId, lotId, enc });
  const retenu = fromId !== undefined && plan.from?.id === fromId && plan.to?.id === toId && plan.lot?.uid === lotId;
  return retenu ? plan : { ...plan, refus: { motif: 'transfertNonRetenu' } };
}

/** Retrouve un porteur du groupe par son id STABLE. */
export function carrierById(s: CarrierStateSlice, id: string, cat: Catalogue = catalogueDuProcessus()): CargoCarrier | undefined {
  return partyCarriers(s, cat).find((c) => c.id === id);
}

/** Porteurs de VRAC TERRESTRES du convoi (bêtes/véhicules — hors navire) : cible du vol terrestre. */
export function landBulkCarriers(s: Pick<CarrierStateSlice, 'party' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'>, cat: Catalogue = catalogueDuProcessus()): CargoCarrier[] {
  const { vehicles, beasts } = landCarriers(s, cat);
  return [...vehicles, ...beasts];
}

/** Ce qu'une réécriture retire à la cargaison du porteur `porteurId` : l'Enc de chaque lot touché, et ce qui lui `reste`. */
interface PertesDuPorteur { porteurId: string; pertes: { cargoId: string; enc: number }[]; reste: number }

/** Les cargaisons de `porteurs` passées par `reecrire`, qui rend les lots gardés et leurs pertes, `null` pour une cargaison
 *  intacte : le patch d'état (`persistCarriersCargo`) et les pertes de chaque porteur touché. PUR. */
function reecrireLesCargaisons(
  s: CarrierStateSlice, porteurs: readonly CargoCarrier[], reecrire: (lots: CargoLot[]) => { lots: CargoLot[]; pertes: PertesDuPorteur['pertes'] } | null,
): { patch: PatchDeFlux; pertes: PertesDuPorteur[] } {
  const touches = porteurs.flatMap((c) => {
    const r = reecrire(c.cargo);
    return r ? [{ porteurId: c.id, ...r }] : [];
  });
  return {
    patch: touches.length ? persistCarriersCargo(s, touches.map((r) => ({ carrierId: r.porteurId, cargo: r.lots }))) : {},
    pertes: touches.map(({ porteurId, lots, pertes }) => ({ porteurId, pertes, reste: cargoTotalEnc(lots) })),
  };
}

/** VOL TERRESTRE GRADUÉ (#327 A5.1, arbitrage 2026-07-11) : quand une péripétie dangereuse terrestre se
 *  solde par un combat, la cargaison des porteurs du convoi subit un % d'Enc SELON L'ISSUE — combat gagné
 *  = rien ; fuite = `vol-terrestre-fuite-pct` ; défaite = `vol-terrestre-defaite-pct` (params maison). Retire des lots
 *  RÉELS (tronc `spoilCargoByPct`) et renvoie le patch d'état (`persistCarriersCargo`) + les pertes de chaque porteur
 *  touché, lot par lot, et l'Enc qui lui reste — le call-site les dit en faits (`faitsDeCargaison`). */
export function applyLandCargoRaid(
  s: CarrierStateSlice, outcome: CargoRaidOutcome, cat: Catalogue = catalogueDuProcessus(),
): { patch: PatchDeFlux; pct: number; pertes: PertesDuPorteur[] } {
  const pct = cargoRaidLossPct(outcome, regle('vol-terrestre-fuite-pct', cat), regle('vol-terrestre-defaite-pct', cat));
  return { pct, ...reecrireLesCargaisons(s, landBulkCarriers(s, cat), (lots) => {
    const r = spoilCargoByPct(lots, pct);
    return r.pertes.length ? r : null;
  }) };
}

/** Le SORT des lots illicites du groupe (`natureAuLieuDuGroupe`), sur chacun de ses porteurs de vrac, navire compris :
 *  `saisis`, retirés, chaque perte dite en fait de chargement (`faitsDeCargaison`) ; `enRegle`, pourvus de papiers pour la
 *  nature dont ils répondent, un fait d'effet par porteur. Salzenmund 69 l.46 ; MyEdO/game#7473 */
export function statuerSurLesLotsIllicites(get: Get, set: Set, o: Extract<GameOp, { op: 'lotsIllicites' }>, source: SourceDuFait | undefined): EntreeDuJournal[] {
  const s = get();
  const cat = catalogueDu(s);
  const natureDe = natureAuLieuDuGroupe(s, cat);
  const { patch, pertes } = reecrireLesCargaisons(s, bulkCarriers(s, cat), (lots) => {
    if (!lots.some(natureDe)) return null;
    if (o.devenir === 'enRegle') return { lots: lots.map((l) => { const papiers = natureDe(l); return papiers === undefined ? l : { ...l, papiers }; }), pertes: [] };
    return { lots: lots.filter((l) => !natureDe(l)), pertes: lots.filter(natureDe).map(({ cargoId, enc }) => ({ cargoId, enc })) };
  });
  set(patch);
  return pertes.flatMap((p) => {
    if (o.devenir === 'saisis') return faitsDeCargaison(s, p.porteurId, p.pertes.map((l) => ({ ...l, enc: -l.enc })), p.reste, source);
    const { cible } = cibleDuPorteur(s, p.porteurId);
    return [entreeDeFait(cible, { genre: 'effet', cible: cible.id, camp: campOf(cible), op: o, valeur: 1 }, source)];
  });
}

/** Le groupe abandonne toute la cargaison de ses porteurs de vrac, navire compris, chaque perte dite en fait de chargement ; sans
 *  cargaison, le journal le dit. MSRC 42 l.15 */
export function abandonnerLaCargaison(get: Get, set: Set, source: SourceDuFait | undefined): EntreeDuJournal[] {
  const s = get();
  const { patch, pertes } = reecrireLesCargaisons(s, bulkCarriers(s, catalogueDu(s)), (lots) =>
    (lots.length ? { lots: [], pertes: lots.map(({ cargoId, enc }) => ({ cargoId, enc })) } : null));
  if (!pertes.length) return [entreeDeSansObjet(t('store.leConvoi'), { motif: 'pillageSansCargaison' })];
  set(patch);
  return pertes.flatMap((p) => faitsDeCargaison(s, p.porteurId, p.pertes.map((l) => ({ ...l, enc: -l.enc })), p.reste, source));
}

/** Les lots du groupe, sur chacun de ses porteurs de vrac, sont passés au lieu `lieu` (`CargoLot.passe`). MyEdO/game#7473 */
export function marquerLePassage(get: Get, set: Set, lieu: IdDeLieu): void {
  const s = get();
  set(reecrireLesCargaisons(s, bulkCarriers(s, catalogueDu(s)), (lots) =>
    (lots.every((l) => l.passe === lieu) ? null : { lots: lots.map((l) => ({ ...l, passe: lieu })), pertes: [] })).patch);
}

/** Sur qui se dit la cargaison du porteur `porteurId` : la coque du navire de campagne, ou le propriétaire de la
 *  Possession qui la porte. */
function cibleDuPorteur(s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string): { cible: Combatant; possession?: Possession } {
  if (s.vessel?.uid === porteurId) return { cible: garanti(navireVise(s), porteurId, 'coque du navire de campagne').coque };
  const possession = garanti(s.possessions.find((p) => p.uid === porteurId), porteurId, 'Possession qui porte la cargaison');
  return { cible: garanti(membreParId(s, possession.ownerId), possession.ownerId, 'propriétaire de la Possession qui porte la cargaison'), possession };
}

/** Les faits `chargement` de cargaison du porteur `porteurId`, un par lot de `variations` (Enc signés), dans leur ordre,
 *  chacun au stock du porteur après lui (`reste` après le dernier), sous `source` : sur la coque du navire de campagne,
 *  ou sur le propriétaire de la Possession qui porte, désignée en `porteur`. I-L4.2, I-L4.4 (#6869) */
export function faitsDeCargaison(
  s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string, variations: readonly { cargoId: string; enc: number }[], reste: number, source: SourceDuFait | undefined,
): EntreeDuJournal[] {
  if (!variations.length) return [];
  const cat = catalogueDu(s);
  const { cible, possession } = cibleDuPorteur(s, porteurId);
  const porteur = possession ? { porteur: { id: possession.uid, nom: possessionLabel(possession, cat) } } : {};
  let stock = reste - variations.reduce((n, v) => n + v.enc, 0);
  return variations.map(({ cargoId, enc }) => {
    stock += enc;
    return entreeDeFait(cible, faitDeChargement(cible, 'cargaison', enc, stock, {
      objet: { id: cargoId, nom: nomDeLaCargaison(cargoId, cat) }, ...porteur,
    }), source);
  });
}

/** RE-PERSISTE la cargaison de N porteurs sur leur source unique (verrou 1) : cale du navire
 *  (`vessel.cargo`) ou `Possession.cargo` de la bête/véhicule possédé (registre `possessions`, SOCLE
 *  POSSESSIONS #617/#618). Renvoie le patch d'état (`vessel`/`possessions`) à passer au `set` — jamais un
 *  2ᵉ compteur. */
export function persistCarriersCargo(s: Pick<CarrierStateSlice, 'vessel' | 'possessions'>, updates: { carrierId: string; cargo: CargoLot[] }[]): PatchDeFlux {
  const map = new Map(updates.map((u) => [u.carrierId, u.cargo]));
  const patch: PatchDeFlux = {};
  const cale = s.vessel && map.get(s.vessel.uid);
  if (s.vessel && cale) patch.vessel = { ...s.vessel, cargo: cale };
  let touched = false;
  const possessions = s.possessions.map((p) => {
    if (!map.has(p.uid)) return p;
    touched = true;
    return { ...p, cargo: map.get(p.uid)! };
  });
  if (touched) patch.possessions = possessions;
  return patch;
}
