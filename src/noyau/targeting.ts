/**
 * Ciblage au SURVOL — source unique du tooltip + réticule + ligne de visée du joueur (IsoStage).
 * Rejoue les MÊMES prédicats que le clic (via le REGISTRE DE MODES `targetingModes.ts`) pour que
 * l'affordance ne mente jamais : réticule présent = le clic aboutira, réticule interdit = il sera refusé (et pourquoi).
 * Pur (lit l'état). `hoverTargeting`/`validTargets` sont seulement des entrées qui délèguent au mode
 * courant ; les corps d'affordance/candidats vivent dans `targetingModes.ts` (source unique).
 */
import { Combatant } from '../engine/types';
import { isOutOfAction } from '../engine/conditions';
import { EN_DECA_M } from './monde/footprint';
import { distanceDeCombat } from './monde/lineOfSight';
import type { Jeu } from './etat';
import type { Get } from './flowTypes';
import { selectedAttackOption } from './combatManeuvers';
import { currentTargetingMode, teleporteDe, type HoverTargeting, type TilePreview } from './targetingModes';
import { controlsCombatant } from './netOwnership';
import { inBattleId } from './monde/combatants';
import { abordsDuCorps, arretSurLeChemin, droitAuBut, enCourant, marcheLibre, tileFromKey, tileKey, type Pt } from './monde/path';
import { distanceEntre, porteeEnCases } from '../engine/grid';
import { catalogueDu } from '../engine/catalogueDu';
import { cordeDuDisque, eventail } from '../geometry/contour';
import { echelleDe, sceneMetresPerTile, type Echelle } from '../geometry/grid';
import { attackPlan } from './combat/resolution';
import { computeRunReach } from './combat/deplacement';
import { zoneSousLeCurseur } from './combat/incantation';
import { type JeuAvecCatalogue } from './combat/arme';
import { porteesDuTour } from './localIntent';
import { combatGeomOf, mountOf, tourDeCourse } from './mount';
import { doitFuir, refusDeTirerAvantLeRound } from './refusDuTour';
import { campOf } from '../engine/relations';
import { moveEnv } from './monde/combatGeometry';
import { espaceDeLaScene, type CheminsLibres, type CorpsEnPlace, type MarcheDansLEspace } from './monde/espaceDeLaScene';
import { contourDeLaPart, type PartDeZone } from './monde/zones';

/**
 * Évalue le survol de `target` par le héros `active` selon le MODE de ciblage courant
 * (`currentTargetingMode`) : attaque implicite, incantation, soin, surincantation, bordée… Retourne
 * `none` quand le survol n'a pas de sens (mauvaise équipe, hors mode, hors combat, mode-CASE pur).
 */
export function hoverTargeting(get: () => Jeu, active: Combatant, target: Combatant): HoverTargeting {
  const battle = get().battle;
  if (!battle || battle.over || !active.pos || !target.pos) return { kind: 'none' };
  // Un engin de siège INERTE (immune, RAW AA 10 l.175-193) n'est JAMAIS une cible d'attaque/sort/soin : pas de
  // réticule — on vise son équipage (combattants ordinaires), pas la pièce. (Structures/véhicules NE sont pas `inert`.)
  if (target.inert) return { kind: 'none' };
  return currentTargetingMode(get).affordance?.(get, active, target) ?? { kind: 'none' };
}

/** Le combattant qui PILOTE le curseur/ciblage : l'ACTIF si le siège local le contrôle, sinon — pendant la
 *  pause de début de Round — le TIREUR dont le Tir rapide est ARMÉ (`preemptAiming`, LDB 10). Source UNIQUE
 *  du ciblage clavier/manette/souris hors tour (il n'y a AUCUN actif à `turn:-1`). */
export function cursorActor(get: () => Jeu): Combatant | undefined {
  const s = get();
  const battle = s.battle;
  if (!battle || battle.over) return undefined;
  const active = inBattleId(battle, battle.order[battle.turn]);
  if (active && controlsCombatant(s, active) && active.pos) return active;
  if (s.preemptAiming) { const sh = inBattleId(battle, s.preemptAiming); if (sh?.pos) return sh; }
  return undefined;
}

/** Les combattants que contrôle le siège LOCAL, ou le pilote IA, et qui sont au temps des Tirs rapides : tous pendant la pause,
 *  celui dont la boucle de l'IA joue le tir ensuite. LDB 11 l.97-103 */
export function tireursAppeles(s: Jeu): Combatant[] {
  const { battle } = s;
  if (!battle || battle.over) return [];
  const appeles = battle.tirsRapides?.slice(-1) ?? (s.pendingRoundStart ? battle.order : []);
  return appeles.flatMap((id) => inBattleId(battle, id) ?? []).filter((c) => controlsCombatant(s, c));
}

/** Combattants que le siège LOCAL, ou le pilote IA, contrôle et qui peuvent DÉCLENCHER Tir rapide : pendant la pause, puis, hors
 *  d'elle, celui dont la boucle de l'IA joue le tir (`BattleState.tirsRapides`), que rien n'empêche (`refusDeTirerAvantLeRound`).
 *  Source UNIQUE de l'éligibilité (frise/badge, clavier, manette). LDB 11 l.97-103 */
export function preemptShooterIds(get: () => JeuAvecCatalogue): string[] {
  const s = get();
  return tireursAppeles(s).filter((c) => !refusDeTirerAvantLeRound(s.battle!, c, catalogueDu(s))).map((c) => c.id);
}

/** Combattants que le TIREUR courant (actif OU visée Tir rapide armée) peut cibler au survol selon le mode
 *  courant — `candidates` du mode s'il en fournit (soin/surincantation/cleave/dual), sinon ceux dont
 *  l'affordance est 'ok' (le clic aboutira) — triés du PLUS PROCHE au plus loin. Base du ciblage clavier (Tab). */
export function validTargets(get: () => Jeu): Combatant[] {
  const battle = get().battle;
  if (!battle || battle.over) return [];
  const active = cursorActor(get);
  if (!active?.pos) return [];
  const mode = currentTargetingMode(get);
  const cands = mode.candidates
    ? mode.candidates(get, active)
    : battle.combatants.filter((c) => c.id !== active.id && c.pos && !isOutOfAction(c) && hoverTargeting(get, active, c).kind === 'ok');
  return [...cands].sort((a, b) => distanceDeCombat(get().scene, active, a) - distanceDeCombat(get().scene, active, b));
}

/** Aperçu du mode-CASE courant (Pousser/Téléportation/pose de zone) à `pt` — MÊME registre que le clic
 *  (`tileValidAt`/`tilePreview` du mode courant, #198) : réticule + direction/coût au survol souris ET
 *  au déplacement du curseur clavier (`combatCursor.tile`, appelant commun). null hors mode-case ou
 *  tuile invalide (le mode ATTAQUE/CAST/HEAL/BATTERY, sans `tileValidAt`, retombe toujours à null ici —
 *  ces modes gardent l'aperçu de DÉPLACEMENT normal, `resolveMovement`). */
export function tilePreviewAt(get: () => Jeu, pt: Pt): TilePreview | null {
  const battle = get().battle;
  const active = cursorActor(get);
  if (!battle || battle.over || !active) return null;
  const mode = currentTargetingMode(get);
  if (!mode.tileValidAt || !mode.tilePreview || !mode.tileValidAt(get, active, pt)) return null;
  return mode.tilePreview(get, active, pt);
}

// ── Le sol d'une scène au déplacement libre, au tour du joueur (MyEdO/game#7456) ──

/** Un morceau d'une portée du tour (`porteesDuTour`) au sol : la réunion des siens est ce qu'elle atteint. */
export interface PartDePortee { zone: keyof ReturnType<typeof porteesDuTour>; contour: { x: number; y: number }[] }
/** Le chemin que le curseur montre : la part `couru` que le clic joue, jusqu'à `arret`, et le `reste`, hors de portée. */
export interface CheminVise {
  genre: 'chemin';
  couru: Pt[];
  reste: Pt[];
  /** L'allure qui mène à son bout, `null` hors de portée. */
  allure: 'marche' | 'course' | 'charge' | null;
  /** Sa longueur entière, dans l'unité du plan. */
  cout: number;
  /** Où le clic mène ; `null` : nulle part. */
  arret: Pt | null;
}
/** Le gabarit d'une zone que le curseur montre (`zoneSousLeCurseur`). */
export interface ZoneVisee { genre: 'zone'; cases: PartDeZone[]; valide: boolean; arret: Pt }
/** Ce que l'actif peut faire du sol, au plan que montre sa `coupe` : le point d'un pied à l'étage montré. */
export interface SolDuTour {
  /** Les portées, zone après zone, par à-coups. */
  portees(coupe: Pt): Generator<PartDePortee, void>;
  /** Ce que montre le curseur au point `p` ; `null` sur un sol où rien ne mène. */
  viser(p: { x: number; y: number }, coupe: Pt): CheminVise | ZoneVisee | null;
  /** Le chemin au contact de l'adversaire `id` : celui du geste armé, sinon le plus court ; `null` s'il n'en faut aucun. */
  approcher(id: string): CheminVise | null;
}

const etageDe = (p: Pt): number => p.z ?? 0;
const cleDe = (p: Pt): string => tileKey(p.x, p.y, etageDe(p));
/** L'écart (unités du plan) auquel un contour suit ce qui l'arrête. */
const FINESSE_DU_CONTOUR = 0.05;
/** L'écart (radians) de deux caps d'un secteur, et de part et d'autre d'un coin qu'il rase. */
const PAS_DE_CAP = Math.PI / 10, AU_RAS_D_UN_COIN = 0.004;
/** À quelle distance (unités du plan) d'un coin se juge s'il découvre ce que cachait le point d'où l'on vient. */
const DERRIERE_LE_COIN = 0.25;
/** Jusqu'où (mètres) se cherche un chemin hors de portée : ce que montre un champ au plus loin. */
const AU_LOIN_M = 50;
const disque = ({ x, y }: Pt, rayon: number) => contourDeLaPart({ x, y, forme: { kind: 'disque', rayon } });
/** Le tour complet d'un cercle, en `n` caps. */
const tourComplet = (n: number): number[] => Array.from({ length: n + 1 }, (_, i) => -Math.PI + i * 2 * Math.PI / n);

/** Les secteurs que découvre chacun des points `atteints` au bout de ce qui lui reste d'un budget de `metres`, au plan de
 *  `coupe`, à l'écart des `corps` et là où `retient` le permet. */
function* secteursAtteints(
  marche: MarcheDansLEspace, atteints: ReturnType<CheminsLibres['portee']>, { corps, rayonM, metres, echelle }: { corps: readonly CorpsEnPlace[]; rayonM: number; metres: number; echelle: Echelle }, coupe: Pt,
  retient: (p: Pt) => boolean,
): Generator<PartDePortee['contour'], void> {
  const suites = new Map<string, Pt[]>();
  for (const { p, de } of atteints) if (de) suites.set(cleDe(de), [...suites.get(cleDe(de)) ?? [], p]);
  for (const { p, cout, de } of atteints) {
    const reste = porteeEnCases(metres - cout, echelle);
    if (reste <= FINESSE_DU_CONTOUR || Math.abs(etageDe(p) - etageDe(coupe)) >= 1) continue;
    const rayons = corps.filter((c) => Math.abs(etageDe(c.p) - etageDe(p)) < 1).map((c) => ({ c: c.p, r: porteeEnCases(c.rayonM + rayonM, echelle) }));
    /** La part du trajet de `a` à `b` qu'aucun corps n'arrête ; celui que `a` touche déjà le laisse s'écarter. */
    const partLibre = (a: Pt, b: { x: number; y: number }) => Math.min(1, ...rayons.map(({ c, r }) => {
      const [corde] = cordeDuDisque(c, r, a, b);
      return !corde || (Math.hypot(a.x - c.x, a.y - c.y) < r && (c.x - a.x) * (b.x - a.x) + (c.y - a.y) * (b.y - a.y) <= 0) ? 1 : corde[0];
    }));
    const a = (cap: number, r: number) => ({ x: p.x + r * Math.cos(cap), y: p.y + r * Math.sin(cap) });
    const portee = (cap: number) => reste * partLibre(p, a(cap, reste));
    const caps = [...tourComplet(2 * Math.PI / PAS_DE_CAP), ...(suites.get(cleDe(p)) ?? []).flatMap((q) => {
      const cap = Math.atan2(q.y - p.y, q.x - p.x);
      return [cap - AU_RAS_D_UN_COIN, cap, cap + AU_RAS_D_UN_COIN].filter((c) => Math.abs(c) <= Math.PI);
    })].sort((a, b) => a - b);
    const pres = Math.min(reste, DERRIERE_LE_COIN), surUneVolee = !Number.isInteger(etageDe(p)) || (de && !Number.isInteger(etageDe(de)));
    const neufs = caps.map((cap) => {
      const bout = a(cap, portee(cap));
      return !de || surUneVolee || partLibre(de, a(cap, pres)) < 1 || partLibre(de, bout) < 1 || !marche.trajet(de, a(cap, pres)) || (!marche.trajet(de, bout) && !!marche.trajet(p, bout));
    });
    const suivis = caps.map((_, i) => neufs[i] || neufs[i - 1] || neufs[i + 1]);
    const secteurs: number[][] = [];
    caps.forEach((cap, i) => { if (suivis[i]) (suivis[i - 1] ? secteurs[secteurs.length - 1] : secteurs[secteurs.push([]) - 1]).push(cap); });
    const libre = (q: { x: number; y: number }) => { const bout = marche.trajet(p, q); return !!bout && retient(bout); };
    for (const s of secteurs) if (s.length > 1) yield eventail(p, s, portee, libre, FINESSE_DU_CONTOUR);
  }
}

/** Ce que l'actif du siège peut faire du sol d'une scène au déplacement libre (`SolDuTour`) : `porteesDuTour` dans leur
 *  vraie forme, et ce que joue un clic sous le curseur. `null` sur une grille, sans actif du siège, ou quand rien ne se
 *  désigne au sol. */
export function solDuTour(get: Get<JeuAvecCatalogue>, monTour: boolean): SolDuTour | null {
  const { battle, scene } = get(), actif = cursorActor(get);
  if (!monTour || !battle || scene?.deplacement !== 'libre' || !actif?.pos) return null;
  const cat = catalogueDu(get()), echelle = echelleDe(scene), mpt = sceneMetresPerTile(scene), espace = espaceDeLaScene(scene, cat);
  const mobile = battle.action === 'teleportation' ? teleporteDe(get()) ?? actif : actif, corps = mountOf(battle, mobile) ?? mobile;
  const depart = mobile.pos!, env = tourDeCourse(battle) ? enCourant(moveEnv(scene, battle, corps, cat)) : moveEnv(scene, battle, corps, cat), enElan = enCourant(env), rayonM = env.rayonM!, marche = marcheLibre(scene, env, cat);
  const enLigneDroite = battle.action === 'teleportation' || env.traverse?.airs === 'vol';
  const portees = porteesDuTour(get, monTour), enDeca = porteeEnCases(EN_DECA_M, echelle);
  const budgetDe = (portee: ReadonlyMap<string, number>) => (portee.size > 1 ? Math.max(...portee.values()) + enDeca : 0);
  const budgets = Object.values(portees).map(budgetDe);
  if (!budgets.some(Boolean) && !zoneSousLeCurseur(get, depart)) return null;
  const metres = Math.max(...budgets) * mpt, chemins = marche.cheminsDepuis(depart, { corps: env.corps, budget: metres });
  const auLoin = marche.cheminsDepuis(depart, { corps: env.corps, budget: Math.max(metres, AU_LOIN_M) });
  const atteints = chemins.portee();
  let courseNominale: ReadonlyMap<string, number> | undefined;
  /** Une zone que ne borne pas le seul Mouvement (`displayedReach`). */
  const filtree = battle.reachable.size > 0 || doitFuir(battle, actif, cat);

  function solSous(p: { x: number; y: number }, coupe: Pt): Pt | null {
    for (const { p: n } of atteints) {
      if (Number.isInteger(etageDe(n)) || Math.abs(etageDe(n) - etageDe(coupe)) >= 1 || Math.hypot(n.x - p.x, n.y - p.y) > 2) continue;
      const bout = marche.trajet(n, p);
      if (bout && !Number.isInteger(etageDe(bout))) return bout;
    }
    const z = Math.round(etageDe(coupe));
    return espace.coteDe({ ...p, z }) === null ? null : { ...p, z };
  }
  function cheminVers(but: Pt): CheminVise | null {
    const droit = enLigneDroite || droitAuBut(scene!, depart, but, portees.marche.has(cleDe(but)) ? env : enElan, cat) !== undefined ? [depart, but] : chemins.vers(but) ?? auLoin.vers(but);
    if (!droit || droit.length < 2) return null;
    const cout = droit.slice(1).reduce((s, p, i) => s + distanceEntre(echelle, droit[i], p), 0), cle = cleDe(but);
    const permise = portees.course.size ? portees.course : portees.marche;
    const allure = portees.marche.has(cle) ? 'marche' : (courseNominale ??= portees.course.size ? portees.course : computeRunReach(get)).has(cle) ? 'course' : null;
    if (permise.has(cle)) return { genre: 'chemin', couru: droit, reste: [], allure, cout, arret: but };
    const arrete = enLigneDroite ? null : arretSurLeChemin(scene!, droit, permise, budgetDe(permise) - enDeca, env, cat);
    const arret = arrete?.chemin[arrete.chemin.length - 1];
    if (!arrete || !arret || arrete.cout <= enDeca || !permise.has(cleDe(arret))) return { genre: 'chemin', couru: [], reste: droit, allure, cout, arret: null };
    const passes = arrete.chemin.filter((p) => droit.includes(p)).length;
    return { genre: 'chemin', couru: arrete.chemin, reste: [arret, ...droit.slice(passes)], allure, cout, arret };
  }
  const approches = new Map<string, CheminVise | null>();
  function auContactDe(id: string): CheminVise | null {
    const cible = inBattleId(battle, id);
    if (!cible?.pos || battle!.action !== null || enLigneDroite || campOf(cible) === campOf(actif!) || isOutOfAction(cible, cat)) return null;
    const geste = hoverTargeting(get, actif!, cible);
    if (geste.kind === 'ok') {
      const option = selectedAttackOption(scene, actif!, battle!, cat);
      if (geste.path && option?.targeting === 'zone') { // la course d'un véhicule vers la cible. SWC 05 l.141
        const cout = geste.path.slice(1).reduce((s, p, i) => s + distanceEntre(echelle, geste.path![i], p), 0);
        return { genre: 'chemin', couru: geste.path, reste: [], allure: 'charge', cout, arret: geste.path[geste.path.length - 1] };
      }
      const plan = geste.path && attackPlan(get, actif!, cible);
      if (!plan || (plan.kind !== 'charge' && plan.kind !== 'deplacementEtAttaque')) return null;
      const cout = plan.path.slice(1).reduce((s, p, i) => s + distanceEntre(echelle, plan.path[i], p), 0);
      return { genre: 'chemin', couru: plan.path, reste: [], allure: plan.kind === 'charge' ? 'charge' : 'marche', cout, arret: plan.dest };
    }
    const geom = combatGeomOf(battle!, cible), place = { p: cible.pos, rayonM: moveEnv(scene, battle!, geom, cat).rayonM! };
    const abords = [chemins, auLoin].map((c) => abordsDuCorps(scene!, place, rayonM, c, cat)).find((a) => a.length);
    return abords ? cheminVers(abords.reduce((a, b) => (b.cout < a.cout ? b : a)).p) : null;
  }
  return {
    * portees(coupe) {
      const auPlan = (p: Pt) => Math.abs(etageDe(p) - etageDe(coupe)) < 1;
      for (const zone of ['marche', 'intention', 'course'] as const) {
        const portee = portees[zone], budget = budgetDe(portee);
        if (!budget) continue;
        if (enLigneDroite) {
          if (auPlan(depart)) yield { zone, contour: disque(depart, budget) };
          continue;
        }
        const voisins = { corps: env.corps ?? [], rayonM, metres: budget * mpt, echelle };
        for (const contour of secteursAtteints(marche, atteints.filter((a) => a.cout <= budget * mpt), voisins, coupe, filtree ? (p) => portee.has(cleDe(p)) : () => true)) yield { zone, contour };
        if (filtree) for (const p of [...portee.keys()].map(tileFromKey).filter(auPlan)) yield { zone, contour: disque(p, porteeEnCases(rayonM, echelle)) };
      }
    },
    viser(p, coupe) {
      const sol = solSous(p, coupe), zone = sol && zoneSousLeCurseur(get, sol);
      if (zone) return { genre: 'zone', ...zone, arret: sol };
      return sol && budgets.some(Boolean) ? cheminVers(sol) : null;
    },
    approcher: (id) => approches.has(id) ? approches.get(id)! : approches.set(id, auContactDe(id)).get(id)!,
  };
}
