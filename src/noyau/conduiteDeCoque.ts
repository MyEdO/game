/**
 * LA CONDUITE D'UN VÉHICULE ATTELÉ en combat : sa coque garde cap et allure d'un Tour à l'autre (`Combatant.conduite`),
 * avance par le geste de qui le conduit (op `avancerLaCoque`) ou d'office au franchissement du Round
 * (`avancerLesCoquesLancees`), et reçoit de lui un virage, une allure, un écart ou l'arrêt (op `conduire`). Le déplacement et
 * le virage sont ceux du navire posé (`avancerLeNavire`, `virerLeNavire`, `shipManeuver.ts`). SWC 05 l.31-43, l.101-111,
 * l.141, l.161 ; #7491
 *
 * L'engin que meut sa réserve (`vehicles.json › marche`) suit le tracé de son conducteur (`suivreLeTrace`), un pas par point, ou
 * court tout droit de toute sa réserve (`direction` de l'op). EW 17 l.20 ; EW 18 l.31-35
 */
import { sansLesEntites } from './monde/sceneDeLaPartie';
import { entreeDe, type Catalogue } from '../data/schemas/catalogue/catalogue';
import { catalogueDu } from '../engine/catalogueDu';
import { cannotDefend } from '../engine/porteeDUnTest';
import { isOutOfAction, retirerLEtat } from '../engine/poseDesEtats';
import { defenseDuVehicule, isVehicle, metresParPoint, seDeplace, voieEnVigueur } from '../engine/coque';
import { EMPTY_FLOW, flowFromEffects, testFlow } from '../engine/flowCore';
import { caracDuCombattant, valeurSansTirage } from '../engine/formule';
import { buildWeapon } from '../engine/items/arme';
import { ficheDeLaCoque, hullNavalTraits } from '../engine/navalTraits';
import { nomDe } from '../engine/nom';
import { mouvementDeLAttelage } from '../engine/mountTravel';
import type { Possession } from '../engine/possession';
import { casesDansLaPortee, distanceEntre } from '../engine/grid';
import { etatDeLaJauge, jaugeDuCatalogue } from '../engine/jauges';
import type { GameOp } from '../data/schemas/grammaire/mecanique/typesDesOps';
import { rangeesDeRegle, testDeRegle } from '../engine/reglesChiffrees';
import { campOf } from '../engine/relations';
import { isInanimate, structureFaceCells } from '../engine/structures';
import { estJete, hydrateTR, issueAgregee, type TestResult } from '../engine/tests';
import type { Combatant, Weapon } from '../engine/types';
import { armeSousLaConsequence } from '../engine/weaponDamage';
import { echelleDe, echelleDuFait, sceneMetresPerTile } from '../geometry/grid';
import { DIR8_DELTA, DIR8_ORDER, rotateDir8, type Dir8 } from '../geometry/dir8';
import { t } from '../i18n';
import type { PlayerText } from '../i18n/playerText';
import { dataLabel } from '../data/schemas/dataLabel';
import { derivedStake } from '../data/schemas/catalogue/enjeuDeCascade';
import { refLabel } from '../data/schemas/catalogue/libelles';
import type { Effect } from '../data/schemas/defs-scenes/effets';
import { garanti } from '../lib/garanti';
import { chargerLAttelage } from './attelage';
import { bus, EVT } from './bus';
import { emitCombatEvent } from './combatEvents';
import { humanizeFlow } from './codex/mots/flux';
import { collapseStructure } from './combat/critiqueDeStructure';
import { runCombatFlow } from './combat/triggeredTest';
import { comptePorteursDeSuite, jouerLesClotures } from './effets/suites';
import { enfilerAuJournal } from './effets/journal';
import { payerDeLaReserve } from './effets/ops';
import { evDuGeste, journaliser } from './combatLog';
import { touchActors } from './combatOrParty';
import { removeEntities } from './combatPlacement';
import { piloteQuiSOppose } from './altitudeDuVol';
import type { BattleState } from './etatDeBataille';
import type { Jeu } from './etat';
import type { CatalogueDeLaPartie } from './machinerieDuNoyau';
import type { Get, Set } from './flowTypes';
import { auContact, entiteFootTiles, footprintN, footprintTiles } from './monde/footprint';
import { tileKey, type Pt } from './monde/path';
import { setStructureDown, type Scene } from './monde/scene';
import { inBattleId } from './monde/combatants';
import {
  bordDe,
  shipOfCrew,
  stationTenue,
  vehiculeDeBord,
  quiConduit,
} from './monde/shipPostes';
import { terrainSousLeCorps } from './monde/spawn';
import { terrainEntree } from './monde/terrain';
import { corpsQuiPorte } from './mount';
import { capEnCombat, provenanceDesNavires } from './planDeNavire';
import { auPasEnCombat, vehiculeHorsDUsage } from './problemeDeVehicule';
import { idDansLaSequence, jouerLaSequence, monoStep, pushChoice } from './rollSeam';
import { surfaceOf } from './surfaceDesJets';
import { refuserGeste } from './refusVisible';
import { laCoqueTient, porterLaCoque, viragesAdmis } from './shipManeuver';
import type { FragmentDeTables, PartDeTable } from './tablesPosees';

/** Qui jette la défense quand `attaquant` frappe `cible` en mêlée : elle-même ; pour un véhicule, qui tient la station d'où il
 *  se défend (`quiConduit`), à défaut le pilote qui s'y oppose (`piloteQuiSOppose`), sauf contre un assaillant à son bord,
 *  équipier ou sur ses ponts ; personne pour tout autre objet. DPG 28 l.23 ; EW 19 l.116 */
export function quiDefend(s: Pick<Jeu, 'scene' | 'battle'> & Partial<CatalogueDeLaPartie>, attaquant: Combatant, cible: Combatant): Combatant | undefined {
  const { battle, scene } = s, cat = catalogueDu(s);
  if (!isVehicle(cible)) return isInanimate(cible) ? undefined : cible;
  if (!battle || cible.crewIds?.includes(attaquant.id)) return undefined;
  const pont = attaquant.pos && scene ? provenanceDesNavires(scene, cat).cases.get(tileKey(attaquant.pos.x, attaquant.pos.y, attaquant.pos.z ?? 0)) : undefined;
  if (pont === cible.id) return undefined;
  return defenseDuVehicule(cible, cat) ? quiConduit(battle.combatants, cible, cat) : piloteQuiSOppose(s, cible);
}

/** L'attelage en ligne de `coque` : toutes les bêtes qui y tiennent la station d'une de ses propulsions par des bêtes, en
 *  état et au nombre que le véhicule demande ; aucune sinon. SWC 05 l.161 ; EDOC 044 l.52-62 */
function attelageEnLigne({ combatants }: Pick<BattleState, 'combatants'>, coque: Combatant, cat: Catalogue): Combatant[] {
  for (const p of entreeDe('vehicles', coque.creatureId, cat)?.propulsions ?? []) {
    const station = entreeDe('propulsions', p.propulsion.id, cat)?.station?.id;
    if (!('betes' in p) || !station) continue;
    const betes = combatants.filter((c) => stationTenue(combatants, c, cat)?.id === station && shipOfCrew(combatants, c.id)?.id === coque.id);
    if (betes.length >= p.betes.min && betes.every((c) => !isOutOfAction(c, cat))) return betes;
  }
  return [];
}

/** L'attelage de `coque` peut-il la tirer (`attelageEnLigne`) ? SWC 05 l.161 */
export const attelageComplet = (battle: Pick<BattleState, 'combatants'>, coque: Combatant, cat: Catalogue): boolean =>
  attelageEnLigne(battle, coque, cat).length > 0;

/** L'allure la plus haute de `coque`, en points de Mouvement : deux fois celui qu'imprime sa fiche, à défaut celui de sa bête
 *  la plus lente sous sa charge (`maison`, `conduite-de-coque`), nulle sans attelage en ligne ou hors d'usage. SWC 05 l.11-13, l.95, l.161 */
const allureMaximale = (battle: Pick<BattleState, 'combatants'>, possessions: Possession[], coque: Combatant, cat: Catalogue): number => {
  const betes = vehiculeHorsDUsage(coque, cat) ? [] : attelageEnLigne(battle, coque, cat);
  if (!betes.length) return 0;
  const propre = entreeDe('vehicles', coque.creatureId, cat)?.propulsions?.find((p) => 'betes' in p)?.m;
  if (propre !== undefined) return 2 * propre;
  const gens = bordDe(battle.combatants, coque, cat)?.gens ?? [];
  return 2 * mouvementDeLAttelage(chargerLAttelage(possessions, { id: coque.id, vehicleId: garanti(coque.creatureId, coque.id, 'fiche du véhicule') }, betes, gens, cat), cat);
};

/** Les mètres d'un point de Mouvement de `coque`, sur sa première voie (`metresParPoint`). SWC 05 l.33 */
const metresDuPoint = ({ creatureId }: Combatant, cat: Catalogue): number => metresParPoint(voieEnVigueur({ creatureId, voie: undefined }, undefined, cat), cat);

/** Les cases d'un véhicule de `scene` à l'allure `allure`. SWC 05 l.33 */
const casesDeLAllure = (scene: Scene | null, coque: Combatant, allure: number, cat: Catalogue): number =>
  casesDansLaPortee(metresDuPoint(coque, cat) * allure, echelleDe(scene));

/** L'allure de `coque`, ramenée à celle que son attelage tient (`allureMaximale`). */
const allureTenue = (battle: Pick<BattleState, 'combatants'>, possessions: Possession[], coque: Combatant, cat: Catalogue): number =>
  Math.min(coque.conduite?.allure ?? 0, allureMaximale(battle, possessions, coque, cat));

/** `coque`, lancée ou menée plus vite que le pas, le paie si son état le veut (`onAllureForcee`). EDOC 044 l.99 */
function forcer(get: Get, set: Set, coque: Combatant): void {
  const { battle, catalogue: cat } = get();
  if (battle && !auPasEnCombat(coque, cat)) emitCombatEvent('onAllureForcee', { get, set, battle, self: coque, sink: (e) => enfilerAuJournal(get, set, [e], coque.id) });
}

/** Ce que chaque État de `coque` lui fait payer d'une allure plus vive que le pas (`onAllureForcee`). EDOC 044 l.99 */
export const prixDeLAllure = (coque: Combatant, cat: Catalogue) =>
  coque.conditions.flatMap(({ id }) => entreeDe('etats', id, cat) ?? []).flatMap(({ label, effects }) =>
    (effects ?? []).flatMap(({ trigger, flow }) => (trigger === 'onAllureForcee' ? [{ etat: dataLabel(label), flow }] : [])));

/** L'allure `quoi`, plus vive que le pas, dite avec son prix (`prixDeLAllure`). EDOC 044 l.99 */
export const allurePayee = (coque: Combatant, quoi: PlayerText, cat: Catalogue): PlayerText =>
  prixDeLAllure(coque, cat).reduce((dit, { etat, flow }) => t('opt.conduite.forcee', { allure: dit, etat, effet: humanizeFlow(flow, [], cat) }), quoi);

/** Les États de `coque` qui ferment sa conduite (`gating.action`). EDOC 044 l.103 */
const emballements = (coque: Combatant, cat: Catalogue) =>
  coque.conditions.flatMap(({ id }) => entreeDe('etats', id, cat) ?? []).filter(({ gating }) => gating?.action === 'none');

/** `coque` à l'arrêt : nul n'a plus à la reprendre (`maison`). EDOC 044 l.103 */
function arreter(get: Get, set: Set, coque: Combatant): void {
  coque.conduite = { ...coque.conduite, allure: 0 };
  for (const { id } of emballements(coque, get().catalogue)) enfilerAuJournal(get, set, retirerLEtat(coque, id, 'tous', get().catalogue), coque.id);
}

/** Un obstacle arrête `coque`, que nul n'a reprise : elle subit la fin de l'État à cette allure (`maison`). EDOC 044 l.103 */
function heurter(get: Get, set: Set, coque: Combatant): void {
  const { catalogue: cat } = get();
  for (const { id, label, aLEcheance } of emballements(coque, cat)) {
    enfilerAuJournal(get, set, retirerLEtat(coque, id, 'tous', cat), coque.id);
    if (aLEcheance) runCombatFlow({ get, set, target: coque, caster: coque, label, opsCtx: { label, source: { kind: 'etat', id } } }, aLEcheance);
  }
}

/** `coque` finit au Round `round` son avance à `allure` ; ce qui l'arrête (`arretee`) la laisse à l'arrêt (`maison`).
 *  SWC 05 l.101 */
function acheverLAvance(get: Get, set: Set, coque: Combatant, round: number, allure: number, arretee: boolean): void {
  coque.conduite = { allure, avanceAuRound: round };
  if (arretee) heurter(get, set, coque);
  if (arretee || !allure) arreter(get, set, coque);
  else forcer(get, set, coque);
  set(touchActors(get()));
}

/** `coque` avance de son allure une fois par Round, le long de son cap ; ce qui l'arrête, ou un attelage incomplet, la laisse à
 *  l'arrêt (`maison`). SWC 05 l.101-105, l.161 */
function avancer(get: Get, set: Set, coque: Combatant): void {
  const { battle, catalogue: cat } = get();
  if (!battle || coque.conduite?.avanceAuRound === battle.round) return;
  const allure = allureTenue(battle, get().possessions, coque, cat);
  const cases = casesDeLAllure(get().scene, coque, allure, cat);
  const parcourues = cases > 0 ? get().avancerLeNavire(coque.id, cases) : 0;
  acheverLAvance(get, set, coque, battle.round, allure, parcourues < cases);
}

type Visee = NonNullable<Extract<GameOp, { op: 'avancerLaCoque' }>['vers']>;

/** La course de `coque` au cap `cap` ce Round, `cases` au plus, `cible` ne la gênant pas : ses ancres praticables depuis la case où
 *  elle est, chacune à son rang. SWC 05 l.101, l.141 */
function courseAuCap(scene: Scene, battle: BattleState, coque: Combatant, cible: Combatant, cap: Dir8, cases: number, cat: Catalogue): { rang: number; pos: Pt }[] {
  const depart = garanti(coque.pos, coque.id, 'case de la coque'), { gx, gy } = DIR8_DELTA[cap];
  const pas = scene.deplacement === 'libre' ? 1 / Math.hypot(gx, gy) : 1;
  const porteur = corpsQuiPorte(battle.combatants, cible, cat);
  const sansCible = { combatants: battle.combatants.filter((c) => corpsQuiPorte(battle.combatants, c, cat) !== porteur) };
  const a = (rang: number) => ({ rang, pos: { ...depart, x: depart.x + gx * pas * rang, y: depart.y + gy * pas * rang } });
  const course = [a(0)];
  for (let ici = course[0]; ici.rang < cases; ici = course[course.length - 1]) {
    const suivante = a(Math.min(cases, ici.rang + 1));
    if (!laCoqueTient(scene, sansCible, coque, ici.pos, suivante.pos, cat)) break;
    course.push(suivante);
  }
  return course;
}

/** La route de `coque` au virage `virage`, jusqu'où `cible` ne la gêne pas : ses ancres, le rang où elle est au contact de `cible`
 *  sur le point de la couvrir (`contact`), ou la jouxte et passe sans jamais la couvrir (`flanc`). SWC 05 l.141 */
function routeAuCap(scene: Scene, battle: BattleState, coque: Combatant, cible: Combatant, cap: Dir8, cases: number, vers: Visee, cat: Catalogue): { rang: number; chemin: Pt[] } | null {
  const porteur = corpsQuiPorte(battle.combatants, cible, cat);
  const course = courseAuCap(scene, battle, coque, cible, cap, cases, cat), pas = course.slice(1);
  const couvre = pas.findIndex(({ pos }, i) => !laCoqueTient(scene, battle, coque, course[i].pos, pos, cat));
  const arrivee = vers === 'contact' ? couvre : couvre < 0 ? pas.findIndex((_, i) => auContact(scene, { ...coque, pos: course[i].pos }, porteur, cat)) : -1;
  return arrivee < 0 ? null : { rang: course[arrivee].rang, chemin: course.map(({ pos }) => pos) };
}

/** Comment `coque` mène à `cible` ce Round (`routeAuCap`) : le plus petit virage, en crans d'octant signés jusqu'à 90°, dont la route
 *  l'atteint, les cases jusque-là et les ancres de toute la course ; `null` à l'arrêt, sans attelage en ligne, déjà avancée, ou hors de sa route. Prédicat
 *  UNIQUE du ciblage `surLaRoute` : le survol, le clic, l'IA et l'op `avancerLaCoque`. SWC 05 l.139-141 */
export function routeVers(scene: Scene | null, battle: BattleState, possessions: Possession[], coque: Combatant, cible: Combatant, vers: Visee, cat: Catalogue): { virage: number; cases: number; chemin: Pt[] } | null {
  const cap = capEnCombat({ scene, catalogue: cat }, coque.id);
  if (!scene || !cap || !coque.pos || !cible.pos || coque.conduite?.avanceAuRound === battle.round) return null;
  const cases = casesDeLAllure(scene, coque, allureTenue(battle, possessions, coque, cat), cat);
  if (cases <= 0) return null;
  for (const virage of [...viragesAdmis(scene, coque.id, cat)].sort((x, y) => Math.abs(x) - Math.abs(y))) {
    const route = routeAuCap(scene, battle, coque, cible, rotateDir8(cap, virage), cases, vers, cat);
    if (route) return { virage, cases: route.rang, chemin: route.chemin };
  }
  return null;
}

/** L'arme de choc de `coque` contre `cible` (`vehicles.json › choc`), sous ce que ses Améliorations y changent
 *  (`naval-traits.json › choc`) : de mêlée, sans Bonus de Force, Inoffensive, ses Dégâts lus sur le Mouvement parcouru du Tour
 *  entier, la course en cours finie ou celle qui y mène ; celle d'un engin que meut sa réserve frappe sans retenue, à la Taille de
 *  l'engin ; `undefined` sans choc ou sans course. SWC 05 l.73, l.83, l.125-132 ; EW 18 l.39 */
export function armeDeChoc({ scene, battle, possessions }: { scene: Scene | null; battle: BattleState | null; possessions: Possession[] }, coque: Combatant, cible: Combatant, cat: Catalogue): Weapon | undefined {
  const choc = entreeDe('vehicles', coque.creatureId, cat)?.choc, cap = capEnCombat({ scene, catalogue: cat }, coque.id);
  if (!choc || !scene || !battle || !cap) return undefined;
  const cases = casesDeLAllure(scene, coque, allureTenue(battle, possessions, coque, cat), cat), parcouru = coque.conduite?.parcouru, engin = !!marcheDe(coque, cat);
  let courues: number;
  if (engin) courues = parcouru ?? 0;
  else if (parcouru === undefined) {
    const route = routeVers(scene, battle, possessions, coque, cible, 'contact', cat);
    if (!route) return undefined;
    courues = Math.min(cases, route.chemin.length - 1);
  } else {
    const reste = courseAuCap(scene, battle, coque, cible, cap, cases - parcouru, cat);
    courues = parcouru + reste[reste.length - 1].rang;
  }
  const mouvement = Math.floor(courues * sceneMetresPerTile(scene) / metresDuPoint(coque, cat));
  const arme = buildWeapon({
    label: t('arme.choc'), type: 'melee', uid: `choc:${coque.id}`, qualities: engin ? [] : [{ id: 'inoffensive' }],
    damage: { plusBF: false, flat: valeurSansTirage(choc, { ...caracDuCombattant(coque, cat), mouvement: () => mouvement }, cat) },
  });
  return hullNavalTraits(coque, cat).reduce((w, { id }) => armeSousLaConsequence(w, entreeDe('navalTraits', id, cat)?.choc), arme);
}

/** `coque` vire et avance jusqu'à `cible` (`routeVers`), son allure gardée. SWC 05 l.141 */
function commencerLAvance(get: Get, set: Set, coque: Combatant, cible: Combatant, vers: Visee): void {
  const { battle, scene, catalogue: cat } = get();
  const route = battle && routeVers(scene, battle, get().possessions, coque, cible, vers, cat);
  if (!route) return;
  if (route.virage) get().virerLeNavire(coque.id, route.virage);
  const parcouru = route.cases > 0 ? get().avancerLeNavire(coque.id, route.cases) : 0;
  coque.conduite = { allure: allureTenue(battle, get().possessions, coque, cat), avanceAuRound: battle.round, parcouru };
  forcer(get, set, coque);
  set(touchActors(get()));
}

/** `coque` finit l'avance commencée ce Round (`commencerLAvance`), `cible` ne l'arrêtant plus ; ce qui l'arrête la laisse à
 *  l'arrêt (`maison`). SWC 05 l.141 */
function finirLAvance(get: Get, set: Set, coque: Combatant, cible: Combatant | undefined): void {
  const { battle, scene, catalogue: cat } = get(), conduite = coque.conduite;
  if (!battle || conduite?.parcouru === undefined || conduite.avanceAuRound !== battle.round) return;
  const allure = allureTenue(battle, get().possessions, coque, cat), reste = casesDeLAllure(scene, coque, allure, cat) - conduite.parcouru;
  const parcourues = reste > 0 ? get().avancerLeNavire(coque.id, reste, undefined, cible && [cible.id]) : 0;
  acheverLAvance(get, set, coque, battle.round, allure, parcourues < reste);
}

/** Ce que la réserve de `coque` lui fait parcourir (`vehicles.json › marche`), ses points et la jauge qui les tient ; `undefined`
 *  pour un véhicule que sa réserve ne meut pas. EW 18 l.31-35 */
export function marcheDe(coque: Combatant | undefined, cat: Catalogue) {
  const fiche = ficheDeLaCoque(coque, cat);
  if (!coque || !fiche?.marche || !fiche.reserve) return undefined;
  const { reserve } = fiche, jauge = jaugeDuCatalogue(reserve.id, cat);
  return { ...fiche.marche, reserve, jauge: dataLabel(jauge.label), points: Math.max(0, etatDeLaJauge(coque.jauges, jauge).score) };
}
type Marche = NonNullable<ReturnType<typeof marcheDe>>;

/** Un pas d'un tracé : le sens où son point mène l'engin, puis son virage, en crans d'octant signés. Un tracé s'écrit
 *  `sens:virage`, un pas par point, séparés d'une virgule. EW 18 l.33 */
interface Pas { sens: 'avant' | 'arriere'; virage: number }
const ecrirePas = ({ sens, virage }: Pas): string => `${sens}:${virage}`;

/** Le tracé `trace` lu pas à pas, `null` s'il est vide ou qu'un pas n'est pas de ceux que `admis` contient. */
function lireLeTrace(trace: string, admis: readonly Pas[]): Pas[] | null {
  const pas = trace.split(',').map((ecrit) => admis.find((p) => ecrirePas(p) === ecrit));
  return pas.every((p) => p !== undefined) ? pas : null;
}

/** Chaque pas que `coque` peut faire : en avant ou en arrière, puis un virage admis par sa pose (`viragesAdmis`) et sa marche. EW 18 l.33 */
const pasAdmis = (scene: Scene, coque: Combatant, { virage }: Marche, cat: Catalogue): Pas[] =>
  (['avant', 'arriere'] as const).flatMap((sens) => viragesAdmis(scene, coque.id, cat, virage * DIR8_ORDER.length / 360).map((n) => ({ sens, virage: n })));

/** Où un tracé a mené un engin : sa case, son cap, les mètres payés qu'aucune case n'a pris, chaque déplacement et chaque virage
 *  joués, les ancres passées, ceux qu'il traverse et ce qu'il renverse dans l'ordre de sa route ; `arrete` : ce qui barre la route l'y retient. */
interface Etape { pos: Pt; cap: Dir8; reste: number; cases: number; gestes: (Pas & { cases: number })[]; chemin: Pt[]; traverses: readonly Combatant[]; renverses: Renverses; arrete: boolean }
interface Renverses { structures: readonly Combatant[]; decors: readonly string[] }

/** Ceux de `combatants` que `coque`, qui éperonne (`vehicles.json › choc`), ne contourne ni n'écrase : un objet, un véhicule et
 *  qui est à bord d'un véhicule ; tous pour un engin sans choc. EW 18 l.37 */
const quiArrete = (combatants: readonly Combatant[], coque: Combatant, cat: Catalogue): Combatant[] =>
  combatants.filter((c) => !entreeDe('vehicles', coque.creatureId, cat)?.choc || isInanimate(c) || !!vehiculeDeBord(combatants, c, cat));

/** Ce que `coque` renverse d'elle-même en allant de `de` à `vers` : les Structures de `combatants` (`marche.renverse`) dont l'arête sépare deux
 *  cases qu'elle y tient, et les décors de `scene` (`marche.abat`) sur l'une d'elles. EW 18 l.35 */
function renversesSurLaRoute(scene: Scene, combatants: readonly Combatant[], coque: Combatant, { renverse = [], abat = [] }: Marche, de: Pt, vers: Pt, cat: Catalogue): Renverses {
  const tenues = new Set([de, vers].flatMap((p) => footprintTiles(p, footprintN(coque, cat))).map(({ x, y }) => tileKey(x, y))), z = coque.pos?.z ?? 0;
  const tenue = ({ x, y }: Pt): boolean => tenues.has(tileKey(x, y));
  return {
    structures: combatants.filter((c) => c.structureEdge && renverse.some((id) => id === c.creatureId) && (c.structureEdge.z ?? 0) === z && structureFaceCells(c).every(tenue)),
    decors: scene.entities.filter((e) => e.kind === 'prop' && abat.some((id) => id === e.decor?.id) && (e.z ?? 0) === z && entiteFootTiles(e, sceneMetresPerTile(scene), cat).some(tenue)).map((e) => e.id),
  };
}

/** `coque` entrerait-elle, l'ancre en `pos`, sur un terrain qui gêne (`terrains.json › terrainDifficile`), hors ceux que sa marche foule (`foule`) ? EW 16 l.41 ; EW 18 l.35 */
const terrainGenant = (scene: Scene, coque: Combatant, { foule }: Marche, pos: Pt, cat: Catalogue): boolean =>
  footprintTiles(pos, footprintN(coque, cat)).some(({ x, y }) => {
    const terrain = terrainEntree(terrainSousLeCorps(scene, { x, y, z: coque.pos?.z }, cat), cat);
    return !!terrain?.terrainDifficile && !foule?.some((id) => id === terrain.id);
  });

/** `etape`, un pas plus loin : les mètres de son point s'ajoutent au reste et paient chaque case, au double sur un terrain qui
 *  gêne ; un mur, une coque ou un corps l'arrête (`laCoqueTient`), le pas non viré ; un engin qui éperonne passe sur un corps
 *  (`quiArrete`) et abat ce qu'il renverse (`renversesSurLaRoute`). EW 18 l.33-37 */
function pasSuivant(depart: Scene, battle: BattleState, coque: Combatant, marche: Marche, etape: Etape, pas: Pas, cat: Catalogue): Etape {
  if (etape.arrete) return etape;
  const { gx, gy } = DIR8_DELTA[pas.sens === 'avant' ? etape.cap : rotateDir8(etape.cap, 4)];
  const percee = ({ structures, decors }: Renverses, s: Scene): Scene =>
    structures.reduce((x, { structureEdge: e }) => (e ? setStructureDown(x, e.x, e.y, e.side, e.z ?? 0, true) : x), decors.length ? sansLesEntites(s, new Set(decors)) : s);
  let scene = percee(etape.renverses, depart);
  const libre = scene.deplacement === 'libre', unite = libre ? 1 / Math.hypot(gx, gy) : 1;
  let { pos, reste } = etape, cases = 0, arrete = false;
  const chemin = [...etape.chemin], traverses = [...etape.traverses];
  let renverses = etape.renverses;
  const debout = () => battle.combatants.filter((c) => !renverses.structures.includes(c));
  let arretent = quiArrete(debout(), coque, cat);
  const heurte = (qui: Combatant[], vers: Pt): boolean => !laCoqueTient(scene, { combatants: qui }, coque, pos, vers, cat);
  for (reste += marche[pas.sens]; ;) {
    const vers = (n: number): Pt => ({ ...pos, x: pos.x + gx * unite * n, y: pos.y + gy * unite * n });
    const prix = sceneMetresPerTile(scene) * (terrainGenant(scene, coque, marche, vers(1), cat) ? 2 : 1);
    const part = libre ? Math.min(1, reste / prix) : Math.floor(Math.min(1, reste / prix));
    if (part < 1e-9) break;
    arrete = heurte(arretent, vers(part));
    const abattus = arrete ? renversesSurLaRoute(scene, arretent, coque, marche, pos, vers(part), cat) : undefined;
    if (abattus?.structures.length || abattus?.decors.length) {
      const intacte = scene, tenaient = arretent;
      scene = percee(abattus, scene);
      arretent = arretent.filter((c) => !abattus.structures.includes(c));
      arrete = heurte(arretent, vers(part));
      if (arrete) [scene, arretent] = [intacte, tenaient];
      else renverses = { structures: [...renverses.structures, ...abattus.structures], decors: [...renverses.decors, ...abattus.decors] };
    }
    if (arrete) break;
    if (arretent.length < debout().length && heurte(debout(), vers(part)))
      traverses.push(...debout().filter((c) => !arretent.includes(c) && !traverses.includes(c) && heurte([...arretent, c], vers(part))));
    pos = vers(part);
    reste -= part * prix;
    cases += part;
    chemin.push(pos);
  }
  const dernier = etape.gestes[etape.gestes.length - 1], virage = arrete ? 0 : pas.virage;
  const gestes = dernier?.sens === pas.sens && !dernier.virage
    ? [...etape.gestes.slice(0, -1), { ...dernier, virage, cases: dernier.cases + cases }] : [...etape.gestes, { ...pas, virage, cases }];
  return { pos, reste, cases: etape.cases + cases, cap: rotateDir8(etape.cap, virage), gestes, chemin, traverses, renverses, arrete };
}

/** `coque` avant son premier pas ; `null` hors d'une scène ou sans cap. */
function departDuTrace(scene: Scene | null, coque: Combatant, cat: Catalogue): Etape | null {
  const cap = capEnCombat({ scene, catalogue: cat }, coque.id);
  return scene && cap && coque.pos ? { pos: coque.pos, cap, reste: 0, cases: 0, gestes: [], chemin: [coque.pos], traverses: [], renverses: { structures: [], decors: [] }, arrete: false } : null;
}

/** La route du tracé `trace` de `coque`, vide compris, et ce que son point suivant peut lui ajouter (`suites`), rien une fois arrêtée ;
 *  `null` quand un de ses pas n'est pas admis (`pasAdmis`). Lue par l'offre, le refus, l'écran et le geste. EW 18 l.31-35 */
export function routeDuTrace(scene: Scene | null, battle: BattleState, coque: Combatant, trace: string, cat: Catalogue): Etape & { points: number; suites: string[] } | null {
  const marche = marcheDe(coque, cat), depart = departDuTrace(scene, coque, cat);
  if (!scene || !marche || !depart) return null;
  const admis = pasAdmis(scene, coque, marche, cat), pas = trace ? lireLeTrace(trace, admis) : [];
  if (!pas) return null;
  const fin = pas.reduce((etape, p) => pasSuivant(scene, battle, coque, marche, etape, p, cat), depart);
  return { ...fin, points: pas.length, suites: fin.arrete ? [] : admis.map((p) => (trace ? `${trace},` : '') + ecrirePas(p)) };
}

/** Combien de routes la machine garde à chaque point qu'elle dépense (`traceVers`). */
const ROUTES_GARDEES = 8;

/** Le tracé par lequel `coque` éperonne le plus d'adversaires, puis s'approche le plus de l'un des `cibles`, pour `points` au plus, le
 *  moins cher à égalité : tout droit ou en virant, jamais au contact de ce qui l'arrêterait, ni sur l'un des siens ; `null` sans
 *  route qui en éperonne ou l'en rapproche. EW 18 l.31-41 */
export function traceVers(scene: Scene | null, battle: BattleState, coque: Combatant, cibles: readonly Combatant[], points: number, cat: Catalogue): string | null {
  const marche = marcheDe(coque, cat), depart = departDuTrace(scene, coque, cat);
  if (!scene || !marche || !depart) return null;
  const distance = ({ pos }: Etape): number => Math.min(...cibles.flatMap((c) => (c.pos ? [distanceEntre(echelleDe(scene), pos, c.pos)] : [])));
  const avant = pasAdmis(scene, coque, marche, cat).filter((p) => p.sens === 'avant').sort((a, b) => Math.abs(a.virage) - Math.abs(b.virage));
  const mieux = (a: { etape: Etape; loin: number }, b: typeof a): number => b.etape.traverses.length - a.etape.traverses.length || a.loin - b.loin;
  let routes = [{ etape: depart, trace: '', loin: distance(depart) }], meilleure = routes[0];
  for (let n = 0; n < points && routes.length; n++) {
    routes = routes.flatMap((r) => avant.flatMap((p) => {
      const etape = pasSuivant(scene, battle, coque, marche, r.etape, p, cat);
      return etape.arrete || etape.traverses.some((c) => campOf(c) === campOf(coque)) ? [] : [{ etape, trace: (r.trace ? `${r.trace},` : '') + ecrirePas(p), loin: distance(etape) }];
    })).sort(mieux).slice(0, ROUTES_GARDEES);
    if (routes.length && mieux(routes[0], meilleure) < 0) meilleure = routes[0];
  }
  return meilleure.trace || null;
}

/** `coque` paie et suit le tracé `trace` : chaque point annoncé est dépensé, même arrêtée en route (`maison`, `mener-l-engin`), puis
 *  elle éperonne ceux qu'elle a traversés (`eperonner`) ; `true` si une fenêtre tient la main. EW 18 l.31-41 */
function suivreLeTrace(get: Get, set: Set, coque: Combatant, trace: string, auteur: Combatant): boolean {
  const { battle, scene, catalogue: cat } = get(), marche = marcheDe(coque, cat);
  const route = battle && routeDuTrace(scene, battle, coque, trace, cat);
  if (!marche || !route?.points || route.points > marche.points || coque.conduite?.avanceAuRound === battle?.round) return false;
  const corps = route.traverses.map((c) => c.id);
  journaliser(get, set, payerDeLaReserve(get, set, auteur, coque, { en: marche.reserve, points: route.points }), 'detail', { actorId: coque.id });
  for (const structure of route.renverses.structures) collapseStructure(get, set, structure);
  removeEntities(get, set, [...route.renverses.decors]);
  for (const { sens, virage, cases } of route.gestes) {
    if (cases > 0) get().avancerLeNavire(coque.id, cases, undefined, corps, sens === 'arriere');
    if (virage) get().virerLeNavire(coque.id, virage);
  }
  coque.conduite = { allure: 0, avanceAuRound: battle!.round, ...(corps.length ? { parcouru: route.cases } : {}) };
  set(touchActors(get()));
  return corps.length > 0 && eperonner(get, set, coque, corps);
}

const EPERONNER = 'eperonner';
/** Le 0 DR d'office de qui éperonne sans Test : à égalité, l'Esquive l'emporte. EW 18 l.41 */
const SANS_TEST: TestResult = { roll: 0, target: 0, base: 0, isDouble: false, ...issueAgregee(0, true), forcee: true };

/** `coque` éperonne `corps`, dans l'ordre de sa route : un seul Test de Conduite de qui la conduit (`quiConduit`) contre l'Esquive de
 *  chaque adversaire ; sans conducteur, contre tous à 0 DR (`maison`) ; `true` si une fenêtre tient la main. EW 18 l.37-41 */
function eperonner(get: Get, set: Set, coque: Combatant, corps: string[]): boolean {
  const { battle, catalogue: cat } = get(), avant = comptePorteursDeSuite(get());
  const combatants = garanti(battle, coque.id, 'combat de l’engin').combatants;
  const conducteur = quiConduit(combatants, coque, cat), defense = defenseDuVehicule(coque, cat);
  if (!conducteur || !defense || combatants.every((c) => !corps.includes(c.id) || campOf(c) === campOf(coque))) esquiver(get, set, coque, corps, SANS_TEST);
  else {
    const icon = 'navigation/des', label = refLabel('regles', { id: EPERONNER }, undefined, cat);
    const etape = monoStep({
      id: idDansLaSequence(get, `${EPERONNER}-${coque.id}`, 'combat'), kind: EPERONNER, icon, label, actor: conducteur,
      ligne: { test: { skill: { id: defense.skill.id } } }, difficulty: 'intermediaire',
      stake: derivedStake({ kind: 'regle', id: EPERONNER }, cat), meta: { eperonnage: { coqueId: coque.id, corps }, differeLaSuite: true },
    }, cat);
    if (etape) jouerLaSequence(get, set, { title: label, icon, purpose: 'combat', steps: [etape] });
  }
  return comptePorteursDeSuite(get()) > avant;
}

/** Chacun de `corps` esquive `coque` à son rang : un adversaire contre `jet`, un des siens contre 0 DR (`SANS_TEST`). EW 18 l.37-41 */
const esquiver = (get: Get, set: Set, coque: Combatant, corps: readonly string[], jet: TestResult): void =>
  jouerLesClotures(get, set, corps.map((corpsId) => {
    const sien = campOf(garanti(inBattleId(get().battle, corpsId), corpsId, 'corps éperonné')) === campOf(coque);
    return { verbe: 'subirLEperonnage', coqueId: coque.id, corpsId, jet: sien ? SANS_TEST : jet };
  }));

/** L'Esquive de `corps`, opposée au jet `jet` de la marche de `coque` : perdue, l'engin le frappe au DR net. Qui ne peut se
 *  défendre subit un Test simple. EW 18 l.37-41 ; LDB 16 l.135 */
function subirLEperonnage(get: Get, set: Set, coque: Combatant, corps: Combatant, jet: TestResult): void {
  const cat = get().catalogue, source = { kind: 'regle' as const, id: EPERONNER }, label = refLabel('regles', { id: EPERONNER }, undefined, cat);
  const choc = flowFromEffects<Effect>([{ type: 'ops', on: 'caster', ops: [{ op: 'grantFreeAttack', weapon: 'choc', when: 'immediate' }] }]);
  const conduite = garanti(defenseDuVehicule(coque, cat), coque.id, 'défense de l’engin qui éperonne').skill.id;
  runCombatFlow(
    { get, set, target: corps, caster: coque, label, opsCtx: { label, source, jetDeLAuteur: { ...jet, teste: { skill: { id: conduite } } } }, freeAttack: { targetId: corps.id, cap: 1, key: `${EPERONNER}:${corps.id}`, sansElan: true } },
    cannotDefend(corps, cat) ? choc : testFlow<Effect>({
      ...testDeRegle(EPERONNER, 'esquiver', cat),
      opposed: { attacker: garanti(entreeDe('skills', conduite, cat), conduite, 'Compétence de conduite').characteristic, attackerSkill: { id: conduite }, ...(jet.forcee ? { attackerLabel: t('eperonnage.sansTest') } : {}) },
    }, EMPTY_FLOW, choc),
  );
}

/** `coque` a-t-elle de quoi courir d'elle-même ce Round (`courir`) ? Ni à sec, ni hors d'usage, ni déjà avancée. EW 17 l.20 */
export const peutCourir = ({ battle, catalogue: cat }: Pick<ReturnType<Get>, 'battle' | 'catalogue'>, coque: Combatant): boolean =>
  !!marcheDe(coque, cat)?.points && !vehiculeHorsDUsage(coque, cat) && coque.conduite?.avanceAuRound !== battle?.round;

/** `coque` court d'elle-même au cap de rang `direction`, tout droit, de toute sa réserve (`maison`, `emballement`). EW 17 l.20 */
function courir(get: Get, set: Set, coque: Combatant, direction: number): boolean {
  const marche = marcheDe(coque, get().catalogue), cap = capEnCombat(get(), coque.id);
  if (!marche || !cap || !peutCourir(get(), coque)) return false;
  get().virerLeNavire(coque.id, (direction - 1 - DIR8_ORDER.indexOf(cap) + DIR8_ORDER.length) % DIR8_ORDER.length);
  return suivreLeTrace(get, set, coque, Array(marche.points).fill(ecrirePas({ sens: 'avant', virage: 0 })).join(','), coque);
}

/** Le véhicule où `conducteur` tient une station, ou qu'il est lui-même, avance (op `avancerLaCoque`) : de son allure, jusqu'à
 *  `cible` (`vers`), ou de ce qui lui reste (`reste`) ; un engin que meut sa réserve suit son tracé, ou court (`direction`).
 *  `true` si ce qu'elle éperonne tient la main (`eperonner`). SWC 05 l.103-105, l.141 ; EW 17 l.20 ; EW 18 l.31-41 */
export function avancerLaCoque(get: Get, set: Set, conducteur: Combatant, op: Extract<GameOp, { op: 'avancerLaCoque' }>, cible: Combatant | undefined): boolean {
  const { battle, catalogue: cat } = get();
  const coque = battle && (isVehicle(conducteur) ? conducteur : vehiculeDeBord(battle.combatants, conducteur, cat));
  if (!coque) return false;
  if (typeof op.direction === 'number') return courir(get, set, coque, op.direction);
  if (marcheDe(coque, cat)) return suivreLeTrace(get, set, coque, coque.conduite?.trace ?? '', conducteur);
  if (op.reste) finirLAvance(get, set, coque, cible);
  else if (!op.vers) avancer(get, set, coque);
  else if (cible) commencerLAvance(get, set, coque, cible, op.vers);
  return false;
}

/** `coque`, lancée sans personne en état à une de ses stations, subit ce que l'effet de cette station veut d'elle vacante
 *  (`vacante`), comme à la mort de qui la tenait ; rien quand nul ne la maîtrise déjà (`emballements`). Lu au
 *  franchissement du Round (`maison`) : qui prend les rênes d'ici là l'en garde. SWC 05 l.95 ; EDOC 044 l.103 */
function subirLaVacance(get: Get, set: Set, coque: Combatant): void {
  const { battle, catalogue: cat } = get();
  if (!battle || emballements(coque, cat).length) return;
  for (const { station } of ficheDeLaCoque(coque, cat)?.stations ?? []) {
    if (battle.combatants.some((c) => c.station === station.id && !isOutOfAction(c, cat) && vehiculeDeBord(battle.combatants, c, cat) === coque)) continue;
    for (const { id, label, effects } of (entreeDe('stations', station.id, cat)?.passive ?? []).flatMap((op) => (op.op === 'grantTrait' ? entreeDe('traits', op.trait.id, cat) ?? [] : [])))
      for (const { on, flow } of effects ?? []) if (typeof on === 'object' && 'station' in on && on.vacante && on.station.id === station.id)
        runCombatFlow({ get, set, target: coque, caster: coque, label, opsCtx: { label, source: { kind: 'trait', id } } }, flow);
  }
}

/** Au franchissement du Round, chaque coque lancée subit d'abord ses stations vides (`subirLaVacance`), puis avance d'office
 *  si elle ne l'a pas fait (moment `maison`). SWC 05 l.101 */
export function avancerLesCoquesLancees(get: Get, set: Set): void {
  for (const { id } of (get().battle?.combatants ?? []).filter((c) => isVehicle(c) && seDeplace(c))) {
    const battle = get().battle;
    const coque = battle && !battle.over ? inBattleId(battle, id) : undefined;
    if (!coque) continue;
    subirLaVacance(get, set, coque);
    avancer(get, set, coque);
  }
}

/** Ce qu'un conducteur change, en clé d'option : l'allure voulue, 0 pour l'arrêt, le virage en crans d'octant signés, ou le
 *  bord où il s'écarte, 1 à tribord et -1 à bâbord. */
type Changement = `${'allure' | 'virage' | 'ecart'}:${number}`;
type Option = { key: Changement; label: PlayerText };
const ARRET: Changement = 'allure:0';

/** Où l'écart à `bord` mène `coque`, au cap `cap` : une largeur de son empreinte sur le côté, son cap gardé (`maison`). SWC 05 l.111 */
function arriveeDeLEcart(scene: Scene, coque: Combatant, cap: Dir8, bord: number, cat: Catalogue): Pt {
  const { gx, gy } = DIR8_DELTA[rotateDir8(cap, 2 * bord)], { x, y } = garanti(coque.pos, coque.id, 'case de la coque');
  const largeur = footprintN(coque, cat) / (scene.deplacement === 'libre' ? Math.hypot(gx, gy) : 1);
  return { x: x + gx * largeur, y: y + gy * largeur };
}

/** Les choix que l'op `conduire` ouvre au conducteur de `coque`, chacun par ses options, la première gardant ce qui est quand
 *  l'allure se règle en plus du cap (`changer`) : les bandes jusqu'au maximum de l'attelage, au-dessus de son allure pour
 *  `accelerer`, les virages admis par sa pose (`viragesAdmis`), les écarts où elle tient (`laCoqueTient`), l'arrêt d'un
 *  véhicule lancé, seul choix sans allure possible. SWC 05 l.105-111, l.171-174 */
function choixOuverts(get: Get, coque: Combatant, op: Extract<GameOp, { op: 'conduire' }>): Option[][] {
  const etat = get(), cat = etat.catalogue, battle = garanti(etat.battle, coque.id, 'combat du véhicule conduit');
  const allure = coque.conduite?.allure ?? 0, maximum = allureMaximale(battle, etat.possessions, coque, cat), cap = capEnCombat(etat, coque.id), { scene } = etat;
  if (!cap || !scene) return [];
  const aLAllure = op.allure === 'changer' ? (haut: number) => haut !== allure : (haut: number) => haut > allure;
  const bandes = op.allure ? rangeesDeRegle('conduite-de-coque', cat).map((r, i, toutes) => ({
    label: r.label, des: garanti(r.seuil, r.id, 'seuil de la bande d’allure'), haut: Math.min(maximum, (toutes[i + 1]?.seuil ?? Infinity) - 1),
  })).filter((b) => b.des <= maximum && aLAllure(b.haut)) : [];
  const degres = (n: number): number => Math.abs(n) * 360 / DIR8_ORDER.length;
  const virages = maximum && op.virage ? viragesAdmis(scene, coque.id, cat, op.virage * DIR8_ORDER.length / 360).filter((n) => n !== 0 && n > -DIR8_ORDER.length / 2) : [];
  const de = garanti(coque.pos, coque.id, 'case de la coque');
  const ecarts = maximum && op.ecart ? [-1, 1].filter((bord) => laCoqueTient(scene, battle, coque, de, arriveeDeLEcart(scene, coque, cap, bord, cat), cat)) : [];
  const versLe = (n: number): PlayerText => t(`incantation.direction.${rotateDir8(cap, n)}`);
  const duCap: Option[] = [
    ...virages.map((n) => ({ key: `virage:${n}` as const, label: t('opt.conduite.virage', { n: degres(n), cap: versLe(n) }) })),
    ...ecarts.map((n) => ({ key: `ecart:${n}` as const, label: t('opt.conduite.ecart', { distance: t('distance.metres', { m: footprintN(coque, cat) * sceneMetresPerTile(scene) }), cap: versLe(2 * n) }) })),
  ];
  const aLAllureDe = (n: number, quoi: PlayerText): PlayerText => (auPasEnCombat({ conduite: { allure: n } }, cat) ? quoi : allurePayee(coque, quoi, cat));
  const deLAllure: Option[] = bandes.map((b) => ({ key: `allure:${b.haut}` as const, label: aLAllureDe(b.haut, t('opt.conduite.accelerer', { bande: b.label, distance: t('distance.metres', { m: metresDuPoint(coque, cat) * b.haut }) })) }));
  const arret: Option[] = op.arret && allure > 0 ? [{ key: ARRET, label: t('opt.conduite.arret') }] : [];
  if (op.allure !== 'changer') return [[...deLAllure, ...duCap, ...arret]].filter((c) => c.length);
  return [
    [{ key: 'virage:0' as const, label: t('opt.conduite.garderLeCap', { cap: versLe(0) }) }, ...duCap],
    [{ key: `allure:${allure}` as const, label: aLAllureDe(allure, t('opt.conduite.garderLAllure')) }, ...deLAllure, ...arret],
  ].filter((c) => c.length > 1);
}

/** Applique `changement` à `coque`. SWC 05 l.105-111 */
function changer(get: Get, set: Set, coque: Combatant, changement: Changement): void {
  const [quoi, valeur] = changement.split(':'), n = Number(valeur);
  if (changement === ARRET) arreter(get, set, coque);
  else if (quoi === 'allure') {
    coque.conduite = { ...coque.conduite, allure: n };
    forcer(get, set, coque);
  }
  else if (n && quoi === 'virage') get().virerLeNavire(coque.id, n);
  else if (n) secarter(get, set, coque, n);
  set(touchActors(get()));
}

/** `coque` s'écarte à `bord` (`arriveeDeLEcart`), tant que la place est libre. SWC 05 l.111 */
function secarter(get: Get, set: Set, coque: Combatant, bord: number): void {
  const etat = get(), { catalogue: cat } = etat;
  const scene = garanti(etat.scene, coque.id, 'scène du véhicule conduit'), cap = garanti(capEnCombat(etat, coque.id), coque.id, 'cap du véhicule conduit');
  if (!porterLaCoque(get, set, coque.id, { pos: arriveeDeLEcart(scene, coque, cap, bord, cat), facing: cap })) return void refuserGeste(get, set, { motif: 'formationBloquee' });
  journaliser(get, set, [], 'deplacement', { extra: [evDuGeste('deplacement', { id: coque.id, nom: nomDe(coque) }, { verbe: 'secarter', cases: footprintN(coque, cat), ...echelleDuFait(scene), cap: rotateDir8(cap, 2 * bord) })] });
  bus.emit(EVT.SCENE_DIRTY);
}

/** `conducteur` change la conduite de son véhicule (op `conduire`), une étape par choix ouvert (`choixOuverts`) à un porteur
 *  surfacé (`surfaceOf`), et rend `true`, la suite attendant le dernier ; d'office sinon, ou sans alternative, l'arrêt
 *  d'abord. SWC 05 l.105-111 */
export function conduire(get: Get, set: Set, conducteur: Combatant, op: Extract<GameOp, { op: 'conduire' }>): boolean {
  const { battle, catalogue: cat } = get();
  const coque = battle && vehiculeDeBord(battle.combatants, conducteur, cat);
  if (!coque) return false;
  let attend = false;
  for (const options of choixOuverts(get, coque, op)) {
    const dOffice = options.find((o) => o.key === ARRET) ?? options[0];
    if (options.length === 1 || !surfaceOf(get, conducteur.id)) {
      changer(get, set, coque, dOffice.key);
      continue;
    }
    attend = true;
    pushChoice(set, (i) => ({
      id: `conduite-${conducteur.id}-${i}`, kind: 'conduite', actorId: conducteur.id, icon: 'voyage/fer-a-cheval',
      label: dataLabel(coque.label), options, defaultChoice: dOffice.key,
      stakeRule: { category: 'regles', id: 'conduite-de-coque' }, meta: { differeLaSuite: true },
    }));
  }
  return attend;
}

/** Les genres d'étape que ce module déclare (table `appliers`). */
export const GENRES_D_ETAPE = ['conduite', EPERONNER] as const;

/** Les tables que ce module déclare au jeu (`noyau/tablesDuJeu.ts`). */
export const TABLES = {
  appliers: {
    conduite: (get, set, step, conducteur) => {
      const { battle, catalogue: cat } = get();
      const coque = battle && conducteur && vehiculeDeBord(battle.combatants, conducteur, cat);
      if (coque && step.chosen) changer(get, set, coque, step.chosen as Changement);
    },
    // EW 18 l.37
    [EPERONNER]: (get, set, step, conducteur) => {
      const marche = step.meta?.eperonnage, coque = marche && inBattleId(get().battle, marche.coqueId);
      if (coque && conducteur && estJete(step.result)) esquiver(get, set, coque, marche.corps, hydrateTR({ ...step.result, base: step.base }, get().catalogue));
    },
  } satisfies PartDeTable<'appliers', typeof GENRES_D_ETAPE>,
  clotures: {
    subirLEperonnage: (get, set, { coqueId, corpsId, jet }) => {
      const { battle, catalogue: cat } = get(), [coque, corps] = [coqueId, corpsId].map((id) => inBattleId(battle, id));
      if (coque && corps && !isOutOfAction(corps, cat)) subirLEperonnage(get, set, coque, corps, jet);
    },
  },
} satisfies FragmentDeTables;
