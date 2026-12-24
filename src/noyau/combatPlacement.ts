/**
 * Gestes de PLACEMENT en combat qui écrivent la bataille ou la scène et émettent sur le bus : poussée
 * Perturbante, dégagement des plus petits, retrait d'entités, traversée de zones. La géométrie
 * qu'ils lisent vit dans `combatGeometry.ts`.
 */
import { entreeDeSansObjet } from '../engine/journal';
import type { BattleState, Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import type { Combatant } from '../engine/types';
import { Scene, sansLesEntites } from './monde/scene';
import { Pt, footFits, pointDeCase, pushAway, sensDepuis } from './monde/path';
import { echelleDe, sceneMetresPerTile } from '../geometry/grid';
import { footprintN, footprintTiles, footprintsOverlap, rayonDuCorps } from './monde/footprint';
import { actorIn, corpsDuCouple, corpsEntraines, estSuspendu, inBattleId } from './monde/combatants';
import { objetDuNarratif } from './monde/resolveursDuNarratif';
import { sizeGap } from '../engine/size';
import { catalogueDu } from '../engine/catalogueDu';
import { isOutOfAction } from '../engine/conditions';
import { chuteDe } from '../engine/ops';
import {
  crossZones,
  ctxDuPoseur,
  zoneSansEffetSur,
  zoneTraversee,
} from './monde/zones';
import { battleRng } from './battleRng';
import { ev, prolonger } from './combatLog';
import { bus, EVT } from './bus';
import { pruneSeatAssignments } from './monde/seating';
import { moveEnv, occupied, premiereCaseEnAnneaux, corpsEnPlace, placesEnCercles, seChevauchent } from './monde/combatGeometry';
import { chebyshev } from '../engine/grid';
import { trajetSubi } from './monde/lineOfSight';
import type { Flow as CoreFlow, EffectOp } from '../engine/flowCore';
import { EMPTY_FLOW } from '../engine/flowCore';
import { testerLaTraverseeDeZone } from './combat/triggeredTest';
import { toucherQuiEntre } from './combat/vortex';
import { normaliserLesAppuis } from './monde/poseDuDecor';
import { placerLeCouple } from './monde/spawn';
import { combatGeomOf, mountOf } from './mount';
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
  const { dest, pushed } = pushAway(scene, sensDepuis(attacker.pos, target.pos, echelleDe(scene)), target.pos, tiles, moveEnv(scene, battle, target, cat), cat);
  return pushed ? { pos: dest, moved: pushed } : null;
}

/** Pose `target` et les corps qu'il emmène (`placerLeCouple`) à la case de son recul (`reculPerturbant`), repoussés
 *  de leur case à celle-ci. */
export function poserLeRecul(battle: BattleState, scene: Scene, target: Combatant, pos: Pt): void {
  const depart = { ...target.pos! };
  placerLeCouple(battle, scene, target, pos);
  for (const c of corpsEntraines(battle, target)) bus.emit(EVT.ANIM_MOVE, { id: c.id, path: [depart, { ...target.pos! }], allure: 'repousse' });
}

const rayonDe = (scene: Scene, c: Combatant, cat: Catalogue) => rayonDuCorps(c, sceneMetresPerTile(scene), cat);

/**
 * Après qu'un combattant a bougé, « dégage de son chemin » les combattants de Taille STRICTEMENT
 * inférieure dont la case se retrouve SOUS son empreinte (LDB 85 l.373-374 : un plus grand « se
 * déplace où il veut ») : chacun est poussé vers la case libre la plus proche, hors de l'empreinte,
 * et traverse les zones de son trajet (`applyZoneCrossings`).
 * Mute les `pos` en place ; l'appelant émet SCENE_DIRTY / re-set la bataille. Renvoie true si déplacé.
 */
export function displaceSmaller(get: Get, set: SetFn, mover: Combatant): boolean {
  const battle = get().battle;
  const scene = get().scene;
  if (!battle || !scene || !mover.pos || footprintN(mover) <= 1) return false;
  let moved = false;
  for (const c of battle.combatants) {
    if (c.id === mover.id || c.mountId || estSuspendu(c) || isOutOfAction(c) || !c.pos) continue; // un cavalier suit sa monture, LDB 14 l.179
    if (sizeGap(c.size, mover.size, catalogueDu(get())) >= 0) continue; // pas strictement plus petit → non dégagé
    if (!seChevauchent(scene, mover, c, get().catalogue)) continue; // pas sous l'empreinte du mover
    const free = nearestFreeOutside(scene, battle, c, mover, get().catalogue);
    if (!free) continue;
    const depart = { ...c.pos };
    placerLeCouple(battle, scene, c, free);
    applyZoneCrossings(get, set, c, trajetSubi(scene, depart, free));
    moved = true;
  }
  return moved;
}

/** Case la plus proche de `c` où son empreinte tient (`footFits`), non occupée (toutes empreintes) et HORS de celle de
 *  `mover` — anneaux croissants (rayon ≤ 6), au déplacement libre `placesEnCercles`. `undefined` si rien (c reste, co-occupation tolérée). */
function nearestFreeOutside(scene: Scene, battle: BattleState, c: Combatant, mover: Combatant, cat: Catalogue): Pt | undefined {
  if (scene.deplacement === 'libre') return placesEnCercles(scene, c.pos!, [rayonDe(scene, c, cat)], corpsEnPlace(scene, battle.combatants, (o) => o.id !== c.id && o.id !== c.riderId, cat), cat)[0];
  const blocked = occupied(scene, battle, c.id, cat); // Taille de `c` non prise en compte ici ⇒ TOUTES les empreintes bloquent (placement)
  const cz = c.pos!.z ?? 0; // le dégagement reste sur l'étage de `c` (z-aware)
  const cote = footprintN(c, cat);
  const p = premiereCaseEnAnneaux(c.pos!, 1, 6, (x, y) =>
    !footprintsOverlap(mover.pos!, footprintN(mover, cat), { x, y }, cote) // garder hors empreinte du mover
    && footFits(scene, x, y, cz, cote, blocked, cat));
  return p && pointDeCase(p.x, p.y, cz); // même étage que `c`
}

/** Attire au-dessus de lui (`ActiveEffect.suspendu`) chaque combattant que l'un de `battle` retient depuis le Round précédent.
 *  VDM 04 l.306 */
export function attirerLesSuspendus(battle: BattleState, scene: Scene | null, cat: Catalogue): void {
  for (const c of battle.combatants) {
    c.activeEffects = c.activeEffects?.map((e) => {
      const { suspendu } = e;
      const porteur = suspendu && !suspendu.attire ? inBattleId(battle, suspendu.parId) : undefined;
      if (!suspendu || !porteur?.pos || !c.pos) return e;
      const depart = { ...c.pos };
      placerLeCouple(battle, scene, c, porteur.pos, cat);
      bus.emit(EVT.ANIM_MOVE, { id: c.id, path: [depart, { ...c.pos }], allure: 'repousse' });
      return { ...e, suspendu: { ...suspendu, attire: true as const }, souleveDe: suspendu.metres, flowAtExpiry: chuteDe(suspendu.metres) };
    });
  }
}

/** Pose `c`, que `porteur` ne tient plus au-dessus de lui, à la case libre la plus proche. VDM 04 l.306 */
export function reposerLeSuspendu(battle: BattleState, scene: Scene, c: Combatant, porteur: Combatant, cat: Catalogue): void {
  if (!c.pos || !porteur.pos) return;
  const libre = nearestFreeOutside(scene, battle, c, porteur, cat);
  if (libre) placerLeCouple(battle, scene, c, libre, cat);
}

/** L'ancre (coin NO) la plus proche de `corps` d'où son empreinte entière tient (`footFits`, sous `moveEnv`) en couvrant
 *  la case `libere`, au déplacement libre `placesEnCercles` ; `undefined` si aucune : un grand corps ne sort pas du plateau en prenant la case d'une cible tuée.
 *  LDB 14 l.9 ; LDB 15 l.12 */
export function ancreSurLaCaseLiberee(scene: Scene, battle: BattleState, corps: Combatant, libere: Pt, cat: Catalogue): Pt | undefined {
  const { blocked, foot = 1, swim, corps: autres = [] } = moveEnv(scene, battle, corps, cat);
  if (scene.deplacement === 'libre') return placesEnCercles(scene, libere, [rayonDe(scene, corps, cat)], autres, cat)[0];
  const z = libere.z ?? 0;
  const depart = corps.pos ?? libere;
  const ecart = (p: Pt) => chebyshev(p, depart);
  return footprintTiles({ x: 0, y: 0 }, foot)
    .map((d) => pointDeCase(libere.x - d.x, libere.y - d.y, z))
    .filter((p) => footFits(scene, p.x, p.y, z, foot, blocked, cat, swim))
    .reduce<Pt | undefined>((proche, p) => (proche && ecart(proche) <= ecart(p) ? proche : p), undefined);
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


/** Traversée de zones persistantes (Mur de feu, LDB 47 — L11) au terme d'un déplacement :
 *  applique l'`onCross` des zones SANS `crossTest` et journalise (comportement inchangé) ; pour les
 *  zones GATÉES (Forêt d'épines, LDB 48 l.749 : « doit réussir un Test… sans posséder le Talent… »),
 *  route un `test` cadence-aware par le hook — succès → `onCross` sauté, échec → identique à `onCross` ; un vortex touche
 *  qui y entre (`toucherQuiEntre`). Chaque corps du couple monté traverse, à l'empreinte de la monture (`combatGeomOf`).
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
  const battle = get().battle;
  if (!battle?.zones?.length || !path.length) return;
  const resolveCaster = (id?: string) => (id ? actorIn(get(), id) : undefined);
  const { forgerUnId, campaignNarratif, catalogue, scene } = get();
  const couple = corpsDuCouple(battle, mover);
  for (const c of couple) {
    const lines = crossZones(battle.zones, c, path, resolveCaster, battleRng(), forgerUnId, objetDuNarratif(campaignNarratif), catalogue, scene, get().gameTime, battle.round, combatGeomOf(battle, c));
    battle.log = prolonger(get(), battle.log, lines.map((l) => ev('etat', l, c.id)));
    if (lines.length) bus.emit(EVT.SCENE_DIRTY);
  }
  toucherQuiEntre(get, set, mover, path);
  for (const c of couple) testerLesTraversees(get, set, battle, c, path);
}

/** Le Test que `c` doit à chaque zone GATÉE (`crossTest`) où sa géométrie de combat passe le long de `path`. LDB 48 l.749 */
function testerLesTraversees(get: Get, set: SetFn, battle: BattleState, c: Combatant, path: Pt[]): void {
  const { catalogue, scene } = get();
  if (c.dead || isOutOfAction(c, catalogue)) return;
  const corps = combatGeomOf(battle, c);
  for (const z of battle.zones ?? []) {
    if (!z.crossTest || !zoneTraversee(z, corps, path, scene, catalogue)) continue;
    const sansEffet = zoneSansEffetSur(z, c, catalogue);
    if (sansEffet) {
      const b = get().battle;
      if (b) b.log = prolonger(get(), b.log, [ev('information', entreeDeSansObjet(nomDe(c), sansEffet), c.id)]);
      continue;
    }
    bus.emit(EVT.SCENE_DIRTY);
    const caster = (z.casterId ? actorIn(get(), z.casterId) : undefined) ?? c;
    const flow: CoreFlow<EffectOp> = {
      kind: 'test', test: z.crossTest, reussite: EMPTY_FLOW,
      echec: z.onCross?.length ? { kind: 'effet', effet: { type: 'ops', ops: z.onCross, on: 'target' } } : EMPTY_FLOW,
    };
    // L'ENTITÉ qui a posé la zone voyage avec le Test : la fenêtre dit ce qui barre le passage (#1262 V2 L6d).
    testerLaTraverseeDeZone(get, set, c, caster, z.casterId ?? null, flow, ctxDuPoseur(z, c, [c], catalogue));
  }
}
