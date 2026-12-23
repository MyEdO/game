/**
 * Gestes de PLACEMENT en combat qui écrivent la bataille ou la scène et émettent sur le bus : poussée
 * Perturbante, dégagement des plus petits, retrait d'entités, traversée de zones. La géométrie
 * qu'ils lisent vit dans `combatGeometry.ts`.
 */
import { entreeDeSansObjet } from '../engine/journal';
import type { BattleState, Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import type { Combatant } from '../engine/types';
import { Scene, isWalkable, sansLesEntites } from './monde/scene';
import {
  Pt,
  pushAway,
  sensDepuis,
  tileKey,
  footFits,
} from './monde/path';
import { echelleDe, sceneMetresPerTile } from '../geometry/grid';
import { distanceEntre } from '../engine/grid';
import { EN_DECA_M, footprintTiles, footprintN, footprintsOverlap, rayonDuCorps } from './monde/footprint';
import { memeNiveau } from './monde/espaceDeLaScene';
import { actorIn, corpsDuCouple } from './monde/combatants';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { sizeGap } from '../engine/size';
import { catalogueDu } from '../engine/catalogueDu';
import { finDEffet, isOutOfAction, removeActiveEffects } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import { crossZones, zoneSansEffetSur, zoneTraversee } from './monde/zones';
import { battleRng } from './battleRng';
import { ev, journaliser, prolonger } from './combatLog';
import { bus, EVT } from './bus';
import { pruneSeatAssignments } from './monde/seating';
import {
  combatantsWithinRadius,
  occupied,
  premiereCaseEnAnneaux,
  corpsEnPlace,
  moveEnv,
  placesEnCercles,
} from './monde/combatGeometry';
import type { Flow as CoreFlow, EffectOp } from '../engine/flowCore';
import { EMPTY_FLOW } from '../engine/flowCore';
import { testerLaTraverseeDeZone } from './combat/triggeredTest';
import { normaliserLesAppuis } from './monde/poseDuDecor';
import { placerLeCouple } from './monde/spawn';
import { mountOf } from './mount';
import { nomDe } from '../engine/nom';
import { registreAvecLesFiches } from './monde/sceneNpc';
import { garanti } from '../lib/garanti';
import { estEntiteDeNavire } from './planDeNavire';
import { sceneAuxNavires } from './monde/sceneInstance';
import { sceneAuteurDuRegistre } from './monde/registreDesScenes';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Perturbante (LDB 62 l.272-274) : le recul de `cible` et de son couple d'au plus `tiles` cases dans la direction opposée à
 *  l'attaquant (cases praticables et libres seulement ; au déplacement libre, `pushAway`), sans le poser : sa case d'arrivée et les cases reculées. PUR. */
export function reculPerturbant(etat: { scene: Scene | null; battle: BattleState | null }, attacker: Combatant, cible: Combatant, tiles: number, cat: Catalogue): { pos: Pt; moved: number } | null {
  const { scene, battle } = etat;
  // Le couple de la cible recule sur la géométrie de sa monture (`mountOf`). LDB 14 l.179
  const target = battle && (mountOf(battle, cible) ?? cible);
  if (!scene || !battle || !attacker.pos || !target?.pos || tiles <= 0) return null;
  if (scene.deplacement === 'libre') {
    const { dest, pushed } = pushAway(scene, sensDepuis(attacker.pos, target.pos, echelleDe(scene)), target.pos, tiles, moveEnv(scene, battle, target, cat), cat);
    return pushed ? { pos: dest, moved: pushed } : null;
  }
  let pos: Pt = target.pos;
  const dx = Math.sign(pos.x - attacker.pos.x);
  const dy = Math.sign(pos.y - attacker.pos.y);
  if (!dx && !dy) return null;
  const blocked = occupied(scene, battle, target, cat);
  let moved = 0;
  const tz = target.pos.z ?? 0; // la poussée glisse au même étage que la cible (clé z-aware ; z=0 → « x,y »)
  for (let i = 0; i < tiles; i++) {
    const next = tz ? { x: pos.x + dx, y: pos.y + dy, z: tz } : { x: pos.x + dx, y: pos.y + dy };
    const foot = footprintTiles(next, footprintN(target));
    if (!foot.every((t) => isWalkable(scene, t.x, t.y, tz) && !blocked.has(tileKey(t.x, t.y, tz)))) break;
    pos = next;
    moved++;
  }
  return moved ? { pos, moved } : null;
}

/** Pose `target` et l'autre corps de son couple (`placerLeCouple`) à la case de son recul (`reculPerturbant`), repoussés
 *  de leur case à celle-ci. */
export function poserLeRecul(battle: BattleState, scene: Scene, target: Combatant, pos: Pt): void {
  const depart = { ...target.pos! };
  placerLeCouple(battle, scene, target, pos);
  for (const c of corpsDuCouple(battle, target)) bus.emit(EVT.ANIM_MOVE, { id: c.id, path: [depart, { ...target.pos! }], allure: 'repousse' });
}

const rayonDe = (scene: Scene, c: Combatant, cat: Catalogue) => rayonDuCorps(c, sceneMetresPerTile(scene), cat);
/** `mover` dégage-t-il de son chemin `c`, de Taille strictement inférieure ? LDB 85 l.373-374 */
export const degageDeSonChemin = (mover: Combatant, c: Combatant, cat: Catalogue): boolean => sizeGap(c.size, mover.size, cat) < 0;

/** Le corps de `a` empiète-t-il sur celui de `b`, au même étage ? Au déplacement libre, l'en-deçà d'un arrêt (`EN_DECA_M`)
 *  admis. */
export const empiete = (scene: Scene, a: Combatant, b: Combatant, cat: Catalogue): boolean =>
  !!a.pos && !!b.pos && memeNiveau(scene, a.pos, b.pos, cat) && (scene.deplacement === 'libre'
    ? distanceEntre(echelleDe(scene), a.pos, b.pos) * sceneMetresPerTile(scene) < rayonDe(scene, a, cat) + rayonDe(scene, b, cat) - EN_DECA_M
    : footprintsOverlap(a.pos, footprintN(a, cat), b.pos, footprintN(b, cat)));

/**
 * Après qu'un combattant a bougé, « dégage de son chemin » les combattants de Taille STRICTEMENT
 * inférieure dont la case se retrouve SOUS son empreinte (LDB 85 l.373-374 : un plus grand « se
 * déplace où il veut ») : chacun est poussé vers la case libre la plus proche, hors de l'empreinte.
 * Mute les `pos` en place ; l'appelant émet SCENE_DIRTY / re-set la bataille. Renvoie true si déplacé.
 */
export function displaceSmaller(get: Get, mover: Combatant): boolean {
  const battle = get().battle;
  const scene = get().scene;
  if (!battle || !scene || !mover.pos) return false;
  const cat = catalogueDu(get());
  let moved = false;
  for (const c of battle.combatants) {
    if (c.id === mover.id || c.mountId || isOutOfAction(c) || !c.pos) continue; // un cavalier suit sa monture, LDB 14 l.179
    if (!degageDeSonChemin(mover, c, cat) || !empiete(scene, mover, c, cat)) continue;
    const free = caseLibreAutourDe(scene, battle, c, c.pos, cat); // co-occupation tolérée sans case libre
    if (free) { placerLeCouple(battle, scene, c, free); moved = true; }
  }
  return moved;
}

/** La place la plus proche de `centre`, à son étage, où le corps de `c` tient hors de tout autre (anneaux de 1 à 6 ; au
 *  déplacement libre `placesEnCercles`) ; `undefined` si aucune. */
export function caseLibreAutourDe(scene: Scene, battle: BattleState, c: Combatant, centre: Pt, cat: Catalogue): Pt | undefined {
  if (scene.deplacement === 'libre') return placesEnCercles(scene, centre, [rayonDe(scene, c, cat)], corpsEnPlace(scene, battle.combatants, (o) => o.id !== c.id && o.id !== c.riderId, cat), cat)[0];
  const blocked = occupied(scene, battle, c.id, cat); // Taille de `c` non prise en compte ici ⇒ TOUTES les empreintes bloquent (placement)
  const z = centre.z ?? 0;
  const p = premiereCaseEnAnneaux(centre, 1, 6, (x, y) => footFits(scene, x, y, z, footprintN(c, cat), blocked, cat));
  return p && (z ? { ...p, z } : p);
}

/** L'OUBLI des fiches gardées (`fichesDesPnj`) des entités `ids` de la scène `sceneId` : leur fiche se relit de l'entité
 *  (`ficheDuPnjDeScene`). PUR. */
export function sansLesFichesGardees({ fichesDesPnj }: Pick<Jeu, 'fichesDesPnj'>, sceneId: string, ids: readonly string[]): Pick<Jeu, 'fichesDesPnj'> {
  return { fichesDesPnj: fichesDesPnj.filter((g) => g.sceneId !== sceneId || !ids.includes(g.fiche.id)) };
}

/** Retrait par lot d'entités de scène (un seul `set` + un seul SCENE_DIRTY). No-op si rien à retirer.
 *  FUNNEL PARTAGÉ de toute suppression d'entité, qui la retire de ses rencontres (`sansLesEntites`) ; un navire posé qui
 *  part emporte ses ponts (`sceneAuxNavires`, #6523). L'assise (`Scene.seatAssignments`) et les appuis
 *  (`normaliserLesAppuis`) y sont renormalisés DANS LA MÊME écriture de scène — un meuble ou un PNJ qui disparaît ne
 *  laisse pas sa place derrière lui, ce qui était posé dessus retombe au sol, et aucun appelant n'a à s'en souvenir.
 *  L'entrée des objets au sol (`objetsAuSol`) d'un décor retiré et la fiche gardée d'un PNJ retiré
 *  (`sansLesFichesGardees`) partent dans la même écriture. */
export function removeEntities(get: Get, set: SetFn, ids: string[]) {
  const { scene, catalogue } = get();
  if (!scene || !ids.length) return;
  const drop = new Set(ids);
  const navires = scene.entities.filter((e) => estEntiteDeNavire(e, catalogue));
  const sans = sansLesEntites(navires.some((e) => drop.has(e.id))
    ? sceneAuxNavires(scene, garanti(sceneAuteurDuRegistre(scene.id), scene.id, 'scène auteur'), navires.filter((e) => !drop.has(e.id)), catalogue)
    : scene, drop);
  if (sans.entities.length === scene.entities.length) return; // aucun id présent → rien à faire
  const elague: Scene = normaliserLesAppuis(sans, catalogue);
  const seatAssignments = pruneSeatAssignments(elague, get().party.length, catalogue);
  const objetsAuSol = Object.fromEntries(Object.entries(get().objetsAuSol).filter(([id]) => !drop.has(id)));
  set({
    scene: scene.seatAssignments === undefined && !Object.keys(seatAssignments).length ? elague : { ...elague, seatAssignments },
    objetsAuSol,
    ...sansLesFichesGardees(get(), scene.id, ids),
  });
  bus.emit(EVT.SCENE_DIRTY);
}

/** L'ÉCRITURE UNIQUE de la fiche d'un PNJ de scène (#2333) : chaque fiche de `fiches` se garde au registre (`fichesDesPnj`)
 *  sous la scène `sceneId`, la scène courante par défaut, et devient celle du PNJ s'il est hébergé (`pnjsHeberges`),
 *  que lit `ficheGardee`. Un PNJ mort quitte sa scène, courante (`removeEntities`) ou quittée (`retirerDeLaSceneQuittee`).
 *  Un PNJ Inconscient reste, ses États courent. LDB 40 l.75 ; LDB 18 l.15 ; #5350 */
export function garderLesFichesDesPnj(get: Get, set: SetFn, fiches: readonly Combatant[], sceneId = get().scene?.id): void {
  if (sceneId === undefined) return;
  const mortes = fiches.filter((c) => c.dead).map((c) => c.id);
  const gardees = fiches.filter((c) => !c.dead);
  if (gardees.length) {
    set({
      fichesDesPnj: registreAvecLesFiches(get().fichesDesPnj, sceneId, gardees),
      pnjsHeberges: get().pnjsHeberges.map((h) => (h.sceneId === sceneId ? { ...h, fiche: gardees.find((c) => c.id === h.fiche.id) ?? h.fiche } : h)),
    });
  }
  if (sceneId === get().scene?.id) removeEntities(get, set, mortes);
  else retirerDeLaSceneQuittee(get, set, sceneId, mortes);
}

/** Les entités `ids` retirées de la scène quittée `sceneId` : son instance (`sceneInstances`) les compte retirées au
 *  revisit, et leurs fiches gardées quittent le registre, comme `removeEntities` le fait pour la scène courante. #707 #5350 */
function retirerDeLaSceneQuittee(get: Get, set: SetFn, sceneId: string, ids: readonly string[]): void {
  if (!ids.length) return;
  const avant = get().sceneInstances[sceneId];
  set({
    sceneInstances: {
      ...get().sceneInstances,
      [sceneId]: {
        ...avant,
        removedEntityIds: [...new Set([...(avant?.removedEntityIds ?? []), ...ids])],
        flags: avant?.flags ?? {},
        ...(avant?.entitesChangees ? { entitesChangees: avant.entitesChangees.filter((e) => !ids.includes(e.id)) } : {}),
      },
    },
    ...sansLesFichesGardees(get(), sceneId, ids),
  });
}

/** L'ENTRÉE UNIQUE d'un PNJ de scène parmi les acteurs en jeu : l'acteur `c.id` déjà en jeu (`actorIn`), sinon une copie
 *  de `c`, sa fiche gardée sous la scène `sceneId`, exigée pour l'héberger (`pnjsHeberges`) jusqu'à
 *  `libererLesPnjsHeberges`. #5166 #5350 */
export function hebergerLePnjGarde(get: Get, set: SetFn, sceneId: string | undefined, c: Readonly<Combatant>): Combatant {
  const enJeu = actorIn(get(), c.id) ?? get().pnjsHeberges.find((h) => h.fiche.id === c.id && h.sceneId === sceneId)?.fiche;
  if (enJeu) return enJeu;
  const fiche = structuredClone(c) as Combatant;
  set({ pnjsHeberges: [...get().pnjsHeberges, { sceneId: garanti(sceneId, c.id, 'scène du PNJ hébergé'), fiche }] });
  return fiche;
}

export function removeEntity(get: Get, set: SetFn, id: string) {
  removeEntities(get, set, [id]);
}


/** Lève de `mover`, à sa case d'arrivée, les effets dont il a quitté l'aire (`ActiveEffect.aire`). CRB 070 l.173 */
function quitterLesAires(get: Get, set: SetFn, mover: Combatant): void {
  const portes: Applique = [];
  const leves = removeActiveEffects(mover, (e) => !!e.aire && !combatantsWithinRadius(get().scene, e.aire, e.aire.rayon, [mover]).length, portes, get().catalogue);
  if (leves.length) journaliser(get, set, [...leves.map((e) => finDEffet(mover, e)), ...portes], 'etat', { actorId: mover.id });
}

/** Traversée de zones persistantes (Mur de feu, LDB 47 — L11) au terme d'un déplacement :
 *  applique l'`onCross` des zones SANS `crossTest` et journalise (comportement inchangé) ; pour les
 *  zones GATÉES (Forêt d'épines, LDB 48 l.749 : « doit réussir un Test… sans posséder le Talent… »),
 *  route un `test` cadence-aware par le hook — succès → `onCross` sauté, échec → identique à `onCross`.
 *  (La Téléportation ne « traverse » pas — apparition — et n'appelle pas ce helper.)
 *  `resolveCaster` résout via la primitive PARTAGÉE `actorIn` (docs/primitives.md, table des primitives — combat
 *  OU groupe) plutôt qu'une fermeture `inBattleId` ad hoc : un lanceur mort/inconscient (`dead`/États)
 *  RESTE dans `battle.combatants` (aucune purge « morts persistants », #211 — non implémentée) donc
 *  reste résolvable, gardant SA Force Mentale comme référent des formules (`escapeStrength` de l'op
 *  `condition` posé par `onCross`, `ref = ctx.caster ?? target` — LDB 48 l.749 : « qui utilise VOTRE
 *  Force Mentale », pas celle du traverseur) ; le référent EST le mover uniquement quand `casterId` est
 *  absent/introuvable dans la bataille (cf. `applyTriggeredTestBranch`/`CascadeStepMeta.casterId` pour
 *  le threading identique côté cascade héros — même fallback, même réf). */
export function applyZoneCrossings(get: Get, set: SetFn, mover: Combatant, path: Pt[]): void {
  if (get().battle) quitterLesAires(get, set, mover);
  const battle = get().battle;
  if (!battle?.zones?.length || !path.length) return;
  const resolveCaster = (id?: string) => (id ? actorIn(get(), id) : undefined);
  const { forgerUnId, campaignNarratif, catalogue, scene } = get();
  const lines = crossZones(battle.zones, mover, path, resolveCaster, battleRng(), forgerUnId, objetDuNarratif(campaignNarratif), catalogue, scene, get().gameTime);
  battle.log = prolonger(get(), battle.log, lines.map((l) => ev('etat', l, mover.id)));
  if (lines.length) bus.emit(EVT.SCENE_DIRTY);
  if (mover.dead || isOutOfAction(mover, catalogue)) return;
  for (const z of battle.zones) {
    if (!z.crossTest || !zoneTraversee(z, path, scene, catalogue)) continue;
    const sansEffet = zoneSansEffetSur(z, mover, catalogue);
    if (sansEffet) {
      const b = get().battle;
      if (b) b.log = prolonger(get(), b.log, [ev('information', entreeDeSansObjet(nomDe(mover), sansEffet), mover.id)]);
      continue;
    }
    bus.emit(EVT.SCENE_DIRTY);
    const caster = resolveCaster(z.casterId) ?? mover;
    const flow: CoreFlow<EffectOp> = {
      kind: 'test', test: z.crossTest, reussite: EMPTY_FLOW,
      echec: z.onCross?.length ? { kind: 'effet', effet: { type: 'ops', ops: z.onCross, on: 'target' } } : EMPTY_FLOW,
    };
    // L'ENTITÉ qui a posé la zone voyage avec le Test : la fenêtre dit ce qui barre le passage (#1262 V2 L6d).
    testerLaTraverseeDeZone(get, set, mover, caster, z.casterId ?? null, flow, z.label, z.source);
  }
}
