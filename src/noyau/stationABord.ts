/**
 * Tenir une station à bord d'un véhicule en combat : qui peut en prendre une, l'effet qu'elle pose, la prise et la
 * descente. `crewIds` de la coque dit qui est à bord, `Combatant.station` où il s'y tient. #7491
 */
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { StationData } from '../data';
import { isOutOfAction, refusVerrouDAction, removeActiveEffects } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import type { RaisonDuRefus } from '../engine/journal';
import { recomputeLoadout } from '../engine/items/armesDuPorteur';
import { ficheDeLaCoque, hullNavalTraits } from '../engine/navalTraits';
import { nomDe } from '../engine/nom';
import { applyOps } from '../engine/ops';
import type { OpsCtx } from '../engine/ops/contexte';
import { isVehicle, vaSurLEau } from '../engine/coque';
import { testDeRegle, type TestNomme } from '../engine/reglesChiffrees';
import { campOf, effectivelyHostile } from '../engine/relations';
import type { RegleATest, TestDe } from '../engine/ruleRefs';
import { exposedCrew, stationOuverte } from '../engine/shipCritical';
import { possessionLoadEnc } from '../engine/possession';
import { effectiveSize, sizeGap, sizeVehicleEnc } from '../engine/size';
import type { Combatant, ShipPoste } from '../engine/types';
import { garanti } from '../lib/garanti';
import { echelleDe } from '../geometry/grid';
import { pointeurDeplace, type BattleState, type Jeu } from './etat';
import { inBattleId, possessionEnJeu } from './monde/combatants';
import { distanceDeContact } from './monde/footprint';
import type { Scene } from './monde/scene';
import {
  bordDe,
  leaveChef,
  shipOfCrew,
  stationTenue,
  vehiculeDeBord,
  poserLAltitude,
} from './monde/shipPostes';
import { placeCombatant } from './monde/spawn';
import { insertByInitiative, mountMovement, nearestFreeFoot, sansTourPropre, sautVers } from './mount';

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

/** `c` monterait-il en ennemi à `station` de `vehicule` ? Elle est une place d'un bord ouvert, ou d'un véhicule sans bords qui n'est pas un bateau, sans pièce, effet, abri ni trappe ; un engin
 *  s'aborde à pied (`maison`). EW 16 l.13 ; EW 19 l.13, l.116 */
function placeALAbordage(combatants: readonly Combatant[], c: Combatant, vehicule: Combatant, { id, passive, cover }: StationData, cat: Catalogue): boolean {
  const fiche = ficheDeLaCoque(vehicule, cat), bord = fiche?.stations?.find((s) => s.station.id === id)?.bord?.id;
  return !passive?.length && !cover && (!fiche?.marche || !vehiculeDeBord(combatants, c, cat))
    && !!fiche && (fiche.bords ? fiche.bords.some((b) => b.id === bord && !b.closed) && !fiche.bords.some((b) => b.trappe?.id === id) : !fiche.ship);
}

/** `c`, hors du bord de `vehicule`, y monterait-il à bord d'un bateau ? VDM 10 l.142 */
export const embarqueSurLEau = (c: Combatant, vehicule: Combatant, cat: Catalogue): boolean =>
  !vehicule.crewIds?.includes(c.id) && vaSurLEau(vehicule.creatureId, cat);

/** Les stations que `c`, à pied, peut demander : celles qu'ouvre chaque véhicule de son camp où il est à bord ou qu'il
 *  touche, et les places nues d'un véhicule ennemi à son contact (`placeALAbordage`), sauf celle qu'il tient, les stations `posee` et celle d'une pièce, qui se prend en la servant ; aucune pour qui en tient une. */
export function stationsAPrendre(battle: Pick<BattleState, 'combatants'>, scene: Scene | null, c: Combatant, cat: Catalogue): StationAPrendre[] {
  if (isVehicle(c) || c.mountId || c.riderId || !c.pos || stationTenue(battle.combatants, c, cat)?.posee) return [];
  const sien = shipOfCrew(battle.combatants, c.id), corps = vehiculeDeBord(battle.combatants, c, cat) ?? c;
  return battle.combatants
    .filter((v) => isVehicle(v) && (campOf(v) === campOf(c) || effectivelyHostile(v, c)) && !isOutOfAction(v, cat) && (v === sien || distanceDeContact(scene, corps, v, cat) <= 1))
    .flatMap((vehicule) => collectionDuCatalogue('stations', cat)
      .filter((s) => !s.posee && (campOf(vehicule) === campOf(c) || placeALAbordage(battle.combatants, c, vehicule, s, cat)) && !vehicule.postes?.some((p) => p.station?.id === s.id) && stationOuverte(vehicule.creatureId, hullNavalTraits(vehicule, cat), s.id, cat) && !(vehicule === sien && c.station === s.id))
      .map((station) => ({ vehicule, station })));
}

/** Le Test qu'exige une place, sa règle, et la hauteur en mètres dont tombe qui le manque ; à 0, il reste où il était. */
interface Saut { regle: RegleATest; test: TestNomme; chute: number }

/** Le saut `cle` vers un véhicule en marche ou hors de lui. EDOC 07 l.326-330 */
export const sautEnMarche = (cle: TestDe<'sauter-en-marche'>, cat: Catalogue): Saut =>
  ({ regle: 'sauter-en-marche', test: testDeRegle('sauter-en-marche', cle, cat), chute: garanti(entreeDe('regles', 'sauter-en-marche', cat)?.chuteDuSautManque, 'sauter-en-marche', 'chute du saut manqué') });

/** Le Test que `c` passe pour gagner le bord de `vehicule`, aucun depuis ce bord : grimper sur l'engin d'un adversaire, en marche au
 *  Round où il avance (`maison`) ; sauter sur un véhicule attelé en marche (`sautVers`). EDOC 07 l.328-330 ; EW 19 l.13, l.116 */
function sautVersLeBord(battle: BattleState, c: Combatant, vehicule: Combatant, cat: Catalogue): Saut | undefined {
  if (vehicule.crewIds?.includes(c.id)) return undefined;
  if (ficheDeLaCoque(vehicule, cat)?.marche && effectivelyHostile(vehicule, c))
    return { regle: 'grimper-sur-un-engin', test: testDeRegle('grimper-sur-un-engin', 'grimper', cat), chute: vehicule.conduite?.avanceAuRound === battle.round ? sautEnMarche('allure-differente', cat).chute : 0 };
  const cle = sautVers(battle.combatants, c, vehicule, cat);
  return cle && sautEnMarche(cle, cat);
}

/** Ce que ferait peser `c` au chargement de `vehicule`, aucun depuis son bord : lui et les gens en état, chacun selon sa
 *  Taille, et ce que porte la possession du registre qu'il projette ; `undefined` sans chargement, ou quand ses places se
 *  comptent par bord. SWC 05 l.11 */
function chargeAvec(s: Pick<Jeu, 'possessions'>, combatants: readonly Combatant[], c: Combatant, vehicule: Combatant, cat: Catalogue): { used: number; capacity: number } | undefined {
  const fiche = ficheDeLaCoque(vehicule, cat);
  if (fiche?.chargement === undefined || fiche.bords || vehicule.crewIds?.includes(c.id)) return undefined;
  const gens = [...(bordDe(combatants, vehicule, cat)?.gens ?? []).filter((x) => !isOutOfAction(x, cat)), c];
  const p = possessionEnJeu(s, vehicule.id), poids = sizeVehicleEnc(cat);
  return { used: gens.reduce((n, x) => n + poids[effectiveSize(x.size)], p ? possessionLoadEnc(p, s.possessions, cat) : 0), capacity: fiche.chargement };
}

/** Ceux de `combatants` en état qui se tiennent à bord de `vehicule`, et parmi eux les tenants de `station` ; ses places, sans borne quand la
 *  fiche n'en compte pas. */
const exposesDuBord = (combatants: readonly Combatant[], vehicule: Combatant, cat: Catalogue): Combatant[] =>
  exposedCrew(combatants.filter((x) => vehicule.crewIds?.includes(x.id) && !isOutOfAction(x, cat)));
const tenantsDe = (combatants: readonly Combatant[], vehicule: Combatant, station: string, cat: Catalogue): Combatant[] =>
  exposesDuBord(combatants, vehicule, cat).filter((x) => x.station === station);
const nombreDePlaces = (vehicule: Combatant, station: string, cat: Catalogue): number =>
  ficheDeLaCoque(vehicule, cat)?.stations?.find((s) => s.station.id === station)?.count ?? Infinity;

/** La place que `c` prend à `station` à bord de `vehicule`, pour y servir `piece` si elle est dite : libre, ou `avec` l'allié
 *  qui la tient et prend la sienne ; sinon ce qui la ferme. Seuls comptent ceux qui se tiennent à bord en état ; un bord compte ses
 *  places pour la Taille Moyenne au plus ; un chargement plein le ferme (`chargeAvec`). `saut` : le Test à passer pour
 *  rejoindre ce bord (`sautVersLeBord`).
 *  EW 16 l.11-15, l.31 ; SWC 05 l.11 */
export function placeAPrendre(s: Pick<Jeu, 'possessions'>, battle: BattleState, scene: Scene | null, c: Combatant, { vehicule, station }: StationAPrendre, cat: Catalogue, piece?: ShipPoste): { refus: RaisonDuRefus } | { avec?: Combatant; saut?: Saut } {
  if ((vehicule.altitude ?? 0) < 0 && !vehicule.crewIds?.includes(c.id)) return { refus: { motif: 'coqueEnPlongee', qui: nomDe(vehicule) } }; // DPG 30 l.107
  const fiche = ficheDeLaCoque(vehicule, cat);
  const ligneDe = (id: string | undefined) => fiche?.stations?.find((s) => s.station.id === id);
  const bordDeLa = (id: string | undefined) => fiche?.bords?.find((b) => b.id === ligneDe(id)?.bord?.id);
  const inadaptee = (x: Combatant, id: string | undefined): RaisonDuRefus | null => (bordDeLa(id) && sizeGap(x.size, undefined, cat) > 0
    ? { motif: 'tropGrandPourLaPlace', qui: nomDe(x), vehicule: nomDe(vehicule) } : null);
  const refus = inadaptee(c, station.id);
  if (refus) return { refus };
  const autres = battle.combatants.filter((x) => x.id !== c.id);
  const bord = bordDeLa(station.id), tenants = tenantsDe(autres, vehicule, station.id, cat);
  if (tenants.length < nombreDePlaces(vehicule, station.id, cat)) {
    if (bord && exposesDuBord(autres, vehicule, cat).filter((x) => bordDeLa(x.station) === bord).length >= bord.places) return { refus: { motif: 'sansPlaceLibre' } };
    const charge = chargeAvec(s, battle.combatants, c, vehicule, cat);
    return charge && charge.used > charge.capacity ? { refus: { motif: 'embarquementCapacite', ...charge } } : { saut: sautVersLeBord(battle, c, vehicule, cat) };
  }
  if (shipOfCrew(battle.combatants, c.id) !== vehicule || !c.station) return { refus: { motif: 'sansPlaceLibre' } };
  const allies = tenants.filter((x) => campOf(x) === campOf(c) && (!piece || x.mannedPoste?.item.uid === piece.item.uid));
  const retenu = (x: Combatant): RaisonDuRefus | null => refusVerrouDAction(x, cat) || mountMovement(battle, x, echelleDe(scene), cat) <= 0
    ? { motif: 'allieRetenu', qui: nomDe(x) } : inadaptee(x, c.station);
  const avec = allies.find((x) => !retenu(x));
  return avec ? { avec } : { refus: (allies[0] && retenu(allies[0])) ?? { motif: 'sansPlaceLibre' } };
}

/** La pièce de `vehicule` que sert `c`. */
const saPiece = (c: Combatant, vehicule: Combatant): ShipPoste | undefined => vehicule.postes?.find((p) => p.item.uid === c.mannedPoste?.item.uid);

/** `c` lâche la pièce `poste` qu'il sert. */
function lacherLaPiece(combatants: Combatant[], c: Combatant, poste: ShipPoste | undefined, cat: Catalogue): void {
  if (!poste) return;
  leaveChef(c, poste, combatants, cat);
  recomputeLoadout(c, cat);
}

/** Une pièce que l'échange de place entre `c` et l'allié `avec` change de `servant` : celle qui nomme sa station. EW 16 l.31 */
export interface PieceEchangee { servant: Combatant; poste: ShipPoste }

/** Les pièces de `vehicule` que `c` et `avec` s'échangent avec leurs places (`placeAPrendre`). EW 16 l.31 */
export function piecesDeLEchange(vehicule: Combatant, c: Combatant, avec: Combatant): PieceEchangee[] {
  const de = (x: Combatant, servant: Combatant): PieceEchangee[] => { const poste = saPiece(x, vehicule); return poste?.station ? [{ servant, poste }] : []; };
  return [...de(avec, c), ...de(c, avec)];
}

/** `c` n'est plus à bord : il quitte l'équipage, l'altitude du véhicule, la pièce qu'il y sert, sa station et l'effet qu'elle lui donnait ; une bête
 *  sans tour propre (`sansTourPropre`) retrouve le sien à son rang d'Initiative. */
function quitterLeBord(battle: BattleState, c: Combatant, ctx: CtxDeStation): Applique {
  const { combatants } = battle;
  const vehicule = shipOfCrew(combatants, c.id);
  if (!vehicule) return [];
  lacherLaPiece(combatants, c, saPiece(c, vehicule), ctx.catalogue);
  const muette = sansTourPropre(combatants, c, ctx.catalogue);
  vehicule.crewIds = vehicule.crewIds!.filter((id) => id !== c.id);
  delete c.station;
  poserLAltitude(combatants, c, 0);
  if (muette && !sansTourPropre(combatants, c, ctx.catalogue)) {
    const actif = battle.order[battle.turn];
    if (battle.baseOrder) battle.baseOrder = insertByInitiative(battle.baseOrder, combatants, c.id);
    battle.order = insertByInitiative(battle.order, combatants, c.id);
    if (actif !== undefined) Object.assign(battle, pointeurDeplace(battle, actif, battle.order.indexOf(actif)));
  }
  return accorderLaStation(combatants, c, ctx);
}

/** `c` part pour une case hors de celle qu'il partage : à bord d'un véhicule sans ponts, il le quitte (`quitterLeBord`). */
export const emporterHorsDuBord = (battle: BattleState, c: Combatant, ctx: CtxDeStation): Applique =>
  vehiculeDeBord(battle.combatants, c, ctx.catalogue) ? quitterLeBord(battle, c, ctx) : [];

/** `c` quitte la trappe pour l'intérieur : il la referme sur qui y gisait, rentré avec lui (`maison`). EW 19 l.13-15 */
function rentrerDeLaTrappe(combatants: readonly Combatant[], c: Combatant, vehicule: Combatant, station: StationData, cat: Catalogue): void {
  const fiche = ficheDeLaCoque(vehicule, cat), vers = fiche?.stations?.find((s) => s.station.id === station.id)?.bord?.id;
  if (!fiche?.bords?.some((b) => b.trappe && b.trappe.id === c.station && b.id === vers)) return;
  for (const x of combatants) if (x.station === c.station && vehicule.crewIds?.includes(x.id) && isOutOfAction(x, cat)) x.station = station.id;
}

/** `c` prend `station` à bord de `vehicule` : il en rejoint l'équipage, l'altitude et, sur un véhicule sans ponts, sa case ; il lâche la
 *  pièce qui l'attachait à sa station, et échange de place `avec` l'allié qui la tient (`placeAPrendre`) ; les pièces de leurs places
 *  attendent leur nouveau servant (`piecesDeLEchange`). EW 16 l.31 */
export function prendreStation(battle: BattleState, scene: Scene | null, c: Combatant, { vehicule, station }: StationAPrendre, ctx: CtxDeStation, avec?: Combatant): Applique {
  const { combatants } = battle;
  const a = vehicule.crewIds?.includes(c.id) ? [] : quitterLeBord(battle, c, ctx);
  for (const x of avec ? [c, avec] : [c]) { const poste = saPiece(x, vehicule); if (poste?.station) lacherLaPiece(combatants, x, poste, ctx.catalogue); }
  if (avec) avec.station = c.station;
  rentrerDeLaTrappe(combatants, c, vehicule, station, ctx.catalogue);
  vehicule.crewIds = [...new Set([...(vehicule.crewIds ?? []), c.id])];
  c.station = station.id;
  poserLAltitude(battle.combatants, vehicule, vehicule.altitude ?? 0);
  if (vehicule.pos && vehiculeDeBord(battle.combatants, c, ctx.catalogue)) placeCombatant(c, scene, vehicule.pos, ctx.catalogue);
  for (const x of avec ? [c, avec] : [c]) a.push(...accorderLaStation(combatants, x, ctx));
  return a;
}

/** La station d'office de chaque membre en état de `equipage`, dans son ordre, à bord de l'appareil en vol `vehicule` sans
 *  ponts : la première libre et sans couvert, à qui n'y tient pas la sienne ; qui n'en trouve pas en est absent. PUR.
 *  EER 014 l.83 ; DPG 29 l.52 ; #7421 */
export function stationsDOffice(equipage: readonly Combatant[], vehicule: Combatant, cat: Catalogue): Map<string, StationData> {
  const prises = new Map<string, StationData>();
  if (!isVehicle(vehicule) || isOutOfAction(vehicule, cat) || entreeDe('vehicles', vehicule.creatureId, cat)?.ponts) return prises;
  const coque = { ...vehicule, crewIds: equipage.map((c) => c.id) };
  const ouvertes = collectionDuCatalogue('stations', cat).filter((s) => !s.cover && !s.posee && stationOuverte(coque.creatureId, hullNavalTraits(coque, cat), s.id, cat));
  for (const c of equipage) {
    if (isOutOfAction(c, cat) || stationTenue([coque, ...equipage], c, cat)) continue;
    const loges = equipage.map((x) => ({ ...x, station: prises.get(x.id)?.id ?? x.station }));
    const libre = ouvertes.find((station) => tenantsDe(loges, coque, station.id, cat).length < nombreDePlaces(coque, station.id, cat));
    if (libre) prises.set(c.id, libre);
  }
  return prises;
}

/** Chaque équipier à pied de l'appareil en vol `vehicule` y prend sa station d'office (`stationsDOffice`). DPG 29 l.52 ; #7421 */
export function logerLEquipageEnVol(battle: BattleState, scene: Scene | null, vehicule: Combatant, ctx: CtxDeStation): Applique {
  if (!vehicule.altitude) return [];
  const equipage = (vehicule.crewIds ?? []).flatMap((id) => inBattleId(battle, id) ?? []).filter((c) => c.pos && !c.mountId && !c.riderId && campOf(c) === campOf(vehicule));
  const offices = stationsDOffice(equipage, vehicule, ctx.catalogue);
  return equipage.flatMap((c) => {
    const station = offices.get(c.id);
    return station ? prendreStation(battle, scene, c, { vehicule, station }, ctx) : [];
  });
}

/** `c` descend de son véhicule (`vehiculeDeBord`) sur la case libre la plus proche ; `null` sans véhicule ni case, ou
 *  d'un véhicule en vol (`Combatant.altitude`). */
export function descendreDuBord(battle: BattleState, scene: Scene, c: Combatant, ctx: CtxDeStation): Applique | null {
  const vehicule = vehiculeDeBord(battle.combatants, c, ctx.catalogue);
  const libre = vehicule && !vehicule.altitude && nearestFreeFoot(battle, scene, vehicule, c);
  if (!libre) return null;
  const a = quitterLeBord(battle, c, ctx);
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
