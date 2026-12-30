/**
 * POSTES D'ARTILLERIE d'un navire, leur placement et leur répartition (MDG 56 l.162-170, MDG 57 l.63-70), et la
 * translation de la formation à bord (`translaterFormation`, #6523), et la recharge d'une arme, pièce servie comprise
 * (`rechargeDuTour`, `armeDeLaRecharge`, `dechargerApresUsage`). Le côté de montage est un `FireArc` (`fireArc.ts`).
 */
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { StationData } from '../../data';
import { entreeDe, type Catalogue } from '../../data/schemas/catalogue/catalogue';
import { inFireArc } from './fireArc';
import { auService, mannedPosteWeapon } from '../../engine/items/postes';
import { loadWeapon, loadedAmmo, munitionQuiManque, selectedAmmo, unloadWeapon, weaponWithAmmo } from '../../engine/items/munitions';
import { lacherLArme } from '../../engine/items/lacher';
import { type TrappingResolver } from '../../data/schemas/trappings.types';
import { hasWeaponGroupSkill, tirInterdit } from '../../engine/modeDeCombat';
import { defenseDuVehicule, isVehicle, procedureDeLaVoie, voieDePlongee, voieEnVigueur } from '../../engine/coque';
import { tireSousLEau } from '../../engine/weaponGroup';
import { couvertDuPoste, ficheDeLaCoque, hullNavalTraits, navalDeckCover } from '../../engine/navalTraits';
import { couvertLePlusProtecteur } from '../../engine/cover';
import { isInanimate } from '../../engine/structures';
import { couvertDuCoup, couvertDuTir, derriereDesVolets } from './lineOfSight';
import type { VueDUnPoint } from './regard';
import { peutTenter } from '../../engine/skills';
import { estUnAeronef } from '../../engine/airNavigation';
import { exposedCrew, stationOuverte, tireLaCoque } from '../../engine/shipCritical';
import type { Applique } from '../../engine/faits';
import { direLElan, perdreLElanDePoste } from '../../engine/elan';
import { canTakeAction, cannotDefend, sansCouvertDeStructure } from '../../engine/porteeDUnTest';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { hasCondition } from '../../engine/conditions';
import { aRecharger, loadRegister, weaponLoaded } from '../../engine/weaponLoad';
import { actionsDeRecharge } from '../../engine/combatFeatures/dispatch';
import { indiceDeRecharge } from '../../engine/crewedWeapon';
import {
  magazineSize,
  qualiteACapacite,
  resolveQualities,
} from '../../engine/qualities/dispatch';
import { equipeDeLaPiece, serviceDeLaPiece } from '../../engine/warMachineCrew';
import { auContact, type Corps, distanceDeContact, EN_DECA_M, footprintN, footprintTiles, porteParLaScene, rayonDuCorps } from './footprint';
import { espaceDeLaScene } from './espaceDeLaScene';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { distanceEntre, porteeEnCases } from '../../engine/grid';
import { rotateDir8, DIR8_DELTA, DIR8_ORDER, DELTA_DIR8, type Dir8 } from '../../geometry/dir8';
import { dansLaZoneJouable, isMerScene, isWalkable, tileAt, type Scene } from './scene';
import { footFits, pointDeCase, tileKey } from './path';
import { estAbsent, terrainDeCoque } from './terrain';
import { casesTenues, corpsEnPlace, findFreeTile } from './combatGeometry';
import { placeCombatant, placerLeCouple } from './spawn';
import { provenanceDesNavires } from '../planDeNavire';
import { estDansLEau, requiredTerrains } from '../../engine/ops/passifs';
import { campOf, effectivelyHostile } from '../../engine/relations';
import type { BattleState } from '../etatDeBataille';
import type { CarteDeCases } from '../translationDeLaScene';
import { bus, EVT } from '../bus';
import type { LaissezPasser } from '../../engine/actesReconnus';
import type {
  Combatant,
  ItemInstance,
  ShipPoste,
  FireArc,
  Weapon,
  ContexteDeTest,
  CoverClass,
} from '../../engine/types';
import { corpsEntraines, inBattleId } from './combatants';


type Pt = { x: number; y: number };

/** Le poids (Enc) d'une pièce montée sur un bord donné — entrée du calcul de pénalité de répartition. */
export interface MountWeight {
  side: FireArc;
  weight: number;
}

/** Pénalité de placement appliquée au navire (M, Man, et DR aux Tests de Navigation). */
export interface PlacementPenalty {
  m: number;
  man: number;
  navDR: number;
}

/**
 * Pénalité de PLACEMENT des pièces (MDG 57 l.67-68 / VO l.315-317). Si le poids (Enc) des pièces sur
 * UN seul « facing » (proue/poupe/bâbord/tribord) dépasse 25 % de la Contenance → −1 M / −1 Man / −1 DR aux
 * Tests de Navigation ; >50 % → −2. Seuil STRICT ; la pénalité est le PIRE palier atteint par un seul bord
 * (non cumulatif entre les bords). PUR — `capacity` = `ship.capacity` (Contenance, déjà en donnée). */
export function placementPenalty(mounts: MountWeight[], capacity: number): PlacementPenalty {
  const bySide = new Map<FireArc, number>();
  for (const m of mounts) bySide.set(m.side, (bySide.get(m.side) ?? 0) + m.weight);
  const maxSide = Math.max(0, ...bySide.values());
  if (maxSide > capacity * 0.5) return { m: -2, man: -2, navDR: -2 };
  if (maxSide > capacity * 0.25) return { m: -1, man: -1, navDR: -1 };
  return { m: 0, man: 0, navDR: 0 };
}

/** Les terrains où le véhicule `vehiculeId` passe sous la surface : celui de sa voie de plongée, et la coque d'un navire posée
 *  dessus. DPG 30 l.107 */
export function eauxDeLaPlongee(vehiculeId: string | undefined, cat: Catalogue): ReadonlySet<string> {
  const terrain = entreeDe('voiesDeDeplacement', voieDePlongee(vehiculeId, cat), cat)?.terrain?.id;
  return new Set(terrain ? [terrain, terrainDeCoque(cat)] : []);
}

type TranslationDeFormation = { mobile: Combatant; depart: NonNullable<Combatant['pos']>; arrivee: ReturnType<typeof pointDeCase> };

/** La formation des combattants `ids` de `combatants` portée d'un bloc par une application de cases, ou `null` si une
 *  arrivée est interdite : hors de la zone jouable de `scene`, sur une case absente ou tenue par un autre ; au déplacement
 *  libre, là où son corps ne tient pas à l'écart des autres (`MarcheDansLEspace.tient`). En vol, elle survole terrain, bâti
 *  et corps d'une autre altitude (LDB 85 l.437) ; sous la surface, elle passe sous eux là où il y a de l'eau (`eauxDeLaPlongee`). Chacun
 *  arrive au coin nord-ouest de ses cases portées, un cavalier sur sa monture (`mountId`) ; un corps que la scène
 *  porte (`porteParLaScene`) ne se porte pas. ADE II 29 l.149 ; MDG 59-70. */
export function planifierTranslationFormation(combatants: Combatant[], scene: Scene | null | undefined, ids: Iterable<string>): (carte: CarteDeCases) => TranslationDeFormation[] | null {
  // Les corps qu'un mobile emmène partent avec lui (`corpsEntraines`). LDB 14 l.177 ; VDM 27 l.65
  const corps = [...new Set(ids)].flatMap((id) => {
    const c = combatants.find((x) => x.id === id);
    return c ? corpsEntraines({ combatants }, c) : [];
  });
  const mobiles = [...new Set(corps)]
    .filter((c): c is Combatant & { pos: NonNullable<Combatant['pos']> } => !!c?.pos);
  const parId = new Set(mobiles.map((m) => m.id));
  const altitude = mobiles[0]?.altitude ?? 0;
  const autre = (c: Combatant) => !parId.has(c.id);
  const prises = casesTenues(combatants, altitude, autre);
  const autres = scene?.deplacement === 'libre' ? corpsEnPlace(scene, combatants, altitude, autre, catalogueDuProcessus()) : [];
  const eaux = eauxDeLaPlongee(mobiles.find((m) => isVehicle(m))?.creatureId, catalogueDuProcessus());
  const eauSous = (s: Scene, x: number, y: number) => eaux.has(tileAt(s, x, y, 0));
  const caseValide = (x: number, y: number, z: number) => {
    if (prises.has(tileKey(x, y, z))) return false;
    if (!scene) return true;
    return dansLaZoneJouable(scene, x, y) && (altitude < 0 ? eauSous(scene, x, y) : altitude > 0 || !estAbsent(tileAt(scene, x, y, z)));
  };
  return (carte) => {
    if (mobiles.some((mobile) => porteParLaScene(mobile))) return null; // `placeCombatant` ne les déplace pas
    const arriveeDe = (mobile: (typeof mobiles)[number]) => {
      const cases = footprintTiles(mobile.pos, footprintN(mobile)).map(carte);
      return pointDeCase(Math.min(...cases.map((c) => c.x)), Math.min(...cases.map((c) => c.y)), mobile.pos.z ?? 0);
    };
    const translation = mobiles.map((mobile) => {
      const monture = mobile.mountId ? mobiles.find((m) => m.id === mobile.mountId) : undefined;
      return { mobile, depart: { ...mobile.pos }, arrivee: arriveeDe(monture ?? mobile) };
    });
    const tientLibre = (libre: Scene, mobile: Combatant, arrivee: Pt) => {
      const mpt = sceneMetresPerTile(libre), rayonM = rayonDuCorps(mobile, mpt);
      return altitude !== 0
        ? dansLaZoneJouable(libre, arrivee.x, arrivee.y) && (altitude > 0 || footprintTiles(arrivee, footprintN(mobile)).every(({ x, y }) => eauSous(libre, Math.floor(x), Math.floor(y)))) && autres.every(({ p, rayonM: r }) => distanceEntre(echelleDe(libre), arrivee, p) * mpt >= rayonM + r - EN_DECA_M)
        : espaceDeLaScene(libre).pour(rayonM).tient(arrivee, autres);
    };
    return translation.every(({ mobile, arrivee }) => scene?.deplacement === 'libre'
      ? tientLibre(scene, mobile, arrivee)
      : footprintTiles(arrivee, footprintN(mobile)).every(({ x, y }) => caseValide(x, y, arrivee.z ?? 0)),
    ) ? translation : null;
  };
}

/** Porte la formation des combattants `ids` par `carte` dans `scene` (`planifierTranslationFormation`), ou rend null
 *  si une arrivée est interdite. */
export function translaterFormation(combatants: Combatant[], scene: Scene | null | undefined, ids: Iterable<string>, carte: CarteDeCases): { mobile: Combatant; depart: NonNullable<Combatant['pos']> }[] | null {
  const translation = planifierTranslationFormation(combatants, scene, ids)(carte);
  return translation?.map(({ mobile, depart, arrivee }) => {
    placeCombatant(mobile, scene, arrivee);
    return { mobile, depart };
  }) ?? null;
}

/** Émet le parcours (`ANIM_MOVE`) de chaque mobile de la formation `deplaces` (`translaterFormation`), de sa case de
 *  départ à sa case posée, chacun autre que `porteur` emporté par lui (`emportePar`). */
export function emettreLaFormation(deplaces: readonly { mobile: Combatant; depart: NonNullable<Combatant['pos']> }[], porteur: string): void {
  for (const { mobile, depart } of deplaces) {
    bus.emit(EVT.ANIM_MOVE, { id: mobile.id, path: [depart, { ...mobile.pos! }], ...(mobile.id === porteur ? {} : { emportePar: porteur }) });
  }
}

/** Le Combattant-coque dont l'équipage (`crewIds`) inclut `crewId`, parmi `combatants` — le SUPPORT naval du
 *  servant. Quel que soit son camp. PUR. */
export function shipOfCrew<C extends Pick<Combatant, 'crewIds'>>(combatants: readonly C[], crewId: string): C | undefined {
  return combatants.find((c) => c.crewIds?.includes(crewId));
}

/** Pose `vehicule` et tout son équipage (`crewIds`), station tenue ou non, à `pieds` du sol, 0 au sol, négatif sous la surface : la seule écriture
 *  de `Combatant.altitude` en combat. */
export function poserLAltitude(combatants: readonly Combatant[], vehicule: Combatant, pieds: number): void {
  for (const c of [vehicule, ...combatants.filter((x) => vehicule.crewIds?.includes(x.id))]) {
    if (pieds) c.altitude = pieds;
    else delete c.altitude;
  }
}

/** Le contexte d'un Test de `de` envers `vers` : `contexte` quand la même coque de `combatants` les porte, sinon aucun.
 *  MDG 41 l.89, l.101 */
export function contexteDeBord(combatants: Combatant[], de: string, vers: string, contexte: 'equipage' | 'apaiserLEquipage'): { contexte?: ContexteDeTest } {
  const coque = shipOfCrew(combatants, de);
  return coque?.crewIds?.includes(vers) ? { contexte } : {};
}

/** Ce qu'un corps, combattant ou personnage de scène, dit de son bord. */
type CorpsABord = Pick<Combatant, 'id' | 'crewIds' | 'station' | 'creatureId' | 'upgrades'>;

/** La station que `c` tient parmi `combatants` : la sienne, si le véhicule à bord duquel il est (`shipOfCrew`) l'ouvre
 *  (`stationOuverte`), et ce que ses Améliorations y donnent (`naval-traits.json › servants`). #7491 ; EW 20 l.76 */
export function stationTenue(combatants: readonly CorpsABord[], c: CorpsABord, cat: Catalogue = catalogueDuProcessus()): StationData | undefined {
  if (!c.station) return undefined;
  const bord = shipOfCrew(combatants, c.id);
  const traits = bord && hullNavalTraits(bord, cat);
  const station = bord && stationOuverte(bord.creatureId, traits, c.station, cat) ? entreeDe('stations', c.station, cat) : undefined;
  const dons = (station && traits ? traits : []).flatMap(({ id }) => { const { servants } = entreeDe('navalTraits', id, cat) ?? {}; return servants?.station.id === c.station ? servants?.passive ?? [] : []; });
  return station && dons.length ? { ...station, passive: [...(station.passive ?? []), ...dons] } : station;
}

/** Le véhicule sans ponts à bord duquel `c` tient une station (`stationTenue`) : il porte `c`, qui partage sa case ; jamais un
 *  navire pour qui le tire (`tireLaCoque`), à l'eau devant lui. #7491 ; TOS 24 l.9 */
export function vehiculeDeBord<C extends CorpsABord>(combatants: readonly C[], c: CorpsABord, cat: Catalogue = catalogueDuProcessus()): C | undefined {
  if (!stationTenue(combatants, c, cat)) return undefined;
  const bord = shipOfCrew(combatants, c.id);
  const vehicule = bord && entreeDe('vehicles', bord.creatureId, cat);
  return bord && !vehicule?.ponts && !(vehicule?.ship && tireLaCoque(c, cat)) ? bord : undefined;
}

/** Le véhicule de `c` parmi `combatants` (`vehiculeDeBord`), ou `c` s'il en est un, `corps` : tous ceux qui y tiennent une station, `c` compris,
 *  `betes` : ceux d'entre eux qui le tirent (`tireLaCoque`), et `gens` : les autres, sauf qui l'aborde. SWC 05 l.107, l.131-134 */
export function bordDe(combatants: readonly Combatant[], c: Combatant, cat: Catalogue): { vehicule: Combatant; corps: Combatant[]; gens: Combatant[]; betes: Combatant[] } | undefined {
  const vehicule = isVehicle(c) ? c : vehiculeDeBord(combatants, c, cat);
  const corps = vehicule && combatants.filter((x) => vehiculeDeBord(combatants, x, cat)?.id === vehicule.id);
  return corps && { vehicule, corps, gens: corps.filter((x) => !tireLaCoque(x, cat) && !effectivelyHostile(x, vehicule)), betes: corps.filter((x) => tireLaCoque(x, cat)) };
}

/** Qui tient en état, à bord de `vehicule`, la station d'où il se défend (`defenseDuVehicule`). EW 19 l.116 */
export function quiConduit(combatants: readonly Combatant[], vehicule: Combatant, cat: Catalogue): Combatant | undefined {
  const station = defenseDuVehicule(vehicule, cat)?.station.id;
  return station && combatants.find((c) => c.station === station && vehiculeDeBord(combatants, c, cat)?.id === vehicule.id && !isOutOfAction(c, cat) && !cannotDefend(c, cat));
}

/** Le véhicule de `c` parmi `combatants`, et son bord fermé (`vehicles.json › bords`) quand la station qu'il y tient y est ;
 *  aucun sous l'État qui l'ouvre (`ouvertPar`). EW 19 l.131 */
function bordFermeDe(combatants: readonly Combatant[], c: Combatant, cat: Catalogue): { vehicule: Combatant; bord: string } | undefined {
  const station = stationTenue(combatants, c, cat);
  const vehicule = station && shipOfCrew(combatants, c.id);
  const fiche = ficheDeLaCoque(vehicule, cat);
  const id = fiche?.stations?.find((s) => s.station.id === station!.id)?.bord?.id;
  const bord = fiche?.bords?.find((b) => b.id === id);
  return vehicule && bord?.closed && !(bord.ouvertPar && hasCondition(vehicule, bord.ouvertPar.id, cat)) ? { vehicule, bord: bord.id } : undefined;
}

/** Le bord fermé de `c` (`bordFermeDe`) s'ouvre-t-il à `autre`, monté sur le même véhicule ? Par la trappe, tant que qui s'y tenait y gît
 *  hors de combat et que nul ne l'a relevé. EW 19 l.13 */
function trappeOuverte(combatants: readonly Combatant[], c: Combatant, autre: Combatant, cat: Catalogue): boolean {
  const chez = bordFermeDe(combatants, c, cat);
  if (!chez || vehiculeDeBord(combatants, autre, cat)?.id !== chez.vehicule.id) return false;
  const trappe = ficheDeLaCoque(chez.vehicule, cat)!.bords!.find((b) => b.id === chez.bord)!.trappe?.id;
  const gardes = combatants.filter((x) => trappe !== undefined && x.station === trappe && chez.vehicule.crewIds?.includes(x.id));
  return gardes.length > 0 && gardes.every((x) => isOutOfAction(x, cat));
}

/** Le véhicule en plongée que l'eau sépare de `auteur` ou de `cible` parmi `combatants`, `undefined` quand rien ne les sépare : nul n'est
 *  sous la surface, ils sont du même bord, ou `auteur` atteint la coque sous l'eau, d'une pièce qui y tire (`tireSousLEau`) ou parce
 *  qu'il y vit (`estDansLEau`). Qui est à bord d'une coque en plongée n'est atteint que de son bord ; qui vole, jamais au travers
 *  de l'eau. DPG 30 l.107, l.115 */
function eauQuiSepare(combatants: readonly Combatant[], auteur: Combatant | undefined, cible: Combatant, cat: Catalogue, arme: string | undefined): Combatant | undefined {
  const coqueDe = (c: Combatant) => (isVehicle(c) ? c : shipOfCrew(combatants, c.id));
  const chez = auteur && coqueDe(auteur), chezLaCible = coqueDe(cible);
  const plongee = [cible, auteur].find((c) => (c?.altitude ?? 0) < 0);
  if (!plongee || (chez && chez === chezLaCible)) return undefined;
  const coque = plongee === cible ? chezLaCible : chez;
  if (!isVehicle(cible) && plongee === cible) return coque;
  if (auteur && Math.max(auteur.altitude ?? 0, cible.altitude ?? 0) <= 0) {
    const piece = arme === undefined ? undefined : posteDeLaBataille(arme, combatants)?.poste.item;
    if ((piece && tireSousLEau(piece, cat)) || estDansLEau(auteur, cat)) return undefined;
  }
  return coque;
}

/** `c` est-il dans l'eau : une coque sur une voie d'eau, ou qui y vit (`estDansLEau`), et ne vole pas. DPG 30 l.151 */
const estALEau = (c: Combatant, cat: Catalogue): boolean =>
  (c.altitude ?? 0) <= 0 && (isVehicle(c) ? ['fleuve', 'mer', 'plongee'].includes(procedureDeLaVoie(voieEnVigueur(c, undefined, cat), cat)) : estDansLEau(c, cat));

/** La pièce d'uid `arme` tire-t-elle une munition sous la flottaison (`sousLaFlottaison`), hors de l'eau où elle court ? DPG 30 l.151 */
function munitionSansEau(combatants: readonly Combatant[], arme: string | undefined, cible: Combatant, cat: Catalogue): boolean {
  const { porteur, poste } = (arme !== undefined && posteDeLaBataille(arme, combatants)) || {};
  const flottante = (id: string | undefined): boolean => !!entreeDe('trappings', id, cat)?.sousLaFlottaison;
  if (!porteur || !poste || !entreeDe('siegeEngines', poste.item.trappingId, cat)?.munitions?.some(flottante) || estALEau(cible, cat)) return false;
  const piece = mannedPosteWeapon(porteur, poste, cat);
  return !!piece && flottante(loadedAmmo((id) => entreeDe('trappings', id, cat), { ...porteur, mannedPoste: poste }, piece, cat)?.trappingId);
}

/** Ce qui sépare `auteur` et `cible` (`bordQuiSepare`), au motif du refus que le joueur lit ; `undefined` quand rien ne les sépare. */
export function motifDeSeparation(combatants: readonly Combatant[], auteur: Combatant | undefined, cible: Combatant, cat: Catalogue, arme?: string): 'enPlongee' | 'cibleHorsDeLEau' | 'bordFerme' | undefined {
  return munitionSansEau(combatants, arme, cible, cat) ? 'cibleHorsDeLEau' : eauQuiSepare(combatants, auteur, cible, cat, arme) ? 'enPlongee' : bordQuiSepare(combatants, auteur, cible, cat, arme) ? 'bordFerme' : undefined;
}

/** Le véhicule dont l'eau (`eauQuiSepare`) ou un bord fermé (`bordFermeDe`) sépare `auteur` et `cible` parmi `combatants`, `undefined` quand rien ne les
 *  sépare : ils y sont ensemble, sa trappe est ouverte (`trappeOuverte`), l'un est ce véhicule même, ou `auteur` tire dehors de l'arme `arme` de la pièce qu'il sert.
 *  `auteur` absent : dehors. EW 16 l.11-15 ; EW 19 l.11-15 */
export function bordQuiSepare(combatants: readonly Combatant[], auteur: Combatant | undefined, cible: Combatant, cat: Catalogue, arme?: string): Combatant | undefined {
  const eau = eauQuiSepare(combatants, auteur, cible, cat, arme);
  if (eau) return eau;
  const chezLAuteur = auteur && bordFermeDe(combatants, auteur, cat);
  const chezLaCible = bordFermeDe(combatants, cible, cat);
  if (auteur && (trappeOuverte(combatants, cible, auteur, cat) || trappeOuverte(combatants, auteur, cible, cat))) return undefined;
  if (chezLaCible) return chezLaCible.vehicule.id === auteur?.id || (chezLAuteur?.vehicule.id === chezLaCible.vehicule.id && chezLAuteur.bord === chezLaCible.bord) ? undefined : chezLaCible.vehicule;
  return !chezLAuteur || chezLAuteur.vehicule.id === cible.id || (arme !== undefined && auteur!.mannedPoste?.item.uid === arme) ? undefined : chezLAuteur.vehicule;
}

/** Le bord où `c` se tient sur `vehicule`, par sa station. EW 16 l.11-15 */
export const bordTenu = (vehicule: Combatant, c: Combatant, cat: Catalogue): string | undefined =>
  ficheDeLaCoque(vehicule, cat)?.stations?.find((s) => s.station.id === c.station)?.bord?.id;

/** Le couvert que les Améliorations d'un véhicule donnent au seul bord où `cible` s'y tient (`naval-traits.json › bordCouvert`), contre `auteur` venu
 *  d'ailleurs. EW 20 l.54, l.58 */
export function couvertDuBord(combatants: readonly Combatant[], auteur: Combatant, cible: Combatant, cat: Catalogue): CoverClass {
  const vehicule = vehiculeDeBord(combatants, cible, cat);
  const bord = vehicule && vehiculeDeBord(combatants, auteur, cat)?.id !== vehicule.id ? bordTenu(vehicule, cible, cat) : undefined;
  return vehicule && bord !== undefined ? navalDeckCover(hullNavalTraits(vehicule, cat), cat, bord) : 'none';
}

/** Les créatures en état à `radiusM` mètres au plus du véhicule d'`auteur`, ceux qu'il porte compris, sauf ceux du bord d'`auteur`, ou, sous
 *  `horsDuBord`, tous ceux qu'il porte. EW 20 l.66, l.76 */
export function autourDuVehicule(
  scene: Scene | null, combatants: readonly Combatant[], auteur: Combatant, { radiusM, horsDuBord }: { radiusM: number; horsDuBord?: true }, cat: Catalogue,
): Combatant[] {
  const vehicule = vehiculeDeBord(combatants, auteur, cat);
  if (!scene || !vehicule?.pos) return [];
  const chez = bordTenu(vehicule, auteur, cat), rayon = porteeEnCases(radiusM, echelleDe(scene));
  return combatants.filter((c) => {
    if (!c.pos || isInanimate(c) || isOutOfAction(c, cat)) return false;
    const aBord = vehiculeDeBord(combatants, c, cat)?.id === vehicule.id;
    return aBord ? !horsDuBord && bordTenu(vehicule, c, cat) !== chez : (c.altitude ?? 0) === (vehicule.altitude ?? 0) && distanceDeContact(scene, vehicule, c, cat) <= rayon;
  });
}

/** `c` est-il un PASSAGER au combat — un membre d'ÉQUIPAGE d'une coque présente, à l'échelle MER ? Le NAVIRE agit
 *  alors en UNITÉ : « la performance des Personnages représente celle de tout l'équipage » (MDG 72 l.34) →
 *  l'équipage n'a pas de slot d'initiative. Le passager RESTE dans `battle.combatants` (cible d'Éclats / Critiques
 *  d'équipage, futur combattant de Pont à l'abordage) ; seul son SLOT d'`order` est retiré. Qui tire la coque
 *  (`tireLaCoque`) n'est pas à son bord : il garde le sien. TOS 24 l.9. PUR.
 *
 *  NE COUVRE PAS les MONTURES : RAW « Combat monté » (LDB 14 l.180) — « une monture sans le Trait Nerveux est un
 *  autre combattant à part entière, et peut effectuer sa propre Action » → une monture GARDE son tour. (La désynchro
 *  monture/cavalier est un bug de SYNCHRO DE POSITION — le cavalier utilise le Mouvement de sa monture, l.177 —, pas
 *  un bug de tour : à corriger côté mouvement, pas ici.) */
export function isPassengerInBattle(c: Combatant, combatants: Combatant[], merScale: boolean, cat: Catalogue = catalogueDuProcessus()): boolean {
  return merScale && !tireLaCoque(c, cat) && !!shipOfCrew(combatants, c.id);
}

/** Nombre de servants EFFECTIFS qui tiennent le poste que `chef` sert, parmi `combatants` — entrée de
 *  `crewedFireWeapon` (sous-effectif d'une Arme d'équipe, AA 79 l.9-18). Comptent les servants à la fois APTES
 *  (vivants + conscients, via `exposedCrew`) ET possédant la Projectiles APPROPRIÉE au Groupe de l'engin
 *  (AA 79 l.5 : « Compétence Projectiles appropriée » ; Ingénierie qualifie pour la Poudre noire, AA 78 l.13 ; un
 *  servant à Arc ne compte PAS pour une baliste, Exemple 1 AA 79 l.26). Le Groupe est porté EN DONNÉE par la pièce
 *  (`weaponGroup`) → réutilise `hasWeaponGroupSkill` (même source que la Spé de tir). Pièce SANS Groupe déclaré
 *  (stub/générique) → aucune exigence de compétence (tous les aptes comptent). Le chef est lui-même un `crewIds`
 *  du poste, donc compté s'il est qualifié. `undefined` si `chef` ne sert aucun poste (tir normal). PUR.
 *
 *  La VALIDATION de compétence ne pèse QUE sur ce décompte d'équipage : l'ACTION « Servir cette pièce »
 *  (`servablePostes`/`serveAtPoste`) reste, elle, kind- et compétence-AGNOSTIQUE (décision produit). */
export function servingCrewPresent(chef: Combatant, combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): number | undefined {
  const poste = chef.mannedPoste;
  return poste && serviceDeLaPiece(poste, chef, combatants, cat).qualifies;
}

/** Aucun des servants nommés de `poste` n'est en état de la servir : en mer, l'équipage abstrait du navire le fait, au complet. MDG 72 l.34. PUR. */
const servieParLEquipage = (poste: ShipPoste, combatants: readonly Combatant[]): boolean =>
  !exposedCrew(combatants.filter((c) => poste.crewIds?.includes(c.id))).length;

/** Les servants aptes (`exposedCrew`) de `poste` parmi `combatants` font-ils toute son équipe (`equipeDeLaPiece`) ? PUR. */
export const equipeComplete = (poste: ShipPoste, combatants: readonly Combatant[], cat: Catalogue): boolean =>
  exposedCrew(combatants.filter((c) => poste.crewIds?.includes(c.id))).length >= equipeDeLaPiece(poste.item, cat);

/** Un combattant qui SERVIRAIT `poste` (en deviendrait chef) possède-t-il la Compétence Projectiles APPROPRIÉE
 *  au Groupe de l'engin (AA 79 l.5) — donc COMPTERAIT-il dans l'effectif (vs simple « aide » qui déplace/
 *  compense les pertes, AA 79 l.7) ? Pièce SANS Groupe déclaré (générique/stub) ou arme non dérivable (ex. pièce à
 *  2 mains qu'il ne peut tenir) → aucune exigence (true). MÊME prédicat que `servingCrewPresent`, mais l'arme est
 *  dérivée de CE combattant (le futur chef qui la manie). Sert au FEEDBACK d'« Servir cette pièce ». PUR. */
export function isCrewQualified(actor: Combatant, poste: ShipPoste, cat: Catalogue = catalogueDuProcessus()): boolean {
  if (!poste.item.weaponGroup) return true;
  const engine = mannedPosteWeapon(actor, poste, cat);
  return !engine || hasWeaponGroupSkill(actor, engine, 'distance');
}

/** Répartition de l'équipage APTE (vivant + conscient) d'un poste pour l'AFFICHAGE (tooltip d'équipe) :
 *  `qualified` = membres possédant la Projectiles du Groupe → COMPTENT dans l'effectif (longueur identique à
 *  `servingCrewPresent`) ; `aides` = présents mais non qualifiés → aident à déplacer/compenser les pertes
 *  mais NE comptent PAS (AA 79 l.7). Pièce sans Groupe → tous qualifiés. L'arme est dérivée du CHEF
 *  (`crewIds[0]`), exactement comme `servingCrewPresent`. PUR. */
export function posteCrewSplit(poste: ShipPoste, combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): { qualified: Combatant[]; aides: Combatant[] } {
  const crew = (poste.crewIds ?? [])
    .map((id) => combatants.find((c) => c.id === id))
    .filter((c): c is Combatant => !!c);
  const apt = exposedCrew(crew);
  if (!poste.item.weaponGroup) return { qualified: apt, aides: [] };
  const chef = combatants.find((c) => c.id === poste.crewIds?.[0]);
  const engine = chef ? mannedPosteWeapon(chef, poste, cat) : undefined;
  if (!engine) return { qualified: apt, aides: [] };
  const qualified: Combatant[] = [], aides: Combatant[] = [];
  for (const c of apt) (hasWeaponGroupSkill(c, engine, 'distance') ? qualified : aides).push(c);
  return { qualified, aides };
}

/**
 * Une pièce MONTÉE (`weapon.mountSide`) porte-t-elle sur sa cible ? `heading` = cap du support (coque), `vers` = la
 * direction du support à la cible (`directionDesCorps`). Aucune contrainte d'arc (→ true) si l'arme n'est PAS montée, ou si
 * l'un des deux n'est pas résolu (pièce au sol sans support, setup partiel…). Réutilise `inFireArc` (déjà général). PUR.
 */
export function mountedWeaponBears(weapon: { mountSide?: FireArc }, heading: Dir8 | undefined, vers: Pt | undefined): boolean {
  if (!weapon.mountSide) return true;
  if (!heading || !vers) return true;
  return inFireArc(weapon.mountSide, heading, vers);
}

/** Cap-MONDE (Dir8) vers lequel pointe un `FireArc` relatif au cap `heading` de la coque. PUR. */
function arcDir8(side: FireArc, heading: Dir8): Dir8 {
  switch (side) {
    case 'proue': return heading;
    case 'poupe': return rotateDir8(heading, 4);
    case 'tribord': return rotateDir8(heading, 2);
    default: return rotateDir8(heading, -2); // babord
  }
}

/**
 * Position d'une pièce dans l'espace de la SCÈNE (index/rendu top-down uniquement, AUCUN effet combat — RAW :
 * placement libre, pas de slot fixe). Ordre de résolution :
 *   1. `poste.anchor` authoré (fait foi).
 *   2. sinon la position de la coque, décalée vers le BORD par l'arc quand l'empreinte > 1 et que `side`+`heading`
 *      sont connus (FireArc → Dir8-monde via le cap, pas × ~empreinte/2 depuis le centre). Plusieurs pièces d'un
 *      même bord peuvent partager une case (le composant les regroupe). Sinon la position de coque telle quelle.
 * `undefined` si la coque n'a pas de position. PUR.
 */
export function posteAnchor(
  hull: Combatant,
  poste: ShipPoste,
  opts?: { heading?: Dir8 },
): { x: number; y: number; z?: number } | undefined {
  if (poste.anchor) return poste.anchor;
  if (!hull.pos) return undefined;
  if (hull.footprint && hull.footprint > 1 && poste.side && opts?.heading) {
    const d = DIR8_DELTA[arcDir8(poste.side, opts.heading)];
    const step = Math.floor(hull.footprint / 2);
    return { x: hull.pos.x + d.gx * step, y: hull.pos.y + d.gy * step, ...(hull.pos.z !== undefined ? { z: hull.pos.z } : {}) };
  }
  return { x: hull.pos.x, y: hull.pos.y, ...(hull.pos.z !== undefined ? { z: hull.pos.z } : {}) };
}

/** Ordre de priorité RELATIF au cap `heading` (pas de Dir8.indexOf, mais l'ÉCART de crans) pour peupler la
 *  formation d'un poste terrestre CREWÉ — droite, gauche, puis les 2 angles arrière, puis l'arrière : jamais
 *  l'avant (crans 0/±1, exclus), l'engin y frappe : formation d'interface (#210). */
const CREW_FORMATION_STEPS = [2, 6, 3, 5, 4] as const;

/**
 * Cases de FORMATION autour de l'empreinte d'un poste terrestre CREWÉ (bélier, batterie de siège…) —
 * formation d'interface (#210). Anneau de cases adjacentes à l'empreinte de `hull` (Chebyshev 1), ORDONNÉ (`CREW_FORMATION_STEPS`) :
 * flanc droit, flanc gauche, angle arrière-droit, angle arrière-gauche, arrière — jamais l'avant, où l'engin
 * frappe. `opts.heading` = cap vers lequel l'engin frappe (le SENS de poussée, pas un cap de coque) ; combiné à
 * `poste.side` via `arcDir8` si le poste porte un côté (généralise `posteAnchor`, qui gère déjà `hull.footprint
 * > 1`). GÉOMÉTRIE PURE : ne connaît pas l'occupation de la scène — `assignCrewFormation` filtre/retombe sur
 * `findFreeTile` pour un poste à l'empreinte enclavée. PUR.
 */
export function crewFormationSlots(
  hull: Pick<Combatant, 'pos' | 'footprint' | 'size'>,
  poste: Pick<ShipPoste, 'side' | 'crewIds'>,
  opts?: { heading?: Dir8 },
): Pt[] {
  if (!hull.pos) return [];
  const heading = poste.side ? arcDir8(poste.side, opts?.heading ?? 'N') : opts?.heading ?? 'N';
  const n = footprintN(hull);
  const px = hull.pos.x, py = hull.pos.y;
  const byStep = new Map<number, Pt[]>();
  for (let y = py - 1; y <= py + n; y++) {
    for (let x = px - 1; x <= px + n; x++) {
      if (x >= px && x < px + n && y >= py && y < py + n) continue; // sous l'empreinte
      const dx = x < px ? -1 : x >= px + n ? 1 : 0;
      const dy = y < py ? -1 : y >= py + n ? 1 : 0;
      const step = (DIR8_ORDER.indexOf(DELTA_DIR8[`${dx},${dy}`]) - DIR8_ORDER.indexOf(heading) + 8) % 8;
      if (step === 0 || step === 1 || step === 7) continue; // jamais l'avant (front, front-droit, front-gauche)
      (byStep.get(step) ?? byStep.set(step, []).get(step)!).push({ x, y });
    }
  }
  const out: Pt[] = [];
  for (const step of CREW_FORMATION_STEPS) for (const p of (byStep.get(step) ?? []).sort((a, b) => a.y - b.y || a.x - b.x)) out.push(p);
  return out;
}

/**
 * Assigne à chaque `crewIds` de `poste` UNE case de la formation (`crewFormationSlots`), en écartant les
 * cases impraticables/occupées (`occupied`) — au-delà (empreinte enclavée : moins de cases libres que de
 * servants), retombe sur la case libre la plus proche de la scène (`findFreeTile`) : aucun servant sans
 * case. PUR (ne mute rien ; l'appelant pose les `pos`). Ordre = celui de `poste.crewIds`.
 */
export function assignCrewFormation(
  hull: Pick<Combatant, 'pos' | 'footprint' | 'size'>,
  poste: Pick<ShipPoste, 'side' | 'crewIds'>,
  scene: Scene,
  occupied: (p: Pt) => boolean,
  opts?: { heading?: Dir8 },
): Pt[] {
  const crewIds = poste.crewIds ?? [];
  const free = crewFormationSlots(hull, poste, opts).filter((p) => isWalkable(scene, p.x, p.y) && !occupied(p));
  return crewIds.map((_, i) => free[i] ?? findFreeTile(scene));
}

/** Jusqu'où se cherche la place d'une bête devant la proue, en cases. */
const PORTEE_DU_HARNAIS = 8;

/** Pose devant la proue de `hull`, au cap `cap`, chacune de `betes` qui le tirent : hors de la coque, au plus près d'elle, dans l'axe,
 *  sur son terrain et à l'écart de tout corps (passagers de la mer exceptés, `isPassengerInBattle`) et de tout pont ; à défaut de
 *  place à l'avant, le long du bord ; à défaut de son terrain, à l'eau ; sans aucune, ou autour d'une coque que rien ne borde d'eau, elle garde la sienne. Rend celles qui ont bougé. TOS 24 l.9-19 */
function poserDevantLaProue(combatants: Combatant[], scene: Scene, hull: Combatant & { pos: Pt & { z?: number } }, betes: readonly Combatant[], cap: Dir8, cat: Catalogue): { mobile: Combatant; depart: NonNullable<Combatant['pos']> }[] {
  const z = hull.pos.z ?? 0, { gx, gy } = DIR8_DELTA[cap], libre = scene.deplacement === 'libre';
  const { flottaison } = provenanceDesNavires(scene, cat);
  const posees = [...flottaison].flatMap(([cle, id]) => { const [x, y, zc] = cle.split(',').map(Number); return id === hull.id && zc === z ? [{ x, y }] : []; });
  const coque = posees.length ? posees : footprintTiles(hull.pos, footprintN(hull, cat));
  const mer = isMerScene(scene), aPlacer = new Set(betes);
  const milieu = (cases: readonly Pt[]): Pt => ({ x: cases.reduce((s, c) => s + c.x, 0) / cases.length, y: cases.reduce((s, c) => s + c.y, 0) / cases.length });
  const centre = milieu(coque);
  const [x0, x1, y0, y1] = [Math.min(...coque.map((c) => c.x)), Math.max(...coque.map((c) => c.x)), Math.min(...coque.map((c) => c.y)), Math.max(...coque.map((c) => c.y))];
  const bordeDEau = Array.from({ length: (x1 - x0 + 3) * (y1 - y0 + 3) }, (_, i) => ({ x: x0 - 1 + (i % (x1 - x0 + 3)), y: y0 - 1 + Math.floor(i / (x1 - x0 + 3)) }))
    .some((c) => !flottaison.has(`${c.x},${c.y},${z}`) && dansLaZoneJouable(scene, c.x, c.y) && !isWalkable(scene, c.x, c.y, z, undefined, cat));
  if (!bordeDEau && !libre) return [];
  return betes.flatMap((bete) => {
    const cote = footprintN(bete, cat), terrains = requiredTerrains(bete, cat), swim = terrains.length ? new Set(terrains) : undefined;
    const gene = (c: Combatant): boolean => c.id !== hull.id && !aPlacer.has(c) && !isPassengerInBattle(c, combatants, mer, cat);
    const blocked = casesTenues(combatants, hull.altitude, gene);
    const corps = libre ? corpsEnPlace(scene, combatants, hull.altitude, (c) => c.id === hull.id || gene(c), cat) : [];
    const horsDesPonts = (c: Pt): boolean => !flottaison.has(`${c.x},${c.y},${z}`) && tileAt(scene, c.x, c.y, z, cat) !== terrainDeCoque(cat);
    const auxSiens = (p: Pt, cases: readonly Pt[]): boolean => cases.every((c) => horsDesPonts(c) && (!swim || swim.has(tileAt(scene, c.x, c.y, z, cat)))) && footFits(scene, p.x, p.y, z, { blocked, foot: cote, ...(swim ? { swim } : {}) }, cat);
    const aLEau = (_: Pt, cases: readonly Pt[]): boolean => cases.every((c) => horsDesPonts(c) && dansLaZoneJouable(scene, c.x, c.y) && !estAbsent(tileAt(scene, c.x, c.y, z, cat)) && !blocked.has(tileKey(c.x, c.y, z)));
    const enEspace = (p: Pt): boolean => espaceDeLaScene(scene, cat).pour(rayonDuCorps(bete, sceneMetresPerTile(scene), cat)).tient({ ...p, z }, corps);
    const chercher = (tient: (p: Pt, cases: readonly Pt[]) => boolean): Pt | undefined => {
      let place: { p: Pt; rang: number[] } | undefined;
      for (let y = y0 - PORTEE_DU_HARNAIS - cote + 1; y <= y1 + PORTEE_DU_HARNAIS; y++) for (let x = x0 - PORTEE_DU_HARNAIS - cote + 1; x <= x1 + PORTEE_DU_HARNAIS; x++) {
        const cases = footprintTiles({ x, y }, cote), m = milieu(cases);
        const ecart = Math.min(...coque.map((c) => Math.max(x - c.x, c.x - (x + cote - 1), y - c.y, c.y - (y + cote - 1))));
        if (ecart < 1) continue;
        const devant = (m.x - centre.x) * gx + (m.y - centre.y) * gy;
        const rang = [devant > 0 ? 0 : 1, ecart, Math.abs((m.x - centre.x) * gy - (m.y - centre.y) * gx), -devant];
        const i = place ? rang.findIndex((r, j) => Math.abs(r - place!.rang[j]) > 1e-9) : 0;
        if (i >= 0 && (!place || rang[i] < place.rang[i]) && tient({ x, y }, cases)) place = { p: { x, y }, rang };
      }
      return place?.p;
    };
    const p = libre ? chercher(enEspace) : chercher(auxSiens) ?? chercher(aLEau);
    aPlacer.delete(bete);
    const depart = bete.pos && { ...bete.pos };
    if (!p) return [];
    placeCombatant(bete, scene, pointDeCase(p.x, p.y, z), cat);
    return depart && (depart.x !== p.x || depart.y !== p.y) ? [{ mobile: bete, depart }] : [];
  });
}

/**
 * Auto-FORMATION runtime des servants d'un poste TERRESTRE crewé (#210 résidu — un engin de siège SPAWNÉ
 * n'importe où sur la carte reçoit sa formation, sans que le scénario/l'éditeur ait à précalculer
 * `crewFormationSlots` à la main comme 42-belier-porte.ts). Un membre de `poste.crewIds` dont la `pos`
 * COÏNCIDE avec celle de la coque (défaut de qui ne pose pas la formation à la main — aucune position
 * PROPRE authorée) est réparti en anneau (`assignCrewFormation`, formation d'interface #210) autour de l'empreinte
 * de la coque. Un servant à une position DISTINCTE de la coque (authorée à la main) n'est JAMAIS touché —
 * le placement d'AUTEUR prime toujours. Un servant qui tient une station à bord (`vehiculeDeBord`) y reste. Ne lit QUE `hull.postes[].crewIds` (postes terrestres, bélier/
 * baliste) — l'équipage de COQUE navale (`Combatant.crewIds`, MDG 71-77) est PASSAGER hors case propre,
 * hors du champ de cette fonction, sauf les bêtes qui tirent un navire (`tireLaCoque`), posées devant sa proue
 * (`poserDevantLaProue`) aux mêmes conditions ; `suivantes` : le navire qui vient de bouger, dont les seules bêtes reprennent leur
 * place, où qu'elles soient. Mute en place ; rend les bêtes déplacées.
 */
export function autoFormCrews(combatants: Combatant[], scene: Scene, facingOf?: (hull: Combatant) => Dir8 | undefined, cat: Catalogue = catalogueDuProcessus(), suivantes?: Combatant): { mobile: Combatant; depart: NonNullable<Combatant['pos']> }[] {
  const deplacees = (suivantes ? [suivantes] : combatants).flatMap((hull) => {
    const { pos } = hull;
    if (!pos || !hull.crewIds?.length || !entreeDe('vehicles', hull.creatureId, cat)?.ship) return [];
    const betes = combatants.filter((c) => hull.crewIds!.includes(c.id) && tireLaCoque(c, cat) && !isOutOfAction(c, cat)
      && (suivantes || !c.pos || (c.pos.x === pos.x && c.pos.y === pos.y)));
    return betes.length ? poserDevantLaProue(combatants, scene, { ...hull, pos }, betes, facingOf?.(hull) ?? 'N', cat) : [];
  });
  if (suivantes) return deplacees;
  for (const hull of combatants) {
    if (!hull.pos || !hull.postes?.length) continue;
    for (const poste of hull.postes) {
      const crew = (poste.crewIds ?? [])
        .map((id) => combatants.find((c) => c.id === id))
        .filter((c): c is Combatant => !!c);
      const unplaced = crew.filter((c) => c.pos && c.pos.x === hull.pos!.x && c.pos.y === hull.pos!.y && !vehiculeDeBord(combatants, c));
      if (!unplaced.length) continue;
      const occupied = (p: Pt) => combatants.some((c) => c !== hull && !unplaced.includes(c) && c.pos && c.pos.x === p.x && c.pos.y === p.y);
      const slots = assignCrewFormation(hull, { side: poste.side, crewIds: unplaced.map((c) => c.id) }, scene, occupied, { heading: facingOf?.(hull) });
      unplaced.forEach((c, i) => {
        const p = slots[i];
        if (p) placerLeCouple({ combatants }, scene, c, { x: p.x, y: p.y, ...(c.pos!.z !== undefined ? { z: c.pos!.z } : {}) });
      });
    }
  }
  return deplacees;
}

/**
 * SERVICE d'une pièce par son chef (KIND-AGNOSTIQUE) : pose le lien `mannedPoste` et OCTROIE l'arme dérivée
 * (taguée `mountSide`) DIRECTEMENT — pour que le canon apparaisse aussi sur un chef à STATBLOC (ennemi, qui
 * ne passe pas par `recomputeLoadout`). Idempotent ; un chef héros la re-dérivera identiquement au prochain
 * recompute (rebuild from scratch → pas de doublon). SOURCE UNIQUE du service, partagée par `applyShipPostes`
 * (author-time, chef = `crewIds[0]`) ET `serveAtPoste` (runtime « Servir cette pièce »). Mute en place.
 */
export function serveChef(chef: Combatant, poste: ShipPoste, cat: Catalogue = catalogueDuProcessus()): void {
  const quittee = chef.mannedPoste?.item.uid;
  if (quittee !== undefined && quittee !== poste.item.uid) chef.weapons = chef.weapons.filter((w) => w.uid !== quittee);
  chef.mannedPoste = poste;
  const w = mannedPosteWeapon(chef, poste, cat);
  if (w && !(chef.weapons ?? []).some((x) => x.uid === w.uid)) (chef.weapons ??= []).push(w);
  // Une pièce que l'on PREND est AMORCÉE (chargée à la mise en batterie) : le 1er coup part, la Recharge ne
  // joue qu'ENTRE les tirs. UNIQUEMENT si son cycle n'a jamais commencé (`loaded` absent) : une pièce qui a
  // TIRÉ (`loaded === false`, Test étendu en cours) garde son état — la reprendre ne remplace pas le Test
  // étendu de rechargement (LDB 62 l.333), sinon changer de servant rechargerait gratis. Couture UNIQUE, sur
  // le registre de la PIÈCE — c'est LUI que lisent le gate de tir (`weaponLoaded`) et la munition tirée.
  if (poste.loaded === undefined) loadWeapon((id) => entreeDe('trappings', id, cat), chef, w, poste, cat);
}

/** `c` peut-il être le chef de `poste` : tirer avec sa pièce et la recharger (`tirInterdit`) ? MDG 57 l.9-11 */
const saitServir = (c: Combatant, poste: ShipPoste, cat: Catalogue): boolean => {
  const arme = mannedPosteWeapon(c, poste, cat);
  return !arme || !tirInterdit(c, arme, cat);
};

/** Un servant QUITTE la pièce (release, runtime « Quitter la pièce ») : retire le lien `mannedPoste`, se retire
 *  de l'équipage, retire l'arme dérivée (no-op pour un support, qui n'en a pas). KIND-AGNOSTIQUE — fonctionne
 *  pour le CHEF comme pour un SUPPORT. SUCCESSION : si le chef (`crewIds[0]`) part et qu'il reste de l'équipage
 *  en état, le servant le plus ancien encore apte, qui sait la servir (`saitServir`) de préférence, devient chef (`serveChef` → arme + `crewIds[0]`), pour que
 *  l'invariant « `crewIds[0]` = chef qui TIRE » tienne et que la pièce ne reste pas « occupée mais muette ».
 *  Mute en place, et rend l'élan de poste qu'il perd (`perdreLElanDePoste`). */
export function leaveChef(actor: Combatant, poste: ShipPoste, combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): Applique {
  const wasChef = poste.crewIds?.[0] === actor.id;
  delete actor.mannedPoste;
  const perdu = direLElan(actor, perdreLElanDePoste(actor, cat));
  poste.crewIds = (poste.crewIds ?? []).filter((id) => id !== actor.id);
  const piece = actor.weapons?.find((w) => w.uid === poste.item.uid);
  if (piece) lacherLArme(actor, piece, cat);
  if (wasChef) {
    const enEtat = (poste.crewIds ?? []).flatMap((id) => combatants.find((c) => c.id === id && !isOutOfAction(c)) ?? []);
    const next = enEtat.find((c) => saitServir(c, poste, cat)) ?? enEtat[0];
    if (next) {
      poste.crewIds = [next.id, ...(poste.crewIds ?? []).filter((id) => id !== next.id)]; // promu en TÊTE
      serveChef(next, poste, cat);
    }
  }
  return perdu;
}

/** `actor` se joint en renfort à l'équipage de `poste`, sans arme en main. AA 79 l.7 */
export function renforcerLaPiece(actor: Combatant, poste: ShipPoste): void {
  poste.crewIds = [...(poste.crewIds ?? []).filter((id) => id !== actor.id), actor.id];
  actor.mannedPoste = poste;
}

/** Un combattant, admis (`passe`), REJOINT l'équipage d'une pièce (runtime « Servir cette pièce »). Pièce NON servie → il en
 *  devient le CHEF (`crewIds[0]`), seul à TIRER : lien + arme dérivée via `serveChef`. Pièce DÉJÀ servie (chef
 *  vivant) → il REJOINT en SUPPORT (Arme d'équipe, AA 79 l.7), ou en prend la tête quand lui seul sait la servir (`saitServir`) — appendu en queue de `crewIds`, occupe la pièce
 *  (`mannedPoste` posé, compte dans l'Indice pour compenser le sous-effectif) mais NE tire PAS (aucune arme).
 *  KIND-AGNOSTIQUE. Mute en place. */
export function serveAtPoste(_passe: LaissezPasser, actor: Combatant, poste: ShipPoste, combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): void {
  const chef = isPosteManned(poste, combatants) ? combatants.find((c) => c.id === poste.crewIds?.[0]) : undefined;
  if (chef && !saitServir(chef, poste, cat) && saitServir(actor, poste, cat)) {
    const piece = chef.weapons.find((w) => w.uid === poste.item.uid);
    if (piece) lacherLArme(chef, piece, cat);
    poste.crewIds = [actor.id, ...(poste.crewIds ?? []).filter((id) => id !== actor.id)];
    serveChef(actor, poste, cat);
  } else if (chef) renforcerLaPiece(actor, poste);
  else {
    const ailleurs = (id: string) => (combatants.find((c) => c.id === id)?.mannedPoste ?? poste).item.uid !== poste.item.uid;
    poste.crewIds = [actor.id, ...(poste.crewIds ?? []).filter((id) => id !== actor.id && !ailleurs(id))];
    serveChef(actor, poste, cat);
  }
}

/** Un poste est-il ACTUELLEMENT servi ? = sa tête d'équipage (`crewIds[0]`) est un combattant encore en action
 *  qui SERT bien CE poste (`mannedPoste`). Sinon (équipage vide, chef hors d'état, ou tête d'équipage qui ne
 *  sert pas) → NON servi, donc servable. KIND-AGNOSTIQUE. PUR. */
export function isPosteManned(poste: ShipPoste, combatants: Combatant[]): boolean {
  const chefId = poste.crewIds?.[0];
  if (!chefId) return false;
  const chef = combatants.find((c) => c.id === chefId);
  return !!chef && !isOutOfAction(chef) && chef.mannedPoste?.item.uid === poste.item.uid;
}

/** `c` est-il une pièce inerte que cache à ses ennemis une Qualité `invisibleJusquAuTir`, tant qu'elle n'a pas tiré ?
 *  DPG 34 l.425 */
export const pieceInvisible = (c: Combatant, cat: Catalogue): boolean =>
  !!c.inert && !c.aTire && !!c.postes?.some((p) => resolveQualities(p.item, cat).some((q) => q.data?.passive?.some((op) => op.op === 'invisibleJusquAuTir')));

/** La pièce inerte qui porte le poste `uid` a tiré : elle paraît pour la rencontre (`pieceInvisible`). DPG 34 l.425 */
export function revelerLaPiece(uid: string, combatants: Combatant[]): void {
  const piece = posteDeLaBataille(uid, combatants)?.porteur;
  if (piece?.inert) piece.aTire = true;
}

/** Le poste d'uid `uid` et le Combattant qui le porte (coque ou emplacement), parmi `combatants` : l'uid d'une pièce
 *  est sa place sur son porteur, unique dans la bataille (`hydratePoste`, #2907). `undefined` hors de la bataille. */
export function posteDeLaBataille(uid: string, combatants: readonly Combatant[]): { porteur: Combatant; poste: ShipPoste } | undefined {
  for (const porteur of combatants) {
    const poste = porteur.postes?.find((p) => p.item.uid === uid);
    if (poste) return { porteur, poste };
  }
  return undefined;
}

/** `bataille`, lue d'une copie JSON, où le poste que sert chacun redevient l'objet même de son porteur (`Combatant.postes`) :
 *  la charge et le coffre d'une pièce n'ont qu'un exemplaire (`serveAtPoste`). */
export function servantsALeurPiece<B extends { combatants: Combatant[] }>(bataille: B): B {
  const { combatants } = bataille;
  return { ...bataille, combatants: combatants.map((c) => {
    const servi = c.mannedPoste && posteDeLaBataille(c.mannedPoste.item.uid, combatants)?.poste;
    return servi ? { ...c, mannedPoste: servi } : c;
  }) };
}

/** Le poste (et sa coque/emplacement) que `id` sert comme membre d'ÉQUIPAGE d'un poste ACTIF (coque encore en
 *  action), parmi `combatants` — SOURCE UNIQUE consultée par l'IA pour tenir sa FORMATION (#196 : un servant
 *  IA d'un engin crewé — bélier, batterie de siège — ne charge ni ne s'approche seul, c'est le poste qui le
 *  déplace). `undefined` si `id` ne figure dans le `crewIds` d'AUCUN poste dont la coque est encore active.
 *  KIND-AGNOSTIQUE. Aucun flag miroir sur le `Combatant` : cherche directement dans `crewIds`. PUR. */
export function crewPosteOf(id: string, combatants: readonly Combatant[]): { hull: Combatant; poste: ShipPoste } | undefined {
  for (const hull of combatants) {
    if (isOutOfAction(hull)) continue;
    for (const poste of hull.postes ?? []) if ((poste.crewIds ?? []).includes(id)) return { hull, poste };
  }
  return undefined;
}

/** Couvert de `cible`, posée en `corps`, contre un tir de `tireur`, porté par `corpsDuTireur`, que voit `regard`
 *  (`lineOfSightCover`, à son `sansStructure`) : celui du terrain (`couvertDuTir`, aucun sur une Ligne de Vue bouchée), le plus protecteur avec celui de la coque (`couvertDuPoste`) dont elle sert un poste (`crewPosteOf`), occupe un pont
 *  (`provenanceDesNavires`) ou tient une station (`vehiculeDeBord`), celui d'un Sabord derrière ses volets ouverts (`derriereDesVolets`), avec celui de sa station (`stationTenue`) et celui de son bord (`couvertDuBord`). Au statut
 *  `sansCouvertDeStructure`, ni murs, ni planchers, ni coque ; inanimée, pas de coque. MDG 56 l.170 ; MSRC 39 l.83, l.107 ; AA 76 l.15 ; #248 */
export function couvertContreLeTir(scene: Scene, regard: (sansStructure: boolean) => VueDUnPoint, tireur: Combatant, corpsDuTireur: Corps, corps: Corps, cible: Combatant, combattants: readonly Combatant[], cat: Catalogue): CoverClass {
  const exposee = sansCouvertDeStructure(cible, cat);
  const { blocked, cover } = regard(exposee);
  if (exposee) return blocked ? 'none' : cover;
  const terrain = blocked ? 'none' : couvertDuTir(scene, cover, corpsDuTireur, corps, cat);
  const servi = crewPosteOf(cible.id, combattants);
  const abord = vehiculeDeBord(combattants, cible, cat);
  const navire = cible.pos && provenanceDesNavires(scene, cat).cases.get(tileKey(cible.pos.x, cible.pos.y, cible.pos.z ?? 0));
  const coque = isInanimate(cible) ? undefined : servi?.hull ?? abord ?? (navire === undefined ? undefined : inBattleId({ combatants: combattants }, navire));
  const aBord: CoverClass[] = [coque ? couvertDuPoste(coque, servi?.poste, cat, !!servi || !!abord || derriereDesVolets(scene, corpsDuTireur, corps, cat)) : 'none', stationTenue(combattants, cible, cat)?.cover ?? 'none', couvertDuBord(combattants, tireur, cible, cat)];
  return aBord.reduce(couvertLePlusProtecteur, terrain);
}
/** Couvert de `cible`, posée en `corps`, contre un coup d'`attaquant`, porté par `corpsDeLAttaquant` : celui des arêtes
 *  (`couvertDuCoup`), ou celui de son bord (`couvertDuBord`). Au statut `sansCouvertDeStructure`, celui de la seule croisée que
 *  le coup traverse. AA 76 l.15 */
export function couvertContreLeCoup(scene: Scene, attaquant: Combatant, corpsDeLAttaquant: Corps, corps: Corps, cible: Combatant, combattants: readonly Combatant[], cat: Catalogue): CoverClass {
  const exposee = sansCouvertDeStructure(cible, cat), duCoup = couvertDuCoup(scene, corpsDeLAttaquant, corps, exposee, cat);
  return exposee ? duCoup : couvertLePlusProtecteur(duCoup, couvertDuBord(combattants, attaquant, cible, cat));
}

/** La coque que sert `id`, combattant sans tour propre : son Action est son engagement du Round (`crewActed`), et son tour
 *  celui de la coque. MDG 72 l.32, l.48 */
export const coqueDuSansTour = (battle: Pick<BattleState, 'order' | 'combatants'>, id: string): Combatant | undefined =>
  (battle.order.includes(id) ? undefined : crewPosteOf(id, battle.combatants)?.hull ?? shipOfCrew(battle.combatants, id));

/** Les objets dont `c` peut se servir à son Tour : les siens, puis la pièce qu'il sert (`crewPosteOf`). DPG 34 l.431 */
export function objetsUtilisables(c: Combatant, combatants: Combatant[]): ItemInstance[] {
  const piece = crewPosteOf(c.id, combatants)?.poste.item;
  return [...(c.items ?? []), ...(piece ? [piece] : [])];
}

/** L'arme que recharge `porteur` : `arme` fusionnée avec la munition que la recharge charge (`selectedAmmo`), la pièce
 *  qu'elle est (`mannedPoste`) et l'effectif de `combatants` qui la sert (`servingCrewPresent`). Lue par l'étape du Test,
 *  le geste sans Test et `dechargerApresUsage`. LDB 62 l.333 ; AA 62 l.65 ; MDG 58 l.13-25 */
export function armeDeLaRecharge(
  resolveTrapping: TrappingResolver, porteur: Combatant, arme: Weapon, combatants: Combatant[] | undefined, cat: Catalogue,
): { chargee: Weapon; munition: ItemInstance | undefined; piece: ShipPoste | undefined; present: number | undefined } {
  const piece = porteur.mannedPoste?.item.uid === arme.uid ? porteur.mannedPoste : undefined;
  const munition = selectedAmmo(resolveTrapping, porteur, arme, cat);
  return { chargee: munition ? weaponWithAmmo(arme, munition, cat) : arme, munition, piece, present: piece && combatants && !servieParLEquipage(piece, combatants) ? servingCrewPresent(porteur, combatants, cat) : undefined };
}

/** Le seuil vers lequel `porteur` recharge `vers` (`armeDeLaRecharge`) sous la règle `rechargement` : l'indice du Test
 *  étendu (`indiceDeRecharge`) sous `rechargeParTestEtendu`, sinon ses Actions de recharge (`actionsDeRecharge`) ; les
 *  Actions de son dégagement après un Incident de Tir. Lu par `ouvrirLaRecharge` et la jauge de l'actif.
 *  LDB 62 l.333 ; CRB 086 l.296 ; DPG 27 l.16 */
export function seuilDeRecharge(
  porteur: Combatant, { chargee, present }: { chargee: Weapon; present: number | undefined }, cat: Catalogue,
): { seuil: number; parTest: boolean } {
  const { degagement } = loadRegister(porteur, chargee);
  if (degagement !== undefined) return { seuil: degagement, parTest: false };
  return entreeDe('regles', 'rechargement', cat)?.rechargeParTestEtendu
    ? { seuil: indiceDeRecharge(chargee, present, cat), parTest: true }
    : { seuil: actionsDeRecharge(porteur, chargee, present, cat), parTest: false };
}

/** DÉCHARGE `arme` de `porteur` (ou la seule pièce `poste`) après usage, coup parti ou munition changée
 *  (`unloadWeapon`), et la recharge sur place (`loadWeapon`) quand elle ne coûte aucune Action (`actionsDeRecharge`).
 *  Lue par le tir, `approvisionnerLArme` et `approvisionnerLaPiece`. LDB 62 l.227, l.229, l.333 ; CRB 086 l.264-266,
 *  l.294-296 ; CRB 021 l.498 */
export function dechargerApresUsage(
  resolveTrapping: TrappingResolver, porteur: Combatant | undefined, arme: Weapon | undefined, poste: ShipPoste | undefined,
  combatants: Combatant[] | undefined, cat: Catalogue,
): void {
  unloadWeapon(porteur, arme, poste);
  if (!porteur || !arme) return;
  const { chargee, present } = armeDeLaRecharge(resolveTrapping, porteur, arme, combatants, cat);
  if (actionsDeRecharge(porteur, chargee, present, cat) === 0) loadWeapon(resolveTrapping, porteur, arme, poste, cat);
}

/** L'arme que recharge le Tour de `active` (`weaponUid`, à défaut la première à recharger dont la munition ne manque pas) et son PORTEUR, qui y dépense
 *  son Action : `active` lui-même, son Action du Tour (`acted`), la pièce qu'il aide à servir comprise ; le chef d'une pièce de `active` sans Tour propre
 *  (`order`), son engagement du Round (`crewActed`) ; en mer, un marin libre de `active` pour chacune des pièces que sert son équipage abstrait. Lu par le gate `arme-a-recharger`, `rechargerLArme` et l'IA.
 *  LDB 62 l.333 ; CRB 086 l.296 ; LDB 13 l.106 (arbitrage #3595, 2026-11-07) ; MDG 72 l.32-34 ;
 *  EW 16 l.29 */
export function rechargeDuTour(
  resolveTrapping: TrappingResolver,
  active: Combatant,
  battle: { combatants: Combatant[]; order: string[]; acted?: boolean; crewActed?: Record<string, string[]> },
  scene: Pick<Scene, 'metresPerTile'> | null,
  weaponUid: string | undefined,
  cat: Catalogue,
): { porteur: Combatant; arme: Weapon } | undefined {
  const engages = battle.crewActed?.[active.id] ?? [];
  const chefs = (active.postes ?? []).flatMap((p) => battle.combatants.filter((c) =>
    c.id === p.crewIds?.[0] && c.mannedPoste?.item.uid === p.item.uid && !battle.order.includes(c.id) && !engages.includes(c.id)));
  const agit = (c: Combatant): boolean => !isOutOfAction(c, cat) && canTakeAction(c, cat);
  const marins = !isMerScene(scene) ? [] : battle.combatants.filter((c) => active.crewIds?.includes(c.id) && !c.mannedPoste && !battle.order.includes(c.id) && !engages.includes(c.id) && agit(c) && !tireLaCoque(c, cat));
  const sansServant = (active.postes ?? []).filter((p) => servieParLEquipage(p, battle.combatants)).flatMap((p) => {
    const marin = marins.find((c) => saitServir(c, p, cat));
    return marin ? [auService(marin, p)] : [];
  });
  const porteurs = [...(battle.acted ? [] : [active]), ...chefs].filter(agit).concat(sansServant);
  const parTest = entreeDe('regles', 'rechargement', cat)?.rechargeParTestEtendu;
  for (const porteur of porteurs) {
    const servie = porteur.mannedPoste && mannedPosteWeapon(porteur, porteur.mannedPoste, cat);
    const arme = [...porteur.weapons, ...(servie && !porteur.weapons.some((w) => w.uid === servie.uid) ? [servie] : [])].find((w) => {
      if (weaponUid != null && w.uid !== weaponUid) return false;
      if (tirInterdit(porteur, w, cat)) return false;
      if (munitionQuiManque(resolveTrapping, porteur, w, cat) !== undefined) return false;
      if (aRecharger(porteur, w)) return true;
      const coups = weaponLoaded(porteur, w) ? loadRegister(porteur, w).chambered ?? 0 : 0;
      return (!parTest || !!qualiteACapacite(w, 'salvo', cat)) && coups > 0 && coups < (magazineSize(w, cat) ?? 0); // AA 78 l.61
    });
    if (arme) return { porteur, arme };
  }
  return undefined;
}

/** Le Test qui désamorce un coup coincé dans sa pièce. DPG 30 l.167 (maison) */
export const DESAMORCAGE = { skill: { id: 'metier', spec: 'ingenieur' } } as const;

/** La pièce (`weaponUid`, à défaut la première) dont le coup coincé va éclater, et le SERVANT qui peut le désamorcer au Tour de
 *  `active` : `active` lui-même, à la pièce qu'il sert ; un servant d'une pièce de `active` sans Tour propre, ou quiconque
 *  de son équipage quand nul n'y est nommé. DPG 30 l.167 ; MDG 72 l.32 */
export function pieceADesamorcer(
  active: Combatant, battle: Parameters<typeof rechargeDuTour>[2], weaponUid: string | undefined, cat: Catalogue,
): { servant: Combatant; poste: ShipPoste } | undefined {
  const engages = battle.crewActed?.[active.id] ?? [];
  const servie = battle.acted || !active.mannedPoste ? undefined : posteDeLaBataille(active.mannedPoste.item.uid, battle.combatants)?.poste;
  return [
    ...(servie ? [{ servant: active, poste: servie }] : []),
    ...(active.postes ?? []).flatMap((poste) => battle.combatants
      .filter((c) => (poste.crewIds?.length ? poste : active).crewIds?.includes(c.id) && !battle.order.includes(c.id) && !engages.includes(c.id)).map((servant) => ({ servant, poste }))),
  ].find(({ servant, poste }) => !!poste.minuterie?.explosion && (weaponUid === undefined || poste.item.uid === weaponUid)
    && !isOutOfAction(servant, cat) && canTakeAction(servant, cat) && peutTenter(servant, DESAMORCAGE, cat));
}

/** Postes qu'un `actor` peut REJOINDRE maintenant : ceux d'un emplacement/coque ADJACENT (empreinte, ≤ 1 case)
 *  dont il ne fait PAS DÉJÀ partie de l'équipage ; une pièce qui nomme sa `station`, de son camp seul, s'il est à pied et
 *  libre de la sienne (`posee`) ; celle d'un aéronef, à qui est à son bord (DPG 29 l.40, l.52). Une pièce déjà servie reste « rejoignable » en SUPPORT (Arme
 *  d'équipe : on peut être plusieurs à servir) — `serveAtPoste` décide ensuite chef-vs-support ; aucun pour qui tire une
 *  coque (`tireLaCoque`). KIND-AGNOSTIQUE (héros/PNJ/ennemi) — SOURCE UNIQUE de la disponibilité « Servir cette pièce », consommée par l'affordance
 *  JOUEUR ET l'énumération IA. PUR. */
export function servablePostes(scene: Scene | null, actor: Combatant, combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): { hull: Combatant; poste: ShipPoste }[] {
  if (!actor.pos || isOutOfAction(actor) || tireLaCoque(actor, cat)) return [];
  const out: { hull: Combatant; poste: ShipPoste }[] = [];
  const corps = vehiculeDeBord(combatants, actor, cat) ?? actor;
  for (const hull of combatants) {
    if (!hull.postes?.length || !hull.pos || !auContact(scene, corps, hull)) continue;
    if (estUnAeronef(hull.creatureId, cat) && !hull.crewIds?.includes(actor.id)) continue;
    const aBord = campOf(hull) === campOf(actor) && !actor.mountId && !actor.riderId && !stationTenue(combatants, actor, cat)?.posee;
    for (const poste of hull.postes) if (!(poste.crewIds ?? []).includes(actor.id) && (!poste.station || aBord)) out.push({ hull, poste });
  }
  return out;
}

/** La pièce ADJACENTE qu'`actor` peut REJOINDRE sur la coque/emplacement `hull` (survol/clic du token) : le
 *  1er poste servable de `hull` pour `actor`. `undefined` si `actor` sert déjà une pièce (parité hotbar
 *  `!mannedPoste`) ou si `hull` n'offre aucun poste servable. SOURCE UNIQUE consommée par l'affordance de
 *  survol, le commit de clic et le tooltip d'équipe. PUR. */
export function serveTargetPoste(scene: Scene | null, actor: Combatant, hull: Combatant, combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): ShipPoste | undefined {
  if (actor.mannedPoste) return undefined;
  return servablePostes(scene, actor, combatants, cat).find((sp) => sp.hull.id === hull.id)?.poste;
}

/** Les pièces dont `chef` est le premier servant, au contact de leur affût. DPG 29 l.40 */
export function piecesDuChef(scene: Scene | null, chef: Combatant, combatants: readonly Combatant[]): { hull: Combatant; poste: ShipPoste }[] {
  return combatants.flatMap((hull) => (hull.postes ?? []).filter((p) => p.crewIds?.[0] === chef.id && (p === chef.mannedPoste || auContact(scene, chef, hull))).map((poste) => ({ hull, poste })));
}

/** `chef`, premier servant de la pièce `uid`, admis (`passe`), laisse celle qu'il tient pour elle, sans Action ; rend le poste
 *  qu'il prend et l'élan de poste qu'il perd. LDB 13 l.106 ; DPG 29 l.40 */
export function tenirLaPiece(_passe: LaissezPasser, chef: Combatant, uid: string | undefined, combatants: Combatant[], cat: Catalogue): { poste: ShipPoste; perdu: Applique } | undefined {
  const poste = uid === undefined ? undefined : posteDeLaBataille(uid, combatants)?.poste;
  if (!poste || poste === chef.mannedPoste || poste.crewIds?.[0] !== chef.id) return undefined;
  const perdu = chef.mannedPoste && chef.mannedPoste.crewIds?.[0] !== chef.id ? leaveChef(chef, chef.mannedPoste, combatants, cat) : [];
  serveChef(chef, poste, cat);
  return { poste, perdu };
}

/**
 * Au DÉBUT du combat (après spawn) : pour chaque Combattant-coque portant des `postes`, SERT chaque poste à son
 * **chef de pièce** (`crewIds[0]`), parmi `combatants` : le premier de ses servants qui sait la servir (`saitServir`), à défaut le premier. Le canon apparaît comme arme dérivée (via `serveChef`).
 * KIND-AGNOSTIQUE (ne regarde pas le `kind`). Mute en place. Chef de pièce introuvable / coque sans postes → ignoré.
 */
export function applyShipPostes(combatants: Combatant[], cat: Catalogue = catalogueDuProcessus()): void {
  // DPG 29 l.52
  for (const hull of combatants)
    if (hull.crewIds?.length === 1 && estUnAeronef(hull.creatureId, cat)) for (const poste of hull.postes ?? []) poste.crewIds ??= [...hull.crewIds];
  const byId = new Map(combatants.map((c) => [c.id, c]));
  for (const hull of combatants)
    for (const poste of hull.postes ?? []) {
      const servants = (poste.crewIds ?? []).flatMap((id) => byId.get(id) ?? []);
      const chef = servants.find((c) => saitServir(c, poste, cat)) ?? servants[0];
      if (!chef) continue;
      poste.crewIds = [chef.id, ...(poste.crewIds ?? []).filter((id) => id !== chef.id)];
      serveChef(chef, poste, cat);
    }
}
