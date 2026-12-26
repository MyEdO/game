/**
 * Tenir une station à bord d'un véhicule en combat : qui peut en prendre une, l'effet qu'elle pose, la prise et la
 * descente. `crewIds` de la coque dit qui est à bord, `Combatant.station` où il s'y tient. #7491
 */
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { StationData } from '../data';
import { isOutOfAction, removeActiveEffects } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import { recomputeLoadout } from '../engine/items';
import { hullNavalTraits } from '../engine/navalTraits';
import { applyOps, type OpsCtx } from '../engine/ops';
import { isVehicle } from '../engine/coque';
import { campOf } from '../engine/relations';
import { exposedCrew, stationOuverte } from '../engine/shipCritical';
import type { Combatant } from '../engine/types';
import type { BattleState } from './etat';
import { distanceDeContact } from './monde/footprint';
import type { Scene } from './monde/scene';
import { leaveChef, poserLAltitude, shipOfCrew, stationTenue, vehiculeDeBord } from './monde/shipPostes';
import { placeCombatant } from './monde/spawn';
import { nearestFreeFoot } from './mount';

type CtxDeStation = Pick<OpsCtx, 'idNeuf'> & { catalogue: Catalogue };

/** Accorde l'effet de station de `c` à celle qu'il tient parmi `combatants` : celui d'une station quittée part, le
 *  `passive` de la station tenue se pose jusqu'à la fin de la rencontre. */
export function accorderLaStation(combatants: readonly Combatant[], c: Combatant, { idNeuf, catalogue }: CtxDeStation): Applique {
  const a: Applique = [];
  removeActiveEffects(c, (e) => e.source?.kind === 'station', a, catalogue);
  const station = stationTenue(combatants, c, catalogue);
  if (!station?.passive?.length) return a;
  a.push(...applyOps(c, station.passive, { idNeuf, auteurId: null, source: { kind: 'station', id: station.id }, label: station.label, catalogue }));
  for (const e of c.activeEffects ?? []) if (e.source?.kind === 'station') e.finDeRencontre = true;
  return a;
}

/** Une station que `c` peut demander, et le véhicule qui l'ouvre. */
export interface StationAPrendre { vehicule: Combatant; station: StationData }

/** Les stations que `c`, à pied, peut demander : celles qu'ouvre chaque véhicule de son camp où il est à bord ou qu'il
 *  touche, sauf celle qu'il tient. */
export function stationsAPrendre(battle: Pick<BattleState, 'combatants'>, scene: Scene | null, c: Combatant, cat: Catalogue): StationAPrendre[] {
  if (isVehicle(c) || c.mountId || c.riderId || !c.pos) return [];
  const sien = shipOfCrew(battle.combatants, c.id);
  return battle.combatants
    .filter((v) => isVehicle(v) && campOf(v) === campOf(c) && !isOutOfAction(v, cat) && (v === sien || distanceDeContact(scene, c, v, cat) <= 1))
    .flatMap((vehicule) => collectionDuCatalogue('stations', cat)
      .filter((s) => stationOuverte(vehicule.creatureId, hullNavalTraits(vehicule, cat), s.id, cat) && !(vehicule === sien && c.station === s.id))
      .map((station) => ({ vehicule, station })));
}

/** Reste-t-il de la place à `station` à bord de `vehicule` pour un autre que ceux qui la tiennent en état ? */
export function stationLibre(combatants: readonly Combatant[], { vehicule, station }: StationAPrendre, cat: Catalogue): boolean {
  const nombre = entreeDe('vehicles', vehicule.creatureId, cat)?.stations?.find((s) => s.station.id === station.id)?.nombre;
  if (nombre === undefined) return true;
  const aBord = combatants.filter((c) => vehicule.crewIds?.includes(c.id) && c.station === station.id);
  return exposedCrew(aBord).filter((c) => !isOutOfAction(c, cat)).length < nombre;
}

/** `c` n'est plus à bord : il quitte l'équipage, l'altitude du véhicule, la pièce qu'il y sert, sa station et l'effet qu'elle lui donnait. */
function quitterLeBord(combatants: Combatant[], c: Combatant, ctx: CtxDeStation): Applique {
  const vehicule = shipOfCrew(combatants, c.id);
  if (!vehicule) return [];
  const poste = c.mannedPoste;
  if (poste && vehicule.postes?.some((p) => p.item.uid === poste.item.uid)) {
    leaveChef(c, poste, combatants, ctx.catalogue);
    recomputeLoadout(c, ctx.catalogue);
  }
  vehicule.crewIds = vehicule.crewIds!.filter((id) => id !== c.id);
  delete c.station;
  poserLAltitude(combatants, c, 0);
  return accorderLaStation(combatants, c, ctx);
}

/** `c` part pour une case hors de celle qu'il partage : à bord d'un véhicule sans ponts, il le quitte (`quitterLeBord`). */
export const emporterHorsDuBord = (combatants: Combatant[], c: Combatant, ctx: CtxDeStation): Applique =>
  vehiculeDeBord(combatants, c, ctx.catalogue) ? quitterLeBord(combatants, c, ctx) : [];

/** `c` prend `station` à bord de `vehicule` : il en rejoint l'équipage, l'altitude et, sur un véhicule sans ponts, sa case. */
export function prendreStation(battle: Pick<BattleState, 'combatants'>, scene: Scene | null, c: Combatant, { vehicule, station }: StationAPrendre, ctx: CtxDeStation): Applique {
  const a = vehicule.crewIds?.includes(c.id) ? [] : quitterLeBord(battle.combatants, c, ctx);
  vehicule.crewIds = [...new Set([...(vehicule.crewIds ?? []), c.id])];
  c.station = station.id;
  poserLAltitude(battle.combatants, vehicule, vehicule.altitude ?? 0);
  if (vehicule.pos && vehiculeDeBord(battle.combatants, c, ctx.catalogue)) placeCombatant(c, scene, vehicule.pos, ctx.catalogue);
  a.push(...accorderLaStation(battle.combatants, c, ctx));
  return a;
}

/** La station d'office de chaque membre en état de `equipage`, dans son ordre, à bord de l'appareil en vol `vehicule` sans
 *  ponts : la première libre et sans couvert, à qui n'y tient pas la sienne ; qui n'en trouve pas en est absent. PUR.
 *  EER 014 l.83 ; DPG 29 l.52 ; #7421 */
export function stationsDOffice(equipage: readonly Combatant[], vehicule: Combatant, cat: Catalogue): Map<string, StationData> {
  const prises = new Map<string, StationData>();
  if (!isVehicle(vehicule) || isOutOfAction(vehicule, cat) || entreeDe('vehicles', vehicule.creatureId, cat)?.ponts) return prises;
  const coque = { ...vehicule, crewIds: equipage.map((c) => c.id) };
  const ouvertes = collectionDuCatalogue('stations', cat).filter((s) => !s.cover && stationOuverte(coque.creatureId, hullNavalTraits(coque, cat), s.id, cat));
  for (const c of equipage) {
    if (isOutOfAction(c, cat) || stationTenue([coque, ...equipage], c, cat)) continue;
    const loges = equipage.map((x) => ({ ...x, station: prises.get(x.id)?.id ?? x.station }));
    const libre = ouvertes.find((station) => stationLibre(loges, { vehicule: coque, station }, cat));
    if (libre) prises.set(c.id, libre);
  }
  return prises;
}

/** Chaque équipier à pied de l'appareil en vol `vehicule` y prend sa station d'office (`stationsDOffice`). DPG 29 l.52 ; #7421 */
export function logerLEquipageEnVol(combatants: Combatant[], scene: Scene | null, vehicule: Combatant, ctx: CtxDeStation): Applique {
  if (!vehicule.altitude) return [];
  const equipage = (vehicule.crewIds ?? []).flatMap((id) => combatants.find((c) => c.id === id && c.pos && !c.mountId && !c.riderId && campOf(c) === campOf(vehicule)) ?? []);
  const offices = stationsDOffice(equipage, vehicule, ctx.catalogue);
  return equipage.flatMap((c) => {
    const station = offices.get(c.id);
    return station ? prendreStation({ combatants }, scene, c, { vehicule, station }, ctx) : [];
  });
}

/** `c` descend de son véhicule (`vehiculeDeBord`) sur la case libre la plus proche ; `null` sans véhicule ni case, ou
 *  d'un véhicule en vol (`Combatant.altitude`). */
export function descendreDuBord(battle: BattleState, scene: Scene, c: Combatant, ctx: CtxDeStation): Applique | null {
  const vehicule = vehiculeDeBord(battle.combatants, c, ctx.catalogue);
  const libre = vehicule && !vehicule.altitude && nearestFreeFoot(battle, scene, vehicule, c);
  if (!libre) return null;
  const a = quitterLeBord(battle.combatants, c, ctx);
  placeCombatant(c, scene, libre, ctx.catalogue);
  return a;
}

/** Tout véhicule sans ponts hors de combat fait descendre ses occupants. LDB 14 l.182 ; #7491 */
export function evacuerLesVehicules(battle: BattleState, scene: Scene, ctx: CtxDeStation): Applique {
  return battle.combatants.flatMap((c) => {
    const vehicule = vehiculeDeBord(battle.combatants, c, ctx.catalogue);
    return vehicule && isOutOfAction(vehicule, ctx.catalogue) ? descendreDuBord(battle, scene, c, ctx) ?? [] : [];
  });
}
