/**
 * Géométrie de combat : placement, empreintes/déplacement des combattants (LDB 15/85) et flanc-dos.
 * Fonctions PURES de l'état lu (engine + path/footprint/zones/scene) ;
 * les gestes qui écrivent la bataille vivent dans `combatPlacement.ts`.
 */
import type { RectDeCases } from '../../data/schemas/grammaire/valeurs/plan';
import { eauxOuvertesA } from '../../engine/nage';
import { campOf, effectivelyHostile } from '../../engine/relations';
import { isVehicle } from '../../engine/coque';
import { garanti } from '../../lib/garanti';
import type { BattleState } from '../etatDeBataille';
import type { Combatant, EffectSource } from '../../engine/types';
import { DIR8_DELTA, secteurDe, type Dir8 } from '../../geometry/dir8';
import { croisement } from '../../geometry/contour';
import { Scene, isWalkable, rectJouable } from './scene';
import { Pt, MoveEnv, tileKey, tileFromKey, pointDeCase, traverseeDe, walkComponentsFrom, walkComponentAt } from './path';
import {
  auContact,
  distanceAuSol,
  EN_DECA_M,
  coteEntier,
  coteSerre,
  footprintTiles,
  footprintN,
  occupiesTile,
  porteParLaScene,
  rayonDeLEntite,
  rayonDuCorps,
  footprintsOverlap,
  distanceDeContact,
} from './footprint';
import { espaceDeLaScene, memeNiveau, type CorpsEnPlace } from './espaceDeLaScene';
import { echelleDe, sceneMetresPerTile } from '../../geometry/grid';
import { estSuspendu, inBattleId, type FilePosee } from './combatants';
import { adversairesEngages } from '../combat/surnombre';
import { cibleDegagee, losClear, pointDeVueDe, type VoileDeVue } from './lineOfSight';
import { sizeGap, tailleCourante } from '../../engine/size';
import type { FormeDeZdE } from '../../engine/magic';
import { requiredTerrains } from '../../engine/ops/passifs';
import { echelleDesDeplacementsSubis, opsDuPorteur } from '../../engine/trauma';
import { isOutOfAction } from '../../engine/poseDesEtats';
import { maxBy } from '../../engine/pick';
import type { Designe } from '../../engine/journal';
import {
  auDepartDeLaLigne,
  zoneCovers,
  type PoseCouverte,
  casesBarrees,
  contourDeLaPart,
  coteDeLaBarriere,
  discTiles,
  barrierePassee,
  poseurDeLaZone,
  zonesEnJeu,
  zoneTargets,
  type BattleZone,
} from './zones';
import { terrainsFermesA } from './passages';
import { memoByRef } from './sceneMemo';
import { casesDansLaPortee, chebyshev, distanceEntre, porteeEnCases, type GridPt } from '../../engine/grid';
import { catalogueDuProcessus } from '../../data/catalogueDuProcessus';
import type { Catalogue } from '../../data/schemas/catalogue/catalogue';

/**
 * Tuiles qui BLOQUENT le déplacement de `mover` : l'empreinte (LDB 15 l.12) de chaque AUTRE
 * combattant, SAUF ceux de Taille STRICTEMENT inférieure au mover — une créature plus grande
 * « dégage les combattants de taille inférieure du chemin, se déplaçant où elle veut »
 * (LDB 85 l.373-374). C'est l'ensemble de TRANSIT (ce qui interrompt le passage). Pour ce qui interdit de
 * FINIR son déplacement (on ne s'arrête jamais sur une autre créature), voir `cannotStopOn`.
 * L'overload `id: string` sert le placement AVANT existence d'un `Combatant` (Taille inconnue,
 * ex. pose d'une invocation dans `summonFlow.ts`) : aucun filtrage de Taille, toutes les
 * empreintes à l'`altitude` du placement (celle de `mover` d'office) bloquent. LDB 85 l.437
 * Au déplacement libre, ni corps ni barrière ne tient de case : ce qui bloque est `MoveEnv.corps` (`moveEnv`).
 */
export function occupied(
  scene: Scene | null, battle: ZonesPosees, mover: Combatant | string, cat: Catalogue,
  altitude: number | undefined = (typeof mover === 'string' ? inBattleId(battle, mover) : mover)?.altitude,
): Set<string> {
  const s = scene?.deplacement === 'libre' ? new Set<string>() : casesTenues(battle.combatants, altitude, barreA(mover, cat), cat);
  // BARRIÈRES (zones authorées/sorts) : leurs cases sont infranchissables pour le mover gaté — point
  // d'injection UNIQUE → tout déplacement (reachable joueur, IA, poussée, téléport) les respecte.
  // Clé z-aware : le `z` PROPRE à chaque tuile de barrière.
  for (const k of tuilesBarrees(scene, battle, typeof mover === 'string' ? inBattleId(battle, mover) : mover, cat)) s.add(k);
  return s;
}

/** La largeur (m) de chaque étendue d'un seul terrain, par case (`tileKey`) : le plus petit côté de ce qu'elle couvre, sans mesure du côté
 *  que coupe le bord de la carte. LDB 42 l.33 */
const largeursDesEtendues = memoByRef((scene: Scene): ReadonlyMap<string, number> => {
  const { w, h } = scene.dimensions, larges = new Map<string, number>();
  for (const { z, tiles } of scene.layers) for (let depart = 0; depart < tiles.length; depart++) {
    if (larges.has(tileKey(depart % w, Math.floor(depart / w), z))) continue;
    const cases = [depart], vues = new Set(cases);
    for (const i of cases) for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const x = i % w + dx, y = Math.floor(i / w) + dy, n = y * w + x;
      if (x < 0 || y < 0 || x >= w || y >= h || vues.has(n) || tiles[n] !== tiles[depart]) continue;
      vues.add(n); cases.push(n);
    }
    const cote = (rangs: number[], bord: number): number => { const a = rangs.reduce((m, n) => Math.min(m, n)), b = rangs.reduce((m, n) => Math.max(m, n)); return a === 0 || b === bord - 1 ? Infinity : b - a + 1; };
    const large = Math.min(cote(cases.map((i) => i % w), w), cote(cases.map((i) => Math.floor(i / w)), h)) * sceneMetresPerTile(scene);
    for (const i of cases) larges.set(tileKey(i % w, Math.floor(i / w), z), large);
  }
  return larges;
});

/** La largeur (m) de l'étendue de terrain où se trouve `p` (`largeursDesEtendues`) ; sans bornes au déplacement libre. */
export const largeurDeLEtendue = (scene: Scene, { x, y, z = 0 }: { x: number; y: number; z?: number }): number =>
  scene.deplacement === 'libre' ? Infinity : largeursDesEtendues(scene).get(tileKey(x, y, z)) ?? 0;

/** La case libre du terrain `terrain` la plus proche de `cases` au-delà de son bord le plus proche de `depuis` ; aucune sans ce terrain, ni au
 *  déplacement libre. HCVM p.503 */
export function caseDansLeTerrain(scene: Scene, terrain: string, depuis: Pt, cases: number, prises: ReadonlySet<string>): Pt | undefined {
  const { w } = scene.dimensions, z = depuis.z ?? 0, echelle = echelleDe(scene);
  const sols = (scene.deplacement === 'libre' ? [] : scene.layers.find((l) => l.z === z)?.tiles ?? []).flatMap((t, i) => (t === terrain ? [{ x: i % w, y: Math.floor(i / w), z }] : []));
  const bord = maxBy(sols, (p) => -distanceEntre(echelle, depuis, p))?.item;
  return bord && maxBy(sols.filter((p) => !prises.has(tileKey(p.x, p.y, p.z))), (p) => -Math.abs(distanceEntre(echelle, bord, p) - cases))?.item;
}

/** Les cases que rien n'ouvre à tous et que `c` foule : celles d'une étendue assez large du terrain qu'une op `offTerrainMod` lui ouvre, et
 *  celles d'un sol de zone que ceux qu'elle concerne sont seuls à fouler. LDB 42 l.33 ; VDM 51 l.154 */
export function casesOuvertesA(c: Combatant, scene: Scene, zones: readonly BattleZone[], combatants: readonly Combatant[], cat: Catalogue): string[] {
  const bornes = opsDuPorteur(c, 'offTerrainMod', cat).flatMap((o) => (o.etendueMinM === undefined ? [] : [{ terrain: o.terrain.id, min: o.etendueMinM }]));
  const eaux = scene.deplacement === 'libre' ? [] : bornes.flatMap(({ terrain, min }) => scene.layers.flatMap((l) => l.tiles.flatMap((t, i) => {
    const k = tileKey(i % scene.dimensions.w, Math.floor(i / scene.dimensions.w), l.z);
    return t === terrain && largeursDesEtendues(scene).get(k)! >= min ? [k] : [];
  })));
  return [...eaux, ...zones.filter((z) => z.sol && z.qui && zoneTargets(z, c, poseurDeLaZone(z, combatants), cat)).flatMap((z) => z.tiles.map((t) => tileKey(t.x, t.y, t.z ?? 0)))];
}

/** Les terrains et les cases (`tileKey`) que `c` foule là où nul autre ne tient : ses terrains d'élection (`requiredTerrains`) et
 *  `casesOuvertesA`. */
export const solsOuvertsA = (c: Combatant, scene: Scene | null, zones: readonly BattleZone[], combatants: readonly Combatant[], cat: Catalogue): string[] =>
  [...requiredTerrains(c, cat, () => 0), ...(scene ? casesOuvertesA(c, scene, zones, combatants, cat) : [])];

type ZonesPosees = Pick<BattleState, 'zones'> & FilePosee;

/** Les zones de `battle` dont le bord peut arrêter `mover`, et celle que lui fait sa laisse (`Combatant.summon`), autour de son ancre du
 *  moment et à chaque étage : ce qu'il l'a déjà passée l'élargit, il ne s'en éloigne pas davantage. VDM 57 l.199 ; VDM 63 l.65, l.151 */
function zonesQuiBornent(scene: Scene | null, battle: ZonesPosees, mover: Combatant | undefined, cat: Catalogue = catalogueDuProcessus()): BattleZone[] {
  const zones = zonesEnJeu({ battle }, cat), { laisse, byId = '' } = mover?.summon ?? {};
  const centre = laisse && laisse.sursis === undefined ? laisse.centre ?? inBattleId(battle, byId)?.pos : undefined;
  if (!scene || !centre || !laisse || !mover?.pos) return zones;
  const echelle = echelleDe(scene), rayon = Math.max(casesDansLaPortee(laisse.metres, echelle), distanceEntre(echelle, mover.pos, centre));
  return [...zones, { label: '', duration: { scale: 'permanent' }, barriere: { deuxSens: true }, tiles: scene.layers.flatMap((l) => discTiles(centre, rayon, l.z, echelle)) }];
}

/** Les tuiles que les barrières ferment à `mover` (`casesBarrees`), en clés z-aware. */
const tuilesBarrees = (scene: Scene | null, battle: ZonesPosees, mover: Combatant | undefined, cat: Catalogue): string[] =>
  casesBarrees(zonesQuiBornent(scene, battle, mover, cat), mover, battle.combatants, scene, cat).flatMap((t) => (t.forme ? [] : [tileKey(t.x, t.y, t.z ?? 0)]));

/** Les corps qui tiennent, au déplacement libre, le bord des barrières de `battle` contre `mover` : le disque entier, ou son pourtour à qui y est
 *  retenu et celui d'une ligne. LDB 48 l.385-391, l.556 */
function corpsDesBarrieres(scene: Scene, battle: ZonesPosees, mover: Combatant, cat: Catalogue): CorpsEnPlace[] {
  const mpt = sceneMetresPerTile(scene), rayonM = rayonDuCorps(mover, mpt, cat);
  return zonesQuiBornent(scene, battle, mover, cat).flatMap((z) => {
    const cote = coteDeLaBarriere(z, mover, battle.combatants, scene, cat);
    return !cote ? [] : z.tiles.flatMap((t): CorpsEnPlace[] => {
      if (!t.forme) return [];
      if (t.forme.kind === 'disque' && cote === 'dehors') return [{ p: t, rayonM: t.forme.rayon * mpt - rayonM }];
      const rayon = t.forme.kind === 'disque' ? t.forme.rayon : 0;
      const contour = contourDeLaPart(rayon ? { ...t, forme: { kind: 'disque', rayon: rayon * (1 + EPAISSEUR_DU_POURTOUR) } } : t);
      return contour.flatMap((a, i) => {
        const b = contour[(i + 1) % contour.length], l = distanceEntre(echelleDe(scene), a, b), n = Math.max(1, Math.ceil(l * mpt / PAS_CONTINU_M));
        const tenu = rayon ? rayon * EPAISSEUR_DU_POURTOUR * mpt : PAS_CONTINU_M;
        return Array.from({ length: rayon ? 1 : n }, (_, k) => ({ p: { ...t, x: a.x + (b.x - a.x) * k / n, y: a.y + (b.y - a.y) * k / n }, rayonM: tenu - rayonM }));
      });
    });
  });
}
/** Ce dont le pourtour d'un disque déborde de lui, en part de son rayon : plus que la demi-corde de deux de ses sommets. */
const EPAISSEUR_DU_POURTOUR = 0.06;

/** Ce que les seules barrières de `battle` ferment à `mover`, sans les corps des autres. */
export const barrieresContre = (scene: Scene, battle: ZonesPosees, mover: Combatant, cat: Catalogue): Pick<MoveEnv, 'blocked' | 'corps'> =>
  ({ blocked: new Set(tuilesBarrees(scene, battle, mover, cat)), corps: scene.deplacement === 'libre' ? corpsDesBarrieres(scene, battle, mover, cat) : undefined });

/**
 * Cases que `mover` peut TRAVERSER mais où il ne peut PAS FINIR son déplacement (« soft-block »,
 * à passer en `noStop` aux fonctions de portée) : les empreintes des créatures de Taille STRICTEMENT
 * inférieure qu'il dégage de son chemin (LDB 85 l.373-374 — il les traverse) sans pour autant pouvoir
 * s'arrêter sur leur case. RAW : on ne FINIT jamais sur la case d'une autre créature ; la SEULE entrée
 * dans la case adverse est la Frappe Mortelle (LDB 85 l.362). Complément de `occupied` (transit) : les
 * créatures de Taille ≥ y sont déjà infranchissables, donc inutiles ici.
 *
 * VIDE si `mover` a une empreinte > 1 : en arrivant, il DÉPLACE les plus petits sous son empreinte
 * (`displaceSmaller`) et peut donc finir en les chevauchant (« se déplaçant où il veut »). Un mover 1×1
 * ne déplace personne → il ne peut finir sur AUCUNE autre créature (les ≥ via `occupied`, les < via ici).
 * Au déplacement libre, ce sont les `MoveEnv.corpsTraverses` (`moveEnv`).
 */
export function cannotStopOn(scene: Scene | null, battle: FilePosee, mover: Combatant, cat: Catalogue): Set<string> {
  // Taille ≥ → déjà dans `occupied` (transit-bloqué).
  return scene?.deplacement === 'libre' ? new Set() : casesTenues(battle.combatants, mover.altitude, traverseSansArret(mover, cat), cat);
}

/** Les combattants qui barrent le passage de `mover` : tout autre, sauf plus petit que lui et qui se laisse déplacer. LDB 85 l.373-374 ; VDM 69 l.208 */
const barreA = (mover: Combatant | string, cat: Catalogue) => (c: Combatant): boolean =>
  typeof mover === 'string' ? c.id !== mover : c.id !== mover.id && !(mover.size !== undefined && sizeGap(tailleCourante(c), tailleCourante(mover), cat) < 0 && echelleDesDeplacementsSubis(c, cat) > 0);

/** Ceux que `mover` traverse sans pouvoir s'y arrêter (`cannotStopOn`). */
const traverseSansArret = (mover: Combatant, cat: Catalogue) => (c: Combatant): boolean =>
  coteEntier(mover, cat) <= 1 && c.id !== mover.id && c.id !== mover.riderId && !barreA(mover, cat)(c);

/** Le combattant a-t-il à `altitude` (absente ou 0 : au sol) un corps posé et debout, que ni la scène (`porteParLaScene`) ni un autre
 *  (`estSuspendu`) ne porte ? LDB 85 l.437 */
const tientSaPlace = (altitude: number | undefined, cat: Catalogue = catalogueDuProcessus()) => (c: Combatant): c is Combatant & { pos: NonNullable<Combatant['pos']> } =>
  (c.altitude ?? 0) === (altitude ?? 0) && !isOutOfAction(c, cat) && !!c.pos && !porteParLaScene(c, cat) && !estSuspendu(c);

/** Les corps à `altitude` des combattants que `retenu` garde (`tientSaPlace`), sur une scène au déplacement libre. */
export const corpsEnPlace = (scene: Scene, combatants: readonly Combatant[], altitude: number | undefined, retenu: (c: Combatant) => boolean, cat: Catalogue): CorpsEnPlace[] =>
  combatants.filter(tientSaPlace(altitude, cat)).filter(retenu).map((c) => ({ p: c.pos, rayonM: rayonDuCorps(c, sceneMetresPerTile(scene), cat) }));

/**
 * Cases TENUES à `altitude` par les combattants que `retenu` garde, en clés z-aware (`path.ts:tileKey`, un combattant
 * n'occupe que SON étage) : l'empreinte (LDB 15 l.12) de chaque combattant positionné et debout. Un combattant
 * dont la scène porte le corps n'en tient aucune, sa `pos` n'étant qu'un point d'ancrage pour le CIBLAGE : une
 * STRUCTURE de siège occupe une ARÊTE (mur), pas l'intérieur de sa case d'ancrage (`wallBetween`/`wallEdges`
 * portent le blocage) ; un navire sur ses ponts (`surSesPonts`, #3686) est ses ponts, où l'on marche (leurs
 * cloisons portent le blocage). Socle de `occupied`, `cannotStopOn` et `translaterFormation`.
 */
export function casesTenues(combatants: readonly Combatant[], altitude: number | undefined, retenu: (c: Combatant) => boolean, cat: Catalogue = catalogueDuProcessus()): Set<string> {
  const s = new Set<string>();
  for (const c of combatants.filter(tientSaPlace(altitude, cat))) {
    if (!retenu(c)) continue;
    for (const t of footprintTiles(c.pos, footprintN(c, cat))) s.add(tileKey(t.x, t.y, c.pos.z ?? 0));
  }
  return s;
}

/** Deux corps posés au même niveau et à la même altitude se chevauchent-ils : leurs empreintes, au déplacement libre leurs disques.
 *  LDB 15 l.12 ; LDB 85 l.437 */
export function seChevauchent(scene: Scene, a: Combatant, b: Combatant, cat: Catalogue): boolean {
  if (!a.pos || !b.pos || (a.altitude ?? 0) !== (b.altitude ?? 0) || !memeNiveau(scene, a.pos, b.pos, cat)) return false;
  if (scene.deplacement !== 'libre') return footprintsOverlap(a.pos, footprintN(a, cat), b.pos, footprintN(b, cat));
  const mpt = sceneMetresPerTile(scene);
  return distanceEntre(echelleDe(scene), a.pos, b.pos) * mpt < rayonDuCorps(a, mpt, cat) + rayonDuCorps(b, mpt, cat) - EN_DECA_M;
}

/** Le pas d'un chemin continu, en mètres (`enPas`). */
const PAS_CONTINU_M = 0.25;

/** `chemin` pas à pas : ses cases sur une grille ; au déplacement libre, ses segments découpés tous les `PAS_CONTINU_M`. */
export function enPas(scene: Scene, chemin: readonly Pt[]): Pt[] {
  if (scene.deplacement !== 'libre') return [...chemin];
  const echelle = echelleDe(scene), pas = PAS_CONTINU_M / sceneMetresPerTile(scene);
  return chemin.flatMap((p, i) => {
    if (!i) return [p];
    const de = chemin[i - 1], n = Math.max(1, Math.ceil(distanceEntre(echelle, de, p) / pas));
    return Array.from({ length: n }, (_, k) => (k === n - 1 ? p : { ...de, x: de.x + (p.x - de.x) * (k + 1) / n, y: de.y + (p.y - de.y) * (k + 1) / n }));
  });
}

/** Le premier pas de `chemin` où le corps de `mover` chevauche l'un de `corps`, et ce corps. */
export function premierHeurt(scene: Scene, mover: Combatant, chemin: readonly Pt[], corps: readonly Combatant[], cat: Catalogue): { pas: number; corps: Combatant } | undefined {
  for (let pas = 1; pas < chemin.length; pas++) {
    const heurte = corps.find((c) => seChevauchent(scene, { ...mover, pos: chemin[pas] }, c, cat));
    if (heurte) return { pas, corps: heurte };
  }
  return undefined;
}

/** Le camp de `active` à son contact (`auContact`), lui compris. LDB 15 l.12. */
export function campAuContact(scene: Scene | null, battle: BattleState, active: Combatant, cat: Catalogue = catalogueDuProcessus()): Combatant[] {
  return battle.combatants.filter((c) => campOf(c) === campOf(active) && (c.id === active.id || auContact(scene, active, c, cat)));
}

/**
 * Contraintes de déplacement de `mover` assemblées en UN point (le seul) : transit (`occupied`),
 * empreinte (`coteEntier`, `coteSerre`), arrêt interdit (`cannotStopOn`). Tout calcul de portée/chemin d'un
 * combattant passe ce `MoveEnv` aux fonctions de `path.ts` → l'invariant « on ne finit pas sur une
 * autre créature » ne peut plus être oublié par un appelant. `jump` n'y est pas : le saut est un geste à part
 * (`sautsDuTour`, `noyau/saut.ts`).
 * Au déplacement libre s'y ajoutent les corps des autres (`corpsEnPlace`), son couple excepté, son rayon, et les
 * barrières, dont le disque arrête son centre.
 */
export function moveEnv(scene: Scene | null, battle: ZonesPosees, mover: Combatant, cat: Catalogue): MoveEnv {
  // `swim` : terrains d'élection du mover (op `offTerrainMod` — `eau` pour Aquatique/Amphibie/Créature
  // marine) qu'il traverse bien que `walkable:false`, et les eaux où il nage (`nage`). Omis si aucun.
  const sols = solsOuvertsA(mover, scene, zonesEnJeu({ battle }, cat), battle.combatants, cat);
  const nage = eauxOuvertesA(mover, sols, cat);
  const swim = [...sols, ...nage?.terrains ?? []];
  const terrainsFermes = terrainsFermesA(mover, cat);
  const traverse = traverseeDe(mover, false, cat), elan = traverseeDe(mover, true, cat);
  const corpsDe = (libre: Scene, retenu: (c: Combatant) => boolean) =>
    corpsEnPlace(libre, battle.combatants, mover.altitude, (c) => c.id !== mover.riderId && c.id !== mover.mountId && retenu(c), cat);
  const rayonM = scene?.deplacement === 'libre' ? rayonDuCorps(mover, sceneMetresPerTile(scene), cat) : null;
  return {
    blocked: occupied(scene, battle, mover, cat), foot: coteEntier(mover, cat), footSerre: coteSerre(mover, sceneMetresPerTile(scene), cat), noStop: cannotStopOn(scene, battle, mover, cat),
    ...(terrainsFermes ? { terrainsFermes } : {}),
    ...(scene && rayonM !== null ? {
      corps: [...corpsDe(scene, barreA(mover, cat)), ...corpsDesBarrieres(scene, battle, mover, cat)], corpsTraverses: corpsDe(scene, traverseSansArret(mover, cat)),
      corpsEcartes: corpsDe(scene, (c) => c.id !== mover.id && !barreA(mover, cat)(c) && !traverseSansArret(mover, cat)(c)), rayonM,
    } : {}),
    ...(swim.length ? { swim: new Set(swim) } : {}),
    ...(nage ? { nage } : {}),
    ...(traverse ? { traverse } : {}),
    ...(elan?.airs !== traverse?.airs || elan?.solides !== traverse?.solides ? { enElan: elan ?? {} } : {}),
  };
}

/** La case d'arrivée d'un franchissement est-elle interdite à `mover` : transit bloqué OU arrêt interdit, les deux
 *  ensembles de son `MoveEnv` (on ne finit jamais sur une autre créature, `cannotStopOn`) ? Au déplacement libre, son
 *  corps y tient-il parmi les autres, sans avoir passé une barrière (`coteDeLaBarriere`) ? */
export function arriveeOccupee(scene: Scene, battle: BattleState, mover: Combatant, to: Pt, cat: Catalogue): boolean {
  const env = moveEnv(scene, battle, mover, cat);
  const passe = scene.deplacement === 'libre' && barrierePassee(zonesQuiBornent(scene, battle, mover, cat), mover, to, battle.combatants, scene, cat);
  if (passe) return true;
  if (scene.deplacement === 'libre') return !espaceDeLaScene(scene, cat).pour(rayonDuCorps(mover, sceneMetresPerTile(scene), cat)).tient(to, [...env.corps ?? [], ...env.corpsTraverses ?? []]);
  const k = tileKey(to.x, to.y, to.z ?? 0);
  return env.blocked.has(k) || !!env.noStop?.has(k);
}

/**
 * Combattant (hors d'action exclu) dont l'empreinte couvre la tuile (x,y) AU MÊME ÉTAGE `z`.
 * Z-AWARE : une STRUCTURE de siège / un mur ancré à z0 (sa `pos` n'est qu'un point d'ANCRAGE de ciblage,
 * cf. `occupied`) n'occupe PAS la case de CHEMIN DE RONDE z1 de mêmes (x,y). Sans ce filtre, survoler/
 * cliquer le dessus d'un rempart viserait la muraille en contrebas → « hors de portée » fantôme et
 * déplacement impossible. SOURCE UNIQUE de « qui est sous cette tuile » pour l'interaction
 * (survol/clic/curseur/clic droit) — remplace les `find(occupiesTile(...))` z-aveugles dispersés. Un navire sur
 * ses ponts (`surSesPonts`) n'est sous aucune : on y marche. Au déplacement libre, celui dont le disque couvre le point
 * au même niveau (`memeNiveau`).
 */
export function combatantAtTile(scene: Scene | null, combatants: Combatant[], x: number, y: number, z = 0, cat: Catalogue = catalogueDuProcessus()): Combatant | undefined {
  const couvre = scene?.deplacement === 'libre'
    ? (c: Combatant, pos: Pt) => distanceEntre(echelleDe(scene), pos, { x, y }) * sceneMetresPerTile(scene) <= rayonDuCorps(c, sceneMetresPerTile(scene), cat)
    : (c: Combatant, pos: Pt) => occupiesTile(pos, footprintN(c, cat), x, y);
  return combatants.find((c) => c.pos && !isOutOfAction(c, cat) && !c.surSesPonts && couvre(c, c.pos) && memeNiveau(scene, c.pos, { x, y, z }, cat));
}

/** Case walkable la plus proche du sol (Z-AWARE, #798) : parcourt les couches dans l'ORDRE authoré
 *  (le sol `z:0` d'abord si présent en tête, comme avant) — une scène sans case libre au sol replie
 *  sur les couches supérieures plutôt que de renvoyer `{0,0}` en dur dessus d'un mur. */
export function findFreeTile(scene: Scene, cat: Catalogue = catalogueDuProcessus()): Pt {
  for (const layer of scene.layers)
    for (let y = 0; y < scene.dimensions.h; y++)
      for (let x = 0; x < scene.dimensions.w; x++)
        if (isWalkable(scene, x, y, layer.z, undefined, cat)) return layer.z ? { x, y, z: layer.z } : { x, y };
  return { x: 0, y: 0 };
}

/** Première case `{x,y}` acceptée en parcourant les ANNEAUX de Chebyshev autour de `origin`, du rayon
 *  `rMin` au rayon `rMax` (ordre : rayon, puis ligne, puis colonne). `undefined` si aucune. */
export function premiereCaseEnAnneaux(origin: { x: number; y: number }, rMin: number, rMax: number, accepte: (x: number, y: number) => boolean): { x: number; y: number } | undefined {
  for (let r = rMin; r <= rMax; r++)
    for (let dy = -r; dy <= r; dy++)
      for (let dx = -r; dx <= r; dx++) {
        const x = origin.x + dx, y = origin.y + dy;
        if (chebyshev({ x, y }, origin) !== r) continue; // seulement l'anneau de rayon r
        if (accepte(x, y)) return { x, y };
      }
  return undefined;
}

/** Ce qu'une place se cherche (m) autour d'un point, et la marche (m) qui y mène. */
const PORTEE_DES_PLACES_M = 32;

/** Au déplacement libre, la place de chacun des corps de `rayonsM` autour de `centre`, dans l'ordre, la plus proche
 *  d'abord : il y tient debout au même niveau, à l'écart des `corps` et des places déjà rendues, et l'on y va à pied. Cherchées
 *  en cercles espacés de deux rayons ; la liste s'arrête au premier corps sans place. LDB 15 l.12 */
export function placesEnCercles(scene: Scene, centre: Pt, rayonsM: readonly number[], corps: readonly CorpsEnPlace[], cat: Catalogue = catalogueDuProcessus()): Pt[] {
  const espace = espaceDeLaScene(scene, cat), cote = espace.coteDe(centre), tenues = [...corps];
  function* cercles(pasM: number): Generator<Pt> {
    yield { x: centre.x, y: centre.y };
    for (let r = pasM; r <= PORTEE_DES_PLACES_M; r += pasM) {
      const n = Math.floor(Math.PI / Math.asin(pasM / 2 / r)), d = porteeEnCases(r, echelleDe(scene));
      for (let i = 0; i < n; i++) yield { x: centre.x + d * Math.cos(2 * Math.PI * i / n), y: centre.y + d * Math.sin(2 * Math.PI * i / n) };
    }
  }
  function place(rayonM: number): Pt | undefined {
    const marche = espace.pour(rayonM), chemins = marche.cheminsDepuis(centre, { budget: PORTEE_DES_PLACES_M });
    for (const p of cercles(2 * (rayonM + EN_DECA_M))) {
      const sol = cote === null ? null : marche.sol(p, cote);
      if (sol === null) continue;
      const pose = pointDeCase(p.x, p.y, espace.pointA(p, sol).z);
      if (marche.tient(pose, tenues) && chemins.cout(pose) !== null) return pose;
    }
  }
  const places: Pt[] = [];
  for (const rayonM of rayonsM) {
    const p = place(rayonM);
    if (!p) break;
    places.push(p);
    tenues.push({ p, rayonM });
  }
  return places;
}

/** `formationDeCombat` au déplacement libre : les places les plus proches du groupe (`placesEnCercles`), les plus avancées
 *  sur le cap au rang de devant quand un rang est déclaré (#4990) ; `null` à qui n'en a pas, et tous à celle du groupe d'où nul
 *  ne marche (`tientEnFormation`). */
function formationLibre(scene: Scene, groupe: Pt, membres: readonly MembreDuRang[], prises: ReadonlySet<string>, cap: Dir8, cat: Catalogue): (Pt | null)[] {
  if (espaceDeLaScene(scene, cat).coteDe(groupe) === null) return membres.map(() => groupe);
  const mpt = sceneMetresPerTile(scene);
  const corps = [...prises].map((k): CorpsEnPlace => {
    const p = tileFromKey(k), tenant = scene.entities.find((e) => tileKey(e.pos.x, e.pos.y, e.z ?? 0) === k);
    return { p, rayonM: tenant ? rayonDeLEntite(tenant, mpt, cat) : rayonDuCorps({}, mpt, cat) };
  });
  const places = placesEnCercles(scene, groupe, membres.map((m) => rayonDuCorps(m, mpt, cat)), corps, cat);
  return auxRangs(membres.map((_, i) => places[i] ?? null), membres, cap);
}

/** Les places `poses`, les plus avancées sur le cap au rang de devant quand un rang est déclaré ; qui n'en a pas est le dernier
 *  du rang de derrière. #4990 */
function auxRangs(poses: (Pt | null)[], membres: readonly MembreDuRang[], cap: Dir8): (Pt | null)[] {
  const { gx, gy } = DIR8_DELTA[cap];
  if (!membres.some((m) => m.rangDeCombat)) return poses;
  const avance = (p: Pt) => p.x * gx + p.y * gy;
  const rang = (arriere: boolean) => membres.flatMap((m, i) => ((m.rangDeCombat === 'derriere') === arriere ? [i] : []));
  const ordre = [...rang(false), ...rang(true)];
  const parAvance = ordre.map((i) => poses[i]).sort((a, b) => (a && b ? avance(b) - avance(a) : +!a - +!b));
  return membres.map((_, i) => parAvance[ordre.indexOf(i)]);
}

/** Une figure tient-elle DEBOUT en (x, y), à l'étage `etage`, celui de `depart` d'office : la case sur la carte, hors
 *  des cases `tenues` (clés `tileKey`, lues à chaque appel), marchable à cet étage (`isWalkable`) et joignable à pied depuis `depart`
 *  (`walkComponentsFrom`). Socle de `formationDeCombat` et de la troupe de l'éditeur (`poserUneTroupe`). PUR. */
export function tientDebout(scene: Scene, depart: Pt, tenues: ReadonlySet<string>, cat: Catalogue = catalogueDuProcessus()): (x: number, y: number, etage?: number) => boolean {
  const { w, h } = scene.dimensions;
  const composantes = walkComponentsFrom(scene, depart, cat);
  return (x, y, z = depart.z ?? 0) => x >= 0 && y >= 0 && x < w && y < h
    && !tenues.has(tileKey(x, y, z)) && isWalkable(scene, x, y, z, undefined, cat)
    && composantes.has(walkComponentAt(scene, x, y, z, cat) ?? -1);
}

/** Où se forme un groupe posté en `groupe` : debout (`tientDebout`), ou, d'où nul ne marche, sur toute case libre de la carte ;
 *  le groupe y est porté, sa coque lui donne sa place à l'ouverture (`installerLesCorps`). MyEdO/game#6102 */
function tientEnFormation(scene: Scene, groupe: Pt, tenues: ReadonlySet<string>, cat: Catalogue = catalogueDuProcessus()): (x: number, y: number) => boolean {
  if (walkComponentsFrom(scene, groupe, cat).size) return tientDebout(scene, groupe, tenues, cat);
  const { w, h } = scene.dimensions;
  return (x, y) => x >= 0 && y >= 0 && x < w && y < h && !tenues.has(tileKey(x, y, groupe.z ?? 0));
}

/** `v` ramené dans les `n` entiers depuis `debut`. */
const dansLIntervalle = (v: number, debut: number, n: number): number => Math.max(debut, Math.min(debut + n - 1, v));

// Le cap de la formation vise le milieu des adversaires. La grille quantifie l'angle
// au huitième de tour le plus proche, pour qu'un décalage d'une case ne fasse pas pivoter tout le front.
export function capDeLaFormation(depart: Pt, cibles: readonly Pt[], defaut: Dir8): Dir8 {
  const x = cibles.reduce((s, p) => s + p.x - depart.x, 0);
  const y = cibles.reduce((s, p) => s + p.y - depart.y, 0);
  return x || y ? secteurDe({ x, y }) : defaut;
}

type MembreDuRang = Pick<Combatant, 'rangDeCombat' | 'size' | 'footprint'>;

/** #4990. Les deux rangs s'étendent de part et d'autre du départ, perpendiculairement
 * au cap. Un membre sans consigne rejoint le front. Les sorties restent indexées dans
 * l'ordre des membres, même quand un arrière précède un avant dans le groupe ; `null` à qui n'a pas de case. */
function enRangs(scene: Scene, groupe: Pt, membres: readonly MembreDuRang[], cap: Dir8, prises: ReadonlySet<string>, cat: Catalogue = catalogueDuProcessus()): (Pt | null)[] {
  const { gx, gy } = DIR8_DELTA[cap];
  const z = groupe.z ?? 0;
  const tenues = new Set(prises);
  const tient = tientEnFormation(scene, groupe, tenues, cat);
  const rayon = Math.max(scene.dimensions.w, scene.dimensions.h);
  const rangs = [false, true].map((arriere) =>
    membres.flatMap((m, index) => (m.rangDeCombat === 'derriere') === arriere ? [index] : []));
  // Chaque rang garde la priorité aux places proches de son centre, sur la même ligne.
  const places = (centre: Pt, n: number): Pt[] => {
    const libres: Pt[] = [];
    for (let i = 0; i <= 2 * rayon && libres.length < n; i++) {
      const ecart = i % 2 ? (i + 1) / 2 : -i / 2;
      const x = centre.x - gy * ecart, y = centre.y + gx * ecart;
      if (tient(x, y)) libres.push({ x, y });
    }
    return libres;
  };
  const centreDuRang = (depart: Pt, profondeur: number) => ({ x: depart.x - profondeur * gx, y: depart.y - profondeur * gy });
  // Chercher une paire de lignes libres avant de poser le premier membre. Au bord,
  // avancer toute la formation d'une case peut suffire à dégager le second rang.
  const tientEnEntier = (depart: Pt) => rangs.every((rang, i) => places(centreDuRang(depart, i), rang.length).length === rang.length);
  let depart = groupe;
  let repli = false;
  if (rangs.every((rang) => rang.length) && !tientEnEntier(groupe)) {
    repli = true;
    // Un pas diagonal entier franchit deux lignes de la grille.
    const pas = gx && gy ? 0.5 : 1;
    for (let d = pas; d <= rayon; d += pas) {
      const libre = [d, -d].map((avance) => ({
        x: groupe.x + gx * Math.ceil(avance), y: groupe.y + gy * Math.floor(avance),
      })).find(tientEnEntier);
      if (libre) { depart = libre; repli = false; break; }
    }
  }
  const poses: (Pt | null)[] = membres.map(() => null);
  for (const [profondeur, rang] of rangs.entries()) {
    const centre = centreDuRang(depart, profondeur);
    const libres = places(centre, rang.length);
    for (const [i, index] of rang.entries()) {
      const p = libres[i] ?? premiereCaseEnAnneaux(centre, 0, rayon + 1, tient);
      if (!p) break;
      tenues.add(tileKey(p.x, p.y, z));
      poses[index] = z ? { ...p, z } : p;
    }
  }
  // Sans deux lignes complètes, les anneaux ont pu trouver une case d'arrière devant le front.
  return repli ? auxRangs(poses, membres, cap) : poses;
}

/**
 * FORMATION des héros sans rang déclaré au début d'un combat : la colonne (`x − 1`, `y + i`) à côté de la position du groupe,
 * à son étage, bornée des deux côtés de chaque axe au rectangle jouable (`rectJouable`). Chaque héros tient debout
 * (`tientEnFormation`) sur une case distincte, hors des cases `prises` (adversaires posés). Une case de la colonne qui ne l'est pas cède la place à la case valable la plus proche du
 * groupe (`premiereCaseEnAnneaux`) ; `null` à qui n'a aucune case valable à l'étage (MyEdO/game#6102). Au déplacement libre,
 * `formationLibre`. `serre` : les cases valables les plus proches du groupe, sans colonne (MyEdO/game#5210). PUR.
 */
export function formationDeCombat(scene: Scene, groupe: Pt, effectif: number | readonly MembreDuRang[], prises: ReadonlySet<string> = new Set(), cap: Dir8 = 'S', cat: Catalogue = catalogueDuProcessus(), serre?: boolean): (Pt | null)[] {
  if (scene.deplacement === 'libre') return formationLibre(scene, groupe, typeof effectif === 'number' ? Array.from({ length: effectif }, () => ({})) : effectif, prises, cap, cat);
  if (!serre && typeof effectif !== 'number' && effectif.some((m) => m.rangDeCombat)) return enRangs(scene, groupe, effectif, cap, prises, cat);
  const n = typeof effectif === 'number' ? effectif : effectif.length;
  const z = groupe.z ?? 0;
  const r = rectJouable(scene);
  const tenues = new Set(prises);
  const tient = tientEnFormation(scene, groupe, tenues, cat);
  const rayon = Math.max(scene.dimensions.w, scene.dimensions.h);
  const out: (Pt | null)[] = Array.from({ length: n }, () => null);
  for (let i = 0; i < n; i++) {
    const colonne = { x: dansLIntervalle(groupe.x - 1, r.x, r.w), y: dansLIntervalle(groupe.y + i, r.y, r.h) };
    const p = !serre && tient(colonne.x, colonne.y) ? colonne : premiereCaseEnAnneaux(groupe, 0, rayon, tient);
    if (!p) break;
    tenues.add(tileKey(p.x, p.y, z));
    out[i] = z ? { ...p, z } : p;
  }
  return typeof effectif === 'number' ? out : auxRangs(out, effectif, cap);
}

/** Les cases du rectangle `r`, ligne à ligne. */
export const casesDuRect = (r: RectDeCases): Pt[] => Array.from({ length: r.w * r.h }, (_, i) => ({ x: r.x + (i % r.w), y: r.y + Math.floor(i / r.w) }));

/** Le point `p` est-il sur une case du rectangle `r` ? */
export function inRect(p: Pt, r: { x: number; y: number; w: number; h: number }): boolean {
  return p.x >= r.x - 0.5 && p.x < r.x + r.w - 0.5 && p.y >= r.y - 0.5 && p.y < r.y + r.h - 0.5;
}

/** Le pas droit de `de` à `p` met-il un corps dans la zone `rect`, à son étage : il s'y pose, ou, au déplacement libre,
 *  il la traverse depuis le dehors ? */
export function entreDansLaZone(scene: Scene, rect: { x: number; y: number; z?: number; w: number; h: number }, p: Pt, de: Pt = p, cat: Catalogue = catalogueDuProcessus()): boolean {
  const auNiveau = (q: Pt) => memeNiveau(scene, { x: q.x, y: q.y, z: rect.z ?? 0 }, q, cat);
  if (inRect(p, rect)) return auNiveau(p);
  if (scene.deplacement !== 'libre' || (inRect(de, rect) && auNiveau(de))) return false;
  const coins = [[0, 0], [rect.w, 0], [rect.w, rect.h], [0, rect.h]].map(([dx, dy]) => ({ x: rect.x + dx - 0.5, y: rect.y + dy - 0.5 }));
  return coins.some((c, i) => {
    const t = croisement(de, p, c, coins[(i + 1) % 4]);
    return t !== undefined && auNiveau({ x: de.x + (p.x - de.x) * t, y: de.y + (p.y - de.y) * t, z: (de.z ?? 0) + ((p.z ?? 0) - (de.z ?? 0)) * t });
  });
}

/**
 * PRIMITIVE de géométrie d'aire PARTAGÉE (`distanceEntre`) : les combattants POSITIONNÉS à ≤ `radiusTiles` unités
 * du plan de `center`, du plus proche au plus loin, après un `filter` optionnel (groupe/vivant/exclusion). SOURCE
 * UNIQUE du motif « collecter les combattants dans un rayon PUIS appliquer un effet par cible » — l'ORCHESTRATEUR
 * d'aire partagé par TOUS les systèmes à effet de zone, quel que soit leur applicateur (pluggable) :
 *  - résolveur d'aire des munitions (`combatArea` : terre = rayon métrique, applique le pipeline d'arme) ;
 *  - souffle de zone (`zoneBlast`, effets/ : applique des `GameOp[]` via `applyOps`) ;
 *  - manœuvres de créature (`resolveManeuver`, combatManeuvers : Souffle/Hurlement, applique `TriggeredEffect`) ;
 *  - effets DÉCLENCHÉS d'aire (`TriggeredEffect.on = {near, radiusM}`, triggeredEffects : tout
 *    Trait/Talent/Atout/État qui pose une zone SOURCE-AGNOSTIQUE → `GameOp[]` à chaque cible).
 * Le tri par distance sert le plafond « N plus proches » (Tir de zone) ; les autres applicateurs sont
 * insensibles à l'ordre (effet indépendant par cible). `dist` (défaut : du centre au corps du combattant, `distanceAuSol`,
 * Z-AWARE #798) est surchargeable pour une distance entre deux corps (`distanceDeCombat`), celle des effets déclenchés
 * d'aire centrés sur un combattant.
 * CHOIX z du défaut : une aire de zone (souffle, munition, zone déclenchée) est HORIZONTALE — elle ne
 * porte qu'un centre `Pt` (jamais de portée verticale à mesurer) ; le défaut ne compte donc QUE les
 * combattants du MÊME étage que `center` (`memeNiveau`), les autres valant `Infinity` (hors rayon,
 * quel que soit `radiusTiles`) — un souffle posé au sol n'atteint plus un défenseur de muraille au-dessus.
 * Un appelant qui veut une vraie distance 3D (Taille + hauteur) passe `distanceDeCombat` en `dist`, comme
 * `triggeredEffects.ts` (centre = position d'un combattant, donc déjà au bon étage).
 * `altitude` : celle du corps où l'aire est posée (`Combatant.altitude`), absente ou 0 pour une aire au sol ; quelle que
 * soit `dist`, qui n'est pas à cette altitude est hors de l'aire. LDB 85 l.437
 */
export function combatantsWithinRadius(
  scene: Scene | null, center: Pt, altitude: number | undefined, radiusTiles: number, combatants: readonly Combatant[], filter?: (c: Combatant) => boolean,
  dist?: (center: Pt, c: Combatant) => number, cat: Catalogue = catalogueDuProcessus(),
): Combatant[] {
  const ecart = dist ?? ((ctr, c) => (memeNiveau(scene, ctr, c.pos!, cat) ? distanceAuSol(scene, { pos: ctr }, { ...c, pos: c.pos! }, cat) : Infinity));
  return combatants
    .filter((c) => c.pos && (c.altitude ?? 0) === (altitude ?? 0) && ecart(center, c) <= radiusTiles && (!filter || filter(c)))
    .sort((a, b) => ecart(center, a) - ecart(center, b));
}

/** Les combattants de `pool` que la pose couvre, encore au combat ou que retient `admis`, à son altitude, hors de qui se tient au `depart` de sa
 *  ligne. LDB 47 l.28 ; LDB 85 l.437 */
export function occupants(scene: Scene | null, pool: readonly Combatant[], { centre, cases }: PoseCouverte, cat: Catalogue, depart?: { forme: FormeDeZdE; origine: Pt }, admis: (c: Combatant) => boolean = (c) => !isOutOfAction(c, cat)): Combatant[] {
  return pool.filter((c) => admis(c) && zoneCovers({ tiles: cases, altitude: centre.altitude }, c, scene, cat)
    && !(depart && auDepartDeLaLigne(depart.forme, depart.origine, c)));
}

/** Les adversaires en action d'`auteur` que son choix peut désigner : Engagés avec lui, à `portee` mètres de lui ou de la
 *  `cible` qu'ils entourent, en Ligne de Vue à travers `voile`. HEPG 30 ; TOS 28 l.180 ; TOS 29 ; SWC 04 l.147 */
export function adversairesADesigner({ scene, combatants, voile }: { scene: Scene | null; combatants: readonly Combatant[]; voile: VoileDeVue }, auteur: Combatant, { engages, portee, enVue, autourDeLaCible }: { engages?: true; portee?: number; enVue?: true; autourDeLaCible?: true }, cible: Combatant | undefined, cat: Catalogue): Combatant[] {
  const depuis = auteur.pos;
  const centre = autourDeLaCible ? garanti(cible, 'autourDeLaCible', 'cible du Flow') : auteur;
  const auContactDe = engages && adversairesEngages({ active: auteur, battle: { combatants } }, cat);
  return !depuis ? [] : combatants.filter((c) => c.pos && c !== (autourDeLaCible && cible) && !isOutOfAction(c, cat) && effectivelyHostile(auteur, c)
    && (!auContactDe || auContactDe.includes(c))
    && (portee === undefined || distanceDeContact(scene, centre, c, cat) * sceneMetresPerTile(scene) <= portee)
    && (!enVue || !scene || cibleDegagee(scene, pointDeVueDe(auteur, depuis), c, (de, vers) => losClear(scene, de, vers, voile, cat), cat)));
}
/** Cosinus du demi-angle du champ de vision avant : 67,5°, la largeur des trois directions avant d'une grille. LDB 14 l.62 */
const COS_DU_FRONT = Math.cos((3 * Math.PI) / 8);

/** Flanc/dos (LDB 14 l.62) : l'attaquant, dans la direction `vers` (`directionDesCorps`), frappe-t-il hors du champ de
 *  vision avant du défenseur ? */
export function isFlankOrRear(targetFacing: Dir8, vers: GridPt): boolean {
  return cosAuCap(targetFacing, vers) < COS_DU_FRONT - 1e-9;
}
/** Le cosinus de l'angle entre le cap `cap` et la direction `vers`. */
const cosAuCap = (cap: Dir8, vers: GridPt): number => {
  const axe = DIR8_DELTA[cap];
  return (axe.gx * vers.x + axe.gy * vers.y) / (Math.hypot(axe.gx, axe.gy) * Math.hypot(vers.x, vers.y));
};
/** La direction `vers` est-elle droit derrière qui regarde au cap `cap`, à un demi-octant près ? AA 62 l.40 */
export const estDroitDerriere = (cap: Dir8, vers: GridPt): boolean => cosAuCap(cap, vers) <= -Math.cos(Math.PI / 8) + 1e-9;

/** Instantané de `annulerLeDeplacement` (R6/LOT 6, #199) : ce que capture le PREMIER segment de Mouvement (ou de
 *  poussée d'engin, `pushCommitTile`) du Tour, pour tout défaire tant qu'aucune Action n'a été prise —
 *  positions de TOUS les combattants (un grand/une poussée a pu en déplacer d'autres), orientation,
 *  `movedPreAction`, les deux réserves de déplacement, la visée de chacun et le `loseNextMovement` que la poussée pose sur les servants (siegePush.ts). */
export interface MoveSnapshot {
  pos: Record<string, Pt>;
  facing: Record<string, Dir8>;
  movedPreAction: boolean;
  reserveDeMouvement: BattleState['reserveDeMouvement'];
  moveDeFuite: BattleState['moveDeFuite'];
  loseNextMovement: Record<string, EffectSource | undefined>;
  /** La visée que le Mouvement gâche, retirée d'ici quand un autre geste la gâche aussi (`gacherLaVisee`). CRB 036 l.175 */
  visee: Record<string, Combatant['aiming']>;
  /** L'allure des montures avant le segment (`noterLAllure`). EDOC 043 l.47 */
  allures: Record<string, Combatant['conduite']>;
  /** L'engin que le segment a poussé. */
  poussee?: Designe;
}

/** Capture `MoveSnapshot` — SOURCE UNIQUE, réutilisée par `cliquerLaCaseDuCombat`/`moveAttack`/`pushCommitTile`
 *  pour que `annulerLeDeplacement` défasse TOUJOURS exactement ce qu'un premier segment a posé. */
export function captureMoveSnapshot(battle: BattleState, facing: Record<string, Dir8>): MoveSnapshot {
  return {
    pos: Object.fromEntries(battle.combatants.filter((c) => c.pos).map((c) => [c.id, { ...c.pos! }])),
    facing: { ...facing },
    movedPreAction: battle.movedPreAction,
    reserveDeMouvement: battle.reserveDeMouvement,
    moveDeFuite: battle.moveDeFuite,
    loseNextMovement: Object.fromEntries(battle.combatants.map((c) => [c.id, c.loseNextMovement])),
    visee: Object.fromEntries(battle.combatants.map((c) => [c.id, c.aiming])),
    allures: Object.fromEntries(battle.combatants.filter((c) => !isVehicle(c)).map((c) => [c.id, c.conduite])),
  };
}
