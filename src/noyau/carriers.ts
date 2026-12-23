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
import { membreParId, navireAmarreAilleurs } from './compagnies';
import { porteurLocalise } from './monde/carrier';
import type { Combatant } from '../engine/types';
import type { Possession } from '../engine/possession';
import { ownEnc, possessionCapacity, possessionLabel, possessionLoadEnc, possessionTotalEnc } from '../engine/possession';
import { effectiveSize, sizeShipboardEnc } from '../engine/size';
import { maxEncumbrance, totalEncumbrance } from '../engine/items';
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
  findCargoById,
  spoilCargoByPct,
  cargoRaidLossPct,
  type CargoRaidOutcome,
} from '../engine/cargo';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { IdDeLieu } from '../lib/idDeLieu';
import type { PatchDeFlux } from './flowTypes';
import { accosteEnToutLieu } from './worldMap';
import { premiereVoie, procedureDeLaVoie } from '../engine/coque';
import { cargoOverload, overloadMaxEnc, overloadNominalMaxEnc, type CargoOverload } from '../engine/seaVoyage';
import { nomDe } from '../engine/nom';
import { garanti } from '../lib/garanti';
import { catalogueDu } from '../engine/catalogueDu';
import { entreeDeFait, faitDeChargement } from '../engine/faits';
import type { EntreeDuJournal, SourceDuFait, RaisonDuRefus } from '../engine/journal';
import { navireVise } from './navireOps';
import { effectifNominal, nombreDInscrits } from './shipCrew';

/** Tranche d'état lue pour dresser les porteurs — évite de dépendre du store entier (testable à plat). */
export type CarrierStateSlice = Pick<Jeu, 'party' | 'vessel' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'>;

/** Le lieu d'un porteur qui suit le groupe (héros engagé, navire de campagne) : avec la compagnie du groupe. */
const avecLeGroupe = (s: Pick<CarrierStateSlice, 'compagnieDuGroupe'>): LieuDuPorteur => ({ kind: 'avec', compagnie: s.compagnieDuGroupe });

const heroInParty = (h: Combatant): boolean => !h.dead && !h.outOfRencontre;

/** Construit le porteur `CargoCarrier` d'une Possession de bât/véhicule (capacité déjà résolue), situé par
 *  `porteurLocalise`. */
function possessionCarrier(s: Pick<CarrierStateSlice, 'party' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'>, p: Possession, capacity: number, cat: Catalogue): CargoCarrier {
  return { ...porteurLocalise(s, { kind: 'possession', possession: p }), label: possessionLabel(p, cat), hull: 'jambes', capacity, discreteEnc: 0, cargo: p.cargo ?? [] };
}

/** Possessions terrestres intactes qui suivent un propriétaire engagé au groupe (`avec-son-proprietaire`). */
function partyLandPossessions(s: Pick<CarrierStateSlice, 'party' | 'possessions'>): Possession[] {
  const ownerIds = new Set(s.party.filter(heroInParty).map((h) => h.id));
  return s.possessions.filter((p) =>
    (p.nature === 'vehicule' || p.nature === 'bete') && !p.destroyed && ownerIds.has(p.ownerId) && p.location.kind === 'avec-son-proprietaire');
}

/** Porteurs de bât/chargement possédés par le groupe, SÉPARÉS véhicules/bêtes (pour la priorité d'achat). */
function landCarriers(s: Pick<CarrierStateSlice, 'party' | 'possessions' | 'compagnies' | 'detenus' | 'compagnieDuGroupe'>, cat: Catalogue): { vehicles: CargoCarrier[]; beasts: CargoCarrier[] } {
  const vehicles: CargoCarrier[] = [];
  const beasts: CargoCarrier[] = [];
  for (const p of partyLandPossessions(s)) {
    const cap = possessionCapacity(p, cat);
    if (cap == null) continue;
    (p.nature === 'vehicule' ? vehicles : beasts).push(possessionCarrier(s, p, cap, cat));
  }
  return { vehicles, beasts };
}

/** Le nom du navire de campagne : celui de l'instance (#230), sinon celui de sa fiche de véhicule — SOURCE UNIQUE (#1906). */
export function nomDuNavire(vessel: { label?: string; vehicleId: string }, cat: Catalogue = catalogueDuProcessus()): PlayerText {
  return vessel.label != null ? dataLabel(vessel.label) : libelleOuAbsence(entreeDe('vehicles', vessel.vehicleId, cat), 'navire', vessel.vehicleId);
}

/** La capacité de la cale d'une coque : celle de sa fiche de véhicule (`ship.capacity`), 0 sans elle. */
const capaciteDeLaCoque = (vehicleId: string, cat: Catalogue): number => entreeDe('vehicles', vehicleId, cat)?.ship?.capacity ?? 0;

/** Ce qui embarque sur le navire de campagne `vessel`, en Enc : `occupants`, les héros à bord, les bêtes et serviteurs
 *  qui les suivent et les inscrits aux registres du bord, chacun à sa Taille ; `portee`, ce que portent ces bêtes et
 *  serviteurs, et les véhicules et engins qui les suivent. MDG 12 l.21-35, l.77 */
function aBordDuNavire(s: Pick<CarrierStateSlice, 'party' | 'possessions'>, vessel: NonNullable<CarrierStateSlice['vessel']>, cat: Catalogue): { occupants: number; portee: number } {
  const aBord = s.party.filter(heroInParty);
  const proprietaires = new Set(aBord.map((h) => h.id));
  const enc = sizeShipboardEnc(cat);
  let occupants = aBord.reduce((somme, h) => somme + enc[effectiveSize(h.size)], nombreDInscrits(vessel) * enc.moyenne);
  let portee = 0;
  for (const p of s.possessions) {
    if (p.destroyed || p.location.kind !== 'avec-son-proprietaire' || !proprietaires.has(p.ownerId)) continue;
    if (p.nature === 'bete' || p.nature === 'serviteur') occupants += ownEnc(p, cat);
    if (p.nature === 'bete') portee += possessionLoadEnc(p, s.possessions, cat);
    else if (p.nature === 'serviteur') portee += cargoTotalEnc(p.cargo ?? []);
    else if (p.nature === 'vehicule' || p.nature === 'engin') portee += possessionTotalEnc(p, s.possessions, cat);
  }
  return { occupants, portee };
}

/** Les espaces d'Équipage qu'occupent les occupants du navire de campagne `vessel` (`aBordDuNavire`), un par Enc de
 *  Taille Moyenne, l'espace entamé compté entier. MDG 12 l.21-35 */
export function espacesDEquipageOccupes(s: Pick<CarrierStateSlice, 'party' | 'possessions'>, vessel: NonNullable<CarrierStateSlice['vessel']>, cat: Catalogue): number {
  return Math.ceil(aBordDuNavire(s, vessel, cat).occupants / sizeShipboardEnc(cat).moyenne);
}

/** L'Enc hors cale du navire de campagne `vessel` : le surnombre de ses occupants (`aBordDuNavire`) au-delà de sa
 *  Caractéristique Équipage, plus ce qu'ils portent. MDG 12 l.21-35, l.77 */
function chargeHorsCale(s: Pick<CarrierStateSlice, 'party' | 'possessions'>, vessel: NonNullable<CarrierStateSlice['vessel']>, cat: Catalogue): number {
  const { occupants, portee } = aBordDuNavire(s, vessel, cat);
  return Math.max(0, occupants - effectifNominal(vessel, cat) * sizeShipboardEnc(cat).moyenne) + portee;
}

/** Porteur « navire de campagne » : la cale (`vessel.cargo`) EST la source unique (verrou 1) ; hors cale, ce qui embarque
 *  avec le groupe (`chargeHorsCale`). */
function vesselCarrier(s: CarrierStateSlice, cat: Catalogue): CargoCarrier | undefined {
  const { vessel } = s;
  if (!vessel || (navireAmarreAilleurs(s) && accosteEnToutLieu(vessel, cat))) return undefined;
  return { id: vessel.uid, label: nomDuNavire(vessel, cat), hull: 'coque', capacity: capaciteDeLaCoque(vessel.vehicleId, cat), discreteEnc: chargeHorsCale(s, vessel, cat), cargo: vessel.cargo ?? [], location: avecLeGroupe(s) };
}

/** La charge du navire de campagne (`carrierUsedEnc` de son porteur), sa cale seule quand le groupe n'est pas avec lui ;
 *  0 sans navire. MDG 12 l.21-35, l.68-77 ; MDG 13 l.473 */
export function chargeDuNavireDeCampagne(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus()): number {
  const porteur = vesselCarrier(s, cat);
  return porteur ? carrierUsedEnc(porteur) : cargoTotalEnc(s.vessel?.cargo ?? []);
}

/** La procédure de la première voie du navire de campagne, celle dont il lit le barème de surcharge. */
const procedureDuNavire = (s: Pick<CarrierStateSlice, 'vessel'>, cat: Catalogue) => procedureDeLaVoie(premiereVoie(s.vessel?.vehicleId, cat), cat);

/** Le palier de surcharge (`cargoOverload`) du navire de campagne sous sa charge (`chargeDuNavireDeCampagne`) et `embarque`
 *  Enc de plus. MDG 12 l.68-77 */
export function surchargeDuNavireDeCampagne(s: CarrierStateSlice, cat: Catalogue, embarque = 0): CargoOverload {
  return cargoOverload(chargeDuNavireDeCampagne(s, cat) + embarque, s.vessel ? capaciteDeLaCoque(s.vessel.vehicleId, cat) : 0, procedureDuNavire(s, cat), cat);
}

/** Enc EMBARQUABLE avant le plafond DUR de surcharge (`overloadMaxEnc`) sous la charge du navire de campagne
 *  (`chargeDuNavireDeCampagne`) ; au-delà de la Contenance, la surcharge (`cargoOverload`, #243). MDG 12 l.68-77 */
export function encEmbarquable(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus()): number {
  if (!s.vessel) return 0;
  return Math.max(0, overloadMaxEnc(capaciteDeLaCoque(s.vessel.vehicleId, cat), procedureDuNavire(s, cat), cat) - chargeDuNavireDeCampagne(s, cat));
}

/** Enc embarquable SANS surcharge (`overloadNominalMaxEnc`) sous la charge du navire de campagne
 *  (`chargeDuNavireDeCampagne`), min 0. MDG 12 l.70-75. PUR. */
export function encLibreNominale(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus()): number {
  if (!s.vessel) return 0;
  return Math.max(0, overloadNominalMaxEnc(capaciteDeLaCoque(s.vessel.vehicleId, cat), procedureDuNavire(s, cat), cat) - chargeDuNavireDeCampagne(s, cat));
}

/** L'Enc des places d'Équipage libres du navire de campagne `vessel`, à la Taille Moyenne. MDG 12 l.21-35 */
function placesDEquipageLibres(s: CarrierStateSlice, vessel: NonNullable<CarrierStateSlice['vessel']>, cat: Catalogue): number {
  return Math.max(0, effectifNominal(vessel, cat) * sizeShipboardEnc(cat).moyenne - aBordDuNavire(s, vessel, cat).occupants);
}

/** Les inscrits que le navire de campagne peut encore prendre : les gens de Taille Moyenne que portent ensemble ses places
 *  d'Équipage libres et sa cale jusqu'au plafond dur (`encEmbarquable`). MDG 12 l.21-35, l.72-75 ; MDG 14 l.293-302 */
export function postesRecrutables(s: CarrierStateSlice, cat: Catalogue): number {
  const { vessel } = s;
  if (!vessel) return 0;
  return Math.floor((placesDEquipageLibres(s, vessel, cat) + encEmbarquable(s, cat)) / sizeShipboardEnc(cat).moyenne);
}

/** Les recrues de Taille Moyenne que le navire de campagne prend SANS surcharge : ses places d'Équipage libres et son Enc
 *  embarquable sans surcharge (`encLibreNominale`). MDG 12 l.21-35, l.70-75 */
export function recruesSansSurcharge(s: CarrierStateSlice, cat: Catalogue): number {
  const { vessel } = s;
  if (!vessel) return 0;
  return Math.floor((placesDEquipageLibres(s, vessel, cat) + encLibreNominale(s, cat)) / sizeShipboardEnc(cat).moyenne);
}

/** Une coque à flot au lieu : le navire de campagne à quai, ou un navire possédé laissé au lieu. */
export type CoqueAQuai = { vessel: NonNullable<CarrierStateSlice['vessel']> } | { possession: Extract<Possession, { nature: 'navire' }> };

/** Les coques à flot au lieu `lieu` : le navire de campagne à quai (`escale`) et les navires possédés intacts laissés au
 *  lieu (`au-lieu`). Lustria 86 l.40 ; Lustria 87 l.35 */
export const coquesAQuai = (s: Pick<CarrierStateSlice, 'vessel' | 'possessions'>, lieu: IdDeLieu): CoqueAQuai[] => [
  ...(s.vessel?.escale === lieu ? [{ vessel: s.vessel }] : []),
  ...s.possessions.filter((p): p is Extract<Possession, { nature: 'navire' }> => p.nature === 'navire' && !p.destroyed
    && p.location.kind === 'au-lieu' && p.location.ref.lieu === lieu).map((possession) => ({ possession })),
];

/** L'Encombrement libre des coques à flot au lieu `lieu` (`coquesAQuai`, `carrierFreeEnc`), chacune à la capacité de sa
 *  fiche de véhicule sous sa charge : le navire de campagne `chargeDuNavireDeCampagne`, un navire possédé
 *  `possessionLoadEnc`. Lustria 86 l.40 */
export function contenanceAFlot(s: CarrierStateSlice, lieu: IdDeLieu, cat: Catalogue): number {
  return coquesAQuai(s, lieu).reduce((libre, c) => {
    const [vehicleId, charge] = 'vessel' in c
      ? [c.vessel.vehicleId, chargeDuNavireDeCampagne(s, cat)]
      : [c.possession.vehicleId, possessionLoadEnc(c.possession, s.possessions, cat)];
    return libre + carrierFreeEnc({ capacity: capaciteDeLaCoque(vehicleId, cat), discreteEnc: charge, cargo: [] });
  }, 0);
}

/** TOUS les porteurs de charge réels du groupe (héros → bêtes/véhicules → navire). Chaque carrier LIT sa
 *  source unique (aucune copie persistée). */
export function partyCarriers(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus()): CargoCarrier[] {
  const out: CargoCarrier[] = [];
  for (const h of s.party) {
    if (!heroInParty(h)) continue;
    // Le héros lui-même : contenu = objets DISCRETS (transfert d'objet = giveTrapping, hors canal vrac).
    out.push({ id: h.id, label: nomDe(h), hull: 'jambes', capacity: maxEncumbrance(h, cat), discreteEnc: totalEncumbrance(h, cat), cargo: [], location: avecLeGroupe(s) });
  }
  const { vehicles, beasts } = landCarriers(s, cat);
  out.push(...vehicles, ...beasts);
  const v = vesselCarrier(s, cat);
  if (v) out.push(v);
  return out;
}

/** Porteurs qui HÉBERGENT du vrac (`CargoLot`) : bêtes de bât, véhicules terrestres, navire — hors héros
 *  (canal discret). Cible du commerce de cargaison et du transfert. */
export function bulkCarriers(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus()): CargoCarrier[] {
  const { vehicles, beasts } = landCarriers(s, cat);
  const out = [...vehicles, ...beasts];
  const v = vesselCarrier(s, cat);
  if (v) out.push(v);
  return out;
}

const mostFree = (list: CargoCarrier[]): CargoCarrier | undefined =>
  list.reduce<CargoCarrier | undefined>((best, c) => (!best || carrierFreeEnc(c) > carrierFreeEnc(best) ? c : best), undefined);

/** Porteur DE DÉFAUT d'un achat de cargaison (verrou 4 / décision 7) : navire de campagne s'il est accessible,
 *  sinon le véhicule terrestre le plus libre, sinon la bête de bât la plus libre. `undefined` = le groupe
 *  n'a AUCUN porteur → le commerce de cargaison refuse (Contenance = plafond réel). */
export function primaryCargoCarrier(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus()): CargoCarrier | undefined {
  const v = vesselCarrier(s, cat);
  if (v) return v;
  const { vehicles, beasts } = landCarriers(s, cat);
  return mostFree(vehicles) ?? mostFree(beasts);
}

/** Un lot de vrac et son porteur — pour lister/vendre/brader à travers tous les porteurs. */
export interface CargoRef { carrierId: string; carrierLabel: string; lot: CargoLot; }

/** Tous les lots de vrac du groupe, à plat (avec leur porteur) — surface de vente/bradage du marché. */
export function bulkCargoRefs(s: CarrierStateSlice, cat: Catalogue = catalogueDuProcessus()): CargoRef[] {
  return bulkCarriers(s, cat).flatMap((c) => c.cargo.map((lot) => ({ carrierId: c.id, carrierLabel: c.label, lot })));
}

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

/** VOL TERRESTRE GRADUÉ (#327 A5.1, arbitrage 2026-07-11) : quand une péripétie dangereuse terrestre se
 *  solde par un combat, la cargaison des porteurs du convoi subit un % d'Enc SELON L'ISSUE — combat gagné
 *  = rien ; fuite = `vol-terrestre-fuite-pct` ; défaite = `vol-terrestre-defaite-pct` (params maison). Retire des lots
 *  RÉELS (tronc `spoilCargoByPct`) et renvoie le patch d'état (`persistCarriersCargo`) + les pertes de chaque porteur
 *  touché, lot par lot, et l'Enc qui lui reste — le call-site les dit en faits (`faitsDeCargaison`). */
export function applyLandCargoRaid(
  s: CarrierStateSlice, outcome: CargoRaidOutcome, cat: Catalogue = catalogueDuProcessus(),
): { patch: PatchDeFlux; pct: number; pertes: { porteurId: string; pertes: { cargoId: string; enc: number }[]; reste: number }[] } {
  const pct = cargoRaidLossPct(outcome, regle('vol-terrestre-fuite-pct', cat), regle('vol-terrestre-defaite-pct', cat));
  const pertes: { porteurId: string; pertes: { cargoId: string; enc: number }[]; reste: number }[] = [];
  const updates: { carrierId: string; cargo: CargoLot[] }[] = [];
  if (pct > 0) for (const c of landBulkCarriers(s, cat)) {
    if (!c.cargo.length) continue;
    const r = spoilCargoByPct(c.cargo, pct);
    if (r.pertes.length) { updates.push({ carrierId: c.id, cargo: r.lots }); pertes.push({ porteurId: c.id, pertes: r.pertes, reste: cargoTotalEnc(r.lots) }); }
  }
  return { patch: updates.length ? persistCarriersCargo(s, updates) : {}, pct, pertes };
}

/** Les faits `chargement` de cargaison du porteur `porteurId`, un par lot de `variations` (Enc signés), dans leur ordre,
 *  chacun au stock du porteur après lui (`reste` après le dernier), sous `source` : sur la coque du navire de campagne,
 *  ou sur le propriétaire de la Possession qui porte, désignée en `porteur`. I-L4.2, I-L4.4 (#6869) */
export function faitsDeCargaison(
  s: Jeu & Partial<CatalogueDeLaPartie>, porteurId: string, variations: readonly { cargoId: string; enc: number }[], reste: number, source: SourceDuFait | undefined,
): EntreeDuJournal[] {
  if (!variations.length) return [];
  const cat = catalogueDu(s);
  const surLaCoque = s.vessel?.uid === porteurId;
  const possession = surLaCoque ? undefined : garanti(s.possessions.find((p) => p.uid === porteurId), porteurId, 'Possession qui porte la cargaison');
  const cible = possession
    ? garanti(membreParId(s, possession.ownerId), possession.ownerId, 'propriétaire de la Possession qui porte la cargaison')
    : garanti(navireVise(s), porteurId, 'coque du navire de campagne').coque;
  const porteur = possession ? { porteur: { id: possession.uid, nom: possessionLabel(possession, cat) } } : {};
  let stock = reste - variations.reduce((n, v) => n + v.enc, 0);
  return variations.map(({ cargoId, enc }) => {
    stock += enc;
    return entreeDeFait(cible, faitDeChargement(cible, 'cargaison', enc, stock, {
      objet: { id: cargoId, nom: garanti(findCargoById(cargoId, cat), cargoId, 'cargaison au catalogue').label }, ...porteur,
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
