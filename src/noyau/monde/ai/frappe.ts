/** Ce que vaut une frappe, une route ou une zone, hors de toute décision. */
import { apercoit } from '../../../engine/perception';
import { campOf } from '../../../engine/relations';
import type { Catalogue } from '../../../data/schemas/catalogue/catalogue';
import { catalogueDuProcessus } from '../../../data/catalogueDuProcessus';
import { Combatant, Weapon } from '../../../engine/types';
import type { Scene } from '../scene';
import { echelleDe, sceneMetresPerTile, type Echelle } from '../../../geometry/grid';
import { poseEn, positionPosee } from '../poseDuCorps';
import { franchissementsDeLaScene } from '../../aretes';
import { distancesDeMarcheVers, manhattan, Pt, tileKey, tileFromKey, type DistancesDeMarche, type MoveEnv } from '../path';
import { distanceDeContact } from '../footprint';
import { distanceDeCombat, type VoileDeVue } from '../lineOfSight';
import { occupants } from '../combatGeometry';
import {
  combatGeomOfList,
  corpsQuiPorte,
  sourcesDeMonture,
  mountedAttackMods,
} from '../../mount';
import { surnombreDeLAttaque } from '../../combat/surnombre';
import { foyersDeLaCoque, gestesDExtinction, intensiteDuFoyer } from '../../../engine/feuDeCoque';
import { shipOfCrew } from '../shipPostes';
import type { TrappingResolver } from '../../../data/schemas/trappings.types';
import { expectedDamage, tirEgareAttendu } from '../aiSpellValue';
import type { AttackEnv } from '../../combat/environnement';
import { blessuresDeLIncident, finite, type OptionsDeLaFrappe } from '../chanceDeToucher';
import { inattaquable } from '../../../engine/conditions';
import { detourneDe, reachTiles } from '../../../engine/engagement';
import type { SautDeLaScene } from '../jumpMove';
import { castInfoIsPrayer } from '../../../engine/canauxDeMagie';
import { type FormeDeZdE } from '../../../engine/magic';
import { abordsDeLaPorte, casesDeLaZdE, type BattleZone, type PorteMagique, type PoseDeZone } from '../zones';
import type { Approche, EnemyTurnInput, EnemyAction, CastableSpell } from './contrat';
import { catalogueDu } from '../../../engine/catalogueDu';
import { entreeDe } from '../../../data/schemas/catalogue/catalogue';

/**
 * MENACE d'un héros pour l'ennemi (Lot 3 — REMPLACE le « PV le plus bas » comme critère de cible) :
 *  menace = (dégâts qu'il peut nous infliger) × ATTEIGNABILITÉ (proche = menace immédiate) × FRAGILITÉ
 *  (PB bas = plus facile à éliminer, donc cible prioritaire pour neutraliser sa menace).
 * - dégâts du héros : espérance de son MEILLEUR coup contre l'ennemi (mêlée ou tir) — réutilise
 *   `expectedDamage` (symétrie attaquant/défenseur). Plancher 1 (tout adversaire armé reste une menace).
 * - atteignabilité : décroît avec la distance (1 au contact → ~0,3 au loin) — un archer lointain menace
 *   moins qu'un bretteur au contact.
 * - fragilité : (1 + (PBmax − PBcourant)/PBmax) → un héros entamé est ~2× plus « intéressant » (on
 *   sécurise l'élimination, LDB tactique). PUR. NaN-garde sur les dégâts (Caractéristiques absentes).
 */
export function targetThreat(resolveTrapping: TrappingResolver, enemy: Combatant, hero: Combatant, scene: Scene, combattants: readonly Combatant[], cat: Catalogue): number {
  const monture = sourcesDeMonture(combattants, hero, cat);
  const mpt = sceneMetresPerTile(scene), dist = distanceDesCorps(scene, combattants, enemy, hero, cat);
  const reachability = 1 / (1 + 0.15 * dist); // 1 au contact, décroissance douce
  const maxW = Math.max(1, hero.wounds.max);
  const fragility = 1 + Math.max(0, maxW - hero.wounds.current) / maxW; // 1 (intact) → 2 (presque mort)
  // Danger brut du héros = meilleure espérance de SON coup contre l'ennemi (réciprocité).
  const meleeW = hero.weapons?.find((w) => w.type === 'melee');
  const rangedW = hero.weapons?.find((w) => w.type === 'distance');
  const dmgMelee = meleeW ? finite(expectedDamage(hero, enemy, meleeW, { kind: 'melee', monture }, cat), NaN) : NaN;
  const dmgRanged = rangedW ? finite(expectedDamage(hero, enemy, rangedW, { kind: 'distance', monture, distanceTiles: dist, metresPerTile: mpt, resolveTrapping }, cat), NaN) : NaN;
  const cand = [dmgMelee, dmgRanged].filter((d) => Number.isFinite(d)) as number[];
  const danger = cand.length ? Math.max(...cand) : 1; // pas de Caractéristiques chiffrables → danger neutre (1)
  return Math.max(1, danger) * reachability * fragility;
}
/** La distance de combat (`distanceDeCombat`) de `acteur`, où il est posé, à `cible`, entre les corps qui les portent, sous `voile`. LDB 14 l.173-185 */
const distanceDesCorps = (scene: Scene, combattants: readonly Combatant[], acteur: Combatant, cible: Combatant, cat: Catalogue, voile?: VoileDeVue): number =>
  distanceDeCombat(scene, { ...corpsQuiPorte(combattants, acteur, cat), pos: acteur.pos }, combatGeomOfList([...combattants], cible, cat), cat, voile);
/** Le centre d'une ZdE visée sur le corps `c`, à son altitude. LDB 85 l.437 */
export const centreSur = (c: Combatant): PoseDeZone['centre'] => ({ ...c.pos!, ...(c.altitude ? { altitude: c.altitude } : {}) });
/** Ceux de `pool` que couvre la ZdE `forme` visée en `centre` par un lanceur en `origine` (`occupants`, comme `castCommitZone`). */
export const couvertureDeLaZdE = (scene: Scene, forme: FormeDeZdE, origine: Pt, centre: PoseDeZone['centre'], cat: Catalogue, admis?: (c: Combatant) => boolean): ((pool: readonly Combatant[]) => Combatant[]) => {
  const cases = casesDeLaZdE(forme, origine, centre, centre.z, scene);
  return (pool) => occupants(scene, pool, { centre, cases }, cat, { forme, origine }, admis);
};
/** La clé de case du point `p`. */
export const cleCase = (p: Pt): string => tileKey(p.x, p.y, p.z ?? 0);
/** La marche `env` qui contourne `zones`. */
export const autourDesZones = (scene: Scene, env: MoveEnv, zones: readonly BattleZone[]): MoveEnv => (!zones.length ? env : {
  ...env,
  blocked: new Set([...env.blocked, ...zones.flatMap(({ tiles }) => tiles.map(cleCase))]),
  corps: [...env.corps ?? [], ...zones.flatMap(({ tiles }) => tiles.flatMap((p) => (p.forme?.kind === 'disque' ? [{ p, rayonM: p.forme.rayon * sceneMetresPerTile(scene) }] : [])))],
});
/** Celle qui contourne `portes` : qui en traverse une n'est plus là où il allait. TOS 28 l.31 */
export const autourDesPortes = (scene: Scene, env: MoveEnv, portes: readonly PorteMagique[]): MoveEnv => autourDesZones(scene, env, portes.map(({ entree }) => entree));
/** Distances de marche aux `buts` (`distancesDeMarcheVers`) d'un combattant qui franchit aussi une arête par son geste
 *  (`franchissementsDeLaScene`) ou un gouffre d'un saut (`sauts`), chacun compté du Mouvement qu'il coûte, et passe des
 *  `portes` magiques, autant que sa route en demande ; `auSortir` : ce qui lui reste, une porte traversée. */
export function routeAvecFranchissements(scene: Scene, buts: readonly Pt[], env: MoveEnv, sauts: readonly SautDeLaScene[], portes: readonly PorteMagique[], cat: Catalogue = catalogueDuProcessus(), echelle?: Echelle): DistancesDeMarche & Required<Pick<Approche, 'auSortir'>> {
  const abords = new Map(portes.map(({ entree }) => [entree, abordsDeLaPorte(scene, entree, env.rayonM)]));
  let restes = new Map<BattleZone, number>();
  /** La marche de qui se tient dans les portes `dedans` : elles ne l'emportent qu'une fois quittées ; `relais` : les départs de franchissements déjà mesurés. */
  const marcheDans = (dedans: (porte: PorteMagique) => boolean, relais: readonly (Pt & { distance: number })[] = []): DistancesDeMarche => distancesDeMarcheVers(scene,
    [...buts, ...relais, ...[...restes].flatMap(([entree, reste]) => abords.get(entree)!.map((p) => ({ ...p, distance: reste + 1 })))],
    autourDesPortes(scene, env, portes.filter((porte) => !dedans(porte))), cat);
  // Une route optimale ne traverse pas deux fois la même porte.
  for (let i = 0; i < portes.length; i++) restes = new Map(portes.flatMap(({ entree, sortie, arrivee }): [BattleZone, number][] => {
    const reste = marcheDans((porte) => porte.entree === sortie).vers(cleCase(arrivee));
    return reste === undefined ? [] : [[entree, reste]];
  }));
  const franchissements = [...franchissementsDeLaScene(scene, cat, echelle), ...sauts.map(({ de, arrivee, cases }) => ({ de, arrivee, mouvement: cases }))];
  const parFranchissement = new Map<(typeof franchissements)[number], number>();
  let route = marcheDans(({ dedans }) => dedans);
  for (let raccourcie = true; raccourcie;) {
    raccourcie = false;
    for (const f of franchissements) {
      const apres = route.vers(cleCase(f.arrivee));
      if (apres === undefined || f.mouvement + apres >= (parFranchissement.get(f) ?? Infinity)) continue;
      parFranchissement.set(f, f.mouvement + apres);
      raccourcie = true;
    }
    if (raccourcie) route = marcheDans(({ dedans }) => dedans, [...parFranchissement].map(([{ de }, distance]) => ({ ...de, distance })));
  }
  return { auSortir: ({ entree }) => restes.get(entree), vers: route.vers };
}
/** Le vivier de cibles de l'ennemi, sans ceux qu'aucune attaque ne peut viser (`inattaquable`) ni ceux qu'il n'aperçoit pas (`apercoit`) : les héros, puis les combattants que vise sa pulsion (`ciblesDePulsion`), sans
 *  doublon ni combattant dont il est détourné (`detourneDe`). SEULE lecture du vivier : tout choix ou jugement
 *  d'une cible de l'IA part de là. #3045 ; LDB 09 l.219 ; RM 48 l.257-259 ; VDM 57 l.199 */
export function adversairesDe(input: Pick<EnemyTurnInput, 'enemy' | 'heroes' | 'ciblesDePulsion' | 'combatants' | 'catalogue'>): Combatant[] {
  return [...input.heroes, ...(input.ciblesDePulsion ?? []).filter((c) => c.pos && !input.heroes.some((h) => h.id === c.id))]
    .filter((c) => !detourneDe(input.enemy, c, input.combatants ?? input.heroes, catalogueDu(input)) && !inattaquable(c, input.enemy, catalogueDu(input)) && apercoit(input.enemy, c, catalogueDu(input), 'adversaire'));
}
/** Les combattants que lit le Surnombre d'une décision (LDB 14 l.108) : ceux de la bataille, à défaut l'escouade et
 *  les adversaires. */
export function combattantsDeLaDecision(input: EnemyTurnInput): readonly Combatant[] {
  return input.combatants ?? [...(input.squad ?? []), ...adversairesDe(input).filter((c) => campOf(c) !== campOf(input.enemy))];
}
/** Les Rounds de feu dont la pilote laisse la marge à sa coque avant de lâcher les armes. */
const ROUNDS_DE_FEU_TENUS = 3;
/** La coque qui porte `c` brûle-t-elle plus vite qu'elle ne le supporte, `c` ayant de quoi l'éteindre ? MDG 68 l.24 ;
 *  EER 014 l.68, l.79 */
export function coqueQuiSePerd(combattants: Combatant[], c: Combatant, cat: Catalogue): boolean {
  const coque = shipOfCrew(combattants, c.id);
  if (!coque || !gestesDExtinction(coque, c, cat).length) return false;
  return foyersDeLaCoque(coque).reduce((n, lieu) => n + intensiteDuFoyer(coque, lieu), 0) * ROUNDS_DE_FEU_TENUS >= coque.wounds.current;
}
/** Ce que lit l'estimation d'une frappe : les combattants et la scène de la supériorité numérique, dont l'échelle, la
 *  résolution des objets, et l'environnement du coup que lirait la résolution (`EnemyTurnInput.environDuCoup`) ; sans lui, le
 *  seul Surnombre. */
export interface ContexteDeLaFrappe {
  combattants: readonly Combatant[];
  scene: Scene | null;
  resolveTrapping: TrappingResolver;
  environ?: (attaquant: Combatant, cible: Combatant, arme: Weapon) => AttackEnv;
}
/** Les modificateurs que lit l'estimation de la frappe d'`arme` de `attaquant` sur `cible` : au tir à `tir.dist` cases, sinon
 *  en mêlée, Surnombre compris (LDB 14 l.108) ; ce que sa monture donne à l'attaquant (CRB 032 l.55), et d'attaquer porté ou
 *  de viser qui l'est (`mountedAttackMods`). */
export function optionsDeLaFrappe(ctx: ContexteDeLaFrappe, attaquant: Combatant, cible: Combatant, arme: Weapon, tir?: { dist: number }, cat: Catalogue = catalogueDuProcessus()): OptionsDeLaFrappe {
  return optionsSous(ctx, ctx.environ?.(attaquant, cible, arme), attaquant, cible, arme, tir, cat);
}
function optionsSous(ctx: ContexteDeLaFrappe, environ: AttackEnv | undefined, attaquant: Combatant, cible: Combatant, arme: Weapon, tir: { dist: number } | undefined, cat: Catalogue): OptionsDeLaFrappe {
  const monture = sourcesDeMonture(ctx.combattants, attaquant, cat);
  const porte = environ ? [] : mountedAttackMods({ combatants: [...ctx.combattants] }, attaquant, cible, arme, cat);
  if (tir) return { kind: 'distance', monture, env: environ?.env ?? porte, distanceTiles: tir.dist, metresPerTile: sceneMetresPerTile(ctx.scene), resolveTrapping: ctx.resolveTrapping };
  if (environ) return { kind: 'melee', monture, env: environ.env, flankRear: environ.flankRear };
  const mod = surnombreDeLAttaque(ctx.scene, ctx.combattants, attaquant, cible, cat);
  return { kind: 'melee', monture, env: mod ? [mod, ...porte] : porte };
}
/** Les Blessures espérées de la frappe d'`arme` de `attaquant` sur `cible` (`expectedDamage`, `optionsDeLaFrappe`), le tir égaré
 *  dans la mêlée compté (`tirEgareAttendu`) ; aucune si le coup ne part pas (`AttackEnv.blocked`).
 *  L'estimation de la frappe que porte l'IA, à sa décision, à sa Frénésie et à la 2ᵉ frappe que joue la machine ;
 *  `gratuite` : celle d'une attaque gratuite ou supplémentaire ; `nue` : celles de la cible seule, sans les effets à la touche.
 *  Un tir en retranche ce que ses Incidents coûtent au tireur (`blessuresDeLIncident`). LDB 14 l.34 */
export function degatsDeLaFrappe(ctx: ContexteDeLaFrappe, attaquant: Combatant, cible: Combatant, arme: Weapon, tir?: { dist: number }, cat: Catalogue = catalogueDuProcessus(), gratuite?: true, nue?: true): number {
  const environ = ctx.environ?.(attaquant, cible, arme);
  if (environ?.blocked) return 0;
  const options = { ...optionsSous(ctx, environ, attaquant, cible, arme, tir, cat), gratuite, nue };
  const blessures = finite(expectedDamage(attaquant, cible, arme, options, cat), 0);
  if (nue) return blessures;
  const egare = environ?.tirDansLaMelee ? tirEgareAttendu(attaquant, cible, arme, options, environ.tirDansLaMelee, cat) : 0;
  return blessures + finite(egare, 0) - blessuresDeLIncident(attaquant, cible, arme, options, cat);
}
/** Le tir d'`arme` sur `cible` à `dist` cases coûte-t-il aux siens, lui compris, plus qu'il ne promet ? Choix d'IA, aucune règle ne l'interdit.
 *  MyEdO/game#4906 */
export const tirRetenu = (ctx: ContexteDeLaFrappe, tireur: Combatant, cible: Combatant, arme: Weapon, dist: number, cat: Catalogue): boolean =>
  degatsDeLaFrappe(ctx, tireur, cible, arme, { dist }, cat) < 0;
/** Les Blessures espérées de la frappe que porte `action` (mêlée, tir), l'attaquant posé en `depuis` (sa case à
 *  défaut), à l'arme de la décision (`weaponUid`, sinon la première de mêlée ou de tir) ; 0 pour une action sans
 *  frappe ; `gratuite` : portée par une attaque gratuite. */
export function frappeEsperee(input: EnemyTurnInput, action: EnemyAction, depuis?: Pt, gratuite?: true): number {
  if (action.kind !== 'melee' && action.kind !== 'tir') return 0;
  const cat = input.catalogue ?? catalogueDuProcessus();
  const attaquant = depuis ? poseEn(input.scene, input.enemy, depuis, cat, input.enemy.altitude) : input.enemy;
  const cible = [...adversairesDe(input), ...(input.meleeDeStructure?.cibles ?? input.structures ?? [])].find((c) => c.id === action.targetId);
  const type = action.kind === 'tir' ? 'distance' : 'melee';
  const arme = attaquant.weapons.find((w) => (action.weaponUid ? w.uid === action.weaponUid : w.type === type)) ?? (type === 'melee' ? attaquant.weapons[0] : undefined);
  if (!cible?.pos || !attaquant.pos || !arme) return 0;
  const ctx = { combattants: combattantsDeLaDecision(input), scene: input.scene, resolveTrapping: input.resolveTrapping ?? ((id) => entreeDe('trappings', id, cat)), environ: input.environDuCoup };
  const tir = type === 'distance' ? { dist: distanceDesCorps(input.scene, ctx.combattants, attaquant, cible, cat, input.voile) } : undefined;
  return degatsDeLaFrappe(ctx, attaquant, cible, arme, tir, cat, gratuite);
}
/** Le sort de `spells` que lance `a`, lu sur le même objet. */
export const sortDeLAction = (spells: readonly CastableSpell[], a: { spell: string; supportUid?: string }): CastableSpell | undefined =>
  spells.find((s) => s.id === a.spell && s.supportUid === a.supportUid);
/** Le candidat reste-t-il permis quand l'Action est due à une Prière (`prayerForActionBy`) ? L'incantation
 *  d'une Prière (`castInfoIsPrayer`), celle qu'il tient, le Mouvement (l'attaque d'après est gardée à l'exécution), dont le
 *  franchissement sans Test, et la Détermination, qui ne sont pas l'Action. LDB 40 l.71 */
export function permisSousPriereImposee(a: EnemyAction, spells: readonly CastableSpell[], sansTestDeGrimpe: boolean): boolean {
  if (a.kind === 'deplacement' || a.kind === 'saut' || a.kind === 'poussee' || a.kind === 'depenseDeRessource' || a.kind === 'prier') return true;
  if (a.kind === 'franchir') return a.geste === 'enjamber' || sansTestDeGrimpe;
  if (a.kind !== 'incantation' && a.kind !== 'incantationDeZone') return false;
  const sp = sortDeLAction(spells, a);
  return !!sp && castInfoIsPrayer(sp.data);
}
export function pousseeVersStructure(scene: Scene, chef: Combatant, cible: Combatant, arme: Weapon, poussee: NonNullable<NonNullable<EnemyTurnInput['meleeDeStructure']>['poussee']>, cat: Catalogue) {
  const coque = poussee.coque;
  if (!coque.pos || !chef.pos) return null;
  const origin = coque.pos;
  const allonge = reachTiles(arme, echelleDe(scene));
  const distance = distanceDeContact(scene, coque, cible, cat);
  if (distance <= allonge) return null;

  let meilleure: { to: Pt; reste: number; cout: number; ecart: number } | null = null;
  for (const [cle, cout] of poussee.arrivees) {
    const to = tileFromKey(cle);
    const pos = positionPosee(scene, { x: origin.x + to.x - chef.pos.x, y: origin.y + to.y - chef.pos.y, z: origin.z }, cat);
    const apres = distanceDeContact(scene, { ...coque, pos }, cible, cat);
    if (apres >= distance) continue;
    const reste = Math.max(0, apres - allonge);
    const ecart = manhattan(to, chef.pos, echelleDe(scene));
    if (!meilleure || reste < meilleure.reste
      || (reste === meilleure.reste && (cout < meilleure.cout || (cout === meilleure.cout && ecart < meilleure.ecart)))) {
      meilleure = { to, reste, cout, ecart };
    }
  }
  return meilleure;
}
