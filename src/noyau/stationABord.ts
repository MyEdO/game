/**
 * Tenir une station à bord d'un véhicule en combat : qui peut en prendre une, l'effet qu'elle pose, la prise et la
 * descente. `crewIds` de la coque dit qui est à bord, `Combatant.station` où il s'y tient. #7491
 */
import { collectionDuCatalogue, entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import type { StationData } from '../data';
import { isOutOfAction, refusVerrouDAction, removeActiveEffects } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import type { RaisonDuRefus } from '../engine/journal';
import { recomputeLoadout } from '../engine/items';
import { hullNavalTraits } from '../engine/navalTraits';
import { nomDe } from '../engine/nom';
import { applyOps, type OpsCtx } from '../engine/ops';
import { isVehicle, seDeplace } from '../engine/coque';
import { rangeesDeRegle } from '../engine/reglesChiffrees';
import { campOf } from '../engine/relations';
import type { TestDe } from '../engine/ruleRefs';
import { exposedCrew, stationOuverte } from '../engine/shipCritical';
import { sizeGap } from '../engine/size';
import type { Combatant, ShipPoste } from '../engine/types';
import { echelleDe } from '../geometry/grid';
import { pointeurDeplace, type BattleState } from './etat';
import { distanceDeContact } from './monde/footprint';
import type { Scene } from './monde/scene';
import { leaveChef, serveAtPoste, shipOfCrew, stationTenue, vehiculeDeBord } from './monde/shipPostes';
import { placeCombatant } from './monde/spawn';
import { insertByInitiative, mountMovement, nearestFreeFoot, sansTourPropre } from './mount';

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
 *  touche, sauf celle qu'il tient, les stations `posee` et celle d'une pièce, qui se prend en la servant ; aucune pour qui en tient une. */
export function stationsAPrendre(battle: Pick<BattleState, 'combatants'>, scene: Scene | null, c: Combatant, cat: Catalogue): StationAPrendre[] {
  if (isVehicle(c) || c.mountId || c.riderId || !c.pos || stationTenue(battle.combatants, c, cat)?.posee) return [];
  const sien = shipOfCrew(battle.combatants, c.id), corps = vehiculeDeBord(battle.combatants, c, cat) ?? c;
  return battle.combatants
    .filter((v) => isVehicle(v) && campOf(v) === campOf(c) && !isOutOfAction(v, cat) && (v === sien || distanceDeContact(scene, corps, v, cat) <= 1))
    .flatMap((vehicule) => collectionDuCatalogue('stations', cat)
      .filter((s) => !s.posee && !vehicule.postes?.some((p) => p.station?.id === s.id) && stationOuverte(vehicule.creatureId, hullNavalTraits(vehicule, cat), s.id, cat) && !(vehicule === sien && c.station === s.id))
      .map((station) => ({ vehicule, station })));
}

/** Le Test que `c` passe pour sauter à bord de `vehicule` (règle `sauter-en-marche`) : aucun à l'arrêt ou depuis son bord ;
 *  à la même allure quand le véhicule qu'il quitte tient la même bande de `conduite-de-coque` (`maison`). EDOC 07 l.328-330 */
function sautVers(combatants: readonly Combatant[], c: Combatant, vehicule: Combatant, cat: Catalogue): TestDe<'sauter-en-marche'> | undefined {
  if (!seDeplace(vehicule) || vehicule.crewIds?.includes(c.id)) return undefined;
  const bande = (v: Combatant | undefined) => rangeesDeRegle('conduite-de-coque', cat).filter(({ seuil }) => (seuil ?? 0) <= (v?.conduite?.allure ?? 0)).length;
  return bande(vehiculeDeBord(combatants, c, cat)) === bande(vehicule) ? 'meme-allure' : 'allure-differente';
}

/** La place que `c` prend à `station` à bord de `vehicule`, pour y servir `piece` si elle est dite : libre, ou `avec` l'allié
 *  qui la tient et prend la sienne ; sinon ce qui la ferme. Seuls comptent ceux qui se tiennent à bord en état ; un bord compte ses
 *  places pour la Taille Moyenne au plus. `saut` : le Test à passer pour rejoindre un véhicule en marche (`sautVers`).
 *  EW 16 l.11-15, l.31 */
export function placeAPrendre(battle: BattleState, scene: Scene | null, c: Combatant, { vehicule, station }: StationAPrendre, cat: Catalogue, piece?: ShipPoste): { refus: RaisonDuRefus } | { avec?: Combatant; saut?: TestDe<'sauter-en-marche'> } {
  const fiche = entreeDe('vehicles', vehicule.creatureId, cat);
  const ligneDe = (id: string | undefined) => fiche?.stations?.find((s) => s.station.id === id);
  const bordDeLa = (id: string | undefined) => fiche?.bords?.find((b) => b.id === ligneDe(id)?.bord?.id);
  const inadaptee = (x: Combatant, id: string | undefined): RaisonDuRefus | null => (bordDeLa(id) && sizeGap(x.size, undefined, cat) > 0
    ? { motif: 'tropGrandPourLaPlace', qui: nomDe(x), vehicule: nomDe(vehicule) } : null);
  const refus = inadaptee(c, station.id);
  if (refus) return { refus };
  const autres = exposedCrew(battle.combatants.filter((x) => x.id !== c.id && vehicule.crewIds?.includes(x.id) && !isOutOfAction(x, cat)));
  const [ligne, bord] = [ligneDe(station.id), bordDeLa(station.id)];
  const tenants = autres.filter((x) => x.station === station.id);
  if (tenants.length < (ligne?.nombre ?? Infinity)) return bord && autres.filter((x) => bordDeLa(x.station) === bord).length >= bord.places ? { refus: { motif: 'sansPlaceLibre' } } : { saut: sautVers(battle.combatants, c, vehicule, cat) };
  if (shipOfCrew(battle.combatants, c.id) !== vehicule || !c.station) return { refus: { motif: 'sansPlaceLibre' } };
  const allies = tenants.filter((x) => campOf(x) === campOf(c) && (!piece || x.mannedPoste?.item.uid === piece.item.uid));
  const retenu = (x: Combatant): RaisonDuRefus | null => refusVerrouDAction(x, cat) || mountMovement(battle, x, echelleDe(scene), cat) <= 0
    ? { motif: 'allieRetenu', qui: nomDe(x) } : inadaptee(x, c.station);
  const avec = allies.find((x) => !retenu(x));
  return avec ? { avec } : { refus: (allies[0] && retenu(allies[0])) ?? { motif: 'sansPlaceLibre' } };
}

/** `c` lâche la pièce de `vehicule` qu'il sert, `stationnee` : seulement si elle nomme sa `station` ; la rend. */
function lacherSaPiece(combatants: Combatant[], c: Combatant, vehicule: Combatant, stationnee: boolean, cat: Catalogue): ShipPoste | undefined {
  const poste = vehicule.postes?.find((p) => p.item.uid === c.mannedPoste?.item.uid);
  if (!poste || (stationnee && !poste.station)) return undefined;
  leaveChef(c, poste, combatants, cat);
  recomputeLoadout(c, cat);
  return poste;
}

/** `c` n'est plus à bord : il quitte l'équipage, la pièce qu'il y sert, sa station et l'effet qu'elle lui donnait ; une bête
 *  sans tour propre (`sansTourPropre`) retrouve le sien à son rang d'Initiative. */
function quitterLeBord(battle: BattleState, c: Combatant, ctx: CtxDeStation): Applique {
  const { combatants } = battle;
  const vehicule = shipOfCrew(combatants, c.id);
  if (!vehicule) return [];
  lacherSaPiece(combatants, c, vehicule, false, ctx.catalogue);
  const muette = sansTourPropre(combatants, c, ctx.catalogue);
  vehicule.crewIds = vehicule.crewIds!.filter((id) => id !== c.id);
  delete c.station;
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

/** `c` prend `station` à bord de `vehicule` : il en rejoint l'équipage et, sur un véhicule sans ponts, sa case ; il lâche la
 *  pièce qui l'attachait à sa station, et l'échange, station et pièce, `avec` l'allié qui tient la place (`placeAPrendre`).
 *  EW 16 l.31 */
export function prendreStation(battle: BattleState, scene: Scene | null, c: Combatant, { vehicule, station }: StationAPrendre, ctx: CtxDeStation, avec?: Combatant): Applique {
  const { combatants } = battle;
  const a = vehicule.crewIds?.includes(c.id) ? [] : quitterLeBord(battle, c, ctx);
  const [sienne, autre] = [c, avec].map((x) => x && lacherSaPiece(combatants, x, vehicule, true, ctx.catalogue));
  if (avec) avec.station = c.station;
  for (const [x, piece] of [[avec, sienne], [avec && c, autre]] as const) if (x && piece) serveAtPoste(x, piece, combatants, ctx.catalogue);
  vehicule.crewIds = [...new Set([...(vehicule.crewIds ?? []), c.id])];
  c.station = station.id;
  if (vehicule.pos && vehiculeDeBord(battle.combatants, c, ctx.catalogue)) placeCombatant(c, scene, vehicule.pos, ctx.catalogue);
  for (const x of avec ? [c, avec] : [c]) a.push(...accorderLaStation(combatants, x, ctx));
  return a;
}

/** `c` descend de son véhicule (`vehiculeDeBord`) sur la case libre la plus proche ; `null` sans véhicule ni case. */
export function descendreDuBord(battle: BattleState, scene: Scene, c: Combatant, ctx: CtxDeStation): Applique | null {
  const vehicule = vehiculeDeBord(battle.combatants, c, ctx.catalogue);
  const libre = vehicule && nearestFreeFoot(battle, scene, vehicule, c);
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
