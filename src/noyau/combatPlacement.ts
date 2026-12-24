/**
 * Gestes de PLACEMENT en combat qui écrivent la bataille ou la scène et émettent sur le bus : dégagement des plus
 * petits, retrait d'entités, traversée de zones, et la prévision du recul d'une arme Perturbante. La géométrie
 * qu'ils lisent vit dans `combatGeometry.ts`.
 */
import type { BattleState, Jeu } from './etat';
import type { Get, Set as SetFn } from './flowTypes';
import type { Combatant } from '../engine/types';
import { Scene, heightAt, sansLesEntites } from './monde/scene';
import { gradeBetween } from './monde/relief';
import {
  Pt,
  pushAway,
  sensDepuis,
  footFits,
  pointDeCase,
} from './monde/path';
import { echelleDe, sceneMetresPerTile } from '../geometry/grid';
import { casesDansLaPorteeSansPlancher, chebyshev } from '../engine/grid';
import {
  footprintTiles,
  footprintN,
  rayonDuCorps,
} from './monde/footprint';
import { actorIn } from './monde/combatants';
import { sizeGap } from '../engine/size';
import { catalogueDu } from '../engine/catalogueDu';
import { finDEffet, isOutOfAction, removeActiveEffects } from '../engine/conditions';
import type { Applique } from '../engine/faits';
import type { EntreeDuJournal } from '../engine/journal';
import {
  priseDeLaTraversee,
  zoneTouche,
  type BattleZone,
} from './monde/zones';
import { journaliser } from './combatLog';
import { bus, EVT } from './bus';
import { pruneSeatAssignments } from './monde/seating';
import { dansLAire, dansLaZone, moveEnv, occupied, premiereCaseEnAnneaux, corpsEnPlace, placesEnCercles, seChevauchent } from './monde/combatGeometry';
import { jouerLaPriseDeZone } from './combat/triggeredTest';
import { normaliserLesAppuis } from './monde/poseDuDecor';
import { placerLeCouple } from './monde/spawn';
import { corpsQuiRecule } from './mount';
import { vehiculeDeBord } from './monde/shipPostes';
import { registreAvecLesFiches } from './monde/sceneNpc';
import { garanti } from '../lib/garanti';
import { estEntiteDeNavire } from './planDeNavire';
import { sceneAuxNavires } from './monde/sceneInstance';
import { sceneAuteurDuRegistre } from './monde/registreDesScenes';
import type { Catalogue } from '../data/schemas/catalogue/catalogue';

/** Perturbante : la poussée (`pushAway`) de `cible` et de son couple à l'opposé de l'attaquant, sur `metres` ramenés aux cases
 *  de la scène, sans la poser ; `bloque` quand elle s'arrête en deçà sans tomber. PUR. LDB 62 l.272-274 ; LDB 15 l.12 */
export function reculPerturbant(etat: { scene: Scene | null; battle: BattleState | null }, attacker: Combatant, cible: Combatant, metres: number, cat: Catalogue): ReturnType<typeof pushAway> & { bloque: boolean } | null {
  const { scene, battle } = etat;
  const target = battle && corpsQuiRecule(battle.combatants, cible);
  if (!scene || !battle || !attacker.pos || !target?.pos) return null;
  const echelle = echelleDe(scene), cases = casesDansLaPorteeSansPlancher(metres, echelle);
  const recul = pushAway(scene, sensDepuis(attacker.pos, target.pos, echelle), target.pos, cases, moveEnv(scene, battle, target, cat, true), cat);
  return { ...recul, bloque: recul.chute === undefined && recul.pushed < cases };
}

const rayonDe = (scene: Scene, c: Combatant, cat: Catalogue) => rayonDuCorps(c, sceneMetresPerTile(scene), cat);
/** `mover` dégage-t-il de son chemin `c`, de Taille strictement inférieure ? LDB 85 l.373-374 */
export const degageDeSonChemin = (mover: Combatant, c: Combatant, cat: Catalogue): boolean => sizeGap(c.size, mover.size, cat) < 0;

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
    if (vehiculeDeBord(battle.combatants, c, cat)) continue;
    if (!degageDeSonChemin(mover, c, cat) || !seChevauchent(scene, mover, c, cat)) continue;
    const free = caseLibreAutourDe(scene, battle, c, c.pos, cat); // co-occupation tolérée sans case libre
    if (free) { placerLeCouple(battle, scene, c, free); moved = true; }
  }
  return moved;
}

/** La place la plus proche de `centre`, à son étage, où le corps de `c` tient hors de tout autre (anneaux de 1 à 6, d'abord
 *  les cases qu'aucune falaise ne sépare de `centre`, `gradeBetween` ; au déplacement libre `placesEnCercles`) ; `undefined` si aucune. */
export function caseLibreAutourDe(scene: Scene, battle: BattleState, c: Combatant, centre: Pt, cat: Catalogue): Pt | undefined {
  if (scene.deplacement === 'libre') return placesEnCercles(scene, centre, [rayonDe(scene, c, cat)], corpsEnPlace(scene, battle.combatants, (o) => o.id !== c.id && o.id !== c.riderId, cat), cat)[0];
  const blocked = occupied(scene, battle, c.id, cat, true); // Taille de `c` non prise en compte ici ⇒ TOUTES les empreintes bloquent (placement)
  const z = centre.z ?? 0;
  const foot = footprintN(c, cat);
  const tient = (x: number, y: number) => footFits(scene, x, y, z, { blocked, foot }, cat);
  const pied = heightAt(scene, centre.x, centre.y, z);
  const p = premiereCaseEnAnneaux(centre, 1, 6, (x, y) => gradeBetween(pied, heightAt(scene, x, y, z)) !== 'cliff' && tient(x, y))
    ?? premiereCaseEnAnneaux(centre, 1, 6, tient);
  return p && pointDeCase(p.x, p.y, z);
}

/** L'ancre (coin NO) la plus proche de `corps` d'où son empreinte entière tient (`footFits`, sous `moveEnv`) en couvrant
 *  la case `libere`, au déplacement libre `placesEnCercles` ; `undefined` si aucune : un grand corps ne sort pas du plateau en prenant la case d'une cible tuée.
 *  LDB 14 l.9 ; LDB 15 l.12 */
export function ancreSurLaCaseLiberee(scene: Scene, battle: BattleState, corps: Combatant, libere: Pt, cat: Catalogue): Pt | undefined {
  const env = moveEnv(scene, battle, corps, cat, true);
  const { foot = 1, corps: autres = [] } = env;
  if (scene.deplacement === 'libre') return placesEnCercles(scene, libere, [rayonDe(scene, corps, cat)], autres, cat)[0];
  const z = libere.z ?? 0;
  const depart = corps.pos ?? libere;
  const ecart = (p: Pt) => chebyshev(p, depart);
  return footprintTiles({ x: 0, y: 0 }, foot)
    .map((d) => pointDeCase(libere.x - d.x, libere.y - d.y, z))
    .filter((p) => footFits(scene, p.x, p.y, z, env, cat))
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


/** Où vont les entrées de ce que les zones font. */
type Dire = (entrees: EntreeDuJournal[], actorId: string) => void;
const auJournal = (get: Get, set: SetFn): Dire => (entrees, actorId) => journaliser(get, set, entrees, 'etat', { actorId });

/** Lève de chacun les effets dont il a quitté l'aire (`ActiveEffect.aire`) ; rend s'il s'en est levé. CRB 070 l.173 */
function quitterLesAires(get: Get, dire: Dire): boolean {
  const { battle, scene, catalogue } = get();
  let leve = false;
  for (const c of battle?.combatants ?? []) {
    if (!c.pos) continue;
    const portes: Applique = [];
    const leves = removeActiveEffects(c, (e) => !!e.aire && !dansLAire(scene, e.aire, c), portes, catalogue);
    if (!leves.length) continue;
    leve = true;
    dire([...leves.map((e) => finDEffet(c, e)), ...portes], c.id);
  }
  return leve;
}

/** Joue le `dedans` de la zone `z` sur `c`, au compte du Round `round`, pour les `rounds` qu'il reste à la zone. */
function jouerLeDedans(get: Get, set: SetFn, z: BattleZone, c: Combatant, round: number, rounds: number, dire: Dire): void {
  if (!z.dedans) return;
  z.touches = { ...z.touches, [c.id]: round };
  const caster = z.casterId ? actorIn(get(), z.casterId) : undefined;
  const prise = { zone: z, cible: c, ops: [], dedans: { flow: z.dedans.flow, ...(z.permanent ? {} : { duree: { defaultDurationRounds: rounds } }) }, ...(caster ? { caster } : {}) };
  dire(jouerLaPriseDeZone(get, set, prise).map((e) => e.entree), c.id);
  bus.emit(EVT.SCENE_DIRTY);
}

/** Met les zones à jour des corps qui ont bougé, de gré ou de force, ou qu'une zone vient de couvrir : ce qui tenait à
 *  l'aire quittée se lève, et le `dedans` d'une zone se joue sur qui vient d'y entrer, une fois par Round quand il s'y
 *  rejoue (`chaqueRound`). `dire` reçoit ses entrées, à défaut le journal. Rend si quelqu'un en a été changé.
 *  CRB 070 l.173, l.565 ; CRB 072 l.19, l.146 ; CRB 074 l.27 */
export function suivreLesZones(get: Get, set: SetFn, dire: Dire = auJournal(get, set)): boolean {
  let change = quitterLesAires(get, dire);
  const { battle, scene, catalogue: cat } = get();
  for (const z of battle?.zones ?? []) {
    if (!battle || !z.dedans || z.dedans.chaqueRound === 'fin') continue;
    const avant = z.presents ?? [];
    const la = battle.combatants.filter((c) => dansLaZone(z, c, scene, cat));
    z.presents = la.map((c) => c.id);
    for (const c of la) {
      if (avant.includes(c.id) || !zoneTouche(z, c, battle.combatants, cat) || (z.dedans.chaqueRound === 'entree' && z.touches?.[c.id] === battle.round)) continue;
      jouerLeDedans(get, set, z, c, battle.round, z.rounds, dire);
      change = true;
    }
  }
  return change;
}

/** Le `dedans` des zones qui le rejouent (`chaqueRound`), sur qui s'y trouve : au Round qui
 *  vient, ou à la fin de celui qui passe. CRB 074 l.27 ; EDOC 13 l.392 ; VDM 10 l.278 */
export function rejouerLesZones(get: Get, set: SetFn): void {
  const { battle, scene, catalogue: cat } = get();
  for (const z of battle?.zones ?? []) {
    if (!battle || !z.dedans?.chaqueRound || (z.dedans.chaqueRound === 'entree' && !z.permanent && z.rounds <= 1)) continue;
    for (const c of battle.combatants) {
      if (dansLaZone(z, c, scene, cat) && zoneTouche(z, c, battle.combatants, cat)) jouerLeDedans(get, set, z, c, battle.round + 1, z.rounds - 1, auJournal(get, set));
    }
  }
}

/** Traversée de zones persistantes au terme d'un déplacement : chacune prend `mover` une fois (`priseDeLaTraversee`), la
 *  Téléportation, qui est une apparition, n'en traverse aucune ; puis `suivreLesZones`, dont elle rend le verdict. Le lanceur
 *  se résout par `actorIn` (combat ou groupe) : mort ou inconscient, il reste le référent des formules. LDB 47 ; LDB 48 l.749 ; #211 */
export function applyZoneCrossings(get: Get, set: SetFn, mover: Combatant, path: Pt[]): boolean {
  for (const z of get().battle?.zones ?? []) {
    const prise = priseDeLaTraversee(z, mover, path, (id) => actorIn(get(), id), get().scene, get().catalogue);
    if (!prise) continue;
    journaliser(get, set, [], 'information', { extra: jouerLaPriseDeZone(get, set, prise) });
    bus.emit(EVT.SCENE_DIRTY);
  }
  return suivreLesZones(get, set);
}
