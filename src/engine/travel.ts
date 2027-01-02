/**
 * Voyage entre lieux (#T2) — Livre de base, section « Voyage » (fichier source
 * `51 - Magie du Chaos.md`, découpage OCR — le contenu est le chapitre MJ « Voyage », l.149-224).
 *
 * RAW modélisé :
 *  - « Utilisez le Déplacement pour déterminer la vitesse du voyage en kilomètre par heure »
 *    (LDB 51 l.193 ; cf. aussi LDB 06 l.133 « combien de kilomètres par heure vous pouvez aisément parcourir ») ;
 *    à pied, c'est le Mouvement « le plus lent d'un groupe » (LDB 51 l.193) — Mouvement EFFECTIF
 *    (Encombrement compris, `effectiveMovement`).
 *  - « un groupe peut voyager l'équivalent de 6 heures par jour sans avoir besoin de Tests de
 *    Résistance. S'il voyage plus rapidement ou plus loin, donnez un État Exténué à ceux échouant
 *    à ce Test, et un État Exténué supplémentaire si le Personnage est Encombré » (LDB 51 l.195).
 *  - Coûts de trajet (LDB 51 l.178-189) : « par kilomètre parcouru », diligence Déplacement 6
 *    (Intérieur 2 sous / Extérieur 1 sou par km), barge Déplacement 8 (Cabine 5 / Pont 2 sous
 *    par km) ; « modèles plus rapides/lents : prix ×2 / ÷2, Mouvement ±1 » → paramétrable.
 *  - Fatigue d'Encombrement : `applyTravelFatigue`. LDB 61 l.35-48 ; CRB 085 l.38-43, l.51
 *
 * Tout est PARAMÉTRABLE par la donnée (carte du monde / route, éditeur) ; les défauts ci-dessous
 * sont les valeurs RAW citées, ou des choix documentés quand le canon est muet.
 */
import type { IconId } from '../data/schemas/icons';
import { Combatant } from './types';
import { MINUTES_PER_DAY } from './clock';
import type { Possession } from './possession';
import { poserLEtat } from './poseDesEtats';
import type { Applique } from './faits';
import { encumbrancePenalties } from './encumbrance';
import { qualiteACapacite } from './qualities/dispatch';
import { slowestMovement } from './movement';
import { Money, fromBrass } from './money';
import { bargainPct, NEGOTIATOR_PCT, type BargainOutcome } from './bargain';
import { findTierEntry } from './tables';
import {
  type Allure, type BeteDeTrait, mountedSpeedKmh, partyMounts, lameLedCapKmh, vitesseDeLAttelage,
} from './mountTravel';
import { VehicleData } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { memoParIdentite } from '../lib/memoParIdentite';
import { optionsDuNoeud } from '../data/schemas/grammaire/meta';
import { modesDeVoyageReservesSchema, type travelModeSchema } from '../data/schemas/grammaire/route';
import type { z } from 'zod';
import { t } from '../i18n';
import { effectiveMovement } from './encumbrance';

/** Transports payants RAW (LDB 51 l.180-189) = véhicules dotés d'une facette `travel` (passage payant). */
const transportsPayants = memoParIdentite((cat: Catalogue): VehicleData[] =>
  collectionDuCatalogue('vehicles', cat).filter((v) => v.travel));
/** Les véhicules payants qu'un voyage peut prendre. */
export const travelVehicles = (cat: Catalogue = catalogueDuProcessus()): VehicleData[] => transportsPayants(cat);

/** Mode d'une route (`travelModeSchema`). */
export type TravelMode = z.output<typeof travelModeSchema>;

/** Facette `travel` (passage payant) d'un mode ≠ `'pied'` — source UNIQUE des classes/Déplacement.
 *  Renvoie `undefined` si le mode n'est pas un véhicule à passage payant. */
export function vehicleTravel(mode: string, cat: Catalogue = catalogueDuProcessus()): NonNullable<VehicleData['travel']> | undefined {
  return mode === 'pied' ? undefined : entreeDe('vehicles', mode, cat)?.travel;
}

/** Libellé d'affichage par mode de voyage — les modes réservés et les véhicules
 *  (éditable au Codex : la table se refait à la première lecture qui suit une édition). */
const libellesDesModesDeVoyage = memoParIdentite((cat: Catalogue): Record<string, string> => {
  const reserves = optionsDuNoeud(modesDeVoyageReservesSchema);
  const idsReserves = new Set(reserves.map(([id]) => id));
  const catalogue = collectionDuCatalogue('vehicles', cat).filter(({ id }) => !idsReserves.has(id));
  return Object.fromEntries([...reserves, ...catalogue.map(({ id, label }) => [id, label])]);
});
/** Le libellé de chaque mode de voyage, par id. */
export const travelModeLabels = (cat: Catalogue = catalogueDuProcessus()): Record<string, string> => libellesDesModesDeVoyage(cat);

/** Une distance exacte et son unité. */
export interface Distance { valeur: number; unite: 'km' | 'milles' }

/** Distance d'une route : une route de procédure `mer` porte ses MILLES dans le même champ `km`
 *  (MDG 59-70/78-81 EDO 08 l.42-57, EDO 09 l.3-6, en-tête de `src/noyau/voyageEnMer/`). Source UNIQUE de l'unité. */
export function distanceDeRoute(km: number, enMer: boolean): Distance {
  return { valeur: km, unite: enMer ? 'milles' : 'km' };
}

/** « <valeur arrondie> <unité traduite> », sous le kilomètre en mètres, à la cinquantaine : seule composition du texte
 *  d'une distance. */
export function libelleDeDistance(d: Distance): string {
  const metres = Math.max(50, Math.round(d.valeur * 20) * 50);
  if (d.unite === 'km' && d.valeur > 0 && metres < 1000) return t('distance.valeur', { valeur: metres, unite: t('distance.m') });
  return t('distance.valeur', { valeur: Math.round(d.valeur), unite: t(`distance.${d.unite}`) });
}

/** `IconId` du pictogramme d'un mode de voyage (registre `src/data/schemas/icons/`, famille `voyage/*`) :
 *  donnée `vehicle.icon` ; `'pied'`/`'monture'`/`'mer'` → id fixe, défaut véhicule → `voyage/diligence`. */
export function travelModeIcon(mode: TravelMode, cat: Catalogue = catalogueDuProcessus()): IconId {
  if (mode === 'pied') return 'voyage/a-pied';
  if (mode === 'monture') return 'voyage/en-selle';
  if (mode === 'mer') return 'voyage/ancre';
  return entreeDe('vehicles', mode, cat)?.icon ?? 'voyage/diligence';
}

/** Défauts paramétrables (surchargés par la carte du monde / la route dans l'éditeur). */
export const TRAVEL_DEFAULTS = {
  /** Heures de voyage par jour sans Test de Résistance (RAW LDB 51 l.195). */
  hoursPerDay: 6,
  /** Plafond de marche forcée (heures/jour) — LDB 51 l.195 : silence, valeur maison, paramétrable. */
  forcedMaxHours: 10,
  /** Seuil du d10 quotidien de péripétie : « événement sur un résultat de 8 » (LDB 51 l.208). 0 = désactivé. */
  perilDie: 8,
  /** Facteur de vitesse d'un trajet hors-piste. LDB 51 l.193-195 ne chiffre que la « topographie standard » : valeur maison,
   *  paramétrable, tranchée sur la règle voisine LDB 15 l.55 (« vous vous déplacez à la moitié de votre vitesse »).
   *  MyEdO/game#5702 */
  offRoadSpeedFactor: 0.5,
} as const;

/** Vitesse du groupe à pied (km/h) : `slowestMovement` (LDB 51 l.193) appliqué aux membres qui
 *  MARCHENT pour le voyage — les vivants. */
export function partyWalkSpeed(party: Combatant[], cat: Catalogue = catalogueDuProcessus()): number {
  return slowestMovement(party.filter((c) => !c.dead), (c) => effectiveMovement(c, cat));
}

/** Vitesse de voyage (km/h) selon le mode. `movementOverride` : le modèle rapide ou lent (LDB 51 l.178). `allure` (règle
 *  `voyage-allures`) : celle de la monture, ou de l'`attelage` (`vitesseDeLAttelage`), et sans elle celle du passage ; à pied, une
 *  bête Boiteuse menée ralentit le groupe. EDOC 043 l.5, l.22 */
export function travelSpeed(
  party: Combatant[], possessions: Possession[], mode: TravelMode, movementOverride: number | undefined = undefined,
  allure: Allure | undefined = undefined, cat: Catalogue = catalogueDuProcessus(), attelage: readonly BeteDeTrait[] = [],
): number {
  // Traversée MARITIME : la vitesse est en MILLES/JOUR (vents, Tests d'équipage — MDG 59-70/78-81),
  // résolue par `voyageEnMer/`, pas en km/h terrestre. 0 = « pas de km/h » (l'UI affiche l'estimation navale).
  if (mode === 'mer') return 0;
  if (mode === 'pied') {
    const walk = movementOverride ?? partyWalkSpeed(party, cat);
    const cap = regle('voyage-allures', cat) ? lameLedCapKmh(party, possessions, cat) : null;
    return cap == null ? walk : Math.min(walk, cap);
  }
  if (mode === 'monture') return movementOverride ?? mountedSpeedKmh(partyMounts(party, possessions, cat), allure ?? 'pas', cat);
  if (allure && attelage.length) return vitesseDeLAttelage(attelage, allure, cat);
  return movementOverride ?? vehicleTravel(mode, cat)?.movement ?? 0; // sans facette `travel` (coque de descente jouée, MSRC 26-32) : pas de km/h
}

/** Le découpage d'un trajet en journées de route. */
export interface TravelPlanCalc {
  /** Journées de voyage entamées. */
  days: number;
  /** Heures de marche du DERNIER jour (≤ heures/jour ; les autres jours sont pleins). */
  hoursLastDay: number;
  /** Durée totale en minutes (heures de déplacement uniquement). */
  travelMinutes: number;
}

/** Découpe un trajet en journées : `km` à `kmh` km/h, `hoursPerDay` heures de route par jour.
 *  `firstDayHours` = ce qui reste du budget du jour COURANT (les heures déjà marchées aujourd'hui en
 *  sont retirées, LDB 51 l.195) ; 0 = le groupe repart le lendemain. Défaut : un jour plein. */
export function travelPlanCalc(km: number, kmh: number, hoursPerDay: number, firstDayHours = hoursPerDay): TravelPlanCalc | null {
  if (km <= 0 || kmh <= 0 || hoursPerDay <= 0) return null;
  const totalHours = km / kmh;
  const first = Math.max(0, Math.min(firstDayHours, hoursPerDay));
  if (totalHours <= first + 1e-9) return { days: 1, hoursLastDay: totalHours, travelMinutes: Math.round(totalHours * 60) };
  const after = totalHours - first;
  const fullDays = Math.floor(after / hoursPerDay);
  const rest = after - fullDays * hoursPerDay;
  const days = (first > 1e-9 ? 1 : 0) + (rest > 1e-9 ? fullDays + 1 : Math.max(1, fullDays));
  const hoursLastDay = rest > 1e-9 ? rest : hoursPerDay;
  return { days, hoursLastDay, travelMinutes: Math.round(totalHours * 60) };
}

/** Heures marchées au bout de `tau` minutes de marche à `H` heures de route par jour, plan § 3.13 : la loi de
 *  `travelPlanCalc`, `H` heures au début de chaque tranche de 24 h. PUR. */
export const heuresMarchees = (tau: number, H: number): number =>
  Math.floor(tau / MINUTES_PER_DAY) * H + Math.min(tau % MINUTES_PER_DAY, 60 * H) / 60;

/** La part de sa route qu'a faite à la minute `t` une marche partie à `depart`, de `heures` heures à `H` par jour, qui
 *  finit à `arrivee`. PUR. */
export const partFaite = ({ depart, arrivee, heures, H }: { depart: number; arrivee: number; heures: number; H: number }, t: number): number =>
  1 - (heuresMarchees(arrivee - depart, H) - heuresMarchees(t - depart, H)) / heures;

/** Palier de prix d'un billet marchandé : il s'applique à partir de `seuil` de DR net gagné. */
export interface PalierDeBillet {
  seuil: number;
  /** Sous par passager, par classe du véhicule. */
  price: Partial<Record<string, number>>;
}

/** Tarif d'un passage payant, par passager et par classe du véhicule, en sous (forfait du trajet). */
export interface TarifDePassage {
  price: Partial<Record<string, number>>;
  paliers?: readonly PalierDeBillet[];
}

/** Le billet IMPLICITE d'une route sans billet d'auteur : la classe RAW × km (LDB 51 l.178). `null`
 *  si `mode` n'a pas de facette `travel` (ex. `'mer'` = navire de campagne). */
export function billetImplicite(km: number, mode: Exclude<TravelMode, 'pied'>, cat: Catalogue = catalogueDuProcessus()): TarifDePassage | null {
  const travel = vehicleTravel(mode, cat);
  if (!travel) return null;
  return { price: Object.fromEntries(travel.classes.map((c) => [c.id, c.brassPerKm * km])) };
}

/** La classe la MOINS chère d'un tarif (classe par défaut du départ). */
export function classeLaMoinsChere(tarif: TarifDePassage): string {
  const classes = Object.entries(tarif.price).filter((e): e is [string, number] => e[1] != null);
  return classes.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
}

/** La classe retenue au départ : `classeId` si le tarif la propose, sinon la moins chère. */
export function classeRetenue(tarif: TarifDePassage, classeId: string): string {
  return tarif.price[classeId] != null ? classeId : classeLaMoinsChere(tarif);
}

/** Prix d'UN passager dans la classe retenue (`classeRetenue`), arrondi au sou supérieur.
 *  Gagné avec `paliers` : le palier atteint par le DR net (`findTierEntry`, EDO 09 l.65), puis `NEGOTIATOR_PCT`
 *  (LDB 10 l.814 ; arbitrage #2547, 2026-10-09) ; gagné sans `paliers` : `bargainPct`. */
export function prixParPassager(tarif: TarifDePassage, classeId: string, cat: Catalogue, issue?: BargainOutcome): number {
  const classe = classeRetenue(tarif, classeId);
  const plein = tarif.price[classe]!;
  if (!issue?.won) return Math.ceil(plein);
  if (!tarif.paliers?.length) return Math.ceil((plein * (100 - bargainPct(true, issue.drNet, issue.negotiator, cat))) / 100);
  const palier = findTierEntry(tarif.paliers.filter((p) => p.price[classe] != null), issue.drNet);
  const prix = palier ? palier.price[classe]! : plein;
  return Math.ceil((prix * (100 - (issue.negotiator ? NEGOTIATOR_PCT : 0))) / 100);
}

/** Coût d'un passage payant : le prix par passager (`prixParPassager`) × la somme des `parts` de place, en pour cent,
 *  de chaque passager, arrondi au sou supérieur ; sans passager, une place pleine. LDB 51 l.172, l.178 */
export function transportCost(tarif: TarifDePassage, classeId: string, parts: readonly number[], cat: Catalogue, issue?: BargainOutcome): Money {
  const pourCent = parts.length ? parts.reduce((a, b) => a + b, 0) : 100;
  return fromBrass(Math.ceil((prixParPassager(tarif, classeId, cat, issue) * pourCent) / 100));
}

/** Le RÉSULTAT d'un Test de marche forcée : les faits de l'échec. Mute `c`. LDB 51 l.195 ; LDB 61 l.33 */
export function applyForcedMarch(c: Combatant, success: boolean, cat: Catalogue = catalogueDuProcessus()): Applique {
  return success ? [] : poserLEtat(c, 'extenue', 1, cat);
}

/** Fatigue d'Encombrement d'une journée de route (`travelFatigue`) : États Exténué selon le palier de
 *  surcharge, doublés quand une pièce portée le dit (`fatigueDuVoyageDoublee`). Mute `c`, rend la pose (`poserLEtat`).
 *  LDB 61 l.35-48 ; LDB 60 l.62 ; CRB 085 l.38-43, l.51 */
export function applyTravelFatigue(c: Combatant, cat: Catalogue = catalogueDuProcessus()): Applique {
  if (c.dead) return [];
  const doublee = (c.items ?? []).some((i) => i.equipped && qualiteACapacite(i, 'fatigueDuVoyageDoublee', cat));
  const n = encumbrancePenalties(c, cat).travelFatigue * (doublee ? 2 : 1);
  if (n <= 0) return [];
  return poserLEtat(c, 'extenue', n, cat, { pose: { deLaSurcharge: true } });
}
