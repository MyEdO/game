/**
 * Voyage entre lieux (#T2) — Livre de base, section « Voyage » (fichier source
 * `51 - Magie du Chaos.md`, découpage OCR — le contenu est le chapitre MJ « Voyage », l.149-224).
 *
 * RAW modélisé :
 *  - « Utilisez le Déplacement pour déterminer la vitesse du voyage en kilomètre par heure »
 *    (LDB 51 l.193 ; cf. aussi 05 l.479 « combien de kilomètres par heure vous pouvez aisément parcourir ») ;
 *    à pied, c'est le Mouvement « le plus lent d'un groupe » (LDB 51 l.193) — Mouvement EFFECTIF
 *    (Encombrement compris, `effectiveMovement`).
 *  - « un groupe peut voyager l'équivalent de 6 heures par jour sans avoir besoin de Tests de
 *    Résistance. S'il voyage plus rapidement ou plus loin, donnez un État Exténué à ceux échouant
 *    à ce Test, et un État Exténué supplémentaire si le Personnage est Encombré » (LDB 51 l.195).
 *  - Coûts de trajet (LDB 51 l.178-189) : « par kilomètre parcouru », diligence Déplacement 6
 *    (Intérieur 2 sous / Extérieur 1 sou par km), barge Déplacement 8 (Cabine 5 / Pont 2 sous
 *    par km) ; « modèles plus rapides/lents : prix ×2 / ÷2, Mouvement ±1 » → paramétrable.
 *  - Fatigue d'Encombrement (LDB 61 l.35-40, déjà codée) : `encumbrancePenalties().travelFatigue`
 *    États Exténué « par journée de voyage » (paliers de surcharge) — enfin consommée ici.
 *
 * Tout est PARAMÉTRABLE par la donnée (carte du monde / route, éditeur) ; les défauts ci-dessous
 * sont les valeurs RAW citées, ou des choix documentés quand le canon est muet.
 */
import { nomDe } from './nom';
import type { IconId } from '../data/schemas/icons';
import { Combatant } from './types';
import type { Possession } from './possession';
import { RNG } from './dice';
import { rollTest, testDetail } from './tests';
import { testValue } from './skills';
import { addCondition, faitsDesPoses } from './conditions';
import type { FaitDEtat } from './faits';
import { encumbrancePenalties } from './encumbrance';
import { slowestMovement } from './movement';
import { Money, fromBrass } from './money';
import { bargainPct, NEGOTIATOR_PCT, type BargainOutcome } from './bargain';
import { findTierEntry } from './tables';
import {
  type Allure, ALLURE_KMH_PER_M, mountedSpeedKmh, partyMounts, mountProfileById, lameLedCapKmh,
} from './mountTravel';
import { VehicleData } from './types';
import { catalogueDuProcessus } from '../data/catalogueDuProcessus';
import { collectionDuCatalogue, entreeDe, regle, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { refLabel } from '../data/schemas/catalogue/libelles';
import { memoParIdentite } from '../lib/memoParIdentite';
import { optionsDuNoeud } from '../data/schemas/grammaire/meta';
import { modesDeVoyageReservesSchema, type travelModeSchema } from '../data/schemas/grammaire/route';
import type { z } from 'zod';
import { t } from '../i18n';
import type { EntreeDuJournal } from './journal';

/** Transports payants RAW (LDB 51 l.180-189) = véhicules dotés d'une facette `travel` (passage payant). */
const transportsPayants = memoParIdentite((cat: Catalogue): VehicleData[] =>
  collectionDuCatalogue('vehicles', cat).filter((v) => v.travel));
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
export const travelModeLabels = (cat: Catalogue = catalogueDuProcessus()): Record<string, string> => libellesDesModesDeVoyage(cat);

/** Une distance exacte et son unité. */
export interface Distance { valeur: number; unite: 'km' | 'milles' }

/** Distance d'une route : une route `sea` (mode `'mer'`) porte ses MILLES dans le même champ `km`
 *  (MDG 13/15 l.57-78, `src/noyau/seaVoyageFlow.ts:7`). Source UNIQUE de l'unité. */
export function distanceDeRoute(km: number, sea: boolean | undefined): Distance {
  return { valeur: km, unite: sea ? 'milles' : 'km' };
}

/** « <valeur arrondie> <unité traduite> » : seule composition du texte d'une distance. */
export function libelleDeDistance(d: Distance): string {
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
export function partyWalkSpeed(party: Combatant[]): number {
  return slowestMovement(party.filter((c) => !c.dead));
}

/** Vitesse de voyage (km/h) selon le mode. `movementOverride` = modèle rapide/lent (M ±1, LDB 51 l.178).
 *  `allure` (règle `voyage-allures`, EDOC 07 l.140) : en selle, M de la plus lente × 1,5/2,5/3 ; en
 *  attelage forcé au galop, M de l'attelage × 3 ; à pied, une bête Boiteuse MENÉE plafonne le groupe
 *  à la moitié de sa vitesse de marche (EDOC 07 l.157). */
export function travelSpeed(
  party: Combatant[], possessions: Possession[], mode: TravelMode, movementOverride: number | undefined = undefined,
  allure: Allure | undefined = undefined, cat: Catalogue = catalogueDuProcessus(),
): number {
  // Traversée MARITIME : la vitesse est en MILLES/JOUR (vents, Tests d'équipage — MDG 13/15),
  // résolue par `seaVoyageFlow`, pas en km/h terrestre. 0 = « pas de km/h » (l'UI affiche l'estimation navale).
  if (mode === 'mer') return 0;
  if (mode === 'pied') {
    const walk = movementOverride ?? partyWalkSpeed(party);
    const cap = regle('voyage-allures', cat) ? lameLedCapKmh(party, possessions, cat) : null;
    return cap == null ? walk : Math.min(walk, cap);
  }
  if (mode === 'monture') return movementOverride ?? mountedSpeedKmh(partyMounts(party, possessions, cat), allure ?? 'pas', cat);
  const t = vehicleTravel(mode, cat);
  if (!t) return movementOverride ?? 0; // véhicule sans facette `travel` (barque de descente jouée, MSRC 7) : pas de km/h
  if (allure === 'galop' && t.draft) {
    // Allure forcée d'un attelage (EDOC 07 l.229) : vitesse au pas de course = M de l'attelage × 3 (l.140).
    const p = mountProfileById(t.draft.montureId, cat);
    if (p) return p.m * ALLURE_KMH_PER_M.galop;
  }
  return movementOverride ?? t.movement;
}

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

/** Palier de prix d'un billet marchandé : il s'applique à partir de `seuil` de DR net gagné. */
export interface PalierDeBillet {
  seuil: number;
  /** Sous par passager, par classe du véhicule. */
  prix: Partial<Record<string, number>>;
}

/** Tarif d'un passage payant, par passager et par classe du véhicule, en sous (forfait du trajet). */
export interface TarifDePassage {
  prix: Partial<Record<string, number>>;
  paliers?: readonly PalierDeBillet[];
}

/** Le billet IMPLICITE d'une route sans billet d'auteur : la classe RAW × km (LDB 51 l.178). `null`
 *  si `mode` n'a pas de facette `travel` (ex. `'mer'` = navire de campagne). */
export function billetImplicite(km: number, mode: Exclude<TravelMode, 'pied'>, cat: Catalogue = catalogueDuProcessus()): TarifDePassage | null {
  const travel = vehicleTravel(mode, cat);
  if (!travel) return null;
  return { prix: Object.fromEntries(travel.classes.map((c) => [c.id, c.brassPerKm * km])) };
}

/** La classe la MOINS chère d'un tarif (classe par défaut du départ). */
export function classeLaMoinsChere(tarif: TarifDePassage): string {
  const classes = Object.entries(tarif.prix).filter((e): e is [string, number] => e[1] != null);
  return classes.reduce((a, b) => (b[1] < a[1] ? b : a))[0];
}

/** La classe retenue au départ : `classeId` si le tarif la propose, sinon la moins chère. */
export function classeRetenue(tarif: TarifDePassage, classeId: string): string {
  return tarif.prix[classeId] != null ? classeId : classeLaMoinsChere(tarif);
}

/** Prix d'UN passager dans la classe retenue (`classeRetenue`), arrondi au sou supérieur.
 *  Gagné avec `paliers` : le palier atteint par le DR net (`findTierEntry`, EDO 01 l.142), puis `NEGOTIATOR_PCT`
 *  (LDB 10 l.818 ; arbitrage #2547, 2026-10-09) ; gagné sans `paliers` : `bargainPct`. */
export function prixParPassager(tarif: TarifDePassage, classeId: string, issue?: BargainOutcome): number {
  const classe = classeRetenue(tarif, classeId);
  const plein = tarif.prix[classe]!;
  if (!issue?.won) return Math.ceil(plein);
  if (!tarif.paliers?.length) return Math.ceil((plein * (100 - bargainPct(true, issue.drNet, issue.negotiator))) / 100);
  const palier = findTierEntry(tarif.paliers.filter((p) => p.prix[classe] != null), issue.drNet);
  const prix = palier ? palier.prix[classe]! : plein;
  return Math.ceil((prix * (100 - (issue.negotiator ? NEGOTIATOR_PCT : 0))) / 100);
}

/** Coût d'un passage payant : le prix par passager (`prixParPassager`) × la somme des `parts` de place, en pour cent,
 *  de chaque passager, arrondi au sou supérieur ; sans passager, une place pleine. LDB 51 l.172, l.178 */
export function transportCost(tarif: TarifDePassage, classeId: string, parts: readonly number[], issue?: BargainOutcome): Money {
  const pourCent = parts.length ? parts.reduce((a, b) => a + b, 0) : 100;
  return fromBrass(Math.ceil((prixParPassager(tarif, classeId, issue) * pourCent) / 100));
}

/** Résultat STRUCTURÉ de la marche forcée : le jet s'affiche en RollLine (recap de voyage),
 *  l'entrée au journal — même donnée, deux présentations. */
export interface ForcedMarchResult {
  entree: EntreeDuJournal;
  /** Exténué gagnés (0 = a tenu l'allure). */
  gained: number;
  /** Détail du Test pour la ligne de jet (base + mod = cible · d100 · DR). */
  d: ReturnType<typeof testDetail>;
}

const RESISTANCE_DE_MARCHE = { skill: { id: 'resistance' }, characteristic: 'endurance' } as const;

/** Cible du Test de marche forcée (Résistance +0, LDB 51 l.195) — base de l'étape de cascade. */
export function forcedMarchTarget(c: Combatant, cat: Catalogue = catalogueDuProcessus()): number {
  return testValue(c, RESISTANCE_DE_MARCHE, undefined, cat);
}

/** Applique le RÉSULTAT d'un Test de marche forcée (séparé du jet pour différer/influencer en
 *  cascade) : échec → +1 Exténué (+1 si Surchargé, p.293). Mute `c` ; renvoie le journal + gagnés.
 *  Partagé par `forcedMarchTest` (eager) et l'applicateur de cascade « marche-forcee ». */
export function applyForcedMarch(c: Combatant, success: boolean, cat: Catalogue = catalogueDuProcessus()): { line: string; gained: number } {
  if (success) return { line: t('trv.forcedMarchOk', { name: nomDe(c) }), gained: 0 };
  const overloaded = encumbrancePenalties(c).tier > 0;
  const n = overloaded ? 2 : 1;
  addCondition(c, 'extenue', n, undefined, undefined, undefined, undefined, undefined, undefined, undefined, cat);
  return { line: t('trv.forcedMarchFail', { name: nomDe(c), n, over: overloaded ? t('trv.fragOverloaded') : '' }), gained: n };
}

/** Marche forcée (LDB 51 l.195) : voyager plus de `hoursPerDay` heures ce jour → Test de Résistance,
 *  échec = +1 Exténué (+1 de plus si Surchargé/Encombré, p.293). Mute `c` ; null = mort. */
export function forcedMarchTest(c: Combatant, rng: RNG, cat: Catalogue = catalogueDuProcessus()): ForcedMarchResult | null {
  if (c.dead) return null;
  const base = forcedMarchTarget(c, cat);
  const sujet = { teste: { skill: RESISTANCE_DE_MARCHE.skill }, difficulte: 'intermediaire' } as const;
  const tr = rollTest({ porteur: c.id, teste: sujet.teste }, base, sujet.difficulte, rng);
  const d = testDetail(refLabel('skills', RESISTANCE_DE_MARCHE.skill, undefined, cat), base, tr, sujet.difficulte);
  const r = applyForcedMarch(c, tr.success, cat);
  // Test résolu SANS fenêtre (jour de marche) : le journal est sa seule surface.
  const entree: EntreeDuJournal = {
    sorte: 'jet', camp: { nom: nomDe(c), sujet, roll: tr.roll, cible: tr.target, dr: tr.sl }, reussi: tr.success,
    contexte: { id: 'marcheForcee', extenue: r.gained },
  };
  return { entree, gained: r.gained, d };
}

/** Fatigue d'Encombrement d'une journée de voyage à pied (`travelFatigue`) : États Exténué selon le palier de
 *  surcharge. Mute `c`, rend les faits d'État posés (`faitsDesPoses`). LDB 61 l.35-48 */
export function applyTravelFatigue(c: Combatant, cat: Catalogue = catalogueDuProcessus()): FaitDEtat[] {
  if (c.dead) return [];
  const n = encumbrancePenalties(c).travelFatigue;
  if (n <= 0) return [];
  return faitsDesPoses(c, ['extenue'], () => addCondition(c, 'extenue', n, undefined, undefined, undefined, undefined, undefined, undefined, undefined, cat));
}
